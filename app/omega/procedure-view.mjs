import {el,button,link,heading,panel,table,formField,lang,locale,notify,download,empty} from '../ui.mjs';
import {format} from '../engine.mjs';
import {csv,makeId} from '../storage.mjs';
import {drawScene} from './scene.mjs';
import {procedures} from './procedures.mjs';

const t=(ar,en)=>lang(ar,en);
export function practicalIndex(){
  return el('div',{class:'wrap page'},heading(t('المختبرات الإجرائية','Practical workbenches'),
    t('اضبط الجهاز، شغّل النموذج، وسجّل قياساتك من اللوحة.','Set up an instrument, run the model and collect measurements.')),
    el('div',{class:'grid three'},Object.entries(procedures).map(([id,experiment])=>
      el('a',{href:'#practical/'+id,class:'card experiment-card'},el('span',{class:'mark'},labSymbol(id)),
        el('h3',{},lang(...experiment.title)),el('p',{},lang(...experiment.instrument))))),
    el('div',{class:'actions'},link('#assessment',t('اختبار عملي','Practical assessment'),'button primary','arrow')));
}
function labSymbol(id){return {lens:'λ',orbit:'⊙',spring:'∿',pendulum:'θ',projectile:'↗'}[id];}

export function procedure(id,ctx){
  const definition=procedures[id];
  if(!definition)return practicalIndex();
  const data=Object.fromEntries(definition.controls.map(f=>[f.key,f.value]));
  let time=0,frame=0,last=0,armed=false,measurements=[],lastGate=-1,camera={yaw:.65,pitch:.55,scale:1};
  const canvas=el('canvas',{class:'omega-board practical-canvas',width:800,height:322,role:'img',
    'aria-label':lang(...definition.title)});
  const readings=el('div',{class:'stack'});
  const output=el('div',{class:'omega-readouts','aria-live':'off'});
  const timeLabel=el('output',{class:'formula','aria-label':t('زمن المحاكاة','Simulation time')});
  const clock=el('input',{type:'range',min:0,max:definition.limits(data),step:.001,value:0});
  const instruction=el('p',{class:'muted',role:'status'});
  const arm=button(t('فعّل جهاز القياس','Arm instrument'),()=>{
    armed=!armed;arm.setAttribute('aria-pressed',String(armed));update();
  },'secondary',{'aria-pressed':'false'});
  const play=button(t('شغّل','Run'),()=>{
    if(frame){pause();return;}
    if(time>=definition.limits(data))time=0;
    last=0;frame=requestAnimationFrame(tick);play.textContent=t('أوقف','Pause');
  });
  const capture=button(t('سجّل قراءة','Capture reading'),record,'primary');
  const compute=()=>definition.read(time,data);
  function pause(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;play.textContent=t('شغّل','Run');
  }
  function tick(now){
    if(!canvas.isConnected){pause();return;}
    const step=last?Math.min((now-last)/1000,.055):0;
    last=now;
    time=Math.min(definition.limits(data),time+step*(id==='orbit'?.22:1));
    update(false);
    if(time<definition.limits(data))frame=requestAnimationFrame(tick);else pause();
  }
  function update(status=true){
    const value=compute();
    drawScene(canvas,id,time,data,value,camera);
    clock.value=time;
    timeLabel.textContent=format(time,locale)+' '+(id==='orbit'?'y':'s');
    output.replaceChildren(...definition.columns.map(([key,ar,en,unit])=>el('div',{class:'card'},
      el('p',{class:'muted'},t(ar,en)),el('bdi',{class:'formula'},format(value[key],locale)+' '+unit))));
    if(status){
      instruction.textContent=armed?t('جهاز القياس مفعّل. سجّل القراءة عندما تكون جاهزاً.','Instrument is armed. Capture when ready.'):
        t('فعّل جهاز القياس قبل تسجيل البيانات.','Arm the instrument before collecting data.');
      capture.disabled=!armed;
    }
  }
  function record(){
    if(!armed)return;
    let sampled=time;
    if(id==='pendulum'){
      pause();
      const period=compute().period;
      const gate=Math.max(lastGate+1,Math.ceil(time/period-.25-1e-9),0);
      sampled=(gate+.25)*period;
      if(sampled>definition.limits(data)){instruction.textContent=t('وصل المؤقّت إلى نهايته. أعد الدورة.','The timer reached its limit. Reset the run.');return;}
      lastGate=gate;time=sampled;update();
    }
    const value=definition.read(sampled,data);
    measurements=[...measurements,{time:sampled,value,inputs:{...data}}].slice(-60);
    renderTable();
    instruction.textContent=t('سُجّلت القراءة في جدول هذه الجلسة.','Reading added to this run.');
  }
  function renderTable(){
    if(!measurements.length){readings.replaceChildren(empty(t('القراءات تظهر هنا بعد تفعيل الجهاز والقياس.','Readings appear here after arming and capturing.')));return;}
    const cols=definition.columns;
    const timeUnit=id==='orbit'?'y':'s';
    const body=measurements.map(row=>[format(row.time,locale),...cols.map(([key])=>format(row.value[key],locale))]);
    const delta=measurements.length>=2?measurements.at(-1).time-measurements.at(-2).time:null;
    readings.replaceChildren(table(['t ('+timeUnit+')',...cols.map(([,ar,en,unit])=>t(ar,en)+' ('+unit+')')],body),
      id==='pendulum'&&delta!==null?el('p',{class:'formula','data-testid':'gate-period'},'Δt = '+format(delta,locale)+' s'):null,
      el('div',{class:'actions'},button(t('احفظ آخر قراءة في سجلي','Save latest reading to journal'),()=>{
        const row=measurements.at(-1),[key,,,unit]=cols[0];
        const result={id:makeId(),model:definition.model,label:lang(...definition.title),at:new Date().toISOString(),
          value:row.value[key],unit,inputs:{...row.inputs,t:row.time}};
        if(ctx.save({...ctx.data,journal:[result,...ctx.data.journal].slice(0,300)}))notify(t('تم حفظ القراءة في السجل.','Reading saved to your journal.'));
      }),button('CSV',()=>download(id+'-workbench.csv',csv([['time ('+timeUnit+')',...cols.map(([key,,,u])=>key+' ('+u+')')],
        ...measurements.map(row=>[row.time,...cols.map(([key])=>row.value[key])])]),'text/csv;charset=utf-8'))));
  }
  const sliders=Object.fromEntries(definition.controls.map(f=>{
    const input=el('input',{type:'range',min:f.min,max:f.max,step:f.step,value:f.value});
    const value=el('bdi',{class:'formula'},f.value+' '+f.unit);
    input.addEventListener('input',()=>{
      pause();data[f.key]=input.valueAsNumber;
      value.textContent=format(data[f.key],locale)+' '+f.unit;
      time=Math.min(time,definition.limits(data));clock.max=definition.limits(data);
      lastGate=-1;update();
    });
    return [f.key,{input,value,node:el('div',{class:'control'},formField(t(f.ar,f.en),input),value)}];
  }));
  clock.addEventListener('input',()=>{pause();time=clock.valueAsNumber;lastGate=-1;update();});
  const cameraControls=id==='orbit'?['yaw','pitch','scale'].map(key=>{
    const defs={yaw:[-3.14,3.14,.01,['التدوير','Yaw']],pitch:[-.85,1.25,.01,['ميل الكاميرا','Camera tilt']],scale:[.55,1.65,.01,['التقريب','Zoom']]};
    const [min,max,step,label]=defs[key];
    const range=el('input',{type:'range',value:camera[key],min,max,step,on:{input:event=>{camera[key]=event.target.valueAsNumber;update(false);}}});
    return formField(lang(...label),range);
  }):[];
  let dragging=false;
  if(id==='lens'){
    function move(event){
      const rect=canvas.getBoundingClientRect();
      const x=(event.clientX-rect.left)*canvas.width/rect.width;
      const input=sliders.screen.input;
      input.value=Math.max(3,Math.min(85,(x-260)/4.7));input.dispatchEvent(new Event('input'));
    }
    canvas.addEventListener('pointerdown',event=>{dragging=true;canvas.setPointerCapture(event.pointerId);move(event);});
    canvas.addEventListener('pointermove',event=>{if(dragging)move(event);});
    for(const name of ['pointerup','pointercancel'])canvas.addEventListener(name,()=>{dragging=false;});
  }
  update();renderTable();
  return el('div',{class:'wrap page'},link('#practicals',t('المختبرات الإجرائية','Practical workbenches'),'back','arrow'),
    heading(lang(...definition.title),lang(...definition.guide)),
    el('div',{class:'omega-layout'},el('div',{class:'stack'},
      panel(el('div',{class:'card-head'},el('h2',{},t('منصة القياس','Measurement bench')),el('span',{class:'tag'},lang(...definition.instrument))),
        canvas,output,el('div',{class:'omega-fields'},formField(t('الخط الزمني','Timeline'),clock),timeLabel,...cameraControls),
        el('div',{class:'actions'},arm,id!=='lens'?play:null,
          id!=='lens'?button(t('خطوة','Step'),()=>{pause();time=Math.min(time+.1,definition.limits(data));update();}):null,
          button(t('أعد الدورة','Reset run'),()=>{pause();time=0;measurements=[];lastGate=-1;armed=false;arm.setAttribute('aria-pressed','false');update();renderTable();}),
          capture),instruction),
      panel(el('h2',{},t('القراءات','Readings')),readings)),el('aside',{class:'stack'},panel(el('h2',{},t('إعداد التجربة','Experiment setup')),
        Object.values(sliders).map(x=>x.node),
        el('p',{class:'muted'},id==='orbit'?t('نموذج جسمين مع إهمال كتلة الجرم الأصغر. أحجام الأجرام المرسومة مكبرة للعرض.',
          'Two-body model with negligible orbiting mass. Displayed bodies are enlarged for visibility.'):
          t('اضبط الإعدادات، اقرأ قياسات الجهاز، ثم راجع المعادلة والافتراضات.','Set the controls, read the instrument, then review the equation and assumptions.')),
        link('#exp/'+definition.model,t('المعادلات وحدود النموذج','Equations and limits'),'back','arrow'),
        el('a',{href:definition.source,class:'back',target:'_blank',rel:'noopener'},t('المصدر العلمي','Scientific source'))))));
}

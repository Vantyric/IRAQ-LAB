import {el,button,link,formField,download} from '../ui.mjs';
import {createStage} from './stage.mjs';
import {badge,chooser,page,persist,report,section,t,pair} from './shared.mjs';
import {world,room} from './space.mjs';
import {plot} from '../plot.mjs';
import {csv} from '../storage.mjs';
import {paintEyepiece} from './eyepiece.mjs';
import {opticsStart,optics,objectives,specimens,changeOptics,spinStart,changeSpin,rotorBalance,rotorTubes,
  rpmChoices,spinTimes,separation,rulerLength} from './bench-instruments.mjs';

export function stationLinks(active){
  const choices=[['science',t('الطاولة الرطبة','Wet bench')],['analysis',t('المعايرة والترشيح','Titration and filtration')],['optics',t('المجهر','Microscope')],['spin',t('الطرد المركزي','Centrifuge')]];
  return el('nav',{class:'im-tray-row','aria-label':t('محطات الكيمياء','Chemistry stations')},
    choices.map(([id,title])=>el('a',{href:'#immersive/'+id,class:'button im-btn','aria-current':id===active?'page':null},title)));
}
const optIds=Object.keys(objectives).map(Number);
const sampleIds=Object.keys(specimens);
const tubeNames={fine:()=>t('جسيمات دقيقة','Fine particles'),coarse:()=>t('جسيمات أكبر','Coarse particles'),balance:()=>t('أنبوب موازنة','Counterweight')};
const errors={
  locked:()=>t('أوقف الدوران وافتح الغطاء أولاً.','Stop the rotor and open the lid first.'),
  close:()=>t('أغلق الغطاء قبل بدء الدوران.','Close the lid before starting.'),
  balance:()=>t('الدوّار غير متوازن. ضع أنبوب موازنة في الموضع المقابل.','The rotor is unbalanced. Add a counterweight in the opposite slot.'),
  sample:()=>t('ضع أنبوب عينة أولاً.','Load a sample tube first.'),
  result:()=>t('أكمل دورة فصل أو أوقفها قبل تسجيل النتيجة.','Finish or stop a run before recording it.')
};
const next=(values,current,step=1)=>values[(values.indexOf(current)+step%values.length+values.length)%values.length];

function stationScene(track,state,drag,rotating,reduced){
  const o=world();room(o,'science');
  o.box(0,.065,0,8.0,.13,4.65,'#425655');
  o.box(0,.135,0,7.82,.02,4.45,'#6d8580');
  function control(id,at,radius,kind='button'){
    o.feature(id,at,radius,{kind,minRadius:5});
  }
  if(track==='optics'){
    o.assets.push({id:'microscope',at:[.50,.145,-.45],parts:{objectiveAssembly:optIds.indexOf(state.lens)*2*Math.PI/3},
      dials:{'opt-focus':state.focus*.12}});
    control('opt-focus',[1.54,1.27,-1.07],.25,'dial');
    control('opt-light',[1.02,.52,.30],.14);
    control('opt-objective',[.50,2.12,-.16],.35);
    control('eyepiece',[.50,3.12,.21],.30);
    control('slide-stage',[.50,1.40,-.04],.44);
    if(state.sample){
      const slideX=.5+state.x*.00023,slideZ=-.03+state.y*.00023;
      o.box(slideX,1.358,slideZ,.82,.022,.36,'#7bd4cb',.7);
      o.box(slideX+.33,1.375,slideZ,.14,.011,.36,'#f0e2b9');
    }
    sampleIds.forEach((id,i)=>{
      const [x,z]=drag?.id===id&&drag.at?drag.at:[-2.9+i*1.12,1.46];
      o.box(x,.167,z,1,.048,.69,'#30494d');
      o.box(x,.222,z,.81,.038,.36,'#a8d8d6',.80);
      o.box(x+.29,.248,z,.18,.02,.36,'#e7daba');
      o.label([x,.22,z+.33],id.toUpperCase(),{size:10,color:'#edf8ec'});
      control(id,[x,.23,z],.34,'part');
    });
  }else{
    const angle=state.running&&!reduced?rotating:0;
    o.assets.push({id:'centrifuge',at:[.63,.145,-.39],axis:'front',
      parts:{spinLid:state.lid?-1.48:0,spinRotor:angle},
      display:{text:state.running?state.rpm+' RPM':state.elapsed?state.elapsed.toFixed(1)+' s':'READY',
        line:!rotorBalance(state.slots)?'IMBALANCE':state.lid?'LID OPEN':state.seconds+' s SET'}});
    control('spin-lid',[.63,1.29,.37],.28);
    control('spin-run',[-.18,.75,.77],.13);
    control('spin-rpm',[1.44,.73,.78],.18,'dial');
    control('spin-time',[1.15,.485,.77],.12);
    for(let i=0;i<4;i++){
      const theta=i*Math.PI/2+angle,x=.63+.55*Math.sin(theta),z=-.57+.55*Math.cos(theta);
      control('slot-'+i,[x,1.23,z],.19);
      if(state.slots[i]){
        const fill=separation(state.slots[i],state.rpm,state.elapsed)??0;
        o.rings(x,1.18,z,.079,.10,.25,'#9fcac7',{open:true,alpha:.70,sides:12});
        o.rings(x,1.19,z,.07,.073,.013+fill*.19,'#bd8756',{sides:12});
        o.rings(x,1.43,z,.113,.113,.049,state.slots[i]==='balance'?'#687889':'#ddd4a7',{sides:12});
      }
      if(state.lid)o.label([x,1.52,z],String(i+1),{size:10,color:'#edeabc'});
    }
    rotorTubes.forEach((id,i)=>{
      const [x,z]=drag?.id===id&&drag.at?drag.at:[-3+i*1.02,1.47];
      o.rings(x,.15,z,.15,.14,.44,id==='balance'?'#91aaa8':'#caad7b',{alpha:.8,sides:18});
      o.rings(x,.59,z,.17,.17,.11,id==='balance'?'#364f65':'#cda55a',{sides:16});
      o.label([x,.18,z+.37],['FINE','COARSE','BALANCE'][i],{size:10,color:'#f6f5e8'});
      control(id,[x,.42,z],.26,'part');
    });
  }
  return o;
}

export function stationView(ctx,track){
  const microscope=track==='optics';
  let state=structuredClone(ctx.data.immersive?.[track]??(microscope?opticsStart():spinStart()));
  let selection=null,showField=false,spinAngle=0,timer=0,reportedError='';
  const gauge=el('div',{class:'im-gauges'});
  const status=el('p',{role:'status'});
  const eyepiece=el('canvas',{class:'im-optical-field',width:420,height:420});
  let marks=[], cursor=null;
  const ruleStatus=el('span',{role:'status',dir:'ltr'});
  const draw=()=>paintEyepiece(eyepiece,state,marks,cursor);
  function mark(point){
    if(!state.sample||Math.hypot(...point)>.5)return;
    marks=marks.length===1?[marks[0],point]:[point];cursor=null;draw();
    ruleStatus.textContent=marks.length===2?rulerLength(state.lens,marks).toFixed(1)+' µm':t('اختر الطرف الثاني','Choose the second point');
  }
  eyepiece.tabIndex=0;eyepiece.setAttribute('aria-label',t('مسطرة العدسة. استخدم الأسهم ثم Enter لتثبيت كل نقطة.','Eyepiece ruler. Use arrow keys and Enter to mark each point.'));
  eyepiece.addEventListener('click',e=>{
    const rect=eyepiece.getBoundingClientRect();
    mark([((e.clientX-rect.left)/rect.width-.5)*420/404,((e.clientY-rect.top)/rect.height-.5)*420/404]);
  });
  eyepiece.addEventListener('keydown',e=>{
    const steps={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]};
    if(e.key==='Enter'){e.preventDefault();mark(cursor??[0,0]);return;}
    if(!Object.hasOwn(steps,e.key))return;
    e.preventDefault();const p=(cursor??marks.at(-1)??[0,0]).map((v,i)=>v+steps[e.key][i]);
    if(Math.hypot(...p)<=.5){cursor=p;draw();}
  });
  const overlay=el('section',{class:'im-instrument-overlay',hidden:true},
    el('div',{class:'im-tray-row'},el('strong',{},t('مجال اصطناعي','Synthetic field')),
      button(t('أغلق العدسة','Close eyepiece'),()=>toggleField(false),'im-btn')),
    eyepiece,ruleStatus,el('div',{class:'im-tray-row'},button(t('التقط الصورة','Capture image'),capture,'im-btn')));
  const readings=el('div',{class:'im-station-records'});
  const stationReport=button(t('جهّز التقرير','Prepare report'),()=>{
    if(microscope){
      const observation=state.observations.at(-1);if(!observation)return;
      const measured=observation.ruler?rulerLength(observation.lens,observation.ruler):null;
      report(ctx,{title:t('مشاهدة المجهر','Microscope observation'),model:'microscope',value:measured??observation.lens*10,
        unit:measured===null?'×':'µm',source:'https://www.microscopyu.com/microscopy-basics/field-of-view',
        theory:'FOV = 18 mm / objective magnification',method:pair(specimens[observation.sample]),notes:observation.note,
        inputs:{objective:observation.lens,'stage-x':observation.x,'stage-y':observation.y}});
    }else{
      const row=state.results.at(-1);if(!row)return;
      report(ctx,{title:t('قياس الفصل بالطرد المركزي','Centrifugal separation'),model:'centrifuge',value:row.fraction*100,
        unit:'%',source:'https://fenix.tecnico.ulisboa.pt/downloadFile/1126518382296578/Centrifugation.pdf',
        theory:'dr/dt = 2 a² Δρ ω² r / (9 η)',method:tubeNames[row.sample](),
        inputs:{rpm:row.rpm,'time-s':row.seconds},samples:state.results.map(r=>({name:tubeNames[r.sample](),value:r.fraction*100,unit:'%',meta:r.rpm+' RPM · '+r.seconds.toFixed(1)+' s'}))});
    }
  },'im-btn');

  const activeIds=microscope?sampleIds:rotorTubes;
  const name=microscope?t('محطة المجهر','Microscopy station'):t('محطة الطرد المركزي','Centrifuge station');
  const stage=createStage({id:track,title:name,initialView:{zoom:2.1,target:[-.20,1.1,0]},
    reduced:ctx.data.reduced,scene:({drag})=>stationScene(track,state,drag,spinAngle,ctx.data.reduced),
    canDrag:id=>activeIds.includes(id)||id==='slide-stage',
    targetFor:(id,hit)=>activeIds.includes(id)&&(microscope?hit==='slide-stage':hit.startsWith('slot-')),
    describe:id=>activeIds.includes(id)?(microscope?pair(specimens[id]):tubeNames[id]()):
      ['eyepiece','slide-stage'].includes(id)?t('ضع شريحة أو افتح العدسة','Mount a slide or open the eyepiece'):undefined,
    onClick(id){
      if(activeIds.includes(id)){selection=id;stage.select(id);return;}
      if(microscope){
        if(id==='slide-stage'&&selection)drop(selection,id);
        if(id==='opt-objective')dispatch({kind:'objective',lens:next(optIds,state.lens)});
        if(id==='opt-light')dispatch({kind:'light',value:state.light>.65?.30:.9});
        if(id==='opt-focus')dispatch({kind:'focus',value:state.focus>=46?0:state.focus+2});
        if(id==='eyepiece')toggleField(!showField);
      }else{
        if(id.startsWith('slot-'))drop(selection,id);
        if(id==='spin-lid')dispatch({kind:'lid'});
        if(id==='spin-rpm')rpm(1);
        if(id==='spin-time')dispatch({kind:'settings',rpm:state.rpm,seconds:next(spinTimes,state.seconds)});
        if(id==='spin-run')dispatch({kind:state.running?'stop':'run'});
      }
    },
    onDrop:drop,
    onAdjust(id,delta){
      if(id==='opt-focus')dispatch({kind:'focus',value:state.focus+delta});
      if(id==='spin-rpm')rpm(delta);
    }});
  stage.section.append(overlay);
  const notes=el('textarea',{maxlength:1000,rows:3});
  if(microscope)notes.value=state.notes;
  notes.addEventListener('input',()=>{state=changeOptics(state,{kind:'note',value:notes.value});});
  let syncControls=()=>{};
  const keyboard=microscope?microscopeControls():spinControls();
  function rpm(delta){dispatch({kind:'settings',rpm:next(rpmChoices,state.rpm,delta),seconds:state.seconds});}
  function drop(id,target,at){
    if(microscope&&id==='slide-stage'&&at){
      dispatch({kind:'move',x:(at[0]-.5)*620,y:(at[1]+.04)*620});return;
    }
    if(microscope&&target==='slide-stage'&&sampleIds.includes(id))dispatch({kind:'slide',sample:id});
    if(!microscope&&target?.startsWith('slot-'))dispatch({kind:'tube',slot:Number(target.slice(5)),tube:id??null});
    selection=null;stage.select(null);
  }
  function dispatch(action){
    if(microscope){
      if(['slide','objective','move'].includes(action.kind)){marks=[];cursor=null;ruleStatus.textContent='';}
      state=changeOptics(state,action);
    }
    else{
      const result=changeSpin(state,action);state=result.state;
      if(action.kind!=='tick')reportedError=errors[result.error]?.()??'';
      if(state.running&&!timer){
        let previous=performance.now();
        timer=setInterval(()=>{
          if(!stage.section.isConnected){clearInterval(timer);timer=0;return;}
          const now=performance.now();
          spinAngle+=Math.min(.7,(now-previous)*state.rpm/1e6);
          const delta=(now-previous)*.004;
          previous=now;dispatch({kind:'tick',delta});
        },80);
      }else if(!state.running&&timer){clearInterval(timer);timer=0;}
    }
    refresh();
  }
  function toggleField(open){
    showField=open;overlay.hidden=!open;
    if(open){draw();eyepiece.focus({preventScroll:true});}
  }
  function capture(){
    if(!microscope||!state.sample)return;
    dispatch({kind:'capture',ruler:marks.length===2?marks:undefined});draw();
    eyepiece.toBlob(blob=>{if(blob)download('iraq-lab-eyepiece.png',blob,'image/png');});
  }
  function microscopeControls(){
    const slide=chooser(t('الشريحة','Slide'),[['',t('فارغة','Empty')],...Object.entries(specimens).map(([id,info])=>[id,pair(info)])],
      state.sample??'',id=>dispatch({kind:'slide',sample:id||null}));
    const lens=chooser(t('العدسة','Objective'),optIds.map(n=>[String(n),n+'×']),String(state.lens),n=>dispatch({kind:'objective',lens:Number(n)}));
    const sliders=[['focus',0,48,1,t('التركيز','Focus')],['light',.08,1,.01,t('الإضاءة','Light')],
      ['x',-1400,1400,10,t('المنصة أفقياً','Stage X')],['y',-1400,1400,10,t('المنصة عمودياً','Stage Y')]].map(([key,min,max,step,label])=>{
      const input=el('input',{type:'range',min,max,step,value:state[key]});
      input.addEventListener('input',()=>dispatch(['x','y'].includes(key)?{kind:'move',x:state.x,y:state.y,[key]:Number(input.value)}:
        {kind:key,value:Number(input.value)}));
      return [key,input,formField(label,input)];
    });
    syncControls=()=>{
      slide.control.value=state.sample??'';lens.control.value=String(state.lens);
      for(const [key,input] of sliders)input.value=state[key];
    };
    return [slide.node,lens.node,...sliders.map(r=>r[2]),button(t('افتح العدسة','Open eyepiece'),()=>toggleField(true),'im-btn'),
      button(t('تركيز دقيق −','Fine focus −'),()=>dispatch({kind:'focus',value:state.focus-.25}),'im-btn'),
      button(t('تركيز دقيق +','Fine focus +'),()=>dispatch({kind:'focus',value:state.focus+.25}),'im-btn'),formField(t('ملاحظات','Notes'),notes),button(t('التقط الصورة','Capture image'),capture,'im-btn')];
  }
  function spinControls(){
    const speed=chooser(t('سرعة الدوران','Rotor speed'),rpmChoices.map(n=>[String(n),n+' RPM']),String(state.rpm),
      v=>dispatch({kind:'settings',rpm:Number(v),seconds:state.seconds}));
    const time=chooser(t('الزمن الافتراضي','Virtual duration'),spinTimes.map(n=>[String(n),n+' s']),String(state.seconds),
      v=>dispatch({kind:'settings',rpm:state.rpm,seconds:Number(v)}));
    const slots=state.slots.map((slot,i)=>chooser(t('موضع ','Slot ')+(i+1),[['',t('فارغ','Empty')],...rotorTubes.map(id=>[id,tubeNames[id]()])],
      slot??'',tube=>dispatch({kind:'tube',slot:i,tube:tube||null})));
    syncControls=()=>{
      speed.control.value=String(state.rpm);time.control.value=String(state.seconds);
      for(const [i,slot] of slots.entries())slot.control.value=state.slots[i]??'';
    };
    return [button(t('الغطاء','Lid'),()=>dispatch({kind:'lid'}),'im-btn'),speed.node,time.node,...slots.map(s=>s.node),
      button(t('ابدأ','Start'),()=>dispatch({kind:'run'}),'im-btn'),button(t('أوقف','Stop'),()=>dispatch({kind:'stop'}),'im-btn'),
      button(t('سجّل الفصل','Record separation'),()=>dispatch({kind:'record'}),'im-btn')];
  }
  function refresh(){
    syncControls();
    if(microscope){
      const model=optics(state);
      gauge.replaceChildren(badge(t('التكبير','Magnification'),model.magnification,'×'),
        badge(t('قطر المجال','Field diameter'),model.field.toFixed(0),'µm'),
        badge(t('حد الحيود','Diffraction limit'),model.resolution.toFixed(2),'µm'),
        badge(t('تركيز','Focus'),state.focus,'µm'));
      if(showField)draw();
      readings.replaceChildren(...state.observations.map(r=>el('p',{},pair(specimens[r.sample])+' · '+r.lens*10+'× · '+(r.ruler?rulerLength(r.lens,r.ruler).toFixed(1)+' µm · ':'')+r.note)));
    }else{
      const values=state.slots.map(s=>separation(s,state.rpm,state.elapsed)).filter(n=>n!==null);
      gauge.replaceChildren(badge(t('السرعة','Speed'),state.running?state.rpm:0,'RPM'),
        badge(t('الزمن','Elapsed'),state.elapsed.toFixed(1),'s'),
        badge(t('التوازن','Balance'),rotorBalance(state.slots)?t('متوازن','Balanced'):t('غير متوازن','Unbalanced')),
        badge(t('فصل أول عينة','First sample separated'),values.length?(values[0]*100).toFixed(1):'—','%'));
      status.textContent=reportedError;
      if(reportedError)stage.message(reportedError);
      if(!state.running)readings.replaceChildren(...state.results.map(row=>el('p',{},tubeNames[row.sample]()+' · '+row.rpm+' RPM · '+
        row.seconds.toFixed(1)+' s · '+(row.fraction*100).toFixed(2)+'%')),
        ...state.results.slice(-2).map(row=>plot(Array.from({length:21},(_,i)=>{const x=row.seconds*i/20;return {x,y:100*separation(row.sample,row.rpm,x)};}),
          {xLabel:'s',yLabel:'%',caption:tubeNames[row.sample]()+' · '+row.rpm+' RPM'})),
        ...(state.results.length?[button('CSV',()=>download('iraq-lab-separation.csv',csv([['slot','sample','rpm','time_s','separated_fraction'],
          ...state.results.map(r=>[r.slot+1,r.sample,r.rpm,r.seconds,r.fraction])]),'text/csv'),'im-btn')]:[]));
    }
    stationReport.disabled=microscope?!state.observations.length:state.running||!state.results.length;
    stage.render();
  }
  refresh();
  const instructions=microscope?t('اسحب شريحة إلى المنصة. اضغط العدسة لفتح المجال الاصطناعي.','Drag a slide onto the stage. Click the eyepiece to open the synthetic field.'):
    t('افتح الغطاء. ضع عينة وأنبوب موازنة في موضعين متقابلين. أغلق الغطاء وشغّل الجهاز.','Open the lid. Load a sample and counterweight in opposing slots. Close the lid and start.');
  return page(name,'',el('div',{class:'im-column'},stage.section,gauge,section(name,el('p',{},instructions),status,...keyboard)),
    section(t('المشاهدات','Observations'),readings,stationReport),null,el('div',{class:'im-tray-row'},stationLinks(track),
      button(t('احفظ المحطة','Save station'),()=>persist(ctx,track,state),'im-btn')));
}

import {el,button,locale} from '../ui.mjs';
import {format} from '../engine.mjs';
import {plot} from '../plot.mjs';
import {holes,group,components,defaultSignal,frequencies,waveforms,valuesFor,challenges,wiringPlan,circuitErrors,circuitStart,inspectCircuit,applyCircuit,circuitStep} from './breadboard.mjs';
import {breadboardScene} from './models.mjs';
import {createStage} from './stage.mjs';
import {t,pair,page,chooser,section,badge,results,persist,report,replaceControls,replaceContent} from './shared.mjs';

const source='https://learn.sparkfun.com/tutorials/how-to-use-a-breadboard/all';
const bundleName=type=>pair(components[type]);
const tools={W:'↝',R:'〰',C:'Ⅱ',LED:'◉',S:'⏽',L:'∿',red:'●',black:'●'};
export function circuitView(ctx){
  let state=structuredClone(ctx.data.immersive?.circuit??circuitStart());
  let reading=inspectCircuit(state),history=[],future=[],first=null,active='W',value=1,error=null,move=null,selected=null;
  const scopeView={time:.5,gain:5};
  const palette=el('div',{class:'im-tool-grid'});
  const guidance=el('div',{class:'im-guide','aria-live':'polite'});
  const feedback=el('div',{class:'im-feedback',role:'status'});
  const inventory=el('div',{class:'im-installed'});
  const meterRows=el('div',{class:'im-gauges'});
  const scope=el('div',{class:'im-scope'});
  const props=el('div',{class:'im-placement'});
  const tip=el('p',{class:'muted'});
  const mobileGuide=el('p',{class:'im-mobile-guide'});
  const pin=chooser(t('ثقب اللوحة','Breadboard hole'),holes.map(hole=>[hole,hole]),'A1');
  const voltage=chooser(t('جهد المصدر','Supply voltage'),[3.3,5,6,9].map(x=>[String(x),x+' V']),String(state.voltage),
    x=>dispatch({kind:'voltage',value:Number(x)}));
  const meter=chooser(t('نمط القياس','Meter mode'),[['V','V · '+t('جهد','Voltage')],['A','A · '+t('تيار','Current')],['Ω','Ω · '+t('مقاومة','Resistance')],
    ['scope',t('راسم الإشارة','Oscilloscope')]],state.meter,mode=>dispatch({kind:'meter',mode}));
  const signalPower=button(t('شغّل مولد الإشارة','Enable generator'),
    ()=>dispatch({kind:'signal',settings:{enabled:!state.signal?.enabled}}),'im-btn');
  const frequency=chooser(t('تردد المولّد','Generator frequency'),frequencies.map(f=>[String(f),f+' Hz']),
    String(state.signal?.frequency??50),f=>dispatch({kind:'signal',settings:{frequency:Number(f)}}));
  const wave=chooser(t('شكل الموجة','Waveform'),[['sine',t('جيبية','Sine')],['square',t('مربعة','Square')],
    ['triangle',t('مثلثية','Triangle')]],state.signal?.waveform??'sine',waveform=>dispatch({kind:'signal',settings:{waveform}}));
  const task=chooser(t('المهمة','Exercise'),Object.entries(challenges).map(([id,c])=>[id,pair(c.title)]),state.task,id=>load(circuitStart(id)));
  const undo=button(t('تراجع','Undo'),()=>{
    if(history.length){future.push(state);state=history.pop();error=null;first=null;refresh();}
  },'im-btn');
  const redo=button(t('إعادة','Redo'),()=>{
    if(future.length){history.push(state);state=future.pop();error=null;first=null;move=null;refresh();}
  },'im-btn');
  const free=button('',()=>dispatch({kind:'mode',guided:!state.guided}),'im-btn');
  const power=button('',()=>dispatch({kind:'power'}),'im-btn');
  const capture=button(t('ثبّت القراءة','Capture reading'),()=>dispatch({kind:'record'}),'primary im-btn');
  const stage=createStage({id:'circuit',title:t('لوحة breadboard وأجهزة القياس','Breadboard and instruments'),
    scene:({hot,drag})=>breadboardScene(state,reading,holes.includes(hot)?hot:null,first,drag,selected,scopeView),
    canDrag:id=>['red','black'].includes(id)||/^(part|stock|end)-/.test(id??''),
    targetFor:(tool,id)=>!tool?.startsWith('part-w')&&holes.includes(id),reduced:ctx.data.reduced,
    describe(id){
      if(id?.startsWith('stock-'))return pair(components[id.slice(6)])+' · '+t('اسحبها أو اضغط ثقبين','Drag or select two holes');
      if(id?.startsWith('part-w'))return t('اسحب وسط السلك لضبط انحنائه. Delete للحذف.','Drag the wire to shape its arc. Delete removes it.');
      if(id?.startsWith('part-'))return t('اسحب القطعة لنقل طرفها أو اضغط Delete للحذف.','Drag to move the terminal or press Delete to remove.');
      if(id==='signal-power')return t('شغّل مولّد الإشارة أو أطفئه','Toggle function generator');
      if(id==='signal-wave')return t('بدّل بين جيبية ومربعة ومثلثية','Cycle sine, square and triangle');
      if(id?.endsWith('-dial')||id?.startsWith('scope-')||id==='signal-frequency')return t('اسحب المقبض لتغيير الإعداد.','Drag the dial to adjust.');
      if(holes.includes(id))return id+' · '+group(id);
    },
    onAdjust:adjust,
    onDelete(){if(selected)dispatch({kind:'remove',id:selected});},
    onClick(id,item){
      if(id.endsWith('-dial')||id==='scope-time'||id==='scope-gain'||id==='signal-frequency'){adjust(id,1);return;}
      if(id==='signal-power'){dispatch({kind:'signal',settings:{enabled:!state.signal?.enabled}});return;}
      if(id==='signal-wave'){
        const wave=state.signal?.waveform??defaultSignal.waveform;
        dispatch({kind:'signal',settings:{waveform:waveforms[(waveforms.indexOf(wave)+1)%waveforms.length]}});return;
      }
      if(id==='power'){dispatch({kind:'power'});return;}
      if(id==='read-meter'){dispatch({kind:'record'});return;}
      if(id==='scope'){dispatch({kind:'meter',mode:'scope'});return;}
      if(id.startsWith('stock-')){select(id.slice(6));return;}
      if(id.startsWith('end-')){move={id:id.slice(4),end:'b'};refresh();return;}
      if(id.startsWith('part-')){
        selected=id.slice(5);first=null;move=null;
        if(state.parts.find(p=>p.id===selected)?.type==='S')dispatch({kind:'switch',id:selected});
        else refresh();
        return;
      }
      if(['red','black'].includes(id)){select(id);return;}
      useHole(id);
    },
    onDrop(id,hole,at,delta){
      if(id.startsWith('part-w')){
        const part=state.parts.find(p=>p.id===id.slice(5));
        if(part){selected=part.id;dispatch({kind:'bend',id:part.id,bend:Math.min(1.5,Math.max(.12,(part.bend??.48)+delta))});}
      }else if(id.startsWith('part-')||id.startsWith('end-')){
        if(hole)dispatch({kind:'move',id:id.replace(/^(part|end)-/,''),end:'b',hole});
      }else if(id.startsWith('palette:')||id.startsWith('stock-')){
        const type=id.split(/:|-/)[1];
        if(!Object.hasOwn(components,type)||!hole)return;
        select(type);useHole(hole);
      }else if(hole){select(id);useHole(hole);}
    }});
  function adjust(id,delta){
    const update=(values,value,kind,key)=>{
      const next=values[Math.min(values.length-1,Math.max(0,values.indexOf(value)+delta))];
      if(next!==value)dispatch({kind,[key]:next});
    };
    if(id==='voltage-dial')update([3.3,5,6,9],state.voltage,'voltage','value');
    else if(id==='signal-frequency'){
      const f=state.signal?.frequency??defaultSignal.frequency;
      dispatch({kind:'signal',settings:{frequency:frequencies[Math.min(frequencies.length-1,Math.max(0,frequencies.indexOf(f)+delta))]}});
    }
    else if(id==='meter-dial')update(['V','A','Ω','scope'],state.meter,'meter','mode');
    else{
      const [key,values]=id==='scope-time'?['time',[.05,.1,.2,.5,1]]:['gain',[1,2,5,10]];
      scopeView[key]=values[Math.min(values.length-1,Math.max(0,values.indexOf(scopeView[key])+delta))];
      stage.render();
    }
  }
  const log=results(state,{stage,id:'circuit',errorNames:circuitErrors,columns:['mode','voltage','value','unit','frequency'],
    labels:[t('الجهاز','Mode'),'DC V',t('القراءة','Measurement'),t('الوحدة','Unit'),'Hz'],
    csvRows:s=>[['mode','supply_V','measurement','unit','frequency_hz','waveform'],...s.readings.map(r=>[r.mode,r.voltage,r.value,r.unit,r.frequency??'',r.waveform??''])],
    save:s=>persist(ctx,'circuit',s),report:s=>{
      const r=s.readings.at(-1);
      report(ctx,{title:pair(challenges[s.task].title),model:s.task==='rc'?'rc':s.task==='divider'?'divider':s.task==='parallel'?'parallel':'ohm',
        value:r.value,unit:r.unit,source,theory:s.task==='rc'?'V_C(t) = V_S(1 − exp(−t/RC))':'ΣI = 0; V = IR',
        inputs:{'supply-v':r.voltage},samples:s.readings.map((item,i)=>({name:(i+1)+' · '+item.mode,
          value:item.value,unit:item.unit,meta:item.frequency?item.frequency+' Hz · '+item.waveform+' · RMS':item.voltage+' V (DC)'})),
        method:s.parts.map(p=>p.id.toUpperCase()+' '+p.a+' ↔ '+p.b+' · '+p.value).join('\n'),
        notes:[...s.errors.map(code=>pair(circuitErrors[code])),t('المجسات','Probes')+' · '+s.probe.red+' / '+s.probe.black].join('\n'),
        conclusion:s.task==='rc'?t('يزداد جهد المكثّف زمنياً عندما يُشحن عبر مقاومة.','Capacitor voltage rises as it charges through resistance.'):
          t('ربط المكوّنات يحدد مسار التيار والجهد عند العقد.','Component connections determine current paths and node voltages.')});
    }});
  function dispatch(action){
    move=null;
    const next=applyCircuit(state,action);
    history=[...history,state].slice(-36);future=[];state=next.state;error=next.error??null;refresh();
  }
  function load(next){
    history=[...history,state].slice(-36);future=[];state=next;first=null;move=null;active='W';value=1;error=null;refresh();
  }
  function select(id){
    active=id;move=null;value=id==='R'?330:id==='C'?100e-6:id==='L'?.05:1;first=null;error=null;refresh();
  }
  function useHole(hole){
    if(!holes.includes(hole))return;
    if(move){dispatch({kind:'move',...move,hole});return;}
    if(['red','black'].includes(active)){dispatch({kind:'probe',lead:active,hole});return;}
    if(!first){first=hole;pin.control.value=hole;refresh();return;}
    const a=first;first=null;
    dispatch({kind:'place',type:active,a,b:hole,value});
  }
  function refresh(){
    if(selected&&!state.parts.some(p=>p.id===selected))selected=null;
    reading=inspectCircuit(state);
    task.control.value=state.task;voltage.control.value=String(state.voltage);meter.control.value=state.meter;
    signalPower.textContent=state.signal?.enabled?t('أطفئ مولد الإشارة','Disable generator'):t('شغّل مولد الإشارة','Enable generator');
    signalPower.setAttribute('aria-pressed',String(!!state.signal?.enabled));
    frequency.control.value=String(state.signal?.frequency??50);wave.control.value=state.signal?.waveform??'sine';
    undo.disabled=!history.length;redo.disabled=!future.length;
    power.textContent=state.power?t('أطفئ المصدر','Power off'):t('شغّل المصدر','Power on');
    power.setAttribute('aria-pressed',String(state.power));
    free.textContent=state.guided?t('الوضع الحر','Free mode'):t('الوضع التعليمي','Guided mode');
    free.setAttribute('aria-pressed',String(!state.guided));
    const next=circuitStep(state,reading);
    const guide=state.guided?next?pair(next):t('كملت القياس المطلوب. احفظ جلستك أو جهّز تقريرك.','Target measurement recorded. Save the session or prepare your report.'):
      t('اربط القطع وبدّل نمط القياس. حماية المصـدر تبقى فعّالة.','Explore different layouts and meter modes. Supply protection remains active.');
    mobileGuide.textContent=guide;
    guidance.replaceChildren(el('strong',{},pair(challenges[state.task].goal)),el('p',{},guide),
      el('details',{},el('summary',{},t('خريطة التوصيل والمساعدة','Wiring map and help')),
        el('p',{class:'muted'},t('ثقوب A–E في العمود الواحد متصلة، وكذلك F–J. الشق يفصل بين النصفين. سكتا + و− العلويتان مرتبطتان بمصدر المختبر.',
          'A–E in each column share a strip, as do F–J. The centre trench separates them. The upper + and − rails are wired to the supply.')),
        el('p',{class:'muted'},t('للتيار ضع الملتيميتر ضمن المسار. وضعه عبر السكّتين يولّد حملاً زائداً ويفصل الحماية.',
          'Insert the ammeter into the circuit path. Connecting it across power rails overloads the supply.')),
        el('details',{},el('summary',{},t('اعرض اقتراحاً للتوصيل','Show a wiring suggestion')),
          el('ol',{},wiringPlan(state.task).map(part=>el('li',{},bundleName(part.type)+' · ',el('bdi',{},part.a+' → '+part.b),
            part.type==='R'?' · '+part.value+' Ω':part.type==='C'?' · '+Math.round(part.value*1e6)+' µF':''))))));
    replaceControls(palette,Object.keys(tools).map(id=>{
      const name=id==='red'?t('المجس الأحمر','Red probe'):id==='black'?t('المجس الأسود','Black probe'):bundleName(id);
      const node=button([el('span',{class:'im-tool-icon '+(id==='red'?'im-probe-red':''),'aria-hidden':'true'},tools[id]),name],
        ()=>select(id),'im-tool',{'data-control-key':id,'aria-pressed':String(active===id),draggable:Object.hasOwn(components,id)?'true':null});
      if(Object.hasOwn(components,id))node.addEventListener('dragstart',event=>event.dataTransfer.setData('application/x-iraq-component',id));
      return node;
    }));
    const values=valuesFor(active);
    replaceContent(props,values.length>1?chooser(t('قيمة العنصر','Component value'),values.map(x=>[String(x),
      active==='C'?Math.round(x*1e6)+' µF':active==='L'?x*1000+' mH':x+' Ω']),String(value),x=>{value=Number(x);}).node:null,
      first?button(t('ألغِ الطرف الأول','Cancel first terminal'),()=>{first=null;refresh();},'im-btn'):null);
    tip.textContent=move?t('اختَر ثقباً جديداً لهذا الطرف.','Choose a new hole for this terminal.'):first?t('الطرف الأول '+first+' ضمن '+group(first)+'. اختَر الطرف الثاني.',
      'First terminal '+first+' on '+group(first)+'. Place the second terminal.'):
      ['red','black'].includes(active)?t('اختَر ثقباً لوضع المجس.','Choose a hole for the probe.'):
        t('اختَر ثقب الطرف الأول ثم الثاني، أو اسحب القطعة من الشريط إلى الثقب الأول.','Pick two holes or drag the component from the tray to its first hole.');
    inventory.replaceChildren(...state.parts.map(part=>el('div',{class:'im-part'},el('bdi',{},part.id.toUpperCase()+' · '+part.a+' ↔ '+part.b),
      el('div',{class:'im-tray-row'},
        part.type==='S'?button(part.closed?t('افتح المفتاح','Open switch'):t('أغلق المفتاح','Close switch'),
          ()=>dispatch({kind:'switch',id:part.id}),'im-btn'):null,
        part.type==='LED'?button(t('اقلب الطرفين','Reverse leads'),()=>dispatch({kind:'flip',id:part.id}),'im-btn'):null,
        button(t('حرّك الطرف','Move terminal'),()=>{move={id:part.id,end:'b'};first=null;refresh();pin.control.focus();},'im-btn',
          {'aria-label':t('حرّك طرف ','Move terminal ')+part.id}),
        button(t('أزل','Remove'),()=>dispatch({kind:'remove',id:part.id}),'im-btn',{'aria-label':t('أزل ','Remove ')+part.id})))));
    const trips=['short','overcurrent'].includes(reading.fault);
    const lamp=Object.values(reading.lamps??{}).some(x=>x>.001);
    const v=reading.meter?.value;
    meterRows.replaceChildren(badge(state.signal?.enabled?'AC':'DC',trips?'TRIP':state.signal?.enabled?state.signal.frequency:state.power?state.voltage:'OFF',state.signal?.enabled?'Hz':'V'),
      badge(state.meter==='scope'?t('الراسم','Scope'):t('الملتيميتر','Multimeter'),Number.isFinite(v)?format(v,locale):'OL',
        reading.meter?.unit),
      badge('LED',lamp?'ON':'OFF',null),
      badge(t('تيار المصدر','Supply current'),Number.isFinite(reading.load)?format(reading.load*1000,locale):'—','mA'));
    replaceContent(scope,reading.meter?.points?section(t('راسم الإشارة','Oscilloscope'),plot(reading.meter.points,{xLabel:'t [s]',yLabel:'V'}),
      reading.meter.response?plot(reading.meter.response,{xLabel:'log₁₀ f [Hz]',yLabel:'Gain [dB]'}):null,
      reading.meter.frequency?null:el('p',{class:'muted'},t('استجابة خطوة من مكثّف غير مشحون، بخطوة زمنية ثابتة.',
        'Step response from an initially discharged capacitor at a fixed time step.'))):null);
    const fault=error??reading.fault??(state.power&&reading.meter?.fault==='open'?'open':null);
    feedback.classList.toggle('im-fault',!!fault);
    feedback.textContent=fault?pair(circuitErrors[fault]):state.probe.red||state.probe.black?
      t('أحمر ','Red ')+(state.probe.red??'—')+' · '+t('أسود ','Black ')+(state.probe.black??'—'):
      t('المصدر متصل بالسكّتين العلويتين. اختَر قطعة وابدأ التوصيل.','The power supply feeds the upper rails. Choose a component to start wiring.');
    stage.select(first??(selected?'part-'+selected:null));
    if(fault)stage.message(pair(circuitErrors[fault]));
    else if(first)stage.message(t('اختَر الطرف الثاني. الطرف الأول ','Choose the other terminal. First terminal ')+first);
    log.update(state);
  }
  refresh();
  return page(t('مختبر الدوائر 3D','3D electronics lab'),t('ركّب الدائرة بيدك، وصّل المجسّين، وشخّص سبب العطل.','Build a circuit, place the probes and diagnose what went wrong.'),
    el('div',{class:'im-column'},mobileGuide,stage.section,meterRows,
      section(t('صينية المكوّنات والمجسّات','Components and probes'),palette,props,tip,
        el('details',{},el('summary',{},t('اختيار الثقب بلوحة المفاتيح','Choose a hole using the keyboard')),
          el('div',{class:'im-tray-row'},pin.node,button(t('ضع في الثقب','Use hole'),()=>useHole(pin.control.value),'im-btn'))),feedback),scope),
    el('aside',{class:'im-column'},section(t('بطاقة التجربة','Experiment card'),task.node,guidance,
      el('div',{class:'im-tray-row'},button(t('حمّل مثالاً مركّباً','Load worked setup'),()=>load(circuitStart(state.task,true)),'im-btn'))),
      section(t('أجهزة القياس','Instruments'),el('div',{class:'im-fields'},voltage.node,meter.node),
        el('div',{class:'im-tray-row'},power,capture),el('p',{class:'muted'},t('مجس أحمر للقياس ومجس أسود للمرجع. اختر Ω بعد إطفاء التغذية.',
          'Use red for measurement and black for reference. Switch the supply off before choosing Ω.'))),
      section(t('مولّد الإشارة','Function generator'),el('div',{class:'im-fields'},frequency.node,wave.node),signalPower),
      section(t('العناصر المثبّتة','Installed components'),inventory)),
    log.panel,el('div',{class:'im-tray-row'},free,undo,redo,button(t('افرغ اللوحة','Clear board'),()=>load(circuitStart(state.task)),'im-btn')));
}

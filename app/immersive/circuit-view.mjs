import {projectControls} from './board-project-view.mjs';
import {scopeRows} from './signals.mjs';
import {csv} from '../storage.mjs';
import {el,button,locale,formField,download} from '../ui.mjs';
import {format} from '../engine.mjs';
import {plot} from '../plot.mjs';
import {holes,group,components,terminalNames,defaultSignal,frequencies,waveforms,valuesFor,challenges,wiringPlan,circuitErrors,boardSchematic,circuitStart,inspectCircuit,applyCircuit,circuitStep} from './breadboard.mjs';
import {breadboardScene} from './models.mjs';
import {createStage} from './stage.mjs';
import {t,pair,page,chooser,section,badge,results,persist,report,replaceControls,replaceContent} from './shared.mjs';

const source='https://learn.sparkfun.com/tutorials/how-to-use-a-breadboard/all';
const bundleName=type=>pair(components[type]);
const leads=['red','black','red-b','black-b'];
const tools={NM:'⌁',NB:'↗',SD:'▷',PD:'◈',RV:'↗',D:'▷',Z:'↯','red-b':'●','black-b':'●',W:'↝',R:'〰',C:'Ⅱ',LED:'◉',S:'⏽',L:'∿',red:'●',black:'●'};
const preferred={R:330,C:100e-6,L:.05,RV:1000,D:.7,Z:3.3,SD:.3,PD:.5,NM:2,NB:100};
const partValue=(type,value)=>type==='C'?Math.round(value*1e6)+' µF':type==='L'?value*1000+' mH':
  ['D','SD','Z','NM'].includes(type)?value+' V':type==='PD'?value+' mA (Iph)':type==='NB'?'β '+value:value+' Ω';
export function circuitView(ctx){
  let state=structuredClone(ctx.data.immersive?.circuit??circuitStart());
  let measuredState=state,reading=inspectCircuit(state),history=[],future=[],first=null,second=null,active='W',value=1,error=null,move=null,selected=null;
  const scopeView={time:.5,gain:5,trigger:'auto',offset:0,frozen:null};
  const palette=el('div',{class:'im-tool-grid'});
  const guidance=el('div',{class:'im-guide','aria-live':'polite'});
  const feedback=el('div',{class:'im-feedback',role:'status'});
  const inventory=el('div',{class:'im-installed'});
  const netlist=el('div',{class:'im-netlist'});
  const schematic=el('details',{},el('summary',{},t('مخطط العقد والتوصيل','Circuit connectivity')),netlist);
  const toolSearch=el('input',{type:'search',placeholder:t('ابحث عن قطعة أو مجس','Find a component or probe')});
  toolSearch.addEventListener('input',()=>refresh());
  schematic.addEventListener('toggle',()=>{if(schematic.open)updateNetlist();});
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
  function numeric(label,key,min,max,step){
    const input=el('input',{type:'number',min,max,step,value:state.signal?.[key]??defaultSignal[key]});
    input.addEventListener('change',()=>{if(input.value!==''&&input.checkValidity())dispatch({kind:'signal',settings:{[key]:Number(input.value)}});
      else input.value=state.signal?.[key]??defaultSignal[key];});
    return {node:formField(label,input),input,key};
  }
  const signalInputs=[
    numeric(t('تردد المولّد Hz','Generator frequency Hz'),'frequency',10,20000,1),
    numeric(t('سعة القمة V','Peak amplitude V'),'peak',.1,5,.1),
    numeric(t('إزاحة DC V','DC offset V'),'offset',-5,5,.1),
    numeric(t('دورة المربعة 0–1','Square-wave duty 0–1'),'duty',.1,.9,.01)
  ];
  const output=chooser(t('سكك خرج المولّد','Generator output rails'),[['main','P / N'],['aux','U / V']],state.signal?.output??'main',
    output=>dispatch({kind:'signal',settings:{output}}));
  const currentLimit=chooser(t('حد تيار DC','DC current limit'),[[.01,'10 mA'],[.025,'25 mA'],[.05,'50 mA']].map(([x,label])=>[String(x),label]),
    String(state.currentLimit??.05),value=>dispatch({kind:'current-limit',value:Number(value)}));
  const trigger=chooser(t('زناد الراسم','Scope trigger'),[['auto',t('تلقائي','Auto')],['rising',t('صاعد','Rising')],['falling',t('هابط','Falling')]],'auto',
    value=>{scopeView.trigger=value;stage.render();});
  const position=chooser(t('موضع الإشارة','Vertical position'),[-.25,0,.25].map(x=>[String(x),String(x)]),'0',
    value=>{scopeView.offset=Number(value);stage.render();});
  const hold=button(t('جمّد الموجة','Hold waveform'),()=>{
    scopeView.frozen=scopeView.frozen?null:{meter:reading.meter,channelB:reading.channelB};
    hold.setAttribute('aria-pressed',String(!!scopeView.frozen));updateWaveExport();stage.render();
  },'im-btn',{'aria-pressed':'false'});
  const wave=chooser(t('شكل الموجة','Waveform'),[['sine',t('جيبية','Sine')],['square',t('مربعة','Square')],
    ['triangle',t('مثلثية','Triangle')]],state.signal?.waveform??'sine',waveform=>dispatch({kind:'signal',settings:{waveform}}));
  const exportTrace=button(t('نزّل نقاط الموجة','Download waveform points'),()=>{
    const frame=scopeView.frozen??reading;
    download('iraq-lab-scope.csv',csv([['time_s','channel_a_v','channel_b_v'],
      ...scopeRows(frame.meter,frame.channelB)]),'text/csv;charset=utf-8');
  },'im-btn');
  function updateWaveExport(){
    const frame=scopeView.frozen??reading;
    exportTrace.disabled=!(frame.meter?.points||frame.channelB?.points);
  }
  const task=chooser(t('المهمة','Exercise'),Object.entries(challenges).map(([id,c])=>[id,pair(c.title)]),state.task,id=>load(circuitStart(id)));
  const undo=button(t('تراجع','Undo'),()=>{
    if(history.length){future.push(state);state=history.pop();error=null;first=null;second=null;refresh();}
  },'im-btn');
  const redo=button(t('إعادة','Redo'),()=>{
    if(future.length){history.push(state);state=future.pop();error=null;first=null;second=null;move=null;refresh();}
  },'im-btn');
  const free=button('',()=>dispatch({kind:'mode',guided:!state.guided}),'im-btn');
  const power=button('',()=>dispatch({kind:'power'}),'im-btn');
  const capture=button(t('ثبّت القراءة','Capture reading'),()=>dispatch({kind:'record'}),'primary im-btn');
  const stage=createStage({id:'circuit',title:t('لوحة breadboard وأجهزة القياس','Breadboard and instruments'),
    scene:({hot,drag})=>breadboardScene(state,reading,holes.includes(hot)?hot:null,first,drag,selected,scopeView),
    canDrag:id=>leads.includes(id)||/^(part|stock|end)-/.test(id??''),
    targetFor:(tool,id)=>!tool?.startsWith('part-w')&&holes.includes(id),reduced:ctx.data.reduced,
    describe(id){
      if(id?.startsWith('stock-'))return pair(components[id.slice(6)])+' · '+t('اسحبها أو اختَر الأطراف','Drag or select the terminals');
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
        selected=id.slice(5);first=null;second=null;move=null;
        if(state.parts.find(p=>p.id===selected)?.type==='S')dispatch({kind:'switch',id:selected});
        else refresh();
        return;
      }
      if(leads.includes(id)){select(id);return;}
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
        if(active!==type||!first)select(type);useHole(hole);
      }else if(hole){select(id);useHole(hole);}
    }});
  function adjust(id,delta){
    const update=(values,value,kind,key)=>{
      const next=values[Math.min(values.length-1,Math.max(0,values.indexOf(value)+delta))];
      if(next!==value)dispatch({kind,[key]:next});
    };
    if(id==='voltage-dial')update([3.3,5,6,9],state.voltage,'voltage','value');
    else if(id==='current-dial')update([.01,.025,.05],state.currentLimit??.05,'current-limit','value');
    else if(id==='amplitude-dial'){
      const peak=Math.max(.1,Math.min(5,Math.round(((state.signal?.peak??1)+delta*.1)*10)/10));
      dispatch({kind:'signal',settings:{peak}});
    }
    else if(id==='signal-frequency'){
      const f=state.signal?.frequency??defaultSignal.frequency;
      const closest=frequencies.reduce((a,b)=>Math.abs(b-f)<Math.abs(a-f)?b:a);
      dispatch({kind:'signal',settings:{frequency:frequencies[Math.min(frequencies.length-1,Math.max(0,frequencies.indexOf(closest)+delta))]}});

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
    history=[...history,state].slice(-36);future=[];state=next;first=null;second=null;move=null;active='W';value=1;error=null;refresh();
  }
  function select(id){
    active=id;move=null;value=preferred[id]??1;first=null;second=null;error=null;refresh();
  }
  function useHole(hole){
    if(!holes.includes(hole))return;
    if(move){dispatch({kind:'move',...move,hole});return;}
    if(leads.includes(active)){dispatch({kind:active.endsWith('-b')?'probe-b':'probe',lead:active.split('-')[0],hole});return;}
    if(!first){first=hole;pin.control.value=hole;refresh();return;}
    const names=terminalNames(active);
    if(names&&!second){if(hole!==first){second=hole;refresh();}return;}
    const a=first,b=second??hole;first=null;second=null;
    dispatch({kind:'place',type:active,a,b,...(names?{c:hole}:{}),value});
  }
  function updateNetlist(){
    const diagram=boardSchematic(state);
    const entries=diagram.components.map(({id,a,b,c,type,value})=>el('li',{dir:'ltr'},
      el('bdi',{},a+' ── '+id.toUpperCase()+' ['+type+'] '+value+' ── '+b+(c?' · '+terminalNames(type)[2]+' → '+c:''))));
    const groups=new Set(diagram.components.flatMap(part=>part.c?[part.a,part.b,part.c]:[part.a,part.b]));
    netlist.replaceChildren(el('p',{dir:'ltr'},'DC  '+diagram.dc.join(' ↔ ')+'   ·   AC  '+diagram.ac.join(' ↔ ')),
      el('ul',{},entries),el('ul',{},[...groups].map(node=>el('li',{dir:'ltr'},node+' = '+diagram.groups.get(node).join(' · ')))));
  }
  function refresh(){
    if(selected&&!state.parts.some(p=>p.id===selected))selected=null;
    if(state!==measuredState){reading=inspectCircuit(state);measuredState=state;}
    updateWaveExport();
    task.control.value=state.task;voltage.control.value=String(state.voltage);meter.control.value=state.meter;
    signalPower.textContent=state.signal?.enabled?t('أطفئ مولد الإشارة','Disable generator'):t('شغّل مولد الإشارة','Enable generator');
    signalPower.setAttribute('aria-pressed',String(!!state.signal?.enabled));
    for(const entry of signalInputs)entry.input.value=state.signal?.[entry.key]??defaultSignal[entry.key];
    output.control.value=state.signal?.output??'main';currentLimit.control.value=String(state.currentLimit??.05);
    wave.control.value=state.signal?.waveform??'sine';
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
    const query=toolSearch.value.trim().toLocaleLowerCase();
    replaceControls(palette,Object.keys(tools).map(id=>{
      const name=leads.includes(id)?(id.startsWith('red')?t('المجس الأحمر','Red probe'):t('المجس الأسود','Black probe'))+(id.endsWith('-b')?' B':''):bundleName(id);
      if(query&&!name.toLocaleLowerCase().includes(query)&&!id.toLowerCase().includes(query))return null;
      const node=button([el('span',{class:'im-tool-icon '+(id==='red'?'im-probe-red':''),'aria-hidden':'true'},tools[id]),name],
        ()=>select(id),'im-tool',{'data-control-key':id,'aria-pressed':String(active===id),draggable:Object.hasOwn(components,id)?'true':null});
      if(Object.hasOwn(components,id))node.addEventListener('dragstart',event=>event.dataTransfer.setData('application/x-iraq-component',id));
      return node;
    }).filter(Boolean));
    if(schematic.open)updateNetlist();
    const values=valuesFor(active);
    replaceContent(props,values.length>1?chooser(t('قيمة العنصر','Component value'),values.map(x=>[String(x),
      partValue(active,x)]),String(value),x=>{value=Number(x);}).node:null,
      first?button(t('ألغِ تحديد الأطراف','Cancel terminal selection'),()=>{first=null;second=null;refresh();},'im-btn'):null);
    const nextLead=terminalNames(active)?.[second?2:first?1:0];
    tip.textContent=nextLead?t('ثبّت الطرف '+nextLead,'Place terminal '+nextLead):move?t('اختَر ثقباً جديداً لهذا الطرف.','Choose a new hole for this terminal.'):first?t('الطرف الأول '+first+' ضمن '+group(first)+'. اختَر الطرف الثاني.',
      'First terminal '+first+' on '+group(first)+'. Place the second terminal.'):
      leads.includes(active)?t('اختَر ثقباً لوضع المجس.','Choose a hole for the probe.'):
        t('اختَر ثقب الطرف الأول ثم الثاني، أو اسحب القطعة من الشريط إلى الثقب الأول.','Pick two holes or drag the component from the tray to its first hole.');
    inventory.replaceChildren(...state.parts.map(part=>el('div',{class:'im-part'},el('bdi',{},part.id.toUpperCase()+' · '+part.a+' ↔ '+part.b+(part.c?' · '+part.c:'')),
      el('div',{class:'im-tray-row'},
        part.type==='S'?button(part.closed?t('افتح المفتاح','Open switch'):t('أغلق المفتاح','Close switch'),
          ()=>dispatch({kind:'switch',id:part.id}),'im-btn'):null,
        ['RV','SD','PD','Z','NM','NB'].includes(part.type)?chooser(t('قيمة العنصر','Component value'),valuesFor(part.type).map(x=>[String(x),partValue(part.type,x)]),String(part.value),
          x=>dispatch({kind:'adjust-part',id:part.id,value:Number(x)})).node:null,
        ['LED','D','Z','SD','PD'].includes(part.type)?button(t('اقلب الطرفين','Reverse leads'),()=>dispatch({kind:'flip',id:part.id}),'im-btn'):null,
        part.c?button(t('حرّك طرف التحكم','Move control lead'),()=>{move={id:part.id,end:'c'};first=null;second=null;refresh();pin.control.focus();},'im-btn'):null,
        button(t('حرّك الطرف','Move terminal'),()=>{move={id:part.id,end:'b'};first=null;second=null;refresh();pin.control.focus();},'im-btn',
          {'aria-label':t('حرّك طرف ','Move terminal ')+part.id}),
        button(t('أزل','Remove'),()=>dispatch({kind:'remove',id:part.id}),'im-btn',{'aria-label':t('أزل ','Remove ')+part.id})))));
    const trips=['short','overcurrent'].includes(reading.fault);
    const lamp=Object.values(reading.lamps??{}).some(x=>x>.001);
    const v=reading.meter?.value;
    meterRows.replaceChildren(...[badge(state.signal?.enabled?'AC':'DC',trips?'TRIP':state.signal?.enabled?state.signal.frequency:state.power?state.voltage:'OFF',state.signal?.enabled?'Hz':'V'),
      badge(state.meter==='scope'?t('الراسم','Scope'):t('الملتيميتر','Multimeter'),Number.isFinite(v)?format(v,locale):'OL',
        reading.meter?.unit),
      reading.channelB?badge(t('قناة B','Channel B'),Number.isFinite(reading.channelB.value)?format(reading.channelB.value,locale):'OL',reading.channelB.unit):null,
      badge('LED',lamp?'ON':'OFF',null),
      badge(t('تيار المصدر','Supply current'),Number.isFinite(reading.load)?format(reading.load*1000,locale):'—','mA')].filter(Boolean));
    replaceContent(scope,reading.meter?.points?section(t('راسم الإشارة','Oscilloscope'),plot(reading.meter.points,{xLabel:'t [s]',yLabel:'V'}),
      reading.channelB?.points?plot(reading.channelB.points,{xLabel:'CH B · t [s]',yLabel:'V'}):null,
      reading.meter.response?plot(reading.meter.response,{xLabel:'log₁₀ f [Hz]',yLabel:'Gain [dB]'}):null,
      reading.meter.response?plot(reading.meter.response.map(p=>({x:p.x,y:p.phase})),{xLabel:'log₁₀ f [Hz]',yLabel:'Phase [°]'}):null,
      reading.meter.metrics?el('p',{dir:'ltr'},'CH A · '+reading.meter.metrics.peakToPeak.toFixed(3)+' Vpp · '+reading.meter.metrics.rms.toFixed(3)+' V RMS'+(reading.meter.metrics.frequency?' · '+reading.meter.metrics.frequency.toFixed(1)+' Hz':'')):null,
      reading.meter.frequency?null:el('p',{class:'muted'},t('استجابة خطوة من مكثّف غير مشحون، بخطوة زمنية ثابتة.',
        'Step response from an initially discharged capacitor at a fixed time step.'))):null);
    const fault=error??reading.fault??(state.power&&reading.meter?.fault==='open'?'open':null);
    feedback.classList.toggle('im-fault',!!fault);
    feedback.textContent=fault?pair(circuitErrors[fault]):state.probe.red||state.probe.black?
      t('أحمر ','Red ')+(state.probe.red??'—')+' · '+t('أسود ','Black ')+(state.probe.black??'—'):
      t('المصدر متصل بالسكّتين العلويتين. اختَر قطعة وابدأ التوصيل.','The power supply feeds the upper rails. Choose a component to start wiring.');
    stage.select(first??(selected?'part-'+selected:null));
    if(fault)stage.message(pair(circuitErrors[fault]));
    else if(first)stage.message(t('ثبّت الطرف ','Place terminal ')+(terminalNames(active)?.[second?2:1]??t('الثاني','2')));
    log.update(state);
  }
  refresh();
  return page(t('مختبر الدوائر 3D','3D electronics lab'),t('ركّب الدائرة بيدك، وصّل المجسّين، وشخّص سبب العطل.','Build a circuit, place the probes and diagnose what went wrong.'),
    el('div',{class:'im-column'},mobileGuide,stage.section,meterRows,
      section(t('صينية المكوّنات والمجسّات','Components and probes'),formField(t('ابحث في المخزون','Search inventory'),toolSearch),palette,props,tip,
        el('details',{},el('summary',{},t('اختيار الثقب بلوحة المفاتيح','Choose a hole using the keyboard')),
          el('div',{class:'im-tray-row'},pin.node,button(t('ضع في الثقب','Use hole'),()=>useHole(pin.control.value),'im-btn'))),feedback),scope),
    el('aside',{class:'im-column'},section(t('بطاقة التجربة','Experiment card'),task.node,guidance,
      el('div',{class:'im-tray-row'},button(t('حمّل مثالاً مركّباً','Load worked setup'),()=>load(circuitStart(state.task,true)),'im-btn'))),
      section(t('أجهزة القياس','Instruments'),el('div',{class:'im-fields'},voltage.node,meter.node,currentLimit.node),
        el('div',{class:'im-tray-row'},power,capture),el('p',{class:'muted'},t('مجس أحمر للقياس ومجس أسود للمرجع. اختر Ω بعد إطفاء التغذية.',
          'Use red for measurement and black for reference. Switch the supply off before choosing Ω.'))),
      section(t('الراسم','Oscilloscope'),trigger.node,position.node,hold,exportTrace),
      section(t('مولّد الإشارة','Function generator'),el('div',{class:'im-fields'},...signalInputs.map(i=>i.node),wave.node,output.node),signalPower),
      section(t('العناصر المثبّتة','Installed components'),schematic,inventory),projectControls(ctx,()=>state,load)),
    log.panel,el('div',{class:'im-tray-row'},free,undo,redo,button(t('افرغ اللوحة','Clear board'),()=>load(circuitStart(state.task)),'im-btn')));
}

import {measureNetwork,traceNetwork,sweepNetwork} from '../omega/network.mjs';

export const columns=63;
export const letters=['P','N','A','B','C','D','E','F','G','H','I','J','U','V'];
export const holes=letters.flatMap(row=>Array.from({length:'PNUV'.includes(row)?50:columns},(_,i)=>row+(i+1)));
const holeSet=new Set(holes);
export const frequencies=[20,50,100,500,1000];
export const waveforms=['sine','square','triangle'];
export const defaultSignal={enabled:false,frequency:50,waveform:'sine'};
const presets={L:[.01,.05,.1],R:[100,220,330,1000,2000,4700,10000],C:[1e-6,10e-6,100e-6],LED:[1],S:[1],W:[1]};
const label=(ar,en)=>[ar,en];
export const components={W:label('سلك توصيل','Jumper wire'),R:label('مقاومة','Resistor'),C:label('مكثّف','Capacitor'),
  L:label('ملف حث','Inductor'),LED:label('صمام LED','LED'),S:label('مفتاح','Switch')};
export const circuitErrors={
  live:label('أطفئ المصدر قبل تغيير التوصيلات.','Turn off the supply before changing connections.'),
  sameGroup:label('طرفا القطعة على الشريط الموصل نفسه. انقل أحدهما إلى مجموعة ثانية.','Both leads sit on the same connected strip. Move one lead to another group.'),
  occupied:label('الثقب مستخدم. اختَر ثقباً ثانياً من المجموعة نفسها.','This hole is occupied. Choose another hole in the same group.'),
  same:label('الطرفان يحتاجان نقطتين مختلفتين.','Terminals need two distinct points.'),
  short:label('حماية المصدر اشتغلت: ربط مباشر بين خطّي التغذية. أطفئ المصدر وأزل مسار القصر.','Supply protection tripped: a direct connection joins both power rails. Power off and remove the short.'),
  overcurrent:label('حماية المصدر اشتغلت: التيار يتجاوز 50 mA. جرّب مقاومة تحدّ التيار.','Supply protection tripped: current exceeds 50 mA. Add a current-limiting resistor.'),
  open:label('المسار مفتوح أو المرجع عائم. راجع السلك الراجع والسكك.','The path is open or the reference is floating. Check the return jumper and rails.'),
  reversed:label('الـLED موصول بعكس القطبية. أطفئ المصدر وبدّل طرفيه.','The LED is reverse biased. Turn off power and reverse its leads.'),
  resistanceLive:label('اقطع التغذية قبل القياس بوضع Ω.','Disconnect power before measuring resistance.'),
  probes:label('ركّب المجس الأحمر والأسود في نقطتين مختلفتين.','Place the red and black probes in different holes.'),
  power:label('شغّل مصدر الطاقة أولاً.','Switch on the power supply first.'),
  scope:label('الراسم يدعم شبكة خطية وفيها مكثف أو ملف حث.','The scope supports linear networks with a capacitor or an inductor.'),
  task:label('أكمل المسار المطلوب حسب بطاقة الخطوة.','Complete the connections in the current step.'),
  limit:label('وصلت إلى حد العناصر على اللوحة.','The component limit has been reached.'),
  unsupported:label('هذه التركيبة خارج حدود النموذج. راجع التوصيلات.','This configuration falls outside the model. Check the wiring.')
};
export const challenges={
 led:{title:label('شغّل LED بأمان','Light an LED safely'),goal:label('مسار 5 V يمر بمقاومة ثم LED ويرجع للأرضي.','Build a 5 V path through a resistor and LED and return it to ground.')},
 divider:{title:label('قِس مقسّم الجهد','Measure a voltage divider'),goal:label('ركّب 1 kΩ و2 kΩ على التوالي وقِس عقدة الوسط.','Build a series 1 kΩ and 2 kΩ divider and probe its midpoint.')},
 rc:{title:label('ارصد شحن المكثّف','Observe capacitor charging'),goal:label('ركّب 1 kΩ و100 µF وقِس شحن المكثّف بالراسم.','Build a 1 kΩ and 100 µF circuit and observe the charging capacitor on the scope.')},
 series:{title:label('مقاومات على التوالي','Resistors in series'),goal:label('قِس المقاومة الكلية 3 kΩ مع إطفاء التغذية.','Measure the 3 kΩ total with the supply off.')},
 parallel:{title:label('مقاومات على التوازي','Resistors in parallel'),goal:label('قِس كلاً من المقاومتين المتوازيتين بين عقدتين؛ المتوقع 500 Ω.','Probe the two nodes of the parallel resistors; expect 500 Ω.')}
};
const pin=(id,type,a,b,value=1)=>({id,type,a,b,value,closed:false});
const w=(id,a,b)=>pin(id,'W',a,b);
const challengeParts={
 led:()=>[w('w1','P1','A2'),pin('r1','R','B2','A6',330),pin('led1','LED','B6','A9'),w('w2','B9','N8')],
 divider:()=>[w('w1','P1','A2'),pin('r1','R','B2','A5',1000),pin('r2','R','B5','A9',2000),w('w2','B9','N8')],
 rc:()=>[w('w1','P1','A2'),pin('r1','R','B2','A6',1000),pin('c1','C','B6','A9',100e-6),w('w2','B9','N8')],
 series:()=>[pin('r1','R','B2','A5',1000),pin('r2','R','B5','A9',2000)],
 parallel:()=>[pin('r1','R','A2','A9',1000),pin('r2','R','C2','C9',1000)]
};
export const wiringPlan=task=>challengeParts[task]();
export const circuitStart=(task='led',template=false)=>({
 task,guided:true,power:false,voltage:5,meter:'V',probe:{red:null,black:null},
 parts:template?challengeParts[task]():[],errors:[],readings:[]
});
export const valuesFor=type=>presets[type]??[];
export function group(hole){const [row,col]=[hole[0],hole.slice(1)];return ['P','N','U','V'].includes(row)?row:('ABCDE'.includes(row)?'upper':'lower')+col;}

function topology(parts,steady=false){
  const parents=new Map();
  function root(value){
    if(!parents.has(value))parents.set(value,value);
    let current=value;
    while(parents.get(current)!==current)current=parents.get(current);
    parents.set(value,current);return current;
  }
  for(const p of parts)if(p.type==='W'||p.type==='S'&&p.closed||steady&&p.type==='L')parents.set(root(group(p.a)),root(group(p.b)));
  return {node:h=>root(group(h)),pos:root('P'),neg:root('N')};
}
function connected(branches,origin){
  const found=new Set([origin]);
  let changes=true;
  while(changes){
    changes=false;
    for(const {a,b} of branches)if(found.has(a)!==found.has(b)){found.add(a);found.add(b);changes=true;}
  }
  return found;
}
function mapNetwork(branches,ground){
  const ids=new Map([[ground,0]]);
  const assign=a=>{if(!ids.has(a))ids.set(a,ids.size);return ids.get(a);};
  const net=branches.filter(p=>p.a!==p.b).map(p=>({...p,a:assign(p.a),b:assign(p.b)}));
  return {net,ids};
}
function reactiveBranches(s,net){return s.parts.filter(p=>['R','C','L','LED'].includes(p.type)).map(p=>({
  ...p,a:net.node(p.a),b:net.node(p.b)
}));}
function meters(s,net){
  const a=s.probe.red?net.node(s.probe.red):null,b=s.probe.black?net.node(s.probe.black):null;
  return {a,b};
}
function ohms(s,net,passive){
  if(s.power)return {fault:'resistanceLive'};
  const {a,b}=meters(s,net);
  if(a===null||b===null||s.probe.red===s.probe.black)return {fault:'probes'};
  if(a===b)return {value:0,unit:'Ω'};
  const resistors=passive.filter(p=>p.type==='R'&&p.a!==p.b);
  const cluster=connected(resistors,b);
  if(!cluster.has(a))return {fault:'open'};
  const {net:parts,ids}=mapNetwork([...resistors.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),
    {id:'metertest',type:'I',a:b,b:a,value:.001}],b);
  return {value:measureNetwork(parts).volts.get(ids.get(a))[0]/.001,unit:'Ω'};
}
function solvePowered(s,net,parts){
  if(net.pos===net.neg)return {fault:'short'};
  const {a,b}=meters(s,net);
  const front={id:'supply',type:'V',a:net.pos,b:net.neg,value:s.voltage};
  const resistors=parts.filter(p=>p.type==='R');
  const diodes=parts.filter(p=>p.type==='LED');
  if(s.meter==='A'&&a!==null&&b!==null&&a!==b)resistors.push({id:'meter',type:'R',a,b,value:.5});
  let solution,network,active=[];
  // Up to three LEDs, so each switch-state candidate can be checked against its branch inequalities.
  for(let choices=0;choices<(1<<diodes.length);choices++){
    active=diodes.filter((_,index)=>choices&(1<<index));
    const branches=[front,...resistors,...active.flatMap((p,i)=>[
      {id:'forward'+i,type:'V',a:p.a,b:'diode'+i,value:1.9},
      {id:'slope'+i,type:'R',a:'diode'+i,b:p.b,value:20}
    ])];
    const cluster=connected(branches,net.neg);
    network=mapNetwork(branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),net.neg);
    solution=measureNetwork(network.net);
    const voltage=node=>solution.volts.get(network.ids.get(node))?.[0];
    const correct=diodes.every(p=>{
      const va=voltage(p.a),vb=voltage(p.b);
      const idx=active.indexOf(p);
      return idx>=0?(solution.readings.find(read=>read.id==='slope'+idx)?.current[0]??0)>1e-9:
        va===undefined||vb===undefined||va-vb<=1.900001;
    });
    if(correct)break;
    solution=null;
  }
  if(!solution)return {fault:'unsupported'};
  const get=node=>solution.volts.get(network.ids.get(node))?.[0];
  const load=-solution.readings.find(row=>row.id==='supply').current[0];
  if(load>.05)return {fault:'overcurrent'};
  const lamps=Object.fromEntries(active.map((p,i)=>[p.id,solution.readings.find(row=>row.id==='slope'+i).current[0]]));
  const reversed=diodes.some(p=>get(p.a)!==undefined&&get(p.b)!==undefined&&get(p.a)<get(p.b));
  const meter=a===null||b===null||s.probe.red===s.probe.black?{fault:'probes'}:
    a===b?{value:0,unit:s.meter==='A'?'A':'V'}:
    get(a)===undefined||get(b)===undefined?{fault:'open'}:
    {value:(get(a)-get(b))/(s.meter==='A'?.5:1),unit:s.meter==='A'?'A':'V'};
  return {load,lamps,meter,fault:reversed?'reversed':undefined};
}
function scope(s,net,parts){
  if(!s.power)return {fault:'power'};
  if(net.pos===net.neg)return {fault:'short'};
  const {a,b}=meters(s,net);
  if(a===null||b===null||a===b)return {fault:'probes'};
  if(parts.some(p=>p.type==='LED')||!parts.some(p=>p.type==='C'||p.type==='L'))return {fault:'scope'};
  const branches=[{id:'supply',type:'V',a:net.pos,b:net.neg,value:s.voltage},...parts];
  const cluster=connected(branches,net.neg);
  if(!cluster.has(a)||!cluster.has(b))return {fault:'open'};
  const {net:lines,ids}=mapNetwork(branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),net.neg);
  const inductors=lines.filter(p=>p.type==='L');
  const resistors=lines.filter(p=>p.type==='R');
  const capacitors=lines.filter(p=>p.type==='C');
  // Resolve the fastest component-scale mode on an inductive bench. This
  // is a display-window heuristic, not an estimate of each network pole.
  const fast=inductors.map(p=>Math.min(p.value/Math.max(1,...resistors.map(r=>r.value)),
    ...capacitors.map(c=>Math.sqrt(p.value*c.value))));
  const duration=inductors.length?Math.max(.000001,Math.min(.5,6*Math.min(...fast))):.5;
  const points=traceNetwork(lines,{duration,steps:inductors.length?600:120,positive:ids.get(a),negative:ids.get(b)});
  return {points,value:points.at(-1).y,unit:'V'};
}
function trace(s){
  const net=topology(s.parts);
  return scope(s,net,reactiveBranches(s,net));
}
function periodic(s){
  const settings=s.signal,net=topology(s.parts),parts=reactiveBranches(s,net);
  if(net.pos===net.neg)return {load:0,fault:'short',meter:{fault:'short'}};
  if(parts.some(p=>p.type==='LED'))return {load:0,fault:'unsupported',meter:{fault:'unsupported'}};
  const {a,b}=meters(s,net);
  if(s.meter==='A'&&a!==null&&b!==null&&a!==b)parts.push({id:'meter',type:'R',a,b,value:.5});
  const source={id:'generator',type:'V',a:net.pos,b:net.neg,value:1};
  const branches=[source,...parts];
  const cluster=connected(branches,net.neg);
  const valid=cluster.has(a)&&cluster.has(b)&&a!==b;
  const {net:lines,ids}=mapNetwork(branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),net.neg);
  const harmonics=settings.waveform==='sine'?[1]:Array.from({length:13},(_,i)=>i*2+1);
  const modes=harmonics.map((n,i)=>{
    const square=settings.waveform==='square';
    const amplitude=settings.waveform==='sine'?1:square?4/(Math.PI*n):8/(Math.PI**2*n*n);
    const angle=settings.waveform==='sine'?0:square||i%2===0?-90:90;
    const input={...lines[0],ac:amplitude,angle};
    const result=measureNetwork([input,...lines.slice(1)],{mode:'ac',frequency:settings.frequency*n});
    const plus=valid?result.volts.get(ids.get(a)):[0,0],minus=valid?result.volts.get(ids.get(b)):[0,0];
    const current=result.readings[0].current;
    return {n,re:plus[0]-minus[0],im:plus[1]-minus[1],current};
  });
  const peakBound=modes.reduce((sum,m)=>sum+Math.hypot(...m.current),0);
  if(peakBound>.05)return {load:0,fault:'overcurrent',meter:{fault:'overcurrent'}};
  const load=Math.sqrt(modes.reduce((sum,m)=>sum+m.current[0]**2+m.current[1]**2,0)/2);
  if(s.meter==='Ω')return {load,meter:{fault:'resistanceLive'}};
  if(!valid)return {load,meter:{fault:a===null||b===null||a===b?'probes':'open'}};
  const points=Array.from({length:201},(_,i)=>{
    const x=i/(100*settings.frequency),angle=2*Math.PI*settings.frequency*x;
    return {x,y:modes.reduce((sum,{n,re,im})=>sum+re*Math.cos(n*angle)-im*Math.sin(n*angle),0)};
  });
  const rms=Math.sqrt(modes.reduce((sum,m)=>sum+m.re**2+m.im**2,0)/2);
  return {load,meter:{value:rms/(s.meter==='A'?.5:1),unit:s.meter==='A'?'A':'V',frequency:settings.frequency,
    ...(s.meter==='scope'?{points}:{}),
    ...(s.meter==='scope'?{response:sweepNetwork([{...lines[0],ac:1},...lines.slice(1)],{start:10,stop:10000,points:32,positive:ids.get(a),negative:ids.get(b)})}:{})}};
}
export function inspectCircuit(s){
  const net=topology(s.parts,true),parts=reactiveBranches(s,net);
  try{
    if(s.signal?.enabled)return periodic(s);
    const powered=s.power?solvePowered(s,net,parts):{load:0,lamps:{},meter:{fault:'power'}};
    if(['short','overcurrent','unsupported'].includes(powered.fault))return {...powered,meter:{fault:powered.fault},lamps:{}};
    const meter=s.meter==='Ω'?ohms(s,net,parts):s.meter==='scope'?trace(s):powered.meter;
    return {...powered,meter};
  }catch{return {fault:'unsupported',meter:{fault:'unsupported'},lamps:{}};}
}
export function circuitStep(s,result=inspectCircuit(s)){
  const count=type=>s.parts.filter(p=>p.type===type).length;
  if(s.task==='led'&&(!count('R')||!count('LED'))||['series','parallel','divider'].includes(s.task)&&count('R')<2||
    s.task==='rc'&&(!count('R')||!count('C')))return label('ركّب المكوّنات على صفوف منفصلة.','Place the components on separate breadboard groups.');
  const unpowered=['series','parallel'].includes(s.task);
  if(!unpowered&&count('W')<2)return label('وصّل سكة + إلى الدائرة وأعد الطرف الثاني إلى سكة −.','Connect the + rail to the circuit and return it to the − rail.');
  if(!unpowered&&!s.power)return label('شغّل المصدر بعد التحقق من الأسلاك.','Turn on the supply after checking the jumpers.');
  if(unpowered&&s.power)return label('أطفئ المصدر واضبط الملتيميتر على Ω.','Turn off the supply and select Ω on the meter.');
  if(result.fault)return circuitErrors[result.fault];
  if(s.task==='led'&&!Object.values(result.lamps??{}).some(current=>current>.001))return label('الـLED لا يمرر تياراً كافياً. افحص القطبية والمسار.','The LED has too little current. Check its polarity and return path.');
  if(!s.probe.red||!s.probe.black)return label('ضع المجسّين على نقطتي القياس.','Connect both probes to your measurement points.');
  const expected={divider:s.voltage*2/3,series:3000,parallel:500};
  if(s.task==='rc'&&!result.meter?.points)return label('اختر الراسم وقِس بين طرفي المكثّف.','Select the scope and probe across the capacitor.');
  if(!Number.isFinite(result.meter?.value)||unpowered&&s.meter!=='Ω'||
    expected[s.task]!==undefined&&Math.abs(result.meter.value-expected[s.task])>Math.abs(expected[s.task])*.035)
    return label('قارن القراءة بالقيمة المطلوبة وافحص موضعي المجسّين.','Compare the reading with the target and check both probe locations.');
  if(s.task==='rc'){
    const trace=result.meter.points;
    if(Math.abs(trace[0].y-s.voltage) < .2*s.voltage||trace.at(-1).y < .94*s.voltage)
      return label('الإشارة المطلوبة تصعد تدريجياً قرب جهد المصدر؛ غيّر موضع المجسّين.','The target signal rises gradually toward the supply; reposition both probes.');
  }
  return s.readings.length?null:label('ثبّت القراءة قبل الانتقال إلى التقرير.','Capture the measurement before opening the report.');
}
export function applyCircuit(previous,action){
  const s=structuredClone(previous);
  const reject=error=>{s.errors=[...s.errors,error].slice(-45);return {state:s,error};};
  if(['place','remove','flip','move'].includes(action.kind)&&(s.power||s.signal?.enabled))return reject('live');
  switch(action.kind){
    case 'place':{
      const {type,a,b,value}=action;
      if(!Object.hasOwn(presets,type)||!presets[type].includes(value)||!holeSet.has(a)||!holeSet.has(b))return reject('unsupported');
      if(a===b)return reject('same');
      if(s.parts.some(p=>p.a===a||p.b===a||p.a===b||p.b===b))return reject('occupied');
      if(s.parts.filter(p=>(p.type==='W')===(type==='W')).length>=(type==='W'?100:15)||type==='LED'&&s.parts.filter(p=>p.type==='LED').length>=3)return reject('limit');
      let index=1;while(s.parts.some(p=>p.id===type.toLowerCase()+index))index++;
      s.parts.push(pin(type.toLowerCase()+index,type,a,b,value));
      if(type!=='W'&&group(a)===group(b))return reject('sameGroup');
      break;
    }
    case 'move':{
      const p=s.parts.find(part=>part.id===action.id),end=action.end;
      if(!p||!['a','b'].includes(end)||!holeSet.has(action.hole))return reject('unsupported');
      if(p[end==='a'?'b':'a']===action.hole)return reject('same');
      if(s.parts.some(other=>other!==p&&(other.a===action.hole||other.b===action.hole)))return reject('occupied');
      p[end]=action.hole;
      if(p.type!=='W'&&group(p.a)===group(p.b))return reject('sameGroup');
      break;
    }
    case 'bend':{
      const wire=s.parts.find(part=>part.id===action.id&&part.type==='W');
      if(!wire||!Number.isFinite(action.bend)||action.bend<.12||action.bend>1.5)return reject('unsupported');
      wire.bend=action.bend;break;
    }
    case 'remove':s.parts=s.parts.filter(p=>p.id!==action.id);break;
    case 'flip':{
      const part=s.parts.find(p=>p.id===action.id);if(!part)return reject('unsupported');
      [part.a,part.b]=[part.b,part.a];break;
    }
    case 'switch':{
      const part=s.parts.find(p=>p.id===action.id&&p.type==='S');if(!part)return reject('unsupported');
      part.closed=!part.closed;break;
    }
    case 'power':
      s.power=!s.power;
      if(s.power&&s.signal)s.signal.enabled=false;
      break;
    case 'signal':{
      const next={...(s.signal??defaultSignal),...action.settings};
      if(typeof next.enabled!=='boolean'||!frequencies.includes(next.frequency)||!waveforms.includes(next.waveform))return reject('unsupported');
      s.signal={enabled:next.enabled,frequency:next.frequency,waveform:next.waveform};
      if(next.enabled)s.power=false;
      break;
    }
    case 'voltage':if(![3.3,5,6,9].includes(action.value))return reject('unsupported');s.voltage=action.value;break;
    case 'meter':if(!['V','A','Ω','scope'].includes(action.mode))return reject('unsupported');s.meter=action.mode;break;
    case 'probe':if(!['red','black'].includes(action.lead)||!holeSet.has(action.hole))return reject('probes');s.probe[action.lead]=action.hole;break;
    case 'mode':s.guided=action.guided===true;break;
    case 'record':{
      const result=inspectCircuit(s);
      if(!Number.isFinite(result.meter?.value))return reject(result.meter?.fault??'probes');
      if(s.guided&&!s.signal?.enabled&&circuitStep({...s,readings:[{}]},result))return reject('task');
      const reading={value:result.meter.value,unit:result.meter.unit,voltage:s.voltage,mode:s.meter,
        ...(s.signal?.enabled?{frequency:s.signal.frequency,waveform:s.signal.waveform}:{})};
      s.readings=[...s.readings,reading].slice(-30);break;
    }
    default:return reject('unsupported');
  }
  const status=inspectCircuit(s);
  if(['short','overcurrent','reversed'].includes(status.fault))return reject(status.fault);
  return {state:s};
}
export function verifyBreadboard(s){
  if(!s||!Object.hasOwn(challenges,s.task)||!['V','A','Ω','scope'].includes(s.meter)||![3.3,5,6,9].includes(s.voltage)||
    typeof s.guided!=='boolean'||typeof s.power!=='boolean'||!s.probe||![s.probe.red,s.probe.black].every(x=>x===null||holeSet.has(x))||
    !Array.isArray(s.parts)||s.parts.filter(p=>p?.type==='W').length>100||s.parts.filter(p=>p?.type!=='W').length>15||s.parts.filter(p=>p?.type==='LED').length>3||
    !Array.isArray(s.errors)||s.errors.length>45||s.errors.some(code=>!Object.hasOwn(circuitErrors,code))||
    !Array.isArray(s.readings)||s.readings.length>30)throw new Error('board');
  if(s.signal&&(!frequencies.includes(s.signal.frequency)||!waveforms.includes(s.signal.waveform)||
    typeof s.signal.enabled!=='boolean'))throw new Error('generator');
  const used=new Set(),ids=new Set();
  const parts=s.parts.map(p=>{
    if(!p||typeof p.id!=='string'||!/^[a-z]{1,3}[1-9][0-9]{0,2}$/.test(p.id)||ids.has(p.id)||!Object.hasOwn(presets,p.type)||
      !presets[p.type].includes(p.value)||typeof p.closed!=='boolean'||p.a===p.b||
      ![p.a,p.b].every(x=>holeSet.has(x)&&!used.has(x)))throw new Error('part');
    if(p.bend!==undefined&&(p.type!=='W'||!Number.isFinite(p.bend)||p.bend<.12||p.bend>1.5))throw new Error('wire bend');
    used.add(p.a);used.add(p.b);ids.add(p.id);
    return {id:p.id,type:p.type,a:p.a,b:p.b,value:p.value,closed:p.closed,...(p.bend===undefined?{}:{bend:p.bend})};
  });
  const readings=s.readings.map(row=>{
    if(!row||!Number.isFinite(row.value)||Math.abs(row.value)>1e6||!['V','A','Ω'].includes(row.unit)||
      ![3.3,5,6,9].includes(row.voltage)||!['V','A','Ω','scope'].includes(row.mode))throw new Error('reading');
    if(row.frequency!==undefined&&(!frequencies.includes(row.frequency)||!waveforms.includes(row.waveform)))throw new Error('AC reading');
    return {value:row.value,unit:row.unit,voltage:row.voltage,mode:row.mode,
      ...(row.frequency===undefined?{}:{frequency:row.frequency,waveform:row.waveform})};
  });
  return {task:s.task,guided:s.guided,power:false,voltage:s.voltage,meter:s.meter,
    ...(s.signal?{signal:{enabled:false,frequency:s.signal.frequency,waveform:s.signal.waveform}}:{}),
    probe:{red:s.probe.red,black:s.probe.black},parts,readings,errors:[...s.errors]};
}

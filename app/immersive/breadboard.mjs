import {solveNonlinearDC,isDiode,isSemiconductor,isTransistor} from './nonlinear-dc.mjs';
import {signalSettings,harmonics,traceMetrics} from './signals.mjs';
import {measureNetwork,traceNetwork,sweepNetwork} from '../omega/network.mjs';

export const columns=63;
export const boardLimits={W:300,parts:100};
export const letters=['P','N','A','B','C','D','E','F','G','H','I','J','U','V'];
export const holes=letters.flatMap(row=>Array.from({length:'PNUV'.includes(row)?50:columns},(_,i)=>row+(i+1)));
const holeSet=new Set(holes);
export {frequencies,waveforms,defaultSignal} from './signals.mjs';
const presets={RV:[100,220,330,1000,2000,4700,10000],D:[.7],SD:[.25,.3,.4],PD:[0,.1,.5,1],NM:[1,2,3],NB:[50,100,150],Z:[3.3,4.7,5.1],L:[.01,.05,.1],R:[100,220,330,1000,2000,4700,10000],C:[1e-6,10e-6,100e-6],LED:[1],S:[1],W:[1]};
const label=(ar,en)=>[ar,en];
export const components={W:label('سلك توصيل','Jumper wire'),R:label('مقاومة','Resistor'),C:label('مكثّف','Capacitor'),
  RV:label('مقاومة متغيرة','Variable resistor'),D:label('ثنائي','Diode'),Z:label('زينر','Zener diode'),SD:label('ثنائي شوتكي','Schottky diode'),PD:label('ثنائي ضوئي','Photodiode'),NM:label('ترانزستور NMOS','NMOS transistor'),NB:label('ترانزستور NPN','NPN transistor'),L:label('ملف حث','Inductor'),LED:label('صمام LED','LED'),S:label('مفتاح','Switch')};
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
  return:label('اربط مرجع المولّد V مع مرجع مصدر DC عند N لتشغيل المصدرين.','Link generator V to DC reference N to combine the sources.'),
  singular:label('وصلات المصادر أو العقد لا تعطي حلاً فريداً. افصل القصر أو أصلح المرجع.','The source connections do not have a unique solution. Clear shorts and repair the reference.'),
  transistorRef:label('اربط المصدر أو الباعث بسكة N. اربط طرف التحكم بالسكتين مباشرة أو عبر مقاومة.','Connect source or emitter to N. Reference the control lead to a rail directly or through resistors.'),
  convergence:label('تعذّر الوصول إلى نقطة تشغيل مستقرة. افحص المسار والمرجع.','The solver could not find a stable operating point. Check the return and connections.'),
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
export const terminalNames=type=>type==='NM'?['D','S','G']:type==='NB'?['C','E','B']:null;
const terminals=part=>part.c===undefined?[part.a,part.b]:[part.a,part.b,part.c];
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
  return {node:h=>root(group(h)),pos:root('P'),neg:root('N'),auxPos:root('U'),auxNeg:root('V')};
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
function reactiveBranches(s,net){return s.parts.filter(p=>['R','RV','C','L'].includes(p.type)||isSemiconductor(p.type)).map(p=>({
  ...p,type:p.type==='RV'?'R':p.type,a:net.node(p.a),b:net.node(p.b),...(p.c?{c:net.node(p.c)}:{})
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
  return {value:measureNetwork(parts,{benchDC:true}).volts.get(ids.get(a))[0]/.001,unit:'Ω'};
}
function solvePowered(s,net,parts){
  if(net.pos===net.neg)return {fault:'short'};
  const {a,b}=meters(s,net);
  const front={id:'supply',type:'V',a:net.pos,b:net.neg,value:s.voltage};
  const resistors=parts.filter(p=>p.type==='R');
  const diodes=parts.filter(p=>isDiode(p.type)&&p.a!==p.b);
  if(s.meter==='A'&&a!==null&&b!==null&&a!==b)resistors.push({id:'meter',type:'R',a,b,value:.5});
  let get,load,conducting={};
  const transistor=parts.find(p=>isTransistor(p.type));
  if(diodes.length||transistor){
    if(resistors.length>15)return {fault:'unsupported'};
    const resistiveCluster=connected([front,...resistors],net.neg);
    if(transistor&&(!resistiveCluster.has(transistor.c)||transistor.b!==net.neg||!resistiveCluster.has(transistor.a)))return {fault:'transistorRef'};
    const branches=[...resistors,...diodes].filter(p=>p.a!==p.b);
    const cluster=connected([front,...branches],net.neg);
    const wired=branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b));
    if(transistor)wired.push(transistor);
    const solved=solveNonlinearDC(wired,net.pos,net.neg,s.voltage);
    const referenced=connected([front,...solved.readings.filter(row=>Math.abs(row.conduction)>1e-11).map(row=>row.part)],net.neg);
    get=node=>referenced.has(node)?solved.volts.get(node):undefined;
    load=solved.load;
    conducting=Object.fromEntries(solved.readings.filter(row=>isSemiconductor(row.part.type)&&Math.abs(row.current)>1e-12)
      .map(row=>[row.part.id,row.current]));
  }else{
    const branches=[front,...resistors];
    const cluster=connected(branches,net.neg);
    const {net:lines,ids}=mapNetwork(branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),net.neg);
    const solved=measureNetwork(lines,{benchDC:true});
    get=node=>solved.volts.get(ids.get(node))?.[0];
    load=-solved.readings[0].current[0];
  }
  if(Math.abs(load)>(s.currentLimit??.05))return {fault:'overcurrent'};
  const lamps=Object.fromEntries(diodes.filter(p=>p.type==='LED'&&conducting[p.id]).map(p=>[p.id,conducting[p.id]]));
  const reversed=diodes.some(p=>p.type==='LED'&&get(p.a)!==undefined&&get(p.b)!==undefined&&get(p.a)<get(p.b));
  const meter=a===null||b===null||s.probe.red===s.probe.black?{fault:'probes'}:
    a===b?{value:0,unit:s.meter==='A'?'A':'V'}:
    get(a)===undefined||get(b)===undefined?{fault:'open'}:
    {value:(get(a)-get(b))/(s.meter==='A'?.5:1),unit:s.meter==='A'?'A':'V'};
  return {load,lamps,conducting,meter,fault:reversed?'reversed':undefined};
}
function scope(s,net,parts){
  if(!s.power)return {fault:'power'};
  if(net.pos===net.neg)return {fault:'short'};
  const {a,b}=meters(s,net);
  if(a===null||b===null||a===b)return {fault:'probes'};
  if(parts.some(p=>isSemiconductor(p.type))||!parts.some(p=>p.type==='C'||p.type==='L'))return {fault:'scope'};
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
  const settings=signalSettings(s.signal),net=topology(s.parts),parts=reactiveBranches(s,net);
  const ground=settings.output==='aux'?net.auxNeg:net.neg;
  const pos=settings.output==='aux'?net.auxPos:net.pos;
  const fault=code=>({load:0,fault:code,meter:{fault:code}});
  if(pos===ground||s.power&&net.pos===net.neg)return fault('short');
  if(s.power&&settings.output==='aux'&&net.neg!==ground)return fault('return');
  if(s.power&&pos===net.pos)return fault('short');
  if(parts.some(p=>isSemiconductor(p.type)))return fault('unsupported');
  const {a,b}=meters(s,net);
  if(s.meter==='A'&&a!==null&&b!==null&&a!==b)parts.push({id:'meter',type:'R',a,b,value:.5});
  const source={id:'generator',type:'V',a:pos,b:ground,value:1};
  const dcSources=s.power?[{id:'supply',type:'V',a:net.pos,b:net.neg,value:s.voltage}]:[];
  const branches=[source,...dcSources,...parts];
  const cluster=connected(branches,ground);
  const valid=cluster.has(a)&&cluster.has(b)&&a!==b;
  const {net:lines,ids}=mapNetwork(branches.filter(p=>cluster.has(p.a)&&cluster.has(p.b)),ground);
  const {dc,terms}=harmonics(settings);
  const differential=(result,nodes=ids)=>{
    const plus=result.volts.get(nodes.get(a)),minus=result.volts.get(nodes.get(b));
    return plus&&minus?[plus[0]-minus[0],plus[1]-minus[1]]:null;
  };
  const modes=terms.map(({n,ac,angle})=>{
    const result=measureNetwork([{...lines[0],ac,angle},...lines.slice(1)],{mode:'ac',frequency:settings.frequency*n});
    const [re,im]=valid?differential(result):[0,0];
    return {n,re,im,generator:result.readings[0].current,supply:result.readings.find(r=>r.id==='supply')?.current??[0,0]};
  });
  let bias=0,steadyCurrent=0,dcSupply=0;
  if(Math.abs(dc)>1e-12||s.power){
    // capacitors are open at DC, so an otherwise floating measured DC bias is undefined
    const staticBranches=[{...source,value:dc},...dcSources,...parts.filter(p=>p.type!=='C')];
    const reachable=connected(staticBranches,ground);
    const dcMapped=mapNetwork(staticBranches.filter(p=>reachable.has(p.a)&&reachable.has(p.b)),ground);
    const solved=measureNetwork(dcMapped.net);
    if(valid&&(!reachable.has(a)||!reachable.has(b)))return fault('open');
    bias=valid?differential(solved,dcMapped.ids)[0]:0;
    steadyCurrent=solved.readings[0].current[0];
    dcSupply=solved.readings.find(r=>r.id==='supply')?.current[0]??0;
  }
  const peakBound=(key,bias)=>Math.abs(bias)+modes.reduce((sum,m)=>sum+Math.hypot(...m[key]),0);
  if(peakBound('generator',steadyCurrent)>.05||s.power&&peakBound('supply',dcSupply)>(s.currentLimit??.05))return fault('overcurrent');
  const load=Math.sqrt(steadyCurrent**2+modes.reduce((sum,m)=>sum+m.generator[0]**2+m.generator[1]**2,0)/2);
  if(s.meter==='Ω')return {load,meter:{fault:'resistanceLive'}};
  if(!valid)return {load,meter:{fault:a===null||b===null||a===b?'probes':'open'}};
  const points=Array.from({length:201},(_,i)=>{
    const x=i/(100*settings.frequency),angle=2*Math.PI*settings.frequency*x;
    return {x,y:bias+modes.reduce((sum,{n,re,im})=>sum+re*Math.cos(n*angle)-im*Math.sin(n*angle),0)};
  });
  const rms=Math.sqrt(bias**2+modes.reduce((sum,m)=>sum+m.re**2+m.im**2,0)/2);
  const response=s.meter==='scope'?sweepNetwork([{...lines[0],ac:1},...lines.slice(1)],
    {start:10,stop:20000,points:32,positive:ids.get(a),negative:ids.get(b)}):null;
  return {load,dcLoad:Math.abs(dcSupply),meter:{value:rms/(s.meter==='A'?.5:1),unit:s.meter==='A'?'A':'V',frequency:settings.frequency,
    ...(response?{points,response,metrics:{...traceMetrics(points),rms}}:{})}};
}
function inspectChannel(s){
  const net=topology(s.parts,true),parts=reactiveBranches(s,net);
  try{
    if(s.signal?.enabled)return periodic(s);
    const powered=s.power?solvePowered(s,net,parts):{load:0,lamps:{},meter:{fault:'power'}};
    if(['short','overcurrent','unsupported','convergence','transistorRef'].includes(powered.fault))return {...powered,meter:{fault:powered.fault},lamps:{}};
    const meter=s.meter==='Ω'?ohms(s,net,parts):s.meter==='scope'?trace(s):powered.meter;
    return {...powered,meter};
  }catch(error){const fault=['singular','convergence'].includes(error.message)?error.message:'unsupported';return {fault,meter:{fault},lamps:{}};}
}
export function inspectCircuit(s){
  const primary=inspectChannel(s);
  if(s.meter!=='scope'||!s.probeB?.red||!s.probeB.black)return primary;
  const {meter}=inspectChannel({...s,probe:s.probeB});
  return {...primary,channelB:meter};
}
export function boardSchematic(s){
  const net=topology(s.parts);
  const groups=new Map();
  for(const hole of holes){
    const root=net.node(hole);
    if(!groups.has(root))groups.set(root,[]);
    groups.get(root).push(hole);
  }
  const components=s.parts.filter(p=>p.type!=='W').map(p=>({id:p.id,type:p.type,a:net.node(p.a),b:net.node(p.b),...(p.c?{c:net.node(p.c)}:{}),value:p.value}));
  return {components,groups,dc:[net.pos,net.neg],ac:s.signal?.output==='aux'?[net.auxPos,net.auxNeg]:[net.pos,net.neg]};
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
      const {type,a,b,c,value}=action;
      const multi=isTransistor(type),pins=multi?[a,b,c]:[a,b];
      if(!Object.hasOwn(presets,type)||!presets[type].includes(value)||!pins.every(h=>holeSet.has(h)))return reject('unsupported');
      if(new Set(pins).size!==pins.length)return reject('same');
      if(s.parts.some(p=>terminals(p).some(h=>pins.includes(h))))return reject('occupied');
      if(s.parts.filter(p=>(p.type==='W')===(type==='W')).length>=(type==='W'?boardLimits.W:boardLimits.parts)||type==='LED'&&s.parts.filter(p=>p.type==='LED').length>=3||isSemiconductor(type)&&s.parts.filter(p=>isSemiconductor(p.type)).length>=4||multi&&s.parts.some(p=>isTransistor(p.type)))return reject('limit');
      let index=1;while(s.parts.some(p=>p.id===type.toLowerCase()+index))index++;
      s.parts.push({...pin(type.toLowerCase()+index,type,a,b,value),...(multi?{c}:{})});
      if(type!=='W'&&new Set(pins.map(group)).size!==pins.length)return reject('sameGroup');
      break;
    }
    case 'move':{
      const p=s.parts.find(part=>part.id===action.id),end=action.end;
      if(!p||!(p.c===undefined?['a','b']:['a','b','c']).includes(end)||!holeSet.has(action.hole))return reject('unsupported');
      if(terminals(p).some(h=>h===action.hole&&p[end]!==h))return reject('same');
      if(s.parts.some(other=>other!==p&&terminals(other).includes(action.hole)))return reject('occupied');
      p[end]=action.hole;
      if(p.type!=='W'&&new Set(terminals(p).map(group)).size!==terminals(p).length)return reject('sameGroup');
      break;
    }
    case 'adjust-part':{
      const part=s.parts.find(p=>p.id===action.id&&['RV','SD','PD','Z','NM','NB'].includes(p.type));
      if(!part||!presets[part.type].includes(action.value))return reject('unsupported');
      part.value=action.value;break;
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
      if(s.power&&s.signal&&s.signal.output!=='aux')s.signal.enabled=false;
      break;
    case 'signal':{
      try{s.signal=signalSettings({...s.signal,...action.settings});}
      catch{return reject('unsupported');}
      if(s.signal.enabled&&s.signal.output==='main')s.power=false;
      break;
    }
    case 'current-limit':
      if(![.01,.025,.05].includes(action.value))return reject('unsupported');
      s.currentLimit=action.value;break;
    case 'voltage':if(![3.3,5,6,9].includes(action.value))return reject('unsupported');s.voltage=action.value;break;
    case 'meter':if(!['V','A','Ω','scope'].includes(action.mode))return reject('unsupported');s.meter=action.mode;break;
    case 'probe':if(!['red','black'].includes(action.lead)||!holeSet.has(action.hole))return reject('probes');s.probe[action.lead]=action.hole;break;
    case 'probe-b':
      if(!['red','black'].includes(action.lead)||!holeSet.has(action.hole))return reject('probes');
      s.probeB={red:null,black:null,...s.probeB,[action.lead]:action.hole};break;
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
  if(['short','overcurrent','reversed','return','singular','convergence'].includes(status.fault))return reject(status.fault);
  return {state:s};
}
export function verifyBreadboard(s){
  if(!s||!Object.hasOwn(challenges,s.task)||!['V','A','Ω','scope'].includes(s.meter)||![3.3,5,6,9].includes(s.voltage)||
    typeof s.guided!=='boolean'||typeof s.power!=='boolean'||!s.probe||![s.probe.red,s.probe.black].every(x=>x===null||holeSet.has(x))||
    !Array.isArray(s.parts)||s.parts.filter(p=>p?.type==='W').length>boardLimits.W||s.parts.filter(p=>p?.type!=='W').length>boardLimits.parts||s.parts.filter(p=>p?.type==='LED').length>3||
    !Array.isArray(s.errors)||s.errors.length>45||s.errors.some(code=>!Object.hasOwn(circuitErrors,code))||
    !Array.isArray(s.readings)||s.readings.length>30)throw new Error('board');
  const signal=s.signal?{...signalSettings(s.signal),enabled:false}:null;
  if(s.currentLimit!==undefined&&![.01,.025,.05].includes(s.currentLimit))throw Error('current limit');
  if(s.probeB&&![s.probeB.red,s.probeB.black].every(x=>x===null||holeSet.has(x)))throw Error('probe B');
  if(s.parts.filter(p=>isSemiconductor(p?.type)).length>4||s.parts.filter(p=>isTransistor(p?.type)).length>1)throw Error('semiconductor count');
  const used=new Set(),ids=new Set();
  const parts=s.parts.map(p=>{
    if(!p||typeof p.id!=='string'||!/^[a-z]{1,3}[1-9][0-9]{0,2}$/.test(p.id)||ids.has(p.id)||!Object.hasOwn(presets,p.type)||
      !presets[p.type].includes(p.value)||typeof p.closed!=='boolean'||isTransistor(p.type)!==(p.c!==undefined)||
      new Set(terminals(p)).size!==terminals(p).length||!terminals(p).every(x=>holeSet.has(x)&&!used.has(x)))throw new Error('part');
    if(p.bend!==undefined&&(p.type!=='W'||!Number.isFinite(p.bend)||p.bend<.12||p.bend>1.5))throw new Error('wire bend');
    for(const h of terminals(p))used.add(h);ids.add(p.id);
    return {id:p.id,type:p.type,a:p.a,b:p.b,value:p.value,closed:p.closed,...(p.c?{c:p.c}:{}),...(p.bend===undefined?{}:{bend:p.bend})};
  });
  const readings=s.readings.map(row=>{
    if(!row||!Number.isFinite(row.value)||Math.abs(row.value)>1e6||!['V','A','Ω'].includes(row.unit)||
      ![3.3,5,6,9].includes(row.voltage)||!['V','A','Ω','scope'].includes(row.mode))throw new Error('reading');
    if(row.frequency!==undefined&&((!Number.isInteger(row.frequency)||row.frequency<10||row.frequency>20000)||!waveforms.includes(row.waveform)))throw new Error('AC reading');
    return {value:row.value,unit:row.unit,voltage:row.voltage,mode:row.mode,
      ...(row.frequency===undefined?{}:{frequency:row.frequency,waveform:row.waveform})};
  });
  return {task:s.task,guided:s.guided,power:false,voltage:s.voltage,meter:s.meter,
    ...(signal?{signal}:{}),...(s.currentLimit===undefined?{}:{currentLimit:s.currentLimit}),
    ...(s.probeB?{probeB:{red:s.probeB.red,black:s.probeB.black}}:{}),
    probe:{red:s.probe.red,black:s.probe.black},parts,readings,errors:[...s.errors]};
}

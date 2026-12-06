export const scienceTasks={
  dilution:{title:['خفّف العيّنة واقرأ pH','Dilute the sample and measure pH'],
    steps:[
      ['ppe','البس القفازات قبل لمس العينات.','Put on the gloves before handling samples.'],
      ['bench','انقل الكأس الفارغ إلى بساط التحضير.','Move the empty beaker to the preparation mat.'],
      ['aspirate-sample','أمسك الماصّة واسحب 10 mL من العيّنة.','Pick up the pipette and draw 10 mL from the sample.'],
      ['dispense-sample','أنزل الجرعة في الكأس.','Dispense the dose into the beaker.'],
      ['rinse','اغسل الماصّة في محطة الشطف قبل لمس الماء.','Rinse the pipette at the rinse station before touching the water.'],
      ['aspirate-water','اسحب 10 mL من الماء من القنينة الثانية.','Draw 10 mL of water from the second bottle.'],
      ['dispense-water','أضف الماء إلى الكأس وراقب مستوى السائل.','Add the water to the beaker and watch the liquid level.'],
      ['ph','ضع مجس الرقم الهيدروجيني في الكأس واقرأ الشاشة.','Put the pH electrode in the beaker and read the display.'],
      ['record','ثبّت القراءة في سجل هذه التجربة.','Capture the reading in this experiment record.']
    ]},
  neutral:{title:['وازن عيّنتين افتراضيتين','Neutralize two virtual samples'],
    steps:[
      ['ppe','البس القفازات.','Put on your gloves.'],
      ['bench','انقل الكأس إلى بساط التحضير.','Move the beaker to the preparation mat.'],
      ['aspirate-sample','اسحب جرعة من العيّنة الحمضية A.','Draw one dose from acidic sample A.'],
      ['dispense-sample','أنزل العيّنة A في الكأس.','Dispense sample A into the beaker.'],
      ['ph','قِس pH للعيّنة A قبل الخلط.','Measure the pH of sample A before mixing.'],
      ['record-first','ثبّت قراءة البداية.','Capture the starting reading.'],
      ['rinse','اغسل الماصّة قبل لمس العيّنة الثانية.','Rinse the pipette before touching the second sample.'],
      ['aspirate-base','اسحب جرعة من العيّنة القاعدية B.','Draw one dose from basic sample B.'],
      ['dispense-base','أنزل العيّنة B في الكأس.','Dispense sample B into the beaker.'],
      ['ph-final','قِس pH بعد الخلط.','Measure the pH after mixing.'],
      ['record','ثبّت القراءة وقارنها مع البداية.','Capture the reading and compare it with the start.']
    ]},
  mass:{title:['قِس الكتلة الصافية والحجم','Measure net mass and volume'],
    steps:[
      ['ppe','البس القفازات.','Put on your gloves.'],
      ['scale','ضع الكأس الفارغ على الميزان.','Set the empty beaker on the scale.'],
      ['tare','صفّر الميزان مع وجود الكأس.','Tare the scale with the beaker on it.'],
      ['aspirate-water','اسحب جرعة ماء حجمها 10 mL بالماصّة.','Draw a 10 mL dose of water with the pipette.'],
      ['dispense-water','أفرغ الجرعة في الكأس وهو على الميزان.','Dispense the dose into the beaker on the scale.'],
      ['mass','اقرأ شاشة الميزان.','Read the scale display.'],
      ['record','ثبّت الكتلة في سجل التجربة.','Capture the mass in the experiment record.']
    ]}
};
export const scienceError={
  ppe:['ارتدِ القفازات أولاً.','Put on the gloves first.'],
  empty:['الأداة فارغة. اسحب جرعة من إحدى القناني.','The tool is empty. Draw a dose from a bottle.'],
  full:['فرّغ الماصّة أو اشطفها قبل أخذ جرعة أخرى.','Empty or rinse the pipette before drawing another dose.'],
  contamination:['بقي أثر من العينة في الماصّة. اغسلها قبل لمس قنينة ثانية.','The pipette still carries sample residue. Rinse it before touching another bottle.'],
  stock:['القنينة الافتراضية فارغة. أعد التجربة لتعبئتها.','The virtual bottle is empty. Reset the experiment to refill it.'],
  overflow:['سعة الكأس 40 mL. أفرغه قبل إضافة جرعة.','The beaker holds 40 mL. Empty it before adding another dose.'],
  dry:['المجس يحتاج سائل داخل الكأس.','The probe needs liquid in the beaker.'],
  heated:['نموذج pH مضبوط عند 25 °C. برّد الكأس قبل القياس.','The pH model assumes 25 °C. Cool the beaker before measuring.'],
  placement:['ضع الكأس في محطة التحضير أو الميزان قبل استخدامه.','Put the beaker on the preparation mat or scale before using it.'],
  emptyScale:['ضع الكأس على الميزان لقراءته أو تصفيره.','Put the beaker on the scale before reading or taring.'],
  hotplate:['ضع الكأس على السخان أولاً.','Put the beaker on the hot plate first.'],
  record:['أنجز قياساً صالحاً قبل تسجيل القراءة.','Take a valid measurement before recording.'],
  target:['الأداة والمحطة ما يشتغلن سويّة. اختَر موضعاً مناسباً.','This tool cannot be used at that station. Choose a compatible target.'],
  order:['الإجراء خارج ترتيب التجربة. نفّذ الخطوة المضيئة أولاً.','This action is out of sequence. Follow the highlighted step first.']
};
const ppeFree=new Set(['gloves','cool','empty','mode','parking','rotate']);
export const bottleCapacity=100;
const sources=['sample','water','base'];
const freshBottles=()=>Object.fromEntries(sources.map(id=>[id,bottleCapacity]));
export const scienceStart=(task='dilution')=>({
  task,guided:true,ppe:false,beaker:'shelf',accessories:{flask:'shelf',tube:'shelf'},box:false,
  sample:0,base:0,water:0,temperature:25,tare:0,contents:null,residue:false,
  bottles:freshBottles(),probe:false,last:null,completed:[],errors:[],readings:[]
});
export const liquidVolume=s=>s.sample+s.water+s.base;
export function solutionProperties(s){
  const volume=liquidVolume(s);
  return {volume,density:volume?1:null,soluteM:volume?1e-3*(s.sample+s.base)/volume:null,
    excessM:volume?1e-3*(s.sample-s.base)/volume:null,spill:s.spill??0};
}
function addLiquid(s,tool,volume){
  const initial=liquidVolume(s);
  // Virtual solutions have equal heat capacities per unit volume; source bottles start at 25 °C.
  s.temperature=(initial*s.temperature+volume*25)/(initial+volume);
  s[tool]+=volume;s.last=null;s.probe=false;
}
export function phReading(sample,water,base=0){
  const total=sample+water+base;
  if(total<=0)throw new Error('dry');
  const excess=1e-3*(sample-base)/total;
  const major=(Math.abs(excess)+Math.sqrt(excess**2+4e-14))/2;
  return excess>=0?-Math.log10(major):14+Math.log10(major);
}
const mass=s=>42.3+s.sample+s.water+s.base-s.tare;
export function scienceStep(s){
  return scienceTasks[s.task].steps.find(step=>!s.completed.includes(step[0]));
}
function progression(s,event){
  if(scienceStep(s)?.[0]===event)s.completed.push(event);
}
export function applyScience(previous,action){
  const s=structuredClone(previous);
  const reject=code=>{
    s.errors=[...s.errors,code].slice(-40);
    return {state:s,error:code};
  };
  const {kind,tool,target}=action;
  if(!s.ppe&&!ppeFree.has(kind))return reject('ppe');
  s.bottles??=freshBottles();
  let event=null;
  let perform;
  switch(kind){
    case 'mode':s.guided=action.guided===true;return {state:s};
    case 'gloves':event='ppe';perform=()=>{s.ppe=true;};break;
    case 'rotate':
      if(!['beaker','sample','water','base','flask','tube'].includes(tool))return reject('target');
      s.orientation={...s.orientation,[tool]:((s.orientation?.[tool]??0)+1)%4};
      return {state:s};
    case 'box':perform=()=>{s.box=!s.box;};break;
    case 'parking':if(!['flask','tube'].includes(tool)||!['shelf','bench','rack'].includes(target))return reject('target');
      perform=()=>{s.accessories[tool]=target;};break;
    case 'beaker':
      if(!['shelf','bench','scale','hotplate'].includes(target))return reject('target');
      event=target;
      perform=()=>{s.beaker=target;s.last=null;s.probe=false;};break;
    case 'pipette':
      if(sources.includes(target)){
        if(s.contents)return reject('full');
        if(s.residue&&s.residue!==target)return reject('contamination');
        if(s.bottles[target]<10)return reject('stock');
        event='aspirate-'+target;perform=()=>{s.bottles[target]-=10;s.contents=target;s.residue=target==='water'?false:target;};
      }else if(target==='rinse'){
        event='rinse';perform=()=>{s.contents=null;s.residue=false;};
      }else if(target==='beaker'){
        if(!['bench','scale','hotplate'].includes(s.beaker))return reject('placement');
        if(!s.contents)return reject('empty');
        if(liquidVolume(s)+10>40)return reject('overflow');
        event='dispense-'+s.contents;perform=()=>{addLiquid(s,s.contents,10);s.contents=null;};
      }else if(target==='waste'){
        perform=()=>{s.contents=null;};
      }else return reject('target');
      break;
    case 'pour':{
      const volume=action.volume??10;
      if(!sources.includes(tool)||target!=='beaker'||!Number.isInteger(volume)||volume<1||volume>40)return reject('target');
      if(s.beaker==='shelf')return reject('placement');
      if(s.bottles[tool]<volume)return reject('stock');
      const accepted=Math.min(volume,40-liquidVolume(s));
      if(accepted<volume&&(action.spill!==true||s.guided))return reject('overflow');
      event='dispense-'+tool;
      perform=()=>{
        s.bottles[tool]-=volume;
        if(accepted)addLiquid(s,tool,accepted);
        if(accepted<volume)s.spill=(s.spill??0)+volume-accepted;
      };
      break;
    }
    case 'probe':
      if(target!=='beaker')return reject('target');
      if(s.beaker==='shelf')return reject('placement');
      if(!s.sample&&!s.base&&!s.water)return reject('dry');
      if(Math.abs(s.temperature-25)>1e-8)return reject('heated');
      event=s.task==='neutral'&&s.completed.includes('ph')?'ph-final':'ph';perform=()=>{s.last={type:'ph',value:phReading(s.sample,s.water,s.base),unit:'pH'};s.probe=true;};break;
    case 'tare':
      if(s.beaker!=='scale')return reject('emptyScale');
      event='tare';perform=()=>{s.tare=42.3+s.sample+s.water+s.base;s.last=null;};break;
    case 'mass':
      if(s.beaker!=='scale')return reject('emptyScale');
      event='mass';perform=()=>{s.last={type:'mass',value:mass(s),unit:'g'};};break;
    case 'heat':
      if(s.beaker!=='hotplate')return reject('hotplate');
      perform=()=>{s.temperature=Math.min(60,s.temperature+5);s.last=null;s.probe=false;};break;
    case 'cool':perform=()=>{s.temperature=25;s.last=null;s.probe=false;};break;
    case 'empty':perform=()=>{s.sample=s.water=s.base=0;s.last=null;s.probe=false;};break;
    case 'record':
      if(!s.last)return reject('record');
      event=s.task==='neutral'&&!s.completed.includes('record-first')?'record-first':'record';perform=()=>{s.readings=[...s.readings,{...s.last,volume:s.sample+s.water+s.base,temperature:s.temperature}].slice(-30);};
      break;
    default:return reject('target');
  }
  if(s.guided&&scienceStep(s)&&event&&scienceStep(s)[0]!==event)return reject('order');
  if(s.guided&&scienceStep(s)&&['heat','cool','empty'].includes(kind))return reject('order');
  perform();
  if(event)progression(s,event);
  return {state:s,event};
}
export function scaleValue(s){return s.beaker==='scale'?mass(s):null;}

export function verifyScience(s){
  if(!s||!Object.hasOwn(scienceTasks,s.task)||typeof s.guided!=='boolean'||typeof s.ppe!=='boolean'||
     !['shelf','bench','scale','hotplate'].includes(s.beaker)||![s.sample,s.water,s.base??0].every(v=>Number.isInteger(v)&&v>=0)||
     s.sample+s.water+(s.base??0)>40||(!Number.isFinite(s.temperature)||s.temperature<25||s.temperature>60)||!Number.isFinite(s.tare)||s.tare<0||s.tare>82.3||
     ![null,'sample','water','base'].includes(s.contents)||![false,true,'sample','base'].includes(s.residue)||typeof s.box!=='boolean'||typeof s.probe!=='boolean'||
     !['flask','tube'].every(key=>['shelf','bench','rack'].includes(s.accessories?.[key])))throw new Error('science session');
  const bottles=s.bottles??freshBottles();
  if(!sources.every(id=>Number.isInteger(bottles[id])&&bottles[id]>=0&&bottles[id]<=bottleCapacity))throw new Error('stock');
  if(s.spill!==undefined&&(!Number.isInteger(s.spill)||s.spill<0||s.spill>300))throw Error('spill');
  const orientation={};
  for(const id of ['beaker','sample','water','base','flask','tube']){
    const angle=s.orientation?.[id];
    if(angle===undefined)continue;
    if(!Number.isInteger(angle)||angle<0||angle>3)throw new Error('tool orientation');
    orientation[id]=angle;
  }
  const allowed=scienceTasks[s.task].steps.map(step=>step[0]);
  if(!Array.isArray(s.completed)||s.completed.length>allowed.length||s.completed.some((x,i)=>x!==allowed[i])||
     !Array.isArray(s.errors)||s.errors.length>40||s.errors.some(err=>!Object.hasOwn(scienceError,err))||
     !Array.isArray(s.readings)||s.readings.length>30)throw new Error('science history');
  const measurement=(row,extra=false)=>{
    if(!row||!['ph','mass'].includes(row.type)||row.unit!==(row.type==='ph'?'pH':'g')||
      !Number.isFinite(row.value)||Math.abs(row.value)>123||
      extra&&(!Number.isInteger(row.volume)||row.volume<0||row.volume>40||!Number.isFinite(row.temperature)||row.temperature<25||row.temperature>60))
      throw new Error('measurement');
    return {type:row.type,value:row.value,unit:row.unit,...(extra?{volume:row.volume,temperature:row.temperature}:{})};
  };
  return {...(Object.keys(orientation).length?{orientation}:{}),...(s.spill===undefined?{}:{spill:s.spill}),bottles:Object.fromEntries(sources.map(id=>[id,bottles[id]])),task:s.task,guided:s.guided,ppe:s.ppe,beaker:s.beaker,accessories:{flask:s.accessories.flask,tube:s.accessories.tube},box:s.box,
    sample:s.sample,base:s.base??0,water:s.water,temperature:s.temperature,tare:s.tare,contents:s.contents,residue:s.residue===true?'sample':s.residue,probe:s.probe,
    last:s.last===null?null:measurement(s.last),completed:[...s.completed],errors:[...s.errors],readings:s.readings.map(row=>measurement(row,true))};
}

// Volumes are integer tenths of a millilitre. Models assume 25 °C.
export const samples=['strong','weak','buffer'];
export const doses=[1,5,10,50,100];
const water=1e-14,ka=10**-4.76;
export function analysisStart(sample='strong'){
  if(!samples.includes(sample))throw Error('sample');
  return {sample,placed:false,delivered:0,mixed:true,dose:10,filter:false,filtered:0,observations:[]};
}
export function titration(sample,delivered){
  if(!samples.includes(sample)||!Number.isInteger(delivered)||delivered<0||delivered>500)throw Error('volume');
  const added=delivered/10,volume=25+added;
  // mmol / mL = mol/L. Buffer starts with equal acid and salt (1.25 mmol each).
  const sodium=(.1*added+(sample==='buffer'?1.25:0))/volume;
  const chloride=sample==='strong'?2.5/volume:0;
  const acid=sample==='strong'?0:2.5/volume;
  // h + [Na+] = Kw/h + [Cl−] + [A−]. Residual increases strictly with h.
  let low=-14,high=0;
  for(let i=0;i<58;i++){
    const mid=(low+high)/2,h=10**mid;
    if(h+sodium-water/h-chloride-acid*ka/(ka+h)>0)high=mid;
    else low=mid;
  }
  return {pH:-(low+high)/2,volume,added,remaining:50-added};
}
export function fractionate(filtered){
  if(!Number.isInteger(filtered)||filtered<0||filtered>5)throw Error('filtrate');
  // Each equal aliquot contains 4 mL carrier, 100 mg inert grains and 20 mg dissolved tracer.
  return {feedML:20-4*filtered,filtrateML:4*filtered,feedGrainsMg:500-100*filtered,
    retainedMg:100*filtered,feedSoluteMg:100-20*filtered,filtrateSoluteMg:20*filtered};
}
export function analysisStep(s,action){
  switch(action.kind){
    case 'mount': return {state:{...s,placed:true}};
    case 'dose': return doses.includes(action.value)?{state:{...s,dose:action.value}}:{state:s,error:'dose'};
    case 'dispense':
      if(!s.placed)return {state:s,error:'receiver'};
      if(s.delivered===500)return {state:s,error:'empty'};
      return {state:{...s,delivered:Math.min(500,s.delivered+s.dose),mixed:false}};
    case 'stir':return s.placed?{state:{...s,mixed:true}}:{state:s,error:'receiver'};
    case 'record':{
      if(!s.placed||!s.mixed)return {state:s,error:s.placed?'mix':'receiver'};
      if(s.observations.at(-1)===s.delivered)return {state:s,error:'duplicate'};
      return {state:{...s,observations:[...s.observations,s.delivered].slice(-120)}};
    }
    case 'paper':return {state:{...s,filter:true}};
    case 'filter':
      if(!s.filter)return {state:s,error:'paper'};
      if(s.filtered===5)return {state:s,error:'empty'};
      return {state:{...s,filtered:s.filtered+1}};
    default:return {state:s,error:'action'};
  }
}
export function validateAnalysis(raw){
  if(!raw||!samples.includes(raw.sample)||!doses.includes(raw.dose)||
    !['placed','mixed','filter'].every(k=>typeof raw[k]==='boolean')||
    !Number.isInteger(raw.delivered)||raw.delivered<0||raw.delivered>500||
    !Number.isInteger(raw.filtered)||raw.filtered<0||raw.filtered>5||(!raw.filter&&raw.filtered)||
    (!raw.placed&&(raw.delivered||!raw.mixed))||(!raw.delivered&&!raw.mixed)||
    !Array.isArray(raw.observations)||raw.observations.length>120||
    (!raw.placed&&raw.observations.length)||raw.observations.some((d,i,a)=>!Number.isInteger(d)||d<0||d>raw.delivered||(i&&d<=a[i-1])))
    throw Error('volumetric station');
  const {sample,placed,delivered,mixed,dose,filter,filtered,observations}=raw;
  return {sample,placed,delivered,mixed,dose,filter,filtered,observations:[...observations]};
}

// The microscope uses original schematic specimens. No sampled micrographs.
export const objectives={
  4:{na:.10},10:{na:.25},40:{na:.65}
};
export const specimens={
  grid:['شبكة معايرة افتراضية','Synthetic calibration grid'],
  fibres:['ألياف ورق اصطناعية','Synthetic paper fibres'],
  plant:['مخطط خلايا نباتية','Schematic plant cells'],
  animal:['مخطط خلايا طلائية حيوانية','Schematic animal epithelium']
};
export const opticsStart=()=>({sample:null,lens:10,focus:24,light:.72,x:0,y:0,notes:'',observations:[]});
export function optics(state){
  const na=objectives[state.lens].na;
  const resolution=.61*.55/na;
  const depth=.55/(na*na);
  return {magnification:10*state.lens,field:18000/state.lens,resolution,depth,
    blur:Math.hypot(resolution/2,Math.abs(state.focus-24)/depth*resolution)};
}
export function rulerLength(lens,points){
  if(!Object.hasOwn(objectives,lens)||!Array.isArray(points)||points.length!==2||
     !points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.hypot(...p)<=.500001))throw Error('ruler');
  return Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1])*18000/lens;
}
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export function changeOptics(state,action){
  const next={...state};
  switch(action.kind){
    case 'slide':
      if(action.sample!==null&&!Object.hasOwn(specimens,action.sample))return state;
      return {...next,sample:action.sample,x:0,y:0};
    case 'objective':
      if(!Object.hasOwn(objectives,action.lens))return state;
      return {...next,lens:Number(action.lens)};
    case 'focus':case 'light':
      if(!Number.isFinite(action.value))return state;
      return {...next,[action.kind]:action.kind==='light'?clamp(action.value,.08,1):clamp(action.value,0,48)};
    case 'move':
      if(![action.x,action.y].every(Number.isFinite))return state;
      return {...next,x:clamp(action.x,-1400,1400),y:clamp(action.y,-1400,1400)};
    case 'note':return typeof action.value==='string'?{...next,notes:action.value.slice(0,1000)}:state;
    case 'capture':
      if(!state.sample)return state;
      if(action.ruler)rulerLength(state.lens,action.ruler);
      return {...next,observations:[...state.observations,{sample:state.sample,lens:state.lens,
        focus:state.focus,light:state.light,x:state.x,y:state.y,note:state.notes,...(action.ruler?{ruler:action.ruler.map(p=>p.slice())}:{})}].slice(-16)};
    default:return state;
  }
}
export function validateOptics(raw){
  if(!raw||typeof raw!=='object'||(raw.sample!==null&&!Object.hasOwn(specimens,raw.sample))||
     !Object.hasOwn(objectives,raw.lens)||typeof raw.lens!=='number'||
     ![raw.focus,raw.light,raw.x,raw.y].every(Number.isFinite)||raw.focus<0||raw.focus>48||
     raw.light<.08||raw.light>1||Math.abs(raw.x)>1400||Math.abs(raw.y)>1400||
     typeof raw.notes!=='string'||raw.notes.length>1000||!Array.isArray(raw.observations)||raw.observations.length>16)
    throw Error('optics');
  const {sample,lens,focus,light,x,y,notes}=raw;
  const observations=raw.observations.map(o=>{
    const checked=validateOptics({...o,notes:o?.note,observations:[]});
    if(!checked.sample)throw Error('observation');
    if(o.ruler!==undefined)rulerLength(checked.lens,o.ruler);
    return {sample:checked.sample,lens:checked.lens,focus:checked.focus,light:checked.light,
      x:checked.x,y:checked.y,note:checked.notes,...(o.ruler?{ruler:o.ruler.map(p=>p.slice())}:{})};
  });
  return {sample,lens,focus,light,x,y,notes,observations};
}

export const rotorTubes=['fine','coarse','balance'];
// Inert, virtual particles in a reference liquid, at low particle Reynolds number.
const radii={fine:.30e-6,coarse:.60e-6};
const rotor={inner:.066,outer:.080,densityContrast:260,viscosity:.001};
const tubeMasses={fine:2.2,coarse:2.2,balance:2.2};
export const spinStart=()=>({lid:false,slots:[null,null,null,null],rpm:2000,seconds:30,elapsed:0,running:false,results:[]});
export const rpmChoices=[1000,2000,3000,4000];
export const spinTimes=[15,30,60,90];
export function rotorBalance(slots){
  const mass=i=>tubeMasses[slots[i]]??0;
  return Math.hypot(mass(0)-mass(2),mass(1)-mass(3))<=.05;
}
export function separation(sample,rpm,elapsed){
  if(!Object.hasOwn(radii,sample))return null;
  const angular=rpm*2*Math.PI/60;
  const rate=2*radii[sample]**2*rotor.densityContrast*angular**2/(9*rotor.viscosity);
  const reachedFrom=rotor.outer*Math.exp(-rate*elapsed);
  return clamp((rotor.outer-reachedFrom)/(rotor.outer-rotor.inner),0,1);
}
export function changeSpin(state,action){
  function failure(error){return {state,error};}
  function success(changes){return {state:{...state,...changes}};}
  switch(action.kind){
    case 'lid':return state.running?failure('locked'):success({lid:!state.lid});
    case 'tube':{
      if(state.running||!state.lid)return failure('locked');
      if(!Number.isInteger(action.slot)||action.slot<0||action.slot>3||
        (action.tube!==null&&!rotorTubes.includes(action.tube)))return failure('slot');
      const slots=state.slots.slice();slots[action.slot]=action.tube;
      return success({slots,elapsed:0});
    }
    case 'settings':
      if(state.running)return failure('locked');
      if(!rpmChoices.includes(action.rpm)||!spinTimes.includes(action.seconds))return failure('settings');
      return success({rpm:action.rpm,seconds:action.seconds,elapsed:0});
    case 'run':
      if(state.running)return failure('locked');
      if(state.lid)return failure('close');
      if(!state.slots.some(s=>Object.hasOwn(radii,s)))return failure('sample');
      if(!rotorBalance(state.slots))return failure('balance');
      return success({running:true,elapsed:0});
    case 'tick':{
      if(!state.running||!Number.isFinite(action.delta)||action.delta<=0)return failure('clock');
      const elapsed=Math.min(state.seconds,state.elapsed+clamp(action.delta,0,5));
      return success({elapsed,running:elapsed<state.seconds});
    }
    case 'stop':return success({running:false});
    case 'record':{
      if(state.running||state.elapsed<=0)return failure('result');
      const rows=state.slots.flatMap((sample,slot)=>Object.hasOwn(radii,sample)?
        [{slot,sample,rpm:state.rpm,seconds:state.elapsed,fraction:separation(sample,state.rpm,state.elapsed)}]:[]);
      return success({results:[...state.results,...rows].slice(-24)});
    }
    default:return failure('settings');
  }
}
export function validateSpin(raw){
  if(!raw||typeof raw.lid!=='boolean'||typeof raw.running!=='boolean'||!Array.isArray(raw.slots)||
    raw.slots.length!==4||raw.slots.some(s=>s!==null&&!rotorTubes.includes(s))||
    !rpmChoices.includes(raw.rpm)||!spinTimes.includes(raw.seconds)||
    !Number.isFinite(raw.elapsed)||raw.elapsed<0||raw.elapsed>raw.seconds||
    !Array.isArray(raw.results)||raw.results.length>24)throw Error('rotor');
  const results=raw.results.map(r=>{
    if(!r||!Number.isInteger(r.slot)||r.slot<0||r.slot>3||!Object.hasOwn(radii,r.sample)||
      !rpmChoices.includes(r.rpm)||!Number.isFinite(r.seconds)||r.seconds<0||r.seconds>90||
      !Number.isFinite(r.fraction)||Math.abs(r.fraction-separation(r.sample,r.rpm,r.seconds))>1e-8)throw Error('separation');
    return {slot:r.slot,sample:r.sample,rpm:r.rpm,seconds:r.seconds,fraction:r.fraction};
  });
  return {lid:raw.lid,slots:[...raw.slots],rpm:raw.rpm,seconds:raw.seconds,elapsed:raw.elapsed,running:false,results};
}

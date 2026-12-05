import {modelById} from '../catalog/index.mjs';
import {defaults,run} from '../engine.mjs';

const bank=[
  {model:'ohm',choices:{v:[6,12,24],r:[4,6,12]}},
  {model:'projectile',choices:{v:[8,16,24],a:[30,45,60]}},
  {model:'pendulum',choices:{l:[.5,1,2]}},
  {model:'thin-lens',choices:{d:[24,30,42],f:[8,10,12]}},
  {model:'buoyancy',choices:{v:[1,3,5],rho:[750,1000,1200]}},
  {model:'rlc-resonance',choices:{ind:[50,100,200],cap:[5,10,25]}},
  {model:'gas-partial-pressure',choices:{x:[.2,.4,.6],p:[80,100,150]}},
  {model:'isothermal-work',choices:{r:[1.5,2,3],temp:[275,300,400]}},
  {model:'doppler-source',choices:{v:[5,15,25],f0:[300,500,750]}},
  {model:'apsis-velocity',choices:{e0:[.1,.3,.5],a:[.5,1,2]}},
  {model:'newton-sqrt',choices:{x:[4,6,10],s:[9,36,64]}},
  {model:'central-difference',choices:{h:[.25,.5,.75],x:[0,.5,1]}}
];
export const bankSize=bank.length;
export function generateAssessment(seed,count=5,items=bank){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(count)||count<1||count>items.length)throw new Error('assessment parameters');
  let state=seed;
  const next=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32;};
  const pool=[...items];
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(next()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.slice(0,count).map(({model:id,choices})=>{
    const model=modelById.get(id),inputs=defaults(model);
    for(const [key,list] of Object.entries(choices))inputs[key]=list[Math.floor(next()*list.length)];
    return {id,inputs,value:run(model,inputs),unit:model.unit};
  });
}
export function exerciseFor(id,seed){
  const item=bank.find(x=>x.model===id);
  if(item)return generateAssessment(seed,1,[item])[0];
  const model=modelById.get(id);
  const inputs=defaults(model);
  return {id,inputs,value:run(model,inputs),unit:model.unit};
}
export function gradeAssessment(questions,answers){
  if(questions.length!==answers.length||!answers.every(Number.isFinite))throw new Error('answers');
  const details=questions.map(({value},i)=>{
    const delta=Math.abs(value-answers[i]),tolerance=Math.max(1e-8,Math.abs(value)*.015);
    return {correct:delta<=tolerance,value,delta};
  });
  return {score:details.filter(x=>x.correct).length,total:details.length,details};
}

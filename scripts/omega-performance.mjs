import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {baselineCatalog,catalog} from '../app/catalog/index.mjs';
import {defaults,run} from '../app/engine.mjs';
import {oscillator,orbitState} from '../app/omega/mechanics.mjs';
import {traceNetwork} from '../app/omega/network.mjs';
import {netlist,schematicTemplate} from '../app/omega/schematic.mjs';

function sample(label,fn){
  const durations=[],cpu=[],heap=[];
  fn();
  for(let i=0;i<7;i++){
    globalThis.gc?.();
    const start=performance.now(),c=process.cpuUsage(),m=process.memoryUsage().heapUsed;
    fn();
    const usage=process.cpuUsage(c);
    durations.push(performance.now()-start);cpu.push((usage.user+usage.system)/1000);
    heap.push(process.memoryUsage().heapUsed-m);
  }
  return {label,durations,cpu,heapDeltaBytes:heap};
}
function sweep(models,engine){
  const params=models.map(model=>[model,engine.defaults(model)]);
  return ()=>{let sum=0;for(let reps=0;reps<220;reps++)for(const [model,input] of params)sum+=engine.run(model,input);return sum;};
}
const baselineRoot=process.env.IRAQ_LAB_BASELINE;
const logs=[];
if(baselineRoot){
  const start=pathToFileURL(resolve(baselineRoot)+'/');
  const old=(await import(new URL('app/catalog/index.mjs',start))).catalog;
  const engine=await import(new URL('app/engine.mjs',start));
  logs.push(sample('v0.1.0 150 × 220 equations',sweep(old,engine)));
}
logs.push(sample('Omega same 150 × 220 equations',sweep(baselineCatalog,{defaults,run})));
logs.push(sample('Omega full 180 × 220 equations',sweep(catalog,{defaults,run})));
const {parts,probe}=netlist(schematicTemplate());
for(const steps of [80,400,800])logs.push(sample('RC 20 repeated traces of '+steps+' steps',()=>{
  for(let i=0;i<20;i++)traceNetwork(parts,{steps,positive:probe,duration:.03,frequency:15});
}));
logs.push(sample('20000 samples of spring and spatial orbit',()=>{
  for(let i=0;i<20000;i++){oscillator(i/100);orbitState(i/100);}
}));
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,logs},null,2));

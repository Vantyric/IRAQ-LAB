import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const [path,expected]=process.argv.slice(2);
if(!path||!/^[a-f0-9]{64}$/.test(expected??''))throw Error('Pass soak log and expected runtime SHA-256.');
const lines=(await readFile(path,'utf8')).split('\n');
const sha=lines.find(s=>s.includes('sha256:'))?.match(/[a-f0-9]{64}/)?.[0];
assert.equal(sha,expected);
const steps=lines.filter(s=>s.startsWith('soak ')).map(s=>{
  const match=/^soak (\d+) (\w+) (\d+) (\{.*\})$/.exec(s);
  assert.ok(match, 'Invalid round in log');
  const [,i,station,seconds,counters]=match;
  return {i:Number(i),station,seconds:Number(seconds),...JSON.parse(counters)};
});
assert.ok(steps.every(({i,seconds},index)=>i===index+1&&seconds>=(steps[index-1]?.seconds??0)));
const elapsedSeconds=steps.at(-1)?.seconds??0;
const renderErrors=steps.flatMap(r=>r.errors).length;
const sceneQuality=Object.fromEntries([...new Set(steps.map(r=>r.station))].map(name=>[name,
  [...new Set(steps.filter(r=>r.station===name).map(r=>r.quality))].sort()]));
const pageErrors=lines.includes('pageErrors []')?0:null;
const contextRecovery=lines.includes('context recovery true');
const firstVisitOffline=lines.includes('first offline visit with all four 3D scenes');
const continuous=lines.includes('continuous observation gaps below 15000 ms');
const completed=continuous&&elapsedSeconds>=3600&&renderErrors===0&&pageErrors===0&&contextRecovery&&firstVisitOffline&&
  Object.keys(sceneQuality).length===9&&Object.values(sceneQuality).every(qualities=>qualities.join()=== '0,1,2,3')&&
  lines.includes('chromium V9 interactions complete');
const summarize=key=>{
  const values=steps.map(row=>row[key]).filter(Number.isFinite).sort((a,b)=>a-b);
  return !values.length?null:{min:values[0],median:values[Math.floor(values.length/2)],
    p95:values[Math.floor(values.length*.95)],max:values.at(-1)};
};
console.log(JSON.stringify({sha,elapsedSeconds,rounds:steps.length,completed,renderErrors,pageErrors,contextRecovery,
  firstVisitOffline,continuous,sceneQuality,cpuMs:summarize('cpuMs'),jsHeapMiB:summarize('jsHeapMiB')},null,2));

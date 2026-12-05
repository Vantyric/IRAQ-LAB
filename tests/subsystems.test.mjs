import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solveCircuit,exampleCircuit} from '../app/circuit.mjs';
import {trainLinear,describeTrend} from '../app/learning.mjs';
import {checkBackup,customModel,csv,initial,readStore,writeStore,storageKey} from '../app/storage.mjs';
import {run,defaults} from '../app/engine.mjs';

const project={id:'custom-example',ar:'مثال',en:'Example',unit:'m',formula:'2*x',
  fields:[{key:'x',ar:'الزمن',en:'Time',unit:'s',min:0,max:10,value:3}]};
test('resistive divider satisfies nodal reference and power balance',()=>{
  const result=solveCircuit(exampleCircuit());
  assert.deepEqual(result.voltages,{0:0,1:12,2:8});
  assert.ok(Math.abs(result.readings[0].current+.04)<1e-12);
  assert.ok(Math.abs(result.readings.reduce((sum,row)=>sum+row.power,0))<1e-12);
});
test('parallel load sums conductance; a floating or contradictory system is rejected',()=>{
  const elements=exampleCircuit();
  elements[2].a=1;
  elements[1].b=0;
  assert.equal(solveCircuit(elements).voltages[1],12);
  assert.ok(Math.abs(solveCircuit(elements).readings[0].current+.18)<1e-12);
  assert.throws(()=>solveCircuit([{id:'r1',type:'R',a:2,b:3,value:10}]));
  assert.throws(()=>solveCircuit([...elements,{id:'r5',type:'R',a:3,b:4,value:99}]));
  assert.throws(()=>solveCircuit([...elements,{id:'v2',type:'V',a:1,b:0,value:1}]));
  assert.throws(()=>solveCircuit([{id:'r1',type:'R',a:1,b:0,value:0}]));
});
test('held-out browser learning converges with exact synthetic linear labels',()=>{
  const result=trainLinear(110,.1,0);
  assert.equal(result.trainingCount+result.testCount,21);
  assert.equal(result.testCount,6);
  assert.ok(result.loss.at(-1).y<1e-6);
  assert.ok(result.testLoss<1e-6);
  assert.ok(Math.abs(result.b-1)<1e-5);
  assert.ok(Math.abs(result.w-2)<.002);
  assert.throws(()=>trainLinear(1000000));
});
test('assistant classifies sampled trends and handles incomplete series',()=>{
  for(const [expected,values] of Object.entries({increasing:[1,2],decreasing:[2,1],constant:[2,2],mixed:[2,1,2],missing:[null]})){
    assert.equal(describeTrend(values.map(y=>({y}))),expected);
  }
});
test('validated storage round trips project and report with chart coordinates',()=>{
  const raw={...initial(),projects:[project],favorites:['custom-example','missing'],reports:[
    {id:'report-1',model:'custom-example',title:'Report',at:'2026-12-05T01:02:03Z',result:6,inputs:{x:3},rows:[{x:0,y:0},{x:3,y:6}],unit:'m'}
  ]};
  const cache=new Map();
  const storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
  writeStore(storage,raw);
  const stored=readStore(storage);
  assert.equal(stored.error,false);
  assert.equal(stored.data.projects.length,1);
  assert.equal(stored.data.reports[0].inputs.x,3);
  assert.equal(stored.data.reports[0].rows[1].y,6);
  assert.deepEqual(stored.data.favorites,['custom-example']);
  const model=customModel(stored.data.projects[0]);
  assert.equal(run(model,defaults(model)),6);
  cache.set(storageKey,'malformed json');
  assert.equal(readStore(storage).error,true);
  assert.equal(cache.get(storageKey),'malformed json');
});
test('invalid backup is rejected and CSV neutralizes spreadsheet expressions',()=>{
  for(const raw of [{}, {...initial(),projects:[project,project]}, {...initial(),projects:[{...project,formula:'fetch(x)'}]},
    {...initial(),projects:[{...project,fields:[{...project.fields[0],value:Infinity}]}]}]){
    assert.throws(()=>checkBackup(raw));
  }
  assert.equal(csv([['-2','  =1+1','a"b',-2]]),'\uFEFF"\'-2","\'  =1+1","a""b","-2"');
});

test('periodic table contains 118 unique elements and known anchors',async()=>{
  const {elements}=await import('../app/periodic.mjs');
  assert.equal(elements.length,118);
  assert.equal(new Set(elements.map(row=>row.symbol)).size,118);
  for(const [z,symbol,period,group] of [[2,'He',1,18],[6,'C',2,14],[26,'Fe',4,8],[57,'La',6,null],[72,'Hf',6,4],[118,'Og',7,18]]){
    const row=elements[z-1];
    assert.deepEqual([row.z,row.symbol,row.period,row.group],[z,symbol,period,group]);
  }
});

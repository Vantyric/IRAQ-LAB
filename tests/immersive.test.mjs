import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyScience,phReading,scienceStart,scienceStep,verifyScience} from '../app/immersive/chemistry.mjs';
import {applyCircuit,circuitStart,group,inspectCircuit,circuitStep,verifyBreadboard} from '../app/immersive/breadboard.mjs';
import {camera,world} from '../app/immersive/space.mjs';
import {checkBackup,initial} from '../app/storage.mjs';

const close=(actual,expected,tolerance=1e-7)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' != '+expected);
function runScience(state,...actions){
  for(const action of actions){
    const next=applyScience(state,action);
    assert.equal(next.error,undefined,JSON.stringify(action)+' '+next.error);
    state=next.state;
  }
  return state;
}
test('guided wet bench validates PPE, ordered transfer, pipette rinse and true pH',()=>{
  assert.equal(applyScience(scienceStart(),{kind:'pipette',target:'sample'}).error,'ppe');
  let s=runScience(scienceStart(),{kind:'gloves'},{kind:'beaker',target:'bench'});
  assert.equal(applyScience(s,{kind:'pipette',target:'water'}).error,'order');
  s=runScience(s,{kind:'pipette',target:'sample'},{kind:'pipette',target:'beaker'});
  assert.equal(applyScience(s,{kind:'pipette',target:'water'}).error,'contamination');
  s=runScience(s,{kind:'pipette',target:'rinse'},{kind:'pipette',target:'water'},
    {kind:'pipette',target:'beaker'},{kind:'probe',target:'beaker'},{kind:'record'});
  assert.equal(scienceStep(s),undefined);
  close(s.readings[0].value,3.301029978,1e-7);
  assert.equal(s.readings[0].volume,20);
  assert.deepEqual(verifyScience(s),s);
});
test('physical balance tares glassware and reports only the mass transferred',()=>{
  const s=runScience(scienceStart('mass'),{kind:'gloves'},{kind:'beaker',target:'scale'},{kind:'tare'},
    {kind:'pipette',target:'water'},{kind:'pipette',target:'beaker'},{kind:'mass'},{kind:'record'});
  close(s.readings[0].value,10);
  close(phReading(0,10),7);
  assert.throws(()=>phReading(0,0),/dry/);
});
test('free lab errors keep state physically consistent',()=>{
  let s=runScience(scienceStart(),{kind:'gloves'},{kind:'mode',guided:false},{kind:'beaker',target:'hotplate'});
  assert.equal(applyScience(s,{kind:'probe',target:'beaker'}).error,'dry');
  s=runScience(s,{kind:'pipette',target:'water'},{kind:'pipette',target:'beaker'},{kind:'heat'});
  assert.equal(applyScience(s,{kind:'probe',target:'beaker'}).error,'heated');
  assert.equal(s.water,10);
  s=runScience(s,{kind:'cool'},{kind:'probe',target:'beaker'});
  close(s.last.value,7);
});
test('breadboard rows are isolated across the trench and power rails',()=>{
  assert.equal(group('A3'),group('E3'));
  assert.notEqual(group('E3'),group('F3'));
  assert.equal(group('P1'),group('P12'));
  assert.notEqual(group('P1'),group('U1'));
  assert.notEqual(group('V1'),group('N1'));
});
function runCircuit(s,...actions){
  for(const action of actions){
    const next=applyCircuit(s,action);
    assert.equal(next.error,undefined,JSON.stringify(action)+' '+next.error);
    s=next.state;
  }
  return s;
}
const probes=(red,black)=>[{kind:'probe',lead:'red',hole:red},{kind:'probe',lead:'black',hole:black}];
test('LED current, voltage polarity and series ammeter agree with piecewise circuit',()=>{
  let s=runCircuit(circuitStart('led',true),...probes('D6','N7'),{kind:'power'});
  const result=inspectCircuit(s);
  close(result.lamps.led1,(5-1.9)/350);
  close(result.meter.value,1.9+20*(5-1.9)/350);
  s=runCircuit(s,{kind:'record'});
  assert.equal(circuitStep(s),null);
  s=runCircuit(s,{kind:'power'},{kind:'flip',id:'led1'});
  const switched=applyCircuit(s,{kind:'power'});
  assert.equal(switched.error,'reversed');
  assert.deepEqual(inspectCircuit(switched.state).lamps,{});
  const meter=runCircuit(circuitStart(),{kind:'place',type:'R',a:'P2',b:'A3',value:1000},
    ...probes('C3','N3'),{kind:'meter',mode:'A'},{kind:'power'});
  close(inspectCircuit(meter).meter.value,5/1000.5);
});
test('resistors meter correctly in series and parallel; ohmmeter refuses live circuit',()=>{
  for(const [name,value] of [['series',3000],['parallel',500]]){
    let s=runCircuit(circuitStart(name,true),...probes('D2','E9'),{kind:'meter',mode:'Ω'});
    close(inspectCircuit(s).meter.value,value);
    s=runCircuit(s,{kind:'record'});
    assert.equal(circuitStep(s),null);
    s=runCircuit(s,{kind:'power'});
    assert.equal(inspectCircuit(s).meter.fault,'resistanceLive');
  }
});
test('voltage divider, RC scope and open probe values match physical references',()=>{
  const d=runCircuit(circuitStart('divider',true),...probes('D5','N7'),{kind:'power'});
  close(inspectCircuit(d).meter.value,10/3);
  const rc=runCircuit(circuitStart('rc',true),...probes('D6','N7'),{kind:'meter',mode:'scope'},{kind:'power'});
  const trace=inspectCircuit(rc).meter.points;
  close(trace[23].y,5*(1-Math.exp(-1)),.04);
  assert.ok(trace.at(-1).y>4.94);
  const live=runCircuit(d,...probes('F11','N7'));
  assert.equal(inspectCircuit(live).meter.fault,'open');
});
test('short detection, overload, occupied holes and power lock guard a hand-built board',()=>{
  let s=runCircuit(circuitStart(),{kind:'place',type:'W',a:'P1',b:'N1',value:1});
  assert.equal(applyCircuit(s,{kind:'place',type:'W',a:'P1',b:'A1',value:1}).error,'occupied');
  const trip=applyCircuit(s,{kind:'power'});
  assert.equal(trip.error,'short');
  assert.equal(applyCircuit(trip.state,{kind:'remove',id:'w1'}).error,'live');
  s=runCircuit(trip.state,{kind:'power'},{kind:'remove',id:'w1'},...probes('P4','N4'),{kind:'meter',mode:'A'});
  assert.equal(applyCircuit(s,{kind:'power'}).error,'overcurrent');
});
test('switch closes a real branch and restores with the supply off',()=>{
  let s=runCircuit(circuitStart(),{kind:'place',type:'R',a:'P1',b:'A4',value:1000},
    {kind:'place',type:'S',a:'B4',b:'N3',value:1},...probes('D4','N5'),{kind:'power'});
  close(inspectCircuit(s).load,0);
  s=runCircuit(s,{kind:'switch',id:'s1'});
  close(inspectCircuit(s).load,.005);
  assert.equal(verifyBreadboard(s).power,false);
  assert.equal(verifyBreadboard(s).parts[1].closed,true);
});
test('perspective is reversible on the bench and off-axis camera changes projections',()=>{
  const view=camera(1140,590);
  const target=[-3,0,1.2];
  const [x,y]=view.project(target);
  view.ground(x,y).forEach((v,i)=>close(v,target[i]));
  assert.notDeepEqual(camera(1140,590,{yaw:-.6}).project(target),[x,y,view.project(target)[2]]);
  const mesh=world();mesh.box(0,.5,0,1,1,1,'#abcabc');
  assert.equal(mesh.faces.length,6);
});
test('older backups reopen; new ones validate instruments without importing power-on state',()=>{
  const backup=initial();delete backup.immersive;
  assert.deepEqual(checkBackup(backup).immersive,{});
  const science=runScience(scienceStart(),{kind:'gloves'});
  const circuit=runCircuit(circuitStart('led',true),{kind:'power'});
  const stored=checkBackup({...backup,immersive:{science,circuit}});
  assert.equal(stored.immersive.science.ppe,true);
  assert.equal(stored.immersive.circuit.power,false);
  assert.throws(()=>checkBackup({...backup,immersive:{science:{...science,sample:50}}}));
  assert.throws(()=>checkBackup({...backup,immersive:{circuit:{...circuit,parts:[...circuit.parts,circuit.parts[0]]}}}));
});

test('virtual acid/base neutralization records both sides of the measurement workflow',()=>{
  const s=runScience(scienceStart('neutral'),{kind:'gloves'},{kind:'beaker',target:'bench'},
    {kind:'pipette',target:'sample'},{kind:'pipette',target:'beaker'},{kind:'probe',target:'beaker'},{kind:'record'},
    {kind:'pipette',target:'rinse'},{kind:'pipette',target:'base'},{kind:'pipette',target:'beaker'},
    {kind:'probe',target:'beaker'},{kind:'record'});
  assert.equal(scienceStep(s),undefined);
  close(s.readings[0].value,3);
  close(s.readings[1].value,7);
  close(phReading(0,0,10),11);
  assert.equal(s.readings[1].volume,20);
});

test('repositioning a lead preserves the part identity and enforces occupancy',()=>{
  const board=circuitStart('led',true);
  assert.equal(applyCircuit(board,{kind:'move',id:'r1',end:'b',hole:'A9'}).error,'occupied');
  const moved=runCircuit(board,{kind:'move',id:'r1',end:'b',hole:'E6'});
  assert.equal(moved.parts.find(p=>p.id==='r1').b,'E6');
  const powered=runCircuit(moved,{kind:'power'});
  close(inspectCircuit(powered).lamps.led1,(5-1.9)/350);
  assert.equal(applyCircuit(powered,{kind:'move',id:'r1',end:'b',hole:'C7'}).error,'live');
});

test('installing both component leads on one strip preserves the placement and explains the fault',()=>{
  const result=applyCircuit(circuitStart(),{kind:'place',type:'R',a:'A3',b:'B3',value:330});
  assert.equal(result.error,'sameGroup');
  assert.equal(result.state.parts.length,1);
  const moved=runCircuit(result.state,{kind:'move',id:'r1',end:'b',hole:'B5'});
  assert.equal(moved.parts[0].b,'B5');
});

test('reports preserve each measured data row while accepting the previous report format',()=>{
  const old={id:'report-a',model:'ph',at:'2026-12-06T00:12:00Z',result:3.3};
  const fresh={...old,id:'report-b',samples:[{name:'1 · pH',value:3,unit:'pH',meta:'10 mL'},{name:'2 · pH',value:7,unit:'pH',meta:'20 mL'}]};
  const stored=checkBackup({...initial(),reports:[old,fresh]});
  assert.equal(stored.reports[0].samples,undefined);
  assert.deepEqual(stored.reports[1].samples,fresh.samples);
  assert.throws(()=>checkBackup({...initial(),reports:[{...fresh,samples:[{value:'unsafe'}]}]}));
});

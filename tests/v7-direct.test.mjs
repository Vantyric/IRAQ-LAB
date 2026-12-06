import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scienceStart,applyScience,verifyScience} from '../app/immersive/chemistry.mjs';
import {circuitStart,applyCircuit,inspectCircuit,verifyBreadboard} from '../app/immersive/breadboard.mjs';

test('pouring conserves volume and preserves the source when the transfer is rejected',()=>{
  let state=scienceStart();
  const action={kind:'pour',tool:'water',target:'beaker'};
  assert.equal(applyScience(state,action).error,'ppe');
  for(const step of [{kind:'mode',guided:false},{kind:'gloves'},{kind:'beaker',target:'bench'}]){
    state=applyScience(state,step).state;
  }
  for(let i=1;i<=4;i++){
    const next=applyScience(state,action);
    assert.equal(next.error,undefined);
    state=next.state;
    assert.equal(state.water,i*10);
    assert.equal(state.bottles.water+state.water,100);
  }
  const overflow=applyScience(state,action);
  assert.equal(overflow.error,'overflow');
  assert.equal(verifyScience(overflow.state).bottles.water,60);
});

test('pipette and direct pour draw from the same virtual stock',()=>{
  let state={...scienceStart(),ppe:true,guided:false,beaker:'bench',bottles:{sample:10,base:100,water:100}};
  const aspirated=applyScience(state,{kind:'pipette',target:'sample'});
  assert.equal(aspirated.state.bottles.sample,0);
  assert.equal(applyScience(aspirated.state,{kind:'pour',tool:'sample',target:'beaker'}).error,'stock');
  state=applyScience(aspirated.state,{kind:'pipette',target:'beaker'}).state;
  assert.equal(state.sample,10);
});

test('100 jumpers survive serialization and wire curvature leaves electrical endpoints intact',()=>{
  let state=circuitStart('parallel',true);
  for(let n=1;n<=100;n++){
    const column=10+((n-1)%50);
    const [a,b]=n<=50?['A','B']:['F','G'];
    const next=applyCircuit(state,{kind:'place',type:'W',a:a+column,b:b+column,value:1});
    assert.equal(next.error,undefined);state=next.state;
  }
  assert.equal(state.parts.at(-1).id,'w100');
  for(const [lead,hole] of [['red','D2'],['black','E9']])state=applyCircuit(state,{kind:'probe',lead,hole}).state;
  state=applyCircuit(state,{kind:'meter',mode:'Ω'}).state;
  const measured=inspectCircuit(state).meter.value;
  const moved=applyCircuit(state,{kind:'bend',id:'w100',bend:1.15}).state;
  const restored=verifyBreadboard(JSON.parse(JSON.stringify(moved)));
  assert.equal(restored.parts.at(-1).bend,1.15);
  assert.equal(inspectCircuit(restored).meter.value,measured);
  assert.ok(Math.abs(measured-500)<1e-8);
});

test('AC RC probe agrees with the analytical transfer function and cuts off DC',()=>{
  let state=circuitStart('rc',true);
  for(const action of [{kind:'probe',lead:'red',hole:'D6'},{kind:'probe',lead:'black',hole:'N7'},
    {kind:'power'},{kind:'meter',mode:'scope'},{kind:'signal',settings:{enabled:true,frequency:20}}]){
    state=applyCircuit(state,action).state;
  }
  assert.equal(state.power,false);
  const output=inspectCircuit(state);
  const expected=1/Math.sqrt(2*(1+(2*Math.PI*20*1000*.0001)**2));
  assert.ok(Math.abs(output.meter.value-expected)<1e-9);
  assert.equal(output.meter.points.length,201);
  assert.equal(output.meter.response.length,32);
  const enabled=applyCircuit(state,{kind:'power'}).state;
  assert.equal(enabled.signal.enabled,false);
  assert.equal(enabled.power,true);
});

test('generator triangle and square RMS agree with independent 1 V peak reference on its rails',()=>{
  for(const [waveform,expected] of [['sine',Math.SQRT1_2],['square',1],['triangle',1/Math.sqrt(3)]]){
    const state={...circuitStart(),signal:{enabled:true,frequency:50,waveform},probe:{red:'P1',black:'N1'}};
    assert.ok(Math.abs(inspectCircuit(state).meter.value-expected)<(waveform==='square'?.01:1e-5));
    // A 0.5 ohm ammeter across the output exceeds the virtual 50 mA ceiling.
    assert.equal(inspectCircuit({...state,meter:'A'}).fault,'overcurrent');
  }
});

test('50 mH RL transient agrees with the analytical resistor response after one time constant',()=>{
  let state=circuitStart();
  for(const step of [{kind:'place',type:'R',a:'P1',b:'A2',value:100},
    {kind:'place',type:'L',a:'B2',b:'N1',value:.05},
    {kind:'probe',lead:'red',hole:'P2'},{kind:'probe',lead:'black',hole:'C2'},
    {kind:'meter',mode:'scope'},{kind:'power'}]){
    const result=applyCircuit(state,step);
    assert.equal(result.error,undefined);
    state=result.state;
  }
  const output=inspectCircuit(state).meter;
  assert.ok(output.points.length);
  const first=output.points.find(p=>p.x>=.05/100);
  assert.ok(Math.abs(first.y-5*(1-Math.exp(-first.x/(.05/100))))<.025);
});

test('RLC probe agrees with the impedance-divider reference',()=>{
  const period=2*Math.PI*100;
  const capacitance=1e-5,inductance=.05,resistance=330;
  const board={...circuitStart(),signal:{enabled:true,frequency:100,waveform:'sine'},probe:{red:'P2',black:'C2'}};
  const connections=[['R','P1','A2',resistance],['L','B2','A3',inductance],['C','B3','N1',capacitance]];
  board.signal.enabled=false;
  const wired=connections.reduce((s,[type,a,b,value])=>applyCircuit(s,{kind:'place',type,a,b,value}).state,board);
  const output=inspectCircuit({...wired,signal:{...board.signal,enabled:true}}).meter.value;
  const reactance=period*inductance-1/(period*capacitance);
  const expected=resistance/Math.hypot(resistance,reactance)/Math.sqrt(2);
  assert.ok(Math.abs(output-expected)<1e-9);
});

test('the rotated vessel and its fill survive restoration as independent state',()=>{
  const state={...scienceStart(),guided:false,ppe:true,beaker:'bench'};
  const again=applyScience(state,{kind:'rotate',tool:'beaker'}).state;
  const filled=applyScience(again,{kind:'pour',tool:'water',target:'beaker'}).state;
  const restored=verifyScience(JSON.parse(JSON.stringify(filled)));
  assert.equal(restored.orientation.beaker,1);
  assert.equal(restored.water,10);
  assert.equal(restored.bottles.water,90);
  assert.throws(()=>verifyScience({...restored,orientation:{beaker:10}}));
});

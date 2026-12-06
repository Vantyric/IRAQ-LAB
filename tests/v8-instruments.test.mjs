import {test} from 'node:test';
import assert from 'node:assert/strict';
import {opticsStart,optics,changeOptics,validateOptics,spinStart,changeSpin,separation,validateSpin} from '../app/immersive/bench-instruments.mjs';
import {scienceStart,applyScience,verifyScience,solutionProperties} from '../app/immersive/chemistry.mjs';
import {inspectCircuit,applyCircuit,circuitStart,verifyBreadboard,boardSchematic} from '../app/immersive/breadboard.mjs';
import {denseCircuit} from '../scripts/v8-fixtures.mjs';

function close(a,b,tolerance=1e-9){
  assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tolerance,`${a} vs ${b}`);
}
test('microscope field shrinks with the objective and defocus broadens an original specimen',()=>{
  let state=opticsStart();
  assert.equal(changeOptics(state,{kind:'capture'}),state);
  state=changeOptics(state,{kind:'slide',sample:'grid'});
  const low=optics(state);
  state=changeOptics(state,{kind:'objective',lens:40});
  const high=optics(state);
  close(low.field/high.field,4);
  close(high.resolution,.61*.55/.65);
  state=changeOptics(state,{kind:'focus',value:36});
  assert.ok(optics(state).blur>high.blur);
  state=changeOptics(state,{kind:'capture'});
  assert.equal(validateOptics(state).observations[0].sample,'grid');
  assert.throws(()=>validateOptics({...state,x:Infinity}),/optics/);
});

test('centrifuge checks cover and opposing masses, records a validated fraction and never resumes after reload',()=>{
  let state=spinStart();
  const run={kind:'run'};
  const change=action=>{const updated=changeSpin(state,action);state=updated.state;return updated.error;};
  assert.equal(change({kind:'tube',slot:0,tube:'coarse'}),'locked');
  change({kind:'lid'});change({kind:'tube',slot:0,tube:'coarse'});
  assert.equal(change(run),'close');
  change({kind:'lid'});
  assert.equal(change(run),'balance');
  change({kind:'lid'});change({kind:'tube',slot:2,tube:'balance'});change({kind:'lid'});
  assert.equal(change(run),undefined);
  assert.equal(change({kind:'lid'}),'locked');
  for(let i=0;i<3;i++)change({kind:'tick',delta:5});
  const expected=.08*(1-Math.exp(-2*(.6e-6)**2*260*(2000*2*Math.PI/60)**2*15/(9*.001)))/(.08-.066);
  close(separation('coarse',2000,15),expected);
  assert.equal(validateSpin(state).running,false);
  change({kind:'stop'});assert.equal(change({kind:'record'}),undefined);
  close(validateSpin(state).results[0].fraction,expected);
  assert.throws(()=>validateSpin({...state,results:[{...state.results[0],fraction:1}]}));
});

test('variable volume conserves solution plus virtual spill, and mixing respects heat capacity',()=>{
  const state={...scienceStart(),guided:false,ppe:true,beaker:'bench',sample:33,temperature:35};
  const base={kind:'pour',tool:'water',target:'beaker',volume:9};
  assert.equal(applyScience(state,base).error,'overflow');
  const next=applyScience(state,{...base,spill:true}).state;
  assert.equal(next.bottles.water,91);
  assert.equal(next.spill,2);
  assert.equal(solutionProperties(next).volume,40);
  close(next.temperature,33.25);
  close(solutionProperties(next).soluteM,.000825);
  assert.equal(verifyScience(next).water,7);
});

test('diode and Zener DC models match independent piecewise load-line equations',()=>{
  for(const [type,a,b,value,expected,slope] of [['D','A2','N1',.7,.7,10],['Z','N1','A2',3.3,3.3,15]]){
    let s=circuitStart();
    for(const action of [{kind:'place',type:'R',a:'P1',b:'B2',value:1000},
      {kind:'place',type,a,b,value},{kind:'probe',lead:'red',hole:'D2'},
      {kind:'probe',lead:'black',hole:'N2'},{kind:'power'}]){
      const next=applyCircuit(s,action);assert.equal(next.error,undefined);s=next.state;
    }
    const solved=inspectCircuit(s);
    close(solved.meter.value,expected+slope*(5-expected)/(1000+slope));
    close(solved.load,(5-expected)/(1000+slope));
  }
});

test('independent DC and generator rails produce two-channel readings with a shared return',()=>{
  let s={...circuitStart(),guided:false,meter:'scope'};
  const actions=[
    {kind:'place',type:'W',a:'N1',b:'V1',value:1},
    {kind:'place',type:'R',a:'P1',b:'A2',value:1000},
    {kind:'place',type:'R',a:'U1',b:'B2',value:1000},
    {kind:'probe',lead:'red',hole:'C2'},{kind:'probe',lead:'black',hole:'V2'},
    {kind:'probe-b',lead:'red',hole:'U2'},{kind:'probe-b',lead:'black',hole:'V3'},
    {kind:'power'},{kind:'signal',settings:{enabled:true,output:'aux',frequency:123,peak:2,offset:1}}
  ];
  for(const action of actions){const next=applyCircuit(s,action);assert.equal(next.error,undefined);s=next.state;}
  const solved=inspectCircuit(s);
  assert.ok(s.power&&s.signal.enabled);
  close(solved.meter.value,Math.sqrt(9+.5));
  close(solved.channelB.value,Math.sqrt(3));
  close(solved.channelB.metrics.frequency,123,1e-6);
  close(solved.channelB.metrics.peakToPeak,4,1e-8);
  assert.ok(solved.channelB.response.some(point=>Number.isFinite(point.phase)));
  assert.equal(verifyBreadboard(s).signal.enabled,false);
  assert.equal(verifyBreadboard(s).signal.frequency,123);
  assert.equal(inspectCircuit({...s,parts:s.parts.slice(1)}).fault,'return');
});
test('asymmetric square DC offset and programmable current trip are bounded',()=>{
  const board={...circuitStart(),probe:{red:'P2',black:'N2'},signal:{enabled:true,frequency:250,peak:2,duty:.25,waveform:'square'}};
  const result=inspectCircuit(board);
  close(result.meter.value,2,.035);
  const loaded={...circuitStart(),parts:[{id:'r1',type:'R',value:220,a:'P1',b:'N1',closed:false}]};
  const limited=applyCircuit(loaded,{kind:'current-limit',value:.01}).state;
  assert.equal(applyCircuit(limited,{kind:'power'}).error,'overcurrent');
});

test('a connected 100-resistor 300-wire board restores and solves within a bounded DC call',()=>{
  const s=verifyBreadboard(denseCircuit());
  assert.equal(s.parts.filter(p=>p.type==='W').length,300);
  const circuit=boardSchematic(s);
  assert.equal(circuit.components.length,100);
  const result=inspectCircuit({...s,power:true});
  assert.equal(result.fault,undefined);
  close(result.load,.033);
  close(result.meter.value,3.3);
  close(inspectCircuit({...s,meter:'Ω'}).meter.value,100,1e-7);
  assert.equal(applyCircuit(s,{kind:'place',type:'W',a:'A63',b:'J63',value:1}).error,'occupied');
});

test('walking around the bench allows the aisle and blocks stepping through equipment',async()=>{
  const {walkRoom}=await import('../app/immersive/walkway.mjs');
  assert.deepEqual(walkRoom([0,2.9,4.61],0,-.11,true),[0,2.9,4.61]);
  assert.deepEqual(walkRoom([8.65,2.9,1],0,-.12,true),[8.65,2.9,.88]);
  assert.deepEqual(walkRoom([8.65,2.9,1],-.2,-.12,true),[8.65,2.9,.88]);
  assert.deepEqual(walkRoom([12.38,2.9,1],.13,0,true),[12.4,2.9,1]);
});

test('scope CSV preserves two independent sampled time bases and does not invent absent points',async()=>{
  const {scopeRows}=await import('../app/immersive/signals.mjs');
  assert.deepEqual(scopeRows({points:[{x:0,y:2},{x:2,y:4}]},{points:[{x:0,y:-1},{x:1,y:5}]}),
    [[0,2,-1],[1,'',5],[2,4,'']]);
});

test('new station and generator configuration remain bounded in backup imports',async()=>{
  const {initial,checkBackup}=await import('../app/storage.mjs');
  const state={...initial(),immersive:{optics:opticsStart(),spin:spinStart(),circuit:circuitStart()}};
  assert.equal(checkBackup(state).immersive.optics.lens,10);
  assert.throws(()=>checkBackup({...state,immersive:{...state.immersive,optics:{...opticsStart(),notes:'a'.repeat(1001)}}}));
  assert.throws(()=>checkBackup({...state,immersive:{...state.immersive,circuit:{...circuitStart(),
    signal:{enabled:false,frequency:100,peak:200,waveform:'sine'}}}}));
});

test('scope phase and Bode gain agree with an independent RC transfer function',()=>{
  const state={...circuitStart('rc',true),meter:'scope',probe:{red:'D6',black:'N7'},
    signal:{enabled:true,frequency:100,waveform:'sine'}};
  const result=inspectCircuit(state).meter;
  const first=result.response[0];
  const omegaTau=2*Math.PI*10*1000*100e-6;
  close(first.x,1);
  close(first.phase,-Math.atan(omegaTau)*180/Math.PI);
  close(first.y,-10*Math.log10(1+omegaTau*omegaTau));
});

for(const [id,anchors] of [['microscope',['opt-focus','opt-light','objectiveAssembly']],
  ['centrifuge',['spinLid','spinRotor','spin-run','spin-rpm']]]){
  test(id+' has editable source and the tagged GLB controls required by the bench',async()=>{
    const {readFile}=await import('node:fs/promises');
    const glb=await readFile(new URL('../public/assets/models/'+id+'.glb',import.meta.url));
    assert.equal(glb.toString('ascii',0,4),'glTF');
    const meta=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    const tags=meta.nodes.flatMap(node=>[node.extras?.control,
      ...Object.entries(node.extras??{}).filter(([,value])=>value===true).map(([key])=>key)]);
    assert.ok(anchors.every(key=>tags.includes(key)));
    assert.ok((await readFile(new URL('../assets/blender/'+id+'.blend',import.meta.url))).length>10000);
  });
}

test('bounded MNA also resolves 99 internal nodes in a 100-resistor series chain',()=>{
  const s={...circuitStart(),guided:false,power:true,voltage:3.3,probe:{red:'D1',black:'N2'}};
  const terminal=(node,incoming)=>{
    const col=node<=63?node:node-63;
    return (node<=63?(incoming?'A':'B'):(incoming?'F':'G'))+col;
  };
  s.parts=Array.from({length:100},(_,i)=>({id:'r'+(i+1),type:'R',value:10000,closed:false,
    a:i===0?'P1':terminal(i,false),b:i===99?'N1':terminal(i+1,true)}));
  const result=inspectCircuit({...verifyBreadboard(s),power:true});
  assert.equal(result.fault,undefined);
  close(result.load,3.3e-6,1e-12);
  close(result.meter.value,3.3*99/100,1e-10);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisStart,analysisStep,titration,fractionate,validateAnalysis} from '../app/immersive/analytical.mjs';
import {opticsStart,changeOptics,rulerLength,validateOptics} from '../app/immersive/bench-instruments.mjs';
import {initial,checkBackup} from '../app/storage.mjs';
import {templateBoard,verifyBoardProject,readBoardProject,projectFileLimit} from '../app/immersive/board-projects.mjs';
import {inspectCircuit,circuitStart,applyCircuit,verifyBreadboard} from '../app/immersive/breadboard.mjs';

function close(actual,expected,tolerance=1e-9){
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,`${actual} vs ${expected}`);
}
test('volumetric pH matches strong and weak equivalence, half-equivalence, and excess titrant',()=>{
  close(titration('strong',0).pH,1,1e-8);
  close(titration('strong',250).pH,7,1e-8);
  close(titration('strong',500).pH,14+Math.log10(2.5/75),1e-8);
  close(titration('weak',125).pH,4.76,.002);
  close(titration('weak',250).pH,8.73,.02);
  close(titration('buffer',0).pH,4.76,.002);
  assert.ok(titration('buffer',10).pH-titration('buffer',0).pH<.08);
  for(const sample of ['strong','weak','buffer']){
    let previous=0;
    for(let dose=0;dose<=500;dose++){
      const {pH,volume,remaining}=titration(sample,dose);
      assert.ok(pH>=previous&&pH<=14);previous=pH;
      close(volume+remaining,75);
    }
  }
});
test('stopcock, stirrer, paper and cap guard readings and preserve all filtration inventories',()=>{
  let s=analysisStart();
  const step=(kind,value)=>{const r=analysisStep(s,{kind,value});s=r.state;return r.error;};
  assert.equal(step('dispense'),'receiver');assert.equal(step('filter'),'paper');
  step('mount');assert.equal(step('record'),undefined);
  step('dose',100);step('dispense');assert.equal(step('record'),'mix');step('stir');step('record');
  assert.equal(step('record'),'duplicate');step('paper');
  for(let i=0;i<5;i++){
    step('filter');const q=fractionate(s.filtered);
    assert.equal(q.feedML+q.filtrateML,20);
    assert.equal(q.feedGrainsMg+q.retainedMg,500);
    assert.equal(q.feedSoluteMg+q.filtrateSoluteMg,100);
  }
  assert.equal(step('filter'),'empty');for(let i=0;i<4;i++)step('dispense');
  assert.equal(step('dispense'),'empty');
  assert.deepEqual(checkBackup({...initial(),immersive:{analysis:s}}).immersive.analysis,s);
  assert.throws(()=>validateAnalysis({...s,observations:[100,0]}),/volumetric/);
  assert.throws(()=>validateAnalysis({...s,filter:false}),/volumetric/);
});
test('ruler preserves field calibration and rejects marks outside the optical field on import',()=>{
  const a=[[-.2,-.1],[.1,.3]];
  close(rulerLength(40,a),225);
  close(rulerLength(10,a),900);
  let s=changeOptics(opticsStart(),{kind:'slide',sample:'animal'});
  s=changeOptics(s,{kind:'capture',ruler:a});
  assert.deepEqual(validateOptics(s).observations[0].ruler,a);
  assert.throws(()=>rulerLength(10,[[1,0],[0,0]]),/ruler/);
  assert.throws(()=>validateOptics({...s,observations:[{...s.observations[0],ruler:[[0,0],[null,0]]}]}),/ruler/);
});
const pin=(id,type,a,b,value)=>({id,type,a,b,value,closed:false});
test('four non-linear devices converge against an independent series load-line reference',()=>{
  for(const [supply,expected] of [[3.3,0],[5,(5-3.6)/1053],[9,(9-3.6)/1053]]){
    const parts=[pin('r1','R','P1','A1',1000),pin('sd1','SD','B1','A2',.3),
      pin('d1','D','B2','A3',.7),pin('z1','Z','B3','A4',3.3),pin('led1','LED','B4','N1',1)];
    const board={...circuitStart(),voltage:supply,parts,power:true,probe:{red:'C4',black:'N2'}};
    const solved=inspectCircuit(board);
    assert.equal(solved.fault,undefined);close(solved.load,expected);
    if(expected){close(solved.conducting.led1,expected);close(solved.meter.value,1.9+20*expected);}
    else assert.equal(solved.meter.fault,'open');
    assert.equal(verifyBreadboard(board).parts.length,5);
  }
});
test('reverse photodiode resolves illumination current without masking a floating dark node',()=>{
  const board={...circuitStart(),power:true,probe:{red:'C2',black:'N2'},
    parts:[pin('r1','R','P1','A2',1000),pin('pd1','PD','N1','B2',.5)]};
  let result=inspectCircuit(board);
  close(result.load,.0005);close(result.meter.value,4.5);close(result.conducting.pd1,-.0005);
  result=inspectCircuit(applyCircuit(board,{kind:'adjust-part',id:'pd1',value:0}).state);
  close(result.load,0);close(result.meter.value,5);
  result=inspectCircuit({...board,probe:{red:'E50',black:'N2'}});
  assert.equal(result.meter.fault,'open');
  assert.equal(inspectCircuit({...board,power:false,signal:{enabled:true}}).fault,'unsupported');
});


test('three distinct leads mount, move and round-trip without assigning the gate to a second device',()=>{
  let s=circuitStart();
  const place={kind:'place',type:'NM',a:'A3',b:'N1',c:'P2',value:2};
  assert.equal(applyCircuit(s,{...place,c:null}).error,'unsupported');
  assert.equal(applyCircuit(s,{...place,c:'B3'}).error,'sameGroup');
  s=applyCircuit(s,place).state;
  assert.equal(s.parts[0].c,'P2');
  assert.equal(applyCircuit(s,{kind:'place',type:'R',a:'P2',b:'N2',value:1000}).error,'occupied');
  assert.equal(applyCircuit(s,{...place,a:'A4',b:'N3',c:'P3'}).error,'limit');
  s=applyCircuit(s,{kind:'move',id:'nm1',end:'c',hole:'P4'}).state;
  assert.equal(verifyBreadboard(s).parts[0].c,'P4');
  assert.equal(inspectCircuit({...s,power:true}).fault,'transistorRef');
  assert.throws(()=>verifyBreadboard({...s,parts:[{...s.parts[0],c:s.parts[0].a}]}),/part/);
});

test('NMOS cutoff, triode and drain saturation agree with analytical load lines',()=>{
  const s=templateBoard('nmos');
  const triode=inspectCircuit({...s,power:true});
  const k=.008, overdrive=5-2, a=k/2, b=k*overdrive+.001;
  const root=2*.005/(b+Math.sqrt(b*b-4*a*.005));
  close(triode.meter.value,root,1e-8);
  const cut=inspectCircuit({...s,power:true,parts:[s.parts[0],{...s.parts[1],c:'N3'}]});
  // The gate and source have distinct breadboard locations on the common return.
  close(cut.load,0);close(cut.meter.value,5);
  const sat=inspectCircuit({...s,power:true,voltage:3.3,parts:[s.parts[0],{...s.parts[1],value:3}]});
  close(sat.load,k*.3*.3/2,1e-8);close(sat.meter.value,3.3-1000*k*.3*.3/2,1e-8);
});

test('NPN saturation meets both analytical branch KCL equations at all four supply presets',()=>{
  const bench=templateBoard('npn');
  for(const supply of [3.3,5,6,9]){
    const result=inspectCircuit({...bench,power:true,voltage:supply});
    const j=1/20,go=1/1000,gb=1/10000,loss=1/101;
    const A=go+j,B=-j*loss,C=-j/2,D=gb+j*(loss+.5),det=A*D-B*C;
    const e=supply*go,f=(supply-.7)*gb;
    const collector=(e*D-B*f)/det;
    const junction=(A*f-e*C)/det;
    close(result.meter.value,collector,1e-8);
    close(result.load,(supply-collector)*go+(supply-.7-junction)*gb,1e-8);
  }
});

test('24 deterministic multi-device fixtures meet load references without raising nonlinear limits',()=>{
  for(const [voltage,base] of [[3.3,2200],[5,3300],[9,4700]]){
    for(const [knee,photo] of [[.25,0],[.3,.1],[.4,.5],[.3,1],[.25,1],[.4,0],[.4,.1],[.25,.5]]){
      // Independent parallel loads share the source, so their branch currents add.
      const bodies=[pin('r1','R','P1','A1',base),pin('sd1','SD','B1','N1',knee),
        pin('r2','R','P2','A2',base),pin('pd1','PD','N2','B2',photo),
        pin('r3','R','P3','A3',base),pin('z1','Z','N3','B3',3.3),
        pin('r4','R','P4','A4',base),pin('led1','LED','B4','N4',1)];
      const solved=inspectCircuit({...circuitStart(),power:true,parts:bodies,voltage});
      assert.equal(solved.fault,undefined);
      close(solved.load,(voltage-knee)/(base+8)+photo/1000+
        Math.max(0,voltage-3.3)/(base+15)+(voltage-1.9)/(base+20),1e-9);
    }
  }
});
test('breadboard project imports suppress live outputs, reject duplicates and preserve previous format',()=>{
  const p=verifyBoardProject({id:'demo',name:'  NPN circuit ',board:{...templateBoard('npn'),power:true}});
  assert.equal(p.board.power,false);
  assert.equal(readBoardProject(JSON.stringify({kind:'iraq-lab-breadboard',version:1,project:p})).name,'NPN circuit');
  assert.throws(()=>readBoardProject(' '.repeat(projectFileLimit+1)),/size/);
  assert.throws(()=>readBoardProject(JSON.stringify({kind:'iraq-lab-breadboard',version:2,project:p})),/format/);
  assert.throws(()=>checkBackup({...initial(),immersive:{boardProjects:[p,p]}}),/duplicate/);
  assert.deepEqual(checkBackup(initial()).immersive,{});
});

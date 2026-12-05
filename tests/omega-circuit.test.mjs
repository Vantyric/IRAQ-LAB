import {test} from 'node:test';
import assert from 'node:assert/strict';
import {measureNetwork,traceNetwork,sweepNetwork,magnitude,phase} from '../app/omega/network.mjs';
import {netlist,schematicTemplate,verifySchematic} from '../app/omega/schematic.mjs';

const nearly=(value,expected,tolerance=1e-8)=>assert.ok(Math.abs(value-expected)<tolerance,`${value} != ${expected}`);

test('Omega DC nodal solution for divider, current source, open C and short L',()=>{
  const {parts,probe}=netlist(schematicTemplate('divider'));
  nearly(measureNetwork(parts).volts.get(probe)[0],10/3);
  const current=[{id:'i1',type:'I',a:0,b:1,value:.002},{id:'r1',type:'R',a:1,b:0,value:300}];
  const result=measureNetwork(current);
  nearly(result.volts.get(1)[0],.6);
  nearly(result.readings[0].current[0],.002);
  const rc=netlist(schematicTemplate());
  const rl=netlist(schematicTemplate('rl'));
  nearly(measureNetwork(rc.parts).volts.get(rc.probe)[0],5);
  nearly(measureNetwork(rl.parts).volts.get(rl.probe)[0],0);
});

test('Omega RC and RL phasors at each half-power frequency',()=>{
  for(const [type,hz,degrees] of [['rc',1e3/(2*Math.PI),-45],['rl',1e4/(2*Math.PI),45]]){
    const {parts,probe}=netlist(schematicTemplate(type));
    const result=measureNetwork(parts,{mode:'ac',frequency:hz});
    nearly(magnitude(result.volts.get(probe)),1/Math.sqrt(2));
    nearly(phase(result.volts.get(probe)),degrees);
  }
});

test('series RLC at resonance has no net reactance and matches resistor current',()=>{
  const parts=[{id:'v1',type:'V',a:1,b:0,value:0,ac:2},{id:'r1',type:'R',a:1,b:2,value:10},
    {id:'l1',type:'L',a:2,b:3,value:.1},{id:'c1',type:'C',a:3,b:0,value:.001}];
  const {readings}=measureNetwork(parts,{mode:'ac',frequency:100/(2*Math.PI)});
  nearly(readings[1].current[0],.2);
  nearly(readings[1].current[1],0);
});

test('step response matches closed-form RC envelope and improves with step refinement',()=>{
  const {parts,probe}=netlist(schematicTemplate());
  parts[0].ac=0;
  const run=steps=>traceNetwork(parts,{positive:probe,duration:.001,steps}).at(-1).y;
  const reference=5*(1-Math.exp(-1));
  const coarse=run(20),fine=run(400);
  assert.ok(Math.abs(fine-reference)<Math.abs(coarse-reference));
  nearly(fine,reference,.0024);
  const sweep=sweepNetwork(parts.map(p=>p.type==='V'?{...p,ac:1}:p),{positive:probe,start:1,stop:10000});
  assert.ok(sweep[0].y>-.001&&sweep.at(-1).y< -30);
});

test('circuit input gates reject opens, unsupported components, oversized fixtures and under-resolution',()=>{
  const board=schematicTemplate();
  assert.throws(()=>verifySchematic({...board,probe:[0,99]}),/schematic/);
  assert.throws(()=>netlist({...board,wires:[...board.wires,[[2,2],[2,8]]]}),/short/);
  const {parts}=netlist(board);
  assert.throws(()=>measureNetwork([...parts,{id:'r9',type:'R',a:12,b:13,value:100}]),/singular/);
  assert.throws(()=>measureNetwork([...parts,{id:'d1',type:'D',a:1,b:2,value:1}]),/component/);
  assert.throws(()=>traceNetwork(parts,{duration:12,steps:10}),/sample rate/);
  assert.throws(()=>traceNetwork(parts,{steps:801}),/time bounds/);
  assert.throws(()=>measureNetwork(Array(25).fill(parts[0])),/size/);
});

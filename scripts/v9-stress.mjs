import assert from 'node:assert/strict';
import {inspectCircuit,valuesFor} from '../app/immersive/breadboard.mjs';
import {templateBoard} from '../app/immersive/board-projects.mjs';

const anchors=[3.3,5,6,9],loads=valuesFor('R');
const tally={traversals:0,powerTrips:0,validPoints:0};
const start=performance.now();
for(const id of ['nmos','npn']){
  const board=templateBoard(id),device=board.parts.at(-1);
  for(const voltage of anchors)for(const resistance of loads)for(const value of valuesFor(device.type)){
    for(const rBias of id==='nmos'?[null]:loads){
      const parts=[{...board.parts[0],value:resistance},...(rBias?[{...board.parts[1],value:rBias}]:[]),{...device,value}];
      const result=inspectCircuit({...board,power:true,voltage,parts});
      tally.traversals++;
      if(result.fault==='overcurrent'){tally.powerTrips++;continue;}
      const measured=result.meter?.value;
      assert.ok(!result.fault&&Number.isFinite(measured)&&measured>=0&&measured<=voltage,
        JSON.stringify({id,voltage,resistance,rBias,value,result}));
      const branch=(voltage-measured)/resistance,reported=result.conducting[device.id]??0;
      assert.ok(Math.abs(branch-reported)<1e-9);
      tally.validPoints++;
    }
  }
}
console.log(JSON.stringify({...tally,elapsedMs:Math.round(performance.now()-start)},null,2));

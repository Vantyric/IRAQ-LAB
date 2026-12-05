import test from 'node:test';
import assert from 'node:assert/strict';
import {holes,group} from '../app/immersive/breadboard.mjs';
import {holePoint} from '../app/immersive/models.mjs';
test('830 separate contact positions map to ten terminal rows and four isolated continuous rails',()=>{
  assert.equal(holes.length,830);
  assert.equal(new Set(holes.map(h=>holePoint(h).join(','))).size,830);
  for(let i=1;i<=63;i++){
    assert.equal(group('A'+i),group('E'+i));
    assert.equal(group('F'+i),group('J'+i));
    assert.notEqual(group('E'+i),group('F'+i));
  }
  assert.equal(new Set(['P','N','U','V'].map(r=>group(r+'50'))).size,4);
  for(const r of 'PNUV') assert.equal(group(r+'1'),group(r+'50'));
});

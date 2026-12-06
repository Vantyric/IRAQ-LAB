import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {asset,names} from '../app/assets/library.mjs';
for(const id of Object.keys(names)){
 test(id+' uses a Blender GLB with editable source and PBR materials',async()=>{
  const url=new URL('../public/assets/models/'+id+'.glb',import.meta.url),bytes=await readFile(url);
  assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(8),bytes.length);
  const model=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.match(model.asset.generator,/Blender/i);
  assert.ok(model.meshes.length>0&&model.materials.some(m=>m.pbrMetallicRoughness));
  assert.equal(asset(id).assets[0].id,id);
  assert.ok((await readFile(new URL('../assets/blender/'+id+'.blend',import.meta.url))).length>1024);
 });
}

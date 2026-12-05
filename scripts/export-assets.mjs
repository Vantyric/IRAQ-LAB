// Export the same original procedural geometry used on the bench for independent inspection.
import {mkdir,writeFile} from 'node:fs/promises';
import {asset,names} from '../app/assets/library.mjs';
const dir=new URL('../public/assets/models/',import.meta.url);
await mkdir(dir,{recursive:true});
for(const id of Object.keys(names)){
 const o=asset(id), colors=new Map();
 for(const f of o.faces){
  const key=f.color+'/'+f.alpha;
  if(!colors.has(key))colors.set(key,[]);
  const out=colors.get(key);
  for(let i=1;i<f.vertices.length-1;i++)out.push(...f.vertices[0],...f.vertices[i],...f.vertices[i+1]);
 }
 const doc={asset:{version:'2.0',generator:'IRAQ LAB procedural library'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:names[id],extras:{inspectionPoints:o.features}}],meshes:[{primitives:[]}],materials:[],bufferViews:[],accessors:[]};
 const pieces=[];let offset=0;
 for(const [key,values] of colors){
  const i=pieces.length,[hex,alpha]=key.split('/');
  const data=Buffer.from(new Float32Array(values).buffer);
  pieces.push(data);doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target:34962});offset+=data.length;
  const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
  values.forEach((x,j)=>{min[j%3]=Math.min(min[j%3],Math.fround(x));max[j%3]=Math.max(max[j%3],Math.fround(x));});
  doc.accessors.push({bufferView:i,componentType:5126,count:values.length/3,type:'VEC3',min,max});
  doc.materials.push({name:key,doubleSided:true,alphaMode:Number(alpha)<1?'BLEND':'OPAQUE',pbrMetallicRoughness:{baseColorFactor:[1,3,5].map(j=>(parseInt(hex.slice(j,j+2),16)/255)**2.2).concat(Number(alpha)),roughnessFactor:.54,metallicFactor:.08}});
  doc.meshes[0].primitives.push({attributes:{POSITION:i},material:i});
 }
 doc.buffers=[{byteLength:offset}];
 const json=Buffer.from(JSON.stringify(doc));const pad=Buffer.alloc((4-json.length%4)%4,32);
 const words=(...n)=>Buffer.from(new Uint32Array(n).buffer);
 const size=28+json.length+pad.length+offset;
 await writeFile(new URL(id+'.glb',dir),Buffer.concat([words(0x46546c67,2,size,json.length+pad.length,0x4e4f534a),json,pad,words(offset,0x004e4942),...pieces]));
}

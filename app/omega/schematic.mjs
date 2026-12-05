import {bounds} from './network.mjs';

export const columns=16,rows=11;
const key=point=>point.join(',');
const point=value=>Array.isArray(value)&&value.length===2&&value.every((x,i)=>Number.isInteger(x)&&x>=0&&x<(i===0?columns:rows));
const id=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{0,69}$/.test(value);

export function verifySchematic(value){
  if(!value||!id(value.id)||typeof value.title!=='string'||!value.title.trim()||value.title.length>85||
    !point(value.ground)||!point(value.probe)||!Array.isArray(value.parts)||value.parts.length>24||
    !Array.isArray(value.wires)||value.wires.length>64)throw new Error('schematic');
  const ids=new Set();
  const parts=value.parts.map(p=>{
    if(!p||typeof p.id!=='string'||!/^[a-z][a-z0-9]{0,20}$/.test(p.id)||ids.has(p.id)||!Object.hasOwn(bounds,p.type)||
      !point(p.a)||!point(p.b)||key(p.a)===key(p.b)||!Number.isFinite(p.value)||
      p.value<bounds[p.type][0]||p.value>bounds[p.type][1])throw new Error('part');
    const ac=p.ac??0,angle=p.angle??0;
    if(!Number.isFinite(ac)||ac<0||ac>bounds[p.type][1]||!Number.isFinite(angle)||Math.abs(angle)>360)throw new Error('source');
    ids.add(p.id);
    return {id:p.id,type:p.type,a:[...p.a],b:[...p.b],value:p.value,ac,angle};
  });
  const wires=value.wires.map(w=>{
    if(!Array.isArray(w)||w.length!==2||!w.every(point)||key(w[0])===key(w[1]))throw new Error('wire');
    return w.map(end=>[...end]);
  });
  return {id:value.id,title:value.title.trim(),ground:[...value.ground],probe:[...value.probe],parts,wires};
}

export function netlist(raw){
  const scene=verifySchematic(raw);
  const roots=new Map();
  function root(k){
    if(!roots.has(k))roots.set(k,k);
    let p=roots.get(k);
    while(p!==roots.get(p))p=roots.get(p);
    roots.set(k,p);
    return p;
  }
  for(const [a,b] of scene.wires)roots.set(root(key(a)),root(key(b)));
  const nodes=new Map([[root(key(scene.ground)),0]]);
  function node(end){
    const k=root(key(end));
    if(!nodes.has(k))nodes.set(k,nodes.size);
    return nodes.get(k);
  }
  const parts=scene.parts.map(p=>({...p,a:node(p.a),b:node(p.b)}));
  const probe=nodes.get(root(key(scene.probe)));
  if(probe===undefined)throw new Error('probe');
  if(parts.some(({a,b})=>a===b))throw new Error('short');
  return {parts,probe,nodes};
}

export function schematicTemplate(kind='rc',id='example'){
  const ground=[2,8],probe=[8,2];
  const source={id:'v1',type:'V',a:[2,2],b:ground,value:5,ac:1,angle:0};
  const a={id:'r1',type:'R',a:[2,2],b:probe,value:1000};
  const b=kind==='rl'?{id:'l1',type:'L',a:probe,b:[8,8],value:.1}:
    kind==='divider'?{id:'r2',type:'R',a:probe,b:[8,8],value:2000}:{id:'c1',type:'C',a:probe,b:[8,8],value:1e-6};
  return verifySchematic({id,title:{rc:'RC low-pass',rl:'RL high-pass',divider:'DC voltage divider'}[kind],ground,probe,
    parts:[source,a,b],wires:[[[8,8],ground]]});
}

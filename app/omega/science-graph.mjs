import {compile} from '../engine.mjs';

export const ports=['a','b','d','u'];
// c is reserved by ILSE for the speed of light.
const validId=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{0,69}$/.test(value);
const bounded=value=>Number.isFinite(value)&&Math.abs(value)<=1e12;

export function verifyGraph(value){
  if(!value||!validId(value.id)||typeof value.title!=='string'||!value.title.trim()||value.title.length>85||
     !Array.isArray(value.nodes)||value.nodes.length>16||!Array.isArray(value.edges)||value.edges.length>40)throw new Error('graph');
  const ids=new Set();
  const nodes=value.nodes.map(node=>{
    if(!node||!validId(node.id)||ids.has(node.id)||!['input','formula'].includes(node.kind)||
       typeof node.label!=='string'||!node.label.trim()||node.label.length>55||
       !Number.isInteger(node.x)||node.x<0||node.x>12||!Number.isInteger(node.y)||node.y<0||node.y>8)throw new Error('node');
    ids.add(node.id);
    if(node.kind==='input'&&(![node.min,node.max,node.value].every(bounded)||node.min>=node.max||node.value<node.min||node.value>node.max))throw new Error('input');
    if(node.kind==='formula'&&(typeof node.expression!=='string'||!node.expression.trim()||node.expression.length>180))throw new Error('expression');
    return {id:node.id,label:node.label.trim(),kind:node.kind,x:node.x,y:node.y,
      ...(node.kind==='input'?{value:node.value,min:node.min,max:node.max}:{expression:node.expression.trim()})};
  });
  const nodeById=new Map(nodes.map(node=>[node.id,node]));
  const destinations=new Set();
  const edges=value.edges.map(edge=>{
    if(!edge||!ids.has(edge.from)||nodeById.get(edge.to)?.kind!=='formula'||edge.from===edge.to||!ports.includes(edge.port))throw new Error('edge');
    const key=edge.to+':'+edge.port;
    if(destinations.has(key))throw new Error('occupied port');
    destinations.add(key);
    return {from:edge.from,to:edge.to,port:edge.port};
  });
  if(value.output!==null&&!ids.has(value.output))throw new Error('output');
  const graph={id:value.id,title:value.title.trim(),nodes,edges,output:value.output};
  ordered(graph);
  return graph;
}

function ordered(graph){
  const next=new Map(graph.nodes.map(node=>[node.id,[]]));
  const count=new Map(graph.nodes.map(node=>[node.id,0]));
  for(const edge of graph.edges){
    next.get(edge.from).push(edge.to);
    count.set(edge.to,count.get(edge.to)+1);
  }
  const available=graph.nodes.filter(node=>count.get(node.id)===0).map(node=>node.id);
  for(let i=0;i<available.length;i++)for(const to of next.get(available[i])){
    count.set(to,count.get(to)-1);
    if(count.get(to)===0)available.push(to);
  }
  if(available.length!==graph.nodes.length)throw new Error('cycle');
  const source=new Map(graph.nodes.map(node=>[node.id,node]));
  return available.map(id=>source.get(id));
}

export function prepareGraph(raw){
  const graph=verifyGraph(raw);
  if(!graph.output)throw new Error('output');
  const program=ordered(graph).map(node=>{
    const inbound=graph.edges.filter(edge=>edge.to===node.id);
    return {node,inbound,fn:node.kind==='formula'?compile(node.expression,inbound.map(edge=>edge.port)):null};
  });
  return (input={})=>{
    const results=new Map();
    for(const {node,inbound,fn} of program){
      let value;
      if(fn)value=fn(Object.fromEntries(inbound.map(edge=>[edge.port,results.get(edge.from)])));
      else{
        value=Object.hasOwn(input,node.id)?input[node.id]:node.value;
        if(!bounded(value)||value<node.min||value>node.max)throw new Error('input range');
      }
      if(!bounded(value))throw new Error('output range');
      results.set(node.id,value);
    }
    return {result:results.get(graph.output),results};
  };
}

export function graphTemplate(id='elastic-energy'){
  return {id,title:'Elastic energy',output:'energy',
    nodes:[
      {id:'extension',label:'x (m)',kind:'input',x:1,y:2,min:0,max:2,value:.2},
      {id:'stiffness',label:'k (N/m)',kind:'input',x:1,y:6,min:0,max:1000,value:100},
      {id:'force',label:'F (N)',kind:'formula',x:5,y:4,expression:'a*b'},
      {id:'energy',label:'E (J)',kind:'formula',x:10,y:4,expression:'a*b/2'}
    ],
    edges:[{from:'extension',to:'force',port:'a'},{from:'stiffness',to:'force',port:'b'},
      {from:'extension',to:'energy',port:'a'},{from:'force',to:'energy',port:'b'}]};
}

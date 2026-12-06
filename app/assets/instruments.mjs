// Original procedural assets, in bench scene units. Coordinates are local to each instrument.
export const catalog={
  supply:{name:'DC Bench Supply',width:2.28,accent:'#385e6e',port:'OUTPUT'},
  meter:{name:'Digital Multimeter',width:2.36,accent:'#bf8231',port:'COM / VΩ'},
  scope:{name:'Digital Oscilloscope',width:2.05,accent:'#526d7a',port:'CH 1'},
  ph:{name:'pH Meter',width:1.60,accent:'#416e70',port:'PROBE'},
  balance:{name:'Digital Balance',width:1.72,accent:'#788c90',port:'TARE'}
};
function contour(w,d,r,y){
 const points=[];
 for(const [cx,cz,start] of [[w/2-r,d/2-r,0],[-w/2+r,d/2-r,90],[-w/2+r,-d/2+r,180],[w/2-r,-d/2+r,270]])
  for(let k=0;k<=5;k++){const angle=(start+k*18)*Math.PI/180;points.push([cx+r*Math.cos(angle),y,cz+r*Math.sin(angle)]);}
 return points;
}
function shell(o,x,z,w,d,layers){
 const loops=layers.map(([y,inset])=>contour(w-inset,d-inset,.10,y).map(([a,b,c])=>[a+x,b,c+z]));
 for(let k=1;k<loops.length;k++){
  const bottom=loops[k-1],top=loops[k];
  for(let i=0;i<top.length;i++){const j=(i+1)%top.length;o.face([bottom[i],top[i],top[j],bottom[j]],layers[k][2]);}
 }
 o.face(loops.at(-1).slice().reverse(),layers.at(-1)[2]);
}
export function benchUnit(o,id,x,z,value){
 o.assets.push({id,at:[x,0,z]});
 const front=id==='scope'||id==='supply';
 const screen=front?[x-.30,id==='scope'?.88:.60,z+.76]:[x,.54,z+.39];
 o.label(screen,value,{color:'#a9f2c6',size:12});
 return {dial:front?[x+.70,.68,z+.79]:[x+.30,.54,z-.24],screen};
}

export function beaker(o,x,z,r,h,fraction,color){
 o.assets.push({id:'beaker',at:[x,0,z]});
 if(fraction>0)o.rings(x,.096,z,r*.875,r*(.875+.06*fraction),(h-.13)*fraction,color,{alpha:.79,sides:48});

}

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
 const {width:w,accent,port,name}=catalog[id];
 const dark='#29393c',body='#d5dcd8';
 for(const dx of [-1,1])for(const dz of [-1,1])o.rings(x+dx*(w/2-.19),.012,z+dz*.44,.105,.12,.075,dark);
 shell(o,x,z,w,1.38,[[.08,.14],[.13,.02,dark],[.19,0,accent],[.44,0,body],[.485,.06,body],[.51,.15,'#e5e8df']]);
 for(let i=0;i<8;i++)o.box(x-w*.32+i*.072,.285,z+.69,.044,.15,.008,dark);
 if(id==='scope'){
  shell(o,x,z,2.29,1.08,[[.42,.04],[.50,0,accent],[1.32,0,body],[1.39,.10,body]]);
  o.box(x-.16,.92,z+.555,1.68,.82,.045,dark);
  o.box(x-.16,.92,z+.59,1.54,.70,.035,'#14343b');
  for(let i=0;i<9;i++)o.box(x-.89+i*.18,.92,z+.612,.007,.65,.006,'#446769');
  for(let i=0;i<5;i++)o.box(x-.16,.62+i*.145,z+.612,1.48,.006,.006,'#446769');
  o.label([x-.69,1.22,z+.63],value,{color:'#99ecd6',size:8});
  const dial=[x+.88,.94,z+.68];
  o.beam([dial[0],dial[1],z+.53],dial,.16,dark);
  o.box(dial[0],dial[1]+.07,dial[2]+.005,.018,.095,.012,'#efdfba');
  return {dial,screen:[x-.16,.92,z+.63]};
 }
 if(id==='balance'){
  o.rings(x,.51,z-.18,.51,.53,.055,'#93a4a6',{sides:48});
  o.rings(x,.565,z-.18,.53,.50,.025,'#cad1cf',{sides:48});
  o.box(x,.53,z+.49,w*.62,.036,.23,'#183335');
  o.label([x,.56,z+.49],value,{color:'#adf5c4',size:11});
  return {screen:[x,.56,z+.49],dial:[x+.64,.53,z+.48]};
 }
 const bx=x-w*.12,bz=z-.09;
 shell(o,bx,bz,w*.62,.68,[[.51,.09],[.55,0,dark],[.57,.045,'#405456']]);
 o.box(bx,.577,bz,w*.54,.016,.49,'#102728');
 o.label([bx,.60,bz],value,{color:'#a9f2c6',size:12});
 o.label([x,.32,z+.712],name.toUpperCase(),{color:'#263b40',size:7});
 const kx=x+w*.34;
 o.rings(kx,.51,z-.13,.19,.18,.07,'#677a7c',{sides:24});
 o.rings(kx,.58,z-.13,.145,.135,.105,dark,{sides:24});
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  o.rings(kx+.138*Math.cos(a),.586,z-.13+.138*Math.sin(a),.012,.012,.077,'#829193',{sides:5});
 }
 o.box(kx,.692,z-.196,.026,.01,.083,'#f4e9ce');
 o.label([kx,.532,z+.17],port,{color:'#223b40',size:6});
 const sockets=id==='meter'?[.43,.78]:id==='supply'?[.62,.24]:[];
 sockets.forEach((dx,i)=>{
  const pz=z+(id==='meter'?.44:.32);
  o.rings(x+dx,.51,pz,.092,.092,.045,i?'#293439':'#bf4b40',{sides:18});
  o.rings(x+dx,.556,pz,.047,.047,.009,'#1e282a',{sides:16});
 });
 return {dial:[kx,.67,z-.13],screen:[bx,.60,bz]};
}

export function beaker(o,x,z,r,h,fraction,color){
 const sides=36,wall='#bad9da';
 const surface=(y,lo,hi,height,alpha=.25)=>o.rings(x,y,z,lo,hi,height,wall,{alpha,sides,open:true});
 o.rings(x,.025,z,r*.88,r*.94,.063,wall,{alpha:.58,sides});
 surface(.088,r*.94,r,h-.07);
 surface(.10,r*.88,r*.945,h-.084,.13);
 surface(h+.018,r,r*1.023,.026,.65);
 surface(h+.044,r*1.023,r*.975,.02,.62);
 if(fraction>0){
  const height=(h-.13)*fraction;
  o.rings(x,.096,z,r*.875,r*(.875+.06*fraction),height,color,{alpha:.79,sides});
  o.rings(x,.096+height,z,r*(.875+.06*fraction),r*(.88+.06*fraction),.012,color,{alpha:.72,sides,open:true});
 }
 for(let i=1;i<=8;i++)o.box(x-r*.36,.096+(h-.13)*i/8,z+r*.91,r*(i%2?.23:.41),.014,.012,'#eaf4ed');
}

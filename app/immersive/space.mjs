import {renderThree} from './three-renderer.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const scale=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>scale(a,1/(Math.hypot(...a)||1));
const tau=2*Math.PI;
const light=unit([-4,7,5]);
const tile=['#c1d0cf','#cbd8d5'];
const cache=new Map();
function rgb(color){
  if(!cache.has(color))cache.set(color,[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)));
  return cache.get(color);
}
export function camera(width,height,{yaw=.38,pitch=.57,zoom=1,target=[0,.55,0],walk=null}={}){
  const radius=20/zoom;
  const eye=walk??add(target,[radius*Math.sin(yaw)*Math.cos(pitch),radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch)]);
  const forward=walk?unit([-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]):unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward),lens=width*.98;
  return {
    eye,axes:{eye,rightAxis:right,upAxis:up,forwardAxis:forward},project(p){
      const relative=sub(p,eye),depth=dot(forward,relative);
      return [width/2+dot(relative,right)*lens/depth,height*.49-dot(relative,up)*lens/depth,depth];
    },
    ground(x,y,level=0){
      const dir=add(add(forward,scale(right,(x-width/2)/lens)),scale(up,-(y-height*.49)/lens));
      return Math.abs(dir[1])<1e-6?null:add(eye,scale(dir,(level-eye[1])/dir[1]));
    }
  };
}
export function world(){
  const faces=[],features=[],labels=[],assets=[],wires=[];
  const face=(vertices,color,alpha=1)=>faces.push({vertices,color,alpha});
  function box(x,y,z,w,h,d,color,alpha=1){
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    for(const quad of [
      [[a,e,g],[b,e,g],[b,e,f],[a,e,f]],
      [[a,c,f],[b,c,f],[b,c,g],[a,c,g]],
      [[a,c,g],[b,c,g],[b,e,g],[a,e,g]],[[b,c,f],[a,c,f],[a,e,f],[b,e,f]],
      [[b,c,g],[b,c,f],[b,e,f],[b,e,g]],[[a,c,f],[a,c,g],[a,e,g],[a,e,f]]])face(quad,color,alpha);
  }
  function rings(x,y,z,r1,r2,h,color,{alpha=1,sides=14,open=false}={}){
    const circle=(radius,level)=>Array.from({length:sides},(_,i)=>[x+radius*Math.cos(tau*i/sides),level,z+radius*Math.sin(tau*i/sides)]);
    const base=circle(r1,y),rim=circle(r2,y+h);
    for(let i=0;i<sides;i++){const j=(i+1)%sides;face([base[i],rim[i],rim[j],base[j]],color,alpha);}
    if(!open)face(rim.slice().reverse(),color,alpha);
    else for(let i=0;i<sides;i++){
      const j=(i+1)%sides,inner=p=>[x+(p[0]-x)*.87,p[1],z+(p[2]-z)*.87];
      face([rim[i],inner(rim[i]),inner(rim[j]),rim[j]],color,Math.min(1,alpha+.33));
    }
  }
  function beam(a,b,r,color){
    const dir=unit(sub(b,a)),side=unit(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])),up=cross(dir,side);
    const points=(p,i)=>add(p,add(scale(side,Math.cos(i*tau/6)*r),scale(up,Math.sin(i*tau/6)*r)));
    for(let i=0;i<6;i++)face([points(a,i),points(a,i+1),points(b,i+1),points(b,i)],color);
  }
  const label=(at,text,{color='#e2eef3',size=11}={})=>labels.push({at,text,color,size});
  const feature=(id,at,radius,data={})=>features.push({id,at,radius,...data});
  return {wires,assets,faces,features,labels,box,rings,beam,face,label,feature};
}
export function room(out,track){
  if(track==='science')out.assets.push({id:'wet-room',location:'environments',at:[-5.4,-.36,-5.75]});
  // Architectural shell extends beyond the orbiting workbench.
  out.box(0,-2.4,-2,55,.22,38,'#b8c3bf');
  for(let x=-12;x<=12;x+=2){
    for(let z=-7;z<=9;z+=2)
      out.box(x,-2.278,z,1.977,.024,1.977,(x+z)%4===0?'#a6b3af':'#aab8b4');
  }
  out.box(0,3.2,-8,42,11,.25,'#d0dcd6');
  out.box(-13,3.2,-1,.22,11,16,'#cad7d2');
  out.box(13,3.2,-1,.22,11,19,'#d3dfdb');
  for(let i=0;i<6;i++){
    const x=-11+i*4.3;
    out.box(x,4.65,-7.79,4.19,3.2,.12,'#879da0');
    out.box(x,4.65,-7.67,3.99,2.98,.09,'#d6eef1');
    out.box(x,4.65,-7.58,.065,3,.08,'#b6c4bf');
    out.box(x,4.38,-7.58,4,.055,.08,'#b6c4bf');
  }
  out.box(0,-.39,.12,16.2,.68,8.1,'#294450');
  out.box(0,-.08,.12,16.35,.16,8.24,'#8d9f9f');
  out.box(0,-.53,4.16,16.4,.18,.10,'#6eacae');
  out.box(-5.65,-1.35,3.6,3.4,1.55,.66,'#142a35');
  out.box(5.65,-1.35,3.6,3.4,1.55,.66,'#142a35');
  for(const x of [-7,-5.8,-4.6,4.6,5.8,7])out.box(x,-1.13,3.95,.5,.072,.06,'#597480');
  if(track==='science'){
    out.box(0,2.2,-6.45,16.5,4.4,.19,'#b6cbc7');
    out.box(3.65,2.3,-6.32,4.1,.70,.05,'#24434a');
    out.label([3.65,2.3,-6.28],'IRAQ LAB / SAMPLE PREPARATION',{color:'#cdeede',size:13});
    return;
  }
  out.box(0,2.22,-4.26,16.5,4.45,.32,'#334f60');
  for(let i=0;i<8;i++)out.box(i*2-7,2.25,-4.06,1.98,3.8,.03,tile[i%2]);
  out.box(0,3.72,-3.89,14.8,.14,.1,'#f8f7dd');
  out.box(0,.45,-3.89,15,.13,.1,track==='science'?'#537f83':'#664f97');
  out.box(-5.2,2.15,-3.90,3.7,1.05,.16,'#102d3c');
  out.label([-5.2,2.28,-3.78],'IRAQ LAB / '+(track==='science'?'WET BENCH':'ELECTRONICS'),{color:'#a9efde',size:12});
  out.label([-5.2,1.91,-3.78],track==='science'?'GLASSWARE  ·  SAMPLE HANDLING':'POWER  ·  SIGNAL  ·  DIAGNOSTICS',{color:'#b8cbd6',size:8});
  for(const x of [3.7,5.45,7.2]){
    out.box(x,1.85,-3.91,1.37,2.59,.15,'#597684');
    out.box(x,1.88,-3.8,1.18,2.41,.08,'#233b4b');
    out.box(x-.25,1.86,-3.71,.07,.56,.12,'#8fa8b0');
  }
}
const surfaces=new WeakMap();
function surfaceFor(canvas,ctx){
  const {width:w,height:h}=canvas;
  let surface=surfaces.get(canvas);
  if(!surface||surface.w!==w||surface.h!==h){
    const image=ctx.createImageData(w,h),sky=new Uint8ClampedArray(image.data.length);
    for(let y=0;y<h;y++){
      const f=y/(h-1),stops=f<.56?[[8,23,36],[21,55,71],f/.56]:[[21,55,71],[7,16,25],(f-.56)/.44];
      const color=stops[0].map((v,i)=>Math.round(v+(stops[1][i]-v)*stops[2]));
      for(let x=0;x<w;x++){
        const i=(y*w+x)*4;
        sky[i]=color[0];sky[i+1]=color[1];sky[i+2]=color[2];sky[i+3]=255;
      }
    }
    surface={w,h,image,sky,depth:new Float32Array(w*h)};
    surfaces.set(canvas,surface);
  }
  surface.image.data.set(surface.sky);
  surface.depth.fill(0);
  return surface;
}
function raster({image,depth,w,h},a,b,c,color,alpha){
  const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  if(Math.abs(area)<.001)return;
  const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
  const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),bottom=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  const izA=1/a[2],izB=1/b[2],izC=1/c[2];
  const abx=(b[1]-c[1])/area,acx=(c[1]-a[1])/area;
  const aby=(c[0]-b[0])/area,acy=(a[0]-c[0])/area;
  const pixels=image.data,blend=alpha<1;
  const red=color[0],green=color[1],blue=color[2],keep=1-alpha;
  for(let y=t;y<=bottom;y++){
    let u=abx*(l+.5-c[0])+aby*(y+.5-c[1]);
    let v=acx*(l+.5-c[0])+acy*(y+.5-c[1]);
    let idx=y*w+l;
    for(let x=l;x<=r;x++,u+=abx,v+=acx,idx++){
      if(u<-.0001||v<-.0001||u+v>1.0001)continue;
      const z=u*izA+v*izB+(1-u-v)*izC;
      if(z<depth[idx]-1e-7)continue;
      const dest=4*idx;
      if(blend){
        pixels[dest]=pixels[dest]*keep+red*alpha;
        pixels[dest+1]=pixels[dest+1]*keep+green*alpha;
        pixels[dest+2]=pixels[dest+2]*keep+blue*alpha;
      }else{
        depth[idx]=z;
        pixels[dest]=red;pixels[dest+1]=green;pixels[dest+2]=blue;
      }
    }
  }
}
export function drawSpace(canvas,out,options,selected=null,hot=null,focus=[]){
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)return [];
  const {width:w,height:h}=canvas;
  const view=camera(w,h,options);
  if(!renderThree(canvas,ctx,out,view,options.lamp,options.moving)){
  const surface=surfaceFor(canvas,ctx);
  const translucent=[];
  const paint=({points,fill,alpha})=>{
    for(let i=1;i+1<points.length;i++)raster(surface,points[0],points[i],points[i+1],fill,alpha);
  };
  for(const {vertices,color,alpha} of out.faces){
    const normal=unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
    if(alpha===1&&dot(normal,sub(view.eye,vertices[0]))<=0)continue;
    const points=vertices.map(p=>view.project(p));
    if(points.some(p=>p[2]<=1))continue;
    const depth=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    const brightness=Math.max(.31,.65+.43*dot(normal,light));
    const entry={points,depth,alpha,fill:rgb(color).map(v=>Math.min(255,Math.round(v*brightness)))};
    if(alpha<1)translucent.push(entry);
    else paint(entry);
  }
  translucent.sort((a,b)=>b.depth-a.depth).forEach(paint);
  ctx.putImageData(surface.image,0,0);
  }
  const hits=out.features.map(info=>{
    const [x,y,depth]=view.project(info.at);
    return {...info,x,y,depth,r:Math.max(info.minRadius??12,info.radius*w*.98/depth)};
  });
  for(const point of hits.filter(x=>x.id===selected||x.id===hot||focus.includes(x.id))){
    ctx.beginPath();ctx.ellipse(point.x,point.y,point.r,point.r*.62,0,0,tau);
    ctx.setLineDash([5,4]);ctx.lineWidth=2;ctx.strokeStyle=point.id===selected?'#ffc775':focus.includes(point.id)?'#ffcf84':'#99f7df';ctx.stroke();ctx.setLineDash([]);
  }
  for(const tag of out.labels){
    const [x,y,depth]=view.project(tag.at);
    if(depth<1)continue;
    ctx.font='600 '+Math.max(8,tag.size*w/930)+'px ui-monospace,monospace';
    ctx.direction='ltr';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=tag.color;ctx.fillText(tag.text,x,y);
  }
  return hits;
}
export function wire(out,a,b,color,raised=.7){
  out.wires.push({a,b,color,raised});
  const points=Array.from({length:11},(_,i)=>{
    const t=i/10;
    return a.map((v,j)=>v*(1-t)+b[j]*t+(j===1?raised*Math.sin(t*Math.PI):0));
  });
  const start=out.faces.length;
  for(let i=1;i<points.length;i++)out.beam(points[i-1],points[i],.035,color);
  for(const face of out.faces.slice(start))face.wire=true;
}

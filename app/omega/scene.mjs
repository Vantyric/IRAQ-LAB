import {orbitState,project3d,projectile,lensState} from './mechanics.mjs';

export function drawScene(canvas,id,time,p,value,camera={}){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const {width:w,height:h}=canvas;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#081a20';ctx.fillRect(0,0,w,h);
  const mint='#76e5c9',gold='#ecc67c',line='#466e72',ink='#e9f2f4';
  const stroke=(path,color=line,width=1)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
    path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  };
  const dot=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();};
  const text=(label,x,y,color=ink)=>{ctx.fillStyle=color;ctx.font='13px monospace';ctx.fillText(label,x,y);};
  if(id==='orbit'){
    const opt={...camera,scale:(camera.scale??1)/p.axis,centerX:w/2,centerY:h/2};
    const project=(x,y,z)=>project3d([x,y,z],opt);
    const side=p.axis*1.6;
    for(let i=-4;i<=4;i++){
      const n=side*i/4;
      stroke([project(n,-side,0),project(n,side,0)],'#1b3b45');
      stroke([project(-side,n,0),project(side,n,0)],'#1b3b45');
    }
    const orbit=Array.from({length:129},(_,i)=>{
      const o=orbitState(value.period*i/128,p);return project(o.x,o.y,o.z);
    });
    stroke(orbit,mint,2.5);
    const origin=project(0,0,0),point=project(value.x,value.y,value.z);
    stroke([origin,point],gold,1.2);dot(...origin.slice(0,2),13,gold);
    dot(...point.slice(0,2),Math.max(4,42/point[2]),mint);
    text('SUN',origin[0]+17,origin[1]-9,gold);text('r',point[0]+10,point[1]-9,mint);
    return;
  }
  if(id==='lens'){
    const lens=260,scale=4.7,object=lens-p.object*scale,screen=lens+p.screen*scale;
    const y=h/2,tip=y-54,focus=lens+value.image*scale;
    stroke([[32,y],[w-24,y]],line);
    stroke([[lens,y-105],[lens,y+105]],mint,4);
    stroke([[object,y],[object,tip]],gold,4);
    stroke([[object,tip],[lens,tip],[focus,y-54*value.magnification]],gold,2);
    stroke([[object,tip],[lens,y],[focus,y-54*value.magnification]],mint,2);
    stroke([[screen,y-95],[screen,y+112]],ink,3);text('SCREEN',screen-20,y-110);
    dot(focus,y-54*value.magnification,5,mint);
    return;
  }
  for(let i=1;i<8;i++)stroke([[w*i/8,24],[w*i/8,h-30]],'#183940');
  if(id==='projectile'){
    const end=projectile(10,p),peak=projectile(end.flight/2,p);
    const scale=Math.min((w-92)/Math.max(1,end.x),(h-65)/Math.max(1,peak.y));
    const coords=({x,y})=>[45+x*scale,h-36-y*scale];
    stroke([[26,h-36],[w-26,h-36]],line,2);
    stroke(Array.from({length:81},(_,i)=>coords(projectile(end.flight*i/80,p))),'#3b7a7a',2);
    dot(...coords(value),10,gold);
    stroke([coords({x:value.x,y:0}),coords(value)],mint,1);return;
  }
  if(id==='pendulum'){
    const size=85+p.length*34,pivot=[w/2,40];
    const [x,y]=[pivot[0]+size*Math.sin(value.angle),pivot[1]+size*Math.cos(value.angle)];
    stroke([[pivot[0],pivot[1]],[pivot[0],h-35]],line);
    stroke([pivot,[x,y]],mint,3);dot(...pivot,6,ink);dot(x,y,17,gold);
    text('GATE',pivot[0]+12,pivot[1]+size+19);return;
  }
  const rail=h/2,x=w/2+value.x*360;
  stroke([[74,rail+28],[w-58,rail+28]],line,2);
  stroke([[84,rail],...Array.from({length:25},(_,i)=>[88+(x-117)*i/24,rail+(i===24?0:(i%2?15:-15))]),[x,rail]],mint,2.5);
  ctx.fillStyle=gold;ctx.fillRect(x-16,rail-20,47,47);
  stroke([[w/2,rail+32],[w/2,rail+53]],line,2);text('x = 0',w/2-23,rail+72);
}

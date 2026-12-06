// Screens use local model coordinates, so their pixels follow the instrument.
import {Box3, CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3} from 'three';

export function mountDisplay(root, axis){
  const glass=root.getObjectByName('Display');
  if(!glass)return null;
  const bounds=new Box3().setFromObject(glass);
  const size=bounds.getSize(new Vector3()), center=bounds.getCenter(new Vector3());
  const front=axis==='front';
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=front?256:128;
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  const plane=new Mesh(new PlaneGeometry(size.x*.94,(front?size.y:size.z)*.91),
    new MeshBasicMaterial({map:texture,toneMapped:false}));
  plane.position.copy(center);
  if(front)plane.position.z=bounds.max.z+.002;
  else{
    plane.rotation.x=-Math.PI/2;
    plane.position.y=bounds.max.y+.002;
  }
  root.add(plane);
  return {canvas,texture};
}

export function updateDisplay(display,reading){
  const signature=JSON.stringify(reading);
  if(!display||display.signature===signature)return;
  display.signature=signature;
  const {canvas,texture}=display,ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas;
  ctx.fillStyle='#081519';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#9ef8be';
  if(reading?.trace||reading?.traceB){
    const {trace,traceB,time,gain,trigger,offset}=reading;
    ctx.strokeStyle='#23464a';ctx.lineWidth=1;ctx.beginPath();
    for(let x=0;x<=w;x+=w/10){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=0;y<=h;y+=h/8){ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();
    ctx.save();ctx.beginPath();ctx.rect(0,22,w,h-44);ctx.clip();
    const primary=trace??traceB;
    const crossing=trigger==='auto'?null:primary.find((p,i)=>i>0&&(trigger==='rising'?
      primary[i-1].y<0&&p.y>=0:primary[i-1].y>0&&p.y<=0));
    const start=crossing?.x??primary[0].x;
    function draw(points,color){
      if(!points)return;
      ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();
      for(const [i,p] of points.entries()){
        const x=(p.x-start)/time*w,y=h*(.55+(offset??0))-p.y/gain*h*.43;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    draw(trace,'#7df8cc');draw(traceB,'#fed887');ctx.restore();
    ctx.font='22px monospace';ctx.fillText(reading.text,12,20);
    ctx.fillStyle='#6c9f9a';ctx.fillText(`${time*1000} ms  ·  ±${gain} V`,12,h-8);
  }else{
    ctx.font=`bold ${h*.43}px monospace`;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(reading?.text??'—',w*.5,h*.44,w*.91);
    ctx.fillStyle='#70a49a';ctx.font=`${h*.16}px monospace`;
    ctx.fillText(reading?.line??'',w*.5,h*.80,w*.92);
  }
  texture.needsUpdate=true;
}

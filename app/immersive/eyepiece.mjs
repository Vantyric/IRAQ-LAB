// Coordinates are micrometres on a synthetic slide.
import {optics} from './bench-instruments.mjs';
const size=420;
function drawSample(ctx,sample){
  if(sample==='grid'){
    ctx.lineWidth=2;ctx.strokeStyle='#355d68';ctx.beginPath();
    for(let i=-2600;i<=2600;i+=100){
      ctx.moveTo(i,-2600);ctx.lineTo(i,2600);ctx.moveTo(-2600,i);ctx.lineTo(2600,i);
    }
    ctx.stroke();return;
  }
  if(sample==='fibres'){
    for(let i=0;i<190;i++){
      const x=2600*Math.sin(i*8.8),y=2600*Math.cos(i*13.25);
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+53,y-115,x-34,y+97,x+139,y+149);
      ctx.lineWidth=4+i%6;ctx.strokeStyle=i%2?'#98745b':'#97668b';ctx.stroke();
    }
    return;
  }
  for(let row=-65;row<=65;row++){
    for(let col=-36;col<=36;col++){
      const width=74+10*Math.sin(row+col),x=col*74+(row%2)*20,y=row*40;
      ctx.beginPath();ctx.roundRect(x,y,width,41,7);
      ctx.lineWidth=2;ctx.strokeStyle='#527e54';ctx.stroke();
      ctx.fillStyle='rgba(120,156,87,.14)';ctx.fill();
      ctx.beginPath();ctx.ellipse(x+width*.37,y+19,3.7,4.8,-.2,0,2*Math.PI);
      ctx.fillStyle='#6a5678';ctx.fill();
    }
  }
}
export function paintEyepiece(canvas,state){
  const ctx=canvas.getContext('2d');
  const settings=optics(state),scale=size/settings.field;
  ctx.resetTransform();ctx.clearRect(0,0,size,size);
  ctx.fillStyle='#0b181d';ctx.fillRect(0,0,size,size);
  ctx.save();ctx.beginPath();ctx.arc(size/2,size/2,size/2-8,0,2*Math.PI);ctx.clip();
  const beam=Math.round(48+190*state.light);
  ctx.fillStyle=state.sample?`rgb(${beam} ${beam} ${Math.max(0,beam-15)})`:'#142329';
  ctx.fillRect(0,0,size,size);
  if(state.sample){
    ctx.filter=`blur(${Math.min(18,settings.blur*scale)}px)`;
    ctx.translate(size/2-state.x*scale,size/2-state.y*scale);ctx.scale(scale,scale);
    drawSample(ctx,state.sample);
  }
  ctx.restore();
  ctx.fillStyle='#f3f4dd';ctx.font='13px monospace';
  const distance=settings.field>=1000?200:50;
  ctx.fillRect(41,366,distance*scale,3);ctx.fillText(distance+' µm',41,357);
  ctx.fillText(settings.magnification+'×',size-85,357);
}

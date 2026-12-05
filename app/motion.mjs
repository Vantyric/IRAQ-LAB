import {button,el,formField,lang} from './ui.mjs';
import {run} from './engine.mjs';

export function createMotion(model,values,reduce) {
  const canvas=el('canvas',{class:'motion',width:800,height:290,role:'img',
    'aria-label':lang('رسم النموذج باستخدام المدخلات الحالية','Model diagram driven by current inputs')});
  const ctx=canvas.getContext('2d');
  const camera=el('input',{type:'range',min:0,max:80,value:40});
  const zoom=el('input',{type:'range',min:70,max:130,value:100});
  const orbital=['orbit','satellite'].includes(model.motion);
  let time=0,last=0,frame=0,speed=1;
  function draw() {
    const w=800,h=290;
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle='#18383d';ctx.lineWidth=1;
    for(let x=20;x<w;x+=32) stroke([[x,0],[x,h]]);
    for(let y=10;y<h;y+=32) stroke([[0,y],[w,y]]);
    const v=values();
    if(model.motion==='projectile') {
      const angle=v.a*Math.PI/180;
      const flight=2*v.v*Math.sin(angle)/9.80665;
      const height=(v.v*Math.sin(angle))**2/19.6133;
      const span=Math.max(1,run(model,v));
      const scale=Math.min(690/span,195/Math.max(1,height));
      const position=t=>[55+scale*v.v*Math.cos(angle)*t,245-scale*(v.v*Math.sin(angle)*t-4.903325*t*t)];
      stroke([[35,246],[770,246]],'#5c7d81');
      stroke(Array.from({length:45},(_,i)=>position(flight*i/44)),'#408779',3);
      point(...position(flight?time%flight:0),8,'#78e8c9');
    } else if(model.motion==='pendulum') {
      const len=60+145*Math.sqrt(v.l/30);
      const angle=v.a*Math.PI/180*Math.cos(2*Math.PI*time/run(model,v));
      const x=400+len*Math.sin(angle),y=42+len*Math.cos(angle);
      stroke([[360,40],[440,40]],'#6b9497',4);
      stroke([[400,43],[x,y]],'#72e3c6',3);point(x,y,14,'#edc780');
    } else if(model.motion==='arm') {
      const scale=185/Math.max(.8,v.l+v.b);
      const x=340+scale*v.l,y=185;
      stroke([[340,185],[x,y],[x+scale*v.b*Math.cos(v.a*Math.PI/180),y-scale*v.b*Math.sin(v.a*Math.PI/180)]],'#72e3c6',8);
      point(340,185,12,'#edc780');point(x,y,10,'#edc780');
    } else if(orbital) {
      const radius=(model.motion==='orbit'?115+120*v.a/40:104+130*v.h/36000)*Number(zoom.value)/100;
      const tilt=Number(camera.value)*Math.PI/180;
      const orbitPoint=a=>[400+radius*Math.cos(a),144+radius*Math.sin(a)*Math.cos(tilt)*.58];
      stroke(Array.from({length:101},(_,i)=>orbitPoint(i*Math.PI/50)),'#478b83',2);
      point(400,144,23,model.motion==='orbit'?'#edc780':'#4aabc6');
      const period=run(model,v)/model.reference*6;
      point(...orbitPoint(2*Math.PI*time/Math.max(.25,period)),9,'#83e9cc');
    } else {
      const isLogic=model.motion==='logic';
      const result=run(model,v);
      ctx.fillStyle='#c1e3df';ctx.font='21px ui-monospace';
      if(isLogic) {
        stroke([[125,95],[300,95],[300,210],[125,210]],'#69cbbb',3);
        stroke([[300,152],[660,152]],'#69cbbb',3);
        ctx.fillText('A = '+v.a,123,82);ctx.fillText('B = '+v.b,123,240);
        ctx.fillText(['AND','OR','XOR','NAND'][v.sel],321,127);
        ctx.fillText('Q = '+result,618,132);
        point(660,152,12,result?'#75e9c8':'#688785');
      } else {
        stroke([[127,145],[127,66],[665,66],[665,218],[127,218],[127,163]],'#72e3c6',3);
        ctx.clearRect(322,50,150,33);
        stroke([[322,66],[337,55],[350,76],[365,54],[380,76],[395,54],[410,76],[425,54],[440,76],[455,66],[475,66]],'#edc780',3);
        stroke([[105,143],[149,143]],'#edc780',3);stroke([[115,164],[139,164]],'#edc780',3);
        ctx.fillText(v.v+' V',36,155);ctx.fillText(v.r+' Ω',333,111);
        if (result>0) point(150+((time*155*result)%485),218,5,'#f5da9b');
      }
    }
  }
  function stroke(points,color='#18383d',width=1) {
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.stroke();
  }
  function point(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function tick(now) {
    if(!canvas.isConnected){frame=0;return;}
    if(last) time+=Math.min((now-last)/1000,.08)*speed;
    last=now;draw();frame=requestAnimationFrame(tick);
  }
  const play=button(lang('تشغيل','Play'),()=>{
    if(frame) {cancelAnimationFrame(frame);frame=0;play.textContent=lang('استئناف','Resume');return;}
    if(reduce()) {time+=.4;draw();return;}
    last=0;frame=requestAnimationFrame(tick);play.textContent=lang('إيقاف مؤقت','Pause');
  });
  const rate=el('select',{'aria-label':lang('سرعة العرض','Playback speed'),on:{change:event=>{speed=Number(event.target.value);}}},
    [.25,.5,1,2].map(value=>el('option',{value,selected:value===1},value+'×')));
  camera.addEventListener('input',draw);zoom.addEventListener('input',draw);
  draw();
  const animatable=model.motion!=='logic'&&model.motion!=='arm';
  return {draw,node:el('div',{class:'stack'},canvas,
    orbital&&el('div',{class:'form-grid'},formField(lang('ميل الكاميرا','Camera tilt'),camera),formField(lang('التقريب','Zoom'),zoom)),
    animatable&&el('div',{class:'facets'},play,button(lang('البدء من جديد','Restart'),()=>{
      if(frame){cancelAnimationFrame(frame);frame=0;}
      time=0;last=0;play.textContent=lang('تشغيل','Play');draw();
    }),rate))};
}

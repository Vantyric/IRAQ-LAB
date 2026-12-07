import {walkRoom} from './walkway.mjs';
import {pickThree} from './three-renderer.mjs';
import {camera,drawSpace} from './space.mjs';
import {el,button,lang,notify,download} from '../ui.mjs';

export function createStage({id,title,scene,onClick,onDrop,canDrag,targetFor,reduced,onAdjust,onDelete,describe,onRotate,initialView={},inspectAt}){
  const home={yaw:.28,pitch:.59,zoom:1,target:[0,.48,0],...initialView};
  const options={...home};
  let pending=false,points=[],drag=null,hot=null,position=null,frame=0,measurements=[],showFlat=false,pan=false,cached=null,hand=null,handEnabled=false;
  const walkingKeys=new Set();
  let walkFrame=0,walkTime=0;
  const canvas=el('canvas',{class:'im-canvas',width:1140,height:590,role:'img','aria-label':title,
    'data-testid':id+'-scene'});
  const viewport=el('div',{class:'im-viewport'},canvas);
  const hint=el('span',{class:'im-gesture',role:'status'});
  const initialHint=lang('اضغط أداة أو اسحبها. حرّك الكاميرا مع Shift.','Click or drag a tool. Hold Shift to orbit.');
  hint.textContent=initialHint;
  const stats=el('span',{class:'im-stage-pill',dir:'ltr'});
  const context=canvas.getContext('2d',{alpha:false});
  let low=false,focus=[];

  function coords(event){
    const r=canvas.getBoundingClientRect();
    return [(event.clientX-r.left)*canvas.width/r.width,(event.clientY-r.top)*canvas.height/r.height];
  }
  function pick(x,y,test=()=>true){
    const hit=!showFlat&&pickThree(canvas,x,y,test);
    if(hit)return points.find(p=>p.id===hit.id);
    return points.filter(item=>test(item)&&Math.hypot(x-item.x,y-item.y)<=item.r)
      .sort((a,b)=>Math.hypot(x-a.x,y-a.y)/a.r-Math.hypot(x-b.x,y-b.y)/b.r||a.depth-b.depth)[0];
  }
  function flat(out){
    context.fillStyle='#102735';context.fillRect(0,0,canvas.width,canvas.height);
    const factorX=canvas.width*.055,factorY=canvas.height*.104;
    return out.features.map(info=>{
      const x=canvas.width*.5+info.at[0]*factorX,y=canvas.height*.49+info.at[2]*factorY;
      const r=info.kind==='hole'?7:(info.radius*33+9);
      context.beginPath();context.arc(x,y,r,0,2*Math.PI);
      context.fillStyle=hot===info.id?'#ffd084':'#578897';context.fill();context.lineWidth=2;context.strokeStyle='#9dcdc8';context.stroke();
      if(info.kind!=='hole'){context.fillStyle='#eafaf4';context.font='13px sans-serif';context.textAlign='center';context.fillText(info.id,x,y+r+14);}
      return {...info,x,y,r,depth:1};
    });
  }
  function paint(){
    pending=false;
    if(!canvas.isConnected&&frame)return;
    const start=performance.now();
    if(!context){canvas.hidden=true;hint.textContent=lang('استخدم أزرار الأدوات والمواقع أدناه.','Use the tools and locations below.');return;}
    const out=cached??=scene({hot,hand,drag:drag?.active&&drag.id!=='pan'&&!drag.adjust?{id:drag.id,at:drag.at,delta:drag.delta}:null});
    points=showFlat?flat(out):drawSpace(canvas,out,{...options,moving:drag?.active&&drag.id==='pan'},position,hot,focus);
    measurements.push(performance.now()-start);
    if(measurements.length>90)measurements.shift();
    frame++;
    canvas.dataset.frames=String(frame);
    stats.textContent=(showFlat?'2D':low?'3D LITE':'3D')+' · '+Math.round(measurements.reduce((a,b)=>a+b,0)/measurements.length)+' ms';
  }
  function render(rebuild=false){
    if(rebuild===true)cached=null;
    if(!pending){pending=true;requestAnimationFrame(paint);}
  }
  canvas.addEventListener('assetready',()=>render());
  function reset(){
    Object.assign(options,home,{walk:null});position=null;hot=null;pan=false;shift.setAttribute('aria-pressed','false');render(true);
  }
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const land=(x,y)=>{
    if(showFlat)return [(x-canvas.width/2)/(canvas.width*.055),(y-canvas.height*.49)/(canvas.height*.104)];
    const p=camera(canvas.width,canvas.height,options).ground(x,y,.16);
    return p?[clamp(p[0],-7.6,7.6),clamp(p[2],-3.7,3.8)]:[0,0];
  };
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0&&event.button!==1)return;
    const [x,y]=coords(event),item=pick(x,y);
    const id=pan||event.shiftKey||event.button===1?'pan':item?.id;
    canvas.focus({preventScroll:true});
    if(handEnabled&&item&&id!=='pan'){hand={at:item.at,grip:.72};render(true);}
    drag={id,origin:[x,y],previous:[x,y],active:false,item,adjust:item?.kind==='dial'&&id!=='pan'};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    const [x,y]=coords(event);
    if(drag&&Math.hypot(x-drag.origin[0],y-drag.origin[1])>5&&(drag.id==='pan'||drag.adjust||canDrag(drag.id))){
      drag.active=true;
      if(drag.id==='pan'){
        const yaw=options.yaw+(x-drag.previous[0])/480;
        options.yaw=options.walk?yaw%(Math.PI*2):clamp(yaw,-1,1);
        options.pitch=clamp(options.pitch+(y-drag.previous[1])/480,options.walk?-.5:.28,1.28);
      }else if(drag.adjust){
        const delta=Math.trunc(((x-drag.origin[0])-(y-drag.origin[1]))/24);
        if(delta!==(drag.delta??0)){onAdjust?.(drag.id,delta-(drag.delta??0));drag.delta=delta;}
      }else{
        drag.at=land(x,y);drag.delta=(drag.origin[1]-y)/100;
        if(hand)hand={at:[drag.at[0],.55,drag.at[1]],grip:1};
      }
      drag.previous=[x,y];
    }
    if(drag?.active&&drag.id==='pan'){render();return;}
    const item=pick(x,y,hit=>hit.id!==drag?.id&&(!drag?.active||targetFor(drag.id,hit.id)));
    if(drag?.active||hot!==(item?.id??null)){
      const recolor=id==='circuit'&&(item?.kind==='hole'||hot&&points.some(p=>p.id===hot&&p.kind==='hole'));
      hot=item?.id??null;hint.textContent=describe?.(drag?.id??hot)??initialHint;
      render(Boolean(recolor||drag?.active&&!drag.adjust));
    }
  });
  canvas.addEventListener('pointerup',event=>{
    if(!drag)return;
    const [x,y]=coords(event),current=drag;
    drag=null;hand=null;
    if(current.active&&!current.adjust&&current.id!=='pan'){
      const direct=pick(x,y-floatOffset(current.id),item=>item.id!==current.id&&targetFor(current.id,item.id))||
        pick(x,y,item=>item.id!==current.id&&targetFor(current.id,item.id));
      onDrop(current.id,direct?.id,land(x,y),current.delta);
    }else if(!current.active&&current.id!=='pan'){
      const item=pick(x,y)??current.item;
      if(item)onClick(item.id,item);
    }
    render(current.id!=='pan');
  });
  function floatOffset(id){return id==='pipette'?8:0;}
  canvas.addEventListener('dragover',event=>{
    if(event.dataTransfer.types.includes('application/x-iraq-component'))event.preventDefault();
  });
  canvas.addEventListener('drop',event=>{
    const item=event.dataTransfer.getData('application/x-iraq-component');
    if(!item)return;
    event.preventDefault();
    const [x,y]=coords(event);
    onDrop('palette:'+item,pick(x,y,hit=>hit.kind==='hole')?.id,land(x,y));
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;hand=null;render(true);});
  canvas.addEventListener('pointerleave',()=>{if(!drag){hot=null;hint.textContent=initialHint;render(true);}});
  const shift=button(lang('حرّك الكاميرا','Pan camera'),()=>{
    pan=!pan;shift.setAttribute('aria-pressed',String(pan));
    canvas.classList.toggle('im-panning',pan);
    hint.textContent=pan?lang('اسحب لتدوير المنظر.','Drag to orbit the camera.'):
      lang('اختَر أداة أو اسحبها على الطاولة.','Select a tool or drag it across the bench.');
  },'im-btn',{'aria-pressed':'false'});
  const quality=el('select',{class:'im-btn','aria-label':lang('جودة العرض','Render quality')},
    ...['Low','Medium','High','Ultra'].map((name,i)=>el('option',{value:String(i)},name)));
  quality.value='2';canvas.dataset.quality=quality.value;
  function resize(){
    const rect=viewport.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const factor=[.65,.85,1,1.5][Number(quality.value)];
    const w=Math.max(320,Math.round(rect.width*factor));
    const h=Math.max(200,Math.round(rect.height*factor));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;render();}
  }
  quality.addEventListener('change',()=>{low=quality.value==='0';canvas.dataset.quality=quality.value;measurements=[];resize();render();});
  new ResizeObserver(resize).observe(viewport);
  const flatButton=button('2D',()=>{
    showFlat=!showFlat;measurements=[];flatButton.setAttribute('aria-pressed',String(showFlat));render();
  },'im-btn',{'aria-label':lang('بدّل إلى مخطط 2D','Toggle 2D map'),'aria-pressed':'false'});
  canvas.tabIndex=0;
  const steps={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],
    KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]};
  function walkAt(now){
    walkFrame=0;
    if(!options.walk||!walkingKeys.size||!canvas.isConnected){walkTime=0;return;}
    const distance=Math.min(50,walkTime?now-walkTime:16)*.0028;
    walkTime=now;
    const [dx,dz]=[...walkingKeys].reduce(([x,z],key)=>[x+steps[key][0],z+steps[key][1]],[0,0]);
    const scale=distance/(Math.hypot(dx,dz)||1),c=Math.cos(options.yaw),s=Math.sin(options.yaw);
    options.walk=walkRoom(options.walk,(dx*c+dz*s)*scale,(-dx*s+dz*c)*scale,id!=='circuit');
    render();walkFrame=requestAnimationFrame(walkAt);
  }
  canvas.addEventListener('keydown',event=>{
    if(['Delete','Backspace'].includes(event.key)&&onDelete){event.preventDefault();onDelete();return;}
    if(event.code==='KeyR'&&onRotate){event.preventDefault();onRotate();return;}
    if(event.key==='Escape'){pan=false;shift.setAttribute('aria-pressed','false');return;}
    const code=steps[event.code]?event.code:event.key;
    if(!options.walk||!steps[code])return;
    event.preventDefault();walkingKeys.add(code);
    if(!walkFrame)walkFrame=requestAnimationFrame(walkAt);
  });
  canvas.addEventListener('keyup',event=>walkingKeys.delete(steps[event.code]?event.code:event.key));
  canvas.addEventListener('blur',()=>walkingKeys.clear());
  const handButton=id==='science'?button(lang('اليد الافتراضية','Virtual hand'),()=>{
    handEnabled=!handEnabled;hand=null;handButton.setAttribute('aria-pressed',String(handEnabled));render(true);
  },'im-btn',{'aria-pressed':'false'}):null;
  canvas.addEventListener('wheel',event=>{
    if(options.walk)return;event.preventDefault();options.zoom=clamp(options.zoom-event.deltaY*.001,.65,3.8);render();
  },{passive:false});
  const actions=el('div',{class:'im-camera'},
    shift,handButton,onRotate?button(lang('دوّر الأداة','Rotate tool'),onRotate,'im-btn'):null,button(lang('منظور الطالب','First person'),()=>{options.walk=[0,2.9,7.8];options.yaw=0;options.pitch=.28;pan=false;shift.setAttribute('aria-pressed','false');canvas.focus();hint.textContent=lang('تحرك بالأسهم واسحب للنظر','Walk with arrows and drag to look');render();},'im-btn'),button(lang('فحص قريب','Inspect'),()=>{options.walk=null;const point=points.find(p=>p.id===position)||points.find(p=>p.id===(id==='science'?'beaker':'A30'));if(point)options.target=point.at.slice();
    else if(inspectAt)options.target=inspectAt;options.zoom=id==='circuit'?3.0:2.2;render();},'im-btn'),button(lang('من الأعلى','Top view'),()=>{options.walk=null;options.yaw=0;options.pitch=1.29;render();},'im-btn'),
    button('＋',()=>{options.zoom=clamp(options.zoom+.13,.65,3);render();},'im-btn',{'aria-label':lang('قرّب','Zoom in')}),
    button('−',()=>{options.zoom=clamp(options.zoom-.13,.65,3);render();},'im-btn',{'aria-label':lang('بعّد','Zoom out')}),
    button(lang('أعد المنظر','Reset view'),reset,'im-btn'),quality,flatButton,
    canvas.requestFullscreen?button(lang('ملء الشاشة','Fullscreen'),()=>viewport.requestFullscreen().catch(()=>{}),'im-btn'):null);
  const section=el('section',{class:'im-stage'},el('div',{class:'im-scene-head'},el('span',{class:'im-live'},title),stats),
    viewport,el('div',{class:'im-scene-foot'},hint,actions));
  if(reduced)section.classList.add('im-reduced');
  render();
  return {section,render:()=>render(true),select:id=>{position=id;render(true);},highlight:ids=>{focus=ids;render();},
    message:text=>{hint.textContent=text;},
    snapshot:()=>canvas.toBlob(blob=>{
      if(!blob)return notify(lang('اللقطة غير متاحة.','Snapshot is unavailable.'));
      download('iraq-lab-'+id+'.png',blob,'image/png');
    }),datapoints:()=>measurements.slice()};
}

import {el,link,lang} from '../ui.mjs';
import {drawSpace} from './space.mjs';
import {names,asset} from '../assets/library.mjs';
export function gallery(){
 const canvas=el('canvas',{width:1000,height:490,class:'im-canvas','aria-label':'3D Asset Gallery'});
 const choice=el('select',{},Object.entries(names).map(([k,v])=>el('option',{value:k},v)));
 const output=el('p',{dir:'ltr'}),download=el('a',{class:'button',download:true},'GLB ↓');
 const slider=(name,min,max,value)=>el('label',{},name,el('input',{type:'range',min,max,step:'.01',value}));
 const framing={microscope:[1.46,2.75],centrifuge:[.55,4],'analytical-stand':[1.70,2.65],
  schottky:[0,8],photodiode:[0,8],nmos:[.13,8],npn:[.13,8]};
 const yaw=slider(lang('دوران','Orbit'),-3.14,3.14,.22),zoom=slider(lang('تقريب','Zoom'),2.3,12,5.3);
 const light=slider(lang('الإضاءة','Light angle'),-3.14,3.14,-1);
 const pitch=slider(lang('ارتفاع الكاميرا','Elevation'),.08,1.52,.54);
 const ports=el('input',{type:'checkbox',checked:true});
 const controls=el('div',{class:'im-tray-row'},choice,yaw,pitch,zoom,light,el('label',{},ports,lang('نقاط الفحص','Inspect points')),download);
 function render(){
  const id=choice.value,o=asset(id),v=control=>Number(control.lastChild.value),angle=v(light);
  drawSpace(canvas,o,{yaw:v(yaw),pitch:v(pitch),zoom:v(zoom),target:[id==='analytical-stand'?.80:0,framing[id]?.[0]??.37,0],lamp:[Math.sin(angle),.95,Math.cos(angle)]},null,null,ports.checked?o.features.map(f=>f.id):[]);
  download.href='./assets/models/'+id+'.glb';
  const stats=JSON.parse(canvas.dataset.renderInfo||'{}');
  const tris=(stats.assetTriangles??[]).reduce((a,b)=>a+b,0)+o.faces.reduce((n,f)=>n+f.vertices.length-2,0);
  output.textContent=names[id]+' · In Review · '+tris+' triangles';
  fetch(download.href,{method:'HEAD'}).then(r=>{if(choice.value===id&&r.ok)output.textContent=names[id]+' · In Review · '+tris+' triangles · '+Number(r.headers.get('content-length')).toLocaleString()+' B';}).catch(()=>{});
 }
 canvas.addEventListener('assetready',render);
 choice.addEventListener('input',()=>{zoom.lastChild.value=String(framing[choice.value]?.[1]??5.3);});
 controls.addEventListener('input',render);requestAnimationFrame(render);
 return el('div',{class:'wrap page'},link('#immersive',lang('المختبرات','Labs'),'back','arrow'),el('h1',{},'3D Asset Gallery'),controls,canvas,output);
}

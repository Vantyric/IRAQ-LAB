import {createRequire} from 'node:module';
import {camera} from '../app/immersive/space.mjs';
import {breadboardScene,scienceLocations} from '../app/immersive/models.mjs';
import {circuitStart} from '../app/immersive/breadboard.mjs';
import {mkdir} from 'node:fs/promises';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
const versions=[[process.env.IRAQ_LAB_BASELINE_LABEL||'V7',process.env.IRAQ_LAB_BASELINE||'http://127.0.0.1:4178'],
  [process.env.IRAQ_LAB_BUILD_LABEL||'V8',process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4180']];
const evidence=process.env.IRAQ_LAB_EVIDENCE;
if(evidence)await mkdir(evidence,{recursive:true});
function init(){
  const met={active:false,frames:[],gpu:[],pending:[],supported:false};window.v8Metrics=met;
  const native=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
    const gl=native.call(this,kind,...args);
    if(kind==='webgl2'&&gl){
      met.gl=gl;
      met.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      met.supported=!!met.timer;
    }
    return gl;
  };
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>raf(now=>{
    if(fn.name!=='paint'||!met.active)return fn(now);
    const gl=met.gl,timer=met.timer;
    let query;
    if(gl&&timer){
      while(met.pending.length&&gl.getQueryParameter(met.pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const next=met.pending.shift();
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT))met.gpu.push(gl.getQueryParameter(next,gl.QUERY_RESULT)/1e6);
        gl.deleteQuery(next);
      }
      if(met.pending.length<16){
        query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      }
    }
    const start=performance.now();
    try{fn(now);}finally{
      met.frames.push(performance.now()-start);
      if(query){gl.endQuery(timer.TIME_ELAPSED_EXT);met.pending.push(query);}
    }
  });
}
function percentiles(values){
  const ordered=values.slice().sort((a,b)=>a-b);
  if(!ordered.length)return null;
  return [ordered[Math.floor(ordered.length*.5)],ordered[Math.floor(ordered.length*.95)]].map(a=>Number(a.toFixed(2)));
}
async function measure(page,run){
  await page.evaluate(()=>{const m=window.v8Metrics;m.frames=[];m.gpu=[];m.active=true;});
  const start=performance.now();
  await run();
  const elapsed=performance.now()-start;
  const {frames,gpu,heap,stat,supported}=await page.evaluate(()=>{
    const m=window.v8Metrics;m.active=false;
    return {frames:m.frames,gpu:m.gpu,heap:Math.round(performance.memory.usedJSHeapSize/1048576),
      stat:JSON.parse(document.querySelector('.im-canvas').dataset.renderInfo),supported:m.supported};
  });
  return {ms:Math.round(elapsed),frames:frames.length,fps:Number((frames.length*1000/elapsed).toFixed(1)),
    cpuMedianP95:percentiles(frames),gpuMedianP95:percentiles(gpu),gpuSupported:supported,heapMiB:heap,
    calls:stat.drawCalls,triangles:stat.triangles};
}
async function orbit(page,canvas){
  const rect=await canvas.boundingBox(),x=rect.x+rect.width*.46,y=rect.y+rect.height*.44;
  await page.mouse.move(x,y);await page.keyboard.down('Shift');await page.mouse.down();
  const result=await measure(page,()=>canvas.evaluate(async (c,{x,y})=>{
    const start=performance.now();
    while(performance.now()-start<3200){
      await new Promise(requestAnimationFrame);
      const time=(performance.now()-start)/180;
      c.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:x+Math.sin(time)*170,
        clientY:y+Math.cos(time)*46,bubbles:true}));
    }
  },{x,y}));
  await page.mouse.up();await page.keyboard.up('Shift');
  return result;
}
async function screenPoint(canvas,at){
  const box=await canvas.boundingBox(),[w,h]=await canvas.evaluate(c=>[c.width,c.height]);
  const [x,y]=camera(w,h,{yaw:.28,pitch:.59,zoom:1,target:[0,.48,0]}).project(at);
  return [box.x+x*box.width/w,box.y+y*box.height/h];
}
async function operation(page,canvas,lab){
  if(lab==='circuit'){
    const at=breadboardScene(circuitStart(),{}).features.find(f=>f.id==='power').at;
    const xy=await screenPoint(canvas,at);
    return measure(page,async()=>{
      for(let n=0;n<24;n++){await page.mouse.click(...xy);await page.waitForTimeout(26);}
    });
  }
  const target=(id,y)=>[scienceLocations[id][0],y,scienceLocations[id][1]];
  await page.mouse.click(...await screenPoint(canvas,target('gloves',.11)));
  await page.getByRole('button',{name:'الوضع الحر',exact:true}).click();
  const points=await Promise.all([target('shelf',.77),target('bench',.82)].map(at=>screenPoint(canvas,at)));
  return measure(page,async()=>{
    for(let n=0;n<6;n++){
      await page.mouse.move(...points[n%2]);await page.mouse.down();
      const [x,y]=points[(n+1)%2];
      await page.mouse.move(x,y,{steps:14});await page.mouse.up();
      await page.waitForTimeout(26);
    }
  });
}
try{
  const session=await browser.newBrowserCDPSession();
  const {gpu}=await session.send('SystemInfo.getInfo');
  console.log('Renderer',gpu.auxAttributes.glRenderer);
  const repetitions=Math.max(1,Math.min(5,Number(process.env.IRAQ_LAB_BENCH_ROUNDS)||1));
  for(let round=0;round<repetitions;round++){
   const order=round%2?[...versions].reverse():versions;
   for(const [version,origin] of order){
    for(const lab of ['circuit','science']){
      const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
      await page.addInitScript(init);
      await page.goto(origin+'/#immersive/'+lab);
      const canvas=page.getByTestId(lab+'-scene');
      await canvas.waitFor();
      await page.waitForFunction(n=>JSON.parse(document.querySelector('.im-canvas')?.dataset.renderInfo||'{}').loaded>=n,lab==='circuit'?4:5);
      await page.waitForTimeout(450);
      if(evidence&&!round)await page.screenshot({path:evidence+'/'+version+'-'+lab+'-comparison.png'});
      console.log(version,lab,'orbit',JSON.stringify(await orbit(page,canvas)));
      await page.getByRole('button',{name:'أعد المنظر',exact:true}).click();await page.waitForTimeout(150);
      console.log(version,lab,'operation',JSON.stringify(await operation(page,canvas,lab)));
      await page.close();
    }
   }
  }
}finally{await browser.close();}

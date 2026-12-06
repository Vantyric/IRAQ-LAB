import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {circuitStart,applyCircuit} from '../app/immersive/breadboard.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
const baseline=process.env.IRAQ_LAB_BASELINE||'http://127.0.0.1:4176';
const current=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4177';
const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
let canvas;
async function enter(origin,lab){
  await page.goto(origin+'/#immersive/'+lab);
  canvas=page.getByTestId(lab+'-scene');
  await canvas.waitFor();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('.im-canvas')?.dataset.renderInfo||'{}').loaded>=3);
}
async function orbit(ms=2500){
  const box=await canvas.boundingBox(),x=box.x+box.width*.46,y=box.y+box.height*.44;
  await page.mouse.move(x,y);await page.keyboard.down('Shift');await page.mouse.down();
  const result=await canvas.evaluate(async (c,{x,y,ms})=>{
    const read=()=>JSON.parse(c.dataset.renderInfo);
    const start=performance.now();
    const initial=read().frames;
    const timings=[];
    let last=initial, now=start;
    while(now-start<ms){
      await new Promise(requestAnimationFrame);
      now=performance.now();
      const stats=read();
      if(stats.frames!==last){last=stats.frames;timings.push(stats.cpuMs);}
      const t=(now-start)/180;
      c.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:x+Math.sin(t)*170,clientY:y+Math.cos(t)*46,bubbles:true}));
    }
    const ordered=timings.sort((a,b)=>a-b);
    return {fps:Number((1000*(last-initial)/(now-start)).toFixed(1)),medianCpu:Number((ordered[Math.floor(ordered.length/2)]??0).toFixed(2)),
      p95Cpu:Number((ordered[Math.floor(ordered.length*.95)]??0).toFixed(2)),
      drawCalls:read().drawCalls,triangles:read().triangles,webglGeometries:read().geometries,
      heap:Math.round(performance.memory.usedJSHeapSize/1048576)};
  },{x,y,ms});
  await page.mouse.up();await page.keyboard.up('Shift');
  return result;
}
function seed(count){
  let state=circuitStart('rc',true);
  state.parts=state.parts.filter(p=>p.type!=='W');
  for(let i=0;i<count;i++){
    const col=10+i%50;
    const [a,b]=i<50?['A','B']:['F','G'];
    const placed=applyCircuit(state,{kind:'place',type:'W',a:a+col,b:b+col,value:1});
    assert.equal(placed.error,undefined);state=placed.state;
  }
  return state;
}
async function setupAction(){
  await page.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(window,'testWebGLContexts',{value:[]});
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      const gl=context.call(this,type,...args);
      if(type==='webgl2'&&gl&&!window.testWebGLContexts.includes(gl))window.testWebGLContexts.push(gl);
      return gl;
    };
    const seed=sessionStorage.getItem('performance-board');
    if(seed){
      const key='iraq-lab:v1',data=JSON.parse(localStorage.getItem(key)||'{}');
      if(data.immersive){data.immersive.circuit=JSON.parse(seed);localStorage.setItem(key,JSON.stringify(data));}
    }
  });
  await enter(current,'circuit');
  await page.locator('.im-hud [aria-expanded]').click();
  await page.getByRole('button',{name:'احفظ الجلسة'}).click();
}
try{
  if(!process.env.IRAQ_LAB_SOAK_SECONDS){
    for(const [version,url] of [['V6',baseline],['V7',current]]){
      for(const lab of ['circuit','science']){
        await enter(url,lab);await orbit(800);
        for(let n=1;n<=3;n++)console.log(version,lab,n,JSON.stringify(await orbit()));
      }
    }
  }
  await setupAction();
  for(const count of [10,25,50,100]){
    await page.evaluate(state=>sessionStorage.setItem('performance-board',JSON.stringify(state)),seed(count));
    await page.reload();await enter(current,'circuit');
    await page.locator('.im-hud [aria-expanded]').click();
    assert.equal(await page.locator('.im-installed .im-part').count(),count+2);
    await page.locator('.im-hud [aria-expanded]').click();
    console.log('extra jumpers',count,JSON.stringify(await orbit()));
  }
  const available=await page.evaluate(()=>{
    const ext=window.testWebGLContexts.at(-1)?.getExtension('WEBGL_lose_context');
    if(!ext)return false;
    ext.loseContext();setTimeout(()=>ext.restoreContext(),1000);return true;
  });
  if(available){
    await page.waitForFunction(()=>document.querySelector('.im-canvas').dataset.engine==='2D fallback');
    await page.waitForFunction(()=>document.querySelector('.im-canvas').dataset.engine==='Three.js r180');
    await page.locator('.im-hud [aria-expanded]').click();
    assert.equal(await page.locator('.im-installed .im-part').count(),102);
    console.log('WebGL context restored with circuit intact');
  }
  const span=Number(process.env.IRAQ_LAB_SOAK_SECONDS||0)*1000;
  if(span){
    const begin=Date.now();let laps=0;
    do{
      for(const lab of ['circuit','science']){
        await enter(current,lab);
        await page.locator('.im-camera select').selectOption(String(laps%4));
        const report=await orbit(4500);
        console.log('soak',lab,++laps,Math.round((Date.now()-begin)/1000),JSON.stringify(report));
      }
    }while(Date.now()-begin<span);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

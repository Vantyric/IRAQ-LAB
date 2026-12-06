import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const baseline=process.env.IRAQ_LAB_BASELINE||'http://127.0.0.1:4176';
const candidate=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4178';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
 const inject=()=>{
   const original=HTMLCanvasElement.prototype.getContext;
   const raf=window.requestAnimationFrame.bind(window);
   window.measurements={results:[],pending:[],enabled:false};
   HTMLCanvasElement.prototype.getContext=function(name,...args){
     const context=original.call(this,name,...args);
     if(name==='webgl2'&&context){
       const timer=context.getExtension('EXT_disjoint_timer_query_webgl2');
       if(timer){window.measurements.gl=context;window.measurements.timer=timer;}
     }
     return context;
   };
   window.requestAnimationFrame=callback=>raf(now=>{
     const metric=window.measurements;
     const {gl,timer,pending,enabled}=metric;
     if(!enabled||!timer||callback.name!=='paint')return callback(now);
     while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
       const q=pending.shift();
       if(!gl.getParameter(timer.GPU_DISJOINT_EXT))metric.results.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
       gl.deleteQuery(q);
     }
     if(pending.length>=16)return callback(now);
     const query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
     try{callback(now);}finally{gl.endQuery(timer.TIME_ELAPSED_EXT);pending.push(query);}
   });
 };
 try{
  for(const [version,url] of [['V6',baseline],['V7',candidate]]){
   for(const lab of ['circuit','science']){
    const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
    await page.addInitScript(inject);
    await page.goto(url+'/#immersive/'+lab);
    const canvas=page.getByTestId(lab+'-scene');
    await canvas.waitFor();
    await page.waitForFunction(n=>JSON.parse(document.querySelector('.im-canvas').dataset.renderInfo||'{}').loaded>=n,version==='V6'?(lab==='circuit'?3:4):(lab==='circuit'?4:5));
    const box=await canvas.boundingBox(),x=box.x+box.width*.46,y=box.y+box.height*.44;
    await page.mouse.move(x,y);await page.keyboard.down('Shift');await page.mouse.down();
    const report=await canvas.evaluate(async (c,{x,y})=>{
      const before=performance.now();
      while(performance.now()-before<3800){
        await new Promise(requestAnimationFrame);
        const ms=performance.now()-before,t=ms/180;
        window.measurements.enabled=ms>700;
        c.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,
          clientX:x+Math.sin(t)*170,clientY:y+Math.cos(t)*46,bubbles:true}));
      }
      if(!window.measurements.timer)throw new Error('No WebGL GPU timer extension');
      const a=window.measurements.results.sort((a,b)=>a-b);
      return {samples:a.length,median:a[Math.floor(a.length/2)],p95:a[Math.floor(a.length*.95)]};
    },{x,y});
    await page.mouse.up();await page.keyboard.up('Shift');
    console.log(version,lab,JSON.stringify(report));
    await page.close();
   }
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

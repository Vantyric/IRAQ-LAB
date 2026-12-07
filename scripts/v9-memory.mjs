import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
const origin=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4181';
const circuits=[['circuit',8],['science',5],['analysis',2],['optics',2],['spin',2]];
try{
  const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
  const runtimeErrors=[];
  page.on('pageerror',error=>runtimeErrors.push(error.message));
  await page.goto(origin+'/');
  await cdp.send('Performance.enable');
  const build=await page.evaluate(()=>fetch('./build.json').then(r=>r.json()));
  await page.evaluate(()=>{window.v9TestDocument=crypto.randomUUID();});
  const sameDocument=await page.evaluate(()=>window.v9TestDocument);
  const rows=[];
  for(let cycle=1;cycle<=30;cycle++){
    for(const [id,count] of circuits){
      await page.evaluate(id=>{location.hash='#immersive/'+id;},id);
      await page.getByTestId(id+'-scene').waitFor();
      await page.waitForFunction(({id,count})=>JSON.parse(document.querySelector('[data-testid="'+id+'-scene"]')?.dataset.renderInfo||'{}').loaded>=count,{id,count});
      await page.waitForTimeout(260);
    }
    if([2,10,20,30].includes(cycle)){
      await cdp.send('HeapProfiler.collectGarbage');
      const dom=await cdp.send('Memory.getDOMCounters');
      const metrics=await cdp.send('Performance.getMetrics');
      const jsBytes=metrics.metrics.find(p=>p.name==='JSHeapUsedSize').value;
      rows.push({cycle,...dom,jsBytes});
    }
  }
  assert.equal(await page.evaluate(()=>window.v9TestDocument),sameDocument);
  assert.deepEqual(runtimeErrors,[]);
  console.log(JSON.stringify({build,switches:150,singleDocument:true,rows,runtimeErrors},null,2));
}finally{await browser.close();}

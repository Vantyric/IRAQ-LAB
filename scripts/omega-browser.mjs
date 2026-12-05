import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {catalog} from '../app/catalog/index.mjs';

const require=createRequire(import.meta.url);
const engines=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const engine=process.env.IRAQ_LAB_BROWSER||'chromium';
const exe=process.env.IRAQ_LAB_BROWSER_PATH;
const axePath=process.env.IRAQ_LAB_AXE||require.resolve('axe-core/axe.min.js');
const axeSource=await readFile(axePath,'utf8');
const destination=process.env.IRAQ_LAB_QA_OUTPUT||'../omega-qa';
await mkdir(destination,{recursive:true});
const result={engine,userAgent:'',checks:[],a11y:[],errors:[],layout:[],legacyCatalog:0,newCatalog:0,performance:{}};
const servers=[];
let browser;
let stage='startup';
async function serve(root){
  const child=spawn(process.execPath,[join(root,'scripts','server.mjs')],{
    cwd:root,env:{...process.env,IRAQ_LAB_PORT:'0',IRAQ_LAB_SCHOOL:'0',IRAQ_LAB_LAN:'0',IRAQ_LAB_LOCAL_MODEL:''}
  });
  servers.push(child);
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Startup timeout')),8000);
    child.once('exit',code=>{clearTimeout(timeout);reject(new Error('Server exit '+code));});
    child.stdout.on('data',line=>{
      const match=String(line).match(/http:\/\/127\.0\.0\.1:\d+/);
      if(match){clearTimeout(timeout);resolve(match[0]);}
    });
  });
}
try{
  const origin=await serve(process.cwd());
  result.build=await (await fetch(origin+'/build.json')).json();
  browser=await engines[engine].launch({headless:true,executablePath:exe});
  const context=await browser.newContext({viewport:{width:1440,height:950},acceptDownloads:true});
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror',error=>result.errors.push({stage,message:error.message}));
  page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('404'))result.errors.push({stage,message:message.text()});});
  result.userAgent=await page.evaluate(()=>navigator.userAgent);
  const heading=async(path,title)=>{
    stage=path;
    await page.goto(origin+'/#'+path);
    await page.getByRole('heading',{name:title,level:1}).waitFor();
  };
  async function layout(path,width){
    await page.setViewportSize({width,height:900});
    const info=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,dir:document.dir}));
    result.layout.push({path,width,...info});
    if(info.overflow>1){
      const offending=await page.evaluate(()=>[...document.querySelectorAll('body *')].map(node=>{
        const b=node.getBoundingClientRect();
        return {node:node.tagName,classes:node.getAttribute('class'),left:Math.round(b.left),right:Math.round(b.right)};
      }).filter(x=>x.right>innerWidth+1||x.left<-1).slice(0,15));
      assert.fail(JSON.stringify({path,width,...info,offending}));
    }
  }
  async function audit(path){
    const auditContext=await browser.newContext({bypassCSP:true,viewport:{width:1200,height:950}});
    const tab=await auditContext.newPage();
    await tab.goto(origin+'/#'+path);
    await tab.getByRole('heading',{level:1}).waitFor();
    const violations=await tab.evaluate(async code=>{
      (0,eval)(code);
      const audit=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
      return audit.violations.map(rule=>({id:rule.id,impact:rule.impact,targets:rule.nodes.map(node=>node.target)}));
    },axeSource);
    await auditContext.close();
    result.a11y.push({path,violations});
  }
  async function shot(name){
    if(engine!=='chromium')return;
    await page.evaluate(()=>scrollTo(0,0));
    const viewport=page.viewportSize();
    await page.screenshot({caret:'initial',path:join(destination,name),clip:{x:0,y:0,width:viewport.width,height:viewport.height-100}});
  }
  await heading('home',/اكتشف العلم/);
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await shot('home-v2-desktop.png');
  await heading('tools/circuit-studio','IRAQ LAB Circuit Studio');
  for(const width of [360,390,768,1024,1280,1440,1920])await layout('circuit/ar',width);
  await page.setViewportSize({width:1440,height:950});
  await page.getByRole('button',{name:'شغّل التحليل',exact:true}).click();
  assert.equal(await page.getByTestId('probe-value').textContent(),'5');
  await page.getByLabel('نوع التحليل').selectOption('ac');
  await page.getByRole('button',{name:'شغّل التحليل',exact:true}).click();
  assert.ok(Number(await page.getByTestId('probe-value').textContent())>.90);
  await shot('circuit-v2-desktop.png');
  await page.getByLabel('نوع التحليل').selectOption('transient');
  await page.getByRole('button',{name:'شغّل التحليل',exact:true}).click();
  await page.getByRole('heading',{name:'راسم القياس'}).waitFor();
  await page.getByRole('button',{name:'حفظ',exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'تصدير JSON',exact:true}).click();
  const pkg=await download;
  await page.locator('input[type=file]').setInputFiles(await pkg.path());
  await page.getByRole('button',{name:'شغّل التحليل',exact:true}).click();
  await page.getByRole('heading',{name:'راسم القياس'}).waitFor();
  await page.getByLabel('أداة التركيب').selectOption('wire');
  await page.getByText('وضع طرف بالإحداثيات',{exact:true}).click();
  await page.getByLabel('X',{exact:true}).fill('4');
  await page.getByLabel('Y',{exact:true}).fill('4');
  await page.getByRole('button',{name:'ضع على الشبكة'}).click();
  await page.getByLabel('X',{exact:true}).fill('5');
  await page.getByRole('button',{name:'ضع على الشبكة'}).click();
  await page.getByText('(4,4) → (5,4)',{exact:true}).waitFor();
  result.checks.push('circuit DC, AC, transient, save, JSON round trip and keyboard wiring');
  await heading('studio/graph','استوديو العُقد العلمية');
  await page.getByRole('button',{name:'شغّل المخطط'}).click();
  assert.equal(await page.getByTestId('graph-value').textContent(),'2');
  await page.getByRole('button',{name:'مدخل عددي'}).click();
  await page.getByRole('button',{name:'تراجع'}).click();
  await page.getByRole('button',{name:'إعادة',exact:true}).click();
  await page.getByRole('button',{name:'تراجع'}).click();
  await page.getByRole('button',{name:'حفظ إصدار'}).click();
  await shot('graph-v2-desktop.png');
  await layout('graph/ar',390);
  result.checks.push('graph calculation, undo/redo and persist');
  await heading('practical/pendulum','قياس دور البندول');
  await page.getByRole('button',{name:'فعّل جهاز القياس'}).click();
  await page.getByRole('button',{name:'سجّل قراءة',exact:true}).click();
  await page.getByRole('button',{name:'سجّل قراءة',exact:true}).click();
  assert.match(await page.getByTestId('gate-period').textContent(),/2\.0064/);
  await page.getByRole('button',{name:'احفظ آخر قراءة في سجلي'}).click();
  await heading('practical/orbit','تتبّع مدار إهليلجي ثلاثي الأبعاد');
  await layout('orbit/ar',390);
  await shot('orbit-v2-mobile.png');
  await page.setViewportSize({width:1440,height:950});
  await shot('orbit-v2-desktop.png');
  await heading('practical/lens','تحديد موضع الصورة على السكة البصرية');
  const screen=page.getByLabel('موضع الشاشة');
  const old=await screen.inputValue();
  await page.locator('canvas').click({position:{x:540,y:120}});
  assert.notEqual(await screen.inputValue(),old);
  await page.getByRole('button',{name:'فعّل جهاز القياس'}).click();
  await page.getByRole('button',{name:'سجّل قراءة',exact:true}).click();
  await heading('assessment','اختبار القياسات العملية');
  const scores=page.locator('input[type=number]');
  assert.equal(await scores.count(),5);
  for(const input of await scores.all())await input.fill('0');
  await page.getByRole('button',{name:'صحّح الاختبار'}).click();
  await page.getByTestId('assessment-score').waitFor();
  result.checks.push('practical measurement, draggable optical screen, spatial orbit and assessment');
  await heading('assistant','IRAQ LAB AI');
  await page.getByRole('searchbox').fill('قانون أوم');
  await page.getByRole('button',{name:'ابحث واحسب'}).click();
  await page.getByRole('heading',{name:'قانون أوم',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'اسأل النموذج المحلي'}).isEnabled(),false);
  await page.getByRole('button',{name:'احسب بهذه القيم'}).first().click();
  await page.getByRole('button',{name:'English',exact:true}).click();
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  await heading('studio/graph','Scientific Graph Studio');
  await page.getByRole('button',{name:'Run graph'}).click();
  assert.equal(await page.getByTestId('graph-value').textContent(),'2');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('heading',{name:'Scientific Graph Studio',level:1}).waitFor();
  await page.getByRole('button',{name:'Run graph'}).click();
  assert.equal(await page.getByTestId('graph-value').textContent(),'2');
  await context.setOffline(false);
  result.checks.push('documented retrieval and calculation; English; warmed graph works offline');
  for(const path of ['home','tools/circuit-studio','studio/graph','practical/orbit','assessment','assistant'])await audit(path);
  for(const [i,model] of catalog.entries()){
    await heading('exp/'+model.id,model.title.en);
    assert.notEqual(await page.getByTestId('sim-value').textContent(),'—',model.id);
    if(i<150)result.legacyCatalog++;else result.newCatalog++;
  }
  if(engine==='chromium'&&process.env.IRAQ_LAB_BASELINE){
    const old=await serve(resolve(process.env.IRAQ_LAB_BASELINE));
    for(const [key,url] of [['baseline',old],['omega',origin]]){
      const tests=[];
      for(let i=0;i<7;i++){
        const probe=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:950}});
        const visit=await probe.newPage();
        await visit.goto(url,{waitUntil:'load'});
        await visit.locator('.hero-art img').evaluate(img=>img.decode());
        tests.push(await visit.evaluate(()=>{
          const nav=performance.getEntriesByType('navigation')[0];
          return {load:nav.loadEventEnd,dom:nav.domContentLoadedEventEnd,
            bytes:performance.getEntriesByType('resource').reduce((s,r)=>s+r.encodedBodySize,0)};
        }));
        await probe.close();
      }
      result.performance[key]=tests;
    }
  }
  assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.a11y.flatMap(item=>item.violations),[]);
} catch(error){
  result.failure=error.stack;
  throw error;
} finally{
  await writeFile(join(destination,'omega-browser-'+engine+'.json'),JSON.stringify(result,null,2)+'\n');
  await browser?.close();
  for(const server of servers)server.kill();
}

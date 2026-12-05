import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {catalog} from '../app/catalog/index.mjs';

const require=createRequire(import.meta.url);
const pw=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const axePath=process.env.IRAQ_LAB_AXE||require.resolve('axe-core/axe.min.js');
const axeSource=await readFile(axePath,'utf8');
const origin=process.env.IRAQ_LAB_URL||'http://127.0.0.1:4173';
const artifactPath=process.env.IRAQ_LAB_QA_OUTPUT||'../qa';
await mkdir(artifactPath,{recursive:true});
const name=process.env.IRAQ_LAB_BROWSER||'chromium';
const executablePath=process.env.IRAQ_LAB_BROWSER_PATH||undefined;
const profile=process.env.IRAQ_LAB_BROWSER_PROFILE;
const launch={headless:true,executablePath};
const options={viewport:{width:1440,height:1050},acceptDownloads:true};
const browser=profile?null:await pw[name].launch(launch);
const context=profile?await pw[name].launchPersistentContext(profile,{...launch,...options}):
  await browser.newContext(options);
const page=await context.newPage();
let stage='initial';
const report={diagnostics:[],build:await (await fetch(origin+'/build.json')).json(),browser:name,userAgent:'',errors:[],layout:[],a11y:[],workflows:[],performance:[]};
page.on('pageerror',e=>report.errors.push(e.message));
page.on('console',message=>{
  if(message.type()==='error'&&!message.text().includes('status of 404')){
    report.errors.push(message.text());
    report.diagnostics.push({stage,location:message.location(),text:message.text()});
  }
});
async function screenshot(path){
  // WebKit automation may inject a temporary stylesheet during screenshot capture.
  if(name!=='chromium')return;
  stage='screenshot';
  const capture=page.viewportSize();
  await page.screenshot({caret:'initial',path:join(artifactPath,path),
    clip:{x:0,y:0,width:capture.width,height:capture.height-100}});
  stage='workflows';
}
async function go(path,h1){
  await page.goto(origin+'/#'+path);
  await page.getByRole('heading',{name:h1,level:1}).waitFor();
}
async function checkLayout(path,width){
  await page.setViewportSize({width,height:Math.min(1080,Math.round(width*1.2))});
  await page.waitForTimeout(35);
  const test=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,dir:document.dir}));
  report.layout.push({path,width,...test});
  assert.ok(test.scroll<=test.viewport+1,JSON.stringify({path,width,...test}));
}
async function axe(path){
  if(!browser)return;
  const auditContext=await browser.newContext({bypassCSP:true,viewport:page.viewportSize()});
  const auditor=await auditContext.newPage();
  const state=await page.evaluate(()=>localStorage.getItem('iraq-lab:v1'));
  await auditor.addInitScript(raw=>{if(raw)localStorage.setItem('iraq-lab:v1',raw);},state);
  await auditor.goto(page.url());
  await auditor.getByRole('heading',{level:1}).waitFor();
  const result=await auditor.evaluate(async source=>{
    // DevTools evaluation evaluates the locally installed auditor without changing application CSP.
    (0,eval)(source);
    const outcome=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
    return {violations:outcome.violations.map(({id,impact,nodes})=>({id,impact,nodes:nodes.map(node=>node.target)})),passes:outcome.passes.length};
  },axeSource);
  await auditContext.close();
  report.a11y.push({path,...result});
}
try{
  report.userAgent=await page.evaluate(()=>navigator.userAgent);
  for(let i=0;i<5;i++){
    await go('home',/اكتشف العلم/);
    await page.locator('.hero-art img').evaluate(img=>img.decode());
    const measure=await page.evaluate(()=>{const nav=performance.getEntriesByType('navigation')[0];return {
      domContentLoadedMs:nav.domContentLoadedEventEnd,loadMs:nav.loadEventEnd,
      resources:performance.getEntriesByType('resource').length,
      bytes:performance.getEntriesByType('resource').reduce((sum,item)=>sum+item.encodedBodySize,0)
    };});
    report.performance.push(measure);
    if(i<4) await page.goto('about:blank');
  }
  await screenshot('home-ar-desktop.png');
  await axe('home/ar');
  for(const width of [360,390,768,1024,1280,1440,1920])await checkLayout('home/ar',width);
  await page.setViewportSize({width:390,height:844});
  await screenshot('home-ar-mobile.png');
  const search=page.getByRole('searchbox');
  await search.fill('قانون أوم');
  await page.locator('.band').first().locator('.experiment-card').getByRole('heading',{name:'قانون أوم',exact:true}).click();
  await page.getByTestId('sim-value').waitFor();
  assert.equal(await page.getByTestId('sim-value').textContent(),'2');
  await page.locator('#input-v').fill('24');
  assert.equal(await page.getByTestId('sim-value').textContent(),'4');
  await page.locator('#input-r').fill('0');
  assert.equal(await page.getByRole('button',{name:'حفظ القراءة'}).isEnabled(),false);
  await page.locator('#input-r').fill('6');
  await page.getByRole('button',{name:'حفظ القراءة'}).click();
  await page.locator('#input-v').fill('12');
  await page.getByRole('button',{name:'حفظ القراءة'}).click();
  await page.getByRole('button',{name:'أضف إلى المفضلة'}).click();
  report.workflows.push('search, live Ohm calculation, domain rejection, save and favorite');
  for(const width of [360,390,768,1024,1280,1440,1920])await checkLayout('experiment/ar',width);
  await page.setViewportSize({width:1440,height:1050});
  await screenshot('ohm-ar-desktop.png');
  await axe('experiment/ar');
  const exported=page.waitForEvent('download');
  await page.getByRole('button',{name:'CSV',exact:true}).click();
  assert.equal((await exported).suggestedFilename(),'ohm.csv');
  await page.getByRole('button',{name:'إعداد تقرير'}).click();
  await page.getByLabel('المناقشة',{exact:true}).fill('نتيجة الاختبار المحلية');
  await page.getByRole('button',{name:'حفظ التقرير',exact:true}).click();
  await page.reload();
  assert.equal(await page.getByLabel('المناقشة',{exact:true}).inputValue(),'نتيجة الاختبار المحلية');
  if(name==='chromium'){
    await page.evaluate(()=>{window.print=()=>{};});
    await page.getByRole('button',{name:'طباعة / حفظ PDF'}).click();
    await page.evaluate(()=>document.body.classList.add('print-report'));
    await page.pdf({path:join(artifactPath,'sample-report.pdf'),format:'A4',printBackground:true,margin:{top:'14mm',bottom:'14mm',left:'12mm',right:'12mm'}});
    assert.ok((await stat(join(artifactPath,'sample-report.pdf'))).size>2000);
  }
  await go('journal','سجل مختبري');
  assert.ok(await page.getByText(/الفرق بين آخر وأول قراءة/).isVisible());
  await axe('journal/ar');
  report.workflows.push('CSV, report save/reload/print, comparison');
  await go('studio','IRAQ LAB Studio');
  await axe('studio/ar');
  await page.getByLabel('اسم التجربة بالإنجليزية').fill('Checked template');
  await page.getByRole('button',{name:'حفظ وتشغيل'}).click();
  await page.getByTestId('sim-value').waitFor();
  assert.equal(await page.getByTestId('sim-value').textContent(),'20');
  await go('tools/circuit','محرّر دوائر التيار المستمر');
  await axe('circuit/ar');
  await page.getByRole('button',{name:'شغّل تحليل الدائرة'}).click();
  assert.ok(await page.getByRole('table').first().getByRole('cell',{name:'8',exact:true}).isVisible());
  await go('tools/training','تدريب نموذج في المتصفح');
  await page.getByRole('button',{name:'ابدأ التدريب'}).click();
  assert.ok(await page.getByLabel('عدد الخطوات').isVisible());
  await go('tools/periodic','الجدول الدوري');
  await page.getByRole('searchbox').fill('Fe');
  await page.getByTitle('Iron',{exact:true}).click();
  assert.ok(await page.getByRole('heading',{name:'Fe · Iron',exact:true}).isVisible());
  await axe('periodic/ar');
  await go('tools/hashing','بصمة SHA-256 محلية');
  await page.getByLabel('نص اصطناعي للتجربة').fill('abc');
  await page.getByText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', {exact:true}).waitFor();
  await go('exp/logic','البوابات المنطقية');
  await page.getByText('جدول القراءات',{exact:true}).click();
  assert.equal(await page.getByRole('row').count(),5);
  await page.getByText('سؤال تحقق وتمرين',{exact:true}).click();
  await page.getByLabel('احسب الناتج عند الإعدادات الأصلية').fill('1');
  await page.getByRole('button',{name:'تحقق',exact:true}).click();
  assert.ok(await page.getByText('قيمة صحيحة ضمن هامش الإجابة.').isVisible());
  report.workflows.push('Studio, DC divider, model training, periodic element filter, SHA-256, truth table and quiz');
  await page.getByRole('button',{name:'English'}).click();
  await page.getByRole('heading',{name:'Logic gates',level:1}).waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  await checkLayout('experiment/en',390);
  await page.setViewportSize({width:1440,height:1050});
  await go('home',/Discover science/);
  await axe('home/en');
  await screenshot('home-en-desktop.png');
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(()=>!!document.activeElement?.matches(':focus-visible')));
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  await context.setOffline(true);
  await page.goto(origin+'/#exp/pendulum');
  await page.getByRole('heading',{name:'Simple pendulum',level:1}).waitFor();
  assert.match(await page.getByTestId('sim-value').textContent(),/^2\.006/);
  report.workflows.push('English/LTR, keyboard focus, real offline navigation and calculation');
  await context.setOffline(false);
  await go('settings','Settings and data');
  const backup=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download JSON backup'}).click();
  const backupFile=await (await backup).path();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('input[type=file]').setInputFiles(backupFile);
  await page.getByText('Backup restored.',{exact:true}).waitFor();
  await go('journal','My lab journal');
  assert.ok(await page.getByText('Difference between latest and earliest displayed readings',{exact:false}).isVisible());
  report.workflows.push('backup export and reimport');
  await go('school','Local classroom workspace');
  assert.ok(await page.getByText(/Classroom mode is disabled/).isVisible());
  report.catalogUi=[];
  for(const model of catalog){
    await go('exp/'+model.id,model.title.en);
    await page.getByTestId('sim-value').waitFor();
    assert.notEqual(await page.getByTestId('sim-value').textContent(),'—',model.id);
    report.catalogUi.push(model.id);
  }
  assert.equal(report.errors.length,0,JSON.stringify(report.errors));
  assert.equal(report.a11y.flatMap(item=>item.violations).length,0,JSON.stringify(report.a11y));
}catch(error){
  report.failure=error.stack;
  throw error;
}finally{
  await writeFile(join(artifactPath,'browser-results-'+name+'.json'),JSON.stringify(report,null,2)+'\n');
  await context.close();
  await browser?.close();
}

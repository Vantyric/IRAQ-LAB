import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {camera} from '../app/immersive/space.mjs';
import {holePoint,scienceLocations} from '../app/immersive/models.mjs';

const load=createRequire(import.meta.url);
const pw=load(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const axePath=process.env.IRAQ_LAB_AXE||load.resolve('axe-core/axe.min.js');
const axeSource=await readFile(axePath,'utf8');
const engine=process.env.IRAQ_LAB_BROWSER||'chromium';
const out=process.env.IRAQ_LAB_QA_OUTPUT??'../immersive-qa';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['scripts/server.mjs'],{
  env:{...process.env,IRAQ_LAB_IMMERSIVE_PREVIEW:process.env.IRAQ_LAB_IMMERSIVE_PREVIEW??'1',IRAQ_LAB_PORT:'0',
    IRAQ_LAB_SCHOOL:'0',IRAQ_LAB_LAN:'0',IRAQ_LAB_LOCAL_MODEL:''}
});
const evidence={engine,checks:[],errors:[],a11y:[],viewports:[],performance:[]};
let browser;
try{
  const uri=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('server timeout')),8000);
    server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});
    server.stdout.on('data',data=>{
      const match=data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if(match){clearTimeout(timer);resolve(match[0]);}
    });
  });
  evidence.build=await (await fetch(uri+'/build.json')).json();
  browser=await pw[engine].launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH||undefined});
  const context=await browser.newContext({viewport:{width:1440,height:1010},acceptDownloads:true,reducedMotion:'reduce'});
  const page=await context.newPage();
  page.setDefaultTimeout(7500);
  page.on('pageerror',error=>evidence.errors.push(error.message));
  evidence.userAgent=await page.evaluate(()=>navigator.userAgent);
  const btn=(name,within=page)=>within.getByRole('button',{name,exact:true});
  async function go(path,title){
    await page.goto(uri+'/#'+path);
    await page.getByRole('heading',{name:title,level:1}).waitFor();
  }
  async function shot(name,full=false){
    if(engine!=='chromium')return;
    await page.evaluate(()=>scrollTo(0,0));
    const viewport=page.viewportSize();
    await page.screenshot({path:join(out,name),caret:'initial',
      ...(full?{fullPage:true}:{clip:{x:0,y:0,width:viewport.width,height:viewport.height-88}})});
  }
  async function scene(id){
    const c=page.getByTestId(id+'-scene');
    await c.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>!!document.querySelector('.im-stage-pill')?.textContent);
    return c;
  }
  async function point(c,p){
    const box=await c.boundingBox();
    const [x,y]=camera(1140,590,{yaw:.28,pitch:.59,zoom:1,target:[0,.48,0]}).project(p);
    return {x:box.x+x*box.width/1140,y:box.y+y*box.height/590};
  }
  async function drag(c,a,b){
    await c.scrollIntoViewIfNeeded();
    const start=await point(c,a),end=await point(c,b);
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(end.x,end.y,{steps:9});
    await page.mouse.up();
  }
  async function hole(c,name){
    await c.scrollIntoViewIfNeeded();
    const p=await point(c,holePoint(name));
    await page.mouse.click(p.x,p.y);
  }
  const at=(id,y)=>[scienceLocations[id][0],y,scienceLocations[id][1]];
  const science=async(tool,target)=>{
    await btn(tool,page.locator('.im-tool-grid')).click();
    await btn(target,page.locator('.im-placement')).click();
  };
  async function audit(path){
    const c=await browser.newContext({bypassCSP:true,viewport:{width:1180,height:960}});
    const p=await c.newPage();
    await p.goto(uri+'/#immersive/'+path);
    await p.getByRole('heading',{level:1}).waitFor();
    const result=await p.evaluate(async code=>{
      (0,eval)(code);
      const checks=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
      return checks.violations.map(rule=>({id:rule.id,impact:rule.impact,nodes:rule.nodes.map(n=>n.target)}));
    },axeSource);
    evidence.a11y.push({path,violations:result});await c.close();
  }
  async function widths(path,list){
    for(const width of list){
      await page.setViewportSize({width,height:930});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      evidence.viewports.push({path,width,overflow});
      assert.ok(overflow<=1,`${path}/${width}: ${overflow}`);
    }
    await page.setViewportSize({width:1440,height:1010});
  }
  await go('home',/اكتشف العلم/);
  await page.getByRole('link',{name:'اختر طاولة العمل'}).click();
  await page.getByRole('heading',{name:'المختبرات ثلاثية الأبعاد',level:1}).waitFor();
  await page.getByRole('link',{name:/مختبر العلوم/}).click();
  await page.getByRole('heading',{name:'مختبر العلوم 3D',level:1}).waitFor();
  let c=await scene('science');
  await shot('science-before.png');
  await science('الماصّة','قنينة العيّنة A');
  await page.getByText('ارتدِ القفازات أولاً.',{exact:true}).first().waitFor();
  await btn('القفازات',page.locator('.im-tool-grid')).click();
  await drag(c,at('shelf',.77),at('bench',.05));
  try{await page.locator('.im-guide').getByText(/واسحب 10 mL/).waitFor();}
  catch(err){evidence.debug={guide:await page.locator('.im-guide').innerText(),notice:await page.locator('.im-feedback').innerText()};throw err;}
  // A real pointer drag uses a scene hit target. The accessible rack uses the same actions afterward.
  await drag(c,at('pipette',.20),at('sample',.87));
  await page.locator('.im-guide').getByText('أنزل الجرعة في الكأس.',{exact:true}).waitFor();
  await science('الماصّة','كأس القياس');
  await science('الماصّة','قنينة الماء');
  await page.getByText(/بقي أثر من العينة/).first().waitFor();
  await science('الماصّة','محطة الشطف');
  await science('الماصّة','قنينة الماء');
  await science('الماصّة','كأس القياس');
  await science('مجس pH','كأس القياس');
  await btn('ثبّت القراءة').click();
  await page.getByRole('cell',{name:'3.30103'}).waitFor();
  const snapshot=page.waitForEvent('download');
  await btn('نزّل لقطة PNG').click();
  const file=await snapshot;
  assert.equal(file.suggestedFilename(),'iraq-lab-science.png');
  await btn('احفظ الجلسة').click();
  await page.reload();await page.getByRole('cell',{name:'3.30103'}).waitFor();
  await shot('science-result.png');
  await widths('science',[390,768,1024,1440]);
  await page.setViewportSize({width:390,height:930});await shot('science-mobile.png');
  await page.setViewportSize({width:1440,height:1010});
  await btn('جهّز تقرير PDF').click();
  await page.getByRole('button',{name:'طباعة / حفظ PDF'}).waitFor();
  if(engine==='chromium'){
    await page.evaluate(()=>{window.print=()=>{};});
    await btn('طباعة / حفظ PDF').click();
    await page.evaluate(()=>document.body.classList.add('print-report'));
    assert.doesNotMatch(await page.locator('.print-only').textContent(),/nullundefined|undefined|null/);
    assert.match(await page.locator('.print-only').textContent(),/20 mL/);
    const pdf=await page.pdf({path:join(out,'science-lab-report.pdf'),format:'A4',printBackground:true,
      margin:{top:'13mm',bottom:'13mm',left:'13mm',right:'13mm'}});
    assert.ok(pdf.byteLength>4000);
    await page.evaluate(()=>document.body.classList.remove('print-report'));
  }
  await go('immersive/science','مختبر العلوم 3D');
  await page.getByLabel('التجربة',{exact:true}).selectOption('neutral');
  await btn('القفازات',page.locator('.im-tool-grid')).press('Enter');
  await science('كأس القياس','بساط التحضير');
  await science('الماصّة','قنينة العيّنة A');
  await science('الماصّة','كأس القياس');
  await science('مجس pH','كأس القياس');
  await btn('ثبّت القراءة').click();
  await science('الماصّة','محطة الشطف');
  await science('الماصّة','قنينة العيّنة B');
  await science('الماصّة','كأس القياس');
  await btn('تراجع').click();
  await btn('إعادة').click();
  await science('مجس pH','كأس القياس');
  await btn('ثبّت القراءة').click();
  await page.getByRole('cell',{name:'7',exact:true}).waitFor();
  evidence.checks.push('PPE error, beaker and pipette drag, contamination correction, 20 mL/pH measurement, neutralization and undo/redo, snapshot, persist and report');
  await go('immersive/circuit','مختبر الدوائر 3D');
  c=await scene('circuit');
  const choice=name=>btn(name,page.locator('.im-tool-grid')).click();
  await hole(c,'P1');await hole(c,'N1');
  await btn('شغّل المصدر').click();
  await page.getByText(/ربط مباشر بين خطّي التغذية/).first().waitFor();
  await btn('أطفئ المصدر').click();
  await btn('أزل w1').click();
  await hole(c,'P1');await hole(c,'A2');
  await choice('مقاومة');await hole(c,'B2');await hole(c,'A6');
  await choice('صمام LED');await hole(c,'B6');await hole(c,'A9');
  await choice('سلك توصيل');await hole(c,'B9');await hole(c,'N8');
  await choice('المجس الأحمر');await hole(c,'D6');
  await choice('المجس الأسود');await hole(c,'N7');
  await btn('شغّل المصدر').click();
  await page.locator('.im-gauge').filter({hasText:'LED'}).getByText('ON',{exact:true}).waitFor();
  await btn('ثبّت القراءة').click();
  await page.getByRole('cell',{name:'2.07714'}).waitFor();
  await shot('breadboard-led.png');
  await btn('احفظ الجلسة').click();
  await page.reload();await page.getByRole('cell',{name:'2.07714'}).waitFor();
  await btn('شغّل المصدر').waitFor();
  await page.getByLabel('المهمة',{exact:true}).selectOption('rc');
  await btn('حمّل مثالاً مركّباً').click();
  await page.getByLabel('نمط القياس').selectOption('scope');
  await choice('المجس الأحمر');await hole(c,'D6');
  await choice('المجس الأسود');await hole(c,'N7');
  await btn('شغّل المصدر').click();
  await page.getByRole('heading',{name:'راسم الإشارة'}).waitFor();
  await btn('ثبّت القراءة').click();
  await page.getByRole('cell',{name:'scope',exact:true}).waitFor();
  await shot('breadboard-scope.png',true);
  await widths('circuit',[360,390,768,1024,1280,1440,1920]);
  await page.getByLabel('المهمة',{exact:true}).selectOption('parallel');
  await btn('حمّل مثالاً مركّباً').click();
  await page.getByLabel('نمط القياس').selectOption('Ω');
  await page.getByText('اختيار الثقب بلوحة المفاتيح',{exact:true}).click();
  await btn('المجس الأحمر',page.locator('.im-tool-grid')).press('Enter');
  await page.getByLabel('ثقب اللوحة',{exact:true}).selectOption('D2');
  await btn('ضع في الثقب').press('Enter');
  await btn('المجس الأسود',page.locator('.im-tool-grid')).press('Enter');
  await page.getByLabel('ثقب اللوحة',{exact:true}).selectOption('E9');
  await btn('ضع في الثقب').press('Enter');
  await btn('ثبّت القراءة').click();
  await page.getByRole('cell',{name:'500',exact:true}).waitFor();
  const frames=[];
  for(let i=0;i<8;i++){
    const label=i%2?'أعد المنظر':'من الأعلى';
    const begin=Date.now();
    await btn(label).click();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    frames.push(Date.now()-begin);
  }
  const normalDraw=await page.locator('.im-stage-pill').textContent();
  await btn('جودة خفيفة').click();
  await page.getByText(/^3D LITE ·/).waitFor();
  evidence.performance.push({method:'camera action through two animation frames; includes driver',milliseconds:frames,
    normalDraw,lightDraw:await page.locator('.im-stage-pill').textContent()});
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByRole('heading',{name:'3D electronics lab',level:1}).waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  await page.getByRole('button',{name:'Toggle 2D map'}).click();
  await page.getByText(/^2D ·/).waitFor();
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();
  await page.getByRole('heading',{name:'3D electronics lab',level:1}).waitFor();
  await context.setOffline(false);
  evidence.checks.push('hand-built LED, short circuit and recovery, meter leads, captured LED voltage, RC scope, power-off restore, LTR and offline');
  await go('exp/ohm','Ohm’s law');
  assert.equal(await page.getByTestId('sim-value').textContent(),'2');
  await audit('science');await audit('circuit');
  assert.doesNotMatch(await page.locator('main').innerText(),/^null$|^undefined$/m);
  assert.deepEqual(evidence.errors,[]);
  assert.deepEqual(evidence.a11y.flatMap(row=>row.violations),[]);
}catch(error){evidence.failure=error.stack;throw error;}
finally{
  await writeFile(join(out,'immersive-'+engine+'.json'),JSON.stringify(evidence,null,2)+'\n');
  await browser?.close();server.kill();
}

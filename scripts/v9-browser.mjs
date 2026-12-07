import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {camera} from '../app/immersive/space.mjs';
import {breadboardScene,scienceLocations,holePoint} from '../app/immersive/models.mjs';
import {circuitStart} from '../app/immersive/breadboard.mjs';
import {denseCircuit} from './v8-fixtures.mjs';

const require=createRequire(import.meta.url);
const playwright=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const engine=process.env.IRAQ_LAB_BROWSER||'chromium';
const origin=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4181';
const output=process.env.IRAQ_LAB_EVIDENCE;
const soak=Number(process.env.IRAQ_LAB_SOAK_SECONDS||0);
const browser=await playwright[engine].launch(engine==='chromium'&&process.env.IRAQ_LAB_BROWSER_PATH?
  {executablePath:process.env.IRAQ_LAB_BROWSER_PATH}:{});
if(output)await mkdir(output,{recursive:true});
const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',
  ...(output&&!soak&&engine==='chromium'?{recordVideo:{dir:process.env.IRAQ_LAB_VIDEO_TMP||output,size:{width:1280,height:800}}}:{})});
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    const ctx=get.call(this,type,...args);
    if(ctx&&type==='webgl2')window.currentLabContext=new WeakRef(ctx);
    return ctx;
  };
});
page.setDefaultTimeout(12000);
const btn=name=>page.getByRole('button',{name,exact:true});
const drawer=()=>page.locator('.im-hud button[aria-expanded]').click();
const quality=()=>page.locator('.im-camera select');
const snap=async name=>{if(output&&!soak)await page.screenshot({path:join(output,name+'.png')});};
const stats=()=>page.locator('.im-canvas').evaluate(c=>({...JSON.parse(c.dataset.renderInfo??'{}'),
  jsHeapMiB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null}));
const views={analysis:{zoom:2.12,target:[.25,1.62,0]},optics:{zoom:2.1,target:[-.20,1.1,0]},spin:{zoom:2.1,target:[-.20,1.1,0]}};
let canvas,view,qualityTier='2';
async function enter(id,count){
  await page.goto(origin+'/#immersive/'+id);
  canvas=page.getByTestId(id+'-scene');
  try{
    await canvas.waitFor();
    await page.waitForFunction(({id,count})=>JSON.parse(document.querySelector('[data-testid="'+id+'-scene"]')?.dataset.renderInfo||'{}').loaded>=count,{id,count});
  }catch(error){
    const rendered=await page.evaluate(()=>({
      location:location.hash,title:document.querySelector('h1')?.textContent,
      scene:document.querySelector('.im-canvas')?.dataset.engine,
      assets:document.querySelector('.im-canvas')?.dataset.renderInfo
    })).catch(()=>null);
    console.error('scene did not load',id,JSON.stringify({rendered,errors}));
    throw error;
  }
  view={yaw:.28,pitch:.59,zoom:1,target:[0,.48,0],...views[id]};
  if(soak)await quality().selectOption(qualityTier);
}
async function point(at){
  const box=await canvas.boundingBox(),[w,h]=await canvas.evaluate(c=>[c.width,c.height]);
  const [x,y]=camera(w,h,view).project(at);
  return [box.x+x*box.width/w,box.y+y*box.height/h];
}
async function click(at){await page.mouse.click(...await point(at));}
async function drag(a,b){
  await page.mouse.move(...await point(a));await page.mouse.down();
  await page.mouse.move(...await point(b),{steps:10});await page.mouse.up();
  await page.waitForTimeout(35);
}
async function gauge(label,expected){
  try{await page.waitForFunction(([label,expected])=>[...document.querySelectorAll('.im-gauge')].some(row=>
    row.querySelector('span')?.textContent===label&&new RegExp(expected).test(row.querySelector('strong').textContent)),[label,expected]);}
  catch(error){console.log(label,expected,await page.locator('.im-gauge').allTextContents());throw error;}
}
async function download(locator,filename){
  const event=page.waitForEvent('download');
  await locator.click();
  const file=await event;
  assert.equal(file.suggestedFilename(),filename);
  if(output&&!soak)await file.saveAs(join(output,filename));
  return file;
}
async function volumetric(restoring=false){
  await enter('analysis',2);
  if(restoring){
    await drawer();await btn('ابدأ بعينة جديدة').click();await drawer();
  }
  const mount=[-1.90,.81,-.55],pad=[0,.62,-.23],valve=[0,1.77,-.065],motor=[.27,.45,.30];
  const paper=[-2.25,.26,.86],funnel=[1.81,1.84,-.26],feed=[2.66,.64,.63];
  await click(valve);await gauge('الحجم المصروف','^0.0$');
  await drag(mount,pad);await gauge('pH','^1.000$');
  await drawer();
  const meter=btn('سجّل قراءة pH'),dose=page.getByLabel('جرعة الصمام',{exact:true});
  await meter.click();await dose.selectOption('50');await drawer();
  for(let i=1;i<=(soak?1:5);i++){
    await click(valve);await gauge('الحجم المصروف','^'+(i*5)+'.0$');await gauge('pH','—');
    await click(motor);await gauge('pH','^\\d');
    if(!soak){await drawer();await meter.click();await drawer();}
  }
  if(!soak)await gauge('pH','^7.000$');
  await drag(feed,funnel);await gauge('الراشح','^0$');
  await drag(paper,funnel);await drag(feed,funnel);
  await gauge('الراشح','^4$');await gauge('الراسب المحتجز','^100$');
  if(!soak){
    await snap('V9-volumetric');
    await drawer();await download(page.getByRole('button',{name:'CSV',exact:true}),'iraq-lab-titration.csv');await drawer();
    await btn('احفظ المحطة').click();await page.reload();await gauge('pH','^7.000$');await gauge('الراشح','^4$');
  }
}
async function microscope(){
  await enter('optics',2);
  await drag([.46,.23,1.46],[.50,1.40,-.04]);
  await click([.50,2.12,-.16]);await gauge('التكبير','^400$');
  await click([.50,3.12,.21]);
  const field=page.locator('.im-optical-field');
  await field.waitFor();
  await field.press('Enter');await field.press('ArrowRight');await field.press('ArrowRight');await field.press('Enter');
  assert.match(await page.locator('.im-instrument-overlay [role=status]').innerText(),/9.0 µm/);
  if(!soak){
    await snap('V9-ruler');
    await download(page.locator('.im-instrument-overlay').getByRole('button',{name:'التقط الصورة',exact:true}),'iraq-lab-eyepiece.png');
    await btn('احفظ المحطة').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.optics.observations.at(-1).sample),'animal');
  }
}
async function centrifuge(){
  await enter('spin',2);
  await click([.63,1.29,.37]);
  await drag([-3,.42,1.47],[.63,1.23,-.02]);
  await drag([-.96,.42,1.47],[.63,1.23,-1.12]);
  await click([.63,1.29,.37]);
  await click([-.18,.75,.77]);await gauge('السرعة','^2000$');
  await gauge('الزمن','^(?!0.0$)');
  if(!soak)await snap('V9-separation');
  await click([-.18,.75,.77]);await gauge('السرعة','^0$');
  if(!soak){
    await drawer();
    await btn('سجّل الفصل').click();
    await page.getByRole('img',{name:/2000 RPM/}).waitFor();
    await download(page.getByRole('button',{name:'CSV',exact:true}),'iraq-lab-separation.csv');
  }
}
async function wetBench(){
  await enter('science',5);
  const location=(id,y)=>[scienceLocations[id][0],y,scienceLocations[id][1]];
  await click(location('gloves',.11));await drag(location('shelf',.77),location('bench',.05));
  await btn('الوضع الحر').click();await drawer();
  const amount=page.getByLabel('حجم السكب mL',{exact:true});await amount.fill('7');await amount.press('Tab');
  await drawer();await btn('اليد الافتراضية').click();
  await drag(location('water',.87),location('bench',.77));await gauge('حجم الكأس','^7$');
}
const power=breadboardScene(circuitStart(),{}).features.find(f=>f.id==='power').at;
async function circuit(template,projects=false){
  await enter('circuit',8);
  await drawer();
  await page.getByLabel('قالب جاهز',{exact:true}).selectOption(template);
  await btn('افتح القالب').click();
  await drawer();
  await click(power);
  const readings={nmos:'^0.206846$',npn:'^0.0991423$',light:'^4.5$',schottky:'^0.337302$'};
  await gauge('الملتيميتر',readings[template]);
  if(!soak)await snap('V9-'+template);
  if(projects){
    await drawer();await page.getByLabel('اسم المشروع',{exact:true}).fill('دائرة V9');
    await btn('احفظ المشروع').click();await btn('احفظ نسخة').click();
    assert.equal(await page.getByLabel('المشاريع المحفوظة',{exact:true}).locator('option').count(),3);
    const exported=await download(btn('صدّر اللوحة'),'iraq-lab-board.json');
    await page.getByLabel('افتح ملف لوحة',{exact:true}).setInputFiles(await exported.path());
    await page.getByText('انفتحت نسخة الملف. احفظها لإضافتها إلى مشاريعك.',{exact:true}).waitFor();
    await gauge('الملتيميتر','^OL$');
    await page.getByText('مخطط العقد والتوصيل',{exact:true}).click();
    await page.locator('.im-netlist').getByText(/G → P/).waitFor();
    await page.reload();await drawer();
    const saved=page.getByLabel('المشاريع المحفوظة',{exact:true});
    await saved.selectOption({index:1});await btn('افتح المشروع').click();await drawer();
    await gauge('الملتيميتر','^OL$');
    await click(power);await gauge('الملتيميتر',readings[template]);
  }
}
async function assembleNMOS(){
  await enter('circuit',8);
  await btn('افرغ اللوحة').click();
  const stock=breadboardScene(circuitStart(),{}).features;
  await click(stock.find(f=>f.id==='stock-NM').at);
  for(const id of ['A10','N1','P2'])await click(holePoint(id));
  await click(stock.find(f=>f.id==='stock-R').at);
  for(const id of ['P1','B10'])await click(holePoint(id));
  const probe=async (name,hole)=>{
    await drawer();await btn(name).click();await drawer();await click(holePoint(hole));
  };
  await probe('المجس الأحمر','E10');await probe('المجس الأسود','N2');
  await click(power);await gauge('الملتيميتر','^0.616845$');await gauge('تيار المصدر','^13.2823$');
  await snap('V9-wired-by-hand');
  console.log('NMOS built from stock with all three leads placed on the board');
}
async function dense(webgl=false){
  await page.evaluate(async state=>{
    const {initial,storageKey}=await import('./app/storage.mjs');
    const data=JSON.parse(localStorage.getItem(storageKey))??initial();
    localStorage.setItem(storageKey,JSON.stringify({...data,immersive:{...data.immersive,circuit:state}}));
  },denseCircuit());
  await page.reload();
  await enter('circuit',8);await click(power);await gauge('تيار المصدر','^33$');
  if(webgl){
    const available=await page.evaluate(()=>{
      const ext=window.currentLabContext?.deref()?.getExtension('WEBGL_lose_context');
      if(!ext)return false;
      ext.loseContext();setTimeout(()=>ext.restoreContext(),1000);return true;
    });
    if(engine==='chromium')assert.ok(available);
    if(available){
      await page.waitForFunction(()=>document.querySelector('.im-canvas')?.dataset.engine==='2D fallback');
      await page.waitForFunction(()=>document.querySelector('.im-canvas')?.dataset.engine?.startsWith('Three'));
      await gauge('الملتيميتر','^3.3$');
    }
    console.log('context recovery',available);
  }
}
async function offline(){
  const offlineContext=await browser.newContext({serviceWorkers:'allow'});
  try{
    const shell=await offlineContext.newPage();await shell.goto(origin+'/');
    await shell.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await offlineContext.setOffline(true);
    const offlineTab=await offlineContext.newPage();
    for(const [id,count] of [['analysis',2],['circuit',8],['optics',2],['spin',2]]){
      await offlineTab.goto(origin+'/#immersive/'+id);
      await offlineTab.getByTestId(id+'-scene').waitFor();
      await offlineTab.waitForFunction(count=>JSON.parse(document.querySelector('.im-canvas')?.dataset.renderInfo||'{}').loaded>=count,count);
    }
    console.log('first offline visit with all four 3D scenes');
  }finally{await offlineContext.close();}
}

try{
  await page.goto(origin+'/');
  console.log(engine,await page.evaluate(()=>fetch('./build.json').then(r=>r.json())));
  if(!soak){
    await volumetric();await microscope();await centrifuge();
    for(const id of ['nmos','npn','light','schottky'])await circuit(id,id==='nmos');
    await assembleNMOS();await dense(true);
    if(engine==='chromium')await offline();
  }else{
    await dense(true);if(engine==='chromium')await offline();
    const start=performance.now();
    const rounds=[['volumetric',()=>volumetric(true)],['optics',microscope],['centrifuge',centrifuge],
      ['NMOS',()=>circuit('nmos')],['NPN',()=>circuit('npn')],['photo',()=>circuit('light')],
      ['Schottky',()=>circuit('schottky')],['dense',dense],['wet',wetBench]];
    let i=0,lastObservation=Date.now(),observedSeconds=0;
    do{
      qualityTier=String(Math.floor(i/rounds.length)%4);
      const [name,test]=rounds[i%rounds.length];
      try{await test();}
      catch(error){
        console.error('round interrupted',i+1,name,Date.now()-lastObservation,'ms since previous observation');
        throw error;
      }
      const now=Date.now();
      assert.ok(now-lastObservation<15000,'Continuous run interrupted by a gap of '+(now-lastObservation)+' ms');
      lastObservation=now;
      const info={...await stats(),quality:Number(qualityTier)};assert.deepEqual(info.errors,[]);
      observedSeconds=Math.floor((performance.now()-start)/1000);
      console.log('soak',++i,name,observedSeconds,JSON.stringify(info));
      await page.waitForTimeout(160);
    }while(observedSeconds<soak);
    console.log('continuous observation gaps below 15000 ms');
  }
  console.log('pageErrors',JSON.stringify(errors));
  assert.deepEqual(errors,[]);
  console.log(engine,'V9 interactions complete');
}finally{
  const video=page.video();
  await context.close();
  if(video&&output)await video.saveAs(join(output,'V9-operation.webm'));
  await browser.close();
}

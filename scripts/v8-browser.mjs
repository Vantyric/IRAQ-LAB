import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {camera} from '../app/immersive/space.mjs';
import {breadboardScene,scienceLocations,holePoint} from '../app/immersive/models.mjs';
import {circuitStart} from '../app/immersive/breadboard.mjs';
import {denseCircuit} from './v8-fixtures.mjs';

const require=createRequire(import.meta.url);
const pkg=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const engine=process.env.IRAQ_LAB_BROWSER||'chromium';
const browser=await pkg[engine].launch(engine==='chromium'&&process.env.IRAQ_LAB_BROWSER_PATH?
  {executablePath:process.env.IRAQ_LAB_BROWSER_PATH}:{});
const origin=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4180';
const output=process.env.IRAQ_LAB_EVIDENCE;
const soakSeconds=Number(process.env.IRAQ_LAB_SOAK_SECONDS||0);
if(output)await mkdir(output,{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block',
  ...(output&&engine==='chromium'&&!soakSeconds?{recordVideo:{dir:output,size:{width:1080,height:675}}}:{})});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(12000);
const defaultView={yaw:.28,pitch:.59,zoom:1,target:[0,.48,0]};
const stationView={...defaultView,zoom:2.1,target:[-.20,1.1,0]};
let view,canvas;
await page.addInitScript(()=>{
  const getContext=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
    const context=getContext.call(this,kind,...args);
    if(kind==='webgl2'&&context)window.v8Context=new WeakRef(context);
    return context;
  };
});
async function enter(id,assetCount){
  await page.goto(origin+'/#immersive/'+id);
  canvas=page.getByTestId(id+'-scene');
  view=['optics','spin'].includes(id)?stationView:defaultView;
  await canvas.waitFor();
  await page.waitForFunction(count=>JSON.parse(document.querySelector('.im-canvas')?.dataset.renderInfo||'{}').loaded>=count,assetCount);
}
async function point(at){
  const box=await canvas.boundingBox();
  const [width,height]=await canvas.evaluate(c=>[c.width,c.height]);
  const [x,y]=camera(width,height,view).project(at);
  return [box.x+x*box.width/width,box.y+y*box.height/height];
}
async function click(at){await page.mouse.click(...await point(at));await page.waitForTimeout(100);}
async function drag(from,to){
  await page.mouse.move(...await point(from));await page.mouse.down();
  await page.mouse.move(...await point(to),{steps:7});await page.mouse.up();await page.waitForTimeout(110);
}
const btn=name=>page.getByRole('button',{name,exact:true});
const drawer=()=>page.locator('.im-hud button[aria-expanded]').click();
const snap=async name=>{if(output&&!soakSeconds)await page.screenshot({path:output+'/'+name+'.png'});};
async function gauge(label,pattern){
  try{await page.waitForFunction(({label,source})=>[...document.querySelectorAll('.im-gauge')].some(row=>
    row.querySelector('span')?.textContent===label&&new RegExp(source).test(row.querySelector('strong')?.textContent??'')),
  {label,source:pattern});}
  catch(error){console.error('Gauge',label,pattern,await page.locator('.im-gauge').allInnerTexts());throw error;}
}
const stat=()=>canvas.evaluate(c=>({
  ...JSON.parse(c.dataset.renderInfo||'{}'),
  jsHeapMiB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null
}));
async function setInput(label,value){
  const input=page.getByLabel(label,{exact:true});await input.fill(String(value));await input.press('Tab');
}
async function saveDense(){
  await enter('circuit',4);
  await drawer();
  await btn('احفظ الجلسة').click();
  await page.evaluate(state=>{
    const key='iraq-lab:v1',data=JSON.parse(localStorage.getItem(key));
    data.immersive.circuit=state;
    localStorage.setItem(key,JSON.stringify(data));
  },denseCircuit());
  await page.reload();
}
async function dense(){
  await enter('circuit',4);
  const power=breadboardScene(circuitStart(),{}).features.find(f=>f.id==='power').at;
  const start=performance.now();
  await click(power);
  await gauge('تيار المصدر','^33$');
  await gauge('الملتيميتر','^3.3$');
  const elapsed=performance.now()-start;
  console.log(engine,'dense DC',JSON.stringify({actionMs:Math.round(elapsed),...await stat()}));
  if(!soakSeconds){
    await drawer();
    assert.equal(await page.locator('.im-installed .im-part').count(),400);
    await drawer();await snap('V8-circuit-dense');
  }
}
async function microscope(){
  await enter('optics',2);
  const slide=[-2.9,.23,1.46],stage=[.50,1.40,-.04];
  await drag(slide,stage);
  await click([.50,2.12,-.16]);
  await gauge('التكبير','^400$');
  await click([.50,3.12,.21]);
  assert.equal(await page.locator('.im-instrument-overlay').isVisible(),true);
  await snap('V8-microscope');
  if(!soakSeconds){
    const downloaded=page.waitForEvent('download');
    await page.locator('.im-instrument-overlay').getByRole('button',{name:'التقط الصورة'}).click();
    const image=await downloaded;
    if(output)await image.saveAs(output+'/V8-eyepiece.png');
    await btn('احفظ المحطة').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.optics);
    assert.equal(saved.observations[0].lens,40);
  }
}
async function centrifuge(){
  await enter('spin',2);
  const lid=[.63,1.29,.37],run=[-.18,.75,.77];
  await click(lid);
  await drag([-3,.42,1.47],[.63,1.23,-.02]);
  await click(lid);
  await click(run);
  assert.match(await page.locator('.im-gesture').innerText(),/غير متوازن/);
  await click(lid);
  await drag([-.96,.42,1.47],[.63,1.23,-1.12]);
  await gauge('التوازن','^متوازن$');
  await snap('V8-centrifuge-loaded');
  await click(lid);await click(run);
  await gauge('السرعة','^2000$');
  await page.waitForTimeout(500);
  await click(run);
  await gauge('السرعة','^0$');
  await gauge('فصل أول عينة','^[0-9]+\.[1-9]|^[1-9]');
  if(!soakSeconds){
    await drawer();await btn('سجّل الفصل').click();await btn('احفظ المحطة').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.spin);
    assert.equal(saved.results.length,1);assert.equal(saved.results[0].sample,'fine');
    await drawer();await snap('V8-centrifuge-measured');
  }
}
async function wetBench(){
  await enter('science',5);
  const target=(id,y)=>[scienceLocations[id][0],y,scienceLocations[id][1]];
  await click(target('gloves',.11));await drag(target('shelf',.77),target('bench',.05));
  await btn('الوضع الحر').click();
  await drawer();await setInput('حجم السكب mL',7);await drawer();
  await btn('اليد الافتراضية').click();
  await drag(target('water',.87),target('bench',.77));
  await gauge('حجم الكأس','^7$');
  await page.waitForTimeout(250);
  await snap('V8-liquid');
  if(!soakSeconds){
    await page.waitForTimeout(180);
    await drawer();await setInput('حجم السكب mL',30);await drawer();
    await drag(target('water',.87),target('bench',.77));
    await gauge('حجم الكأس','^(8|9|1[0-9]|2[0-9])$');
    await btn('أوقف السكب').click();
    await page.waitForTimeout(900);
    await drawer();await btn('احفظ الجلسة').click();
    const recorded=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.science);
    assert.ok(recorded.water>7&&recorded.water<37);
    assert.equal(recorded.bottles.water+recorded.water,100);
    console.log(engine,'interrupted pour',recorded.water,'mL in beaker,',recorded.bottles.water,'mL remaining');
    await drawer();await snap('V8-stopped-pour');
  }
}
async function combined(){
  await enter('circuit',4);
  const scene=breadboardScene(circuitStart(),{});
  const at=id=>scene.features.find(f=>f.id===id).at;
  const hole=id=>click(holePoint(id));
  await click(at('stock-W'));await hole('N1');await hole('V1');
  await click(at('stock-R'));await hole('P1');await hole('A2');
  await click(at('stock-R'));await hole('U1');await hole('B2');
  await drag(at('red'),holePoint('C2'));await drag(at('black'),holePoint('V2'));
  await click(at('scope'));
  await drawer();
  await page.getByLabel('سكك خرج المولّد').selectOption('aux');
  await setInput('تردد المولّد Hz',123);
  await setInput('سعة القمة V',2);
  await setInput('إزاحة DC V',1);
  await drawer();
  const scopeScene=breadboardScene({...circuitStart(),meter:'scope'},{});
  const tip=id=>scopeScene.features.find(f=>f.id===id).at;
  await drag(tip('red-b'),holePoint('U2'));await drag(tip('black-b'),holePoint('V3'));
  await click(at('power'));await click(at('signal-power'));
  await gauge('قناة B','^1.73205');
  await gauge('الراسم','^3.08221');
  await snap('V8-scope-dual');
  await drawer();await btn('جمّد الموجة').click();assert.equal(await btn('جمّد الموجة').getAttribute('aria-pressed'),'true');
  const downloaded=page.waitForEvent('download');
  await btn('نزّل نقاط الموجة').click();
  const trace=await downloaded;
  assert.equal(trace.suggestedFilename(),'iraq-lab-scope.csv');
  if(output)await trace.saveAs(output+'/V8-oscilloscope.csv');
}
async function restoreContext(){
  const supported=await page.evaluate(()=>{
    const ext=window.v8Context?.deref()?.getExtension('WEBGL_lose_context');
    if(!ext)return false;
    ext.loseContext();setTimeout(()=>ext.restoreContext(),1000);return true;
  });
  if(!supported)return;
  await page.waitForFunction(()=>document.querySelector('.im-canvas')?.dataset.engine==='2D fallback');
  await page.waitForFunction(()=>document.querySelector('.im-canvas')?.dataset.engine?.startsWith('Three'));
  await gauge('الملتيميتر','^3.3$');
  console.log(engine,'webgl restored while dense board retained');
}
try{
  if(!soakSeconds){
    await combined();await microscope();await centrifuge();await wetBench();
    await saveDense();await dense();await restoreContext();
  }else{
    await saveDense();
    const start=performance.now();
    let n=0;
    do{
      const key=['dense','microscope','centrifuge','wet'][n%4];
      await ({dense,microscope,centrifuge,wet:wetBench})[key]();
      if(n===0)await restoreContext();
      await page.locator('.im-camera select').selectOption(String(Math.floor(n/4)%4));
      console.log('soak',++n,key,Math.round((performance.now()-start)/1000),JSON.stringify(await stat()));
    }while(performance.now()-start<soakSeconds*1000);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,'V8 interactions complete');
}finally{
  const video=page.video();
  await page.close();
  if(video&&output)await video.saveAs(output+'/V8-operation.webm');
  await browser.close();
}

import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {camera} from '../app/immersive/space.mjs';
import {breadboardScene,scienceScene,holePoint} from '../app/immersive/models.mjs';
import {circuitStart,inspectCircuit} from '../app/immersive/breadboard.mjs';
import {scienceStart} from '../app/immersive/chemistry.mjs';

const require=createRequire(import.meta.url);
const playwright=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const engine=process.env.IRAQ_LAB_BROWSER||'chromium';
const browser=await playwright[engine].launch(engine==='chromium'&&process.env.IRAQ_LAB_BROWSER_PATH?
  {executablePath:process.env.IRAQ_LAB_BROWSER_PATH}:{});
const origin=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4177';
const output=process.env.IRAQ_LAB_EVIDENCE;
if(output)await mkdir(output,{recursive:true});
const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block',
  ...(output&&engine==='chromium'?{recordVideo:{dir:output,size:{width:1120,height:700}}}:{})});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.setDefaultTimeout(7000);
const cameraOptions={yaw:.28,pitch:.59,zoom:1,target:[0,.48,0]};
const board=circuitStart();
const lab=scienceStart();
let canvas;
async function enter(id,loaded=3){
  await page.goto(origin+'/#immersive/'+id);
  canvas=page.getByTestId(id+'-scene');
  await canvas.waitFor();
  await page.waitForFunction(n=>JSON.parse(document.querySelector('.im-canvas')?.dataset.renderInfo||'{}').loaded>=n,loaded);
}
async function position(at){
  const box=await canvas.boundingBox();
  const [width,height]=await canvas.evaluate(c=>[c.width,c.height]);
  const [x,y]=camera(width,height,cameraOptions).project(at);
  return [box.x+x*box.width/width,box.y+y*box.height/height];
}
const click=async at=>{await page.mouse.click(...await position(at));await page.waitForTimeout(120);};
const drag=async(a,b)=>{
  await page.mouse.move(...await position(a));await page.mouse.down();
  const [x,y]=await position(b);
  await page.mouse.move(x,y,{steps:8});await page.mouse.up();await page.waitForTimeout(120);
};
const gauge=async(label,value)=>{
  const cell=page.locator('.im-gauge').filter({hasText:label}).locator('strong');
  await page.waitForFunction(({label,value})=>[...document.querySelectorAll('.im-gauge')].some(g=>g.querySelector('span')?.textContent===label&&g.querySelector('strong')?.textContent===value),{label,value});
  assert.equal(await cell.first().innerText(),value);
};
const screenshot=async name=>{if(output)await page.screenshot({path:output+'/'+name+'.png'});};
try{
  await enter('circuit',4);
  await screenshot('V7-circuit');
  const scene=breadboardScene(board,inspectCircuit(board));
  const point=id=>scene.features.find(f=>f.id===id).at;
  const hole=id=>click(holePoint(id));
  await drag(point('stock-W'),holePoint('P1'));await hole('A2');
  await click(point('stock-R'));await hole('B2');await hole('A6');
  await click(point('stock-LED'));await hole('B6');await hole('A9');
  await click(point('stock-W'));await hole('B9');await hole('N8');
  await drag(point('red'),holePoint('D6'));await drag(point('black'),holePoint('N7'));
  await click(point('power'));await gauge('LED','ON');
  await gauge('الملتيميتر','2.07714');
  await screenshot('V7-circuit-measured');
  await drag(point('voltage-dial'),point('voltage-dial').map((v,i)=>i===0?v+.48:v));
  await gauge('DC','6');
  await click(point('read-meter'));
  assert.equal(await page.locator('.im-drawer').isVisible(),false);
  await page.locator('.im-hud [aria-expanded]').click();
  await page.getByRole('button',{name:'احفظ الجلسة'}).click();
  await page.reload();await gauge('LED','OFF');
  await page.locator('.im-hud [aria-expanded]').click();
  assert.match(await page.locator('.im-installed').innerText(),/R1.*B2.*A6/s);
  await page.locator('.im-hud [aria-expanded]').click();
  const dial=point('meter-dial');
  await drag(dial,[dial[0]+.48,dial[1],dial[2]]);
  assert.equal(await page.getByLabel('نمط القياس').inputValue(),'A');
  const part=breadboardScene(circuitStart('led',true),{}).features.find(f=>f.id==='part-w1').at;
  await drag(part,[part[0],part[1]+.65,part[2]]);
  await page.locator('.im-hud [aria-expanded]').click();
  await page.getByRole('button',{name:'احفظ الجلسة'}).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.circuit);
  assert.ok(saved.parts.find(p=>p.id==='w1').bend>.48);
  await page.locator('.im-hud [aria-expanded]').click();
  const bentPart=breadboardScene(saved,{}).features.find(f=>f.id==='part-w1').at;
  await click(bentPart);
  await canvas.press('Delete');
  assert.equal(await page.getByRole('button',{name:'أزل w1'}).count(),0);
  await page.getByRole('button',{name:'افرغ اللوحة'}).click();
  await click(point('signal-power'));
  await gauge('AC','50');
  await drag(point('signal-frequency'),point('signal-frequency').map((v,i)=>i===0?v+.48:v));
  await gauge('AC','100');
  await click(point('signal-wave'));
  await drag(point('red'),holePoint('P2'));await drag(point('black'),holePoint('N2'));
  const acValue=Number(await page.locator('.im-gauge').filter({hasText:'الملتيميتر'}).locator('strong').innerText());
  assert.ok(Math.abs(acValue-1)<.015);
  await click(point('scope'));
  await screenshot('V7-generator-measured');
  console.log(engine,'circuit built on canvas, V measured, dial dragged, session restored and generator tested');
  await enter('science',5);
  await screenshot('V7-science');
  const s=scienceScene(lab);
  const tool=id=>s.features.find(f=>f.id===id).at;
  const vessel=[-.32,.77,1.04];
  await click(tool('gloves'));
  await drag(tool('beaker'),tool('bench'));
  await drag(tool('pipette'),tool('sample'));
  await drag(tool('pipette'),vessel);
  await drag(tool('pipette'),tool('water')); // Incorrect until rinsed
  assert.match(await page.locator('.im-gesture').innerText(),/بقي أثر/);
  await drag(tool('pipette'),tool('rinse'));
  await drag(tool('pipette'),tool('water'));
  await drag(tool('pipette'),vessel);
  await drag(tool('probe'),vessel);
  await gauge('pH','3.30103');
  await screenshot('V7-science-measured');
  await click(tool('ph-read'));
  await page.getByRole('button',{name:'الوضع الحر',exact:true}).click();
  await drag(tool('water'),vessel);
  await gauge('حجم الكأس','30');
  await screenshot('V7-science-pour');
  await page.getByRole('button',{name:'اليد الافتراضية',exact:true}).click();
  await page.mouse.move(...await position(vessel));
  await page.mouse.down();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('.im-canvas').dataset.renderInfo).loaded>=6);
  await screenshot('V7-science-hand');
  await page.mouse.up();
  await page.getByRole('button',{name:'دوّر الأداة',exact:true}).click();
  await page.locator('.im-hud [aria-expanded]').click();
  await page.getByRole('button',{name:'احفظ الجلسة'}).click();
  const savedScience=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.science);
  assert.equal(savedScience.orientation.beaker,1);
  assert.equal(savedScience.bottles.water,80);
  await page.locator('.im-hud [aria-expanded]').click();
  await drag(vessel,tool('hotplate'));
  await click(tool('heat'));
  await gauge('الحرارة','30');
  await screenshot('V7-science-heated');
  const warmedVessel=[tool('hotplate')[0],.77+.62,tool('hotplate')[2]];
  await drag(warmedVessel,tool('scale'));
  await click(tool('tare'));
  await gauge('الميزان','0');
  await click(tool('mass'));
  await screenshot('V7-science-balance');
  await page.getByRole('button',{name:'منظور الطالب',exact:true}).click();
  await page.keyboard.down('KeyA');await page.waitForTimeout(360);await page.keyboard.up('KeyA');
  await screenshot('V7-science-first-person');
  console.log(engine,'science performed with pointer, error corrected, pH measured, bottle poured');
  assert.deepEqual(errors,[]);
  if(output){
    await page.goto(origin+'/#immersive/gallery');
    await page.getByRole('heading',{name:'3D Asset Gallery'}).waitFor();
    for(const id of ['supply','meter','scope','generator','ph','balance','beaker','hotplate']){
      await page.locator('select').selectOption(id);
      await page.waitForFunction(()=>JSON.parse(document.querySelector('.im-canvas').dataset.renderInfo||'{}').loaded===1);
      await page.waitForTimeout(160);
      await page.locator('.im-canvas').screenshot({path:output+'/'+id+'.png'});
    }
  }
}finally{
  const video=page.video();
  await page.close();
  if(video&&output)await video.saveAs(output+'/V7-operation.webm');
  await browser.close();
}

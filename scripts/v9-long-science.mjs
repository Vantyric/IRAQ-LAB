import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
const origin=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4181';
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/#immersive/spin');
  const build=await page.evaluate(()=>fetch('./build.json').then(r=>r.json()));
  const btn=name=>page.getByRole('button',{name,exact:true});
  await btn('الأدوات والتعليمات').click();
  await btn('الغطاء').click();
  await page.getByLabel('موضع 1',{exact:true}).selectOption('coarse');
  await page.getByLabel('موضع 3',{exact:true}).selectOption('fine');
  await page.getByLabel('سرعة الدوران',{exact:true}).selectOption('4000');
  await page.getByLabel('الزمن الافتراضي',{exact:true}).selectOption('90');
  await btn('الغطاء').click();
  await btn('ابدأ').click();
  const started=performance.now();
  await btn('الغطاء').click();
  await page.getByText('أوقف الدوران وافتح الغطاء أولاً.',{exact:true}).last().waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('.im-gauge')].some(row=>
    row.querySelector('span')?.textContent==='الزمن'&&row.querySelector('strong')?.textContent==='90.0'),null,{timeout:45000});
  const realSeconds=(performance.now()-started)/1000;
  await btn('سجّل الفصل').click();
  await btn('احفظ المحطة').click();
  await page.reload();
  const recovery=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')).immersive.spin);
  assert.equal(recovery.running,false);assert.equal(recovery.elapsed,90);assert.equal(recovery.results.length,2);
  const fraction=radius=>{
    const rpm=4000,omega=2*Math.PI*rpm/60,outer=.08,inner=.066,elapsed=90;
    const rate=2*radius*radius*260*omega*omega/(9*.001);
    return Math.min(1,outer*(-Math.expm1(-rate*elapsed))/(outer-inner));
  };
  assert.equal(recovery.results[0].fraction,1);
  assert.ok(Math.abs(recovery.results[1].fraction-fraction(.30e-6))<1e-12);
  await btn('الأدوات والتعليمات').click();
  const charts=page.getByRole('img',{name:/4000 RPM/});
  assert.equal(await charts.count(),2);
  const output=process.env.IRAQ_LAB_EVIDENCE;
  if(output)await page.screenshot({path:join(output,'V9-separation-90s.png')});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({build,virtualSeconds:recovery.elapsed,realSeconds,speedRPM:recovery.rpm,
    achievedNaturalStop:true,results:recovery.results,errors},null,2));
}finally{await browser.close();}

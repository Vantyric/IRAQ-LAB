import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({executablePath:process.env.IRAQ_LAB_BROWSER_PATH});
const older=process.env.IRAQ_LAB_BASELINE||'http://127.0.0.1:4182';
const candidate=process.env.IRAQ_LAB_ORIGIN||'http://127.0.0.1:4181';
try{
  const page=await browser.newPage({viewport:{width:1280,height:840},serviceWorkers:'block'});
  await page.goto(older+'/#settings');
  const from=await page.evaluate(async()=>{
    const {initial,writeStore}=await import('./app/storage.mjs');
    const {circuitStart,applyCircuit}=await import('./app/immersive/breadboard.mjs');
    const {scienceStart,applyScience}=await import('./app/immersive/chemistry.mjs');
    const {opticsStart,changeOptics,spinStart}=await import('./app/immersive/bench-instruments.mjs');
    let circuit={...circuitStart('divider',true),guided:false,probe:{red:'D5',black:'N2'}};
    for(const kind of ['power','record'])circuit=applyCircuit(circuit,{kind}).state;
    let optics=opticsStart();
    for(const action of [{kind:'slide',sample:'plant'},{kind:'objective',lens:40},{kind:'note',value:'V8 plant sample'},{kind:'capture'}])
      optics=changeOptics(optics,action);
    const wet={...scienceStart(),guided:false,ppe:true,beaker:'bench'};
    const science=applyScience(wet,{kind:'pour',tool:'water',target:'beaker',volume:7}).state;
    writeStore(localStorage,{...initial(),notes:'Local migration fixture',immersive:{circuit,optics,science,spin:spinStart()}});
    return fetch('./build.json').then(r=>r.json());
  });
  assert.equal(from.sha256,'5908d3c65f91a0453322fee0712d39dc459b3f08c947409cb3bc3ba973a16fd6');
  await page.reload();
  const downloading=page.waitForEvent('download');
  await page.getByRole('button',{name:'تنزيل نسخة JSON',exact:true}).click();
  const archive=await downloading;
  await page.goto(candidate+'/#settings');
  page.once('dialog',dialog=>dialog.accept());
  await page.getByLabel('استعادة نسخة JSON',{exact:true}).setInputFiles(await archive.path());
  await page.getByText('تمت استعادة البيانات.',{exact:true}).waitFor();
  const to=await page.evaluate(()=>fetch('./build.json').then(r=>r.json()));
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('iraq-lab:v1')));
  assert.equal(data.version,1);assert.equal(data.notes,'Local migration fixture');
  assert.equal(data.immersive.circuit.power,false);
  assert.equal(data.immersive.circuit.parts.length,4);
  assert.ok(Math.abs(data.immersive.circuit.readings[0].value-10/3)<1e-7);
  assert.equal(data.immersive.optics.observations[0].note,'V8 plant sample');
  assert.equal(data.immersive.science.water,7);
  await page.goto(candidate+'/#immersive/optics');
  await page.waitForFunction(()=>document.querySelector('.im-gauge strong')?.textContent==='400');
  console.log(JSON.stringify({from,to,roomsRestored:Object.keys(data.immersive),partsRestored:data.immersive.circuit.parts.length,
    priorReading:data.immersive.circuit.readings[0].value,litresRestored:data.immersive.science.water/1000,dependentFieldsPreserved:true},null,2));
}finally{await browser.close();}

import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const pw=require(process.env.IRAQ_LAB_PLAYWRIGHT||'playwright');
const dir=await mkdtemp(join(tmpdir(),'iraq-lab-classroom-'));
const adminSecret=randomBytes(24).toString('hex');
const teacherSecret=randomBytes(24).toString('hex');
const studentSecret=randomBytes(24).toString('hex');
const trace={flows:[],errors:[]};
let browser;
const server=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url))],
  {env:{...process.env,IRAQ_LAB_PORT:'0',IRAQ_LAB_SCHOOL:'1',IRAQ_LAB_DB_DIR:dir,IRAQ_LAB_ADMIN_PASSWORD:adminSecret},stdio:['ignore','pipe','pipe']});
try{
  const origin=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Local server startup timed out')),8000);
    server.once('error',error=>{clearTimeout(timeout);reject(error);});
    server.once('exit',()=>{clearTimeout(timeout);reject(new Error('Local server exited unexpectedly'));});
    server.stdout.on('data',line=>{
      const local=String(line).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if(local){clearTimeout(timeout);resolve(local);}
    });
  });
  const shell=await fetch(origin);
  trace.build=await (await fetch(origin+'/build.json')).json();
  assert.match(shell.headers.get('content-security-policy'),/script-src 'self'/);
  assert.equal(shell.headers.get('x-content-type-options'),'nosniff');
  const state=await fetch(origin+'/api/dashboard');
  assert.equal(state.status,401);
  const browserPath=process.env.IRAQ_LAB_BROWSER_PATH||undefined;
  browser=await pw.chromium.launch({executablePath:browserPath});
  const page=await browser.newPage();
  page.on('pageerror',error=>trace.errors.push(error.message));
  page.on('console',event=>{if(event.type()==='error'&&!event.text().includes('status of 401'))trace.errors.push(event.text());});
  page.on('response',response=>{if(response.url().includes('/api/'))trace.lastResponse={route:response.url().split('/api/').at(-1),status:response.status()};});
  const submit=(name)=>page.getByRole('button',{name,exact:true}).click();
  async function login(name,password){
    try{await page.getByRole('heading',{name:'Classroom sign-in'}).waitFor({timeout:4000});}
    catch(error){console.log({state:await page.locator('main').innerText(),errors:trace.errors,lastResponse:trace.lastResponse});throw error;}
    await page.getByLabel('Username',{exact:true}).fill(name);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await submit('Sign in');
    await page.getByRole('heading',{name:new RegExp('^'+name+' ·')}).waitFor();
  }
  async function logout(){
    await submit('Sign out');
    await page.getByRole('heading',{name:'Classroom sign-in'}).waitFor();
  }
  await page.goto(origin+'/#school');
  await page.getByRole('button',{name:'English',exact:true}).click();
  await login('admin',adminSecret);
  await page.getByLabel('Department',{exact:true}).first().fill('Science');
  await submit('Create department');
  await page.getByText('Science',{exact:true}).first().waitFor();
  for(const [name,role,password] of [['teacher_qa','teacher',teacherSecret],['student_qa','student',studentSecret]]){
    await page.getByLabel('Username',{exact:true}).fill(name);
    await page.getByLabel('Password',{exact:true}).fill(password);
    await page.getByLabel('Role',{exact:true}).selectOption(role);
    await submit('Create account');
    await page.getByRole('cell',{name,exact:true}).waitFor();
  }
  await page.getByLabel('Class title',{exact:true}).fill('Foundation A');
  await page.getByLabel('Teacher',{exact:true}).selectOption({label:'teacher_qa'});
  await page.getByLabel('Department',{exact:true}).last().selectOption({label:'Science'});
  await submit('Create class');
  await page.getByRole('cell',{name:'Foundation A'}).waitFor();
  trace.flows.push('admin signs in and creates department, accounts and classroom');
  await logout();
  await login('teacher_qa',teacherSecret);
  await page.getByLabel('Class',{exact:true}).first().selectOption({label:'Foundation A'});
  await page.getByLabel('Student username').fill('student_qa');
  await submit('Enroll student');
  await page.getByRole('cell',{name:'student_qa'}).waitFor();
  await page.getByLabel('Class',{exact:true}).last().selectOption({label:'Foundation A'});
  await page.getByLabel('Title',{exact:true}).fill('Ohm law assignment');
  await page.getByLabel('Experiment',{exact:true}).selectOption('ohm');
  await page.getByLabel('Instructions',{exact:true}).fill('Vary the input twice.');
  await submit('Create assignment');
  await page.getByRole('cell',{name:'Ohm law assignment'}).waitFor();
  await logout();
  await login('student_qa',studentSecret);
  await page.getByRole('heading',{name:'Ohm law assignment'}).waitFor();
  await page.getByLabel('Report text').fill('12 V / 6 Ω = 2 A');
  const submitted=page.waitForResponse(response=>response.url().endsWith('/api/submit'));
  await submit('Submit report');
  assert.equal((await submitted).status(),200);
  await page.getByText('Change saved.',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Report text').inputValue(),'12 V / 6 Ω = 2 A');
  await logout();
  await login('teacher_qa',teacherSecret);
  await page.getByText('12 V / 6 Ω = 2 A',{exact:true}).waitFor();
  await page.getByLabel('Score out of 100').fill('96');
  await page.getByLabel('Feedback',{exact:true}).fill('Measured values correct.');
  const graded=page.waitForResponse(response=>response.url().endsWith('/api/grade'));
  await submit('Save grade');
  assert.equal((await graded).status(),200);
  await page.getByText('Change saved.',{exact:true}).waitFor();
  await logout();
  await login('student_qa',studentSecret);
  await page.getByText('96 / 100',{exact:true}).waitFor();
  await page.getByText('Measured values correct.',{exact:true}).waitFor();
  trace.flows.push('teacher enrolls and assigns; student submits; teacher grades; student receives grade');
  const output=process.env.IRAQ_LAB_QA_OUTPUT||'../qa';
  await mkdir(output,{recursive:true});
  await page.screenshot({path:join(output,'classroom-en.png')});
  assert.equal(trace.errors.length,0,JSON.stringify(trace.errors));
  await writeFile(join(output,'classroom-results.json'),JSON.stringify(trace,null,2)+'\n');
}finally{
  await browser?.close();
  server.kill();
  await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)resolve();else server.once('close',resolve);});
  await rm(dir,{recursive:true,force:true});
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {randomBytes} from 'node:crypto';
import {createSchool} from '../scripts/school-api.mjs';

const origin='http://127.0.0.1:4173';
function request(handler,action,{data,cookie,crossSite=false,method}={}) {
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
  req.method=method??(data?'POST':'GET');
  req.headers={host:'127.0.0.1:4173',cookie,origin:crossSite?'http://example.test':origin,
    'content-type':'application/json'};
  const headers={};
  const res={
    setHeader:(key,value)=>{headers[key]=value;},
    writeHead:(status)=>{headers.status=status;return res;},
    end:body=>{headers.body=JSON.parse(body);}
  };
  return handler(req,res,'/api/'+action).then(()=>headers);
}
const pw=()=>randomBytes(24).toString('base64url');

test('SQLite classroom roles, enrollment, submissions, grading, origin checks and restart',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'iraq-lab-test-'));
  const password=pw();
  process.env.IRAQ_LAB_ADMIN_PASSWORD=password;
  let api;
  try{
    api=createSchool(folder);
    assert.equal((await request(api,'dashboard')).status,401);
    assert.equal((await request(api,'status')).status,200);
    const login=async(name,password)=>{
      const res=await request(api,'login',{data:{name,password}});
      assert.equal(res.status,200,JSON.stringify(res.body));
      assert.match(res['Set-Cookie'],/HttpOnly; SameSite=Strict/);
      return res['Set-Cookie'].split(';')[0];
    };
    const admin=await login('admin',password);
    const teacherPass=pw(),studentPass=pw(),outsiderPass=pw();
    const post=async(action,cookie,data,status=200)=>{
      const res=await request(api,action,{cookie,data});
      assert.equal(res.status,status,JSON.stringify(res.body));
      return res.body;
    };
    for(const [name,role,password] of [['teacher1','teacher',teacherPass],['teacher2','teacher',teacherPass],
      ['student1','student',studentPass],['outsider','student',outsiderPass]]){
      await post('users',admin,{name,role,password});
    }
    await post('departments',admin,{title:'Physics'});
    await post('departments',admin,{title:'Physics'},409);
    const dashboard=async(cookie)=>(await request(api,'dashboard',{cookie})).body;
    const db=await dashboard(admin);
    assert.equal(db.users.length,5);
    assert.ok(db.users.every(user=>!Object.hasOwn(user,'hash')));
    const byName=name=>db.users.find(u=>u.name===name).id;
    await post('classes',admin,{title:'Class A',teacher:byName('teacher1'),department:db.departments[0].id});
    const room=(await dashboard(admin)).classes[0].id;
    const teacher=await login('teacher1',teacherPass);
    const other=await login('teacher2',teacherPass);
    const student=await login('student1',studentPass);
    const outsider=await login('outsider',outsiderPass);
    assert.equal((await request(api,'departments',{cookie:admin,data:{title:'Blocked'},crossSite:true})).status,403);
    assert.equal((await request(api,'dashboard',{cookie:student+'junk'})).status,401);
    assert.equal(Object.hasOwn(await dashboard(teacher),'students'),false);
    await post('members',other,{class:room,student:'outsider'},404);
    await post('members',teacher,{class:room,student:'student1'});
    await post('tasks',teacher,{class:room,model:'ohm',title:'Ohm lab',instructions:'Record two readings.'});
    const task=(await dashboard(student)).tasks[0].id;
    assert.equal((await dashboard(outsider)).tasks.length,0);
    await post('submit',outsider,{task,result:'No authorization'},404);
    await post('users',student,{name:'blocked',password:pw(),role:'teacher'},403);
    await post('submit',student,{task,result:'Two readings'});
    const submission=(await dashboard(teacher)).submissions[0].id;
    await post('grade',other,{submission,score:100,feedback:'Outside class'},404);
    await post('grade',teacher,{submission,score:101,feedback:'Outside bounds'},400);
    await post('grade',teacher,{submission,score:94,feedback:'Good references'});
    assert.equal((await dashboard(student)).tasks[0].score,94);
    await post('submit',student,{task,result:'Cannot edit now'},409);
    await post('logout',student,{});
    assert.equal((await request(api,'dashboard',{cookie:student})).status,401);
    const latestStudent=await login('student1',studentPass);
    await post('deactivate',admin,{user:byName('student1')});
    assert.equal((await request(api,'dashboard',{cookie:latestStudent})).status,401);
    assert.equal((await request(api,'login',{data:{name:'student1',password:studentPass}})).status,401);
    api.close();delete process.env.IRAQ_LAB_ADMIN_PASSWORD;
    api=createSchool(folder);
    assert.equal((await dashboard(teacher)).submissions[0].score,94);
    assert.equal((await dashboard(admin)).audit.filter(row=>row.action==='report_graded').length,1);
  }finally{
    api?.close();delete process.env.IRAQ_LAB_ADMIN_PASSWORD;
    await rm(folder,{recursive:true,force:true});
  }
});

test('institution instances use independent SQLite sessions and Secure HTTPS cookies',async()=>{
  const a=await mkdtemp(join(tmpdir(),'iraq-lab-school-a-'));
  const b=await mkdtemp(join(tmpdir(),'iraq-lab-school-b-'));
  const service=[];
  const leftKey=pw(),rightKey=pw();
  try{
    process.env.IRAQ_LAB_ADMIN_PASSWORD=leftKey;
    service.push(createSchool(a));
    process.env.IRAQ_LAB_ADMIN_PASSWORD=rightKey;
    service.push(createSchool(b));
    const host='classroom.local:8443';
    async function https(handler,key,data,cookie){
      const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
      req.method=data?'POST':'GET';
      req.headers={host,origin:'https://'+host,'content-type':'application/json',cookie};
      Object.defineProperty(req,'socket',{value:{encrypted:true}});
      const result={};
      const res={setHeader(name,value){result[name]=value;},writeHead(code){result.code=code;return this;},end(body){result.body=JSON.parse(body);}};
      await handler(req,res,'/api/'+key);return result;
    }
    const left=await https(service[0],'login',{name:'admin',password:leftKey});
    assert.equal(left.code,200);
    assert.match(left['Set-Cookie'],/; Secure$/);
    const cookie=left['Set-Cookie'].split(';')[0];
    assert.equal((await https(service[0],'departments',{title:'Institution A'},cookie)).code,200);
    assert.equal((await https(service[1],'dashboard',null,cookie)).code,401);
    assert.equal((await https(service[1],'login',{name:'admin',password:leftKey})).code,401);
    const right=await https(service[1],'login',{name:'admin',password:rightKey});
    assert.equal((await https(service[1],'dashboard',null,right['Set-Cookie'].split(';')[0])).body.departments.length,0);
    assert.equal((await https(service[0],'dashboard',null,cookie)).body.departments.length,1);
  }finally{
    for(const item of service)item.close();
    delete process.env.IRAQ_LAB_ADMIN_PASSWORD;
    await Promise.all([a,b].map(path=>rm(path,{recursive:true,force:true})));
  }
});

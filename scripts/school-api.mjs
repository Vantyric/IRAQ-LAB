import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,chmodSync} from 'node:fs';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {resolve,join} from 'node:path';
import {modelById} from '../app/catalog/index.mjs';

const SHIFTS=8*60*60;
const cookieName='iraqlab_school';
const fail=(status,code)=>Object.assign(new Error(code),{status});
const token=()=>randomBytes(32).toString('base64url');
const now=()=>Math.floor(Date.now()/1000);
function passwordHash(password,salt=randomBytes(24).toString('hex')){
  return salt+':'+scryptSync(password,salt,64).toString('hex');
}
function passwordOK(password,hash){
  const [salt]=hash.split(':');
  return timingSafeEqual(Buffer.from(hash),Buffer.from(passwordHash(password,salt)));
}
function loginFields(body){
  const name=field(body.name,3,40).toLowerCase();
  const password=field(body.password,12,128,false);
  if(!/^[a-z][a-z0-9._-]+$/.test(name))throw fail(400,'invalid_name');
  return [name,password];
}
function field(text,min,max,trim=true){
  if(typeof text!=='string')throw fail(400,'invalid_input');
  const value=trim?text.trim():text;
  if(value.length<min||value.length>max)throw fail(400,'invalid_input');
  return value;
}
function id(value){
  if(!Number.isSafeInteger(value)||value<=0)throw fail(400,'invalid_id');
  return value;
}
function json(req){
  if((req.headers['content-type']||'').split(';')[0]!=='application/json')throw fail(415,'json_required');
  return new Promise((resolve,reject)=>{
    let size=0;
    const content=[];
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size>32_768){reject(fail(413,'too_large'));return;}
      content.push(chunk);
    });
    req.on('error',reject);
    req.on('end',()=>{
      if(size>32_768)return;
      try{
        const value=JSON.parse(Buffer.concat(content).toString('utf8'));
        if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();
        resolve(value);
      }catch{reject(fail(400,'invalid_json'));}
    });
  });
}
export function createSchool(folder=process.env.IRAQ_LAB_DB_DIR??'local-data'){
  const base=resolve(folder);
  mkdirSync(base,{recursive:true,mode:0o700});
  const file=join(base,'school.sqlite');
  const db=new DatabaseSync(file);
  chmodSync(file,0o600);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=2500;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')), active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expiry INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS departments(id INTEGER PRIMARY KEY, title TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY, department_id INTEGER NOT NULL REFERENCES departments(id), teacher_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS members(class_id INTEGER NOT NULL REFERENCES classes(id), student_id INTEGER NOT NULL REFERENCES users(id), PRIMARY KEY(class_id,student_id));
    CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id), model TEXT NOT NULL, title TEXT NOT NULL, instructions TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS submissions(id INTEGER PRIMARY KEY, task_id INTEGER NOT NULL REFERENCES tasks(id), student_id INTEGER NOT NULL REFERENCES users(id), result TEXT NOT NULL, at INTEGER NOT NULL, score INTEGER, feedback TEXT, UNIQUE(task_id,student_id));
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL, target INTEGER NOT NULL, at INTEGER NOT NULL);
  `);
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const change=(sql,...args)=>db.prepare(sql).run(...args);
  const boot=process.env.IRAQ_LAB_ADMIN_PASSWORD;
  if(!get("SELECT id FROM users WHERE role='admin'")){
    if(typeof boot!=='string'||boot.length<16||boot.length>128){
      db.close();throw new Error('Set IRAQ_LAB_ADMIN_PASSWORD (16–128 characters) to initialize classroom mode.');
    }
    change("INSERT INTO users(name,hash,role) VALUES('admin',?,'admin')",passwordHash(boot));
  }
  const dummy=passwordHash(token());
  let attempts=[];
  const transaction=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value;}
    catch(error){db.exec('ROLLBACK');throw error;}
  };
  const digest=value=>scryptSync(value,'iraq-lab session token v1',32,{N:1024}).toString('hex');
  const flag=(value,max=SHIFTS,secure=false)=>cookieName+'='+value+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+max+(secure?'; Secure':'');
  const audit=(user,action,target)=>change('INSERT INTO audit(actor,action,target,at) VALUES(?,?,?,?)',user.id,action,target,now());
  const role=(user,...allowed)=>{if(!allowed.includes(user.role))throw fail(403,'forbidden');};
  const ownedClass=(user,key)=>get('SELECT id FROM classes WHERE id=? AND teacher_id=?',key,user.id);
  function snapshot(user){
    if(user.role==='admin')return{
      user,departments:all('SELECT id,title FROM departments ORDER BY title LIMIT 500'),
      users:all('SELECT id,name,role,active FROM users ORDER BY role,name LIMIT 500'),
      classes:all('SELECT c.id,c.title,d.title department,u.name teacher FROM classes c JOIN departments d ON c.department_id=d.id JOIN users u ON c.teacher_id=u.id ORDER BY c.id DESC LIMIT 500'),
      audit:all('SELECT a.action,a.target,a.at,u.name FROM audit a JOIN users u ON a.actor=u.id ORDER BY a.id DESC LIMIT 50')
    };
    if(user.role==='teacher')return{
      user,classes:all('SELECT id,title FROM classes WHERE teacher_id=? ORDER BY id DESC LIMIT 500',user.id),
      members:all('SELECT m.class_id,u.id,u.name FROM members m JOIN users u ON m.student_id=u.id JOIN classes c ON m.class_id=c.id WHERE c.teacher_id=? AND u.active=1 ORDER BY u.name LIMIT 1000',user.id),
      tasks:all('SELECT t.id,t.class_id,t.model,t.title,t.instructions FROM tasks t JOIN classes c ON t.class_id=c.id WHERE c.teacher_id=? ORDER BY t.id DESC LIMIT 500',user.id),
      submissions:all('SELECT s.id,s.task_id,t.title,u.name student,s.result,s.at,s.score,s.feedback FROM submissions s JOIN tasks t ON s.task_id=t.id JOIN classes c ON t.class_id=c.id JOIN users u ON s.student_id=u.id WHERE c.teacher_id=? ORDER BY s.at DESC LIMIT 500',user.id)
    };
    return {
      user,classes:all('SELECT c.id,c.title FROM classes c JOIN members m ON c.id=m.class_id WHERE m.student_id=? ORDER BY c.id DESC LIMIT 500',user.id),
      tasks:all('SELECT t.id,t.model,t.title,t.instructions,c.title class_title,s.result,s.score,s.feedback FROM tasks t JOIN classes c ON t.class_id=c.id JOIN members m ON m.class_id=c.id LEFT JOIN submissions s ON s.task_id=t.id AND s.student_id=m.student_id WHERE m.student_id=? ORDER BY t.id DESC LIMIT 500',user.id)
    };
  }
  function mutate(key,user,body){
    switch(key){
      case 'users': {
        role(user,'admin');const [name,password]=loginFields(body);
        if(!['teacher','student'].includes(body.role))throw fail(400,'invalid_role');
        if(get('SELECT id FROM users WHERE name=?',name))throw fail(409,'duplicate');
        const created=change('INSERT INTO users(name,hash,role) VALUES(?,?,?)',name,passwordHash(password),body.role).lastInsertRowid;
        audit(user,'user_created',created);
        return;
      }
      case 'deactivate': {
        role(user,'admin');
        const target=id(body.user);
        if(!change("UPDATE users SET active=0 WHERE id=? AND role<>'admin' AND active=1",target).changes)throw fail(404,'missing');
        change('DELETE FROM sessions WHERE user_id=?',target);audit(user,'user_deactivated',target);return;
      }
      case 'departments': {
        role(user,'admin');const title=field(body.title,2,100);
        if(get('SELECT id FROM departments WHERE title=?',title))throw fail(409,'duplicate');
        audit(user,'department_created',change('INSERT INTO departments(title) VALUES(?)',title).lastInsertRowid);
        return;
      }
      case 'classes': {
        role(user,'admin');
        const teacher=id(body.teacher),department=id(body.department),title=field(body.title,2,100);
        if(!get("SELECT id FROM users WHERE id=? AND role='teacher' AND active=1",teacher)||
          !get('SELECT id FROM departments WHERE id=?',department))throw fail(404,'missing');
        audit(user,'class_created',change('INSERT INTO classes(department_id,teacher_id,title) VALUES(?,?,?)',department,teacher,title).lastInsertRowid);
        return;
      }
      case 'members': {
        role(user,'teacher');const classId=id(body.class),username=field(body.student,3,40).toLowerCase();
        if(!ownedClass(user,classId))throw fail(404,'missing');
        const student=get("SELECT id FROM users WHERE name=? AND role='student' AND active=1",username);
        if(!student)throw fail(404,'missing');
        if(change('INSERT OR IGNORE INTO members(class_id,student_id) VALUES(?,?)',classId,student.id).changes)audit(user,'student_enrolled',student.id);
        return;
      }
      case 'tasks': {
        role(user,'teacher');const classId=id(body.class);
        if(!ownedClass(user,classId)||!modelById.has(body.model))throw fail(404,'missing');
        const created=change('INSERT INTO tasks(class_id,model,title,instructions) VALUES(?,?,?,?)',
          classId,body.model,field(body.title,2,120),field(body.instructions,0,2500)).lastInsertRowid;
        audit(user,'task_created',created);
        return;
      }
      case 'submit': {
        role(user,'student');const task=id(body.task);
        if(!get('SELECT t.id FROM tasks t JOIN members m ON t.class_id=m.class_id WHERE t.id=? AND m.student_id=?',task,user.id))throw fail(404,'missing');
        if(get('SELECT id FROM submissions WHERE task_id=? AND student_id=? AND score IS NOT NULL',task,user.id))throw fail(409,'graded');
        change(`INSERT INTO submissions(task_id,student_id,result,at) VALUES(?,?,?,?)
          ON CONFLICT(task_id,student_id) DO UPDATE SET result=excluded.result,at=excluded.at`,task,user.id,field(body.result,1,7500),now());
        audit(user,'report_submitted',task);return;
      }
      case 'grade': {
        role(user,'teacher');const target=id(body.submission),score=body.score;
        if(!Number.isInteger(score)||score<0||score>100)throw fail(400,'invalid_score');
        if(!get('SELECT s.id FROM submissions s JOIN tasks t ON s.task_id=t.id JOIN classes c ON t.class_id=c.id WHERE s.id=? AND c.teacher_id=?',target,user.id))throw fail(404,'missing');
        change('UPDATE submissions SET score=?,feedback=? WHERE id=?',score,field(body.feedback,0,2500),target);
        audit(user,'report_graded',target);return;
      }
      default:throw fail(404,'missing');
    }
  }
  const handler=async(req,res,path)=>{
    const send=(status,data)=>res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'}).end(JSON.stringify(data));
    try{
      if(req.method!=='GET'&&req.method!=='POST')throw fail(405,'method');
      const method=req.method;
      const key=path.slice('/api/'.length);
      const secure=req.socket?.encrypted===true;
      if(method==='POST'&&(req.headers.origin!==(secure?'https://':'http://')+req.headers.host||
          (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')))throw fail(403,'origin');
      const body=method==='POST'?await json(req):null;
      const raw=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
      const hashed=typeof raw==='string'&&/^[\w-]{43}$/.test(raw)?digest(raw):null;
      if(key==='status'&&method==='GET')return send(200,{enabled:true});
      if(key==='login'&&method==='POST'){
        const [name,password]=loginFields(body);
        attempts=attempts.filter(x=>x.at>now()-300);
        if(attempts.length>=50||attempts.filter(x=>x.name===name).length>=8)throw fail(429,'try_later');
        const row=get('SELECT id,hash,active FROM users WHERE name=?',name);
        if(!passwordOK(password,row?.hash??dummy)||!row?.active){
          attempts.push({name,at:now()});throw fail(401,'login_failed');
        }
        attempts=attempts.filter(x=>x.name!==name);
        const value=token();
        transaction(()=>{
          change('DELETE FROM sessions WHERE expiry<=? OR digest=?',now(),hashed);
          change('INSERT INTO sessions(digest,user_id,expiry) VALUES(?,?,?)',digest(value),row.id,now()+SHIFTS);
        });
        res.setHeader('Set-Cookie',flag(value,SHIFTS,secure));return send(200,{ok:true});
      }
      const user=hashed?get('SELECT u.id,u.name,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.digest=? AND s.expiry>? AND u.active=1',hashed,now()):null;
      if(!user)throw fail(401,'login_required');
      if(key==='logout'&&method==='POST'){
        change('DELETE FROM sessions WHERE digest=?',hashed);
        res.setHeader('Set-Cookie',flag('',0,secure));return send(200,{ok:true});
      }
      if(key==='dashboard'&&method==='GET')return send(200,snapshot(user));
      if(method==='POST'){transaction(()=>mutate(key,user,body));return send(200,{ok:true});}
      throw fail(404,'missing');
    }catch(error){
      if(!error.status)console.error('Classroom request failed:',error.name,error.code||'');
      return send(error.status??500,{error:error.status?error.message:'internal'});
    }
  };
  handler.close=()=>db.close();
  return handler;
}

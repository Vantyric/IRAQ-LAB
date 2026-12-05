import {test} from 'node:test';
import assert from 'node:assert/strict';
import {graphTemplate,prepareGraph,verifyGraph} from '../app/omega/science-graph.mjs';
import {procedures} from '../app/omega/procedures.mjs';
import {oscillator,pendulum,projectile,lensState,orbitState,project3d} from '../app/omega/mechanics.mjs';
import {modelById} from '../app/catalog/index.mjs';
import {generateAssessment,gradeAssessment} from '../app/omega/assessment.mjs';
import {retrieve,scienceEvidence} from '../app/omega/retrieval.mjs';
import {checkBackup,initial} from '../app/storage.mjs';
import {serverConfig} from '../scripts/server-config.mjs';
import {createAssistant} from '../scripts/assistant-api.mjs';
import {Readable} from 'node:stream';

const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
test('scientific graph with two formula nodes respects topology, connections and domains',()=>{
  const draft=graphTemplate();
  draft.nodes.reverse();
  const run=prepareGraph(draft);
  close(run().result,2);
  close(run({extension:.4}).result,8);
  close(run().results.get('force'),20);
  assert.throws(()=>run({stiffness:-1}),/range/);
  assert.throws(()=>verifyGraph({...draft,edges:[...draft.edges,{from:'energy',to:'force',port:'d'}]}),/cycle/);
  assert.throws(()=>verifyGraph({...draft,edges:[...draft.edges,{from:'energy',to:'force',port:'a'}]}),/occupied/);
  assert.throws(()=>prepareGraph({...draft,nodes:draft.nodes.map(x=>x.kind==='formula'?{...x,expression:'globalThis.fetch(1)'}:x)}));
});
test('optional graph data restore preserves old v1 backups and validates lineage',()=>{
  const old={...initial()};delete old.graphs;delete old.circuits;
  assert.deepEqual(checkBackup(old).graphs,[]);
  assert.deepEqual(checkBackup(old).circuits,[]);
  const graph=graphTemplate(),before={...graph,title:'Earlier'};
  assert.equal(checkBackup({...old,graphs:[{graph,versions:[before]}]}).graphs[0].versions[0].title,'Earlier');
  assert.throws(()=>checkBackup({...old,graphs:[{graph,versions:[{...before,id:'other'}]}]}));
});
test('separate practical routes use catalog models and return finite instrument measurements',()=>{
  for(const bench of Object.values(procedures)){
    assert.ok(modelById.has(bench.model));
    const values=Object.fromEntries(bench.controls.map(field=>[field.key,field.value]));
    for(const time of [0,bench.limits(values)/2,bench.limits(values)]){
      const result=bench.read(time,values);
      for(const [key] of bench.columns)assert.ok(Number.isFinite(result[key]));
    }
  }
});
test('pendulum gate spacing, projectile apex and thin lens match independent references',()=>{
  const period=2*Math.PI/Math.sqrt(9.80665);
  close(pendulum(period/4).x,0);
  close(pendulum(1.25*period).x,0);
  const value=projectile(999);
  close(value.x,400/9.80665);
  close(value.y,0);
  close(projectile(value.flight/2).y,100/9.80665);
  close(lensState({object:30,focal:10,screen:15}).blur,0);
});
test('oscillator remains numerically finite under long time and all damping regimes',()=>{
  const base={mass:1,spring:4,length:.2};
  for(const damping of [0,.1,4,7,20]){
    let previous=Infinity;
    for(let i=0;i<4000;i++){
      const result=oscillator(i/40,{...base,damping});
      assert.ok(Number.isFinite(result.x)&&result.energy<=previous+1e-12);
      previous=result.energy;
    }
  }
});
test('elliptical 3D orbit conserves specific energy, perspective does not affect physics',()=>{
  const params={axis:2,ecc:.7,inclination:62};
  const start=orbitState(0,params);
  close(start.radius,.6);
  const far=orbitState(start.period/2,params);
  close(far.radius,3.4);
  assert.ok(start.speed>far.speed);
  for(let i=0;i<1200;i++){
    const value=orbitState(start.period*i/1200,params);
    close(Math.hypot(value.x,value.y,value.z),value.radius);
    close(value.speed**2/2-4*Math.PI**2/value.radius,-2*Math.PI**2/params.axis);
  }
  const quarter=orbitState(start.period/4,params);
  assert.ok(Math.abs(quarter.z)>.01);
  assert.notDeepEqual(project3d([quarter.x,quarter.y,quarter.z]),project3d([quarter.x,quarter.y,quarter.z],{yaw:2,pitch:1}));
});
test('seeded practical bank produces reproducible model trials and bounded grade',()=>{
  const exam=generateAssessment(32994);
  assert.equal(new Set(exam.map(q=>q.id)).size,5);
  assert.deepEqual(exam,generateAssessment(32994));
  assert.notDeepEqual(exam,generateAssessment(32996));
  assert.equal(gradeAssessment(exam,exam.map(q=>q.value)).score,5);
  assert.equal(gradeAssessment(exam,exam.map(q=>q.value+Math.max(2,Math.abs(q.value)))).score,0);
  assert.throws(()=>gradeAssessment(exam,[Infinity]));
});
test('bilingual assistant retrieves documented experiments and grounds computations',()=>{
  assert.equal(retrieve('قانون أوم')[0].id,'ohm');
  assert.equal(retrieve('Ohm law')[0].id,'ohm');
  assert.deepEqual(retrieve('zxqq zzlmnop'),[]);
  const evidence=scienceEvidence(modelById.get('ohm'),{v:24,r:6});
  assert.equal(evidence.value,4);
  assert.equal(evidence.unit,'A');
  assert.match(evidence.source,/^https:\/\//);
  assert.throws(()=>scienceEvidence(modelById.get('ohm'),{r:0}));
});
test('local model bridge rejects cross-origin, unknown citation and external endpoint',async()=>{
  let requests=0,mode='valid';
  const handler=createAssistant({model:'fixture:local',fetchProvider:async(url,request)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(request.redirect,'error');
    requests++;
    const prompt=JSON.parse(request.body);
    assert.equal(prompt.stream,false);
    const evidence=JSON.parse(prompt.messages[1].content).evidence;
    return new Response(JSON.stringify({message:{content:JSON.stringify({explanation:'An example.',ids:[mode==='valid'?evidence[0].id:'invented-id']})}}));
  }});
  const origin='http://127.0.0.1:4173';
  async function send(question,header=origin){
    const req=Readable.from([Buffer.from(JSON.stringify({question}))]);
    req.method='POST';req.headers={origin:header,'content-type':'application/json'};
    let status,value;
    const res={writeHead(code){status=code;return this;},end(body){value=JSON.parse(body);}};
    await handler(req,res,'/api/assistant/ask',origin);return {status,value};
  }
  assert.equal((await send('قانون أوم','https://elsewhere.invalid')).status,403);
  assert.equal((await send('أسماء مجهولة ززززز')).status,422);
  assert.equal(requests,0);
  assert.deepEqual((await send('قانون أوم')).value.ids,['ohm']);
  mode='invalid';assert.equal((await send('قانون أوم')).status,502);
});
test('LAN configuration requires private addresses, host allowlist, TLS and a dedicated school store',()=>{
  const draft={IRAQ_LAB_LAN:'1',IRAQ_LAB_LAN_ADDRESS:'192.168.1.55',IRAQ_LAB_PORT:'8443',
    IRAQ_LAB_LAN_NAME:'classroom.local',IRAQ_LAB_TLS_KEY:'/fixture/key',IRAQ_LAB_TLS_CERT:'/fixture/cert',
    IRAQ_LAB_DB_DIR:'/fixture/school',IRAQ_LAB_SCHOOL:'1'};
  assert.ok(serverConfig(draft).acceptHost('classroom.local:8443'));
  assert.equal(serverConfig(draft).acceptHost('other.local:8443'),false);
  for(const change of [{IRAQ_LAB_LAN_ADDRESS:'8.8.8.8'},{IRAQ_LAB_TLS_KEY:''},{IRAQ_LAB_SCHOOL:'0'},{IRAQ_LAB_DB_DIR:''}]){
    assert.throws(()=>serverConfig({...draft,...change}));
  }
  assert.equal(serverConfig({}).address,'127.0.0.1');
});

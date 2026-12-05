import {test} from 'node:test';
import assert from 'node:assert/strict';
import {baselineCatalog,catalog,modelById} from '../app/catalog/index.mjs';
import {labs} from '../app/catalog/labs.mjs';
import {compile,defaults,run,samples} from '../app/engine.mjs';

const almost=(actual,expected,tolerance=1e-7)=>assert.ok(
  Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)),`expected ${expected}; received ${actual}`);

test('all 150 original models in 25 labs remain; Omega adds unique experiments',()=>{
  assert.equal(baselineCatalog.length,150);
  assert.equal(new Set(baselineCatalog.map(m=>m.group)).size,25);
  assert.equal(labs.length,30);
  assert.equal(catalog.length,180);
  assert.equal(modelById.size,catalog.length);
  assert.equal(new Set(catalog.map(m=>m.title.en)).size,catalog.length);
  for(const group of labs){
    const originals=baselineCatalog.filter(m=>m.group===group.id);
    assert.equal(originals.length||6,6);
    assert.ok(catalog.filter(m=>m.group===group.id).length>=5);
  }
});

for(const model of catalog){
  test(model.id+' — reference, boundary sweep, input rejection, plot consistency',()=>{
    assert.equal(new URL(model.source).protocol,'https:');
    const input=defaults(model);
    almost(run(model,input),model.reference);
    const exception=['precision','f1-score'].includes(model.id);
    for(let mask=0;mask<(1<<model.fields.length);mask++){
      const values=Object.fromEntries(model.fields.map(({key,min,max},i)=>[key,mask&(1<<i)?max:min]));
      if(exception&&values.tp+values.q+(values.fn??0)===0){assert.throws(()=>run(model,values),/finite domain/);continue;}
      assert.ok(Number.isFinite(run(model,values)));
    }
    for(const field of model.fields){
      for(const invalid of [NaN,Infinity,'2',field.min-1,field.max+1]){
        assert.throws(()=>run(model,{...input,[field.key]:invalid}),/outside/);
      }
    }
    const points=samples(model,input,100);
    assert.equal(points[0].x,model.fields[0].min);
    assert.equal(points.at(-1).x,model.fields[0].max);
    for(const {x,y} of points)almost(y,run(model,{...input,[model.fields[0].key]:x}));
  });
}

test('additional independent physical cases and symmetry checks',()=>{
  almost(run(modelById.get('projectile'),{v:9.80665,a:30}),9.80665*Math.sqrt(3)/2);
  almost(run(modelById.get('projectile'),{v:50,a:15}),run(modelById.get('projectile'),{v:50,a:75}));
  almost(run(modelById.get('pendulum'),{l:9.80665,a:5}),2*Math.PI);
  almost(run(modelById.get('ohm'),{v:24,r:12}),2);
  almost(run(modelById.get('rc'),{t:0,v:12,r:2,cap:3}),0);
  almost(run(modelById.get('beam-shear'),{x:.5,w:10,l:10}),0);
  almost(run(modelById.get('isotope-age'),{p:.5,h:90}),90);
  almost(run(modelById.get('kepler'),{a:9}),27);
  almost(run(modelById.get('relative-humidity'),{x:1,s:1}),100);
  almost(run(modelById.get('lunar-phase'),{a:180}),100);
  almost(run(modelById.get('queue'),{lambda:0,mu:50}),0);
});
test('all truth table cases',()=>{
  const expected=[[0,0,0,1],[0,1,1,1],[0,1,1,0],[1,1,1,0]];
  for(let sel=0;sel<4;sel++)for(let a=0;a<2;a++)for(let b=0;b<2;b++){
    assert.equal(run(modelById.get('logic'),{sel,a,b}),expected[sel][a*2+b]);
  }
});
test('bounded parser rejects unsafe syntax, excessive nesting and nonfinite intermediates',()=>{
  for(const text of ['alert(1)','constructor','x.valueOf()','new Number(2)','0/0','1e308*1e308','(1/0)^0','sin(1,2)','x=2','x;3','{}','1 2','1'.repeat(513),'('.repeat(42)+'1'+')'.repeat(42)]){
    assert.throws(()=>compile(text,['x'])({x:1}));
  }
  assert.equal(compile('-2^2')(),-4);
  assert.equal(compile('2^-3')(),.125);
  assert.equal(compile('2^3^2')(),512);
  assert.equal(compile('2*x+max(3,min(5,4))',['x'])({x:2}),8);
  assert.throws(()=>compile('x',['x'])(Object.create({x:2})));
});

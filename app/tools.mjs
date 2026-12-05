import {compile,format} from './engine.mjs';
import {solveCircuit,exampleCircuit} from './circuit.mjs';
import {trainLinear} from './learning.mjs';
import {plot} from './plot.mjs';
import {periodic} from './periodic-view.mjs';
import {matrixTool,complexTool,probabilityTool,hashTool} from './additional-tools.mjs';
import {el,icon,link,button,heading,panel,formField,table,lang,locale} from './ui.mjs';

const n=(a,b,v,step='any')=>el('input',{type:'number',min:a,max:b,value:v,step,required:true});
function renderTool(title,form,body) {
  return el('div',{class:'wrap page'},link('#tools',lang('الأدوات','Tools'),'back','arrow'),heading(title),panel(form),el('div',{class:'band'},body));
}
function evaluate() {
  const expr=el('input',{class:'code',value:'sin(x)+x^2/8',maxlength:512,required:true});
  const x=n(-1000,1000,2);const span=n(.1,100,8);const display=el('div',{role:'status'});
  function update(){
    try{
      const fn=compile(expr.value,['x']);const z=x.valueAsNumber,b=span.valueAsNumber;
      if(!Number.isFinite(z)||!Number.isFinite(b)||b<=0||b>100)throw new Error();
      const points=Array.from({length:101},(_,i)=>{
        const x=-b+2*b*i/100;try{return {x,y:fn({x})};}catch{return {x,y:null};}
      });
      let result=null;try{result=fn({x:z});}catch{}
      display.replaceChildren(panel(el('div',{class:'output'},el('strong',{dir:'ltr'},format(result,locale))),
        plot(points,{xLabel:'x',yLabel:'y',selected:Math.abs(z)<=b?{x:z,y:result}:null})));
    }catch{display.textContent=lang('تحقق من صيغة المعادلة والمدى المدخل.','Check the expression syntax and numeric range.');}
  }
  const form=el('form',{on:{submit:event=>{event.preventDefault();update();}}},
    el('div',{class:'form-grid'},formField(lang('المعادلة','Expression'),expr,true),formField('x',x),formField(lang('نصف مجال الرسم','Plot half-width'),span)),
    el('p',{class:'results-caption',dir:'ltr'},'+ − * / ^  ·  sin, cos, sqrt, abs, ln, log, pi, e'),
    el('div',{class:'actions'},el('button',{class:'primary',type:'submit'},lang('احسب وارسم','Evaluate and plot'))));
  update();return renderTool(lang('الحاسبة وراسم الدوال','Scientific calculator and function plotter'),form,display);
}
const units={
  length:{m:1,km:1000,cm:.01,mm:.001,in:.0254,ft:.3048},
  mass:{kg:1,g:.001,mg:.000001,lb:.45359237},
  time:{s:1,min:60,h:3600,day:86400},
  pressure:{Pa:1,kPa:1000,bar:1e5,atm:101325},
  energy:{J:1,kJ:1000,Wh:3600,kWh:3.6e6},
  temp:{'°C':1,'°F':1,K:1}
};
const unitLabels={length:['الطول','Length'],mass:['الكتلة','Mass'],time:['الزمن','Time'],pressure:['الضغط','Pressure'],energy:['الطاقة','Energy'],temp:['الحرارة','Temperature']};
function convert(){
  const src=el('select',{}),dst=el('select',{}),num=n(-1e12,1e12,1);
  const group=el('select',{},Object.keys(units).map(key=>el('option',{value:key},lang(...unitLabels[key]))));
  const out=el('strong',{dir:'ltr','aria-live':'polite'});
  function update(){
    const factors=units[group.value];const x=num.valueAsNumber;
    if(!Number.isFinite(x)){out.textContent='—';return;}
    let y=x*factors[src.value]/factors[dst.value];
    if(group.value==='temp'){
      const c=src.value==='K'?x-273.15:src.value==='°F'?(x-32)*5/9:x;
      y=c < -273.150000001 ? null : dst.value==='K'?c+273.15:dst.value==='°F'?c*9/5+32:c;
    }
    out.textContent=format(y,locale)+' '+dst.value;
  }
  function repopulate(){
    for(const select of [src,dst])select.replaceChildren(...Object.keys(units[group.value]).map(key=>el('option',{value:key},key)));
    dst.selectedIndex=1;update();
  }
  group.addEventListener('change',repopulate);
  for(const input of [src,dst,num])input.addEventListener('input',update);
  repopulate();
  return renderTool(lang('محول الوحدات','Unit converter'),el('div',{class:'form-grid'},
    formField(lang('نوع القياس','Quantity'),group),formField(lang('القيمة','Value'),num),
    formField(lang('من وحدة','From'),src),formField(lang('إلى وحدة','To'),dst)),panel(el('div',{class:'output'},out)));
}
function numberSystems(){
  const base=el('select',{},[2,8,10,16].map(x=>el('option',{value:x,selected:x===10},x)));
  const raw=el('input',{class:'code',maxlength:64,value:'255',required:true});
  const body=el('div',{role:'status'});
  function update(){
    const text=raw.value.trim();
    const patterns={2:/^[01]+$/,8:/^[0-7]+$/,10:/^\d+$/,16:/^[\da-f]+$/i};
    if(!patterns[base.value].test(text)){body.textContent=lang('الرقم يحتوي رمزاً خارج النظام المختار.','The number contains a digit outside the chosen base.');return;}
    const value=BigInt(({2:'0b',8:'0o',10:'',16:'0x'})[base.value]+text);
    body.replaceChildren(panel(table([lang('الأساس','Base'),lang('القيمة','Value')],[2,8,10,16].map(x=>[x,el('bdi',{class:'formula'},value.toString(x).toUpperCase())]))));
  }
  raw.addEventListener('input',update);base.addEventListener('change',update);update();
  return renderTool(lang('محول الأنظمة العددية','Number base converter'),el('div',{class:'form-grid'},
    formField(lang('الأساس','Base'),base),formField(lang('العدد غير الموقع','Unsigned integer'),raw)),body);
}
function stats(){
  const field=el('textarea',{class:'code',maxlength:10000,value:'3, 5, 10, 18, 21'});
  const display=el('div',{role:'status'});
  function update(){
    const items=field.value.split(/[\s,]+/).filter(Boolean);
    const data=items.map(Number).sort((a,b)=>a-b);
    if(!data.length||data.length>1000||data.some(x=>!Number.isFinite(x)||Math.abs(x)>1e100)){
      display.textContent=lang('أدخل من 1 إلى 1000 قيمة رقمية محدودة.','Enter 1–1000 finite numeric values.');return;
    }
    const count=data.length;
    const mean=data.reduce((sum,x)=>sum+x,0)/count;
    const median=(data[Math.floor(count/2)]+data[Math.floor((count-1)/2)])/2;
    const sd=count>1?Math.sqrt(data.reduce((sum,x)=>sum+(x-mean)**2,0)/(count-1)):null;
    display.replaceChildren(panel(table([lang('المقياس','Metric'),lang('النتيجة','Result')],
      [[lang('المتوسط','Mean'),mean],[lang('الوسيط','Median'),median],[lang('انحراف العينة','Sample SD'),sd],
        [lang('المدى','Range'),data[count-1]-data[0]]].map(([key,value])=>[key,format(value,locale)]))));
  }
  update();
  return renderTool(lang('إحصاء البيانات','Data statistics'),
    el('form',{on:{submit:event=>{event.preventDefault();update();}}},
      formField(lang('بيانات مفصولة بفواصل أو مسافات','Comma- or space-separated data'),field),
      el('div',{class:'actions'},el('button',{class:'primary',type:'submit'},lang('احسب','Calculate')))),display);
}
function trainer(){
  const rate=n(.001,.8,.08,.001),steps=n(1,500,80,1),spread=n(0,2,.1,.01);
  const body=el('div',{role:'status'});
  function update(){
    try{
      const model=trainLinear(steps.valueAsNumber,rate.valueAsNumber,spread.valueAsNumber);
      body.replaceChildren(panel(el('p',{class:'formula'},'w = '+format(model.w,locale)+' · b = '+format(model.b,locale)),
        el('p',{class:'muted'},lang('متوسط مربع خطأ الاختبار: ','Test mean squared error: ')+format(model.testLoss,locale)),
        el('p',{class:'results-caption'},lang('عينات التدريب / الاختبار: ','Training / test samples: ')+model.trainingCount+' / '+model.testCount),
        plot(model.loss,{xLabel:'step',yLabel:'MSE'})));
    }catch{body.textContent=lang('تحقق من نطاق قيم التدريب.','Check the training input ranges.');}
  }
  update();
  return renderTool(lang('تدريب نموذج في المتصفح','Train a model in the browser'),
    el('form',{on:{submit:event=>{event.preventDefault();update();}}},
      el('div',{class:'form-grid'},formField(lang('معدل التعلم','Learning rate'),rate),
        formField(lang('عدد الخطوات','Steps'),steps),formField(lang('ضجيج اصطناعي','Synthetic noise'),spread)),
      el('div',{class:'actions'},el('button',{class:'primary',type:'submit'},lang('ابدأ التدريب','Train')))),body);
}
function circuit(){
  let parts=exampleCircuit();
  const editor=el('div',{class:'stack'});
  const output=el('div',{role:'status'});
  function simulate(){
    try{
      const {voltages,readings}=solveCircuit(parts);
      output.replaceChildren(panel(el('h2',{},lang('جهود العقد','Node voltages')),
        table([lang('العقدة','Node'),'V'],Object.entries(voltages).map(([key,value])=>[key,format(value,locale)])),
        el('h2',{},lang('قياسات العناصر','Component readings')),
        table([lang('العنصر','Component'),'V','A','W'],readings.map(x=>[x.id,format(x.voltage,locale),format(x.current,locale),format(x.power,locale)]))));
    }catch{output.replaceChildren(el('p',{class:'error'},lang('تحقق من العقدة 0 والربط والقيم. قد توجد عقدة عائمة أو مصادر متعارضة.','Check ground at node 0, wiring and values. Nodes may float or sources may conflict.')));}
  }
  function rows(){
    editor.replaceChildren(...parts.map((part,index)=>{
      const a=n(0,19,part.a,1),b=n(0,19,part.b,1),value=n(part.type==='V'?-1000:.01,part.type==='V'?1000:1e7,part.value);
      for(const [field,key] of [[a,'a'],[b,'b'],[value,'value']])field.addEventListener('input',()=>{part[key]=field.valueAsNumber;output.replaceChildren();});
      return el('fieldset',{},el('legend',{},part.type==='R'?lang('مقاومة','Resistor')+' · '+part.id:lang('مصدر جهد','Voltage source')+' · '+part.id),
        el('div',{class:'form-grid'},formField(lang('العقدة الموجبة','Positive node'),a),formField(lang('العقدة السالبة','Negative node'),b),
          formField(part.type==='V'?'V':'Ω',value),button(lang('إزالة','Remove'),()=>{parts.splice(index,1);rows();output.replaceChildren();})));
    }));
  }
  let sequence=3;
  function add(type){
    if(parts.length===20)return;
    parts.push({id:type.toLowerCase()+sequence++,type,a:1,b:0,value:type==='V'?5:100});
    rows();output.replaceChildren();
  }
  rows();simulate();
  return renderTool(lang('محرّر دوائر التيار المستمر','DC circuit editor'),
    el('form',{on:{submit:event=>{event.preventDefault();simulate();}}},
      el('p',{class:'muted'},lang('العناصر المتاحة مقاومات ومصادر جهد مثالية. اربطها بإعطاء أطرافها أرقام العقد نفسها. العقدة 0 هي الأرضي.',
        'Available components are ideal resistors and voltage sources. Wire terminals together by assigning the same node number. Node 0 is ground.')),
      el('div',{class:'actions'},button(lang('إضافة مقاومة','Add resistor'),()=>add('R'),'small'),
        button(lang('إضافة مصدر','Add source'),()=>add('V'),'small'),button(lang('مثال جاهز','Load example'),()=>{parts=exampleCircuit();rows();simulate();},'small')),
      editor,el('div',{class:'actions'},el('button',{class:'primary',type:'submit'},lang('شغّل تحليل الدائرة','Solve circuit')))),output);
}
const views={
  calculator:[evaluate,'الحاسبة العلمية ورسم الدوال','Scientific calculator and plotter','function'],
  units:[convert,'محول الوحدات','Unit converter','layers'],
  bases:[numberSystems,'محول الأنظمة العددية','Number base converter','chip'],
  stats:[stats,'الإحصاء الوصفي','Descriptive statistics','chart'],
  training:[trainer,'تدريب الانحدار الخطي','Linear regression training','orbit'],
  'circuit-studio':[null,'استوديو الدوائر','Circuit Studio','bolt'],
  circuit:[circuit,'محرر دوائر DC','DC circuit editor','bolt'],
  periodic:[periodic,'الجدول الدوري','Periodic table','flask'],
  matrix:[()=>renderTool(lang('حاسبة المصفوفات','Matrix calculator'),...matrixTool()),'حاسبة المصفوفات','Matrix calculator','layers'],
  complex:[()=>renderTool(lang('حاسبة الأعداد المركبة','Complex number calculator'),...complexTool()),'حاسبة الأعداد المركبة','Complex number calculator','function'],
  probability:[()=>renderTool(lang('احتمال ثنائي الحدين','Binomial probability'),...probabilityTool()),'احتمال ثنائي الحدين','Binomial probability','chart'],
  hashing:[()=>renderTool(lang('بصمة SHA-256 محلية','Local SHA-256 digest'),...hashTool()),'بصمة SHA-256 محلية','Local SHA-256 digest','shield']
};
export function tools(id){
  if(Object.hasOwn(views,id))return views[id][0]();
  return el('div',{class:'wrap page'},heading(lang('الأدوات العلمية','Science tools')),
    el('div',{class:'grid three'},Object.entries(views).map(([key,[,ar,en,mark]])=>el('a',{href:'#tools/'+key,class:'card experiment-card'},
      el('span',{class:'mark'},icon(mark)),el('h3',{},lang(ar,en))))));
}

import {procedures} from './omega/procedures.mjs';
import {run,defaults,samples,format} from './engine.mjs';
import {labs} from './catalog/labs.mjs';
import {levelLabels} from './catalog/levels.mjs';
import {describeTrend} from './learning.mjs';
import {csv,makeId} from './storage.mjs';
import {plot} from './plot.mjs';
import {createMotion} from './motion.mjs';
import {el,button,link,panel,heading,table,notify,download,lang,label,locale} from './ui.mjs';

const trends={
  increasing:['يرتفع الناتج أو يبقى ثابتاً عبر النقاط المرسومة.','Output rises or stays constant across the plotted samples.'],
  decreasing:['ينخفض الناتج أو يبقى ثابتاً عبر النقاط المرسومة.','Output falls or stays constant across the plotted samples.'],
  constant:['يبقى الناتج ثابتاً عبر النقاط المرسومة.','Output remains constant across the plotted samples.'],
  mixed:['يتغير اتجاه الناتج عبر النقاط المرسومة.','The output changes direction across the plotted samples.'],
  missing:['المدخلات الحالية لا تعطي نقاطاً كافية.','The current inputs yield too few valid points.']
};
export function experiment(model,ctx) {
  const practical=Object.entries(procedures).find(([,item])=>item.model===model.id)?.[0];
  const group=labs.find(item=>item.id===model.group);
  const values=defaults(model);
  const first=model.fields[0];
  const result=el('strong',{id:'value','data-testid':'sim-value',dir:'ltr'});
  const chart=el('div',{id:'plot'});
  const readings=el('div',{id:'readings'});
  const assistant=el('p',{class:'muted',role:'status'});
  function explain(kind){
    const displayed=format(value,locale)+' '+model.unit;
    const trend=lang(...trends[describeTrend(points)]);
    if(kind==='law'){
      assistant.textContent=model.formula+' · '+model.fields.map(field=>field.key+' = '+label(field.name)+(field.unit?' ['+field.unit+']':'')).join(' · ');
    }else if(kind==='report'){
      assistant.textContent=lang('سجّل المدخلات والقيمة '+displayed+'، ثم اذكر أثر تغيّر '+label(first.name)+' وافتراضاً مؤثراً. '+label(model.scope),
        'Record the inputs and '+displayed+', then describe the effect of changing '+label(first.name)+' and a relevant assumption. '+label(model.scope));
    }else if(kind==='hint'){
      assistant.textContent=lang('ثبّت بقية المدخلات واختر قيمتين مختلفتين على محور '+label(first.name)+'. قارن الفرق بالنتيجة الحالية.',
        'Hold other inputs fixed and pick two points on the '+label(first.name)+' axis. Compare their difference to the current result.');
    }else{
      assistant.textContent=value===null?trend:
        lang('بالمدخلات الحالية، الناتج '+displayed+'. '+trend,'At the current inputs, the output is '+displayed+'. '+trend);
    }
  }
  const feedback=el('p',{role:'status',class:'muted'});
  const current=el('p',{class:'results-caption',id:'simulation-error',role:'status'});
  const units=el('span',{dir:'ltr'},model.unit);
  const saved=ctx.data.favorites.includes(model.id);
  let value=null,points=[];
  const favorite=button(saved?lang('ضمن المفضلة','Favorited'):lang('أضف إلى المفضلة','Favorite'),function() {
    const list=ctx.data.favorites.includes(model.id)?ctx.data.favorites.filter(id=>id!==model.id):[...ctx.data.favorites,model.id];
    if(ctx.save({...ctx.data,favorites:list})){
      favorite.textContent=list.includes(model.id)?lang('ضمن المفضلة','Favorited'):lang('أضف إلى المفضلة','Favorite');
      favorite.setAttribute('aria-pressed',String(list.includes(model.id)));
    }
  },'small',{'aria-pressed':String(saved)});
  const controls=model.fields.map(field=>{
    const id='input-'+field.key;
    const props={min:field.min,max:field.max,value:field.value};
    const range=el('input',{...props,type:'range',step:field.step,'aria-label':label(field.name)+' · '+lang('منزلق','slider')});
    const number=el('input',{...props,id,type:'number',step:field.step===1?'1':'any','aria-describedby':'domain-'+field.key});
    range.addEventListener('input',()=>{number.value=range.value;update();});
    number.addEventListener('input',()=>{if(Number.isFinite(number.valueAsNumber))range.value=number.value;update();});
    return {number,range,field,node:el('div',{class:'control'},
      el('div',{class:'control-line'},el('label',{for:id},label(field.name),field.unit?' · '+field.unit:''),number),
      range,el('small',{id:'domain-'+field.key,dir:'ltr'},field.key+' ∈ ['+field.min+', '+field.max+']'))};
  });
  const motion=model.motion?createMotion(model,()=>values,()=>ctx.data.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches):null;
  const saveReading=button(lang('حفظ القراءة','Save reading'),()=>{
    const entry={id:makeId(),model:model.id,label:label(model.title),at:new Date().toISOString(),value,unit:model.unit,inputs:{...values}};
    if(ctx.save({...ctx.data,journal:[entry,...ctx.data.journal].slice(0,300)}))notify(lang('تم حفظ القراءة في السجل.','Reading saved to your journal.'));
  },'primary');
  const createReport=button(lang('إعداد تقرير','Create report'),()=>{
    const draft={id:makeId(),at:new Date().toISOString(),model:model.id,title:label(model.title),student:'',
      objective:lang('قياس أثر '+label(first.name)+' في ناتج النموذج.','Measure how '+label(first.name)+' affects the model output.'),
      intro:label(model.scope),theory:model.formula,method:lang('غيّر '+label(first.name)+' مع تثبيت المدخلات الباقية.','Vary '+label(first.name)+' while holding the other inputs fixed.'),
      result:value,unit:model.unit,discussion:'',conclusion:'',sources:model.source||'',inputs:{...values},
      rows:points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/9))===0||i===points.length-1)};
    if(ctx.save({...ctx.data,reports:[draft,...ctx.data.reports].slice(0,150)}))location.hash='#report/'+draft.id;
  });
  const exportReading=button('CSV',()=>download(model.id+'.csv',csv([[first.key,'result ('+model.unit+')'],...points.map(p=>[p.x,p.y])]),'text/csv;charset=utf-8'));
  const questionInput=el('input',{type:'number',step:'any',required:true});
  const quiz=Number.isFinite(model.reference)?el('form',{on:{submit:event=>{
    event.preventDefault();
    const guess=questionInput.valueAsNumber;
    const correct=Math.abs(guess-model.reference)<=Math.max(Math.abs(model.reference)*.015,1e-8);
    const before=ctx.data.assessments[model.id]??{attempts:0,correct:0};
    if(before.attempts<9999)ctx.save({...ctx.data,assessments:{...ctx.data.assessments,
      [model.id]:{attempts:before.attempts+1,correct:before.correct+(correct?1:0)}}});
    feedback.textContent=correct?lang('قيمة صحيحة ضمن هامش الإجابة.','Correct within the answer tolerance.'):
      lang('أعد التعويض بالقيم الأصلية وراجع الوحدات.','Substitute the original values again and check units.');
  }}},formFieldCompat(lang('احسب الناتج عند الإعدادات الأصلية','Calculate the output at the original settings'),questionInput),
  el('p',{class:'results-caption',dir:'ltr'},Object.entries(defaults(model)).map(([key,v])=>key+' = '+v).join('  ·  ')),
  el('div',{class:'actions'},el('button',{type:'submit'},lang('تحقق','Check answer'))),feedback):null;
  function update() {
    const proposed=Object.fromEntries(controls.map(({field,number})=>[field.key,number.valueAsNumber]));
    for(const {field,number} of controls){
      const v=proposed[field.key];
      number.setAttribute('aria-invalid',String(!Number.isFinite(v)||v<field.min||v>field.max||(field.step===1&&!Number.isInteger(v))));
    }
    try{
      value=run(model,proposed);
      Object.assign(values,proposed);
      points=samples(model,values);
    }catch{
      value=null;points=[];
    }
    saveReading.disabled=value===null;
    createReport.disabled=value===null;
    exportReading.disabled=value===null;
    current.textContent=value===null?lang('راجع نطاق القيم. قد تكون المعادلة غير معرّفة لهذه المدخلات.','Check input ranges. The equation may be undefined for these inputs.'):'';
    result.textContent=format(value,locale);
    chart.replaceChildren(plot(points,{xLabel:first.key+(first.unit?' ['+first.unit+']':''),yLabel:model.unit,
      selected:{x:values[first.key],y:value},caption:lang('تأثير '+label(first.name)+' في الناتج','Effect of '+label(first.name)+' on output')}));
    const rows=points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/8))===0||i===points.length-1);
    if(model.motion==='logic'&&value!==null){
      readings.replaceChildren(table(['A','B','Q'],[0,1].flatMap(a=>[0,1].map(b=>[a,b,run(model,{...values,a,b})]))));
    } else {
      readings.replaceChildren(table([label(first.name)+(first.unit?' ('+first.unit+')':''),lang('الناتج','Output')+(model.unit?' ('+model.unit+')':'')],
        rows.map(p=>[format(p.x,locale),format(p.y,locale)])));
    }
    explain('result');
    if(value!==null)motion?.draw();
  }
  update();
  const fullscreen=button(lang('تكبير الرسم','Expand chart'),async()=>{
    if(!document.fullscreenElement&&chart.requestFullscreen){try{await chart.requestFullscreen();}catch{notify(lang('تعذّر فتح العرض الكامل.','Could not open fullscreen.'));}}
    else if(document.fullscreenElement) await document.exitFullscreen();
  },'small',chart.requestFullscreen?{}:{hidden:true});
  const summary=(text,...nodes)=>el('details',{class:'card details'},el('summary',{},text),nodes);
  const title=el('div',{class:'section-head'},heading(label(model.title),(locale==='ar'?model.title.en:model.title.ar)+' · '+lang(...levelLabels[model.level])),favorite);
  return el('div',{class:'wrap page'},
    link(group?'#lab/'+group.id:'#studio',group?label(group.title):lang('الاستوديو','Studio'),'back','arrow'),
    title,practical?el('div',{class:'filterbar'},link('#practical/'+practical,lang('افتح منصة القياس','Open measurement bench'),'button secondary','play')):null,
    el('div',{class:'workspace'},
      el('aside',{class:'work-side'},panel(
        el('div',{class:'card-head'},el('h2',{},lang('متغيرات التجربة','Experiment inputs'))),
        controls.map(item=>item.node),
        button(lang('إعادة القيم','Reset inputs'),()=>{for(const {field,number,range} of controls){number.value=range.value=field.value;}update();},'small'),
        el('p',{class:'results-caption'},lang('تُحسب النتائج عند تغيير القيم.','Results update as the inputs change.')))),
      el('div',{class:'work-main'},
        panel(el('div',{class:'card-head'},el('h2',{},lang('النتيجة المباشرة','Live result')),fullscreen),
          el('div',{class:'output'},result,units),current,chart,
          el('p',{class:'results-caption'},lang('المحور الأفقي يتتبع '+label(first.name)+'. بقية القيم ثابتة.','The horizontal axis varies '+label(first.name)+'. Other inputs are held fixed.')),
          el('div',{class:'actions'},saveReading,createReport,exportReading)),
        motion&&panel(el('div',{class:'card-head'},el('h2',{},lang('عرض النموذج','Model view'))),motion.node),
        summary(lang('الهدف والنظرية وخطوات العمل','Goal, theory and procedure'),
          el('p',{},lang('الهدف: قياس أثر '+label(first.name)+' في '+label(model.title)+'.','Goal: measure the effect of '+label(first.name)+' in '+label(model.title)+'.')),
          el('p',{},label(model.scope)),el('p',{class:'formula'},model.formula),
          el('ol',{},lang('اضبط المتغيرات، اقرأ الناتج، ثم احفظ القياس.','Set the inputs, read the output and save the measurement.').split(/، |, /).map(text=>el('li',{},text))),
          el('p',{class:'muted'},lang('المتطلبات: قراءة الرسم وفهم الوحدات. الأدوات: الرسم والمتحكمات وجدول القراءات.','Prerequisites: interpret plots and units. Tools: chart, controls and readings table.')),
          model.source&&el('p',{},el('a',{href:model.source,target:'_blank',rel:'noopener noreferrer',class:'back'},lang('المصدر العلمي','Scientific source')))),
        summary(lang('جدول القراءات','Readings table'),readings),
        summary('IRAQ LAB AI · '+lang('المساعد العلمي المحلي','Local science assistant'),
          el('p',{class:'results-caption'},lang('يحلّل المساعد المدخلات والنتائج وفق نموذج التجربة.','The assistant analyzes inputs and results using the experiment model.')),
          el('div',{class:'actions'},
            button(lang('فسّر النتيجة','Explain result'),()=>explain('result'),'small'),
            button(lang('اشرح الرموز','Explain symbols'),()=>explain('law'),'small'),
            button(lang('أعطني تلميحاً','Show a hint'),()=>explain('hint'),'small'),
            button(lang('ساعدني بالتقرير','Help with report'),()=>explain('report'),'small')),assistant),
        quiz&&summary(lang('سؤال تحقق وتمرين','Check question and exercise'),quiz))));
}
function formFieldCompat(text,input){return el('label',{class:'form-field'},text,input);}

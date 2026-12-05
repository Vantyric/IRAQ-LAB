import {el,button,heading,panel,formField,label,locale,lang,notify} from '../ui.mjs';
import {format} from '../engine.mjs';
import {modelById} from '../catalog/index.mjs';
import {bankSize,generateAssessment,gradeAssessment} from './assessment.mjs';

export function assessment(ctx){
  let questions=[],answers=[],complete=false,report;
  const cards=el('div',{class:'stack'});
  const result=el('div',{class:'stack',role:'status'});
  const values=q=>el('ul',{class:'muted'},modelById.get(q.id).fields.map(field=>
    el('li',{},label(field.name)+' · ',el('bdi',{class:'formula'},field.key+' = '+q.inputs[field.key]+' '+field.unit))));
  function newRun(){
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    [questions,answers,complete]=[generateAssessment(seed),[],false];
    result.replaceChildren();
    cards.replaceChildren(...questions.map((q,i)=>{
      const model=modelById.get(q.id);
      const number=el('input',{type:'number',step:'any',required:true});
      answers.push(number);
      return panel(el('div',{class:'card-head'},el('h2',{},label(model.title)),el('span',{class:'tag'},(i+1)+' / '+questions.length)),
        values(q),formField(lang('النتيجة ('+q.unit+')','Result ('+q.unit+')'),number),
        el('div',{class:'actions'},el('a',{href:'#exp/'+q.id,target:'_blank',rel:'noopener',class:'back'},lang('افتح النموذج في تبويب آخر','Open the model in a new tab'))));
    }));
    submit.disabled=false;
  }
  const submit=el('button',{type:'submit',class:'primary'},lang('صحّح الاختبار','Grade assessment'));
  const form=el('form',{class:'stack',on:{submit:event=>{
    event.preventDefault();
    if(complete)return;
    report=gradeAssessment(questions,answers.map(input=>input.valueAsNumber));
    complete=true;submit.disabled=true;
    const assessments={...ctx.data.assessments};
    for(const [i,q] of questions.entries()){
      const previous=assessments[q.id]??{attempts:0,correct:0};
      if(previous.attempts<9999)assessments[q.id]={attempts:previous.attempts+1,correct:previous.correct+Number(report.details[i].correct)};
    }
    if(ctx.save({...ctx.data,assessments}))notify(lang('تم تحديث سجل التعلم.','Learning history updated.'));
    result.replaceChildren(panel(el('h2',{},lang('النتيجة','Score')),el('div',{class:'output'},
      el('strong',{'data-testid':'assessment-score'},report.score+' / '+report.total)),
      el('ol',{},report.details.map((entry,i)=>el('li',{},label(modelById.get(questions[i].id).title),' · ',
        entry.correct?lang('صحيح','Correct'):lang('راجع نتيجتك','Review your result'),' · ',format(entry.value,locale)+' '+questions[i].unit)))));
  }}},cards,el('div',{class:'actions'},submit,button(lang('ولّد محاولة جديدة','Generate new attempt'),newRun)),result);
  newRun();
  return el('div',{class:'wrap page'},heading(lang('اختبار القياسات العملية','Practical measurement assessment'),
    lang('خمس مسائل من بنك '+bankSize+' نماذج. أجرِ الحساب أو راجع التجربة ثم أدخل القياس بوحدته.',
      'Five tasks from a bank of '+bankSize+' models. Run the calculation or consult the experiment, then enter the measurement in the indicated unit.')),form);
}

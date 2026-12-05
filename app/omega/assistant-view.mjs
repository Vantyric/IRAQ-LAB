import {el,button,heading,panel,formField,link,label,locale,lang} from '../ui.mjs';
import {format} from '../engine.mjs';
import {retrieve,scienceEvidence} from './retrieval.mjs';
import {exerciseFor} from './assessment.mjs';

export function assistantView(){
  const question=el('input',{type:'search',maxlength:400,required:true,placeholder:lang('مثلاً قانون أوم أو العدسة الرقيقة','For example, Ohm’s law or thin lens')});
  const records=el('div',{class:'grid two'});
  const message=el('div',{class:'stack',role:'status'});
  let localStatus=null;
  function search(){
    const evidence=retrieve(question.value,4);
    records.replaceChildren(...evidence.map(model=>{
      const facts=scienceEvidence(model);
      const inputs=model.fields.map(field=>formField(label(field.name),
        el('input',{type:'number',min:field.min,max:field.max,step:field.step===1?1:'any',required:true,value:facts.inputs[field.key]})));
      const result=el('p',{class:'formula',role:'status'},format(facts.value,locale)+' '+facts.unit);
      const exercise=el('p',{class:'muted',role:'status'});
      return panel(el('h2',{},label(model.title)),el('p',{class:'muted'},label(model.scope)),
        el('p',{class:'formula'},facts.formula),el('form',{on:{submit:event=>{
          event.preventDefault();
          try{
            const values=Object.fromEntries(model.fields.map((field,i)=>[field.key,inputs[i].querySelector('input').valueAsNumber]));
            const next=scienceEvidence(model,values);
            result.textContent=format(next.value,locale)+' '+next.unit;
          }catch{result.textContent=lang('المدخلات خارج مجال النموذج.','Inputs are outside the model domain.');}
        }}},el('div',{class:'omega-fields'},inputs),el('div',{class:'actions'},
        el('button',{type:'submit'},lang('احسب بهذه القيم','Calculate with these inputs')))),result,
        el('div',{class:'actions'},
          button(lang('اطلب تمريناً','Generate a practice task'),()=>{
            const generated=exerciseFor(model.id,crypto.getRandomValues(new Uint32Array(1))[0]);
            exercise.replaceChildren(el('span',{},lang('احسب النتيجة عند ','Calculate the output at ')),
              el('bdi',{class:'formula'},Object.entries(generated.inputs).map(([k,v])=>k+'='+v).join(' · ')),
              el('details',{},el('summary',{},lang('تحقق من حلك','Check your solution')),
                el('bdi',{class:'formula'},format(generated.value,locale)+' '+generated.unit)));
          },'small'),link('#exp/'+model.id,lang('افتح التجربة','Open experiment'),'button small','arrow'),
          el('a',{href:facts.source,class:'back',target:'_blank',rel:'noopener noreferrer'},lang('المصدر','Source'))),exercise);
    }));
    message.replaceChildren(evidence.length?el('p',{class:'muted'},lang('النتائج أدناه من كتالوج المختبر والحساب الفعلي.','Results below come from the catalog and the simulation engine.')):
      el('p',{class:'muted'},lang('ما لقيت مصدراً مطابقاً. جرّب اسم تجربة أو قانون.','No matching source. Try an experiment or law name.')));
  }
  const generate=button(lang('اسأل النموذج المحلي','Ask local model'),async()=>{
    if(!question.reportValidity())return;
    search();
    generate.disabled=true;
    try{
      const response=await fetch('./api/assistant/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:question.value})});
      if(!response.ok)throw new Error();
      const answer=await response.json();
      message.replaceChildren(panel(el('h2',{},lang('شرح مولّد محلياً','Locally generated explanation')),
        el('p',{class:'muted'},answer.explanation),el('p',{class:'tag'},answer.model),
        el('div',{class:'actions'},answer.ids.map(id=>link('#exp/'+id,id,'button small')))));
    }catch{message.replaceChildren(el('p',{class:'muted'},lang('النموذج المحلي ما جاوب بمصادر صالحة. استخدم النتائج المحسوبة أدناه.',
      'The local model did not return a grounded answer. Use the calculated references below.')));}
    finally{generate.disabled=!localStatus;}
  },'secondary',{disabled:true});
  const state=el('p',{class:'tag'},lang('البحث والحساب المحلي متاحان.','Local retrieval and calculation are available.'));
  fetch('./api/assistant/status').then(async response=>{
    if(response.ok){
      localStatus=await response.json();
      if(localStatus?.available){generate.disabled=false;state.textContent=lang('إرسال السؤال اختياري إلى موفر جهازك.','You can optionally send the question to your on-device provider.');}
    }
  }).catch(()=>{});
  return el('div',{class:'wrap page'},heading('IRAQ LAB AI',lang('ابحث في المكتبة الموثقة واحسب القيم بمحرك التجارب.','Search the documented library and calculate values with the simulation engine.')),
    el('div',{class:'stack'},panel(el('form',{on:{submit:event=>{event.preventDefault();search();}}},
      formField(lang('سؤال أو قانون','Question or law'),question),
      el('div',{class:'actions'},el('button',{type:'submit',class:'primary'},lang('ابحث واحسب','Retrieve and calculate')),generate)),state),
      message,records));
}

import {catalog,modelById} from './catalog/index.mjs';
import {labs} from './catalog/labs.mjs';
import {levelLabels} from './catalog/levels.mjs';
import {format} from './engine.mjs';
import {checkBackup,csv,initial,maxImportBytes} from './storage.mjs';
import {plot} from './plot.mjs';
import {el,link,button,panel,heading,formField,table,empty,download,notify,lang,locale,label,setLocale} from './ui.mjs';

const locDate=value=>new Intl.DateTimeFormat(locale==='ar'?'ar-IQ-u-nu-latn':'en',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const modelName=(reading)=>modelById.has(reading.model)?label(modelById.get(reading.model).title):reading.label||reading.model;
function exportReadings(data){
  download('iraq-lab-readings.csv',csv([['experiment','label','date','value','unit','inputs'],
    ...data.map(row=>[row.model,row.label,row.at,row.value,row.unit,JSON.stringify(row.inputs)])]),'text/csv;charset=utf-8');
}
export function journal(ctx) {
  const {data}=ctx;
  const completed=new Set(data.journal.map(row=>row.model).filter(id=>modelById.has(id)));
  const scored=Object.entries(data.assessments);
  const mastered=scored.filter(([,stats])=>stats.correct>0).length;
  const revisit=scored.filter(([,stats])=>stats.correct===0);
  const notes=el('textarea',{maxlength:12000,value:data.notes});
  const filter=el('select',{'aria-label':lang('اختر تجربة لمقارنة قراءاتها','Choose an experiment to compare readings')},
    [...new Set(data.journal.map(row=>row.model))].map(id=>el('option',{value:id},modelName(data.journal.find(row=>row.model===id)))));
  const comparison=el('div',{class:'stack'});
  function compare(){
    const rows=data.journal.filter(x=>x.model===filter.value).slice(0,40).reverse();
    if(rows.length<2){comparison.replaceChildren(empty(lang('احفظ قراءتين للتجربة نفسها حتى تقارن بينهما.','Save two readings from the same experiment to compare them.')));return;}
    const unit=rows.at(-1).unit;
    const compatible=rows.filter(row=>row.unit===unit);
    if(compatible.length<2){comparison.replaceChildren(empty(lang('يلزم وجود قراءتين بالوحدة نفسها.','Two readings with the same output unit are needed.')));return;}
    comparison.replaceChildren(plot(compatible.map((row,i)=>({x:i+1,y:row.value})),{xLabel:'run',yLabel:unit}),
      el('p',{class:'muted'},lang('الفرق بين آخر وأول قراءة معروضة','Difference between latest and earliest displayed readings')+
        ' · '+format(compatible.at(-1).value-compatible[0].value,locale)+' '+unit),
      table([lang('التشغيل','Run'),lang('المدخلات','Inputs'),lang('الناتج','Output')],
        compatible.map((row,i)=>[i+1,el('bdi',{class:'formula'},Object.entries(row.inputs).map(([k,v])=>k+' = '+v).join(' · ')),format(row.value,locale)+' '+unit])));
  }
  compare();filter.addEventListener('change',compare);
  const paths=labs.map(lab=>{
    const items=catalog.filter(model=>model.group===lab.id);
    const finished=items.filter(model=>completed.has(model.id)).length;
    const sequence=Object.keys(levelLabels).flatMap(level=>items.filter(item=>item.level===level));
    const next=sequence.find(model=>!completed.has(model.id));
    return panel(el('h3',{},label(lab.title)),el('progress',{class:'progress',max:items.length,value:finished,
      'aria-label':label(lab.title)}),el('p',{class:'tag'},finished+' / '+items.length),
      next&&link('#exp/'+next.id,lang('التجربة التالية','Next experiment'),'button small','arrow'));
  });
  return el('div',{class:'wrap page'},heading(lang('سجل مختبري','My lab journal'),
    lang('قراءاتك وتقاريرك ومسارات التعلّم المحفوظة على هذا المتصفح.','Your readings, reports and learning paths stored in this browser.')),
    el('div',{class:'stack'},
      el('div',{class:'grid three'},[[completed.size,lang('تجربة مسجّلة','Experiments with saved readings')],
        [data.journal.length,lang('قراءة محفوظة','Stored readings')],[data.reports.length,lang('تقرير','Reports')]].map(([n,k])=>
        panel(el('div',{class:'output'},el('strong',{},n)),el('p',{class:'muted'},k)))),
      panel(el('div',{class:'card-head'},el('h2',{},lang('القراءات','Readings')),
        button(lang('تصدير CSV','Export CSV'),()=>exportReadings(data.journal),'small',{disabled:!data.journal.length})),
        data.journal.length?table([lang('التجربة','Experiment'),lang('الوقت','Time'),lang('القراءة','Reading')],
          data.journal.map(row=>[link('#exp/'+row.model,modelName(row),'back'),locDate(row.at),el('bdi',{},format(row.value,locale)+' '+row.unit)])):
          empty(lang('شغّل تجربة واحفظ النتيجة لتظهر هنا.','Run an experiment and save the result to see it here.'))),
      panel(el('div',{class:'card-head'},el('h2',{},lang('مقارنة القراءات','Compare readings')),data.journal.length?filter:null),comparison),
      el('div',{class:'grid two'},
        panel(el('div',{class:'card-head'},el('h2',{},lang('تقاريري','Reports'))),
          data.reports.length?el('div',{class:'data-list'},data.reports.map(report=>link('#report/'+report.id,report.title,'back','arrow'))):
            empty(lang('أنشئ تقريراً من صفحة التجربة.','Create a report from an experiment.'))),
        panel(el('div',{class:'card-head'},el('h2',{},lang('المفضلة','Favorites'))),
          data.favorites.length?el('div',{class:'data-list'},data.favorites.map(id=>{
            const model=modelById.get(id);
            const custom=data.projects.find(project=>project.id===id);
            return link('#exp/'+id,model?label(model.title):lang(custom.ar,custom.en),'back','arrow');
          })):empty(lang('لم تحفظ تجربة في المفضلة بعد.','No favorited experiments yet.')))),
      panel(el('h2',{},lang('التحقق من الفهم','Knowledge checks')),
        el('p',{class:'muted'},mastered+' '+lang('تجربة أجبت عن سؤالها بنجاح','experiments with a correct answer')),
        revisit.length?el('div',{class:'actions'},revisit.slice(0,12).map(([id])=>link('#exp/'+id,label(modelById.get(id).title),'button small','arrow'))):
          el('p',{class:'muted'},lang('تظهر هنا التجارب التي تحتاج إلى إعادة المحاولة.','Experiments to revisit appear here after a first attempt.'))),
      panel(el('div',{class:'card-head'},el('h2',{},lang('دفتر ملاحظاتي','My science notebook'))),
        formField(lang('ملاحظات شخصية','Personal notes'),notes),
        el('div',{class:'actions'},button(lang('احفظ الملاحظات','Save notes'),()=>{
          if(ctx.save({...ctx.data,notes:notes.value}))notify(lang('تم حفظ الملاحظات.','Notes saved.'));
        },'primary'))),
      el('section',{class:'stack'},el('h2',{},lang('مسارات التعلّم','Learning paths')),el('div',{class:'grid'},paths))));
}
const reportFields=[
  ['title','عنوان التجربة','Experiment title'],['student','اسم الطالب (اختياري)','Student name (optional)'],
  ['objective','الهدف','Objective'],['intro','المقدمة','Introduction'],['theory','المعادلات والأساس النظري','Equations and theory'],
  ['method','الأدوات وخطوات العمل','Tools and method'],['discussion','المناقشة','Discussion'],['conclusion','الاستنتاج','Conclusion'],['sources','المصادر','Sources']
];
export function report(ctx,id){
  let saved=ctx.data.reports.find(row=>row.id===id);
  if(!saved)return el('div',{class:'wrap page'},heading(lang('التقرير غير موجود','Report unavailable')),link('#journal',lang('السجل','Journal'),'button'));
  const widgets=Object.fromEntries(reportFields.map(([key],index)=>[key,el(index<2?'input':'textarea',{value:saved[key],
    maxlength:2500,class:key==='theory'?'code':'',required:key==='title'})]));
  const renderReport=()=>({...saved,...Object.fromEntries(Object.entries(widgets).map(([k,node])=>[k,node.value]))});
  const readings=()=>table([lang('المتغير','Variable'),lang('القراءة','Reading')],[
    ...Object.entries(saved.inputs).map(([key,value])=>[key,format(value,locale)]),
    [lang('الناتج','Output'),el('bdi',{},format(saved.result,locale)+' '+saved.unit)]]);
  const model=modelById.get(saved.model);
  const ref=model?.reference;
  const comparable=model&&model.fields.every(field=>saved.inputs[field.key]===field.value);
  const error=ref&&comparable&&saved.result!==null?
    el('p',{},lang('الفرق النسبي عن القيمة المرجعية','Relative difference from reference')+' · ',el('bdi',{dir:'ltr'},format(Math.abs((saved.result-ref)/ref)*100,locale)+'%')):null;
  const measured=()=>saved.samples?.length?table(
    [lang('القياس','Measurement'),lang('القراءة','Reading'),lang('إعداد القياس','Conditions')],
    saved.samples.map(row=>[row.name,el('bdi',{},format(row.value,locale)+' '+row.unit),el('bdi',{dir:'ltr'},row.meta)])):null;
  const charts=()=>saved.rows.length?plot(saved.rows,{xLabel:model?.fields[0].key??'x',yLabel:saved.unit}):null;
  const print=el('div',{class:'print-only'});
  function printable(){
    const state=renderReport();
    print.replaceChildren(...[el('h1',{},state.title),el('p',{},locDate(saved.at)),
      ...reportFields.slice(1).filter(([key])=>state[key]).map(([key,ar,en])=>el('section',{},
        el('h2',{},lang(ar,en)),el('pre',{dir:key==='theory'?'ltr':'auto'},state[key]))),
      readings(),measured(),charts(),error?.cloneNode(true)].filter(Boolean));
    document.body.classList.add('print-report');
    window.print();
    document.body.classList.remove('print-report');
  }
  return el('div',{class:'wrap page'},print,el('div',{class:'no-print'},
    link('#journal',lang('سجل مختبري','My lab'),'back','arrow'),heading(saved.title,locDate(saved.at)),
    el('div',{class:'workspace'},el('aside',{class:'work-side'},panel(
      el('h2',{},lang('قراءات التقرير','Report readings')),readings(),measured(),charts(),error)),
      panel(el('form',{on:{submit:event=>{
        event.preventDefault();
        const created=renderReport();
        if(ctx.save({...ctx.data,reports:ctx.data.reports.map(row=>row.id===id?created:row)})){
          saved=created;notify(lang('تم حفظ التقرير.','Report saved.'));
        }
      }}},el('div',{class:'form-grid'},reportFields.map(([key,ar,en],i)=>formField(lang(ar,en),widgets[key],i>=2))),
      el('div',{class:'actions'},el('button',{class:'primary',type:'submit'},lang('حفظ التقرير','Save report')),
        button(lang('طباعة / حفظ PDF','Print / save PDF'),printable),
        button('JSON',()=>download('iraq-lab-report.json',JSON.stringify(renderReport(),null,2))),
        button('CSV',()=>download('iraq-lab-report.csv',csv([['field','value'],...Object.entries(saved.inputs),['result',saved.result],['unit',saved.unit],[],['x','y'],...saved.rows.map(row=>[row.x,row.y]),...(saved.samples?.length?[[],['measurement','value','unit','conditions'],...saved.samples.map(row=>[row.name,row.value,row.unit,row.meta])]:[])]),'text/csv;charset=utf-8'))))))));
}
export function settings(ctx){
  const file=el('input',{type:'file',accept:'.json,application/json'});
  const motion=el('input',{type:'checkbox',checked:ctx.data.reduced});
  const note=el('p',{role:'status',class:'muted'});
  file.addEventListener('change',async()=>{
    const selected=file.files[0];
    if(!selected)return;
    try{
      if(selected.size>maxImportBytes)throw new Error();
      const data=checkBackup(JSON.parse(await selected.text()));
      if(window.confirm(lang('الاستعادة تستبدل البيانات الموجودة على هذا المتصفح. هل تريد المتابعة؟','Restoring will replace the data in this browser. Continue?'))&&ctx.save(data)){
        setLocale(data.locale);
        ctx.render();
        notify(lang('تمت استعادة البيانات.','Backup restored.'));
      }
    }catch{note.textContent=lang('النسخة غير صالحة أو حجمها أكبر من الحد.','Invalid backup or size limit exceeded.');}
    finally{file.value='';}
  });
  motion.addEventListener('change',()=>{
    if(ctx.save({...ctx.data,reduced:motion.checked}))document.documentElement.classList.toggle('reduced',motion.checked);
  });
  return el('div',{class:'wrap page'},heading(lang('الإعدادات والبيانات','Settings and data')),
    el('div',{class:'stack'},
      panel(el('h2',{},lang('الخصوصية','Privacy')),el('p',{class:'muted'},
        lang('وضع الفرد يحفظ التقدم والتقارير على هذا المتصفح. فتح مصدر علمي ينتقل إلى موقع خارجي. مسح بيانات المتصفح يزيل سجلك المحلي.',
          'Individual mode stores progress and reports in this browser. Scientific references open external websites. Clearing browser data removes your local journal.')),
        el('div',{class:'actions'},link('#school',lang('مساحة الصف المحلية','Local classroom workspace'),'button small'))),
      panel(el('h2',{},lang('الحركة وإمكانية الوصول','Motion and accessibility')),
        el('label',{class:'actions'},motion,lang('تقليل الحركة','Reduce motion'))),
      panel(el('h2',{},lang('النسخ الاحتياطية','Backups')),
        el('div',{class:'actions'},button(lang('تنزيل نسخة JSON','Download JSON backup'),
          ()=>download('iraq-lab-backup.json',JSON.stringify(ctx.data,null,2)),'primary')),
        formField(lang('استعادة نسخة JSON','Restore JSON backup'),file),note),
      panel(el('h2',{},lang('مسح البيانات المحلية','Erase local data')),
        el('div',{class:'actions'},button(lang('امسح السجل والمشاريع والتقارير','Erase journal, projects and reports'),()=>{
          if(window.confirm(lang('هذا يمسح البيانات المحلية في هذا المتصفح. هل تريد المتابعة؟','This erases local data in this browser. Continue?'))&&ctx.save({...initial(),locale:ctx.data.locale})){
            notify(lang('تم مسح البيانات.','Data erased.'));ctx.render();
          }
        })))));
}

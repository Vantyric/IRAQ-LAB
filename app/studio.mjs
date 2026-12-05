import {customModel,maxImportBytes,makeId} from './storage.mjs';
import {defaults,run,samples,format} from './engine.mjs';
import {plot} from './plot.mjs';
import {el,link,button,panel,heading,formField,empty,notify,download,lang,locale} from './ui.mjs';

const templates={
  linear:{ar:'المسافة بسرعة ثابتة',en:'Distance at constant speed',formula:'t*v',unit:'m',
    scope:'d = vt · constant speed / سرعة ثابتة',fields:[
      {key:'t',ar:'الزمن',en:'Time',unit:'s',min:0,max:30,value:4},
      {key:'v',ar:'السرعة',en:'Speed',unit:'m/s',min:0,max:30,value:5}
    ]},
  decay:{ar:'اضمحلال أسي',en:'Exponential decay',formula:'v*exp(-k*t)',unit:'',
    scope:'Constant decay coefficient / معامل اضمحلال ثابت',fields:[
      {key:'t',ar:'الزمن',en:'Time',unit:'s',min:0,max:30,value:4},
      {key:'v',ar:'القيمة الابتدائية',en:'Initial value',unit:'',min:0,max:100,value:5},
      {key:'k',ar:'معامل الاضمحلال',en:'Decay coefficient',unit:'1/s',min:.001,max:1,value:.2}
    ]}
};
const makeCustomId=()=> 'custom-'+makeId();
export function studio(ctx,id){
  const existing=ctx.data.projects.find(project=>project.id===id);
  let current=structuredClone(existing||{...templates.linear,id:makeCustomId()});
  const editor=el('div',{class:'stack'});
  const preview=el('div',{role:'status'});
  const message=el('p',{class:'error',role:'status'});
  const file=el('input',{type:'file',accept:'.json,application/json'});
  const setDraft=value=>{current=value;render();showPreview();};
  function validate(value){
    const model=customModel(value);const inputs=defaults(model);
    return {model,inputs,y:run(model,inputs),points:samples(model,inputs)};
  }
  function showPreview(){
    message.textContent='';
    try{
      const {model,inputs,y,points}=validate(current);
      preview.replaceChildren(panel(el('h2',{},lang('معاينة التجربة','Experiment preview')),
        el('div',{class:'output'},el('strong',{dir:'ltr'},format(y,locale)),el('span',{dir:'ltr'},model.unit)),
        plot(points,{xLabel:model.fields[0].key,yLabel:model.unit,selected:{x:inputs[model.fields[0].key],y}})));
    }catch{
      preview.replaceChildren();
      message.textContent=lang('تحقق من المعادلة والأسماء والنطاقات. استخدم رموزاً إنجليزية للمتغيرات بحد أقصى ثمانية.','Check the expression, names and ranges. Use up to eight variables with English identifiers.');
    }
  }
  function persist(event){
    event.preventDefault();
    try{
      validate(current);
      const found=ctx.data.projects.some(p=>p.id===current.id);
      if(!found&&ctx.data.projects.length>=100){message.textContent=lang('بلغت الحد الأقصى للتجارب المخصصة.','Custom experiment limit reached.');return;}
      const projects=found?ctx.data.projects.map(p=>p.id===current.id?structuredClone(current):p):[structuredClone(current),...ctx.data.projects];
      if(ctx.save({...ctx.data,projects})){
        notify(lang('تم حفظ التجربة.','Experiment saved.'));
        location.hash='#exp/'+current.id;
      }
    }catch{showPreview();}
  }
  file.addEventListener('change',async()=>{
    const input=file.files[0];
    if(!input)return;
    try{
      if(input.size>maxImportBytes)throw new Error();
      const raw=JSON.parse(await input.text());
      if(!raw||raw.kind!=='iraq-lab-experiment'||raw.version!==1)throw new Error();
      const project={...raw.project,id:makeCustomId()};
      validate(project);setDraft(project);
    }catch{message.textContent=lang('ملف التجربة غير صالح.','Invalid experiment file.');}
    finally{file.value='';}
  });
  function reorder(from,to){
    if(!Number.isInteger(from)||from<0||from>=current.fields.length||to<0||to>=current.fields.length||from===to)return;
    const [row]=current.fields.splice(from,1);
    current.fields.splice(to,0,row);
    render();showPreview();
  }
  function fields(){
    return current.fields.map((row,index)=>{
      const attributes={class:'form-grid',on:{dragover:event=>event.preventDefault(),drop:event=>{
        const dragging=event.dataTransfer.getData('application/x-iraq-lab-index');
        if(/^\d+$/.test(dragging))reorder(Number(dragging),index);
      }}};
      return el('fieldset',attributes,
        el('legend',{draggable:'true',title:lang('اسحب لتغيير ترتيب المتغير','Drag to reorder this variable'),on:{dragstart:event=>{
          event.dataTransfer.setData('application/x-iraq-lab-index',String(index));
        }}},lang('متغير','Variable')+' '+(index+1)),
        [['key','الرمز','Symbol','text'],['ar','الاسم العربي','Arabic label','text'],['en','الاسم الإنجليزي','English label','text'],
          ['unit','الوحدة','Unit','text'],['min','الحد الأدنى','Minimum','number'],['max','الحد الأعلى','Maximum','number'],
          ['value','القيمة الأصلية','Initial value','number']].map(([key,ar,en,type])=>{
          const number=type==='number';
          return formField(lang(ar,en),el('input',{type,value:row[key],class:key==='key'?'code':'',
            maxlength:number?null:key==='key'?12:50,step:number?'any':null,required:['key','min','max','value'].includes(key),
            on:{input:event=>{row[key]=number?event.target.valueAsNumber:event.target.value;}}}));
        }),
        el('div',{class:'actions'},
          button(lang('تقديم','Move up'),()=>reorder(index,index-1),'small',{disabled:index===0}),
          button(lang('تأخير','Move down'),()=>reorder(index,index+1),'small',{disabled:index===current.fields.length-1}),
          button(lang('إزالة','Remove'),()=>{current.fields.splice(index,1);render();showPreview();},'small',{disabled:current.fields.length===1})));
    });
  }
  function render(){
    const props=[['ar','اسم التجربة بالعربية','Arabic experiment title',85],['en','اسم التجربة بالإنجليزية','English experiment title',85],
      ['formula','المعادلة','Equation',512],['unit','وحدة الناتج','Output unit',30],['scope','مجال النموذج وافتراضاته','Model scope and assumptions',500]];
    editor.replaceChildren(el('form',{class:'stack',on:{submit:persist}},
      el('div',{class:'form-grid'},props.map(([key,ar,en,max])=>formField(lang(ar,en),el('input',{
        value:current[key],maxlength:max,required:['ar','en','formula'].includes(key),class:key==='formula'?'code':'',
        on:{input:event=>{current[key]=event.target.value;}}}),key==='scope'))),
      el('p',{class:'muted'},lang('المتغير الأول هو محور الرسم. اسحب عنوان المتغير أو استعمل أزرار الترتيب.','The first variable controls the plot axis. Drag variable headers or use the reorder buttons.')),
      fields(),button(lang('أضف متغيراً','Add variable'),()=>{
        let index=current.fields.length;
        while(current.fields.some(field=>field.key==='x'+index))index++;
        current.fields.push({key:'x'+index,ar:'',en:'',unit:'',min:0,max:10,value:1});render();
      },'small',{disabled:current.fields.length>=8}),
      el('div',{class:'actions'},button(lang('معاينة','Preview'),showPreview),
        el('button',{type:'submit',class:'primary'},lang('حفظ وتشغيل','Save and run')),
        button(lang('تصدير JSON','Export JSON'),()=>{try{
          validate(current);download(current.id+'.json',JSON.stringify({kind:'iraq-lab-experiment',version:1,project:current},null,2));
        }catch{showPreview();}}),
        existing&&button(lang('استنساخ','Duplicate'),()=>{current={...structuredClone(current),id:makeCustomId()};showPreview();notify(lang('أنشئت مسودة مستقلة.','Independent draft created.'));}))));
  }
  render();showPreview();
  const list=ctx.data.projects.length?el('div',{class:'data-list'},ctx.data.projects.map(project=>el('div',{class:'data-row'},
    link('#exp/'+project.id,lang(project.ar,project.en),'back'),
    link('#studio/'+project.id,lang('تعديل','Edit'),'button small')))):empty(lang('تجاربك المخصصة تظهر هنا بعد الحفظ.','Your saved experiments will appear here.'));
  return el('div',{class:'wrap page'},heading('IRAQ LAB Studio',lang('ابنِ نموذجاً بمعادلة ومتغيرات قابلة للتعديل.','Build a model using an equation and adjustable variables.')),
    el('div',{class:'filterbar'},link('#studio/graph',lang('افتح استوديو العُقد','Open Graph Studio'),'button secondary','nodes')),
    el('div',{class:'workspace'},el('aside',{class:'work-side'},panel(el('h2',{},lang('القوالب والتجارب المحفوظة','Templates and saved experiments')),
      el('div',{class:'actions'},Object.values(templates).map(template=>button(lang(template.ar,template.en),
        ()=>setDraft({...structuredClone(template),id:makeCustomId()}),'small'))),
      list,formField(lang('استيراد تجربة JSON','Import experiment JSON'),file))),
      el('div',{class:'work-main'},panel(editor,message),preview)));
}

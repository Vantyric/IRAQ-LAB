import {button,el,formField,link,lang,notify,download,table,locale} from '../ui.mjs';
import {csv,makeId} from '../storage.mjs';
import {format} from '../engine.mjs';

export const t=(ar,en)=>lang(ar,en);
export const pair=values=>lang(...values);
export function replaceContent(container,...items){
  container.replaceChildren(...items.flat(Infinity).filter(item=>item!==null&&item!==undefined&&item!==false));
}
export function replaceControls(container,nodes){
  const prior=document.activeElement;
  const key=container.contains(prior)?prior.getAttribute('data-control-key'):null;
  container.replaceChildren(...nodes);
  if(key){
    [...container.querySelectorAll('[data-control-key]')].find(element=>element.getAttribute('data-control-key')===key)
      ?.focus({preventScroll:true});
  }
}
export function chooser(title,options,value,onChange){
  const control=el('select',{},options.map(([id,name])=>el('option',{value:id,selected:value===id},name)));
  control.addEventListener('change',()=>onChange?.(control.value));
  return {control,node:formField(title,control)};
}
export function section(title,...items){return el('section',{class:'im-panel'},el('h2',{},title),items);}
export const badge=(label,value,unit)=>el('div',{class:'im-gauge'},el('span',{},label),el('strong',{dir:'ltr'},value),
  unit&&el('small',{dir:'ltr'},unit));
export function page(title,sub,view,aside,panel,header){
  const stage=view.querySelector('.im-stage');
  const gauges=view.querySelector('.im-gauges');
  const drawer=el('div',{class:'im-drawer',hidden:true},view,aside,panel);
  const toggle=button(t('الأدوات والتعليمات','Tools and instructions'),()=>{
    drawer.hidden=!drawer.hidden;
    toggle.setAttribute('aria-expanded',String(!drawer.hidden));
  },'im-btn',{'aria-expanded':'false'});
  return el('div',{class:'im-page im-simulator'},
    el('header',{class:'im-hud'},link('#immersive',t('خروج','Exit'),'back','arrow'),
      el('h1',{},title),toggle,header),
    stage,gauges,drawer);
}
export function persist(ctx,id,state){
  if(ctx.save({...ctx.data,immersive:{...ctx.data.immersive,[id]:state}}))notify(t('انحفظت الجلسة على هذا الجهاز.','Session saved on this device.'));
}
export function report(ctx,{title,model,value,unit,source,method,notes,conclusion,theory='',inputs={},samples=[]}){
  const id=makeId();
  const draft={id,at:new Date().toISOString(),model,title,student:'',objective:title,intro:'',
    theory,method,result:value,unit,discussion:notes,conclusion,sources:source,inputs,rows:[],samples:samples.slice(-30)};
  if(ctx.save({...ctx.data,reports:[draft,...ctx.data.reports].slice(0,150)}))location.hash='#report/'+id;
}
export function results(state,{columns,labels,csvRows,report,stage,save,id,errorNames}){
  const body=el('div',{class:'im-log-body'});
  const toolbar=el('div',{class:'actions'});
  const panel=section(t('سجل القياسات','Measurement notebook'),toolbar,body);
  function update(s){
    toolbar.replaceChildren(button(t('احفظ الجلسة','Save session'),()=>save(s),'small'),
      button(t('نزّل لقطة PNG','Snapshot PNG'),stage.snapshot,'small'),
      button('JSON',()=>download(id+'.json',JSON.stringify(s,null,2)),'small'),
      button('CSV',()=>download(id+'.csv',csv(csvRows(s)),'text/csv;charset=utf-8'),'small',{disabled:!s.readings.length}),
      button(t('جهّز تقرير PDF','Prepare PDF report'),()=>report(s),'small',{disabled:!s.readings.length}));
    const rows=s.readings.map(row=>columns.map(key=>typeof row[key]==='number'?format(row[key],locale):row[key]));
    replaceContent(body,rows.length?table(labels,rows):el('p',{class:'muted'},
      t('القراءات تظهر هنا بعد القياس والتثبيت.','Captured instrument readings appear here.')),
      s.errors.length?el('details',{},el('summary',{},t('محاولات تحتاج مراجعة','Attempts to review')+' · '+s.errors.length),
        el('ul',{},s.errors.slice(-8).map(error=>el('li',{},pair(errorNames[error]))))):null);
  }
  update(state);
  return {update,panel};
}

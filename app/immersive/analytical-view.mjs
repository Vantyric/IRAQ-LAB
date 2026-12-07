import {el,button,download,table} from '../ui.mjs';
import {csv} from '../storage.mjs';
import {plot} from '../plot.mjs';
import {world,room} from './space.mjs';
import {createStage} from './stage.mjs';
import {badge,chooser,page,persist,report,section,t} from './shared.mjs';
import {stationLinks} from './station-view.mjs';
import {analysisStart,analysisStep,titration,fractionate,samples,doses} from './analytical.mjs';

const actions={
  mount:['ثبّت الكأس','Place receiver'], dispense:['افتح صمام السحاحة','Operate stopcock'],
  stir:['شغّل التحريك','Mix sample'],record:['سجّل قراءة pH','Record pH'],
  paper:['ركّب ورقة الترشيح','Fit filter paper'],filter:['مرّر دفعة المعلّق','Pour suspension']
};
const labels={strong:['حمض قوي','Strong acid'],weak:['حمض ضعيف','Weak acid'],buffer:['محلول منظّم','Buffer']};
const errors={receiver:['ضع الكأس تحت السحاحة أولاً.','Place the receiver below the burette first.'],
  mix:['حرّك المحلول قبل قراءة pH.','Mix the sample before reading pH.'],empty:['نفد المخزون.','The stock is empty.'],
  paper:['ركّب ورقة الترشيح داخل القمع.','Fit paper inside the funnel first.'],duplicate:['سُجلت هذه الجرعة.','This dose has already been recorded.']};
const at={valve:[0,1.77,-.065],stir:[.27,.45,.30],pad:[0,.62,-.23],paper:[-2.25,.26,.86],
  funnel:[1.81,1.84,-.26],feed:[2.66,.40,.63],receiver:[-1.90,.56,-.55]};
function scene(s,drag){
  const o=world();room(o,'science');
  o.box(0,.065,0,7.7,.13,4.35,'#506865');
  o.assets.push({id:'analytical-stand',at:[0,.15,0],dials:{valve:s.delivered*.16}});
  function anchor(key,point,radius,kind='button'){o.feature(key,point,radius,{kind,minRadius:5});}
  for(const [key,r] of [['valve',.15],['stir',.12],['pad',.36],['funnel',.32]])anchor(key,at[key],r);
  const pos=(id,rest)=>drag?.id===id&&drag.at?[drag.at[0],.56,drag.at[1]]:rest;
  function vessel(x,y,z,r,h,fill,color){
    o.rings(x,y,z,r*.91,r,h,'#b1e0df',{alpha:.33,sides:32,open:true});
    if(fill>0)o.rings(x,y+.018,z,r*.88,r*.93,h*.91*fill,color,{alpha:.76,sides:32});
  }
  const cup=pos('receiver',s.placed?[0,.62,-.23]:at.receiver);
  vessel(...cup,.32,.61,(25+s.delivered/10)/80,'#88c6c3');
  if(!s.placed)anchor('receiver',[cup[0],cup[1]+.25,cup[2]],.33,'part');
  const paper=pos('paper',s.filter?[1.81,1.37,-.26]:at.paper);
  o.rings(...paper,s.filter?.075:.26,s.filter?.405:.26,s.filter?.48:.018,'#e8dfc3',{open:true,sides:24});
  if(!s.filter)anchor('paper',paper,.28,'part');
  const feed=pos('feed',at.feed);
  vessel(...feed,.25,.50,1-s.filtered/5,'#b69b6f');anchor('feed',[feed[0],feed[1]+.24,feed[2]],.26,'part');
  vessel(1.81,.29,-.26,.29,.58,s.filtered/5,'#bed2ae');
  if(s.filtered)o.rings(1.81,1.54,-.26,.115,.141,.018*s.filtered,'#a3865c',{sides:18});
  if(s.delivered<500)o.rings(0,2.12,-.25,.099,.099,1.50*(1-s.delivered/500),'#6fb5bb',{alpha:.69,sides:26});
  o.label([-.93,.36,1.35],s.sample==='buffer'?'25 mL  /  BUFFER':'25 mL  /  0.100 M',{size:12});
  o.label([1.70,.27,1.37],'FILTRATE',{size:11});
  return o;
}
export function analyticalView(ctx){
  let state=ctx.data.immersive?.analysis??analysisStart(),selected=null;
  const gauge=el('div',{class:'im-gauges'}),log=el('div'),status=el('p',{role:'status'});
  const name=t('محطة المعايرة والترشيح','Titration and filtration');
  function apply(kind,value){
    const result=analysisStep(state,{kind,value});state=result.state;
    status.textContent=result.error?t(...errors[result.error]):'';
    if(status.textContent)stage.message(status.textContent);
    refresh();
  }
  const targets={receiver:'pad',paper:'funnel',feed:'funnel'};
  function drop(id,target){
    if(target===targets[id])apply({receiver:'mount',paper:'paper',feed:'filter'}[id]);
    selected=null;stage.select(null);
  }
  const stage=createStage({id:'analysis',title:name,reduced:ctx.data.reduced,initialView:{zoom:2.12,target:[.25,1.62,0]},
    scene:({drag})=>scene(state,drag),canDrag:id=>Object.hasOwn(targets,id),targetFor:(id,target)=>targets[id]===target,onDrop:drop,
    onClick(id){
      if(Object.hasOwn(targets,id)){selected=id;stage.select(id);}
      else if(selected)drop(selected,id);
      else if(id==='valve'||id==='stir')apply(id==='valve'?'dispense':'stir');
    }});
  const choice=chooser(t('العينة الافتراضية','Virtual sample'),samples.map(k=>[k,t(...labels[k])]),state.sample);
  const dose=chooser(t('جرعة الصمام','Valve delivery'),doses.map(n=>[String(n),n/10+' mL']),String(state.dose),n=>apply('dose',Number(n)));
  const downloadRows=()=>download('iraq-lab-titration.csv',csv([['sample','added_mL','volume_mL','pH_25C'],
    ...state.observations.map(d=>{const m=titration(state.sample,d);return [state.sample,m.added,m.volume,m.pH];})]),'text/csv');
  const exportBtn=button('CSV',downloadRows,'im-btn');
  const createReport=button(t('جهّز التقرير','Prepare report'),()=>{
    const added=state.observations.at(-1);
    const m=added===undefined?null:titration(state.sample,added),f=fractionate(state.filtered);
    report(ctx,{title:name,model:'volumetric',value:m?.pH??f.filtrateML,unit:m?'pH':'mL',inputs:m?{'titrant-ml':m.added}:{},
      theory:t('توازن الشحنة عند 25 °C وحفظ الحجم والكتلة','Charge balance at 25 °C and volume and mass conservation'),
      method:t('المعايرة على دفعات مع مزج قبل قراءة pH، والترشيح بورق مثالي.','Incremental titration with mixing before each pH reading, plus ideal-paper filtration.'),
      notes:t('العينة','Sample')+' · '+t(...labels[state.sample]),source:'https://openstax.org/books/chemistry/pages/14-7-acid-base-titrations',
      samples:[...state.observations.slice(-25).map(d=>({name:d/10+' mL',value:titration(state.sample,d).pH,unit:'pH',meta:'25 °C'})),
        {name:t('الراشح','Filtrate'),value:f.filtrateML,unit:'mL',meta:''},
        {name:t('الراسب المحتجز','Retained solid'),value:f.retainedMg,unit:'mg',meta:''}]});
  },'im-btn');
  function refresh(){
    const m=titration(state.sample,state.delivered),f=fractionate(state.filtered);
    gauge.replaceChildren(badge(t('الحجم المصروف','Delivered'),m.added.toFixed(1),'mL'),
      badge('pH',state.placed&&state.mixed?m.pH.toFixed(3):'—'),badge(t('الراشح','Filtrate'),f.filtrateML,'mL'),
      badge(t('الراسب المحتجز','Retained solid'),f.retainedMg,'mg'));
    const points=state.observations.map(d=>({x:d/10,y:titration(state.sample,d).pH}));
    log.replaceChildren(table([t('المعلّق المتبقي','Remaining feed')+' (mL)',t('المذاب في الراشح','Filtrate solute')+' (mg)',
      t('مخزون السحاحة','Burette stock')+' (mL)'],[[f.feedML,f.filtrateSoluteMg,m.remaining]]),
      ...(points.length?[table(['mL','pH'],points.map(p=>[p.x,p.y.toFixed(3)]))]:[]),
      ...(points.length>1?[plot(points,{xLabel:'mL',yLabel:'pH'})]:[]));
    exportBtn.disabled=!points.length;createReport.disabled=!points.length&&!state.filtered;stage.render();
  }
  refresh();
  return page(name,'',el('div',{class:'im-column'},stage.section,gauge,section(name,
    el('p',{},t('اسحب الكأس إلى المحرّك تحت السحاحة. اضغط الصمام ثم المحرّك وسجّل القراءة. للترشيح، اسحب الورقة ثم وعاء المعلّق إلى القمع.',
    'Drag the receiver onto the stir plate. Operate the stopcock, mix and record. For filtration, drag the paper and then the suspension to the funnel.')),
    choice.node,button(t('ابدأ بعينة جديدة','Start fresh sample'),()=>{state=analysisStart(choice.control.value);selected=null;stage.select(null);dose.control.value=String(state.dose);status.textContent='';refresh();},'im-btn'),
    dose.node,el('div',{class:'im-tray-row'},Object.entries(actions).map(([k,label])=>button(t(...label),()=>apply(k),'im-btn'))),status)),
    section(t('دفتر المحطة','Station notebook'),log,el('div',{class:'im-tray-row'},exportBtn,createReport)),null,el('div',{class:'im-tray-row'},stationLinks('analysis'),
      button(t('احفظ المحطة','Save station'),()=>persist(ctx,'analysis',state),'im-btn')));
}

import {catalog,modelById} from './catalog/index.mjs';
import {labs} from './catalog/labs.mjs';
import {levelLabels} from './catalog/levels.mjs';
import {readStore,writeStore,customModel} from './storage.mjs';
import {defaults,run,format} from './engine.mjs';
import {root,$,el,icon,link,button,panel,heading,empty,notify,setLocale,label,lang,locale} from './ui.mjs';

const local={
  getItem:key=>window.localStorage.getItem(key),
  setItem:(key,value)=>window.localStorage.setItem(key,value)
};
const loaded=readStore(local);
let data=loaded.data;
const ctx={
  get data(){return data;},
  save(next){
    try{writeStore(local,next);}
    catch{notify(lang('تعذّر حفظ البيانات. راجع مساحة التخزين أو نزّل نسخة احتياطية.','Could not save data. Check browser storage or download a backup.'));return false;}
    data=next;return true;
  },
  render:()=>route(false)
};

const labById=new Map(labs.map(lab=>[lab.id,lab]));
const byLab=id=>catalog.filter(model=>model.group===id);
const nav=[
  ['home','الرئيسية','Home'],['labs','المختبرات','Labs'],['studio','الاستوديو','Studio'],
  ['tools','الأدوات','Tools'],['library','المكتبة','Library'],['journal','سجلي','My lab']
];
function decorate(current) {
  document.documentElement.classList.toggle('reduced',data.reduced);
  const brand=el('a',{href:'#home',class:'brand'},el('img',{class:'brand-icon',src:'./icon-192.png',alt:'',width:44,height:44}),
    el('span',{class:'brand-name'},el('strong',{dir:'ltr'},'IRAQ LAB'),el('small',{},lang('مختبر العراق','Iraq Laboratory'))));
  const links=el('nav',{class:'navlinks','aria-label':lang('التنقل الرئيسي','Main navigation')},
    nav.map(([key,ar,en])=>el('a',{href:'#'+key,'aria-current':current===key?'page':null},lang(ar,en))));
  const language=button(lang('English','العربية'),()=>{
    const next=locale==='ar'?'en':'ar';
    if(ctx.save({...data,locale:next})){setLocale(next);route(false);}
  },'small ghost',{'aria-label':lang('English','العربية'),lang:lang('en','ar')});
  $('#top').replaceChildren(el('div',{class:'navbar wrap'},brand,links,
    el('div',{class:'navend'},language,link('#settings',lang('الإعدادات','Settings'),'button small ghost'))));
  $('#bottom').replaceChildren(el('div',{class:'wrap footer-row'},el('strong',{dir:'ltr'},'IRAQ LAB'),
    el('span',{},lang('اكتشف العلم. جرّب بنفسك. اصنع المستقبل.','Discover science. Experiment. Shape the future.')),
    link('#settings',lang('الخصوصية والبيانات','Privacy and data'),'back')));
}
const normalize=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g,'').replace(/[أإآ]/g,'ا').trim();
const matches=(query,...texts)=>texts.some(text=>normalize(text).includes(normalize(query)));
const modelsMatching=query=>catalog.filter(model=>matches(query,model.title.ar,model.title.en,model.id,
  label(labById.get(model.group).title),model.formula));
function searchBox(onInput,placeholder,wide=false) {
  const control=el('input',{type:'search','aria-label':placeholder,placeholder,on:{input:event=>onInput(event.target.value)}});
  return {input:control,node:el('label',{class:'search'+(wide?' wide':'')},icon('search'),control)};
}
function labCard(lab) {
  const count=byLab(lab.id).length;
  return el('a',{href:'#lab/'+lab.id,class:'card lab-card tone-'+lab.color},
    el('span',{class:'mark'},icon(lab.mark)),el('span',{class:'lab-count'},count+' '+lang('تجارب','experiments')),
    el('h3',{},label(lab.title)),el('p',{},label(lab.domain)),icon('arrow','arrow'));
}
function modelCard(model) {
  const group=labById.get(model.group);
  return el('a',{href:'#exp/'+model.id,class:'card experiment-card'},
    el('span',{class:'tag'},group?label(group.title):lang('تجربة مخصصة','Custom experiment')),
    el('h3',{},label(model.title)),el('p',{},locale==='ar'?model.title.en:model.title.ar),
    el('div',{class:'card-footer'},el('bdi',{class:'formula'},model.formula),icon('arrow','arrow')));
}
function featured(){
  return ['projectile','ohm','logic'].map(id=>modelCard(modelById.get(id)));
}
function home() {
  const list=el('div',{class:'grid'},labs.slice(0,8).map(labCard));
  const count=el('p',{class:'results-caption',role:'status'});
  const finder=searchBox(query=>{
    if(!query.trim()){
      list.replaceChildren(...labs.slice(0,8).map(labCard));count.textContent='';return;
    }
    const hits=modelsMatching(query);
    list.replaceChildren(...(hits.length?hits.slice(0,12).map(modelCard):[empty(lang('ماكو تجربة تطابق البحث.','No matching experiment.'))]));
    count.textContent=hits.length+' '+lang('نتيجة','matches');
  },lang('ابحث عن تجربة أو مختبر…','Search experiments or labs…'));
  finder.input.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&finder.input.value.trim()) location.hash='#labs?q='+encodeURIComponent(finder.input.value.trim());
  });
  const kepler=modelById.get('kepler');
  const range=el('input',{type:'range',min:1,max:12,step:.5,value:4,'aria-label':lang('نصف المحور الكبير بوحدة فلكية','Semimajor axis in astronomical units')});
  const output=el('output',{'aria-live':'off',dir:'ltr'});
  function orbit(){output.textContent=format(Number(range.value))+' au · '+format(run(kepler,{...defaults(kepler),a:Number(range.value)}))+' yr';}
  range.addEventListener('input',orbit);orbit();
  return el('div',{},
    el('section',{class:'hero-shell'},el('div',{class:'hero wrap'},el('div',{class:'hero-copy'},
      el('div',{class:'eyebrow'},lang('مختبر العراق الرقمي للعلوم والهندسة','Iraq’s digital science and engineering lab')),
      el('h1',{},lang('اكتشف العلم.','Discover science.'),el('br'),el('em',{},lang('جرّب بنفسك.','Experiment.')),el('br'),lang('اصنع المستقبل.','Shape the future.')),
      el('p',{},lang('غيّر المتغيرات وشاهد النتائج. نفّذ تجارب العلوم والهندسة وسجّل قراءاتك مباشرة من المتصفح.',
        'Change the variables and see the results. Run science and engineering experiments and record your readings in the browser.')),
      el('div',{class:'actions'},link('#labs',lang('استكشف المختبرات','Explore the labs'),'button primary','arrow'),
        link('#exp/projectile',lang('ابدأ تجربة','Try an experiment'),'button secondary','play')),
      el('div',{class:'metrics'},el('span',{},el('strong',{},labs.length),lang('مختبر تخصصي','subject labs')),
        el('span',{},el('strong',{},catalog.length),lang('تجربة حسابية','computational experiments')))),
      el('div',{class:'hero-art'},el('img',{src:'./orbit.jpg',alt:'',width:1200,height:800,fetchpriority:'high'}),
        el('div',{class:'demo'},el('span',{},lang('دور المدار','Orbital period')),range,output)))),
    el('section',{class:'im-entry-band'},
      el('div',{},el('h2',{},lang('ادخل المختبر ثلاثي الأبعاد','Step into the 3D lab')),
        el('p',{},lang('حضّر عيّنة في مختبر العلوم أو ركّب دائرة على الـbreadboard.','Prepare a science sample or assemble a circuit on the breadboard.'))),
      link('#immersive',lang('اختر طاولة العمل','Choose a workbench'),'button primary','arrow')),
    el('section',{class:'band'},el('div',{class:'wrap'},el('div',{class:'section-head'},
      el('div',{},el('h2',{},lang('المختبرات العلمية','Science and engineering labs')),
        el('p',{},lang('اختر تخصصك أو اعثر على تجربة مباشرة.','Choose a discipline or find an experiment.'))),finder.node),
      list,count,el('div',{class:'actions'},link('#labs',lang('عرض المختبرات كلها','View all labs'),'button ghost','arrow')))),
    el('section',{class:'band omega-home'},el('div',{class:'wrap'},
      el('div',{class:'section-head'},el('div',{},el('h2',{},lang('منصات العمل العلمي','Science workbenches')),
        el('p',{},lang('ركّب الأدوات، سجّل قياساتك، واربط النماذج.','Set up instruments, record measurements and connect models.')))),
      el('div',{class:'grid'},[
        ['#practicals','مختبرات إجرائية','Practical workbenches','orbit'],
        ['#tools/circuit-studio','استوديو الدوائر','Circuit Studio','bolt'],
        ['#studio/graph','استوديو العُقد','Graph Studio','nodes'],
        ['#assistant','المساعد العلمي','Science assistant','book']
      ].map(([url,ar,en,symbol])=>el('a',{class:'card experiment-card',href:url},
        el('span',{class:'mark'},icon(symbol)),el('h3',{},lang(ar,en)),el('div',{class:'card-footer'},icon('arrow','arrow'))))))),
    el('section',{class:'band tint'},el('div',{class:'wrap'},el('div',{class:'section-head'},
      el('div',{},el('h2',{},lang('تجارب للبدء','Experiments to start with')),
        el('p',{},lang('ابدأ بتجربة، غيّر أحد المتغيرات، ثم احفظ القراءة في سجلك.','Run an experiment, vary an input and save a reading to your lab journal.')))),
      el('div',{class:'grid three'},featured()))));
}
function labsPage(initial='') {
  const collection=el('div',{class:'grid'});
  const output=el('p',{class:'results-caption',role:'status'});
  const level=el('select',{'aria-label':lang('المستوى الدراسي','Learning level')},
    el('option',{value:''},lang('كل المستويات','All levels')),
    Object.entries(levelLabels).filter(([key])=>key!=='custom').map(([key,words])=>el('option',{value:key},lang(...words))));
  const render=query=>{
    const active=query.trim()||level.value;
    const hits=active?modelsMatching(query).filter(model=>!level.value||model.level===level.value):[];
    const children=active?(hits.length?hits.map(modelCard):[empty(lang('ماكو تجربة تطابق البحث.','No matching experiment.'))]):labs.map(labCard);
    collection.replaceChildren(...children);
    output.textContent=active?hits.length+' '+lang('تجربة','experiments'):'';
  };
  const finder=searchBox(render,lang('مثلاً قانون أوم أو RC','For example, Ohm’s law or RC'),true);
  finder.input.value=initial;render(initial);level.addEventListener('change',()=>render(finder.input.value));
  return el('div',{class:'wrap page'},heading(lang('المختبرات العلمية','Scientific laboratories'),
    lang('استكشف '+labs.length+' تخصصاً أو ابحث باسم التجربة أو معادلتها.','Browse '+labs.length+' disciplines or search by experiment or equation.')),
    el('div',{class:'filterbar'},finder.node,level,link('#practicals',lang('مختبرات إجرائية','Practical workbenches'),'button small','orbit')),output,collection);
}
function labPage(lab) {
  return el('div',{class:'wrap page'},link('#labs',lang('المختبرات','Labs'),'back','arrow'),heading(label(lab.title),label(lab.domain)),
    ['chemistry','electronics','electrical'].includes(lab.id)?el('div',{class:'filterbar'},
      link('#immersive/'+(lab.id==='chemistry'?'science':'circuit'),lang('ادخل المختبر 3D','Enter the 3D lab'),'button primary','arrow')):null,
    lab.id==='chemistry'?el('div',{class:'filterbar'},link('#tools/periodic',lang('الجدول الدوري','Periodic table'),'button small','flask')):null,
    el('div',{class:'grid three'},byLab(lab.id).map(modelCard)));
}
function library() {
  const list=el('div',{class:'data-list'});
  const count=el('p',{class:'tag',role:'status'});
  const render=query=>{
    const hits=modelsMatching(query);
    count.textContent=hits.length+' '+lang('مدخلاً','entries');
    list.replaceChildren(...(hits.length?hits.map(model=>{
      return panel(el('div',{class:'card-head'},el('h3',{},label(model.title)),el('span',{class:'tag'},label(labById.get(model.group).title))),
        el('p',{class:'muted'},label(model.scope)),el('p',{class:'formula'},model.formula),
        el('p',{class:'results-caption'},model.fields.map(field=>field.key+' · '+label(field.name)+(field.unit?' ('+field.unit+')':'')).join('، ')),
        el('div',{class:'actions'},link('#exp/'+model.id,lang('افتح التجربة','Open experiment'),'button small'),
          el('a',{class:'back',href:model.source,target:'_blank',rel:'noopener noreferrer'},lang('المصدر العلمي','Scientific source'))));
    }):[empty(lang('ماكو مدخل مطابق.','No matching entry.'))]));
  };
  const finder=searchBox(render,lang('ابحث باسم قانون أو تجربة…','Search for a formula or experiment…'),true);
  render('');
  return el('div',{class:'wrap page'},heading(lang('المكتبة العلمية','Science library'),lang('القوانين والرموز والافتراضات ومراجع التجارب.','Equations, symbols, assumptions and experiment references.')),
    el('div',{class:'filterbar'},finder.node,count),list);
}
function missing() {
  return el('div',{class:'wrap page'},heading(lang('الصفحة غير متوفرة','Page unavailable')),
    link('#home',lang('العودة للرئيسية','Back to home'),'button','arrow'));
}

let navigation=0;
async function route(moveFocus=true) {
  const version=++navigation;
  const hash=location.hash.substring(1)||'home';
  const [path,search='']=hash.split('?');
  const [page,id]=path.split('/');
  const active=['lab','exp','immersive'].includes(page)?'labs':page==='report'?'journal':page;
  decorate(active);
  document.title='IRAQ LAB · '+(nav.find(([key])=>key===active)?.[locale==='ar'?1:2]??lang('مختبر العراق','Iraq Laboratory'));
  let view;
  try{
    if(page==='home') view=home();
    else if(page==='labs')view=labsPage(new URLSearchParams(search).get('q')||'');
    else if(page==='lab'&&labById.has(id))view=labPage(labById.get(id));
    else if(page==='exp') {
      const custom=data.projects.find(project=>project.id===id);
      const model=modelById.get(id)||(custom&&customModel(custom));
      if(model)view=(await import('./experiment.mjs')).experiment(model,ctx);
    } else if(page==='library')view=library();
    else if(page==='immersive'){
      if(id==='gallery')view=(await import('./immersive/gallery.mjs')).gallery();
      else if(id==='analysis')view=(await import('./immersive/analytical-view.mjs')).analyticalView(ctx);
      else if(id==='optics'||id==='spin')view=(await import('./immersive/station-view.mjs')).stationView(ctx,id);
      else if(id==='science')view=(await import('./immersive/science-view.mjs')).scienceView(ctx);
      else if(id==='circuit')view=(await import('./immersive/circuit-view.mjs')).circuitView(ctx);
      else view=(await import('./immersive/index.mjs')).immersiveHome();
    }
    else if(page==='assistant')view=(await import('./omega/assistant-view.mjs')).assistantView();
    else if(page==='assessment')view=(await import('./omega/assessment-view.mjs')).assessment(ctx);
    else if(page==='practical'||page==='practicals'){
      const workbench=await import('./omega/procedure-view.mjs');
      view=page==='practical'?workbench.procedure(id,ctx):workbench.practicalIndex();
    }
    else if(page==='studio'&&id==='graph')view=(await import('./omega/graph-view.mjs')).graphStudio(ctx);
    else if(page==='studio')view=(await import('./studio.mjs')).studio(ctx,id);
    else if(page==='tools'&&id==='circuit-studio')view=(await import('./omega/circuit-view.mjs')).circuitStudio(ctx);
    else if(page==='tools')view=(await import('./tools.mjs')).tools(id);
    else if(['journal','report','settings'].includes(page)) view=(await import('./journal.mjs'))[page](ctx,id);
    else if(page==='school')view=await (await import('./school.mjs')).school();
  }catch(error){
    console.error(error);
    view=el('div',{class:'wrap page'},heading(lang('تعذّر فتح الصفحة','Could not open the page')),
      link('#home',lang('العودة للرئيسية','Back to home')));
  }
  if(version!==navigation)return;
  root.replaceChildren(view||missing());
  if(moveFocus){root.focus({preventScroll:true});window.scrollTo(0,0);}
}
setLocale(data.locale);
window.addEventListener('hashchange',()=>route());
window.addEventListener('storage',event=>{
  if(event.key==='iraq-lab:v1'){
    const reloaded=readStore(local);
    if(!reloaded.error){data=reloaded.data;setLocale(data.locale);route(false);}
  }
});
$('#skip').addEventListener('click',event=>{event.preventDefault();root.focus();});
if(loaded.error)notify(lang('تعذّرت قراءة البيانات المحلية. بقيت النسخة المخزنة على حالها حتى إجراء حفظ جديد.','Stored data could not be read. Its raw copy remains until a new save.'));
route(false);
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline cache unavailable',error));

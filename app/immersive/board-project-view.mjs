import {el,button,formField,download,notify} from '../ui.mjs';
import {makeId} from '../storage.mjs';
import {pair,t,section,chooser} from './shared.mjs';
import {projectLimit,projectFileLimit,boardTemplates,templateBoard,verifyBoardProject,readBoardProject} from './board-projects.mjs';

export function projectControls(ctx,board,load){
  const name=el('input',{maxlength:68,placeholder:t('اسم المشروع','Project name')});
  const status=el('p',{role:'status'});
  const select=chooser(t('المشاريع المحفوظة','Saved breadboards'),[['',t('اختَر مشروعاً','Choose a project')]],'',syncName);
  const template=chooser(t('قالب جاهز','Circuit template'),Object.entries(boardTemplates).map(([key,row])=>[key,pair(row.name)]),'schottky');
  const fromFile=el('input',{type:'file',accept:'.json,application/json'});
  const projects=()=>ctx.data.immersive?.boardProjects??[];
  const active=()=>projects().find(p=>p.id===select.control.value);
  function syncName(){if(active())name.value=active().name;}
  function refresh(id){
    select.control.replaceChildren(el('option',{value:''},t('اختَر مشروعاً','Choose a project')),
      ...projects().map(p=>el('option',{value:p.id},p.name)));
    select.control.value=id??'';
  }
  function save(copy){
    try{
      const list=projects(),id=!copy&&active()?active().id:makeId();
      if(list.length>=projectLimit&&!list.some(p=>p.id===id)){
        status.textContent=t('وصلت إلى حد المشاريع المحفوظة. صدّر اللوحة أو حدّث مشروعاً موجوداً.','Saved project limit reached. Export this board or update an existing project.');
        return;
      }
      const project=verifyBoardProject({id,name:name.value,board:board()});
      if(ctx.save({...ctx.data,immersive:{...ctx.data.immersive,boardProjects:[project,...list.filter(p=>p.id!==id)]}})){
        refresh(id);status.textContent=t('انحفظ المشروع.','Project saved.');
      }
    }catch{
      status.textContent=t('أدخل اسم المشروع ضمن ٦٨ حرفاً.','Use a project name of up to 68 characters.');
    }
  }
  function exportBoard(){
    try{
      const project=verifyBoardProject({id:makeId(),name:name.value.trim()||t('دائرة مختبر العراق','IRAQ LAB circuit'),board:board()});
      download('iraq-lab-board.json',JSON.stringify({kind:'iraq-lab-breadboard',version:1,project},null,2));
      status.textContent='';
    }catch{status.textContent=t('تعذّر تصدير المشروع.','Could not export the project.');}
  }
  let importRequest=0;
  fromFile.addEventListener('change',async()=>{
    const request=++importRequest;
    const file=fromFile.files[0];fromFile.value='';
    if(!file)return;
    try{
      if(file.size>projectFileLimit)throw Error('file size');
      const project=readBoardProject(await file.text());
      if(!fromFile.isConnected||request!==importRequest)return;
      select.control.value='';name.value=project.name;load(project.board);
      status.textContent=t('انفتحت نسخة الملف. احفظها لإضافتها إلى مشاريعك.','File opened. Save it to add it to your projects.');
    }catch{
      if(fromFile.isConnected&&request===importRequest)status.textContent=t('ملف لوحة غير صالح أو يتجاوز الحد.','Invalid breadboard file or file size limit exceeded.');
    }
  });
  const use=button(t('افتح المشروع','Open project'),()=>{
    const project=active();
    if(project){load(structuredClone(project.board));status.textContent='';}
    else notify(t('اختَر مشروعاً من القائمة.','Choose a saved project.'));
  },'im-btn');
  refresh();
  return section(t('مشاريع اللوحة','Breadboard projects'),template.node,
    button(t('افتح القالب','Open template'),()=>{
      const id=template.control.value;select.control.value='';name.value=pair(boardTemplates[id].name);
      load(templateBoard(id));status.textContent='';
    },'im-btn'),
    select.node,use,formField(t('اسم المشروع','Project name'),name),
    el('div',{class:'im-tray-row'},button(t('احفظ المشروع','Save project'),()=>save(false),'im-btn'),
      button(t('احفظ نسخة','Save a copy'),()=>save(true),'im-btn'),button(t('صدّر اللوحة','Export breadboard'),exportBoard,'im-btn')),
    formField(t('افتح ملف لوحة','Open breadboard file'),fromFile),status);
}

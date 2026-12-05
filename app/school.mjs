import {catalog} from './catalog/index.mjs';
import {el,link,button,heading,panel,formField,empty,table,lang,label,notify} from './ui.mjs';

const names={
  admin:['مدير','Administrator'],teacher:['مدرّس','Teacher'],student:['طالب','Student'],
  user_created:['إضافة حساب','Account created'],user_deactivated:['تعطيل حساب','Account deactivated'],
  department_created:['إضافة قسم','Department created'],class_created:['إضافة صف','Class created'],
  student_enrolled:['إلحاق طالب','Student enrolled'],task_created:['إضافة واجب','Assignment created'],
  report_submitted:['تسليم تقرير','Report submitted'],report_graded:['تقييم تقرير','Report graded']
};
const roleName=key=>names[key]?lang(...names[key]):key;
function input(type='text',max=100,min=2){
  return el('input',{type,required:true,maxlength:max,minlength:min,dir:type==='password'?'ltr':'auto'});
}
const number=(value,min=0,max=100)=>el('input',{type:'number',step:1,min,max,value:value??'',required:true});
const memo=(value='',maxlength=2500)=>el('textarea',{value,maxlength});
const ref=(key)=>el('a',{class:'back',href:'#exp/'+key},lang('افتح التجربة','Open experiment'));
const select=(items,getText)=>el('select',{required:true},el('option',{value:'',disabled:true,selected:true},lang('اختر','Choose')),
  items.map(item=>el('option',{value:item.id},getText(item))));
async function request(key,payload){
  const response=await fetch('./api/'+key,payload===undefined?{}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}
const errorText=error=>{
  if(error.status===429)return lang('انتظر خمس دقائق ثم أعد المحاولة.','Wait five minutes before trying again.');
  if(error.status===401)return lang('تحقق من بيانات الدخول أو افتح جلسة جديدة.','Check your credentials or start a new session.');
  if(error.status===403)return lang('حسابك لا يملك صلاحية تنفيذ العملية.','Your account does not have permission for this action.');
  if(error.status===409)return lang('البيانات موجودة أو لا يمكن تعديلها بعد التقييم.','This record already exists or was graded.');
  return lang('تعذّر تنفيذ العملية. راجع المدخلات واتصال الخادم المحلي.','Could not complete the action. Check the values and local server connection.');
};
export async function school(){
  const content=el('div',{class:'stack','aria-live':'polite'});
  const root=el('div',{class:'wrap page'},link('#settings',lang('الإعدادات','Settings'),'back','arrow'),
    heading(lang('مساحة الصف المحلية','Local classroom workspace'),
      lang('الصفوف والواجبات والتقارير على قاعدة بيانات الخادم المحلي.','Classes, assignments and reports run on the local server database.')),content);
  const msg=el('p',{role:'status',class:'error'});
  function form(action,title,fields){
    const submit=el('button',{type:'submit',class:'primary'},title);
    return el('form',{on:{submit:async event=>{
      event.preventDefault();submit.disabled=true;msg.textContent='';msg.className='muted';
      try{
        const body=Object.fromEntries(fields.map(([key,,node,kind])=>[key,kind==='number'?Number(node.value):node.value]));
        await request(action,body);await refresh();
        if(action!=='login')msg.textContent=lang('تم حفظ التغيير.','Change saved.');
      }catch(error){msg.className='error';msg.textContent=errorText(error);}
      finally{submit.disabled=false;}
    }}},el('div',{class:'form-grid'},fields.map(([,label,node])=>formField(label,node,node.tagName==='TEXTAREA'))),
      el('div',{class:'actions'},submit));
  }
  const classes=rows=>rows.length?table([lang('الصف','Class'),lang('القسم','Department'),lang('المدرّس','Teacher')],
    rows.map(row=>[row.title,row.department??'—',row.teacher??'—'])):empty(lang('لا صفوف حتى الآن.','No classes yet.'));
  const nameField=()=>['name',lang('اسم المستخدم','Username'),input('text',40,3)];
  const passwordField=()=>['password',lang('كلمة المرور','Password'),input('password',128,12)];
  function login(){
    content.replaceChildren(panel(el('h2',{},lang('دخول الصف','Classroom sign-in')),
      form('login',lang('تسجيل الدخول','Sign in'),[nameField(),passwordField()]),msg));
  }
  function admin(data){
    const teachers=data.users.filter(user=>user.role==='teacher'&&user.active);
    return [
      el('div',{class:'grid two'},
        panel(el('h2',{},lang('الحسابات','Accounts')),form('users',lang('أضف حساباً','Create account'),[
          nameField(),passwordField(),['role',lang('الدور','Role'),select([{id:'teacher'},{id:'student'}],x=>roleName(x.id))]
        ])),
        panel(el('h2',{},lang('الأقسام','Departments')),form('departments',lang('أضف قسماً','Create department'),[
          ['title',lang('القسم','Department'),input()]
        ]),el('p',{class:'muted'},data.departments.map(x=>x.title).join(' · ')))),
      panel(el('h2',{},lang('الصفوف','Classes')),classes(data.classes),
        form('classes',lang('أنشئ صفاً','Create class'),[
          ['title',lang('اسم الصف','Class title'),input()],
          ['teacher',lang('المدرّس','Teacher'),select(teachers,x=>x.name),'number'],
          ['department',lang('القسم','Department'),select(data.departments,x=>x.title),'number']
        ])),
      panel(el('h2',{},lang('إدارة الحسابات','Manage accounts')),
        table([lang('الاسم','Name'),lang('الدور','Role'),lang('الحالة','Status'),lang('الإجراء','Action')],data.users.map(user=>[
          user.name,roleName(user.role),user.active?lang('نشط','Active'):lang('معطّل','Disabled'),
          user.active&&user.role!=='admin'?button(lang('تعطيل الحساب','Disable account'),async()=>{
            if(!confirm(lang('تعطيل الحساب ينهي جلساته. هل تريد المتابعة؟','Disabling the account ends its sessions. Continue?')))return;
            try{await request('deactivate',{user:user.id});await refresh();}catch(error){msg.textContent=errorText(error);}
          },'small'):'—'
        ]))),
      panel(el('h2',{},lang('سجل الإدارة','Administration activity')),
        table([lang('العملية','Action'),lang('المستخدم','User'),lang('الهدف','Target'),lang('الوقت','Time')],
          data.audit.map(row=>[roleName(row.action),row.name,row.target,new Date(row.at*1000).toLocaleString()])))
    ];
  }
  function teacher(data){
    const classSelect=()=>['class',lang('الصف','Class'),select(data.classes,x=>x.title),'number'];
    return [
      panel(el('h2',{},lang('الصفوف','Classes')),classes(data.classes),
        form('members',lang('أضف طالباً','Enroll student'),[classSelect(),['student',lang('معرّف الطالب','Student username'),input('text',40,3)]]),
        table([lang('الصف','Class'),lang('الطالب','Student')],data.members.map(row=>[data.classes.find(c=>c.id===row.class_id)?.title??row.class_id,row.name]))),
      panel(el('h2',{},lang('الواجبات المختبرية','Lab assignments')),
        form('tasks',lang('أضف واجباً','Create assignment'),[classSelect(),['title',lang('العنوان','Title'),input('text',120)],
          ['model',lang('التجربة','Experiment'),select(catalog,labelModel)],['instructions',lang('التعليمات','Instructions'),memo()]]),
        table([lang('العنوان','Title'),lang('التجربة','Experiment'),lang('التعليمات','Instructions')],data.tasks.map(task=>[task.title,ref(task.model),task.instructions]))),
      el('section',{class:'stack'},el('h2',{},lang('تقارير الطلاب','Student reports')),data.submissions.length?data.submissions.map(report=>
        panel(el('h3',{},report.title+' · '+report.student),el('p',{class:'muted',dir:'auto'},report.result),
          form('grade',lang('احفظ التقييم','Save grade'),[
            ['submission','',el('input',{type:'hidden',value:report.id}),'number'],
            ['score',lang('الدرجة من مئة','Score out of 100'),number(report.score),'number'],
            ['feedback',lang('التعليق','Feedback'),memo(report.feedback||'')]
          ]))):empty(lang('لم تصل تقارير بعد.','No reports submitted yet.')))
    ];
  }
  const labelModel=model=>label(model.title);
  function student(data){
    return [
      panel(el('h2',{},lang('صفوفي','My classes')),classes(data.classes)),
      ...data.tasks.map(task=>{
        const result=memo(task.result||'',7500);result.required=true;
        return panel(el('h2',{},task.title),el('p',{class:'muted'},task.class_title),ref(task.model),el('p',{dir:'auto'},task.instructions),
          task.score!==null?el('div',{},el('strong',{},task.score+' / 100'),el('p',{dir:'auto'},task.feedback)):
          form('submit',lang('سلّم التقرير','Submit report'),[
            ['task','',el('input',{type:'hidden',value:task.id}),'number'],
            ['result',lang('نص التقرير','Report text'),result]
          ]));
      })
    ];
  }
  async function refresh(){
    try{
      const data=await request('dashboard');
      const page={admin,teacher,student}[data.user.role];
      content.replaceChildren(panel(el('div',{class:'card-head'},el('h2',{},data.user.name+' · '+roleName(data.user.role)),
        button(lang('تسجيل الخروج','Sign out'),async()=>{try{await request('logout',{});await refresh();}catch(error){msg.textContent=errorText(error);}}))),
        msg,...page(data));
    }catch(error){
      if(error.status===401){login();return;}
      content.replaceChildren(empty(lang('خادم الصف المحلي غير مفعّل. تشغيل الفرد والتجارب متاح من القائمة الرئيسية.',
        'Classroom mode is disabled on this server. Individual experiments are available from the main navigation.')));
    }
  }
  await refresh();
  return root;
}

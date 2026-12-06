import {stationLinks} from './station-view.mjs';
import {el,button,lang,link,locale,formField} from '../ui.mjs';
import {format} from '../engine.mjs';
import {scienceTasks,scienceStart,scienceStep,applyScience,scienceError,scaleValue,solutionProperties} from './chemistry.mjs';
import {scienceScene,scienceLocations} from './models.mjs';
import {createStage} from './stage.mjs';
import {t,pair,page,chooser,section,badge,results,persist,report,replaceControls,replaceContent} from './shared.mjs';

const labels={
  gloves:['القفازات','Gloves'],beaker:['كأس القياس','Beaker'],pipette:['الماصّة','Pipette'],probe:['مجس pH','pH probe'],
  flask:['الدورق','Flask'],tube:['أنبوب اختبار','Test tube'],box:['صندوق الأدوات','Tool case'],
  bench:['بساط التحضير','Preparation mat'],shelf:['رف الكأس','Beaker bay'],scale:['الميزان','Balance'],
  hotplate:['السخان','Hot plate'],sample:['قنينة العيّنة A','Sample A bottle'],water:['قنينة الماء','Water bottle'],base:['قنينة العيّنة B','Sample B bottle'],
  rinse:['محطة الشطف','Rinse station'],waste:['حاوية النفايات','Waste container'],rack:['حامل الأنابيب','Tube rack']
};
const targets={beaker:['bench','scale','shelf','hotplate'],pipette:['sample','water','base','beaker','rinse','waste'],
  probe:['beaker'],sample:['beaker'],water:['beaker'],base:['beaker'],flask:['shelf','bench','rack'],tube:['shelf','bench','rack']};
const highlights={ppe:['gloves'],bench:['beaker','bench'],scale:['beaker','scale'],tare:['scale'],
  'aspirate-sample':['pipette','sample'],'dispense-sample':['pipette','beaker'],rinse:['pipette','rinse'],
  'aspirate-water':['pipette','water'],'dispense-water':['pipette','beaker'],
  'aspirate-base':['pipette','base'],'dispense-base':['pipette','beaker'],ph:['probe','beaker'],'ph-final':['probe','beaker'],mass:['scale']};
const source='https://openstax.org/books/chemistry-2e/pages/14-2-ph-and-poh';
const friendly=id=>labels[id]?pair(labels[id]):id;
export function scienceView(ctx){
  let state=structuredClone(ctx.data.immersive?.science??scienceStart());
  let held=null,history=[],future=[],nextError=null,effect=null,effectFrame=0,pouring=false;
  const amount=el('input',{type:'number',min:1,max:30,step:1,value:10});
  const allowSpill=el('input',{type:'checkbox'});
  const stopPour=button(t('أوقف السكب','Stop pour'),()=>finishPour(),'im-btn');
  stopPour.hidden=true;
  const tools=el('div',{class:'im-tool-grid'});
  const handling=el('div',{class:'im-tray-row'});
  const guidance=el('div',{class:'im-guide','aria-live':'polite'});
  const feedback=el('div',{class:'im-feedback',role:'status'});
  const instruments=el('div',{class:'im-gauges'});
  const mobileGuide=el('p',{class:'im-mobile-guide'});
  const actButtons=el('div',{class:'im-tray-row'});
  const undo=button(t('تراجع','Undo'),()=>{
    if(!history.length)return;
    finishPour();future.push(state);state=history.pop();held=null;nextError=null;refresh();
  },'im-btn');
  const redo=button(t('إعادة','Redo'),()=>{
    if(!future.length)return;
    finishPour();history.push(state);state=future.pop();held=null;nextError=null;refresh();
  },'im-btn');
  const mode=button(state.guided?t('الوضع الحر','Free mode'):t('الوضع التعليمي','Guided mode'),
    ()=>dispatch({kind:'mode',guided:!state.guided}),'im-btn',{'aria-pressed':String(!state.guided)});
  const task=chooser(t('التجربة','Experiment'),Object.entries(scienceTasks).map(([id,item])=>[id,pair(item.title)]),state.task,id=>{
    finishPour();history.push(state);future=[];state=scienceStart(id);held=null;nextError=null;refresh();
  });
  const stage=createStage({id:'science',title:t('منظر من داخل مختبر العلوم','Science workbench scene'),
    scene:({drag,hand})=>scienceScene(state,drag,effect,hand),reduced:ctx.data.reduced,
    onRotate(){
      if(held&&['beaker','sample','water','base','flask','tube'].includes(held))dispatch({kind:'rotate',tool:held});
      else stage.message(t('اختَر وعاءً على الطاولة أولاً.','Select a vessel on the bench first.'));
    },
    canDrag:id=>Object.hasOwn(targets,id),
    targetFor:(tool,id)=>targets[tool]?.includes(id),
    describe(id){
      if(id==='tare')return t('اضغط لتصفير الميزان','Click to tare');
      if(id==='heat')return t('اضغط لرفع الحرارة 5 °C','Click to heat by 5 °C');
      if(['sample','water','base'].includes(id))return friendly(id)+' · '+t('اسحبها للكأس للسكب','Drag over the beaker to pour');
      if(labels[id])return friendly(id);
    },
    onClick(id){
      if(pouring){
        const source=effect?.source;
        finishPour();
        if(id===source)return;
      }
      if(['tare','mass','heat'].includes(id)){dispatch({kind:id});return;}
      if(id==='ph-read'){dispatch({kind:state.last?.type==='ph'?'record':'probe',target:'beaker'});return;}
      if(held&&targets[held]?.includes(id)&&id!==held){drop(held,id);return;}
      if(id==='gloves'||id==='box'){pick(id);return;}
      if(targets[id])pick(id);
      else if(held)drop(held,id);
    },
    onDrop:drop});
  const log=results(state,{stage,id:'science',errorNames:scienceError,columns:['type','volume','temperature','value','unit'],
    labels:[t('الجهاز','Instrument'),'mL','°C',t('القراءة','Reading'),t('الوحدة','Unit')],
    csvRows:s=>[['instrument','volume_ml','temperature_C','value','unit'],...s.readings.map(row=>[row.type,row.volume,row.temperature,row.value,row.unit])],
    save:s=>persist(ctx,'science',s),report:s=>{
      const r=s.readings.at(-1);
      const task=scienceTasks[s.task];
      report(ctx,{title:pair(task.title),model:s.task==='mass'?'water-mass':'ph',value:r.value,unit:r.unit,source,
        theory:s.task==='mass'?'m_net = m_gross − m_tare':'pH = −log₁₀([H₃O⁺])',
        inputs:{'volume-ml':r.volume,'temperature-c':r.temperature},
        samples:s.readings.map((item,i)=>({name:(i+1)+' · '+(item.type==='ph'?'pH':t('الميزان','Balance')),
          value:item.value,unit:item.unit,meta:item.volume+' mL · '+item.temperature+' °C'})),
        method:task.steps.filter(step=>s.completed.includes(step[0])).map(step=>pair(step.slice(1))).join('\n'),
        notes:s.errors.map(error=>pair(scienceError[error])).join('\n'),
        conclusion:s.task==='dilution'?t('حفظ كمية المذاب يخفّض تركيز الأيونات عند زيادة الحجم.',
          'Conserving solute while increasing volume reduces the ion concentration.'):
          s.task==='neutral'?t('العينتان الافتراضيتان متساويتان في التركيز والحجم. تعادل فائض الحمض والقاعدة فاقترب pH من 7.',
            'Equal-strength virtual samples in equal volumes neutralize the net acid/base excess, bringing pH to 7.'):
          t('طرح كتلة الكأس من الوزن الإجمالي يعطي الكتلة الصافية.','Taring removes beaker mass from the gross reading.')});
    }});
  function dispatch(action){
    if(pouring)finishPour();
    const result=applyScience(state,action);
    history=[...history,state].slice(-32);future=[];state=result.state;nextError=result.error??null;
    refresh();
  }
  function finishPour(){
    if(!pouring)return;
    cancelAnimationFrame(effectFrame);effect=null;pouring=false;
    stopPour.hidden=true;stage.render();
  }
  function pour(tool,target,delta){
    const limit=amount.checkValidity()?Number(amount.value):10;
    const action={kind:'pour',tool,target,volume:limit,spill:allowSpill.checked};
    const check=applyScience(state,action);
    if(check.error||ctx.data.reduced||state.guided){dispatch(action);return;}
    finishPour();
    history=[...history,state].slice(-32);future=[];nextError=null;
    const speed=18+Math.min(20,Math.abs(delta??0)*12),start=performance.now();
    pouring=true;stopPour.hidden=false;
    let transferred=0;
    function tick(now){
      if(!stage.section.isConnected){finishPour();return;}
      const elapsed=(now-start)/1000;
      const desired=Math.min(limit,Math.floor(Math.max(0,elapsed-.14)*speed));
      if(desired>transferred){
        const step=applyScience(state,{...action,volume:desired-transferred});
        state=step.state;nextError=step.error??null;
        transferred=desired;refresh();
        if(step.error){finishPour();return;}
      }
      const progress=Math.min(1,(elapsed/(.38+limit/speed)));
      if(progress>=1){finishPour();return;}
      effect={source:tool,progress};
      stage.render();effectFrame=requestAnimationFrame(tick);
    }
    effectFrame=requestAnimationFrame(tick);
  }
  function pick(id){
    if(id==='gloves'){dispatch({kind:'gloves'});return;}
    if(id==='box'){dispatch({kind:'box'});return;}
    held=held===id?null:id;nextError=null;refresh();
  }
  function drop(id,direct,at,delta){
    let target=direct;
    if(!target&&at){
      const candidates=targets[id]?.map(key=>{
        const location=scienceLocations[key==='beaker'?state.beaker:key];
        return {key,distance:Math.hypot(location[0]-at[0],location[1]-at[1])};
      }).sort((a,b)=>a.distance-b.distance);
      if(candidates?.[0]?.distance<.95)target=candidates[0].key;
    }
    held=null;
    const kind=['flask','tube'].includes(id)?'parking':['sample','water','base'].includes(id)?'pour':id;
    if(kind==='pour')pour(id,target,delta);
    else dispatch({kind,tool:id,target});
  }
  function refresh(){
    undo.disabled=!history.length;redo.disabled=!future.length;task.control.value=state.task;
    mode.textContent=state.guided?t('الوضع الحر','Free mode'):t('الوضع التعليمي','Guided mode');
    mode.setAttribute('aria-pressed',String(!state.guided));
    const step=scienceStep(state),max=scienceTasks[state.task].steps.length;
    replaceContent(guidance,el('div',{class:'im-progress-label'},
      el('strong',{},state.guided?t('دليل التجربة','Experiment guide'):t('وضع حر','Free exploration')),
      el('bdi',{},state.completed.length+' / '+max)),
      el('progress',{max,value:state.completed.length,'aria-label':t('الخطوات المكتملة','Completed steps')}),
      el('p',{},state.guided?step?pair(step.slice(1)):t('كملت التجربة. راجع القياسات وصدّر التقرير.','Experiment complete. Review your readings and prepare a report.'):
        t('اختر محطة وجهازاً وجرب تسلسلاً مختلفاً.','Choose an instrument and a station to try a different sequence.')),
      !step?el('p',{class:'im-complete'},t('الإنجاز ','Completion ')+max+'/'+max+' · '+t('محاولات صححتها ','Attempts to review ')+state.errors.length):null,
      el('details',{},el('summary',{},t('ليش هالخطوة؟','Why this step?')),
        el('p',{class:'muted'},state.task==='dilution'?
          t('الغسل يمنع نقل بقايا العينة إلى قنينة الماء. إضافة الماء تبقي كمية المذاب نفسها وتزيد حجم المحلول.',
            'Rinsing prevents sample residue entering the water bottle. Adding water increases volume while conserving solute.'):
          state.task==='neutral'?t('القياسان قبل الخلط وبعده يبيّنان كيف يتعادل فائض الحمض والقاعدة الافتراضيين عند تساوي كميتيهما.',
            'The before-and-after readings show how equal amounts of the virtual acid and base neutralize each other.'):
          t('التصفير مع الكأس يعزل كتلة الماء وحده عن كتلة الوعاء.', 'Taring with the beaker isolates the water mass from the container mass.'))));
    mobileGuide.textContent=state.guided?step?pair(step.slice(1)):t('كملت خطوات التجربة.','Experiment steps complete.'):
      t('اختَر أداة ومحطة.','Choose a tool and a station.');
    replaceControls(tools,['gloves','beaker','pipette','probe','flask','tube','box'].map(id=>
      button([el('span',{class:'im-tool-icon','aria-hidden':'true'},{
        gloves:'◒',beaker:'▱',pipette:'╱',probe:'⊙',flask:'△',tube:'│',box:'▣'}[id]),friendly(id)],()=>pick(id),'im-tool',
        {'data-control-key':id,'aria-pressed':String(held===id||id==='gloves'&&state.ppe||id==='box'&&state.box)})));
    replaceContent(handling,held?el('div',{class:'im-placement'},
      el('strong',{},friendly(held)+' · '+t('اختَر موضعاً','Choose a station')),
      el('div',{class:'im-tray-row'},targets[held].map(target=>button(friendly(target),()=>drop(held,target),'im-btn')))):null);
    actButtons.replaceChildren(
      button(t('صفّر الميزان','Tare scale'),()=>dispatch({kind:'tare'}),'im-btn'),
      button(t('اقرأ الميزان','Read scale'),()=>dispatch({kind:'mass'}),'im-btn'),
      button(t('شغّل السخان','Heat beaker'),()=>dispatch({kind:'heat'}),'im-btn'),
      button(t('برّد الكأس','Cool beaker'),()=>dispatch({kind:'cool'}),'im-btn'),
      button(t('أفرغ الكأس','Empty beaker'),()=>dispatch({kind:'empty'}),'im-btn'),
      button(t('ثبّت القراءة','Capture reading'),()=>dispatch({kind:'record'}),'primary im-btn'));
    const weight=scaleValue(state);
    const properties=solutionProperties(state);
    instruments.replaceChildren(badge('pH',state.last?.type==='ph'?format(state.last.value,locale):'—','pH'),
      badge(t('الميزان','Balance'),weight===null?'—':format(weight,locale),'g'),
      badge(t('حجم الكأس','Beaker volume'),state.sample+state.water+state.base,'mL'),
      badge(t('الحرارة','Temperature'),Number(state.temperature.toFixed(1)),'°C'),
      badge(t('تركيز المذاب','Solute concentration'),properties.soluteM===null?'—':properties.soluteM.toPrecision(3),'mol/L'),
      badge(t('المنسكب','Spill'),properties.spill,'mL'));
    feedback.classList.toggle('im-fault',!!nextError);
    feedback.textContent=nextError?pair(scienceError[nextError]):held?friendly(held)+' · '+t('اسحبها إلى محطة أو اختَر من الأزرار.',
      'Drag to a station or use the station buttons.'):state.contents?t('الماصّة تحتوي جرعة جاهزة للنقل.','The pipette holds a dose ready to transfer.'):
      t('القفازات، الكأس والماصّة أمامك على الطاولة.','Gloves, beaker and pipette are on the bench.');
    stage.select(held);
    if(nextError)stage.message(pair(scienceError[nextError]));stage.highlight(state.guided?(highlights[step?.[0]]??[]):[]);log.update(state);
  }
  const reset=button(t('أعد التجربة','Reset experiment'),()=>{
    finishPour();history.push(state);future=[];state=scienceStart(state.task);held=null;nextError=null;refresh();
  },'im-btn');
  refresh();
  return page(t('مختبر العلوم 3D','3D science lab'),t('حضّر العينة، تعامل مع الأدوات، وثبّت قياسك.','Prepare a sample, handle the instruments and collect a measurement.'),
    el('div',{class:'im-column'},mobileGuide,stage.section,instruments,section(t('الأدوات على الطاولة','Tools on the bench'),tools,handling,actButtons,formField(t('حجم السكب mL','Pour volume mL'),amount),
        formField(t('السماح بانسكاب افتراضي','Allow virtual overflow'),allowSpill),feedback)),
    el('aside',{class:'im-column'},section(t('بطاقة التجربة','Experiment card'),task.node,guidance),
      section(t('السلامة','Safety'),el('p',{class:'muted'},t('المواد افتراضية. القفازات تفتح التعامل مع العينات. لا تستخدم هذا المسار كبروتوكول مختبر حقيقي.',
        'The materials are virtual. Gloves unlock sample handling. Use this as a simulation rather than a physical lab protocol.')),
      el('a',{href:source,class:'back',target:'_blank',rel:'noopener'},t('مرجع الرقم الهيدروجيني','pH reference')))),
    log.panel,el('div',{class:'im-tray-row'},stationLinks('science'),mode,undo,redo,reset,stopPour));
}

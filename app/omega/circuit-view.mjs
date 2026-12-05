import {el,svg,button,heading,panel,formField,table,link,lang,locale,notify,download} from '../ui.mjs';
import {format} from '../engine.mjs';
import {plot} from '../plot.mjs';
import {netlist,verifySchematic,schematicTemplate,columns,rows} from './schematic.mjs';
import {bounds,measureNetwork,magnitude,phase} from './network.mjs';

const pitch=38,offset=27,w=(columns-1)*pitch+54,h=(rows-1)*pitch+54;
const xy=([x,y])=>[offset+x*pitch,offset+y*pitch];
const units={R:'Ω',C:'F',L:'H',V:'V',I:'A'};
const symbols={
  R:'M -25 0 L -20 -10 -12 10 -4 -10 4 10 12 -10 20 10 25 0',
  C:'M -25 0 H -7 M -7 -12 V 12 M 7 -12 V 12 M 7 0 H 25',
  L:'M -25 0 C -25 -16 -12 -16 -12 0 C -12 -16 0 -16 0 0 C 0 -16 12 -16 12 0 C 12 -16 25 -16 25 0',
  V:'M -25 0 H -17 M 17 0 H 25 M -17 0 A 17 17 0 1 0 17 0 A 17 17 0 1 0 -17 0 M -7 -5 v 10 m -5 -5 h 10 M 5 0 h 8',
  I:'M -25 0 H -17 M 17 0 H 25 M -17 0 A 17 17 0 1 0 17 0 A 17 17 0 1 0 -17 0 M -9 0 H 9 M 3 -6 L 9 0 3 6'
};
const messages={
  ground:['اربط الأرضي بعنصر واحد على الأقل.','Connect ground to at least one component.'],
  probe:['ضع المسبار على عقدة موصولة.','Place the probe on a connected node.'],
  short:['طرفا عنصر متصلان بالشبكة نفسها. أصلح القصر.','A component has both terminals on the same net. Remove the short.'],
  singular:['دائرة عائمة أو مصادر مثالية متعارضة. راجع الربط والأرضي.','Floating nodes or conflicting ideal sources. Check wiring and ground.'],
  'work limit':['تجاوز الحساب المهلة. قلّل عدد العناصر أو الخطوات.','The calculation reached its time limit. Reduce components or steps.'],
  'sample rate':['ارفع عدد العينات أو قصّر المدة لتسجيل الإشارة.','Increase samples or shorten duration to resolve the waveform.']
};
const num=(value,min,max,step='any')=>el('input',{type:'number',value,min,max,step,required:true});
const modes={dc:['تيار مستمر DC','DC operating point'],ac:['تيار متردد AC','AC phasor'],
  transient:['استجابة زمنية','Transient'],sweep:['مسح ترددي','Frequency sweep']};
const labelType={R:['مقاومة','Resistor'],C:['مكثّف','Capacitor'],L:['ملف','Inductor'],V:['مصدر جهد','Voltage source'],I:['مصدر تيار','Current source'],
  wire:['سلك','Wire'],ground:['أرضي','Ground'],probe:['مسبار','Probe']};
const emptyStart=()=>({id:'board',title:'Circuit',ground:[1,8],probe:[8,2],wires:[],parts:[]});

export function circuitStudio(ctx){
  let state=structuredClone(ctx.data.circuits?.[0]??schematicTemplate());
  let pending=null,selected=null,active=null;
  const output=el('div',{class:'stack',role:'status'});
  const board=svg('svg',{viewBox:'0 0 '+w+' '+h,class:'omega-board circuit-board',direction:'ltr','aria-label':lang('لوحة التوصيل التفاعلية','Interactive wiring board')});
  const grid=svg('g',{'aria-hidden':'true'});
  const layer=svg('g');
  for(let x=0;x<columns;x++)for(let y=0;y<rows;y++){
    const [cx,cy]=xy([x,y]);
    grid.append(svg('circle',{cx,cy,r:1.6,class:'omega-dot'}));
  }
  board.append(grid,layer);
  const tool=el('select',{},Object.keys(labelType).map(k=>el('option',{value:k},lang(...labelType[k]))));
  const modesField=el('select',{},Object.entries(modes).map(([id,key])=>el('option',{value:id},lang(...key))));
  const status=el('p',{class:'muted',role:'status'});
  const title=el('input',{value:state.title,maxlength:85,required:true});
  const px=num(2,0,columns-1,1),py=num(2,0,rows-1,1);
  const hz=num(50,.001,1e6),duration=num(.05,1e-6,120),samples=num(300,10,800,1);
  const parts=el('div',{class:'stack'});
  const list=el('div',{class:'stack'});
  const file=el('input',{type:'file',accept:'.json,application/json'});
  const announce=text=>{status.textContent=text;};
  const formLabel=(ar,en,node)=>formField(lang(ar,en),node);
  const line=(a,b,style)=>{const [x1,y1]=xy(a),[x2,y2]=xy(b);return svg('line',{x1,y1,x2,y2,class:style});};
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  function place(point){
    if(!point.every((v,i)=>Number.isInteger(v)&&v>=0&&v<(i?rows:columns)))return;
    const type=tool.value;
    selected=null;
    if(type==='ground'||type==='probe'){state[type]=point;pending=null;refresh();return;}
    if(!pending){
      pending=point;refresh();return;
    }
    if(same(pending,point))return;
    if(type==='wire'&&state.wires.length<64)state.wires.push([pending,point]);
    else if(Object.hasOwn(bounds,type)&&state.parts.length<24){
      let next=1;
      while(state.parts.some(part=>part.id===type.toLowerCase()+next))next++;
      state.parts.push({id:type.toLowerCase()+next,type,a:pending,b:point,value:{R:1000,C:1e-6,L:.1,V:5,I:.001}[type],ac:type==='V'?1:0,angle:0});
      selected=state.parts.at(-1).id;
    }
    pending=null;refresh();
  }
  function boardPoint(event){
    const transform=board.getScreenCTM();
    if(!transform)return null;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    return [Math.round((p.x-offset)/pitch),Math.round((p.y-offset)/pitch)];
  }
  let drag=null;
  board.addEventListener('pointerdown',event=>{
    const part=event.target.closest('[data-part]');
    if(part){drag={id:part.getAttribute('data-part'),start:boardPoint(event)};board.setPointerCapture(event.pointerId);}
  });
  board.addEventListener('pointerup',event=>{
    if(!drag)return;
    const now=boardPoint(event),p=state.parts.find(item=>item.id===drag.id);
    if(now&&drag.start&&p){
      const delta=now.map((n,i)=>n-drag.start[i]);
      const move=end=>end.map((n,i)=>n+delta[i]);
      const a=move(p.a),b=move(p.b);
      if([a,b].every(end=>end.every((n,i)=>n>=0&&n<(i?rows:columns)))){p.a=a;p.b=b;}
      selected=p.id;
    }
    drag=null;refresh();
  });
  board.addEventListener('pointercancel',()=>{drag=null;});
  board.addEventListener('click',event=>{
    if(event.target.closest('[data-part]')||event.target===board)return;
    const point=boardPoint(event);
    if(point)place(point);
  });
  board.prepend(svg('rect',{x:0,y:0,width:w,height:h,class:'omega-bg'}));
  function marker(point,style,text){
    const [cx,cy]=xy(point);
    const mark=svg('g',{'pointer-events':'none'});
    mark.append(svg('circle',{cx,cy,r:6,class:style}));
    const caption=svg('text',{x:cx+10,y:cy-9,class:'omega-tag'});
    caption.textContent=text;mark.append(caption);return mark;
  }
  function reflect(){
    layer.replaceChildren(...state.wires.map(([a,b])=>line(a,b,'omega-wire')));
    for(const p of state.parts){
      const [ax,ay]=xy(p.a),[bx,by]=xy(p.b);
      const theta=Math.atan2(by-ay,bx-ax)*180/Math.PI;
      const g=svg('g',{'data-part':p.id,class:'omega-pick'});
      g.append(line(p.a,p.b,'omega-wire '+(selected===p.id?'chosen':'')));
      const midX=(ax+bx)/2,midY=(ay+by)/2,span=Math.hypot(ax-bx,ay-by);
      const glyph=svg('g',{transform:'translate('+midX+' '+midY+') rotate('+theta+') scale('+Math.min(1,span/70)+')'});
      glyph.append(svg('rect',{x:-26,y:-16,width:52,height:32,rx:2,class:'omega-bg'}));
      glyph.append(svg('path',{d:symbols[p.type],class:'omega-component'}));g.append(glyph);
      const caption=svg('text',{x:midX+5,y:midY-19,class:'omega-tag'});caption.textContent=p.id.toUpperCase();g.append(caption);
      g.append(svg('circle',{cx:ax,cy:ay,r:4,class:'omega-end'}),svg('circle',{cx:bx,cy:by,r:4,class:'omega-end'}));
      layer.append(g);
    }
    layer.append(marker(state.ground,'omega-ground','GND'),marker(state.probe,'omega-probe','V'));
    if(pending)layer.append(marker(pending,'omega-probe','1'));
  }
  function renderParts(){
    parts.replaceChildren(...state.parts.map(p=>{
      const card=el('details',{open:p.id===selected},el('summary',{},p.id.toUpperCase()+' · '+lang(...labelType[p.type])));
      const value=num(p.value,...bounds[p.type]);
      function bind(node,key){
        node.addEventListener('change',()=>{
          if(!node.checkValidity()){node.reportValidity();node.value=p[key];return;}
          p[key]=node.valueAsNumber;selected=p.id;invalidate();
        });
      }
      bind(value,'value');
      const props=el('div',{class:'omega-fields'},formLabel('القيمة '+units[p.type],'Value '+units[p.type],value));
      if(p.type==='V'||p.type==='I'){
        const ac=num(p.ac,0,bounds[p.type][1]),angle=num(p.angle,-360,360);
        bind(ac,'ac');bind(angle,'angle');
        props.append(formLabel('سعة AC','AC peak',ac),formLabel('الطور °','Phase °',angle));
      }
      card.append(el('p',{class:'formula'},'('+p.a+') → ('+p.b+')'),props,
        button(lang('حذف العنصر','Remove component'),()=>{state.parts=state.parts.filter(part=>part.id!==p.id);refresh();},'small'));
      return card;
    }),...state.wires.map((wire,index)=>el('div',{class:'data-row'},el('bdi',{class:'formula'},wire.map(p=>'('+p+')').join(' → ')),
      button(lang('حذف السلك','Remove wire'),()=>{state.wires.splice(index,1);refresh();},'small'))));
  }
  function invalidate(){
    active?.abort();
    active=null;output.replaceChildren();announce('');
  }
  function solveInWorker(mode,parts,options,signal){
    return new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./network-worker.mjs',import.meta.url),{type:'module'});
      function stop(){worker.terminate();}
      function abort(){done();reject(new Error('aborted'));}
      window.addEventListener('hashchange',abort,{once:true});
      const timer=setTimeout(()=>{done();reject(new Error('work limit'));},12000);
      function done(){
        clearTimeout(timer);stop();
        signal.removeEventListener('abort',abort);window.removeEventListener('hashchange',abort);
      }
      signal.addEventListener('abort',abort,{once:true});
      worker.addEventListener('message',event=>{
        done();
        if(event.data.error)reject(new Error(event.data.error));else resolve(event.data.series);
      },{once:true});
      worker.addEventListener('error',()=>{done();reject(new Error('worker'));},{once:true});
      worker.postMessage({mode,parts,options});
    });
  }
  function refresh(){
    reflect();renderParts();invalidate();
    announce(pending?lang('اختر الطرف الثاني.','Select the second terminal.'):lang('اختر أداة ثم انقر على نقاط اللوحة.','Choose a tool and click grid points.'));
  }
  async function calculate(){
    active?.abort();
    const aborter=new AbortController();
    active=aborter;
    try{
      const {parts,probe}=netlist({...state,title:title.value||state.title});
      const mode=modesField.value,frequency=hz.valueAsNumber;
      if(mode==='transient'||mode==='sweep'){
        output.replaceChildren(panel(el('p',{class:'muted'},lang('يجري حساب الإشارة…','Calculating the signal…')),
          button(lang('أوقف الحساب','Stop calculation'),invalidate,'small')));
        const series=await solveInWorker(mode,parts,{positive:probe,frequency,duration:duration.valueAsNumber,
          steps:samples.valueAsNumber},aborter.signal);
        if(active!==aborter)return;
        const count=mode==='sweep'?lang('المقدار بالديسيبل نسبة إلى 1 V.','Magnitude in dBV relative to 1 V.'):
          lang('الجهد عند المسبار بالنسبة للأرضي.','Probe voltage relative to ground.');
        output.replaceChildren(panel(el('h2',{},lang('راسم القياس','Measurement scope')),
          plot(series,{xLabel:mode==='sweep'?'log₁₀(Hz)':'s',yLabel:mode==='sweep'?'dBV':'V'}),el('p',{class:'muted'},count),
          button('CSV',()=>download('circuit-scope.csv',series.map(p=>(mode==='sweep'?10**p.x:p.x)+','+p.y+(mode==='sweep'?','+p.phase:'')).join('\n'),'text/csv'))));
      }else{
        const {volts,readings}=measureNetwork(parts,{mode,frequency}),v=volts.get(probe);
        output.replaceChildren(panel(el('h2',{},lang('جهد المسبار','Probe voltage')),
          el('div',{class:'output'},el('strong',{'data-testid':'probe-value'},format(mode==='dc'?v[0]:magnitude(v),locale)),' V'),
          mode==='ac'?el('p',{class:'formula'},format(phase(v),locale)+'°'):null,
          table([lang('العنصر','Component'),'V','A'],readings.map(r=>[r.id,format(mode==='dc'?r.voltage[0]:magnitude(r.voltage),locale),
            format(mode==='dc'?r.current[0]:magnitude(r.current),locale)]))));
      }
    }catch(error){
      if(active!==aborter||error.message==='aborted')return;
      const reason=messages[error.message]??['تحقّق من حدود القيم وتوصيل الدائرة.','Check numeric limits and the circuit connections.'];
      output.replaceChildren(panel(el('p',{class:'error'},lang(...reason))));
    } finally {if(active===aborter)active=null;}
  }
  function store(){
    try{
      const saved=verifySchematic({...state,title:title.value});
      const all=[saved,...(ctx.data.circuits??[]).filter(x=>x.id!==saved.id)].slice(0,40);
      if(ctx.save({...ctx.data,circuits:all})){state=saved;renderList();notify(lang('تم حفظ المخطط.','Schematic saved.'));}
    }catch{notify(lang('أدخل عنواناً صالحاً وافحص الحدود.','Enter a valid title and check the limits.'));}
  }
  function load(data){
    state=structuredClone(data);title.value=state.title;selected=null;pending=null;refresh();
  }
  function renderList(){
    list.replaceChildren(...(ctx.data.circuits??[]).map(item=>button(item.title,()=>load(item),'small')));
  }
  file.addEventListener('change',async()=>{
    const uploaded=file.files[0];
    if(!uploaded)return;
    try{
      if(uploaded.size>150000)throw new Error();
      const data=JSON.parse(await uploaded.text());
      if(data?.format!=='iraq-lab-schematic-1')throw new Error();
      load(verifySchematic({...data.schematic,id:'c-'+crypto.randomUUID()}));
    }catch{notify(lang('ملف الدائرة غير صالح.','Invalid schematic file.'));}
    finally{file.value='';}
  });
  tool.addEventListener('change',()=>{pending=null;refresh();});
  refresh();renderList();
  const config=el('form',{on:{submit:event=>{event.preventDefault();calculate();}}},
    el('div',{class:'omega-fields'},formLabel('نوع التحليل','Analysis mode',modesField),formLabel('التردد Hz','Frequency Hz',hz),
      formLabel('المدة s','Duration s',duration),formLabel('عدد الخطوات','Time steps',samples)),
    el('div',{class:'actions'},el('button',{type:'submit',class:'primary'},lang('شغّل التحليل','Run analysis'))));
  return el('div',{class:'wrap page'},link('#tools',lang('الأدوات','Tools'),'back','arrow'),
    heading('IRAQ LAB Circuit Studio',lang('ارسم الدائرة، وصّل طرفي كل عنصر، ثم قِس الإشارة.','Draw a circuit, wire each component and measure the signal.')),
    el('div',{class:'omega-layout'},el('div',{class:'stack'},
      panel(el('div',{class:'card-head'},el('h2',{},lang('لوحة الدائرة','Circuit board')),formLabel('أداة التركيب','Placement tool',tool)),
        board,status,el('details',{},el('summary',{},lang('وضع طرف بالإحداثيات','Place a terminal by coordinates')),
          el('div',{class:'omega-fields'},formField('X',px),formField('Y',py),button(lang('ضع على الشبكة','Place on grid'),()=>place([px.valueAsNumber,py.valueAsNumber]))))),
      panel(config),output),el('aside',{class:'stack'},
      panel(el('h2',{},lang('ملفات الدائرة','Schematic files')),formLabel('اسم المخطط','Schematic title',title),
        el('div',{class:'actions'},button(lang('حفظ','Save'),store,'primary'),button(lang('لوحة جديدة','New board'),
          ()=>load({...emptyStart(),id:'c-'+crypto.randomUUID()})),
          button(lang('تصدير JSON','Export JSON'),()=>{
            try{download('circuit.json',JSON.stringify({format:'iraq-lab-schematic-1',schematic:verifySchematic({...state,title:title.value})},null,2));}
            catch{notify(lang('تحقق من عنوان الدائرة.','Check the circuit title.'));}
          })),
        formLabel('استيراد مخطط','Import schematic',file),
        list,el('div',{class:'actions'},['divider','rc','rl'].map(kind=>button(kind.toUpperCase(),
          ()=>load(schematicTemplate(kind,'c-'+crypto.randomUUID())),'small')))),
      panel(el('h2',{},lang('العناصر والأسلاك','Components and wires')),parts),
      panel(el('p',{class:'muted'},lang('العقد تتصل عند نقاط الأطراف أو نهايات الأسلاك. التقاطع المرئي وحده لا يصنع عقدة. التحليل خطي وبعناصر مثالية.',
        'Nets meet at terminals and wire endpoints. A visual crossing alone does not connect nets. Analysis uses ideal linear elements.'))))));
}

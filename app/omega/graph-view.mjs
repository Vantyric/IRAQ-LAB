import {el,svg,button,heading,panel,formField,table,link,lang,locale,notify,download} from '../ui.mjs';
import {plot} from '../plot.mjs';
import {format} from '../engine.mjs';
import {verifyGraph,prepareGraph,graphTemplate,ports} from './science-graph.mjs';

const px=x=>22+x*48,py=y=>16+y*42,w=742,h=400;
const bounded=(n,min,max)=>Math.min(max,Math.max(min,n));
const number=(value,min,max,step='any')=>el('input',{value,min,max,step,type:'number',required:true});
const pick=items=>el('select',{},items.map(([value,text])=>el('option',{value},text)));
const newId=()=> 'g-'+crypto.randomUUID();

export function graphStudio(ctx){
  let graph=structuredClone(ctx.data.graphs?.[0]?.graph??graphTemplate()),history=[],redo=[],selected=graph.nodes[0]?.id;
  const output=el('div',{class:'stack',role:'status'});
  const error=el('p',{class:'error',role:'status'});
  const board=svg('svg',{viewBox:'0 0 '+w+' '+h,class:'omega-board graph-board',direction:'ltr','aria-label':lang('العُقد وعلاقاتها','Nodes and connections')});
  const editor=el('div',{class:'stack'});
  const projects=el('div',{class:'stack'});
  const wiring=el('div',{class:'stack'});
  const title=el('input',{value:graph.title,maxlength:85});
  const file=el('input',{type:'file',accept:'.json,application/json'});
  const translate=(ar,en)=>lang(ar,en);
  const field=(ar,en,node)=>formField(translate(ar,en),node);
  function setGraph(next,{track=true}={}){
    graph=verifyGraph(next);
    title.value=graph.title;
    if(!graph.nodes.some(node=>node.id===selected))selected=graph.nodes[0]?.id;
    if(track)redo=[];
    redraw();
  }
  function mutate(update){
    try{
      const next=structuredClone(graph);
      update(next);
      verifyGraph(next);
      history=[...history,graph].slice(-30);
      setGraph(next);
      error.textContent='';
    }catch(err){showError(err);}
  }
  function showError(err){
    error.textContent=err.message==='cycle'?translate('العلاقة تصنع حلقة. أوصل المخارج باتجاه واحد.','This connection creates a cycle. Use one-way data flow.'):
      translate('تحقق من العُقد والمنافذ والمعادلات ومجالات القيم.','Check nodes, ports, expressions and numeric ranges.');
  }
  title.addEventListener('change',()=>mutate(g=>{g.title=title.value;}));
  function add(kind){
    let index=1;
    while(graph.nodes.some(node=>node.id==='n'+index))index++;
    mutate(g=>{
      selected='n'+index;
      const pos=(g.nodes.length*3)%24;
      g.nodes.push({id:selected,label:selected,kind,x:1+pos%10,y:1+pos%7,
        ...(kind==='input'?{value:1,min:0,max:10}:{expression:'0'})});
      if(!g.output)g.output=selected;
    });
  }
  function paint(){
    board.replaceChildren(svg('rect',{x:0,y:0,width:w,height:h,class:'omega-bg'}));
    for(const edge of graph.edges){
      const a=graph.nodes.find(node=>node.id===edge.from),b=graph.nodes.find(node=>node.id===edge.to);
      const x1=px(a.x)+104,y1=py(a.y)+25,x2=px(b.x),y2=py(b.y)+10+ports.indexOf(edge.port)*11;
      board.append(svg('path',{d:'M'+x1+' '+y1+' C '+(x1+35)+' '+y1+' '+(x2-35)+' '+y2+' '+x2+' '+y2,class:'omega-wire'}));
      const port=svg('text',{x:x2-6,y:y2-3,class:'omega-tag','text-anchor':'end'});port.textContent=edge.port;
      board.append(svg('circle',{cx:x2,cy:y2,r:3,class:'omega-end'}),port);
    }
    for(const node of graph.nodes){
      const x=px(node.x),y=py(node.y);
      const glyph=svg('g',{'data-node':node.id,class:'omega-pick'});
      glyph.append(svg('rect',{x,y,width:104,height:52,rx:8,class:'graph-node '+(node.id===selected?'chosen':'')}));
      const text=svg('text',{x:x+8,y:y+17,class:'omega-tag'});
      text.textContent=node.label.length>14?node.label.slice(0,13)+'…':node.label;
      const kind=svg('text',{x:x+8,y:y+34,class:'omega-tag'});
      kind.textContent=node.kind==='input'?'INPUT':node.id===graph.output?'RESULT':'f(⋅)';
      glyph.append(text,kind,svg('circle',{cx:x+104,cy:y+25,r:3.5,class:'omega-end'}));
      board.append(glyph);
    }
  }
  function connectionEditor(){
    const names=graph.nodes.map(n=>[n.id,n.label]);
    const from=pick(names),to=pick(graph.nodes.filter(n=>n.kind==='formula').map(n=>[n.id,n.label])),port=pick(ports.map(n=>[n,n]));
    const options=el('div',{class:'omega-fields'},field('من مخرج','From output',from),field('إلى عقدة','To node',to),field('المنفذ','Port',port));
    const result=pick(names);result.value=graph.output??'';
    result.addEventListener('change',()=>mutate(g=>{g.output=result.value;}));
    const edges=graph.edges.map((e,i)=>el('div',{class:'data-row'},el('bdi',{class:'formula'},e.from+' → '+e.to+'.'+e.port),
      button(translate('إزالة العلاقة','Remove connection'),()=>mutate(g=>{g.edges.splice(i,1);}), 'small')));
    wiring.replaceChildren(options,button(translate('اربط المنفذ','Connect port'),()=>mutate(g=>{
      g.edges.push({from:from.value,to:to.value,port:port.value});
    }), 'small',{disabled:!to.options.length||graph.nodes.length<2}),field('المخرج النهائي','Final output',result),...edges);
  }
  function inspector(){
    const selector=pick(graph.nodes.map(node=>[node.id,node.label]));
    selector.value=selected??'';
    selector.addEventListener('change',()=>{selected=selector.value;paint();inspector();});
    const node=graph.nodes.find(item=>item.id===selected);
    if(!node){editor.replaceChildren(el('p',{class:'muted'},translate('أضف عقدة لبدء المخطط.','Add a node to begin.')));return;}
    const inputs={label:el('input',{value:node.label,maxlength:55,required:true}),x:number(node.x,0,12,1),y:number(node.y,0,8,1),
      ...(node.kind==='input'?{value:number(node.value,-1e12,1e12),min:number(node.min,-1e12,1e12),max:number(node.max,-1e12,1e12)}:
        {expression:el('input',{value:node.expression,maxlength:180,class:'code',dir:'ltr',required:true})})};
    const captions={label:['الاسم','Label'],x:['الموقع أفقي','Horizontal position'],y:['الموقع عمودي','Vertical position'],
      value:['القيمة','Value'],min:['الحد الأدنى','Minimum'],max:['الحد الأعلى','Maximum'],expression:['المعادلة','Expression']};
    editor.replaceChildren(field('اختر عقدة','Select node',selector),el('form',{on:{submit:event=>{
      event.preventDefault();
      mutate(g=>Object.assign(g.nodes.find(n=>n.id===node.id),Object.fromEntries(Object.entries(inputs)
        .map(([key,input])=>[key,input.type==='number'?input.valueAsNumber:input.value]))));
    }}},el('div',{class:'omega-fields'},Object.entries(inputs).map(([key,val])=>field(...captions[key],val))),
      el('div',{class:'actions'},el('button',{type:'submit'},translate('طبّق الخصائص','Apply properties')),
        button(translate('احذف العقدة','Delete node'),()=>mutate(g=>{
          g.nodes=g.nodes.filter(n=>n.id!==node.id);
          g.edges=g.edges.filter(edge=>edge.from!==node.id&&edge.to!==node.id);
          if(g.output===node.id)g.output=g.nodes.at(-1)?.id??null;
        })))));
  }
  function refreshVersions(){
    projects.replaceChildren(...(ctx.data.graphs??[]).map(record=>el('details',{},
      el('summary',{},record.graph.title),
      el('div',{class:'actions'},button(translate('افتح','Open'),()=>{history=[];setGraph(record.graph);},'small'),
        ...record.versions.map((version,i)=>button(translate('الإصدار السابق ','Previous version ')+(i+1),()=>{
          history=[...history,graph].slice(-30);setGraph(version);
        },'small'))))));
  }
  function redraw(){paint();inspector();connectionEditor();output.replaceChildren();undoBtn.disabled=!history.length;redoBtn.disabled=!redo.length;}
  function evaluate(){
    try{
      const run=prepareGraph(graph),now=run();
      const first=graph.nodes.find(n=>n.kind==='input');
      const series=first?Array.from({length:51},(_,i)=>{
        const x=i===50?first.max:first.min+(first.max-first.min)*i/50;
        try{return {x,y:run({[first.id]:x}).result};}catch{return {x,y:null};}
      }):[];
      error.textContent='';
      output.replaceChildren(panel(el('h2',{},translate('نتائج المخطط','Graph results')),
        el('div',{class:'output'},el('strong',{'data-testid':'graph-value'},format(now.result,locale))),
        series.length?plot(series,{xLabel:first.id,yLabel:'y'}):null,
        table([translate('العقدة','Node'),translate('المخرج','Output')],graph.nodes.map(node=>[node.label,format(now.results.get(node.id),locale)]))));
    }catch(err){showError(err);}
  }
  function save(){
    try{
      const current=verifyGraph({...graph,title:title.value});
      prepareGraph(current)();
      const existing=(ctx.data.graphs??[]).find(row=>row.graph.id===current.id);
      const versions=existing&&JSON.stringify(existing.graph)!==JSON.stringify(current)?[existing.graph,...existing.versions].slice(0,6):existing?.versions??[];
      const graphs=[{graph:current,versions},...(ctx.data.graphs??[]).filter(row=>row.graph.id!==current.id)].slice(0,25);
      if(ctx.save({...ctx.data,graphs})){refreshVersions();notify(translate('حُفظ المخطط.','Graph saved.'));}
    }catch(err){showError(err);}
  }
  file.addEventListener('change',async()=>{
    const chosen=file.files[0];
    if(!chosen)return;
    try{
      if(chosen.size>50000)throw new Error('size');
      const data=JSON.parse(await chosen.text());
      if(data?.format!=='iraq-lab-graph-1')throw new Error('format');
      history=[];setGraph({...data.graph,id:newId()});
    }catch(err){showError(err);}
    finally{file.value='';}
  });
  let drag=null;
  const point=event=>new DOMPoint(event.clientX,event.clientY).matrixTransform(board.getScreenCTM().inverse());
  board.addEventListener('pointerdown',event=>{
    const id=event.target.closest('[data-node]')?.getAttribute('data-node');
    if(!id)return;
    drag={id,start:point(event)};board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup',event=>{
    if(!drag)return;
    const end=point(event),{id,start}=drag;drag=null;
    selected=id;
    const dx=Math.round((end.x-start.x)/48),dy=Math.round((end.y-start.y)/42);
    if(dx||dy)mutate(g=>{
      const node=g.nodes.find(n=>n.id===id);node.x=bounded(node.x+dx,0,12);node.y=bounded(node.y+dy,0,8);
    });else{paint();inspector();}
  });
  board.addEventListener('pointercancel',()=>{drag=null;});
  const undoBtn=button(translate('تراجع','Undo'),()=>{
    if(history.length){const prior=history.pop();redo.push(graph);setGraph(prior,{track:false});}
  },'small');
  const redoBtn=button(translate('إعادة','Redo'),()=>{
    if(redo.length){const next=redo.pop();history.push(graph);setGraph(next,{track:false});}
  },'small');
  redraw();refreshVersions();
  return el('div',{class:'wrap page'},link('#studio',translate('محرّر المعادلة','Equation Studio'),'back','arrow'),
    heading(translate('استوديو العُقد العلمية','Scientific Graph Studio'),translate('اربط المخرجات بالمنافذ واختبر سلسلة الحساب.','Connect outputs to ports and test a chain of calculations.')),
    el('div',{class:'omega-layout'},el('div',{class:'stack'},
      panel(field('اسم المخطط','Graph title',title),el('div',{class:'actions'},
        button(translate('مدخل عددي','Numeric input'),()=>add('input'),'small'),
        button(translate('عقدة معادلة','Formula node'),()=>add('formula'),'small'),undoBtn,redoBtn,
        button(translate('شغّل المخطط','Run graph'),evaluate,'primary')),
        board,error),
      output),el('aside',{class:'stack'},
      panel(el('h2',{},translate('خصائص العقدة','Node properties')),editor),
      panel(el('h2',{},translate('العلاقات','Connections')),wiring),
      panel(el('h2',{},translate('الإصدارات','Versions')),projects,el('div',{class:'actions'},
        button(translate('حفظ إصدار','Save version'),save),
        button(translate('مخطط جديد','New graph'),()=>{history=[];setGraph({id:newId(),title:'Graph',nodes:[],edges:[],output:null});}),
        button(translate('قالب طاقة مرنة','Elastic energy template'),()=>{history=[];setGraph(graphTemplate(newId()));}),
        button('JSON',()=>download('science-graph.json',JSON.stringify({format:'iraq-lab-graph-1',graph},null,2)))),
      field('استيراد مخطط','Import graph',file)))));
}

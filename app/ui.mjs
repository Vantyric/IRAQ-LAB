export const root = document.getElementById('main');
export const $ = (selector,parent=document)=>parent.querySelector(selector);
export let locale='ar';
export const lang = (ar,en)=>locale==='ar'?ar:en;
export const label = value=>value[locale];
export function setLocale(next) {
  locale=next;
  document.documentElement.lang=locale;
  document.documentElement.dir=locale==='ar'?'rtl':'ltr';
  $('#skip').textContent=lang('انتقل إلى المحتوى','Skip to content');
}
export function el(tag,attrs={},...children) {
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)) {
    if(value===null||value===undefined||value===false) continue;
    if(key==='class') node.className=value;
    else if(key==='on') for(const [event,fn] of Object.entries(value)) node.addEventListener(event,fn);
    else if(key==='checked') node.checked=value;
    else if(key==='value') node.value=value;
    else node.setAttribute(key,value===true?'':value);
  }
  for(const child of children.flat(Infinity)) {
    if(child!==null&&child!==undefined&&child!==false) node.append(child instanceof Node?child:String(child));
  }
  return node;
}
const svgNS='http://www.w3.org/2000/svg';
const strokes={
  orbit:'M3 12a9 3.5 30 1 0 18 0 9 3.5 30 1 0-18 0 M3 12a9 3.5-30 1 0 18 0 9 3.5-30 1 0-18 0 M12 12h.01',
  flask:'M9 3h6M10 3v6l-6 10a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10',
  bolt:'M13 2 4 14h7l-1 8 10-12h-7z',chip:'M6 6h12v12H6zM9 9h6v6H9zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4',
  function:'M6 20c3 0 2-3 4-10s3-8 7-7M6 11h11',gear:'M12 8a4 4 0 1 0 .01 8A4 4 0 0 0 12 8z M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
  bridge:'M3 20h18M5 20V6m14 14V6M3 12c4 0 7 4 9 4s5-4 9-4M8 14v6m8-6v6',
  shield:'M12 3l8 3v5c0 6-3.5 8-8 10-4.5-2-8-4-8-10V6zM9 12l2 2 4-4',
  cell:'M6 4c2-2 5-2 8 0l4 3c4 3 3 8 0 11-4 4-10 3-14-1-3-3-1-7 2-13z M10 10a3 3 0 1 0 4 4 3 3 0 0 0-4-4z',
  planet:'M7 5a8 8 0 1 1 10 14A8 8 0 0 1 7 5z M7 10c-4 2-6 5-5 6s7 0 12-3 9-7 8-8-4 0-6 1',
  leaf:'M20 4C6 3 3 9 5 15c2 6 15 4 15-11zM4 21c3-5 5-7 11-11',
  layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',wave:'M2 12h3l3-7 4 14 3-12 3 5h4',
  nodes:'M4 5h5v5H4zM15 4h5v5h-5zM10 16h5v5h-5zM9 7h6M7 10l5 6m5-7-4 7',
  code:'M8 6l-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',cloud:'M7 18a4 4 0 1 1 0-8 6 6 0 0 1 11 1 3.5 3.5 0 1 1 0 7z',
  sun:'M12 8a4 4 0 1 0 .01 8A4 4 0 0 0 12 8z M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
  chart:'M4 4v16h16m-13-4 4-5 4 2 5-6',arrow:'M3 12h17m-6-6 6 6-6 6',search:'M10 3a7 7 0 1 0 .01 14A7 7 0 0 0 10 3z M15 15l6 6',
  book:'M3 4h6c2 0 3 1 3 3v13c0-2-2-3-4-3H3zm18 0h-6c-2 0-3 1-3 3v13c0-2 2-3 4-3h5z',
  star:'m12 3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6-4.3-4.2 6-.9z',
  play:'m8 5 12 7-12 7z',plus:'M4 12h16M12 4v16',terminal:'m4 6 6 6-6 6m8 0h8'
};
export function svg(tag, attrs={}) {
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  return node;
}
export function icon(name,extra='') {
  const node=svg('svg',{viewBox:'0 0 24 24',fill:'none','aria-hidden':'true',class:'symbol '+extra});
  node.append(svg('path',{d:strokes[name]||strokes.orbit,stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round'}));
  return node;
}
export const link = (href,text,style='button',symbol=null)=>el('a',{href,class:style},text,symbol?icon(symbol,symbol==='arrow'?'arrow':''):null);
export const button = (text,fn,style='',attr={})=>el('button',{type:'button',class:style,on:{click:fn},...attr},text);
export const panel = (...content)=>el('section',{class:'card'},content);
export const heading = (title,sub)=>el('div',{class:'page-heading'},el('h1',{},title),sub&&el('p',{class:'subtitle'},sub));
export const empty = text=>el('p',{class:'empty'},text);
let fieldSequence=0;
export function formField(text,node,wide=false){
  if(node.type==='hidden')return node;
  const id='form-label-'+(++fieldSequence);
  if(!node.hasAttribute('aria-label')&&!node.hasAttribute('aria-labelledby'))node.setAttribute('aria-labelledby',id);
  return el('label',{class:'form-field'+(wide?' wide':'')},el('span',{id},text),node);
}
export function table(headers,rows) {
  return el('div',{class:'table-wrap',tabindex:'0',role:'region','aria-label':headers.join(' / ')},
    el('table',{class:'reading-table'},el('thead',{},el('tr',{},headers.map(x=>el('th',{scope:'col'},x)))),
      el('tbody',{},rows.map(row=>el('tr',{},row.map(value=>el('td',{},value)))))));
}
let noticeTimer;
export function notify(message) {
  clearTimeout(noticeTimer);
  $('#notice').textContent=message;
  noticeTimer=setTimeout(()=>{$('#notice').textContent='';},6200);
}
export function download(name,body,type='application/json') {
  const url=URL.createObjectURL(new Blob([body],{type}));
  const anchor=el('a',{href:url,download:name});
  document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}

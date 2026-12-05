import {format} from './engine.mjs';
import {el,formField,panel,table,lang,locale} from './ui.mjs';

const number=(value,limit=100000)=>el('input',{type:'number',step:'any',min:-limit,max:limit,value,required:true});
const report=(out,rows)=>out.replaceChildren(panel(table([lang('القياس','Quantity'),lang('القيمة','Value')],rows)));
export function matrixTool(){
  const fields=[3,2,5,4].map(value=>number(value));
  const out=el('div',{role:'status'});
  function update(){
    const [a,b,c,d]=fields.map(node=>node.valueAsNumber);
    if(![a,b,c,d].every(Number.isFinite)){out.textContent='—';return;}
    const det=a*d-b*c;
    report(out,[[lang('المحدد','Determinant'),format(det,locale)],
      [lang('الأثر','Trace'),format(a+d,locale)],
      [lang('المعكوس','Inverse'),det===0?lang('المصفوفة منفردة','Singular matrix'):
        el('bdi',{class:'formula'},'[['+[d/det,-b/det].map(x=>format(x,locale)).join(', ')+'], ['+[-c/det,a/det].map(x=>format(x,locale)).join(', ')+']]')]]);
  }
  for(const field of fields)field.addEventListener('input',update);
  update();
  return [el('div',{class:'form-grid'},fields.map((field,index)=>formField('a'+(1+Math.floor(index/2))+(1+index%2),field))),out];
}
export function complexTool(){
  const parts=[3,4,2,-1].map(value=>number(value));
  const [ar,ai,br,bi]=parts;
  const out=el('div',{role:'status'});
  function pair(real,imag){
    return el('bdi',{class:'formula'},format(real,locale)+(imag<0?' − ':' + ')+format(Math.abs(imag),locale)+' i');
  }
  function update(){
    const [a,b,c,d]=parts.map(part=>part.valueAsNumber);
    if(![a,b,c,d].every(Number.isFinite)){out.textContent='—';return;}
    const den=c*c+d*d;
    report(out,[['z₁ + z₂',pair(a+c,b+d)],['z₁ × z₂',pair(a*c-b*d,a*d+b*c)],
      ['z₁ ÷ z₂',den===0?lang('القسمة غير معرّفة','Undefined division'):pair((a*c+b*d)/den,(b*c-a*d)/den)],
      ['|z₁|',format(Math.hypot(a,b),locale)],['|z₂|',format(Math.hypot(c,d),locale)]]);
  }
  parts.forEach(part=>part.addEventListener('input',update));update();
  return [el('div',{class:'form-grid'},formField('Re(z₁)',ar),formField('Im(z₁)',ai),formField('Re(z₂)',br),formField('Im(z₂)',bi)),out];
}
export function probabilityTool(){
  const trials=el('input',{type:'number',min:'0',max:'150',step:'1',value:10,required:true});
  const successes=el('input',{type:'number',min:'0',max:'150',step:'1',value:3,required:true});
  const chance=el('input',{type:'number',min:'0',max:'1',step:'any',value:.4,required:true});
  const out=el('p',{class:'formula',role:'status',dir:'ltr'});
  function update(){
    const [n,k,p]=[trials,successes,chance].map(field=>field.valueAsNumber);
    if(!Number.isInteger(n)||!Number.isInteger(k)||k<0||n>150||n<k||!Number.isFinite(p)||p<0||p>1){out.textContent='—';return;}
    let combination=1;
    for(let i=1;i<=Math.min(k,n-k);i++)combination*=((n-i+1)/i);
    out.textContent='P(X = '+k+') = '+format(combination*p**k*(1-p)**(n-k),locale);
  }
  for(const field of [trials,successes,chance]) field.addEventListener('input',update);
  update();
  return [el('div',{class:'form-grid'},formField(lang('عدد المحاولات','Trials'),trials),formField(lang('عدد النجاحات المحدد','Exact successes'),successes),
    formField(lang('احتمال النجاح','Success probability'),chance)),panel(out)];
}
export function hashTool(){
  const value=el('textarea',{value:'IRAQ LAB / sample',maxlength:1000,dir:'auto'});
  const out=el('p',{class:'formula',role:'status',dir:'ltr'});
  let sequence=0;
  async function update(){
    const version=++sequence;
    if(!crypto.subtle){out.textContent=lang('يلزم أصل محلي موثوق.','A secure local origin is required.');return;}
    const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.value));
    if(version===sequence)out.textContent=Array.from(new Uint8Array(result),byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  value.addEventListener('input',update);update();
  return [formField(lang('نص اصطناعي للتجربة','Synthetic sample text'),value),panel(el('p',{class:'muted'},
    lang('بصمة SHA-256 تُحسب على جهازك. جرّب تغيير حرف واحد وقارن البصمتين.','The SHA-256 digest is computed on your device. Change one character and compare the digests.')),out)];
}

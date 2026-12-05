import {catalog} from '../catalog/index.mjs';
import {defaults,run} from '../engine.mjs';
export const canonical=text=>text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g,'').replace(/[أإآ]/g,'ا');
const words=text=>canonical(text).match(/[\p{L}\p{N}]+/gu)??[];
const stop=new Set(['ما','كيف','عن','في','من','هل','اشرح','لماذا','ماهي','what','is','the','how','does','calculate','explain','me','of','to','a']);
const index=catalog.map(model=>({model,title:(model.title.ar+' '+model.title.en+' '+model.id),
  text:new Set(words(model.scope.ar+' '+model.scope.en))}));
export function retrieve(question,limit=4){
  if(typeof question!=='string'||question.length>400||!Number.isInteger(limit)||limit<1||limit>6)throw new Error('question limits');
  const phrase=canonical(question.trim());
  const terms=[...new Set(words(phrase).filter(term=>term.length>1&&!stop.has(term)))];
  if(!terms.length)return [];
  return index.map(entry=>{
    const title=new Set(words(entry.title));
    const score=terms.reduce((s,term)=>s+(title.has(term)?9:entry.text.has(term)?2:0),0);
    return {model:entry.model,score:score+(canonical(entry.title).includes(phrase)?15:0)};
  }).filter(row=>row.score>0).sort((a,b)=>b.score-a.score||a.model.id.localeCompare(b.model.id)).slice(0,limit).map(row=>row.model);
}
export function scienceEvidence(model,provided={}){
  const inputs={...defaults(model),...Object.fromEntries(model.fields.flatMap(field=>
    Object.hasOwn(provided,field.key)?[[field.key,provided[field.key]]]:[]))};
  return {id:model.id,title:model.title,formula:model.formula,scope:model.scope,inputs,value:run(model,inputs),unit:model.unit,source:model.source};
}

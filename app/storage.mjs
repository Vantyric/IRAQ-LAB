import {projectLimit,verifyBoardProject} from './immersive/board-projects.mjs';
import {validateAnalysis} from './immersive/analytical.mjs';
import {validateOptics,validateSpin} from './immersive/bench-instruments.mjs';
import {modelById} from './catalog/index.mjs';
import {compile,run} from './engine.mjs';
import {verifySchematic} from './omega/schematic.mjs';
import {verifyGraph} from './omega/science-graph.mjs';
import {verifyScience} from './immersive/chemistry.mjs';
import {verifyBreadboard} from './immersive/breadboard.mjs';

export const storageKey = 'iraq-lab:v1';
export const maxImportBytes = 4_000_000;
const idPattern = /^[a-z0-9-]{1,80}$/;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const clean = (value,length) => typeof value === 'string' ? value.trim().slice(0,length) : '';
const validDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
export const makeId = () => globalThis.crypto.randomUUID();
export const initial = () => ({version:1, locale:'ar', favorites:[], journal:[], reports:[], projects:[], notes:'', reduced:false, assessments:{}, circuits:[], graphs:[], immersive:{}});

export function customModel(value) {
  if (!record(value) || !/^custom-[a-z0-9-]{1,70}$/.test(value.id)) throw new Error('Invalid custom ID.');
  const ar = clean(value.ar,85), en = clean(value.en,85), formula = clean(value.formula,512);
  const unit = clean(value.unit,30);
  const scope = clean(value.scope,500);
  if (!ar || !en || !formula || !Array.isArray(value.fields) || !value.fields.length || value.fields.length > 8) {
    throw new Error('Provide bilingual titles, an equation and 1–8 variables.');
  }
  const fields = value.fields.map(raw => {
    if (!record(raw) || !/^[a-z][a-z0-9_]{0,11}$/.test(raw.key) ||
        ![raw.min,raw.max,raw.value].every(y=>Number.isFinite(y) && Math.abs(y)<=1e9) ||
        raw.min >= raw.max || raw.value < raw.min || raw.value > raw.max) throw new Error('Invalid variable range.');
    const step = Math.min(.1,(raw.max-raw.min)/100);
    if (step <= 0) throw new Error('Invalid step.');
    return {key:raw.key, min:raw.min,max:raw.max, value:raw.value, step,
      name:{ar:clean(raw.ar,50)||raw.key,en:clean(raw.en,50)||raw.key}, unit:clean(raw.unit,20)};
  });
  const keys = fields.map(field=>field.key);
  if (new Set(keys).size!==keys.length ||
      keys.some(key=>['pi','e','g','c','sin','cos','tan','asin','acos','atan','atan2','sqrt','abs','exp','ln','log','log2','min','max','floor','ceil','round','clamp'].includes(key))) {
    throw new Error('Duplicate or reserved variable.');
  }
  const model = {group:'custom', id:value.id, title:{ar,en}, fields, unit, formula, level:'custom',
    scope:{ar:scope||'نموذج من إعداد المستخدم.', en:scope||'User-authored model.'}, calculate: compile(formula,keys)};
  run(model,Object.fromEntries(fields.map(field=>[field.key,field.value])));
  return model;
}

export function checkBackup(data) {
  if (!record(data) || data.version !== 1) throw new Error('Unsupported backup version.');
  const output = initial();
  output.locale = data.locale === 'en' ? 'en' : 'ar';
  output.reduced = data.reduced === true;
  output.notes = clean(data.notes,12000);
  if(data.immersive!==undefined){
    if(!record(data.immersive))throw new Error('Invalid immersive session.');
    if(data.immersive.science!==undefined)output.immersive.science=verifyScience(data.immersive.science);
    if(data.immersive.analysis!==undefined)output.immersive.analysis=validateAnalysis(data.immersive.analysis);
    if(data.immersive.optics!==undefined)output.immersive.optics=validateOptics(data.immersive.optics);
    if(data.immersive.spin!==undefined)output.immersive.spin=validateSpin(data.immersive.spin);
    if(data.immersive.boardProjects!==undefined){
      if(!Array.isArray(data.immersive.boardProjects)||data.immersive.boardProjects.length>projectLimit)throw Error('board projects');
      const boards=data.immersive.boardProjects.map(verifyBoardProject);
      if(new Set(boards.map(p=>p.id)).size!==boards.length)throw Error('duplicate board project');
      output.immersive.boardProjects=boards;
    }
    if(data.immersive.circuit!==undefined)output.immersive.circuit=verifyBreadboard(data.immersive.circuit);
  }
  if(data.circuits!==undefined){
    if(!Array.isArray(data.circuits)||data.circuits.length>40)throw new Error('Invalid schematics.');
    output.circuits=data.circuits.map(verifySchematic);
    if(new Set(output.circuits.map(c=>c.id)).size!==output.circuits.length)throw new Error('Duplicate schematic.');
  }
  if(data.graphs!==undefined){
    if(!Array.isArray(data.graphs)||data.graphs.length>25)throw new Error('Invalid graph collection.');
    output.graphs=data.graphs.map(row=>{
      const graph=verifyGraph(row?.graph);
      if(!Array.isArray(row.versions)||row.versions.length>6)throw new Error('Invalid graph versions.');
      const versions=row.versions.map(verifyGraph);
      if(versions.some(version=>version.id!==graph.id))throw new Error('Invalid graph lineage.');
      return {graph,versions};
    });
    if(new Set(output.graphs.map(x=>x.graph.id)).size!==output.graphs.length)throw new Error('Duplicate graph.');
  }
  if(data.assessments!==undefined){
    if(!record(data.assessments)||Object.keys(data.assessments).length>modelById.size)throw new Error('Invalid assessment history.');
    for(const [key,result] of Object.entries(data.assessments)){
      if(!modelById.has(key)||!record(result)||!Number.isInteger(result.attempts)||!Number.isInteger(result.correct)||
        result.attempts<1||result.attempts>9999||result.correct<0||result.correct>result.attempts)throw new Error('Invalid assessment result.');
      output.assessments[key]={attempts:result.attempts,correct:result.correct};
    }
  }
  for (const [key,cap] of [['favorites',250],['journal',300],['reports',150],['projects',100]]) {
    if (!Array.isArray(data[key]) || data[key].length>cap) throw new Error('Invalid backup collection.');
  }
  const ids = new Set(modelById.keys());
  output.projects = data.projects.map(raw=>{
    const model = customModel(raw);
    if (ids.has(model.id)) throw new Error('Duplicate experiment.');
    ids.add(model.id);
    return {id:model.id, ar:model.title.ar,en:model.title.en,unit:model.unit,scope:clean(raw.scope,500),
      formula:model.formula,fields:model.fields.map(field=>({key:field.key,ar:field.name.ar,en:field.name.en,unit:field.unit,min:field.min,max:field.max,value:field.value}))};
  });
  output.favorites = [...new Set(data.favorites.filter(x=>ids.has(x)))];
  output.journal = data.journal.map(raw=>{
    if (!record(raw) || !idPattern.test(raw.id) || !idPattern.test(raw.model) ||
        !validDate(raw.at) || !Number.isFinite(raw.value) || !record(raw.inputs) ||
        Object.keys(raw.inputs).length>8 || Object.entries(raw.inputs).some(([k,v])=>!idPattern.test(k)||!Number.isFinite(v))) {
      throw new Error('Invalid reading.');
    }
    return {id:raw.id,model:raw.model,at:raw.at,value:raw.value,unit:clean(raw.unit,30), label:clean(raw.label,85), inputs:{...raw.inputs}};
  });
  output.reports = data.reports.map(raw=>{
    if (!record(raw) || !idPattern.test(raw.id) || !idPattern.test(raw.model) || !validDate(raw.at) ||
        (raw.result!==null&&!Number.isFinite(raw.result)) ||
        (raw.inputs !== undefined && (!record(raw.inputs) || Object.keys(raw.inputs).length>8 ||
        Object.entries(raw.inputs).some(([key,value])=>!idPattern.test(key)||!Number.isFinite(value)))) ||
        (raw.rows !== undefined && (!Array.isArray(raw.rows)||raw.rows.length>15||raw.rows.some(row=>!record(row)||!Number.isFinite(row.x)||(row.y!==null&&!Number.isFinite(row.y)))))) {
      throw new Error('Invalid report.');
    }
    const fields = Object.fromEntries(['title','student','objective','intro','theory','method','discussion','conclusion','sources']
      .map(field=>[field,clean(raw[field],2500)]));
    const samples=raw.samples??[];
    if(!Array.isArray(samples)||samples.length>30||samples.some(row=>!record(row)||!Number.isFinite(row.value))){
      throw new Error('Invalid samples.');
    }
    return {id:raw.id,at:raw.at,model:raw.model,result:raw.result,unit:clean(raw.unit,30),...fields,
      inputs:{...raw.inputs},rows:(raw.rows??[]).map(row=>({x:row.x,y:row.y})),
      ...(samples.length?{samples:samples.map(row=>({name:clean(row.name,65),value:row.value,unit:clean(row.unit,25),meta:clean(row.meta,100)}))}:{})};
  });
  return output;
}

export function readStore(storage) {
  try {
    const raw = storage.getItem(storageKey);
    return {data:raw? checkBackup(JSON.parse(raw)) : initial(), error:false};
  } catch {
    return {data:initial(),error:true};
  }
}
export function writeStore(storage,data) {
  const serialized=JSON.stringify(checkBackup(data));
  if(new TextEncoder().encode(serialized).byteLength>maxImportBytes)throw new Error('Backup size limit.');
  storage.setItem(storageKey,serialized);
}

export function csvCell(value) {
  let text=String(value??'');
  if (typeof value!=='number' && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) text="'"+text;
  return '"' + text.replaceAll('"','""') + '"';
}
export function csv(rows) {return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');}

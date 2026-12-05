import {compile} from '../engine.mjs';
import {levelFor} from './levels.mjs';

export const localized = (ar, en) => ({ar, en});
export function lab(id, ar, en, mark, color, domain, source) {
  return {id, title: localized(ar, en), mark, color, domain: localized(...domain), source};
}

export function model(group, id, ar, en, fieldText, unit, formula, reference, scope, options = {}) {
  const fields = fieldText.split(';').map(column => {
    const [key, arLabel, enLabel, fieldUnit, range] = column.split('|');
    const [min, max, step, value] = range.split(' ').map(Number);
    if (!/^[a-z][a-z0-9_]*$/.test(key) || !arLabel || !enLabel ||
        ![min, max, step, value].every(Number.isFinite) || !(min < max && value >= min && value <= max && step > 0)) {
      throw new Error('Malformed field in ' + id);
    }
    return {key, name: localized(arLabel, enLabel), unit: fieldUnit, min, max, step, value};
  });
  const calculate = compile(formula, fields.map(field => field.key));
  return {
    group: group.id, id, title: localized(ar,en), fields, unit, formula, reference, calculate,
    scope: localized(...scope), source: options.source ?? group.source,
    level: options.level ?? levelFor(id), quiz: options.quiz, motion: options.motion
  };
}

export const field = (key, ar, en, unit, min, max, step, value) =>
  [key, ar, en, unit, [min,max,step,value].join(' ')].join('|');
export const bind = group => (id, ar, en, fields, unit, formula, reference, arScope, enScope, options) =>
  model(group, id, ar, en, fields.join(';'), unit, formula, reference, [arScope,enScope], options);

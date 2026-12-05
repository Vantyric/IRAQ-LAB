import {compile} from '../engine.mjs';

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
    level: options.level ?? 'foundation', quiz: options.quiz, motion: options.motion
  };
}

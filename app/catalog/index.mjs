import {foundations} from './foundations.mjs';
import {applied} from './applied.mjs';
import {systems} from './systems.mjs';

export const catalog = [...foundations, ...applied, ...systems];
export const modelById = new Map(catalog.map(model=>[model.id, model]));

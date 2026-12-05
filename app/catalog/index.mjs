import {foundations} from './foundations.mjs';
import {applied} from './applied.mjs';
import {systems} from './systems.mjs';

import {omegaCatalog} from './omega.mjs';

export const baselineCatalog = [...foundations, ...applied, ...systems];
export const catalog = [...baselineCatalog, ...omegaCatalog];
export const modelById = new Map(catalog.map(model=>[model.id, model]));

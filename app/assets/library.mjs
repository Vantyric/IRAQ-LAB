import {world} from '../immersive/space.mjs';
import {catalog,benchUnit,beaker} from './instruments.mjs';
export const names={...Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v.name])),beaker:'Graduated Beaker'};
export function asset(id){
 const o=world();
 if(id==='beaker')beaker(o,0,0,.58,1.23,.5,'#75c3bc');
 else{const {dial,screen}=benchUnit(o,id,0,0,'—');o.feature('dial',dial,.16);o.feature('display',screen,.25);}
 return o;
}

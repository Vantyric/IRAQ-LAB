import {circuitStart,verifyBreadboard} from './breadboard.mjs';

export const projectLimit=24, projectFileLimit=160_000;
export function verifyBoardProject(raw){
  const name=typeof raw?.name==='string'?raw.name.trim():'';
  if(!name||name.length>68||typeof raw.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(raw.id))throw Error('board project');
  return {id:raw.id,name,board:verifyBreadboard(raw.board)};
}
export function readBoardProject(file){
  if(typeof file!=='string'||file.length>projectFileLimit)throw Error('project file size');
  const data=JSON.parse(file);
  if(data?.kind!=='iraq-lab-breadboard'||data.version!==1)throw Error('project file format');
  return verifyBoardProject(data.project);
}
export const boardTemplates={
  schottky:{name:['هبوط جهد شوتكي','Schottky load line'],parts:[['R','P1','A3',1000],['SD','B3','N1',.3]]},
  light:{name:['تيار الثنائي الضوئي','Photodiode current'],parts:[['R','P1','A3',1000],['PD','N1','B3',.5]]},
  nmos:{name:['مفتاح NMOS','NMOS switch'],parts:[['R','P1','A3',1000],['NM','B3','N1',2,'P2']]},
  npn:{name:['مفتاح NPN','NPN switch'],parts:[['R','P1','A3',1000],['R','P3','A4',10000],['NB','B3','N1',100,'B4']]}
};
export function templateBoard(id){
  if(!Object.hasOwn(boardTemplates,id))throw Error('template');
  return verifyBreadboard({...circuitStart(),guided:false,probe:{red:'E3',black:'N2'},
    parts:boardTemplates[id].parts.map(([type,a,b,value,c],i)=>({id:type.toLowerCase()+(i+1),type,a,b,value,closed:false,...(c?{c}:{})}))});
}

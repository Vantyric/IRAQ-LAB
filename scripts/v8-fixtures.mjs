import {circuitStart,holes,group} from '../app/immersive/breadboard.mjs';

// 100 × 10 kΩ in parallel at 3.3 V. Two daisy chains distribute the rails.
export function denseCircuit(){
  const parts=[],used=new Set(),jumpers=[];
  const place=(type,a,b,value)=>{
    if(used.has(a)||used.has(b))throw Error('fixture occupancy');
    used.add(a);used.add(b);
    if(type==='W')jumpers.push({id:'w'+(jumpers.length+1),type,a,b,value,closed:false});
    else parts.push({id:'r'+(parts.length+1),type,a,b,value,closed:false});
  };
  for(let col=1;col<=63;col++)place('R','A'+col,'F'+col,10000);
  for(let col=1;col<=37;col++)place('R','B'+col,'G'+col,10000);
  for(let col=1;col<63;col++){
    place('W','C'+col,'D'+(col+1),1);
    place('W','H'+col,'I'+(col+1),1);
  }
  place('W','P1','E1',1);place('W','N1','J1',1);
  const remaining=new Map();
  for(const hole of holes){
    if(used.has(hole)||['P50','N50'].includes(hole))continue;
    const node=group(hole);
    if(!remaining.has(node))remaining.set(node,[]);
    remaining.get(node).push(hole);
  }
  for(const [node,pins] of remaining){
    for(let i=1;i<pins.length&&jumpers.length<300;i+=2)place('W',pins[i-1],pins[i],1);
  }
  // All upper and lower strips already share their respective rail through the chains.
  for(const side of ['ABCDE','FGHIJ']){
    const pins=holes.filter(h=>side.includes(h[0])&&!used.has(h));
    for(let i=1;i<pins.length&&jumpers.length<300;i+=2)place('W',pins[i-1],pins[i],1);
  }
  if(parts.length!==100||jumpers.length!==300)throw Error('fixture size '+jumpers.length);
  return {...circuitStart(),guided:false,voltage:3.3,probe:{red:'P50',black:'N50'},parts:[...parts,...jumpers]};
}

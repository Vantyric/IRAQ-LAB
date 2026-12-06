// Original procedural assets, in bench scene units. Coordinates are local to each instrument.
export const catalog={
  hotplate:{name:'Digital Hot Plate',width:1.69},
  generator:{name:'Function Generator',width:2.38},
  supply:{name:'DC Bench Supply',width:2.28,accent:'#385e6e',port:'OUTPUT'},
  meter:{name:'Digital Multimeter',width:2.36,accent:'#bf8231',port:'COM / VΩ'},
  scope:{name:'Digital Oscilloscope',width:2.05,accent:'#526d7a',port:'CH 1'},
  ph:{name:'pH Meter',width:1.60,accent:'#416e70',port:'PROBE'},
  balance:{name:'Digital Balance',width:1.72,accent:'#788c90',port:'TARE'}
};
export function benchUnit(o,id,x,z,display,dials){
 const front=['scope','supply','generator'].includes(id);
 const screen=front?[x-.30,id==='scope'?.88:.60,z+.76]:[x,.54,z+.39];
 const reading=typeof display==='string'?{text:display}:display;
 o.assets.push({id,at:[x,0,z],axis:front?'front':'top',display:reading,dials});
 return {dial:front?[x+.33*catalog[id].width,.68,z+.84]:[x+.30,.545,z-.24],screen};
}

export function beaker(o,x,z,r,h,fraction,color){
 o.assets.push({id:'beaker',at:[x,0,z]});
 if(fraction>0)o.rings(x,.096,z,r*.875,r*(.875+.06*fraction),(h-.13)*fraction,color,{alpha:.79,sides:48});

}

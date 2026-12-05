import {world,room,wire} from './space.mjs';
import {holes,letters,group} from './breadboard.mjs';
import {scaleValue} from './chemistry.mjs';
export const scienceLocations={
  water:[-6.35,-1.6],sample:[-5.10,-1.53],base:[-3.85,-1.5],rinse:[-2.59,-1.51],shelf:[-3.66,1.12],bench:[-.32,1.04],
  scale:[3.02,1.26],hotplate:[5.87,1.22],waste:[-6.2,1.75],pipette:[-2.87,2.79],
  probe:[2.15,-1.33],meter:[3.85,-1.88],gloves:[-6.15,-2.98],box:[5.95,-2.0],rack:[.25,-1.9]
};
const cyan='#78dedb',soft='#b4e0f3',ink='#102633',paper='#c0d3d5',lime='#7df5cb',gold='#ffc57c';
const styleText={color:'#d3f4ed',size:11};
function instrument(o,x,z,color,tag,value,w=1.6){
  o.box(x,.25,z,w,.49,1.22,color);
  o.box(x,.51,z-.03,w*.83,.07,.72,'#09212c');
  o.box(x,.552,z,w*.8,.018,.66,'#163d4e');
  o.label([x,.588,z],value,{color:lime,size:15});
  o.label([x,.31,z+.64],tag,{color:'#edfbfc',size:8});
  for(const dx of [-.33,.33])o.box(x+dx,.526,z+.47,.19,.046,.12,'#8299a3');
}
function glass(o,x,z,r,h,volume,color){
  o.rings(x,.03,z,r*.94,r,.07,'#8cbbc1',{sides:16});
  if(volume>0){
    const fill=.12+(h-.22)*Math.min(1,volume);
    o.rings(x,.10,z,r*.86,r*.91,fill,color,{alpha:.86,sides:18});
  }
  o.rings(x,.08,z,r*.94,r,h,soft,{alpha:.34,sides:18,open:true});
  o.rings(x,h+.073,z,r*1.01,r*1.01,.043,'#d0edf5',{alpha:.87,open:true,sides:18});
  for(let i=1;i<=4;i++)o.box(x-r*.37,.11+h*i/5,z+r*.91,r*(i%2?.3:.47),.023,.014,'#effaff');
}
function shadow(o,x,z,r,d=r){
  o.face(Array.from({length:18},(_,i)=>[x+r*Math.cos(i*-Math.PI/9),.003,z+d*Math.sin(i*-Math.PI/9)]),'#182c36',.28);
}
function bottle(o,x,z,color,cap,name){
  shadow(o,x+.11,z+.12,.65,.49);
  o.rings(x,.02,z,.47,.47,1.08,color);
  o.rings(x,1.10,z,.47,.19,.24,color);
  o.rings(x,1.34,z,.2,.21,.23,cap);
  o.box(x,.61,z+.45,.61,.38,.046,'#e0e5e4');
  o.label([x,.7,z+.48],name,{color:'#143045',size:10});
}
export function scienceScene(state,drag){
  const o=world();room(o,'science');
  const spot=(id,position,level=.2,radius=.7)=>o.feature(id,[position[0],level,position[1]],radius);
  for(const [id,color] of [['shelf','#385c6b'],['bench','#24575c'],['scale','#325268'],['hotplate','#384b59']]){
    const [x,z]=scienceLocations[id];
    o.box(x,.026,z,1.9,.05,1.64,color);
    spot(id,[x,z],.05,.92);
  }
  const [sx,sz]=scienceLocations.scale;
  instrument(o,sx,sz,'#d8ded7','BALANCE',scaleValue(state)===null?'—':scaleValue(state).toFixed(1)+' g',1.72);
  const [hx,hz]=scienceLocations.hotplate;
  instrument(o,hx,hz,'#829398','HOT PLATE',state.temperature+' °C',1.69);
  o.rings(hx,.564,hz-.09,.56,.56,.046,'#30363c');
  const [mx,mz]=scienceLocations.meter;
  instrument(o,mx,mz,'#698d98','pH METER',state.last?.type==='ph'?state.last.value.toFixed(2)+' pH':'STANDBY');
  for(const [id,material,cap,name] of [['water','#86bcde','#97dffc','H₂O'],['sample','#d5a04c','#f6cca0','A'],['base','#9896d6','#c5b7f5','B'],['rinse','#84c3b1','#4bbba8','RINSE']]){
    const [x,z]=scienceLocations[id];
    bottle(o,x,z,material,cap,name);spot(id,[x,z],.87,.53);
  }
  const [rX,rZ]=scienceLocations.rack;
  o.box(rX,.16,rZ,1.58,.28,1.08,'#ad7e57');
  o.box(rX,.83,rZ,1.58,.13,1.08,'#b08864');
  for(const dx of [-.64,.64])o.box(rX+dx,.44,rZ,.14,.7,1,'#9f754f');
  for(const dx of [-.35,.35]){o.rings(rX+dx,.37,rZ,.105,.115,.85,'#9abad3',{alpha:.55,open:true,sides:10});}
  o.label([rX,.13,rZ+.58],'TUBE RACK',styleText);spot('rack',[rX,rZ],.74,.73);
  const place=(id,home)=>drag?.id===id?drag.at:home;
  const bl=scienceLocations[state.beaker];
  const [bx,bz]=place('beaker',bl);
  shadow(o,bx+.13,bz+.14,.69,.56);
  const base=drag?.id==='beaker'?.18:['scale','hotplate'].includes(state.beaker)?.62:0;
  const fluid=state.sample>state.base?'#e4b261':state.base>state.sample?'#9d82db':'#58b8c4';
  if(base>0){
    const proxy={...o,rings:(x,y,z,...args)=>o.rings(x,y+base,z,...args),box:(x,y,z,...args)=>o.box(x,y+base,z,...args)};
    glass(proxy,bx,bz,.58,1.23,(state.sample+state.water+state.base)/40,fluid);
  }else glass(o,bx,bz,.58,1.23,(state.sample+state.water+state.base)/40,fluid);
  spot('beaker',[bx,bz],.77+base,.67);
  const [flx,flz]=place('flask',state.accessories.flask==='bench'?[.77,.27]:state.accessories.flask==='rack'?[.75,-1.9]:[.95,-.8]);
  o.rings(flx,.06,flz,.47,.19,.94,'#a5dde0',{alpha:.42,open:true,sides:14});
  o.rings(flx,1,flz,.19,.18,.42,'#a5dde0',{alpha:.52,open:true,sides:14});spot('flask',[flx,flz],.67,.44);
  const [tx,tz]=place('tube',state.accessories.tube==='bench'?[.62,1.75]:state.accessories.tube==='rack'?[.1,-1.95]:[1.5,-1.6]);
  o.rings(tx,.09,tz,.13,.13,1.22,'#b2d9ec',{alpha:.58,open:true,sides:10});spot('tube',[tx,tz],.7,.24);
  const [px,pz]=place('pipette',scienceLocations.pipette);
  o.beam([px-.73,.17,pz+.2],[px+.74,.17,pz-.27],.068,state.contents==='sample'?'#f2be61':'#c3e2e5');
  o.beam([px+.46,.17,pz-.18],[px+.86,.17,pz-.31],.144,'#4c8e99');spot('pipette',[px,pz],.2,.53);
  const [ex,ez]=place('probe',state.probe?[bx+.1,bz]:scienceLocations.probe);
  const ey=state.probe?base+.65:.20;
  o.beam([ex,ey,ez],[ex+(state.probe?0:.43),ey+.60,ez-.23],.055,'#d5e4eb');
  o.beam([ex+.4,ey+.6,ez-.23],[ex+.55,ey+.77,ez-.31],.10,'#42758b');
  wire(o,[ex+.55,ey+.71,ez-.3],[mx,.47,mz+.48],'#c0cbd0',.16);spot('probe',[ex,ez],ey+.35,.37);
  const [wx,wz]=scienceLocations.waste;
  o.rings(wx,.03,wz,.45,.56,.88,'#9e576a',{open:true,sides:12});
  o.box(wx,.49,wz+.53,.58,.35,.024,'#eed695');
  o.label([wx,.51,wz+.555],'WASTE',{color:'#442830',size:9});spot('waste',[wx,wz],.54,.57);
  const [gx,gz]=scienceLocations.gloves;
  for(const offset of [-.28,.25]){
    o.box(gx+offset,.095,gz,.43,.15,.57,state.ppe?'#22414a':'#6de0bc');
    for(let i=0;i<4;i++)o.box(gx+offset-.16+i*.10,.09,gz-.34,.075,.11,.28,'#75cdb5');
  }
  spot('gloves',[gx,gz],.11,.59);
  const [cx,cz]=scienceLocations.box;
  o.box(cx,.26,cz,1.65,.5,1.18,'#44556a');
  o.box(cx,state.box?1.16:.57,state.box?cz-.52:cz,1.7,state.box?1.06:.14,state.box?.13:1.22,'#798b9f');
  o.box(cx,.39,cz+.62,.31,.12,.08,'#eeb678');spot('box',[cx,cz],.51,.75);
  o.label([-.31,.055,1.92],'PREP MAT',styleText);
  return o;
}

const boardRows={P:-1.83,N:-1.52,A:-1.12,B:-.84,C:-.56,D:-.28,E:0,F:.59,G:.87,H:1.15,I:1.43,J:1.71,U:2.13,V:2.45};
export function holePoint(id){
  const index=Number(id.slice(1))-1;
  const pitch=.142, column='PNUV'.includes(id[0])?index+Math.floor(index/5)+2:index;
  return [-6.05+column*pitch,.365,(boardRows[id[0]]-.22)*.59];
}
function capsAt(out,x,z){
  for(let i=0;i<4;i++)out.box(x-.55+i*.36,.61,z, .21,.07,.19,'#677c87');
}
const supplyAt=[4.76,-1.83];
const meterAt=[4.81,.79];
export function breadboardScene(state,result,hot,pending,drag){
  const o=world();room(o,'circuit');
  o.box(-1.65,.11,.07,9.70,.22,3.22,'#305869');
  o.box(-1.65,.255,.07,9.56,.18,3.10,'#f6f5ef');
  o.box(-1.65,.35,.05,9.55,.035,.17,'#405769');
  const stripe=(row,color)=>{
    const [x,y,z]=holePoint(row+'1'),end=holePoint(row+'50');
    o.box((x+end[0])/2,y-.015,z-.098,end[0]-x+.44,.013,.034,color);
  };
  for(const [row,color] of [['P','#db6867'],['N','#477bcd'],['U','#db6867'],['V','#477bcd']])stripe(row,color);
  for(const hole of holes){
    const [x,y,z]=holePoint(hole);
    const marked=hot&&group(hot)===group(hole),picked=hole===pending;
    o.face([[x-.044,y,z+.045],[x+.044,y,z+.045],[x+.044,y,z-.045],[x-.044,y,z-.045]],picked?'#ffbe68':marked?'#63bbab':'#34434a');
    o.feature(hole,[x,y+.035,z],.06,{minRadius:2,kind:'hole'});
  }
  for(const row of letters){
    const [x,y,z]=holePoint(row+'1');
    o.label([x-.35,y+.04,z],{P:'+',N:'−',U:'+',V:'−'}[row]??row,{color:'#233a48',size:10});
  }
  for(let col=1;col<=63;col+=(col===1?4:5)){
    const [x,y,z]=holePoint('A'+col);o.label([x,y+.03,z-.18],String(col),{color:'#2e4250',size:7});
  }
  const [sx,sz]=supplyAt;
  const powerStatus=['short','overcurrent'].includes(result.fault)?'TRIP':state.power?state.voltage.toFixed(2)+' V':'OFF';
  instrument(o,sx,sz,'#8b96a0','DC SUPPLY',powerStatus,2.28);capsAt(o,sx,sz+.42);
  o.rings(sx+.69,.54,sz+.42,.12,.12,.065,state.power?'#70efca':'#696f7a',{sides:10});
  o.feature('power',[sx,.56,sz],1.12,{kind:'instrument'});
  const [mx,mz]=meterAt;
  const m=result.meter;
  instrument(o,mx,mz,'#bd915b','MULTIMETER',Number.isFinite(m?.value)?Number(m.value.toPrecision(4))+' '+m.unit:'—',2.36);
  o.rings(mx-.66,.56,mz+.31,.16,.16,.12,'#384a5e',{sides:13});
  o.feature('meter',[mx,.60,mz],1.10,{kind:'instrument'});
  const [ox,oz]=[1.42,-2.99];
  instrument(o,ox,oz,'#66808e','OSCILLOSCOPE',state.meter==='scope'&&m?.points?'RUN':'READY',2.05);
  if(m?.points){
    for(let i=1;i<10;i++){
      const begin=m.points[Math.floor((i-1)*m.points.length/10)].y,end=m.points[Math.floor(i*m.points.length/10)].y;
      const coord=(value,index)=>[ox-.66+index*.14,.596,oz+.37-Math.max(0,Math.min(1,value/state.voltage))*.18];
      o.beam(coord(begin,i-1),coord(end,i),.016,'#83f1cf');
    }
  }
  o.feature('scope',[ox,.60,oz],.85,{kind:'instrument'});
  const meterSockets={red:[mx+.43,.55,mz+.44],black:[mx+.78,.55,mz+.44]};
  for(const [lead,color] of [['red','#fb8b7b'],['black','#263f52']]){
    const contact=state.probe[lead]?holePoint(state.probe[lead]):[mx+(lead==='red'?-1.28:1.05),.10,mz+1];
    if(drag?.id===lead){contact[0]=drag.at[0];contact[2]=drag.at[1];contact[1]=.5;}
    wire(o,meterSockets[lead],contact,color,.52);
    o.beam(contact,[contact[0],contact[1]+.22,contact[2]],.065,color);
    if(!state.probe[lead])o.feature(lead,contact,.25,{kind:'probe'});
  }
  for(const [pin,row,color] of [[.62,'P','#ed756e'],[.24,'N','#375269']]){
    const socket=holePoint(row+'50');
    wire(o,[sx+pin,.51,sz+.32],socket,color,.36);
  }
  for(const part of state.parts){
    const a=holePoint(part.a),b=drag?.id==='part-'+part.id?[drag.at[0],.46,drag.at[1]]:holePoint(part.b);
    const m=a.map((v,i)=>(v+b[i])/2);
    if(part.type==='W'){
      wire(o,a,b,'#51d0ae',.37);
      o.feature('part-'+part.id,[m[0],m[1]+.37,m[2]],.13,{minRadius:5,kind:'part'});
      continue;
    }
    const [x,y,z]=m;
    if(part.type==='R'){
      const at=t=>a.map((v,i)=>v+(b[i]-v)*t+(i===1?.19:0));
      o.beam(a,at(.28),.038,'#b0c0c5');o.beam(at(.72),b,.038,'#b0c0c5');
      o.beam(at(.26),at(.74),.11,'#d8a97d');
      const digits=['#29272a','#805235','#bd3838','#dd741c','#e7bf43','#47754a','#386ca4','#86618e','#858487','#eae8dc'];
      const power=Math.floor(Math.log10(part.value))-1;
      const pair=Math.round(part.value/10**power);
      for(const [t,color] of [[.33,digits[Math.floor(pair/10)]],[.43,digits[pair%10]],[.54,digits[power]],[.65,'#d0aa44']])o.beam(at(t),at(t+.035),.115,color);
    }else if(part.type==='LED'){
      const color=(result.lamps?.[part.id]??0)>.001?'#ff794f':'#783844';
      o.beam(a,[x,y+.29,z],.035,'#aab8be');o.beam(b,[x,y+.28,z+.055],.035,'#aab8be');
      o.rings(x,y+.23,z,.135,.127,.25,color,{sides:10});
      o.rings(x,y+.475,z,.127,.071,.095,color,{sides:10});
    }else if(part.type==='C'){
      o.beam(a,[x,y+.28,z],.038,'#d2d9df');o.beam(b,[x,y+.27,z+.05],.038,'#b8c9d1');
      o.rings(x,y+.24,z,.151,.15,.35,'#476981',{sides:12});
      o.rings(x,y+.585,z,.15,.15,.055,'#b3c6cc',{sides:12});
    }else{
      o.beam(a,[x,y+.15,z],.039,'#aebfc4');o.beam(b,[x,y+.16,z],.039,'#9db1be');
      o.box(x,y+.18,z,.45,.28,.28,'#5e607c');
      o.box(x+(part.closed?.12:-.12),y+.36,z,.14,.1,.16,'#e9bf70');
    }
    o.label([x,y+.57,z+.20],part.id.toUpperCase(),{color:'#132a36',size:9});
    o.feature('part-'+part.id,[x,y+.33,z],.20,{minRadius:6,kind:'part'});
  }
  return o;
}

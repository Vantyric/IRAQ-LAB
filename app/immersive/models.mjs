import {benchUnit,beaker} from '../assets/instruments.mjs';
import {semiconductorAssets} from '../assets/library.mjs';
import {world,room,wire} from './space.mjs';
import {holes,letters,group,defaultSignal} from './breadboard.mjs';
import {scaleValue} from './chemistry.mjs';
export const scienceLocations={
  water:[-6.35,-1.6],sample:[-5.10,-1.53],base:[-3.85,-1.5],rinse:[-2.59,-1.51],shelf:[-3.66,1.12],bench:[-.32,1.04],
  scale:[3.02,1.26],hotplate:[5.87,1.22],waste:[-6.2,1.75],pipette:[-2.87,2.79],
  probe:[2.15,-1.33],meter:[3.85,-1.88],gloves:[-5.8,3.14],box:[5.95,-2.0],rack:[.25,-1.9]
};
const cyan='#78dedb',soft='#b4e0f3',ink='#102633',paper='#c0d3d5',lime='#7df5cb',gold='#ffc57c';
const styleText={color:'#d3f4ed',size:11};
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
export function scienceScene(state,drag,effect,hand){
  const o=world();room(o,'science');
  const yaw=id=>(state.orientation?.[id]??0)*Math.PI/2;
  if(hand){
    const [x,y,z]=hand.at;
    o.assets.push({id:'interaction-glove',at:[x+.41,y+.01,z+.58],yaw:-.45,grip:hand.grip,keep:true});
  }
  const spot=(id,position,level=.2,radius=.7)=>o.feature(id,[position[0],level,position[1]],radius);
  for(const [id,color] of [['shelf','#385c6b'],['bench','#24575c'],['scale','#325268'],['hotplate','#384b59']]){
    const [x,z]=scienceLocations[id];
    o.box(x,.026,z,1.9,.05,1.64,color);
    spot(id,[x,z],.05,.92);
  }
  const [sx,sz]=scienceLocations.scale;
  benchUnit(o,'balance',sx,sz,scaleValue(state)===null?'—':scaleValue(state).toFixed(1)+' g');
  o.feature('tare',[sx+.63,.49,sz+.42],.13,{kind:'button'});
  o.feature('mass',[sx,.54,sz+.39],.26,{kind:'button'});
  const [hx,hz]=scienceLocations.hotplate;
  benchUnit(o,'hotplate',hx,hz,{text:Number(state.temperature.toFixed(1))+' °C',line:'HEAT STEP +5 °C'});
  o.feature('heat',[hx+.63,.50,hz+.43],.13,{kind:'button'});
  const [mx,mz]=scienceLocations.meter;
  benchUnit(o,'ph',mx,mz,state.last?.type==='ph'?state.last.value.toFixed(2)+' pH':'STANDBY');
  o.feature('ph-read',[mx+.56,.50,mz+.39],.15,{kind:'button'});
  for(const [id,material,cap,name] of [['water','#86bcde','#97dffc','H₂O'],['sample','#d5a04c','#f6cca0','A'],['base','#9896d6','#c5b7f5','B'],['rinse','#84c3b1','#4bbba8','RINSE']]){
    const home=scienceLocations[id];
    const moved=drag?.id===id&&drag.at;
    const [x,z]=moved||home;
    if(effect?.source===id){
      const [tx,tz]=scienceLocations[state.beaker];
      const progress=effect.progress;
      const lift=Math.sin(Math.PI*progress);
      const slide=Math.min(1,progress*4,(1-progress)*4);
      const from=world();
      bottle(from,0,0,material,cap,name);
      const angle=-1.22*lift, c=Math.cos(angle),sn=Math.sin(angle);
      const at=([px,py,pz])=>[px*c-py*sn+x+(tx-x-.98)*slide,py*c+px*sn+1.47*lift,pz+z+(tz-z)*slide];
      for(const face of from.faces)o.face(face.vertices.map(at),face.color,face.alpha);
      if(progress>.22&&progress<.78)o.beam(at([0,1.54,0]),[tx,1.08+(state.beaker==='scale'?.62:0),tz],.029,material);
    }else{
      const local=world();
      bottle(local,0,0,material,cap,name);
      const angle=yaw(id),c=Math.cos(angle),sn=Math.sin(angle);
      const rotate=([u,v,w])=>[x+u*c+w*sn,v,z+w*c-u*sn];
      for(const f of local.faces)o.face(f.vertices.map(rotate),f.color,f.alpha);
      for(const l of local.labels)o.labels.push({...l,at:rotate(l.at)});
    }
    spot(id,[x,z],.87,.53);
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
    const proxy={...o,assets:{push:item=>o.assets.push({...item,at:[item.at[0],item.at[1]+base,item.at[2]]})},rings:(x,y,z,...args)=>o.rings(x,y+base,z,...args),box:(x,y,z,...args)=>o.box(x,y+base,z,...args)};
    beaker(proxy,bx,bz,.58,1.23,(state.sample+state.water+state.base)/40,fluid);
  }else beaker(o,bx,bz,.58,1.23,(state.sample+state.water+state.base)/40,fluid);
  o.assets.find(a=>a.id==='beaker').yaw=yaw('beaker');
  spot('beaker',[bx,bz],.77+base,.67);
  const [flx,flz]=place('flask',state.accessories.flask==='bench'?[.77,.27]:state.accessories.flask==='rack'?[.75,-1.9]:[.95,-.8]);
  o.rings(flx,.06,flz,.47,.19,.94,'#a5dde0',{alpha:.42,open:true,sides:14});
  o.rings(flx,1,flz,.19,.18,.42,'#a5dde0',{alpha:.52,open:true,sides:14});spot('flask',[flx,flz],.67,.44);
  o.box(flx+.36*Math.sin(yaw('flask')),.31,flz+.36*Math.cos(yaw('flask')),.18,.10,.03,'#d7e2df');
  const [tx,tz]=place('tube',state.accessories.tube==='bench'?[.62,1.75]:state.accessories.tube==='rack'?[.1,-1.95]:[1.5,-1.6]);
  o.rings(tx,.09,tz,.13,.13,1.22,'#b2d9ec',{alpha:.58,open:true,sides:10});spot('tube',[tx,tz],.7,.24);
  o.box(tx+.13*Math.sin(yaw('tube')),.93,tz+.13*Math.cos(yaw('tube')),.10,.12,.02,'#c4d3c8');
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
  o.label([-5.8,.055,3.53],'PPE',{color:'#f4f7ef',size:10});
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
export function breadboardScene(state,result,hot,pending,drag,selected,view={time:.5,gain:5}){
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
    o.faces.at(-1).socket=true;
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
  const supply=benchUnit(o,'supply',sx,sz,{text:powerStatus,line:state.power&&!result.fault?((result.dcLoad??result.load??0)*1000).toFixed(2)+' mA · '+((result.dcLoad??result.load??0)*state.voltage).toFixed(3)+' W':'DC OUTPUT'},
    {'voltage-dial':[3.3,5,6,9].indexOf(state.voltage)*-.65,'current-dial':[.01,.025,.05].indexOf(state.currentLimit??.05)*-.9});
  o.feature('voltage-dial',supply.dial,.17,{kind:'dial'});
  o.feature('current-dial',[supply.dial[0],.32,supply.dial[2]],.17,{kind:'dial'});
  o.feature('power',[sx-.73,.18,sz+.76],.14,{kind:'button'});
  const [mx,mz]=meterAt;
  const m=result.meter;
  const meter=benchUnit(o,'meter',mx,mz,Number.isFinite(m?.value)?Number(m.value.toPrecision(4))+' '+m.unit:'—',{'meter-dial':['V','A','Ω','scope'].indexOf(state.meter)*-.75});
  o.feature('meter-dial',meter.dial,.19,{kind:'dial'});

  o.feature('read-meter',meter.screen,.24,{kind:'button'});
  const signal={...defaultSignal,...state.signal};
  const [fx,fz]=[-2.3,-2.98];
  const generator=benchUnit(o,'generator',fx,fz,{text:signal.enabled?signal.frequency+' Hz':'STANDBY',
    line:signal.waveform.toUpperCase()+' · '+signal.peak.toFixed(1)+' V PK'},{'signal-frequency':Math.log10(signal.frequency)*-.75,'amplitude-dial':signal.peak*-.5});
  o.feature('signal-frequency',generator.dial,.17,{kind:'dial'});
  o.feature('amplitude-dial',[generator.dial[0],.32,generator.dial[2]],.17,{kind:'dial'});
  o.feature('signal-power',[fx-.76,.18,fz+.76],.125,{kind:'button'});
  o.feature('signal-wave',[fx-.16,.18,fz+.76],.125,{kind:'button'});
  const [ox,oz]=[1.42,-2.99];
  const displayed=view.frozen??result;
  const a=displayed.meter,b=displayed.channelB,reference=a?.points?a:b;
  const screenTime=reference?.frequency?4*view.time/reference.frequency:(reference?.points?.at(-1).x??.5)*view.time/.5;
  const scope=benchUnit(o,'scope',ox,oz,{text:view.frozen?'HOLD':a?.metrics?.frequency?a.metrics.frequency.toFixed(1)+' Hz · A + B':
    state.meter==='scope'&&reference?.points?'STEP RESPONSE':'PRESS RUN',
    trace:state.meter==='scope'||view.frozen?a?.points:null,traceB:b?.points,time:screenTime,gain:view.gain,
    trigger:view.trigger,offset:view.offset},{'scope-time':view.time*3,'scope-gain':view.gain*.12});
  o.feature('scope',[ox-.66,.18,oz+.76],.13,{kind:'button'});
  o.feature('scope-time',scope.dial,.17,{kind:'dial'});
  o.feature('scope-gain',[scope.dial[0],.32,scope.dial[2]],.17,{kind:'dial'});
  o.feature('read-meter',scope.screen,.27,{kind:'button',controlId:'scope-screen'});
  const meterSockets={red:state.meter==='scope'?[ox-.28,.245,oz+.81]:[mx+.62,.49,mz+.44],
    black:state.meter==='scope'?[ox-.07,.245,oz+.81]:[mx+.24,.49,mz+.44],
    'red-b':[ox+.21,.245,oz+.81],'black-b':[ox+.42,.245,oz+.81]};
  for(const [lead,color] of [['red','#fb8b7b'],['black','#263f52'],['red-b','#e6be57'],['black-b','#566978']]){
    const secondary=lead.endsWith('-b');
    const pin=secondary?state.probeB?.[lead.split('-')[0]]:state.probe[lead];
    if(secondary&&state.meter!=='scope'&&!pin)continue;
    const contact=pin?holePoint(pin):secondary?[ox+(lead==='red-b'?-.86:.90),.16,oz+1.35]:
      [mx+(lead==='red'?-1.28:1.05),.10,mz+1];
    if(drag?.id===lead){contact[0]=drag.at[0];contact[2]=drag.at[1];contact[1]=.5;}
    wire(o,meterSockets[lead],contact,color,.52);
    o.beam(contact,[contact[0],contact[1]+.22,contact[2]],.065,color);
    o.feature(lead,[contact[0],contact[1]+.17,contact[2]],.14,{kind:'probe'});
  }
  const outputs=[];
  if(!signal.enabled||signal.output==='aux')outputs.push({rows:['P','N'],at:[[sx+.62,1.04,sz+.32],[sx+.24,1.04,sz+.32]]});
  if(signal.enabled)outputs.push({rows:signal.output==='aux'?['U','V']:['P','N'],at:[[fx+.45,.24,fz+.85],[fx+.45,.255,fz+.87]]});
  for(const {rows,at} of outputs)for(let i=0;i<rows.length;i++)
    wire(o,at[i],holePoint(rows[i]+'50'),i?'#375269':'#ed756e',.36);
  o.box(-.80,.049,2.91,14.02,.096,1.30,'#21373e');
  for(const [i,type] of ['W','R','C','LED','S','L','D','Z','RV','SD','PD','NM','NB'].entries()){
    const x=i<9?-6.95+i*1.53:7.12,z=i<9?2.87:2.87-(i-9)*1.23;
    o.box(x,.112,z,1.39,.032,1.05,'#49656b');
    const at=drag?.id==='stock-'+type?drag.at:[x,z];
    drawPart({id:'stock-'+type,type,value:type==='R'?330:type==='RV'?1000:1},
      [at[0]-.31,.14,at[1]],[at[0]+.31,.14,at[1]],true,i>=11?[at[0],.14,at[1]+.30]:null);
    o.label([x,.137,z+.43],{W:'JUMPER',R:'330 Ω',C:'100 µF',LED:'LED',S:'SWITCH',L:'50 mH',D:'DIODE',Z:'ZENER',SD:'SCHOTTKY',PD:'PHOTO',NM:'NMOS',NB:'NPN',RV:'R VAR'}[type],
      {color:'#e1fdff',size:10});
  }
  for(const part of state.parts){
    const a=holePoint(part.a),b=drag?.id==='end-'+part.id?[drag.at[0],.46,drag.at[1]]:holePoint(part.b);
    drawPart(part,a,b,false,part.c?holePoint(part.c):null);
  }
  function drawPart(part,a,b,stock,c){
    const id=stock?part.id:'part-'+part.id;
    const chosen=selected===part.id;
    const m=a.map((v,i)=>(v+b[i])/2);
    if(part.type==='W'){
      const base=part.bend??.48;
      const bend=drag?.id===id?Math.min(1.5,Math.max(.12,base+drag.delta)):base;
      wire(o,a,b,chosen?'#ffc774':'#51d0ae',bend);
      o.feature(id,[m[0],m[1]+bend*.75,m[2]],.15,{minRadius:5,kind:'part'});
      if(chosen)o.feature('end-'+part.id,b,.06,{kind:'terminal',minRadius:4});
      return;
    }
    const [x,y,z]=m;
    const asset=semiconductorAssets[part.type];
    if(c){
      const at=[(a[0]+b[0]+c[0])/3,y+.16,(a[2]+b[2]+c[2])/3];
      o.assets.push({id:asset,instance:id,at});
      for(const [i,pin] of [a,c,b].entries()){
        o.beam(pin,[at[0]-.17+i*.17,at[1],at[2]+.08],.023,['#7baee0','#e8b970','#b4c7c8'][i]);
      }
      o.feature(id,[at[0],at[1]+.14,at[2]],.22,{kind:'part',minRadius:8});
      if(!stock&&chosen){
        const keys=part.type==='NM'?['D','S','G']:['C','E','B'];
        for(const [i,pin] of [a,b,c].entries())o.label([pin[0],pin[1]+.16,pin[2]],keys[i],{size:11});
      }
      return;
    }
    if(asset){
      const angle=Math.atan2(b[2]-a[2],b[0]-a[0]);
      const at=[x,y+.14,z],end=d=>[x+d*Math.cos(angle),y+.14,z+d*Math.sin(angle)];
      o.assets.push({id:asset,instance:id,at,yaw:-angle});
      o.beam(a,end(-.24),.022,'#b0bec4');o.beam(end(.24),b,.022,'#b0bec4');
      o.feature(id,at,.17,{kind:'part',minRadius:7});return;
    }
    if(part.type==='RV'){
      o.beam(a,[x-.14,y+.21,z],.028,'#c1c7c9');o.beam(b,[x+.14,y+.21,z],.028,'#c1c7c9');
      o.rings(x,y+.16,z,.21,.21,.19,'#566266',{sides:23});
      o.rings(x,y+.35,z,.13,.13,.105,'#2e4450',{sides:18});
      o.box(x,y+.467,z+(part.value/10000-.5)*.14,.033,.016,.14,'#e2ddc8');
    }else if(['D','Z'].includes(part.type)){
      const pin=t=>a.map((value,i)=>value+(b[i]-value)*t+(i===1?.14:0));
      o.beam(a,pin(.32),.034,'#b0bec4');o.beam(pin(.68),b,.034,'#b0bec4');
      o.beam(pin(.26),pin(.74),.105,part.type==='Z'?'#b76b4c':'#35424c');
      o.beam(pin(.60),pin(.66),.110,'#dde2d8');
      if(Math.abs(result.conducting?.[part.id]??0)>.0001)o.rings(x,y+.013,z,.13,.13,.012,'#7bbaa2',{sides:12});
    }else if(part.type==='R'){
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
    }else if(part.type==='L'){
      o.beam(a,[x-.22,y+.25,z],.024,'#b0b9be');o.beam(b,[x+.22,y+.25,z],.024,'#b0b9be');
      o.beam([x-.25,y+.25,z],[x+.25,y+.25,z],.11,'#34404a');
      for(let i=0;i<9;i++)o.beam([x-.20+i*.047,y+.25,z],[x-.175+i*.047,y+.25,z],.137,'#a75b36');
    }else if(part.type==='C'){
      o.beam(a,[x,y+.28,z],.038,'#d2d9df');o.beam(b,[x,y+.27,z+.05],.038,'#b8c9d1');
      o.rings(x,y+.24,z,.151,.15,.35,'#476981',{sides:12});
      o.rings(x,y+.585,z,.15,.15,.055,'#b3c6cc',{sides:12});
    }else{
      o.beam(a,[x,y+.15,z],.039,'#aebfc4');o.beam(b,[x,y+.16,z],.039,'#9db1be');
      o.box(x,y+.18,z,.45,.28,.28,'#5e607c');
      o.box(x+(part.closed?.12:-.12),y+.36,z,.14,.1,.16,'#e9bf70');
    }
    if(!stock)o.label([x,y+.57,z+.20],part.id.toUpperCase(),{color:'#132a36',size:9});
    o.feature(id,[x,y+.24,z],.22,{minRadius:6,kind:'part'});
    if(chosen)o.feature('end-'+part.id,b,.065,{kind:'terminal',minRadius:4});
  }
  return o;
}

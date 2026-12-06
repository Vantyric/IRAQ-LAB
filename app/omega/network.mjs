// Linear modified nodal analysis. Phasors use peak magnitude and cosine phase.
const zero=()=>[0,0];
export const bounds={R:[.1,1e7],C:[1e-12,10],L:[1e-9,100],V:[-1000,1000],I:[-10,10]};
const plus=([a,b],[c,d])=>[a+c,b+d];
const minus=([a,b],[c,d])=>[a-c,b-d];
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const div=([a,b],[c,d])=>[(a*c+b*d)/(c*c+d*d),(b*c-a*d)/(c*c+d*d)];
const neg=([a,b])=>[-a,-b];
export const magnitude=([a,b])=>Math.hypot(a,b);
export const phase=([a,b])=>Math.atan2(b,a)*180/Math.PI;

function validate(parts,{largeDC=false}={}){
  if(!Array.isArray(parts)||!parts.length||parts.length>(largeDC?102:24))throw new Error('size');
  const ids=new Set();
  const nodes=new Set();
  for(const p of parts){
    if(!p||typeof p.id!=='string'||!/^[a-z][a-z0-9]{0,20}$/.test(p.id)||ids.has(p.id)||
      !Object.hasOwn(bounds,p.type)||![p.a,p.b].every(n=>Number.isInteger(n)&&n>=0&&n<=(largeDC?104:48))||
      p.a===p.b||!Number.isFinite(p.value)||p.value<bounds[p.type][0]||p.value>bounds[p.type][1]||
      (p.ac!==undefined&&(!Number.isFinite(p.ac)||p.ac<0||p.ac>bounds[p.type][1]))||
      (p.angle!==undefined&&(!Number.isFinite(p.angle)||Math.abs(p.angle)>360)))throw new Error('component');
    ids.add(p.id);nodes.add(p.a);nodes.add(p.b);
  }
  if(!nodes.has(0))throw new Error('ground');
}

function solveMatrix(matrix){
  const size=matrix.length;
  for(let k=0;k<size;k++){
    let pivot=k;
    for(let i=k+1;i<size;i++)if(magnitude(matrix[i][k])>magnitude(matrix[pivot][k]))pivot=i;
    if(magnitude(matrix[pivot][k])<1e-14)throw new Error('singular');
    [matrix[k],matrix[pivot]]=[matrix[pivot],matrix[k]];
    const base=matrix[k][k];
    for(let j=k;j<=size;j++)matrix[k][j]=div(matrix[k][j],base);
    for(let i=0;i<size;i++){
      if(i===k)continue;
      const factor=matrix[i][k];
      if(!factor[0]&&!factor[1])continue;
      for(let j=k;j<=size;j++)matrix[i][j]=minus(matrix[i][j],mul(factor,matrix[k][j]));
    }
  }
  const values=matrix.map(row=>row[size]);
  if(values.some(pair=>pair.some(x=>!Number.isFinite(x))))throw new Error('nonfinite');
  return values;
}

function prepare(parts,mode,frequency,step){
  const nodes=[...new Set(parts.flatMap(({a,b})=>[a,b]))].filter(n=>n!==0);
  const indices=new Map(nodes.map((node,index)=>[node,index]));
  const branches=parts.filter(p=>p.type==='V'||p.type==='L'&&mode==='dc');
  const dimension=nodes.length+branches.length;
  const matrix=Array.from({length:dimension},()=>Array.from({length:dimension+1},zero));
  const add=(r,c,value)=>{if(r!==undefined&&c!==undefined)matrix[r][c]=plus(matrix[r][c],value);};
  const omega=2*Math.PI*frequency;
  const terms=parts.map((p)=>{
    const a=indices.get(p.a),b=indices.get(p.b);
    const index=branches.indexOf(p);
    const branch=index<0?undefined:nodes.length+index;
    let g=zero();
    if(p.type==='R')g=[1/p.value,0];
    else if(p.type==='C'&&mode==='ac')g=[0,omega*p.value];
    else if(p.type==='L'&&mode==='ac')g=[0,-1/(omega*p.value)];
    else if(p.type==='C'&&mode==='transient')g=[p.value/step,0];
    else if(p.type==='L'&&mode==='transient')g=[step/p.value,0];
    if(branch!==undefined){
      add(a,branch,[1,0]);add(b,branch,[-1,0]);add(branch,a,[1,0]);add(branch,b,[-1,0]);
    }else if(g[0]||g[1]){
      add(a,a,g);add(b,b,g);add(a,b,neg(g));add(b,a,neg(g));
    }
    return {p,a,b,branch,g};
  });
  const source=(p,t)=>{
    const radians=(p.angle??0)*Math.PI/180;
    const ac=p.ac??0;
    if(mode==='ac')return [ac*Math.cos(radians),ac*Math.sin(radians)];
    return [p.value+(mode==='transient'?ac*Math.cos(omega*t+radians):0),0];
  };
  const previous=new Map();
  return t=>{
    const next=matrix.map(row=>row.slice());
    const inject=(row,value)=>{if(row!==undefined)next[row][dimension]=plus(next[row][dimension],value);};
    const offsets=terms.map(({p,a,b,branch,g})=>{
      let current=zero();
      if(p.type==='V')inject(branch,source(p,t));
      else if(p.type==='I')current=source(p,t);
      else if(mode==='transient'&&p.type==='C')current=neg(mul(g,previous.get(p.id)?.voltage??zero()));
      else if(mode==='transient'&&p.type==='L')current=previous.get(p.id)?.current??zero();
      inject(a,neg(current));inject(b,current);
      return current;
    });
    const v=solveMatrix(next);
    const volts=new Map([[0,zero()],...nodes.map((node,i)=>[node,v[i]])]);
    const readings=terms.map(({p,branch,g},i)=>{
      const voltage=minus(volts.get(p.a),volts.get(p.b));
      const current=branch===undefined?plus(mul(g,voltage),offsets[i]):v[branch];
      const measurement={id:p.id,voltage,current};
      previous.set(p.id,measurement);
      return measurement;
    });
    if(readings.some(({voltage,current})=>[...voltage,...current].some(x=>!Number.isFinite(x))))throw new Error('nonfinite');
    return {volts,readings};
  };
}

export function measureNetwork(parts,{mode='dc',frequency=50,benchDC=false}={}){
  const largeDC=benchDC===true&&mode==='dc'&&Array.isArray(parts)&&parts.every(p=>['R','V','I'].includes(p?.type));
  validate(parts,{largeDC});
  if(!['dc','ac'].includes(mode)||!Number.isFinite(frequency)||frequency<.001||frequency>1e6)throw new Error('frequency');
  return prepare(parts,mode,frequency,0)(0);
}

export function traceNetwork(parts,{frequency=50,duration=.05,steps=250,positive=1,negative=0}={}){
  validate(parts);
  if(![positive,negative].every(n=>Number.isInteger(n)&&n>=0&&n<=48)||
     !Number.isFinite(duration)||duration<1e-6||duration>120||!Number.isInteger(steps)||steps<10||steps>800||
     !Number.isFinite(frequency)||frequency<.001||frequency>1e6)throw new Error('time bounds');
  const dt=duration/steps;
  if(parts.some(p=>p.ac>0)&&dt*frequency>1/20)throw new Error('sample rate');
  const solve=prepare(parts,'transient',frequency,dt);
  return Array.from({length:steps},(_,i)=>{
    const x=(i+1)*dt;
    const {volts}=solve(x);
    if(!volts.has(positive)||!volts.has(negative))throw new Error('probe');
    return {x,y:volts.get(positive)[0]-volts.get(negative)[0]};
  });
}

export function sweepNetwork(parts,{start=10,stop=100000,points=60,positive=1,negative=0}={}){
  validate(parts);
  if(![start,stop].every(f=>Number.isFinite(f)&&f>=.001&&f<=1e6)||start>=stop||
    !Number.isInteger(points)||points<2||points>120)throw new Error('sweep bounds');
  return Array.from({length:points},(_,i)=>{
    const x=Math.log10(start)+(Math.log10(stop)-Math.log10(start))*i/(points-1);
    const {volts}=prepare(parts,'ac',10**x,0)(0);
    if(!volts.has(positive)||!volts.has(negative))throw new Error('probe');
    const voltage=minus(volts.get(positive),volts.get(negative));
    return {x,y:Math.max(-300,20*Math.log10(magnitude(voltage))),phase:phase(voltage)};
  });
}

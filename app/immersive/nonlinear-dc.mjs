// Quasistatic teaching model. Positive current flows from the anode to cathode.
const curves={D:[.7,10],Z:[.7,15],LED:[1.9,20],SD:[.3,8],PD:[.65,20]};
export const isDiode=type=>Object.hasOwn(curves,type);
export const isTransistor=type=>type==='NM'||type==='NB';
export const isSemiconductor=type=>isDiode(type)||isTransistor(type);
function junction(part,voltage){
  const [knee,slope]=curves[part.type];
  const forward=part.type==='SD'?part.value:knee;
  const drop=part.type==='Z'&&voltage<-part.value?voltage+part.value:Math.max(0,voltage-forward);
  return {conduction:drop/slope,current:drop/slope-(part.type==='PD'?part.value/1000:0),conductance:drop===0?0:1/slope};
}

function bjtJunction(drop){
  // A continuously differentiable 5 mV knee on each side of 0.7 V
  // keeps the Newton derivative meaningful at a change of operating region.
  const width=.005,d=drop-.7;
  if(d<=-width)return [0,0];
  if(d>=width)return [d/20,1/20];
  const x=d+width;
  return [x*x/(80*width),x/(40*width)];
}
function transistor(part,output,drive){
  if(part.type==='NM'){
    const overdrive=Math.max(0,drive-part.value);
    const v=Math.min(Math.max(output,0),overdrive);
    const diode=Math.min(0,output+.65)/12;
    const current=.008*(overdrive*v-v*v/2)+diode;
    return {out:current,input:0,gOut:.008*(v<overdrive&&output>=0?overdrive-v:0)+(diode<0?1/12:0),
      gDrive:.008*v,gInOut:0,gInDrive:0};
  }
  // Piecewise-linear Ebers–Moll with collector-to-base feedback in saturation.
  const gain=part.value/(1+part.value);
  const [forward,gf]=bjtJunction(drive),[reverse,gr]=bjtJunction(drive-output);
  return {out:gain*forward-reverse,input:(1-gain)*forward+.5*reverse,
    gOut:gr,gDrive:gain*gf-gr,gInOut:-.5*gr,gInDrive:(1-gain)*gf+.5*gr};
}
// Real linear solve with partial pivoting. Only the at-most 19 passive branches
// of the nonlinear bench use this path. The dense DC and AC paths retain MNA.
function linearStep(matrix,rhs){
  const size=rhs.length;
  for(let i=0;i<size;i++){
    let pivot=i;
    for(let j=i+1;j<size;j++)if(Math.abs(matrix[j][i])>Math.abs(matrix[pivot][i]))pivot=j;
    if(Math.abs(matrix[pivot][i])<1e-14)throw Error('singular');
    [matrix[i],matrix[pivot]]=[matrix[pivot],matrix[i]];
    [rhs[i],rhs[pivot]]=[rhs[pivot],rhs[i]];
    for(let j=i+1;j<size;j++){
      const scale=matrix[j][i]/matrix[i][i];
      for(let k=i+1;k<size;k++)matrix[j][k]-=scale*matrix[i][k];
      rhs[j]-=scale*rhs[i];
    }
  }
  const step=Array(size).fill(0);
  for(let i=size-1;i>=0;i--){
    let value=rhs[i];
    for(let j=i+1;j<size;j++)value-=matrix[i][j]*step[j];
    step[i]=value/matrix[i][i];
  }
  return step;
}

export function solveNonlinearDC(parts,positive,negative,supply){
  const nodes=[...new Set(parts.flatMap(p=>p.c===undefined?[p.a,p.b]:[p.a,p.b,p.c]))].filter(n=>n!==positive&&n!==negative);
  const index=new Map(nodes.map((node,i)=>[node,i]));
  const device=parts.find(p=>isTransistor(p.type));
  function evaluate(values,source,withJacobian=false){
    const residual=nodes.map(()=>0),jacobian=withJacobian?nodes.map(()=>new Float64Array(nodes.length)):null;
    const potential=node=>node===positive?source:node===negative?0:values[index.get(node)];
    let load=0;
    function stamp(a,b,current,...gradient){
      if(a===positive)load+=current;
      if(b===positive)load-=current;
      const i=index.get(a),j=index.get(b);
      if(i!==undefined)residual[i]+=current;
      if(j!==undefined)residual[j]-=current;
      if(!jacobian)return;
      for(const [node,g] of gradient){
        const k=index.get(node);
        if(k===undefined)continue;
        if(i!==undefined)jacobian[i][k]+=g;
        if(j!==undefined)jacobian[j][k]-=g;
      }
    }
    const readings=parts.map(part=>{
      const {a,b,c,type}=part,voltage=potential(a)-potential(b);
      if(isTransistor(type)){
        const r=transistor(part,voltage,potential(c)-potential(b));
        stamp(a,b,r.out,[a,r.gOut],[c,r.gDrive],[b,-(r.gOut+r.gDrive)]);
        stamp(c,b,r.input,[a,r.gInOut],[c,r.gInDrive],[b,-(r.gInOut+r.gInDrive)]);
        return {part,current:r.out,conduction:0};
      }
      const {current,conductance,conduction}=isDiode(type)?junction(part,voltage):
        {current:voltage/part.value,conductance:1/part.value,conduction:Infinity};
      // The derivative floor regularizes cut-off junctions. The residual,
      // output current and floating-node test use the exact piecewise law.
      const g=Math.max(conductance,1e-7);
      stamp(a,b,current,[a,g],[b,-g]);
      return {part,current,conduction};
    });
    if(jacobian&&device){
      for(let i=0;i<nodes.length;i++)jacobian[i][i]+=1e-8;
    }
    return {residual,jacobian,readings,load};
  }
  function iterate(values,source){
    for(let i=0;i<48;i++){
      const {residual,jacobian,readings,load}=evaluate(values,source,true);
      if(residual.every(r=>Math.abs(r)<1e-12))return {values,load,readings};
      const step=linearStep(jacobian,residual.map(r=>-r));
      if(!step.every(Number.isFinite))return null;
      const along=alpha=>values.map((v,k)=>v+alpha*step[k]);
      let scale=1;
      if(device){
        const norm=r=>r.reduce((sum,v)=>sum+v*v,0);
        const target=norm(residual);
        while(scale>=1/32768&&norm(evaluate(along(scale),source).residual)>=target)scale/=2;
        if(scale<1/32768)return null;
      }else{
        // Monotone slope of the passive circuit energy along the Newton step.
        const derivative=alpha=>evaluate(along(alpha),source).residual.reduce((sum,r,k)=>sum+r*step[k],0);
        if(derivative(1)>0){
          let low=0,high=1;
          for(let j=0;j<52;j++){
            const mid=(low+high)/2;
            if(derivative(mid)>0)high=mid;else low=mid;
          }
          scale=(low+high)/2;
        }
      }
      values=along(scale);
    }
    return null;
  }
  const zero=nodes.map(()=>0);
  // Warm-start the common saturated NPN state, then fall back to a bounded
  // supply ramp through the same physical equations and residual criterion.
  const seed=device?.type==='NB'?nodes.map(n=>n===device.a ? .13 : n===device.c ? .95 : 0):zero;
  let result=iterate(seed,supply);
  if(!result&&device){
    result={values:zero};
    for(let i=1;i<=24&&result;i++)result=iterate(result.values,supply*i/24);
  }
  if(!result)throw Error('convergence');
  const {values,load,readings}=result;
  const volts=new Map([[positive,supply],[negative,0],...nodes.map((n,k)=>[n,values[k]])]);
  return {volts,load,readings};
}

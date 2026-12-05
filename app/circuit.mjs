export const exampleCircuit = () => [
  {id:'v1',type:'V',a:1,b:0,value:12},
  {id:'r1',type:'R',a:1,b:2,value:100},
  {id:'r2',type:'R',a:2,b:0,value:200}
];

export function solveCircuit(elements) {
  if (!Array.isArray(elements) || !elements.length || elements.length > 20) throw new Error('Circuit size');
  const ids=new Set();
  const nodes=new Set();
  const sources=[];
  for (const part of elements) {
    if (!part || !/^[a-z][a-z0-9]{0,20}$/.test(part.id) || ids.has(part.id) ||
        !['R','V'].includes(part.type) || ![part.a,part.b].every(n=>Number.isInteger(n)&&n>=0&&n<=19) ||
        part.a===part.b || !Number.isFinite(part.value) || (part.type==='R' && (part.value<.01 || part.value>1e7)) ||
        (part.type==='V' && Math.abs(part.value)>1000)) throw new Error('Invalid component');
    ids.add(part.id);
    nodes.add(part.a);
    nodes.add(part.b);
    if (part.type==='V') sources.push(part);
  }
  if (!nodes.delete(0)) throw new Error('Ground required');
  const position=new Map([...nodes].map((node,index)=>[node,index]));
  const size=nodes.size+sources.length;
  const matrix=Array.from({length:size},()=>Array(size+1).fill(0));
  const stamp=(row,col,value)=>{if (row!==undefined&&col!==undefined) matrix[row][col]+=value;};
  for (const part of elements) {
    const pos=position.get(part.a), neg=position.get(part.b);
    if (part.type==='R') {
      const conductance=1/part.value;
      stamp(pos,pos,conductance);stamp(neg,neg,conductance);
      stamp(pos,neg,-conductance);stamp(neg,pos,-conductance);
    } else {
      const col=nodes.size+sources.indexOf(part);
      stamp(pos,col,1);stamp(col,pos,1);
      stamp(neg,col,-1);stamp(col,neg,-1);
      matrix[col][size]=part.value;
    }
  }
  for (let col=0;col<size;col++) {
    let pivot=col;
    for (let row=col+1;row<size;row++) if (Math.abs(matrix[row][col])>Math.abs(matrix[pivot][col])) pivot=row;
    if (Math.abs(matrix[pivot][col])<1e-12) throw new Error('Floating or conflicting nodes');
    [matrix[col],matrix[pivot]]=[matrix[pivot],matrix[col]];
    const divisor=matrix[col][col];
    for (let j=col;j<=size;j++) matrix[col][j]/=divisor;
    for (let row=0;row<size;row++) {
      if (row===col) continue;
      const factor=matrix[row][col];
      for(let j=col;j<=size;j++) matrix[row][j]-=factor*matrix[col][j];
    }
  }
  const voltages=Object.fromEntries([[0,0],...[...position].map(([node,index])=>[node,matrix[index][size]])]);
  const readings=elements.map(part=>{
    const voltage=voltages[part.a]-voltages[part.b];
    const current=part.type==='V'?matrix[nodes.size+sources.indexOf(part)][size]:voltage/part.value;
    return {id:part.id,voltage,current,power:voltage*current};
  });
  if (readings.some(row=>![row.voltage,row.current,row.power].every(Number.isFinite))) throw new Error('Nonfinite result');
  return {voltages,readings};
}

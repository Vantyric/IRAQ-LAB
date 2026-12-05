export function trainLinear(steps=80, rate=.08, spread=0) {
  if (!Number.isInteger(steps)||steps<1||steps>500||!Number.isFinite(rate)||rate<=0||rate>.8||
      !Number.isFinite(spread)||spread<0||spread>2) throw new Error('Training parameters outside domain');
  const data=Array.from({length:21},(_,i)=>{
    const x=(i-10)/10;
    return {x,y:2*x+1+spread*Math.sin(12*i)};
  });
  const test=data.filter((_,i)=>i%4===0);
  const training=data.filter((_,i)=>i%4!==0);
  const mse=(batch,w,b)=>batch.reduce((sum,row)=>sum+(w*row.x+b-row.y)**2,0)/batch.length;
  let w=0,b=0;
  const loss=[{x:0,y:mse(training,w,b)}];
  for (let j=1;j<=steps;j++) {
    let dw=0,db=0;
    for(const row of training) {
      const error=w*row.x+b-row.y;
      dw+=2*error*row.x;db+=2*error;
    }
    w-=rate*dw/training.length;
    b-=rate*db/training.length;
    loss.push({x:j,y:mse(training,w,b)});
  }
  return {data,loss,w,b,testLoss:mse(test,w,b), trainingCount:training.length,testCount:test.length};
}
export function describeTrend(points) {
  const ys=points.filter(point=>point.y!==null).map(point=>point.y);
  if(ys.length<2) return 'missing';
  const tolerance=Math.max(1,...ys.map(Math.abs))*1e-9;
  const deltas=ys.slice(1).map((y,i)=>y-ys[i]);
  if (deltas.every(d=>Math.abs(d)<=tolerance)) return 'constant';
  if (deltas.every(d=>d>=-tolerance)) return 'increasing';
  if (deltas.every(d=>d<=tolerance)) return 'decreasing';
  return 'mixed';
}

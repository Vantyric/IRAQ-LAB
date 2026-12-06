const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const bounds={left:-12.4,right:12.4,back:-7.35,front:9};
const obstacles={
  bench:{left:-8.55,right:8.55,back:-4.35,front:4.58},
  wet:{left:-9.68,right:-1.12,back:-6.90,front:-4.62},
  powerWall:{left:-8.56,right:8.56,back:-4.66,front:-3.9}
};
export function walkRoom(position,dx,dz,science){
  const [x,y,z]=position;
  const blocks=[obstacles.bench,science?obstacles.wet:obstacles.powerWall];
  const blocked=(px,pz)=>blocks.some(b=>px>b.left&&px<b.right&&pz>b.back&&pz<b.front);
  const nextX=clamp(x+dx,bounds.left,bounds.right);
  const safeX=blocked(nextX,z)?x:nextX;
  const nextZ=clamp(z+dz,bounds.back,bounds.front);
  return [safeX,y,blocked(safeX,nextZ)?z:nextZ];
}

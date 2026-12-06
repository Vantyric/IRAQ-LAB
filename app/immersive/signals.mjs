// Bounded steady-state Fourier source for the linear breadboard model.
export const frequencies=[10,20,50,100,200,500,1000,2000,5000,10000,20000];
export const waveforms=['sine','square','triangle'];
export const defaultSignal={enabled:false,frequency:50,waveform:'sine',peak:1,offset:0,duty:.5,output:'main'};
export function signalSettings(raw){
  const {enabled,frequency,waveform,peak,offset,duty,output}={...defaultSignal,...raw};
  if(typeof enabled!=='boolean'||!Number.isInteger(frequency)||frequency<10||frequency>20000||
     !waveforms.includes(waveform)||!Number.isFinite(peak)||peak<.1||peak>5||
     !Number.isFinite(offset)||Math.abs(offset)>5||!Number.isFinite(duty)||duty<.1||duty>.9||
     !['main','aux'].includes(output))throw Error('signal settings');
  return {enabled,frequency,waveform,peak,offset,duty,output};
}
export function harmonics(settings){
  const {peak,offset,duty,waveform}=settings;
  const square=waveform==='square';
  const dc=offset+(square?peak*(2*duty-1):0);
  if(waveform==='sine')return {dc,terms:[{n:1,ac:peak,angle:0}]};
  const terms=[];
  for(let n=1;n<=25;n++){
    let re=0,im=0;
    if(square){
      re=2*peak*Math.sin(2*Math.PI*n*duty)/(Math.PI*n);
      im=-2*peak*(1-Math.cos(2*Math.PI*n*duty))/(Math.PI*n);
    }else if(n%2===1){
      im=-(n%4===1?1:-1)*8*peak/(Math.PI**2*n*n);
    }
    const ac=Math.hypot(re,im);
    if(ac>1e-12)terms.push({n,ac,angle:Math.atan2(im,re)*180/Math.PI});
  }
  return {dc,terms};
}
export function traceMetrics(points){
  if(!points?.length)return null;
  const values=points.map(p=>p.y);
  const minimum=Math.min(...values),maximum=Math.max(...values);
  const centre=(minimum+maximum)/2;
  const rising=[];
  for(let i=1;i<points.length;i++){
    const before=points[i-1],after=points[i];
    if(before.y<centre&&after.y>=centre&&maximum-minimum>1e-5)
      rising.push(before.x+(after.x-before.x)*(centre-before.y)/(after.y-before.y));
  }
  const frequency=rising.length>1?(rising.length-1)/(rising.at(-1)-rising[0]):null;
  return {minimum,maximum,frequency,peakToPeak:maximum-minimum,rms:Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length)};
}

export function scopeRows(primary,secondary){
  const times=new Map();
  for(const [channel,index] of [[primary,1],[secondary,2]]){
    for(const point of channel?.points??[]){
      if(!times.has(point.x))times.set(point.x,[point.x,'','']);
      times.get(point.x)[index]=point.y;
    }
  }
  return [...times.values()].sort((a,b)=>a[0]-b[0]);
}

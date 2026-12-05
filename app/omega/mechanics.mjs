export function oscillator(t,{mass=.5,spring=12,damping=.28,length=.18}={}){
  const alpha=damping/(2*mass),omega0=Math.sqrt(spring/mass),difference=omega0**2-alpha**2;
  let x,v;
  if(Math.abs(difference)<=1e-10*omega0**2){
    const scale=length*Math.exp(-alpha*t);
    x=scale*(1+alpha*t);v=-scale*alpha**2*t;
  }else if(difference>0){
    const omega=Math.sqrt(difference),scale=length*Math.exp(-alpha*t);
    x=scale*(Math.cos(omega*t)+alpha/omega*Math.sin(omega*t));
    v=-scale*omega0**2/omega*Math.sin(omega*t);
  }else{
    const disc=Math.sqrt(-difference),r1=-(omega0**2)/(alpha+disc),r2=-alpha-disc;
    const a=-length*r2/(r1-r2),b=length*r1/(r1-r2);
    x=a*Math.exp(r1*t)+b*Math.exp(r2*t);
    v=a*r1*Math.exp(r1*t)+b*r2*Math.exp(r2*t);
  }
  return {x,v,energy:(mass*v*v+spring*x*x)/2};
}

export function pendulum(t,{length=1,angle=10}={}){
  const angular=Math.sqrt(9.80665/length),a=angle*Math.PI/180;
  const position=a*Math.cos(angular*t);
  return {angle:position,x:length*Math.sin(position),y:-length*Math.cos(position),period:2*Math.PI/angular};
}

export function projectile(t,{speed=20,angle=45}={}){
  const a=angle*Math.PI/180,vy=speed*Math.sin(a),flight=2*vy/9.80665;
  const sample=Math.min(Math.max(t,0),flight);
  return {x:speed*Math.cos(a)*sample,y:Math.max(0,vy*sample-9.80665*sample**2/2),flight};
}

export function orbitState(t,{axis=1,ecc=.35,inclination=35}={}){
  const period=axis**1.5,mean=(2*Math.PI*t/period)%(2*Math.PI);
  let anomaly=mean;
  for(let i=0;i<14;i++)anomaly-=(anomaly-ecc*Math.sin(anomaly)-mean)/(1-ecc*Math.cos(anomaly));
  const x=axis*(Math.cos(anomaly)-ecc);
  const elevated=axis*Math.sqrt(1-ecc*ecc)*Math.sin(anomaly);
  const angle=inclination*Math.PI/180;
  const radius=axis*(1-ecc*Math.cos(anomaly));
  return {x,y:elevated*Math.cos(angle),z:elevated*Math.sin(angle),radius,period,
    speed:2*Math.PI*Math.sqrt(2/radius-1/axis)};
}

export function lensState({object=24,focal=10,screen=18}={}){
  if(object<=focal)throw new Error('real image only');
  const image=focal*object/(object-focal);
  return {image,magnification:-image/object,screen,blur:Math.abs(screen-image)};
}

export function project3d([x,y,z],{yaw=.7,pitch=.5,scale=1,centerX=400,centerY=170}={}){
  const side=x*Math.cos(yaw)-y*Math.sin(yaw);
  const forward=x*Math.sin(yaw)+y*Math.cos(yaw);
  const ahead=forward*Math.cos(pitch)-z*Math.sin(pitch);
  const up=forward*Math.sin(pitch)+z*Math.cos(pitch);
  const distance=5-ahead;
  return [centerX+side*scale*560/distance,centerY-up*scale*560/distance,distance];
}

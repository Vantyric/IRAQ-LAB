import {el,svg,lang} from './ui.mjs';
import {format} from './engine.mjs';

export function plot(points,{xLabel='',yLabel='',selected=null,caption=''}={}) {
  const safe=points.filter(point=>Number.isFinite(point.y));
  if(!safe.length) return el('p',{class:'empty'},lang('لا توجد نقاط صالحة للرسم.','No valid points to plot.'));
  const left=70,right=575,top=27,bottom=209;
  const xMin=points[0].x,xMax=points.at(-1).x;
  const [min,max]=[Math.min(...safe.map(p=>p.y)),Math.max(...safe.map(p=>p.y))];
  const padding=min===max?(Math.abs(min)*.15||1):(max-min)*.10;
  const yMin=min-padding,yMax=max+padding;
  const x=v=>left+(right-left)*(v-xMin)/((xMax-xMin)||1);
  const y=v=>bottom-(bottom-top)*(v-yMin)/(yMax-yMin);
  const chart=svg('svg',{viewBox:'0 0 600 254',role:'img','aria-label':caption||lang('الرسم البياني للقراءات','Plot of readings'),direction:'ltr'});
  for(let i=0;i<=4;i++) {
    const yy=top+(bottom-top)*i/4;
    const xx=left+(right-left)*i/4;
    chart.append(svg('line',{x1:left,x2:right,y1:yy,y2:yy,class:'chart-grid'}));
    chart.append(svg('line',{x1:xx,x2:xx,y1:top,y2:bottom,class:'chart-grid'}));
    const yAxis=svg('text',{x:left-8,y:yy+4,'text-anchor':'end',class:'chart-axis'});
    yAxis.textContent=format(yMax-(yMax-yMin)*i/4,'en');
    const xAxis=svg('text',{x:xx,y:bottom+18,'text-anchor':'middle',class:'chart-axis'});
    xAxis.textContent=format(xMin+(xMax-xMin)*i/4,'en');
    chart.append(yAxis,xAxis);
  }
  let connector='M';
  const path=points.map(point=>{
    if(!Number.isFinite(point.y)){connector='M';return '';}
    const next=connector+x(point.x).toFixed(2)+' '+y(point.y).toFixed(2);
    connector='L';
    return next;
  }).join(' ');
  chart.append(svg('path',{d:path,class:'chart-curve'}));
  if(selected&&Number.isFinite(selected.y)) chart.append(svg('circle',{cx:x(selected.x),cy:y(selected.y),r:5,class:'chart-point'}));
  for(const [text,xPos,yPos] of [[xLabel,322,249],[yLabel,76,15]]) {
    const axis=svg('text',{x:xPos,y:yPos,'text-anchor':'middle',class:'chart-axis'});
    axis.textContent=text;
    chart.append(axis);
  }
  return el('div',{class:'chart-frame'},chart);
}


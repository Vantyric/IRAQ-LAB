import {deflateSync,crc32} from 'node:zlib';

function chunk(type,bytes) {
  const name=Buffer.from(type);
  const header=Buffer.alloc(4);
  header.writeUInt32BE(bytes.length);
  const footer=Buffer.alloc(4);
  footer.writeUInt32BE(crc32(Buffer.concat([name,bytes])));
  return Buffer.concat([header,name,bytes,footer]);
}
export function icon(size){
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  const pixels=Buffer.alloc((size*3+1)*size);
  const rings=[Math.PI/5,-Math.PI/5,Math.PI/2];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=(i+.5)/size-.5,y=(j+.5)/size-.5;
    let opacity=0,point=Math.hypot(x,y)<.055;
    for(const angle of rings){
      const u=x*Math.cos(angle)-y*Math.sin(angle);
      const v=x*Math.sin(angle)+y*Math.cos(angle);
      const delta=Math.abs(Math.hypot(u/.29,v/.122)-1);
      opacity=Math.max(opacity,Math.max(0,Math.min(1,(.051-delta)*size/8)));
    }
    point=point||Math.hypot(x-.219,y+.155)<.027;
    const background=Math.max(0,1-Math.hypot(x,y)*2.2);
    const base=[8+4*background,31+13*background,35+13*background];
    const front=point?[241,205,130]:[115,232,203];
    const alpha=point?1:opacity*.91;
    const offset=j*(size*3+1)+1+i*3;
    for(let k=0;k<3;k++)pixels[offset+k]=Math.round(base[k]*(1-alpha)+front[k]*alpha);
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}

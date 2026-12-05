// A single interleaved geometry buffer batches opaque and blended lab surfaces.
const vertex = `#version 300 es
in vec3 position, normal;
in vec4 tint;
uniform vec3 eye, rightAxis, upAxis, forwardAxis;
uniform vec2 frame;
out vec3 n, p;
out vec4 pigment;
void main(){
  vec3 delta=position-eye;
  float z=dot(delta,forwardAxis);
  gl_Position=vec4(1.96*dot(delta,rightAxis),1.96*frame.x/frame.y*dot(delta,upAxis)+.02*z,1.01*z-.8,z);
  n=normal; p=position; pigment=tint;
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n,p;
in vec4 pigment;
uniform vec3 eye, lamp;
out vec4 pixel;
void main(){
  vec3 N=normalize(n), L=normalize(lamp), V=normalize(eye-p);
  if(dot(N,V)<0.) N=-N;
  float diffuse=max(dot(N,L),0.), spec=pow(max(dot(N,normalize(V+L)),0.),32.);
  vec3 base=pow(pigment.rgb,vec3(2.2));
  vec3 lit=base*(.50+.24*N.y+.78*diffuse)+vec3(.96,.98,1.)*spec*.21;
  pixel=vec4(pow(lit,vec3(1./2.2)),pigment.a);
}`;
const renderers=new WeakMap();
function compile(gl,type,source){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  return shader;
}
function initialize(){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]])gl.attachShader(program,compile(gl,type,source));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(const [name,size,offset] of [['position',3,0],['normal',3,12],['tint',4,24]]){
    const index=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,40,offset);
  }
  const uniform=Object.fromEntries(['eye','rightAxis','upAxis','forwardAxis','frame','lamp'].map(k=>[k,gl.getUniformLocation(program,k)]));
  return {canvas,gl,uniform};
}
export function renderGPU(target,ctx,faces,view,lamp=[-.55,.93,.48]){
  if(!renderers.has(target))renderers.set(target,initialize());
  const gpu=renderers.get(target);
  if(!gpu||gpu.gl.isContextLost())return false;
  const {canvas,gl,uniform}=gpu;
  if(canvas.width!==target.width||canvas.height!==target.height){canvas.width=target.width;canvas.height=target.height;}
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(.70,.79,.81,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  for(const [key,value] of Object.entries(view.axes))gl.uniform3fv(uniform[key],value);
  gl.uniform3fv(uniform.lamp,lamp);
  gl.uniform2f(uniform.frame,canvas.width,canvas.height);
  const glass=[],solid=[];
  for(const f of faces)(f.alpha<1?glass:solid).push(f);
  glass.sort((a,b)=>view.project(b.vertices[0])[2]-view.project(a.vertices[0])[2]);
  for(const batch of [solid,glass]){
    const vertices=[];
    for(const {vertices:v,color,alpha} of batch){
      const a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i]);
      const normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const tint=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
      for(let i=1;i<v.length-1;i++)for(const p of [v[0],v[i],v[i+1]])vertices.push(...p,...normal,...tint,alpha);
    }
    if(batch===glass){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/10);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  ctx.drawImage(canvas,0,0);
  return true;
}

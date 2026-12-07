import {batchFixedMeshes} from './static-meshes.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mountDisplay,updateDisplay} from './displays.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const instances=new Map();
function release(root){
 root.traverse(o=>{
  o.geometry?.dispose();
  if(o.isInstancedMesh)o.dispose();
  for(const m of [o.material].flat().filter(Boolean)){m.map?.dispose();m.dispose();}
 });
}
function sockets(faces){
 const vertices=[],colors=[];
 const rim=[[-.053,.012,.053],[.053,.012,.053],[.053,.012,-.053],[-.053,.012,-.053]];
 const well=rim.map(([x,y,z])=>[x*.64,-.011,z*.64]);
 function triangle(a,b,c,tone){
  vertices.push(...a,...b,...c);
  for(let n=0;n<3;n++)colors.push(tone,tone,tone);
 }
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  triangle(rim[i],rim[j],well[i],.62);
  triangle(well[i],rim[j],well[j],.62);
 }
 triangle(well[0],well[1],well[2],.08);triangle(well[2],well[3],well[0],.08);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide});
 const mesh=new T.InstancedMesh(geometry,material,faces.length);
 faces.forEach((face,i)=>{
  const center=new T.Vector3();
  face.vertices.forEach(p=>center.add(new T.Vector3().fromArray(p)));center.divideScalar(4);
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(center.x,center.y,center.z));
  mesh.setColorAt(i,new T.Color(face.color==='#34434a'?'#8c989c':face.color));
 });
 mesh.receiveShadow=true;return mesh;
}
function equalVertices(a,b){
 return a.length===b.length&&a.every((value,index)=>value===b[index]);
}
function geometryFor(vertices){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.computeVertexNormals();
 return geometry;
}
function removeUnused(scene,cache,active){
 let changed=false;
 for(const [key,entry] of cache){
  if(active.has(key))continue;
  release(entry.mesh);scene.remove(entry.mesh);cache.delete(key);changed=true;
 }
 return changed;
}
function updateBenchGeometry(scene,cache,out,tier){
 if(out.faces===cache.faces&&tier===cache.tier)return false;
 const changedTier=cache.tier!==tier;
 cache.faces=out.faces;cache.tier=tier;
 let changed=false;
 const holes=[],groups=new Map();
 for(const face of out.faces){
  if(face.socket){holes.push(face);continue;}
  if(face.wire)continue;
  const key=face.color+'/'+face.alpha;
  if(!groups.has(key))groups.set(key,[]);
  const vertices=groups.get(key),[first,...edge]=face.vertices;
  for(let i=1;i<edge.length;i++)vertices.push(...first,...edge[i-1],...edge[i]);
 }
 if(holes.length&&!cache.sockets){
  cache.sockets=sockets(holes);
  scene.add(cache.sockets);changed=true;
 }else if(!holes.length&&cache.sockets){
  release(cache.sockets);scene.remove(cache.sockets);cache.sockets=null;changed=true;
 }else if(holes.length){
  for(const [index,hole] of holes.entries()){
   cache.sockets.setColorAt(index,new T.Color(hole.color==='#34434a'?'#8c989c':hole.color));
  }
  cache.sockets.instanceColor.needsUpdate=true;
 }
 for(const [key,vertices] of groups){
  let entry=cache.materials.get(key);
  if(entry&&equalVertices(vertices,entry.vertices))continue;
  if(!entry){
   const [color,alpha]=key.split('/'),opacity=Number(alpha);
   const material=new T.MeshStandardMaterial({color,roughness:.56,metalness:.08,side:T.DoubleSide,
    transparent:opacity<1,opacity});
   const mesh=new T.Mesh(geometryFor(vertices),material);
   mesh.castShadow=opacity===1;mesh.receiveShadow=true;
   entry={mesh,vertices};scene.add(mesh);cache.materials.set(key,entry);
  }else{
   const mesh=entry.mesh,position=mesh.geometry.getAttribute('position');
   if(position.array.length===vertices.length){
    position.array.set(vertices);position.needsUpdate=true;
    mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
   }else{
    mesh.geometry.dispose();mesh.geometry=geometryFor(vertices);
   }
   entry.vertices=vertices;
  }
  changed=true;
 }
 const cables=new Map();
 for(const wire of out.wires){
  if(!cables.has(wire.color))cables.set(wire.color,[]);
  cables.get(wire.color).push(wire);
 }
 for(const [color,wires] of cables){
  const signature=JSON.stringify(wires);
  const old=cache.cables.get(color);
  if(old?.signature===signature&&!changedTier)continue;
  const tubes=wires.map(({a,b,raised})=>{
   const start=new T.Vector3().fromArray(a),end=new T.Vector3().fromArray(b);
   const c=start.clone().lerp(end,.33),d=start.clone().lerp(end,.67);
   c.y+=raised;d.y+=raised;
   return new T.TubeGeometry(new T.CubicBezierCurve3(start,c,d,end),[10,16,20,24][tier],.035,tier<2?6:8,false);
  });
  const merged=mergeGeometries(tubes);
  for(const tube of tubes)tube.dispose();
  if(old){old.mesh.geometry.dispose();old.mesh.geometry=merged;old.signature=signature;}
  else{
   const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({color,roughness:.38}));
   mesh.castShadow=true;scene.add(mesh);cache.cables.set(color,{mesh,signature});
  }
  changed=true;
 }
 const removedMaterial=removeUnused(scene,cache.materials,groups);
 const removedCable=removeUnused(scene,cache.cables,cables);
 return changed||removedMaterial||removedCable;
}

function create(target){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;
 const scene=new T.Scene();scene.background=new T.Color('#cedcdd');
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room);
 scene.environment=environment.texture;room.dispose();pmrem.dispose();
 scene.add(new T.HemisphereLight(0xe9f9ff,0x69746a,1.35));
 const sun=new T.DirectionalLight(0xfff5dd,3);sun.position.set(-5,9,5);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.1,far:40});
 sun.shadow.bias=-.0005;scene.add(sun);
 const dynamic=new T.Group(),assets=new T.Group();scene.add(dynamic,assets);
 const camera=new T.PerspectiveCamera(),loader=new GLTFLoader();
 const value={renderer,scene,camera,dynamic,assets,loader,environment,sun,models:new Map(),raycaster:new T.Raycaster(),transform:new T.Vector3(),geometry:{faces:null,tier:-1,sockets:null,materials:new Map(),cables:new Map()},failures:[],frames:0};
 renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  value.lost=true;target.dispatchEvent(new Event('assetready'));
 });
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
  // Build a fresh PMREM and texture set in the restored context.
  dispose(target,value);
  target.dispatchEvent(new Event('assetready'));
 });
 instances.set(target,value);return value;
}
function dispose(canvas,r){
 r.disposed=true;instances.delete(canvas);
 release(r.scene);r.sun.shadow.dispose();r.environment.dispose();r.renderer.dispose();r.renderer.forceContextLoss();
}
export function disposeDetached(){
 for(const [canvas,r] of instances)if(!canvas.isConnected)dispose(canvas,r);
}
if(typeof window!=='undefined')window.addEventListener('hashchange',()=>setTimeout(disposeDetached,250));
export function renderThree(canvas,ctx,out,view,lamp,moving=false){
 let r=instances.get(canvas);
 if(!r){try{r=create(canvas);}catch{canvas.dataset.engine="2D fallback";return false;}}
 const {renderer,scene,camera}=r;
 if(r.lost){canvas.dataset.engine='2D fallback';return false;}
 const begin=performance.now();
 if(renderer.domElement.width!==canvas.width||renderer.domElement.height!==canvas.height)renderer.setSize(canvas.width,canvas.height,false);
 camera.fov=T.MathUtils.radToDeg(2*Math.atan(canvas.height/(1.96*canvas.width)));
 camera.aspect=canvas.width/canvas.height;camera.near=.1;camera.far=120;camera.updateProjectionMatrix();
 // Match the existing pointer projection, including its one-percent optical offset.
 camera.projectionMatrix.elements[9]=-.02;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.position.fromArray(view.eye);camera.up.fromArray(view.axes.upAxis);
 camera.lookAt(new T.Vector3().fromArray(view.eye).add(new T.Vector3().fromArray(view.axes.forwardAxis)));
 if(canvas.dataset.quality==='0'){
  renderer.shadowMap.enabled=false;
  r.sun.castShadow=false;
 }else if(!r.sun.castShadow){
  renderer.shadowMap.enabled=true;r.sun.castShadow=true;renderer.shadowMap.needsUpdate=true;
 }
 if(lamp&&lamp.join(',')!==r.lamp){
  r.lamp=lamp.join(',');r.sun.position.set(lamp[0]*9,lamp[1]*9,lamp[2]*9);renderer.shadowMap.needsUpdate=true;
 }
 const tier=Number(canvas.dataset.quality??2);
 // Keep High and Medium continuous on orbit; restore the full target on release.
 renderer.transmissionResolutionScale=(moving?[.34,.42,.52,1]:[.40,.56,.70,1])[tier];
 if(updateBenchGeometry(r.dynamic,r.geometry,out,tier))renderer.shadowMap.needsUpdate=true;
 const keys=new Set();
 for(const item of out.assets??[]){
  const key=item.instance??item.id;keys.add(key);
  let model=r.models.get(key);
  if(!model){
   model={keep:item.keep};r.models.set(key,model);const start=performance.now();
   r.loader.load('./assets/'+(item.location??'models')+'/'+item.id+'.glb',gltf=>{
    if(r.disposed){release(gltf.scene);return;}
    model.root=gltf.scene;model.ms=performance.now()-start;
    model.controls=new Map();model.parts=new Map();model.fingers=[];model.triangles=0;
    model.root.traverse(o=>{
     for(const key of ['spinLid','spinRotor','objectiveAssembly'])if(o.userData[key])model.parts.set(key,o);
     if(o.userData.handJoint)model.fingers.push({mesh:o,rest:o.quaternion.clone()});
     if(o.userData.control)model.controls.set(o.userData.control,{mesh:o,rest:o.quaternion.clone()});
     if(o.isMesh){
      model.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      o.castShadow=!o.material.transmission;o.receiveShadow=true;
      if(o.material.isMeshPhysicalMaterial&&o.material.transmission){
       o.material.thickness=.042;o.material.attenuationDistance=3.2;
       o.material.attenuationColor.set('#d9f4f3');
      }
     }
    });
    batchFixedMeshes(model.root);
    model.display=item.axis?mountDisplay(model.root,item.axis):null;
    renderer.shadowMap.needsUpdate=true;
    r.assets.add(model.root);canvas.dispatchEvent(new Event('assetready'));
   },undefined,error=>{r.failures.push(item.id+': '+error.message);canvas.dispatchEvent(new Event('assetready'));});
  }
  if(model.root){
   if(!model.root.visible){model.root.visible=true;renderer.shadowMap.needsUpdate=true;}
   if(!model.root.position.equals(r.transform.fromArray(item.at)))renderer.shadowMap.needsUpdate=true;
   model.root.position.copy(r.transform);
   const yaw=item.yaw??0,tilt=item.tilt??0;
   if(model.root.rotation.y!==yaw||model.root.rotation.z!==tilt){
    model.root.rotation.set(0,yaw,tilt);
    renderer.shadowMap.needsUpdate=true;
   }
   updateDisplay(model.display,item.display);
   for(const [key,part] of model.parts){
    const angle=item.parts?.[key]??0,axis=key==='spinLid'?'x':'y';
    if(part.rotation[axis]!==angle){part.rotation[axis]=angle;if(key!=='spinRotor')renderer.shadowMap.needsUpdate=true;}
   }
   for(const {mesh,rest} of model.fingers){mesh.quaternion.copy(rest);mesh.rotateX((item.grip??0)*.64);}
   for(const [id,{mesh,rest}] of model.controls){
    mesh.quaternion.copy(rest);
    if(item.dials?.[id]!==undefined)mesh.rotateZ(item.dials[id]);
   }
  }
 }
 for(const [key,model] of r.models)if(model.root&&!keys.has(key)&&model.root.visible){
  if(model.keep)model.root.visible=false;
  else{release(model.root);r.assets.remove(model.root);r.models.delete(key);}
  renderer.shadowMap.needsUpdate=true;
 }
 r.features=out.features;
 renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0);
 canvas.dataset.engine='Three.js r180';
 canvas.dataset.renderInfo=JSON.stringify({frames:++r.frames,cpuMs:performance.now()-begin,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,assetTriangles:[...r.models.values()].filter(m=>m.root).map(m=>m.triangles),loaded:[...r.models.values()].filter(m=>m.root).length,loadMs:[...r.models.values()].map(m=>m.ms).filter(Boolean),errors:r.failures});
 return true;
}

export function pickThree(canvas,x,y,allowed){
 const r=instances.get(canvas);if(!r)return null;
 const raycaster=r.raycaster;
 raycaster.setFromCamera(new T.Vector2(x/canvas.width*2-1,1-y/canvas.height*2),r.camera);
 const active=new Map(r.features.filter(allowed).map(f=>[f.id,f]));
 const meshes=[];
 for(const model of r.models.values())for(const [id,control] of model.controls??[])if(active.has(id))meshes.push(control.mesh);
 const direct=raycaster.intersectObjects(meshes,false)[0];
 if(direct)return active.get(direct.object.userData.control);
 const point=new T.Vector3();
 let selected=null,distance=Infinity;
 for(const f of r.features??[]){
  if(!allowed(f))continue;
  if(raycaster.ray.intersectSphere(new T.Sphere(new T.Vector3().fromArray(f.at),f.radius),point)){
   const d=point.distanceTo(raycaster.ray.origin);
   if(f.kind==='dial')return f;
   if(d<distance){distance=d;selected=f;}
  }
 }
 return selected;
}

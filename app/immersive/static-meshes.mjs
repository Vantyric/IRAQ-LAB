import {Mesh,Matrix4} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The fixed pieces of a device share draw calls. Interactive parts keep
// their authored object transforms, names and geometries for raycasting.
export function batchFixedMeshes(root){
  const candidates=new Map();
  const protectedTree=new Set();
  root.updateMatrixWorld(true);
  root.traverse(object=>{
    const flags=object.userData;
    if(protectedTree.has(object.parent)||flags.control||flags.handJoint||flags.spinLid||flags.spinRotor||flags.objectiveAssembly)
      protectedTree.add(object);
    if(!object.isMesh||protectedTree.has(object)||object.name==='Display')return;
    const {material,geometry}=object;
    if(Array.isArray(material)||material.transparent||material.transmission||material.map||material.normalMap||
       geometry.groups.length>1||material.vertexColors)return;
    const group=candidates.get(material)??[];
    group.push(object);candidates.set(material,group);
  });
  const inverse=new Matrix4().copy(root.matrixWorld).invert();
  const removed=new Set();
  for(const [material,meshes] of candidates){
    if(meshes.length<2)continue;
    const copies=meshes.map(mesh=>{
      const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      for(const key of Object.keys(geometry.attributes))if(key!=='position'&&key!=='normal')geometry.deleteAttribute(key);
      if(!geometry.getAttribute('normal'))geometry.computeVertexNormals();
      return geometry.applyMatrix4(new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
    });
    const merged=mergeGeometries(copies);
    for(const part of copies)part.dispose();
    if(!merged)continue;
    merged.computeBoundingSphere();
    const batch=new Mesh(merged,material);
    batch.name='Fixed assembly';
    batch.castShadow=true;batch.receiveShadow=true;root.add(batch);
    for(const mesh of meshes){removed.add(mesh.geometry);mesh.removeFromParent();}
  }
  root.traverse(object=>{if(object.geometry)removed.delete(object.geometry);});
  for(const geometry of removed)geometry.dispose();
}

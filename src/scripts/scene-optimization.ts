import {InstancedMesh,Light,Matrix4,Mesh,ShaderMaterial,SkinnedMesh,Texture,type BufferGeometry,type Material,type Object3D} from 'three';

/** Freeze only a known-static subtree. Parent transforms still propagate normally. */
export function freezeLocalTransforms(root:Object3D){
 root.traverse(object=>{object.updateMatrix();object.matrixAutoUpdate=false;});
}

/** Batch opaque static replicas, preserving original geometry, materials and transforms.
 * Transparent/transmissive surfaces retain individual depth sorting. Animated and
 * pickable subtrees must stay outside this function's scope. */
export function instanceStaticMeshes(root:Object3D,exclude:(mesh:Mesh)=>boolean=()=>false){
 root.updateWorldMatrix(true,true);
 const inverse=new Matrix4().copy(root.matrixWorld).invert();
 const buckets=new Map<string,{mesh:Mesh;matrix:Matrix4}[]>();
 root.traverseVisible(object=>{
  if(!(object instanceof Mesh)||object instanceof InstancedMesh||object instanceof SkinnedMesh||object.morphTargetInfluences||exclude(object))return;
  const materials=Array.isArray(object.material)?object.material:[object.material];
  if(materials.some(material=>material.transparent||(material as any).transmission>0))return;
  const matrix=new Matrix4().multiplyMatrices(inverse,object.matrixWorld);
  // Three.js instancing does not support mirrored instance transforms.
  if(matrix.determinant()<=0)return;
  const key=[object.geometry.uuid,...materials.map(material=>material.uuid),object.castShadow,object.receiveShadow,object.renderOrder,object.layers.mask].join(':');
  const bucket=buckets.get(key)||[];bucket.push({mesh:object,matrix});buckets.set(key,bucket);
 });
 let saved=0;
 for(const bucket of buckets.values()){
  if(bucket.length<2)continue;
  const source=bucket[0].mesh;
  const batch=new InstancedMesh(source.geometry,source.material,bucket.length);
  batch.name=`Static instances: ${source.name}`;batch.castShadow=source.castShadow;batch.receiveShadow=source.receiveShadow;
  batch.renderOrder=source.renderOrder;batch.layers.mask=source.layers.mask;batch.userData={...source.userData};
  bucket.forEach(({mesh,matrix},i)=>{batch.setMatrixAt(i,matrix);mesh.removeFromParent();});
  batch.instanceMatrix.needsUpdate=true;batch.computeBoundingBox();batch.computeBoundingSphere();
  root.add(batch);saved+=bucket.length-1;
 }
 root.userData.savedDrawCalls=saved;
 return saved;
}

/** Release shared resources once, including instance buffers and shadow targets. */
export function disposeObjectResources(root:Object3D,retired:Material[]=[]){
 const geometries=new Set<BufferGeometry>(),materials=new Set<Material>(retired),textures=new Set<Texture>();
 root.traverse(object=>{
  const drawable=object as Mesh;
  if(drawable.geometry)geometries.add(drawable.geometry);
  if(drawable.material)for(const material of Array.isArray(drawable.material)?drawable.material:[drawable.material])materials.add(material);
  if(object instanceof InstancedMesh)object.dispose();
  if(object instanceof Light){const shadow=(object as Light&{shadow?:{map?:{dispose:()=>void}|null;mapPass?:{dispose:()=>void}|null}}).shadow;shadow?.map?.dispose();shadow?.mapPass?.dispose();}
 });
 for(const material of materials){
  for(const value of Object.values(material))if(value instanceof Texture)textures.add(value);
  if(material instanceof ShaderMaterial)for(const uniform of Object.values(material.uniforms)){
   for(const value of Array.isArray(uniform.value)?uniform.value:[uniform.value])if(value instanceof Texture)textures.add(value);
  }
  material.dispose();
 }
 geometries.forEach(geometry=>geometry.dispose());textures.forEach(texture=>texture.dispose());
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,ShaderMaterial,Texture} from 'three';
import {disposeObjectResources,freezeLocalTransforms,instanceStaticMeshes} from '../src/scripts/scene-optimization.ts';

test('static batching preserves geometry, materials, flags and every world transform',()=>{
 const root=new Group();root.position.set(3,2,-1);root.rotation.y=.4;
 const geometry=new BoxGeometry(1,2,3),material=new MeshStandardMaterial(),original=[];
 for(let i=0;i<6;i++){
  const parent=new Group();parent.position.set(i,-i,i*2);root.add(parent);
  const mesh=new Mesh(geometry,material);mesh.position.set(.1,i*.2,.3);mesh.rotation.set(.2,i*.1,.4);mesh.scale.setScalar(1+i*.1);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);original.push(mesh);
 }
 root.updateWorldMatrix(true,true);const matrices=original.map(mesh=>mesh.matrixWorld.clone());
 assert.equal(instanceStaticMeshes(root),5);
 root.updateWorldMatrix(true,true);const batch=root.children.find(object=>object instanceof InstancedMesh);
 assert.equal(batch.count,6);assert.equal(batch.geometry,geometry);assert.equal(batch.material,material);assert.ok(batch.castShadow&&batch.receiveShadow);
 for(let i=0;i<batch.count;i++){
  const matrix=new Matrix4();batch.getMatrixAt(i,matrix);matrix.premultiply(batch.matrixWorld);
  matrix.elements.forEach((value,j)=>assert.ok(Math.abs(value-matrices[i].elements[j])<1e-5));
 }
 assert.ok(batch.boundingBox&&batch.boundingSphere);
});

test('transparent, transmissive, mirrored, hidden and interactive meshes retain individual rendering',()=>{
 const root=new Group(),geometry=new BoxGeometry(),opaque=new MeshStandardMaterial();
 const transparent=new MeshStandardMaterial({transparent:true}),transmissive=new MeshStandardMaterial();transmissive.transmission=.4;
 const protectedMeshes=[];
 for(const [name,material] of [['transparent',transparent],['transmission',transmissive],['mirrored',opaque],['hidden',opaque],['pickable',opaque]]){
  for(let i=0;i<2;i++){const mesh=new Mesh(geometry,material);mesh.name=name;if(name==='mirrored')mesh.scale.x=-1;if(name==='hidden')mesh.visible=false;root.add(mesh);protectedMeshes.push(mesh);}
 }
 assert.equal(instanceStaticMeshes(root,mesh=>mesh.name==='pickable'),0);
 protectedMeshes.forEach(mesh=>assert.equal(mesh.parent,root));
});

test('frozen local matrices continue following a moving parent',()=>{
 const root=new Group(),child=new Mesh(new BoxGeometry(),new MeshStandardMaterial());child.position.x=2;root.add(child);freezeLocalTransforms(child);
 root.position.x=5;root.updateWorldMatrix(true,true);assert.equal(child.matrixWorld.elements[12],7);assert.equal(child.matrixAutoUpdate,false);
});

test('cleanup releases shared GPU resources and shader textures once',()=>{
 const root=new Group(),geometry=new BoxGeometry(),texture=new Texture();
 const material=new ShaderMaterial({uniforms:{image:{value:texture},images:{value:[texture]}}});
 root.add(new InstancedMesh(geometry,material,2),new Mesh(geometry,material));
 const counts={geometry:0,material:0,texture:0,instance:0};
 geometry.addEventListener('dispose',()=>counts.geometry++);material.addEventListener('dispose',()=>counts.material++);texture.addEventListener('dispose',()=>counts.texture++);root.children[0].addEventListener('dispose',()=>counts.instance++);
 disposeObjectResources(root);assert.deepEqual(counts,{geometry:1,material:1,texture:1,instance:1});
});

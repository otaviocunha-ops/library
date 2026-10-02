import {freezeLocalTransforms,instanceStaticMeshes} from './scene-optimization';
import {Box3,Group,Mesh,Vector3} from 'three';
import {createGLTFLoader} from './gltf-loader';

/** Shared geometry and textures, with deterministic placement around the clearing. */
export function loadForestModels(parent:Group,ready?:()=>void){
 const loader=createGLTFLoader();
 let disposed=false;
 const load=(file:string,place:(model:Group)=>void)=>loader.load(`${import.meta.env.BASE_URL}dinosaurs/models/${file}.glb`,gltf=>{
  if(disposed){gltf.scene.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const v of Object.values(m))if((v as any)?.isTexture)(v as any).dispose();m.dispose();}}});return;}
  const box=new Box3().setFromObject(gltf.scene),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
  const model=new Group();model.add(gltf.scene);
  gltf.scene.position.sub(new Vector3(center.x,box.min.y,center.z));
  model.scale.setScalar(1/Math.max(size.x,size.y,size.z,.001));
  const normalized=new Group();normalized.add(model);
  normalized.userData.normalizedSize=size.clone().divideScalar(Math.max(size.x,size.y,size.z,.001));
  model.traverse(o=>{if(o instanceof Mesh){o.castShadow=true;o.receiveShadow=true;}});
  place(normalized);ready?.();
 },undefined,error=>console.warn(`Forest asset ${file} unavailable`,error));
 const placements=(file:string,count:number,min:number,max:number)=>load(file,model=>{
  const placementRoot=new Group();parent.add(placementRoot);
  for(let i=0;i<count;i++){
   const item=model.clone(true),side=i%2?1:-1,depth=Math.floor(i/2);
   item.position.set(side*(2.45+Math.sin(i*2.7)**2*2.7),-1.69,1.8-depth*.72);
   item.rotation.y=i*2.399;item.scale.setScalar(min+(max-min)*(Math.sin(i*4.1)*.5+.5));
   placementRoot.add(item);
  }
  if(file==='shrub')for(let i=0;i<18;i++){
   const item=model.clone(true);item.position.set(-12+i*1.4,-1.7,-12-Math.sin(i)*2);
   item.scale.setScalar(1.8+Math.sin(i*2)**2*1.2);item.rotation.y=i*2.4;placementRoot.add(item);
  }
  instanceStaticMeshes(placementRoot);freezeLocalTransforms(placementRoot);
 });
 placements('rock',18,.65,1.65);
 placements('plant',32,.45,1.15);
 placements('shrub',16,.8,1.5);
 return {load,dispose(){disposed=true;}};
}

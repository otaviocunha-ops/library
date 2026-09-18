import {Color,DoubleSide,DynamicDrawUsage,InstancedMesh,MeshStandardMaterial,Object3D,PlaneGeometry} from 'three';

export function createForestWind(){
 const geometry=new PlaneGeometry(1,1,4,10),p=geometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),t=y+.5;
  p.setXYZ(i,x*Math.pow(Math.sin(Math.PI*t),.8)*.6,y,.10*Math.sin(t*Math.PI)+Math.abs(x)*.12);
 }
 geometry.computeVertexNormals();
 const material=new MeshStandardMaterial({color:'#ffffff',roughness:.83,side:DoubleSide});
 const mesh=new InstancedMesh(geometry,material,42);mesh.name='Windborne leaves — foreground, clearing, distant forest';
 mesh.instanceMatrix.setUsage(DynamicDrawUsage);mesh.frustumCulled=false;
 const dummy=new Object3D(),color=new Color();
 let seed=8317,time=0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const leaves=Array.from({length:42},(_,i)=>{
  mesh.setColorAt(i,color.setHSL(.16+random()*.12,.25+random()*.25,.25+random()*.16));
  return {phase:random()*Math.PI*2,offset:random()*26,z:i<7?1+random()*1.8:i<22?-3-random()*5:-10-random()*13,y:.2+random()*5,speed:.24+random()*.35,size:.07+random()*.11};
 });
 return {mesh,update(dt:number,reduced:boolean){
  if(!reduced)time+=dt;
  leaves.forEach((leaf,i)=>{
   const t=time*leaf.speed,phase=leaf.phase;
   const x=((leaf.offset+t)%26)-13;
   dummy.position.set(x,leaf.y+Math.sin(t*.65+phase)*.65,leaf.z+Math.sin(t*.32+phase)*.65);
   dummy.rotation.set(.4+Math.sin(t*1.4+phase)*.7,t*.7+phase,Math.sin(t*.85+phase)*.8);
   // Fade the size only at the far side boundaries, outside the clearing.
   dummy.scale.setScalar(leaf.size*Math.min(1,(13-Math.abs(x))*2));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate=true;
 }};
}

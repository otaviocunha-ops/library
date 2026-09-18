import {Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,CylinderGeometry,SphereGeometry,Vector3,Raycaster,Plane,Camera} from 'three';

// A constrained Verlet rope: fixed anchor, gravity, damping and a weighted brass pull.
export function createLibraryCords(root:Group,clipping:Plane[]){
 const cords=[['curtain',- .73,1.18,-1.78,.67],['pendant',-.12,.49,-.70,.40],['reading',-.83,.25,-1.22,.38]] as const;
 const ropeMaterial=new MeshStandardMaterial({color:0xc2a56e,roughness:.85,clippingPlanes:clipping});
 const brass=new MeshStandardMaterial({color:0xa88949,metalness:.72,roughness:.29,emissive:0x443519,emissiveIntensity:.12,clippingPlanes:clipping});
 const up=new Vector3(0,1,0);
 const items=cords.map(([id,x,y,z,length])=>{
  const group=new Group();root.add(group);
  const anchor=new Vector3(x,y,z),nodes=Array.from({length:13},(_,i)=>anchor.clone().add(new Vector3(0,-length*i/12,0)));
  const previous=nodes.map(p=>p.clone());
  const links=Array.from({length:12},()=>{const m=new Mesh(new CylinderGeometry(.005,.005,1,7),ropeMaterial);m.castShadow=true;group.add(m);return m;});
  const grip=new Mesh(new SphereGeometry(.026,16,12),brass);grip.scale.set(1,1.7,1);group.add(grip);
  const hit=new Mesh(new SphereGeometry(.075,12,8),new MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));group.add(hit);hit.userData.cord=id;
  return {id,anchor,nodes,previous,links,grip,hit,length};
 });
 let active:typeof items[number]|undefined,target:Vector3|undefined;
 // Scratch vectors keep the fixed-step solver allocation-free.
 const old=new Vector3(),velocity=new Vector3(),delta=new Vector3(),direction=new Vector3();
 const dragPlane=new Plane();let last=performance.now(),accumulator=0;
 function step(){
  for(const item of items){
   const {nodes,previous,anchor,length}=item;
   for(let i=1;i<nodes.length;i++){
    old.copy(nodes[i]);velocity.copy(nodes[i]).sub(previous[i]).multiplyScalar(.975);
    nodes[i].add(velocity);nodes[i].y-=.0008;previous[i].copy(old);
   }
   for(let pass=0;pass<8;pass++){
    nodes[0].copy(anchor);
    if(active===item&&target)nodes[12].copy(target);
    for(let i=0;i<12;i++){
     delta.copy(nodes[i+1]).sub(nodes[i]);const distance=delta.length();
     delta.multiplyScalar((distance-length/12)/Math.max(distance,.00001));
     if(i===0)nodes[i+1].sub(delta);
     else if(i===11&&active===item){nodes[i].add(delta);}
     else{nodes[i].addScaledVector(delta,.5);nodes[i+1].addScaledVector(delta,-.5);}
    }
   }
  }
 }
 return {
  ghostTarget(index:number,out:Vector3){return out.copy(items[index%items.length].nodes[12]);},
  get dragging(){return !!active;},
  nudge(index:number,strength:number){
   if(active)return;
   const item=items[index%items.length];
   for(let i=5;i<13;i++)item.previous[i].x-=strength*(i/12)**2;
  },
  start(ray:Raycaster,camera:Camera){
   if(!root.visible)return false;
   root.updateWorldMatrix(true,true);
   const hit=ray.intersectObjects(items.map(i=>i.hit),false)[0];if(!hit)return false;
   active=items.find(i=>i.hit===hit.object)!;target=active.nodes[12].clone();
   dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()),root.localToWorld(target.clone()));
   return true;
  },
  move(ray:Raycaster){
   if(!active)return;
   const point=ray.ray.intersectPlane(dragPlane,new Vector3());if(!point)return;
   target=root.worldToLocal(point);
   const offset=target.clone().sub(active.anchor);offset.clampLength(0,active.length+.12);target.copy(active.anchor).add(offset);
  },
  end(cancel=false){
   if(!active)return;
   const id=!cancel&&target&&target.y<active.anchor.y-active.length-.045?active.id:undefined;
   active=undefined;target=undefined;return id;
  },
  update(){
   const now=performance.now();accumulator+=Math.min((now-last)/1000,.05);last=now;
   while(accumulator>=1/60){step();accumulator-=1/60;}
   let moving=!!active;
   for(const item of items){
    item.links.forEach((link,i)=>{const a=item.nodes[i],b=item.nodes[i+1];link.position.copy(a).add(b).multiplyScalar(.5);direction.copy(b).sub(a);link.scale.y=direction.length();link.quaternion.setFromUnitVectors(up,direction.normalize());});
    item.grip.position.copy(item.nodes[12]);item.hit.position.copy(item.nodes[12]);
    item.grip.quaternion.setFromUnitVectors(up,direction.copy(item.nodes[11]).sub(item.nodes[12]).normalize());
    if(item.nodes.some((p,i)=>p.distanceToSquared(item.previous[i])>.0000001))moving=true;
   }
   return moving;
  }
 };
}

import {Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,PlaneGeometry,CylinderGeometry,SphereGeometry,InstancedMesh,Object3D,Color} from 'three';
/** Geometric exterior: depth, moving branches and leaves, no photographic backdrop. */
export function createLibraryGarden(){
 const root=new Group(),trees:Group[]=[],falling:Mesh[]=[];
 const sky=new Mesh(new PlaneGeometry(14,9),new MeshBasicMaterial({color:'#bed0c5'}));sky.position.set(.6,1,-7);root.add(sky);
 const ground=new Mesh(new PlaneGeometry(14,5,1,1),new MeshStandardMaterial({color:'#546747',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.set(0,-1.15,-5);root.add(ground);
 const bark=new MeshStandardMaterial({color:'#665749',roughness:1}),leaf=new MeshStandardMaterial({color:'#678049',roughness:.9,emissive:'#293b16',emissiveIntensity:.2});
 const leafGeo=new SphereGeometry(1,7,4),dummy=new Object3D();let seed=139;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967295;};
 for(let t=0;t<9;t++){
  const tree=new Group();tree.position.set(-3+t*.86,-1.14,-3.2-(t%3)*.85);root.add(tree);trees.push(tree);
  const trunk=new Mesh(new CylinderGeometry(.025,.065,3.8,9),bark);trunk.position.y=1.9;tree.add(trunk);
  for(let b=0;b<5;b++){const branch=new Mesh(new CylinderGeometry(.005,.022,.8,7),bark);branch.position.set((b%2?1:-1)*.25,1.2+b*.43,0);branch.rotation.z=(b%2?1:-1)*.8;tree.add(branch);}
  const canopy=new InstancedMesh(leafGeo,leaf,180);
  for(let i=0;i<180;i++){const a=random()*Math.PI*2,r=Math.sqrt(random())*.64;dummy.position.set(Math.cos(a)*r,1.2+random()*2.8,Math.sin(a)*r);dummy.rotation.set(random()*2,random()*6,random()*2);dummy.scale.set(.06+random()*.065,.008,.024+random()*.025);dummy.updateMatrix();canopy.setMatrixAt(i,dummy.matrix);canopy.setColorAt(i,new Color().setHSL(.20+random()*.06,.28+random()*.2,.20+random()*.2));}tree.add(canopy);
 }
 for(let i=0;i<12;i++){const mesh=new Mesh(leafGeo,leaf);mesh.scale.set(.04,.006,.018);root.add(mesh);falling.push(mesh);}
 return {root,update(time:number,dark:number){trees.forEach((tree,i)=>{tree.rotation.z=Math.sin(time*.65+i*.7)*.018;tree.rotation.x=Math.sin(time*.43+i)*.008;});falling.forEach((mesh,i)=>{mesh.position.set(-.7+(i*.37+time*.07)%3,-1.05+(4-(time*.19+i*.38)%4),-2.8-i%3*.3);mesh.rotation.set(time*.8+i,time*.5,time*.6+i);});(sky.material as MeshBasicMaterial).color.set('#bed0c5').multiplyScalar(1-dark*.95);}};
}

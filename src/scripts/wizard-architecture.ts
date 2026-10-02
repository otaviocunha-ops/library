import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Repeated architectural parts are merged by material, not submitted individually. */
export function createWizardArchitecture(){
 const root=new T.Group();root.name='Timbered classroom';
 const batches=new Map<T.Material,T.BufferGeometry[]>();
 const loader=new T.TextureLoader(),base=import.meta.env.BASE_URL;
 const woodMap=loader.load(base+'textures/wood/Wood049_1K-JPG_Color.jpg');woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;woodMap.anisotropy=4;
 const woodNormal=loader.load(base+'textures/wood/Wood049_1K-JPG_NormalGL.jpg');woodNormal.wrapS=woodNormal.wrapT=T.RepeatWrapping;
 const woodRoughness=loader.load(base+'textures/wood/Wood049_1K-JPG_Roughness.jpg');woodRoughness.wrapS=woodRoughness.wrapT=T.RepeatWrapping;
 const timber=new T.MeshStandardMaterial({map:woodMap,normalMap:woodNormal,roughnessMap:woodRoughness,normalScale:new T.Vector2(.4,.4),color:'#85715b',roughness:.95});
 const deskMaterial=new T.MeshStandardMaterial({map:woodMap,normalMap:woodNormal,roughnessMap:woodRoughness,normalScale:new T.Vector2(.28,.28),color:'#a88d69',roughness:.85});
 const brass=new T.MeshStandardMaterial({color:'#8e6b34',metalness:.72,roughness:.4});
 const lead=new T.MeshStandardMaterial({color:'#32302b',metalness:.45,roughness:.6});
 const paper=new T.MeshStandardMaterial({color:'#cab995',roughness:.97});
 const bindings=['#48392b','#393e32','#532f2a'].map(color=>new T.MeshStandardMaterial({color,roughness:.83}));
 // Fine-scale mineral grain; stone tone varies per block, not a repeated marble photo.
 const surface=document.createElement('canvas');surface.width=surface.height=256;const ctx=surface.getContext('2d')!,data=ctx.createImageData(256,256);let seed=71;
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const shade=162+(seed/4294967296-.5)*27+7*Math.sin(x*.035+y*.022);const p=(y*256+x)*4;data.data.set([shade,shade-7,shade-18,255],p);}ctx.putImageData(data,0,0);
 const stoneMap=new T.CanvasTexture(surface);stoneMap.colorSpace=T.SRGBColorSpace;stoneMap.wrapS=stoneMap.wrapT=T.RepeatWrapping;
 const rockMap=loader.load(base+'dinosaurs/textures/marble_rock_01_diff_4k.jpg');rockMap.colorSpace=T.SRGBColorSpace;rockMap.anisotropy=4;
 const rockBump=loader.load(base+'dinosaurs/textures/marble_rock_01_disp_4k-lossless.webp');
 stoneMap.dispose();
 const stones=['#9c9180','#a39888','#b0a390','#a39885'].map(color=>new T.MeshStandardMaterial({color,map:rockMap,bumpMap:rockBump,bumpScale:.045,roughness:.96}));
 const add=(geometry:T.BufferGeometry,material:T.Material,position:T.Vector3,quaternion=new T.Quaternion())=>{geometry.applyMatrix4(new T.Matrix4().compose(position,quaternion,new T.Vector3(1,1,1)));const group=batches.get(material)||[];group.push(geometry);batches.set(material,group);};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>add(new T.BoxGeometry(w,h,d),m,new T.Vector3(x,y,z));
 const beam=(a:T.Vector3,b:T.Vector3,width:number,depth:number,m=timber)=>add(new T.BoxGeometry(width,a.distanceTo(b),depth),m,a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize()));
 const ring=(x:number,y:number,z:number,r:number,rotation:number)=>add(new T.TorusGeometry(r,.018,6,40),brass,new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rotation));
 // Oak floor boards draw the eye down the long room.
 for(let x=-7;x<7;x+=.48)for(let z=-18;z<3;z+=2.1)box(x,-1.84,z,.465,.08,2.085,deskMaterial);
 // Side masonry piers leave tall window openings between them.
 for(const side of [-1,1]){
  for(let row=0;row<15;row++)for(let col=0;col<20;col++){
   const z=2-col*1.05,y=-1.5+row*.48;
   const inWindow=[-3.7,-8.95,-14.2].some(center=>Math.abs(z-center)<1.65)&&y>.1&&y<4.65;
   if(!inWindow)box(side*6.2,y,z,.42,.463,1.028,stones[(row*7+col)%4]);
  }
 }
 // Roof planks and paired curved timber ribs repeat into the distance.
 for(const z of [1,-3,-7,-11,-15,-18])for(const side of [-1,1]){
  const points=[new T.Vector3(side*5.9,-1.7,z),new T.Vector3(side*5.65,2.3,z),new T.Vector3(side*4.3,4.5,z),new T.Vector3(side*2.2,6.1,z),new T.Vector3(0,7.1,z)];
  for(let i=0;i<points.length-1;i++)beam(points[i],points[i+1],.30,.37);
  beam(new T.Vector3(side*5.75,1.5,z),new T.Vector3(side*3.4,5.25,z),.18,.24);
 }
 for(let z=2;z>-19;z-=.37)for(const side of [-1,1])beam(new T.Vector3(side*6.2,4.3,z),new T.Vector3(0,7.2,z),.35,.13);
 // Continuous backing prevents light leaks between the dressed stone blocks.
 box(0,2.5,-18.28,14,9,.35,stones[0]);
 // Back wall is solid; no unfinished rectangular cutout behind the book.
 for(let row=0;row<17;row++)for(let col=0;col<14;col++){
  const x=(col-6.5)*.91+(row%2)*.455,y=-1.5+row*.5;
  box(x,y,-18,.89,.48,.4,stones[(row+col*3)%4]);
 }
 const windowCanvas=document.createElement('canvas');windowCanvas.width=256;windowCanvas.height=512;const wc=windowCanvas.getContext('2d')!;
 const glass=wc.createLinearGradient(0,0,256,512);glass.addColorStop(0,'#d7dece');glass.addColorStop(.5,'#a7b5b3');glass.addColorStop(1,'#768995');wc.fillStyle=glass;wc.fillRect(0,0,256,512);
 wc.strokeStyle='#4b5352';wc.lineWidth=2;
 for(let k=-512;k<768;k+=30){wc.beginPath();wc.moveTo(0,k);wc.lineTo(256,k+256);wc.stroke();wc.beginPath();wc.moveTo(0,k);wc.lineTo(256,k-256);wc.stroke();}
 const windowMap=new T.CanvasTexture(windowCanvas);windowMap.colorSpace=T.SRGBColorSpace;
 const glassMaterial=new T.MeshStandardMaterial({map:windowMap,emissiveMap:windowMap,emissive:'#d4decb',emissiveIntensity:.8,roughness:.5,side:T.DoubleSide});
 const windowShape=new T.Shape();windowShape.moveTo(-1.4,0);windowShape.lineTo(1.4,0);windowShape.lineTo(1.4,3.4);windowShape.quadraticCurveTo(1.15,4.35,0,4.9);windowShape.quadraticCurveTo(-1.15,4.35,-1.4,3.4);windowShape.closePath();
 for(const side of [-1,1])for(const z of [-3.7,-8.95,-14.2]){
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),side*Math.PI/2);
  const geometry=new T.ShapeGeometry(windowShape);const uv=geometry.attributes.uv;const p=geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(p.getX(i)+1.4)/2.8,p.getY(i)/4.9);
  add(geometry,glassMaterial,new T.Vector3(side*6.05,.1,z),q);
  for(const dz of [-1.42,0,1.42])box(side*5.99,1.86,z+dz,.12,3.52,.085,lead);
  box(side*6,2.05,z,.13,.07,2.8,lead);
  // Window-side workbench with small brass scientific instruments.
  box(side*5.1,-.55,z,.95,.14,3.25,deskMaterial);
  for(const dz of [-1.35,1.35])for(const dx of [-.32,.32])box(side*5.1+dx,-1.15,z+dz,.10,1.25,.10,timber);
  for(let i=0;i<3;i++){const pz=z+(i-1)*.9;box(side*5.1,-.3,pz,.045,.45,.045,brass);ring(side*5.1,.06,pz,.22,side*.55);box(side*5.1,-.45,pz,.24,.04,.24,brass);}
 }
 // The desks and books are replicas of the uploaded foreground models.
 // A suspended armillary gives the ceiling a readable middle-distance detail.
 for(const z of [-5,-11]){beam(new T.Vector3(0,6.5,z),new T.Vector3(0,3.7,z),.025,.025,brass);ring(0,3.6,z,.65,0);ring(0,3.6,z,.65,Math.PI/2);ring(0,3.6,z,.45,Math.PI/4);}
 for(const [material,geometries]of batches){const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());if(!merged)continue;const mesh=new T.Mesh(merged,material);mesh.castShadow=material!==glassMaterial;mesh.receiveShadow=true;root.add(mesh);}
 return root;
}

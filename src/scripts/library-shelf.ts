import additions from '../data/shelf-additions.json';
import { shelfMaterial } from './shelf-materials';
import { artwork } from '../data/book-artwork';
import { originalSpine } from './original-artwork';
import { createCoverFinish } from './cover-finish';
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, RepeatWrapping, Vector2, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const shelfOrder=['hobbit','meia-noite','duna','avesso','pequeno-principe','1984',...additions.map(book=>book.id)];
const colors=['#293a53','#142223','#958564','#9cbed1','#f1efe6','#b53778',...additions.map(()=>'#292b27')];
const depths=[.083,.064,.115,.054,.033,.075,...additions.map(book=>book.depth)];
export const shelfDepthScale=[1.2,1.2,1.25,1,1,1.2,...additions.map(()=>1)];
const sizes=depths.map((d,i)=>(d+.007)*shelfDepthScale[i]);
export const shelfSpan=sizes.reduce((a,b)=>a+b,0)+.012*(shelfOrder.length-1);
export const shelfX=sizes.map((d,i)=>-shelfSpan/2+sizes.slice(0,i).reduce((a,b)=>a+b,0)+.012*i+d/2);
const ready=()=>window.dispatchEvent(new Event('folioartworkready'));

export function addSpine(root:Object3D,id:string,width:number){
  const index=shelfOrder.indexOf(id),geometry=new PlaneGeometry(depths[index]+.006,.994,20,1);
  const vertices=geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){const u=vertices.getX(i)/(depths[index]+.006);vertices.setZ(i,.0018*(1-4*u*u));}geometry.computeVertexNormals();
  const face=new Mesh(geometry,new MeshPhysicalMaterial({color:colors[index],roughness:.7}));
  face.rotation.y=-Math.PI/2;face.position.set(-width/2-.004,0,0);face.castShadow=true;root.add(face);
  if(additions.some(book=>book.id===id))void shelfMaterial(id,'spine').then(material=>{face.material.dispose();face.material=material;ready();});
  else if(artwork[id]?.spine)void originalSpine(id).then(canvas=>{
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8;
    const previous=face.material;face.material=createCoverFinish(map,id,8,'spine');previous.dispose();ready();
  }).catch(()=>{});
  return face;
}
export function addOriginalBack(root:Object3D,id:string,width:number,height=1){
  const spec=artwork[id],file=spec?.back,added=additions.some(book=>book.id===id);if(!file&&!added)return;
  const back=new Mesh(new PlaneGeometry(width,height),new MeshStandardMaterial({color:colors[shelfOrder.indexOf(id)],roughness:.8}));
  if(added)void shelfMaterial(id,'back').then(material=>{back.material.dispose();back.material=material;ready();});
  else new TextureLoader().load(`${import.meta.env.BASE_URL}covers/originals/${file}`,map=>{
    map.colorSpace=SRGBColorSpace;map.anisotropy=8;
    if(spec.backCrop){const [x,y,w,h]=spec.backCrop;map.offset.set(x,1-y-h);map.repeat.set(w,h);}
    back.material.dispose();back.material=createCoverFinish(map,id,8,'back');ready();
  });
  back.rotation.y=Math.PI;back.position.z=-depths[shelfOrder.indexOf(id)]/2-.008;root.add(back);
}
function paperMaterial(){
  const canvas=document.createElement('canvas');canvas.width=32;canvas.height=1024;const c=canvas.getContext('2d')!;
  c.fillStyle='#e5deca';c.fillRect(0,0,32,1024);
  for(let y=0;y<1024;y+=3){c.fillStyle=`rgba(107,88,55,${.1+(y%7)*.018})`;c.fillRect(0,y,32,1);}
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return new MeshStandardMaterial({map,bumpMap:map,bumpScale:.00035,roughness:.94});
}
export function createShelf(base:string){
  const group=new Group(),loader=new TextureLoader();
  const woodMap=(suffix:string,color=false)=>{
    const map=loader.load(`${base}textures/wood/Wood049_1K-JPG_${suffix}.jpg`,ready);
    if(color)map.colorSpace=SRGBColorSpace;map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(5,.65);map.anisotropy=8;return map;
  };
  const color=woodMap('Color',true),normal=woodMap('NormalGL'),roughness=woodMap('Roughness');
  const top=new MeshPhysicalMaterial({map:color,normalMap:normal,normalScale:new Vector2(.38,.38),roughnessMap:roughness,roughness:.83,color:'#bba28a',clearcoat:.13,clearcoatRoughness:.42,envMapIntensity:.6});
  // Separate UV repeats keep the edge grain to scale instead of stretching a square texture.
  const edge=top.clone();edge.map=color.clone();edge.normalMap=normal.clone();edge.roughnessMap=roughness.clone();
  for(const map of [edge.map,edge.normalMap,edge.roughnessMap]){map!.repeat.set(5,.055);map!.offset.y=.42;map!.needsUpdate=true;}
  const board=new Mesh(new RoundedBoxGeometry(14,.085,1.02,3,.008),[edge,edge,top,top,edge,edge]);board.position.set(0,-.546,-.25);board.receiveShadow=true;board.castShadow=true;group.add(board);
  const trim=new Mesh(new RoundedBoxGeometry(14,.012,.012,2,.003),edge);trim.position.set(0,-.575,.261);group.add(trim);
  // Small contact shadows anchor the bindings even while the key light moves.
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;const context=shadowCanvas.getContext('2d')!;
  const gradient=context.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'#25170dc0');gradient.addColorStop(.4,'#25170d65');gradient.addColorStop(1,'#25170d00');context.fillStyle=gradient;context.fillRect(0,0,128,128);
  const shadowMap=new CanvasTexture(shadowCanvas);
  for(let i=0;i<shelfOrder.length;i++){const shadow=new Mesh(new PlaneGeometry(sizes[i]*2,.77),new MeshStandardMaterial({map:shadowMap,transparent:true,depthWrite:false,roughness:1}));shadow.rotation.x=-Math.PI/2;shadow.position.set(shelfX[i],-.502,-.22);shadow.userData.contact=true;group.add(shadow);}
  for(let i=3;i<shelfOrder.length;i++){
    const id=shelfOrder[i],extra=additions.find(book=>book.id===id),root=new Group(),height=extra?.height??(i===4?.87:.96),width=height*(extra?.ratio??(i===4?1725/2560:i===3?1654/2480:1386/2144)),depth=depths[i];
    root.userData.bookId=id;root.userData.shelfIndex=i;root.name=id;
    const paper=new Mesh(new RoundedBoxGeometry(width-.016,height-.016,depth-.008,2,.0015),paperMaterial());root.add(paper);
    for(const z of [-depth/2-.003,depth/2+.003]){const face=new Mesh(new RoundedBoxGeometry(width,height,.005,2,.0015),new MeshStandardMaterial({color:colors[i],roughness:.7}));face.position.z=z;root.add(face);}
    const print=new Mesh(new PlaneGeometry(width,height),new MeshStandardMaterial({color:colors[i]}));print.position.z=depth/2+.006;root.add(print);
    if(extra)void shelfMaterial(id,'front').then(material=>{print.material.dispose();print.material=material;ready();});
    else loader.load(`${base}covers/${id}.jpg`,map=>{map.colorSpace=SRGBColorSpace;print.material.dispose();print.material=createCoverFinish(map,id,8);ready();});
    addOriginalBack(root,id,width,height);addSpine(root,id,width).scale.y=height;
    root.position.set(shelfX[i],(height-1)/2,-.19);root.rotation.y=Math.PI/2;root.scale.z=shelfDepthScale[i];group.add(root);
  }
  return group;
}

import {CanvasTexture,Color,Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,MeshStandardMaterial,Object3D,RepeatWrapping,SRGBColorSpace} from 'three';

import {applyScannedMaterial} from './forest-textures';
function randomSequence(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}

// Separate linear relief and roughness maps keep mineral colour out of surface normals.
function stoneMaterial(volcanic:boolean,onTextureReady?:()=>void){
 const size=512,r=randomSequence(volcanic?841:442),make=()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
 const colour=make(),relief=make(),rough=make(),ctx=colour.getContext('2d')!,height=relief.getContext('2d')!,roughness=rough.getContext('2d')!;
 const data=ctx.createImageData(size,size),h=height.createImageData(size,size),q=roughness.createImageData(size,size);
 const coarse=Array.from({length:33*33},()=>r());
 const noise=(x:number,y:number)=>{const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y;const at=(a:number,b:number)=>coarse[(b%32)*33+(a%32)];return (at(X,Y)*(1-u)+at(X+1,Y)*u)*(1-v)+(at(X,Y+1)*(1-u)+at(X+1,Y+1)*u)*v;};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,n=noise(x/16,y/16),fine=r(),band=Math.sin(y*.12+Math.sin(x*.024)*2.2+n*3),v=(volcanic?48:78)+n*45+fine*17+band*8;
  data.data[i]=v*(volcanic?1.02:.92);data.data[i+1]=v;data.data[i+2]=v*.91;data.data[i+3]=255;
  const elevation=110+n*65+band*15+fine*22;
  h.data[i]=h.data[i+1]=h.data[i+2]=elevation;h.data[i+3]=255;
  q.data[i]=q.data[i+1]=q.data[i+2]=160+n*70+fine*20;q.data[i+3]=255;
 }
 ctx.putImageData(data,0,0);height.putImageData(h,0,0);roughness.putImageData(q,0,0);
 // Broken, branching seams and small mineral grains, rather than uniform painted stripes.
 for(let i=0;i<42;i++){
  let x=r()*size,y=r()*size;ctx.beginPath();height.beginPath();ctx.moveTo(x,y);height.moveTo(x,y);
  for(let j=0;j<5;j++){x+=(r()-.36)*26;y+=(r()-.45)*20;ctx.lineTo(x,y);height.lineTo(x,y);}
  ctx.strokeStyle='rgba(19,24,21,.48)';ctx.lineWidth=.5+r()*1.4;ctx.stroke();height.strokeStyle='#434343';height.lineWidth=1; height.stroke();
 }
 for(let i=0;i<1300;i++){const x=r()*size,y=r()*size;ctx.fillStyle=r()>.65?'rgba(176,180,157,.24)':'rgba(18,25,23,.20)';ctx.fillRect(x,y,.5+r()*2,.5+r()*1.4);}
 const texture=(canvas:HTMLCanvasElement,srgb=false)=>{const map=new CanvasTexture(canvas);map.wrapS=map.wrapT=RepeatWrapping;map.anisotropy=4;if(srgb)map.colorSpace=SRGBColorSpace;return map;};
 const material=new MeshStandardMaterial({map:texture(colour,true),bumpMap:texture(relief),bumpScale:volcanic?.13:.065,roughness:.94,metalness:0,vertexColors:!volcanic});
 applyScannedMaterial(material,{map:'dark_rock_diff_4k.jpg',bumpMap:'dark_rock_disp_4k-lossless.webp'},[2,2],.065,onTextureReady);
 return material;
}

export function createVolcanicRockMaterial(onTextureReady?:()=>void):MeshStandardMaterial{return stoneMaterial(true,onTextureReady);}

export function createRocks(onTextureReady?:()=>void):Group{
 const root=new Group();root.name='Weathered forest stones';const random=randomSequence(1648),dummy=new Object3D(),material=stoneMaterial(false,onTextureReady);
 // Three irregular silhouettes share one set of material maps; top-facing vertices carry moss.
 for(let variant=0;variant<3;variant++){
  const geometry=new IcosahedronGeometry(1,2),positions=geometry.attributes.position,colors:number[]=[];
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   const distort=1+.12*Math.sin(x*7+variant)*Math.cos(z*5-y*3)+.075*Math.sin(z*11+x*4);
   const yy=y*distort;positions.setXYZ(i,x*distort,yy,z*distort);
   const moss=Math.max(0,Math.min(1,(y-.08)*1.1+Math.sin(x*9+z*6)*.16));
   const col=new Color('#d5d7c9').lerp(new Color('#536433'),moss*.86);colors.push(col.r,col.g,col.b);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const count=24,stones=new InstancedMesh(geometry,material,count);stones.name=`Mossy rock formation ${variant+1}`;
  for(let i=0;i<count;i++){
   const side=i%2?1:-1,near=i<6,s=near?.45+random()*.55:.14+random()*.55;
   dummy.position.set(side*(2.45+random()*5.5),-1.65+s*.25,(near?2:0)-random()*(near?5:13));
   dummy.rotation.set((random()-.5)*.35,random()*Math.PI*2,(random()-.5)*.25);dummy.scale.set(s*(1+random()*.8),s*(.45+random()*.4),s*(.8+random()*.6));dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);
   stones.setColorAt(i,new Color().setHSL(.13+random()*.06,.05+random()*.10,.69+random()*.2));
  }
  stones.castShadow=true;stones.receiveShadow=true;root.add(stones);
 }
 return root;
}

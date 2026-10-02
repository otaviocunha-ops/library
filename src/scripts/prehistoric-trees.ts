import {BufferGeometry,CanvasTexture,Color,CylinderGeometry,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,MeshStandardMaterial,Object3D,RepeatWrapping,SRGBColorSpace,Vector3} from 'three';

import {applyForestTextures,applyScannedMaterial} from './forest-textures';
/** Moist, mature forest. Geometry and maps are shared; the entire grove is four draws. */
export function createTrees(onTextureReady?:()=>void):Group {
 const root=new Group();root.name='Mature rainforest trees';
 let state=98612;const random=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1024;const c=canvas.getContext('2d')!;
 c.fillStyle='#574e3a';c.fillRect(0,0,512,1024);
 // Continuous branching fissures read as bark rather than vertical noise stripes.
 for(let n=0;n<175;n++){
  let x=random()*512;const width=.6+random()*6;c.strokeStyle=n%3===0?'#77715a':'#302e23';c.lineWidth=width;c.beginPath();c.moveTo(x,0);
  for(let y=0;y<=1024;y+=12){x+=(random()-.5)*8;c.lineTo(x,y);}c.stroke();
  c.strokeStyle='#93866a66';c.lineWidth=.6;c.stroke();
 }
 for(let i=0;i<22000;i++){const x=random()*512,y=random()*1024;c.fillStyle=i%3?'#94917420':'#171e1740';c.fillRect(x,y,.5+random()*2,1+random()*8);}
 for(let n=0;n<1700;n++){const x=random()*512,y=random()*1024,r=2+random()*12;c.fillStyle=`rgba(77,91,39,${.08+random()*.24})`;c.beginPath();c.ellipse(x,y,r*.55,r,0,0,6.283);c.fill();}
 const barkMap=new CanvasTexture(canvas);barkMap.colorSpace=SRGBColorSpace;barkMap.wrapS=barkMap.wrapT=RepeatWrapping;barkMap.repeat.set(2,2);barkMap.anisotropy=4;
 const bark=new MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.085,roughness:.94,color:'#b8b6a0'});
 applyForestTextures(bark,'bark',onTextureReady);
 const trunkGeo=new CylinderGeometry(.55,1,1,12,10);
 const p=trunkGeo.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),t=y+.5;
  const f=1+.07*Math.sin(a*5+t*4)+.035*Math.sin(a*9-t*8);p.setXYZ(i,x*f+Math.sin(t*4)*.055,y,z*f+Math.sin(t*5)*.04);
 }trunkGeo.computeVertexNormals();
 const trunkCount=99,trunks=new InstancedMesh(trunkGeo,bark,trunkCount);
 const limbs=new InstancedMesh(new CylinderGeometry(.38,1,1,7,3),bark,trunkCount*4);
 // Curved buttress roots: broad at the trunk, flattened at the soil,
 // with tapered tips buried below the terrain instead of exposed cut ends.
 const rootPositions:number[]=[],rootUV:number[]=[],rootIndices:number[]=[];
 const rings=18,sides=10;
 for(let ring=0;ring<=rings;ring++){
  const t=ring/rings,radius=.24*Math.pow(1-t,1.3)+.003;
  const y=.19*Math.pow(1-t,2.4)-.13*t;
  const bend=.13*Math.sin(t*Math.PI)*t;
  for(let side=0;side<=sides;side++){
   const a=side/sides*Math.PI*2;
   rootPositions.push(t,y+Math.cos(a)*radius*1.3,bend+Math.sin(a)*radius*.65);
   rootUV.push(side/sides,t*1.8);
   if(ring<rings&&side<sides){const n=ring*(sides+1)+side;rootIndices.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}
  }
 }
 const rootGeometry=new BufferGeometry();rootGeometry.setAttribute('position',new Float32BufferAttribute(rootPositions,3));rootGeometry.setAttribute('uv',new Float32BufferAttribute(rootUV,2));rootGeometry.setIndex(rootIndices);rootGeometry.computeVertexNormals();
 const roots=new InstancedMesh(rootGeometry,bark,trunkCount*5);roots.name='Curved tapered buttress roots';
 const leafCanvas=document.createElement('canvas');leafCanvas.width=128;leafCanvas.height=256;const lc=leafCanvas.getContext('2d')!;
 lc.fillStyle='#769448';lc.fillRect(0,0,128,256);const gradient=lc.createLinearGradient(0,0,128,0);gradient.addColorStop(0,'#284822');gradient.addColorStop(.5,'#9ab759');gradient.addColorStop(1,'#355326');lc.fillStyle=gradient;lc.fillRect(0,0,128,256);
 lc.strokeStyle='#bdd58088';lc.lineWidth=1.5;lc.beginPath();lc.moveTo(64,0);lc.lineTo(64,256);lc.stroke();
 for(let y=16;y<250;y+=18){lc.lineWidth=.65;lc.beginPath();lc.moveTo(4,y+25);lc.quadraticCurveTo(35,y+13,64,y);lc.quadraticCurveTo(91,y+13,124,y+25);lc.stroke();}
 const leafMap=new CanvasTexture(leafCanvas);leafMap.colorSpace=SRGBColorSpace;
 const leafMaterial=new MeshStandardMaterial({map:leafMap,roughness:.72,side:DoubleSide,color:'#c4d3ab'});
 applyScannedMaterial(leafMaterial,{map:'plants_0001_color_2k.jpg',alphaMap:'plants_0001_opacity_2k.jpg',normalMap:'plants_0001_normal_opengl_2k-lossless.webp',roughnessMap:'plants_0001_roughness_2k.jpg'},[1,1],.008,onTextureReady);
 const vertices:number[]=[],uvs:number[]=[];
 const point=(t:number,s:number)=>[Math.sin(Math.PI*t)**.75*.20*s,Math.sin(t*Math.PI)*.085-t*t*.12+(s===0?.025:0),t];
 for(let row=0;row<6;row++)for(const sign of [-1,1]){
  for(const [t,s] of [[row/6,0],[row/6,sign],[(row+1)/6,sign],[row/6,0],[(row+1)/6,sign],[(row+1)/6,0]]){vertices.push(...point(t,s));uvs.push((s+1)/2,t);}
 }
 const leafGeo=new BufferGeometry();leafGeo.setAttribute('position',new Float32BufferAttribute(vertices,3));leafGeo.setAttribute('uv',new Float32BufferAttribute(uvs,2));leafGeo.computeVertexNormals();
 const leaves=new InstancedMesh(leafGeo,leafMaterial,trunkCount*120);
 const twigMaterial=new MeshStandardMaterial({color:'#56613b',roughness:1});
 const twigs=new InstancedMesh(new CylinderGeometry(.004,.012,1,4),twigMaterial,trunkCount*12);
 const dummy=new Object3D(),up=new Vector3(0,1,0),direction=new Vector3(),color=new Color();let limbIndex=0,leafIndex=0,twigIndex=0;
 const segment=(mesh:InstancedMesh,index:number,a:Vector3,b:Vector3,width:number)=>{direction.subVectors(b,a);dummy.position.copy(a).addScaledVector(direction,.5);dummy.quaternion.setFromUnitVectors(up,direction.clone().normalize());dummy.scale.set(width,direction.length(),width);dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);};
 for(let i=0;i<trunkCount;i++){
  const background=i>=27,row=Math.floor((i-27)/18),column=(i-27)%18;
  const side=i%2?1:-1;
  const x=background?-19+column*2.25+(random()-.5)*1.6:side*(3.7+random()*4.7);
  const z=background?-12-row*4.6-random()*3:-2.2-random()*10.8;
  const height=background?6.5+random()*5:4.6+random()*3.8,width=background?.23+random()*.28:.17+random()*.22;
  dummy.position.set(x,-1.65+height*.5,z);dummy.rotation.set((random()-.5)*.07,random()*6.28,(random()-.5)*.10);dummy.scale.set(width,height,width);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);trunks.setColorAt(i,color.setHSL(.14+random()*.07,.13,.63+random()*.16));
  const base=new Vector3(0,-.5,0).applyMatrix4(dummy.matrix);
  for(let j=0;j<5;j++){
   const angle=j/5*6.283+random()*.3;
   const variation=.8+.35*(.5+.5*Math.sin(i*3.1+j*2.7));
   dummy.position.set(base.x,-1.65,base.z);
   dummy.rotation.set(0,-angle,0);
   dummy.scale.set(width*3.8*variation,width*2.6,width*2.8);
   dummy.updateMatrix();roots.setMatrixAt(i*5+j,dummy.matrix);
  }
  for(let j=0;j<4;j++){const angle=j/4*6.283+random(),branchY=-1.65+height*(.60+random()*.26),reach=.65+random()*.9;
   segment(limbs,limbIndex++,new Vector3(x,branchY-.38,z),new Vector3(x+Math.cos(angle)*reach,branchY+.55,z+Math.sin(angle)*reach),width*.26);
  }
  for(let j=0;j<12;j++){
   const angle=j/12*6.283+random()*.4,reach=.95+random()*1.55,y=-1.65+height-.25-random()*1.15;
   const start=new Vector3(x,y,z),end=new Vector3(x+Math.cos(angle)*reach,y+.15,z+Math.sin(angle)*reach);segment(twigs,twigIndex++,start,end,1);
   for(let k=0;k<10;k++){
    const t=.15+k*.083,sign=k%2?1:-1;
    dummy.position.copy(start).lerp(end,t);dummy.rotation.set(-.08+random()*.55,-angle+sign*.82+Math.PI/2,(random()-.5)*.3);dummy.scale.setScalar(.40+random()*.42);dummy.updateMatrix();leaves.setMatrixAt(leafIndex,dummy.matrix);leaves.setColorAt(leafIndex++,color.setHSL(.22+random()*.08,.23+random()*.2,.43+random()*.2));
   }
  }
 }
 for(const mesh of [trunks,roots,limbs,twigs,leaves]){mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
 return root;
}

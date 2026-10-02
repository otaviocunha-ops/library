import {BufferGeometry,CanvasTexture,Color,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Mesh,MeshStandardMaterial,Object3D,PlaneGeometry,RepeatWrapping,SRGBColorSpace} from 'three';

import {applyForestTextures,applyScannedMaterial} from './forest-textures';
/** Static, shared botanical meshes: no animation work or allocations per frame. */
export function createVegetation(onTextureReady?:()=>void):Group {
 const root=new Group();root.name='Rainforest understory';
 let seed=47271;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const dummy=new Object3D(),color=new Color();
 const canvas=(size:number)=>{const el=document.createElement('canvas');el.width=el.height=size;return {el,c:el.getContext('2d')!};};
 const texture=(el:HTMLCanvasElement)=>{const t=new CanvasTexture(el);t.colorSpace=SRGBColorSpace;t.anisotropy=4;return t;};
 // Soil has broad damp patches, mineral grit, humus and fine leaf litter.
 const soil=canvas(512),c=soil.c;c.fillStyle='#343525';c.fillRect(0,0,512,512);
 for(let i=0;i<110;i++){const x=random()*512,y=random()*512,r=20+random()*80,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%3?'#17201c80':'#69703b65');g.addColorStop(1,'#30352400');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
 for(let i=0;i<18000;i++){const v=30+random()*55;c.fillStyle=`rgba(${v+8},${v+5},${v*.72},${.12+random()*.35})`;c.fillRect(random()*512,random()*512,.3+random()*2,.3+random()*2);}
 for(let i=0;i<650;i++){const x=random()*512,y=random()*512;c.save();c.translate(x,y);c.rotate(random()*6.28);c.fillStyle=i%4?'#81754860':'#24382680';c.beginPath();c.ellipse(0,0,1+random()*2,3+random()*5,0,0,6.28);c.fill();c.strokeStyle='#24281b90';c.lineWidth=.4;c.beginPath();c.moveTo(0,-5);c.lineTo(0,5);c.stroke();c.restore();}
 const soilMap=texture(soil.el);soilMap.wrapS=soilMap.wrapT=RepeatWrapping;soilMap.repeat.set(11,11);
 const groundGeometry=new PlaneGeometry(70,70,64,64);groundGeometry.rotateX(-Math.PI/2);
 const gp=groundGeometry.attributes.position;
 for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getZ(i);gp.setY(i,Math.sin(x*.9+z*.6)*.045+Math.sin(x*2.3-z*1.7)*.018);}
 groundGeometry.computeVertexNormals();const ground=new Mesh(groundGeometry,new MeshStandardMaterial({map:soilMap,bumpMap:soilMap,bumpScale:.042,roughness:.91,color:'#a0a18b'}));ground.position.y=-1.68;ground.receiveShadow=true;root.add(ground);
 applyForestTextures(ground.material,'ground',onTextureReady);
 // Veins are painted into the same surface used for diffuse and minute relief.
 const foliage=canvas(256),f=foliage.c;const grad=f.createLinearGradient(0,0,256,0);grad.addColorStop(0,'#253d1c');grad.addColorStop(.45,'#718641');grad.addColorStop(.5,'#9caa61');grad.addColorStop(.55,'#607b32');grad.addColorStop(1,'#1c391d');f.fillStyle=grad;f.fillRect(0,0,256,256);
 for(let i=0;i<2400;i++){f.fillStyle=random()>.5?'#c6c98116':'#0b251b20';f.fillRect(random()*256,random()*256,1+random()*3,1+random()*4);}
 f.strokeStyle='#bdd08b70';f.lineWidth=1.4;
 for(let i=1;i<15;i++)for(const side of [-1,1]){const y=i*17;f.beginPath();f.moveTo(128,y);f.bezierCurveTo(128+side*35,y+3,128+side*74,y+19,128+side*128,y+34);f.stroke();}
 f.strokeStyle='#d4d7a7aa';f.lineWidth=2;f.beginPath();f.moveTo(128,0);f.lineTo(128,256);f.stroke();
 const leafMap=texture(foliage.el),leafMaterial=new MeshStandardMaterial({map:leafMap,bumpMap:leafMap,bumpScale:.008,roughness:.66,side:DoubleSide,color:'#b0bc8b'});
 applyScannedMaterial(leafMaterial,{map:'plants_0001_color_2k.jpg',alphaMap:'plants_0001_opacity_2k.jpg',normalMap:'plants_0001_normal_opengl_2k-lossless.webp',roughnessMap:'plants_0001_roughness_2k.jpg'},[1,1],.008,onTextureReady);
 // A curved, ridged blade with smooth normals instead of a flat triangular card.
 const leafGeometry=new BufferGeometry(),pos:number[]=[],uv:number[]=[],indices:number[]=[];const rows=12;
 for(let i=0;i<=rows;i++){const t=i/rows,w=Math.pow(Math.sin(t*Math.PI),.8)*.19;for(let j=0;j<3;j++){const side=j-1;pos.push(side*w,Math.sin(t*Math.PI)*.12-t*t*.18+(side===0?.018*Math.sin(t*Math.PI):0),t);uv.push(j/2,t);}}
 for(let i=0;i<rows;i++)for(let j=0;j<2;j++){const a=i*3+j,b=a+3;indices.push(a,b,a+1,a+1,b,b+1);}leafGeometry.setAttribute('position',new Float32BufferAttribute(pos,3));leafGeometry.setAttribute('uv',new Float32BufferAttribute(uv,2));leafGeometry.setIndex(indices);leafGeometry.computeVertexNormals();
 const leaves=new InstancedMesh(leafGeometry,leafMaterial,1260);let index=0;
 const plantPosition=()=>({x:(random()>.5?1:-1)*(2.45+random()*5.5),z:2-random()*15});
 // Fern fronds are built from paired progressively shorter leaflets.
 for(let plant=0;plant<30;plant++){const p=plantPosition(),size=.65+random()*.6,rotation=random()*6.28;
  for(let frond=0;frond<7;frond++){const angle=rotation+frond/7*6.28+(random()-.5)*.22;
   for(let tier=0;tier<3;tier++)for(const sign of [-1,1]){const t=(tier+1)/4,reach=t*.9*size;dummy.position.set(p.x+Math.sin(angle)*reach,-1.59+Math.sin(t*Math.PI*.85)*.62*size,p.z+Math.cos(angle)*reach);dummy.rotation.set(-.16+t*.36,angle+sign*(.77-t*.25),sign*.12);dummy.scale.set(.44*size,.65*size,(.47-t*.22)*size);dummy.updateMatrix();leaves.setMatrixAt(index,dummy.matrix);leaves.setColorAt(index++,color.setHSL(.22+random()*.055,.28+random()*.12,.42+random()*.13));}
  }
 }
 leaves.receiveShadow=true;root.add(leaves);
 const broad=new InstancedMesh(leafGeometry,leafMaterial,160);
 for(let i=0;i<160;i++){const p=plantPosition();dummy.position.set(p.x,-1.57+random()*.14,p.z);dummy.rotation.set(-.7-random()*.65,random()*6.28,(random()-.5)*.25);dummy.scale.set(1.3+random()*.8,1, .6+random()*.7);dummy.updateMatrix();broad.setMatrixAt(i,dummy.matrix);broad.setColorAt(i,color.setHSL(.24+random()*.055,.3,.38+random()*.18));}broad.receiveShadow=true;root.add(broad);
 const grassMaterial=new MeshStandardMaterial({color:'#596a32',roughness:.84,side:DoubleSide});const grass=new InstancedMesh(leafGeometry,grassMaterial,900);
 for(let i=0;i<900;i++){const p=plantPosition();dummy.position.set(p.x,-1.64,p.z);dummy.rotation.set(-1.08-random()*.35,random()*6.28,(random()-.5)*.35);dummy.scale.set(.045+random()*.035,.25,.16+random()*.42);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);grass.setColorAt(i,color.setHSL(.20+random()*.065,.25+random()*.2,.27+random()*.23));}root.add(grass);
 return root;
}

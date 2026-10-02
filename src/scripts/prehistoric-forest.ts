import {freezeLocalTransforms} from './scene-optimization';
import {AdditiveBlending,Sprite,SpriteMaterial,CanvasTexture,CylinderGeometry,DoubleSide,Group,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';
import {createVegetation} from './prehistoric-vegetation';
import {createTrees} from './prehistoric-trees';
import {createRocks,createVolcanicRockMaterial} from './prehistoric-rocks';
import {loadForestModels} from './forest-models';
import {createForestWind} from './forest-wind';

export function createPrehistoricForest(onTextureReady?:()=>void){
 const root=new Group();
 // Specialist assets share the same ground datum and leave the reading clearing open.
 const vegetation=createVegetation(onTextureReady),trees=createTrees(onTextureReady),stones=createRocks(onTextureReady);
 for(const staticRoot of [vegetation,trees,stones])freezeLocalTransforms(staticRoot);
 root.add(vegetation,trees,stones);
 const models=loadForestModels(root,onTextureReady);
 stones.visible=false;
 const rock=createVolcanicRockMaterial(onTextureReady);
 // A weathered shelf of bedrock supports the binding at y=-.548. Its broad top
 // remains level beneath the pages, while the exposed perimeter is irregular.
 const ledgeGeometry=new CylinderGeometry(2.25,2.60,1.15,40,4);
 const ledgePositions=ledgeGeometry.attributes.position;
 for(let i=0;i<ledgePositions.count;i++){
  const x=ledgePositions.getX(i),y=ledgePositions.getY(i),z=ledgePositions.getZ(i),a=Math.atan2(z,x);
  const radius=Math.hypot(x,z),edge=radius>1?1:0;
  const uneven=1+edge*(.045*Math.sin(a*5)+.025*Math.sin(a*11+y*3));
  ledgePositions.setXYZ(i,x*uneven,y,z*uneven*.68);
 }
 ledgeGeometry.computeVertexNormals();
 const ledge=new Mesh(ledgeGeometry,rock);ledge.name='Natural reading clearing — exposed bedrock';
 ledge.position.set(.10,-1.123,.25);ledge.rotation.y=-.16;ledge.castShadow=true;ledge.receiveShadow=true;root.add(ledge);
 // Thin translucent mist layers make the forest recede without postprocessing.
 const mistCanvas=document.createElement('canvas');mistCanvas.width=128;mistCanvas.height=64;const ctx=mistCanvas.getContext('2d')!;
 const mistGradient=ctx.createRadialGradient(64,32,0,64,32,64);mistGradient.addColorStop(0,'#bec8ae35');mistGradient.addColorStop(1,'#bec8ae00');ctx.fillStyle=mistGradient;ctx.fillRect(0,0,128,64);
 const mistMap=new CanvasTexture(mistCanvas);mistMap.colorSpace=SRGBColorSpace;
 const mistMaterial=new MeshBasicMaterial({map:mistMap,color:'#496979',transparent:true,depthWrite:false,opacity:.22,side:DoubleSide});
 const mists:Mesh[]=[];
 for(let i=0;i<7;i++){const mist=new Mesh(new PlaneGeometry(25+i*2,3.5+i*.25),mistMaterial);mist.position.set((i%2-.5)*3,-.3+i*.2,-6-i*3);root.add(mist);mists.push(mist);}
 const wind=createForestWind();root.add(wind.mesh);let windTime=0;
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
 const glowContext=glowCanvas.getContext('2d')!,glow=glowContext.createRadialGradient(32,32,0,32,32,32);
 glow.addColorStop(0,'#fffbdc');glow.addColorStop(.10,'#ffe9a4');glow.addColorStop(.3,'#e1b94c70');glow.addColorStop(1,'#bda74000');
 glowContext.fillStyle=glow;glowContext.fillRect(0,0,64,64);
 const glowMap=new CanvasTexture(glowCanvas);glowMap.colorSpace=SRGBColorSpace;
 const fireflies=Array.from({length:26},(_,i)=>{
  const material=new SpriteMaterial({map:glowMap,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,opacity:.4});
  const sprite=new Sprite(material),x=((i*37)%101)/101*13-6.5,y=-.6+((i*23)%59)/59*3,z=-1-((i*43)%97)/97*11;
  sprite.position.set(x,y,z);sprite.scale.setScalar(.09+(i%3)*.025);root.add(sprite);return {sprite,x,y,z,phase:i*2.399};
 });
 return {root,dispose:()=>models.dispose(),fit(_compact:boolean){},update(_progress:number,reduced:boolean,dt=0){
  wind.update(dt,reduced);if(!reduced)windTime+=dt;
  fireflies.forEach(({sprite,x,y,z,phase})=>{
   sprite.position.set(x+Math.sin(windTime*.23+phase)*.35,y+Math.sin(windTime*.37+phase)*.2,z+Math.cos(windTime*.19+phase)*.3);
   sprite.material.opacity=reduced?.3:.12+.55*Math.pow(.5+.5*Math.sin(windTime*1.1+phase),2);
  });
  mists.forEach((mist,i)=>{mist.position.x=(i%2-.5)*3+Math.sin(windTime*.045+i)*1.3;});
  return 0;
 }};
}

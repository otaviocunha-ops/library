import {Group,Mesh,MeshPhysicalMaterial,MeshBasicMaterial,SphereGeometry,LatheGeometry,Vector2,Vector3,Plane,PointLight,CanvasTexture,Sprite,SpriteMaterial,AdditiveBlending} from 'three';
import type {createLibraryCords} from './library-cords';
import {createGhostMischief} from './library-ghost-mischief';

export function createLibraryGhost(root:Group,clipping:Plane[],cords:ReturnType<typeof createLibraryCords>){
 const ghost=new Group();ghost.name='Library little ghost';root.add(ghost);
 const skin=new MeshPhysicalMaterial({color:0xc6f6f1,emissive:0x8ceee5,emissiveIntensity:.45,transparent:true,opacity:.55,roughness:.46,metalness:0,depthWrite:false,clippingPlanes:clipping});
 const profile=[new Vector2(.115,-.15),new Vector2(.14,-.1),new Vector2(.105,.02),new Vector2(.103,.11),new Vector2(.085,.17),new Vector2(.045,.205),new Vector2(0,.215)];
 const geometry=new LatheGeometry(profile,40);const positions=geometry.attributes.position,original=new Float32Array(positions.array);
 const body=new Mesh(geometry,skin);ghost.add(body);
 const eyeMaterial=new MeshBasicMaterial({color:0x173f48,transparent:true,opacity:.86,clippingPlanes:clipping});
 const eyes:Mesh[]=[];
 for(const x of [-.038,.038]){const eye=new Mesh(new SphereGeometry(.018,16,12),eyeMaterial);eye.position.set(x,.112,.091);eye.scale.set(.8,1.35,.4);ghost.add(eye);eyes.push(eye);}
 const mouth=new Mesh(new SphereGeometry(.012,12,8),eyeMaterial);mouth.position.set(0,.065,.103);mouth.scale.set(1,.65,.35);ghost.add(mouth);
 const arms=[-1,1].map(side=>{const pivot=new Group();pivot.position.set(side*.08,.015,0);const arm=new Mesh(new SphereGeometry(1,16,12),skin);arm.scale.set(.031,.095,.035);arm.position.y=.065;pivot.add(arm);ghost.add(pivot);return pivot;});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(32,32,0,32,32,32);gradient.addColorStop(0,'rgba(127,255,227,.28)');gradient.addColorStop(.4,'rgba(99,231,230,.09)');gradient.addColorStop(1,'rgba(90,230,230,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const glow=new Sprite(new SpriteMaterial({map:new CanvasTexture(canvas),transparent:true,blending:AdditiveBlending,depthWrite:false,clippingPlanes:clipping}));glow.scale.set(.72,.8,1);ghost.add(glow);
 const light=new PointLight(0x93ffe4,.035,.8,2);ghost.add(light);
 const mischief=createGhostMischief(root,ghost);
 const target=new Vector3(),previous=new Vector3(),next=new Vector3(),direction=new Vector3(),up=new Vector3(0,1,0);
 let elapsed=0,last=0,lastPush=-1;
 return {mischief,update(now:number,darkness:number,reduced:boolean,visible:boolean){
  const dt=last?Math.min(now-last,.05):0;last=now;if(visible&&!reduced)elapsed+=dt;
  if(!visible){ghost.visible=false;mischief.update(0,reduced,false,cords.dragging,next);return false;}
  const t=elapsed,visit=Math.floor(t/9),index=visit%3,phase=(t%9)/9;
  cords.ghostTarget(index,target);cords.ghostTarget((index+2)%3,previous);
  const travel=Math.min(1,phase/.32),blend=travel*travel*(3-2*travel);
  next.copy(previous).lerp(target,blend);next.x-=.24;next.y+=.06+Math.sin(t*1.9)*.026;next.z+=.13+Math.sin(t*.8)*.03;
  if(reduced)next.set(-1.08,.12,-1.12);
  mischief.update(dt,reduced,visible,cords.dragging,next);
  ghost.position.copy(next);ghost.rotation.y=.10*Math.sin(t*.7);ghost.rotation.z=.055*Math.sin(t*1.3);
  if(mischief.sleeping){ghost.rotation.z=-.18;ghost.scale.setScalar(1+Math.sin(t*1.6)*.025);}else ghost.scale.setScalar(1);
  eyes.forEach(eye=>{eye.scale.y=mischief.sleeping?.16:1.35;});
  direction.copy(target).sub(next).sub(arms[1].position).normalize();arms[1].quaternion.setFromUnitVectors(up,direction);arms[0].rotation.z=.8+.2*Math.sin(t*2);
  if(mischief.sleeping){arms[0].rotation.set(0,0,1.9);arms[1].rotation.set(0,0,-1.9);}
  if(mischief.holdingCursor){ghost.rotation.set(0,0,0);arms[1].rotation.set(.5,0,-1.2);}
  for(let i=0;i<positions.count;i++){const y=original[i*3+1],weight=Math.max(0,(-y+.025)/.175),angle=Math.atan2(original[i*3],original[i*3+2]);positions.setY(i,y+weight*.018*Math.sin(angle*5+t*2));positions.setX(i,original[i*3]+weight*.014*Math.sin(t*2+y*8));}positions.needsUpdate=true;geometry.computeVertexNormals();
  skin.emissiveIntensity=.35+darkness*1.6;skin.opacity=.5+darkness*.13;glow.material.opacity=.3+darkness*.7;light.intensity=.025+darkness*.055;
  if(!reduced&&visible&&!cords.dragging&&t%64<18&&phase>.56&&lastPush!==visit){cords.nudge(index,visit%2?.014:-.014);lastPush=visit;}
  mischief.paintCursor();
  ghost.visible=visible;return visible&&!reduced;
 }};
}

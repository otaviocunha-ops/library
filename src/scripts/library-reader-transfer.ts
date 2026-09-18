import {Camera,Group,Vector3,Quaternion,MathUtils} from 'three';

/** The reader shares the room renderer until it reaches its reserved reading slot. */
export function createLibraryReaderTransfer(){
 const reader=document.querySelector<HTMLElement>('.reading-book');
 const fold=reader?.querySelector<HTMLElement>('fold-transition');
 if(!reader||!fold)return;
 const slot=document.createElement('div');slot.className='reader-transfer-slot';
 fold.before(slot);slot.append(fold);
 slot.style.aspectRatio=fold.style.getPropertyValue('--fold-ratio')||'1966 / 1478';
 let travelling=false;
 const center=new Vector3(),target=new Vector3(),left=new Vector3(),right=new Vector3(),offset=new Vector3();
 const position=new Vector3(),scale=new Vector3(),rotation=new Quaternion();
 const shelfRotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2);
 const clear=()=>{
  fold.dispatchEvent(new CustomEvent('readertransferscene',{detail:null}));
  fold.style.removeProperty('visibility');fold.inert=false;
  reader.removeAttribute('data-transferring');travelling=false;
 };
 return {
  update(root:Group,camera:Camera,nightTop:number,nightBottom:number,reduced:boolean){
   const rect=slot.getBoundingClientRect();
   const start=innerHeight-80;
   const end=innerHeight*.36-(rect.top-nightBottom);
   const raw=MathUtils.clamp((start-nightBottom)/Math.max(1,start-end),0,1);
   const progress=reduced?(raw>.5?1:0):raw;
   if(progress>=1){if(travelling)clear();return false;}
   if(!root.parent)return false;
   root.updateWorldMatrix(true,false);
   // Sit on the actual shelf top. Lift over its lip before pulling and turning.
   const lift=MathUtils.smoothstep(progress,0,.08);
   const pull=MathUtils.smoothstep(progress,.08,.32);
   const travel=MathUtils.smoothstep(progress,.32,1);
   center.set(-2.38,.477+.006*lift,-1.96+.55*pull);root.localToWorld(center);
   const shelfHeight=.410,shelfWidth=shelfHeight*(1486/2209)*2;
   // Match the reader camera exactly at handoff, including perspective and aspect.
   const depth=target.set(0,0,-3).applyMatrix4(camera.matrixWorld).project(camera).z;
   const x=(rect.left+rect.width/2)/innerWidth*2-1;
   const y=1-(rect.top+rect.height/2)/innerHeight*2;
   target.set(x,y,depth).unproject(camera);
   left.set(x-rect.width/innerWidth,y,depth).unproject(camera);
   right.set(x+rect.width/innerWidth,y,depth).unproject(camera);
   const width=left.distanceTo(right);
   scale.set(MathUtils.lerp(shelfWidth,width,travel),MathUtils.lerp(shelfHeight/.644,width/(rect.width/rect.height*.625),travel),MathUtils.lerp(shelfWidth,width,travel));
   rotation.copy(shelfRotation).slerp(camera.quaternion,travel);
   // Closed model center is (.25, 0, -.055), not its hinge/pivot origin.
   target.add(offset.set(0,0,-.055*width).applyQuaternion(camera.quaternion));
   center.lerp(target,travel);
   position.copy(center).sub(offset.set(.25*scale.x,0,-.055*scale.z).applyQuaternion(rotation));
   const pose={parent:root.parent,position,scale,rotation,visible:root.visible||progress>0,handled:false};
   fold.dispatchEvent(new CustomEvent('readertransferscene',{detail:pose}));
   if(pose.handled){
    travelling=true;reader.setAttribute('data-transferring','');fold.inert=true;fold.style.visibility='hidden';
   }
   return travelling&&progress>0;
  },
  dispose(){clear();slot.before(fold);slot.remove();}
 };
}

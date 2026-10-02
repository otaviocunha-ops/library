import {Box3,Camera,Group,Mesh,MeshStandardMaterial,Vector3} from 'three';

/** Cosmetic cursor theft; never moves or captures the operating-system pointer. */
export function createGhostMischief(root:Group,ghost:Group){
 let camera:Camera|undefined,cup:Mesh|undefined,cupHome=new Vector3(),cupCenter=new Vector3();
 let elapsed=0,idle=0,pointerSeen=false,mouseX=0,mouseY=0,stealing=false,enabled=false,disposed=false;
 let theftTime=-1;
 const theftStart=new Vector3(),pickup=new Vector3(),hand=new Vector3(.12,.035,.08);
 const cursor=document.createElement('div');cursor.setAttribute('aria-hidden','true');
 cursor.innerHTML='<svg width="24" height="29" viewBox="0 0 24 29"><path d="M3 2v22l5-6 4 9 4-2-4-8h8Z" fill="white" stroke="#203b40" stroke-width="2"/></svg>';
 cursor.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:9999;display:none;filter:drop-shadow(0 0 5px #9bffe3)';document.body.append(cursor);
 const style=document.createElement('style');style.textContent='html[data-ghost-cursor] *{cursor:none!important}';document.head.append(style);
 const restoreCursor=()=>{stealing=false;cursor.style.display='none';document.documentElement.removeAttribute('data-ghost-cursor');};
 const wake=()=>{idle=0;theftTime=-1;restoreCursor();};
 const move=(e:PointerEvent)=>{wake();pointerSeen=e.pointerType==='mouse';mouseX=e.clientX;mouseY=e.clientY;};
 window.addEventListener('pointermove',move,{passive:true});
 document.addEventListener('visibilitychange',wake);
 for(const event of ['pointerdown','keydown','scroll','blur'])window.addEventListener(event,wake,{passive:true});
 const smooth=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const destination=new Vector3(),world=new Vector3(),offset=new Vector3();
 const restoreCup=()=>{if(cup)cup.position.copy(cupHome);};
 const api={
  lampFactor:1,sleeping:false,holdingCursor:false,
  setCamera(value:Camera){camera=value;},
  bindCup(){if(disposed)return;root.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material instanceof MeshStandardMaterial&&o.material.name==='Ivory glazed porcelain')cup=o;});if(cup){cup.matrixAutoUpdate=true;cupHome.copy(cup.position);root.updateWorldMatrix(true,true);cupCenter.copy(root.worldToLocal(new Box3().setFromObject(cup).getCenter(new Vector3())));}},
  update(dt:number,reduced:boolean,visible:boolean,dragging:boolean,desired:Vector3){
   enabled=visible&&!reduced&&!document.hidden;
   api.lampFactor=1;api.sleeping=false;api.holdingCursor=false;
   if(!enabled){wake();restoreCup();return;}
   if(theftTime<0)elapsed+=dt;idle+=dt;
   const phase=elapsed%64;
   // A complete round trip, with a gentle lift and an exact return transform.
   restoreCup();
   if(phase>=18&&phase<34&&cup){
    const p=(phase-18)/16,lift=smooth(p/.2)*(1-smooth((p-.78)/.22));
    offset.set(Math.sin(p*Math.PI*2)*.52,Math.sin(p*Math.PI)*.62,Math.sin(p*Math.PI)*.3).multiplyScalar(lift);
    destination.copy(cupCenter).add(offset);
    root.localToWorld(world.copy(destination));cup.parent!.worldToLocal(world);
    root.localToWorld(destination.copy(cupCenter));cup.parent!.worldToLocal(destination);
    cup.position.copy(cupHome).add(world.sub(destination));
    destination.copy(cupCenter).add(offset).add(new Vector3(-.14,.18,.03));desired.lerp(destination,smooth(p/.12)*(1-smooth((p-.9)/.1)));
   }else if(phase>=34&&phase<47){
    const p=(phase-34)/13,blend=smooth(p/.2)*(1-smooth((p-.84)/.16));
    desired.lerp(destination.set(-1.55,-.63,-.43),blend);api.sleeping=p>.22&&p<.82;
   }else if(phase>=47&&phase<60){
    const p=(phase-47)/13,blend=smooth(p/.24)*(1-smooth((p-.8)/.2));
    desired.lerp(destination.set(-.12,.75,-.7),blend);
    // Distinct blackouts, spaced apart: at most one flash per second.
    // A zero user-selected light level stays zero throughout the gag.
    const local=(phase-47)-3.2;
    const outages=[[0,.23],[1.15,1.49],[2.55,2.72],[3.8,4.25],[5.2,5.48]];
    for(const [start,end] of outages)if(local>=start&&local<=end){api.lampFactor=1-smooth((local-start)/.045)*(1-smooth((local-end+.045)/.045));break;}
   }
   const section=document.querySelector('.midnight-sticky')?.getBoundingClientRect();
   const inside=section&&mouseX>=section.left&&mouseX<=section.right&&mouseY>=Math.max(0,section.top)&&mouseY<=Math.min(innerHeight,section.bottom);
   if(!inside||dragging){wake();return;}
   const carryingCup=phase>=18&&phase<34&&cup;
   if(theftTime<0&&pointerSeen&&camera&&idle>4&&!carryingCup){
    theftTime=0;theftStart.copy(ghost.position);root.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false);
    const depth=ghost.getWorldPosition(world).project(camera).z;
    pickup.set(mouseX/innerWidth*2-1,1-mouseY/innerHeight*2,depth).unproject(camera);root.worldToLocal(pickup);pickup.sub(hand);
   }
   if(theftTime>=0){
    theftTime+=dt;api.sleeping=false;api.lampFactor=1;api.holdingCursor=true;
    desired.copy(theftStart).lerp(pickup,smooth(theftTime/1.1));
    if(theftTime>=1.1){
     stealing=true;document.documentElement.setAttribute('data-ghost-cursor','');cursor.style.display='block';
     const run=theftTime-1.1;desired.x+=Math.sin(run*.9)*.22;desired.y+=Math.sin(Math.min(run,2)/2*Math.PI/2)*.14;
    }
   }
  },
  paintCursor(){if(stealing&&camera){ghost.updateWorldMatrix(true,false);ghost.localToWorld(world.copy(hand)).project(camera);cursor.style.transform=`translate(${(world.x+1)*innerWidth/2-3}px,${(1-world.y)*innerHeight/2-2}px) rotate(-18deg)`;}},
  dispose(){disposed=true;restoreCursor();restoreCup();cursor.remove();style.remove();window.removeEventListener('pointermove',move);document.removeEventListener('visibilitychange',wake);for(const event of ['pointerdown','keydown','scroll','blur'])window.removeEventListener(event,wake);}
 };return api;
}

import type {WebGLRenderer,BufferGeometry,Material,Texture,Mesh} from 'three';

class DinosaurPopup extends HTMLElement {
 private abort?:AbortController;
 private observer?:IntersectionObserver;
 private resizeObserver?:ResizeObserver;
 private renderer?:WebGLRenderer;
 private near=false;
 private loading=false;
 private frame?:()=>void;
 private resizeScene?:()=>void;
 private release?:()=>void;
 private range?:HTMLInputElement;
 private progress=0;
 private scrollDirty=true;
 private motion=matchMedia('(prefers-reduced-motion: reduce)');
 connectedCallback(){
  if(this.abort)return;
  this.abort=new AbortController();const options={signal:this.abort.signal};
  this.range=this.querySelector('input') ?? undefined;
  window.addEventListener('scroll',()=>{this.scrollDirty=true;this.draw();},{...options,passive:true});
  this.range?.addEventListener('input',()=>{
   const stage=this.querySelector<HTMLElement>('.prehistoric-stage')!;
   const top=this.getBoundingClientRect().top+scrollY;
   window.scrollTo({top:top+Number(this.range!.value)/1000*Math.max(1,this.offsetHeight-stage.offsetHeight),behavior:'instant'});
   this.scrollDirty=true;this.draw();
  },options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.renderer?.setAnimationLoop(null);else this.draw();},options);
  this.motion.addEventListener('change',()=>{this.scrollDirty=true;this.resizeScene?.();this.draw();},options);
  this.observer=new IntersectionObserver(entries=>{
   this.near=entries[0].isIntersecting;
   if(this.near){void this.start();this.scrollDirty=true;this.draw();}else this.renderer?.setAnimationLoop(null);
  },{rootMargin:'250px'});this.observer.observe(this);
 }
 private draw(){if(this.frame&&this.near&&!document.hidden)this.renderer?.setAnimationLoop(this.frame);}
 private async start(){
  if(this.loading||this.renderer)return;this.loading=true;
  const lifecycle=this.abort!;
  try{
   const [T,{createDinosaurBook},{createPrehistoricForest}]=await Promise.all([import('three'),import('./dinosaur-book'),import('./prehistoric-forest')]);
   if(lifecycle.signal.aborted)return;
   const canvas=this.querySelector<HTMLCanvasElement>('[data-dinosaur-canvas]')!,stage=this.querySelector<HTMLElement>('.prehistoric-stage')!;
   const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'default'});
   renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
   const scene=new T.Scene();scene.background=new T.Color('#040c13');scene.fog=new T.Fog('#0a1c27',8,32);
   const camera=new T.PerspectiveCamera(35,1,.1,85);
   const book=createDinosaurBook(()=>this.draw()),forest=createPrehistoricForest(()=>this.draw());scene.add(forest.root,book.root);
   book.root.position.set(.10,-.46,.25);book.root.rotation.y=-.16;
   const ambient=new T.HemisphereLight('#829fb9','#24251b',.46);scene.add(ambient);
   const key=new T.SpotLight('#ffe4b5',85,18,.48,.8,2);key.position.set(-2.5,5,3);key.target.position.set(.1,0,.25);scene.add(key.target);key.castShadow=true;
   key.shadow.mapSize.set(1024,1024);key.shadow.camera.near=.5;key.shadow.camera.far=18;key.shadow.normalBias=.015;key.shadow.bias=-.0002;scene.add(key);
   const rim=new T.DirectionalLight('#779ec4',.65);rim.position.set(3,6,-8);scene.add(rim);
   const skyFill=new T.DirectionalLight('#c4d3dc',.42);skyFill.position.set(1,3,5);scene.add(skyFill);
   const volcanicLight=new T.PointLight('#ff8436',0,30,2);volcanicLight.position.set(5.8,4.4,-17);scene.add(volcanicLight);
   const warmFill=new T.DirectionalLight('#fb9052',0);warmFill.position.set(4,2,-4);scene.add(warmFill);
   let width=0,height=0,ratio=0,first=true,previousTime=0,chapter=-1;
   const chapterLabel=this.querySelector<HTMLElement>('[data-dino-chapter]')!;
   const caption=this.querySelector<HTMLElement>('[data-dino-caption]')!;
   const notes=[this.querySelector<HTMLElement>('.note-left'),this.querySelector<HTMLElement>('.note-right')];
   const noteAnchors=[new T.Vector3(-1.35,.08,-.55),new T.Vector3(1.55,.08,.8)];
   const projectedNote=new T.Vector3();
   this.resizeScene=()=>{
    const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(devicePixelRatio||1,1.75);
    if(w!==width||h!==height||dpr!==ratio){width=w;height=h;if(dpr!==ratio){ratio=dpr;renderer.setPixelRatio(ratio);}renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();forest.fit(width<700);volcanicLight.position.x=width<700?-2.7:5.8;}
    this.scrollDirty=true;this.draw();
   };
   this.resizeObserver=new ResizeObserver(()=>this.resizeScene?.());this.resizeObserver.observe(stage);
   let target=0;
   this.frame=()=>{
    if(!this.near||document.hidden||lifecycle.signal.aborted){renderer.setAnimationLoop(null);return;}
    if(this.scrollDirty){
     const rect=this.getBoundingClientRect();target=this.motion.matches?1:T.MathUtils.clamp(-rect.top/Math.max(1,this.offsetHeight-height),0,1);this.scrollDirty=false;
    }
    const now=performance.now(),dt=previousTime?Math.min(.05,(now-previousTime)/1000):.016;previousTime=now;
    this.progress=first||this.motion.matches?target:T.MathUtils.damp(this.progress,target,11,dt);
    if(Math.abs(this.progress-target)<.0001)this.progress=target;
    const p=this.progress;book.update(p);const eruption=forest.update(p,this.motion.matches,dt);
    volcanicLight.intensity=eruption*15;warmFill.intensity=eruption*.58;
    const open=T.MathUtils.smoothstep(p,.1,.75),fit=Math.max(1,1.18/camera.aspect);
    const shake=this.motion.matches?0:Math.sin(p*87)*Math.sin(p*41)*eruption*.018;
    camera.position.set((2.5-open*.65)*fit+shake,(3.3-open*.15)*fit, (7.1+open*.20)*fit);
    camera.lookAt(width<700?.20:.58,width<700?.35:.20,0);
    camera.updateMatrixWorld();book.root.updateMatrixWorld(true);
    if(width>=700)notes.forEach((note,i)=>{
     if(!note)return;
     projectedNote.copy(noteAnchors[i]);book.root.localToWorld(projectedNote);projectedNote.project(camera);
     note.style.left=`${(projectedNote.x*.5+.5)*width}px`;
     note.style.top=`${(-projectedNote.y*.5+.5)*height}px`;
    });
    renderer.render(scene,camera);
    canvas.dispatchEvent(new Event('dinosaur-render'));
    if(first){first=false;this.setAttribute('data-ready','');}
    const value=String(Math.round(p*1000));if(this.range&&this.range.value!==value)this.range.value=value;
    const next=p<.25?0:p<.68?1:2;
    if(next!==chapter){chapter=next;chapterLabel.textContent=['01 — O COMEÇO','02 — O DESPERTAR','03 — UM MUNDO VIVO'][next];caption.textContent=['Todo um mundo. Dentro de um livro.','Dobra por dobra, a história ganha vida.','Até o fundo da paisagem acordou.'][next];}
    if(p===target&&this.motion.matches){renderer.setAnimationLoop(null);previousTime=0;}
   };
   this.release=()=>{
    forest.dispose();
    renderer.setAnimationLoop(null);const geometries=new Set<BufferGeometry>(),materials=new Set<Material>(),textures=new Set<Texture>();
    scene.traverse(object=>{
     const mesh=object as Mesh;if(mesh.geometry)geometries.add(mesh.geometry);
     if(mesh.material)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])materials.add(material);
    });
    for(const material of materials){for(const value of Object.values(material))if(value?.isTexture)textures.add(value);material.dispose();}
    geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());key.shadow.map?.dispose();scene.clear();renderer.dispose();renderer.forceContextLoss();
   };
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);this.removeAttribute('data-ready');},{signal:lifecycle.signal});
   canvas.addEventListener('webglcontextrestored',()=>{first=true;this.draw();},{signal:lifecycle.signal});
   this.resizeScene();this.draw();
  }catch(error){this.removeAttribute('data-ready');this.release?.();this.renderer?.dispose();this.renderer=undefined;console.warn('A experiência pop-up está usando a imagem de apoio.',error);}
  finally{this.loading=false;}
 }
 disconnectedCallback(){
  this.abort?.abort();this.abort=undefined;this.observer?.disconnect();this.resizeObserver?.disconnect();this.release?.();this.release=undefined;this.renderer=undefined;this.frame=undefined;this.resizeScene=undefined;this.removeAttribute('data-ready');
 }
}
if(!customElements.get('dinosaur-popup'))customElements.define('dinosaur-popup',DinosaurPopup);

import {disposeObjectResources as disposeTree,freezeLocalTransforms,instanceStaticMeshes} from './scene-optimization';
import * as T from 'three';
import {createGLTFLoader} from './gltf-loader';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {createWizardArchitecture} from './wizard-architecture';
import {replica,createBanners} from './wizard-details';


class MagicScene extends HTMLElement{
 private stop?:()=>void;
 private syncLoop?:()=>void;
 connectedCallback(){
  if(this.stop)return;
  let alive=true,visible=false,started=false,initCleanup=()=>{};
  const start=()=>{if(started)return;started=true;initCleanup=this.initialize(()=>alive,()=>visible);};
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)start();this.syncLoop?.();},{rootMargin:'0px'});observer.observe(this);
  this.stop=()=>{alive=false;observer.disconnect();initCleanup();};
 }
 private initialize(alive:()=>boolean,visible:()=>boolean){
  const canvas=this.querySelector('canvas');if(!canvas)return()=>{};
  let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}catch{this.dataset.error='webgl';return()=>{};}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();scene.background=new T.Color('#373a3b');scene.fog=new T.Fog('#55534b',16,40);
  const architecture=createWizardArchitecture();instanceStaticMeshes(architecture);freezeLocalTransforms(architecture);scene.add(architecture);
  const camera=new T.PerspectiveCamera(39,1,.1,60);camera.position.set(0,2.45,9);camera.lookAt(0,1.65,0);
  scene.add(new T.HemisphereLight('#ced5dc','#6b5038',.95));
  const moon=new T.DirectionalLight('#c2d4e3',.45);moon.position.set(1,7,-6);scene.add(moon);
  const key=new T.SpotLight('#ffe1b2',95,22,1.05,1,2);key.position.set(-3,5,4);key.target.position.set(0,0,0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.018;key.shadow.bias=-.0001;scene.add(key,key.target);
  const warm=new T.PointLight('#ffb354',22,10,2);warm.position.set(3,2.2,1);scene.add(warm);
  const fill=new T.DirectionalLight('#f2e9db',.42);fill.position.set(0,3,8);scene.add(fill);
  const windowLight=new T.SpotLight('#e1e6dc',150,28,1.05,1,2);windowLight.position.set(-5.8,4,-5);windowLight.target.position.set(2,-1.5,-10);windowLight.castShadow=true;windowLight.shadow.mapSize.set(1024,1024);windowLight.shadow.normalBias=.018;scene.add(windowLight,windowLight.target);
  // Broad window sources reveal grain and brass without a hard frontal shine.
  RectAreaLightUniformsLib.init();
  for(const z of [-3.7,-8.95,-14.2]){
   const daylight=new T.RectAreaLight('#dbe5e8',2.8,2.5,3.7);daylight.position.set(-5.8,2.35,z);daylight.lookAt(0,.3,z+.8);scene.add(daylight);
   const bounce=new T.RectAreaLight('#eac8a0',.85,2.5,3.7);bounce.position.set(5.8,2.35,z);bounce.lookAt(0,.3,z+.8);scene.add(bounce);
  }
  const tableCandleLight=new T.PointLight('#ffcb81',5,3.5,2);tableCandleLight.position.set(-3.3,1.04,1);scene.add(tableCandleLight);
  const candlePools=[-3,-8,-13].map(z=>{const light=new T.PointLight('#ffcf91',11,8,2);light.position.set(0,3.4,z);scene.add(light);return light;});
  const skyCanvas=document.createElement('canvas');skyCanvas.width=512;skyCanvas.height=512;const ctx=skyCanvas.getContext('2d')!;
  const sky=ctx.createLinearGradient(0,0,0,512);sky.addColorStop(0,'#18253f');sky.addColorStop(.6,'#69708b');sky.addColorStop(1,'#bd9485');ctx.fillStyle=sky;ctx.fillRect(0,0,512,512);
  for(let i=0;i<75;i++){ctx.fillStyle=`rgba(241,235,209,${.15+(i%5)*.13})`;ctx.fillRect((i*137)%512,(i*59)%310,1,1);}
  const skyTexture=new T.CanvasTexture(skyCanvas);skyTexture.colorSpace=T.SRGBColorSpace;
  const skyPlane=new T.Mesh(new T.PlaneGeometry(25,18),new T.MeshBasicMaterial({map:skyTexture,fog:false}));skyPlane.position.set(0,5,-29);scene.add(skyPlane);
  const castle=new T.MeshStandardMaterial({color:'#1c2639',roughness:1});
  const crestMap=new T.TextureLoader().load(import.meta.env.BASE_URL+'models/harry-potter/hogwarts-crest.png');crestMap.colorSpace=T.SRGBColorSpace;crestMap.anisotropy=4;
  const banners=createBanners(crestMap);scene.add(banners.root);
  for(let i=0;i<9;i++){
   const height=2+(i*7%5)*.55,x=(i-4)*.7;
   const tower=new T.Mesh(new T.CylinderGeometry(.23,.32,height,8),castle);tower.position.set(x,height*.5-.4,-25+(i%3)*.5);scene.add(tower);
   const roof=new T.Mesh(new T.ConeGeometry(.4,1.4,8),castle);roof.position.set(x,height+.3,tower.position.z);scene.add(roof);
   const windowMaterial=new T.MeshBasicMaterial({color:'#e8bb71'});
   for(let j=0;j<3;j++){const pane=new T.Mesh(new T.PlaneGeometry(.05,.12),windowMaterial);pane.position.set(x,height*.3+j*.38,tower.position.z+.31);scene.add(pane);}
  }
  createGLTFLoader().load(import.meta.env.BASE_URL+'models/harry-potter/wizard-hall.glb',gltf=>{
   if(!alive()){disposeTree(gltf.scene);return;}
   gltf.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m instanceof T.MeshStandardMaterial){m.envMapIntensity=.5;if(!/brass|gold|metal/i.test(m.name)){m.metalness=Math.min(m.metalness,.15);m.roughness=Math.max(m.roughness,.65);}}for(const v of Object.values(m))if(v instanceof T.Texture)v.anisotropy=4;}}});
   gltf.scene.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial){
    if(m.name==='Weathered limestone'){m.color.set('#8c7764');m.roughness=.96;}
    if(m.name==='Scene_-_Root'){m.color.set('#563c28');m.roughness=.95;}
   }});
   gltf.scene.traverse(o=>{if(/^(Embroidered|Ashlar|Gothic|Column|Arch|Window|Hall.floor|House.banner|Gold.braid)/i.test(o.name))o.visible=false;});
   let table:T.Object3D|undefined,books:T.Object3D|undefined,books2:T.Object3D|undefined,candle:T.Object3D|undefined;
   gltf.scene.traverse(o=>{if(/^Table.orientation/i.test(o.name))table=o;if(/^occult-books/i.test(o.name))books=o;if(/^books-magnifier/i.test(o.name))books2=o;if(/^candle[._]?glb$/i.test(o.name))candle=o;});
   const furniture=new T.Group();scene.add(furniture);
   if(table&&books&&books2){for(let row=0;row<4;row++)for(const x of [-3.45,0,3.45]){
    const z=-5-row*2.8,desk=replica(table,2.55,true);desk.position.set(x,-.68,z);furniture.add(desk);
    const stack=replica(row%2?books:books2,.72);stack.position.set(x-.48,-.66,z);stack.rotation.y=(row%3-.8)*.13;furniture.add(stack);
    const second=replica(row%2?books2:books,.52);second.position.set(x+.6,-.66,z+.12);second.rotation.y=.3;furniture.add(second);
   }}
   if(candle){candles.forEach(({g,f},i)=>{const detailed=replica(candle!, .48+(i%3)*.045);freezeLocalTransforms(detailed);g.add(detailed);f.position.y=.56+(i%3)*.045;});}
   instanceStaticMeshes(furniture);freezeLocalTransforms(furniture);
   instanceStaticMeshes(gltf.scene);freezeLocalTransforms(gltf.scene);scene.add(gltf.scene);this.dataset.ready='';this.syncLoop?.();
  },undefined,error=>{this.dataset.error='model';console.error('Unable to load wizard hall',error);});
  const flameCanvas=document.createElement('canvas');flameCanvas.width=64;flameCanvas.height=64;const fc=flameCanvas.getContext('2d')!;
  const flame=fc.createRadialGradient(32,32,0,32,32,32);flame.addColorStop(0,'#fff9dd');flame.addColorStop(.18,'#ffe0a0');flame.addColorStop(.42,'#ffad4266');flame.addColorStop(1,'#ff850000');fc.fillStyle=flame;fc.fillRect(0,0,64,64);
  const flameMap=new T.CanvasTexture(flameCanvas);flameMap.colorSpace=T.SRGBColorSpace;
  const candles=Array.from({length:17},(_,i)=>{const g=new T.Group();
   const f=new T.Sprite(new T.SpriteMaterial({map:flameMap,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));f.position.y=.29;f.scale.set(.2,.37,1);g.add(f);
   g.position.set(((i*13)%19-9)*.46,2.5+((i*7)%11)*.24,-1.5-(i%4)*.7);scene.add(g);return {g,f,y:g.position.y};});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');let time=0,last=0,scrollTarget=0,scrollCurrent=0;
  const section=this.closest<HTMLElement>('.wizard-hall')!,stage=this.closest<HTMLElement>('.wizard-sticky')!;
  const onScroll=()=>{const rect=section.getBoundingClientRect();const run=Math.max(1,section.offsetHeight-stage.offsetHeight);scrollTarget=T.MathUtils.clamp(-rect.top/run,0,1);};
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();
  let width=0,height=0;
  const resize=()=>{const w=this.clientWidth,h=this.clientHeight;if(!w||!h||w===width&&h===height)return;width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.z=w<700?12:9;camera.updateProjectionMatrix();};const ro=new ResizeObserver(resize);ro.observe(this);resize();
  const fixed=new URLSearchParams(location.search).get('magicTime');
  const basePoint=new T.Vector3();let bookCameraY='';
  const frame=(now:number)=>{if(!visible()||document.hidden){last=0;return;}const dt=last?Math.min((now-last)/1000,.05):0;last=now;if(!motion.matches)time+=dt;const t=fixed!==null?Number(fixed)||0:time;
   scrollCurrent=T.MathUtils.lerp(scrollCurrent,motion.matches?0:scrollTarget,1-Math.exp(-4*dt));
   // Same pinned descent and dolly as the Midnight Library, scaled to this room.
   const ratio=(width<700?12:9)/3.5;
   camera.position.set(0,2.45+T.MathUtils.lerp(.24,-.18,scrollCurrent)*ratio,(width<700?12:9)+T.MathUtils.lerp(.15,-.1,scrollCurrent)*ratio);camera.lookAt(0,1.65,0);
   // Keep the HTML reader resting on its 3D presentation base during the dolly.
   camera.updateMatrixWorld();basePoint.set(0,.15,.4).project(camera);
   const nextBookCameraY=`${(1-basePoint.y)*height*.5-height*.81}px`;
   if(bookCameraY!==nextBookCameraY){bookCameraY=nextBookCameraY;stage.style.setProperty('--book-camera-y',bookCameraY);}
   banners.update(motion.matches?0:t);
   candles.forEach(({g,f,y},i)=>{g.position.y=y+(motion.matches?0:Math.sin(t*.6+i*2.1)*.06);g.rotation.z=motion.matches?0:Math.sin(t*.4+i)*.025;f.scale.x=.2+(motion.matches?0:Math.sin(t*5+i)*.015);});warm.intensity=14+(motion.matches?0:Math.sin(t*3)*.35);
   candlePools.forEach((light,i)=>{light.intensity=11+(motion.matches?0:.35*Math.sin(t*2.7+i));});renderer.render(scene,camera);
  };
  let running=false;
  this.syncLoop=()=>{const active=alive()&&visible()&&!document.hidden;if(active===running)return;running=active;last=0;renderer.setAnimationLoop(active?frame:null);};
  document.addEventListener('visibilitychange',this.syncLoop);this.syncLoop();
  return()=>{if(this.syncLoop)document.removeEventListener('visibilitychange',this.syncLoop);this.syncLoop=undefined;renderer.setAnimationLoop(null);window.removeEventListener('scroll',onScroll);ro.disconnect();key.shadow.map?.dispose();windowLight.shadow.map?.dispose();disposeTree(scene);renderer.dispose();};
 }
 disconnectedCallback(){this.stop?.();this.stop=undefined;}
}
if(!customElements.get('magic-scene'))customElements.define('magic-scene',MagicScene);

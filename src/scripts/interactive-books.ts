import {disposeObjectResources as releaseTree} from './scene-optimization';
import {createLibraryReaderTransfer} from './library-reader-transfer';
import type {createMidnightLibrary} from './midnight-library';
import { addSpine, addOriginalBack, createShelf, shelfX, shelfOrder, shelfDepthScale, shelfSpan } from './library-shelf';
import {
  ACESFilmicToneMapping, Light, PCFShadowMap, RectAreaLight, CanvasTexture, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh,
  MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, PMREMGenerator, Raycaster, Scene,
  SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
  type Material, type Object3D, type Texture, type WebGLRenderTarget,
} from 'three';
import {createGLTFLoader} from './gltf-loader';
import { createCoverFinish } from './cover-finish';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

type Book={id:string;root:Object3D;cover:Object3D;home:Vector3;roll:number;yaw:number;emissiveMaterials:MeshStandardMaterial[]};
type Gesture={id:number;x:number;y:number;hit:string|null;started:boolean;yaw:number;pitch:number;touch:boolean};


class InteractiveBooks extends HTMLElement {
  private abort?:AbortController;
  private renderer?:WebGLRenderer;
  private scene=new Scene();
  private camera:OrthographicCamera|PerspectiveCamera=new OrthographicCamera(-1.25,1.25,.8,-.8,.01,20);
  private environment?:WebGLRenderTarget;
  private keyLight?:DirectionalLight;
  private lightTarget=new Vector3(-2,3,4);
  private model?:Group;
  private retired:Material[]=[];
  private books:Book[]=[];
  private stage!:HTMLElement;
  private canvas!:HTMLCanvasElement;
  private resizeObserver?:ResizeObserver;
  private visibility?:IntersectionObserver;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private active='meia-noite';
  private ids:string[]=[];
  private inspect=false;
  private parallax=false;
  private shelf?:Group;
  private shelfBooks:Object3D[]=[];
  private pickRoots:Object3D[]=[];
  private dayLights:Light[]=[];
  private viewportWidth=1;
  private pixelsPerUnit=1;
  private renderWidth=0;
  private renderHeight=0;
  private renderPixelRatio=0;
  private heroAnchor=0;
  private shelfAnchor=0;
  private nightAnchor=0;
  private nightTop=100000;
  private nightBottom=100000;
  private shelfCameraProgress=0;
  private nightCameraProgress=0;
  private shelfProgress=0;
  private scrollDirty=true;
  private firstRender=true;
  private measureScroll?:()=>void;
  private shelfHover=-1;
  private shelfSelected=-1;
  private shelfYaw=-.18;
  private shelfPitch=0;
  private midnightProgress=0;
  private midnightTravel=0;
  private midnightDark=false;
  private curtainClosure=0;
  private pendantOff=false;
  private readingOff=false;
  private pendantDim=0;
  private readingDim=0;
  private readerTransfer?:ReturnType<typeof createLibraryReaderTransfer>;
  private libraryRoom?:ReturnType<typeof createMidnightLibrary>;
  private libraryLoading=false;
  private midnightYaw=-.18;
  private midnightPitch=0;
  private parallaxTarget=new Vector2();
  private targetYaw=0;
  private targetPitch=0;
  private zoom=1;
  private opening=false;
  private readerOpened=false;
  private hover:string|null=null;
  private gesture:Gesture|null=null;
  private raycaster=new Raycaster();
  private pointer=new Vector2();
  private visible=true;
  private ready=false;
  private loading=false;
  private frame=0;
  private lastTime=0;

  connectedCallback(){
    if(this.abort)return;
    this.abort=new AbortController();const options={signal:this.abort.signal};
    window.addEventListener('folioartworkready',()=>this.draw(),options);
    this.ids=Array.from(this.querySelectorAll<HTMLElement>('[data-book-select]'),b=>b.dataset.bookSelect!);
    this.active=this.querySelector<HTMLElement>('[data-book-select][aria-pressed="true"]')?.dataset.bookSelect||this.ids[0];
    this.addEventListener('bookreaderclose',()=>this.reset(),options);
    this.stage=this.querySelector('.ib-stage')!;this.canvas=this.querySelector('canvas')!;
    this.parallax=this.hasAttribute('data-parallax');
    if(this.parallax){
      this.camera=new PerspectiveCamera(26,1,.01,40);
      this.camera.position.set(0,0,3.5);
      this.connectParallax(options);
    }else{
    this.querySelectorAll<HTMLButtonElement>('[data-book-select]').forEach(button=>button.addEventListener('click',()=>this.select(button.dataset.bookSelect!),options));
    this.querySelector('[data-cover-toggle]')!.addEventListener('click',()=>this.toggleCover(),options);
    this.querySelector('[data-reset-view]')!.addEventListener('click',()=>this.reset(),options);
    this.querySelectorAll<HTMLButtonElement>('[data-rotate]').forEach(button=>button.addEventListener('click',()=>{this.inspect=true;this.targetYaw+=Number(button.dataset.rotate)*Math.PI/6;this.draw();},options));
    this.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{this.inspect=true;this.zoom=MathUtils.clamp(this.zoom+Number(button.dataset.zoom)*.15,.85,1.45);this.updateControls();this.draw();},options));
    this.canvas.addEventListener('pointerdown',event=>{
      if(!this.ready||event.button!==0||!event.isPrimary)return;
      this.gesture={id:event.pointerId,x:event.clientX,y:event.clientY,hit:this.pick(event),started:false,yaw:this.targetYaw,pitch:this.targetPitch,touch:event.pointerType!=='mouse'};
    },options);
    this.canvas.addEventListener('pointermove',event=>{
      if(this.ready&&event.pointerType==='mouse'){
        const bounds=this.canvas.getBoundingClientRect();
        this.lightTarget.set(-2+4*((event.clientX-bounds.left)/bounds.width-.5),3-2*((event.clientY-bounds.top)/bounds.height-.5),4);
        this.draw();
      }
      const g=this.gesture;
      if(!g){if(event.pointerType==='mouse'){const next=this.pick(event);if(next!==this.hover){this.hover=next;this.draw();}}return;}
      if(g.id!==event.pointerId)return;
      const dx=event.clientX-g.x,dy=event.clientY-g.y;
      if(!g.started){
        if(g.touch&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){this.gesture=null;return;}
        if(Math.hypot(dx,dy)<6)return;
        if(!g.hit){this.gesture=null;return;}
        this.select(g.hit);g.yaw=this.targetYaw;g.pitch=this.targetPitch;
        g.started=true;this.canvas.setPointerCapture(event.pointerId);
      }
      this.targetYaw=g.yaw+dx*.009;
      this.targetPitch=MathUtils.clamp(g.pitch+dy*.005,-.55,.55);
      this.draw();
    },options);
    this.canvas.addEventListener('pointerup',event=>{
      const g=this.gesture;if(!g||g.id!==event.pointerId)return;
      if(!g.started&&g.hit)this.select(g.hit);
      this.endGesture();
    },options);
    this.canvas.addEventListener('pointercancel',()=>this.endGesture(),options);
    this.canvas.addEventListener('lostpointercapture',()=>{this.gesture=null;},options);
    this.canvas.addEventListener('pointerleave',()=>{this.lightTarget.set(-2,3,4);this.hover=null;if(!this.gesture?.started)this.gesture=null;this.draw();},options);
    this.canvas.addEventListener('keydown',event=>{
      if(!this.ready||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Home','+','-'].includes(event.key))return;
      event.preventDefault();this.inspect=true;
      if(event.key==='ArrowLeft')this.targetYaw-=.2;
      if(event.key==='ArrowRight')this.targetYaw+=.2;
      if(event.key==='ArrowUp')this.targetPitch=Math.max(-.55,this.targetPitch-.12);
      if(event.key==='ArrowDown')this.targetPitch=Math.min(.55,this.targetPitch+.12);
      if(event.key==='Enter'||event.key===' ')this.toggleCover();
      if(event.key==='Home')this.reset();
      if(event.key==='+')this.zoom=Math.min(1.45,this.zoom+.15);
      if(event.key==='-')this.zoom=Math.max(.85,this.zoom-.15);
      this.updateControls();this.draw();
    },options);
    }
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.ready=false;this.endGesture();this.fallback();},options);
    this.canvas.addEventListener('webglcontextrestored',()=>{if(this.model){this.ready=true;this.showCanvas();this.draw();}},options);
    this.reduced.addEventListener('change',()=>{this.parallaxTarget.set(0,0);this.lightTarget.set(-2,3,4);this.draw();},options);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0;}else this.draw();},options);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.stage);
    if('IntersectionObserver' in window){
      this.visibility=new IntersectionObserver(entries=>{
        this.visible=entries[0].isIntersecting;
        if(this.visible){void this.start();this.draw();}
        else{cancelAnimationFrame(this.frame);this.frame=0;}
      },{rootMargin:'180px'});this.visibility.observe(this.parallax ? document.querySelector('main')! : this);
    }else void this.start();
    this.updateControls();
  }

  private connectParallax(options:{signal:AbortSignal}){
    const destination=document.querySelector<HTMLElement>('.shelf-destination');
    if(destination){
      const midnight=document.querySelector<HTMLElement>('.midnight-destination');
      const room=midnight?.closest<HTMLElement>('.midnight-sticky');
      const shelfSection=destination.closest<HTMLElement>('.library-shelf')!;
      const shelfPanel=destination.closest<HTMLElement>('.shelf-sticky')!;
      const nightSection=room?.closest<HTMLElement>('.midnight-room');
      this.measureScroll=()=>{
        const origin=this.stage.getBoundingClientRect(),target=destination.getBoundingClientRect();
        const midnightRect=midnight?.getBoundingClientRect();
        const roomTop=room?.getBoundingClientRect().top??innerHeight;
        const shelfBounds=shelfSection.getBoundingClientRect();
        const nightBounds=nightSection?.getBoundingClientRect();
        this.nightTop=nightBounds?.top??innerHeight;this.nightBottom=nightBounds?.bottom??innerHeight;
        const pinTop=57;
        const shelfRun=Math.max(1,shelfSection.offsetHeight-shelfPanel.offsetHeight);
        const nightRun=Math.max(1,(nightSection?.offsetHeight??0)-(room?.offsetHeight??0));
        this.shelfCameraProgress=MathUtils.clamp((pinTop-shelfBounds.top)/shelfRun,0,1);
        this.nightCameraProgress=nightBounds?MathUtils.clamp(-nightBounds.top/nightRun,0,1):0;
        const pixelsPerUnit=this.worldPixels();
        this.heroAnchor=(innerHeight/2-origin.top-origin.height/2)/pixelsPerUnit;
        this.shelfAnchor=(innerHeight/2-target.top-target.height/2)/pixelsPerUnit;
        this.nightAnchor=midnightRect?(innerHeight/2-midnightRect.top-midnightRect.height/2)/pixelsPerUnit:0;
        const p=MathUtils.clamp((innerHeight*.85-shelfBounds.top)/Math.max(1,innerHeight*.85-pinTop),0,1);
        this.shelfProgress=this.reduced.matches ? (p>.5?1:0) : p;
        this.toggleAttribute('data-shelved',this.shelfProgress>.97);
        this.toggleAttribute('data-transitioning',p>.01&&p<.99);
        this.canvas.tabIndex=this.shelfProgress>.97?0:-1;
        if(this.shelfProgress<.8)this.shelfSelected=-1;
        const nextDistance=midnightRect?midnightRect.top-target.top:0;
        // Start pulling during the final 45% of the shelf pin, while it is fully visible.
        // The existing pull-first trajectory still clears the board before descending.
        const departure=innerHeight+shelfRun*.45;
        const next=nightBounds?MathUtils.clamp((departure-nightBounds.top)/Math.max(1,departure-pinTop),0,1):0;
        this.midnightProgress=this.reduced.matches?(next>.5?1:0):next;
        const travelBlend=this.midnightProgress*this.midnightProgress*(3-2*this.midnightProgress);
        this.midnightTravel=nextDistance*travelBlend;
        this.toggleAttribute('data-midnight',this.midnightProgress>.95);
        if(this.midnightProgress>.01)this.shelfSelected=-1;
        this.stage.style.transform="none";
        // The viewport canvas must stop at this chapter's bottom edge.
        const chapterBottom=nightBounds?.bottom??innerHeight;
        this.canvas.style.clipPath=`inset(${this.midnightProgress>.95?0:57}px 0 ${Math.max(0,innerHeight-chapterBottom)}px 0)`;
        this.canvas.style.visibility=chapterBottom<=0?'hidden':'visible';
        this.canvas.style.pointerEvents=this.shelfProgress>.97&&target.bottom>57||this.midnightProgress>.95&&(midnightRect?.bottom??0)>57?"auto":"none";
      };
      const scroll=()=>{this.scrollDirty=true;this.draw();};
      window.addEventListener('scroll',scroll,{...options,passive:true});
      window.addEventListener('resize',()=>{this.resize();scroll();},options);
      this.reduced.addEventListener('change',scroll,options);
      void document.fonts.ready.then(()=>{if(!options.signal.aborted){this.resize();scroll();}});
      window.addEventListener('pageshow',scroll,options);
      document.querySelectorAll<HTMLElement>('[data-shelf-book]').forEach((button,index)=>{
        const enter=()=>{this.shelfHover=index;this.draw();};
        const leave=()=>{this.shelfHover=-1;this.draw();};
        button.addEventListener('pointerenter',enter,options);button.addEventListener('focus',enter,options);
        button.addEventListener('pointerleave',leave,options);button.addEventListener('blur',leave,options);
      });
      const choose=()=>{if(this.shelfHover<0){this.shelfSelected=-1;this.draw();return;}
        if(this.shelfSelected===this.shelfHover){document.querySelector<HTMLButtonElement>(`[data-detail="${shelfOrder[this.shelfHover]}"]`)?.click();}
        else {this.shelfSelected=this.shelfHover;this.shelfYaw=-.18;this.shelfPitch=0;}this.draw();
      };
      this.canvas.setAttribute('aria-label','Estante 3D. Passe o cursor para explorar os materiais. Clique para retirar um livro. Arraste para girar e inclinar; clique novamente para conhecer. Setas selecionam; Enter retira; Escape devolve.');
      this.canvas.setAttribute('role','group');
      this.canvas.addEventListener('pointermove',event=>{
        if(this.shelfProgress<.97||this.midnightProgress>.05)return;
        const bounds=this.canvas.getBoundingClientRect(),x=(event.clientX-bounds.left)/bounds.width-.5,y=(event.clientY-bounds.top)/bounds.height-.5;
        if(!this.reduced.matches)this.lightTarget.set(-2+x*3,3-y,4);
        const id=this.pick(event);this.shelfHover=id?shelfOrder.indexOf(id):-1;this.canvas.style.cursor=id?(this.shelfSelected===shelfOrder.indexOf(id)?'grab':'pointer'):'default';this.draw();
      },options);
      this.canvas.addEventListener('pointerleave',()=>{this.shelfHover=-1;this.lightTarget.set(-2,3,4);this.draw();},options);
      let down:{id:number;x:number;y:number;yaw:number;pitch:number;book:number;dragged:boolean}|undefined;
      this.canvas.addEventListener('pointerdown',e=>{
        if(e.button!==0||!e.isPrimary||this.shelfProgress<.97||this.midnightProgress>.05)return;
        const hit=this.pick(e);
        down={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.shelfYaw,pitch:this.shelfPitch,book:hit?shelfOrder.indexOf(hit):-1,dragged:false};
      },options);
      this.canvas.addEventListener('pointermove',e=>{
        if(!down||down.id!==e.pointerId||down.book<0)return;
        const dx=e.clientX-down.x,dy=e.clientY-down.y;
        if(!down.dragged){
          if(e.pointerType!=='mouse'&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){down=undefined;return;}
          if(Math.hypot(dx,dy)<6)return;
          if(this.shelfSelected!==down.book){this.shelfSelected=down.book;down.yaw=-.18;down.pitch=0;}
          down.dragged=true;this.canvas.setPointerCapture(e.pointerId);
        }
        this.shelfYaw=down.yaw+dx*.009;this.shelfPitch=MathUtils.clamp(down.pitch+dy*.003,-.45,.45);
        this.canvas.style.cursor='grabbing';this.draw();
      },options);
      const finishShelfDrag=()=>{const id=down?.id;down=undefined;if(id!==undefined&&this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);this.canvas.style.cursor=this.shelfSelected>=0?'grab':'pointer';};
      this.canvas.addEventListener('pointerup',e=>{
        if(!down||down.id!==e.pointerId)return;
        if(!down.dragged&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<7&&this.midnightProgress<.05){const id=this.pick(e);this.shelfHover=id?shelfOrder.indexOf(id):-1;choose();}
        finishShelfDrag();
      },options);
      this.canvas.addEventListener('pointercancel',finishShelfDrag,options);
      this.canvas.addEventListener('lostpointercapture',()=>{down=undefined;},options);
      this.canvas.addEventListener('keydown',e=>{
        if(this.shelfProgress<.97||this.midnightProgress>.05||!['ArrowLeft','ArrowRight','Enter','Escape',' '].includes(e.key))return;e.preventDefault();
        if(e.key==='ArrowRight')this.shelfHover=(this.shelfHover+1)%shelfOrder.length;
        if(e.key==='ArrowLeft')this.shelfHover=(this.shelfHover-1+shelfOrder.length)%shelfOrder.length;
        if(e.key==='Enter'||e.key===' ')choose();if(e.key==='Escape')this.shelfSelected=-1;this.draw();
      },options);
      requestAnimationFrame(scroll);
    }
    const room=document.querySelector<HTMLElement>('.midnight-room');
    const lightButton=document.querySelector<HTMLButtonElement>('[data-midnight-light]');
    let cordStart:number|undefined;
    let cordDistance=0;
    let ignoreCordClick=false;
    const toggleCurtains=()=>{
      if(!lightButton)return;
      this.midnightDark=!this.midnightDark;room?.toggleAttribute('data-dark',this.midnightDark);
      lightButton.setAttribute('aria-pressed',String(this.midnightDark));
      const action=this.midnightDark?'abrir':'fechar';
      lightButton.setAttribute('aria-label',`Puxe para ${action} as cortinas`);
      lightButton.title=`Puxe ou clique para ${action} as cortinas`;
      this.draw();
    };
    lightButton?.addEventListener('click',()=>{
      if(ignoreCordClick){ignoreCordClick=false;return;}
      toggleCurtains();
    },options);
    lightButton?.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      ignoreCordClick=false;cordStart=e.clientY;cordDistance=0;
      lightButton.setPointerCapture(e.pointerId);
      lightButton.classList.add('is-pulling');
    },options);
    lightButton?.addEventListener('pointermove',e=>{
      if(cordStart===undefined)return;
      cordDistance=Math.max(0,Math.min(65,e.clientY-cordStart));
      lightButton.style.setProperty('--pull',`${cordDistance}px`);
    },options);
    const releaseCord=(e:PointerEvent)=>{
      if(cordStart===undefined)return;
      if(e.type!=='pointercancel'&&cordDistance>22){toggleCurtains();ignoreCordClick=true;}
      cordStart=undefined;cordDistance=0;
      lightButton?.style.setProperty('--pull','0px');
      lightButton?.classList.remove('is-pulling');
      if(lightButton?.hasPointerCapture(e.pointerId))lightButton.releasePointerCapture(e.pointerId);
    };
    lightButton?.addEventListener('pointerup',releaseCord,options);
    lightButton?.addEventListener('pointercancel',releaseCord,options);
    for(const source of ['pendant','reading'] as const){
      const button=room?.querySelector<HTMLButtonElement>(`[data-room-light="${source}"]`);
      button?.addEventListener('click',()=>{
        const off=source==='pendant'?(this.pendantOff=!this.pendantOff):(this.readingOff=!this.readingOff);
        button.setAttribute('aria-pressed',String(off));
        button.setAttribute('aria-label',`${off?'Ligar':'Desligar'} ${source==='pendant'?'lustre':'abajur'}`);
        this.draw();
      },options);
    }
    let pullingCord=false;
    const cordRay=(e:PointerEvent)=>{
      const rect=this.canvas.getBoundingClientRect();
      this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
      this.raycaster.setFromCamera(this.pointer,this.camera);
      return this.raycaster;
    };
    this.canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.midnightProgress<.95)return;
      pullingCord=this.libraryRoom?.cords.start(cordRay(e),this.camera)??false;
      if(!pullingCord)return;
      e.stopImmediatePropagation();e.preventDefault();this.canvas.setPointerCapture(e.pointerId);this.canvas.style.cursor='grabbing';this.draw();
    },{...options,capture:true});
    this.canvas.addEventListener('pointermove',e=>{
      if(!pullingCord)return;
      e.stopImmediatePropagation();e.preventDefault();this.libraryRoom?.cords.move(cordRay(e));this.draw();
    },{...options,capture:true});
    const release3dCord=(e:PointerEvent)=>{
      if(!pullingCord)return;
      e.stopImmediatePropagation();
      const id=this.libraryRoom?.cords.end(e.type==='pointercancel');
      pullingCord=false;
      if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);
      if(id==='curtain')toggleCurtains();
      if(id==='pendant')this.pendantOff=!this.pendantOff;
      if(id==='reading')this.readingOff=!this.readingOff;
      if(id&&id!=='curtain'){
        const button=room?.querySelector<HTMLButtonElement>(`[data-room-light="${id}"]`);
        const off=id==='pendant'?this.pendantOff:this.readingOff;
        button?.setAttribute('aria-pressed',String(off));
        button?.setAttribute('aria-label',`${off?'Ligar':'Desligar'} ${id==='pendant'?'lustre':'abajur'}`);
      }
      this.canvas.style.cursor='grab';this.draw();
    };
    this.canvas.addEventListener('pointerup',release3dCord,{...options,capture:true});
    this.canvas.addEventListener('pointercancel',release3dCord,{...options,capture:true});
    let midnightDrag:{id:number;x:number;y:number;yaw:number;pitch:number}|undefined;
    this.canvas.addEventListener('pointerdown',e=>{if(this.midnightProgress<.95||e.button!==0)return;midnightDrag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.midnightYaw,pitch:this.midnightPitch};},options);
    this.canvas.addEventListener('pointermove',e=>{
      if(!midnightDrag||e.pointerId!==midnightDrag.id)return;
      const dx=e.clientX-midnightDrag.x,dy=e.clientY-midnightDrag.y;
      if(e.pointerType!=='mouse'&&Math.abs(dy)>Math.abs(dx)&&!this.canvas.hasPointerCapture(e.pointerId)){midnightDrag=undefined;return;}
      if(Math.abs(dx)>5)this.canvas.setPointerCapture(e.pointerId);
      this.midnightYaw=midnightDrag.yaw+dx*.009;this.midnightPitch=MathUtils.clamp(midnightDrag.pitch+dy*.003,-.35,.35);this.draw();
    },options);
    const stopDrag=()=>{if(midnightDrag&&this.canvas.hasPointerCapture(midnightDrag.id))this.canvas.releasePointerCapture(midnightDrag.id);midnightDrag=undefined;};
    this.canvas.addEventListener('pointerup',stopDrag,options);this.canvas.addEventListener('pointercancel',stopDrag,options);
    this.canvas.addEventListener('dblclick',()=>{if(this.midnightProgress>.95){this.midnightYaw=-.18;this.midnightPitch=0;this.draw();}},options);
    this.canvas.addEventListener('keydown',e=>{if(this.midnightProgress<.95||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home'){this.midnightYaw=-.18;this.midnightPitch=0;}else this.midnightYaw+=e.key==='ArrowLeft'?-.2:.2;this.draw();},options);
    // Track the whole hero so the composition responds before the cursor reaches a book.
    const area=this.closest<HTMLElement>('.hero')||this;
    area.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||this.reduced.matches||this.shelfProgress>.9)return;
      const bounds=area.getBoundingClientRect();
      const x=MathUtils.clamp((event.clientX-bounds.left)/Math.max(1,bounds.width)*2-1,-1,1);
      const y=MathUtils.clamp((event.clientY-bounds.top)/Math.max(1,bounds.height)*2-1,-1,1);
      this.parallaxTarget.set(x,y);
      this.lightTarget.set(-2+x*2.4,3-y*1.5,4);
      this.draw();
    },{...options,passive:true});
    const settle=()=>{this.parallaxTarget.set(0,0);this.lightTarget.set(-2,3,4);this.draw();};
    area.addEventListener('pointerleave',settle,options);
    window.addEventListener('blur',settle,options);
  }

  private async start(){
    if(this.ready||this.loading||!this.abort)return;
    this.loading=true;const signal=this.abort.signal;
    try{
      this.renderer=new WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,powerPreference:'default'});this.renderer.localClippingEnabled=true;
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=PCFShadowMap;
      this.renderer.outputColorSpace=SRGBColorSpace;this.renderer.toneMapping=ACESFilmicToneMapping;this.renderer.toneMappingExposure=1;this.renderer.setClearColor(0,0);
      this.renderer.debug.onShaderError=()=>{this.ready=false;this.fallback();};
      const room=new RoomEnvironment(),pmrem=new PMREMGenerator(this.renderer);
      try{this.environment=pmrem.fromScene(room,.05);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.38;}
      finally{room.dispose();pmrem.dispose();}
      this.scene.add(new HemisphereLight(0xfffbf4,0x5b493b,.65));
      const key=this.keyLight=new DirectionalLight(0xfff8ec,2.1);key.position.set(-2,3,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=4;key.shadow.bias=-.00015;key.shadow.camera.left=-3;key.shadow.camera.right=3;key.shadow.camera.top=3;key.shadow.camera.bottom=-3;key.shadow.normalBias=.0015;this.scene.add(key);
      const fill=new DirectionalLight(0xe9f1ff,.45);fill.position.set(3,1,3);this.scene.add(fill);
      RectAreaLightUniformsLib.init();
      const softbox=new RectAreaLight(0xfff9ee,2.4,3,4);softbox.position.set(-2,2,3);softbox.lookAt(0,0,0);this.scene.add(softbox);
      this.camera.position.set(0,.9,3.5);this.camera.lookAt(0,0,0);this.resize();
      const gltf=await createGLTFLoader().loadAsync(this.dataset.model!);
      if(signal.aborted){releaseTree(gltf.scene);return;}
      this.model=gltf.scene;this.scene.add(gltf.scene);
      const single=this.hasAttribute('data-single');
      const coverTexture=this.dataset.coverSrc ? await new TextureLoader().loadAsync(this.dataset.coverSrc) : undefined;
      // The first left-hand page is visible under the articulated cover too.
      const previewTexture=this.dataset.previewSrc ? await new TextureLoader().loadAsync(this.dataset.previewSrc).catch(()=>undefined) : undefined;
      if(signal.aborted){coverTexture?.dispose();previewTexture?.dispose();this.releaseGraphics();return;}
      if(previewTexture){previewTexture.flipY=false;previewTexture.colorSpace=SRGBColorSpace;previewTexture.repeat.set(.5,1);} 
      if(coverTexture){coverTexture.flipY=false;coverTexture.colorSpace=SRGBColorSpace;}
      const sources=this.ids.map(id=>this.querySelector<HTMLElement>(`[data-book-select="${id}"]`)!.dataset.sourceName||id);
      for(const name of ['hobbit','meia-noite','duna']){
        const root=gltf.scene.getObjectByName(name);if(root)root.visible=sources.includes(name);
      }
      this.books=this.ids.map((id,i)=>{
        const source=sources[i];
        const root=gltf.scene.getObjectByName(source);
        let cover:Object3D|undefined;
        root?.traverse(object=>{if(object.userData.name===`${source} CoverPivot`||object.name===`${source}_CoverPivot`)cover=object;});
        if(!root||!cover)throw new Error('Incomplete book model');
        const home=single ? new Vector3(0,0,0) : new Vector3((i-1)*.57,i===1 ? .08 : .02,i===1 ? .08 : -.20);
        root.position.copy(home);root.rotation.set(0,single ? -.15 : (i-1)*-.16,single ? -.025 : (1-i)*.16);
        root.traverse(object=>{
          if(!(object instanceof Mesh))return;
          const name=object.userData.name||object.name;
          if(!this.parallax&&(!single||previewTexture)&&(name===`${source} TitlePage`||name===`${source}_TitlePage`)){
            this.retired.push(...(Array.isArray(object.material)?object.material:[object.material]));
            object.material=previewTexture ? new MeshStandardMaterial({map:previewTexture,roughness:.95,color:0xffffff}) : this.titlePage(id);
          }
          if(name===`${source} printed face`||name===`${source}_printed_face`){
            const original=object.material as MeshStandardMaterial;
            const artwork=coverTexture||original.map;
            if(artwork){
              try{
                const finish=createCoverFinish(artwork,id,Math.min(8,this.renderer!.capabilities.getMaxAnisotropy()));
                this.retired.push(original);object.material=finish;
              }catch{if(coverTexture){this.retired.push(original);object.material=new MeshStandardMaterial({map:coverTexture,roughness:.65});}}
            }
          }else if(single&&/binding/.test((object.material as Material).name||'')){
            const original=object.material as MeshStandardMaterial;
            this.retired.push(original);object.material=original.clone();
            (object.material as MeshStandardMaterial).color.set('#701b23');
          }
          const materials=Array.isArray(object.material)?object.material:[object.material];
          materials.forEach(material=>{
            if(material instanceof MeshStandardMaterial&&material.map)material.map.anisotropy=Math.min(8,this.renderer!.capabilities.getMaxAnisotropy());
          });
        });
        const emissiveMaterials:MeshStandardMaterial[]=[];
        return {id,root,cover,home,emissiveMaterials,roll:single ? -.025 : (1-i)*.16,yaw:single ? -.15 : (i-1)*-.16};
      });
      if(this.parallax){
        for(const book of this.books){let spine:Object3D|undefined;book.root.traverse(object=>{if(/spine$/.test(object.name))spine=object;});const width=spine ? Math.abs(spine.position.x)*2+.004 : .65;addSpine(book.root,book.id,width);addOriginalBack(book.root,book.id,width);}
        this.shelf=createShelf(import.meta.env.BASE_URL);this.scene.add(this.shelf);
        this.scene.traverse(object=>{if(object instanceof Mesh){object.castShadow=!object.userData.contact&&!object.userData.noCastShadow;object.receiveShadow=!object.userData.contact;}});
      }
      // Scene membership is fixed after loading: avoid walking the room on each frame.
      for(const book of this.books)book.root.traverse(object=>{if(object instanceof Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if(material instanceof MeshStandardMaterial&&material.emissiveMap)book.emissiveMaterials.push(material);});
      this.shelfBooks=this.shelf?.children.filter(root=>root.userData.bookId)||[];
      this.pickRoots=[...this.books.map(book=>book.root),...this.shelfBooks];
      this.dayLights=[];
      this.scene.traverse(object=>{if(object instanceof Light&&!object.userData.libraryLight){object.userData.dayIntensity??=object.intensity;this.dayLights.push(object);}});
      this.firstRender=true;this.ready=true;this.resize();this.draw();
    }catch{
      if(!signal.aborted){this.ready=false;this.fallback();this.releaseGraphics();}
    }finally{if(!signal.aborted)this.loading=false;}
  }

  private async loadLibrary(){
    if(this.libraryRoom||this.libraryLoading||!this.abort)return;
    this.libraryLoading=true;const signal=this.abort.signal;
    try{
      const {createMidnightLibrary}=await import('./midnight-library');
      if(signal.aborted)return;
      const room=createMidnightLibrary(import.meta.env.BASE_URL);this.libraryRoom=room;this.scene.add(room.root);
      await room.ready;
      if(signal.aborted)return;
      room.root.traverse(object=>{if(object instanceof Mesh){object.castShadow=!object.userData.contact&&!object.userData.noCastShadow;object.receiveShadow=!object.userData.contact;}});
      this.readerTransfer=createLibraryReaderTransfer();this.draw();
    }catch(error){if(!signal.aborted)console.warn('Unable to load the reading library',error);}
    finally{this.libraryLoading=false;}
  }

  private titlePage(id:string){
    const info=this.querySelector<HTMLButtonElement>(`[data-book-select="${id}"]`)!;
    const canvas=document.createElement('canvas');canvas.width=700;canvas.height=1000;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#f5f0e4';ctx.fillRect(0,0,700,1000);
    ctx.fillStyle='#35412d';ctx.textAlign='center';ctx.font='italic 40px Georgia';ctx.fillText('fólio',350,135);
    ctx.font='58px Georgia';
    const words=info.dataset.title!.split(' '),lines:string[]=[];let line='';
    for(const word of words){const next=line?`${line} ${word}`:word;if(ctx.measureText(next).width>525&&line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
    lines.forEach((text,i)=>ctx.fillText(text,350,355+i*72));
    ctx.font='23px Georgia';ctx.fillText(info.dataset.author!,350,410+lines.length*72);
    ctx.strokeStyle='#a6ad99';ctx.beginPath();ctx.moveTo(300,735);ctx.lineTo(400,735);ctx.stroke();
    ctx.fillStyle='#747b69';ctx.font='18px Georgia';ctx.fillText('Uma nova história começa aqui.',350,800);
    ctx.font='12px sans-serif';ctx.fillText('APRESENTAÇÃO EDITORIAL · FÓLIO',350,915);
    const map=new CanvasTexture(canvas);map.flipY=false;map.colorSpace=SRGBColorSpace;
    return new MeshStandardMaterial({map,roughness:.95,color:0xffffff});
  }

  private select(id:string){
    if(!this.ids.includes(id))return;
    if(this.active!==id){this.targetYaw=0;this.targetPitch=0;this.opening=false;}
    this.active=id;this.inspect=true;this.updateControls();this.draw();
  }
  private toggleCover(){
    if(this.hasAttribute('data-cover-locked'))return;
    if(this.hasAttribute('data-reader')){
      if(!this.ready){this.dispatchEvent(new CustomEvent('bookreaderopen',{bubbles:true}));return;}
      this.readerOpened=false;this.opening=true;this.inspect=true;
    }else{this.inspect=true;this.opening=!this.opening;}
    this.updateControls();this.draw();
  }
  private reset(){this.readerOpened=false;this.inspect=false;this.targetYaw=0;this.targetPitch=0;this.zoom=1;this.opening=false;this.hover=null;this.updateControls();this.draw();}
  private updateControls(){
    if(this.parallax)return;
    this.querySelectorAll<HTMLButtonElement>('[data-book-select]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.bookSelect===this.active)));
    this.querySelectorAll<HTMLButtonElement>('[data-live-control]').forEach(button=>button.disabled=!this.ready);
    const toggle=this.querySelector<HTMLButtonElement>('[data-cover-toggle]')!;
    toggle.setAttribute('aria-pressed',String(this.opening));toggle.textContent=this.hasAttribute('data-reader') ? (this.opening?'Abrindo…':'Abrir livro ＋') : (this.opening?'Fechar capa −':'Abrir capa ＋');
    const details=this.querySelector<HTMLElement>('[data-detail]');if(details)details.dataset.detail=this.active;
    if(this.ready){
      this.querySelector<HTMLButtonElement>('[data-zoom="-1"]')!.disabled=this.zoom<=.85;
      this.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.disabled=this.zoom>=1.45;
    }
  }
  private showCanvas(){
    this.setAttribute('data-ready','');this.canvas.hidden=false;this.updateControls();
    if(!this.parallax)this.querySelector('[data-viewer-hint]')!.textContent=this.hasAttribute('data-single') ? 'Arraste para girar a edição. Use + e − para explorar os detalhes da capa.' : 'Mova o cursor para explorar a luz. Arraste para girar ou abra a capa.';
  }
  private fallback(){
    delete this.dataset.ready;this.canvas.hidden=true;cancelAnimationFrame(this.frame);this.frame=0;this.updateControls();
    if(!this.parallax)this.querySelector('[data-viewer-hint]')!.textContent=this.hasAttribute('data-single') ? 'Harry Potter · Edição ilustrada MinaLima.' : 'Escolha um título para conhecer a edição.';
  }
  private pick(event:PointerEvent){
    if(!this.ready||!this.model)return null;
    const r=this.canvas.getBoundingClientRect();
    this.pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);
    // Picking books does not require refreshing every furniture mesh in the room.
    this.pickRoots.forEach(root=>root.updateWorldMatrix(true,true));this.camera.updateWorldMatrix(true,false);this.raycaster.setFromCamera(this.pointer,this.camera);
    for(const hit of this.raycaster.intersectObjects(this.pickRoots,true)){
      let object:Object3D|null=hit.object;
      while(object){if(object.userData.bookId&&shelfOrder.includes(object.userData.bookId))return object.userData.bookId as string;const book=this.books.find(book=>book.root===object);if(book)return book.id;object=object.parent;}
    }
    return null;
  }
  private endGesture(){const id=this.gesture?.id;this.gesture=null;if(id!==undefined&&this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);}
  private worldPixels(){return Math.min(Math.min(this.stage.clientWidth,1060)/2.5,Math.max(160,(innerHeight-330)/1.25));}
  private resize(){
    this.scrollDirty=true;
    if(!this.renderer)return;
    const width=Math.max(1,this.stage.clientWidth),height=Math.max(1,this.parallax?innerHeight:this.stage.clientHeight);
    this.viewportWidth=width;this.pixelsPerUnit=this.worldPixels();
    // ResizeObserver, window resize and font readiness can report identical sizes.
    const pixelRatio=Math.min(devicePixelRatio||1,this.parallax?1.5:2);
    if(pixelRatio!==this.renderPixelRatio){this.renderer.setPixelRatio(pixelRatio);this.renderPixelRatio=pixelRatio;}
    if(width!==this.renderWidth||height!==this.renderHeight){this.renderer.setSize(width,height,false);this.renderWidth=width;this.renderHeight=height;}
    const halfWidth=this.hasAttribute('data-single') ? .78 : (this.parallax?width/(2*this.worldPixels()):1.25),halfHeight=halfWidth*height/width;
    if(this.camera instanceof PerspectiveCamera){
      this.camera.aspect=width/height;
      this.camera.fov=MathUtils.radToDeg(2*Math.atan(halfHeight/3.5));
    }else{
      this.camera.left=-halfWidth;this.camera.right=halfWidth;this.camera.top=halfHeight;this.camera.bottom=-halfHeight;
    }
    this.camera.updateProjectionMatrix();this.draw();
  }
  private draw(){
    if(!this.ready||!this.visible||document.hidden||this.frame)return;
    this.lastTime=performance.now();this.frame=requestAnimationFrame(time=>this.animateFrame(time));
  }
  private animateFrame(time:number){
    this.frame=0;if(!this.ready||!this.visible||!this.renderer)return;
    if(this.scrollDirty){this.scrollDirty=false;this.measureScroll?.();}
    if(this.parallax&&this.nightTop<innerHeight*3&&this.nightBottom>0)void this.loadLibrary();
    if(this.parallax&&this.nightBottom<=0){
      const travelling=this.libraryRoom&&this.readerTransfer?.update(this.libraryRoom.root,this.camera,this.nightTop,this.nightBottom,this.reduced.matches);
      if(!travelling){this.canvas.style.visibility='hidden';return;}
    }
    const dt=Math.min(.05,Math.max(.001,(time-this.lastTime)/1000));this.lastTime=time;
    let unsettled=false;
    const approach=(current:number,target:number,speed=12)=>{
      if(this.firstRender||this.reduced.matches||Math.abs(current-target)<.0002)return target;
      unsettled=true;return MathUtils.damp(current,target,speed,dt);
    };
    if(this.keyLight)this.keyLight.position.set(
      approach(this.keyLight.position.x,this.lightTarget.x),
      approach(this.keyLight.position.y,this.lightTarget.y),4);
    if(this.parallax){
      const p=this.shelfProgress;
      const blend=p*p*(3-2*p);
      const midnight=this.midnightProgress,nightBlend=midnight*midnight*(3-2*midnight);
      const lift=this.shelfAnchor;
      const shelfFit=Math.min(1,this.viewportWidth/this.pixelsPerUnit/(shelfSpan+.35));
      const seat=MathUtils.smoothstep(p,.48,1);
      const turn=MathUtils.smoothstep(p,.03,.46);
      this.curtainClosure=approach(this.curtainClosure,this.midnightDark?1:0,2.6);
      this.pendantDim=approach(this.pendantDim,this.pendantOff?1:0,3.5);
      this.readingDim=approach(this.readingDim,this.readingOff?1:0,3.5);
      const darkness=(this.curtainClosure*.5+this.pendantDim*.3+this.readingDim*.2)*nightBlend;
      if(!this.libraryLoading&&this.libraryRoom?.update(this.curtainClosure,this.nightTop<innerHeight&&this.nightBottom>0?1:0,this.nightAnchor,this.reduced.matches,this.pendantDim,this.readingDim))unsettled=true;
      for(const light of this.dayLights)light.intensity=approach(light.intensity,light.userData.dayIntensity*(1-.78*nightBlend)*(1-.985*darkness),5);
      this.scene.environmentIntensity=approach(this.scene.environmentIntensity,.38*(1-.6*nightBlend)*(1-.97*darkness),5);
      if(this.shelf){this.shelf.visible=true;this.shelf.scale.setScalar(shelfFit);this.shelf.position.y=lift;this.shelfBooks.forEach(root=>{const i=root.userData.shelfIndex,selected=this.shelfSelected===i;
        const aligned=Math.abs(root.rotation.y-Math.PI/2)<.025;
        root.position.z=approach(root.position.z,selected||!aligned?.9:-.19+(this.shelfHover===i?.08:0));
        root.rotation.y=approach(root.rotation.y,selected&&root.position.z>.75?this.shelfYaw:Math.PI/2);
        root.rotation.x=approach(root.rotation.x,selected?this.shelfPitch:0);
      });}
      const x=this.reduced.matches?0:this.parallaxTarget.x*(1-blend);
      const y=this.reduced.matches?0:this.parallaxTarget.y*(1-blend);
      // Scroll advances the camera only during each pin; the shelf pose is settled.
      const orbit=this.reduced.matches?0:MathUtils.lerp(this.shelfCameraProgress,this.nightCameraProgress,nightBlend);
      const elevation=MathUtils.lerp(.24,-.18,orbit)*blend;
      const cameraZ=MathUtils.lerp(3.65,3.4,orbit);
      this.camera.position.set(0,elevation,cameraZ);
      this.camera.lookAt(0,0,0);
      for(const [index,book] of this.books.entries()){
        const selected=this.shelfSelected===index;
        const foreground=index===1,depth=foreground?1:.56;
        const follow=foreground?9:6.5;
        if(book.id!=='meia-noite'||midnight===0){
        book.root.position.set(
          MathUtils.lerp(book.home.x+x*.075*depth,shelfX[index]*shelfFit,seat),
          Math.min(MathUtils.lerp(this.heroAnchor+book.home.y-y*.05*depth,lift,blend),p>.01&&p<.99?(innerHeight/2-88)/this.pixelsPerUnit*.85-.60:Infinity),
          approach(book.root.position.z,MathUtils.lerp(book.home.z+x*book.home.x*.09,(selected||Math.abs(book.root.rotation.y-Math.PI/2)>.025&&p>.99?.9:-.19+(this.shelfHover===index?.08:0)),seat),follow));
        book.root.rotation.set(
          approach(book.root.rotation.x,selected?this.shelfPitch:-y*.14*depth,follow),
          (p<.99?MathUtils.lerp(book.yaw+x*.30*depth,Math.PI/2,turn):approach(book.root.rotation.y,selected&&book.root.position.z>.75?this.shelfYaw:Math.PI/2,follow)),
          approach(book.root.rotation.z,(book.roll-x*.025*depth)*(1-blend),follow));
        }
        const shelfBookScale=MathUtils.lerp(1,shelfFit,blend);
        const chapterScale=book.id==='meia-noite'?MathUtils.lerp(shelfBookScale,.80,MathUtils.smoothstep(midnight,.3,1)):shelfBookScale;
        book.root.scale.x=book.root.scale.y=chapterScale;
        book.root.scale.z=approach(book.root.scale.z,(1+(shelfDepthScale[index]-1)*blend)*chapterScale);
        book.cover.rotation.y=approach(book.cover.rotation.y,0);
        if(book.id==='meia-noite'&&midnight>0){
          // Clear the shelf's front edge before descending, turning or moving sideways.
          // A viewport-height clamp here used to force the book through the board.
          const pull=MathUtils.smoothstep(midnight,0,.30);
          const travel=MathUtils.smoothstep(midnight,.34,1);
          const cross=travel;
          book.root.position.y=MathUtils.lerp(this.shelfAnchor,this.nightAnchor-.13,travel);
          book.root.position.x=MathUtils.lerp(shelfX[index]*shelfFit,this.viewportWidth>700?.78:0,cross);
          book.root.position.z=MathUtils.lerp(-.19*shelfFit,.95,pull);
          book.root.rotation.y=MathUtils.lerp(Math.PI/2,this.midnightYaw,travel);
          book.root.rotation.x=this.midnightPitch*travel;
          book.root.rotation.z=0;
          for(const material of book.emissiveMaterials)material.emissiveIntensity=approach(material.emissiveIntensity,darkness*2.4,5);
        }
        if(book.id==='meia-noite'&&midnight===0)for(const material of book.emissiveMaterials)material.emissiveIntensity=0;
      }
    }
    const inactive=this.books.filter(book=>book.id!==this.active);
    if(!this.parallax)for(const book of this.books){
      const active=book.id===this.active,focused=this.inspect&&active;
      const home=this.inspect?new Vector3(active?0:(inactive.indexOf(book)===0?-.92:.92),active ? .04 : -.05,active ? .42 : -.3):book.home;
      const scale=this.inspect?(active?1.04:.62):1;
      book.root.position.set(approach(book.root.position.x,home.x),approach(book.root.position.y,home.y+(this.hover===book.id ? .025 : 0)),approach(book.root.position.z,home.z));
      const size=approach(book.root.scale.x,scale);book.root.scale.setScalar(size);
      book.root.rotation.set(approach(book.root.rotation.x,focused?this.targetPitch:0),approach(book.root.rotation.y,focused?this.targetYaw:book.yaw),approach(book.root.rotation.z,focused?0:book.roll));
      book.cover.rotation.y=approach(book.cover.rotation.y,active&&this.opening?-2.2:0);
    }
    const cameraZoom=approach(this.camera.zoom,this.zoom);
    if(cameraZoom!==this.camera.zoom){this.camera.zoom=cameraZoom;this.camera.updateProjectionMatrix();}
    this.camera.updateMatrixWorld();
    this.libraryRoom?.clip(this.camera,Math.max(0,this.nightTop),Math.min(innerHeight,this.nightBottom),innerHeight);
    const readerTravelling=this.nightTop<innerHeight&&this.libraryRoom&&this.readerTransfer?.update(this.libraryRoom.root,this.camera,this.nightTop,this.nightBottom,this.reduced.matches);
    if(this.parallax){
      this.canvas.style.clipPath=`inset(0px 0 ${readerTravelling?0:Math.max(0,innerHeight-this.nightBottom)}px 0)`;
      this.canvas.style.visibility=readerTravelling||this.nightBottom>0?'visible':'hidden';
    }
    // Once the next chapter takes over, the hidden library needs no GPU pass.
    if(!this.parallax||this.nightBottom>0||readerTravelling)this.renderer.render(this.scene,this.camera);
    if(this.firstRender){this.firstRender=false;this.showCanvas();}
    if(!unsettled&&this.opening&&this.hasAttribute('data-reader')&&!this.readerOpened){
      this.readerOpened=true;this.dispatchEvent(new CustomEvent('bookreaderopen',{bubbles:true}));
    }
    if(unsettled&&this.ready)this.frame=requestAnimationFrame(next=>this.animateFrame(next));
  }
  private releaseGraphics(){
    this.shelfBooks=[];this.pickRoots=[];this.dayLights=[];
    this.renderWidth=0;this.renderHeight=0;this.renderPixelRatio=0;
    this.libraryLoading=false;this.keyLight?.shadow.map?.dispose();
    if(this.model)releaseTree(this.model,this.retired);this.retired=[];this.model=undefined;this.books=[];
    if(this.shelf){releaseTree(this.shelf);this.shelf=undefined;}
    this.readerTransfer?.dispose();this.readerTransfer=undefined;
    if(this.libraryRoom){this.libraryRoom.dispose();releaseTree(this.libraryRoom.root);this.libraryRoom=undefined;}
    this.scene.clear();this.scene.environment=null;this.environment?.dispose();this.environment=undefined;
    this.renderer?.dispose();this.renderer=undefined;this.keyLight=undefined;
  }
  disconnectedCallback(){
    this.abort?.abort();this.abort=undefined;this.measureScroll=undefined;this.visibility?.disconnect();this.resizeObserver?.disconnect();
    this.endGesture();cancelAnimationFrame(this.frame);this.frame=0;this.ready=false;this.loading=false;this.releaseGraphics();delete this.dataset.ready;
  }
}
if(!customElements.get('interactive-books'))customElements.define('interactive-books',InteractiveBooks);

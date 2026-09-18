import { toCanvas } from 'html-to-image';
import { FoldSurface } from './fold-surface';

class FoldTransition extends HTMLElement {
  private progressValue = 0;
  private targetProgress = 0;
  private raf = 0;
  private snapshotTimer = 0;
  private command = 0;
  private surface?: FoldSurface;
  private refreshTask?: Promise<void>;
  private refreshAgain = false;
  private abort?: AbortController;
  private from?: HTMLElement;
  private to?: HTMLElement;
  private mutations?: MutationObserver;
  private resize?: ResizeObserver;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private gesture: { id:number; x:number; y:number; start:number; active:boolean; lastX:number; lastTime:number; velocity:number } | null = null;

  get progress() { return this.progressValue; }

  connectedCallback() {
    if (this.abort) return;
    this.abort = new AbortController();
    const options = { signal:this.abort.signal };
    this.from = this.querySelector<HTMLElement>('[data-from]') ?? undefined;
    this.to = this.querySelector<HTMLElement>('[data-to]') ?? undefined;
    const canvas=this.querySelector<HTMLCanvasElement>('canvas.fold-surface');
    if(canvas) {
      try { this.surface=new FoldSurface(canvas,this); }
      catch(error) { this.reportRenderError(error); }
      canvas.addEventListener('webglcontextlost',event=>{
        event.preventDefault();this.dataset.renderer='fallback';
      },options);
      canvas.addEventListener('webglcontextrestored',()=>{void this.refresh();},options);
    }
    void this.refresh();
    this.setProgress(Number(this.dataset.progress) || 0, false);
    const scheduleSnapshot = () => {
      window.clearTimeout(this.snapshotTimer);
      this.snapshotTimer=window.setTimeout(()=>{this.snapshotTimer=0;void this.refresh();},120);
    };
    this.mutations = new MutationObserver(records=>{
      if(records.some(record=>record.type!=='attributes'||record.target!==this.from&&record.target!==this.to))scheduleSnapshot();
    });
    for (const layer of [this.from,this.to]) {
      if (!layer) continue;
      // Root child replacements matter, but render()'s root aria/inert attributes do not.
      this.mutations.observe(layer,{childList:true,subtree:true,characterData:true,attributes:true});
      layer.addEventListener('input',scheduleSnapshot,options);
      layer.addEventListener('change',scheduleSnapshot,options);
      layer.addEventListener('load',scheduleSnapshot,{...options,capture:true});
    }
    this.resize = new ResizeObserver(()=>{this.surface?.resize();scheduleSnapshot();});
    this.resize.observe(this);
    this.motion.addEventListener('change',()=>{
      if(this.motion.matches) {this.setProgress(this.targetProgress);this.complete();}
      else void this.refresh();
    },options);
    if(this.dataset.interactive !== 'true') return;
    this.addEventListener('keydown',event=>{
      if(this.hasAttribute('data-book-busy')||event.target !== this || !['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home','End','Enter',' '].includes(event.key))return;
      event.preventDefault();
      if(event.key==='ArrowRight'||event.key==='ArrowDown'||event.key==='End')this.open();
      else if(event.key==='ArrowLeft'||event.key==='ArrowUp'||event.key==='Home')this.close();
      else this.toggle();
    },options);
    this.addEventListener('pointerdown',event=>{
      if(event.button!==0||!event.isPrimary||this.hasAttribute('data-book-busy'))return;
      if((event.target as Element).closest('a,button,input,select,textarea,video,audio,[contenteditable="true"]'))return;
      this.cancel();this.refresh();
      this.gesture={id:event.pointerId,x:event.clientX,y:event.clientY,start:this.progress,active:false,lastX:event.clientX,lastTime:performance.now(),velocity:0};
      // Capture immediately, then release if it is a vertical scroll.
      this.setPointerCapture(event.pointerId);
    },options);
    this.addEventListener('pointermove',event=>{
      if(event.pointerType==='mouse'&&!this.motion.matches&&this.hasAttribute('data-cover-turn')){
        const bounds=this.getBoundingClientRect();
        this.surface?.moveCoverLight((event.clientX-bounds.left)/Math.max(1,bounds.width)-.5,(event.clientY-bounds.top)/Math.max(1,bounds.height)-.5);
      }
      const g=this.gesture;
      if(!g||g.id!==event.pointerId)return;
      const dx=event.clientX-g.x,dy=event.clientY-g.y;
      if(!g.active){
        if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){this.endGesture();return;}
        if(Math.abs(dx)<5)return;
        if((g.start===0&&dx>0)||(g.start===1&&dx<0)){
          this.endGesture();
          this.dispatchEvent(new CustomEvent('foldboundary',{detail:{direction:dx>0?-1:1},bubbles:true}));
          return;
        }
        g.active=true;this.setAttribute('data-dragging','');
      }
      const now=performance.now(),dt=Math.max(1,now-g.lastTime);
      g.velocity=(event.clientX-g.lastX)/dt;
      g.lastX=event.clientX;g.lastTime=now;
      // Opening follows the moving right edge as it travels left.
      this.setProgress(g.start-dx/Math.max(1,this.clientWidth*.72));
    },options);
    this.addEventListener('pointerleave',()=>this.surface?.moveCoverLight(0,0),options);
    this.addEventListener('pointerup',event=>{
      const g=this.gesture;if(!g)return;
      const flick=g.active && performance.now()-g.lastTime<100 && Math.abs(g.velocity)>.35;
      const destination=flick?(g.velocity<0?1:0):(this.progress>=.5?1:0);
      this.endGesture();
      if(g.active)this.animateTo(destination);
      else if(this.hasAttribute('data-cover-turn')&&g.start===0){
        const bounds=this.getBoundingClientRect();
        const x=(event.clientX-bounds.left)/Math.max(1,bounds.width);
        if(x>=.25&&x<=.75)void this.animateTo(1);
      }
    },options);
    this.addEventListener('pointercancel',()=>{
      const start=this.gesture?.start;this.endGesture();
      if(start!==undefined)this.animateTo(start);
    },options);
    this.addEventListener('lostpointercapture',()=>{
      // Native capture loss also clears stale gestures after leaving the surface.
      if(this.gesture){const start=this.gesture.start;this.gesture=null;this.removeAttribute('data-dragging');this.animateTo(start);}
    },options);
  }

  private endGesture(){
    const id=this.gesture?.id;this.gesture=null;this.removeAttribute('data-dragging');
    if(id!==undefined&&this.hasPointerCapture(id))this.releasePointerCapture(id);
  }

  /** Rasterize the mounted slot contents locally; no image is sent to a server. */
  refresh():Promise<void>{
    if(!this.surface||!this.from||!this.to||!this.abort)return Promise.resolve();
    if(this.refreshTask){this.refreshAgain=true;return this.refreshTask;}
    const lifecycle=this.abort;
    const capture=async()=>{
      try {
        await Promise.all([document.fonts.ready,this.surface?.ready]);
        do {
          this.refreshAgain=false;
          if(lifecycle.signal.aborted)return;
          const width=Math.max(1,this.clientWidth),height=Math.max(1,this.clientHeight);
          const options={
            width,height,pixelRatio:Math.min(devicePixelRatio||1,2),
            // Capture the source layout even while its live wrapper is hidden.
            style:{opacity:'1',visibility:'visible',transform:'none',filter:'none',borderRadius:'0'},
            filter:(node:HTMLElement)=>!['SCRIPT','IFRAME','OBJECT','EMBED'].includes(node.tagName),
          };
          const [from,to]=await Promise.all([toCanvas(this.from!,options),toCanvas(this.to!,options)]);
          if(lifecycle.signal.aborted)return;
          this.surface?.setTextures(from,to);
          this.dataset.renderer='webgl';
          this.render(this.progress,false);
        } while(this.refreshAgain);
      } catch(error) {
        if(!lifecycle.signal.aborted)this.reportRenderError(error);
      }
    };
    const task=capture().finally(()=>{if(this.refreshTask===task)this.refreshTask=undefined;});
    this.refreshTask=task;
    return task;
  }

  private reportRenderError(error:unknown){
    // Keep both endpoints usable even on browsers that cannot capture DOM textures.
    this.dataset.renderer='fallback';
    this.dispatchEvent(new CustomEvent('foldrendererror',{detail:{error},bubbles:true}));
  }

  setProgress(value:number,emit=true){
    if(!Number.isFinite(value))return;
    this.cancel();this.targetProgress=Math.max(0,Math.min(1,value));this.render(this.targetProgress,emit);
  }
  open(){this.animateTo(1);}
  close(){this.animateTo(0);}
  toggle(){this.animateTo(this.targetProgress>=.5?0:1);}
  async animateTo(value:number){
    if(!Number.isFinite(value))return;
    this.cancel();
    const command=this.command;
    const target=Math.max(0,Math.min(1,value));
    this.targetProgress=target;
    // A first click waits for textures; subsequent gestures use the warm textures.
    if(this.surface && this.dataset.renderer!=='webgl' && !this.motion.matches)await this.refresh();
    if(command!==this.command||!this.isConnected)return;
    const start=this.progress;
    const setting=Number(this.dataset.duration);
    const duration=Math.max(0,Number.isFinite(setting)?setting:1200)*Math.sqrt(Math.abs(target-start));
    if(this.motion.matches||duration===0){this.render(target);this.complete();return;}
    const beginning=performance.now();
    const tick=(now:number)=>{
      const t=Math.min(1,(now-beginning)/duration);
      // Quintic smootherstep: no abrupt acceleration at the two flat surfaces.
      const eased=t*t*t*(t*(t*6-15)+10);
      this.render(start+(target-start)*eased);
      if(t<1)this.raf=requestAnimationFrame(tick);
      else{this.raf=0;this.complete();}
    };
    this.raf=requestAnimationFrame(tick);
  }

  private render(p:number,emit=true){
    this.progressValue=p;
    const energy=Math.sin(Math.PI*p);
    this.style.setProperty('--fold-progress',String(p));
    this.style.setProperty('--fold-energy',String(energy));
    this.style.setProperty('--fold-fallback-angle',`${-energy*75}deg`);
    this.style.setProperty('--fold-fallback-scale','1');
    this.dataset.endpoint=p===0?'from':p===1?'to':'transition';
    this.dataset.face=p<.5?'from':'to';this.dataset.progress=String(p);
    if(!this.motion.matches)this.surface?.render(p);
    if(this.from&&this.to){
      const fromActive=p===0,toActive=p===1;
      const active=document.activeElement;
      if((!fromActive&&this.from.contains(active)||!toActive&&this.to.contains(active))&&this.hasAttribute('tabindex'))this.focus({preventScroll:true});
      this.from.inert=!fromActive;this.to.inert=!toActive;
      this.from.setAttribute('aria-hidden',String(!fromActive));this.to.setAttribute('aria-hidden',String(!toActive));
    }
    if(emit)this.dispatchEvent(new CustomEvent('foldchange',{detail:{progress:p,angle:180*p},bubbles:true}));
  }
  private complete(){this.dispatchEvent(new CustomEvent('foldcomplete',{detail:{progress:this.progress,angle:180*this.progress},bubbles:true}));}
  private cancel(){cancelAnimationFrame(this.raf);this.raf=0;this.command++;}
  disconnectedCallback(){
    this.cancel();window.clearTimeout(this.snapshotTimer);this.snapshotTimer=0;
    this.endGesture();this.abort?.abort();this.abort=undefined;this.mutations?.disconnect();this.resize?.disconnect();
    this.surface?.dispose();this.surface=undefined;this.refreshTask=undefined;this.refreshAgain=false;
    delete this.dataset.renderer;
  }
}
if(!customElements.get('fold-transition'))customElements.define('fold-transition',FoldTransition);

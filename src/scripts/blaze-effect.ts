import {createBlaze, type BlazeInstance} from './blaze';

class BlazeEffect extends HTMLElement {
 private instance?: BlazeInstance;
 private abort?: AbortController;
 connectedCallback(){
  if(this.abort)return;
  const output=this.querySelector<HTMLCanvasElement>('.blaze-output');
  const content=this.closest<HTMLElement>('.prehistoric-stage');
  const source=content?.querySelector<HTMLCanvasElement>('[data-dinosaur-canvas]');
  if(!output||!content||!source)return;
  this.abort=new AbortController();
  this.instance=createBlaze({source,content,output,canvasSource:true},{height:.97,distortion:.6,distortionScale:.5,speed:.8,sparks:.5,sparkDensity:1.5,sparkSize:1,layers:4,smoke:.35,glow:1.2,sparkColor:[1,.4,.051],smokeColor:[1,.4314,.102]}) ?? undefined;
  source.addEventListener('dinosaur-render',()=>this.instance?.capture(),{signal:this.abort.signal});
 }
 disconnectedCallback(){this.abort?.abort();this.abort=undefined;this.instance?.destroy();this.instance=undefined;}
}
if(!customElements.get('blaze-effect'))customElements.define('blaze-effect',BlazeEffect);

import {
  ACESFilmicToneMapping, TextureLoader, CanvasTexture, FrontSide, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, Group,
  HemisphereLight, DirectionalLight, MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator,
  PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Quaternion, WebGLRenderer,
  OrthographicCamera, WebGLRenderTarget, type Texture, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCoverFinish } from './cover-finish';
import { FlexibleLeaf } from './flexible-leaf';

function disposeMaterialTextures(materials: object[]) {
  const textures = new Set<Texture>();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value as Texture);
    }
  }
  textures.forEach(texture => texture.dispose());
}

// The GLB leaf is curved by FlexibleLeaf; the optical material stays independent.
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 point = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * point;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uFrom;
  uniform sampler2D uTo;
  uniform sampler2D uFromSoft;
  uniform sampler2D uToSoft;
  uniform sampler2D uFromMedium;
  uniform sampler2D uToMedium;
  uniform sampler2D uFromBlur;
  uniform sampler2D uToBlur;
  uniform float uProgress;
  uniform float uKind;
  uniform float uBlur;
  uniform vec2 uSize;
  varying vec2 vUv;
  vec4 sampleAt(sampler2D map,vec2 p){
    vec2 inset=.5/uSize;
    return texture2D(map,clamp(p,inset,1.-inset));
  }

  // Interpolate adjacent Gaussian levels, rather than ghosting a sharp image
  // over the maximum blur throughout the whole turn.
  vec4 opticalImage(vec2 uv,float defocus){
    bool back=uKind>2.5;
    if(defocus<.12){
      vec4 sharp=back?sampleAt(uTo,uv):sampleAt(uFrom,uv);
      vec4 soft=back?sampleAt(uToSoft,uv):sampleAt(uFromSoft,uv);
      return mix(sharp,soft,smoothstep(0.,.12,defocus));
    }
    if(defocus<.4){
      vec4 soft=back?sampleAt(uToSoft,uv):sampleAt(uFromSoft,uv);
      vec4 medium=back?sampleAt(uToMedium,uv):sampleAt(uFromMedium,uv);
      return mix(soft,medium,smoothstep(.12,.4,defocus));
    }
    vec4 medium=back?sampleAt(uToMedium,uv):sampleAt(uFromMedium,uv);
    vec4 blurred=back?sampleAt(uToBlur,uv):sampleAt(uFromBlur,uv);
    return mix(medium,blurred,smoothstep(.4,1.,defocus));
  }

  void main(){
    // Base pages do not warp or fade. The next right page is revealed by the leaf.
    if(uKind<1.5){
      gl_FragColor=uKind<.5?sampleAt(uFrom,vUv):sampleAt(uTo,vUv);
    }else{
      // Adapt Solo's hinge projection, defocus, reflection and outer-edge void
      // to each half of the modeled book: https://solo.aauburn.com/.
      // A 180-degree page turn has its strongest optical effect at 90 degrees.
      const float HALF_PI=1.570796327;
      float tilt=min(uProgress,1.-uProgress)*3.141592654;
      float bend=min(tilt,acos(1./1.7));
      float sine=sin(bend);
      float fromSpine=abs(vUv.x-.5)*2.;
      float aspect=.5*uSize.x/uSize.y;
      float eye=2.4*max(aspect,1.);
      float perspective=eye/(eye-fromSpine*aspect*sine);
      vec2 projected=vec2(
        .5+(vUv.x-.5)*cos(bend)*perspective,
        .5+(vUv.y-.5)*perspective
      );

      float blurAngle=sqrt(smoothstep(0.,HALF_PI,tilt));
      float spread=pow(smoothstep(0.,.7,fromSpine),1.45);
      float defocus=blurAngle*mix(.18,1.,spread);
      float sigma=uBlur*defocus;
      vec4 ink=opticalImage(projected,defocus);

      // Soft optical margins absorb out-of-image samples; no repeated edge
      // pixels or captured rounded rectangle should appear as a hard frame.
      float softness=max(.00001,fwidth(vUv.y)+2.*sigma/uSize.y);
      float mask=1.-smoothstep(.5-softness,.5+softness,abs(projected.y-.5));
      mask=mix(1.,mask,smoothstep(0.,.025,tilt));

      float glass=sine*pow(fromSpine,1.6);
      ink.rgb*=1.-.28*glass;
      float reflection=exp(-pow((fromSpine-.7)/.3,2.))*sine;
      ink.rgb+=vec3(.82,.85,.86)*reflection*.025;
      float outerFade=clamp((fromSpine-.26)/.74,0.,1.);
      ink.rgb*=1.-.7*blurAngle*outerFade;
      ink.rgb=mix(vec3(.003,.004,.005),ink.rgb,mask);
      gl_FragColor=ink;
    }
    #include <colorspace_fragment>
  }
`;

// Separable Gaussian blur is baked only when slot textures change, not every frame.
const blurVertex = `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const blurFragment = `
  uniform sampler2D uMap;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main(){
    vec4 color=vec4(0.);float total=0.;
    for(int i=-6;i<=6;i++){
      float x=float(i);float weight=exp(-x*x/8.);
      color+=texture2D(uMap,clamp(vUv+uStep*x,vec2(.001),vec2(.999)))*weight;
      total+=weight;
    }
    gl_FragColor=color/total;
  }
`;

// Several readers can mount at once: download the model a single time, parse it per instance.
let bookModelData:Promise<ArrayBuffer>|undefined;
function loadBookModel(){
  bookModelData??=fetch(`${import.meta.env.BASE_URL}models/glass-book-bound.glb?rev=slim-edges`).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.arrayBuffer();});
  bookModelData.catch(()=>{bookModelData=undefined;});
  return bookModelData.then(data=>new GLTFLoader().parseAsync(data,`${import.meta.env.BASE_URL}models/`));
}

export class FoldSurface {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private environment?: WebGLRenderTarget;
  private camera = new PerspectiveCamera(20, 1, .01, 20);
  private rig = new Group();
  private model?: Group;
  private movingPanel?: Object3D;
  private flexibleLeaf?: FlexibleLeaf;
  private modelMaterials: MeshStandardMaterial[] = [];
  readonly ready:Promise<void>;
  private material = new ShaderMaterial({
    vertexShader, fragmentShader, transparent:true, side:FrontSide,
    depthWrite:false, toneMapped:false,
    uniforms:{
      uFrom:{value:null}, uTo:{value:null},
      uFromSoft:{value:null}, uToSoft:{value:null},
      uFromMedium:{value:null}, uToMedium:{value:null},
      uFromBlur:{value:null}, uToBlur:{value:null}, uProgress:{value:0}, uBlur:{value:30},
      uSize:{value:new Vector2(960,600)}, uKind:{value:2},
    },
  });
  private backMaterial = this.material.clone();
  private leftMaterial = this.material.clone();
  private rightMaterial = this.material.clone();
  private get faceMaterials(){return [this.material,this.backMaterial,this.leftMaterial,this.rightMaterial];}
  private textures: CanvasTexture[] = [];
  private blurred: WebGLRenderTarget[] = [];
  private bindingFold={value:0};
  private leftPage?:Object3D;
  private frontLeaf?:Mesh;
  private coverFinish?:MeshPhysicalMaterial;
  private keyLight?:DirectionalLight;
  private progress = 0;
  private disposed = false;
  private shelfYaw=0;
  private sharedScene=false;
  private roomCover?:MeshPhysicalMaterial;
  private transferScene=(event:Event)=>{
    const pose=(event as CustomEvent<{parent:Object3D;position:Vector3;scale:Vector3;rotation:Quaternion;visible:boolean;handled:boolean}|null>).detail;
    if(!this.model||(this.host.dataset.coverArtwork&&!this.printedSpine))return;
    if(!pose){
      if(!this.sharedScene)return;
      this.sharedScene=false;this.rig.visible=true;this.scene.add(this.rig);
      this.rig.scale.set(1,(1/this.camera.aspect)/.625,1);
      this.render(this.progress);return;
    }
    if(!this.sharedScene)this.rig.traverse(object=>{if(object instanceof Mesh){object.castShadow=true;object.receiveShadow=true;}});
    this.sharedScene=true;pose.handled=true;
    this.rig.visible=pose.visible;
    if(this.rig.parent!==pose.parent)pose.parent.add(this.rig);
    // The actual reader model participates in the room's depth and lighting.
    this.rig.position.copy(pose.position);this.rig.scale.copy(pose.scale);this.rig.quaternion.copy(pose.rotation);
    this.bindingFold.value=Math.PI;
    if(this.movingPanel)this.movingPanel.rotation.y=0;
    this.flexibleLeaf?.deform(0);
    if(this.leftPage)this.leftPage.visible=false;
    if(this.printedSpine)this.printedSpine.visible=true;
    if(this.frontLeaf&&this.coverFinish){
      // The room uses physical ink; the optical page shader is reserved for reading.
      this.roomCover??=this.coverFinish.clone();
      this.frontLeaf.material=this.roomCover;
    }
    for(const material of this.faceMaterials)material.uniforms.uProgress.value=0;
  };
  private viewportWidth=0;
  private viewportHeight=0;
  private pixelRatio=0;
  private printedSpine?:Mesh;
  private transferPose=(event:Event)=>{
    this.shelfYaw=(event as CustomEvent<number>).detail||0;
    this.render(this.progress);
  };

  constructor(canvas: HTMLCanvasElement, private host: HTMLElement) {
    host.addEventListener("readertransferpose",this.transferPose);
    host.addEventListener("readertransferscene",this.transferScene);
    this.renderer = new WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'default'});
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping=ACESFilmicToneMapping;
    this.renderer.debug.onShaderError = () => { throw new Error('Não foi possível compilar o material da dobra.'); };
    const studio=new RoomEnvironment(),pmrem=new PMREMGenerator(this.renderer);
    try {
      this.environment=pmrem.fromScene(studio,.04);
      this.scene.environment=this.environment.texture;
      this.scene.environmentIntensity=.8;
    } finally {studio.dispose();pmrem.dispose();}
    this.backMaterial.uniforms.uKind.value=3;
    this.leftMaterial.uniforms.uKind.value=0;this.rightMaterial.uniforms.uKind.value=1;
    for(const material of [this.leftMaterial,this.rightMaterial]){material.transparent=false;material.depthWrite=true;}
    this.scene.add(this.rig,new HemisphereLight(0xf0f7ff,0x171d28,.75));
    const key=this.keyLight=new DirectionalLight(0xfff4e0,2);key.position.set(-2,3,4);this.scene.add(key);
    const rim=new DirectionalLight(0xffe9cf,1.4);rim.position.set(3,1,-2);this.scene.add(rim);
    this.resize();
    this.ready=loadBookModel().then(async gltf=>{
      if(this.disposed){
        gltf.scene.traverse(object=>{if(object instanceof Mesh){object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];disposeMaterialTextures(materials);materials.forEach(material=>material.dispose());}});
        return;
      }
      this.model=gltf.scene;
      this.movingPanel=gltf.scene.getObjectByName('TurnLeaf');
      this.leftPage=gltf.scene.getObjectByName('LeftPage');
      this.frontLeaf=gltf.scene.getObjectByName('LeafFront') as Mesh;
      if(!this.movingPanel)throw new Error('Modelo sem a página articulada TurnLeaf.');
      const faces:Record<string,ShaderMaterial>={
        LeafFront:this.material,LeafBack:this.backMaterial,
        LeftPage:this.leftMaterial,RightPage:this.rightMaterial,
      };
      gltf.scene.traverse(object=>{
        if(!(object instanceof Mesh))return;
        if(faces[object.name]){
          const old=Array.isArray(object.material)?object.material:[object.material];old.forEach(material=>material.dispose());
          object.material=faces[object.name];
          object.renderOrder=object.name.startsWith('Leaf')?2:0;
        } else {
          const materials=Array.isArray(object.material)?object.material:[object.material];
          for(const material of materials)if(material instanceof MeshStandardMaterial){
            this.modelMaterials.push(material);
            if(this.host.dataset.bindingColor&&/woven bookcloth|Compressed cover board/.test(material.name)){
              // Keep the woven normal map while giving both poses the same red binding.
              material.color.set(this.host.dataset.bindingColor);
              if(material.map){material.map.dispose();material.map=null;}
            }
            material.onBeforeCompile=shader=>{
              shader.uniforms.uBindingFold=this.bindingFold;
              shader.vertexShader='uniform float uBindingFold;\n'+shader.vertexShader;
              shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>', `
                #include <beginnormal_vertex>
                float hingeAngle=uBindingFold*smoothstep(.002,.025,-position.x);
                float hc=cos(hingeAngle),hs=sin(hingeAngle);
                objectNormal.xz=mat2(hc,-hs,hs,hc)*objectNormal.xz;
              `).replace('#include <begin_vertex>', `
                #include <begin_vertex>
                vec2 hingePoint=vec2(transformed.x,transformed.z+.056);
                transformed.xz=mat2(hc,-hs,hs,hc)*hingePoint-vec2(0.,.056);
              `);
            };
            material.customProgramCacheKey=()=> 'bound-book-continuous-cover-v1';
          }
          object.frustumCulled=false;
        }
      });
      if(this.host.dataset.coverArtwork){
        let artwork:Texture|undefined;
        try{
          artwork=await new TextureLoader().loadAsync(this.host.dataset.coverArtwork);
          if(this.disposed){artwork.dispose();return;}
          artwork.flipY=false;artwork.colorSpace=SRGBColorSpace;
          this.coverFinish=createCoverFinish(artwork,'harry-potter',Math.min(8,this.renderer.capabilities.getMaxAnisotropy()));
          for(const texture of new Set([artwork,this.coverFinish.normalMap!,this.coverFinish.roughnessMap!])){
            texture.repeat.set(2,1);texture.offset.set(-1,0);
          }
          this.installCoverOptics(this.coverFinish);
          this.host.setAttribute('data-cover-material','');
        }catch{artwork?.dispose();}
      }
      if(this.disposed)return;
      this.flexibleLeaf=new FlexibleLeaf(this.movingPanel);
      if(this.host.dataset.coverArtwork){
        // The reader's folded paper block exposes its hinge; add the closed binding face.
        const canvas=document.createElement('canvas');canvas.width=192;canvas.height=1024;
        const ctx=canvas.getContext('2d')!;
        ctx.fillStyle='#791d29';ctx.fillRect(0,0,192,1024);
        ctx.strokeStyle='#d9b76a';ctx.lineWidth=3;ctx.strokeRect(13,18,166,988);
        ctx.fillStyle='#dfc37f';ctx.textAlign='center';
        ctx.font='23px Georgia';ctx.fillText('J. K. ROWLING',96,77);
        ctx.font='bold 28px Georgia';ctx.fillText('HARRY',96,365);ctx.fillText('POTTER',96,405);
        ctx.font='18px Georgia';ctx.fillText('PHILOSOPHER’S',96,490);ctx.fillText('STONE',96,520);
        ctx.font='25px Georgia';ctx.fillText('✧',96,190);ctx.fillText('✧',96,660);
        ctx.font='19px Georgia';ctx.fillText('MINALIMA',96,925);
        const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
        const material=new MeshStandardMaterial({map,roughness:.65,metalness:.12});
        this.modelMaterials.push(material);
        this.printedSpine=new Mesh(new PlaneGeometry(.115,.644),material);
        this.printedSpine.position.set(-.020,0,-.055);
        this.printedSpine.rotation.y=-Math.PI/2;
        this.rig.add(this.printedSpine);
      }
      this.rig.add(gltf.scene);this.render(this.progress);
      window.dispatchEvent(new Event('folioartworkready'));
    });
  }

  /** Keep PBR emboss/foil lighting on the same leaf during its glass reveal. */
  private installCoverOptics(material:MeshPhysicalMaterial){
    material.onBeforeCompile=shader=>{
      const uniforms=this.material.uniforms;
      shader.uniforms.uCoverProgress=uniforms.uProgress;
      shader.uniforms.uCoverSharp=uniforms.uFrom;
      shader.uniforms.uCoverSoft=uniforms.uFromSoft;
      shader.uniforms.uCoverMedium=uniforms.uFromMedium;
      shader.uniforms.uCoverBlur=uniforms.uFromBlur;
      shader.uniforms.uCoverSize=uniforms.uSize;
      shader.vertexShader='varying vec2 vCoverUv;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvCoverUv=uv;');
      shader.fragmentShader=`
        varying vec2 vCoverUv;
        uniform float uCoverProgress;
        uniform vec2 uCoverSize;
        uniform sampler2D uCoverSharp,uCoverSoft,uCoverMedium,uCoverBlur;
      `+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float coverTilt=min(uCoverProgress,1.-uCoverProgress)*3.141592654;
        float coverSine=sin(min(coverTilt,acos(1./1.7)));
        float coverEdge=abs(vCoverUv.x-.5)*2.;
        float coverAspect=.5*uCoverSize.x/uCoverSize.y;
        float coverEye=2.4*max(coverAspect,1.);
        float coverPerspective=coverEye/(coverEye-coverEdge*coverAspect*coverSine);
        vec2 coverUV=vec2(.5+(vCoverUv.x-.5)*cos(min(coverTilt,acos(1./1.7)))*coverPerspective,
                         .5+(vCoverUv.y-.5)*coverPerspective);
        coverUV=clamp(coverUV,.5/uCoverSize,1.-.5/uCoverSize);
        float coverEnergy=sqrt(smoothstep(0.,1.570796327,coverTilt));
        float coverBlur=coverEnergy*mix(.18,1.,pow(smoothstep(0.,.7,coverEdge),1.45));
        vec3 coverInk;
        if(coverBlur<.12)coverInk=mix(texture2D(uCoverSharp,coverUV).rgb,texture2D(uCoverSoft,coverUV).rgb,smoothstep(0.,.12,coverBlur));
        else if(coverBlur<.4)coverInk=mix(texture2D(uCoverSoft,coverUV).rgb,texture2D(uCoverMedium,coverUV).rgb,smoothstep(.12,.4,coverBlur));
        else coverInk=mix(texture2D(uCoverMedium,coverUV).rgb,texture2D(uCoverBlur,coverUV).rgb,smoothstep(.4,1.,coverBlur));
        // At rest use the original print, independent of an offscreen DOM capture.
        diffuseColor.rgb=mix(diffuseColor.rgb,coverInk,smoothstep(0.,.025,coverEnergy))*(1.-.7*coverEnergy*clamp((coverEdge-.26)/.74,0.,1.));
      `);
    };
    material.customProgramCacheKey=()=> 'cover-emboss-glass-v1';
  }

  moveCoverLight(x:number,y:number){
    if(!this.host.hasAttribute('data-cover-turn')||!this.coverFinish||!this.keyLight)return;
    this.keyLight.position.set(-2+x*3,3-y*2,4);
    this.render(this.progress);
  }

  resize() {
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight);
    const pixelRatio=Math.min(window.devicePixelRatio || 1, 2);
    if(width===this.viewportWidth&&height===this.viewportHeight&&pixelRatio===this.pixelRatio)return;
    this.viewportWidth=width;this.viewportHeight=height;
    if(pixelRatio!==this.pixelRatio){this.pixelRatio=pixelRatio;this.renderer.setPixelRatio(pixelRatio);}
    // A transparent gutter accommodates the near edge as it approaches the viewer.
    this.renderer.setSize(Math.round(width*1.4),Math.round(height*1.4),false);
    this.camera.aspect=width/height;
    this.camera.position.z=3;
    this.camera.fov=2*Math.atan((1.4/this.camera.aspect/2)/3)*180/Math.PI;
    this.camera.updateProjectionMatrix();
    this.rig.scale.set(1,(1/this.camera.aspect)/.625,1);
    this.rig.position.set(0,0,0);
    for(const material of this.faceMaterials)material.uniforms.uSize.value.set(width,height);
    this.render(this.progress);
  }

  setTextures(from:HTMLCanvasElement, to:HTMLCanvasElement) {
    if(this.disposed)return;
    const previous = this.textures;
    this.textures = [from, to].map(canvas => {
      const texture = new CanvasTexture(canvas);
      // glTF uses a top-left UV convention; replacement CanvasTextures must not flip Y.
      texture.flipY=false;
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.generateMipmaps = true;
      return texture;
    });
    const previousBlurred=this.blurred;
    const nextBlurred:WebGLRenderTarget[]=[];
    try {
      for(const texture of this.textures){
        for(const level of [.12,.4,1])nextBlurred.push(this.blurTexture(texture,level));
      }
    } catch(error) {
      nextBlurred.forEach(target=>target.dispose());
      this.textures.forEach(texture=>texture.dispose());this.textures=previous;
      throw error;
    }
    this.blurred=nextBlurred;
    for(const material of this.faceMaterials){
      material.uniforms.uFrom.value=this.textures[0];material.uniforms.uTo.value=this.textures[1];
      material.uniforms.uFromSoft.value=this.blurred[0].texture;material.uniforms.uToSoft.value=this.blurred[3].texture;
      material.uniforms.uFromMedium.value=this.blurred[1].texture;material.uniforms.uToMedium.value=this.blurred[4].texture;
      material.uniforms.uFromBlur.value=this.blurred[2].texture;material.uniforms.uToBlur.value=this.blurred[5].texture;
      material.uniforms.uBlur.value=Math.max(0,Number(this.host.dataset.blur)||0);
    }
    previous.forEach(texture => texture.dispose());
    previousBlurred.forEach(target=>target.dispose());
    this.render(this.progress);
  }

  private blurTexture(texture:Texture,level:number) {
    const size=this.material.uniforms.uSize.value as Vector2;
    const width=Math.max(1,Math.round(size.x)),height=Math.max(1,Math.round(size.y));
    const blur=Math.max(0,Number(this.host.dataset.blur)||0)*level;
    // Prefilter through mipmaps before broad blur taps, avoiding repeated text silhouettes.
    const reduction=Math.max(1,blur/3);
    const blurWidth=Math.max(1,Math.ceil(width/reduction)),blurHeight=Math.max(1,Math.ceil(height/reduction));
    const scratch=new WebGLRenderTarget(blurWidth,blurHeight,{depthBuffer:false});
    const output=new WebGLRenderTarget(blurWidth,blurHeight,{depthBuffer:false});
    const material=new ShaderMaterial({
      vertexShader:blurVertex,fragmentShader:blurFragment,depthTest:false,depthWrite:false,
      uniforms:{uMap:{value:texture},uStep:{value:new Vector2(blur/width/2,0)}},
    });
    const geometry=new PlaneGeometry(2,2);
    const scene=new Scene();scene.add(new Mesh(geometry,material));
    const camera=new OrthographicCamera(-1,1,1,-1,0,1);
    try {
      this.renderer.setRenderTarget(scratch);this.renderer.render(scene,camera);
      material.uniforms.uMap.value=scratch.texture;
      material.uniforms.uStep.value.set(0,blur/height/2);
      this.renderer.setRenderTarget(output);this.renderer.render(scene,camera);
      return output;
    } catch(error) {
      output.dispose();throw error;
    } finally {
      this.renderer.setRenderTarget(null);scratch.dispose();geometry.dispose();material.dispose();
    }
  }

  render(progress:number) {
    if(this.disposed)return;
    this.progress = progress;
    if(this.sharedScene)return;
    // One page turn: right to left, 0→180°. No close-and-reopen bounce.
    const coverTurn=this.host.hasAttribute('data-cover-turn');
    const opening=coverTurn?progress:1;
    if(this.frontLeaf)this.frontLeaf.material=coverTurn&&this.coverFinish?this.coverFinish:this.material;
    // The left binding folds into the right half; the right-hand leaf is the cover.
    this.bindingFold.value=(1-opening)*Math.PI;
    if(this.printedSpine)this.printedSpine.visible=coverTurn&&opening<.03;
    this.rig.rotation.set(0,this.shelfYaw,0);
    // Restore all reader-local coordinates after the rig leaves the room scene.
    // Its world-space height must not survive the transfer back to this camera.
    this.rig.position.set(
      -.25*(1-opening)*Math.cos(this.shelfYaw),
      0,
      .25*(1-opening)*Math.sin(this.shelfYaw),
    );
    if(this.leftPage)this.leftPage.visible=!coverTurn||progress===1;
    this.flexibleLeaf?.deform(coverTurn?0:progress);
    if(this.movingPanel)this.movingPanel.rotation.y=-progress*Math.PI;
    for(const material of this.faceMaterials)material.uniforms.uProgress.value=progress;
    if(this.textures.length&&this.model)this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.disposed = true;
    this.host.removeEventListener("readertransferpose",this.transferPose);
    this.host.removeEventListener("readertransferscene",this.transferScene);
    this.rig.removeFromParent();this.roomCover?.dispose();
    this.textures.forEach(texture => texture.dispose());
    this.blurred.forEach(target=>target.dispose());
    this.printedSpine?.geometry.dispose();
    this.model?.traverse(object=>{if(object instanceof Mesh)object.geometry.dispose();});
    disposeMaterialTextures(this.modelMaterials);
    this.modelMaterials.forEach(material=>material.dispose());
    this.faceMaterials.forEach(material=>material.dispose());
    if(this.coverFinish){disposeMaterialTextures([this.coverFinish]);this.coverFinish.dispose();}
    this.host.removeAttribute('data-cover-material');this.scene.clear();
    this.environment?.dispose();
    this.renderer.dispose();
  }
}

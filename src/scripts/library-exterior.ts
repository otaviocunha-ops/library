import {LineSegments,LineBasicMaterial,TextureLoader,InstancedBufferAttribute,Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,PlaneGeometry,CylinderGeometry,InstancedMesh,Object3D,Color,BufferGeometry,Float32BufferAttribute,Matrix4,Vector3,Vector2,DoubleSide,CanvasTexture,SRGBColorSpace,RepeatWrapping} from 'three';
/** A deep broadleaf woodland: tapered branching trunks, dense individual curved leaves,
 * three depth layers and per-leaf GPU gusts. All geometry stays beyond the window. */
export function createLibraryExterior(base:string){
 let disposed=false;
 const root=new Group();root.name='Volumetric broadleaf woodland';root.userData.noShadow=true;
 let seed=91248;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967295;};
 const skyMaterial=new MeshBasicMaterial({color:'#b8d2d2'}),sky=new Mesh(new PlaneGeometry(34,19),skyMaterial);sky.position.set(0,4,-16);root.add(sky);
 // Small deterministic physical surface maps shared by every leaf.
 const size=128,albedoCanvas=document.createElement('canvas'),normalCanvas=document.createElement('canvas');
 albedoCanvas.width=normalCanvas.width=size;albedoCanvas.height=normalCanvas.height=size;
 const ac=albedoCanvas.getContext('2d')!,nc=normalCanvas.getContext('2d')!,albedo=ac.createImageData(size,size),normal=nc.createImageData(size,size),height=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x-size/2)/(size/2),v=y/size;
  const midrib=Math.exp(-u*u*950),veinPhase=(v-Math.abs(u)*.28)*9;
  const veinDistance=Math.abs(veinPhase-Math.round(veinPhase));
  const secondary=Math.exp(-veinDistance*veinDistance*1500)*(1-Math.abs(u)*.6);
  const cells=Math.sin(x*.77+Math.sin(y*.39))*Math.cos(y*.68)*.018;
  height[y*size+x]=midrib*.29+secondary*.15+cells;
  const pigment=.84+.08*Math.sin(y*.078)+.055*Math.sin(x*.23+y*.14)+random()*.06;
  const light=midrib*.14+secondary*.065,index=(y*size+x)*4;
  albedo.data.set([Math.min(255,(pigment+light)*225),Math.min(255,(pigment+light)*244),Math.min(255,(pigment-light*.15)*213),255],index);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=height[y*size+Math.min(size-1,x+1)]-height[y*size+Math.max(0,x-1)];
  const dy=height[Math.min(size-1,y+1)*size+x]-height[Math.max(0,y-1)*size+x];
  const n=new Vector3(-dx*2,-dy*2,1).normalize();normal.data.set([(n.x*.5+.5)*255,(n.y*.5+.5)*255,(n.z*.5+.5)*255,255],(y*size+x)*4);
 }
 ac.putImageData(albedo,0,0);nc.putImageData(normal,0,0);
 const leafMap=new CanvasTexture(albedoCanvas);leafMap.colorSpace=SRGBColorSpace;
 const leafNormal=new CanvasTexture(normalCanvas);
 // Keep the established tree layout when replacing the old procedural bark.
 for(let i=0;i<128*256;i++)random();
 const bark=new MeshStandardMaterial({color:'#ffffff',roughness:.94,normalScale:new Vector2(.85,.85),aoMapIntensity:.65});
 const ready=Promise.all(['color','normal','roughness','ao'].map(name=>new TextureLoader().loadAsync(`${base}textures/library/bark/${name}.jpg`))).then(maps=>{
  if(disposed){maps.forEach(map=>map.dispose());return;}
  for(const map of maps){map.wrapS=map.wrapT=RepeatWrapping;map.anisotropy=8;}
  maps[0].colorSpace=SRGBColorSpace;
  [bark.map,bark.normalMap,bark.roughnessMap,bark.aoMap]=maps;bark.needsUpdate=true;
 });
 // One metre of bark stays one metre on short twigs and tall trunks alike.
 bark.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 barkUv;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
  #ifdef USE_MAP
   vMapUv = vMapUv * barkUv.xy + barkUv.zw;
  #endif
  #ifdef USE_NORMALMAP
   vNormalMapUv = vNormalMapUv * barkUv.xy + barkUv.zw;
  #endif
  #ifdef USE_ROUGHNESSMAP
   vRoughnessMapUv = vRoughnessMapUv * barkUv.xy + barkUv.zw;
  #endif
  #ifdef USE_AOMAP
   vAoMapUv = vAoMapUv * barkUv.xy + barkUv.zw;
  #endif`);
 };
 bark.customProgramCacheKey=()=> 'physical-bark-v1';
 const leaves=new MeshStandardMaterial({color:'#d1e4c6',map:leafMap,normalMap:leafNormal,normalScale:new Vector2(.65,.65),roughness:.94,side:DoubleSide,emissive:'#335244',emissiveIntensity:.18});
 const wind={value:0};leaves.onBeforeCompile=shader=>{shader.uniforms.woodlandTime=wind;shader.vertexShader='uniform float woodlandTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 float phase=instanceMatrix[3].x*1.9+instanceMatrix[3].z*.84;
 transformed.x += sin(woodlandTime*1.1+phase)*.45*position.y;
 transformed.z += sin(woodlandTime*2.2+phase*3.1)*.32*position.y;
 #endif`);};
 // Curved elliptical leaf, twelve outline points and raised central vein; no alpha cards.
 const geo=new BufferGeometry(),positions:number[]=[],uvs:number[]=[];
 const edge=(a:number)=>new Vector3(Math.sin(a)*.42,Math.cos(a)*.88,.075*Math.sin(a)**2);
 for(let i=0;i<12;i++){const a=edge(i/12*Math.PI*2),b=edge((i+1)/12*Math.PI*2);positions.push(0,0,.115,a.x,a.y,a.z,b.x,b.y,b.z);uvs.push(.5,.5,a.x/.84+.5,a.y/1.76+.5,b.x/.84+.5,b.y/1.76+.5);}
 geo.setAttribute('position',new Float32BufferAttribute(positions,3));geo.setAttribute('uv',new Float32BufferAttribute(uvs,2));geo.computeVertexNormals();
 const branchGeo=new CylinderGeometry(.27,1,1,12,3),branchData:{a:Vector3;b:Vector3;r:number}[]=[],leafData:{p:Vector3;s:number;c:Color}[]=[];
 // Canopies overlap across depth, yet actual leaf shadows and parallax remain.
 for(let row=0;row<3;row++)for(let t=0;t<7;t++){
  const x=-6+t*2+random()*.9,z=-5.4-row*2.65-random()*.8,h=3.5+random()*2.8;
  const base=new Vector3(x,-4.0,z),top=new Vector3(x+(random()-.5)*.6,h-3.75,z+(random()-.5)*.5);
  branchData.push({a:base,b:top,r:.075+random()*.065});
  for(let j=0;j<13;j++){
   const angle=random()*Math.PI*2,level=.30+random()*.67,length=.5+random()*1.35;
   const a=base.clone().lerp(top,level),b=a.clone().add(new Vector3(Math.cos(angle)*length,.4+random()*.6,Math.sin(angle)*length));b.z=Math.min(-5.0,b.z);branchData.push({a,b,r:.015+(1-level)*.035});
   for(let k=0;k<4;k++){
    const c=b.clone().add(new Vector3((random()-.5)*1.1,(random()-.25)*.8,(random()-.5)*1.1));c.z=Math.min(-5.0,c.z);branchData.push({a:b,b:c,r:.006+random()*.009});
    for(let l=0;l<42;l++){
     const theta=random()*Math.PI*2,yy=random()*2-1,rr=Math.cbrt(random())*.52,r=Math.sqrt(1-yy*yy)*rr;
     const p=c.clone().add(new Vector3(Math.cos(theta)*r,yy*rr*.65,Math.sin(theta)*r));
     // Leaves stay behind the architectural reveal even during wind.
     p.z=Math.min(-4.85,p.z);leafData.push({p,s:.044+random()*.043,c:new Color().setHSL(.27+random()*.095,.20+random()*.22,.19+random()*.22+row*.025)});
    }
   }
  }
 }
 // Understory and distant crowns fill the lower sightline. Their supporting trunks
 // descend below the camera field; only irregular interlocking foliage is visible.
 for(let row=0;row<2;row++)for(let ix=0;ix<15;ix++)for(let iy=0;iy<3;iy++){
  const center=new Vector3(-6+ix*.86+(random()-.5)*.35,-1.5+iy*.78+(random()-.5)*.3,-6.5-row*3.2-random()*.8);
  for(let i=0;i<140;i++){
   const a=random()*Math.PI*2,v=random()*2-1,r=Math.cbrt(random())*.69,horizontal=Math.sqrt(1-v*v)*r;
   const p=center.clone().add(new Vector3(Math.cos(a)*horizontal,v*r*.8,Math.sin(a)*horizontal));
   leafData.push({p,s:.058+random()*.041,c:new Color().setHSL(.31+random()*.045,.18+random()*.18,.24+random()*.14+row*.025)});
  }
 }
 const barkUvs=new Float32Array(branchData.length*4);
 branchData.forEach(({a,b,r},i)=>barkUvs.set([Math.PI*2*r*.635,a.distanceTo(b),(i*.6180339)%1,(i*.381966)%1],i*4));
 branchGeo.setAttribute('barkUv',new InstancedBufferAttribute(barkUvs,4));
 const dummy=new Object3D(),up=new Vector3(0,1,0),branches=new InstancedMesh(branchGeo,bark,branchData.length);
 branchData.forEach(({a,b,r},i)=>{dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());dummy.scale.set(r,a.distanceTo(b),r);dummy.updateMatrix();branches.setMatrixAt(i,dummy.matrix);});branches.castShadow=true;root.add(branches);
 // Spatial batches retain every leaf and its original transform/colour. Conservative
 // wind bounds let each camera/shadow frustum skip entire invisible tree regions.
 const regions=new Map<string,{matrix:Matrix4;color:Color}[]>();
 leafData.forEach(({p,s,c})=>{
  dummy.position.copy(p);dummy.rotation.set(random()*Math.PI,random()*Math.PI*2,random()*Math.PI*2);dummy.scale.setScalar(s);dummy.updateMatrix();
  const key=`${Math.floor(p.x/2)}:${Math.floor(p.z/2)}`,region=regions.get(key)||[];
  region.push({matrix:dummy.matrix.clone(),color:c});regions.set(key,region);
 });
 for(const [key,region] of regions){
  const canopy=new InstancedMesh(geo,leaves,region.length);canopy.name=`Woodland leaves ${key}`;
  region.forEach(({matrix,color},i)=>{canopy.setMatrixAt(i,matrix);canopy.setColorAt(i,color);});
  canopy.computeBoundingBox();canopy.computeBoundingSphere();
  // Maximum displacement is < 0.08 m at the largest authored leaf scale.
  canopy.boundingBox!.expandByScalar(.15);canopy.boundingSphere!.radius+=.15;root.add(canopy);
 }

 const rainGeometry=new BufferGeometry(),rainPositions=new Float32Array(900*6);
 const drops=Array.from({length:900},()=>({x:random()*11-5.5,y:random()*9,z:-3.1-random()*7,speed:3+random()*3}));
 rainGeometry.setAttribute('position',new Float32BufferAttribute(rainPositions,3));
 const rainMaterial=new LineBasicMaterial({color:0x8aa8d0,transparent:true,opacity:.32,depthWrite:false});
 const rain=new LineSegments(rainGeometry,rainMaterial);rain.frustumCulled=false;root.add(rain);
 const nightSky=new Color('#071021'),flashSky=new Color('#adc5ed'),nightBark=new Color('#526783'),flashBark=new Color('#ffffff');
 leaves.emissive.set('#3b567d');
 let nextFlash=5,flashStart=-100,lastTime=0,audio:AudioContext|undefined;
 const unlock=()=>{if(disposed)return;audio??=new AudioContext();if(audio.state==='suspended')void audio.resume();};
 // Browser sound permission is obtained through the visitor's first interaction.
 document.addEventListener('pointerdown',unlock,{once:true});
 const thunder=(muffle:number)=>{
  if(!audio||audio.state!=='running')return;
  const duration=3.8,buffer=audio.createBuffer(1,audio.sampleRate*duration,audio.sampleRate),data=buffer.getChannelData(0);
  let low=0;
  for(let i=0;i<data.length;i++){low=(low+(Math.random()*2-1)*.035)/1.035;data[i]=low*6;}
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  source.buffer=buffer;filter.type='lowpass';filter.frequency.value=400-muffle*180;
  source.connect(filter).connect(gain).connect(audio.destination);
  const start=audio.currentTime+.65;
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.28-muffle*.1,start+.25);gain.gain.exponentialRampToValueAtTime(.001,start+duration);
  source.start(start);source.stop(start+duration);
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
 };
 return {root,ready,dispose(){disposed=true;document.removeEventListener('pointerdown',unlock);if(audio)void audio.close();},update(time:number,dark:number){
  wind.value=time*1.6;
  if(time-lastTime>1)nextFlash=time+4;
  if(time>nextFlash){flashStart=time;nextFlash=time+9+random()*12;thunder(dark);}
  lastTime=time;
  const elapsed=time-flashStart;
  const flash=elapsed>=0&&elapsed<.7?Math.exp(-elapsed*9)+.65*Math.exp(-Math.pow((elapsed-.23)/.055,2)):0;
  skyMaterial.color.copy(nightSky).lerp(flashSky,flash*.8);
  leaves.emissiveIntensity=.035+flash*.4;
  bark.color.copy(nightBark).lerp(flashBark,flash);
  const attribute=rainGeometry.getAttribute('position');
  drops.forEach((drop,i)=>{
   const y=3-((time*drop.speed+drop.y)%8),x=drop.x+(y-3)*.13;
   attribute.setXYZ(i*2,x,y,drop.z);attribute.setXYZ(i*2+1,x+.025,y+.19,drop.z);
  });
  attribute.needsUpdate=true;rainMaterial.opacity=.23+flash*.5;
  return flash;
 }};
}

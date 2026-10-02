import {disposeObjectResources,freezeLocalTransforms,instanceStaticMeshes} from './scene-optimization';
import {createLibraryCords} from './library-cords';
import {createLibraryGhost} from './library-ghost';
import {createGLTFLoader} from './gltf-loader';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {createLibraryExterior} from './library-exterior';
import {InstancedMesh,Object3D,Box3,BufferAttribute,CanvasTexture,MeshPhysicalMaterial,Vector2,Vector3,Plane,Camera,PointLight,SpotLight,Group,HemisphereLight,Mesh,MeshStandardMaterial,PlaneGeometry,RectAreaLight,TextureLoader,RepeatWrapping,SRGBColorSpace,LinearSRGBColorSpace,Color,Texture} from 'three';
/** One architectural room, assembled from independently authored Blender components. */
export function createMidnightLibrary(base:string){
 let disposed=false;
 const root=new Group();root.name='Folio reading library';root.position.z=-1.25;root.rotation.y=-.10;
 const loader=new TextureLoader(),clipping=[new Plane(),new Plane()];
 const luminous=new Map<MeshStandardMaterial,number>();
 // CC0 woven linen: photographic colour, tangent-space normal and roughness.
 const linenMaps=Promise.all(['color','normal','roughness'].map(name=>loader.loadAsync(`${base}textures/library/linen/${name}.jpg`)));
 const upholstered=new Set<MeshStandardMaterial>();
 async function applyUpholstery(group:Group){
  const sources=await linenMaps;
  if(disposed)return;
  group.traverse(object=>{
   if(!(object instanceof Mesh))return;
   for(const material of Array.isArray(object.material)?object.material:[object.material]){
    if(!(material instanceof MeshStandardMaterial)||upholstered.has(material))continue;
    const name=material.name,sofa=name==='Warm grey flax sofa weave',pillow=name==='Faded charcoal olive cushions',bench=name==='Flax upholstery',tartan=name==='Muted tobacco olive tartan wool',chair=name==='Aged dark umber textured upholstery';
    if(!sofa&&!pillow&&!bench&&!tartan&&!chair)continue;
    upholstered.add(material);
    if(!tartan){
     // Project by physical surface dimensions instead of the old spherical cushion UVs.
     const geometry=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
     const position=geometry.attributes.position,normal=geometry.attributes.normal,uv=new Float32Array(position.count*2);
     for(let i=0;i<position.count;i+=3){
      const nx=Math.abs(normal.getX(i)+normal.getX(i+1)+normal.getX(i+2)),ny=Math.abs(normal.getY(i)+normal.getY(i+1)+normal.getY(i+2)),nz=Math.abs(normal.getZ(i)+normal.getZ(i+1)+normal.getZ(i+2));
      for(let j=i;j<i+3;j++){uv[j*2]=(nx>ny&&nx>nz?position.getZ(j):position.getX(j))*2.4;uv[j*2+1]=(ny>nx&&ny>nz?position.getZ(j):position.getY(j))*2.4;}
     }
     geometry.setAttribute('uv',new BufferAttribute(uv,2));geometry.deleteAttribute('tangent');object.geometry.dispose();object.geometry=geometry;
    }

    const maps=sources.map((source,index)=>{const map=source.clone();map.flipY=false;map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(tartan?1.2:chair?.65:pillow?.65:.8,tartan?1.2:chair?.65:pillow?.65:.8);map.anisotropy=8;if(index===0)map.colorSpace=SRGBColorSpace;map.needsUpdate=true;return map;});
    material.normalMap?.dispose();material.roughnessMap?.dispose();material.normalMap=maps[1];material.normalScale.set(chair?.95:.8,chair?.95:.8);material.roughnessMap=maps[2];material.roughness=.96;material.metalness=0;
    if(!tartan){
     material.map?.dispose();material.map=maps[0];material.color.set('#ffffff');
     // Dye the sampled fibres while retaining their luminance variations.
     const tint=chair?'0.36, 0.31, 0.22':pillow?'0.43, 0.47, 0.32':bench?'1.06, 0.94, 0.73':'0.94, 0.86, 0.73';
     material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\nfloat fibre = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = fibre * vec3(${tint});`);};
     material.customProgramCacheKey=()=>`linen-dye-${name}`;
    }else maps[0].dispose();
    const dye=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
     dye.call(material,shader,renderer);
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor = 0.88 + 0.12 * roughnessFactor;');
    };
    material.customProgramCacheKey=()=>`matte-woven-${name}`;
    if(material instanceof MeshPhysicalMaterial){material.clearcoat=0;material.specularIntensity=.22;material.sheen=.12;material.sheenColor.set(chair?'#655c47':pillow?'#777e58':'#b3a790');material.sheenRoughness=1;}

    material.needsUpdate=true;
   }
  });
 }

 function prepare(group:Group){group.traverse(object=>{
  if(!(object instanceof Mesh))return;
  const materials=Array.isArray(object.material)?object.material:[object.material];
  // Printed wraps sit only 0.3 mm above opaque cover boards. Casting both
  // surfaces with a 2 mm normal bias makes the ink shadow its own backing.
  // Boards retain the book silhouette; artwork still receives room shadows.
  const printedWrap=group.name==='bookcases'&&materials.every(material=>material.name.startsWith('Edition | '));
  if(printedWrap)object.userData.noCastShadow=true;
  object.castShadow=!group.userData.noShadow&&!printedWrap;object.receiveShadow=!group.userData.noShadow;
  for(const material of materials){
   material.clippingPlanes=clipping;
   if(material instanceof MeshStandardMaterial){
    if(/oak|wood|walnut/i.test(material.name)){
     material.metalness=0;material.metalnessMap=null;material.roughnessMap=null;material.roughness=.78;
     if(material instanceof MeshPhysicalMaterial){material.clearcoat=.04;material.clearcoatRoughness=.7;}
    }
    if(/wool|cotton/i.test(material.name)){material.metalness=0;material.roughnessMap=null;material.roughness=.98;}
   }
   // Procedural upholstery maps store scene-linear pigment values.
   if(group.name==='seating'&&material instanceof MeshStandardMaterial&&material.map){material.map.colorSpace=LinearSRGBColorSpace;material.map.needsUpdate=true;}
   if(material instanceof MeshPhysicalMaterial&&material.sheen>0){material.sheen=.18;material.sheenColor.set("#766955");material.sheenRoughness=.9;}
   if(material.name.startsWith("Antique Persian"))material.color.setRGB(.88,.72,.66);
   if(material instanceof MeshPhysicalMaterial&&material.name.startsWith('Stained glass')){
    material.transmission=.4;material.thickness=.008;material.ior=1.48;
    material.roughness=.19;material.metalness=0;
    material.attenuationColor.copy(material.color);material.attenuationDistance=.16;
    material.clearcoat=.55;material.clearcoatRoughness=.12;
   }
   if(material instanceof MeshStandardMaterial&&material.emissiveIntensity>0&&material.emissive.getHex()!==0)luminous.set(material,material.name.startsWith('Stained glass')?1.4:material.name==='ReadingShade'?1.25:material.emissiveIntensity);
   for(const value of Object.values(material))if(value instanceof Texture)value.anisotropy=4;
  }
 });}
 // Every component is authored in the same metre-scale coordinate system.
 const ready=Promise.all(['room-shell','rug','poltrona','sofa','bookcases','window'].map(async name=>{
  const {scene}=await createGLTFLoader().loadAsync(`${base}models/library/${name}-web.glb`);
  if(disposed){disposeObjectResources(scene);return;}
  scene.name=name;
  if(name==='poltrona'||name==='sofa'){
   // Normalize imported units without distorting the supplied model or its materials.
   scene.updateMatrixWorld(true);
   const bounds=new Box3().setFromObject(scene),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
   const scale=name==='poltrona'?.95/size.y:2.45/size.x;
   const normalized=new Group();normalized.add(scene);normalized.scale.setScalar(scale);
   scene.position.add(new Vector3(-center.x,-bounds.min.y,-center.z));
   const placement=new Group();placement.add(normalized);
   placement.position.set(name==='poltrona'?-1.55:2.2,-1.25,name==='poltrona'?-.6:.5);
   placement.rotation.y=name==='poltrona'?-Math.PI/2+.15:-.36;
   scene.traverse(object=>{
    if(!(object instanceof Mesh))return;
    object.castShadow=true;object.receiveShadow=true;
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
     material.clippingPlanes=clipping;
     if(material instanceof MeshStandardMaterial){
      const fabric=name==='poltrona'?/^(Base|Pillow)$/i.test(material.name):/velvet|outside|pillow/i.test(material.name);
      if(fabric){
       // Imported packed maps made non-metallic upholstery reflect like varnish.
       // Keep the authored pigment, normal detail and occlusion, not its metal response.
       material.metalness=0;material.metalnessMap=null;
       material.roughnessMap=null;material.roughness=.96;material.envMapIntensity=.3;
       if(!material.normalMap){material.bumpMap=weave;material.bumpScale=.0007;}
       if(material instanceof MeshPhysicalMaterial){material.clearcoat=0;material.specularIntensity=.25;material.sheen=.18;material.sheenRoughness=1;material.sheenColor.set('#8d7561');}
       material.needsUpdate=true;
      }
     }
     if(name==='sofa'&&material instanceof MeshStandardMaterial){
      if(/golden/i.test(material.name)){
       material.emissiveMap=null;material.emissive.set(0x000000);material.emissiveIntensity=0;
       material.map=wood;material.normalMap=normal;material.roughnessMap=rough;
       material.normalScale.set(.23,.23);material.color.set('#805438');
       material.metalness=0;material.metalnessMap=null;material.roughness=.78;
       if(material instanceof MeshPhysicalMaterial){material.clearcoat=.12;material.clearcoatRoughness=.55;}
       material.needsUpdate=true;
      }
      else if(/velvet|outside/i.test(material.name))material.color.set('#795039');
      else if(/pillow/i.test(material.name))material.color.set('#a17a55');
     }
     for(const value of Object.values(material))if(value instanceof Texture)value.anisotropy=8;
    }
   });
   freezeLocalTransforms(placement);root.add(placement);
  }else{
   prepare(scene);if(name==='room-shell')await applyUpholstery(scene);
   if(disposed){disposeObjectResources(scene);return;}
   instanceStaticMeshes(scene,mesh=>/cup/i.test(mesh.name));freezeLocalTransforms(scene);scene.traverse(object=>{if(/cup/i.test(object.name))object.matrixAutoUpdate=true;});root.add(scene);
  }
 }));
 const wood=loader.load(`${base}textures/wood/Wood049_1K-JPG_Color.jpg`);wood.colorSpace=SRGBColorSpace;
 const normal=loader.load(`${base}textures/wood/Wood049_1K-JPG_NormalGL.jpg`),rough=loader.load(`${base}textures/wood/Wood049_1K-JPG_Roughness.jpg`);
 for(const map of [wood,normal,rough]){map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(1.7,1);map.anisotropy=4;}
 const grain=document.createElement('canvas');grain.width=grain.height=128;const ctx=grain.getContext('2d')!,pixels=ctx.createImageData(128,128);let seed=73;
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=118+(seed/4294967295)*28+(x%3===0?10:0)+(y%3===0?7:0),i=(y*128+x)*4;pixels.data.set([n,n,n,255],i);}ctx.putImageData(pixels,0,0);
 const weave=new CanvasTexture(grain);weave.wrapS=weave.wrapT=RepeatWrapping;weave.repeat.set(8,10);
 const walnut=new MeshPhysicalMaterial({map:wood,normalMap:normal,normalScale:new Vector2(.18,.18),color:'#887055',roughness:.72,clearcoat:.035,clearcoatRoughness:.72});
 const plaster=new MeshStandardMaterial({color:'#5b4934',roughness:.96,bumpMap:weave,bumpScale:.004});
 const bronze=new MeshStandardMaterial({color:'#80704b',metalness:.78,roughness:.37});
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,material:MeshStandardMaterial=walnut)=>{const mesh=new Mesh(new RoundedBoxGeometry(w,h,d,1,Math.min(.003,w/5,h/5,d/5)),material);mesh.position.set(x,y,z);root.add(mesh);return mesh;};
 // Solid walls around the exact window opening, not transparent transition planes.
 box(8,12,.09,-4.65,0,-2.33,plaster);box(8,12,.09,5.65,0,-2.33,plaster);
 box(2.3,5,.09,.5,3.72,-2.33,plaster);box(2.3,5,.09,.5,-3.35,-2.33,plaster);
 const floor=walnut.clone();floor.color.set('#9c8060');floor.roughness=.84;
 // Extend past the rug and foreground furniture so the floor edge stays out of view.
 // All boards share geometry and finish: instancing retains every board and grain
 // orientation while submitting the floor once per render/shadow pass.
 const planks=new InstancedMesh(new RoundedBoxGeometry(.895,.04,.43,1,.003),floor,18*19);
 const boardTransform=new Object3D();let boardIndex=0;
 for(let row=0;row<18;row++)for(let col=-9;col<10;col++){
  boardTransform.position.set(col*.9+(row%2)*.45,-1.27,-2.1+row*.435);
  boardTransform.rotation.y=(row+col)%3===0?Math.PI:0;
  boardTransform.updateMatrix();planks.setMatrixAt(boardIndex++,boardTransform.matrix);
 }
 root.add(planks);
 box(16,.12,.08,0,-1.15,-2.24);box(16,.05,.10,0,1.29,-2.24);
 const garden=createLibraryExterior(base);prepare(garden.root);
 // LineSegments (rain) need the same section clipping as architectural meshes.
 garden.root.traverse(object=>{
  const drawable=object as Mesh;
  if(drawable.material)for(const material of Array.isArray(drawable.material)?drawable.material:[drawable.material]){
   material.clippingPlanes=clipping;material.needsUpdate=true;
  }
 });
 freezeLocalTransforms(garden.root);root.add(garden.root);
 const glass=new MeshPhysicalMaterial({color:'#cbd8d1',transparent:true,opacity:.035,roughness:.18,metalness:.1,clearcoat:.7,depthWrite:false});
 const pane=new Mesh(new PlaneGeometry(2.23,2.03),glass);pane.position.set(.5,.185,-2.20);root.add(pane);
 box(2.95,.024,.032,.5,1.29,-1.94,bronze);
 const cloth=new MeshPhysicalMaterial({color:'#3d4837',roughness:.98,bumpMap:weave,bumpScale:.005,sheen:.75,sheenColor:'#a5a690',sheenRoughness:.9,side:2});
 const panels=[-1,1].map(side=>{
  const geo=new PlaneGeometry(1.24,2.22,64,24),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,Math.cos(x*Math.PI*18)*.043+Math.sin(y*3+x*6)*.008);}geo.computeVertexNormals();
  const mesh=new Mesh(geo,cloth);mesh.position.set(.5+side*1.30,.15,-1.96);root.add(mesh);return mesh;
 });
 // Daylight enters at the actual window, rather than from a camera-facing softbox.
 const daylight=new RectAreaLight('#dcecff',2.4,2.15,1.95);daylight.position.set(.5,.32,-2.04);daylight.lookAt(-.4,-.65,1.1);daylight.userData.libraryLight=true;root.add(daylight);
 const bounce=new RectAreaLight('#ffe0b8',.65,2.5,2);bounce.position.set(-2,.6,.8);bounce.lookAt(0,-.25,-2);bounce.userData.libraryLight=true;root.add(bounce);
 const ambient=new HemisphereLight(0xa1b4c0,0x29190c,.14);ambient.userData.libraryLight=true;root.add(ambient);
 const shelfLights=[-2.65,2.9].map(x=>{const light=new RectAreaLight('#ffc778',2.6,2,.10);light.position.set(x,1.16,-1.66);light.lookAt(x,-.3,-2.1);light.userData.libraryLight=true;root.add(light);return light;});
 // Warm spill from the glass bowl and the linen shade also reaches walls and ceiling.
 const lamp=new PointLight(0xffbd68,1.5,6,2);lamp.position.set(-.12,.72,-.7);lamp.userData.libraryLight=true;root.add(lamp);
 const readingLamp=new PointLight(0xffc47b,.95,3.5,2);readingLamp.position.set(-.94,.42,-1.38);readingLamp.userData.libraryLight=true;root.add(readingLamp);
 const spot=(color:number,intensity:number,position:number[],target:number[],angle:number,resolution:number)=>{
  const light=new SpotLight(color,intensity,9,angle,.72,2);light.position.set(...position as [number,number,number]);light.target.position.set(...target as [number,number,number]);light.castShadow=true;
  light.shadow.mapSize.set(resolution,resolution);light.shadow.bias=-.00012;light.shadow.normalBias=.002;light.shadow.radius=3;light.shadow.camera.near=.05;light.userData.libraryLight=true;root.add(light,light.target);return light;
 };
 // The frame casts the daylight shadow; the two open shade bottoms form warm pools.
 const windowSun=spot(0xffedcf,7.5,[.9,1.04,-2.65],[-1.15,-1.25,.6],.69,1024);
 const pendantPool=spot(0xffca7a,3.2,[-.12,.47,-.7],[-.12,-1.25,-.45],.86,1024);
 const readingPool=spot(0xffc677,1.8,[-.94,.24,-1.38],[-1.05,-1.25,-.42],.72,512);
 // Prepare only architectural meshes here; exterior shadow policy stays separate.
 for(const object of root.children)if(object instanceof Mesh){object.castShadow=true;object.receiveShadow=true;for(const m of Array.isArray(object.material)?object.material:[object.material])m.clippingPlanes=clipping;}
 const cords=createLibraryCords(root,clipping);
 const ghost=createLibraryGhost(root,clipping,cords);
 void ready.then(()=>ghost.mischief.bindCup());
 const clipInside=new Vector3(),clipLeft=new Vector3(),clipRight=new Vector3();
 windowSun.color.set(0xaecaff);
 root.visible=false;
 return {root,cords,dispose:()=>{disposed=true;ghost.mischief.dispose();garden.dispose();root.traverse(object=>{if(object instanceof SpotLight)object.shadow.map?.dispose();});},ready:Promise.all([ready,garden.ready]),clip(camera:Camera,top:number,bottom:number,height:number){
  ghost.mischief.setCamera(camera);
  const inside=clipInside.set(0,1-(top+bottom)/height,0).unproject(camera);
  for(let i=0;i<2;i++){const y=1-2*(i===0?top:bottom)/height;clipping[i].setFromCoplanarPoints(clipLeft.set(-1,y,0).unproject(camera),clipRight.set(1,y,0).unproject(camera),camera.position);if(clipping[i].distanceToPoint(inside)<0)clipping[i].negate();}
 },update(closure:number,reveal:number,anchor:number,reduced=false,pendantDim=0,readingDim=0){
  root.visible=reveal>.001&&Math.abs(anchor)<4;root.position.y=anchor;
  panels.forEach((panel,i)=>{const side=i===0?-1:1;panel.scale.x=.20+.80*closure;panel.position.x=.5+side*(1.30-.695*closure);});
  const flash=root.visible?garden.update(reduced?0:performance.now()/1000,closure):0;
  const light=(1-closure)**2;
  const pendant=1-pendantDim,reading=1-readingDim;
  const remaining=.5*light+.3*pendant+.2*reading;
  ambient.intensity=.025+.085*remaining;daylight.intensity=(.48+flash*8)*light;
  bounce.intensity=(.06+flash*.8)*light+.15*pendant+.09*reading+.01;
  lamp.intensity=.85*pendant;readingLamp.intensity=.55*reading;
  windowSun.intensity=(.42+flash*24)*light;pendantPool.intensity=3.5*pendant;readingPool.intensity=2.2*reading;
  for(const lightSource of shelfLights)lightSource.intensity=1.55*pendant;
  for(const [material,intensity] of luminous)material.emissiveIntensity=intensity*(material.name==='ReadingShade'?reading:pendant);
  const animated=root.visible&&closure<.99&&!reduced;

  const ghostMoving=ghost.update(performance.now()/1000,1-remaining,reduced,root.visible);
  lamp.intensity*=ghost.mischief.lampFactor;pendantPool.intensity*=ghost.mischief.lampFactor;
  for(const [material] of luminous)if(material.name!=='ReadingShade')material.emissiveIntensity*=ghost.mischief.lampFactor;
  for(const lightSource of [windowSun,pendantPool,readingPool])lightSource.shadow.autoUpdate=lightSource.intensity>0;
  return (root.visible&&cords.update())||animated||ghostMoving;
 }};
}

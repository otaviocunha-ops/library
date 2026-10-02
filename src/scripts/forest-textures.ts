import {MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,TextureLoader} from 'three';

/** Supplied photo scans; scalar maps stay in linear color space. */
export function applyForestTextures(material:MeshStandardMaterial,kind:'ground'|'bark',ready?:()=>void){
 if(kind==='ground'){
  applyScannedMaterial(material,{map:'mud_forest_diff_4k.jpg',bumpMap:'mud_forest_disp_4k-lossless.webp'},[28,28],.045,ready);
  return;
 }
 let disposed=false;material.addEventListener('dispose',()=>{disposed=true;});
 const loader=new TextureLoader();
 const ground=false;
 const prefix=ground?'GroundWoodChips001':'BarkPoplar001';
 const resolution=ground?'2K':'4K';
 const repeat=ground?[28,28]:[2,3];
 const files={map:'COL',bumpMap:ground?'BUMP':'DISP',aoMap:'AO'} as const;
 for(const slot of ['map','bumpMap','aoMap'] as const){
  loader.load(`${import.meta.env.BASE_URL}dinosaurs/textures/${prefix}_${files[slot]}_${resolution}.jpg`,map=>{
   if(disposed){map.dispose();return;}
   map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(repeat[0],repeat[1]);map.anisotropy=8;
   if(slot==='map')map.colorSpace=SRGBColorSpace;
   const previous=material[slot];material[slot]=map;
   if(previous&&previous!==material.map&&previous!==material.bumpMap)previous.dispose();
   material.color.set('#ffffff');material.bumpScale=ground?.055:.065;
   material.roughness=.95;material.aoMapIntensity=.55;
   material.needsUpdate=true;ready?.();
  });
 }
}

export function applyScannedMaterial(material:MeshStandardMaterial,files:Partial<Record<'map'|'emissiveMap'|'bumpMap'|'normalMap'|'alphaMap'|'roughnessMap',string>>,repeat:[number,number],bumpScale:number,ready?:()=>void){
 let disposed=false;material.addEventListener('dispose',()=>{disposed=true;});
 const loader=new TextureLoader();
 for(const [key,file] of Object.entries(files)){
  const slot=key as keyof typeof files;
  loader.load(`${import.meta.env.BASE_URL}dinosaurs/textures/${file}`,map=>{
   if(disposed){map.dispose();return;}
   map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(...repeat);map.anisotropy=8;
   if(slot==='map'||slot==='emissiveMap')map.colorSpace=SRGBColorSpace;
   const old=material[slot];material[slot]=map;
   if(old&&old!==material.map&&old!==material.bumpMap)old.dispose();
   if(slot==='normalMap'){material.bumpMap=null;material.normalScale.set(.6,.6);}
   if(slot==='alphaMap')material.alphaTest=.45;
   material.color.set('#ffffff');material.bumpScale=bumpScale;material.roughness=files.roughnessMap?1:.92;
   material.needsUpdate=true;ready?.();
  });
 }
}

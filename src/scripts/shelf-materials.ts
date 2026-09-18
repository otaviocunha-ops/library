import { MeshPhysicalMaterial, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import additions from '../data/shelf-additions.json';
const cache=new Map<string,Promise<Texture[]>>();
/** All three atlas maps share exactly the same UV crop: back | spine | front. */
export async function shelfMaterial(id:string,face:'front'|'back'|'spine'){
  const book=additions.find(book=>book.id===id)!;
  if(!cache.has(id)){
    const loader=new TextureLoader(),base=`${import.meta.env.BASE_URL}textures/books/${id}/`;
    cache.set(id,Promise.all(['diffuse.webp','bump.png','foil.png'].map(file=>loader.loadAsync(base+file))));
  }
  const [w,s]=book.atlas,total=2*w+s,start=face==='back'?0:face==='spine'?w:w+s,width=face==='spine'?s:w;
  const maps=(await cache.get(id)!).map(texture=>{const copy=texture.clone();copy.offset.set(start/total,0);copy.repeat.set(width/total,1);copy.anisotropy=8;copy.needsUpdate=true;return copy;});
  maps[0].colorSpace=SRGBColorSpace;
  const material=new MeshPhysicalMaterial({map:maps[0],bumpMap:maps[1],bumpScale:.0011,metalnessMap:maps[2],metalness:1,roughness:.72,clearcoatMap:maps[2],clearcoat:.85,clearcoatRoughness:.18,envMapIntensity:1.1});
  // Reflective ink is smoother than the surrounding paper, using the same foil mask.
  material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.23, metalnessFactor);');};
  material.customProgramCacheKey=()=> 'shelf-foil-v1';
  return material;
}

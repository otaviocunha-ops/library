import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** GLTFLoader that also decodes EXT_meshopt_compression (compressed scene models). */
export function createGLTFLoader(){
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

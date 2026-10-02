import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import sharp from 'sharp';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const parse=data=>{const size=data.readUInt32LE(12);return {json:JSON.parse(data.subarray(20,20+size)),binary:data.subarray(28+size)};};
for(const name of ['folio-interactive','glass-book-bound'])test(`${name}: all geometry streams, images and authored scene data preserved`,async()=>{
 const source=parse(await fs.readFile(`public/models/${name}.glb`)),output=parse(await fs.readFile(`public/models/${name}-lossless.glb`));
 assert.deepEqual(output.json.nodes,source.json.nodes);assert.deepEqual(output.json.meshes,source.json.meshes);assert.deepEqual(output.json.accessors,source.json.accessors);assert.deepEqual(output.json.materials,source.json.materials);assert.deepEqual(output.json.images,source.json.images);assert.deepEqual(output.json.textures,source.json.textures);
 for(const [i,v] of source.json.bufferViews.entries()){
  const original=source.binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),view=output.json.bufferViews[i],compression=view.extensions?.EXT_meshopt_compression;
  let decoded;
  if(compression){decoded=new Uint8Array(view.byteLength);MeshoptDecoder.decodeGltfBuffer(decoded,compression.count,compression.byteStride,output.binary.subarray(compression.byteOffset,compression.byteOffset+compression.byteLength),compression.mode,compression.filter);}
  else decoded=output.binary.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
  assert.deepEqual(Buffer.from(decoded),original,`view ${i}`);
 }
});
for(const name of ['mud_forest_disp_4k','dark_rock_disp_4k','marble_rock_01_disp_4k','plants_0001_normal_opengl_2k'])test(`${name}: full resolution and every RGBA value unchanged`,async()=>{
 const source=sharp(`public/dinosaurs/textures/${name}.png`),output=sharp(`public/dinosaurs/textures/${name}-lossless.webp`);
 const a=await source.metadata(),b=await output.metadata();assert.equal(a.width,b.width);assert.equal(a.height,b.height);
 assert.deepEqual(await source.ensureAlpha().raw().toBuffer(),await output.ensureAlpha().raw().toBuffer());
});

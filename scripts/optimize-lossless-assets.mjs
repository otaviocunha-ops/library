/** No simplification, quantization, image resizing, or lossy encoding. Every compressed
 * geometry stream is decoded and compared byte-for-byte before writing its output. */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {MeshoptEncoder} from 'meshoptimizer/encoder';
import {MeshoptDecoder} from 'meshoptimizer/decoder';
import sharp from 'sharp';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const report=[];
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
async function compressModel(file){
 const input=await fs.readFile(file),jsonSize=input.readUInt32LE(12);
 const json=JSON.parse(input.subarray(20,20+jsonSize)),binary=input.subarray(28+jsonSize);
 assert.equal(json.buffers.length,1);assert.ok(!json.buffers[0].uri);
 const views=json.bufferViews||[],chunks=[];let offset=0;
 const add=bytes=>{const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}const start=offset;chunks.push(bytes);offset+=bytes.length;return start;};
 const sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
 let compressed=0;
 for(const [index,view] of views.entries()){
  const original=binary.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
  const accessors=json.accessors.filter(a=>a.bufferView===index);
  const accessor=accessors[0];
  const stride=view.byteStride||(accessor?sizes[accessor.componentType]*widths[accessor.type]:0);
  const mode=view.target===34963?'INDICES':'ATTRIBUTES';
  const eligible=accessor&&!accessor.sparse&&view.target&&stride>0&&view.byteLength%stride===0&&(mode==='INDICES'?[2,4].includes(stride):stride%4===0&&stride<=256);
  if(eligible){
   const count=view.byteLength/stride,encoded=MeshoptEncoder.encodeGltfBuffer(original,count,stride,mode);
   const decoded=new Uint8Array(original.length);MeshoptDecoder.decodeGltfBuffer(decoded,count,stride,encoded,mode,'NONE');
   assert.deepEqual(Buffer.from(decoded),original,`${file}: altered view ${index}`);
   if(encoded.length<original.length){
    view.buffer=1;view.extensions={...view.extensions,EXT_meshopt_compression:{buffer:0,byteOffset:add(encoded),byteLength:encoded.length,byteStride:stride,count,mode,filter:'NONE'}};
    compressed++;continue;
   }
  }
  view.byteOffset=add(original);
 }
 const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}
 json.buffers=[{byteLength:offset},{byteLength:binary.length,extensions:{EXT_meshopt_compression:{fallback:true}}}];
 json.extensionsUsed=[...new Set([...(json.extensionsUsed||[]),'EXT_meshopt_compression'])];
 json.extensionsRequired=[...new Set([...(json.extensionsRequired||[]),'EXT_meshopt_compression'])];
 let j=Buffer.from(JSON.stringify(json));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);
 const body=Buffer.concat(chunks),header=Buffer.alloc(20),binHeader=Buffer.alloc(8);
 header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+j.length+body.length,8);header.writeUInt32LE(j.length,12);header.writeUInt32LE(0x4e4f534a,16);
 binHeader.writeUInt32LE(body.length);binHeader.writeUInt32LE(0x004e4942,4);
 const output=Buffer.concat([header,j,binHeader,body]);assert.ok(output.length<input.length);
 const destination=file.replace(/\.glb$/,'-lossless.glb');await fs.writeFile(destination,output);
 report.push({source:file,output:destination,before:input.length,after:output.length,compressedViews:compressed,allGeometryBytesIdentical:true,originalSHA256:hash(input)});
}
async function compressTexture(file){
 const input=await fs.readFile(file),metadata=await sharp(input).metadata();
 // Do not change higher bit depths or reinterpret embedded colour profiles.
 assert.equal(metadata.depth,'uchar');assert.equal(metadata.hasProfile,false);
 const output=await sharp(input).webp({lossless:true,effort:6}).toBuffer();
 const a=await sharp(input).ensureAlpha().raw().toBuffer(),b=await sharp(output).ensureAlpha().raw().toBuffer();
 assert.deepEqual(b,a,`${file}: altered pixels`);assert.ok(output.length<input.length);
 const destination=file.replace(/\.png$/,'-lossless.webp');await fs.writeFile(destination,output);
 report.push({source:file,output:destination,before:input.length,after:output.length,width:metadata.width,height:metadata.height,allPixelsIdentical:true,decodedSHA256:hash(a)});
}
for(const file of ['public/models/folio-interactive.glb','public/models/glass-book-bound.glb'])await compressModel(file);
for(const file of ['mud_forest_disp_4k.png','dark_rock_disp_4k.png','marble_rock_01_disp_4k.png','plants_0001_normal_opengl_2k.png'])await compressTexture(`public/dinosaurs/textures/${file}`);
await fs.mkdir('artifacts/performance',{recursive:true});await fs.writeFile('artifacts/performance/lossless-assets.json',JSON.stringify(report,null,2)+'\n');
for(const item of report)console.log(`${item.source}: ${(item.before/1e6).toFixed(2)} → ${(item.after/1e6).toFixed(2)} MB (verified lossless)`);

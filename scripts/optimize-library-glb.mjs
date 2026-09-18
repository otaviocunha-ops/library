import fs from 'node:fs/promises';
import sharp from 'sharp';
for(const name of process.argv.slice(2)){
 const path=`public/models/library/${name}.glb`,data=await fs.readFile(path);const jl=data.readUInt32LE(12);const json=JSON.parse(data.subarray(20,20+jl).toString());const bin=data.subarray(28+jl);const replacements=new Map();
 for(const im of json.images||[]){
  if(im.bufferView===undefined)continue;const v=json.bufferViews[im.bufferView];const raw=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);let pipe=sharp(raw).resize({width:1536,height:1536,fit:'inside',withoutEnlargement:true});
  const meta=await sharp(raw).metadata();let opaque=!meta.hasAlpha;if(meta.hasAlpha){const stats=await sharp(raw).stats();opaque=stats.channels.at(-1).min===255;}
  const converted=await (opaque?pipe.removeAlpha().jpeg({quality:91,chromaSubsampling:'4:4:4'}):pipe.png({compressionLevel:9})).toBuffer();
  if(converted.length<raw.length){replacements.set(im.bufferView,converted);im.mimeType=opaque?'image/jpeg':'image/png';}
 }
 let offset=0;const chunks=[];for(const [i,v] of json.bufferViews.entries()){
  const padding=(4-offset%4)%4;if(padding){chunks.push(Buffer.alloc(padding));offset+=padding;}
  const bytes=replacements.get(i)||bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);v.byteOffset=offset;v.byteLength=bytes.length;chunks.push(bytes);offset+=bytes.length;
 }
 const pad=(4-offset%4)%4;chunks.push(Buffer.alloc(pad));json.buffers[0].byteLength=offset+pad;const body=Buffer.concat(chunks);let j=Buffer.from(JSON.stringify(json));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+j.length+body.length,8);header.writeUInt32LE(j.length,12);header.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(body.length,0);bh.writeUInt32LE(0x004e4942,4);await fs.writeFile(`public/models/library/${name}-web.glb`,Buffer.concat([header,j,bh,body]));console.log(`${name}: ${(data.length/1e6).toFixed(1)} → ${((28+j.length+body.length)/1e6).toFixed(1)} MB`);
}

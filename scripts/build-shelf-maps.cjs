// Deterministic photographic reconstruction. Finish maps are artistic approximations,
// not physical scans. Only the diffuse contains original publisher artwork.
const sharp=require('sharp');const fs=require('fs');const path=require('path');
const entries=[
 ['sociedade-anel','A Sociedade do Anel','J. R. R. Tolkien','8595084750','PT14',[[.335,.092],[.382,.071],[.385,.928],[.339,.894]],.092,1,.65],
 ['duas-torres','As Duas Torres','J. R. R. Tolkien','8595084769','PT14',[[.336,.096],[.375,.078],[.376,.936],[.337,.909]],.077,1,.65],
 ['retorno-rei','O Retorno do Rei','J. R. R. Tolkien','8595084777','PT14',[[.327,.108],[.370,.086],[.373,.933],[.330,.905]],.086,1,.65],
 ['alice','Alice no País das Maravilhas','Lewis Carroll','8537801720','IN04',[[.065,.101],[.100,.109],[.099,.948],[.066,.932]],.078,.86,0],
 ['orgulho-preconceito','Orgulho e Preconceito','Jane Austen','6583970104','IN03',[[.228,.170],[.260,.160],[.260,.852],[.228,.842]],.086,.95,.9],
 ['fahrenheit','Fahrenheit 451','Ray Bradbury','8525052248','PT11',[[.115,.042],[.141,.028],[.141,.977],[.115,.959]],.044,.96,0],
 ['metamorfose','A Metamorfose','Franz Kafka','8594318782','IN03',[[.134,.486],[.136,.519],[.728,.707],[.732,.667]],.030,.85,.25],
 ['silmarillion','O Silmarillion','J. R. R. Tolkien','8595084378','IN02',[[.207,.074],[.304,.054],[.314,.948],[.220,.911]],.087,1,.35,'IN04'],
 ['filhos-hurin','Os Filhos de Húrin','J. R. R. Tolkien','8595085692','FRNT',[[.195,.048],[.252,.032],[.256,.947],[.203,.923]],.066,.99,.55,'IN02'],
 ['beren-luthien','Beren e Lúthien','J. R. R. Tolkien','8595083665','IN02',[[.664,.041],[.738,.060],[.737,.929],[.664,.957]],.065,.99,.55]
];
const backQuads={
 'sociedade-anel':[[.317,.130],[.611,.050],[.611,.949],[.324,.840]],
 'duas-torres':[[.320,.124],[.595,.064],[.602,.940],[.329,.830]],
 'retorno-rei':[[.324,.130],[.632,.063],[.632,.940],[.333,.838]],
 'beren-luthien':[[.159,.022],[.898,.069],[.895,.888],[.163,.963]]
};
async function warp(file,q,w,h){
 const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});const out=Buffer.alloc(w*h*3);const[a,b,c,d]=q,dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1],det=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/det,j=(dx1*dy3-dx3*dy1)/det;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let u=x/(w-1),v=y/(h-1),den=g*u+j*v+1,sx=((b[0]-a[0]+g*b[0])*u+(d[0]-a[0]+j*d[0])*v+a[0])/den*(info.width-1),sy=((b[1]-a[1]+g*b[1])*u+(d[1]-a[1]+j*d[1])*v+a[1])/den*(info.height-1);sx=Math.max(0,Math.min(info.width-2,sx));sy=Math.max(0,Math.min(info.height-2,sy));let ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;for(let k=0;k<3;k++)out[(y*w+x)*3+k]=data[(iy*info.width+ix)*3+k]*(1-fx)*(1-fy)+data[(iy*info.width+ix+1)*3+k]*fx*(1-fy)+data[((iy+1)*info.width+ix)*3+k]*(1-fx)*fy+data[((iy+1)*info.width+ix+1)*3+k]*fx*fy;}
 return sharp(out,{raw:{width:w,height:h,channels:3}}).png().toBuffer();
}
(async()=>{
 const galleries=JSON.parse(fs.readFileSync('scripts/shelf-source-images.json'));const result=[];
 for(const[id,title,author,asin,variant,quad,depth,height,foilStrength,backVariant='BACK']of entries){
  const gallery=galleries.find(b=>b.asin===asin),dir=`public/textures/books/${id}`;fs.mkdirSync(dir,{recursive:true});
  const source=v=>gallery.images.find(i=>i.variant===v);
  const front=id==='orgulho-preconceito'?await warp(source('MAIN').file,[[.214,.110],[.728,.078],[.727,.930],[.216,.898]],1024,1536):await sharp(source('MAIN').file).trim({threshold:8}).png().toBuffer();
  const meta=await sharp(front).metadata(),ratio=meta.width/meta.height;
  const H=1536,W=Math.round(H*ratio),S=Math.round(H*depth/height),total=2*W+S;
  const back=backQuads[id]?await warp(source(backVariant).file,backQuads[id],W,H):await sharp(source(backVariant).file).trim({threshold:8}).resize(W,H,{fit:'fill'}).png().toBuffer();
  const spine=await warp(source(variant).file,quad,S,H);
  await sharp(front).jpeg({quality:94}).toFile(`public/covers/${id}.jpg`);
  for(const[name,buffer]of [['front',front],['back',back],['spine',spine]])await sharp(buffer).jpeg({quality:95}).toFile(`public/covers/originals/${id}-${name}.jpg`);
  const diffuse=await sharp({create:{width:total,height:H,channels:3,background:'#222'}}).composite([{input:back,left:0,top:0},{input:spine,left:W,top:0},{input:await sharp(front).resize(W,H).png().toBuffer(),left:W+S,top:0}]).removeAlpha().raw().toBuffer();
  await sharp(diffuse,{raw:{width:total,height:H,channels:3}}).webp({quality:94}).toFile(`${dir}/diffuse.webp`);
  const bump=Buffer.alloc(total*H),foil=Buffer.alloc(total*H);let seed=173;
  for(let i=0;i<bump.length;i++){let r=diffuse[i*3]/255,g=diffuse[i*3+1]/255,b=diffuse[i*3+2]/255;let gold=Math.max(0,Math.min(1,(Math.min(r,g)-b-.08)*6))*Math.max(0,Math.min(1,(r-.28)*3));seed=(Math.imul(seed,1664525)+1013904223)>>>0;let grain=(seed/4294967295-.5)*14;let ink=.2126*r+.7152*g+.0722*b;bump[i]=Math.round(116+ink*13+gold*12+grain);foil[i]=Math.round(255*gold*foilStrength);}
  await sharp(bump,{raw:{width:total,height:H,channels:1}}).png().toFile(`${dir}/bump.png`);await sharp(foil,{raw:{width:total,height:H,channels:1}}).png().toFile(`${dir}/foil.png`);
  result.push({id,title,author,asin,depth,height,ratio,atlas:[W,S,H],foilStrength,source:`https://www.amazon.com.br/dp/${asin}`,images:['MAIN',backVariant,variant].map(v=>({variant:v,url:source(v).url})),spineQuad:quad,finishNote:'Bump e foil simulados artisticamente a partir da impressão; não são mapas medidos do exemplar físico.'});
 }
 fs.writeFileSync('src/data/shelf-additions.json',JSON.stringify(result,null,2)+'\n');fs.writeFileSync('public/textures/books/sources.json',JSON.stringify(result,null,2)+'\n');console.log(`Generated ${result.length} wraps and ${result.length*3} material images.`);
})();

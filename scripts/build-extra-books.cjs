// Photographs from Amazon. Bump/foil are artistic finish approximations, not scans.
const sharp=require('sharp'),fs=require('fs');
const originalScript=fs.readFileSync('scripts/build-shelf-maps.cjs','utf8');
const warp=new Function('sharp',originalScript.slice(originalScript.indexOf('async function warp('),originalScript.indexOf('(async()=>{'))+';return warp;')(sharp);
const entries=[
 ['jardim-secreto','O Jardim Secreto','Frances Hodgson Burnett','6583970376','IN01',.065],
 ['revolucao-bichos','A Revolução dos Bichos','George Orwell','6583970228','IN01',.040],
 ['memorias-subsolo','Memórias do Subsolo','Fiódor Dostoiévski','6583970082','IN01',.046],
 ['o-principe','O Príncipe','Nicolau Maquiavel','6583970120','IN03',.042],
 ['odisseia','A Odisseia','Homero','658397021X','IN01',.075],
 ['tudo-rio','Tudo é Rio','Carla Madeira','6555871784','FRNT',.053],
 ['cartas-diabo','Cartas de um Diabo a seu Aprendiz','C. S. Lewis','857860184X','IN02',.060],
 ['crime-castigo','Crime e Castigo','Fiódor Dostoiévski','6583970201','IN01',.105],
 ['morro-ventos','O Morro dos Ventos Uivantes','Emily Brontë','6583970074','IN03',.075],
 ['diario-anne','O Diário de Anne Frank','Anne Frank','6583970112','IN03',.072],
 ['irmaos-karamazov','Os Irmãos Karamazov','Fiódor Dostoiévski','6583970325','IN03',.130],
 ['o-processo','O Processo','Franz Kafka','6583970260','IN03',.067],
 ['noites-brancas','Noites Brancas','Fiódor Dostoiévski','6583970155','IN01',.037],
 ['frankenstein','Frankenstein','Mary Shelley','8594540183','MAIN',.079],
 ['arte-sabedoria','A Arte da Sabedoria','Baltasar Gracián','6583970309','IN01',.050]
];
(async()=>{
const galleries=JSON.parse(fs.readFileSync('scripts/shelf-source-images.json')).filter(g=>entries.some(e=>e[3]===g.asin));
const previous=JSON.parse(fs.readFileSync('src/data/shelf-additions.json')).filter(b=>!entries.some(e=>e[0]===b.id));
const results=[];const H=1024,W=683;
for(const[id,title,author,asin,variant,depth]of entries){
 const gallery=galleries.find(g=>g.asin===asin),source=v=>gallery.images.find(i=>i.variant===v).file;
 let fq=[[.26,.16],[.48,.217],[.48,.785],[.26,.852]],sq=[[.227,.167],[.250,.156],[.250,.859],[.227,.846]],bq=[[.521,.230],[.778,.230],[.778,.785],[.521,.785]];
 let front,back;const height=.96,S=Math.round(H*depth/height),total=2*W+S;
 if(id==='tudo-rio')sq=[[.052,.041],[.111,.034],[.111,.965],[.052,.956]];
 if(id==='cartas-diabo')sq=[[.312,.052],[.379,.038],[.398,.968],[.334,.950]];
 if(id==='frankenstein')sq=[[.247,.137],[.305,.156],[.316,.91],[.263,.865]];
 const rect=[[0,0],[1,0],[1,1],[0,1]];
 if(['tudo-rio','cartas-diabo','frankenstein'].includes(id)){
  const frontSource=id==='frankenstein'?'FRNT':'MAIN';
  front=await sharp(source(frontSource)).trim({threshold:8}).resize(W,H,{fit:'fill'}).png().toBuffer();
  back=await sharp(source('BACK')).trim({threshold:8}).resize(W,H,{fit:'fill'}).png().toBuffer();
 }else{
  front=await warp(source(variant),fq,W,H);back=await warp(source(variant),bq,W,H);
 }
 const spine=await warp(source(variant),sq,S,H),dir=`public/textures/books/${id}`;fs.mkdirSync(dir,{recursive:true});
 for(const[name,buffer]of [['front',front],['back',back],['spine',spine]])await sharp(buffer).jpeg({quality:94}).toFile(`public/covers/originals/${id}-${name}.jpg`);
 await sharp(front).jpeg({quality:92}).toFile(`public/covers/${id}.jpg`);
 const diffuse=await sharp({create:{width:total,height:H,channels:3,background:'#222'}}).composite([{input:back,left:0,top:0},{input:spine,left:W,top:0},{input:front,left:W+S,top:0}]).removeAlpha().raw().toBuffer();
 await sharp(diffuse,{raw:{width:total,height:H,channels:3}}).webp({quality:93}).toFile(`${dir}/diffuse.webp`);
 const bump=Buffer.alloc(total*H),foil=Buffer.alloc(total*H);let seed=173,foilStrength=['tudo-rio','cartas-diabo','frankenstein'].includes(id)?0:.45;
 for(let i=0;i<bump.length;i++){const r=diffuse[i*3]/255,g=diffuse[i*3+1]/255,b=diffuse[i*3+2]/255,gold=Math.max(0,Math.min(1,(Math.min(r,g)-b-.08)*6))*Math.max(0,Math.min(1,(r-.28)*3));seed=(Math.imul(seed,1664525)+1013904223)>>>0;bump[i]=Math.round(116+(.2126*r+.7152*g+.0722*b)*13+gold*12+(seed/4294967295-.5)*10);foil[i]=Math.round(255*gold*foilStrength);}
 await sharp(bump,{raw:{width:total,height:H,channels:1}}).png().toFile(`${dir}/bump.png`);await sharp(foil,{raw:{width:total,height:H,channels:1}}).png().toFile(`${dir}/foil.png`);
 results.push({id,title,author,asin,depth,height,ratio:W/H,atlas:[W,S,H],foilStrength,source:`https://www.amazon.com.br/dp/${asin}`,images:gallery.images,spineQuad:sq,finishNote:'Capa, contracapa e lombada extraídas das fotografias da mesma edição na Amazon. Bump e foil são aproximações artísticas do acabamento.'});
}
const all=[...previous,...results];fs.writeFileSync('src/data/shelf-additions.json',JSON.stringify(all,null,2)+'\n');fs.writeFileSync('public/textures/books/sources.json',JSON.stringify(all,null,2)+'\n');
const sources=JSON.parse(fs.readFileSync('scripts/shelf-source-images.json'));fs.writeFileSync('scripts/shelf-source-images.json',JSON.stringify([...sources.filter(g=>!galleries.some(n=>n.asin===g.asin)),...galleries],null,2)+'\n');console.log('Added',results.length,'complete books.');
})();

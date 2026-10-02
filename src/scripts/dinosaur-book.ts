import {Matrix4,Box3,BoxGeometry,BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Group,MathUtils,Mesh,MeshStandardMaterial,PlaneGeometry,Shape,ShapeGeometry,ShapeUtils,RepeatWrapping,SRGBColorSpace,Vector2,Vector3} from 'three';

export function seeded(seed:number){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const ease=(p:number,a:number,b:number)=>MathUtils.smoothstep(p,a,b);
function canvasTexture(width:number,height:number,paint:(ctx:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;paint(canvas.getContext('2d')!);
 const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=4;return map;
}
function paperArt(side:number){return canvasTexture(768,1024,c=>{
 const random=seeded(110+side);c.fillStyle='#e7d8ae';c.fillRect(0,0,768,1024);
 for(let i=0;i<17000;i++){c.fillStyle=i%3?'#8c69460b':'#fff5dc24';c.fillRect(random()*768,random()*1024,random()*2+1,random()*3+1);}
 const shade=c.createLinearGradient(side?0:768,0,side?90:678,0);shade.addColorStop(0,'#69533955');shade.addColorStop(1,'#69533900');c.fillStyle=shade;c.fillRect(0,0,768,1024);
 c.strokeStyle='#7f674767';c.lineWidth=1;c.strokeRect(35,36,698,952);
 c.fillStyle='#514936';c.font='29px Georgia';c.fillText(side?'GIGANTES DE PAPEL':'UM MUNDO PERDIDO',58,91);
 c.fillRect(58,108,650,2);c.font='16px Georgia';
 const lines=side?['Uma dobra revela outra história.','O que parecia uma simples página','se transforma diante dos seus olhos.','Entre folhas, sombras e caminhos,','a imaginação encontra seu lugar.']:['Há mundos guardados entre páginas.','Florestas inteiras esperando a luz.','Siga os caminhos, encontre as pistas','e veja o papel ganhar uma nova forma.','Uma pequena aventura em cada dobra.'];
 for(let block=0;block<3;block++)for(let l=0;l<lines.length;l++)c.fillText(lines[(l+block)%lines.length],58,148+block*292+l*24);
 // Printed botanical marginalia, distinct from the physical pop-up leaves.
 for(let n=0;n<6;n++){c.save();c.translate(90+n*101,900+Math.sin(n)*24);c.rotate((n-2)*.12);c.strokeStyle='#687150';c.lineWidth=2;c.beginPath();c.moveTo(0,40);c.quadraticCurveTo(5,-20,0,-115);c.stroke();for(let i=0;i<7;i++)for(const sign of [-1,1]){c.fillStyle=i%2?'#687550':'#919363';c.beginPath();c.moveTo(0,-i*15);c.quadraticCurveTo(sign*40,-i*15-30,sign*8,-i*15-30);c.quadraticCurveTo(sign*7,-i*15-10,0,-i*15);c.fill();}c.restore();}
 c.font='italic 17px Georgia';c.fillStyle='#796249';c.fillText(side?'A aventura está nas suas mãos.':'Uma expedição pela imaginação.',58,966);
 });}
function coverArt(){return canvasTexture(768,1024,c=>{
 const random=seeded(981);c.fillStyle='#233e35';c.fillRect(0,0,768,1024);
 for(let i=0;i<15000;i++){c.fillStyle=i%2?'#cbb67b08':'#071f2018';c.fillRect(random()*768,random()*1024,2,2);}
 c.strokeStyle='#c6a563';c.lineWidth=3;c.strokeRect(30,30,708,964);c.lineWidth=1;c.strokeRect(40,40,688,944);
 c.textAlign='center';c.fillStyle='#d9bd7e';c.font='16px Georgia';c.fillText('F Ó L I O  ·  M U N D O S  D E  P A P E L',384,101);
 c.font='bold 73px Georgia';c.fillText('DINOSSAUROS',384,203);c.font='italic 24px Georgia';c.fillText('Uma aventura em três dimensões',384,251);
 // A printed cut-paper silhouette previews the folded creature inside.
 c.save();c.translate(384,578);c.fillStyle='#c0a168';c.beginPath();c.moveTo(-160,166);c.lineTo(-100,60);c.lineTo(-94,-120);c.lineTo(-36,-188);c.lineTo(118,-162);c.lineTo(169,-95);c.lineTo(122,-50);c.lineTo(24,-58);c.lineTo(76,-19);c.lineTo(148,-28);c.lineTo(97,10);c.lineTo(2,-4);c.lineTo(-12,98);c.lineTo(62,163);c.lineTo(87,194);c.lineTo(15,186);c.lineTo(-46,122);c.lineTo(-91,199);c.lineTo(-142,199);c.lineTo(-116,165);c.lineTo(-174,137);c.lineTo(-253,63);c.lineTo(-191,109);c.closePath();c.fill();
 c.fillStyle='#263e35';c.beginPath();c.arc(38,-123,12,0,Math.PI*2);c.fill();c.restore();
 c.font='20px Georgia';c.fillStyle='#d2bd8d';c.fillText('Abra. Desdobre. Descubra.',384,890);c.font='12px sans-serif';c.fillText('UMA EXPEDIÇÃO FEITA DE DOBRAS',384,933);
 });}
function skinArt(){return canvasTexture(768,768,c=>{
 const random=seeded(412);c.fillStyle='#aa5134';c.fillRect(0,0,768,768);
 // Broken ink islands have the irregular, fibrous edge of lithographed card.
 for(let island=0;island<180;island++){
  const x=random()*768,y=random()*768,r=8+random()*31;c.fillStyle=island%3?'#332e27a8':'#e9784380';c.beginPath();
  for(let j=0;j<15;j++){const angle=j/15*Math.PI*2,radius=r*(.38+random()*.75);const px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius;j?c.lineTo(px,py):c.moveTo(px,py);}c.closePath();c.fill();
 }
 for(let i=0;i<4700;i++){const x=random()*768,y=random()*768,r=2+random()*12;c.fillStyle=['#382e2acf','#4d352bbc','#743e2b99','#dc855366','#d2935844'][i%5];c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.5,y-r*.7);c.lineTo(x+r*.7,y-r*.4);c.lineTo(x+r,y+r*.3);c.lineTo(x,y+r*.7);c.closePath();c.fill();}
 for(let i=0;i<14000;i++){c.fillStyle=i%2?'#efd79b15':'#2b211217';c.fillRect(random()*768,random()*768,1,2);}
 });}
/** Cut stock, not a smooth skinned dinosaur: every face remains a rigid paper panel. */
export function createDinosaurBook(onTextureReady?:()=>void){
 const root=new Group();root.name='Prehistoric pop-up book';
 const stock=canvasTexture(256,256,c=>{
  const random=seeded(771);c.fillStyle='#d6d0c1';c.fillRect(0,0,256,256);
  for(let i=0;i<6500;i++){c.fillStyle=i%2?'#fff9e155':'#54433225';c.fillRect(random()*256,random()*256,random()*2+.3,.6);}
 });
 stock.wrapS=stock.wrapT=RepeatWrapping;stock.repeat.set(3,3);
 const paper=new MeshStandardMaterial({color:'#e6d5ad',roughness:.94,bumpMap:stock,bumpScale:.002});
 const edge=new MeshStandardMaterial({color:'#bcb08b',roughness:1});
 const cover=new MeshStandardMaterial({color:'#263d31',roughness:.7});
 const skinMap=skinArt();skinMap.wrapS=skinMap.wrapT=RepeatWrapping;
 const skin=new MeshStandardMaterial({map:skinMap,roughness:.86,bumpMap:stock,bumpScale:.0015,side:DoubleSide});
 const darkSkin=skin.clone();darkSkin.color.set('#b98368');
 const mouth=new MeshStandardMaterial({color:'#622e36',roughness:1,side:DoubleSide});
 const crease=new MeshStandardMaterial({color:'#e4b074',roughness:1,side:DoubleSide});
 const ivory=new MeshStandardMaterial({color:'#efdc95',roughness:.81,side:DoubleSide});
 const black=new MeshStandardMaterial({color:'#172a24',roughness:.9,side:DoubleSide});
 const amber=new MeshStandardMaterial({color:'#d1b53e',roughness:.68,side:DoubleSide});
 const add=(parent:Group,geometry:BufferGeometry,material:MeshStandardMaterial,x=0,y=0,z=0)=>{const mesh=new Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;};
 const panel=(parent:Group,points:number[][],material=skin)=>{
  const geo=new BufferGeometry(),vertices:number[]=[],uv:number[]=[];
  // Triangulate the cut silhouette, including concave toes and miniature tails.
  const normal=new Vector3();
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];normal.x+=(a[1]-b[1])*(a[2]+b[2]);normal.y+=(a[2]-b[2])*(a[0]+b[0]);normal.z+=(a[0]-b[0])*(a[1]+b[1]);}
  const axis=Math.abs(normal.x)>Math.abs(normal.y)&&Math.abs(normal.x)>Math.abs(normal.z)?0:Math.abs(normal.y)>Math.abs(normal.z)?1:2;
  const projected=points.map(p=>new Vector2(p[axis===0?2:0],p[axis===1?2:1]));
  for(const triangle of ShapeUtils.triangulateShape(projected,[]))for(const i of triangle){const p=points[i];vertices.push(...p);uv.push(projected[i].x*.9+.5,projected[i].y*.9+.5);}
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const mesh=add(parent,geo,material);
  // Thin cream cut edges catch light independently of the printed face.
  if(material===skin||material===darkSkin){
   const rim:number[]=[];const depth=.0022;
   const n=normal.normalize().multiplyScalar(depth);
   for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    rim.push(...a,...b,b[0]-n.x,b[1]-n.y,b[2]-n.z,...a,b[0]-n.x,b[1]-n.y,b[2]-n.z,a[0]-n.x,a[1]-n.y,a[2]-n.z);
   }
   const rimGeo=new BufferGeometry();rimGeo.setAttribute('position',new Float32BufferAttribute(rim,3));rimGeo.computeVertexNormals();
   const cut=add(parent,rimGeo,paper);cut.castShadow=false;
  }
  return mesh;
 };
 const pendingImages:HTMLImageElement[]=[];
 const halves=[new Group(),new Group()];root.add(...halves);
 halves.forEach((half,i)=>{
  const sign=i?1:-1,x=sign*.90;
  add(half,new BoxGeometry(1.82,.055,2.42),cover,x,-.058,0);
  add(half,new BoxGeometry(1.77,.09,2.35),paper,x,.014,0);
  // Separate signature edges retain a bound-book profile while the cover moves.
  for(let k=0;k<9;k++)add(half,new BoxGeometry(1.775,.0015,2.354),edge,x,-.021+k*.009,0);
  const pageMap=paperArt(i);
  const spreadImage=new Image();pendingImages.push(spreadImage);
  spreadImage.onload=()=>{
   // Allocate a new texture: an already-uploaded WebGL texture cannot
   // change dimensions when the full-resolution artwork finishes loading.
   const canvas=document.createElement('canvas');
   canvas.width=Math.round(spreadImage.naturalWidth/2);canvas.height=spreadImage.naturalHeight;
   canvas.getContext('2d')!.drawImage(spreadImage,i*spreadImage.naturalWidth/2,0,spreadImage.naturalWidth/2,spreadImage.naturalHeight,0,0,canvas.width,canvas.height);
   const artwork=new CanvasTexture(canvas);artwork.colorSpace=SRGBColorSpace;artwork.anisotropy=4;
   printed.map=artwork;printed.needsUpdate=true;pageMap.dispose();onTextureReady?.();
  };
  spreadImage.src=`${import.meta.env.BASE_URL}dinosaurs/interior-spread.webp`;
  const printed=new MeshStandardMaterial({map:pageMap,roughness:.96,bumpMap:stock,bumpScale:.0014});
  const page=add(half,new PlaneGeometry(1.775,2.354),printed,x,.061,0);page.rotation.x=-Math.PI/2;
 });
 const coverMap=coverArt();
 // Keep a complete printed cover while the supplied photograph is decoded.
 const coverImage=new Image();
 coverImage.onload=()=>{const canvas=coverMap.image as HTMLCanvasElement;canvas.getContext('2d')!.drawImage(coverImage,0,0,canvas.width,canvas.height);coverMap.needsUpdate=true;onTextureReady?.();};
 coverImage.src=`${import.meta.env.BASE_URL}dinosaurs/cover-front.webp`;
 const coverPrint=new MeshStandardMaterial({map:coverMap,roughness:.64,bumpMap:stock,bumpScale:.001});
 const front=add(halves[0],new PlaneGeometry(1.79,2.39),coverPrint,-.90,-.087,0);front.rotation.x=Math.PI/2;front.rotation.z=Math.PI;
 add(root,new BoxGeometry(.065,.10,2.40),cover,0,-.035,0);
 // Cloth hinge and recessed binding gutter stay attached to the spine.
 const binding=new MeshStandardMaterial({color:'#847557',roughness:1,bumpMap:stock,bumpScale:.004});
 add(root,new BoxGeometry(.029,.012,2.31),binding,0,.064,0);
 for(const end of [-1,1])for(let stitch=0;stitch<7;stitch++){
  add(root,new BoxGeometry(.043,.007,.013),stitch%2?paper:cover,0,.055,end*(1.08+stitch*.012));
 }
 const insert=new Group();root.add(insert);
 const creature=new Group();creature.name='Folded tyrannosaur';creature.position.set(0,.074,0);insert.add(creature);
 const foldedBounds=new Box3();
 const foldedPoint=new Vector3();
 const inverseInsert=new Matrix4(),foldedMatrix=new Matrix4();
 const foldedMeshes:Mesh[]=[];
 const body=new Group();creature.add(body);
 const wings=[new Group(),new Group()];body.add(...wings);
 wings.forEach((wing,i)=>{const sign=i?1:-1;
  panel(wing,[[0,0,-.1],[sign*.53,.09,-.15],[sign*.40,.69,-.15],[sign*.18,1.06,-.14],[0,.93,.025]],i?skin:darkSkin);
  panel(wing,[[0,.04,.06],[sign*.29,.15,.13],[sign*.20,.80,.04],[0,.94,.01]],mouth);
  panel(wing,[[sign*.40,.15,.10],[sign*.52,.11,.38],[sign*.61,.04,.74],[sign*.46,.02,.81],[sign*.28,.08,.41]],skin);
  for(let toe=0;toe<3;toe++)panel(wing,[[sign*(.40+toe*.075),.027,.71],[sign*(.445+toe*.075),.028,.90],[sign*(.48+toe*.075),.028,.73]],ivory);
 });
 const neck=new Group();neck.position.set(0,.84,-.05);body.add(neck);
 panel(neck,[[-.25,-.05,-.1],[-.37,.30,-.05],[0,.50,.24],[0,-.03,.23]],darkSkin);
 panel(neck,[[.25,-.05,-.1],[.37,.30,-.05],[0,.50,.24],[0,-.03,.23]],skin);
 const head=new Group();head.position.set(0,.36,.03);neck.add(head);
 const upper=new Group();const jaw=new Group();head.add(upper,jaw);
 // Faceted muzzle: two cheeks, folded brow, and the central ridge of the snout.
 for(const sign of [-1,1]){
  panel(upper,[[sign*.31,-.035,-.14],[sign*.40,.32,-.11],[sign*.31,.44,.23],[sign*.285,.25,.91],[sign*.30,.07,1.02],[sign*.32,.00,.68]],sign<0?darkSkin:skin);
  panel(upper,[[0,.49,-.10],[sign*.40,.32,-.11],[sign*.31,.44,.23],[0,.49,.34]],sign<0?skin:darkSkin);
  panel(upper,[[0,.49,.34],[sign*.31,.44,.23],[sign*.285,.25,.91],[0,.29,1.02]],skin);
  panel(upper,[[sign*.285,.25,.91],[sign*.30,.07,1.02],[0,.08,1.07],[0,.29,1.02]],darkSkin);
  // Angled paper eye disc, with a slit cut from black stock.
  const eye=new Group();eye.position.set(sign*.36,.262,.43);eye.rotation.y=sign*.85;eye.scale.setScalar(1.15);upper.add(eye);
  const eyeShape=new Shape();eyeShape.moveTo(-.105,0);eyeShape.quadraticCurveTo(0,.113,.105,.018);eyeShape.quadraticCurveTo(0,-.092,-.105,0);
  add(eye,new ShapeGeometry(eyeShape),amber);
  panel(eye,[[0,-.065,.002],[-.018,.025,.002],[0,.075,.002],[.016,.018,.002]],black);
  panel(upper,[[sign*.267,.198,.92],[sign*.279,.14,.99],[sign*.19,.153,1.012]],black);
  // Hand-cut triangular teeth along both upper edges.
  for(let t=0;t<8;t++){const z=.10+t*.112,x=sign*(.31-.019*t/8),length=.17+Math.sin(t*.7)*.04;
   panel(upper,[[x,-.005,z],[x*.94,-length,z+.054],[x,-.005,z+.090]],ivory);
  }
  panel(jaw,[[sign*.25,-.01,-.10],[sign*.35,-.10,.29],[sign*.26,-.13,.94],[sign*.18,-.25,.84],[sign*.28,-.26,.20]],sign<0?darkSkin:skin);
  for(let t=0;t<7;t++){const z=.16+t*.11,x=sign*(.29-.035*t/7);panel(jaw,[[x,-.115,z],[x*.89,.055,z+.04],[x,-.115,z+.082]],ivory);}
 }
 panel(upper,[[-.31,-.02,.0],[.31,-.02,.0],[.29,-.02,1.01],[-.29,-.02,1.01]],mouth);
 panel(jaw,[[-.26,-.124,-.04],[.26,-.124,-.04],[.26,-.14,.93],[0,-.20,1.02],[-.26,-.14,.93]],mouth);
 panel(jaw,[[-.08,-.122,.08],[.08,-.122,.08],[.11,-.127,.60],[0,-.14,.85],[-.11,-.127,.60]],new MeshStandardMaterial({color:'#a35252',roughness:1,side:DoubleSide}));
 // A visible center crease and pale card edges give the silhouette paper thickness.
 panel(upper,[[-.006,.491,-.10],[.006,.491,-.10],[.006,.294,1.02],[-.006,.294,1.02]],crease);
 for(let t=0;t<5;t++){const x=-.25+t*.11;panel(upper,[[x,.066,1.027],[x+.045,-.10,1.030],[x+.08,.066,1.027]],ivory);}
 const arms=[new Group(),new Group()];
 arms.forEach((arm,i)=>{const sign=i?1:-1;arm.position.set(sign*.30,.62,.04);body.add(arm);
  panel(arm,[[0,0,0],[sign*.19,-.12,.09],[sign*.29,-.08,.32],[sign*.27,-.19,.36],[sign*.12,-.24,.14],[-sign*.03,-.09,.0]],skin);
  for(let f=0;f<2;f++)panel(arm,[[sign*(.20+f*.07),-.15,.30],[sign*(.22+f*.07),-.21,.44],[sign*(.27+f*.07),-.17,.32]],ivory);
 });
 const tail=new Group();tail.position.set(0,.15,-.10);body.add(tail);
 panel(tail,[[-.22,0,0],[.22,0,0],[.12,.22,-.54],[.04,.69,-1.02],[0,1.02,-1.10],[-.04,.50,-.83],[-.13,.19,-.43]],skin);
 panel(tail,[[0,0,0],[.12,.22,-.54],[0,1.02,-1.10],[-.015,.42,-.75]],darkSkin);
 // Printed cutouts pivot at their bottom edges, attached to each moving page.
 const miniatures:Group[]=[];
 const elementsImage=new Image();
 elementsImage.onload=()=>{
  const pieces=[
   {name:'Mini Meat-Eaters',side:0,x:-1.22,z:.55,w:.72,rect:[0,0,860,416],outline:[[0,0],[860,0],[860,295],[695,295],[695,416],[0,416]]},
   {name:'Smarty-Pants',side:1,x:1.23,z:-.60,w:.67,rect:[918,0,597,512],outline:[[918,0],[1515,0],[1515,512],[1260,512],[1280,370],[1160,307],[918,307]]},
   {name:'Skull 1',side:0,x:-.93,z:-.79,w:.27,rect:[185,418,273,222]},
   {name:'Skull 2',side:0,x:-.93,z:-.48,w:.30,rect:[171,642,312,164]},
   {name:'Skull 3',side:0,x:-.93,z:-.15,w:.34,rect:[116,807,418,217]},
   {name:'Left fossil arm',side:1,x:1.08,z:.75,w:.19,rect:[696,300,207,703]},
   {name:'Right fossil arm',side:1,x:1.48,z:.75,w:.19,rect:[1015,300,189,703],outline:[[1015,370],[1115,305],[1155,305],[1160,350],[1150,405],[1204,505],[1204,1003],[1015,1003]]},
  ];
  for(const piece of pieces){
   const [sx,sy,sw,sh]=piece.rect;
   const map=canvasTexture(sw,sh,c=>{
    if(piece.outline){c.beginPath();piece.outline.forEach(([x,y],i)=>i?c.lineTo(x-sx,y-sy):c.moveTo(x-sx,y-sy));c.closePath();c.clip();}
    c.drawImage(elementsImage,sx,sy,sw,sh,0,0,sw,sh);
   });
   const material=new MeshStandardMaterial({map,alphaTest:.45,side:DoubleSide,roughness:.95});
   const hinge=new Group();hinge.name=piece.name;hinge.position.set(piece.x,.078,piece.z);
   halves[piece.side].add(hinge);miniatures.push(hinge);
   const h=piece.w*sh/sw;
   add(hinge,new PlaneGeometry(piece.w,h),material,0,h/2,0);
   hinge.rotation.x=-Math.PI/2;
  }
  previousProgress=-1;onTextureReady?.();
 };
 elementsImage.src=`${import.meta.env.BASE_URL}dinosaurs/popup-elements.webp`;
 creature.traverse(object=>{if(object instanceof Mesh)foldedMeshes.push(object);});
 let previousProgress=-1;
 return {root,dispose(){for(const image of [...pendingImages,coverImage,elementsImage])image.onload=null;},update(progress:number){
  if(progress===previousProgress)return;
  previousProgress=progress;
  const open=ease(progress,.04,.42),rise=ease(open,0,1),roar=ease(progress,.53,.88);
  halves[0].rotation.z=-(1-open)*(Math.PI-.07);
  halves[0].position.y=.155*(1-open);
  // The folded insert retains a paper-thin thickness, including the muzzle,
  // teeth and tail: rotating the body alone leaves these pieces protruding.
  creature.visible=true;
  creature.rotation.z=-(1-rise)*Math.PI/2;
  creature.position.x=.12*(1-rise);
  wings[0].rotation.y=-(1-rise)*1.50;wings[1].rotation.y=(1-rise)*1.50;
  neck.rotation.x=(1-rise)*1.32;
  upper.rotation.x=-.07-.10*roar;
  jaw.rotation.x=.04+.64*roar;
  head.rotation.y=-.10+.12*ease(progress,.72,1);
  arms.forEach((arm,i)=>{arm.rotation.y=(i?1:-1)*(1-rise)*1.5;arm.rotation.z=(i?1:-1)*(.12+roar*.12);});
  tail.rotation.x=-(1-rise)*1.4;
  // Measure the articulated pose in book coordinates (independent of the
  // scene placement), then pack it onto the right page while folded.
  insert.scale.set(1,1,1);insert.position.set(0,0,0);
  insert.updateMatrixWorld(true);
  inverseInsert.copy(insert.matrixWorld).invert();
  foldedBounds.makeEmpty();
  for(const object of foldedMeshes){
   const positions=object.geometry.getAttribute('position');
   foldedMatrix.multiplyMatrices(inverseInsert,object.matrixWorld);
   for(let i=0;i<positions.count;i++)foldedBounds.expandByPoint(foldedPoint.fromBufferAttribute(positions,i).applyMatrix4(foldedMatrix));
  }
  const spread=ease(open,.50,1);
  const width=foldedBounds.max.x-foldedBounds.min.x;
  insert.scale.x=MathUtils.lerp(Math.min(1,1.5/width),1,spread);
  insert.position.x=(.12-foldedBounds.min.x*insert.scale.x)*(1-spread);
  const depth=foldedBounds.max.z-foldedBounds.min.z;
  insert.scale.z=MathUtils.lerp(Math.min(1,2.12/depth),1,spread);
  insert.position.z=-(foldedBounds.min.z+foldedBounds.max.z)*.5*insert.scale.z*(1-spread);
  const height=foldedBounds.max.y-foldedBounds.min.y;
  let thickness=MathUtils.lerp(.004,height,rise);
  const angle=-halves[0].rotation.z;
  if(angle>Math.PI/2){
   const left=foldedBounds.min.x*insert.scale.x+insert.position.x;
   // Inner page plane, with clearance: the entire bounding box must fit
   // below the moving cover, rather than merely delaying visibility.
   const ceiling=halves[0].position.y+(.080-Math.sin(angle)*left)/Math.cos(angle);
   thickness=Math.min(thickness,Math.max(.001,ceiling-.076));
  }
  insert.scale.y=thickness/height;
  insert.position.y=MathUtils.lerp(.076-foldedBounds.min.y*insert.scale.y,0,spread);
  miniatures.forEach(mini=>{mini.rotation.x=-Math.PI/2+ease(open,.12,1)*Math.PI*.40;});
 }};
}

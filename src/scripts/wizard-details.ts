import * as T from 'three';

/** Reuse the uploaded geometry, UVs and PBR maps, including parent transforms. */
export function replica(source:T.Object3D,size:number,top=false){
 source.updateWorldMatrix(true,true);
 const bounds=new T.Box3().setFromObject(source),extent=bounds.getSize(new T.Vector3());
 const origin=bounds.getCenter(new T.Vector3());origin.y=top?bounds.max.y:bounds.min.y;
 const scale=size/Math.max(extent.x,extent.y,extent.z);
 const normalize=new T.Matrix4().makeScale(scale,scale,scale).multiply(new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z));
 const group=new T.Group();
 source.traverse(o=>{if(o instanceof T.Mesh){const mesh=new T.Mesh(o.geometry,o.material);mesh.applyMatrix4(normalize.clone().multiply(o.matrixWorld));mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);}});
 return group;
}

export function createBanners(crestMap:T.Texture){
 const root=new T.Group(),surfaces:{geometry:T.PlaneGeometry;base:Float32Array;phase:number;crest:boolean}[]=[];
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!;
 ctx.fillStyle='#a29a8a';ctx.fillRect(0,0,256,256);
 for(let i=0;i<256;i+=2){ctx.fillStyle=i%4?'#6f675d':'#c9beaa';ctx.fillRect(i,0,1,256);ctx.fillStyle=i%4?'#ada08d':'#81786b';ctx.fillRect(0,i,256,1);}
 const weave=new T.CanvasTexture(c);weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(7,16);
 const material=new T.MeshPhysicalMaterial({color:'#651626',roughness:.94,bumpMap:weave,bumpScale:.009,side:T.DoubleSide,sheen:.8,sheenColor:new T.Color('#b25761'),sheenRoughness:.9});
 const crestMaterial=new T.MeshStandardMaterial({map:crestMap,transparent:true,roughness:.96,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 for(const x of [-4.7,4.7]){
  for(const isCrest of [false,true]){
   const geo=new T.PlaneGeometry(isCrest?1.24:1.55,isCrest?1.3:4.6,32,48),p=geo.attributes.position;
   // Both layers use the same cloth coordinates so the embroidery follows the folds.
   for(let i=0;i<p.count;i++){let y=p.getY(i)+(isCrest?3.8:3.5);if(!isCrest)y-=.4*(1-Math.abs(p.getX(i)/.775))*Math.pow((5.8-y)/4.6,8);p.setY(i,y);}
   const mesh=new T.Mesh(geo,isCrest?crestMaterial:material);mesh.position.set(x,0,-3.45);mesh.castShadow=!isCrest;mesh.receiveShadow=true;root.add(mesh);
   surfaces.push({geometry:geo,base:new Float32Array(p.array),phase:x,crest:isCrest});
  }
 }
 let previousTime=NaN;
 return {root,update(t:number){if(t===previousTime)return;previousTime=t;for(const s of surfaces){const p=s.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=s.base[i*3],y=s.base[i*3+1],free=T.MathUtils.clamp((5.8-y)/4.6,0,1);p.setZ(i,.07*Math.cos(x*16)+free*(.085*Math.sin(t*1.25+x*3+y*.8+s.phase)+.035*Math.sin(t*2.1-y*2))+(s.crest?.012:0));}p.needsUpdate=true;s.geometry.computeVertexNormals();}}};
}

import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial,
  RGBAFormat, UnsignedByteType, Vector2, type Texture,
} from 'three';

/** Art-directed print finishes, derived locally without changing the cover artwork.
 * R = spot varnish, G = roughness, B = metallic ink. Normal map carries emboss + grain.
 * These masks suggest a finish; they are not scans of the editions' physical materials.
 */
export function createCoverFinish(map:Texture,id:string,anisotropy=4,surface:'front'|'back'|'spine'='front'){
  const source=map.image as CanvasImageSource & {width:number;height:number};
  const height=id==='harry-potter'?1536:1024;
  const width=Math.max(1,Math.round(height*source.width/source.height));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  ctx.drawImage(source,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height).data;
  const relief=new Float32Array(width*height),finish=new Uint8Array(width*height*4),glow=new Uint8Array(width*height*4);
  const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,k=i*4,r=pixels[k]/255,g=pixels[k+1]/255,b=pixels[k+2]/255;
    const u=x/width,v=y/height,light=.2126*r+.7152*g+.0722*b;
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    let accent=0,foil=0,cloth=0;
    if(id==='harry-potter'){
      const gold=smooth(.07,.24,g-b)*smooth(.28,.62,r)*smooth(.02,.18,r-g);
      const trim=u<.14||u>.86||v<.09||v>.91;
      const title=smooth(.39,.43,v)*(1-smooth(.70,.74,v));
      accent=gold*Math.max(trim?1:0,title);foil=accent;
      cloth=smooth(.09,.30,r-Math.max(g,b));
    }else if(id==='meia-noite'){
      const green=smooth(.045,.18,g-r)*smooth(.015,.12,g-b);
      const letters=smooth(.62,.86,light)*(1-smooth(.10,.24,chroma));
      glow[k]=Math.round(green*50);glow[k+1]=Math.round(green*255);glow[k+2]=Math.round(green*30);glow[k+3]=255;
      accent=Math.max(green*.65,(v>.28&&v<.66?letters:0));
      // Restrict reflective silver ink to the three title blocks in the original art.
      // The author, promotional text and pale green book spines stay nonmetallic.
      const title=surface==='front'&&(
        (u>.107&&u<.852&&v>.300&&v<.374)||
        (u>.242&&u<.882&&v>.383&&v<.456)||
        (u>.107&&u<.216&&v>.409&&v<.468)
      );
      if(title){
        foil=.72*smooth(.45,.75,light)*(1-smooth(.25,.55,chroma))*(1-smooth(.02,.11,g-Math.max(r,b)));
        accent=Math.max(accent,foil);
      }
    }else if(id==='hobbit'){
      const ink=1-smooth(.10,.27,light);
      accent=ink*(v<.52?1:.3);
    }else if(id==='duna'){
      accent=smooth(.61,.83,light)*(1-smooth(.13,.28,chroma))*(v>.39&&v<.72?1:0);
      foil=accent*.85;
    }else if(id==='avesso'||id==='1984'){
      accent=0;
    }else{
      accent=smooth(.64,.88,light)*(v>.15&&v<.75?.55:0);
    }
    // Stable sub-millimetre fibers, with a woven direction in the red cloth.
    const noise=((Math.imul(i+17,1597334677)>>>0)%1024)/1023-.5;
    const weave=Math.sin(x*Math.PI*.78)*Math.cos(y*Math.PI*.62);
    relief[i]=.14*accent+(.016+.014*cloth)*noise+.012*cloth*weave;
    finish[k]=Math.round(255*(.06+.76*accent*(1-.55*foil)));
    const roughness=Math.max(.2,.76+.08*cloth-.52*accent+noise*.04);
    finish[k+1]=Math.round(255*(id==='meia-noite'?roughness*(1-foil)+.19*foil:roughness));
    finish[k+2]=Math.round(255*.86*foil);finish[k+3]=255;
  }
  const normals=new Uint8Array(finish.length);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x;
    const dx=relief[y*width+Math.min(width-1,x+1)]-relief[y*width+Math.max(0,x-1)];
    const dy=relief[Math.min(height-1,y+1)*width+x]-relief[Math.max(0,y-1)*width+x];
    const nx=-dx*2.8,ny=-dy*2.8,nz=1,length=Math.hypot(nx,ny,nz);
    normals[i*4]=Math.round((nx/length*.5+.5)*255);
    normals[i*4+1]=Math.round((ny/length*.5+.5)*255);
    normals[i*4+2]=Math.round((nz/length*.5+.5)*255);normals[i*4+3]=255;
  }
  function texture(data:Uint8Array){
    const t=new DataTexture(data,width,height,RGBAFormat,UnsignedByteType);
    t.flipY=map.flipY;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;
    t.generateMipmaps=true;t.anisotropy=anisotropy;t.needsUpdate=true;
    return t;
  }
  const bumpBytes=new Uint8Array(finish.length);
  for(let i=0;i<relief.length;i++){const v=Math.round(Math.max(0,Math.min(1,.4+relief[i]))*255);bumpBytes.set([v,v,v,255],i*4);}
  const packed=texture(finish),normal=texture(normals),bump=texture(bumpBytes);
  const material=new MeshPhysicalMaterial({
    map,bumpMap:bump,bumpScale:.0007,normalMap:normal,normalScale:new Vector2(.55,.55),
    roughness:1,roughnessMap:packed,metalness:1,metalnessMap:packed,
    clearcoat:1,clearcoatMap:packed,clearcoatRoughness:.16,
    color:0xffffff,envMapIntensity:1.05,
  });
  if(id==='meia-noite'){material.emissive.set('#9aff72');material.emissiveMap=texture(glow);material.emissiveIntensity=0;}
  material.name=`${id} · embossed print and selective varnish`;
  return material;
}

import { artwork } from '../data/book-artwork';
const base=import.meta.env.BASE_URL+'covers/originals/';
const images=new Map<string,Promise<HTMLImageElement>>();
export function originalImage(file:string){
  if(!images.has(file))images.set(file,new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>{images.delete(file);reject(new Error(`Não foi possível carregar ${file}`));};img.src=base+file;}));
  return images.get(file)!;
}
const spines=new Map<string,Promise<HTMLCanvasElement>>();
/** A projective UV mapping flattens the photographed spine without generating new artwork. */
export function originalSpine(id:string){
  if(spines.has(id))return spines.get(id)!;
  const task=(async()=>{
    const spec=artwork[id]?.spine;if(!spec)throw new Error('Lombada original não disponível');
    const img=await originalImage(spec.file),source=document.createElement('canvas');source.width=img.naturalWidth;source.height=img.naturalHeight;
    const ctx=source.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,source.width,source.height).data;
    const out=document.createElement('canvas');out.width=192;out.height=1536;const dest=out.getContext('2d')!,frame=dest.createImageData(out.width,out.height);
    const [a,b,c,d]=spec.quad;const dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1];
    const determinant=dx1*dy2-dx2*dy1;const g=(dx3*dy2-dx2*dy3)/determinant,h=(dx1*dy3-dx3*dy1)/determinant;
    for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){
      const u=x/(out.width-1),v=y/(out.height-1),den=g*u+h*v+1;
      const sx=((b[0]-a[0]+g*b[0])*u+(d[0]-a[0]+h*d[0])*v+a[0])/den*(source.width-1);
      const sy=((b[1]-a[1]+g*b[1])*u+(d[1]-a[1]+h*d[1])*v+a[1])/den*(source.height-1);
      const ix=Math.max(0,Math.min(source.width-2,Math.floor(sx))),iy=Math.max(0,Math.min(source.height-2,Math.floor(sy))),fx=sx-ix,fy=sy-iy,k=(y*out.width+x)*4;
      for(let ch=0;ch<3;ch++)frame.data[k+ch]=pixels[(iy*source.width+ix)*4+ch]*(1-fx)*(1-fy)+pixels[(iy*source.width+ix+1)*4+ch]*fx*(1-fy)+pixels[((iy+1)*source.width+ix)*4+ch]*(1-fx)*fy+pixels[((iy+1)*source.width+ix+1)*4+ch]*fx*fy;
      frame.data[k+3]=255;
    }
    dest.putImageData(frame,0,0);return out;
  })();spines.set(id,task);return task;
}

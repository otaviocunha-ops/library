import { Group, Mesh, MeshStandardMaterial, Shape, ShapeGeometry, ExtrudeGeometry, CylinderGeometry } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';

// Generate the model asset; this does not start or test the app.
class ExportFileReader {
  result=null;
  onloadend=null;
  readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}
  readAsDataURL(blob){blob.arrayBuffer().then(value=>{this.result=`data:${blob.type};base64,${Buffer.from(value).toString('base64')}`;this.onloadend?.();});}
}
globalThis.FileReader=ExportFileReader;
const width=1,height=.625,radius=.025,thickness=.009,hingeZ=.005;
const model=new Group();model.name='CenterFold';
const metal=new MeshStandardMaterial({color:0x899aa8,metalness:.65,roughness:.24});

// Only the outside corners are rounded. The inner edges meet at the central spine.
function halfShape(right){
  const s=new Shape(),top=height/2,bottom=-height/2;
  if(right){
    s.moveTo(0,bottom);s.lineTo(.5-radius,bottom);
    s.quadraticCurveTo(.5,bottom,.5,bottom+radius);
    s.lineTo(.5,top-radius);s.quadraticCurveTo(.5,top,.5-radius,top);
    s.lineTo(0,top);s.closePath();
  }else{
    s.moveTo(-.5+radius,bottom);s.lineTo(0,bottom);s.lineTo(0,top);
    s.lineTo(-.5+radius,top);s.quadraticCurveTo(-.5,top,-.5,top-radius);
    s.lineTo(-.5,bottom+radius);s.quadraticCurveTo(-.5,bottom,-.5+radius,bottom);
    s.closePath();
  }
  return s;
}
function buildHalf(right){
  const prefix=right?'Right':'Left',group=new Group();group.name=`${prefix}Panel`;
  // Each pivot is at x=0. RightPanel alone rotates around the central Y axis.
  group.position.z=hingeZ;
  const shape=halfShape(right);
  const bodyGeometry=new ExtrudeGeometry(shape,{
    depth:thickness,steps:1,curveSegments:24,
    bevelEnabled:true,bevelThickness:.0005,bevelSize:.0003,bevelSegments:3,
  });
  bodyGeometry.translate(0,0,-thickness-.001-hingeZ);
  const body=new Mesh(bodyGeometry,metal);body.name=`${prefix}Body`;group.add(body);
  for(const back of [false,true]){
    const geometry=new ShapeGeometry(shape,24);
    const position=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
    for(let i=0;i<position.count;i++){
      const x=position.getX(i);
      // The inside faces share ONE image coordinate system across the seam.
      // The reverse of the moving half lands upright over the left half when closed.
      uv.setXY(i,back&&right?.5-x:x+.5,position.getY(i)/height+.5);
    }
    if(back){
      const index=geometry.getIndex();
      for(let i=0;i<index.count;i+=3){const a=index.getX(i);index.setX(i,index.getX(i+2));index.setX(i+2,a);}
      geometry.computeVertexNormals();
    }
    const face=new Mesh(geometry,new MeshStandardMaterial({color:0xffffff}));
    face.name=`${prefix}${back?'Back':'Front'}Glass`;
    face.position.z=(back?-thickness-.002:0)-hingeZ;group.add(face);
  }
  return group;
}
model.add(buildHalf(false),buildHalf(true));
const hinge=new Mesh(new CylinderGeometry(.0018,.0018,height-.018,16),metal);
hinge.name='CentralHinge';hinge.position.z=hingeZ;model.add(hinge);
model.userData={hinge:'center',axis:'Y',movingNode:'RightPanel',stationaryNode:'LeftPanel',width,height,thickness,closedRotationY:-Math.PI};
const bytes=await new GLTFExporter().parseAsync(model,{binary:true});
await writeFile(new URL('../public/models/optical-fold.glb',import.meta.url),Buffer.from(bytes));
console.log('Created public/models/optical-fold.glb');

"""Crafted oak bookcases and thirty-one unique, completely wrapped editions.
Coordinates are THREE x,y,z; bpy uses x,-z,y. No runtime lights exported.
"""
import bpy, math, json, random, numpy as np
from pathlib import Path
from mathutils import Vector
BASE=Path(__file__).resolve().parents[1]; OUT=BASE/'public/models/library'; random.seed(91)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def cv(p):return p[0],-p[2],p[1]
def mat(name,col,rough=.6,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes.clear();p=m.node_tree.nodes.new('ShaderNodeBsdfPrincipled');p.name='Principled BSDF';output=m.node_tree.nodes.new('ShaderNodeOutputMaterial');m.node_tree.links.new(p.outputs['BSDF'],output.inputs['Surface']);p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;return m
wood=mat('Bookcases | smoked honey oak',(.26,.14,.06));n=wood.node_tree.nodes;l=wood.node_tree.links;p=n.get('Principled BSDF')
for part,socket in [('Color','Base Color'),('Roughness','Roughness'),('NormalGL',None)]:
 t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(BASE/f'public/textures/wood/Wood049_1K-JPG_{part}.jpg'));t.image.pack()
 if part!='Color':t.image.colorspace_settings.name='Non-Color'
 if socket:l.new(t.outputs['Color'],p.inputs[socket])
 else:
  normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.38;l.new(t.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs['Normal'])
# Multiplication baked into colour image, portable to glTF.
im=next(x.image for x in n if x.type=='TEX_IMAGE' and 'Color' in x.image.name);a=np.array(im.pixels[:]).reshape(-1,4);a[:,:3]*=[.58,.43,.30];im.pixels.foreach_set(a.astype(np.float32).ravel());im.pack()
shadow=mat('Bookcase joints',(.036,.019,.009),.9);brass=mat('Antique brass hardware',(.34,.205,.061),.37,.8);paper=mat('Ivory trimmed page edges',(.71,.665,.545),.94);board=mat('Bound board edges',(.08,.067,.046),.8)
glow=mat('ShelfGlow',(1,.55,.19),.35);p=glow.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(1,.47,.12,1);p.inputs['Emission Strength'].default_value=3

def cube(name,loc,size,m,bevel=.003):
 sx,sy,sz=size[0]/2,size[2]/2,size[1]/2
 me=bpy.data.meshes.new(name);me.from_pydata([(-sx,-sy,-sz),(-sx,-sy,sz),(-sx,sy,-sz),(-sx,sy,sz),(sx,-sy,-sz),(sx,-sy,sz),(sx,sy,-sz),(sx,sy,sz)],[],[(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3),(0,2,3,1),(4,5,7,6)]);me.update();me.uv_layers.new();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.location=cv(loc);o.data.materials.append(m)
 for poly in o.data.polygons:
  axes=[i for i in range(3) if i!=max(range(3),key=lambda k:abs(poly.normal[k]))]
  for li in poly.loop_indices:
   co=o.data.vertices[o.data.loops[li].vertex_index].co;o.data.uv_layers.active.data[li].uv=(co[axes[0]]*2+loc[0],co[axes[1]]*2+loc[1])
 if bevel:
  b=o.modifiers.new('Hand eased edge','BEVEL');b.width=bevel;b.segments=1 if bevel<.004 else 3
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
# Three wide bays, solid paneled storage below, moulded cornice and ledged shelves.
for cx in [-2.65,2.9]:
 cube('Tongue and groove oak back',(cx,.05,-2.205),(2.21,2.58,.035),wood)
 for j in range(12):cube('Back panel shadow joint',(cx-1.04+j*.189,.04,-2.181),(.003,2.48,.002),shadow,0)
 for x in [cx-1.10,cx+1.10]:
  cube('Solid oak stile',(x,.03,-2.00),(.055,2.55,.41),wood)
  cube('Stile front bead',(x,.03,-1.777),(.075,2.55,.022),wood)
 for y,w,d in [(-1.21,2.26,.46),(-1.15,2.22,.435),(1.27,2.26,.45),(1.315,2.30,.47)]:cube('Stepped cornice and plinth',(cx,y,-1.997),(w,.045,d),wood,.005)
 for sy in [-.72,-.24,.25,.74,1.22]:
  cube('Dado shelf',(cx,sy,-1.997),(2.15,.038,.38),wood)
  cube('Shelf rounded nosing',(cx,sy,-1.790),(2.15,.046,.033),wood,.006)
  if sy>-.7:
   cube('Recessed brass LED channel',(cx,sy-.025,-1.82),(2.02,.013,.021),brass,.002)
   cube('Shelf concealed warm strip',(cx,sy-.033,-1.821),(1.99,.003,.012),glow,.001)
 for x in [cx-.36,cx+.36]:cube('Mortised vertical divider',(x,.25,-2.012),(.03,1.94,.355),wood)
 for dx in [-.715,0,.715]:
  x=cx+dx;cube('Lower cupboard field',(x,-.952,-1.813),(.678,.373,.032),wood)
  for xx in [x-.326,x+.326]:cube('Cupboard raised vertical frame',(xx,-.951,-1.784),(.035,.394,.027),wood)
  for yy in [-1.132,-.772]:cube('Cupboard raised horizontal frame',(x,yy,-1.784),(.65,.035,.027),wood)
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.013,location=cv((x+.25,-.85,-1.756)));bpy.context.object.data.materials.append(brass)
# Actual edition wraps. No placeholder titles and no duplicates.
base=[('duna','MAIN','BACK','FRNT',[[.259,.139],[.315,.124],[.315,.873],[.259,.858]]),('hobbit','MAIN','IN03','IN01',[[.238,.053],[.326,.034],[.327,.976],[.242,.937]]),('meia-noite','MAIN','BACK','FRNT',[[.199,.034],[.234,.018],[.234,.983],[.199,.968]]),('pequeno-principe','MAIN','BACK','IN02',[[.707,.01],[.727,.016],[.721,.966],[.698,.971]]),('avesso','MAIN','BACK','IN01',[[.265,.083],[.287,.075],[.287,.821],[.265,.815]]),('1984','MAIN','BACK','SPINE',[[.062,.607],[.059,.524],[.886,.537],[.874,.614]])]
books=[dict(id=b[0],front=b[0]+'-'+b[1]+'.jpg',back=b[0]+'-'+b[2]+'.jpg',spine=b[0]+'-'+b[3]+'.jpg',quad=b[4],ratio=.65,height=1,depth=.08) for b in base]
additions=json.loads((BASE/'src/data/shelf-additions.json').read_text())
for a in additions:books.append(dict(**{k:a[k] for k in ['id','ratio','height','depth']},front=a['id']+'-front.jpg',back=a['id']+'-back.jpg',spine=a['id']+'-spine.jpg',quad=[[0,0],[1,0],[1,1],[0,1]]))
def sample(file,q,w=256,h=512):
 im=bpy.data.images.load(str(BASE/'public/covers/originals'/file),check_existing=True);W,H=im.size;ar=np.array(im.pixels[:]).reshape(H,W,4)[::-1];u,v=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h));a,b,c,d=np.array(q);xy=a[None,None,:]*(1-u[:,:,None])*(1-v[:,:,None])+b[None,None,:]*u[:,:,None]*(1-v[:,:,None])+c[None,None,:]*u[:,:,None]*v[:,:,None]+d[None,None,:]*(1-u[:,:,None])*v[:,:,None];xx=np.clip((xy[:,:,0]*(W-1)).astype(int),0,W-1);yy=np.clip((xy[:,:,1]*(H-1)).astype(int),0,H-1);return ar[yy,xx]
def artmat(b):
 rect=[[0,0],[1,0],[1,1],[0,1]];back=[[.173,0],[.827,0],[.827,1],[.173,1]] if b['id']=='avesso' else rect
 arr=np.concatenate([sample(b['back'],back),sample(b['spine'],b['quad'],64),sample(b['front'],rect)],axis=1)
 im=bpy.data.images.new(b['id']+' complete wrap',width=576,height=512);im.pixels.foreach_set(arr[::-1].copy().astype(np.float32).ravel());im.filepath_raw=str(BASE/'public/textures/library/bookcases'/f"{b['id']}-wrap.png");im.file_format='PNG';im.save();im.pack();m=mat('Edition | '+b['id'],(.4,.3,.2),.53);n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.links.new(n.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
 spec=next((a for a in additions if a['id']==b['id']),None)
 if spec:
  nodes=m.node_tree.nodes;links=m.node_tree.links;bsdf=nodes.get('Principled BSDF');W,S,H=spec['atlas'];total=2*W+S
  for kind in ['bump','foil']:
   file=BASE/'public/textures/books'/b['id']/(kind+'.png')
   src=bpy.data.images.load(str(file),check_existing=True);src.colorspace_settings.name='Non-Color'
   patches=[]
   for start,end,width in [(0,W,256),(W,W+S,64),(W+S,total,256)]:patches.append(sample(str(file),[[start/total,0],[end/total,0],[end/total,1],[start/total,1]],width,512))
   pixels=np.concatenate(patches,axis=1)
   if kind=='bump':
    dy,dx=np.gradient(pixels[:,:,0]);normal=np.ones_like(pixels);normal[:,:,0]=.5-dx*1.5;normal[:,:,1]=.5+dy*1.5;normal[:,:,2]=1;pixels=normal
   tex=bpy.data.images.new(b['id']+' '+kind,width=576,height=512);tex.colorspace_settings.name='Non-Color';tex.pixels.foreach_set(pixels[::-1].copy().astype(np.float32).ravel());tex.pack();node=nodes.new('ShaderNodeTexImage');node.image=tex
   if kind=='bump':
    relief=nodes.new('ShaderNodeNormalMap');relief.inputs['Strength'].default_value=.25;links.new(node.outputs['Color'],relief.inputs['Color']);links.new(relief.outputs['Normal'],bsdf.inputs['Normal'])
   else:
    links.new(node.outputs['Color'],bsdf.inputs['Metallic']);rough=nodes.new('ShaderNodeMath');rough.operation='MULTIPLY_ADD';rough.inputs[1].default_value=-.4;rough.inputs[2].default_value=.72;links.new(node.outputs['Color'],rough.inputs[0]);links.new(rough.outputs[0],bsdf.inputs['Roughness'])
 return m

def face(name,pts,m,umin,umax):
 me=bpy.data.meshes.new(name);me.from_pydata([cv(p) for p in pts],[],[(0,1,2,3)]);me.materials.append(m);uv=me.uv_layers.new();coords=[(umin,0),(umax,0),(umax,1),(umin,1)]
 for i in range(4):uv.data[i].uv=coords[i]
 o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
placements=[]
per_side=math.ceil(len(books)/2)
for i,b in enumerate(books):
 cx=-2.65 if i<per_side else 2.9;j=i%per_side;row=j//4;sy=[-.72,-.24,.25,.74][row];x=cx+[-.82,-.08,.18,.80][j%4];h=.35*b['height']*(1+(i%3)*.055);w=h*b['ratio'];t=max(.025,h*b['depth']);z=-1.81-w/2
 # Local book X=width, Y=height, Z=thickness, rotated so spine faces the room.
 objects=[];objects.append(cube(b['id']+' sewn page block',(0,0,0),(w-.013,h-.014,t-.006),paper,.003))
 for zz in [-t/2,t/2]:objects.append(cube(b['id']+' cover board',(0,0,zz),(w,h,.003),board,.0015))
 m=artmat(b);objects.append(face(b['id']+' front',[(-w/2,-h/2,t/2+.0018),(w/2,-h/2,t/2+.0018),(w/2,h/2,t/2+.0018),(-w/2,h/2,t/2+.0018)],m,320/576,1))
 objects.append(face(b['id']+' back',[(w/2,-h/2,-t/2-.0018),(-w/2,-h/2,-t/2-.0018),(-w/2,h/2,-t/2-.0018),(w/2,h/2,-t/2-.0018)],m,0,256/576))
 objects.append(face(b['id']+' spine',[(-w/2,-h/2,-t/2),(-w/2,-h/2,t/2),(-w/2,h/2,t/2),(-w/2,h/2,-t/2)],m,256/576,320/576))
 # Fine exposed folded signatures and headband have actual geometry.
 for k in range(7):objects.append(cube(b['id']+' signature',(w/2-.005,0,-t*.38+k*t*.125),(.001,h-.02,.0007),board,0))
 for yy in [-h/2+.006,h/2-.006]:objects.append(cube(b['id']+' headband',(-w/2+.008,yy,0),(.006,.002,t*.85),paper,.001))
 angle=0 if i in [4,12] else math.pi/2+random.uniform(-.04,.04)
 placements.append((0 if i<per_side else 1,row,x,(abs(w*math.cos(angle))+abs(t*math.sin(angle)))/2))
 from mathutils import Matrix
 rot=Matrix.Rotation(angle,4,'Z')
 for o in objects:o.matrix_world=Matrix.Translation(Vector(cv((x,sy+.022+h/2,z))))@rot@o.matrix_world
# Individually bound anonymous antique volumes: decorative, no fabricated editions.
leathers=[mat('Antique binding tone '+str(i),col,.72) for i,col in enumerate([(.08,.095,.062),(.16,.064,.035),(.24,.145,.062),(.105,.043,.026),(.19,.17,.115),(.045,.069,.071),(.27,.19,.10),(.06,.058,.04),(.17,.085,.052),(.115,.126,.10),(.23,.20,.145),(.13,.095,.076)])]
grain=np.random.default_rng(54).normal(0,.065,(128,128,2));normal=np.ones((128,128,4),dtype=np.float32);normal[:,:,:2]=grain+.5;normal[:,:,2]=1
im=bpy.data.images.new('Antique leather pores',width=128,height=128);im.pixels.foreach_set(normal.ravel());im.colorspace_settings.name='Non-Color';im.pack()
for m in leathers:
 n=m.node_tree.nodes;l=m.node_tree.links;t=n.new('ShaderNodeTexImage');t.image=im;nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.28;l.new(t.outputs['Color'],nm.inputs['Color']);l.new(nm.outputs['Normal'],n.get('Principled BSDF').inputs['Normal'])
gilt=mat('Worn gold tooling',(.36,.24,.09),.56,.45)
for side,cx in enumerate([-2.65,2.9]):
 for row,sy in enumerate([-.72,-.24,.25,.74]):
  for bay,offset in enumerate([-.72,0,.72]):
   # Occupy space around the actual featured editions, avoiding intersections.
   start=cx+offset-.30
   for k in range(6):
    x=start+k*.092
    if any(s==side and r==row and abs(x-px)<half+.052 for s,r,px,half in placements):continue
    idx=side*72+row*18+bay*6+k;h=random.uniform(.285,.420);t=random.uniform(.058,.078);d=random.uniform(.20,.27);z=-1.805-d/2;col=leathers[idx%len(leathers)]
    cube('Antique %03d page block'%idx,(x,sy+.023+h/2,z), (t-.009,h-.012,d-.013),paper,.002)
    # Front and back are separate cover boards extending beyond paper on every edge.
    for sign in [-1,1]:
     xx=x+sign*t/2;cube('Antique %03d complete board'%idx,(xx,sy+.023+h/2,z),( .0035,h,d),col,.0015)
     # Individually proportioned blind-tooling frame on both outer boards.
     for yy in [sy+.039,sy+h+.007]:cube('Board frame',(xx+sign*.002,yy,z),(.001,.002,d-.033),gilt,.0004)
     for zz in [z-d/2+.016,z+d/2-.016]:cube('Board frame',(xx+sign*.002,sy+.023+h/2,zz),(.001,h-.032,.002),gilt,.0004)
    cube('Antique %03d rounded leather spine'%idx,(x,sy+.023+h/2,-1.800),(t+.001,h,.014),col,.006)
    for band in range(3+idx%3):
     yy=sy+.05+(h-.058)*band/(2+idx%3);cube('Raised sewn spine band',(x,yy,-1.790),(t+.002,.006,.005),col,.002)
     cube('Worn gold fillet',(x,yy+.005,-1.786),(t*.83,.0009,.001),gilt,0)
    # Recessed label and a distinct arrangement of small gold marks, never fake readable titles.
    cube('Leather title label',(x,sy+h*.68,-1.790),(t*.78,h*.14,.002),leathers[(idx+3)%12],.002)
    for mark in range(2+idx%4):cube('Individual aged tooling',(x,sy+h*.66+mark*.006,-1.787),(t*(.35+.08*(mark%3)),.001,.001),gilt,0)

# Apply then consolidate by material, leaving emissive strip material discoverable.
print('Geometry complete; baking bevels',flush=True)
bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
for o in list(bpy.context.scene.objects):
 if o.type=='MESH' and o.modifiers:
  me=bpy.data.meshes.new_from_object(o.evaluated_get(deps));o.modifiers.clear();o.data=me
for m in list(bpy.data.materials):
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials)==1 and o.data.materials[0]==m]
 if not obs:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name=m.name
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(OUT/'bookcases.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'bookcases.blend'))
# Validation image, camera and lights exist only after saved/exported assets.
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12;scene.render.resolution_x=1200;scene.render.resolution_y=620;scene.render.resolution_percentage=100
bpy.ops.object.camera_add(location=(0,-6,1.8));cam=bpy.context.object;cam.rotation_euler=(Vector((0,2,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=8.3;scene.camera=cam
for x in [-3,3]:
 bpy.ops.object.light_add(type='AREA',location=(x,-1,3));o=bpy.context.object;o.data.energy=500;o.data.color=(1,.76,.48);o.data.shape='DISK';o.data.size=4;o.rotation_euler=(Vector((x,2,0))-o.location).to_track_quat('-Z','Y').to_euler()
scene.world.color=(.16,.16,.16);scene.render.filepath='/tmp/library-bookcases-check.png';bpy.ops.render.render(write_still=True)
print('DONE thirty-one unique complete editions, two crafted oak bookcases')

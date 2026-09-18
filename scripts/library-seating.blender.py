import bpy, math, random
from pathlib import Path
from mathutils import Vector
random.seed(19)
BASE=Path(__file__).resolve().parents[1]; OUT=BASE/'public/models/library'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def material(name,col,plaid=False):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=.88;p.inputs['Sheen Weight'].default_value=.24
 im=bpy.data.images.new(name+' woven diffuse',width=512,height=512);pix=[];norm=[]
 for y in range(512):
  for x in range(512):
   weave=(.93 if (x%4<2) != (y%4<2) else 1.07);wear=1+.045*math.sin(x*.058)*math.cos(y*.072)+random.uniform(-.035,.035)
   c=list(col)
   if plaid:
    if x%128<32 or y%128<32:c=[v*.60 for v in c]
    if x%128 in range(51,56) or y%128 in range(51,56):c=[.25,.155,.064]
    if x%128<5 or y%128<5:c=[.22,.075,.037]
   pix.extend([min(1,v*weave*wear) for v in c]+[1]);norm.extend([.5+(.13 if x%4<2 else -.13),.5+(.13 if y%4<2 else -.13),.97,1])
 im.pixels=pix;im.pack();t=n.new('ShaderNodeTexImage');t.image=im;l.new(t.outputs['Color'],p.inputs['Base Color'])
 im=bpy.data.images.new(name+' woven normal',width=512,height=512);im.pixels=norm;im.colorspace_settings.name='Non-Color';im.pack();t=n.new('ShaderNodeTexImage');t.image=im;nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.22;l.new(t.outputs['Color'],nm.inputs['Color']);l.new(nm.outputs['Normal'],p.inputs['Normal']);return m
leather=material('Aged dark umber textured upholstery',(.067,.049,.029));tartan=material('Muted tobacco olive tartan wool',(.18,.151,.088),True);linen=material('Warm grey flax sofa weave',(.32,.295,.25));pillowmat=material('Faded charcoal olive cushions',(.14,.151,.12))
wood=bpy.data.materials.new('Waxed walnut feet');wood.diffuse_color=(.073,.032,.013,1);wood.use_nodes=True;wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.073,.032,.013,1);wood.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.43
thread=bpy.data.materials.new('Dark piping');thread.diffuse_color=(.065,.054,.036,1);thread.use_nodes=True;thread.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.065,.054,.036,1);thread.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.95
# Local furniture coordinates x width, y height above floor, z depth; front is positive z.
origin=(0,0,0);angle=0
def world(p):
 x,y,z=p;c=math.cos(angle);s=math.sin(angle);return (origin[0]+x*c+z*s,-(origin[2]-x*s+z*c),-1.25+y)
def sp(v,e):return math.copysign(abs(v)**e,v)
def cushion(name,loc,size,mat,e=.36,rot=0,wrinkle=.006):
 vs=[];fs=[];uv=[];N=48;M=24
 for j in range(M+1):
  v=-math.pi/2+math.pi*j/M
  for i in range(N+1):
   u=math.tau*i/N;x=sp(math.cos(v),e)*sp(math.cos(u),e)*size[0]/2;z=sp(math.cos(v),e)*sp(math.sin(u),e)*size[2]/2;y=sp(math.sin(v),e)*size[1]/2
   # Irregular compressed textile surface, gathers near the edge.
   w=wrinkle*(math.sin(x*67+z*18)*math.sin(z*35)+.4*math.sin(x*109-z*26));y+=w*(abs(x)/(size[0]/2))**3
   yy=y*math.cos(rot)-z*math.sin(rot);zz=y*math.sin(rot)+z*math.cos(rot);vs.append(world((loc[0]+x,loc[1]+yy,loc[2]+zz)));uv.append((i/N*2,j/M*2))
 for j in range(M):
  for i in range(N):
   a=j*(N+1)+i;fs.append((a,a+1,a+N+2,a+N+1))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.data.materials.append(mat);layer=mesh.uv_layers.new()
 for p in mesh.polygons:
  p.use_smooth=True
  for li in p.loop_indices:layer.data[li].uv=uv[mesh.loops[li].vertex_index]
 return o

def line(name,pts,mat,r=.003,closed=False):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=2;c.bevel_depth=r;c.bevel_resolution=2;s=c.splines.new('POLY');s.points.add(len(pts)-1)
 for p,q in zip(s.points,pts):p.co=(*world(q),1)
 s.use_cyclic_u=closed;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
def welt(loc,sx,sz,y,mat):
 pts=[]
 for i in range(80):
  a=i*math.tau/80;pts.append((loc[0]+sp(math.cos(a),.27)*sx/2,y,loc[2]+sp(math.sin(a),.27)*sz/2))
 line('Hand sewn perimeter piping',pts,mat,.003,True)
def leg(x,z,h=.20):
 # All legs reach the floor, sculpted tapered wood profile.
 pts=[];vs=[];fs=[]
 for j,(y,r) in enumerate([(0,.022),(.025,.031),(.06,.023),(h*.7,.032),(h,.043)]):
  for i in range(12):
   a=i*math.tau/12;vs.append(world((x+r*math.cos(a),y,z+r*math.sin(a))))
 for j in range(4):
  for i in range(12):a=j*12+i;fs.append((a,j*12+(i+1)%12,(j+1)*12+(i+1)%12,a+12))
 me=bpy.data.meshes.new('Turned walnut');me.from_pydata(vs,[],fs);ob=bpy.data.objects.new('Grounded turned wooden foot',me);bpy.context.collection.objects.link(ob);ob.data.materials.append(wood)
origin=(-1.55,0,-.6)
for x in [-.33,.33]:
 for z in [-.28,.30]:leg(x,z)
cushion('Chair upholstered apron',(0,.28,0),(.84,.24,.76),leather,.30)
cushion('Chair tall bowed back',(0,.82,-.30),(.79,.93,.22),leather,.48,rot=-.085)
cushion('Tartan back pad',(0,.88,-.17),(.59,.75,.16),tartan,.43,rot=-.085)
cushion('Worn seat cushion',(0,.43,.055),(.65,.18,.64),leather,.29,wrinkle=.012);welt((0,0,.055),.64,.63,.478,thread)
for x in [-.37,.37]:
 cushion('Chair arm upright',(x,.51,.005),(.17,.46,.71),leather,.47)
 cushion('Rounded rolled arm',(x,.68,.06),(.225,.22,.72),leather,.64)
 # Curved roll seam along the outer arm.
 pts=[(x+(.08 if x>0 else -.08),.68+.07*math.sin(i/31*math.pi),-.27+i/31*.67) for i in range(32)];line('Rolled arm stitched seam',pts,thread)
cushion('Loose sagged tartan lumbar pillow',(0,.66,.025),(.48,.39,.17),tartan,.51,rot=-.18,wrinkle=.013)
# Sofa runs toward room from the right edge, inward facing.
origin=(2.2,0,.5);angle=-.36
for x in [-.78,.78]:
 for z in [-.27,.29]:leg(x,z,.16)
cushion('Sofa upholstered base',(0,.26,0),(1.90,.26,.82),linen,.24)
cushion('Sofa padded back frame',(0,.63,-.31),(1.82,.63,.24),linen,.36,rot=-.10)
for x in [-.84,.84]:cushion('Sofa softly rolled arm',(x,.53,.015),(.22,.47,.84),linen,.51)
for x in [-.40,.40]:
 cushion('Sofa compressed seat cushion',(x,.415,.055),(.78,.18,.65),linen,.26,wrinkle=.009);welt((x,0,.055),.765,.64,.465,linen)
 cushion('Sofa loose back cushion',(x,.70,-.16),(.80,.52,.20),linen,.43,rot=-.16,wrinkle=.012)
for x,z in [(-.61,-.035),(.60,-.02)]:cushion('Loose olive throw pillow',(x,.68,z),(.42,.43,.19),pillowmat,.53,rot=-.22,wrinkle=.012)
# Join by material for minimal web draw calls.
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
for mat in [leather,tartan,linen,pillowmat,wood,thread]:
 bpy.ops.object.select_all(action='DESELECT');objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.data.materials and o.data.materials[0]==mat]
 for o in objs:o.select_set(True)
 if objs:bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();objs[0].name=mat.name
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'seating.blend'));bpy.ops.export_scene.gltf(filepath=str(OUT/'seating.glb'),export_format='GLB',export_yup=True)
# Studio validation render, excluded from exports.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-1.25));p=bpy.context.object;p.name='Preview floor';p.data.materials.append(linen)
bpy.ops.object.camera_add(location=(4,-6,3));cam=bpy.context.object;direction=Vector((.1,0,-.65))-cam.location;cam.rotation_euler=direction.to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=6;scene=bpy.context.scene;scene.camera=cam
for loc,energy,size in [((0,-3,5),1100,5),((-4,1,2),800,4)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.render.resolution_x=1400;scene.render.resolution_y=900;scene.render.resolution_percentage=100;scene.world.color=(.25,.25,.25);scene.render.filepath=str(OUT/'seating-preview.png');bpy.ops.render.render(write_still=True)

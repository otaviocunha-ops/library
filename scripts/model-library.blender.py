import bpy, math, random
from mathutils import Vector
from pathlib import Path
random.seed(31)
BASE=Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def xyz(p):return (p[0],-p[2],p[1])
def mat(name,color,metal=0,rough=.6):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
wood=mat('Oak • natural grain',(.37,.22,.11),0,.65)
nodes=wood.node_tree.nodes;links=wood.node_tree.links;bs=nodes.get('Principled BSDF')
for filename,socket in [('Color','Base Color'),('Roughness','Roughness')]:
 n=nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(BASE/f'public/textures/wood/Wood049_1K-JPG_{filename}.jpg'));links.new(n.outputs['Color'],bs.inputs[socket]);
 if filename!='Color':n.image.colorspace_settings.name='Non-Color'
n=nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(BASE/'public/textures/wood/Wood049_1K-JPG_NormalGL.jpg'));n.image.colorspace_settings.name='Non-Color';normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.28;links.new(n.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],bs.inputs['Normal'])
plaster=mat('Warm lime ceiling',(.64,.57,.42),0,.94);brass=mat('Aged cast brass',(.34,.22,.075),.82,.3);lead=mat('Dark solder seams',(.023,.028,.024),.72,.38)
leather=mat('Olive leather',(.115,.135,.07),0,.52);fabric=mat('Flax upholstery',(.36,.31,.20),0,.94)
def cube(name,loc,size,material,bevel=.01):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(loc));o=bpy.context.object;o.name=name;o.dimensions=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
 uv=o.data.uv_layers.active
 for poly in o.data.polygons:
  axes=[i for i in range(3) if i!=max(range(3),key=lambda k:abs(poly.normal[k]))]
  for li in poly.loop_indices:
   co=o.data.vertices[o.data.loops[li].vertex_index].co;uv.data[li].uv=(co[axes[0]]/o.dimensions[axes[0]]+.5,co[axes[1]]/o.dimensions[axes[1]]+.5)
 if bevel:
  mod=o.modifiers.new('Soft crafted edges','BEVEL');mod.width=bevel;mod.segments=3
  mod=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o
def curve(name,points,r,material,cyclic=False):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=2;c.bevel_depth=r;c.bevel_resolution=2;s=c.splines.new('POLY');s.points.add(len(points)-1)
 for p,co in zip(s.points,points):p.co=(*xyz(co),1)
 s.use_cyclic_u=cyclic;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(material);return o
def ring(name,center,radius,tube,material,vertical=False):
 pts=[]
 for i in range(32):
  a=i*math.tau/32;pts.append((center[0]+radius*math.cos(a),center[1]+(radius*math.sin(a) if vertical else 0),center[2]+(0 if vertical else radius*math.sin(a))))
 return curve(name,pts,tube,material,True)
# Complete ceiling with structural beams, recessed panels and cornice.
cube('Ceiling plaster', (0,1.67,-.55),(15,.08,4.4),plaster)
for x in [-4,-2,1,3,5]:cube('Oak ceiling joist',(x,1.57,-.55),(.12,.18,4.4),wood)
for z in [-2.12,-.8,.65,1.5]:cube('Ceiling crossbeam',(0,1.57,z),(15,.16,.12),wood)
for y,d in [(1.39,.12),(1.44,.16),(1.49,.20)]:cube('Layered crown moulding',(0,y,-2.04),(15,.035,d),wood,.006)
# Window seat, raised panel apron and linen cushions.
cube('Window bench frame',(.68,-1.04,-1.77),(1.86,.40,.62),wood)
for x in [.10,.68,1.26]:
 cube('Recessed bench panel',(x,-1.05,-1.443),(.5,.23,.015),wood,.018)
 cube('Linen window cushion',(x,-.81,-1.72),(.56,.095,.56),fabric,.035)
for x in [-.29,1.64]:
 cube('Window pilaster',(x,.16,-1.96),(.15,2.46,.18),wood)
 for y in [-.95,1.27]:cube('Carved pilaster capital',(x,y,-1.90),(.22,.10,.22),wood)
# Reading chair with rounded cushions, seams, brass upholstery tacks.
for x in [-1.92,-1.31]:
 for z in [-1.22,-.64]:cube('Chair tapered foot',(x,-1.12,z),(.055,.44,.055),wood)
cube('Chair seat',(-1.62,-.82,-.94),(.70,.16,.69),leather,.07)
cube('Chair back',(-1.62,-.43,-1.24),(.72,.70,.17),leather,.075)
for x in [-2,-1.24]:cube('Rolled leather arm',(x,-.61,-.91),(.17,.21,.65),leather,.075)
for x in [-1.86,-1.62,-1.38]:
 for y in [-.24,-.46,-.65]:
  bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=.015,location=xyz((x,y,-1.145)));bpy.context.object.name='Upholstery button';bpy.context.object.data.materials.append(brass)
curve('Seat stitched welt',[(-1.92,-.765,-1.19),(-1.32,-.765,-1.19),(-1.32,-.765,-.68),(-1.92,-.765,-.68)],.004,fabric,True)
# Tiffany-style inverted floral bowl. Individual curved glass pieces with lead seams.
center=(-.12,1.16,-.70);R=.36
palette=[('Ruby rose',(.62,.018,.012)),('Amber rose',(.95,.32,.025)),('Moss glass',(.13,.30,.025)),('Cobalt glass',(.025,.20,.40)),('Opal glass',(.57,.75,.64)),('Honey glass',(.83,.55,.10))]
glass=[]
for name,col in palette:
 m=mat('Stained glass • '+name,col,.03,.24);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Transmission Weight'].default_value=.2;p.inputs['IOR'].default_value=1.48;p.inputs['Coat Weight'].default_value=.55;p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=.45;glass.append(m)
def surface(a,t):return (center[0]+R*math.sin(t)*math.cos(a),center[1]-R*math.cos(t),center[2]+R*math.sin(t)*math.sin(a))
N=48;rows=9
# Slightly irregular facets, alternating floral medallions around the rim.
grid=[]
for j in range(rows+1):
 t=.12+(math.pi/2-.12)*j/rows;grid.append([surface(math.tau*i/N+(random.uniform(-.018,.018) if j not in [0,rows] else 0),t+random.uniform(-.023,.023) if j not in [0,rows] else t) for i in range(N)])
for j in range(rows):
 for i in range(N):
  ids=[grid[j][i],grid[j][(i+1)%N],grid[j+1][(i+1)%N],grid[j+1][i]]
  mesh=bpy.data.meshes.new('Hand cut glass facet');mesh.from_pydata([xyz(p) for p in ids],[],[(0,1,2,3)]);mesh.update();o=bpy.data.objects.new('Stained glass floral pane',mesh);bpy.context.collection.objects.link(o)
  # Rose petals above, opal/cobalt flower band below, green leaf interstices.
  phase=(i%12-5.5)/5.5; rose=abs(phase)<(.85 if j>5 else .45)
  color=(i//12)%2 if j>=5 and rose else (4 if (i+j)%3==0 else 3) if 2<=j<=4 else 2 if j>3 else 5
  o.data.materials.append(glass[color]);solid=o.modifiers.new('Glass thickness','SOLIDIFY');solid.thickness=.002
  curve('Soldered petal border',ids,.0026,lead,True)
ring('Brass shade lip',center,R,.008,brass)
ring('Bottom brass collar',(center[0],center[1]-R,center[2]),.055,.009,brass)
curve('Pendant stem',[(center[0],1.64,center[2]),(center[0],.74,center[2])],.009,brass)
for r,y in [(.12,1.63),(.10,1.61),(.078,1.59),(.042,.77),(.026,.735)]:ring('Turned brass rosette',(center[0],y,center[2]),r,.013,brass)
for i in range(3):
 a=math.tau*i/3
 for k in range(10):
  u=k/9;x=center[0]+(.055+u*.245)*math.cos(a);z=center[2]+(.055+u*.245)*math.sin(a);y=1.57-u*.40
  ring('Suspension chain link',(x,y,z),.023,.0035,brass,True)
for i in range(20):
 a=math.tau*i/20;ring('Ceiling rose ornament',(center[0]+.085*math.cos(a),1.60,center[2]+.085*math.sin(a)),.014,.004,brass,True)
# Raised rose petals follow the curved glass, with their own solder outlines.
for flower in range(4):
 a0=flower*math.tau/4;t0=1.13
 for level in range(3):
  count=5+level*2;outer=.095+level*.08;inner=0 if level==0 else outer-.09
  for petal in range(count):
   angle=petal*math.tau/count+level*.44
   pts=[]
   for radius,offset in [(inner,-.28),(outer,-.44),(outer*1.09,0),(outer,.44),(inner,.28)]:
    u=radius*math.cos(angle+offset);v=radius*math.sin(angle+offset)
    p=surface(a0+u*1.45,t0+v);normal=(Vector(p)-Vector(center)).normalized();pts.append(tuple(Vector(p)+normal*(.004+(.002*(2-level)))))
   mesh=bpy.data.meshes.new('Rose petal');mesh.from_pydata([xyz(p) for p in pts],[],[tuple(range(len(pts)))]);mesh.update();obj=bpy.data.objects.new('Curved rose glass',mesh);bpy.context.collection.objects.link(obj);obj.data.materials.append(glass[flower%2]);curve('Rose leading',pts,.0031,lead,True)
# Subtle leather pores, fabric weave and hammered glass normal maps.
for material,amount in [(leather,.11),(fabric,.18),(plaster,.055)]+[(m,.075) for m in glass]:
 image=bpy.data.images.new(material.name+' microstructure',width=128,height=128);values=[]
 for y in range(128):
  for x in range(128):
   a=(random.random()-.5)*amount;b=(random.random()-.5)*amount
   if material==fabric:a+=math.sin(x*math.pi/2)*.13;b+=math.sin(y*math.pi/2)*.13
   values.extend([.5+a,.5+b,1,1])
 image.pixels=values;image.pack();image.colorspace_settings.name='Non-Color';n=material.node_tree.nodes.new('ShaderNodeTexImage');n.image=image;normal=material.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.35;material.node_tree.links.new(n.outputs['Color'],normal.inputs['Color']);material.node_tree.links.new(normal.outputs['Normal'],material.node_tree.nodes.get('Principled BSDF').inputs['Normal'])
# Lower the ceiling and pendant as an architectural assembly to fit the web camera.
for obj in list(bpy.context.scene.objects):
 if any(token in obj.name.lower() for token in ['ceiling','crossbeam','crown','glass','solder','shade lip','collar','pendant','rosette','chain','rose lead']):obj.location.z-=.30

# Woven rug: colored yarn pattern, geometric borders, medallions and fringe.
rug=mat('Woven burgundy wool',(.20,.045,.025),0,.98)
image=bpy.data.images.new('Persian wool weave',width=512,height=512);values=[]
for yy in range(512):
 for xx in range(512):
  u=(xx/511-.5)*2;v=(yy/511-.5)*2;edge=max(abs(u),abs(v));grain=.90+random.random()*.14
  col=(.22,.042,.024)
  if edge>.94:col=(.12,.075,.045)
  elif edge>.88:col=(.62,.43,.21) if (xx//5+yy//5)%2 else (.27,.13,.055)
  elif edge>.70:
   tile=(math.sin(xx*.14)*math.sin(yy*.14));col=(.48,.30,.14) if tile>.25 else (.07,.11,.10)
  elif edge>.66:col=(.59,.39,.18)
  else:
   diamond=abs(u)+abs(v)*.85
   if diamond<.38:col=(.65,.42,.20) if int(diamond*55)%3==0 else (.075,.15,.14)
   elif math.sin(xx*.23)*math.sin(yy*.23)>.66:col=(.59,.35,.13)
  weave=.86 if xx%3==0 or yy%3==0 else 1;values.extend([c*grain*weave for c in col]+[1])
image.pixels=values;image.pack();node=rug.node_tree.nodes.new('ShaderNodeTexImage');node.image=image;rug.node_tree.links.new(node.outputs['Color'],rug.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
cube('Woven reading rug',(-.48,-1.235,-.2),(3.2,.018,1.55),rug,.004)
for side in [-1,1]:
 for i in range(65):curve('Hand knotted rug fringe',[(-2.05+i*.049,-1.231,-.2+side*.775),(-2.05+i*.049,-1.231,-.2+side*.85)],.002,fabric)

# Blender studio setup retained in editable source; web uses its own animated lighting.
world=bpy.context.scene.world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.16,.19,.22,1);world.node_tree.nodes['Background'].inputs[1].default_value=.3
bpy.ops.object.light_add(type='AREA',location=xyz((.6,.8,1.3)));light=bpy.context.object;light.name='Window softbox';light.data.energy=160;light.data.shape='DISK';light.data.size=3;light.rotation_euler=(Vector(xyz((0,0,-1)))-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=xyz((0,.2,3.65)));cam=bpy.context.object;cam.rotation_euler=(Vector(xyz((0,.1,-1)))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=24;bpy.context.scene.camera=cam
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.render.resolution_x=1600;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
# Export meshes only; keep native curves/modifiers editable in the .blend.
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'public/models/library/library-crafted.blend'))
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
 if o.type in ['MESH','CURVE']:o.select_set(True)
bpy.context.view_layer.objects.active=next(o for o in scene.objects if o.select_get())
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(BASE/'public/models/library/library-crafted.glb'),use_selection=True,export_apply=True,export_lights=False,export_cameras=False)
print('LIBRARY MODEL EXPORTED')

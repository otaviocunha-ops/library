"""Real Persian wool rug. Run with Blender --background --factory-startup --python.
Base color generated with built-in imagegen; technical weave maps are procedural.
All coordinates authored in Blender Z-up, at requested Three world placement.
"""
import bpy, math, random, json
import numpy as np
from pathlib import Path
from mathutils import Vector
BASE=Path(__file__).resolve().parents[1]; OUT=BASE/'public/models/library'; TEX=OUT/'textures'
random.seed(176)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Fine knot-and-warp structure, tangent-space normal and roughness, exported as real image maps.
w,h=1626,967
Y,X=np.mgrid[0:h,0:w].astype(np.float32)
rng=np.random.default_rng(19)
height=.12*np.sin(X*math.pi)*np.sin(Y*math.pi/1.45)+.19*np.sin(Y*math.pi/1.7)+rng.normal(0,.12,(h,w))
dy,dx=np.gradient(height);normal=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);normal/=np.linalg.norm(normal,axis=-1)[...,None]
def save_map(name,data):
 im=bpy.data.images.new(name,width=w,height=h,alpha=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.concatenate([data,np.ones((h,w,1))],axis=-1).astype(np.float32).ravel());im.filepath_raw=str(TEX/(name+'.png'));im.file_format='PNG';im.save();im.pack();return im
norm=save_map('rug-normal',normal*.5+.5)
rough=np.clip(.9+rng.normal(0,.025,(h,w)),.79,1)
roughmap=save_map('rug-roughness',np.repeat(rough[...,None],3,axis=-1))
color=bpy.data.images.load(str(TEX/'rug-color.png'));color.pack()
def material(name,col):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=.91;return m
wool=material('Antique Persian wool | burgundy, ivory, indigo',(.23,.05,.035)); nodes=wool.node_tree.nodes;links=wool.node_tree.links;p=nodes.get('Principled BSDF');p.inputs['Sheen Weight'].default_value=.22
for im,socket in [(color,'Base Color'),(roughmap,'Roughness')]:
 n=nodes.new('ShaderNodeTexImage');n.image=im;links.new(n.outputs['Color'],p.inputs[socket])
n=nodes.new('ShaderNodeTexImage');n.image=norm;nm=nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.42;links.new(n.outputs['Color'],nm.inputs['Color']);links.new(nm.outputs['Normal'],p.inputs['Normal'])
edge=material('Burgundy wool hand-bound selvage',(.115,.033,.023));fringe=material('Aged unbleached cotton warp tassels',(.50,.40,.26))
# Fine gently irregular surface preserves non-flat textile silhouette, 12 mm thickness.
NX,NY=74,44;verts=[];faces=[]
for j in range(NY+1):
 v=j/NY
 for i in range(NX+1):
  u=i/NX;x=(u-.5)*3.7-.35;y=(v-.5)*2.2
  z=-1.225+.0015*math.sin(u*24)*math.sin(v*21)+.001*math.sin(u*73+v*18)
  verts.append((x,y,z))
for j in range(NY):
 for i in range(NX):
  a=j*(NX+1)+i;faces.append((a,a+1,a+NX+2,a+NX+1))
mesh=bpy.data.meshes.new('Woven rug surface UV');mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new('Persian rug | 3.70 x 2.20 m',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(wool);o.data.materials.append(edge)
uv=mesh.uv_layers.new(name='Rug complete pattern')
for poly in mesh.polygons:
 poly.use_smooth=True
 for li in poly.loop_indices:
  co=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=((co.x+.35)/3.7+.5,co.y/2.2+.5)
solid=o.modifiers.new('Woven backing thickness','SOLIDIFY');solid.thickness=.012;solid.offset=-1;solid.material_offset=1;solid.material_offset_rim=1
bev=o.modifiers.new('Soft worn perimeter','BEVEL');bev.width=.002;bev.segments=2
# Hundreds of short separate cotton yarns emerge from both short ends, merged on export.
def strand(points,r,mat,name):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=0;c.resolution_u=1;s=c.splines.new('POLY');s.points.add(len(points)-1)
 for p,co in zip(s.points,points):p.co=(*co,1)
 ob=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat);return ob
for end in [-1,1]:
 for k in range(190):
  y=-1.085+k*2.17/189+random.uniform(-.002,.002);x=-.35+end*1.847;length=random.uniform(.027,.048)
  for thread in range(2):
   yy=y+thread*.0018;strand([(x,yy,-1.231),(x+end*length*.48,yy+random.uniform(-.003,.003),-1.237),(x+end*length,yy+random.uniform(-.004,.004),-1.239)],.00085,fringe,'Cotton fringe')
for y in [-1.097,1.097]:strand([(-2.198+i*3.696/120,y,-1.226+math.sin(i*.9)*.0005) for i in range(121)],.002,edge,'Hand bound longitudinal edge')
# Apply all evaluated geometry, join tassels into one mesh to minimize draw calls.
bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
fr=[ob for ob in bpy.context.scene.objects if ob.name.startswith('Cotton fringe')]
bpy.ops.object.select_all(action='DESELECT')
for ob in fr:ob.select_set(True)
bpy.context.view_layer.objects.active=fr[0];bpy.ops.object.join();fr[0].name='Cotton fringe | 760 yarn strands'
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(OUT/'rug.glb'),export_format='GLB',use_selection=True,export_apply=True)
tri=sum(len(ob.data.polygons) for ob in bpy.context.scene.objects if ob.type=='MESH')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'rug.blend'))
# Simple isolated preview, excluded from exported GLB and saved model.
bpy.ops.object.camera_add(location=(3,-4,3));cam=bpy.context.object;cam.rotation_euler=(Vector((-.35,0,-1.225))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=4.9;bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(1,-2,3));bpy.context.object.data.energy=700;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=5
sc=bpy.context.scene;sc.world.color=(.35,.35,.35);sc.render.engine='CYCLES';sc.cycles.samples=16;sc.render.resolution_x=1000;sc.render.resolution_y=650;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.filepath=str(OUT/'rug-preview.png');sc.render.film_transparent=True
bpy.ops.render.render(write_still=True)
print(json.dumps({'file':str(OUT/'rug.glb'),'body_dimensions_m':[3.7,.012,2.2],'placement_three':[-.35,-1.225,0],'polygon_count':tri}))

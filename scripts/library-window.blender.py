import bpy, math, random
from pathlib import Path
from mathutils import Vector
random.seed(482)
OUT=Path(__file__).resolve().parents[1]/'public/models/library';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.48,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;return m
wood=mat('Dark aged quarter sawn oak',(.11,.049,.021))
im=bpy.data.images.new('Baked oak fine grain',width=512,height=512);pix=[]
for y in range(512):
 for x in range(512):
  v=.72+.19*math.sin(x*.19+math.sin(y*.022)*1.5)+.07*math.sin(x*.83+math.sin(y*.04)) + random.random()*.1
  if math.sin(x*1.72+math.sin(y*.011)*2)>.96:v*=.62
  pix.extend((.17*v,.082*v,.033*v,1))
im.pixels=pix;im.pack();n=wood.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;wood.node_tree.links.new(n.outputs['Color'],wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
bronze=mat('Patinated brass hardware',(.27,.19,.083),.31,.78);black=mat('Rubber glazing bead',(.017,.012,.009),.76)
def box(name,p,s,m=wood,bevel=.006):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(p[0],-p[2],p[1]));o=bpy.context.object;o.name=name;o.dimensions=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if bevel:mod=o.modifiers.new('Softened joinery edges','BEVEL');mod.width=bevel;mod.segments=3;mod=o.modifiers.new('Weighted joinery normals','WEIGHTED_NORMAL')
 return o
# Deep timber jambs and sculpted stepped architrave. Clear exterior opening bounded by -0.65/1.65 and -.85/1.22.
for x in [-.715,1.715]:
 box('Deep solid oak window jamb',(x,.185,-2.22),(.13,2.20,.34))
 box('Wide oak wall architrave',(x+(-.035 if x<0 else .035),.185,-2.035),(.20,2.28,.045))
 box('Raised architrave fillet',(x,.185,-2.003),(.075,2.2,.032))
for y in [-.90,1.27]:
 box('Window head and bottom jamb',(.5,y,-2.22),(2.56,.11,.34))
 box('Sculpted horizontal architrave',(.5,y,-2.02),(2.66,.10,.065))
box('Thick projecting oak window sill',(.5,-.895,-2.04),(2.72,.085,.60),bevel=.015)
# Three glass bays, center upper transom, dark narrow glazing beads.
for x in [-.625,.10,.90,1.625]:
 box('Vertical oak sash',(x,.185,-2.25),(.055,2.055,.11))
 for dx in [-.031,.031]:box('Dark glazing rebate',(x+dx,.185,-2.268),(.009,1.95,.022),black,.001)
for y in [-.815,1.185]:box('Horizontal outer sash',(.5,y,-2.25),(2.25,.045,.11))
box('Central opening transom',(.5,.64,-2.25),(.80,.055,.11))
for x in [.063,.937]:
 box('Brass handle backplate',(x,-.08,-2.173),(.027,.14,.012),bronze,.01)
 box('Brass handle lever',(x+.016,-.08,-2.15),(.018,.09,.022),bronze,.008)
 for y in [-.131,-.029]:
  bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=.004,location=(x,2.161,y));bpy.context.object.data.materials.append(bronze)
for x in [-.601,1.601]:
 for y in [-.53,.90]:box('Visible aged brass sash hinge',(x,y,-2.181),(.025,.074,.025),bronze,.006)
# Export no glass: physically open visual portal avoids duplicate reflection and transparency artifacts.
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'window.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'window.glb'),export_format='GLB',export_apply=True)
# Independent preview only, after export.
bpy.ops.object.camera_add(location=(3.8,5.8,2.0));cam=bpy.context.object;cam.rotation_euler=(Vector((.5,2.2,.15))-cam.location).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=3.5
bpy.ops.object.light_add(type='AREA',location=(0,4,3));bpy.context.object.data.energy=450;bpy.context.object.data.shape='DISK';bpy.context.object.data.size=4
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=12;sc.render.resolution_x=700;sc.render.resolution_y=650;sc.render.resolution_percentage=100;sc.world.color=(.25,.25,.25);sc.render.filepath=str(OUT/'window-preview.png');bpy.ops.render.render(write_still=True)

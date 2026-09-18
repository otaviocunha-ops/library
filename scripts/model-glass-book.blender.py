"""A frameless glass book. Coordinates export to X horizontal / Y up / Z front."""
import bpy, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def cv(v):return (v[0],-v[2],v[1])
def material(name,color,alpha=1,metal=0,rough=.16):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Alpha'].default_value=alpha;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 p.inputs['Coat Weight'].default_value=.4
 return m
ink=material('Page content — replaced by Astro slots',(.06,.13,.19))
edge=material('Polished glass edge',(.64,.79,.85),.20,.15,.12)
def empty(name,parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;return o
root=empty('GlassBook');leaf=empty('TurnLeaf',root);leaf.location=cv((0,0,.0008))
root['hinge']='center';root['pageTurnDegrees']=-180;root['uvOrigin']='gltf-top-left'
def outline(right=True):
 # Square inner edge, softly rounded outer corners. Nothing is modeled along the spine.
 points=[];r=.012;h=.3125
 points.append((0,-h))
 for cx,cy,start in [(.5-r,-h+r,-90),(.5-r,h-r,0)]:
  for i in range(25):
   a=math.radians(start+90*i/24);points.append((cx+r*math.cos(a),cy+r*math.sin(a)))
 points.append((0,h))
 if not right:points=[(-x,y) for x,y in reversed(points)]
 return points

def page(name,points,z,parent,back=False):
 me=bpy.data.meshes.new(name+'Mesh');verts=[cv((x,y,z)) for x,y in points]
 order=list(range(len(points)));order=order[::-1] if back else order
 me.from_pydata(verts,[],[order]);me.update()
 uv=me.uv_layers.new(name='PageUV')
 for loop in me.loops:
  x,y=points[loop.vertex_index];uv.data[loop.index].uv=(.5-x if back else x+.5,y/.625+.5)
 o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.parent=parent;me.materials.append(ink)
 return o
page('LeftPage',outline(False),-.002,root)
page('RightPage',outline(True),-.002,root)
points=outline()
page('LeafFront',points,.0004,leaf)
page('LeafBack',points,-.0004,leaf,True)
# Side faces make the leaf a thin volume, with no frame or hinge hardware.
n=len(points);verts=[cv((x,y,z)) for z in [-.0004,.0004] for x,y in points]
faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
me=bpy.data.meshes.new('GlassThicknessMesh');me.from_pydata(verts,[],faces);me.update();me.materials.append(edge)
o=bpy.data.objects.new('GlassThickness',me);bpy.context.collection.objects.link(o);o.parent=leaf
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/glass-book.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_extras=True)
for f,angle in [(1,0),(90,-180)]:leaf.rotation_euler.z=math.radians(angle);leaf.keyframe_insert(data_path='rotation_euler',frame=f)
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=90;bpy.context.scene.frame_set(38)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/glass-book.blend'))
print('Saved glass-book.blend and glass-book.glb')

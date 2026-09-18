"""Export the existing product models, with real hinges on their front covers."""
import bpy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'models/folio-studio.blend'))
slugs=['hobbit','meia-noite','duna']
selected=[]
paper=bpy.data.materials.new('Interactive warm paper');paper.use_nodes=True
bs=paper.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.78,.74,.64,1);bs.inputs['Roughness'].default_value=.92

def face(name,width,y,parent,back=False):
    me=bpy.data.meshes.new(name+'Mesh')
    me.from_pydata([(-width/2,y,-.49),(width/2,y,-.49),(width/2,y,.49),(-width/2,y,.49)],[],[(3,2,1,0) if back else (0,1,2,3)])
    uv=me.uv_layers.new()
    coords=[(0,0),(1,0),(1,1),(0,1)]
    for loop in me.loops:uv.data[loop.index].uv=coords[loop.vertex_index]
    me.materials.append(paper)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.parent=parent
    return o

for slug in slugs:
    root=bpy.data.objects[slug];root.location=(0,0,0);root.rotation_euler=(0,0,0)
    board=bpy.data.objects[slug+' front board']
    width=max(v.co.x for v in board.data.vertices)-min(v.co.x for v in board.data.vertices)
    depth=-board.location.y*2
    pivot=bpy.data.objects.new(slug+' CoverPivot',None);bpy.context.collection.objects.link(pivot)
    pivot.parent=root;pivot.location=(-width/2,-depth/2-.0032,0)
    root['bookId']=slug
    for o in [board,bpy.data.objects[slug+' printed face']]:
        o.parent=pivot;o.location.x+=width/2;o.location.y+=depth/2+.0032
    inside=face(slug+' Inside cover',width-.014,.0065,pivot,True)
    inside.location.x=width/2
    face(slug+' TitlePage',width-.021,-depth/2+.0065,root)
    block=bpy.data.objects[slug+' paper'];block.data.materials.clear();block.data.materials.append(paper)
    selected.extend([root,*root.children_recursive])

bpy.ops.object.select_all(action='DESELECT')
for o in selected:o.hide_render=False;o.hide_set(False);o.select_set(True)
bpy.context.view_layer.objects.active=selected[0]
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/folio-interactive.glb'),export_format='GLB',
    use_selection=True,export_apply=True,export_yup=True,export_extras=True,
    export_animations=False,export_cameras=False,export_lights=False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/folio-interactive.blend'))
print('Three textured books with articulated covers exported.')

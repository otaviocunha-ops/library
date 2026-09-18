"""Product photography for Fólio. Real Amazon cover artwork on modeled books.
4K describes render resolution, not the native resolution of the source artwork.
"""
import bpy, math, json, subprocess, shutil
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/books';OUT.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)

def material(name,color,rough=.5):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    return m

paper=material('Warm cut paper',(.73,.69,.58),.9)
nodes=paper.node_tree.nodes;links=paper.node_tree.links
tex=nodes.new('ShaderNodeTexCoord');wave=nodes.new('ShaderNodeTexWave')
wave.bands_direction='Y';wave.inputs['Scale'].default_value=115
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.15;ramp.color_ramp.elements[0].color=(.43,.40,.33,1)
ramp.color_ramp.elements[1].position=.4;ramp.color_ramp.elements[1].color=(.83,.79,.68,1)
links.new(tex.outputs['Generated'],wave.inputs['Vector']);links.new(wave.outputs['Color'],ramp.inputs[0])
links.new(ramp.outputs[0],nodes.get('Principled BSDF').inputs['Base Color'])

def box(name,center,size,mat,parent,bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1,location=center);o=bpy.context.object;o.name=name;o.parent=parent
    o.scale=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    b=o.modifiers.new('Soft manufactured edge','BEVEL');b.width=bevel;b.segments=3
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o

colors={'meia-noite':(.017,.045,.05),'hobbit':(.055,.105,.10),'duna':(.21,.15,.08),
        '1984':(.16,.035,.025),'pequeno-principe':(.13,.23,.36),'avesso':(.12,.13,.13)}
depths={'meia-noite':.064,'hobbit':.083,'duna':.115,'1984':.075,'pequeno-principe':.033,'avesso':.054}
books={};sources=json.loads((ROOT/'public/covers/sources.json').read_text())
for slug,color in colors.items():
    img=bpy.data.images.load(str(ROOT/f'public/covers/{slug}.jpg'));img.pack()
    width=img.size[0]/img.size[1];depth=depths[slug]
    root=bpy.data.objects.new(slug,None);bpy.context.collection.objects.link(root);books[slug]=root
    binding=material(slug+' binding',color,.53)
    box(slug+' paper',(0,0,0),(width-.018,depth-.014,.98),paper,root,.002)
    box(slug+' rear cover',(0,depth/2,0),(width,.006,1),binding,root)
    box(slug+' front board',(0,-depth/2,0),(width,.006,1),binding,root)
    box(slug+' spine',(-width/2+.002,0,0),(.01,depth+.006,1),binding,root,.004)
    m=material(slug+' original cover',(1,1,1),.42)
    node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=img
    m.node_tree.links.new(node.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    me=bpy.data.meshes.new(slug+' artwork')
    me.from_pydata([(-width/2,-depth/2-.0032,-.5),(width/2,-depth/2-.0032,-.5),
                   (width/2,-depth/2-.0032,.5),(-width/2,-depth/2-.0032,.5)],[],[(0,1,2,3)])
    uv=me.uv_layers.new()
    for i,xy in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=xy
    me.materials.append(m);o=bpy.data.objects.new(slug+' printed face',me);bpy.context.collection.objects.link(o);o.parent=root
    for item in sources:
        if item['slug']==slug:item['nativeResolution']=list(img.size)

scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.film_transparent=True;scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA';scene.render.image_settings.quality=92
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.8,.84,.9,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.42
scene.view_settings.view_transform='AgX'
def area(name,pos,power,size):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.location=pos
    o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
area('Large silk',(-3,-4,5),350,4)
area('Soft fill',(3,-2,1.5),125,3)
area('Rim',(1,2,4),220,2)
data=bpy.data.cameras.new('Folio product camera');camera=bpy.data.objects.new('Folio product camera',data)
bpy.context.collection.objects.link(camera);scene.camera=camera;data.type='ORTHO'

def visible(slugs):
    for slug,root in books.items():
        for o in root.children:o.hide_render=slug not in slugs
def aim(pos,scale):
    camera.location=pos;camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler();data.ortho_scale=scale
def render(name,w,h):
    scene.render.resolution_x=w;scene.render.resolution_y=h;scene.render.resolution_percentage=100
    scene.render.filepath=str(OUT/(name+'-4k.webp'));bpy.ops.render.render(write_still=True)

for slug,root in books.items():
    visible([slug]);root.rotation_euler=(math.radians(-5),0,math.radians(-8))
    aim((.75,-5,1.05),1.32)
    render(slug,2560,3840)
    root.rotation_euler=(0,0,0)

visible(['hobbit','meia-noite','duna'])
books['hobbit'].location=(-.57,.20,.01);books['hobbit'].rotation_euler=(.05,-.16,.16)
books['meia-noite'].location=(0,-.08,.08);books['meia-noite'].rotation_euler=(-.025,0,-.025)
books['duna'].location=(.57,.20,.025);books['duna'].rotation_euler=(.04,.16,-.16)
aim((0,-6,1.6),2.35)
render('hero',3840,2400)
subprocess.run([shutil.which('python3') or 'python3',str(ROOT/'scripts/prepare-folio-images.py')],check=True)
for item in sources:item['renderResolution']=[2560,3840]
(ROOT/'public/covers/sources.json').write_text(json.dumps(sources,ensure_ascii=False,indent=2))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/folio-studio.blend'))
print('Six 4K product renders, one 4K hero, responsive derivatives, and editable studio saved.')

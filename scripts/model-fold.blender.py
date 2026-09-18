"""Blender source model. Run with Blender --background --python this-file.
Design coordinates: X horizontal, Y vertical, +Z facing the viewer.
Blender conversion preserves these axes after exporting glTF Y-up.
"""
import bpy, math, os
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for data in list(bpy.data.materials): bpy.data.materials.remove(data)
bpy.context.scene.unit_settings.system='METRIC'
model_collection=bpy.data.collections.new('01 — Articulated object'); bpy.context.scene.collection.children.link(model_collection)
studio=bpy.data.collections.new('02 — Studio (not exported)'); bpy.context.scene.collection.children.link(studio)
def xyz(p): return (p[0],-p[2],p[1])
def mat(name,color,metal=0,rough=.25,coat=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=rough
    bs.inputs['Coat Weight'].default_value=coat
    bs.inputs['Coat Roughness'].default_value=.10
    return m
metal=mat('Titanium • satin silver',(.34,.39,.44),.94,.24)
polish=mat('Diamond-cut chamfer',(.66,.72,.78),1,.115)
dark=mat('Black ceramic display gasket',(.008,.011,.015),.15,.22)
ceramic=mat('Rear ceramic • pearl',(.60,.64,.67),.15,.20,.6)
black=mat('Lens baffle',(.003,.005,.009),.15,.25)
lens=mat('Sapphire optics',(.008,.023,.048),.4,.065,.9)
ant=mat('Antenna polymer',(.09,.105,.12),0,.45)
white=mat('Flash diffuser',(.88,.86,.74),0,.22,.25)
screen=mat('Display • studio placeholder',(.025,.055,.08),.05,.14,.45)
# Studio-only screen appearance: the Astro component replaces this material with its slots.
nodes=screen.node_tree.nodes; links=screen.node_tree.links
tex=nodes.new('ShaderNodeTexCoord'); separate=nodes.new('ShaderNodeSeparateXYZ'); ramp=nodes.new('ShaderNodeValToRGB')
links.new(tex.outputs['UV'],separate.inputs[0]); links.new(separate.outputs['Y'],ramp.inputs[0])
ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
for i,(pos,col) in enumerate([(0,(.20,.12,.075,1)),(.36,(.045,.14,.19,1)),(.7,(.014,.035,.065,1)),(1,(.006,.012,.027,1))]):
    e=ramp.color_ramp.elements[0] if i==0 else ramp.color_ramp.elements.new(pos);e.position=pos;e.color=col
bs=nodes.get('Principled BSDF');links.new(ramp.outputs[0],bs.inputs['Base Color']);links.new(ramp.outputs[0],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.22

def empty(name,parent=None,location=(0,0,0)):
    o=bpy.data.objects.new(name,None);model_collection.objects.link(o);o.parent=parent;o.location=xyz(location);return o
root=empty('CenterFold'); root['screenWidth']=1.;root['screenHeight']=.625;root['hingeAxis']='Y';root['closedAngleDegrees']=-180
PIVOT=.0018
panels={side:empty(side+'Panel',root,(0,0,PIVOT)) for side in ['Left','Right']}

def mesh(name,verts,faces,materials,parent=None,uv=None,indices=None):
    me=bpy.data.meshes.new(name+'Mesh');me.from_pydata([xyz(v) for v in verts],[],faces);me.update()
    o=bpy.data.objects.new(name,me);model_collection.objects.link(o);o.parent=parent
    for m in materials:me.materials.append(m)
    for p in me.polygons:
        p.use_smooth=len(p.vertices)==4
        if indices:p.material_index=indices[p.index]
    if uv:
        layer=me.uv_layers.new(name='ContinuousDisplayUV')
        for p in me.polygons:
            for li in p.loop_indices:layer.data[li].uv=uv[me.loops[li].vertex_index]
    return o

def contour(bounds,radii,n=16):
    x0,x1,y0,y1=bounds;bl,br,tr,tl=radii;out=[]
    for cx,cy,r,start in [(x1-br,y0+br,br,-90),(x1-tr,y1-tr,tr,0),(x0+tl,y1-tl,tl,90),(x0+bl,y0+bl,bl,180)]:
        for i in range(n):
            a=math.radians(start+90*i/(n-1));out.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return out

def shape(side,inset=0,screen_bounds=False):
    if screen_bounds:
        b=(-.5+inset,-.0007-inset,-.3125+inset,.3125-inset) if side=='Left' else (.0007+inset,.5-inset,-.3125+inset,.3125-inset)
        r=max(.0003,.025-inset);inner=.0003
    else:
        b=(-.520+inset,-.0003,-.3325+inset,.3325-inset) if side=='Left' else (.0003,.520-inset,-.3325+inset,.3325-inset)
        r=max(.003,.044-inset);inner=.001
    return contour(b,(r,inner,inner,r) if side=='Left' else (inner,r,r,inner))

def solid(name,loops,materials,parent,band_mats=None):
    # Closed loft: matched rounded outlines create actual chamfers and sidewalls.
    verts=[(x,y,z-PIVOT) for points,z in loops for x,y in points];count=len(loops[0][0]);faces=[];ids=[]
    faces.append(tuple(reversed(range(count))));ids.append(0)
    for k in range(len(loops)-1):
        for j in range(count):
            nj=(j+1)%count;faces.append((k*count+j,k*count+nj,(k+1)*count+nj,(k+1)*count+j));ids.append(band_mats[k] if band_mats else 0)
    faces.append(tuple((len(loops)-1)*count+j for j in range(count)));ids.append(0)
    return mesh(name,verts,faces,materials,parent,indices=ids)

def ring(name,outer,inner,z,material,parent):
    n=len(outer);verts=[(x,y,z-PIVOT) for x,y in outer+inner]
    faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    if z < -.02:faces=[tuple(reversed(f)) for f in faces]
    return mesh(name,verts,faces,[material],parent)

def face(name,points,z,material,parent,reverse=False,mirror=False):
    verts=[(x,y,z-PIVOT) for x,y in points];faces=[tuple(reversed(range(len(points)))) if reverse else tuple(range(len(points)))]
    uv=[(.5-x if mirror else x+.5,y/.625+.5) for x,y in points]
    return mesh(name,verts,faces,[material],parent,uv=uv)

for side,parent in panels.items():
    solid(side+'TitaniumFrame',[(shape(side,.004),-.023),(shape(side,.001),-.0215),(shape(side,0),-.019),(shape(side,0),-.004),(shape(side,.001),-.002),(shape(side,.003),-.0005)],[metal,polish],parent,[1,0,0,0,1])
    ring(side+'PolishedDisplayLip',shape(side,.003),shape(side,.006),-.0002,polish,parent)
    ring(side+'DisplayGasket',shape(side,.006),shape(side,0,True),.0003,dark,parent)
    face(side+'FrontGlass',shape(side,0,True),.0007,screen,parent)
    # The outside of the moving half is a cover display; the fixed half has ceramic and cameras.
    if side=='Right':
        face('RightBackGlass',shape(side,.001,True),-.024,screen,parent,True,True)
        ring('RightRearDisplayLip',shape(side,.004),shape(side,.001,True),-.0242,polish,parent)
    else:
        face('LeftRearCeramic',shape(side,.006),-.024,ceramic,parent,True)
    ring(side+'RearPolishedSeam',shape(side,.002),shape(side,.004),-.0231,polish,parent)

# Small components are modeled as solids, not painted on a texture.
def box(name,center,size,material,parent,bevel=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,0));o=bpy.context.object;o.name=name
    for c in list(o.users_collection):c.objects.unlink(o)
    model_collection.objects.link(o);o.parent=parent;o.location=xyz((center[0],center[1],center[2]-PIVOT))
    o.scale=(size[0],size[2],size[1]);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material)
    mod=o.modifiers.new('Machined edge radius','BEVEL');mod.width=bevel;mod.segments=3
    normal=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL');normal.keep_sharp=True
    return o

def lathe(name,cx,cy,profile,material,parent,n=48):
    verts=[(cx+r*math.cos(2*math.pi*i/n),cy+r*math.sin(2*math.pi*i/n),z-PIVOT) for r,z in profile for i in range(n)]
    faces=[tuple(reversed(range(n)))]
    for k in range(len(profile)-1):
        for i in range(n):faces.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
    faces.append(tuple((len(profile)-1)*n+i for i in range(n)))
    if profile[-1][1]<profile[0][1]:faces=[tuple(reversed(f)) for f in faces]
    return mesh(name,verts,faces,[material],parent)

left=panels['Left'];right=panels['Right']
box('CameraIsland',(-.342,.233,-.028),(.276,.121,.011),ceramic,left,.025)
for i,x in enumerate([-.406,-.298]):
    lathe(f'Camera{i+1}TitaniumRing',x,.233,[(.044,-.031),(.044,-.037),(.041,-.040)],polish,left)
    lathe(f'Camera{i+1}BlackBarrel',x,.233,[(.038,-.0402),(.038,-.041)],black,left)
    lathe(f'Camera{i+1}SapphireLens',x,.233,[(.032,-.0411),(.029,-.042)],lens,left)
    lathe(f'Camera{i+1}InnerOptic',x,.233,[(.016,-.0421),(.012,-.0423)],lens,left)
lathe('RearFlash',-.226,.250,[(.011,-.034),(.009,-.035)],white,left,32)
lathe('RearMicrophone',-.226,.214,[(.003,-.034),(.003,-.035)],black,left,20)
for name,y,length in [('VolumeUp',.176,.056),('VolumeDown',.100,.056),('ActionButton',.254,.028)]:
    box(name,(-.522,y,-.011),(.005,length,.008),polish,left,.002)
box('PowerButton',(.522,.156,-.011),(.005,.078,.009),polish,right,.002)
for side,sign in [('Left',-1),('Right',1)]:
    parent=panels[side]
    for j,y in enumerate([-.263,.277]):box(f'{side}AntennaBreak{j}',(sign*.5203,y,-.012),(.0015,.004,.016),ant,parent,.0005)
    for j in range(7):box(f'{side}SpeakerPort{j}',(sign*(.28+j*.012),-.3327,-.012),(.005,.0018,.006),black,parent,.0015)
    for j,x in enumerate([.115,.451]):box(f'{side}BottomFastener{j}',(sign*x,-.3328,-.011),(.0035,.0019,.0035),polish,parent,.001)
box('USBRecess',(.18,-.333,-.011),(.047,.002,.008),black,right,.003)
box('USBContact',(.18,-.3341,-.011),(.028,.001,.002),ant,right,.0005)

# Segmented central spine: pieces are attached to alternating leaves, sharing one pivot.
for i in range(9):
    parent=left if i%2==0 else right
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.0016,depth=.064,location=(0,0,0))
    o=bpy.context.object;o.name=f'HingeKnuckle{i:02d}'
    for c in list(o.users_collection):c.objects.unlink(o)
    model_collection.objects.link(o);o.parent=parent;o.location=xyz((0,-.272+i*.068,0))
    o.data.materials.append(polish)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4

# Export open pose with actual rigid panel groups; no studio or camera is exported.
bpy.ops.object.select_all(action='DESELECT')
for o in model_collection.objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
out=ROOT/'public/models/optical-fold-studio.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False)

# Editable studio scene and a product render of the modeled object.
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.render.resolution_x=1500;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.19,.22,.27,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.35
scene.view_settings.view_transform='AgX'
def area(name,location,power,size,target=(0,0,0),color=(1,1,1),ratio=1):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='RECTANGLE';data.size=size;data.size_y=size*ratio;data.color=color
    o=bpy.data.objects.new(name,data);studio.objects.link(o);o.location=location;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area('Large overhead softbox',(-.5,-1.1,1.7),110,1.5,ratio=.7)
area('Long edge strip',(1.2,.2,.7),95,1.4,ratio=.16,color=(.78,.87,1))
area('Warm rear strip',(-1.0,.6,.3),85,1.3,ratio=.25,color=(1,.86,.70))
area('Front fill',(0,-1.8,.15),24,1.3,ratio=.65)
camera_data=bpy.data.cameras.new('ProductCamera');camera=bpy.data.objects.new('ProductCamera',camera_data);studio.objects.link(camera);scene.camera=camera
camera.location=(1.0,-2.4,1.0);camera.rotation_euler=(Vector((-.07,-.03,0))-camera.location).to_track_quat('-Z','Y').to_euler();camera_data.type='ORTHO';camera_data.ortho_scale=1.43;camera_data.lens=65
right.rotation_euler.z=math.radians(-32)
# Keyframes live in the .blend, while the web app continues to drive RightPanel itself.
for frame,angle in [(1,0),(65,-180),(129,0)]:
    right.rotation_euler.z=math.radians(angle);right.keyframe_insert(data_path='rotation_euler',frame=frame)
scene.frame_start=1;scene.frame_end=129;scene.frame_set(18)
scene.render.filepath=str(ROOT/'renders/fold-studio.png')
# Frame the model in the saved viewport for direct editing.
for screen_data in bpy.data.screens:
    for area_data in screen_data.areas:
        if area_data.type=='VIEW_3D':
            area_data.spaces.active.region_3d.view_distance=1.65
            area_data.spaces.active.region_3d.view_location=(0,0,0)
            area_data.spaces.active.shading.type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/optical-fold.blend'))
bpy.ops.render.render(write_still=True)
# A second deliverable view shows the modeled rear optics and material layers.
scene.frame_set(1)
camera.location=(-.95,2.6,.95);camera.rotation_euler=(Vector((-.05,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(ROOT/'renders/fold-rear.png')
bpy.ops.render.render(write_still=True)
print('SAVED BLEND, GLB AND TWO PRODUCT RENDERS')

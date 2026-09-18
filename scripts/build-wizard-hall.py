"""Build a separate editable scene; never touches the interactive Blender session."""
import bpy, math, os
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(ROOT,'public/models/harry-potter')
bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name,color,roughness=.8,metallic=0,texture=None):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=roughness;p.inputs['Metallic'].default_value=metallic
    if texture:
        t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(ROOT,texture),check_existing=True)
        m.node_tree.links.new(t.outputs['Color'],p.inputs['Base Color'])
    return m
stone=material('Weathered limestone',(.42,.36,.27),.94,texture='public/dinosaurs/textures/marble_rock_01_diff_4k.jpg')
wood=material('Dark oiled oak',(.14,.075,.035),.72,texture='public/textures/wood/Wood049_1K-JPG_Color.jpg')
gold=material('Antique brass',(.42,.25,.07),.4,.7)
cloth=material('Burgundy woven banners',(.14,.012,.025),.97)
def cube(name,loc,scale,mat,bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Worn softened edges','BEVEL');mod.width=bevel;mod.segments=2
    o.data.materials.append(mat);return o
def cylinder(name,loc,radius,depth,mat,vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc)
    o=bpy.context.object;o.name=name;o.data.materials.append(mat)
    bevel=o.modifiers.new('Edge wear','BEVEL');bevel.width=.025;bevel.segments=2
    return o
def arch(cx,y,z,radius):
    for i in range(28):
        a=(i+.5)*math.pi/28
        o=cube('Arch voussoir', (cx+math.cos(a)*radius,y,z+math.sin(a)*radius),(.28,.55,.25),stone,.02)
        o.rotation_euler.y=math.pi/2-a

# A true opening, with layered masonry instead of a flat backdrop.
for side in [-1,1]:
    for row in range(15):
        for col in range(6):
            cube('Ashlar wall', (side*(2.85+col*.8),4.3,row*.5-.7),(.78,.6,.48),stone,.025)
    for x in [side*2.4,side*5.4]:
        cylinder('Gothic column',(x,3.9,2.15),.22,5.8,stone)
        for z in [-.65,4.6,4.85]:cylinder('Column collar',(x,3.9,z),.34,.16,stone)
arch(0,3.9,4.6,2.4)
for x in [-.78,.78]:cube('Window mullion',(x,4.25,2.8),(.09,.16,5.8),stone)
for z in [.45,2.45,4.5]:cube('Window transom',(0,4.25,z),(4.55,.14,.075),stone)
cube('Window sill',(0,3.95,-.1),(5,.85,.2),stone)
cube('Hall floor',(0,1,-1.8),(18,18,.2),stone)
for x in [-4.7,4.7]:
    # Folded cloth surface with a pointed lower edge and brass embroidered border.
    verts=[];faces=[]
    for j in range(19):
        for i in range(13):
            u=i/12;v=j/18
            verts.append((x+(u-.5)*1.55,3.45+.08*math.cos(u*math.pi*8),5.8-v*4.6-.45*(1-abs(u*2-1))*v**8))
    for j in range(18):
        for i in range(12):a=j*13+i;faces.append((a,a+1,a+14,a+13))
    mesh=bpy.data.meshes.new('Banner cloth');mesh.from_pydata(verts,[],faces);o=bpy.data.objects.new('House banner',mesh);bpy.context.collection.objects.link(o);mesh.materials.append(cloth)
    cube('Banner rod',(x,3.4,5.9),(1.85,.08,.08),gold)
    for dx in [-.67,.67]:cube('Gold braid',(x+dx,3.31,3.55),(.025,.025,4.35),gold,.005)
    curve=bpy.data.curves.new('House monogram','FONT');curve.body='H';curve.align_x='CENTER';curve.size=.8;curve.extrude=.004
    obj=bpy.data.objects.new('Embroidered monogram',curve);bpy.context.collection.objects.link(obj);obj.location=(x,3.29,3.5);obj.rotation_euler.x=math.pi/2;obj.data.materials.append(gold)

items=[('medieval-table.glb',8.5,0,0,0,True),('occult-books.glb',1.45,-2.65,-.4,0,False),('books-magnifier.glb',1.45,2.55,-.25,0,False),('sorting-hat.glb',1.4,2.95,1.15,0,False),('candle.glb',.95,-3.3,-1.0,0,False),('felix-felicis.glb',.65,1.8,-.85,0,False),('chocolate-frog.glb',.8,-1.95,-.85,0,False)]
for filename,size,x,y,z,table in items:
    before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=os.path.join(OUT,filename))
    objects=[o for o in bpy.data.objects if o not in before];meshes=[o for o in objects if o.type=='MESH']
    if filename=='sorting-hat.glb':
        # The sculpt is split into triangle chunks. Weld before simplifying,
        # otherwise independent triangles disappear and produce a stippled surface.
        bpy.ops.object.select_all(action='DESELECT')
        for obj in meshes:obj.select_set(True)
        bpy.context.view_layer.objects.active=meshes[0];bpy.ops.object.join()
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.00001);bpy.ops.object.mode_set(mode='OBJECT')
        objects=[o for o in bpy.data.objects if o not in before];meshes=[o for o in objects if o.type=='MESH']
    total=sum(len(o.data.polygons) for o in meshes)
    for obj in meshes:
        count=len(obj.data.polygons)
        if count>500 and total>65000:
            bpy.context.view_layer.objects.active=obj
            mod=obj.modifiers.new('Web mesh budget','DECIMATE');mod.ratio=65000/total
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.update()
    pts=[o.matrix_world@Vector(c) for o in meshes for c in o.bound_box]
    lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
    factor=size/max(hi-lo);origin=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,hi.z if table else lo.z))
    group=bpy.data.objects.new(filename,None);bpy.context.collection.objects.link(group)
    for obj in objects:
        if obj.parent not in objects:
            matrix=obj.matrix_world.copy();obj.parent=group;obj.matrix_world=matrix
    group.scale=(factor,)*3;group.location=Vector((x,y,z))-origin*factor
    if table:
        # Rotate about the normalized center, not the original model origin.
        pivot=bpy.data.objects.new('Table orientation',None);bpy.context.collection.objects.link(pivot)
        group.parent=pivot;pivot.rotation_euler.z=math.pi/2
    print('PLACED',filename,'factor',factor,flush=True)

# Round presentation plinth directly beneath the interactive HTML/WebGL book.
cylinder('Book presentation plinth',(0,-.4,.075),1.45,.15,wood,64)
for img in bpy.data.images:
    if img.size[0]>1024 or img.size[1]>1024:
        ratio=1024/max(img.size);img.scale(max(1,round(img.size[0]*ratio)),max(1,round(img.size[1]*ratio)))
    if img.source=='FILE':
        try:img.pack()
        except RuntimeError:pass
EDITABLE=os.path.join(ROOT,'artifacts/wizard-hall');os.makedirs(EDITABLE,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(EDITABLE,'wizard-hall.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'wizard-hall.glb'),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=82,export_apply=True)
print('WIZARD_HALL_COMPLETE',flush=True)

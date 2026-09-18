"""Hardbound book with a subdivided flexible leaf; page contour and UVs stay unchanged.
Run with Blender --background --factory-startup --python this-file.
Design axes: X horizontal, Y up the page, Z towards the reader.
"""
import bpy, math, random
import numpy as np
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
model = bpy.data.collections.new('01 — Bound book')
studio = bpy.data.collections.new('02 — Studio · not exported')
bpy.context.scene.collection.children.link(model)
bpy.context.scene.collection.children.link(studio)
rng = random.Random(42)

def cv(p): return (p[0], -p[2], p[1])

def material(name, color, rough=.6, metal=0, alpha=1, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Alpha'].default_value = alpha
    p.inputs['Coat Weight'].default_value = coat
    return m

def image(name, values, noncolor=False):
    h, w, _ = values.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=True)
    if noncolor: img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(values.astype(np.float32).ravel())
    img.pack()
    return img

# Actual portable texture maps, embedded in the GLB. Procedural Blender nodes
# alone would disappear when the object is loaded in Three.js.
cloth = material('Graphite · woven bookcloth', (.045, .060, .068), .82)
n = 512
yy, xx = np.mgrid[0:n, 0:n]
noise = np.random.default_rng(12).normal(0, .035, (n,n))
weave = .5 + .23*np.sin(xx*math.tau/8)*np.cos(yy*math.tau/8) + noise
rgba = np.ones((n,n,4))
for c, base in enumerate([.19, .225, .245]): rgba[:,:,c] = base*(.83 + .28*weave)
cloth_color = image('Bookcloth · albedo', rgba)
dy, dx = np.gradient(weave)
normal = np.stack((-dx*.8, -dy*.8, np.ones_like(dx)), axis=-1)
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
rgba = np.concatenate((normal*.5+.5, np.ones((n,n,1))), axis=-1)
cloth_normal = image('Bookcloth · thread normal', rgba, True)
nodes, links = cloth.node_tree.nodes, cloth.node_tree.links
bs = nodes.get('Principled BSDF')
color_node = nodes.new('ShaderNodeTexImage'); color_node.image = cloth_color
normal_node = nodes.new('ShaderNodeTexImage'); normal_node.image = cloth_normal
normal_map = nodes.new('ShaderNodeNormalMap'); normal_map.inputs['Strength'].default_value = .4
links.new(color_node.outputs['Color'], bs.inputs['Base Color'])
links.new(normal_node.outputs['Color'], normal_map.inputs['Color'])
links.new(normal_map.outputs['Normal'], bs.inputs['Normal'])

board = material('Compressed cover board', (.10,.095,.08), .91)
paper = [material('Ivory paper · '+str(i), (.66+i*.012,.605+i*.011,.49+i*.011), .94) for i in range(5)]
endpaper = material('Warm cotton endpaper', (.54,.485,.385), .92)
binding = material('Linen binding in the hollow spine', (.095,.085,.067), .9)
thread = material('Headband · flax thread', (.58,.50,.35), .84)
ribbon_mat = material('Bookmark · champagne satin', (.41,.255,.105), .35, .15)
ink = material('Page content — replaced by Astro slots', (.035,.08,.11), .17, coat=.4)
glass_edge = material('Polished glass edge', (.64,.79,.85), .12,.15,.20,.4)

def empty(name, parent=None):
    o = bpy.data.objects.new(name, None); model.objects.link(o); o.parent = parent
    return o

root = empty('GlassBook')
root['hinge'] = 'center'; root['pageTurnDegrees'] = -180; root['uvOrigin'] = 'gltf-top-left'
root['binding'] = 'Cloth-covered hardback, sewn sections and satin bookmark'
leaf = empty('TurnLeaf', root); leaf.location = cv((0,0,.0008))

def mesh(name, vertices, faces, mat, parent=root, uv=None, smooth=False):
    me = bpy.data.meshes.new(name+'Mesh')
    me.from_pydata([cv(v) for v in vertices], [], faces); me.update()
    o = bpy.data.objects.new(name, me); model.objects.link(o); o.parent = parent
    me.materials.append(mat)
    layer = me.uv_layers.new(name='PageUV' if uv else 'MaterialUV')
    for loop in me.loops:
        x,y,z = vertices[loop.vertex_index]
        layer.data[loop.index].uv = uv[loop.vertex_index] if uv else (x*2, (y+z)*2)
    for p in me.polygons: p.use_smooth = smooth and len(p.vertices)==4
    return o

def outline(right=True):
    # Exact original glass-page contour: no changes to the optical surface.
    points=[]; r=.012; h=.3125
    points.append((0,-h))
    for cx,cy,start in [(.5-r,-h+r,-90),(.5-r,h-r,0)]:
        for i in range(25):
            a=math.radians(start+90*i/24);points.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    points.append((0,h))
    if not right: points=[(-x,y) for x,y in reversed(points)]
    return points

def page(name, points, z, parent, back=False):
    order=list(range(len(points))); order=order[::-1] if back else order
    uv=[(.5-x if back else x+.5,y/.625+.5) for x,y in points]
    return mesh(name,[(x,y,z) for x,y in points],[order],ink,parent,uv)

page('LeftPage',outline(False),-.002,root)
page('RightPage',outline(True),-.002,root)
# Dense, matching front/back topology lets the web component bend the actual
# surface. Extra rows sample the rounded corners instead of cutting them off.
columns=48
h=.3125; corner=.012
rows=sorted(set([float(y) for y in np.linspace(-h,h,33)] +
    [sign*(h-corner+corner*math.sin(a)) for sign in [-1,1] for a in np.linspace(0,math.pi/2,13)]))
grid=[]
for y in rows:
    dy=max(0,abs(y)-(h-corner))
    width=.5-corner+math.sqrt(max(0,corner*corner-dy*dy))
    grid.extend((width*i/columns,y) for i in range(columns+1))
stride=columns+1
quads=[(j*stride+i,j*stride+i+1,(j+1)*stride+i+1,(j+1)*stride+i)
       for j in range(len(rows)-1) for i in range(columns)]
front=mesh('LeafFront',[(x,y,.0004) for x,y in grid],quads,ink,leaf,
           [(x+.5,y/.625+.5) for x,y in grid])
back=mesh('LeafBack',[(x,y,-.0004) for x,y in grid],[tuple(reversed(q)) for q in quads],ink,leaf,
          [(.5-x,y/.625+.5) for x,y in grid])
boundary=(list(range(stride)) + [j*stride+columns for j in range(1,len(rows))] +
          [(len(rows)-1)*stride+i for i in range(columns-1,-1,-1)] +
          [j*stride for j in range(len(rows)-2,0,-1)])
points=[grid[i] for i in boundary];n=len(points)
rim=mesh('GlassThickness',[(x,y,z) for z in [-.0004,.0004] for x,y in points],
     [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],glass_edge,leaf)

def contour(x0,x1,y0,y1,r=.01):
    result=[]
    for cx,cy,start in [(x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)]:
        for i in range(9):
            a=math.radians(start+90*i/8)
            result.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return result

def solid(name, bounds, bottom, top, mat, radius=.01, bevel=0):
    x0,x1,y0,y1=bounds
    loops=[]
    if bevel:
        loops=[(contour(x0+bevel,x1-bevel,y0+bevel,y1-bevel,max(.001,radius-bevel)),bottom),
               (contour(*bounds,radius),bottom+bevel),(contour(*bounds,radius),top-bevel),
               (contour(x0+bevel,x1-bevel,y0+bevel,y1-bevel,max(.001,radius-bevel)),top)]
    else: loops=[(contour(*bounds,radius),bottom),(contour(*bounds,radius),top)]
    count=len(loops[0][0]); verts=[(x,y,z) for points,z in loops for x,y in points]
    faces=[tuple(reversed(range(count)))]
    for k in range(len(loops)-1):
        faces.extend((k*count+j,k*count+(j+1)%count,(k+1)*count+(j+1)%count,(k+1)*count+j) for j in range(count))
    faces.append(tuple((len(loops)-1)*count+j for j in range(count)))
    return mesh(name,verts,faces,mat,smooth=True)

for side, sign in [('Left',-1),('Right',1)]:
    def bounds(outer, height, inner=.008):
        return (inner,outer,-height,height) if sign>0 else (-outer,-inner,-height,height)
    # Rounded, wrapped cover with a fine exposed board line, plus pasted endpaper.
    solid(side+'ClothCover',bounds(.513,.322),-.056,-.044,cloth,.013,.002)
    solid(side+'BoardEdge',bounds(.511,.320),-.0508,-.0488,board,.012)
    solid(side+'PastedEndpaper',bounds(.501,.313,.012),-.0438,-.0424,endpaper,.012)
    # Individual thin solids create real page edges. Slight stagger is deterministic.
    # Keep the paper almost flush with the content: edge depth, not a white frame.
    for i in range(38):
        t=i/37; z=-.041+i*.001
        outer=.5035-.0025*t+rng.uniform(-.00015,.00015)
        height=.3148-.0018*t+rng.uniform(-.0001,.0001)
        solid(side+f'PaperLeaf{i:02d}',bounds(outer,height,.0015),z,z+.00084,paper[i%5],.012)

# Flexible cloth spine, lower than the display: no segmented hardware at the center.
profile=[(-.023,-.044),(-.018,-.051),(-.012,-.058),(0,-.061),(.012,-.058),(.018,-.051),(.023,-.044)]
mesh('RoundedClothSpine',[(x,y,z) for y in [-.322,.322] for x,z in profile],
     [(i,i+1,len(profile)+i+1,len(profile)+i) for i in range(len(profile)-1)],cloth,smooth=True)
solid('FlexibleLinenBinding',(-.016,.016,-.3125,.3125),-.043,-.012,binding,.007,.003)

# Woven headbands appear only at the top and bottom of the text block.
def tube(name, points, radius, mat):
    curve=bpy.data.curves.new(name+'Curve','CURVE');curve.dimensions='3D'
    curve.bevel_depth=radius;curve.bevel_resolution=2;curve.resolution_u=2
    spline=curve.splines.new('POLY');spline.points.add(len(points)-1)
    for p,v in zip(spline.points,points):p.co=(*cv(v),1)
    o=bpy.data.objects.new(name,curve);model.objects.link(o);o.parent=root;curve.materials.append(mat)
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.convert(target='MESH');o.select_set(False)
    return o

for end in [-1,1]:
    tube('HeadbandCore'+str(end),[(-.016,end*.3115,-.022),(.016,end*.3115,-.022)],.003,binding)
    for i in range(14):
        x=-.015+i*.00225
        points=[(x+.00035*math.sin(a),end*.3115+.0031*math.cos(a),-.022+.0031*math.sin(a)) for a in np.linspace(0,math.tau,13)]
        tube('HeadbandThread'+str(end)+'_'+str(i),points,.00055,thread)

# A narrow draped ribbon emerges from the binding; geometry, not a painted stripe.
verts=[]
for i in range(33):
    t=i/32; y=-.292-.103*t; x=.018*math.sin(t*2)
    z=-.037-.017*math.sin(t*math.pi/2)+.002*math.sin(t*math.tau)
    verts.extend([(x-.006,y,z),(x+.006,y,z+.001*math.sin(t*math.pi))])
faces=[(2*i,2*i+2,2*i+3,2*i+1) for i in range(32)]
ribbon=mesh('SatinBookmark',verts,faces,ribbon_mat,smooth=True)
mod=ribbon.modifiers.new('Woven ribbon thickness','SOLIDIFY');mod.thickness=.00045

# Merge static pieces sharing a material. Preserve the four named shader surfaces
# and the articulated leaf; reduce the book's draw calls before exporting.
keep={'LeafFront','LeafBack','LeftPage','RightPage','GlassThickness'}
for mat in [cloth,board,endpaper,*paper,binding,thread,ribbon_mat]:
    objects=[o for o in model.objects if o.type=='MESH' and o.name not in keep and o.parent==root and o.data.materials and o.data.materials[0]==mat]
    if len(objects)<2: continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join();objects[0].name=mat.name+' · geometry'

bpy.ops.object.select_all(action='DESELECT')
for o in model.objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
out=ROOT/'public/models/glass-book-bound.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_apply=True,
                          export_yup=True,export_animations=False,export_extras=True,export_cameras=False,export_lights=False)

# Editable product studio. The still shows geometry/materials only: the web shader
# is deliberately not approximated in Blender or substituted into the component.
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.15,.18,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.4
scene.view_settings.view_transform='AgX'

def area(name, position, power, size, color):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color
    o=bpy.data.objects.new(name,data);studio.objects.link(o);o.location=cv(position)
    o.rotation_euler=(Vector(cv((0,0,0)))-o.location).to_track_quat('-Z','Y').to_euler()

area('Softbox',(-.8,1.2,1.5),85,1.4,(1,.94,.84))
area('Cool fill',(1,.1,1),42,1.1,(.79,.87,1))
area('Edge light',(.3,-1,.4),30,.8,(1,.81,.6))
camera_data=bpy.data.cameras.new('Binding detail camera')
camera=bpy.data.objects.new('Binding detail camera',camera_data);studio.objects.link(camera);scene.camera=camera
camera.location=cv((.72,-.95,1.75))
camera.rotation_euler=(Vector(cv((0,-.015,0)))-camera.location).to_track_quat('-Z','Y').to_euler()
camera_data.type='ORTHO';camera_data.ortho_scale=1.48
for f,angle in [(1,0),(90,-180)]:
    leaf.rotation_euler.z=math.radians(angle);leaf.keyframe_insert(data_path='rotation_euler',frame=f)
# Editable deformation preview in Blender, sampled from the same strip-arc
# function as flexible-leaf.ts. The GLB above exports only the undeformed mesh;
# the component calculates the continuous curve locally for each animation frame.
for part in [front,back,rim]:
    part.shape_key_add(name='Rest')
    for frame in range(2,90,4):
        scene.frame_set(frame)
        progress=-leaf.rotation_euler.z/math.pi
        energy=max(0,math.sin(math.pi*progress))**1.2
        key=part.shape_key_add(name=f'Paper curl · {frame:02d}')
        for v,point in zip(part.data.vertices,key.data):
            x,negative_z,y=v.co;thickness=-negative_z
            bend=.9*energy*(.82+.36*max(0,min(1,y/.625+.5)))
            if bend<1e-7:continue
            a=bend*x/.5;sine=math.sin(a);cosine=math.cos(a);radius=.5/bend
            point.co=cv((radius*sine+thickness*sine,y,-radius*(1-cosine)+thickness*cosine))
        for at,value in [(max(1,frame-4),0),(frame,1),(min(90,frame+4),0)]:
            key.value=value;key.keyframe_insert(data_path='value',frame=at)
scene.frame_start=1;scene.frame_end=90;scene.frame_set(27)
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            a.spaces.active.region_3d.view_distance=1.6
            a.spaces.active.region_3d.view_location=(0,0,0)
bpy.context.preferences.filepaths.save_version=0
scene.render.filepath=str(ROOT/'renders/glass-book-bound.png')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models/glass-book-bound.blend'))
bpy.ops.render.render(write_still=True)
print('Saved bound-book GLB, editable Blender source, and model-only product still.')

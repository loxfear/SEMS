"""Build low-poly headwear for the clothed life-sim character.

Run with Blender 5.3 from the repository root:
    blender --background --python tools/blender/make_headwear.py
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(ROOT, "src", "character_clothed.fbx")
OUT_FBX = os.path.join(ROOT, "src", "headwear.fbx")
OUT_BLEND = os.path.join(ROOT, "src", "headwear.blend")
PREVIEW = os.path.join(ROOT, "ref", "headwear_preview.png")

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.fbx(filepath=SOURCE)
originals = list(bpy.context.scene.objects)
source_hair = bpy.data.objects['Hair']


def material(name, color, roughness=0.82, metallic=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    rgb = tuple(int(color[i:i+2], 16)/255 for i in (0, 2, 4))
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    return m


HAIR = material('Hair', '5a3a22')
RED = material('col_d64545', 'd64545')
BROWN = material('col_8a5a2b', '8a5a2b')
PINK = material('col_ff5da2', 'ff5da2')
YELLOW = material('col_ffd23f', 'ffd23f')
SILVER = material('col_c9ced6', 'c9ced6', .46, .38)
GOLD = material('col_f2c230', 'f2c230', .48, .42)


class Mesh:
    def __init__(self):
        self.v = []
        self.f = []
        self.mi = []

    def vert(self, p):
        self.v.append(tuple(p))
        return len(self.v)-1

    def face(self, indices, mat=0):
        self.f.append(tuple(indices))
        self.mi.append(mat)

    def rings(self, layers, n=16, mat=0, phase=0, cap=True):
        """Layers: (cx, cy, z, rx, ry, z-wave or callable)."""
        rr = []
        for layer in layers:
            cx,cy,z,rx,ry = layer[:5]
            wave = layer[5] if len(layer)>5 else 0
            row=[]
            for i in range(n):
                a=2*math.pi*i/n+phase
                zz = z + (wave(a,i) if callable(wave) else wave*math.sin(3*a+.4))
                row.append(self.vert((cx+rx*math.sin(a),cy+ry*math.cos(a),zz)))
            rr.append(row)
        for lower,upper in zip(rr,rr[1:]):
            for i in range(n):
                j=(i+1)%n
                self.face((lower[i],lower[j],upper[j],upper[i]),mat)
        if cap:
            top = self.vert((layers[-1][0],layers[-1][1],layers[-1][2]+.003))
            for i in range(n):self.face((rr[-1][i],rr[-1][(i+1)%n],top),mat)
        return rr

    def ribbon(self, layers, n=7, mat=0):
        """Vertical tapered clump with broad angular cross-section."""
        return self.rings(layers,n,mat,cap=True)

    def add_hair(self, tidy=False, curls=False):
        source = source_hair
        for v in source.data.vertices:
            p=source.matrix_world@v.co
            x,y,z=p
            if tidy and z<2.24:
                # Pull the hand-made nape/side tufts up into the scalp for tied styles.
                z += .78*(2.24-z)
                if y<.03: y += .012
            if curls and z>2.31:
                z += .018*math.sin(x*37+y*26)
            self.vert((x,y,z))
        for poly in source.data.polygons:self.face(poly.vertices)


def finish(name, mesh, mats):
    data=bpy.data.meshes.new(name)
    data.from_pydata(mesh.v, [], mesh.f)
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    for m in mats:data.materials.append(m)
    for p,mi in zip(data.polygons,mesh.mi):
        p.material_index=mi
        p.use_smooth=False
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(data);bm.free();data.update()
    return obj


new=[]
seat_rings={}

# Trucker cap: soft six-sided crown, chunky rolled band, and a downward curved bill.
m=Mesh()
m.rings([(0,.005,2.371,.240,.260), (0,.003,2.407,.244,.261),
         (0,-.015,2.493,.226,.235), (0,-.034,2.55,.163,.167),
         (0,-.047,2.566,.076,.084)],16)
# Thick front band follows the forehead, stops before the ears.
for z,rad in [(2.373,.252),(2.411,.252),(2.419,.248)]:
    ids=[]
    for i in range(9):
        a=-math.pi*.43+i*(math.pi*.86/8)
        ids.append(m.vert((rad*math.sin(a),.005+rad*math.cos(a),z-.015*abs(math.sin(a)))))
    if 'bandprev' in locals():
        for i in range(8):m.face((bandprev[i],bandprev[i+1],ids[i+1],ids[i]))
    bandprev=ids
del bandprev
# Bill: broad front crescent with a rounded polygonal edge.
for radius,z in [(.252,2.39),(.329,2.358),(.389,2.344)]:
    row=[]
    for i in range(11):
        a=-1.05+i*2.1/10
        row.append(m.vert((radius*math.sin(a),.005+radius*math.cos(a),z+.025*abs(math.sin(a)))))
    if 'billprev' in locals():
        for i in range(10):m.face((billprev[i],billprev[i+1],row[i+1],row[i]))
    billprev=row
del billprev
new.append(finish('Hat_Cap',m,[RED]))
seat_rings['Hat_Cap']=list(range(16))

# Cowboy: lower pinched crown with a separate, broad, gently upturned brim.
m=Mesh()
m.rings([(0,-.01,2.393,.220,.211), (0,-.011,2.447,.214,.207),
         (0,-.013,2.593,.188,.181), (0,-.018,2.651,.164,.155),
         (0,-.019,2.659,.093,.090)],16)
brim=[]
for rx,ry,z in [(.218,.210,2.397),(.274,.289,2.389),(.399,.384,2.414),(.410,.390,2.423)]:
    rr=[]
    for i in range(20):
        a=2*math.pi*i/20
        zz=z+.038*abs(math.sin(a))-.018*math.cos(a)
        rr.append(m.vert((rx*math.sin(a),-.012+ry*math.cos(a),zz)))
    brim.append(rr)
for aa,bb in zip(brim,brim[1:]):
    for i in range(20):m.face((aa[i],aa[(i+1)%20],bb[(i+1)%20],bb[i]))
new.append(finish('Hat_Cowboy',m,[BROWN]))
seat_rings['Hat_Cowboy']=list(range(16))

# Party hat: intentionally tilted cone, with a chunky low-poly pompom.
m=Mesh()
m.rings([(-.016,-.025,2.440,.158,.150), (-.020,-.028,2.451,.161,.153), (-.025,-.03,2.465,.161,.152),
         (-.053,-.043,2.605,.103,.101), (-.094,-.060,2.767,.034,.034),
         (-.104,-.064,2.795,.009,.009)],14)
m.rings([(-.104,-.064,2.785,.028,.028),(-.104,-.064,2.816,.045,.045),
         (-.104,-.064,2.849,.027,.027)],8,mat=1)
new.append(finish('Hat_Party',m,[PINK,YELLOW]))
seat_rings['Hat_Party']=list(range(14))

# Foil cap: irregular faceted crumples, at the same scalp width as Beanie.
m=Mesh()
foil_layers=[]
for k,(z,rx,ry) in enumerate([(2.340,.237,.242),(2.388,.245,.242),
                               (2.463,.229,.226),(2.545,.203,.196),
                               (2.608,.151,.148),(2.623,.073,.080)]):
    foil_layers.append((.007*math.sin(k*1.7),.002,z,rx,ry,
                        lambda a,i,k=k:(-.024*max(0,-math.cos(a)) if k==0 else 0)+
                        .006*math.sin(5*a+k*1.9)+.005*math.cos(3*a-k*1.1)))
m.rings(foil_layers,18)
new.append(finish('Hat_Tinfoil',m,[SILVER]))
seat_rings['Hat_Tinfoil']=list(range(18))

# Crown: deliberately undersized and perched above the hair; five uneven points.
m=Mesh()
for z,rx,ry in [(2.445,.156,.148),(2.449,.159,.151),(2.476,.165,.155),(2.545,.169,.158)]:
    row=[]
    for i in range(20):
        a=2*math.pi*i/20
        row.append(m.vert((rx*math.sin(a),-.008+ry*math.cos(a),z)))
    if 'prev' in locals():
        for i in range(20):m.face((prev[i],prev[(i+1)%20],row[(i+1)%20],row[i]))
    prev=row
for i in range(20):
    a=2*math.pi*(i+.5)/20
    height=2.606 if i%4 in (0,3) else 2.557
    peak=m.vert((.169*math.sin(a),-.008+.158*math.cos(a),height))
    m.face((prev[i],prev[(i+1)%20],peak))
del prev
new.append(finish('Hat_Crown',m,[GOLD]))
seat_rings['Hat_Crown']=list(range(20))

# Long: retain the artist's fringe/scalp, then continue it as one soft mantle.
m=Mesh();m.add_hair()
long_rows=[]
for layer,(z,rx,ry) in enumerate([(2.30,.211,.207),(2.13,.221,.214),
                                  (1.96,.228,.220),(1.835,.213,.206)]):
    row=[]
    for i in range(13):
        a=1.53+(math.pi-.04)*i/12
        x=rx*math.sin(a)+.008*math.sin(2*a+layer)
        y=-.019+ry*math.cos(a)-.009*layer
        dz=(.032*math.sin(i*2.7)+.018*math.cos(i*4.3)) if layer==3 else .009*math.sin(i*1.7+layer)
        row.append(m.vert((x,y,z+dz)))
    long_rows.append(row)
for upper,lower in zip(long_rows,long_rows[1:]):
    for i in range(12):m.face((upper[i],upper[i+1],lower[i+1],lower[i]))
# Three broad, shallow end points are joined to the mantle rather than hanging as tubes.
for i in (2,6,10):
    a,b=long_rows[-1][i],long_rows[-1][i+1]
    p=(Vector(m.v[a])+Vector(m.v[b]))*.5
    tip=m.vert((p.x+.011*math.sin(i),p.y-.006,p.z-.055))
    m.face((a,b,tip))
new.append(finish('Hair_Long',m,[HAIR]))

# Bun: pulled-up version of the original fringe, angular soft knot at the back/top.
m=Mesh();m.add_hair(tidy=True)
m.rings([(0,-.185,2.408,.108,.073),(0,-.222,2.463,.133,.105),
         (.015,-.228,2.536,.113,.097),(.024,-.223,2.570,.065,.060)],12)
for x,y,z in [(-.085,-.285,2.505),(.093,-.290,2.487),(.023,-.318,2.524)]:
    m.ribbon([(x,y,z-.045,.044,.040),(x*1.08,y-.012,z,.046,.039),
              (x*1.1,y-.005,z+.043,.016,.018)],5)
new.append(finish('Hair_Bun',m,[HAIR]))

# Curly: original coverage with overlapping, tapered polygonal clumps.
m=Mesh();m.add_hair(curls=True)
for row,(z,count,rx,ry) in enumerate([(2.39,8,.206,.193),(2.48,5,.174,.160),(2.53,5,.111,.103)]):
    for i in range(count):
        a=2*math.pi*(i+.27*row)/count
        x=rx*math.sin(a); y=-.005+ry*math.cos(a)
        if row==0 and y>.10 and abs(x)<.14:continue  # brows and forehead
        m.ribbon([(x,y,z-.050,.050,.047),
                  (x+.014*math.sin(a),y+.008*math.cos(a),z+.010,.059,.054),
                  (x+.024*math.sin(a),y+.014*math.cos(a),z+.056,.025,.025)],5)
new.append(finish('Hair_Curly',m,[HAIR]))

# Ponytail: a high tie and one pronounced tail trailing behind the neck.
m=Mesh();m.add_hair(tidy=True)
m.rings([(0,-.189,2.347,.081,.055),(0,-.229,2.356,.074,.061),
         (0,-.260,2.329,.065,.055)],10)
m.ribbon([(0,-.265,2.342,.077,.068),(.008,-.325,2.251,.095,.082),
          (.022,-.367,2.100,.106,.091),(.037,-.389,1.934,.095,.078),
          (.060,-.408,1.786,.056,.049),(.076,-.416,1.730,.020,.023)],9)
new.append(finish('Hair_Ponytail',m,[HAIR]))

# Buzz: a closely fitting single shell with the hand-made fringe's zigzag.
m=Mesh()
def fringe(a,i):
    front=max(0,math.cos(a));back=max(0,-math.cos(a))
    side=1-abs(math.cos(a))
    return -.050*front-.120*back-.080*side+.009*math.cos(6*a)*front
m.rings([(0,-.003,2.390,.198,.188,fringe),
         (0,-.005,2.397,.204,.193),(0,-.007,2.418,.207,.196),(0,-.010,2.478,.188,.178),
         (0,-.013,2.505,.139,.129),(0,-.012,2.510,.067,.066)],18)
new.append(finish('Hair_Buzz',m,[HAIR]))

# Numerical fit report in imported world units. The seating ring is the inner
# contact ring, rather than a wide brim or projecting bill.
def world_bvh(obj):
    vertices=[obj.matrix_world@v.co for v in obj.data.vertices]
    faces=[tuple(poly.vertices) for poly in obj.data.polygons]
    return BVHTree.FromPolygons(vertices,faces)

hair_bvh=world_bvh(source_hair)
body_bvh=world_bvh(bpy.data.objects['Body'])

def point_inside(p,bvh):
    ray=Vector((.8817,.3131,.3544)).normalized()
    origin=p.copy();hits=0
    for _ in range(64):
        q,n,index,d=bvh.ray_cast(origin,ray,10)
        if q is None:break
        hits+=1
        origin=q+ray*.0001
    return bool(hits%2)

# Project each inner seating rim onto the authored Hair shell, then leave a
# one-millimetre visible clearance. Wide brims and bills remain untouched.
for name,indices in seat_rings.items():
    obj=bpy.data.objects[name]
    for i in indices:
        p=obj.matrix_world@obj.data.vertices[i].co
        q,n,face,d=hair_bvh.find_nearest(p)
        obj.data.vertices[i].co=obj.matrix_world.inverted()@(q+n.normalized()*.001)
    obj.data.update()

# Keep the hand-made scalp topology intact. Moving its hidden vertices out of
# Body creates visible breaks in the fringe and nape; report them below.
for obj in new:
    if not obj.name.startswith('Hat_'):continue
    inverse=obj.matrix_world.inverted()
    for vertex in obj.data.vertices:
        p=obj.matrix_world@vertex.co
        q,n,face,d=body_bvh.find_nearest(p)
        if q is not None and d>.0001 and point_inside(p,body_bvh):
            a=q+n.normalized()*.0025
            b=q-n.normalized()*.0025
            corrected=a if not point_inside(a,body_bvh) else b
            vertex.co=inverse@corrected
    obj.data.update()

for name,indices in seat_rings.items():
    obj=bpy.data.objects[name]
    distances=[]
    for i in indices:
        p=obj.matrix_world@obj.data.vertices[i].co
        nearest=hair_bvh.find_nearest(p)
        distances.append(nearest[3])
    print('SEAT_DISTANCE',name,'min',round(min(distances),5),
          'max',round(max(distances),5),'unit=character_world')

collision_names=['Body','Ears_1','Ears_2','Eye_L','Eye_R','Eyelid_L',
                 'Eyelid_R','Eyebrow_L','Eyebrow_R','Nose']
collision_bvhs={}
for name in collision_names:
    source=bpy.data.objects[name]
    bm=bmesh.new();bm.from_mesh(source.data)
    closed=all(e.is_manifold for e in bm.edges)
    bm.free()
    if closed:collision_bvhs[name]=world_bvh(source)
    else:print('OPEN_SURFACE',name,'inside-test-not-defined')

penetrations=0
for obj in new:
    points=[obj.matrix_world@v.co for v in obj.data.vertices]
    for name,bvh in collision_bvhs.items():
        inside=[]
        for i,p in enumerate(points):
            q,n,face,d=bvh.find_nearest(p)
            if q is not None and d>.0001 and point_inside(p,bvh):
                inside.append(i)
        if inside:
            penetrations+=len(inside)
            print('INSIDE',obj.name,name,'vertex_indices',inside)
print('INSIDE_TOTAL',penetrations)

# Keep the authored character in the .blend. Export only the ten new mesh objects.
for obj in bpy.data.objects:obj.select_set(False)
for obj in new:obj.select_set(True)
bpy.context.view_layer.objects.active=new[0]
bpy.ops.export_scene.fbx(filepath=OUT_FBX,use_selection=True,object_types={'MESH'},
                         use_mesh_modifiers=False,add_leaf_bones=False)
for obj in new:obj.select_set(False)
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

# A three-column contact sheet of head-only copies. The source objects are untouched.
preview=bpy.data.collections.new('Preview only')
bpy.context.scene.collection.children.link(preview)
skin=material('preview_skin','dba27a')
eye=material('preview_eye','c7d2ca')
brow=material('preview_brow','624735')
mouth=material('preview_mouth','6a5046')
rows=[]
for piece in new:
    rows.append(piece)
head_parts=['Body','Ears_1','Ears_2','Eye_L','Eye_R','Eyelid_L','Eyelid_R',
            'Eyebrow_L','Eyebrow_R','Iris','Iris_2','Mouth','Nose']
for row,piece in enumerate(rows):
    for col in range(3):
        pivot=bpy.data.objects.new('preview_'+piece.name+'_'+str(col),None)
        preview.objects.link(pivot)
        pivot.location=((col-1)*.81,0,(4.5-row)*1.1)
        pivot.rotation_euler[2]=math.radians((145,75,0)[col])
        names=head_parts+(['Hair'] if piece.name.startswith('Hat_') else [])+[piece.name]
        for name in names:
            orig=bpy.data.objects[name]
            copy=orig.copy();copy.data=orig.data.copy();preview.objects.link(copy)
            if name=='Body':
                bm=bmesh.new();bm.from_mesh(copy.data)
                bmesh.ops.delete(bm,geom=[v for v in bm.verts if (orig.matrix_world@v.co).z<1.88],context='VERTS')
                bm.to_mesh(copy.data);bm.free();copy.data.update()
            copy.parent=pivot
            copy.matrix_basis=orig.matrix_world.copy()
            # material overrides on preview duplicates only
            mat=(HAIR if name=='Hair' else
                 skin if name in ('Body','Ears_1','Ears_2','Nose','Eyelid_L','Eyelid_R') else
                 eye if name.startswith('Eye_') or name.startswith('Iris') else
                 brow if name.startswith('Eyebrow') else mouth if name=='Mouth' else None)
            if mat:
                copy.data.materials.clear();copy.data.materials.append(mat)
        label=bpy.data.curves.new('label','FONT');label.body=piece.name.replace('Hat_','').replace('Hair_','')
        label.size=.075;label.align_x='CENTER'
        txt=bpy.data.objects.new('label_'+piece.name,label);preview.objects.link(txt)
        txt.location=(pivot.location.x,.38,pivot.location.z+1.92)
        txt.rotation_euler=(math.radians(90),0,0)
        txt.scale.x=-1
        label.materials.append(material('preview_text','ddd4c6'))

# Hide the originals for the render, without touching saved geometry or exports.
for o in originals+new:o.hide_render=True
world=bpy.context.scene.world
world.color=(.20,.20,.20)
world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.24,.24,.24,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.8
cam_data=bpy.data.cameras.new('Preview camera')
cam=bpy.data.objects.new('Preview camera',cam_data);preview.objects.link(cam)
cam.location=(0,12,2.30)
target=Vector((0,0,2.30))
cam.rotation_euler=(target-Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
cam_data.type='ORTHO';cam_data.ortho_scale=11.6
bpy.context.scene.camera=cam
light_data=bpy.data.lights.new('Softbox','AREA')
light=bpy.data.objects.new('Softbox',light_data);preview.objects.link(light)
light.location=(-3,5,7);light_data.energy=420;light_data.shape='RECTANGLE';light_data.size=5;light_data.size_y=8
bpy.context.scene.render.engine='BLENDER_EEVEE'
bpy.context.scene.view_settings.view_transform='Standard'
bpy.context.scene.view_settings.look='Medium High Contrast'
bpy.context.scene.render.resolution_x=1280
bpy.context.scene.render.resolution_y=5500
bpy.context.scene.render.resolution_percentage=100
bpy.context.scene.render.image_settings.file_format='PNG'
bpy.context.scene.render.filepath=PREVIEW
bpy.context.scene.render.film_transparent=False
bpy.ops.render.render(write_still=True)
print('COUNTS',[(o.name,len(o.data.vertices)) for o in new])

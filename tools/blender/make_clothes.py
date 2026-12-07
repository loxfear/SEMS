"""Make low-poly clothes fitted to the artist's clothed character.

Run from the repository root with Blender 5.3 in background mode.
The saved blend includes the source character; the FBX selects only new pieces.
"""
import math
import os
from collections import defaultdict, deque

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(ROOT, 'src', 'character_clothed.fbx')
OUT_FBX = os.path.join(ROOT, 'src', 'clothes.fbx')
OUT_BLEND = os.path.join(ROOT, 'src', 'clothes.blend')
PREVIEW = os.path.join(ROOT, 'ref', 'clothes_preview.png')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.fbx(filepath=SOURCE)
originals = list(bpy.context.scene.objects)


def material(name, color, roughness=.85):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    rgb = tuple(int(color[i:i + 2], 16) / 255 for i in (0, 2, 4))
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    return mat


TOP = material('Shirt', '3f6f6a')
TOP_TRIM = material('ShirtTrim', '315852')
PANT = material('Pants', '4a4a5a')
PANT_TRIM = material('PantsTrim', '383846')
SHOE = material('Shoes', 'b5562f')
SOLE = material('Sole', '302824')
BRASS = material('col_c9a25a', 'c9a25a')


def world_bvh(obj, z_limit=None):
    verts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    faces = [tuple(p.vertices) for p in obj.data.polygons
             if z_limit is None or all(verts[i].z < z_limit for i in p.vertices)]
    return BVHTree.FromPolygons(verts, faces)


source = {n: bpy.data.objects[n] for n in ('Body', 'Shirt', 'Pants', 'Shoe_L', 'Shoes_R')}
bvhs = {n: world_bvh(o, .5 if n.startswith('Shoe') else None) for n, o in source.items()}


ARMPIT_Z = 1.55


def lower_regions(obj):
    """The authored shirt has three separate branches below the armholes."""
    coords=[obj.matrix_world@v.co for v in obj.data.vertices]
    eligible={f.index:f for f in obj.data.polygons
              if max(coords[i].z for i in f.vertices)<ARMPIT_Z}
    touching=defaultdict(list)
    for face in eligible.values():
        for i in face.vertices:
            touching[i].append(face.index)
    seen=set();regions=[]
    for start in eligible:
        if start in seen:continue
        stack=[start];seen.add(start);faces=[]
        while stack:
            f=stack.pop();faces.append(f)
            for i in eligible[f].vertices:
                for other in touching[i]:
                    if other not in seen:
                        seen.add(other);stack.append(other)
        vertices={i for f in faces for i in eligible[f].vertices}
        regions.append((faces,vertices))
    major=sorted(regions,key=lambda r:len(r[0]),reverse=True)[:3]
    assert len(major)==3, 'Expected torso and two sleeve regions below the armhole'
    major.sort(key=lambda r:sum(coords[i].x for i in r[1])/len(r[1]))
    assert max(coords[i].x for i in major[0][1])<0
    assert min(coords[i].x for i in major[2][1])>0
    return {'left':major[0],'torso':major[1],'right':major[2]}


SHIRT_REGIONS=lower_regions(source['Shirt'])
TORSO_SOURCE_VERTS=SHIRT_REGIONS['torso'][1]


def verify_armhole_topology(obj):
    """Flood from each cuff and the hip through faces; check their seam."""
    regions=lower_regions(obj)
    coords=[obj.matrix_world@v.co for v in obj.data.vertices]
    touching=defaultdict(list)
    for face in obj.data.polygons:
        for i in face.vertices:
            touching[i].append(face.index)
    labels={};queue=deque()
    for name in ('left','torso','right'):
        for face_id in regions[name][0]:
            labels[face_id]=name
            queue.append(face_id)
    while queue:
        face_id=queue.popleft()
        for i in obj.data.polygons[face_id].vertices:
            for other in touching[i]:
                if other not in labels:
                    labels[other]=labels[face_id]
                    queue.append(other)
    assert len(labels)==len(obj.data.polygons), f'{obj.name}: unclassified shell faces'
    by_label={name:set() for name in ('left','torso','right')}
    for face_id,name in labels.items():
        by_label[name].update(obj.data.polygons[face_id].vertices)
    shared={side:by_label[side]&by_label['torso'] for side in ('left','right')}
    for side,vertices in shared.items():
        assert vertices, f'{obj.name}: missing {side} armhole seam'
        low=min(coords[i].z for i in vertices)
        assert low>=ARMPIT_Z-.012, f'{obj.name}: {side} sleeve joins torso at {low:.4f}'
    hem_low=min(coords[i].z for i in regions['torso'][1])
    wrist_low=min(coords[i].z for side in ('left','right') for i in regions[side][1])
    assert hem_low>wrist_low+.045, f'{obj.name}: hem is too close to the wrists'
    print('TOPOLOGY',obj.name,'left_shared_min_z',round(min(coords[i].z for i in shared['left']),4),
          'right_shared_min_z',round(min(coords[i].z for i in shared['right']),4),
          'hem_min_z',round(hem_low,4),'wrist_min_z',round(wrist_low,4))


def mesh_object(name, verts, faces, mats, face_mats=None):
    used = sorted({i for face in faces for i in face})
    remap = {old: new for new, old in enumerate(used)}
    verts = [verts[i] for i in used]
    faces = [tuple(remap[i] for i in face) for face in faces]
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    for mat in mats:
        data.materials.append(mat)
    if face_mats:
        for poly, index in zip(data.polygons, face_mats):
            poly.material_index = index
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(data)
    bm.free()
    data.update()
    return obj


def source_shell(name, source_obj, offset, mats, open_front=False, variant=''):
    """Preserve the authored loops and folds, with a small outward clearance."""
    vertices = []
    source_obj.data.calc_loop_triangles()
    for v in source_obj.data.vertices:
        p = source_obj.matrix_world @ v.co
        n = (source_obj.matrix_world.to_3x3() @ v.normal).normalized()
        # A tiny regular displacement gives each garment its own silhouette.
        wave = 0
        if variant == 'cardigan' and p.z > 1.12:
            wave = .002 * math.sin(p.z * 20 + p.x * 17)
        elif variant == 'field' and p.z > 1.25:
            wave = .003 * math.sin(p.z * 9)
        p = p + n * (offset + wave)
        if source_obj.name == 'Shirt':
            # Use authored topology, not an X cutoff: the inner sleeve runs
            # beside the torso and was previously dragged down with its hem.
            torso = v.index in TORSO_SOURCE_VERTS and p.z < 1.48
            if variant == 'cardigan' and torso:
                falloff = max(0, min(1, (1.42-p.z)/.28))
                p.z -= .010*falloff
                if abs(p.x)>.10:
                    p.x += math.copysign(.005*falloff,p.x)
            elif variant == 'overshirt' and torso:
                falloff = max(0, min(1, (1.42-p.z)/.28))
                p.z -= .003*falloff
                p.x += math.copysign(.007, p.x) if abs(p.x)>.1 else 0
            elif variant == 'field' and torso:
                falloff = max(0, min(1, (1.42-p.z)/.28))
                p.z -= .008*falloff
                p.x += math.copysign(.012, p.x) if abs(p.x)>.08 else 0
                p.y += math.copysign(.008, p.y) if abs(p.y)>.05 else 0
            elif variant == 'hoodie' and p.y < -.07 and abs(p.x) < .24 and 1.50 < p.z < 1.86:
                p.y -= .006
            if variant in ('overshirt','field') and abs(p.x)>.245 and 1.23<p.z<1.73:
                p.x += math.copysign(.006 if variant=='overshirt' else .008,p.x)
            if variant=='cardigan' and abs(p.x)>.25 and p.z<1.23:
                p.x += math.copysign(.009,p.x)
        if source_obj.name == 'Shirt' and 1.29 < p.z < 1.61 and .15 < abs(p.x) < .22 and -.12 < p.y < -.02:
            p.x += math.copysign(.018, p.x)
        vertices.append(tuple(p))
    faces = []
    face_mats = []
    for poly in source_obj.data.polygons:
        pts = [Vector(vertices[i]) for i in poly.vertices]
        c = sum(pts, Vector()) / len(pts)
        opening = .065
        if variant == 'cardigan':
            opening += .070*max(0,min(1,(c.z-1.42)/.37))
        if open_front and .91 < c.z < 1.84 and c.y > .035 and abs(c.x) < opening:
            continue
        faces.append(tuple(poly.vertices))
        # Artist's hem and sleeve ends become dark trim, without dense bands.
        if source_obj.name == 'Shirt':
            hem_limit = {'cardigan':1.18,'overshirt':.98,'field':1.18,'hoodie':1.105}.get(variant,1.105)
            trim = (c.z < hem_limit or (abs(c.x) > .27 and c.z < 1.23))
        else:
            trim = c.z < .22
        face_mats.append(1 if trim else 0)
    obj = mesh_object(name, vertices, faces, mats, face_mats)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if variant in ('cardigan','overshirt','field'):
        verify_armhole_topology(obj)
    return obj


def append_box(obj, center, size, mat_index, bevel=False):
    """A shallow eight-vertex pocket, cuff detail, or fastener."""
    x, y, z = center
    sx, sy, sz = size
    verts = [(x + dx*sx/2, y + dy*sy/2, z + dz*sz/2)
             for dz in (-1, 1) for dy in (-1, 1) for dx in (-1, 1)]
    base = len(obj.data.vertices)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    vv = [bm.verts.new(p) for p in verts]
    bm.verts.ensure_lookup_table()
    for ids in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1),
                (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        f = bm.faces.new([vv[i] for i in ids])
        f.material_index = mat_index
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def append_faces(obj, vertices, faces, mat_index, smooth=False):
    bm=bmesh.new();bm.from_mesh(obj.data)
    vv=[bm.verts.new(p) for p in vertices]
    for face in faces:
        poly=bm.faces.new([vv[i] for i in face])
        poly.material_index=mat_index
        poly.smooth=smooth
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(obj.data);bm.free();obj.data.update()


def front_y(x, z, offset=.019):
    # Ray from the front lands on the original knit surface.
    hit = bvhs['Shirt'].ray_cast(Vector((x, .7, z)), Vector((0, -1, 0)), 1.2)
    return (hit[0].y if hit[0] is not None else .105) + offset


def back_y(x,z,offset=.0):
    hit=bvhs['Shirt'].ray_cast(Vector((x,-.7,z)),Vector((0,1,0)),1.2)
    return (hit[0].y if hit[0] is not None else -.14)-offset


def panel(obj, x0, x1, z0, z1, mat_index=0, thickness=.008, lift=.032):
    """A broad pocket panel whose four corners follow the torso surface."""
    corners=((x0,z0),(x1,z0),(x1,z1),(x0,z1))
    outer=[(x,front_y(x,max(z,1.15),lift)+thickness/2,z) for x,z in corners]
    inner=[(x,y-thickness,z) for x,y,z in outer]
    faces=[(0,1,2,3),(7,6,5,4),
           (0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
    append_faces(obj,outer+inner,faces,mat_index)


def folded_collar(obj, jacket=False):
    """Collar panels sampled onto the upper chest, below the neck base."""
    for side in (-1, 1):
        if jacket:
            outline=[(.063,1.818),(.133,1.835),(.174,1.780),(.139,1.746),(.079,1.777)]
            lift=.026
        else:
            outline=[(.064,1.815),(.128,1.821),(.172,1.720),(.111,1.687),(.079,1.765)]
            lift=.018
        outer=[(side*x,front_y(side*x,z,lift),z) for x,z in outline]
        inner=[(x,y-.006,z) for x,y,z in outer]
        vertices=outer+inner
        n=len(outer)
        faces=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        append_faces(obj,vertices,faces,1)


def placket(obj, side, lower, upper, lift=.026):
    """A strip following each edge of an open shirt or jacket."""
    zs=[lower+(upper-lower)*i/7 for i in range(8)]
    verts=[]
    for z in zs:
        for x in (side*.068,side*.089):
            verts.append((x,front_y(x,max(z,1.15),lift),z))
    faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(7)]
    append_faces(obj,verts,faces,1)


new = []

cardigan = source_shell('Top_Cardigan', source['Shirt'], .017, [TOP, TOP_TRIM, BRASS], True, 'cardigan')
for z in (1.22, 1.39, 1.56, 1.72):
    x = -(.073+.052*max(0,min(1,(z-1.42)/.30)))
    append_box(cardigan, (x, front_y(x, z, .014), z), (.015, .009, .015), 2)
# Ribs lie on the extended hem itself, so they cannot hang below the panels.
cardigan_bvh=world_bvh(cardigan)
rib_verts=[];rib_faces=[]
for front in (True,False):
    for x_center in ((-.18,-.14,-.10,.10,.14,.18) if front else
                     (-.15,-.09,-.03,.03,.09,.15)):
        patch=[]
        for x,z in ((x_center-.005,1.139),(x_center+.005,1.139),
                    (x_center+.005,1.174),(x_center-.005,1.174)):
            origin=Vector((x,.7 if front else -.7,z))
            direction=Vector((0,-1 if front else 1,0))
            q,n,index,d=cardigan_bvh.ray_cast(origin,direction,1.4)
            if q is None:
                patch=[];break
            patch.append((x,q.y+(.003 if front else -.003),z))
        if patch:
            base=len(rib_verts);rib_verts.extend(patch)
            rib_faces.append(tuple(base+i for i in range(4)))
for x_center in (-.37,-.34,-.31,.31,.34,.37):
    patch=[]
    for x,z in ((x_center-.004,1.083),(x_center+.004,1.083),
                (x_center+.004,1.163),(x_center-.004,1.163)):
        q,n,index,d=cardigan_bvh.ray_cast(Vector((x,.7,z)),Vector((0,-1,0)),1.4)
        if q is None:
            patch=[];break
        patch.append((x,q.y+.003,z))
    if patch:
        base=len(rib_verts);rib_verts.extend(patch)
        rib_faces.append(tuple(base+i for i in range(4)))
if rib_faces:append_faces(cardigan,rib_verts,rib_faces,1)
new.append(cardigan)

overshirt = source_shell('Top_Overshirt', source['Shirt'], .018, [TOP, TOP_TRIM, BRASS], True,'overshirt')
folded_collar(overshirt)
for side in (-1,1):placket(overshirt,side,1.125,1.77)
for side in (-1, 1):
    x = side*.127
    panel(overshirt, x-.060, x+.060, 1.54, 1.65,lift=.029)
    panel(overshirt, x-.064, x+.064, 1.645, 1.68, 1,lift=.039)
for z in (1.28, 1.45, 1.62):
    x = -.083
    append_box(overshirt, (x, front_y(x, z, .021), z), (.012, .009, .012), 2)
new.append(overshirt)

field = source_shell('Top_FieldJacket', source['Shirt'], .025, [TOP, TOP_TRIM, BRASS], True, 'field')
folded_collar(field,jacket=True)
for side in (-1,1):placket(field,side,1.132,1.78,lift=.039)
for side in (-1, 1):
    for z0, z1, w in ((1.54, 1.67, .112), (1.17, 1.34, .120)):
        x = side*(.118 if z0 > 1.5 else .113)
        panel(field, x-w/2, x+w/2, z0, z1,thickness=.016,lift=.034)
        panel(field, x-w/2-.007, x+w/2+.007, z1-.014, z1+.035, 1,thickness=.014,lift=.045)
for z in (1.29, 1.58):
    x = -.085
    append_box(field, (x, front_y(x, z, .027), z), (.014, .01, .014), 2)
# A firm waist band wraps the sides and back but leaves the front open.
band_verts=[];band_faces=[]
for z in (1.13,1.18):
    for i in range(19):
        a=.33+(2*math.pi-.66)*i/18
        band_verts.append((.225*math.sin(a),-.01+.125*math.cos(a),z))
for i in range(18):band_faces.append((i,i+1,i+20,i+19))
append_faces(field,band_verts,band_faces,1,smooth=True)
new.append(field)

hoodie = source_shell('Top_Hoodie', source['Shirt'], .020, [TOP, TOP_TRIM],variant='hoodie')
# Weld the authored center-back seam before adding the bunched hood.
bm=bmesh.new();bm.from_mesh(hoodie.data)
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0003)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
bm.to_mesh(hoodie.data);bm.free();hoodie.data.update()
# A rounded, padded fold follows the back and shoulder contour. It has a
# closed inner surface, so it reads as a resting hood rather than a thin flap.
hood_verts=[];hood_faces=[]
hood_z=(1.665,1.710,1.760,1.810,1.842)
hood_x=(-.18,-.135,-.08,0,.08,.135,.18)
for surface in (0,1):
    for row,z in enumerate(hood_z):
        taper=1-.35*row/4
        for col,x0 in enumerate(hood_x):
            x=x0*taper
            bulge=math.sin(math.pi*row/4)*math.sin(math.pi*col/6)
            depth=(.021+.031*bulge) if surface==0 else .016
            hood_verts.append((x,back_y(x,z,depth),z+.006*bulge))
stride=7;layer=35
for row in range(4):
    for col in range(6):
        a=row*stride+col;b=a+1;c=a+stride+1;d=a+stride
        hood_faces.append((a,b,c,d))
        hood_faces.append((layer+d,layer+c,layer+b,layer+a))
for col in range(6):
    hood_faces.append((col,layer+col,layer+col+1,col+1))
    a=4*stride+col
    hood_faces.append((a,a+1,layer+a+1,layer+a))
for row in range(4):
    a=row*stride
    hood_faces.append((a,a+stride,layer+a+stride,layer+a))
    a=row*stride+6
    hood_faces.append((a,layer+a,layer+a+stride,a+stride))
append_faces(hoodie,hood_verts,hood_faces,0,smooth=True)
fold=[]
for z,extra in ((1.822,.028),(1.842,.021)):
    for x0 in hood_x:
        x=x0*.82
        fold.append((x,back_y(x,z,extra),z))
append_faces(hoodie,fold,[(i,i+1,i+8,i+7) for i in range(6)],1,smooth=True)
# The hood opening folds into a broad U across the shoulders and upper back.
rim=[]
for lift in (-.016,.016):
    for i in range(9):
        t=-1+2*i/8
        x=.145*t
        z=1.735+.075*t*t+lift
        rim.append((x,back_y(x,z,.052),z))
append_faces(hoodie,rim,[(i,i+1,i+10,i+9) for i in range(8)],1,smooth=True)
panel(hoodie, -.155, .155, 1.28, 1.425, 1, .006)
new.append(hoodie)

rolled = source_shell('Pants_Rolled', source['Pants'], .008, [PANT, PANT_TRIM])
# The lower authored trouser loop ends at .192. Mark its final 5 cm as a
# broad, thick fold using the existing contours rather than shortening it.
for poly in rolled.data.polygons:
    if poly.center.z < .247:
        poly.material_index = 1
cuff_verts=[];cuff_faces=[]
for side in (-1,1):
    rows=[]
    for z,rx,ry in ((.191,.087,.107),(.213,.092,.112),(.251,.086,.106)):
        row=[]
        for i in range(16):
            a=2*math.pi*i/16
            row.append(len(cuff_verts))
            cuff_verts.append((side*.122+rx*math.sin(a),-.067+ry*math.cos(a),z))
        rows.append(row)
    for lo,hi in zip(rows,rows[1:]):
        for i in range(16):
            j=(i+1)%16
            cuff_faces.append((lo[i],lo[j],hi[j],hi[i]))
cuffs=mesh_object('cuffs_temporary',cuff_verts,cuff_faces,[PANT,PANT_TRIM],[1]*len(cuff_faces))
bpy.ops.object.select_all(action='DESELECT')
rolled.select_set(True);cuffs.select_set(True)
bpy.context.view_layer.objects.active=rolled
bpy.ops.object.join()
rolled.name='Pants_Rolled'
new.append(rolled)


def shoe_foot_vertices(obj):
    """The FBX shoe object also contains an unrelated duplicate head island."""
    return [i for i, v in enumerate(obj.data.vertices) if (obj.matrix_world @ v.co).z < .5]


def convex_foot(shoe_name, inflate):
    """A low-poly envelope of both the authored sneaker and hidden foot skin."""
    orig = source[shoe_name]
    side = -1 if shoe_name == 'Shoe_L' else 1
    center = Vector((side*.122, -.035, .066))
    points = [orig.matrix_world @ orig.data.vertices[i].co
              for i in shoe_foot_vertices(orig)]
    # Source sneakers overlap foot skin. Include the relevant skin in the hull.
    points += [source['Body'].matrix_world @ v.co for v in source['Body'].data.vertices
               if (source['Body'].matrix_world @ v.co).z < .155
               and side*(source['Body'].matrix_world @ v.co).x > .02]
    bm = bmesh.new()
    for p in points:
        direction = (p-center).normalized()
        bm.verts.new(p+direction*inflate)
    result = bmesh.ops.convex_hull(bm, input=list(bm.verts))
    unused = [g for g in result['geom_unused'] if isinstance(g, bmesh.types.BMVert)]
    if unused:
        bmesh.ops.delete(bm, geom=unused, context='VERTS')
    bm.verts.ensure_lookup_table()
    verts = [tuple(v.co) for v in bm.verts]
    index = {v: i for i, v in enumerate(bm.verts)}
    faces = [tuple(index[v] for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, faces


def shoe_pair(name, inflate, boot=False):
    verts = []
    faces = []
    mats = []
    for shoe_name in ('Shoe_L', 'Shoes_R'):
        foot_verts, foot_faces = convex_foot(shoe_name, inflate)
        base = len(verts)
        verts.extend(foot_verts)
        for face in foot_faces:
            z = sum(foot_verts[i][2] for i in face)/len(face)
            y = sum(foot_verts[i][1] for i in face)/len(face)
            if z > .145 and y < .055:
                continue  # open ankle: the lower leg passes through here
            faces.append(tuple(base+i for i in face))
            mats.append(1 if z < (.053 if boot else .026) else 0)
        if boot:
            # Shallow shin shaft seated around the hem of the trousers.
            side = -1 if shoe_name == 'Shoe_L' else 1
            cx = side*.124
            rows = []
            for z, rx, ry in ((.158,.096,.116),(.194,.092,.108),(.255,.092,.108),(.34,.088,.105)):
                row=[]
                for j in range(12):
                    a=2*math.pi*j/12
                    row.append(len(verts))
                    verts.append((cx+rx*math.sin(a),-.064+ry*math.cos(a),z))
                rows.append(row)
            for lo, hi in zip(rows, rows[1:]):
                for j in range(12):
                    k=(j+1)%12
                    faces.append((lo[j],lo[k],hi[k],hi[j]))
                    mats.append(0)
    obj = mesh_object(name, verts, faces, [SHOE, SOLE], mats)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


boots = shoe_pair('Shoes_Boots', .013, True)
for side in (-1,1):
    # Broad tongue and one crossed lace mark read from a distance.
    append_box(boots,(side*.124,.057,.257),(.063,.008,.144),1)
    x=side*.124
    append_faces(boots,[(x-.029,.065,.258),(x+.029,.065,.277),
                        (x+.029,.065,.270),(x-.029,.065,.251)],[(0,1,2,3)],0)
new.append(boots)
loafers = shoe_pair('Shoes_Loafers', .009, False)
for side in (-1,1):
    # A thin, flat sole and raised saddle across the vamp distinguish loafers.
    shoe_bvh=world_bvh(loafers)
    saddle=[]
    for lower in (False,True):
        for y in (.105,.158):
            for dx in (-.072,0,.072):
                x=side*.124+dx
                q,n,j,d=shoe_bvh.ray_cast(Vector((x,y,.45)),Vector((0,0,-1)),.6)
                z=(q.z if q is not None else .105)+(.007 if not lower else .001)
                saddle.append((x,y,z))
    faces=[(0,1,4,3),(1,2,5,4),(9,10,7,6),(10,11,8,7),
           (0,3,9,6),(2,8,11,5),(0,6,7,1),(1,7,8,2),
           (3,4,10,9),(4,5,11,10)]
    append_faces(loafers,saddle,faces,1,smooth=True)
new.append(loafers)


def signed_clearance(p, bvh):
    q, n, index, d = bvh.find_nearest(p)
    return d, (p-q).dot(n), q, n


def fit_outside(obj, targets, minimum=.006):
    """Repair the small pinches left by offsetting open, folded source meshes."""
    for vertex in obj.data.vertices:
        original = vertex.co.copy()
        p = original.copy()
        for iteration in range(10):
            movement = Vector((0,0,0))
            violations = 0
            for name in targets:
                if name.startswith('Shoe') and p.z > .5:
                    continue
                d, signed, q, n = signed_clearance(p, bvhs[name])
                if d >= minimum and signed >= -.0003:
                    continue
                violations += 1
                # The closest face normal points to free space on the source
                # shell. A positive signed distance already gives a direction.
                direction = n if signed < 0 else (p-q).normalized()
                movement += direction * max(minimum-d+.001, .002 if signed<0 else 0)
            if not violations:
                break
            if movement.length < .00001:
                break
            p += movement
            limit = .09 if obj.name.startswith('Shoes_') else .055
            if (p-original).length > limit:
                p = original + (p-original).normalized()*limit
                break
        vertex.co = p
    obj.data.update()


for obj in new:
    if obj.name.startswith('Top_'):
        fit_outside(obj, ('Shirt','Body'))
    elif obj.name.startswith('Pants_'):
        fit_outside(obj, ('Pants','Body'))
    elif obj.name=='Shoes_Boots':
        fit_outside(obj, ('Shoe_L','Shoes_R','Pants','Body'))
    else:
        fit_outside(obj, ('Shoe_L','Shoes_R','Body'))

# Keep added pockets, buttons, and the hood close to the skin. When the
# authored sweater already stands away from the torso, retain its clearance.
for obj in (overshirt,field,hoodie):
    for vertex in obj.data.vertices:
        p=vertex.co
        d,signed,q,n=signed_clearance(p,bvhs['Body'])
        if signed<0 or d<=.062:
            continue
        candidate=q+(p-q).normalized()*.058
        shirt_d,shirt_signed,_,_=signed_clearance(candidate,bvhs['Shirt'])
        if shirt_d>=.006 and shirt_signed>=-.0003:
            vertex.co=candidate
    obj.data.update()


def clearance(obj, bvh, zmax=None):
    distances=[]
    penetration=0
    for v in obj.data.vertices:
        p=obj.matrix_world@v.co
        if zmax and p.z>zmax:
            continue
        q,n,index,d=bvh.find_nearest(p)
        if q is None:continue
        distances.append(d)
        if (p-q).dot(n)<-.0005:
            penetration+=1
    return min(distances) if distances else None, penetration


for obj in new:
    targets=(['Shirt','Body'] if obj.name.startswith('Top_') else
             ['Pants','Body'] if obj.name.startswith('Pants_') else
             ['Shoe_L','Shoes_R','Body','Pants'])
    for target in targets:
        d, inside=clearance(obj,bvhs[target],.5 if target.startswith('Shoe') else None)
        print('CLEARANCE',obj.name,target,round(d,5) if d is not None else None,'signed_inside_vertices',inside)
    print('COUNT',obj.name,len(obj.data.vertices))

# Export only the seven new pieces, and save the complete inspection scene.
bpy.ops.object.select_all(action='DESELECT')
for obj in new: obj.select_set(True)
bpy.context.view_layer.objects.active=new[0]
bpy.ops.export_scene.fbx(filepath=OUT_FBX,use_selection=True,object_types={'MESH'},
                         use_mesh_modifiers=False,add_leaf_bones=False)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

# Full-body front, three-quarter back, and side contact sheet.
preview=bpy.data.collections.new('Preview only')
bpy.context.scene.collection.children.link(preview)
skin=material('preview_skin','dba27a')
cream=material('preview_undershirt','f3e8d6')
eye=material('preview_eye','c7d2ca')
hair_mat=material('preview_hair','63472e')
mouth=material('preview_mouth','6a5046')
rows=new
head_parts=['Body','Ears_1','Ears_2','Eye_L','Eye_R','Eyelid_L',
            'Eyelid_R','Eyebrow_L','Eyebrow_R','Iris','Iris_2','Mouth','Nose','Hair']
for row,piece in enumerate(rows):
    for col in range(3):
        pivot=bpy.data.objects.new('outfit_'+piece.name+'_'+str(col),None)
        preview.objects.link(pivot)
        pivot.location=((col-1)*1.15,0,(3-row)*2.85)
        pivot.rotation_euler[2]=math.radians((0,145,90)[col])
        names=head_parts[:]
        if piece.name.startswith('Top_'):
            names += ['Shirt','Pants','Shoe_L','Shoes_R',piece.name]
        elif piece.name.startswith('Pants_'):
            names += ['Shirt','Shoe_L','Shoes_R',piece.name]
        else:
            names += ['Shirt','Pants',piece.name]
        for name in names:
            orig=bpy.data.objects[name]
            copy=orig.copy();copy.data=orig.data.copy();preview.objects.link(copy)
            copy.parent=pivot
            copy.matrix_basis=orig.matrix_world.copy()
            if name in head_parts:
                mat=(skin if name in ('Body','Ears_1','Ears_2','Nose','Eyelid_L','Eyelid_R') else
                     eye if name.startswith('Eye_') or name.startswith('Iris') else
                     hair_mat if name=='Hair' or name.startswith('Eyebrow') else mouth)
            elif name=='Shirt':
                mat=cream if piece.name.startswith('Top_') else TOP
            elif name=='Pants': mat=PANT
            elif name.startswith('Shoe'): mat=SHOE
            else: mat=None
            if mat:
                copy.data.materials.clear();copy.data.materials.append(mat)
            if name in ('Shoe_L','Shoes_R'):
                bm=bmesh.new();bm.from_mesh(copy.data)
                bmesh.ops.delete(bm,geom=[v for v in bm.verts if (orig.matrix_world@v.co).z>.5],context='VERTS')
                bm.to_mesh(copy.data);bm.free();copy.data.update()
        font=bpy.data.curves.new('row label','FONT')
        font.body=piece.name.replace('Top_','').replace('Pants_','').replace('Shoes_','')
        font.size=.11;font.align_x='CENTER'
        label=bpy.data.objects.new('label_'+piece.name,font);preview.objects.link(label)
        label.location=(pivot.location.x,.38,pivot.location.z-.12)
        label.rotation_euler=(math.radians(90),0,0)
        label.scale.x=-1
        font.materials.append(material('preview_text','eee6db'))

for obj in originals+new:obj.hide_render=True
world=bpy.context.scene.world
world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.24,.24,.24,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.8
cam_data=bpy.data.cameras.new('Preview camera')
cam=bpy.data.objects.new('Preview camera',cam_data);preview.objects.link(cam)
cam.location=(0,22,2.1)
cam.rotation_euler=(Vector((0,0,2.1))-cam.location).to_track_quat('-Z','Y').to_euler()
cam_data.type='ORTHO';cam_data.ortho_scale=22.3
bpy.context.scene.camera=cam
light_data=bpy.data.lights.new('Softbox','AREA')
light=bpy.data.objects.new('Softbox',light_data);preview.objects.link(light)
light.location=(-4,6,18);light_data.energy=2200;light_data.shape='RECTANGLE';light_data.size=10;light_data.size_y=14
bpy.context.scene.render.engine='BLENDER_EEVEE'
bpy.context.scene.view_settings.view_transform='Standard'
bpy.context.scene.view_settings.look='Medium High Contrast'
bpy.context.scene.render.resolution_x=2100
bpy.context.scene.render.resolution_y=4800
bpy.context.scene.render.resolution_percentage=100
bpy.context.scene.render.image_settings.file_format='PNG'
bpy.context.scene.render.filepath=PREVIEW
bpy.ops.render.render(write_still=True)

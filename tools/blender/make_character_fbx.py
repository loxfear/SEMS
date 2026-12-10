# Builds the next body from the hand-made character (tools/blender/src/character_male.fbx): scales it to the game,
# rigs it with a proper skeleton (collarbones, elbows, hands, knees, feet, chest, neck), skins it, adds the
# Female / Heavy / Thin / Blink shapes, and puts clothes on as their own meshes over the bare body.
#
#   blender --background --python tools/blender/make_character_fbx.py -- [--render] [--out DIR]
#
# Output: body.glb and body.blend in assets/models (the body everyone gets), or --out assets/models/dev to try a change
# first: a local copy of the game, or ?body=dev in the address, loads that one if it's there.
#
# Clothes: the hand-made set in character_clothed.fbx (same body, with a shirt, trousers and shoes modelled over it).
# Each garment becomes its own skinned mesh: it takes its bone weights and its Female / Heavy / Thin shapes from the
# nearest bit of body, and a material named for what the game colours it (Shirt / Pants / Shoes). See GARMENTS.
# The file's hair, beanie, brows and mouth ride on the head bone as plain meshes (see HEADWEAR): the game swaps them
# in for its own drawn ones on this body.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Quaternion

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[ARGS.index('--out') + 1] if '--out' in ARGS else os.path.join(ROOT, 'assets', 'models')
SRC = os.path.join(ROOT, 'tools', 'blender', 'src', 'character_clothed.fbx')
RENDER = '--render' in ARGS
os.makedirs(OUT, exist_ok=True)
HIP = 0.6 # the game's hip joint height (js/avatar.js)
BLINK = float(os.environ.get('BLINK', '1.1')) # how far the lids turn to close (radians)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
# The file's own extra hair, facial hair, hats and tops (hand-made, 2026-12-10) get the names the rest of this script and
# the game go by: Hair_*, Face_*, Hat_*, Top_*. Where one has the same name as one of Codex's below (the bun, the cap, the
# cardigan, the hoodie), the hand-made one wins. A material on a top is the colour role the game paints it (see CLOTHES)
def role_mat(o, roles):
    o.data.materials.clear()
    for r in roles: o.data.materials.append(bpy.data.materials.get(r) or bpy.data.materials.new(r))
OWN = {'Hair_bald_top': 'Hair_Balding', 'Beard': 'Face_Beard', 'Beard_long': 'Face_BeardLong', 'mustache': 'Face_Mustache', 'cap': 'Hat_Cap',
       'Cardigan': 'Top_Cardigan', 'Hoodie': 'Top_Hoodie', 'Tanktop': 'Top_Tanktop'}
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    if o.name.startswith('hair_'): o.name = 'Hair_' + o.name[5:].replace('_long', 'Long').replace('_', '')
    elif o.name in OWN: o.name = OWN[o.name]
own = {o.name for o in bpy.data.objects}
bpy.context.view_layer.update()
if (sh := bpy.data.objects.get('Shirt')) and max(abs(c) for v in sh.data.vertices for c in (sh.matrix_world @ v.co)) > 5:
    sh.parent = None; sh.matrix_world = bpy.data.objects['Pants'].matrix_world.copy()  # (the shirt came out of this file a hundred times too big, on its side)
# the cardigan: its knit (Shirt) and the undershirt down its open front (Inner: the game's "Underneath" colour)
if (c := bpy.data.objects.get('Top_Cardigan')):
    knit = [i for i, s in enumerate(c.material_slots) if s.material and s.material.name == 'Mat_4']
    was = [p.material_index for p in c.data.polygons]
    role_mat(c, ['Shirt', 'Inner'])  # (which clears the faces' materials too)
    for p, w in zip(c.data.polygons, was): p.material_index = 0 if w in knit else 1
for n in ('Top_Hoodie', 'Top_Tanktop'):
    if (o := bpy.data.objects.get(n)): role_mat(o, ['Shirt']); [setattr(p, 'material_index', 0) for p in o.data.polygons]
if (o := bpy.data.objects.get('Hat_Cap')): role_mat(o, ['col_d64545'])
# the other hats and hair styles, modelled over the same head (make_headwear.py): Hat_* and Hair_*
EXTRA = os.path.join(ROOT, 'tools', 'blender', 'src', 'headwear.fbx')
def drop_dupes():  # (Codex's version of one the file has its own of)
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name not in own and re.sub(r'\.\d+$', '', o.name) in own]:
        print('REPLACED', o.name); bpy.data.objects.remove(o)
import re
if os.path.exists(EXTRA): bpy.ops.import_scene.fbx(filepath=EXTRA); drop_dupes()
# more clothes, modelled over the same body (make_clothes.py): Top_* (worn over the Shirt), Pants_* and Shoes_* (instead
# of the Pants and the shoes). Their materials are colour roles (Shirt, ShirtTrim, Pants, PantsTrim, Shoes, Sole, col_<hex>):
# each piece gets its own copy named '<piece>:<role>', so the game knows which piece a bit belongs to and how to colour it
import re
CLOTHES = os.path.join(ROOT, 'tools', 'blender', 'src', 'clothes.fbx')
if os.path.exists(CLOTHES):
    bpy.ops.import_scene.fbx(filepath=CLOTHES); drop_dupes()
    for o in bpy.data.objects:
        if o.type != 'MESH' or not re.match(r'(Top|Pants|Shoes)_', o.name) or o.name == 'Shoes_R': continue  # (the file's own shoe)
        for slot in o.material_slots:
            role = re.sub(r'\.\d+$', '', slot.material.name) if slot.material else 'Shirt'
            slot.material = bpy.data.materials.get(o.name + ':' + role) or bpy.data.materials.new(o.name + ':' + role)
    for m in [m for m in bpy.data.materials if m.users == 0]: bpy.data.materials.remove(m)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
# bake every transform into the meshes, and drop the empties they hung from
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in meshes:  # (one that's hidden in the file isn't selectable, so that skipped it)
    if o.matrix_world != Matrix.Identity(4): o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)

# ----- size: the crotch goes where the game's hips are; it faces -Y like the old body (it was made facing +Y) -----
body = bpy.data.objects['Body']
crotch = min(v.co.z for v in body.data.vertices if abs(v.co.x) < 0.015 and v.co.z > 0.5)
S = HIP / crotch
for o in meshes:
    for v in o.data.vertices: v.co = Vector((-v.co.x * S, -v.co.y * S, v.co.z * S))
    o.data.update()
    for p in o.data.polygons: p.use_smooth = True
# (flipping x and y together is a turn, not a mirror, so the faces still point the right way)

# ----- the clothes and the bits worn on the head come out of the list: they're added after the body is rigged -----
GARMENTS = {'Shirt': 'Shirt', 'Pants': 'Pants', 'Shoe_L': 'Shoes', 'Shoes_R': 'Shoes'}   # object: material
HEADWEAR = {'Hair': 'Hair', 'Beanie': 'Beanie', 'Eyebrow_L': 'Brow', 'Eyebrow_R': 'Brow', 'Mouth': 'Mouth'}  # object: material
garments = [o for o in meshes if o.name in GARMENTS]
outfits = [o for o in meshes if re.match(r'(Top|Pants|Shoes)_', o.name) and o.name not in GARMENTS]  # (Shoes_R is the file's own)   # (the extra clothes: see CLOTHES)
for o in meshes:  # (hair styles are hair coloured; hats keep their own colours, col_<hex>)
    if o.name.startswith(('Hair_', 'Face_')): HEADWEAR[o.name] = 'Hair'  # (beards and moustaches too)
    elif o.name.startswith('Hat_'): HEADWEAR[o.name] = None
headwear = [o for o in meshes if o.name in HEADWEAR]
meshes = [o for o in meshes if o not in headwear and o not in garments and o not in outfits]
# (each shoe came with a stray bit of mesh up by the head: keep only the parts below the hips)
for o in garments:
    bm = bmesh.new(); bm.from_mesh(o.data)
    stray, seen = [], set()
    for f in bm.faces:
        if f in seen: continue
        isl, st = [], [f]; seen.add(f)
        while st:
            x = st.pop(); isl.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in seen: seen.add(y); st.append(y)
        if o.name.startswith('Shoe') and sum(x.calc_center_median().z for x in isl) / len(isl) > HIP: stray += isl
    if stray: bmesh.ops.delete(bm, geom=stray, context='FACES')
    bm.to_mesh(o.data); bm.free()

# ----- landmarks, measured off the mesh -----
V = [v.co.copy() for v in body.data.vertices]
arm_v = [p for p in V if abs(p.x) > 0.14 and HIP < p.z < 1.0]
ARM_X = sum(abs(p.x) for p in arm_v) / len(arm_v)
SHOULDER_Y = max(p.z for p in V if abs(p.x) > 0.13) - 0.04
HAND_Y = min(p.z for p in V if abs(p.x) > 0.13)
LEG_X = sum(abs(p.x) for p in V if 0.25 < p.z < 0.45) / max(1, sum(1 for p in V if 0.25 < p.z < 0.45))
neck_rows = sorted((max(abs(p.x) for p in V if z <= p.z < z + 0.02) if any(z <= p.z < z + 0.02 for p in V) else 9, z)
                   for z in [SHOULDER_Y + 0.02 + i * 0.01 for i in range(12)])
NECK_Y = neck_rows[0][1]
TOP = max(p.z for p in V)
WRIST_J, ANKLE_J = HAND_Y + 0.09, 0.075                     # the joints themselves
ELBOW_J = SHOULDER_Y - 0.52 * (SHOULDER_Y - WRIST_J)
KNEE_J = ANKLE_J + 0.52 * (HIP - ANKLE_J)
def middle(side, z, xmin, band=0.015):
    """Middle of a limb's cross-section at height z (side -1 = left, +x is right)."""
    pts = [p for p in V if p.x * side > xmin and abs(p.z - z) < band]
    c = sum(pts, Vector()) / len(pts); return Vector((c.x, c.y, z))
J = {}
for side, s in (('L', -1), ('R', 1)):
    J['elbow' + side] = middle(s, ELBOW_J, 0.125)
    J['wrist' + side] = middle(s, WRIST_J, 0.125)
    J['knee' + side] = middle(s, KNEE_J, 0.01)
    J['ankle' + side] = middle(s, ANKLE_J, 0.01)
    toe = min((p for p in V if p.x * s > 0.01 and p.z < 0.05), key=lambda p: p.y)
    J['toe' + side] = Vector((J['ankle' + side].x, toe.y + 0.02, 0.03))
print('LANDMARKS', dict(scale=round(S, 4), arm_x=round(ARM_X, 3), shoulder=round(SHOULDER_Y, 3), elbow=round(ELBOW_J, 3), wrist=round(WRIST_J, 3),
                        hand=round(HAND_Y, 3), leg_x=round(LEG_X, 3), knee=round(KNEE_J, 3), neck=round(NECK_Y, 3), top=round(TOP, 3)))
print('JOINTS', {k: tuple(round(c, 3) for c in v) for k, v in J.items()})

# the eyelids, and the middle of each eye, for blinking (see the Blink shape)
LIDS = {o.name: [v.index for v in o.data.vertices] for o in meshes if o.name.startswith('Eyelid')}
EYE_C = {}
for o in meshes:
    if o.name.startswith('Eye_'):
        vs = [v.co for v in o.data.vertices]; EYE_C['Eyelid' + o.name[3:]] = sum(vs, Vector()) / len(vs)

# ----- materials: the game recolours these by name. The body is bare: all skin, and eyes -----
MATS = {}
for name, col in (('Skin', (0.86, 0.6, 0.45, 1)), ('Eye', (0.97, 0.96, 0.93, 1)), ('Iris', (0.08, 0.07, 0.07, 1)),
                  ('Shirt', (0.15, 0.3, 0.3, 1)), ('Pants', (0.2, 0.15, 0.13, 1)), ('Shoes', (0.15, 0.12, 0.1, 1)),
                  ('Hair', (0.35, 0.23, 0.13, 1)), ('Beanie', (0.36, 0.42, 0.38, 1)), ('Brow', (0.23, 0.16, 0.13, 1)), ('Mouth', (0.16, 0.16, 0.16, 1))):
    m = bpy.data.materials.new(name); m.diffuse_color = col; MATS[name] = m
for o in meshes:
    o.data.materials.clear()
    for n in ('Skin', 'Eye', 'Iris'): o.data.materials.append(MATS[n])
    idx = 2 if o.name.startswith('Iris') else 1 if o.name.startswith('Eye_') else 0
    for p in o.data.polygons: p.material_index = idx

# ----- skeleton -----
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm_data); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None, connect=False):
    b = arm_data.edit_bones.new(name); b.head = head; b.tail = tail
    if parent: b.parent = arm_data.edit_bones[parent]; b.use_connect = connect
CHEST = HIP + 0.22
bone('root', (0, 0, 0), (0, 0, 0.25))
bone('spine', (0, 0, HIP), (0, 0, CHEST), 'root')                  # the game bends here (torso)
bone('chest', (0, 0, CHEST), (0, 0, NECK_Y - 0.04), 'spine', True)
bone('neck', (0, 0, NECK_Y - 0.04), (0, 0, NECK_Y), 'chest', True)
bone('head', (0, 0, NECK_Y), (0, 0, TOP), 'neck', True)            # (head)
for side, s in (('L', -1), ('R', 1)):
    sh = Vector((s * (ARM_X - 0.01), J['elbow' + side].y, SHOULDER_Y))
    bone('shoulder' + side, (s * 0.03, 0, SHOULDER_Y + 0.01), sh, 'chest')
    bone('arm' + side, sh, J['elbow' + side], 'shoulder' + side, True)                 # (armL / armR)
    bone('forearm' + side, J['elbow' + side], J['wrist' + side], 'arm' + side, True)   # (foreL / foreR)
    bone('hand' + side, J['wrist' + side], (J['wrist' + side].x, J['wrist' + side].y, HAND_Y), 'forearm' + side, True)
    hip = Vector((s * LEG_X, J['knee' + side].y, HIP))
    bone('leg' + side, hip, J['knee' + side], 'root')                                  # (legL / legR)
    bone('shin' + side, J['knee' + side], J['ankle' + side], 'leg' + side, True)       # (shinL / shinR)
    bone('foot' + side, J['ankle' + side], J['toe' + side], 'shin' + side, True)
bpy.ops.object.mode_set(mode='OBJECT')

# ----- weights: Blender's automatic (heat) weights for the body; everything on the face follows the head -----
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for o in meshes:
    if o is body: continue
    g = o.vertex_groups.new(name='head'); g.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    if o.name in LIDS: o.vertex_groups.new(name='lid_' + o.name).add(LIDS[o.name], 1.0, 'REPLACE')
# join the face bits into the body: one mesh, one draw
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = 'Body'
for m in list(body.modifiers):
    if m.type == 'ARMATURE': body.modifiers.remove(m)
mod = body.modifiers.new('Rig', 'ARMATURE'); mod.object = rig
body.parent = rig

# ----- shapes: Female, Heavy, Thin (moved out from / in towards the middle of each part) -----
gidx = {g.index: g.name for g in body.vertex_groups}
def part(v):
    w = max(v.groups, key=lambda g: g.weight, default=None)
    return gidx[w.group] if w else 'spine'
def kind(b):
    if b.startswith(('arm', 'forearm', 'hand')): return 'arm'
    if b.startswith(('leg', 'shin', 'foot')): return 'leg'
    return 'head' if b in ('head',) else 'torso'
smooth = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - e0) / (e1 - e0))))
bump = lambda x, c, r: math.exp(-((x - c) / r) ** 2)
basis = [v.co.copy() for v in body.data.vertices]
parts = [part(v) for v in body.data.vertices]
def limb_axis(b):
    side = b[-1]; s = -1 if side == 'L' else 1
    if kind(b) == 'leg': return Vector((s * LEG_X, J['knee' + side].y, HIP)), J['knee' + side], J['ankle' + side]
    return Vector((s * (ARM_X - 0.01), J['elbow' + side].y, SHOULDER_Y)), J['elbow' + side], J['wrist' + side]
def around_limb(p, b, k):
    """Push p out from (k > 1) or in towards (k < 1) the middle of its limb: a two-piece line, through the elbow or knee."""
    a, m, e = limb_axis(b)
    best = None
    for s0, s1 in ((a, m), (m, e)):
        d = s1 - s0; t = max(0, min(1, (p - s0).dot(d) / d.length_squared)); c = s0 + d * t
        if best is None or (p - c).length < (p - best).length: best = c
    if b.startswith(('foot', 'hand')): k = 1 + (k - 1) * 0.4   # (hands and feet barely change)
    return best + (p - best) * k
def shape(fn):
    return [fn(i, basis[i].copy(), parts[i]) for i in range(len(basis))]
def heavy(i, p, b):
    kd = kind(b)
    if kd == 'arm': p = around_limb(p, b, 1.3); p.x += (0.03 if p.x > 0 else -0.03) * smooth(HAND_Y, SHOULDER_Y, p.z); return p
    if kd == 'leg': p = around_limb(p, b, 1.3); p.x += 0.012 * (1 if p.x > 0 else -1); return p
    if kd == 'head': return p if p.z > NECK_Y + 0.04 else Vector((p.x * 1.35, p.y * 1.35, p.z))
    k = 1.32 + 0.12 * bump(p.z, HIP + 0.2, 0.15)           # widest round the middle
    p = Vector((p.x * k, p.y * (k + 0.1), p.z))
    if p.y < 0: p.y -= 0.05 * bump(p.z, HIP + 0.17, 0.12)   # and the belly hangs out the front (front is -Y)
    return p
def thin(i, p, b):
    kd = kind(b)
    if kd == 'arm': p = around_limb(p, b, 0.8); p.x -= 0.008 * (1 if p.x > 0 else -1); return p
    if kd == 'leg': return around_limb(p, b, 0.82)
    if kd == 'head': return p
    return Vector((p.x * 0.84, p.y * 0.82, p.z))
def female(i, p, b):
    kd = kind(b)
    if kd == 'head': return p
    sh = smooth(SHOULDER_Y - 0.2, SHOULDER_Y, p.z)          # narrower shoulders
    if kd == 'arm':
        p = around_limb(p, b, 0.9); p.x -= 0.015 * sh * (1 if p.x > 0 else -1) + 0.012 * (1 if p.x > 0 else -1); return p
    if kd == 'leg':
        p = around_limb(p, b, 1.06); p.x += 0.012 * smooth(0.25, HIP, p.z) * (1 if p.x > 0 else -1); return p
    kx = 1 - 0.1 * sh - 0.1 * bump(p.z, HIP + 0.2, 0.06) + 0.14 * bump(p.z, HIP + 0.02, 0.09)  # waist in, hips out
    p = Vector((p.x * kx, p.y, p.z))
    if p.y < 0:                                             # a chest
        for cx in (-0.05, 0.05): p.y -= 0.05 * bump(p.x, cx, 0.045) * bump(p.z, SHOULDER_Y - 0.13, 0.06)
    if p.y > 0: p.y += 0.03 * bump(p.z, HIP + 0.02, 0.08)   # and a bum
    return p
body.shape_key_add(name='Basis', from_mix=False)
for name, fn in (('Female', female), ('Heavy', heavy), ('Thin', thin)):
    key = body.shape_key_add(name=name, from_mix=False)
    for i, p in enumerate(shape(fn)): key.data[i].co = p
# Blink: each eyelid swings down over its eye, round the eye's middle
key = body.shape_key_add(name='Blink', from_mix=False)  # (from_mix would copy the shapes above)
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]:
    c = EYE_C[g.name[4:]]; rot = Matrix.Rotation(BLINK, 3, 'X')
    for i, v in enumerate(body.data.vertices):
        if any(x.group == g.index for x in v.groups): key.data[i].co = c + rot @ (basis[i] - c)
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]: body.vertex_groups.remove(g)

# ----- clothes: each garment copies the bone weights of the body under it, and moves with the body's shapes: every
# vertex finds the point on the bare body under it and follows how that point moves in each shape -----
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
body.data.update()
skin = [p.index for p in body.data.polygons if p.material_index == 0]          # (the skin, not the eyes)
gidx = {g.index: g.name for g in body.vertex_groups}                 # (again: the eyelid groups are gone)
tree = BVHTree.FromPolygons(basis, [list(body.data.polygons[i].vertices) for i in skin])
keys = body.data.shape_keys.key_blocks
names = [k.name for k in keys]
# (the extra clothes only look for body below the neck: a collar or a hood lying on the shoulders would otherwise take
# its weights from the head, and float off when the head turns)
skin_low = [i for i in skin if all(basis[v].z < NECK_Y - 0.02 for v in body.data.polygons[i].vertices)]
tree_low = BVHTree.FromPolygons(basis, [list(body.data.polygons[i].vertices) for i in skin_low])
# (and a top's body never looks to the arms for its weights, only its sleeves do: a long hem hanging by the hands
# would otherwise swing with them)
ARMS = {gi for gi, n in gidx.items() if n.startswith(('shoulder', 'arm', 'forearm', 'hand'))}
def armish(i):
    return sum(x.weight for x in body.data.vertices[i].groups if x.group in ARMS) > 0.5
skin_trunk = [i for i in skin_low if not any(armish(v) for v in body.data.polygons[i].vertices)]
tree_trunk = BVHTree.FromPolygons(basis, [list(body.data.polygons[i].vertices) for i in skin_trunk])
def sleeves(g):
    """Which of a top's vertices are sleeve. Along the cloth, a sleeve is nearer a cuff (the openings at the wrists) than
    any other edge of the garment (the hem, the neck, an open front), or it's around the upper arm. (Not by distance to
    the arm: a long hem hangs right by the hands.)"""
    import heapq
    bm = bmesh.new(); bm.from_mesh(g.data); bm.verts.ensure_lookup_table()
    edge = {v.index for v in bm.verts if any(e.is_boundary for e in v.link_edges)}
    loops, seen = [], set()
    for i in edge:
        if i in seen: continue
        st, grp = [i], []; seen.add(i)
        while st:
            x = st.pop(); grp.append(x)
            for e in bm.verts[x].link_edges:
                y = e.other_vert(bm.verts[x]).index
                if e.is_boundary and y not in seen: seen.add(y); st.append(y)
        loops.append(grp)
    cuffs = set()
    for side in ('L', 'R'):
        w = J['wrist' + side]
        best = min(loops, key=lambda l: (sum((bm.verts[i].co for i in l), Vector()) / len(l) - w).length)
        if (sum((bm.verts[i].co for i in best), Vector()) / len(best) - w).length < 0.15: cuffs.update(best)
    if not cuffs: bm.free(); return set()  # (no sleeves at all: a tank top)
    def walk(src):
        d = {i: 0.0 for i in src}; q = [(0.0, i) for i in src]
        while q:
            k, x = heapq.heappop(q)
            if k > d[x]: continue
            for e in bm.verts[x].link_edges:
                y = e.other_vert(bm.verts[x]).index; n = k + e.calc_length()
                if n < d.get(y, 1e9): d[y] = n; heapq.heappush(q, (n, y))
        return d
    dc, dh = walk(cuffs), walk(edge - cuffs)
    out = set()
    for v in bm.verts:
        p = v.co
        for side, sx in (('L', -1), ('R', 1)):
            a, b = Vector((sx * (ARM_X - 0.01), J['elbow' + side].y, SHOULDER_Y)), J['elbow' + side]
            ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            if (p - (a + ab * t)).length < 0.085: out.add(v.index)
        if dc.get(v.index, 1e9) < dh.get(v.index, 1e9): out.add(v.index)
    bm.free()
    print('SLEEVES', g.name, len(out), 'of', len(g.data.vertices), 'cuff verts', len(cuffs))
    return out
def dress(g, low=False):
    tr, sk = (tree_low, skin_low) if low else (tree, skin)
    g.vertex_groups.clear()
    groups = {vg.name: g.vertex_groups.new(name=vg.name) for vg in body.vertex_groups}
    g.shape_key_add(name='Basis', from_mix=False)
    gk = [g.shape_key_add(name=n, from_mix=False) for n in names[1:]]
    g.data.update()
    arms = sleeves(g) if low and g.name.startswith('Top_') else None
    for v in g.data.vertices:
        tr, sk = (tree_trunk, skin_trunk) if arms is not None and v.index not in arms else (tree_low, skin_low) if low else (tree, skin)
        # the body straight in under it (so the inside of a sleeve follows the arm, not the side it hangs against);
        # failing that, the nearest bit of body
        hit, n, fi, _ = tr.ray_cast(v.co + v.normal * 0.002, -v.normal, 0.06)
        if hit is None or n.dot(v.normal) < 0.3: hit, _, fi, _ = tr.find_nearest(v.co)
        poly = body.data.polygons[sk[fi]]
        ids = list(poly.vertices)
        w = poly_3d_calc([basis[i] for i in ids], hit)
        acc = {}
        for i, wi in zip(ids, w):
            for x in body.data.vertices[i].groups:
                acc[x.group] = acc.get(x.group, 0) + wi * x.weight
        tot = sum(acc.values()) or 1
        for gi, wt in acc.items():
            if wt / tot > 0.01: groups[gidx[gi]].add([v.index], wt / tot, 'REPLACE')
        for k, kb in zip(gk, keys[1:]):
            d = sum(((kb.data[i].co - basis[i]) * wi for i, wi in zip(ids, w)), Vector())
            k.data[v.index].co = v.co + d

clothes, by_mat = [], {}
for o in garments: by_mat.setdefault(GARMENTS[o.name], []).append(o)
for mat, objs in by_mat.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    g = bpy.context.view_layer.objects.active
    g.name = g.data.name = {'Shirt': 'Shirt', 'Pants': 'Trousers', 'Shoes': 'Shoes'}[mat]
    dress(g)
    g.data.materials.clear(); g.data.materials.append(MATS[mat])
    for p in g.data.polygons: p.material_index = 0; p.use_smooth = True
    g.parent = rig
    m = g.modifiers.new('Rig', 'ARMATURE'); m.object = rig
    clothes.append(g)
# the extra clothes: dressed the same way, but each stays its own piece (the game shows one top, one pair of trousers
# and one pair of shoes at a time), and they don't count for which skin is hidden (they all cover at least as much)
for g in outfits:
    dress(g, low=True)
    for p in g.data.polygons: p.use_smooth = True
    g.parent = rig
    m = g.modifiers.new('Rig', 'ARMATURE'); m.object = rig
print('OUTFITS', [(g.name, len(g.data.vertices)) for g in outfits])

# ----- the skin under the clothes never shows, and pokes through when the body bends: put it under its own material
# ('Under'), which the game leaves out. (It stays in the file, for outfits that cover less.) A bit of skin is under
# the clothes when a line straight out from each of its corners meets a garment within a few cm -----
cv, cf = [], []
for g in clothes:
    for v in g.data.vertices: cv.append(v.co.copy())
    base = len(cv) - len(g.data.vertices)
    cf += [[base + i for i in p.vertices] for p in g.data.polygons]
cover = BVHTree.FromPolygons(cv, cf)
body.data.update()
hidden = set()
for v in body.data.vertices:
    hit = cover.ray_cast(v.co - v.normal * 0.002, v.normal, 0.06)[0]
    if hit is not None: hidden.add(v.index)
MATS['Under'] = bpy.data.materials.new('Under'); body.data.materials.append(MATS['Under'])
under = body.data.materials.find('Under'); n_under = 0
for p in body.data.polygons:
    if p.material_index == 0 and all(i in hidden for i in p.vertices): p.material_index = under; n_under += 1
print('UNDER', n_under, 'of', len(body.data.polygons))
# (and the bit of that only the shirt covers, the arms and shoulders, is 'UnderShirt': the game shows it under a tank top)
tank = bpy.data.objects.get('Top_Tanktop')
if tank:
    cv, cf = [], []
    for g in [c for c in clothes if c.name != 'Shirt'] + [tank]:
        base = len(cv); cv += [v.co.copy() for v in g.data.vertices]
        cf += [[base + i for i in p.vertices] for p in g.data.polygons]
    cover2 = BVHTree.FromPolygons(cv, cf)
    kept = {v.index for v in body.data.vertices if cover2.ray_cast(v.co - v.normal * 0.002, v.normal, 0.06)[0] is not None}
    MATS['UnderShirt'] = bpy.data.materials.new('UnderShirt'); body.data.materials.append(MATS['UnderShirt'])
    us = body.data.materials.find('UnderShirt'); n_us = 0
    for p in body.data.polygons:
        if p.material_index == under and not all(i in kept for i in p.vertices): p.material_index = us; n_us += 1
    print('UNDERSHIRT', n_us)

# ----- hair, beanie, brows and mouth: plain meshes hanging off the head bone, each with its middle as its origin (so the
# game can raise and tilt a brow, or flip the mouth into a smile, about its own middle) -----
for o in headwear:
    c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
    for v in o.data.vertices: v.co -= c
    if HEADWEAR[o.name]: o.data.materials.clear(); o.data.materials.append(MATS[HEADWEAR[o.name]])
    for p in o.data.polygons: p.use_smooth = o.name not in ('Eyebrow_L', 'Eyebrow_R', 'Mouth')
    mw = Matrix.Translation(c)
    o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = 'head'
    bpy.context.view_layer.update(); o.matrix_world = mw

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'body.blend'))
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'body.glb'), export_format='GLB', export_skins=True,
                          export_morph=True, export_morph_normal=True, export_animations=False, export_yup=True,
                          export_apply=False, export_materials='EXPORT')
print('VERTS', len(body.data.vertices), 'POLYS', len(body.data.polygons), 'CLOTHES', [(c.name, len(c.data.vertices)) for c in clothes])

if RENDER:
    # Preview sheet: each shape, then poses that bend the elbows and knees (does the skinning hold?)
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'; scn.display.shading.color_type = 'MATERIAL'
    scn.display.shading.show_object_outline = True
    scn.render.resolution_x, scn.render.resolution_y = 2400, 640
    scn.world = bpy.data.worlds.new('W')
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scn.collection.objects.link(cam); scn.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 5.9
    cam.location = (2.52, -6, 0.75); cam.rotation_euler = (math.pi / 2, 0, 0)
    def q(axis, a): return Quaternion(axis, a)
    POSES = {
        'walk': {'legL': q((1, 0, 0), -0.6), 'shinL': q((1, 0, 0), 0.2), 'legR': q((1, 0, 0), 0.5), 'shinR': q((1, 0, 0), 0.9),
                 'armL': q((1, 0, 0), 0.5), 'forearmL': q((1, 0, 0), -0.3), 'armR': q((1, 0, 0), -0.5), 'forearmR': q((1, 0, 0), -0.6)},
        'sit': {'legL': q((1, 0, 0), -1.5), 'legR': q((1, 0, 0), -1.5), 'shinL': q((1, 0, 0), 1.4), 'shinR': q((1, 0, 0), 1.4),
                'armL': q((1, 0, 0), -0.4), 'forearmL': q((1, 0, 0), -0.9), 'armR': q((0, 0, 1), 2.4), 'forearmR': q((1, 0, 0), -1.2)},
        'flex': {'armL': q((0, 0, 1), -1.5), 'forearmL': q((1, 0, 0), -1.8), 'armR': q((0, 0, 1), 1.5), 'forearmR': q((1, 0, 0), -1.8),
                 'head': q((0, 0, 1), 0.4), 'spine': q((1, 0, 0), 0.3)},
    }
    copies = []
    for i, (label, vals, pose) in enumerate([('Basis', {}, None), ('Female', {'Female': 1}, None), ('Heavy', {'Heavy': 1}, None), ('Thin', {'Thin': 1}, None),
                                              ('HeavyF', {'Female': 1, 'Heavy': 1}, None), ('Blink', {'Blink': 1}, None),
                                              ('walk', {}, 'walk'), ('sit', {'Heavy': 1}, 'sit'), ('flex', {'Female': 1}, 'flex')]):
        r2 = rig.copy(); r2.data = rig.data; scn.collection.objects.link(r2)
        for src in [body] + clothes:
            b2 = src.copy(); b2.data = src.data.copy(); scn.collection.objects.link(b2)
            b2.parent = r2; b2.modifiers['Rig'].object = r2
            if src is body:  # (as in the game: no skin under the clothes)
                bm = bmesh.new(); bm.from_mesh(b2.data)
                bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == under], context='FACES')
                bm.to_mesh(b2.data); bm.free()
            for k in b2.data.shape_keys.key_blocks[1:]: k.value = vals.get(k.name, 0)
        for src in headwear:
            if src.name.startswith(('Hat_', 'Hair_', 'Face_', 'Top_','Pants_', 'Shoes_')) or (src.name == 'Beanie' and label != 'sit'): continue  # (the beanie on one of them)
            h2 = src.copy(); scn.collection.objects.link(h2); h2.parent = r2
        r2.location.x = i * 0.62
        if pose:
            # the game turns bones in the character's own axes (see js/avatar.js): rest⁻¹ · R · rest, on top of the parent
            for bn, rq in POSES[pose].items():
                pb = r2.pose.bones[bn]; pb.rotation_mode = 'QUATERNION'
                rest = pb.bone.matrix_local.to_quaternion()
                pb.rotation_quaternion = rest.inverted() @ rq @ rest
        copies.append(r2)
    for o in [body, rig] + clothes + headwear: o.hide_render = True
    scn.render.filepath = os.path.join(OUT, 'preview_front.png'); bpy.ops.render.render(write_still=True)
    for r2 in copies: r2.rotation_euler.z = math.pi / 2  # (each one turned to show its side)
    scn.render.filepath = os.path.join(OUT, 'preview_side.png'); bpy.ops.render.render(write_still=True)

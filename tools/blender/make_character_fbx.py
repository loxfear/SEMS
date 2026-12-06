# Builds the next body from the hand-made character (tools/blender/src/character_male.fbx): scales it to the game,
# rigs it with a proper skeleton (collarbones, elbows, hands, knees, feet, chest, neck), skins it, adds the
# Female / Heavy / Thin / Blink shapes, and puts clothes on as their own meshes over the bare body.
#
#   blender --background --python tools/blender/make_character_fbx.py -- [--render] [--out DIR]
#
# Output: body.glb and body.blend in assets/models/dev (or --out): the game only uses it locally or with ?body=dev.
#
# Clothes: each garment is its own skinned mesh with the body's bones and shapes, named by what the game colours it
# (material Shirt / Pants / Shoes). For now they're made here by lifting the body's own surface off the skin
# (see GARMENTS); hand-made ones can replace them.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Quaternion
from mathutils.kdtree import KDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[ARGS.index('--out') + 1] if '--out' in ARGS else os.path.join(ROOT, 'assets', 'models', 'dev')
SRC = os.path.join(ROOT, 'tools', 'blender', 'src', 'character_male.fbx')
RENDER = '--render' in ARGS
os.makedirs(OUT, exist_ok=True)
HIP = 0.6 # the game's hip joint height (js/avatar.js)
BLINK = float(os.environ.get('BLINK', '1.1')) # how far the lids turn to close (radians)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
# bake every transform into the meshes, and drop the empties they hung from
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ----- size: the crotch goes where the game's hips are; it faces -Y like the old body (it was made facing +Y) -----
body = bpy.data.objects['Body']
crotch = min(v.co.z for v in body.data.vertices if abs(v.co.x) < 0.015 and v.co.z > 0.5)
S = HIP / crotch
for o in meshes:
    for v in o.data.vertices: v.co = Vector((-v.co.x * S, -v.co.y * S, v.co.z * S))
    o.data.update()
    for p in o.data.polygons: p.use_smooth = True
# (flipping x and y together is a turn, not a mirror, so the faces still point the right way)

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

# ----- clean lines where clothes start and stop, so the garments cut out of the body have straight edges -----
WAIST, ANKLE, WRIST, COLLAR = HIP + 0.075, 0.085, HAND_Y + 0.085, NECK_Y - 0.03
bm = bmesh.new(); bm.from_mesh(body.data)
for z in (WAIST - 0.035, WAIST, ANKLE, ANKLE + 0.02, WRIST, COLLAR):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
bm.to_mesh(body.data); bm.free()
# the eyelids, and the middle of each eye, for blinking (see the Blink shape)
LIDS = {o.name: [v.index for v in o.data.vertices] for o in meshes if o.name.startswith('Eyelid')}
EYE_C = {}
for o in meshes:
    if o.name.startswith('Eye_'):
        vs = [v.co for v in o.data.vertices]; EYE_C['Eyelid' + o.name[3:]] = sum(vs, Vector()) / len(vs)

# ----- materials: the game recolours these by name. The body is bare: all skin, and eyes -----
MATS = {}
for name, col in (('Skin', (0.86, 0.6, 0.45, 1)), ('Eye', (0.97, 0.96, 0.93, 1)), ('Iris', (0.08, 0.07, 0.07, 1)),
                  ('Shirt', (0.15, 0.3, 0.3, 1)), ('Pants', (0.2, 0.15, 0.13, 1)), ('Shoes', (0.15, 0.12, 0.1, 1))):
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
body.shape_key_add(name='Basis')
for name, fn in (('Female', female), ('Heavy', heavy), ('Thin', thin)):
    key = body.shape_key_add(name=name)
    for i, p in enumerate(shape(fn)): key.data[i].co = p
# Blink: each eyelid swings down over its eye, round the eye's middle
key = body.shape_key_add(name='Blink')
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]:
    c = EYE_C[g.name[4:]]; rot = Matrix.Rotation(BLINK, 3, 'X')
    for i, v in enumerate(body.data.vertices):
        if any(x.group == g.index for x in v.groups): key.data[i].co = c + rot @ (basis[i] - c)
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]: body.vertex_groups.remove(g)

# ----- clothes: a copy of the body's surface where the garment goes, lifted off the skin. Same bones, same shapes, so
# they bend and change size with the body. (Name: what it is; material: what the game colours it.) -----
def on_arm(c): return abs(c.x) > 0.125 and HIP - 0.1 < c.z < SHOULDER_Y - 0.02
GARMENTS = [ # name, material, how far off the skin, which bits of the body it covers (by face middle, at rest)
    ('Shirt', 'Shirt', 0.008, lambda c: (c.z > WRIST) if on_arm(c) else (WAIST - 0.035 < c.z < COLLAR)),
    ('Trousers', 'Pants', 0.005, lambda c: not on_arm(c) and ANKLE < c.z < WAIST),
    ('Shoes', 'Shoes', 0.006, lambda c: c.z < ANKLE + 0.02),
]
body.data.update()
normals = [v.normal.copy() for v in body.data.vertices]
eye_mats = {1, 2}
clothes = []
for name, mat, off, covers in GARMENTS:
    g = body.copy(); g.data = body.data.copy(); g.name = name; g.data.name = name
    bpy.context.collection.objects.link(g)
    g.modifiers['Rig'].object = rig; g.parent = rig
    bm = bmesh.new(); bm.from_mesh(g.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in eye_mats or not covers(f.calc_center_median())], context='FACES')
    bm.to_mesh(g.data); bm.free()
    # (bmesh keeps shape keys: lift every one of them by the same amount along the bare body's normals)
    tree = KDTree(len(basis))
    for i, p in enumerate(basis): tree.insert(p, i)
    tree.balance()
    lift = [normals[tree.find(v.co)[1]] * off for v in g.data.vertices]
    for kb in g.data.shape_keys.key_blocks:
        for i, d in enumerate(kb.data): d.co = d.co + lift[i]
    for v, l in zip(g.data.vertices, lift): v.co = v.co + l
    g.data.materials.clear(); g.data.materials.append(MATS[mat])
    for p in g.data.polygons: p.material_index = 0
    clothes.append(g)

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
            for k in b2.data.shape_keys.key_blocks[1:]: k.value = vals.get(k.name, 0)
        r2.location.x = i * 0.62
        if pose:
            # the game turns bones in the character's own axes (see js/avatar.js): rest⁻¹ · R · rest, on top of the parent
            for bn, rq in POSES[pose].items():
                pb = r2.pose.bones[bn]; pb.rotation_mode = 'QUATERNION'
                rest = pb.bone.matrix_local.to_quaternion()
                pb.rotation_quaternion = rest.inverted() @ rq @ rest
        copies.append(r2)
    for o in [body, rig] + clothes: o.hide_render = True
    scn.render.filepath = os.path.join(OUT, 'preview_front.png'); bpy.ops.render.render(write_still=True)
    for r2 in copies: r2.rotation_euler.z = math.pi / 2  # (each one turned to show its side)
    scn.render.filepath = os.path.join(OUT, 'preview_side.png'); bpy.ops.render.render(write_still=True)

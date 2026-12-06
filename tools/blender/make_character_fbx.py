# Builds the game's body from the hand-made character (tools/blender/src/character_male.fbx) instead of the stick
# figure in make_character.py: scales it to the game's joints, rigs it with the game's skeleton, splits it into the
# parts the game colours (skin, shirt, trousers, shoes, eyes) and adds the Female / Heavy / Thin shapes.
#
#   blender --background --python tools/blender/make_character_fbx.py -- [--render] [--out DIR]
#
# Output: body.glb and body.blend in assets/models/dev (or --out): the game only uses it locally or with ?body=dev.
import bpy, bmesh, math, os, sys
from mathutils import Vector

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
S = HIP / crotch * 1.0
for o in meshes:
    for v in o.data.vertices: v.co = Vector((-v.co.x * S, -v.co.y * S, v.co.z * S))
    o.data.update()
    for p in o.data.polygons: p.use_smooth = True
# (flipping x and y together is a turn, not a mirror, so the faces still point the right way)

# ----- landmarks, measured off the mesh -----
V = [v.co for v in body.data.vertices]
arm_v = [p for p in V if abs(p.x) > 0.14 and HIP < p.z < 1.0]
ARM_X = sum(abs(p.x) for p in arm_v) / len(arm_v)
SHOULDER_Y = max(p.z for p in V if abs(p.x) > 0.13) - 0.04
HAND_Y = min(p.z for p in V if abs(p.x) > 0.13)
LEG_X = sum(abs(p.x) for p in V if 0.25 < p.z < 0.45) / max(1, sum(1 for p in V if 0.25 < p.z < 0.45))
neck_rows = sorted((max(abs(p.x) for p in V if z <= p.z < z + 0.02) if any(z <= p.z < z + 0.02 for p in V) else 9, z)
                   for z in [SHOULDER_Y + 0.02 + i * 0.01 for i in range(12)])
NECK_Y = neck_rows[0][1]
TOP = max(p.z for p in V)
print('LANDMARKS', dict(scale=round(S, 4), arm_x=round(ARM_X, 3), shoulder=round(SHOULDER_Y, 3), hand=round(HAND_Y, 3), leg_x=round(LEG_X, 3), neck=round(NECK_Y, 3), top=round(TOP, 3)))

# ----- clean lines where the clothes change (waistband, shoes, cuffs, collar), so the colours don't zigzag -----
WAIST, ANKLE, WRIST = HIP + 0.075, 0.085, HAND_Y + 0.085
bm = bmesh.new(); bm.from_mesh(body.data)
for z in (WAIST, ANKLE, WRIST, NECK_Y - 0.03):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
bm.to_mesh(body.data); bm.free()
# the eyelids, and the middle of each eye, for blinking (see the Blink shape)
LIDS = {o.name: [v.index for v in o.data.vertices] for o in meshes if o.name.startswith('Eyelid')}
EYE_C = {}
for o in meshes:
    if o.name.startswith('Eye_'):
        vs = [v.co for v in o.data.vertices]; EYE_C['Eyelid' + o.name[3:]] = sum(vs, Vector()) / len(vs)

# ----- materials: the game recolours these by name -----
MATS = {}
for name, col in (('Skin', (0.86, 0.6, 0.45, 1)), ('Shirt', (0.15, 0.3, 0.3, 1)), ('Pants', (0.2, 0.15, 0.13, 1)), ('Shoes', (0.15, 0.12, 0.1, 1)),
                  ('Eye', (0.97, 0.96, 0.93, 1)), ('Iris', (0.08, 0.07, 0.07, 1))):
    m = bpy.data.materials.new(name); m.diffuse_color = col; MATS[name] = m
for o in meshes:
    o.data.materials.clear()
    for m in MATS.values(): o.data.materials.append(m)
order = list(MATS)
for o in meshes:
    kind = 'Iris' if o.name.startswith('Iris') else 'Eye' if o.name.startswith('Eye_') else 'Skin' if o.name != 'Body' else None
    for p in o.data.polygons:
        c = p.center
        if kind: mat = kind
        elif abs(c.x) > 0.125 and c.z > HAND_Y - 0.01 and c.z < SHOULDER_Y - 0.02 and c.z > HIP - 0.1: mat = 'Skin' if c.z < WRIST else 'Shirt' # arms
        elif c.z < ANKLE: mat = 'Shoes'
        elif c.z < WAIST: mat = 'Pants'
        elif c.z > NECK_Y - 0.03: mat = 'Skin'
        else: mat = 'Shirt'
        p.material_index = order.index(mat)

# ----- skeleton: the same bones as the old body, at this body's joints -----
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm_data); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None):
    b = arm_data.edit_bones.new(name); b.head = head; b.tail = tail
    if parent: b.parent = arm_data.edit_bones[parent]
bone('root', (0, 0, 0), (0, 0, 0.25))
bone('spine', (0, 0, HIP), (0, 0, NECK_Y), 'root')
bone('head', (0, 0, NECK_Y), (0, 0, TOP), 'spine')
for side, s in (('L', -1), ('R', 1)):
    bone('leg' + side, (s * LEG_X, 0, HIP), (s * LEG_X, 0, 0.05), 'root')
    bone('arm' + side, (s * (ARM_X - 0.01), 0, SHOULDER_Y), (s * ARM_X, 0, HAND_Y + 0.03), 'spine')
bpy.ops.object.mode_set(mode='OBJECT')

# ----- weights: Blender's automatic (heat) weights for the body; everything on the face follows the head -----
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# the root bone holds the hips and lower belly still (the game never turns it); heat weighting gives it the legs' tops
gs = {g.name: g for g in body.vertex_groups}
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
smooth = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (x - e0) / (e1 - e0))))
bump = lambda x, c, r: math.exp(-((x - c) / r) ** 2)
basis = [v.co.copy() for v in body.data.vertices]
parts = [part(v) for v in body.data.vertices]
face = [i for i, v in enumerate(body.data.vertices) if any(gidx[g.group] == 'head' and g.weight > 0.99 for g in v.groups) and basis[i].z > NECK_Y + 0.02]
def limb_axis(name):
    s = -1 if name.endswith('L') else 1
    if name.startswith('leg'): return Vector((s * LEG_X, 0, HIP)), Vector((s * LEG_X, 0, 0.0))
    return Vector((s * (ARM_X - 0.01), 0, SHOULDER_Y)), Vector((s * ARM_X, 0, HAND_Y))
def around_limb(p, name, k):
    a, b = limb_axis(name); ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); c = a + ab * t
    return c + (p - c) * k
def shape(fn):
    return [fn(i, basis[i].copy(), parts[i]) for i in range(len(basis))]
def heavy(i, p, b):
    if b.startswith('arm'):
        p = around_limb(p, b, 1.3); p.x += (0.03 if p.x > 0 else -0.03); return p
    if b.startswith('leg'): p = around_limb(p, b, 1.3); p.x += 0.012 * (1 if p.x > 0 else -1); return p
    if b == 'head': return p if p.z > NECK_Y + 0.04 else Vector((p.x * 1.35, p.y * 1.35, p.z))
    k = 1.32 + 0.12 * bump(p.z, HIP + 0.2, 0.15)           # widest round the middle
    p = Vector((p.x * k, p.y * (k + 0.1), p.z))
    if p.y < 0: p.y -= 0.05 * bump(p.z, HIP + 0.17, 0.12)   # and the belly hangs out the front (front is -Y)
    return p
def thin(i, p, b):
    if b.startswith('arm'): p = around_limb(p, b, 0.8); p.x -= 0.008 * (1 if p.x > 0 else -1); return p
    if b.startswith('leg'): return around_limb(p, b, 0.82)
    if b == 'head': return p
    return Vector((p.x * 0.84, p.y * 0.82, p.z))
def female(i, p, b):
    if b == 'head': return p
    sh = smooth(SHOULDER_Y - 0.2, SHOULDER_Y, p.z)          # narrower shoulders
    if b.startswith('arm'):
        p = around_limb(p, b, 0.9); p.x -= 0.015 * sh * (1 if p.x > 0 else -1) + 0.012 * (1 if p.x > 0 else -1); return p
    if b.startswith('leg'):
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
from mathutils import Matrix
key = body.shape_key_add(name='Blink')
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]:
    c = EYE_C[g.name[4:]]; rot = Matrix.Rotation(BLINK, 3, 'X')
    for i, v in enumerate(body.data.vertices):
        if any(x.group == g.index for x in v.groups): key.data[i].co = c + rot @ (basis[i] - c)
for g in [g for g in body.vertex_groups if g.name.startswith('lid_')]: body.vertex_groups.remove(g)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'body.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'body.glb'), export_format='GLB', export_skins=True,
                          export_morph=True, export_morph_normal=True, export_animations=False, export_yup=True,
                          export_apply=False, export_materials='EXPORT')
print('VERTS', len(body.data.vertices), 'POLYS', len(body.data.polygons))

if RENDER:
    # Preview sheet: each shape from the front and side, then a test pose (does the skinning hold?)
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'; scn.display.shading.color_type = 'MATERIAL'
    scn.display.shading.show_object_outline = True
    scn.render.resolution_x, scn.render.resolution_y = 2100, 640
    scn.world = bpy.data.worlds.new('W')
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); scn.collection.objects.link(cam); scn.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 5.2
    cam.location = (2.16, -6, 0.75); cam.rotation_euler = (math.pi / 2, 0, 0)
    copies = []
    for i, (label, vals, pose) in enumerate([('Basis', {}, 0), ('Female', {'Female': 1}, 0), ('Heavy', {'Heavy': 1}, 0), ('Thin', {'Thin': 1}, 0),
                                              ('HeavyF', {'Female': 1, 'Heavy': 1}, 0), ('Blink', {'Blink': 1}, 0), ('Pose', {}, 1)]):
        r2 = rig.copy(); r2.data = rig.data; scn.collection.objects.link(r2)
        b2 = body.copy(); b2.data = body.data.copy(); scn.collection.objects.link(b2)
        b2.parent = r2; b2.modifiers['Rig'].object = r2
        r2.location.x = i * 0.72
        for k in b2.data.shape_keys.key_blocks[1:]: k.value = vals.get(k.name, 0)
        if pose:
            pb = r2.pose.bones
            pb['armL'].rotation_mode = pb['armR'].rotation_mode = pb['legL'].rotation_mode = pb['head'].rotation_mode = 'XYZ'
            pb['armL'].rotation_euler = (0, 0, 0); pb['armL'].rotation_mode = 'QUATERNION'
            from mathutils import Quaternion
            pb['armL'].rotation_quaternion = Quaternion((0, 1, 0), 1.6) @ Quaternion((1, 0, 0), 0.3)
            pb['armR'].rotation_mode = 'QUATERNION'; pb['armR'].rotation_quaternion = Quaternion((1, 0, 0), -1.1)
            pb['legL'].rotation_mode = 'QUATERNION'; pb['legL'].rotation_quaternion = Quaternion((1, 0, 0), 1.2)
            pb['head'].rotation_mode = 'QUATERNION'; pb['head'].rotation_quaternion = Quaternion((0, 1, 0), 0.5)
        copies.append(r2)
    body.hide_render = True; rig.hide_render = True
    scn.render.filepath = os.path.join(OUT, 'preview_front.png'); bpy.ops.render.render(write_still=True)
    for r2 in copies: r2.rotation_euler.z = math.pi / 2  # (each one turned to show its side)
    scn.render.filepath = os.path.join(OUT, 'preview_side.png'); bpy.ops.render.render(write_still=True)

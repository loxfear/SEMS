# Builds the Mind the Neighbours base body in Blender and exports it for the game.
#
#   blender --background --python tools/blender/make_character.py -- [--render]
#
# One smooth mesh (made with Blender's Skin modifier from a stick figure) with shape keys:
#   Female, Heavy, Thin   (mix them: 0..1 each; the game drives them from the character creator)
# and a skeleton whose joints match the game's procedural animation (hips, legs, spine, arms, head).
# The head itself, face, hair and hats stay in the game's code, so they can be swapped freely.
#
# Output: assets/models/old/body.glb and body.blend. (The older body: the game now uses make_character_fbx.py's.)
import bpy, bmesh, math, os, sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'old')
os.makedirs(OUT, exist_ok=True)
RENDER = '--render' in sys.argv

# Must match js/avatar.js: hips at 0.6, shoulders at 0.6 + 0.47, neck top (head pivot) at 0.6 + 0.52
HIP, SHOULDER_Y, HEAD_Y, SHOULDER_X, LEG_X = 0.6, 1.07, 1.12, 0.135, 0.062

# ---------------------------------------------------------------------------
# The stick figure. Blender is Z-up and the character faces -Y (glTF export turns that into +Z forward).
# Each node: (x, y, z, rx, ry) — position and skin radius (side-to-side, front-to-back).
# ---------------------------------------------------------------------------
def figure(female=0.0, heavy=0.0, thin=0.0):
    f, h, t = female, heavy, thin
    lerp = lambda a, b, k: a + (b - a) * k
    def R(base, fem, hev, thn):  # radius for a mix of forms
        return base + (fem - base) * f + (hev - base) * h + (thn - base) * t
    n = {}
    belly = -0.028 * h                         # the belly pushes forward
    n['pelvis'] = (0, 0.0, 0.66, R(0.112, 0.14, 0.15, 0.098), R(0.085, 0.098, 0.125, 0.074))
    n['waist'] = (0, belly * 0.6, 0.80, R(0.1, 0.084, 0.155, 0.086), R(0.078, 0.07, 0.145, 0.066))
    n['chest'] = (0, belly * 0.3 - 0.012 * f, 0.95, R(0.114, 0.104, 0.158, 0.098), R(0.083, 0.104, 0.122, 0.07))
    n['upper'] = (0, 0.0, 1.03, R(0.1, 0.088, 0.14, 0.088), R(0.068, 0.066, 0.094, 0.06))
    n['neck'] = (0, 0.005, 1.1, R(0.042, 0.034, 0.06, 0.036), R(0.042, 0.034, 0.06, 0.036))
    n['neckTop'] = (0, 0.012, 1.17, R(0.04, 0.032, 0.056, 0.034), R(0.04, 0.032, 0.056, 0.034))
    for side, s in (('L', -1), ('R', 1)):
        sx = R(SHOULDER_X, 0.118, 0.165, 0.128)
        leg = R(1, 1.02, 1.32, 0.82)
        arm = R(1, 0.86, 1.35, 0.8)
        hx = R(LEG_X, 0.072, 0.075, 0.058)
        n['shoulder' + side] = (s * (sx - 0.014), 0.0, SHOULDER_Y - 0.035, 0.044 * arm, 0.044 * arm)
        n['elbow' + side] = (s * (sx + 0.012), 0.0, 0.83, 0.034 * arm, 0.034 * arm)
        n['wrist' + side] = (s * (sx + 0.026), -0.005, 0.625, 0.027 * arm, 0.025 * arm)
        n['hand' + side] = (s * (sx + 0.03), -0.01, 0.57, 0.032 * lerp(arm, 1, 0.5), 0.02 * lerp(arm, 1, 0.5))
        n['finger' + side] = (s * (sx + 0.03), -0.012, 0.51, 0.025 * lerp(arm, 1, 0.5), 0.015 * lerp(arm, 1, 0.5))
        n['thumb' + side] = (s * (sx + 0.022), -0.038, 0.565, 0.012, 0.012)
        n['hip' + side] = (s * hx, 0.0, 0.57, 0.056 * leg, 0.06 * leg)
        n['knee' + side] = (s * (hx - 0.002), -0.004, 0.32, 0.043 * leg, 0.045 * leg)
        n['ankle' + side] = (s * (hx - 0.004), 0.0, 0.085, 0.034 * lerp(leg, 1, 0.6), 0.036 * lerp(leg, 1, 0.6))
        n['heel' + side] = (s * (hx - 0.004), 0.025, 0.04, 0.042, 0.04)
        n['toe' + side] = (s * (hx - 0.004), -0.115, 0.035, 0.045, 0.034)
    return n

EDGES = [('pelvis', 'waist'), ('waist', 'chest'), ('chest', 'upper'), ('upper', 'neck'), ('neck', 'neckTop')]
for s in 'LR':
    EDGES += [('upper', 'shoulder' + s), ('shoulder' + s, 'elbow' + s), ('elbow' + s, 'wrist' + s), ('wrist' + s, 'hand' + s), ('hand' + s, 'finger' + s), ('hand' + s, 'thumb' + s),
              ('pelvis', 'hip' + s), ('hip' + s, 'knee' + s), ('knee' + s, 'ankle' + s), ('ankle' + s, 'heel' + s), ('heel' + s, 'toe' + s)]
NAMES = list(figure().keys())

def build_mesh(fig):
    """Stick figure -> Skin modifier -> Subdivision -> a real mesh."""
    me = bpy.data.meshes.new('tmp')
    me.from_pydata([fig[k][:3] for k in NAMES], [(NAMES.index(a), NAMES.index(b)) for a, b in EDGES], [])
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new('skin', 'SKIN')
    sk.use_smooth_shade = True
    ob.modifiers.new('sub', 'SUBSURF').levels = 2
    for i, k in enumerate(NAMES):
        sv = me.skin_vertices[0].data[i]
        sv.radius = (fig[k][3], fig[k][4])
        sv.use_root = k == 'pelvis'
    dg = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return out

# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
base = build_mesh(figure())
# Cut clean lines where the clothes change (waistband, cuffs, shoes, collar) so materials don't zigzag
bm = bmesh.new(); bm.from_mesh(base)
for z in (0.665, 0.605, 0.095, 1.09):
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
bm.to_mesh(base); bm.free()
forms = {'Female': figure(female=1), 'Heavy': figure(heavy=1), 'Thin': figure(thin=1)}
body = bpy.data.objects.new('Body', base)
bpy.context.collection.objects.link(body)
for p in base.polygons: p.use_smooth = True

# The Skin modifier picks a different mesh layout for different sizes, so the other forms are made by
# deforming the base mesh instead: each vertex keeps its place along the nearest limb/torso segment and
# its offset from it, scaled by how much thicker or thinner that segment is in the other form.
B = figure()
def seg_info(p, fig, a, b):
    A, Bv = Vector(fig[a][:3]), Vector(fig[b][:3]); ab = Bv - A
    t = max(0, min(1, (p - A).dot(ab) / ab.length_squared))
    return t, A + ab * t, ab.normalized()
def radii(fig, a, b, t):
    return (fig[a][3] + (fig[b][3] - fig[a][3]) * t, fig[a][4] + (fig[b][4] - fig[a][4]) * t)
body.shape_key_add(name='Basis')
for name, fig in forms.items():
    key = body.shape_key_add(name=name)
    for i, v in enumerate(base.vertices):
        p = v.co
        cands = sorted(((seg_info(p, B, a, b)[1] - p).length, a, b) for a, b in EDGES)[:2]
        ws = [1 / (d + 1e-4) ** 4 for d, _, _ in cands]; tot = sum(ws)
        out = Vector((0, 0, 0))
        for (d, a, b), w in zip(cands, ws):
            t, c, axis = seg_info(p, B, a, b)
            off = p - c
            along = axis * off.dot(axis); perp = off - along
            r0, r1 = radii(B, a, b, t), radii(fig, a, b, t)
            sx, sy = r1[0] / r0[0], r1[1] / r0[1]
            perp = Vector((perp.x * sx, perp.y * sy, perp.z * (sx + sy) / 2))
            A2, B2 = Vector(fig[a][:3]), Vector(fig[b][:3])
            out += (A2 + (B2 - A2) * t + along + perp) * (w / tot)
        key.data[i].co = out

# ----- what each part of the body is: the nearest bit of the stick figure -----
F = figure()
P = {k: Vector(F[k][:3]) for k in NAMES}
def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
def nearest_edge(p):
    return min(EDGES, key=lambda e: seg_dist(p, P[e[0]], P[e[1]]))

# Materials: the game recolours these by name
MATS = {}
for name, col in (('Skin', (0.86, 0.6, 0.45, 1)), ('Shirt', (0.15, 0.3, 0.3, 1)), ('Pants', (0.2, 0.15, 0.13, 1)), ('Shoes', (0.15, 0.12, 0.1, 1))):
    m = bpy.data.materials.new(name); m.diffuse_color = col
    MATS[name] = m; body.data.materials.append(m)
order = list(MATS)
for poly in base.polygons:
    c = poly.center
    a, b = nearest_edge(c)
    part = a + b
    limb = 'arm' if any(k in part for k in ('shoulder', 'elbow', 'wrist', 'hand', 'finger', 'thumb')) else            'leg' if any(k in part for k in ('hip', 'knee', 'ankle', 'heel', 'toe')) else 'torso'
    if limb == 'arm': mat = 'Skin' if c.z < 0.605 else 'Shirt'           # sleeves end at the wrist
    elif c.z < 0.095: mat = 'Shoes'
    elif c.z < 0.665: mat = 'Pants'                                     # waistband
    elif c.z > 1.09 and abs(c.x) < 0.075: mat = 'Skin'                  # neck
    else: mat = 'Shirt'
    poly.material_index = order.index(mat)

# ----- skeleton (joint positions match the game) -----
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name, head, tail, parent=None):
    b = arm_data.edit_bones.new(name); b.head = head; b.tail = tail
    if parent: b.parent = arm_data.edit_bones[parent]
    return b
bone('root', (0, 0, 0), (0, 0, 0.25))
bone('spine', (0, 0, HIP), (0, 0, HEAD_Y), 'root')
bone('head', (0, 0, HEAD_Y), (0, 0, HEAD_Y + 0.3), 'spine')
for s, sx in (('L', -1), ('R', 1)):
    bone('leg' + s, (sx * LEG_X, 0, HIP), (sx * LEG_X, 0, 0.05), 'root')
    bone('arm' + s, (sx * SHOULDER_X, 0, SHOULDER_Y), (sx * (SHOULDER_X + 0.012), 0, 0.52), 'spine')
bpy.ops.object.mode_set(mode='OBJECT')

# ----- skin weights: by distance to each bone's part of the body, blended near the joints -----
BONE_EDGES = {'head': [('neck', 'neckTop')], 'spine': [('waist', 'chest'), ('chest', 'upper'), ('upper', 'neck'), ('pelvis', 'waist')]}
for s in 'LR':
    BONE_EDGES['arm' + s] = [('shoulder' + s, 'elbow' + s), ('elbow' + s, 'wrist' + s), ('wrist' + s, 'hand' + s), ('hand' + s, 'finger' + s), ('hand' + s, 'thumb' + s)]
    BONE_EDGES['leg' + s] = [('hip' + s, 'knee' + s), ('knee' + s, 'ankle' + s), ('ankle' + s, 'heel' + s), ('heel' + s, 'toe' + s)]
groups = {b: body.vertex_groups.new(name=b) for b in ['root', 'spine', 'head', 'legL', 'legR', 'armL', 'armR']}
smooth = lambda e0, e1, x: max(0, min(1, (x - e0) / (e1 - e0))) ** 2 * (3 - 2 * max(0, min(1, (x - e0) / (e1 - e0))))
verts = base.vertices; N = len(verts)

# 1) Which body part each vertex belongs to: the nearest stick-figure segment, measured relative to its thickness
def part_of(p):
    best, bd = None, 1e9
    for b, edges in BONE_EDGES.items():
        for a, c in edges:
            t, cpt, _ = seg_info(p, F, a, c)
            d = (p - cpt).length / (sum(radii(F, a, c, t)) / 2)
            if d < bd: bd, best = d, b
    return best
labels = [part_of(v.co) for v in verts]

# 2) Clean up with the mesh's connections: a part must be one connected piece reaching its own limb.
#    (Stops the thighs next to the hands, or the chest next to the arms, being counted as arm.)
adj = [[] for _ in range(N)]
for e in base.edges:
    a, b = e.vertices; adj[a].append(b); adj[b].append(a)
SEEDS = {'head': 'neckTop', 'spine': 'chest', 'armL': 'fingerL', 'armR': 'fingerR', 'legL': 'toeL', 'legR': 'toeR'}
for _ in range(6):
    reached = [False] * N
    for b, node in SEEDS.items():
        own = [i for i in range(N) if labels[i] == b]
        if not own: continue
        start = min(own, key=lambda i: (verts[i].co - P[node]).length)
        stack = [start]; reached[start] = True
        while stack:
            i = stack.pop()
            for j in adj[i]:
                if not reached[j] and labels[j] == b: reached[j] = True; stack.append(j)
    stray = [i for i in range(N) if not reached[i]]
    if not stray: break
    for i in stray:
        near = [labels[j] for j in adj[i] if reached[j]]
        if near: labels[i] = max(set(near), key=near.count)

# 3) Weights: each part follows its own bone, blending only around the joints
for i, v in enumerate(verts):
    p, b = v.co, labels[i]
    w = {b: 1.0}
    if b.startswith('arm'):
        k = smooth(0.0, 0.07, (p - P['shoulder' + b[-1]]).length)
        w = {b: 0.55 + 0.45 * k, 'spine': 0.45 * (1 - k)}
    elif b.startswith('leg'):
        k = smooth(0.02, 0.09, (p - P['hip' + b[-1]]).length) if p.z > 0.5 else 1
        w = {b: 0.55 + 0.45 * k, 'root': 0.45 * (1 - k)}
    elif b == 'spine':
        for side in 'LR':
            d = (p - P['shoulder' + side]).length
            if d < 0.09:
                a = 0.4 * (1 - smooth(0.03, 0.09, d)); w['arm' + side] = a; w['spine'] -= a
            d = (p - P['hip' + side]).length
            if d < 0.1 and p.z < 0.66:
                a = 0.4 * (1 - smooth(0.03, 0.1, d)); w['leg' + side] = a; w['spine'] -= a
        h = smooth(1.08, 1.16, p.z); w['head'] = w['spine'] * h; w['spine'] *= 1 - h
    # the lower belly/hips stay with the hips (root); the chest bends with the spine
    if w.get('spine', 0) > 0:
        k = smooth(0.6, 0.74, p.z)
        w['root'] = w.get('root', 0) + w['spine'] * (1 - k); w['spine'] *= k
    for g, x in w.items():
        if x > 0.005: groups[g].add([i], x, 'REPLACE')

body.parent = rig
mod = body.modifiers.new('Rig', 'ARMATURE'); mod.object = rig

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'body.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'body.glb'), export_format='GLB', export_skins=True,
                          export_morph=True, export_morph_normal=True, export_animations=False, export_yup=True,
                          export_apply=False, export_materials='EXPORT')
print('VERTS', len(base.vertices), 'POLYS', len(base.polygons))

if RENDER:
    # Preview sheet: each form from the front and the side
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'; scn.display.shading.color_type = 'MATERIAL'
    scn.display.shading.show_object_outline = True
    scn.render.resolution_x, scn.render.resolution_y = 1600, 700
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    scn.collection.objects.link(cam); scn.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 3.6
    cam.location = (1.45, -6, 0.72); cam.rotation_euler = (math.pi / 2, 0, 0)
    world = bpy.data.worlds.new('W'); scn.world = world
    copies = []
    for i, (label, vals) in enumerate([('Basis', {}), ('Female', {'Female': 1}), ('Heavy', {'Heavy': 1}), ('Thin', {'Thin': 1}),
                                        ('HeavyF', {'Female': 1, 'Heavy': 1})]):
        for j, rot in enumerate((0, math.pi / 2)):
            o = body.copy(); o.data = body.data.copy(); o.parent = None; o.modifiers.clear()
            scn.collection.objects.link(o)
            for kb in o.data.shape_keys.key_blocks: kb.value = vals.get(kb.name, 0)
            o.location = (i * 0.65 - 0.0 + j * 0.3 - 0.15, 0, 0); o.rotation_euler = (0, 0, rot)
            o.location.x = i * 0.65 + (j - 0.5) * 0.3
    body.hide_render = True
    scn.render.filepath = os.path.join(OUT, 'preview.png')
    bpy.ops.render.render(write_still=True)

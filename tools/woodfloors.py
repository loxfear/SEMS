# Makes the extra wood floors from the painted wood (assets/textures/wood.jpg), so they share its grain and style:
#   python tools/woodfloors.py
# walnut / oak / cherry / driftwood: the same boards recoloured (a gradient map over the wood's light and dark)
# herringbone: short boards cut from the wood, laid in a herringbone (repeats seamlessly every 512 px = 1 floor tile)
# reclaimed: three wide planks per tile in mismatched old timber, with nail holes
import os, random
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'textures')
src = Image.open(os.path.join(ROOT, 'wood.jpg')).convert('RGB')
S = src.size[0]
lum = src.convert('L')
lo, hi = lum.getextrema()

def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def gradient(dark, light, img=None):
    """Recolour by brightness: the darkest grain becomes `dark`, the lightest `light`."""
    g = (img or lum)
    d, l = hexrgb(dark), hexrgb(light)
    lut = []
    for ch in range(3):
        lut += [max(0, min(255, round(d[ch] + (l[ch] - d[ch]) * max(0, min(1, (v - lo) / (hi - lo)))))) for v in range(256)]
    return Image.merge('RGB', [g] * 3).point(lut)

TONES = {
    'walnut': ('#2e1b12', '#86573a'),
    'oak': ('#a7865c', '#f1dcb4'),
    'cherry': ('#4f1c12', '#b9583a'),
    'driftwood': ('#5d5751', '#cfc6b8'),
}
for name, (d, l) in TONES.items():
    gradient(d, l).save(os.path.join(ROOT, name + '.jpg'), quality=88)

rnd = random.Random(7)

# Herringbone: boards L x w (L = 4w). One staircase of boards per lattice step; the lattice (1,1),(4,-4) (in board
# widths) tiles the plane and repeats every 8w = 512 px, so the texture wraps.
w = S // 8; L = 4 * w
hb = Image.new('RGB', (S, S)); seen = [[0] * 8 for _ in range(8)]
honey = gradient('#6b3d20', '#d89a62')
# where the painted boards are clean (no gap or end joint): rows of boards are S/4 tall; columns darker than the wood
# around them are joints
BAND = S // 4
def clean_spans(row):
    y0, y1 = row * BAND + 8, (row + 1) * BAND - 8
    col = [min(lum.getpixel((x, y)) for y in range(y0, y1, 4)) for x in range(S)]
    dark = [c < lo + (hi - lo) * 0.25 for c in col]
    spans, start = [], None
    for x in range(S + 1):
        if x < S and not dark[x]: start = x if start is None else start
        elif start is not None: spans.append((start + 4, x - 4)); start = None
    return [(a, b) for a, b in spans if b - a >= 120]
SPANS = [(r, a, b) for r in range(4) for a, b in clean_spans(r)]
def board(horizontal):
    r, a, b_ = rnd.choice(SPANS)
    n = min(L, b_ - a); x = a + rnd.randrange(0, b_ - a - n + 1)
    y = r * BAND + 8 + rnd.randrange(0, BAND - 16 - w // 2 * 2 + 1) if BAND - 16 > w else r * BAND + 8
    b = honey.crop((x, y, x + n, y + min(w, BAND - 16))).resize((L, w))
    b = b.point(lambda v: max(0, min(255, int(v * (0.9 + 0.2 * rnd.random())))))  # each board a slightly different shade
    return b if horizontal else b.rotate(90, expand=True)
draw = ImageDraw.Draw(hb)
cells = set()
for a in range(-8, 9):           # along (1,1)
    for b in range(-3, 4):       # along (4,-4)
        ox, oy = a + 4 * b, a - 4 * b
        for (bx, by, horiz) in ((ox, oy, True), (ox, oy + 1, False)):
            px, py = bx * w, by * w
            img = board(horiz); bw, bh = img.size
            for dx in (-S, 0, S):
                for dy in (-S, 0, S):
                    X, Y = px % S + dx, py % S + dy
                    if X > -bw and Y > -bh and X < S and Y < S:
                        hb.paste(img, (X, Y))
                        draw.rectangle((X, Y, X + bw - 1, Y + bh - 1), outline=(70, 38, 22), width=2)
hb.filter(ImageFilter.SMOOTH).save(os.path.join(ROOT, 'herringbone.jpg'), quality=88)

# Reclaimed planks: 3 wide boards per tile, each from a different old timber, joints in different places, nail holes
rec = Image.new('RGB', (S, S)); d = ImageDraw.Draw(rec)
timbers = [gradient('#4a3424', '#b08560'), gradient('#5d5047', '#c1ab8e'), gradient('#3e2a1e', '#9a6a45'), gradient('#665a4c', '#d0b991')]
B = S // 3 + 1
for i in range(3):
    y = i * S // 3
    for seg, (x0, x1) in enumerate(((0, S), )):
        t = timbers[(i + rnd.randrange(4)) % 4]
        sx, sy = rnd.randrange(0, S), rnd.randrange(0, S - B)
        strip = t.crop((0, sy, S, sy + B))
        strip = Image.merge('RGB', strip.split())
        rec.paste(strip.transform(strip.size, Image.AFFINE, (1, 0, sx, 0, 1, 0), resample=Image.NEAREST) if False else strip, (0, y))
    d.rectangle((0, y, S, y + 2), fill=(52, 34, 24))                         # gap between planks
    j = (rnd.randrange(S // 5, S * 4 // 5) + i * 170) % S                     # a joint somewhere along it
    d.rectangle((j, y, j + 2, y + S // 3), fill=(52, 34, 24))
    for nx in ((j - 14) % S, (j + 16) % S):                                   # nails either side of the joint
        for ny in (y + S // 12, y + S // 3 - S // 12):
            d.ellipse((nx - 4, ny - 4, nx + 4, ny + 4), fill=(45, 40, 38)); d.ellipse((nx - 2, ny - 3, nx + 1, ny), fill=(120, 112, 104))
rec.save(os.path.join(ROOT, 'reclaimed.jpg'), quality=88)
print('ok')

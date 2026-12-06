"""Cuts a painted icon sheet (4x4 grid on flat magenta, see assets/icons/gen/STYLE.md) into icons.
python tools/slice_icons.py sheet.webp id1 id2 ... id16   (row by row; use - to skip a cell)
Writes assets/icons/png/<id>.webp: 96x96, transparent, magenta keyed out.
  --grid N: an NxN sheet instead of 4x4.
  --out DIR --size N: somewhere else, N px on the long side, keeping the shape (not squared), e.g. map sprites."""
import os, sys
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/icons/png'); os.makedirs(OUT, exist_ok=True)
SIZE, GRID = 96, 4

def key(im):
    """Alpha from distance to magenta; also pulls the magenta tint out of edge pixels."""
    im = im.convert('RGB'); px = im.load(); w, h = im.size
    out = Image.new('RGBA', (w, h)); po = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = min(r, b) - g  # how magenta it is (255 for pure #ff00ff)
            a = 255 if m < 60 else 0 if m > 200 else int(255 * (200 - m) / 140)
            if 0 < a < 255:  # un-premultiply against magenta
                f = a / 255; r = int(max(0, min(255, (r - 255 * (1 - f)) / f))); b = int(max(0, min(255, (b - 255 * (1 - f)) / f))); g = int(min(255, g / f))
            po[x, y] = (r, g, b, a)
    return out

def main():
    global OUT, SIZE, GRID
    args, tight = sys.argv[1:], False
    while args[0].startswith('--'):
        k, v = args.pop(0), args.pop(0)
        if k == '--out': OUT = os.path.join(ROOT, v); os.makedirs(OUT, exist_ok=True)
        elif k == '--size': SIZE, tight = int(v), True
        elif k == '--grid': GRID = int(v)
    sheet, ids = args[0], args[1:]
    im = Image.open(sheet); W, H = im.size
    small = im.convert('RGB')
    # find the icons: label non-magenta blobs, give each blob to the grid cell holding its centre
    cw, ch = W / GRID, H / GRID
    a = key(im)
    alpha = a.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    from collections import defaultdict
    boxes = defaultdict(lambda: [W, H, 0, 0])
    # blob labelling on a downsampled mask (fast enough in pure python)
    S = 4; m = alpha.resize((W // S, H // S), Image.NEAREST); mp = m.load(); mw, mh = m.size
    seen = bytearray(mw * mh)
    for y0 in range(mh):
        for x0 in range(mw):
            if mp[x0, y0] == 0 or seen[y0 * mw + x0]: continue
            st = [(x0, y0)]; seen[y0 * mw + x0] = 1; bx = [x0, y0, x0, y0]; n = 0
            while st:
                x, y = st.pop(); n += 1
                bx[0] = min(bx[0], x); bx[1] = min(bx[1], y); bx[2] = max(bx[2], x); bx[3] = max(bx[3], y)
                for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
                    if 0 <= nx < mw and 0 <= ny < mh and mp[nx, ny] and not seen[ny * mw + nx]:
                        seen[ny * mw + nx] = 1; st.append((nx, ny))
            if n < 6: continue  # specks
            cx, cy = (bx[0] + bx[2]) / 2 * S, (bx[1] + bx[3]) / 2 * S
            cell = int(cy // ch) * GRID + int(cx // cw)
            b = boxes[cell]; b[0] = min(b[0], bx[0] * S); b[1] = min(b[1], bx[1] * S); b[2] = max(b[2], (bx[2] + 1) * S); b[3] = max(b[3], (bx[3] + 1) * S)
    done = []
    for cell, id_ in enumerate(ids):
        if id_ == '-' or cell not in boxes: continue
        x0, y0, x1, y1 = boxes[cell]
        crop = a.crop((max(0, x0 - 2), max(0, y0 - 2), min(W, x1 + 2), min(H, y1 + 2)))
        if tight:  # (keeps its shape, long side SIZE)
            f = SIZE / max(crop.size); sq = crop.resize((max(1, round(crop.width * f)), max(1, round(crop.height * f))), Image.LANCZOS)
        else:
            side = max(crop.size); sq = Image.new('RGBA', (side, side)); sq.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))
            sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
        sq.save(os.path.join(OUT, id_ + '.webp'), 'WEBP', quality=88, method=6)
        done.append(id_)
    print(len(done), 'icons:', ' '.join(done))
    missing = [i for c, i in enumerate(ids) if i != '-' and c not in boxes]
    if missing: print('NOT FOUND:', ' '.join(missing))
main()

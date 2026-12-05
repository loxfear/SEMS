"""Renders icons from assets/icons/src to a PNG so you can look at them (uses headless Microsoft Edge).
python tools/iconshot.py out.png id1 id2 ...   -> each icon big (96px) on cream and dark, plus at phone size (20px)."""
import os, sys, subprocess, re, html, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
out, ids = os.path.abspath(sys.argv[1]), sys.argv[2:]
cells = []
for i in ids:
    p = os.path.join(ROOT, 'assets/icons/src', i + '.svg')
    s = open(p, encoding='utf-8').read() if os.path.exists(p) else '<svg viewBox="0 0 48 48"></svg>'
    s = re.sub(r'<svg', '<svg width="{w}" height="{w}"', s, count=1)
    cells.append(f'<div class=c><div class=l>{s.format(w=96)}</div><div class=d>{s.format(w=96)}</div>'
                 f'<div class=s><span class=l>{s.format(w=20)}</span><span class=d>{s.format(w=20)}</span></div><b>{html.escape(i)}</b></div>')
cols = min(6, max(1, len(ids)))
page = ('<!doctype html><meta charset=utf-8><style>body{margin:0;background:#888;font:13px sans-serif}'
        f'.g{{display:grid;grid-template-columns:repeat({cols},216px);gap:6px;padding:6px}}'
        '.c{background:#ddd;padding:4px;text-align:center}.c>.l,.c>.d{display:inline-block;padding:4px}'
        '.l{background:#f3ede2}.d{background:#23201d}.s span{display:inline-block;padding:6px}</style><div class=g>' + ''.join(cells) + '</div>')
rows = (len(ids) + cols - 1) // cols
tmp = os.path.join(tempfile.gettempdir(), 'iconshot.html'); open(tmp, 'w', encoding='utf-8').write(page)
subprocess.run([EDGE, '--headless=new', '--user-data-dir=' + os.path.join(tempfile.gettempdir(), 'iconshot-edge'), '--disable-gpu', '--hide-scrollbars', f'--screenshot={out}',
                f'--window-size={cols*222+12},{rows*170+12}', 'file:///' + tmp.replace(os.sep, '/')], check=True,
               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print(out)

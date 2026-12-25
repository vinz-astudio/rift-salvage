"""Packs the plated food and the vessels of docs/art/source/iso/plating (kept on Vinz's computer, not in git).

python tools/build-plating.py <source folder>
  art/plating-food.webp, art/plating-vessels.webp   two sheets
  plating-data.js                                   places in the sheets, traced openings, contact lines
Openings: tools/plating_rims.py holds the corners, tools/plating_trace.py walks the drawn line between them.
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import cv2, numpy as np
from PIL import Image
here = Path(__file__).resolve().parent; root = here.parent; sys.path.insert(0, str(here))
from plating_trace import trace
from plating_rims import V

src = Path(sys.argv[1]); tmp = Path(tempfile.mkdtemp()); jobs = json.loads((src / 'jobs.json').read_text('utf-8'))
print(subprocess.run([sys.executable, str(here / 'cut-sheets.py'), str(src), str(src / 'sheets'), str(tmp)], capture_output=True, text=True, check=True).stdout)
# Shared pictures that no item is served with any more: each of those items has a food_<item id> of its own. Left out to keep the sheet small.
UNUSED = 'mussel cricket shroom_gold clam shroom_orange shoot fillet_white gear steak steak_dark shroom_ice ham scallop skewer fishfillet fish_mud'.split()
names = [n for j in jobs for n in j['names'] if not n.startswith('old') and n not in ('rice_bed', 'noodles', *UNUSED)]
FOOD, VESSEL, BED = 190, 380, 340      # widest side of a picture in the sheet
data = {'food': {}, 'vessel': {}, 'bits': {}}; pics = {'food': {}, 'vessel': {}}

def shrink(im, side, by_width=False):
    k = min(1, side / (im.width if by_width else max(im.size))); return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS), k

for n in names:
    im = Image.open(tmp / f'{n}.png').convert('RGBA'); px = np.asarray(im)
    if n in V:
        v = dict(V[n]); sheet = cv2.imread(str(src / 'sheets' / f"{v.pop('s')}.png")); f = px.astype(np.float32); a = f[..., 3:] / 255
        _, score, _, (x0, y0) = cv2.minMaxLoc(cv2.matchTemplate(sheet, (f[..., :3] * a + 255 * (1 - a)).astype('u1')[..., ::-1].copy(), cv2.TM_CCOEFF_NORMED)); assert score > .97, (n, score)
        small, k = shrink(im, VESSEL); r = lambda q: round(float(q) * k, 1); g = {}
        if 'rim' in v:
            p, on = trace(sheet, v['rim']); assert on > .7, (n, on); g['rim'] = [[r(x - x0), r(y - y0)] for x, y in p]
        else: g['open'] = 1
        for key in ('dry', 'wet'):
            if key in v: x, y, w, h = v[key]; g[key] = [r(x - x0), r(y - y0), r(w), r(h)]
        if v.get('glass'):      # the inside of the wall: the vessel's own outline, one line width further in
            solid = np.pad((np.asarray(small)[..., 3] > 128).astype('u1'), 1); inner = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
            ring = max(cv2.findContours(inner, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); g['glass'] = [[int(x) - 1, int(y) - 1] for x, y in cv2.approxPolyDP(ring, .6, True)[:, 0]]
        if v.get('drop'): g['drop'] = r(v['drop'])
        for key in ('shallow', 'fit', 'floor'):
            if v.get(key): g[key] = 1
        op = np.asarray(small)[..., 3] > 128; H = op.shape[0]; cols = np.flatnonzero(op.any(0)); low = H - 1 - op[::-1].argmax(0)
        if v.get('lie'): g['under'] = [[int(x), int(low[x])] for x in np.unique(np.linspace(cols[0], cols[-1], 40).astype(int))]
        else:
            on = [x for x in cols if low[x] > low[cols].max() - H * .075]; g['foot'] = [float(on[0] + on[-1]) / 2, int(low[cols].max()), float(on[-1] - on[0]) / 2]
        data['vessel'][n] = g; pics['vessel'][n] = small
    elif n.startswith('bit_'):
        k, lab, st, _ = cv2.connectedComponentsWithStats((px[..., 3] > 60).astype('u1')); big = [s for s in st[1:, 4] if s > st[1:, 4].max() * .25]; mid = np.median(big); got = []
        for i in range(1, k):
            x, y, w, h, area = st[i]
            if .55 * mid < area < 1.6 * mid and len(got) < 4:
                q = px[y:y + h, x:x + w].copy(); q[lab[y:y + h, x:x + w] != i] = 0; name = f'{n[4:]}_{len(got)}'; pics['food'][name] = shrink(Image.fromarray(q), 44)[0]; got.append(name)
        assert len(got) >= 3, (n, got); data['bits'][n[4:]] = got
    else: pics['food'][n.removeprefix('food_')] = shrink(im, BED if n.startswith('broth') or n in ('rice_bed', 'noodles', 'sauce_brown', 'sauce_red') else FOOD)[0]

# Marks that cooking leaves (crust, frost, grill bars): loose marks on magenta, laid over any food.
m = cv2.imread(str(src / 'sheets' / 'decal01.png')).astype(np.float32); H, W = m.shape[:2]
for i, n in enumerate(('crust', 'frost', 'sear', 'scorch', 'glaze', 'cure')):
    q = m[H * (i // 3) // 2:H * (i // 3 + 1) // 2, W * (i % 3) // 3:W * (i % 3 + 1) // 3]; b, g, r = q[..., 0], q[..., 1], q[..., 2]
    al = 1 - np.clip((np.minimum(b, r) - g - 12) / 200, 0, 1); al[al < .25] = 0; bg = np.float32([255, 0, 255]); out = np.clip((q - bg * (1 - al[..., None])) / np.maximum(al, .25)[..., None], 0, 255)
    ys, xs = np.nonzero(al > .5); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    pics['food']['mark_' + n] = shrink(Image.fromarray(np.dstack([out[..., ::-1], al * 255]).astype('u1'), 'RGBA').crop(box), 200)[0]

for kind, size in (('food', 2048), ('vessel', 2048)):      # shelves, tallest first
    x = y = shelf = 0; W = Image.new('RGBA', (size, 4096))
    for n, im in sorted(pics[kind].items(), key=lambda q: -q[1].height):
        if x + im.width + 2 > size: x = 0; y += shelf + 2; shelf = 0
        W.paste(im, (x, y)); shelf = max(shelf, im.height); at = [x, y, *im.size]
        if kind == 'food': data['food'][n] = at
        else: data['vessel'][n]['at'] = at
        x += im.width + 2
    path = root / 'art' / ('plating-food.webp' if kind == 'food' else 'plating-vessels.webp'); W = W.crop((0, 0, size, y + shelf)); W.save(path, quality=72, alpha_quality=90, method=6); print(path.name, W.size, len(pics[kind]), 'pictures', path.stat().st_size // 1024, 'KB')
(root / 'plating-data.js').write_text('// Made by tools/build-plating.py. Do not edit.\nwindow.PLATING_DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n', 'utf-8', newline='\n')
print(len(data['vessel']), 'vessels', len(data['food']), 'food pictures', (root / 'plating-data.js').stat().st_size // 1024, 'KB data')

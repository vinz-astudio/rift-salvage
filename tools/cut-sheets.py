"""Cuts generated art sheets (plain white background) into one transparent PNG per object.

python3 tools/cut-sheets.py <folder with jobs.json> <sheet folder> <out folder> [job id ...]
  jobs.json     per sheet: id, file, cols, rows and the names in reading order
Only white that is connected with the sheet's edge goes, so porcelain and paper keep their white. White seen through a
handle or a loop stays closed off: name such objects in "holes" of the job to have those spots opened too.
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

src, sheets, out = map(Path, sys.argv[1:4]); only = set(sys.argv[4:]); out.mkdir(parents=True, exist_ok=True)

def cut(im, holes):
    """RGBA of the sheet: background to alpha 0, with soft edges freed from the white."""
    px = np.asarray(im.convert('RGB')).astype(np.float32); low = px.min(2); spread = px.max(2) - low
    paper = ((low > 232) & (spread < 16)).astype('u1'); n, lab, st, _ = cv2.connectedComponentsWithStats(paper, connectivity=4)
    edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1]); edge.discard(0)
    if holes: edge |= {i for i in range(1, n) if st[i, 4] > 150}
    back = np.isin(lab, list(edge)); near = cv2.dilate(back.astype('u1'), np.ones((5, 5), 'u1')) > 0
    # Next to the paper the outline is dark: how light a pixel is there tells how much paper shines through.
    a = np.ones(low.shape, np.float32); rim = near & ~back; a[rim] = np.clip((255 - low[rim]) / 165, 0, 1); a[back] = 0
    rgb = np.where(a[..., None] > .02, (px - 255 * (1 - a[..., None])) / np.maximum(a[..., None], .02), 0).clip(0, 255)
    return np.dstack([rgb, a * 255]).round().astype('u1')

for job in json.loads((src / 'jobs.json').read_text('utf-8')):
    path = sheets / job['file']
    if (only and job['id'] not in only) or not path.exists(): continue
    im = Image.open(path); px = cut(im, False); H, W = px.shape[:2]; C, R, names = job['cols'], job['rows'], job['names']
    opened = cut(im, True) if job.get('holes') else px
    solid = cv2.dilate((px[..., 3] > 60).astype('u1'), np.ones((7, 7), 'u1')); n, lab, st, mid = cv2.connectedComponentsWithStats(solid)
    owner = {}
    for i in range(1, n):
        if st[i, 4] < 60: continue
        owner.setdefault((min(R - 1, int(mid[i][1] * R / H)), min(C - 1, int(mid[i][0] * C / W))), []).append(i)
    found = 0
    for k, name in enumerate(names):
        parts = owner.get(divmod(k, C), [])
        if not parts: print(job['id'], name, 'MISSING'); continue
        m = np.isin(lab, parts); p = (opened if name in job.get('holes', []) else px).copy(); p[~m] = 0
        ys, xs = np.where(p[..., 3] > 40); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        if x0 < 2 or y0 < 2 or x1 > W - 2 or y1 > H - 2: print(job['id'], name, 'touches the edge')
        Image.fromarray(p[y0:y1, x0:x1], 'RGBA').save(out / (name + '.png')); found += 1
    print(job['id'], found, 'of', len(names), 'spare cells', [c for c in owner if c[0] * C + c[1] >= len(names)])

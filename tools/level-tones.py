"""Gives cut pictures of one set the same contrast: one outline colour, and fills in one range of lightness. Shapes stay as they are.

python3 tools/level-tones.py <cut folder> <out folder> [name ...]
Lightness is L of CIELAB (0 to 100). FILL is where 5, 25, 50, 75 and 95 percent of the fills end up; DEEP is for figures that
should stay darker than the others. Prints line and fill of every picture before and after.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

LINE, Q = np.array([20.5, 19, 17]), [5, 25, 50, 75, 95]
FILL, DEEP = np.array([37, 47, 57, 68, 86.]), {n: np.array([34, 42.5, 55, 68, 86.]) for n in ('titan_event', 'boar_event')}
# Dark places that are neither line nor fill and stay dark: corners of an outline around them, x and y in thousandths of the picture.
HOLLOW = {'titan_event': [(421, 412), (436, 391), (519, 395), (579, 432), (639, 399), (696, 415), (733, 428), (725, 505), (673, 494), (471, 492), (419, 470)]}

def curve(x, y):
    g = np.arange(0, 100.5, .5); k = np.exp(-.5 * (np.arange(-12, 13) / 5) ** 2)
    v = np.convolve(np.pad(np.interp(g, x, y), 12, 'edge'), k / k.sum(), 'valid')
    return lambda a: np.interp(a, g, v)

def look(px, lab):
    """Median colour of the outline, and how much each pixel belongs to a line (0 to 1)."""
    solid = px[..., 3] > 250; far = cv2.distanceTransform(solid.astype('u1'), cv2.DIST_L2, 5); k = max(px.shape) / 700
    line = np.median(lab[(far > 1.5 * k) & (far < 5 * k)], 0); d = lab - line
    dist = np.sqrt(2.2 * np.maximum(d[..., 0], 0) ** 2 + .64 * d[..., 1] ** 2 + .64 * d[..., 2] ** 2)
    w = cv2.GaussianBlur(np.clip((16 - dist) / 9, 0, 1).astype(np.float32), (0, 0), .7); w[~solid] = 1
    fill = solid & (w < .1) & (cv2.dilate((w > .5).astype('u1'), np.ones((5, 5))) == 0)
    return line, w, np.percentile(lab[..., 0][fill], Q)

def level(px, name):
    lab = cv2.cvtColor((px[..., :3] / 255).astype(np.float32), cv2.COLOR_RGB2LAB); line, w, now = look(px, lab); L, a, b = np.moveaxis(lab, 2, 0)
    if name in HOLLOW:
        box = np.zeros(L.shape, 'u1'); cv2.fillPoly(box, [(np.array(HOLLOW[name]) * [L.shape[1], L.shape[0]] / 1000).astype(np.int32)], 1)
        dark = cv2.morphologyEx((box * (L < 26) * (a > 5) * (b > -18)).astype('u1'), cv2.MORPH_CLOSE, np.ones((7, 7)))
        w = np.maximum(w, cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 1))
    goal = now + (DEEP.get(name, FILL) - now) * [1, .9, .85, .8, .8]
    new = curve(np.r_[line[0] - 4, now, 100], np.r_[21 if now[0] - line[0] > 9 else 24, goal, 100])(np.clip(L, line[0] - 4, 100))
    grow = np.clip(new / np.maximum(L, 8), .8, 1.5) ** .75; chroma = np.hypot(a, b) * grow
    cold = np.where((b < 25) & (chroma > 55), (55 + (chroma - 55) * .5) / np.maximum(chroma, 1), 1)   # no neon purple and pink
    fill = np.dstack([new, a * grow * cold, b * grow * cold]); out = fill + (LINE + (lab - line) * .25 - fill) * w[..., None]
    rgb = (cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2RGB) * 255).round().clip(0, 255).astype('u1')
    return np.dstack([rgb, px[..., 3]]), line, now

if __name__ == '__main__':
    src, dst, only = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]; dst.mkdir(parents=True, exist_ok=True)
    for f in sorted(src.glob('*.png')):
        if only and f.stem not in only: continue
        px, line, now = level(np.array(Image.open(f).convert('RGBA')), f.stem); Image.fromarray(px).save(dst / f.name)
        after = look(px, cv2.cvtColor((px[..., :3] / 255).astype(np.float32), cv2.COLOR_RGB2LAB))
        print(f'{f.stem:14} line {line[0]:.0f} -> {after[0][0]:.0f}   fill', *now.round().astype(int), '->', *after[2].round().astype(int))

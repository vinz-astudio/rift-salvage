"""Puts cut-out furniture and bosses into the game sheets.

python3 tools/pack-furniture.py <folder of cut-out PNGs from tools/cut-sheets.py>
Pieces that are missing are skipped, so it can run again with a few redrawn ones.
Prints the FURN_BOX rows for app.js (where each new piece sits in its cell, in hundredths).
"""
import os, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]; src = Path(sys.argv[1]); S = 240
# id: cell in details.webp, widest and highest in px. Front and back share one scale, so the piece never changes size when turned.
NEW = {'spool': (32, 138, 130), 'hood': (33, 138, 130), 'vending': (34, 112, 178), 'arcade': (36, 106, 178), 'bookshelf': (38, 118, 170), 'fan': (40, 104, 168), 'heater': (42, 108, 134), 'robot': (44, 104, 168),
       'tireflower': (46, 130, 116), 'kiln': (48, 134, 172), 'lampjar': (50, 84, 178), 'bench': (52, 190, 150), 'piano': (54, 186, 178)}
LEFT = {'f_coffee': 6, 'o_clock': 2, 'o_postbox': 13, 'f_holo_menu': 3}
# Slopes measured in the generated drawings: floor edges running up to the right, and down to the right. Both have to be .5.
SLOPES = {'vending': (.377, .546), 'vending_back': (.415, .536), 'arcade': (.38, .505), 'arcade_back': (.366, .56), 'bookshelf': (.431, .551), 'bookshelf_back': (.429, .592),
          'bench': (.446, .463), 'bench_back': (.437, .483), 'piano': (.432, .479), 'piano_back': (.439, .481), 'kiln': (.427, .425), 'kiln_back': (.41, .413)}
BOSS = {'boar': 2, 'urn': 3}

def piece(n):
    p = src / (n + '.png')
    if not p.exists(): return None
    im = Image.open(p).convert('RGBA')
    if n not in SLOPES: return im
    up, down = SLOPES[n]; k = 1 / (up + down); lean = .5 - k * up; H = round(im.height * k + abs(lean) * im.width) + 4      # uprights stay upright
    im = im.convert('RGBa').transform((im.width, H), Image.AFFINE, (1, 0, 0, lean / k, 1 / k, -max(0, lean) * im.width / k), Image.BICUBIC).convert('RGBA')
    return im.crop(im.getchannel('A').point(lambda a: 255 * (a > 40)).getbbox())
def graded(im, like):
    """The colours of im moved to the average lightness and strength of another drawing of the same piece."""
    lab = lambda i: cv2.cvtColor((np.asarray(i)[..., :3] / 255).astype('f4'), cv2.COLOR_RGB2LAB); solid = lambda i: np.asarray(i)[..., 3] > 200
    a, b, m, n = lab(im), lab(like), solid(im), solid(like); chroma = lambda x, k: np.hypot(x[..., 1], x[..., 2])[k].mean()
    a[..., 1:] *= chroma(b, n) / chroma(a, m); a[..., 0] *= 1 + (b[..., 0][n].mean() / a[..., 0][m].mean() - 1) * .8
    rgb = cv2.cvtColor(a, cv2.COLOR_LAB2RGB).clip(0, 1) * 255; return Image.fromarray(np.dstack([rgb.round().astype('u1'), np.asarray(im)[..., 3]]))
def softer(im, k):
    """Generated colours are stronger than the furniture that was there before; k brings them down to it."""
    lab = cv2.cvtColor((np.asarray(im)[..., :3] / 255).astype('f4'), cv2.COLOR_RGB2LAB); lab[..., 1:] *= k
    return Image.fromarray(np.dstack([(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB).clip(0, 1) * 255).round().astype('u1'), np.asarray(im)[..., 3]]))
def clean(sheet):
    """A violet rim, left from an old cut-out, takes the colour of the outline."""
    p = np.asarray(sheet).copy(); rgb = p[..., :3].astype(int); inside = cv2.erode((p[..., 3] > 128).astype('u1'), np.ones((7, 7), 'u1'))
    rim = (inside == 0) & (p[..., 3] > 0) & (np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 14)
    p[rim, :3] = (74, 44, 34); return Image.fromarray(p)
def scaled(im, k): return im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
def put(sheet, i, cols, s, im, foot):
    r, c = divmod(i, cols); cell = Image.new('RGBA', (s, s)); cell.paste(im, ((s - im.width) // 2, foot - im.height)); sheet.paste(cell, (c * s, r * s))
def save(sheet, name, q):
    a = np.asarray(sheet).copy(); a[a[..., 3] < 8] = 0; Image.fromarray(a).save(root / 'art' / name, quality=q, alpha_quality=60, method=6); print(name, sheet.size, (root / 'art' / name).stat().st_size)

old = Image.open(root / 'art/details.webp').convert('RGBA'); details = Image.new('RGBA', (4 * S, 14 * S)); details.paste(clean(old), (0, 0))
for n, (i, w, h) in NEW.items():
    views = [v for v in (piece(n), piece(n + '_back')) if v]
    if not views: print('missing', n); continue
    k = min(min(w / v.width, h / v.height) for v in views)
    for j, v in enumerate(views):
        v = softer(scaled(v, k), .8); put(details, i + j, 4, S, v, 236)
        if not j: print(f"f_{n}: [{round((S - v.width) / 2 / 2.4)}, {round((236 - v.height) / 2.4)}, {round((S + v.width) / 2 / 2.4)}, 99],")
save(details, 'details.webp', int(os.environ.get('Q', 90)))
left = Image.open(root / 'art/asym-left.webp').convert('RGBA')
for n, i in LEFT.items():
    im = piece(n)
    if not im: print('missing', n); continue
    r, c = divmod({'f_coffee': 16, 'o_clock': 22, 'o_postbox': 20, 'f_holo_menu': 14}[n], 4); right = old.crop((c * S, r * S, c * S + S, r * S + S)); a = np.asarray(right)[..., 3] > 60; ys = np.where(a.any(1))[0]
    put(left, i, 4, S, scaled(graded(im, right), (np.ptp(ys) + 1) / im.height), ys.max() + 1)          # as high as the same piece facing right
save(left, 'asym-left.webp', 90)
boss = Image.open(root / 'art/bosses.webp').convert('RGBA')
for n, i in BOSS.items():
    im = piece(n)
    if im: put(boss, i, 4, 400, scaled(im, min(372 / im.width, 376 / im.height)), 390)
save(boss, 'bosses.webp', 80)

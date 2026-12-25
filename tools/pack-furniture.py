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
       'tireflower': (46, 130, 116), 'kiln': (48, 134, 172), 'lampjar': (50, 84, 178), 'bench': (52, 190, 150), 'piano': (54, 186, 178),
       'manhole': (56, 138, 130), 'tyre': (57, 138, 130), 'mosaic': (58, 138, 130), 'roadsign': (59, 138, 130),      # tables: one view for all four sides
       'wok': (60, 134, 160), 'steamer': (62, 126, 178), 'fryer': (64, 138, 170), 'grill': (66, 130, 206), 'solar': (68, 126, 216), 'pulse': (70, 100, 204),
       'starglobe': (72, 120, 200), 'sakura': (74, 130, 180)}      # ultra-rare: the back is a copy of the front
# Drawn for the left as well: cell in asym-left.webp. Their files are called <name>_left.
TURNED = {'wok': 14, 'steamer': 15, 'fryer': 16, 'grill': 17, 'solar': 18, 'pulse': 19}
LEFT = {'f_coffee': 6, 'o_clock': 2, 'o_postbox': 13, 'f_holo_menu': 3}
# Slopes measured in the generated drawings: floor edges running up to the right, and down to the right. Both have to be .5.
SLOPES = {'vending': (.377, .546), 'vending_back': (.415, .536), 'arcade': (.38, .505), 'arcade_back': (.366, .56), 'bookshelf': (.431, .551), 'bookshelf_back': (.429, .592),
          'bench': (.446, .463), 'bench_back': (.437, .483), 'piano': (.432, .479), 'piano_back': (.439, .481), 'kiln': (.427, .425), 'kiln_back': (.41, .413),
          'mosaic': (.56, .56), 'roadsign': (.56, .56), 'wok': (.432, .51), 'wok_back': (.415, .53), 'steamer': (.41, .53), 'steamer_back': (.37, .55), 'steamer_left': (.505, .53),
          'fryer': (.365, .65), 'fryer_back': (.355, .635), 'grill': (.305, .6), 'grill_back': (.32, .51), 'grill_left': (.6, .405),
          'solar': (.305, .477), 'solar_back': (.31, .49), 'solar_left': (.488, .41), 'pulse': (.32, .46), 'pulse_back': (.32, .5), 'pulse_left': (.55, .4)}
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
def softer(im, k, light=1):
    """Generated colours are stronger than the furniture that was there before; k brings them down to it."""
    lab = cv2.cvtColor((np.asarray(im)[..., :3] / 255).astype('f4'), cv2.COLOR_RGB2LAB); lab[..., 1:] *= k; lab[..., 0] *= light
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

old = Image.open(root / 'art/details.webp').convert('RGBA'); details = Image.new('RGBA', (4 * S, 19 * S)); details.paste(clean(old), (0, 0))
for n, (i, w, h) in NEW.items():
    views = [v for v in (piece(n), piece(n + '_back')) if v]
    if not views: print('missing', n); continue
    k = min(min(w / v.width, h / v.height) for v in views)
    for j, v in enumerate(views):
        v = softer(scaled(v, k), .8, .9 if i > 55 else 1); put(details, i + j, 4, S, v, 236)
        if not j: print(f"f_{n}: [{round((S - v.width) / 2 / 2.4)}, {round((236 - v.height) / 2.4)}, {round((S + v.width) / 2 / 2.4)}, 99],")
save(details, 'details.webp', int(os.environ.get('Q', 90)))
wide = Image.open(root / 'art/asym-left.webp').convert('RGBA'); left = Image.new('RGBA', (4 * S, 5 * S)); left.paste(wide, (0, 0))
for n, i in LEFT.items():
    im = piece(n)
    if not im: print('missing', n); continue
    r, c = divmod({'f_coffee': 16, 'o_clock': 22, 'o_postbox': 20, 'f_holo_menu': 14}[n], 4); right = old.crop((c * S, r * S, c * S + S, r * S + S)); a = np.asarray(right)[..., 3] > 60; ys = np.where(a.any(1))[0]
    put(left, i, 4, S, scaled(graded(im, right), (np.ptp(ys) + 1) / im.height), ys.max() + 1)          # as high as the same piece facing right
for n, i in TURNED.items():
    im = piece(n + '_left')
    if not im: print('missing', n); continue
    r, c = divmod(NEW[n][0], 4); right = details.crop((c * S, r * S, c * S + S, r * S + S)); ys = np.where((np.asarray(right)[..., 3] > 60).any(1))[0]
    xs = np.where((np.asarray(right)[..., 3] > 60).any(0))[0]
    put(left, i, 4, S, softer(scaled(im, ((np.ptp(ys) + 1) / im.height * (np.ptp(xs) + 1) / im.width) ** .5), .8, .9), 236)
save(left, 'asym-left.webp', 90)
boss = Image.open(root / 'art/bosses.webp').convert('RGBA')
for n, i in BOSS.items():
    im = piece(n)
    if im: put(boss, i, 4, 400, scaled(im, min(372 / im.width, 376 / im.height)), 390)
save(boss, 'bosses.webp', 80)

"""Puts cut-out furniture and bosses into the game sheets.

python3 tools/pack-furniture.py <folder of cut-out PNGs from tools/cut-sheets.py>
Pieces that are missing are skipped, so it can run again with a few redrawn ones.
Prints the FURN_BOX rows for app.js (where each new piece sits in its cell, in hundredths).
"""
import os, sys
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]; src = Path(sys.argv[1]); S = 240
# id: cell in details.webp, widest and highest in px. Front and back share one scale, so the piece never changes size when turned.
NEW = {'spool': (32, 138, 130), 'hood': (33, 138, 130), 'vending': (34, 112, 178), 'arcade': (36, 106, 178), 'bookshelf': (38, 118, 170), 'fan': (40, 104, 168), 'heater': (42, 108, 134), 'robot': (44, 104, 168),
       'tireflower': (46, 130, 116), 'kiln': (48, 134, 172), 'lampjar': (50, 84, 178), 'bench': (52, 190, 150), 'piano': (54, 186, 178)}
LEFT = {'f_coffee': 6, 'o_clock': 2, 'o_postbox': 13, 'f_holo_menu': 3}
BOSS = {'boar': 2, 'urn': 3}

def piece(n): p = src / (n + '.png'); return Image.open(p).convert('RGBA') if p.exists() else None
def scaled(im, k): return im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
def put(sheet, i, cols, s, im, foot):
    r, c = divmod(i, cols); cell = Image.new('RGBA', (s, s)); cell.paste(im, ((s - im.width) // 2, foot - im.height)); sheet.paste(cell, (c * s, r * s))
def save(sheet, name, q):
    a = np.asarray(sheet).copy(); a[a[..., 3] < 8] = 0; Image.fromarray(a).save(root / 'art' / name, quality=q, alpha_quality=80, method=6); print(name, sheet.size, (root / 'art' / name).stat().st_size)

old = Image.open(root / 'art/details.webp').convert('RGBA'); details = Image.new('RGBA', (4 * S, 14 * S)); details.paste(old, (0, 0))
for n, (i, w, h) in NEW.items():
    views = [v for v in (piece(n), piece(n + '_back')) if v]
    if not views: print('missing', n); continue
    k = min(min(w / v.width, h / v.height) for v in views)
    for j, v in enumerate(views):
        v = scaled(v, k); put(details, i + j, 4, S, v, 236)
        if not j: print(f"f_{n}: [{round((S - v.width) / 2 / 2.4)}, {round((236 - v.height) / 2.4)}, {round((S + v.width) / 2 / 2.4)}, 99],")
save(details, 'details.webp', int(os.environ.get('Q', 80)))
left = Image.open(root / 'art/asym-left.webp').convert('RGBA')
for n, i in LEFT.items():
    im = piece(n)
    if not im: print('missing', n); continue
    r, c = divmod({'f_coffee': 16, 'o_clock': 22, 'o_postbox': 20, 'f_holo_menu': 14}[n], 4); a = np.asarray(old.crop((c * S, r * S, c * S + S, r * S + S)))[..., 3] > 60; ys = np.where(a.any(1))[0]
    put(left, i, 4, S, scaled(im, (np.ptp(ys) + 1) / im.height), ys.max() + 1)          # as high as the same piece facing right
save(left, 'asym-left.webp', 80)
boss = Image.open(root / 'art/bosses.webp').convert('RGBA')
for n, i in BOSS.items():
    im = piece(n)
    if im: put(boss, i, 4, 400, scaled(im, min(372 / im.width, 376 / im.height)), 390)
save(boss, 'bosses.webp', 80)

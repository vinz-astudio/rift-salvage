# python tools/build-hall.py <greenhouse picture, 2:3> [<repair base on white, square>]  (Pillow, numpy)
# Makes art/greenhouse.webp (1024 x 1536) and art/hall.webp, one strip of its floor that can be put in at the cut any number of times,
# so the factory grows longer. Nothing is drawn: the strip is the floor from the drain down to the front edge.
# The cut is the upper edge of the drain (styles.css: --cut), so every strip begins with a drain, and the joint needs no matching tiles.
# With a repair base: puts it into cell 8 of art/growth.webp.
import pathlib
import sys
import numpy as np
from PIL import Image

art = pathlib.Path(__file__).parent.parent / 'art'
W, H, STRIP = 1024, 1536, 560
DRAIN, FRONT = 877, 1408                   # upper edge of the drain; the last row above the front edge and the dock
TOP, BOTTOM = (417, 606), (403, 621)       # outer edges of the path right below the drain and at FRONT
SIDES = (56, 940)                          # inner edges of the pipe and of the cable, which run straight down
PLANTS, UP, FEATHER = 1325, (96, 900), 14  # from this row down plants cover the corners: outside UP the floor comes from higher up

room = Image.open(sys.argv[1]).convert('RGB').resize((W, H), Image.LANCZOS)
room.save(art / 'greenhouse.webp', quality=82, method=6)
px = np.asarray(room).astype(float)
floor = px[DRAIN:FRONT].copy()
# 1. The corners without plants. The step up is the one whose floor fits best beside them.
rows = np.arange(PLANTS, FRONT)
def misfit(step): return sum(np.abs(px[rows - step][:, x - 8:x + 8] - px[rows][:, x - 8:x + 8]).mean() for x in UP)
step = min(range(len(rows) + 4, 240), key=misfit)
x = np.arange(W)
side = np.clip(np.maximum(UP[0] - x, x - UP[1]) / FEATHER + .5, 0, 1)[None, :, None]
fade = np.clip((rows - PLANTS) / FEATHER, 0, 1)[:, None, None]
floor[rows - DRAIN] = px[rows] * (1 - side * fade) + px[rows - step] * side * fade
# 2. The path gets wider towards the front. Inside a strip it keeps the width it has at the drain, so the next strip goes on from it.
for i in range(len(floor)):
    k = i / (len(floor) - 1)
    here = [TOP[s] + (BOTTOM[s] - TOP[s]) * k for s in (0, 1)]
    at = np.interp(x, [0, SIDES[0], *TOP, SIDES[1], W - 1], [0, SIDES[0], *here, SIDES[1], W - 1])
    floor[i] = np.stack([np.interp(at, x, floor[i, :, c]) for c in range(3)], -1)
strip = Image.fromarray(np.clip(floor, 0, 255).astype('uint8')).resize((W, STRIP), Image.LANCZOS)
strip.save(art / 'hall.webp', quality=80, method=6)
print(f'cut {DRAIN / H * 100:.2f} %, strip {STRIP / H * 100:.2f} %, corners from {step} rows up')

if len(sys.argv) > 2:
    sheet = Image.open(art / 'growth.webp').convert('RGBA')
    cell = sheet.width // 3
    base = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float)
    # White outside the outline only: what can be reached from the border without crossing it.
    white = base.min(-1) > 236
    out = np.zeros(white.shape, bool)
    out[0], out[-1], out[:, 0], out[:, -1] = white[0], white[-1], white[:, 0], white[:, -1]
    while True:
        grown = out.copy()
        for axis in (0, 1):
            for by in (1, -1):
                grown |= np.roll(grown, by, axis) & white
        if (grown == out).all(): break
        out = grown
    alpha = Image.fromarray(((~out) * 255).astype('uint8'))
    im = Image.fromarray(base.astype('uint8')).convert('RGBA'); im.putalpha(alpha)
    im = im.crop(alpha.getbbox())
    # As wide as the stone base under the planters, on the same foot line.
    ref = sheet.crop((0, 0, cell, cell)).getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()
    im = im.convert('RGBa').resize((ref[2] - ref[0], round(im.height * (ref[2] - ref[0]) / im.width)), Image.LANCZOS).convert('RGBA')
    spot = Image.new('RGBA', (cell, cell)); spot.paste(im, (ref[0], ref[3] - im.height))
    sheet.paste(spot, (cell * 2, cell * 2))
    sheet.save(art / 'growth.webp', quality=92, alpha_quality=95, method=6)

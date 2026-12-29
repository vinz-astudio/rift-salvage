"""Packs art/rugs.webp from the rug sheets (2x2, each rug seen from straight above, on white).

python tools/pack-rugs.py docs/art/source/rugs

5 columns of 240 px cells. Rows 0-1: the flat picture of rug k, stretched to the whole cell (the game lays it on the
floor, so it has the true 2:1 angle in every turn). Rows 2-3: the same rug already laid on the floor, for cards and lists.
"""
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

S, COLS = 240, 5
src = pathlib.Path(sys.argv[1])
art = pathlib.Path(__file__).resolve().parents[1] / 'art'

# (sheet, quadrant 0-3, cells across, cells down), in the order of the rugs in data.js
RUGS = [('rugA', 0, 1, 1), ('rugA', 1, 1, 1), ('rugB', 0, 1, 2), ('rugB', 1, 1, 3), ('rugA', 2, 2, 2),
        ('rugB', 2, 2, 3), ('rugB', 3, 1, 4), ('rugA', 3, 2, 2), ('rugC', 1, 3, 3)]


def flat(sheet, quadrant):
    """The rug of one quadrant with the white around it cut away."""
    im = Image.open(src / f'{sheet}.png').convert('RGB')
    w, h = im.width // 2, im.height // 2
    x, y = quadrant % 2 * w, quadrant // 2 * h
    rgb = np.asarray(im.crop((x, y, x + w, y + h)))
    label, _ = ndimage.label(rgb.min(2) > 232)
    edge = set(label[0]) | set(label[-1]) | set(label[:, 0]) | set(label[:, -1])
    solid = ~np.isin(label, [n for n in edge if n])
    parts, n = ndimage.label(solid)
    size = ndimage.sum(solid, parts, range(1, n + 1))
    solid = np.isin(parts, [i + 1 for i, s in enumerate(size) if s > size.max() * .02])
    out = Image.fromarray(np.dstack([rgb, np.where(solid, 255, 0).astype(np.uint8)]), 'RGBA')
    return out.crop(out.getbbox())


def laid(tex, w, h):
    """The rug on the floor: across runs down-right, down runs down-left, one cell is 2 wide and 1 high."""
    big = S * 4
    k = (big - 24) / (2 * (w + h))                 # half the width of one cell, in pixels
    tw, th = tex.size
    x0 = (big - (w + h) * k * 2) / 2 + h * k * 2   # screen x of the back corner
    y0 = (big - (w + h) * k) / 2
    m = np.array([[2 * k * w / tw, -2 * k * h / th], [k * w / tw, k * h / th]])
    inv = np.linalg.inv(m)
    off = -inv @ np.array([x0, y0])
    data = (inv[0, 0], inv[0, 1], off[0], inv[1, 0], inv[1, 1], off[1])
    out = tex.convert('RGBa').transform((big, big), Image.AFFINE, data, Image.BICUBIC)
    return out.resize((S, S), Image.LANCZOS).convert('RGBA')


atlas = Image.new('RGBA', (COLS * S, 4 * S))
for i, (sheet, quadrant, w, h) in enumerate(RUGS):
    tex = flat(sheet, quadrant)
    at = (i % COLS * S, i // COLS * S)
    atlas.paste(tex.convert('RGBa').resize((S, S), Image.LANCZOS).convert('RGBA'), at)
    atlas.paste(laid(tex, w, h), (at[0], at[1] + 2 * S))
atlas.save(art / 'rugs.webp', quality=90, method=6)
print('rugs.webp', (art / 'rugs.webp').stat().st_size)

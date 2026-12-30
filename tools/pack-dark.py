"""Pack the dark-cuisine decorations from their generated 2x2 sheets into the game atlases.
Run from the repository root: python tools/pack-dark.py docs/art/source/iso/dark-decor
Sources are read only; one scale per piece, never stretched. Re-running gives the same atlases."""
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, ART = pathlib.Path(sys.argv[1]), pathlib.Path('art')
S, FOOT_Y = 240, 232


def cut(im):
    """White backdrop (connected to the edge) to transparency, with the white taken out of the rim."""
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    dist = np.linalg.norm(255 - rgb, axis=2)
    lab, _ = nd.label(dist < 28)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, edge[edge > 0])
    alpha = np.where(bg, 0.0, 1.0)
    band = nd.binary_dilation(bg) & ~bg
    alpha[band] = np.clip(dist[band] / 95, .15, 1)
    out = rgb.copy()
    a = np.maximum(alpha[band], .15)[:, None]
    out[band] = np.clip((rgb[band] - 255 * (1 - a)) / a, 0, 255)
    rgba = np.dstack([out, alpha * 255]).round().astype(np.uint8)
    lab, _ = nd.label(rgba[..., 3] > 30)
    keep = np.bincount(lab.ravel()) >= 60
    keep[0] = False
    rgba[..., 3] *= keep[lab]
    ys, xs = np.where(rgba[..., 3] > 20)
    return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


def quarters(name):
    im = Image.open(SRC / name).convert('RGB')
    w, h = im.size
    x, y = w // 2, h // 2
    return [im.crop(b) for b in ((0, 0, x, y), (x, 0, w, y), (0, y, x, h), (x, y, w, h))]


def resize(im, k):
    return im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')


def cells(views, height):
    """The same scale for every view of a piece, standing on the same foot line."""
    k = min(height / max(i.height for i in views), 224 / max(i.width for i in views))
    out = []
    for im in views:
        s = resize(im, k)
        c = Image.new('RGBA', (S, S))
        c.paste(s, ((S - s.width) // 2, FOOT_Y - s.height))
        out.append(c)
    return out


def atlas(name, rows):
    """The atlas, grown downwards to `rows` rows of four."""
    old = Image.open(ART / name).convert('RGBA')
    new = Image.new('RGBA', (old.width, max(old.height, rows * S)))
    new.paste(old, (0, 0))
    return new


def put(sheet, i, im):
    sheet.paste(im, (i % 4 * S, i // 4 * S))


details, left, back = atlas('details.webp', 23), atlas('asym-left.webp', 7), atlas('asym-back.webp', 4)

# Symmetrical pieces: a front and a back, the game mirrors them for the other two directions.
tl, tr, bl, br = [cut(q) for q in quarters('sheet-pair.png')]
# The candelabra's back is its own sheet: the same diagonal with the short candle at the other end, so no two turns look alike.
candle = [cut(q) for q in quarters('sheet-candle3.png')]
for pair, height, views in ((76, 168, (candle[0], candle[2])), (82, 206, (tr, br))):
    f, b = cells(views, height)
    put(details, pair, f)
    put(details, pair + 1, b)
altar_front = cells((tr, br), 206)[0]

# Four real views. Sheet order: front down-right, front down-left, back (front up-right), back (front up-left).
for sheet, pair, n_left, n_back, height in (('sample-b2.png', 78, 20, 10, 176), ('sheet-skull.png', 80, 21, 11, 168),
                                            ('sheet-barrel4.png', 84, 22, 12, 176), ('sheet-toxic5.png', 86, 23, 13, 188),
                                            ('sheet-mist4.png', 88, 24, 14, 218)):
    fr, fl, up_right, up_left = cells([cut(q) for q in quarters(sheet)], height)
    put(details, pair, fr)
    put(details, pair + 1, up_left)
    put(left, n_left, fl)
    put(back, n_back, up_right)

details.save(ART / 'details.webp', quality=93, method=6)
left.save(ART / 'asym-left.webp', quality=94, method=6)
back.save(ART / 'asym-back.webp', quality=94, method=6)

# Wall decorations: cells 13 to 15 of the 4 x 4 wall atlas, flat front views.
wall = Image.open(ART / 'wallart.png').convert('RGBA')
for i, q in zip((13, 14, 15), quarters('sheet-wall.png')):
    im = cut(q)
    im = resize(im, 184 / max(im.size))
    c = Image.new('RGBA', (200, 200))
    c.paste(im, ((200 - im.width) // 2, (200 - im.height) // 2))
    wall.paste(c, (i % 4 * 200, i // 4 * 200))
wall.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(ART / 'wallart.png', optimize=True)

# The collection picture of the ultra-rare altar: cell 18 of rare.webp (5 x 4 of 200).
rare = Image.open(ART / 'rare.webp').convert('RGBA')
im = altar_front.crop(altar_front.getbbox())
im = resize(im, 184 / max(im.size))
c = Image.new('RGBA', (200, 200))
c.paste(im, ((200 - im.width) // 2, (200 - im.height) // 2))
rare.paste(c, (18 % 5 * 200, 18 // 5 * 200))
rare.save(ART / 'rare.webp', quality=93, method=6)

for name in ('details.webp', 'asym-left.webp', 'asym-back.webp', 'wallart.png', 'rare.webp'):
    print(name, Image.open(ART / name).size, (ART / name).stat().st_size)
for name, i in (('f_dark_candles', 76), ('f_specimen_jar', 78), ('f_incense_skull', 80), ('f_abyss_altar', 82)):
    box = details.crop((i % 4 * S, i // 4 * S, i % 4 * S + S, i // 4 * S + S)).getchannel('A').point(lambda a: 255 if a > 60 else 0).getbbox()
    print(name, 'FURN_BOX', [int(v / 2.4) for v in box])

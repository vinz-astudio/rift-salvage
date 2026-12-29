"""Pack batch 1 (counter, gas range, holo menu) from agy/Codex 2x2 sheets into the game atlases.
Run from the repository root. Sources are read only; one scale per piece, never stretched."""
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = pathlib.Path(sys.argv[1])          # folder holding the sheets
S, FOOT_Y, MAX_W, MAX_H = 240, 228, 224, 214


def cut(im, glow=False):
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
    if glow:   # the light beam was painted over white: give it back its transparency
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        beam = (g > 225) & (b > 225) & (r > 60) & (r < 235) & ~bg
        t = np.clip((255 - r[beam]) / 215, .12, 1)
        out[beam] = np.clip((rgb[beam] - 255 * (1 - t[:, None])) / t[:, None], 0, 255)
        alpha[beam] = t
    rgba = np.dstack([out, alpha * 255]).round().astype(np.uint8)
    lab, n = nd.label(rgba[..., 3] > 30)
    keep = np.bincount(lab.ravel()) >= 60
    keep[0] = False
    rgba[..., 3] *= keep[lab]
    ys, xs = np.where(rgba[..., 3] > 20)
    return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


def quarters(name, split_left=None, split_right=None):
    im = Image.open(SRC / name).convert('RGB')
    w, h = im.size
    x, l, r = w // 2, split_left or h // 2, split_right or h // 2
    return {'FR': im.crop((0, 0, x, l)), 'FL': im.crop((x, 0, w, r)),
            'BR': im.crop((0, l, x, h)), 'BL': im.crop((x, r, w, h))}


def cell(im, k):
    s = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
    c = Image.new('RGBA', (S, S))
    c.paste(s, ((S - s.width) // 2, FOOT_Y - s.height))
    return c


def common(ims):
    k = min(MAX_W / max(i.width for i in ims.values()), MAX_H / max(i.height for i in ims.values()))
    return {d: cell(i, k) for d, i in ims.items()}


counter = {d: cut(i) for d, i in quarters('f_counter_4dir_v2_1798526194418.jpg', 502, 512).items()}
patch = cut(Image.open(SRC / 'codex_counter_fr_patch_v1.png'))
body = np.median([counter[d].width for d in ('FL', 'BR', 'BL')])   # the FR patch is a separate picture: same body width
counter['FR'] = patch.resize((round(body), round(patch.height * body / patch.width)), Image.LANCZOS)
def base_width(im):
    # width of the lower part of the body: the chimney and the pan do not count
    a = np.asarray(im)[int(im.height * .65):, :, 3]
    xs = np.where(a.max(axis=0) > 20)[0]
    return xs[-1] - xs[0] + 1


def stove():
    # front views from a second sheet drawn on a 2:1 blockout (the oven hinge of the left-facing one was copied over
    # from the other by hand), at the body width of the back views
    views = {d: cut(i) for d, i in quarters('codex_gas_range_4dir_v5.png').items()}
    two = Image.open(SRC / 'gas_front_2to1_hinge.png').convert('RGB')
    body = np.median([base_width(views[d]) for d in ('BR', 'BL')])
    for d, box in (('FR', (0, 0, two.width // 2, two.height)), ('FL', (two.width // 2, 0, two.width, two.height))):
        im = cut(two.crop(box))
        k = body / base_width(im)
        views[d] = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    return views


pieces = {
    'f_counter': common(counter),
    'f_gas_range': common(stove()),
    'f_holo_menu': common({d: cut(i, glow=True) for d, i in quarters('codex_holo_menu_4dir_v3.png').items()}),
}

# direction -> (atlas, cell). Native pictures of each direction: see drawFurn4 in iso-scene.js.
WHERE = {
    'f_counter': {'FR': ('outdoor.png', 0), 'FL': ('asym-left.webp', 0), 'BR': ('asym-back.webp', 0), 'BL': ('outdoor.png', 1)},
    'f_gas_range': {'FR': ('details.webp', 24), 'FL': ('asym-left.webp', 7), 'BR': ('details.webp', 25), 'BL': ('asym-back.webp', 1)},
    'f_holo_menu': {'FR': ('details.webp', 14), 'FL': ('asym-left.webp', 3), 'BR': ('details.webp', 15), 'BL': ('asym-back.webp', 2)},
}
atlases = {}
for piece, dirs in WHERE.items():
    for d, (name, i) in dirs.items():
        a = atlases.setdefault(name, Image.open(pathlib.Path('art') / name).convert('RGBA'))
        a.paste(pieces[piece][d], (i % 4 * S, i // 4 * S))
for name, a in atlases.items():
    path = pathlib.Path('art') / name
    if name.endswith('.png'):
        a.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)
    else:
        a.save(path, quality=91, method=6)
    print(name, path.stat().st_size)

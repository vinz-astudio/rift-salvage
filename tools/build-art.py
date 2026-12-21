# python tools/build-art.py [source-folder]  (Pillow, numpy, scipy)
# Cuts the generated sheets into game art. Cell order and sizes: docs/art/style-card.md.
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = pathlib.Path(__file__).parent.parent
SRC = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'docs/art/source/iso'
OUT = ROOT / 'art'


def source(name):
    return next((p for p in (SRC / (name + ext) for ext in ('.png', '.jpg')) if p.exists()), None)


def save(img, name):
    """256 colours with soft alpha. Keeps the phone download small."""
    img.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT / name, optimize=True)


def key(img, green):
    """Alpha from the flat backdrop, with its colour removed from the soft edge."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = g - np.maximum(r, b) if green else np.minimum(r, b) - g
    alpha = np.clip(1 - (spill - 40) / 130, 0, 1)
    # Only backdrop connected to the border, or large enclosed gaps, may turn transparent.
    lab, n = nd.label(alpha < .98)
    size = nd.sum_labels(np.ones_like(lab), lab, np.arange(n + 1))
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    keep = np.array([i in edge or size[i] > 60 for i in range(n + 1)])
    keep[0] = False
    alpha = np.where(keep[lab], alpha, 1)
    over = np.clip(spill, 0, None) * (nd.binary_dilation(alpha < .98, iterations=3))
    if green:
        a[..., 1] = g - over
    else:
        a[..., 0], a[..., 2] = r - over, b - over
    return np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8)


def resize(rgba, w, h):
    """Smooth resize on premultiplied colour, so no backdrop fringe returns."""
    f = rgba.astype(np.float32) / 255
    f[..., :3] *= f[..., 3:]
    ch = [np.asarray(Image.fromarray(f[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]
    f = np.dstack(ch).clip(0, 1)
    f[..., :3] = np.where(f[..., 3:] > .004, f[..., :3] / np.maximum(f[..., 3:], .004), 0)
    return Image.fromarray((f.clip(0, 1) * 255).round().astype(np.uint8), 'RGBA')


def cells(name, cols, rows, green):
    rgba = key(Image.open(source(name)), green)
    h, w = rgba.shape[:2]
    out = []
    for n in range(cols * rows):
        x0, x1 = round(w * (n % cols) / cols), round(w * (n % cols + 1) / cols)
        y0, y1 = round(h * (n // cols) / rows), round(h * (n // cols + 1) / rows)
        c = rgba[y0:y1, x0:x1].copy()
        lab, k = nd.label(c[..., 3] > 40)
        size = nd.sum_labels(np.ones_like(lab), lab, np.arange(k + 1))
        c[..., 3] = np.where((lab > 0) & (size[lab] < 25), 0, c[..., 3])
        ys, xs = np.where(c[..., 3] > 40)
        out.append(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return out


def people():
    # Rows: front 0-7, back 0-7, front 8-15, back 8-15. Feet stand on y = CELL - 4.
    names = [n for n in ('front', 'back', 'front2', 'back2') if source(n)]
    cell, atlas = 200, Image.new('RGBA', (200 * 8, 200 * len(names)))
    for row, name in enumerate(names):
        figs = cells(name, 4, 2, True)
        ref = np.median([f.shape[0] for f in figs])
        for i, f in enumerate(figs):
            s = 172 / ref * (.82 if row < 2 and i == 6 else 1)
            s = min(s, 190 / f.shape[0], 180 / f.shape[1])
            im = resize(f, round(f.shape[1] * s), round(f.shape[0] * s))
            foot = np.asarray(im)[-max(4, im.height // 12):, :, 3] > 40
            xs = np.where(foot.any(0))[0]
            x = round(100 - (xs.min() + xs.max()) / 2)
            assert 0 <= x and x + im.width <= cell, (name, i, x, im.size)
            atlas.alpha_composite(im, (i * cell + x, row * cell + cell - 4 - im.height))
    save(atlas, 'people.png')


# (sheet, cell, drawn width in scene units), in data.js FURNITURE order, then bowl and backpack.
# A floor tile is 100 x 50.
FURN = [('furn', 0, 96), ('furn', 1, 92), ('furn', 2, 90), ('furn', 3, 98), ('furn', 4, 62), ('furn', 5, 84),
        ('furn2', 0, 84), ('furn2', 1, 70), ('furn', 7, 60), ('furn', 8, 76), ('furn2', 2, 66), ('furn', 6, 78),
        ('furn2', 3, 86), ('furn', 10, 72), ('furn2', 4, 88), ('furn2', 5, 84), ('furn2', 6, 74), ('furn', 9, 106),
        ('furn', 11, 52), ('furn2', 7, 64)]


def v9_items():
    # Until sheet 2 exists, its items keep their v9 sprites, in the same cell order.
    old = np.asarray(Image.open(source('old-furn')).convert('RGBA'))
    out = []
    for n in (6, 7, 10, 12, 14, 15, 16, 19):
        c = old[n // 5 * 96:(n // 5 + 1) * 96, n % 5 * 96:(n % 5 + 1) * 96]
        ys, xs = np.where(c[..., 3] > 0)
        out.append(c[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return out


def fitted(f, size):
    s = size / max(f.shape[:2])
    return resize(f, max(1, round(f.shape[1] * s)), max(1, round(f.shape[0] * s)))


def furniture():
    sheets = {'furn': cells('furn', 4, 3, False), 'furn2': cells('furn2', 4, 2, False) if source('furn2') else v9_items()}
    cell, small = 240, 96
    atlas, icons = Image.new('RGBA', (cell * 5, cell * 4)), Image.new('RGBA', (small * 5, small * 4))
    for n, (sheet, i, width) in enumerate(FURN):
        f = sheets[sheet][i]
        s = min(width * 1.5 / f.shape[1], 232 / f.shape[0])
        im = resize(f, round(f.shape[1] * s), round(f.shape[0] * s))
        atlas.alpha_composite(im, (n % 5 * cell + (cell - im.width) // 2, n // 5 * cell + cell - 3 - im.height))
        ic = fitted(f, small - 6)
        icons.alpha_composite(ic, (n % 5 * small + (small - ic.width) // 2, n // 5 * small + (small - ic.height) // 2))
    save(atlas, 'furn.png')
    save(icons, 'furn-icons.png')


def interface():
    size, atlas = 96, Image.new('RGBA', (96 * 4, 96 * 4))
    for n, f in enumerate(cells('icons', 4, 4, False) if source('icons') else []):
        ic = fitted(f, size - 6)
        atlas.alpha_composite(ic, (n % 4 * size + (size - ic.width) // 2, n // 4 * size + (size - ic.height) // 2))
    if source('icons'):
        save(atlas, 'icons.png')
    cover = Image.open(source('cover')).convert('RGB')
    w, h = cover.size
    cw, ch = min(w, h * 9 // 16), min(h, w * 16 // 9)
    cover.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((810, 1440), Image.LANCZOS).save(OUT / 'cover.jpg', quality=86)
    app = Image.open(source('app')).convert('RGB')
    for px in (192, 512):
        app.resize((px, px), Image.LANCZOS).save(ROOT / f'icon-{px}.png', optimize=True)


def scene():
    """Background plus an exact 8 x 6 tile floor painted inside the plain floor area."""
    w, h, k = 1152, 1728, 2          # output size and drawing oversample
    z = 1.5 * k                      # drawing pixels per scene unit
    out = Image.open(source('bg')).convert('RGB').resize((w, h), Image.LANCZOS).convert('RGBA')
    at = lambda gx, gy: ((334 + (gx - gy) * 50) * z, (505 + (gx + gy) * 25) * z)
    rng = np.random.default_rng(4)

    def paint(draw):
        layer = Image.new('RGBA', (w * k, h * k))
        draw(ImageDraw.Draw(layer))
        out.alpha_composite(layer.resize((w, h), Image.LANCZOS))

    def floor(d):
        plates, cracked = {(2, 4), (6, 1), (0, 5)}, {(4, 2), (7, 4), (1, 1), (5, 5)}
        for gy in range(6):
            for gx in range(8):
                q = [at(gx, gy), at(gx + 1, gy), at(gx + 1, gy + 1), at(gx, gy + 1)]
                base = (110, 174, 164) if (gx + gy) % 2 else (240, 230, 208)
                if (gx, gy) in plates:
                    base = (150, 156, 156)
                d.polygon(q, fill=tuple(int(v + rng.integers(-5, 6)) for v in base) + (255,))
                d.line(q + q[:1], fill=(94, 78, 70, 120), width=3)
                if (gx, gy) in plates:
                    for u, v in ((.14, .14), (.86, .14), (.86, .86), (.14, .86)):
                        x, y = at(gx + u, gy + v)
                        d.ellipse((x - 7, y - 4.5, x + 7, y + 4.5), fill=(92, 96, 98, 255))
                if (gx, gy) in cracked:
                    pts = [at(gx + .1 + t * .2, gy + .5 + rng.uniform(-.22, .22)) for t in range(5)]
                    d.line(pts, fill=(104, 84, 74, 190), width=4, joint='curve')

    def mat(d):
        for x0, x1, col in ((8.42, 9.12, '#c9604a'), (8.52, 9.02, '#efb35c'), (8.6, 8.94, '#c9604a')):
            e = x0 - 8.42
            q = [at(x0, 3.0 + e), at(x1, 3.0 + e), at(x1, 4.0 - e), at(x0, 4.0 - e)]
            d.polygon(q, fill=col)
            if e == 0:
                d.line(q + q[:1], fill='#4a2c22', width=6, joint='curve')

    paint(floor)
    for depth, alpha in ((.5, 22), (.28, 26), (.12, 30)):   # soft shade along both walls
        paint(lambda d: d.polygon([at(0, 0), at(8, 0), at(8, depth), at(depth, depth), at(depth, 6), at(0, 6)], fill=(70, 40, 40, alpha)))
    paint(mat)
    out.convert('RGB').save(OUT / 'town.jpg', quality=85, optimize=True)


if __name__ == '__main__':
    people()
    furniture()
    scene()
    interface()

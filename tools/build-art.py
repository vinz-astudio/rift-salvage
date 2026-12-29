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
    keep = np.array([i in edge or size[i] > 16 for i in range(n + 1)])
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


def sitting():
    # Guests 1, 2, 3, 4, 14 on an unseen stool. Row 0 front, row 1 back. Feet stand on y = CELL - 4.
    # Heads are matched to the standing figures, so nobody changes size when sitting down.
    cell, atlas = 200, Image.new('RGBA', (200 * 5, 200 * 2))
    stand = np.asarray(Image.open(OUT / 'people.png').convert('RGBA'))
    head = lambda a: np.percentile([np.ptp(np.where(r)[0]) for r in a[: a.shape[0] * 2 // 5, :, 3] > 60 if r.any()], 90)
    ratios = []
    figs = whole('sit', 5, 2, True)
    for n, f in enumerate(figs):
        who, row = (1, 2, 3, 4, 14)[n % 5], n // 5
        c = stand[(who // 8 * 2 + row) * cell:(who // 8 * 2 + row + 1) * cell, who % 8 * cell:(who % 8 + 1) * cell]
        ys = np.where(c[..., 3].any(1))[0]
        ratios.append(head(c[ys[0]:ys[-1] + 1]) / head(f))
    s = float(np.median(ratios))
    print('sitting scale', round(s, 3), 'spread', round(min(ratios), 3), round(max(ratios), 3))
    for n, f in enumerate(figs):
        im = resize(f, round(f.shape[1] * s), round(f.shape[0] * s))
        top = np.asarray(im)[: im.height * 2 // 5, :, 3] > 60      # centre on the head, the body leans over the seat
        xs = np.where(top.any(0))[0]
        x = round(100 - (xs.min() + xs.max()) / 2)
        assert 0 <= x and x + im.width <= cell and im.height <= 194, (n, x, im.size)
        atlas.alpha_composite(im, (n % 5 * cell + x, n // 5 * cell + cell - 4 - im.height))
    save(atlas, 'sit.png')


def acting():
    # Column 0 chef cooking, 1-5 the sitting guests eating. Each pose is laid exactly over its resting pose:
    # same head size, same middle of the head, same ground line.
    cell, atlas = 200, Image.new('RGBA', (200 * 6, 200 * 2))
    people, sit = (np.asarray(Image.open(OUT / f).convert('RGBA')) for f in ('people.png', 'sit.png'))

    def skull(a):   # width and middle of the solid mass in the upper part, thin things like chopsticks do not count
        solid = nd.binary_opening(a[..., 3] > 60, iterations=max(2, a.shape[0] // 28))
        ys = np.where(solid.any(1))[0]
        band = solid[ys[0] + (ys[-1] - ys[0]) // 8: ys[0] + (ys[-1] - ys[0]) * 2 // 5]
        runs = [np.where(r)[0] for r in band if r.any()]
        return np.median([x[-1] - x[0] for x in runs]), np.median([(x[-1] + x[0]) / 2 for x in runs])

    figs = whole('act', 6, 2, True)
    rest = []
    for n in range(12):
        col, row = n % 6, n // 6
        sheet, x = (people, 0) if col == 0 else (sit, (col - 1) * cell)
        rest.append(sheet[row * cell:(row + 1) * cell, x:x + cell])
    ratios = [skull(rest[n])[0] / skull(f)[0] for n, f in enumerate(figs)]
    s = float(np.median(ratios))
    print('acting scale', round(s, 3), 'spread', round(min(ratios), 3), round(max(ratios), 3))
    for n, f in enumerate(figs):
        im = resize(f, round(f.shape[1] * s), round(f.shape[0] * s))
        x = round(skull(rest[n])[1] - skull(np.asarray(im))[1])
        x = min(max(x, 1), cell - 1 - im.width)
        atlas.alpha_composite(im, (n % 6 * cell + x, n // 6 * cell + cell - 4 - im.height))
    save(atlas, 'act.png')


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


def whole(name, cols, rows, green):
    """Like cells(), for sheets whose items reach past the grid: every shape goes to the cell that holds its centre."""
    rgba = key(Image.open(source(name)), green)
    h, w = rgba.shape[:2]
    lab, k = nd.label(rgba[..., 3] > 40)
    ids = np.arange(1, k + 1)
    size, mid, box = nd.sum_labels(np.ones_like(lab), lab, ids), nd.center_of_mass(lab > 0, lab, ids), nd.find_objects(lab)
    groups = [[] for _ in range(cols * rows)]
    for i in range(k):
        if size[i] >= 25:
            assert box[i][1].stop - box[i][1].start < w / cols * 1.2, 'two items touch'
            groups[int(mid[i][0] * rows / h) * cols + int(mid[i][1] * cols / w)].append(i)
    out = []
    for g in groups:
        y0, y1 = min(box[i][0].start for i in g), max(box[i][0].stop for i in g)
        x0, x1 = min(box[i][1].start for i in g), max(box[i][1].stop for i in g)
        near = nd.binary_dilation(np.isin(lab[y0:y1, x0:x1], np.array(g) + 1), iterations=2)
        c = rgba[y0:y1, x0:x1].copy()
        c[..., 3] = np.where(near, c[..., 3], 0)
        out.append(c)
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


def adventure():
    # Order: FOES, places and LANDS props in adventure.js.
    for name, cols, rows, cell in (('advfoes', 4, 2, 300), ('advprops', 4, 3, 120), ('advcamp', 4, 1, 300)):
        atlas = Image.new('RGBA', (cell * cols, cell * rows))
        for n, f in enumerate(whole(name, cols, rows, False)):
            im = fitted(f, round(cell * .95))
            atlas.alpha_composite(im, (n % cols * cell + (cell - im.width) // 2, n // cols * cell + cell - round(cell * .03) - im.height))
        save(atlas, name + '.png')


def interface():
    size, atlas = 96, Image.new('RGBA', (96 * 4, 96 * 4))
    foes = Image.new('RGBA', (300 * 4, 300))      # the first icon row again, large, for the catch ring
    for n, f in enumerate(whole('icons', 4, 4, False) if source('icons') else []):
        if n < 4:
            big = fitted(f, 288)
            foes.alpha_composite(big, (n * 300 + (300 - big.width) // 2, (300 - big.height) // 2))
        ic = fitted(f, size - 6)
        atlas.alpha_composite(ic, (n % 4 * size + (size - ic.width) // 2, n // 4 * size + (size - ic.height) // 2))
    if source('icons'):
        save(atlas, 'icons.png')
        save(foes, 'foes.png')
    cover = Image.open(source('cover')).convert('RGB')
    w, h = cover.size
    cw, ch = min(w, h * 9 // 16), min(h, w * 16 // 9)
    cover.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((810, 1440), Image.LANCZOS).save(OUT / 'cover.jpg', quality=86)
    app = Image.open(source('app')).convert('RGB')
    for px in (192, 512):
        app.resize((px, px), Image.LANCZOS).save(ROOT / f'icon-{px}.png', optimize=True)


def strips():
    """Both walls of the painted diner, unwrapped flat: 100 x 382 px per tile."""
    bg = Image.open(source('bg')).convert('RGB')
    k, high = bg.width / 768, 191
    at = lambda gx, gy, dz: ((334 + (gx - gy) * 50) * k, (505 + (gx + gy) * 25 - dz) * k)

    def strip(a, b, tiles):
        w, h = tiles * 100, high * 2
        (x0, y0), (x1, y1), (x2, y2) = at(*a, high), at(*b, high), at(*a, 0)
        flat = bg.transform((w, h), Image.Transform.AFFINE, ((x1 - x0) / w, (x2 - x0) / h, x0, (y1 - y0) / w, (y2 - y0) / h, y0), Image.BICUBIC)
        return np.asarray(flat).astype(float)

    return strip((0, 6), (0, 0), 6), strip((0, 0), (8, 0), 8)


def painted_wall_items():
    # Until the decoration sheet exists: the two windows and the neon sign already painted on the walls.
    left, right = strips()

    def window(img, box):
        x0, y0, x1, y1 = box
        mask = Image.new('L', ((x1 - x0) * 4, (y1 - y0) * 4))
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), 26 * 4, fill=255)
        return np.dstack([img[y0:y1, x0:x1], np.asarray(mask.resize((x1 - x0, y1 - y0), Image.LANCZOS))]).clip(0, 255).astype(np.uint8)

    neon = left[92:300, 402:578]
    wall = np.median(left[300:360, 440:490].reshape(-1, 3), 0)
    alpha = np.clip((np.abs(neon - wall).max(2) - 26) / 46, 0, 1)
    solid = nd.binary_fill_holes(nd.binary_closing(alpha > .5, iterations=2))
    alpha = np.maximum(alpha, nd.gaussian_filter(solid.astype(float), .8) * (np.indices(solid.shape)[0] > 88))
    return {0: window(right, (511, 111, 684, 266)), 2: window(left, (137, 134, 310, 252)), 7: np.dstack([neon, alpha * 255]).clip(0, 255).astype(np.uint8)}


def wall_items():
    # Order: data.js WALL_ITEMS. Flat front views, centred, wide items fill the cell width.
    # The fourth row holds what is given as a prize (w_puffer, from the sheet of the fun week): kept as it is in the file.
    cell, atlas = 200, Image.new('RGBA', (200 * 4, 200 * 4))
    atlas.paste(Image.open(OUT / 'wallart.png').convert('RGBA').crop((0, 600, 800, 800)), (0, 600))
    for n, f in enumerate(cells('wallart', 4, 3, False)) if source('wallart') else painted_wall_items().items():
        im = fitted(f, cell - 8)
        atlas.alpha_composite(im, (n % 4 * cell + (cell - im.width) // 2, n // 4 * cell + (cell - im.height) // 2))
    save(atlas, 'wallart.png')


def plate():
    if source('plate'):
        return Image.open(source('plate')).convert('RGB')
    # Until the empty plate exists: cover the painted diner and road with sand blended from both sides, row by row.
    bg = np.asarray(Image.open(source('bg')).convert('RGB').resize((768, 1152), Image.LANCZOS)).astype(float)
    mask = Image.new('L', (768, 1152))
    ImageDraw.Draw(mask).polygon([(20, 455), (334, 306), (752, 508), (768, 640), (768, 950), (434, 1118), (0, 900), (0, 640), (20, 620)], fill=255)
    hole = nd.binary_dilation(np.asarray(mask) > 0, iterations=4)
    sand, deep = np.array([236., 172, 104]), np.array([224., 154, 90])
    out = bg.copy()
    for y in range(1152):
        xs = np.where(hole[y])[0]
        if not len(xs):
            continue
        a, b = xs[0], xs[-1]
        t = np.clip((y - 330) / 600, 0, 1)
        base = sand * (1 - t) + deep * t
        l = bg[y, max(0, a - 14):a].mean(0) if a > 14 else base
        r = bg[y, b + 1:b + 15].mean(0) if b < 752 else base
        u = np.linspace(0, 1, b - a + 1)[:, None]
        near = np.clip(1 - np.minimum(u, 1 - u) * 5, 0, 1)
        out[y, a:b + 1] = (l * (1 - u) + r * u) * near + base * (1 - near)
    soft = nd.gaussian_filter(out, (5, 5, 0))
    blend = nd.gaussian_filter(hole.astype(float), 3)[..., None]
    return Image.fromarray((soft * blend + bg * (1 - blend)).clip(0, 255).astype(np.uint8))


def scene():
    """Landscape plate, and both walls of the painted diner unwrapped into flat strips (100 px per tile)."""
    plate().resize((1152, 1728), Image.LANCZOS).save(OUT / 'plate.jpg', quality=85, optimize=True)
    high = 191
    left, right = strips()
    ratio = np.median(right.reshape(-1, 3), 0) / np.median(left.reshape(-1, 3), 0)
    out = np.zeros((high * 2 * 4, 800, 3))
    for row, part in enumerate((left, right, left * ratio, right / ratio)):   # last two: relit for the other wall
        out[row * high * 2:(row + 1) * high * 2, :part.shape[1]] = part
    print('wall light ratio', ratio.round(2))
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(OUT / 'walls.jpg', quality=88, optimize=True)


def lifting():
    """lift.webp: the figures of people.png in the same order, both hands together above the head like a shelf. Cell 240, feet on y = 236, every figure as big as the standing one.
    Prints HANDS for iso-scene.js: the middle and the top of the palms, from the foot point."""
    people, cell, hands = np.asarray(Image.open(OUT / 'people.png').convert('RGBA')).astype(float), 240, []
    atlas = Image.new('RGBA', (cell * 8, cell * 4))
    for row, name in enumerate(('lift-front', 'lift-back', 'lift-front2', 'lift-back2')):
        for i, f in enumerate(cells(name, 4, 2, True)):
            base = np.zeros((cell, cell, 4)); base[40:, 20:220] = people[row * 200:row * 200 + 200, i * 200:i * 200 + 200]
            best = None
            for s in np.arange(.3, .56, .01):
                w, h = round(f.shape[1] * s), round(f.shape[0] * s)
                if h > 234 or w > 236: continue
                im = np.asarray(resize(f, w, h)).astype(float)
                for x in range(max(0, 120 - w // 2 - 14), min(cell - w, 120 - w // 2 + 14) + 1, 2):
                    on = np.zeros((cell, cell, 4)); on[236 - h:236, x:x + w] = im
                    on[..., :3] *= on[..., 3:] / 255; b = base.copy(); b[..., :3] *= b[..., 3:] / 255
                    d = np.abs(on - b)[70:236, 72:168].mean()          # head and body; the arms are left out
                    if best is None or d < best[0]: best = (d, s, x, w, h)
            _, s, x, w, h = best
            im = np.asarray(resize(f, w, h)).astype(float)          # as muted and as light as the standing figure
            tone = lambda q: (lambda c: ((c.max(1) - c.min(1)).mean(), c.mean()))(q[q[..., 3] > 200][:, :3])
            (sat, light), (sat0, light0) = tone(im), tone(base); grey = im[..., :3].mean(-1, keepdims=True)
            im[..., :3] = ((grey + (im[..., :3] - grey) * sat0 / sat) * light0 / light).clip(0, 255)
            im = Image.fromarray(im.round().astype(np.uint8), 'RGBA'); atlas.alpha_composite(im, (i * cell + x, row * cell + 236 - h))
            m = np.asarray(im)[..., 3] > 100; m = np.pad(m, ((236 - h, 4), (x, cell - x - w)))
            # The palms are the pale or dark line under which the green shows, level and near the middle: the height most columns there share.
            cols = range(90, 151); tops = np.array([np.argmax(m[:, k]) for k in cols]); y = int(np.median(tops))
            if row == 0 and i == 0: y = 236 - round(338 * s)       # the cook's hat stands higher than the hands before it: measured on the sheet
            at = [k for k, v in zip(cols, tops) if abs(v - y) < 5] or [x + w // 2]
            hands.append([round((min(at) + max(at)) / 2 - 120), y - 236])
            print(name, i, 'scale', round(s, 3), 'fit', round(best[0], 1), 'palms', min(at), max(at), y)
    atlas.save(OUT / 'lift.webp', quality=88, method=6, alpha_quality=95)
    print('HANDS =', hands)
    return hands


if __name__ == '__main__':
    people()
    sitting()
    acting()
    lifting()
    furniture()
    scene()
    wall_items()
    adventure()
    interface()

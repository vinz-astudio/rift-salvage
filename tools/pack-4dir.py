"""Pack repainted furniture from 2x2 sheets into the game atlases.
Run from the repository root. Sources are read only; one scale per piece, never stretched."""
import pathlib
import re
import sys

import numpy as np
from PIL import Image, ImageEnhance
from scipy import ndimage as nd

SRC = pathlib.Path(sys.argv[1])          # folder holding the sheets
S, FOOT_Y, MAX_W, MAX_H = 240, 228, 224, 214


def board_of(rgb):
    """The hologram board: the largest solid cyan area, logo included."""
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    lab, _ = nd.label((r < 90) & (g > 185) & (b > 185))
    n = np.bincount(lab.ravel())
    n[0] = 0
    return nd.binary_fill_holes(nd.binary_closing(lab == n.argmax(), iterations=2))


def edges(mask):
    """A board stands upright: left x, right x, the slanted top edge (slope, offset) and the height."""
    xs = np.where(mask.any(axis=0))[0]
    mid = np.arange(int(np.percentile(xs, 15)), int(np.percentile(xs, 85)))
    top = mask[:, mid].argmax(axis=0)
    height = np.median(mask[:, mid].sum(axis=0))
    return xs[0], xs[-1], np.polyfit(mid, top, 1), height


DRAWN_SLANT = -.31     # how much the bowl of the front-right drawing already leans (screen rise per pixel)


def logo_of(rgb, mask):
    """The white picture on a board: every light shape inside the frame except the four corner marks."""
    x0, x1, top, h = edges(mask)
    lab, n = nd.label(nd.binary_erosion(mask, iterations=13) & (rgb[..., 0] > 45))
    keep = np.zeros_like(mask)
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        u, v = (xs.mean() - x0) / (x1 - x0), (ys.mean() - np.polyval(top, xs.mean())) / h
        frame = xs.max() - xs.min() > .7 * (x1 - x0) or ys.max() - ys.min() > .7 * h
        if not frame and not (abs(u - .5) > .28 and abs(v - .5) > .28):
            keep[ys, xs] = True
    return nd.binary_dilation(keep, iterations=3)


def same_logo(views):
    """One logo for every direction, taken from the front-right board and leaning with each board. The two front
    views show it as it is; the two back views show it mirrored, as a see-through board seen from behind."""
    src = np.asarray(views['FR']).astype(np.float32)
    board = board_of(src)
    ink = np.where(logo_of(src, board), np.clip((src[..., 0] - 40) / 200, 0, 1), 0)
    cy, cx = [np.mean(i) for i in np.where(board)]
    own = edges(board)[2][0]
    for d in ('FL', 'BR', 'BL'):       # the front-right board is the original and stays untouched
        im = np.asarray(views[d]).astype(np.float32)
        mask = board_of(im)
        old = logo_of(im, mask)
        near = nd.distance_transform_edt(old, return_distances=False, return_indices=True)
        filled = im[near[0], near[1]]
        filled = nd.gaussian_filter(filled, (5, 5, 0))
        im = np.where(old[..., None], filled, im)
        slope = edges(mask)[2][0]
        ty, tx = [np.mean(i) for i in np.where(mask)]
        yy, xx = np.mgrid[:im.shape[0], :im.shape[1]].astype(np.float32)
        u = xx - tx
        v = yy - ty - slope * u
        if d in ('BR', 'BL'):
            u, slope = -u, -slope                     # read the drawing from the other side
        lean = own if slope < 0 else DRAWN_SLANT      # a board leaning the same way gets the drawing as it is
        a = nd.map_coordinates(ink, [cy + v + lean * u, cx + u], order=1)[..., None]
        im = im * (1 - a) + np.array([244, 255, 255]) * a
        views[d] = Image.fromarray(im.round().astype(np.uint8), 'RGB')
    return views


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
        board = nd.binary_dilation(board_of(rgb), iterations=3)   # the board itself stays solid
        beam = (g > 225) & (b > 225) & (r > 60) & (r < 235) & ~bg & ~board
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


def quarters(name):
    im = Image.open(SRC / name).convert('RGB')
    w, h = im.size
    x, y = w // 2, h // 2
    return {'FR': im.crop((0, 0, x, y)), 'FL': im.crop((x, 0, w, y)),
            'BR': im.crop((0, y, x, h)), 'BL': im.crop((x, y, w, h))}


def cell(im, k):
    s = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
    c = Image.new('RGBA', (S, S))
    c.paste(s, ((S - s.width) // 2, FOOT_Y - s.height))
    return c


def common(ims):
    k = min(MAX_W / max(i.width for i in ims.values()), MAX_H / max(i.height for i in ims.values()))
    return {d: cell(i, k) for d, i in ims.items()}


def shear(im, k):
    """Lift or drop the long edges by k per pixel; upright lines stay upright."""
    return im.transform(im.size, Image.AFFINE, (1, 0, 0, -k, 1, k * im.width / 2), Image.BICUBIC, fillcolor=(255, 255, 255))


def unplug(im):
    """Take the loose power cord off the jukebox back: below the cabinet it is backdrop again, and where it
    crosses the back panel the panel and its bottom edge are carried over from just to the right."""
    a = np.asarray(im.convert('RGB')).copy()
    k = im.width / 627
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]] / k * 2          # positions measured on a 1254 px view
    edge = 1080 - .506 * (xx - 530)                              # the cabinet's bottom outline
    path = [(615, 968), (642, 978), (660, 1008), (676, 1040), (695, 1070)]
    near = np.hypot(xx - 615, yy - 968) < 40
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        t = np.clip(((xx - x0) * (x1 - x0) + (yy - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        near |= np.hypot(xx - x0 - t * (x1 - x0), yy - y0 - t * (y1 - y0)) < 24
    patch = near & (yy < edge + 6)
    dx, dy = round(92 * k / 2), round(-92 * .506 * k / 2)
    ys, xs = np.where(patch)
    a[ys, xs] = np.asarray(im.convert('RGB'))[ys + dy, xs + dx]
    foot = (xx > 846) & (xx < 945) & (yy < 955)
    a[(yy >= edge + 6) & (xx > 572) & (xx < 1060) & ~foot] = 255
    return Image.fromarray(a)


# the counter is a paint-over of its Blender base in tools/furniture-base/; the stove sheet holds the cute front drawings
# with the back views painted over the base; the menu board is the earlier drawing with one logo
counter = {d: cut(i) for d, i in quarters('codex_counter_blender_v2.png').items()}
holo = {d: cut(i, glow=True) for d, i in same_logo(quarters('codex_holo_menu_4dir_v3.png')).items()}
gas = quarters('codex_gas_range_back_v2.png')
gas['FL'] = shear(gas['FL'], .035)      # its long edges were painted a few degrees flat
pieces = {'f_counter': common(counter), 'f_gas_range': common({d: cut(i) for d, i in gas.items()}), 'f_holo_menu': common(holo)}

# the last number calms each sheet to the saturation of the other pieces
for name, sheet, calm in (('f_jukebox', 'jukebox', .66), ('f_trophy_shelf', 'trophy', .6)):
    views = {d: ImageEnhance.Color(i).enhance(calm) for d, i in quarters(f'codex_{sheet}_4dir.png').items()}
    if name == 'f_trophy_shelf':      # the shelf was painted two degrees steeper than the floor
        views['FR'], views['BR'] = shear(views['FR'], .035), shear(views['BR'], .035)
    if name == 'f_jukebox':
        views['BR'] = unplug(views['BR'])
    pieces[name] = common({d: cut(i) for d, i in views.items()})

# direction -> (atlas, cell). A direction that is not listed is the game's mirror of its neighbour. Native pictures of each direction: see drawFurn4 in iso-scene.js.
WHERE = {
    'f_counter': {'FR': ('outdoor.png', 0), 'FL': ('asym-left.webp', 0), 'BR': ('asym-back.webp', 0), 'BL': ('outdoor.png', 1)},
    'f_gas_range': {'FR': ('details.webp', 24), 'FL': ('asym-left.webp', 7), 'BR': ('details.webp', 25), 'BL': ('asym-back.webp', 1)},
    'f_holo_menu': {'FR': ('details.webp', 14), 'FL': ('asym-left.webp', 3), 'BR': ('details.webp', 15), 'BL': ('asym-back.webp', 2)},
    'f_jukebox': {'FR': ('details.webp', 26), 'BR': ('details.webp', 27)},
    'f_trophy_shelf': {'FR': ('details.webp', 6), 'FL': ('trophies-left.webp', 0), 'BR': ('details.webp', 7)},
}
atlases = {}
for piece, dirs in WHERE.items():
    for d, (name, i) in dirs.items():
        a = atlases.setdefault(name, Image.open(pathlib.Path('art') / name).convert('RGBA'))
        a.paste(pieces[piece][d], (i % (a.width // S) * S, i // (a.width // S) * S))


def open_art(name):
    return atlases.setdefault(name, Image.open(pathlib.Path('art') / name).convert('RGBA'))


# The single-view atlases (furn.png and its 96 px shop icons) and the older pieces, all drawn by agy
ids = re.findall(r"\{ id: '(f_\w+)'", pathlib.Path('data.js').read_text('utf-8'))


def put(atlas, i, im):
    a = open_art(atlas)
    a.paste(im, (i % (a.width // S) * S, i // (a.width // S) * S))


def furn(name, im):
    """The furn.png cell of a piece and its shop icon."""
    n = ids.index(name)
    put('furn.png', n, im)
    icon = im.crop(im.getbbox())
    k = 90 / max(icon.size)
    icon = icon.convert('RGBa').resize((round(icon.width * k), round(icon.height * k)), Image.LANCZOS).convert('RGBA')
    a = open_art('furn-icons.png')
    x, y = n % 5 * 96, n // 5 * 96
    a.paste((0, 0, 0, 0), (x, y, x + 96, y + 96))
    a.paste(icon, (x + (96 - icon.width) // 2, y + (96 - icon.height) // 2))


def views_of(sheet):
    return common({d: cut(i) for d, i in quarters(sheet).items()})


# barrel stove and moss pot: front, front-left (stove only) and back
for name, sheet, left, back in (('f_barrel_stove', 'agy_barrel_4dir.png', 12, 0), ('f_potted_moss', 'agy_moss_4dir.png', None, 4)):
    v = views_of(sheet)
    furn(name, v['FR'])
    if left is not None:
        put('asym-left.webp', left, v['FL'])
    put('furn-back.webp', back, v['BR'])

# the fountain is round (one post, one bowl), so the same picture stands for all four directions
q = list(quarters('agy_fountain2.png').values())[2]
round_one = common({'f': cut(q)})['f']
furn('f_water_fountain', round_one)
put('asym-left.webp', 11, round_one)
put('furn-back.webp', 7, round_one)
put('asym-back.webp', 3, round_one)

# the reactor oven: a front and a back, mirrored by the game
v = views_of('agy_reactor.png')
put('details.webp', 8, v['FR'])
put('details.webp', 9, v['BR'])

# agy drew the four tables about a tenth taller than before, which would hide a seated guest's chin. Lower them back
# the way tools/lower-tables.py does: the top moves down over its own legs, or the boards and cloth below it close up.
low = {'__file__': 'tools/lower-tables.py'}
exec(pathlib.Path('tools/lower-tables.py').read_text('utf-8').split('def main():')[0], low)
# id: px to go down, lower front corner of the top, height of the part to press together, leg columns, edge slope
LOWER = {'f_scrap_table': (16, 172, 0, None, .527), 'f_crate_table': (20, 147, 81, None, .55),
         'f_iron_booth': (16, 155, 0, [(8, 36), (104, 135), (204, 232)], .55), 'f_velvet_booth': (15, 137, 90, None, .55)}


def lower(name, im):
    down, y, press, legs, slope = LOWER[name]
    a = np.asarray(im).astype(float)
    a[..., :3] *= a[..., 3:] / 255
    a = low['lowered'](a, down, low['corner'](119.5, y, slope), press, legs)
    al = a[..., 3:]
    out = np.concatenate([np.where(al > 0, a[..., :3] * 255 / np.maximum(al, 1), 0), al], 2)
    return Image.fromarray(out.round().clip(0, 255).astype(np.uint8), 'RGBA')


# one-view pieces, several to a sheet
for sheet, names in (('agy_tables.png', ('f_scrap_table', 'f_crate_table', 'f_iron_booth', 'f_velvet_booth')),
                     ('agy_shroomrug.png', ('f_shroom_lamp', 'f_carpet_rug'))):
    for name, q in zip(names, quarters(sheet).values()):
        im = common({name: cut(q)})[name]
        furn(name, lower(name, im) if name in LOWER else im)

# the ultra-rare last cherry tree (cells 74 and 75): design "D" redrawn in the game's chunky style, front top left, back bottom right
sheet = np.asarray(Image.open('docs/art/source/sakura/codex.png').convert('RGB'))
H, W = sheet.shape[0] // 2, sheet.shape[1] // 2
for n, rgb in ((74, sheet[:H, :W]), (75, sheet[H:, W:])):
    label, _ = __import__('scipy.ndimage').ndimage.label(rgb.min(2) > 236)
    edge = set(label[0]) | set(label[-1]) | set(label[:, 0]) | set(label[:, -1])
    tree = Image.fromarray(np.dstack([rgb, np.where(np.isin(label, [m for m in edge if m]), 0, 255).astype(np.uint8)]), 'RGBA')
    tree = tree.crop(tree.getbbox())
    k = 236 / tree.height
    tree = tree.convert('RGBa').resize((round(tree.width * k), 236), Image.LANCZOS).convert('RGBA')
    cell = Image.new('RGBA', (240, 240))
    cell.paste(tree, ((240 - tree.width) // 2, 238 - tree.height))
    put('details.webp', n, cell)
    print('cherry tree', n, 'card box', [int(v / 2.4) for v in cell.getchannel('A').point(lambda a: 255 if a > 60 else 0).getbbox()])

# the jellyfish tank (cells 4 and 5 of details): symmetrical end to end and front to back, so one drawing and its mirror
# picture are all four sides, the same size from everywhere
rgb = np.asarray(Image.open('docs/art/source/tank/codex.png').convert('RGB'))
rgb = rgb[:rgb.shape[0] // 2, :rgb.shape[1] // 2]
label, _ = __import__('scipy.ndimage').ndimage.label(rgb.min(2) > 236)
edge = set(label[0]) | set(label[-1]) | set(label[:, 0]) | set(label[:, -1])
tank = Image.fromarray(np.dstack([rgb, np.where(np.isin(label, [n for n in edge if n]), 0, 255).astype(np.uint8)]), 'RGBA')
tank = tank.crop(tank.getbbox())
k = 190 / tank.height
tank = tank.convert('RGBa').resize((round(tank.width * k), 190), Image.LANCZOS).convert('RGBA')
cell = Image.new('RGBA', (240, 240))
cell.paste(tank, ((240 - tank.width) // 2, 236 - tank.height))
for name, n, im in (('details.webp', 4, cell), ('details.webp', 5, cell),
                    ('asym-left.webp', 9, cell.transpose(Image.FLIP_LEFT_RIGHT)), ('asym-back.webp', 6, cell.transpose(Image.FLIP_LEFT_RIGHT))):
    put(name, n, im)
print('tank card box', [int(v / 2.4) for v in cell.getchannel('A').point(lambda a: 255 if a > 60 else 0).getbbox()])

# the cash desk seen from the staff side: the register's display faces the customers, so here we see its plain back
for name, cols, n in (('asym-back.webp', 4, 0), ('outdoor.png', 4, 1)):
    x, y = n % cols * 240, n // cols * 240
    a = np.asarray(atlases[name].crop((x, y, x + 240, y + 240)).convert('RGBA')).copy()
    nd = __import__('scipy.ndimage').ndimage
    m = (np.abs(a[..., :3].astype(int) - (90, 51, 39)).sum(2) < 50) & (a[..., 3] > 250)
    m[100:] = False
    label, count = nd.label(nd.binary_opening(m, np.ones((3, 3))))
    panel = nd.binary_fill_holes(label == 1 + np.argmax(nd.sum(label > 0, label, range(1, count + 1))))
    panel = nd.binary_dilation(panel, iterations=3)
    casing = nd.binary_dilation(panel, iterations=4) & ~nd.binary_dilation(panel) & (a[..., 0] > 190)
    a[panel, :3] = np.median(a[casing][:, :3], 0)
    put(name, n, Image.fromarray(a, 'RGBA'))

for name, a in atlases.items():
    path = pathlib.Path('art') / name
    if name.endswith('.png'):
        a.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)
    else:
        a.save(path, quality=(93 if name == 'details.webp' else 94), method=6)
    print(name, path.stat().st_size)

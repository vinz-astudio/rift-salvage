"""Makes tables lower without drawing anything: the painted top is moved down over its own legs.

python3 tools/lower-tables.py          (run once; a table that is already low is skipped)
Standard: the middle of a table top is 34 to 41 scene units above the floor, so a seated guest shows the whole face
and the hands reach the top. Write the new height into TOP (iso-scene.js) or `top` (data.js): the food stands there.
Cloth and boxes that reach the floor are pressed together below the edge instead, so folds and boards stay in one piece.
Prints the FURN_BOX rows for app.js.
"""
from pathlib import Path
import numpy as np
from PIL import Image

art = Path(__file__).resolve().parents[1] / 'art'; S = 240
corner = lambda cx, y, slope: lambda x: y - np.abs(x - cx) * slope                                        # edge of a square top
bowed = lambda cx, cy, rx, ry: lambda x: cy + ry * np.sqrt(np.clip(1 - ((x - cx) / rx) ** 2, 0, 1))          # edge of a round top
# id: sheet, columns, cell, first painted row before the change, px to go down, lower edge of the top, height of the part to press together
JOBS = {
    'f_scrap_table': ('furn.png', 5, 0, 104, 20, corner(120, 186, .48), 0),
    'f_crate_table': ('furn.png', 5, 1, 106, 10, corner(120, 181, .5), 56),
    'f_iron_booth': ('furn.png', 5, 2, 101, 15, corner(120, 183, .49), 0),
    'f_velvet_booth': ('furn.png', 5, 3, 110, 9, corner(119.5, 175, .5), 62),
    'f_spool': ('details.webp', 4, 32, 106, 18, bowed(120.5, 153, 66, 34.5), 0),
    'f_manhole': ('details.webp', 4, 56, 106, 20, bowed(120, 159, 66.5, 36), 0),
    'f_tyre': ('details.webp', 4, 57, 106, 21, bowed(119.5, 160, 68, 42), 0),
}

LEGS = {'f_iron_booth': [(50, 67), (110, 130), (172, 190)]}      # columns of the legs: the braces between them would hang out below the lower top

def lowered(cell, down, edge, press, legs=None):
    """cell: premultiplied floats."""
    y, x = np.mgrid[0:S, 0:S].astype(float); e = edge(x)
    if not press:                   # where nothing stands below, the edge is the last painted row, with its outline
        low = np.where((cell[..., 3] > 8).any(0), S - 1 - (cell[::-1, :, 3] > 8).argmax(0), 0); near = np.abs(low - e) < 7; e = np.where(near, low, e + 1)
    if press:                       # rows between the edge and the foot are drawn closer together
        foot = e + press; k = press / (press - down)
        src = np.where(y <= e + down, y - down, np.where(y >= foot, y, foot - (foot - y) * k))
        lo = np.clip(np.floor(src), 0, S - 2).astype(int); f = np.clip(src - lo, 0, 1)[..., None]; c = x.astype(int)
        return cell[lo, c] * (1 - f) + cell[lo + 1, c] * f
    top = cell * (y <= e)[..., None]; base = cell * (y > e)[..., None]
    if legs: base = base * np.any([(x >= a) & (x <= b) for a, b in legs], 0)[..., None]
    top = np.roll(top, down, 0); return top + base * (1 - top[..., 3:] / 255)

def main():
    done = {}
    for sheet in ('furn.png', 'details.webp'):
        im = Image.open(art / sheet); flat = np.asarray(im.convert('RGBA')).astype(float); flat[..., :3] *= flat[..., 3:] / 255; changed = []
        for name, (file, cols, i, first, down, edge, press) in JOBS.items():
            if file != sheet: continue
            r, c = i // cols * S, i % cols * S; cell = flat[r:r + S, c:c + S]
            if np.where((cell[..., 3] > 60).any(1))[0][0] > first + 3: print(name, 'is already low'); continue
            old = np.argwhere(cell[..., 3] > 60); new = lowered(cell, down, edge, press, LEGS.get(name)); flat[r:r + S, c:c + S] = new; changed.append((r, c)); done[name] = (old, new)
        if not changed: continue
        a = flat[..., 3:]; rgba = np.concatenate([np.where(a > 0, flat[..., :3] * 255 / np.maximum(a, 1), 0), a], 2).round().clip(0, 255).astype('u1')
        if im.mode == 'P': same_colours(im, rgba, [(r, c, S) for r, c in changed]).save(art / sheet, optimize=True, transparency=im.info['transparency'])
        else: rgba[rgba[..., 3] < 8] = 0; Image.fromarray(rgba).save(art / sheet, quality=91, alpha_quality=60, method=6)
        print(sheet, (art / sheet).stat().st_size)
    # The small pictures of the first four, at the size they had.
    im = Image.open(art / 'furn-icons.png'); s = 96; out = np.asarray(im.convert('RGBA')).copy(); cells = []
    for name, (old, new) in done.items():
        ys, xs = np.where(new[..., 3] > 60); box = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        if JOBS[name][0] == 'details.webp': print(f'{name}: {[round(v / 2.4) for v in box]},'); continue
        k = 90 / (np.ptp(old, 0).max() + 1); a = new[..., 3:]
        pic = Image.fromarray(np.concatenate([np.where(a > 0, new[..., :3] * 255 / np.maximum(a, 1), 0), a], 2).round().clip(0, 255).astype('u1')).crop(box).convert('RGBa')
        pic = pic.resize((round(pic.width * k), round(pic.height * k)), Image.LANCZOS).convert('RGBA'); cell = Image.new('RGBA', (s, s)); at = (s - pic.width) // 2, (s - pic.height) // 2; cell.paste(pic, at)
        i = JOBS[name][2]; out[:s, i * s:i * s + s] = cell; cells.append((0, i * s, s)); print(f'{name}: {[round(v / .96) for v in (*at, at[0] + pic.width, at[1] + pic.height)]},')
    if cells: same_colours(im, out, cells).save(art / 'furn-icons.png', optimize=True, transparency=im.info['transparency'])

def same_colours(im, rgba, cells):
    """The changed cells in the palette the sheet has; every other pixel stays as it is."""
    table = palette(im).astype(float); table[:, :3] *= table[:, 3:] / 255
    index = np.asarray(im).copy()
    for r, c, s in cells:
        p = rgba[r:r + s, c:c + s].reshape(-1, 4).astype(float); p[:, :3] *= p[:, 3:] / 255
        index[r:r + s, c:c + s] = np.concatenate([((q[:, None] - table[None]) ** 2).sum(2).argmin(1) for q in np.array_split(p, 64)]).reshape(s, s)
    out = Image.fromarray(index, 'P'); out.putpalette(im.getpalette()); return out

def palette(im):
    row = Image.frombytes('P', (256, 1), bytes(range(256))); row.putpalette(im.getpalette()); row.info['transparency'] = im.info['transparency']
    return np.asarray(row.convert('RGBA'))[0]

main()

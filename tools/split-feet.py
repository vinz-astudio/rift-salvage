"""python tools/split-feet.py
Sitting people seen from behind: the far foot goes behind the stool, so it is a picture of its own. Order on the floor: far foot, stool, person.
Moves the pixels of the far foot out of sit.png, act.png, sit-looks.webp and sit-walkers.webp into art/sit-feet.webp (one column per person in the order of FEET, row 0 resting,
row 1 eating, cells of 200, same place in the cell). FEET: the outline of the far foot in the cell, along the under side of hips and near leg. Only moves pixels.
A cell whose foot is already out is left alone. A new sitting person needs a line here."""
import pathlib, numpy as np
from PIL import Image, ImageDraw
ART, C = pathlib.Path(__file__).parent.parent / 'art', 200
SIT, LOOKS, WALKERS = (1, 2, 3, 4, 14), (7, 8, 9, 11, 13, 15), (5, 17, 6, 10, 12, 16)
FEET = {   # person: (resting, eating); the lower corners are added. 14 has none: her skirt hides it.
    1: ([(98, 181), (106, 180), (113, 177.5), (118.5, 175.5)], [(98, 183), (106, 181.5), (113, 179.5), (119.5, 177)]),
    2: ([(112.8, 182.5), (118, 182), (122, 180)], [(116, 181.5), (121, 180.5), (125, 178.5)]),
    3: ([(102, 182), (107, 181.8), (111, 180.5), (116, 178.5), (121, 176.5)], [(103, 184), (107, 182.5), (112, 181.5), (118, 179.5), (123, 177.5)]),
    4: ([(103, 188), (107, 186), (112, 183.8), (117, 181.5), (123, 178.5)], [(106, 188), (110, 186.3), (117, 183.6), (125, 179.5)]),
    7: ([(108, 186), (113, 183.8), (120, 180.8), (124.5, 178)], [(109, 188), (113, 186.3), (121, 182.5), (126.5, 178.5)]),
    8: ([(108, 188), (112, 186.5), (120, 183.2), (125, 180.3)], [(107, 188), (111, 187), (119, 183.5), (125.5, 179)]),
    9: ([(100, 186), (105, 184.3), (113, 181.6), (120, 177.5)], [(100, 188), (105, 186), (113, 183), (120, 178.5)]),
    11: ([(104, 183), (109, 180.5), (114, 180.5), (119, 180.8), (124, 179), (127.5, 177)], [(108, 187), (112, 184.5), (117, 183.3), (122, 181.5), (125.5, 178), (128, 176), (131, 178)]),
    13: ([(109, 189), (114, 186.5), (122, 183), (125, 180.5)], [(111, 191), (116, 189), (123, 185.8), (129, 181.5), (131, 181.5)]),
    15: ([(102, 186), (107, 184.3), (116, 181.2), (121.7, 178)], [(108, 189), (113, 186.8), (120, 183.5), (127.5, 177.5)]),
    5: ([(97, 182), (102, 180.8), (110, 178), (119, 172.5), (121.2, 172.5)],) * 2,
    17: ([(99, 187.5), (104, 185.3), (111, 182.5), (116, 180), (119, 177.8)], [(101, 187), (105, 185.5), (112, 182.5), (118, 179.8), (120.5, 178)]),
    6: ([(108, 188.5), (113, 186.3), (119, 183.8), (125.5, 180)],) * 2,
    10: ([(98, 184), (103, 182.3), (110, 181.5), (116, 180.3), (120.8, 181.5)], [(99, 184), (104, 182.5), (110, 181.7), (117, 180.5), (121.8, 182)]),
    12: ([(104, 187), (108, 185), (114, 181.8), (119, 177.5), (121.8, 174)], [(105, 188), (109, 186), (116, 183.5), (121, 180.5), (124.8, 177)]),
    16: ([(104, 187), (109, 185), (116, 182), (122.2, 178.3)], [(106, 189), (111, 187), (118, 184), (125, 179)]),
}
def main():
    raw = {f: Image.open(ART / f) for f in ('sit.png', 'act.png', 'sit-looks.webp', 'sit-walkers.webp')}
    art = {f: i.convert('RGBA') for f, i in raw.items()}; gone = {f: np.zeros((i.height, i.width), bool) for f, i in raw.items()}
    out = ART / 'sit-feet.webp'
    feet = Image.new('RGBA', (len(FEET) * C, 2 * C))
    if out.exists(): feet.paste(Image.open(out).convert('RGBA').crop((0, 0, *feet.size)))
    moved = set()
    for n, (who, lines) in enumerate(FEET.items()):
        for eat, line in enumerate(lines):
            f, x, y = ('act.png', SIT.index(who) + 1, 1) if who in SIT and eat else ('sit.png', SIT.index(who), 1) if who in SIT else ('sit-looks.webp', LOOKS.index(who), 1 + 2 * eat) if who in LOOKS else ('sit-walkers.webp', WALKERS.index(who), 1 + 2 * eat)
            big = Image.new('L', (C * 4, C * 4)); ImageDraw.Draw(big).polygon([(a * 4, b * 4) for a, b in [*line, (line[-1][0], C), (line[0][0], C)]], fill=255)
            mask = np.asarray(big.resize((C, C), Image.BOX)) > 127
            box = (x * C, y * C, x * C + C, y * C + C); a = np.asarray(art[f].crop(box)).copy()
            if not (a[mask][:, 3] > 40).any(): continue
            foot = a.copy(); foot[~mask] = 0; gone[f][box[1]:box[3], box[0]:box[2]] |= mask
            feet.paste(Image.fromarray(foot), (n * C, eat * C)); moved.add(f)
    for f in moved:
        a = np.asarray(raw[f]).copy()
        if raw[f].mode == 'P':          # the palette stays as it is: the foot gets the clear colour
            clear = int(np.asarray(raw[f])[np.asarray(art[f])[..., 3] == 0][0]); a[gone[f]] = clear
            i = Image.fromarray(a); i.putpalette(raw[f].getpalette()); i = i.convert('P') if i.mode != 'P' else i
            i.save(ART / f, optimize=True, transparency=raw[f].info['transparency'])
        else:
            a[gone[f]] = 0; Image.fromarray(a).save(ART / f, quality=92, alpha_quality=100, method=6)
    if moved: feet.save(out, lossless=True, method=6)
    print('moved out of', sorted(moved) or 'nothing', out.stat().st_size // 1024, 'KB')
if __name__ == '__main__': main()

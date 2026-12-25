"""python tools/pack-looks.py <folder with sit-front, sit-back, eat-front, eat-back .png>
Writes art/sit-looks.webp: the looks a player can choose (data.js BOSS_LOOKS), sitting. 6 columns: people 7, 8, 9, 11, 13, 15.
Rows: sitting front, sitting back, eating front, eating back. Cells of 200, feet on y = 196, heads as big as on the standing figures."""
import importlib.util, pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src = pathlib.Path(sys.argv.pop(1)).resolve()
spec = importlib.util.spec_from_file_location('build_art', pathlib.Path(__file__).with_name('build-art.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
B.SRC, CELL, WHO = src, 200, (7, 8, 9, 11, 13, 15)
stand = np.asarray(Image.open(B.OUT / 'people.png').convert('RGBA'))
def skull(a):
    solid = nd.binary_opening(a[..., 3] > 60, iterations=max(2, a.shape[0] // 28)); ys = np.where(solid.any(1))[0]
    runs = [np.where(r)[0] for r in solid[ys[0] + (ys[-1] - ys[0]) // 8: ys[0] + (ys[-1] - ys[0]) * 2 // 5] if r.any()]
    return np.median([x[-1] - x[0] for x in runs]), np.median([(x[-1] + x[0]) / 2 for x in runs])
atlas = Image.new('RGBA', (CELL * 6, CELL * 4))
for back, view in enumerate(('front', 'back')):
    rest, eat = (B.whole(f'{k}-{view}', 3, 2, True) for k in ('sit', 'eat'))
    y0 = lambda who: (who // 8 * 2 + back) * CELL
    # One scale for the whole sheet: hair and hats mislead the measure of a single head.
    k = float(np.median([skull(stand[y0(w):y0(w) + CELL, w % 8 * CELL:(w % 8 + 1) * CELL])[0] / skull(rest[i])[0] for i, w in enumerate(WHO)]))
    for i, who in enumerate(WHO):
        for row, f in ((back, rest[i]), (2 + back, eat[i])):
            im = B.resize(f, round(f.shape[1] * k), round(f.shape[0] * k))
            x = min(max(round(100 - skull(np.asarray(im))[1]), 1), CELL - 1 - im.width)
            assert im.width <= 198 and im.height <= 194, (who, view, im.size)
            print(who, view, row, 'scale', round(k, 3), im.size)
            atlas.alpha_composite(im, (i * CELL + x, row * CELL + CELL - 4 - im.height))
p = B.OUT / 'sit-looks.webp'; atlas.save(p, quality=86, alpha_quality=95, method=6); print(p.name, p.stat().st_size // 1024, 'KB')

# python tools/build-doors.py <folder>   (Pillow, numpy)
# Entrances: <folder>/<style>.png stands in the right wall, <style>L.png in the left one, both on flat magenta.
# Writes art/doors.webp: one column per style, right wall above, left wall below. The place of both feet is the same in
# every cell of a row, so iso-scene.js needs one number per style only: how far apart the feet are.
import sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC, ROOT = Path(sys.argv[1]), Path(__file__).parent.parent
W, H, PX = 376, 580, 2                       # cell, and pixels per unit of the scene
FOOT = (188, 495)                            # the middle between both feet in the cell
# Middle of the foot of the near and the far post in the picture, and how many units apart they stand in the scene.
DOORS = {
    'wood': ((305, 1320), (725, 1140), 84), 'arch': ((300, 1265), (745, 1085), 84), 'wide': ((245, 1300), (780, 1075), 100),
    'neon': ((240, 1315), (760, 1120), 100), 'rift': ((275, 1310), (735, 1120), 96),
    'woodL': None, 'archL': None, 'wideL': None, 'neonL': None, 'riftL': None,
}
if (SRC / 'left.txt').exists():              # name nearx neary farx fary
    for line in (SRC / 'left.txt').read_text().splitlines():
        n, *v = line.split(); v = [int(x) for x in v]; DOORS[n] = ((v[0], v[1]), (v[2], v[3]), DOORS[n[:-1]][2])


def key(path):
    p = np.asarray(Image.open(path).convert('RGB')).astype(float) / 255
    # How much of a pixel is backdrop: magenta has red and blue far above green.
    m = np.clip((np.minimum(p[..., 0], p[..., 2]) - p[..., 1]) / .92, 0, 1)
    a = np.clip((1 - m - .12) / .76, 0, 1)
    back = np.array([1, 0, 1.])
    q = np.where(a[..., None] > .02, (p - back * (1 - a[..., None])) / np.maximum(a[..., None], .02), 0)
    q = np.clip(q, 0, 1); spill = (np.minimum(q[..., 0], q[..., 2]) - q[..., 1] > .12) & (a < 1)
    q[spill] = np.array([74, 44, 34]) / 255
    return Image.fromarray((np.dstack([q, a]) * 255).round().astype('uint8'), 'RGBA')


sheet = Image.new('RGBA', (W * 5, H * 2))
for i, (name, d) in enumerate(DOORS.items()):
    if not d or not (SRC / f'{name}.png').exists(): print('missing', name); continue
    (nx, ny), (fx, fy), wide = d
    im = key(SRC / f'{name}.png'); k = wide * PX / abs(fx - nx)
    # The wall line falls by exactly half: what the picture misses is sheared in. Verticals stay vertical.
    slope = -.5 if fx > nx else .5
    s = slope - (fy - ny) / (fx - nx)
    mx, my = (nx + fx) / 2, (ny + fy) / 2
    big = im.convert('RGBa').transform((W * 4, H * 4), Image.AFFINE,
        (1 / k / 4, 0, mx - FOOT[0] / k, -s / k / 4, 1 / k / 4, my - FOOT[1] / k + s * FOOT[0] / k), Image.BICUBIC)
    cell = big.resize((W, H), Image.LANCZOS).convert('RGBA')
    a = np.asarray(cell)[..., 3]; ys, xs = np.where(a > 8)
    assert xs.min() > 0 and xs.max() < W - 1 and ys.min() > 0 and ys.max() < H - 1, (name, 'touches the cell edge', xs.min(), xs.max(), ys.min(), ys.max())
    print(name, 'scale', round(k, 3), 'box', xs.min(), xs.max(), ys.min(), ys.max())
    sheet.alpha_composite(cell, (i % 5 * W, i // 5 * H))
sheet.save(ROOT / 'art/doors.webp', quality=88, method=6)
print((ROOT / 'art/doors.webp').stat().st_size)

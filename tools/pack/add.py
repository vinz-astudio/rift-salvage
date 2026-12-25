"""Adds newly cut pictures below the ones that art/pack.webp and art/kit.webp already hold; the old ones keep their places.

python tools/pack/add.py <folder with one transparent PNG per name>      (cut with tools/cut-sheets.py)
Pictures for items-extra.js PLACES stand in ROWS (name: column, row, width, height), those for KIT in data.js in GEAR (name: number in KIT).
Run it once on the sheets as they were before: it starts from the first new row.
"""
import sys
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[2]; src = Path(sys.argv[1])
ROWS = dict(crab_mirror=(0, 24, 2, 2), squash_sun=(2, 24, 2, 2), alloy=(4, 24, 2, 2), servo=(6, 24, 2, 2), drum_thunder=(8, 24, 1, 2), bottle_deep=(9, 24, 1, 2),
    fiber=(10, 24, 1, 2), powercell=(11, 24, 1, 2), crystal_rift=(12, 24, 1, 2), ingot_star=(13, 24, 2, 1), clam_dusk=(13, 25, 1, 1), lotus_frost=(14, 25, 1, 1),
    shaker_ember=(15, 24, 1, 1), egg_comet=(15, 25, 1, 1), berry_rift=(16, 24, 1, 1), jar_void=(16, 25, 1, 1), lens=(17, 24, 1, 1), memchip=(17, 25, 1, 1))
GEAR = dict(servo_gloves=80, star_cleaver=81, alloy_coat=82, rift_compass=83)

def fit(im, W, H, stretch):
    im = im.crop(im.getchannel('A').point(lambda a: 255 * (a > 50)).getbbox()); sx, sy = W / im.width, H / im.height; k = min(sx, sy)
    return im.convert('RGBa').resize((round(im.width * min(sx, k * stretch)), round(im.height * min(sy, k * stretch))), Image.LANCZOS).convert('RGBA')
def grow(name, height, cells, size, pad, stretch, quality):
    path = root / 'art' / name; old = Image.open(path).convert('RGBA'); out = Image.new('RGBA', (old.width, height)); out.paste(old, (0, 0))
    for n, (x, y, w, h) in cells.items():
        out.paste(Image.new('RGBA', (w * size, h * size)), (x * size, y * size))
        im = fit(Image.open(src / (n + '.png')).convert('RGBA'), w * size - 2 * pad, h * size - 2 * pad, stretch)
        out.paste(im, (x * size + (w * size - im.width) // 2, y * size + (h * size - im.height) // 2))
    out.save(path, quality=quality, alpha_quality=90, method=6); print(name, out.size, path.stat().st_size // 1024, 'KB')
grow('pack.webp', 26 * 88, ROWS, 88, 4, 1.22, 74)
grow('kit.webp', 11 * 112, {n: (i % 8, i // 8, 1, 1) for n, i in GEAR.items()}, 112, 3, 1, 74)

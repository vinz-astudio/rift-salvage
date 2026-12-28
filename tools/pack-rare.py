"""The ultra-rare entries of the codex: python3 tools/pack-rare.py <folder of cut-out PNGs from tools/cut-sheets.py>
Writes art/rare.webp, 5 in a row and 4 rows (1000 x 800), cells of 200, in the order of RARES in data.js."""
import sys
from pathlib import Path
from PIL import Image
cut, C = Path(sys.argv[1]), 200
NAMES = 'carrot moonfish dino_egg gold_screw cake rice spatula starglobe sakura hen pan scroll cat cloud carousel lobster matsutake ginseng'.split()
out = Image.new('RGBA', (5 * C, 4 * C))
for i, n in enumerate(NAMES):
    im = Image.open(cut / (n + '.png')).convert('RGBA'); im = im.crop(im.getbbox()); k = min(188 / im.width, 188 / im.height)
    im = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
    out.paste(im, (i % 5 * C + (C - im.width) // 2, i // 5 * C + (C - im.height) // 2))
p = Path(__file__).resolve().parent.parent / 'art/rare.webp'; out.save(p, quality=84, alpha_quality=90, method=6); print(p, out.size, p.stat().st_size // 1024, 'KB')

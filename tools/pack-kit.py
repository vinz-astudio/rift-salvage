"""Puts the cut pictures of skills, gear, triggers and stats into art/kit.webp: 8 in a row, in the order of KIT in data.js.

python3 tools/pack-kit.py <folder with one transparent PNG per name>      (cut from the generated sheets with tools/cut-sheets.py)
"""
import re, sys
from pathlib import Path
from PIL import Image

CELL, EDGE, WIDE = 112, 3, 8
root = Path(__file__).resolve().parent.parent
block = re.search(r"const KIT = \((.*?)\)\.split", (root / 'data.js').read_text('utf-8'), re.S).group(1)
names = ''.join(re.findall(r"'([^']*)'", block)).split()
sheet = Image.new('RGBA', (WIDE * CELL, -(-len(names) // WIDE) * CELL))
for i, name in enumerate(names):
    im = Image.open(Path(sys.argv[1]) / (name + '.png')).convert('RGBA'); k = (CELL - 2 * EDGE) / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    sheet.paste(im, (i % WIDE * CELL + (CELL - im.width) // 2, i // WIDE * CELL + (CELL - im.height) // 2))
sheet.save(root / 'art/kit.webp', quality=72, alpha_quality=85, method=6)
print(len(names), 'pictures,', (root / 'art/kit.webp').stat().st_size // 1024, 'KB')

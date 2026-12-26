"""Packs what breaks in a fight (art/shards.webp: 4 columns, 3 rows, 200 px a cell) and what pops up at its end (art/end-*.webp).

python tools/cut-sheets.py <folder with jobs.json> <sheet folder> <pieces>, then python tools/pack-shards.py <pieces>
Plate, left half and right half share one scale, and each half stands on its own side of the cell, so that the halves lie exactly on the plate.
"""
import sys
from pathlib import Path
from PIL import Image

pieces, ART = Path(sys.argv[1]), Path(__file__).parent.parent / 'art'
load = lambda n: Image.open(pieces / f'{n}.png')
fit = lambda p, k: p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
CELL, PAD = 200, 6
sheet = Image.new('RGBA', (CELL * 4, CELL * 3))
for y, row in enumerate([['iron1', 'iron2', 'iron3', 'iron4'], ['red1', 'red2', 'red3', 'red4'], ['plate', 'left', 'right', 'star']]):
    k = min((CELL - 2 * PAD) / max(load(n).size) for n in (row if y < 2 else ['plate']))
    for x, n in enumerate(row):
        p = load(n); p = fit(p, (CELL - 2 * PAD) / max(p.size) if n == 'star' else k)
        side = PAD if n == 'left' else CELL - PAD - p.width if n == 'right' else (CELL - p.width) // 2
        sheet.paste(p, (x * CELL + side, y * CELL + (CELL - p.height) // 2))
sheet.save(ART / 'shards.webp', quality=88, method=6)


def even(names, cols, cell, out, quality=80):
    """One scale for all, each picture in the middle of its cell."""
    pics = [load(n) for n in names]; k = min((cell - 12) / max(max(p.size) for p in pics), 1)
    sheet = Image.new('RGBA', (cell * cols, cell * (len(pics) // cols)))
    for i, p in enumerate(fit(p, k) for p in pics):
        sheet.paste(p, (i % cols * cell + (cell - p.width) // 2, i // cols * cell + (cell - p.height) // 2))
    sheet.save(ART / out, quality=quality, method=6)


# The words at the end of a fight, painted as letters: one character a cell in Chinese, one word a cell in English.
even([f'z{i}' for i in range(1, 13)], 4, 240, 'end-zh.webp')
even([f'e{i}' for i in range(1, 5)], 1, 560, 'end-en.webp')
even(['b1', 'b2'], 2, 560, 'end-back.webp')


# The pointer (art/tap.webp): row 0 its faces, all one size; row 1 what a press throws up, each filling its cell;
# row 2 the wreaths of the four elements.
sheet = Image.new('RGBA', (CELL * 6, CELL * 3))
for y, (row, n) in enumerate([('f', 6), ('s', 6), ('e', 4)]):
    for x in range(n):
        p = load(f'{row}{x + 1}'); p = fit(p, (CELL - 2 * PAD) / max(p.size))
        sheet.paste(p, (x * CELL + (CELL - p.width) // 2, y * CELL + (CELL - p.height) // 2))
sheet.save(ART / 'tap.webp', quality=88, method=6)

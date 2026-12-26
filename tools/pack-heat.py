"""Packs the pieces of the fight's stove fire into art/heat.webp: 4 columns, 3 rows, 200 px a cell.

python tools/cut-sheets.py <folder with jobs.json> <sheet folder> <pieces>, then python tools/pack-heat.py <pieces>
Flames stand on the bottom line of their cell, in one scale for each row, so that two pictures of one flame can take turns.
"""
import sys
from pathlib import Path
from PIL import Image

pieces, CELL, PAD = Path(sys.argv[1]), 200, 6
ROWS = [['low1', 'low2', 'low3', 'low4'], ['tall1', 'tall2', 'tall3', 'tall4'], ['ember', 'drop', 'puff1', 'puff2']]
sheet = Image.new('RGBA', (CELL * 4, CELL * 3))
for y, row in enumerate(ROWS):
    pics = [Image.open(pieces / f'{n}.png') for n in row]
    k = min((CELL - 2 * PAD) / max(max(p.width for p in pics), max(p.height for p in pics)), 1)
    for x, p in enumerate(pics):
        p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
        sheet.paste(p, (x * CELL + (CELL - p.width) // 2, (y + 1) * CELL - PAD - p.height if y < 2 else y * CELL + (CELL - p.height) // 2))
sheet.save(Path(__file__).parent.parent / 'art/heat.webp', quality=90, method=6)

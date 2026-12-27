"""Puts the painted chest of the cruise into the game. Give the sheet of 2 x 2 equal cells: shut, ajar, open, mimic (transparent).

python3 tools/pack-chest.py <sheet.png>
  art/chest.webp   four cells of 480 in a row. The first three keep one scale and one place, because the game swaps them.
  art/book.webp    the mimic of the codex and of its attack (its cell only; the rest is taken from git HEAD)
"""
import io, re, subprocess, sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
im = Image.open(sys.argv[1]).convert('RGBA'); w, h = im.width // 2, im.height // 2
cells = [im.crop((x * w, y * h, x * w + w, y * h + h)) for y in (0, 1) for x in (0, 1)]
solid = lambda c: c.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()

def put(out, cell, box, x, y, size, edge):
    k = (size - 2 * edge) / max(box[2] - box[0], box[3] - box[1]); part = cell.crop(box)
    part = part.resize((round(part.width * k), round(part.height * k)), Image.LANCZOS)
    out.paste(part, (x + (size - part.width) // 2, y + (size - part.height) // 2))

boxes = [solid(c) for c in cells]; print(boxes)
same = (min(b[0] for b in boxes[:3]), min(b[1] for b in boxes[:3]), max(b[2] for b in boxes[:3]), max(b[3] for b in boxes[:3]))
out = Image.new('RGBA', (1920, 480))
for i, c in enumerate(cells): put(out, c, same if i < 3 else boxes[3], i * 480, 0, 480, 8)
out.save(root / 'art/chest.webp', quality=82, alpha_quality=90, method=6)

names = ''.join(re.findall(r"'([^']*)'", re.search(r'const BOOK = \((.*?)\)\.split', (root / 'data.js').read_text('utf-8'), re.S).group(1))).split()
at = names.index('mimic'); x, y = at % 8 * 112, at // 8 * 112
book = Image.open(io.BytesIO(subprocess.check_output(['git', 'show', 'HEAD:art/book.webp'], cwd=root))).convert('RGBA')
book.paste(Image.new('RGBA', (112, 112)), (x, y)); put(book, cells[3], boxes[3], x, y, 112, 3)
book.save(root / 'art/book.webp', quality=90, alpha_quality=95, method=6)
for f in ('chest', 'book'): print(f, (root / f'art/{f}.webp').stat().st_size // 1024, 'KB')

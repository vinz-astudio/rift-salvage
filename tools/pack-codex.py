"""Puts cut pictures into the codex sheets and the boss sheets. Give a folder with one transparent PNG per name (tools/cut-sheets.py).

python3 tools/pack-codex.py <cut folder>
  art/book.webp      names of BOOK in data.js, 8 in a row, cells of 112
  art/dishes.webp    ur_01 to ur_108 in the order of UR_RECIPES, 12 in a row, cells of 88
  art/bosses.webp    octopus, flower, boar, urn and titan into cells 0 to 4; art/bosses-event.webp: titan, octopus, flower, boar and
                     urn (each with _event) into cells 0 to 4; a boss without a picture stays as it is
The first two are written only when all their pictures are there. The boss sheets are read from git HEAD, or --base <commit>, so running twice does not wear them out.
"""
import io, re, subprocess, sys
from pathlib import Path
from PIL import Image

cut, root = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
base = sys.argv[sys.argv.index('--base') + 1] if '--base' in sys.argv else 'HEAD'

def fit(name, w, h):
    im = Image.open(cut / (name + '.png')).convert('RGBA'); im = im.crop(im.getbbox()); k = min(w / im.width, h / im.height)
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)

def sheet(file, names, wide, cell, edge):
    missing = [n for n in names if not (cut / (n + '.png')).exists()]
    if missing: return print(file, 'left alone, missing', *missing[:6], len(missing))
    out = Image.new('RGBA', (wide * cell, -(-len(names) // wide) * cell))
    for i, name in enumerate(names):
        im = fit(name, cell - 2 * edge, cell - 2 * edge)
        out.paste(im, (i % wide * cell + (cell - im.width) // 2, i // wide * cell + (cell - im.height) // 2))
    save(out, file, 68)

def save(im, file, quality):
    im.save(root / 'art' / file, quality=quality, alpha_quality=88, method=6)
    print(file, im.size, (root / 'art' / file).stat().st_size // 1024, 'KB')

def bosses(file, put, count, size, foot):
    put = {i: n for i, n in put.items() if (cut / (n + '.png')).exists()}
    if not put: return print(file, 'left alone')
    old = Image.open(io.BytesIO(subprocess.check_output(['git', 'show', f'{base}:art/{file}'], cwd=root))).convert('RGBA')
    out = Image.new('RGBA', (count * 400, 400)); out.paste(old, (0, 0))
    for i, name in put.items():
        im = fit(name, *size); out.paste(Image.new('RGBA', (400, 400)), (i * 400, 0)); out.paste(im, (i * 400 + (400 - im.width) // 2, foot - im.height))
    save(out, file, 80)

data = (root / 'data.js').read_text('utf-8')
sheet('book.webp', ''.join(re.findall(r"'([^']*)'", re.search(r'const BOOK = \((.*?)\)\.split', data, re.S).group(1))).split(), 8, 112, 3)
sheet('dishes.webp', [f'ur_{i:02}' for i in range(1, 109)], 12, 88, 2)
bosses('bosses.webp', {0: 'octopus', 1: 'flower', 2: 'boar', 3: 'urn', 4: 'titan'}, 5, (376, 376), 390)
bosses('bosses-event.webp', {0: 'titan_event', 1: 'octopus_event', 2: 'flower_event', 3: 'boar_event', 4: 'urn_event'}, 5, (380, 380), 392)

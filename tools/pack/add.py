"""Puts single newly cut pictures into art/pack.webp (box items) and art/kit.webp (gear), at the places the game names; all others stay.

python tools/pack/add.py <folder with one transparent PNG per name> [--base <lossless pack sheet.png>]      (cut with tools/cut-sheets.py)
A name of PLACES in items-extra.js goes to the pack, a name of KIT in data.js to the kit: write it there first, and enlarge SHEET for new rows.
Every save loses a little, so start from the lossless sheet if you have it; the new lossless sheet is written next to it as <name>-new.png.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[2]; args = sys.argv[1:]; base = Path(args.pop(args.index('--base') + 1)) if '--base' in args else None; src = Path(args[0])
js = """const fs=require('fs'),vm=require('vm'),c=vm.createContext({window:{},console,document:{}});for(const f of['data','items-extra'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),c);
const D=c.window.RIFT_DATA;console.log(JSON.stringify([D.PACK.sheet,D.PACK.places,D.KIT]))"""
sheet, places, kit = json.loads(subprocess.check_output(['node', '-e', js], cwd=root)); names = [p.stem for p in src.glob('*.png')]
assert all(n in places or n in kit for n in names), [n for n in names if n not in places and n not in kit]

def fit(im, W, H, stretch):
    im = im.crop(im.getchannel('A').point(lambda a: 255 * (a > 50)).getbbox()); sx, sy = W / im.width, H / im.height; k = min(sx, sy)
    return im.convert('RGBa').resize((round(im.width * min(sx, k * stretch)), round(im.height * min(sy, k * stretch))), Image.LANCZOS).convert('RGBA')
def put(name, rows, cells, size, pad, stretch, quality, alpha, base=None):
    if not cells: return
    path = root / 'art' / name; old = Image.open(base or path).convert('RGBA'); out = Image.new('RGBA', (old.width, rows * size)); out.paste(old, (0, 0))
    for n, (x, y, w, h) in cells.items():
        out.paste(Image.new('RGBA', (w * size, h * size)), (x * size, y * size))
        im = fit(Image.open(src / (n + '.png')).convert('RGBA'), w * size - 2 * pad, h * size - 2 * pad, stretch)
        out.paste(im, (x * size + (w * size - im.width) // 2, y * size + (h * size - im.height) // 2))
    if base: out.save(base.with_name(base.stem + '-new.png'))
    out.save(path, quality=quality, alpha_quality=alpha, method=6); print(name, out.size, len(cells), 'pictures', path.stat().st_size // 1024, 'KB')
put('pack.webp', sheet[1], {n: places[n] for n in names if n in places}, 88, 4, 1.22, 62, 60, base)
put('kit.webp', -(-len(kit) // 8), {n: (kit.index(n) % 8, kit.index(n) // 8, 1, 1) for n in names if n in kit}, 112, 3, 1, 74, 90)

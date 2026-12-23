"""Packs the storage-box pictures into art/pack.webp and writes their places into items-extra.js.

python3 tools/pack/build.py <drawn dir> <painted 4x sheet>
  drawn dir      what tools/pack/draw.cjs wrote (192 px a cell)
  painted sheet  the former 8 x 6 item sheet, enlarged four times (384 px a tile)
Every picture is cut out, turned along its cells and fitted: at least one side fills the cells, the other nearly does.
"""
import glob, os, re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

root = Path(__file__).resolve().parents[2]
drawn, painted = sys.argv[1], Image.open(sys.argv[2]).convert('RGBA')
CELL, T, STRETCH = 88, 384, 1.22

def tile(i): return painted.crop((i % 8 * T, i // 8 * T, i % 8 * T + T, i // 8 * T + T))
def mask(poly, keep):
    m = Image.new('L', (T, T), 0 if keep else 255); ImageDraw.Draw(m).polygon(poly, fill=255 if keep else 0); return m
def cut(im, poly, keep=True):
    im = im.copy(); im.putalpha(ImageChops.multiply(im.getchannel('A'), mask(poly, keep))); return im
def largest(im):
    """Only the biggest piece, so scraps of a neighbour go."""
    a = np.asarray(im.getchannel('A')) > 90; lab = np.zeros(a.shape, int); best = (0, 0); n = 0
    for y0, x0 in zip(*np.where(a)):
        if lab[y0, x0]: continue
        n += 1; st = [(y0, x0)]; lab[y0, x0] = n; c = 0
        while st:
            y, x = st.pop(); c += 1
            for v, u in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if 0 <= v < T and 0 <= u < T and a[v, u] and not lab[v, u]: lab[v, u] = n; st.append((v, u))
        best = max(best, (c, n))
    keep = Image.fromarray(((lab == best[1]) * 255).astype('u1')).filter(ImageFilter.MaxFilter(5))
    im = im.copy(); im.putalpha(ImageChops.multiply(im.getchannel('A'), keep)); return im
def mirrored(im, poly, axis):
    """What the thing in front covered comes from the other half."""
    part = cut(im, poly, False); out = Image.new('RGBA', (T, T)); flip = part.transpose(Image.FLIP_LEFT_RIGHT)
    step = Image.new('RGBA', (T, T)); step.alpha_composite(part, (18, 0))          # closes the seam at the axis
    for q in (step, ImageChops.offset(flip, round(2 * axis - T + 1), 0), part): out.alpha_composite(q)
    return largest(out)
def holes(im, level=236, least=220):
    """White paper left inside loops and around the outline."""
    p = np.asarray(im).copy(); w = (p[..., :3].min(2) > level) & (p[..., 3] > 60); lab = np.zeros(w.shape, bool)
    for y0, x0 in zip(*np.where(w)):
        if lab[y0, x0]: continue
        st = [(y0, x0)]; lab[y0, x0] = True; seen = []
        while st:
            y, x = st.pop(); seen.append((y, x))
            for v, u in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if 0 <= v < T and 0 <= u < T and w[v, u] and not lab[v, u]: lab[v, u] = True; st.append((v, u))
        if len(seen) >= least:
            m = np.zeros(w.shape, 'u1')
            for y, x in seen: m[y, x] = 255
            p[np.asarray(Image.fromarray(m).filter(ImageFilter.MaxFilter(5))) > 0, 3] = 0
    return Image.fromarray(p, 'RGBA')
def tint(im, hue=0, sat=1, val=1, pin=None, only=None):
    """Turns the hue (pin sets it), keeps the dark outline. only: the hues it touches, in degrees."""
    h, s, v = (np.asarray(c).astype(float) for c in im.convert('RGB').convert('HSV').split())
    h = np.full(h.shape, pin * 255 / 360) if pin is not None else (h + hue * 255 / 360) % 256
    out = Image.merge('HSV', [Image.fromarray(c.clip(0, 255).astype('u1')) for c in (h, s * sat, np.where(v > 80, v * val, v))]).convert('RGBA')
    if only:
        deg = np.asarray(im.convert('RGB').convert('HSV')).astype(float)[..., 0] * 360 / 255; m = Image.fromarray(((deg > only[0]) & (deg < only[1])).astype('u1') * 255).filter(ImageFilter.MedianFilter(5))
        out = Image.composite(out, im, m)
    out.putalpha(im.getchannel('A')); return out
def fit(im, w, h, turn=0, pad=4):
    if turn: im = im.rotate(turn, Image.BICUBIC, expand=True)
    im = im.crop(im.getchannel('A').point(lambda a: 255 * (a > 50)).getbbox())
    W, H = w * CELL - 2 * pad, h * CELL - 2 * pad; sx, sy = W / im.width, H / im.height; k = min(sx, sy)
    im = im.convert('RGBa').resize((max(1, round(im.width * min(sx, k * STRETCH))), max(1, round(im.height * min(sy, k * STRETCH)))), Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (w * CELL, h * CELL)); out.paste(im, ((out.width - im.width) // 2, (out.height - im.height) // 2)); return out

BUTTER = [(188,264),(230,232),(285,209),(360,232),(362,304),(262,344),(188,314)]
BEET = [(148,356),(150,262),(165,230),(198,208),(250,205),(262,178),(280,165),(350,170),(350,250),(300,262),(305,330),(240,368)]
ONION = [(178,250),(184,210),(215,180),(250,165),(290,150),(280,76),(365,72),(366,130),(332,160),(366,220),(352,300),(300,338),(270,358),(192,338),(200,300)]
CHERRY = [(158,320),(152,262),(170,120),(250,108),(384,108),(384,384),(158,384)]
WEDGE = [(146,335),(141,258),(355,168),(372,260),(330,345),(230,364)]
CRATE = [(173,200),(270,164),(362,192),(362,300),(270,348),(171,308)]
CAN = [(172,182),(210,155),(270,155),(312,185),(314,350),(270,364),(170,350)]
LID = [(268 + 97 * np.cos(a), 246 + 103 * np.sin(a)) for a in np.linspace(0, 6.28, 40)]
BRICK = [(176,250),(290,188),(364,212),(364,284),(250,334),(174,302)]
SCROLL = [(162,300),(245,235),(288,162),(362,180),(352,225),(326,262),(334,292),(285,285),(235,330),(212,364),(162,334)]
t = {i: tile(i) for i in range(48)}
steak, strip, shank, fish = t[0], largest(t[2]), t[5], t[8]
t[19] = largest(t[19])
for i in (9, 10, 17, 32, 35, 45): t[i] = largest(holes(t[i])) if i in (17, 10, 35) else holes(t[i])
P = {
    'steak': (steak, 2, 1, -28), 'steak_dull': (tint(steak, 14, .7, .85), 2, 1, -28), 'steak_rift': (tint(steak, -75, 1.1), 2, 1, -28), 'steak_dark': (tint(steak, 0, 1.15, .85), 2, 1, -28),
    'drum': (t[1], 1, 2, 42), 'drum_green': (tint(t[1], 55, .8, .9), 1, 2, 42), 'drum_gold': (tint(t[1], 8, 1.25, 1.05), 1, 2, 42),
    'bacon': (strip, 2, 1, -46), 'bacon_long': (strip, 3, 1, -46), 'rind': (tint(strip, 28, .9), 2, 1, -46), 'jerky': (tint(strip, 8, .9, .62), 3, 1, -46),
    'skewer': (t[3], 2, 1, -42), 'skewer_dark': (tint(t[3], 5, .8, .7), 2, 1, -42), 'tin_open': (t[4], 1, 1, 0), 'roast': (shank, 2, 2, 0), 'roast_two': (tint(shank, -40, .9), 2, 2, 0), 'shank': (shank, 2, 1, -36),
    'cricket': (t[6], 1, 1, 0), 'egg': (t[7], 2, 2, 0), 'egg_blue': (tint(t[7], 0, 1.8, .95, 195), 1, 1, 0),
    'fish': (fish, 2, 1, 0), 'fish_green': (tint(fish, -95, 1.2, .85), 2, 1, 0), 'fish_brown': (tint(fish, 0, 1.3, .75, 32), 2, 1, 0), 'fish_silver': (tint(fish, 10, .35, 1.1), 2, 1, 0), 'fish_orange': (tint(fish, 0, 2.2, 1.1, 18), 2, 1, 0), 'fish_gold': (tint(fish, 0, 1.9, 1.1, 45), 2, 1, 0),
    'shrimp': (t[9], 1, 1, 0), 'shrimp_blue': (tint(t[9], 185, .8), 1, 1, 0), 'shrimp_dry': (tint(t[9], 14, .7, .8), 1, 1, 0), 'shrimp_green': (tint(t[9], 95, .7, .85), 1, 1, 0),
    'crab': (t[10], 2, 2, 0), 'crab_ice': (tint(t[10], 190, .7), 2, 2, 0), 'crab_green': (tint(t[10], 130, .6, .85), 2, 2, 0), 'crab_snow': (tint(t[10], 18, .75, 1.1), 2, 2, 0),
    'clam': (t[12], 2, 2, 0), 'clam_brown': (tint(t[12], 0, .9, .75, 30), 1, 1, 0), 'frog': (t[13], 1, 1, 0), 'jelly': (t[14], 2, 2, 0), 'jelly_acid': (tint(t[14], -80, 1.1), 1, 1, 0), 'puffer': (t[15], 2, 2, 0),
    'cabbage': (cut(cut(t[16], [(150,250),(215,210),(280,120),(384,100),(384,384),(130,384)], False), [(0,270),(384,270),(384,384),(0,384)], False), 1, 1, 0), 'greens': (t[16], 1, 1, 0), 'greens_old': (tint(t[16], -30, .7, .75), 1, 1, 0), 'greens_red': (tint(t[16], 180, .8, .85), 2, 2, 0),
    'shroom': (t[17], 1, 1, 0), 'shroom_orange': (tint(t[17], -130, 1.1, only=(95, 230)), 1, 1, 0), 'shroom_gold': (tint(t[17], -112, 1.3, 1.1, only=(95, 230)), 1, 1, 0), 'shroom_red': (tint(t[17], -158, 1.5, only=(95, 230)), 1, 1, 0), 'shroom_moon': (tint(t[17], 110, 1, only=(95, 230)), 1, 1, 0), 'shroom_white': (tint(t[17], 0, .12, 1.15, only=(95, 230)), 1, 1, 0), 'shroom_ice': (tint(t[17], 40, .9, 1.1, only=(95, 230)), 2, 2, 0),
    'beet': (largest(cut(t[18], BEET)), 1, 1, 0), 'corn': (t[19], 1, 2, 32), 'corn_blue': (tint(t[19], 130, .8, only=(30, 65)), 1, 2, 32),
    'garlic': (mirrored(t[20], ONION, 138), 1, 1, 0), 'onion': (largest(cut(t[20], ONION)), 1, 1, 0), 'cactus': (t[21], 1, 2, 0), 'chili': (t[22], 1, 1, 0), 'okra': (tint(t[22], -85, .7), 1, 1, 0), 'pumpkin': (t[23], 2, 2, 0),
    'apple': (mirrored(t[24], CHERRY, 139), 1, 1, 0), 'orange': (tint(mirrored(t[25], WEDGE, 150), -14, 1.1, .97), 1, 1, 0), 'lemon': (largest(cut(t[25], WEDGE)), 1, 1, 0),
    'shaker': (t[26], 1, 1, 0), 'shaker_grey': (tint(t[26], 0, .4, .85), 1, 1, 0), 'shaker_green': (tint(t[26], 0, 2.6, .95, 90), 1, 1, 0), 'shaker_roe': (tint(t[26], 0, 2.6, .95, 25), 1, 1, 0), 'shaker_gold': (tint(t[26], 0, 2.4, 1, 48), 1, 1, 0),
    'oilcan': (t[27], 1, 1, 0), 'oilcan_yellow': (tint(t[27], -115, 1.5, 1.1, only=(110, 230)), 1, 1, 0), 'honey': (t[28], 1, 1, 0), 'maple': (tint(t[28], -18, 1.1, .85), 1, 1, 0),
    'bottle': (t[29], 1, 2, 0), 'bottle_dark': (tint(t[29], 20, .7, .6), 1, 2, 0), 'bottle_wine': (tint(t[29], -35, 1.1, .85), 1, 2, 0), 'bottle_white': (tint(t[29], 20, .25, 1.35), 1, 2, 0), 'bottle_gold': (tint(t[29], 32, 1, 1.25), 1, 2, 0),
    'cheese': (t[30], 1, 1, 0), 'butter': (largest(cut(t[30], BUTTER)), 1, 1, 0), 'curry': (tint(largest(cut(t[30], BUTTER)), -18, 1.5, .82), 1, 1, 0),
    'soup': (t[31], 1, 1, 0), 'soup_gold': (tint(t[31], 6, 1.8, 1.05), 1, 1, 0), 'tea': (tint(t[31], 45, 1.2, .8), 1, 1, 0),
    'gear': (cut(largest(t[32]), [(150,384),(384,384),(384,130),(255,150),(150,300)], False), 1, 1, 0), 'battery': (t[34], 1, 2, 0), 'battery_dead': (tint(t[34], -90, .7, .7), 1, 2, 0), 'cable': (t[35], 2, 2, 0),
    'steel': (t[36], 2, 2, 0), 'brick': (largest(cut(t[37], BRICK)), 1, 1, 0), 'tin': (largest(cut(t[38], CAN)), 1, 1, 0), 'tin_red': (tint(largest(cut(t[38], CAN)), -20, 1.6, .95), 1, 1, 0), 'tin_white': (tint(largest(cut(t[38], CAN)), 150, .5, 1.05), 1, 1, 0),
    'boot': (t[39], 2, 2, 0), 'lid': (largest(cut(t[40], LID)), 2, 2, 0), 'lid_copper': (tint(largest(cut(t[40], LID)), 0, 3.2, 1, 24), 2, 2, 0), 'pan': (largest(t[41]), 2, 2, 0),
    'crate': (largest(cut(t[42], CRATE)), 2, 2, 0), 'scroll': (largest(cut(t[43], SCROLL)), 1, 2, 38), 'paper': (tint(largest(cut(t[43], SCROLL)), 0, .3, .95), 1, 2, 38), 'guitar': (t[44], 2, 3, 14),
    'rope': (holes(largest(t[46])), 1, 2, 24), 'signal': (t[47], 1, 1, 0),
}
art = {k: fit(*v) for k, v in P.items()}
if (Path(drawn) / 'plate.png').exists():
    for f in sorted(glob.glob(drawn + '/*.png')):
        im = Image.open(f).convert('RGBA'); art[Path(f).stem] = fit(im, im.width // 192, im.height // 192)
if __name__ == '__main__':
    code = (root / 'items-extra.js').read_text('utf-8')
    used = set(re.findall(r'\b[a-z]+(?:_[a-z]+)*\b', code[code.index('const PICTURE_OF'):code.index('// places:')])) if 'const PICTURE_OF' in code else set(art)
    names = sorted((k for k in art if k in used), key=lambda k: (-art[k].height, -art[k].width, k)); print('unused:', sorted(set(art) - set(names)))
    COLS = 24; place = {}; occ = set()
    for k in names:
        w, h = art[k].width // CELL, art[k].height // CELL; y = 0
        while k not in place:
            for x in range(COLS - w + 1):
                if all((x + i, y + j) not in occ for i in range(w) for j in range(h)):
                    place[k] = (x, y, w, h); occ |= {(x + i, y + j) for i in range(w) for j in range(h)}; break
            y += 1
    R = max(y + h for x, y, w, h in place.values()); sheet = Image.new('RGBA', (COLS * CELL, R * CELL))
    for k, (x, y, w, h) in place.items(): sheet.paste(art[k], (x * CELL, y * CELL))
    px = np.asarray(sheet).copy(); px[px[..., 3] < 8] = 0
    Image.fromarray(px).save(root / 'art/pack.webp', quality=int(os.environ.get('Q', 48)), alpha_quality=60, method=6)
    print(len(place), 'pictures', sheet.size, (root / 'art/pack.webp').stat().st_size)
    info = root / 'docs/art/attribution.json'; info.write_text(re.sub(r'("pack.webp", "size": )\[\d+, \d+\]', rf'\1[{sheet.width}, {sheet.height}]', info.read_text('utf-8')), 'utf-8')
    if '// places:' in code:
        body = f"const SHEET = [{COLS}, {R}], PLACES = {{ " + ', '.join(f"{k}: '{x} {y} {w} {h}'" for k, (x, y, w, h) in place.items()) + ' };'
        code = re.sub(r'(// places:.*?\n\s*)const SHEET.*?\n', lambda m: m[1] + body + '\n', code); (root / 'items-extra.js').write_text(code, 'utf-8')

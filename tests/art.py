# python tests/art.py  (Pillow, numpy). Checks the shipped art and writes docs/art/contact.png.
import importlib, json, pathlib, sys
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).parent.parent
art = json.loads((root / 'docs/art/attribution.json').read_text('utf-8'))
listed = {a['file'] for a in art['assets']}
assert listed == {p.name for p in (root / 'art').iterdir() if p.is_file()}, 'attribution and art/ differ'
code = ''.join((root / f).read_text('utf-8') for f in ('iso-scene.js', 'adventure.js', 'styles.css', 'sw.js'))
seen, total = set(), 0
for a in art['assets']:
    path = root / 'art' / a['file']
    total += path.stat().st_size
    assert a['file'] in code
    im = Image.open(path)
    if 'cols' not in a:
        assert im.size == tuple(a['size']), (a['file'], im.size)
        continue
    px = np.asarray(im.convert('RGBA')).astype(int)
    h, w = px.shape[0] // a['rows'], px.shape[1] // a['cols']
    assert (w, h) == (a['cell'], a['cell']), (a['file'], w, h)
    for n in range(a['cols'] * a['rows']):
        c = px[n // a['cols'] * h:(n // a['cols'] + 1) * h, n % a['cols'] * w:(n % a['cols'] + 1) * w]
        r, g, b, al = (c[..., i] for i in range(4))
        solid = al > 200
        if n not in a.get('filled', [n]):
            assert not al.any()
            continue
        name = (a['file'], n)
        assert .06 < solid.mean() < .9, (name, solid.mean())
        assert not al[0].any() and not al[:, 0].any() and not al[:, -1].any(), (name, 'touches the cell edge')
        assert name == ('wallart.png', 7) or ((r < 110) & (g < 85) & (b < 85) & solid).sum() > 60, (name, "no dark outline")
        key = (g - np.maximum(r, b) > 90) if a['key'] == 'green' else (np.minimum(r, b) - g > 90)
        assert n in a.get('violet', []) or (key & (al > 60)).sum() < 12, (name, 'backdrop colour left', int((key & (al > 60)).sum()))   # violet: cells painted violet on purpose, on a white backdrop
        if a['file'] == 'people.png':
            foot = np.where(solid.any(1))[0].max()
            assert 192 <= foot <= 196, (name, 'feet off the ground line', foot)
        sig = c.tobytes()
        assert sig not in seen, (name, 'duplicate')
        seen.add(sig)
assert total < 13_100_000, total   # raised for the radar way of exploring (four lands, cockpit and hand-held set, .68 MB), for the four task UI theme covers (quest-cover-*.webp, .3 MB), for the people of the street who can sit (sit-walkers.webp, .15 MB), for the ten dark-cuisine decorations (.2 MB), for the painted medals and avatar frames (medals.webp, frames.webp, .8 MB), for the fun week (.25 MB), the three curio foods with their served pictures (.05 MB), the nine rugs of rugs.webp (flat textures and their pictures, up to .3 MB), for asym-back.webp true 4-direction sprites, the five sign boards of the diner (.11 MB), the cruise poster in layers (.16 MB), the chests (.15 MB), the show of the knife duels (.6 MB), the figures that hold a dish up (.26 MB), the pointer's faces, strikes and wreaths (.15 MB), the shards and the end letters of the fights (.43 MB), the stove fire of the fights (.1 MB), the plated foods and vessels (1.8 MB), the codex pictures and the entrances (.35 MB), ten pieces of furniture (.17 MB), the ultra-rares (.2 MB), eighteen fine materials with their served pictures and four pieces of gear (.25 MB)
sheet = Image.open(root / 'art/plate.jpg').convert('RGBA').resize((1600, 2400))
y = 0
for f in ('people.png', 'furn.png', 'icons.png'):
    im = Image.open(root / 'art' / f).convert('RGBA')
    sheet.alpha_composite(im, (0, y))
    y += im.height
sheet.alpha_composite(Image.open(root / 'art/furn-icons.png').convert('RGBA'), (500, y - 384))
sheet.convert('RGB').save(root / 'docs/art/contact.png')
print('Art passed:', len(seen), 'sprites,', round(total / 1e6, 2), 'MB')
# The phones fetch only pictures whose fingerprint changed, so the list must be right.
sys.path.insert(0, str(root / 'tools'))
assert importlib.import_module('art-sums').sums() == json.loads((root / 'art-sums.json').read_text('utf-8')), 'run python tools/art-sums.py'
# The story list shows small copies: one for the first picture of every scene, kept on the phone, and made from the picture as it is now.
from PIL import ImageChops, ImageStat
thumbs = importlib.import_module('story-thumbs')
sw_text = (root / 'sw.js').read_text('utf-8')
for name in thumbs.firsts():
    assert f"'./art/story/thumb/{name}.webp'" in sw_text, 'not in sw.js: thumb ' + name
    off = ImageStat.Stat(ImageChops.difference(thumbs.small(name), Image.open(root / f'art/story/thumb/{name}.webp').convert('RGB'))).mean
    assert sum(off) / 3 < 16, ('run python tools/story-thumbs.py', name, off)
# Full-size story pictures are precached by sw.js (fingerprint-tracked via art-sums.json).
for p in sorted((root / 'art/story').glob('*.webp')):
    assert f"'./art/story/{p.name}'" in sw_text, 'not in sw.js: story ' + p.name

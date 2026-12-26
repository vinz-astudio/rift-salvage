# python3 tests/pack.py  (Pillow, numpy, node). Every item takes the cells its picture fills, and sizes make sense next to each other.
import json, pathlib, subprocess
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).parent.parent
js = """const fs=require('fs'),vm=require('vm'),c=vm.createContext({window:{},console,document:{}});for(const f of['data','items-extra'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),c);
const D=c.window.RIFT_DATA;console.log(JSON.stringify({pack:D.PACK,items:Object.fromEntries(Object.entries(D.ITEMS).map(([k,v])=>[k,[v.pic,v.shape,D.getStackCap(k)]]))}))"""
d = json.loads(subprocess.check_output(['node', '-e', js], cwd=root)); places = d['pack']['places']
sheet = np.asarray(Image.open(root / 'art/pack.webp').convert('RGBA'))[..., 3] > 60; C = sheet.shape[1] // d['pack']['sheet'][0]
assert sheet.shape == (d['pack']['sheet'][1] * C, d['pack']['sheet'][0] * C)
CAP = {1: 500, 2: 400, 3: 300, 4: 200, 6: 100, 8: 50}; size = {}
for id, (pic, shape, cap) in d['items'].items():
    assert pic in places, (id, 'has no picture')
    w, h = (max(p[k] for p in shape) + 1 for k in (0, 1)); size[id] = w * h
    assert len(shape) == w * h, (id, 'is not a full rectangle'); assert cap == CAP[w * h], (id, cap)
    x, y, pw, ph = places[pic]; assert w * ph == h * pw, (id, 'picture and cells have other proportions')
owner = {}
for id, (pic, _, _) in d['items'].items(): assert owner.setdefault(pic, id) == id, (id, owner[pic], 'share the picture', pic)
for pic, (x, y, w, h) in places.items():
    a = sheet[y * C:(y + h) * C, x * C:(x + w) * C]; ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]; fx, fy = np.ptp(xs) / a.shape[1], np.ptp(ys) / a.shape[0]
    assert max(fx, fy) > .85 and min(fx, fy) > .6, (pic, round(fx, 2), round(fy, 2), 'does not fill its cells')
for big, small in (('guitar_case', 'j_canvas_tarp'), ('m_pure_ham', 'm_mutant_rib'), ('m_phoenix_wing', 'crow_wing'), ('guitar_case', 'rotten_boot'), ('rotten_boot', 'j_old_shoe_r'), ('j_old_shoe_r', 'empty_can'), ('m_pure_ham', 'mutant_rat'), ('s_snow_crab', 's_rad_crab_s'), ('p_pumpkin', 'smog_onion'), ('pure_salmon', 'rad_fish'), ('rad_fish', 's_anchovy'), ('j_coal_shovel', 'j_cloth_glove'), ('phoenix_egg', 'm_crystal_egg')):
    assert size[big] > size[small], (big, small)
print('Pack passed:', len(size), 'items,', len(places), 'pictures')

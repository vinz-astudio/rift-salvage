# python tools/build-tanks.py  (Pillow, numpy). Makes art/tanks.webp from the eel pool in art/growth.webp:
# the same pool with nobody in it, filled with water, culture gel (pink) and brew (amber).
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

art = pathlib.Path(__file__).parent.parent / 'art'
sheet = Image.open(art / 'growth.webp').convert('RGBA')
cell = sheet.width // 3
pool = sheet.crop((0, cell * 2, cell, cell * 3))
# The eel sits in still water: cover it with the water right beside it.
eel = (150, 144, 246, 206)
patch = pool.crop((eel[0] + 8, eel[1] - 44, eel[2] + 8, eel[3] - 44))
mask = Image.new('L', patch.size)
ImageDraw.Draw(mask).ellipse((5, 5, patch.width - 6, patch.height - 6), fill=255)
pool.paste(patch, eel[:2], mask.filter(ImageFilter.GaussianBlur(3)))

def tint(im, rgb):
    px = np.asarray(im).astype(float)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    water = np.clip((np.minimum(g, b) - r - 25) / 45, 0, 1)[..., None]
    light = px[..., :3].mean(-1, keepdims=True) / 150
    px[..., :3] = px[..., :3] * (1 - water) + np.clip(np.array(rgb) * light, 0, 255) * water
    return Image.fromarray(px.astype('uint8'), 'RGBA')

out = Image.new('RGBA', (cell * 3, cell))
for i, im in enumerate([pool, tint(pool, (226, 122, 138)), tint(pool, (222, 160, 62))]):
    out.paste(im, (cell * i, 0))
# A plot is about 160 px wide on a phone, so 200 px cells are sharp enough and keep art/ under its size limit.
out.resize((600, 200), Image.LANCZOS).save(art / 'tanks.webp', quality=50, alpha_quality=80, method=6)

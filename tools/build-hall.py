# python tools/build-hall.py  (Pillow, numpy). Makes art/hall.webp from art/greenhouse.webp:
# a strip of the greenhouse floor that can be put in at the cut line any number of times, so the factory grows longer.
import pathlib
import numpy as np
from PIL import Image

art = pathlib.Path(__file__).parent.parent / 'art'
CUT, FADE = 1150, 36                       # the line where strips go in (styles.css: --cut), and the length of the blend
px = np.asarray(Image.open(art / 'greenhouse.webp').convert('RGB')).astype(float)
# The strip is the floor right above the cut. Its length must match the tile pattern, or the seam shows.
def seam(n): return np.abs(px[CUT - 90:CUT, 150:870] - px[CUT - n - 90:CUT - n, 150:870]).mean()
n = min(range(560, 612), key=seam)
strip = px[CUT - n:CUT].copy()
# Its first rows blend from what the cut would show next: the floor below the cut.
k = np.linspace(0, 1, FADE)[:, None, None]
strip[:FADE] = px[CUT:CUT + FADE] * (1 - k) + strip[:FADE] * k
print('strip', n, 'px =', round(n / px.shape[0] * 100, 2), '% of the view, seam', round(seam(n), 1))
Image.fromarray(strip.astype('uint8')).save(art / 'hall.webp', quality=60, method=6)

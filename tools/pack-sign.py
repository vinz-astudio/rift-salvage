"""Makes the boards for the name of a diner (.diner-sign in styles.css) from the painted originals. Run from the game root: python tools/pack-sign.py <folder with the originals>
Originals: sign-wood, sign-arch, sign-wide, sign-neon, sign-rift (.png, 1536 x 512, clear ground), one for each shop front (FRONT_STYLES in data.js).
All keep one frame of 768 x 256: the game stretches x 250 to 625, so that part must look the same from side to side. This prints how far it does not."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

src, art = Path(sys.argv[1]), Path('art')
for name in ('wood', 'arch', 'wide', 'neon', 'rift'):
    file = src / f'sign-{name}.png'
    if not file.exists():
        print(name, 'is not there yet'); continue
    im = Image.open(file).convert('RGBA').resize((768, 256), Image.LANCZOS)
    mid = np.asarray(im).astype(int)[:, 250:625]
    out = art / f'sign-{name}.webp'; im.save(out, quality=88, method=6)
    print(name, out.stat().st_size // 1024, 'KB, uneven', round(float(mid.std(axis=1).mean()), 1), '- clear corner' if im.getpixel((0, 0))[3] < 10 else '- THE GROUND IS NOT CLEAR')

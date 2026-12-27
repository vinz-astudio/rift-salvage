"""Cuts the painted pictures of the knife duel show (duel-stage.js) for the game. Run from the game root: python tools/pack-duel.py <folder with the originals>
Originals: duel-stage, duel-tofu, duel-ring, duel-frame, duel-words, duel-wipe, duel-knife (.png, all but the stage with a clear ground)."""
import sys
from pathlib import Path
from PIL import Image

src, art = Path(sys.argv[1]), Path('art')
pic = lambda name: Image.open(src / f'duel-{name}.png').convert('RGBA')


def solid(im):
    """The box of what is painted, without the faint haze round it."""
    return im.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()


def save(im, name, quality=86):
    im.save(art / f'duel-{name}.webp', quality=quality, method=6)
    print(name, im.size, (art / f'duel-{name}.webp').stat().st_size // 1024, 'KB')


def fit(im, w, h):
    """The painted part in the middle of an empty cell, as large as it goes."""
    im = im.crop(solid(im)); k = min(w / im.width, h / im.height)
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


def sheet(cells, w, h, cols):
    out = Image.new('RGBA', (w * cols, h * -(-len(cells) // cols)))
    for i, c in enumerate(cells):
        out.alpha_composite(c, (i % cols * w + (w - c.width) // 2, i // cols * h + (h - c.height) // 2))
    return out


save(pic('stage').convert('RGB').resize((810, 1440), Image.LANCZOS), 'stage', 80)

# Tofu: the four blocks fill exactly 80% of their cell and are exactly square, because the game cuts them along the lines of the board.
im = pic('tofu'); w, h = im.width / 4, im.height / 2
cells = [im.crop((round(i % 4 * w), round(i // 4 * h), round((i % 4 + 1) * w), round((i // 4 + 1) * h))) for i in range(8)]
save(sheet([c.crop(solid(c)).resize((288, 288), Image.LANCZOS) for c in cells[:4]] + [fit(c, 344, 344) for c in cells[4:]], 360, 360, 4), 'tofu')

im = pic('ring'); save(im.crop(solid(im)).resize((760, 760), Image.LANCZOS), 'ring')

# The frame: its upper part, its lower part, and a plain piece of the pipes that is stretched between them on a tall screen.
im = pic('frame').resize((900, 1599), Image.LANCZOS)
save(im.crop((0, 0, 900, 1010)), 'top'); save(im.crop((0, 1130, 900, 1599)), 'low'); save(im.crop((0, 1000, 900, 1016)), 'side')

im = pic('words'); half = round(im.height * .523)
word = fit(im.crop((0, 0, im.width, half)), 1200, 300); digits = [fit(im.crop((round(i * im.width / 4), half, round((i + 1) * im.width / 4), im.height)), 290, 290) for i in range(4)]
out = Image.new('RGBA', (1200, 600)); out.alpha_composite(word, ((1200 - word.width) // 2, (300 - word.height) // 2)); out.alpha_composite(sheet(digits, 300, 300, 4), (0, 300)); save(out, 'words')

im = pic('wipe'); w = im.width / 3
save(sheet([fit(im.crop((round(i * w), 0, round((i + 1) * w), im.height)), 592, 592) for i in range(3)], 600, 600, 3), 'wipe', 82)

# The keeper's knife stands upright, the handle at the foot of its cell. Beside it the glint.
im = pic('knife'); w = im.width // 2
save(sheet([fit(im.crop((0, 0, w, im.height)), 460, 460), fit(im.crop((w, 0, im.width, im.height)), 460, 460)], 480, 480, 2), 'knife')

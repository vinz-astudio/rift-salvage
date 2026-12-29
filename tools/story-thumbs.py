"""Makes the small pictures of the story list (art/story/thumb/) from the first picture of every scene of story.js.

Run it after a story picture or scene changes, then add new names to sw.js and run tools/art-sums.py (tests/art.py checks all three).
"""
import io, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).parent.parent
SIZE = (216, 144)   # the list shows 72 x 48, on screens of three dots to the point


def firsts():
    return sorted(set(re.findall(r"pics:\s*\[\s*\[\s*'([\w-]+)'", (ROOT / 'story.js').read_text('utf-8'))))


def small(name):
    return Image.open(ROOT / f'art/story/{name}.webp').convert('RGB').resize(SIZE, Image.LANCZOS)


if __name__ == '__main__':
    (ROOT / 'art/story/thumb').mkdir(exist_ok=True)
    for name in firsts():
        out = io.BytesIO()
        small(name).save(out, 'WEBP', quality=80, method=6)
        (ROOT / f'art/story/thumb/{name}.webp').write_bytes(out.getvalue())

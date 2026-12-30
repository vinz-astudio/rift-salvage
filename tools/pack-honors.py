"""Medals and avatar frames: 2x2 sheets on flat magenta (image tool) -> art/medals.webp and art/frames.webp.

python tools/pack-honors.py [folder with m1..m8.png and f1..f6.png]
The cells of the atlases are in the order of honors.js (medals, frames).
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'docs/art/source/iso/honors'
BOSSES = ['boss', 'boss2', 'boss3', 'boss4', 'boss5']
WINS = [b + g for b in BOSSES for g in ('_h', '_x')]
MEDALS = ['story', 'level10', 'level17', 'level23', 'codex50', 'codex75', 'codex90', 'codex100', 'fame1', 'fame2',
          *BOSSES, *WINS, 'fans1', 'fans2', 'rave1', 'rave2', 'rave3', 'rave4']
FRAMES = ['story', 'codex50', 'codex100', 'fame2', *BOSSES, 'bosses', *WINS, 'fans2', 'rave3', 'rave4', 'champ']
# Sheet number -> ids in reading order, as they were ordered from the image tool.
SHEETS = {
    'm': [['story', 'level10', 'level17', 'level23'], ['codex50', 'codex75', 'codex90', 'codex100'], ['fame1', 'fame2', 'boss', 'boss2'],
          ['boss3', 'boss4', 'boss5', 'boss_h'], ['boss_x', 'boss2_h', 'boss2_x', 'boss3_h'], ['boss3_x', 'boss4_h', 'boss4_x', 'boss5_h'],
          ['boss5_x', 'fans1', 'fans2', 'rave1'], ['rave2', 'rave3', 'rave4']],
    'f': [['story', 'codex50', 'codex100', 'fame2'], ['boss', 'boss2', 'boss3', 'boss4'], ['boss5', 'bosses', 'boss_h', 'boss_x'],
          ['boss2_h', 'boss2_x', 'boss3_h', 'boss3_x'], ['boss4_h', 'boss4_x', 'boss5_h', 'boss5_x'], ['fans2', 'rave3', 'rave4', 'champ']],
}
MW, MH, F, HOLE = 128, 151, 288, .55
COLOUR = .9      # Vinz asked for a little more colour than the samples, not much: the sheets came out about a fifth stronger


def key(path):
    px = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    a = np.clip((170 - (np.minimum(px[..., 0], px[..., 2]) - px[..., 1])) / 110, 0, 1)[..., None]
    rgb = np.where(a > .02, (px - (1 - a) * np.array([255, 0, 255])) / np.maximum(a, .02), 0).clip(0, 255)
    return np.dstack([rgb, a * 255]).round().astype('u1')


def objects(px, count):
    """One picture per quadrant: every piece goes to the quadrant its middle is in, specks are dropped."""
    H, W = px.shape[:2]
    n, lab, st, mid = cv2.connectedComponentsWithStats((px[..., 3] > 40).astype('u1'))
    for k in range(count):
        row, col = divmod(k, 2)
        mine = [i for i in range(1, n) if st[i, 4] > 300 and int(mid[i][1] * 2 / H) == row and int(mid[i][0] * 2 / W) == col]
        if not mine:
            raise SystemExit(f'empty cell {k}')
        mask = cv2.dilate(np.isin(lab, mine).astype('u1'), np.ones((5, 5), 'u1')) > 0
        one = px.copy()
        one[~mask] = 0
        yield one


def medal(one, name):
    ys, xs = np.where(one[..., 3] > 60)
    im = Image.fromarray(one[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    s = min((MW - 4) / im.width, (MH - 4) / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    cell = Image.new('RGBA', (MW, MH))
    cell.paste(im, ((MW - im.width) // 2, (MH - im.height) // 2))
    return cell


def frame(one, name):
    """The round hole goes to the middle of the cell, at one size for all."""
    n, lab, st, mid = cv2.connectedComponentsWithStats((one[..., 3] < 60).astype('u1'), connectivity=4)
    edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    inside = [i for i in range(1, n) if i not in edge]
    if not inside:
        raise SystemExit(f'{name}: the ring is not closed')
    i = max(inside, key=lambda i: st[i, 4])
    cx, cy = mid[i]
    s = HOLE * F / (2 * (st[i, 4] / np.pi) ** .5)
    ys, xs = np.where(one[..., 3] > 60)
    reach = s * max(cx - xs.min(), xs.max() - cx, cy - ys.min(), ys.max() - cy)
    if reach > F / 2 - 1:                                     # long ornaments: that frame is drawn a little smaller instead
        print(f'{name}: scaled to {(F / 2 - 1) / reach:.2f}')
        s *= (F / 2 - 1) / reach
    big = Image.fromarray(one).resize((round(one.shape[1] * s), round(one.shape[0] * s)), Image.LANCZOS)
    cell = Image.new('RGBA', (F, F))
    cell.paste(big, (round(F / 2 - cx * s), round(F / 2 - cy * s)))
    return cell


def build(kind, order, cols, w, h, make, out):
    atlas = Image.new('RGBA', (cols * w, -(-len(order) // cols) * h))
    done = set()
    for no, ids in enumerate(SHEETS[kind], 1):
        for name, one in zip(ids, objects(key(SRC / f'{kind}{no}.png'), len(ids))):
            k = order.index(name)
            atlas.paste(make(one, name), (k % cols * w, k // cols * h))
            done.add(name)
    assert done == set(order), set(order) - done
    alpha = atlas.getchannel('A')
    atlas = ImageEnhance.Color(atlas.convert('RGB')).enhance(COLOUR)
    atlas.putalpha(alpha)
    atlas.save(ROOT / 'art' / out, 'WEBP', quality=84, method=6)
    print(out, atlas.size, (ROOT / 'art' / out).stat().st_size)


build('m', MEDALS, 8, MW, MH, medal, 'medals.webp')
build('f', FRAMES, 6, F, F, frame, 'frames.webp')

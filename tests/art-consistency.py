# python tests/art-consistency.py  (Pillow, numpy, opencv-python)
# Verifies art-mechanics decoupling and v13.36 color/contrast/isometric consistency bands.
import pathlib
import re
import cv2
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
ART = ROOT / 'art'


def stats_rgba(arr):
    if arr.shape[2] == 4:
        mask = arr[..., 3] > 180
        rgb = arr[..., :3][mask]
    else:
        rgb = arr.reshape(-1, 3)
    rgb_u8 = rgb.reshape(-1, 1, 3).astype(np.uint8)
    lab = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(float)
    hsv = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2HSV).reshape(-1, 3).astype(float)
    L = lab[:, 0] * (100.0 / 255.0)
    a = lab[:, 1] - 128.0
    b = lab[:, 2] - 128.0
    sat = hsv[:, 1] / 255.0
    dark = ((rgb[:, 0] < 95) & (rgb[:, 1] < 75) & (rgb[:, 2] < 75)).mean()
    return dict(L=float(L.mean()), L_std=float(L.std()), S=float(sat.mean()), a=float(a.mean()), b=float(b.mean()), dark=float(dark))


def check_decoupling():
    pattern = re.compile(r"""['"]\.\/art\/[^'"]+\?v=""")
    for fname in ('styles.css', 'app.js', 'iso-scene.js', 'adventure.js', 'index.html'):
        text = (ROOT / fname).read_text('utf-8')
        hits = pattern.findall(text)
        assert not hits, f'{fname} has version-coupled art URL: {hits}'


def check_consistency():
    details_arr = np.asarray(Image.open(ART / 'details.webp').convert('RGBA'))
    details = stats_rgba(details_arr)
    trophies = stats_rgba(np.asarray(Image.open(ART / 'trophies-left.webp').convert('RGBA')))
    trophies_f = stats_rgba(details_arr[240:480, 480:720])
    assert trophies['S'] <= 0.48, f"trophies-left S too high: {trophies['S']:.2f}"
    assert abs(trophies['L'] - trophies_f['L']) <= 4.0, f"trophies-left vs front L drift: {trophies['L']:.1f} vs {trophies_f['L']:.1f}"
    assert abs(trophies['S'] - trophies_f['S']) <= 0.08, f"trophies-left vs front S drift: {trophies['S']:.2f} vs {trophies_f['S']:.2f}"

    wa = stats_rgba(np.asarray(Image.open(ART / 'wallart.png').convert('RGBA')))
    assert wa['S'] <= 0.48, f"wallart.png S too high: {wa['S']:.2f}"
    assert wa['L'] <= 61.0, f"wallart.png L too high: {wa['L']:.1f}"

    as_arr = np.asarray(Image.open(ART / 'asym-left.webp').convert('RGBA'))
    out_arr = np.asarray(Image.open(ART / 'outdoor.png').convert('RGBA'))
    furn_arr = np.asarray(Image.open(ART / 'furn.png').convert('RGBA'))
    as_refs = [
        (out_arr, 4, 0), (details_arr, 4, 12), (details_arr, 4, 22), (details_arr, 4, 14),
        (details_arr, 4, 0), (details_arr, 4, 2), (details_arr, 4, 16), (details_arr, 4, 24),
        (details_arr, 4, 28), (details_arr, 4, 4), (details_arr, 4, 10), (furn_arr, 5, 12),
        (furn_arr, 5, 4), (details_arr, 4, 20),
    ]
    for i, (ref_arr, ref_cols, ref_idx) in enumerate(as_refs):
        r, c = divmod(i, 4)
        rr, rc = divmod(ref_idx, ref_cols)
        cs = stats_rgba(as_arr[r * 240:(r + 1) * 240, c * 240:(c + 1) * 240])
        rs = stats_rgba(ref_arr[rr * 240:(rr + 1) * 240, rc * 240:(rc + 1) * 240])
        assert abs(cs['L'] - rs['L']) <= 5.0, f"asym-left cell {i} L drift: {cs['L']:.1f} vs {rs['L']:.1f}"
        assert abs(cs['S'] - rs['S']) <= 0.12, f"asym-left cell {i} S drift: {cs['S']:.2f} vs {rs['S']:.2f}"

    ppl = np.asarray(Image.open(ART / 'people.png').convert('RGBA'))
    r01 = stats_rgba(ppl[0:400])
    r23 = stats_rgba(ppl[400:800])
    assert abs(r23['S'] - r01['S']) <= 0.06, f"people rows2-3 S drift: {r23['S']:.2f} vs {r01['S']:.2f}"
    assert abs(r23['L'] - r01['L']) <= 3.0, f"people rows2-3 L drift: {r23['L']:.1f} vs {r01['L']:.1f}"
    assert abs(r23['b'] - r01['b']) <= 5.0, f"people rows2-3 b* drift: {r23['b']:.1f} vs {r01['b']:.1f}"

    trv = stats_rgba(np.asarray(Image.open(ART / 'travelers.webp').convert('RGBA')))
    assert abs(trv['L'] - r01['L']) <= 4.0, f"travelers L drift: {trv['L']:.1f} vs {r01['L']:.1f}"
    assert trv['dark'] <= 0.30, f"travelers dark% too high: {trv['dark']*100:.1f}%"

    out = stats_rgba(np.asarray(Image.open(ART / 'outdoor.png').convert('RGBA')))
    assert abs(out['L'] - details['L']) <= 3.5, f"outdoor L drift: {out['L']:.1f} vs {details['L']:.1f}"
    assert out['dark'] <= 0.26, f"outdoor dark% too high: {out['dark']*100:.1f}%"

    # Carpet rug (furn.png cell 17) angle check against 2:1 isometric (26.57°)
    furn = np.asarray(Image.open(ART / 'furn.png').convert('RGBA'))
    rug = furn[720:960, 480:720].astype(float)
    g = cv2.cvtColor((165 + (rug[:, :, :3] - 165) * rug[:, :, 3:] / 255).astype('uint8'), cv2.COLOR_RGB2GRAY)
    lines = cv2.createLineSegmentDetector().detect(g)[0]
    hits = []
    for x1, y1, x2, y2 in ([] if lines is None else lines.reshape(-1, 4)):
        if abs(x2 - x1) < 15:
            continue
        ang = abs(np.degrees(np.arctan((y2 - y1) / (x2 - x1))))
        if 15 < ang < 45:
            hits.append((abs(x2 - x1), ang))
    hits.sort(reverse=True)
    assert hits, 'f_carpet_rug: no reference edges'
    rug_ang = float(np.median([a for _, a in hits[:4]]))
    target = float(np.degrees(np.arctan2(25, 50)))
    assert abs(rug_ang - target) <= 2.0, f"f_carpet_rug angle {rug_ang:.1f} deg vs {target:.1f} deg"

    for farm_file in ('greenhouse.webp', 'hall.webp', 'growth.webp', 'tanks.webp'):
        fst = stats_rgba(np.asarray(Image.open(ART / farm_file).convert('RGBA')))
        assert fst['S'] <= 0.54, f"{farm_file} saturation too high: {fst['S']:.2f}"

    print(
        'Consistency passed:',
        f"trophies(L={trophies['L']:.1f},S={trophies['S']:.2f})",
        f"people23(L={r23['L']:.1f},S={r23['S']:.2f},b={r23['b']:.1f})",
        f"travelers(L={trv['L']:.1f},dark={trv['dark']*100:.1f}%)",
        f"outdoor(L={out['L']:.1f},dark={out['dark']*100:.1f}%)",
        f"rug={rug_ang:.1f}deg",
    )


if __name__ == '__main__':
    check_decoupling()
    check_consistency()

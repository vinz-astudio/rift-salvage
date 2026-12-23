# python tools/harmonize-art.py  (Pillow, numpy, opencv-python)
# Applies minimal, non-destructive color, contrast, and isometric-angle harmonization
# to v13.36 art assets without changing sheet dimensions, grids, or gameplay code.
import pathlib
import shutil
import cv2
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
ART = ROOT / 'art'
BACKUP = ROOT / 'docs/art/before-harmonize'
BACKUP_V2 = ROOT / 'docs/art/before-harmonize-v2'

TARGETS = [
    'trophies-left.webp',
    'people.png',
    'travelers.webp',
    'outdoor.png',
    'furn.png',
    'furn-icons.png',
    'greenhouse.webp',
    'hall.webp',
    'growth.webp',
    'tanks.webp',
    'foes.png',
    'advfoes.png',
    'icons.png',
    'social-icons.png',
]

TARGETS_V2 = [
    'details.webp',
    'wallart.png',
    'bosses.webp',
    'asym-left.webp',
]


def backup_originals():
    BACKUP.mkdir(parents=True, exist_ok=True)
    for name in TARGETS:
        src = ART / name
        dst = BACKUP / name
        if src.exists() and not dst.exists():
            shutil.copy2(src, dst)
    BACKUP_V2.mkdir(parents=True, exist_ok=True)
    for name in TARGETS_V2:
        src = ART / name
        dst = BACKUP_V2 / name
        if src.exists() and not dst.exists():
            shutil.copy2(src, dst)


def stats(arr):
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


def grade_rgb(rgb, *, l_shift=0.0, l_scale=1.0, l_pivot=50.0, s_scale=1.0, a_shift=0.0, b_shift=0.0, b_scale=1.0, shadow_lift=0.0, warm_shadow=True):
    """Adjusts RGB in Lab/HSV space cleanly without touching alpha."""
    u8 = rgb.astype(np.uint8)
    lab = cv2.cvtColor(u8, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[..., 0] * (100.0 / 255.0)
    a = lab[..., 1] - 128.0
    b = lab[..., 2] - 128.0

    # Lift crushed shadows smoothly (strongest near L=0, fades to 0 by L=42)
    if shadow_lift != 0.0:
        w = np.clip(1.0 - L / 42.0, 0.0, 1.0) ** 1.6
        L = L + shadow_lift * w
        if warm_shadow:
            a = a + (shadow_lift * 0.14) * w
            b = b + (shadow_lift * 0.22) * w

    L = (L - l_pivot) * l_scale + l_pivot + l_shift
    a = a + a_shift
    b = b * b_scale + b_shift

    lab[..., 0] = np.clip(L * (255.0 / 100.0), 0.0, 255.0)
    lab[..., 1] = np.clip(a + 128.0, 0.0, 255.0)
    lab[..., 2] = np.clip(b + 128.0, 0.0, 255.0)
    out = cv2.cvtColor(lab.astype(np.uint8), cv2.COLOR_LAB2RGB)

    if s_scale != 1.0:
        hsv = cv2.cvtColor(out, cv2.COLOR_RGB2HSV).astype(np.float32)
        hsv[..., 1] = np.clip(hsv[..., 1] * s_scale, 0.0, 255.0)
        out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    return out


def apply_grade(arr, **kwargs):
    out = arr.copy()
    if out.shape[2] == 4:
        mask = out[..., 3] > 0
        rgb = out[..., :3].copy()
        rgb[mask] = grade_rgb(rgb[mask].reshape(-1, 1, 3), **kwargs).reshape(-1, 3)
        out[..., :3] = rgb
    else:
        out = grade_rgb(out, **kwargs)
    return out


def save_png(im, path):
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)


def resize_premultiplied(rgba, w, h):
    f = rgba.astype(np.float32) / 255.0
    f[..., :3] *= f[..., 3:]
    ch = [np.asarray(Image.fromarray(f[..., i]).resize((w, h), Image.Resampling.LANCZOS)) for i in range(4)]
    f = np.dstack(ch).clip(0.0, 1.0)
    f[..., :3] = np.where(f[..., 3:] > 0.004, f[..., :3] / np.maximum(f[..., 3:], 0.004), 0.0)
    return (f.clip(0.0, 1.0) * 255.0).round().astype(np.uint8)


def squash_cell_vertical(arr, cols, cell_idx, cell_size, v_scale, h_scale=1.0):
    r, c = divmod(cell_idx, cols)
    y0, y1 = r * cell_size, (r + 1) * cell_size
    x0, x1 = c * cell_size, (c + 1) * cell_size
    cell = arr[y0:y1, x0:x1].copy()
    ys, xs = np.where(cell[..., 3] > 20)
    by0, by1 = int(ys.min()), int(ys.max()) + 1
    bx0, bx1 = int(xs.min()), int(xs.max()) + 1
    crop = cell[by0:by1, bx0:bx1]
    new_h = min(cell_size - 4, max(1, round(crop.shape[0] * v_scale)))
    new_w = min(cell_size - 4, max(1, round(crop.shape[1] * h_scale)))
    squashed = resize_premultiplied(crop, new_w, new_h)
    blank = np.zeros_like(cell)
    ny0 = max(2, by1 - new_h)
    ny1 = ny0 + new_h
    nx0 = max(2, min(cell_size - 2 - new_w, round((bx0 + bx1) / 2 - new_w / 2)))
    blank[ny0:ny1, nx0:nx0 + new_w] = squashed
    out = arr.copy()
    out[y0:y1, x0:x1] = blank
    return out


def harmonize():
    backup_originals()
    report = []

    def load_src(name):
        return np.asarray(Image.open(BACKUP / name).convert('RGBA' if (BACKUP / name).suffix in ('.png', '.webp') else 'RGB'))

    # 1. trophies-left.webp -> match details.webp cells 6-7 (L~46.3, S~0.38, a~6.4, b~11.5)
    src = np.asarray(Image.open(BACKUP / 'trophies-left.webp').convert('RGBA'))
    b_st = stats(src)
    dst = apply_grade(src, l_shift=2.5, l_scale=0.92, l_pivot=45.0, s_scale=0.72, a_shift=-7.0, b_shift=-9.0)
    Image.fromarray(dst, 'RGBA').save(ART / 'trophies-left.webp', quality=90, method=6)
    report.append(('trophies-left.webp', b_st, stats(dst)))

    # 2. people.png -> grade ONLY rows 2-3 (y=400..800) to match rows 0-1 (L~51.6, S~0.45, b~16.0)
    src = np.asarray(Image.open(BACKUP / 'people.png').convert('RGBA'))
    b_st = stats(src[400:800])
    dst = src.copy()
    dst[400:800] = apply_grade(src[400:800], l_shift=-0.8, l_scale=0.90, l_pivot=51.5, s_scale=0.98, b_shift=-8.5, shadow_lift=2.0)
    save_png(Image.fromarray(dst, 'RGBA'), ART / 'people.png')
    report.append(('people.png[rows2-3]', b_st, stats(dst[400:800])))

    # 3. travelers.webp -> lift crushed darks & midtones to match people.png rows 0-1
    src = np.asarray(Image.open(BACKUP / 'travelers.webp').convert('RGBA'))
    b_st = stats(src)
    dst = apply_grade(src, l_shift=4.8, l_scale=0.95, l_pivot=48.0, s_scale=1.10, shadow_lift=13.0)
    Image.fromarray(dst, 'RGBA').save(ART / 'travelers.webp', quality=90, method=6)
    report.append(('travelers.webp', b_st, stats(dst)))

    # 4. outdoor.png -> lift exposure & crushed shadows to match details.webp / furn.png
    src = np.asarray(Image.open(BACKUP / 'outdoor.png').convert('RGBA'))
    b_st = stats(src)
    dst = apply_grade(src, l_shift=5.5, l_scale=0.98, l_pivot=46.0, s_scale=1.08, shadow_lift=4.5)
    save_png(Image.fromarray(dst, 'RGBA'), ART / 'outdoor.png')
    report.append(('outdoor.png', b_st, stats(dst)))

    # 5. furn.png & furn-icons.png cell 17 (f_carpet_rug): squash vertical 0.895 to align 29.2° -> ~26.5°
    src_f = np.asarray(Image.open(BACKUP / 'furn.png').convert('RGBA'))
    dst_f = squash_cell_vertical(src_f, 5, 17, 240, 0.895)
    save_png(Image.fromarray(dst_f, 'RGBA'), ART / 'furn.png')
    src_fi = np.asarray(Image.open(BACKUP / 'furn-icons.png').convert('RGBA'))
    dst_fi = squash_cell_vertical(src_fi, 5, 17, 96, 0.895)
    save_png(Image.fromarray(dst_fi, 'RGBA'), ART / 'furn-icons.png')
    report.append(('furn.png[cell17]', stats(src_f[720:960, 480:720]), stats(dst_f[720:960, 480:720])))

    # 6. Farm set -> soften neon-yellow saturation to blend with warm desert diner
    for name, s_sc, b_sh, l_sh in [
        ('greenhouse.webp', 0.80, -10.0, -3.5),
        ('hall.webp',       0.78, -14.0, -5.0),
        ('growth.webp',     0.78,  -8.0, -1.0),
        ('tanks.webp',      0.82,  -7.0, -1.5),
    ]:
        src = np.asarray(Image.open(BACKUP / name).convert('RGBA'))
        b_st = stats(src)
        dst = apply_grade(src, l_shift=l_sh, s_scale=s_sc, b_shift=b_sh)
        Image.fromarray(dst, 'RGBA').save(ART / name, quality=88, method=6)
        report.append((name, b_st, stats(dst)))

    # 7. Combat & UI sprites -> trim hot saturation; lift social-icons crushed darks
    for name, s_sc, l_sh, sh_lift in [
        ('foes.png',         0.86,  1.5,  5.0),
        ('advfoes.png',      0.88,  0.0,  2.0),
        ('icons.png',        0.86,  0.0,  2.0),
        ('social-icons.png', 0.88,  2.0, 12.0),
    ]:
        src = np.asarray(Image.open(BACKUP / name).convert('RGBA'))
        b_st = stats(src)
        dst = apply_grade(src, l_shift=l_sh, s_scale=s_sc, shadow_lift=sh_lift)
        save_png(Image.fromarray(dst, 'RGBA'), ART / name)
        report.append((name, b_st, stats(dst)))

    # 8. details.webp -> per-cell consistency (trophies 06-07, dark 00-03/31, hot 18-21/27, fridge 28-29)
    det_src = np.asarray(Image.open(BACKUP_V2 / 'details.webp').convert('RGBA'))
    det_dst = det_src.copy()
    det_rules = {
        (0, 1, 2, 3, 31): dict(l_shift=6.5, l_scale=0.96, l_pivot=42.0, s_scale=1.02, shadow_lift=9.0),
        (6, 7):           dict(l_shift=4.5, l_scale=0.92, l_pivot=45.0, s_scale=0.64, a_shift=-8.5, b_shift=-10.5),
        (18, 19, 20, 21, 27): dict(l_shift=0.5, s_scale=0.80, b_shift=-4.0),
        (28,):            dict(l_shift=-5.0, l_scale=0.96, l_pivot=55.0),
        (29,):            dict(l_shift=3.0, l_scale=0.98, l_pivot=50.0),
    }
    for idxs, kw in det_rules.items():
        for i in idxs:
            r, c = divmod(i, 4)
            det_dst[r * 240:(r + 1) * 240, c * 240:(c + 1) * 240] = apply_grade(
                det_src[r * 240:(r + 1) * 240, c * 240:(c + 1) * 240], **kw
            )
    Image.fromarray(det_dst, 'RGBA').save(ART / 'details.webp', quality=95, method=6)
    report.append(('details.webp[tuned]', stats(det_src), stats(det_dst)))

    # 9. wallart.png -> warm vintage diner wall band (except cell 7 neon gets gentler trim)
    wa_src = np.asarray(Image.open(BACKUP_V2 / 'wallart.png').convert('RGBA'))
    wa_dst = wa_src.copy()
    for i in range(12):
        r, c = divmod(i, 4)
        cell = wa_src[r * 200:(r + 1) * 200, c * 200:(c + 1) * 200]
        kw = dict(l_shift=-4.0, s_scale=0.88) if i == 7 else dict(l_shift=-4.5, l_scale=0.92, l_pivot=56.0, s_scale=0.80, b_shift=-5.5)
        wa_dst[r * 200:(r + 1) * 200, c * 200:(c + 1) * 200] = apply_grade(cell, **kw)
    save_png(Image.fromarray(wa_dst, 'RGBA'), ART / 'wallart.png')
    report.append(('wallart.png', stats(wa_src), stats(wa_dst)))

    # 10. bosses.webp -> match advfoes.png contrast & saturation
    bo_src = np.asarray(Image.open(BACKUP_V2 / 'bosses.webp').convert('RGBA'))
    bo_dst = apply_grade(bo_src, l_shift=-1.0, l_scale=1.08, l_pivot=50.0, s_scale=1.22)
    Image.fromarray(bo_dst, 'RGBA').save(ART / 'bosses.webp', quality=90, method=6)
    report.append(('bosses.webp', stats(bo_src), stats(bo_dst)))

    # 11. asym-left.webp -> soft 65% match to each item's rot=0 reference cell
    as_src = np.asarray(Image.open(BACKUP_V2 / 'asym-left.webp').convert('RGBA'))
    as_dst = as_src.copy()
    out_arr = np.asarray(Image.open(ART / 'outdoor.png').convert('RGBA'))
    furn_arr = np.asarray(Image.open(ART / 'furn.png').convert('RGBA'))
    refs = [
        (out_arr, 4, 0), (det_dst, 4, 12), (det_dst, 4, 22), (det_dst, 4, 14),
        (det_dst, 4, 0), (det_dst, 4, 2), (det_dst, 4, 16), (det_dst, 4, 24),
        (det_dst, 4, 28), (det_dst, 4, 4), (det_dst, 4, 10), (furn_arr, 5, 12),
        (furn_arr, 5, 4), (det_dst, 4, 20),
    ]
    for i, (ref_arr, ref_cols, ref_idx) in enumerate(refs):
        r, c = divmod(i, 4)
        rr, rc = divmod(ref_idx, ref_cols)
        cell = as_src[r * 240:(r + 1) * 240, c * 240:(c + 1) * 240]
        ref_cell = ref_arr[rr * 240:(rr + 1) * 240, rc * 240:(rc + 1) * 240]
        cs, rs = stats(cell), stats(ref_cell)
        s_ratio = np.clip((rs['S'] / max(cs['S'], 0.05)), 0.72, 1.55)
        as_dst[r * 240:(r + 1) * 240, c * 240:(c + 1) * 240] = apply_grade(
            cell,
            l_shift=(rs['L'] - cs['L']) * 0.75,
            s_scale=1.0 + (s_ratio - 1.0) * 0.75,
            a_shift=(rs['a'] - cs['a']) * 0.55,
            b_shift=(rs['b'] - cs['b']) * 0.55,
        )
    as_dst = squash_cell_vertical(as_dst, 4, 4, 240, 1.0, 0.86)
    as_dst = squash_cell_vertical(as_dst, 4, 10, 240, 1.0, 0.74)
    Image.fromarray(as_dst, 'RGBA').save(ART / 'asym-left.webp', quality=88, method=6)
    report.append(('asym-left.webp', stats(as_src), stats(as_dst)))

    print(f"{'ASSET':<22} | {'L(old->new)':<14} | {'S(old->new)':<14} | {'b*(old->new)':<14} | {'dark%(old->new)':<16}")
    print('-' * 90)
    for name, o, n in report:
        print(f"{name:<22} | {o['L']:5.1f} -> {n['L']:5.1f} | {o['S']:5.2f} -> {n['S']:5.2f} | {o['b']:5.1f} -> {n['b']:5.1f} | {o['dark']*100:5.1f}% -> {n['dark']*100:5.1f}%")


if __name__ == '__main__':
    harmonize()

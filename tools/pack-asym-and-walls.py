# python tools/pack-asym-and-walls.py
# Keys out #FF00FF from generated sheets, packs art/asym-left.webp (4x4, 240px cells),
# and updates art/wallart.png cells 3-4 (w_lamp, w_lantern).
import pathlib
import shutil
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = pathlib.Path(__file__).resolve().parents[1]
ART = ROOT / 'art'
BACKUP = ROOT / 'docs/art/before-harmonize-v2'
BRAIN_DIR = pathlib.Path(r'C:\Users\vizen\.gemini\antigravity\brain\5d4c8d3a-2df3-44d5-806a-fd4225b33339')

SHEET_A = BRAIN_DIR / 'iso_furniture_sw_sheet_v2_1798022009045.jpg'
SHEET_B = BRAIN_DIR / 'furn_sw_wall_sheet_v3_1798022040332.jpg'
SHEET_C = BRAIN_DIR / 'wasteland_diner_3items_sw_1798022136368.jpg'


def key_magenta(img):
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = np.minimum(r, b) - g
    alpha = np.clip(1.0 - (spill - 40.0) / 130.0, 0.0, 1.0)
    lab, n = nd.label(alpha < 0.98)
    size = nd.sum_labels(np.ones_like(lab), lab, np.arange(n + 1))
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    keep = np.array([i in edge or size[i] > 16 for i in range(n + 1)])
    keep[0] = False
    alpha = np.where(keep[lab], alpha, 1.0)
    over = np.clip(spill, 0, None) * nd.binary_dilation(alpha < 0.98, iterations=3)
    a[..., 0], a[..., 2] = r - over, b - over
    return np.dstack([a, alpha * 255.0]).clip(0, 255).astype(np.uint8)


def extract_grid(path, cols, rows):
    rgba = key_magenta(Image.open(path))
    h, w = rgba.shape[:2]
    out = []
    for i in range(cols * rows):
        r, c = divmod(i, cols)
        y0, y1 = round(h * r / rows), round(h * (r + 1) / rows)
        x0, x1 = round(w * c / cols), round(w * (c + 1) / cols)
        cell = rgba[y0:y1, x0:x1].copy()
        lab, k = nd.label(cell[..., 3] > 40)
        size = nd.sum_labels(np.ones_like(lab), lab, np.arange(k + 1))
        cell[..., 3] = np.where((lab > 0) & (size[lab] < 40), 0, cell[..., 3])
        ys, xs = np.where(cell[..., 3] > 40)
        out.append(cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return out


def resize_premul(rgba, w, h):
    f = rgba.astype(np.float32) / 255.0
    f[..., :3] *= f[..., 3:]
    ch = [np.asarray(Image.fromarray(f[..., i]).resize((w, h), Image.Resampling.LANCZOS)) for i in range(4)]
    f = np.dstack(ch).clip(0.0, 1.0)
    f[..., :3] = np.where(f[..., 3:] > 0.004, f[..., :3] / np.maximum(f[..., 3:], 0.004), 0.0)
    return Image.fromarray((f.clip(0.0, 1.0) * 255.0).round().astype(np.uint8), 'RGBA')


def ref_bbox(sheet_name, cols, cell_idx, cell_sz=240):
    arr = np.asarray(Image.open(ART / sheet_name).convert('RGBA'))
    r, c = divmod(cell_idx, cols)
    cell = arr[r * cell_sz:(r + 1) * cell_sz, c * cell_sz:(c + 1) * cell_sz]
    ys, xs = np.where(cell[..., 3] > 140)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def main():
    BACKUP.mkdir(parents=True, exist_ok=True)
    if not (BACKUP / 'wallart.png').exists():
        shutil.copy2(ART / 'wallart.png', BACKUP / 'wallart.png')

    cells_a = extract_grid(SHEET_A, 4, 2)
    cells_b = extract_grid(SHEET_B, 4, 2)
    cells_c = extract_grid(SHEET_C, 3, 1)

    # Order for asym-left.webp (0..13): (crop, ref_sheet, ref_cols, ref_idx)
    items = [
        (cells_c[0], 'outdoor.png',  4,  0),  # 0: f_counter
        (cells_a[1], 'details.webp', 4, 12),  # 1: f_rust_cat
        (cells_a[2], 'details.webp', 4, 22),  # 2: o_clock
        (cells_a[3], 'details.webp', 4, 14),  # 3: f_holo_menu
        (cells_a[4], 'details.webp', 4,  0),  # 4: o_menu
        (cells_a[5], 'details.webp', 4,  2),  # 5: o_sign
        (cells_a[6], 'details.webp', 4, 16),  # 6: f_coffee
        (cells_a[7], 'details.webp', 4, 24),  # 7: f_gas_range
        (cells_b[0], 'details.webp', 4, 28),  # 8: f_fridge_display
        (cells_c[2], 'details.webp', 4,  4),  # 9: f_aquarium
        (cells_b[2], 'details.webp', 4, 10),  # 10: f_neon_sign
        (cells_b[3], 'furn.png',     5, 12),  # 11: f_water_fountain
        (cells_b[4], 'furn.png',     5,  4),  # 12: f_barrel_stove
        (cells_b[5], 'details.webp', 4, 20),  # 13: o_postbox
    ]

    atlas = Image.new('RGBA', (240 * 4, 240 * 4), (0, 0, 0, 0))
    for i, (crop, ref_sheet, ref_cols, ref_idx) in enumerate(items):
        rx0, ry0, rx1, ry1 = ref_bbox(ref_sheet, ref_cols, ref_idx, 240)
        rw, rh = rx1 - rx0, ry1 - ry0
        s = min(rh / crop.shape[0], rw / crop.shape[1])
        nw, nh = max(1, round(crop.shape[1] * s)), max(1, round(crop.shape[0] * s))
        im = resize_premul(crop, nw, nh)
        # Center horizontally, align bottom to reference bottom
        dx = max(2, min(238 - nw, round((rx0 + rx1) / 2 - nw / 2)))
        dy = max(2, min(238 - nh, ry1 - nh))
        r, c = divmod(i, 4)
        atlas.alpha_composite(im, (c * 240 + dx, r * 240 + dy))

    atlas.save(ART / 'asym-left.webp', quality=88, method=6)
    print('Saved art/asym-left.webp')

    # Update art/wallart.png cells 3 (w_lamp) and 4 (w_lantern)
    wallart = Image.open(BACKUP / 'wallart.png').convert('RGBA')
    for cell_idx, crop in [(3, cells_b[6]), (4, cells_b[7])]:
        r, c = divmod(cell_idx, 4)
        # Clear existing cell
        arr = np.asarray(wallart).copy()
        arr[r * 200:(r + 1) * 200, c * 200:(c + 1) * 200] = 0
        wallart = Image.fromarray(arr, 'RGBA')
        s = 180.0 / max(crop.shape[0], crop.shape[1])
        im = resize_premul(crop, max(1, round(crop.shape[1] * s)), max(1, round(crop.shape[0] * s)))
        wallart.alpha_composite(im, (c * 200 + (200 - im.width) // 2, r * 200 + (200 - im.height) // 2))
    wallart.save(ART / 'wallart.png', optimize=True)
    print('Updated art/wallart.png cells 3-4')


if __name__ == '__main__':
    main()

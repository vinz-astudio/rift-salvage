"""Base model of f_counter (cash desk) for paint-over. Customer side faces -Y, register on the -X end.
Run: blender -b --factory-startup --python tools/furniture-base/counter.py -- <outdir>
"""
import math, pathlib, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from base import *

WOOD, TOP, DEEP, METAL, TAN, KEY, DARK = "96604a", "b47a5c", "6e4433", "b9ada2", "d9a982", "f0d2a8", "4a2c22"
L, D, H = 1.75, 0.76, 0.72      # two floor cells
f, b = -D / 2, D / 2

box((0, 0, H + 0.045), (L + 0.08, D + 0.08, 0.09), TOP, 0.018)
box((0, 0, 0.11), (L, D, 0.06), WOOD)                                   # floor of the desk
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * (L / 2 - 0.045), sy * (D / 2 - 0.045)
        box((x, y, H / 2), (0.11, 0.11, H), WOOD, 0.015)
        for z in (0.07, H - 0.07):
            box((x, y, z), (0.125, 0.125, 0.12), METAL, 0.015)
# planks: customer side and both ends
n = 9
for i in range(n):
    w = (L - 0.18) / n
    box((-L / 2 + 0.09 + w * (i + 0.5), f + 0.045, 0.43), (w - 0.012, 0.05, 0.6), WOOD, 0.008)
for sx in (-1, 1):
    for i in range(3):
        w = (D - 0.18) / 3
        box((sx * (L / 2 - 0.045), -D / 2 + 0.09 + w * (i + 0.5), 0.43), (0.05, w - 0.012, 0.6), WOOD, 0.008)
# cashier side: two drawers under the register (-X), two open shelves on +X
box((-0.06, 0.02, 0.43), (0.06, D - 0.12, 0.6), WOOD)
box((0.36, 0.0, 0.42), (0.8, D - 0.12, 0.05), TOP)
box((0.36, f + 0.12, 0.43), (0.8, 0.02, 0.6), DEEP, 0)
for z in (0.3, 0.57):
    box((-0.44, b - 0.045, z), (0.66, 0.05, 0.25), WOOD, 0.012)
    cyl((-0.44, b - 0.012, z), 0.085, 0.025, KEY, "Y")
    box((-0.44, b - 0.01, z + 0.05), (0.19, 0.03, 0.08), WOOD, 0)

# big chubby cash register near the -X end, keys towards the cashier (+Y)
T = H + 0.09
x = -0.42
box((x, 0, T + 0.05), (0.72, 0.68, 0.1), TAN, 0.035)                       # drawer
box((x, -0.11, T + 0.31), (0.6, 0.36, 0.44), TAN, 0.16)                    # round back
o = box((x, 0.14, T + 0.19), (0.58, 0.36, 0.16), TAN, 0.05)                # sloping key bed
o.rotation_euler = (math.radians(-24), 0, 0)
for i in range(3):
    for j in range(3):
        cyl((x - 0.17 + i * 0.17, 0.035 + j * 0.1, T + 0.33 - j * 0.044), 0.062, 0.06, KEY, bevel=0.02)
box((x - 0.08, -0.14, T + 0.58), (0.08, 0.08, 0.14), TAN, 0.02)
box((x - 0.08, -0.14, T + 0.74), (0.42, 0.13, 0.26), TAN, 0.06)            # display
for sy in (-1, 1):
    box((x - 0.08, -0.14 + sy * 0.068, T + 0.74), (0.3, 0.008, 0.15), DARK, 0.004)
cyl((x + 0.33, -0.1, T + 0.3), 0.035, 0.1, METAL, "X")                     # crank
cyl((x + 0.39, -0.1, T + 0.36), 0.03, 0.16, METAL)
cyl((x + 0.39, -0.1, T + 0.45), 0.05, 0.05, KEY, bevel=0.02)

render("counter", 2.4, 0.7)

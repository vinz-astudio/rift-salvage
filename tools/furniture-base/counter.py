"""Base model of f_counter (cash desk) for paint-over. Customer side faces -Y, register on the -X end.
Run: blender -b --factory-startup --python tools/furniture-base/counter.py -- <outdir>
"""
import math, pathlib, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from base import *

WOOD, TOP, DEEP, METAL, TAN, KEY, DARK = "96604a", "b47a5c", "6e4433", "b9ada2", "d9a982", "f0d2a8", "4a2c22"
L, D, H = 1.7, 0.66, 0.74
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

# cash register at the -X end, keys towards the cashier (+Y)
T = H + 0.09
x = -0.55
box((x, 0, T + 0.035), (0.46, 0.46, 0.07), TAN, 0.012)
box((x, -0.08, T + 0.2), (0.38, 0.22, 0.28), TAN, 0.08)
o = box((x, 0.09, T + 0.14), (0.36, 0.24, 0.1), TAN, 0.015)
o.rotation_euler = (math.radians(-22), 0, 0)
for i in range(4):
    for j in range(3):
        cyl((x - 0.12 + i * 0.08, 0.015 + j * 0.065, T + 0.225 - j * 0.027), 0.028, 0.035, KEY)
box((x - 0.07, -0.1, T + 0.39), (0.04, 0.04, 0.12), TAN, 0.008)
box((x - 0.07, -0.1, T + 0.5), (0.22, 0.07, 0.14), TAN, 0.02)
for sy in (-1, 1):
    box((x - 0.07, -0.1 + sy * 0.037, T + 0.5), (0.16, 0.006, 0.085), DARK, 0.004)

render("counter", 2.3, 0.6)

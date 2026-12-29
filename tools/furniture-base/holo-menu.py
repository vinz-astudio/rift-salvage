"""Base model of f_holo_menu (projector and hologram board) for paint-over. It projects towards -Y.
The picture on the board is real geometry, so each direction shows it correctly (mirrored only from behind).
Run: blender -b --factory-startup --python tools/furniture-base/holo-menu.py -- <outdir>
"""
import math, pathlib, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from base import *

BRONZE, LIGHT, DARK, CYAN, WHITE, LENS = "b5773f", "d99a5b", "4a2c22", "1fd6e0", "f4ffff", "55f2f5"
BACK = 0.3      # the projector stands towards the back of the tile
cyl((0, BACK, 0.05), 0.24, 0.1, BRONZE, bevel=0.015)
cyl((0, BACK, 0.125), 0.19, 0.05, LIGHT, bevel=0.012)
for a in (-90, 30, 150):
    cyl((0.205 * math.cos(math.radians(a)), BACK + 0.205 * math.sin(math.radians(a)), 0.102), 0.022, 0.02, LIGHT)
cyl((0, BACK, 0.19), 0.085, 0.09, BRONZE)
cyl((0, BACK, 0.4), 0.055, 0.42, LIGHT)
cyl((0, BACK, 0.6), 0.08, 0.06, BRONZE)
cyl((0, BACK, 0.76), 0.15, 0.36, BRONZE, "Y", 0.03)
cyl((0, BACK - 0.19, 0.76), 0.135, 0.04, LIGHT, "Y")
cyl((0, BACK - 0.215, 0.76), 0.085, 0.015, LENS, "Y")
cyl((0, BACK + 0.19, 0.76), 0.115, 0.03, LIGHT, "Y")
for sx in (-1, 1):
    for z in (0.71, 0.76, 0.81):
        box((sx * 0.147, BACK + 0.02, z), (0.012, 0.19, 0.022), DARK, 0.004)

# board in front, facing the customer
Y, Z, S = -0.42, 0.52, 0.56
box((0, Y, Z), (S, 0.025, S), CYAN, 0.06)


def mark(x, z, sx, sz, tilt=0.0):
    for y in (Y - 0.017, Y + 0.017):
        o = box((x, y, Z + z), (sx, 0.006, sz), WHITE, 0)
        o.rotation_euler = (0, tilt, 0)


for x in (-0.085, 0.0, 0.085):      # steam
    for k, z in enumerate((0.19, 0.135, 0.08)):
        mark(x + (0.012 if k == 1 else -0.006), z, 0.022, 0.06, 0.35 if k != 1 else -0.35)
for k, w in enumerate((0.34, 0.33, 0.29, 0.23, 0.15)):      # bowl
    mark(0, -0.06 - k * 0.031, w, 0.032)
for dx in (-0.05, -0.005):      # chopsticks up to the left
    mark(-0.075 + dx, 0.0, 0.028, 0.23, -0.85)

render("holo", 1.8, 0.55)

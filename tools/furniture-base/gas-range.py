"""Base model of f_gas_range for paint-over, with the chunky cute proportions of the drawn front views:
short fat body, very big burners and pan, thick pipe whose mouth points to the back.
Run: blender -b --factory-startup --python tools/furniture-base/gas-range.py -- <outdir>
"""
import math, pathlib, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from base import *

GREEN, TRIM, IRON, COPPER, BRASS, DARK, RED = "b4bb8c", "efe3bd", "8a6a5a", "f09a55", "ffc445", "4a2c22", "d95540"
W, D = 1.0, 0.68
Z0, Z1 = 0.13, 0.75
front, back = -D / 2, D / 2

# body, thick cooktop, corner bumpers with rivets, stubby feet
box((0, 0, (Z0 + Z1) / 2), (W, D, Z1 - Z0), GREEN, 0.05)
box((0, 0, Z1 + 0.03), (W + 0.08, D + 0.08, 0.08), TRIM, 0.03)
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * (W / 2 - 0.04), sy * (D / 2 - 0.04)
        box((x, y, Z0 + 0.05), (0.17, 0.17, 0.14), TRIM, 0.04)
        box((x, y, 0.05), (0.11, 0.11, 0.1), "b08a66", 0.025)
        cyl((sx * (W / 2 + 0.05), y, Z0 + 0.06), 0.024, 0.02, BRASS, "X")
        cyl((x, sy * (D / 2 + 0.05), Z0 + 0.06), 0.024, 0.02, BRASS, "Y")

# rounded backsplash
T = Z1 + 0.07
box((0, back - 0.035, T + 0.09), (W, 0.09, 0.24), GREEN, 0.045)
for sx in (-1, 1):
    for sy in (-0.085, 0.015):
        cyl((sx * 0.4, back + sy, T + 0.15), 0.032, 0.025, BRASS, "Y")

# two very big burners with square grates; the big pan sits on the +X one
for x in (-0.235, 0.235):
    for dx, dy, sx, sy in ((0, 0.205, 0.45, 0.045), (0, -0.205, 0.45, 0.045), (0.205, 0, 0.045, 0.45), (-0.205, 0, 0.045, 0.45),
                           (0.12, 0, 0.15, 0.04), (-0.12, 0, 0.15, 0.04), (0, 0.12, 0.04, 0.15), (0, -0.12, 0.04, 0.15)):
        box((x + dx, -0.05 + dy, T + 0.025), (sx, sy, 0.05), IRON, 0.012)
    cyl((x, -0.05, T + 0.02), 0.115, 0.04, BRASS)
    cyl((x, -0.05, T + 0.065), 0.09, 0.05, BRASS, bevel=0.02)
px, py = 0.235, -0.05
cyl((px, py, T + 0.11), 0.205, 0.09, "b0704a", bevel=0.035)
torus((px, py, T + 0.155), 0.19, 0.028, COPPER)
cyl((px, py, T + 0.157), 0.155, 0.006, IRON)
tube([(px + 0.19, py, T + 0.12), (px + 0.3, py - 0.02, T + 0.13), (px + 0.44, py - 0.04, T + 0.14)], 0.042, COPPER)
torus((px + 0.47, py - 0.045, T + 0.142), 0.04, 0.018, COPPER)

# front: oven door, window, handle, hinge, two big knobs
box((0, front - 0.015, 0.36), (0.66, 0.04, 0.36), TRIM, 0.04)
box((0, front - 0.04, 0.355), (0.56, 0.03, 0.27), GREEN, 0.03)
box((0, front - 0.06, 0.32), (0.42, 0.018, 0.16), "9a6a4c", 0.03)
tube([(-0.23, front - 0.1, 0.47), (0.23, front - 0.1, 0.47)], 0.034, BRASS)
for x in (-0.23, 0.23):
    cyl((x, front - 0.075, 0.47), 0.03, 0.06, BRASS, "Y")
for z in (0.27, 0.43):
    cyl((-0.34, front - 0.045, z), 0.033, 0.11, BRASS)
for x in (-0.16, 0.16):
    cyl((x, front - 0.05, 0.64), 0.078, 0.08, BRASS, "Y", 0.02)
    box((x, front - 0.095, 0.64), (0.03, 0.015, 0.1), "e0a43a", 0.006)

# sides: riveted panel
for sx in (-1, 1):
    box((sx * (W / 2 + 0.006), 0, 0.47), (0.018, D - 0.22, 0.38), GREEN, 0.03)
    for sy in (-1, 1):
        for z in (0.34, 0.6):
            cyl((sx * (W / 2 + 0.02), sy * (D / 2 - 0.17), z), 0.028, 0.02, BRASS, "X")

# back: three fat louvres; the thick gas pipe leaves the back face low, rises and opens to the back (+Y)
for z in (0.27, 0.37, 0.47):
    box((0, back + 0.015, z), (0.46, 0.035, 0.05), TRIM, 0.016)
P = back + 0.1
tube([(0, back - 0.02, 0.64), (0, back + 0.07, 0.65), (0, P, 0.74), (0, P, 1.0), (0, P, 1.22),
      (0, P + 0.04, 1.33), (0, P + 0.15, 1.36)], 0.085, COPPER)
torus((0, P + 0.15, 1.36), 0.085, 0.03, COPPER, "Y")
cyl((0, P + 0.152, 1.36), 0.065, 0.006, "8a4a2a", "Y", 0)
cyl((0, back + 0.01, 0.64), 0.11, 0.05, COPPER, "Y", 0.015)
for z in (0.73, 1.14):
    cyl((0, P, z), 0.11, 0.07, COPPER, bevel=0.018)
# red valve wheel beside the pipe, facing back
V = 0.16
cyl((V / 2, P, 0.84), 0.028, V, BRASS, "X")
torus((V + 0.02, P + 0.05, 0.84), 0.09, 0.026, RED, "Y")
cyl((V + 0.02, P + 0.04, 0.84), 0.034, 0.08, RED, "Y")
for ang in (0, math.pi / 2):
    o = box((V + 0.02, P + 0.05, 0.84), (0.18, 0.022, 0.022), RED, 0)
    o.rotation_euler = (0, ang, 0)

render("stove", 1.9, 0.66)

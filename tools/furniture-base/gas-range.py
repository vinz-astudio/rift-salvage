"""Base model of f_gas_range for paint-over. Front faces -Y, width along X.
Run: blender -b --factory-startup --python tools/furniture-base/gas-range.py -- <outdir>
The renders are a base for hand-painting (image model), never game art themselves.
Camera: orthographic, 30 deg elevation, 45 deg azimuth -> ground edges at 26.57 deg.
"""
import bpy, math, sys
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
ROOT = bpy.data.objects.new("root", None)
scene.collection.objects.link(ROOT)

def lin(c):
    return tuple((int(c[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)

mats = {}
def mat(c):
    if c not in mats:
        m = bpy.data.materials.new(c)
        m.diffuse_color = lin(c)
        mats[c] = m
    return mats[c]

def done(o, c, bevel=0.0):
    o.data.materials.append(mat(c))
    o.parent = ROOT
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width = bevel
        b.segments = 2
    return o

def box(center, size, c, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(location=center)
    o = bpy.context.object
    o.scale = [s / 2 for s in size]
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return done(o, c, bevel)

def cyl(center, r, depth, c, axis="Z", bevel=0.008):
    rot = {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=depth, location=center, rotation=rot)
    return done(bpy.context.object, c, bevel)

def torus(center, R, r, c, axis="Z"):
    rot = {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=center, rotation=rot)
    return done(bpy.context.object, c)

def tube(points, r, c):
    cu = bpy.data.curves.new("t", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for p, co in zip(sp.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new("t", cu)
    scene.collection.objects.link(o)
    return done(o, c)

GREEN, TRIM, IRON, COPPER, BRASS, DARK, RED = "a9b488", "e9dcb8", "6b4a3c", "d98a4b", "e8b24a", "4a2c22", "c4553f"
W, D = 1.0, 0.82          # width (X), depth (Y)
Z0, Z1 = 0.14, 0.94       # body bottom and top
front, back = -D / 2, D / 2

# body, cooktop rim, feet
box((0, 0, (Z0 + Z1) / 2), (W, D, Z1 - Z0), GREEN, 0.04)
box((0, 0, Z1 + 0.025), (W + 0.05, D + 0.05, 0.05), TRIM, 0.015)
for sx in (-1, 1):
    for sy in (-1, 1):
        box((sx * (W / 2 - 0.08), sy * (D / 2 - 0.08), Z0 / 2), (0.13, 0.13, Z0), TRIM, 0.03)
        # corner posts
        box((sx * (W / 2 - 0.035), sy * (D / 2 - 0.035), (Z0 + Z1) / 2), (0.085, 0.085, Z1 - Z0 + 0.01), TRIM, 0.02)
# backsplash
box((0, back - 0.035, Z1 + 0.16), (W, 0.07, 0.24), GREEN, 0.03)
for sx in (-1, 1):
    cyl((sx * 0.4, back - 0.075, Z1 + 0.22), 0.028, 0.02, BRASS, "Y")

# two burners with grates; pan on the right-hand (+X) burner
top = Z1 + 0.05
for x in (-0.235, 0.235):
    cyl((x, -0.04, top + 0.012), 0.17, 0.024, IRON)
    cyl((x, -0.04, top + 0.035), 0.075, 0.035, BRASS)
    for dx, dy, sx, sy in ((0.135, 0, 0.13, 0.035), (-0.135, 0, 0.13, 0.035), (0, 0.135, 0.035, 0.13), (0, -0.135, 0.035, 0.13)):
        box((x + dx, -0.04 + dy, top + 0.055), (sx, sy, 0.045), IRON, 0.008)
px, py = 0.235, -0.04
cyl((px, py, top + 0.115), 0.175, 0.07, COPPER, bevel=0.02)
torus((px, py, top + 0.152), 0.16, 0.022, COPPER)
cyl((px, py, top + 0.153), 0.13, 0.006, IRON)
tube([(px + 0.16, py, top + 0.12), (px + 0.34, py - 0.02, top + 0.14)], 0.032, COPPER)

# front: oven door, window, handle, hinges, two knobs
box((0, front - 0.012, 0.44), (0.72, 0.035, 0.44), TRIM, 0.02)
box((0, front - 0.035, 0.43), (0.62, 0.025, 0.34), GREEN, 0.015)
box((0, front - 0.052, 0.40), (0.44, 0.015, 0.2), DARK, 0.04)
tube([(-0.25, front - 0.09, 0.59), (0.25, front - 0.09, 0.59)], 0.028, BRASS)
for x in (-0.25, 0.25):
    cyl((x, front - 0.065, 0.59), 0.022, 0.06, BRASS, "Y")
for z in (0.32, 0.55):
    cyl((-0.37, front - 0.035, z), 0.028, 0.09, BRASS)
for x in (-0.16, 0.16):
    cyl((x, front - 0.035, 0.79), 0.062, 0.05, BRASS, "Y")
    box((x, front - 0.064, 0.79), (0.018, 0.012, 0.085), DARK, 0)

# sides: riveted panel
for sx in (-1, 1):
    box((sx * (W / 2 + 0.006), 0, 0.52), (0.016, D - 0.28, 0.5), GREEN, 0.012)
    for sy in (-1, 1):
        for z in (0.32, 0.72):
            cyl((sx * (W / 2 + 0.018), sy * (D / 2 - 0.2), z), 0.022, 0.015, BRASS, "X")

# back: vent louvres, gas pipe (on -X) with red valve wheel
for i, z in enumerate((0.34, 0.43, 0.52)):
    box((0.14, back + 0.012, z), (0.42, 0.03, 0.04), TRIM, 0.012)
tube([(-0.27, back + 0.075, 0.3), (-0.27, back + 0.075, 0.9), (-0.27, back + 0.075, 1.3),
      (-0.27, back + 0.03, 1.44), (-0.27, back - 0.1, 1.47)], 0.062, COPPER)
torus((-0.27, back - 0.1, 1.47), 0.062, 0.022, COPPER, "Y")
for z in (0.32, 0.98):
    cyl((-0.27, back + 0.075, z), 0.083, 0.05, BRASS)
torus((-0.27, back + 0.17, 0.74), 0.085, 0.02, RED, "Y")
cyl((-0.27, back + 0.15, 0.74), 0.03, 0.08, RED, "Y")
for ang in (0, math.pi / 2):
    o = box((-0.27, back + 0.17, 0.74), (0.17, 0.018, 0.018), RED, 0)
    o.rotation_euler = (0, ang, 0)

cam = bpy.data.cameras.new("cam")
cam.type = "ORTHO"
cam.ortho_scale = 2.0
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
co.rotation_euler = (math.radians(60), 0, math.radians(45))
target = Vector((0, 0, 0.75))
co.location = target + co.rotation_euler.to_matrix() @ Vector((0, 0, 8))
scene.camera = co

scene.render.engine = "BLENDER_WORKBENCH"
sh = scene.display.shading
sh.light, sh.color_type = "STUDIO", "MATERIAL"
sh.show_object_outline = True
sh.object_outline_color = lin(DARK)[:3]
sh.show_cavity = True
sh.cavity_type = "BOTH"
sh.show_shadows = False
scene.display.render_aa = "16"
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 1024

# rot: 0 front down-right, 1 front down-left, 2 front up-left, 3 front up-right
for rot, deg in enumerate((90, 0, -90, 180)):
    ROOT.rotation_euler = (0, 0, math.radians(deg))
    scene.render.filepath = f"{OUT}/stove_{rot}.png"
    bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/stove.blend")

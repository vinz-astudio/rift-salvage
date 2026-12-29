"""Shared helpers for the furniture base models. A piece is built with its front facing -Y, width along X.
Camera: orthographic, 30 deg elevation, 45 deg azimuth, so ground edges are at 26.57 deg.
The renders are a base for paint-over, never game art themselves.
"""
import bpy, math, sys
from mathutils import Vector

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


def render(name, ortho=2.0, aim=0.75):
    """Write <name>_0..3.png (FR, FL, BR, BL) into the folder given after --."""
    out = sys.argv[sys.argv.index("--") + 1]
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = ortho
    co = bpy.data.objects.new("cam", cam)
    scene.collection.objects.link(co)
    co.rotation_euler = (math.radians(60), 0, math.radians(45))
    co.location = Vector((0, 0, aim)) + co.rotation_euler.to_matrix() @ Vector((0, 0, 8))
    scene.camera = co

    scene.render.engine = "BLENDER_WORKBENCH"
    sh = scene.display.shading
    sh.light, sh.color_type = "STUDIO", "MATERIAL"
    sh.show_object_outline = True
    sh.object_outline_color = lin("4a2c22")[:3]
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
        scene.render.filepath = f"{out}/{name}_{rot}.png"
        bpy.ops.render.render(write_still=True)

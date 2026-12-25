"""Deco doors: the grand opening of the build-in (replaces the curtain clouds).

Two tall night-lacquer doors fill the frame, like a 1930s theatre or elevator
door: a raised brass double-line border, a brass sunburst fanning up from the
foot of the seam (long and short rays), and a brass medallion split down the
middle. A gleam of light passes across the brass, a hot gold seam glows down
the centre, then the doors part and slide off to either side, revealing the
starfield as the halo draws on and the rays extend. The build-out mirrors it:
the doors close over the finished shot, the seam flares and fades to dark.

The doors ride with the camera (they're parented to it), so they fill the frame
whatever the push-in does. Only the camera sees them: they cast no shadow and
show in no reflection, and their two lights are linked to them alone, so the
rest of the build is exactly as before. They're hidden from rendering once
they're off screen, through the whole loop, so the loop is untouched.

    Blender -b --factory-startup <scene without clouds>.blend -P scripts/gala-3d/doors.py -- <out .blend>

Start from a scene without the curtain clouds (clouds.py saves one as
*.before-clouds.blend before it adds them).
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import assemble  # noqa: E402
from awnodes import fcurves_of, srgb  # noqa: E402

# seconds within the 6 s build-in; the build-out mirrors them
BEATS = {
    "door gleam": (0.0, 1.2),      # a light passes across the brass, left to right
    "seam glow": (0.3, 1.0),       # the seam heats up
    "doors open": (1.05, 2.75),    # they part and slide off
    "seam fade": (1.1, 1.8),       # the seam light goes as the gap opens
}
CLEAR = 2.85                       # hidden for rendering from here until the build-out brings them back
D = 8.0                            # the doors' distance from the lens
SEAM_PEAK = 14.0                   # the seam's emission at its hottest


def material(name, color, metallic=0.0, rough=0.3, coat=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(b.outputs[0], o.inputs["Surface"])
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = srgb(emit[0])
        b.inputs["Emission Strength"].default_value = emit[1]
    return m, b


def mesh_obj(name, bm, coll, parent, mats, solidify=None, bevel=None):
    me = bpy.data.meshes.new(name)
    for f in bm.faces:                  # every flat shape faces the camera (+Z), so solidify builds toward it
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.parent = parent
    if solidify:
        s = o.modifiers.new("Solidify", "SOLIDIFY")
        s.thickness, s.offset = solidify, 1.0
    if bevel:
        bv = o.modifiers.new("Bevel", "BEVEL")
        bv.width, bv.segments, bv.limit_method = bevel, 3, "ANGLE"
    for p in o.data.polygons:
        p.use_smooth = False
    # only the camera sees the doors
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    o.visible_volume_scatter = False
    return o


def quad(bm, pts):
    bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in pts])


def rect(bm, x0, y0, x1, y1):
    quad(bm, ((x0, y0), (x1, y0), (x1, y1), (x0, y1)))


def outline(bm, x0, y0, x1, y1, w):
    rect(bm, x0, y0, x1, y0 + w)
    rect(bm, x0, y1 - w, x1, y1)
    rect(bm, x0, y0 + w, x0 + w, y1 - w)
    rect(bm, x1 - w, y0 + w, x1, y1 - w)


def arc(bm, cx, cy, r0, r1, a0, a1, seg=24):
    for i in range(seg):
        t0, t1 = a0 + (a1 - a0) * i / seg, a0 + (a1 - a0) * (i + 1) / seg
        quad(bm, ((cx + r0 * math.cos(t0), cy + r0 * math.sin(t0)), (cx + r1 * math.cos(t0), cy + r1 * math.sin(t0)),
                  (cx + r1 * math.cos(t1), cy + r1 * math.sin(t1)), (cx + r0 * math.cos(t1), cy + r0 * math.sin(t1))))


def build(scene):
    cam = scene.camera
    cd = cam.data
    W = D * cd.sensor_width / cd.lens                  # the frame at the doors' distance (landscape: sensor fits width)
    H = W * scene.render.resolution_y / scene.render.resolution_x
    cy = cd.shift_y * W                                # lens shift moves the frame's centre up
    coll = bpy.data.collections.new("Deco doors")
    scene.collection.children.link(coll)
    c_panels = bpy.data.collections.new("Deco doors lacquer")     # for light linking: the lacquer and
    c_brass = bpy.data.collections.new("Deco doors brass")        # the brass each get their own light
    coll.children.link(c_panels)
    coll.children.link(c_brass)

    lacquer, lb = material("AW Door lacquer", "#0a1224", rough=0.35, coat=0.45)
    lb.inputs["Coat Roughness"].default_value = 0.16    # the softbox mirrors as a soft pool, not a hard box
    brass, _ = material("AW Door brass", "#e0b866", metallic=1.0, rough=0.16)
    brass_deep, _ = material("AW Door brass deep", "#a9792f", metallic=1.0, rough=0.3)
    seam_mat, seam_bsdf = material("AW Door seam", "#000000", emit=("#ffd27a", 0.0))

    hw, hh = W / 2, H * 0.62                          # each door: half the frame wide, taller than the frame
    pw = hw + 0.004 * W                               # a hair past the centre so no light leaks before the seam glows
    gap = 0.0015 * W
    foot = Vector((0.0, cy - H * 0.47))               # the sunburst's origin, on the seam near the bottom of frame
    medal = Vector((0.0, cy + H * 0.2))
    doors = []
    for side in (-1, 1):
        name = "Door left" if side < 0 else "Door right"
        pivot = bpy.data.objects.new(name, None)      # the door's slide is keyed on this
        coll.objects.link(pivot)
        pivot.parent = cam
        pivot.location = (0.0, 0.0, -D)

        def X(x):                                       # door-local x: 0 at the seam, outward positive
            return side * x

        # the panel: a slab, its face toward the camera at z = 0
        bm = bmesh.new()
        x0, x1 = gap, pw + 0.05 * W
        rect(bm, min(X(x0), X(x1)), cy - hh, max(X(x0), X(x1)), cy + hh)
        panel = mesh_obj(f"{name} panel", bm, c_panels, pivot, [lacquer], bevel=0.01 * W)
        s = panel.modifiers.new("Solidify", "SOLIDIFY")
        s.thickness, s.offset = 0.05 * W, -1.0
        panel.modifiers.move(1, 0)

        bm = bmesh.new()
        # double-line border, inset from the edges (the seam side too)
        m1, m2, lw = 0.035 * W, 0.052 * W, 0.0045 * W
        for m in (m1, m2):
            xa, xb = x0 + m * 0.35, hw - m
            outline(bm, min(X(xa), X(xb)), cy - H / 2 + m, max(X(xa), X(xb)), cy + H / 2 - m, lw)
        # the sunburst: rays fanning from the foot of the seam, alternately long and short,
        # each stopping short of the inner border
        inner = (x0 + m2 * 0.35 + lw * 2, hw - m2 - lw * 2, cy - H / 2 + m2 + lw * 2, cy + H / 2 - m2 - lw * 2)
        n = 13
        for i in range(n):
            a = math.radians(6 + (70 - 6) * i / (n - 1))       # near-horizontal to 70 degrees: the medallion sits above
            dx, dy = math.cos(a), math.sin(a)
            reach = min((inner[1] - 0.0) / max(dx, 1e-4), (inner[3] - foot.y) / max(dy, 1e-4))
            r0, r1 = 0.15 * W, reach * (0.74 if i % 2 == 0 else 0.52)
            wd = 0.0042 * W if i % 2 == 0 else 0.0028 * W
            nx, ny = -dy, dx
            pts = [(foot.x + dx * r0 + nx * wd * 0.4, foot.y + dy * r0 + ny * wd * 0.4),
                   (foot.x + dx * r1 + nx * wd, foot.y + dy * r1 + ny * wd),
                   (foot.x + dx * r1 - nx * wd, foot.y + dy * r1 - ny * wd),
                   (foot.x + dx * r0 - nx * wd * 0.4, foot.y + dy * r0 - ny * wd * 0.4)]
            if side < 0:
                pts = [(-x, y) for x, y in reversed(pts)]
            quad(bm, pts)
        # the half-sun the rays come out of, and the split medallion
        a0, a1 = (0.0, math.pi / 2) if side > 0 else (math.pi / 2, math.pi)
        arc(bm, foot.x, foot.y, 0.11 * W, 0.125 * W, a0, a1)
        arc(bm, foot.x, foot.y, 0.06 * W, 0.068 * W, a0, a1)
        b0, b1 = (-math.pi / 2, math.pi / 2) if side > 0 else (math.pi / 2, 3 * math.pi / 2)
        arc(bm, medal.x + side * gap, medal.y, 0.045 * W, 0.058 * W, b0, b1, 32)
        arc(bm, medal.x + side * gap, medal.y, 0.072 * W, 0.077 * W, b0, b1, 32)
        arc(bm, medal.x + side * gap, medal.y, 0.088 * W, 0.091 * W, b0, b1, 32)
        # a stepped Deco crown at the top of the seam
        for k, (sw, sh) in enumerate(((0.03, 0.10), (0.06, 0.07), (0.09, 0.04))):
            yb = cy + H / 2 - m2 - lw * 3 - sh * H
            rect(bm, min(X(gap * 2), X(sw * W)), yb, max(X(gap * 2), X(sw * W)), yb + 0.004 * W)
        inlay = mesh_obj(f"{name} brass", bm, c_brass, pivot, [brass, brass_deep], solidify=0.006 * W, bevel=0.0012 * W)
        inlay.location.z = 0.0005 * W
        doors.append((pivot, side))

    # the seam: a hot line just behind the doors, seen through the hairline gap and in the bloom
    bm = bmesh.new()
    rect(bm, -0.0035 * W, cy - hh, 0.0035 * W, cy + hh)
    seam = mesh_obj("Door seam", bm, coll, cam, [seam_mat])
    seam.location.z = -D - 0.06 * W

    # two lights for the doors alone, both just behind the lens, so the flat lacquer and
    # brass mirror them straight back: a broad warm softbox for the brass's glow and the
    # lacquer's sheen, and a tall narrow strip that travels across them (the gleam)
    lights = []
    for name, loc, energy, size, size_y, color, lit in (
            ("Door gleam", (-1.1 * W, cy, 1.0), 650.0, 0.22, 3 * H, "#ffe6bd", coll),
            ("Door softbox", (0.0, cy + 0.25 * H, 1.5), 120.0, 2.2 * W, 1.8 * H, "#ffd9a0", c_brass),
            ("Door sheen", (0.0, cy + 0.25 * H, 1.5), 22.0, 2.2 * W, 1.8 * H, "#aab8ff", c_panels)):
        L = bpy.data.lights.new(name, "AREA")
        L.shape, L.size, L.size_y = ("RECTANGLE" if name == "Door gleam" else "ELLIPSE"), size, size_y
        L.color, L.energy = srgb(color)[:3], energy
        lo = bpy.data.objects.new(name, L)
        coll.objects.link(lo)
        lo.parent = cam
        lo.location = loc
        lo.rotation_euler = (0.0, 0.0, 0.0)            # facing -Z, at the doors, like the camera
        lo.visible_camera = False
        lo.light_linking.receiver_collection = lit
        lights.append(lo)

    # and the shot's own lights leave the doors alone (the violet rim would edge them in purple)
    shut = bpy.data.collections.new("Lights skip the doors")
    shut.children.link(coll)
    shut.collection_children[0].light_linking.link_state = "EXCLUDE"
    for o in scene.objects:
        if o.type == "LIGHT" and o not in lights and not o.light_linking.receiver_collection:
            o.light_linking.receiver_collection = shut

    assemble.BEATS.update(BEATS)
    b = assemble.Builder(scene, scene.frame_end, scene.render.fps)
    for pivot, side in doors:
        b.anim(pivot, "location", side * (0.62 * W), 0.0, "doors open", index=0)
    key = lights[0]
    b.anim(key, "location", 1.1 * W, -1.1 * W, "door gleam", index=0)
    s = seam_bsdf.inputs["Emission Strength"]
    b.anim(s, "default_value", SEAM_PEAK, 0.0, "seam glow")
    b.anim(s, "default_value", 0.0, SEAM_PEAK, "seam fade")

    # off for rendering once they're gone, until the build-out brings them back (as the clouds were)
    off_in = b.in0 + round(CLEAR * b.fps)
    on_out = b.out0 + round((b.seconds - CLEAR) * b.fps)
    seam_off_in = b.in0 + round(BEATS["seam fade"][1] * b.fps)
    seam_on_out = b.out0 + round((b.seconds - BEATS["seam fade"][1]) * b.fps)
    for o in list(coll.all_objects):       # a copy: keying rebuilds all_objects mid-loop
        off, on = (seam_off_in, seam_on_out) if o is seam else (off_in, on_out)
        for f, hidden in ((b.in0 - 1, False), (off, True), (on, False)):
            o.hide_render = o.hide_viewport = hidden
            o.keyframe_insert("hide_render", frame=f)
            o.keyframe_insert("hide_viewport", frame=f)
        o.hide_render = o.hide_viewport = True                 # the loop's state
        for fc in fcurves_of(o):
            if fc.data_path.startswith("hide"):
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"

    # focus: sharp on the doors while they're closed, racking out to the title as they open
    dof = cd.dof
    fc = next(f for f in fcurves_of(cd) if f.data_path == "dof.focus_distance")
    rack_in = (b.in0, b.in0 + round(1.05 * b.fps), b.in0 + round(2.6 * b.fps))
    rack_out = (b.out0 + b.n - 1, b.out0 + round((b.seconds - 1.05) * b.fps), b.out0 + round((b.seconds - 2.6) * b.fps))
    for frames in (rack_in, rack_out):
        joined = fc.evaluate(frames[2])                         # where the push-in's own focus is by then
        for f, v in zip(frames, (D, D, joined)):
            dof.focus_distance = v
            dof.keyframe_insert("focus_distance", frame=f)
    scene.frame_set(1)
    unkeyed = [o.name for o in coll.all_objects if not (o.animation_data and o.animation_data.action)]
    assert not unkeyed, f"doors without hide keys: {unkeyed}"
    print("AW DOORS", len(coll.all_objects), "objects,", b.keys, "keys")
    return coll


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sc = bpy.data.scenes["World Loop"]
    assert not sc.view_layers.get("Clouds"), "start from a scene without the curtain clouds"
    if bpy.data.collections.get("Deco doors"):
        sys.exit("this scene already has the doors")
    build(sc)
    out = os.path.abspath(argv[0]) if argv else bpy.data.filepath
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print("AW SAVED", out)

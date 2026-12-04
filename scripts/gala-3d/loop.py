"""A World of Connections, the SparkPoint Gala: the animated art deco loop.

A dark lacquer globe with gold dot-matrix continents and a fine gold graticule
turns inside a floating gold armillary. Oversized deco liners, airliners and a
zeppelin make voyages across it, each a Geometry Nodes "AW Voyage" modifier you
can retarget from the modifier panel (from/to lon-lat, altitude, start frame,
duration, vehicle, trail). The gala's name sits in front, WORLD in ivory enamel
over a gold edge, with a light sweep and Geometry Nodes sparkles. Everything loops on LOOP frames.

Run inside Blender (Text Editor > Run, or exec), or headless:
  Blender -b -P scripts/gala-3d/loop.py -- <fonts dir> <dots json> <out .blend> [--stills]
"""

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOT = globals().get("AW_ROOT", os.path.abspath(os.path.join(HERE, "..", "..")))
FONTS = argv[0] if len(argv) > 0 else globals().get("AW_FONTS", os.path.join(ROOT, "output/gala-3d/fonts"))
DOTS = argv[1] if len(argv) > 1 else globals().get("AW_DOTS", os.path.join(ROOT, "output/gala-3d/world-dots.json"))
OUT = argv[2] if len(argv) > 2 else globals().get("AW_OUT", os.path.join(ROOT, "output/gala-3d/world-of-connections-loop.blend"))
STILLS = "--stills" in argv

FPS = 30
LOOP = 20 * FPS     # 20 s (600 frames); the globe turns once per loop
R = 3.0             # globe radius
GLOBE_Z = 1.9
TILT = math.radians(23.4)
TAU = math.tau

# ------------------------------------------------------------------ helpers


import importlib  # noqa: E402

sys.path.insert(0, HERE)
import awnodes  # noqa: E402

importlib.reload(awnodes)
from awnodes import (I, NB, O, fcurves_of, keyframes, lonlat, new_group, set_inputs,  # noqa: E402,F401
                     srgb, tidy)


# ------------------------------------------------------------- the scene

for s in [s for s in bpy.data.scenes if s.name in ("World Loop", "Atlas Loop")]:
    for o in list(s.collection.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(s.collection.children_recursive):
        bpy.data.collections.remove(c)
    bpy.data.scenes.remove(s)
for m in [m for m in bpy.data.materials if m.name.startswith("AW ")]:
    bpy.data.materials.remove(m)

if bpy.app.background:
    scene = bpy.context.scene
    for o in list(scene.collection.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.name = "World Loop"
else:
    scene = bpy.data.scenes.new("World Loop")
    bpy.context.window.scene = scene


def DG():
    dg = scene.view_layers[0].depsgraph
    dg.update()
    return dg
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, LOOP
scene.render.resolution_x, scene.render.resolution_y = 2560, 1440


def coll(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c


C_GLOBE = coll("Globe")
C_RINGS = coll("Halo")
C_VOY = coll("Voyages")
C_TITLE = coll("Title")
C_STAGE = coll("Stage")
C_PARTS = coll("Parts (instanced, hidden)")


def obj(name, data, c, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    c.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if parent:
        o.parent = parent
    return o


def empty(name, c, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    return obj(name, None, c, parent, loc, rot)


def bm_mesh(name, bm, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    if smooth == "auto":
        me.set_sharp_from_angle(angle=math.radians(35))
    return me


# ---------------------------------------------------------------- materials


def material(name, color="#000000", metallic=0.0, rough=0.3, coat=0.0, emit=None, aniso=0.0):
    m = bpy.data.materials.new("AW " + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.03
    if aniso:
        b.inputs["Anisotropic"].default_value = aniso
    if emit:
        b.inputs["Emission Color"].default_value = srgb(emit[0])
        b.inputs["Emission Strength"].default_value = emit[1]
    m.diffuse_color = srgb(color)
    return m, b


GOLD, _ = material("Gold", "#ffcc6e", metallic=1.0, rough=0.14)
GOLD_DEEP, _ = material("Deep gold", "#c8923a", metallic=1.0, rough=0.2)
CHAMPAGNE, _ = material("Champagne", "#ecd8a8", metallic=1.0, rough=0.2)
BRUSHED, _ = material("Brushed gold", "#d9ab55", metallic=1.0, rough=0.32, aniso=0.6)
LACQUER, _ = material("Night lacquer", "#0b1322", rough=0.25, coat=1.0)
IVORY, _ = material("Ivory enamel", "#f7f1e5", rough=0.3, coat=0.8)
NIGHT_MATTE, _ = material("Night matte", "#0b1322", rough=0.85)   # the lockup's gap line: dark, no gloss
WINDOW, _ = material("Window glow", "#ffd99a", emit=("#ffcf7a", 3.0))


def gold_face(name="Gold face", color="#f6cd78", metallic=1.0, rough=0.12, coat=0.0, peak=5.0):
    """WORLD's faces: a light sweep crossing them twice a loop (on polished gold,
    and, gentler, on the ivory enamel in front of it)."""
    m, b = material(name, color, metallic=metallic, rough=rough, coat=coat)
    nb = NB(m.node_tree)
    tc = nb.node("ShaderNodeTexCoord")
    x, _, z = nb.sep(tc.outputs["Object"])
    sweep = nb.node("ShaderNodeValue", label="Sweep")
    sweep.name = "Sweep"
    d = nb.math("SUBTRACT", nb.math("ADD", x, nb.math("MULTIPLY", z, 0.7)), sweep.outputs[0])
    band = nb.math("EXPONENT", nb.math("MULTIPLY", nb.math("POWER", nb.math("MULTIPLY", d, 2.4), 2.0), -1.0))
    nb.link(nb.math("MULTIPLY", band, peak), b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = srgb("#fff0c8")
    out = sweep.outputs[0]
    # off-left, across (about 3.7 s), then rest; twice per loop via the cycle modifier
    half = LOOP // 2
    cross = 1 + round(half * 89 / 240)
    keyframes(out, "default_value", [(1, -7.0), (cross, 7.0), (half + 1, 7.0)], interp="BEZIER")
    for fc in fcurves_of(m.node_tree):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR" if kp.co[0] >= cross else "BEZIER"
    return m


# WORLD's gold edge layer: satin brass (the kit's #d9b56a) rather than mirror
# gold, which faces the camera head-on and would only reflect the dark behind it.
GOLD_FACE = gold_face(color="#c99a45", rough=0.32)
IVORY_FACE = gold_face("Ivory face", "#e9dfca", metallic=0.0, rough=0.34, coat=0.8, peak=0.9)   # cream, not white: it holds its colour under the title lights


def globe_material():
    """Night lacquer with a fine gold graticule every 15 degrees."""
    m, b = material("Night globe", "#0a1430", rough=0.3, coat=0.7)
    b.inputs["Coat Roughness"].default_value = 0.09
    nb = NB(m.node_tree)
    tc = nb.node("ShaderNodeTexCoord")
    n = nb.vmath("NORMALIZE", tc.outputs["Object"])
    x, y, z = nb.sep(n)
    lat = nb.math("DIVIDE", nb.math("ARCSINE", z), math.radians(15))
    lon = nb.math("DIVIDE", nb.math("ARCTAN2", y, x), math.radians(15))

    def line(v, width):
        f = nb.math("ABSOLUTE", nb.math("SUBTRACT", nb.math("FRACT", v), 0.5))
        return nb.math("GREATER_THAN", f, 0.5 - width)

    mask = nb.math("MAXIMUM", line(lat, 0.012), line(lon, 0.008))
    # the equator is stronger
    eq = nb.math("LESS_THAN", nb.math("ABSOLUTE", z), 0.004)
    mask = nb.math("MAXIMUM", mask, eq)
    mix = nb.node("ShaderNodeMix", data_type="RGBA")
    nb.feed(mix.inputs[0], mask)
    I(mix, "A").default_value = srgb("#0a1430")
    I(mix, "B").default_value = srgb("#b98a3e")
    nb.link(O(mix, "Result"), b.inputs["Base Color"])
    nb.link(mask, b.inputs["Metallic"])
    # a faint navy-to-plum fresnel bloom on the limb
    lw = nb.node("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    nb.link(nb.math("MULTIPLY", nb.math("POWER", lw.outputs["Facing"], 3.0), 0.6), b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = srgb("#3a2a5e")
    return m


GLOBE_MAT = globe_material()


def emissive(name, color, strength, falloff_attr=None, alpha_falloff=None, power=2.0, additive=False):
    m = bpy.data.materials.new("AW " + name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    nb = NB(nt)
    out = nb.node("ShaderNodeOutputMaterial")
    em = nb.node("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb(color)
    strength_sock = strength
    if falloff_attr:
        at = nb.node("ShaderNodeAttribute", attribute_name=falloff_attr, attribute_type="GEOMETRY")
        strength_sock = nb.math("MULTIPLY", nb.math("POWER", at.outputs["Fac"], power), strength)
    nb.feed(em.inputs["Strength"], strength_sock)
    if additive:
        # light that adds to whatever is behind it, like a long exposure
        add = nb.node("ShaderNodeAddShader")
        nb.link(em.outputs[0], add.inputs[0])
        nb.link(nb.node("ShaderNodeBsdfTransparent").outputs[0], add.inputs[1])
        nb.link(add.outputs[0], out.inputs["Surface"])
        try:
            m.surface_render_method = "BLENDED"
        except AttributeError:
            pass
    elif alpha_falloff:
        # fade by distance from the object's origin, (inner, outer)
        tc = nb.node("ShaderNodeTexCoord")
        ln = nb.vmath("LENGTH", tc.outputs["Object"])
        mr = nb.node("ShaderNodeMapRange")
        nb.feed(mr.inputs["Value"], ln)
        mr.inputs["From Min"].default_value = alpha_falloff[0]
        mr.inputs["From Max"].default_value = alpha_falloff[1]
        mr.inputs["To Min"].default_value = 1.0
        mr.inputs["To Max"].default_value = 0.0
        tr = nb.node("ShaderNodeBsdfTransparent")
        mix = nb.node("ShaderNodeMixShader")
        nb.link(mr.outputs["Result"], mix.inputs[0])
        nb.link(tr.outputs[0], mix.inputs[1])
        nb.link(em.outputs[0], mix.inputs[2])
        nb.link(mix.outputs[0], out.inputs["Surface"])
        try:
            m.surface_render_method = "BLENDED"
        except AttributeError:
            pass
    else:
        nb.link(em.outputs[0], out.inputs["Surface"])
    m.diffuse_color = srgb(color)
    return m


# Light trails: a thin, hot core inside a soft glow, both fading to nothing at
# the tail like a long exposure.
TRAIL_CORE = emissive("Trail core", "#fff3dc", 26.0, falloff_attr="trail", power=1.6, additive=True)
TRAIL_GLOW = emissive("Trail glow", "#ffb04a", 2.2, falloff_attr="trail", power=2.2, additive=True)
WAKE_CORE = emissive("Wake core", "#fff6e6", 10.0, falloff_attr="trail", power=1.8, additive=True)
WAKE_GLOW = emissive("Wake glow", "#ffd08a", 1.0, falloff_attr="trail", power=2.4, additive=True)
ROUTE_DOT = emissive("Route dot", "#e7b860", 2.5)
NAV_RED = emissive("Nav red", "#ff3a2e", 6.0)      # kept low so they stay red, not white
NAV_GREEN = emissive("Nav green", "#36ff7a", 5.0)
NAV_WHITE = emissive("Nav white", "#fff6e8", 8.0)


def prop_blur():
    """A spinning propeller: a faint, see-through disc, brightest toward the blade tips."""
    m = bpy.data.materials.new("AW Prop blur")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    r = nb.math("DIVIDE", nb.vmath("LENGTH", O(nb.node("ShaderNodeTexCoord"), "Object")), 0.05)
    ring = nb.math("MULTIPLY", nb.math("POWER", r, 2.0), nb.math("LESS_THAN", r, 0.97))
    em = nb.node("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb("#fff1d8")
    nb.feed(em.inputs["Strength"], nb.math("MULTIPLY", ring, 0.35))
    add = nb.node("ShaderNodeAddShader")
    nb.link(em.outputs[0], add.inputs[0])
    nb.link(nb.node("ShaderNodeBsdfTransparent").outputs[0], add.inputs[1])
    nb.link(add.outputs[0], nb.node("ShaderNodeOutputMaterial").inputs["Surface"])
    m.surface_render_method = "BLENDED"
    return m


PROP_BLUR = prop_blur()
SPARK = emissive("Sparkle", "#fff3d6", 40.0)
STAR = emissive("Star", "#cfd9ff", 6.0)
RAY = emissive("Sunburst ray", "#c9963f", 2.0, falloff_attr="ray")


def dots_material():
    """Gold beads; a few twinkle (the 'twinkle' attribute from AW Gold Dots)."""
    m, b = material("Gold dots", "#f0c06a", metallic=1.0, rough=0.18)
    nb = NB(m.node_tree)
    at = nb.node("ShaderNodeAttribute", attribute_name="twinkle", attribute_type="GEOMETRY")
    nb.link(nb.math("ADD", nb.math("MULTIPLY", at.outputs["Fac"], 25.0), 0.7), b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = srgb("#ffe7b0")
    return m


DOTS_MAT = dots_material()


def spark_gradient():
    """The sparkmark's own gradient (gold-orange heart to pink points)."""
    m, b = material("Sparkmark", "#f47a3c", rough=0.2, coat=1.0)
    nb = NB(m.node_tree)
    tc = nb.node("ShaderNodeTexCoord")
    ln = nb.vmath("LENGTH", tc.outputs["Object"])
    ramp = nb.node("ShaderNodeValToRGB")
    nb.feed(ramp.inputs["Fac"], nb.math("DIVIDE", ln, 0.3))
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.05, srgb("#fbb03b")
    els[1].position, els[1].color = 0.9, srgb("#e8407c")
    els.new(0.4).color = srgb("#f47a3c")
    nb.link(ramp.outputs["Color"], b.inputs["Base Color"])
    nb.link(ramp.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.2
    return m


SPARKMARK_MAT = spark_gradient()

# ------------------------------------------------------- Geometry Nodes


def build_lonlat():
    ng, nb, gi, go = new_group("AW LonLat", [("Lon", "NodeSocketFloat", 0.0), ("Lat", "NodeSocketFloat", 0.0)],
                               [("Vector", "NodeSocketVector", None)])
    lo = nb.math("RADIANS", gi.outputs["Lon"])
    la = nb.math("RADIANS", gi.outputs["Lat"])
    cl = nb.math("COSINE", la)
    v = nb.xyz(nb.math("MULTIPLY", cl, nb.math("COSINE", lo)), nb.math("MULTIPLY", cl, nb.math("SINE", lo)), nb.math("SINE", la))
    nb.link(v, go.inputs["Vector"])
    ng.is_modifier = False
    tidy(ng)
    return ng


def build_great_circle():
    ng, nb, gi, go = new_group("AW Great Circle", [
        ("A", "NodeSocketVector", (1, 0, 0)), ("B", "NodeSocketVector", (0, 1, 0)), ("T", "NodeSocketFloat", 0.0),
        ("Radius", "NodeSocketFloat", R), ("Lift", "NodeSocketFloat", 0.0), ("Altitude", "NodeSocketFloat", 0.0),
    ], [("Position", "NodeSocketVector", None), ("Up", "NodeSocketVector", None)])
    A, B, T = gi.outputs["A"], gi.outputs["B"], gi.outputs["T"]
    d = nb.math("MAXIMUM", nb.math("MINIMUM", nb.vmath("DOT_PRODUCT", A, B), 0.99999), -0.99999)
    w = nb.math("ARCCOSINE", d)
    s = nb.math("SINE", w)
    wa = nb.math("DIVIDE", nb.math("SINE", nb.math("MULTIPLY", nb.math("SUBTRACT", 1.0, T), w)), s)
    wb = nb.math("DIVIDE", nb.math("SINE", nb.math("MULTIPLY", T, w)), s)
    p = nb.vmath("NORMALIZE", nb.vmath("ADD", nb.vmath("SCALE", A, scale=wa), nb.vmath("SCALE", B, scale=wb)))
    arc = nb.math("MULTIPLY", gi.outputs["Altitude"], nb.math("SINE", nb.math("MULTIPLY", nb.clamp01(T), math.pi)))
    r = nb.math("ADD", nb.math("ADD", gi.outputs["Radius"], gi.outputs["Lift"]), arc)
    nb.link(nb.vmath("SCALE", p, scale=r), go.inputs["Position"])
    nb.link(p, go.inputs["Up"])
    ng.is_modifier = False
    tidy(ng)
    return ng


LONLAT = build_lonlat()
GC = build_great_circle()


def build_voyage():
    ng, nb, gi, go = new_group("AW Voyage", [
        ("Geometry", "NodeSocketGeometry", None),
        ("From Lon", "NodeSocketFloat", -82.73, (-180, 180), "Departure longitude (degrees east)"),
        ("From Lat", "NodeSocketFloat", 35.23, (-90, 90), "Departure latitude"),
        ("To Lon", "NodeSocketFloat", 12.5, (-180, 180), "Arrival longitude"),
        ("To Lat", "NodeSocketFloat", 41.9, (-90, 90), "Arrival latitude"),
        ("Globe Radius", "NodeSocketFloat", R, (0, 100)),
        ("Lift", "NodeSocketFloat", 0.0, (-1, 10), "Height above the surface at both ends"),
        ("Altitude", "NodeSocketFloat", 0.8, (0, 10), "Extra height at mid-route (0 for ships)"),
        ("Start Frame", "NodeSocketFloat", 1.0, (-10000, 10000)),
        ("Duration", "NodeSocketFloat", 160.0, (1, 10000), "Frames from departure to arrival"),
        ("Loop Length", "NodeSocketFloat", float(LOOP), (1, 10000)),
        ("Vehicle", "NodeSocketObject", None),
        ("Vehicle Scale", "NodeSocketFloat", 1.0, (0, 100)),
        ("Ease", "NodeSocketFloat", 0.08, (0.001, 0.5), "Share of the trip spent growing/shrinking the vehicle"),
        ("Trail Length", "NodeSocketFloat", 0.4, (0, 1), "Share of the route the trail covers"),
        ("Trail Width", "NodeSocketFloat", 0.03, (0, 1)),
        ("Trail Material", "NodeSocketMaterial", None),
        ("Show Route", "NodeSocketBool", True),
        ("Route Material", "NodeSocketMaterial", None),
        ("Beacons", "NodeSocketBool", True),
        ("Beacon Material", "NodeSocketMaterial", None),
    ])
    gc_node = lambda t: _gc(nb, gi, t)  # noqa: E731

    ll_a = nb.group_node(LONLAT)
    nb.link(gi.outputs["From Lon"], ll_a.inputs["Lon"])
    nb.link(gi.outputs["From Lat"], ll_a.inputs["Lat"])
    ll_b = nb.group_node(LONLAT)
    nb.link(gi.outputs["To Lon"], ll_b.inputs["Lon"])
    nb.link(gi.outputs["To Lat"], ll_b.inputs["Lat"])
    global _A, _B
    _A, _B = ll_a.outputs["Vector"], ll_b.outputs["Vector"]

    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    local = nb.math("FLOORED_MODULO", nb.math("SUBTRACT", frame, gi.outputs["Start Frame"]), gi.outputs["Loop Length"])
    tr = nb.math("DIVIDE", local, gi.outputs["Duration"])
    head = nb.ease(nb.clamp01(tr))
    tail = nb.ease(nb.clamp01(nb.math("SUBTRACT", tr, gi.outputs["Trail Length"])))

    # --- vehicle
    pos, up = gc_node(head)
    ahead, _ = gc_node(nb.math("ADD", head, 0.002))
    tangent = nb.vmath("SUBTRACT", ahead, pos)
    pts = nb.node("GeometryNodePoints")
    I(pts, "Count").default_value = 1
    nb.link(pos, I(pts, "Position"))
    rot = nb.node("FunctionNodeAxesToRotation", primary_axis="X", secondary_axis="Z")
    nb.link(tangent, I(rot, "Primary Axis"))
    nb.link(up, I(rot, "Secondary Axis"))
    grow = nb.clamp01(nb.math("DIVIDE", nb.math("MINIMUM", tr, nb.math("SUBTRACT", 1.0, tr)), gi.outputs["Ease"]))
    scale = nb.math("MULTIPLY", nb.ease(grow), gi.outputs["Vehicle Scale"])
    info = nb.node("GeometryNodeObjectInfo", transform_space="ORIGINAL")
    nb.link(gi.outputs["Vehicle"], I(info, "Object"))
    I(info, "As Instance").default_value = True
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(pts, "Geometry"), I(inst, "Points"))
    nb.link(O(info, "Geometry"), I(inst, "Instance"))
    nb.link(O(rot, "Rotation"), I(inst, "Rotation"))
    nb.link(scale, I(inst, "Scale"))

    # --- trail: a tapered gold ribbon from tail to head
    line = nb.node("GeometryNodeCurvePrimitiveLine")
    res = nb.node("GeometryNodeResampleCurve")
    nb.link(O(line, "Curve"), I(res, "Curve"))
    I(res, "Count").default_value = 160
    f = O(nb.node("GeometryNodeSplineParameter"), "Factor")
    tparam = nb.math("ADD", tail, nb.math("MULTIPLY", nb.math("SUBTRACT", head, tail), f))
    tpos, _ = gc_node(tparam)
    sp = nb.node("GeometryNodeSetPosition")
    nb.link(O(res, "Curve"), I(sp, "Geometry"))
    nb.link(tpos, I(sp, "Position"))
    visible = nb.clamp01(nb.math("MULTIPLY", nb.math("SUBTRACT", head, tail), 30.0))
    rad = nb.node("GeometryNodeSetCurveRadius")
    nb.link(O(sp, "Geometry"), I(rad, "Curve"))
    nb.link(nb.math("MULTIPLY", nb.math("POWER", f, 1.4), visible), I(rad, "Radius"))
    store = nb.node("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="POINT")
    nb.link(O(rad, "Curve"), I(store, "Geometry"))
    I(store, "Name").default_value = "trail"
    nb.link(f, I(store, "Value"))
    prof = nb.node("GeometryNodeCurvePrimitiveCircle")
    I(prof, "Resolution").default_value = 8
    I(prof, "Radius").default_value = 1.0
    c2m = nb.node("GeometryNodeCurveToMesh")
    nb.link(O(store, "Geometry"), I(c2m, "Curve"))
    nb.link(O(prof, "Curve"), I(c2m, "Profile Curve"))
    nb.link(gi.outputs["Trail Width"], I(c2m, "Scale"))
    tmat = nb.node("GeometryNodeSetMaterial")
    nb.link(O(c2m, "Mesh"), I(tmat, "Geometry"))
    nb.link(gi.outputs["Trail Material"], I(tmat, "Material"))

    # --- route: a quiet line of gold beads along the whole course
    line2 = nb.node("GeometryNodeCurvePrimitiveLine")
    res2 = nb.node("GeometryNodeResampleCurve")
    nb.link(O(line2, "Curve"), I(res2, "Curve"))
    I(res2, "Count").default_value = 70
    f2 = O(nb.node("GeometryNodeSplineParameter"), "Factor")
    rpos, _ = gc_node(f2)
    sp2 = nb.node("GeometryNodeSetPosition")
    nb.link(O(res2, "Curve"), I(sp2, "Geometry"))
    nb.link(rpos, I(sp2, "Position"))
    c2p = nb.node("GeometryNodeCurveToPoints", mode="EVALUATED")
    nb.link(O(sp2, "Geometry"), I(c2p, "Curve"))
    bead = nb.node("GeometryNodeMeshIcoSphere")
    I(bead, "Radius").default_value = 0.012
    I(bead, "Subdivisions").default_value = 1
    inst2 = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(c2p, "Points"), I(inst2, "Points"))
    nb.link(O(bead, "Mesh"), I(inst2, "Instance"))
    rmat = nb.node("GeometryNodeSetMaterial")
    nb.link(O(inst2, "Instances"), I(rmat, "Geometry"))
    nb.link(gi.outputs["Route Material"], I(rmat, "Material"))
    rsw = nb.node("GeometryNodeSwitch", input_type="GEOMETRY")
    nb.link(gi.outputs["Show Route"], I(rsw, "Switch"))
    nb.link(O(rmat, "Geometry"), I(rsw, "True"))

    # --- beacons: pulsing gold rings at both ports
    ports = nb.node("GeometryNodePoints")
    I(ports, "Count").default_value = 2
    idx = O(nb.node("GeometryNodeInputIndex"), "Index")
    sw = nb.node("GeometryNodeSwitch", input_type="VECTOR")
    nb.link(nb.math("GREATER_THAN", idx, 0.5), I(sw, "Switch"))
    nb.link(_A, I(sw, "False"))
    nb.link(_B, I(sw, "True"))
    nrm = O(sw, "Output")
    nb.link(nb.vmath("SCALE", nrm, scale=nb.math("ADD", gi.outputs["Globe Radius"], 0.01)), I(ports, "Position"))
    ring = nb.node("GeometryNodeCurvePrimitiveCircle")
    I(ring, "Resolution").default_value = 48
    I(ring, "Radius").default_value = 0.09
    rprof = nb.node("GeometryNodeCurvePrimitiveCircle")
    I(rprof, "Resolution").default_value = 6
    I(rprof, "Radius").default_value = 0.008
    ringm = nb.node("GeometryNodeCurveToMesh")
    nb.link(O(ring, "Curve"), I(ringm, "Curve"))
    nb.link(O(rprof, "Curve"), I(ringm, "Profile Curve"))
    brot = nb.node("FunctionNodeAxesToRotation", primary_axis="Z", secondary_axis="X")
    nb.link(nrm, I(brot, "Primary Axis"))
    I(brot, "Secondary Axis").default_value = (0, 0, 1)
    pulse = nb.math("ADD", 1.0, nb.math("MULTIPLY", 0.35, nb.math("SINE", nb.math("MULTIPLY", frame, TAU / 48))))
    inst3 = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(ports, "Geometry"), I(inst3, "Points"))
    nb.link(O(ringm, "Mesh"), I(inst3, "Instance"))
    nb.link(O(brot, "Rotation"), I(inst3, "Rotation"))
    nb.link(pulse, I(inst3, "Scale"))
    bmat = nb.node("GeometryNodeSetMaterial")
    nb.link(O(inst3, "Instances"), I(bmat, "Geometry"))
    nb.link(gi.outputs["Beacon Material"], I(bmat, "Material"))
    bsw = nb.node("GeometryNodeSwitch", input_type="GEOMETRY")
    nb.link(gi.outputs["Beacons"], I(bsw, "Switch"))
    nb.link(O(bmat, "Geometry"), I(bsw, "True"))

    join = nb.node("GeometryNodeJoinGeometry")
    for g in (O(inst, "Instances"), O(tmat, "Geometry"), O(rsw, "Output"), O(bsw, "Output")):
        nb.link(g, I(join, "Geometry"))
    nb.link(O(join, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def _gc(nb, gi, t):
    n = nb.group_node(GC)
    nb.link(_A, n.inputs["A"])
    nb.link(_B, n.inputs["B"])
    nb.feed(n.inputs["T"], t)
    nb.link(gi.outputs["Globe Radius"], n.inputs["Radius"])
    nb.link(gi.outputs["Lift"], n.inputs["Lift"])
    nb.link(gi.outputs["Altitude"], n.inputs["Altitude"])
    return n.outputs["Position"], n.outputs["Up"]


VOYAGE = build_voyage()


def build_gold_dots():
    ng, nb, gi, go = new_group("AW Gold Dots", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Radius", "NodeSocketFloat", R),
        ("Dot Size", "NodeSocketFloat", 0.034),
        ("Twinkle Share", "NodeSocketFloat", 0.07, (0, 1)),
        ("Loop Length", "NodeSocketFloat", float(LOOP)),
        ("Material", "NodeSocketMaterial", None),
    ])
    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    n = nb.vmath("NORMALIZE", O(nb.node("GeometryNodeInputPosition"), "Position"))
    sp = nb.node("GeometryNodeSetPosition")
    nb.link(gi.outputs["Geometry"], I(sp, "Geometry"))
    nb.link(nb.vmath("SCALE", n, scale=gi.outputs["Radius"]), I(sp, "Position"))
    tw = nb.twinkle(frame, gi.outputs["Loop Length"], 11, 30.0)
    lucky = nb.math("LESS_THAN", nb.rand(23), gi.outputs["Twinkle Share"])
    st = nb.node("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="POINT")
    nb.link(O(sp, "Geometry"), I(st, "Geometry"))
    I(st, "Name").default_value = "twinkle"
    nb.link(nb.math("MULTIPLY", tw, lucky), I(st, "Value"))
    bead = nb.node("GeometryNodeMeshCylinder")
    I(bead, "Vertices").default_value = 12
    I(bead, "Radius").default_value = 1.0
    I(bead, "Depth").default_value = 0.5
    rot = nb.node("FunctionNodeAxesToRotation", primary_axis="Z", secondary_axis="X")
    nb.link(n, I(rot, "Primary Axis"))
    nb.link(nb.vmath("CROSS_PRODUCT", (0, 0, 1), n), I(rot, "Secondary Axis"))
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(st, "Geometry"), I(inst, "Points"))
    nb.link(O(bead, "Mesh"), I(inst, "Instance"))
    nb.link(O(rot, "Rotation"), I(inst, "Rotation"))
    nb.link(gi.outputs["Dot Size"], I(inst, "Scale"))
    real = nb.node("GeometryNodeRealizeInstances")
    nb.link(O(inst, "Instances"), I(real, "Geometry"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(real, "Geometry"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def build_deco_ring():
    ng, nb, gi, go = new_group("AW Deco Ring", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Radius", "NodeSocketFloat", R * 1.2),
        ("Band Width", "NodeSocketFloat", 0.06),
        ("Thickness", "NodeSocketFloat", 0.03),
        ("Studs", "NodeSocketInt", 0, (0, 720)),
        ("Stud Size", "NodeSocketFloat", 0.06),
        ("Material", "NodeSocketMaterial", None),
        ("Reveal", "NodeSocketFloat", 1.0, (0, 1), "How much of the ring is drawn, from the bottom round to the top (the builds animate it)"),
    ])

    def hidden():
        """True where the ring isn't drawn yet: angle from the bottom (-Y), both ways, as a share of half a turn."""
        x, y, _ = nb.sep(O(nb.node("GeometryNodeInputPosition"), "Position"))
        a = nb.math("DIVIDE", nb.math("ABSOLUTE", nb.math("ARCTAN2", x, nb.math("MULTIPLY", y, -1.0))), math.pi)
        # nothing at 0, the whole ring at 1
        return nb.math("GREATER_THAN", a, nb.math("SUBTRACT", nb.math("MULTIPLY", gi.outputs["Reveal"], 1.0002), 0.0001))

    circ = nb.node("GeometryNodeCurvePrimitiveCircle")
    I(circ, "Resolution").default_value = 256
    nb.link(gi.outputs["Radius"], I(circ, "Radius"))
    quad = nb.node("GeometryNodeCurvePrimitiveQuadrilateral")
    nb.link(gi.outputs["Thickness"], I(quad, "Width"))
    nb.link(gi.outputs["Band Width"], I(quad, "Height"))
    band = nb.node("GeometryNodeCurveToMesh")
    nb.link(O(circ, "Curve"), I(band, "Curve"))
    nb.link(O(quad, "Curve"), I(band, "Profile Curve"))
    I(band, "Fill Caps").default_value = True
    drawn = nb.node("GeometryNodeDeleteGeometry", domain="FACE")
    nb.link(O(band, "Mesh"), I(drawn, "Geometry"))
    nb.link(hidden(), I(drawn, "Selection"))
    circ2 = nb.node("GeometryNodeCurvePrimitiveCircle")
    nb.link(gi.outputs["Studs"], I(circ2, "Resolution"))
    nb.link(gi.outputs["Radius"], I(circ2, "Radius"))
    c2p = nb.node("GeometryNodeCurveToPoints", mode="EVALUATED")
    nb.link(O(circ2, "Curve"), I(c2p, "Curve"))
    cube = nb.node("GeometryNodeMeshCube")
    rot = nb.node("FunctionNodeAxesToRotation", primary_axis="X", secondary_axis="Z")
    nb.link(O(c2p, "Tangent"), I(rot, "Primary Axis"))
    I(rot, "Secondary Axis").default_value = (0, 0, 1)
    ssize = gi.outputs["Stud Size"]
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(c2p, "Points"), I(inst, "Points"))
    nb.link(O(cube, "Mesh"), I(inst, "Instance"))
    nb.link(O(rot, "Rotation"), I(inst, "Rotation"))
    nb.link(nb.math("MINIMUM", nb.math("GREATER_THAN", gi.outputs["Studs"], 0.5), nb.math("SUBTRACT", 1.0, hidden())),
            I(inst, "Selection"))
    nb.link(nb.xyz(nb.math("MULTIPLY", ssize, 0.35), nb.math("ADD", gi.outputs["Thickness"], ssize),
                   nb.math("MULTIPLY", gi.outputs["Band Width"], 1.35)), I(inst, "Scale"))
    join = nb.node("GeometryNodeJoinGeometry")
    nb.link(O(drawn, "Geometry"), I(join, "Geometry"))
    nb.link(O(inst, "Instances"), I(join, "Geometry"))
    real = nb.node("GeometryNodeRealizeInstances")
    nb.link(O(join, "Geometry"), I(real, "Geometry"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(real, "Geometry"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def build_sparkles():
    ng, nb, gi, go = new_group("AW Sparkles", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Source", "NodeSocketObject", None),
        ("Density", "NodeSocketFloat", 6.0),
        ("Size", "NodeSocketFloat", 0.12),
        ("Float", "NodeSocketFloat", 0.15, (0, 10), "How far sparkles drift off the surface"),
        ("Sharpness", "NodeSocketFloat", 40.0, (1, 200)),
        ("Seed", "NodeSocketInt", 0),
        ("Loop Length", "NodeSocketFloat", float(LOOP)),
        ("Star", "NodeSocketObject", None),
    ])
    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    src = nb.node("GeometryNodeObjectInfo", transform_space="RELATIVE")
    nb.link(gi.outputs["Source"], I(src, "Object"))
    real = nb.node("GeometryNodeRealizeInstances")
    nb.link(O(src, "Geometry"), I(real, "Geometry"))
    dist = nb.node("GeometryNodeDistributePointsOnFaces")
    nb.link(O(real, "Geometry"), I(dist, "Mesh"))
    nb.link(gi.outputs["Density"], I(dist, "Density"))
    nb.link(gi.outputs["Seed"], I(dist, "Seed"))
    off = nb.node("GeometryNodeSetPosition")
    nb.link(O(dist, "Points"), I(off, "Geometry"))
    nb.link(nb.vmath("SCALE", O(dist, "Normal"), scale=nb.math("MULTIPLY", nb.rand(3), gi.outputs["Float"])), I(off, "Offset"))
    tw = nb.math("POWER", nb.twinkle(frame, gi.outputs["Loop Length"], 5, 1.0), gi.outputs["Sharpness"])
    scale = nb.math("MULTIPLY", nb.math("MULTIPLY", tw, gi.outputs["Size"]), nb.rand(9, 0.4, 1.4))
    star = nb.node("GeometryNodeObjectInfo", transform_space="ORIGINAL")
    nb.link(gi.outputs["Star"], I(star, "Object"))
    I(star, "As Instance").default_value = True
    e2r = nb.node("FunctionNodeEulerToRotation")
    nb.link(nb.xyz(0.0, nb.rand(13, 0.0, math.pi / 2), 0.0), I(e2r, "Euler"))
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(off, "Geometry"), I(inst, "Points"))
    nb.link(O(star, "Geometry"), I(inst, "Instance"))
    nb.link(O(e2r, "Rotation"), I(inst, "Rotation"))
    nb.link(scale, I(inst, "Scale"))
    nb.link(O(inst, "Instances"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def build_sunburst():
    ng, nb, gi, go = new_group("AW Sunburst", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Rays", "NodeSocketInt", 64, (4, 720)),
        ("Inner", "NodeSocketFloat", 4.6),
        ("Outer", "NodeSocketFloat", 15.0),
        ("Short Ratio", "NodeSocketFloat", 0.55, (0, 1)),
        ("Ray Width", "NodeSocketFloat", 0.035),
        ("Steps per Loop", "NodeSocketInt", 2, (-100, 100), "Ray-steps turned per loop. Long and short rays alternate, so keep it even, or the pattern flips at the loop point"),
        ("Loop Length", "NodeSocketFloat", float(LOOP)),
        ("Material", "NodeSocketMaterial", None),
    ])
    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    circ = nb.node("GeometryNodeMeshCircle")
    nb.link(gi.outputs["Rays"], I(circ, "Vertices"))
    I(circ, "Radius").default_value = 1.0
    idx = O(nb.node("GeometryNodeInputIndex"), "Index")
    odd = nb.math("FLOORED_MODULO", idx, 2.0)
    span = nb.math("SUBTRACT", gi.outputs["Outer"], gi.outputs["Inner"])
    length = nb.math("MULTIPLY", span, nb.math("SUBTRACT", 1.0, nb.math("MULTIPLY", odd, nb.math("SUBTRACT", 1.0, gi.outputs["Short Ratio"]))))
    dirn = nb.vmath("NORMALIZE", O(nb.node("GeometryNodeInputPosition"), "Position"))
    sp = nb.node("GeometryNodeSetPosition")
    nb.link(O(circ, "Mesh"), I(sp, "Geometry"))
    nb.link(nb.vmath("SCALE", dirn, scale=nb.math("ADD", gi.outputs["Inner"], nb.math("MULTIPLY", length, 0.5))), I(sp, "Position"))
    rot = nb.node("FunctionNodeAxesToRotation", primary_axis="X", secondary_axis="Z")
    nb.link(dirn, I(rot, "Primary Axis"))
    I(rot, "Secondary Axis").default_value = (0, 0, 1)
    cube = nb.node("GeometryNodeMeshCube")
    w = gi.outputs["Ray Width"]
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(sp, "Geometry"), I(inst, "Points"))
    nb.link(O(cube, "Mesh"), I(inst, "Instance"))
    nb.link(O(rot, "Rotation"), I(inst, "Rotation"))
    nb.link(nb.xyz(length, nb.math("MULTIPLY", w, nb.math("SUBTRACT", 1.0, nb.math("MULTIPLY", odd, 0.4))), nb.math("MULTIPLY", w, 0.3)), I(inst, "Scale"))
    real0 = nb.node("GeometryNodeRealizeInstances")
    nb.link(O(inst, "Instances"), I(real0, "Geometry"))
    real = nb.node("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="POINT")
    nb.link(O(real0, "Geometry"), I(real, "Geometry"))
    I(real, "Name").default_value = "ray"
    rpos = nb.vmath("LENGTH", O(nb.node("GeometryNodeInputPosition"), "Position"))
    fade = nb.clamp01(nb.math("DIVIDE", nb.math("SUBTRACT", gi.outputs["Outer"], rpos), span))
    nb.link(nb.math("POWER", fade, 1.8), I(real, "Value"))
    ang = nb.math("MULTIPLY", nb.math("DIVIDE", frame, gi.outputs["Loop Length"]),
                  nb.math("DIVIDE", nb.math("MULTIPLY", gi.outputs["Steps per Loop"], TAU), gi.outputs["Rays"]))
    e2r = nb.node("FunctionNodeEulerToRotation")
    nb.link(nb.xyz(0.0, 0.0, ang), I(e2r, "Euler"))
    tf = nb.node("GeometryNodeTransform")
    nb.link(O(real, "Geometry"), I(tf, "Geometry"))
    nb.link(O(e2r, "Rotation"), I(tf, "Rotation"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(tf, "Geometry"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def build_starfield():
    ng, nb, gi, go = new_group("AW Starfield", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Count", "NodeSocketInt", 1400),
        ("Size", "NodeSocketFloat", 0.035),
        ("Loop Length", "NodeSocketFloat", float(LOOP)),
        ("Material", "NodeSocketMaterial", None),
    ])
    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    pts = nb.node("GeometryNodePoints")
    nb.link(gi.outputs["Count"], I(pts, "Count"))
    rv = nb.node("FunctionNodeRandomValue", data_type="FLOAT_VECTOR")
    I(rv, "Min").default_value = (-45, 0, -25)
    I(rv, "Max").default_value = (45, 6, 30)
    nb.link(O(rv, "Value"), I(pts, "Position"))
    tw = nb.math("ADD", 0.35, nb.math("MULTIPLY", 0.65, nb.twinkle(frame, gi.outputs["Loop Length"], 31, 3.0)))
    nb.link(nb.math("MULTIPLY", nb.math("MULTIPLY", gi.outputs["Size"], nb.rand(41, 0.3, 1.2)), tw), I(pts, "Radius"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(pts, "Geometry"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


GOLD_DOTS = build_gold_dots()
DECO_RING = build_deco_ring()
SPARKLES = build_sparkles()
SUNBURST = build_sunburst()
STARFIELD = build_starfield()


def gn_object(name, group, values, c, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), mesh=None):
    o = obj(name, mesh or bpy.data.meshes.new(name), c, parent, loc, rot)
    mod = o.modifiers.new(group.name, "NODES")
    mod.node_group = group
    set_inputs(mod, values)
    return o


# ------------------------------------------------------------- vehicles


def loft(name, stations, sections, cap=True):
    """Loft closed cross-sections. stations: x positions; sections(i) -> [(y, z)]."""
    bm = bmesh.new()
    rings = []
    for i, x in enumerate(stations):
        rings.append([bm.verts.new((x, y, z)) for y, z in sections(i)])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def torus(major, minor, seg=64, sseg=10):
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = i * TAU / seg
        c = Vector((math.cos(a), math.sin(a), 0))
        rings.append([bm.verts.new(c * (major + minor * math.cos(b)) + Vector((0, 0, minor * math.sin(b))))
                      for b in [k * TAU / sseg for k in range(sseg)]])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for k in range(sseg):
            bm.faces.new((a[k], b[k], b[(k + 1) % sseg], a[(k + 1) % sseg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def box(bm, center, size, bevel=0.0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r["verts"]
    bmesh.ops.scale(bm, vec=size, verts=vs)
    bmesh.ops.translate(bm, vec=center, verts=vs)
    return vs


def part(name, bm, mats, smooth=False, bevel=0.0):
    me = bm_mesh(name, bm, smooth)
    for m in mats:
        me.materials.append(m)
    o = obj(name, me, C_PARTS)
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = 2
        b.limit_method = "ANGLE"
    return o


def join_parts(name, parts):
    """Join part objects into one (data-level, no operators)."""
    bm = bmesh.new()
    mats = []
    dg = DG()
    for p in parts:
        me = p.evaluated_get(dg).to_mesh()
        offset = len(mats)
        for m in p.data.materials:
            mats.append(m)
        tmp = bmesh.new()
        tmp.from_mesh(me)
        tmp.transform(p.matrix_basis)
        for f in tmp.faces:
            f.material_index += offset
        me2 = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me2)
        tmp.free()
        bm.from_mesh(me2)
        bpy.data.meshes.remove(me2)
        p.evaluated_get(dg).to_mesh_clear()
    out = bm_mesh(name, bm, smooth=False)
    for m in mats:
        out.materials.append(m)
    for p in parts:
        bpy.data.objects.remove(p, do_unlink=True)
    return obj(name, out, C_PARTS)


def ring_loft(rings, cap=True):
    """Loft closed rings of 3D points (all rings the same length)."""
    bm = bmesh.new()
    vr = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(vr[0])
    for a, b in zip(vr, vr[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        bm.faces.new(list(reversed(vr[0])))
        bm.faces.new(vr[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(bm, outline, z0, h):
    """Extrude a plan outline [(x, y)] (counter-clockwise) from z0 up by h."""
    f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in outline])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def rounded_plan(x0, x1, hw, nose=0.9, n=14, grow=0.0):
    """A deck plan: square aft end, rounded (elliptical) forward end."""
    hw += grow
    x0 -= grow
    xf = x1 + grow - hw * nose
    pts = [(x0, -hw), (xf, -hw)]
    for k in range(1, n):
        a = -math.pi / 2 + math.pi * k / n
        pts.append((xf + hw * nose * math.cos(a), hw * math.sin(a)))
    return pts + [(xf, hw), (x0, hw)]


def make_liner():
    """A Normandie-style liner: 1 unit long, bow +X, keel at z=0. A raked clipper
    bow and rounded cruiser stern, a sheer that rises to the bow, streamlined
    tiers with rounded fronts, three raked oval funnels, lifeboats, a glazed
    promenade and a row of portholes."""
    N = 72
    xs = [-0.5 + i / N for i in range(N + 1)]

    def half_width(x):
        stern = min(1.0, (x + 0.5) / 0.16) ** 0.45
        bow = min(1.0, (0.5 - x) / 0.38) ** 0.95
        return 0.074 * stern * bow + 0.0012

    def sheer(x):
        return 0.1 + 0.032 * max(0.0, (x - 0.05) / 0.45) ** 2 + 0.006 * max(0.0, (-x - 0.3) / 0.2) ** 2

    def section(i):
        x = xs[i]
        w, s = half_width(x), sheer(x)
        rb = min(0.028, w * 0.7)
        half = [(0.0, 0.0), (w - rb, 0.0)]
        half += [(w - rb + rb * math.sin(math.radians(a)), rb - rb * math.cos(math.radians(a))) for a in (30, 60, 80)]
        half += [(w, rb), (w * 1.005, 0.042), (w * 1.008, 0.05), (w * 1.02, s * 0.62), (w * 1.035, s - 0.012),
                 (w * 1.04, s - 0.005), (w * 1.045, s), (0.0, s + 0.003)]
        return half + [(-y, z) for y, z in reversed(half[1:-1])]

    rings = [[(x, y, z) for y, z in section(i)] for i, x in enumerate(xs)]
    bm = ring_loft(rings)
    for v in bm.verts:                       # clipper bow rakes forward; the stern overhangs
        x, z = v.co.x, v.co.z
        if x > 0.28:
            v.co.x += 0.06 * (z / 0.135) * ((x - 0.28) / 0.22) ** 1.5
        if x < -0.38:
            v.co.x -= 0.03 * (z / 0.1) * ((-0.38 - x) / 0.12)
    n = len(rings[0])
    band = [0, 0, 0, 0, 0, 0, 4, 1, 1, 2, 4, 3]          # by ring segment: below water .. deck
    hull_o = part("Hull", bm, [LACQUER, GOLD_DEEP, IVORY, CHAMPAGNE, GOLD], smooth=True)
    faces = (len(xs) - 1) * n
    for p in hull_o.data.polygons:
        k = p.index % n
        p.material_index = band[min(k, n - 1 - k)] if p.index < faces else 0

    tiers = [(-0.30, 0.25, 0.062, 0.10, 0.034), (-0.25, 0.21, 0.054, 0.134, 0.031),
             (-0.17, 0.165, 0.045, 0.165, 0.028), (0.08, 0.20, 0.058, 0.193, 0.02)]
    bm = bmesh.new()
    for x0, x1, hw, z0, h in tiers:
        prism(bm, rounded_plan(x0, x1, hw), z0, h)
    sup = part("Superstructure", bm, [IVORY], smooth="auto", bevel=0.002)
    bm = bmesh.new()
    for x0, x1, hw, z0, h in tiers:
        prism(bm, rounded_plan(x0, x1, hw, grow=0.003), z0 + h, 0.003)
    trims = part("Deck rails", bm, [GOLD], smooth="auto")
    bm = bmesh.new()
    for x0, x1, hw, z0, h in tiers[:3]:          # glazed promenades along each tier
        xf = x1 - hw * 0.9
        for side in (-1, 1):
            box(bm, ((x0 + 0.015 + xf) / 2, side * (hw + 0.0007), z0 + h * 0.55), (xf - x0 - 0.03, 0.0016, h * 0.3))
    for k in range(36):                          # portholes along the hull
        x = -0.36 + k * 0.02
        w = half_width(x)
        for side in (-1, 1):
            bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0032, radius2=0.0032, depth=0.002,
                                  matrix=Matrix.Translation((x, side * w * 1.022, 0.074)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    windows = part("Windows", bm, [WINDOW])
    rest = []
    for k, (x, h) in enumerate(((0.105, 0.105), (-0.015, 0.105), (-0.135, 0.098))):
        for nm, r1, r2, d, zc, mat in (("Funnel", 0.03, 0.026, h, 0.0, LACQUER),
                                       ("Funnel band", 0.0285, 0.0283, 0.012, h * 0.22, GOLD),
                                       ("Funnel rim", 0.0268, 0.0266, 0.004, h * 0.5 - 0.002, GOLD)):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=r1 + (0.0012 if nm != "Funnel" else 0),
                                  radius2=r2 + (0.0012 if nm != "Funnel" else 0), depth=d)
            bmesh.ops.scale(bm, vec=(1.5, 0.85, 1.0), verts=bm.verts)
            f = part(f"{nm} {k}", bm, [mat], smooth="auto")
            rake = math.radians(-10)
            f.location = Vector((x, 0, 0.193 + h / 2)) + Matrix.Rotation(rake, 3, "Y") @ Vector((0, 0, zc))
            f.rotation_euler = (0, rake, 0)
            rest.append(f)
    bm = bmesh.new()                             # lifeboats slung along the boat deck
    for k in range(6):
        x = -0.15 + k * 0.054
        for side in (-1, 1):
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=1.0,
                                      matrix=Matrix.Translation((x, side * 0.054, 0.176)) @ Matrix.Diagonal((0.021, 0.0065, 0.0055, 1)))
    rest.append(part("Lifeboats", bm, [IVORY], smooth=True))
    for x, h in ((0.31, 0.15), (-0.36, 0.13)):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.0028, radius2=0.0016, depth=h)
        box(bm, (0, 0, h * 0.2), (0.004, 0.05, 0.003))
        m = part("Mast", bm, [GOLD], smooth="auto")
        m.location = (x, 0, sheer(x) + h / 2)
        m.rotation_euler = (0, math.radians(-8), 0)
        rest.append(m)
    return join_parts("Liner", [hull_o, sup, trims, windows] + rest)


def airfoil(n=10, t=0.12, camber=0.02):
    """Closed airfoil outline [(chordwise 0..1 from the leading edge, height)]."""
    xs = [(1 - math.cos(math.pi * k / n)) / 2 for k in range(n + 1)]

    def yt(x):
        return 5 * t * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4)

    def yc(x):
        return camber * 4 * x * (1 - x)

    upper = [(x, yc(x) + yt(x)) for x in reversed(xs)]          # trailing edge -> leading edge
    lower = [(x, yc(x) - yt(x)) for x in xs[1:-1]]                # leading edge -> trailing edge
    return upper + lower


def lifting_surface(name, span, root, tip, le_root, sweep, z, dihedral, t, mats, tip_round=0.16):
    """A tapered wing (one side, +Y) with a rounded tip, mirrored to both sides."""
    foil = airfoil(t=t)
    ys = [span * k / 14 for k in range(15)]
    rings = []
    for y in ys:
        u = y / span
        c = root + (tip - root) * u
        if u > 1 - tip_round:
            c *= max(0.18, math.sqrt(max(0.0, 1 - ((u - (1 - tip_round)) / tip_round) ** 2)))
        le = le_root - sweep * u - (root + (tip - root) * u - c) * 0.35
        zz = z + y * math.tan(math.radians(dihedral))
        rings.append([(le - fx * c, y, zz + fz * c) for fx, fz in foil])
    bm = ring_loft(rings)
    mirror = bm.copy()
    bmesh.ops.scale(mirror, vec=(1, -1, 1), verts=mirror.verts)
    bmesh.ops.reverse_faces(mirror, faces=mirror.faces)
    me = bpy.data.meshes.new("m")
    mirror.to_mesh(me)
    mirror.free()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    tip_x = rings[-1][0][0]
    return part(name, bm, mats, smooth=True), (tip_x, span, z + span * math.tan(math.radians(dihedral)))


def make_airliner():
    """A Stratoliner-style four-engine airliner: 1 unit long, nose +X, belly near z=0.
    Rounded glazed nose, airfoil wings with rounded tips, four cowled engines with
    spinning-prop blur, a tall rounded fin, flush windows and navigation lights."""
    N, R0 = 64, 0.058
    xs = [-0.5 + i / N for i in range(N + 1)]

    def radius(x):
        r = R0
        if x > 0.34:
            r *= math.sqrt(max(0.0, 1 - ((x - 0.34) / 0.16) ** 2))
        if x < -0.05:
            r *= max(0.1, ((x + 0.5) / 0.45)) ** 0.8
        return r + 0.0015

    def zc(x):
        return 0.07 + 0.03 * max(0.0, (-x - 0.1) / 0.4) ** 1.5

    ANG = [0, 6, 14, 24, 36, 50, 65, 80, 95, 110, 125, 140, 155, 166, 174, 180, 190, 205, 225, 250, 270, 290, 315, 335, 350]
    rings = [[(x, radius(x) * math.cos(math.radians(a)) * 0.95, zc(x) + radius(x) * math.sin(math.radians(a))) for a in ANG]
             for x in xs]
    fus = part("Fuselage", ring_loft(rings), [CHAMPAGNE, GOLD, LACQUER], smooth=True)
    n = len(ANG)
    for p in fus.data.polygons:
        if p.index >= (len(xs) - 1) * n:
            continue
        k, x = p.index % n, p.center.x
        if k in (1, 13) and -0.36 < x < 0.36:
            p.material_index = 1                          # the gold cheat line
        elif 0.365 < x < 0.43 and 4 <= k <= 10:
            p.material_index = 2                          # cockpit glazing

    wing, wtip = lifting_surface("Wing", 0.5, 0.21, 0.085, 0.17, 0.05, 0.035, 5.0, 0.15, [GOLD])
    tail, _ = lifting_surface("Tailplane", 0.16, 0.09, 0.045, -0.385, 0.03, 0.105, 0.0, 0.1, [GOLD])
    bm = bmesh.new()                                  # a tall, rounded fin
    base0, base1, top = -0.5, -0.36, 0.15
    pts = [(base1, 0.0), (base0 + 0.012, 0.0)]
    for k in range(13):
        a = math.pi * k / 12
        pts.append((base0 - 0.012 + 0.055 * (1 - math.cos(a)) * 0.9, top * math.sin(a / 2) ** 0.7))
    pts.append((-0.39, top * 0.98))
    zt = zc(-0.43) + 0.01
    a_ = [bm.verts.new((x, -0.004, zt + z)) for x, z in pts]
    b_ = [bm.verts.new((x, 0.004, zt + z)) for x, z in pts]
    bm.faces.new(a_)
    bm.faces.new(list(reversed(b_)))
    for k in range(len(pts)):
        bm.faces.new((a_[k], b_[k], b_[(k + 1) % len(pts)], a_[(k + 1) % len(pts)]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fin = part("Fin", bm, [GOLD], smooth="auto", bevel=0.002)

    parts_ = [fus, wing, tail, fin]
    for y in (-0.25, -0.13, 0.13, 0.25):
        u = abs(y) / 0.5
        le = 0.17 - 0.05 * u
        z = 0.035 + abs(y) * math.tan(math.radians(5)) - 0.006
        front = le + 0.07
        sx = [front - 0.16 * k / 12 for k in range(13)]
        prof = [0.021, 0.0245, 0.025, 0.0245, 0.023, 0.021, 0.019, 0.017, 0.015, 0.013, 0.011, 0.009, 0.006]
        rings = [[(x, y + r * math.cos(a), z + r * math.sin(a) * 1.05) for a in [k * TAU / 18 for k in range(18)]]
                 for x, r in zip(sx, prof)]
        parts_.append(part("Nacelle", ring_loft(rings), [CHAMPAGNE], smooth=True))
        cowl = part("Cowl ring", torus(0.0215, 0.0035, 32, 8), [GOLD], smooth=True)
        cowl.location, cowl.rotation_euler = (front, y, z), (0, math.pi / 2, 0)
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=24, radius=0.019)
        intake = part("Intake", bm, [LACQUER])
        intake.location, intake.rotation_euler = (front - 0.002, y, z), (0, math.pi / 2, 0)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.008, radius2=0.0, depth=0.022)
        spinner = part("Spinner", bm, [GOLD], smooth=True)
        spinner.location, spinner.rotation_euler = (front + 0.011, y, z), (0, math.pi / 2, 0)
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=True, segments=40, radius=0.05)
        blur = part("Prop blur", bm, [PROP_BLUR])
        blur.location, blur.rotation_euler = (front + 0.006, y, z), (0, math.pi / 2, 0)
        parts_ += [cowl, intake, spinner, blur]
    bm = bmesh.new()                                  # flush cabin windows
    for k in range(11):
        x = 0.27 - k * 0.045
        a = math.radians(21)
        for side in (-1, 1):
            yy = side * (radius(x) * math.cos(a) * 0.95 + 0.0003)
            bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.0058, radius2=0.0058, depth=0.0012,
                                  matrix=Matrix.Translation((x, yy, zc(x) + radius(x) * math.sin(a)))
                                  @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Diagonal((1.0, 1.25, 1.0, 1)))
    parts_.append(part("Cabin windows", bm, [WINDOW]))
    for mat, pos in ((NAV_GREEN, (wtip[0] - 0.03, -wtip[1] + 0.004, wtip[2])), (NAV_RED, (wtip[0] - 0.03, wtip[1] - 0.004, wtip[2])),
                     (NAV_WHITE, (-0.5, 0.0, zc(-0.5) + 0.004))):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.006)
        nl = part("Nav light", bm, [mat], smooth=True)
        nl.location = pos
        parts_.append(nl)
    return join_parts("Airliner", parts_)


def make_zeppelin():
    """A gold-ribbed airship: 1 unit long, nose +X."""
    xs = [-0.5 + i / 48 for i in range(49)]

    def section(i):
        x = xs[i]
        u = (x + 0.5)
        r = 0.11 * (max(0.0, 1 - ((x - 0.05) / 0.55) ** 2)) ** 0.62 + 0.002
        return [(r * math.cos(a), 0.11 + r * math.sin(a)) for a in [k * TAU / 28 for k in range(28)]]

    hull = part("Envelope", loft("Envelope", xs, section), [CHAMPAGNE], smooth=True)
    ribs = []
    for k in range(9):
        x = -0.36 + k * 0.09
        r = 0.11 * (max(0.0, 1 - ((x - 0.05) / 0.55) ** 2)) ** 0.62 + 0.004
        rib = part("Rib", torus(r, 0.0035), [GOLD], smooth=True)
        rib.location = (x, 0, 0.11)
        rib.rotation_euler = (0, math.radians(90), 0)
        ribs.append(rib)
    fins = []
    for ang in (0, 90, 180, 270):
        bm = bmesh.new()
        pts = [(-0.3, 0.05), (-0.48, 0.02), (-0.5, 0.12), (-0.4, 0.12)]
        a = [bm.verts.new((x, -0.003, z)) for x, z in pts]
        b = [bm.verts.new((x, 0.003, z)) for x, z in pts]
        bm.faces.new(a)
        bm.faces.new(list(reversed(b)))
        for k in range(4):
            bm.faces.new((a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(ang), 3, "X"))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 0.11))
        fins.append(part("Fin", bm, [GOLD], bevel=0.002))
    bm = bmesh.new()
    box(bm, (0.12, 0, 0.0), (0.16, 0.04, 0.03))
    gond = part("Gondola", bm, [LACQUER], bevel=0.008)
    bm = bmesh.new()
    for k in range(6):
        for side in (-1, 1):
            box(bm, (0.06 + k * 0.022, side * 0.0205, 0.002), (0.012, 0.002, 0.01))
    gw = part("Gondola windows", bm, [WINDOW])
    return join_parts("Zeppelin", [hull, gond, gw] + ribs + fins)


def make_sparkle_star():
    """A four-point twinkle, in the XZ plane, facing -Y."""
    bm = bmesh.new()
    c = bm.verts.new((0, 0, 0))
    pts = []
    for k in range(8):
        a = k * TAU / 8
        r = 1.0 if k % 2 == 0 else 0.09
        if k % 4 == 2:
            r = 0.7
        pts.append(bm.verts.new((r * math.cos(a), 0, r * math.sin(a))))
    for k in range(8):
        bm.faces.new((c, pts[k], pts[(k + 1) % 8]))
    me = bm_mesh("Sparkle star", bm, smooth=False)
    me.materials.append(SPARK)
    return obj("Sparkle star", me, C_PARTS)


def make_sparkmark(size):
    """The SparkPoint sparkmark, faceted (long cardinal points, short diagonals)."""
    bm = bmesh.new()
    pts = []
    for k in range(16):
        ang = math.pi / 2 - k * math.pi / 8
        r = 1.0 if k % 4 == 0 else (0.52 if k % 2 == 0 else 0.16)
        pts.append(bm.verts.new((r * math.cos(ang) * size, 0, r * math.sin(ang) * size)))
    top = bm.verts.new((0, -0.22 * size, 0))
    back = bm.verts.new((0, 0.05 * size, 0))
    for k in range(16):
        a, b = pts[k], pts[(k + 1) % 16]
        bm.faces.new((top, b, a))
        bm.faces.new((back, a, b))
    me = bm_mesh("Sparkmark", bm, smooth=False)
    me.materials.append(SPARKMARK_MAT)
    return me


LINER = make_liner()
AIRLINER = make_airliner()
STAR_OBJ = make_sparkle_star()
C_PARTS.hide_render = True
C_PARTS.hide_viewport = True

# ------------------------------------------------------------- the world

tilt = empty("World tilt", C_GLOBE, loc=(0, 0, GLOBE_Z), rot=(math.radians(12), TILT, 0))
spin = empty("Globe spin", C_GLOBE, parent=tilt)
keyframes(spin, "rotation_euler", [(1, 0.0), (LOOP + 1, TAU)], index=2)

bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=192, v_segments=96, radius=R)
globe = obj("Globe", bm_mesh("Globe", bm), C_GLOBE, parent=spin)
globe.data.materials.append(GLOBE_MAT)

with open(DOTS) as fh:
    dots = json.load(fh)
me = bpy.data.meshes.new("Continents")
me.from_pydata([tuple(lonlat(lo, la)) for lo, la in dots], [], [])
cont = gn_object("Continents", GOLD_DOTS, {"Radius": R + 0.004, "Material": DOTS_MAT}, C_GLOBE, parent=spin, mesh=me)
# The flat dot continents are kept (hidden) for comparison; the terraces replace them.
cont.hide_render = cont.hide_viewport = True

# Terraced continents: coastal shelf, lowland and highland as stepped gold
# plates with polished walls (terraces.py).
import terraces  # noqa: E402

importlib.reload(terraces)


def hammered(name, color, rough):
    """Satin gold with a fine hammered dimple, so a plate catches broad light
    instead of mirroring the night sky."""
    m, b = material(name, color, metallic=1.0, rough=rough)
    nb = NB(m.node_tree)
    tc = nb.node("ShaderNodeTexCoord")
    vor = nb.node("ShaderNodeTexVoronoi", feature="SMOOTH_F1")
    vor.inputs["Scale"].default_value = 70.0
    nb.link(tc.outputs["Object"], vor.inputs["Vector"])
    bump = nb.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.35
    bump.inputs["Distance"].default_value = 0.004
    nb.link(vor.outputs["Distance"], bump.inputs["Height"])
    nb.link(bump.outputs["Normal"], b.inputs["Normal"])
    return m


TERRACE_MATS = {
    "low": hammered("Terrace shelf", "#b88434", 0.5),
    "mid": hammered("Terrace lowland", "#d6a552", 0.45),
    "high": hammered("Terrace highland", "#ecd09a", 0.4),
    "wall": GOLD,
}
_, land_height = terraces.build(dots, R, spin, C_GLOBE, TERRACE_MATS)

# Home: Brevard, NC, marked with the sparkmark.
home = obj("Home sparkmark", make_sparkmark(0.16), C_GLOBE, parent=spin)
n = lonlat(-82.73, 35.23)
home.location = n * (R + land_height(-82.73, 35.23) + 0.05)
home.rotation_mode = "QUATERNION"
home.rotation_quaternion = (-n).to_track_quat("Y", "Z")
keyframes(home, "scale", [(1, (1, 1, 1)), (1 + FPS // 2, (1.25, 1.25, 1.25)), (1 + FPS, (1, 1, 1))], interp="BEZIER")

# The halo: the lockup's globe outline as a flat deco ring facing the viewer,
# behind the globe and outside every route. (An earlier version had a tilted
# armillary cage around the globe; it crowded the fleet, so it's gone.)
for nm, vals in (
    ("Halo", {"Radius": 4.42, "Band Width": 0.05, "Thickness": 0.06, "Studs": 144, "Stud Size": 0.035,
              "Material": GOLD}),
    ("Halo inner", {"Radius": 4.26, "Band Width": 0.02, "Thickness": 0.018, "Studs": 0, "Material": GOLD_DEEP}),
    ("Halo outer", {"Radius": 4.58, "Band Width": 0.015, "Thickness": 0.012, "Studs": 0, "Material": CHAMPAGNE}),
):
    gn_object(nm, DECO_RING, vals, C_RINGS, loc=(0, 0.6, GLOBE_Z), rot=(math.radians(90), 0, 0))

# --------------------------------------------------------------- voyages
BEACON = emissive("Beacon", "#ffd88a", 6.0)


def facing_frame(lon_mid):
    """Frame at which a longitude faces the camera (-Y), given the spin."""
    return ((-90 - lon_mid) % 360) / 360 * LOOP + 1


def mid_lon(a, b):
    v = lonlat(*a) + lonlat(*b)
    return math.degrees(math.atan2(v.y, v.x))


# Vehicles are always under way: closed routes, constant speed, whole laps
# per loop (cruises.py). AW Voyage stays in the file for one-off trips.
import cruises  # noqa: E402

importlib.reload(cruises)
VOYAGE.use_fake_user = True
cruises.add_cruises(scene, spin, C_VOY, C_PARTS,
                    {"Liner": LINER, "Airliner": AIRLINER},
                    {"wake": (WAKE_CORE, WAKE_GLOW), "gold": (TRAIL_CORE, TRAIL_GLOW)}, ROUTE_DOT, R, LOOP)

# ----------------------------------------------------------------- title
# A World of Connections, after the kit's master lockup
# (Branding/Gala/WorldOfConnections/lockup.html), all in Josefin Sans and
# tracked like its CSS letter-spacing. The small lines (the "A", the sub-line
# and the byline) are set larger than in 2D so they read on a projector.
TITLE_Y = -R * 1.36 - 1.0
TITLE_CAM = Vector((0, -26.5, 2.4))     # the camera's resting place (stage, below)
with open(os.path.join(FONTS, "metrics.json")) as _fh:
    METRICS = json.load(_fh)            # cap height and advance widths, in em (make_fonts.py)


def text(name, body, font, size, extrude, bevel, mat, spacing=1.0):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.font = bpy.data.fonts.load(os.path.join(FONTS, font), check_existing=True)
    cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = size, extrude, bevel, 4
    cu.space_character = spacing
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.resolution_u = 24
    o = obj(name, cu, C_TITLE, rot=(math.radians(90), 0, 0), loc=(0, TITLE_Y, 0))
    cu.materials.append(mat)
    return o


def two_tone(me, face_mat, side_mat):
    """Faces toward the camera get `face_mat`, everything else `side_mat`."""
    me.materials.clear()
    me.materials.append(face_mat)
    me.materials.append(side_mat)
    for p in me.polygons:
        p.material_index = 0 if p.normal.z > 0.97 else 1       # local +Z faces the camera


_EM = {}


def em(font):
    """Blender's text size for a 1-unit em: Blender doesn't scale glyphs by the
    font's units per em, so measure a flat-topped capital once and compare."""
    if font not in _EM:
        o = text("em probe", "H", font, 1.0, 0.0, 0.0, GOLD)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(DG()))
        zs = [v.co.y for v in me.vertices]
        bpy.data.meshes.remove(me)
        bpy.data.objects.remove(o, do_unlink=True)
        _EM[font] = METRICS[font]["cap"] / (max(zs) - min(zs))
    return _EM[font]


def spaced(name, body, font, size, tracking, extrude, face_mat, side_mat, bevel=0.0):
    """A line of capitals tracked like CSS letter-spacing (`tracking` in em): one
    letter at a time, placed by the font's advance widths, joined into one mesh
    centred on x = 0 with its baseline at z = 0. `size` is the em, in units."""
    adv = METRICS[font]["advance"]
    x, letters = 0.0, []
    for ch in body:
        if ch != " ":
            letters.append((ch, x))
        x += (adv[ch] + tracking) * size
    width = x - tracking * size                     # no tracking after the last letter
    bm = bmesh.new()
    for ch, lx in letters:
        o = text(f"{name} {ch}", ch, font, size * em(font), extrude, bevel, face_mat)
        o.data.align_x, o.data.align_y = "LEFT", "BOTTOM_BASELINE"
        me = bpy.data.meshes.new_from_object(o.evaluated_get(DG()))
        me.transform(Matrix.Translation((lx - width / 2, 0, 0)))
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bpy.data.objects.remove(o, do_unlink=True)
    me = bm_mesh(name, bm, smooth=False)
    two_tone(me, face_mat, side_mat)
    return obj(name, me, C_TITLE, rot=(math.radians(90), 0, 0), loc=(0, TITLE_Y, 0)), width


def rounded(o, width, segments=4):
    """A clamped Bevel modifier instead of the text bevel, which spikes at sharp apexes."""
    o.data.shade_flat()
    bev = o.modifiers.new("Bevel", "BEVEL")
    bev.width, bev.segments, bev.profile = width, segments, 0.5
    bev.limit_method, bev.angle_limit = "ANGLE", math.radians(40)
    bev.use_clamp_overlap, bev.miter_outer, bev.material = True, "MITER_ARC", 1


def bounds(o):
    mw = Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
    pts = [mw @ Vector(c) for c in o.bound_box]
    return (Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)]))


def sit(o, top=None, bottom=None):
    lo, hi = bounds(o)
    o.location.z += (top - hi.z) if top is not None else (bottom - lo.z)


def bar(name, length, height, x, z, depth=0.03, y=TITLE_Y, mat=None):
    bm = bmesh.new()
    box(bm, (0, 0, 0), (length, depth, height))
    o = obj(name, bm_mesh(name, bm, smooth=False), C_TITLE, loc=(x, y, z))
    o.data.materials.append(mat or GOLD)
    return o


# WORLD, as in the kit's lockup: an ivory enamel face, a thin night-blue gap
# line (0.045em down-right), then a satin-brass edge (0.07em down-right). The
# gap and the edge are copies of WORLD set behind the face, each scaled and
# shifted on the camera's line of sight so that from the front they show only
# as those two offset bands; the night copy masks all but the outer sliver of
# the brass, which is what makes the brass read as a crisp edge.
WORLD_SIZE = 1.1                         # the em, in units; the caps are 0.77 tall
WORLD_FRONT, WORLD_NIGHT, WORLD_BACK = 0.05, 0.015, 0.1   # half-depths (Blender extrudes both ways)
GAP = 0.045 * WORLD_SIZE                 # the night gap line's offset on screen
EDGE = 0.07 * WORLD_SIZE                 # the brass edge's offset on screen
world_ivory, WORLD_W = spaced("WORLD", "WORLD", "josefin-bold.ttf", WORLD_SIZE, 0.26, WORLD_FRONT, IVORY_FACE, NIGHT_MATTE)  # night sides merge into the gap line
rounded(world_ivory, 0.012)
world_night, _ = spaced("WORLD gap", "WORLD", "josefin-bold.ttf", WORLD_SIZE, 0.26, WORLD_NIGHT, NIGHT_MATTE, NIGHT_MATTE)
world_gold, _ = spaced("WORLD gold", "WORLD", "josefin-bold.ttf", WORLD_SIZE, 0.26, WORLD_BACK, GOLD_FACE, GOLD_DEEP)
rounded(world_gold, 0.02)
WORLD_BOTTOM = -2.9
world_ivory.location.z = WORLD_BOTTOM
_mid = WORLD_BOTTOM + 0.35 * WORLD_SIZE


def behind(o, depth, offset):
    """Set `o` `depth` behind the ivory on the camera's line of sight, looking the
    same size, pushed `offset` down-right on screen. Returns where it starts in the
    build-in (offset 0: hidden exactly behind the ivory) for assemble.py's slide."""
    ratio = (TITLE_Y + depth - TITLE_CAM.y) / (TITLE_Y - TITLE_CAM.y)
    o.scale = (ratio,) * 3

    def at(off):
        return (off * ratio, TITLE_Y + depth,
                TITLE_CAM.z + (_mid - off - TITLE_CAM.z) * ratio - (_mid - WORLD_BOTTOM) * ratio)

    o.location = at(offset)
    return at(0.0)


WORLD_NIGHT_HIDDEN = behind(world_night, WORLD_FRONT + 0.005 + WORLD_NIGHT, GAP)
WORLD_GOLD_HIDDEN = behind(world_gold, WORLD_FRONT + 0.005 + 2 * WORLD_NIGHT + 0.01 + WORLD_BACK, EDGE)
w_lo, w_hi = bounds(world_ivory)

# "A": Josefin Light Italic, polished gold.
a_word, _ = spaced("A", "A", "josefin-light-italic.ttf", 0.58, 0.0, 0.045, GOLD, GOLD_DEEP)   # larger than 2D: it sits in front of the halo ring
sit(a_word, bottom=w_hi.z + 0.16)

# OF CONNECTIONS: Regular caps, widely tracked, thin gold, a bar each side.
CONN_SIZE = 0.25
conn, conn_w = spaced("OF CONNECTIONS", "OF CONNECTIONS", "josefin-regular.ttf", CONN_SIZE, 0.62, 0.02, GOLD, GOLD_DEEP)
rounded(conn, 0.006, 2)
conn.location.z = w_lo.z - 0.36 - METRICS["josefin-regular.ttf"]["cap"] * CONN_SIZE
c_lo, c_hi = bounds(conn)
_cz = conn.location.z + METRICS["josefin-regular.ttf"]["cap"] * CONN_SIZE / 2
_bar = 2.0 * CONN_SIZE
for s in (1, -1):
    bar("Connections bar", _bar, 0.014, s * (conn_w / 2 + 0.6 * CONN_SIZE + _bar / 2), _cz)

# The rule: a double hairline each side, a diamond outline, the faceted sparkmark.
rule_z = c_lo.z - 0.34
sm = obj("Sparkmark", make_sparkmark(0.2), C_TITLE, loc=(0, TITLE_Y - 0.05, rule_z))
keyframes(sm, "rotation_euler", [(1, 0.0), (LOOP + 1, TAU)], index=1)
HAIR, HAIR_GAP = 1.15, 0.045
for s in (1, -1):
    d = obj("Rule diamond", bm_mesh("Rule diamond", torus(0.06, 0.009, seg=4, sseg=4), smooth=False), C_TITLE,
            loc=(s * 0.415, TITLE_Y, rule_z), rot=(math.radians(90), 0, 0))
    d.data.materials.append(GOLD)
    for k in (1, -1):
        bar("Rule", HAIR, 0.011, s * (0.63 + HAIR / 2), rule_z + k * HAIR_GAP / 2, depth=0.02)

# THE SPARKPOINT GALA: Josefin SemiBold, champagne.
BY_SIZE = 0.2
byline, _ = spaced("Byline", "THE SPARKPOINT GALA", "josefin-semibold.ttf", BY_SIZE, 0.44, 0.015, CHAMPAGNE, CHAMPAGNE)
byline.location.z = rule_z - 0.27 - METRICS["josefin-semibold.ttf"]["cap"] * BY_SIZE

gn_object("Title sparkles", SPARKLES, {"Source": world_ivory, "Density": 3.0, "Size": 0.15, "Float": 0.22, "Seed": 2,
                                       "Star": STAR_OBJ, "Sharpness": 30.0}, C_TITLE)
gn_object("Connections sparkles", SPARKLES, {"Source": conn, "Density": 1.2, "Size": 0.09, "Float": 0.15, "Seed": 5,
                                             "Star": STAR_OBJ, "Sharpness": 30.0}, C_TITLE)
gn_object("Globe sparkles", SPARKLES, {"Source": globe, "Density": 0.12, "Size": 0.22, "Float": 1.4, "Seed": 9,
                                       "Star": STAR_OBJ, "Sharpness": 40.0}, C_TITLE)

# ----------------------------------------------------------------- stage
gn_object("Sunburst", SUNBURST, {"Material": RAY, "Inner": R * 1.55, "Outer": 13.0, "Rays": 56, "Short Ratio": 0.45, "Ray Width": 0.03, "Steps per Loop": 2},
          C_STAGE, loc=(0, 5.0, GLOBE_Z), rot=(math.radians(90), 0, 0))
gn_object("Starfield", STARFIELD, {"Material": STAR}, C_STAGE, loc=(0, 9.0, 0))

world = bpy.data.worlds.get("AW Night") or bpy.data.worlds.new("AW Night")
scene.world = world
world.use_nodes = True
wnt = world.node_tree
for n_ in list(wnt.nodes):
    wnt.nodes.remove(n_)
wb = NB(wnt)
wo = wb.node("ShaderNodeOutputWorld")
bg = wb.node("ShaderNodeBackground")
tc = wb.node("ShaderNodeTexCoord")
_, _, gz = wb.sep(tc.outputs["Generated"])
ramp = wb.node("ShaderNodeValToRGB")
wb.feed(ramp.inputs["Fac"], wb.math("ADD", wb.math("MULTIPLY", gz, 0.5), 0.5))
ramp.color_ramp.elements[0].color = srgb("#120c1c")
ramp.color_ramp.elements[1].color = srgb("#04070f")
ramp.color_ramp.elements.new(0.5).color = srgb("#0b1430")
wb.link(ramp.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.6
wb.link(bg.outputs[0], wo.inputs["Surface"])


def area(name, loc, target, energy, size, color, shape="SQUARE", size_y=None):
    L = bpy.data.lights.new(name, "AREA")
    L.energy, L.size, L.color = energy, size, srgb(color)[:3]
    L.shape = shape
    if size_y:
        L.shape, L.size_y = "RECTANGLE", size_y
    o = obj(name, L, C_STAGE, loc=loc)
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


area("Key", (-9, -14, 12), (0, 0, GLOBE_Z), 4200, 4, "#ffe6bf", shape="DISK")
area("Strip left", (-10, 1, 3), (0, 0, GLOBE_Z), 2200, 0.8, "#ffe6c4", size_y=14)
area("Strip right", (10, 1, 3), (0, 0, GLOBE_Z), 2400, 0.8, "#ffbf6e", size_y=14)
area("Top strip", (0, -1, 14), (0, 0, GLOBE_Z), 1600, 12, "#fff1d8", size_y=0.8)
area("Rim", (0, 9, 7), (0, 0, GLOBE_Z), 4200, 6, "#b48cff")
tk = area("Title key", (0, -30, 4), (0, TITLE_Y, -2.2), 9000, 14, "#ffe2b0", size_y=5)
tf = area("Title under", (0, -14, -9), (0, TITLE_Y, -2.2), 2400, 8, "#ffcf88")
# WORLD's flat faces mirror the space just below the lens; this fills it.
tm = area("Title mirror", (0, -27.5, -7.2), (0, TITLE_Y, -2.2), 1300, 16, "#ffdb9e", size_y=3.5)
# The camera looks straight at the globe's face, where polished metal only
# mirrors the night sky. A soft box just behind the lens lifts the fleet (and
# only the fleet); a broader, gentler one lifts the globe's face.
fleet = area("Fleet front", (0, -22, 7), (0, 0, GLOBE_Z), 11000, 10, "#ffe9c8", size_y=6)
face = area("Globe front", (0, -21, 10), (0, 0, GLOBE_Z), 4500, 12, "#ffe2b8", shape="DISK")
for L_, rc in ((fleet, C_VOY), (face, C_GLOBE)):
    try:
        L_.light_linking.receiver_collection = rc
    except AttributeError:
        pass
for L_ in (tk, tf, tm):
    try:
        L_.light_linking.receiver_collection = C_TITLE
    except AttributeError:
        pass

rig = empty("Camera rig", C_STAGE, loc=(0, 0, 0))
keyframes(rig, "rotation_euler", [(1, math.radians(-5)), (LOOP // 2 + 1, math.radians(5)), (LOOP + 1, math.radians(-5))],
          index=2, interp="BEZIER")
cam_data = bpy.data.cameras.new("Camera")
# 35 mm with a small upward lens shift: the halo and the title get even, ~10%
# margins (at 40 mm the halo's top touched the frame edge).
cam_data.lens = FRAME_LENS = 35
cam_data.shift_y = FRAME_SHIFT = 0.02
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 5.6
CAM = TITLE_CAM
cam = obj("Camera", cam_data, C_STAGE, parent=rig, loc=CAM)
cam.rotation_euler = (Vector((0, 0, -0.15)) - CAM).to_track_quat("-Z", "Y").to_euler()
cam_data.dof.focus_distance = (CAM - Vector((0, TITLE_Y, -1.5))).length
scene.camera = cam

# ------------------------------------------------------- render & finish
# EEVEE stays set up for quick previews; finals are Cycles with the realism
# pass (realism.py): a reflection-only studio, handled metal, rippled lacquer,
# motion blur, and a compositor with an AO boost and emitter-only glow.
try:
    scene.eevee.use_raytracing = True
    scene.eevee.taa_render_samples = 64
except AttributeError:
    pass
import realism  # noqa: E402

importlib.reload(realism)
realism.reflection_studio(C_STAGE, (0, 0, GLOBE_Z))
realism.handled_metal()
realism.lacquer(GLOBE_MAT)
realism.mark_title([o for o in C_TITLE.objects if o.name != "Globe sparkles"])
realism.cycles(scene)

# Build-in (frames -179..0) and build-out (601..780) around the loop (assemble.py).
import assemble  # noqa: E402

importlib.reload(assemble)
_ob = bpy.data.objects
_builder = assemble.add(
    scene, LOOP, FPS,
    objects={
        "camera": cam, "Halo": _ob["Halo"], "Halo inner": _ob["Halo inner"], "Halo outer": _ob["Halo outer"],
        "Sunburst": _ob["Sunburst"], "home": home,
        "lights": [_ob[n] for n in ("Key", "Strip left", "Strip right", "Top strip", "Rim", "Fleet front", "Globe front")],
        "title lights": [_ob[n] for n in ("Title key", "Title under", "Title mirror")],
        "terraces": [(_ob[f"Terrace: {n}"], beat, top) for n, beat, top in
                     (("Coastal shelf", "coast", 0.025), ("Lowland", "lowland", 0.065), ("Highland", "highland", 0.105))],
        "fleet": sorted(C_VOY.objects, key=lambda o: o.name),
        # rows, top to bottom; each row lifts together
        "title": [[a_word], [world_ivory, world_night, world_gold], [conn] + [o for o in C_TITLE.objects if o.name.startswith("Connections bar")],
                  [o for o in C_TITLE.objects if o.name.startswith(("Rule", "Sparkmark"))], [byline]],
        # the gold layer slides out from behind WORLD to its offset as the title lights
        "title gold": [(world_night, WORLD_NIGHT_HIDDEN), (world_gold, WORLD_GOLD_HIDDEN)],
        "sparkles": [(_ob["Title sparkles"], "title light"), (_ob["Connections sparkles"], "title light"),
                     (_ob["Globe sparkles"], "lights")],
        "title mark": sm,
    },
    materials={"star": STAR, "reflections": [m for m in bpy.data.materials if m.name.startswith("AW Reflection")],
               # the constants that set the sweeps' brightness (MULTIPLY(band, peak) -> Emission Strength)
               "sweep": [next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
                         .inputs["Emission Strength"].links[0].from_node.inputs[1] for m in (GOLD_FACE, IVORY_FACE)]},
    radius=R,
)

# Curtain clouds: a bank of relightable cloud cards the build-in parts and the
# build-out closes (clouds.py). Only in the builds: switched off through the loop.
# They need their light sets rendered first (clouds.py --plan, render_clouds.sh);
# until then the builds have no clouds.
import clouds  # noqa: E402

importlib.reload(clouds)
if clouds.complete():
    clouds.add(scene, _builder, coll("Clouds"))
else:
    print("AW CLOUDS skipped: the bank isn't rendered (see clouds.py)")
try:
    realism.finish(scene)
except Exception as e:  # the finish is optional; the raw render still works
    print("compositor skipped:", e)

# The wipe: its own scene in this file, sharing the airliner and the golds (wipe.py).
import wipe  # noqa: E402

importlib.reload(wipe)
wipe.build(AIRLINER, sm.data,
           cards=[("Wipe reflection top", (30, 10), (0, -20, 14), 3.0, "#fff4e6"),
                  ("Wipe reflection low", (30, 8), (0, -20, -12), 1.2, "#c89a5a"),
                  ("Wipe reflection left", (4, 20), (-18, -16, 0), 4.0, "#fff1dd"),
                  ("Wipe reflection behind camera", (40, 24), (0, -45, 2), 0.8, "#ffe9c8")],
           card_fn=realism._card, finish_fn=wipe.finish)
if bpy.context.window:
    bpy.context.window.scene = scene

scene.frame_set(1)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
if bpy.app.background:
    bpy.ops.wm.save_as_mainfile(filepath=OUT)
    if STILLS:
        realism.use_gpu()
        for f in (1, LOOP // 4 + 1, LOOP // 2 + 1, 3 * LOOP // 4 + 1):
            scene.frame_set(f)
            scene.render.filepath = OUT.replace(".blend", f"-f{f:03d}.png")
            bpy.ops.render.render(write_still=True)
print("AW BUILT", OUT)

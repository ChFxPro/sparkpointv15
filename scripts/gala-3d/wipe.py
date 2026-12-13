"""The World of Connections wipe: a transition for any edit or presentation.

A V formation of the gold airliners streaks across the frame, lower left to
upper right, each pulling a broad band of brushed gold behind it with a hot
light-trail edge at the front. The bands overlap, so at the midpoint the frame
is solid gold (cut between your shots there), and a sparkmark glints in the
centre; then the bands' tails sweep off the same way and the frame clears.

Its own scene, "World Wipe", in the same file (it shares the airliner and the
golds). 45 frames (1.5 s at 30 fps); fully covered on frames COVER (18-27),
with the cut at CUT (23). Rendered with a transparent background.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from awnodes import I, NB, O, srgb

FRAMES = 45
CUT = 23
COVER = (18, 27)                   # measured in Cycles: 100% opaque
ANGLE = math.radians(22)            # the bands' slant, up to the right
WIDTH, HEIGHT = 16.0, 9.0           # the frame, in scene units (orthographic camera)
BANDS = 7
OVERLAP = 0.14


def _frame_extents():
    d = Vector((math.cos(ANGLE), 0, math.sin(ANGLE)))
    n = Vector((-math.sin(ANGLE), 0, math.cos(ANGLE)))
    corners = [Vector((sx * WIDTH / 2, 0, sz * HEIGHT / 2)) for sx in (-1, 1) for sz in (-1, 1)]
    return d, n, max(abs(c.dot(d)) for c in corners), max(abs(c.dot(n)) for c in corners)


def _band_mesh(name, height):
    """A unit-long band (x 0..1), `height` tall, bowed gently toward the camera."""
    bm = bmesh.new()
    rows = 14
    grid = [[bm.verts.new((x, -0.04 * (1 - (2 * j / rows - 1) ** 2), (j / rows - 0.5) * height))
             for j in range(rows + 1)] for x in (0.0, 1.0)]
    for j in range(rows):
        bm.faces.new((grid[0][j], grid[1][j], grid[1][j + 1], grid[0][j + 1]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    return me


def _brushed(name, color, anchor):
    """Brushed gold whose grain runs along the bands and stays put as they stretch."""
    m = bpy.data.materials.new("AW " + name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Metallic"].default_value = 1.0
    b.inputs["Anisotropic"].default_value = 0.8
    b.inputs["Specular Tint"].default_value = srgb("#fff2d2")
    nb = NB(m.node_tree)
    tc = nb.node("ShaderNodeTexCoord")
    tc.object = anchor
    grain = nb.node("ShaderNodeTexNoise")
    grain.inputs["Detail"].default_value = 8.0
    nb.link(nb.vmath("MULTIPLY", O(tc, "Object"), (0.4, 1.0, 60.0)), grain.inputs["Vector"])
    nb.link(nb.math("ADD", 0.18, nb.math("MULTIPLY", O(grain, "Fac"), 0.18)), b.inputs["Roughness"])
    # a fine darker line along each band's edges reads as deco striping
    _, _, z = nb.sep(O(nb.node("ShaderNodeTexCoord"), "Generated"))
    edge = nb.math("MAXIMUM", nb.math("LESS_THAN", z, 0.035), nb.math("GREATER_THAN", z, 0.965))
    mix = nb.node("ShaderNodeMix", data_type="RGBA")
    nb.link(edge, I(mix, "Factor"))
    I(mix, "A").default_value = srgb(color)
    I(mix, "B").default_value = srgb("#6b4a1c")
    nb.link(O(mix, "Result"), b.inputs["Base Color"])
    return m


def _glow(name, color, strength, soft):
    """Additive light across a bar: hot in the middle (soft = how wide the falloff is)."""
    m = bpy.data.materials.new("AW " + name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    x, _, _ = nb.sep(O(nb.node("ShaderNodeTexCoord"), "Generated"))
    k = nb.math("POWER", nb.math("MAXIMUM", nb.math("SUBTRACT", 1.0, nb.math("ABSOLUTE", nb.math(
        "MULTIPLY", nb.math("SUBTRACT", x, 0.5), 2.0))), 0.0), soft)
    em = nb.node("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb(color)
    nb.feed(em.inputs["Strength"], nb.math("MULTIPLY", k, strength))
    add = nb.node("ShaderNodeAddShader")
    nb.link(em.outputs[0], add.inputs[0])
    nb.link(nb.node("ShaderNodeBsdfTransparent").outputs[0], add.inputs[1])
    nb.link(add.outputs[0], nb.node("ShaderNodeOutputMaterial").inputs["Surface"])
    m.surface_render_method = "BLENDED"
    return m


def _bar(name, width, height, mat, coll):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-width / 2, 0, -height / 2), (width / 2, 0, -height / 2), (width / 2, 0, height / 2),
                    (-width / 2, 0, height / 2)], [], [(0, 1, 2, 3)])
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def _ease(u):
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def build(airliner, sparkmark_mesh, cards, card_fn, finish_fn=None):
    """Make the "World Wipe" scene. `cards`: reflection panels to (re)make for this scene."""
    for name in ("World Wipe", "Atlas Wipe"):          # Atlas: the scene's name before the rename
        old = bpy.data.scenes.get(name)
        if old:
            bpy.data.scenes.remove(old)
    sc = bpy.data.scenes.new("World Wipe")
    coll = sc.collection
    sc.render.resolution_x, sc.render.resolution_y = 2560, 1440
    sc.render.fps = 30
    sc.frame_start, sc.frame_end = 1, FRAMES
    sc.render.film_transparent = True
    w = bpy.data.worlds.new("AW Wipe world")
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs["Strength"].default_value = 0.0
    sc.world = w

    cd = bpy.data.cameras.new("Wipe camera")
    cd.type = "ORTHO"
    cd.ortho_scale = WIDTH
    cam = bpy.data.objects.new("Wipe camera", cd)
    coll.objects.link(cam)
    cam.location = (0, -30, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam

    d, n, L, T = _frame_extents()
    anchor = bpy.data.objects.new("Wipe grain", None)          # band-aligned, fixed: the brushing's frame
    coll.objects.link(anchor)
    anchor.rotation_euler = (0, -ANGLE, 0)
    mats = [_brushed("Wipe gold", "#e2b45e", anchor), _brushed("Wipe deep gold", "#c08a36", anchor),
            _brushed("Wipe champagne", "#ecd6a2", anchor)]
    head_m = _glow("Wipe head", "#ffdc9e", 16.0, 3.0)
    halo_m = _glow("Wipe head glow", "#ffa83f", 1.6, 2.5)
    tail_m = _glow("Wipe tail", "#ffd590", 6.0, 3.0)

    span = 2 * T + 0.6
    h = span / BANDS
    mid = (BANDS - 1) / 2
    plane_up = Vector((0, -1, 0))
    rot = Matrix((d, plane_up.cross(d), plane_up)).transposed().to_euler()
    for k in range(BANDS):
        c = -T - 0.3 + h * (k + 0.5)                           # band centre, across the slant
        base = n * c
        lag = abs(k - mid) * 1.1                               # a V: the middle band leads
        band = bpy.data.objects.new(f"Wipe band {k + 1}", _band_mesh(f"Wipe band {k + 1}", h + OVERLAP))
        band.data.materials.append(mats[k % 3])
        coll.objects.link(band)
        band.rotation_euler = (0, -ANGLE, 0)
        band.location.y = 0.02 * k                             # upper bands sit over lower ones
        head = _bar(f"Wipe head {k + 1}", 0.22, h + OVERLAP, head_m, coll)
        glow = _bar(f"Wipe head glow {k + 1}", 0.9, h + OVERLAP, halo_m, coll)
        tail = _bar(f"Wipe tail {k + 1}", 0.16, h + OVERLAP, tail_m, coll)
        for o in (head, glow, tail):
            o.rotation_euler = (0, -ANGLE, 0)
        plane = bpy.data.objects.new(f"Wipe airliner {k + 1}", airliner.data)
        coll.objects.link(plane)
        plane.rotation_euler = rot
        plane.scale = (3.0,) * 3
        for f in range(1, FRAMES + 1):
            # heads cross between frames 1+lag and 20+lag; tails between 25+lag and 45
            sh = -L - 3.0 + (2 * L + 7.0) * _ease((f - 1 - lag) / 19.0)
            st = -L - 1.5 + (2 * L + 4.5) * _ease((f - 25 - lag * 0.6) / (20.0 - lag * 0.6))
            st = min(st, sh)
            p0 = base + d * st
            band.location = (p0.x, 0.02 * k, p0.z)
            band.scale = (max(sh - st, 0.001), 1, 1)
            ph = base + d * sh
            head.location = (ph.x, -0.3, ph.z)
            glow.location = (ph.x - d.x * 0.3, -0.25, ph.z - d.z * 0.3)
            pt = base + d * st
            tail.location = (pt.x, -0.3, pt.z)
            pp = base + d * (sh + 1.6)
            plane.location = (pp.x, -1.0, pp.z)
            for o, path in ((band, "location"), (band, "scale"), (head, "location"), (glow, "location"),
                            (tail, "location"), (plane, "location")):
                o.keyframe_insert(path, frame=f)
        for o in (band, head, glow, tail, plane):
            ad = o.animation_data
            for fc in _fcurves(ad):
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

    # the sparkmark glints in the centre at full cover
    spark = bpy.data.objects.new("Wipe sparkmark", sparkmark_mesh)
    coll.objects.link(spark)
    spark.location = (0, -1.5, 0)                       # the mesh faces the camera, as in the title
    for f, s, r in ((CUT - 5, 0.0, -40), (CUT, 6.0, 0), (CUT + 4, 0.0, 30)):
        spark.scale = (s,) * 3
        spark.rotation_euler[1] = math.radians(r)
        spark.keyframe_insert("scale", frame=f)
        spark.keyframe_insert("rotation_euler", index=1, frame=f)

    # light: a soft key from above the camera, a warm fill below, and reflection panels
    for name, loc, energy, size, color in (("Wipe key", (-4, -14, 9), 3000, 8, "#fff1dc"),
                                           ("Wipe fill", (5, -12, -7), 900, 10, "#ffcf8a")):
        L_ = bpy.data.lights.new(name, "AREA")
        L_.energy, L_.size, L_.color = energy, size, srgb(color)[:3]
        o = bpy.data.objects.new(name, L_)
        coll.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    for name, size, loc, strength, color in cards:
        card_fn(name, size, loc, (0, 0, 0), strength, color, coll)

    if finish_fn:
        finish_fn(sc)
    return sc


def _fcurves(ad):
    try:
        return list(ad.action.fcurves)
    except AttributeError:
        from bpy_extras import anim_utils
        return list(anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot).fcurves)


def finish(sc):
    """Cycles look plus glow from the light trails, keeping the transparent background:
    the glow also counts toward alpha, so it shows over whatever is underneath."""
    import realism
    realism.cycles(sc, samples=64)
    sc.render.film_transparent = True
    vl = sc.view_layers[0]
    vl.use_pass_emit = True
    tree = bpy.data.node_groups.new("AW Wipe Finish", "CompositorNodeTree")
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    nb = NB(tree)
    rl = nb.node("CompositorNodeRLayers")
    rl.scene = sc
    g = nb.node("CompositorNodeGlare")
    for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 0.6), ("Strength", 0.7), ("Size", 0.7)):
        s = I(g, k)
        try:
            s.default_value = v
        except TypeError:
            s.default_value = v.upper()
    nb.link(O(rl, "Emission"), I(g, "Image"))
    add = nb.node("ShaderNodeMix", data_type="RGBA", blend_type="ADD")
    I(add, "Factor").default_value = 1.0
    nb.link(O(rl, "Image"), I(add, "A"))
    nb.link(O(g, "Glare"), I(add, "B"))
    bw = nb.node("CompositorNodeRGBToBW")
    nb.link(O(g, "Glare"), bw.inputs[0])
    alpha = nb.math("MINIMUM", nb.math("MAXIMUM", O(rl, "Alpha"), bw.outputs[0]), 1.0)
    sa = nb.node("CompositorNodeSetAlpha")
    nb.link(O(add, "Result"), I(sa, "Image"))
    nb.link(alpha, I(sa, "Alpha"))
    nb.link(O(sa, "Image"), nb.node("NodeGroupOutput").inputs[0])
    sc.compositing_node_group = tree

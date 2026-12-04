"""Curtain clouds: a bank of real (volumetric) clouds the camera starts behind in
the build-in. As it pushes in, the bank parts to either side and thins away,
revealing the globe; in the build-out it rolls back in and closes.

The clouds only exist in the builds. They are parted, thinned to nothing and
switched off for rendering well before frame 0, and stay off through the whole
loop, so the loop carries no volumetric cost and still repeats exactly. The
build-out mirrors the build-in (assemble.Builder).

Each cloud is a billowing mass (an ellipsoid falloff broken up by two layers
of noise) baked once by Geometry Nodes into a voxel grid, so rendering only
reads the grid; a little forward scattering makes back-lit edges glow.
"""

import math
import random

import bpy

from awnodes import NB, O, fcurves_of, srgb

BEATS = {
    "clouds part": (0.2, 3.4),     # the two halves of the bank slide apart
    "clouds thin": (2.0, 3.4),     # and thin away as they go
}
CLEAR = 3.5                        # seconds into the build-in when they're switched off
DENSITY = 9.0                      # per unit length at a cloud's heart (dense cores, back-lit edges)


def _grid_group():
    """Geometry Nodes: bake one cloud's density into a voxel grid, once. Rendering
    then only reads the grid, instead of evaluating the noise at every step of
    every ray (the procedural version took over 10 minutes a frame)."""
    from awnodes import I, new_group, tidy
    ng, nb, gi, go = new_group("AW Cloud Grid", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Seed", "NodeSocketFloat", 0.0),
        ("Resolution X", "NodeSocketInt", 96, (8, 512)),
        ("Resolution Y", "NodeSocketInt", 80, (8, 512)),
        ("Resolution Z", "NodeSocketInt", 72, (8, 512)),
        ("Material", "NodeSocketMaterial", None),
    ])
    co = O(nb.node("GeometryNodeInputPosition"), "Position")      # -1..1 inside the cloud's box
    r = nb.vmath("LENGTH", co)
    mr = nb.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
    nb.link(r, mr.inputs["Value"])
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.3, 1.0   # (smoothstep needs min < max)
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1.0, 0.0
    shape = mr.outputs["Result"]                                   # 1 at the heart, 0 at the edge
    big = nb.node("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = 2.3
    big.inputs["Detail"].default_value = 8.0
    big.inputs["Roughness"].default_value = 0.6
    seed = gi.outputs["Seed"]
    nb.link(nb.vmath("ADD", co, nb.xyz(nb.math("MULTIPLY", seed, 37.0), nb.math("MULTIPLY", seed, 11.0), 0.0)),
            big.inputs["Vector"])
    fine = nb.node("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 7.0
    fine.inputs["Detail"].default_value = 6.0
    fine.inputs["Roughness"].default_value = 0.65
    nb.link(nb.vmath("ADD", co, nb.xyz(0.0, nb.math("MULTIPLY", seed, 23.0), 0.0)), fine.inputs["Vector"])
    billow = nb.math("SUBTRACT", nb.math("ADD", nb.math("MULTIPLY", shape, 1.25),
                                         nb.math("MULTIPLY", nb.math("SUBTRACT", big.outputs[0], 0.5), 2.4)), 0.5)
    # the fine noise erodes the edges into billows rather than just scaling them
    wisp = nb.math("ADD", 0.45, nb.math("MULTIPLY", fine.outputs[0], 1.1))
    d = nb.math("POWER", nb.math("MAXIMUM", nb.math("MULTIPLY", billow, wisp), 0.0), 1.3)
    cube = nb.node("GeometryNodeVolumeCube")
    nb.link(d, I(cube, "Density"))
    I(cube, "Min").default_value = (-1.0, -1.0, -1.0)
    I(cube, "Max").default_value = (1.0, 1.0, 1.0)
    for ax in "XYZ":
        nb.link(gi.outputs[f"Resolution {ax}"], I(cube, f"Resolution {ax}"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(cube, "Volume"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def _material():
    """Reads the baked grid ("density"); `Cloud density` scales it (the builds thin it away)."""
    m = bpy.data.materials.new("AW Cloud")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    amount = nb.node("ShaderNodeValue")
    amount.name = amount.label = "Cloud density"
    amount.outputs[0].default_value = DENSITY
    vol = nb.node("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = srgb("#fbf8f3")      # nearly white: the light gives the colour
    vol.inputs["Anisotropy"].default_value = 0.65                # strong forward scatter: bright back-lit edges
    nb.link(amount.outputs[0], vol.inputs["Density"])
    nb.link(vol.outputs[0], nb.node("ShaderNodeOutputMaterial").inputs["Volume"])
    return m, amount.outputs[0]


def _cloud(name, group, mat, seed, scale, coll):
    """An empty mesh carrying the grid modifier; the volume lives in the box -1..1, scaled."""
    from awnodes import set_inputs
    me = bpy.data.meshes.new(name)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    mod = o.modifiers.new("AW Cloud Grid", "NODES")
    mod.node_group = group
    res = [max(24, int(round(28 * s))) for s in scale]          # ~14 voxels per unit
    set_inputs(mod, {"Seed": seed, "Resolution X": res[0], "Resolution Y": res[1], "Resolution Z": res[2],
                     "Material": mat})
    o.scale = scale
    return o


def add(scene, builder, coll, seed=11):
    """Build the bank and key it into the builds. `builder` is assemble.Builder."""
    import assemble
    assemble.BEATS.update(BEATS)
    mat, amount = _material()
    group = _grid_group()
    rng = random.Random(seed)
    clouds = []
    # a staggered wall of clouds filling the camera's view where the build-in starts
    for row, z in enumerate((-2.2, 0.9, 4.0, 7.0)):
        for col in range(6):
            if rng.random() < 0.25:
                continue
            x = -7.5 + col * 3.0 + (1.5 if row % 2 else 0.0) + rng.uniform(-0.6, 0.6)
            if abs(x) > 9.2:
                continue
            s = rng.uniform(0.85, 1.3)
            o = _cloud(f"Cloud {len(clouds) + 1:02d}", group, mat, rng.uniform(0, 1), (3.1 * s, 2.4 * s, 2.1 * s), coll)
            o.rotation_euler = (0, rng.uniform(-0.25, 0.25), rng.uniform(-0.3, 0.3))
            closed = (x, rng.uniform(-24.0, -17.5), z + rng.uniform(-0.5, 0.5))
            side = -1 if x < 0 else 1
            parted = (closed[0] + side * rng.uniform(11.0, 14.0), closed[1], closed[2] + rng.uniform(-1.0, 1.5))
            o.location = parted
            for i in range(3):
                builder.anim(o, "location", parted[i], closed[i], "clouds part", index=i)
            clouds.append(o)
    builder.anim(amount, "default_value", 0.0, DENSITY, "clouds thin")
    # off for rendering from CLEAR in the build-in until the build-out brings them back
    off_in = builder.in0 + round(CLEAR * builder.fps)
    on_out = builder.out0 + round((builder.seconds - CLEAR) * builder.fps)
    for o in clouds:
        for f, hidden in ((builder.in0 - 1, False), (off_in, True), (on_out, False)):
            o.hide_render = o.hide_viewport = hidden
            o.keyframe_insert("hide_render", frame=f)
            o.keyframe_insert("hide_viewport", frame=f)
        o.hide_render = o.hide_viewport = True                 # the loop's state
        for fc in fcurves_of(o):
            if fc.data_path.startswith("hide"):
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"
    # Their own light (linked to the clouds only, so the rest of the build is unchanged):
    # a warm back light between the bank and the globe gives them a silver-gold lining,
    # a faint cool moon from the front left gives the near side shape. Both swell as the
    # bank starts to part and fade as it clears (the build-out mirrors it).
    for name, loc, target, energy, size, color in (
            ("Cloud backlight", (0.0, -11.0, 3.0), (0.0, -24.0, 2.0), 16000.0, 12.0, "#ffd29a"),
            ("Cloud moon", (-9.0, -36.0, 12.0), (0.0, -21.0, 2.0), 500.0, 10.0, "#9fb0ff")):
        L = bpy.data.lights.new(name, "AREA")
        L.size, L.color = size, srgb(color)[:3]
        lo = bpy.data.objects.new(name, L)
        coll.objects.link(lo)
        from mathutils import Vector
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        lo.light_linking.receiver_collection = coll
        for t, k in ((0.0, 0.3), (1.4, 1.0), (CLEAR - 0.1, 0.0)):
            for f in (builder.in0 + round(t * builder.fps), builder.out0 + round((builder.seconds - t) * builder.fps)):
                L.energy = energy * k
                L.keyframe_insert("energy", frame=f)
        L.energy = 0.0
    # A focus pull: sharp on the clouds while the camera is behind them, racking to the
    # title as they part (the loop's focus is untouched; keys sit inside the builds).
    cam = scene.camera
    dof = cam.data.dof
    base = dof.focus_distance
    for t, dist in ((0.0, 9.5), (0.9, 10.5), (2.9, base + 1.0)):
        for f in (builder.in0 + round(t * builder.fps), builder.out0 + round((builder.seconds - t) * builder.fps) - 1):
            dof.focus_distance = dist
            dof.keyframe_insert("focus_distance", frame=f)
    dof.focus_distance = base
    # The clouds render as their own view layer, laid over the finished image in the
    # compositor (realism.finish). In one layer with the rest, every step inside a cloud
    # sampled every light in the scene (the reflection panels, trails, windows...): 22
    # minutes a frame at 1440p. Alone, they see only their two lights. The bank is wholly
    # in front of the globe and title, so laying it over the top is exact. render.py
    # switches this layer off for the loop's frames, where there are no clouds.
    for o in (cam, cam.parent):
        if o and o.name not in coll.objects:
            coll.objects.link(o)                      # the clouds layer needs the camera (and its rig)
    main = scene.view_layers[0]
    layer = scene.view_layers.get("Clouds") or scene.view_layers.new("Clouds")
    layer.use_sky = False                             # transparent background, for laying over

    def walk(lc, fn):
        for ch in lc.children:
            fn(ch)
            walk(ch, fn)

    walk(main.layer_collection, lambda lc: setattr(lc, "exclude", lc.name == coll.name))
    walk(layer.layer_collection, lambda lc: setattr(lc, "exclude", lc.name != coll.name))
    # real clouds want a couple of volume bounces (bright, multiply-scattered edges)
    c = scene.cycles
    c.volume_bounces = max(c.volume_bounces, 2)
    c.volume_step_rate = 3.0          # soft clouds don't need fine steps (3x fewer samples per ray)
    c.volume_max_steps = 1024
    return clouds

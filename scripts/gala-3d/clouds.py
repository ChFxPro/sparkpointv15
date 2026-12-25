"""Curtain clouds: a bank of hero clouds the camera starts behind in the build-in.
As it pushes in, the bank parts to either side and thins away, revealing the
globe; in the build-out it rolls back in and closes.

Each cloud is a relightable card (cloud_cards.py): a hero cumulus rendered once,
from where the shot camera sees it, under 52 light directions and the sky
(cloud_heroes.py --basis). In the scene the card's light is keyed per frame from
the shot's own lights - the curtain's backlight and moon, and the stage lights
as they come up behind the bank - including shadowing by the globe. The old
live-volume bank is clouds_volumetric.py (22 minutes a frame).

Three steps, the first two once:

    # 1. the bank's layout and each cloud's viewpoint -> <bank>/plan.json
    Blender -b --factory-startup output/gala-3d/world-of-connections-loop.blend \\
        -P scripts/gala-3d/clouds.py -- --plan output/gala-3d/cloud-cards/bank
    # 2. every cloud's light set (resumable; hours at final quality)
    scripts/gala-3d/render_clouds.sh output/gala-3d/cloud-cards/bank
    # 3. the cards into the scene: loop.py does it when the bank is complete, or
    Blender -b --factory-startup output/gala-3d/world-of-connections-loop.blend \\
        -P scripts/gala-3d/clouds.py -- --add output/gala-3d/cloud-cards/bank

The clouds only exist in the builds. They are parted, thinned to nothing and
switched off for rendering well before frame 0 and stay off through the loop,
so the loop still repeats exactly. They render on their own view layer,
"Clouds", laid over the finished image in the compositor (realism.finish), so
every EXR master carries them as a separate layer.
"""

import json
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
from awnodes import fcurves_of, srgb  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
BANK = os.path.join(ROOT, "output/gala-3d/cloud-cards/bank")
BEATS = {
    "clouds part": (0.2, 3.4),     # the two halves of the bank slide apart
    "clouds thin": (2.0, 3.4),     # and thin away as they go
}
CLEAR = 3.5                        # seconds into the build-in when they're switched off
T_EYE = 0.5                        # each cloud is rendered from where the camera is at this moment
HERO_W = 11.0                      # a hero cloud's width in its own units (cloud_heroes.py)
HERO_SCALE = 0.62                  # hero units per old bank unit (the old clouds were ~6.2 x s wide)
# a half turn for clouds whose side reads badly from the camera: cloud 12, right in front of
# the lens, showed the end of its broad base as a flat wall that looked cut off in the shot
TURN = {12: math.pi}
MAX_LONG = 2048                    # a light set's long side, pixels (the nearest clouds want more)


def layout(seed=11):
    """The bank, as the volumetric version laid it out (same random draws, same places)."""
    rng = random.Random(seed)
    out = []
    for row, z in enumerate((-2.2, 0.9, 4.0, 7.0)):
        for col in range(6):
            if rng.random() < 0.25:
                continue
            x = -7.5 + col * 3.0 + (1.5 if row % 2 else 0.0) + rng.uniform(-0.6, 0.6)
            if abs(x) > 9.2:
                continue
            s = rng.uniform(0.85, 1.3)
            rng.uniform(0, 1)                                  # (the volumetric cloud's noise seed)
            rot = (0.0, rng.uniform(-0.25, 0.25), rng.uniform(-0.3, 0.3))
            rot = (rot[0], rot[1], rot[2] + TURN.get(len(out) + 1, 0.0))
            closed = (x, rng.uniform(-24.0, -17.5), z + rng.uniform(-0.5, 0.5))
            side = -1 if x < 0 else 1
            parted = (closed[0] + side * rng.uniform(11.0, 14.0), closed[1], closed[2] + rng.uniform(-1.0, 1.5))
            # the old clouds were centred on their origin; a hero's base is at its origin
            k = len(out) + 1
            hs = HERO_SCALE * s
            drop = Vector((0, 0, 2.0 * hs))
            out.append({"id": k, "scale": hs, "rot": rot,
                        "closed": list(Vector(closed) - drop), "parted": list(Vector(parted) - drop)})
    return out


def plan(scene, out_dir, fps=30, build=180):
    """Write <out_dir>/plan.json: the layout plus each cloud's camera viewpoint (in its
    own units) and how many pixels its render needs."""
    in0 = 1 - build
    scene.frame_set(in0 + round(T_EYE * fps))
    cam = scene.camera
    cpos = cam.matrix_world.translation.copy()
    lens, sensor = cam.data.lens, cam.data.sensor_width
    width_px = scene.render.resolution_x * scene.render.resolution_percentage / 100
    clouds = layout()
    for c in clouds:
        R = Euler(c["rot"]).to_matrix()
        loc = Vector(c["closed"])
        eye = R.inverted() @ (cpos - loc) / c["scale"]
        centre = loc + R @ Vector((0, 0, 2.0)) * c["scale"]
        dist = (centre - cpos).length
        px = HERO_W * c["scale"] / (dist * sensor / lens) * width_px
        c["eye"] = [round(v, 4) for v in eye]
        c["screen_px"] = round(px)
        c["long"] = int(min(MAX_LONG, max(480, round(px * 1.25 / 16) * 16)))
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "plan.json"), "w") as f:
        json.dump({"t_eye": T_EYE, "camera_at": list(cpos), "clouds": clouds}, f, indent=1)
    print("AW PLAN", len(clouds), "clouds", [c["long"] for c in clouds])
    return clouds


def complete(bank=BANK):
    """True when the plan exists and every cloud's light set has been rendered."""
    p = os.path.join(bank, "plan.json")
    if not os.path.exists(p):
        return False
    with open(p) as f:
        clouds = json.load(f)["clouds"]
    return all(os.path.exists(os.path.join(bank, f"hero-cloud-{c['id']:02d}", "basis.json")) for c in clouds)


def add(scene, builder, coll, bank=BANK):
    """Build the bank into the scene and key it into the builds (`builder` is
    assemble.Builder). Needs a complete bank (see complete())."""
    import assemble
    import cloud_cards
    assemble.BEATS.update(BEATS)
    with open(os.path.join(bank, "plan.json")) as f:
        clouds = json.load(f)["clouds"]
    cam = scene.camera
    cards = []
    for c in clouds:
        meta = cloud_cards.load(os.path.join(bank, f"hero-cloud-{c['id']:02d}"))
        card = cloud_cards.add_card(f"Cloud {c['id']:02d}", meta, c["parted"], c["scale"], coll, rotation=c["rot"])
        cloud_cards.billboard(card, cam)
        fr = card.parent
        for i in range(3):
            builder.anim(fr, "location", c["parted"][i], c["closed"][i], "clouds part", index=i)
        fade = card.active_material.node_tree.nodes["Fade"].outputs[0]
        builder.anim(fade, "default_value", 0.0, 1.0, "clouds thin")
        cards.append((card, meta))
    # off for rendering from CLEAR in the build-in until the build-out brings them back
    off_in = builder.in0 + round(CLEAR * builder.fps)
    on_out = builder.out0 + round((builder.seconds - CLEAR) * builder.fps)
    for card, _ in cards:
        for o in (card, card.parent):
            for f, hidden in ((builder.in0 - 1, False), (off_in, True), (on_out, False)):
                o.hide_render = o.hide_viewport = hidden
                o.keyframe_insert("hide_render", frame=f)
                o.keyframe_insert("hide_viewport", frame=f)
            o.hide_render = o.hide_viewport = True                 # the loop's state
            for fc in fcurves_of(o):
                if fc.data_path.startswith("hide"):
                    for kp in fc.keyframe_points:
                        kp.interpolation = "CONSTANT"
    # the curtain's own two lights (linked to the clouds, so the rest of the build is
    # unchanged): a warm back light between the bank and the globe for a silver-gold
    # lining, a faint cool moon from the front left for the near side. Both swell as
    # the bank starts to part and fade as it clears (the build-out mirrors it).
    for name, loc, target, energy, size, color in (
            ("Cloud backlight", (0.0, -11.0, 3.0), (0.0, -24.0, 2.0), 16000.0, 12.0, "#ffd29a"),
            ("Cloud moon", (-9.0, -36.0, 12.0), (0.0, -21.0, 2.0), 500.0, 10.0, "#9fb0ff")):
        L = bpy.data.lights.new(name, "AREA")
        L.size, L.color = size, srgb(color)[:3]
        lo = bpy.data.objects.new(name, L)
        coll.objects.link(lo)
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
    dof = cam.data.dof
    base = dof.focus_distance
    for t, dist in ((0.0, 9.5), (0.9, 10.5), (2.9, base + 1.0)):
        for f in (builder.in0 + round(t * builder.fps), builder.out0 + round((builder.seconds - t) * builder.fps) - 1):
            dof.focus_distance = dist
            dof.keyframe_insert("focus_distance", frame=f)
    dof.focus_distance = base
    # key every card's light from the shot's lights, every other frame of both builds.
    # Before the clouds move to their own layer: Blender doesn't update objects that
    # the active view layer excludes, so they'd all be read at the origin.
    frames = list(range(builder.in0 - 1, off_in + 2, 2)) + list(range(on_out - 1, builder.out0 + builder.n + 1, 2))
    lights = [o for o in scene.objects if o.type == "LIGHT"]
    cloud_cards.bake(scene, cards, frames, lights)
    scene.frame_set(1)
    # their own view layer, laid over the finished image (realism.finish): the bank is
    # wholly in front of the globe and title, so laying it over the top is exact, and the
    # EXR masters carry the clouds separately. render.py switches it off in the loop.
    for o in (cam, cam.parent):
        if o and o.name not in coll.objects:
            coll.objects.link(o)                      # the clouds layer needs the camera (and its rig)
    # The layer needs a real alpha to lie over the shot, but film transparency is per
    # scene, not per layer: without it the empty sky renders opaque black and covers
    # everything. A holdout wall far behind the bank, in this layer only, turns every
    # ray that gets through the clouds into transparency (partly, through thin cloud).
    matte = bpy.data.collections.get("Clouds matte") or bpy.data.collections.new("Clouds matte")
    if matte.name not in scene.collection.children:
        scene.collection.children.link(matte)
    hm = bpy.data.materials.new("AW Clouds holdout")
    hm.use_nodes = True
    hm.node_tree.nodes.clear()
    hm.node_tree.links.new(hm.node_tree.nodes.new("ShaderNodeHoldout").outputs[0],
                           hm.node_tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    wall = bpy.data.meshes.new("Clouds holdout")
    wall.from_pydata([(-300, 0, -200), (300, 0, -200), (300, 0, 200), (-300, 0, 200)], [], [(0, 1, 2, 3)])
    wall.materials.append(hm)
    wo = bpy.data.objects.new("Clouds holdout", wall)
    matte.objects.link(wo)
    wo.location = (0, 80.0, 0)
    wo.visible_shadow = wo.visible_diffuse = wo.visible_glossy = wo.visible_transmission = False
    wo.visible_volume_scatter = False
    main = scene.view_layers[0]
    layer = scene.view_layers.get("Clouds") or scene.view_layers.new("Clouds")
    layer.use_sky = False
    keep = (coll.name, matte.name)

    def walk(lc, fn):
        for ch in lc.children:
            fn(ch)
            walk(ch, fn)

    walk(main.layer_collection, lambda lc: setattr(lc, "exclude", lc.name in keep))
    walk(layer.layer_collection, lambda lc: setattr(lc, "exclude", lc.name not in keep))
    scene.cycles.transparent_max_bounces = max(scene.cycles.transparent_max_bounces, 32)   # cards overlap
    print("AW CLOUDS", len(cards), "cards,", len(frames), "frames lit")
    return cards


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sc = bpy.data.scenes.get("World Loop") or bpy.context.scene
    if "--plan" in argv:
        plan(sc, argv[argv.index("--plan") + 1])
    elif "--add" in argv:
        bank = argv[argv.index("--add") + 1]
        import assemble
        import realism
        assert complete(bank), f"the bank in {bank} isn't complete"
        assert not sc.view_layers.get("Clouds"), "this file already has clouds"
        import shutil
        shutil.copyfile(bpy.data.filepath, bpy.data.filepath.replace(".blend", ".before-clouds.blend"))
        coll = bpy.data.collections.new("Clouds")
        sc.collection.children.link(coll)
        add(sc, assemble.Builder(sc, sc.frame_end, sc.render.fps), coll, bank)
        realism.finish(sc)                            # rebuild the compositor with the clouds layer
        bpy.ops.wm.save_mainfile()
        print("AW SAVED", bpy.data.filepath)

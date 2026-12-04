"""A/B test for the cloud cards: one hero cloud placed in the real shot, rendered
either as its relightable card (cloud_cards.py) or as the real volume (the
reference), on the same frame, with the same lights.

    Blender -b output/gala-3d/world-of-connections-loop.blend -P scripts/gala-3d/cloud_card_test.py -- \\
        --mode card|ref --basis output/gala-3d/cloud-cards/basis-test/hero-cloud-01 \\
        --hero output/gala-3d/cloud-cards/basis-test/cloud-heroes-preview.blend \\
        --frame -120 --out output/gala-3d/cloud-cards/ab/card.png [--percent 37.5] [--samples 128]

Raw renders (no compositor finish, no motion blur, no depth of field) so the two
compare like for like.
"""

import argparse
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cloud_cards  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--mode", choices=("card", "ref"), required=True)
ap.add_argument("--basis", required=True)
ap.add_argument("--hero", required=True)
ap.add_argument("--cloud", type=int, default=1)
ap.add_argument("--frame", type=int, default=-120)
ap.add_argument("--out", required=True)
ap.add_argument("--percent", type=float, default=37.5)
ap.add_argument("--samples", type=int, default=128)
ap.add_argument("--loc", default="1.5,-21.0,0.7")
ap.add_argument("--scale", type=float, default=0.55)
ap.add_argument("--add", default=None, help="calibration light: TYPE,size,x,y,z,energy (aimed at the cloud)")
ap.add_argument("--density-comp", action="store_true", help="old test: density x 1/scale")
ap.add_argument("--only", default=None, help="calibration: keep only this light (sky off too); 'sky' keeps only the sky")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

sc = bpy.context.scene
LOC = Vector(float(v) for v in args.loc.split(","))
S = args.scale
coll = bpy.data.collections.new("Test clouds")
sc.collection.children.link(coll)

# the curtain's own two lights (clouds.py), linked to the clouds only, at their
# strength on this frame of the build-in
t = (args.frame - (1 - 180)) / sc.render.fps
keys = ((0.0, 0.3), (1.4, 1.0), (3.4, 0.0))
k = keys[-1][1]
for (t0, k0), (t1, k1) in zip(keys, keys[1:]):
    if t0 <= t <= t1:
        k = k0 + (k1 - k0) * (t - t0) / (t1 - t0)
for name, loc, target, energy, size, color in (
        ("Cloud backlight", (0.0, -11.0, 3.0), (0.0, -24.0, 2.0), 16000.0, 12.0, (1.0, 0.65, 0.33)),
        ("Cloud moon", (-9.0, -36.0, 12.0), (0.0, -21.0, 2.0), 500.0, 10.0, (0.35, 0.43, 1.0))):
    L = bpy.data.lights.new(name, "AREA")
    L.energy, L.size, L.color = energy * k, size, color
    lo = bpy.data.objects.new(name, L)
    sc.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    lo.light_linking.receiver_collection = coll
if args.add:                            # calibration: one extra light, aimed at the cloud
    kind, size, x, y, z, energy = args.add.split(",")
    L = bpy.data.lights.new("Calib", kind)
    L.energy = float(energy)
    if kind == "AREA":
        L.size = float(size)
    else:
        L.shadow_soft_size = float(size)
    lo = bpy.data.objects.new("Calib", L)
    sc.collection.objects.link(lo)
    lo.location = (float(x), float(y), float(z))
    aim = LOC + Vector((0, 0, 2.0 * S))
    lo.rotation_euler = (aim - lo.location).to_track_quat("-Z", "Y").to_euler()
    lo.light_linking.receiver_collection = coll
print(f"AW TEST frame {args.frame} t={t:.2f}s cloud lights x{k:.2f}")

sc.frame_set(args.frame)
if args.only:
    # static from here on: drop every light's animation, then switch all but one off
    for o in sc.objects:
        if o.type == "LIGHT":
            if o.data.animation_data:
                o.data.animation_data_clear()
            if o.name != args.only:
                o.data.energy = 0.0
    bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
    if bg.inputs["Strength"].is_linked:
        sc.world.node_tree.links.remove(bg.inputs["Strength"].links[0])
    if sc.world.node_tree.animation_data:
        sc.world.node_tree.animation_data_clear()
    if args.only != "sky":
        bg.inputs["Strength"].default_value = 0.0
    print("AW ONLY", args.only, "world", bg.inputs["Strength"].default_value)
if args.mode == "ref":
    with bpy.data.libraries.load(args.hero, link=False) as (src, dst):
        dst.objects = [f"Hero cloud {args.cloud}"]
    o = dst.objects[0]
    coll.objects.link(o)
    o.location, o.scale, o.hide_render = LOC, (S, S, S), False
    # Blender's volume density follows the object's scale (measured: a cloud scaled
    # down keeps its look), so no correction is needed; --density-comp is the old test
    mod = next(m for m in o.modifiers if m.type == "NODES")
    mat = next(v for v in mod.values() if isinstance(v, bpy.types.Material))
    mul = next(n for n in mat.node_tree.nodes if n.type == "MATH" and n.operation == "MULTIPLY"
               and not n.inputs[1].is_linked and n.inputs[1].default_value > 1.0)
    if args.density_comp:
        mul.inputs[1].default_value /= S
    c = sc.cycles
    c.volume_bounces = max(c.volume_bounces, 24)
    c.max_bounces = max(c.max_bounces, 32)
    c.volume_step_rate = 1.0
    c.volume_max_steps = 2048
    c.volume_biased = True        # as the hero renders (cloud_heroes.py)
    # no indirect clamp: it depends on how bright the lights are, so it darkens a
    # cloud under the shot's kilowatt lights but never the unit-lit basis layers
    c.sample_clamp_indirect = 0.0
else:
    meta = cloud_cards.load(args.basis)
    card = cloud_cards.add_card(f"Card {args.cloud}", meta, LOC, S, coll)
    sc.frame_set(args.frame)
    w = cloud_cards.weights(sc, card, meta)
    for layer, rgb in sorted(w.items()):
        if rgb.length > 1e-4:
            print(f"AW W {layer} {rgb.x:.4f} {rgb.y:.4f} {rgb.z:.4f}")
    cloud_cards.bake(sc, [(card, meta)], [args.frame])

r = sc.render
r.resolution_x = int(round(r.resolution_x * r.resolution_percentage / 100 * args.percent / 100))
r.resolution_y = int(round(r.resolution_y * r.resolution_percentage / 100 * args.percent / 100))
r.resolution_percentage = 100
r.use_motion_blur = False
r.use_compositing = False
sc.camera.data.dof.use_dof = False
sc.cycles.samples = args.samples
if args.out.endswith(".exr"):          # linear, for measuring
    try:
        r.image_settings.media_type = "IMAGE"
    except (AttributeError, TypeError):
        pass
    r.image_settings.file_format, r.image_settings.color_depth = "OPEN_EXR", "32"
else:
    r.image_settings.file_format = "PNG"
r.filepath = os.path.abspath(args.out)
sc.frame_set(args.frame)
import realism  # noqa: E402
realism.use_gpu()
prefs = bpy.context.preferences.addons["cycles"].preferences
if hasattr(prefs, "kernel_optimization_level"):
    prefs.kernel_optimization_level = "OFF"
bpy.ops.render.render(write_still=True)
print("AW TEST DONE", r.filepath)

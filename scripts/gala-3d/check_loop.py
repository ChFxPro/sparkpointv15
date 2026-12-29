"""Checks to run before any full render of the World Loop:

1. The loop repeats exactly: the whole evaluated scene at frame 1 against frame
   LOOP + 1 (every object's transform, all generated geometry, every vehicle
   instance, every light, and every animated value). Comparing frame 600 with
   601 is not enough: that only shows the motion is smooth, not that the loop
   comes back to where it started.
2. The aircraft stay clear of the title: every plane's position projected
   into the camera on every third frame of the loop, against the title's box.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup <file.blend> \
        -P scripts/gala-3d/check_loop.py [-- --clearance 100]

Exits non-zero if either check fails. Ignored on purpose: whole turns (2 pi)
of a rotation, the ATLAS-style light sweep resting off-screen at either end of
its cycle, and the wipe (a separate scene).
"""

import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view as w2c
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CLEARANCE = float(argv[argv.index("--clearance") + 1]) if "--clearance" in argv else 100.0
sc = bpy.data.scenes.get("World Loop") or bpy.data.scenes["Atlas Loop"]
LOOP = sc.frame_end
TAU = 2 * np.pi
VEHICLES = {o.name for o in bpy.data.collections["Voyages"].objects}


def fcurves(owner):
    ad = getattr(owner, "animation_data", None) if owner else None
    if not (ad and ad.action):
        return []
    try:
        return list(ad.action.fcurves)
    except AttributeError:
        from bpy_extras import anim_utils
        return list(anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot).fcurves)


def state(f):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    st = {}
    for o in sc.objects:
        e = o.evaluated_get(dg)
        st["object " + o.name] = np.array(e.matrix_world)
        if o.type == "MESH" and not o.hide_render:
            me = e.to_mesh()
            co = np.zeros(len(me.vertices) * 3)
            me.vertices.foreach_get("co", co)
            e.to_mesh_clear()
            # vehicles on one route trade places each loop, so compare a route's
            # vehicles together ("North Atlantic liner 1" + "... 2")
            key = "geometry " + (o.name.rsplit(" ", 1)[0] if o.name in VEHICLES else o.name)
            st.setdefault(key, []).append(co.reshape(-1, 3))
        if o.type == "LIGHT":
            st["light " + o.name] = np.array([o.data.energy])
    for k in [k for k in st if k.startswith("geometry ")]:
        v = np.concatenate(st[k]) if st[k] else np.zeros((0, 3))
        # order-free summary (vertex order inside a route's merged mesh isn't stable):
        # count, bounds, mean and spread per axis
        st[k] = (np.concatenate([[len(v)], v.min(0), v.max(0), v.mean(0), v.std(0)]) if len(v) else np.zeros(1))
    inst = {}
    for i in dg.object_instances:
        if i.is_instance and i.parent:
            key = f"instances {i.parent.original.name.rsplit(' ', 1)[0]} / {i.object.original.name}"
            inst.setdefault(key, []).append(np.array(i.matrix_world).ravel())
    for k, v in inst.items():
        st[k] = np.array(sorted(map(tuple, np.round(v, 5))))
    owners = list(bpy.data.materials) + list(bpy.data.node_groups) + list(bpy.data.objects) + \
        list(bpy.data.lights) + list(bpy.data.cameras) + list(bpy.data.worlds)
    for idb in owners:
        if idb.name.startswith(("Wipe", "AW Wipe")):
            continue
        for owner in (idb, getattr(idb, "node_tree", None)):
            for fc in fcurves(owner):
                v = fc.evaluate(f)
                if "rotation" in fc.data_path:
                    v = v % TAU                   # a whole turn is the same orientation
                if '"Sweep"' in fc.data_path:
                    continue                      # rests off-screen at both ends of its cycle
                st[f"animated {idb.name}: {fc.data_path}[{fc.array_index}]"] = np.array([v])
    return st


a, b = state(1), state(LOOP + 1)
bad = []
for k in sorted(set(a) | set(b)):
    x, y = a.get(k), b.get(k)
    if x is None or y is None or x.shape != y.shape:
        bad.append((k, "missing")); continue
    d = float(np.abs(x - y).max()) if x.size else 0.0
    if "animated" in k and "rotation" in k:
        d = min(d, abs(d - TAU))
    if d > 1e-4:
        bad.append((k, round(d, 5)))
print(f"CHECK loop repeats: {len(a)} items compared at frames 1 and {LOOP + 1}, {len(bad)} differ")
for k, d in bad[:40]:
    print("CHECK   differs:", k, d)

# ---- clearance
cam = sc.camera
W, H = sc.render.resolution_x, sc.render.resolution_y


def px(p):
    v = w2c(sc, cam, p)
    return Vector((v.x * W, (1 - v.y) * H))


title = [o for o in bpy.data.collections["Title"].objects if o.type == "MESH" and "sparkles" not in o.name.lower()]
closest = {}
for f in range(1, LOOP + 1, 3):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    boxes = []                                   # each title piece's own screen box
    for o in title:
        pts = [px(o.matrix_world @ Vector(c)) for c in o.bound_box]
        boxes.append((min(p.x for p in pts), max(p.x for p in pts), min(p.y for p in pts), max(p.y for p in pts)))
    for i in dg.object_instances:
        if not (i.is_instance and i.object.original.name == "Airliner"):
            continue
        p = px(i.matrix_world.translation)
        gap = 1e9
        for x0, x1, y0, y1 in boxes:
            dx = max(x0 - p.x, 0, p.x - x1)
            dy = max(y0 - p.y, 0, p.y - y1)
            gap = min(gap, (dx ** 2 + dy ** 2) ** 0.5 if (dx or dy) else -1.0)
        route = i.parent.original.name.rsplit(" ", 1)[0]
        if gap < closest.get(route, (1e9,))[0]:
            closest[route] = (gap, f)
worst = min(g for g, _ in closest.values())
for route, (g, f) in sorted(closest.items()):
    print(f"CHECK clearance {route:26s} {g:6.0f} px (frame {f})")
print(f"CHECK aircraft clear the title by at least {worst:.0f} px (need {CLEARANCE:.0f})")
ok = not bad and worst >= CLEARANCE
print("CHECK", "PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)

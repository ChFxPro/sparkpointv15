"""Relightable cloud cards: a hero cloud (cloud_heroes.py --basis) placed in the shot
and lit by the shot's own lights.

A hero cloud is rendered once under a set of unit sun lights from known directions
and a uniform sky, each saved as its own layer. Light adds up, so the cloud under
any rig is a weighted sum of those layers. A card is a flat object standing in the
3D scene (so the shot camera's focus, motion blur and lens finish apply to it)
whose material adds up the layers; `bake` keys the weights for every frame from
the lights actually in the scene - where each one is relative to the cloud, how
bright it is on that frame (the build-in ramps them up), its colour, and whether
its light linking lets it reach the cloud.

Through-light (a light behind the cloud: the silver lining, the glow round the
Rim) is in the layers lit from behind. What is behind the card shows through it by
the cloud's own transparency: the card adds its light and transmits (1 - alpha).

Scale: a cloud rendered at size 1 and placed at scale s looks the same as the
real cloud at scale s with its density raised by 1/s (light transport is scale
invariant), so one render serves every size.
"""

import json
import math
import os

import bpy
from mathutils import Vector

CENTROID_Z = 2.0          # the cloud's middle, in cloud units (its base sits at z = 0)
# points through the cloud's body (cloud units) used to test how much of each light
# reaches it past the rest of the scene (the globe sits right behind the bank)
PROBES = [(x, y, z) for x in (-3.5, 0.0, 3.5) for y in (-1.5, 1.5) for z in (0.6, 2.2, 3.8)]


def load(folder):
    with open(os.path.join(folder, "basis.json")) as f:
        meta = json.load(f)
    meta["folder"] = folder
    meta["dirs"] = [Vector(d) for d in meta["dirs"]]
    return meta


def _image(path):
    im = bpy.data.images.load(path, check_existing=True)
    for cs in ("Linear Rec.709", "Linear", "Linear CIE-XYZ D65"):
        try:
            im.colorspace_settings.name = cs
            break
        except TypeError:
            continue
    return im


def _material(name, meta):
    """Emission = sum(layer * weight), plus transparency (1 - alpha)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    uv = N("ShaderNodeTexCoord").outputs["UV"]

    def tex(file):
        t = N("ShaderNodeTexImage")
        t.image = _image(os.path.join(meta["folder"], file))
        t.interpolation, t.extension = "Cubic", "CLIP"
        L(uv, t.inputs["Vector"])
        return t

    total = None
    for layer in meta["layers"]:
        w = N("ShaderNodeRGB")
        w.name = w.label = f"W {layer}"
        w.outputs[0].default_value = (0.0, 0.0, 0.0, 1.0)
        mul = N("ShaderNodeVectorMath")
        mul.operation = "MULTIPLY"
        L(tex(f"{layer}.exr").outputs["Color"], mul.inputs[0])
        L(w.outputs[0], mul.inputs[1])
        if total is None:
            total = mul.outputs[0]
        else:
            add = N("ShaderNodeVectorMath")
            add.operation = "ADD"
            L(total, add.inputs[0])
            L(mul.outputs[0], add.inputs[1])
            total = add.outputs[0]
    # "Fade" thins the cloud away (1 = all there, 0 = gone): light and cover together
    fade = N("ShaderNodeValue")
    fade.name = fade.label = "Fade"
    fade.outputs[0].default_value = 1.0
    em = N("ShaderNodeEmission")
    L(total, em.inputs["Color"])
    L(fade.outputs[0], em.inputs["Strength"])
    cover = N("ShaderNodeMath")
    cover.operation = "MULTIPLY"
    L(tex("alpha.exr").outputs["Color"], cover.inputs[0])
    L(fade.outputs[0], cover.inputs[1])
    inv = N("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    L(cover.outputs[0], inv.inputs[1])
    tr = N("ShaderNodeBsdfTransparent")
    L(inv.outputs[0], tr.inputs["Color"])
    add = N("ShaderNodeAddShader")
    L(em.outputs[0], add.inputs[0])
    L(tr.outputs[0], add.inputs[1])
    L(add.outputs[0], N("ShaderNodeOutputMaterial").inputs["Surface"])
    m.cycles.emission_sampling = "NONE"      # an image of light, not a lamp: don't sample it
    return m


def add_card(name, meta, location, scale, coll, rotation=(0.0, 0.0, 0.0)):
    """A hero cloud in the scene: an empty `name` (the cloud's own frame: location,
    rotation, scale x its rendered size; animate this one) carrying the card,
    `name card`, which turns to face the camera as the cloud moves so the picture
    is never seen edge-on. Returns the card; its parent is the frame."""
    fr = bpy.data.objects.new(name, None)
    fr.empty_display_type, fr.empty_display_size = "PLAIN_AXES", 2.0
    coll.objects.link(fr)
    fr.location, fr.rotation_euler, fr.scale = location, rotation, (scale, scale, scale)
    if "plane" in meta:      # rendered in perspective from the shot camera: square to it
        c = [Vector(v) for v in meta["plane"]]
    else:                    # orthographic, along +Y
        w = meta["ortho_width"]
        h = w * meta["size"][1] / meta["size"][0]
        cz = meta["centre_z"]
        c = [Vector(v) for v in ((-w / 2, 0, cz - h / 2), (w / 2, 0, cz - h / 2), (w / 2, 0, cz + h / 2),
                                 (-w / 2, 0, cz + h / 2))]
    right, up = (c[1] - c[0]), (c[3] - c[0])
    hw, hh = right.length / 2, up.length / 2
    right.normalize()
    up.normalize()
    fwd = up.cross(right)                     # away from the camera
    centre = (c[0] + c[2]) / 2
    me = bpy.data.meshes.new(f"{name} card")
    me.from_pydata([(-hw, 0, -hh), (hw, 0, -hh), (hw, 0, hh), (-hw, 0, hh)], [], [(0, 1, 2, 3)])
    uvl = me.uv_layers.new(name="UVMap")
    for li, uvv in zip(me.polygons[0].loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))):
        uvl.data[li].uv = uvv
    o = bpy.data.objects.new(f"{name} card", me)
    coll.objects.link(o)
    o.parent = fr
    from mathutils import Matrix
    rot = Matrix((right, fwd, up)).transposed()   # columns: local X, Y, Z
    o.matrix_parent_inverse.identity()
    o.matrix_basis = Matrix.Translation(centre) @ rot.to_4x4()
    o.data.materials.append(_material(f"{name} card", meta))
    # the card is only an image of light: nothing should see it but the camera
    # (and glass, through which the camera sees it)
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_volume_scatter = False
    o["cloud_card"] = meta["folder"]
    fr["cloud_card"] = meta["folder"]
    return o


def billboard(card, camera):
    """Keep the card square to the camera (its -Y faces the lens)."""
    con = card.constraints.new("DAMPED_TRACK")
    con.target, con.track_axis = camera, "TRACK_NEGATIVE_Y"
    return con


def _frame(card):
    return card.parent or card


def _reaches(light, card):
    rc = light.light_linking.receiver_collection
    return rc is None or card.name in rc.all_objects


def _samples(lo, p, n=5):
    """[(rgb irradiance, direction)] at p. A large area light close to the cloud
    reaches it from a wide spread of directions (the curtain's backlight spans about
    60 degrees), which matters for forward scattering: sample its surface as an n x n
    grid. Everything else is one sample."""
    L = lo.data
    if L.type != "AREA" or max(L.size, getattr(L, "size_y", 0) or 0) < 0.15 * (lo.matrix_world.translation - p).length:
        return [_irradiance(lo, p)]
    sx = L.size
    sy = L.size_y if L.shape in ("RECTANGLE", "ELLIPSE") else L.size
    disk = L.shape in ("DISK", "ELLIPSE")
    pts = [((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) for i in range(n) for j in range(n)]
    if disk:
        pts = [q for q in pts if q[0] ** 2 + q[1] ** 2 <= 0.25]
    mw = lo.matrix_world
    out = []
    for u, v in pts:
        q = mw @ Vector((u * sx, v * sy, 0.0))
        e, d = _irradiance(lo, p, at=q)
        out.append((e / len(pts), d))
    return out


def _irradiance(lo, p, at=None):
    """(rgb irradiance at p, unit direction from p to the light), world space; `at`
    is a point on the light to treat as the whole light."""
    L = lo.data
    col = Vector(L.color) * L.energy
    m3 = lo.matrix_world.to_3x3()
    if L.type == "SUN":
        return col, (m3 @ Vector((0, 0, 1))).normalized()
    v = (at if at is not None else lo.matrix_world.translation) - p
    r2 = max(v.length_squared, 1e-4)
    d = v.normalized()
    if L.type == "AREA":                  # a Lambertian emitter: P cos / (pi r^2)
        cos_e = max(0.0, (m3 @ Vector((0, 0, -1))).normalized().dot(-d))
        return col * (cos_e / (math.pi * r2)), d
    if L.type == "SPOT":
        ang = (m3 @ Vector((0, 0, -1))).normalized().angle(-d)
        if ang > L.spot_size / 2:
            return Vector((0, 0, 0)), d
    return col / (4 * math.pi * r2), d     # point (and inside a spot's cone)


_HULLS = {}


def _hull(dirs):
    """Triangles of the basis directions' convex hull (indices), cached: every
    direction on the sphere falls in exactly one."""
    key = tuple(tuple(round(c, 6) for c in d) for d in dirs)
    if key not in _HULLS:
        n = len(dirs)
        tris = []
        for i in range(n):
            for j in range(i + 1, n):
                for k in range(j + 1, n):
                    nrm = (dirs[j] - dirs[i]).cross(dirs[k] - dirs[i])
                    if nrm.length < 1e-9:
                        continue
                    side = [nrm.dot(dirs[m] - dirs[i]) for m in range(n) if m not in (i, j, k)]
                    if all(v <= 1e-7 for v in side) or all(v >= -1e-7 for v in side):
                        tris.append((i, j, k))
        _HULLS[key] = tris
    return _HULLS[key]


def _spread(dirs, d):
    """Weights over the basis directions for a light from direction d: barycentric in
    the hull triangle the direction passes through, so only the three surrounding
    layers mix. (Through-light changes steeply with angle; mixing in a farther,
    much brighter layer overstated it by ~30% in the A/B tests.)"""
    best = None
    for i, j, k in _hull(dirs):
        a, b, c = dirs[i], dirs[j], dirs[k]
        m = (a, b, c)
        # solve d = wa a + wb b + wc c (a ray through the triangle's plane)
        det = a.dot(b.cross(c))
        if abs(det) < 1e-12:
            continue
        wa, wb, wc = d.dot(b.cross(c)) / det, a.dot(d.cross(c)) / det, a.dot(b.cross(d)) / det
        if min(wa, wb, wc) >= -1e-6:
            t = wa + wb + wc
            best = {i: wa / t, j: wb / t, k: wc / t}
            break
    if best is None:                      # numerically on an edge: nearest direction
        i = max(range(len(dirs)), key=lambda q: dirs[q].dot(d))
        best = {i: 1.0}
    return {q: w for q, w in best.items() if w > 1e-6}


def world_ambient(scene):
    """The world's average radiance (rgb): its Background colour x strength, or the
    mean of a colour ramp feeding it."""
    w = scene.world
    if not (w and w.use_nodes):
        return Vector((0, 0, 0))
    bg = next((n for n in w.node_tree.nodes if n.type == "BACKGROUND"), None)
    if not bg:
        return Vector((0, 0, 0))
    s = bg.inputs["Strength"].default_value
    link = bg.inputs["Color"].links
    if link and link[0].from_node.type == "VALTORGB":
        els = link[0].from_node.color_ramp.elements
        c = sum((Vector(e.color[:3]) for e in els), Vector((0, 0, 0))) / len(els)
    else:
        c = Vector(bg.inputs["Color"].default_value[:3])
    return c * s


def _visible(scene, dg, a, b, skip):
    """True when nothing that casts shadows lies between a and b (skipping `skip`)."""
    d = b - a
    dist = d.length
    d.normalize()
    o = a.copy()
    for _ in range(16):
        hit, loc, _n, _i, ob, _m = scene.ray_cast(dg, o, d, distance=dist - (o - a).length - 1e-3)
        if not hit:
            return True
        if ob.name not in skip and ob.visible_shadow:
            return False
        o = loc + d * 1e-3
    return True


def visibility(scene, card, lo, at=None, dg=None):
    """Fraction of the cloud's probe points that see the light (or `at`, a point on it)."""
    dg = dg or bpy.context.evaluated_depsgraph_get()
    L = lo.data
    skip = {o.name for o in scene.objects if "cloud_card" in o or o.users_collection == card.users_collection}
    fr = _frame(card)
    n = 0
    for q in PROBES:
        p = fr.matrix_world @ Vector(q)
        if L.type == "SUN":
            tgt = p + (lo.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized() * 1e4
        else:
            tgt = at if at is not None else lo.matrix_world.translation
        n += _visible(scene, dg, p, tgt, skip)
    return n / len(PROBES)


def weights(scene, card, meta, lights=None, shadows=True):
    """{layer: rgb} for this card on the current frame. With `shadows`, each light is
    scaled by how much of the cloud it reaches past the scene's geometry."""
    dirs = meta["dirs"]
    fr = _frame(card)
    to_local = fr.matrix_world.to_3x3().inverted()
    p = fr.matrix_world @ Vector((0, 0, CENTROID_Z))
    dg = bpy.context.evaluated_depsgraph_get() if shadows else None
    acc = [Vector((0, 0, 0)) for _ in dirs]
    for lo in lights if lights is not None else [o for o in scene.objects if o.type == "LIGHT"]:
        if lo.hide_render or not _reaches(lo, card):
            continue
        vis = visibility(scene, card, lo, dg=dg) if shadows else 1.0
        if vis <= 0.0:
            continue
        for e, d in _samples(lo, p):
            e = e * vis
            if e.length < 1e-7:
                continue
            for i, w in _spread(dirs, (to_local @ d).normalized()).items():
                acc[i] += e * w
    out = {f"B{i:02d}": acc[i] for i in range(len(dirs))}
    out["Sky"] = world_ambient(scene)
    return {k: v for k, v in out.items() if k in meta["layers"]}


def bake(scene, cards, frames, lights=None):
    """Key every card's layer weights on each frame (linear between keys)."""
    for f in frames:
        scene.frame_set(f)
        for card, meta in cards:
            nodes = card.active_material.node_tree.nodes
            for layer, rgb in weights(scene, card, meta, lights).items():
                n = nodes[f"W {layer}"]
                n.outputs[0].default_value = (rgb.x, rgb.y, rgb.z, 1.0)
                n.outputs[0].keyframe_insert("default_value", frame=f)
    for card, _ in cards:
        ad = card.active_material.node_tree.animation_data
        if ad and ad.action:
            for fc in getattr(ad.action, "fcurves", []):
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

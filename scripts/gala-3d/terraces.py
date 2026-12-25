"""Terraced continents: stepped gold plates (coastal shelf, lowland, highland),
built once from the dot map.

The dots are turned into two smooth fields on an equirectangular grid: `land`
(0.5 on the coast, with rounded coastlines) and `inland` (how far from the
coast, 0 to 1). Each terrace keeps the faces of a fine icosphere that lie above
a threshold, snaps its edge vertices onto the threshold contour so coastlines
come out smooth instead of stepped, then extrudes the region outward into a
plate with walls. The plates are ordinary meshes, parented to the globe spin.
"""

import math

import bmesh
import bpy
import numpy as np

PX = 0.25                       # degrees per field pixel
W, H = int(360 / PX), int(180 / PX)

# name, field, threshold, top above R, top material key
LEVELS = [
    ("Coastal shelf", "land", 0.5, 0.025, "low"),
    ("Lowland", "inland", 0.14, 0.065, "mid"),
    ("Highland", "inland", 0.36, 0.105, "high"),
]
BASE = -0.01                    # plates start just inside the globe


def _blur(a, sigma):
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = sum(np.roll(a, i, axis=1) * w for i, w in zip(range(-r, r + 1), k))
    pad = np.pad(out, ((r, r), (0, 0)))
    return sum(pad[r + i:r + i + a.shape[0]] * w for i, w in zip(range(-r, r + 1), k))


def land_fields(dots):
    """(land, inland) arrays, H x W, row 0 at 90 S."""
    mask = np.zeros((H, W), np.float32)
    yy, xx = np.mgrid[-5:6, -5:6]
    disc = (xx ** 2 + yy ** 2) <= (1.15 / PX) ** 2
    dy, dx = yy[disc], xx[disc]
    for lo, la in dots:
        cx, cy = int((lo + 180) / PX), int((la + 90) / PX)
        y = cy + dy
        ok = (y >= 0) & (y < H)
        mask[y[ok], (cx + dx[ok]) % W] = 1.0
    land = _blur(mask, 2.5)
    cur = (land > 0.5).astype(np.float32)
    dist = np.zeros_like(cur)
    for _ in range(48):
        dist += cur
        nb = cur.copy()
        for sy, sx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = np.minimum(nb, np.roll(np.roll(cur, sy, 0), sx, 1))
        cur = nb
    return {"land": land, "inland": _blur(dist, 5.0) / 48.0}


def _sample(arr, lon, lat):
    """Bilinear sample at arrays of lon/lat (degrees)."""
    x = (lon + 180) / PX - 0.5
    y = np.clip((lat + 90) / PX - 0.5, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    x0 %= W
    x1 = (x0 + 1) % W
    y1 = np.minimum(y0 + 1, H - 1)
    return ((arr[y0, x0] * (1 - fx) + arr[y0, x1] * fx) * (1 - fy)
            + (arr[y1, x0] * (1 - fx) + arr[y1, x1] * fx) * fy)


def _lonlat_of(v):
    return np.degrees(np.arctan2(v[:, 1], v[:, 0])), np.degrees(np.arcsin(np.clip(v[:, 2], -1, 1)))


def _sphere(subdiv):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    v = np.array([x.co[:] for x in bm.verts])
    f = np.array([[x.index for x in face.verts] for face in bm.faces])
    bm.free()
    return v, f


def _plate(name, verts, faces, fv, thr, r_base, r_top, mats):
    keep = fv[faces].mean(1) >= thr
    kf = faces[keep]
    if not len(kf):
        return None
    # edges of the whole sphere that cross the threshold, and where they cross
    e = np.unique(np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), 1), axis=0)
    fa, fb = fv[e[:, 0]], fv[e[:, 1]]
    cross = (fa - thr) * (fb - thr) < 0
    e, fa, fb = e[cross], fa[cross], fb[cross]
    t = (thr - fa) / (fb - fa)
    p = verts[e[:, 0]] + (verts[e[:, 1]] - verts[e[:, 0]]) * t[:, None]
    # each vertex's nearest crossing along its own edges
    cv = np.concatenate([e[:, 0], e[:, 1]])
    cd = np.concatenate([t, 1 - t])
    cp = np.concatenate([p, p])
    order = np.lexsort((cd, cv))
    first = np.unique(cv[order], return_index=True)
    snap = dict(zip(first[0], cp[order][first[1]]))
    # boundary vertices of the kept region move onto the contour
    ke = np.sort(np.concatenate([kf[:, [0, 1]], kf[:, [1, 2]], kf[:, [2, 0]]]), 1)
    ue, cnt = np.unique(ke, axis=0, return_counts=True)
    boundary = np.unique(ue[cnt == 1])
    pos = verts.copy()
    for i in boundary:
        if i in snap:
            pos[i] = snap[i]
    pos /= np.linalg.norm(pos, axis=1)[:, None]

    bm = bmesh.new()
    used = np.unique(kf)
    remap = {}
    for i in used:
        remap[i] = bm.verts.new(pos[i] * r_base)
    for a, b, c in kf:
        try:
            bm.faces.new((remap[a], remap[b], remap[c]))
        except ValueError:
            pass
    ret = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    top = {x for x in ret["geom"] if isinstance(x, bmesh.types.BMVert)}
    for x in top:
        x.co = x.co.normalized() * r_top
    for face in bm.faces:
        is_top = all(x in top for x in face.verts)
        face.material_index = 0 if is_top else 1
        face.smooth = is_top
    # a fine polished chamfer on each plate's top edge catches the light
    rim = [ed for ed in bm.edges if len(ed.link_faces) == 2
           and {f.material_index for f in ed.link_faces} == {0, 1}]
    try:
        bmesh.ops.bevel(bm, geom=rim, offset=0.005, segments=2, profile=0.5, affect="EDGES",
                        clamp_overlap=True, material=1)
    except TypeError:
        bmesh.ops.bevel(bm, geom=rim, offset=0.005, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    return me


def build(dots, R, parent, coll, mats, subdiv=7):
    """Make the terrace plates. mats: {"low", "mid", "high", "wall"} materials.
    Returns (objects, height_at) where height_at(lon, lat) is the top of the land there."""
    fields = land_fields(dots)
    verts, faces = _sphere(subdiv)
    lon, lat = _lonlat_of(verts)
    objs = []
    for name, field, thr, top, key in LEVELS:
        fv = _sample(fields[field], lon, lat)
        me = _plate(f"Terrace: {name}", verts, faces, fv, thr, R + BASE, R + top, [mats[key], mats["wall"]])
        if me is None:
            continue
        o = bpy.data.objects.new(f"Terrace: {name}", me)
        coll.objects.link(o)
        o.parent = parent
        objs.append(o)

    def height_at(lo, la):
        h = 0.0
        for _, field, thr, top, _ in LEVELS:
            if float(_sample(fields[field], np.array([lo]), np.array([la]))[0]) >= thr:
                h = top
        return h

    return objs, height_at

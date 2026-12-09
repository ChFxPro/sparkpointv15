"""Cruises: vehicles always under way on closed routes around the globe.

Each vehicle travels a smoothed, closed circuit (a curve object in the hidden
Parts collection) at a constant speed, a whole number of laps per loop. It never
appears, vanishes or rescales: it simply goes round behind the world and comes
back. Liners sit on the surface and rock; airliners and the zeppelin fly at
their own altitude, bobbing and banking a little. All of it is the "AW Cruise"
Geometry Nodes modifier, so routes, laps, phase, vehicle, motion and trail are
set from the modifier panel.
"""

import math

import bpy
from mathutils import Vector

from awnodes import I, NB, O, lonlat, new_group, set_inputs, tidy

TAU = math.tau


def build_cruise(loop):
    ng, nb, gi, go = new_group("AW Cruise", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Route", "NodeSocketObject", None),
        ("Laps per Loop", "NodeSocketFloat", 1.0, (0, 50),
         "Laps per loop. Seamless when it is a whole number, or 1/N with N vehicles evenly spaced on the route"),
        ("Phase", "NodeSocketFloat", 0.0, (0, 1), "Where on the route the vehicle is at frame 1"),
        ("Wobble Phase", "NodeSocketFloat", 0.0, (0, 1),
         "Timing of the bob and sway. Give every vehicle on a route the same value: after one loop each vehicle "
         "takes its neighbour's place, so they must also share its wobble for the loop to be seamless"),
        ("Loop Length", "NodeSocketFloat", float(loop), (1, 10000)),
        ("Lift", "NodeSocketFloat", 0.0, (-1, 5), "Offset off the route, along the globe's normal"),
        ("Vehicle", "NodeSocketObject", None),
        ("Vehicle Scale", "NodeSocketFloat", 1.0, (0, 100)),
        ("Bob", "NodeSocketFloat", 0.01, (0, 1), "Up-and-down drift"),
        ("Bob Cycles", "NodeSocketInt", 6, (0, 100), "Bobs per loop"),
        ("Sway Degrees", "NodeSocketFloat", 3.0, (0, 45), "Roll: a liner's rock, a plane's bank"),
        ("Sway Cycles", "NodeSocketInt", 4, (0, 100), "Sways per loop"),
        ("Trail Length", "NodeSocketFloat", 0.1, (0, 0.95), "Share of the route the trail covers"),
        ("Trail Width", "NodeSocketFloat", 0.03, (0, 1)),
        ("Trail Material", "NodeSocketMaterial", None, None, "The trail's hot core"),
        ("Glow Width", "NodeSocketFloat", 5.0, (0, 50), "The glow around the core, as a multiple of Trail Width"),
        ("Glow Material", "NodeSocketMaterial", None),
        ("Show Route", "NodeSocketBool", False),
        ("Route Material", "NodeSocketMaterial", None),
    ])
    frame = nb.node("GeometryNodeInputSceneTime").outputs["Frame"]
    cyc = nb.math("DIVIDE", frame, gi.outputs["Loop Length"])
    t = nb.math("FRACT", nb.math("ADD", nb.math("MULTIPLY", cyc, gi.outputs["Laps per Loop"]), gi.outputs["Phase"]))

    route = nb.node("GeometryNodeObjectInfo", transform_space="ORIGINAL")
    nb.link(gi.outputs["Route"], I(route, "Object"))
    curve = O(route, "Geometry")

    def sample(factor):
        s = nb.node("GeometryNodeSampleCurve", mode="FACTOR", use_all_curves=True)
        nb.link(curve, I(s, "Curves"))
        nb.feed(I(s, "Factor"), factor)
        return O(s, "Position"), O(s, "Tangent")

    def wave(amp, cycles, offset):
        ph = nb.math("ADD", nb.math("MULTIPLY", cyc, cycles), offset)
        return nb.math("MULTIPLY", amp, nb.math("SINE", nb.math("MULTIPLY", ph, TAU)))

    # --- vehicle
    p, tan = sample(t)
    up = nb.vmath("NORMALIZE", p)
    lift = nb.math("ADD", gi.outputs["Lift"], wave(gi.outputs["Bob"], gi.outputs["Bob Cycles"], gi.outputs["Wobble Phase"]))
    pts = nb.node("GeometryNodePoints")
    I(pts, "Count").default_value = 1
    nb.link(nb.vmath("ADD", p, nb.vmath("SCALE", up, scale=lift)), I(pts, "Position"))
    aim = nb.node("FunctionNodeAxesToRotation", primary_axis="X", secondary_axis="Z")
    nb.link(tan, I(aim, "Primary Axis"))
    nb.link(up, I(aim, "Secondary Axis"))
    roll = nb.node("FunctionNodeAxisAngleToRotation")
    I(roll, "Axis").default_value = (1, 0, 0)
    nb.link(nb.math("RADIANS", wave(gi.outputs["Sway Degrees"], gi.outputs["Sway Cycles"],
                                    nb.math("MULTIPLY", gi.outputs["Wobble Phase"], 3.0))), I(roll, "Angle"))
    rot = nb.node("FunctionNodeRotateRotation", rotation_space="LOCAL")
    nb.link(O(aim, "Rotation"), I(rot, "Rotation"))
    nb.link(O(roll, "Rotation"), I(rot, "Rotate By"))
    veh = nb.node("GeometryNodeObjectInfo", transform_space="ORIGINAL")
    nb.link(gi.outputs["Vehicle"], I(veh, "Object"))
    I(veh, "As Instance").default_value = True
    inst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(pts, "Geometry"), I(inst, "Points"))
    nb.link(O(veh, "Geometry"), I(inst, "Instance"))
    nb.link(O(rot, "Rotation"), I(inst, "Rotation"))
    nb.link(gi.outputs["Vehicle Scale"], I(inst, "Scale"))

    # --- trail: a tapered ribbon along the route behind the vehicle
    line = nb.node("GeometryNodeCurvePrimitiveLine")
    res = nb.node("GeometryNodeResampleCurve")
    nb.link(O(line, "Curve"), I(res, "Curve"))
    I(res, "Count").default_value = 160
    f = O(nb.node("GeometryNodeSplineParameter"), "Factor")
    tf = nb.math("FRACT", nb.math("SUBTRACT", t, nb.math("MULTIPLY", gi.outputs["Trail Length"], nb.math("SUBTRACT", 1.0, f))))
    q, _ = sample(tf)
    sp = nb.node("GeometryNodeSetPosition")
    nb.link(O(res, "Curve"), I(sp, "Geometry"))
    nb.link(nb.vmath("ADD", q, nb.vmath("SCALE", nb.vmath("NORMALIZE", q), scale=gi.outputs["Lift"])), I(sp, "Position"))
    rad = nb.node("GeometryNodeSetCurveRadius")
    nb.link(O(sp, "Geometry"), I(rad, "Curve"))
    nb.link(nb.math("POWER", f, 0.6), I(rad, "Radius"))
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
    c2g = nb.node("GeometryNodeCurveToMesh")
    nb.link(O(store, "Geometry"), I(c2g, "Curve"))
    nb.link(O(prof, "Curve"), I(c2g, "Profile Curve"))
    nb.link(nb.math("MULTIPLY", gi.outputs["Trail Width"], gi.outputs["Glow Width"]), I(c2g, "Scale"))
    gmat = nb.node("GeometryNodeSetMaterial")
    nb.link(O(c2g, "Mesh"), I(gmat, "Geometry"))
    nb.link(gi.outputs["Glow Material"], I(gmat, "Material"))

    # --- the whole route, as a quiet line of gold beads (off by default)
    c2p = nb.node("GeometryNodeCurveToPoints", mode="COUNT")
    nb.link(curve, I(c2p, "Curve"))
    I(c2p, "Count").default_value = 160
    bead = nb.node("GeometryNodeMeshIcoSphere")
    I(bead, "Radius").default_value = 0.012
    I(bead, "Subdivisions").default_value = 1
    binst = nb.node("GeometryNodeInstanceOnPoints")
    nb.link(O(c2p, "Points"), I(binst, "Points"))
    nb.link(O(bead, "Mesh"), I(binst, "Instance"))
    rmat = nb.node("GeometryNodeSetMaterial")
    nb.link(O(binst, "Instances"), I(rmat, "Geometry"))
    nb.link(gi.outputs["Route Material"], I(rmat, "Material"))
    rsw = nb.node("GeometryNodeSwitch", input_type="GEOMETRY")
    nb.link(gi.outputs["Show Route"], I(rsw, "Switch"))
    nb.link(O(rmat, "Geometry"), I(rsw, "True"))

    join = nb.node("GeometryNodeJoinGeometry")
    for g in (O(inst, "Instances"), O(tmat, "Geometry"), O(gmat, "Geometry"), O(rsw, "Output")):
        nb.link(g, I(join, "Geometry"))
    nb.link(O(join, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def _resample(pts, step):
    """Closed polyline on the unit sphere, resampled to even arc-length steps."""
    seg = [a.angle(b) for a, b in zip(pts, pts[1:] + pts[:1])]
    total = sum(seg)
    n = max(8, int(total / step))
    out, i, acc = [], 0, 0.0
    for k in range(n):
        d = k * total / n
        while acc + seg[i] < d:
            acc += seg[i]
            i += 1
        a, b = pts[i], pts[(i + 1) % len(pts)]
        out.append(a.slerp(b, (d - acc) / seg[i] if seg[i] else 0.0).normalized())
    return out


def _smooth(pts, sigma):
    """Gaussian smoothing along a closed, evenly sampled loop (sigma in radians)."""
    step = pts[0].angle(pts[1])
    half = max(1, int(3 * sigma / step))
    w = [math.exp(-0.5 * (k * step / sigma) ** 2) for k in range(-half, half + 1)]
    n = len(pts)
    return [sum((pts[(i + k) % n] * wk for k, wk in zip(range(-half, half + 1), w)), Vector()).normalized()
            for i in range(n)]


def turn_rate(pts, radius, seconds_per_lap):
    """Steepest turn on a closed route, in degrees per second at cruising speed."""
    n = len(pts)
    ds = pts[0].angle(pts[1]) * radius
    speed = ds * n / seconds_per_lap
    worst = 0.0
    for i in range(n):
        p, a, b = pts[i], pts[i - 1], pts[(i + 1) % n]
        t1 = (p - a) - p * (p - a).dot(p)
        t2 = (b - p) - p * (b - p).dot(p)
        if t1.length and t2.length:
            worst = max(worst, t1.angle(t2) / ds)
    return math.degrees(worst * speed)


def great_circle(a, b, step=math.radians(0.5)):
    """The whole great circle through two places, heading from a toward b."""
    pa, pb = lonlat(*a), lonlat(*b)
    axis = pa.cross(pb).normalized()
    side = axis.cross(pa)
    n = int(math.tau / step)
    return [(pa * math.cos(k * step) + side * math.sin(k * step)).normalized() for k in range(n)]


def flight_circle(a, b, rho=55.0, step=math.radians(0.5)):
    """A wide circle (angular radius rho, degrees) through two places, centred on
    the northern side: a constant, gentle banked turn that keeps the aircraft
    clear of the title below the globe."""
    pa, pb = lonlat(*a), lonlat(*b)
    r = math.radians(rho)
    d = pa.angle(pb)
    m = (pa + pb).normalized()
    axis = pa.cross(pb).normalized()
    t = math.acos(max(-1.0, min(1.0, math.cos(r) / math.cos(d / 2))))
    c = max(((m * math.cos(s) + axis * math.sin(s)).normalized() for s in (t, -t)), key=lambda v: v.z)
    u = (pa - c * pa.dot(c)).normalized()
    v = c.cross(u)
    vb = pb - c * pb.dot(c)
    sign = 1 if math.atan2(vb.dot(v), vb.dot(u)) > 0 else -1
    n = int(math.tau * math.sin(r) / step)
    return [(c * math.cos(r) + (u * math.cos(sign * k * math.tau / n) + v * math.sin(sign * k * math.tau / n)) * math.sin(r)).normalized()
            for k in range(n)]


def gyre(center, a, b, clockwise, step=math.radians(0.5)):
    """A gentle oval on the sphere: semi-axes a (east-west) and b (north-south)
    in degrees around a centre. Kept near-round (a/b at most about 1.25) so the
    tightest turn is barely sharper than the average one."""
    c = lonlat(*center)
    east = Vector((0, 0, 1)).cross(c).normalized()
    north = c.cross(east)
    ta, tb = math.tan(math.radians(a)), math.tan(math.radians(b))
    n = 720
    sign = -1 if clockwise else 1
    ring = [(c + east * (ta * math.cos(sign * k * math.tau / n)) + north * (tb * math.sin(sign * k * math.tau / n))).normalized()
            for k in range(n)]
    return _resample(ring, step)


def route_curve(name, pts, radius, coll):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, v in zip(sp.points, pts):
        p.co = (*(v * radius), 1.0)
    sp.use_cyclic_u = True
    o = bpy.data.objects.new(name, cu)
    coll.objects.link(o)
    return o


# Liners and airliners, small, many and unhurried. Each route carries a fleet of
# N vehicles spaced evenly along it, and each vehicle covers only 1/N of a lap
# per loop: at the loop point every vehicle has reached the spot the one ahead
# started from, so the loop is seamless at a fraction of the speed.
LINER = dict(vehicle="Liner", alt=0.0, scale=1.05, lift=-0.012, bob=0.004, bob_cycles=8,
             sway=2.0, sway_cycles=5, trail_len=0.05, trail_w=0.008, glow=3.5, trail="wake")
PLANE = dict(vehicle="Airliner", alt=0.8, scale=0.75, lift=0.0, bob=0.014, bob_cycles=4,
             sway=2.0, sway_cycles=3, trail_len=0.13, trail_w=0.005, glow=4.5, trail="gold")

# name, kind, route, fleet size, phase offset, overrides
#   route: ("gyre", (lon, lat), a, b, clockwise) an oval in open ocean (semi-axes in degrees)
#          ("flight", (lon, lat), (lon, lat)) a wide northern circle through two places
CRUISES = [
    # Ovals in open water, turning the way each ocean's gyre does: clockwise in
    # the north, anticlockwise in the south.
    ("North Atlantic liner", LINER, ("gyre", (-42, 34), 16, 13, True), 2, 0.0, {}),
    ("North Pacific liner", LINER, ("gyre", (-160, 32), 17, 14, True), 2, 0.2, {}),
    ("South Atlantic liner", LINER, ("gyre", (-15, -30), 16, 13, False), 2, 0.4, {}),
    ("Indian Ocean liner", LINER, ("gyre", (75, -20), 16, 13, False), 2, 0.1, {}),
    # Aircraft fly wide northern circles, inside the halo, clear of the title.
    ("Brevard to Rome flight", PLANE, ("flight", (-82.7, 35.2), (12.5, 41.9)), 2, 0.05, {}),
    ("Brevard to Kyoto flight", PLANE, ("flight", (-82.7, 35.2), (135.8, 35.0)), 2, 0.3, {"alt": 0.9}),
    ("Brevard to Rio flight", PLANE, ("flight", (-82.7, 35.2), (-43.2, -22.9)), 2, 0.6, {"alt": 0.85}),
    # The southern hemisphere: three near-round loops across the mid-latitudes,
    # two aircraft each (the same pace as the northern routes), flown a little
    # lower so they stay over the globe and clear of the title.
    ("South Pacific flight", PLANE, ("gyre", (-130, -19), 28, 23, False), 2, 0.25, {"alt": 0.42}),
    ("South Atlantic flight", PLANE, ("gyre", (-15, -17), 28, 23, False), 2, 0.8, {"alt": 0.42}),
    ("Southern Cross flight", PLANE, ("gyre", (110, -20), 29, 24, False), 2, 0.45, {"alt": 0.42}),
]


def add_cruises(scene, spin, coll, parts, vehicles, trails, route_mat, R, loop):
    """Build the AW Cruise group and one cruise object per entry in CRUISES."""
    group = build_cruise(loop)
    made, report = [], {}
    seconds = loop / scene.render.fps
    for name, kind, spec, n, offset, over in CRUISES:
        k = {**kind, **over}
        radius = R + k["alt"]
        laps = 1.0 / n
        if spec[0] == "flight":
            pts = flight_circle(spec[1], spec[2])
        else:
            pts = gyre(*spec[1:])
        report[name] = round(turn_rate(pts, radius, seconds / laps), 1)
        rc = route_curve(f"Route: {name}", pts, radius, parts)
        for i in range(n):
            oname = name if n == 1 else f"{name} {i + 1}"
            old = bpy.data.objects.get(oname)
            if old:
                bpy.data.objects.remove(old, do_unlink=True)
            o = bpy.data.objects.new(oname, bpy.data.meshes.new(oname))
            coll.objects.link(o)
            o.parent = spin
            mod = o.modifiers.new(group.name, "NODES")
            mod.node_group = group
            set_inputs(mod, {
                "Route": rc, "Laps per Loop": laps, "Phase": (offset + i / n) % 1.0, "Wobble Phase": offset,
                "Loop Length": float(loop),
                "Lift": k["lift"], "Vehicle": vehicles[k["vehicle"]], "Vehicle Scale": k["scale"], "Bob": k["bob"],
                "Bob Cycles": k["bob_cycles"], "Sway Degrees": k["sway"], "Sway Cycles": k["sway_cycles"],
                "Trail Length": k["trail_len"], "Trail Width": k["trail_w"], "Trail Material": trails[k["trail"]][0],
                "Glow Width": k["glow"], "Glow Material": trails[k["trail"]][1],
                "Show Route": False, "Route Material": route_mat,
            })
            made.append(o)
    print("AW cruise turn rates (deg/s):", report)
    return made

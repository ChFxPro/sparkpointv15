"""Hero clouds for the build-in's cloud curtain, rendered once at very high quality.

Live volumetric clouds cost about 22 minutes a frame at 1440p (measured), so the
curtain is made the way productions make one: a handful of hero cumulus are
generated here and each rendered once, on transparency, with every light saved as
its own layer. The builds then use those renders as cards (clouds.py), with the
lighting animated by blending the layers.

The generator (Geometry Nodes, "AW Cumulus"):
  - the cloud's mass is many overlapping spheres (flat base, a second tier, towers),
    turned into one smooth signed-distance shape (Points to SDF Grid);
  - that shape is read through a warped lookup (two scales of domain warp), then
    broken into cauliflower billows (Voronoi) and eroded at the edges (fBm), with a
    flat base, and baked into a fine voxel grid;
  - the material is two-lobe scattering (a strong forward lobe for the bright
    silver lining, a weak back lobe), nearly white: the light gives the colour.

Lights. Without --basis: a look-development rig ("Back", warm, behind and above;
"Moon", faint and cool, front left; "Sky", the world), for judging the shape.

With --basis the cloud is rendered to be relit (cloud_cards.py): an orthographic
camera on -Y, and BASIS_DIRS unit sun lights (each its own light group, "B00"...)
plus a uniform white sky ("Sky"). Light adds up, so any rig is a weighted sum of
these layers; the directions are dense around +Y, behind the cloud, where forward
scattering makes the through-light (the silver lining) change fastest. Each layer
is split out to its own EXR next to basis.json, which records the directions and
the framing.

    Blender -b --factory-startup -P scripts/gala-3d/cloud_heroes.py -- \\
        --out output/gala-3d/cloud-cards --mode preview|final [--clouds 1,2,3] [--percent 100]

preview: one PNG per cloud, all lights together, quick settings (minutes);
         with --basis, a preview-size relight set instead.
final:   one multilayer EXR per cloud (light groups + alpha), 3072x2048, high samples
         and bounces. Hours in total: run it on a quiet machine.
"""

import argparse
import math
import os
import random
import sys
import time

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from awnodes import I, NB, O, new_group, set_inputs, srgb, tidy  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--out", required="--split" not in sys.argv)
ap.add_argument("--mode", choices=("preview", "final"), default="preview")
ap.add_argument("--clouds", default="1,2,3,4,5,6,7,8")
ap.add_argument("--percent", type=int, default=100)
ap.add_argument("--samples", type=int, default=None)
ap.add_argument("--basis", action="store_true", help="render the relight set (see above)")
ap.add_argument("--eye", default=None,
                help="basis only: x,y,z of the shot camera relative to the cloud, in cloud units "
                     "((camera - cloud location) / cloud scale); renders in perspective from there, "
                     "so the card lines up with the shot from that viewpoint")
ap.add_argument("--long", type=int, default=None, help="basis --eye: the render's long side in pixels")
ap.add_argument("--lens-pad", type=float, default=1.06, help="margin round the cloud in a --eye view")
ap.add_argument("--box", default="-5.5,-3.8,-0.6,5.5,3.8,5.6",
                help="the cloud's volume box, x0,y0,z0,x1,y1,z1 in cloud units: density outside it is cut "
                     "off, and a --eye view is framed on it (clouds.py sizes it per cloud from its puffs)")
ap.add_argument("--voxel", type=float, default=None, help="density voxel size override (smaller = finer detail)")
args, _ = ap.parse_known_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
FINAL = args.mode == "final"

# cloud size in scene units: about 8 wide, 5 deep, 4.5 tall, base at z = 0
VOXEL = args.voxel or (0.016 if FINAL else 0.03)
SDF_VOXEL = 0.04 if FINAL else 0.06
DENSITY = 15.0
BASIS = args.basis
# basis framing, in cloud units: an orthographic view along +Y centred on the cloud
ORTHO_W, ORTHO_CZ = 16.0, 2.2
_box = [float(v) for v in args.box.split(",")]
CLOUD_LO, CLOUD_HI = Vector(_box[:3]), Vector(_box[3:])          # the cloud's volume box
PUFF_REACH = 0.6          # how far past its puff spheres a cloud's density can reach
VIEW = None               # set by stage(): how the render maps onto a card (written to basis.json)


def _axis():
    """The camera's line of sight through the cloud (pointing away from the camera):
    through-light is brightest for a light on this line, behind the cloud."""
    if args.eye:
        eye = Vector(float(v) for v in args.eye.split(","))
        return (Vector((0, 0, 2.0)) - eye).normalized()
    return Vector((0, 1, 0))


def basis_dirs():
    """Directions to each basis light (unit vectors, cloud frame): the 6 axes and 8
    cube corners for broad cover, then the line of sight and five rings round it
    (8, 16, 26, 38, 55 degrees). The forward-scattered glow of a light behind the
    cloud falls about 3x between 17 and 26 degrees off that line, so it needs dense
    layers there; elsewhere the light changes slowly."""
    out = [Vector(v) for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
    out += [Vector((x, y, z)).normalized() for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    ax = _axis()
    q = Vector((0, 1, 0)).rotation_difference(ax)         # rings built round +Y, turned onto the axis
    ring = [ax]
    for deg, n, twist in ((8, 6, 0.0), (16, 8, 22.5), (26, 8, 0.0), (38, 8, 22.5), (55, 8, 0.0)):
        t = math.radians(deg)
        for k in range(n):
            a = math.radians(twist + k * 360.0 / n)
            ring.append(q @ Vector((math.sin(t) * math.cos(a), math.cos(t), math.sin(t) * math.sin(a))))
    # drop broad directions that sit almost on a ring direction (they'd make slivers)
    out = [d for d in out if min(d.angle(r) for r in ring) > math.radians(9)]
    return out + ring


def puffs(seed):
    """Spheres (x, y, z, r) for one cumulus: a broad flat base, a second tier, towers."""
    rng = random.Random(seed)
    w, d = rng.uniform(3.4, 4.2), rng.uniform(2.0, 2.6)          # half-extents of the footprint
    out = []
    for _ in range(rng.randint(11, 15)):                          # base tier
        a = rng.uniform(0, math.tau)
        u = math.sqrt(rng.random())
        r = rng.uniform(1.0, 1.55)
        out.append((math.cos(a) * w * u * 0.85, math.sin(a) * d * u * 0.85, r * 0.55, r))
    for _ in range(rng.randint(6, 9)):                            # second tier, pulled in
        a = rng.uniform(0, math.tau)
        u = math.sqrt(rng.random())
        r = rng.uniform(0.85, 1.25)
        out.append((math.cos(a) * w * u * 0.55, math.sin(a) * d * u * 0.55, rng.uniform(1.4, 2.1), r))
    cx, cy = rng.uniform(-w * 0.3, w * 0.3), rng.uniform(-d * 0.2, d * 0.2)
    for k in range(rng.randint(3, 5)):                            # towers
        r = rng.uniform(0.65, 1.05)
        out.append((cx + rng.uniform(-1.2, 1.2), cy + rng.uniform(-0.6, 0.6), 2.2 + k * 0.45 + rng.uniform(0, 0.4), r))
    for _ in range(rng.randint(4, 7)):                            # small satellite puffs
        a = rng.uniform(0, math.tau)
        r = rng.uniform(0.35, 0.6)
        out.append((math.cos(a) * w * 1.05, math.sin(a) * d * 1.0, rng.uniform(0.3, 1.2), r))
    return out


def cumulus_group():
    ng, nb, gi, go = new_group("AW Cumulus", [
        ("Geometry", "NodeSocketGeometry", None),
        ("Seed", "NodeSocketFloat", 0.0),
        ("Bounds Min", "NodeSocketVector", (-5.5, -3.8, -0.6)),
        ("Bounds Max", "NodeSocketVector", (5.5, 3.8, 5.6)),
        ("Resolution X", "NodeSocketInt", 200, (8, 1024)),
        ("Resolution Y", "NodeSocketInt", 140, (8, 1024)),
        ("Resolution Z", "NodeSocketInt", 112, (8, 1024)),
        ("SDF Voxel", "NodeSocketFloat", 0.08),
        ("Warp", "NodeSocketFloat", 0.55, (0, 5), "Large-scale domain warp: lumpier, less spherical masses"),
        ("Billow", "NodeSocketFloat", 0.85, (0, 5), "Cauliflower bumps on the surface"),
        ("Erode", "NodeSocketFloat", 0.34, (0, 5), "Fine erosion: wispy, torn edges"),
        ("Soft", "NodeSocketFloat", 0.035, (0.001, 1), "Width of the soft edge (scene units)"),
        ("Base Height", "NodeSocketFloat", 0.18, (-2, 5), "Where the flat base is"),
        ("Material", "NodeSocketMaterial", None),
    ])
    seed = gi.outputs["Seed"]
    # the base mass: one smooth signed-distance shape from the spheres (puff_radius attribute)
    pts = nb.node("GeometryNodeMeshToPoints")
    nb.link(gi.outputs["Geometry"], I(pts, "Mesh"))
    rad = nb.node("GeometryNodeInputNamedAttribute", data_type="FLOAT")
    # its own name: Mesh to Points writes its Radius input over a "radius" attribute
    I(rad, "Name").default_value = "puff_radius"
    sdf = nb.node("GeometryNodePointsToSDFGrid")
    nb.link(O(pts, "Points"), I(sdf, "Points"))
    nb.link(O(rad, "Attribute"), I(sdf, "Radius"))
    nb.link(gi.outputs["SDF Voxel"], I(sdf, "Voxel Size"))
    # Points to SDF keeps only a ~3-voxel band, which clips every displacement wider than
    # that (the billows and erosion came out as smooth balls). Round-trip it through a
    # mesh into a wide-band SDF, blending the puffs into each other on the way.
    mean = nb.node("GeometryNodeSDFGridMean")
    nb.link(O(sdf, "SDF Grid"), I(mean, "Grid"))
    I(mean, "Width").default_value = 2
    I(mean, "Iterations").default_value = 3
    g2m = nb.node("GeometryNodeGridToMesh")
    nb.link(O(mean, "Grid"), I(g2m, "Grid"))
    I(g2m, "Threshold").default_value = 0.0
    wide = nb.node("GeometryNodeMeshToSDFGrid")
    nb.link(O(g2m, "Mesh"), I(wide, "Mesh"))
    nb.link(gi.outputs["SDF Voxel"], I(wide, "Voxel Size"))
    I(wide, "Band Width").default_value = 20

    p = O(nb.node("GeometryNodeInputPosition"), "Position")

    def noise_vec(scale, detail, offset):
        n = nb.node("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        nb.link(nb.vmath("ADD", p, nb.xyz(nb.math("MULTIPLY", seed, offset), offset, 0.0)), n.inputs["Vector"])
        return nb.vmath("SUBTRACT", n.outputs[1], (0.5, 0.5, 0.5))   # Color, centred

    # two scales of domain warp: lumpy masses, then smaller lobes
    w = nb.vmath("ADD", nb.vmath("SCALE", noise_vec(0.32, 3.0, 13.0), scale=nb.math("MULTIPLY", gi.outputs["Warp"], 2.0)),
                 nb.vmath("SCALE", noise_vec(1.1, 4.0, 29.0), scale=nb.math("MULTIPLY", gi.outputs["Warp"], 0.7)))
    q = nb.vmath("ADD", p, w)
    sg = nb.node("GeometryNodeSampleGrid")
    nb.link(O(wide, "SDF Grid"), I(sg, "Grid"))
    nb.link(q, I(sg, "Position"))
    sd = O(sg, "Value")                                           # negative inside
    sd0 = sd                                                      # the shape before detail
    # cauliflower billows at three scales, each smaller and fainter (big lobes, then
    # bumps on the lobes, then bumps on the bumps)
    for scale, amp, smooth, off in ((1.7, 1.0, 0.7, 7.0), (4.4, 0.42, 0.5, 17.0), (10.5, 0.16, 0.4, 31.0)):
        vor = nb.node("ShaderNodeTexVoronoi", feature="SMOOTH_F1")
        vor.inputs["Scale"].default_value = scale
        vor.inputs["Smoothness"].default_value = smooth
        nb.link(nb.vmath("ADD", q, nb.xyz(0.0, nb.math("MULTIPLY", seed, off), off)), vor.inputs["Vector"])
        sd = nb.math("ADD", sd, nb.math("MULTIPLY", nb.math("MULTIPLY", gi.outputs["Billow"], amp),
                                        nb.math("SUBTRACT", O(vor, "Distance"), 0.42)))
    ero = nb.node("ShaderNodeTexNoise")
    ero.inputs["Scale"].default_value = 3.6
    ero.inputs["Detail"].default_value = 6.0
    ero.inputs["Roughness"].default_value = 0.55
    nb.link(nb.vmath("ADD", q, nb.xyz(nb.math("MULTIPLY", seed, 3.0), 0.0, 5.0)), ero.inputs["Vector"])
    sd = nb.math("ADD", sd, nb.math("MULTIPLY", gi.outputs["Erode"], nb.math("SUBTRACT", ero.outputs[0], 0.5)))
    # inside -> 1, outside -> 0, over a soft edge
    edge = nb.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
    nb.link(sd, edge.inputs["Value"])
    nb.link(nb.math("MULTIPLY", gi.outputs["Soft"], -1.0), edge.inputs["From Min"])
    nb.link(gi.outputs["Soft"], edge.inputs["From Max"])
    edge.inputs["To Min"].default_value, edge.inputs["To Max"].default_value = 1.0, 0.0
    dens = edge.outputs["Result"]
    # nothing far from the base shape: stops the erosion leaving floating specks
    near = nb.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
    nb.link(sd0, near.inputs["Value"])
    near.inputs["From Min"].default_value, near.inputs["From Max"].default_value = 0.42, 0.18
    near.inputs["To Min"].default_value, near.inputs["To Max"].default_value = 0.0, 1.0
    dens = nb.math("MULTIPLY", dens, near.outputs["Result"])
    # the flat base cumulus have, lightly broken
    _, _, z = nb.sep(p)
    base = nb.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
    nb.link(nb.math("ADD", z, nb.math("MULTIPLY", nb.math("SUBTRACT", ero.outputs[0], 0.5), 0.6)), base.inputs["Value"])
    nb.link(gi.outputs["Base Height"], base.inputs["From Min"])
    nb.link(nb.math("ADD", gi.outputs["Base Height"], 0.3), base.inputs["From Max"])
    dens = nb.math("MULTIPLY", dens, base.outputs["Result"])
    # a little variation inside, so the cores aren't uniform
    inner = nb.node("ShaderNodeTexNoise")
    inner.inputs["Scale"].default_value = 1.4
    nb.link(q, inner.inputs["Vector"])
    dens = nb.math("MULTIPLY", dens, nb.math("ADD", 0.7, nb.math("MULTIPLY", inner.outputs[0], 0.6)))

    cube = nb.node("GeometryNodeVolumeCube")
    nb.link(dens, I(cube, "Density"))
    nb.link(gi.outputs["Bounds Min"], I(cube, "Min"))
    nb.link(gi.outputs["Bounds Max"], I(cube, "Max"))
    for ax in "XYZ":
        nb.link(gi.outputs[f"Resolution {ax}"], I(cube, f"Resolution {ax}"))
    sm = nb.node("GeometryNodeSetMaterial")
    nb.link(O(cube, "Volume"), I(sm, "Geometry"))
    nb.link(gi.outputs["Material"], I(sm, "Material"))
    nb.link(O(sm, "Geometry"), go.inputs["Geometry"])
    tidy(ng)
    return ng


def cloud_material():
    """Two-lobe scattering, nearly white and almost no absorption, like real cloud."""
    m = bpy.data.materials.new("AW Hero cloud")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    d = nb.math("MULTIPLY", O(nb.node("ShaderNodeVolumeInfo"), "Density"), DENSITY)
    add = nb.node("ShaderNodeAddShader")
    # three lobes: a sharp forward lobe (the glowing silver lining), a broad one that
    # carries the deep multiple scattering (the soft inner light), and a weak back lobe
    lobes = []
    for g, share in ((0.88, 0.45), (0.45, 0.4), (-0.3, 0.15)):
        sc = nb.node("ShaderNodeVolumeScatter")
        sc.inputs["Color"].default_value = (0.995, 0.995, 0.995, 1.0)   # albedo near 1: light survives many bounces
        sc.inputs["Anisotropy"].default_value = g
        nb.link(nb.math("MULTIPLY", d, share), sc.inputs["Density"])
        lobes.append(sc.outputs[0])
    nb.link(lobes[0], add.inputs[0])
    add2 = nb.node("ShaderNodeAddShader")
    nb.link(lobes[1], add2.inputs[0])
    nb.link(lobes[2], add2.inputs[1])
    nb.link(add2.outputs[0], add.inputs[1])
    nb.link(add.outputs[0], nb.node("ShaderNodeOutputMaterial").inputs["Volume"])
    return m


def basis_rig(sc, vl):
    for k, d in enumerate(basis_dirs()):
        g = f"B{k:02d}"
        vl.lightgroups.add(name=g)
        L = bpy.data.lights.new(f"Basis {g}", "SUN")
        L.energy, L.color = 1.0, (1.0, 1.0, 1.0)
        L.angle = math.radians(12.0)          # a little soft, so neighbouring layers blend
        o = bpy.data.objects.new(f"Basis {g}", L)
        sc.collection.objects.link(o)
        o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()   # shines along -d
        o.lightgroup = g


def stage(scene):
    sc = scene
    w = bpy.data.worlds.new("AW Hero sky")
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0) if BASIS else srgb("#16203f")
    bg.inputs["Strength"].default_value = 1.0 if BASIS else 0.35
    w.lightgroup = "Sky"
    sc.world = w
    vl = sc.view_layers[0]
    vl.lightgroups.add(name="Sky")
    if BASIS:
        basis_rig(sc, vl)
    for name, loc, energy, size, color, group in () if BASIS else (
            ("Hero back", (3.0, 14.0, 10.5), 60000.0, 4.0, "#ffe9d2", "Back"),
            ("Hero moon", (-17.0, -22.0, 15.0), 5000.0, 9.0, "#a9b7ff", "Moon")):
        if group not in vl.lightgroups:
            vl.lightgroups.add(name=group)
        L = bpy.data.lights.new(name, "AREA")
        L.energy, L.size, L.color = energy, size, srgb(color)[:3]
        o = bpy.data.objects.new(name, L)
        sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 2.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        o.lightgroup = group
    cd = bpy.data.cameras.new("Hero camera")
    cd.lens = 70
    cam = bpy.data.objects.new("Hero camera", cd)
    sc.collection.objects.link(cam)
    cam.location = (0, -32.0, 2.4)
    cam.rotation_euler = (Vector((0, 0, 2.2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    r = sc.render
    r.resolution_x, r.resolution_y = (3072, 2048) if FINAL else (960, 640)
    global VIEW
    if BASIS and args.eye:                     # perspective, from the shot camera's place
        eye = Vector(float(v) for v in args.eye.split(","))
        target = Vector((0, 0, 2.0))
        fwd = (target - eye).normalized()
        rot = fwd.to_track_quat("-Z", "Y")
        right, up = rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))
        # framed on the cloud's own puffs, each grown by how far the warp and billows can
        # carry the surface past it (measured: ~0.1, so PUFF_REACH is generous). Framing on
        # the volume box wasted most of the picture on a close cloud, whose nearest box
        # corners blow up the view: cloud 12 filled 45% of its render and smeared up close.
        tx = ty = 0.0
        for px, py, pz, pr in puffs(1000 + int(args.clouds.split(",")[0])):
            v = Vector((px, py, pz)) - eye
            dist = v.length
            grow = math.asin(min(0.99, (pr + PUFF_REACH) / dist))
            dz = v.dot(fwd)
            for ax in (right, up):
                a = abs(math.atan2(v.dot(ax), dz)) + grow
                t = math.tan(min(a, math.radians(80)))
                if ax is right:
                    tx = max(tx, t)
                else:
                    ty = max(ty, t)
        tx, ty = tx * args.lens_pad, ty * args.lens_pad
        cd.sensor_fit, cd.sensor_width = "HORIZONTAL", 36.0
        cd.lens = 18.0 / tx
        cam.location, cam.rotation_euler = eye, rot.to_euler()
        long = args.long or max(r.resolution_x, r.resolution_y)
        r.resolution_x, r.resolution_y = (long, max(8, round(long * ty / tx))) if tx >= ty else \
            (max(8, round(long * tx / ty)), long)
        dist = (target - eye).length
        hw, hh = dist * tx, dist * ty
        VIEW = {"eye": list(eye), "plane": [list(target + right * a * hw + up * b * hh)
                                            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]}
    elif BASIS:                                # level and orthographic: a card maps 1:1
        cd.type, cd.ortho_scale = "ORTHO", ORTHO_W
        cam.location = (0, -32.0, ORTHO_CZ)
        cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    r.engine = "CYCLES"
    r.film_transparent = True
    r.resolution_percentage = args.percent
    sc.view_settings.view_transform = "AgX"
    c = sc.cycles
    c.device = "GPU"
    c.samples = args.samples or (1024 if FINAL else 64)
    c.use_adaptive_sampling = not BASIS        # adaptive stops on Combined and left negative blocks in the layers
    c.adaptive_threshold = 0.004 if FINAL else 0.03
    c.use_denoising = not BASIS                # the denoiser only touches Combined, not the layers
    c.max_bounces = 64 if FINAL else 32
    c.volume_bounces = 48 if FINAL else 24
    c.transparent_max_bounces = 16
    c.volume_step_rate = 0.5 if FINAL else 1.0
    c.volume_max_steps = 2048
    # Blender 5's unbiased (null-scattering) volumes leave negative blocks in single
    # light-group layers (they only average out in the full image): march instead
    c.volume_biased = True
    if BASIS:
        vl.cycles.denoising_store_passes = True    # albedo + normal, to guide the per-layer denoise
    if FINAL or BASIS:
        im = r.image_settings
        try:
            im.media_type = "MULTI_LAYER_IMAGE"
            im.file_format = "OPEN_EXR"
        except (AttributeError, TypeError):
            im.file_format = "OPEN_EXR_MULTILAYER"
        im.color_depth = "32"
    else:
        r.image_settings.file_format = "PNG"
        r.image_settings.color_mode = "RGBA"


def split_basis(exr, folder):
    """One EXR per layer (B00.exr ... Sky.exr, RGB) plus alpha.exr, and basis.json."""
    import json

    import OpenImageIO as oiio
    os.makedirs(folder, exist_ok=True)
    # Blender writes a multi-part EXR: every pass may be its own part (subimage)
    written = []
    sp = None
    for sub in range(oiio.ImageInput.open(exr).spec().get_int_attribute("oiio:subimages", 1) or 64):
        src = oiio.ImageBuf(exr, sub, 0)
        if src.has_error:
            break
        sp = sp or src.spec()
        passes = {}
        for i, n in enumerate(src.spec().channelnames):
            parts = n.split(".")
            passes.setdefault(".".join(parts[:-1]), {})[parts[-1]] = i
        for full, ch in passes.items():
            pas = full.split(".")[-1]
            if pas.startswith("Combined_") and all(c in ch for c in "RGB"):
                name = pas[len("Combined_"):]
                out = oiio.ImageBufAlgo.channels(src, (ch["R"], ch["G"], ch["B"]), ("R", "G", "B"))
                out.write(os.path.join(folder, f"{name}.exr"), "half")
                written.append(name)
            elif pas == "Denoising Albedo" and all(c in ch for c in "RGB"):
                out = oiio.ImageBufAlgo.channels(src, (ch["R"], ch["G"], ch["B"]), ("R", "G", "B"))
                out.write(os.path.join(folder, "guide-albedo.exr"), "half")
            elif pas == "Combined" and "A" in ch:
                out = oiio.ImageBufAlgo.channels(src, (ch["A"],), ("Y",))
                out.write(os.path.join(folder, "alpha.exr"), "half")
    meta = {"dirs": [list(d) for d in basis_dirs()], "layers": sorted(written),
            "ortho_width": ORTHO_W, "centre_z": ORTHO_CZ, "size": [sp.width, sp.height],
            "density": DENSITY}
    view = VIEW
    side = exr + ".view.json"
    if view is None and os.path.exists(side):
        with open(side) as f:
            view = json.load(f)
    if view:
        meta.update(view)
    with open(os.path.join(folder, "basis.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print("AW BASIS", folder, len(written), "layers", flush=True)
    denoise_basis(folder, written)


def denoise_basis(folder, layers):
    """Denoise every layer (Blender's OIDN, guided by the albedo pass), keeping the raw
    ones in raw/. The cards multiply layers by large weights (a backlight can be x20),
    so a layer's noise would show as speckle."""
    import shutil
    raw = os.path.join(folder, "raw")
    os.makedirs(raw, exist_ok=True)
    sc = bpy.data.scenes.new("AW Denoise")
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 1
    sc.render.film_transparent = True
    cd = bpy.data.cameras.new("AW Denoise cam")
    co = bpy.data.objects.new("AW Denoise cam", cd)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.view_settings.view_transform = "Standard"
    im = sc.render.image_settings
    try:
        im.media_type = "IMAGE"
    except (AttributeError, TypeError):
        pass
    im.file_format, im.color_depth, im.color_mode = "OPEN_EXR", "16", "RGB"
    tree = bpy.data.node_groups.new("AW Denoise", "CompositorNodeTree")
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    src = tree.nodes.new("CompositorNodeImage")
    dn = tree.nodes.new("CompositorNodeDenoise")
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(src.outputs["Image"], dn.inputs["Image"])
    gpath = os.path.join(folder, "guide-albedo.exr")
    if os.path.exists(gpath):
        alb = tree.nodes.new("CompositorNodeImage")
        alb.image = bpy.data.images.load(gpath)
        tree.links.new(alb.outputs["Image"], dn.inputs["Albedo"])
    for name, v in (("Prefilter", "ACCURATE"), ("Quality", "HIGH")):
        sock = dn.inputs.get(name)
        if sock is not None:
            try:
                sock.default_value = v
            except TypeError:
                pass
    tree.links.new(dn.outputs["Image"], out.inputs[0])
    sc.compositing_node_group = tree
    sc.render.use_compositing = True
    for name in layers:
        path = os.path.join(folder, f"{name}.exr")
        keep = os.path.join(raw, f"{name}.exr")
        shutil.copyfile(path, keep)
        img = bpy.data.images.load(keep)
        img.colorspace_settings.name = "Linear Rec.709"
        src.image = img
        sc.render.resolution_x, sc.render.resolution_y = img.size[0], img.size[1]
        sc.render.resolution_percentage = 100
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True, scene=sc.name)
        bpy.data.images.remove(img)
    print("AW DENOISED", len(layers), "layers", flush=True)


def main():
    import realism
    realism.use_gpu()
    # Blender 5.1's Metal backend can crash compiling its specialised kernels in the
    # background (ccl::path_cache_get, seen with the basis set's many light groups);
    # the generic kernels render the same image
    prefs = bpy.context.preferences.addons["cycles"].preferences
    if hasattr(prefs, "kernel_optimization_level"):
        prefs.kernel_optimization_level = "OFF"
    sc = bpy.context.scene
    for o in list(sc.collection.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc.name = "Cloud Heroes"
    stage(sc)
    group, mat = cumulus_group(), cloud_material()
    os.makedirs(args.out, exist_ok=True)
    lo, hi = CLOUD_LO, CLOUD_HI
    clouds = []
    for k in [int(x) for x in args.clouds.split(",")]:
        me = bpy.data.meshes.new(f"Hero cloud {k} puffs")
        ps = puffs(1000 + k)
        me.from_pydata([p[:3] for p in ps], [], [])
        a = me.attributes.new("puff_radius", "FLOAT", "POINT")
        a.data.foreach_set("value", [p[3] for p in ps])
        o = bpy.data.objects.new(f"Hero cloud {k}", me)
        sc.collection.objects.link(o)
        mod = o.modifiers.new("AW Cumulus", "NODES")
        mod.node_group = group
        res = [max(8, int((hi[i] - lo[i]) / VOXEL)) for i in range(3)]
        set_inputs(mod, {"Seed": float(k), "Bounds Min": tuple(lo), "Bounds Max": tuple(hi), "Resolution X": res[0], "Resolution Y": res[1], "Resolution Z": res[2],
                         "SDF Voxel": SDF_VOXEL, "Material": mat})
        clouds.append((k, o))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args.out, f"cloud-heroes-{args.mode}.blend"))
    for k, o in clouds:                                           # one cloud at a time
        for _, other in clouds:
            other.hide_render = other is not o
        ext = "exr" if FINAL else "png"
        if BASIS:
            ext = "exr"
        sc.render.filepath = os.path.join(args.out, f"hero-cloud-{k:02d}.{ext}")
        if VIEW:
            import json
            with open(sc.render.filepath + ".view.json", "w") as f:
                json.dump(VIEW, f)
        t = time.time()
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print(f"AW HERO {k} {time.time() - t:.0f}s -> {sc.render.filepath}", flush=True)
        if BASIS:
            split_basis(sc.render.filepath, os.path.join(args.out, f"hero-cloud-{k:02d}"))
    print("AW HEROES DONE", args.out)


if "--split" in sys.argv:          # re-split an existing render: --split <exr> <folder>
    i = sys.argv.index("--split")
    split_basis(sys.argv[i + 1], sys.argv[i + 2])
else:
    main()

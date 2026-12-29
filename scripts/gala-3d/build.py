"""An Atlas of Wonders, the SparkPoint Gala: an art deco 3D model of the lockup.

The flat lockup (src/components/GalaLockup.tsx) turned into an object:
- the faint globe becomes a brass armillary sphere, its rings placed so that
  seen from the front they draw the lockup's circle and ellipses;
- "An", ATLAS and "of Wonders" stand in front of it, ATLAS in ivory enamel
  with gold sides, the italics in brass;
- the sparkmark rule and THE SPARKPOINT GALA byline sit on the front of a
  stepped night-blue ziggurat plinth, with a brass sunburst behind.

Run (fonts first, see README.md):
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/gala-3d/build.py -- <fonts dir> <out dir> [--preview]
"""

import math
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FONTS = argv[0] if argv else "fonts"
OUT = argv[1] if len(argv) > 1 else "output/gala-3d"
PREVIEW = "--preview" in argv


def srgb(hex_):
    """Hex sRGB to a linear RGBA tuple for shader inputs."""
    h = hex_.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


# The lockup's palette (galaLockup.css).
NIGHT = "#0b1322"
CREAM = "#f7f1e5"
LIGHT_BRASS = "#f1d9a0"
BRASS = "#d9b56a"

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
col = scene.collection


def link(obj):
    col.objects.link(obj)
    return obj


# ------------------------------------------------------------------ materials
def principled(name, color, metallic=0.0, roughness=0.3, coat=0.0, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb(color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.05
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission[0])
        bsdf.inputs["Emission Strength"].default_value = emission[1]
    m.diffuse_color = srgb(color)
    return m


M_BRASS = principled("Brass", BRASS, metallic=1.0, roughness=0.22)
M_LIGHT_BRASS = principled("Light brass", LIGHT_BRASS, metallic=1.0, roughness=0.18)
M_BRUSHED = principled("Brushed brass", "#b8924a", metallic=1.0, roughness=0.38)
M_BRONZE = principled("Antique bronze", "#7a5a2c", metallic=1.0, roughness=0.32)
M_IVORY = principled("Ivory enamel", CREAM, roughness=0.28, coat=0.6)
M_LACQUER = principled("Night lacquer", NIGHT, roughness=0.28, coat=0.5)
M_LACQUER_DEEP = principled("Deep lacquer", "#070c17", roughness=0.5, coat=0.3)
M_WALL = principled("Wall", "#0d1628", roughness=0.85)


def sparkmark_material():
    """The sparkmark's gradient: gold-orange heart to pink points."""
    m = bpy.data.materials.new("Sparkmark enamel")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.2
    bsdf.inputs["Coat Weight"].default_value = 1.0
    bsdf.inputs["Emission Strength"].default_value = 0.35
    tc = nt.nodes.new("ShaderNodeTexCoord")
    length = nt.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.05
    ramp.color_ramp.elements[0].color = srgb("#fbb03b")
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = srgb("#e8407c")
    mid = ramp.color_ramp.elements.new(0.4)
    mid.color = srgb("#f47a3c")
    nt.links.new(tc.outputs["Object"], length.inputs[0])
    nt.links.new(length.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    m.diffuse_color = srgb("#f47a3c")
    return m


M_SPARK = sparkmark_material()


# ----------------------------------------------------------------------- text
def text(name, body, font, size, extrude, bevel, material, spacing=1.0, z=0.0, y=0.0):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.font = bpy.data.fonts.load(f"{FONTS}/{font}", check_existing=True)
    cu.size = size
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 3
    cu.space_character = spacing
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = 24
    ob = link(bpy.data.objects.new(name, cu))
    ob.rotation_euler = (math.radians(90), 0, 0)  # stand it up, facing -Y
    ob.location = (0, y, z)
    ob.data.materials.append(material)
    return ob


def to_mesh(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.view_layer.objects.active


def two_tone(ob, face_mat, side_mat):
    """Faces looking at the viewer get face_mat; bevels and sides get side_mat."""
    ob.data.materials.clear()
    ob.data.materials.append(face_mat)
    ob.data.materials.append(side_mat)
    rot = ob.matrix_world.to_3x3()
    for p in ob.data.polygons:
        n = rot @ p.normal
        p.material_index = 0 if n.y < -0.97 else 1


def bounds(ob):
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def sit(ob, top=None, bottom=None):
    """Move ob vertically so its top (or bottom) lands on a height."""
    lo, hi = bounds(ob)
    if top is not None:
        ob.location.z += top - hi.z
    else:
        ob.location.z += bottom - lo.z


# The name. ATLAS's cap height sets the scale (1 unit = ATLAS's em).
TEXT_Y = None  # set once the armillary is sized
atlas = text("ATLAS", "ATLAS", "atlas.ttf", 1.0, 0.09, 0.018, M_IVORY, spacing=1.2, y=0)
atlas = to_mesh(atlas)
two_tone(atlas, M_IVORY, M_BRASS)
sit(atlas, bottom=0.0)
_, atlas_hi = bounds(atlas)
atlas_lo, _ = bounds(atlas)

an = text("An", "An", "wonders.ttf", 0.36, 0.05, 0.008, M_LIGHT_BRASS, y=0)
sit(an, bottom=atlas_hi.z + 0.11)

wonders = text("of Wonders", "of Wonders", "wonders.ttf", 0.62, 0.07, 0.012, M_LIGHT_BRASS, y=0)
sit(wonders, top=atlas_lo.z - 0.06)

name_top = bounds(an)[1].z
name_bottom = bounds(wonders)[0].z
name_mid = (name_top + name_bottom) / 2
atlas_width = atlas_hi.x - atlas_lo.x
R = atlas_width * 0.56
TEXT_Y = -R - 0.3
for o in (atlas, an, wonders):
    o.location.y = TEXT_Y

# A slim brass bar the name rests on, tied back to the armillary's stand.
wonders_lo, wonders_hi = bounds(wonders)

# ------------------------------------------------------------- the armillary
# Lockup globe: 200-unit box, r=96. Meridians rx 64 and 30, equator ry 40.
GLOBE_C = Vector((0, 0.0, name_mid))
RING_T = 0.028


def ring(name, radius, thickness, rot, material, loc=GLOBE_C):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius, minor_radius=thickness,
        major_segments=160, minor_segments=14, location=loc, rotation=rot,
    )
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return ob


armillary = []
# Outer circle, facing the viewer (the lockup's r=96 circle).
armillary.append(ring("Outer meridian", R, RING_T * 1.6, (math.radians(90), 0, 0), M_BRASS))
# Meridians: a great circle turned by acos(rx/r) about the polar axis reads as rx.
for rx in (64, 30):
    a = math.acos(rx / 96)
    for s in (1, -1):
        armillary.append(ring(f"Meridian {rx} {'E' if s > 0 else 'W'}", R, RING_T,
                              (math.radians(90), 0, s * a), M_BRONZE))
# The vertical line: the meridian seen edge-on.
armillary.append(ring("Prime meridian", R, RING_T, (math.radians(90), 0, math.radians(90)), M_BRONZE))
# Equator band (ry 40 => tilted asin(40/96) toward the viewer), wider and flat.
eq_tilt = math.asin(40 / 96)
bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=R * 1.015, depth=0.11,
                                    location=GLOBE_C, rotation=(-eq_tilt, 0, 0))
band = bpy.context.active_object
band.name = "Equator band"
bm = bmesh.new()
bm.from_mesh(band.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4], context="FACES_ONLY")
bm.to_mesh(band.data)
bm.free()
mod = band.modifiers.new("Thickness", "SOLIDIFY")
mod.thickness = 0.03
band.data.materials.append(M_BRUSHED)
bpy.ops.object.shade_smooth()
armillary.append(band)
# The horizontal line: a ring seen edge-on (horizon).
armillary.append(ring("Horizon", R * 1.04, RING_T * 1.3, (0, 0, 0), M_BRUSHED))
# Tropics, small circles at +/-23.4 deg latitude, tilted with the equator.
for lat in (23.4, -23.4):
    r_lat = R * math.cos(math.radians(lat))
    off = Vector((0, 0, R * math.sin(math.radians(lat))))
    off.rotate(band.rotation_euler)
    armillary.append(ring(f"Tropic {lat}", r_lat, RING_T * 0.7, (-eq_tilt, 0, 0), M_BRONZE,
                          loc=GLOBE_C + off))

# Polar axis with finials, and a small sphere at the centre.
axis_dir = Vector((0, 0, 1))
axis_dir.rotate(band.rotation_euler)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.022, depth=R * 2.5, location=GLOBE_C,
                                    rotation=band.rotation_euler)
axis = bpy.context.active_object
axis.name = "Polar axis"
axis.data.materials.append(M_BRASS)
for s in (1, -1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=GLOBE_C + axis_dir * (R * 1.25 * s),
                                         segments=32, ring_count=16)
    f = bpy.context.active_object
    f.name = "Finial"
    f.data.materials.append(M_LIGHT_BRASS)
    bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_uv_sphere_add(radius=R * 0.12, location=GLOBE_C, segments=48, ring_count=24)
core = bpy.context.active_object
core.name = "Core"
core.data.materials.append(M_LIGHT_BRASS)
bpy.ops.object.shade_smooth()

# ---------------------------------------------------------------- the plinth
# A stepped ziggurat; the top step carries the globe's stand.
PLINTH_TOP = GLOBE_C.z - R - 0.55
TIERS = [  # (width, depth, height) from the top tier down
    (2.2, 1.6, 0.18),
    (3.4, 2.4, 0.22),
    (5.2, 3.4, 0.30),
    (6.8, 4.6, 0.95),  # front face carries the rule and byline
]
z = PLINTH_TOP
tier_obs = []
for i, (w, d, h) in enumerate(TIERS):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.25 * i, z - h / 2))
    t = bpy.context.active_object
    t.name = f"Tier {i + 1}"
    t.scale = (w, d, h)
    bpy.ops.object.transform_apply(scale=True)
    bev = t.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.012
    bev.segments = 3
    t.data.materials.append(M_LACQUER)
    tier_obs.append((t, w, d, h, z))
    # Brass trim along the top edge of each step.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.25 * i - d / 2 - 0.004, z - 0.025))
    trim = bpy.context.active_object
    trim.name = f"Trim {i + 1}"
    trim.scale = (w + 0.01, 0.02, 0.05)
    trim.data.materials.append(M_BRASS)
    z -= h
BASE_FRONT_Y = 0.25 * 3 - TIERS[3][1] / 2
base_top = PLINTH_TOP - sum(t[2] for t in TIERS[:3])
base_mid = base_top - TIERS[3][2] / 2

# Stand: a fluted stem from the plinth to the bottom of the globe.
stem_h = (GLOBE_C.z - R * 0.98) - PLINTH_TOP
for i, (rad, h) in enumerate([(0.34, 0.08), (0.22, 0.06)]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=rad, depth=h,
                                        location=(0, 0, PLINTH_TOP + h / 2 + i * 0.08))
    bpy.context.active_object.data.materials.append(M_BRASS)
    bpy.context.active_object.name = "Stand step"
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.09, depth=stem_h,
                                    location=(0, 0, PLINTH_TOP + stem_h / 2))
stem = bpy.context.active_object
stem.name = "Stem"
stem.data.materials.append(M_BRASS)
bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=0.28, radius2=0.06, depth=0.3,
                                location=(0, 0, GLOBE_C.z - R - 0.1), rotation=(math.pi, 0, 0))
cup = bpy.context.active_object
cup.name = "Cradle"
cup.data.materials.append(M_LIGHT_BRASS)
bpy.ops.object.shade_smooth()

# The name sits on a chamfered lacquer cartouche with a brass frame, slung
# across the armillary's middle.
def cartouche(name, w, h, chamfer, y, depth, material):
    hw, hh, c = w / 2, h / 2, chamfer
    outline = [(-hw + c, -hh), (hw - c, -hh), (hw, -hh + c), (hw, hh - c),
               (hw - c, hh), (-hw + c, hh), (-hw, hh - c), (-hw, -hh + c)]
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in outline]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = (0, y, name_mid_c)
    me.materials.append(material)
    bev = ob.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.01
    bev.segments = 2
    return ob


cart_top = bounds(an)[1].z + 0.16
cart_bottom = wonders_lo.z - 0.16
name_mid_c = (cart_top + cart_bottom) / 2
cart_w = atlas_width + 0.7
cart_h = cart_top - cart_bottom
back = TEXT_Y + 0.13
cartouche("Cartouche", cart_w, cart_h, 0.32, back, 0.08, M_LACQUER)
cartouche("Cartouche frame", cart_w + 0.14, cart_h + 0.14, 0.36, back + 0.02, 0.08, M_BRASS)
cartouche("Cartouche back", cart_w + 0.34, cart_h + 0.34, 0.46, back + 0.08, 0.05, M_LACQUER_DEEP)
cartouche("Cartouche outer frame", cart_w + 0.44, cart_h + 0.44, 0.5, back + 0.1, 0.05, M_BRONZE)

# A slim brass sill under the cartouche, bracketed back to the stem.
ledge_z = cart_bottom - 0.24
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, TEXT_Y + 0.02, ledge_z))
ledge = bpy.context.active_object
ledge.name = "Name ledge"
ledge.scale = (atlas_width * 0.62, 0.16, 0.035)
ledge.data.materials.append(M_BRASS)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, TEXT_Y / 2 + 0.02, ledge_z))
bracket = bpy.context.active_object
bracket.name = "Ledge bracket"
bracket.scale = (0.05, abs(TEXT_Y) + 0.05, 0.035)
bracket.data.materials.append(M_BRUSHED)
# Ledge end caps: little stepped deco terminals.
for s in (1, -1):
    for k, (w, h) in enumerate([(0.12, 0.09), (0.07, 0.15)]):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(s * (atlas_width * 0.31 + w / 2), TEXT_Y + 0.02, ledge_z + h / 2 - 0.0175))
        c = bpy.context.active_object
        c.name = "Ledge cap"
        c.scale = (w, 0.18 - k * 0.03, h)
        c.data.materials.append(M_LIGHT_BRASS)
# Two slender posts carry the ledge down to the plinth.
for s in (1, -1):
    x = s * atlas_width * 0.24
    top_z = ledge_z - 0.0175
    bot_z = base_top
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.025, depth=top_z - bot_z,
                                        location=(x, TEXT_Y + 0.02, (top_z + bot_z) / 2))
    p = bpy.context.active_object
    p.name = "Ledge post"
    p.data.materials.append(M_BRUSHED)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.06, depth=0.04,
                                        location=(x, TEXT_Y + 0.02, bot_z + 0.02))
    bpy.context.active_object.data.materials.append(M_BRASS)


# --------------------------------------------- rule, sparkmark and byline
def sparkmark(size, loc):
    """The eight-point sparkmark, faceted: long cardinal points, short diagonals,
    raised to a ridge along each point like a cut jewel."""
    bm = bmesh.new()
    pts = []
    for k in range(16):
        ang = math.pi / 2 - k * math.pi / 8
        if k % 4 == 0:
            r = 1.0          # cardinal points
        elif k % 2 == 0:
            r = 0.52         # diagonal points
        else:
            r = 0.16         # valleys
        pts.append(bm.verts.new((r * math.cos(ang) * size, 0, r * math.sin(ang) * size)))
    top = bm.verts.new((0, -0.22 * size, 0))
    back = bm.verts.new((0, 0.05 * size, 0))
    for k in range(16):
        a, b = pts[k], pts[(k + 1) % 16]
        bm.faces.new((top, b, a))
        bm.faces.new((back, a, b))
    me = bpy.data.meshes.new("Sparkmark")
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new("Sparkmark", me))
    ob.location = loc
    me.materials.append(M_SPARK)
    return ob


FACE_Y = BASE_FRONT_Y - 0.006
rule_z = base_mid + 0.2
spark = sparkmark(0.3, (0, FACE_Y - 0.01, rule_z))
for s in (1, -1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(s * 1.02, FACE_Y - 0.01, rule_z))
    r = bpy.context.active_object
    r.name = "Rule"
    r.scale = (1.5, 0.02, 0.014)
    r.data.materials.append(M_LIGHT_BRASS)
    # Deco chevron stops at the outer ends of the rule.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(s * 1.8, FACE_Y - 0.01, rule_z),
                                    rotation=(0, math.radians(45), 0))
    c = bpy.context.active_object
    c.name = "Rule stop"
    c.scale = (0.05, 0.02, 0.05)
    c.data.materials.append(M_LIGHT_BRASS)

byline = text("Byline", "THE SPARKPOINT GALA", "futura-bold.ttf", 0.2, 0.02, 0.004,
              M_LIGHT_BRASS, spacing=1.55, y=FACE_Y - 0.01, z=base_mid - 0.17)

# Inlaid brass pinstripes framing the base's front face.
for zz in (base_top - 0.07, base_top - TIERS[3][2] + 0.07):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, FACE_Y - 0.004, zz))
    s = bpy.context.active_object
    s.name = "Pinstripe"
    s.scale = (TIERS[3][0] - 0.3, 0.01, 0.012)
    s.data.materials.append(M_BRASS)

# Floor.
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, base_top - TIERS[3][2]))
floor = bpy.context.active_object
floor.name = "Floor"
floor.data.materials.append(M_LACQUER_DEEP)

# ----------------------------------------------------- sunburst behind it all
WALL_Y = 3.2
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, WALL_Y, 4), rotation=(math.radians(90), 0, 0))
wall = bpy.context.active_object
wall.name = "Wall"
wall.scale = (40, 20, 1)
wall.data.materials.append(M_WALL)
burst_c = Vector((0, WALL_Y - 0.03, GLOBE_C.z))
N_RAYS = 36
for k in range(N_RAYS):
    ang = k * 2 * math.pi / N_RAYS
    long = k % 2 == 0
    inner = R * 1.35
    length = (R * 1.6) if long else (R * 0.9)
    mid = inner + length / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=burst_c + Vector((math.cos(ang) * mid, 0, math.sin(ang) * mid)),
                                    rotation=(0, -ang, 0))
    ray = bpy.context.active_object
    ray.name = "Ray"
    ray.scale = (length, 0.02, 0.035 if long else 0.022)
    ray.data.materials.append(M_BRUSHED)
for rr, th in ((R * 1.3, 0.018), (R * 1.36, 0.008)):
    ring("Burst ring", rr, th, (math.radians(90), 0, 0), M_BRUSHED, loc=burst_c)

# -------------------------------------------------------------- light & cam
world = bpy.data.worlds.new("Night")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs["Color"].default_value = srgb("#101a30")
bg.inputs["Strength"].default_value = 0.35


def area(name, loc, target, energy, size, color="#fff3e0"):
    L = bpy.data.lights.new(name, "AREA")
    L.energy = energy
    L.size = size
    L.color = srgb(color)[:3]
    ob = link(bpy.data.objects.new(name, L))
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob


area("Key", (-7, -10, 11), (0, 0, GLOBE_C.z), 2400, 3, "#ffe9c7")
area("Fill", (7, -8, 2), (0, 0, GLOBE_C.z), 700, 6, "#c9d8ff")
area("Rim", (0, 6, 9), (0, 0, GLOBE_C.z), 1800, 4, "#ffd9a0")
area("Floor kick", (0, -6, base_top - 0.8), (0, 0, base_mid), 250, 3, "#ffe2b0")
# A soft spot on the sunburst.
area("Wall wash", (0, -2, GLOBE_C.z + 6), (0, WALL_Y, GLOBE_C.z), 900, 3, "#ffcf8a")

cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 70
cam = link(bpy.data.objects.new("Camera", cam_data))
scene.camera = cam

frame_c = Vector((0, 0, (GLOBE_C.z + R * 1.1 + base_top - TIERS[3][2]) / 2))


def aim(cam, loc, target):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


# ------------------------------------------------------------------ render
scene.render.engine = "CYCLES"
scene.cycles.samples = 48 if PREVIEW else 384
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception:
    pass
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.film_transparent = False

import os

os.makedirs(OUT, exist_ok=True)
SHOTS = {
    "front": ((0, -25, frame_c.z + 1.2), (0, 0, frame_c.z), (1600, 2000)),
    "three-quarter": ((-12, -20, frame_c.z + 4.5), (0, -0.4, frame_c.z), (1600, 2000)),
}
scale = 40 if PREVIEW else 100
for name, (loc, tgt, (w, h)) in SHOTS.items():
    aim(cam, loc, tgt)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = scale
    scene.render.filepath = f"{OUT}/atlas-of-wonders-{name}.png"
    bpy.ops.render.render(write_still=True)

# Leave the camera on the front view in the saved file.
aim(cam, *SHOTS["front"][:2])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f"{OUT}/atlas-of-wonders.blend"))
# A web-ready copy of the object itself (no wall, floor or lights).
for o in bpy.context.scene.objects:
    o.select_set(o.type == "MESH" and o.name not in ("Wall", "Floor") and not o.name.startswith(("Ray", "Burst")))
for o in list(bpy.context.scene.objects):
    if o.type == "FONT":
        o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(f"{OUT}/atlas-of-wonders.glb"), use_selection=True,
                          export_apply=True)
print("DONE", OUT)

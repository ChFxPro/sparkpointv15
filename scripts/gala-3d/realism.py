"""The realism pass: the globe treated as a real, crafted object shot in a dark
studio, with the rays and halo as the graphic layer around it.

- A reflection-only studio: soft light panels that metal and lacquer reflect,
  but the camera never sees and that light nothing directly.
- Handled metal: every gold varies a little in gloss, has a pale edge tint and
  softened edges that catch a highlight.
- Lacquer with a faint ripple in its clear coat, and a graticule inlaid proud
  of the surface.
- Cycles with motion blur and a gentler tone curve.
- A compositor finish: an ambient-occlusion boost (kept off anything that
  glows), glow from emitters only, a controlled glow on the title, a soft
  photographic bloom, a little lens fringe, a vignette and a fine animated grain.

Everything here is a knob: the AO boost, glows and grain are values on the
"AW Finish" compositor nodes (named so they're easy to find).
"""

import math

import bpy
from mathutils import Vector

from awnodes import I, NB, O, srgb

TITLE_INDEX = 1          # object pass index that marks the title for its own glow


# ------------------------------------------------------------------ studio
def _card(name, size, loc, target, strength, color, coll):
    me = bpy.data.meshes.new(name)
    sx, sy = size[0] / 2, size[1] / 2
    me.from_pydata([(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for li, co in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[li].uv = co
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("Z", "Y").to_euler()
    m = bpy.data.materials.new("AW " + name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nb = NB(nt)
    em = nb.node("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb(color)
    # a softbox: brightest in the middle, falling off toward its edges
    x, y, _ = nb.sep(O(nb.node("ShaderNodeTexCoord"), "UV"))
    edge = nb.math("MAXIMUM", nb.math("ABSOLUTE", nb.math("SUBTRACT", x, 0.5)), nb.math("ABSOLUTE", nb.math("SUBTRACT", y, 0.5)))
    fall = nb.math("SUBTRACT", 1.0, nb.math("POWER", nb.math("MULTIPLY", edge, 2.0), 5.0))
    nb.feed(em.inputs["Strength"], nb.math("MULTIPLY", fall, strength))
    nb.link(em.outputs[0], nb.node("ShaderNodeOutputMaterial").inputs["Surface"])
    me.materials.append(m)
    o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_volume_scatter = False
    o.visible_glossy = o.visible_transmission = True
    o.hide_select = True
    return o


def reflection_studio(coll, target):
    """Soft panels seen only in reflections (Cycles ray visibility)."""
    t = target
    for spec in (("Reflection top", (18, 8), (0, -9, 16), 3.0, "#fff4e6"),
                 ("Reflection strip left", (2.6, 16), (-13, -9, 2), 6.0, "#fff1dd"),
                 ("Reflection strip right", (2.6, 16), (13, -9, 2), 5.0, "#ffe2bb"),
                 ("Reflection kicker left", (1.6, 12), (-9, 9, 4), 5.0, "#ffd9a8"),
                 ("Reflection kicker right", (1.6, 12), (9, 9, 4), 5.0, "#ffd9a8"),
                 ("Reflection floor", (22, 6), (0, -10, -7), 0.8, "#c89a5a")):
        name, size, loc, strength, color = spec
        _card(name, size, loc, t, strength, color, coll)


# ------------------------------------------------------------------ materials
def _principled(m):
    return next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None


def handled_metal():
    """Every fully metallic material: gloss variation, a pale edge tint, softened edges."""
    done = []
    for m in bpy.data.materials:
        b = _principled(m) if m.use_nodes else None
        if not b or b.inputs["Metallic"].is_linked or b.inputs["Metallic"].default_value < 0.99:
            continue
        nb = NB(m.node_tree)
        if not b.inputs["Roughness"].is_linked:
            r = b.inputs["Roughness"].default_value
            nz = nb.node("ShaderNodeTexNoise")
            nz.inputs["Scale"].default_value = 5.0
            nz.inputs["Detail"].default_value = 6.0
            nb.link(O(nb.node("ShaderNodeTexCoord"), "Object"), nz.inputs["Vector"])
            nb.link(nb.math("ADD", r * 0.75, nb.math("MULTIPLY", O(nz, "Fac"), r * 0.6)), b.inputs["Roughness"])
        b.inputs["Specular Tint"].default_value = srgb("#fff2d2")
        bev = nb.node("ShaderNodeBevel")
        bev.inputs["Radius"].default_value = 0.006
        bev.samples = 6
        if b.inputs["Normal"].is_linked:
            src = b.inputs["Normal"].links[0].from_node
            if "Normal" in src.inputs and not src.inputs["Normal"].is_linked:
                nb.link(bev.outputs[0], src.inputs["Normal"])
        else:
            nb.link(bev.outputs[0], b.inputs["Normal"])
        done.append(m.name)
    return done


def lacquer(globe_mat):
    """A faint ripple in the clear coat, a little haze in its gloss, and the
    graticule standing proud like inlaid metal."""
    b = _principled(globe_mat)
    nb = NB(globe_mat.node_tree)
    tc = O(nb.node("ShaderNodeTexCoord"), "Object")
    peel = nb.node("ShaderNodeTexNoise")
    peel.inputs["Scale"].default_value = 160.0
    peel.inputs["Detail"].default_value = 2.0
    nb.link(tc, peel.inputs["Vector"])
    cb = nb.node("ShaderNodeBump")
    cb.inputs["Strength"].default_value = 0.05
    nb.link(O(peel, "Fac"), cb.inputs["Height"])
    nb.link(cb.outputs["Normal"], b.inputs["Coat Normal"])
    haze = nb.node("ShaderNodeTexNoise")
    haze.inputs["Scale"].default_value = 2.5
    nb.link(tc, haze.inputs["Vector"])
    nb.link(nb.math("ADD", 0.05, nb.math("MULTIPLY", O(haze, "Fac"), 0.1)), b.inputs["Coat Roughness"])
    mix = next(n for n in globe_mat.node_tree.nodes if n.bl_idname == "ShaderNodeMix")
    gb = nb.node("ShaderNodeBump")
    gb.inputs["Strength"].default_value = 0.7
    gb.inputs["Distance"].default_value = 0.004
    nb.link(mix.inputs[0].links[0].from_socket, gb.inputs["Height"])
    nb.link(gb.outputs["Normal"], b.inputs["Normal"])


# ------------------------------------------------------------------ render
def cycles(scene, samples=128):
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "GPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.01
    c.use_denoising = True
    c.sample_clamp_indirect = 10.0          # fewer fireflies, steadier frames
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.5
    scene.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "AgX - Base Contrast"):
        try:
            scene.view_settings.look = look
            break
        except TypeError:
            pass


def mark_title(objects):
    for o in objects:
        o.pass_index = TITLE_INDEX


def finish(scene):
    """The compositor: AO boost, emitter-only glow, title glow, bloom, lens, vignette, grain."""
    vl = scene.view_layers[0]
    vl.use_pass_ambient_occlusion = True
    vl.use_pass_emit = True
    vl.use_pass_object_index = True
    scene.world.light_settings.distance = 0.5

    tree = bpy.data.node_groups.get("AW Finish") or bpy.data.node_groups.new("AW Finish", "CompositorNodeTree")
    tree.nodes.clear()
    if not any(i.in_out == "OUTPUT" for i in tree.interface.items_tree):
        tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    nb = NB(tree)
    rl = nb.node("CompositorNodeRLayers")
    rl.scene = scene
    img, emit, ao = O(rl, "Image"), O(rl, "Emission"), O(rl, "Ambient Occlusion")

    def mixc(op, a, b, fac=1.0, name=None):
        n = nb.node("ShaderNodeMix", data_type="RGBA", blend_type=op)
        if name:
            n.name = n.label = name
        nb.feed(I(n, "Factor"), fac)
        nb.feed(I(n, "A"), a)
        nb.feed(I(n, "B"), b)
        return O(n, "Result")

    def glow(src, name, **kw):
        n = nb.node("CompositorNodeGlare")
        n.name = n.label = name
        for k, v in kw.items():
            s = I(n, k)
            try:
                s.default_value = v
            except TypeError:
                s.default_value = v.upper().replace(" ", "_")
        nb.link(src, I(n, "Image"))
        return O(n, "Glare")

    # AO boost on everything that doesn't glow: (image - emission) x AO, then the emission back
    base = mixc("SUBTRACT", img, emit)
    occl = mixc("MIX", (1, 1, 1, 1), ao, 0.6, name="AO boost")
    out = mixc("ADD", mixc("MULTIPLY", base, occl), emit)
    # glow comes from emitters only, so the gold stays crisp
    out = mixc("ADD", out, glow(emit, "Emitter bloom", Type="Bloom", Quality="High", Threshold=0.6, Strength=0.6, Size=0.6))
    out = mixc("ADD", out, glow(emit, "Emitter streaks", Type="Streaks", Quality="High", Threshold=4.0, Strength=0.3,
                                Streaks=4, Fade=0.85, **{"Streaks Angle": math.radians(45)}))
    # the title gets its own, controlled glow
    idm = nb.node("CompositorNodeIDMask")
    I(idm, "Index").default_value = TITLE_INDEX
    nb.link(O(rl, "Object Index"), I(idm, "ID value"))
    title = mixc("MULTIPLY", out, O(idm, "Alpha"))
    out = mixc("ADD", out, glow(title, "Title glow", Type="Bloom", Quality="High", Threshold=1.0, Strength=0.28, Size=0.6))
    # a soft photographic bloom on the very brightest points
    out = mixc("ADD", out, glow(out, "Highlight bloom", Type="Bloom", Quality="High", Threshold=1.4, Strength=0.12, Size=0.9))
    # the curtain clouds (clouds.py) render as their own layer and lie over everything,
    # then share the camera finish below (lens, vignette, grain)
    if scene.view_layers.get("Clouds"):
        rlc = nb.node("CompositorNodeRLayers")
        rlc.scene, rlc.layer = scene, "Clouds"
        over = nb.node("CompositorNodeAlphaOver")
        nb.link(out, I(over, "Background"))
        nb.link(O(rlc, "Image"), I(over, "Foreground"))
        out = O(over, "Image")
    lens = nb.node("CompositorNodeLensdist")
    nb.link(out, I(lens, "Image"))
    I(lens, "Dispersion").default_value = 0.01
    out = O(lens, "Image")
    ell = nb.node("CompositorNodeEllipseMask")
    I(ell, "Size").default_value = (1.15, 1.15)
    blur = nb.node("CompositorNodeBlur")
    nb.link(O(ell, "Mask"), I(blur, "Image"))
    try:
        I(blur, "Size").default_value = (420, 420)
    except Exception:
        pass
    out = mixc("MULTIPLY", out, O(blur, "Image"), 0.32, name="Vignette")
    # a fine grain that changes every frame
    t = nb.node("CompositorNodeSceneTime")
    ic = nb.node("CompositorNodeImageCoordinates")
    nb.link(out, I(ic, "Image"))
    nz = nb.node("ShaderNodeTexNoise", noise_dimensions="4D")
    nz.inputs["Scale"].default_value = 0.9
    nz.inputs["Detail"].default_value = 0.0
    nb.link(O(ic, "Pixel"), nz.inputs["Vector"])
    nb.link(O(t, "Frame"), nz.inputs["W"])
    g = nb.math("MULTIPLY", nb.math("SUBTRACT", O(nz, "Fac"), 0.5), 0.03)
    out = mixc("ADD", out, g, 1.0, name="Grain")
    nb.link(out, nb.node("NodeGroupOutput").inputs[0])
    scene.compositing_node_group = tree


def use_gpu():
    """Render on the GPU (a headless, factory-settings Blender defaults to the CPU)."""
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP"):
        try:
            prefs.compute_device_type = kind
            break
        except TypeError:
            pass
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True

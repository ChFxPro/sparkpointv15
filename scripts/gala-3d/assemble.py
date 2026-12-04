"""Build-in and build-out: the loop assembling itself out of the dark, and taking
itself apart again.

One continuous timeline:
    build-in   frames 1 - BUILD .. 0      (6 s: -179 .. 0)
    loop       frames 1 .. LOOP           (20 s: 1 .. 600)
    build-out  frames LOOP + 1 .. LOOP + BUILD   (6 s: 601 .. 780)

Everything in the loop is cyclic, so it keeps moving straight through both
cuts. The build animations are ordinary keyframes on properties that are
constant during the loop; every one of them eases to a stop at the cut, so
build-in -> loop -> (loop ...) -> build-out joins with no visible seam.

Everything is revealed by light rather than faded: stars, then the halo
drawing on, the rays, the globe lit from the dark, the terraces stepping up,
the fleet arriving, then the title, whose gold edge slides out from behind
WORLD as it lights. The build-out is the same, reversed.
"""

import bpy

# (start, end) in seconds within the 6 s build-in; the build-out mirrors them.
BEATS = {
    "stars": (0.0, 1.2),
    "camera": (0.0, 6.0),
    "halo outer": (0.3, 2.3),
    "halo": (0.4, 2.4),
    "halo inner": (0.5, 2.5),
    "rays": (1.0, 3.2),
    "rim": (1.2, 3.0),
    "lights": (1.6, 3.6),
    "coast": (2.2, 3.6),
    "lowland": (2.7, 4.1),
    "highland": (3.2, 4.6),
    "home": (4.2, 5.0),
    "fleet": (3.0, 4.3),          # each vehicle takes 1.3 s; arrivals are spread to finish by FLEET_END
    "title light": (3.8, 5.6),
    "title lift": (3.9, 5.3),     # each title row; 0.15 s apart (A, WORLD, sub-line, rule, byline)
    "gold slide": (4.5, 5.6),     # WORLD's gold layer slides out from behind the ivory to its edge offset
}
FLEET_END = 5.7                   # the last vehicle is in place by here (the build-in is 6 s)
TITLE_STAGGER = 0.15


class Builder:
    def __init__(self, scene, loop, fps, seconds=6.0):
        self.fps = fps
        self.n = int(round(seconds * fps))
        self.seconds = seconds
        self.in0 = 1 - self.n          # first build-in frame
        self.out0 = loop + 1           # first build-out frame
        self.keys = 0

    def frames(self, t0, t1):
        """Build-in and build-out frames for a beat (out mirrors in)."""
        fi = (self.in0 + round(t0 * self.fps), self.in0 + round(t1 * self.fps) - 1)
        fo = (self.out0 + round((self.seconds - t1) * self.fps), self.out0 + round((self.seconds - t0) * self.fps) - 1)
        return fi, fo

    def anim(self, owner, path, on, off, beat, index=-1, shift=0.0):
        """Key `owner.path` from `off` to `on` across the build-in beat, and back in the build-out."""
        t0, t1 = BEATS[beat]
        assert t1 + shift <= self.seconds + 1e-6, f"{beat} runs past the end of the build"
        (a, b), (c, d) = self.frames(t0 + shift, t1 + shift)
        for f, v in ((a, off), (b, on), (c, on), (d, off)):
            self._set(owner, path, v, index)
            owner.keyframe_insert(path, index=index, frame=f)
            self.keys += 1
        self._set(owner, path, on, index)       # the loop's own value, between the builds

    @staticmethod
    def _set(owner, path, v, index):
        if path.startswith("["):
            owner[path[2:-2]] = v
        elif index >= 0:
            getattr(owner, path)[index] = v
        else:
            setattr(owner, path, v)


def _socket_id(mod, name):
    return next(i.identifier for i in mod.node_group.interface.items_tree
                if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.name == name)


def _modifier_input(b, obj, name, on, off, beat, shift=0.0):
    mod = obj.modifiers[0]
    ident = _socket_id(mod, name)
    path = f'modifiers["{mod.name}"]["{ident}"]'
    t0, t1 = BEATS[beat]
    assert t1 + shift <= b.seconds + 1e-6, f"{beat} runs past the end of the build"
    (a, c_), (c, d) = b.frames(t0 + shift, t1 + shift)
    for f, v in ((a, off), (c_, on), (c, on), (d, off)):
        mod[ident] = v
        obj.keyframe_insert(path, frame=f)
        b.keys += 1
    mod[ident] = on


def _strength_socket(mat):
    """The constant that sets an emissive material's strength."""
    nt = mat.node_tree
    em = next(n for n in nt.nodes if n.type == "EMISSION")
    s = em.inputs["Strength"]
    if not s.is_linked:
        return s
    src = s.links[0].from_node                  # a MULTIPLY(..., strength) node
    return next(i for i in src.inputs if not i.is_linked and i.type == "VALUE")


def add(scene, loop, fps, objects, materials, radius, seconds=6.0):
    """Key the build-in and build-out. `objects`/`materials` are dicts of what to animate."""
    b = Builder(scene, loop, fps, seconds)
    ob, R = objects, radius

    # stars fade up out of black
    s = _strength_socket(materials["star"])
    b.anim(s, "default_value", s.default_value, 0.0, "stars")

    # the camera pushes in from further back and settles into the loop's framing
    cam = ob["camera"]
    b.anim(cam, "location", cam.location.y, cam.location.y - 4.5, "camera", index=1)
    dof = cam.data.dof
    b.anim(dof, "focus_distance", dof.focus_distance, dof.focus_distance + 4.5, "camera")

    # the halo rings draw on, from just above the title round to the top
    for name, beat in (("Halo outer", "halo outer"), ("Halo", "halo"), ("Halo inner", "halo inner")):
        _modifier_input(b, ob[name], "Reveal", 1.0, 0.0, beat)

    # the sunburst's rays extend outward
    sb = ob["Sunburst"]
    mod = sb.modifiers[0]
    outer = mod[_socket_id(mod, "Outer")]
    inner = mod[_socket_id(mod, "Inner")]
    _modifier_input(b, sb, "Outer", outer, inner + 0.001, "rays")

    # the globe is lit out of the dark: the rim first (a silhouette), then the rest
    for L in ob["lights"]:
        beat = "rim" if L.name == "Rim" else "lights"
        b.anim(L.data, "energy", L.data.energy, 0.0, beat)
    for m in materials["reflections"]:
        s = _strength_socket(m)
        b.anim(s, "default_value", s.default_value, 0.0, "lights")

    # the terraces step up out of the globe: coast, lowland, highland
    for o, beat, top in ob["terraces"]:
        sunk = (R - 0.03) / (R + top)
        for i in range(3):
            b.anim(o, "scale", 1.0, sunk, beat, index=i)
    for i in range(3):
        b.anim(ob["home"], "delta_scale", 1.0, 0.0, "home", index=i)

    # the fleet arrives one by one, each trail drawing out behind it
    fleet = ob["fleet"]
    stagger = (FLEET_END - BEATS["fleet"][1]) / max(1, len(fleet) - 1)    # every arrival fits inside the build
    for k, o in enumerate(fleet):
        mod = o.modifiers[0]
        for name in ("Vehicle Scale", "Trail Length"):
            v = mod[_socket_id(mod, name)]
            _modifier_input(b, o, name, v, 0.0, "fleet", shift=k * stagger)

    # the title is lit, and each piece lifts gently into place
    for L in ob["title lights"]:
        b.anim(L.data, "energy", L.data.energy, 0.0, "title light")
    for k, row in enumerate(ob["title"]):
        for o in row:
            b.anim(o, "delta_location", 0.0, -0.18, "title lift", index=2, shift=k * TITLE_STAGGER)

    # things that glow on their own wait for their part of the scene to be lit
    for o, beat in ob.get("sparkles", []):
        mod = o.modifiers[0]
        _modifier_input(b, o, "Size", mod[_socket_id(mod, "Size")], 0.0, beat)
    for i in range(3):
        b.anim(ob["title mark"], "delta_scale", 1.0, 0.0, "title light", index=i)
    for s in materials["sweep"]:               # the light sweep across WORLD only shines once it's lit
        b.anim(s, "default_value", s.default_value, 0.0, "title light")

    # WORLD's gap and edge layers start hidden exactly behind the ivory and slide out
    # down-right to its edge offset (location; the lift uses delta_location)
    for layer, hidden in ob.get("title gold", []):       # WORLD's gap line and brass edge
        for i in (0, 2):
            b.anim(layer, "location", layer.location[i], hidden[i], "gold slide", index=i)

    return b

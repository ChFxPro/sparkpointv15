"""Shared helpers for the Gala's Blender scripts (A World of Connections): colour, lon/lat,
a small node-tree builder, Geometry Nodes group scaffolding and looping keyframes."""

import math

import bpy
from mathutils import Vector

TAU = math.tau


def srgb(hex_, a=1.0):
    h = hex_.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, a)


def lonlat(lon, lat, r=1.0):
    lo, la = math.radians(lon), math.radians(lat)
    return Vector((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))) * r


def enabled(s):
    return getattr(s, "enabled", True) and not getattr(s, "is_unavailable", False)


def I(node, name, idx=0):
    return [s for s in node.inputs if (s.name == name or s.identifier == name) and enabled(s)][idx]


def O(node, name, idx=0):
    return [s for s in node.outputs if (s.name == name or s.identifier == name) and enabled(s)][idx]


class NB:
    """Small node-tree builder: values or sockets go anywhere a socket goes."""

    def __init__(self, tree):
        self.t = tree

    def node(self, typ, **props):
        n = self.t.nodes.new(typ)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def feed(self, sock, v):
        if v is None:
            return
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def link(self, a, b):
        self.t.links.new(a, b)

    def math(self, op, a, b=None, c=None):
        n = self.node("ShaderNodeMath", operation=op)
        self.feed(n.inputs[0], a)
        self.feed(n.inputs[1], b)
        self.feed(n.inputs[2], c)
        return n.outputs[0]

    def vmath(self, op, a, b=None, scale=None):
        n = self.node("ShaderNodeVectorMath", operation=op)
        self.feed(n.inputs[0], a)
        self.feed(n.inputs[1], b)
        if scale is not None:
            self.feed(n.inputs[3], scale)
        return O(n, "Value") if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else O(n, "Vector")

    def xyz(self, x=0.0, y=0.0, z=0.0):
        n = self.node("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.feed(n.inputs[i], v)
        return n.outputs[0]

    def sep(self, v):
        n = self.node("ShaderNodeSeparateXYZ")
        self.feed(n.inputs[0], v)
        return n.outputs

    def clamp01(self, v):
        return self.math("MINIMUM", self.math("MAXIMUM", v, 0.0), 1.0)

    def ease(self, x):
        # smoothstep: x*x*(3-2x)
        return self.math("MULTIPLY", self.math("MULTIPLY", x, x), self.math("SUBTRACT", 3.0, self.math("MULTIPLY", x, 2.0)))

    def rand(self, seed, lo=0.0, hi=1.0, ident=None):
        n = self.node("FunctionNodeRandomValue", data_type="FLOAT")
        I(n, "Min").default_value = lo
        I(n, "Max").default_value = hi
        I(n, "Seed").default_value = seed
        if ident is not None:
            self.feed(I(n, "ID"), ident)
        return O(n, "Value")

    def twinkle(self, frame, loop, seed, sharp=24.0):
        """A loop-safe twinkle: each element pulses k times per loop (k whole)."""
        k = self.math("FLOOR", self.rand(seed, 1.0, 4.999))
        ph = self.math("FRACT", self.math("ADD", self.math("MULTIPLY", self.math("DIVIDE", frame, loop), k), self.rand(seed + 7)))
        return self.math("POWER", self.math("MAXIMUM", self.math("SINE", self.math("MULTIPLY", ph, TAU)), 0.0), sharp)

    def group_node(self, tree):
        n = self.node("GeometryNodeGroup")
        n.node_tree = tree
        return n


def new_group(name, ins, outs=(("Geometry", "NodeSocketGeometry", None),), kind="GeometryNodeTree"):
    old = bpy.data.node_groups.get(name)
    if old:
        bpy.data.node_groups.remove(old)
    ng = bpy.data.node_groups.new(name, kind)
    for spec in ins:
        nm, st, default = spec[:3]
        it = ng.interface.new_socket(name=nm, in_out="INPUT", socket_type=st)
        if default is not None:
            it.default_value = default
        if len(spec) > 3 and spec[3] is not None:
            it.min_value, it.max_value = spec[3]
        if len(spec) > 4:
            it.description = spec[4]
    for nm, st, _ in outs:
        ng.interface.new_socket(name=nm, in_out="OUTPUT", socket_type=st)
    try:
        ng.is_modifier = True
    except AttributeError:
        pass
    nb = NB(ng)
    gi = nb.node("NodeGroupInput")
    go = nb.node("NodeGroupOutput")
    return ng, nb, gi, go


def tidy(ng):
    """Lay nodes out left-to-right by link depth so the trees are readable."""
    depth = {n: 0 for n in ng.nodes}
    for _ in range(60):
        changed = False
        for l in ng.links:
            d = depth[l.from_node] + 1
            if depth[l.to_node] < d:
                depth[l.to_node] = d
                changed = True
        if not changed:
            break
    cols = {}
    for n, d in depth.items():
        cols.setdefault(d, []).append(n)
    for d, ns in cols.items():
        for i, n in enumerate(ns):
            n.location = (d * 220, -i * 170)


def set_inputs(mod, values):
    for item in mod.node_group.interface.items_tree:
        if item.item_type == "SOCKET" and item.in_out == "INPUT" and item.name in values:
            mod[item.identifier] = values[item.name]


def fcurves_of(id_data):
    ad = id_data.animation_data
    act = ad.action
    try:
        return list(act.fcurves)
    except AttributeError:
        from bpy_extras import anim_utils
        return list(anim_utils.action_get_channelbag_for_slot(act, ad.action_slot).fcurves)


def keyframes(target, path, keys, index=-1, interp="LINEAR", cycle=True):
    for f, v in keys:
        if index >= 0:
            getattr(target, path)[index] = v
        else:
            setattr(target, path, v)
        target.keyframe_insert(path, index=index, frame=f)
    owner = target.id_data
    for fc in fcurves_of(owner):
        if fc.data_path.endswith(path) and (index < 0 or fc.array_index == index):
            for kp in fc.keyframe_points:
                kp.interpolation = interp
            if cycle and not any(m.type == "CYCLES" for m in fc.modifiers):
                fc.modifiers.new("CYCLES")

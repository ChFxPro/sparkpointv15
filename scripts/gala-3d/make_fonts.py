"""Static font cuts for the 3D lockup (Blender can't set variable-font axes).

Instances Josefin Sans (variable, wght 100-700) at the weights the World of
Connections lockup uses. The source is the brand kit's woff2 files, or the
site's @fontsource-variable/josefin-sans package if the kit isn't there.
Needs fonttools, brotli and skia-pathops:  pip install fonttools brotli skia-pathops

Overlaps are merged as each weight is cut: the variable font draws A, W, R and N
as overlapping shapes, and Blender fills an overlap as a hole (a slice through
the R where its leg meets the bowl).

  python scripts/gala-3d/make_fonts.py <out dir> [<folder with the josefin woff2 files>]
"""

import json
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import OverlapMode, instantiateVariableFont

out = sys.argv[1] if len(sys.argv) > 1 else "output/gala-3d/fonts"
os.makedirs(out, exist_ok=True)
SOURCES = [
    sys.argv[2] if len(sys.argv) > 2 else None,
    os.path.expanduser("~/Code/sparkpoint/Branding/Gala/WorldOfConnections/fonts"),
    "node_modules/@fontsource-variable/josefin-sans/files",
]
base = next(d for d in SOURCES if d and os.path.exists(os.path.join(d, "josefin-sans-latin-wght-normal.woff2")))


metrics = {}


def cut(style, wght, name):
    f = TTFont(os.path.join(base, f"josefin-sans-latin-wght-{style}.woff2"))
    f.flavor = None
    instantiateVariableFont(f, dict(wght=wght), inplace=True, overlap=OverlapMode.REMOVE)
    f.save(os.path.join(out, name))
    # Advance widths (in em) for the capitals and space, so loop.py can track
    # the letters exactly as letter-spacing does in CSS.
    upm, cmap, hmtx = f["head"].unitsPerEm, f.getBestCmap(), f["hmtx"]
    metrics[name] = {"cap": f["OS/2"].sCapHeight / upm,
                     "advance": {c: hmtx[cmap[ord(c)]][0] / upm for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ "}}


cut("normal", 700, "josefin-bold.ttf")             # WORLD
cut("italic", 300, "josefin-light-italic.ttf")     # "A"
cut("normal", 400, "josefin-regular.ttf")          # OF CONNECTIONS
cut("normal", 600, "josefin-semibold.ttf")         # THE SPARKPOINT GALA
with open(os.path.join(out, "metrics.json"), "w") as fh:
    json.dump(metrics, fh, indent=1)
print("fonts from", base, "in", out)

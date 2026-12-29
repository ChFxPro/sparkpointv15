"""Render frames of the World of Connections loop headless, resumably.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        output/gala-3d/world-of-connections-loop.blend -P scripts/gala-3d/render.py -- \
        --out output/gala-3d/frames/loop --frames 1-600 [--samples 64] [--threshold 0.02] \
        [--format png|exr] [--percent 100] [--every 1] [--sequence]

The build-in is --frames=-179-0 and the build-out 601-780 (add --sequence to
number their files from 0001).

Frames already on disk are skipped (and a frame being rendered is held by a
placeholder), so a stopped or crashed run picks up where it left off; run
several copies on one range and they share the work. Frames outside 1-600
are fine: everything in the loop is cyclic. EXR keeps every pass (multilayer,
half float) for re-compositing; PNG is the finished, composited image.

Close the interactive Blender (or set its viewport to Solid) while this runs:
a viewport in Rendered mode competes for the GPU.
"""

import argparse
import os
import re
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import realism  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--frames", default="1-600")
ap.add_argument("--samples", type=int, default=None)
ap.add_argument("--threshold", type=float, default=None)
ap.add_argument("--format", choices=("png", "exr"), default="png")
ap.add_argument("--percent", type=int, default=100)
ap.add_argument("--every", type=int, default=1)
ap.add_argument("--scene", default="World Loop", help='"World Wipe" for the wipe')
ap.add_argument("--engine", choices=("cycles", "eevee"), default="cycles", help="eevee for quick previews")
ap.add_argument("--masters", default=None, help="also save each frame's EXR master (every render pass, for re-compositing) to this folder")
ap.add_argument("--sequence", action="store_true", help="number files 0001, 0002 ... from the first frame (for edit sequences)")
ap.add_argument("--assets", default=None,
                help="folder that relative image paths (the cloud cards: output/gala-3d/cloud-cards/...) are relative to; "
                     "default: the current folder")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

# The cloud cards were added with paths relative to the repo root (not Blender's
# '//' blend-relative form), so they only resolved when Blender was started in
# that folder; on 2026-10-29 one cloud went missing from the build-in that way,
# with only a log line to show for it. Resolve them explicitly, and refuse to
# render with any image in use missing.
missing = []
for im in bpy.data.images:
    if im.source not in ("FILE", "SEQUENCE") or not im.filepath or im.users == 0:
        continue
    if not im.filepath.startswith("//") and not os.path.isabs(im.filepath):
        im.filepath = os.path.join(os.path.abspath(args.assets or os.getcwd()), im.filepath)
    if not os.path.exists(bpy.path.abspath(im.filepath)):
        missing.append(im.filepath)
if missing:
    print(f"AW MISSING IMAGES ({len(missing)}): " + "; ".join(missing[:8]), flush=True)
    sys.exit(2)

sc = bpy.data.scenes[args.scene]
if bpy.context.window:
    bpy.context.window.scene = sc
realism.use_gpu()
if args.engine == "eevee":
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            pass
    sc.eevee.taa_render_samples = args.samples or 16
elif args.samples:
    sc.cycles.samples = args.samples
if args.threshold:
    sc.cycles.adaptive_threshold = args.threshold
r = sc.render
r.resolution_percentage = args.percent


def set_multilayer_exr(ims):
    """Multilayer, half-float, DWAA EXR (Blender 5 calls multilayer a media type)."""
    try:
        ims.media_type = "MULTI_LAYER_IMAGE"
        ims.file_format = "OPEN_EXR"
    except (AttributeError, TypeError):
        ims.file_format = "OPEN_EXR_MULTILAYER"
    ims.color_depth = "16"
    ims.exr_codec = "DWAA"


if args.format == "exr":
    set_multilayer_exr(r.image_settings)
else:
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA" if r.film_transparent else "RGB"
    r.image_settings.color_depth = "8"

m = re.fullmatch(r"(-?\d+)-(-?\d+)", args.frames)
if not m:
    sys.exit(f"--frames must look like 1-600 or -179-0, not {args.frames}")
a, b = int(m.group(1)), int(m.group(2))
out = os.path.abspath(args.out)
os.makedirs(out, exist_ok=True)
ext = ".exr" if args.format == "exr" else ".png"
times = []
for f in range(a, b + 1, args.every):
    num = f - a + 1 if args.sequence else f
    path = os.path.join(out, f"frame_{num:04d}{ext}")
    if os.path.exists(path):
        size, age = os.path.getsize(path), time.time() - os.path.getmtime(path)
        if size > 0 or age < 900:      # done, or another copy is rendering it now
            continue
    open(path, "wb").close()           # placeholder: claims the frame for this copy
    if sc.view_layers.get("Clouds"):   # the curtain clouds only exist in the builds
        sc.view_layers["Clouds"].use = not (1 <= f <= sc.frame_end)
    sc.frame_set(f)
    r.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True, scene=sc.name)
    if args.masters:                    # the same render, every pass, half-float EXR: no extra render time
        ims = r.image_settings
        fmt = (ims.media_type, ims.file_format, ims.color_mode, ims.color_depth)
        set_multilayer_exr(ims)
        os.makedirs(args.masters, exist_ok=True)
        bpy.data.images["Render Result"].save_render(os.path.join(args.masters, f"frame_{num:04d}.exr"), scene=sc)
        ims.media_type, ims.file_format, ims.color_mode, ims.color_depth = fmt
    times.append(time.time() - t)
    left = len(range(f + args.every, b + 1, args.every))
    avg = sum(times) / len(times)
    print(f"AW FRAME {f} {times[-1]:.1f}s  avg {avg:.1f}s  ~{left * avg / 60:.0f} min left", flush=True)
print("AW RENDER DONE", out)

#!/bin/bash
# Render everything for the World of Connections logo loop, then encode the deliverables.
#
#   scripts/gala-3d/render_all.sh "<destination folder>" [blend file]
#
# Freezes a copy of the scene (with its fonts) in <destination>/scene, renders
# from it - loop (1-600), build-in (-179..0), build-out (601-780), wipe (1-45) -
# as PNG plus an EXR master per frame, then encodes into <destination>/delivery:
# ProRes 422 HQ and H.264 for the loop and builds, ProRes 4444 with alpha and a
# matte for the wipe, and the whole build-in -> loop -> build-out sequence.
# Safe to re-run: finished frames are skipped, so it picks up where it stopped.
# Keep the Mac awake and the destination drive connected while it runs.
# The cloud cards are frozen beside the scene too, and a segment stops (rather
# than rendering without them) if any image the scene uses is missing.
# LOOP_FROM=<an earlier run's folder> copies that run's finished loop frames in
# first, so only the builds and the wipe render.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
DEST="${1:?destination folder}"
SRC="${2:-$ROOT/output/gala-3d/world-of-connections-loop.blend}"
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
SAMPLES="${SAMPLES:-64}"
THRESHOLD="${THRESHOLD:-0.02}"

mkdir -p "$DEST/scene" "$DEST/frames" "$DEST/delivery" "$DEST/logs"
SCENE="$DEST/scene/world-of-connections-loop.blend"
if [ ! -f "$SCENE" ]; then
  cp "$SRC" "$SCENE"
  cp -R "$(dirname "$SRC")/fonts" "$DEST/scene/fonts"     # the scene finds its fonts beside it
  git -C "$ROOT" rev-parse --short HEAD > "$DEST/scene/scripts-commit.txt" 2>/dev/null
fi
# The curtain clouds' cards (output/gala-3d/cloud-cards/bank, ~9 GB) are images
# the scene loads by a repo-relative path: freeze a copy beside the scene too.
BANK="$(dirname "$SRC")/cloud-cards/bank"
if [ -d "$BANK" ] && [ ! -d "$DEST/scene/output/gala-3d/cloud-cards/bank" ]; then
  mkdir -p "$DEST/scene/output/gala-3d/cloud-cards"
  rsync -a --exclude _replaced --exclude '*.blend' --exclude '*.blend1' "$BANK/" "$DEST/scene/output/gala-3d/cloud-cards/bank.partial/" \
    && mv "$DEST/scene/output/gala-3d/cloud-cards/bank.partial" "$DEST/scene/output/gala-3d/cloud-cards/bank"
fi
# Reuse an earlier run's finished loop frames (LOOP_FROM=<that run's folder>):
# the loop has no clouds, so cloud changes don't touch it.
if [ -n "${LOOP_FROM:-}" ] && [ ! -d "$DEST/frames/loop" ]; then
  mkdir -p "$DEST/frames/loop"
  cp -Rc "$LOOP_FROM/frames/loop/png" "$LOOP_FROM/frames/loop/exr" "$DEST/frames/loop/" 2>/dev/null \
    || cp -R "$LOOP_FROM/frames/loop/png" "$LOOP_FROM/frames/loop/exr" "$DEST/frames/loop/"
fi

segment() {   # name, scene, frame range, extra render.py args
  local name="$1" scene="$2" frames="$3"; shift 3
  for attempt in 1 2 3; do
    "$BLENDER" -b --factory-startup "$SCENE" -P "$HERE/render.py" -- --scene "$scene" \
      --out "$DEST/frames/$name/png" --masters "$DEST/frames/$name/exr" \
      --frames="$frames" --samples "$SAMPLES" --threshold "$THRESHOLD" --assets "$DEST/scene" "$@" >> "$DEST/logs/$name.log" 2>&1
    if grep -q "AW RENDER DONE" <(tail -n 12 "$DEST/logs/$name.log"); then
      echo "AW SEGMENT DONE $name"; return 0
    fi
    if grep -q "AW MISSING IMAGES" "$DEST/logs/$name.log"; then
      echo "AW SEGMENT FAILED $name: images missing (see logs/$name.log)"; return 1
    fi
    echo "AW SEGMENT RETRY $name (attempt $attempt)"
  done
  echo "AW SEGMENT FAILED $name"; return 1
}

segment loop "World Loop" 1-600
segment build-in "World Loop" -179-0 --sequence
segment build-out "World Loop" 601-780 --sequence
segment wipe "World Wipe" 1-45

# ---- deliverables
F="$DEST/frames"; D="$DEST/delivery"
enc() { ffmpeg -y -loglevel error "$@"; }
for name in loop build-in build-out; do
  [ -f "$F/$name/png/frame_0001.png" ] || continue
  label=$(echo "$name" | sed 's/loop/Loop/; s/build-in/Build-In/; s/build-out/Build-Out/')
  enc -framerate 30 -i "$F/$name/png/frame_%04d.png" -c:v prores_ks -profile:v 3 -pix_fmt yuv422p10le -vendor apl0 \
      "$D/World-of-Connections-$label-1440p30-ProResHQ.mov"
  enc -framerate 30 -i "$F/$name/png/frame_%04d.png" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart \
      "$D/World-of-Connections-$label-1440p30.mp4"
  enc -framerate 30 -i "$F/$name/png/frame_%04d.png" -vf scale=1920:1080:flags=lanczos -c:v libx264 -preset slow -crf 17 \
      -pix_fmt yuv420p -movflags +faststart "$D/World-of-Connections-$label-1080p30.mp4"
done
if [ -f "$F/wipe/png/frame_0001.png" ]; then
  enc -framerate 30 -i "$F/wipe/png/frame_%04d.png" -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le -vendor apl0 \
      "$D/World-of-Connections-Wipe-1440p30-ProRes4444-alpha.mov"
  enc -framerate 30 -i "$F/wipe/png/frame_%04d.png" -vf alphaextract,format=yuv420p -c:v libx264 -crf 12 \
      "$D/World-of-Connections-Wipe-1440p30-matte.mp4"
fi
if [ -f "$D/World-of-Connections-Build-Out-1440p30.mp4" ]; then
  printf "file '%s'\n" "$D/World-of-Connections-Build-In-1440p30.mp4" "$D/World-of-Connections-Loop-1440p30.mp4" \
    "$D/World-of-Connections-Build-Out-1440p30.mp4" > "$DEST/logs/sequence.txt"
  enc -f concat -safe 0 -i "$DEST/logs/sequence.txt" -c copy "$D/World-of-Connections-Sequence-BuildIn-Loop-BuildOut-1440p30.mp4"
fi
echo "AW ALL DONE $DEST"

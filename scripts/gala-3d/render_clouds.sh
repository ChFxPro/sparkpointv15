#!/bin/bash
# Render every cloud's light set for the curtain bank (see clouds.py), one Blender
# run per cloud, from that cloud's own viewpoint in <bank>/plan.json.
#
#   scripts/gala-3d/render_clouds.sh output/gala-3d/cloud-cards/bank
#
# Resumable: a cloud whose basis.json exists is skipped. Each run is retried, since
# Blender 5.1's Metal backend sometimes crashes compiling kernels.
# MAXLONG caps a render's long side (pixels), SAMPLES sets the samples.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
BANK="${1:?bank folder (with plan.json)}"
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
MAXLONG="${MAXLONG:-1280}"
SAMPLES="${SAMPLES:-384}"
mkdir -p "$BANK/logs"

python3 - "$BANK/plan.json" "$MAXLONG" > "$BANK/logs/jobs.txt" <<'EOF'
import json, sys
p = json.load(open(sys.argv[1]))
for c in p["clouds"]:
    print(c["id"], ",".join(str(v) for v in c["eye"]), min(c["long"], int(sys.argv[2])))
EOF

while read -r id eye long; do
  dir="$BANK/hero-cloud-$(printf %02d "$id")"
  if [ -f "$dir/basis.json" ]; then echo "AW CLOUD $id done already"; continue; fi
  for attempt in 1 2 3; do
    start=$(date +%s)
    "$BLENDER" -b --factory-startup -P "$HERE/cloud_heroes.py" -- --out "$BANK" --mode preview --basis \
      --clouds "$id" --eye="$eye" --long "$long" --samples "$SAMPLES" >> "$BANK/logs/cloud-$id.log" 2>&1
    if [ -f "$dir/basis.json" ]; then
      echo "AW CLOUD $id done in $(( $(date +%s) - start ))s (${long}px)"; break
    fi
    echo "AW CLOUD $id retry (attempt $attempt)"
  done
  [ -f "$dir/basis.json" ] || { echo "AW CLOUD $id FAILED"; exit 1; }
done < "$BANK/logs/jobs.txt"
echo "AW CLOUDS ALL DONE $BANK"

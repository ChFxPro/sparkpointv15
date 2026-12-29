#!/bin/bash
# The brass-bar wipe as solid transition clips for the Slides deck.
#
#   scripts/gala-3d/slides_transitions.sh "<render folder>"     (e.g. .../Gala 26/render-2026-11-29)
#
# The Slides player can't show transparent video or play across a slide change,
# so each transition is one solid clip with both pictures built in. The wipe's
# rendered frames (frames/wipe/png, RGBA, 45 frames at 30 fps; the bars cover the
# whole screen on frames 18-27) are laid over <from>-end.png for frames 1-22 and
# <to>-start.png from frame 23, then <to>-start.png holds for 10 minutes (the
# player loops every clip). Nothing is re-rendered: this is compositing and an
# encode, one clip at a time.
#
# Reads  <render>/delivery/plates/<from>-end.png, <to>-start.png  (1920x1080)
# Writes <render>/delivery/slides-transitions/wipe-<from>-to-<to>.mp4 (+ .png poster)
set -eu
R="${1:?render folder}"
W="$R/frames/wipe/png"
P="$R/delivery/plates"
O="$R/delivery/slides-transitions"
HOLD="${HOLD:-600}"     # seconds of still after the wipe
mkdir -p "$O"

PAIRS="departures:greece greece-film:iceland iceland-film:cortona cortona-film:scotland scotland-film:south-africa south-africa-film:more"

for pair in $PAIRS; do
  from="${pair%%:*}" to="${pair##*:}"
  A="$P/$from-end.png" B="$P/$to-start.png"
  [ -f "$A" ] && [ -f "$B" ] || { echo "missing plate for $from -> $to"; exit 1; }
  out="$O/wipe-$from-to-$to"
  # Background: 22 frames of A, then B for the rest of the wipe and the hold.
  # The wipe is laid over it in RGB (straight alpha, as Blender writes PNG),
  # and converted to yuv420p (BT.709) only at the end.
  graph="[0:v]trim=end_frame=22,setpts=PTS-STARTPTS,format=gbrp[a];
         [1:v]format=gbrp[b];
         [a][b]concat=n=2:v=1:a=0[bg];
         [2:v]scale=1920:1080:flags=lanczos,format=gbrap[w];
         [bg][w]overlay=eof_action=pass:format=gbrp,setsar=1[c]"
  # poster: the first frame, lossless, before the yuv420p encode
  ffmpeg -v error -y \
    -loop 1 -framerate 30 -i "$A" \
    -loop 1 -framerate 30 -t "$(echo "$HOLD + 23/30" | bc -l)" -i "$B" \
    -framerate 30 -i "$W/frame_%04d.png" \
    -filter_complex "$graph;[c]split[v0][p];[v0]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];[p]trim=end_frame=1,format=rgb24[poster]" \
    -map "[v]" \
      -c:v libx264 -preset slow -crf 16 -maxrate 10M -bufsize 20M \
      -x264-params keyint=1800:min-keyint=1800:scenecut=0 \
      -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$out.mp4" \
    -map "[poster]" -frames:v 1 -update 1 "$out.png"
  echo "AW CLIP $from -> $to $(du -h "$out.mp4" | cut -f1)"
done
echo "AW TRANSITIONS DONE $O"

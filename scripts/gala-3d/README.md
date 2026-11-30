# A World of Connections: 3D

The SparkPoint Gala's 3D pieces, built in Blender from code: the animated loop with its build-in, build-out and wipe (`loop.py`, below), and an older static model.

The Gala was renamed from An Atlas of Wonders to **A World of Connections** on 2026-10-26. The brand kit (name, lockup, Josefin Sans, colours) is `~/Code/sparkpoint/Branding/Gala/WorldOfConnections/`; its README's "The 3D loop" table is what the loop's title follows.

### The static model (retired with the Atlas name)

`build.py` is the first, static art deco model of the old Atlas of Wonders lockup. It still builds, but it carries the retired name and isn't part of the World of Connections deliverables.

- The lockup's faint globe becomes a brass armillary sphere. Its rings are angled so that, seen from the front, they draw the lockup's circle, its meridian ellipses (rx 64 and 30) and its equator (ry 40).
- "An", ATLAS and "of Wonders" sit on a chamfered night-lacquer cartouche with a brass frame, slung across the globe. ATLAS is ivory enamel with gold sides; the italics are light brass.
- The sparkmark rule and THE SPARKPOINT GALA byline are on the front of a stepped ziggurat plinth, with a brass sunburst on the wall behind.
- The colours came from the old `galaLockup.css`: night `#0b1322`, cream `#f7f1e5`, brass `#d9b56a` and light brass `#f1d9a0`.

## Build

```bash
pip install fonttools brotli
python scripts/gala-3d/make_fonts.py output/gala-3d/fonts
/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/gala-3d/build.py -- output/gala-3d/fonts output/gala-3d
```

Add `--preview` after the output folder for a quick, low-sample render. A full render takes about 6 minutes on a Mac GPU.

The output goes to `output/gala-3d/` (git-ignored):

- `atlas-of-wonders-front.png`, `atlas-of-wonders-three-quarter.png`: 1600×2000 renders (Cycles, AgX)
- `atlas-of-wonders.blend`: the scene, with lights and camera
- `atlas-of-wonders.glb`: the object alone (no wall, floor or sunburst), for web or AR viewers

The byline uses Futura Bold instead of the site's system sans, because a geometric sans suits the deco treatment. The sparkmark is modelled from the official mark's proportions (long cardinal points, short diagonals) and faceted like a cut jewel, with the brand gradient.

## The animated loop

`loop.py` builds the elevated version: a dark lacquer globe with a fine gold graticule and terraced gold continents (coastal shelf, lowland and highland plates with polished edges, traced from `public/assets/events/gala/world-dots.svg` by `terraces.py`), framed by a flat deco halo, with deco liners and airliners under way around it trailing light. The Gala's name sits below the globe as the kit's lockup in 3D, all in Josefin Sans: a light-italic gold "A"; WORLD as three layers (an ivory enamel face, a matte night gap line 0.045em down-right, and a satin-brass edge 0.07em down-right, each a copy set behind the face on the camera's line of sight), with the light sweep crossing it twice a loop; OF CONNECTIONS in widely tracked thin gold caps with a bar each side; the rule as double hairlines, diamond outlines and the faceted sparkmark; and THE SPARKPOINT GALA in Josefin SemiBold (LIVE TRAVEL AUCTION is left off: too small on a projector). Sparkles twinkle on WORLD, fewer on the sub-line. It's 600 frames (20 s at 30 fps), 2560×1440, and loops seamlessly: the globe turns once and every other cycle divides evenly into 600. Final renders are meant for Cycles; EEVEE is for previews.

It needs the Josefin cuts from `make_fonts.py` (four static weights plus `metrics.json`, from the kit's variable font: `python3 scripts/gala-3d/make_fonts.py output/gala-3d/fonts`, needs `pip install fonttools brotli`) plus the dots as lon/lat JSON (`output/gala-3d/world-dots.json`, converted from the SVG). To build it, run it in an open Blender (it adds a **World Loop** scene), or headless:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P scripts/gala-3d/loop.py -- output/gala-3d/fonts output/gala-3d/world-dots.json output/gala-3d/world-of-connections-loop.blend --stills
```

### Geometry Nodes

Everything that moves is driven by node groups, so you control it from each object's modifier panel:

| Group | On | What you control |
| --- | --- | --- |
| **AW Cruise** | each object in *Voyages* (*Cruises* in a scene upgraded live) | Route (a closed curve), Laps per Loop, Phase, Lift, Vehicle (any object, nose +X, up +Z), Vehicle Scale, Bob and Bob Cycles, Sway Degrees and Sway Cycles, Trail Length/Width/Material, Show Route |
| **AW Voyage** | kept in the file, unused | A one-off A-to-B trip that grows in and out. Kept for a moment that wants it |
| **AW Gold Dots** | *Continents* (hidden; the terraces replaced it) | Dot Size, Twinkle Share (how many dots sparkle) |
| **AW Sparkles** | *Title sparkles*, *Wonders sparkles*, *Globe sparkles* | Source object, Density, Size, Float, Sharpness, Seed, Star |
| **AW Deco Ring** | the halo rings | Radius, Band Width, Thickness, Studs, Stud Size |
| **AW Sunburst** | *Sunburst* | Rays, Inner/Outer, Short Ratio, Ray Width, Steps per Loop |
| **AW Starfield** | *Starfield* | Count, Size |

Vehicles are always under way. Each cruise follows a closed route (a curve named *Route: …* in the hidden *Parts* collection, built in `cruises.py` from lon/lat waypoints) at a constant speed. It makes a whole number of laps per loop and never pops in, vanishes or rescales. It goes round behind the world and comes back. Liners sit on the water and rock. Airliners are split evenly between the hemispheres: three wide northern circles out of Brevard (to Rome, Kyoto and Rio) and three near-round southern loops (South Pacific, South Atlantic, Southern Cross), two aircraft each, all at the same pace; the southern loops fly a little lower, so they stay over the globe and clear the title (by at least 100 px at 1440p, checked across the whole loop). To change a route, edit its waypoints in `CRUISES` (or edit the curve itself). To stagger vehicles, change **Phase**.

Loop-safe rules: cruises make whole laps per loop; twinkles pulse a whole number of times per loop; the sunburst turns a whole number of ray-steps.

The vehicles (*Liner*, *Airliner*) live in the hidden *Parts* collection. Edit them there and every voyage updates.

### Build-in, loop, build-out

One continuous timeline (`assemble.py`): the **build-in** is frames −179 to 0 (6 s), the **loop** 1 to 600 (20 s), the **build-out** 601 to 780 (6 s). Everything in the loop is cyclic, so it keeps moving through both cuts, and every build animation eases to a stop at the cut, so build-in → loop × n → build-out joins seamlessly in an edit.

Things are revealed by light rather than faded: the stars come up; the halo rings draw on from just above the title round to the top (the **Reveal** input on *AW Deco Ring*); the rays extend; the globe is lit out of the dark (rim first, then the key lights and the reflection studio); the terraces step up (coast, lowland, highland); Brevard's sparkmark pops on; the fleet arrives one by one, trails drawing out; the title is lit and lifts into place, row by row; and the camera pushes in from 4.5 units back the whole time. The build-out is the same in reverse. The timings are the `BEATS` table at the top of `assemble.py`.

**The Deco doors** (`doors.py`, 2026-11-29) open the build-in before all that: two night-lacquer doors with brass inlay (a double-line border, a sunburst fanning up from the foot of the seam, a split medallion, a stepped crown) fill the frame. A gleam crosses the brass, a gold seam glows down the middle, and the doors part and slide off (1.05–2.75 s) onto the halo drawing on. The build-out closes them over the finished shot and the seam fades to dark. They ride with the camera, only the camera sees them, they have their own lights (the shot's lights skip them), and they're hidden through the loop, so the loop is untouched. They replaced the curtain clouds (`clouds.py`, kept but unused: Jeff dropped them on 2026-11-29). Build them onto a scene without clouds:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup <scene>.before-clouds.blend \
  -P scripts/gala-3d/doors.py -- output/gala-3d/world-of-connections-loop.blend
```

### The wipe

`wipe.py` builds a separate scene, **World Wipe**, in the same file: a V formation of the gold airliners streaks across the frame, lower left to upper right, each pulling a band of brushed gold with a hot light-trail edge. The bands overlap into solid gold, a sparkmark glints in the centre, and the bands' tails sweep off the same way. It's 45 frames (1.5 s), rendered on a transparent background with an orthographic camera; the frame is 100% covered on frames 18–27, so cut between shots at frame 23. Deliver it as ProRes 4444 with alpha, plus a black-and-white matte for tools that don't read alpha:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup output/gala-3d/world-of-connections-loop.blend \
  -P scripts/gala-3d/render.py -- --scene "World Wipe" --out output/gala-3d/frames/wipe --frames 1-45 --samples 64
ffmpeg -framerate 30 -i output/gala-3d/frames/wipe/frame_%04d.png -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le world-of-connections-wipe.mov
ffmpeg -framerate 30 -i output/gala-3d/frames/wipe/frame_%04d.png -vf alphaextract,format=yuv420p -c:v libx264 -crf 12 world-of-connections-wipe-matte.mp4
```

### Checks before any full render

`check_loop.py` runs the two checks that have caught real problems: that the loop truly repeats (the whole evaluated scene at frame 1 against frame 601: transforms, generated geometry, every vehicle, lights and animated values; comparing 600 with 601 only shows the motion is smooth), and that every aircraft clears the title by at least 100 px at 1440p across the loop. It exits non-zero on a failure.

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup output/gala-3d/world-of-connections-loop.blend -P scripts/gala-3d/check_loop.py
```

### Rendering everything

`render_all.sh <destination>` freezes a copy of the scene (with its fonts) in `<destination>/scene`, renders the loop, build-in, build-out and wipe as PNG plus an EXR master per frame (every pass, for re-compositing), and encodes `<destination>/delivery`: ProRes 422 HQ, 1440p and 1080p H.264 for the loop and builds, ProRes 4444 with alpha plus a matte for the wipe, and the full build-in → loop → build-out sequence. It's resumable: re-run the same command and finished frames are skipped. At 64 samples on an M2 Pro the loop takes about 35 s a frame (about 6 hours for 600) and the whole run about 18 MB of PNG + EXR a frame (about 30 GB).

- `LOOP_FROM=<an earlier run's folder>` copies that run's finished loop frames in first, so only the builds and the wipe render (the 2026-10-29 run's loop is final: `NORTHBEND/Sparkpoint/2026/Gala 26/render-2026-10-29`).
- Image files the scene loads (the cloud cards, if a scene has them) are frozen beside it, and `render.py` stops rather than render with one missing.
- Close any interactive Blender first, and keep the Mac awake (`caffeinate`).

### Rendering frames

`render.py` renders any frame range headless and resumably (frames already on disk are skipped), e.g. the build-in:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup output/gala-3d/world-of-connections-loop.blend \
  -P scripts/gala-3d/render.py -- --out output/gala-3d/frames/build-in --frames=-179-0 --sequence --samples 64 --threshold 0.02
```

Rendering: finals are Cycles (GPU, 128 adaptive samples, denoised, motion blur, AgX Medium High Contrast), with the realism pass from `realism.py`:

- a reflection-only studio (*Reflection …* panels in *Stage*): the metal and lacquer reflect them, but the camera never sees them and they light nothing directly
- handled metal on every gold (slight gloss variation, a pale edge tint, softened edges) and a rippled clear coat on the lacquer, with the graticule inlaid proud
- the **AW Finish** compositor: an ambient-occlusion boost (node *AO boost*, 60%) kept off anything that glows, glow from emitters only (*Emitter bloom*, *Emitter streaks*), a controlled *Title glow* (the title objects carry pass index 1), a soft *Highlight bloom*, a little lens fringe, a *Vignette* and an animated *Grain*

A 1440p frame takes about a minute on an M2 Pro. EEVEE is still set up for quick previews; switch the engine to see it (the compositor works with both).

When rendering, close the interactive Blender or set its viewport to Solid or Material Preview: a viewport in Rendered mode competes for the GPU and can slow a render many times over.

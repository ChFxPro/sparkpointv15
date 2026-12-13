# Curtain clouds: where to pick up

Status (2026-10-28): generator works and the look is tuned on clouds 1-3 (preview, ~40 s each).

- Live volumetric clouds (`clouds.py`) are **off by default** — ~22 min/frame at 1440p, and the
  look wasn't approved (too sepia, soft edges). `loop.py` only builds them with `AW_CLOUDS=live`.
- Plan: pre-rendered hero cloud cards. `cloud_heroes.py` generates 6–8 cumulus and renders each
  once on transparency, one light group per light (Back, Moon, Sky), so the builds can place them
  as cards and animate the light by blending layers. Detail: a wide-band SDF (Points to SDF -> mesh -> Mesh to SDF, band 20) so billows (3 scales) and erosion
  can carve; a three-lobe, albedo-0.995 scatter for the deep inner light and silver-lining glow.

Next, when home:
1. (done) Smoke test: `Blender -b --factory-startup -P scripts/gala-3d/cloud_heroes.py -- --out output/gala-3d/cloud-cards --mode preview --clouds 1 --percent 10 --samples 4`
2. Full preview of all clouds, review the look (neutral white edges, cool blue-grey cores, crisp billows).
3. `--mode final` overnight (hours).
4. Rework `clouds.py` to place the rendered cards instead of live volumes.

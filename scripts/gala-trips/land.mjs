// Natural Earth land outlines (public domain), from the world-atlas TopoJSON
// files on jsDelivr, decoded to plain [lon, lat] rings for the map template.
// Coarse (1:110m) draws the world view; fine (1:10m), clipped to the trip's
// region, draws the close-up.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { CACHE, exists } from './lib.mjs';

const SRC = (scale) => `https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-${scale}.json`;

async function topo(scale) {
  const file = join(CACHE, `land-${scale}.json`);
  if (!(await exists(file))) {
    await mkdir(CACHE, { recursive: true });
    const res = await fetch(SRC(scale));
    if (!res.ok) throw new Error(`land-${scale}: ${res.status}`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(await readFile(file, 'utf8'));
}

function rings(t) {
  const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
  const arcs = t.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
  const ring = (idx) => idx.flatMap((i, n) => {
    const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
    return n ? a.slice(1) : a;
  });
  const out = [];
  const walk = (g) => {
    if (g.type === 'GeometryCollection') g.geometries.forEach(walk);
    else if (g.type === 'Polygon') g.arcs.forEach((r) => out.push(ring(r)));
    else if (g.type === 'MultiPolygon') g.arcs.forEach((p) => p.forEach((r) => out.push(ring(r))));
  };
  walk(t.objects.land);
  return out;
}

// Drops points closer than `tol` degrees to the last kept one: 10m detail is
// finer than a dot, and fewer points keeps each frame fast.
const thin = (r, tol) => r.filter((p, i) => { if (!i || i === r.length - 1) return true; const q = thin.last; const keep = !q || Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > tol; if (keep) thin.last = p; return keep; });
const round = (r) => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);

// Natural Earth stores outlines that cross the 180° meridian (Eurasia, Wrangel
// Island, Antarctica) with longitudes jumping from +180 to -180. Drawn flat, each
// jump is a straight edge across the whole world, and the even-odd fill then
// turns a band inside out (65-69°N for Eurasia). So each ring is unwrapped to
// continuous longitudes (the template draws copies at ±360°), and a ring that
// goes all the way round (Antarctica) is closed along its pole.
export function unwrap(r) {
  const out = [r[0].slice()];
  for (let i = 1; i < r.length; i++) {
    let lon = r[i][0];
    const prev = out[i - 1][0];
    while (lon - prev > 180) lon -= 360;
    while (lon - prev < -180) lon += 360;
    out.push([lon, r[i][1]]);
  }
  const drift = out.at(-1)[0] - out[0][0];
  if (Math.abs(drift) > 180) {
    const pole = out.reduce((a, p) => a + p[1], 0) < 0 ? -90 : 90;
    const a = out.at(-1)[0], b = out[0][0];
    out.push([a, pole]);
    // Along the pole in steps of 90° or less, so no edge is longer than 180°.
    const n = Math.ceil(Math.abs(b - a) / 90);
    for (let i = 1; i <= n; i++) out.push([a + ((b - a) * i) / n, pole]);
    out.push(out[0].slice());
  }
  return out;
}

// The build check: no edge may span more than 180° of longitude.
export function checkRings(rings, name) {
  rings.forEach((r, i) => {
    for (let k = 1; k < r.length; k++) {
      if (Math.abs(r[k][0] - r[k - 1][0]) > 180) throw new Error(`land ${name} ring ${i}: an edge spans ${Math.abs(r[k][0] - r[k - 1][0]).toFixed(1)}° of longitude (crosses the 180° meridian unwrapped)`);
    }
  });
}

// Writes land.js (window.LAND_COARSE, window.LAND_FINE). Fine outlines are kept
// only for rings that touch one of `boxes` ([lon0, lat0, lon1, lat1]).
export async function writeLand(file, boxes) {
  const coarse = rings(await topo('110m')).map(unwrap).map(round);
  const fine = rings(await topo('10m')).map(unwrap)
    .filter((r) => r.some(([x, y]) => boxes.some(([lon0, lat0, lon1, lat1]) => [x, x - 360, x + 360].some((xx) => xx >= lon0 && xx <= lon1) && y >= lat0 && y <= lat1)))
    .map((r) => { thin.last = null; return round(thin(r, 0.02)); })
    .filter((r) => r.length > 3);
  checkRings(coarse, 'coarse');
  checkRings(fine, 'fine');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `window.LAND_COARSE=${JSON.stringify(coarse)};\nwindow.LAND_FINE=${JSON.stringify(fine)};\n`);
}

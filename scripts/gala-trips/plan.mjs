// Cuts a promo to its music, without jump cuts. Given a beat map (beatmap.py) and the trip's
// shots, returns the timeline: every shot change on a bar line (or on a beat,
// when bars are long and the music is busy), the title on the first strong
// downbeat, the map's last stop on a downbeat, shorter shots where the music
// lifts and longer holds where it breathes, and the end card on the final hit.
// Pure functions, so a plan can be checked without rendering.

const CAP_MIN = 3.4;   // captions need this long to be read
const STILL_MAX = 7;   // longest hold on a still

const near = (grid, t) => grid.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a), grid[0]);
const after = (grid, t) => grid.find((g) => g >= t - 0.05) ?? grid.at(-1);
const before = (grid, t) => [...grid].reverse().find((g) => g <= t + 0.05) ?? grid[0];

function energyAt(bm, t) {
  const i = Math.max(0, bm.downbeats.findIndex((d, k) => t >= d && t < (bm.downbeats[k + 1] ?? Infinity)));
  return bm.barEnergy[i] ?? 0.5;
}

// Where shots may change: bar lines, plus beats when bars are long.
function cutGrid(bm) {
  if (bm.bar <= 2.8) return bm.downbeats;
  return [...new Set([...bm.downbeats, ...bm.beats.filter((_, i) => i % 2 === 0)])].sort((a, b) => a - b);
}

function hitTime(bm, kind) {
  const min = 1.2, max = kind === 'full' ? 8 : 4;
  const strong = bm.downbeats.find((d, i) => d >= min && d <= max && (bm.barEnergy[i] ?? 0) >= 0.45);
  return strong ?? after(bm.downbeats, min);
}

// The close card comes in on a downbeat 5-7 s before the end; its lockup
// lands on the track's final hit (or on that downbeat when there's no clear hit).
function endCard(bm, D) {
  const F = bm.finalHit && bm.finalHit > D - 9 && bm.finalHit < D - 0.8 ? bm.finalHit : null;
  const start = before(bm.downbeats, Math.min(D - 5, (F ?? D) - 2.2));
  return { start, hit: F };
}

// Map timing (local seconds) for a map shot of length L: camera phases scaled
// to the first stop, stops on beats, the last on the downbeat `hold` bars
// before the end.
export function mapTiming(bm, L, nStops) {
  const holdBars = Math.max(1, Math.ceil(1.5 / bm.bar));
  const last = L - holdBars * bm.bar;
  let k = Math.max(1, Math.round(0.9 / bm.beat));
  while (k > 1 && last - (nStops - 1) * k * bm.beat < 5) k--;
  const stopTimes = Array.from({ length: nStops }, (_, i) => +(last - (nStops - 1 - i) * k * bm.beat).toFixed(3));
  const g = Math.min(1.6, Math.max(0.6, (stopTimes[0] - 0.2) / 6.6));
  return { arcIn: 1.0 * g, arcOut: 4.6 * g, zoomOut: 1.2 * g, zoomWide: 4.4 * g, zoomRegion: 6.6 * g, stopTimes, end: L };
}

// Jeff's no-jump-cut rules (2026-11-10): every source at most once per cut,
// a camera move plays as one shot, slow aerials hold at least AERIAL_MIN (and
// cut on bar lines), stills with a slow push fill any gap, and a shortfall is
// reported rather than covered with repeats.
const AERIAL_MIN = 3.5;
const STILL_STRETCH = 11; // a still may hold this long when footage runs short

export const sourceKey = (s) => s.local?.local ?? s.clip?.commons ?? s.still ?? s.commonsStill ?? s.shows;
export const isAerial = (s) => s.aerial ?? (Boolean(s.local || s.clip) && /aerial|drone|top-down|from the air|from directly above|flying|birds?-eye/i
  .test(`${s.local?.local ?? s.clip?.commons ?? ''} ${s.shows ?? ''}`));

function maxDur(s, stretch = false) {
  return s.frames ? s.frames.count / s.frames.fps - 0.1 : stretch ? STILL_STRETCH : STILL_MAX;
}

// Lays footage into [t0, t1]. Shots keep reel order. Boundaries sit on the cut
// grid (bar lines only next to an aerial). Lengths follow the music within
// each shot's limits. `fills` are stills used only when the footage can't
// cover the span. Returns { shots, report }.
function limits(bm) {
  const aerialMin = Math.max(AERIAL_MIN, bm.bar < 2 ? 2 * bm.bar : bm.bar);
  return {
    lo: (s) => (isAerial(s) ? aerialMin : s.caption ? CAP_MIN : s.frames ? 2.0 : 3.0),
    hi: (s, stretch = false) => Math.max(isAerial(s) ? aerialMin : 2, maxDur(s, stretch)),
    target: (s, t) => (isAerial(s) ? 4.2 + 1.3 * (1 - energyAt(bm, t)) : 5.2 - 2.6 * energyAt(bm, t)),
  };
}

function layFootage(bm, shots, t0, t1, fills = []) {
  const span = t1 - t0;
  const aerialMin = Math.max(AERIAL_MIN, bm.bar < 2 ? 2 * bm.bar : bm.bar);
  const report = { span: +span.toFixed(2), dropped: [], fills: [], shortfall: 0 };
  const lo = (s) => (isAerial(s) ? aerialMin : s.caption ? CAP_MIN : s.frames ? 2.0 : 3.0);
  let stretch = false;
  const hi = (s) => Math.max(lo(s), maxDur(s, stretch));
  const target = (s, t) => (isAerial(s) ? 4.2 + 1.3 * (1 - energyAt(bm, t)) : 5.2 - 2.6 * energyAt(bm, t));
  // Rule 1/4: one window per source in this cut.
  const seen = new Set();
  const pool = [];
  for (const s of shots) {
    const k = sourceKey(s);
    if (seen.has(k)) { report.dropped.push(`${s.shows} (same source as an earlier shot)`); continue; }
    seen.add(k); pool.push(s);
  }
  for (const f of fills) seen.has(sourceKey(f)) || pool.push({ ...f, fill: true });
  // Pace: how many shots the music asks for; captioned and social shots first, fills last.
  const footage = pool.filter((s) => !s.fill);
  const pace = footage.length ? footage.reduce((a, s) => a + target(s, (t0 + t1) / 2), 0) / footage.length : 5;
  let n = Math.max(1, Math.min(footage.length, Math.round(span / pace)));
  const rank = (s) => (s.fill ? -2 : s.caption ? 2 : s.social ? 1 : 0);
  const order = (list) => list.sort((a, b) => pool.indexOf(a) - pool.indexOf(b));
  let chosen = order([...footage].sort((a, b) => rank(b) - rank(a) || pool.indexOf(a) - pool.indexOf(b)).slice(0, n));
  const sumHi = () => chosen.reduce((a, s) => a + hi(s), 0);
  const sumLo = () => chosen.reduce((a, s) => a + lo(s), 0);
  // Not enough footage time: add the remaining footage, then fill stills, then stretch stills.
  for (const s of footage) if (sumHi() < span && !chosen.includes(s)) chosen = order([...chosen, s]);
  for (const s of pool.filter((x) => x.fill)) if (sumHi() < span) { chosen = order([...chosen, s]); report.fills.push(s.shows); }
  if (sumHi() < span) stretch = true;
  if (sumHi() < span) report.shortfall = +(span - sumHi()).toFixed(2);
  // Too many to fit their minimum holds: drop the lowest-ranked, latest first.
  while (chosen.length > 1 && sumLo() > span) {
    const drop = [...chosen].reverse().sort((a, b) => rank(a) - rank(b))[0];
    chosen = chosen.filter((s) => s !== drop);
    report.dropped.push(`${drop.shows} (no room)`);
  }
  // Spread fills so no two stills sit together, when possible.
  chosen = spreadStills(chosen);
  // Ideal lengths from the music, scaled to the span, within limits.
  let d = chosen.map(() => span / chosen.length);
  for (let pass = 0; pass < 6; pass++) {
    let t = t0;
    const ideal = chosen.map((s, i) => { const v = target(s, t + d[i] / 2); t += d[i]; return v; });
    const k = span / ideal.reduce((a, b) => a + b, 0);
    d = ideal.map((v, i) => Math.min(hi(chosen[i]), Math.max(lo(chosen[i]), v * k)));
    for (let r = 0; r < 4; r++) {
      const diff = span - d.reduce((a, b) => a + b, 0);
      if (Math.abs(diff) < 0.05) break;
      const room = chosen.map((s, i) => (diff > 0 ? hi(s) - d[i] : d[i] - lo(s)));
      const total = room.reduce((a, b) => a + Math.max(0, b), 0);
      if (total <= 0) break;
      d = d.map((v, i) => v + Math.sign(diff) * Math.max(0, room[i]) * Math.min(1, Math.abs(diff) / total));
    }
  }
  // Boundaries: bar lines next to an aerial, the full cut grid otherwise.
  const full = cutGrid(bm).filter((g) => g >= t0 - 1e-3 && g <= t1 + 1e-3);
  const bars = bm.downbeats.filter((g) => g >= t0 - 1e-3 && g <= t1 + 1e-3);
  // Choose all boundaries together (dynamic programming over the grid): each
  // shot within [lo, hi], lengths as close as possible to the ideal.
  const bounds = snapAll(chosen, d, t0, t1, (i) => (isAerial(chosen[i]) || isAerial(chosen[i + 1]) ? bars : full), lo, hi);
  if (!bounds) { report.infeasible = true; }
  const B = bounds ?? (() => { const r = [t0]; let t = t0; for (const x of d.slice(0, -1)) r.push((t += x)); return r; })();
  B.push(t1);
  const out = chosen.map((s, i) => {
    const start = B[i], end = B[i + 1];
    // Dissolve where the music is calm, or between two aerials; a hard cut otherwise.
    const x = i === 0 ? 0 : energyAt(bm, start) < 0.5 || (isAerial(s) && isAerial(chosen[i - 1])) ? 0.5 : 0;
    const shot = { ...s, start: start - x / 2, end, fadeIn: x, fadeOut: 0 };
    if (shot.caption && end - start < CAP_MIN) delete shot.caption;
    return shot;
  }).map((s, i, all) => (all[i + 1]?.fadeIn ? { ...s, end: s.end + all[i + 1].fadeIn / 2 } : s));
  report.shots = out.length;
  report.short = out.filter((s) => s.end - s.start - (s.fadeIn ?? 0) / 2 < lo(s) - 0.15).map((s) => s.shows);
  if (report.infeasible && !report.short.length) report.short = [out.at(-1).shows];
  return { shots: out, report };
}

function snapAll(chosen, d, t0, t1, gridFor, lo, hi) {
  const n = chosen.length;
  if (n === 1) return [t0];
  let layer = new Map([[t0, { cost: 0, path: [t0] }]]);
  for (let i = 0; i < n - 1; i++) {
    const next = new Map();
    for (const g of gridFor(i)) {
      if (g <= t0 + 0.5 || g >= t1 - 0.5) continue;
      for (const [p, v] of layer) {
        const len = g - p;
        if (len < lo(chosen[i]) - 0.05 || len > hi(chosen[i]) + 0.05) continue;
        const c = v.cost + (len - d[i]) ** 2;
        if (!next.has(g) || next.get(g).cost > c) next.set(g, { cost: c, path: [...v.path, g] });
      }
    }
    if (!next.size) return null;
    layer = next;
  }
  let best = null;
  for (const [p, v] of layer) {
    const len = t1 - p, last = chosen[n - 1];
    if (len < lo(last) - 0.05 || len > hi(last) + 0.05) continue;
    const c = v.cost + (len - d[n - 1]) ** 2;
    if (!best || c < best.cost) best = { cost: c, path: v.path };
  }
  return best ? best.path : null;
}

function spreadStills(list) {
  const stills = list.filter((s) => s.fill), clips = list.filter((s) => !s.fill);
  if (!stills.length || clips.length < 2) return list;
  const out = [...clips];
  stills.forEach((st, k) => out.splice(Math.min(out.length, Math.round(((k + 1) * (clips.length + k)) / (stills.length + 1))), 0, st));
  return out;
}

// Voiceover (2026-11-11). Lines sit over the shots they're written for: each
// footage line gets its own window of shots, which starts on a bar line (so the
// picture turns with the voice) and is long enough for the line plus air either
// side; the footage inside each window is laid out by layFootage, so every
// no-jump-cut rule still holds. Groups without a line (social cuts, which use
// only the ★ lines) are dropped first when the time runs short.
// Air around each line: from the cut to the first word, and from the last word to the next cut.
// Tighter in the 30 s cuts, which have no room to spare.
export const VO_AIR = { full: { lead: 0.35, tail: 0.6 }, social: { lead: 0.25, tail: 0.35 }, trailer: { lead: 0.3, tail: 0.45 } };
const VO_EDGE = 0.15;        // a line must sit at least this far inside its slot

function layVoiced(bm, groups, t0, t1, fills, air) {
  const L = limits(bm);
  const { lead: VO_LEAD, tail: VO_TAIL } = air;
  const report = { span: +(t1 - t0).toFixed(2), dropped: [], fills: [], shortfall: 0, short: [], voice: [] };
  let gs = groups.map((g) => ({ ...g, need: g.line ? VO_LEAD + g.line.dur + VO_TAIL : 0 }))
    .filter((g) => g.shots.length || (g.line && report.voice.push(`line ${g.line.n}: no shots to sit on`), false));
  // Shots change only on the cut grid, so in a multi-shot group each minimum rounds up to whole grid steps.
  const step = bm.bar <= 2.8 ? bm.bar : bm.bar / 2;
  const onGrid = (x) => Math.ceil((x - 0.05) / step) * step;
  const minOne = (g) => Math.max(g.need, Math.min(...g.shots.map(L.lo)));
  const minAll = (g) => Math.max(g.need, g.shots.reduce((a, s) => a + (g.shots.length > 1 ? onGrid(L.lo(s)) : L.lo(s)), 0));
  const hi = (g) => g.shots.reduce((a, s) => a + L.hi(s, true), 0);
  const inner = bm.downbeats.filter((g) => g > t0 + 0.5 && g < t1 - 0.5);
  // Window boundaries chosen together (dynamic programming over the grid).
  function place(gs, lo, grid, soft = 0) {
    // A window may run past its shots' longest holds by one stretched still when stand-in stills exist.
    const pad = fills.length ? STILL_STRETCH : 0;
    const ok = (g, len) => len >= lo(g) - 0.05 && len <= Math.max(lo(g), hi(g)) + pad + 0.05;
    const natural = gs.map((g) => Math.max(lo(g), g.shots.reduce((a, s) => a + L.target(s, (t0 + t1) / 2), 0)));
    const k = (t1 - t0) / natural.reduce((a, b) => a + b, 0);
    const ideal = natural.map((v, i) => Math.max(lo(gs[i]), v * k));
    if (gs.length === 1) return ok(gs[0], t1 - t0) ? [t0] : null;
    const cuts = grid.filter((g) => g > t0 + 0.5 && g < t1 - 0.5);
    let layer = new Map([[t0, { cost: 0, path: [t0] }]]);
    for (let i = 0; i < gs.length - 1; i++) {
      const next = new Map();
      // A boundary next to a slow aerial stays on a bar line whatever the grid.
      const cand = isAerial(gs[i].shots.at(-1)) || isAerial(gs[i + 1].shots[0]) ? inner : cuts;
      for (const g of cand) for (const [p, v] of layer) {
        if (!ok(gs[i], g - p)) continue;
        const c = v.cost + (g - p - ideal[i]) ** 2 + soft * Math.max(0, minAll(gs[i]) - (g - p)) ** 2;
        if (!next.has(g) || next.get(g).cost > c) next.set(g, { cost: c, path: [...v.path, g] });
      }
      if (!next.size) return null;
      layer = next;
    }
    let best = null;
    for (const [p, v] of layer) {
      if (!ok(gs.at(-1), t1 - p)) continue;
      const c = v.cost + (t1 - p - ideal.at(-1)) ** 2 + soft * Math.max(0, minAll(gs.at(-1)) - (t1 - p)) ** 2;
      if (!best || c < best.cost) best = { ...v, cost: c };
    }
    return best?.path ?? null;
  }
  // Room for every shot, then for one shot per group; bar lines, then beats. If
  // nothing fits, drop the latest group without a line and try again.
  let B = null;
  while (!B) {
    // Every way of sizing and snapping the windows; keep the one that loses the fewest
    // shots once the footage is laid in (bar lines first on a tie).
    const options = [];
    [[minAll, bm.downbeats], [minOne, bm.downbeats], [minAll, cutGrid(bm)], [minOne, cutGrid(bm)], [minAll, bm.beats], [minOne, bm.beats]].forEach(([lo, grid], rank) => {
      if (gs.reduce((a, g) => a + lo(g), 0) > t1 - t0) return;
      for (const soft of [0, 6]) {
        const o = place(gs, lo, grid, soft);
        if (o) { const r = layAll(gs, [...o, t1]).report; options.push({ o, rank, lost: r.dropped.length + 10 * r.short.length }); }
      }
    });
    if (options.length) {
      const best = options.sort((x, y) => x.lost - y.lost || x.rank - y.rank)[0];
      B = best.o;
      if (best.rank >= 2) report.onBeats = true;
    }
    if (B) break;
    const k = gs.map((g) => !g.line).lastIndexOf(true);
    if (k < 0) break;
    report.dropped.push(...gs[k].shots.map((s) => `${s.shows} (no room beside the voice)`));
    gs = gs.filter((_, i) => i !== k);
  }
  if (!B) {
    report.voice.push('the voiced windows could not be placed on the beat grid; spaced evenly instead');
    B = [t0]; const each = (t1 - t0) / gs.length; for (let i = 1; i < gs.length; i++) B.push(t0 + i * each);
  }
  const out = layAll(gs, [...B, t1]);
  report.dropped.push(...out.report.dropped); report.fills.push(...out.report.fills);
  report.shortfall = +out.report.shortfall.toFixed(2); report.short.push(...out.report.short);
  report.shots = out.shots.length;
  return { shots: out.shots, lines: out.lines, report };

  // Lays each group's footage into its window.
  function layAll(gs, B) {
  const report = { dropped: [], fills: [], shortfall: 0, short: [] };
  const shots = [], lines = [];
  let pool = [...fills];
  gs.forEach((g, i) => {
    const a = B[i], b = B[i + 1];
    let set = g.shots, laid = layFootage(bm, set, a, b, pool);
    for (let tries = 0; laid.report.short.length && tries < g.shots.length; tries++) {
      const foot = laid.shots.filter((x) => !x.fill);
      // Lowest priority first (no caption, not a social pick), then the shortest; a captioned
      // shot only when nothing else will fit.
      const pri = (x) => (x.caption ? 2 : x.social ? 1 : 0);
      const bySize = [...foot].sort((x, y) => pri(x) - pri(y) || (x.end - x.start) - (y.end - y.start));
      const victim = bySize.find((x) => !x.caption) ?? bySize[0];
      if (!victim || foot.length < 2) break;
      set = set.filter((x) => x.shows !== victim.shows);
      const again = layFootage(bm, set, a, b, pool);
      again.report.dropped.push(...laid.report.dropped, `${victim.shows} (too little room for its minimum hold)`);
      laid = again;
    }
    // Still squeezed: the best single shot that fits the window on its own.
    if (laid.report.short.length) {
      const rank = (x) => (x.caption ? 2 : x.social ? 1 : 0);
      const alone = g.shots.map((x) => layFootage(bm, [x], a, b, pool)).filter((r) => !r.report.short.length)
        .sort((r1, r2) => rank(r2.shots.find((x) => !x.fill) ?? {}) - rank(r1.shots.find((x) => !x.fill) ?? {}))[0];
      if (alone) {
        const kept = new Set(alone.shots.map((x) => x.shows));
        alone.report.dropped.push(...g.shots.filter((x) => !kept.has(x.shows)).map((x) => `${x.shows} (too little room for its minimum hold)`));
        laid = alone;
      }
    }
    const used = new Set(laid.shots.filter((x) => x.fill).map(sourceKey));
    pool = pool.filter((f) => !used.has(sourceKey(f)));
    report.dropped.push(...laid.report.dropped); report.fills.push(...laid.report.fills);
    report.shortfall += laid.report.shortfall; report.short.push(...laid.report.short);
    shots.push(...laid.shots);
    if (g.line) lines.push({ ...g.line, slot: `shots: ${laid.shots.map((x) => x.shows).join(' / ')}`, slotStart: a, slotEnd: b, start: a + VO_LEAD });
  });
  return { shots, lines, report };
  }
}

// The end card: in on a downbeat, lines on the beats, lockup on the final hit.
export function closeShot(bm) {
  const D = bm.duration;
  const end = endCard(bm, D);
  const closeAt = end.start;
  const lockAt = end.hit ? Math.max(0.2, end.hit - closeAt - 0.55) : 0;
  return { start: closeAt, end: D, fadeIn: 0, fadeOut: 0.8, finalHit: end.hit,
    cues: end.hit ? [lockAt, 0.1, 0.1 + 2 * bm.beat, 0.1 + 4 * bm.beat] : [0, 0.1 + 2 * bm.beat, 0.1 + 4 * bm.beat, 0.1 + 6 * bm.beat] };
}

export function plan(kind, bm, footage, cards, fills = [], vo = null) {
  const D = bm.duration;
  const hit = hitTime(bm, kind);
  const end = endCard(bm, D);
  const closeAt = end.start;
  const factsLen = Math.max(kind === 'full' ? 8.5 : 6.2, vo?.facts ? vo.facts.dur + 1.2 : 0);
  // No facts card (the trailer): the footage runs up to the close.
  let factsAt = cards.facts ? near(bm.downbeats.filter((d) => d < closeAt - 4), closeAt - factsLen) : closeAt;
  // With a voice, the title line starts as the title comes in, and the card holds until it's said.
  const air = VO_AIR[kind] ?? VO_AIR.full;
  const openVo = vo?.open ? Math.max(0.3, hit - 1.7) : null;
  const openEnd = after(bm.downbeats, Math.max(hit + (kind === 'full' ? Math.max(3, 2 * bm.bar) : Math.max(2, bm.bar)), openVo === null ? 0 : openVo + vo.open.dur + air.tail));
  const shots = [];
  shots.push({ ...cards.open, start: 0, end: openEnd, fadeIn: 0, fadeOut: 0, hit,
    cues: [Math.max(0.15, hit - 1.7), Math.max(0.35, hit - 1.0), hit + 0.25] });
  let footStart = openEnd, mapPlan = null;
  if (kind === 'full') {
    const phraseEnds = bm.phrases.filter((p) => p >= openEnd + 9 && p <= openEnd + 15);
    const mapEnd = phraseEnds.length ? near(phraseEnds, openEnd + 12) : near(bm.downbeats.filter((d) => d >= openEnd + 9), openEnd + 12);
    mapPlan = { start: openEnd, end: mapEnd };
    shots.push({ ...cards.map, start: openEnd - 0.25, end: mapEnd, fadeIn: 0.5, fadeOut: 0 });
    footStart = mapEnd;
  }
  // Never squeeze an aerial: if snapping left one under AERIAL_MIN, drop the
  // shortest uncaptioned shot and lay the footage out again.
  let pool = footage, laid = vo ? null : layFootage(bm, pool, footStart, factsAt, fills);
  const lines = [];
  if (vo) {
    const byShows = new Map(footage.map((s) => [s.shows, s]));
    const groups = vo.groups.map((g) => ({ line: g.line, shots: g.shows.map((x) => byShows.get(x)).filter(Boolean) }));
    // If the voiced windows don't fit (or a voiced group loses a shot), give the
    // footage up to a few bars from the facts card, which keeps its minimum.
    const factsMin = Math.max(kind === 'full' ? 6.0 : 4.6, vo.facts ? vo.facts.dur + 1.2 : 0);
    // Clean: every line placed, and nothing dropped except (in the 30 s cuts) shots without a line.
    const clean = (r) => !r.voice.length && !r.short.length && !r.dropped.some((d) => kind === 'full' || !/beside the voice/.test(d));
    let v = layVoiced(bm, groups, footStart, factsAt, fills, air);
    for (const d of bm.downbeats.filter((x) => x > factsAt + 0.05 && x <= closeAt - factsMin + 0.05)) {
      if (clean(v.report)) break;
      const w = layVoiced(bm, groups, footStart, d, fills, air);
      if (clean(w.report) || (!w.report.voice.length && v.report.voice.length)) { v = w; factsAt = d; }
    }
    laid = { shots: v.shots, report: v.report };
    lines.push(...v.lines);
  }
  for (let tries = 0; !vo && laid.report.short.length && tries < 4; tries++) {
    const foot = laid.shots.filter((x) => !x.fill);
    const victim = [...foot].filter((x) => !x.caption).sort((x, y) => (x.end - x.start) - (y.end - y.start))[0];
    if (!victim || foot.length < 2) break;
    pool = pool.filter((x) => x.shows !== victim.shows);
    const again = layFootage(bm, pool, footStart, factsAt, fills);
    again.report.dropped.push(...laid.report.dropped, `${victim.shows} (too little room for its minimum hold)`);
    laid = again;
  }
  shots.push(...laid.shots);
  const beatsAfter = (t0) => bm.beats.filter((b) => b > t0 + 0.6).map((b) => +(b - t0).toFixed(3));
  if (cards.facts) {
    const fb = beatsAfter(factsAt);
    const nh = cards.facts.highlights ?? 3;
    shots.push({ ...cards.facts, start: factsAt - 0.25, end: closeAt, fadeIn: 0.5, fadeOut: 0,
      cues: [0.3, ...Array.from({ length: nh + 1 }, (_, i) => fb[Math.min(fb.length - 1, i * 2)] ?? 1 + i)] });
  }
  const cb = beatsAfter(closeAt).map((b) => b - 0.6);
  shots.push({ ...cards.close, ...closeShot(bm) });
  const changes = shots.slice(1).map((s) => +(s.start + (s.fadeIn ?? 0) / 2).toFixed(3));
  if (vo) {
    if (vo.open) lines.unshift({ ...vo.open, slot: 'title card', slotStart: 0, slotEnd: openEnd, start: openVo });
    if (vo.map && mapPlan) lines.splice(vo.open ? 1 : 0, 0, { ...vo.map, slot: 'map', slotStart: mapPlan.start, slotEnd: mapPlan.end, start: mapPlan.start + 0.8 });
    if (vo.facts) lines.push({ ...vo.facts, slot: 'facts card', slotStart: factsAt, slotEnd: closeAt, start: factsAt + 0.45 });
    if (vo.close) lines.push({ ...vo.close, slot: 'close card', slotStart: closeAt, slotEnd: D, start: closeAt + 0.3 });
    // Every line inside its own slot, so none runs into the next card or shot group.
    for (const l of lines) {
      l.end = l.start + l.dur;
      if (l.start < l.slotStart + VO_EDGE - 1e-3 || l.end > l.slotEnd - VO_EDGE + 1e-3) laid.report.voice.push(`line ${l.n} ("${l.text.slice(0, 30)}…") runs outside the ${l.slot} (${l.start.toFixed(2)}–${l.end.toFixed(2)} s vs ${l.slotStart.toFixed(2)}–${l.slotEnd.toFixed(2)} s)`);
    }
    for (let i = 1; i < lines.length; i++) if (lines[i].start < lines[i - 1].end + 0.2) laid.report.voice.push(`lines ${lines[i - 1].n} and ${lines[i].n} overlap`);
    laid.report.voice ??= [];
  }
  return { shots, duration: D, hit, closeAt, finalHit: end.hit, factsAt, map: mapPlan, changes, report: laid.report, vo: lines };
}

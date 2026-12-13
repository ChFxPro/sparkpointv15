// The voiceover (approved 2026-11-11): one take per trip in the kit's
// trips/_voiceover/, split into its script lines by vo_align.py (recognised
// words matched to VOICEOVER-SCRIPTS.md, cut at the quietest point between
// lines). This module turns those lines into the slots the planner places:
//
//   row 1        the title line, on the title card
//   row 2        the map line, on the map (16:9 only)
//   rows 3..n-2  footage lines, each over its group of reel shots
//                (packs.json trips.<id>.vo.groups: reel indices per line)
//   row n-1      the facts line, on the facts card
//   row n        the shared close, on the close card
//
// The 30 s cuts (9:16, 1:1) use only the ★ lines; their footage groups keep
// the social shots, and groups without a ★ line play unvoiced.
//
//   npm run trips:vo -- [trip ...]   # (re)split the takes; prints a check per line
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists, here, SCRATCH, TRIPS_DIR } from './lib.mjs';

export const VO_DIR = join(SCRATCH, 'vo');
const PY = process.env.GALA_PY || join(SCRATCH, 'pyenv', 'bin', 'python');

export function splitTakes(ids = []) {
  execFileSync(PY, ['-I', join(here, 'vo_align.py'), TRIPS_DIR, VO_DIR, ...ids], { stdio: 'inherit', env: { ...process.env, HF_HUB_OFFLINE: '1' } });
}

export async function voiceFor(trip, pack, kind) {
  if (!pack.vo) return null;
  const file = join(VO_DIR, `${trip.id}.json`);
  if (!(await exists(file))) splitTakes([trip.id]);
  const take = JSON.parse(await readFile(file, 'utf8'));
  if (!take.ok) throw new Error(`${trip.id}: the voiceover take didn't split cleanly into its script lines:\n  ${take.problems.join('\n  ')}`);
  const lines = take.lines.map((l) => ({ n: l.n, text: l.text, star: l.star, file: l.seg.file, dur: l.seg.dur }));
  const foot = lines.slice(2, -2);
  if (foot.length !== pack.vo.groups.length) throw new Error(`${trip.id}: ${foot.length} footage lines in the script but ${pack.vo.groups.length} shot groups in packs.json vo.groups`);
  const use = (l) => (kind === 'full' || l.star ? l : null);
  const groups = pack.vo.groups.map((idx, i) => ({ line: use(foot[i]), shows: idx.map((k) => pack.reel[k].shows) }));
  // Every reel shot in exactly one group, so nothing is silently left out.
  const all = pack.vo.groups.flat();
  const missing = pack.reel.map((_, k) => k).filter((k) => !all.includes(k));
  if (missing.length || new Set(all).size !== all.length) throw new Error(`${trip.id}: vo.groups must use every reel shot once (missing ${missing.join(', ') || 'none'})`);
  return {
    voice: take.source,
    open: use(lines[0]),
    map: kind === 'full' ? lines[1] : null,
    groups,
    facts: use(lines.at(-2)),
    close: use(lines.at(-1)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) splitTakes(process.argv.slice(2));

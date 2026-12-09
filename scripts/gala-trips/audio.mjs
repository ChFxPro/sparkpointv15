// The sound for each cut, mixed onto the silent masters without re-rendering
// the picture:
//
//   npm run trips:audio -- greece          # re-mix one trip's three cuts
//
// Music: Jeff's track in Supp video/_music/<trip>/ when there is one (his
// favourite's filename starts with "1"), otherwise the trip's Commons track in
// packs.json. The track plays from its start and crossfades into its own last
// bars, so every cut ends on the music's real ending rather than a fade.
// Sound effects (any other audio files in that folder) sit low under the shots
// whose descriptions share a word with the file name, or under the whole cut.
// Loudness: -14 LUFS for the 16:9 Gala-screen master, -16 for social.
// Stems (music, effects) are kept per cut so a voiceover can go on top later.
import { readdir, readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { exists, packDir, SCRATCH, writeJson } from './lib.mjs';
import { ffmpeg } from './render.mjs';
import { SUPP } from './video.mjs';

const AUDIO = /\.(wav|mp3|m4a|aac|aif|aiff|flac|ogg)$/i;
const ENVATO = 'Envato Elements, licensed to Jeff Bannister';
const ENDING = 5; // seconds of the track's real ending kept at the end
const XF = 2.5;   // crossfade into that ending

export const CUTS = [
  { layout: '16x9', name: (id) => `${id}-promo-16x9`, lufs: -14 },
  { layout: '9x16', name: (id) => `${id}-promo-30s-9x16`, lufs: -16 },
  { layout: '1x1', name: (id) => `${id}-promo-30s-1x1`, lufs: -16 },
];

async function probe(file) {
  const { execFileSync } = await import('node:child_process');
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}

// Jeff's music and effects for a trip, if any. A track is a file, or an
// Envato download folder holding versions (full, instrumental, 60/30 s edits,
// shorts); loops and stems are ignored. A zip is unpacked into scratch.
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!/^(loops?|stems?)$/i.test(e.name)) out.push(...(await walk(p))); }
    else if (AUDIO.test(e.name) && !/loop|stem/i.test(e.name)) out.push(p);
  }
  return out;
}

const cleanTitle = (n) => n.replace(/^./, (c) => c).replace(/\.(zip|wav|mp3|m4a|aiff?|flac|ogg)$/i, '').replace(/-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-utc$/, '').replace(/^1[\s_-]*/, '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

export async function suppliedAudio(tripId) {
  const dir = join(SUPP, '_music', tripId);
  if (!(await exists(dir))) return { music: null, sfx: [] };
  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => !e.name.startsWith('.') && !/\.download$|\.md$/i.test(e.name));
  const isSfx = (n) => /sfx|ambien|fx[-_ ]|sound[-_ ]?effect/i.test(n);
  const sfx = entries.filter((e) => e.isFile() && AUDIO.test(e.name) && isSfx(e.name)).map((e) => join(dir, e.name));
  const tracks = entries.filter((e) => !isSfx(e.name) && (e.isDirectory() || AUDIO.test(e.name) || /\.zip$/i.test(e.name))).sort((x, y) => x.name.localeCompare(y.name));
  const pick = tracks.find((e) => e.name.startsWith('1')) ?? tracks[0];
  if (!pick) return { music: null, sfx };
  let root = join(dir, pick.name);
  if (/\.zip$/i.test(pick.name)) {
    const to = join(SCRATCH, 'music-unzipped', tripId, pick.name);
    if (!(await exists(to))) { await (await import('node:fs/promises')).mkdir(to, { recursive: true }); (await import('node:child_process')).execFileSync('unzip', ['-q', '-o', root, '-d', to]); }
    root = to;
  }
  const files = pick.isDirectory() || /\.zip$/i.test(pick.name) ? await walk(root) : [root];
  const versions = [];
  // One entry per version, WAV over MP3 when both are there.
  const byStem = new Map();
  for (const f of files) { const k = f.replace(/\.[^.]+$/, ''); if (!byStem.has(k) || /\.wav$/i.test(f)) byStem.set(k, f); }
  for (const f of byStem.values()) versions.push({ file: f, len: await probe(f), name: basename(f).toLowerCase() });
  return { music: { versions, credit: { title: cleanTitle(pick.name), author: 'Envato Elements', license: ENVATO, page: '' } }, sfx };
}

// The version of a supplied track that best fits a cut of `d` seconds: a
// ready-made edit a little longer than the cut, else the full track
// (instrumental first, so a voiceover can sit on top later).
function versionFor(music, d) {
  if (!music.versions) return music;
  const v = music.versions;
  const edit = v.filter((x) => x.len >= d - 1 && x.len <= d + 8).sort((a, b) => a.len - b.len)[0];
  if (edit && d < 50) return { file: edit.file, start: 0 };
  const full = v.filter((x) => x.len >= d).sort((a, b) => (/instrumental/.test(b.name) - /instrumental/.test(a.name)) || (/full|main/.test(b.name) - /full|main/.test(a.name)) || b.len - a.len)[0] ?? v.sort((a, b) => b.len - a.len)[0];
  return { file: full.file, start: 0 };
}

export async function measure(file, target) {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `loudnorm=${target}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  const blocks = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/g);
  if (!blocks) throw new Error(`loudness measure failed for ${file}`);
  return JSON.parse(blocks.at(-1));
}

// A bed of exactly `d` seconds that ends on the track's own ending.
async function bed(music, d, out) {
  const len = await probe(music.file);
  const start = music.start ?? 0;
  if (len - start <= d + 0.5) {
    // Shorter than the cut: play it through and fade the tail.
    await ffmpeg(['-ss', String(start), '-i', music.file, '-af', `apad,atrim=0:${d},afade=t=in:d=1,afade=t=out:st=${Math.max(0, d - 3)}:d=3`, '-ar', '48000', '-ac', '2', out]);
    return;
  }
  const head = d - ENDING + XF;
  await ffmpeg(['-ss', String(start), '-t', String(head), '-i', music.file, '-ss', String(len - ENDING), '-i', music.file, '-filter_complex',
    `[0:a]afade=t=in:d=1[h];[h][1:a]acrossfade=d=${XF}:c1=tri:c2=tri,atrim=0:${d},afade=t=out:st=${d - 1.2}:d=1.2[a]`, '-map', '[a]', '-ar', '48000', '-ac', '2', out]);
}

// Effects under matching shots (word overlap with the shot), else the whole cut, low.
async function sfxBed(sfx, timeline, d, out) {
  if (!sfx.length) return false;
  const words = (s) => new Set(String(s).toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3));
  const inputs = [], parts = [];
  sfx.forEach((file, i) => {
    const w = words(basename(file));
    const shots = timeline.filter((s) => [...words(s.what)].some((x) => w.has(x)));
    const spans = shots.length ? shots.map((s) => [s.start, s.end]) : [[0, d]];
    spans.forEach(([a, b], k) => {
      inputs.push('-stream_loop', '-1', '-i', file);
      const n = inputs.filter((x) => x === '-i').length - 1;
      parts.push(`[${n}:a]atrim=0:${(b - a).toFixed(2)},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, b - a - 0.8).toFixed(2)}:d=0.8,adelay=${Math.round(a * 1000)}|${Math.round(a * 1000)},volume=0.22[s${i}_${k}]`);
    });
  });
  const labels = parts.map((p) => p.slice(p.lastIndexOf('['))).join('');
  await ffmpeg([...inputs, '-filter_complex', `${parts.join(';')};${labels}amix=inputs=${parts.length}:normalize=0,apad,atrim=0:${d}[a]`, '-map', '[a]', '-ar', '48000', '-ac', '2', out]);
  return true;
}

// Voiceover (2026-11-11). The music (and effects) dip DUCK_DB under each line on
// a smooth gain curve keyed to where the lines are placed: down over DUCK_ATTACK
// before the first word, back up over DUCK_RELEASE after the last, with lines
// closer than DUCK_JOIN treated as one so the music doesn't bob between them.
// The voice gets a high-pass and gentle 2:1 compression only, and sits
// VOICE_OVER_MUSIC dB above the undipped music before the cut's loudness pass.
export const DUCK_DB = 9, DUCK_ATTACK = 0.3, DUCK_RELEASE = 0.7, DUCK_JOIN = 1.2, VOICE_OVER_MUSIC = 1;
const SR = 48000;

export async function duckCurve(lines, d, out) {
  const spans = [];
  for (const l of [...lines].sort((a, b) => a.start - b.start)) {
    const last = spans.at(-1);
    if (last && l.start - last[1] < DUCK_JOIN) last[1] = Math.max(last[1], l.end); else spans.push([l.start, l.end]);
  }
  const n = Math.ceil(d * SR), g = new Float32Array(n), depth = 10 ** (-DUCK_DB / 20);
  const smooth = (x) => x * x * (3 - 2 * x); // ease in and out
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let w = 0;
    for (const [a, b] of spans) {
      const up = t < a ? (t - (a - DUCK_ATTACK)) / DUCK_ATTACK : t > b ? ((b + DUCK_RELEASE) - t) / DUCK_RELEASE : 1;
      w = Math.max(w, Math.min(1, Math.max(0, up)));
    }
    g[i] = 1 - (1 - depth) * smooth(w);
  }
  const raw = `${out}.f32`;
  await (await import('node:fs/promises')).writeFile(raw, Buffer.from(g.buffer));
  await ffmpeg(['-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw, '-c:a', 'pcm_f32le', out]);
  await (await import('node:fs/promises')).rm(raw, { force: true });
}

export async function voiceTrack(lines, d, out) {
  const inputs = [], parts = [];
  lines.forEach((l, i) => {
    inputs.push('-i', l.file);
    const ms = Math.round(l.start * 1000);
    parts.push(`[${i}:a]aresample=${SR},highpass=f=80,acompressor=threshold=-22dB:ratio=2:attack=15:release=220:makeup=1,adelay=${ms}|${ms},pan=stereo|c0=c0|c1=c0[v${i}]`);
  });
  await ffmpeg([...inputs, '-filter_complex', `${parts.join(';')};${lines.map((_, i) => `[v${i}]`).join('')}amix=inputs=${lines.length}:normalize=0,apad,atrim=0:${d}[a]`, '-map', '[a]', '-ar', String(SR), '-c:a', 'pcm_f32le', out]);
}

export async function mixTrip(trip, commonsMusic, score = null, only = null) {
  const supplied = await suppliedAudio(trip.id);
  // With a score, each cut already has its own music (edit or phrase-line cut), and the picture was cut to it.
  const music = score ? { credit: { title: score.title, author: 'Envato Elements', license: ENVATO, page: '' } } : supplied.music ?? commonsMusic;
  if (!music) { console.warn(`${trip.id}: no music; silent masters only`); return null; }
  const stems = join(SCRATCH, 'stems', trip.id);
  for (const cut of CUTS.filter((c) => !only || only.includes(c.layout))) {
    const silent = packDir(trip.id, 'video', `${cut.name(trip.id)}-silent.mp4`);
    if (!(await exists(silent))) continue;
    const d = await probe(silent);
    const tlFile = join(SCRATCH, 'timelines', `${trip.id}-${cut.layout}.json`);
    const timeline = (await exists(tlFile)) ? JSON.parse(await readFile(tlFile, 'utf8')) : [];
    const mBed = join(stems, `${cut.layout}-music.wav`), fBed = join(stems, `${cut.layout}-sfx.wav`);
    await (await import('node:fs/promises')).mkdir(stems, { recursive: true });
    const chosen = score ? { file: score.cuts[cut.layout].file } : versionFor(music, d);
    if (score) await ffmpeg(['-i', chosen.file, '-af', `apad,atrim=0:${d},afade=t=out:st=${Math.max(0, d - 0.25)}:d=0.25`, '-ar', '48000', '-ac', '2', mBed]);
    else await bed(chosen, d, mBed);
    const hasSfx = await sfxBed(supplied.sfx, timeline, d, fBed);
    // Mix down, then two-pass loudness normalisation (measure, then apply linearly).
    const mixWav = join(stems, `${cut.layout}-mix.wav`);
    const editFile = packDir(trip.id, 'video', `edit-${cut.layout}.json`);
    const vo = (await exists(editFile)) ? JSON.parse(await readFile(editFile, 'utf8')).vo ?? [] : [];
    if (!vo.length) {
      await ffmpeg(['-i', mBed, ...(hasSfx ? ['-i', fBed] : []), '-filter_complex', hasSfx ? '[0:a][1:a]amix=inputs=2:normalize=0[a]' : '[0:a]anull[a]', '-map', '[a]', mixWav]);
    } else {
      // Bed (music + effects), the voice set against it, the dip curve, then the mix.
      const bedWav = join(stems, `${cut.layout}-bed.wav`), vWav = join(stems, `${cut.layout}-voice.wav`), env = join(stems, `${cut.layout}-duck.wav`);
      await ffmpeg(['-i', mBed, ...(hasSfx ? ['-i', fBed] : []), '-filter_complex', hasSfx ? '[0:a][1:a]amix=inputs=2:normalize=0[a]' : '[0:a]anull[a]', '-map', '[a]', '-c:a', 'pcm_f32le', bedWav]);
      await voiceTrack(vo, d, vWav);
      const lb = Number((await measure(bedWav, 'I=-16')).input_i), lv = Number((await measure(vWav, 'I=-16')).input_i);
      const gain = lb + VOICE_OVER_MUSIC - lv;
      await duckCurve(vo, d, env);
      await ffmpeg(['-i', bedWav, '-i', env, '-i', vWav, '-filter_complex',
        `[1:a]pan=stereo|c0=c0|c1=c0[e];[0:a][e]amultiply[b];[2:a]volume=${gain.toFixed(2)}dB[v];[b][v]amix=inputs=2:normalize=0[a]`, '-map', '[a]', '-c:a', 'pcm_f32le', mixWav]);
      console.log(`${trip.id}: voice ${cut.layout}: ${vo.length} lines, music ${lb.toFixed(1)} LUFS, voice set ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB, music dips ${DUCK_DB} dB under it`);
    }
    const target = `I=${cut.lufs}:TP=-1.5:LRA=11`;
    const m = await measure(mixWav, target);
    await ffmpeg(['-i', silent, '-i', mixWav, '-filter_complex',
      `[1:a]loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000[a]`,
      '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', packDir(trip.id, 'video', `${cut.name(trip.id)}.mp4`)]);
    console.log(`${trip.id}: audio ${cut.layout} (${cut.lufs} LUFS, ${basename(chosen.file)}${hasSfx ? ', with effects' : ''})`);
  }
  // Record the music (and effects) used, for LICENSES.md and captions.md.
  const srcFile = packDir(trip.id, 'video', 'sources.json');
  if (await exists(srcFile)) {
    const src = JSON.parse(await readFile(srcFile, 'utf8'));
    src.music = music.credit;
    src.sfx = supplied.sfx.map((f) => ({ title: basename(f), license: ENVATO }));
    await writeJson(srcFile, src);
  }
  return music.credit;
}

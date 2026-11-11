// The trailer for all eight trips (Jeff, 2026-11-11): about a minute, 16:9 1080p
// plus a 720p web version, captions and a 600x338 play-button poster for email.
//
//   node scripts/gala-trips/trailer.mjs            # build everything
//   node scripts/gala-trips/trailer.mjs --dry      # plan only (prints the shot list)
//
// Open: the World of Connections title card (no voice). Then the eight trips in
// Connection order, each over its strongest shots from its own reel, with its
// title line from its approved take ("Connection one. Greece, and the Greek
// Islands." ...), so Katherine and Cassius alternate. Close: the shared close card
// with the shared close line. No map. One music track (packs.json trailer.music),
// cut to length at phrase lines; the picture is cut to it by plan.mjs, so the
// no-jump-cut rules and bar-line cuts hold, and no clip appears twice.
// Output: <trips>/_trailer/.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists, here, loadTrips, SCRATCH, TRIPS_DIR, writeJson } from './lib.mjs';
import { ffmpeg, launch, open, renderVideo } from './render.mjs';
import { lookAlikes, move, prepareShots, SUPP } from './video.mjs';
import { plan, sourceKey } from './plan.mjs';
import { VO_DIR } from './voice.mjs';
import { duckCurve, measure, voiceTrack, VOICE_OVER_MUSIC, DUCK_DB } from './audio.mjs';

// _trailer/web/ is what the site imports (web MP4, its .vtt, the page poster, edit.json);
// _trailer/email/ holds the play-button posters for the newsletter; the master stays in _trailer/.
const OUT = join(TRIPS_DIR, '_trailer');
const WEB = join(OUT, 'web'), EMAIL = join(OUT, 'email');
const WORK = join(SCRATCH, 'trailer');
const PY = process.env.GALA_PY || join(SCRATCH, 'pyenv', 'bin', 'python');
const WHEN = 'Friday, December 11, 2026 · Connestee Falls';
const FPS = 30;
const dry = process.argv.includes('--dry');
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const size = async (f) => (await import('node:fs/promises')).stat(f).then((s) => s.size);
const ts = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = (t % 60).toFixed(3).padStart(6, '0'); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s}`; };

const config = JSON.parse(await readFile(join(here, 'packs.json'), 'utf8'));
const T = config.trailer;
const { trips } = await loadTrips();
const order = [...trips].sort((a, b) => Number(a.connection) - Number(b.connection));

// The music, cut to length at phrase lines, and its beat map.
await mkdir(WORK, { recursive: true });
const track = join(SUPP, '_music', T.music.trip, T.music.track);
const bedFile = join(WORK, 'music.wav'), bmFile = join(WORK, 'beatmap.json');
execFileSync(PY, [join(here, 'beatmap.py'), 'splice', track, String(process.env.TRAILER_TARGET || T.target), bedFile, bmFile], { stdio: ['ignore', 'ignore', 'inherit'] });
const bm = JSON.parse(await readFile(bmFile, 'utf8'));

// Each trip's picks, from its own prepared reel. Names are prefixed with the trip so they're unique.
const footage = [], groups = [];
for (const trip of order) {
  const pack = config.trips[trip.id];
  const take = JSON.parse(await readFile(join(VO_DIR, `${trip.id}.json`), 'utf8'));
  if (!take.ok) throw new Error(`${trip.id}: its voiceover take didn't split cleanly`);
  const prepared = await prepareShots(trip, pack);
  const n = String(trip.connection).padStart(2, '0');
  const shows = [];
  for (const [k, name] of T.picks[trip.id].entries()) {
    const s = prepared.shots.find((x) => x.shows === name);
    if (!s) throw new Error(`trailer: ${trip.id} has no shot "${name}"`);
    const shot = { ...s, shows: `${trip.id}: ${name}`, corner: `Connection ${n} · ${trip.name}`,
      move: s.frames ? move('still', s.fx ?? 0.5) : move(s.move, s.fx ?? 0.5, s.fy ?? 0.5) };
    // The trip's name on its first shot; no other burned-in captions.
    if (k === 0) shot.caption = [`Connection ${n}`, trip.name]; else delete shot.caption;
    footage.push(shot); shows.push(shot.shows);
  }
  const l = take.lines[0];
  groups.push({ line: { n: Number(trip.connection), text: l.text, star: true, file: l.seg.file, dur: l.seg.dur, trip: trip.id }, shows });
}
const closeTake = JSON.parse(await readFile(join(VO_DIR, `${T.closeVoice}.json`), 'utf8')).lines.at(-1);
const vo = { open: null, map: null, groups, facts: null,
  close: { n: 9, text: closeTake.text, star: true, file: closeTake.seg.file, dur: closeTake.seg.dur } };

const cards = { open: { card: 'title', shade: 'night', move: move('still') }, facts: null, close: { card: 'close', shade: 'night' } };
let p = plan('trailer', bm, footage, cards, [], vo);
// Look-alikes: swap with the next shot inside the same trip and re-plan.
let alike = await lookAlikes(p.shots);
for (let tries = 0; alike.length && tries < 4; tries++) {
  const g = groups.find((x) => x.shows.includes(alike[0].to));
  const i = g ? g.shows.indexOf(alike[0].to) : -1;
  if (!g || i < 0 || i >= g.shows.length - 1) break;
  [g.shows[i], g.shows[i + 1]] = [g.shows[i + 1], g.shows[i]];
  p = plan('trailer', bm, footage, cards, [], vo);
  alike = await lookAlikes(p.shots);
}
p.report.lookAlikes = alike;
const keys = p.shots.filter((s) => !s.card).map(sourceKey);
if (new Set(keys).size !== keys.length) throw new Error('trailer: a clip appears twice');
if (p.report.voice?.length) throw new Error(`trailer: voice placement:\n  ${p.report.voice.join('\n  ')}`);

const edit = { duration: p.duration, closeAt: p.closeAt, finalHit: p.finalHit, changes: p.changes, report: p.report, music: T.music,
  shots: p.shots.map((s) => ({ start: +s.start.toFixed(3), end: +s.end.toFixed(3), fadeIn: s.fadeIn, what: s.card ?? s.shows, trip: s.card ? null : s.shows.split(': ')[0],
    source: s.card ? null : sourceKey(s), window: s.local ? [s.local.at, s.local.dur] : s.clip ? [s.clip.at, s.clip.dur] : null })),
  vo: p.vo.map((l) => ({ n: l.n, star: true, text: l.text, start: +l.start.toFixed(3), end: +l.end.toFixed(3), dur: l.dur, file: l.file, slot: l.slot })) };
await mkdir(WEB, { recursive: true }); await mkdir(EMAIL, { recursive: true });
await writeJson(join(WEB, 'edit.json'), edit);
console.log(`trailer: ${p.duration.toFixed(1)} s, ${p.shots.filter((s) => !s.card).length} shots; dropped ${JSON.stringify(p.report.dropped)}; look-alikes ${alike.length}`);
for (const s of edit.shots) console.log(`  ${s.start.toFixed(2).padStart(6)}–${s.end.toFixed(2).padStart(6)}  ${s.what}`);
for (const l of edit.vo) console.log(`  VO ${String(l.n).padStart(2)} ${l.start.toFixed(2)}–${l.end.toFixed(2)}  ${l.text}`);
if (dry) process.exit(0);
const posterOnly = process.argv.includes('--poster-only');

// Picture.
const silent = join(OUT, 'gala-trips-trailer-16x9-silent.mp4');
if (!posterOnly) {
const browser = await launch();
try {
  await renderVideo(browser, 'reel.html', { width: 1920, height: 1080, global: 'REEL', data: {
    W: 1920, H: 1080, layout: '16x9', xfade: 0, duration: p.duration, shots: p.shots, price: null,
    trip: { connection: '', name: 'A World of Connections', line: '', facts: [], highlights: [] },
    closeLine: 'Choose your trip at the Gala', when: WHEN, titleLine: 'Eight connections · Friday, December 11',
  } }, silent, { duration: p.duration, fps: FPS, crf: 17, bitrate: '14M', maxrate: '20M', scratch: join(WORK, 'render') });
} finally { await browser.close(); }

// Sound: the music dips under the voice exactly as in the trip films, then -14 LUFS.
const D = dur(silent);
const music = join(WORK, 'music-bed.wav'), vWav = join(WORK, 'voice.wav'), env = join(WORK, 'duck.wav'), mix = join(WORK, 'mix.wav');
await ffmpeg(['-i', bedFile, '-af', `apad,atrim=0:${D},afade=t=out:st=${Math.max(0, D - 0.25)}:d=0.25`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le', music]);
await voiceTrack(edit.vo, D, vWav);
const lb = Number((await measure(music, 'I=-16')).input_i), lv = Number((await measure(vWav, 'I=-16')).input_i);
const gain = lb + VOICE_OVER_MUSIC - lv;
await duckCurve(edit.vo, D, env);
await ffmpeg(['-i', music, '-i', env, '-i', vWav, '-filter_complex',
  `[1:a]pan=stereo|c0=c0|c1=c0[e];[0:a][e]amultiply[b];[2:a]volume=${gain.toFixed(2)}dB[v];[b][v]amix=inputs=2:normalize=0[a]`, '-map', '[a]', '-c:a', 'pcm_f32le', mix]);
const target = 'I=-14:TP=-1.5:LRA=11';
const m = await measure(mix, target);
const master = join(OUT, 'gala-trips-trailer-16x9.mp4');
await ffmpeg(['-i', silent, '-i', mix, '-filter_complex',
  `[1:a]loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000[a]`,
  '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', master]);
console.log(`trailer: mixed (music ${lb.toFixed(1)} LUFS, voice set ${gain.toFixed(1)} dB, music dips ${DUCK_DB} dB under it, -14 LUFS)`);

// Web version and captions (the script's own words, timed to the lines).
const web = join(WEB, 'gala-trips-trailer-16x9-web.mp4');
await ffmpeg(['-i', master, '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '3000k', '-maxrate', '4000k', '-bufsize', '6000k',
  '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', web]);
const vtt = web.replace(/\.mp4$/, '.vtt');
await writeFile(vtt, 'WEBVTT\n\n' + edit.vo.map((l, i) => `${i + 1}\n${ts(l.start)} --> ${ts(Math.min(l.end + 0.25, (edit.vo[i + 1]?.start ?? Infinity) - 0.05, D))}\n${l.text}\n`).join('\n'));
}

// The email poster: a frame from the trailer under the lockup, a brass play button and "Watch the trailer".
// The poster's photo comes from the shot's own clean frames (no corner label or caption).
const pick = p.shots.find((s) => s.shows === T.posterShot) ?? p.shots.find((s) => s.frames);
const { fileURLToPath } = await import('node:url');
const still = fileURLToPath(pick.frames.pattern.replace('%05d', String(Math.max(1, Math.round(pick.frames.count * 0.4))).padStart(5, '0')));
const b2 = await launch();
try {
  const page = await b2.newPage();
  const img = (await import('node:url')).pathToFileURL(still).href;
  // Email: 600x338 with the play button (and a 1200x676 copy for sharp screens).
  await open(page, 'poster.html', { width: 600, height: 338, scale: 2, global: 'POSTER', data: { image: img } });
  const big = join(WORK, 'poster@2x.png');
  await page.screenshot({ path: big });
  const poster = join(EMAIL, 'gala-trips-trailer-email-poster-600x338.jpg');
  await ffmpeg(['-i', big, '-vf', 'scale=600:338:flags=area', '-q:v', '3', poster]);
  await ffmpeg(['-i', big, '-vf', 'scale=1200:676:flags=area', '-q:v', '3', poster.replace('600x338', '1200x676')]);
  // Page: 1280x720 WebP, no button (the player has its own).
  await open(page, 'poster.html', { width: 600, height: 338, scale: 2.4, global: 'POSTER', data: { image: img, page: true } });
  const pg = join(WORK, 'poster-page.png');
  await page.screenshot({ path: pg });
  const scaled = join(WORK, 'poster-page-1280.png');
  await ffmpeg(['-i', pg, '-vf', 'scale=1280:720:flags=area', scaled]);
  execFileSync('cwebp', ['-quiet', '-q', '82', scaled, '-o', join(WEB, 'gala-trips-trailer-16x9-poster.webp')]);
} finally { await b2.close(); }

const files = [join(OUT, 'gala-trips-trailer-16x9.mp4'), join(WEB, 'gala-trips-trailer-16x9-web.mp4'), join(WEB, 'gala-trips-trailer-16x9-web.vtt'), join(WEB, 'gala-trips-trailer-16x9-poster.webp'), join(WEB, 'edit.json'), join(EMAIL, 'gala-trips-trailer-email-poster-600x338.jpg'), join(EMAIL, 'gala-trips-trailer-email-poster-1200x676.jpg')];
for (const f of files) if (!(await exists(f))) throw new Error(`trailer: ${f} missing`);
if ((await size(join(WEB, 'gala-trips-trailer-16x9-web.mp4'))) > 40 * 1048576) throw new Error('trailer web film over 40 MB');
if ((await size(join(WEB, 'gala-trips-trailer-16x9-poster.webp'))) > 600 * 1024) throw new Error('trailer page poster over 600 KB');
for (const f of files) console.log(`  ${f.split('/').pop()}  ${((await size(f)) / 1048576).toFixed(1)} MB`);
await rm(join(WORK, 'render'), { recursive: true, force: true });

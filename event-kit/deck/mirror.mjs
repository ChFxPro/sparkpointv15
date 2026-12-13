// npm run event -- deck mirror <id> --project <dir> --assets <dir> [--media <json>] [--out <dir>]
//
// Builds the offline copy of the event's Slides deck: one folder that plays from
// disk in Chrome with no internet (index.html + assets/). The Slides deck stays
// the one primary deck; rebuild this whenever it changes, never edit it by hand.
//
// --project  the deck's project/ files as downloaded (deck.json, deck.css, slides/*.html)
// --assets   every picture and clip the deck uses, each named <blob id>.<ext>
// --media    full-quality replacements, blob id -> local file (default
//            events/<id>/deck/media.json when it exists): the Slides copies of
//            long films are squeezed under 20 MB; the show plays these.
// --out      default output/events/<id>/show-offline/
//
// Then: npm run event -- deck sheet <id> screenshots every slide from disk.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { ROOT, KIT, eventDir, loadEvent } from '../lib/load.mjs';

export function fontArg(ev) {
  const f = ev.fonts.display;
  if (!f.package) return null;
  const slug = f.package.split('/').pop();
  const dir = join(ROOT, 'node_modules', f.package, 'files');
  const normal = join(dir, `${slug}-latin-wght-normal.woff2`);
  const italic = join(dir, `${slug}-latin-wght-italic.woff2`);
  if (!existsSync(normal)) throw new Error(`No variable font file at ${relative(ROOT, normal)}; run npm install`);
  return `${f.family}=${normal}${existsSync(italic) ? `,${italic}` : ''}`;
}

export function mirrorOut(id) {
  return join(ROOT, 'output', 'events', id, 'show-offline');
}

export async function mirror(id, flags) {
  const ev = loadEvent(id);
  if (!flags.project || !flags.assets) throw new Error('deck mirror needs --project <dir> and --assets <dir> (a download of the Slides deck)');
  const media = flags.media ?? (existsSync(join(eventDir(id), 'deck', 'media.json')) ? join(eventDir(id), 'deck', 'media.json') : null);
  const out = resolve(flags.out ?? mirrorOut(id));
  const args = [
    join(KIT, 'deck', 'build.py'),
    '--project', resolve(flags.project),
    '--assets', resolve(flags.assets),
    '--out', out,
    '--help-title', `${ev.name.full}: offline show`,
    '--accent', ev.deck?.accent ?? ev.derived.colors.accent,
    '--locked', ev.deck?.lockedSlide ?? 'preshow',
  ];
  const font = fontArg(ev);
  if (font) args.push('--font', font);
  if (media) args.push('--media', media);
  const run = spawnSync('python3', args, { stdio: 'inherit' });
  if (run.status !== 0) throw new Error('the mirror build failed');
  console.log(`Offline show: ${relative(ROOT, out)}/index.html (open it in Chrome; F for full screen, H for keys)`);
  return out;
}

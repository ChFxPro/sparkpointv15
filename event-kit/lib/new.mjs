// npm run event -- new <id> [--name "Lantern Supper"] [--kind Supper]
//                           [--date 2027-03-06T18:30:00-05:00] [--end 2027-03-06T21:00:00-05:00]
//
// Starts an event: copies the kit's template source to events/<id>/event.json,
// writes its site data, and prints what to fill in next plus the Production
// House board lines for its sources and generators.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { KIT, KIT_VERSION, ROOT, eventDir } from './load.mjs';
import { buildSite } from './generate.mjs';

export async function newEvent(id, flags = {}) {
  if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error('Give the event an id in lower case with dashes, e.g. lantern-supper-2027');
  const dir = eventDir(id);
  if (existsSync(join(dir, 'event.json'))) throw new Error(`events/${id}/event.json already exists`);
  const name = flags.name ?? id.split('-').filter((w) => !/^\d+$/.test(w)).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const start = flags.date ?? `${new Date().getFullYear() + 1}-01-01T18:00:00-05:00`;
  const end = flags.end ?? new Date(Date.parse(start) + 3 * 3600e3).toISOString().replace('.000Z', 'Z');
  const text = readFileSync(join(KIT, 'template', 'event.json'), 'utf8')
    .replaceAll('__KIT__', KIT_VERSION)
    .replaceAll('__ID__', id)
    .replaceAll('__NAME__', name)
    .replaceAll('__KIND__', flags.kind ?? 'Event')
    .replaceAll('__START__', start)
    .replaceAll('__END__', end);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'event.json'), text);
  const changed = buildSite(id);
  console.log(`Started ${id}: ${relative(ROOT, join(dir, 'event.json'))}`);
  for (const f of changed) console.log(`  wrote ${relative(ROOT, f)}`);
  console.log(`
Next:
  1. Fill in events/${id}/event.json: name and lockup words, date, venue, tickets,
     palette and roles, fonts, items. Private numbers (list prices, margins) go in
     events/${id}/private.json, which git ignores. Never buyer lists.
  2. npm run event -- check ${id}      (shape, banned words, credits, private leaks)
  3. npm run event -- build ${id}      (site data and colour tokens)
  4. npm run event -- print ${id}      (invitation card, social square, email image)
  5. npm run event -- deck project ${id}  (a starter Slides deck; make it the primary deck)
  6. Before the show: npm run event -- deck mirror ${id} --project … --assets …

Production House board lines (run them in the production's manager thread):
${boardLines(id).join('\n')}
`);
}

/** prod.py lines that put the event's sources and generators on the board. */
export function boardLines(id) {
  const thread = flagsThread();
  return [
    ['source', `Event source (events/${id}/event.json)`],
    ['site-data', `Site data and tokens (npm run event -- build ${id})`],
    ['print', `Print set and invitation (npm run event -- print ${id})`],
    ['deck', 'Show deck (Claude Slides, the primary)'],
    ['deck-offline', `Offline show (npm run event -- deck mirror ${id}; generated, never edited)`],
  ].map(([key, name]) => `prod asset ${id}-${key} --name "${name}" --owner ${key.startsWith('deck') ? 'deck' : 'event-kit'} --thread ${thread}`);
}

function flagsThread() {
  return process.env.PROD_THREAD ?? 'hub';
}

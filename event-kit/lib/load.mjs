// Loads an event's source (events/<id>/event.json), checks its shape, and adds
// the derived wordings (dates, prices, links) every generator shares.
//
// private.json (git-ignored) sits beside event.json for numbers that must never
// reach the site: list prices, margins. loadPrivate() is the only way to read
// it, and nothing that writes into src/ or public/ calls it.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countWord, dollars, formatDates, listJoin } from './format.mjs';

export const KIT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = join(KIT, '..');
export const EVENTS = join(ROOT, 'events');
export const KIT_VERSION = readFileSync(join(KIT, 'VERSION'), 'utf8').trim();

const REQUIRED = [
  'id', 'kitVersion', 'name.full', 'name.lockup.hero', 'date.start', 'date.timeZone',
  'venue.name', 'venue.city', 'links.site', 'links.pagePath', 'palette', 'fonts.display.stack',
  'lockup.dark', 'lockup.light', 'roles.background', 'roles.surface', 'roles.ink', 'roles.text', 'roles.accent', 'roles.highlight', 'items.kind', 'items.list', 'rules.bannedWords', 'rules.privateFields',
];

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function listEvents() {
  return readdirSync(EVENTS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(EVENTS, d.name, 'event.json')))
    .map((d) => d.name);
}

export function eventDir(id) {
  return join(EVENTS, id);
}

/** Problems with the source's shape, as plain sentences. */
export function validate(ev) {
  const problems = [];
  for (const path of REQUIRED) {
    if (get(ev, path) == null) problems.push(`missing ${path}`);
  }
  if (ev.date?.start && Number.isNaN(Date.parse(ev.date.start))) problems.push('date.start is not a date');
  if (ev.date?.end && Date.parse(ev.date.end) <= Date.parse(ev.date.start)) problems.push('date.end is before date.start');
  const ids = new Set();
  for (const [i, item] of (ev.items?.list ?? []).entries()) {
    if (!item.id) problems.push(`items.list[${i}] has no id`);
    if (ids.has(item.id)) problems.push(`items.list has two items with id "${item.id}"`);
    ids.add(item.id);
    if (!item.name) problems.push(`item ${item.id ?? i} has no name`);
  }
  for (const key of Object.keys(ev.palette ?? {})) {
    if (!/^#[0-9a-f]{6}$/i.test(ev.palette[key])) problems.push(`palette.${key} is not a #rrggbb colour`);
  }
  return problems;
}

/** The source plus derived wordings, under `derived`. */
export function loadEvent(id) {
  const file = join(eventDir(id), 'event.json');
  if (!existsSync(file)) throw new Error(`No event "${id}": ${file} does not exist. Run: npm run event -- new ${id}`);
  const ev = JSON.parse(readFileSync(file, 'utf8'));
  if (ev.id !== id) throw new Error(`events/${id}/event.json says its id is "${ev.id}"`);
  const problems = validate(ev);
  if (problems.length) throw new Error(`events/${id}/event.json:\n  - ${problems.join('\n  - ')}`);
  const items = ev.items.list;
  const ordered = [...items].sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false) || (a.order ?? 0) - (b.order ?? 0));
  const pageUrl = `${ev.links.site}${ev.links.pagePath}`;
  ev.derived = {
    ...formatDates(ev.date),
    pageUrl,
    pageUrlBare: pageUrl.replace(/^https?:\/\//, ''),
    shortUrl: ev.links.shortPath ? `${ev.links.site}${ev.links.shortPath}` : pageUrl,
    shortUrlBare: (ev.links.shortPath ? `${ev.links.site}${ev.links.shortPath}` : pageUrl).replace(/^https?:\/\//, ''),
    itemsUrl: `${pageUrl}${ev.links.itemsAnchor ?? ''}`,
    ticketUrlBare: ev.tickets?.url ? ev.tickets.url.replace(/^https?:\/\//, '') : null,
    ticketPrice: ev.tickets?.price != null ? dollars(ev.tickets.price) : null,
    ticketPriceLabel: ev.tickets?.price != null ? `${dollars(ev.tickets.price)} per person` : null,
    venueAddress: [ev.venue.street, `${ev.venue.city}, ${ev.venue.region} ${ev.venue.postalCode ?? ''}`.trim()].filter(Boolean).join(', '),
    venuePlace: `${ev.venue.city}, ${ev.venue.region}`,
    itemCount: items.length,
    itemCountWord: ev.items.countWord ?? countWord(items.length),
    itemNames: listJoin(ordered.map((i) => i.name)),
    // The lockup is sized for a five-letter hero word (WORLD); longer words scale
    // down so they fit the same width. Templates multiply their size by this.
    lockupScale: String(Math.min(1, +(5.4 / Math.max(1, (ev.name.lockup.hero ?? '').length)).toFixed(3))),
    // Palette roles resolved to colours, for the kit's own templates (deck,
    // print, the dev page): {{EV:colors.background}} and so on.
    colors: Object.fromEntries(Object.entries(ev.roles ?? {}).map(([role, key]) => [role, ev.palette[key] ?? key])),
  };
  return ev;
}

/** The git-ignored private numbers, or {} when there are none. Never write these into src/ or public/. */
export function loadPrivate(id) {
  const file = join(eventDir(id), 'private.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

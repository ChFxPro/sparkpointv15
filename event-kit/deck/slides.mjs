// Deck slides from the event source.
//
// The Claude Slides deck is the one primary deck: people edit and comment there,
// and the offline copy is generated from it (deck mirror). What the source can
// supply, it supplies, so nobody retypes it in Slides: one slide per item (trip,
// course, auction-free package…) with its facts, prices and stops.
//
//   npm run event -- deck slides <id>    item slides as Slides-ready HTML files
//   npm run event -- deck project <id>   a whole starter deck project (title,
//                                        one slide per item, thanks) for a new
//                                        event, ready to open in Slides or mirror
//
// Output goes to output/events/<id>/deck/ (git-ignored). Nothing is published:
// paste or upload the files into the Slides deck yourself.
//
// Templates: an event may keep its own in events/<id>/deck/ (the Gala's matches
// its Slides trip slides exactly); otherwise the kit's in event-kit/deck/templates/.
// Blob ids for pictures already uploaded to the deck go in
// events/<id>/deck/blobs.json: { "shared": {name: id}, "items": {itemId: {name: id}} }.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, KIT, eventDir, loadEvent } from '../lib/load.mjs';
import { fillEvent } from '../lib/fill.mjs';
import { countWord, dollars } from '../lib/format.mjs';
import { renderCss } from '../lib/generate.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const outDir = (id) => join(ROOT, 'output', 'events', id, 'deck');

function template(ev, name) {
  const own = join(eventDir(ev.id), 'deck', name);
  return readFileSync(existsSync(own) ? own : join(KIT, 'deck', 'templates', name), 'utf8');
}

function blobs(ev) {
  const file = join(eventDir(ev.id), 'deck', 'blobs.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { shared: {}, items: {} };
}

/** Item fields as slides print them. */
export function itemWords(ev, item) {
  const stops = (item.stops ?? []).filter((s) => !s.routeOnly).map((s) => s.name ?? s);
  return {
    ...item,
    stopsLine: stops.join(' · '),
    includedList: (item.included ?? []).map((line) => `<li>${esc(line)}</li>`).join('\n'),
    travelersWord: item.travelers != null ? cap(countWord(item.travelers)) : '',
    priceText: item.price != null && ev.items.showPrices !== false ? dollars(item.price) : '',
    nightsText: item.nights != null ? `${item.nights} nights` : '',
  };
}

export function fillItem(text, ev, item, blobMap, missing) {
  const words = itemWords(ev, item);
  let out = text.replace(/\{\{IT:(raw:)?([\w.]+)\}\}/g, (m, raw, path) => {
    const v = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), words);
    if (v == null) throw new Error(`deck template: ${m} has no value for item ${item.id}`);
    return raw || path === 'includedList' ? String(v) : esc(v);
  });
  out = out.replace(/\{\{BLOB:([\w-]+)\}\}/g, (m, name) => {
    const id = blobMap.items?.[item.id]?.[name] ?? blobMap.shared?.[name];
    if (!id) {
      missing.add(`${item.id}.${name}`);
      return `missing-${item.id}-${name}`;
    }
    return id;
  });
  out = out.replace(/\{\{NOTES\}\}/g, () => esc(blobMap.items?.[item.id]?.notes ?? `${ev.items.noun?.numbered ?? 'Item'} ${item.connection ?? item.order ?? ''}.`.replace(/ \.$/, '.')));
  return fillEvent(out, ev, `deck slide ${item.id}`);
}

/** One HTML file per item; returns the written paths. */
export async function writeItemSlides(id) {
  const ev = loadEvent(id);
  const tpl = template(ev, 'item-slide.html');
  const map = blobs(ev);
  const dir = join(outDir(id), 'slides');
  mkdirSync(dir, { recursive: true });
  const missing = new Set();
  const written = [];
  for (const item of ev.items.list) {
    const file = join(dir, `${item.id}.html`);
    writeFileSync(file, fillItem(tpl, ev, item, map, missing));
    written.push(file);
  }
  console.log(`${written.length} item slides in ${relative(ROOT, dir)}/`);
  if (missing.size) console.log(`  ! no blob id yet for: ${[...missing].join(', ')} (upload the picture to the deck, then add its id to events/${id}/deck/blobs.json)`);
  return written;
}

/** A complete Slides project for a new event: deck.json, deck.css, title, items, thanks. */
export async function writeStarterProject(id) {
  const ev = loadEvent(id);
  const dir = join(outDir(id), 'project');
  const slidesDir = join(dir, 'slides');
  mkdirSync(slidesDir, { recursive: true });
  const map = blobs(ev);
  const missing = new Set();

  const order = ['title'];
  writeFileSync(join(slidesDir, 'title.html'), fillEvent(template(ev, 'title-slide.html'), ev, 'title slide'));
  const itemTpl = template(ev, 'item-slide.html');
  for (const item of ev.items.list) {
    writeFileSync(join(slidesDir, `${item.id}.html`), fillItem(itemTpl, ev, item, map, missing));
    order.push(item.id);
  }
  const thanks = template(ev, 'thanks-slide.html');
  if (thanks.trim()) {
    writeFileSync(join(slidesDir, 'thanks.html'), fillEvent(thanks, ev, 'thanks slide'));
    order.push('thanks');
  }

  // deck.css: the event's tokens on the slide root, then the kit's slide styles.
  const tokens = renderCss({ ...ev, tokens: { prefix: 'ev', selectors: [':root'] } }).replace(/\/\*[\s\S]*?\*\/\n/, '');
  writeFileSync(join(dir, 'deck.css'), `${tokens}\n${fillEvent(template(ev, 'deck.css'), ev, 'deck.css')}`);
  const family = ev.fonts.display.family;
  const deck = {
    v: 5,
    attachments: {},
    cover: 'title',
    designSystems: [],
    faces: { [family.toLowerCase().replace(/\s+/g, '-')]: { family, href: `https://fonts.googleapis.com/css2?family=${family.replace(/\s+/g, '+')}:wght@300..700&display=swap` } },
    format: { shared: ['project/deck.css'], v: 1 },
    lists: 'css',
    order,
    sections: { s1: { description: `${ev.name.full}: the title, one slide per ${ev.items.noun?.one ?? 'item'}${thanks.trim() ? ', and thanks' : ''}. Made by the event kit from events/${id}/event.json.`, start: 'title' } },
    title: `${ev.name.full}: show`,
  };
  writeFileSync(join(dir, 'deck.json'), `${JSON.stringify(deck, null, 2)}\n`);
  console.log(`Deck project with ${order.length} slides in ${relative(ROOT, dir)}/`);
  if (missing.size) console.log(`  ! no blob id yet for: ${[...missing].join(', ')}`);
  return { dir, order };
}

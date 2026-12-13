// Run: node --test event-kit/test/
// Plants rule breaks in a scratch site and proves the check catches them, and
// that it lets the Gala's own "no auction" wording through.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanWords, scanFonts, scanCredits, scanPrivate, surfaceFiles, stripComments } from '../lib/check.mjs';
import { siteData } from '../lib/generate.mjs';
import { formatDates } from '../lib/format.mjs';
import { fillEvent } from '../lib/fill.mjs';
import { loadEvent } from '../lib/load.mjs';

function scratch(files) {
  const root = mkdtempSync(join(tmpdir(), 'event-kit-test-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const event = {
  id: 'test',
  items: { list: [{ id: 'one', name: 'One', price: 4200, image: { credit: 'A. Person / CC BY 4.0, via Wikimedia Commons' } }] },
  rules: {
    bannedWords: ['auction', 'bidding', 'land only'],
    bannedFonts: ['Fraunces'],
    privateFields: ['listPrice'],
    credit: { required: ['CC BY', 'CC BY-SA'], never: ['Envato', 'CC0'] },
    surfaces: ['src/pages/Test'],
  },
};

test('catches a planted "auction" and lets negated wording through', () => {
  const root = scratch({
    'src/pages/TestPage.tsx': `export const a = <p>Join us for the live auction!</p>;\nexport const b = <p>There's no auction and no bidding.</p>;\n// auction in a comment is fine\n`,
  });
  try {
    const files = surfaceFiles(event, root);
    assert.equal(files.length, 1);
    const found = scanWords(event, files, root);
    assert.equal(found.length, 1, found.join('\n'));
    assert.match(found[0], /TestPage\.tsx:1 "auction"/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('catches a planted list price from private.json in src/', () => {
  const root = scratch({
    'src/data/leak.ts': `export const trip = { name: 'One', price: 4200, cost: 3650 };\n`,
    'src/data/fine.ts': `export const other = { width: 36500 };\n`,
  });
  try {
    const found = scanPrivate(event, { file: { trips: { one: { listPrice: 3650 } } }, mirrors: [] }, root);
    assert.equal(found.length, 1, found.join('\n'));
    assert.match(found[0], /leak\.ts:1 contains a private\.json value/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('catches a private field name in src/ and keeps it out of the site data', () => {
  const root = scratch({ 'src/data/leak.ts': `export const trip = { listPrice: 1 };\n` });
  try {
    const found = scanPrivate(event, {}, root);
    assert.ok(found.some((f) => /has a "listPrice" field/.test(f)), found.join('\n'));
    const data = siteData({ ...event, items: { list: [{ id: 'one', listPrice: 9, price: 1 }] } });
    assert.equal(JSON.stringify(data).includes('listPrice'), false);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('catches Fraunces and an uncredited licence', () => {
  const root = scratch({ 'src/pages/TestPage.css': `.title { font-family: 'Fraunces', serif; }\n` });
  try {
    const files = surfaceFiles(event, root);
    assert.equal(scanFonts(event, files, root).length, 1);
    const credits = scanCredits({ ...event, items: { list: [{ id: 'x', image: { credit: 'Envato Elements' } }] } }, [], root);
    assert.ok(credits.some((c) => /names no licence/.test(c)));
    assert.ok(credits.some((c) => /Envato/.test(c)));
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('credits: CC BY needs one, CC0 and Envato need none and must not have one', () => {
  const ev = (image) => ({ ...event, items: { list: [{ id: 'x', image }] } });
  const ccBy = 'https://creativecommons.org/licenses/by-sa/4.0';
  // CC BY-SA with its credit: fine. Without one: an error.
  assert.deepEqual(scanCredits(ev({ licenseUrl: ccBy, credit: 'A. Person / CC BY-SA 4.0, via Wikimedia Commons' }), []), []);
  assert.ok(scanCredits(ev({ licenseUrl: ccBy }), []).some((c) => /needs a credit line/.test(c)));
  // CC0 and Envato with no credit: fine.
  assert.deepEqual(scanCredits(ev({ licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }), []), []);
  assert.deepEqual(scanCredits(ev({ source: 'Envato Elements' }), []), []);
  // A credit on CC0 or Envato work is still rejected.
  assert.ok(scanCredits(ev({ licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', credit: 'Photo: CC0' }), []).some((c) => /CC0, which is never credited/.test(c)));
  assert.ok(scanCredits(ev({ credit: 'Envato Elements' }), []).some((c) => /Envato, which is never credited/.test(c)));
});

test('an optional line drops out when its value is not set', () => {
  const ev = loadEvent('gala-2026');
  const noPrice = { ...ev, tickets: { ...ev.tickets, price: null }, derived: { ...ev.derived, ticketPrice: null, ticketPriceLabel: null } };
  const tpl = '<p>{{IF:ticketPriceLabel}}{{EV:ticketPriceLabel}}<br>{{/IF}}{{EV:pageUrlBare}}</p>';
  assert.equal(fillEvent(tpl, noPrice), '<p>yoursparkpoint.org/events/sparkpoint-gala</p>');
  assert.equal(fillEvent(tpl, ev), '<p>$100 per person<br>yoursparkpoint.org/events/sparkpoint-gala</p>');
  // Outside an IF block, an unset value is still an error.
  assert.throws(() => fillEvent('{{EV:ticketPriceLabel}}', noPrice), /has no value/);
});

test('the kit print templates fill for an event with no ticket price', async () => {
  const { readFileSync } = await import('node:fs');
  const ev = loadEvent('lantern-supper-test');
  const noPrice = { ...ev, tickets: { ...ev.tickets, price: null }, derived: { ...ev.derived, ticketPrice: null, ticketPriceLabel: null } };
  for (const name of ['invite.html', 'social.html', 'email.html']) {
    const tpl = readFileSync(new URL(`../print/templates/${name}`, import.meta.url), 'utf8').replace(/\{\{(FONTFACE|LOCKUP|ITEMS|QR:page)\}\}/g, '');
    const html = fillEvent(tpl.replace(/\{\{INCLUDE:[^}]+\}\}/g, ''), noPrice, name);
    assert.equal(html.includes('per person'), false, name);
  }
});

test('comments are ignored but URLs survive comment stripping', () => {
  const t = stripComments(`const u = 'https://example.org/auction'; // auction\n/* auction */`, '.ts');
  assert.match(t, /example\.org\/auction/);
  assert.equal((t.match(/auction/g) || []).length, 1);
});

test('date wordings match the Gala as printed', () => {
  const d = formatDates({ start: '2026-12-11T18:00:00-05:00', end: '2026-12-11T21:00:00-05:00', timeZone: 'America/New_York' });
  assert.equal(d.dateLong, 'Friday, December 11, 2026');
  assert.equal(d.dateShort, 'Dec. 11');
  assert.equal(d.dateBoard, 'DEC 11');
  assert.equal(d.timeRange, '6:00–9:00 p.m.');
  assert.equal(d.timeRangeShort, '6–9 p.m.');
  assert.equal(d.startTime, '6 p.m.');
  assert.equal(d.dateStamp, '11.12.26');
  const morning = formatDates({ start: '2027-03-06T10:30:00-05:00', end: '2027-03-06T13:00:00-05:00', timeZone: 'America/New_York' });
  assert.equal(morning.timeRange, '10:30 a.m.–1:00 p.m.');
  assert.equal(morning.startTime, '10:30 a.m.');
});

test('fill refuses an unknown placeholder', () => {
  const ev = loadEvent('gala-2026');
  assert.equal(fillEvent('{{EV:dateLong}} at {{EV:venue.name}}', ev), 'Friday, December 11, 2026 at Connestee Falls Clubhouse');
  assert.throws(() => fillEvent('{{EV:nope}}', ev), /has no value/);
});

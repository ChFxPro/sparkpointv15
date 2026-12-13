// npm run event -- print <id> [invite] [social] [email]
//
// The kit's print set for an event, filled from its source: a 5 × 7 in
// invitation card (PDF and PNG), a 1080 × 1080 social square and a 600 px
// email invitation image (JPEG at 2x). Output: output/events/<id>/print/
// (git-ignored). The Gala keeps its own, richer set (npm run print:gala and
// invite:gala), which reads the same source.
//
// Templates are in event-kit/print/templates/. They write {{EV:…}} for facts,
// {{LOCKUP}} for the event's lockup, {{QR:page}} for a QR code to the event page
// (made from the source's link on every render), {{ITEMS}} for the item list,
// {{FONTFACE}} for the display face and {{INCLUDE:file}} for shared CSS.

import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { KIT, ROOT, loadEvent } from '../lib/load.mjs';
import { fillEvent } from '../lib/fill.mjs';
import { dollars } from '../lib/format.mjs';

const require = createRequire(join(ROOT, 'package.json'));
const here = join(KIT, 'print');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The kit lockup as static HTML: the same markup and CSS as src/components/EventLockup.tsx. */
export function lockupHtml(ev, tone = 'dark') {
  const css = readFileSync(join(ROOT, 'src', 'components', 'eventLockup.css'), 'utf8');
  const tokens = ev.lockup[tone];
  const style = [...Object.entries(tokens).map(([k, v]) => `--${k}:${v}`), `--lockup-font:${ev.fonts.display.stack}`].join(';');
  const rays = Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (i / 24);
    const r2 = i % 2 ? 98 : 112;
    const f = (n) => +n.toFixed(2);
    return `<line x1="${f(100 - Math.cos(a) * 20)}" y1="${f(132 - Math.sin(a) * 20)}" x2="${f(100 - Math.cos(a) * r2)}" y2="${f(132 - Math.sin(a) * r2)}"/>`;
  }).join('');
  const w = ev.name.lockup;
  const spark = pathToFileURL(join(ROOT, 'public', 'assets', 'brand', 'sparkmark-256.webp')).href;
  return `<style>${css}</style>
<div class="gl lockup${tone === 'light' ? ' gl-light' : ''}" style="${esc(style)}" role="img" aria-label="${esc(ev.name.label)}">
<svg class="gl-art" viewBox="0 0 200 200" aria-hidden="true"><g class="gl-rays">${rays}</g>
<g class="gl-globe"><circle cx="100" cy="100" r="78"/><ellipse cx="100" cy="100" rx="52" ry="78"/><ellipse cx="100" cy="100" rx="24" ry="78"/><ellipse cx="100" cy="100" rx="78" ry="32"/><path d="M100 22v156M22 100h156"/></g>
<path class="gl-route" d="M38 62 Q 62 32 100 30"/><path class="gl-route" d="M100 30 Q 138 32 162 62"/><path class="gl-route" d="M100 30 Q 124 16 142 40"/>
<circle class="gl-node" cx="38" cy="62" r="1.8"/><circle class="gl-node" cx="162" cy="62" r="1.8"/><circle class="gl-node" cx="142" cy="40" r="1.8"/><circle class="gl-home" cx="100" cy="30" r="3.6"/><circle class="gl-node" cx="100" cy="30" r="1.6"/></svg>
<p class="gl-name">${w.kicker ? `<span class="gl-a">${esc(w.kicker)}</span>` : ''}<span class="gl-world">${esc(w.hero)}</span>${w.ribbon ? `<span class="gl-conn">${esc(w.ribbon)}</span>` : ''}</p>
<span class="gl-rule"><i></i><b></b><img src="${spark}" alt="" style="display:inline-block;width:1.5em;height:1.5em"><b></b><i></i></span>
<span class="gl-by">${esc(ev.name.byline)}</span>${ev.name.subline ? `<span class="gl-by2">${esc(ev.name.subline)}</span>` : ''}
</div>`;
}

function fontFace(ev) {
  const f = ev.fonts.display;
  if (!f.package) return '';
  const slug = f.package.split('/').pop();
  const dir = join(dirname(require.resolve(`${f.package}/package.json`)), 'files');
  const face = (style) => `@font-face{font-family:'${f.family}';src:url('${pathToFileURL(join(dir, `${slug}-latin-wght-${style}.woff2`)).href}') format('woff2');font-weight:100 900;font-style:${style}}`;
  return face('normal') + face('italic');
}

async function prepare(ev, name, outDir) {
  const QRCode = require('qrcode');
  let html = readFileSync(join(here, 'templates', name), 'utf8');
  html = html.replace(/\{\{INCLUDE:([\w.-]+)\}\}/g, (m, file) => readFileSync(join(here, 'templates', file), 'utf8'));
  const qr = await QRCode.toString(ev.derived.pageUrl, { type: 'svg', errorCorrectionLevel: 'Q', margin: 0, color: { dark: ev.derived.colors.ink, light: '#0000' } });
  const qrFile = join(outDir, '.build', 'qr-page.svg');
  writeFileSync(qrFile, qr);
  const items = ev.items.list
    .map((it) => `<li><small>${esc(ev.items.noun?.numbered ?? '')} ${esc(it.connection ?? '')}</small><b>${esc(it.title ?? it.name)}</b>${it.summary ? `<p>${esc(it.summary)}</p>` : ''}${ev.items.showPrices && it.price != null ? `<p><b>${dollars(it.price)}</b></p>` : ''}</li>`)
    .join('');
  html = html
    .replaceAll('{{FONTFACE}}', fontFace(ev))
    .replaceAll('{{LOCKUP}}', lockupHtml(ev))
    .replaceAll('{{QR:page}}', pathToFileURL(qrFile).href)
    .replaceAll('{{ITEMS}}', items);
  html = fillEvent(html, ev, name);
  const file = join(outDir, '.build', name);
  writeFileSync(file, html);
  return pathToFileURL(file).href;
}

const GROUPS = {
  async invite(page, ev, out) {
    await page.setViewport({ width: 480, height: 672, deviceScaleFactor: 3 });
    await page.goto(await prepare(ev, 'invite.html', out), { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(out, 'invitation-card-5x7.png'), clip: { x: 0, y: 0, width: 480, height: 672 } });
    await page.pdf({ path: join(out, 'invitation-card-5x7.pdf'), width: '5in', height: '7in', printBackground: true, pageRanges: '1' });
    return ['invitation-card-5x7.png', 'invitation-card-5x7.pdf'];
  },
  async social(page, ev, out) {
    await page.setViewport({ width: 1080, height: 1080, deviceScaleFactor: 1 });
    await page.goto(await prepare(ev, 'social.html', out), { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(out, 'social-square-1080.jpg'), type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 1080, height: 1080 } });
    return ['social-square-1080.jpg'];
  },
  async email(page, ev, out) {
    await page.setViewport({ width: 600, height: 900, deviceScaleFactor: 2 });
    await page.goto(await prepare(ev, 'email.html', out), { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    const card = await page.$('.card');
    await card.screenshot({ path: join(out, 'email-invitation-600.jpg'), type: 'jpeg', quality: 82 });
    return ['email-invitation-600.jpg'];
  },
};

export async function renderPrint(id, groups = []) {
  const ev = loadEvent(id);
  const out = join(ROOT, 'output', 'events', id, 'print');
  mkdirSync(join(out, '.build'), { recursive: true });
  const run = groups.length ? groups : Object.keys(GROUPS);
  for (const g of run) if (!GROUPS[g]) throw new Error(`No print group "${g}". Groups: ${Object.keys(GROUPS).join(', ')}`);
  const puppeteer = require('puppeteer');
  const browser = await puppeteer.launch({ args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage();
    for (const g of run) {
      const files = await GROUPS[g](page, ev, out);
      for (const f of files) console.log(`${relative(ROOT, join(out, f))}`);
    }
    const family = ev.fonts.display.family;
    const ok = await page.evaluate((fam) => document.fonts.check(`700 40px "${fam}"`), family);
    if (!ok) console.warn(`  ! ${family} may not have loaded; run npm install`);
  } finally {
    await browser.close();
  }
}

// Renders the A World of Connections print and social files (the Gala's print
// invitation, "Tickets on sale now" and "Save the date" social sets, Squarespace
// ticket images, the transparent lockup PNGs, and the website's link-preview
// image) from the HTML
// templates in ./templates. See README.md.
//
//   npm run print:gala                 # everything
//   npm run print:gala -- invite social  # just some groups
//
// Groups: logo, invite, social, tickets, share, trips, campaign, trivia, guide. Output goes to
// output/gala-print/ (git-ignored).

import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const require = createRequire(join(root, 'package.json'));
const puppeteer = require('puppeteer');
const QRCode = require('qrcode');

// The Gala's facts (date, venue, ticket price and links) come from its event
// source, events/gala-2026/event.json, through the event kit: templates write
// {{EV:dateLong}}, {{EV:venue.name}} and so on, never the facts themselves.
const { loadEvent } = await import(pathToFileURL(join(root, 'event-kit', 'lib', 'load.mjs')).href);
const { fillEvent } = await import(pathToFileURL(join(root, 'event-kit', 'lib', 'fill.mjs')).href);
const EVENT = loadEvent('gala-2026');

const OUT = join(root, 'output', 'gala-print');
const BUILD = join(OUT, '.build');

// Templates use {{…}} placeholders instead of fixed paths, so they render from
// any checkout. Josefin Sans (the Gala's only typeface) comes from the site's
// own @fontsource package. {{INCLUDE:shared/…}} inlines a shared file (the
// lockup's CSS and script), whose own placeholders are then filled too.
const placeholders = {
  JOSEFIN: pathToFileURL(join(dirname(require.resolve('@fontsource-variable/josefin-sans/package.json')), 'files')).href,
  PUBLIC: pathToFileURL(join(root, 'public')).href,
  ASSETS: pathToFileURL(join(here, 'assets')).href,
  OUTPUT: pathToFileURL(OUT).href,
  INVITATION: pathToFileURL(join(root, 'output', 'gala-invitation')).href,
  BUILD: pathToFileURL(BUILD).href,
};

// QR codes are made from the source's links on every render ({{BUILD}}/qr-*.svg),
// with the settings that made the Gala's originals (qrcode package, level Q, no
// margin, night ink), so they come out identical. The ticket QR is the one
// exception: assets/ticket-qr.svg was made with bwip-js; the invite render
// checks that it still decodes to the source's ticket link.
async function writeQrCodes() {
  await mkdir(BUILD, { recursive: true });
  const codes = { short: EVENT.derived.shortUrl, items: EVENT.derived.itemsUrl };
  for (const [name, url] of Object.entries(codes)) {
    const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'Q', margin: 0, color: { dark: '#0b1322', light: '#0000' } });
    await writeFile(join(BUILD, `qr-${name}.svg`), svg);
  }
}

async function prepare(template) {
  let html = await readFile(join(here, 'templates', template), 'utf8');
  const includes = [...html.matchAll(/\{\{INCLUDE:([\w./-]+)\}\}/g)].map((m) => m[1]);
  for (const name of new Set(includes)) {
    const text = await readFile(join(here, 'templates', name), 'utf8');
    html = html.split(`{{INCLUDE:${name}}}`).join(text);
  }
  html = html.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (!(key in placeholders)) throw new Error(`Unknown placeholder ${match} in ${template}`);
    return placeholders[key];
  });
  html = fillEvent(html, EVENT, template);
  const file = join(BUILD, template);
  await writeFile(file, html);
  return pathToFileURL(file).href;
}

async function open(page, template, width, height, scale) {
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  await page.goto(await prepare(template), { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  const fontsOk = await page.evaluate(() => document.fonts.check('700 40px "Josefin Sans"') && document.fonts.check('italic 300 40px "Josefin Sans"'));
  if (!fontsOk) throw new Error(`Josefin Sans did not load for ${template}; run npm install`);
  await new Promise((resolve) => setTimeout(resolve, 300));
}

const TICKET_URL = EVENT.tickets.url;

// The board's trip promo: trip facts from src/data/galaTrips.ts (the site's port
// of the trip kit), including the public prices, plus the lines and highlights in
// trips-promo.json. esbuild (from Vite) strips the TypeScript so there's one source.
const TRAVELERS = { 2: 'For two', 4: 'For four' };
async function loadPromoTrips() {
  const esbuild = require('esbuild');
  const built = await esbuild.build({ entryPoints: [join(root, 'src', 'data', 'galaTrips.ts')], bundle: true, format: 'esm', write: false, platform: 'neutral', logLevel: 'silent' });
  const { GALA_TRIPS } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
  const promo = JSON.parse(await readFile(join(here, 'trips-promo.json'), 'utf8'));
  // The promo always shows prices, whatever the site's GALA_SHOW_TRIP_PRICES switch says.
  const missing = GALA_TRIPS.filter((t) => t.price == null || !promo.trips[t.id]);
  if (missing.length) throw new Error(`No public price in galaTrips.ts, or no entry in trips-promo.json, for: ${missing.map((t) => t.id).join(", ")}`);
  const trips = [...GALA_TRIPS].sort((a, b) => a.order - b.order).map((t) => {
    const p = promo.trips[t.id];
    if (!t.image) throw new Error(`${t.id} has no hero photo in galaTrips.ts`);
    const word = TRAVELERS[t.travelers] ?? `For ${t.travelers}`;
    const who = word.toLowerCase();
    const dollars = `$${t.price.toLocaleString('en-US')}`;
    const note = p.priceNote ?? "airfare not included";
    return {
      id: t.id, connection: t.connection, name: t.name, title: t.title, country: t.country, nights: t.nights,
      travelersWord: word,
      // Alaska's excursion credit is still an open question for the provider, so it stays off the promo.
      included: t.included.filter((line) => !/excursion credit/i.test(line)),
      line: p.line, highlights: p.highlights, photoPos: p.photoPos,
      who, note, dollars,
      priceText: `${dollars} · ${who} · ${note}`,
      priceHtml: `<b>${dollars}</b><span><i>·</i>${who}<i>·</i>${note}</span>`,
      photo: `${placeholders.PUBLIC}/assets/events/gala/trips/${t.image.file}-1600.webp`,
      // The sheet's tiles are under 2 in wide, so the 800 px photo still prints at 400+ dpi and keeps the PDFs small.
      photoSmall: `${placeholders.PUBLIC}/assets/events/gala/trips/${t.image.file}-800.webp`,
      credit: t.image.credit,
      creditShort: t.image.credit.replace(', via Wikimedia Commons', ''),
    };
  });
  return { trips, link: EVENT.derived.itemsUrl, linkText: EVENT.derived.pageUrlBare };
}

async function openWith(page, template, width, height, scale, data) {
  const hook = await page.evaluateOnNewDocument((d) => { window.PROMO = d; }, data);
  await open(page, template, width, height, scale);
  await page.removeScriptToEvaluateOnNewDocument(hook.identifier);
}

const groups = {
  async logo(page) {
    await mkdir(join(OUT, 'logo'), { recursive: true });
    await open(page, 'lockup.html', 1200, 1600, 2);
    for (const [id, name] of [
      ['dark', 'world-of-connections-lockup-for-dark-backgrounds.png'],
      ['light', 'world-of-connections-lockup-for-light-backgrounds.png'],
    ]) {
      // Clip to the lockup plus its globe and routes, which spill past its box.
      const clip = await page.evaluate((sel) => {
        const rects = [document.querySelector(sel), document.querySelector(`${sel} .art`)].map((el) => el.getBoundingClientRect());
        const pad = 24;
        const x = Math.min(...rects.map((r) => r.left)) - pad, y = Math.min(...rects.map((r) => r.top)) - pad;
        return { x, y, width: Math.max(...rects.map((r) => r.right)) + pad - x, height: Math.max(...rects.map((r) => r.bottom)) + pad - y };
      }, `#${id}`);
      await page.screenshot({ path: join(OUT, 'logo', name), omitBackground: true, clip, captureBeyondViewport: true });
      console.log(`logo/${name}`);
    }
  },

  async invite(page) {
    await mkdir(join(OUT, 'print'), { recursive: true });
    // Two identical 5.5 × 8.5 in invitations on an 11 × 8.5 in sheet.
    await open(page, 'invite.html', 1056, 816, 2);
    const fit = await page.evaluate(() => {
      const panel = document.querySelector('.invite').getBoundingClientRect();
      const footer = document.querySelector('.invite .footer').getBoundingClientRect();
      return { insetBottomIn: (panel.bottom - footer.bottom) / 96 };
    });
    if (fit.insetBottomIn < 0.29) console.warn(`  ! the footer sits ${fit.insetBottomIn.toFixed(2)} in from the trim; keep it at 0.3 in or more`);
    // Check the QR code still decodes to the ticket page.
    const decoded = await page.evaluate(async () => {
      if (!('BarcodeDetector' in window)) return null;
      const img = document.querySelector('.qr img');
      const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 600 });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 600, 600);
      ctx.drawImage(img, 40, 40, 520, 520);
      return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(canvas)).map((code) => code.rawValue);
    });
    if (decoded && !decoded.includes(TICKET_URL)) throw new Error(`QR code decodes to ${JSON.stringify(decoded)}, not the ticket page`);
    console.log(decoded ? '  QR code decodes to the ticket page' : '  (QR decode check unavailable in this browser)');
    await page.pdf({ path: join(OUT, 'print', 'sparkpoint-gala-invitation-2up-11x8.5.pdf'), width: '11in', height: '8.5in', printBackground: true, preferCSSPageSize: true });
    console.log('print/sparkpoint-gala-invitation-2up-11x8.5.pdf');
    // One invitation on a 5.5 × 8.5 in page.
    await page.addStyleTag({ content: '@page { size: 5.5in 8.5in; margin: 0; } html, body { width: 5.5in !important; }' });
    await page.evaluate(() => document.body.classList.add('single'));
    await page.setViewport({ width: 528, height: 816, deviceScaleFactor: 2 });
    await page.pdf({ path: join(OUT, 'print', 'sparkpoint-gala-invitation-5.5x8.5.pdf'), width: '5.5in', height: '8.5in', printBackground: true, preferCSSPageSize: true });
    console.log('print/sparkpoint-gala-invitation-5.5x8.5.pdf');
  },

  async social(page) {
    await mkdir(join(OUT, 'social'), { recursive: true });
    // One template, two versions: "Tickets on sale now" and "Save the date".
    for (const [variant, prefix] of [
      ['', 'sparkpoint-gala-tickets-on-sale'],
      ['std', 'sparkpoint-gala-save-the-date'],
    ]) {
      for (const [format, width, height, suffix] of [
        ['portrait', 1080, 1350, '1080x1350'],
        ['square', 1080, 1080, '1080x1080'],
        ['story', 1080, 1920, 'story-1080x1920'],
        ['wide', 1920, 1005, 'facebook-event-1920x1005'],
      ]) {
        const name = `${prefix}-${suffix}.png`;
        await open(page, 'social-on-sale.html', width, height, 1);
        await page.evaluate((cls) => {
          document.body.className = cls;
        }, `${format} ${variant}`.trim());
        await new Promise((resolve) => setTimeout(resolve, 200));
        await page.screenshot({ path: join(OUT, 'social', name), type: 'png' });
        console.log(`social/${name}`);
      }
    }
  },

  // The Thanksgiving-week invite, "Before 2026 ends, let's connect." (2026-11-20):
  // images to text, post or email, and a printed half-page card with a QR code to
  // /gala, plus a Connestee Falls version ("Right here at the Clubhouse").
  async campaign(page) {
    const dir = join(OUT, 'campaign');
    await mkdir(dir, { recursive: true });
    // Three photos from the 2025 Gala, so the team's invites and posts don't all look
    // alike: Santa greeting guests (the lead, also on the printed cards), friends
    // talking over drinks, two friends laughing by the hors d'oeuvres, and a guest
    // in a necklace of Christmas lights (SP_Gala-10 from the NAS edits).
    const PHOTOS = { santa: 'gala-2025-2022.webp', friends: 'gala-2025-1962.webp', laughing: 'gala-2025-2004.webp', lights: 'gala-2025-edit10.webp' };
    const setPhoto = (file) => page.evaluate((f) => {
      const img = document.querySelector('.photo img');
      img.src = img.src.replace(/[^/]+$/, f);
      return img.decode();
    }, file);
    for (const [variant, prefix, photo] of [
      ['', 'gala-lets-connect-santa', 'santa'],
      ['', 'gala-lets-connect-friends', 'friends'],
      ['', 'gala-lets-connect-laughing', 'laughing'],
      ['', 'gala-lets-connect-lights', 'lights'],
      ['connestee', 'gala-lets-connect-connestee', 'santa'],
    ]) {
      for (const [format, width, height, suffix] of [
        ['portrait', 1080, 1350, '1080x1350'],
        ['square', 1080, 1080, '1080x1080'],
        ['story', 1080, 1920, 'story-1080x1920'],
      ]) {
        if (variant && format !== 'portrait') continue;
        const name = `${prefix}-${suffix}.jpg`;
        await open(page, 'campaign.html', width, height, 1);
        await setPhoto(PHOTOS[photo]);
        await page.evaluate((cls) => { document.body.className = cls; }, `${format} ${variant}`.trim());
        await new Promise((resolve) => setTimeout(resolve, 200));
        const over = await page.evaluate(() => { const f = document.querySelector('.frame'); return f.scrollHeight > f.clientHeight + 1; });
        if (over) console.warn(`  ! ${name}: the text runs past the frame`);
        await page.screenshot({ path: join(dir, name), type: 'jpeg', quality: 90 });
        console.log(`campaign/${name}`);
      }
      // The printed card (5.5 x 8.5 in), from the lead photo only.
      if (photo !== 'santa') continue;
      const card = `${prefix}-card-5.5x8.5`;
      await open(page, 'campaign.html', 528, 816, 2);
      await page.evaluate((cls) => { document.body.className = cls; }, `card ${variant}`.trim());
      const over = await page.evaluate(() => { const f = document.querySelector('.frame'); return f.scrollHeight > f.clientHeight + 1; });
      if (over) console.warn(`  ! ${card}: the text runs past the frame`);
      const decoded = await page.evaluate(async () => {
        if (!('BarcodeDetector' in window)) return null;
        const img = document.querySelector('.qr img');
        const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 600 });
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 600, 600); ctx.drawImage(img, 40, 40, 520, 520);
        return (await new BarcodeDetector({ formats: ['qr_code'] }).detect(canvas)).map((code) => code.rawValue);
      });
      if (decoded && !decoded.includes('https://yoursparkpoint.org/gala')) throw new Error(`QR code decodes to ${JSON.stringify(decoded)}`);
      await page.screenshot({ path: join(dir, `${card}-preview.png`), type: 'png' });
      await page.addStyleTag({ content: '@page { size: 5.5in 8.5in; margin: 0; }' });
      await page.pdf({ path: join(dir, `${card}.pdf`), width: '5.5in', height: '8.5in', printBackground: true, preferCSSPageSize: true });
      console.log(`campaign/${card}.pdf`);
    }
  },

  async tickets(page) {
    await mkdir(join(OUT, 'tickets'), { recursive: true });
    for (const [template, width, height, name] of [
      ['ticket-square.html', 1080, 1080, 'sparkpoint-gala-ticket-2160x2160.png'],
      ['ticket-wide.html', 1920, 1080, 'sparkpoint-gala-ticket-16x9-3840x2160.png'],
      ['ticket-banner.html', 1800, 600, 'sparkpoint-gala-ticket-banner-3x1-3600x1200.png'],
      ['ticket-story.html', 1080, 1920, 'sparkpoint-gala-ticket-9x16-2160x3840.png'],
    ]) {
      await open(page, template, width, height, 2);
      await page.screenshot({ path: join(OUT, 'tickets', name), type: 'png' });
      console.log(`tickets/${name}`);
    }
  },

  // Uses the dark lockup from the logo group, so it renders after it.
  async share(page) {
    await mkdir(join(OUT, 'share'), { recursive: true });
    await open(page, 'share.html', 1200, 630, 1);
    await page.screenshot({ path: join(OUT, 'share', 'gala-share-world-of-connections.jpg'), type: 'jpeg', quality: 86 });
    console.log('share/gala-share-world-of-connections.jpg  (copy to public/assets/events/gala/ to update the site)');
  },

  // The board's trip promo: a digital set (an overview of all eight trips plus
  // one card per trip, 1080x1350) and a two-sided letter leave-behind (a
  // print-shop PDF with 0.125 in bleed, and a plain letter PDF for home printers).
  async trips(page) {
    // Warns when a tile's text runs past its tile, on the overview and the sheet.
    const checkTiles = async (label) => {
      const over = await page.evaluate(() => [...document.querySelectorAll('.tile')].filter((tile) => {
        const box = tile.getBoundingClientRect();
        const bad = [...tile.querySelectorAll("p")].find((p) => { const r = p.getBoundingClientRect(); return r.right > box.right + 1 || r.bottom > box.bottom + 1; }); if (bad) { const r = bad.getBoundingClientRect(); tile.dataset.why = `${bad.className} r${Math.round(r.right - box.right)} b${Math.round(r.bottom - box.bottom)}`; } return !!bad;
      }).map((tile) => `${tile.querySelector(".tname")?.textContent} (${tile.dataset.why})`));
      if (over.length) console.warn(`  ! ${label}: text runs past the tile for ${over.join(', ')}`);
    };
    const data = await loadPromoTrips();
    const dir = join(OUT, 'trips');
    await mkdir(join(dir, 'digital'), { recursive: true });
    await mkdir(join(dir, 'print'), { recursive: true });
    await openWith(page, 'trips-overview.html', 1080, 1350, 2, data);
    await checkTiles('overview');
    await page.screenshot({ path: join(dir, 'digital', 'sparkpoint-gala-trips-00-all-eight-1080x1350.jpg'), type: 'jpeg', quality: 90 });
    console.log('trips/digital/sparkpoint-gala-trips-00-all-eight-1080x1350.jpg');
    for (const trip of data.trips) {
      const name = `sparkpoint-gala-trips-${trip.connection}-${trip.id}-1080x1350.jpg`;
      await openWith(page, 'trips-card.html', 1080, 1350, 2, { ...data, trip });
      const overflow = await page.evaluate(() => {
        const body = document.querySelector('.body');
        return body.scrollHeight > body.clientHeight + 1 || document.getElementById('name').scrollWidth > body.clientWidth + 1;
      });
      if (overflow) console.warn(`  ! ${trip.id}: the card's text runs past its frame`);
      await page.screenshot({ path: join(dir, 'digital', name), type: 'jpeg', quality: 90 });
      console.log(`trips/digital/${name}`);
    }
    // The night front (with bleed for a print shop, and plain letter), and the
    // light version: cream paper on both sides, much less ink on a home printer.
    for (const [light, trim, w, h, name] of [
      [false, false, '8.75in', '11.25in', 'sparkpoint-gala-trips-leave-behind-letter-bleed.pdf'],
      [false, true, '8.5in', '11in', 'sparkpoint-gala-trips-leave-behind-letter.pdf'],
      [true, true, '8.5in', '11in', 'sparkpoint-gala-trips-leave-behind-letter-light.pdf'],
    ]) {
      await openWith(page, 'trips-sheet.html', 840, 1080, 2, { ...data, light });
      if (trim) await page.evaluate(() => document.body.classList.add('trim'));
      await page.addStyleTag({ content: `@page { size: ${w} ${h}; margin: 0; }` });
      const tight = await page.evaluate(() => [...document.querySelectorAll(".inner")].map((el) => el.scrollHeight - el.clientHeight > 1 ? `${el.closest(".page").dataset.side} by ${el.scrollHeight - el.clientHeight}px` : "").filter(Boolean).join(", "));
      if (tight) console.warn(`  ! ${name}: content runs past the safe area: ${tight}`);
      await checkTiles(name);
      await page.pdf({ path: join(dir, 'print', name), width: w, height: h, printBackground: true, preferCSSPageSize: true });
      console.log(`trips/print/${name}`);
    }
    // Previews of each side, for review.
    for (const [light, suffix] of [[false, ''], [true, '-light']]) {
      await openWith(page, 'trips-sheet.html', 816, 1056, 2, { ...data, light });
      await page.evaluate(() => document.body.classList.add('trim'));
      for (const [i, side] of (await page.$$('.page')).entries()) {
        const name = `sparkpoint-gala-trips-leave-behind${suffix}-${await side.evaluate((el) => el.dataset.side)}-preview.png`;
        await side.screenshot({ path: join(dir, 'print', name) });
        console.log(`trips/print/${name}`);
      }
    }
  },

  // Holiday movie trivia (Gala_Trivia_2026/QUIZ_RUNDOWN.md): the table answer card,
  // two to a letter sheet and one per 5.5 x 8.5 page, and the emcee's one-page cue card.
  async trivia(page) {
    const dir = join(OUT, 'trivia');
    await mkdir(dir, { recursive: true });
    await open(page, 'trivia-card.html', 1056, 816, 2);
    const over = await page.evaluate(() => [...document.querySelectorAll('.card .content')].some((c) => c.scrollHeight > c.clientHeight + 1));
    if (over) console.warn('  ! trivia card: content runs past its frame');
    await page.screenshot({ path: join(dir, 'gala-trivia-answer-card-2up-preview.png'), type: 'png' });
    await page.pdf({ path: join(dir, 'gala-trivia-answer-card-2up-letter.pdf'), width: '11in', height: '8.5in', printBackground: true, preferCSSPageSize: true });
    console.log('trivia/gala-trivia-answer-card-2up-letter.pdf');
    await page.addStyleTag({ content: '@page { size: 5.5in 8.5in; margin: 0; } html, body { width: 5.5in !important; }' });
    await page.evaluate(() => document.body.classList.add('single'));
    await page.setViewport({ width: 528, height: 816, deviceScaleFactor: 2 });
    await page.pdf({ path: join(dir, 'gala-trivia-answer-card-5.5x8.5.pdf'), width: '5.5in', height: '8.5in', printBackground: true, preferCSSPageSize: true });
    console.log('trivia/gala-trivia-answer-card-5.5x8.5.pdf');
    await open(page, 'trivia-cue.html', 816, 1056, 2);
    const overCue = await page.evaluate(() => { const c = document.querySelector('.content'); return c.scrollHeight > c.clientHeight + 1; });
    if (overCue) console.warn('  ! trivia cue card: content runs past the page');
    await page.screenshot({ path: join(dir, 'gala-trivia-emcee-cue-card-preview.png'), type: 'png' });
    await page.pdf({ path: join(dir, 'gala-trivia-emcee-cue-card-letter.pdf'), format: 'letter', printBackground: true, preferCSSPageSize: true });
    console.log('trivia/gala-trivia-emcee-cue-card-letter.pdf');
  },

  // The "00 Start here" guide for the Drive folder. Its thumbnails are the
  // other groups' output (and the email's, from npm run invite:gala), so run
  // it after them.
  async guide(page) {
    await open(page, 'invite.html', 1056, 816, 2);
    await (await page.$('.invite')).screenshot({ path: join(BUILD, 'guide-invite.png') });
    await open(page, 'guide.html', 816, 1056, 1);
    const name = '00 Start here - A World of Connections asset guide.pdf';
    await page.pdf({ path: join(OUT, name), format: 'letter', printBackground: true, preferCSSPageSize: true });
    console.log(name);
  },
};

const order = ['logo', 'invite', 'social', 'tickets', 'share', 'trips', 'campaign', 'trivia', 'guide'];
const asked = process.argv.slice(2);
for (const name of asked) {
  if (!order.includes(name)) throw new Error(`Unknown group "${name}". Use: ${order.join(', ')}`);
}
// The link preview needs the lockup PNG, so render the logo first when asked.
const run = asked.length ? order.filter((name) => asked.includes(name) || (name === 'logo' && asked.includes('share'))) : order;

await mkdir(BUILD, { recursive: true });
await writeQrCodes();
// Chromium refuses to start as root without --no-sandbox (root-based dev or CI
// containers); the templates are local files, so dropping the sandbox there is fine.
const args = ['--allow-file-access-from-files'];
if (process.getuid?.() === 0) args.push('--no-sandbox');
const browser = await puppeteer.launch({ args });
try {
  const page = await browser.newPage();
  for (const name of run) await groups[name](page);
} finally {
  await browser.close();
}
console.log(`Done. Files are in ${OUT}`);

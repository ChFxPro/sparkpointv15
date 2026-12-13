// Renders the SparkPoint Gala email invitation from template.html +
// invitation.config.json into output/gala-invitation/ (git-ignored).
//
//   npm run invite:gala
//
// The invitation is laid out at 600 CSS px (what email clients show) and
// captured at 2x, so it stays sharp on phones and retina screens. It's saved
// as a progressive JPEG to keep the email light.
import { readFile, mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// `--config other.json` renders from another settings file (e.g. to preview an
// update) and `--out dir` writes somewhere other than output/gala-invitation/.
const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const configPath = arg('--config') ? path.resolve(arg('--config')) : path.join(here, 'invitation.config.json');
const settings = JSON.parse(await readFile(configPath, 'utf8'));

// Facts from the Gala's event source (events/gala-2026/event.json) through the
// event kit; the config adds only the invitation's own choices.
const { loadEvent } = await import(pathToFileURL(path.join(root, 'event-kit', 'lib', 'load.mjs')).href);
const { fillEvent } = await import(pathToFileURL(path.join(root, 'event-kit', 'lib', 'fill.mjs')).href);
const EVENT = loadEvent('gala-2026');
const dollars = (n) => `$${n.toLocaleString('en-US')}`;
const config = {
  showPrices: settings.showPrices === true,
  tickets: { live: settings.tickets?.live === true, price: EVENT.derived.ticketPriceLabel, url: EVENT.derived.ticketUrlBare },
  venue: { name: EVENT.venue.name, short: EVENT.venue.boardName, place: EVENT.derived.venuePlace },
  pageUrl: EVENT.derived.pageUrlBare,
  trips: EVENT.items.list.map((t) => ({
    id: t.id,
    connection: t.connection,
    name: t.name,
    title: t.title,
    board: settings.boards?.[t.id] ?? t.board,
    nights: t.nights,
    travelers: t.travelers,
    stops: settings.routes?.[t.id] ?? t.stops.filter((s) => !s.routeOnly).map((s) => s.name),
    summary: t.summary,
    featured: t.featured,
    photo: t.image ? `../../public/assets/events/gala/trips/${t.image.file}-1600.webp` : null,
    price: t.price != null ? dollars(t.price) : null,
    photoAlt: t.image?.alt,
    photoPlace: t.image?.place,
    photoCredit: t.image?.credit,
    photoSource: t.image?.sourceUrl,
  })),
};

// The templates write {{EV:…}} for the date and other facts; fill them into
// copies beside the originals (so their relative links still work), then remove
// the copies when the render is done.
const prepared = {};
for (const name of ['template.html', 'newsletter.html']) {
  const file = path.join(here, `.build-${name}`);
  await writeFile(file, fillEvent(await readFile(path.join(here, name), 'utf8'), EVENT, name));
  prepared[name] = file;
}
const trips = (config.trips || []).length;
if (trips > 8) console.warn(`⚠ ${trips} trips listed; only the first 8 fit on the board.`);
// Trip prices are internal until Jeff sets public ones (2026-11-10): refuse a
// config that carries trips.json's listPrice, and say when prices are on.
if ((config.trips || []).some((t) => 'listPrice' in t)) throw new Error('A trip in the config has listPrice (internal). Remove it; public prices go in `price`.');
if (config.showPrices) console.warn('⚠ showPrices is on: trip prices will be printed on the images.');
if (config.tickets?.live && !config.tickets?.url) console.warn('⚠ tickets.live is true but tickets.url is empty.');

const outDir = arg('--out') ? path.resolve(arg('--out')) : path.join(root, 'output/gala-invitation');
await mkdir(outDir, { recursive: true });
const browser = await puppeteer.launch({ args: ['--no-sandbox', '--allow-file-access-from-files'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 1000, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((cfg) => { window.__INVITE__ = cfg; }, config);
  await page.goto('file://' + prepared['template.html'], { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  const fontsOk = await page.evaluate(() => document.fonts.check('700 40px "Josefin Sans"') && document.fonts.check('300 16px "Josefin Sans"'));
  if (!fontsOk) throw new Error('Fonts failed to load; run `npm install` first.');

  const png = await page.screenshot({ fullPage: true, type: 'png' });
  const stamp = config.tickets?.live ? 'tickets' : 'save-the-date';
  const file = path.join(outDir, `sparkpoint-gala-invitation-${stamp}.jpg`);
  const info = await sharp(png).jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(file);
  console.log(`✓ ${path.relative(root, file)}  ${info.width}×${info.height}  ${Math.round(info.size / 1024)} KB`);

  // The newsletter: newsletter.html cut into one image per <section data-slice>,
  // so the email can put real text and buttons between them. Sections marked
  // data-anim become looping GIFs whose first frame is the finished picture
  // (desktop Outlook shows only that frame).
  const sliceDir = path.join(outDir, 'newsletter');
  await mkdir(sliceDir, { recursive: true });
  await page.goto('file://' + prepared['newsletter.html'], { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  const frameCounts = await page.evaluate(() => window.__frames);
  let total = 0;
  for (const el of await page.$$('[data-slice]')) {
    const { name, anim } = await el.evaluate((node) => ({ name: node.dataset.slice, anim: node.dataset.anim }));
    let out;
    if (!anim) {
      out = path.join(sliceDir, `${name}.jpg`);
      await sharp(await el.screenshot({ type: 'png' })).jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(out);
    } else {
      const n = frameCounts[anim];
      const frames = [];
      for (let k = 0; k < n; k += 1) {
        await page.evaluate((a, i) => window.__setFrame(a, i), anim, k);
        frames.push(await el.screenshot({ type: 'png' }));
      }
      await page.evaluate((a) => window.__setFrame(a, 0), anim);
      // Hold the finished frame, run the animation, hold its last frame.
      const delay = frames.map((_, i) => (i === 0 ? 2600 : i === n - 1 ? 2200 : anim === 'flap' ? 90 : 70));
      out = path.join(sliceDir, `${name}.gif`);
      await sharp(frames, { join: { animated: true } }).gif({ delay, loop: 0, colours: 128, effort: 10, dither: 0.6 }).toFile(out);
    }
    const meta = await sharp(out, { animated: true }).metadata();
    const kb = Math.round((await readFile(out)).length / 1024);
    // 04-trips-all is an alternative to the cut-up trip cards, not an extra.
    if (!name.endsWith('-all')) total += kb;
    const flag = anim && kb > 1024 ? '  ⚠ over 1 MB' : '';
    console.log(`✓ ${path.relative(root, out)}  ${meta.width}×${meta.pageHeight || meta.height}${anim ? `  ${meta.pages} frames` : ''}  ${kb} KB${flag}`);
  }
  console.log(`  newsletter total ${Math.round(total / 102.4) / 10} MB${total > 2560 ? '  ⚠ over 2.5 MB' : ''}`);
} finally {
  await browser.close();
  for (const file of Object.values(prepared)) await unlink(file).catch(() => {});
}

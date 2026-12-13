// Screenshot every slide of an offline show folder, opened from disk as on the
// night, with animations finished: a quick check that every slide and picture
// made it. Adopted from the Gala's gala-show/slides-offline/contact-sheet.mjs.
//
//   npm run event -- deck sheet <id> [--dir <show folder>] [--out <dir>]

import { existsSync, mkdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { ROOT } from '../lib/load.mjs';
import { mirrorOut } from './mirror.mjs';

const require = createRequire(join(ROOT, 'package.json'));

// System Chrome plays H.264 film; the bundled Chromium may not. Use it when it's there.
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function contactSheet(id, flags = {}) {
  const puppeteer = require('puppeteer');
  const dir = resolve(flags.dir ?? mirrorOut(id));
  const out = resolve(flags.out ?? join(dir, '..', 'contact-sheet'));
  mkdirSync(out, { recursive: true });
  const url = pathToFileURL(join(dir, 'index.html')).href;
  const browser = await puppeteer.launch({
    ...(existsSync(CHROME) ? { executablePath: CHROME } : {}),
    headless: true,
    args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 540 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));
  await page.goto(`${url}#1`, { waitUntil: 'load' });
  const n = await page.evaluate(() => document.querySelectorAll('#stage > section').length);
  const shots = [];
  for (let i = 0; i < n; i++) {
    // The player ignores a second "next" within half a second, so go by slide number.
    await page.evaluate((k) => { location.hash = `#${k}`; }, i + 1);
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(() => {
      const s = document.querySelector('#stage > section.on');
      s.querySelectorAll('.fragment').forEach((f) => f.classList.add('visible'));
    });
    await new Promise((r) => setTimeout(r, 1500));
    await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch {} }));
    const sid = await page.evaluate(() => document.querySelector('#stage > section.on').id);
    const file = join(out, `${String(i + 1).padStart(2, '0')}-${sid}.jpg`);
    await page.screenshot({ path: file, quality: 80, type: 'jpeg' });
    shots.push(file);
  }
  await browser.close();
  console.log(`${n} slides screenshotted to ${relative(ROOT, out)}/`);
  console.log(errors.length ? errors.join('\n') : 'no errors');
  return shots;
}

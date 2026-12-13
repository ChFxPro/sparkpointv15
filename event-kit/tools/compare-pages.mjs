// Screenshot the same pages from two builds (reduced motion) and compare pixels.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
const [dirA, dirB, outDir, ...paths] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt' };
function serve(dir) {
  return new Promise((res) => {
    const s = http.createServer(async (req, resp) => {
      let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
      let f = join(dir, p);
      try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { f = f + '.html'; }
      try { const b = await readFile(f); resp.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); resp.end(b); }
      catch { try { const b = await readFile(join(dir, '404.html')); resp.writeHead(404, { 'content-type': 'text/html' }); resp.end(b); } catch { resp.writeHead(404); resp.end(); } }
    }).listen(0, () => res(s));
  });
}
const a = await serve(dirA), b = await serve(dirB);
const browser = await puppeteer.launch({ args: ['--hide-scrollbars'] });
const results = [];
for (const [label, w, h, mobile] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
  for (const path of paths) {
    const shots = [];
    for (const srv of [a, b]) {
      const page = await browser.newPage();
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setRequestInterception(true);
      page.on('request', (r) => (/^http:\/\/localhost|^http:\/\/127|^data:/.test(r.url()) ? r.continue() : r.abort()));
      await page.goto(`http://localhost:${srv.address().port}${path}`, { waitUntil: 'networkidle0', timeout: 60000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      // Scroll through so lazy sections render, then back to the top.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
      await new Promise((r) => setTimeout(r, 1200));
      const file = join(outDir, `${label}${path.replace(/\W+/g, '_')}-${shots.length ? 'after' : 'before'}.png`);
      await page.screenshot({ path: file, fullPage: true });
      shots.push(file);
      await page.close();
    }
    const [x, y] = await Promise.all(shots.map((f) => sharp(f).raw().toBuffer({ resolveWithObject: true })));
    let diff = 0;
    const same = x.info.width === y.info.width && x.info.height === y.info.height;
    if (same) for (let i = 0; i < x.data.length; i += 4) if (x.data[i] !== y.data[i] || x.data[i + 1] !== y.data[i + 1] || x.data[i + 2] !== y.data[i + 2]) diff++;
    results.push(`${label} ${path}: ${same ? `${x.info.width}×${x.info.height}, ${diff} differing pixels` : `size differs ${x.info.width}×${x.info.height} vs ${y.info.width}×${y.info.height}`}`);
  }
}
await browser.close(); a.close(); b.close();
console.log(results.join('\n'));

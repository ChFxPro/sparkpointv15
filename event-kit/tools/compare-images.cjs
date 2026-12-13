const sharp = require(require.resolve('sharp', { paths: [process.cwd()] }));
const fs = require('fs'), path = require('path');
const [A, B] = process.argv.slice(2);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
(async () => {
  const files = walk(A).map((f) => path.relative(A, f));
  let same = 0, diff = [], other = [];
  for (const f of files) {
    const b = path.join(B, f);
    if (!fs.existsSync(b)) { diff.push(`${f}: missing after`); continue; }
    if (/\.(png|jpe?g|gif|webp)$/i.test(f)) {
      const [x, y] = await Promise.all([path.join(A, f), b].map((p) => sharp(p, { animated: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
      if (x.info.width !== y.info.width || x.info.height !== y.info.height) { diff.push(`${f}: size ${x.info.width}x${x.info.height} vs ${y.info.width}x${y.info.height}`); continue; }
      let n = 0, max = 0;
      for (let i = 0; i < x.data.length; i++) { const d = Math.abs(x.data[i] - y.data[i]); if (d) { n++; if (d > max) max = d; } }
      if (n) diff.push(`${f}: ${n} channel values differ (max ${max})`); else same++;
    } else other.push(f);
  }
  for (const f of walk(B).map((f) => path.relative(B, f))) if (!fs.existsSync(path.join(A, f))) diff.push(`${f}: new after`);
  console.log(`${same} images identical; ${diff.length} differ; ${other.length} non-image files (${[...new Set(other.map((f) => path.extname(f)))].join(' ')})`);
  diff.forEach((d) => console.log('  ' + d));
})();

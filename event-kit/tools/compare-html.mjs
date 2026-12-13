import { readFileSync } from 'node:fs';
const norm = (t) => t
  .replace(/<link rel="(modulepreload|stylesheet)"[^>]*>/g, '')
  .replace(/<script type="module"[^>]*><\/script>/g, '')
  .replace(/-[A-Za-z0-9_-]{8}\.(js|css|webp|jpg|png|woff2)/g, '-HASH.$1')
  .replace(/ style="--face:[^"]*"/g, '')
  .replace(/></g, '>\n<');
const [a, b] = process.argv.slice(2).map((f) => norm(readFileSync(f, 'utf8')).split('\n'));
let diffs = 0;
const max = Math.max(a.length, b.length);
for (let i = 0; i < max; i++) if (a[i] !== b[i]) { if (diffs++ < 8) console.log(`line ${i}\n- ${a[i]?.slice(0, 300)}\n+ ${b[i]?.slice(0, 300)}`); }
console.log(diffs ? `${diffs} differing lines (of ${max})` : `IDENTICAL after normalising (${max} lines)`);
// How many lockup style attributes were there?
console.log('lockup style attrs in after:', (readFileSync(process.argv[3], 'utf8').match(/style="--face:/g) || []).length);

// `npm run event -- check <id>`: everything that can go wrong between an
// event's source and what ships. Errors stop a build; warnings are listed for
// a person to decide.
//
//  1. shape      the source has every required field (load.mjs)
//  2. kit        the event was made with this major version of the kit
//  3. generated  the committed site files match the source
//  4. drift      other copies of the facts (trip kit, invitation, promo) agree with the source
//  5. words      no banned wording on the event's surfaces (auction, bid…), unless negated
//  6. fonts      no banned font (Fraunces on the Gala) on the event's surfaces
//  7. credits    every photo credit carries a licence that needs one; never Envato or CC0
//  8. private    no private.json value or private field name reaches src/ or public/

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { KIT_VERSION, ROOT, eventDir, loadEvent, loadPrivate } from './load.mjs';
import { siteData, staleOutputs } from './generate.mjs';

const TEXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.html', '.json', '.svg', '.txt', '.xml']);
const NEGATION = /\b(no|not|never|without|retired|instead of|isn[’']t|there[’']s no|nor)\b/i;

function walk(path, out = []) {
  if (!existsSync(path)) return out;
  const st = statSync(path);
  if (st.isFile()) {
    if (TEXT.has(extname(path))) out.push(path);
    return out;
  }
  for (const name of readdirSync(path)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    walk(join(path, name), out);
  }
  return out;
}

/** Files on the event's surfaces: each entry is a path or a path prefix ("src/pages/Gala"). */
export function surfaceFiles(ev, root = ROOT) {
  const files = new Set();
  for (const entry of ev.rules?.surfaces ?? []) {
    const full = join(root, entry);
    if (existsSync(full)) {
      walk(full).forEach((f) => files.add(f));
      continue;
    }
    // A prefix: every file in the folder whose name starts with it.
    const dir = join(full, '..');
    const stem = full.slice(dir.length + 1);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (name.startsWith(stem)) walk(join(dir, name)).forEach((f) => files.add(f));
    }
  }
  return [...files].sort();
}

/** Remove comments, so notes like "// No auction wording" don't count as copy. */
export function stripComments(text, ext) {
  let t = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  if (ext !== '.json') {
    t = t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    t = t.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, pre) => pre + ' '.repeat(m.length - pre.length));
  }
  return t;
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

export function scanWords(ev, files, root = ROOT) {
  const found = [];
  const words = ev.rules?.bannedWords ?? [];
  if (!words.length) return found;
  const re = new RegExp(`\\b(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');
  for (const file of files) {
    const text = stripComments(readFileSync(file, 'utf8'), extname(file));
    for (const m of text.matchAll(re)) {
      const before = text.slice(Math.max(0, m.index - 200), m.index);
      const sentence = before.split(/[.!?\n]/).pop();
      if (NEGATION.test(sentence)) continue;
      // A "Retired:" list names old wording on purpose.
      const line = text.slice(text.lastIndexOf('\n', m.index) + 1, m.index);
      if (/\bRetired\b/i.test(line)) continue;
      found.push(`${relative(root, file)}:${lineOf(text, m.index)} "${m[0]}"`);
    }
  }
  return found;
}

export function scanFonts(ev, files, root = ROOT) {
  const found = [];
  for (const font of ev.rules?.bannedFonts ?? []) {
    const re = new RegExp(font, 'gi');
    for (const file of files) {
      const text = stripComments(readFileSync(file, 'utf8'), extname(file));
      for (const m of text.matchAll(re)) {
        const sentence = text.slice(Math.max(0, m.index - 200), m.index).split(/[.!?\n]/).pop();
        if (NEGATION.test(sentence)) continue;
        found.push(`${relative(root, file)}:${lineOf(text, m.index)} uses ${font}`);
      }
    }
  }
  return found;
}

export function scanCredits(ev, files, root = ROOT) {
  const problems = [];
  const required = ev.rules?.credit?.required ?? [];
  const never = ev.rules?.credit?.never ?? [];
  for (const item of ev.items.list) {
    const credit = item.image?.credit;
    if (!item.image) continue;
    // A credit is required only where the licence needs one (CC BY, CC BY-SA, known
    // from the image's licenseUrl). A CC0 or Envato photo with no credit is correct.
    const needsCredit = /creativecommons\.org\/licenses\/by(-sa)?\//i.test(item.image.licenseUrl ?? '');
    if (!credit) {
      if (needsCredit) problems.push(`item ${item.id}: its photo's licence (${item.image.licenseUrl}) needs a credit line, and it has none`);
    } else if (required.length && !required.some((l) => credit.includes(l))) problems.push(`item ${item.id}: credit "${credit}" names no licence that needs one (${required.join(', ')}); if none is needed, drop the credit`);
    if (credit && never.some((n) => credit.includes(n))) problems.push(`item ${item.id}: credit names ${never.find((n) => credit.includes(n))}, which is never credited`);
  }
  if (never.length) {
    const re = new RegExp(`\\b(${never.join('|')})\\b`, 'g');
    for (const file of files) {
      const text = stripComments(readFileSync(file, 'utf8'), extname(file));
      for (const m of text.matchAll(re)) problems.push(`${relative(root, file)}:${lineOf(text, m.index)} credits ${m[0]}`);
    }
  }
  return problems;
}

/** Every leaf value in private.json that is distinctive enough to search for. */
function privateValues(priv, out = []) {
  if (Array.isArray(priv)) priv.forEach((v) => privateValues(v, out));
  else if (priv && typeof priv === 'object') Object.values(priv).forEach((v) => privateValues(v, out));
  else if (typeof priv === 'number' && priv >= 100) out.push(String(priv), priv.toLocaleString('en-US'));
  else if (typeof priv === 'string' && priv.length >= 6) out.push(priv);
  return out;
}

/** Private values held in mirrors (e.g. the trip kit's listPrice), for the leak scan. */
export function mirrorPrivate(ev) {
  const out = [];
  for (const mirror of ev.mirrors ?? []) {
    if (!mirror.private?.length) continue;
    const file = mirror.path.startsWith('/') ? mirror.path : join(ROOT, mirror.path);
    if (!existsSync(file)) continue;
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const list = mirror.itemsAt ? mirror.itemsAt.split('.').reduce((o, k) => o?.[k], data) : data;
    for (const x of Array.isArray(list) ? list : Object.values(list ?? {})) {
      for (const key of mirror.private) if (x?.[key] != null) out.push(x[key]);
    }
  }
  return out;
}

export function scanPrivate(ev, priv, root = ROOT) {
  const problems = [];
  const site = JSON.stringify(siteData(ev));
  for (const key of ev.rules?.privateFields ?? []) {
    if (site.includes(`"${key}"`)) problems.push(`the site data would carry the private field "${key}"`);
  }
  const files = [...walk(join(root, 'src')), ...walk(join(root, 'public'))];
  // A private number that is also a public one (one trip's list price can equal
  // another's public price) can't be told apart in text, so it isn't searched for.
  const publicValues = new Set(privateValues(siteData(ev)));
  const values = [...new Set(privateValues(priv))].filter((v) => !publicValues.has(v));
  const keys = ev.rules?.privateFields ?? [];
  const keyRe = keys.length ? new RegExp(`["']?\\b(${keys.join('|')})\\b["']?\\s*:`, 'g') : null;
  for (const file of files) {
    const raw = readFileSync(file, 'utf8');
    const text = stripComments(raw, extname(file));
    for (const v of values) {
      // Whole numbers only: "6900" must not match inside "69000" or a hash.
      const re = new RegExp(`(^|[^0-9A-Za-z])${v.replace(/[.*+?^${}()|[\]\\$]/g, '\\$&')}($|[^0-9A-Za-z])`);
      const m = re.exec(text);
      if (m) problems.push(`${relative(root, file)}:${lineOf(text, m.index)} contains a private.json value`);
    }
    if (keyRe) for (const m of text.matchAll(keyRe)) problems.push(`${relative(root, file)}:${lineOf(text, m.index)} has a "${m[1]}" field`);
  }
  return problems;
}

/** Copies of the facts outside the source: each mirror names its file and how to compare. */
export function drift(ev) {
  const notes = [];
  const mirrors = ev.mirrors ?? [];
  for (const mirror of mirrors) {
    const file = mirror.path.startsWith('/') ? mirror.path : join(ROOT, mirror.path);
    if (!existsSync(file)) {
      notes.push(`(skipped) ${mirror.path} is not on this machine`);
      continue;
    }
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const list = mirror.itemsAt ? mirror.itemsAt.split('.').reduce((o, k) => o?.[k], data) : data;
    if (!mirror.keyed && !Array.isArray(list)) {
      notes.push(`${mirror.path}: no item list at ${mirror.itemsAt}`);
      continue;
    }
    const byId = mirror.keyed ? new Map(Object.entries(list)) : new Map(list.map((x) => [x[mirror.idField ?? 'id'], x]));
    for (const item of ev.items.list) {
      const other = byId.get(item.id);
      if (!other) {
        notes.push(`${mirror.path}: has no "${item.id}"`);
        continue;
      }
      for (const [ours, theirs] of Object.entries(mirror.fields)) {
        const a = ours.split('.').reduce((o, k) => o?.[k], item);
        const b = theirs.split('.').reduce((o, k) => o?.[k], other);
        if (b === undefined) continue;
        if (JSON.stringify(a) !== JSON.stringify(b)) notes.push(`${mirror.path}: ${item.id}.${theirs} is ${JSON.stringify(b)}, the source says ${JSON.stringify(a)}`);
      }
      byId.delete(item.id);
    }
    for (const extra of byId.keys()) notes.push(`${mirror.path}: has "${extra}", which the source doesn't`);
  }
  // Brand kit text still carrying banned words (outside the repo, so a warning).
  if (ev.brandKit && existsSync(ev.brandKit)) {
    const kitFiles = walk(ev.brandKit).filter((f) => /\.(html|md|txt|json)$/.test(f) && !f.includes('/pack/') && statSync(f).size < 2_000_000);
    const words = scanWords({ rules: { bannedWords: ev.rules.bannedWords } }, kitFiles, ev.brandKit);
    for (const w of words) notes.push(`brand kit ${w}`);
  }
  return notes;
}

/** Typed copies of the date that disagree with the source, on the event's surfaces. */
export function dateDrift(ev, files, root = ROOT) {
  const notes = [];
  const months = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec';
  const re = new RegExp(`\\b(${months})\\.? (\\d{1,2})\\b`, 'gi');
  const want = ev.derived.dateMonthDay.toLowerCase();
  const wantMonth = want.slice(0, 3);
  const wantDay = String(Number(want.split(' ')[1]));
  const counts = new Map();
  for (const file of files) {
    if (/\.generated\.(ts|css)$/.test(file)) continue;
    const text = stripComments(readFileSync(file, 'utf8'), extname(file));
    for (const m of text.matchAll(re)) {
      const month = m[1].toLowerCase().slice(0, 3);
      if (month === wantMonth && m[2] === wantDay) {
        const rel = relative(root, file);
        counts.set(rel, (counts.get(rel) ?? 0) + 1);
      }
    }
  }
  if (counts.size) notes.push(`the date is still typed by hand in ${counts.size} file(s): ${[...counts].map(([f, n]) => `${f} (${n})`).join(', ')}`);
  return notes;
}

export function check(id, { root = ROOT } = {}) {
  const errors = [];
  const warnings = [];
  let ev;
  try {
    ev = loadEvent(id);
  } catch (err) {
    return { errors: [err.message], warnings, ev: null };
  }
  const [kitMajor] = KIT_VERSION.split('.');
  const [evMajor] = String(ev.kitVersion).split('.');
  if (kitMajor !== evMajor) errors.push(`made with kit ${ev.kitVersion}; this kit is ${KIT_VERSION}. Read event-kit/CHANGELOG.md for the migration.`);
  else if (ev.kitVersion !== KIT_VERSION) warnings.push(`made with kit ${ev.kitVersion}; this kit is ${KIT_VERSION} (same major: should still build)`);

  for (const file of staleOutputs(ev)) errors.push(`${relative(root, file)} is out of date: run npm run event -- build ${id}`);

  const files = surfaceFiles(ev, root);
  for (const w of scanWords(ev, files, root)) errors.push(`banned word: ${w}`);
  for (const f of scanFonts(ev, files, root)) errors.push(`banned font: ${f}`);
  for (const c of scanCredits(ev, files, root)) errors.push(`credits: ${c}`);
  for (const p of scanPrivate(ev, { file: loadPrivate(id), mirrors: mirrorPrivate(ev) }, root)) errors.push(`private: ${p}`);
  for (const d of drift(ev)) warnings.push(`drift: ${d}`);
  for (const d of dateDrift(ev, files, root)) warnings.push(`typed copy: ${d}`);
  return { errors, warnings, ev, surfaces: files.length };
}

export { eventDir };

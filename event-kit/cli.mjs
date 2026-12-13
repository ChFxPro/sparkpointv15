#!/usr/bin/env node
// The event kit's one command. See event-kit/README.md.
//
//   npm run event -- list
//   npm run event -- new <id> [--name "Lantern Supper"] [--date 2027-03-06T18:00:00-05:00]
//   npm run event -- check <id> | --all
//   npm run event -- build <id> | --all        site data + tokens
//   npm run event -- print <id> [group…]       kit print and invitation set
//   npm run event -- deck slides <id>          item slides for the Slides deck
//   npm run event -- deck project <id>         a starter Slides project (title, items, thanks)
//   npm run event -- deck mirror <id> --project <dir> --assets <dir> [--media <json>] [--out <dir>]
//   npm run event -- deck sheet <id>           screenshot every slide of the offline copy
//   npm run event -- board <id>                Production House board lines

import { relative } from 'node:path';
import { KIT_VERSION, ROOT, listEvents } from './lib/load.mjs';
import { check } from './lib/check.mjs';
import { buildSite } from './lib/generate.mjs';

const [command, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) {
    const key = rest[i].slice(2);
    const next = rest[i + 1];
    if (next != null && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else flags[key] = true;
  } else args.push(rest[i]);
}

const ids = () => (flags.all ? listEvents() : args.length ? [args[0]] : fail('Name an event id, or --all.'));

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function main() {
  switch (command) {
    case 'list': {
      console.log(`Event kit ${KIT_VERSION}. Events:`);
      for (const id of listEvents()) console.log(`  ${id}`);
      return;
    }
    case 'check': {
      let bad = 0;
      for (const id of ids()) {
        const { errors, warnings, surfaces } = check(id);
        console.log(`\n${id}: ${errors.length} error(s), ${warnings.length} warning(s), ${surfaces ?? 0} surface file(s) scanned`);
        for (const e of errors) console.log(`  ✗ ${e}`);
        for (const w of warnings) console.log(`  ! ${w}`);
        if (errors.length) bad++;
      }
      if (bad) process.exit(1);
      return;
    }
    case 'build': {
      for (const id of ids()) {
        const changed = buildSite(id);
        console.log(`${id}: ${changed.length ? changed.map((f) => relative(ROOT, f)).join(', ') : 'site data already up to date'}`);
      }
      return;
    }
    case 'new': {
      const { newEvent } = await import('./lib/new.mjs');
      await newEvent(args[0], flags);
      return;
    }
    case 'board': {
      const { boardLines } = await import('./lib/new.mjs');
      console.log(boardLines(args[0]).join('\n'));
      return;
    }
    case 'print': {
      const { renderPrint } = await import('./print/render.mjs');
      await renderPrint(args[0], args.slice(1), flags);
      return;
    }
    case 'deck': {
      const [sub, id] = args;
      if (sub === 'slides') {
        const { writeItemSlides } = await import('./deck/slides.mjs');
        await writeItemSlides(id, flags);
      } else if (sub === 'project') {
        const { writeStarterProject } = await import('./deck/slides.mjs');
        await writeStarterProject(id, flags);
      } else if (sub === 'sheet') {
        const { contactSheet } = await import('./deck/contact-sheet.mjs');
        await contactSheet(id, flags);
      } else if (sub === 'mirror') {
        const { mirror } = await import('./deck/mirror.mjs');
        await mirror(id, flags);
      } else fail('deck slides <id> | deck project <id> | deck mirror <id> --project <dir> --assets <dir> | deck sheet <id>');
      return;
    }
    default:
      fail('Commands: list, new, check, build, print, deck, board. See event-kit/README.md.');
  }
}

main().catch((err) => fail(err.stack ?? String(err)));

# SparkPoint event kit

One source file per event, and everything else built from it: the website's
data and colours, the lockup, the print set and invitation, the show deck's
item slides and the offline copy of the deck. Built from what the Gala (A World
of Connections, Dec 11, 2026) made, so the next event starts where the Gala
finished. Plan: https://claude.ai/artifact/3Gm6eaac4QRH4D8kudoPvL (approved by
Jeff 2026-12-13).

The rule is the one from the Gala: **a fact lives in one place.** Fix it in the
event's source and regenerate; never fix it in an output.

```
Branding/<Event>/ (art masters, fonts, footage)     events/<id>/private.json (git-ignored)
                 \                                  /
                  events/<id>/event.json   ← THE source
                               |
                 npm run event -- build <id>  …  print <id>  …  deck slides <id>
                               |
    site data + tokens   lockup   print set + invitation   item slides → Claude Slides deck (THE primary)
                                                                              |
                                                          npm run event -- deck mirror <id>
                                                                              |
                                                          offline show folder (generated, never edited)
       npm run event -- check <id>  runs over all of it
```

## Start a new event

```bash
npm run event -- new lantern-supper-2027 --name "Lantern Supper" --kind Supper --date 2027-03-06T18:30:00-05:00 --end 2027-03-06T21:00:00-05:00
```

1. Fill in `events/<id>/event.json` (see "The source" below). Private numbers go
   in `events/<id>/private.json`, which git ignores. **Never buyer lists or other
   personal data, in either file.**
2. `npm run event -- check <id>`, then `npm run event -- build <id>`.
3. `npm run event -- print <id>`: invitation card (5 × 7 in PDF and PNG), social
   square, email invitation image, in `output/events/<id>/print/`.
4. `npm run event -- deck project <id>`: a starter Claude Slides project (title,
   one slide per item, thanks) in `output/events/<id>/deck/project/`. Make the
   Slides deck from it; that deck is the primary from then on.
5. On the dev server, `/internal/events/<id>` shows the event drawn from its
   source with the kit's lockup and its own colours and typeface. It is never
   routed in a build.
6. Before the show: `npm run event -- deck mirror <id> --project <dir> --assets <dir>`
   builds the offline copy, then `npm run event -- deck sheet <id>` screenshots
   every slide from disk. Copy the folder to the show laptop and test it with
   the internet off.
7. `new` prints the Production House board lines for the event's sources and
   generators (`npm run event -- board <id>` prints them again).

The event's real page is still designed for the event; the kit gives it the
data (`src/data/events/<id>.generated.ts`), the colour tokens
(`src/data/events/<id>.tokens.generated.css`) and the lockup
(`src/components/EventLockup.tsx`).

## Commands

| Command | Does |
| --- | --- |
| `npm run event -- list` | The kit version and every event. |
| `npm run event -- new <id>` | Starts an event from `event-kit/template/event.json`. |
| `npm run event -- check <id>` / `--all` | Shape, kit version, stale generated files, banned words, banned fonts, credits, private leaks (errors); drift against other copies and typed dates (warnings). |
| `npm run event -- build <id>` / `--all` | Writes the site data and tokens. Commit them: the deploy doesn't run the kit, and `check` (run before every build) fails when they're stale. |
| `npm run event -- print <id> [invite social email]` | The kit's print set. The Gala keeps its own (`print:gala`, `invite:gala`), which reads the same source. |
| `npm run event -- deck slides <id>` | One Slides-ready slide per item, from an event template (`events/<id>/deck/item-slide.html`) or the kit's. |
| `npm run event -- deck project <id>` | A whole starter deck project. |
| `npm run event -- deck mirror <id> …` | The offline copy of the Slides deck (`event-kit/deck/build.py`). |
| `npm run event -- deck sheet <id>` | Screenshots of every slide of the offline copy. |
| `npm run event -- board <id>` | Production House board lines. |
| `node --test event-kit/test/` | The kit's tests (planted rule breaks, date wordings). |

## The source

`events/<id>/event.json`, described by `event-kit/schema/event.schema.json`:

- `name`: `full`, `byline`, `subline`, `fullTitle`, `label` (the accessible
  name), `casual`, `board` (split-flap wording) and `lockup` words (`kicker`,
  `hero`, `ribbon`).
- `tagline`, `category`, `summary`.
- `date`: `start`, `end` (ISO with offset) and `timeZone`. Every wording of the
  date comes from these (`event-kit/lib/format.mjs`: "Friday, December 11, 2026",
  "Dec. 11", "DEC 11", "6 p.m.", "6:00–9:00 p.m.", "11.12.26" and more).
- `venue` (with `shortName`, `boardName`), `home`, `tickets`, `links`.
- `palette` (any names), `roles` (which palette colour is background, surface,
  ink, text, accent, highlight, muted: the kit's own templates use roles),
  `fonts.display` (`family`, `stack`, `package`), `tokens` (the CSS variable
  prefix and selectors), `lockup.dark` / `lockup.light` colours.
- `items`: `kind`, `noun` (`one`, `many`, `numbered`), `showPrices`,
  `countWord`, and `list` (each with `id`, `name`, `title`, `summary`,
  `included`, `price`, `stops`, `image` with its credit…).
- `rules`: `bannedWords`, `bannedFonts`, `privateFields`, `credit`
  (`required` licences, `never` credited) and `surfaces` (files or path
  prefixes the check scans).
- `mirrors`: other copies of the facts (the Gala's trip kit), compared field by
  field; `private` names fields there that are only read to check for leaks.
- `deck`: the primary Slides deck's link, the show copy, mirror options.

Templates write placeholders, never facts: `{{EV:dateLong}}`,
`{{EV:venue.name}}`, `{{EV:colors.accent}}`, `{{IT:title}}` for an item,
`{{BLOB:loop}}` for a picture already in the Slides deck. An unknown
placeholder stops the render.

## Rules the kit enforces

- **Private stays private.** Anything in `private.json`, and fields named in
  `rules.privateFields`, never go into the site data; `check` searches `src/` and
  `public/` for their values and names.
- **Words.** `rules.bannedWords` (the Gala: auction, bidding, "land only"…) may
  not appear on the event's surfaces, except negated ("there's no auction") or in
  a "Retired:" list. Code comments are not copy.
- **Fonts.** `rules.bannedFonts` (the Gala: Fraunces) may not appear on its surfaces.
- **Credits.** A photo credit must name a licence that needs one (CC BY,
  CC BY-SA); Envato and CC0 are never credited.
- **One primary deck.** The Slides deck is edited; the offline copy is generated
  from it with `deck mirror` and never edited by hand.
- **Nothing is published or sent by the kit.** It writes files; people publish.

## Versions

`VERSION` is the kit's version (semver); each event's `kitVersion` says which
version made it. `check` fails on a different major version and warns on a
different minor or patch. Every change goes in `CHANGELOG.md`, with a migration
note when it changes the source's shape. Changes come from use: Production
House friction notes feed the changelog at each production's wrap-up.

## Proving an extraction changed nothing

`event-kit/tools/` keeps the checks used when the Gala moved onto the kit:
`compare-html.mjs` (prerendered pages, ignoring asset hashes),
`compare-pages.mjs` (screenshots of two builds, reduced motion) and
`compare-images.cjs` (a folder of renders against a baseline). Render the
baseline first; some renders vary a little from run to run, so compare a
baseline with itself to know the noise.

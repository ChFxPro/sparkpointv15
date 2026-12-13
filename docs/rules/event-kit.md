# Event kit rules

**Covers:** `event-kit/`, `events/`, `src/data/events/`, `src/components/EventLockup.tsx` and `eventLockup.css`, `src/pages/EventKitPreviewPage.tsx`, `/internal/events/:id`

The how-to is `event-kit/README.md`; what changed between versions is `event-kit/CHANGELOG.md`. Plan approved by Jeff 2026-12-13 (https://claude.ai/artifact/3Gm6eaac4QRH4D8kudoPvL); built from the Gala.

## Rules

- **A fact lives in one place:** `events/<id>/event.json` (name and lockup words, date, venue, tickets, links, palette and roles, fonts, lockup colours, items, rules, mirrors, deck). Change it there and regenerate; never fix a fact in a page, a print template or a slide. Templates write placeholders (`{{EV:dateLong}}`, `{{IT:title}}`), and an unknown placeholder stops the render.
- **Generated files are committed and never edited by hand:** `src/data/events/<id>.generated.ts` and `<id>.tokens.generated.css`, written by `npm run event -- build <id>` (the deploy doesn't run the kit).
- **The check runs in `prebuild`** (`npm run event -- check --all`) and fails the build on a stale generated file, a banned word or font on an event's `rules.surfaces` (unless negated, or in a "Retired:" list; code comments don't count), a photo credit that names no licence needing one (and never Envato or CC0), or a private value or field reaching `src/` or `public/`. Drift against an event's `mirrors` (the Gala's trip kit) and dates still typed by hand are warnings. `npm run event:test` runs its tests.
- **Private stays private:** list prices and margins go only in `events/<id>/private.json`, which git ignores. The site generator also strips `rules.privateFields`, `rules`, `mirrors`, `deck` and local paths. Buyer lists and other personal data never go in the repo, in either file.
- **One primary deck:** each event's Claude Slides deck is edited; its offline copy is generated with `npm run event -- deck mirror <id>` (`event-kit/deck/build.py`, adopted from the Gala's `gala-show/slides-offline/build.py`) and never edited by hand. `deck slides` / `deck project` write Slides-ready HTML to `output/`; nothing in the kit publishes or sends anything.
- **Versions:** `event-kit/VERSION` (semver) and each event's `kitVersion`. `check` fails on a different major version. Every kit change goes in `CHANGELOG.md`, with a migration note when the source's shape changes.
- **`EventLockup`** is the Gala's Art Deco lockup made general: words, colours (`lockup.dark` / `lockup.light`, set as inline custom properties) and face from the source. `GalaLockup` is a thin wrapper. Hero words longer than five letters are scaled by `derived.lockupScale` in the kit's templates and preview.
- **`/internal/events/:id`** previews any event from its source. It is routed only under `import.meta.env.DEV`, and its import sits behind the same check, so it never ships. `events/lantern-supper-test/` is a test event and must stay dev-only.
- **Starting an event:** `npm run event -- new <id>` copies `event-kit/template/event.json` and prints the Production House board lines (`npm run event -- board <id>`).

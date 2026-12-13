# Event kit changelog

Every change to the kit goes here, newest first. A change to the shape of
`events/<id>/event.json` gets a **Migration** line saying what to change in an
existing event. The kit's version is in `VERSION`; an event's `kitVersion`
records the version that made it.

## 1.0.0 — 2026-12-13

First version, extracted from the Gala (A World of Connections, Dec 11, 2026)
on Jeff's approval of the plan (https://claude.ai/artifact/3Gm6eaac4QRH4D8kudoPvL).

- `events/gala-2026/event.json`: the Gala's one source (name, date, venue,
  home, tickets, links, palette and roles, fonts, lockup colours, the eight trips'
  public fields, rules, mirrors, deck).
- Site generator: `src/data/events/<id>.generated.ts` and
  `<id>.tokens.generated.css`. The Gala page, the Events entry, `galaTrips.ts`
  and the Gala's palette now read from them.
- `EventLockup` (`src/components/EventLockup.tsx` + `eventLockup.css`): the
  Gala's lockup made general (words, colours and face from the source);
  `GalaLockup` is a thin wrapper.
- `fill.mjs` placeholders; the Gala's print templates and invitation now carry
  no typed dates, venue or price, the invitation's copy of the trips is gone,
  and two of the three print QR codes are generated from the source's links
  (identical to the stored ones they replace).
- `check`: shape, kit version, stale generated files, banned words and fonts,
  credits, private leaks, drift against the trip kit, typed dates. Tests in
  `event-kit/test/`.
- Deck: item slides and a starter project from the source; the offline mirror
  adopted from the Gala's `gala-show/slides-offline/build.py` (branch
  `claude/gala-show-update-1f4b7d`), unchanged in what it writes when given the
  Gala's options; a contact sheet.
- `new`, `board`, the kit's print set (invitation card, social square, email
  image), and a dev-only preview page at `/internal/events/<id>`.
- A test event, `events/lantern-supper-test/`, that proves a new event can start
  from the kit. Dev server only.

Known limits, for the next version:
- The lockup is the Gala's Art Deco design with new words and colours; a
  different design means a different component. Hero words longer than five
  letters are scaled down to fit (`derived.lockupScale`).
- The Gala page itself still types the date in about 15 places
  (`check` lists them). They were left as they are: the Gala is past, and a
  new event's page starts from the generated data instead.
- The passport maker, route map, departures board and directions map are still
  Gala-only (planned as step 10, "Later").

# What changed when AGENTS.md was split (2026-12-13)

Source: `AGENTS.md` on `main` at ae7c059, 86,496 bytes. Approved by Jeff in the Agent Rules Review (Claude Doc, 2026-12-13). Everything not listed here was moved word for word into `AGENTS.md` (non-negotiables, restated) or a file in `docs/rules/`. The full old text is in git: `git show ae7c059:AGENTS.md`.

## Check

Every backticked value, URL, hex colour, ISO date, dollar figure and quoted phrase in the old file (762) was searched for in the new files: 747 found, 15 removed by the cuts below, 0 missing.

Values removed by the cuts: `"See the world. Strengthen home."`, `2026-02-27`, `2026-10-26`, `2026-11-05`, `2026-11-06`, `2026-11-19`, `/impact/*`, `100%`, `GITHUB_DEPLOY_TOKEN`, `make-server-393f2b0a`, `make-server-535d8907`, `rh-ticket-stock`, `scripts/optimize-hero-images.js`, `src/pages/programs/*`, `src/supabase/functions/server/`

## Fixes and cuts

- **Cut** (docs/rules/gala.md; tracker 4: dated history (old name))
  - was: the client renamed it from An Atlas of Wonders on 2026-10-26, and the owner approved the Art Deco identity on 2026-10-28.
  - now: The owner approved the Art Deco identity on 2026-10-28.
- **Fix** (docs/rules/gala.md; tracker 13: no `#routes` section since 2026-12-02 (GalaJumpNav.tsx:12 "the route map now sits inside #trips"))
  - was: lights the section in view ("The trips" from the route map on, `#routes`)
  - now: lights the section in view ("The trips" from the route map at the head of `#trips`)
- **Cut** (docs/rules/gala.md; tracker 4: dated history (previous band))
  - was: (Jeff, 2026-11-30; they replaced the Blue Ridge Bakery Band, booked 2026-11-19)
  - now: (Jeff, 2026-11-30)
- **Cut** (docs/rules/gala.md; tracker 4: dated history (old tagline))
  - was: (it replaced "See the world. Strengthen home.")
- **Cut** (docs/rules/gala.md; tracker 4: dated history; auction wording is banned)
  - was: (LIVE TRAVEL AUCTION until 2026-11-05)
- **Fix** (docs/rules/gala.md; tracker 12: galaParkingDrawing.ts:17 `SHOW_PARKING_DRAWING = true`)
  - was: and stays off until Jeff turns it on (then the Squarespace ticket description gets its paragraph, with his OK)
  - now: and is on (since 2026-12-03; the Squarespace ticket description's paragraph still needs Jeff's OK)
- **Fix** (docs/rules/gala.md; tracker 13: Departure Board removed in the 2026-12-02 streamline)
  - was: `src/pages/GalaPage.tsx` with `GalaDepartureBoard.tsx` (the Gala row
  - now: `src/pages/GalaPage.tsx`; `GalaDepartureBoard.tsx` is no longer on the page since 2026-12-02 (GalaPage.tsx does not import it; its `FlapText` still draws the DEPARTURES chapter mark) (the Gala row
- **Fix** (docs/rules/gala.md; tracker 13: page order since 2026-12-02 (see the entry's first sentence))
  - was: after the routes map (moved there 2026-11-12)
  - now: before `#trips` and its route map
- **Fix** (docs/rules/gala.md; tracker 13: GalaPage.tsx:540 `<GalaPostcardJourney still />`)
  - was: **The return trip** (`GalaPostcardJourney` in `GalaPostcard.tsx`, Jeff's five ideas, 2026-11-12) is told with scroll
  - now: **The return trip** (`GalaPostcardJourney` in `GalaPostcard.tsx`, Jeff's five ideas, 2026-11-12). Since 2026-12-02 the page renders it still (`<GalaPostcardJourney still />` in GalaPage.tsx: the written card alone, no scroll story); the scroll journey below stays in the code, unused, in case it come
- **Cut** (docs/rules/gala.md; tracker 4: dated history (old name))
  - was: (rebranded from An Atlas of Wonders 2026-10-28: Josefin Sans only
  - now: (Josefin Sans only
- **Cut** (docs/rules/homepage.md; tracker 4: dated history (shelved brand))
  - was: (`SIMULATOR_NAME`; briefly branded TrailHead, reverted 2026-11-06; it sits under
  - now: (`SIMULATOR_NAME`; it sits under
- **Cut** (docs/rules/programs-and-brands.md; tracker 4: dated history (shelved brand))
  - was: It was branded TrailHead from 2026-10-15; the owner reverted that on 2026-11-06, so TrailHead should not appear anywhere on the site
  - now: TrailHead (a shelved brand) should not appear anywhere on the site
- **Cut** (docs/rules/site.md; tracker 7: inventory drifted (omitted `porch-unfurl`); the README is the one list)
  - was: - This repo deploys two functions: `make-server-393f2b0a` (health + public intake) and   `rh-ticket-stock` (read-only seat-count proxy for the convening page). A third,   `backporch-publish` (starts a site rebuild for BackPorch editors), is in the repo but not   deployed until its `GITHUB_DEPLOY_TOK…
  - now: - What is deployed, and what is in the repo but not deployed, is listed only in `supabase/functions/README.md`.
- **Cut** (docs/rules/site.md; tracker 7: history of a removed copy; git keeps it)
  - was: - A second copy of the intake handler used to sit at `src/supabase/functions/server/`   (the original Figma Make scaffold layout). It was never a deploy path, nothing imported   it, and its `make-server-535d8907` routes were never deployed — but it was being patched   in parallel, so security fixes …
- **Cut** (AGENTS.md; tracker 14: wrong date; git shows it)
  - was: Last updated: 2026-11-06
- **Cut** (AGENTS.md; tracker 14: February task, nothing current)
  - was: - Launch recon fixes are in progress on a dedicated launch branch.
- **Cut** (AGENTS.md; tracker 6: generic)
  - was: - Confirm architecture alignment before implementing UI or data-model changes.
- **Cut** (AGENTS.md; tracker 6: generic)
  - was: - Keep changes scoped and reversible.
- **Cut** (AGENTS.md; tracker 6: generic)
  - was: - Maintain type safety for `src/pages/programs/*`.
- **Cut** (AGENTS.md; tracker 6: generic)
  - was: - Avoid placeholder/repetitive copy in program content.
- **Cut** (AGENTS.md; tracker 9: replaced by "read the open items")
  - was: - Read `WORKLIST.md` immediately after this file. It is the canonical, living source of truth for priorities, active work, blockers, and completion evidence.
- **Cut** (AGENTS.md; tracker 9: replaced by "update when an item finishes")
  - was: - Update `WORKLIST.md` at the start and end of substantive work; use its priority and bundle structure to keep changes focused.
- **Cut** (AGENTS.md; tracker 9: replaced by the WORKLIST line in AGENTS.md)
  - was: - Use `WORKLIST.md` as the master queue: work `P0` before `P1`, bundle related changes, and record verification/PR information when an item is done.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: ## Known Warnings
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Vite build warns about large JS chunks (>500kB) after minification.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Postbuild image optimizer prints Node warning about module type for `scripts/optimize-hero-images.js`.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: ## Launch Changes (2026-02-27)
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Added centralized 2025 metrics constants in `src/data/impact2025.ts`.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Updated `/impact` and home impact section metrics to use canonical 2025 totals.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Removed/qualified absolute `100%` claims in launch-facing content.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Aligned Helene one-year date references to September 27, 2025.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Added minimal launch pages for sponsors, resilience hub, and news/media.
- **Cut** (AGENTS.md; tracker 5: Known Warnings / Launch Changes (history and build noise))
  - was: - Added Stories top tabs with Programs navigation.

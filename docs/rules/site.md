# Site-wide rules

<!-- Moved word for word from AGENTS.md on 2026-12-13 (Agent Rules Review). Fixes and cuts are listed in docs/rules/CHANGES.md. -->

**Covers:** intake, SEO and structured data, site origin, robots/sitemap, menu, events hub, press, internal tools, redirects, impact metrics, `supabase/functions/`

## Status notes

- Main website is integrated and buildable.
- Programs feature is integrated at `/programs`.
- Programs cards open details from all contexts (pathway preview, all-programs grid, modal list).
- Programs content is actively being refined; ongoing editorial pass is still expected for some entries.
- 2025 impact totals are centralized in `src/data/impact2025.ts` and consumed in impact surfaces.
- Mission and partner network groupings are aligned to the latest partner update source.
- Mailing address boilerplate now uses `SparkPoint P.O. Box 2452, Brevard, NC 28712` across UI + structured data.

## Intake

- Public intake (`/intake`) writes to the `intake_submissions` Postgres table and pushes a best-effort item to the
  `SparkPoint Intake Inbox` Monday board (`18399040367`). The board's long-text **Message** column carries the whole
  submission — free text, blank line, then `- Label: value` extras. **Adding a column in Monday's UI does nothing on
  its own:** `pushToMonday` only sends the column ids it is given, which is how the Message column sat empty from
  2026-07-21 until PR #154. Monday truncates a long-text value over 2,000 characters on write, so the composed value
  is capped with a pointer to the Supabase id. The intake validator's field ceilings mirror the `intake_*_len` check
  constraints on the table — keep them in step, or a submission passes validation and then dies on the INSERT as a
  500 instead of returning a 400. The form also carries an off-screen `website` honeypot; a tripped submission is
  answered with a normal-looking success and stored nowhere.

## SEO, origin and navigation

### Christmas 2026 tracker

Serve `/santa/` as a static directory from `public/santa/`, outside the React router. Use a full page navigation if linking later. Keep it out of the sitemap and prerender queue. The unlisted page uses noindex and is public to anyone with the URL once deployed. Keep analytics, third-party scripts and personal destinations out. Location is optional and processed in the browser.

The source is the standalone XMAS26 `sparkpoint-tracker/`. Verify each snapshot with its `scripts/review-site.py` after the full website build. Check phone audio, permissions, the town search, media rights and hosting privacy before publishing. The proposed closing screen activates January 2, 2027 at midnight Eastern by device clock. Retire the folder and prerender exclusions through a reviewed follow-up change. The screen alone leaves the static media accessible.


- SEO metadata is standardized through `src/components/SEOHead.tsx` across route pages.
- Structured data now includes Organization/NGO, WebSite, WebPage, and BreadcrumbList globally, plus page-level Article/Event schema where applicable.
- Canonical site origin defaults to the apex `https://yoursparkpoint.org` (see `src/lib/siteOrigin.ts` and `vite.config.mts`). `www.` 301-redirects to the apex, and canonical tags, `og:url`, and the sitemap all emit apex URLs — keep them that way, or the canonical will point at a URL that redirects.
- `public/robots.txt` and `public/sitemap.xml` use `__SITE_ORIGIN__` placeholders replaced during postbuild.
- Unified menu drawer includes a `Partners` link under the `About SparkPoint` group, pointing to `/partners`.

## Events, press and internal tools

- Permanent press portal is available at `/press`, with reusable release pages under `/press/:slug`.
- Press releases are single-sourced in `src/data/pressReleases.json`, feed `/news-media` via `showOnMediaPage`, and generate downloadable media kits during builds.
- Outside coverage is single-sourced in `src/data/mentions.ts`: the full list is the Newsroom's "In the news" (`/press#in-the-news`), and the entry with a `home` place (one per place) also shows on the homepage. Quotes are word for word from the linked page, never from SparkPoint's own staff.
- Events hub is available at `/events`, with reusable upcoming/past event listings driven by `src/data/events.ts`. An event can be marked `teaser: true` (a save-the-date without its own photo yet — currently A World of Connections, the SparkPoint Gala, Dec 11, 2026, 6 p.m., Connestee Falls Clubhouse; its panel shows the `GalaLockup` over the world map, via `galaLockup: true`, with `presenter` as the line above the title); it renders as a typographic panel instead of the photo layout (linking to its `detailPath` if it has one) and never appears under Past Gatherings.
- Thrive @ Five: Common Ground Release Party is available at `/events/thrive-at-five`, with the July 31 event details, August coffee fundraiser, August 1 purchase CTA, performance video, and Resilience Hub story. The August profit-share has ended; the page remains as a record, and it no longer holds a homepage promo slot.
- Internal social media reports portal is available at `/internal/reports`, gated by real Supabase Auth (not obscurity) — `/internal/login`, `/internal/reports`, and `/internal/reports/:reportType/:period` are excluded from static prerendering by design, so the login gate is enforced client-side rather than by hiding a public route. Reports live in the `report_snapshots` table (RLS restricted to `authenticated`), refreshed monthly via `scripts/internal-reports/ingest.mjs` (CSV parsing and the Supabase upsert are two separate stages so the CSV-pull step alone can be automated later). The report dashboard itself is a scroll-driven visual narrative (`src/pages/InternalReportDashboardPage.tsx` + `internalReportDashboard.css`); the login/reports-list pages share a calmer system in `internalReports.css`.

## Other routes

- `/events` (SparkPoint events hub, titled “Where We Gather”)
- `/events/thrive-at-five` (2026 Common Ground Resilience Roast release party, August 1 purchase CTA, and Resilience Hub fundraiser)
- `/directory` (Resource Directory — browsable/filterable local resource & partner-org listings; content in `src/data/resources.ts`, prerendered per entry)
- `/directory/:id` (individual resource/org detail page)
- `/news-media`
- `/press`
- `/press/:slug`
- `/resources/know-your-numbers`
- `/internal/status` (unlisted, noindexed status dashboard — days to the convening, live seat count, event-planning board snapshot; not linked from any nav/footer, excluded from the sitemap/prerender by construction — don't add inbound links to it)
- `/internal` (staff portal: where staff sign-in lands, unless someone was headed to a particular tool; one card per internal tool, from `TOOLS` in `src/pages/InternalPortalPage.tsx`, so a new back-end tool is one entry there. BackPorch cards note "editors only" for logins not in `porch_editors`. Every tool's header links back to it. `/internal/demo` shows it without sign-in on the dev server only)
- `/internal/login` (staff sign-in, reached from the footer's "Staff sign-in" link; sign-in for the internal tools; real Supabase Auth — access is granted per-person via the Supabase Dashboard, no self-serve signup)
- `/internal/reports` (internal reports portal home — lists available reports for the signed-in user; redirects to `/internal/login` if unauthenticated)
- `/internal/reports/:reportType/:period` (one report's dashboard, e.g. `/internal/reports/social_media/2026-07`; requires an authenticated session, same as above)
- `/pcr_collab` -> redirect to `/events/thrive-at-five` (branded vanity URL; static prerender stub, same pattern as `/sponsors`)
- `/newsletter` -> external redirect to Squarespace newsletter
- `/donations` -> external redirect to Squarespace donations
- `/intake` (`?intent=contact|volunteer|partner`)
- `/partner` -> redirect to `/intake?intent=partner`
- `/volunteer` -> redirect to `/intake?intent=volunteer`
- `/contact` -> redirect to `/intake?intent=contact`

## Impact metrics source
- Canonical file for 2025 website totals: `src/data/impact2025.ts`.
- Canonical file for 2024 totals: `src/data/impact2024.ts`.
- If launch metrics change, update constants there first, then verify:
  - `src/pages/ImpactPage.tsx`
  - `src/components/ImpactSection.tsx`
- Do not hardcode new rollup totals directly in page components.

## Supabase edge functions — where they actually live
**`supabase/functions/README.md` is the canonical inventory.** Read it before deploying,
adding, or deleting a function. Kept there rather than duplicated here, because a fact
stated in two places drifts — this section already went stale once.

The short version:

- `supabase/functions/<slug>/` is the **only** path the Supabase CLI reads. Anything under
  `src/` or inside a worktree is not a deploy path.
- What is deployed, and what is in the repo but not deployed, is listed only in `supabase/functions/README.md`.
- **Ship functions from that directory through a PR — never by passing source inline to an
  MCP `deploy_edge_function` call.** Four live functions were deployed that way and ended up
  with no source in any repo; recovering them is what PR #132 was for. Inline deploys also
  bypass the build check and the secret scan.
- **Deploy with `scripts/deploy-function.sh`, not a bare `supabase functions deploy`.** The
  bare command works from any full checkout, a linked worktree included, and will happily ship
  branch code to production; the script refuses unless you are in the canonical checkout, at
  the repo root, on `main`, level with `origin/main`, with the source committed. This was
  bypassed during PR #154 — three deploys went out from a worktree on a feature branch — which
  is exactly the failure mode the script exists to prevent, so prefer it even when the change
  itself looks safe.
- The deployed function named `server` is **owned by a different repo**
  (`DataAdmin/Spwebdatahandlingapp`, same project ref). Do not add a
  `supabase/functions/server/` directory here — deploying it would overwrite that project's
  live function.
- Read secrets from `Deno.env.get(...)`. Note that `gitleaks` will **not** catch a homemade
  shared password like `"orgname2026"` — it matches no provider format and no entropy rule.
  That class of secret has to be caught in review.

# SparkPoint Agent Guide

SparkPoint's website: Vite + React, prerendered and deployed to GitHub Pages. This file holds only what a session can't work out from the code. Feature detail lives in `docs/rules/`: **before changing a path in the table below, read its rule file.** Owner decisions there are binding even when they look like description.

## Start here
- Read the open items in `WORKLIST.md` (the queue: `P0` before `P1`, bundle related changes). When you finish an item, mark it Done with its PR and verification; finished rows move to `docs/worklist-archive/` and are not read by default. Do not keep a competing TODO list here.
- Install `npm install` · dev `npm run dev` · build `npm run build`.
- When a route, schema or owner rule changes, update this file or the rule file that covers it, in the same PR.

## Rule files
| Read | Before touching |
|---|---|
| `docs/rules/gala.md` | `/events/sparkpoint-gala` and `/join-me`, `/gala`, `/p/gala`, `src/pages/Gala*`, `src/pages/gala*/`, `GalaLockup`, `src/data/gala*`, `scripts/gala-*/`, `gala-show/` |
| `docs/rules/homepage.md` | `/`, `src/pages/HomePage.tsx`, `src/components/home/`, the homepage programs, impact, partner and CTA sections |
| `docs/rules/backporch.md` | `/backporch`, `/p/:slug`, `/internal/backporch`, `/internal/lab`, `src/components/backporch/`, `src/lib/porch*`, `src/experiments/backporch/`, `scripts/backporch/` |
| `docs/rules/rural-health.md` | `/rural-health-convening`, `src/pages/RuralHealth*` |
| `docs/rules/photo-share.md` | `/rural-health-convening/photos`, `src/components/photoShare/` (shared with the Collaboration Lab pages) |
| `docs/rules/collab-lab.md` | `/collaboration-lab/media` and `/b-roll`, `src/pages/collabLab/` |
| `docs/rules/resilience-hub.md` | `/resilience-hub`, `src/pages/resilienceHub/` |
| `docs/rules/programs-and-brands.md` | `/programs`, `/programs/:slug`, `/partners`, `/community-connectors`, program logos and brand kits, `Sparkmark.tsx` |
| `docs/rules/event-kit.md` | `event-kit/`, `events/`, `src/data/events/`, `EventLockup`, `/internal/events/:id` |
| `docs/rules/site.md` | intake, SEO and structured data, origin and sitemap, menu, events hub, press, internal tools, redirects, impact metrics, `supabase/functions/` |

`docs/rules/CHANGES.md` lists what was fixed or cut when these files were split out of this one (2026-12-13).

## Non-negotiables

### Whole site
- Canonical origin is the apex `https://yoursparkpoint.org`; `www.` 301s to it. Canonical tags, `og:url` and the sitemap emit apex URLs (`src/lib/siteOrigin.ts`, `vite.config.mts`).
- Mailing address: `SparkPoint P.O. Box 2452, Brevard, NC 28712`.
- Rooted in Transylvania County, "working with partners across Western NC"; never "serving all of WNC". County data stays county-labelled.
- Never imply SparkPoint gives crisis or clinical care; name the partner who does.
- Impact totals come only from `src/data/impact2025.ts` and `src/data/impact2024.ts`; never hardcode rollup totals in components.
- Every moving element has a pause control and a still version under reduced motion, from the OS setting or the site's toggle.
- No eyebrow labels on the homepage, `/programs` or the Gala page.
- Any star is `src/components/Sparkmark.tsx`, never a drawn or typed star.
- Never delete from `RETIRED_PROGRAM_SLUGS` or the redirect stubs (`/sponsors`, `/gala`, `/p/gala`, `/pcr_collab`, `/rh_tickets`); add to them when a program or page retires.

### Brands (kits in `/Users/jeffbannister/Code/sparkpoint/Branding/<Program>/`; read the kit's README)
- TrailHead appears nowhere; the simulator is the **Rural Health Field Simulator** (slug `rural-health-field-simulator`, no logo of its own: its name as text on forest green `#2F4A3C`).
- Logos are copied from each kit, never redrawn or retyped; wordmarks set the first word in the heaviest weight, the second at 400.
- StoryLab: write it "StoryLab"; its amber `#EB941A` is never text.
- Community Connectors: link to `/community-connectors`, not `/programs/community-connectors`; the "infinity" logos are retired.
- WRC: its new funding is never public.
- Media Navigators: two words in running text. PowHer: magenta `#FE2BBA` is not for small text on white.
- No Fraunces on any Gala surface (Josefin Sans only, except its machine type).

### Gala, while the page stays up
- No auction, bid or "winning" language; never name the package provider's staff; never say trips can be bought after the Gala.
- Never publish SparkPoint's margin or the trip kit's `listPrice` (everything in `src/` ships in public JavaScript).
- Keep `/events/sparkpoint-gala`, the ticket URL, `#trailer` and the `#trip-*` ids: they're on printed QR codes and in the newsletter.
- Credit CC BY photos exactly as `stills.json` gives them; never credit Envato Elements or CC0 work.
- The parking-drawing entry list (buyers' personal data) never enters the repo.
- After a Gala media sync (`npm run gala:trip-media` or `gala:trailer`), run `npm run gala:media-upload` before merging.

- An event's facts live only in `events/<id>/event.json`; regenerate with `npm run event -- build <id>` and never edit a generated file (`npm run event -- check --all` runs in `prebuild`). Private numbers go only in the git-ignored `events/<id>/private.json`.

### Privacy and partners
- No tracking parameters anywhere; YouTube and Vimeo load nothing until play; the passport maker never uploads, saves or tracks a photo.
- No Zoom link anywhere on the site; don't name a host for the post-convening session.
- Photo-share pages: no bulk download, per-platform buttons or page-link sharing without the owner; credit Seyl Park, Afton Lorenz and Hannah Erickson, in that order.
- The Collaboration Lab pages lead with Pisgah Health Foundation as host.
- Nothing links to `/internal/status`.
- Keep internal notes (provider staff and contacts, internal prices, unconfirmed figures) off public pages.

### Process
- Branch before work; never modify `main` directly. Publish through a pull request, and merge only when the production build and deploy checks pass; don't bypass branch protection.
- Treat any GitHub secret-scanning or push-protection finding as stop-and-remediate: don't suppress it without confirming the value isn't a credential, and rotate exposed credentials first. `gitleaks` won't catch a homemade shared password; that has to be caught in review.
- The intake validator's field limits match the `intake_*_len` check constraints on `intake_submissions`; change both together.
- Edge functions ship only from `supabase/functions/<slug>/`, through a PR, deployed with `scripts/deploy-function.sh`; never pass source inline to an MCP `deploy_edge_function` call. Never add `supabase/functions/server/` (that function belongs to another repo). `supabase/functions/README.md` is the inventory.

## Routes
Each route's detail is in the rule file named after it.
- `/santa/` is a temporary standalone page in `public/santa/`. See `docs/rules/site.md` for review and retirement.
- `/` (homepage) · `/about` · `/mission` · `/impact` · `/get-involved` · `/news-media` · `/press`, `/press/:slug` · `/resources/know-your-numbers` (site)
- `/events` (events hub) · `/events/sparkpoint-gala`, `/events/sparkpoint-gala/join-me` (gala) · `/events/thrive-at-five` (site)
- `/backporch`, `/backporch/:slug`, `/p/:slug`, `/back-porch` → `/backporch` (backporch)
- `/programs`, `/programs/:slug`, `/partners`, `/sponsors` → `/partners` (programs-and-brands)
- `/resilience-hub` (resilience-hub) · `/directory`, `/directory/:id` (site)
- `/rural-health-convening` (rural-health) · `/rural-health-convening/photos` (photo-share, unlisted) · `/collaboration-lab/media`, `/collaboration-lab/media/b-roll` (collab-lab)
- `/internal`, `/internal/login`, `/internal/reports`, `/internal/reports/:reportType/:period`, `/internal/status` (site); `/internal/backporch`, `/internal/lab` (backporch); `/internal/events/:id`, dev server only (event-kit)
- Redirects: `/gala`, `/p/gala` → `/events/sparkpoint-gala`; `/rh_tickets`, `/tickets/wncrrhc` → `/rural-health-convening`; `/pcr_collab` → `/events/thrive-at-five`; `/partner`, `/volunteer`, `/contact` → `/intake?intent=…`; `/newsletter`, `/donations` → Squarespace
- `/intake` (`?intent=contact|volunteer|partner`) (site)

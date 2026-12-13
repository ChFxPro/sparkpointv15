# Programs, partners and program brands

<!-- Moved word for word from AGENTS.md on 2026-12-13 (Agent Rules Review). Fixes and cuts are listed in docs/rules/CHANGES.md. -->

**Covers:** `/programs`, `/programs/:slug`, `/partners`, `/community-connectors`, `src/pages/programs/`, `src/pages/SponsorsPage.tsx`, `src/components/partners/`, `src/assets/<program>/`, `src/components/Sparkmark.tsx`, `src/data/partners.ts`

## Program brands

- The simulator is the **Rural Health Field Simulator**. TrailHead (a shelved brand) should not appear anywhere on the site (its lockups were removed from `src/assets/`; the kit stays at `/Users/jeffbannister/Code/sparkpoint/Branding/TrailHead/` unused). Its program slug is `rural-health-field-simulator`; `/programs/trailhead` redirects there through `RETIRED_PROGRAM_SLUGS`. It has no logo of its own: its cards show the name as text on its forest green `#2F4A3C`.
- StoryLab (SparkPoint's community media studio and listening process at the Resilience Hub) also has its own brand (draft, 2026-10-18): the logo kit is at `/Users/jeffbannister/Code/sparkpoint/Branding/StoryLab/` (outlined SVGs, PNGs, favicons, motion, README; brand sheet https://claude.ai/artifact/6EtVPGceEkirHZfVKUGobp; decision in the Brain at `07-Decisions/2026-10-18-storylab-identity.md`). Site copies live in `src/assets/storylab/`: the reversed logo heads the StoryLab section of `/resilience-hub` (inside its h2, copy framing StoryLab as the listening practice plus the planned studio, linked to `/programs/storylab`), the ink logo marks StoryLab on `/programs`, and the reversed logo heads the StoryLab card on the homepage. Write it "StoryLab"; amber `#EB941A` is for the lens ring and voice only, never text. Program wordmarks share one rule: first word in the font's heaviest weight, second word at 400.
- Community Connectors has its own brand too (the "C" brandmark of two arcs around a compass star with a gold connection dot, and COMMUNITY in Heavitas over CONNECTORS in Metropolis Regular). The logo kit is at `/Users/jeffbannister/Code/sparkpoint/Branding/CommunityConnectors/` (built 2026-10-20 as exact vector conversions of the program's Illustrator masters: outlined SVGs in full, reversed and one-colour versions, icons, favicons, collateral, photos, README; brand sheet https://claude.ai/artifact/NohDRGGLVQpHcoPiXpmKhR). Site copies live in `src/assets/commconn/kit/`, and `src/components/communityConnectorsBrand.ts` holds the logos and the kit's palette (evergreen `#224A39`, teal `#538681`, olive `#838444`, gold `#E09C2C`, cream `#F3ECDF`), which `communityConnectors.css` mirrors. It's used on `/community-connectors`, the homepage programs card (a light cream card with the dark lockup and an evergreen button, which also keeps it apart from the simulator's green card), the `/programs` tile, and the `/partners` collaboration card. The earlier "infinity" logos are retired. Link to `/community-connectors`, not `/programs/community-connectors`.
- Brand stars: use `src/components/Sparkmark.tsx` (the official sparkmark, full colour or a one-colour `ink` mask) wherever a star or ✦ would appear, rather than a drawn or typed star.

## Programs page
### Code Location
- `src/pages/programs/ProgramsPage.tsx` (route, `?program=` deep link, modal state)
- `src/pages/programs/lineup/ProgramsLineup.tsx` + `programsLineup.css` (the page itself, rebuilt 2026-10-16)
- `src/pages/programs/PathwayModal.tsx` (Quick look)
- `src/pages/programs/ProgramDetailRoute.tsx` + `program-shell/` (`/programs/:slug` detail pages)
- `src/pages/programs/programsData.ts`
- Unused since the rebuild, kept for reference: `ProgramsHero.tsx`, `gallery/`, `EcosystemSection.tsx`, `AllProgramsSection.tsx`, `ProgramPagesSection.tsx`, `EngineSection.tsx`.

### Data Source
- Canonical program content lives in `src/pages/programs/programsData.ts`, following the lineup settled 2026-10-15 (Brain: `02-Areas/SparkPoint/SparkPoint Program Lineup.md`): 13 programs in **four pathways**, Listen (#9E509F) · Learn (#FDB515) · Lead (#E03694) · Connect (#F15F48).
  - Listen: StoryLab (`storylab`): SparkPoint's listening practice, community story collection one question at a time, and the studio planned for the Resilience Hub. It absorbed Community Story Collection on 2026-10-20 (Jeff); `/programs/story-collection` redirects to `/programs/storylab`. Individual collections keep their own names and are labelled "a StoryLab collection" on the Story Hub; Mission and Impact keep "story collection" as the name of the method.
  - Learn: Connected Leadership, Leadership Wellbeing, SparkPurpose Workshops, Media Navigators.
  - Lead: Voices of the Students, Rural Health Field Simulator.
  - Connect: Wellness Rooted in Connection (WRC) Collaborative, Community Connectors, PowHer, Nonprofit Partner Network, Resource Lobby, Family and Parent Program (on hold until the Hub build-out).
- Program schema: `id` (also the URL slug), `title`, `pathway`, `shortDescription`, `longDescription`, `whyItExists`, `tags`, `whoItsFor`, `whatYoullExperience`, `outcomes`, `idealPartners`, `format`, `offeringType`, `detailPageHref`, `contactCTA`, `brand`.
- `RETIRED_PROGRAM_SLUGS` maps old program URLs to the program that absorbed them (or `null` for `/programs`). `ProgramDetailRoute` redirects them in the app, and `scripts/prerender.mjs` writes a static redirect stub for each. Add to it, never delete from it, when a program is retired.

### UX Behavior
- Order: plum hero ("{count} programs, four ways in") with four pathway tiles that jump to their sections; "What we're leading with" (the WRC collaborative and the Rural Health Field Simulator as full-photo cards in the homepage programs-card style, WRC with its own lockup, the simulator with its name as text); one section per pathway (sticky heading on lg+, program tiles with Quick look and Program page); plum CTA. (The "Still being built" initiatives band was removed when StoryLab became the Listen program.)
- No eyebrow labels on this page, matching the homepage. The Quick look modal still has its older design.
- Lead with the WRC collaborative under Connect (owner's call, 2026-10-15). Keep WRC's new funding out of public copy.
- **Program brands.** Five programs have their own identity, each from a kit in `/Users/jeffbannister/Code/sparkpoint/Branding/<Program>/` (read its README; copy SVGs into `src/assets/<program>/`, never redraw or retype):
  - Community Connectors (`src/assets/commconn/kit/`, via `communityConnectorsBrand.ts`; its lockup can't be read under about 240 px wide)
  - WRC (`src/assets/wrc/`: slate `#075079`, coral `#F26B6C`; the horizontal logo's tagline needs about 300 px, so the brandmark stands in below that)
  - Media Navigators (`src/assets/medianavigators/`: navy `#16324F`; the `-small` lockup under 400 px wide; written as two words in running text)
  - PowHer (`src/assets/powher/`: magenta `#FE2BBA` is the logo's, not for small text on white; links use the ring plum `#BA2E93`)
  - StoryLab (`src/assets/storylab/`: ink leads on light grounds, reversed on dark)
- Each program's logos are fields in `programsData.ts`: `logo` (light grounds), `logoReversed` (dark), `logoSmall` (narrow screens) and `logoWidth` (tile width in px). `src/pages/programs/ProgramLogo.tsx` draws them, swapping in `logoSmall` at 400 px and below. Logos show on the `/programs` tiles, the featured cards (reversed), the program detail heroes (in the `h1`), and the `/partners` collaboration cards. Logos sit inside their heading element, with alt text set to the program name.
- Text colours on white use the pathway's deep shade (`DEEP` in `programsData.ts`), never the bright pathway colour; Learn's gold fails contrast.
- `/programs/<slug>` for a program whose own page lives elsewhere (Community Connectors, Resource Lobby → `/directory`) redirects there, in the app and as a prerender stub.


## Partners page
- `/partners` (`src/pages/SponsorsPage.tsx`): hero, the `CommunityNetworkDiagram`, "How partnership works", then **Partners in our programs** (`src/components/partners/ProgramPartners.tsx`: WRC, Community Connectors with the American Red Cross and FWRD, PowHer with Pisgah Health Foundation, the Chamber and KL Creative, and the Rural Health Field Simulator, built with NCRHA and FHLI, with a statewide briefing from NC DHHS ORH, which was not a co-host), then **every partner by sector** (`src/components/partners/PartnerDirectory.tsx`: logos where `src/assets/partner-logos/` has one, names otherwise; the count matches the homepage), stewardship, CTA.
- Logos are drawn by `src/components/partners/PartnerLogoArt.tsx` (optical sizing, `-ink` files masked in near-black). Partner names in `ProgramPartners` must match `src/data/partners.ts` exactly for logos to resolve.
- `/partners` (Partner Ecosystem — partner & sponsor directory, canonical; hosts the `CommunityNetworkDiagram` and shares `src/data/partners.ts` and `src/components/partnerLogos.ts` with the homepage partner wall)
- `/sponsors` -> redirect to `/partners` (old URL kept working via a static prerender stub; don't restore or validate this as a live route)

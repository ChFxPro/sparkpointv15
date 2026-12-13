# A World of Connections print and social files (the SparkPoint Gala)

The print invitation, social graphics (Tickets on sale now and Save the date), Squarespace ticket images, logo PNGs and
link-preview image for A World of Connections, the SparkPoint Gala (Friday,
December 11, 2026, 6 p.m.). They match `/events/sparkpoint-gala`. The email
invitation has its own generator in `scripts/gala-invitation/`.

```bash
npm run print:gala                   # everything
npm run print:gala -- invite social  # just some groups
```

Files land in `output/gala-print/` (git-ignored). The shared copies live in the
"SP Gala 26" Google Drive folder, which also has a "00 Start here" asset guide.
Replace the Drive files after re-rendering.

| Group | Template | Output |
| --- | --- | --- |
| `logo` | `lockup.html` | `logo/world-of-connections-lockup-for-{dark,light}-backgrounds.png`, transparent, 1608×1082 (the kit's size) |
| `invite` | `invite.html` | `print/sparkpoint-gala-invitation-2up-11x8.5.pdf` (two per letter sheet) and `…-5.5x8.5.pdf` (one) |
| `social` | `social-on-sale.html` | `social/sparkpoint-gala-tickets-on-sale-…` and `social/sparkpoint-gala-save-the-date-…` PNGs, each at 1080x1350, 1080x1080, story 1080x1920 and Facebook event 1920x1005. One template; body class `std` switches it to the Save the date wording |
| `tickets` | `ticket-{square,wide,banner,story}.html` | `tickets/` PNGs at 2160², 3840×2160, 3600×1200 and 2160×3840 for the Squarespace ticket page |
| `share` | `share.html` | `share/gala-share-world-of-connections.jpg`, 1200×630; copy it to `public/assets/events/gala/` to update the site |
| `trips` | `trips-overview.html`, `trips-card.html`, `trips-sheet.html` | The board's trip promo, with prices. `trips/digital/`: an all-eight overview plus one card per trip, JPEG 2160×2700 (1080×1350 at 2x), to text or email. `trips/print/`: a two-sided letter leave-behind as `…-letter-bleed.pdf` (8.75×11.25 in, 0.125 in bleed, for a print shop) and `…-letter.pdf` (8.5×11 in), both with the night front, plus `…-letter-light.pdf` (8.5×11 in, cream paper on both sides: the easy one for a home or office printer), and PNG previews of each side. See "Trip promo" below |

| `campaign` | `campaign.html` | The Thanksgiving-week invite, "Before 2026 ends, let's connect." (2026-11-20): the evening leads, the trips are its optional fundraiser, in three photo versions from the 2025 Gala, close shots rather than the room (that venue is no longer ours): `santa` (Santa greeting guests, the lead), `friends` (guests over drinks) `laughing` (two friends by the hors d'oeuvres) and `lights` (a guest in a necklace of Christmas lights), from the NAS (`Xmas Gala 25/Photos` IMG_2022, IMG_1962, IMG_2004; `Edits/SP_Gala-10.jpg`) into `assets/gala-2025-*.webp`. `campaign/gala-lets-connect-<photo>-…` JPEGs at 1080×1350, 1080×1080 and story 1080×1920 for each, a Connestee Falls version ("Right here at the Clubhouse"), and a printed 5.5×8.5 in card with a QR code to `yoursparkpoint.org/gala` (`qr-short.svg`, made from the event source's short link on every render). Shared in Drive under "SP Gala 26 › 10 Thanksgiving invite kit" |
| `guide` | `guide.html` | `00 Start here - A World of Connections asset guide.pdf`, the guide that sits at the top of the Drive folder. It uses the other groups' output (and `npm run invite:gala`'s) as thumbnails, so run it last |

The `share` group uses the dark logo PNG, so it renders `logo` too.

## How the templates work

They're plain HTML pages screenshotted (or printed to PDF) by Puppeteer. In
place of fixed paths they use placeholders, which `render.mjs` fills in, so
they render from any checkout:

- `{{JOSEFIN}}`: the site's `@fontsource-variable/josefin-sans` font files (the Gala's only typeface)
- `{{INCLUDE:shared/lockup.css}}` and `{{INCLUDE:shared/lockup.js}}`: inline the shared lockup, below
- `{{PUBLIC}}`: this repo's `public/` (hero photo, sparkmark)
- `{{ASSETS}}`: `scripts/gala-print/assets/` (the QR code, the link-preview background)
- `{{OUTPUT}}`: `output/gala-print/`

The lockup is the title everywhere the name appears as a heading: globe,
sunburst and three flight routes meeting at a home node behind; a small italic
"A"; WORLD with its Deco gap and edge lines; — OF CONNECTIONS —; a double-hairline
rule with the sparkmark; THE SPARKPOINT GALA over TRAVEL EXPERIENCE. It lives
once, in `templates/shared/lockup.css` and `templates/shared/lockup.js`, ported
exactly from the brand kit's master
(`/Users/jeffbannister/Code/sparkpoint/Branding/Gala/WorldOfConnections/lockup.html`).
A template drops in `<div class="lk-slot"></div>` (add `light` for cream paper)
and sets the lockup's `font-size`, which is the cap size of WORLD; everything else
scales from it. WORLD runs about 5.3 em wide with its tracking, so keep it under
about 150 px on a 1080 px canvas. Change the kit first, then copy the values
here; the website draws the same lockup in `src/components/GalaLockup.tsx`.
`lockup.html` is the master for the logo PNGs, and the email generator keeps
copies of them in `scripts/gala-invitation/assets/`.

`shared/lockup.css` also has the kit's Deco details: `.deco-frame` (a double
hairline inset 22 px, with a 6 px outline offset, brass at 50% and 28%) and the
square pink button with a brass border. Everything is set in Josefin Sans; only
the split-flap board letters use a monospace face, so each letter fills a tile.

## Common updates

- **The eight trips** (board decision 2026-11-09) are on the invitation's
  departures board: `BOARD_ROWS` in the script at the bottom of
  `templates/invite.html`, two columns of four (No. · Destination · Nights),
  in the trip kit's `trips.json` order
  (`Branding/Gala/WorldOfConnections/trips/`). Destinations are 16 characters
  max, capitals. When a trip changes, update `trips.json` first, then this
  board, the email's `invitation.config.json` and the website's trips, and run
  `npm run print:gala -- invite`. Trips are numbered as **connections**.
- **No auction, no prices.** Every trip is available to every guest at a set
  price; never write auction or bid language, never name the package provider
  (AmFund), and never mention buying a trip after the Gala. Trip prices stay
  off every print piece until Jeff sets public ones; never use `trips.json`'s
  internal `listPrice`.
- **Date, venue or price change:** the text is written into each template. Search
  the templates for the old value. The site reads these from `src/data/events.ts`.
- **The ticket link changes:** don't, if you can help it. It's printed in the
  invitation's QR code and as text. If you must, regenerate
  `assets/ticket-qr.svg` (QR, error correction level Q, for example with
  `npx bwip-js`), update the printed URL in `invite.html` and `TICKET_URL` in
  `render.mjs`, then re-render. The render checks that the QR code decodes to
  `TICKET_URL` and stops if it doesn't.

## Trip promo (the `trips` group)

For board members to share with their contacts: text or email the digital
cards, hand over or leave behind the printed sheet. Trip facts (title, nights,
travelers, what's included, the public price, the hero photo and its credit) come
from `src/data/galaTrips.ts`, so a price changes in one place for the site and the
promo. The promo shows prices whatever the site's `GALA_SHOW_TRIP_PRICES` switch
says, and stops if a trip has no price. The short line under each name and the
three highlights are in `trips-promo.json`. Prices are always for the whole package
and read "$6,900 · for two · airfare not included", matching the site's trip cards.
Never use the kit's internal `listPrice` or SparkPoint's share. The QR code
(`qr-items.svg`, made from the event source's trips link with the `qrcode` package on every render) and the printed link go to
`yoursparkpoint.org/events/sparkpoint-gala#trips`. Alaska's shore-excursion
credit is left off until the provider confirms it. Never write "land only" (travel-trade jargon; Jeff, 2026-11-16). A trip can set `priceNote` in `trips-promo.json` to replace "airfare not included" in its price line. Every photo carries its
`stills.json` credit. The render warns if a card's text or a sheet side runs past
its safe area. Each print PDF opens with a cover sheet (two pages: a branded cover, and on its back a guide for board members: what's inside, how to use it, the short version, prices at a glance, which print file to use). Printed double-sided it is its own leaf, so the leave-behind after it stays a separate sheet to hand over. The cover shows all eight photos, so it carries their credits too. The back of the sheet carries a "Good to know" list of the confirmed answers, in the same words as the Gala page FAQ (`src/pages/GalaFaq.tsx`), and the tax line "Part of every trip's price is a tax-deductible gift to SparkPoint." Wherever airfare is explained, local taxes are too: "Prices don't include airfare or local taxes and fees, such as hotel, tourist or port taxes. Taxes vary by destination and are quoted and paid later, when you set your travel dates with the travel specialist, not at the Gala." (short form: "Airfare and local taxes aren't included; taxes are paid when you set your travel dates."); price lines stay "airfare not included", with no asterisk, and nothing says how much those taxes are. Payment is "in full, at the Gala or by the following week at the latest, by credit card or check", and a card payment can be split across cards (both confirmed 2026-11-16). Say "when you set your travel dates", never "when you book", for taxes, added travelers and insurance: "book" can sound like buying the trip (Jeff, 2026-11-16). Don't say who sends the tax acknowledgment, and never say a trip can be chosen after the Gala.

## Print notes

The invitation runs edge to edge, with text and the QR code kept at least 0.3 in
inside the trim. The render warns if the footer creeps closer. Print at
**Actual size**. A print shop gives clean full bleed; a home printer leaves a
thin white border. Scan a printed copy before printing a batch.

## Names and wording

The name is **A World of Connections** (plural; it replaced An Atlas of Wonders
on 2026-10-28). In sentences: "Join us for A World of Connections, the
SparkPoint Gala." The full form, for titles and the Squarespace product, is *A
World of Connections: SparkPoint Gala & Travel Experience*. The tagline is "Every
journey connects back home.", set with *connects back home.* in Josefin 600
brass. Retired with Atlas: Fraunces, the atlas plates, and the "Atlas Gala"
nickname. Keep internal notes off every piece: board-member bidding, the AmFund
contact, and any unconfirmed giveback percentage.

## Facts come from the event source

Since the event kit (2026-12-13), the templates carry no typed date, time,
venue, ticket price or link: they write `{{EV:dateLong}}`, `{{EV:venue.name}}`,
`{{EV:ticketPriceLabel}}` and so on, filled from the Gala's source,
`events/gala-2026/event.json` (see `event-kit/README.md`). Change a fact there,
run `npm run event -- build gala-2026`, then re-render. The short-link and trips
QR codes are made from the source's links on every render (`{{BUILD}}/qr-short.svg`,
`{{BUILD}}/qr-items.svg`), identical to the files they replaced; the ticket QR is
still `assets/ticket-qr.svg` (made with bwip-js), and the invite render checks
that it decodes to the source's ticket link. The promo's link and printed link
text come from the source too.

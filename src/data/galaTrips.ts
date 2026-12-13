import { GALA_2026 } from './events/gala-2026.generated';

// The Gala's eight trip packages (board vote 2026-11-09), ported from the trip
// kit: /Users/jeffbannister/Code/sparkpoint/Branding/Gala/WorldOfConnections/
// trips/trips.json (data) and its README (rules). Update the kit first, then
// events/gala-2026/event.json (`npm run event -- check gala-2026` lists any
// difference between the two).
//
// Rules from the kit that this file and its readers follow:
// - No auction: every trip is available to every guest at a set price, and
//   more than one guest can choose the same trip.
// - `price` is the public price for the whole package, set by Jeff on
//   2026-11-16 and shown on each card as "$6,900 · For two · airfare not included". The
//   kit's `listPrice` (the provider's internal price) and SparkPoint's margin
//   are deliberately NOT copied here: anything in src/ ships in the public
//   JavaScript bundle. GALA_SHOW_TRIP_PRICES hides every price at once.
// - The package provider, AmFund, is credited only in the Gala page's travel
//   partner block (owner's call, 2026-11-12); never name its staff. Never say
//   the trips can be bought after the Gala (Jeff, 2026-11-16: not until after
//   Dec 11, so guests choose on the night). Payment, children, tours,
//   insurance and transfers are confirmed (the provider's reply, 2026-11-12)
//   and answered in the page's FAQ (GalaFaq.tsx); don't say who sends the tax
//   acknowledgment until Jeff confirms it.
// - Alaska: don't name the cruise line until it's confirmed.

/** One switch for every trip price on the site (on since 2026-11-16): `items.showPrices` in the source. */
export const GALA_SHOW_TRIP_PRICES: boolean = GALA_2026.items.showPrices;

export interface GalaTripStop {
  name: string;
  /** Decimal degrees, from the kit's research (trips.json `stops`). */
  lat?: number;
  lon?: number;
  /** Nights spent here; 0 for a day visit or port call. */
  nights?: number;
  /** Map only: left off the card's stop line (an arrival airport, a return leg). */
  routeOnly?: boolean;
}

export interface GalaTrip {
  /** Also the page anchor: `#trip-${id}`. */
  id: string;
  order: number;
  /** Presented on stage at the Gala. Shown first, with the same visual weight as the rest. */
  featured: boolean;
  /** "01"–"08": the trip's connection number on the board, map and cards. */
  connection: string;
  name: string;
  title: string;
  country: string;
  nights: number;
  travelers: number;
  summary: string;
  included: string[];
  stops: GalaTripStop[];
  /** Departures-board destination, 16 characters max. */
  board: string;
  /** Airport code shown on the luggage tags. */
  code: string;
  /** Public price in USD; null until set. Rendered only when GALA_SHOW_TRIP_PRICES is true. */
  price: number | null;
  /**
   * The hero still from the trip's promo pack (trips/<id>/pack/stills/, `01`),
   * copied to public/assets/events/gala/trips/. `credit` is stills.json's credit
   * line, used exactly: the photos are CC BY / CC BY-SA and need visible credit.
   */
  image?: {
    file: string;
    alt: string;
    /** Caption place name; null where it could mislead (South Africa's camp isn't named). */
    place: string | null;
    credit: string;
    sourceUrl: string;
    licenseUrl: string;
    width: number;
    height: number;
  };
}

// The trips themselves live in the Gala's event source, events/gala-2026/event.json
// (`items.list`), and reach the site through the event kit's generated module.
// Change them there, then run `npm run event -- build gala-2026`.
export const GALA_TRIPS: GalaTrip[] = GALA_2026.items.list;

/** Featured five first, then the other three, each group in the kit's order. */
export const GALA_TRIPS_IN_ORDER = [...GALA_TRIPS].sort(
  (a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order
);

export const GALA_TRIP_COUNT = GALA_TRIPS.length;

/** The count spelled out, for running copy ("eight trips"): `items.countWord` in the source. */
export const GALA_TRIP_COUNT_WORD: string = GALA_2026.items.countWord;

/** "Greece, Iceland, …, and Alaska" for running copy and metadata. */
export const GALA_TRIP_NAMES = (() => {
  const names = GALA_TRIPS_IN_ORDER.map((trip) => trip.name);
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
})();

export const tripAnchor = (trip: Pick<GalaTrip, 'id'>) => `trip-${trip.id}`;

export const travelersLabel = (travelers: number) =>
  travelers === 2 ? 'For two' : travelers === 4 ? 'For four' : `For ${travelers}`;

/** The public price, or null when prices are switched off or not set. */
export const tripPrice = (trip: GalaTrip) =>
  GALA_SHOW_TRIP_PRICES && trip.price != null ? `$${trip.price.toLocaleString('en-US')}` : null;

/** Responsive sources for a trip's hero still. */
export const tripImageSrc = (file: string, width: 800 | 1600) =>
  `${import.meta.env.BASE_URL}assets/events/gala/trips/${file}-${width}.webp`;

/** The stops named on a trip's card: no arrival airports or return legs. */
export const cardStops = (trip: GalaTrip) => trip.stops.filter((stop) => !stop.routeOnly);

/** True once every trip has at least one stop with coordinates (the route map then draws real routes). */
export const GALA_TRIPS_HAVE_COORDS = GALA_TRIPS.every((trip) =>
  trip.stops.some((stop) => stop.lat != null && stop.lon != null)
);

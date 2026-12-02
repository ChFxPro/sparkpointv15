// The Gala parking drawing (Jeff, 2026-11-30; updated 2026-12-02 from the team's
// Dec 1–2 emails: every guest attending on a paid ticket is entered, the winner
// must be there, Santa draws, the events are named, the lot is 90 S. Caldwell).
// Originally: every paid Gala ticket is one entry
// to win a reserved, signed parking space in the downtown lot where SparkPoint runs
// festival parking (property partner: Hendersonville Pediatrics, who agreed), at
// every event SparkPoint parks there in calendar 2027. Run as a nonprofit raffle under N.C. Gen. Stat. § 14-309.15 (a
// prize drawn among people "purchasing chances"); SparkPoint is under the five-a-
// year limit for 2026. It is NOT connected to the trips: no auction, bid or "sold"
// wording anywhere, and the rules say the trips aren't part of it.
//
// One switch shows it everywhere (the hero line, the #parking-drawing section and
// the FAQ answer). Keep it false until Jeff approves the rules and the copy.
// The entry list is personal data: it lives only in the private output/ folder,
// never in this repo.

export const SHOW_PARKING_DRAWING = false;

/** Where the lot is, as the rules and the copy name it. The team's Dec 1, 2026
 *  emails: the lot is Hendersonville Pediatrics' at 90 South Caldwell Street
 *  (SparkPoint is next door at 94; keep the "South"), credited to them. */
export const PARKING_LOT = {
  /** Short form for sentences: "in the ___ lot". */
  short: '90 South Caldwell Street',
  /** Full form for the rules: an address or plain description. */
  full: '90 South Caldwell Street, Brevard, NC (courtesy of Hendersonville Pediatrics)',
  /** Who lends the lot, credited wherever the prize is described. */
  owner: 'Hendersonville Pediatrics',
};

/** The 2027 events, named (Charlotte and Jenny, Dec 1–2: "valid at events where
 *  SparkPoint…" was too vague). SparkPoint has to run parking at each. */
export const PARKING_EVENTS = [
  'White Squirrel Festival',
  'July 4th',
  'Plein Air',
  'HalloweenFest',
  'downtown Trick-or-Treating',
  'the Christmas Parade',
];

/** "A, B, … and Z" */
export const PARKING_EVENTS_LIST = `${PARKING_EVENTS.slice(0, -1).join(', ')} and ${PARKING_EVENTS[PARKING_EVENTS.length - 1]}`;

/** Approximate retail value, stated in the rules. */
export const PARKING_PRIZE_VALUE = 'about $100';

/** The last moment a ticket counts, stated in the rules. */
export const PARKING_CUTOFF = '5 p.m. on December 11, 2026';

export const PARKING_RULES_ANCHOR = 'parking-drawing';

/** The official rules, one paragraph each, in order. Plain text, no HTML. */
export const PARKING_RULES: { title: string; text: string }[] = [
  {
    title: 'Who runs it',
    text: 'SparkPoint, a North Carolina nonprofit (P.O. Box 2452, Brevard, NC 28712), runs this drawing as a raffle under N.C. Gen. Stat. § 14-309.15. Proceeds support SparkPoint’s charitable work.',
  },
  {
    title: 'How to enter',
    text: `Come to A World of Connections, the SparkPoint Gala (Friday, December 11, 2026, Connestee Falls Clubhouse), on a paid ticket from SparkPoint’s online store. Every guest attending on a paid ticket is entered automatically, once, when they check in at the door. There’s no separate charge and nothing else to do. Paid tickets sold through ${PARKING_CUTOFF} count.`,
  },
  {
    title: 'Whose entry it is',
    text: 'Each entry is in the name of the guest who checks in. If SparkPoint doesn’t have a guest’s name before the Gala, it’s taken at the door.',
  },
  {
    title: 'Who can’t enter',
    text: 'Guests on complimentary or refunded tickets, guests who don’t attend, and SparkPoint staff, board members and their households. Entrants must be 18 or older.',
  },
  {
    title: 'The drawing',
    text: 'Held on stage at the Gala on December 11, 2026, during the evening program. SparkPoint prints a numbered list of every guest checked in. Santa draws one number at random, with two witnesses, and it’s matched to the list.',
  },
  {
    title: 'You must be there to win',
    text: 'The winner must be at the Gala when their number is drawn. If the guest drawn has already left, Santa draws again until a guest who is there is chosen.',
  },
  {
    title: 'The prize',
    text: `One reserved parking space, signed in the winner’s name, in the event parking lot at ${PARKING_LOT.full}, at every major downtown Brevard event where SparkPoint runs parking there from January 1 through December 31, 2027: the ${PARKING_EVENTS_LIST}. The winner also gets a mirror hang tag, or a car sticker if they’d rather, so the parking crew can wave them in. One vehicle at a time. Approximate value: ${PARKING_PRIZE_VALUE}. The events and their dates are set by their organizers and SparkPoint; if one doesn’t happen, or SparkPoint doesn’t run its parking, that event isn’t part of the prize. The prize may be given to someone else by letting SparkPoint know. It has no cash value and can’t be exchanged for cash.`,
  },
  {
    title: 'Odds',
    text: 'They depend on how many guests attend on paid tickets (no more than 150).',
  },
  {
    title: 'Separate from the trips',
    text: 'The drawing is not connected to the Gala’s travel experience. The trips are offered at set prices and are not part of this drawing.',
  },
  {
    title: 'Fine print',
    text: 'The winner is responsible for any taxes. SparkPoint may change or cancel the drawing if something outside its control prevents it from running fairly. Questions: info@yoursparkpoint.org.',
  },
];

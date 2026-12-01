// The Gala parking drawing (Jeff, 2026-11-30): every paid Gala ticket is one entry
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

/** Where the lot is, as the rules and the copy name it. */
export const PARKING_LOT = {
  /** Short form for sentences: "in the ___ lot". */
  short: '96 Caldwell Street',
  /** Full form for the rules: an address or plain description. */
  full: '96 Caldwell Street, Brevard, NC',
};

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
    text: `Buy a paid ticket to A World of Connections, the SparkPoint Gala (Friday, December 11, 2026, Connestee Falls Clubhouse) from SparkPoint’s online store. Each paid ticket is one entry. There’s no separate charge and nothing else to do. Every paid ticket sold since tickets went on sale on October 19, 2026 counts, through ${PARKING_CUTOFF}.`,
  },
  {
    title: 'Whose entry it is',
    text: 'Each ticket’s entry is in the name of the guest it’s for. If SparkPoint doesn’t have a guest’s name by the cutoff, that ticket’s entry is in the name of the person who bought it.',
  },
  {
    title: 'Who can’t enter',
    text: 'Complimentary tickets, refunded tickets, and tickets held by SparkPoint staff, board members and their households don’t count. Entrants must be 18 or older.',
  },
  {
    title: 'The drawing',
    text: 'Held on stage at the Gala on December 11, 2026, during the evening program. Before the Gala, SparkPoint prints a numbered list of every entry. One number is drawn at random, with two witnesses, and matched to the list. You don’t need to be there to win.',
  },
  {
    title: 'The prize',
    text: `One reserved parking space, signed in the winner’s name, in the event parking lot at ${PARKING_LOT.full}, at every event where SparkPoint runs parking there from January 1 through December 31, 2027 (in 2026 these were the White Squirrel Festival, July 4th, HalloweenFest and the Christmas Parade), plus a matching hang tag or windshield sticker. One vehicle at a time. Approximate value: ${PARKING_PRIZE_VALUE}. The number and dates of events are set by SparkPoint, and no particular number is promised. The prize may be given to someone else by letting SparkPoint know. It has no cash value and can’t be exchanged for cash.`,
  },
  {
    title: 'The winner',
    text: 'The winner is announced at the Gala. A winner who isn’t there is contacted by email or phone within two days. If the winner can’t be reached or doesn’t accept within 14 days, SparkPoint draws again from the same list.',
  },
  {
    title: 'Odds',
    text: 'They depend on how many paid tickets are sold (no more than 150).',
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

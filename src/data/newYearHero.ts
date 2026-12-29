// THE SWITCH for the temporary New Year hero on the homepage (added 2026-12-29).
//
// To turn it off early: set `enabled` to false and merge. The regular hero comes back.
// Otherwise it shows from `start` until `end`, then the regular hero returns by itself,
// even in a tab that was left open. Times are Eastern (-05:00 is winter time).
export const NEW_YEAR_HERO = {
  enabled: true,
  start: '2026-12-29T00:00:00-05:00',
  end: '2027-01-04T00:00:00-05:00',
};

// The moment the words change from 2026 gifts to the New Year greeting.
export const NEW_YEAR_MIDNIGHT = Date.parse('2027-01-01T00:00:00-05:00');

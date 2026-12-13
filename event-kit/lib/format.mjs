// Every way the kit writes an event's date and time, from the one start/end
// pair in event.json. Generators and the drift check both use these, so a
// wording that exists here is the only wording a template should print.
//
// House style (AP, as on the Gala): "Friday, December 11, 2026", "Dec. 11",
// "6 p.m.", "6:00–9:00 p.m." with an en dash.

const AP_MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

function parts(iso, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const out = {};
  for (const p of fmt.formatToParts(new Date(iso))) out[p.type] = p.value;
  const monthIndex = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, month: 'numeric' }).format(new Date(iso))
  ) - 1;
  return {
    weekday: out.weekday,
    month: out.month,
    monthIndex,
    day: Number(out.day),
    year: Number(out.year),
    hour: Number(out.hour),
    minute: out.minute,
    meridiem: out.dayPeriod === 'PM' ? 'p.m.' : 'a.m.',
  };
}

const clock = (p, withMinutes) =>
  withMinutes || p.minute !== '00' ? `${p.hour}:${p.minute}` : `${p.hour}`;

/** Every date and time wording, keyed by name. */
export function formatDates(date) {
  const tz = date.timeZone;
  const s = parts(date.start, tz);
  const e = date.end ? parts(date.end, tz) : null;
  const pad = (n) => String(n).padStart(2, '0');
  const timeRange = e
    ? s.meridiem === e.meridiem
      ? `${clock(s, true)}–${clock(e, true)} ${e.meridiem}`
      : `${clock(s, true)} ${s.meridiem}–${clock(e, true)} ${e.meridiem}`
    : `${clock(s, true)} ${s.meridiem}`;
  return {
    /** Friday, December 11, 2026 */
    dateLong: `${s.weekday}, ${s.month} ${s.day}, ${s.year}`,
    /** Friday, December 11 */
    dateWeekday: `${s.weekday}, ${s.month} ${s.day}`,
    /** December 11 */
    dateMonthDay: `${s.month} ${s.day}`,
    /** December 11, 2026 */
    dateFull: `${s.month} ${s.day}, ${s.year}`,
    /** Dec. 11 */
    dateShort: `${AP_MONTHS[s.monthIndex]} ${s.day}`,
    /** DEC 11 (boards and tickets) */
    dateBoard: `${s.month.slice(0, 3).toUpperCase()} ${s.day}`,
    /** 2026 */
    year: String(s.year),
    /** Friday */
    weekday: s.weekday,
    /** 11.12.26 (passport stamps: day.month.year) */
    dateStamp: `${pad(s.day)}.${pad(s.monthIndex + 1)}.${String(s.year).slice(2)}`,
    /** Dec 11 (no period: split-flap boards) */
    dateAbbr: `${s.month.slice(0, 3)} ${s.day}`,
    /** Dec. 11, 2026 */
    dateShortYear: `${AP_MONTHS[s.monthIndex]} ${s.day}, ${s.year}`,
    /** 11 Dec 2026 (boarding passes) */
    dateTicket: `${s.day} ${s.month.slice(0, 3)} ${s.year}`,
    /** Fri 11 Dec 2026 (boarding passes) */
    dateTicketDay: `${s.weekday.slice(0, 3)} ${s.day} ${s.month.slice(0, 3)} ${s.year}`,
    /** 6 p.m. */
    startTime: `${clock(s, false)} ${s.meridiem}`,
    /** 6:00 p.m. */
    startTimeFull: `${clock(s, true)} ${s.meridiem}`,
    /** 6–9 p.m. */
    timeRangeShort: e
      ? s.meridiem === e.meridiem
        ? `${clock(s, false)}–${clock(e, false)} ${e.meridiem}`
        : `${clock(s, false)} ${s.meridiem}–${clock(e, false)} ${e.meridiem}`
      : `${clock(s, false)} ${s.meridiem}`,
    /** 6:00–9:00 p.m. */
    timeRange,
    /** 2026-12-11 */
    isoDay: `${s.year}-${pad(s.monthIndex + 1)}-${pad(s.day)}`,
  };
}

/** $100, $6,900 */
export const dollars = (n) => `$${Number(n).toLocaleString('en-US')}`;

/** "Greece, Iceland, and Alaska" */
export const listJoin = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** 8 -> "eight" (up to twelve; digits after that, as house style allows). */
export const countWord = (n) => WORDS[n] ?? String(n);

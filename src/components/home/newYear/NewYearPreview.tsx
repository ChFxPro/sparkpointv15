import { useState } from 'react';
import { NEW_YEAR_HERO, NEW_YEAR_MIDNIGHT } from '../../../data/newYearHero';
import { setPreviewTime } from './clock';

// Review strip for private previews: jumps the New Year hero's clock. HomePage only loads it
// when the site is built with VITE_NEW_YEAR_PREVIEW=1, which the deploy never sets.
const STOPS: [string, () => number | null][] = [
  ['Right now', () => null],
  ['Dec 30, noon', () => Date.parse('2026-12-30T12:00:00-05:00')],
  ['Dec 31, 9 p.m.', () => NEW_YEAR_MIDNIGHT - 3 * 36e5],
  ['15 seconds to go', () => NEW_YEAR_MIDNIGHT - 15e3],
  ['Jan 1', () => NEW_YEAR_MIDNIGHT + 9 * 36e5],
  ['After it ends', () => Date.parse(NEW_YEAR_HERO.end) + 36e5],
];

export default function NewYearPreview() {
  const [at, setAt] = useState(0);
  return (
    <div
      style={{
        position: 'fixed', zIndex: 60, left: 0, right: 0, bottom: 0, display: 'flex', gap: 6, alignItems: 'center',
        overflowX: 'auto', padding: '8px 12px', background: '#0f0b14', color: '#cfc5d6', fontSize: 14, whiteSpace: 'nowrap',
      }}
    >
      <span>Preview only. Show it:</span>
      {STOPS.map(([label, time], i) => (
        <button
          key={label}
          type="button"
          aria-pressed={at === i}
          onClick={() => {
            setAt(i);
            setPreviewTime(time());
            window.scrollTo(0, 0);
          }}
          style={{
            minHeight: 40, padding: '0 13px', borderRadius: 99, border: '1px solid #5b4d66', fontWeight: 600, flex: 'none',
            background: at === i ? '#fff' : 'transparent', color: at === i ? '#1a1220' : '#fff',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

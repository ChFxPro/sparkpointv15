import { useEffect, useState } from 'react';
import { NEW_YEAR_HERO, NEW_YEAR_MIDNIGHT } from '../../../data/newYearHero';

// One clock for the New Year hero. Only the review strip (NewYearPreview, never in a
// production build) can move it.
let offset = 0;
const jumped = new Set<() => void>();

export const now = () => Date.now() + offset;
/** Seconds until midnight Eastern on January 1, 2027; negative afterwards. */
export const secondsLeft = () => (NEW_YEAR_MIDNIGHT - now()) / 1000;

export function setPreviewTime(ms: number | null) {
  offset = ms === null ? 0 : ms - Date.now();
  jumped.forEach((fn) => fn());
}

export function onClockJump(fn: () => void) {
  jumped.add(fn);
  return () => void jumped.delete(fn);
}

const START = Date.parse(NEW_YEAR_HERO.start);
const END = Date.parse(NEW_YEAR_HERO.end);
const showing = () => NEW_YEAR_HERO.enabled && now() >= START && now() < END;

/** Whether the New Year hero is on right now. Checked in the browser, and again as time
 *  passes, so a baked page or a tab left open still changes over on time. */
export function useNewYearHeroOn() {
  const [on, setOn] = useState(showing);
  useEffect(() => {
    if (!NEW_YEAR_HERO.enabled) return;
    const check = () => setOn(showing());
    check();
    const timer = window.setInterval(check, 1000);
    document.addEventListener('visibilitychange', check);
    const off = onClockJump(check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      off();
    };
  }, []);
  return on;
}

import { GALA_2026 } from '../data/events/gala-2026.generated';
import { EventLockup } from './EventLockup';

// The Gala's name, A World of Connections, set as its Art Deco lockup: the
// event kit's EventLockup with the Gala's words and colours from its source,
// events/gala-2026/event.json. The lockup was ported from the approved kit's
// master (Branding/Gala/WorldOfConnections/lockup.html, 2026-10-28); see
// EventLockup.tsx and eventLockup.css. Drawn for night-blue backgrounds.
//
// `tone="light"` recolours it for cream or paper backgrounds.
//
// Pass `headingId` to make the name the page's h1 (the Gala page hero);
// leave it out where a separate heading already names the event, and the
// whole lockup is hidden from screen readers.
export const GALA_NAME = GALA_2026.name.full;
export const GALA_BYLINE = GALA_2026.name.byline;
// The travel portion is kept vague until the board decides (Sarah, 2026-11-05):
// "Travel experience", not the old travel-sale wording.
export const GALA_SUBLINE = GALA_2026.name.subline;
export const GALA_FULL_TITLE = GALA_2026.name.fullTitle;

export function GalaLockup({
  headingId,
  tone = 'dark',
  className = '',
}: {
  headingId?: string;
  tone?: 'dark' | 'light';
  className?: string;
}) {
  return (
    <EventLockup
      words={GALA_2026.name.lockup}
      byline={GALA_BYLINE}
      subline={GALA_SUBLINE}
      label={GALA_2026.name.label}
      tokens={GALA_2026.lockup}
      headingId={headingId}
      tone={tone}
      className={className}
    />
  );
}

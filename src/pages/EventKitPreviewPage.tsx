import { useEffect, useState, type CSSProperties } from 'react';
import { useParams } from 'react-router';
import { EventLockup, type LockupTokens, type LockupWords } from '../components/EventLockup';
import './eventKitPreview.css';

// The event kit's preview page: any event in events/<id>/event.json, drawn from
// its generated site data (src/data/events/<id>.generated.ts) with the kit's
// lockup and the event's own colours and typeface. It proves a new event can
// start from the kit before anyone designs its real page.
//
// Dev server only (`import.meta.env.DEV` in App.tsx): /internal/events/<id>.
// Never routed in a build, so a test event can't reach the live site.

interface KitItem {
  id: string;
  connection?: string;
  name: string;
  title?: string;
  summary?: string;
  included?: string[];
  price?: number | null;
}

interface KitEvent {
  id: string;
  name: { full: string; byline: string; subline?: string; label: string; lockup: LockupWords };
  tagline?: { text: string; lead?: string; accent?: string };
  summary?: string;
  venue: { name: string };
  tickets?: { price: number | null; url: string | null };
  links: { itemsAnchor?: string };
  fonts: { display: { stack: string; package?: string } };
  lockup: { dark: LockupTokens; light: LockupTokens };
  items: { noun?: { one: string; many: string; numbered: string }; showPrices?: boolean; list: KitItem[] };
  derived: {
    dateLong: string;
    timeRange: string;
    venueAddress: string;
    ticketPriceLabel: string | null;
    itemCountWord: string;
    lockupScale: string;
    colors: Record<string, string>;
  };
}

const sources = import.meta.glob<KitEvent>('../data/events/*.generated.ts', { import: 'default' });

// Display faces the kit's events use; each loads only when an event asks for it.
const FONTS: Record<string, () => Promise<unknown>> = {
  '@fontsource-variable/josefin-sans': () => import('@fontsource-variable/josefin-sans'),
  '@fontsource-variable/fraunces': () => import('@fontsource-variable/fraunces'),
  '@fontsource/manrope': () => import('@fontsource/manrope'),
};

export default function EventKitPreviewPage() {
  const { id = '' } = useParams();
  const [event, setEvent] = useState<KitEvent | null | undefined>(undefined);

  useEffect(() => {
    const load = sources[`../data/events/${id}.generated.ts`];
    if (!load) {
      setEvent(null);
      return;
    }
    load().then(async (ev) => {
      const font = ev.fonts.display.package;
      if (font && FONTS[font]) await FONTS[font]();
      setEvent(ev);
    });
  }, [id]);

  if (event === undefined) return <main className="ekp-empty">Loading…</main>;
  if (event === null) {
    return (
      <main className="ekp-empty">
        <p>
          No event “{id}”. Events: {Object.keys(sources).map((k) => k.replace(/^.*\/(.*)\.generated\.ts$/, '$1')).join(', ')}
        </p>
      </main>
    );
  }

  const c = event.derived.colors;
  const style = {
    '--ekp-bg': c.background,
    '--ekp-surface': c.surface,
    '--ekp-ink': c.ink,
    '--ekp-text': c.text,
    '--ekp-accent': c.accent,
    '--ekp-highlight': c.highlight,
    '--ekp-muted': c.muted,
    '--ekp-display': event.fonts.display.stack,
    '--ekp-lockup-scale': event.derived.lockupScale,
  } as CSSProperties;
  const noun = event.items.noun ?? { one: 'item', many: 'items', numbered: 'No.' };
  const anchor = (event.links.itemsAnchor ?? '#items').replace('#', '');

  return (
    <main className="ekp" style={style}>
      <p className="ekp-flag">Preview from the event kit · events/{event.id}/event.json · dev server only</p>
      <header className="ekp-hero">
        <EventLockup
          words={event.name.lockup}
          byline={event.name.byline}
          subline={event.name.subline || undefined}
          label={event.name.label}
          tokens={event.lockup}
          font={event.fonts.display.stack}
          headingId="ekp-title"
          className="ekp-lockup"
        />
        {event.tagline?.text ? (
          <p className="ekp-tagline">
            {event.tagline.lead} <em>{event.tagline.accent}</em>
          </p>
        ) : null}
        <dl className="ekp-facts">
          <div>
            <dt>When</dt>
            <dd>
              {event.derived.dateLong}
              <span>{event.derived.timeRange}</span>
            </dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>
              {event.venue.name}
              <span>{event.derived.venueAddress}</span>
            </dd>
          </div>
          {event.derived.ticketPriceLabel ? (
            <div>
              <dt>Tickets</dt>
              <dd>{event.derived.ticketPriceLabel}</dd>
            </div>
          ) : null}
        </dl>
        {event.summary ? <p className="ekp-summary">{event.summary}</p> : null}
      </header>

      <section className="ekp-items" id={anchor} aria-labelledby="ekp-items-title">
        <h2 id="ekp-items-title">
          {event.derived.itemCountWord.charAt(0).toUpperCase() + event.derived.itemCountWord.slice(1)} {noun.many}
        </h2>
        <ol>
          {event.items.list.map((item) => (
            <li key={item.id} id={`${noun.one}-${item.id}`}>
              <p className="ekp-num">
                {noun.numbered} {item.connection}
              </p>
              <h3>{item.title ?? item.name}</h3>
              {item.summary ? <p>{item.summary}</p> : null}
              {item.included?.length ? (
                <ul>
                  {item.included.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
              {event.items.showPrices && item.price != null ? <p className="ekp-price">${item.price.toLocaleString('en-US')}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

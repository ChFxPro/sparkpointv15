import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MENTION_STOPS, type Mention, type MentionPlace } from '../../data/mentions';
import { useAccessibility } from '../../context/AccessibilityContext';
import { Ripples, type RippleLayout } from '../mentions/Ripples';

// "Word gets around.": who has been talking about SparkPoint, as a ripple
// leaving Brevard, on one screen. The wave travels out as the section scrolls
// into view and lights each place it reaches; it never holds the page or moves
// on its own. The hospital down the street speaks first, and picking a place
// shows what was said there. Under reduced motion the finished drawing is still.
// Names are type, not logos. Data: src/data/mentions.ts.

const FARTHEST = Math.max(...MENTION_STOPS.map((s) => s.place.miles));

// Sized so the rings stay whole and never cross the words: beside them on a
// laptop, above them on a tablet or phone.
const WIDE: RippleLayout = { originX: 0.5, originY: 0.68, right: 0, top: 60, left: -40 };
const MEDIUM: RippleLayout = { originX: 0.4, originY: 0.5, right: 60, top: 124 };
const NARROW: RippleLayout = { originX: 0.2, originY: 0.52, right: 140, top: 92 };

function useMinWidth(px: number) {
  const query = `(min-width: ${px}px)`;
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setWide(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return wide;
}

function Said({ mention: m, place }: { mention: Mention; place: MentionPlace }) {
  return (
    <>
      {m.quote ? (
        <blockquote className="mention-line text-white">&ldquo;{m.quote}&rdquo;</blockquote>
      ) : (
        <p className="mention-line text-white">{m.line}</p>
      )}
      <h3 className="mention-source mt-6" style={{ color: place.color }}>{m.source}</h3>
      {m.speaker && <p className="mt-1 max-w-md text-base leading-relaxed text-white/80">{m.speaker}</p>}
      <p className="mt-1 text-base text-white/80">
        {place.name}
        <span aria-hidden="true"> · </span>
        <time dateTime={m.date}>{m.dateLabel}</time>
        <span aria-hidden="true"> · </span>
        <a
          href={m.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read the story: ${m.headline}, ${m.source} (opens in a new tab)`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded font-bold text-white underline decoration-2 underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Read the story <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </p>
    </>
  );
}

export function HomeMentions() {
  const systemReducedMotion = useReducedMotion();
  const { motionPreference } = useAccessibility();
  const still = Boolean(systemReducedMotion) || motionPreference === 'reduce';
  const wide = useMinWidth(1024);
  const medium = useMinWidth(640);
  const figure = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: figure, offset: ['start 0.85', 'end 0.95'] });
  const miles = useTransform(scrollYProgress, [0, 1], [6, FARTHEST]);
  const [reached, setReached] = useState(0);
  useMotionValueEvent(miles, 'change', (m) => setReached(MENTION_STOPS.filter((s) => m >= s.place.miles - 1).length - 1));
  const [active, setActive] = useState(0);

  return (
    <section aria-labelledby="home-mentions-heading" className="home-mentions relative px-6 py-16 md:py-20">
      <div className="mx-auto max-w-7xl">
        <h2 id="home-mentions-heading" className="home-h2 relative z-10 text-white">Word gets around.</h2>
        <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-12">
          <div ref={figure} className="-mx-6 lg:order-2 lg:mx-0">
            <Ripples
              miles={still ? undefined : miles}
              reached={still ? undefined : reached}
              active={active}
              layout={wide ? WIDE : medium ? MEDIUM : NARROW}
              className="relative h-[23rem] sm:h-[31rem] lg:h-[min(62vh,32rem)]"
            >
              {(points) =>
                points.map((p, i) => (
                  <button
                    key={p.place.id}
                    type="button"
                    onClick={() => setActive(i)}
                    aria-pressed={i === active}
                    className="absolute min-h-[44px] whitespace-nowrap rounded-full px-4 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    style={{
                      ...(i === 0
                        ? { left: p.x, top: p.y + 34, transform: 'translateX(-30%)' }
                        : medium
                          ? { left: p.x - 24, top: p.y - 22, transform: 'translateX(-100%)' }
                          : { left: p.x + 18, top: p.y - 22 }),
                      color: i === active ? '#2a1430' : '#fff',
                      backgroundColor: i === active ? p.place.color : 'rgba(42,20,48,0.85)',
                      boxShadow: `inset 0 0 0 1.5px ${p.place.color}`,
                    }}
                  >
                    {p.place.name.split(',')[0]}
                  </button>
                ))
              }
            </Ripples>
          </div>
          <div className="relative z-10">
            <div className="grid" aria-live="polite">
              {MENTION_STOPS.map(({ place, mention }, i) => (
                <div key={place.id} className="mention-panel" data-active={i === active ? 'true' : 'false'}>
                  <Said mention={mention} place={place} />
                </div>
              ))}
            </div>
            <Link to="/press#in-the-news" className="home-btn home-btn-white mt-8">
              See every mention <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

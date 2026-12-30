import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MENTION_STOPS, type Mention, type MentionPlace } from '../../data/mentions';
import { useAccessibility } from '../../context/AccessibilityContext';
import { Ripples, type RippleLayout } from '../mentions/Ripples';

// "Word gets around.": who has been talking about SparkPoint, as a ripple
// leaving Brevard. On large screens the section pins and scrolling sends the
// wave out to Asheville, Raleigh and Richmond, to scale; each place lights as it
// arrives and what was said there takes the left column. Any place can be picked
// directly. On phones the wave follows the scroll above a plain list, and under
// reduced motion the finished drawing holds still. It moves only with the
// scroll, never on its own. Names are type, not logos. Data: src/data/mentions.ts.

const [, ASHEVILLE, RALEIGH, RICHMOND] = MENTION_STOPS.map((s) => s.place.miles);
// Scroll position → how far the word has got, resting at each place.
const TRAVEL_AT = [0, 0.18, 0.28, 0.44, 0.56, 0.68, 0.82, 1];
const TRAVEL_MILES = [6, 14, ASHEVILLE, ASHEVILLE + 12, RALEIGH, RALEIGH + 10, RICHMOND, RICHMOND + 70];
const ARRIVES = [0, 0.27, 0.54, 0.8];
// Where picking a place scrolls to: just after the wave gets there.
const REST = [0.08, 0.34, 0.6, 0.86];

const PINNED: RippleLayout = { originX: 0.5, originY: 0.82, right: 110, top: 190 };
const STACKED: RippleLayout = { originX: 0.12, originY: 0.84, right: 40, top: 50 };

function useIsDesktop() {
  const query = '(min-width: 1024px) and (min-height: 620px)';
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

function Said({ mention: m, place, where }: { mention: Mention; place: MentionPlace; where?: string }) {
  return (
    <>
      <h3 className="mention-source" style={{ color: place.color }}>{m.source}</h3>
      {m.quote ? (
        <blockquote className="mention-line mt-5 text-white">&ldquo;{m.quote}&rdquo;</blockquote>
      ) : (
        <p className="mention-line mt-5 text-white">{m.line}</p>
      )}
      {m.speaker && <p className="mt-4 max-w-md text-base leading-relaxed text-white/80">{m.speaker}</p>}
      {where && <p className="mt-3 text-base leading-relaxed text-white/80">{where}</p>}
      <p className="mt-3 text-base text-white/80">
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

function NewsroomLink() {
  return (
    <Link
      to="/press#in-the-news"
      className="inline-flex min-h-[44px] items-center gap-2 rounded text-base font-bold text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      More in the Newsroom <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

const distance = (p: MentionPlace) => (p.miles ? `${p.miles} miles` : 'where it starts');

function PinnedMentions() {
  const track = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const miles = useTransform(scrollYProgress, TRAVEL_AT, TRAVEL_MILES);
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (p) => setActive(ARRIVES.filter((at) => p >= at).length - 1 || 0));

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + REST[i] * (el.offsetHeight - window.innerHeight), behavior: 'smooth' });
  };

  return (
    <div ref={track} style={{ height: '340vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <Ripples miles={miles} reached={active} layout={PINNED} className="absolute inset-0">
          {(points) =>
            points.map((p, i) => (
              <button
                key={p.place.id}
                type="button"
                onClick={() => goTo(i)}
                aria-pressed={i === active}
                data-lit={i <= active ? 'true' : 'false'}
                className="mention-stop absolute z-20 min-h-[44px] rounded px-2 text-left leading-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                style={
                  p.place.id === 'brevard'
                    ? { left: p.x, top: p.y + 64, transform: 'translateX(-50%)', textAlign: 'center' }
                    : p.place.id === 'asheville'
                      ? { left: p.x, top: p.y - 64, transform: 'translateX(-50%)', textAlign: 'center' }
                      : // Left of the dot, inside its ring and clear of its dotted line.
                        { left: p.x - (p.place.id === 'raleigh' ? 14 : 26), top: p.y - (p.place.id === 'raleigh' ? 60 : 34), transform: 'translateX(-100%)', textAlign: 'right' }
                }
              >
                <span className="block whitespace-nowrap text-lg font-bold">{p.place.name}</span>
                <span className="block whitespace-nowrap text-sm text-white/85">{distance(p.place)}</span>
              </button>
            ))
          }
        </Ripples>
        {/* Keeps the words clear of the rings that pass behind them. */}
        <div aria-hidden="true" className="absolute inset-y-0 left-0 w-1/2" style={{ background: 'linear-gradient(90deg, rgba(30,12,36,0.94) 55%, rgba(30,12,36,0))' }} />
        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-7xl flex-col px-6 pb-10 pt-32">
          <h2 id="home-mentions-heading" className="home-h2 text-white">Word gets around.</h2>
          <div className="pointer-events-auto my-auto grid w-[44%] items-center">
            {MENTION_STOPS.map(({ place, mention }, i) => (
              <div key={place.id} className="mention-panel" data-active={i === active ? 'true' : 'false'}>
                <Said mention={mention} place={place} />
              </div>
            ))}
          </div>
          <div className="pointer-events-auto self-start"><NewsroomLink /></div>
        </div>
      </div>
    </div>
  );
}

function StackedMentions({ still }: { still: boolean }) {
  const figure = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: figure, offset: ['start 0.75', 'end 0.55'] });
  const miles = useTransform(scrollYProgress, [0, 1], [4, RICHMOND]);
  const [reached, setReached] = useState(0);
  useMotionValueEvent(miles, 'change', (m) => setReached(MENTION_STOPS.filter((s) => m >= s.place.miles - 1).length - 1));

  return (
    <div className="mx-auto max-w-7xl px-6 py-20 md:py-28">
      <h2 id="home-mentions-heading" className="home-h2 text-white">Word gets around.</h2>
      <div ref={figure} className="-mx-6 mt-4">
        <Ripples miles={still ? undefined : miles} reached={still ? undefined : reached} layout={STACKED} className="mention-fade relative h-[23rem] md:h-[32rem]">
          {(points) =>
            points.map((p) => (
              <span
                key={p.place.id}
                aria-hidden="true"
                className="absolute whitespace-nowrap text-sm font-bold text-white"
                style={
                  p.place.id === 'brevard'
                    ? { left: p.x + 34, top: p.y + 8 }
                    : p.place.id === 'asheville'
                      ? { left: p.x - 8, top: p.y - 36 }
                      : { left: p.x - 20, top: p.y - (p.place.id === 'raleigh' ? 32 : 14), transform: 'translateX(-100%)' }
                }
              >
                {p.place.name.split(',')[0]}
              </span>
            ))
          }
        </Ripples>
      </div>
      <ol className="mt-10 grid gap-14 lg:grid-cols-2 lg:gap-x-16">
        {MENTION_STOPS.map(({ place, mention }) => (
          <li key={place.id}>
            <Said
              mention={mention}
              place={place}
              where={place.miles ? `${place.name}, ${place.miles} miles from Brevard` : 'Brevard, where it starts'}
            />
          </li>
        ))}
      </ol>
      <div className="mt-12"><NewsroomLink /></div>
    </div>
  );
}

export function HomeMentions() {
  const systemReducedMotion = useReducedMotion();
  const { motionPreference } = useAccessibility();
  const reducedMotion = Boolean(systemReducedMotion) || motionPreference === 'reduce';
  const isDesktop = useIsDesktop();
  return (
    <section aria-labelledby="home-mentions-heading" className="home-mentions relative">
      {isDesktop && !reducedMotion ? <PinnedMentions /> : <StackedMentions still={reducedMotion} />}
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { ClockSnow } from './ClockSnow';
import { now, onClockJump, secondsLeft } from './clock';
import type { SceneApi, SceneState } from './scene';
import './newYearHero.css';

// Temporary homepage hero, Dec 29, 2026 to Jan 4, 2027. The switch and dates are in
// src/data/newYearHero.ts; the rules are in docs/rules/homepage.md. A countdown to the last
// moment for 2026 gifts, then a New Year greeting, beside a painting of the Resilience Hub.
//
// The words, clock and buttons are plain React and never wait for the painting (scene.js),
// which loads after the first paint. Before that, and wherever WebGL fails, a still shows.

const BASE = `${import.meta.env.BASE_URL}new-year-2027/`;
const LOGO = `${import.meta.env.BASE_URL}brand-kit/assets/logo/SparkPoint-Logo-FullColor.png`;
const ALT =
  'A painting of SparkPoint’s Resilience Hub at 94 S. Caldwell Street on a snowy New Year’s Eve, a one-story brick building with the SparkPoint sign on its gable. A white squirrel in a red scarf holds a sparkler and looks toward the door.';

// Squarespace page whose form credits the Transylvania County Resilience Hub fund.
const HUB_GIFT = 'https://secure.yoursparkpoint.org/hub-donations';

type Phase = 'give' | 'count' | 'year';
const two = (n: number) => String(n).padStart(2, '0');
// Calendar day in Brevard (Eastern Standard Time).
const easternDay = (t: number) => Math.floor((t - 5 * 36e5) / 864e5);

function dayWords() {
  const days = easternDay(now() + secondsLeft() * 1000 - 1) - easternDay(now());
  if (days <= 0) return 'Today is';
  if (days === 1) return 'Tomorrow is';
  return days < 7 ? 'Thursday is' : 'December 31 is';
}

export function NewYearHero() {
  const systemReducedMotion = useReducedMotion();
  const { motionPreference } = useAccessibility();
  const calm = Boolean(systemReducedMotion) || motionPreference === 'reduce';
  // A fresh canvas for each motion setting: a WebGL canvas can't be reused once released.
  return <Hero key={calm ? 'still' : 'moving'} calm={calm} />;
}

function Hero({ calm }: { calm: boolean }) {
  const root = useRef<HTMLElement>(null);
  const api = useRef<SceneApi | null>(null);
  const [left, setLeft] = useState(secondsLeft);
  const [look, setLook] = useState<'poster' | 'live' | 'still'>('poster');
  const [scenePhase, setScenePhase] = useState<Phase>('give');
  const [sceneNum, setSceneNum] = useState(10);
  const [state, setState] = useState<SceneState>({ playing: !calm, scene: false, sound: false, tilt: 'none' });

  // The static HTML is baked hours before it's read, so it carries no day, clock or year.
  const baked = typeof window !== 'undefined' && Boolean(window.__PRERENDER__);
  const open = left > 0;
  const seconds = Math.max(0, Math.ceil(left));
  const live = look === 'live' && state.scene;
  const phase: Phase = live ? scenePhase : left > 10 ? 'give' : open ? 'count' : 'year';
  const num = live ? sceneNum : seconds;

  useEffect(() => {
    const tick = () => setLeft((was) => {
      const is = secondsLeft();
      return Math.ceil(was) === Math.ceil(is) ? was : is;
    });
    const timer = window.setInterval(tick, 200);
    const off = onClockJump(() => {
      setLeft(secondsLeft());
      api.current?.sync();
    });
    return () => {
      window.clearInterval(timer);
      off();
    };
  }, []);

  // A paused or still painting doesn't watch the clock, so tell it when midnight passes.
  const sceneRuns = useRef(false);
  sceneRuns.current = state.scene;
  useEffect(() => {
    if (!open && !sceneRuns.current) api.current?.sync();
  }, [open]);

  useEffect(() => {
    if (window.__PRERENDER__) return;
    // Someone saving data keeps the still painting.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
      setLook('still');
      return;
    }
    let gone = false;
    const start = () => {
      import('./scene.js')
        .then(({ mountScene }) => {
          if (gone || !root.current) return;
          api.current = mountScene(root.current, {
            base: BASE,
            calm,
            left: secondsLeft,
            onPhase: setScenePhase,
            onNum: setSceneNum,
            onState: setState,
            onReady: () => setLook('live'),
            onFail: () => {
              api.current = null;
              setLook('still');
            },
          });
        })
        .catch((err) => {
          if (gone) return;
          console.error(err);
          setLook('still');
        });
    };
    // After the first paint, once the browser has a moment.
    const idle = typeof window.requestIdleCallback === 'function';
    const id = idle ? window.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 300);
    return () => {
      gone = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      api.current?.destroy();
      api.current = null;
    };
  }, [calm]);

  const replay = () => {
    if ((root.current?.getBoundingClientRect().top ?? 0) < 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    api.current?.replay();
  };

  const d = Math.floor(seconds / 86400);
  const poster = open ? 'dark' : 'lit';

  return (
    <>
      <section
        ref={root}
        className="home-hero ny"
        data-phase={phase}
        data-look={look}
        data-baked={baked || undefined}
        data-hot={(open && left < 3600) || undefined}
        data-calm={calm || undefined}
        aria-label="Year-end giving and New Year greeting"
      >
        <div className="home-hero-drift ny-drift">
          <picture>
            <source media="(max-width: 759px)" srcSet={`${BASE}${poster}-s.jpg`} />
            <img className="ny-paint" src={`${BASE}${poster}.jpg`} alt={ALT} width={1440} height={620} fetchPriority="high" />
          </picture>
          <canvas className="ny-paint ny-canvas" data-ny="c" aria-hidden="true" />
          <div className="ny-shade" />
          <canvas className="ny-fx" data-ny="fx" aria-hidden="true" />
          <img className="ny-sky" data-ny="sky" src={LOGO} alt="" width={838} height={290} />

          <div className="ny-copy">
            <h1 key={phase} className="ny-big">
              {phase === 'give' && (
                <>
                  <span>{dayWords()} the last day</span>
                  <b>for 2026 gifts.</b>
                </>
              )}
              {phase === 'count' && (
                <>
                  <span className="ny-num" key={num}>{num}</span>
                  <span>{num === 1 ? 'second to 2027' : 'seconds to 2027'}</span>
                </>
              )}
              {phase === 'year' && (
                <>
                  <span>Happy New Year</span>
                  <b>from all of us at SparkPoint.</b>
                </>
              )}
            </h1>

            <div className="ny-give">
              {phase === 'give' && (
                <div className="ny-clock" role="timer" aria-label="Time left in 2026">
                  {d > 0 && <div><b>{d}</b><span>{d === 1 ? 'day' : 'days'}</span></div>}
                  <div><b>{two(Math.floor((seconds % 86400) / 3600))}</b><span>hours</span></div>
                  <div><b>{two(Math.floor((seconds % 3600) / 60))}</b><span>minutes</span></div>
                  <div><b>{two(seconds % 60)}</b><span>seconds</span></div>
                  {!calm && !baked && <ClockSnow playing={state.playing} />}
                </div>
              )}
              <a className="ny-gift" data-ny="gift" href={HUB_GIFT}>{open ? 'Make my 2026 gift' : 'Make my 2027 gift'}</a>
            </div>

            <p className="ny-tag">
              <strong>{open ? 'Online gifts count through December 31.' : 'Give online any time.'}</strong>
              <span>
                <a href="#new-year-giving">Give by check</a>
                <a href="/donations">Give to another fund</a>
              </span>
            </p>

            <p className="ny-words">
              {phase === 'give' && 'Help us turn the lights on at 94 S. Caldwell Street, SparkPoint’s Resilience Hub.'}
              {phase === 'count' && 'The lights come on at zero. Until then, you’re carrying one.'}
              {phase === 'year' && open && 'We spent 2026 in rooms full of neighbors. There’s a chair for you in 2027.'}
              {phase === 'year' && !open && 'There’s a chair for you in 2027. Help us build the place to put it: the Resilience Hub at 94 S. Caldwell Street.'}
            </p>
          </div>
        </div>

        {look === 'live' && (
          <div className="ny-ctl">
            {/* Only once midnight has passed: nobody sees it early (Jeff, 2026-12-29). */}
            {!calm && !open && phase === 'year' && (
              <button type="button" onClick={replay}>Replay midnight</button>
            )}
            {state.tilt === 'ask' && (
              <button type="button" onClick={() => api.current?.tilt()}>Tilt to move the light</button>
            )}
            <button type="button" aria-pressed={state.sound} onClick={() => api.current?.toggleSound()}>
              {state.sound ? 'Sound off' : 'Sound on'}
            </button>
            <button type="button" onClick={() => api.current?.toggle()}>{state.playing ? 'Pause' : 'Play'}</button>
          </div>
        )}
        <p className="ny-note">Conceptual rendering. Final design may change.</p>
      </section>

      <section id="new-year-giving" className="ny-ways" data-baked={baked || undefined} aria-labelledby="new-year-giving-title">
        <h2 id="new-year-giving-title">Making it count for {open ? 2026 : 2027}</h2>
        <dl>
          <div>
            <dt>Online</dt>
            <dd>A card gift counts on the day your card is charged. {open ? 'Give yourself a few minutes before midnight on December 31.' : 'Give any day in 2027 and it counts for 2027 taxes.'}</dd>
          </div>
          <div>
            <dt>By check</dt>
            <dd>
              {open
                ? 'Mail it by December 31 to SparkPoint, P.O. Box 2452, Brevard, NC 28712. Ask for a postmark at the counter.'
                : 'Mail it to SparkPoint, P.O. Box 2452, Brevard, NC 28712. It counts for the year you mail it.'}
            </dd>
          </div>
          <div>
            <dt>For your records</dt>
            <dd>Keep your receipt or bank record. For a gift of $250 or more, you’ll need a written acknowledgment from us.</dd>
          </div>
        </dl>
        <p className="ny-legal">
          SparkPoint is the public name of Sustainable Health for All, a 501(c)(3) nonprofit, EIN 84-4042532. Deductions
          depend on your own situation, so check with your tax preparer.
        </p>
      </section>
    </>
  );
}

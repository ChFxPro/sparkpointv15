import type { CSSProperties } from 'react';
import '@fontsource-variable/josefin-sans';
import '@fontsource-variable/josefin-sans/wght-italic.css';
import './eventLockup.css';

import { Sparkmark } from './Sparkmark';

// An event's name set as its Art Deco lockup, from the event kit's source
// (events/<id>/event.json, through src/data/events/<id>.generated.ts). Built
// from the Gala's A World of Connections lockup, the kit's first: a faint globe,
// sunburst and three dashed routes meeting at a ringed home node behind; a small
// italic kicker ("A"); the hero word as a dimensional letter (face, offset gap
// line, edge line); the ribbon ("of Connections") in spaced capitals between
// bars; a double-hairline sparkmark rule; and the two-line byline.
// Everything is sized in em from the wrapper's font-size, the cap size of the
// hero word.
//
// The event supplies the words (`name`), the colours for dark and light
// backgrounds (`lockup.dark` / `lockup.light`) and, if its display face isn't
// Josefin Sans, `font` (a font-family stack whose files the page loads).
//
// Pass `headingId` to make the name the page's h1; leave it out where a separate
// heading already names the event, and the whole lockup is hidden from screen
// readers.

export interface LockupWords {
  kicker?: string;
  hero: string;
  ribbon?: string;
}

export interface LockupTokens {
  face: string;
  gap: string;
  edge: string;
  acc: string;
  by: string;
  line: string;
  ray: string;
  route: string;
}

export interface EventLockupProps {
  words: LockupWords;
  byline: string;
  subline?: string;
  /** The accessible name when the lockup is the h1. */
  label: string;
  tokens: { dark: LockupTokens; light: LockupTokens };
  /** A font-family stack; leave out for Josefin Sans. */
  font?: string;
  headingId?: string;
  tone?: 'dark' | 'light';
  className?: string;
}

// Sunburst: 25 rays fanning up from below the name, alternating long and short
// (the Gala kit draws these in a script; the same numbers, computed once here).
const RAYS = Array.from({ length: 25 }, (_, i) => {
  const a = Math.PI * (i / 24);
  const r2 = i % 2 ? 98 : 112;
  const f = (n: number) => +n.toFixed(2);
  return {
    x1: f(100 - Math.cos(a) * 20),
    y1: f(132 - Math.sin(a) * 20),
    x2: f(100 - Math.cos(a) * r2),
    y2: f(132 - Math.sin(a) * r2),
  };
});

export function lockupStyle(tokens: LockupTokens, font?: string): CSSProperties {
  const style: Record<string, string> = {};
  for (const [key, value] of Object.entries(tokens)) style[`--${key}`] = value;
  if (font) style['--lockup-font'] = font;
  return style as CSSProperties;
}

export function EventLockup({
  words,
  byline,
  subline,
  label,
  tokens,
  font,
  headingId,
  tone = 'dark',
  className = '',
}: EventLockupProps) {
  const name = (
    <>
      {words.kicker ? <span className="gl-a" aria-hidden="true">{words.kicker}</span> : null}
      <span className="gl-world" aria-hidden="true">{words.hero}</span>
      {words.ribbon ? <span className="gl-conn" aria-hidden="true">{words.ribbon}</span> : null}
    </>
  );

  return (
    <div
      className={`gl ${tone === 'light' ? 'gl-light ' : ''}${className}`}
      style={lockupStyle(tone === 'light' ? tokens.light : tokens.dark, font)}
      aria-hidden={headingId ? undefined : true}
    >
      <svg className="gl-art" viewBox="0 0 200 200" aria-hidden="true">
        <g className="gl-rays">
          {RAYS.map((ray, index) => (
            <line key={index} {...ray} />
          ))}
        </g>
        <g className="gl-globe">
          <circle cx="100" cy="100" r="78" />
          <ellipse cx="100" cy="100" rx="52" ry="78" />
          <ellipse cx="100" cy="100" rx="24" ry="78" />
          <ellipse cx="100" cy="100" rx="78" ry="32" />
          <path d="M100 22v156M22 100h156" />
        </g>
        <path className="gl-route" d="M38 62 Q 62 32 100 30" />
        <path className="gl-route" d="M100 30 Q 138 32 162 62" />
        <path className="gl-route" d="M100 30 Q 124 16 142 40" />
        <circle className="gl-node" cx="38" cy="62" r="1.8" />
        <circle className="gl-node" cx="162" cy="62" r="1.8" />
        <circle className="gl-node" cx="142" cy="40" r="1.8" />
        <circle className="gl-home" cx="100" cy="30" r="3.6" />
        <circle className="gl-node" cx="100" cy="30" r="1.6" />
      </svg>
      {headingId ? (
        <h1 id={headingId} className="gl-name" aria-label={label}>
          {name}
        </h1>
      ) : (
        <p className="gl-name">{name}</p>
      )}
      <span className="gl-rule" aria-hidden="true">
        <i />
        <b />
        <Sparkmark size="1.5em" />
        <b />
        <i />
      </span>
      <span className="gl-by" aria-hidden="true">{byline}</span>
      {subline ? <span className="gl-by2" aria-hidden="true">{subline}</span> : null}
    </div>
  );
}

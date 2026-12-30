import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import { MENTION_STOPS, type MentionPlace } from '../../data/mentions';
import { SPARKMARK_URL } from '../Sparkmark';

// Rings spreading out from Brevard, to scale and in the true direction: one ring
// for each place that has mentioned us. A wave (`miles`, how far the word has
// got) lights each place as it arrives. Without `miles` it's the finished still.
// The rings are whole circles drawn past the box; the band around them clips
// them at its own edges (`overflow: clip`). Never fade or crop the drawing itself.

const FARTHEST = Math.max(...MENTION_STOPS.map((s) => s.place.miles));
// Faint rings behind the crest, in px.
const WAKE = [14, 34, 62, 98];

export interface RipplePoint {
  place: MentionPlace;
  x: number;
  y: number;
}

/** Where Brevard sits in the box (0-1), and the room kept clear at the right and top of the places (px).
    `left` keeps the outermost ring that far inside the box's left edge, so it stays off the words beside it. */
export interface RippleLayout {
  originX: number;
  originY: number;
  right: number;
  top: number;
  left?: number;
}

function offset(place: MentionPlace) {
  const a = (place.bearing * Math.PI) / 180;
  return { east: Math.sin(a) * place.miles, north: Math.cos(a) * place.miles };
}
const MAX_EAST = Math.max(...MENTION_STOPS.map((s) => offset(s.place).east));
const MAX_NORTH = Math.max(...MENTION_STOPS.map((s) => offset(s.place).north));

export function Ripples({ miles, reached = MENTION_STOPS.length - 1, active = MENTION_STOPS.length - 1, layout, className, children }: {
  miles?: MotionValue<number>;
  /** Index of the last place lit. */
  reached?: number;
  /** Index of the place picked. */
  active?: number;
  layout: RippleLayout;
  className?: string;
  /** Labels laid over the drawing. */
  children?: (points: RipplePoint[]) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w && h) setSize({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ox = size.w * layout.originX;
  const oy = size.h * layout.originY;
  const fits = [(size.w - layout.right - ox) / MAX_EAST, (oy - layout.top) / MAX_NORTH];
  if (layout.left !== undefined) fits.push((ox - layout.left) / FARTHEST);
  const scale = Math.max(0.2, Math.min(...fits));
  const points: RipplePoint[] = MENTION_STOPS.map(({ place }) => {
    const { east, north } = offset(place);
    return { place, x: ox + east * scale, y: oy - north * scale };
  });

  return (
    <div ref={box} className={className}>
      <svg width="100%" height="100%" className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id="mention-glow">
            <stop offset="0" stopColor="#FDB515" stopOpacity="0.34" />
            <stop offset="0.45" stopColor="#E03694" stopOpacity="0.16" />
            <stop offset="1" stopColor="#9E509F" stopOpacity="0.06" />
          </radialGradient>
        </defs>
        <Wave miles={miles} cx={ox} cy={oy} scale={scale} />
        {points.map((p, i) => {
          const lit = i <= reached;
          const now = lit && i === active;
          return (
            <g key={p.place.id}>
              {p.place.miles > 0 && (
                <>
                  <circle className="mention-ring" cx={ox} cy={oy} r={p.place.miles * scale} fill="none" stroke={p.place.color} strokeWidth={now ? 2.5 : 1.5} opacity={lit ? 0.9 : 0.16} />
                  <line x1={ox} y1={oy} x2={p.x} y2={p.y} stroke={p.place.color} strokeWidth={1.5} strokeDasharray="1 8" strokeLinecap="round" strokeOpacity={lit ? 0.9 : 0} />
                  <circle className="mention-dot" cx={p.x} cy={p.y} r={now ? 20 : 10} fill={p.place.color} opacity={lit ? 0.28 : 0} />
                  <circle className="mention-dot" cx={p.x} cy={p.y} r={now ? 8 : 5} fill={p.place.color} opacity={lit ? 1 : 0.5} />
                </>
              )}
            </g>
          );
        })}
        <image href={SPARKMARK_URL} x={ox - 26} y={oy - 26} width={52} height={52} />
      </svg>
      {children?.(points)}
    </div>
  );
}

function Wave({ miles, cx, cy, scale }: { miles?: MotionValue<number>; cx: number; cy: number; scale: number }) {
  if (!miles) return <circle cx={cx} cy={cy} r={FARTHEST * scale} fill="url(#mention-glow)" />;
  return <MovingWave miles={miles} cx={cx} cy={cy} scale={scale} />;
}

function MovingWave({ miles, cx, cy, scale }: { miles: MotionValue<number>; cx: number; cy: number; scale: number }) {
  const r = useTransform(() => miles.get() * scale);
  return (
    <>
      <motion.circle cx={cx} cy={cy} r={r} fill="url(#mention-glow)" />
      <motion.circle cx={cx} cy={cy} r={r} fill="none" stroke="#fff" strokeWidth={2} opacity={0.85} />
      {WAKE.map((gap, i) => (
        <WakeRing key={gap} r={r} gap={gap} cx={cx} cy={cy} opacity={0.42 - i * 0.09} />
      ))}
    </>
  );
}

function WakeRing({ r, gap, cx, cy, opacity }: { r: MotionValue<number>; gap: number; cx: number; cy: number; opacity: number }) {
  const radius = useTransform(() => Math.max(0, r.get() - gap));
  return <motion.circle cx={cx} cy={cy} r={radius} fill="none" stroke="#fff" strokeWidth={1} opacity={opacity} />;
}

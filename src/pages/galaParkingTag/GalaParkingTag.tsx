// The parking prize hang tag in 3D, beside the parking drawing copy
// (GalaParkingDrawing.tsx). Decorative (aria-hidden): the copy carries the
// meaning. Until three.js loads, and wherever WebGL isn't available, the tag's
// front artwork shows as a still image, so the band never looks empty.
// scene.ts is imported only when the band nears the screen.

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useAccessibility } from '../../context/AccessibilityContext';
import type { TagHandle } from './scene';

const base = `${import.meta.env.BASE_URL}assets/events/gala/parking-tag/`;
const TEXTURES = { front: `${base}tag-front.webp`, back: `${base}tag-back.webp` };

export function GalaParkingTag() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // Still under the OS setting or the site's own reduce-motion toggle.
  const systemReduced = useReducedMotion();
  const { motionPreference } = useAccessibility();
  const reduceMotion = Boolean(systemReduced) || motionPreference === 'reduce';
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    let handle: TagHandle | null = null;
    let cancelled = false;
    let visible: IntersectionObserver | null = null;

    const onScroll = () => {
      if (!handle) return;
      // Measured on the tag itself, so it faces front as it crosses the middle
      // of the screen, on phones (stacked above the copy) as on computers.
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      handle.setProgress((vh - r.top) / (vh + r.height));
    };

    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        import('./scene')
          .then(({ createTagScene }) => {
            if (cancelled) return;
            try {
              handle = createTagScene(cv, TEXTURES, {
                reduceMotion,
                onReady: () => setLive(true),
              });
            } catch {
              return; // No WebGL: the still image stays.
            }
            onScroll();
            visible = new IntersectionObserver((v) => {
              handle?.setActive(v.some((e) => e.isIntersecting));
              onScroll();
            });
            visible.observe(el);
            window.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', onScroll);
          })
          .catch(() => {});
      },
      { rootMargin: '600px 0px' },
    );
    near.observe(el);

    return () => {
      cancelled = true;
      near.disconnect();
      visible?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      handle?.dispose();
    };
  }, [reduceMotion]);

  return (
    <div ref={wrap} className={`gala-parking-tag${live ? ' is-live' : ''}`} aria-hidden="true">
      <img className="gala-parking-tag-still" src={TEXTURES.front} alt="" loading="lazy" decoding="async" />
      <canvas ref={canvas} className="gala-parking-tag-canvas" />
    </div>
  );
}

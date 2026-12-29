import { useEffect, useRef } from 'react';

// Snow that piles up on top of the countdown, and shakes loose when the pointer passes over
// it, when it's tapped, or when the page scrolls. Without it (reduced motion, no script) the
// clock keeps the still snow drawn in newYearHero.css.

const ABOVE = 64; // room over the clock for flakes on their way down
const BELOW = 84; // and under it, for what falls off
const SIDE = 48;
const STEP = 4; // width of one column of snow
const THIN = 4;
const DEEP = 17;
const FILL = 22; // seconds from thin to deep

type Bit = { x: number; y: number; vx: number; vy: number; r: number; life: number; powder: boolean };

export function ClockSnow({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const clock = canvas?.parentElement;
    const g = canvas?.getContext('2d');
    if (!canvas || !clock || !g) return;

    // One soft puff, drawn once and stamped at any size.
    const puff = document.createElement('canvas');
    puff.width = puff.height = 64;
    const pg = puff.getContext('2d');
    if (pg) {
      const soft = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
      soft.addColorStop(0, '#e6dcf4ff');
      soft.addColorStop(0.5, '#d9cdec66');
      soft.addColorStop(1, '#d9cdec00');
      pg.fillStyle = soft;
      pg.fillRect(0, 0, 64, 64);
    }

    let w = 0;
    let h = 0;
    let snow: number[] = [];
    let bits: Bit[] = [];
    let flakes: { x: number; y: number; v: number; r: number }[] = [];
    let frame = 0;
    let last = 0;
    let seen = true;
    let rested = 0;
    let scrolled = 0;
    let scrollAt = window.scrollY;

    // Soft, uneven, and rounded off at both ends.
    const shape = (i: number) => {
      const t = i / Math.max(1, snow.length - 1);
      const x = i * STEP;
      const lumps = 0.86 + 0.13 * Math.sin(x * 0.031 + 1) + 0.09 * Math.sin(x * 0.083 + 4) + 0.04 * Math.sin(x * 0.21);
      return lumps * Math.min(1, Math.sqrt(Math.min(t, 1 - t) * 14));
    };
    const drip = (x: number) => 5 + 2.2 * Math.sin(x * 0.045) + 1.4 * Math.sin(x * 0.11 + 2);

    const size = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = clock.offsetWidth;
      h = clock.offsetHeight;
      canvas.width = (w + SIDE * 2) * d;
      canvas.height = (h + ABOVE + BELOW) * d;
      canvas.style.width = `${w + SIDE * 2}px`;
      canvas.style.height = `${h + ABOVE + BELOW}px`;
      g.setTransform(d, 0, 0, d, SIDE * d, ABOVE * d);
      const n = Math.ceil((w + 10) / STEP) + 1;
      if (n !== snow.length) snow = Array.from({ length: n }, (_, i) => snow[i] ?? DEEP * 0.6);
      draw();
    };

    const draw = () => {
      g.clearRect(-SIDE, -ABOVE, w + SIDE * 2, h + ABOVE + BELOW);
      const at = (i: number) => -5 + i * STEP;
      const top = (i: number) => 1 - snow[i] * shape(i);
      const end = snow.length - 1;
      const paint = g.createLinearGradient(0, -DEEP, 0, 8);
      paint.addColorStop(0, '#e2d8f2');
      paint.addColorStop(0.45, '#bfaedd');
      paint.addColorStop(1, '#8a78b4');
      g.fillStyle = paint;
      g.beginPath();
      g.moveTo(at(0), 3);
      for (let i = 0; i <= end; i++) g.lineTo(at(i), top(i));
      for (let i = end; i >= 0; i--) g.lineTo(at(i), 1 + drip(at(i)) * Math.min(1, shape(i)));
      g.closePath();
      g.fill();
      g.strokeStyle = '#f4eefb99';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 1; i < end; i++) g.lineTo(at(i), top(i) + 0.8);
      g.stroke();

      g.fillStyle = '#e6def4';
      for (const f of flakes) {
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, 7);
        g.fill();
      }
      for (const b of bits) {
        const low = Math.min(1, Math.max(0, (h + BELOW - b.y) / 60));
        g.globalAlpha = Math.max(0, Math.min(1, b.life * 1.6)) * low * (b.powder ? 0.2 : 0.95);
        if (b.powder) {
          g.drawImage(puff, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
          continue;
        }
        g.fillStyle = b.r > 2.4 ? '#c9badf' : '#e6def4';
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    };

    const depth = () => snow.reduce((a, b) => a + b, 0) / snow.length;

    const shake = () => {
      const t = performance.now();
      if (!playing || !seen || t - rested < 900 || depth() < THIN + 2.5) return;
      rested = t;
      clock.animate(
        [0, -4, 4, -3, 3, -1.5, 1, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 0.09}deg)` })),
        { duration: 460, easing: 'ease-out' },
      );
      for (let i = 0; i < snow.length; i++) {
        const loose = snow[i] - THIN * (0.5 + Math.random() * 0.6);
        if (loose <= 0) continue;
        const x = -5 + i * STEP;
        const out = (x / w - 0.5) * 70;
        const throwBit = (r: number, powder: boolean) =>
          bits.push({
            x: x + (Math.random() - 0.5) * 6,
            y: -Math.random() * snow[i],
            vx: out + (Math.random() - 0.5) * (powder ? 70 : 90),
            vy: powder ? -10 - Math.random() * 30 : -25 - Math.random() * 95,
            r,
            life: powder ? 0.7 + Math.random() * 0.6 : 1.3,
            powder,
          });
        throwBit(1.2 + Math.random() * loose * 0.24, false);
        if (i % 2) throwBit(0.7 + Math.random() * 1.3, false);
        if (i % 4 === 0) throwBit(10 + Math.random() * 14, true);
        snow[i] -= loose;
      }
      wake();
    };

    const step = (t: number) => {
      frame = 0;
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      for (let i = 0; i < snow.length; i++) snow[i] = Math.min(DEEP, snow[i] + ((DEEP - THIN) / FILL) * dt * (0.7 + Math.random() * 0.6));
      if (flakes.length < w / 26 && Math.random() < dt * 9) {
        flakes.push({ x: Math.random() * w, y: -ABOVE, v: 20 + Math.random() * 16, r: 0.8 + Math.random() * 1.1 });
      }
      flakes = flakes.filter((f) => {
        f.y += f.v * dt;
        f.x += Math.sin(f.y * 0.12 + f.v) * 7 * dt;
        const i = Math.min(snow.length - 1, Math.max(0, Math.round((f.x + 5) / STEP)));
        return f.y < 1 - snow[i] * shape(i);
      });
      bits = bits.filter((b) => {
        b.life -= dt;
        b.vy += (b.powder ? 50 : 400) * dt;
        b.vx *= 1 - dt * (b.powder ? 1.6 : 0.5);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.powder) b.r += 16 * dt;
        return b.life > 0 && b.y < h + BELOW;
      });
      draw();
      wake();
    };
    const wake = () => {
      if (!frame && playing && seen && !document.hidden) frame = requestAnimationFrame(step);
    };

    const onScroll = () => {
      scrolled += Math.abs(window.scrollY - scrollAt);
      scrollAt = window.scrollY;
      if (scrolled < 50) return;
      scrolled = 0;
      shake();
    };

    const sizes = new ResizeObserver(size);
    sizes.observe(clock);
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      wake();
    });
    view.observe(clock);
    size();
    clock.dataset.snow = '';
    clock.addEventListener('pointerenter', shake);
    clock.addEventListener('pointerdown', shake);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', wake);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      clock.removeEventListener('pointerenter', shake);
      clock.removeEventListener('pointerdown', shake);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', wake);
      delete clock.dataset.snow;
    };
  }, [playing]);

  return <canvas ref={ref} className="ny-clock-snow" aria-hidden="true" />;
}

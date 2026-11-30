// The Gala page's evening (#music): Paddle Faster plays throughout (Jeff, 2026-11-30:
// they replace the Blue Ridge Bakery Band, booked 2026-11-19),
// and photos of last December's gathering show the room (Jeff, 2026-11-20: promote
// the band and elevate the Gala). Sits directly under the hero.
//
// Facts come from the band's own Facebook page,
// https://www.facebook.com/paddlefasteracoustic/ ("Paddle Faster Acoustic": an acoustic
// duo, sometimes a trio, from the Hendersonville area; bluegrass, traditional country and
// Americana; harmony singing built around Karen's banjo, with Scott on guitar, electric
// guitar and mandolin). Re-check it before changing the copy.
// No photo yet: until Jeff supplies one (BAND_PHOTO), the frame holds a lettered Deco
// plate with the band's name. Don't take photos from their Facebook page without asking.

import { useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Sparkmark } from '../components/Sparkmark';

const BASE = import.meta.env.BASE_URL;
const BAND_NAME = 'Paddle Faster';
const BAND_URL = 'https://www.facebook.com/paddlefasteracoustic/';
const INSTRUMENTS = ['Banjo', 'Guitar', 'Mandolin', 'Harmony'];
// Set to { file, width, height, alt } (a WebP in public/assets/events/gala/band/) once
// Jeff has a photo the band is happy for us to use.
const BAND_PHOTO: { file: string; width: number; height: number; alt: string } | null = null;

// Last December: SparkPoint's 2025 holiday gathering (Jingle & Mingle, Dec 12, 2025),
// from the owner's edits on the NAS (Sparkpoint/Xmas Gala 25/Edits), exported as
// 800/1600 WebP pairs. Real guests, so the room the visitor would join, not stock travel.
// Laid out like prints dropped on a table: each has a spot and a tilt on wide
// screens (`d`: left %, top %, degrees) and on phones (`m`), overlapping a little
// but all mostly visible. Hovering, focusing or tapping a print lifts it, straightens
// it and brings it to the top of the pile, where it stays until another is picked up.
const LAST_DECEMBER = [
  { id: '05', d: [1, 5, -5], m: [0, 0, -4], alt: 'A full room at SparkPoint’s 2025 holiday gathering, guests at tables under string lights with a band playing by the Christmas tree.' },
  { id: '03', d: [33, 0, 3], m: [40, 10, 4], alt: 'Guests in holiday dress lined up for a group photo with Santa.' },
  { id: '08', d: [65, 7, -3], m: [1, 26, 3], alt: 'Two musicians, a singer with an acoustic guitar and a guitarist, playing under purple light.' },
  { id: '10', d: [5, 47, 4], m: [41, 39, -3], alt: 'Guests laughing together, one wearing a necklace of Christmas lights.' },
  { id: '11', d: [35, 42, -2], m: [2, 54, -2], alt: 'Friends greeting each other beside a decorated Christmas tree.' },
  { id: '04', d: [64, 50, 5], m: [40, 68, 4], alt: 'A guest smiling beside Santa.' },
];
const past = (id: string, width: number) => `${BASE}assets/events/gala/past/gala-2025-${id}-${width}.webp`;

export function GalaBand() {
  const reduceMotion = useReducedMotion();
  // The pile's stacking order, bottom to top; a picked-up print moves to the top.
  const [order, setOrder] = useState(() => LAST_DECEMBER.map((photo) => photo.id));
  const [picked, setPicked] = useState<string | null>(null);
  const lift = (id: string) => {
    setPicked(id);
    setOrder((current) => [...current.filter((item) => item !== id), id]);
  };
  const reveal = (delay = 0) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '-60px' },
          transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section id="music" className="gala-band" aria-labelledby="band-title">
      <div className="gala-shell gala-band-grid">
        <motion.figure className="gala-band-photo" {...reveal()}>
          <div className="gala-band-frame">
            {BAND_PHOTO ? (
              <img
                src={`${BASE}assets/events/gala/band/${BAND_PHOTO.file}`}
                width={BAND_PHOTO.width}
                height={BAND_PHOTO.height}
                loading="lazy"
                decoding="async"
                alt={BAND_PHOTO.alt}
              />
            ) : (
              <div className="gala-band-marquee" aria-hidden="true">
                <span className="gala-band-marquee-live">Live all evening</span>
                <span className="gala-band-marquee-name">
                  Paddle
                  <br />
                  Faster
                </span>
                <span className="gala-band-marquee-rule">
                  <i />
                  <Sparkmark size="16px" />
                  <i />
                </span>
                <span className="gala-band-marquee-kind">Bluegrass · Country · Americana</span>
              </div>
            )}
          </div>
          <figcaption className="gala-band-plate">
            <Sparkmark size="14px" />
            {BAND_NAME} · Hendersonville, NC
          </figcaption>
        </motion.figure>

        <div className="gala-band-copy">
          <motion.div className="gala-section-head" {...reveal(0.08)}>
            <h2 id="band-title">
              The soundtrack <em>is homegrown.</em>
            </h2>
          </motion.div>
          <motion.p className="gala-band-lede" {...reveal(0.14)}>
            Paddle Faster plays all evening: bluegrass, traditional country and Americana from an
            acoustic duo out of the Hendersonville area, built around Karen’s banjo and Scott’s
            guitar and mandolin.
          </motion.p>
          <motion.ul className="gala-band-instruments" aria-label="Instruments" {...reveal(0.2)}>
            {INSTRUMENTS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </motion.ul>
          <motion.p className="gala-band-harmony" {...reveal(0.24)}>
            With the close harmony singing they’re known for, and a good time guaranteed.
          </motion.p>
          <motion.a
            className="gala-band-link"
            href={BAND_URL}
            target="_blank"
            rel="noopener noreferrer"
            {...reveal(0.28)}
          >
            Meet the band <ArrowRight aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </motion.a>
        </div>
      </div>

      <div className="gala-shell gala-lastdec">
        <motion.p className="gala-lastdec-title" {...reveal()}>
          Last December, in the same spirit
          <span>SparkPoint’s 2025 holiday gathering</span>
        </motion.p>
        <ul className="gala-lastdec-pile">
          {LAST_DECEMBER.map((photo, index) => (
            <motion.li
              key={photo.id}
              className={picked === photo.id ? 'is-top' : undefined}
              style={
                {
                  '--x': `${photo.d[0]}%`,
                  '--y': `${photo.d[1]}%`,
                  '--r': `${photo.d[2]}deg`,
                  '--mx': `${photo.m[0]}%`,
                  '--my': `${photo.m[1]}%`,
                  '--mr': `${photo.m[2]}deg`,
                  zIndex: order.indexOf(photo.id) + 1,
                } as CSSProperties
              }
              {...reveal(0.06 * index)}
            >
              <button
                type="button"
                className="gala-lastdec-print"
                onMouseLeave={() => setPicked(null)}
                aria-label={`Bring to the top: ${photo.alt}`}
                onClick={() => lift(photo.id)}
                onMouseEnter={() => lift(photo.id)}
                onFocus={() => lift(photo.id)}
              >
              <img
                src={past(photo.id, 800)}
                srcSet={`${past(photo.id, 800)} 800w, ${past(photo.id, 1600)} 1600w`}
                sizes="(max-width: 700px) 60vw, 36vw"
                width={800}
                height={533}
                loading="lazy"
                decoding="async"
                alt=""
              />
              </button>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}

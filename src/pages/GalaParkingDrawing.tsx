// The parking drawing band (#parking-drawing), between the evening (GalaBand) and the
// routes: every paid ticket is an entry to win a reserved, signed space in the lot
// where SparkPoint runs downtown festival parking, at every event it parks in 2027. Data and rules: src/data/galaParkingDrawing.ts,
// which also holds the one switch that shows it. The sign is drawn in CSS and is
// decorative (aria-hidden); the copy beside it carries the meaning. The rules are a
// native <details>, so they work without JavaScript and with a keyboard.

import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { GALA_TICKETS_URL, GALA_TICKET_PRICE } from '../data/events';
import {
  PARKING_LOT,
  PARKING_RULES,
  PARKING_RULES_ANCHOR,
  SHOW_PARKING_DRAWING,
} from '../data/galaParkingDrawing';
import { Sparkmark } from '../components/Sparkmark';

export function GalaParkingDrawing() {
  const reduced = useReducedMotion();
  if (!SHOW_PARKING_DRAWING) return null;

  const reveal = reduced
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <section id={PARKING_RULES_ANCHOR} className="gala-parking" aria-labelledby="parking-title">
      <div className="gala-shell gala-parking-grid">
        <motion.div className="gala-parking-sign" aria-hidden="true" {...reveal}>
          <span className="gala-parking-sign-p">P</span>
          <span className="gala-parking-sign-reserved">Reserved</span>
          <span className="gala-parking-sign-rule">
            <Sparkmark variant="ink" size="14px" />
          </span>
          <span className="gala-parking-sign-name">Your name here</span>
          <span className="gala-parking-sign-year">Festival parking · 2027</span>
        </motion.div>

        <motion.div className="gala-parking-copy" {...reveal}>
          <h2 id="parking-title">
            A year of parking, <em>on us.</em>
          </h2>
          <p>
            Every paid Gala ticket enters you in a drawing for your own reserved parking space,
            with your name on the sign, in the {PARKING_LOT.short} lot at every downtown festival
            SparkPoint runs parking for in 2027: White Squirrel, July 4th, HalloweenFest, the
            Christmas Parade and more. We’ll draw the winner on stage on December 11, and you don’t need to be
            there to win.
          </p>
          <p>
            <strong>Already have your ticket? You’re already in:</strong> one entry for every
            ticket.
          </p>
          {GALA_TICKETS_URL ? (
            <div className="gala-actions">
              <a
                className="gala-button gala-button-gold"
                href={GALA_TICKETS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get tickets · ${GALA_TICKET_PRICE} <ArrowRight aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          ) : null}
          <details className="gala-parking-rules">
            <summary>
              <span>Official rules</span>
              <span className="gala-faq-mark" aria-hidden="true" />
            </summary>
            <ol>
              {PARKING_RULES.map((rule) => (
                <li key={rule.title}>
                  <strong>{rule.title}.</strong> {rule.text}
                </li>
              ))}
            </ol>
          </details>
        </motion.div>
      </div>
    </section>
  );
}

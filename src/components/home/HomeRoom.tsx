import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

// October 1, on one screen: the wall of cards people filled in at the end of the
// day, and what came of it. Nothing written on a card is quoted here: the cards
// name people and organizations, and each one needs its own yes first. The full
// day is on /rural-health-convening.
const wall = (width: 800 | 1600) =>
  `${import.meta.env.BASE_URL}assets/Rural%20Health/recap/highlights/action-cards-${width}.webp`;

export function HomeRoom() {
  return (
    <section aria-labelledby="home-room-heading" className="home-room px-6 py-16 md:py-20">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.3fr] lg:items-center lg:gap-16">
        <div>
          <h2 id="home-room-heading" className="home-display text-white">
            <span className="block" style={{ fontSize: 'clamp(6rem, min(13vw, 24vh), 12rem)', lineHeight: 0.85 }}>30</span>
            <span className="mt-4 block" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.9rem)', lineHeight: 1.08 }}>
              new groups came out of one day in the same room.
            </span>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-white">
            On October 1, 2026, rural health leaders from across Western North Carolina spent the
            day together in Brevard. Before they left, they wrote down what they would do next, and
            who they would do it with.
          </p>
          <Link to="/rural-health-convening" className="home-btn home-btn-white mt-8">
            See the whole day <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className="relative pb-32 sm:pb-16">
          <img
            src={wall(800)}
            srcSet={`${wall(800)} 800w, ${wall(1600)} 1600w`}
            sizes="(min-width: 1024px) 55vw, 100vw"
            alt="A hand-lettered “Connection to Action Cards” sign above rows of filled-in cards taped to a window"
            width={1600}
            height={1067}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-2xl"
          />
          {/* One more card for the wall, left blank for the reader. */}
          <Link to="/intake?intent=contact" className="home-card group">
            <span className="home-card-tape" aria-hidden="true" />
            <span className="home-card-ask">What would you do?</span>
            <span className="home-card-line" aria-hidden="true" />
            <span className="home-card-line" aria-hidden="true" />
            <span className="mt-3 inline-flex items-center gap-1.5 text-base font-bold underline decoration-2 underline-offset-4 group-hover:no-underline">
              Tell us <ArrowRight size={16} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

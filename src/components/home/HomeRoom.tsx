import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

// October 1, on one screen: three photos and where the day led. The full
// story, in many more photos, is on /rural-health-convening.
const src = (name: string, width: 800 | 1600) =>
  `${import.meta.env.BASE_URL}assets/Rural%20Health/recap/highlights/${name}-${width}.webp`;

const PHOTOS = [
  {
    name: 'morning-program',
    caption: 'A full house at Deerwoode Reserve.',
    alt: 'Seen from the back of the hall, a full room at round tables faces a speaker at the podium beneath wagon-wheel chandeliers',
    position: '50% 70%',
  },
  {
    name: 'every-connection-tent',
    caption: 'New introductions, under one tent.',
    alt: 'Attendees gather and talk under a SparkPoint tent whose banner reads “Every connection makes us stronger,” with the mountains behind them',
    position: '60% 60%',
  },
  {
    name: 'action-cards',
    caption: 'What they promised to do next, written down.',
    alt: 'A hand-lettered “Connection to Action Cards” sign above rows of filled-in cards taped to a window',
    position: '50% 30%',
  },
];

export function HomeRoom() {
  return (
    <section aria-labelledby="home-room-heading" className="home-room px-6 py-16 md:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-16">
          <h2 id="home-room-heading" className="home-h2 text-white">What one day in the same room can do</h2>
          <p className="text-lg leading-relaxed text-white">
            On October 1, 2026, rural health leaders from across Western North Carolina spent a day
            in Brevard. They worked through what getting care is like for a family here, using cards
            built from real stories we collected, blended and made anonymous. Then they wrote down
            what they would do about it.
          </p>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 md:mt-10 md:gap-6 lg:grid-cols-[1.5fr_1fr_1fr]">
          {PHOTOS.map((p, i) => (
            <li key={p.name} className={i === 0 ? 'col-span-2 lg:col-span-1' : undefined}>
              <figure>
                <div className="h-44 overflow-hidden rounded-2xl bg-[var(--home-pink-deep)] md:h-72 lg:h-[min(42vh,24rem)]">
                  <img
                    src={src(p.name, 800)}
                    srcSet={`${src(p.name, 800)} 800w, ${src(p.name, 1600)} 1600w`}
                    sizes="(min-width: 1024px) 40vw, 100vw"
                    alt={p.alt}
                    width={1600}
                    height={1066}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                    style={{ objectPosition: p.position }}
                  />
                </div>
                <figcaption className="mt-3 text-base font-semibold leading-snug text-white md:text-lg">{p.caption}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
        <Link to="/rural-health-convening" className="home-btn home-btn-white mt-9">
          See the whole day <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

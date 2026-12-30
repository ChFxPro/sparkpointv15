import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { STORY_COLLECTIONS } from '../data/storyCollections';

import storyWebp from '../assets/connection_happens/story1.webp';
import connectorsWebp from '../assets/commconn/imgs/comcon_group_elev-1200.webp';
import hub800 from '../assets/hub/hub-day-800.webp';
import hub1600 from '../assets/hub/hub-day-1600.webp';

// What SparkPoint is building now, on about one screen: the Resilience Hub
// leads, and the other three get one plain sentence and one link each. The rest
// of each story is on its own page.

// The simulator's name. It was briefly branded TrailHead (2026-10-15); the
// owner reverted it to the Rural Health Field Simulator on 2026-11-06.
const SIMULATOR_NAME = 'Rural Health Field Simulator';

const recapPhoto = (width: 800 | 1600) =>
  `${import.meta.env.BASE_URL}assets/Rural%20Health/recap/highlights/simulator-tablet-${width}.webp`;

const activeCollection = STORY_COLLECTIONS.find((c) => c.status === 'active');

type Program = {
  id: string;
  title: string;
  body: string;
  image: { src: string; srcSet?: string; alt: string; position?: string };
  link: { label: string; to: string };
  /** The program's own colour, on its edge. */
  tone: string;
};

const PROGRAMS: Program[] = [
  {
    id: 'storylab',
    title: 'StoryLab',
    body: 'We gather residents’ stories, one question at a time, and take what we hear to the people who can act on it.',
    image: {
      src: storyWebp,
      alt: 'A resident tells her story on camera, seen both in the room behind and on the recording monitor in front.',
      // The storyteller herself sits behind the monitor at the top left; keep her in frame.
      position: '0% 30%',
    },
    link: activeCollection
      ? { label: 'Share your story', to: `/stories/collections/${activeCollection.id}` }
      : { label: 'About StoryLab', to: '/programs/storylab' },
    tone: '#9E509F',
  },
  {
    id: 'community-connectors',
    title: 'Community Connectors',
    body: 'Neighbors people already trust, trained and equipped to help their communities get ready for hard days and recover from them.',
    image: { src: connectorsWebp, alt: 'Community Connectors gathered around long tables, talking in small groups.', position: '50% 40%' },
    link: { label: 'Meet the Connectors', to: '/community-connectors' },
    tone: '#F15F48',
  },
  {
    id: 'simulator',
    title: SIMULATOR_NAME,
    body: 'A group session where you follow one family through the health system, and see where it lets them down.',
    image: {
      src: recapPhoto(800),
      srcSet: `${recapPhoto(800)} 800w, ${recapPhoto(1600)} 1600w`,
      alt: 'A small group gathers around a tablet as one participant points to the screen, working through the simulator.',
    },
    link: { label: 'Bring it to your group', to: '/intake?intent=partner' },
    tone: '#2F4A3C',
  },
];

function HubCard() {
  return (
    <article
      id="program-resilience-hub"
      aria-labelledby="program-resilience-hub-title"
      className="home-program relative flex scroll-mt-28 flex-col overflow-hidden lg:min-h-[33rem] rounded-[1.75rem] text-white"
      style={{ backgroundColor: '#7a2a20' }}
    >
      <div className="relative h-52 flex-none overflow-hidden sm:h-72 lg:h-auto lg:flex-1">
        <img
          src={hub800}
          srcSet={`${hub800} 800w, ${hub1600} 1600w`}
          sizes="(min-width: 1024px) 50vw, 100vw"
          alt="A drawing of the planned Resilience Hub: a brick storefront with its sign over the entrance."
          loading="lazy"
          decoding="async"
          className="home-program-photo absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: '70% 55%' }}
        />
      </div>
      <div className="p-6 md:p-8">
        <h3 id="program-resilience-hub-title" className="text-[1.9rem] font-extrabold leading-[1.08] tracking-[-0.01em] md:text-[2.4rem]">
          The Resilience Hub
        </h3>
        <p className="mt-3 max-w-xl text-lg leading-relaxed">
          A shared front door at 94 S. Caldwell Street in Brevard, where neighbors, nonprofits, and
          partners will meet, learn, and find help. Construction will cost about $415,000, and
          we&rsquo;re raising the last of the funds now. Help us turn the lights on.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link
            to="/donations"
            className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-full bg-white px-6 text-base font-bold text-[#7a2a20] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#7a2a20]"
          >
            Help build the Hub <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            to="/resilience-hub"
            className="inline-flex min-h-[44px] items-center rounded text-base font-bold underline decoration-current/50 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            See the plans
          </Link>
        </div>
        <p className="mt-3 text-sm text-white/85">Conceptual rendering. Final design may change.</p>
      </div>
    </article>
  );
}

function ProgramCard({ program: p }: { program: Program }) {
  return (
    <article
      id={`program-${p.id}`}
      aria-labelledby={`program-${p.id}-title`}
      className="home-program relative grid scroll-mt-28 overflow-hidden rounded-[1.25rem] bg-[var(--home-mist)] sm:grid-cols-[13rem_minmax(0,1fr)] lg:flex-1"
    >
      <div className="relative h-44 overflow-hidden sm:h-full">
        <img
          src={p.image.src}
          srcSet={p.image.srcSet}
          sizes="(min-width: 640px) 13rem, 100vw"
          alt={p.image.alt}
          loading="lazy"
          decoding="async"
          className="home-program-photo absolute inset-0 h-full w-full object-cover"
          style={p.image.position ? { objectPosition: p.image.position } : undefined}
        />
      </div>
      <div className="flex flex-col justify-center px-5 py-4 md:px-6">
        <h3 id={`program-${p.id}-title`} className="flex items-center gap-2.5 text-xl font-extrabold leading-tight text-[var(--home-ink)]">
          <span className="h-3 w-3 flex-none rounded-full" style={{ backgroundColor: p.tone }} aria-hidden="true" />
          {p.title}
        </h3>
        <p className="mt-2 text-base leading-relaxed text-[var(--home-muted)]">{p.body}</p>
        <Link to={p.link.to} className="home-link mt-1 inline-flex min-h-[44px] items-center gap-1.5 self-start text-base font-bold text-[var(--home-pink-deep)]">
          {p.link.label} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function ConnectionSection() {
  return (
    <section id="what-we-do" aria-labelledby="what-we-do-heading" className="relative scroll-mt-20 bg-white px-6 py-16 md:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-2 md:mb-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <h2 id="what-we-do-heading" className="home-h2 text-[var(--home-ink)]">From a story to a front door</h2>
          <Link to="/programs" className="home-link inline-flex min-h-[44px] flex-none items-center gap-1.5 text-lg font-bold text-[var(--home-pink-deep)]">
            All programs <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
          <HubCard />
          <div className="flex flex-col gap-5">
            {PROGRAMS.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

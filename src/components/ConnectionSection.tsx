import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { STORY_COLLECTIONS } from '../data/storyCollections';

import { GATHERINGS } from './home/gatherings';
import connectorsWebp from '../assets/commconn/imgs/comcon_group_elev-1200.webp';
// The close crop of the drawing (800 / 1600). The 1280 / 2400 files are framed wider: don't mix them.
import hub800 from '../assets/hub/hub-day-800.webp';
import hub1600 from '../assets/hub/hub-day-1600.webp';

// The Resilience Hub gets a full-width moment of its own; then the three programs
// already running get a photo, one plain sentence and one link each. The rest of
// each story is on its own page.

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
};

const PROGRAMS: Program[] = [
  {
    id: 'storylab',
    title: 'StoryLab',
    body: 'We gather residents’ stories, one question at a time, and take what we hear to the people who can act on it.',
    image: {
      ...GATHERINGS.mural,
      alt: 'A storyteller is interviewed on camera outdoors, in front of a mural that reads “I get by with a little help from my friends.”',
      position: '45% 50%',
    },
    link: activeCollection
      ? { label: 'Share your story', to: `/stories/collections/${activeCollection.id}` }
      : { label: 'About StoryLab', to: '/programs/storylab' },
  },
  {
    id: 'community-connectors',
    title: 'Community Connectors',
    body: 'Neighbors people already trust, trained and equipped to help their communities get ready for hard days and recover from them.',
    image: { src: connectorsWebp, alt: 'Community Connectors gathered around long tables, talking in small groups.', position: '50% 40%' },
    link: { label: 'Meet the Connectors', to: '/community-connectors' },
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
  },
];

function HubMoment() {
  return (
    <section
      id="program-resilience-hub"
      aria-labelledby="program-resilience-hub-title"
      className="relative scroll-mt-20 overflow-hidden bg-[#7a2a20] text-white lg:flex lg:min-h-[min(88svh,56rem)] lg:items-end lg:px-6 lg:py-14"
    >
      <img
        src={hub1600}
        srcSet={`${hub800} 800w, ${hub1600} 1600w`}
        sizes="100vw"
        alt="A drawing of the planned Resilience Hub: a brick building with the SparkPoint sign over its front doors."
        width={1600}
        height={941}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full lg:absolute lg:inset-0 lg:h-full lg:object-cover"
        style={{ objectPosition: '100% 40%' }}
      />
      <div className="relative w-full lg:mx-auto lg:max-w-7xl">
        <div className="px-6 py-9 lg:max-w-[31rem] lg:rounded-[1.75rem] lg:bg-[#7a2a20] lg:p-9">
          <h2 id="program-resilience-hub-title" className="home-h2">We&rsquo;re building a front door.</h2>
          <p className="mt-4 text-lg leading-relaxed">
            The Resilience Hub, at 94 S. Caldwell Street in Brevard, is where neighbors, nonprofits,
            and partners will meet, learn, and find help. Construction will cost about $415,000, and
            we&rsquo;re raising the last of the funds now. Help us turn the lights on.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link to="/donations" className="home-btn bg-white text-[#7a2a20] hover:bg-white/90">
              Help build the Hub <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link
              to="/resilience-hub"
              className="inline-flex min-h-[44px] items-center rounded text-base font-bold underline decoration-current/50 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              See the plans
            </Link>
          </div>
          <p className="mt-4 text-sm text-white/85">Conceptual rendering. Final design may change.</p>
        </div>
      </div>
    </section>
  );
}

function ProgramItem({ program: p }: { program: Program }) {
  return (
    <article id={`program-${p.id}`} aria-labelledby={`program-${p.id}-title`} className="home-program flex scroll-mt-28 flex-col">
      <div className="aspect-[3/2] overflow-hidden rounded-2xl bg-[var(--home-mist)]">
        <img
          src={p.image.src}
          srcSet={p.image.srcSet}
          sizes="(min-width: 768px) 33vw, 100vw"
          alt={p.image.alt}
          loading="lazy"
          decoding="async"
          className="home-program-photo h-full w-full object-cover"
          style={p.image.position ? { objectPosition: p.image.position } : undefined}
        />
      </div>
      <h3 id={`program-${p.id}-title`} className="mt-5 text-2xl font-extrabold leading-tight tracking-[-0.01em] text-[var(--home-ink)]">{p.title}</h3>
      <p className="mt-2 text-lg leading-relaxed text-[var(--home-muted)]">{p.body}</p>
      <Link to={p.link.to} className="home-link mt-2 inline-flex min-h-[44px] items-center gap-1.5 self-start text-lg font-bold text-[var(--home-pink-deep)]">
        {p.link.label} <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </article>
  );
}

export function ConnectionSection() {
  return (
    <div id="what-we-do" className="scroll-mt-20">
      <HubMoment />
      <section aria-labelledby="programs-heading" className="relative bg-white px-6 py-16 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-col gap-2 md:mb-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <h2 id="programs-heading" className="home-h2 text-[var(--home-ink)]">Already under way.</h2>
            <Link to="/programs" className="home-link inline-flex min-h-[44px] flex-none items-center gap-1.5 text-lg font-bold text-[var(--home-pink-deep)]">
              All programs <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-10 md:grid-cols-3 md:gap-8">
            {PROGRAMS.map((p) => (
              <ProgramItem key={p.id} program={p} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

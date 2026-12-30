import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { IMPACT_2025 } from '../data/impact2025';
import { DotField } from './home/DotField';

const numberFormat = new Intl.NumberFormat('en-US');

// The homepage proof band: one honest number in context and one still
// quote from a partner. The full 2025 breakdown lives on /impact.
export function ImpactSection() {
  return (
    <section
      id="impact"
      aria-labelledby="impact-heading"
      className="relative overflow-hidden px-6 py-16 md:py-20"
      style={{ backgroundColor: '#2A1430' }}
    >
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <div>
            <h2 id="impact-heading" className="home-h2 mb-6 text-white">
              People keep showing up.
            </h2>
            <p
              className="text-white"
              style={{ fontFamily: '"Manrope", sans-serif', fontSize: 'clamp(4rem, 10vw, 6.5rem)', fontWeight: 800, lineHeight: 0.95, letterSpacing: '-0.04em' }}
            >
              {numberFormat.format(IMPACT_2025.attendanceTotalRecordedMinimum)}
            </p>
            <p className="mt-4 max-w-md text-2xl font-semibold leading-snug text-white">
              times neighbors came to a SparkPoint gathering in 2025.
            </p>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/75">
              {IMPACT_2025.eventsLogged} events, in a county of about 33,000 people.{' '}
              {IMPACT_2025.eventsMissingAttendance} of them had no headcount, so the real number is higher.
            </p>
            <Link
              to="/impact"
              className="mt-8 inline-flex min-h-[44px] items-center gap-2 text-base font-bold text-white underline underline-offset-4 hover:text-[#FDB515]"
            >
              See the full 2025 impact <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          <figure className="hidden sm:block">
            <DotField total={IMPACT_2025.attendanceTotalRecordedMinimum} />
            <figcaption className="mt-4 flex items-center gap-2 text-sm text-white/75">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FDB515]" aria-hidden="true" />
              Each dot is 10 times someone showed up.
            </figcaption>
          </figure>
        </div>

        <figure className="mt-12 border-t border-white/15 pt-10 lg:flex lg:items-end lg:justify-between lg:gap-16">
          <blockquote className="max-w-4xl text-xl font-semibold leading-snug text-white md:text-3xl" style={{ textWrap: 'pretty' }}>
            &ldquo;This group is one of our favorites. They put feet in motion to back up their
            words, all with the hope of building our community up.&rdquo;
          </blockquote>
          <figcaption className="mt-4 flex-none text-base text-white/80 lg:mt-0">
            <span className="font-bold text-white">Dan Courtine</span>, founder of Jameson&rsquo;s Joy
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

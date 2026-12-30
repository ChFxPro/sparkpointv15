'use client';

import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { conveningPhotoSrcSet, conveningPhotoUrl } from '../lib/conveningPhotos';
import { Sparkmark } from './Sparkmark';

// The homepage's closing ask: one primary action (give), one secondary (time).
export function CTAFinal() {
  return (
    <section
      id="cta"
      aria-labelledby="cta-heading"
      className="relative overflow-hidden px-6 py-16 md:py-20"
      style={{ backgroundColor: 'var(--home-gold, #FDB515)', color: 'var(--home-plum, #2A1430)' }}
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="relative mx-auto w-full aspect-[3/2] overflow-hidden rounded-[2rem] bg-[var(--home-plum)] lg:aspect-square lg:max-h-[32rem]">
          <img
            src={conveningPhotoUrl('238')}
            srcSet={conveningPhotoSrcSet('238')}
            sizes="(min-width: 1024px) 40vw, 28rem"
            alt="Attendees talk in Adirondack chairs around a fire pit at a SparkPoint gathering"
            width={960}
            height={640}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: '45% 55%' }}
          />
        </div>

        <div>
          <Sparkmark size="3rem" variant="ink" className="mb-6 text-[var(--home-pink-deep)]" />
          <h2 id="cta-heading" className="home-display" style={{ fontSize: 'clamp(3rem, 6.5vw, 5.5rem)' }}>
            Pull up a chair.
          </h2>
          <p className="mt-6 max-w-xl text-lg font-medium leading-relaxed md:text-xl">
            Your gift sets the table: the gatherings, the listening, the follow-through. Right now,
            it also helps us turn the lights on at the Resilience Hub, where neighbors will connect
            with each other and with help.
          </p>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <Link
              to="/donations"
              className="group inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full px-9 py-4 text-lg font-bold text-white transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2A1430]/40"
              style={{ backgroundColor: 'var(--home-plum, #2A1430)' }}
            >
              Donate to SparkPoint
              <ArrowUpRight size={20} aria-hidden="true" className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/get-involved"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 text-lg font-bold underline decoration-2 underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2A1430]/40 sm:justify-start"
            >
              Volunteer or partner with us <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-6 max-w-xl text-base font-medium leading-relaxed">
            Donations are handled on our secure giving page. SparkPoint is the public name of
            Sustainable Health for All, a 501(c)(3) nonprofit, EIN 84-4042532.
          </p>
          <p className="mt-2 text-base font-medium">
            Questions? Write to{' '}
            <a href="mailto:info@yoursparkpoint.org" className="inline-flex min-h-[44px] items-center font-bold underline decoration-2 underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2A1430]/40">
              info@yoursparkpoint.org
            </a>
          </p>
        </div>
      </div>

      {/* Contact anchor */}
      <div id="contact" className="absolute bottom-0 left-0 h-1 w-full" />
    </section>
  );
}

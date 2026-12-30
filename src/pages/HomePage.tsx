import { lazy, Suspense, useRef } from 'react';
import '../components/home/home.css';
import { HomeHero } from '../components/home/HomeHero';
import { NewYearHero } from '../components/home/newYear/NewYearHero';
import { useNewYearHeroOn } from '../components/home/newYear/clock';
import { HomeRoom } from '../components/home/HomeRoom';
import { HomeBackdrop } from '../components/home/HomeBackdrop';
import { HomeMentions } from '../components/home/HomeMentions';
import { HomePartners } from '../components/home/HomePartners';
import { HomeDoors } from '../components/HomeDoors';
import { ConnectionSection } from '../components/ConnectionSection';
import { ImpactSection } from '../components/ImpactSection';
import { CTAFinal } from '../components/CTAFinal';
import { SEOHead } from '../components/SEOHead';
import { BackPorchBand } from '../components/backporch/BackPorchBand';
import { useHeroHandoff } from '../components/home/useHeroHandoff';

// Private previews only: a strip that jumps the New Year hero's clock.
const NewYearPreview = import.meta.env.VITE_NEW_YEAR_PREVIEW === '1'
  ? lazy(() => import('../components/home/newYear/NewYearPreview'))
  : null;

// "In the same room": who we are, what's coming up, the four ways in, the
// programs (the Hub first), whether it works, one day in one room, home and the
// partners, who's talking about it, then pull up a chair. Each section fits
// about one laptop screen and none of them pins the page. The county photo sits
// still behind the hero and the mentions. Styles live in components/home/home.css.
export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  // Temporary: the New Year hero, by date. The switch is in src/data/newYearHero.ts.
  const newYear = useNewYearHeroOn();
  useHeroHandoff(root, newYear);
  return (
    <div className="home" ref={root}>
      <SEOHead
        title="SparkPoint | Building Connection Across Western North Carolina"
        description="SparkPoint builds community connection and resilience in Transylvania County and Western North Carolina through stories, programs, and local collaboration."
        path="/"
        keywords={[
          'community connection',
          'Western North Carolina nonprofit',
          'community resilience',
          'Transylvania County collaboration',
          'SparkPoint',
        ]}
      />

      <HomeBackdrop />
      {newYear ? <NewYearHero /> : <HomeHero />}
      {/* Right after the hero, always: the band's porch view is the hero's bottom edge,
          rising over it as the page scrolls (useHeroHandoff). Nothing goes between them. */}
      <BackPorchBand edge />
      <HomeDoors />
      <ConnectionSection />
      <ImpactSection />
      <HomeRoom />
      <HomePartners />
      <HomeMentions />
      <CTAFinal />
      {NewYearPreview && <Suspense fallback={null}><NewYearPreview /></Suspense>}
    </div>
  );
}

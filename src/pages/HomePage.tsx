import { lazy, Suspense, useRef } from 'react';
import '../components/home/home.css';
import { HomeHero } from '../components/home/HomeHero';
import { NewYearHero } from '../components/home/newYear/NewYearHero';
import { useNewYearHeroOn } from '../components/home/newYear/clock';
import { HomeRoomStory } from '../components/home/HomeRoomStory';
import { HomeBackdrop } from '../components/home/HomeBackdrop';
import { HomeRegion } from '../components/home/HomeRegion';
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

// "In the same room": arrive among real faces, see what's happening on the
// BackPorch, choose a door, zoom from home out to the region, see the programs,
// walk through a gathering, trust it (the number, then the partners),
// watch the word travel outward from Brevard, then pull
// up a chair. The county photo is pinned behind it all. What's featured is
// whatever is pinned on the BackPorch; styles live in components/home/home.css.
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
      {/* The BackPorch: SparkPoint's own feed and what the homepage features (its pinned
          posts). Full width, it is the hero's bottom edge, rising over it as the page scrolls. */}
      <BackPorchBand edge />
      <HomeDoors />
      <HomeRegion />
      <ConnectionSection />
      <HomeRoomStory />
      <ImpactSection />
      <HomePartners />
      <HomeMentions />
      <CTAFinal />
      {NewYearPreview && <Suspense fallback={null}><NewYearPreview /></Suspense>}
    </div>
  );
}

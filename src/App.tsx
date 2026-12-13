import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router';
import { useEffect, lazy, Suspense } from 'react';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { HelmetProvider } from 'react-helmet-async';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { StructuredData } from './components/StructuredData';
import { ExternalRedirect } from './components/ExternalRedirect';
import { TicketRedirect } from './components/TicketRedirect';
import { HomePage } from './pages/HomePage';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { MotionConfig } from 'motion/react';
import { ShortLinkRedirect } from './components/backporch/ShortLinkRedirect';

const MissionPage = lazy(() =>
  import('./pages/MissionPage').then((module) => ({ default: module.MissionPage }))
);
const StoriesPage = lazy(() =>
  import('./pages/StoriesPage').then((module) => ({ default: module.StoriesPage }))
);
const EventsPage = lazy(() => import('./pages/EventsPage'));
const ThriveAtFivePage = lazy(() => import('./pages/ThriveAtFivePage'));
const GalaPage = lazy(() => import('./pages/GalaPage'));
const GalaJoinMePage = lazy(() => import('./pages/GalaJoinMePage'));
const StoryCategoryPage = lazy(() =>
  import('./pages/StoryCategoryPage').then((module) => ({ default: module.StoryCategoryPage }))
);
const StoryCollectionsPage = lazy(() => import('./pages/StoryCollectionsPage'));
const StoryCollectionDetailPage = lazy(() => import('./pages/StoryCollectionDetailPage'));
const StoryArticlePage = lazy(() =>
  import('./pages/StoryArticlePage').then((module) => ({ default: module.StoryArticlePage }))
);
const ImpactPage = lazy(() =>
  import('./pages/ImpactPage').then((module) => ({ default: module.ImpactPage }))
);
const GetInvolvedPage = lazy(() =>
  import('./pages/GetInvolvedPage').then((module) => ({ default: module.GetInvolvedPage }))
);
const ProgramsPage = lazy(() => import('./pages/programs/ProgramsPage'));
const PurposeWorkshopsPage = lazy(() => import('./pages/programs/PurposeWorkshopsPage'));
const ProgramDetailRoute = lazy(() => import('./pages/programs/ProgramDetailRoute'));
const CommunityConnectorsPage = lazy(() =>
  import('./pages/CommunityConnectorsPage').then((module) => ({ default: module.CommunityConnectorsPage }))
);
const SponsorsPage = lazy(() =>
  import('./pages/SponsorsPage').then((module) => ({ default: module.SponsorsPage }))
);
const ResilienceHubPage = lazy(() =>
  import('./pages/ResilienceHubPage').then((module) => ({ default: module.ResilienceHubPage }))
);
const DirectoryPage = lazy(() =>
  import('./pages/DirectoryPage').then((module) => ({ default: module.DirectoryPage }))
);
const DirectoryEntryPage = lazy(() =>
  import('./pages/DirectoryEntryPage').then((module) => ({ default: module.DirectoryEntryPage }))
);
// NewsMediaPage retired — /news-media now redirects to /press (the Newsroom).
const PressPortalPage = lazy(() =>
  import('./pages/press/PressPortalPage').then((module) => ({ default: module.PressPortalPage }))
);
const PressReleasePage = lazy(() =>
  import('./pages/press/PressReleasePage').then((module) => ({ default: module.PressReleasePage }))
);
const BrandKitPage = lazy(() =>
  import('./pages/press/BrandKitPage').then((module) => ({ default: module.BrandKitPage }))
);
const OrganizationBackgroundPage = lazy(() =>
  import('./pages/press/OrganizationBackgroundPage').then((module) => ({ default: module.OrganizationBackgroundPage }))
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((module) => ({ default: module.AboutPage }))
);
const IntakePage = lazy(() =>
  import('./pages/IntakePage').then((module) => ({ default: module.IntakePage }))
);
const TrustPage = lazy(() =>
  import('./pages/TrustPage').then((module) => ({ default: module.TrustPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage }))
);
const KnowYourNumbersPage = lazy(() =>
  import('./pages/KnowYourNumbersPage').then((module) => ({ default: module.KnowYourNumbersPage }))
);
const RuralHealthConveningPage = lazy(() => import('./pages/RuralHealthConveningPage'));
const RuralHealthPhotoSharePage = lazy(() => import('./pages/RuralHealthPhotoSharePage'));
const CollabLabMediaPage = lazy(() => import('./pages/CollabLabMediaPage'));
const CollabLabBrollPage = lazy(() => import('./pages/CollabLabBrollPage'));
const InternalStatusPage = lazy(() => import('./pages/InternalStatusPage'));
const InternalLoginPage = lazy(() => import('./pages/InternalLoginPage'));
const InternalPortalPage = lazy(() => import('./pages/InternalPortalPage'));
const InternalPortalDemoPage = lazy(() =>
  import('./pages/InternalPortalPage').then((m) => ({ default: m.InternalPortalDemoPage })),
);
const InternalReportsHomePage = lazy(() => import('./pages/InternalReportsHomePage'));
const InternalReportDashboardPage = lazy(() => import('./pages/InternalReportDashboardPage'));
const BackPorchPage = lazy(() => import('./pages/backporch/BackPorchPage'));
const BackPorchPostPage = lazy(() => import('./pages/backporch/BackPorchPostPage'));
const InternalBackPorchPage = lazy(() => import('./pages/backporch/InternalBackPorchPage'));
const InternalLabPage = lazy(() => import('./pages/backporch/InternalLabPage'));
// Local demos of the editor and lab bench (sample posts, no sign-in, nothing saved).
// Only routed when running the dev server; `import.meta.env.DEV` is false in every build.
const InternalBackPorchDemoPage = lazy(() =>
  import('./pages/backporch/InternalBackPorchPage').then((m) => ({ default: m.InternalBackPorchDemoPage })),
);
const InternalLabDemoPage = lazy(() =>
  import('./pages/backporch/InternalLabPage').then((m) => ({ default: m.InternalLabDemoPage })),
);
// The event kit's preview of any event source (events/<id>/event.json). Dev server
// only: behind the DEV check the import is dropped from every build, so test events
// never ship.
const EventKitPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/EventKitPreviewPage')) : null;
const CommunityChampionsArticle = lazy(() => import('./pages/CommunityChampionsArticle'));
const HeleneOneYearArticle = lazy(() => import('./pages/HeleneOneYearArticle'));
const HEALTHCARE_STORY_FORM_URL =
  'https://sparkconnection.org/wp-content/plugins/narrafirma/webapp/survey.html#project=Rural%20Health&survey=Rural%20Health%20Care%20Access';

// GitHub Pages SPA redirect handler
// This restores the original path after the 404.html redirect
(function(l) {
  if (l.search[1] === '/' ) {
    var decoded = l.search.slice(1).split('&').map(function(s) { 
      return s.replace(/~and~/g, '&')
    }).join('?');
    window.history.replaceState(null, null,
        l.pathname.slice(0, -1) + decoded + l.hash
    );
  }
}(window.location));

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    document.documentElement.lang = 'en';
    // A link into a section (e.g. the homepage card's /rural-health-convening#post-convening)
    // lands on that section, not the top. Route pages are lazy, so watch for the target to
    // mount (up to 10 s); if it never appears, the page simply stays at the top.
    window.scrollTo(0, 0);
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed escape (e.g. "#%") — look the raw fragment up instead.
    }
    if (!id) return;
    const seek = () => {
      const target = document.getElementById(id);
      if (target) target.scrollIntoView();
      return Boolean(target);
    };
    if (seek()) return;
    const observer = new MutationObserver(() => {
      if (seek()) stop();
    });
    const timer = window.setTimeout(() => stop(), 10000);
    function stop() {
      observer.disconnect();
      window.clearTimeout(timer);
    }
    observer.observe(document.body, { childList: true, subtree: true });
    return stop;
  }, [pathname]); // Not keyed on hash: an in-page hash change is the browser's (or the page's) job.

  return null;
}

function RouteLoading() {
  return (
    <div className="px-6 py-20 text-center text-slate-500" role="status" aria-live="polite">
      Loading page...
    </div>
  );
}

// Flagship program routes that render as immersive, chromeless landing pages.
// These skip the site-wide <Header /> and wrapping <main> so the program's own
// hero can occupy the full viewport without colliding with site chrome.
const CHROMELESS_PATH_PREFIXES = ['/programs/purpose-workshops', '/rural-health-convening', '/collaboration-lab', '/internal', '/events/sparkpoint-gala/join-me'];
const CUSTOM_FOOTER_PATH_PREFIXES = ['/rural-health-convening', '/collaboration-lab', '/internal', '/events/sparkpoint-gala/join-me'];

function isChromelessPath(pathname: string): boolean {
  return CHROMELESS_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/')
  );
}

function AppContent() {
  const location = useLocation();
  const chromeless = isChromelessPath(location.pathname);
  const customFooter = CUSTOM_FOOTER_PATH_PREFIXES.some(
    (prefix) => location.pathname === prefix || location.pathname.startsWith(prefix + '/')
  );

  const routes = (
    <RouteErrorBoundary resetKey={location.pathname}>
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/mission" element={<MissionPage />} />
        <Route path="/stories" element={<StoriesPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/thrive-at-five" element={<ThriveAtFivePage />} />
        <Route path="/events/sparkpoint-gala" element={<GalaPage />} />
        <Route path="/events/sparkpoint-gala/join-me" element={<GalaJoinMePage />} />
        <Route path="/stories/collections" element={<StoryCollectionsPage />} />
        <Route path="/stories/collections/:id" element={<StoryCollectionDetailPage />} />
        <Route path="/stories/:categoryId" element={<StoryCategoryPage />} />
        <Route path="/stories/:categoryId/:slug" element={<StoryArticlePage />} />
        <Route path="/impact" element={<ImpactPage />} />
        <Route path="/home-impact" element={<Navigate to="/impact" replace />} />
        <Route path="/programs" element={<ProgramsPage />} />
        <Route path="/programs/purpose-workshops" element={<PurposeWorkshopsPage />} />
        {/* Legacy Squarespace-era program URLs, retained as redirects for old backlinks/bookmarks. */}
        <Route path="/sparkpurpose" element={<Navigate to="/programs/purpose-workshops" replace />} />
        <Route path="/leadership-wellbeing" element={<Navigate to="/programs/leadership-well-being" replace />} />
        <Route
          path="/voice-of-the-students"
          element={<Navigate to="/programs/voice-of-the-students-youth-leadership" replace />}
        />
        <Route
          path="/workforce-wellbeing"
          element={<Navigate to="/programs/connected-leadership-culture" replace />}
        />
        <Route
          path="/wellness-rooted-in-connection"
          element={<Navigate to="/programs/wellness-rooted-in-connection-collaborative-trcn" replace />}
        />
        <Route
          path="/wellnessrootedinconnection"
          element={<Navigate to="/programs/wellness-rooted-in-connection-collaborative-trcn" replace />}
        />
        <Route
          path="/trauma-resilient-communities-partnership"
          element={<Navigate to="/programs/wellness-rooted-in-connection-collaborative-trcn" replace />}
        />
        <Route path="/supported" element={<Navigate to="/programs" replace />} />
        <Route path="/programs/:slug" element={<ProgramDetailRoute />} />
        <Route path="/community-connectors" element={<CommunityConnectorsPage />} />
        <Route path="/commconn" element={<Navigate to="/community-connectors" replace />} />
        <Route path="/community-connections" element={<Navigate to="/community-connectors" replace />} />
        <Route path="/partners" element={<SponsorsPage />} />
        <Route path="/sponsors" element={<Navigate to="/partners" replace />} />
        <Route path="/pcr_collab" element={<Navigate to="/events/thrive-at-five" replace />} />
        <Route path="/gala" element={<Navigate to="/events/sparkpoint-gala" replace />} />
        <Route path="/resiliency-hub" element={<Navigate to="/resilience-hub" replace />} />
        <Route path="/resilience-hub" element={<ResilienceHubPage />} />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/directory/:id" element={<DirectoryEntryPage />} />
        <Route path="/news-media" element={<Navigate to="/press" replace />} />
        <Route path="/newsroom" element={<Navigate to="/press" replace />} />
        <Route path="/media" element={<Navigate to="/press" replace />} />
        <Route path="/press" element={<PressPortalPage />} />
        <Route path="/brand-kit" element={<BrandKitPage />} />
        <Route path="/organization-background" element={<OrganizationBackgroundPage />} />
        <Route path="/press/:slug" element={<PressReleasePage />} />
        <Route path="/get-involved" element={<GetInvolvedPage />} />
        <Route path="/volunteer" element={<Navigate to="/intake?intent=volunteer" replace />} />
        <Route path="/partner" element={<Navigate to="/intake?intent=partner" replace />} />
        <Route path="/contact" element={<Navigate to="/intake?intent=contact" replace />} />
        <Route path="/intake" element={<IntakePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/about-us" element={<Navigate to="/about" replace />} />
        <Route path="/community-champions/helene-one-year" element={<CommunityChampionsArticle />} />
        <Route path="/stories/community-champions/helene-anniversary" element={<HeleneOneYearArticle />} />
        {/* Duplicate of the story above — consolidated onto the community-champions URL. */}
        <Route
          path="/stories/disaster-recovery/helene-one-year"
          element={<Navigate to="/stories/community-champions/helene-anniversary" replace />}
        />
        <Route
          path="/helene-one-year-of-healing"
          element={<Navigate to="/stories/community-champions/helene-anniversary" replace />}
        />
        <Route path="/trust" element={<TrustPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/resources/know-your-numbers" element={<KnowYourNumbersPage />} />
        <Route path="/cognitivehealthresources" element={<Navigate to="/resources/know-your-numbers" replace />} />
        <Route path="/rural-health-convening" element={<RuralHealthConveningPage />} />
        {/* Unlisted photo-share page: reached by direct link only (see the page header). */}
        <Route path="/rural-health-convening/photos" element={<RuralHealthPhotoSharePage />} />
        {/* Photo + video page for the Oct 23 Collaboration Lab; its Events entry links here. */}
        <Route path="/collaboration-lab/media" element={<CollabLabMediaPage />} />
        {/* Its b-roll downloads, for editors (mainly PHF's): also direct link only. */}
        <Route path="/collaboration-lab/media/b-roll" element={<CollabLabBrollPage />} />
        <Route path="/backporch" element={<BackPorchPage />} />
        <Route path="/backporch/:slug" element={<BackPorchPostPage />} />
        <Route path="/back-porch" element={<Navigate to="/backporch" replace />} />
        {/* Short addresses for flyers, QR codes, and Facebook posts: /p/gala -> /backporch/gala */}
        {/* Printed in the Gala promo video: straight to the Gala page, not a BackPorch post. */}
        <Route path="/p/gala" element={<Navigate to="/events/sparkpoint-gala" replace />} />
        <Route path="/p/:slug" element={<ShortLinkRedirect />} />
        <Route path="/internal/backporch" element={<InternalBackPorchPage />} />
        <Route path="/internal/lab" element={<InternalLabPage />} />
        {import.meta.env.DEV && <Route path="/internal/backporch/demo" element={<InternalBackPorchDemoPage />} />}
        {import.meta.env.DEV && <Route path="/internal/lab/demo" element={<InternalLabDemoPage />} />}
        <Route path="/internal/status" element={<InternalStatusPage />} />
        {/* Staff portal: where staff sign-in lands; links to every internal tool. */}
        <Route path="/internal" element={<InternalPortalPage />} />
        {import.meta.env.DEV && <Route path="/internal/demo" element={<InternalPortalDemoPage />} />}
        {import.meta.env.DEV && EventKitPreviewPage && <Route path="/internal/events/:id" element={<EventKitPreviewPage />} />}
        <Route path="/internal/login" element={<InternalLoginPage />} />
        <Route path="/internal/reports" element={<InternalReportsHomePage />} />
        <Route path="/internal/reports/:reportType/:period" element={<InternalReportDashboardPage />} />
        <Route
          path="/healthcare-story"
          element={
            <ExternalRedirect
              to={HEALTHCARE_STORY_FORM_URL}
              title="Healthcare Story Form | SparkPoint"
              description="Share your healthcare experience through SparkPoint’s Rural Health Care Access story-collection form."
              path="/healthcare-story"
              heading="Opening the healthcare story form…"
              body="You’re being sent to SparkPoint’s secure story-collection form through SparkConnection/NarraFirma."
              linkText="Continue to the healthcare story form"
            />
          }
        />
        <Route path="/donations" element={<ExternalRedirect to="https://secure.yoursparkpoint.org/donations" />} />
        <Route path="/newsletter" element={<ExternalRedirect to="https://secure.yoursparkpoint.org/newsletter" />} />
        <Route path="/tickets" element={<TicketRedirect />} />
        {/* The 2026 convening is over; its printed ticket links (invitations, QR codes)
            now land on the recap instead of a checkout for a past event. */}
        <Route path="/tickets/wncrrhc" element={<Navigate to="/rural-health-convening" replace />} />
        <Route path="/tickets/:slug" element={<TicketRedirect />} />
        <Route path="/rh_tickets" element={<Navigate to="/rural-health-convening" replace />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </Suspense>
    </RouteErrorBoundary>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen relative flex flex-col">
        <ScrollToTop />
        {!chromeless && (
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-[100] px-6 py-3 bg-white text-[#E03694] font-bold rounded-lg shadow-lg border-2 border-[#E03694] transition-all"
          >
            Skip to main content
          </a>
        )}
        {!chromeless && <Header />}
        <StructuredData />
        {chromeless ? (
          <div className="flex-grow">{routes}</div>
        ) : (
          <main id="main-content" className="flex-grow">
            {routes}
          </main>
        )}
        {!customFooter && <Footer />}
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <AccessibilityProvider>
        <Router basename={import.meta.env.BASE_URL}>
          <AppContent />
        </Router>
      </AccessibilityProvider>
    </HelmetProvider>
  );
}

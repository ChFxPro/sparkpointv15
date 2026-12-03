// "Our travel partner": who AmFund is, under the eight trips on the Gala page.
// Slimmed to one line on 2026-12-02 (Jeff: the page was getting busy); the
// founding story, figures and promises moved to the FAQ ("Who arranges the
// travel?", GalaFaq.tsx), which takes AMFUND_URL from here.
// AmFund asked (2026-11-12) to be presented as a partner, not a vendor, and the
// owner wanted more than a credit line. Every fact here is from AmFund's own
// site (amfund.org: home, About, Fundraising Travel Program, Golden Pear Grant
// Program, nonprofit testimonials), read 2026-11-12, plus its IRS record
// (EIN 81-1160316, 501(c)(3), Maitland, FL). Re-check the figures before
// changing them; AmFund's pages don't all agree ($64M in an older bio vs $70M+
// on the home page), so this uses the current home-page number.
// Keep off: AmFund staff names and contact details (the founders are history,
// not contacts), trip prices, and SparkPoint's share of each trip.

const BASE = import.meta.env.BASE_URL;
export const AMFUND_URL = 'https://www.amfund.org/';

export function GalaTravelPartner() {
  return (
    <aside className="gala-amfund is-slim" aria-labelledby="travel-partner-title">
      <a className="gala-amfund-logo" href={AMFUND_URL} target="_blank" rel="noopener noreferrer">
        <img
          src={`${BASE}assets/events/gala/amfund-logo-reversed.webp`}
          alt="AmFund, American Fundraising Foundation (opens in a new tab)"
          width={503}
          height={155}
          loading="lazy"
          decoding="async"
        />
      </a>
      <div className="gala-amfund-intro">
        <p className="gala-label">Our travel partner</p>
        <h3 id="travel-partner-title">
          A nonprofit that <em>funds nonprofits.</em>
        </h3>
        <p>
          Every trip comes from AmFund, the American Fundraising Foundation, a national 501(c)(3)
          that turns travel into support for community causes. Its team hosts the travel table on
          the night. <a href="#faq-travel-partner">More about AmFund</a>
        </p>
      </div>
    </aside>
  );
}

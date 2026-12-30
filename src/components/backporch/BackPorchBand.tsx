import { Link } from 'react-router';
import { usePorchPosts } from '../../hooks/usePorchPosts';
import { PORCH_PATH, homepagePosts, isUpcoming } from '../../lib/backporch';
import { PorchLead } from './PorchParts';
import { ContourTerrain, Waymark } from './fieldKit';
import { PorchView } from './PorchView';

/**
 * Homepage band: what's coming up, from the BackPorch. Up to three posts:
 * gatherings still ahead (soonest first), then the pinned posts, then the newest.
 * Gatherings that are over drop off by themselves (see homepagePosts). With no
 * date ahead it points to the newsletter. Still by design: no
 * rotation, no badges; with no posts the band is simply not there. `edge` (the
 * homepage) makes it full width; the only movement is the scroll parallax set by
 * useHeroHandoff.
 */
export function BackPorchBand({ edge = false }: { edge?: boolean } = {}) {
  const leads = homepagePosts(usePorchPosts());
  if (leads.length === 0) return null;
  const single = leads.length === 1;
  const datesAhead = leads.some((p) => isUpcoming(p));

  const intro = (
    <div className="porch-scene">
      <h2 id="porch-band-title" className="porch-wordmark porch-band-title">
        <span className="porch-wordmark-the">{datesAhead ? 'Coming up on the' : 'On the'}</span>
        <span>BackPorch</span>
      </h2>
      <p className="porch-band-sub">
        {datesAhead
          ? 'Come sit a while. Here’s what’s next, and what’s been happening. Everyone is welcome.'
          : 'Come sit a while. Here’s what’s been happening. Want to know what’s next? Join the newsletter and you’ll hear first.'}
      </p>
      <div className="porch-band-actions">
        <Link className="porch-sign" to={datesAhead ? PORCH_PATH : '/newsletter'}>
          {datesAhead ? 'Everything on the BackPorch' : 'Join the newsletter'} <Waymark size={18} />
        </Link>
        {!datesAhead && (
          <Link className="porch-band-more" to={PORCH_PATH}>
            Everything on the BackPorch
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <section className="porch porch-band-wrap" data-edge={edge || undefined} aria-labelledby="porch-band-title">
      <div className="porch-band porch-dusk">
        <ContourTerrain />
        <figure className="porch-band-view">
          <PorchView variant="band" />
        </figure>
        <div className="porch-band-inner">
          {single ? (
            <div className="porch-band-top">
              {intro}
              <PorchLead post={leads[0]} />
            </div>
          ) : (
            <>
              <div className="porch-band-head">{intro}</div>
              <ul className="porch-band-leads" data-count={leads.length}>
                {leads.map((post) => (
                  <li key={post.id}>
                    <PorchLead post={post} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

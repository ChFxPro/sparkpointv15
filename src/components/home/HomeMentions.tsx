import { Link } from 'react-router';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { HOME_MENTIONS } from '../../data/mentions';

// Who has been talking about SparkPoint: three outside names set large, each
// with one line and a link to the original. No logos and nothing moves. The
// full list is in the Newsroom; both read from src/data/mentions.ts.
export function HomeMentions() {
  return (
    <section aria-labelledby="home-mentions-heading" className="bg-[var(--home-mist)] px-6 py-20 md:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-4 md:mb-14">
          <h2 id="home-mentions-heading" className="home-h2 text-[var(--home-ink)]">
            Word gets around.
          </h2>
          <Link
            to="/press#in-the-news"
            className="home-link inline-flex min-h-[44px] items-center gap-2 text-lg font-bold text-[var(--home-pink-deep)]"
          >
            More in the Newsroom <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <ul className="border-b border-[var(--home-ink)]/15">
          {HOME_MENTIONS.map((m) => (
            <li key={m.id} className="home-mention grid gap-x-12 gap-y-4 border-t border-[var(--home-ink)]/15 py-9 md:py-12">
              <h3 className="home-mention-source text-[var(--home-ink)]">{m.source}</h3>
              <div>
                {m.quote ? (
                  <blockquote className="home-mention-line text-[var(--home-ink)]">&ldquo;{m.quote}&rdquo;</blockquote>
                ) : (
                  <p className="home-mention-line text-[var(--home-ink)]">{m.line}</p>
                )}
                {m.speaker && <p className="mt-3 text-base leading-relaxed text-[var(--home-muted)]">{m.speaker}</p>}
                <p className="mt-4 text-base leading-relaxed text-[var(--home-muted)]">
                  <time dateTime={m.date}>{m.dateLabel}</time>
                  <span aria-hidden="true"> · </span>
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Read the story: ${m.headline}, ${m.source} (opens in a new tab)`}
                    className="home-link inline-flex min-h-[44px] items-center gap-1 font-bold text-[var(--home-pink-deep)]"
                  >
                    Read the story <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

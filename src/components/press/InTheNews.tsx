import { ArrowUpRight } from 'lucide-react';
import { MENTIONS } from '../../data/mentions';
import { Ripples } from '../mentions/Ripples';

// The Newsroom's list of outside coverage, newest first (src/data/mentions.ts).
export function InTheNews() {
  return (
    <section
      id="in-the-news"
      className="relative z-10 scroll-mt-[132px] border-b border-gray-100 bg-white px-6 py-20"
      aria-labelledby="in-the-news-heading"
    >
      <div className="mx-auto max-w-6xl">
        {/* The homepage's ripple, finished and still. */}
        <div className="relative overflow-hidden rounded-[2rem] bg-[#2A1430]">
          <Ripples layout={{ originX: 0.6, originY: 0.86, right: 70, top: 50 }} className="absolute inset-0 opacity-40 sm:opacity-100" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 w-2/3" style={{ background: 'linear-gradient(90deg, #2A1430 45%, rgba(42,20,48,0))' }} />
          <div className="relative flex min-h-[20rem] flex-col justify-end p-8 md:p-12">
            <h2 id="in-the-news-heading" className="text-4xl font-extrabold tracking-tight text-white md:text-6xl">
              In the news
            </h2>
            <p className="mt-4 max-w-xs text-lg leading-7 text-white/85">
              What others have written about SparkPoint and our neighbors.
            </p>
          </div>
        </div>
        <ul className="mt-6 border-b border-gray-200">
          {MENTIONS.map((m) => (
            <li key={m.id} className="border-t border-gray-200">
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group grid gap-x-10 gap-y-1 rounded py-6 outline-none focus-visible:ring-2 focus-visible:ring-[#E03694] md:grid-cols-[19rem_1fr]"
              >
                <div>
                  <p className="text-2xl font-extrabold leading-8 tracking-tight text-[#1A1A1A] transition-colors group-hover:text-[#B81F73]">{m.source}</p>
                  <p className="text-sm leading-6 text-gray-600">
                    <time dateTime={m.date}>{m.dateLabel}</time>
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-bold leading-7 text-[#1A1A1A] underline-offset-4 group-hover:underline">
                    {m.headline}
                    {/* The no-break space keeps the arrow on the headline's last line. */}
                    <span className="whitespace-nowrap">
                      {'\u00a0'}
                      <ArrowUpRight className="inline h-4 w-4 text-[#B81F73]" aria-hidden="true" />
                    </span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </h3>
                  <p className="mt-1 max-w-2xl leading-7 text-gray-600">{m.quote ? `“${m.quote}”` : m.line}</p>
                  {m.speaker && <p className="text-sm leading-6 text-gray-600">{m.speaker}</p>}
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

import { ArrowUpRight } from 'lucide-react';
import { MENTIONS } from '../../data/mentions';

// The Newsroom's list of outside coverage, newest first (src/data/mentions.ts).
export function InTheNews() {
  return (
    <section
      id="in-the-news"
      className="relative z-10 scroll-mt-[132px] border-b border-gray-100 bg-white px-6 py-20"
      aria-labelledby="in-the-news-heading"
    >
      <div className="mx-auto max-w-6xl">
        <h2 id="in-the-news-heading" className="text-3xl font-bold text-[#1A1A1A]">
          In the news
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-gray-600">What others have written about SparkPoint and our neighbors.</p>
        <ul className="mt-8 border-b border-gray-200">
          {MENTIONS.map((m) => (
            <li key={m.id} className="border-t border-gray-200">
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group grid gap-x-10 gap-y-1 rounded py-6 outline-none focus-visible:ring-2 focus-visible:ring-[#E03694] md:grid-cols-[15rem_1fr]"
              >
                <div>
                  <p className="font-bold text-[#1A1A1A]">{m.source}</p>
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

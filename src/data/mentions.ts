// Outside coverage of SparkPoint: who mentioned us, and what they said.
// One list feeds two places: the homepage band ("Word gets around.", the entries
// with a `home` place, one per place) and the full list in the Newsroom (/press#in-the-news).
//
// To add one: put it at the top. Quotes are word for word from the page linked,
// and never a quote from SparkPoint's own staff. `line` is our own plain summary.
// Names are set in type, not logos: a logo can read as an endorsement and needs
// the owner's permission.

export interface Mention {
  id: string;
  /** Who mentioned us, as they write their own name. */
  source: string;
  /** Exact headline of the page. */
  headline: string;
  url: string;
  /** Machine date (YYYY, YYYY-MM or YYYY-MM-DD) and how it reads on the page. */
  date: string;
  dateLabel: string;
  quote?: string;
  /** Who said the quote, when it isn't the publication itself. */
  speaker?: string;
  line?: string;
  /** Homepage stop: where the source is based. Exactly one mention per place. */
  home?: MentionPlaceId;
}

// Where the word has got to. Bearings and straight-line miles are measured from
// Brevard to each city's centre, so the homepage rings are drawn to scale.
export type MentionPlaceId = 'brevard' | 'asheville' | 'raleigh' | 'richmond';
export interface MentionPlace {
  id: MentionPlaceId;
  name: string;
  miles: number;
  /** Degrees clockwise from north. */
  bearing: number;
  color: string;
}
export const MENTION_PLACES: MentionPlace[] = [
  { id: 'brevard', name: 'Brevard', miles: 0, bearing: 0, color: '#FDB515' },
  { id: 'asheville', name: 'Asheville', miles: 27, bearing: 22.3, color: '#FF8A72' },
  { id: 'raleigh', name: 'Raleigh', miles: 233, bearing: 79.5, color: '#FF7CC4' },
  { id: 'richmond', name: 'Richmond, Virginia', miles: 335, bearing: 60, color: '#D9A0DA' },
];

export const MENTIONS: Mention[] = [
  {
    id: 'richmond-fed-2027-cohort',
    source: 'Richmond Fed',
    headline: 'Rural Investment Collaborative Announces the 2027 Community Investment Cohort',
    url: 'https://www.richmondfed.org/press_room/our_news/2026/20261221_ric_2027_cohort_announced',
    date: '2026-12-21',
    dateLabel: 'December 2026',
    line: 'Our executive director, Sarah Hankey, is in the Rural Investment Collaborative’s 2027 Community Investment Cohort.',
    home: 'richmond',
  },
  {
    id: 'mission-health-partnerships',
    source: 'Mission Health',
    headline: 'Transylvania Regional Hospital Gives Thanks for the Partnerships That Strengthen Our Community',
    url: 'https://www.missionhealth.org/healthy-living/blog/transylvania-regional-hospital-gives-thanks-for-the-partnerships-that-strengthen-our-community',
    date: '2026-11-02',
    dateLabel: 'November 2026',
    quote:
      'I spoke at the event but also learned much as a participant about the realities and unique challenges of rural healthcare.',
    speaker: 'Michele Pilon, CEO of Transylvania Regional Hospital, on our Rural Health Convening',
    home: 'asheville',
  },
  {
    id: 'ednc-civic-muscle',
    source: 'EdNC',
    headline: 'The power of civic muscle: In rural western NC, your neighbors are the heavyweights',
    url: 'https://www.ednc.org/the-power-of-civic-muscle-in-rural-wnc-your-neighbors-are-the-heavyweights/',
    date: '2026-10-12',
    dateLabel: 'October 2026',
    line: 'A day at the Rural Health Convening, and inside the simulation we built for it.',
  },
  {
    id: 'ednc-after-helene',
    source: 'EdNC',
    headline: 'After Helene, Transylvania nonprofit SparkPoint fosters connection and well-being',
    url: 'https://www.ednc.org/after-helene-transylvania-nonprofit-sparkpoint-fosters-connection-and-well-being/',
    date: '2026-08-05',
    dateLabel: 'August 2026',
    quote: 'So they called SparkPoint, a Transylvania nonprofit fostering community well-being rooted in connection.',
    home: 'raleigh',
  },
  {
    id: 'brevard-beagle-brain-habits',
    source: 'Brevard Beagle',
    headline: 'Build ‘Healthy Brain Habits’ on Aug. 10',
    url: 'https://brevardbeagle.com/build-healthy-brain-habits-on-aug-10/',
    date: '2026-07-28',
    dateLabel: 'July 2026',
    line: 'A brain health workshop with the Transylvania County Library and The Hunger Coalition.',
  },
  {
    id: 'clarion-one-year-after-helene',
    source: 'The Clarion',
    headline: 'One year after Helene',
    url: 'https://my.brevard.edu/ICS/icsfs/clarion_91_05_20250926w.pdf?target=9282e1db-5752-4d77-a96a-e6f72cc67fd7',
    date: '2025-09-26',
    dateLabel: 'September 2025',
    quote: 'The event is being put on by SparkPoint, an organization that builds community and provides aid after Helene.',
    speaker: 'Brevard College’s student newspaper',
    home: 'brevard',
  },
  {
    id: 'transylvania-times-project-camp',
    source: 'The Transylvania Times',
    headline: '“Project: Camp” provides safe space for students',
    url: 'https://www.transylvaniatimes.com/community/project-camp-provides-safe-space-for-students/article_61c141bc-8b0d-11ef-a89a-2b16823ecd17.html',
    date: '2024-10',
    dateLabel: 'October 2024',
    line: 'With TC Strong, bringing Project: Camp to the county after Helene.',
  },
  {
    id: 'transylvania-times-cdc-grant',
    source: 'The Transylvania Times',
    headline: 'CDC awards SparkPoint ‘social connectedness’ grant',
    url: 'https://www.transylvaniatimes.com/lifestyles/cdc-awards-sparkpoint-social-connectedness-grant/article_02ce66f6-5e33-11ee-a0a8-33fff002b835.html',
    date: '2023-10-01',
    dateLabel: 'October 2023',
    line: 'A one-year grant, in partnership with the town of Rosman.',
  },
  {
    id: 'transylvania-times-blue-zones',
    source: 'The Transylvania Times',
    headline: 'From Blue Zones to Spark Point',
    url: 'https://www.transylvaniatimes.com/features/from-blue-zones-to-spark-point/article_3d46ccce-c671-11ed-b7a4-776edf83f185.html',
    date: '2023',
    dateLabel: '2023',
    line: 'How SparkPoint began.',
  },
];

/** The homepage's stops, nearest first. */
export const MENTION_STOPS = MENTION_PLACES.flatMap((place) => {
  const mention = MENTIONS.find((m) => m.home === place.id);
  return mention ? [{ place, mention }] : [];
});

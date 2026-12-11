// ---------------------------------------------------------------------------
// Client experience pages, /experiences/:slug (noindex like every path on
// this site): a short menu of ready-to-run formats, made for one client.
// The page itself is ClientExperiencesPage.tsx, built from the Sequoia
// partner page's system (Will, 2026-12-11: "begin coding option b so you
// can pick up the design system"); everything that changes from client to
// client lives here.
//
// The first is JPMorgan, from Jaimie's deck (jpmorgan-experiences.pdf,
// Dec 10 2026): its formats, dates and lines, with dashes as punctuation
// taken out. Kirsten's bio is not copied here: the page reads
// FACILITATOR_KIRSTEN, the proposal facilitator card's, so it cannot drift.
// ---------------------------------------------------------------------------

const GAL = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/proposal-gallery';

export interface FormatItem {
  text: string;
  /** Led by Kirsten Smits: the line carries her photo, not a tick. */
  kirsten?: boolean;
}

export interface ExperienceFormat {
  n: string;
  title: string;
  /** The card's small label line: the number, who it's for, when it's pencilled in. */
  kicker: string;
  intro?: string;
  items: FormatItem[];
  photo: { src: string; alt: string; cap: string; pos?: string };
}

/** "How we'll work with <client>": the Sequoia page's three step cards. */
export interface WorkStep {
  title: string;
  body: string;
  fill: string;
  vis: 'dates' | 'plan' | 'book';
}

export interface ExperiencePage {
  slug: string;
  /** The client as it reads in a sentence ("Prepared for JPMorgan"). */
  client: string;
  /** A dark logo for the white pills in the nav and footer (public/experiences/). */
  logo: string;
  /** The teammate who sent the page: every call to action emails them. */
  sentFrom: { name: string; email: string };
  lead: string;
  /** The hero's yellow card. */
  firstDate: { k: string; t: string };
  formats: ExperienceFormat[];
  /** Which sessions Kirsten leads, by format number. Absent: no Kirsten section. */
  kirstenSessions?: { n: string; text: string }[];
  /** The services rail, in order (ids from the rail list on the page). */
  services: string[];
  /** The dates panel on step 1: [when, what]. */
  dates: [string, string][];
  steps: WorkStep[];
}

export const EXPERIENCE_PAGES: ExperiencePage[] = [
  {
    slug: 'jpmorgan',
    client: 'JPMorgan',
    // J.P. Morgan's wordmark from Brandfetch (search_logo, Dec 11 2026),
    // which comes white; recolored to black for the white pills, as the
    // Sequoia page uses a dark logo on its pills.
    logo: '/experiences/jpmorgan-logo-dark.png',
    sentFrom: { name: 'Jaimie', email: 'jaimie@getshortcut.co' },
    lead: 'A few ready-to-run ideas for JPMorgan, from programs for the next generation to formats the events team can book in any office, countrywide. Every format below is built from services Shortcut already delivers on-site.',
    firstDate: { k: 'Start with one date', t: 'The Fort Lauderdale conference in March' },
    formats: [
      {
        n: '01', title: 'The Next Generation', kicker: 'Format 01',
        intro: 'For the next generation stepping into internships, first roles, and public life.',
        items: [
          { text: 'First professional headshot for profiles and applications' },
          { text: 'Hair styling and natural makeup, camera-ready' },
          { text: 'Color analysis: the colors that work for interviews and photos' },
          { text: 'Optional reset with Kirsten: breathwork and sound to settle nerves', kirsten: true },
        ],
        photo: { src: '/experiences/headshots-bcg.jpg', alt: 'A Shortcut photographer taking a woman’s headshot by an office window', cap: 'Headshots at BCG', pos: '68% 32%' },
      },
      {
        n: '02', title: 'The Leadership Reset', kicker: 'Format 02 · Fort Lauderdale March Conference',
        // Color analysis leads this format (Will, 2026-12-11): its photo and
        // its line come first. The photo is the proposal gallery's color
        // analysis image, which is AI-generated (no real person), so its
        // caption names the service, not a client.
        items: [
          { text: 'Color analysis in short one-on-one sessions' },
          { text: 'Kirsten’s cardio movement, followed by a sound bath to open or close the day', kirsten: true },
          { text: 'Express massage and grooming available between sessions' },
        ],
        photo: { src: `${GAL}/color-analysis/1797001677857-qx98fl.jpg`, alt: 'A color analyst holding fabric drapes under a smiling woman’s chin', cap: 'Color analysis', pos: 'center 42%' },
      },
      // Copy follows the team's latest deck (jpmorgan-experiences (5).pdf,
      // Dec 11 2026): the JPMorgan Summit in 10-minute blocks between
      // sessions, then Shortcut Anywhere, with no New Jersey date.
      {
        n: '03', title: 'JPMorgan Summit', kicker: 'Format 03 · Between speaker sessions',
        intro: 'A drop-in refresh that fits inside a meeting day, not around it. Set up in a side room, open between sessions.',
        items: [
          { text: 'Chair massage and assisted stretch, in 10-minute blocks' },
          { text: 'Headshot refresh: hair and makeup touch-ups, then a new portrait' },
          { text: 'Short sound and breath reset with Kirsten to restart the afternoon', kirsten: true },
          { text: 'No sign-up needed to browse, with appointments for headshots' },
        ],
        photo: { src: `${GAL}/massage/1778730995486-9l9d6z.jpeg`, alt: 'A Shortcut therapist giving a chair massage', cap: 'Chair massage at Workhuman Live', pos: 'center 40%' },
      },
      {
        n: '04', title: 'Shortcut Anywhere', kicker: 'Format 04 · Any office, countrywide',
        intro: 'For the JPMorgan events team, in any office. Pick a format, pick a date, we run it the same way everywhere.',
        items: [
          { text: 'Office wellness days: massage, nails, hair and facials' },
          { text: 'Conference and client-event lounges and pop-ups' },
          { text: 'Team celebrations, appreciation weeks and holiday events' },
          { text: 'Headshot days for whole teams, new hires and leadership' },
          { text: 'Mind & Body classes, in person or hybrid' },
        ],
        photo: { src: `${GAL}/hair/1778732221581-m9dy8h-poster.jpg`, alt: 'A haircut with a Shortcut stylist at Schrödinger', cap: 'Haircuts at Schrödinger', pos: 'center 30%' },
      },
    ],
    kirstenSessions: [
      { n: '01', text: 'Breathwork and sound reset' },
      { n: '02', text: 'Cardio movement and sound bath' },
      { n: '03', text: 'Sound and breath reset to restart the afternoon' },
    ],
    services: ['headshots', 'hair', 'color-analysis', 'massage', 'assisted-stretch', 'nails', 'facials', 'sound-bath', 'dance-cardio', 'mindfulness'],
    dates: [
      ['March · Fort Lauderdale', 'The Leadership Reset'],
      ['At every JPMorgan summit', 'JPMorgan Summit'],
      ['Any office, any date', 'Shortcut Anywhere'],
    ],
    steps: [
      { title: 'You pick a format and a date', fill: '#C7CBFB', vis: 'dates',
        body: 'Start with one date, like the Fort Lauderdale conference in March. Every format also runs in any JPMorgan office.' },
      { title: 'We plan it with your events team', fill: '#FEDC64', vis: 'plan',
        body: 'Everything is discreet and white-label ready for client settings.' },
      { title: 'Your people book a time', fill: '#9EFAFF', vis: 'book',
        body: 'Shortcut manages the bookings for you, and you can watch the times fill. On the day we bring the Pros, equipment and supplies, set up in the room you give us and clear out after.' },
    ],
  },
];

export const experiencePageBySlug = (slug: string) => EXPERIENCE_PAGES.find((p) => p.slug === slug);

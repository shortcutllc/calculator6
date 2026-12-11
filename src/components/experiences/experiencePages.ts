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
    firstDate: { k: 'Start with one date', t: 'Fort Lauderdale in March or New Jersey in April' },
    formats: [
      {
        n: '01', title: 'The Next Generation', kicker: 'Format 01',
        intro: 'For the next generation stepping into internships, first roles, and public life: practical polish, delivered in a way that feels like a gift, not a lesson.',
        items: [
          { text: 'First professional headshot for profiles and applications' },
          { text: 'Hair styling and natural makeup, camera-ready' },
          { text: 'Color analysis: the colors that work for interviews and photos' },
          { text: 'Optional reset with Kirsten: breathwork and sound to settle nerves', kirsten: true },
        ],
        photo: { src: '/experiences/headshots-bcg.jpg', alt: 'A Shortcut photographer taking a woman’s headshot by an office window', cap: 'Headshots at BCG', pos: '68% 32%' },
      },
      {
        n: '02', title: 'The Leadership Reset', kicker: 'Format 02 · Senior leadership · March, Fort Lauderdale',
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
      // Caren's notes (Dec 11 2026): the third format is activations at
      // JPMorgan's summits, in 10-minute blocks as people go in and out of
      // the speaker sessions. It takes the Meeting Interlude's place; the
      // April meeting in New Jersey moves to Shortcut Everywhere.
      {
        n: '03', title: 'JPM Summit Activations', kicker: 'Format 03 · Between speaker sessions',
        intro: 'Ten-minute blocks people can drop into as they go in and out of the speaker sessions. Set up in a side room or beside the stage.',
        items: [
          { text: 'Chair massage and assisted stretch, 10 minutes' },
          { text: 'Headshot refresh: hair and makeup touch-ups, then a new portrait' },
          { text: 'Short sound and breath reset with Kirsten between talks', kirsten: true },
          { text: 'No sign-up needed to browse, with appointments for headshots' },
        ],
        photo: { src: `${GAL}/massage/1778730995486-9l9d6z.jpeg`, alt: 'A Shortcut therapist giving a chair massage', cap: 'Chair massage at Workhuman Live', pos: 'center 40%' },
      },
      {
        n: '04', title: 'Shortcut Everywhere', kicker: 'Format 04 · Any office, countrywide · April, New Jersey',
        intro: 'For the JPMorgan events team, in any office. Pick a format, pick a date, we run it the same way everywhere. A good fit for the April meeting in New Jersey.',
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
      { n: '03', text: 'Sound and breath reset between talks' },
    ],
    services: ['headshots', 'hair', 'color-analysis', 'massage', 'assisted-stretch', 'nails', 'facials', 'sound-bath', 'dance-cardio', 'mindfulness'],
    dates: [
      ['March · Fort Lauderdale', 'The Leadership Reset'],
      ['April · New Jersey', 'Shortcut Everywhere'],
      ['At every JPM summit', 'JPM Summit Activations'],
    ],
    steps: [
      { title: 'You pick a format and a date', fill: '#C7CBFB', vis: 'dates',
        body: 'Start with one date: Fort Lauderdale in March or New Jersey in April. Every format also runs in any JPMorgan office.' },
      { title: 'We plan it with your events team', fill: '#FEDC64', vis: 'plan',
        body: 'Everything is discreet and white-label ready for client settings.' },
      { title: 'Your people book a time', fill: '#9EFAFF', vis: 'book',
        body: 'Shortcut runs booking for you, and you can watch the times fill. On the day we bring the Pros, equipment and supplies, set up in the room you give us and clear out after.' },
    ],
  },
];

export const experiencePageBySlug = (slug: string) => EXPERIENCE_PAGES.find((p) => p.slug === slug);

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
  /** Each card is its photo, title, intro and list, with no label line above the title (Jaimie, Dec 11 2026). */
  title: string;
  intro?: string;
  items: FormatItem[];
  /** cap: the photo's label, the service only, never a client's name (Will, Dec 11 2026). */
  photo: { src: string; alt: string; cap: string; pos?: string };
}

export interface ExperiencePage {
  slug: string;
  /** The client as it reads in a sentence ("Prepared for JPMorgan"). */
  client: string;
  /** A dark logo for the white pills in the nav and footer (public/experiences/). */
  logo: string;
  /** The teammate who sent the page. Not shown: the page has no call booking (Dec 11 2026). */
  sentFrom: { name: string; email: string };
  lead: string;
  formats: ExperienceFormat[];
  /** Which sessions Kirsten leads, by format number (her pills show that format's title). Absent: no Kirsten section. */
  kirstenSessions?: { n: string; text: string }[];
  /** The services rail, in order (ids from the rail list on the page). */
  services: string[];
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
    formats: [
      {
        n: '01', title: 'The Next Generation',
        intro: 'For the next generation stepping into internships, first roles, and public life.',
        items: [
          { text: 'First professional headshot for profiles and applications' },
          { text: 'Hair styling and natural makeup, camera-ready' },
          { text: 'Color analysis: the colors that work for interviews and photos' },
        ],
        photo: { src: '/experiences/headshots-window.jpg', alt: 'A Shortcut photographer taking a woman’s headshot by an office window', cap: 'Headshots', pos: '68% 32%' },
      },
      {
        n: '02', title: 'The Senior Leadership Conference',
        intro: 'Fort Lauderdale Conference March 2027',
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
        n: '03', title: 'JPMorgan Summit',
        intro: 'A drop-in refresh that fits inside a meeting day, not around it. Set up in a side room, open between sessions.',
        items: [
          { text: 'Chair massage and assisted stretch, in 10-minute blocks' },
          { text: 'Headshot refresh: hair and makeup touch-ups, then a new portrait' },
          { text: 'Short sound and breath reset with Kirsten to restart the afternoon', kirsten: true },
        ],
        photo: { src: '/experiences/massage-window.jpg', alt: 'A Shortcut massage therapist giving a table massage by a window with the Empire State Building behind', cap: 'Table massage', pos: 'center 16%' },
      },
      {
        n: '04', title: 'Shortcut Anywhere',
        intro: 'For the JPMorgan events team, in any office. Pick a format, pick a date, we run it the same way everywhere.',
        items: [
          { text: 'Office wellness days: massage, nails, hair and facials' },
          { text: 'Conference and client-event lounges and pop-ups' },
          { text: 'Team celebrations, appreciation weeks and holiday events' },
          { text: 'Headshot days for whole teams, new hires and leadership' },
          { text: 'Mind & Body classes, in person or hybrid' },
        ],
        photo: { src: `${GAL}/hair/1778732221581-m9dy8h-poster.jpg`, alt: 'A haircut with a Shortcut stylist in an office', cap: 'Haircuts', pos: 'center 30%' },
      },
    ],
    kirstenSessions: [
      { n: '02', text: 'Cardio movement and sound bath' },
      { n: '03', text: 'Sound and breath reset to restart the afternoon' },
    ],
    // Sound bath, color analysis, headshots and massage lead (Jaimie, Dec 11 2026).
    services: ['sound-bath', 'color-analysis', 'headshots', 'massage', 'hair', 'assisted-stretch', 'nails', 'facials', 'dance-cardio', 'mindfulness'],
  },
];

export const experiencePageBySlug = (slug: string) => EXPERIENCE_PAGES.find((p) => p.slug === slug);

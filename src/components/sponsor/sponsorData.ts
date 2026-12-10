/* ─────────────────────────────────────────────
   Facts and pictures shared by the partner page (/sponsor/:slug) and the
   sponsor deck (/lounge/:token). Data only, no styles, so the deck can read
   it without pulling in the partner page's stylesheet.
   ───────────────────────────────────────────── */

import type { SponsorServiceId } from '../../utils/sponsorPackages';
import type { GalleryPhoto } from './GalleryStrip';

/* The AACSB rendering: a lounge built in one sponsor's brand, which is the
   product in a single picture. It carries the University of Cincinnati's
   branding, so confirm that is fine to show other organizers. */
export const LOUNGE_RENDERING = {
  src: '/aacsb/lounge-rendering-uc.jpg',
  alt: 'Rendering of a conference wellness lounge built in one sponsor’s brand, with a branded welcome desk, privacy screens and massage chairs',
};

/* Workhuman Live 2026, from the website's conference gallery
   (conferences-data.js, CONF_GALLERY). Only this event's photos sit under
   the Workhuman headline. */
export const PROOF_GALLERY = [
  { cap: 'Workhuman Live · The Gratitude Garden', img: '/ds-assets/conference/zone-signage.jpeg', tint: '#9EFAFF' },
  { cap: 'Chair massage on the floor', img: '/ds-assets/conference/welcome-desk.jpeg', tint: '#C7CBFB' },
  { cap: 'The Zen Zone', img: '/ds-assets/conference/zen-zone.jpeg', tint: '#FFCBA6' },
];

/* The headline carries the 400 and the 200; these are the numbers it
   doesn't (live page, #9). Recorded in CLAIMS_VERIFICATION §2. */
export const PROOF_STATS = [
  { fig: '400', label: 'fifteen minute massages' },
  { fig: '100%', label: 'of slots booked' },
  { fig: '200+', label: 'on the waitlist, all three days' },
];

/* ─────────────────────────────────────────────
   Copy and photos moved out of the partner page (SponsorOnePager) and the
   sponsor deck (SponsorDeck) on 2026-12-10, unchanged, so the pages and
   Pro's get_site_content tool read the same copy.
   ───────────────────────────────────────────── */

/* Each station's line for a sponsor, on the back of its rail card. */
export const DECK_STATION_BODY: Record<SponsorServiceId, string> = {
  reset: 'Chair massage set up like a small spa, with privacy screens, soothing scents, soft lighting and music.',
  glow: 'A pop-up salon and barbershop. Blowouts, cuts, makeup, beard trims and hot towel shaves.',
  polish: 'Express manicures, with no water and nothing for the venue to clean up.',
  studio: 'A photographer on site. Every guest gets a private gallery and a retouched favorite.',
  mindful: 'Guided mindfulness on the main stage, between sessions or in a breakout room.',
  sound: 'A crystal sound bath: thirty minutes with eyes closed and screens off.',
  movement: 'Yoga, stretching or a strength class, with mats, music and setup included.',
};

/* The most guests each station serves in a day (Will, 2026-11-20). His
   numbers, not the pricing engine's ladder, and always "up to", never
   "about". Group sessions count sessions, sized to the room. */
export const STATION_GUESTS: Record<SponsorServiceId, { count: string; note?: string }> = {
  reset: { count: 'Up to 100 guests a day' },
  glow: { count: 'Up to 80 guests a day' },
  polish: { count: 'Up to 80 guests a day' },
  studio: { count: 'Up to 100 guests a day' },
  mindful: { count: 'Up to 3 sessions a day', note: 'Sized to the room' },
  sound: { count: 'Up to 3 sessions a day', note: 'Sized to the room' },
  movement: { count: 'Up to 3 sessions a day', note: 'Sized to the room' },
};

/* The hero photo: the rendering first, then TradeStation's branded lounge.
   None of these appear again on the page. */
export const DECK_HERO_PHOTOS = [
  { src: LOUNGE_RENDERING.src, alt: LOUNGE_RENDERING.alt, cap: 'A lounge built in one sponsor’s brand', fill: '#9EFAFF' },
  { src: '/conference/tradestation/ts-event-26.jpg', alt: 'TradeStation’s Fresh Look lounge', cap: 'TradeStation’s Fresh Look lounge', fill: '#FEDC64' },
  { src: '/conference/tradestation/ts-event-15.jpg', alt: 'A haircut in TradeStation’s branded lounge', cap: 'Haircuts in TradeStation’s brand', fill: '#F7BBFF' },
  { src: '/conference/tradestation/ts-event-8.jpg', alt: 'TradeStation’s lounge floor seen from above', cap: 'The lounge floor, from above', fill: '#C7CBFB' },
  { src: '/conference/tradestation/ts-event-51.jpg', alt: 'The Fresh Look sign at TradeStation’s lounge', cap: 'The Fresh Look sign', fill: '#A9F0CC' },
];

/* The gallery strip (Will, 2026-11-20): the stations at work, as the
   website's "In the room" reel (HomeReels.vue). None of these photos appear
   elsewhere on the deck. The first is from the AACSB Deans Conference itself
   (Will's photo, Oct 19 2026): the lounge the University of Cincinnati
   sponsored; it is portrait but shown wide, because a narrow card shrank
   the lounge and its label covered the massage. `wide` cards take the 3:2
   photos. */
export const DECK_GALLERY: GalleryPhoto[] = [
  { img: '/aacsb/deans-lounge-massage.jpg', alt: 'Chair massage in the wellness lounge the University of Cincinnati sponsored at the AACSB Deans Conference', k: 'Chair massage', v: 'AACSB Deans Conference', wide: true, pos: 'center 58%' },
  { img: '/conference/tradestation/ts-hair-2.jpg', alt: 'A stylist at TradeStation’s Fresh Look event', k: 'Haircuts', v: 'TradeStation’s Fresh Look', pos: 'center 25%' },
  { img: '/crystal-sound-bath-rooftop.webp', alt: 'A sound bath on a rooftop', k: 'Sound bath', v: 'A group session on a rooftop', wide: true },
  { img: '/conference/onepager/wh/booth-2.jpeg', alt: 'Chair massage at Workhuman Live 2026', k: 'Chair massage', v: 'Workhuman Live 2026', pos: 'center 35%' },
  { img: '/ds-assets/gallery/headshots-studio.jpg', alt: 'A photographer reviewing headshots at an on-site studio', k: 'Headshots', v: 'A photo studio set up on site' },
  { img: '/ds-assets/gallery/nails-station.jpg', alt: 'A manicure at a Shortcut nail station', k: 'Manicures', v: 'At a client’s office', pos: 'center 60%' },
];

/* White client marks for the About Shortcut card. The website's white
   Tripadvisor fills the owl's eyes, so it reads as a disc on navy. */
export const PARTNER_ABOUT_LOGOS = ['draftkings', 'nfl', 'bcg', 'wix', 'tripadvisor', 'pwc', 'paramount', 'warner-bros', 'mtv'];
export const whiteMarkSrc = (file: string) =>
  (file === 'tripadvisor' ? '/conference/onepager/logos/tripadvisor-on-navy.svg' : `/ds-assets/logos/${file}-white.svg`);

/* How it works (Will, 2026-11-20): About Shortcut first, then the four
   steps, every card one shape with about two lines of copy. */
export type HowCard = { k: string; title: string; body: string; vis: 'logos' | 'photo' | 'invoice' | 'leads'; img?: string; cap?: string; pos?: string; fill?: string };
export const PARTNER_HOW_CARDS: HowCard[] = [
  { k: 'About Shortcut', title: 'Trusted by 500+ companies', vis: 'logos',
    body: 'One team for massage, headshots, beauty and group wellness across the US.' },
  { k: '01', title: 'A turnkey, white‑labeled lounge', vis: 'photo',
    img: '/conference/tradestation/ts-event-51.jpg', cap: 'TradeStation · Fresh Look activation',
    body: 'The lounge, booking page, emails and uniforms all carry your sponsor’s brand.' },
  { k: '02', title: 'You sell it and keep the margin', vis: 'invoice', fill: '#9EFAFF',
    body: 'You set the price. We bill you only after your sponsor signs.' },
  { k: '03', title: 'An activation attendees love', vis: 'photo',
    img: '/conference/onepager/wh/booth-3.jpeg', cap: 'Workhuman Live 2026', pos: 'center 35%',
    body: 'A free massage, haircut or headshot, with nothing for your team to run.' },
  { k: '04', title: 'Guaranteed traffic and leads', vis: 'leads', fill: '#FEDC64',
    body: 'Every visit gives your sponsor a name, title, company and email.' },
];

/* Step by step: one attendee's visit, told in order, with the sponsor as
   the host at every step and the list as the payoff. */
export const PARTNER_STEPS: { k: string; who: string; title: string; body: string; fill: string; dark?: boolean }[] = [
  { k: 'Before the show', who: 'You and Shortcut', title: 'A custom proposal.', fill: '#9EFAFF',
    body: 'We work with your sales team to design a package for your sponsors.' },
  { k: 'Before the show', who: 'You', title: 'Sold at your price.', fill: '#FEDC64',
    body: 'Your team offers it to sponsors. The sponsor sends us their logo and colors.' },
  { k: 'Before the show', who: 'You', title: 'In every invite.', fill: '#F7BBFF',
    body: 'The booking link goes into your conference emails and app.' },
  { k: 'Before the show', who: 'Shortcut', title: 'Booked and reminded.', fill: '#C7CBFB',
    body: 'Attendees pick their slot, and every confirmed appointment gets a custom reminder.' },
  { k: 'At the show', who: 'Shortcut and the sponsor', title: 'Welcomed.', fill: '#FFCBA6',
    body: 'A lounge in the sponsor’s colors, their team at the door, and a massage, blowout or headshot.' },
  { k: 'After the show', who: 'Shortcut', title: 'Followed up.', fill: '#9EFAFF', dark: true,
    body: 'The sponsor gets every name. You get a results report.' },
];

/* Next steps: a call, and what we do for the organizer's team after it. */
export const PARTNER_NEXT_STEPS = [
  'We present to your team',
  'We design the program with you',
  'Your sales team gets everything it needs to sell it',
];

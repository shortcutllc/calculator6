// ---------------------------------------------------------------------------
// Service facts shared by the broker partner page and its pricing builder.
//
// Fund eligible and the partner rate follow getshortcut.co's broker page
// (shortcut repo, frontend/data/wellness-funds-data.js BROKERS.eligLead):
// carriers reimburse what they file under stress management and group
// exercise, which covers massage, stretch, mindfulness, sound baths and the
// movement classes. Beauty and headshots don't qualify; the broker's clients
// get 10% off those instead (Will, 2026-12-07).
// ---------------------------------------------------------------------------

/** What carrier wellness funds cover. */
export const FUND = new Set(['massage', 'assisted-stretch', 'mindfulness', 'sound-bath', 'yoga', 'strength-sculpt', 'dance-cardio', 'somatic-movement']);

/** What carries the partner rate: 10% off for the broker's clients. */
export const RATE = new Set(['hair', 'nails', 'facials', 'headshots']);

/** The partner rate on services the fund doesn't cover. */
export const PARTNER_RATE = 0.10;

/** What the client gets, in one sentence: the back of each service card on
 *  the page, and the description on the builder's service cards. */
export const BACK: Record<string, string> = {
  massage: 'We turn a conference room into a small spa for chair or table massage.',
  'assisted-stretch': 'A certified specialist works through each person’s neck, shoulders, hips and back.',
  mindfulness: 'A facilitator teaches simple tools for stress and focus, on site or on Zoom.',
  'sound-bath': 'A facilitator plays crystal singing bowls for the whole group, on site or on Zoom.',
  yoga: 'A certified instructor leads a live class in a conference room or on Zoom.',
  'strength-sculpt': 'An instructor leads a full-body strength class for every fitness level.',
  'dance-cardio': 'A trained dancer leads an upbeat cardio class anyone can follow.',
  'somatic-movement': 'A facilitator leads gentle guided movement, then closes with a sound bath.',
  hair: 'Stylists give cuts and styling, sanitizing their tools between appointments.',
  nails: 'Technicians open a fresh single-use kit for every manicure.',
  facials: 'An esthetician gives express 20-minute facials suited to every skin type.',
  headshots: 'A photographer sets up a studio on site, and retouched portraits arrive in a week.',
};

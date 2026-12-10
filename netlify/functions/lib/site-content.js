/* ─────────────────────────────────────────────
   get_site_content (2026-12-10): what the proposals site already says and
   shows, for Pro in Slack and the team's AIs on the connector. Facilitator
   bios and photos, every service's copy and photos, the proposal gallery,
   sponsor page copy and photos, the menu and conference pages, and the
   design system with logos and fonts.

   It reads the same modules the pages render from (and the gallery table
   the proposal viewer reads), so a bio or description here is the one on
   the site. Never copy text into this file: import it.
   ───────────────────────────────────────────── */

import {
  SERVICE_DISPLAY, SERVICE_DESC, MASSAGE_TYPE_DESC, NAILS_TYPE_DESC, NAILS_TYPE_NAME,
  STRETCH_TYPE_DESC, SERVICE_IMAGE_PATH, SERVICE_GALLERY, SERVICE_EVENT_PHOTOS,
} from '../../../src/components/proposal/data.ts';
import {
  SERVICE_CONTENT, UNIFIED_WHY_SHORTCUT, CLE_WHY_SHORTCUT, CLE_OUTLINE, CLE_ACCREDITATION_BULLETS,
  FACILITATOR, FACILITATOR_KIRSTEN,
} from '../../../src/components/proposal/sections/serviceContent.ts';
import { SPONSOR_SERVICES } from '../../../src/utils/sponsorPackages.ts';
import {
  LOUNGE_RENDERING, PROOF_GALLERY, PROOF_STATS, DECK_HERO_PHOTOS, DECK_GALLERY, DECK_STATION_BODY,
  STATION_GUESTS, PARTNER_ABOUT_LOGOS, PARTNER_HOW_CARDS, PARTNER_STEPS, PARTNER_NEXT_STEPS, whiteMarkSrc,
} from '../../../src/components/sponsor/sponsorData.ts';
import { MENU_SERVICES, MENU_SECTIONS, MENU_INFO_CARDS, MENU_PROMO_PHOTOS, MENU_GALLERY_KEYS } from '../../../src/utils/menuServices.ts';
import { MOVEMENT_CATALOG, MOVEMENT_SERVICE_TYPES } from '../../../src/utils/movementCatalog.ts';
import { CONFERENCE_PACKAGES, CONFERENCE_BUNDLES } from '../../../src/utils/conferencePackages.ts';
import { designSystem } from './design-system.js';

export const SITE = 'https://proposals.getshortcut.co';

/** A site path ("/Holiday Proposal/x.png") as a full, encoded https URL. */
export function assetUrl(p) {
  if (!p || typeof p !== 'string') return null;
  if (/^https?:\/\//i.test(p)) return p;
  return new URL(p.startsWith('/') ? p : `/${p}`, SITE).href;
}

const uniq = (xs) => [...new Set(xs.filter(Boolean))];
const img = (path, extra = {}) => (path ? { url: assetUrl(path), ...extra } : null);

/* ── Team ─────────────────────────────────────────────────────────────── */

const MINDFULNESS_KEYS = Object.keys(SERVICE_DISPLAY).filter((k) => k === 'mindfulness' || k.startsWith('mindfulness-'));
const KIRSTEN_KEYS = ['reiki', ...MOVEMENT_SERVICE_TYPES];

function team() {
  return [
    {
      name: FACILITATOR.name,
      title: FACILITATOR.title,
      bio: FACILITATOR.bio,
      photo: img(FACILITATOR.photoFallbackSrc || FACILITATOR.photoSrc, {
        size: '976 x 1367',
        note: 'The rounded corners and thin frame are part of the image.',
      }),
      otherFiles: [
        img(FACILITATOR.photoSrc, { what: 'The same photo as WebP' }),
        img('/courtney-schulnick-corporate-mindfulness-shortcut.mp4', { what: 'Video of Courtney leading a session, used on the CLE page' }),
      ],
      leads: 'Mindfulness',
      services: MINDFULNESS_KEYS,
      shownOn: 'The facilitator card on proposals where every service is mindfulness',
    },
    {
      name: FACILITATOR_KIRSTEN.name,
      title: FACILITATOR_KIRSTEN.title,
      bio: FACILITATOR_KIRSTEN.bio,
      photo: img(FACILITATOR_KIRSTEN.photoSrc, {
        size: '4177 x 5221',
        note: 'Portrait on an orange studio background. Crop from the top: the site shows it top center.',
      }),
      otherFiles: [],
      leads: 'Movement, sound and Reiki',
      services: KIRSTEN_KEYS,
      shownOn: 'The facilitator card on proposals where every service is Reiki or a movement or sound class',
    },
  ];
}

function teamFor(service) {
  return team().filter((t) => t.services.includes(service)).map((t) => t.name);
}

/* ── Services ─────────────────────────────────────────────────────────── */

const SERVICE_KEYS = Object.keys(SERVICE_DISPLAY);

/* The site keeps a plural alias for two services ("headshots", "facials")
   with no copy of its own. Both spellings share photos and gallery. */
const spellings = (key) => SERVICE_KEYS.filter((k) => k === key || k === `${key}s` || `${k}s` === key);
const withCopy = (key) => spellings(key).find((k) => SERVICE_DESC[k] || SERVICE_CONTENT[k]) || key;

/** "sound bath", "Sound Bath", "headshots" → the site's key with copy, or null. */
export function resolveService(input) {
  if (!input) return null;
  const raw = String(input).trim().toLowerCase();
  const slug = raw.replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (SERVICE_DISPLAY[slug]) return withCopy(slug);
  const byName = SERVICE_KEYS.find((k) => SERVICE_DISPLAY[k].toLowerCase() === raw);
  if (byName) return withCopy(byName);
  const singular = slug.replace(/s$/, '');
  if (SERVICE_DISPLAY[singular]) return withCopy(singular);
  if (SERVICE_DISPLAY[`${slug}s`]) return withCopy(`${slug}s`);
  const partial = SERVICE_KEYS.find((k) => k.includes(slug) || SERVICE_DISPLAY[k].toLowerCase().includes(raw));
  return partial ? withCopy(partial) : null;
}

function serviceTypes(key) {
  if (key === 'massage') return Object.entries(MASSAGE_TYPE_DESC).map(([type, description]) => ({ type, description }));
  if (key === 'nails') {
    return Object.entries(NAILS_TYPE_DESC).map(([type, description]) => ({ type, name: NAILS_TYPE_NAME[type], description }));
  }
  if (key === 'stretch') return Object.entries(STRETCH_TYPE_DESC).map(([type, description]) => ({ type, description }));
  return undefined;
}

function servicePhotos(key) {
  return uniq(spellings(key).flatMap((k) => [SERVICE_IMAGE_PATH[k], ...(SERVICE_GALLERY[k] || []), ...(SERVICE_EVENT_PHOTOS[k] || [])])).map((p) => img(p));
}

/* The copy on the service's section of a proposal, with icon names dropped. */
function proposalPage(key) {
  const c = SERVICE_CONTENT[key];
  if (!c) return undefined;
  return {
    whyShortcut: c.whyShortcut,
    benefitsHeading: c.benefitsHeading,
    benefits: c.benefits.map(({ title, description }) => ({ title, description })),
    whatsIncludedHeading: c.whatsIncludedHeading,
    whatsIncluded: c.whatsIncluded.map(({ title, description }) => ({ title, description })),
    featuresHeading: c.featuresHeading,
    features: c.features,
  };
}

function menuFor(key) {
  const ids = Object.entries(MENU_GALLERY_KEYS).filter(([, keys]) => keys.includes(key)).map(([id]) => id);
  return MENU_SERVICES.filter((m) => m.id === key || ids.includes(m.id)).map(menuEntry);
}

function serviceSummary(key) {
  return {
    service: key,
    name: SERVICE_DISPLAY[key],
    description: SERVICE_DESC[key] || null,
    heroPhoto: img(SERVICE_IMAGE_PATH[key]),
    photoCount: servicePhotos(key).length,
    team: teamFor(key),
  };
}

function serviceFull(key, galleryRows) {
  return {
    service: key,
    name: SERVICE_DISPLAY[key],
    description: SERVICE_DESC[key] || null,
    types: serviceTypes(key),
    team: teamFor(key),
    heroPhoto: img(SERVICE_IMAGE_PATH[key]),
    photos: servicePhotos(key),
    galleryPhotos: (galleryRows || []).filter((r) => spellings(key).includes(r.service)),
    proposalPage: proposalPage(key),
    menuPage: menuFor(key),
    classes: MOVEMENT_CATALOG.filter((m) => m.serviceType === key).map(({ name, classLength, description }) => ({ name, minutes: classLength, description })),
  };
}

/* ── Gallery (proposal_gallery, what the proposal viewer shows) ──────── */

async function gallery(supabase) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('proposal_gallery')
    .select('service_type, media_type, media_url, poster_url, caption, is_featured, duration_seconds, sort_order')
    .eq('is_published', true)
    .order('service_type')
    .order('sort_order');
  if (error) throw new Error(`Could not read the gallery: ${error.message}`);
  return (data || []).map((r) => ({
    service: r.service_type,
    type: r.media_type,
    url: assetUrl(r.media_url),
    poster: r.poster_url ? assetUrl(r.poster_url) : undefined,
    caption: r.caption || undefined,
    featured: r.is_featured || undefined,
    seconds: r.duration_seconds || undefined,
  }));
}

/* ── Sponsor pages ────────────────────────────────────────────────────── */

function sponsor() {
  return {
    pages: {
      partnerPage: 'proposals.getshortcut.co/sponsor/<slug>: to the conference organizer, who resells the lounge to sponsors',
      deck: 'proposals.getshortcut.co/lounge/<token>: what the organizer sends to sponsors',
      perPage: 'Each page\'s own organizer, dates and figures come from get_sponsor_page.',
    },
    stations: SPONSOR_SERVICES.map((s) => ({
      id: s.id,
      name: s.name,
      meta: s.meta,
      partnerPageBody: s.body,
      deckBody: DECK_STATION_BODY[s.id],
      guestsPerDay: STATION_GUESTS[s.id],
      image: img(s.image),
      detail: s.detail
        ? {
          description: s.detail.desc,
          whatWeBring: (s.detail.bring || []).map((b) => (Array.isArray(b) ? `${b[0]}: ${b[1]}` : b)),
        }
        : undefined,
    })),
    loungeRendering: img(LOUNGE_RENDERING.src, {
      alt: LOUNGE_RENDERING.alt,
      note: 'A rendering of the University of Cincinnati\'s lounge at the AACSB Deans Conference. It carries their branding.',
    }),
    partnerPage: {
      howItWorks: PARTNER_HOW_CARDS.map((c) => ({ label: c.k, title: c.title, body: c.body, photo: c.img ? img(c.img, { caption: c.cap }) : undefined })),
      stepByStep: PARTNER_STEPS.map((s) => ({ when: s.k, who: s.who, title: s.title, body: s.body })),
      nextSteps: PARTNER_NEXT_STEPS,
      proofPhotos: PROOF_GALLERY.map((p) => img(p.img, { caption: p.cap })),
      proofStats: PROOF_STATS.map((s) => `${s.fig} ${s.label}`),
      proofStatsNote: 'Workhuman Live 2026.',
    },
    deck: {
      heroPhotos: DECK_HERO_PHOTOS.map((p) => img(p.src, { alt: p.alt, caption: p.cap })),
      gallery: DECK_GALLERY.map((p) => img(p.img, { alt: p.alt, caption: `${p.k}, ${p.v}` })),
    },
    clientLogos: PARTNER_ABOUT_LOGOS.map((f) => ({
      client: f,
      color: assetUrl(`/conference/onepager/logos/${f}.svg`),
      whiteForNavy: assetUrl(whiteMarkSrc(f)),
    })),
  };
}

/* ── Menu, conference, movement, shared proposal copy ─────────────────── */

const pair = (x) => (x && typeof x === 'object' && 'lead' in x ? `${x.lead}: ${x.rest}` : x);

function menuEntry(m) {
  return {
    id: m.id,
    name: m.name,
    meta: m.meta,
    description: m.desc,
    whatWeBring: (m.bring || []).map(pair),
    options: (m.items || []).map(pair),
    image: img(m.image),
    photos: (m.photos || []).map((p) => img(p)),
    inPersonOrRemote: m.remote ? 'Also runs remote' : 'In person',
  };
}

function menu() {
  return {
    page: 'proposals.getshortcut.co/menu',
    sections: MENU_SECTIONS.map((s) => ({ name: s.name, sub: s.sub, services: s.ids })),
    services: MENU_SERVICES.map(menuEntry),
    infoCards: Object.fromEntries(Object.entries(MENU_INFO_CARDS).map(([k, cards]) => [k, cards.map(({ kicker, headline, body }) => ({ kicker, headline, body }))])),
    promoPhotos: MENU_PROMO_PHOTOS.map((p) => img(p)),
  };
}

function conference() {
  const pkg = (p) => ({ name: p.name, meta: p.meta, description: p.desc, bullets: p.bullets, image: img(p.image), popular: p.popular || undefined });
  return {
    page: 'proposals.getshortcut.co/conference',
    packages: CONFERENCE_PACKAGES.map(pkg),
    bundles: CONFERENCE_BUNDLES.map(pkg),
    prices: 'Not included here. Use calculate_pricing, or the page itself.',
  };
}

function movement() {
  return MOVEMENT_CATALOG.map((m) => ({ name: m.name, service: m.serviceType, minutes: m.classLength, description: m.description, team: teamFor(m.serviceType) }));
}

function proposalShared() {
  return {
    whyShortcut: UNIFIED_WHY_SHORTCUT,
    cle: { whyShortcut: CLE_WHY_SHORTCUT, outline: CLE_OUTLINE, accreditation: CLE_ACCREDITATION_BULLETS },
  };
}

/* ── Search ───────────────────────────────────────────────────────────── */

function leaves(node, path, out) {
  if (node == null) return;
  if (typeof node === 'string') { out.push({ path, text: node }); return; }
  if (Array.isArray(node)) { node.forEach((v, i) => leaves(v, `${path}[${i}]`, out)); return; }
  if (typeof node === 'object') for (const [k, v] of Object.entries(node)) leaves(v, path ? `${path}.${k}` : k, out);
}

function search(query, corpus) {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  const all = [];
  for (const [section, data] of Object.entries(corpus)) leaves(data, section, all);
  /* Skip links and the name-only team cross-references, which only repeat team[]. */
  const hits = all.filter((l) => !/^https?:/.test(l.text) && !/\.team\[\d+\]$/.test(l.path)
    && words.every((w) => l.text.toLowerCase().includes(w) || l.path.toLowerCase().includes(w)));
  return hits.slice(0, 40).map((h) => ({ where: h.path, text: h.text.length > 400 ? `${h.text.slice(0, 400)}...` : h.text }));
}

/* ── Entry point ──────────────────────────────────────────────────────── */

const SECTIONS = {
  team: 'Facilitator bios and photos: Courtney Schulnick (mindfulness) and Kirsten Smits (movement, sound and Reiki).',
  services: 'Every service: name, description, types, photos, and the copy on its proposal section. Pass service for one in full.',
  gallery: 'The proposal gallery: photos and videos by service, with captions. Pass service to narrow.',
  sponsor: 'Sponsor pages: the stations, the partner page\'s how it works and steps, the deck\'s photos and gallery, the lounge rendering, Workhuman proof, client logos.',
  menu: 'The service menu page: each service\'s description, options, what we bring and photos.',
  conference: 'The conference page\'s packages and bundles, with photos.',
  movement: 'Movement and sound classes: names, lengths and descriptions.',
  proposal: 'Copy every proposal shares: why Shortcut, and the CLE outline and accreditation lines.',
  design_system: 'Logos (PNG and SVG), fonts and how to load them, colors, type sizes and the rules, for V2 proposals and the sponsor pages.',
};

export async function getSiteContent(params = {}, supabase) {
  const section = params.section ? String(params.section).toLowerCase().replace(/[\s-]+/g, '_') : null;
  const serviceInput = params.service;
  const service = resolveService(serviceInput);
  if (serviceInput && !service) {
    return { error: `No service called "${serviceInput}". Services: ${SERVICE_KEYS.join(', ')}.` };
  }
  if (section && !SECTIONS[section]) {
    return { error: `Unknown section "${params.section}". Sections: ${Object.keys(SECTIONS).join(', ')}.` };
  }

  const needsGallery = section === 'gallery' || (section === 'services' && service) || (!section && service) || params.search;
  const rows = needsGallery ? await gallery(supabase) : [];

  if (params.search) {
    const corpus = {
      team: team(),
      services: Object.fromEntries(SERVICE_KEYS.map((k) => [k, serviceFull(k, rows)])),
      gallery: rows,
      sponsor: sponsor(),
      menu: menu(),
      conference: conference(),
      movement: movement(),
      proposal: proposalShared(),
    };
    const matches = search(params.search, corpus);
    return { search: params.search, matches, note: matches.length ? 'Ask for the section named in "where" for the full entry and its photos.' : 'Nothing matched. Try one word, or list the sections.' };
  }

  if (!section && service) return { site: SITE, ...serviceFull(service, rows) };
  if (!section) {
    return {
      site: SITE,
      sections: Object.entries(SECTIONS).map(([name, what]) => ({ section: name, what })),
      services: SERVICE_KEYS,
      team: team().map((t) => `${t.name}, ${t.title}`),
      howToUse: 'Pass section, service (for example "sound bath"), or search (any words). Every image comes back as a full https URL. Give bios and descriptions exactly as written.',
    };
  }

  switch (section) {
    case 'team': {
      const t = team();
      return { team: service ? t.filter((p) => p.services.includes(service)) : t };
    }
    case 'services':
      return service ? serviceFull(service, rows) : { services: SERVICE_KEYS.filter((k) => withCopy(k) === k).map(serviceSummary), note: 'Pass service for the full copy and every photo.' };
    case 'gallery':
      return { gallery: service ? rows.filter((r) => spellings(service).includes(r.service)) : rows, note: rows.length ? undefined : 'The gallery is empty.' };
    case 'sponsor':
      return sponsor();
    case 'menu':
      return service ? { menu: menuFor(service) } : menu();
    case 'conference':
      return conference();
    case 'movement':
      return { classes: movement() };
    case 'proposal':
      return proposalShared();
    case 'design_system':
      return designSystem(assetUrl);
    default:
      return { error: 'Unknown section.' };
  }
}

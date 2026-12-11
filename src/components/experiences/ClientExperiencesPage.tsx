import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { MENU_SERVICES, MENU_GALLERY_KEYS } from '../../utils/menuServices';
import StationModal, { useGalleryByKey, type ModalStation } from '../sponsor/StationModal';
import GalleryStrip, { type GalleryPhoto } from '../sponsor/GalleryStrip';
import { BACK } from '../broker/brokerServices';
import NavLockup from '../sterling/ShortcutLockup';
import { Sec } from '../sterling/swMotion';
import { RAIL_SERVICES, TINT } from '../sterling/sterlingData';
import { FACILITATOR_KIRSTEN, SERVICE_CONTENT } from '../proposal/sections/serviceContent';
import { SERVICE_DESC } from '../proposal/data';
import { experiencePageBySlug, type ExperiencePage, type ExperienceFormat, type WorkStep } from './experiencePages';
import '../../styles/proposal-refresh.css';
import '../sterling/sterling-partner.css';
import '../sterling/sterling-sections.css';
import '../../styles/sponsor-partner.css';
import '../../styles/broker-partner.css';
import '../../styles/client-experiences.css';

/* ─────────────────────────────────────────────
   Client experience page, /experiences/:slug: a short menu of ready-to-run
   formats made for one client (the first: JPMorgan, from Jaimie's deck).

   Built from the Sequoia partner page (BrokerPartnerPage.tsx), part for
   part, and vetted against it section by section (Will, 2026-12-11): the
   `.sp .spp .bpp` root, nav with the client's logo pill, the hero module,
   the "What you get" card (`.spp-how-card`) for the formats, the DraftKings
   proof block for Kirsten, the flip-card services rail and its pop-out,
   the gallery strip, the next-steps cards and the footer panel. The
   homepage's "what sets Shortcut apart" section was taken out (Will,
   2026-12-11); booking lives in the third step card instead. client-experiences.css adds only
   the format cards' grid and list, and the Kirsten variant of the proof
   block.

   The order follows the reader: what this is (hero), what they can book
   (the formats), who leads the movement and sound sessions (Kirsten, her
   own section, right after the formats that mark her sessions with her
   photo), every service in those formats (the rail, where color analysis
   sits with the others), what a day looks like, then how we'll work
   together, booking included. Kirsten and color analysis are never paired:
   one is a person, one is a service (Will, 2026-12-11).
   ───────────────────────────────────────────── */

const GAL = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/proposal-gallery';
const MEDIA = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/site-media/reels';

/* The hero's service pills: the deck's services, each its own color (no two
   alike side by side), with the homepage hero's hover reaction. */
const PILLS: { label: string; react: string; emoji?: boolean; fill: string; delay: number }[][] = [
  [
    { label: 'Massage', react: 'aaaah', fill: '#9EFAFF', delay: 0.95 },
    { label: 'Hair', react: 'snip', fill: '#FEDC64', delay: 1.13 },
    { label: 'Makeup', react: 'fresh', fill: '#F7BBFF', delay: 1.31 },
    { label: 'Nails', react: '💅', emoji: true, fill: '#FFCBA6', delay: 1.49 },
  ],
  [
    { label: 'Headshots', react: '📸', emoji: true, fill: '#A9F0CC', delay: 0.4 },
    { label: 'Mind & Body', react: 'shhh', fill: '#C7CBFB', delay: 0.58 },
    { label: 'Color analysis', react: '🎨', emoji: true, fill: '#9EFAFF', delay: 0.76 },
  ],
];

const SLOTS = ['10:00', '10:10', '10:20', '10:30', '10:40', '10:50'];

/* The gallery strip: no photo here appears anywhere else on the page. The
   clips are the getshortcut.co homepage's "In the room" reel (as on the
   Sequoia page); the photos are from the proposal gallery, captioned there
   with the client. */
const reel = (slug: string, k: string, v: string, alt: string): GalleryPhoto =>
  ({ img: `/ds-assets/reels/${slug}.webp`, video: `${MEDIA}/${slug}.mp4`, k, v, alt });
const GALLERY: GalleryPhoto[] = [
  reel('nails-warner-bros', 'Manicures', 'Warner Bros. Discovery, Miami', 'On-site manicures at Warner Bros. Discovery in Miami'),
  { img: '/crystal-sound-bath-rooftop.webp', alt: 'A group sound bath on a rooftop', k: 'Sound bath', v: 'On a rooftop' },
  { img: `${GAL}/dance-cardio/1784746091990377.jpg`, alt: 'A Shortcut dance cardio class in a studio', k: 'Dance cardio', v: 'A group class', pos: 'center 25%' },
  reel('massage-bcg', 'Chair massage', 'BCG, Boston', 'Chair massage at BCG in Boston'),
  { img: `${GAL}/hair/1784325543659-edz1yh.jpg`, alt: 'A Shortcut stylist doing a client’s hair at BCG', k: 'Hair and beauty', v: 'BCG', pos: 'center 30%' },
  reel('facial-barstool', 'Facials', 'Barstool Sports, New York', 'Express facials at Barstool Sports in New York'),
  { img: `${GAL}/somatic-movement/1784746108373609.jpg`, alt: 'A group sound bath in a studio, with crystal bowls', k: 'Sound bath', v: 'In a studio', pos: 'center 55%' },
  { img: `${GAL}/massage/1778730425338-dhy6o2.jpg`, alt: 'The Shortcut massage team at Cencora', k: 'Massage team', v: 'Cencora', pos: 'center 55%' },
];

/* Color analysis isn't on the menu page, so its rail card and pop-out come
   from the proposal content (serviceContent.ts), the same copy a proposal
   shows; its card art is the proposal's slider card. */
const COLOR = {
  id: 'color-analysis',
  name: 'Color analysis',
  meta: 'One-on-one · 10 min',
  art: '/Color Analysis Slider.png',
  tint: '#9EFAFF',
  back: 'A color analyst finds each person’s best shades and metals in ten minutes.',
  remote: false,
};

type RailItem = { id: string; name: string; meta: string; art: string; tint: string; back: string; remote: boolean };

function railItems(ids: string[]): RailItem[] {
  return ids.map((id): RailItem | null => {
    if (id === COLOR.id) return COLOR;
    const r = RAIL_SERVICES.find((s) => s.id === id);
    if (!r) return null;
    return { id, name: r.name, meta: r.meta, art: `/conference/services/${r.art}`, tint: TINT[id], back: BACK[id] || '', remote: r.remote };
  }).filter((x): x is RailItem => !!x);
}

function toStation(it: RailItem): ModalStation | null {
  if (it.id === COLOR.id) {
    /* The proposal's facts (SERVICE_CONTENT['color-analysis']: drapes and
       lighting, a one-on-one session to find each person's season, a
       postcard and a digital palette, space left pristine), set out the
       way the menu page's pop-outs are: a lead and the rest, in sentence
       case, with what each person keeps in the second column. */
    if (!SERVICE_CONTENT['color-analysis']) return null;
    return {
      name: COLOR.name, image: COLOR.art, cropArt: true, tint: COLOR.tint,
      detail: {
        group: 'One-on-one',
        desc: SERVICE_DESC['color-analysis'] || COLOR.back,
        bring: [
          ['Professional drapes', 'with the right lighting'],
          ['A one-on-one session', 'to find each person’s season'],
          ['Space left pristine', 'when we pack up'],
        ],
        colKind: 'Each person keeps',
        items: [['', 'A printed season postcard'], ['', 'A digital palette for shopping']],
        metaFooter: 'One-on-one · 10-min appointments',
        photos: [],
        galleryKeys: ['color-analysis'],
      },
    };
  }
  const s = MENU_SERVICES.find((m) => m.id === it.id);
  if (!s) return null;
  return {
    name: s.name, image: s.image, cropArt: !!s.cropArt, tint: it.tint, imagePos: s.imagePos,
    detail: {
      group: it.remote ? 'On site or on Zoom' : 'On site',
      desc: s.desc,
      bring: s.bring.map((b) => [b.lead, b.rest] as [string, string]),
      colKind: s.columnKind,
      items: s.items.map((x) => [x.lead || '', x.rest] as [string, string]),
      metaFooter: s.metaFooter,
      photos: s.photos || [],
      galleryKeys: MENU_GALLERY_KEYS[it.id] || [],
    },
  };
}

/** Kirsten's bio, shortened to who she is and who she has worked with: its
 *  first and last sentences, read from the proposal facilitator card. */
function shortBio(bio: string) {
  const s = bio.split(/(?<=\.)\s+/);
  return s.length > 2 ? `${s[0]} ${s[s.length - 1]}` : bio;
}

function Arrow() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h13M12.5 6l6 6-6 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Chevron({ dir }: { dir: 1 | -1 }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={dir === 1 ? 'M9.5 5.5 16 12l-6.5 6.5' : 'M14.5 5.5 8 12l6.5 6.5'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Tick() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 6.2l2.2 2.2 4.8-4.9" stroke="#003756" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Scrolls the services rail one card at a time (the partner page's hook). */
function useRail() {
  const ref = useRef<HTMLDivElement>(null);
  const step = (dir: 1 | -1) => {
    const card = ref.current?.querySelector<HTMLElement>('.sc-rc');
    const w = card ? card.offsetWidth + parseFloat(getComputedStyle(card).marginRight || '0') : 0;
    ref.current?.scrollBy({ left: dir * w, behavior: 'smooth' });
  };
  return { ref, step };
}

const mailto = (page: ExperiencePage) =>
  `mailto:${page.sentFrom.email}?subject=${encodeURIComponent(`${page.client} experiences`)}`;

function Nav({ page }: { page: ExperiencePage }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled((window.scrollY || 0) > 120);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <div className="sw-nav" data-scrolled={scrolled ? '1' : '0'}>
      <span className="sw-nav-logo" aria-label="Shortcut">
        <NavLockup width={164} className="sw-logo-w" />
        <NavLockup width={164} className="sw-logo-n" />
      </span>
      <div className="sp-nav-r">
        <span className="sw-co">
          <span className="sw-co-logo"><img src={page.logo} alt={page.client} /></span>
          <span className="sw-co-t">Prepared for {page.client}</span>
        </span>
        <a className="sw-nav-cta" href={mailto(page)}>Book a call</a>
      </div>
    </div>
  );
}

/* A format: the Sequoia page's "What you get" card (.spp-how-card), at one
   photo height for all four so the titles line up across each row. */
function FormatCard({ f }: { f: ExperienceFormat }) {
  return (
    <article className="spp-how-card cxp-fc sw-in-rise">
      <div className="spp-how-vis cxp-fc-vis">
        <img src={f.photo.src} alt={f.photo.alt} className="spp-photo-img" style={f.photo.pos ? { objectPosition: f.photo.pos } : undefined} loading="lazy" />
        <span className="spp-photo-cap">{f.photo.cap}</span>
      </div>
      <div className="spp-how-txt cxp-fc-txt">
        <p className="spp-how-k">{f.kicker}</p>
        <h3 className="spp-how-h cxp-fc-h">{f.title}</h3>
        {f.intro && <p className="spp-how-p">{f.intro}</p>}
        <ul className="cxp-list">
          {f.items.map((it) => (
            <li key={it.text} className="cxp-li">
              {it.kirsten
                ? <span className="cxp-av" role="img" aria-label="Led by Kirsten Smits" />
                : <span className="cxp-tick"><Tick /></span>}
              <span>{it.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

/* The white panel on each step card (the Sequoia page's WorkVisual).
   Illustrations only, hidden from screen readers. */
function StepVisual({ vis, page }: { vis: WorkStep['vis']; page: ExperiencePage }) {
  if (vis === 'dates') {
    return (
      <div className="bpp-wt-panel" aria-hidden="true">
        <div className="bpp-wt-yr-top"><span className="bpp-wt-inv-t">Start with one date</span><span className="bpp-wt-chip">Pencilled in</span></div>
        {page.dates.map(([when, what], i) => (
          <div key={when} className="bpp-wt-yr-row">
            <span className="bpp-wt-dot" style={{ background: i < page.dates.length - 1 ? '#FF5050' : '#003756' }} />
            <span><span className="bpp-wt-yr-what">{when}</span><span className="bpp-wt-yr-when">{what}</span></span>
          </div>
        ))}
      </div>
    );
  }
  if (vis === 'plan') {
    return (
      <div className="bpp-wt-panel" aria-hidden="true">
        <div className="bpp-wt-mail-row"><span className="bpp-wt-mail-k">From</span><img src={page.logo} alt="" className="bpp-wt-mail-logo" /></div>
        <div className="bpp-wt-mail-row"><span className="bpp-wt-mail-k">To</span>Shortcut</div>
        <p className="bpp-wt-mail-subj">Our Fort Lauderdale conference</p>
        <span className="bpp-wt-bar" /><span className="bpp-wt-bar bpp-wt-bar--short" />
        <div className="bpp-wt-reply">
          <span className="bpp-wt-mark"><img src="/ds-assets/brand/shortcut-symbol-coral.svg" alt="" /></span>
          <span>
            <span className="bpp-wt-reply-hd"><b>Shortcut</b><span>Reply</span></span>
            <span className="bpp-wt-reply-b">We’ll set up in the side room you give us and clear out after.</span>
          </span>
        </div>
      </div>
    );
  }
  return <BookingPanel />;
}

/* Booking, from the employer's side: the live sign-up view for one session,
   filling up as people book (the hero's card shows the attendee's side).
   Names drop in one by one while the count, percentage and bar rise with
   each booking; it holds on the full view, then starts again. It runs only
   while the card is on screen, and shows the full view, still, when the
   reader prefers reduced motion. */
const BOOKERS: [string, string, string, string][] = [
  ['MR', 'Maya R.', '10:00', '#9EFAFF'],
  ['DK', 'Devon K.', '10:10', '#FEDC64'],
  ['PS', 'Priya S.', '10:20', '#F7BBFF'],
];
const SEATS = 40;
const BOOKED_BEFORE = 25;
/** One beat per step: 0 = no new names yet, 1 to 3 = that many names in; then a hold. */
const BEATS = [0, 1, 2, 3, 3, 3, 3];

function BookingPanel() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [beat, setBeat] = useState(reduced ? BEATS.length - 1 : 0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  useEffect(() => {
    if (!seen || reduced) return;
    const t = window.setInterval(() => setBeat((b) => (b + 1) % BEATS.length), 1100);
    return () => window.clearInterval(t);
  }, [seen, reduced]);

  const shown = BEATS[beat];
  const booked = BOOKED_BEFORE + shown;
  const pct = Math.round((booked / SEATS) * 100);
  /** The row that booked on this beat (it glows for the beat), or -1. */
  const newest = beat > 0 && BEATS[beat] !== BEATS[beat - 1] ? shown - 1 : -1;
  return (
    <div className="bpp-wt-panel" aria-hidden="true" ref={ref}>
      <div className="bpp-wt-yr-top"><span className="bpp-wt-inv-t">JPMorgan Summit</span><span className="bpp-wt-chip cxp-live"><i className="cxp-live-dot" />Live</span></div>
      <div className="cxp-bk-stat"><span className="cxp-bk-n"><b key={booked} className="cxp-bk-tick">{booked}</b> <span>of {SEATS} booked</span></span><span className="cxp-bk-p">{pct}%</span></div>
      <div className="cxp-bk-bar"><i style={{ width: `${pct}%` }} /></div>
      {BOOKERS.map(([ini, name, time, av], i) => (
        <div key={ini} className={`cxp-bk-row${i < shown ? ' is-on' : ''}${i === newest ? ' is-new' : ''}`}>
          <span className="cxp-bk-av" style={{ background: av }}>{ini}</span>
          <span className="cxp-bk-name">{name}</span>
          <span className="cxp-bk-time">{time}</span>
        </div>
      ))}
      <p className="cxp-bk-foot">Chair massage · {SEATS - booked} times still open</p>
    </div>
  );
}

function Page({ page }: { page: ExperiencePage }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const gallery = useGalleryByKey();
  const menu = useRail();
  /* Every rail card has a pop-out: the menu page's services, plus color
     analysis from the proposal content. A service with neither is dropped. */
  const rail = useMemo(() => railItems(page.services)
    .map((it) => ({ it, station: toStation(it) }))
    .filter((r): r is { it: RailItem; station: ModalStation } => !!r.station), [page.services]);
  const stations = useMemo(() => rail.map((r) => r.station), [rail]);
  const k = FACILITATOR_KIRSTEN;

  return (
    <div className="sp sw-page spp bpp cxp">
      <Nav page={page} />

      {/* ══════════ HERO ══════════ */}
      <Sec className="sw-sec--navy spp-hero" label="Hero">
        <div className="sw-wrap">
          <div className="spp-hero-top">
            <div className="spp-hero-copy">
              <h1 className="sw-h1 sw-in-rise sp-hero-h1 spp-hero-h1">
                Experiences worth <span className="sp-aqua">showing up for.</span>
              </h1>
              <p className="sw-lead sw-in-rise spp-hero-lead">{page.lead}</p>
              <div className="sw-in-rise sp-hero-ctas">
                <a className="sw-btn sw-btn--coral" href="#formats">See the experiences</a>
                <a className="sp-hero-talk" href={mailto(page)}>Book a call with {page.sentFrom.name}</a>
              </div>
            </div>
            <div className="hb-pile" aria-label="Services">
              {PILLS.map((row, r) => (
                <div key={r} className="hb-pile-row">
                  {row.map((p) => (
                    <a key={p.label} href="#services" className="hb-pill" style={{ background: p.fill, animationDelay: `${p.delay}s` }}>
                      <span className="hb-pill-in">
                        <span className="hb-w"><span className="hb-w1">{p.label}</span><span className={`hb-w2${p.emoji ? ' is-emoji' : ''}`} aria-hidden="true">{p.react}</span></span>
                        <Arrow />
                      </span>
                    </a>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="hpm sw-in-rise">
            <div className="hpm-photo">
              <div className="hpm-photo-frame">
                <img src="/experiences/massage-bcg-window.jpg" alt="A Shortcut massage therapist giving a table massage in a high-rise office" className="spp-photo-img" style={{ objectPosition: 'center 62%' }} />
                <span className="spp-photo-cap">Table massage at BCG</span>
              </div>
            </div>

            {/* The booking an attendee makes, on a page in the client's name
                (white label): a summit activation's 10-minute menu. */}
            <div className="hpm-book">
              <div className="hpm-book-card">
                <div className="hpm-book-hd">
                  <span className="spp-yourlogo">Client logo</span>
                  <span className="hpm-book-sep" />
                  <span className="spp-book-conf">JPMorgan Summit</span>
                </div>
                <div className="hpm-book-body">
                  <div className="hb-panel hb-p1">
                    <p className="hpm-bt">Pick your service</p>
                    <div className="hpm-opts">
                      <div className="hpm-opt hpm-opt--on">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Chair massage</span><span className="hpm-opt-sub">10 min</span></span>
                        <span className="hb-radio"><i /></span>
                      </div>
                      <div className="hpm-opt">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Assisted stretch</span><span className="hpm-opt-sub">10 min · one on one</span></span>
                        <span className="hpm-radio-off" />
                      </div>
                      <div className="hpm-opt">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Headshot refresh</span><span className="hpm-opt-sub">Touch-up and portrait</span></span>
                        <span className="hpm-radio-off" />
                      </div>
                    </div>
                  </div>
                  <div className="hb-panel hb-p2">
                    <p className="hpm-bt">Pick your time</p>
                    <p className="spp-book-svc">Chair massage · 10 min</p>
                    <div className="hpm-slots">
                      {SLOTS.map((t) => <span key={t} className={`hpm-slot${t === '10:20' ? ' spp-slot-on' : ''}`}>{t}</span>)}
                    </div>
                    <span className="hpm-cta">Book Thursday 10:20</span>
                  </div>
                  <div className="hb-panel hb-p3">
                    <span className="hb-check">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    <p className="hpm-booked">You’re booked!</p>
                    <p className="hpm-booked-meta">Chair massage · Thursday, 10:20 am<br />JPMorgan Summit</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="spp-conf">
              <p className="spp-conf-k">{page.firstDate.k}</p>
              <p className="spp-conf-t">{page.firstDate.t}</p>
            </div>
          </div>
        </div>
      </Sec>

      {/* ══════════ THE FORMATS ══════════ */}
      <Sec id="formats" className="sw-sec--lap sw-sec--surface" label="The experiences">
        <div className="sw-wrap">
          <div className="sw-head sw-head--center">
            <p className="sw-kicker sw-in-fade">The experiences</p>
            <h2 className="sw-h2 sw-in-rise">Four ready-to-run formats<br /><span className="sp-coral">for {page.client}.</span></h2>
          </div>
          <div className="cxp-formats">
            {page.formats.map((f) => <FormatCard key={f.n} f={f} />)}
          </div>
        </div>
      </Sec>

      {/* ══════════ KIRSTEN (the DraftKings proof block) ══════════
          Her own section, right after the formats that mark her sessions
          with her photo. The header is the proof block's: headline left,
          and on the right her photo where the 87% ring sits, saying what
          the photo means. */}
      {page.kirstenSessions && page.kirstenSessions.length > 0 && (
        <Sec id="kirsten" className="sw-sec--lap" label="Movement and sound">
          <div className="sw-wrap">
            <div className="bpp-proof-head">
              <div className="sw-head">
                <p className="sw-kicker sw-in-fade">Movement and sound</p>
                <h2 className="sw-h2 sw-in-rise">Led by <span className="sp-coral">Kirsten Smits.</span></h2>
              </div>
              <div className="bpp-ring-row sw-in-rise">
                <span className="cxp-k-ring" role="img" aria-label={k.name} />
                <p className="bpp-ring-t">Her sessions are marked with her photo in the formats above.</p>
              </div>
            </div>
            <div className="bpp-dk cxp-k sw-in-rise">
              <div className="bpp-dk-photo" role="img" aria-label={k.name} />
              <div className="bpp-dk-card">
                <div className="bpp-dk-top">
                  <p className="cxp-k-kicker">{k.title}</p>
                  <p className="bpp-dk-quote">{k.name}</p>
                  <p className="cxp-k-bio">{shortBio(k.bio)}</p>
                </div>
                <div className="bpp-dk-bottom">
                  <p className="cxp-k-label">Her sessions in these formats</p>
                  <div className="bpp-dk-pills">
                    {page.kirstenSessions.map((s) => (
                      <span key={s.n} className="bpp-dk-pill"><span className="cxp-k-n">{s.n}</span>{s.text}</span>
                    ))}
                  </div>
                  <p className="cxp-k-rest">Shortcut Pros run everything else: headshots, hair, makeup, massage, nails and color analysis.</p>
                </div>
              </div>
            </div>
          </div>
        </Sec>
      )}

      {/* ══════════ SERVICES (the flip-card rail) ══════════ */}
      <Sec id="services" className="sw-sec--lap sw-sec--surface spp-stations" label="Services">
        <div className="sw-wrap">
          <div className="spp-head-row">
            <div className="sw-head">
              <p className="sw-kicker sw-in-fade">Services</p>
              <h2 className="sw-h2 sw-in-rise">Every service<br /><span className="sp-coral">in these formats.</span></h2>
            </div>
            <div className="spp-snav">
              <button type="button" className="sw-snav" onClick={() => menu.step(-1)} aria-label="Scroll left"><Chevron dir={-1} /></button>
              <button type="button" className="sw-snav" onClick={() => menu.step(1)} aria-label="Scroll right"><Chevron dir={1} /></button>
            </div>
          </div>
        </div>
        <div className="sw-srail" ref={menu.ref}>
          <div className="sw-srail-track">
            {rail.map(({ it: s }, i) => (
              <div key={s.id} className="sc-rc">
                <button type="button" className="sc-rc-hit" aria-label={`More about ${s.name.toLowerCase()}`} onClick={() => setOpenIdx(i)} />
                <span className="sc-rc-tile">
                  <span className="sc-rc-face">
                    <span className="sc-rc-img" style={{ backgroundColor: s.tint, backgroundImage: `url('${s.art}')` }} />
                    {s.remote && <span className="bpp-flags"><span className="sc-rc-flag sc-rc-flag--remote">On Zoom too</span></span>}
                  </span>
                  <span className="sc-rc-face sc-rc-face--back" style={{ background: s.tint }}>
                    <span className="sc-rc-bk">{s.name}</span>
                    <span className="sc-rc-bq">{s.back}</span>
                    <span className="sc-rc-bc">
                      See the details
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                  </span>
                  <span className="sc-rc-plus" aria-hidden="true">+</span>
                </span>
                <span className="sc-rc-meta">
                  <span className="sc-rc-name">{s.name}</span>
                  <span className="sc-rc-sub">{s.meta}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </Sec>

      {/* ══════════ GALLERY (the sponsor deck's strip) ══════════ */}
      <Sec id="gallery" className="sw-sec--lap sw-sec--navy bpp-gallery" label="Gallery">
        <div className="sw-wrap">
          <div className="sw-head sw-head--center">
            <p className="sw-kicker sw-in-fade">In the room</p>
            <h2 className="sw-h2 sw-in-rise">What a wellness day<br /><span className="sp-aqua">looks like.</span></h2>
          </div>
        </div>
        <GalleryStrip photos={GALLERY} />
      </Sec>

      {/* ══════════ NEXT STEPS + FOOTER (the Sequoia page's) ══════════ */}
      <Sec id="next" className="sw-sec--lap sp-next spp-next" label="Next steps">
        <div className="sw-wrap">
          <div className="sw-head">
            <p className="sw-kicker sw-in-fade">Next steps</p>
            <h2 className="sw-h2 sw-in-rise">How we’ll work <span className="sp-coral">with {page.client}.</span></h2>
          </div>
          <ol className="bpp-wt">
            {page.steps.map((w, i) => (
              <li key={w.title} className="bpp-wt-card sw-in-rise" style={{ background: w.fill, animationDelay: `${0.06 * (i + 1)}s` }}>
                <span className="bpp-wt-n">{i + 1}</span>
                <StepVisual vis={w.vis} page={page} />
                <div>
                  <h3 className="bpp-wt-h">{w.title}</h3>
                  <p className="bpp-wt-p">{w.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="bpp-wt-cta sw-in-rise"><a className="sw-btn sw-btn--coral" href={mailto(page)}>Book a call with {page.sentFrom.name}</a></div>
          <div className="sw-footer-panel spp-foot">
            <div className="sp-foot-l">
              <img src="/conference/shortcut-logo-white.svg" alt="Shortcut" className="sp-foot-logo" />
              <span className="sp-foot-sep" />
              <span className="spp-foot-pill"><img src={page.logo} alt={page.client} /></span>
            </div>
            <p className="sp-foot-t">Prepared for {page.client}</p>
          </div>
        </div>
      </Sec>

      {openIdx !== null && stations[openIdx] && createPortal(
        <StationModal stations={stations} index={openIdx} gallery={gallery} onClose={() => setOpenIdx(null)} onGo={setOpenIdx} />,
        document.body,
      )}
    </div>
  );
}

export default function ClientExperiencesPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const page = experiencePageBySlug(slug);

  useEffect(() => {
    if (!page) return;
    document.title = `Shortcut × ${page.client} · Experiences`;
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) html.style.scrollBehavior = 'smooth';
    return () => { html.style.scrollBehavior = prev; };
  }, [page]);

  if (!page) {
    return (
      <div className="min-h-screen bg-neutral-light-gray font-['Outfit',system-ui,sans-serif] flex items-center justify-center">
        <p className="text-[16px] font-medium text-shortcut-navy-blue">This page does not exist.</p>
      </div>
    );
  }
  return <Page page={page} />;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { MENU_SERVICES, MENU_GALLERY_KEYS } from '../../utils/menuServices';
import StationModal, { useGalleryByKey, type ModalStation } from '../sponsor/StationModal';
import { BACK } from '../broker/brokerServices';
import NavLockup from '../sterling/ShortcutLockup';
import { Sec } from '../sterling/swMotion';
import { RAIL_SERVICES, TINT } from '../sterling/sterlingData';
import { FACILITATOR_KIRSTEN, SERVICE_CONTENT } from '../proposal/sections/serviceContent';
import { SERVICE_DESC } from '../proposal/data';
import { experiencePageBySlug, type ExperiencePage, type ExperienceFormat } from './experiencePages';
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
   `.sp .spp .bpp` root, nav with the client's logo pill, the hero's copy
   and service pills, the "What you get" card (`.spp-how-card`) for the
   formats, the DraftKings proof block for Kirsten, the flip-card services
   rail and its pop-out, and the footer panel. client-experiences.css adds
   only the format cards' grid and list, and the Kirsten variant of the
   proof block.

   Jaimie's notes (Dec 11 2026) took out the hero's photos and call link,
   the homepage's "what sets Shortcut apart" section, the gallery and the
   next steps: the page is the pitch and the menu. The nav's one button
   is "Learn more about Shortcut" (the website), not a call booking.

   The order follows the reader: what this is (hero), what they can book
   (the formats), who leads the movement and sound sessions (Kirsten, her
   own section, right after the formats that mark her sessions with her
   photo), then every service in those formats (the rail, led by sound
   bath, color analysis, headshots and massage). Kirsten and color analysis
   are never paired: one is a person, one is a service (Will, 2026-12-11).
   ───────────────────────────────────────────── */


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

const COLOR = {
  id: 'color-analysis',
  name: 'Color analysis',
  meta: 'One-on-one · 10 min',
  art: '/Color Analysis Slider.png',
  tint: '#9EFAFF',
  back: 'A color analyst finds each person’s best shades and metals in ten minutes.',
};

/* No "On Zoom too" flag or "on Zoom" line on this page: every format here
   is in person (Will, Dec 11 2026). The shared service text (the card backs
   and the pop-outs, also on the Sequoia and menu pages) mentions Zoom in a
   few lines; this page shows their in-person version instead. */
const IN_PERSON: Record<string, string> = {
  'A facilitator teaches simple tools for stress and focus, on site or on Zoom.': 'A facilitator teaches simple tools for stress and focus, on site.',
  'A facilitator plays crystal singing bowls for the whole group, on site or on Zoom.': 'A facilitator plays crystal singing bowls for the whole group, on site.',
  'In a conference room or on Zoom': 'In a conference room',
  'In-person, virtual or hybrid': 'In person, on site',
  'Guided sessions · in person or virtual': 'Guided sessions · in person',
};
const inPerson = (t: string) => IN_PERSON[t] ?? t;

type RailItem = { id: string; name: string; meta: string; art: string; tint: string; back: string };

function railItems(ids: string[]): RailItem[] {
  return ids.map((id): RailItem | null => {
    if (id === COLOR.id) return COLOR;
    const r = RAIL_SERVICES.find((s) => s.id === id);
    if (!r) return null;
    return { id, name: r.name, meta: r.meta, art: `/conference/services/${r.art}`, tint: TINT[id], back: inPerson(BACK[id] || '') };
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
      group: 'On site',
      desc: s.desc,
      bring: s.bring.map((b) => [b.lead, b.rest] as [string, string]),
      colKind: s.columnKind,
      items: s.items.map((x) => [x.lead || '', inPerson(x.rest)] as [string, string]),
      metaFooter: inPerson(s.metaFooter),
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

/* The nav's one button: Shortcut's website, in a new tab so the client
   keeps this page (it replaced "Book a call", Will, Dec 11 2026). */
const SHORTCUT_SITE = 'https://www.getshortcut.co';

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
        <a className="sw-nav-cta" href={SHORTCUT_SITE} target="_blank" rel="noopener noreferrer">Learn more about Shortcut</a>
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
                      <span key={s.n} className="bpp-dk-pill cxp-k-pill"><b>{page.formats.find((f) => f.n === s.n)?.title}</b><span>{s.text}</span></span>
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

      {/* ══════════ FOOTER (the Sequoia page's closing panel) ══════════
          The gallery and the next steps were taken out (Jaimie, Dec 11
          2026); the footer keeps its own short white band to end the page. */}
      <Sec id="end" className="sw-sec--lap sp-next spp-next cxp-end" label="Footer">
        <div className="sw-wrap">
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

import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { MENU_SERVICES, MENU_GALLERY_KEYS } from '../../utils/menuServices';
import StationModal, { useGalleryByKey, type ModalStation } from '../sponsor/StationModal';
import GalleryStrip, { type GalleryPhoto } from '../sponsor/GalleryStrip';
import HomeApart from './HomeApart';
import NavLockup from '../sterling/ShortcutLockup';
import { Sec } from '../sterling/swMotion';
import { RAIL_SERVICES, TINT, type RailService } from '../sterling/sterlingData';
import { brokerPartnerBySlug, type BrokerPartner } from './brokerPartners';
import { FUND, RATE, BACK } from './brokerServices';
import BrokerPricing from './BrokerPricing';
import '../../styles/proposal-refresh.css';
import '../sterling/sterling-partner.css';
import '../sterling/sterling-sections.css';
import '../../styles/sponsor-partner.css';
import '../../styles/broker-partner.css';

/* ─────────────────────────────────────────────
   Broker partner page, /partners/:slug: the pitch to a BENEFITS BROKER
   whose clients may have a carrier wellness fund (Cigna, Aetna, Anthem).

   The broker's producer and client manager read it, and may forward it to
   a client. Will's core message (2026-12-07): Shortcut is a wellness
   partner that shows up for the broker and its clients, one they can refer
   their most valued clients to with confidence, and their clients get 10%
   off what the carrier fund doesn't cover. The page, in order:
     1. Hero: a partner you can refer your best clients to, over the
        homepage's Cencora massage clip.
     2. Why partner: About Shortcut, one standard for every client, carrier
        wellness funds (three cards).
     3. How we work with your clients directly, so the logistics never land
        on you (the bento; Sequoia's first concern on the Dec 4 call).
     4. Services, then the gallery strip.
     5. Pricing: getshortcut.co/holiday's builder with fund-eligible and
        10%-off services, sized to the team (the call's second ask).
     6. The steps, the homepage's DraftKings proof, a call.

   Built for Sequoia (2026-12-07; Will: "remake the healthcare broker page
   for sequoia and match the design system we used for the new sponsor
   pages"). It is the conference partner page's system, section for
   section: the `.spp` root and its hero module, three cards with About
   Shortcut first, the live bento, the flip-card services rail, the holiday
   page's pricing builder (BrokerPricing.tsx), step cards, the homepage's
   DraftKings proof and the aqua next step,
   plus the sponsor deck's scrolling gallery strip, which Sequoia asked
   for. broker-partner.css adds only what this page has that the partner
   page does not. Copy is repurposed from getshortcut.co's broker page
   (shortcut repo, frontend/data/wellness-funds-data.js BROKERS and
   BROKER_BENEFITS) and the SterlingRisk page wherever a line already works.

   Claim rules:
   - Fund eligible and the partner rate follow getshortcut.co's broker page:
     carriers reimburse what they file under stress management and group
     exercise (massage, stretch, mindfulness, sound baths and the movement
     classes); beauty and headshots don't qualify and carry the 10% rate.
   - Figures and names are the ones CLAIMS_VERIFICATION.md (shortcut repo)
     clears: 500+ companies, 90%+ of slots booked, 87% rebook, 200+ Pros,
     35 US markets, BCG and DraftKings at every US office. DraftKings event
     counts and anything Wachtell are internal only.
   ───────────────────────────────────────────── */


const GAL = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/proposal-gallery';

/** The hero clip: getshortcut.co's homepage hero (ds-assets/video/
 *  cencora-massage.mp4), uploaded to site-media 2026-12-07 because video
 *  never goes in git. */
const CENCORA_CLIP = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/site-media/video/cencora-massage.mp4';

/* Why partner with Shortcut: three cards (Will, 2026-12-07): who we are,
   what we promise the broker (a custom offering, no logistics on their
   team), and what their clients get (help using the carrier fund, 10% off
   beauty and headshots). Two-part titles after Will's "Custom offering. No
   logistics.", and bodies of about the same length so the cards match.
   `{name}` is the broker's name. */
type HowCard = { k: string; title: string; body: string; vis: 'logos' | 'photo' | 'funds'; img?: string; alt?: string; cap?: string; pos?: string; fill?: string };
const HOW_CARDS: HowCard[] = [
  { k: 'About Shortcut', title: 'One vendor. Every service.', vis: 'logos',
    body: 'Shortcut is an all-in-one corporate wellness provider that brings massage, mindfulness, haircuts and headshots to companies like DraftKings, BCG and PwC.' },
  { k: 'For {name}', title: 'Custom offering. No logistics.', vis: 'photo',
    img: '/ds-assets/gallery/tile-massage.webp', alt: 'Chair massage at a client’s office', pos: 'center 30%',
    body: 'We shape a program around each client. Your team can track utilization and employee reviews without any logistical headaches. That’s our promise.' },
  { k: 'For your clients', title: 'Carrier funds. 10% off the rest.', vis: 'funds', fill: '#9EFAFF',
    body: 'We help each client use their wellness fund on the services it covers, and we handle the carrier paperwork. Beauty and headshots come with 10% off.' },
];

/* The About Shortcut card's logo strip: three rows that scroll in turn
   directions (Will, 2026-12-07: better spacing, and scrolling). The partner
   page's marks, with White & Case for the NFL (not in CLAIMS_VERIFICATION),
   plus Smartly, Grammarly, Superhuman and Celonis, which Will added: tech
   companies like Sequoia's book that have booked or been quoted with us.
   Heights even out the marks' optical size (wide wordmarks shorter, compact
   marks taller). The Grammarly, Superhuman, Celonis and Smartly files are
   white versions of their Brandfetch / proposal logos. */
type Mark = { src: string; alt: string; h: number };
const L = (f: string, alt: string, h: number): Mark => ({ src: `/ds-assets/logos/${f}`, alt, h });
const LOGO_ROWS: Mark[][] = [
  [L('smartly-white.png', 'Smartly', 17), L('draftkings-white.svg', 'DraftKings', 28), L('superhuman-white.png', 'Superhuman', 16), L('wix-white.svg', 'Wix', 24), L('pwc-white.svg', 'PwC', 28)],
  [L('celonis-white.png', 'Celonis', 26), L('bcg-white.svg', 'BCG', 19), L('paramount-white.svg', 'Paramount', 28), L('grammarly-white.png', 'Grammarly', 19)],
  [L('white-case-white.svg', 'White & Case', 13), { src: '/conference/onepager/logos/tripadvisor-on-navy.svg', alt: 'Tripadvisor', h: 26 }, L('warner-bros-white.svg', 'Warner Bros.', 28), L('mtv-white.svg', 'MTV', 26)],
];

const FUNDS: { logo: string; carrier: string; fund: string }[] = [
  { logo: '/partners/carriers/cigna.svg', carrier: 'Cigna', fund: 'Health Improvement Fund' },
  { logo: '/partners/carriers/aetna.svg', carrier: 'Aetna', fund: 'Wellness Allowance' },
  { logo: '/partners/carriers/anthem.svg', carrier: 'Anthem', fund: 'Wellness Fund' },
];

/* The gallery strip: every card names the client (Will, 2026-12-07). The
   five clips are the getshortcut.co homepage's "In the room" reel (shortcut
   repo, frontend/data/reels-data.js, where each client is confirmed by the
   clip's original filename; the PwC clip is a facial whatever its CMS record
   says). Clips are in the site-media bucket, posters in public/ds-assets/reels.
   The photos are from the proposal gallery, captioned there with the client,
   and lean to massage so the strip doesn't sell only what the fund won't
   cover. None of these appear elsewhere on the page. */
const MEDIA = 'https://oxigtmlqqfbhzekpdalt.supabase.co/storage/v1/object/public/site-media/reels';
const reel = (slug: string, k: string, v: string, alt: string): GalleryPhoto =>
  ({ img: `/ds-assets/reels/${slug}.webp`, video: `${MEDIA}/${slug}.mp4`, k, v, alt });
const GALLERY: GalleryPhoto[] = [
  reel('nails-warner-bros', 'Manicures', 'Warner Bros. Discovery, Miami', 'On-site manicures at Warner Bros. Discovery in Miami'),
  { img: '/wellness-funds/gallery/wix.png', alt: 'A table massage at Wix', k: 'Table massage', v: 'Wix', pos: 'center 30%' },
  reel('massage-bcg', 'Chair massage', 'BCG, Boston', 'Chair massage at BCG in Boston'),
  { img: `${GAL}/massage/1778730425338-dhy6o2.jpg`, alt: 'The Shortcut massage team at Cencora', k: 'Massage team', v: 'Cencora', pos: 'center 55%' },
  reel('facial-barstool', 'Facials', 'Barstool Sports, New York', 'Express facials at Barstool Sports in New York'),
  { img: `${GAL}/nails/1784325651406-3y869b.png`, alt: 'A manicure at Burberry', k: 'Manicures', v: 'Burberry', pos: 'center 40%' },
  reel('haircut-schrodinger', 'Haircuts', 'Schrödinger, New York', 'On-site haircuts at Schrödinger in New York'),
  reel('massage-pwc', 'Facials', 'PwC, New York', 'Express facials at PwC in New York'),
];

/* Next steps: how Shortcut and the broker work together after this page
   (Will, 2026-12-07), in the shape of getshortcut.co/holiday's "How it
   works" (shortcut repo HolidayDesktop.vue): three coloured cards, each a
   number, a white illustration panel, a title and one or two sentences. */
const WORK_STEPS: { title: string; body: string; fill: string; vis: 'invite' | 'year' | 'intro' }[] = [
  { title: 'We meet with your consultants', fill: '#C7CBFB', vis: 'invite',
    body: 'We walk them through what we do and tailor our standard and custom offerings.' },
  { title: 'We plan the year together', fill: '#FEDC64', vis: 'year',
    body: 'We design recurring programs and themed packages for special days throughout the year, like Employee Appreciation Day, Mental Health Awareness Month and the holidays.' },
  { title: 'You introduce a client', fill: '#9EFAFF', vis: 'intro',
    body: 'You share the programs with your clients. When one is interested, loop in the Shortcut team and we’ll take it from there.' },
];

/* Card 1's calendar, drawn as the holiday page draws its "Pick your date"
   card: the weekdays of December 2026 (the 1st is a Tuesday), with the
   18th picked (Will, 2026-12-07). */
const CAL: (number | null)[] = [null, 1, 2, 3, 4, ...[7, 14, 21].flatMap((m) => [m, m + 1, m + 2, m + 3, m + 4]), 28, 29, 30, 31];
const CAL_PICK = 18;

const YEAR: { when: string; what: string; dot: string }[] = [
  { what: 'Quarterly wellness days', when: 'Jan, Apr, Jul, Oct · Massage', dot: '#003756' },
  { what: 'Employee Appreciation Day', when: 'March · Chair massage', dot: '#FF5050' },
  { what: 'Mental Health Awareness Month', when: 'May · Mindfulness classes', dot: '#FF5050' },
  { what: 'The holidays', when: 'December · Hair, nails and headshots', dot: '#FF5050' },
];

const SLOTS = ['10:00', '10:20', '10:40', '11:00', '11:20', '11:40'];

/* The hero's service pills: the getshortcut.co homepage hero's six, exactly
   (Will, 2026-12-07: "the same as getshortcut.co main hero, with the same
   animations"; shortcut repo frontend/components/HomeHero2.vue). Each drops
   in from above and settles at its own tilt, the bottom row first; on hover
   the name rolls up and a one-word reaction rolls in. */
const PILLS: { label: string; react: string; emoji?: boolean; fill: string; tilt: string; delay: number }[][] = [
  [
    { label: 'Massage', react: 'aaaah', fill: '#9EFAFF', tilt: '-1deg', delay: 0.95 },
    { label: 'Hair', react: 'snip', fill: '#FEDC64', tilt: '2deg', delay: 1.13 },
    { label: 'Beauty', react: 'fresh', fill: '#F7BBFF', tilt: '-1.5deg', delay: 1.31 },
  ],
  [
    { label: 'Meditation', react: 'shhh', fill: '#C7CBFB', tilt: '1.5deg', delay: 0.4 },
    { label: 'Movement', react: '💪', emoji: true, fill: '#A9F0CC', tilt: '-2deg', delay: 0.58 },
    { label: 'Headshots', react: '📸', emoji: true, fill: '#FFCBA6', tilt: '1deg', delay: 0.76 },
  ],
];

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

/** Scrolls a rail one card at a time and reports which card leads (the
 *  partner page's hook). */
function useRail(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const cardW = () => {
    const card = ref.current?.querySelector<HTMLElement>('.spp-how-card, .sc-rc');
    if (!card) return 0;
    return card.offsetWidth + parseFloat(getComputedStyle(card).marginRight || '0');
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => {
      const max = el.scrollWidth - el.clientWidth;
      setActive(max > 0 ? Math.round((el.scrollLeft / max) * (count - 1)) : 0);
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [count]);
  const go = (i: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: ((el.scrollWidth - el.clientWidth) * i) / Math.max(1, count - 1), behavior: 'smooth' });
  };
  const step = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * cardW(), behavior: 'smooth' });
  return { ref, active, go, step };
}

/** A menu service in the shape the shared pop-out reads. */
function toStation(r: RailService, name: string): ModalStation | null {
  const s = MENU_SERVICES.find((m) => m.id === r.id);
  if (!s) return null;
  return {
    name: s.name,
    image: s.image,
    cropArt: !!s.cropArt,
    tint: TINT[r.id],
    imagePos: s.imagePos,
    detail: {
      group: FUND.has(r.id) ? 'Fund eligible' : RATE.has(r.id) ? `10% off for ${name} clients` : 'On site',
      desc: s.desc,
      bring: s.bring.map((b) => [b.lead, b.rest] as [string, string]),
      colKind: s.columnKind,
      items: s.items.map((it) => [it.lead || '', it.rest] as [string, string]),
      metaFooter: s.metaFooter,
      photos: s.photos || [],
      galleryKeys: MENU_GALLERY_KEYS[r.id] || [],
    },
  };
}

/** getshortcut.co, tagged with the broker so visits from this page show in
 *  analytics. */
const siteUrl = (partner: BrokerPartner) => `https://www.getshortcut.co/?utm_source=${partner.slug}&utm_medium=partner_page`;

/** "Learn more at getshortcut.co": the page's one call to action (Will,
 *  2026-12-07: no "book a call" on this page). A pill with the Shortcut mark
 *  in a white disc; navy on light grounds, white on navy. */
function LearnMore({ partner, tone = 'navy' }: { partner: BrokerPartner; tone?: 'navy' | 'white' }) {
  return (
    <a className={`bpp-learn bpp-learn--${tone}`} href={siteUrl(partner)} target="_blank" rel="noopener noreferrer">
      <span className="bpp-learn-mark"><img src="/ds-assets/brand/shortcut-symbol-coral.svg" alt="" /></span>
      <span className="bpp-learn-t">Learn more at <b>getshortcut.co</b></span>
      <ArrowUpRight size={18} strokeWidth={2.5} aria-hidden="true" />
    </a>
  );
}

function Nav({ partner }: { partner: BrokerPartner }) {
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
          <span className="sw-co-logo"><img src={partner.logo} alt={partner.name} /></span>
          <span className="sw-co-t">Prepared for {partner.name}</span>
        </span>
        <a className="sw-nav-cta" href={siteUrl(partner)} target="_blank" rel="noopener noreferrer">Visit getshortcut.co</a>
      </div>
    </div>
  );
}

function HowVisual({ c }: { c: HowCard }) {
  if (c.vis === 'logos') {
    /* Each track holds its row twice and slides half its width, so the loop
       never jumps; the second copy is hidden from screen readers. */
    const marks = LOGO_ROWS.flat();
    return (
      <div className="bpp-logos">
        <p className="bpp-about-n">500<span>+</span></p>
        <p className="bpp-about-l">companies work with Shortcut</p>
        <div className="bpp-logos-row">
          <div className="bpp-logos-track">
            {[0, 1].map((pass) => marks.map((m) => (
              <img key={`${pass}${m.alt}`} src={m.src} alt={pass ? '' : m.alt} aria-hidden={pass ? true : undefined} style={{ height: m.h }} />
            )))}
          </div>
        </div>
      </div>
    );
  }
  if (c.vis === 'photo') {
    return (
      <>
        <img src={c.img} alt={c.alt || c.cap} className="spp-photo-img" style={c.pos ? { objectPosition: c.pos } : undefined} />
        {c.cap && <span className="spp-chip">{c.cap}</span>}
      </>
    );
  }
  if (c.vis === 'funds') {
    return (
      <div className="spp-mock-wrap" style={{ background: c.fill }}>
        <div className="spp-leads">
          <div className="spp-leads-top"><span>Carrier wellness funds</span><span className="spp-leads-ex">Reset yearly</span></div>
          {FUNDS.map((f) => (
            <div key={f.carrier} className="spp-lead">
              <img src={f.logo} alt={f.carrier} className="bpp-carrier" />
              <span className="spp-lead-n">{f.fund}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

/* The white panel on each next-steps card. Illustrations only, hidden from
   screen readers; the card's title and sentence carry the meaning. */
function WorkVisual({ vis, partner }: { vis: 'invite' | 'year' | 'intro'; partner: BrokerPartner }) {
  if (vis === 'invite') {
    return (
      <div className="bpp-wt-panel" aria-hidden="true">
        <div className="bpp-wt-cal-top"><span className="bpp-wt-inv-t">December</span><span className="bpp-wt-label">Weekdays</span></div>
        <div className="bpp-wt-cal">
          {['M', 'T', 'W', 'T', 'F'].map((d, i) => <span key={`h${i}`} className="bpp-wt-cal-h">{d}</span>)}
          {CAL.map((d, i) => (d === null
            ? <span key={`e${i}`} />
            : <span key={d} className={`bpp-wt-cal-d${d === CAL_PICK ? ' is-pick' : ''}`}>{d}</span>))}
        </div>
      </div>
    );
  }
  if (vis === 'year') {
    return (
      <div className="bpp-wt-panel" aria-hidden="true">
        <div className="bpp-wt-yr-top"><span className="bpp-wt-inv-t">A client’s year</span><span className="bpp-wt-chip">Sample</span></div>
        {YEAR.map((y) => (
          <div key={y.what} className="bpp-wt-yr-row">
            <span className="bpp-wt-dot" style={{ background: y.dot }} />
            <span>
              <span className="bpp-wt-yr-what">{y.what}</span>
              <span className="bpp-wt-yr-when">{y.when}</span>
            </span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="bpp-wt-panel" aria-hidden="true">
      <div className="bpp-wt-mail-row"><span className="bpp-wt-mail-k">From</span><img src={partner.logo} alt="" className="bpp-wt-mail-logo" /></div>
      <div className="bpp-wt-mail-row"><span className="bpp-wt-mail-k">To</span>Head of People</div>
      <div className="bpp-wt-mail-row"><span className="bpp-wt-mail-k">Cc</span>Shortcut</div>
      <p className="bpp-wt-mail-subj">Meet Shortcut, our wellness partner</p>
      <span className="bpp-wt-bar" /><span className="bpp-wt-bar bpp-wt-bar--short" />
      <div className="bpp-wt-reply">
        <span className="bpp-wt-mark"><img src="/ds-assets/brand/shortcut-symbol-coral.svg" alt="" /></span>
        <span>
          <span className="bpp-wt-reply-hd"><b>Shortcut</b><span>Reply</span></span>
          <span className="bpp-wt-reply-b">Thanks for the intro! Here are a few times to plan your first visit.</span>
        </span>
      </div>
    </div>
  );
}

function Page({ partner }: { partner: BrokerPartner }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const gallery = useGalleryByKey();
  const how = useRail(HOW_CARDS.length);
  const menu = useRail(RAIL_SERVICES.length);
  const stations = useMemo(() => RAIL_SERVICES.map((r) => toStation(r, partner.name)).filter((s): s is ModalStation => !!s), [partner.name]);

  return (
    <div className="sp sw-page spp bpp">
      <Nav partner={partner} />

      {/* ══════════ HERO ══════════ */}
      <Sec className="sw-sec--navy spp-hero" label="Hero">
        <div className="sw-wrap">
          <div className="spp-hero-top">
            <div className="spp-hero-copy">
              <h1 className="sw-h1 sw-in-rise sp-hero-h1 spp-hero-h1">
                A wellness partner that shows up for you <span className="sp-aqua bpp-h1-b">and your clients.</span>
              </h1>
              <p className="sw-lead sw-in-rise spp-hero-lead">
                Refer your most valued clients with confidence. Many have a Cigna, Aetna or Anthem wellness fund and want a vendor they can trust to use it. We plan every visit with them directly and run it start to finish.
              </p>
              <div className="sw-in-rise sp-hero-ctas">
                <a className="sw-btn sw-btn--coral" href="#how-it-works">See how it works</a>
                <a className="sp-hero-talk bpp-hero-link" href={siteUrl(partner)} target="_blank" rel="noopener noreferrer">Learn more at getshortcut.co<ArrowUpRight size={16} strokeWidth={2.6} aria-hidden="true" /></a>
              </div>
            </div>
            <div className="hb-pile" aria-label="Services">
              {PILLS.map((row, r) => (
                <div key={r} className="hb-pile-row">
                  {row.map((p) => (
                    <a key={p.label} href="#services" className="hb-pill" style={{ background: p.fill, animationDelay: `${p.delay}s`, ['--tilt' as string]: p.tilt } as React.CSSProperties}>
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
                {/* The getshortcut.co homepage hero's clip (HomeHero2.vue), from
                    the site-media bucket; the poster shows until it plays. */}
                <img src="/ds-assets/gallery/cencora-massage-poster.webp" alt="" className="spp-photo-img" />
                <video
                  className="spp-photo-img"
                  src={CENCORA_CLIP}
                  poster="/ds-assets/gallery/cencora-massage-poster.webp"
                  autoPlay
                  muted
                  loop
                  playsInline
                  aria-label="Chair massage at Cencora"
                />
                <span className="spp-photo-cap">Chair massage at Cencora</span>
              </div>
            </div>

            {/* The booking an employee makes, on the client's own page. */}
            <div className="hpm-book">
              <div className="hpm-book-card">
                <div className="hpm-book-hd">
                  <span className="spp-yourlogo">Client logo</span>
                  <span className="hpm-book-sep" />
                  <span className="spp-book-conf">Wellness Day</span>
                </div>
                <div className="hpm-book-body">
                  <div className="hb-panel hb-p1">
                    <p className="hpm-bt">Pick your service</p>
                    <div className="hpm-opts">
                      <div className="hpm-opt hpm-opt--on">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Massage</span><span className="hpm-opt-sub">15 min · chair</span></span>
                        <span className="hb-radio"><i /></span>
                      </div>
                      <div className="hpm-opt">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Assisted stretch</span><span className="hpm-opt-sub">20 min · one on one</span></span>
                        <span className="hpm-radio-off" />
                      </div>
                      <div className="hpm-opt">
                        <span className="hpm-opt-txt"><span className="hpm-opt-name">Mindfulness</span><span className="hpm-opt-sub">30 min · on Zoom</span></span>
                        <span className="hpm-radio-off" />
                      </div>
                    </div>
                  </div>
                  <div className="hb-panel hb-p2">
                    <p className="hpm-bt">Pick your time</p>
                    <p className="spp-book-svc">Chair massage · 15 min</p>
                    <div className="hpm-slots">
                      {SLOTS.map((t) => <span key={t} className={`hpm-slot${t === '10:40' ? ' spp-slot-on' : ''}`}>{t}</span>)}
                    </div>
                    <span className="hpm-cta">Book Thursday 10:40</span>
                  </div>
                  <div className="hb-panel hb-p3">
                    <span className="hb-check">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    <p className="hpm-booked">You’re booked!</p>
                    <p className="hpm-booked-meta">Chair massage · Thursday, 10:40 am<br />Wellness Day</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="spp-conf">
              <p className="spp-conf-k">For {partner.name} clients</p>
              <p className="spp-conf-t">10% off hair, nails, facials and headshots</p>
            </div>
          </div>
        </div>
      </Sec>

      {/* ══════════ HOW IT WORKS (a carousel, About Shortcut first) ══════════ */}
      <Sec id="how-it-works" className="sw-sec--lap sw-sec--surface spp-how bpp-how3" label="How it works">
        <div className="sw-wrap">
          <div className="sw-head sw-head--center">
            <p className="sw-kicker sw-in-fade">Why partner with Shortcut</p>
            <h2 className="sw-h2 sw-in-rise">What you get<br /><span className="sp-coral">from working with us.</span></h2>
          </div>
        </div>
        <div className="sw-srail" ref={how.ref}>
          <ol className="sw-srail-track bpp-list-reset">
            {HOW_CARDS.map((c) => (
              <li key={c.k} className="spp-how-card">
                <div className="spp-how-vis"><HowVisual c={c} /></div>
                <div className="spp-how-txt">
                  <p className="spp-how-k">{c.k.replace('{name}', partner.name)}</p>
                  <h3 className="spp-how-h">{c.title.replace('{name}', partner.name)}</h3>
                  <p className="spp-how-p">{c.body.replace('{name}', partner.name)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="sw-wrap">
          <div className="spp-rail-nav">
            <button type="button" className="sw-snav" onClick={() => how.step(-1)} aria-label="Previous card"><Chevron dir={-1} /></button>
            <span className="spp-dots">
              {HOW_CARDS.map((c, i) => (
                <button key={c.k} type="button" className="spp-dot" aria-label={`Card ${i + 1}`} aria-current={how.active === i} onClick={() => how.go(i)} />
              ))}
            </span>
            <button type="button" className="sw-snav" onClick={() => how.step(1)} aria-label="Next card"><Chevron dir={1} /></button>
          </div>
        </div>
      </Sec>

      {/* ══════════ WHAT SETS SHORTCUT APART (the homepage's section) ══════════ */}
      <Sec id="apart" className="sw-sec--lap spp-apart" label="What sets Shortcut apart">
        <div className="sw-wrap">
          <div className="sw-head sw-head--center" style={{ marginBottom: 56 }}>
            <p className="sw-kicker sw-in-fade">What sets Shortcut apart</p>
            <h2 className="sw-h2 sw-in-rise">Loved by employees.<br /><span className="sp-coral">Effortless for employers.</span></h2>
          </div>
          <HomeApart />
        </div>
      </Sec>

      {/* ══════════ SERVICES (the flip-card rail) ══════════ */}
      <Sec id="services" className="sw-sec--lap sw-sec--surface spp-stations" label="Services">
        <div className="sw-wrap">
          <div className="spp-head-row">
            <div className="sw-head">
              <p className="sw-kicker sw-in-fade">Services</p>
              <h2 className="sw-h2 sw-in-rise">Every service we offer,<br /><span className="sp-coral">and what healthcare covers.</span></h2>
            </div>
            <div className="spp-snav">
              <button type="button" className="sw-snav" onClick={() => menu.step(-1)} aria-label="Scroll left"><Chevron dir={-1} /></button>
              <button type="button" className="sw-snav" onClick={() => menu.step(1)} aria-label="Scroll right"><Chevron dir={1} /></button>
            </div>
          </div>
        </div>
        <div className="sw-srail" ref={menu.ref}>
          <div className="sw-srail-track">
            {RAIL_SERVICES.map((s, i) => (
              <div key={s.id} className="sc-rc">
                <button type="button" className="sc-rc-hit" aria-label={`More about ${s.name.toLowerCase()}`} onClick={() => setOpenIdx(i)} />
                <span className="sc-rc-tile">
                  <span className="sc-rc-face">
                    <span className="sc-rc-img" style={{ backgroundColor: TINT[s.id], backgroundImage: `url('/conference/services/${s.art}')` }} />
                    <span className="bpp-flags">
                      {FUND.has(s.id) && <span className="sc-rc-flag sc-rc-flag--fund">Fund eligible</span>}
                      {RATE.has(s.id) && <span className="sc-rc-flag sc-rc-flag--rate">10% off for {partner.name} clients</span>}
                      {s.remote && s.id !== 'somatic-movement' && <span className="sc-rc-flag sc-rc-flag--remote">On Zoom too</span>}
                    </span>
                  </span>
                  <span className="sc-rc-face sc-rc-face--back" style={{ background: TINT[s.id] }}>
                    <span className="sc-rc-bk">{s.name}</span>
                    <span className="sc-rc-bq">{BACK[s.id]}</span>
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
            <p className="sw-kicker sw-in-fade">Gallery</p>
            <h2 className="sw-h2 sw-in-rise">What a wellness day<br /><span className="sp-aqua">looks like.</span></h2>
          </div>
        </div>
        <GalleryStrip photos={GALLERY} />
      </Sec>

      {/* ══════════ PRICING (getshortcut.co/holiday's builder) ══════════
          The Sequoia call's second ask: simple yearly programs at a few
          price points. No packages: fund-eligible services and the 10%
          services, sized to the team, at one visit, quarterly or monthly. */}
      <Sec id="packages" className="sw-sec--lap sw-sec--surface bpp-packages" label="Packages">
        <div className="sw-wrap">
          <div className="sw-head" style={{ marginBottom: 48 }}>
            <p className="sw-kicker sw-in-fade">Sample pricing</p>
            <h2 className="sw-h2 sw-in-rise bpp-price-h2">Build a sample program for a client <span className="sp-coral">in three steps.</span></h2>
          </div>
          <div className="sp-tw">
            <BrokerPricing partner={partner.name} cta={<LearnMore partner={partner} tone="white" />} />
          </div>
        </div>
      </Sec>

      {/* ══════════ PROOF (the getshortcut.co homepage's DraftKings block) ══════════
          Will, 2026-12-07: "just the normal draftkings proof section", at
          the bottom. Ported from shortcut repo frontend/components/
          HomeProblemProof.vue (the Proof band): the head with the 87% ring,
          then the DraftKings photo beside the navy quote card with its
          service pills and figures, all as the homepage has them. */}
      <Sec id="proof" className="sw-sec--lap sw-sec--surface bpp-proof" label="Proof">
        <div className="sw-wrap">
          <div className="bpp-proof-head">
            <div className="sw-head">
              <p className="sw-kicker sw-in-fade">Proof</p>
              <h2 className="sw-h2 sw-in-rise">Booked once. <span className="sp-coral">Kept forever.</span></h2>
            </div>
            <div className="bpp-ring-row sw-in-rise">
              <div className="bpp-ring">
                <svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(0,55,86,.12)" strokeWidth="8" />
                  <circle className="bpp-ring-arc" cx="50" cy="50" r="44" fill="none" stroke="#FF5050" strokeWidth="8" strokeLinecap="round" strokeDasharray="276.5" />
                </svg>
                <span className="bpp-ring-n">87%</span>
              </div>
              <p className="bpp-ring-t">of clients book us again after the first event.<br /><span>Shortcut data, 2025 to 2026</span></p>
            </div>
          </div>
          <div className="bpp-dk sw-in-rise">
            <div className="bpp-dk-photo" role="img" aria-label="Shortcut massage day at DraftKings" />
            <div className="bpp-dk-card">
              <div className="bpp-dk-top">
                <img src="/ds-assets/logos/draftkings-white.svg" alt="DraftKings" className="bpp-dk-logo" />
                <p className="bpp-dk-quote">“Shortcut has become an extension of the DraftKings family.”</p>
                <div className="bpp-dk-who">
                  <span className="bpp-dk-av" role="img" aria-label="Christian W." />
                  <div><p className="bpp-dk-name">Christian W.</p><p className="bpp-dk-role">Employee Experience Specialist, DraftKings</p></div>
                </div>
              </div>
              <div className="bpp-dk-bottom">
                <div className="bpp-dk-pills">
                  {[['massage', 'Massage'], ['hair-v3', 'Hair'], ['facial', 'Facials'], ['headshot', 'Headshots']].map(([f, n]) => (
                    <span key={n} className="bpp-dk-pill"><span className="bpp-dk-pill-ic"><img src={`/ds-assets/services/${f}.webp`} alt="" loading="lazy" /></span>{n}</span>
                  ))}
                </div>
                <div className="bpp-dk-figs">
                  <div><p className="bpp-dk-fig">71</p><p className="bpp-dk-figl">events in 2026</p></div>
                  <div><p className="bpp-dk-fig">5</p><p className="bpp-dk-figl">office locations</p></div>
                  <div><p className="bpp-dk-fig bpp-dk-fig--aqua">100%</p><p className="bpp-dk-figl">of slots filled</p></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Sec>

      {/* ══════════ NEXT STEPS (how we work together) + FOOTER ══════════ */}
      <Sec id="next" className="sw-sec--lap sp-next spp-next" label="Next steps">
        <div className="sw-wrap">
          <div className="sw-head">
            <p className="sw-kicker sw-in-fade">Next steps</p>
            <h2 className="sw-h2 sw-in-rise">How we’ll work <span className="sp-coral">with {partner.name}.</span></h2>
          </div>
          <ol className="bpp-wt">
            {WORK_STEPS.map((w, i) => (
              <li key={w.title} className="bpp-wt-card sw-in-rise" style={{ background: w.fill, animationDelay: `${0.06 * (i + 1)}s` }}>
                <span className="bpp-wt-n">{i + 1}</span>
                <WorkVisual vis={w.vis} partner={partner} />
                <div>
                  <h3 className="bpp-wt-h">{w.title}</h3>
                  <p className="bpp-wt-p">{w.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="bpp-wt-cta sw-in-rise"><LearnMore partner={partner} /></div>
          <div className="sw-footer-panel spp-foot">
            <div className="sp-foot-l">
              <img src="/conference/shortcut-logo-white.svg" alt="Shortcut" className="sp-foot-logo" />
              <span className="sp-foot-sep" />
              <span className="spp-foot-pill"><img src={partner.logo} alt={partner.name} /></span>
            </div>
            <p className="sp-foot-t">Prepared for {partner.name}</p>
          </div>
        </div>
      </Sec>

      {/* Portalled out of the page root, so the page's element defaults
          never restyle the shared pop-out. */}
      {openIdx !== null && stations[openIdx] && createPortal(
        <StationModal
          stations={stations}
          index={openIdx}
          gallery={gallery}
          onClose={() => setOpenIdx(null)}
          onGo={setOpenIdx}
        />,
        document.body,
      )}
    </div>
  );
}

export default function BrokerPartnerPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const partner = brokerPartnerBySlug(slug);

  useEffect(() => {
    if (!partner) return;
    document.title = `Shortcut × ${partner.name} · Carrier wellness funds`;
    /* In-page anchors glide, as on the website. */
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) html.style.scrollBehavior = 'smooth';
    return () => { html.style.scrollBehavior = prev; };
  }, [partner]);

  if (!partner) {
    return (
      <div className="min-h-screen bg-neutral-light-gray font-['Outfit',system-ui,sans-serif] flex items-center justify-center">
        <p className="text-[16px] font-medium text-shortcut-navy-blue">This page does not exist.</p>
      </div>
    );
  }

  return <Page partner={partner} />;
}

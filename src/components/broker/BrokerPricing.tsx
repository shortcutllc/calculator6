import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { BACK, PARTNER_RATE } from './brokerServices';
import '../../styles/proposal-refresh.css';

/* ─────────────────────────────────────────────
   The broker partner page's pricing builder: what a program would cost one
   of the broker's clients.

   DESIGN is getshortcut.co/holiday's builder, element for element (Will,
   2026-12-07: "match the getshortcut.co/holiday page more in terms of
   designs of elements, cards etc."; shortcut repo frontend/components/
   HolidayDesktop.vue, HolidaySvcCard.vue and composables/useHolidayModel.js):
   the three coloured step cards with navy arrows, the yellow offer banner,
   the 88px navy and white tiles, the tick grid of services, one V2 proposal
   card per ticked service with its format switch and "What's involved"
   facts, the grey breakdown bar and the sticky navy summary with its
   checklist.

   NO PACKAGES (Will, same day): step 3 is the services themselves, in two
   groups, fund eligible and 10% off beauty and headshots. Each group is a
   dropdown, closed at first, whose header names what is ticked (Will: the
   section is a sample, condensed). It opens with
   chair massage and mindfulness ticked, for 50 people, at the quarterly
   rate, so the first thing a broker sees is a priced, fund-eligible program.

   PRICING is the holiday page's model (shortcut repo data/holiday-data.js):
     appointments   staffed for the whole team over a 4 hour visit,
                    Pros = max(1, ceil(people / ((60 / minutes) x 4))),
                    at $150 per Pro per hour; every person gets one
                    appointment. The rate itself is never printed
                    (CLAIMS_VERIFICATION publishes only $135 quarterly and
                    $127.50 monthly).
     headshots      $450 per photographer hour plus $25 per retouched
                    portrait (Will, 2026-10-08, the holiday page's rate; the
                    proposal engine still says $400)
     group sessions one flat price per session by length (GROUP_PRICES)
     partner rate   10% off hair, nails, facials and headshots
     repeat booking 10% off at 4+ visits a year, 15% at 9+, after the
                    partner rate: the two stack (Will, 2026-12-07)
   ───────────────────────────────────────────── */

const VISIT_HOURS = 4;
const APPT_RATE = 150;
const HEADSHOT_RATE = 450;
const HEADSHOT_RETOUCH = 25;
const GROUP_PRICES: Record<string, Record<number, number>> = {
  mindfulness: { 30: 1250, 60: 1500 },
  'sound-bath': { 30: 1250, 60: 1500 },
  'somatic-movement': { 30: 1500, 60: 1750 },
  'dance-cardio': { 30: 1000, 60: 1250 },
  'strength-sculpt': { 30: 1000, 60: 1250 },
  yoga: { 30: 650, 60: 1250 },
};

interface Svc {
  id: string;
  name: string;
  tint: string;
  art: string;
  fund: boolean;
  /** Appointment length in minutes; absent for group sessions. */
  len?: number;
  /** One line for the tick tile, from the holiday page's service list. */
  short: string;
  /** The Pro, plural, as the service pages name them. */
  pro: string;
}

const SERVICES: Svc[] = [
  { id: 'massage', name: 'Massage', tint: '#9EFAFF', art: 'massage.png', fund: true, len: 20, pro: 'Massage Pros',
    short: 'Seated and fully clothed. Neck, shoulders and back, anywhere in the office.' },
  { id: 'assisted-stretch', name: 'Assisted stretch', tint: '#FFCBA6', art: 'assisted-stretch.png', fund: true, len: 20, pro: 'Stretch specialists',
    short: 'Certified specialists release desk tightness.' },
  { id: 'mindfulness', name: 'Mindfulness', tint: '#C7CBFB', art: 'mindfulness.png', fund: true, pro: 'Facilitators',
    short: 'Guided meditation and one practical tool for the desk.' },
  { id: 'sound-bath', name: 'Sound bath', tint: '#C7CBFB', art: 'crystal-sound-bath.png', fund: true, pro: 'Facilitators',
    short: 'Crystal singing bowls. Sit or lie down, no experience needed.' },
  { id: 'yoga', name: 'Yoga', tint: '#A9F0CC', art: 'yoga.png', fund: true, pro: 'Instructors',
    short: 'Chair yoga in any conference room, no mats needed.' },
  { id: 'strength-sculpt', name: 'Strength & sculpt', tint: '#FFCBA6', art: 'strength-sculpt.png', fund: true, pro: 'Instructors',
    short: 'A full body class scaled to whoever is in the room.' },
  { id: 'dance-cardio', name: 'Dance cardio', tint: '#A9F0CC', art: 'dance-cardio.png', fund: true, pro: 'Instructors',
    short: 'An upbeat, music driven class. No experience needed.' },
  { id: 'somatic-movement', name: 'Somatic movement', tint: '#C7CBFB', art: 'somatic-movement.png', fund: true, pro: 'Facilitators',
    short: 'Gentle movement first, crystal sound bath second.' },
  { id: 'hair', name: 'Hair', tint: '#FEDC64', art: 'hair-v3.png', fund: false, len: 30, pro: 'Stylists',
    short: 'Cuts, blowouts, styling and beard trims.' },
  { id: 'nails', name: 'Nails', tint: '#F7BBFF', art: 'nails.png', fund: false, len: 30, pro: 'Nail technicians',
    short: 'Classic or gel manicures, right at the office.' },
  { id: 'facials', name: 'Facials', tint: '#F7BBFF', art: 'facial.png', fund: false, len: 20, pro: 'Estheticians',
    short: 'Express facials from licensed estheticians.' },
  { id: 'headshots', name: 'Headshots', tint: '#9EFAFF', art: 'headshot.png', fund: false, len: 10, pro: 'Photographers',
    short: 'Retouched portraits with posing guidance and several backdrops.' },
];
const isGroup = (s: Svc) => !s.len;
const artUrl = (file: string) => `/conference/services/${file}`;

/** The holiday page's massage formats (MASSAGE_TYPE_DESC). */
const MASSAGE_DESC = {
  chair: 'Recharge during the workday with a seated massage focused on relieving tension in the neck, shoulders, back, and arms.',
  table: 'Table massage offers a deeper, longer experience in a quiet space we set up at the office. Therapists work through full-body tension with oils and aromatherapy.',
};

/** The space each service needs, as the service pages say it (holiday-data.js SPACE). */
const SPACE: Record<string, [string, string]> = {
  room: ['A room or quiet corner, and an outlet', 'Privacy screens optional; we set up and pack out around the client’s schedule'],
  table: ['A room that closes and an outlet', 'We bring the tables, linens, music and aromatherapy'],
  facials: ['A room that closes and an outlet', 'The esthetician brings the products, linens and music'],
  nails: ['A meeting room or a lounge', 'A small table per technician, no plumbing'],
  headshots: ['A meeting room', 'The photographer brings the backdrop and lighting'],
  group: ['A room and an outlet, or a video link', 'We set up before the first attendee arrives'],
};

export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

type Cadence = 'once' | 'q' | 'm';
const CADENCES: { k: Cadence; label: string; sub: string; visits: number; pct: number; row: string }[] = [
  { k: 'once', label: 'One visit', sub: 'Standard rate', visits: 1, pct: 0, row: 'One visit' },
  { k: 'q', label: 'Quarterly', sub: '4+ visits a year, save 10%', visits: 4, pct: 0.10, row: 'Quarterly, 4 visits a year' },
  { k: 'm', label: 'Monthly', sub: '9+ visits a year, save 15%', visits: 12, pct: 0.15, row: 'Monthly, 12 visits a year' },
];

/* The holiday builder's tiles (`TILE`, `ON`, `OFF`). */
const TILE = 'h-[88px] rounded-[20px] cursor-pointer flex flex-col items-start justify-center gap-1 px-6 text-left box-border transition-[border-color,box-shadow] duration-150';
const ON = 'bg-[#003756] text-white border-2 border-[#003756] shadow-[0_10px_24px_rgba(3,34,50,.18)]';
const OFF = 'bg-white text-[#003756] border-2 border-[#E2E9E8]';
const META = 'text-[#45596A]';

/* Stroke icons for the three facts (HolidaySvcCard.vue). */
const ICON = {
  team: 'M15.5 19v-1.2a3.3 3.3 0 0 0-3.3-3.3H6.8a3.3 3.3 0 0 0-3.3 3.3V19M9.5 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM20.5 19v-1.2a3.3 3.3 0 0 0-2.5-3.2M15.3 4.8a3.2 3.2 0 0 1 0 6',
  room: 'M3.5 20h17M6 20V4.8c0-.4.4-.8.8-.8h10.4c.4 0 .8.4.8.8V20M14.2 12.2v.1',
  join: 'M4.8 5h14.4c.7 0 1.3.6 1.3 1.3v12.4c0 .7-.6 1.3-1.3 1.3H4.8c-.7 0-1.3-.6-1.3-1.3V6.3c0-.7.6-1.3 1.3-1.3ZM3.5 9.5h17M8 3v3.5M16 3v3.5M9 14.6l2 2 4-4',
};

function Tick({ stroke = '#fff', size = 14 }: { stroke?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StepHead({ n, title, fill }: { n: number; title: string; fill: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full text-[15px] font-extrabold text-[#003756]" style={{ background: fill }}>{n}</span>
      <h3 className="m-0 text-[24px] font-bold leading-[1.15] tracking-[-.025em] text-[#003756]">{title}</h3>
    </div>
  );
}

/** `cta` is the summary card's call to action (the page's "Learn more at
 *  getshortcut.co"). */
export default function BrokerPricing({ partner, cta }: { partner: string; cta: ReactNode }) {
  const [g, setG] = useState<number>(50);
  const [gCustom, setGCustom] = useState(false);
  const [cad, setCad] = useState<Cadence>('q');
  const [on, setOn] = useState<Record<string, boolean>>({ massage: true, mindfulness: true });
  const [len, setLen] = useState<Record<string, 30 | 60>>({});
  const [fmt, setFmt] = useState<'chair' | 'table'>('chair');
  const [openGrp, setOpenGrp] = useState<Record<string, boolean>>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const cadO = CADENCES.find((c) => c.k === cad)!;

  /** One service's line for this team size: Pros, appointments and price. */
  const lineFor = (s: Svc) => {
    if (isGroup(s)) {
      const L = len[s.id] || 30;
      return { pros: 0, appts: 0, cost: GROUP_PRICES[s.id][L], len: L };
    }
    const people = Math.max(1, g);
    const pros = Math.max(1, Math.ceil(people / ((60 / (s.len || 20)) * VISIT_HOURS)));
    const cost = s.id === 'headshots'
      ? pros * VISIT_HOURS * HEADSHOT_RATE + people * HEADSHOT_RETOUCH
      : pros * VISIT_HOURS * APPT_RATE;
    return { pros, appts: people, cost, len: s.len || 20 };
  };

  const lines = useMemo(
    () => SERVICES.filter((s) => on[s.id]).map((s) => ({ s, ...lineFor(s) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [on, len, g],
  );
  const list = lines.reduce((t, l) => t + l.cost, 0);
  const rateList = lines.filter((l) => !l.s.fund).reduce((t, l) => t + l.cost, 0);
  const partnerSave = rateList * PARTNER_RATE;
  const repeatSave = (list - partnerSave) * cadO.pct;
  const perVisit = list - partnerSave - repeatSave;
  const total = perVisit * cadO.visits;
  const fundPart = lines.filter((l) => l.s.fund).reduce((t, l) => t + l.cost, 0) * (1 - cadO.pct) * cadO.visits;
  const lineName = (s: Svc) => (s.id === 'massage' ? (fmt === 'table' ? 'Table massage' : 'Chair massage') : s.name);

  const scrollTo = (id: string) => {
    const el = rootRef.current?.querySelector<HTMLElement>(`#${id}`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: 'smooth' });
  };

  const rail = [
    { n: 1, id: 'bp-team', t: 'Tell us the team size', v: `${g} people`, fill: '#9EFAFF' },
    { n: 2, id: 'bp-often', t: 'Choose how often', v: cadO.row, fill: '#FEDC64' },
    { n: 3, id: 'bp-build', t: 'Pick the services', v: lines.length ? `${lines.length} service${lines.length > 1 ? 's' : ''} on` : 'Pick services', fill: '#F7BBFF' },
  ];

  const tickTile = (s: Svc) => {
    const ticked = !!on[s.id];
    const l = lineFor(s);
    const price = s.fund ? money(l.cost) : `${money(l.cost * (1 - PARTNER_RATE))}, 10% off`;
    return (
      <button
        key={s.id}
        type="button"
        role="checkbox"
        aria-checked={ticked}
        onClick={() => setOn((v) => ({ ...v, [s.id]: !v[s.id] }))}
        className={`flex items-center gap-4 rounded-[20px] bg-white py-3 pl-3 pr-5 text-left transition-[border-color,box-shadow] duration-150 ${ticked ? 'border-2 border-[#003756] shadow-[0_8px_20px_rgba(3,34,50,.10)]' : 'border-2 border-[#E2E9E8]'}`}
      >
        <span className="relative h-[60px] w-[60px] flex-none overflow-hidden rounded-[14px]" style={{ background: s.tint }}>
          <span className="absolute inset-[-10%] bg-cover bg-[center_30%] bg-no-repeat" style={{ backgroundImage: `url('${artUrl(s.art)}')` }} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[16px] font-bold tracking-[-.015em] text-[#003756]">{s.name}</span>
          <span className={`text-[13px] font-medium leading-[1.4] ${META}`}>{s.short}</span>
          <span className="mt-0.5 text-[13px] font-bold text-[#003756]">
            {isGroup(s) ? `Group session, ${price}` : `${s.len} min appointments, ${price}`}
          </span>
        </span>
        <span className={`grid h-[26px] w-[26px] flex-none place-items-center rounded-[8px] ${ticked ? 'bg-[#003756]' : 'bg-white border-2 border-[#C9D6D4]'}`}>
          {ticked && <Tick />}
        </span>
      </button>
    );
  };

  return (
    <div ref={rootRef} className="pv-root !bg-transparent">
      {/* ── The step rail: the holiday page's three coloured cards, a big
             faint numeral, the current choice in a white pill, and navy
             arrows between them. ── */}
      <ol className="m-0 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-3">
        {rail.map((r, i) => (
          <li key={r.id} className="relative flex">
            <button
              type="button"
              onClick={() => scrollTo(r.id)}
              className="relative flex min-h-[200px] flex-1 flex-col overflow-hidden rounded-[28px] p-7 text-left transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(3,34,50,.14)]"
              style={{ background: r.fill }}
            >
              <span aria-hidden="true" className="absolute right-5 bottom-[-22px] text-[150px] font-extrabold leading-none tracking-[-.06em] text-[rgba(0,55,86,.10)]">{r.n}</span>
              <span className="relative text-[12px] font-extrabold uppercase tracking-[.09em] text-[#003756] opacity-70">Step {r.n}</span>
              <span className="relative mt-3 text-[24px] font-bold leading-[1.15] tracking-[-.025em] text-[#003756]">{r.t}</span>
              <span className="relative mt-auto pt-7">
                <span className="inline-flex h-9 max-w-full items-center gap-2 overflow-hidden whitespace-nowrap rounded-full bg-white px-4 text-[14.5px] font-bold text-[#003756] shadow-[0_2px_8px_rgba(3,34,50,.08)]">
                  <span className="h-2 w-2 flex-none rounded-full bg-[#FF5050]" />
                  <span className="truncate">{r.v}</span>
                </span>
              </span>
            </button>
            {i < rail.length - 1 && (
              <span aria-hidden="true" className="absolute right-[-24px] top-1/2 z-[2] -mt-3.5 hidden h-7 w-7 place-items-center rounded-full bg-[#003756] shadow-[0_4px_12px_rgba(3,34,50,.24)] md:grid">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 12h13M12.5 6l6 6-6 6" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-16 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-14">
          {/* The offer banner, where the holiday page has its holiday offer. */}
          <div className="flex items-center gap-6 rounded-[24px] border border-[rgba(254,220,100,.9)] bg-[rgba(254,220,100,.28)] px-7 py-6">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="m-0 text-[12px] font-extrabold uppercase tracking-[.09em] text-[#003756]">For {partner} clients</p>
              <p className="m-0 text-[18px] font-extrabold leading-[1.3] tracking-[-.015em] text-[#003756]">Hair, nails, facials and headshots are 10% off.</p>
              <p className={`m-0 text-[15px] font-semibold leading-[1.45] ${META}`}>Book 4+ visits a year to save 10%, or 9+ to save 15%. The two discounts stack.</p>
            </div>
          </div>

          {/* ── Step 1: team size ── */}
          <section id="bp-team" className="flex scroll-mt-[110px] flex-col gap-6">
            <StepHead n={1} title="How many people?" fill="#9EFAFF" />
            <div role="group" aria-label="People at the office" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[25, 50, 75].map((n) => {
                const sel = !gCustom && g === n;
                return (
                  <button key={n} type="button" aria-pressed={sel} onClick={() => { setG(n); setGCustom(false); }} className={`${TILE} ${sel ? ON : OFF}`}>
                    <span className="text-[26px] font-extrabold leading-none tracking-[-.03em]">{n}</span>
                    <span className={`text-[13px] font-semibold ${sel ? 'text-white/75' : META}`}>people</span>
                  </button>
                );
              })}
              {!gCustom ? (
                <button type="button" onClick={() => setGCustom(true)} className={`${TILE} ${OFF}`}>
                  <span className="text-[18px] font-extrabold leading-none tracking-[-.02em]">Custom</span>
                  <span className={`text-[13px] font-semibold ${META}`}>Enter a number</span>
                </button>
              ) : (
                <div className={`${TILE} ${ON} !flex-row !items-center !gap-2 !pl-6 !pr-3`}>
                  <label className="flex min-w-0 flex-1 cursor-text flex-col items-start gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={5000}
                      autoFocus
                      aria-label="Number of people"
                      value={g || ''}
                      onChange={(e) => setG(Math.max(0, Math.min(5000, Number(e.target.value.replace(/[^0-9]/g, '')) || 0)))}
                      className="w-full border-0 bg-transparent p-0 text-[26px] font-extrabold leading-none tracking-[-.03em] text-white outline-none"
                    />
                    <span className="text-[13px] font-semibold text-white/75">people</span>
                  </label>
                  <span className="flex flex-none flex-col gap-1">
                    {[5, -5].map((d) => (
                      <button key={d} type="button" aria-label={d > 0 ? 'Add 5 people' : 'Remove 5 people'} onClick={() => setG((v) => Math.max(1, Math.min(5000, v + d)))} className="grid h-[30px] w-[30px] place-items-center rounded-[9px] bg-white/[.16] hover:bg-white/[.28]">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={d > 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </button>
                    ))}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* ── Step 2: how often ── */}
          <section id="bp-often" className="flex scroll-mt-[110px] flex-col gap-6">
            <StepHead n={2} title="How often?" fill="#FEDC64" />
            <div role="group" aria-label="How often" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {CADENCES.map((c) => {
                const sel = c.k === cad;
                return (
                  <button key={c.k} type="button" aria-pressed={sel} onClick={() => setCad(c.k)} className={`${TILE} ${sel ? ON : OFF}`}>
                    <span className="text-[22px] font-extrabold leading-none tracking-[-.025em]">{c.label}</span>
                    <span className={`text-[13px] font-semibold ${sel ? 'text-white/75' : META}`}>{c.sub}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Step 3: the services, in the holiday tick grid, then a card each ── */}
          <section id="bp-build" className="flex scroll-mt-[110px] flex-col gap-4">
            <div className="mb-2 flex flex-col gap-1.5">
              <StepHead n={3} title="Pick the services" fill="#F7BBFF" />
              <p className={`m-0 ml-12 text-[16px] font-semibold ${META}`}>Open a group and tick anything. Each service appears below with what it involves and its price.</p>
            </div>

            {lines.length > 0 && (
              <div className="flex items-center justify-between gap-6 rounded-[20px] border border-[#E2E9E8] bg-[#F1F6F5] px-6 py-[18px]">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className={`m-0 text-[12px] font-extrabold uppercase tracking-[.09em] ${META}`}>{lines.length} {lines.length === 1 ? 'service' : 'services'} · {g} people</p>
                  <p className="m-0 text-[15px] font-semibold leading-[1.45] text-[#003756]">
                    {lines.map((l) => `${lineName(l.s)} ${money(l.cost)}`).join(' + ')} a visit, before discounts.
                  </p>
                </div>
                <div className="flex-none text-right">
                  <div className="whitespace-nowrap text-[28px] font-extrabold leading-none tracking-[-.03em] text-[#003756]">{money(perVisit)}</div>
                  <div className={`mt-1.5 text-[11.5px] font-extrabold uppercase tracking-[.08em] ${META}`}>Each visit</div>
                </div>
              </div>
            )}

            {[
              { id: 'fund', t: 'Carrier fund eligible', inside: 'Massage, stretch, mindfulness, sound baths and movement classes', list: SERVICES.filter((s) => s.fund) },
              { id: 'rate', t: '10% off beauty and headshots', inside: 'Hair, nails, facials and headshots', list: SERVICES.filter((s) => !s.fund) },
            ].map((grp) => {
              const open = !!openGrp[grp.id];
              const picked = grp.list.filter((s) => on[s.id]);
              return (
                <div key={grp.id} className="overflow-hidden rounded-[20px] border border-[#E2E9E8] bg-white shadow-[0_1px_2px_rgba(3,34,50,.05)]">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenGrp((o) => ({ ...o, [grp.id]: !o[grp.id] }))}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent px-6 py-5 text-left font-[inherit]"
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="text-[17px] font-extrabold tracking-[-.01em] text-[#003756]">{grp.t}</span>
                      <span className={`text-[14px] font-semibold leading-[1.4] ${META}`}>
                        {picked.length ? `${picked.length} selected: ${picked.map(lineName).join(', ')}` : grp.inside}
                      </span>
                    </span>
                    <span className="flex flex-none items-center gap-3">
                      <span className="hidden h-7 items-center rounded-full bg-[#F1F6F5] px-3 text-[12px] font-bold text-[#003756] sm:inline-flex">{grp.list.length} services</span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#003756] text-white">
                        <ChevronDown size={18} strokeWidth={2.6} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                  {open && <div className="grid grid-cols-1 gap-4 px-6 pb-6 sm:grid-cols-2">{grp.list.map(tickTile)}</div>}
                </div>
              );
            })}

            {lines.length ? (
              <p className={`m-0 mt-4 text-[12px] font-extrabold uppercase tracking-[.09em] ${META}`}>Your services</p>
            ) : (
              <p className={`m-0 mt-2 rounded-[20px] border-2 border-dashed border-[#E2E9E8] px-6 py-5 text-[15px] font-semibold leading-[1.5] ${META}`}>
                Tick a service above and it appears here with its description, what it involves and its price.
              </p>
            )}

            {/* One V2 proposal card per ticked service (HolidaySvcCard.vue). */}
            {lines.map((l) => {
              const s = l.s;
              const grp = isGroup(s);
              const isM = s.id === 'massage';
              const nm = lineName(s);
              const art = isM && fmt === 'table' ? 'table-massage.png' : s.art;
              const proN = l.pros === 1 ? s.pro.replace(/s$/, '') : s.pro;
              const space = isM && fmt === 'table' ? SPACE.table : grp ? SPACE.group : SPACE[s.id] || SPACE.room;
              const facts = grp
                ? [
                  { icon: 'team' as const, t: `One ${s.pro.replace(/s$/, '').toLowerCase()}`, s: 'As many people as the room or the call holds' },
                  { icon: 'room' as const, t: space[0], s: space[1] },
                  { icon: 'join' as const, t: 'In person, on video or both', s: `The same ${l.len} minute session for everyone` },
                ]
                : [
                  { icon: 'team' as const, t: `${l.pros} ${proN} on site`, s: `For ${VISIT_HOURS} hours, ${s.len} min appointments` },
                  { icon: 'room' as const, t: space[0], s: space[1] },
                  { icon: 'join' as const, t: 'Sign-up page included', s: 'Everyone picks their own time' },
                ];
              return (
                <article key={s.id} className="pv-svc !mb-0">
                  <div className="pv-svc-grid bpp-svc-grid">
                    <div className="pv-svc-photo" style={{ background: s.tint }}>
                      <span role="img" aria-label={nm} className="absolute inset-[-8%] bg-cover bg-[center_30%] bg-no-repeat" style={{ backgroundImage: `url('${artUrl(art)}')` }} />
                      <span className="pv-photo-label">{nm}</span>
                    </div>
                    <div className="pv-svc-body">
                      <div className="pv-svc-top">
                        <span className="pv-dot" style={{ background: s.tint, boxShadow: 'inset 0 0 0 1px rgba(3,34,50,.14)' }} />
                        <h4 className="pv-svc-name text-[#003756]">{nm}</h4>
                        <button type="button" className="pv-toggle cursor-pointer border-0 bg-transparent p-0" aria-pressed="true" title="Included, click to remove" onClick={() => setOn((v) => ({ ...v, [s.id]: false }))}>
                          <span className="lbl">Included</span>
                          <span className="pv-switch" />
                        </button>
                      </div>
                      {(isM || grp) && (
                        <div className="pv-format">
                          <span className="pv-format-label">{isM ? 'Format' : 'Length'}</span>
                          <div className="pv-format-seg">
                            {isM
                              ? (['chair', 'table'] as const).map((x) => (
                                <button key={x} type="button" className={fmt === x ? 'on' : ''} onClick={() => setFmt(x)}>{x === 'chair' ? 'Chair' : 'Table'}</button>
                              ))
                              : ([30, 60] as const).map((m) => (
                                <button key={m} type="button" className={(len[s.id] || 30) === m ? 'on' : ''} onClick={() => setLen((v) => ({ ...v, [s.id]: m }))}>{m} min</button>
                              ))}
                          </div>
                        </div>
                      )}
                      <div>
                        {s.fund
                          ? <span className="inline-flex h-6 items-center rounded-full bg-[#003756] px-2.5 text-[11px] font-bold text-white">Fund eligible</span>
                          : <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[#E2E9E8] bg-white px-2.5 text-[11px] font-bold text-[#003756]"><span className="h-[7px] w-[7px] rounded-full bg-[#FF5050]" />10% off for {partner} clients</span>}
                      </div>
                      <p className="pv-desc-label">Description</p>
                      <p className="pv-svc-desc">{isM ? MASSAGE_DESC[fmt] : BACK[s.id]}</p>
                      <div className="pv-svc-metrics">
                        <div>
                          <div className="pv-bignum">{grp ? l.len : l.appts}{grp && <span className="ml-[3px] text-[16px] font-bold">min</span>}</div>
                          <div className="pv-metric-sub">{grp ? 'Class length · everyone joins' : `Appointments · ${s.len} min each`}</div>
                        </div>
                        <div className="pv-cost">
                          <div className="v">{money(s.fund ? l.cost : l.cost * (1 - PARTNER_RATE))}</div>
                          <div className="k">{grp ? 'Per session' : s.fund ? 'Per visit' : 'Per visit, 10% off'}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="bpp-inv">
                    <p className="bpp-inv-h">What’s involved</p>
                    <div className="bpp-inv-grid">
                      {facts.map((f) => (
                        <div key={f.icon} className="bpp-fact">
                          <span className="bpp-fact-ic" style={{ background: s.tint }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={ICON[f.icon]} stroke="#003756" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </span>
                          <span className="bpp-fact-t"><b>{f.t}</b><span>{f.s}</span></span>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <p className={`m-0 -mt-8 text-[14px] font-semibold leading-[1.5] ${META}`}>
            Setup, travel and equipment included. Gratuity always optional. A sample for one office; the final program is confirmed in a proposal.
          </p>
        </div>

        {/* ── The summary: the holiday builder's navy card ── */}
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-[24px] bg-[#003756] p-7 text-white shadow-[0_20px_50px_rgba(3,34,50,.22)]">
            <p className="m-0 text-[12px] font-extrabold uppercase tracking-[.09em] text-[#FEDC64]">Sample program</p>
            <h3 className="m-0 mt-2 text-[22px] font-bold leading-[1.15] tracking-[-.025em] text-white">
              {lines.length ? `${lines.length} ${lines.length === 1 ? 'service' : 'services'}, ${cadO.label.toLowerCase()}` : 'Nothing picked yet'}
            </h3>
            <p className="m-0 mt-1.5 text-[14px] font-semibold text-white/[.72]">{g} people · {cadO.visits > 1 ? `${cadO.visits} visits a year` : 'one visit'}</p>

            <div className="mt-[22px] flex flex-col gap-3">
              {lines.map((l) => (
                <div key={l.s.id} className="flex items-baseline justify-between gap-3">
                  <span className="text-[14.5px] font-semibold">{lineName(l.s)}</span>
                  <span className="whitespace-nowrap text-[14.5px] font-bold">{money(l.cost)}</span>
                </div>
              ))}
              {!lines.length && <p className="m-0 text-[14.5px] font-semibold text-white/[.72]">Switch a service on to start.</p>}
            </div>
            {partnerSave > 0 && (
              <div className="mt-3 flex items-baseline justify-between gap-3 text-[#9EFAFF]">
                <span className="text-[14.5px] font-bold">{partner} rate, 10% off</span>
                <span className="whitespace-nowrap text-[14.5px] font-extrabold">Save {money(partnerSave)}</span>
              </div>
            )}
            {repeatSave > 0 && (
              <div className="mt-3 flex items-baseline justify-between gap-3 text-[#9EFAFF]">
                <span className="text-[14.5px] font-bold">{cadO.label}, {Math.round(cadO.pct * 100)}% off</span>
                <span className="whitespace-nowrap text-[14.5px] font-extrabold">Save {money(repeatSave)}</span>
              </div>
            )}
            <div className="mt-[18px] flex items-baseline justify-between gap-3 border-t border-white/[.16] pt-4">
              <span className="text-[15px] font-bold">Each visit</span>
              <span className="text-[20px] font-extrabold tracking-[-.02em] tabular-nums">{money(perVisit)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-bold">{cadO.visits > 1 ? `A year, ${cadO.visits} visits` : 'One visit'}</span>
              <span className="text-[34px] font-extrabold leading-none tracking-[-.03em] text-[#9EFAFF] tabular-nums">{money(total)}</span>
            </div>

            <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-white/[.08] px-4 py-3.5">
              {[
                lines.length ? (fundPart >= total - 0.5 ? 'Every service here is fund eligible' : `${money(fundPart)} of this is fund eligible`) : 'Fund eligible services come first',
                'Setup, cleanup and the certificate of insurance included',
                'A participation summary after every visit',
              ].map((t) => (
                <div key={t} className="flex items-center gap-3">
                  <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#FEDC64]"><Tick stroke="#003756" size={12} /></span>
                  <span className="text-[13.5px] font-semibold leading-[1.4]">{t}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-center">{cta}</div>
          </div>
        </aside>
      </div>
    </div>
  );
}

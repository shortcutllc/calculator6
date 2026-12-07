import { useEffect, useRef, useState } from 'react';
import { SignupPhone } from '../sterling/SterlingApart';
import { PINS, Tick } from '../proposal/sections/WhyShortcutBento';
import '../../styles/proposal-refresh.css';

/* ─────────────────────────────────────────────
   "What sets Shortcut apart", as the getshortcut.co homepage runs it (Will,
   2026-12-07: "should be the same as the home page section"). A port of
   shortcut repo frontend/components/HomeDeliver.vue: two cards of 600px
   (the employee sign-up phone, the manager dashboard), then three of 480px
   (the Pros, the coverage map, the setup checklist), each with its copy
   centred at the top, in the homepage's own words.

   The inner art is this repo's port of the same pieces: SterlingApart's
   SignupPhone for <SignupDemo> (the same white phone and booking sequence),
   and the dashboard, map and checklist markup and styles of
   WhyShortcutBento (proposal-refresh.css, under `.pv-bento`, whose
   animations wait for `is-in`).

   One change from the homepage: the checklist card's copy is dark navy, not
   white, because white on coral reads at 3.2:1 and dark navy at 5.1:1.
   ───────────────────────────────────────────── */

const ROSTER = [
  { name: 'Maya R.', ini: 'MR', av: '#9EFAFF', slot: '11:00 am' },
  { name: 'Devon K.', ini: 'DK', av: '#FEDC64', slot: '11:20 am' },
  { name: 'Priya S.', ini: 'PS', av: '#F7BBFF', slot: '11:40 am' },
  { name: 'Tom B.', ini: 'TB', av: '#C7CBFB', slot: '12:00 pm' },
  { name: 'Alex N.', ini: 'AN', av: '#A9F0CC', slot: '12:20 pm' },
];

const CHECKLIST = ['Sign-up link', 'Promotional signage', 'COI to building mgmt', 'Shortcut rep on site', 'Equipment and cleanup'];

function Copy({ title, body, light = false }: { title: string; body: string; light?: boolean }) {
  return (
    <div className="bpp-ha-copy">
      <h3 className={light ? 'bpp-ha-h3 bpp-ha-h3--light' : 'bpp-ha-h3'}>{title}</h3>
      <p className={light ? 'bpp-ha-p bpp-ha-p--light' : 'bpp-ha-p'}>{body}</p>
    </div>
  );
}

export default function HomeApart() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setInView(true); io.disconnect(); }
    }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="pv-root !bg-transparent">
      <div ref={ref} className={`pv-bento bpp-ha${inView ? ' is-in' : ''}`}>
        <div className="bpp-ha-row bpp-ha-row--2">
          {/* Built for your team: the employee sign-up, playing. */}
          <article className="bpp-ha-card bpp-ha-card--tall" style={{ background: '#F1F6F5' }}>
            <Copy title="Built for your team." body="Employees book in seconds, get automatic reminders, and walk straight in for their appointment. No app, no login, no waiting in line." />
            <div className="bpp-ha-phone"><SignupPhone /></div>
          </article>

          {/* Built for you: the manager's live dashboard. */}
          <article className="bpp-ha-card bpp-ha-card--tall" style={{ background: '#FEDC64' }}>
            <Copy title="Built for you." body="No spreadsheets. No scheduling headaches. Watch appointments fill, track participation, and read employee feedback, all live, in one place." />
            {/* `.pv-bento .mv-card` places itself 200px down, centred, as the homepage does. */}
            <div className="mv-card">
                <div className="mv-hd">
                  <span>
                    <span className="mv-hd-t">Massage Day</span>
                    <span className="mv-hd-s">Thu, June 18 · 11:00 am to 4:00 pm</span>
                  </span>
                  <span className="mv-live">Live</span>
                </div>
                <div className="mv-stat">
                  <span className="mv-stat-n">28 <span className="mv-stat-l">of 40 booked</span></span>
                  <span className="mv-stat-p">70%</span>
                </div>
                <div className="mv-bar"><i /></div>
                <div className="mv-rows">
                  {ROSTER.map((r) => (
                    <div className="mv-row" key={r.ini}>
                      <span className="mv-av" style={{ background: r.av }}>{r.ini}</span>
                      <span className="mv-name">{r.name}</span>
                      <span className="mv-slot">{r.slot}</span>
                      <span className="mv-tick"><Tick /></span>
                    </div>
                  ))}
                </div>
                <div className="mv-foot">
                  <span className="mv-foot-l">12 slots still open</span>
                  <span className="mv-foot-b">Add a Pro</span>
                </div>
            </div>
          </article>
        </div>

        <div className="bpp-ha-row bpp-ha-row--3">
          <article className="bpp-ha-card" style={{ background: '#9EFAFF' }}>
            <Copy title="Pros you’d book yourself." body="Licensed, insured, handpicked." />
            <div className="bpp-ha-art"><span className="wd-photo" role="img" aria-label="A Shortcut pro" /></div>
          </article>

          <article className="bpp-ha-card" style={{ background: '#003756' }}>
            <Copy title="You choose the city. We bring the wellness." body="One team, one contact, one invoice." light />
            <div className="bpp-ha-art bpp-ha-map">
              <div className="wd-map">
                <img src="/proposal-refresh/bento/us-map.svg" alt="Shortcut coverage across the United States" />
                {PINS.map((p, i) => (
                  <span
                    className="wd-pin"
                    key={p.title}
                    title={p.title}
                    style={{ left: p.left, top: p.top, animationDelay: `${(0.35 + i * 0.055).toFixed(3)}s, ${(0.9 + i * 0.11).toFixed(2)}s` }}
                  />
                ))}
              </div>
            </div>
          </article>

          <article className="bpp-ha-card bpp-ha-card--coral" style={{ background: '#FF5050' }}>
            <Copy title="Handled, start to finish." body="COI, signage, setup, cleanup." />
            <div className="bpp-ha-art bpp-ha-list">
              <div className="wd-mf">
                <div className="wd-mf-hd">
                  <span className="wd-mf-t">Setup checklist</span>
                  <span className="wd-mf-c">Included</span>
                </div>
                <div className="wd-mf-bar"><i /></div>
                {CHECKLIST.map((label, i) => (
                  <div className="wd-mf-row" key={label}>
                    <span className="wd-mf-tick" style={{ animationDelay: `${(0.2 + i * 0.42).toFixed(2)}s` }}><Tick width={3} /></span>
                    <span className="wd-mf-l">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

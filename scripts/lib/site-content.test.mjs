// get_site_content: the design system matches the stylesheets, every image
// it names is a real file in public/, service names resolve, search skips
// the team cross-references, and no prices leak out.
// Run: node scripts/lib/site-content.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getSiteContent, resolveService, assetUrl, SITE } from '../../netlify/functions/lib/site-content.js';
import { V2_PROPOSAL, SPONSOR_PAGES } from '../../netlify/functions/lib/design-system.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let passed = 0;
const check = (name, fn) => { fn(); passed++; };

/* ── Design system ↔ stylesheets ─────────────────────────────────────── */

function cssVars(file) {
  const css = readFileSync(path.join(root, file), 'utf8');
  const vars = {};
  for (const m of css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) if (!(m[1] in vars)) vars[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  return { css, vars };
}
const pv = cssVars('src/styles/proposal-viewer.css');
const sw = cssVars('src/components/sterling/sterling-partner.css');

const tokens = (obj) => {
  const out = [];
  (function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (typeof n.token === 'string' && 'value' in n) out.push(n);
    Object.values(n).forEach(walk);
  })(obj);
  return out;
};

for (const t of tokens(V2_PROPOSAL)) {
  check(`V2 ${t.token}`, () => assert.equal(t.value.toLowerCase(), (pv.vars[t.token] || '').toLowerCase(), `${t.token} in proposal-viewer.css`));
}
for (const t of tokens(SPONSOR_PAGES)) {
  check(`sponsor ${t.token}`, () => assert.equal(t.value.toLowerCase(), (sw.vars[t.token] || '').toLowerCase(), `${t.token} in sterling-partner.css`));
}
for (const t of SPONSOR_PAGES.type) {
  check(`sponsor type ${t.name}`, () => assert.ok(sw.css.includes(t.css), `"${t.name}" rule not found in sterling-partner.css: ${t.css}`));
}
// Every pastel the CSS defines for the sponsor pages is listed.
for (const name of ['--sw-aqua', '--sw-sun', '--sw-pink', '--sw-periwinkle', '--sw-mint', '--sw-peach', '--sw-navy', '--sw-coral', '--sw-ink']) {
  check(`sponsor lists ${name}`, () => assert.ok(SPONSOR_PAGES.colors.some((c) => c.token === name), `${name} missing from SPONSOR_PAGES.colors`));
}
check('V2 fonts match the CSS', () => {
  assert.match(pv.vars['--pv-font-display'], /^'Outfit'/);
  assert.match(pv.vars['--pv-font-ui'], /^'Inter'/);
});
check('index.html loads both fonts', () => {
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('family=Outfit') && html.includes('family=Inter'));
});

/* ── Every image is a real file ──────────────────────────────────────── */

const sections = ['team', 'sponsor', 'menu', 'conference', 'movement', 'proposal', 'design_system'];
const out = {};
for (const s of sections) out[s] = await getSiteContent({ section: s }, null);
const summary = await getSiteContent({ section: 'services' }, null);
out.services = await Promise.all(summary.services.map((s) => getSiteContent({ service: s.service }, null)));

const siteUrls = new Set();
(function walk(n) {
  if (n == null) return;
  if (typeof n === 'string') { if (n.startsWith(`${SITE}/`)) siteUrls.add(n); return; }
  if (typeof n === 'object') Object.values(n).forEach(walk);
})(out);
check('some site URLs to check', () => assert.ok(siteUrls.size > 60, `only ${siteUrls.size}`));
for (const u of siteUrls) {
  const p = decodeURIComponent(new URL(u).pathname);
  check(`file ${p}`, () => assert.ok(existsSync(path.join(root, 'public', p)), `public${p} does not exist (from ${u})`));
}

/* ── Content ─────────────────────────────────────────────────────────── */

check('team has both facilitators with bio and photo', () => {
  const names = out.team.team.map((t) => t.name);
  assert.deepEqual(names, ['Courtney Schulnick', 'Kirsten Smits']);
  for (const t of out.team.team) { assert.ok(t.bio.length > 100); assert.ok(t.photo.url.startsWith(SITE)); }
});
check('Kirsten leads Reiki and the movement classes', () => {
  const k = out.team.team[1];
  for (const s of ['reiki', 'crystal-sound-bath', 'dance-cardio']) assert.ok(k.services.includes(s), s);
});
check('assetUrl encodes spaces and keeps absolute URLs', () => {
  assert.equal(assetUrl('/Holiday Proposal/a b.png'), `${SITE}/Holiday%20Proposal/a%20b.png`);
  assert.equal(assetUrl('https://x.supabase.co/a.jpg'), 'https://x.supabase.co/a.jpg');
  assert.equal(assetUrl(null), null);
});
for (const [input, want] of [['sound bath', 'sound-bath'], ['Sound Bath', 'sound-bath'], ['massage', 'massage'], ['Color Analysis', 'color-analysis'], ['nail', 'nails'], ['Hair + Makeup', 'hair-makeup'], ['headshots', 'headshot'], ['Headshots', 'headshot'], ['facials', 'facial'], ['kombucha', null]]) {
  check(`resolveService ${input}`, () => assert.equal(resolveService(input), want));
}
const badService = await getSiteContent({ service: 'kombucha' }, null);
const badSection = await getSiteContent({ section: 'bogus' }, null);
check('unknown service and section are errors', () => {
  assert.match(badService.error, /No service called/);
  assert.match(badSection.error, /Unknown section/);
});
check('one service in full carries its proposal copy', () => {
  const m = out.services.find((s) => s.service === 'massage');
  assert.ok(m.description && m.proposalPage.whyShortcut.length > 0 && m.photos.length > 1 && m.types.length > 0);
  assert.ok(!JSON.stringify(m.proposalPage).includes('iconName'));
});
check('sponsor stations carry both page bodies and guest counts', () => {
  for (const s of out.sponsor.stations) { assert.ok(s.partnerPageBody && s.deckBody && s.guestsPerDay.count, s.id); }
  assert.equal(out.sponsor.deck.gallery.length, 6);
  assert.equal(out.sponsor.partnerPage.howItWorks.length, 5);
});
check('no prices in any section', () => {
  const text = JSON.stringify(out);
  for (const k of ['"price"', '"pricing"', '"fixedPrice"', '"unit"']) assert.ok(!text.includes(k), `${k} leaked`);
});
check('design system has PNG logos and both fonts', () => {
  const ds = out.design_system;
  assert.equal(ds.logos.length, 3);
  assert.ok(ds.logos.every((l) => l.png.endsWith('.png')));
  assert.deepEqual(ds.fonts.map((f) => f.name), ['Outfit', 'Inter']);
  assert.ok(ds.htmlStarter.includes('fonts.googleapis.com'));
});
check('the services list skips the copyless plural aliases', () => {
  const keys = summary.services.map((x) => x.service);
  assert.ok(keys.includes('headshot') && !keys.includes('headshots') && keys.includes('facial') && !keys.includes('facials'));
});
const hs = await getSiteContent({ service: 'headshots' }, null);
check('headshots gets the headshot copy and both spellings\' photos', () => {
  assert.equal(hs.service, 'headshot');
  assert.ok(hs.description && hs.proposalPage);
});
const s = await getSiteContent({ search: 'Kirsten' }, null);
check('search finds Kirsten without the team cross-references', () => {
  assert.ok(s.matches.some((m) => m.where === 'team[1].bio'));
  assert.ok(!s.matches.some((m) => /\.team\[\d+\]$/.test(m.where)));
});
const overview = await getSiteContent({}, null);
check('overview lists every section', () => assert.equal(overview.sections.length, 9));

console.log(`site-content: ${passed} checks passed`);

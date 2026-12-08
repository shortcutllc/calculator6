/**
 * event-requests.test.mjs: list_event_requests and get_event_request
 * (netlify/functions/lib/event-requests.js).
 *   node scripts/lib/event-requests.test.mjs
 *
 * Fakes for all three sources, so nothing leaves this machine: Parse's
 * EventRequest rows, the website's /api/leads (the Netlify Blobs backup), and
 * the proposals table. Dates are relative to now, so the test keeps passing.
 */

const PARSE = 'https://parse.test/parse';
const SITE = 'https://www.getshortcut.co/api/leads';
const SITE_KEY = 'test-site-key';
process.env.PARSE_SERVER_URL = PARSE;
process.env.PARSE_APP_ID = 'test-app';
process.env.PARSE_ADMIN_USERNAME = 'test-admin';
process.env.PARSE_ADMIN_PASSWORD = 'test-password';
process.env.WEBSITE_LEADS_KEY = SITE_KEY;

const H = 3_600_000;
const ago = (hours) => new Date(Date.now() - hours * H).toISOString();
const plus = (iso, seconds) => new Date(Date.parse(iso) + seconds * 1000).toISOString();

// --- Parse: the backend's EventRequest rows (REST shape) ---
const t1 = ago(20);
const rows = [
  {
    objectId: 'AAAAAAAAA1', createdAt: t1,
    firstName: 'Ana', lastName: 'Ruiz', email: 'ana@acme.test', phone: '(212) 555-0101', company: 'Acme',
    type: 'Massage, Nails', location: 'New York; Boston', numPeople: '40', dateString: '2026-12-20',
    otherInfo: [
      'We have two floors.',
      'Please call after 2.',
      'Format: In person',
      'Appointment: 20 min',
      'Estimate: $1,350',
      'Follow up: call',
      'Preferred call: Tue 2pm',
      'Source: google / cpc',
      'Landing page: https://www.getshortcut.co/holiday',
    ].join('\n'),
  },
  { objectId: 'AAAAAAAAA2', createdAt: ago(40), firstName: 'Joe', email: 'joe@gmail.com', type: 'Massage', otherInfo: "For my wife's birthday" },
  { objectId: 'AAAAAAAAA3', createdAt: ago(60), firstName: 'Sam', email: 'sam@gmail.com', type: 'Pro application: Massage therapist', location: 'Chicago' },
  { objectId: 'AAAAAAAAA4', createdAt: ago(24 * 60), firstName: 'Ana', lastName: 'Ruiz', email: 'ANA@acme.test', company: 'Acme', type: 'Headshots', numPeople: '12' },
  { objectId: 'AAAAAAAAA5', createdAt: ago(24 * 90), firstName: 'Bo', email: 'bo@acme.test', company: 'Acme', type: 'Massage', eventType: 'Office party', howDidYouHear: 'Google' },
  { objectId: 'AAAAAAAAA6', createdAt: ago(80), firstName: 'Spam', email: 'spam@spam.test', company: 'Visit www.cheap.test', type: 'Massage' },
];

// --- The website's backup copy ---
const leads = [
  { key: `${plus(t1, 3)}_evt-aaaaaaaa`, receivedAt: plus(t1, 3), host: 'www.getshortcut.co',
    payload: { firstName: 'Ana', lastName: 'Ruiz', email: 'Ana@Acme.test', company: 'Acme', type: 'Massage, Nails' },
    meta: { eventId: 'evt-aaaaaaaa', page: '/holiday', value: 1350, parseOk: true, kind: '', sourceUrl: 'https://www.getshortcut.co/holiday' } },
  { key: `${ago(10)}_evt-bbbbbbbb`, receivedAt: ago(10), host: 'www.getshortcut.co',
    payload: { firstName: 'Cara', lastName: 'Diaz', email: 'cara@delta.test', company: 'Delta', type: 'Facials', numPeople: '25', otherInfo: 'Need it before the 18th\nFollow up: email only' },
    meta: { eventId: 'evt-bbbbbbbb', page: '/', value: null, parseOk: false, kind: '', sourceUrl: 'https://www.getshortcut.co/' } },
  { key: `${ago(5)}_evt-cccccccc`, receivedAt: ago(5), host: 'deploy-preview-12--getshortcut.netlify.app',
    payload: { firstName: 'Tess', email: 't@beta.test', company: 'Beta', type: 'Massage' },
    meta: { eventId: 'evt-cccccccc', page: '/', parseOk: true, kind: '' } },
];

// --- Proposals ---
const proposals = [
  { id: 'prop-1', slug: 'acme-dec', client_name: 'Acme', client_email: 'Ana@Acme.test', status: 'draft', created_at: ago(19) },
  { id: 'prop-2', slug: null, client_name: 'Delta Corp', client_email: 'other@delta.test', status: 'pending', created_at: ago(9) },
  { id: 'prop-3', slug: 'zeta', client_name: 'Zeta', client_email: 'z@zeta.test', status: 'approved', created_at: ago(100) },
];
const filtersSeen = [];
const supabase = {
  from(table) {
    if (table !== 'proposals') throw new Error(`unexpected table ${table}`);
    let filter = '';
    const q = {
      select: () => q,
      or: (f) => { filter = f; filtersSeen.push(f); return q; },
      order: () => q,
      limit: () => {
        // Just enough of PostgREST: client_email.ilike."x" and client_name.ilike."%x%".
        const parts = filter.split(/,(?=client_)/).map((p) => /^(client_email|client_name)\.ilike\."(.*)"$/.exec(p));
        if (parts.some((p) => !p)) return Promise.resolve({ data: null, error: { message: `bad filter: ${filter}` } });
        const hit = (pr) => parts.some(([, col, v]) => (col === 'client_email'
          ? (pr.client_email || '').toLowerCase() === v.toLowerCase()
          : (pr.client_name || '').toLowerCase().includes(v.replace(/%/g, '').toLowerCase())));
        return Promise.resolve({ data: proposals.filter(hit), error: null });
      },
    };
    return q;
  },
};

// --- fetch: Parse and the website ---
let siteMode = 'ok';
const siteCalls = [];
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function matches(row, where) {
  return Object.entries(where).every(([k, cond]) => {
    if (k === '$or') return cond.some((c) => matches(row, c));
    const v = row[k];
    if (cond && typeof cond === 'object' && '$regex' in cond) return new RegExp(cond.$regex, cond.$options || '').test(v || '');
    if (cond && typeof cond === 'object' && ('$gte' in cond || '$lte' in cond)) {
      const t = Date.parse(v);
      if (cond.$gte && t < Date.parse(cond.$gte.iso)) return false;
      if (cond.$lte && t > Date.parse(cond.$lte.iso)) return false;
      return true;
    }
    return v === cond;
  });
}

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (url === `${PARSE}/login`) return json({ sessionToken: 'r:test' });
  if (url.startsWith(`${PARSE}/classes/EventRequest?`)) {
    const sp = new URL(url).searchParams;
    const where = JSON.parse(sp.get('where') || '{}');
    const limit = Number(sp.get('limit') || 100);
    const found = rows.filter((r) => matches(r, where)).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return json({ results: found.slice(0, limit) });
  }
  if (url.startsWith(SITE)) {
    siteCalls.push(url);
    if (siteMode === 'down') return json({ error: 'boom' }, 500);
    if (siteMode === 'missing') return new Response('<html>Page not found</html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
    if ((init.headers || {}).Authorization !== `Bearer ${SITE_KEY}`) return json({ error: 'Unauthorized' }, 401);
    const sp = new URL(url).searchParams;
    if (sp.get('key')) {
      const lead = leads.find((l) => l.key === sp.get('key'));
      return lead ? json({ lead }) : json({ error: 'No such lead' }, 404);
    }
    const since = sp.get('since');
    const until = sp.get('until');
    const found = leads.filter((l) => l.key >= since && (!until || l.key < until)).sort((a, b) => (a.key < b.key ? 1 : -1));
    // 'truncated': the window holds more leads than one answer carries.
    return json({ since, total: found.length + (siteMode === 'truncated' ? 500 : 0), leads: found.slice(0, Number(sp.get('limit') || 50)) });
  }
  throw new Error(`Unexpected request in test: ${init.method || 'GET'} ${url}`);
};

const { listEventRequests, getEventRequest, splitOtherInfo, proposalFilter, companyPattern } =
  await import('../../netlify/functions/lib/event-requests.js');

let pass = 0;
let fail = 0;
const eq = (got, want, msg) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass += 1;
  else { fail += 1; console.error(`FAIL: ${msg}\n   got  ${g}\n   want ${w}`); }
};
const ok = (cond, msg) => eq(!!cond, true, msg);

// --- splitOtherInfo on its own ---
let s = splitOtherInfo('Hi there\nNote: we are flexible\nthanks\nFormat: In person\nFollow up: call');
eq(s.note, 'Hi there\nNote: we are flexible\nthanks', 'a "Label:" line inside the note stays in the note');
eq(s.details.map((d) => d.label), ['Format', 'Follow up'], 'trailing estimator lines become details');
// The real shape (Dec 2026): ad click ids in lowercase in the middle of the block.
s = splitOtherInfo('Two offices, one day\nFrom: /holiday\nFollow up: call\nVariant: b\nSource: google / cpc\nKeyword: chair massage nyc\nLanding page: https://www.getshortcut.co/holiday\ngclid: Cj0KCQ\ngbraid: 0AAAA\nFirst seen: 2026-12-03T14:00:00Z');
eq(s.note, 'Two offices, one day', 'real shape: the note stops above the block');
eq(s.details.map((d) => d.label), ['From', 'Follow up', 'Variant', 'Source', 'Keyword', 'Landing page', 'gclid', 'gbraid', 'First seen'], 'real shape: gclid and gbraid do not cut the block short');
s = splitOtherInfo('Format: In person\n20 min chair massage: 12 ppl\nTime on site: 4 hours\nFrom: /massage');
eq(s.details.map((d) => d.label), ['Format', '20 min chair massage', 'Time on site', 'From'], 'older estimator: a label starting with a digit');
eq(splitOtherInfo('').note, '', 'empty otherInfo');
eq(splitOtherInfo('Format: Zoom').note, '', 'details only, no note');

// --- The test-submission rule ---
const { junkReasons } = await import('../../netlify/functions/lib/event-requests.js');
const bare = (o) => ({ name: '', email: '', phone: '', company: '', note: '', services: [], website: null, ...o });
eq(junkReasons(bare({ name: 'Test Test', email: 'a@acme.test', company: 'Acme' })), ['looks like a test submission'], '"Test Test" is a test');
eq(junkReasons(bare({ name: 'Will', email: 'will+x@getshortcut.co', company: 'Shortcut' })), ['looks like a test submission'], 'our own email is a test');
eq(junkReasons(bare({ name: 'Kim', email: 'kim@testkitchen.com', company: 'Test Kitchen' })), [], 'a company called Test Kitchen is not a test');
eq(junkReasons(bare({ name: 'Kim', email: 'kim@acme.test', company: 'Acme', services: ['TEST - please ignore'] })), ['looks like a test submission'], 'a "TEST - please ignore" type is a test');

// --- The PostgREST filter is safe ---
eq(companyPattern('Acme, Inc. (NY)'), 'Acme Inc. NY', 'commas and parentheses leave the company name');
eq(proposalFilter(['Ana@Acme.test', 'bad,email@x.test'], ['Acme, Inc.']), 'client_email.ilike."ana@acme.test",client_name.ilike."%Acme Inc.%"', 'filter: quoted values, unsafe email dropped');
eq(proposalFilter([], ['AB']), '', 'a company under 3 letters is not searched');

// --- list_event_requests, defaults ---
let res = await listEventRequests({}, supabase);
eq(res.success, true, 'list: success');
eq(res.requests.map((r) => r.name), ['Tess', 'Cara Diaz', 'Ana Ruiz', 'Joe', 'Spam'], 'list: client requests in the window, newest first, both sources');
eq(res.left.otherForms, 1, 'list: the Pro application is left out and counted');
eq(res.sources.websiteBackup, 'read (getshortcut.co leads store)', 'list: website backup read');

const ana = res.requests.find((r) => r.name === 'Ana Ruiz');
eq(ana.requestId, 'AAAAAAAAA1', 'Ana: the backend id');
eq([ana.savedInBackend, ana.inWebsiteBackup], [true, true], 'Ana: in both sources, joined into one');
eq(ana.services, ['Massage', 'Nails'], 'Ana: services split');
eq(ana.locations, ['New York', 'Boston'], 'Ana: locations split');
eq([ana.followUp, ana.estimate, ana.headcount, ana.dateWanted], ['call', '$1,350', '40', '2026-12-20'], 'Ana: follow-up, estimate, headcount, date');
eq(ana.notePreview, 'We have two floors.\nPlease call after 2.', 'Ana: note without the estimator lines');
eq(ana.likelyJunk, false, 'Ana: our own landing-page URL is not "a link in the note"');
eq(ana.proposals.map((p) => [p.proposalId, p.matchedBy, p.url]), [['prop-1', 'email', 'https://proposals.getshortcut.co/p/acme-dec']], 'Ana: her draft proposal, by email');
ok(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, \d{4}, .* ET$/.test(ana.received), 'Ana: received shown in ET');

const cara = res.requests.find((r) => r.name === 'Cara Diaz');
eq([cara.savedInBackend, cara.inWebsiteBackup], [false, true], 'Cara: the backend never saved it');
ok(cara.requestId.endsWith('_evt-bbbbbbbb'), 'Cara: the website key is her id');
eq(cara.followUp, 'email only', 'Cara: email only');
eq(cara.proposals.map((p) => [p.proposalId, p.matchedBy, p.url]), [['prop-2', 'company name', 'https://proposals.getshortcut.co/proposal/prop-2?shared=true']], 'Cara: a proposal by company name, full link without a slug');
ok(/never reached the backend/.test(res.next), 'list: next says a request never reached the backend');

eq(res.requests.find((r) => r.name === 'Joe').junkReasons, ['personal email and no company (usually an individual or a home-service client)'], 'Joe: likely junk, with the reason');
eq([res.requests.find((r) => r.name === 'Joe').savedInBackend, res.requests.find((r) => r.name === 'Joe').inWebsiteBackup], [true, false], 'Joe: backup read and he is not in it (false, not unknown)');
eq(res.requests.find((r) => r.name === 'Spam').junkReasons, ['a link in the company or note'], 'Spam: a link');
eq(res.requests.find((r) => r.name === 'Tess').junkReasons, ['sent from deploy-preview-12--getshortcut.netlify.app, not the live site'], 'Tess: a preview-site test');
eq(res.requests.find((r) => r.name === 'Tess').savedInBackend, null, 'Tess: no backend row in the list is unknown, not false');

// --- filters ---
res = await listEventRequests({ hideJunk: true }, supabase);
eq(res.requests.map((r) => r.name), ['Cara Diaz', 'Ana Ruiz'], 'hideJunk: only clean requests');
eq(res.left.likelyJunk, 3, 'hideJunk: says how many it left out');

res = await listEventRequests({ includeOther: true }, supabase);
eq(res.requests.find((r) => r.name === 'Sam')?.kind, 'pro_application', 'includeOther: the Pro application, labelled');

res = await listEventRequests({ search: 'acme' }, supabase);
eq(res.requests.map((r) => r.name), ['Ana Ruiz'], 'search: by company, both sources');

res = await listEventRequests({ days: 120, search: 'acme' }, supabase);
eq(res.requests.map((r) => r.requestId), ['AAAAAAAAA1', 'AAAAAAAAA4', 'AAAAAAAAA5'], 'days widens the window');

res = await listEventRequests({ limit: 2 }, supabase);
eq(res.count, 2, 'limit');

// --- the website backup unavailable: still lists, and says so ---
delete process.env.WEBSITE_LEADS_KEY;
res = await listEventRequests({}, supabase);
ok(res.sources.websiteBackup.startsWith('NOT checked: not configured'), 'no key: backup NOT checked, said so');
eq(res.requests.map((r) => r.name), ['Ana Ruiz', 'Joe', 'Spam'], 'no key: the backend rows still list');
eq(res.requests[0].inWebsiteBackup, null, 'no key: backup state unknown');
process.env.WEBSITE_LEADS_KEY = SITE_KEY;
siteMode = 'down';
res = await listEventRequests({}, supabase);
eq(res.sources.websiteBackup, 'NOT checked: the website answered 500 (boom)', 'website down: said so');
siteMode = 'truncated';
res = await listEventRequests({}, supabase);
eq(res.requests.find((r) => r.name === 'Ana Ruiz').inWebsiteBackup, true, 'truncated: a matched copy still matches');
eq(res.requests.find((r) => r.name === 'Joe').inWebsiteBackup, null, 'truncated: older than the oldest copy fetched stays unknown');
siteMode = 'missing';
res = await listEventRequests({}, supabase);
eq(res.sources.websiteBackup, 'NOT checked: the website answered 404', 'endpoint not deployed yet: NOT checked, not "no leads"');
eq(res.requests[0].inWebsiteBackup, null, 'endpoint not deployed yet: backup state unknown');
res = await getEventRequest({ requestId: 'AAAAAAAAA2' }, supabase);
eq(res.request.inWebsiteBackup, null, 'get, endpoint not deployed yet: not "no copy"');
siteMode = 'ok';

// --- get_event_request ---
res = await getEventRequest({ requestId: 'AAAAAAAAA1' }, supabase);
const full = res.request;
eq(full.details.map((d) => d.label), ['Format', 'Appointment', 'Estimate', 'Follow up', 'Preferred call', 'Source', 'Landing page'], 'get: every estimator and attribution line');
eq(full.preferredCall, 'Tue 2pm', 'get: preferred call time');
eq(full.phone, '(212) 555-0101', 'get: phone');
ok(full.rawOtherInfo.includes('Landing page: https://www.getshortcut.co/holiday'), 'get: the raw text too');
eq([full.savedInBackend, full.inWebsiteBackup, full.website && full.website.page, full.website && full.website.estimateValue], [true, true, '/holiday', 1350], 'get: website copy found, with page and estimate');
ok(siteCalls.at(-1).includes('until='), 'get: asks the website for a window around the request');
eq(res.earlierRequests.map((e) => e.requestId), ['AAAAAAAAA4', 'AAAAAAAAA5'], 'get: earlier requests by email (any case) and company domain, not itself');
eq(res.proposals.map((p) => p.proposalId), ['prop-1'], 'get: her proposal');
ok(/already exists/.test(res.next), 'get: next says a proposal exists');

res = await getEventRequest({ requestId: 'AAAAAAAAA2' }, supabase);
eq(res.earlierRequests, [], 'get: a gmail address does not pull in everyone at gmail');
eq(res.request.inWebsiteBackup, false, 'get: checked the website, no copy');
ok(/No proposal matches/.test(res.next), 'get: next says no proposal yet');

res = await getEventRequest({ requestId: 'AAAAAAAAA5' }, supabase);
eq(res.request.legacy, { eventType: 'Office party', howDidYouHear: 'Google' }, 'get: older form fields');

const caraKey = leads[1].key;
res = await getEventRequest({ requestId: caraKey }, supabase);
eq([res.request.name, res.request.savedInBackend, res.request.inWebsiteBackup], ['Cara Diaz', false, true], 'get by website key: the lead the backend refused');

res = await getEventRequest({ requestId: leads[2].key }, supabase);
eq(res.request.savedInBackend, false, 'get by website key: the website says saved, but no backend row exists');
ok(res.request.likelyJunk, 'get by website key: preview test flagged');

eq((await getEventRequest({}, supabase)).error, 'requestId is required (from list_event_requests).', 'get: requestId required');
ok((await getEventRequest({ requestId: 'nope' }, supabase)).error, 'get: an id of neither kind');
eq((await getEventRequest({ requestId: 'ZZZZZZZZZ9' }, supabase)).error, 'No event request ZZZZZZZZZ9.', 'get: unknown backend id');

// Every proposal filter sent was well formed.
eq(filtersSeen.filter((f) => !/^client_(email|name)\.ilike\."[^"]*"(,client_(email|name)\.ilike\."[^"]*")*$/.test(f)), [], 'every proposal filter is well formed');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

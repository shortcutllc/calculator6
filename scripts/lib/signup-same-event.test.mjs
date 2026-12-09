/**
 * signup-same-event.test.mjs: when create_signup_link treats an existing coordinator
 * event as "the same event" (and so makes nothing) instead of a new one.
 *   node scripts/lib/signup-same-event.test.mjs
 *
 * Dec 8 2026: Wintrust's six branches share one series (WINTRUSTWEALTH, one sign-up
 * link) and five of them start at 10:00. The check matched on code + start time only,
 * so every branch after Naperville came back as Naperville and nothing was created,
 * and createAnother did not get past it. Same code + same start is the same event
 * only at the same place: street + zip (the backend's own rule), unit and room.
 * A retry of the SAME event must still find it (a call cut off by the time limit).
 *
 * Runs the real handler with fetch stubbed. Nothing leaves this machine: Parse is a
 * fake that keeps its events in memory, Supabase a fake that records nothing.
 */

const PARSE = 'https://parse.test/parse';
process.env.PARSE_SERVER_URL = PARSE;
process.env.PARSE_APP_ID = 'test-app';
process.env.PARSE_ADMIN_USERNAME = 'test-admin';
process.env.PARSE_ADMIN_PASSWORD = 'test-password';

const iso = (s) => ({ __type: 'Date', iso: new Date(s).toISOString() });

// The coordinator as it stood: Naperville, 10:00-1:00 CST (16:00Z).
const events = [
  {
    objectId: 'naperville',
    name: 'Wintrust Wealth Management',
    mobileEventCode: 'WINTRUSTWEALTH',
    startTime: iso('2026-12-17T16:00:00Z'),
    endTime: iso('2026-12-17T19:00:00Z'),
    timezoneOffset: 360,
    timezoneAbbreviation: 'CST',
    address: { street: '555 Fort Hill Dr', unit: '', city: 'Naperville', state: 'IL', zip: '60540', country: 'US' },
    locationDescription: 'Naperville',
    serviceOfferings: [{ id: 'm_03', serviceTitle: 'Chair Massage' }],
    numBarbersRequired: 1,
    barberList: [],
    cancelled: false,
  },
];
const sentToAddEvent = [];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// The Parse queries the tool makes: by id, by code, by exact start, by a start range.
function matches(e, where) {
  if (where.objectId && e.objectId !== where.objectId) return false;
  if (where.mobileEventCode && e.mobileEventCode !== where.mobileEventCode) return false;
  if (where.cancelled && where.cancelled.$ne === true && e.cancelled === true) return false;
  const st = where.startTime;
  if (st) {
    const t = Date.parse(e.startTime.iso);
    if (st.__type === 'Date' && t !== Date.parse(st.iso)) return false;
    if (st.$gte && t < Date.parse(st.$gte.iso || st.$gte)) return false;
    if (st.$lt && t >= Date.parse(st.$lt.iso || st.$lt)) return false;
  }
  return true;
}

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (url === `${PARSE}/login`) return json({ sessionToken: 'r:test' });
  if (url === `${PARSE}/functions/timezoneInfoForAddress`) {
    return json({ result: { timezoneOffset: 360, abbreviation: 'CST' } });
  }
  if (url === `${PARSE}/functions/addEvent`) {
    const payload = JSON.parse(init.body);
    sentToAddEvent.push(payload);
    const objectId = `new-${sentToAddEvent.length}`;
    events.push({ ...payload, objectId, cancelled: false, barberList: [] });
    return json({ result: objectId });
  }
  if (url.startsWith(`${PARSE}/classes/Event?`)) {
    const where = JSON.parse(new URL(url).searchParams.get('where') || '{}');
    return json({ results: events.filter((e) => matches(e, where)) });
  }
  throw new Error(`Unexpected request in test: ${init.method || 'GET'} ${url}`);
};

// Supabase: only the sign_up_links record on a create, which this test ignores.
const supabase = {
  from() {
    const q = {
      select: () => q,
      eq: () => q,
      limit: () => Promise.resolve({ data: [] }),
      insert: () => Promise.resolve({ error: null }),
    };
    return q;
  },
};

const { createSignupLink } = await import('../../netlify/functions/lib/signup-links.js');
const { samePlace } = await import('../../netlify/functions/lib/coordinator-events.js');

let pass = 0;
let fail = 0;
const eq = (got, want, msg) => {
  if (got === want) { pass += 1; } else { fail += 1; console.error(`FAIL: ${msg}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};

// --- samePlace on its own ---------------------------------------------------------

const naperville = events[0];
const at = (street, zip, extra = {}) => ({ address: { street, zip, unit: extra.unit || '' }, room: extra.room });

eq(samePlace(naperville, at('555 Fort Hill Dr', '60540', { room: 'Naperville' })), true, 'same street, zip and room');
eq(samePlace(naperville, at('555 fort hill dr.', '60540-1234', { room: ' naperville ' })), true, 'case, punctuation, ZIP+4 and spacing are the same place');
eq(samePlace(naperville, at('10258 S Western Ave', '60643', { room: 'Chicago Western Ave' })), false, 'another branch');
eq(samePlace(naperville, at('555 Fort Hill Dr', '60563')), false, 'same street in another zip');
eq(samePlace(naperville, at('555 Fort Hill Dr', '60540', { room: 'Training Room' })), false, 'same building, another room (BCG Boston ran rooms side by side)');
eq(samePlace(naperville, at('555 Fort Hill Dr', '60540', { room: '' })), true, 'a blank room on the new side still matches');
eq(samePlace({ ...naperville, address: { ...naperville.address, unit: 'Floor 3' } }, at('555 Fort Hill Dr', '60540', { unit: 'Floor 12' })), false, 'another floor');
eq(samePlace({ ...naperville, address: undefined }, at('555 Fort Hill Dr', '60540', { room: 'Naperville' })), true, 'an event with no address compares by room');
eq(samePlace(naperville, undefined), true, 'no place given: any event at that moment, as before');
// Dec 2026: a proposal's color analysis is its own event at the same place and moment
// as the rest of the day, so different services are a different event.
const withServices = (ids) => ({ ...at('555 Fort Hill Dr', '60540', { room: 'Naperville' }), serviceIds: ids });
eq(samePlace(naperville, withServices(['Color_Analysis'])), false, 'same place and moment, other services: a different event');
eq(samePlace(naperville, withServices(['m_03'])), true, 'same place, same service: the same event');
eq(samePlace(naperville, withServices(['m_03', 'mani_01'])), true, 'sharing a service: the same event');
eq(samePlace(naperville, withServices([])), true, 'no services given: compares as before');
eq(samePlace({ ...naperville, serviceOfferings: undefined }, withServices(['Color_Analysis'])), true, 'an event without services compares as before');

// --- create_signup_link, the Dec 8 calls ------------------------------------------

const base = {
  clientName: 'Wintrust Wealth Management',
  eventCode: 'WINTRUSTWEALTH',
  date: '2026-12-17',
  startTime: '10:00 AM',
  endTime: '1:00 PM',
  services: ['Chair Massage'],
  numPros: 1,
  contactEmail: 'contact@wintrust.test',
  addProTbdSeats: false,
  createAnother: true,
};
const western = { ...base, address: '10258 S Western Ave, Chicago, IL 60643', room: 'Chicago Western Ave' };
const call = (params) => createSignupLink(params, supabase, null, { startedAt: Date.now() });

// 1. Another branch at the same moment: a new event, not Naperville.
let res = await call(western);
eq(res.ready, true, 'preview: Western Ave is ready to create');
eq(res.existingEvent, null, 'preview: Western Ave is not Naperville');

// 2. Naperville itself (a retry): still found.
res = await call({ ...base, address: '555 Fort Hill Dr, Naperville, IL 60540', room: 'Naperville' });
eq(res.existingEvent && res.existingEvent.eventId, 'naperville', 'preview: a Naperville retry finds Naperville');

// 3. Naperville's building, another room: a new event.
res = await call({ ...base, address: '555 Fort Hill Dr, Naperville, IL 60540', room: 'Training Room' });
eq(res.existingEvent, null, 'preview: another room in the same building is new');

// 4. Create Western Ave: one addEvent.
res = await call({ ...western, confirm: true });
eq(res.success, true, 'confirm: Western Ave succeeds');
eq(res.created, true, 'confirm: Western Ave is created');
eq(sentToAddEvent.length, 1, 'confirm: one addEvent');
eq(res.event && res.event.eventId, 'new-1', 'confirm: the new event comes back, not Naperville');
eq(sentToAddEvent[0] && sentToAddEvent[0].locationDescription, 'Chicago Western Ave', 'confirm: saved with its room');
const westernId = res.event && res.event.eventId;

// 5. The same call again (cut off by the time limit, retried): no second event.
res = await call({ ...western, confirm: true });
eq(res.created, false, 'retry: not created again');
eq(res.event && res.event.eventId, westernId, 'retry: finds the Western Ave event');
eq(sentToAddEvent.length, 1, 'retry: still one addEvent');

// 6. A retry that leaves the room out still finds its event (blank compares as a match).
const { room: _room, ...westernNoRoom } = western;
res = await call({ ...westernNoRoom, confirm: true });
eq(sentToAddEvent.length, 1, 'retry without room: no second event');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

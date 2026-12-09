/**
 * color-analysis.test.mjs: color analysis as a proposal service (Will, 2026-12-09).
 *   node scripts/lib/color-analysis.test.mjs
 *
 * Priced per analyst hour ($500, $250 to the analyst), 10 minute appointments, a
 * 2 hour minimum. On a sign-up link it is its OWN coordinator event beside the rest of
 * the day: one event averages its services' appointment lengths and Pro pay, which
 * would give a massage day 15 minute slots and $150 an hour pay for everyone.
 *
 * Runs the real code with fetch and Supabase faked. Nothing leaves this machine.
 */

const PARSE = 'https://parse.test/parse';
process.env.PARSE_SERVER_URL = PARSE;
process.env.PARSE_APP_ID = 'test-app';
process.env.PARSE_ADMIN_USERNAME = 'test-admin';
process.env.PARSE_ADMIN_PASSWORD = 'test-password';

let pass = 0;
let fail = 0;
const eq = (got, want, msg) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) { pass += 1; } else { fail += 1; console.error(`FAIL: ${msg}: got ${g}, want ${w}`); }
};
const throws = (fn, pattern, msg) => {
  try { fn(); fail += 1; console.error(`FAIL: ${msg}: did not throw`); } catch (err) {
    if (pattern.test(err.message)) pass += 1; else { fail += 1; console.error(`FAIL: ${msg}: threw "${err.message}"`); }
  }
};

// --- Fake Parse: events in memory --------------------------------------------------

const iso = (s) => ({ __type: 'Date', iso: new Date(s).toISOString() });
const events = [];
const sentToAddEvent = [];
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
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
  if (url === `${PARSE}/functions/timezoneInfoForAddress`) return json({ result: { timezoneOffset: 300, abbreviation: 'EST' } });
  if (url === `${PARSE}/functions/addEvent`) {
    const payload = JSON.parse(init.body);
    sentToAddEvent.push(payload);
    const objectId = `new-${sentToAddEvent.length}`;
    events.push({ ...payload, startTime: iso(payload.startTime.iso || payload.startTime), endTime: iso(payload.endTime.iso || payload.endTime), objectId, cancelled: false, barberList: [] });
    return json({ result: objectId });
  }
  if (url.startsWith(`${PARSE}/classes/Event?`)) {
    const where = JSON.parse(new URL(url).searchParams.get('where') || '{}');
    return json({ results: events.filter((e) => matches(e, where)) });
  }
  throw new Error(`Unexpected request in test: ${init.method || 'GET'} ${url}`);
};

// --- Fake Supabase: one proposal, its survey, and the records the tool writes --------

const svc = (t, extra = {}) => ({ serviceType: t, appTime: 20, numPros: 2, totalHours: 4, proHourly: 50, hourlyRate: 150, earlyArrival: 25, serviceCost: 1200, ...extra });
const colorLine = () => svc('color-analysis', { appTime: 10, numPros: 1, totalHours: 4, proHourly: 250, hourlyRate: 500, serviceCost: 2000 });
const proposalRow = {
  id: 'p-1',
  client_name: 'Acme Corp',
  client_email: 'hr@acme.test',
  status: 'approved',
  is_test: false,
  coordinator_events: [],
  data: {
    clientName: 'Acme Corp',
    officeLocations: { Boston: '200 Pier 4 Blvd, Boston, MA 02210' },
    services: { Boston: { '2026-12-18': { services: [svc('massage', { massageType: 'chair' }), colorLine()] } } },
  },
};
const survey = {
  proposal_id: 'p-1',
  point_of_contact: 'Jane Doe, 617-555-0100, jane@acme.test',
  preferred_gender: 'Female',
  coi_required: true,
  massage_space_name: 'Wellness Room',
  table_or_chair_preference: 'Chair',
  responses: {
    start_times: { 'Boston|2026-12-18': '10:00' },
    'color-analysis': { color_analysis_room: 'Huddle room 4B by the windows' },
  },
};
function table(name) {
  const state = { filters: {} };
  const q = {
    select: () => q,
    eq: (k, v) => { state.filters[k] = v; return q; },
    order: () => q,
    limit: () => Promise.resolve({ data: name === 'proposal_survey_responses' ? [survey] : [] }),
    maybeSingle: () => Promise.resolve({ data: name === 'proposals' ? structuredClone(proposalRow) : null, error: null }),
    single: () => Promise.resolve({ data: name === 'proposals' ? structuredClone(proposalRow) : null, error: null }),
    insert: () => Promise.resolve({ error: null }),
    update: (patch) => ({
      eq: () => { if (name === 'proposals') Object.assign(proposalRow, structuredClone(patch)); return Promise.resolve({ error: null }); },
    }),
  };
  return q;
}
const supabase = { from: table };

const { SERVICE_DEFAULTS, calculateServiceResults, conferenceRate, COLOR_ANALYSIS_MIN_HOURS } = await import('../../netlify/functions/lib/pricing-engine.js');
const { calculateEventOptions } = await import('../../netlify/functions/lib/reverse-calculator.js');
const { checkServiceMinimum } = await import('../../netlify/functions/lib/proposal-assembler.js');
const { buildInitialEvents, eventGroups, findBestServiceMatch } = await import('../../netlify/functions/lib/coordinator-event-form.js');
const { recordOnProposal, servicesOverlap } = await import('../../netlify/functions/lib/coordinator-events.js');
const { createSignupLink } = await import('../../netlify/functions/lib/signup-links.js');

// --- Pricing -------------------------------------------------------------------------

const defaults = { serviceType: 'color-analysis', ...SERVICE_DEFAULTS['color-analysis'] };
eq([defaults.appTime, defaults.totalHours, defaults.numPros, defaults.hourlyRate, defaults.proHourly, defaults.earlyArrival], [10, 4, 1, 500, 250, 25], 'defaults: 10 min, 4 h, 1 analyst, $500, $250 pay, $25 early');
const r = calculateServiceResults(defaults);
eq([r.totalAppointments, r.serviceCost, r.proRevenue], [24, 2000, 1025], 'one analyst, 4 hours: 24 people, $2,000, $1,025 to the analyst');
eq(calculateServiceResults({ ...defaults, numPros: 3 }).serviceCost, 6000, 'three analysts, 4 hours: $6,000');
eq(calculateServiceResults({ ...defaults, appTime: 15 }).totalAppointments, 16, '15 minute sessions: 16 people');
eq(conferenceRate(500), 500, 'the conference rate leaves $500 alone');

// --- The 2 hour minimum --------------------------------------------------------------

eq(COLOR_ANALYSIS_MIN_HOURS, 2, 'minimum is 2 hours');
throws(() => checkServiceMinimum({ serviceType: 'color-analysis', totalHours: 1.5 }, 'add_service'), /2 hour minimum/, '1.5 hours is refused');
checkServiceMinimum({ serviceType: 'color-analysis', totalHours: 2 }, 'add_service'); pass += 1;
checkServiceMinimum({ serviceType: 'massage', totalHours: 1 }, 'add_service'); pass += 1;
const small = calculateEventOptions('color-analysis', 6);
eq(small.success !== false && small.options.length > 0, true, 'pricing calculator: 6 people still gets options');
eq(small.options.every((o) => o.totalHours >= 2), true, 'pricing calculator: never under 2 hours');
eq([small.options[0].numPros, small.options[0].totalHours, small.options[0].estimatedCost], [1, 2, 1000], 'pricing calculator: 6 people is one analyst for the 2 hour minimum, $1,000');
const day = calculateEventOptions('color-analysis', 24).options[0];
eq([day.numPros, day.totalHours, day.actualAppointments, day.exactMatch, day.estimatedCost], [1, 4, 24, true, 2000], 'pricing calculator: 24 people is one analyst for 4 hours');
eq(calculateEventOptions('massage', 3).options.length > 0, true, 'pricing calculator: other services unchanged by the minimum');

// --- One location and date becomes two events -----------------------------------------

eq(findBestServiceMatch('color-analysis').id, 'Color_Analysis', 'proposal type maps to the coordinator\'s Color_Analysis');
eq(eventGroups([svc('massage'), colorLine(), svc('nails')]).map((g) => [g.services.map((s) => s.serviceType), g.ownEvent]),
  [[['massage', 'nails'], false], [['color-analysis'], true]], 'groups: the rest together, color analysis apart');
eq(eventGroups([svc('massage')]).length, 1, 'groups: a day without color analysis is one event');
eq(eventGroups([colorLine()]).map((g) => g.ownEvent), [true], 'groups: a color analysis only day is one event');

const forms = buildInitialEvents({ data: proposalRow.data, clientName: 'Acme Corp', clientEmail: 'hr@acme.test' }, survey);
eq(forms.length, 2, 'massage + color analysis on one date: two events');
const [main, color] = forms;
eq([main.eventCode, main.name, main.eventDate, main.startTime], [color.eventCode, color.name, color.eventDate, color.startTime], 'same series code, name, date and start');
eq(main.services.map((s) => s.coordinatorServiceId), ['m_03'], 'main event: chair massage only');
eq(color.services.map((s) => s.coordinatorServiceId), ['Color_Analysis'], 'color event: Color_Analysis only');
eq([main.lengthPerService, main.hourlyRate, main.numPros, main.payment], [20, 50, 2, 1200], 'main event keeps massage\'s 20 minutes and $50 pay');
eq([color.lengthPerService, color.hourlyRate, color.numPros, color.payment], [10, 250, 1, 2000], 'color event: 10 minutes, $250 pay, 1 analyst, its own $2,000');
eq(color.description, 'Spring or Winter? Find your season and the shades that light you up in a quick one on one session with a color analyst.', 'color event description');
eq(color.staffNotes.includes('Room for the analysts: Huddle room 4B by the windows'), true, 'color event: the survey\'s room answer in its staff notes');
eq(main.staffNotes.includes('Room for the analysts'), false, 'main event: not the color room answer');
eq(main.staffNotes.includes('Please bring your massage chair.'), true, 'main event: massage chair note');
eq(color.staffNotes.includes('massage chair'), false, 'color event: no massage chair note');
eq(main.adminNotes.includes('Therapist preference: Female.'), true, 'main event: therapist preference');
eq(color.adminNotes.includes('Therapist preference'), false, 'color event: no therapist preference');
eq(color.adminNotes.includes('COI required.'), true, 'color event: COI still noted');
const pricey = buildInitialEvents({ data: { clientName: 'X', services: { NYC: { TBD: { services: [svc('color-analysis', { proHourly: 450, appTime: 10 })] } } } } });
eq(pricey[0].hourlyRate, 400, 'color event pay is capped at $400');
const shoot = buildInitialEvents({ data: { clientName: 'X', services: { NYC: { TBD: { services: [svc('headshot', { proHourly: 400, appTime: 8, numPros: 1 })] } } } } });
eq(shoot[0].hourlyRate, 200, 'a headshot event keeps the $200 cap (its proHourly is the client\'s photographer rate)');

// --- The record on the proposal -----------------------------------------------------

eq(servicesOverlap(['m_03'], ['Color_Analysis']), false, 'overlap: different services');
eq(servicesOverlap(['m_03', 'mani_01'], ['mani_01']), true, 'overlap: a shared service');
eq(servicesOverlap([], ['Color_Analysis']), true, 'overlap: an old record without services matches');
proposalRow.coordinator_events = [{ location: 'Boston', date: '2026-12-18', services: ['m_03'], status: 'error', coordinatorEventId: null }];
await recordOnProposal(supabase, 'p-1', [{ location: 'Boston', date: '2026-12-18', services: ['Color_Analysis'], status: 'created', coordinatorEventId: 'c-1' }]);
eq(proposalRow.coordinator_events.map((e) => e.status), ['error', 'created'], 'a color success does not erase the massage failure');
await recordOnProposal(supabase, 'p-1', [{ location: 'Boston', date: '2026-12-18', services: ['m_03'], status: 'created', coordinatorEventId: 'm-1' }]);
eq(proposalRow.coordinator_events.map((e) => e.coordinatorEventId), ['c-1', 'm-1'], 'the massage success replaces its own failure');
proposalRow.coordinator_events = [];

// --- create_signup_link from the proposal ------------------------------------------

const call = (params) => createSignupLink({ proposalId: 'p-1', addProTbdSeats: false, ...params }, supabase, null, { startedAt: Date.now() });

let res = await call({});
eq(res.needsChoice, true, 'no choice given: asks which event');
eq(res.events && res.events.map((e) => e.serviceTypes), [['massage'], ['color-analysis']], 'the choice lists each event\'s serviceTypes');

res = await call({ serviceType: 'color-analysis' });
eq(res.ready, true, `color preview is ready ${JSON.stringify(res.issues || [])}`);
eq(res.event && [res.event.services, res.event.appointmentMinutes, res.event.proPayPerHour, res.event.bookableTimes], [['Color Analysis Sessions'], 10, 250, 24], 'color preview: its service, 10 minutes, $250, 24 times');

res = await call({ serviceType: 'color-analysis', confirm: true });
eq(res.created, true, 'color event created');
eq(sentToAddEvent.length, 1, 'one addEvent');
eq([sentToAddEvent[0].lengthPerService, sentToAddEvent[0].barberHourlyRate], [10, 250], 'addEvent got 10 minutes and $250');
eq(proposalRow.coordinator_events.map((e) => e.services), [['Color_Analysis']], 'the record names its services');
const colorId = res.event && res.event.eventId;

res = await call({ serviceType: 'massage' });
eq(res.ready, true, `massage preview is ready beside the color event ${JSON.stringify(res.issues || [])}`);
eq(res.existingEvent, null, 'massage preview: the color event at the same place and time is not it');

res = await call({ serviceType: 'massage', confirm: true });
eq(res.created, true, 'massage event created');
eq(sentToAddEvent.length, 2, 'two addEvents in all');
eq([sentToAddEvent[1].lengthPerService, sentToAddEvent[1].barberHourlyRate], [20, 50], 'massage addEvent got 20 minutes and $50');

res = await call({ serviceType: 'color-analysis', confirm: true });
eq([res.created, res.event && res.event.eventId, sentToAddEvent.length], [false, colorId, 2], 'a color retry finds its own event, no third addEvent');

res = await call({ serviceType: 'color-analysis' });
eq(res.existingEvent && res.existingEvent.eventId, colorId, 'a color preview after creating shows the existing event');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

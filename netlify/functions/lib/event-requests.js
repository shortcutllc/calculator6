/**
 * New event requests for the AI tools (Pro in Slack and the teammates'
 * connector): list_event_requests and get_event_request. Read-only.
 *
 * Where a request lives:
 *  1. Parse `EventRequest`, saved by the backend's createAnEvent (SCCloudCode
 *     core-services/public.ts), which the website's quote sheet and its legacy
 *     popup call. The main record; the coordinator's #/eventRequests page lists
 *     the same rows. Read as the coordinator admin (lib/parse-admin.js).
 *  2. The website's own copy: getshortcut.co /api/leads, which reads the Netlify
 *     Blobs store `leads` the site writes after Parse answers. It is the only
 *     record of a lead Parse refused. Needs WEBSITE_LEADS_KEY (the website's
 *     LEADS_READ_KEY); without it the tools say the backup was not checked.
 * A website copy and a Parse row are one request when the email matches and they
 * arrived within MATCH_WINDOW_MS of each other.
 *
 * The form sends ten strings. `otherInfo` is the visitor's note followed by the
 * estimator and attribution lines ("Format: ...", "Follow up: call", "Source:
 * ..."); those trailing "Label: value" lines are split out as `details`.
 *
 * Likely junk is a guess, flagged with its reasons and never hidden unless asked
 * (Will, 2026-12-08). The signals are the May 2026 backfill's
 * (scripts/backfill-parse-crm.mjs junkSignals), plus test submissions.
 */
import { queryParse } from './parse-admin.js';

const DAY_MS = 86_400_000;
const MATCH_WINDOW_MS = 15 * 60_000;
const WEBSITE_LEADS_URL = process.env.WEBSITE_LEADS_URL || 'https://www.getshortcut.co/api/leads';
const WEBSITE_TIMEOUT_MS = 4000;
export const COORDINATOR_REQUESTS_PAGE = 'https://admin.shortcutpros.com/#/eventRequests';

const PROPOSAL_SHORT_URL = 'https://proposals.getshortcut.co/p';
const PROPOSAL_BASE_URL = 'https://proposals.getshortcut.co/proposal';
// Same rule as slack-tools.js getProposalShareUrl (kept here to avoid a circular import).
const proposalUrl = (id, slug) => (slug ? `${PROPOSAL_SHORT_URL}/${slug}` : `${PROPOSAL_BASE_URL}/${id}?shared=true`);

const PARSE_KEYS = [
  'type', 'firstName', 'lastName', 'email', 'phone', 'company', 'location', 'locationSpecify',
  'dateString', 'numPeople', 'otherInfo', 'barberChair', 'howDidYouHear', 'eventType',
  'eventTypeSpecify', 'specialRequests', 'details', 'createdAt',
];
const LEGACY_FIELDS = ['locationSpecify', 'eventType', 'eventTypeSpecify', 'specialRequests', 'details', 'barberChair', 'howDidYouHear'];

export const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'ymail.com', 'hotmail.com', 'outlook.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com',
  'proton.me', 'protonmail.com', 'gmx.com', 'mail.com', 'comcast.net',
  'verizon.net', 'sbcglobal.net', 'att.net',
]);
const OWN_DOMAINS = new Set(['getshortcut.co', 'shortcutpros.com']);
const WEBSITE_PROD_HOSTS = new Set(['www.getshortcut.co', 'getshortcut.co']);

const str = (v) => (v == null ? '' : String(v)).trim();
const lc = (v) => str(v).toLowerCase();
const isoDate = (ms) => ({ __type: 'Date', iso: new Date(ms).toISOString() });
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const domainOf = (email) => {
  const at = lc(email).lastIndexOf('@');
  return at >= 0 ? lc(email).slice(at + 1) : '';
};
const PARSE_ID_RE = /^[A-Za-z0-9]{10}$/;
const WEBSITE_KEY_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z_[A-Za-z0-9_-]{8,64}$/;

/** "Thu, Dec 4, 2026, 12:04 AM ET": the team works on New York time. */
export function receivedLabel(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return `${new Date(t).toLocaleString('en-US', {
    timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  })} ET`;
}

// ---- otherInfo --------------------------------------------------------------------

// One estimator or attribution line: a short label, a colon, a value. Labels may be
// lowercase (the ad click ids gclid and gbraid sit in the middle of the block, between
// "Landing page" and "First seen") or start with a digit (an older estimator wrote
// "20 min chair massage: ..."). Both seen in real requests, Dec 2026.
const DETAIL_LINE = /^([A-Za-z0-9][A-Za-z0-9 _/-]{0,28}):\s+(\S.*)$/;

/**
 * Splits otherInfo into the visitor's own note and the labelled lines the website
 * appends after it (useQuoteSheet.js buildQuoteDetail, plus attribution). Walks up
 * from the end while lines look like "Label: value", so a note in the middle stays
 * the note. Nothing is dropped: get_event_request also returns the raw text.
 */
export function splitOtherInfo(text) {
  const lines = str(text).split(/\r?\n/);
  const details = [];
  let end = lines.length;
  while (end > 0) {
    const line = lines[end - 1].trim();
    if (!line) { end -= 1; continue; }
    const m = DETAIL_LINE.exec(line);
    if (!m) break;
    details.unshift({ label: m[1].trim(), value: m[2].trim() });
    end -= 1;
  }
  return { note: lines.slice(0, end).join('\n').trim(), details };
}

const detailValue = (details, re) => details.find((d) => re.test(d.label))?.value || '';

// ---- One request, from either source ------------------------------------------------

function kindOf(type, websiteKind) {
  if (websiteKind === 'pro' || /^pro application/i.test(type)) return 'pro_application';
  if (/^newsletter/i.test(type)) return 'newsletter';
  return 'client';
}

/** The ten form fields (both sources carry them) as one request. */
function fromFields(f, extra) {
  const type = str(f.type);
  const { note, details } = splitOtherInfo(f.otherInfo);
  const followUp = detailValue(details, /^follow up$/i);
  return {
    requestId: extra.requestId,
    receivedAt: extra.receivedAt,
    received: receivedLabel(extra.receivedAt),
    kind: kindOf(type, extra.websiteKind),
    name: [str(f.firstName), str(f.lastName)].filter(Boolean).join(' '),
    email: str(f.email),
    phone: str(f.phone),
    company: str(f.company),
    services: type ? type.split(/\s*,\s*/).filter(Boolean) : [],
    locations: str(f.location) ? str(f.location).split(/\s*;\s*/).filter(Boolean) : [],
    headcount: str(f.numPeople),
    dateWanted: str(f.dateString ?? f.date),
    followUp: followUp || '',
    preferredCall: detailValue(details, /^preferred call$/i),
    estimate: detailValue(details, /^estimate$/i),
    note,
    details,
    rawOtherInfo: str(f.otherInfo),
  };
}

function fromParse(row) {
  const req = fromFields(row, {
    requestId: row.objectId,
    receivedAt: row.createdAt?.iso || row.createdAt || '',
  });
  const legacy = {};
  for (const k of LEGACY_FIELDS) if (str(row[k])) legacy[k] = str(row[k]);
  return { ...req, legacy, savedInBackend: true, inWebsiteBackup: null, website: null };
}

function fromWebsite(lead) {
  const meta = lead.meta || {};
  const req = fromFields(lead.payload || {}, {
    requestId: lead.key,
    receivedAt: lead.receivedAt,
    websiteKind: meta.kind,
  });
  return {
    ...req,
    legacy: {},
    // parseOk false: the visitor saw an error and the backend has no row.
    savedInBackend: meta.parseOk === false ? false : null,
    inWebsiteBackup: true,
    website: websiteInfo(lead),
  };
}

function websiteInfo(lead) {
  const meta = lead.meta || {};
  return {
    key: lead.key,
    page: meta.page || '',
    sourceUrl: meta.sourceUrl || '',
    estimateValue: meta.value ?? null,
    backendSaved: meta.parseOk,
    host: lead.host || '',
  };
}

// ---- Likely junk -----------------------------------------------------------------

/**
 * The May backfill's signals, on the visitor's own words only (the attribution
 * lines carry our own URLs), plus test submissions. `counts` are the repeat
 * counts of phone and email in the requests being listed.
 */
export function junkReasons(req, counts = { phone: new Map(), email: new Map() }) {
  const reasons = [];
  const domain = domainOf(req.email);
  const freeEmail = FREE_EMAIL_DOMAINS.has(domain);
  if (freeEmail && !req.company) reasons.push('personal email and no company (usually an individual or a home-service client)');
  const phoneKey = req.phone.replace(/\D/g, '');
  if (phoneKey && (counts.phone.get(phoneKey) || 0) >= 4) reasons.push('the same phone sent 4 or more requests');
  if (req.email && (counts.email.get(lc(req.email)) || 0) >= 4) reasons.push('the same email sent 4 or more requests');
  if (/https?:\/\/|www\./i.test(`${req.company} ${req.note}`)) reasons.push('a link in the company or note');
  if (req.company.split(/\s+/).some((t) => t.length >= 8 && !/[aeiou]/i.test(t))) reasons.push('the company name looks like gibberish');
  // "Test Test", company "test", or a type like "TEST - please ignore"; not a real
  // company that merely contains the word.
  const testWord = [...req.name.split(/\s+/), req.company].some((w) => /^(test|testing)$/i.test(w));
  const testType = /^test\b|please ignore/i.test(req.services.join(', '));
  if (OWN_DOMAINS.has(domain) || testWord || testType) reasons.push('looks like a test submission');
  if (req.website && req.website.host && !WEBSITE_PROD_HOSTS.has(req.website.host)) {
    reasons.push(`sent from ${req.website.host}, not the live site`);
  }
  return reasons;
}

function repeatCounts(requests) {
  const phone = new Map();
  const email = new Map();
  for (const r of requests) {
    const p = r.phone.replace(/\D/g, '');
    if (p) phone.set(p, (phone.get(p) || 0) + 1);
    if (r.email) email.set(lc(r.email), (email.get(lc(r.email)) || 0) + 1);
  }
  return { phone, email };
}

// ---- Sources ---------------------------------------------------------------------

async function parseRequests({ sinceMs, search, limit }) {
  const where = { createdAt: { $gte: isoDate(sinceMs) } };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    where.$or = ['firstName', 'lastName', 'email', 'company'].map((k) => ({ [k]: rx }));
  }
  const rows = await queryParse('EventRequest', { where, keys: PARSE_KEYS, limit, order: '-createdAt' });
  return rows.map(fromParse);
}

/** The website copy: { leads } or { error } (never throws). */
async function websiteLeads(query) {
  const key = process.env.WEBSITE_LEADS_KEY;
  if (!key) return { error: 'not configured (WEBSITE_LEADS_KEY is not set on the proposals site)' };
  try {
    const res = await fetch(`${WEBSITE_LEADS_URL}?${new URLSearchParams(query)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(WEBSITE_TIMEOUT_MS),
    });
    const body = await res.json().catch(() => ({}));
    // Only the endpoint's own "No such lead" means none. A plain 404 is the site
    // without /api/leads (not deployed yet): the backup was NOT read.
    if (res.status === 404 && body.error === 'No such lead') return { leads: [] };
    if (!res.ok) return { error: `the website answered ${res.status}${body.error ? ` (${body.error})` : ''}` };
    if (body.lead) return { leads: [body.lead] };
    const leads = Array.isArray(body.leads) ? body.leads : [];
    return { leads, truncated: Number(body.total) > leads.length };
  } catch (err) {
    return { error: `could not reach the website (${err.name === 'TimeoutError' ? 'timed out' : err.message || err})` };
  }
}

/** The website lead that is this Parse row: same email, close in time. */
function sameRequest(parseReq, lead) {
  const email = lc(lead.payload?.email);
  if (!email || email !== lc(parseReq.email)) return false;
  return Math.abs(Date.parse(lead.receivedAt) - Date.parse(parseReq.receivedAt)) <= MATCH_WINDOW_MS;
}

/** Joins the website copies to the Parse rows; leads with no Parse row stand alone. */
function merge(parseReqs, leads) {
  const used = new Set();
  for (const req of parseReqs) {
    const lead = leads.find((l, i) => !used.has(i) && sameRequest(req, l));
    if (!lead) continue;
    used.add(leads.indexOf(lead));
    req.inWebsiteBackup = true;
    req.website = websiteInfo(lead);
  }
  const websiteOnly = leads.filter((_, i) => !used.has(i)).map(fromWebsite);
  return [...parseReqs, ...websiteOnly].sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));
}

// ---- Proposals made for a request ---------------------------------------------------

// Only characters that cannot break a PostgREST filter (no commas, parentheses or
// quotes); the values are also double-quoted, so dots and spaces are safe.
const SAFE_EMAIL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+$/;
export const companyPattern = (c) => str(c).replace(/[^A-Za-z0-9 &.-]/g, ' ').replace(/\s+/g, ' ').trim();

/** The PostgREST or-filter for these emails and companies, or '' for none. */
export function proposalFilter(emails, companies) {
  const ors = [];
  for (const e of new Set(emails.map(lc))) if (SAFE_EMAIL.test(e)) ors.push(`client_email.ilike."${e}"`);
  for (const c of new Set(companies.map(companyPattern))) if (c.length >= 3) ors.push(`client_name.ilike."%${c}%"`);
  return ors.join(',');
}

/** Proposals whose client email is one of these, or whose client name contains one of
 *  these companies. Newest first. */
async function proposalsFor(supabase, emails, companies) {
  const filter = proposalFilter(emails, companies);
  if (!filter || !supabase) return [];
  const { data, error } = await supabase
    .from('proposals')
    .select('id, slug, client_name, client_email, status, created_at')
    .or(filter)
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) {
    console.warn('event requests: proposal lookup failed:', error.message);
    return [];
  }
  return data || [];
}

function proposalsForRequest(req, proposals) {
  const email = lc(req.email);
  const company = companyPattern(req.company).toLowerCase();
  const byEmail = proposals.filter((p) => email && lc(p.client_email) === email);
  const byCompany = company.length >= 3
    ? proposals.filter((p) => !byEmail.includes(p) && lc(p.client_name).includes(company))
    : [];
  return [
    ...byEmail.map((p) => ({ ...proposalCard(p), matchedBy: 'email' })),
    ...byCompany.map((p) => ({ ...proposalCard(p), matchedBy: 'company name' })),
  ];
}

const proposalCard = (p) => ({
  proposalId: p.id,
  clientName: p.client_name,
  status: p.status,
  createdAt: p.created_at,
  url: proposalUrl(p.id, p.slug),
});

// ---- list_event_requests -----------------------------------------------------------

const DEFAULT_DAYS = 14;
const MAX_DAYS = 365;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export async function listEventRequests(params = {}, supabase) {
  const days = Math.min(Math.max(Number(params.days) || DEFAULT_DAYS, 1), MAX_DAYS);
  const limit = Math.min(Math.max(Math.round(Number(params.limit)) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const search = str(params.search).slice(0, 80);
  const sinceMs = Date.now() - days * DAY_MS;

  // Fetch more than asked for: kinds and junk are filtered after.
  const [parseReqs, site] = await Promise.all([
    parseRequests({ sinceMs, search, limit: 200 }),
    websiteLeads({ since: new Date(sinceMs).toISOString(), limit: '200' }),
  ]);
  const searchLc = search.toLowerCase();
  const leads = (site.leads || []).filter((l) => {
    if (!searchLc) return true;
    const p = l.payload || {};
    return [p.firstName, p.lastName, p.email, p.company].some((v) => lc(v).includes(searchLc));
  });

  const all = merge(parseReqs, leads);
  // The backup was read, so a backend row with no copy there is "not in the backup"
  // (false), not "unknown". Only where the copies reach back that far: past the
  // oldest one fetched (a window with more than 200) it stays unknown.
  if (!site.error) {
    const oldest = site.truncated && leads.length
      ? Math.min(...leads.map((l) => Date.parse(l.receivedAt))) - MATCH_WINDOW_MS
      : -Infinity;
    for (const r of all) {
      if (r.inWebsiteBackup === null && Date.parse(r.receivedAt) >= oldest) r.inWebsiteBackup = false;
    }
  }
  const counts = repeatCounts(all);
  for (const r of all) {
    r.junkReasons = junkReasons(r, counts);
    r.likelyJunk = r.junkReasons.length > 0;
  }

  const otherCount = all.filter((r) => r.kind !== 'client').length;
  let shown = params.includeOther === true ? all : all.filter((r) => r.kind === 'client');
  const junkCount = shown.filter((r) => r.likelyJunk).length;
  if (params.hideJunk === true) shown = shown.filter((r) => !r.likelyJunk);
  shown = shown.slice(0, limit);

  const proposals = await proposalsFor(supabase, shown.map((r) => r.email), shown.map((r) => r.company));
  const notSaved = shown.filter((r) => r.savedInBackend === false).length;

  return {
    success: true,
    window: { days, from: new Date(sinceMs).toISOString() },
    count: shown.length,
    requests: shown.map((r) => listCard(r, proposalsForRequest(r, proposals))),
    left: {
      otherForms: params.includeOther === true ? 0 : otherCount,
      likelyJunk: params.hideJunk === true ? junkCount : 0,
    },
    sources: {
      backend: 'read (Parse EventRequest)',
      websiteBackup: site.error ? `NOT checked: ${site.error}` : 'read (getshortcut.co leads store)',
    },
    coordinatorPage: COORDINATOR_REQUESTS_PAGE,
    next: [
      'Call get_event_request with a requestId for everything the person wrote, every proposal made for them and their earlier requests.',
      notSaved
        ? `${notSaved} request(s) never reached the backend (savedInBackend false): the visitor saw an error and the only record is the website's copy. Say so first.`
        : null,
      'Before drafting a proposal for a request, check its proposals: website quote requests often already have a draft.',
    ].filter(Boolean).join(' '),
  };
}

function listCard(r, proposals) {
  return {
    requestId: r.requestId,
    received: r.received,
    receivedAt: r.receivedAt,
    kind: r.kind,
    name: r.name,
    company: r.company,
    email: r.email,
    phone: r.phone,
    services: r.services,
    locations: r.locations,
    headcount: r.headcount,
    dateWanted: r.dateWanted,
    followUp: r.followUp,
    estimate: r.estimate,
    notePreview: r.note.length > 200 ? `${r.note.slice(0, 200)}...` : r.note,
    savedInBackend: r.savedInBackend,
    inWebsiteBackup: r.inWebsiteBackup,
    likelyJunk: r.likelyJunk,
    junkReasons: r.junkReasons,
    proposals: proposals.slice(0, 3),
  };
}

// ---- get_event_request -------------------------------------------------------------

export async function getEventRequest(params = {}, supabase) {
  const id = str(params.requestId);
  if (!id) return { error: 'requestId is required (from list_event_requests).' };

  let req = null;
  let site = {};
  if (PARSE_ID_RE.test(id)) {
    const rows = await queryParse('EventRequest', { where: { objectId: id }, keys: PARSE_KEYS, limit: 1 });
    if (!rows.length) return { error: `No event request ${id}.` };
    req = fromParse(rows[0]);
    // Its website copy, if any, arrived within minutes of it.
    const t = Date.parse(req.receivedAt);
    site = await websiteLeads({
      since: new Date(t - MATCH_WINDOW_MS).toISOString(),
      until: new Date(t + MATCH_WINDOW_MS).toISOString(),
      limit: '200',
    });
    const lead = (site.leads || []).find((l) => sameRequest(req, l));
    if (lead) {
      req.inWebsiteBackup = true;
      req.website = websiteInfo(lead);
    } else if (!site.error) {
      req.inWebsiteBackup = false;
    }
  } else if (WEBSITE_KEY_RE.test(id)) {
    site = await websiteLeads({ key: id });
    if (site.error) return { error: `That request is in the website's copy, which could not be read: ${site.error}` };
    if (!site.leads.length) return { error: `No event request ${id}.` };
    req = fromWebsite(site.leads[0]);
    // A copy the website thinks Parse saved: look for the row.
    if (req.savedInBackend !== false && req.email) {
      const t = Date.parse(req.receivedAt);
      const rows = await queryParse('EventRequest', {
        where: { email: req.email, createdAt: { $gte: isoDate(t - MATCH_WINDOW_MS), $lte: isoDate(t + MATCH_WINDOW_MS) } },
        keys: PARSE_KEYS,
        limit: 1,
      });
      req.savedInBackend = rows.length > 0;
      if (rows.length) req.backendRequestId = rows[0].objectId;
    }
  } else {
    return { error: 'requestId is a backend id (10 letters and digits) or a website key (time_id), as list_event_requests gives them.' };
  }

  const earlier = await earlierRequests(req);
  req.junkReasons = junkReasons(req, repeatCounts([req, ...earlier]));
  req.likelyJunk = req.junkReasons.length > 0;
  const proposals = proposalsForRequest(req, await proposalsFor(supabase, [req.email], [req.company]));

  return {
    success: true,
    request: req,
    proposals,
    earlierRequests: earlier.map((e) => ({
      requestId: e.requestId,
      received: e.received,
      name: e.name,
      company: e.company,
      email: e.email,
      services: e.services,
      headcount: e.headcount,
      notePreview: e.note.length > 160 ? `${e.note.slice(0, 160)}...` : e.note,
    })),
    sources: {
      backend: 'read (Parse EventRequest)',
      websiteBackup: site.error ? `NOT checked: ${site.error}` : 'read (getshortcut.co leads store)',
    },
    coordinatorPage: COORDINATOR_REQUESTS_PAGE,
    next: proposals.length
      ? 'A proposal already exists for this request (proposals). Open it with get_proposal before making another.'
      : 'No proposal matches this email or company yet. search_proposals by the company to be sure before making one.',
  };
}

/** The same person's (or, on a work email, the same company's) other requests. */
async function earlierRequests(req) {
  const ors = [];
  if (req.email) ors.push({ email: { $regex: `^${escapeRegex(req.email)}$`, $options: 'i' } });
  const domain = domainOf(req.email);
  if (domain && !FREE_EMAIL_DOMAINS.has(domain) && !OWN_DOMAINS.has(domain)) {
    ors.push({ email: { $regex: `@${escapeRegex(domain)}$`, $options: 'i' } });
  }
  if (!ors.length) return [];
  const rows = await queryParse('EventRequest', { where: { $or: ors }, keys: PARSE_KEYS, limit: 25, order: '-createdAt' });
  const selfId = req.backendRequestId || req.requestId;
  return rows.map(fromParse).filter((r) => r.requestId !== selfId).slice(0, 10);
}

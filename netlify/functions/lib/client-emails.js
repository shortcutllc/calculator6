/**
 * build_client_email (Will, 2026-12-10): the client emails from the staff Client
 * Email Creator, built for the AI tools, so Pro or a teammate's AI can put the
 * complete, formatted email in Gmail instead of retyping it.
 *
 * Before this the AIs rebuilt the Key Info email by hand and lost its formatting,
 * and they copied links out of Gmail pages, where Gmail shows every link as
 * https://www.google.com/url?q=<link>&source=gmail&ust=<expiry>&sa=E. Those
 * redirects went into drafts and sent mail (found Dec 10 2026), and once
 * `ust` passes a client clicking one gets Google's "Redirect Notice" page.
 *
 * The email is the creator's own template (client-email-templates.js), filled from
 * the proposal the way the creator fills it, plus what the creator leaves for staff
 * to paste: the booking and manager page links (the proposal's coordinator events),
 * the signage link (its QR sign), the invoice link and due date (its Stripe invoice)
 * and the Pros on its events. Every link is the direct URL; any Google redirect
 * passed in is unwrapped. Returns htmlBody for Gmail's create_draft and textBody
 * for its plain-text part.
 */
import { callParse } from './parse-admin.js';
import { escapeHtml, htmlToText, unwrapGoogleRedirect, unwrapLinksInHtml } from './email-html.js';
import { draftInCallersGmail } from './gmail-drafts.js';

export { htmlToText, unwrapGoogleRedirect, unwrapLinksInHtml };
import { eventLinks, describeWhen } from './coordinator-events.js';
import { proposalSignupDemo } from './demo-signup.js';
import { stripeFromEnv } from './invoice-status.js';
import {
  detectEmailType,
  detectServiceVariant,
  formatDateAmerican,
  formatServiceType,
  generateKeyInfoEmail,
  generatePostCallEmail,
  getDefaultSubject,
} from './client-email-templates.js';

const SITE = 'https://proposals.getshortcut.co';
const VARIANTS = ['generic', 'massage', 'hair', 'nails'];
const clean = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const has = (o, k) => o && o[k] !== undefined && o[k] !== null && String(o[k]).trim() !== '';

// ---- what the proposal has ---------------------------------------------------------

function serviceTypesOf(data) {
  const types = [];
  for (const loc of Object.values((data && data.services) || {})) {
    for (const day of Object.values(loc || {})) {
      for (const s of (day && day.services) || []) {
        if (s && s.serviceType && !types.some((t) => t.serviceType === s.serviceType)) types.push(s);
      }
    }
  }
  return types;
}

/** The creator's event type (the first service, named), with express manicures named as such. */
function eventTypeOf(data) {
  const first = serviceTypesOf(data)[0];
  if (!first) return '';
  if (first.serviceType === 'nails' && first.nailsType === 'express-manicure') return 'Express Manicure';
  return formatServiceType(first.serviceType);
}

function datesOf(data) {
  return (Array.isArray(data && data.eventDates) ? data.eventDates : []).filter((d) => /^\d{4}-\d{2}-\d{2}/.test(String(d))).sort();
}

const todayIso = () => new Date().toISOString().slice(0, 10);

/** The proposal's coordinator events with their links and Pros, via the backend. */
async function proposalEvents(p, warnings) {
  const ids = (Array.isArray(p.coordinator_events) ? p.coordinator_events : []).map((e) => e && e.coordinatorEventId).filter(Boolean);
  if (!ids.length) return [];
  try {
    const res = await callParse('pullEventStaffing_Admin', { eventIDs: ids });
    return (res.events || [])
      .filter((e) => !e.cancelled)
      .map((e) => ({
        eventId: e.id,
        name: e.name,
        code: e.mobileEventCode || null,
        when: describeWhen(e.startTime, e.endTime, e.timezoneOffset, e.timezoneAbbreviation),
        startTime: e.startTime,
        ...eventLinks(e.id, e.mobileEventCode),
        pros: (e.seats || []).filter((s) => !s.placeholder && s.fullName).map((s) => s.fullName),
      }));
  } catch (err) {
    warnings.push(`Could not read the coordinator events: ${err.message || err}`);
    return [];
  }
}

async function signupRows(supabase, id) {
  const { data } = await supabase
    .from('sign_up_links')
    .select('signup_url, event_name, event_location, event_date, coordinator_event_id')
    .eq('proposal_id', id)
    .not('signup_url', 'is', null);
  return data || [];
}

async function qrSignLink(supabase, id) {
  const { data } = await supabase
    .from('qr_code_signs')
    .select('unique_token, status, created_at, data')
    .eq('data->>proposalId', id)
    .order('created_at', { ascending: false })
    .limit(5);
  const sign = (data || []).find((s) => s.status !== 'archived' && s.unique_token);
  return sign ? `${SITE}/qr-code-sign/${sign.unique_token}` : '';
}

async function invoiceFor(supabase, id, warnings) {
  const { data } = await supabase
    .from('stripe_invoices')
    .select('stripe_invoice_id, invoice_url, status, created_at')
    .eq('proposal_id', id)
    .order('created_at', { ascending: false })
    .limit(5);
  const row = (data || []).find((r) => r.invoice_url && !['void', 'uncollectible', 'draft'].includes(r.status));
  if (!row) return null;
  let due = null;
  const stripe = stripeFromEnv();
  if (stripe && row.stripe_invoice_id) {
    try {
      const inv = await stripe.invoices.retrieve(row.stripe_invoice_id);
      if (inv && inv.due_date) due = new Date(inv.due_date * 1000).toISOString().slice(0, 10);
    } catch (err) {
      warnings.push(`Could not read the invoice's due date from Stripe: ${err.message || err}`);
    }
  }
  return { url: row.invoice_url, status: row.status, dueIso: due };
}

/** "Hi Name," then the note as its own paragraph(s), in the template's style. */
function withNote(html, note) {
  const text = clean(note, 3000);
  if (!text) return html;
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br/>')}</p>`)
    .join('');
  const i = html.indexOf('</p>');
  return i < 0 ? html : html.slice(0, i + 4) + paras + html.slice(i + 4);
}

/** The template's sign-off (Jaimie's), swapped for "Best," alone (the sender's own
 *  Gmail signature follows) or another name and title. */
const TEMPLATE_SIGNATURE = '<p style="margin-top:24px;">Best,<br/><b>Jaimie Pritchard</b><br/><span style="color:#666;">Head of Operations, Shortcut</span></p>';
export function withSignOff(html, signOff, warnings = []) {
  const v = clean(signOff, 120);
  if (!v) return html;
  if (!html.includes(TEMPLATE_SIGNATURE)) {
    warnings.push('The template\'s sign-off has changed, so signOff was not applied.');
    return html;
  }
  if (v.toLowerCase() === 'gmail') return html.replace(TEMPLATE_SIGNATURE, '<p style="margin-top:24px;">Best,</p>');
  const [name, ...rest] = v.split(',');
  const title = rest.join(',').trim();
  return html.replace(
    TEMPLATE_SIGNATURE,
    `<p style="margin-top:24px;">Best,<br/><b>${escapeHtml(name.trim())}</b>${title ? `<br/><span style="color:#666;">${escapeHtml(title)}</span>` : ''}</p>`
  );
}

// ---- the tool --------------------------------------------------------------------------

export async function buildClientEmail(params, supabase, caller = {}) {
  const id = clean(params.proposalId, 64);
  if (!id) return { error: 'Which proposal? (proposalId, from search_proposals)' };
  const { data: p, error } = await supabase
    .from('proposals')
    .select('id, slug, status, client_name, data, customization, coordinator_events, partnership_type, proposal_type, client_logo_url')
    .eq('id', id)
    .maybeSingle();
  if (error || !p) return { error: 'No proposal has that id.' };

  const data = p.data || {};
  const shape = { status: p.status, data: { services: data.services || {} } };
  const emailType = ['post-call', 'key-info'].includes(params.emailType) ? params.emailType : detectEmailType(shape);
  const variant = VARIANTS.includes(params.serviceVariant) ? params.serviceVariant : detectServiceVariant(shape);
  const companyName = clean(params.companyName, 120) || data.clientName || p.client_name || '';
  const contactName =
    clean(params.contactName, 80) || (p.customization && p.customization.contactFirstName) || (data.customization && data.customization.contactFirstName) || '';
  const eventType = clean(params.eventType, 80) || eventTypeOf(data);
  const link = (k) => (has(params, k) ? unwrapGoogleRedirect(params[k]) : '');
  const warnings = [];
  const sources = {};
  let html;
  let fields;
  let events = [];

  if (emailType === 'post-call') {
    const demo = proposalSignupDemo(p);
    const proposalLink = link('proposalLink') || (p.slug ? `${SITE}/p/${p.slug}` : `${SITE}/proposal/${p.id}?shared=true`);
    const testSignupLink = link('testSignupLink') || demo.demoSignupUrl || '';
    sources.testSignupLink = has(params, 'testSignupLink') ? 'given' : demo.demoSignupUrl ? 'the proposal\'s demo booking page (demoSignupUrl)' : 'none';
    fields = { contactName, companyName, eventType, proposalLink, testSignupLink };
    html = generatePostCallEmail(fields);
  } else {
    events = await proposalEvents(p, warnings);
    const rows = await signupRows(supabase, p.id);
    const codes = Array.from(new Set(events.map((e) => e.code).filter(Boolean)));

    let bookingLink = link('bookingLink');
    if (bookingLink) sources.bookingLink = 'given';
    else if (codes.length === 1 && events[0].seriesUrl) {
      bookingLink = events[0].seriesUrl;
      sources.bookingLink = events.length > 1 ? `the series page for all ${events.length} events (code ${codes[0]})` : `the event's series page (code ${codes[0]})`;
    } else if (rows.length) {
      bookingLink = rows[0].signup_url;
      sources.bookingLink = rows.length > 1 ? `the first of ${rows.length} sign-up links (${rows[0].event_location || rows[0].event_name}); the others are in links.events` : 'the proposal\'s sign-up link';
    }

    let managerPageLink = link('managerPageLink');
    if (managerPageLink) sources.managerPageLink = 'given';
    else if (codes.length === 1 && events[0].managerUrl) {
      managerPageLink = events[0].managerUrl;
      sources.managerPageLink = `the manager page for code ${codes[0]}`;
    } else if (codes.length > 1) warnings.push(`The events use ${codes.length} codes (${codes.join(', ')}), so there is no single manager page; each is in links.events.`);

    let qrCodeSignLink = link('qrCodeSignLink');
    if (qrCodeSignLink) sources.qrCodeSignLink = 'given';
    else if ((qrCodeSignLink = await qrSignLink(supabase, p.id))) sources.qrCodeSignLink = 'the proposal\'s QR sign';

    let invoiceLink = link('invoiceLink');
    let paymentDueDate = clean(params.paymentDueDate, 60);
    if (invoiceLink) sources.invoiceLink = 'given';
    const inv = !invoiceLink || !paymentDueDate ? await invoiceFor(supabase, p.id, warnings) : null;
    if (!invoiceLink && inv) {
      invoiceLink = inv.url;
      sources.invoiceLink = `the proposal's Stripe invoice (${inv.status})`;
    }
    if (paymentDueDate) {
      sources.paymentDueDate = 'given';
      paymentDueDate = formatDateAmerican(paymentDueDate);
    } else if (inv && inv.dueIso) {
      paymentDueDate = formatDateAmerican(inv.dueIso);
      sources.paymentDueDate = 'the Stripe invoice\'s due date';
    } else if (inv) {
      warnings.push('Could not read the invoice\'s due date: the email says "[Date]". Pass paymentDueDate.');
    } else {
      warnings.push('No invoice for this proposal yet: the email says "[Date]" for the due date and has no payment link. create_invoice makes one (Will\'s account).');
    }

    const dates = datesOf(data);
    const nextDate = dates.find((d) => d >= todayIso()) || dates[0] || '';
    const eventDate = clean(params.eventDate, 80) ? formatDateAmerican(clean(params.eventDate, 80)) : formatDateAmerican(nextDate);
    if (dates.length > 1 && !has(params, 'eventDate')) warnings.push(`The proposal has ${dates.length} dates; the email names ${eventDate}. Pass eventDate to change it.`);

    let proInfo;
    if (Array.isArray(params.pros) && params.pros.length) {
      proInfo = params.pros.map((x) => (typeof x === 'string' ? { name: clean(x, 80), type: '' } : { name: clean(x && x.name, 80), type: clean(x && x.type, 60) }));
      sources.pros = 'given';
    } else {
      const names = Array.from(new Set(events.flatMap((e) => e.pros)));
      proInfo = names.map((name) => ({ name, type: '' }));
      if (names.length) sources.pros = 'the Pros on its coordinator events';
    }

    fields = { contactName, companyName, eventDate, eventType, bookingLink, managerPageLink, proInfo, invoiceLink, paymentDueDate, qrCodeSignLink };
    html = generateKeyInfoEmail(fields, variant);
  }

  html = unwrapLinksInHtml(withSignOff(withNote(html, params.note), params.signOff, warnings));
  const missing = Array.from(new Set((html.match(/\[(Name|Company|Date|Booking Link|Pro information to be added)\]/g) || []).map((m) => m.slice(1, -1))));
  const subject = clean(params.subject, 200) || getDefaultSubject(emailType, variant, companyName);

  const textBody = htmlToText(html);
  let draft;
  if (params.createDraft === true) {
    draft = await draftInCallersGmail(supabase, caller.email, {
      to: params.to,
      cc: params.cc,
      subject,
      html,
      replyToMessageId: params.replyToMessageId,
      includeSignature: params.includeSignature === true || clean(params.signOff).toLowerCase() === 'gmail',
    });
  }

  return {
    ...(draft ? { gmailDraft: draft } : {}),
    emailType,
    serviceVariant: variant,
    subject,
    htmlBody: html,
    textBody,
    filled: fields,
    sources,
    missing,
    warnings: warnings.length ? warnings : undefined,
    links: events.length
      ? { events: events.map((e) => ({ name: e.name, when: e.when, signupUrl: e.signupUrl, seriesUrl: e.seriesUrl, managerUrl: e.managerUrl, pros: e.pros })) }
      : undefined,
    next: draft
      ? draft.error
        ? 'The Gmail draft was not made (gmailDraft.error). Tell the user why; do not fall back to the Gmail connector\'s create_draft, which rewrites the links into Google redirects.'
        : 'The draft is in the sender\'s Gmail (gmailDraft.openUrl). Give the user that link. Nothing was sent.'
      : 'To put it in Gmail, call build_client_email again with createDraft: true and to (or replyToMessageId to answer the client\'s thread): it saves the draft in the sender\'s own Gmail with the formatting and direct links. Do NOT pass htmlBody to the Gmail connector\'s create_draft: that connector rewrites every link into a https://www.google.com/url?q=... redirect that expires after a day. To change wording, call again with note or the field to change; fill anything in missing first.',
  };
}

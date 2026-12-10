/**
 * Gmail drafts for the AI tools, in the CALLER'S own mailbox (Will, 2026-12-10):
 * build_client_email's createDraft and create_gmail_draft.
 *
 * Why not the AI's own Gmail connector: it rewrites every link in a draft into
 * https://www.google.com/url?q=<link>&source=gmail&ust=<expiry>&sa=E and drops some
 * styling. Checked on Will's drafts: 9 wrapped links from Nov 27 to Dec 10 in drafts
 * written that way, none in the 13 drafts our own code wrote (raw MIME through the
 * Gmail API, which stores the HTML as given). So the tools write the draft here,
 * with the account the proposals site already holds (gmail_accounts, connected on
 * the Sales Intelligence page). Only ever the caller's own mailbox, and only a
 * draft: nothing is sent.
 */
import { createHtmlDraft, draftOpenUrl, encodeHeader, getAccessToken, getMessageHeaders, getSignature, lc, sendAsName } from './gmail.js';
import { textToHtml, unwrapLinksInHtml } from './email-html.js';

const ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const clean = (v, max = 500) => String(v ?? '').trim().slice(0, max);

/** Plain addresses from a list or a comma-separated string ("Name <a@b.co>" too). */
function addressList(v) {
  const raw = Array.isArray(v) ? v : String(v || '').split(/[,;]/);
  const ok = [];
  const bad = [];
  for (const item of raw) {
    const s = String(item || '').trim();
    if (!s) continue;
    const m = s.match(/<([^>]+)>/);
    const a = lc(m ? m[1] : s);
    (ADDRESS.test(a) ? ok : bad).push(a || s);
  }
  return { ok: Array.from(new Set(ok)), bad };
}

/**
 * Save `html` as a draft in `callerEmail`'s Gmail. replyToMessageId (a Gmail
 * message id, as the Gmail tools give it) makes it a reply in that thread: its
 * subject ("Re: ..."), its threading headers, and its sender as the recipient when
 * `to` is left out. includeSignature appends the account's Gmail signature.
 */
export async function draftInCallersGmail(supabase, callerEmail, { to, cc, subject, html, replyToMessageId, includeSignature }) {
  const email = lc(callerEmail);
  if (!email) {
    return { error: 'Pro cannot tell whose Gmail to use for this request, so it cannot draft there. Use your own key on the connector, or ask Will to link your Slack account.' };
  }
  let token;
  try {
    token = await getAccessToken(supabase, email);
  } catch {
    return { error: `${email} has no Gmail connected to the proposals site, so Pro cannot draft there. Connect it with "Connect Gmail" on the Sales Intelligence page, then ask again.` };
  }

  let threadId;
  let inReplyTo;
  let replySubject = '';
  let replyTo = [];
  if (clean(replyToMessageId)) {
    const h = await getMessageHeaders(token, clean(replyToMessageId, 64));
    if (!h) return { error: `No message ${clean(replyToMessageId, 64)} in ${email}'s mailbox to reply to.` };
    threadId = h.threadId;
    inReplyTo = h.messageIdHeader || undefined;
    replySubject = h.subject ? (/^re:/i.test(h.subject) ? h.subject : `Re: ${h.subject}`) : '';
    replyTo = h.from && h.from !== email ? [h.from] : (h.to || []).filter((a) => a !== email);
  }

  const toList = addressList(to);
  const ccList = addressList(cc);
  if (toList.bad.length || ccList.bad.length) return { error: `Not an email address: ${[...toList.bad, ...ccList.bad].join(', ')}.` };
  const recipients = toList.ok.length ? toList.ok : replyTo;
  if (!recipients.length) return { error: 'Who is it to? Pass to, or replyToMessageId to answer a message.' };
  const subj = clean(subject, 300) || replySubject;
  if (!subj) return { error: 'Give it a subject, or replyToMessageId to reply in a thread.' };

  let body = unwrapLinksInHtml(html);
  if (includeSignature) {
    const sig = await getSignature(token, email);
    if (sig) body += `<br><div class="gmail_signature" data-smartmail="gmail_signature">${sig}</div>`;
  }
  const name = await sendAsName(token, email);
  const from = name ? `${/^[\x20-\x7e]*$/.test(name) ? `"${name.replace(/"/g, '')}"` : encodeHeader(name)} <${email}>` : email;

  let draft;
  try {
    draft = await createHtmlDraft(token, {
      from,
      to: recipients.join(', '),
      cc: ccList.ok.length ? ccList.ok.join(', ') : undefined,
      subject: subj,
      html: body,
      threadId,
      inReplyTo,
      references: inReplyTo,
    });
  } catch (err) {
    const msg = String((err && err.message) || err);
    return {
      error: /insufficient|scope|permission/i.test(msg)
        ? `${email}'s Gmail connection cannot make drafts. Reconnect Gmail on the Sales Intelligence page, then ask again.`
        : `Gmail did not save the draft: ${msg}`,
    };
  }
  return {
    success: true,
    mailbox: email,
    draftId: draft.id,
    openUrl: draft.messageId ? draftOpenUrl(email, draft.messageId) : undefined,
    to: recipients,
    cc: ccList.ok.length ? ccList.ok : undefined,
    subject: subj,
    inThread: !!threadId,
    message: `Saved as a draft in ${email}'s Gmail${threadId ? ', as a reply in that thread' : ''}, with every link exactly as written. Nothing was sent: open it to review and send.`,
  };
}

/** create_gmail_draft: any email with links, written as html or plain text. */
export async function createGmailDraft(params, supabase, callerEmail) {
  const html = clean(params.html, 200000);
  const text = clean(params.text, 50000);
  if (!html && !text) return { error: 'Give the email as html (formatted) or text (plain; links are made into links).' };
  const body = html || `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">${textToHtml(text)}</div>`;
  return draftInCallersGmail(supabase, callerEmail, {
    to: params.to,
    cc: params.cc,
    subject: params.subject,
    html: body,
    replyToMessageId: params.replyToMessageId,
    includeSignature: params.includeSignature !== false,
  });
}

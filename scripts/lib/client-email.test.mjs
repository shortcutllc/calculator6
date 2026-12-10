/**
 * client-email.test.mjs: the client emails Pro builds keep their formatting and
 * direct links (lib/client-emails.js), Gmail's www.google.com/url redirects are
 * unwrapped (lib/email-html.js), and drafts saved in the caller's own Gmail go up
 * with direct links, threading and the right sign-off (lib/gmail-drafts.js, Google
 * stubbed). The redirect shape below is the one found in real drafts in Dec 2026,
 * where an AI's Gmail connector had rewritten the links; names here are generic.
 * Run: node scripts/lib/client-email.test.mjs
 */
import assert from 'node:assert';
import { unwrapGoogleRedirect, unwrapLinksInHtml, htmlToText, withSignOff } from '../../netlify/functions/lib/client-emails.js';
import { generateKeyInfoEmail, generatePostCallEmail } from '../../netlify/functions/lib/client-email-templates.js';
import { textToHtml } from '../../netlify/functions/lib/email-html.js';
import { draftInCallersGmail, createGmailDraft } from '../../netlify/functions/lib/gmail-drafts.js';

let pass = 0;
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); pass += 1; };
const ok = (c, m) => { assert.ok(c, m); pass += 1; };

// ---- unwrapping Gmail's redirects -------------------------------------------------
const series = 'https://www.google.com/url?q=https://admin.shortcutpros.com/%23/selectEvent/ACMEEVENTS&amp;source=gmail&amp;ust=1797014233119000&amp;sa=E';
eq(unwrapGoogleRedirect(series), 'https://admin.shortcutpros.com/#/selectEvent/ACMEEVENTS', 'series link unwrapped, %23 back to #');
const proposal = 'https://www.google.com/url?q=https://proposals.getshortcut.co/p/acme-nov-2026&source=gmail&ust=1796583330253000&sa=E';
eq(unwrapGoogleRedirect(proposal), 'https://proposals.getshortcut.co/p/acme-nov-2026', 'proposal link unwrapped');
eq(unwrapGoogleRedirect('https://proposals.getshortcut.co/p/x'), 'https://proposals.getshortcut.co/p/x', 'a direct link is left alone');
eq(unwrapGoogleRedirect('https://www.google.com/search?q=shortcut'), 'https://www.google.com/search?q=shortcut', 'a Google search link is not a redirect');
eq(unwrapGoogleRedirect('https://www.google.com/url?q=javascript:alert(1)'), 'https://www.google.com/url?q=javascript:alert(1)', 'only http(s) targets are unwrapped');

const draft = `<p>Use this link: <b><a href="${series}" style="color:#09364f">https://admin.shortcutpros.com/#/selectEvent/ACMEEVENTS</a></b> and <a href="https://www.getshortcut.co/">our site</a></p>`;
const fixed = unwrapLinksInHtml(draft);
ok(!fixed.includes('google.com/url'), 'no redirect left in the HTML');
ok(fixed.includes('href="https://admin.shortcutpros.com/#/selectEvent/ACMEEVENTS"'), 'the href is the direct link');
ok(fixed.includes('href="https://www.getshortcut.co/"'), 'other links untouched');

// ---- the Key Info email keeps its formatting and direct links ----------------------
const key = {
  contactName: 'Sam', companyName: 'Acme', eventDate: 'Thursday, December 17, 2026', eventType: 'Chair Massage',
  bookingLink: 'https://admin.shortcutpros.com/#/selectEvent/ACMEEVENTS', managerPageLink: 'https://admin.shortcutpros.com/#/manage/ACMEEVENTS',
  proInfo: [{ name: 'Pro One', type: '' }], invoiceLink: 'https://invoice.stripe.com/i/acct_x/live_y', paymentDueDate: 'Tuesday, December 15, 2026',
  qrCodeSignLink: 'https://proposals.getshortcut.co/qr-code-sign/token123',
};
const html = generateKeyInfoEmail(key, 'massage');
for (const heading of ['Booking Link &amp; How to Promote the Event', 'Display Event Signage', 'Prepare the Space', 'Track Signups &amp; More', 'The Shortcut Team', 'Event Invoice']) {
  ok(html.includes(heading) || html.includes(heading.replace('&amp;', '&')), `section "${heading}" is in the email`);
}
for (const url of [key.managerPageLink, key.invoiceLink, key.qrCodeSignLink]) ok(html.includes(`href="${url}"`), `${url} is a direct link`);
ok(html.includes(key.bookingLink), 'the booking link is in the blurb');
ok(/font-weight:700;color:#09364f/.test(html), 'section headings keep their styling');

const text = htmlToText(html);
ok(text.startsWith('Hi Sam,'), 'plain text starts with the greeting');
ok(text.includes('Open Manager Page (https://admin.shortcutpros.com/#/manage/ACMEEVENTS)'), 'plain text spells out linked text with its URL');
ok(text.includes('• Please ensure our Pros are near an electrical outlet'), 'plain text keeps the space prep bullets');
ok(!/<[a-z]/i.test(text), 'no tags in the plain text');
ok(!text.includes('&amp;'), 'entities decoded in the plain text');

const post = generatePostCallEmail({ contactName: 'Sam', companyName: 'Acme', eventType: 'Chair Massage', proposalLink: 'https://proposals.getshortcut.co/p/acme', testSignupLink: 'https://admin.shortcutpros.com/#/selectEvent/SHORTCUTDEMO?client=Acme' });
ok(post.includes('href="https://proposals.getshortcut.co/p/acme"'), 'post-call proposal link is direct');
ok(htmlToText(post).includes('https://admin.shortcutpros.com/#/selectEvent/SHORTCUTDEMO?client=Acme'), 'post-call plain text keeps the demo link');

// ---- who signs it -------------------------------------------------------------------
ok(html.includes('<b>Jaimie Pritchard</b>'), 'the template signs as Jaimie by default');
const gmailSig = withSignOff(html, 'gmail');
ok(!gmailSig.includes('Jaimie Pritchard') && gmailSig.trimEnd().endsWith('<p style="margin-top:24px;">Best,</p></div>'), 'signOff gmail ends at "Best," for the Gmail signature');
const repSig = withSignOff(html, 'Rep Name, Founder');
ok(repSig.includes('<b>Rep Name</b><br/><span style="color:#666;">Founder</span>') && !repSig.includes('Jaimie'), 'signOff "Name, Title" replaces the sign-off');
eq(withSignOff(html, ''), html, 'no signOff leaves the template alone');

// ---- plain text to HTML ---------------------------------------------------------------
const th = textToHtml('Hi Sam,\nBook here: https://admin.shortcutpros.com/#/selectEvent/ACME.\nThe [proposal](https://proposals.getshortcut.co/p/acme) is **ready**.\nOld: ' + proposal);
ok(th.includes('<a href="https://admin.shortcutpros.com/#/selectEvent/ACME">https://admin.shortcutpros.com/#/selectEvent/ACME</a>.'), 'a bare link becomes a link, without the full stop');
ok(th.includes('<a href="https://proposals.getshortcut.co/p/acme" style="color:#09364f;font-weight:600;">proposal</a>'), '[Label](url) becomes linked text');
ok(th.includes('<strong>ready</strong>') && th.includes('<br>'), 'bold and line breaks kept');
ok(!th.includes('google.com/url') && th.includes('href="https://proposals.getshortcut.co/p/acme-nov-2026"'), 'a pasted Gmail redirect is unwrapped');

// ---- drafts in the caller's own Gmail (Google stubbed: what we would upload) --------
const REP = 'rep@example.com';
const CLIENT = 'client@example.org';
const sent = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const json = (o, status = 200) => ({ ok: status < 300, status, json: async () => o });
  if (u.includes('/settings/sendAs')) return json({ sendAs: [{ sendAsEmail: REP, displayName: 'Rep Name', isPrimary: true, signature: '<div>Rep Name<br>Founder</div>' }] });
  if (u.includes('/messages/msg123')) return json({ id: 'msg123', threadId: 'thr9', payload: { headers: [
    { name: 'From', value: `Client Person <${CLIENT}>` }, { name: 'To', value: REP },
    { name: 'Subject', value: 'Your Shortcut chair massage proposal' }, { name: 'Message-ID', value: '<abc@mail.example.org>' } ] } });
  if (u.endsWith('/drafts')) { sent.push(JSON.parse(opts.body)); return json({ id: 'r-1', message: { id: 'hex1', threadId: 'thr9' } }); }
  return json({ error: { message: 'unexpected ' + u } }, 400);
};
const fakeDb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { access_token: 'tok', token_expiry: new Date(Date.now() + 3600e3).toISOString() } }) }) }) }) };
const decode = (b64) => Buffer.from(b64.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');

const reply = await draftInCallersGmail(fakeDb, REP, {
  cc: ['ops@example.com'], html: withSignOff(html, 'gmail') + `<a href="${series}">old link</a>`,
  subject: 'Acme x Shortcut — Massage Event Details', replyToMessageId: 'msg123', includeSignature: true,
});
ok(reply.success && reply.inThread, 'reply draft saved in the thread');
eq(reply.to, [CLIENT], 'a reply goes to the sender by default');
eq(reply.openUrl, 'https://mail.google.com/mail/u/0/?authuser=rep%40example.com#drafts/hex1', 'open link uses #drafts/<message id>');
const up = sent[0];
eq(up.message.threadId, 'thr9', 'uploaded into the thread');
const mime = decode(up.message.raw);
ok(mime.includes(`From: "Rep Name" <${REP}>`), 'From has the display name');
ok(mime.includes(`To: ${CLIENT}`) && mime.includes('Cc: ops@example.com'), 'To and Cc headers');
ok(mime.includes('Subject: =?UTF-8?B?') && !mime.includes('Subject: Acme'), 'a subject with an em dash is encoded');
ok(mime.includes('In-Reply-To: <abc@mail.example.org>') && mime.includes('References: <abc@mail.example.org>'), 'threading headers set');
ok(!mime.includes('google.com/url') && mime.includes('href="https://admin.shortcutpros.com/#/selectEvent/ACMEEVENTS"'), 'links uploaded direct, redirects unwrapped');
ok(mime.includes('href="https://admin.shortcutpros.com/#/manage/ACMEEVENTS"') && mime.includes('Booking Link'), 'the Key Info HTML goes up whole');
ok(mime.includes('class="gmail_signature"') && mime.includes('Rep Name<br>Founder') && !mime.includes('Jaimie Pritchard'), 'Gmail signature appended in place of the template sign-off');

const plain = await createGmailDraft({ to: ['sam@example.org'], subject: 'Your link', text: 'Here it is: https://proposals.getshortcut.co/p/acme' }, fakeDb, REP);
ok(plain.success && decode(sent[1].message.raw).includes('<a href="https://proposals.getshortcut.co/p/acme">'), 'create_gmail_draft from text links the URL');
ok(!sent[1].message.threadId, 'a new email is not put in a thread');
eq((await createGmailDraft({ to: ['nope'], subject: 'x', text: 'y' }, fakeDb, REP)).error, 'Not an email address: nope.', 'bad address refused');
ok((await createGmailDraft({ to: ['a@example.org'], subject: 'x', text: 'y' }, fakeDb, null)).error.includes('cannot tell whose Gmail'), 'no caller, no draft');
const noGmail = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) };
ok((await createGmailDraft({ to: ['a@example.org'], subject: 'x', text: 'y' }, noGmail, 'other@example.com')).error.includes('no Gmail connected'), 'a mailbox not connected says how to connect');
globalThis.fetch = realFetch;

console.log(`client-email: ${pass} checks passed`);

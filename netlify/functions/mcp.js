/**
 * MCP endpoint: lets a teammate's own AI (Claude, ChatGPT, Cursor, anything
 * that speaks the Model Context Protocol) create and edit proposals, landing
 * pages, sponsor pages and QR signs as that teammate, and make employee sign-up
 * links (coordinator events) and staff them with Pros.
 *
 *   URL:  https://proposals.getshortcut.co/.netlify/functions/mcp
 *   Auth: Authorization: Bearer sk_shortcut_...  (or ?key=sk_shortcut_... for
 *         clients that only take a URL). Keys: scripts/api-keys.mjs.
 *   Docs: docs/AI_INTEGRATION.md
 *
 * The tools ARE Pro's: the same definitions (lib/slack-ai.js TOOLS) and the
 * same handlers (lib/slack-tools.js), so a tool taught to Pro is one line in
 * EXPOSED away from every teammate's AI. Lead and email tools stay Slack-only:
 * they draft and send as a rep. Invoice tools bill a client, so they are only
 * for the accounts in INVOICE_USERS.
 *
 * Streamable HTTP, stateless: every POST carries one JSON-RPC message (or a
 * batch) and gets a JSON reply. No sessions and no server-sent stream, so
 * GET is refused, which the spec allows.
 */
import { createHash } from 'node:crypto';
import { TOOLS, SYSTEM_PROMPT_TEXT } from './lib/slack-ai.js';
import { executeTool } from './lib/slack-tools.js';
import { authenticate } from './lib/staff-auth.js';
import { buildPositioningBlock } from './lib/positioning.js';
import { notifyProposalCreated, notifyProposalEdited } from './lib/slack-notifier.js';

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
/* The tool list changes with nearly every deploy, and apps that save it (Claude
   Duet on desktop, 2026-12-10) kept the old one: the server said listChanged:
   false and version 1.0.0 since October. Now it says the list can change, and the
   version is a fingerprint of the exact list this key gets, so any change to a
   tool, its schema or the guide gives a new version. The server is stateless and
   sends no list_changed notification; an app refetches on reconnect. */
const SERVER_NAME = { name: 'shortcut-proposals', title: 'Shortcut proposals' };
export function toolsVersion(tools, instructions) {
  const h = createHash('sha256').update(JSON.stringify({ tools, instructions })).digest();
  return `1.1.${h.readUInt32BE(0)}`;
}

const EXPOSED = new Set([
  'create_proposal', 'edit_proposal', 'search_proposals', 'get_proposal', 'duplicate_proposal',
  'price_holiday_package', 'create_holiday_proposal',
  'calculate_pricing', 'lookup_client', 'search_logo',
  'create_proposal_option', 'link_proposals', 'unlink_proposal', 'rename_proposal_option', 'reorder_proposal_option',
  'create_landing_page', 'get_landing_page',
  'create_sponsor_page', 'edit_sponsor_page', 'get_sponsor_page', 'list_sponsor_pages',
  'create_qr_code_sign', 'get_qr_code_sign', 'list_qr_code_signs', 'edit_qr_code_sign',
  'create_signup_link', 'find_signup_links', 'get_event_staffing', 'find_pros', 'list_pro_groups', 'add_pro_to_event',
  // The rest of the /ops Staffing page (lib/staffing-tools.js, 2026-11-27).
  'get_staffing_board', 'list_pending_proposals', 'set_likely_to_close', 'set_staffing_note',
  'text_pros', 'get_pro_replies', 'set_pro_reply_outcome', 'save_pro_group', 'set_pro_group_members',
  // The Client Email Creator's emails, formatted for Gmail (lib/client-emails.js, 2026-12-10).
  'build_client_email', 'create_gmail_draft',
  // New event requests from the website (lib/event-requests.js), read-only. Full
  // contact details on the connector too (Will, 2026-12-08).
  'list_event_requests', 'get_event_request',
  // The site's copy, photos, bios, logos and design system (lib/site-content.js, 2026-12-10).
  'get_site_content',
]);

/* Invoicing emails a real Stripe invoice to a client, so it is for the
   accounts named here only, not every key (Will, 2026-11-24). Every key an
   account holds gets it. */
const INVOICE_TOOLS = new Set(['create_invoice', 'search_invoices', 'get_invoice']);
const INVOICE_USERS = new Set(['will@getshortcut.co']);
const canInvoice = (email) => INVOICE_USERS.has(String(email || '').toLowerCase());
const allowed = (name, email) => EXPOSED.has(name) || (INVOICE_TOOLS.has(name) && canInvoice(email));

/* On the connector a send must be confirmed: create_invoice without preview
   needs confirmedByUser: true, which the model only sets after the user saw
   the preview and said to send it. Stripped before Pro's handler runs. */
const CONFIRM_PROPERTY = {
  type: 'boolean',
  description: 'Set true only after you showed the user the preview (who it goes to, each line, the total, the due date) and they said to send it. Required to send; leave it out with preview: true.',
};

/* Some clients never show the server's instructions to the model, so the
   same text is also a tool the model can call. */
const GUIDE_TOOL = {
  name: 'get_guide',
  description: 'Call this FIRST, before creating or editing anything: the rules, service menu, pricing, edit operations and URL rules for proposals, landing pages, sponsor pages, QR signs, sign-up links, staffing and new event requests, and how to write the words a client reads.',
  inputSchema: { type: 'object', properties: {} },
};

function toolList(email) {
  return [
    GUIDE_TOOL,
    ...TOOLS.filter((t) => allowed(t.name, email)).map(({ name, description, input_schema }) => ({
      name,
      description,
      inputSchema: name === 'create_invoice'
        ? { ...input_schema, properties: { ...input_schema.properties, confirmedByUser: CONFIRM_PROPERTY } }
        : input_schema,
    })),
  ];
}

/* Pro's own rules, from CRITICAL RULES on. What comes before that is Slack
   formatting and lead handling, which don't apply here. */
const PRO_RULES = SYSTEM_PROMPT_TEXT.slice(SYSTEM_PROMPT_TEXT.indexOf('## CRITICAL RULES'));

function guide(email) {
  const invoices = canInvoice(email);
  return [
    `You are connected to Shortcut's proposals site (proposals.getshortcut.co) as ${email}. Everything you create is saved under their name and is live at the URL the tool returns.`,
    '',
    'You have the proposal, holiday package, landing page, sponsor page, QR sign, pricing, client lookup and logo tools, and the sign-up link and staffing tools (create_signup_link, find_signup_links, get_event_staffing, find_pros, list_pro_groups, add_pro_to_event, and the Staffing page\'s board, likely-to-close flag, notes, Pro texts, replies and Pro groups: get_staffing_board, list_pending_proposals, set_likely_to_close, set_staffing_note, text_pros, get_pro_replies, set_pro_reply_outcome, save_pro_group, set_pro_group_members), which act on the live coordinator: real events, real Pros, real texts. You can read new event requests from the website\'s quote form with list_event_requests and get_event_request (read-only; see "New Event Requests" below). Every proposal result carries demoSignupUrl, the demo booking page the client sees; share it when asked for the demo or test sign-up link. For bios, facilitator photos, service copy and photos, gallery photos, sponsor page copy and photos, our logo, fonts and colors (for a deck, doc or page), use get_site_content: it returns the site\'s own text word for word and every image as a full link. For the Key Info or post-call email, use build_client_email with createDraft: true: it saves the draft in your own Gmail with its formatting and direct links. For any other email with links, use create_gmail_draft. Never put an email with links in Gmail through the Gmail connector\'s create_draft: it rewrites every link into a https://www.google.com/url?q=... redirect that expires after a day.'
      + (invoices
        ? ' You also have the invoice tools (create_invoice, search_invoices, get_invoice). create_invoice emails a real Stripe invoice to the client: always call it with preview: true first, show the user who it goes to, each line, the total and the due date, and send it (confirmedByUser: true) only after they say to. When the user wants the link for their own email rather than Stripe emailing the client, pass emailToClient: false (on the preview too) and give them invoiceUrl. The lead and email drafting tools are only in Slack (Pro).'
        : ' The lead, email drafting and invoice tools are only in Slack (Pro).')
      + ' Where the rules below say to call lookup_lead, read_thread or draft_email, skip that step and ask the user instead.',
    'The rules below are the ones Pro follows in Slack. Ignore anything about Slack formatting.',
    '',
    '## Words the client reads',
    'customNote, heroTitle, signupLinkTitle and signupLinkDescription appear on the client\'s page. Write them the way you would explain it on a call: plain full sentences, no taglines or wordplay, no dashes as punctuation. Sponsor page fields are facts only, never copy. Follow this positioning:',
    buildPositioningBlock(),
    '',
    PRO_RULES,
  ].join('\n');
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status, body) => Response.json(body, {
  status,
  headers: { ...CORS, 'Cache-Control': 'no-store' },
});

const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const textContent = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });

/** Posts to #proposals like the HTTP API does. Never fails the tool call. */
async function notify(name, result, supabase) {
  if (!['create_proposal', 'create_holiday_proposal', 'duplicate_proposal', 'edit_proposal'].includes(name) || !result.proposalId) return;
  try {
    const { data: row } = await supabase.from('proposals').select('*').eq('id', result.proposalId).single();
    if (!row) return;
    if (name === 'edit_proposal') await notifyProposalEdited(row, row.data, result.changesSummary);
    else await notifyProposalCreated(row, row.data);
  } catch (err) {
    console.warn('mcp: Slack notification failed:', err.message);
  }
}

async function callTool(params, ctx) {
  const name = params?.name;
  if (name === GUIDE_TOOL.name) return textContent(guide(ctx.user.email));
  if (!allowed(name, ctx.user.email)) return textContent(`Unknown tool: ${name}`, true);

  const input = { ...(params.arguments || {}) };
  if (name === 'create_invoice' && !input.preview && input.confirmedByUser !== true) {
    return textContent('Not sent. Call create_invoice with preview: true first, show the user who it goes to, each line, the total and the due date, then call it again with confirmedByUser: true only after they say to send it.', true);
  }
  delete input.confirmedByUser;
  if ((name === 'create_proposal' || name === 'create_holiday_proposal') && !input.notes) input.notes = `Created via API by ${ctx.user.email}`;

  // startedAt: slow tools (create_signup_link) stop in time to answer within Netlify's limit.
  const result = await executeTool(name, input, ctx.supabase, ctx.user.id, { callerEmail: ctx.user.email, startedAt: ctx.startedAt });
  console.log(`mcp: ${ctx.user.email} ${name} ${result?.error ? `failed: ${result.error}` : 'ok'}`);
  if (result?.success) await notify(name, result, ctx.supabase);
  return textContent(JSON.stringify(result, null, 2), !!result?.error);
}

/** The reply to one JSON-RPC message, or null for a notification. */
async function handle(msg, ctx) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpcError(msg?.id, -32600, 'Invalid request');
  }
  const isNotification = msg.id === undefined || msg.id === null;
  if (isNotification) return null; // notifications/initialized, notifications/cancelled

  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return rpcResult(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: true } },
        serverInfo: { ...SERVER_NAME, version: toolsVersion(toolList(ctx.user.email), guide(ctx.user.email)) },
        instructions: guide(ctx.user.email),
      });
    }
    case 'ping':
      return rpcResult(msg.id, {});
    case 'tools/list':
      return rpcResult(msg.id, { tools: toolList(ctx.user.email) });
    case 'tools/call':
      return rpcResult(msg.id, await callTool(msg.params, ctx));
    default:
      return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export { toolList, guide, callTool };

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') {
    return new Response('This MCP endpoint takes JSON-RPC over POST. Setup: docs/AI_INTEGRATION.md', {
      status: 405,
      headers: { ...CORS, Allow: 'POST, OPTIONS' },
    });
  }

  const startedAt = Date.now();
  let ctx;
  try {
    ctx = { ...(await authenticate(req, { allowQueryKey: true })), startedAt };
  } catch (err) {
    return json(err.statusCode || 401, rpcError(null, -32001, err.message || 'Unauthorized'));
  }

  const raw = await req.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, rpcError(null, -32700, 'Parse error'));
  }

  const batch = Array.isArray(body);
  const replies = [];
  for (const msg of batch ? body : [body]) {
    const reply = await handle(msg, ctx);
    if (reply) replies.push(reply);
  }
  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return json(200, batch ? replies : replies[0]);
};

/**
 * Email HTML helpers for the AI tools (Will, 2026-12-10): unwrap Gmail's
 * www.google.com/url redirects back to the real link, plain text from HTML (the
 * text/plain part), and HTML from plain text (links made into links). Shared by
 * client-emails.js and gmail-drafts.js.
 */

/** A Gmail safe-redirect (https://www.google.com/url?q=<link>&...) back to <link>.
 *  Anything else comes back as given. */
export function unwrapGoogleRedirect(url) {
  const s = String(url || '').trim().replace(/&amp;/g, '&');
  try {
    const u = new URL(s);
    if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.pathname === '/url') {
      const target = u.searchParams.get('q') || u.searchParams.get('url');
      if (target && /^https?:\/\//i.test(target)) return target;
    }
  } catch {
    /* not a URL: leave it */
  }
  return s;
}

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Every Google redirect href in some HTML, unwrapped to its real link. */
export function unwrapLinksInHtml(html) {
  return String(html || '').replace(
    /href="(https?:\/\/(?:www\.)?google\.[a-z.]+\/url\?[^"]*)"/gi,
    (_m, u) => `href="${escapeAttr(unwrapGoogleRedirect(u))}"`
  );
}

/** The plain-text part of the email: paragraphs, bullets, and each link as its URL. */
export function htmlToText(html) {
  let t = String(html || '');
  t = t.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, inner) => {
    const url = href.replace(/&amp;/g, '&');
    const text = inner.replace(/<[^>]+>/g, '').trim();
    return !text || text === url ? url : `${text} (${url})`;
  });
  t = t
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|ul)>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
  return t
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** HTML from plain text: escaped, [Label](url) and bare http(s) links made into
 *  links (Gmail redirects unwrapped), **bold**, and line breaks kept. */
export function textToHtml(text) {
  let t = String(text || '').replace(/https?:\/\/(?:www\.)?google\.[a-z.]+\/url\?[^\s)"'<>]+/gi, (u) => unwrapGoogleRedirect(u));
  t = escapeHtml(t);
  const parts = [];
  t = t.replace(/\[([^\]\n]+?)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    parts.push(`<a href="${url}" style="color:#09364f;font-weight:600;">${label}</a>`);
    return `\u0000${parts.length - 1}\u0000`;
  });
  t = t.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, (url) => `<a href="${url}">${url}</a>`);
  t = t.replace(/\u0000(\d+)\u0000/g, (_m, i) => parts[Number(i)]);
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return t.replace(/\r?\n/g, '<br>');
}

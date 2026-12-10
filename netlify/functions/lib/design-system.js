/* ─────────────────────────────────────────────
   Shortcut's design system, as get_site_content hands it to Pro and the
   team's AIs (2026-12-10): fonts, logos, colors, type and the rules, for
   V2 proposals and the sponsor pages, so a deck or doc a teammate builds
   matches the site.

   The stylesheets are the source: src/styles/proposal-viewer.css (V2
   proposals, the --pv-* variables) and src/components/sterling/
   sterling-partner.css (sponsor pages, the --sw-* variables and the .sp
   type rules). Every entry with a `token` or `css` is checked against
   them by scripts/lib/site-content.test.mjs, so a change there fails the
   test until this file matches.
   ───────────────────────────────────────────── */

export const GOOGLE_FONTS_LINK =
  '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&family=Inter:wght@500;600;700&display=swap" rel="stylesheet">';

export const FONTS = [
  {
    name: 'Outfit',
    role: 'The brand face. Every heading on both page families, and all body text on the sponsor pages.',
    weights: { 400: 'body text', 600: 'labels and small headings', 700: 'headings', 800: 'small all-caps labels on V2 proposals' },
    cssFamily: "'Outfit', system-ui, sans-serif",
    get: 'https://fonts.google.com/specimen/Outfit',
    license: 'Free for any use (SIL Open Font License), from Google Fonts.',
  },
  {
    name: 'Inter',
    role: 'V2 proposals only: interface text such as buttons and small labels. The sponsor pages use Outfit alone.',
    weights: { 500: 'interface text', 600: 'interface text', 700: 'buttons' },
    cssFamily: "'Inter', system-ui, sans-serif",
    get: 'https://fonts.google.com/specimen/Inter',
    license: 'Free for any use (SIL Open Font License), from Google Fonts.',
  },
];

export const FONT_HOW_TO = [
  'Web page or HTML deck: put this in the <head>: ' + GOOGLE_FONTS_LINK,
  'Google Slides: both are in the font menu under More fonts.',
  'Keynote, PowerPoint, Figma or Canva on a computer: download and install them from the Google Fonts pages above.',
  'A Claude artifact cannot load Google Fonts. Embed the font file in the page instead.',
];

/* The website lockup: coral mark, navy wordmark (#003C5E). PNGs are for
   tools that cannot place an SVG, like Google Slides. */
export const LOGOS = [
  { name: 'Shortcut logo, full color', use: 'White or light backgrounds. The default.', svg: '/conference/shortcut-logo-rgb.svg', png: '/brand/shortcut-logo-color.png', pngSize: '2400 x 396' },
  { name: 'Shortcut logo, white wordmark', use: 'Navy backgrounds and dark photos. The mark stays coral.', svg: '/conference/shortcut-logo-white.svg', png: '/brand/shortcut-logo-white.png', pngSize: '2400 x 396' },
  { name: 'Shortcut mark only', use: 'Small spaces: a favicon, a corner badge, a slide footer.', png: '/brand/shortcut-mark-coral.png', pngSize: '1000 x 674' },
];

export const RULES = [
  'Coral #FF5050 is the action color: buttons, calls to action, small accent labels.',
  'Aqua, sun, pink, periwinkle, mint and peach are fills only: cards, pills, highlights. Never use them for text on a light background.',
  'Text is navy. Headings #003756 (sponsor pages #09364F), body #032232, secondary text #45596A.',
  'Contrast works both ways: no pastel text on light backgrounds and no dark text on navy.',
  'No dashes as punctuation in any copy. Use a period, a comma or a colon instead.',
  'Use Shortcut photos from this tool, never stock photos, and name the real service the photo shows.',
  'Write the way you would explain it on a call: plain full sentences, no taglines or wordplay.',
];

/* V2 proposals: src/styles/proposal-viewer.css */
export const V2_PROPOSAL = {
  where: 'Proposals clients open at proposals.getshortcut.co/p/...',
  source: 'src/styles/proposal-viewer.css (the --pv-* variables) and src/components/proposal/shared/primitives.tsx',
  colors: [
    { token: '--pv-navy', value: '#003756', use: 'Headings, text, navy panels' },
    { token: '--pv-coral', value: '#FF5050', use: 'Client actions (approve, book), accent labels' },
    { token: '--pv-aqua', value: '#9EFAFF', use: 'Button and highlight fills' },
    { token: '--pv-teal', value: '#018EA2', use: 'Rules, borders, small icons' },
    { token: '--pv-pink', value: '#F7BBFF', use: 'Service accent fill (nails, facials)' },
    { token: '--pv-yellow', value: '#FEDC64', use: 'Service accent fill (hair), status pills' },
    { token: '--pv-beige', value: '#F8F1EB', use: 'Page background on the client view' },
    { token: '--pv-light-gray', value: '#F1F6F5', use: 'Page background on the staff view, callouts' },
    { token: '--pv-white', value: '#FFFFFF', use: 'Cards' },
    { token: '--pv-fg-muted', value: '#45596A', use: 'Secondary text' },
    { token: '--pv-success', value: '#1E9E6A', use: 'Approved, saved' },
    { token: '--pv-warning', value: '#B87009', use: 'Warnings' },
    { token: '--pv-error', value: '#E24B4B', use: 'Errors' },
  ],
  type: [
    { name: 'Hero heading', font: 'Outfit 700', size: { token: '--pv-fs-hero', value: '56px' }, lineHeight: { token: '--pv-lh-hero', value: '1.06' }, letterSpacing: { token: '--pv-ls-hero', value: '-0.025em' } },
    { name: 'Section heading', font: 'Outfit 700', size: { token: '--pv-fs-section', value: '44px' }, lineHeight: { token: '--pv-lh-section', value: '1.10' }, letterSpacing: { token: '--pv-ls-section', value: '-0.035em' } },
    { name: 'Card heading', font: 'Outfit 700', size: { token: '--pv-fs-card', value: '22px' }, lineHeight: { token: '--pv-lh-card', value: '1.15' }, letterSpacing: { token: '--pv-ls-card', value: '-0.015em' } },
    { name: 'Item heading', font: 'Outfit 700', size: { token: '--pv-fs-item', value: '20px' }, lineHeight: { token: '--pv-lh-item', value: '1.20' }, letterSpacing: { token: '--pv-ls-item', value: '-0.010em' } },
    { name: 'Body', font: 'Outfit 400', size: { token: '--pv-fs-body', value: '16px' }, lineHeight: { token: '--pv-lh-body', value: '1.55' } },
    { name: 'Small', font: 'Outfit 400', size: { token: '--pv-fs-sm', value: '13px' }, lineHeight: { token: '--pv-lh-sm', value: '1.50' } },
    { name: 'Eyebrow label', font: 'Outfit 800, all caps', size: { token: '--pv-fs-eyebrow', value: '12px' }, letterSpacing: { token: '--pv-ls-eyebrow', value: '0.09em' } },
  ],
  radii: [
    { token: '--pv-radius-xs', value: '8px' },
    { token: '--pv-radius-sm', value: '12px' },
    { token: '--pv-radius-md', value: '16px', use: 'Cards' },
    { token: '--pv-radius-lg', value: '20px' },
    { token: '--pv-radius-xl', value: '28px' },
    { token: '--pv-radius-pill', value: '9999px', use: 'Pills and chips' },
  ],
  layout: [
    { token: '--pv-max-content', value: '1280px', use: 'Page width' },
    { token: '--pv-sidebar-width', value: '340px', use: 'Right rail' },
    { token: '--pv-shadow-card', value: '0 1px 2px rgba(3, 34, 50, 0.05), 0 10px 30px rgba(3, 34, 50, 0.06)', use: 'Card shadow' },
    { token: '--pv-border-subtle', value: 'rgba(0, 0, 0, 0.06)', use: 'Card border, 1px' },
  ],
};

/* Sponsor pages: src/components/sterling/sterling-partner.css, the website's
   design system as ported for /sponsor/:slug and /lounge/:token. */
export const SPONSOR_PAGES = {
  where: 'The partner page to an organizer (/sponsor/<slug>) and the sponsor deck (/lounge/<token>)',
  source: 'src/components/sterling/sterling-partner.css (the --sw-* variables and the .sp type rules)',
  colors: [
    { token: '--sw-navy', value: '#003756', use: 'Navy sections, text' },
    { token: '--sw-coral', value: '#FF5050', use: 'Buttons, accent words' },
    { token: '--sw-ink', value: '#032232', use: 'Body text' },
    { token: '--sw-ink-soft', value: '#2A5468', use: 'Softer text' },
    { token: '--sw-ink-meta', value: '#45596A', use: 'Captions, small print' },
    { token: '--sw-surface', value: '#F1F6F5', use: 'Light section background' },
    { token: '--sw-teal', value: '#018EA2', use: 'Rules and borders' },
    { token: '--sw-teal-ink', value: '#016170', use: 'Teal text that passes contrast' },
    { token: '--sw-aqua', value: '#9EFAFF', use: 'Fill: massage, headshots' },
    { token: '--sw-sun', value: '#FEDC64', use: 'Fill: hair and beauty' },
    { token: '--sw-pink', value: '#F7BBFF', use: 'Fill: manicures' },
    { token: '--sw-periwinkle', value: '#C7CBFB', use: 'Fill: mindfulness, sound bath' },
    { token: '--sw-mint', value: '#A9F0CC', use: 'Fill: movement' },
    { token: '--sw-peach', value: '#FFCBA6', use: 'Fill: accents' },
  ],
  type: [
    { name: 'Body', css: 'font-size: 16px;\n  font-weight: 400;\n  line-height: 1.4;\n  letter-spacing: -.01em;', note: 'Outfit throughout' },
    { name: 'Heading 1', css: 'font-size: clamp(40px, 5vw, 72px); font-weight: 700; line-height: 1.1; letter-spacing: -.01em; color: #09364F;' },
    { name: 'Heading 2', css: 'font-size: clamp(32px, 3.6vw, 48px); font-weight: 700; line-height: 1.1; letter-spacing: -.01em; color: #09364F;' },
    { name: 'Heading 3', css: 'font-size: clamp(24px, 2vw, 28px); font-weight: 600; line-height: 1.15; letter-spacing: -.01em; color: #09364F;' },
    { name: 'Paragraph', css: 'font-size: 17px; font-weight: 400; line-height: 1.5; color: #09364F;' },
  ],
  notes: [
    'Outfit weight 500 renders as 400 in the website design system, so use 400, 600, 700 or 800.',
    'Each station has its own fill: massage and headshots aqua, hair and beauty sun, manicures pink, mindfulness and sound bath periwinkle, movement mint.',
  ],
};

/* Every value a teammate needs, with image paths made absolute. */
export function designSystem(assetUrl) {
  return {
    fonts: FONTS,
    fontHowTo: FONT_HOW_TO,
    logos: LOGOS.map((l) => ({ ...l, svg: l.svg ? assetUrl(l.svg) : undefined, png: assetUrl(l.png) })),
    rules: RULES,
    v2Proposals: V2_PROPOSAL,
    sponsorPages: SPONSOR_PAGES,
    htmlStarter: [
      GOOGLE_FONTS_LINK,
      '<style>',
      ':root { --navy: #003756; --ink: #032232; --muted: #45596A; --coral: #FF5050; --aqua: #9EFAFF; --sun: #FEDC64; --pink: #F7BBFF; --periwinkle: #C7CBFB; --mint: #A9F0CC; --beige: #F8F1EB; --surface: #F1F6F5; }',
      "body { font-family: 'Outfit', system-ui, sans-serif; color: var(--ink); }",
      'h1, h2, h3 { color: var(--navy); font-weight: 700; letter-spacing: -0.01em; }',
      '</style>',
    ].join('\n'),
  };
}

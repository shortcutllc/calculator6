// ---------------------------------------------------------------------------
// Broker partner pages, /partners/:slug (noindex like every path on this
// site). One entry per benefits broker we've been introduced to. The page
// itself is BrokerPartnerPage.tsx; everything that changes from broker to
// broker lives here.
//
// /partners/sterling is NOT one of these: it's the older SterlingRisk page
// (SterlingPartnerPage.tsx), with Sterling's own 10% partner rate and
// holiday packages, and its static route wins over /partners/:slug.
// ---------------------------------------------------------------------------

export interface BrokerPartner {
  /** The URL segment: /partners/<slug>. */
  slug: string;
  /** The broker's name as it reads in a sentence ("Prepared for Sequoia"). */
  name: string;
  /** Their logo, in public/partners/. Shown on a white pill. */
  logo: string;
}

export const BROKER_PARTNERS: BrokerPartner[] = [
  {
    slug: 'sequoia',
    name: 'Sequoia',
    // Sequoia's one-color dark logo, in their deep green #00372E (the
    // color of sequoia.com's Sequoia-Logo-Large.png). Their lime logo, the
    // one Brandfetch returns, is made for dark backgrounds and is hard to
    // read on our white pills (Will, 2026-12-07).
    logo: '/partners/sequoia-logo-dark.png',
  },
];

export const brokerPartnerBySlug = (slug: string) => BROKER_PARTNERS.find((b) => b.slug === slug);

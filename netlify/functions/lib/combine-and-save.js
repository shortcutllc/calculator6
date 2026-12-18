/**
 * Combine and save: two or more services in one visit take 10% off that
 * visit. A standing offer since 2026-12-18 (Will), published on every service
 * page, /pricing and the city pages of www.getshortcut.co.
 *
 * SOURCE: the shortcut repo, frontend/data/visit-price.js, combine(sub, count).
 * `combine()` below is its twin, and scripts/lib/combine-and-save.test.mjs
 * holds the page's worked example. Change the page first, then this file.
 *
 * One module for every place a proposal is priced: both engines
 * (pricing-engine.js for Pro, the connector and the API; proposalGenerator.ts
 * for the staff calculator and the viewers), the client viewer's live totals,
 * the option cards, and invoices. The holiday packages use the same
 * percentage and the same way of counting services, so holiday-packages.js
 * takes COMBINE_PCT and comboCount from here.
 *
 * THE RULE. A visit is one location on one date. With two or more services
 * on it, the saving is Math.round(sum of the services' prices x 10%), in whole
 * dollars, taken off before the recurring program discount (10% at four or
 * more visits a year, 15% at nine or more), which then applies to the
 * combined price. One service alone gets no saving. Hair + makeup is one line
 * that counts as two; a hair and makeup touch-up added to headshots is its
 * own line, so it counts as the second service.
 *
 * WHICH PROPOSALS. Only a proposal that carries `data.combineAndSave` (the
 * record below). New proposals get it when they are made; staff can switch
 * it on or off on any proposal. A proposal made before the offer reached
 * proposals (December 2026) has no record, so nothing about it changes. Never read the offer from the
 * calendar or from the services alone: both viewers reprice a proposal every
 * time it is opened, and that would move the total of one a client already
 * has. The record is a snapshot, like `data.holidayPackage`, so a later
 * change to the percentage does not rewrite proposals already sent.
 *
 * HOW IT IS STORED. A recurring discount is already inside each service's
 * `serviceCost`. The combine saving is not: services keep their price and the
 * saving is one summary line, because the client viewer recomputes it as
 * services are switched on and off. So what comes off the proposal is `net`,
 * the whole-dollar saving at the program's rates. With no recurring discount
 * `net` is the whole-dollar saving itself. Either way the total is the
 * page's, to the cent.
 */

/** The one percentage. The holiday packages use it too. */
export const COMBINE_PCT = 10;

/** The day the offer became a standing one. Stored on each record. */
export const COMBINE_SINCE = '2026-12-18';

/** The program discounts the page publishes, as combine() needs them. */
export const QUARTERLY_OFF = 0.1;
export const MONTHLY_OFF = 0.15;

/**
 * Proposal service types that count as two services (the page's
 * COMBINED_SERVICES, keyed by proposal serviceType).
 */
export const COMBINED_SERVICE_TYPES = { 'hair-makeup': 2 };

/** How many services a set of proposal service types counts as. */
export function comboCount(serviceTypes) {
  return (serviceTypes || []).reduce((n, t) => n + (COMBINED_SERVICE_TYPES[t] || 1), 0);
}

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

/**
 * The page's combine(sub, count): one visit's price, alone and on a program.
 * { sub, save, one, quarterly, monthly }
 */
export function combine(sub, count, percent = COMBINE_PCT) {
  const save = sub && count > 1 ? Math.round(sub * (percent / 100)) : 0;
  const one = sub - save;
  return { sub, save, one, quarterly: one * (1 - QUARTERLY_OFF), monthly: one * (1 - MONTHLY_OFF) };
}

/** What a new proposal stores as `data.combineAndSave`. */
export function combineRecord() {
  return { percent: COMBINE_PCT, since: COMBINE_SINCE };
}

/**
 * The percentage that applies to a proposal, or 0.
 *  - no record: 0 (every proposal from before the offer)
 *  - a holiday package: 0 here, its own combine-and-save applies instead
 *  - a conference or multi-day event: 0, it is priced at the conference rate
 *    and gets no automatic discount (Will, 2026-11-02)
 */
export function combinePercentFor(data, { multiDay = false } = {}) {
  const record = data && data.combineAndSave;
  if (!record || typeof record !== 'object') return 0;
  if (data.holidayPackage) return 0;
  if (multiDay) return 0;
  const percent = Number(record.percent);
  return Number.isFinite(percent) && percent > 0 ? Math.min(100, percent) : 0;
}

/**
 * The recurring discount a service carries on its own (the calculator's
 * "recurring" switch): 10% at four or more a year, 15% at nine or more. The
 * same tiers as calculateRecurringDiscount in both engines; the test holds
 * the three together.
 */
export function serviceRecurringPercent(service) {
  if (!service || !service.isRecurring || !service.recurringFrequency) return 0;
  const n = Number(service.recurringFrequency.occurrences) || 0;
  return n >= 9 ? 15 : n >= 4 ? 10 : 0;
}

/**
 * A service's price before any recurring discount. `originalServiceCost` is
 * set by the engines when the proposal-wide discount applies; a per-service
 * recurring discount is reversed from its tier.
 */
export function preRecurringPrice(service) {
  const now = Number(service && service.serviceCost) || 0;
  const original = Number(service && service.originalServiceCost);
  if (Number.isFinite(original) && original > now) return original;
  const percent = serviceRecurringPercent(service);
  return percent > 0 ? now / (1 - percent / 100) : now;
}

/**
 * One visit. `lines`: [{ serviceType, full, now?, frequency? }]
 *   full       the service's price before any recurring discount
 *   now        its price as the proposal carries it (default: full)
 *   frequency  how many times a year it repeats (default: 1)
 * Returns { save, net }:
 *   save  the page's whole-dollar saving, Math.round(sum of full x percent)
 *   net   what comes off the sum of `now`: the saving at the program's rates
 * Services on one visit can repeat a different number of times. Occurrence k
 * of the visit has every service that repeats at least k times, and only an
 * occurrence with two or more services saves.
 */
export function visitCombine(lines, percent = COMBINE_PCT) {
  const list = (lines || []).map((l) => {
    const full = Number(l.full) || 0;
    return {
      serviceType: l.serviceType,
      full,
      now: l.now == null ? full : Number(l.now) || 0,
      frequency: Math.max(1, Math.round(Number(l.frequency) || 1)),
    };
  });
  let save = 0;
  let net = 0;
  let from = 0;
  const steps = [...new Set(list.map((l) => l.frequency))].sort((a, b) => a - b);
  for (const upTo of steps) {
    const on = list.filter((l) => l.frequency >= upTo);
    if (comboCount(on.map((l) => l.serviceType)) < 2) break;
    const times = upTo - from;
    from = upTo;
    const full = on.reduce((a, l) => a + l.full, 0);
    const now = on.reduce((a, l) => a + l.now, 0);
    const each = Math.round(full * (percent / 100));
    save += each * times;
    net += (full > 0 ? each * Math.min(1, now / full) : 0) * times;
  }
  return { save, net: round2(net) };
}

/** A proposal's visits as visitCombine lines, one list per location and date. */
function proposalVisits(proposalData) {
  const visits = [];
  Object.values((proposalData && proposalData.services) || {}).forEach((byDate) => {
    if (!byDate || Array.isArray(byDate)) return;
    Object.values(byDate).forEach((day) => {
      visits.push(((day && day.services) || []).map((s) => ({
        serviceType: s.serviceType,
        full: preRecurringPrice(s),
        now: Number(s.serviceCost) || 0,
      })));
    });
  });
  return visits;
}

/**
 * A whole proposal, every service counted: { percent, save, net }, all 0 when
 * the offer does not apply. The staff viewer shows this; the engines store it.
 */
export function proposalCombine(proposalData, { multiDay = false } = {}) {
  const percent = combinePercentFor(proposalData, { multiDay });
  if (!percent) return { percent: 0, save: 0, net: 0 };
  let save = 0;
  let net = 0;
  for (const lines of proposalVisits(proposalData)) {
    const visit = visitCombine(lines, percent);
    save += visit.save;
    net += visit.net;
  }
  net = round2(net);
  return net > 0 ? { percent, save, net } : { percent: 0, save: 0, net: 0 };
}

/**
 * Both engines call this last, after the recurring discount is in the
 * service prices. It takes the saving off `summary` (subtotal, gratuity,
 * total, margin) and records it:
 *   summary.combineDiscountPercent          10
 *   summary.combineDiscountAmount           what came off (net)
 *   summary.combineSavingsBeforeRecurring   the page's whole-dollar figure
 * Service prices are not touched. Every service counts, as staff see them;
 * the client viewer works the same rule out again for the services switched
 * on (useServiceSelections).
 */
export function applyCombineAndSave(proposalData, { multiDay = false } = {}) {
  const summary = proposalData && proposalData.summary;
  if (!summary) return;
  delete summary.combineDiscountPercent;
  delete summary.combineDiscountAmount;
  delete summary.combineSavingsBeforeRecurring;
  const { percent, save, net } = proposalCombine(proposalData, { multiDay });
  if (!(net > 0)) return;

  const before = Number(summary.subtotalBeforeGratuity) || 0;
  const discounted = round2(before - net);
  let gratuityAmount = 0;
  if (proposalData.gratuityType === 'percentage' && proposalData.gratuityValue) {
    gratuityAmount = round2(discounted * (proposalData.gratuityValue / 100));
  } else if (proposalData.gratuityType === 'dollar' && proposalData.gratuityValue) {
    gratuityAmount = proposalData.gratuityValue;
  }
  summary.combineDiscountPercent = percent;
  summary.combineDiscountAmount = net;
  summary.combineSavingsBeforeRecurring = save;
  // The recurring discount sets this to the price before it; keep that one.
  if (summary.originalSubtotalBeforeGratuity == null) summary.originalSubtotalBeforeGratuity = before;
  summary.subtotalBeforeGratuity = discounted;
  summary.gratuityAmount = gratuityAmount;
  summary.totalEventCost = round2(discounted + gratuityAmount);
  summary.netProfit = round2(discounted - (Number(summary.totalProRevenue) || 0));
  summary.profitMargin = discounted > 0 ? round2((summary.netProfit / discounted) * 100) : 0;
}

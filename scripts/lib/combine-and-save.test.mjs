/**
 * combine-and-save.test.mjs: two or more services in one visit take 10% off
 * that visit (netlify/functions/lib/combine-and-save.js), in every place a
 * proposal is priced, and a proposal from before the offer is not touched.
 *
 *   1. combine(), the twin of the www page's function, and the page's worked
 *      example: $5,975 + $1,575 saves $755, the visit is $6,795, $6,115.50 on
 *      a quarterly program and $5,775.75 on a monthly one.
 *   2. Both engines (Pro's pricing-engine.js and the staff and client
 *      proposalGenerator.ts): one, two and three services, each with no
 *      program discount, quarterly and monthly.
 *   3. A proposal without the offer's record prices exactly as it is stored.
 *   4. The client viewer's live totals (useServiceSelections), the invoice
 *      lines, and Pro's on/off edit.
 *
 * Run: node scripts/lib/combine-and-save.test.mjs
 *      node scripts/lib/combine-and-save.test.mjs --site   also prices a sweep
 *        with the page's own file, read from GitHub (gh), main branch
 */
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build as esbuild } from 'esbuild';

import {
  COMBINE_PCT, combine, comboCount, visitCombine, combineRecord, combinePercentFor,
  serviceRecurringPercent, preRecurringPrice, proposalCombine,
} from '../../netlify/functions/lib/combine-and-save.js';
import * as holiday from '../../netlify/functions/lib/holiday-packages.js';
import { recalculateProposalSummary, calculateRecurringDiscount } from '../../netlify/functions/lib/pricing-engine.js';
import { assembleProposal } from '../../netlify/functions/lib/proposal-assembler.js';
import { applyOperations } from '../../netlify/functions/lib/proposal-editor.js';
import { buildInvoiceLineItems } from '../../netlify/functions/lib/invoice-defaults.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'combine-and-save-'));

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass += 1; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); pass += 1; };

/* The client engine and the client viewer's hook are TypeScript: bundle them
   for node. The hook runs once through a server render, which is all its
   totals need (they are a useMemo). */
const clientOut = path.join(tmp, 'client.mjs');
await esbuild({
  stdin: {
    contents: `
      import React from 'react';
      import { renderToString } from 'react-dom/server';
      import { useServiceSelections } from './src/components/proposal/useServiceSelections.ts';
      export { recalculateServiceTotals, calculateRecurringDiscount } from './src/utils/proposalGenerator.ts';
      export function hookSummary(args) {
        let out;
        const C = () => { out = useServiceSelections(args).summary; return null; };
        renderToString(React.createElement(C));
        return out;
      }`,
    resolveDir: ROOT, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: clientOut, logLevel: 'error',
  // react-dom's server build requires node built-ins.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
const client = await import(pathToFileURL(clientOut).href);

const ENGINES = [
  ['Pro engine', (d) => recalculateProposalSummary(structuredClone(d))],
  ['client engine', (d) => client.recalculateServiceTotals(structuredClone(d))],
];

/* ---------- 1. The page's function and its worked example ---------- */

eq(COMBINE_PCT, 10, 'the offer is 10%');
eq(holiday.COMBINE_PCT, COMBINE_PCT, 'the holiday packages use the same constant');
eq(holiday.comboCount, comboCount, 'and count services with the same function');

eq(combine(5975, 1), { sub: 5975, save: 0, one: 5975, quarterly: 5377.5, monthly: 5078.75 }, 'one service: no saving');
eq(combine(5975 + 1575, 2), { sub: 7550, save: 755, one: 6795, quarterly: 6115.5, monthly: 5775.75 }, "the page's example");
eq(combine(5975 + 1575 + 1250, 3).save, 880, 'three services: 10% of the three');
eq(combine(1234, 2).save, 123, 'rounded to the dollar');
eq(combine(1235, 2).save, 124, 'rounded to the dollar, half up');
eq(combine(0, 2).save, 0, 'nothing priced, nothing saved');

eq(comboCount(['massage']), 1, 'one service');
eq(comboCount(['hair-makeup']), 2, 'hair + makeup counts as two');
eq(comboCount(['headshot', 'headshot-hair-makeup']), 2, 'a touch-up added to headshots is the second service');

/* ---------- 2. Both engines ---------- */

/* Appointment services at staff-set rates, so the three prices are the
   example's $5,975 and $1,575, and a $1,250 class. */
const A = { serviceType: 'facial', totalHours: 5, numPros: 1, appTime: 20, hourlyRate: 1195, proHourly: 50, earlyArrival: 25, discountPercent: 0 };
const B = { serviceType: 'massage', massageType: 'chair', totalHours: 3.5, numPros: 3, appTime: 20, hourlyRate: 150, proHourly: 50, earlyArrival: 25, discountPercent: 0 };
const C = { serviceType: 'yoga', totalHours: 1, numPros: 1, appTime: 60, classLength: 60, fixedPrice: 1250, proHourly: 0, hourlyRate: 0, earlyArrival: 0, discountPercent: 0 };
const PRICE = { facial: 5975, massage: 1575, yoga: 1250 };

const QUARTERLY = ['2027-01-12', '2027-04-13', '2027-07-13', '2027-10-12'];
const MONTHLY = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}-14`);
const PROGRAMS = [['one visit', ['2027-03-10'], 'one'], ['quarterly', QUARTERLY, 'quarterly'], ['monthly', MONTHLY, 'monthly']];

const proposal = (services, dates, extra = {}) => ({
  clientName: 'Test Co',
  eventDates: dates,
  locations: ['NYC'],
  services: { NYC: Object.fromEntries(dates.map((d) => [d, { services: services.map((s) => ({ ...s, date: d })), totalCost: 0, totalAppointments: 0 }])) },
  summary: {},
  ...extra,
});
const cents = (n) => Number(n.toFixed(2));

for (const [engineName, run] of ENGINES) {
  for (const set of [[A], [A, B], [A, B, C]]) {
    const sub = set.reduce((a, s) => a + PRICE[s.serviceType], 0);
    const page = combine(sub, set.length);
    for (const [programName, dates, tier] of PROGRAMS) {
      const label = `${engineName}, ${set.length} service${set.length > 1 ? 's' : ''}, ${programName}`;
      const data = run(proposal(set, dates, { combineAndSave: combineRecord() }));
      eq(data.summary.totalEventCost, cents(page[tier] * dates.length), `${label}: total is the page's price for every visit`);
      if (set.length === 1) {
        eq(data.summary.combineDiscountAmount, undefined, `${label}: one service alone saves nothing`);
        eq(data.summary.combineDiscountPercent, undefined, `${label}: and shows no line`);
      } else {
        eq(data.summary.combineDiscountPercent, 10, `${label}: the line says 10%`);
        eq(data.summary.combineSavingsBeforeRecurring, page.save * dates.length, `${label}: the page's whole-dollar saving on each visit`);
        // What comes off is that saving at the program's rate.
        eq(data.summary.combineDiscountAmount, cents((page.save * page[tier]) / page.one * dates.length), `${label}: what comes off`);
      }
      // The recurring discount is in the service prices; combine and save is not.
      const rate = page[tier] / page.one;
      for (const s of data.services.NYC[dates[0]].services) {
        eq(s.serviceCost, cents(PRICE[s.serviceType] * rate), `${label}: ${s.serviceType} keeps its own price`);
      }
      eq(data.autoRecurringDiscount, tier === 'one' ? undefined : tier === 'quarterly' ? 10 : 15, `${label}: program discount`);
      // Without the record, the same proposal has no saving at all.
      const plain = run(proposal(set, dates));
      eq(plain.summary.totalEventCost, cents(sub * rate * dates.length), `${label}: no record, no saving`);
      eq(plain.summary.combineDiscountAmount, undefined, `${label}: no record, no line`);
    }
  }

  // The example to the cent, as the task states it.
  const one = run(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord() }));
  eq(one.summary.combineDiscountAmount, 755, `${engineName}: $5,975 + $1,575 saves $755`);
  eq(one.summary.totalEventCost, 6795, `${engineName}: the visit is $6,795`);
  eq(one.summary.originalSubtotalBeforeGratuity, 7550, `${engineName}: from $7,550`);
  eq(run(proposal([A, B], QUARTERLY, { combineAndSave: combineRecord() })).summary.totalEventCost / 4, 6115.5, `${engineName}: $6,115.50 a visit on a quarterly program`);
  eq(run(proposal([A, B], MONTHLY, { combineAndSave: combineRecord() })).summary.totalEventCost / 12, 5775.75, `${engineName}: $5,775.75 a visit on a monthly program`);

  // The calculator's per-service recurring switch stacks the same way.
  for (const [type, occurrences, tier] of [['quarterly', 4, 'quarterly'], ['monthly', 12, 'monthly']]) {
    const recurring = (s) => ({ ...s, isRecurring: true, recurringFrequency: { type, occurrences } });
    const data = run(proposal([recurring(A), recurring(B)], ['2027-03-10'], { combineAndSave: combineRecord() }));
    eq(data.summary.totalEventCost, combine(7550, 2)[tier], `${engineName}: per-service ${type} recurring, combined`);
  }

  // A visit is one location on one date: two services on different dates, or
  // at different locations, are two visits of one service each.
  const apart = run(proposal([A], ['2027-03-10', '2027-03-11'], { combineAndSave: combineRecord() }));
  eq(apart.summary.totalEventCost, 5975 * 2, `${engineName}: two dates are two visits`);
  const twoOffices = run({
    ...proposal([A], ['2027-03-10'], { combineAndSave: combineRecord() }),
    locations: ['NYC', 'Boston'],
    services: {
      NYC: { '2027-03-10': { services: [{ ...A, date: '2027-03-10' }] } },
      Boston: { '2027-03-10': { services: [{ ...B, date: '2027-03-10' }] } },
    },
  });
  eq(twoOffices.summary.totalEventCost, 5975 + 1575, `${engineName}: two offices on one date are two visits`);
  // Only the visit with two services saves.
  const mixed = run({
    ...proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord() }),
    services: {
      NYC: {
        '2027-03-10': { services: [{ ...A, date: '2027-03-10' }, { ...B, date: '2027-03-10' }] },
        '2027-03-11': { services: [{ ...C, date: '2027-03-11' }] },
      },
    },
  });
  eq(mixed.summary.totalEventCost, 6795 + 1250, `${engineName}: only the visit with two services saves`);

  // Hair + makeup alone counts as two; a touch-up with headshots is the second.
  const hairMakeup = { serviceType: 'hair-makeup', totalHours: 4, numPros: 2, appTime: 30, hourlyRate: 150, proHourly: 50, earlyArrival: 25, discountPercent: 0 };
  eq(run(proposal([hairMakeup], ['2027-03-10'], { combineAndSave: combineRecord() })).summary.totalEventCost, 1200 - 120, `${engineName}: hair + makeup alone saves`);
  const headshot = { serviceType: 'headshot', totalHours: 4, numPros: 1, appTime: 10, proHourly: 400, hourlyRate: 0, earlyArrival: 0, retouchingCost: 25, retouchCount: 20, discountPercent: 0 };
  const touchUp = { serviceType: 'headshot-hair-makeup', totalHours: 4, numPros: 1, appTime: 10, hourlyRate: 150, proHourly: 50, earlyArrival: 25, discountPercent: 0 };
  eq(run(proposal([headshot, touchUp], ['2027-03-10'], { combineAndSave: combineRecord() })).summary.totalEventCost, 2700 - 270, `${engineName}: headshots with a touch-up save`);

  // Gratuity is worked out on the price after the saving.
  const tipped = run(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord(), gratuityType: 'percentage', gratuityValue: 20 }));
  eq(tipped.summary.subtotalBeforeGratuity, 6795, `${engineName}: gratuity base`);
  eq(tipped.summary.gratuityAmount, 1359, `${engineName}: 20% of $6,795`);
  eq(tipped.summary.totalEventCost, 8154, `${engineName}: total with gratuity`);

  // Not a conference, and not on top of a holiday package's own 10%.
  const conference = run(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord(), eventType: 'conference' }));
  eq(conference.summary.combineDiscountAmount, undefined, `${engineName}: a conference does not take the offer`);
  eq(conference.summary.totalEventCost, 7550, `${engineName}: a conference keeps its price`);
  const holidayRecord = holiday.holidayPackageRecord({ packageId: 'styled', headcount: 30 });
  const both = run(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord(), holidayPackage: holidayRecord }));
  eq(both.summary.holidayDiscountAmount, 755, `${engineName}: a holiday package keeps its own combine and save`);
  eq(both.summary.combineDiscountAmount, undefined, `${engineName}: and never takes a second 10%`);
  eq(both.summary.totalEventCost, 6795, `${engineName}: holiday package total`);

  // Pricing twice changes nothing (the viewers reprice on every open).
  const once = run(proposal([A, B, C], QUARTERLY, { combineAndSave: combineRecord() }));
  eq(run(once).summary, once.summary, `${engineName}: repricing a priced proposal gives the same totals`);
}

// The two engines agree on the whole proposal, not only the total.
for (const [, dates] of PROGRAMS) {
  const d = proposal([A, B, C], dates, { combineAndSave: combineRecord() });
  eq(ENGINES[0][1](d).summary.totalEventCost, ENGINES[1][1](d).summary.totalEventCost, 'the two engines agree');
  eq(ENGINES[0][1](d).summary.combineDiscountAmount, ENGINES[1][1](d).summary.combineDiscountAmount, 'the two engines agree on the saving');
}

/* ---------- 3. A proposal from before the offer ---------- */

/* Written out by hand as a proposal is stored, with the totals it was sent
   with: two services on one visit, no record. $7,550 stays $7,550. */
const STORED = {
  clientName: 'Sent In November',
  eventDates: ['2026-11-18'],
  locations: ['NYC'],
  services: {
    NYC: {
      '2026-11-18': {
        services: [
          { ...A, date: '2026-11-18', location: 'NYC', totalAppointments: 15, serviceCost: 5975, proRevenue: 275 },
          { ...B, date: '2026-11-18', location: 'NYC', totalAppointments: 31, serviceCost: 1575, proRevenue: 600 },
        ],
        totalCost: 7550,
        totalAppointments: 46,
      },
    },
  },
  summary: { totalAppointments: 46, totalEventCost: 7550, totalProRevenue: 875, netProfit: 6675, profitMargin: 88.41, gratuityAmount: 0, subtotalBeforeGratuity: 7550 },
  isAutoRecurring: false,
  gratuityType: null,
  gratuityValue: null,
  customLineItems: [],
};
for (const [engineName, run] of ENGINES) {
  const again = run(STORED);
  eq(again.summary.totalEventCost, STORED.summary.totalEventCost, `${engineName}: a stored proposal's total is unchanged`);
  eq(again.summary.subtotalBeforeGratuity, 7550, `${engineName}: and its subtotal`);
  eq(again.summary.netProfit, 6675, `${engineName}: and its margin figures`);
  eq(again.services.NYC['2026-11-18'].totalCost, 7550, `${engineName}: and its day total`);
  ok(!('combineDiscountAmount' in again.summary) && !('combineDiscountPercent' in again.summary), `${engineName}: no combine fields appear`);
  ok(!('combineAndSave' in again), `${engineName}: repricing never adds the record`);
}
// Its invoice has the two services and nothing else.
eq(buildInvoiceLineItems(STORED).map((i) => i.amount), [5975, 1575], 'a stored proposal invoices as before');
// And the client viewer shows the same total, with no line.
{
  const s = client.hookSummary({ servicesByLocation: client.recalculateServiceTotals(structuredClone(STORED)).services, combinePercent: combinePercentFor(STORED) || null });
  eq(s.total, 7550, 'client viewer: a stored proposal still reads $7,550');
  eq(s.combineAmount, 0, 'client viewer: and shows no combine line');
}
eq(combinePercentFor(STORED), 0, 'no record means the offer is off');
eq(combinePercentFor({ combineAndSave: combineRecord() }), 10, 'the record turns it on');
eq(combinePercentFor({ combineAndSave: combineRecord() }, { multiDay: true }), 0, 'never for a multi-day event');
eq(combinePercentFor({ combineAndSave: true }), 0, 'anything but a record is off');
eq(proposalCombine(STORED), { percent: 0, save: 0, net: 0 }, 'the staff viewer takes nothing off a stored proposal');

/* ---------- 4. Around the engines ---------- */

// The tiers this module reverses a per-service recurring discount with are the engines'.
for (let n = 0; n <= 14; n++) {
  const service = { isRecurring: true, recurringFrequency: { type: 'custom', occurrences: n } };
  eq(serviceRecurringPercent(service), calculateRecurringDiscount(service.recurringFrequency), `recurring tier at ${n} a year, Pro engine`);
  eq(serviceRecurringPercent(service), client.calculateRecurringDiscount(service.recurringFrequency), `recurring tier at ${n} a year, client engine`);
}
eq(preRecurringPrice({ serviceCost: 900, originalServiceCost: 1000 }), 1000, 'the proposal-wide discount is reversed from the stored original');
eq(cents(preRecurringPrice({ serviceCost: 850, isRecurring: true, recurringFrequency: { occurrences: 12 } })), 1000, "a service's own from its tier");

// Services on one visit that repeat a different number of times: only the
// occurrences with two or more of them save.
eq(visitCombine([{ serviceType: 'massage', full: 1000, frequency: 4 }, { serviceType: 'nails', full: 500, frequency: 1 }]), { save: 150, net: 150 }, 'one shared occurrence');
eq(visitCombine([{ serviceType: 'massage', full: 1000, frequency: 4 }, { serviceType: 'nails', full: 500, frequency: 4 }]), { save: 600, net: 600 }, 'four shared occurrences');
eq(visitCombine([{ serviceType: 'massage', full: 1000, frequency: 4 }, { serviceType: 'nails', full: 500, frequency: 2 }, { serviceType: 'yoga', full: 250, frequency: 1 }]), { save: 175 + 150, net: 325 }, 'three services, three frequencies');
eq(visitCombine([{ serviceType: 'massage', full: 1000 }]), { save: 0, net: 0 }, 'one service');

// Pro, the connector and the API: a new proposal carries the offer.
const created = assembleProposal({
  clientName: 'New Co',
  events: [
    { serviceType: 'massage', locationName: 'NYC', date: '2027-03-10', totalHours: 4, numPros: 2 },
    { serviceType: 'nails', locationName: 'NYC', date: '2027-03-10', totalHours: 4, numPros: 2 },
  ],
}).proposalData;
eq(created.combineAndSave, combineRecord(), 'a new proposal carries the record');
eq(created.summary.combineDiscountAmount, 240, 'two $1,200 services save $240');
eq(created.summary.totalEventCost, 2160, 'and the visit is $2,160');
const optedOut = assembleProposal({
  clientName: 'New Co', combineAndSave: false,
  events: [
    { serviceType: 'massage', locationName: 'NYC', date: '2027-03-10', totalHours: 4, numPros: 2 },
    { serviceType: 'nails', locationName: 'NYC', date: '2027-03-10', totalHours: 4, numPros: 2 },
  ],
}).proposalData;
eq(optedOut.summary.totalEventCost, 2400, 'combineAndSave: false leaves it off');
ok(!('combineAndSave' in optedOut), 'and stores no record');
// A holiday package proposal keeps its own record and takes no second one.
const holidayCreated = assembleProposal({
  clientName: 'Holiday Co',
  events: holiday.holidayServices({ packageId: 'styled', headcount: 30 }).map((s) => ({ ...s, locationName: 'NYC', date: '2026-12-10' })),
  holidayPackage: holiday.holidayPackageRecord({ packageId: 'styled', headcount: 30 }),
}).proposalData;
ok(!('combineAndSave' in holidayCreated), 'a holiday proposal takes no second record');
eq(holidayCreated.summary.totalEventCost, holiday.quoteHolidayPackage({ packageId: 'styled', headcount: 30 }).total, 'and still quotes what the holiday page quotes');

// Pro's edit: staff turn it on for an old proposal, or off for a new one.
const edit = (data, ops) => applyOperations(structuredClone(data), {}, { selected_options: {}, pricing_options: {} }, ops).proposalData;
const untouched = edit(STORED, [{ op: 'set_gratuity', type: 'dollar', value: 0 }]);
eq(untouched.summary.subtotalBeforeGratuity, 7550, 'an edit to an old proposal does not bring the offer with it');
const switchedOn = edit(STORED, [{ op: 'set_proposal_field', field: 'combineAndSave', value: true }]);
eq(switchedOn.summary.totalEventCost, 6795, 'staff turn it on: $6,795');
eq(switchedOn.combineAndSave, combineRecord(), 'and the record is stored');
const switchedOff = edit(switchedOn, [{ op: 'set_proposal_field', field: 'combineAndSave', value: false }]);
eq(switchedOff.summary.totalEventCost, 7550, 'staff turn it off: back to $7,550');
ok(!('combineAndSave' in switchedOff), 'and the record is gone');

// The invoice: services at their own prices, then the saving as a credit.
const invoice = buildInvoiceLineItems(switchedOn);
eq(invoice.map((i) => i.amount), [5975, 1575, -755], 'the invoice carries the saving as a credit');
eq(invoice.reduce((a, i) => a + i.amount, 0), switchedOn.summary.totalEventCost, 'and adds up to the total');
ok(!/[\u2013\u2014]/.test(invoice[2].description), 'no dashes in the invoice line');
const quarterlyInvoice = buildInvoiceLineItems(ENGINES[0][1](proposal([A, B], QUARTERLY, { combineAndSave: combineRecord() })));
eq(cents(quarterlyInvoice.reduce((a, i) => a + i.amount, 0)), 6115.5 * 4, 'a quarterly invoice adds up too');

// The client viewer: live, for the services switched on.
const view = (data, state, extra = {}) => {
  const priced = client.recalculateServiceTotals(structuredClone(data));
  return client.hookSummary({ servicesByLocation: priced.services, initialState: state, combinePercent: combinePercentFor(priced) || null, volumeDiscountOverride: 0, ...extra });
};
const withOffer = proposal([A, B, C], ['2027-03-10'], { combineAndSave: combineRecord() });
const k = (i) => `NYC|2027-03-10|${i}`;
const all = view(withOffer);
eq([all.originalSubtotal, all.combinePercent, all.combineAmount, all.total], [8800, 10, 880, 7920], 'client viewer: three services');
const two = view(withOffer, { [k(2)]: { included: false, frequency: 1 } });
eq([two.combineAmount, two.total], [755, 6795], 'client viewer: one switched off, two left');
const single = view(withOffer, { [k(1)]: { included: false, frequency: 1 }, [k(2)]: { included: false, frequency: 1 } });
eq([single.combinePercent, single.combineAmount, single.total], [0, 0, 5975], 'client viewer: down to one service, the saving goes');
const viewQuarterly = view(proposal([A, B], QUARTERLY, { combineAndSave: combineRecord() }));
eq(cents(viewQuarterly.total), 6115.5 * 4, 'client viewer: quarterly program');
eq(viewQuarterly.combineAmount, 679.5 * 4, 'client viewer: the line is the saving at the program rate');
eq(cents(viewQuarterly.originalSubtotal - (viewQuarterly.originalSubtotal - viewQuarterly.subtotal) - viewQuarterly.combineAmount), cents(viewQuarterly.total), 'client viewer: subtotal less the two discounts is the total');
// "Repeats" on the cards: the saving follows the occurrences the services share.
const repeats = view(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord() }), { [k(0)]: { included: true, frequency: 4 }, [k(1)]: { included: true, frequency: 1 } });
eq([repeats.combineAmount, repeats.perEventCombineAmount], [755, 755], 'client viewer: one shared occurrence saves once');
// On top of a volume discount set on the viewer's side, never instead of it.
const volume = view(proposal([A, B], ['2027-03-10'], { combineAndSave: combineRecord() }), undefined, { volumeDiscountOverride: 10 });
eq(cents(volume.total), 6115.5, 'client viewer: stacks with a volume discount');

/* ---------- The page's own file, on request ---------- */

if (process.argv.includes('--site')) {
  const read = (file) => execFileSync('gh', ['api', `repos/shortcutllc/getshortcut.co/contents/${file}`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8' });
  for (const f of ['frontend/data/visit-price.js', 'frontend/data/holiday-data.js', 'frontend/data/service-data.js']) {
    const src = read(f).replace(/from '\.\/(holiday-data|service-data)\.js'/g, "from './$1.mjs'");
    fs.writeFileSync(path.join(tmp, path.basename(f).replace(/\.js$/, '.mjs')), src);
  }
  const site = await import(pathToFileURL(path.join(tmp, 'visit-price.mjs')).href);
  eq(site.COMBINE_STACKS, true, 'the page stacks the program discount on the combined price');
  for (let sub = 0; sub <= 40000; sub += 37) {
    for (const count of [0, 1, 2, 3, 5]) {
      eq(combine(sub, count), site.combine(sub, count), `the page's combine(${sub}, ${count})`);
    }
  }
  console.log('checked against the page\'s frontend/data/visit-price.js on GitHub');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`combine-and-save: ${pass} checks passed`);

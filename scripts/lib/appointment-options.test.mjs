/**
 * appointment-options.test.mjs: when Pro's tools (Slack, the AI connector, the
 * HTTP API) select a service's appointment option, its hours, Pros, appointment
 * count and price move together, and the hours and Pros really give that count
 * and price. Before 2026-12-01 only the count and price moved.
 * Run: node scripts/lib/appointment-options.test.mjs
 */
import assert from 'node:assert';
import { assembleProposal } from '../../netlify/functions/lib/proposal-assembler.js';
// Pro's create path: assembleProposal(input).proposalData.
const create = (input) => assembleProposal(input).proposalData;
import { applyOperations } from '../../netlify/functions/lib/proposal-editor.js';
import { calculateServiceResults } from '../../netlify/functions/lib/pricing-engine.js';
import { buildVerifiedState } from '../../netlify/functions/lib/slack-tools.js';

let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass += 1; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); pass += 1; };

const LOC = 'NYC';
const DATE = '2027-03-10';
const svcOf = (data) => data.services[LOC][DATE].services[0];
const setup = (s) => ({ totalHours: s.totalHours, numPros: s.numPros, totalAppointments: s.totalAppointments, serviceCost: s.serviceCost });
const edit = (data, ops, record = { selected_options: {}, pricing_options: {} }) =>
  applyOperations(structuredClone(data), {}, record, ops).proposalData;
const at = { location: LOC, date: DATE, serviceIndex: 0 };

/** The service matches its selected option on all four, the option's hours and
 *  Pros price out to that count and price, and the proposal's totals follow. */
function agrees(data, label) {
  const s = svcOf(data);
  const opt = s.pricingOptions[s.selectedOption || 0];
  eq(s.totalHours, opt.totalHours, `${label}: hours follow the selected option`);
  eq(s.numPros, opt.numPros, `${label}: Pros follow the selected option`);
  eq(s.totalAppointments, opt.totalAppointments, `${label}: count follows the selected option`);
  eq(s.serviceCost, opt.serviceCost, `${label}: price follows the selected option`);
  const r = calculateServiceResults({ ...s, pricingOptions: undefined });
  eq(r.totalAppointments, s.totalAppointments, `${label}: the hours and Pros give that count`);
  eq(r.serviceCost, s.serviceCost, `${label}: the hours and Pros give that price`);
  eq(data.summary.totalAppointments, s.totalAppointments, `${label}: the proposal's count follows`);
  eq(data.summary.totalEventCost, s.serviceCost, `${label}: the proposal's total follows`);
}

// ---- create with choices: 10, 30 or 60 twenty-minute massages ----------------------
const created = create({
  clientName: 'Test Co',
  events: [{ serviceType: 'massage', location: LOC, date: DATE, appTime: 20, appointmentOptions: [10, 30, 60] }],
});
const options = svcOf(created).pricingOptions;
eq(options.length, 3, 'three choices made');
ok(new Set(options.map((o) => `${o.totalHours}x${o.numPros}`)).size === 3, 'each choice has its own staffing');
agrees(created, 'created on choice 1');

// A create that also names hours and Pros still lands on the selected choice's setup.
const explicit = create({
  clientName: 'Test Co',
  events: [{ serviceType: 'massage', location: LOC, date: DATE, appTime: 20, totalHours: 8, numPros: 4, appointmentOptions: [10, 30, 60], selectedOption: 1 }],
});
eq(svcOf(explicit).selectedOption, 1, 'created on choice 2');
agrees(explicit, 'created on choice 2 with hours given');

// ---- switch choices with select_pricing_option -------------------------------------
const first = setup(svcOf(created));
const third = edit(created, [{ op: 'select_pricing_option', ...at, optionIndex: 2 }]);
agrees(third, 'switched to choice 3');
const moved = setup(svcOf(third));
ok(moved.totalAppointments > first.totalAppointments, 'count went up');
ok(moved.serviceCost > first.serviceCost, 'price went up');
ok(moved.totalHours !== first.totalHours || moved.numPros !== first.numPros, 'hours or Pros changed with it');

const back = edit(third, [{ op: 'select_pricing_option', ...at, optionIndex: 0 }]);
agrees(back, 'switched back to choice 1');
eq(setup(svcOf(back)), first, 'switching back restores hours, Pros, count and price exactly');

// ---- add_pricing_options with choices on an existing service ------------------------
const plain = create({
  clientName: 'Test Co',
  events: [{ serviceType: 'massage', location: LOC, date: DATE, appTime: 20, totalHours: 4, numPros: 2 }],
});
const added = edit(plain, [{ op: 'add_pricing_options', ...at, appointments: [12, 24], selectedOption: 1 }]);
eq(svcOf(added).selectedOption, 1, 'added with choice 2 selected');
agrees(added, 'added choices, choice 2 selected');

// The record's selection column moves with it (the staff editor reads it).
const record = { selected_options: {}, pricing_options: {} };
applyOperations(structuredClone(added), {}, record, [{ op: 'select_pricing_option', ...at, optionIndex: 0 }]);
eq(record.selected_options[`${LOC}-${DATE}-0`], 0, 'selected_options column follows the switch');

// ---- the 3-tier options (add_pricing_options without choices) ----------------------
const tiers = edit(plain, [{ op: 'add_pricing_options', ...at }]);
const premium = edit(tiers, [{ op: 'select_pricing_option', ...at, optionIndex: 2 }]);
agrees(premium, 'tier options, premium selected');
eq(svcOf(premium).totalHours, 6, 'premium is 150% of 4 hours');

// ---- removing the choices keeps what was selected ----------------------------------
const kept = setup(svcOf(third));
const removed = edit(third, [{ op: 'remove_pricing_options', ...at }]);
eq(svcOf(removed).pricingOptions, undefined, 'choices removed');
eq(setup(svcOf(removed)), kept, 'removing the choices keeps the selected hours, Pros, count and price');

// ---- what Pro reports back (verifiedState) ------------------------------------------
const reported = (data) => buildVerifiedState(data, {}).services[0];
const r3 = reported(third);
eq([r3.totalHours, r3.numPros, r3.totalAppointments, r3.serviceCost], [moved.totalHours, moved.numPros, moved.totalAppointments, moved.serviceCost], 'Pro reports the switched hours, Pros, count and price');
eq(r3.selectedOption && r3.selectedOption.index, 2, 'Pro reports which choice is selected');
// A choice picked in the browser editor changes only selectedOption (the browser
// engine leaves the service's own fields alone); Pro still reports its setup.
const browser = structuredClone(created);
svcOf(browser).selectedOption = 2;
const rb = reported(browser);
eq([rb.totalHours, rb.numPros], [options[2].totalHours, options[2].numPros], 'Pro reports a browser pick\'s hours and Pros');

console.log(`appointment-options: ${pass} checks passed`);

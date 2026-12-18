import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { summaryShape } from './summaryGroups';
import { holidayComboSavings } from '../../../netlify/functions/lib/holiday-packages.js';
import { visitCombine, preRecurringPrice } from '../../../netlify/functions/lib/combine-and-save.js';

// Per-service selection state used by the redesigned viewers.
// Keyed by `${location}|${date}|${serviceIndex}` so the same proposal data
// shape we already persist (services per location → per date → array) works
// without reshaping.

export interface ServiceSelection {
  included: boolean;
  frequency: number;
}

export interface ServiceSelectionRow {
  key: string;
  serviceType: string;
  location: string;
  date: string;
  unitCost: number;
  lineCost: number;
  /** Per-unit price before any discount (per-service, recurring or
   *  conference), so summary rows add up to the Subtotal line. */
  originalUnitCost: number;
  /** Per-unit price before any recurring discount, proposal-wide or the
   *  service's own. Combine and save is worked out from it. */
  preRecurringUnitCost: number;
  frequency: number;
  included: boolean;
}

export interface ServiceSelectionSummary {
  rows: ServiceSelectionRow[];
  /** Sum of line costs across all *included* services AFTER per-service
   *  discount is applied. This is what the volume-discount math operates
   *  on and what gratuity is computed against. */
  subtotal: number;
  /** Sum of line costs across all *included* services BEFORE any discount.
   *  Used purely for display — lets us show "Subtotal $6,300 / Service
   *  discount −$700 / ..." with consistent arithmetic. Equals `subtotal +
   *  serviceDiscountAmount`. */
  originalSubtotal: number;
  /** Total dollars saved by per-service `discountPercent` across all
   *  included services. Zero when no service has a discount set. */
  serviceDiscountAmount: number;
  /** Sum of `frequency` across all *included* services — drives volume discount. */
  totalEvents: number;
  /** % volume discount applied based on totalEvents (0, 15, or 20). */
  discountPercent: number;
  /** Dollar amount of the volume discount. */
  discountAmount: number;
  /** Which discount `discountPercent` is: the volume (or conference) tier, or
   *  a holiday package's combine-and-save. Never both: the larger wins. */
  discountKind: 'volume' | 'holiday';
  /** The discount on ONE event (frequency held at 1), for the sidebar. */
  perEventDiscountAmount: number;
  /** Combine and save (lib/combine-and-save.js), its own line next to the
   *  recurring discount and on top of it, never instead of it. 0 unless the
   *  proposal carries the offer and a visit has two or more INCLUDED services. */
  combinePercent: number;
  /** Dollars combine and save takes off `subtotal`. */
  combineAmount: number;
  /** The same on ONE event (frequency held at 1), for the sidebar. */
  perEventCombineAmount: number;
  /** Subtotal minus discountAmount and combineAmount. (Gratuity is intentionally not added — */
  /** per project decision #3 it stays as a staff-editable add-on only.) */
  total: number;

  // --- Per-EVENT figures (frequency forced to 1) ---------------------------
  // Frequency is treated as display-only on the card + sidebar: picking
  // "twice a year" must NOT move those totals — it only annualizes the
  // bottom Pricing summary. These per-event figures back the sidebar.
  // The volume discount is deliberately excluded here: it's driven by the
  // annual event count, so it lives only in the annualized bottom summary.
  /** Per-event subtotal AFTER per-service/recurring discount (= sum of unit). */
  perEventSubtotal: number;
  /** Per-event subtotal BEFORE per-service discount (for the Subtotal line). */
  perEventOriginalSubtotal: number;
  /** Per-event dollars saved by per-service discount. */
  perEventServiceDiscount: number;
  /** Per-event total (= perEventSubtotal; no annual volume discount). */
  perEventTotal: number;
}

export const selectionKey = (location: string, date: string, serviceIndex: number): string =>
  `${location}|${date}|${serviceIndex}`;

const DEFAULT: ServiceSelection = { included: true, frequency: 1 };

interface UseServiceSelectionsArgs {
  /** ProposalData.services shape: { [location]: { [date]: { services: Service[] } } } */
  servicesByLocation: Record<string, Record<string, { services: any[] }>>;
  /** Initial state if previously persisted (proposal.data.optionsState). */
  initialState?: Record<string, ServiceSelection>;
  /** Called whenever the selection state changes. Use to persist to DB. */
  onChange?: (state: Record<string, ServiceSelection>) => void;
  /** Disable mutations (e.g. proposal is approved). */
  readOnly?: boolean;
  /** Proposal-wide override: when true, every service starts NOT included
   *  so the client has to opt in service-by-service. Persisted state still
   *  takes precedence — once the client has toggled anything, their picks
   *  win. Per-service `optionsSelectedDefault === false` also wins; this
   *  flag is the fallback when nothing else has an opinion. */
  startUnselected?: boolean;
  /** Staff-set volume discount, straight from the proposal row.
   *  `null` / `undefined` means the admin never expressed an opinion, so the
   *  automatic 4+/9+ tiers apply (every pre-existing proposal keeps its
   *  current price). A number — INCLUDING 0 — is an explicit override and
   *  wins outright. Before this existed the client viewer recomputed its own
   *  tier and silently ignored the admin's setting entirely, so 45 proposals
   *  were showing a discount nobody had chosen (2026-08-31). */
  volumeDiscountOverride?: number | null;
  /** A holiday package's combine-and-save percent (10), when it applies
   *  (holidayComboActive). Each visit with two or more INCLUDED services saves
   *  that share of the visit, rounded to the dollar like the www page, so
   *  switching a Create Your Own service off below two drops it live. */
  holidayComboPercent?: number | null;
  /** Combine and save percent (10) when the proposal carries the standing
   *  offer (combinePercentFor). Each visit with two or more INCLUDED services
   *  saves that share of the visit, so switching a service off below two
   *  drops it live. Unlike the holiday one it stacks with a recurring or
   *  volume discount. Null for every proposal made before the offer. */
  combinePercent?: number | null;
}

/**
 * useServiceSelections — manages include + frequency state for each service in
 * an options-style proposal. The hook owns local state; persistence to the
 * proposal row is the caller's responsibility (e.g. via onChange wired to a
 * supabase update).
 */
export function useServiceSelections({
  servicesByLocation,
  initialState,
  onChange,
  readOnly,
  startUnselected,
  volumeDiscountOverride,
  holidayComboPercent,
  combinePercent,
}: UseServiceSelectionsArgs) {
  // Build defaults from staff-set fields on each service if provided.
  // Precedence for the initial frequency:
  //   1. Previously persisted client state (proposal.data.optionsState[key])
  //   2. Staff's options-proposal default (service.optionsFrequency)
  //   3. Legacy recurring field (service.recurringFrequency.occurrences when
  //      service.isRecurring is true) — for back-compat with existing proposals
  //   4. 1 (single event)
  const computedInitial = useMemo(() => {
    const out: Record<string, ServiceSelection> = {};
    Object.entries(servicesByLocation || {}).forEach(([loc, byDate]) => {
      Object.entries(byDate || {}).forEach(([date, dateData]) => {
        (dateData?.services || []).forEach((service: any, idx: number) => {
          const key = selectionKey(loc, date, idx);
          const fromState = initialState?.[key];
          if (fromState) {
            out[key] = { ...DEFAULT, ...fromState };
            return;
          }
          // Resolve frequency from layered defaults
          let frequency = 1;
          if (typeof service?.optionsFrequency === 'number' && service.optionsFrequency > 0) {
            frequency = service.optionsFrequency;
          } else if (
            service?.isRecurring &&
            typeof service?.recurringFrequency?.occurrences === 'number' &&
            service.recurringFrequency.occurrences > 0
          ) {
            frequency = service.recurringFrequency.occurrences;
          }
          // Precedence for `included`:
          //   1. Per-service `optionsSelectedDefault === false` → off
          //   2. Proposal-wide `startUnselected` → off
          //   3. Default → on
          const includedDefault =
            service?.optionsSelectedDefault === false
              ? false
              : startUnselected
              ? false
              : true;
          out[key] = {
            included: includedDefault,
            frequency: Math.max(1, frequency),
          };
        });
      });
    });
    return out;
  }, [servicesByLocation, initialState, startUnselected]);

  const [state, setState] = useState<Record<string, ServiceSelection>>(computedInitial);

  // If the underlying proposal data changes (e.g. owner re-fetched), re-seed
  // the state. This is rare in client view but covers refresh-from-DB cases.
  useEffect(() => {
    setState(computedInitial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(computedInitial)]);

  // Fire onChange when the CLIENT changes something (debounced lightly via
  // setTimeout to coalesce rapid changes like dragging a slider). The caller
  // persists to the DB.
  //
  // Never on load: the effect used to run for the initial state too, so
  // merely opening a shared proposal wrote proposals.data, which bumps
  // updated_at and makes the proposals_track_changes trigger flag the
  // proposal changed and pending review (found 2026-10-21). `lastSent` holds
  // the state as loaded (or as last sent), and only a difference saves.
  const lastSent = useRef(JSON.stringify(computedInitial));
  useEffect(() => {
    lastSent.current = JSON.stringify(computedInitial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(computedInitial)]);
  useEffect(() => {
    if (!onChange) return;
    const serialized = JSON.stringify(state);
    if (serialized === lastSent.current) return;
    const handle = window.setTimeout(() => {
      lastSent.current = serialized;
      onChange(state);
    }, 200);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const get = useCallback(
    (key: string): ServiceSelection => state[key] || DEFAULT,
    [state]
  );

  const setIncluded = useCallback(
    (key: string, next: boolean) => {
      if (readOnly) return;
      setState((s) => ({ ...s, [key]: { ...(s[key] || DEFAULT), included: next } }));
    },
    [readOnly]
  );

  const setFrequency = useCallback(
    (key: string, next: number) => {
      if (readOnly) return;
      setState((s) => ({
        ...s,
        [key]: { ...(s[key] || DEFAULT), frequency: Math.max(1, next) },
      }));
    },
    [readOnly]
  );

  const summary = useMemo<ServiceSelectionSummary>(() => {
    const rows: ServiceSelectionRow[] = [];
    let subtotal = 0;            // sum of post-per-service-discount line costs
    let originalSubtotal = 0;    // sum of pre-discount line costs (for display)
    let serviceDiscountAmount = 0; // sum of per-service savings (originalSubtotal − subtotal)
    let totalEvents = 0;
    // Per-event mirrors (frequency forced to 1) — back the per-event sidebar.
    let perEventSubtotal = 0;
    let perEventOriginalSubtotal = 0;
    let perEventServiceDiscount = 0;

    Object.entries(servicesByLocation || {}).forEach(([loc, byDate]) => {
      Object.entries(byDate || {}).forEach(([date, dateData]) => {
        (dateData?.services || []).forEach((service: any, idx: number) => {
          const key = selectionKey(loc, date, idx);
          const st = state[key] || DEFAULT;
          // `service.serviceCost` is the post-EVERYTHING per-unit price
          // (both per-service discount AND auto-recurring discount applied).
          // To recover the truly-original pre-any-discount price for the
          // display "Subtotal" line:
          //   1. Start from `originalServiceCost` if proposalGenerator set
          //      it (that's the post-per-service-discount, pre-recurring
          //      value — only populated when auto-recurring fires).
          //   2. Otherwise fall back to `serviceCost`.
          //   3. Reverse the per-service `discountPercent` from that base.
          // This keeps the math consistent whether one, both, or neither
          // discount is active.
          const unit = service?.serviceCost || 0;
          const preRecurringUnit =
            typeof service?.originalServiceCost === 'number' && service.originalServiceCost > 0
              ? service.originalServiceCost
              : unit;
          const pct = Math.min(99, Math.max(0, Number(service?.discountPercent) || 0));
          const originalUnit = pct > 0 ? preRecurringUnit / (1 - pct / 100) : preRecurringUnit;
          const lineCost = unit * st.frequency;
          const originalLineCost = originalUnit * st.frequency;
          rows.push({
            key,
            serviceType: service?.serviceType || '',
            location: loc,
            date,
            unitCost: unit,
            lineCost,
            originalUnitCost: originalUnit,
            preRecurringUnitCost: preRecurringPrice(service),
            frequency: st.frequency,
            included: st.included,
          });
          if (st.included) {
            subtotal += lineCost;
            originalSubtotal += originalLineCost;
            // Per-service discount = original − pre-recurring (NOT
            // original − unit, which would also include the recurring
            // savings). Recurring savings are surfaced separately from
            // displayData.autoRecurringSavings.
            serviceDiscountAmount += (originalUnit - preRecurringUnit) * st.frequency;
            totalEvents += st.frequency;
            // Per-event mirrors — identical math, frequency held at 1.
            perEventSubtotal += unit;
            perEventOriginalSubtotal += originalUnit;
            perEventServiceDiscount += originalUnit - preRecurringUnit;
          }
        });
      });
    });

    // Volume discount: 10% at 4+ total events, 15% at 9+. Applies on top of
    // the post-per-service-discount subtotal (combined event count across
    // all selected services — project decision #2).
    let discountPercent = 0;
    if (typeof volumeDiscountOverride === 'number' && Number.isFinite(volumeDiscountOverride)) {
      // Explicit staff setting wins, 0 included ("No volume discount").
      discountPercent = Math.min(100, Math.max(0, volumeDiscountOverride));
    } else {
      discountPercent = totalEvents >= 9 ? 15 : totalEvents >= 4 ? 10 : 0;
    }

    let discountAmount = (subtotal * discountPercent) / 100;
    let perEventDiscountAmount = (perEventSubtotal * discountPercent) / 100;
    let discountKind: 'volume' | 'holiday' = 'volume';

    // Holiday combine-and-save, per visit (location + date). The larger of it
    // and the volume discount applies, never both.
    if (typeof holidayComboPercent === 'number' && holidayComboPercent > 0) {
      const visits = new Map<string, { serviceTypes: string[]; subtotal: number; perEvent: number }>();
      rows.forEach((r) => {
        if (!r.included) return;
        const k = `${r.location}|${r.date}`;
        const v = visits.get(k) || { serviceTypes: [], subtotal: 0, perEvent: 0 };
        v.serviceTypes.push(r.serviceType);
        v.subtotal += r.lineCost;
        v.perEvent += r.unitCost;
        visits.set(k, v);
      });
      const list = Array.from(visits.values());
      const holidayAmount = holidayComboSavings(list, holidayComboPercent);
      if (holidayAmount > 0 && holidayAmount >= discountAmount) {
        discountKind = 'holiday';
        discountPercent = holidayComboPercent;
        discountAmount = holidayAmount;
        perEventDiscountAmount = holidayComboSavings(
          list.map((v) => ({ serviceTypes: v.serviceTypes, subtotal: v.perEvent })),
          holidayComboPercent
        );
      }
    }

    // Combine and save, per visit (location + date), for the services the
    // client has switched on. The saving is the www page's whole-dollar figure
    // on the prices before any recurring discount; what comes off here is that
    // figure at the prices this proposal carries, which already include the
    // recurring discount, and less the volume discount above when there is
    // one. So the discounts stack: 10% for combining, then the program's.
    let combineAmount = 0;
    let perEventCombineAmount = 0;
    const combinePct = typeof combinePercent === 'number' && combinePercent > 0 ? combinePercent : 0;
    if (combinePct > 0) {
      const visits = new Map<string, { serviceType: string; full: number; now: number; frequency: number }[]>();
      rows.forEach((r) => {
        if (!r.included) return;
        const k = `${r.location}|${r.date}`;
        const lines = visits.get(k) || [];
        lines.push({ serviceType: r.serviceType, full: r.preRecurringUnitCost, now: r.unitCost, frequency: r.frequency });
        visits.set(k, lines);
      });
      const afterVolume = discountKind === 'volume' ? 1 - discountPercent / 100 : 1;
      visits.forEach((lines) => {
        combineAmount += visitCombine(lines, combinePct).net * afterVolume;
        perEventCombineAmount += visitCombine(lines.map((l) => ({ ...l, frequency: 1 })), combinePct).net * afterVolume;
      });
      combineAmount = Number(combineAmount.toFixed(2));
      perEventCombineAmount = Number(perEventCombineAmount.toFixed(2));
    }

    const total = subtotal - discountAmount - combineAmount;

    return {
      rows,
      subtotal,
      originalSubtotal,
      serviceDiscountAmount,
      totalEvents,
      discountPercent,
      discountAmount,
      discountKind,
      perEventDiscountAmount,
      combinePercent: combineAmount > 0 ? combinePct : 0,
      combineAmount,
      perEventCombineAmount,
      total,
      perEventSubtotal,
      perEventOriginalSubtotal,
      perEventServiceDiscount,
      perEventTotal: perEventSubtotal,
    };
  }, [state, servicesByLocation, volumeDiscountOverride, holidayComboPercent, combinePercent]);

  return { get, setIncluded, setFrequency, summary, state };
}

/** Staff's explicit volume-discount choice for a proposal, or null when they
 *  never set one (in which case the automatic 4+/9+ tiers apply). Mirrors the
 *  admin dropdown in ProposalViewer: `isAutoRecurring === false` means staff
 *  deliberately turned it off, which is an override of 0, not "unset".
 *  Shared by the live-total hook and the multi-option comparison cards so a
 *  sibling option never renders a different discount than its own page. */
export function resolveVolumeDiscount(data: any): number | null {
  if (!data) return null;
  // Staff explicitly turned it off: no discount, full stop.
  if (data.isAutoRecurring === false) return 0;
  const v = data.autoRecurringDiscount;
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    // No staff opinion. A conference or multi-day event gets no discount: it
    // is priced at the conference rate instead (utils/conferenceRate, Will
    // 2026-11-02), and the 4+/9+ tiers, which count each service-day as an
    // event, don't apply to one event. Everything else uses the auto tiers.
    return summaryShape(data.services, data.eventType).multiDay ? 0 : null;
  }
  // CRITICAL: recalculateServiceTotals BAKES the staff discount into each
  // service cost and records the delta as autoRecurringSavings. The hook sums
  // those already-discounted costs, so re-applying the percentage here charges
  // it twice (Bisnow briefly rendered 7,500 - 750 - 675 = 6,075 instead of
  // 6,750). When it is already baked in, this layer must contribute nothing.
  const bakedIn = typeof data.autoRecurringSavings === 'number' && data.autoRecurringSavings > 0;
  if (bakedIn) return 0;
  return Math.min(100, Math.max(0, v));
}

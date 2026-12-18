// Types for combine-and-save.js, so the staff calculator and the viewers
// (TypeScript) share the one implementation Pro and the API use.

export const COMBINE_PCT: number;
export const COMBINE_SINCE: string;
export const QUARTERLY_OFF: number;
export const MONTHLY_OFF: number;
export const COMBINED_SERVICE_TYPES: Record<string, number>;

/** What a proposal stores as `data.combineAndSave`. */
export interface CombineRecord {
  percent: number;
  since: string;
}

export interface CombineLine {
  serviceType: string;
  /** The service's price before any recurring discount. */
  full: number;
  /** Its price as the proposal carries it. Default: full. */
  now?: number;
  /** How many times a year it repeats. Default: 1. */
  frequency?: number;
}

export function comboCount(serviceTypes: string[]): number;
export function combine(
  sub: number,
  count: number,
  percent?: number
): { sub: number; save: number; one: number; quarterly: number; monthly: number };
export function combineRecord(): CombineRecord;
export function combinePercentFor(data: any, options?: { multiDay?: boolean }): number;
export function serviceRecurringPercent(service: any): number;
export function preRecurringPrice(service: any): number;
export function visitCombine(lines: CombineLine[], percent?: number): { save: number; net: number };
export function proposalCombine(
  proposalData: any,
  options?: { multiDay?: boolean }
): { percent: number; save: number; net: number };
export function applyCombineAndSave(proposalData: any, options?: { multiDay?: boolean }): void;

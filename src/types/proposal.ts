import type { HolidayPackageRecord } from '../../netlify/functions/lib/holiday-packages.js';
import type { CombineRecord } from '../../netlify/functions/lib/combine-and-save.js';

import { Database } from './database';

// Recurring event frequency types
export type RecurringFrequencyType = 'quarterly' | 'monthly' | 'custom';

// Partnership proposal types — alternative pricing where employees pay
// per-service (or not at all). See PartnershipModelsSection for the models.
//   'employee_pay' → Option A only
//   'subsidized'   → Option B only
//   'dual'         → Option A + B
//   'tri'          → Option A + B + C (C = fully employer-paid, free for staff)
export type PartnershipType = 'employee_pay' | 'subsidized' | 'dual' | 'tri';

export interface PartnershipRates {
  modelA?: {
    employeePay?: number;             // default $60
    employerPerUnfilledAppt?: number; // default $60
  };
  modelB?: {
    employeePay?: number;             // default $30
    employerHourlyPerPro?: number;    // default $70
  };
  modelC?: {
    employerHourlyPerPro?: number;     // default $139 — full standard rate
    monthlyPartnerDiscountPct?: number; // default 15 — applied to base total
  };
}

export const PARTNERSHIP_DEFAULTS: Required<{
  modelA: Required<NonNullable<PartnershipRates['modelA']>>;
  modelB: Required<NonNullable<PartnershipRates['modelB']>>;
  modelC: Required<NonNullable<PartnershipRates['modelC']>>;
}> = {
  modelA: { employeePay: 60, employerPerUnfilledAppt: 60 },
  modelB: { employeePay: 30, employerHourlyPerPro: 70 },
  modelC: { employerHourlyPerPro: 139, monthlyPartnerDiscountPct: 15 },
};

export interface RecurringFrequency {
  type: RecurringFrequencyType;
  occurrences: number; // 4 for quarterly, 12 for monthly, or custom number
}

export interface Service {
  serviceType: string;
  totalHours: number;
  numPros: number;
  totalAppointments: number;
  serviceCost: number;
  retouchingCost?: number;
  discountPercent?: number;
  appTime?: number;
  proHourly?: number;
  hourlyRate?: number;
  earlyArrival?: number;
  date?: string;
  location?: string;
  proRevenue?: number;
  // Mindfulness-specific fields
  classLength?: number;
  participants?: string | number;
  fixedPrice?: number;
  mindfulnessType?: 'intro' | 'drop-in' | 'mindful-movement';
  // Stable identifier for the named mindfulness service (preserves identity
  // past the picker). Falls back to mindfulnessType + classLength when absent
  // on legacy services.
  mindfulnessServiceId?:
    | 'mindful-eating'
    | 'movement-scan'
    | 'intro-mindfulness-60'
    | 'speak-listen'
    | 'intro' // legacy 40min
    | 'drop-in' // legacy 30min
    | 'mindful-movement'; // legacy 60min
  // Delivery format for mindfulness sessions. Defaults to 'in-person' if absent.
  mindfulnessFormat?: 'in-person' | 'virtual' | 'blend';
  // Marketing-facing name of the picked mindfulness service (preserved from
  // ClientProposalBuilder's preset). Optional — older services may lack it.
  mindfulnessServiceName?: string;
  // Marketing-facing description copy. Optional — viewers fall back to the
  // built-in description map keyed off mindfulnessServiceId / mindfulnessType.
  mindfulnessDescription?: string;
  // Massage-specific fields
  massageType?: 'chair' | 'table' | 'massage';
  // Nails-specific fields
  nailsType?: 'nails' | 'nails-hand-massage' | 'express-manicure';
  // Assisted-stretch sub-type (hourly service, modeled on massage).
  stretchType?: 'chair' | 'table';
  // Catalog ids for the flat class-style services (priced like mindfulness).
  // `mindfulnessFormat` is reused as the shared in-person/virtual/hybrid field.
  soundBathServiceId?: string;
  yogaServiceId?: string;
  // Catalog id for the 2026 movement & sound flat-class services (Crystal Sound
  // Bath, Somatic Movement + Sound Bath, Stretch/Mobility, Dance Cardio,
  // Strength & Sculpt). Resolved against movementCatalog.ts by serviceType + id.
  movementServiceId?: string;
  // When true, the "Repeats" (frequency) picker is hidden on the client view
  // for this service. Admin-controlled per service. Absent/false → shown.
  hideRepeats?: boolean;
  // Headshots: portraits billed for retouching. Holiday packages bill per
  // person; absent → every bookable slot (totalAppointments).
  retouchCount?: number;
  // Recurring event fields
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  recurringDiscount?: number; // 10% for 4+, 15% for 9+
}

export interface DateData {
  services: Service[];
  totalCost: number;
  totalAppointments: number;
}

// New interfaces for pricing options
export interface PricingOption {
  id: string;
  name: string; // e.g., "24 Services", "36 Services"
  description?: string;
  services: Service[];
  totalCost: number;
  totalAppointments: number;
  isSelected?: boolean; // for client selection
}

export interface DateDataWithOptions {
  options: PricingOption[];
  selectedOptionId?: string; // tracks which option client selected
  totalCost: number;
  totalAppointments: number;
  // Legacy support - for backward compatibility
  services?: Service[];
}

export interface LocationData {
  [date: string]: DateData;
}

export interface LocationDataWithOptions {
  [date: string]: DateDataWithOptions;
}

export interface CustomLineItem {
  id: string;
  name: string;
  description?: string;
  amount: number;
}

export interface ProposalSummary {
  totalAppointments: number;
  totalEventCost: number;
  totalProRevenue: number;
  netProfit: number;
  profitMargin: number;
  gratuityAmount?: number;
  subtotalBeforeGratuity?: number;
  /** Holiday combine-and-save, a summary line (services keep full price). */
  holidayDiscountPercent?: number;
  holidayDiscountAmount?: number;
  /** Combine and save (lib/combine-and-save.js), a summary line: what came
   *  off, and the www page's whole-dollar figure before any recurring discount. */
  combineDiscountPercent?: number;
  combineDiscountAmount?: number;
  combineSavingsBeforeRecurring?: number;
  originalSubtotalBeforeGratuity?: number;
}

export interface ProposalData {
  clientName: string;
  clientEmail?: string;
  clientLogoUrl?: string;
  officeLocation?: string; // Legacy support
  officeLocations?: { [location: string]: string }; // New: multiple office locations
  /** 'conference' = days of one event (summary by day, flat 10%); unset = office. */
  eventType?: 'conference';
  /** A holiday package proposal: a snapshot of the package and its offer
   *  (netlify/functions/lib/holiday-packages.js). */
  holidayPackage?: HolidayPackageRecord;
  /** Combine and save: 10% off a visit with two or more services. Present on
   *  proposals made since the offer reached them (December 2026) or switched on by staff; a proposal
   *  without it prices as it always did (netlify/functions/lib/combine-and-save.js). */
  combineAndSave?: CombineRecord;
  eventDates: string[];
  locations: string[];
  services: {
    [location: string]: LocationData;
  };
  summary: ProposalSummary;
  // New field for pricing options support
  hasPricingOptions?: boolean;
  /** Staff toggle: show Pros and hours on the client-facing service cards and option tiles. */
  showHours?: boolean;
  // Auto-recurring: automatically applied when 4+ unique dates exist
  isAutoRecurring?: boolean;
  autoRecurringDiscount?: number; // 10% for 4-8 dates, 15% for 9+ dates
  autoRecurringSavings?: number; // Total savings from auto-recurring discount
  // Gratuity fields
  gratuityType?: 'percentage' | 'dollar' | null;
  gratuityValue?: number | null;
  // Custom line items (e.g. catering, equipment rental)
  customLineItems?: CustomLineItem[];
  // CLE state for mindfulness-cle proposals (e.g. 'NY', 'PA', 'CA', 'TX', 'FL')
  cleState?: string;
  // Mindfulness program specific data
  mindfulnessProgram?: {
    programId: string;
    programName: string;
    facilitatorName: string;
    startDate: string;
    endDate: string;
    totalSessions: number;
    inPersonSessions: number;
    virtualSessions: number;
    sessions: Array<{
      sessionNumber: number;
      date: string;
      time?: string;
      duration: number;
      type: 'in-person' | 'virtual';
      title?: string;
      content?: string;
      location?: string;
      meetingLink?: string;
    }>;
    pricing: {
      inPersonPricePerSession: number;
      virtualPricePerSession: number;
      resourcesPrice: number;
      discountPercent?: number;
      inPersonTotal: number;
      virtualTotal: number;
      subtotal?: number;
      discountAmount?: number;
      totalCost: number;
      costPerParticipant: number;
      costPerSession: number;
    };
  };
}

export interface ProposalDataWithOptions {
  clientName: string;
  clientEmail?: string;
  clientLogoUrl?: string;
  eventDates: string[];
  locations: string[];
  services: {
    [location: string]: LocationDataWithOptions;
  };
  summary: ProposalSummary;
  hasPricingOptions: boolean;
}

export interface ProposalCustomization {
  contactFirstName?: string;
  contactLastName?: string;
  customNote?: string;
  programIntroCopy?: string;
  // Hides the "Sign up for more, save more" volume discount banner in the V2 client viewer.
  hideVolumeDiscountBanner?: boolean;
  includeSummary: boolean;
  includeCalculations: boolean;
  includeCalculator: boolean;
}

export interface Proposal {
  id: string;
  createdAt: string;
  updatedAt: string;
  data: ProposalData;
  customization: ProposalCustomization;
  isEditable: boolean;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  pendingReview: boolean;
  hasChanges: boolean;
  userId?: string;
  originalData?: ProposalData;
  notes?: string;
  isShared?: boolean;
  clientEmail?: string;
  clientLogoUrl?: string;
  clientName?: string;
  changeSource?: string;
  // New fields for pricing options
  pricingOptions?: { [key: string]: any };
  selectedOptions?: { [key: string]: any };
  hasPricingOptions?: boolean;
  /** Staff toggle: show Pros and hours on the client-facing service cards and option tiles. */
  showHours?: boolean;
  // New fields for proposal groups/options
  proposalGroupId?: string | null;
  optionName?: string | null;
  optionOrder?: number | null;
  // Test proposal flag
  isTest?: boolean;
  // Proposal type
  proposal_type?: 'event' | 'mindfulness-program';
  // Partnership proposal fields
  partnershipType?: PartnershipType | null;
  partnershipRates?: PartnershipRates | null;
  // Stripe invoice
  stripeInvoiceId?: string | null;
  // Short URL slug
  slug?: string | null;
  // Coordinator event creation tracking
  coordinatorEvents?: CoordinatorEventLink[] | null;
}

export interface CoordinatorEventLink {
  date: string;
  location: string;
  eventName: string;
  status: string; // 'pending_parse_integration' | 'created' | 'failed'
  coordinatorEventId: string | null;
  createdAt: string;
}

// Change tracking interfaces
export interface ProposalChange {
  id: string;
  proposalId: string;
  field: string;
  oldValue: any;
  newValue: any;
  changeType: 'add' | 'update' | 'remove';
  timestamp: string;
  clientEmail?: string;
  clientName?: string;
  adminComment?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ProposalChangeSet {
  id: string;
  proposalId: string;
  changes: ProposalChange[];
  clientEmail?: string;
  clientName?: string;
  clientComment?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  adminComment?: string;
  changeSource?: string | null;
  userId?: string | null;
}

export interface ChangeReviewData {
  originalData: ProposalData;
  proposedData: ProposalData;
  changeSet: ProposalChangeSet;
}

export type ProposalRow = Database['public']['Tables']['proposals']['Row'];
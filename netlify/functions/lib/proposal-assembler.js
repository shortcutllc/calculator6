/**
 * Proposal Assembler — takes structured input from the API,
 * applies service defaults, builds the nested ProposalData structure,
 * and runs final calculations.
 *
 * Input: flat events array from API request
 * Output: complete ProposalData matching src/types/proposal.ts
 */

import {
  SERVICE_DEFAULTS,
  COLOR_ANALYSIS_MIN_HOURS,
  HEADSHOT_TIERS,
  MINDFULNESS_TYPES,
  isMindfulnessService,
  isFlatPriceService,
  calculateServiceResults,
  recalculateProposalSummary,
  conferenceRate
} from './pricing-engine.js';

import { getCLEStateConfig } from './cle-state-configs.js';
import { combineRecord } from './combine-and-save.js';
import { appointmentOptions, applySelectedSetup, startingChoice } from './appointment-options.js';

/** Appointment length for each nails type when none is given (the staff
 *  editor's handleNailsTypeChange uses the same numbers). Express manicures
 *  are the coordinator's Express Manicure (mani_05). */
export const NAILS_TYPES = ['nails', 'nails-hand-massage', 'express-manicure'];

/** Refuses a color analysis service booked for less than its minimum hours
 *  (COLOR_ANALYSIS_MIN_HOURS, pricing-engine.js). `where` names
 *  the operation for the message ("add_service", "Event at index 0"). */
export function checkServiceMinimum(service, where) {
  if (!service || service.serviceType !== 'color-analysis') return;
  const hours = Number(service.totalHours);
  if (Number.isFinite(hours) && hours < COLOR_ANALYSIS_MIN_HOURS) {
    throw new Error(`${where}: color analysis has a ${COLOR_ANALYSIS_MIN_HOURS} hour minimum per analyst. Got ${hours} hours. Use totalHours of ${COLOR_ANALYSIS_MIN_HOURS} or more.`);
  }
}
export const NAILS_APP_TIME = { nails: 30, 'nails-hand-massage': 35, 'express-manicure': 20 };

/**
 * Apply service defaults to an event, filling in any missing fields.
 * Handles headshot tiers and mindfulness types as special cases.
 *
 * @param {object} event - Single event from the API input
 * @returns {object} Fully populated service object ready for calculation
 */
function applyServiceDefaults(event) {
  const serviceType = event.serviceType;
  const defaults = SERVICE_DEFAULTS[serviceType];

  if (!defaults) {
    throw new Error(`Unknown service type: "${serviceType}". Valid types: ${Object.keys(SERVICE_DEFAULTS).join(', ')}`);
  }

  // Start with defaults, then overlay user-provided values
  const service = {
    serviceType,
    appTime: defaults.appTime,
    totalHours: defaults.totalHours,
    numPros: defaults.numPros,
    proHourly: defaults.proHourly,
    hourlyRate: defaults.hourlyRate,
    earlyArrival: defaults.earlyArrival,
    retouchingCost: defaults.retouchingCost || 0,
    discountPercent: 0,
    isRecurring: false,
    // Carry through location name and date
    // locationName takes priority; fall back to location for backwards compatibility
    location: event.locationName || event.location || 'Main Office',
    date: normalizeDate(event.date || 'TBD'),
    // Store office address separately if provided
    officeAddress: event.officeAddress || null
  };

  // Apply headshot tier overrides
  if (serviceType === 'headshot' && event.headshotTier) {
    const tier = HEADSHOT_TIERS[event.headshotTier];
    if (tier) {
      service.appTime = tier.appTime;
      service.proHourly = tier.proHourly;
      service.retouchingCost = tier.retouchingCost;
      service.totalHours = tier.totalHours;
      service.numPros = tier.numPros;
      service.hourlyRate = tier.hourlyRate;
      service.earlyArrival = tier.earlyArrival;
    }
  }

  // Apply mindfulness type overrides (and the class fields every flat-price
  // group class carries: sound bath, yoga, movement)
  if (isFlatPriceService(serviceType)) {
    // Copy mindfulness-specific defaults
    service.classLength = defaults.classLength;
    service.participants = defaults.participants || 'unlimited';
    service.fixedPrice = defaults.fixedPrice;

    // If a mindfulnessType is specified on the generic 'mindfulness' service type, apply it
    if (serviceType === 'mindfulness' && event.mindfulnessType) {
      const mindType = MINDFULNESS_TYPES[event.mindfulnessType];
      if (mindType) {
        service.classLength = mindType.classLength;
        service.fixedPrice = mindType.fixedPrice;
        service.appTime = mindType.appTime;
        service.totalHours = mindType.totalHours;
        service.mindfulnessType = event.mindfulnessType;
      }
    }
  }

  // Override with any user-provided values (these take precedence over defaults and tiers)
  if (event.totalHours !== undefined) service.totalHours = Number(event.totalHours);
  if (event.numPros !== undefined) service.numPros = Number(event.numPros);
  if (event.appTime !== undefined) service.appTime = Number(event.appTime);
  if (event.proHourly !== undefined) service.proHourly = Number(event.proHourly);
  if (event.hourlyRate !== undefined) service.hourlyRate = Number(event.hourlyRate);
  if (event.earlyArrival !== undefined) service.earlyArrival = Number(event.earlyArrival);
  if (event.retouchingCost !== undefined) service.retouchingCost = Number(event.retouchingCost);
  if (event.discountPercent !== undefined) service.discountPercent = Number(event.discountPercent);
  if (event.classLength !== undefined) service.classLength = Number(event.classLength);
  if (event.fixedPrice !== undefined) service.fixedPrice = Number(event.fixedPrice);
  if (event.participants !== undefined) service.participants = event.participants;
  // Catalog ids for the class services, so the client engine and the staff
  // screens keep the catalog entry (src/utils/mindfulnessCatalog,
  // movementCatalog, yogaCatalog, soundBathCatalog).
  for (const k of ['movementServiceId', 'yogaServiceId', 'soundBathServiceId', 'mindfulnessServiceId']) {
    if (event[k]) service[k] = String(event[k]);
  }
  // Headshots billed for retouching per person rather than per bookable slot
  // (holiday packages, lib/holiday-packages.js).
  if (event.retouchCount !== undefined && event.retouchCount !== null) service.retouchCount = Number(event.retouchCount);
  // One-off visits (holiday packages) hide the client's "Repeats" picker.
  if (event.hideRepeats) service.hideRepeats = true;

  // Appointment choices the client picks between, e.g. 10, 15 or 20 massages
  // (lib/appointment-options.js). The service takes the starting choice's
  // hours and Pros, so its setup matches the count and price it shows, even
  // when the event also gave hours or Pros of its own.
  if (event.appointmentOptions) {
    service.pricingOptions = appointmentOptions(service, event.appointmentOptions);
    service.selectedOption = startingChoice(service.pricingOptions, event.selectedOption);
    applySelectedSetup(service);
  }

  // Massage type (chair, table, or general massage)
  if (serviceType === 'massage' && event.massageType) {
    service.massageType = event.massageType;
  }

  // Nails type (classic nails or nails + hand massages)
  if (serviceType === 'nails' && event.nailsType) {
    service.nailsType = event.nailsType;
    if (!event.appTime && NAILS_APP_TIME[event.nailsType]) {
      service.appTime = NAILS_APP_TIME[event.nailsType];
    }
  }

  // Recurring settings
  if (event.isRecurring) {
    service.isRecurring = true;
    service.recurringFrequency = event.recurringFrequency || null;
  }

  return service;
}

/**
 * Infer CLE state from office addresses.
 * Matches state abbreviations (", NY ") or full state names in address strings.
 * Returns the first match or null.
 */
function inferCLEState(officeLocations) {
  const statePatterns = [
    { code: 'NY', patterns: [/,\s*NY\b/, /New York/i] },
    { code: 'PA', patterns: [/,\s*PA\b/, /Pennsylvania/i] },
    { code: 'CA', patterns: [/,\s*CA\b/, /California/i] },
    { code: 'TX', patterns: [/,\s*TX\b/, /Texas/i] },
    { code: 'FL', patterns: [/,\s*FL\b/, /Florida/i] },
  ];
  const addresses = Object.values(officeLocations || {}).join(' ');
  if (!addresses) return null;
  for (const { code, patterns } of statePatterns) {
    if (patterns.some(p => p.test(addresses))) return code;
  }
  return null;
}

/**
 * Normalize a date string to YYYY-MM-DD format.
 * Matches the normalizeDate function in proposalGenerator.ts
 */
function normalizeDate(dateInput) {
  if (!dateInput) return 'TBD';
  if (dateInput === 'TBD') return 'TBD';

  // Support TBD-2, TBD-3, etc. for multiple TBD days at the same location
  if (/^TBD-\d+$/.test(dateInput)) return dateInput;

  // Already in YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput;
  }

  const date = new Date(dateInput);
  if (isNaN(date.getTime())) {
    console.warn('Invalid date, using TBD:', dateInput);
    return 'TBD';
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Build the nested ProposalData structure from a flat events array.
 *
 * Input shape (from API):
 * {
 *   clientName: "Burberry",
 *   clientEmail: "jane@burberry.com",
 *   clientLogoUrl: "https://...",
 *   locations: ["NYC Office"],
 *   events: [{ serviceType, location, date, totalHours, numPros, ... }],
 *   customization: { ... },
 *   gratuityType, gratuityValue,
 *   proposalType
 * }
 *
 * Output shape (ProposalData):
 * {
 *   clientName, clientEmail, clientLogoUrl,
 *   eventDates: ["2026-03-15"],
 *   locations: ["NYC Office"],
 *   services: {
 *     "NYC Office": {
 *       "2026-03-15": {
 *         services: [{ serviceType, totalHours, numPros, serviceCost, totalAppointments, ... }],
 *         totalCost: 1350,
 *         totalAppointments: 30
 *       }
 *     }
 *   },
 *   summary: { totalAppointments, totalEventCost, totalProRevenue, netProfit, profitMargin },
 *   gratuityType, gratuityValue
 * }
 */
function buildProposalData(input) {
  const { clientName, clientEmail, clientLogoUrl, events, gratuityType, gratuityValue } = input;

  if (!clientName) {
    throw new Error('clientName is required');
  }
  if (!events || !Array.isArray(events) || events.length === 0) {
    throw new Error('At least one event is required');
  }

  // A conference or multi-day event: its days are one event on the client
  // view, its hourly services are priced at the $165 conference rate unless
  // the request gives a rate, and it gets no automatic discount.
  const conference = String(input.eventType || '').toLowerCase() === 'conference';

  // Apply defaults and build full service objects
  const services = events.map(event => {
    const service = applyServiceDefaults(event);
    if (conference && event.hourlyRate === undefined) service.hourlyRate = conferenceRate(service.hourlyRate);
    return service;
  });

  // Group services by location → date
  const servicesByLocation = {};
  const allLocations = new Set();
  const allDates = new Set();
  const officeLocations = {}; // Map of locationName → officeAddress

  services.forEach(service => {
    const location = service.location;
    const date = service.date;

    allLocations.add(location);
    allDates.add(date);

    // Track office addresses keyed by location name
    if (service.officeAddress && !officeLocations[location]) {
      officeLocations[location] = service.officeAddress;
    }

    if (!servicesByLocation[location]) {
      servicesByLocation[location] = {};
    }
    if (!servicesByLocation[location][date]) {
      servicesByLocation[location][date] = {
        services: [],
        totalCost: 0,
        totalAppointments: 0
      };
    }

    // Calculate this service's results
    const { totalAppointments, serviceCost, proRevenue } = calculateServiceResults(service);
    service.totalAppointments = totalAppointments;
    service.serviceCost = serviceCost;
    service.proRevenue = proRevenue;

    servicesByLocation[location][date].services.push(service);
  });

  // Sort dates (TBD/TBD-* at end)
  const sortedDates = Array.from(allDates).sort(sortDates);

  // Build the ProposalData structure
  const proposalData = {
    clientName,
    clientEmail: clientEmail || null,
    clientLogoUrl: clientLogoUrl || null,
    eventDates: sortedDates,
    locations: Array.from(allLocations),
    services: servicesByLocation,
    // Store office addresses mapped to location names (e.g., { "NYC": "350 5th Ave, New York NY" })
    officeLocations: Object.keys(officeLocations).length > 0 ? officeLocations : undefined,
    summary: {
      totalAppointments: 0,
      totalEventCost: 0,
      totalProRevenue: 0,
      netProfit: 0,
      profitMargin: 0
    },
    gratuityType: gratuityType || null,
    gratuityValue: gratuityValue || null
  };

  if (services.some((s) => Array.isArray(s.pricingOptions) && s.pricingOptions.length > 0)) {
    proposalData.hasPricingOptions = true;
  }

  // A holiday package proposal (lib/holiday-packages.js): set before the
  // recalculation below, which applies its combine-and-save.
  if (input.holidayPackage) proposalData.holidayPackage = input.holidayPackage;
  // Also before the recalculation, which reads it for the discount.
  if (conference) proposalData.eventType = 'conference';
  // Combine and save (lib/combine-and-save.js): every new proposal carries
  // the offer, so two or more services in one visit save 10%. A holiday
  // package has its own; combineAndSave: false leaves it off.
  if (!input.holidayPackage && input.combineAndSave !== false) proposalData.combineAndSave = combineRecord();

  // Determine CLE state if any CLE service is present
  const hasCLE = services.some(s => s.serviceType === 'mindfulness-cle');
  if (hasCLE) {
    proposalData.cleState = input.cleState || inferCLEState(officeLocations) || 'NY';
  }

  // Run full recalculation to ensure all totals are consistent
  return recalculateProposalSummary(proposalData);
}

/**
 * Full assembly pipeline: validate → defaults → build → calculate.
 *
 * @param {object} input - API request body for proposal creation
 * @returns {object} { proposalData, customization, proposalType }
 */
function assembleProposal(input) {
  // Validate required fields
  if (!input.clientName) {
    throw new Error('clientName is required');
  }
  if (!input.events || !Array.isArray(input.events) || input.events.length === 0) {
    throw new Error('At least one event is required in the events array');
  }

  // Validate each event has a serviceType
  input.events.forEach((event, index) => {
    if (!event.serviceType) {
      throw new Error(`Event at index ${index} is missing serviceType`);
    }
    if (!SERVICE_DEFAULTS[event.serviceType]) {
      throw new Error(`Event at index ${index} has invalid serviceType: "${event.serviceType}". Valid types: ${Object.keys(SERVICE_DEFAULTS).join(', ')}`);
    }
    checkServiceMinimum({ serviceType: event.serviceType, totalHours: event.totalHours }, `Event at index ${index}`);
  });

  // Build the proposal data
  const proposalData = buildProposalData(input);

  // Build customization (with sensible defaults)
  const customization = {
    contactFirstName: '',
    contactLastName: '',
    customNote: '',
    programIntroCopy: '',
    includeSummary: true,
    includeCalculations: false,
    includeCalculator: false,
    ...(input.customization || {})
  };

  // Determine proposal type
  // Note: 'mindfulness-program' type is reserved for proposals linked to a full
  // MindfulnessProgram record (with sessions, programId, etc.). API-created proposals
  // with mindfulness services use the standard 'event' type and render in StandaloneProposalViewer.
  const proposalType = input.proposalType || 'event';

  return {
    proposalData,
    customization,
    proposalType
  };
}

/**
 * Sort comparator for dates that handles TBD and TBD-* keys.
 * Real dates sort chronologically, TBD/TBD-* sort to the end.
 */
function sortDates(a, b) {
  const aIsTBD = a === 'TBD' || (typeof a === 'string' && a.startsWith('TBD-'));
  const bIsTBD = b === 'TBD' || (typeof b === 'string' && b.startsWith('TBD-'));
  if (aIsTBD && bIsTBD) return a.localeCompare(b);
  if (aIsTBD) return 1;
  if (bIsTBD) return -1;
  return new Date(a).getTime() - new Date(b).getTime();
}

export {
  applyServiceDefaults,
  buildProposalData,
  assembleProposal,
  normalizeDate,
  sortDates
};

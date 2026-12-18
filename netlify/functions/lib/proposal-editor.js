/**
 * Proposal Editor — applies an array of discrete operations to an existing proposal.
 * After all operations are applied, recalculateProposalSummary() runs to reflow totals.
 *
 * Supports: add_service, remove_service, remove_date, update_service, set_gratuity, remove_gratuity,
 * set_recurring, remove_recurring, set_discount, add_pricing_options, remove_pricing_options,
 * update_customization, update_client_info, set_status, add_location, remove_location
 */

import {
  SERVICE_DEFAULTS,
  HEADSHOT_TIERS,
  MINDFULNESS_TYPES,
  isMindfulnessService,
  calculateServiceResults,
  recalculateProposalSummary,
  conferenceRate,
  applyConferenceRates
} from './pricing-engine.js';
import { applyServiceDefaults, normalizeDate, sortDates, NAILS_TYPES, NAILS_APP_TIME, checkServiceMinimum } from './proposal-assembler.js';
import { appointmentOptions, applySelectedSetup, startingChoice } from './appointment-options.js';
import {
  getHolidayPackage,
  holidayServices,
  holidayPackageRecord,
  holidaySelectionFrom,
} from './holiday-packages.js';
import { combineRecord } from './combine-and-save.js';

/**
 * Apply an array of operations to a proposal's data.
 *
 * @param {object} proposalData - The current ProposalData (from Supabase `data` column)
 * @param {object} customization - The current customization (from Supabase `customization` column)
 * @param {object} proposalRecord - Full proposal record (for fields like client_email, status)
 * @param {Array} operations - Array of operation objects
 * @returns {object} { proposalData, customization, proposalRecord, changesSummary }
 */
function applyOperations(proposalData, customization, proposalRecord, operations) {
  if (!Array.isArray(operations) || operations.length === 0) {
    throw new Error('At least one operation is required');
  }

  const changesSummary = [];
  // Where every service sits before the edit, so the client's picks (keyed
  // by position) can follow it wherever the operations move it.
  const before = positionsOf(proposalData);

  for (const operation of operations) {
    if (!operation.op) {
      throw new Error('Each operation must have an "op" field');
    }

    const handler = OPERATION_HANDLERS[operation.op];
    if (!handler) {
      throw new Error(`Unknown operation: "${operation.op}". Valid operations: ${Object.keys(OPERATION_HANDLERS).join(', ')}`);
    }

    const change = handler(proposalData, customization, proposalRecord, operation);
    if (change) {
      changesSummary.push(change);
    }
  }

  carryClientPicks(proposalData, proposalRecord, before);

  // Recalculate all totals after all operations
  proposalData = recalculateProposalSummary(proposalData);

  return {
    proposalData,
    customization,
    proposalRecord,
    changesSummary
  };
}

// --- Client picks follow their service ---

/** Each service object → { location, date, index }. */
function positionsOf(proposalData) {
  const map = new Map();
  Object.entries(proposalData.services || {}).forEach(([location, byDate]) => {
    Object.entries(byDate || {}).forEach(([date, day]) => {
      (day.services || []).forEach((service, index) => map.set(service, { location, date, index }));
    });
  });
  return map;
}

const pickKey = (p) => `${p.location}|${p.date}|${p.index}`;
const columnKey = (p) => `${p.location}-${p.date}-${p.index}`;

/**
 * The client's on/off switches (data.optionsState) and guest-count choices
 * (the selected_options and pricing_options columns) are keyed by a service's
 * position. Operations move services (change_date, rename_location,
 * move_service) or shift them (remove_service, remove_date), so re-key every
 * pick to where its service is now, and drop picks of services that are gone.
 * Without this a date change silently reset the client's choices.
 * The columns are updated on proposalRecord when the caller passed them.
 */
function carryClientPicks(proposalData, proposalRecord, before) {
  const after = positionsOf(proposalData);
  const moves = []; // [old position, new position]
  for (const [service, now] of after) {
    const was = before.get(service);
    if (was) moves.push([was, now]);
  }

  if (proposalData.optionsState) {
    const next = {};
    for (const [was, now] of moves) {
      const v = proposalData.optionsState[pickKey(was)];
      if (v !== undefined) next[pickKey(now)] = v;
    }
    proposalData.optionsState = next;
  }

  for (const col of ['selected_options', 'pricing_options']) {
    if (!proposalRecord || !proposalRecord[col]) continue;
    const next = {};
    for (const [was, now] of moves) {
      const v = proposalRecord[col][columnKey(was)];
      if (v !== undefined) next[columnKey(now)] = v;
    }
    proposalRecord[col] = next;
  }

  // The chosen option lives on the service too; keep the column in step with
  // it (select_pricing_option and the option ops change the service).
  if (proposalRecord && proposalRecord.selected_options) {
    for (const [service, now] of after) {
      if (Array.isArray(service.pricingOptions) && service.pricingOptions.length > 0) {
        proposalRecord.selected_options[columnKey(now)] = service.selectedOption || 0;
      } else {
        delete proposalRecord.selected_options[columnKey(now)];
      }
    }
  }
}

// --- Operation Handlers ---

const OPERATION_HANDLERS = {
  add_service: handleAddService,
  remove_service: handleRemoveService,
  remove_date: handleRemoveDate,
  update_service: handleUpdateService,
  set_gratuity: handleSetGratuity,
  remove_gratuity: handleRemoveGratuity,
  set_recurring: handleSetRecurring,
  remove_recurring: handleRemoveRecurring,
  set_discount: handleSetDiscount,
  add_pricing_options: handleAddPricingOptions,
  remove_pricing_options: handleRemovePricingOptions,
  select_pricing_option: handleSelectPricingOption,
  update_customization: handleUpdateCustomization,
  update_client_info: handleUpdateClientInfo,
  set_status: handleSetStatus,
  add_location: handleAddLocation,
  remove_location: handleRemoveLocation,
  rename_location: handleRenameLocation,
  change_date: handleChangeDate,
  set_cle_state: handleSetCLEState,
  move_service: handleMoveService,
  set_proposal_field: handleSetProposalField,
  set_admin_notes: handleSetAdminNotes,
  add_custom_line_item: handleAddCustomLineItem,
  remove_custom_line_item: handleRemoveCustomLineItem,
  set_holiday_package: handleSetHolidayPackage
};

/**
 * Make a visit a holiday package, switch its package, or re-staff it for a
 * new headcount (lib/holiday-packages.js). The visit's services are replaced
 * by the package's, priced exactly like www.getshortcut.co/holiday.
 *   { op: 'set_holiday_package', package?, headcount?, services?, classMinutes?, location?, date? }
 *   { op: 'set_holiday_package', remove: true }  drops the package and its
 *   offer; the services stay at their full prices.
 */
function handleSetHolidayPackage(proposalData, customization, proposalRecord, op) {
  const current = proposalData.holidayPackage || null;
  if (op.remove) {
    if (!current) throw new Error('This proposal has no holiday package to remove.');
    delete proposalData.holidayPackage;
    return { op: 'set_holiday_package', description: `Removed the ${current.name} holiday package and its offer; the services keep their full prices` };
  }

  const pkg = getHolidayPackage(op.package || (current && current.id));
  if (!pkg) throw new Error(op.package ? `No holiday package called "${op.package}".` : 'set_holiday_package needs a package.');
  const headcount = op.headcount ?? (current && current.headcount);
  if (!headcount) throw new Error('set_holiday_package needs a headcount: how many people the visit is for.');

  // Which visit: the one named, or the only one.
  const visits = [];
  Object.entries(proposalData.services || {}).forEach(([loc, byDate]) => {
    Object.keys(byDate || {}).forEach((d) => visits.push([loc, d]));
  });
  let target;
  if (op.location || op.date) {
    const date = op.date ? normalizeDate(op.date) : null;
    target = visits.find(([l, d]) => (!op.location || l === op.location) && (!date || d === date));
    if (!target) throw new Error(`No visit at ${op.location || 'any location'}${op.date ? ` on ${op.date}` : ''}.`);
  } else if (visits.length === 1) {
    target = visits[0];
  } else {
    throw new Error(`This proposal has ${visits.length} visits. Pass location and date for the one to make a holiday package.`);
  }
  const [location, date] = target;
  const existing = proposalData.services[location][date].services || [];

  // Create Your Own keeps its services on a headcount change unless new ones
  // are passed.
  let services = op.services;
  let classMinutes = op.classMinutes;
  if (pkg.custom && !services) {
    const sel = holidaySelectionFrom(existing);
    services = sel.services;
    classMinutes = classMinutes ?? sel.classMinutes;
  }

  const officeAddress = existing.find((s) => s.officeAddress)?.officeAddress || (proposalData.officeLocations || {})[location] || null;
  proposalData.services[location][date].services = holidayServices({ packageId: pkg.id, headcount, services, classMinutes })
    .map((svc) => applyServiceDefaults({ ...svc, locationName: location, date, officeAddress }));
  proposalData.holidayPackage = holidayPackageRecord({ packageId: pkg.id, headcount });

  // The visit's services were replaced, so any client picks keyed by their
  // old positions no longer apply (persisted state shadows defaults).
  if (proposalData.optionsState) {
    for (const k of Object.keys(proposalData.optionsState)) {
      if (k.startsWith(`${location}|${date}|`)) delete proposalData.optionsState[k];
    }
  }

  return {
    op: 'set_holiday_package',
    description: `Set the ${pkg.name} holiday package for ${proposalData.holidayPackage.headcount} people at ${location} on ${date}`
  };
}

/**
 * Add a new service to a location/date.
 * If the location or date doesn't exist yet, creates it.
 */
function handleAddService(proposalData, customization, proposalRecord, op) {
  // Support location from op.location, op.service.locationName, or op.service.location
  const location = op.location || (op.service && (op.service.locationName || op.service.location));
  const date = normalizeDate(op.date || (op.service && op.service.date) || 'TBD');

  if (!op.service || !op.service.serviceType) {
    throw new Error('add_service requires a "service" object with "serviceType"');
  }

  // Apply defaults to the new service
  const service = applyServiceDefaults({
    ...op.service,
    location,
    date
  });
  checkServiceMinimum(service, 'add_service');
  // On a conference it starts at the $165 conference rate unless a rate was given.
  if (proposalData.eventType === 'conference' && op.service.hourlyRate === undefined) {
    service.hourlyRate = conferenceRate(service.hourlyRate);
  }

  // Calculate results
  const { totalAppointments, serviceCost, proRevenue } = calculateServiceResults(service);
  service.totalAppointments = totalAppointments;
  service.serviceCost = serviceCost;
  service.proRevenue = proRevenue;

  // Ensure location exists
  if (!proposalData.services[location]) {
    proposalData.services[location] = {};
    if (!proposalData.locations.includes(location)) {
      proposalData.locations.push(location);
    }
  }

  // Ensure date exists within location
  if (!proposalData.services[location][date]) {
    proposalData.services[location][date] = {
      services: [],
      totalCost: 0,
      totalAppointments: 0
    };
  }

  proposalData.services[location][date].services.push(service);

  // Update eventDates if new date
  if (!proposalData.eventDates.includes(date)) {
    proposalData.eventDates.push(date);
    proposalData.eventDates.sort(sortDates);
  }

  return {
    op: 'add_service',
    description: `Added ${service.serviceType} at ${location} on ${date}`
  };
}

/**
 * Remove a service by index from a location/date.
 * Cleans up empty dates and locations.
 */
function handleRemoveService(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex } = op;
  const normalizedDate = normalizeDate(date);

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const removed = proposalData.services[location][normalizedDate].services.splice(serviceIndex, 1)[0];

  // Clean up empty date
  if (proposalData.services[location][normalizedDate].services.length === 0) {
    delete proposalData.services[location][normalizedDate];

    // Clean up empty location
    if (Object.keys(proposalData.services[location]).length === 0) {
      delete proposalData.services[location];
      proposalData.locations = proposalData.locations.filter(l => l !== location);
    }

    // Clean up eventDates
    const dateStillUsed = Object.values(proposalData.services).some(locData =>
      Object.keys(locData).includes(normalizedDate)
    );
    if (!dateStillUsed) {
      proposalData.eventDates = proposalData.eventDates.filter(d => d !== normalizedDate);
    }
  }

  return {
    op: 'remove_service',
    description: `Removed ${removed.serviceType} from ${location} on ${normalizedDate}`
  };
}

/**
 * Remove an entire date (day) and all its services from a location.
 * Cleans up empty locations and eventDates.
 */
function handleRemoveDate(proposalData, customization, proposalRecord, op) {
  const { location, date } = op;
  const normalizedDate = normalizeDate(date);

  if (!location) {
    throw new Error('remove_date requires "location"');
  }
  if (!date) {
    throw new Error('remove_date requires "date"');
  }
  if (!proposalData.services[location]) {
    throw new Error(`Location "${location}" not found in proposal. Available: ${Object.keys(proposalData.services).join(', ')}`);
  }
  if (!proposalData.services[location][normalizedDate]) {
    throw new Error(`Date "${normalizedDate}" not found at location "${location}". Available: ${Object.keys(proposalData.services[location]).join(', ')}`);
  }

  // Count services being removed
  const servicesRemoved = proposalData.services[location][normalizedDate].services.length;
  const serviceTypes = proposalData.services[location][normalizedDate].services
    .map(s => s.serviceType)
    .join(', ');

  // Remove the entire date entry
  delete proposalData.services[location][normalizedDate];

  // Clean up empty location
  if (Object.keys(proposalData.services[location]).length === 0) {
    delete proposalData.services[location];
    proposalData.locations = proposalData.locations.filter(l => l !== location);
  }

  // Clean up eventDates — remove date if no longer used at any location
  const dateStillUsed = Object.values(proposalData.services).some(locData =>
    Object.keys(locData).includes(normalizedDate)
  );
  if (!dateStillUsed) {
    proposalData.eventDates = proposalData.eventDates.filter(d => d !== normalizedDate);
  }

  return {
    op: 'remove_date',
    description: `Removed day "${normalizedDate}" from ${location} (${servicesRemoved} service${servicesRemoved !== 1 ? 's' : ''}: ${serviceTypes})`
  };
}

/**
 * Update fields on an existing service.
 */
function handleUpdateService(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex, updates } = op;
  const normalizedDate = normalizeDate(date);

  if (!updates || typeof updates !== 'object') {
    throw new Error('update_service requires an "updates" object');
  }

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];

  // Normalize field aliases (user-friendly names → internal field names)
  const fieldAliases = {
    appointmentTime: 'appTime',
    appointmentLength: 'appTime',
    proRate: 'proHourly',
    rate: 'hourlyRate',
    discount: 'discountPercent',
    hours: 'totalHours',
    pros: 'numPros',
    professionals: 'numPros'
  };

  // Apply updates (only allowed fields)
  const allowedFields = [
    'totalHours', 'numPros', 'appTime', 'proHourly', 'hourlyRate',
    'earlyArrival', 'retouchingCost', 'discountPercent', 'classLength',
    'fixedPrice', 'participants', 'mindfulnessType', 'headshotTier',
    'massageType', 'nailsType',
    // V2 client-view options: optionsSelectedDefault (false → service
    // starts unchecked on the client view), optionsFrequency (default
    // frequency for "X per year" picker).
    'optionsSelectedDefault', 'optionsFrequency'
  ];

  const appliedUpdates = [];
  for (let [key, value] of Object.entries(updates)) {
    // Resolve aliases
    if (fieldAliases[key]) {
      key = fieldAliases[key];
    }
    if (allowedFields.includes(key)) {
      // Handle headshotTier by applying tier defaults
      if (key === 'headshotTier' && service.serviceType === 'headshot') {
        const tier = HEADSHOT_TIERS[value];
        if (tier) {
          service.proHourly = tier.proHourly;
          service.retouchingCost = tier.retouchingCost;
          appliedUpdates.push(`headshotTier → ${value}`);
        }
      }
      // Handle mindfulnessType by applying type defaults
      else if (key === 'mindfulnessType' && isMindfulnessService(service.serviceType)) {
        const mindType = MINDFULNESS_TYPES[value];
        if (mindType) {
          service.classLength = mindType.classLength;
          service.fixedPrice = mindType.fixedPrice;
          service.appTime = mindType.appTime;
          service.totalHours = mindType.totalHours;
          service.mindfulnessType = value;
          appliedUpdates.push(`mindfulnessType → ${value}`);
        }
      }
      else if (key === 'optionsSelectedDefault') {
        // Boolean field — don't coerce false to 0.
        service[key] = value === false ? false : (value === undefined || value === null ? undefined : Boolean(value));
        // The standalone reads proposal.data.optionsState[key] before
        // falling back to optionsSelectedDefault. If a client already
        // loaded this proposal, optionsState[key] is populated and would
        // shadow the new default — clear it so this change actually
        // takes effect on the next client load. Key format matches
        // useServiceSelections.selectionKey().
        const optKey = `${location}|${normalizedDate}|${serviceIndex}`;
        if (proposalData.optionsState && optKey in proposalData.optionsState) {
          const cleaned = { ...proposalData.optionsState };
          delete cleaned[optKey];
          proposalData.optionsState = Object.keys(cleaned).length > 0 ? cleaned : undefined;
        }
        appliedUpdates.push(`${key} → ${value}`);
      }
      else if (key === 'nailsType') {
        if (!NAILS_TYPES.includes(value)) {
          throw new Error(`update_service: nailsType must be one of ${NAILS_TYPES.join(', ')}. Got "${value}".`);
        }
        service[key] = value;
        appliedUpdates.push(`${key} → ${value}`);
        // A new nails type brings its own appointment length (classic 30,
        // hand massage 35, express 20), as the staff editor does, unless this
        // edit sets appTime too.
        const setsAppTime = Object.keys(updates).some((k) => (fieldAliases[k] || k) === 'appTime');
        if (!setsAppTime && NAILS_APP_TIME[value] && service.appTime !== NAILS_APP_TIME[value]) {
          service.appTime = NAILS_APP_TIME[value];
          appliedUpdates.push(`appTime → ${service.appTime} (the ${value} length)`);
        }
      }
      else {
        service[key] = typeof value === 'number' ? value : Number(value) || value;
        appliedUpdates.push(`${key} → ${value}`);
      }
    }
  }

  // Throwing fails the whole edit before anything is saved (slack-tools.js returns
  // "Edit operation failed"), so the stored proposal stays as it was.
  checkServiceMinimum(service, 'update_service');

  // Recalculate this service
  const { totalAppointments, serviceCost, proRevenue } = calculateServiceResults(service);
  service.totalAppointments = totalAppointments;
  service.serviceCost = serviceCost;
  service.proRevenue = proRevenue;

  return {
    op: 'update_service',
    description: `Updated ${service.serviceType} at ${location} on ${normalizedDate}: ${appliedUpdates.join(', ')}`
  };
}

/**
 * Set gratuity type and value.
 */
function handleSetGratuity(proposalData, customization, proposalRecord, op) {
  if (!op.type || !['percentage', 'dollar'].includes(op.type)) {
    throw new Error('set_gratuity requires "type" (percentage or dollar)');
  }
  if (op.value === undefined || op.value === null) {
    throw new Error('set_gratuity requires "value"');
  }

  proposalData.gratuityType = op.type;
  proposalData.gratuityValue = Number(op.value);

  return {
    op: 'set_gratuity',
    description: `Set gratuity to ${op.type === 'percentage' ? op.value + '%' : '$' + op.value}`
  };
}

/**
 * Remove gratuity.
 */
function handleRemoveGratuity(proposalData) {
  proposalData.gratuityType = null;
  proposalData.gratuityValue = null;

  return {
    op: 'remove_gratuity',
    description: 'Removed gratuity'
  };
}

/**
 * Set a service as recurring with a frequency.
 */
function handleSetRecurring(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex, frequency } = op;
  const normalizedDate = normalizeDate(date);

  if (!frequency || !frequency.type || !frequency.occurrences) {
    throw new Error('set_recurring requires "frequency" with "type" and "occurrences"');
  }

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];
  service.isRecurring = true;
  service.recurringFrequency = {
    type: frequency.type,
    occurrences: Number(frequency.occurrences)
  };

  return {
    op: 'set_recurring',
    description: `Set ${service.serviceType} as recurring ${frequency.type} (${frequency.occurrences} events)`
  };
}

/**
 * Remove recurring designation from a service.
 */
function handleRemoveRecurring(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex } = op;
  const normalizedDate = normalizeDate(date);

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];
  service.isRecurring = false;
  service.recurringFrequency = null;
  service.recurringDiscount = 0;

  return {
    op: 'remove_recurring',
    description: `Removed recurring from ${service.serviceType} at ${location}`
  };
}

/**
 * Set discount percentage on a service.
 */
function handleSetDiscount(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex, discountPercent } = op;
  const normalizedDate = normalizeDate(date);

  if (discountPercent === undefined || discountPercent === null) {
    throw new Error('set_discount requires "discountPercent"');
  }

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];
  service.discountPercent = Number(discountPercent);

  return {
    op: 'set_discount',
    description: `Set ${discountPercent}% discount on ${service.serviceType} at ${location}`
  };
}

/**
 * Generate 3-tier pricing options for a service.
 * Mirrors generatePricingOptionsForService from proposalGenerator.ts
 */
function handleAddPricingOptions(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex } = op;
  const normalizedDate = normalizeDate(date);

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];

  // The client's own choices: appointments [10, 15, 20], or options with
  // explicit totalHours and numPros (lib/appointment-options.js).
  const choices = op.appointments || op.options;
  if (choices) {
    service.pricingOptions = appointmentOptions(service, choices);
    service.selectedOption = startingChoice(service.pricingOptions, op.selectedOption);
    applySelectedSetup(service);
    proposalData.hasPricingOptions = true;
    // The staff editor lets this column override the data's options, so the
    // new ones must not sit behind an old entry.
    const key = `${location}-${normalizedDate}-${serviceIndex}`;
    if (proposalRecord && proposalRecord.pricing_options && proposalRecord.pricing_options[key] !== undefined) {
      proposalRecord.pricing_options = { ...proposalRecord.pricing_options };
      delete proposalRecord.pricing_options[key];
    }
    return {
      op: 'add_pricing_options',
      description: `Added ${service.pricingOptions.length} choices to ${service.serviceType} at ${location}: ${service.pricingOptions.map((o) => o.name).join(', ')}`
    };
  }

  // Generate 3 options: standard, extended (125%), premium (150%)
  const baseResults = calculateServiceResults(service);

  const options = [];

  // Option 1: Standard (current config)
  options.push({
    name: 'Option 1',
    totalAppointments: baseResults.totalAppointments,
    totalHours: service.totalHours,
    numPros: service.numPros,
    hourlyRate: service.hourlyRate,
    serviceCost: baseResults.serviceCost,
    originalPrice: baseResults.originalPrice,
    discountPercent: service.discountPercent || 0
  });

  // Option 2: Extended (25% more hours)
  const extendedService = { ...service, totalHours: service.totalHours * 1.25 };
  const extendedResults = calculateServiceResults(extendedService);
  options.push({
    name: 'Option 2',
    totalAppointments: extendedResults.totalAppointments,
    totalHours: extendedService.totalHours,
    numPros: service.numPros,
    hourlyRate: service.hourlyRate,
    serviceCost: extendedResults.serviceCost,
    originalPrice: extendedResults.originalPrice,
    discountPercent: service.discountPercent || 0
  });

  // Option 3: Premium (50% more hours)
  const premiumService = { ...service, totalHours: service.totalHours * 1.5 };
  const premiumResults = calculateServiceResults(premiumService);
  options.push({
    name: 'Option 3',
    totalAppointments: premiumResults.totalAppointments,
    totalHours: premiumService.totalHours,
    numPros: service.numPros,
    hourlyRate: service.hourlyRate,
    serviceCost: premiumResults.serviceCost,
    originalPrice: premiumResults.originalPrice,
    discountPercent: service.discountPercent || 0
  });

  service.pricingOptions = options;
  service.selectedOption = 0; // Default to first option

  return {
    op: 'add_pricing_options',
    description: `Added 3 pricing options to ${service.serviceType} at ${location}`
  };
}

/**
 * Remove pricing options from a service.
 */
function handleRemovePricingOptions(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex } = op;
  const normalizedDate = normalizeDate(date);

  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];
  delete service.pricingOptions;
  delete service.selectedOption;

  return {
    op: 'remove_pricing_options',
    description: `Removed pricing options from ${service.serviceType} at ${location}`
  };
}

/**
 * Update proposal customization fields.
 */
function handleUpdateCustomization(proposalData, customization, proposalRecord, op) {
  if (!op.customization || typeof op.customization !== 'object') {
    throw new Error('update_customization requires a "customization" object');
  }

  const allowedFields = [
    'contactFirstName', 'contactLastName', 'customNote',
    'programIntroCopy', 'includeSummary', 'includeCalculations', 'includeCalculator'
  ];

  const appliedUpdates = [];
  for (const [key, value] of Object.entries(op.customization)) {
    if (allowedFields.includes(key)) {
      customization[key] = value;
      appliedUpdates.push(key);
    }
  }

  return {
    op: 'update_customization',
    description: `Updated customization: ${appliedUpdates.join(', ')}`
  };
}

/**
 * Update client info (email, logo, name).
 */
function handleUpdateClientInfo(proposalData, customization, proposalRecord, op) {
  const updates = [];

  if (op.clientName !== undefined) {
    proposalData.clientName = op.clientName;
    proposalRecord.client_name = op.clientName.trim();
    updates.push(`name → ${op.clientName}`);
  }
  if (op.clientEmail !== undefined) {
    proposalData.clientEmail = op.clientEmail;
    proposalRecord.client_email = op.clientEmail;
    updates.push(`email → ${op.clientEmail}`);
  }
  if (op.clientLogoUrl !== undefined) {
    proposalData.clientLogoUrl = op.clientLogoUrl;
    proposalRecord.client_logo_url = op.clientLogoUrl;
    updates.push('logo updated');
  }

  return {
    op: 'update_client_info',
    description: `Updated client info: ${updates.join(', ')}`
  };
}

/**
 * Change proposal status.
 */
function handleSetStatus(proposalData, customization, proposalRecord, op) {
  const validStatuses = ['draft', 'pending', 'approved', 'rejected'];
  if (!op.status || !validStatuses.includes(op.status)) {
    throw new Error(`set_status requires "status" to be one of: ${validStatuses.join(', ')}`);
  }

  proposalRecord.status = op.status;

  return {
    op: 'set_status',
    description: `Status changed to ${op.status}`
  };
}

/**
 * Set the proposal's internal admin notes (proposals.notes column).
 * These are team-only notes — clients never see them. Mirrors the admin
 * viewer's handleSaveNotes path.
 */
function handleSetAdminNotes(proposalData, customization, proposalRecord, op) {
  if (typeof op.notes !== 'string') {
    throw new Error('set_admin_notes requires a "notes" string (use "" to clear).');
  }
  const trimmed = op.notes.trim();
  proposalRecord.notes = trimmed.length > 0 ? trimmed : null;
  return {
    op: 'set_admin_notes',
    description: trimmed ? `Internal notes updated (${trimmed.length} chars)` : 'Internal notes cleared',
  };
}

/**
 * Custom line items (data.customLineItems: [{ id, name, description?, amount }]),
 * the same items the staff editor's "Custom items" panel writes. A positive
 * amount is a charge (catering, travel); a negative amount is a credit, which
 * the client page lists under the subtotal with the discounts.
 *   { op: 'add_custom_line_item', lineItem: { name, amount, description? } }
 *   { op: 'remove_custom_line_item', lineItemIndex }   (0-based, as verifiedState lists them)
 */
function handleAddCustomLineItem(proposalData, customization, proposalRecord, op) {
  const item = op.lineItem || {};
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  const amount = Number(item.amount);
  if (!name) throw new Error('add_custom_line_item requires lineItem.name (the label the client sees).');
  if (!Number.isFinite(amount) || amount === 0) {
    throw new Error('add_custom_line_item requires a non-zero lineItem.amount: positive for a charge, negative for a credit.');
  }
  const id = globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `cli-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const description = typeof item.description === 'string' ? item.description.trim() : '';
  const items = Array.isArray(proposalData.customLineItems) ? [...proposalData.customLineItems] : [];
  items.push({ id, name, description, amount: Number(amount.toFixed(2)) });
  proposalData.customLineItems = items;
  return {
    op: 'add_custom_line_item',
    description: `Added ${amount < 0 ? 'credit' : 'charge'} "${name}": ${amount < 0 ? '-' : ''}$${Math.abs(amount).toLocaleString('en-US')}`
  };
}

function handleRemoveCustomLineItem(proposalData, customization, proposalRecord, op) {
  const items = Array.isArray(proposalData.customLineItems) ? [...proposalData.customLineItems] : [];
  const idx = op.lineItemIndex;
  if (!Number.isInteger(idx) || idx < 0 || idx >= items.length) {
    throw new Error(`remove_custom_line_item: lineItemIndex ${idx} is out of range. The proposal has ${items.length} custom line item${items.length === 1 ? '' : 's'}.`);
  }
  const removed = items[idx];
  proposalData.customLineItems = items.filter((_, i) => i !== idx);
  return {
    op: 'remove_custom_line_item',
    description: `Removed custom line item "${removed?.name || 'Custom item'}"`
  };
}

/**
 * Set the CLE accreditation state for mindfulness-cle proposals.
 */
function handleSetCLEState(proposalData, customization, proposalRecord, op) {
  const validStates = ['NY', 'PA', 'CA', 'TX', 'FL'];
  const code = (op.cleState || '').toUpperCase();
  if (!code || !validStates.includes(code)) {
    throw new Error(`set_cle_state requires "cleState" to be one of: ${validStates.join(', ')}`);
  }

  proposalData.cleState = code;

  return {
    op: 'set_cle_state',
    description: `CLE accreditation state set to ${code}`
  };
}

/**
 * Add a new empty location to the proposal.
 */
function handleAddLocation(proposalData, customization, proposalRecord, op) {
  if (!op.location) {
    throw new Error('add_location requires "location"');
  }

  if (!proposalData.services[op.location]) {
    proposalData.services[op.location] = {};
  }
  if (!proposalData.locations.includes(op.location)) {
    proposalData.locations.push(op.location);
  }

  // Store office address if provided
  if (op.officeAddress) {
    if (!proposalData.officeLocations) {
      proposalData.officeLocations = {};
    }
    proposalData.officeLocations[op.location] = op.officeAddress;
  }

  return {
    op: 'add_location',
    description: `Added location: ${op.location}${op.officeAddress ? ` (${op.officeAddress})` : ''}`
  };
}

/**
 * Remove a location and all its services.
 */
function handleRemoveLocation(proposalData, customization, proposalRecord, op) {
  if (!op.location) {
    throw new Error('remove_location requires "location"');
  }

  if (!proposalData.services[op.location]) {
    throw new Error(`Location "${op.location}" not found in proposal`);
  }

  // Count what's being removed
  let servicesRemoved = 0;
  Object.values(proposalData.services[op.location]).forEach(dateData => {
    servicesRemoved += dateData.services.length;
  });

  // Remove location
  delete proposalData.services[op.location];
  proposalData.locations = proposalData.locations.filter(l => l !== op.location);

  // Clean up eventDates that may no longer be used
  const allDatesStillUsed = new Set();
  Object.values(proposalData.services).forEach(locData => {
    Object.keys(locData).forEach(date => allDatesStillUsed.add(date));
  });
  proposalData.eventDates = proposalData.eventDates.filter(d => allDatesStillUsed.has(d));

  return {
    op: 'remove_location',
    description: `Removed location "${op.location}" (${servicesRemoved} service${servicesRemoved !== 1 ? 's' : ''} removed)`
  };
}

/**
 * Rename a location (move all services to new key).
 */
function handleRenameLocation(proposalData, customization, proposalRecord, op) {
  const oldName = op.oldName || op.location;
  const newName = op.newName;

  if (!oldName || !newName) {
    throw new Error('rename_location requires "oldName" (or "location") and "newName"');
  }

  if (!proposalData.services[oldName]) {
    throw new Error(`Location "${oldName}" not found in proposal. Available: ${Object.keys(proposalData.services).join(', ')}`);
  }

  if (proposalData.services[newName]) {
    throw new Error(`Location "${newName}" already exists in proposal`);
  }

  // Move all services from old key to new key
  proposalData.services[newName] = proposalData.services[oldName];
  delete proposalData.services[oldName];

  // Update the location name on each service object
  Object.values(proposalData.services[newName]).forEach(dateData => {
    dateData.services.forEach(service => {
      service.location = newName;
    });
  });

  // Update locations array
  proposalData.locations = proposalData.locations.map(l => l === oldName ? newName : l);

  // Update officeLocations map if it exists
  if (proposalData.officeLocations && proposalData.officeLocations[oldName]) {
    proposalData.officeLocations[newName] = proposalData.officeLocations[oldName];
    delete proposalData.officeLocations[oldName];
  }

  return {
    op: 'rename_location',
    description: `Renamed location "${oldName}" to "${newName}"`
  };
}

/**
 * Change the date for all services at a location from oldDate to newDate.
 */
function handleChangeDate(proposalData, customization, proposalRecord, op) {
  const location = op.location;
  const oldDate = normalizeDate(op.oldDate || op.date);
  const newDate = normalizeDate(op.newDate);

  if (!location || !oldDate || !newDate) {
    throw new Error('change_date requires "location", "oldDate" (or "date"), and "newDate"');
  }

  if (!proposalData.services[location]) {
    throw new Error(`Location "${location}" not found in proposal. Available: ${Object.keys(proposalData.services).join(', ')}`);
  }

  if (!proposalData.services[location][oldDate]) {
    throw new Error(`Date "${oldDate}" not found at location "${location}". Available: ${Object.keys(proposalData.services[location]).join(', ')}`);
  }

  // Move all services from old date to new date
  const movingServices = proposalData.services[location][oldDate];

  if (proposalData.services[location][newDate]) {
    // Merge into existing date entry
    proposalData.services[location][newDate].services.push(...movingServices.services);
  } else {
    // Create new date entry
    proposalData.services[location][newDate] = movingServices;
  }

  // Update date on each service object
  proposalData.services[location][newDate].services.forEach(service => {
    service.date = newDate;
  });

  // Remove old date entry
  delete proposalData.services[location][oldDate];

  // Rebuild eventDates array
  const allDates = new Set();
  Object.values(proposalData.services).forEach(locData => {
    Object.keys(locData).forEach(date => allDates.add(date));
  });
  proposalData.eventDates = Array.from(allDates).sort(sortDates);

  return {
    op: 'change_date',
    description: `Changed date from ${oldDate} to ${newDate} at ${location}`
  };
}

/**
 * Move a service one slot up or down within its date. Swaps with the
 * neighbour at serviceIndex + direction. Also swaps the matching keys in
 * pricing_options / selected_options / optionsState so per-service state
 * follows the service to its new slot. Mirror of the admin's
 * handleMoveService in ProposalViewerV2.
 */
function handleMoveService(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex, direction } = op;
  const normalizedDate = normalizeDate(date);
  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  if (direction !== 1 && direction !== -1) {
    throw new Error('move_service requires "direction" of 1 (down) or -1 (up)');
  }
  const services = proposalData.services[location][normalizedDate].services;
  const other = serviceIndex + direction;
  if (other < 0 || other >= services.length) {
    throw new Error(
      `move_service: cannot move service ${serviceIndex} ${direction > 0 ? 'down' : 'up'} — already at the ${direction > 0 ? 'last' : 'first'} position (${services.length} service${services.length === 1 ? '' : 's'})`
    );
  }

  [services[serviceIndex], services[other]] = [services[other], services[serviceIndex]];

  // The client's picks swap with the services in carryClientPicks, after
  // all operations, the same as every other move.

  return {
    op: 'move_service',
    description: `Moved service ${serviceIndex} ${direction > 0 ? 'down' : 'up'} at ${location} on ${normalizedDate}`
  };
}

/**
 * Set top-level proposal data fields that aren't otherwise exposed via
 * specific ops. Limited to a known allowlist so the bot can't write
 * arbitrary keys onto the data object.
 *
 * Allowed fields:
 *   - startUnselected (boolean)       → proposal-wide "Let the client
 *                                       build it" mode. Clears optionsState.
 *   - signupLink (string)             → test signup URL shown in sidebar
 *   - signupLinkTitle (string)        → optional copy override for card title
 *   - signupLinkDescription (string)  → optional copy override for card body
 *   - heroTitle (string)              → custom hero h1 override
 *   - accountTeamMemberEmail (string) → switch which account-team card shows
 *   - eventType ('conference' | unset) → multi-day event: the client view
 *                                       lists Day 1, Day 2... (summaryGroups)
 *   - combineAndSave (boolean)        → combine and save 10% on a visit with
 *                                       two or more services (lib/combine-and-save.js)
 */
function handleSetProposalField(proposalData, customization, proposalRecord, op) {
  const allowed = new Set([
    'startUnselected',
    'signupLink',
    'signupLinkTitle',
    'signupLinkDescription',
    'heroTitle',
    'accountTeamMemberEmail',
    'eventType',
    'combineAndSave'
  ]);
  if (!op.field || !allowed.has(op.field)) {
    throw new Error(
      `set_proposal_field requires "field" to be one of: ${Array.from(allowed).join(', ')}`
    );
  }

  const field = op.field;
  let value = op.value;

  // Normalise common types
  if (field === 'startUnselected') {
    value = value === true || value === 'true' ? true : undefined;
  } else if (field === 'eventType') {
    // 'conference' marks a multi-day event (the client view lists Day 1,
    // Day 2...); anything else is a regular office proposal, stored as unset.
    value = String(value || '').toLowerCase() === 'conference' ? 'conference' : undefined;
  } else if (field === 'combineAndSave') {
    // On stores the offer's record; off removes it, and the proposal then
    // prices like one made before the offer. The recalculation that follows
    // every edit takes the saving off, or puts it back.
    value = value === true || value === 'true' || value === 'on' ? combineRecord() : undefined;
  } else if (
    field === 'signupLink' ||
    field === 'signupLinkTitle' ||
    field === 'signupLinkDescription' ||
    field === 'heroTitle' ||
    field === 'accountTeamMemberEmail'
  ) {
    if (value !== null && value !== undefined && typeof value !== 'string') {
      value = String(value);
    }
    // Empty string → unset so the card / hero falls back to defaults
    if (value === '' || value == null) value = undefined;
  }

  // Turning a proposal into a conference, or back, moves its hourly services
  // between $150 and the $165 conference rate, and puts the volume discount
  // back on automatic: none for a conference, the date tiers for an office.
  // A saved automatic discount looks the same as one staff set, so it can't
  // carry over. The admin toggle does the same.
  let rateNote = '';
  if (field === 'eventType' && (proposalData.eventType === 'conference') !== (value === 'conference')) {
    applyConferenceRates(proposalData, value === 'conference');
    delete proposalData.isAutoRecurring;
    delete proposalData.autoRecurringDiscount;
    rateNote = value === 'conference'
      ? ' ($150 hourly rates moved to $165, no automatic discount)'
      : ' ($165 hourly rates moved back to $150, automatic discount)';
  }

  if (value === undefined) {
    delete proposalData[field];
  } else {
    proposalData[field] = value;
  }

  // Flipping the proposal-wide build-it toggle has to wipe optionsState
  // for the same shadow reason explained on update_service — persisted
  // per-service selection state would beat the new default.
  if (field === 'startUnselected' && proposalData.optionsState) {
    proposalData.optionsState = undefined;
  }

  if (field === 'combineAndSave') {
    return {
      op: 'set_proposal_field',
      description: value
        ? `Turned combine and save on: ${value.percent}% off each visit with two or more services`
        : 'Turned combine and save off: every visit is back at its full price'
    };
  }

  return {
    op: 'set_proposal_field',
    description: `Set ${field} → ${value === undefined ? '(cleared)' : value}${rateNote}`
  };
}

/**
 * Set which pricing option is selected as the default for a service.
 * Index-based; out-of-bounds is rejected.
 */
function handleSelectPricingOption(proposalData, customization, proposalRecord, op) {
  const { location, date, serviceIndex, optionIndex } = op;
  const normalizedDate = normalizeDate(date);
  validateServicePath(proposalData, location, normalizedDate, serviceIndex);

  const service = proposalData.services[location][normalizedDate].services[serviceIndex];
  if (!Array.isArray(service.pricingOptions) || service.pricingOptions.length === 0) {
    throw new Error(
      `select_pricing_option: service at ${location}/${normalizedDate}[${serviceIndex}] has no pricing options. Call add_pricing_options first.`
    );
  }
  const idx = Number(optionIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= service.pricingOptions.length) {
    throw new Error(
      `select_pricing_option: optionIndex ${optionIndex} is out of bounds. Service has ${service.pricingOptions.length} option${service.pricingOptions.length === 1 ? '' : 's'} (0–${service.pricingOptions.length - 1}).`
    );
  }
  service.selectedOption = idx;
  // The service takes the option's hours and Pros (applySelectedSetup), and
  // recalculateProposalSummary prices it and mirrors its count and price, so
  // all four move together.
  applySelectedSetup(service);
  const opt = service.pricingOptions[idx];

  return {
    op: 'select_pricing_option',
    description: `Selected option ${idx + 1} (${opt?.name || 'unnamed'}) for ${service.serviceType} at ${location} on ${normalizedDate}`
  };
}

// --- Helpers ---

/**
 * Validate that a location/date/serviceIndex path exists in the proposal.
 */
function validateServicePath(proposalData, location, date, serviceIndex) {
  if (!proposalData.services[location]) {
    throw new Error(`Location "${location}" not found in proposal. Available: ${Object.keys(proposalData.services).join(', ')}`);
  }
  if (!proposalData.services[location][date]) {
    throw new Error(`Date "${date}" not found at location "${location}". Available: ${Object.keys(proposalData.services[location]).join(', ')}`);
  }
  const services = proposalData.services[location][date].services;
  if (serviceIndex === undefined || serviceIndex === null) {
    throw new Error('serviceIndex is required');
  }
  if (serviceIndex < 0 || serviceIndex >= services.length) {
    throw new Error(`serviceIndex ${serviceIndex} is out of bounds. Location "${location}" date "${date}" has ${services.length} service(s) (indices 0-${services.length - 1})`);
  }
}

export {
  applyOperations
};

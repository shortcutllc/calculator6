import { v4 as uuidv4 } from 'uuid';
import { Proposal, ProposalData, ProposalCustomization, PricingOption, DateDataWithOptions, RecurringFrequency } from '../types/proposal';
import { getProposalUrl } from './url';
import { MINDFULNESS_CATALOG_BY_ID, MINDFULNESS_CATALOG } from './mindfulnessCatalog';
import { SOUND_BATH_CATALOG_BY_ID, SOUND_BATH_CATALOG } from './soundBathCatalog';
import { YOGA_CATALOG_BY_ID, YOGA_CATALOG } from './yogaCatalog';
import { MOVEMENT_CATALOG_BY_ID, MOVEMENT_CATALOG, resolveMovementEntry, isMovementServiceType } from './movementCatalog';
import { summaryShape } from '../components/proposal/summaryGroups';
import { holidayComboActive, holidayComboSavings, COMBINE_PCT } from '../../netlify/functions/lib/holiday-packages.js';
import { applyCombineAndSave } from '../../netlify/functions/lib/combine-and-save.js';

/**
 * How many portraits a headshot service bills retouching for: `retouchCount`
 * when set (holiday packages bill per person, like the www page), otherwise
 * every bookable slot. Mirrors retouchedPortraits in pricing-engine.js.
 */
export const retouchedPortraits = (service: any, totalAppts: unknown): number => {
  if (service?.retouchCount != null && Number.isFinite(Number(service.retouchCount))) return Number(service.retouchCount);
  return typeof totalAppts === 'number' ? totalAppts : 0;
};

// Helper function to calculate recurring discount based on occurrences
export const calculateRecurringDiscount = (frequency: RecurringFrequency | undefined): number => {
  if (!frequency) return 0;
  const occurrences = frequency.occurrences;
  if (occurrences >= 9) return 15;
  if (occurrences >= 4) return 10;
  return 0;
};

// Helper function to get the frequency label
export const getFrequencyLabel = (frequency: RecurringFrequency | undefined): string => {
  if (!frequency) return '';
  switch (frequency.type) {
    case 'quarterly':
      return 'Quarterly (4 events)';
    case 'monthly':
      return 'Monthly (12 events)';
    case 'custom':
      return `Custom (${frequency.occurrences} events)`;
    default:
      return `${frequency.occurrences} events`;
  }
};

// Helper function to calculate original price (before discount)
export const calculateOriginalPrice = (service: any): number => {
  if (!service.appTime || !service.numPros || !service.totalHours) {
    return 0;
  }

  if (service.serviceType === 'headshot') {
    const proRevenue = service.totalHours * service.numPros * (service.proHourly || 0);
    const apptsPerHourPerPro = 60 / service.appTime;
    const totalApptsPerHour = apptsPerHourPerPro * service.numPros;
    const totalAppts = Math.floor(service.totalHours * totalApptsPerHour);
    const retouchingTotal = retouchedPortraits(service, totalAppts) * (service.retouchingCost || 0);
    return proRevenue + retouchingTotal;
  } else if (service.serviceType === 'mindfulness') {
    return service.fixedPrice || 1375;
  } else {
    return service.totalHours * (service.hourlyRate || 0) * service.numPros;
  }
};

export const calculateServiceResults = (service: any) => {
  // Flat-price (group-session) services: mindfulness + sound-bath, yoga, and
  // the 2026 movement & sound services. They all price off `fixedPrice` with
  // unlimited appointments.
  const isMindfulness = service.serviceType === 'mindfulness' ||
                        service.serviceType === 'mindfulness-soles' ||
                        service.serviceType === 'mindfulness-movement' ||
                        service.serviceType === 'mindfulness-pro' ||
                        service.serviceType === 'mindfulness-cle' ||
                        service.serviceType === 'mindfulness-pro-reactivity' ||
                        service.serviceType === 'sound-bath' ||
                        service.serviceType === 'yoga' ||
                        isMovementServiceType(service.serviceType);

  if (!isMindfulness && (!service.appTime || !service.numPros || !service.totalHours)) {
    return { totalAppointments: 0, serviceCost: 0, proRevenue: 0, originalPrice: 0, recurringDiscount: 0, recurringSavings: 0 };
  }

  const apptsPerHourPerPro = service.appTime ? 60 / service.appTime : 0;
  const totalApptsPerHour = apptsPerHourPerPro * (service.numPros || 0);
  const totalAppts = isMindfulness ? 'unlimited' : Math.floor((service.totalHours || 0) * totalApptsPerHour);

  let serviceCost = 0;
  let proRevenue = 0;

  if (service.serviceType === 'headshot') {
    const photographerCost = service.totalHours * service.numPros * (service.proHourly || 0);
    const retouchingTotal = retouchedPortraits(service, totalAppts) * (service.retouchingCost || 0);
    serviceCost = photographerCost + retouchingTotal;
    proRevenue = serviceCost * 0.80; // 80% to Pro, 20% to Shortcut
  } else if (isMindfulness) {
    // Mindfulness services use fixed pricing
    serviceCost = service.fixedPrice || 1375;
    proRevenue = serviceCost * 0.3; // 30% profit margin for mindfulness
  } else {
    serviceCost = service.totalHours * (service.hourlyRate || 0) * service.numPros;
    proRevenue = (service.totalHours * service.numPros * (service.proHourly || 0)) +
                 ((service.earlyArrival || 0) * service.numPros);
  }

  const originalPrice = serviceCost;

  // Apply regular discount if present
  if (service.discountPercent > 0) {
    serviceCost = serviceCost * (1 - (service.discountPercent / 100));
  }

  // Calculate and apply recurring discount
  let recurringDiscount = 0;
  let recurringSavings = 0;
  if (service.isRecurring && service.recurringFrequency) {
    recurringDiscount = calculateRecurringDiscount(service.recurringFrequency);
    if (recurringDiscount > 0) {
      recurringSavings = serviceCost * (recurringDiscount / 100);
      serviceCost = serviceCost * (1 - (recurringDiscount / 100));
    }
  }

  return {
    totalAppointments: totalAppts,
    serviceCost: Number(serviceCost.toFixed(2)),
    proRevenue: Number(proRevenue.toFixed(2)),
    originalPrice: Number(originalPrice.toFixed(2)),
    recurringDiscount,
    recurringSavings: Number(recurringSavings.toFixed(2))
  };
};

// New function to create pricing options from a base service
export const createPricingOptions = (
  baseService: any, 
  optionConfigs: Array<{ name: string; description?: string; multiplier: number }>
): PricingOption[] => {
  return optionConfigs.map((config, index) => {
    // Create a copy of the base service with adjusted quantities
    const optionService = {
      ...baseService,
      totalHours: baseService.totalHours * config.multiplier,
      // Adjust other quantities proportionally if needed
    };

    const { totalAppointments, serviceCost, proRevenue: optionProRevenue } = calculateServiceResults(optionService);

    return {
      id: `option-${index + 1}`,
      name: config.name,
      description: config.description,
      services: [{
        ...optionService,
        totalAppointments,
        serviceCost
      }],
      totalCost: serviceCost,
      totalAppointments,
      isSelected: index === 0 // First option is selected by default
    };
  });
};

// Function to calculate totals for pricing options
export const calculatePricingOptionsTotals = (options: PricingOption[]) => {
  return options.reduce((totals, option) => ({
    totalAppointments: totals.totalAppointments + (typeof option.totalAppointments === 'number' ? option.totalAppointments : 0),
    totalCost: totals.totalCost + option.totalCost,
    totalProRevenue: totals.totalProRevenue + (option.services[0]?.proRevenue || 0)
  }), {
    totalAppointments: 0,
    totalCost: 0,
    totalProRevenue: 0
  });
};

/**
 * Flat-price (group session) services: one price per session, unlimited
 * attendance. They price off `fixedPrice` from a catalog, NOT hours × rate —
 * so scaling hours does nothing to their cost. Mirrors the `isMindfulness`
 * branch in calculateServiceResults; keep the two in sync.
 */
export const isFlatPriceService = (serviceType: string): boolean =>
  serviceType === 'mindfulness' ||
  serviceType === 'mindfulness-soles' ||
  serviceType === 'mindfulness-movement' ||
  serviceType === 'mindfulness-pro' ||
  serviceType === 'mindfulness-cle' ||
  serviceType === 'mindfulness-pro-reactivity' ||
  serviceType === 'sound-bath' ||
  serviceType === 'yoga' ||
  isMovementServiceType(serviceType);

/**
 * Catalog entries a flat-price service can be sold at, as {classLength,
 * fixedPrice, name}. Used to generate meaningful options (e.g. "30 min $1,250"
 * / "60 min $1,500") instead of three identically-priced copies. Returns real
 * catalog prices only — never invented numbers.
 */
const flatPriceVariantsFor = (serviceType: string): Array<{ name: string; classLength: number; fixedPrice: number }> => {
  let entries: Array<{ name: string; classLength: number; fixedPrice: number }> = [];
  if (serviceType === 'sound-bath') {
    entries = SOUND_BATH_CATALOG.map((e) => ({ name: e.name, classLength: e.classLength, fixedPrice: e.fixedPrice }));
  } else if (serviceType === 'yoga') {
    entries = YOGA_CATALOG.map((e) => ({ name: e.name, classLength: e.classLength, fixedPrice: e.fixedPrice }));
  } else if (isMovementServiceType(serviceType)) {
    entries = MOVEMENT_CATALOG.filter((e) => e.serviceType === serviceType).map((e) => ({
      name: e.name,
      classLength: e.classLength,
      fixedPrice: e.fixedPrice,
    }));
  } else if (serviceType.startsWith('mindfulness')) {
    entries = MINDFULNESS_CATALOG.map((e) => ({ name: e.name, classLength: e.classLength, fixedPrice: e.fixedPrice }));
  }
  // Collapse duplicate length+price pairs (the mindfulness catalog has several
  // offerings that share a duration and price) and keep the cheapest first.
  const seen = new Set<string>();
  return entries
    .filter((e) => {
      const key = `${e.classLength}-${e.fixedPrice}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.fixedPrice - b.fixedPrice);
};

// Function to generate pricing options for a service
export const generatePricingOptionsForService = (service: any): any[] => {
  const baseService = { ...service };
  const { totalAppointments, serviceCost, originalPrice } = calculateServiceResults(baseService);

  // ---- Flat-price group sessions -------------------------------------------
  // Hours don't drive their cost, so the hour-scaling below would produce three
  // options at an identical price. Build from the service's catalog durations
  // instead, and always carry `fixedPrice` so the price stays editable.
  if (isFlatPriceService(baseService.serviceType)) {
    const variants = flatPriceVariantsFor(baseService.serviceType);
    const currentPrice = baseService.fixedPrice || serviceCost || 0;
    const currentLength = baseService.classLength;
    // The service's CURRENT configuration must lead, because the caller selects
    // option 0 and mirrors its cost onto the service. Leading with the cheapest
    // catalog entry would silently drop the price staff already set.
    const matchIdx = variants.findIndex(
      (v) => v.fixedPrice === currentPrice && (currentLength == null || v.classLength === currentLength)
    );
    let source: Array<{ name: string; classLength: number; fixedPrice: number }>;
    if (!variants.length) {
      source = [{ name: 'Option 1', classLength: currentLength, fixedPrice: currentPrice }];
    } else if (matchIdx >= 0) {
      source = [variants[matchIdx], ...variants.filter((_, i) => i !== matchIdx)];
    } else {
      // Custom price with no catalog match — keep it as the leading option.
      source = [
        { name: currentLength ? `Current (${currentLength} min)` : 'Current', classLength: currentLength, fixedPrice: currentPrice },
        ...variants,
      ];
    }
    return source.map((v, i) => {
      const merged = { ...baseService, fixedPrice: v.fixedPrice, classLength: v.classLength };
      const res = calculateServiceResults(merged);
      return {
        name: v.name || `Option ${i + 1}`,
        classLength: v.classLength,
        fixedPrice: v.fixedPrice,
        totalHours: baseService.totalHours,
        numPros: baseService.numPros,
        hourlyRate: baseService.hourlyRate,
        totalAppointments: res.totalAppointments,
        serviceCost: res.serviceCost,
        originalPrice: res.originalPrice,
        proRevenue: res.proRevenue,
        discountPercent: baseService.discountPercent || 0,
      };
    });
  }

  // Create different pricing options based on service type and quantities
  const options = [];

  // Option 1: Standard (current configuration)
  options.push({
    name: 'Option 1',
    totalAppointments: totalAppointments,
    totalHours: baseService.totalHours,
    numPros: baseService.numPros,
    hourlyRate: baseService.hourlyRate,
    serviceCost: serviceCost,
    originalPrice: originalPrice,
    discountPercent: baseService.discountPercent || 0
  });
  
  // Option 2: Extended (25% more appointments)
  const extendedAppointments = Math.floor(totalAppointments * 1.25);
  const extendedService = {
    ...baseService,
    totalHours: baseService.totalHours * 1.25
  };
  const { serviceCost: extendedCost, originalPrice: extendedOriginalPrice } = calculateServiceResults(extendedService);
  options.push({
    name: 'Option 2',
    totalAppointments: extendedAppointments,
    totalHours: extendedService.totalHours,
    numPros: baseService.numPros,
    hourlyRate: baseService.hourlyRate,
    serviceCost: extendedCost,
    originalPrice: extendedOriginalPrice,
    discountPercent: baseService.discountPercent || 0
  });
  
  // Option 3: Premium (50% more appointments)
  const premiumAppointments = Math.floor(totalAppointments * 1.5);
  const premiumService = {
    ...baseService,
    totalHours: baseService.totalHours * 1.5
  };
  const { serviceCost: premiumCost, originalPrice: premiumOriginalPrice } = calculateServiceResults(premiumService);
  options.push({
    name: 'Option 3',
    totalAppointments: premiumAppointments,
    totalHours: premiumService.totalHours,
    numPros: baseService.numPros,
    hourlyRate: baseService.hourlyRate,
    serviceCost: premiumCost,
    originalPrice: premiumOriginalPrice,
    discountPercent: baseService.discountPercent || 0
  });
  
  return options;
};



// Function to transform legacy proposal data to include pricing options
export const transformToPricingOptions = (proposalData: ProposalData): ProposalData => {
  const transformedData = { ...proposalData };
  
  Object.entries(proposalData.services).forEach(([location, locationData]) => {
    Object.entries(locationData).forEach(([date, dateData]) => {
      // Create pricing options from existing services
      const options: PricingOption[] = dateData.services.map((service, index) => {
        const { totalAppointments, serviceCost, proRevenue: serviceProRevenue } = calculateServiceResults(service);
        
        return {
          id: `option-${index + 1}`,
          name: `${service.serviceType} - ${totalAppointments} appointments`,
          description: `${service.totalHours} hours with ${service.numPros} professionals`,
          services: [{
            ...service,
            totalAppointments,
            serviceCost,
            proRevenue: serviceProRevenue
          }],
          totalCost: serviceCost,
          totalAppointments,
          isSelected: index === 0
        };
      });

      // Replace the date data with options structure
      (transformedData.services as any)[location][date] = {
        options,
        selectedOptionId: options[0]?.id,
        totalCost: dateData.totalCost,
        totalAppointments: dateData.totalAppointments,
        services: dateData.services // Keep for backward compatibility
      };
    });
  });

  transformedData.hasPricingOptions = true;
  return transformedData;
};

// Helper function to normalize date to YYYY-MM-DD format without timezone issues
const normalizeDate = (dateInput: string | Date): string => {
  if (!dateInput) return '';
  
  // Handle TBD dates (TBD, TBD-2, TBD-3, etc.)
  if (dateInput === 'TBD') {
    return 'TBD';
  }
  if (typeof dateInput === 'string' && /^TBD-\d+$/.test(dateInput)) {
    return dateInput;
  }
  
  let date: Date;
  
  if (typeof dateInput === 'string') {
    // If it's already in YYYY-MM-DD format, use it directly
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      return dateInput;
    }
    
    // Parse the date string
    date = new Date(dateInput);
  } else {
    date = dateInput;
  }
  
  // Check if date is valid
  if (isNaN(date.getTime())) {
    console.warn('Invalid date:', dateInput);
    return '';
  }
  
  // Get the date components in local timezone to avoid UTC conversion issues
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

export const prepareProposalFromCalculation = (currentClient: any): ProposalData => {
  const proposalData: ProposalData = {
    clientName: currentClient.name,
    eventDates: [],
    locations: currentClient.locations,
    services: {},
    summary: {
      totalAppointments: 0,
      totalEventCost: 0,
      totalProRevenue: 0,
      netProfit: 0,
      profitMargin: 0
    }
  };

  // First, collect and sort all unique dates
  const allDates = new Set<string>();

  Object.values(currentClient.events).forEach((locationEvents: any) => {
    locationEvents.forEach((event: any) => {
      event.services.forEach((service: any) => {
        if (service.date) {
          const normalizedDate = normalizeDate(service.date);
          if (normalizedDate) {
            allDates.add(normalizedDate);
          }
        }
      });
    });
  });

  proposalData.eventDates = Array.from(allDates)
    .sort((a, b) => {
      if (a === 'TBD' && b === 'TBD') return 0;
      if (a === 'TBD') return 1;
      if (b === 'TBD') return -1;
      return new Date(a).getTime() - new Date(b).getTime();
    });

  // Process each location
  Object.entries(currentClient.events).forEach(([location, locationEvents]: [string, any]) => {
    proposalData.services[location] = {};

    // Group services by date, keeping separate events with TBD dates as distinct days
    const servicesByDate: { [date: string]: any[] } = {};
    let tbdCounter = 0;

    locationEvents.forEach((event: any) => {
      // Determine the date key for this event
      let eventDateKey: string | null = null;

      event.services.forEach((service: any) => {
        if (service.date) {
          const normalizedDate = normalizeDate(service.date);

          if (normalizedDate) {
            // For TBD dates, each separate event gets its own TBD key
            let dateKey = normalizedDate;
            if (normalizedDate === 'TBD') {
              if (eventDateKey && eventDateKey.startsWith('TBD')) {
                // Same event, reuse the same TBD key
                dateKey = eventDateKey;
              } else {
                // New TBD event — assign a unique key
                dateKey = tbdCounter === 0 ? 'TBD' : `TBD-${tbdCounter + 1}`;
                tbdCounter++;
                eventDateKey = dateKey;
              }
            } else {
              eventDateKey = dateKey;
            }

            if (!servicesByDate[dateKey]) {
              servicesByDate[dateKey] = [];
            }
            servicesByDate[dateKey].push({
              ...service,
              location,
              date: dateKey,
              totalHours: Number(service.totalHours),
              numPros: Number(service.numPros),
              proHourly: Number(service.proHourly),
              hourlyRate: Number(service.hourlyRate),
              earlyArrival: Number(service.earlyArrival),
              discountPercent: Number(service.discountPercent),
              // Preserve mindfulness-specific fields
              classLength: service.classLength ? Number(service.classLength) : (service.serviceType === 'mindfulness' ? 40 : undefined),
              participants: service.participants,
              fixedPrice: service.fixedPrice ? Number(service.fixedPrice) : undefined,
              mindfulnessType: service.mindfulnessType
            });
          }
        }
      });
    });
    
    // Sort dates and create day data
    Object.keys(servicesByDate)
      .sort((a, b) => {
        // Handle TBD dates - put them at the end
        if (a === 'TBD' && b === 'TBD') return 0;
        if (a === 'TBD') return 1;
        if (b === 'TBD') return -1;
        
        // Sort actual dates normally
        return new Date(a).getTime() - new Date(b).getTime();
      })
      .forEach(date => {
        const services = servicesByDate[date].map(service => {
          const { totalAppointments, serviceCost, proRevenue: serviceProRevenue } = calculateServiceResults(service);
          return {
            ...service,
            totalAppointments,
            serviceCost,
            proRevenue: serviceProRevenue
          };
        });

        proposalData.services[location][date] = {
          services,
          totalCost: services.reduce((sum, service) => sum + service.serviceCost, 0),
          totalAppointments: services.reduce((sum, service) => sum + (typeof service.totalAppointments === 'number' ? service.totalAppointments : 0), 0)
        };
      });
  });

  return recalculateServiceTotals(proposalData);
};

export const recalculateServiceTotals = (proposalData: ProposalData): ProposalData => {
  // Preserve gratuity fields and custom line items
  const gratuityType = proposalData.gratuityType || null;
  const gratuityValue = proposalData.gratuityValue || null;
  const customLineItems = proposalData.customLineItems || [];

  const updatedData = { ...proposalData };

  updatedData.summary = {
    totalAppointments: 0,
    totalEventCost: 0,
    totalProRevenue: 0,
    netProfit: 0,
    profitMargin: 0
  };

  // Transform the services structure if needed
  if (updatedData.services) {
    const transformedServices: any = {};

    Object.entries(updatedData.services).forEach(([location, locationData]: [string, any]) => {
      transformedServices[location] = {};
      
      if (Array.isArray(locationData)) {
        console.log(`Transforming array data for location: ${location}`);
        
        locationData.forEach((dayEntry: any) => {
          if (Array.isArray(dayEntry.services)) {
            dayEntry.services.forEach((service: any) => {
              if (!service.date) {
                console.error('Service missing date:', service);
                return;
              }

              const normalizedDate = normalizeDate(service.date);
              if (!normalizedDate) {
                console.error('Failed to normalize date in service:', service.date);
                return;
              }
              
              if (!transformedServices[location][normalizedDate]) {
                transformedServices[location][normalizedDate] = {
                  services: [],
                  totalCost: 0,
                  totalAppointments: 0
                };
              }
              
              transformedServices[location][normalizedDate].services.push({
                ...service,
                date: normalizedDate,
                // Ensure classLength is set for mindfulness services if missing
                classLength: service.classLength || (service.serviceType === 'mindfulness' ? 40 : service.classLength)
              });
            });
          }
        });
      } else {
        // Regroup services by their individual dates (fixes old proposals with incorrect grouping)
        // First, collect all services and map them with correct dates
        const allServicesForLocation: any[] = [];

        Object.entries(locationData).forEach(([structureDate, dateData]: [string, any]) => {
          const fallbackDate = normalizeDate(structureDate);

          dateData.services?.forEach((service: any) => {
            // Use the service's own date if it has one, otherwise use the structure date
            const serviceDate = service.date ? normalizeDate(service.date) || fallbackDate : fallbackDate;

            const mappedService = {
              ...service,
              date: serviceDate
            };

            // Ensure classLength and mindfulnessType are synced for mindfulness services.
            // ADMIN-EDIT-WINS: when a catalog id is present we only FILL IN
            // missing fields from the catalog — we never overwrite values
            // the admin (or the picker handler) has already set. This lets
            // admins edit fixedPrice / classLength on a service-by-service
            // basis without recalc resetting them to catalog defaults. Only
            // the picker handler explicitly applies catalog values; the
            // recalc engine treats stored values as authoritative.
            if (mappedService.serviceType === 'mindfulness') {
              const catalog = mappedService.mindfulnessServiceId
                ? MINDFULNESS_CATALOG_BY_ID[mappedService.mindfulnessServiceId]
                : undefined;
              if (catalog) {
                if (mappedService.classLength == null) {
                  mappedService.classLength = catalog.classLength;
                }
                if (mappedService.mindfulnessType == null) {
                  mappedService.mindfulnessType = catalog.mindfulnessType;
                }
                if (mappedService.fixedPrice == null) {
                  mappedService.fixedPrice = catalog.fixedPrice;
                }
              } else {
                // Legacy fallback for proposals created before the shared
                // catalog existed. Same as the original sync logic.
                let targetClassLength = 45;
                let targetFixedPrice = 1375;
                let targetMindfulnessType = 'intro';

                if (mappedService.mindfulnessType === 'drop-in') {
                  targetClassLength = 30;
                  targetFixedPrice = 1250;
                  targetMindfulnessType = 'drop-in';
                } else if (mappedService.mindfulnessType === 'mindful-movement') {
                  targetClassLength = 60;
                  targetFixedPrice = 1500;
                  targetMindfulnessType = 'mindful-movement';
                } else if (mappedService.mindfulnessType === 'intro') {
                  targetClassLength = 45;
                  targetFixedPrice = 1375;
                  targetMindfulnessType = 'intro';
                } else if (mappedService.classLength) {
                  if (mappedService.classLength === 30) {
                    targetClassLength = 30;
                    targetFixedPrice = 1250;
                    targetMindfulnessType = 'drop-in';
                  } else if (mappedService.classLength === 60) {
                    targetClassLength = 60;
                    targetFixedPrice = 1500;
                    targetMindfulnessType = 'mindful-movement';
                  } else {
                    targetClassLength = 45;
                    targetFixedPrice = 1375;
                    targetMindfulnessType = 'intro';
                  }
                }

                mappedService.classLength = targetClassLength;
                mappedService.mindfulnessType = targetMindfulnessType;
                mappedService.fixedPrice = targetFixedPrice;
              }
            }

            // Sound bath / yoga: same ADMIN-EDIT-WINS fill from their catalogs.
            if (mappedService.serviceType === 'sound-bath') {
              const entry = mappedService.soundBathServiceId
                ? SOUND_BATH_CATALOG_BY_ID[mappedService.soundBathServiceId]
                : undefined;
              if (entry) {
                if (mappedService.classLength == null) mappedService.classLength = entry.classLength;
                if (mappedService.fixedPrice == null) mappedService.fixedPrice = entry.fixedPrice;
              }
            } else if (mappedService.serviceType === 'yoga') {
              const entry = mappedService.yogaServiceId
                ? YOGA_CATALOG_BY_ID[mappedService.yogaServiceId]
                : undefined;
              if (entry) {
                if (mappedService.classLength == null) mappedService.classLength = entry.classLength;
                if (mappedService.fixedPrice == null) mappedService.fixedPrice = entry.fixedPrice;
              }
            } else if (isMovementServiceType(mappedService.serviceType)) {
              // 2026 movement & sound flat-class services — same ADMIN-EDIT-WINS
              // fill from movementCatalog (scoped by serviceType + id).
              const entry = resolveMovementEntry({
                serviceType: mappedService.serviceType,
                movementServiceId: mappedService.movementServiceId,
                classLength: mappedService.classLength,
              });
              if (entry) {
                if (mappedService.movementServiceId == null) mappedService.movementServiceId = entry.id;
                if (mappedService.classLength == null) mappedService.classLength = entry.classLength;
                if (mappedService.fixedPrice == null) mappedService.fixedPrice = entry.fixedPrice;
              }
            }

            allServicesForLocation.push(mappedService);
          });
        });

        // Now group services by their actual dates
        allServicesForLocation.forEach((service: any) => {
          const serviceDate = service.date;
          if (!serviceDate) return;

          if (!transformedServices[location][serviceDate]) {
            transformedServices[location][serviceDate] = {
              services: [],
              totalCost: 0,
              totalAppointments: 0
            };
          }

          transformedServices[location][serviceDate].services.push(service);
        });
      }
    });
    
    updatedData.services = transformedServices;
  }

  // Process each location
  Object.entries(updatedData.services || {}).forEach(([location, dates]) => {
    // Sort dates within each location
    const sortedDates = Object.entries(dates)
      .sort(([dateA], [dateB]) => {
        // Handle TBD dates - put them at the end
        const aIsTBD = dateA === 'TBD' || dateA.startsWith('TBD-');
        const bIsTBD = dateB === 'TBD' || dateB.startsWith('TBD-');
        if (aIsTBD && bIsTBD) return 0;
        if (aIsTBD) return 1;
        if (bIsTBD) return -1;
        
        // Sort actual dates normally
        return new Date(dateA).getTime() - new Date(dateB).getTime();
      })
      .reduce((acc, [date, data]) => ({
        ...acc,
        [date]: {
          ...data,
          services: [...(data as any).services]
        }
      }), {});

    updatedData.services[location] = sortedDates;

    // Process each date
    Object.entries(sortedDates).forEach(([date, dayData]) => {
      let dayTotalCost = 0;
      let dayTotalAppointments = 0;
      let dayTotalProRevenue = 0;

      (dayData as any).services.forEach((service: any) => {
        // Ensure classLength and mindfulnessType are synced for mindfulness services.
        // ADMIN-EDIT-WINS: when a catalog id is present we only FILL IN
        // missing fields — never overwrite values the admin or picker
        // handler has already set. The picker handler is responsible for
        // applying full catalog entries on intentional changes; recalc
        // just preserves what's stored.
        if (service.serviceType === 'mindfulness') {
          const catalog = service.mindfulnessServiceId
            ? MINDFULNESS_CATALOG_BY_ID[service.mindfulnessServiceId]
            : undefined;
          if (catalog) {
            if ((service as any).classLength == null) {
              (service as any).classLength = catalog.classLength;
            }
            if ((service as any).mindfulnessType == null) {
              (service as any).mindfulnessType = catalog.mindfulnessType;
            }
            if ((service as any).fixedPrice == null) {
              (service as any).fixedPrice = catalog.fixedPrice;
            }
          } else {
            // Legacy fallback for proposals created before the shared
            // catalog existed. Same as the original sync logic.
            let targetClassLength = 45;
            let targetFixedPrice = 1375;
            let targetMindfulnessType = 'intro';

            if (service.mindfulnessType === 'drop-in') {
              targetClassLength = 30;
              targetFixedPrice = 1250;
              targetMindfulnessType = 'drop-in';
            } else if (service.mindfulnessType === 'mindful-movement') {
              targetClassLength = 60;
              targetFixedPrice = 1500;
              targetMindfulnessType = 'mindful-movement';
            } else if (service.mindfulnessType === 'intro') {
              targetClassLength = 45;
              targetFixedPrice = 1375;
              targetMindfulnessType = 'intro';
            } else if (service.classLength) {
              if (service.classLength === 30) {
                targetClassLength = 30;
                targetFixedPrice = 1250;
                targetMindfulnessType = 'drop-in';
              } else if (service.classLength === 60) {
                targetClassLength = 60;
                targetFixedPrice = 1500;
                targetMindfulnessType = 'mindful-movement';
              } else {
                targetClassLength = 45;
                targetFixedPrice = 1375;
                targetMindfulnessType = 'intro';
              }
            }

            (service as any).classLength = targetClassLength;
            (service as any).mindfulnessType = targetMindfulnessType;
            (service as any).fixedPrice = targetFixedPrice;
          }
        }
        
        let { totalAppointments, serviceCost, proRevenue: baseProRevenue } = calculateServiceResults(service);

        (service as any).totalAppointments = totalAppointments;
        (service as any).serviceCost = serviceCost;
        // Keep service.date as-is - don't overwrite with structure date
        
        // Handle pricing options if they exist
        if (service.pricingOptions && service.pricingOptions.length > 0) {
          // Recalculate each pricing option to ensure they're up to date.
          // SERVICE-LEVEL DISCOUNT WINS: per-option discounts were a footgun
          // — options stored discountPercent: 0 at generation time, which
          // "won" against admin's later service-level edit and silently
          // erased the discount. Now we always force the service value
          // onto every option, so admin can change service.discountPercent
          // at any time and every option re-prices on the next recalc.
          const effectiveDiscount = service.discountPercent || 0;
          service.pricingOptions = service.pricingOptions.map((option: any) => {
            const optionService = { ...service };
            // Use option-specific values if they exist, otherwise use service values
            if (option.totalHours !== undefined) optionService.totalHours = option.totalHours;
            if (option.hourlyRate !== undefined) optionService.hourlyRate = option.hourlyRate;
            if (option.numPros !== undefined) optionService.numPros = option.numPros;
            // Flat-price group sessions (mindfulness / sound bath / yoga /
            // movement) cost fixedPrice, not hours × rate. Without these two
            // every option would re-price to the BASE service's fixedPrice on
            // the next recalc — silently erasing per-option prices on save and
            // on the client viewer.
            if (option.fixedPrice !== undefined) optionService.fixedPrice = option.fixedPrice;
            if (option.classLength !== undefined) optionService.classLength = option.classLength;
            optionService.discountPercent = effectiveDiscount;

            const { totalAppointments, serviceCost, proRevenue: optionProRevenue, originalPrice } = calculateServiceResults(optionService);
            return {
              ...option,
              totalAppointments,
              serviceCost,
              originalPrice: originalPrice || option.originalPrice,
              discountPercent: effectiveDiscount,
              proRevenue: optionProRevenue
            };
          });

          // Use selected option's cost if available.
          // CRITICAL: do NOT copy selectedOption.discountPercent back onto
          // the service. Service is the source of truth; the loop above
          // already forced options to mirror it. Copying back would just
          // reintroduce the original silently-erase-the-discount bug.
          const selectedOption = service.pricingOptions[service.selectedOption || 0];
          if (selectedOption) {
            (service as any).serviceCost = selectedOption.serviceCost;
            (service as any).totalAppointments = selectedOption.totalAppointments;
            // DO NOT copy totalHours/numPros/hourlyRate — they are option-specific
            // and copying them contaminates the base service for future recalculations
            // Use the selected option's proRevenue
            dayTotalProRevenue += selectedOption.proRevenue || baseProRevenue;
          } else {
            dayTotalProRevenue += baseProRevenue;
          }
        } else {
          // No pricing options, use the calculated proRevenue
          dayTotalProRevenue += baseProRevenue;
        }
        
        dayTotalCost += (service as any).serviceCost;
        // Only add numeric appointments, skip 'unlimited'
        if (typeof (service as any).totalAppointments === 'number') {
          dayTotalAppointments += (service as any).totalAppointments;
        }
        // proRevenue is already added in the pricing options logic above
      });

      updatedData.services[location][date].totalCost = Number(dayTotalCost.toFixed(2));
      updatedData.services[location][date].totalAppointments = dayTotalAppointments;

      updatedData.summary.totalAppointments += dayTotalAppointments;
      updatedData.summary.totalEventCost += dayTotalCost;
      updatedData.summary.totalProRevenue += dayTotalProRevenue;
    });
  });

  // Update eventDates array to match all service dates
  const allDates = new Set<string>();
  Object.values(updatedData.services || {}).forEach((locationData: any) => {
    Object.keys(locationData).forEach(date => allDates.add(date));
  });
  updatedData.eventDates = Array.from(allDates).sort((a, b) => {
    // Handle TBD dates - put them at the end
    const aIsTBD = a === 'TBD' || a.startsWith('TBD-');
    const bIsTBD = b === 'TBD' || b.startsWith('TBD-');
    if (aIsTBD && bIsTBD) return 0;
    if (aIsTBD) return 1;
    if (bIsTBD) return -1;

    // Sort actual dates normally
    return new Date(a).getTime() - new Date(b).getTime();
  });

  // Add custom line items to the total (before gratuity)
  if (customLineItems && customLineItems.length > 0) {
    const customLineItemsTotal = customLineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
    updatedData.summary.totalEventCost = Number((updatedData.summary.totalEventCost + customLineItemsTotal).toFixed(2));
  }
  updatedData.customLineItems = customLineItems;

  // Calculate gratuity if specified
  let gratuityAmount = 0;
  const subtotalBeforeGratuity = updatedData.summary.totalEventCost;
  
  if (updatedData.gratuityType && updatedData.gratuityValue) {
    if (updatedData.gratuityType === 'percentage') {
      gratuityAmount = subtotalBeforeGratuity * (updatedData.gratuityValue / 100);
    } else if (updatedData.gratuityType === 'dollar') {
      gratuityAmount = updatedData.gratuityValue;
    }
    gratuityAmount = Number(gratuityAmount.toFixed(2));
    updatedData.summary.totalEventCost = Number((subtotalBeforeGratuity + gratuityAmount).toFixed(2));
  }
  
  updatedData.summary.gratuityAmount = gratuityAmount;
  updatedData.summary.subtotalBeforeGratuity = subtotalBeforeGratuity;

  // Calculate net profit based on subtotal (before gratuity) - gratuity doesn't affect profit
  const netProfitBeforeGratuity = subtotalBeforeGratuity - updatedData.summary.totalProRevenue;
  updatedData.summary.netProfit = Number(netProfitBeforeGratuity.toFixed(2));
  
  // Profit margin should be calculated based on subtotal (before gratuity), not total (after gratuity)
  updatedData.summary.profitMargin = subtotalBeforeGratuity > 0 
    ? Number(((netProfitBeforeGratuity / subtotalBeforeGratuity) * 100).toFixed(2))
    : 0;

  // Preserve gratuity fields in the returned data
  if (gratuityType) updatedData.gratuityType = gratuityType;
  if (gratuityValue !== null) updatedData.gratuityValue = gratuityValue;

  // Auto-recurring: Apply recurring discount when 4+ unique dates exist
  // Only apply if no services are already manually marked as recurring
  const uniqueDateCount = updatedData.eventDates.filter(d => d !== 'TBD').length;
  let hasManualRecurring = false;

  // Check if any service is already marked as recurring
  Object.values(updatedData.services || {}).forEach((locationData: any) => {
    Object.values(locationData || {}).forEach((dateData: any) => {
      (dateData.services || []).forEach((service: any) => {
        if (service.isRecurring && service.recurringFrequency) {
          hasManualRecurring = true;
        }
      });
    });
  });

  // Check if auto-recurring is explicitly set (from ProposalViewer edit)
  // If isAutoRecurring is explicitly false, user has disabled it - don't auto-calculate
  const isExplicitlyDisabled = updatedData.isAutoRecurring === false && updatedData.autoRecurringDiscount === undefined;
  const hasManualAutoRecurring = updatedData.isAutoRecurring === true && updatedData.autoRecurringDiscount !== undefined;

  // Determine auto-recurring discount:
  // 1. If explicitly disabled, don't apply
  // 2. If manually set to a specific value, use that
  // 3. Otherwise, calculate from date count (if 4+ dates and no service-level recurring)
  let autoRecurringDiscount: number | undefined;

  if (isExplicitlyDisabled) {
    // User explicitly turned off recurring discount
    autoRecurringDiscount = undefined;
  } else if (hasManualAutoRecurring) {
    // Use manually set value
    autoRecurringDiscount = updatedData.autoRecurringDiscount;
  } else if (!hasManualRecurring && summaryShape(updatedData.services, updatedData.eventType).multiDay) {
    // A conference or multi-day event gets no automatic discount: it is
    // priced at the conference rate instead (utils/conferenceRate, Will
    // 2026-11-02). Its days are one event, so the date count below doesn't
    // apply either. Staff can still set a discount in the editor.
    autoRecurringDiscount = undefined;
  } else if (uniqueDateCount >= 4 && !hasManualRecurring) {
    // Auto-calculate: 10% for 4-8 dates, 15% for 9+ dates
    autoRecurringDiscount = uniqueDateCount >= 9 ? 15 : 10;
  }

  // Apply auto-recurring if applicable
  if (autoRecurringDiscount && autoRecurringDiscount > 0 && !hasManualRecurring) {
    const discountMultiplier = autoRecurringDiscount / 100;
    const originalSubtotalBeforeGratuity = subtotalBeforeGratuity;
    let totalSavings = 0;
    let newTotalProRevenue = 0;

    // Apply per-service discounts with headshot-specific logic
    Object.entries(updatedData.services || {}).forEach(([location, locationData]: [string, any]) => {
      Object.entries(locationData || {}).forEach(([date, dayData]: [string, any]) => {
        let discountedDayCost = 0;
        let dayProRevenue = 0;

        (dayData.services || []).forEach((service: any) => {
          // Store original cost before auto-recurring discount
          service.originalServiceCost = service.serviceCost;

          if (service.serviceType === 'headshot') {
            // For headshots: only discount photographer hourly, NOT retouching
            // Derive photographer cost from existing serviceCost (not base params)
            // because pricing options may override totalHours/numPros
            const retouchingTotal = retouchedPortraits(service, service.totalAppointments) * (service.retouchingCost || 0);
            const photographerCost = service.serviceCost - retouchingTotal;
            const discountedPhotographerCost = photographerCost * (1 - discountMultiplier);
            service.serviceCost = Number((discountedPhotographerCost + retouchingTotal).toFixed(2));
            service.discountedProHourly = Number(((service.proHourly || 0) * (1 - discountMultiplier)).toFixed(2));
            // Recalculate proRevenue on discounted cost (80/20 split)
            const newProRevenue = Number((service.serviceCost * 0.80).toFixed(2));
            dayProRevenue += newProRevenue;
          } else {
            // For all other services: discount the full service cost
            service.serviceCost = Number((service.originalServiceCost * (1 - discountMultiplier)).toFixed(2));
            // Pro revenue stays the same for non-headshot services (based on proHourly, not affected by client rate)
            dayProRevenue += service.proRevenue || 0;
          }

          totalSavings += service.originalServiceCost - service.serviceCost;
          discountedDayCost += service.serviceCost;
        });

        // Store original and update with discounted day totals
        dayData.originalTotalCost = dayData.totalCost;
        dayData.totalCost = Number(discountedDayCost.toFixed(2));
        newTotalProRevenue += dayProRevenue;
      });
    });

    const autoRecurringSavings = Number(totalSavings.toFixed(2));
    const discountedSubtotal = Number((originalSubtotalBeforeGratuity - autoRecurringSavings).toFixed(2));

    // Recalculate gratuity based on discounted subtotal
    let newGratuityAmount = 0;
    if (updatedData.gratuityType && updatedData.gratuityValue) {
      if (updatedData.gratuityType === 'percentage') {
        newGratuityAmount = discountedSubtotal * (updatedData.gratuityValue / 100);
      } else if (updatedData.gratuityType === 'dollar') {
        newGratuityAmount = updatedData.gratuityValue;
      }
      newGratuityAmount = Number(newGratuityAmount.toFixed(2));
    }

    // Update totals with discount applied
    updatedData.summary.subtotalBeforeGratuity = discountedSubtotal;
    updatedData.summary.gratuityAmount = newGratuityAmount;
    updatedData.summary.totalEventCost = Number((discountedSubtotal + newGratuityAmount).toFixed(2));
    updatedData.summary.totalProRevenue = Number(newTotalProRevenue.toFixed(2));

    // Store originals for display (line-through)
    updatedData.summary.originalSubtotalBeforeGratuity = originalSubtotalBeforeGratuity;
    updatedData.summary.originalTotalEventCost = Number((originalSubtotalBeforeGratuity + gratuityAmount).toFixed(2));

    // Recalculate profit margin based on discounted amounts
    const newNetProfit = discountedSubtotal - updatedData.summary.totalProRevenue;
    updatedData.summary.netProfit = Number(newNetProfit.toFixed(2));
    updatedData.summary.profitMargin = discountedSubtotal > 0
      ? Number(((newNetProfit / discountedSubtotal) * 100).toFixed(2))
      : 0;

    // Store auto-recurring info
    updatedData.isAutoRecurring = true;
    updatedData.autoRecurringDiscount = autoRecurringDiscount;
    updatedData.autoRecurringSavings = autoRecurringSavings;
  } else {
    // Clear auto-recurring flags if not applicable
    updatedData.isAutoRecurring = false;
    updatedData.autoRecurringDiscount = undefined;
    updatedData.autoRecurringSavings = undefined;

    // Clear per-service discount data
    Object.values(updatedData.services || {}).forEach((locationData: any) => {
      Object.values(locationData || {}).forEach((dayData: any) => {
        delete (dayData as any).originalTotalCost;
        (dayData.services || []).forEach((service: any) => {
          delete service.originalServiceCost;
          delete service.discountedProHourly;
        });
      });
    });
  }


  applyHolidayCombo(updatedData);
  // Combine and save (lib/combine-and-save.js): only a proposal that carries
  // data.combineAndSave, so one made before the offer prices as it did.
  // The same call as pricing-engine.js, so the two engines cannot differ.
  applyCombineAndSave(updatedData, {
    multiDay: summaryShape(updatedData.services, updatedData.eventType).multiDay,
  });

  return updatedData;
};

/**
 * Holiday packages: combine-and-save, 10% of each visit with two or more
 * services (netlify/functions/lib/holiday-packages.js). Not baked into the
 * service prices like the volume discount: the client viewer recomputes it as
 * services are switched on and off, so services keep their full price and the
 * saving is a summary line. Mirrors applyHolidayCombo in pricing-engine.js.
 */
const applyHolidayCombo = (data: ProposalData) => {
  const summary: any = data.summary;
  delete summary.holidayDiscountPercent;
  delete summary.holidayDiscountAmount;
  if (!holidayComboActive(data)) return;
  const visits: { serviceTypes: string[]; subtotal: number }[] = [];
  Object.values(data.services || {}).forEach((byDate: any) => {
    Object.values(byDate || {}).forEach((day: any) => {
      const services = day?.services || [];
      visits.push({
        serviceTypes: services.map((s: any) => s.serviceType),
        subtotal: services.reduce((a: number, s: any) => a + (Number(s.serviceCost) || 0), 0),
      });
    });
  });
  const percent = (data as any).holidayPackage?.combinePercent ?? COMBINE_PCT;
  const savings = holidayComboSavings(visits, percent);
  if (!(savings > 0)) return;

  const before = summary.subtotalBeforeGratuity;
  const discounted = Number((before - savings).toFixed(2));
  let gratuityAmount = 0;
  if (data.gratuityType === 'percentage' && data.gratuityValue) {
    gratuityAmount = Number((discounted * (data.gratuityValue / 100)).toFixed(2));
  } else if (data.gratuityType === 'dollar' && data.gratuityValue) {
    gratuityAmount = data.gratuityValue;
  }
  summary.holidayDiscountPercent = percent;
  summary.holidayDiscountAmount = savings;
  summary.originalSubtotalBeforeGratuity = before;
  summary.subtotalBeforeGratuity = discounted;
  summary.gratuityAmount = gratuityAmount;
  summary.totalEventCost = Number((discounted + gratuityAmount).toFixed(2));
  summary.netProfit = Number((discounted - summary.totalProRevenue).toFixed(2));
  summary.profitMargin = discounted > 0 ? Number(((summary.netProfit / discounted) * 100).toFixed(2)) : 0;
};
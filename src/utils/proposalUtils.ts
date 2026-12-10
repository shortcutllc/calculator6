import type { Proposal } from '../types/proposal';

/**
 * Extract unique service types from a proposal's nested services structure.
 * Iterates through all locations → dates → services to collect unique types.
 */
export function getServiceTypesFromProposal(proposal: Proposal): string[] {
  const types = new Set<string>();
  const services = proposal.data.services;
  for (const location of Object.values(services)) {
    for (const dateData of Object.values(location)) {
      if (dateData.services) {
        for (const service of dateData.services) {
          if (service.serviceType) types.add(service.serviceType);
        }
      }
    }
  }
  return Array.from(types);
}

// formatServiceType and formatDateAmerican live in the shared client email
// templates (2026-12-10), so Pro's build_client_email words things the same way.
export { formatServiceType, formatDateAmerican } from '../../netlify/functions/lib/client-email-templates.js';

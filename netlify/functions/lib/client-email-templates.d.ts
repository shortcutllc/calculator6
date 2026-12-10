// Types for client-email-templates.js (shared by the Client Email Creator and
// Pro's build_client_email tool).
import type {
  EmailType,
  KeyInfoTemplateData,
  PostCallTemplateData,
  ServiceVariant,
  WorkhumanDirection,
  WorkhumanOutreachTemplateData,
} from '../../../src/types/clientEmail';

/** Enough of a proposal to detect its email type and service. */
interface ProposalLike {
  status?: string;
  data: { services: Record<string, Record<string, { services?: Array<{ serviceType?: string }> }>> };
}

export function generatePostCallEmail(data: PostCallTemplateData): string;
export function generateKeyInfoEmail(data: KeyInfoTemplateData, variant: ServiceVariant): string;
export function getEmployeeBlurb(variant: ServiceVariant, data: KeyInfoTemplateData): string;
export function getSpacePrepInstructions(variant: ServiceVariant): string;
export function generateWorkhumanOutreachEmail(data: WorkhumanOutreachTemplateData): string;
export function getWorkhumanSubject(direction: WorkhumanDirection): string;
export function detectServiceVariant(proposal: ProposalLike): ServiceVariant;
export function detectEmailType(proposal: ProposalLike): EmailType;
export function getDefaultSubject(emailType: EmailType, variant: ServiceVariant, companyName: string, direction?: WorkhumanDirection): string;
export function formatServiceType(type: string): string;
export function formatDateAmerican(raw: string): string;

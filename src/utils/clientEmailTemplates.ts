// The client email templates live in netlify/functions/lib/client-email-templates.js
// (2026-12-10), so the Client Email Creator and Pro's build_client_email tool make
// the same email. Edit them there.
export {
  generatePostCallEmail,
  generateKeyInfoEmail,
  getEmployeeBlurb,
  getSpacePrepInstructions,
  generateWorkhumanOutreachEmail,
  getWorkhumanSubject,
  detectServiceVariant,
  detectEmailType,
  getDefaultSubject,
} from '../../netlify/functions/lib/client-email-templates.js';

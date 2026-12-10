/**
 * The client email templates (post-call, key info, Workhuman outreach), shared
 * by the staff Client Email Creator (src/utils/clientEmailTemplates.ts
 * re-exports these) and Pro's build_client_email tool (lib/client-emails.js),
 * so the email Pro drafts in Gmail is the one the creator makes, formatting
 * and all. Moved here from clientEmailTemplates.ts unchanged on 2026-12-10.
 * Types: client-email-templates.d.ts.
 */
// ─── Shortcut brand color ─────────────────────────────────────
const BRAND = '#09364f';
const BRAND_LIGHT = '#e8f4f8';

// ─── Post-Call Email ──────────────────────────────────────────

export function generatePostCallEmail(data) {
  const { contactName, companyName, eventType, proposalLink, testSignupLink } = data;

  let html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.8;color:#333;">`;

  html += `<p>Hi ${contactName || '[Name]'},</p>`;

  html += `<p>It was such a pleasure speaking with you! Thank you again for taking the time to share more about <b>${companyName || '[Company]'}</b> and what you're envisioning for the team. We're truly excited about the opportunity to host a <b>${eventType || '[Type of Event]'}</b> for the ${companyName || '[Company]'} team!</p>`;

  // ── Event Details ──
  html += sectionHeading('Event Details');
  html += `<ul style="margin:0 0 16px 0;padding-left:20px;">`;
  html += `<li style="margin-bottom:10px;">The proposal includes multiple size options and is fully customizable, so you can easily adjust the event length and number of Pros to best fit your needs. You can review and edit everything here: ${proposalLink ? `<a href="${proposalLink}" style="color:${BRAND};font-weight:600;">View Your Proposal</a>` : '<span style="color:#999;">[Proposal Link]</span>'}</li>`;
  html += `<li style="margin-bottom:10px;">I've also included a link to a test event so you can experience our seamless booking technology from the employee perspective: ${testSignupLink ? `<a href="${testSignupLink}" style="color:${BRAND};font-weight:600;">Try the Demo</a>` : '<span style="color:#999;">[Test Link]</span>'}</li>`;
  html += `</ul>`;

  html += `<p>Our goal is to be the easiest vendor to work with, so please don't hesitate to reach out if you have any questions.</p>`;

  html += signature();
  html += `</div>`;
  return html;
}

// ─── Key Info Email ───────────────────────────────────────────

export function generateKeyInfoEmail(data, variant) {
  const { contactName, managerPageLink, proInfo, invoiceLink, paymentDueDate, qrCodeSignLink } = data;

  let html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.8;color:#333;">`;

  html += `<p>Hi ${contactName || '[Name]'},</p>`;

  // ── Booking Link & Blurb ──
  html += sectionHeading('Booking Link & How to Promote the Event');
  html += `<p style="margin:0 0 8px 0;">Below is a helpful blurb to share with the employees to promote the event:</p>`;
  html += getEmployeeBlurb(variant, data);

  // ── QR Code Signage ──
  if (qrCodeSignLink) {
    html += sectionHeading('Display Event Signage');
    html += `<p style="margin:0 0 16px 0;">Attached is the collateral you can share digitally or print and display around the space to promote the event. You can also access and download the signage here: <a href="${qrCodeSignLink}" style="color:${BRAND};font-weight:600;">View Signage</a></p>`;
  }

  // ── Space Prep ──
  html += sectionHeading('Prepare the Space');
  html += `<p style="margin:0 0 8px 0;">We kindly ask that you prepare the following ahead of the event:</p>`;
  html += getSpacePrepInstructions(variant);

  // ── Track Signups ──
  html += sectionHeading('Track Signups & More');
  html += `<p style="margin:0 0 16px 0;">Here is the link to your manager page where you can track sign-ups and view the waitlist: ${managerPageLink ? `<a href="${managerPageLink}" style="color:${BRAND};font-weight:600;">Open Manager Page</a>` : '<span style="color:#999;">[Manager Page Link]</span>'}</p>`;

  // ── Pro Info ──
  html += sectionHeading('The Shortcut Team');
  if (proInfo && proInfo.length > 0 && proInfo.some(p => p.name)) {
    html += `<p style="margin:0 0 8px 0;">Below is the information of our Pros attending the event:</p>`;
    html += `<ul style="margin:0 0 16px 0;padding-left:20px;">`;
    for (const pro of proInfo) {
      if (pro.name) {
        html += `<li style="margin-bottom:4px;"><b>${pro.name}</b>${pro.type ? ` — ${pro.type}` : ''}</li>`;
      }
    }
    html += `</ul>`;
  } else {
    html += `<p style="margin:0 0 8px 0;">Below is the information of our ${getProTypeLabel(variant)} Pros attending the event:</p>`;
    html += `<p style="margin:0 0 16px 0;color:#999;font-style:italic;">[Pro information to be added]</p>`;
  }

  // ── Invoice ──
  html += sectionHeading('Event Invoice');
  html += `<p style="margin:0 0 8px 0;">I've attached the event invoice`;
  if (invoiceLink) {
    html += ` and here is a link to the <a href="${invoiceLink}" style="color:${BRAND};font-weight:600;">online payment page</a>`;
  }
  html += `. The invoice is due by <b>${paymentDueDate || '[Date]'}</b> and payment can be submitted via credit card or ACH.</p>`;
  html += `<p style="margin:0 0 16px 0;">Gratuity is not included, and is completely optional should you wish to add it for our Pros!</p>`;

  html += `<p>Please don't hesitate to reach out with any questions.</p>`;
  html += signature();
  html += `</div>`;
  return html;
}

// ─── Shared Helpers ───────────────────────────────────────────

function sectionHeading(text) {
  return `<p style="margin:24px 0 8px 0;font-size:15px;font-weight:700;color:${BRAND};border-bottom:2px solid ${BRAND_LIGHT};padding-bottom:4px;">${text}</p>`;
}

function signature() {
  return `<p style="margin-top:24px;">Best,<br/><b>Jaimie Pritchard</b><br/><span style="color:#666;">Head of Operations, Shortcut</span></p>`;
}

// ─── Variant-Specific Content ─────────────────────────────────

function getProTypeLabel(variant) {
  switch (variant) {
    case 'massage': return 'massage';
    case 'hair': return 'hair & styling';
    case 'nails': return 'manicure';
    default: return '';
  }
}

export function getEmployeeBlurb(variant, data) {
  const { eventDate, bookingLink } = data;
  const date = eventDate || '[Date]';
  // Booking link is shown as full URL (not hyperlinked) so employees can copy/paste it
  const link = bookingLink || '[Booking Link]';

  let serviceDesc;
  let extra = '';

  switch (variant) {
    case 'massage':
      serviceDesc = `relaxing ${data.eventType || 'chair massage'} services`;
      break;
    case 'hair':
      serviceDesc = 'hair and styling services';
      break;
    case 'nails':
      serviceDesc = 'manicure services';
      extra = `\n\nWe kindly ask that you remove gel polish before your appointment. The Shortcut Team can remove regular polish!`;
      break;
    default:
      serviceDesc = `${data.eventType || 'wellness'} services`;
      break;
  }

  let html = `<div style="margin:8px 0 16px 0;padding:12px 16px;border-left:4px solid ${BRAND};background:${BRAND_LIGHT};border-radius:0 6px 6px 0;">`;
  html += `<p style="margin:0;font-style:italic;">"We're excited to invite you to a special event on <b>${date}</b>. The Shortcut Team will be at our office to offer ${serviceDesc}! Book your appointment using this signup link: <b>${link}</b>.${extra ? `<br/><br/>${extra}` : ''}"</p>`;
  html += `</div>`;
  return html;
}

export function getSpacePrepInstructions(variant) {
  let items;

  switch (variant) {
    case 'nails':
      items = [
        'Please ensure our Pros are near an electrical outlet for their UV lamps and aromatherapy machines.',
        'Please ensure our Pros have a table and two chairs for the manicure services.',
        'Please ensure our Pros have a small trash can for any waste.',
        'Please allow our Pros 20 minutes to set up and break down the space.',
      ];
      break;
    case 'massage':
      items = [
        'Please ensure our Pros are near an electrical outlet for their aromatherapy machines.',
        'Please ensure our Pros have a table for their supplies and a trash can for any waste.',
        'Please allow our Pros 20 minutes to set up and break down the space.',
      ];
      break;
    case 'hair':
      items = [
        'Please ensure our Pros are near an electrical outlet for their styling tools and aromatherapy machines.',
        'Please ensure our Pros have a table for their supplies and a trash can for any waste.',
        'Please allow our Pros 20 minutes to set up and break down the space.',
      ];
      break;
    default:
      items = [
        'Please ensure our Pros are near an electrical outlet for their aromatherapy machines.',
        'Please ensure our Pros have a table for their supplies and a trash can for any waste.',
        'Please allow our Pros 20 minutes to set up and break down the space.',
      ];
      break;
  }

  let html = `<ul style="margin:0 0 16px 0;padding-left:20px;">`;
  for (const item of items) {
    html += `<li style="margin-bottom:6px;">${item}</li>`;
  }
  html += '</ul>';
  return html;
}

// ─── Workhuman Pre-Event Outreach ─────────────────────────────

export function generateWorkhumanOutreachEmail(data) {
  const { contactName, companyName, bookingLink, direction } = data;
  const name = contactName || '[First Name]';
  const company = companyName || '[Company]';
  const link = bookingLink || 'https://proposals.getshortcut.co/workhuman/recharge';

  let html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.7;color:#333;max-width:560px;">`;

  if (direction === 'safe') {
    html += `<p style="margin:0 0 14px 0;">Hi ${name},</p>`;
    html += `<p style="margin:0 0 14px 0;">Will Newton, Shortcut. We bring chair massage and wellness programming into offices.</p>`;
    html += `<p style="margin:0 0 14px 0;">We're running a Recharge Lounge at Workhuman in the Gratitude Garden. 15-minute massage sessions between keynotes. We're opening booking to all conference attendees closer to the event, but I wanted to give you first access before that goes out.</p>`;
    html += `<p style="margin:0 0 14px 0;">Book a slot and I'll meet you there 10 minutes before or after your session. No extra calendar hold. Just a quick conversation about what wellness looks like at ${company} while you're already in the Garden.</p>`;
    html += `<p style="margin:0 0 20px 0;"><a href="${link}" style="display:inline-block;padding:10px 24px;background:${BRAND};color:#fff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">Book before general access</a></p>`;
    html += `<p style="margin:0 0 4px 0;">Will Newton</p>`;
    html += `<p style="margin:0;color:#666;">Shortcut | getshortcut.co</p>`;
  } else if (direction === 'medium') {
    html += `<p style="margin:0 0 14px 0;">${name},</p>`;
    html += `<p style="margin:0 0 14px 0;">Will Newton, Shortcut. We do in-office wellness. Massage, headshots, grooming. One vendor, no hassle.</p>`;
    html += `<p style="margin:0 0 14px 0;">We're running a Recharge Lounge at Workhuman. 15-minute chair massages in the Gratitude Garden. Booking opens to all 3,000+ attendees closer to the event. This is early access.</p>`;
    html += `<p style="margin:0 0 14px 0;">Grab a slot and I'll meet you right before or after your session. 10 minutes to swap notes on what wellness could look like at ${company}. No separate meeting, no extra calendar block.</p>`;
    html += `<p style="margin:0 0 20px 0;"><a href="${link}" style="display:inline-block;padding:10px 24px;background:${BRAND};color:#fff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">Book your spot before everyone else</a></p>`;
    html += `<p style="margin:0;color:#666;">Will</p>`;
  } else {
    // brave
    html += `<p style="margin:0 0 14px 0;">${name},</p>`;
    html += `<p style="margin:0 0 14px 0;">Will Newton, Shortcut. We bring massage and wellness into offices. That's the whole pitch.</p>`;
    html += `<p style="margin:0 0 14px 0;">We're running a recharge lounge at Workhuman. 15-minute chair massages, Gratitude Garden. Booking goes out to the full conference soon. You're getting early access.</p>`;
    html += `<p style="margin:0 0 14px 0;">Book a slot. I'll meet you 10 minutes before or after. One conversation about how ${company} handles wellness, no extra time out of your day.</p>`;
    html += `<p style="margin:0 0 20px 0;"><a href="${link}" style="display:inline-block;padding:10px 24px;background:${BRAND};color:#fff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">Get early access</a></p>`;
    html += `<p style="margin:0;color:#666;">Will</p>`;
  }

  html += `</div>`;
  return html;
}

export function getWorkhumanSubject(direction) {
  switch (direction) {
    case 'safe': return 'Early access: Recharge Lounge at Workhuman';
    case 'medium': return "You're getting this before 3,000 people";
    case 'brave': return '10 minutes of your time, 15 on your shoulders';
  }
}

// ─── Auto-Detection Helpers ───────────────────────────────────

export function detectServiceVariant(proposal) {
  const services = proposal.data.services;
  const typeCounts = {};

  for (const location of Object.values(services)) {
    for (const dateData of Object.values(location)) {
      if (dateData.services) {
        for (const service of dateData.services) {
          const st = service.serviceType || 'generic';
          typeCounts[st] = (typeCounts[st] || 0) + 1;
        }
      }
    }
  }

  let dominant = 'generic';
  let maxCount = 0;
  for (const [type, count] of Object.entries(typeCounts)) {
    if (count > maxCount) {
      maxCount = count;
      dominant = type;
    }
  }

  if (dominant.includes('massage') || dominant === 'chair') return 'massage';
  if (dominant.includes('hair') || dominant.includes('grooming') || dominant === 'blowout') return 'hair';
  if (dominant.includes('nail') || dominant.includes('manicure')) return 'nails';
  return 'generic';
}

export function detectEmailType(proposal) {
  if (proposal.status === 'approved') return 'key-info';
  return 'post-call';
}

export function getDefaultSubject(emailType, variant, companyName, direction) {
  if (emailType === 'workhuman-outreach') {
    return getWorkhumanSubject(direction || 'medium');
  }
  const company = companyName || '[Company]';
  if (emailType === 'post-call') {
    return `Great speaking with you! — ${company} x Shortcut`;
  }
  const serviceLabel = variant === 'massage' ? 'Massage' : variant === 'hair' ? 'Hair & Styling' : variant === 'nails' ? 'Manicure' : 'Wellness';
  return `${company} x Shortcut — ${serviceLabel} Event Details`;
}

// ─── Shared With proposalUtils ────────────────────────────────
// Moved from src/utils/proposalUtils.ts (which re-exports them) on 2026-12-10,
// so the email Pro builds names the service and date the way the creator does.

/** Map a proposal service type code to a human-readable display name. */
export function formatServiceType(type) {
  const map = {
    'massage': 'Chair Massage',
    'chair': 'Chair Massage',
    'table-massage': 'Table Massage',
    'headshots': 'Corporate Headshots',
    'nails': 'Manicure',
    'nails-hand-massage': 'Nails & Hand Massage',
    'hair': 'Hair & Styling',
    'beard-trim': 'Beard Trims',
    'color-analysis': 'Color Analysis',
    'blowout': 'Blowout & Styling',
    'grooming': 'Grooming',
    'facials': 'Facials',
    'mindfulness': 'Mindfulness',
    'mindfulness-cle': 'CLE Mindfulness',
  };
  return map[type] || type.charAt(0).toUpperCase() + type.slice(1).replace(/-/g, ' ');
}

/**
 * Format a date string to American readable format.
 * Handles ISO dates like "2026-02-18" and already-formatted strings.
 */
export function formatDateAmerican(raw) {
  if (!raw) return raw;
  // If it looks like an ISO date (YYYY-MM-DD), parse and format it
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    // Parse as local date (not UTC) to avoid off-by-one day issues
    const [, year, month, day] = isoMatch;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
  return raw;
}

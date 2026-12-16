export type EmailTemplateKey =
  | 'WELCOME'
  | 'VIEWING_CONFIRMED'
  | 'LEASE_READY'
  | 'PAYMENT_RECEIVED'
  | 'HOST_ARRIVED'
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET';

export type EmailTemplateCategory =
  | 'ONBOARDING'
  | 'VIEWINGS'
  | 'LEASING'
  | 'PAYMENTS'
  | 'SECURITY';

export type SmtpCategory =
  | 'PASSWORD_RESET'
  | 'EMAIL_VERIFICATION'
  | 'TEST_EMAIL'
  | 'SYSTEM_ALERT'
  | 'VIEWING_NOTICE'
  | 'WELCOME'
  | 'LEASE_READY'
  | 'PAYMENT_RECEIVED'
  | 'HOST_ARRIVED';

export interface TemplateVariableSpec {
  key: string;
  label: string;
  example: string;
}

export interface EmailTemplateRecord {
  key: EmailTemplateKey;
  name: string;
  description: string;
  category: EmailTemplateCategory;
  smtpCategory: SmtpCategory;
  subject: string;
  htmlBody: string;
  textBody: string;
  availableVariables: TemplateVariableSpec[];
  sampleData: Record<string, string>;
  version: number;
  isCustomized: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface RenderedEmailTemplate {
  key: EmailTemplateKey;
  subject: string;
  html: string;
  text: string;
  smtpCategory: SmtpCategory;
  usedVariables: Record<string, string>;
}

const VALID_TEMPLATE_KEYS: ReadonlySet<EmailTemplateKey> = new Set([
  'WELCOME',
  'VIEWING_CONFIRMED',
  'LEASE_READY',
  'PAYMENT_RECEIVED',
  'HOST_ARRIVED',
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET',
]);

export function isValidEmailTemplateKey(value: string): value is EmailTemplateKey {
  return VALID_TEMPLATE_KEYS.has(value as EmailTemplateKey);
}

function sanitizeHeaderValue(value: string): string {
  return String(value ?? '').replace(/[\r\n\0]+/g, ' ').trim();
}

function sanitizePlainTextValue(value: string): string {
  return String(value ?? '').replace(/\0/g, '').trim();
}

export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DEFAULT_TEMPLATES: Record<EmailTemplateKey, EmailTemplateRecord> = {
  WELCOME: {
    key: 'WELCOME',
    name: 'Welcome',
    description: 'Sent automatically once a new user verifies their email and activates their Roomee portal.',
    category: 'ONBOARDING',
    smtpCategory: 'WELCOME',
    subject: 'Welcome to Roomee, {{fullName}} — Your {{portalRole}} Portal Is Ready',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;padding:28px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;">Roomee Platform</p>
  <h2 style="margin:0 0 14px;font-size:22px;color:#0f172a;">Welcome aboard, {{fullName}}</h2>
  <p style="margin:0 0 14px;line-height:1.6;color:#334155;">Your email is verified and your <strong>{{portalRole}}</strong> account is now active. You can browse verified listings, coordinate instant viewings, and manage leases securely.</p>
  <div style="margin:18px 0;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <p style="margin:0 0 4px;font-size:12px;color:#64748b;">Assigned Portal</p>
    <p style="margin:0;font-size:14px;font-weight:700;color:#0f172a;">{{portalRole}}</p>
  </div>
  <p style="margin:24px 0;">
    <a href="{{portalUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">Open Your Portal</a>
  </p>
  <p style="margin:0;font-size:12px;color:#64748b;">Need help getting started? Reply to our support desk anytime at support@roomee.co.ke.</p>
</div>`,
    textBody: `Welcome to Roomee, {{fullName}}!

Your email is verified and your {{portalRole}} account is now active.

Open your portal:
{{portalUrl}}

Need help? Contact support@roomee.co.ke.`,
    availableVariables: [
      { key: 'fullName', label: 'Recipient Name', example: 'Amina Wanjiku' },
      { key: 'portalRole', label: 'Portal Role', example: 'HUNTER' },
      { key: 'portalUrl', label: 'Portal URL', example: 'https://roomee.co.ke/portal' },
    ],
    sampleData: {
      fullName: 'Amina Wanjiku',
      portalRole: 'HUNTER',
      portalUrl: 'https://roomee.co.ke/portal',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  VIEWING_CONFIRMED: {
    key: 'VIEWING_CONFIRMED',
    name: 'Viewing Confirmed',
    description: 'Sent to hunters when a scheduled or instant property viewing slot is confirmed with a caretaker/host.',
    category: 'VIEWINGS',
    smtpCategory: 'VIEWING_NOTICE',
    subject: 'Viewing Confirmed: {{propertyName}} on {{viewingDate}} at {{viewingTime}}',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;padding:28px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;">Viewing Itinerary</p>
  <h2 style="margin:0 0 12px;font-size:21px;color:#0f172a;">Your Property Viewing Is Confirmed</h2>
  <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi {{fullName}}, your viewing slot for <strong>{{propertyName}}</strong> has been locked in with our verified caretaker.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Property</td><td style="padding:10px 14px;font-size:13px;font-weight:700;color:#0f172a;border-bottom:1px solid #e2e8f0;">{{propertyName}} ({{propertyLocation}})</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Date & Time</td><td style="padding:10px 14px;font-size:13px;font-weight:700;color:#0f172a;border-bottom:1px solid #e2e8f0;">{{viewingDate}} · {{viewingTime}}</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Assigned Host</td><td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">{{hostName}} ({{hostPhone}})</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;">Booking Reference</td><td style="padding:10px 14px;font-size:13px;font-family:monospace;color:#0f766e;">{{bookingRef}}</td></tr>
  </table>
  <p style="margin:22px 0;">
    <a href="{{viewingUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">View Booking Pass</a>
  </p>
  <p style="margin:0;font-size:12px;color:#64748b;">Please arrive 5 minutes early and carry a valid national ID for estate security check-in.</p>
</div>`,
    textBody: `Viewing Confirmed: {{propertyName}}

Hi {{fullName}},
Your property viewing slot is confirmed:
- Property: {{propertyName}} ({{propertyLocation}})
- Date & Time: {{viewingDate}} at {{viewingTime}}
- Assigned Host: {{hostName}} ({{hostPhone}})
- Reference: {{bookingRef}}

Manage your viewing pass:
{{viewingUrl}}`,
    availableVariables: [
      { key: 'fullName', label: 'Hunter Name', example: 'Brian Otieno' },
      { key: 'propertyName', label: 'Property Name', example: 'Kilimani Skyline Studios' },
      { key: 'propertyLocation', label: 'Location', example: 'Kilimani, Nairobi' },
      { key: 'viewingDate', label: 'Viewing Date', example: '2026-11-24' },
      { key: 'viewingTime', label: 'Viewing Time', example: '11:00 AM EAT' },
      { key: 'hostName', label: 'Caretaker / Host', example: 'Kelvin Mwangi' },
      { key: 'hostPhone', label: 'Host Phone', example: '+254 712 345 678' },
      { key: 'bookingRef', label: 'Booking Ref', example: 'VW-88412' },
      { key: 'viewingUrl', label: 'Pass Link', example: 'https://roomee.co.ke/viewings/VW-88412' },
    ],
    sampleData: {
      fullName: 'Brian Otieno',
      propertyName: 'Kilimani Skyline Studios',
      propertyLocation: 'Kilimani, Nairobi',
      viewingDate: '2026-11-24',
      viewingTime: '11:00 AM EAT',
      hostName: 'Kelvin Mwangi',
      hostPhone: '+254 712 345 678',
      bookingRef: 'VW-88412',
      viewingUrl: 'https://roomee.co.ke/viewings/VW-88412',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  LEASE_READY: {
    key: 'LEASE_READY',
    name: 'Lease Ready',
    description: 'Sent when a digital tenancy agreement is prepared and waiting for tenant review and e-signature.',
    category: 'LEASING',
    smtpCategory: 'LEASE_READY',
    subject: 'Lease Agreement Ready to Sign — {{propertyName}} (Unit {{unitNumber}})',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;padding:28px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0f766e;">Digital Leasing</p>
  <h2 style="margin:0 0 12px;font-size:21px;color:#0f172a;">Your Lease Agreement Is Ready</h2>
  <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi {{fullName}}, <strong>{{landlordName}}</strong> has issued your digital lease agreement for <strong>{{propertyName}}, Unit {{unitNumber}}</strong>.</p>
  <div style="margin:16px 0;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <p style="margin:0 0 6px;font-size:13px;color:#334155;"><strong>Lease ID:</strong> <span style="font-family:monospace;">{{leaseId}}</span></p>
    <p style="margin:0 0 6px;font-size:13px;color:#334155;"><strong>Monthly Rent:</strong> {{monthlyRent}}</p>
    <p style="margin:0;font-size:13px;color:#334155;"><strong>Move-in Date:</strong> {{moveInDate}}</p>
  </div>
  <p style="margin:24px 0;">
    <a href="{{leaseUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">Review & Sign Lease</a>
  </p>
  <p style="margin:0;font-size:12px;color:#64748b;">Your unit reservation remains protected while this agreement is pending signature.</p>
</div>`,
    textBody: `Your Lease Agreement Is Ready

Hi {{fullName}},
{{landlordName}} has prepared your lease for {{propertyName}} (Unit {{unitNumber}}).
- Lease ID: {{leaseId}}
- Monthly Rent: {{monthlyRent}}
- Move-in Date: {{moveInDate}}

Review and sign securely:
{{leaseUrl}}`,
    availableVariables: [
      { key: 'fullName', label: 'Tenant Name', example: 'Faith Mutua' },
      { key: 'landlordName', label: 'Landlord / Manager', example: 'Savannah Homes Ltd' },
      { key: 'propertyName', label: 'Property Name', example: 'Westlands Terrace Apartments' },
      { key: 'unitNumber', label: 'Unit Number', example: 'B-402' },
      { key: 'leaseId', label: 'Lease ID', example: 'LSE-2026-091' },
      { key: 'monthlyRent', label: 'Monthly Rent', example: 'KES 48,000' },
      { key: 'moveInDate', label: 'Move-in Date', example: '2026-12-01' },
      { key: 'leaseUrl', label: 'Lease Signing URL', example: 'https://roomee.co.ke/leases/LSE-2026-091' },
    ],
    sampleData: {
      fullName: 'Faith Mutua',
      landlordName: 'Savannah Homes Ltd',
      propertyName: 'Westlands Terrace Apartments',
      unitNumber: 'B-402',
      leaseId: 'LSE-2026-091',
      monthlyRent: 'KES 48,000',
      moveInDate: '2026-12-01',
      leaseUrl: 'https://roomee.co.ke/leases/LSE-2026-091',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  PAYMENT_RECEIVED: {
    key: 'PAYMENT_RECEIVED',
    name: 'Payment Received',
    description: 'Sent upon verified settlement of rent, holding deposit, or viewing fee payments.',
    category: 'PAYMENTS',
    smtpCategory: 'PAYMENT_RECEIVED',
    subject: 'Payment Receipt {{receiptCode}} — {{amountPaid}} Confirmed',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;padding:28px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#047857;">Payment Confirmed</p>
  <h2 style="margin:0 0 12px;font-size:21px;color:#0f172a;">Thank You, {{fullName}} — Payment Received</h2>
  <p style="margin:0 0 16px;line-height:1.6;color:#334155;">We have received and reconciled your payment for <strong>{{paymentPurpose}}</strong> on <strong>{{propertyName}}</strong>.</p>
  <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Amount Settled</td><td style="padding:10px 14px;font-size:14px;font-weight:700;color:#047857;border-bottom:1px solid #e2e8f0;">{{amountPaid}}</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Receipt Code</td><td style="padding:10px 14px;font-size:13px;font-family:monospace;color:#0f172a;border-bottom:1px solid #e2e8f0;">{{receiptCode}}</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Channel</td><td style="padding:10px 14px;font-size:13px;color:#0f172a;border-bottom:1px solid #e2e8f0;">{{paymentMethod}}</td></tr>
    <tr><td style="padding:10px 14px;font-size:12px;color:#64748b;">Processed At (UTC)</td><td style="padding:10px 14px;font-size:13px;color:#0f172a;">{{paidAt}}</td></tr>
  </table>
  <p style="margin:22px 0;">
    <a href="{{receiptUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">Download Official Receipt</a>
  </p>
  <p style="margin:0;font-size:12px;color:#64748b;">This transaction is recorded on the Roomee escrow ledger.</p>
</div>`,
    textBody: `Payment Receipt Confirmed ({{receiptCode}})

Hi {{fullName}},
Your payment for {{paymentPurpose}} ({{propertyName}}) has been settled:
- Amount: {{amountPaid}}
- Receipt Code: {{receiptCode}}
- Channel: {{paymentMethod}}
- Processed At: {{paidAt}}

Download receipt:
{{receiptUrl}}`,
    availableVariables: [
      { key: 'fullName', label: 'Payer Name', example: 'Samuel Kamau' },
      { key: 'amountPaid', label: 'Amount Paid', example: 'KES 48,000' },
      { key: 'receiptCode', label: 'Receipt Code', example: 'MPESA-UK92X18L' },
      { key: 'paymentPurpose', label: 'Purpose', example: 'Monthly Rent & Holding Escrow' },
      { key: 'propertyName', label: 'Property Name', example: 'Riverside Lofts Unit 12A' },
      { key: 'paymentMethod', label: 'Payment Channel', example: 'M-Pesa STK Push' },
      { key: 'paidAt', label: 'Timestamp', example: '2026-11-22 14:32 UTC' },
      { key: 'receiptUrl', label: 'Receipt Link', example: 'https://roomee.co.ke/receipts/MPESA-UK92X18L' },
    ],
    sampleData: {
      fullName: 'Samuel Kamau',
      amountPaid: 'KES 48,000',
      receiptCode: 'MPESA-UK92X18L',
      paymentPurpose: 'Monthly Rent & Holding Escrow',
      propertyName: 'Riverside Lofts Unit 12A',
      paymentMethod: 'M-Pesa STK Push',
      paidAt: '2026-11-22 14:32 UTC',
      receiptUrl: 'https://roomee.co.ke/receipts/MPESA-UK92X18L',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  HOST_ARRIVED: {
    key: 'HOST_ARRIVED',
    name: 'Host Arrived',
    description: 'Triggered when the dispatched caretaker or viewing host checks in on-site at the property.',
    category: 'VIEWINGS',
    smtpCategory: 'HOST_ARRIVED',
    subject: '{{hostName}} Has Arrived at {{propertyName}} — PIN: {{checkInPin}}',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;padding:28px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0284c7;">Live Viewing Dispatch</p>
  <h2 style="margin:0 0 12px;font-size:21px;color:#0f172a;">Your Host Has Arrived On-Site</h2>
  <p style="margin:0 0 16px;line-height:1.6;color:#334155;">Hi {{fullName}}, your Roomee host <strong>{{hostName}}</strong> has checked in at <strong>{{propertyName}}</strong> and is waiting at <strong>{{meetingPoint}}</strong>.</p>
  <div style="margin:18px 0;padding:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;text-align:center;">
    <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0369a1;">Viewing Verification PIN</p>
    <p style="margin:0;font-size:28px;font-weight:700;font-family:monospace;letter-spacing:0.16em;color:#0f172a;">{{checkInPin}}</p>
  </div>
  <p style="margin:0 0 18px;font-size:13px;color:#334155;"><strong>Host Contact:</strong> {{hostPhone}}</p>
  <p style="margin:0;font-size:12px;color:#64748b;">Share the PIN above with {{hostName}} in person to start your verified walkthrough and unlock escrow protection.</p>
</div>`,
    textBody: `Your Host Has Arrived at {{propertyName}}

Hi {{fullName}},
{{hostName}} is on-site at {{propertyName}} ({{meetingPoint}}).
- Host Contact: {{hostPhone}}
- Check-in Verification PIN: {{checkInPin}}

Share this PIN in person to begin your verified walkthrough.`,
    availableVariables: [
      { key: 'fullName', label: 'Hunter Name', example: 'Grace Njeri' },
      { key: 'hostName', label: 'Host Name', example: 'Daniel Kiprop' },
      { key: 'hostPhone', label: 'Host Phone', example: '+254 720 998 112' },
      { key: 'propertyName', label: 'Property Name', example: 'Kileleshwa Garden Suites' },
      { key: 'meetingPoint', label: 'Meeting Point', example: 'Main Security Gate B' },
      { key: 'checkInPin', label: 'Check-In PIN', example: '4928' },
    ],
    sampleData: {
      fullName: 'Grace Njeri',
      hostName: 'Daniel Kiprop',
      hostPhone: '+254 720 998 112',
      propertyName: 'Kileleshwa Garden Suites',
      meetingPoint: 'Main Security Gate B',
      checkInPin: '4928',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  EMAIL_VERIFICATION: {
    key: 'EMAIL_VERIFICATION',
    name: 'Email Verification',
    description: 'Security activation link and single-use code sent immediately after account registration.',
    category: 'SECURITY',
    smtpCategory: 'EMAIL_VERIFICATION',
    subject: 'Verify your email for your Roomee {{role}} portal',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <h2 style="margin:0 0 12px;color:#0f766e;">Verify Your Roomee Email Address</h2>
  <p style="margin:0 0 12px;">Hi {{fullName}},</p>
  <p style="margin:0 0 16px;">Thanks for registering for the <strong>{{role}}</strong> portal on Roomee. Before you can sign in to your portal, please confirm your email address using the button below.</p>
  <p style="margin:24px 0;">
    <a href="{{verifyUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">Verify Email Address</a>
  </p>
  <div style="margin:18px 0;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
    <p style="margin:0 0 6px;font-size:12px;color:#475569;font-weight:600;">Manual Verification Code (if button does not open):</p>
    <code style="font-family:monospace;font-size:12px;color:#0f172a;word-break:break-all;">{{rawToken}}</code>
  </div>
  <p style="font-size:12px;color:#64748b;margin:0;">This single-use verification link expires in <strong>{{ttlLabel}}</strong>. If you did not create a Roomee account, you can safely ignore this email.</p>
</div>`,
    textBody: `Hi {{fullName}},

Confirm your email address for your Roomee {{role}} portal before signing in:
{{verifyUrl}}

Or enter this verification code on the Verify Email screen:
{{rawToken}}

Expires in {{ttlLabel}}.`,
    availableVariables: [
      { key: 'fullName', label: 'User Name', example: 'Esther Achieng' },
      { key: 'role', label: 'Portal Role', example: 'LANDLORD' },
      { key: 'verifyUrl', label: 'Verification URL', example: 'https://roomee.co.ke/?verifyEmailToken=sample_token' },
      { key: 'rawToken', label: 'Manual Code', example: 'rm_verify_9f82a10c4b' },
      { key: 'ttlLabel', label: 'Expiration Window', example: '15 minutes' },
    ],
    sampleData: {
      fullName: 'Esther Achieng',
      role: 'LANDLORD',
      verifyUrl: 'https://roomee.co.ke/?verifyEmailToken=rm_verify_sample_token',
      rawToken: 'rm_verify_9f82a10c4b',
      ttlLabel: '15 minutes',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },

  PASSWORD_RESET: {
    key: 'PASSWORD_RESET',
    name: 'Password Reset',
    description: 'Single-use password recovery email dispatched via Forgot Password.',
    category: 'SECURITY',
    smtpCategory: 'PASSWORD_RESET',
    subject: 'Reset your Roomee {{role}} portal password',
    htmlBody: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <h2 style="margin:0 0 12px;color:#0f766e;">Roomee Password Reset Request</h2>
  <p style="margin:0 0 12px;">Hi {{fullName}},</p>
  <p style="margin:0 0 16px;">We received a request to reset the password for your <strong>{{role}}</strong> portal account. This link expires in <strong>15 minutes</strong> and works once.</p>
  <p style="margin:24px 0;">
    <a href="{{resetUrl}}" style="background:#0f766e;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;display:inline-block;">Reset Portal Password</a>
  </p>
  <p style="font-size:12px;color:#64748b;margin:0;">If you did not request this reset, you can safely ignore this email.</p>
</div>`,
    textBody: `Hi {{fullName}},

Reset your Roomee {{role}} portal password within 15 minutes:
{{resetUrl}}

If you did not request this, ignore this email.`,
    availableVariables: [
      { key: 'fullName', label: 'User Name', example: 'Peter Njoroge' },
      { key: 'role', label: 'Portal Role', example: 'TENANT' },
      { key: 'resetUrl', label: 'Reset Link URL', example: 'https://roomee.co.ke/?resetToken=sample_reset_token' },
    ],
    sampleData: {
      fullName: 'Peter Njoroge',
      role: 'TENANT',
      resetUrl: 'https://roomee.co.ke/?resetToken=sample_reset_token',
    },
    version: 1,
    isCustomized: false,
    updatedAt: null,
    updatedBy: null,
  },
};

function cloneTemplate(tpl: EmailTemplateRecord): EmailTemplateRecord {
  return {
    ...tpl,
    availableVariables: tpl.availableVariables.map((v) => ({ ...v })),
    sampleData: { ...tpl.sampleData },
  };
}

class EmailTemplateService {
  private templates: Map<EmailTemplateKey, EmailTemplateRecord> = new Map();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    for (const key of Object.keys(DEFAULT_TEMPLATES) as EmailTemplateKey[]) {
      this.templates.set(key, cloneTemplate(DEFAULT_TEMPLATES[key]));
    }
  }

  listTemplates(): EmailTemplateRecord[] {
    const order: EmailTemplateKey[] = [
      'WELCOME',
      'VIEWING_CONFIRMED',
      'LEASE_READY',
      'PAYMENT_RECEIVED',
      'HOST_ARRIVED',
      'EMAIL_VERIFICATION',
      'PASSWORD_RESET',
    ];
    return order.map((key) => cloneTemplate(this.templates.get(key)!));
  }

  getTemplate(key: EmailTemplateKey): EmailTemplateRecord {
    const found = this.templates.get(key);
    if (!found) {
      const err: any = new Error(`Email template '${key}' was not found.`);
      err.statusCode = 404;
      throw err;
    }
    return cloneTemplate(found);
  }

  updateTemplate(
    key: EmailTemplateKey,
    patch: { subject?: unknown; htmlBody?: unknown; textBody?: unknown },
    actorName: string
  ): EmailTemplateRecord {
    const existing = this.templates.get(key);
    if (!existing) {
      const err: any = new Error(`Email template '${key}' was not found.`);
      err.statusCode = 404;
      throw err;
    }

    const nextSubject = sanitizeHeaderValue(
      typeof patch.subject === 'string' ? patch.subject : existing.subject
    );
    const nextHtml =
      typeof patch.htmlBody === 'string' ? patch.htmlBody.trim() : existing.htmlBody;
    const nextText =
      typeof patch.textBody === 'string' ? patch.textBody.trim() : existing.textBody;

    if (!nextSubject || nextSubject.length > 200) {
      const err: any = new Error('Email subject is required and must be 200 characters or fewer.');
      err.statusCode = 400;
      throw err;
    }
    if (!nextHtml || nextHtml.length > 100_000) {
      const err: any = new Error('HTML template body is required and must be under 100 KB.');
      err.statusCode = 400;
      throw err;
    }
    if (!nextText || nextText.length > 50_000) {
      const err: any = new Error('Plaintext template body is required and must be under 50 KB.');
      err.statusCode = 400;
      throw err;
    }

    const updated: EmailTemplateRecord = {
      ...existing,
      subject: nextSubject,
      htmlBody: nextHtml,
      textBody: nextText,
      version: existing.version + 1,
      isCustomized: true,
      updatedAt: new Date().toISOString(),
      updatedBy: sanitizeHeaderValue(actorName) || 'SUPER_ADMIN',
    };

    this.templates.set(key, updated);
    return cloneTemplate(updated);
  }

  resetTemplate(key: EmailTemplateKey, actorName: string): EmailTemplateRecord {
    const existing = this.templates.get(key);
    const factory = DEFAULT_TEMPLATES[key];
    if (!existing || !factory) {
      const err: any = new Error(`Email template '${key}' was not found.`);
      err.statusCode = 404;
      throw err;
    }

    const restored: EmailTemplateRecord = {
      ...cloneTemplate(factory),
      version: existing.version + 1,
      isCustomized: false,
      updatedAt: new Date().toISOString(),
      updatedBy: `${sanitizeHeaderValue(actorName) || 'SUPER_ADMIN'} (reset)`,
    };

    this.templates.set(key, restored);
    return cloneTemplate(restored);
  }

  renderTemplate(
    key: EmailTemplateKey,
    variables: Record<string, unknown> = {},
    options: {
      useSampleFallback?: boolean;
      overrideDraft?: { subject?: string; htmlBody?: string; textBody?: string };
    } = {}
  ): RenderedEmailTemplate {
    const tpl = this.getTemplate(key);
    const useSampleFallback = options.useSampleFallback ?? false;

    const mergedRawVars: Record<string, string> = {};
    const keys = new Set([
      ...Object.keys(tpl.sampleData),
      ...Object.keys(variables || {}),
    ]);
    for (const varKey of keys) {
      const provided = variables?.[varKey];
      if (provided !== undefined && provided !== null && String(provided).length > 0) {
        mergedRawVars[varKey] = String(provided);
      } else if (useSampleFallback && tpl.sampleData[varKey] !== undefined) {
        mergedRawVars[varKey] = tpl.sampleData[varKey];
      } else {
        mergedRawVars[varKey] = '';
      }
    }

    const rawSubject =
      typeof options.overrideDraft?.subject === 'string' && options.overrideDraft.subject.trim()
        ? options.overrideDraft.subject
        : tpl.subject;
    const rawHtml =
      typeof options.overrideDraft?.htmlBody === 'string' && options.overrideDraft.htmlBody.trim()
        ? options.overrideDraft.htmlBody
        : tpl.htmlBody;
    const rawText =
      typeof options.overrideDraft?.textBody === 'string' && options.overrideDraft.textBody.trim()
        ? options.overrideDraft.textBody
        : tpl.textBody;

    const tokenPattern = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

    const renderedSubject = sanitizeHeaderValue(
      rawSubject.replace(tokenPattern, (_, varName: string) =>
        sanitizeHeaderValue(mergedRawVars[varName] ?? '')
      )
    );

    const renderedHtml = rawHtml.replace(tokenPattern, (_, varName: string) =>
      escapeHtml(mergedRawVars[varName] ?? '')
    );

    const renderedText = rawText.replace(tokenPattern, (_, varName: string) =>
      sanitizePlainTextValue(mergedRawVars[varName] ?? '')
    );

    return {
      key,
      subject: renderedSubject,
      html: renderedHtml,
      text: renderedText,
      smtpCategory: tpl.smtpCategory,
      usedVariables: mergedRawVars,
    };
  }
}

export const emailTemplateService = new EmailTemplateService();

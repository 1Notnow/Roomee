import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  BlogCoverTone,
  BlogPageConfig,
  BlogPostItem,
  CmsAdminState,
  CmsPageKey,
  CmsPublicPayload,
  ContactChannelItem,
  ContactChannelType,
  ContactFaqItem,
  ContactInquiry,
  ContactInquiryStatus,
  ContactPageConfig,
  LegalDocumentConfig,
  LegalSectionItem,
  RefundPageConfig,
  RefundRequestCategory,
  RefundRequestItem,
  RefundRequestRail,
  RefundRequestStatus,
} from '../types/cms.ts';

class CmsValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'CmsValidationError';
    this.statusCode = statusCode;
  }
}

const STORE_FILE = path.join(os.tmpdir(), 'roomee-cms-store-v1.json');
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+0-9()\s-]{6,24}$/;
const VALID_CHANNEL_TYPES = new Set<ContactChannelType>(['email', 'phone', 'address', 'hours', 'link']);
const VALID_COVER_TONES = new Set<BlogCoverTone>(['teal', 'slate', 'amber', 'emerald']);
const VALID_INQUIRY_STATUS = new Set<ContactInquiryStatus>(['NEW', 'IN_PROGRESS', 'RESOLVED']);
const VALID_REFUND_STATUS = new Set<RefundRequestStatus>([
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'SETTLED',
  'DECLINED',
]);
const VALID_REFUND_CATEGORY = new Set<RefundRequestCategory>([
  'VIEWING_FEE',
  'BNB_BOOKING',
  'HOLDING_DEPOSIT',
  'SECURITY_DEPOSIT',
  'DUPLICATE_CHARGE',
]);
const VALID_REFUND_RAIL = new Set<RefundRequestRail>([
  'mpesa',
  'payhero',
  'paystack',
  'dpopay',
  'bank',
]);

function sanitizePlainText(value: unknown, maxLen = 240): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultilineText(value: unknown, maxLen = 4000): string {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeSafeUrl(value: unknown): string {
  const raw = String(value ?? '').trim().slice(0, 500);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return base || `post-${Date.now().toString(36)}`;
}

function cloneDefaultState(): CmsAdminState {
  const now = new Date().toISOString();

  const contact: ContactPageConfig = {
    enabled: true,
    headline: 'Talk to Roomee Support & Operations',
    subtitle:
      'Questions about an instant property tour, 24-hour escrow hold, landlord onboarding, or account verification? Reach our Nairobi team directly.',
    supportEmail: 'support@roomee.co.ke',
    supportPhone: '+254 709 884 000',
    officeAddress: '9th Floor, Delta Corner Tower, Westlands, Nairobi, Kenya',
    officeHours: 'Mon–Sat · 07:30 – 21:00 EAT (24/7 Emergency Tour Safety Line)',
    formTitle: 'Send Us a Direct Message',
    formSubmitLabel: 'Send Message',
    channels: [
      {
        id: 'ch_hunter_desk',
        label: 'Hunter & Viewing Desk',
        value: 'support@roomee.co.ke',
        detail: 'Instant tours, refunds & holding deposit escrow support',
        channelType: 'email',
        enabled: true,
      },
      {
        id: 'ch_safety_line',
        label: '24/7 Tour Safety & Dispatch',
        value: '+254 709 884 000',
        detail: 'Direct line to Nairobi Operations & Smart-Lock concierge',
        channelType: 'phone',
        enabled: true,
      },
      {
        id: 'ch_landlord_partners',
        label: 'Landlord & Agency Partnerships',
        value: 'partners@roomee.co.ke',
        detail: 'Portfolio onboarding, KYC verification & automated payouts',
        channelType: 'email',
        enabled: true,
      },
      {
        id: 'ch_hq_office',
        label: 'Nairobi Operations Hub',
        value: 'Delta Corner Tower, Westlands',
        detail: 'Walk-in document & agency verification by appointment',
        channelType: 'address',
        enabled: true,
      },
    ],
    faqs: [
      {
        id: 'faq_escrow_hold',
        question: 'How does the 24-hour exclusive holding deposit work?',
        answer:
          'When you lock a vacant apartment, your deposit sits in protected Kenyan Shillings (KSh) escrow for 24 hours. The listing pauses for other hunters while you finalize your inspection and lease.',
        enabled: true,
      },
      {
        id: 'faq_verify_host',
        question: 'Are caretakers and landlords verified before tours?',
        answer:
          'Yes. Every landlord, agent, and roaming host passes Kenyan National ID or business KYC checks before publishing units or receiving viewing dispatches.',
        enabled: true,
      },
      {
        id: 'faq_refunds',
        question: 'What happens if a unit fails inspection or differs from photos?',
        answer:
          'Report the mismatch inside your viewing checklist before lease confirmation and your holding deposit is released back to your M-PESA or card automatically.',
        enabled: true,
      },
    ],
    updatedAt: now,
  };

  const blog: BlogPageConfig = {
    enabled: true,
    headline: 'Roomee Housing Journal',
    subtitle:
      'Neighborhood rental benchmarks, tenancy safety guides, and transparent housing updates across Nairobi and major Kenyan towns.',
    posts: [
      {
        id: 'post_westlands_kilimani_guide',
        title: 'Nairobi Rental Benchmarks 2026: Westlands, Kilimani & Parklands',
        slug: 'nairobi-rental-benchmarks-2026',
        category: 'Market Insights',
        authorName: 'Amina Wanjiku',
        authorRole: 'Head of Marketplace Research',
        summary:
          'Comparing typical studio and one-bedroom rents, service charges, water backup standards, and commute walkability across Nairobi’s busiest corridors.',
        paragraphs: [
          'Renters across Nairobi continue to prioritize reliable borehole or council water backup, fiber internet readiness, and transparent service-charge breakdowns over headline rent alone.',
          'In Westlands and along Mpaka Road, newly renovated one-bedroom apartments average between KSh 38,000 and KSh 55,000 depending on elevator access, backup power, and proximity to Expressway exits.',
          'Kilimani and Kileleshwa remain popular with remote professionals seeking quieter streets and generous floor plans, while Parklands offers strong value within walking distance of major medical centers and universities.',
        ],
        readTimeMinutes: 4,
        publishedAt: '2026-11-28',
        coverTone: 'teal',
        featured: true,
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'post_escrow_deposit_safety',
        title: 'How Protected Holding Escrow Eliminates Informal Viewing Fees',
        slug: 'protected-holding-escrow-eliminates-informal-fees',
        category: 'Trust & Safety',
        authorName: 'David Ochieng',
        authorRole: 'Trust & Escrow Lead',
        summary:
          'Why paying cash directly to unverified brokers puts hunters at risk—and how traceable M-PESA escrow protects both tenants and legitimate landlords.',
        paragraphs: [
          'For years, house hunters have faced double-booked apartments and non-refundable informal viewing cash requests. Roomee replaces guesswork with traceable receipts and timestamped unit locks.',
          'Whenever you reserve an apartment through the platform, competitors cannot book or leapfrog the unit during the 24-hour confirmation window, giving you calm breathing room to inspect utility meters and lease terms.',
          'Landlords also benefit from pre-verified hunter profiles and guaranteed earnest intent before handing over move-in smart-lock access codes.',
        ],
        readTimeMinutes: 3,
        publishedAt: '2026-11-19',
        coverTone: 'emerald',
        featured: false,
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'post_inspection_checklist',
        title: '7 Things to Check During a 15-Minute Instant Apartment Tour',
        slug: '7-things-to-check-during-instant-apartment-tour',
        category: 'Hunter Guides',
        authorName: 'Grace Muthoni',
        authorRole: 'Field Concierge Operations',
        summary:
          'A practical walkthrough checklist covering water pressure, prepaid Kenya Power tokens, cellular signal, and security gate hours before signing.',
        paragraphs: [
          'Before locking any unit, test kitchen and bathroom tap pressure simultaneously to confirm pump stability on upper floors.',
          'Ask your attending caretaker to point out the unit’s dedicated KPLC prepaid meter number and confirm whether garbage collection and common lighting are bundled into monthly rent.',
          'Finally, verify biometric or guard-desk visitor sign-in procedures and check mobile data reception inside the bedroom.',
        ],
        readTimeMinutes: 5,
        publishedAt: '2026-11-08',
        coverTone: 'amber',
        featured: false,
        enabled: true,
        updatedAt: now,
      },
    ],
    updatedAt: now,
  };

  const terms: LegalDocumentConfig = {
    enabled: true,
    title: 'Terms & Conditions',
    subtitle: 'Marketplace, instant viewing, escrow reservation, and smart-lock access terms.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'By creating an account or booking a viewing on Roomee, you agree to comply with the operating terms below governing property discovery, escrow reservations, and digital tenancy services.',
    sections: [
      {
        id: 'terms_sec_1',
        title: '1. On-Demand Marketplace & Instant Viewings',
        body: 'Roomee facilitates instant on-demand property tours by connecting prospective tenants (Hunters) with verified property hosts, caretakers, and licensed agents. By requesting an instant viewing, you agree to arrive at the designated property within the estimated arrival window and adhere to building visitor policies.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'terms_sec_2',
        title: '2. 24-Hour Exclusive Reservation & Escrow',
        body: 'When you lock a property on Roomee, your holding deposit is held securely in Kenyan Shillings (KSh) escrow. The unit is paused from competing searches for the designated reservation window during which you retain transparent inspection and cancellation rights.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'terms_sec_3',
        title: '3. Digital Smart Lock Access & Concierge Passes',
        body: 'Smart lock passcodes, QR property passes, and temporary access credentials issued via Roomee are strictly personal and non-transferable. You agree not to share digital keys with unauthorized third parties prior to the official commencement of tenancy.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'terms_sec_4',
        title: '4. Kenyan Telecommunications & Payment Compliance',
        body: 'Transactions initiated through Safaricom M-PESA, debit/credit cards, or verified local bank integrations comply with the National Payment System Act of Kenya and Central Bank of Kenya financial consumer directives.',
        enabled: true,
        updatedAt: now,
      },
    ],
    updatedAt: now,
  };

  const privacy: LegalDocumentConfig = {
    enabled: true,
    title: 'Privacy Policy',
    subtitle: 'How Roomee collects, protects, and minimizes personal and location data.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'Roomee is committed to transparent, lawful handling of personal information in accordance with the Kenya Data Protection Act, 2019.',
    sections: [
      {
        id: 'priv_sec_1',
        title: '1. Information We Collect',
        body: 'We collect your verified mobile phone number and email address for account security and payment prompts, optional emergency contact details for tour safety, and real-time viewing or reservation activity.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'priv_sec_2',
        title: '2. Precise Location Sensing',
        body: 'Roomee utilizes GPS coordinates strictly to calculate proximity and walking or driving ETAs between you and vacant units or attending caretakers. We never sell location history to third-party advertising brokers.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'priv_sec_3',
        title: '3. Escrow Security & Verification Data',
        body: 'Identity verification records, KYC submissions, and payment receipts are encrypted using modern TLS standards and restricted strictly to authorized compliance and finance personnel in compliance with the Kenya Data Protection Act, 2019.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'priv_sec_4',
        title: '4. Communication Preferences & Account Rights',
        body: 'You control optional promotional emails and property alerts from your Profile settings. Critical security, OTP verification, host dispatch, and escrow receipt notices remain active for account safety.',
        enabled: true,
        updatedAt: now,
      },
    ],
    updatedAt: now,
  };

  const refunds: RefundPageConfig = {
    enabled: true,
    title: 'Refund Policy & Escrow Protection',
    subtitle:
      'Transparent refund eligibility, escrow holding release rules, and fast M-PESA, Paystack, and card settlement timelines.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'All viewing fees, BNB stays, and unit holding deposits processed through Roomee are protected in escrow until verified arrival or lease confirmation. Review eligibility windows below, submit a refund request, or track an existing refund reference.',
    supportEmail: 'refunds@roomee.co.ke',
    supportPhone: '+254 709 884 000',
    eligibilityRules: [
      {
        id: 'rf_rule_viewing',
        category: 'Instant Viewing & Tour Fees',
        windowLabel: '100% Refundable · Host no-show or >= 2h notice',
        refundRateLabel: '100% Full Refund',
        summary:
          'Automatic refund if the host misses your scheduled viewing slot, unit photos materially mismatch the property, or you cancel at least 2 hours before the tour.',
        enabled: true,
      },
      {
        id: 'rf_rule_bnb',
        category: 'Serviced BNB Bookings',
        windowLabel: 'Free cancellation up to 24h–48h before check-in',
        refundRateLabel: '100% Before Cutoff',
        summary:
          'Cancel within the listing’s free-cancellation window for a full refund. Check-in failures or locked doors reported within 2 hours of arrival qualify for immediate escrow reversal.',
        enabled: true,
      },
      {
        id: 'rf_rule_holding',
        category: '24-Hour Holding Deposits',
        windowLabel: 'Escrow protected until inspection & lease sign-off',
        refundRateLabel: '100% Pre-Lease',
        summary:
          'If a unit fails utility/water inspection prior to signing, or the landlord declines your application, your KSh holding deposit returns in full.',
        enabled: true,
      },
      {
        id: 'rf_rule_duplicate',
        category: 'Duplicate or Failed STK Charges',
        windowLabel: 'Instant reconciliation within 24 hours',
        refundRateLabel: '100% Reversal',
        summary:
          'Any duplicate M-PESA STK debit or unconfirmed gateway timeout debit is automatically reversed or credited immediately after reconciliation.',
        enabled: true,
      },
    ],
    railTimelines: [
      {
        id: 'rail_mpesa',
        railName: 'M-PESA & Pay Hero',
        speedLabel: 'Instant – 3 Hours',
        detail: 'Credited back directly to the originating Safaricom M-PESA mobile wallet.',
        enabled: true,
      },
      {
        id: 'rail_paystack',
        railName: 'Paystack (Card / Mobile)',
        speedLabel: '1 – 4 Business Days',
        detail: 'Processed to the original Visa, Mastercard, or mobile wallet depending on issuer.',
        enabled: true,
      },
      {
        id: 'rail_dpo_bank',
        railName: 'DPO Pay & Bank EFT',
        speedLabel: '2 – 5 Business Days',
        detail: 'Settled to card or Kenyan bank account via Pesalink / RTGS confirmation.',
        enabled: true,
      },
    ],
    sections: [
      {
        id: 'ref_sec_1',
        title: '1. Escrow Hold & Release Safeguards',
        body: 'Roomee never releases viewing fees, BNB nightly payouts, or reservation deposits prior to verified gate arrival or confirmed check-in. When a dispute or mismatch is flagged inside the app before check-in completion, payout release pauses automatically pending review.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'ref_sec_2',
        title: '2. Security Deposit Returns on Move-Out',
        body: 'Residential and commercial tenancy security deposits held under managed Roomee leases are reconciled within 14 days of key handover and joint utility meter sign-off, less any documented unpaid utility bills or agreed repair deductions.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'ref_sec_3',
        title: '3. Non-Refundable Exceptions',
        body: 'Completed property tours where the attending host arrived on time and delivered full unit access are non-refundable. Same-day BNB cancellations made inside the host’s posted cutoff window are subject to the first-night policy displayed before checkout.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'ref_sec_4',
        title: '4. Escalation & Independent Review',
        body: 'Every refund ticket receives a traceable RF-2026 reference code. Our Trust & Finance Operations team reviews arrival GPS logs, 4-digit PIN timestamps, and inspection checklists within 24 hours.',
        enabled: true,
        updatedAt: now,
      },
    ],
    updatedAt: now,
  };

  const refundRequests: RefundRequestItem[] = [
    {
      id: 'rfreq_seed_1',
      ticketCode: 'RF-2026-8410',
      requesterName: 'Mohammed Hassan',
      requesterEmail: 'mohammed.hunter@example.com',
      requesterPhone: '+254 712 345 678',
      userId: 'user_mohammed',
      transactionRef: 'PAY-MPESA-20261108-101',
      paymentRail: 'mpesa',
      category: 'VIEWING_FEE',
      amountKsh: 500,
      reason: 'Caretaker rescheduled viewing slot after rain delay; requesting refund.',
      status: 'APPROVED',
      adminNote: 'M-PESA B2C reversal queued for settlement.',
      createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    },
  ];

  const inquiries: ContactInquiry[] = [
    {
      id: 'inq_seed_1',
      name: 'Brian Kiprop',
      email: 'brian.kiprop@example.com',
      phone: '+254 718 442 190',
      category: 'Landlord Onboarding',
      subject: 'Listing 14 serviced studios in Kilimani',
      message: 'Hello team, we manage a new apartment block off Argwings Kodhek and would like KYC onboarding.',
      status: 'NEW',
      createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    },
  ];

  return { contact, blog, terms, privacy, refunds, inquiries, refundRequests };
}

class CmsContentService {
  private state: CmsAdminState;

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): CmsAdminState {
    const defaults = cloneDefaultState();
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.contact && parsed.blog && parsed.terms && parsed.privacy) {
          return {
            contact: parsed.contact,
            blog: parsed.blog,
            terms: parsed.terms,
            privacy: parsed.privacy,
            refunds: parsed.refunds || defaults.refunds,
            inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
            refundRequests: Array.isArray(parsed.refundRequests)
              ? parsed.refundRequests
              : defaults.refundRequests,
          };
        }
      }
    } catch {
      // Fall back to defaults
    }
    return defaults;
  }

  private persistState(): void {
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }

  getAdminState(): CmsAdminState {
    return JSON.parse(JSON.stringify(this.state));
  }

  getPublicPayload(): CmsPublicPayload {
    const contactPublic = this.state.contact.enabled
      ? {
          ...this.state.contact,
          channels: this.state.contact.channels.filter((c) => c.enabled),
          faqs: this.state.contact.faqs.filter((f) => f.enabled),
        }
      : { enabled: false as const, updatedAt: this.state.contact.updatedAt };

    const blogPublic = this.state.blog.enabled
      ? {
          ...this.state.blog,
          posts: this.state.blog.posts.filter((p) => p.enabled),
        }
      : { enabled: false as const, updatedAt: this.state.blog.updatedAt };

    const termsPublic = this.state.terms.enabled
      ? {
          ...this.state.terms,
          sections: this.state.terms.sections.filter((s) => s.enabled),
        }
      : { enabled: false as const, updatedAt: this.state.terms.updatedAt };

    const privacyPublic = this.state.privacy.enabled
      ? {
          ...this.state.privacy,
          sections: this.state.privacy.sections.filter((s) => s.enabled),
        }
      : { enabled: false as const, updatedAt: this.state.privacy.updatedAt };

    const refundsPublic = this.state.refunds.enabled
      ? {
          ...this.state.refunds,
          eligibilityRules: this.state.refunds.eligibilityRules.filter((r) => r.enabled),
          railTimelines: this.state.refunds.railTimelines.filter((r) => r.enabled),
          sections: this.state.refunds.sections.filter((s) => s.enabled),
        }
      : { enabled: false as const, updatedAt: this.state.refunds.updatedAt };

    return {
      contact: contactPublic,
      blog: blogPublic,
      terms: termsPublic,
      privacy: privacyPublic,
      refunds: refundsPublic,
      enabledPages: {
        contact: this.state.contact.enabled,
        blog: this.state.blog.enabled,
        terms: this.state.terms.enabled,
        privacy: this.state.privacy.enabled,
        refunds: this.state.refunds.enabled,
      },
    };
  }

  setPageEnabled(pageKey: CmsPageKey, enabled: boolean): CmsAdminState {
    if (!['contact', 'blog', 'terms', 'privacy', 'refunds'].includes(pageKey)) {
      throw new CmsValidationError(`Unknown CMS page '${pageKey}'.`, 400);
    }
    const now = new Date().toISOString();
    this.state[pageKey].enabled = Boolean(enabled);
    this.state[pageKey].updatedAt = now;
    this.persistState();
    return this.getAdminState();
  }

  // ============================================================================
  // CONTACT PAGE MANAGEMENT
  // ============================================================================
  updateContactConfig(patch: Partial<ContactPageConfig>): ContactPageConfig {
    const current = this.state.contact;
    const nextEmail =
      patch.supportEmail !== undefined ? sanitizePlainText(patch.supportEmail, 140) : current.supportEmail;
    if (!nextEmail || !EMAIL_REGEX.test(nextEmail)) {
      throw new CmsValidationError('Provide a valid support email address.');
    }

    const nextPhone =
      patch.supportPhone !== undefined ? sanitizePlainText(patch.supportPhone, 40) : current.supportPhone;
    if (!nextPhone || !PHONE_REGEX.test(nextPhone)) {
      throw new CmsValidationError('Provide a valid support phone number.');
    }

    const headline =
      patch.headline !== undefined ? sanitizePlainText(patch.headline, 160) : current.headline;
    if (!headline) {
      throw new CmsValidationError('Contact page headline cannot be empty.');
    }

    this.state.contact = {
      ...current,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
      headline,
      subtitle:
        patch.subtitle !== undefined ? sanitizePlainText(patch.subtitle, 400) : current.subtitle,
      supportEmail: nextEmail,
      supportPhone: nextPhone,
      officeAddress:
        patch.officeAddress !== undefined
          ? sanitizePlainText(patch.officeAddress, 220)
          : current.officeAddress,
      officeHours:
        patch.officeHours !== undefined
          ? sanitizePlainText(patch.officeHours, 160)
          : current.officeHours,
      formTitle:
        patch.formTitle !== undefined ? sanitizePlainText(patch.formTitle, 120) : current.formTitle,
      formSubmitLabel:
        patch.formSubmitLabel !== undefined
          ? sanitizePlainText(patch.formSubmitLabel, 60) || 'Send Message'
          : current.formSubmitLabel,
      updatedAt: new Date().toISOString(),
    };
    this.persistState();
    return this.getAdminState().contact;
  }

  addContactChannel(input: Partial<ContactChannelItem>): ContactPageConfig {
    const label = sanitizePlainText(input.label, 100);
    const value = sanitizePlainText(input.value, 160);
    const detail = sanitizePlainText(input.detail, 240);
    const channelType = VALID_CHANNEL_TYPES.has(input.channelType as ContactChannelType)
      ? (input.channelType as ContactChannelType)
      : 'email';

    if (!label || !value) {
      throw new CmsValidationError('Channel label and value are required.');
    }

    const item: ContactChannelItem = {
      id: `ch_${randomUUID().slice(0, 8)}`,
      label,
      value,
      detail,
      channelType,
      enabled: input.enabled !== false,
    };
    this.state.contact.channels.push(item);
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  updateContactChannel(id: string, patch: Partial<ContactChannelItem>): ContactPageConfig {
    const idx = this.state.contact.channels.findIndex((c) => c.id === id);
    if (idx === -1) throw new CmsValidationError('Contact channel not found.', 404);
    const existing = this.state.contact.channels[idx];

    const label = patch.label !== undefined ? sanitizePlainText(patch.label, 100) : existing.label;
    const value = patch.value !== undefined ? sanitizePlainText(patch.value, 160) : existing.value;
    if (!label || !value) {
      throw new CmsValidationError('Channel label and value cannot be empty.');
    }

    this.state.contact.channels[idx] = {
      ...existing,
      label,
      value,
      detail: patch.detail !== undefined ? sanitizePlainText(patch.detail, 240) : existing.detail,
      channelType:
        patch.channelType && VALID_CHANNEL_TYPES.has(patch.channelType)
          ? patch.channelType
          : existing.channelType,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
    };
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  removeContactChannel(id: string): ContactPageConfig {
    const prevLen = this.state.contact.channels.length;
    this.state.contact.channels = this.state.contact.channels.filter((c) => c.id !== id);
    if (this.state.contact.channels.length === prevLen) {
      throw new CmsValidationError('Contact channel not found.', 404);
    }
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  addContactFaq(input: Partial<ContactFaqItem>): ContactPageConfig {
    const question = sanitizePlainText(input.question, 220);
    const answer = sanitizeMultilineText(input.answer, 1200);
    if (!question || !answer) {
      throw new CmsValidationError('FAQ question and answer are required.');
    }
    this.state.contact.faqs.push({
      id: `faq_${randomUUID().slice(0, 8)}`,
      question,
      answer,
      enabled: input.enabled !== false,
    });
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  updateContactFaq(id: string, patch: Partial<ContactFaqItem>): ContactPageConfig {
    const idx = this.state.contact.faqs.findIndex((f) => f.id === id);
    if (idx === -1) throw new CmsValidationError('Contact FAQ not found.', 404);
    const existing = this.state.contact.faqs[idx];

    const question =
      patch.question !== undefined ? sanitizePlainText(patch.question, 220) : existing.question;
    const answer =
      patch.answer !== undefined ? sanitizeMultilineText(patch.answer, 1200) : existing.answer;
    if (!question || !answer) {
      throw new CmsValidationError('FAQ question and answer cannot be empty.');
    }

    this.state.contact.faqs[idx] = {
      ...existing,
      question,
      answer,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
    };
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  removeContactFaq(id: string): ContactPageConfig {
    const prevLen = this.state.contact.faqs.length;
    this.state.contact.faqs = this.state.contact.faqs.filter((f) => f.id !== id);
    if (this.state.contact.faqs.length === prevLen) {
      throw new CmsValidationError('Contact FAQ not found.', 404);
    }
    this.state.contact.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().contact;
  }

  submitPublicInquiry(input: {
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    category?: unknown;
    subject?: unknown;
    message?: unknown;
  }): ContactInquiry {
    if (!this.state.contact.enabled) {
      throw new CmsValidationError('Contact page is currently disabled by administrator.', 403);
    }
    const name = sanitizePlainText(input.name, 100);
    const email = sanitizePlainText(input.email, 140).toLowerCase();
    const phone = sanitizePlainText(input.phone, 40);
    const category = sanitizePlainText(input.category, 60) || 'General Inquiry';
    const subject = sanitizePlainText(input.subject, 160);
    const message = sanitizeMultilineText(input.message, 2000);

    if (!name || name.length < 2) {
      throw new CmsValidationError('Please enter your name.');
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new CmsValidationError('Please enter a valid email address.');
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      throw new CmsValidationError('Please enter a valid phone number.');
    }
    if (!subject || subject.length < 3) {
      throw new CmsValidationError('Please enter a brief subject.');
    }
    if (!message || message.length < 10) {
      throw new CmsValidationError('Please enter a message of at least 10 characters.');
    }

    const inquiry: ContactInquiry = {
      id: `inq_${randomUUID().slice(0, 8)}`,
      name,
      email,
      ...(phone ? { phone } : {}),
      category,
      subject,
      message,
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };

    this.state.inquiries.unshift(inquiry);
    if (this.state.inquiries.length > 200) {
      this.state.inquiries = this.state.inquiries.slice(0, 200);
    }
    this.persistState();
    return inquiry;
  }

  updateInquiryStatus(id: string, status: ContactInquiryStatus): ContactInquiry[] {
    if (!VALID_INQUIRY_STATUS.has(status)) {
      throw new CmsValidationError('Invalid inquiry status.');
    }
    const idx = this.state.inquiries.findIndex((i) => i.id === id);
    if (idx === -1) throw new CmsValidationError('Contact inquiry not found.', 404);
    this.state.inquiries[idx].status = status;
    this.persistState();
    return this.getAdminState().inquiries;
  }

  deleteInquiry(id: string): ContactInquiry[] {
    const prevLen = this.state.inquiries.length;
    this.state.inquiries = this.state.inquiries.filter((i) => i.id !== id);
    if (this.state.inquiries.length === prevLen) {
      throw new CmsValidationError('Contact inquiry not found.', 404);
    }
    this.persistState();
    return this.getAdminState().inquiries;
  }

  // ============================================================================
  // BLOG PAGE MANAGEMENT
  // ============================================================================
  updateBlogConfig(patch: Partial<Pick<BlogPageConfig, 'enabled' | 'headline' | 'subtitle'>>): BlogPageConfig {
    const current = this.state.blog;
    const headline =
      patch.headline !== undefined ? sanitizePlainText(patch.headline, 160) : current.headline;
    if (!headline) {
      throw new CmsValidationError('Blog headline cannot be empty.');
    }
    this.state.blog = {
      ...current,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
      headline,
      subtitle:
        patch.subtitle !== undefined ? sanitizePlainText(patch.subtitle, 400) : current.subtitle,
      updatedAt: new Date().toISOString(),
    };
    this.persistState();
    return this.getAdminState().blog;
  }

  addBlogPost(input: {
    title?: unknown;
    category?: unknown;
    authorName?: unknown;
    authorRole?: unknown;
    summary?: unknown;
    content?: unknown;
    paragraphs?: unknown;
    readTimeMinutes?: unknown;
    publishedAt?: unknown;
    coverTone?: unknown;
    coverImageUrl?: unknown;
    featured?: unknown;
    enabled?: unknown;
  }): BlogPageConfig {
    const title = sanitizePlainText(input.title, 180);
    const summary = sanitizePlainText(input.summary, 420);
    if (!title) throw new CmsValidationError('Blog post title is required.');
    if (!summary) throw new CmsValidationError('Blog post summary is required.');

    const rawParagraphs = Array.isArray(input.paragraphs)
      ? input.paragraphs
      : String(input.content ?? '')
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);

    const paragraphs = rawParagraphs
      .map((p) => sanitizeMultilineText(p, 2500))
      .filter(Boolean)
      .slice(0, 20);

    if (paragraphs.length === 0) {
      throw new CmsValidationError('Add at least one paragraph of article content.');
    }

    const parsedRead = Number(input.readTimeMinutes);
    const readTimeMinutes =
      Number.isFinite(parsedRead) && parsedRead >= 1 && parsedRead <= 60
        ? Math.round(parsedRead)
        : Math.max(2, Math.ceil(paragraphs.join(' ').split(/\s+/).length / 180));

    const coverImageUrl = sanitizeSafeUrl(input.coverImageUrl);
    if (input.coverImageUrl && String(input.coverImageUrl).trim() && !coverImageUrl) {
      throw new CmsValidationError('Cover image must be a valid http/https URL or local / path.');
    }

    const now = new Date().toISOString();
    const publishedAt =
      sanitizePlainText(input.publishedAt, 20) || now.slice(0, 10);

    const post: BlogPostItem = {
      id: `post_${randomUUID().slice(0, 8)}`,
      title,
      slug: slugifyTitle(title),
      category: sanitizePlainText(input.category, 60) || 'Housing Insights',
      authorName: sanitizePlainText(input.authorName, 80) || 'Roomee Editorial',
      authorRole: sanitizePlainText(input.authorRole, 80) || 'Marketplace Team',
      summary,
      paragraphs,
      readTimeMinutes,
      publishedAt,
      coverTone: VALID_COVER_TONES.has(input.coverTone as BlogCoverTone)
        ? (input.coverTone as BlogCoverTone)
        : 'teal',
      ...(coverImageUrl ? { coverImageUrl } : {}),
      featured: Boolean(input.featured),
      enabled: input.enabled !== false,
      updatedAt: now,
    };

    if (post.featured) {
      this.state.blog.posts = this.state.blog.posts.map((p) => ({ ...p, featured: false }));
    }
    this.state.blog.posts.unshift(post);
    this.state.blog.updatedAt = now;
    this.persistState();
    return this.getAdminState().blog;
  }

  updateBlogPost(
    id: string,
    patch: Partial<{
      title: unknown;
      category: unknown;
      authorName: unknown;
      authorRole: unknown;
      summary: unknown;
      content: unknown;
      paragraphs: unknown;
      readTimeMinutes: unknown;
      publishedAt: unknown;
      coverTone: unknown;
      coverImageUrl: unknown;
      featured: unknown;
      enabled: unknown;
    }>
  ): BlogPageConfig {
    const idx = this.state.blog.posts.findIndex((p) => p.id === id);
    if (idx === -1) throw new CmsValidationError('Blog post not found.', 404);
    const existing = this.state.blog.posts[idx];

    const title = patch.title !== undefined ? sanitizePlainText(patch.title, 180) : existing.title;
    const summary =
      patch.summary !== undefined ? sanitizePlainText(patch.summary, 420) : existing.summary;
    if (!title) throw new CmsValidationError('Blog post title cannot be empty.');
    if (!summary) throw new CmsValidationError('Blog post summary cannot be empty.');

    let paragraphs = existing.paragraphs;
    if (patch.paragraphs !== undefined || patch.content !== undefined) {
      const raw = Array.isArray(patch.paragraphs)
        ? patch.paragraphs
        : String(patch.content ?? '')
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean);
      paragraphs = raw.map((p) => sanitizeMultilineText(p, 2500)).filter(Boolean).slice(0, 20);
      if (paragraphs.length === 0) {
        throw new CmsValidationError('Article must include at least one paragraph.');
      }
    }

    let coverImageUrl = existing.coverImageUrl;
    if (patch.coverImageUrl !== undefined) {
      const rawUrl = String(patch.coverImageUrl ?? '').trim();
      if (!rawUrl) {
        coverImageUrl = undefined;
      } else {
        const cleanUrl = sanitizeSafeUrl(rawUrl);
        if (!cleanUrl) {
          throw new CmsValidationError('Cover image must be a valid http/https URL or local / path.');
        }
        coverImageUrl = cleanUrl;
      }
    }

    const parsedRead =
      patch.readTimeMinutes !== undefined ? Number(patch.readTimeMinutes) : existing.readTimeMinutes;
    const readTimeMinutes =
      Number.isFinite(parsedRead) && parsedRead >= 1 && parsedRead <= 60
        ? Math.round(parsedRead)
        : existing.readTimeMinutes;

    const now = new Date().toISOString();
    const isFeatured =
      typeof patch.featured === 'boolean' ? patch.featured : existing.featured;

    if (isFeatured && !existing.featured) {
      this.state.blog.posts = this.state.blog.posts.map((p) => ({ ...p, featured: false }));
    }

    this.state.blog.posts[idx] = {
      ...existing,
      title,
      slug: patch.title !== undefined ? slugifyTitle(title) : existing.slug,
      category:
        patch.category !== undefined
          ? sanitizePlainText(patch.category, 60) || existing.category
          : existing.category,
      authorName:
        patch.authorName !== undefined
          ? sanitizePlainText(patch.authorName, 80) || existing.authorName
          : existing.authorName,
      authorRole:
        patch.authorRole !== undefined
          ? sanitizePlainText(patch.authorRole, 80) || existing.authorRole
          : existing.authorRole,
      summary,
      paragraphs,
      readTimeMinutes,
      publishedAt:
        patch.publishedAt !== undefined
          ? sanitizePlainText(patch.publishedAt, 20) || existing.publishedAt
          : existing.publishedAt,
      coverTone: VALID_COVER_TONES.has(patch.coverTone as BlogCoverTone)
        ? (patch.coverTone as BlogCoverTone)
        : existing.coverTone,
      ...(coverImageUrl ? { coverImageUrl } : {}),
      featured: isFeatured,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
      updatedAt: now,
    };

    if (!coverImageUrl) {
      delete this.state.blog.posts[idx].coverImageUrl;
    }

    this.state.blog.updatedAt = now;
    this.persistState();
    return this.getAdminState().blog;
  }

  removeBlogPost(id: string): BlogPageConfig {
    const prevLen = this.state.blog.posts.length;
    this.state.blog.posts = this.state.blog.posts.filter((p) => p.id !== id);
    if (this.state.blog.posts.length === prevLen) {
      throw new CmsValidationError('Blog post not found.', 404);
    }
    this.state.blog.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().blog;
  }

  // ============================================================================
  // LEGAL DOCUMENTS (TERMS & CONDITIONS / PRIVACY POLICY)
  // ============================================================================
  private resolveLegalDoc(docType: string): LegalDocumentConfig {
    if (docType === 'terms') return this.state.terms;
    if (docType === 'privacy') return this.state.privacy;
    throw new CmsValidationError("Legal document type must be 'terms' or 'privacy'.", 400);
  }

  updateLegalMeta(
    docType: 'terms' | 'privacy',
    patch: Partial<Pick<LegalDocumentConfig, 'enabled' | 'title' | 'subtitle' | 'version' | 'effectiveDate' | 'introText'>>
  ): LegalDocumentConfig {
    const doc = this.resolveLegalDoc(docType);
    const title = patch.title !== undefined ? sanitizePlainText(patch.title, 120) : doc.title;
    if (!title) throw new CmsValidationError('Document title cannot be empty.');

    const updated: LegalDocumentConfig = {
      ...doc,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : doc.enabled,
      title,
      subtitle:
        patch.subtitle !== undefined ? sanitizePlainText(patch.subtitle, 280) : doc.subtitle,
      version: patch.version !== undefined ? sanitizePlainText(patch.version, 30) || doc.version : doc.version,
      effectiveDate:
        patch.effectiveDate !== undefined
          ? sanitizePlainText(patch.effectiveDate, 30) || doc.effectiveDate
          : doc.effectiveDate,
      introText:
        patch.introText !== undefined ? sanitizeMultilineText(patch.introText, 1200) : doc.introText,
      updatedAt: new Date().toISOString(),
    };
    this.state[docType] = updated;
    this.persistState();
    return this.getAdminState()[docType];
  }

  addLegalSection(
    docType: 'terms' | 'privacy',
    input: Partial<LegalSectionItem>
  ): LegalDocumentConfig {
    const doc = this.resolveLegalDoc(docType);
    const title = sanitizePlainText(input.title, 180);
    const body = sanitizeMultilineText(input.body, 3500);
    if (!title || !body) {
      throw new CmsValidationError('Section heading and legal text are required.');
    }
    const now = new Date().toISOString();
    doc.sections.push({
      id: `${docType}_sec_${randomUUID().slice(0, 8)}`,
      title,
      body,
      enabled: input.enabled !== false,
      updatedAt: now,
    });
    doc.updatedAt = now;
    this.persistState();
    return this.getAdminState()[docType];
  }

  updateLegalSection(
    docType: 'terms' | 'privacy',
    sectionId: string,
    patch: Partial<LegalSectionItem>
  ): LegalDocumentConfig {
    const doc = this.resolveLegalDoc(docType);
    const idx = doc.sections.findIndex((s) => s.id === sectionId);
    if (idx === -1) throw new CmsValidationError('Legal section not found.', 404);
    const existing = doc.sections[idx];

    const title = patch.title !== undefined ? sanitizePlainText(patch.title, 180) : existing.title;
    const body = patch.body !== undefined ? sanitizeMultilineText(patch.body, 3500) : existing.body;
    if (!title || !body) {
      throw new CmsValidationError('Section heading and legal text cannot be empty.');
    }

    const now = new Date().toISOString();
    doc.sections[idx] = {
      ...existing,
      title,
      body,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
      updatedAt: now,
    };
    doc.updatedAt = now;
    this.persistState();
    return this.getAdminState()[docType];
  }

  removeLegalSection(docType: 'terms' | 'privacy', sectionId: string): LegalDocumentConfig {
    const doc = this.resolveLegalDoc(docType);
    const prevLen = doc.sections.length;
    doc.sections = doc.sections.filter((s) => s.id !== sectionId);
    if (doc.sections.length === prevLen) {
      throw new CmsValidationError('Legal section not found.', 404);
    }
    doc.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState()[docType];
  }

  // ============================================================================
  // REFUNDS PAGE & CUSTOMER REFUND REQUESTS
  // ============================================================================
  updateRefundMeta(
    patch: Partial<
      Pick<
        RefundPageConfig,
        'enabled' | 'title' | 'subtitle' | 'version' | 'effectiveDate' | 'introText' | 'supportEmail' | 'supportPhone'
      >
    >
  ): RefundPageConfig {
    const doc = this.state.refunds;
    const title = patch.title !== undefined ? sanitizePlainText(patch.title, 140) : doc.title;
    if (!title) throw new CmsValidationError('Refund page title cannot be empty.');

    const supportEmail =
      patch.supportEmail !== undefined ? sanitizePlainText(patch.supportEmail, 140) : doc.supportEmail;
    if (!supportEmail || !EMAIL_REGEX.test(supportEmail)) {
      throw new CmsValidationError('Provide a valid refund desk email address.');
    }

    const supportPhone =
      patch.supportPhone !== undefined ? sanitizePlainText(patch.supportPhone, 40) : doc.supportPhone;
    if (!supportPhone || !PHONE_REGEX.test(supportPhone)) {
      throw new CmsValidationError('Provide a valid refund desk phone number.');
    }

    this.state.refunds = {
      ...doc,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : doc.enabled,
      title,
      subtitle:
        patch.subtitle !== undefined ? sanitizePlainText(patch.subtitle, 280) : doc.subtitle,
      version: patch.version !== undefined ? sanitizePlainText(patch.version, 30) || doc.version : doc.version,
      effectiveDate:
        patch.effectiveDate !== undefined
          ? sanitizePlainText(patch.effectiveDate, 30) || doc.effectiveDate
          : doc.effectiveDate,
      introText:
        patch.introText !== undefined ? sanitizeMultilineText(patch.introText, 1200) : doc.introText,
      supportEmail,
      supportPhone,
      updatedAt: new Date().toISOString(),
    };
    this.persistState();
    return this.getAdminState().refunds;
  }

  addRefundSection(input: Partial<LegalSectionItem>): RefundPageConfig {
    const title = sanitizePlainText(input.title, 180);
    const body = sanitizeMultilineText(input.body, 3500);
    if (!title || !body) {
      throw new CmsValidationError('Refund policy heading and clause text are required.');
    }
    const now = new Date().toISOString();
    this.state.refunds.sections.push({
      id: `ref_sec_${randomUUID().slice(0, 8)}`,
      title,
      body,
      enabled: input.enabled !== false,
      updatedAt: now,
    });
    this.state.refunds.updatedAt = now;
    this.persistState();
    return this.getAdminState().refunds;
  }

  updateRefundSection(sectionId: string, patch: Partial<LegalSectionItem>): RefundPageConfig {
    const idx = this.state.refunds.sections.findIndex((s) => s.id === sectionId);
    if (idx === -1) throw new CmsValidationError('Refund policy section not found.', 404);
    const existing = this.state.refunds.sections[idx];
    const title = patch.title !== undefined ? sanitizePlainText(patch.title, 180) : existing.title;
    const body = patch.body !== undefined ? sanitizeMultilineText(patch.body, 3500) : existing.body;
    if (!title || !body) {
      throw new CmsValidationError('Refund policy heading and clause text cannot be empty.');
    }
    const now = new Date().toISOString();
    this.state.refunds.sections[idx] = {
      ...existing,
      title,
      body,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
      updatedAt: now,
    };
    this.state.refunds.updatedAt = now;
    this.persistState();
    return this.getAdminState().refunds;
  }

  removeRefundSection(sectionId: string): RefundPageConfig {
    const prevLen = this.state.refunds.sections.length;
    this.state.refunds.sections = this.state.refunds.sections.filter((s) => s.id !== sectionId);
    if (this.state.refunds.sections.length === prevLen) {
      throw new CmsValidationError('Refund policy section not found.', 404);
    }
    this.state.refunds.updatedAt = new Date().toISOString();
    this.persistState();
    return this.getAdminState().refunds;
  }

  submitPublicRefundRequest(input: {
    requesterName?: unknown;
    requesterEmail?: unknown;
    requesterPhone?: unknown;
    userId?: string | null;
    transactionRef?: unknown;
    paymentRail?: unknown;
    category?: unknown;
    amountKsh?: unknown;
    reason?: unknown;
  }): RefundRequestItem {
    if (!this.state.refunds.enabled) {
      throw new CmsValidationError('Refund portal is currently disabled by administrator.', 403);
    }

    const requesterName = sanitizePlainText(input.requesterName, 100);
    const requesterEmail = sanitizePlainText(input.requesterEmail, 140).toLowerCase();
    const requesterPhone = sanitizePlainText(input.requesterPhone, 40);
    const transactionRef = sanitizePlainText(input.transactionRef, 80).toUpperCase();
    const rawRail = String(input.paymentRail || 'mpesa').toLowerCase() as RefundRequestRail;
    const paymentRail = VALID_REFUND_RAIL.has(rawRail) ? rawRail : 'mpesa';
    const rawCat = String(input.category || 'VIEWING_FEE').toUpperCase() as RefundRequestCategory;
    const category = VALID_REFUND_CATEGORY.has(rawCat) ? rawCat : 'VIEWING_FEE';
    const amountKsh = Number(input.amountKsh);
    const reason = sanitizeMultilineText(input.reason, 1800);

    if (!requesterName || requesterName.length < 2) {
      throw new CmsValidationError('Please enter your full name.');
    }
    if (!requesterEmail || !EMAIL_REGEX.test(requesterEmail)) {
      throw new CmsValidationError('Please enter a valid email address for status updates.');
    }
    if (requesterPhone && !PHONE_REGEX.test(requesterPhone)) {
      throw new CmsValidationError('Please enter a valid phone number.');
    }
    if (!transactionRef || transactionRef.length < 4) {
      throw new CmsValidationError('Please provide the M-PESA, receipt, or transaction reference.');
    }
    if (!Number.isFinite(amountKsh) || amountKsh <= 0 || amountKsh > 5_000_000) {
      throw new CmsValidationError('Please enter a valid refund amount in KSh.');
    }
    if (!reason || reason.length < 10) {
      throw new CmsValidationError('Please explain the reason for the refund (at least 10 characters).');
    }

    const now = new Date().toISOString();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const item: RefundRequestItem = {
      id: `rfreq_${randomUUID().slice(0, 8)}`,
      ticketCode: `RF-2026-${randomSuffix}`,
      requesterName,
      requesterEmail,
      ...(requesterPhone ? { requesterPhone } : {}),
      ...(input.userId ? { userId: sanitizePlainText(input.userId, 120) } : {}),
      transactionRef,
      paymentRail,
      category,
      amountKsh: Math.round(amountKsh),
      reason,
      status: 'SUBMITTED',
      adminNote: 'Queued for automated escrow & payment rail verification.',
      createdAt: now,
      updatedAt: now,
    };

    this.state.refundRequests.unshift(item);
    if (this.state.refundRequests.length > 250) {
      this.state.refundRequests = this.state.refundRequests.slice(0, 250);
    }
    this.persistState();
    return item;
  }

  findRefundStatusByCode(codeRaw: string): {
    ticketCode: string;
    transactionRef: string;
    category: string;
    paymentRail: string;
    amountKsh: number;
    status: string;
    adminNote?: string;
    createdAt: string;
    updatedAt: string;
  } | null {
    const q = sanitizePlainText(codeRaw, 80).toUpperCase();
    if (!q) return null;
    const found = this.state.refundRequests.find(
      (r) => r.ticketCode.toUpperCase() === q || r.transactionRef.toUpperCase() === q
    );
    if (!found) return null;
    return {
      ticketCode: found.ticketCode,
      transactionRef: found.transactionRef,
      category: found.category,
      paymentRail: found.paymentRail,
      amountKsh: found.amountKsh,
      status: found.status,
      adminNote: found.adminNote,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
    };
  }

  updateRefundRequestStatus(
    id: string,
    status: RefundRequestStatus,
    adminNote?: unknown
  ): RefundRequestItem[] {
    if (!VALID_REFUND_STATUS.has(status)) {
      throw new CmsValidationError('Invalid refund request status.');
    }
    const idx = this.state.refundRequests.findIndex((r) => r.id === id);
    if (idx === -1) throw new CmsValidationError('Refund request not found.', 404);
    this.state.refundRequests[idx] = {
      ...this.state.refundRequests[idx],
      status,
      ...(adminNote !== undefined
        ? { adminNote: sanitizePlainText(adminNote, 400) || undefined }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    this.persistState();
    return this.getAdminState().refundRequests;
  }

  deleteRefundRequest(id: string): RefundRequestItem[] {
    const prevLen = this.state.refundRequests.length;
    this.state.refundRequests = this.state.refundRequests.filter((r) => r.id !== id);
    if (this.state.refundRequests.length === prevLen) {
      throw new CmsValidationError('Refund request not found.', 404);
    }
    this.persistState();
    return this.getAdminState().refundRequests;
  }
}

export const cmsContentService = new CmsContentService();

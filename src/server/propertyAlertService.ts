import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { smtpService, escapeHtml } from './smtpService.ts';
import { authService } from './authService.ts';

export type AvailabilityRequirement =
  | 'VACANT_NOW'
  | 'IMMEDIATE'
  | 'NEXT_14_DAYS'
  | 'NEXT_MONTH'
  | 'ANY';

export type BedroomsRequirement = 'Any' | '0' | '1' | '2' | '3' | '4+';

export interface AlertChannelsConfig {
  email: boolean;
  push: boolean;
}

export interface AlertDeliverySummary {
  timestamp: string;
  propertyId: string;
  propertyTitle: string;
  emailAttempted: boolean;
  emailSent: boolean;
  emailTransport: 'SMTP' | 'RESEND' | 'NONE' | 'SKIPPED';
  emailStatusNote: string;
  pushDispatched: boolean;
}

export interface PropertyAlertSubscription {
  id: string;
  userId: string | null;
  guestTokenHash?: string;
  subscriberEmail?: string;
  title: string;
  neighborhoods: string[];
  propertyTypes: string[];
  minBudget: number;
  maxBudget: number;
  bedrooms: BedroomsRequirement;
  amenities: string[];
  availabilityRequirement: AvailabilityRequirement;
  channels: AlertChannelsConfig;
  alertsEnabled: boolean;
  notifiedPropertyIds: string[];
  lastNotifiedAt?: string;
  lastDelivery?: AlertDeliverySummary;
  createdAt: string;
  updatedAt: string;
}

export interface SanitizedPropertyAlertSubscription {
  id: string;
  userId: string | null;
  subscriberEmail?: string;
  title: string;
  neighborhoods: string[];
  propertyTypes: string[];
  minBudget: number;
  maxBudget: number;
  bedrooms: BedroomsRequirement;
  amenities: string[];
  availabilityRequirement: AvailabilityRequirement;
  channels: AlertChannelsConfig;
  alertsEnabled: boolean;
  notifiedPropertyIds: string[];
  lastNotifiedAt?: string;
  lastDelivery?: AlertDeliverySummary;
  createdAt: string;
  updatedAt: string;
}

export interface ListingCandidatePayload {
  id: string;
  title: string;
  neighborhood: string;
  city?: string;
  address?: string;
  propertyType: string;
  bedrooms: number;
  rentMonthly: number;
  nightlyRate?: number;
  mode?: 'rent' | 'buy' | 'bnb' | 'commercial';
  amenities?: string[];
  availabilityStatus?: string;
  unitNumber?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_AVAILABILITY: AvailabilityRequirement[] = [
  'VACANT_NOW',
  'IMMEDIATE',
  'NEXT_14_DAYS',
  'NEXT_MONTH',
  'ANY',
];
const VALID_BEDROOMS: BedroomsRequirement[] = ['Any', '0', '1', '2', '3', '4+'];

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\r\n\0<>]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanStringArray(raw: unknown, maxItems = 12, maxItemLen = 60): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const cleaned = cleanText(item, maxItemLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

function hashGuestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function constantTimeTokenMatch(expectedHash: string | undefined, providedToken: string | undefined): boolean {
  if (!expectedHash || !providedToken || providedToken.length < 16 || providedToken.length > 256) {
    return false;
  }
  const actualHash = hashGuestToken(providedToken);
  const a = Buffer.from(expectedHash, 'hex');
  const b = Buffer.from(actualHash, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sanitizeForClient(sub: PropertyAlertSubscription): SanitizedPropertyAlertSubscription {
  return {
    id: sub.id,
    userId: sub.userId,
    subscriberEmail: sub.subscriberEmail,
    title: sub.title,
    neighborhoods: [...sub.neighborhoods],
    propertyTypes: [...sub.propertyTypes],
    minBudget: sub.minBudget,
    maxBudget: sub.maxBudget,
    bedrooms: sub.bedrooms,
    amenities: [...sub.amenities],
    availabilityRequirement: sub.availabilityRequirement,
    channels: { ...sub.channels },
    alertsEnabled: sub.alertsEnabled,
    notifiedPropertyIds: [...sub.notifiedPropertyIds],
    lastNotifiedAt: sub.lastNotifiedAt,
    lastDelivery: sub.lastDelivery ? { ...sub.lastDelivery } : undefined,
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
  };
}

class PropertyAlertService {
  private subscriptions = new Map<string, PropertyAlertSubscription>();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults() {
    const now = new Date().toISOString();
    const seeded: PropertyAlertSubscription[] = [
      {
        id: 'ss_westlands_1bed',
        userId: 'user_mohammed',
        subscriberEmail: 'mohammed.hunter@roomee.co.ke',
        title: 'Westlands 1-Bedroom under 25K',
        neighborhoods: ['Westlands'],
        propertyTypes: ['1 Bedroom Apartment'],
        minBudget: 15000,
        maxBudget: 25000,
        bedrooms: '1',
        amenities: ['Constant Water', 'CCTV Security', 'High-Speed Wi-Fi'],
        availabilityRequirement: 'VACANT_NOW',
        channels: { email: true, push: true },
        alertsEnabled: true,
        notifiedPropertyIds: [],
        createdAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
        updatedAt: now,
      },
      {
        id: 'ss_ngara_bedsitter',
        userId: 'user_mohammed',
        subscriberEmail: 'mohammed.hunter@roomee.co.ke',
        title: 'Ngara Bedsitter with Constant Water',
        neighborhoods: ['Ngara'],
        propertyTypes: ['Bedsitter', 'Studio'],
        minBudget: 8000,
        maxBudget: 14000,
        bedrooms: '0',
        amenities: ['Constant Water'],
        availabilityRequirement: 'IMMEDIATE',
        channels: { email: false, push: true },
        alertsEnabled: true,
        notifiedPropertyIds: [],
        createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
        updatedAt: now,
      },
    ];

    for (const s of seeded) {
      this.subscriptions.set(s.id, s);
    }
  }

  public listForUser(userId: string): SanitizedPropertyAlertSubscription[] {
    return Array.from(this.subscriptions.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(sanitizeForClient);
  }

  public getRawSubscription(id: string): PropertyAlertSubscription | undefined {
    return this.subscriptions.get(id);
  }

  public canAccessSubscription(
    sub: PropertyAlertSubscription,
    actor: { userId: string | null; role: string | null },
    guestToken?: string
  ): boolean {
    if (actor.userId && sub.userId && actor.userId === sub.userId) {
      return true;
    }
    if (actor.role === 'SUPER_ADMIN') {
      return true;
    }
    if (!sub.userId && constantTimeTokenMatch(sub.guestTokenHash, guestToken)) {
      return true;
    }
    return false;
  }

  public createSubscription(params: {
    userId: string | null;
    accountEmail?: string;
    body: Record<string, unknown>;
  }): { subscription: SanitizedPropertyAlertSubscription; guestToken?: string } {
    const body = params.body || {};

    const rawNeighborhoods = Array.isArray(body.neighborhoods)
      ? cleanStringArray(body.neighborhoods, 12, 60)
      : body.location
      ? cleanStringArray(String(body.location).split(','), 12, 60)
      : [];
    const neighborhoods = rawNeighborhoods.length > 0 ? rawNeighborhoods : ['Westlands'];

    const propertyTypes = cleanStringArray(body.propertyTypes, 12, 60);
    const resolvedTypes = propertyTypes.length > 0 ? propertyTypes : ['1 Bedroom Apartment'];

    const minBudgetRaw = Number(body.minBudget ?? 0);
    const maxBudgetRaw = Number(body.maxBudget ?? 150000);
    if (!Number.isFinite(minBudgetRaw) || minBudgetRaw < 0 || minBudgetRaw > 50_000_000) {
      const err: any = new Error('Minimum budget must be between 0 and 50,000,000.');
      err.statusCode = 400;
      throw err;
    }
    if (!Number.isFinite(maxBudgetRaw) || maxBudgetRaw < minBudgetRaw || maxBudgetRaw > 50_000_000) {
      const err: any = new Error('Maximum budget must be at least the minimum budget.');
      err.statusCode = 400;
      throw err;
    }

    const bedrooms: BedroomsRequirement = VALID_BEDROOMS.includes(body.bedrooms as BedroomsRequirement)
      ? (body.bedrooms as BedroomsRequirement)
      : 'Any';

    const availabilityRequirement: AvailabilityRequirement = VALID_AVAILABILITY.includes(
      body.availabilityRequirement as AvailabilityRequirement
    )
      ? (body.availabilityRequirement as AvailabilityRequirement)
      : 'VACANT_NOW';

    const amenities = cleanStringArray(body.amenities, 20, 60);

    const rawChannels = (body.channels && typeof body.channels === 'object' ? body.channels : {}) as Record<
      string,
      unknown
    >;
    const emailChannel =
      typeof rawChannels.email === 'boolean'
        ? rawChannels.email
        : body.alertChannel === 'EMAIL';
    const pushChannel =
      typeof rawChannels.push === 'boolean'
        ? rawChannels.push
        : body.alertChannel !== 'EMAIL';

    if (!emailChannel && !pushChannel) {
      const err: any = new Error('Select at least one notification channel (Email or Push).');
      err.statusCode = 400;
      throw err;
    }

    let subscriberEmail = cleanText(body.subscriberEmail || params.accountEmail || '', 160).toLowerCase();
    if (emailChannel) {
      if (!subscriberEmail || !EMAIL_REGEX.test(subscriberEmail)) {
        const err: any = new Error('Please enter a valid email address for Email property alerts.');
        err.statusCode = 400;
        throw err;
      }
    } else if (subscriberEmail && !EMAIL_REGEX.test(subscriberEmail)) {
      subscriberEmail = '';
    }

    const locSummary = neighborhoods.slice(0, 2).join(', ') + (neighborhoods.length > 2 ? ` +${neighborhoods.length - 2}` : '');
    const typeSummary = resolvedTypes.slice(0, 2).join(' / ');
    const explicitTitle = cleanText(body.title, 120);
    const title = explicitTitle || `${locSummary} · ${typeSummary}`;

    const id = `pa_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();

    let guestToken: string | undefined;
    let guestTokenHash: string | undefined;
    if (!params.userId) {
      guestToken = randomBytes(24).toString('hex');
      guestTokenHash = hashGuestToken(guestToken);
    }

    const record: PropertyAlertSubscription = {
      id,
      userId: params.userId,
      guestTokenHash,
      subscriberEmail: subscriberEmail || undefined,
      title,
      neighborhoods,
      propertyTypes: resolvedTypes,
      minBudget: Math.round(minBudgetRaw),
      maxBudget: Math.round(maxBudgetRaw),
      bedrooms,
      amenities,
      availabilityRequirement,
      channels: {
        email: emailChannel,
        push: pushChannel,
      },
      alertsEnabled: body.alertsEnabled !== false,
      notifiedPropertyIds: [],
      createdAt: now,
      updatedAt: now,
    };

    this.subscriptions.set(record.id, record);
    return {
      subscription: sanitizeForClient(record),
      ...(guestToken ? { guestToken } : {}),
    };
  }

  public updateSubscription(
    id: string,
    body: Record<string, unknown>
  ): SanitizedPropertyAlertSubscription {
    const existing = this.subscriptions.get(id);
    if (!existing) {
      const err: any = new Error('Property alert subscription not found.');
      err.statusCode = 404;
      throw err;
    }

    let neighborhoods = existing.neighborhoods;
    if (Array.isArray(body.neighborhoods)) {
      const next = cleanStringArray(body.neighborhoods, 12, 60);
      if (next.length === 0) {
        const err: any = new Error('Select at least one neighborhood.');
        err.statusCode = 400;
        throw err;
      }
      neighborhoods = next;
    }

    let propertyTypes = existing.propertyTypes;
    if (Array.isArray(body.propertyTypes)) {
      const next = cleanStringArray(body.propertyTypes, 12, 60);
      if (next.length === 0) {
        const err: any = new Error('Select at least one property type.');
        err.statusCode = 400;
        throw err;
      }
      propertyTypes = next;
    }

    let minBudget = existing.minBudget;
    let maxBudget = existing.maxBudget;
    if (body.minBudget !== undefined) {
      const n = Number(body.minBudget);
      if (!Number.isFinite(n) || n < 0 || n > 50_000_000) {
        const err: any = new Error('Invalid minimum budget.');
        err.statusCode = 400;
        throw err;
      }
      minBudget = Math.round(n);
    }
    if (body.maxBudget !== undefined) {
      const n = Number(body.maxBudget);
      if (!Number.isFinite(n) || n < minBudget || n > 50_000_000) {
        const err: any = new Error('Invalid maximum budget.');
        err.statusCode = 400;
        throw err;
      }
      maxBudget = Math.round(n);
    }

    const channels: AlertChannelsConfig = { ...existing.channels };
    if (body.channels && typeof body.channels === 'object') {
      const ch = body.channels as Record<string, unknown>;
      if (typeof ch.email === 'boolean') channels.email = ch.email;
      if (typeof ch.push === 'boolean') channels.push = ch.push;
    }

    if (!channels.email && !channels.push) {
      const err: any = new Error('At least one channel (Email or Push) must remain enabled.');
      err.statusCode = 400;
      throw err;
    }

    let subscriberEmail = existing.subscriberEmail;
    if (body.subscriberEmail !== undefined) {
      const cleanedEmail = cleanText(body.subscriberEmail, 160).toLowerCase();
      if (cleanedEmail && !EMAIL_REGEX.test(cleanedEmail)) {
        const err: any = new Error('Please provide a valid email address.');
        err.statusCode = 400;
        throw err;
      }
      subscriberEmail = cleanedEmail || undefined;
    }

    if (channels.email && (!subscriberEmail || !EMAIL_REGEX.test(subscriberEmail))) {
      const err: any = new Error('A valid email address is required when Email alerts are enabled.');
      err.statusCode = 400;
      throw err;
    }

    const updated: PropertyAlertSubscription = {
      ...existing,
      title: body.title !== undefined ? cleanText(body.title, 120) || existing.title : existing.title,
      neighborhoods,
      propertyTypes,
      minBudget,
      maxBudget,
      bedrooms: VALID_BEDROOMS.includes(body.bedrooms as BedroomsRequirement)
        ? (body.bedrooms as BedroomsRequirement)
        : existing.bedrooms,
      amenities: Array.isArray(body.amenities)
        ? cleanStringArray(body.amenities, 20, 60)
        : existing.amenities,
      availabilityRequirement: VALID_AVAILABILITY.includes(
        body.availabilityRequirement as AvailabilityRequirement
      )
        ? (body.availabilityRequirement as AvailabilityRequirement)
        : existing.availabilityRequirement,
      channels,
      subscriberEmail,
      alertsEnabled:
        typeof body.alertsEnabled === 'boolean' ? body.alertsEnabled : existing.alertsEnabled,
      updatedAt: new Date().toISOString(),
    };

    this.subscriptions.set(id, updated);
    return sanitizeForClient(updated);
  }

  public deleteSubscription(id: string): boolean {
    return this.subscriptions.delete(id);
  }

  public matchesListing(sub: PropertyAlertSubscription, listing: ListingCandidatePayload): boolean {
    if (!sub.alertsEnabled) return false;

    const hoodHay = `${listing.neighborhood} ${listing.address || ''} ${listing.city || ''}`.toLowerCase();
    const anyNeighborhoodMatches =
      sub.neighborhoods.length === 0 ||
      sub.neighborhoods.some((loc) => {
        const q = loc.toLowerCase().trim();
        return q === 'any' || q === 'all' || q === 'all nairobi' || hoodHay.includes(q);
      });
    if (!anyNeighborhoodMatches) return false;

    const effectivePrice = listing.mode === 'bnb' ? listing.nightlyRate ?? listing.rentMonthly : listing.rentMonthly;
    if (sub.minBudget > 0 && effectivePrice < sub.minBudget) return false;
    if (sub.maxBudget > 0 && sub.maxBudget < 200000 && effectivePrice > sub.maxBudget) return false;

    if (sub.bedrooms !== 'Any') {
      const targetBeds = parseInt(sub.bedrooms, 10);
      if (Number.isFinite(targetBeds)) {
        if (targetBeds === 4) {
          if (listing.bedrooms < 4) return false;
        } else if (listing.bedrooms !== targetBeds) {
          return false;
        }
      }
    }

    if (sub.propertyTypes.length > 0) {
      const propTypeLower = (listing.propertyType || '').toLowerCase();
      const titleLower = (listing.title || '').toLowerCase();
      const matchedType = sub.propertyTypes.some((req) => {
        const reqLower = req.toLowerCase();
        if (reqLower.includes('bnb') || reqLower.includes('short stay')) {
          return listing.mode === 'bnb' || propTypeLower.includes('bnb') || titleLower.includes('bnb');
        }
        return (
          propTypeLower.includes(reqLower) ||
          titleLower.includes(reqLower) ||
          (reqLower.includes('1 bedroom') && listing.bedrooms === 1) ||
          (reqLower.includes('2 bedroom') && listing.bedrooms === 2) ||
          (reqLower.includes('3 bedroom') && listing.bedrooms === 3) ||
          ((reqLower.includes('bedsitter') || reqLower.includes('studio')) && listing.bedrooms === 0)
        );
      });
      if (!matchedType) return false;
    }

    return true;
  }

  public async dispatchSubscriptionAlert(
    sub: PropertyAlertSubscription,
    listing: ListingCandidatePayload
  ): Promise<{
    delivery: AlertDeliverySummary;
    pushPayload: {
      title: string;
      body: string;
      propertyId: string;
      ctaText: string;
    } | null;
    emailPreview?: {
      subject: string;
      recipientMasked: string;
      htmlBody: string;
    };
  }> {
    const safeTitle = escapeHtml(cleanText(listing.title, 120) || 'New Listing');
    const safeNeighborhood = escapeHtml(cleanText(listing.neighborhood, 80) || 'Nairobi');
    const safePropertyType = escapeHtml(cleanText(listing.propertyType, 80) || 'Property');
    const safeAlertName = escapeHtml(cleanText(sub.title, 120));
    const safeSubId = escapeHtml(sub.id);
    const effectiveRate = listing.mode === 'bnb' ? listing.nightlyRate ?? listing.rentMonthly : listing.rentMonthly;
    const priceLabel = `KSh ${Number(effectiveRate || 0).toLocaleString()}${listing.mode === 'bnb' ? '/night' : '/mo'}`;

    const pushPayload = sub.channels.push
      ? {
          title: `New home available in ${cleanText(listing.neighborhood, 60)}!`,
          body: `${cleanText(listing.propertyType, 50)} · ${priceLabel} matches your "${cleanText(sub.title, 60)}" alert.`,
          propertyId: cleanText(listing.id, 64),
          ctaText: 'View Property',
        }
      : null;

    let emailAttempted = false;
    let emailSent = false;
    let emailTransport: AlertDeliverySummary['emailTransport'] = 'SKIPPED';
    let emailStatusNote = 'Email channel disabled for this alert.';
    let emailPreview:
      | {
          subject: string;
          recipientMasked: string;
          htmlBody: string;
        }
      | undefined;

    if (sub.channels.email && sub.subscriberEmail && EMAIL_REGEX.test(sub.subscriberEmail)) {
      let userAllowsNewListingsEmail = true;
      if (sub.userId) {
        const prefs = authService.getEmailNotificationPreferences(sub.userId);
        if (prefs && prefs.newListings === false) {
          userAllowsNewListingsEmail = false;
          emailStatusNote = 'Paused by account Email Notification Preferences (New Listings off).';
        }
      }

      if (userAllowsNewListingsEmail) {
        emailAttempted = true;
        const subject = `New Listing Alert: ${cleanText(listing.propertyType, 50)} in ${cleanText(
          listing.neighborhood,
          50
        )} (${priceLabel})`;
        const htmlBody = `
          <div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <div style="background:#0F766E;padding:24px;color:#ffffff;">
              <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#ccfbf1;">Property Alert Match</p>
              <h2 style="margin:0;font-size:20px;line-height:1.3;">${safeTitle}</h2>
            </div>
            <div style="padding:24px;color:#0f172a;">
              <p style="margin:0 0 14px;font-size:14px;color:#334155;">
                A new listing matching your alert <strong>${safeAlertName}</strong> just became available.
              </p>
              <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px;">
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;">Neighborhood</td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:700;text-align:right;">${safeNeighborhood}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0;">Property Type</td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:700;text-align:right;border-top:1px solid #e2e8f0;">${safePropertyType}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#64748b;border-top:1px solid #e2e8f0;">Rate</td>
                  <td style="padding:10px 14px;font-size:15px;font-weight:800;color:#0F766E;text-align:right;border-top:1px solid #e2e8f0;">${escapeHtml(priceLabel)}</td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;color:#64748b;">Subscription ID: ${safeSubId}</p>
            </div>
          </div>
        `;
        const textBody = `New listing matching "${cleanText(sub.title, 80)}": ${cleanText(
          listing.title,
          100
        )} in ${cleanText(listing.neighborhood, 60)} (${cleanText(listing.propertyType, 60)}) — ${priceLabel}.`;

        const sendResult = await smtpService.sendMail({
          to: sub.subscriberEmail,
          subject,
          html: htmlBody,
          text: textBody,
          category: 'SYSTEM_ALERT',
          idempotencyKey: `property-alert/${sub.id}/${cleanText(listing.id, 64)}/${new Date().toISOString().slice(0, 13)}`,
          tags: [
            { name: 'subscription_id', value: sub.id },
            { name: 'property_id', value: cleanText(listing.id, 64) },
          ],
        });

        emailSent = sendResult.sent;
        emailTransport = sendResult.transport;
        emailStatusNote = sendResult.sent
          ? `Dispatched via ${sendResult.transport}`
          : sendResult.transport === 'NONE'
          ? 'Email queued & preview generated (configure SMTP in Admin to deliver externally).'
          : sendResult.error || 'Email delivery failed.';

        emailPreview = {
          subject,
          recipientMasked: sub.subscriberEmail,
          htmlBody,
        };
      }
    }

    const nowIso = new Date().toISOString();
    const delivery: AlertDeliverySummary = {
      timestamp: nowIso,
      propertyId: cleanText(listing.id, 64),
      propertyTitle: cleanText(listing.title, 120),
      emailAttempted,
      emailSent,
      emailTransport,
      emailStatusNote,
      pushDispatched: Boolean(pushPayload),
    };

    if (!sub.notifiedPropertyIds.includes(listing.id)) {
      sub.notifiedPropertyIds = [...sub.notifiedPropertyIds.slice(-49), listing.id];
    }
    sub.lastNotifiedAt = nowIso;
    sub.lastDelivery = delivery;
    sub.updatedAt = nowIso;
    this.subscriptions.set(sub.id, sub);

    return {
      delivery,
      pushPayload,
      ...(emailPreview ? { emailPreview } : {}),
    };
  }

  public async matchAndDispatchListing(listing: ListingCandidatePayload): Promise<{
    matchedCount: number;
    dispatches: Array<{
      subscriptionId: string;
      title: string;
      delivery: AlertDeliverySummary;
    }>;
  }> {
    const dispatches: Array<{
      subscriptionId: string;
      title: string;
      delivery: AlertDeliverySummary;
    }> = [];

    for (const sub of this.subscriptions.values()) {
      if (!sub.alertsEnabled) continue;
      if (sub.notifiedPropertyIds.includes(listing.id)) continue;
      if (!this.matchesListing(sub, listing)) continue;
      const result = await this.dispatchSubscriptionAlert(sub, listing);
      dispatches.push({
        subscriptionId: sub.id,
        title: sub.title,
        delivery: result.delivery,
      });
    }

    return {
      matchedCount: dispatches.length,
      dispatches,
    };
  }
}

export const propertyAlertService = new PropertyAlertService();

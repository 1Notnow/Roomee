import { authService } from './authService.ts';
import { phoneService } from './phoneService.ts';
import { talksasaSmsService, maskPhoneNumber } from './talksasaSmsService.ts';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';
import { viewingStateMachine } from './viewingStateMachine.ts';

export type SmsAlertType =
  | 'VIEWING_REMINDER'
  | 'HOST_ARRIVED'
  | 'PAYMENT_CONFIRMATION'
  | 'RESERVATION_CONFIRMED'
  | 'RENT_DUE_REMINDER'
  | 'MAINTENANCE_CARETAKER_ALERT'
  | 'TENANT_EMERGENCY_SOS'
  | 'VISITOR_PARKING_PERMIT'
  | 'SYSTEM_BROADCAST';

export type SmsNotificationCategory =
  | 'viewings'
  | 'payments'
  | 'reservations'
  | 'properties'
  | 'account'
  | 'safety';

export interface SmsAlertRule {
  key: SmsAlertType;
  name: string;
  category: SmsNotificationCategory;
  description: string;
  enabled: boolean;
  urgent: boolean;
  templateText: string;
  placeholders: string[];
  dispatchedCount: number;
  lastDispatchedAt: string | null;
}

export interface SmsAlertDispatchRecord {
  id: string;
  timestamp: string;
  alertType: SmsAlertType;
  category: SmsNotificationCategory;
  maskedRecipient: string;
  targetUserId?: string;
  messagePreview: string;
  characterCount: number;
  segmentCount: number;
  gateway: 'TALKSASA' | 'SANDBOX';
  status: 'SENT_TALKSASA' | 'SANDBOX_LOGGED' | 'SKIPPED_RULE' | 'FAILED';
  messageId?: string;
  error?: string;
  triggeredBy: string;
}

export interface SmsAudienceFilter {
  targetAudience: 'ALL' | 'HUNTERS' | 'HOSTS' | 'LANDLORDS' | 'TENANTS' | 'AGENTS';
}

function sanitizeSmsText(input: unknown): string {
  return String(input ?? '')
    .replace(/[\r\n\0\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const DEFAULT_RULES: Record<SmsAlertType, Omit<SmsAlertRule, 'dispatchedCount' | 'lastDispatchedAt'>> = {
  VIEWING_REMINDER: {
    key: 'VIEWING_REMINDER',
    name: 'Viewing Reminder & Confirmation',
    category: 'viewings',
    description: 'Notifies hunters when a host accepts or a scheduled property tour approaches.',
    enabled: true,
    urgent: true,
    templateText:
      'Roomee Viewing Reminder: {{hostName}} is confirmed for {{propertyTitle}} ({{viewingTime}}). Tour Ref: {{viewingId}}.',
    placeholders: ['hostName', 'propertyTitle', 'viewingTime', 'viewingId'],
  },
  HOST_ARRIVED: {
    key: 'HOST_ARRIVED',
    name: 'Host Arrived on Premises',
    category: 'viewings',
    description: 'Urgent arrival alert when the assigned caretaker/host enters the property geofence.',
    enabled: true,
    urgent: true,
    templateText:
      'Roomee Alert: Host {{hostName}} has arrived at {{propertyTitle}}. Meet at the main entrance to share your tour PIN.',
    placeholders: ['hostName', 'propertyTitle', 'viewingId'],
  },
  PAYMENT_CONFIRMATION: {
    key: 'PAYMENT_CONFIRMATION',
    name: 'Payment & Escrow Confirmation',
    category: 'payments',
    description: 'Instant receipt confirmation when M-Pesa, Paystack, or DPO rent/deposit settles.',
    enabled: true,
    urgent: true,
    templateText:
      'Roomee Payment Confirmed: KSh {{amount}} received via {{provider}} (Ref: {{reference}}) for {{propertyTitle}}.',
    placeholders: ['amount', 'provider', 'reference', 'propertyTitle'],
  },
  RESERVATION_CONFIRMED: {
    key: 'RESERVATION_CONFIRMED',
    name: 'Reservation Lock Confirmed',
    category: 'reservations',
    description: 'Notifies hunter when a unit hold transitions to an active exclusive reservation.',
    enabled: true,
    urgent: false,
    templateText:
      'Roomee Reservation Active: {{propertyTitle}} ({{unitNumber}}) is exclusively locked for you. Open app for tenancy onboarding.',
    placeholders: ['propertyTitle', 'unitNumber', 'reservationId'],
  },
  RENT_DUE_REMINDER: {
    key: 'RENT_DUE_REMINDER',
    name: 'Automated Rent Due Reminder',
    category: 'payments',
    description: 'Reminds tenants ahead of monthly rent due dates with invoice details.',
    enabled: true,
    urgent: false,
    templateText:
      'Roomee Rent Reminder: Monthly rent of KSh {{amount}} for {{propertyTitle}} ({{unitNumber}}) is due on {{dueDate}}.',
    placeholders: ['amount', 'propertyTitle', 'unitNumber', 'dueDate'],
  },
  SYSTEM_BROADCAST: {
    key: 'SYSTEM_BROADCAST',
    name: 'Operational Admin Broadcast',
    category: 'account',
    description: 'Direct operational or safety SMS broadcast sent by platform administrators.',
    enabled: true,
    urgent: true,
    templateText: 'Roomee Notice: {{message}}',
    placeholders: ['message'],
  },
  MAINTENANCE_CARETAKER_ALERT: {
    key: 'MAINTENANCE_CARETAKER_ALERT',
    name: 'Caretaker Maintenance Alert',
    category: 'safety',
    description: 'Urgent SMS alert sent to the assigned property caretaker when a tenant submits a maintenance issue.',
    enabled: true,
    urgent: true,
    templateText:
      'Roomee Maintenance Alert: {{tenantName}} reported "{{brokenItem}}" at {{propertyTitle}} ({{unitId}}) [{{priority}}]. {{photoCount}} photo(s) attached. Ticket: {{ticketId}}.',
    placeholders: ['tenantName', 'brokenItem', 'propertyTitle', 'unitId', 'priority', 'photoCount', 'ticketId'],
  },
  TENANT_EMERGENCY_SOS: {
    key: 'TENANT_EMERGENCY_SOS',
    name: 'Tenant Emergency SOS Alert',
    category: 'safety',
    description: 'Immediate high-priority SMS alert with tenant unit and live GPS coordinates sent to assigned/on-call caretakers.',
    enabled: true,
    urgent: true,
    templateText:
      'URGENT EMERGENCY SOS: {{tenantName}} ({{unitId}}, {{propertyTitle}}) triggered {{emergencyType}} SOS. Location: {{coordinates}} ({{mapLink}}). Ref: {{sosId}}.',
    placeholders: ['tenantName', 'unitId', 'propertyTitle', 'emergencyType', 'coordinates', 'mapLink', 'sosId'],
  },
  VISITOR_PARKING_PERMIT: {
    key: 'VISITOR_PARKING_PERMIT',
    name: 'Visitor Digital Parking Permit',
    category: 'properties',
    description: 'Issues a temporary digital parking permit code, bay assignment, and validity window via SMS to a tenant guest.',
    enabled: true,
    urgent: false,
    templateText:
      'Roomee Parking Permit {{permitCode}}: {{visitorName}}, Bay {{slotCode}} at {{propertyTitle}} (Host {{unitId}}) is reserved for {{vehiclePlate}} until {{validUntil}}. Present this SMS at gate.',
    placeholders: ['permitCode', 'visitorName', 'propertyTitle', 'unitId', 'slotCode', 'vehiclePlate', 'validUntil'],
  },
};

class SmsServiceManager {
  private rules: Map<SmsAlertType, SmsAlertRule> = new Map();
  private history: SmsAlertDispatchRecord[] = [];
  private globalSettings = {
    respectQuietHours: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  };

  constructor() {
    for (const def of Object.values(DEFAULT_RULES)) {
      this.rules.set(def.key, {
        ...def,
        dispatchedCount: 0,
        lastDispatchedAt: null,
      });
    }
  }

  getRules(): SmsAlertRule[] {
    return Array.from(this.rules.values()).map((r) => ({
      ...r,
      placeholders: [...r.placeholders],
    }));
  }

  updateRule(
    key: SmsAlertType,
    patch: { enabled?: boolean; urgent?: boolean; templateText?: string }
  ): SmsAlertRule {
    const rule = this.rules.get(key);
    if (!rule) {
      const err: any = new Error(`Unknown SMS alert rule '${key}'.`);
      err.statusCode = 404;
      throw err;
    }

    if (typeof patch.enabled === 'boolean') {
      rule.enabled = patch.enabled;
    }
    if (typeof patch.urgent === 'boolean') {
      rule.urgent = patch.urgent;
    }
    if (typeof patch.templateText === 'string') {
      const clean = sanitizeSmsText(patch.templateText);
      if (clean.length < 10 || clean.length > 480) {
        const err: any = new Error('SMS template text must be between 10 and 480 characters.');
        err.statusCode = 400;
        throw err;
      }
      rule.templateText = clean;
    }

    this.rules.set(key, rule);
    return { ...rule, placeholders: [...rule.placeholders] };
  }

  updateGlobalSettings(patch: {
    respectQuietHours?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
  }) {
    if (typeof patch.respectQuietHours === 'boolean') {
      this.globalSettings.respectQuietHours = patch.respectQuietHours;
    }
    if (typeof patch.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(patch.quietHoursStart)) {
      this.globalSettings.quietHoursStart = patch.quietHoursStart;
    }
    if (typeof patch.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(patch.quietHoursEnd)) {
      this.globalSettings.quietHoursEnd = patch.quietHoursEnd;
    }
    return { ...this.globalSettings };
  }

  getOverview() {
    const talksasa = talksasaSmsService.getSanitizedStatus();
    const sentTalksasa = this.history.filter((h) => h.status === 'SENT_TALKSASA').length;
    const sandboxLogged = this.history.filter((h) => h.status === 'SANDBOX_LOGGED').length;
    const failed = this.history.filter((h) => h.status === 'FAILED').length;

    return {
      talksasa,
      globalSettings: { ...this.globalSettings },
      rules: this.getRules(),
      metrics: {
        totalAlerts: this.history.length,
        sentViaTalksasa: sentTalksasa,
        sandboxLogged,
        failed,
      },
      recentAlerts: [...this.history],
    };
  }

  private renderTemplate(template: string, variables: Record<string, unknown>): string {
    const rendered = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, varName) => {
      const raw = variables[varName];
      if (raw === undefined || raw === null || String(raw).trim() === '') {
        return 'N/A';
      }
      return sanitizeSmsText(raw);
    });
    return sanitizeSmsText(rendered);
  }

  private recordHistory(entry: SmsAlertDispatchRecord) {
    this.history.unshift(entry);
    if (this.history.length > 150) {
      this.history = this.history.slice(0, 150);
    }
  }

  private resolveTargetPhone(params: { userId?: string; toPhone?: string; countryIso?: string }): {
    e164: string;
    resolvedUserId?: string;
  } {
    if (params.toPhone && params.toPhone.trim()) {
      const e164 = phoneService.normalizeOrThrow(params.toPhone.trim(), params.countryIso || 'KE');
      return { e164, resolvedUserId: params.userId };
    }

    if (params.userId) {
      const account = authService.findById(params.userId);
      if (account?.phoneE164) {
        return { e164: account.phoneE164, resolvedUserId: account.id };
      }
    }

    const err: any = new Error('A valid recipient phone number or user account phone is required.');
    err.statusCode = 400;
    throw err;
  }

  async dispatchRealtimeAlert(params: {
    alertType: SmsAlertType;
    userId?: string;
    toPhone?: string;
    countryIso?: string;
    variables?: Record<string, unknown>;
    customMessage?: string;
    triggeredBy?: string;
    categoryOverride?: SmsNotificationCategory;
    forceSandbox?: boolean;
    sandboxFallbackOnFailure?: boolean;
  }): Promise<SmsAlertDispatchRecord> {
    const rule = this.rules.get(params.alertType) || this.rules.get('SYSTEM_BROADCAST')!;
    const category = params.categoryOverride || rule.category;
    const triggeredBy = sanitizeSmsText(params.triggeredBy || 'SYSTEM_NOTIFICATION_EVENT');

    const { e164, resolvedUserId } = this.resolveTargetPhone({
      userId: params.userId,
      toPhone: params.toPhone,
      countryIso: params.countryIso,
    });

    const bodyText = params.customMessage?.trim()
      ? sanitizeSmsText(params.customMessage)
      : this.renderTemplate(rule.templateText, params.variables || {});

    const charCount = bodyText.length;
    const segmentCount = Math.max(1, Math.ceil(charCount / 160));
    const maskedRecipient = maskPhoneNumber(e164);
    const preview = bodyText.slice(0, 88) + (bodyText.length > 88 ? '…' : '');
    const recordId = `sms_mgr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    if (!rule.enabled) {
      const skipped: SmsAlertDispatchRecord = {
        id: recordId,
        timestamp: nowIso,
        alertType: params.alertType,
        category,
        maskedRecipient,
        targetUserId: resolvedUserId,
        messagePreview: preview,
        characterCount: charCount,
        segmentCount,
        gateway: talksasaSmsService.isConfigured() ? 'TALKSASA' : 'SANDBOX',
        status: 'SKIPPED_RULE',
        error: `Alert rule '${rule.name}' is currently paused.`,
        triggeredBy,
      };
      this.recordHistory(skipped);
      return skipped;
    }

    const smsCategory =
      params.alertType === 'PAYMENT_CONFIRMATION' || params.alertType === 'RENT_DUE_REMINDER'
        ? 'PAYMENT_RECEIPT'
        : params.alertType === 'RESERVATION_CONFIRMED'
        ? 'LEASE_NOTICE'
        : 'VIEWING_ALERT';

    let finalRecord: SmsAlertDispatchRecord;

    if (!params.forceSandbox && talksasaSmsService.isConfigured()) {
      let res: { sent: boolean; messageId?: string; error?: string };
      try {
        res = await talksasaSmsService.sendSms({
          to: e164,
          countryIso: params.countryIso || 'KE',
          message: bodyText,
          category: smsCategory,
        });
      } catch (err: any) {
        res = { sent: false, error: err?.message || 'TalkSasa request error' };
      }

      if (res.sent) {
        finalRecord = {
          id: recordId,
          timestamp: nowIso,
          alertType: params.alertType,
          category,
          maskedRecipient,
          targetUserId: resolvedUserId,
          messagePreview: preview,
          characterCount: charCount,
          segmentCount,
          gateway: 'TALKSASA',
          status: 'SENT_TALKSASA',
          messageId: res.messageId,
          triggeredBy,
        };
      } else if (params.sandboxFallbackOnFailure) {
        finalRecord = {
          id: recordId,
          timestamp: nowIso,
          alertType: params.alertType,
          category,
          maskedRecipient,
          targetUserId: resolvedUserId,
          messagePreview: preview,
          characterCount: charCount,
          segmentCount,
          gateway: 'SANDBOX',
          status: 'SANDBOX_LOGGED',
          messageId: `sbx_${Date.now().toString(36)}`,
          triggeredBy,
        };
      } else {
        finalRecord = {
          id: recordId,
          timestamp: nowIso,
          alertType: params.alertType,
          category,
          maskedRecipient,
          targetUserId: resolvedUserId,
          messagePreview: preview,
          characterCount: charCount,
          segmentCount,
          gateway: 'TALKSASA',
          status: 'FAILED',
          messageId: res.messageId,
          error: res.error,
          triggeredBy,
        };
      }
    } else {
      finalRecord = {
        id: recordId,
        timestamp: nowIso,
        alertType: params.alertType,
        category,
        maskedRecipient,
        targetUserId: resolvedUserId,
        messagePreview: preview,
        characterCount: charCount,
        segmentCount,
        gateway: 'SANDBOX',
        status: 'SANDBOX_LOGGED',
        messageId: `sbx_${Date.now().toString(36)}`,
        triggeredBy,
      };
    }

    rule.dispatchedCount += 1;
    rule.lastDispatchedAt = nowIso;
    this.rules.set(rule.key, rule);
    this.recordHistory(finalRecord);

    // Emit live event into existing WebSocket notification infrastructure
    const rtPayload = {
      smsAlertId: finalRecord.id,
      alertType: finalRecord.alertType,
      category: finalRecord.category,
      gateway: finalRecord.gateway,
      status: finalRecord.status,
      maskedRecipient: finalRecord.maskedRecipient,
      messageId: finalRecord.messageId,
      messagePreview: finalRecord.messagePreview,
      timestamp: finalRecord.timestamp,
    };

    try {
      realtimeHub.broadcast('SMS_ALERT_DISPATCHED' as any, 'admin:safety', rtPayload);
      if (resolvedUserId) {
        realtimeHub.broadcast('SMS_ALERT_DISPATCHED' as any, `user:${resolvedUserId}`, rtPayload);
      }
    } catch {
      // Realtime Hub may be idle during isolated unit invocation
    }

    return finalRecord;
  }

  async notifyViewingReminder(params: {
    viewingId: string;
    propertyTitle?: string;
    hostName?: string;
    viewingTime?: string;
    userId?: string;
    toPhone?: string;
  }) {
    const viewing = viewingStateMachine.getViewing(params.viewingId);
    const customerId = params.userId || viewing?.customer_id || 'user_mohammed';
    const propTitle = params.propertyTitle || viewing?.property_title || 'Nairobi Apartment Tour';
    const hostName = params.hostName || viewing?.host_name || 'Verified Host';
    const viewingTime = params.viewingTime || 'Today';

    return this.dispatchRealtimeAlert({
      alertType: 'VIEWING_REMINDER',
      userId: customerId,
      toPhone: params.toPhone,
      variables: {
        hostName,
        propertyTitle: propTitle,
        viewingTime,
        viewingId: params.viewingId,
      },
      triggeredBy: 'VIEWING_ENGINE',
    });
  }

  async notifyHostArrived(params: {
    viewingId: string;
    propertyTitle?: string;
    hostName?: string;
    userId?: string;
    toPhone?: string;
  }) {
    const viewing = viewingStateMachine.getViewing(params.viewingId);
    const customerId = params.userId || viewing?.customer_id || 'user_mohammed';
    const propTitle = params.propertyTitle || viewing?.property_title || 'Property Entrance';
    const hostName = params.hostName || viewing?.host_name || 'Your Host';

    return this.dispatchRealtimeAlert({
      alertType: 'HOST_ARRIVED',
      userId: customerId,
      toPhone: params.toPhone,
      variables: {
        hostName,
        propertyTitle: propTitle,
        viewingId: params.viewingId,
      },
      triggeredBy: 'HOST_ARRIVAL_CHECKIN',
    });
  }

  async notifyPaymentConfirmed(params: {
    amount: number;
    provider?: string;
    reference: string;
    propertyTitle?: string;
    userId?: string;
    toPhone?: string;
    forceSandbox?: boolean;
    sandboxFallbackOnFailure?: boolean;
  }) {
    const formattedAmt = Number(params.amount || 0).toLocaleString('en-KE');
    return this.dispatchRealtimeAlert({
      alertType: 'PAYMENT_CONFIRMATION',
      userId: params.userId || 'user_mohammed',
      toPhone: params.toPhone,
      variables: {
        amount: formattedAmt,
        provider: params.provider || 'M-Pesa',
        reference: params.reference,
        propertyTitle: params.propertyTitle || 'Roomee Escrow Deposit',
      },
      triggeredBy: 'PAYMENT_RECONCILIATION',
      forceSandbox: params.forceSandbox,
      sandboxFallbackOnFailure: params.sandboxFallbackOnFailure,
    });
  }

  async notifyReservationConfirmed(params: {
    reservationId: string;
    propertyTitle?: string;
    unitNumber?: string;
    userId?: string;
    toPhone?: string;
  }) {
    return this.dispatchRealtimeAlert({
      alertType: 'RESERVATION_CONFIRMED',
      userId: params.userId || 'user_mohammed',
      toPhone: params.toPhone,
      variables: {
        reservationId: params.reservationId,
        propertyTitle: params.propertyTitle || 'Sunrise Apartments',
        unitNumber: params.unitNumber || 'Unit 3B',
      },
      triggeredBy: 'RESERVATION_LOCK_ENGINE',
    });
  }

  async notifyRentReminder(params: {
    amount: number;
    dueDate: string;
    propertyTitle: string;
    unitNumber: string;
    userId?: string;
    toPhone?: string;
    forceSandbox?: boolean;
    sandboxFallbackOnFailure?: boolean;
  }) {
    const formattedAmt = Number(params.amount || 0).toLocaleString('en-KE');
    return this.dispatchRealtimeAlert({
      alertType: 'RENT_DUE_REMINDER',
      userId: params.userId || 'user_mohammed_tenant',
      toPhone: params.toPhone,
      variables: {
        amount: formattedAmt,
        dueDate: params.dueDate,
        propertyTitle: params.propertyTitle,
        unitNumber: params.unitNumber,
      },
      triggeredBy: 'RENT_BILLING_SCHEDULER',
      forceSandbox: params.forceSandbox,
      sandboxFallbackOnFailure: params.sandboxFallbackOnFailure,
    });
  }

  async notifyCaretakerMaintenance(params: {
    ticketId: string;
    tenantName: string;
    brokenItem: string;
    propertyTitle: string;
    unitId: string;
    priority: string;
    photoCount: number;
    caretakerId?: string;
    caretakerPhone?: string;
  }) {
    return this.dispatchRealtimeAlert({
      alertType: 'MAINTENANCE_CARETAKER_ALERT',
      userId: params.caretakerId || 'host_james',
      toPhone: params.caretakerPhone,
      variables: {
        ticketId: params.ticketId,
        tenantName: params.tenantName,
        brokenItem: params.brokenItem,
        propertyTitle: params.propertyTitle,
        unitId: params.unitId,
        priority: params.priority,
        photoCount: String(params.photoCount || 0),
      },
      triggeredBy: 'TENANT_MAINTENANCE_REPORT',
    });
  }

  async notifyCaretakerEmergencySos(params: {
    sosId: string;
    tenantName: string;
    propertyTitle: string;
    unitId: string;
    emergencyType: string;
    lat: number;
    lng: number;
    caretakerId?: string;
    caretakerPhone?: string;
  }) {
    const coords = `${params.lat.toFixed(5)}, ${params.lng.toFixed(5)}`;
    const mapLink = `https://maps.google.com/?q=${params.lat},${params.lng}`;
    return this.dispatchRealtimeAlert({
      alertType: 'TENANT_EMERGENCY_SOS',
      userId: params.caretakerId || 'host_james',
      toPhone: params.caretakerPhone,
      variables: {
        sosId: params.sosId,
        tenantName: params.tenantName,
        propertyTitle: params.propertyTitle,
        unitId: params.unitId,
        emergencyType: params.emergencyType,
        coordinates: coords,
        mapLink,
      },
      triggeredBy: 'TENANT_EMERGENCY_SOS',
    });
  }

  async issueVisitorParkingPermitSms(params: {
    permitId: string;
    permitCode: string;
    visitorName: string;
    visitorPhone: string;
    propertyTitle: string;
    unitId: string;
    slotCode: string;
    vehiclePlate: string;
    validUntil: string;
  }) {
    return this.dispatchRealtimeAlert({
      alertType: 'VISITOR_PARKING_PERMIT',
      userId: params.permitId,
      toPhone: params.visitorPhone,
      variables: {
        permitCode: params.permitCode,
        visitorName: params.visitorName,
        propertyTitle: params.propertyTitle,
        unitId: params.unitId,
        slotCode: params.slotCode,
        vehiclePlate: params.vehiclePlate,
        validUntil: params.validUntil,
      },
      triggeredBy: 'VISITOR_PARKING_MANAGEMENT',
    });
  }

  async sendAudienceBroadcast(params: {
    targetAudience: SmsAudienceFilter['targetAudience'];
    message: string;
    requestedBy: string;
  }) {
    const cleanMsg = sanitizeSmsText(params.message);
    if (!cleanMsg) {
      const err: any = new Error('Broadcast message text cannot be empty.');
      err.statusCode = 400;
      throw err;
    }

    const users = authService.listUsers().filter((u) => u.accountStatus !== 'SUSPENDED');
    const roleMatches = (userRoles: string[]): boolean => {
      switch (params.targetAudience) {
        case 'HUNTERS':
          return userRoles.includes('HUNTER');
        case 'HOSTS':
          return userRoles.includes('CARETAKER') || userRoles.includes('PROPERTY_MANAGER');
        case 'LANDLORDS':
          return userRoles.includes('LANDLORD');
        case 'TENANTS':
          return userRoles.includes('TENANT');
        case 'AGENTS':
          return userRoles.includes('AGENT');
        case 'ALL':
        default:
          return true;
      }
    };

    const recipients = new Map<string, { userId: string; phoneE164: string }>();
    for (const u of users) {
      const roles = Array.from(new Set([u.role, ...(u.grantedRoles || [])]));
      if (roleMatches(roles) && u.phoneE164 && !recipients.has(u.phoneE164)) {
        recipients.set(u.phoneE164, { userId: u.id, phoneE164: u.phoneE164 });
      }
    }

    const results: SmsAlertDispatchRecord[] = [];
    for (const rec of recipients.values()) {
      const entry = await this.dispatchRealtimeAlert({
        alertType: 'SYSTEM_BROADCAST',
        userId: rec.userId,
        toPhone: rec.phoneE164,
        variables: { message: cleanMsg },
        triggeredBy: `ADMIN_BROADCAST (${params.requestedBy})`,
      });
      results.push(entry);
    }

    return {
      success: true,
      targetAudience: params.targetAudience,
      recipientsCount: results.length,
      sentCount: results.filter((r) => r.status === 'SENT_TALKSASA').length,
      sandboxCount: results.filter((r) => r.status === 'SANDBOX_LOGGED').length,
      failedCount: results.filter((r) => r.status === 'FAILED').length,
      records: results,
    };
  }
}

export const smsServiceManager = new SmsServiceManager();

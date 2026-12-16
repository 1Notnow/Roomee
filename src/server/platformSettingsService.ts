export interface PlatformBrandConfig {
  platformName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  regionLabel: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string;
  receiptFooterText: string;
}

export interface PlatformOperationsConfig {
  reservationHoldFeeKes: number;
  reservationHoldMinutes: number;
  instantViewingFeeKes: number;
  hostDispatchRadiusKm: number;
  defaultDepositMonths: number;
  lateRentPenaltyPercent: number;
  platformVatPercent: number;
  escrowReleaseHours: number;
  viewingPinTtlMinutes: number;
  defaultCurrency: 'KES' | 'USD' | 'UGX' | 'TZS';
  requireLandlordKycBeforePublish: boolean;
  autoApproveVerifiedListings: boolean;
  allowGuestBrowsing: boolean;
  maintenanceMode: boolean;
  maintenanceBannerText: string;
}

export type PlatformSettingsSection =
  | 'BRAND'
  | 'OPERATIONS'
  | 'COMMISSIONS'
  | 'SMTP'
  | 'SMS_GATEWAY'
  | 'SMS_RULES'
  | 'PAYMENT_GATEWAYS'
  | 'EMAIL_TEMPLATES'
  | 'RESET';

export type ActivitySeverity = 'CRITICAL' | 'HIGH' | 'STANDARD';

export interface PlatformSettingsDiffField {
  field: string;
  label: string;
  before?: string;
  after?: string;
  isSecret?: boolean;
}

export interface ActorMetadata {
  actorEmail?: string;
  actorRole?: string;
  ipAddress?: string;
}

export interface PlatformSettingsAuditEntry {
  id: string;
  section: PlatformSettingsSection;
  action: string;
  severity: ActivitySeverity;
  changedKeys: string[];
  changedFields: PlatformSettingsDiffField[];
  summary: string;
  reason: string;
  updatedBy: string;
  actorEmail?: string;
  actorRole?: string;
  ipAddress?: string;
  updatedAt: string;
}

export interface ActivityLogQueryFilters {
  section?: string;
  severity?: string;
  search?: string;
  limit?: number;
}

export interface ActivityLogQueryResult {
  logs: PlatformSettingsAuditEntry[];
  stats: {
    total: number;
    criticalCount: number;
    highCount: number;
    standardCount: number;
    lastUpdatedAt: string | null;
    lastUpdatedBy: string | null;
  };
}

export interface PublicPlatformSettingsSnapshot {
  brand: PlatformBrandConfig;
  publicOps: {
    defaultCurrency: PlatformOperationsConfig['defaultCurrency'];
    reservationHoldFeeKes: number;
    reservationHoldMinutes: number;
    instantViewingFeeKes: number;
    defaultDepositMonths: number;
    allowGuestBrowsing: boolean;
    maintenanceMode: boolean;
    maintenanceBannerText: string;
  };
  updatedAt: string;
}

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+0-9()\s-]{6,24}$/;
const ALLOWED_CURRENCIES = new Set(['KES', 'USD', 'UGX', 'TZS']);

const VALID_SECTIONS = new Set<PlatformSettingsSection>([
  'BRAND',
  'OPERATIONS',
  'COMMISSIONS',
  'SMTP',
  'SMS_GATEWAY',
  'SMS_RULES',
  'PAYMENT_GATEWAYS',
  'EMAIL_TEMPLATES',
  'RESET',
]);

const VALID_SEVERITIES = new Set<ActivitySeverity>(['CRITICAL', 'HIGH', 'STANDARD']);

function sanitizePlainText(value: unknown, maxLen = 160): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isSensitiveFieldName(fieldName: string): boolean {
  const lower = fieldName.toLowerCase();
  if (lower.includes('publickey') || lower.includes('templatekey')) return false;
  return (
    lower.includes('pass') ||
    lower.includes('secret') ||
    lower.includes('token') ||
    lower.includes('apikey') ||
    lower.includes('api_key') ||
    lower.includes('credential')
  );
}

function redactDiffValue(value: unknown, forceSecret = false): string {
  const clean = sanitizePlainText(value, 180);
  if (!clean) return '—';
  if (!forceSecret) return clean;
  if (clean.startsWith('[') || clean.includes('••')) return clean;
  return '[redacted credential]';
}

function sanitizeChangedFields(fields: PlatformSettingsDiffField[]): PlatformSettingsDiffField[] {
  return fields.slice(0, 40).map((f) => {
    const field = sanitizePlainText(f.field, 80) || 'setting';
    const label = sanitizePlainText(f.label, 100) || field;
    const secret = Boolean(f.isSecret) || isSensitiveFieldName(field);
    return {
      field,
      label,
      ...(f.before !== undefined ? { before: redactDiffValue(f.before, secret) } : {}),
      ...(f.after !== undefined ? { after: redactDiffValue(f.after, secret) } : {}),
      ...(secret ? { isSecret: true } : {}),
    };
  });
}

function validateLogoUrl(raw: unknown): string {
  const candidate = String(raw ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!candidate) return '';
  if (candidate.length > 400) {
    const err: any = new Error('Logo URL cannot exceed 400 characters.');
    err.statusCode = 400;
    throw err;
  }

  // Allow safe root-relative paths like /assets/... (reject protocol-relative //evil.com)
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    return candidate;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    const err: any = new Error('Logo URL must be a valid https:// URL or relative /assets/... path.');
    err.statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    const err: any = new Error('Logo URL must use https://, http://, or a relative / path.');
    err.statusCode = 400;
    throw err;
  }

  return parsed.toString();
}

function assertHexColor(raw: unknown, fieldLabel: string): string {
  const clean = String(raw ?? '').trim();
  if (!HEX_COLOR_REGEX.test(clean)) {
    const err: any = new Error(`${fieldLabel} must be a 6-digit hex color (e.g. #0F766E).`);
    err.statusCode = 400;
    throw err;
  }
  return clean.toUpperCase();
}

function assertBoundedNumber(
  raw: unknown,
  fieldLabel: string,
  min: number,
  max: number,
  decimals = 0
): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    const err: any = new Error(`${fieldLabel} must be between ${min} and ${max}.`);
    err.statusCode = 400;
    throw err;
  }
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

const DEFAULT_BRAND: PlatformBrandConfig = {
  platformName: 'Roomee',
  tagline: 'Verified Student & Young Professional Housing in Kenya',
  supportEmail: 'support@roomee.co.ke',
  supportPhone: '+254 709 884 000',
  regionLabel: 'Nairobi Metro & Kenya',
  primaryColor: '#0F766E',
  accentColor: '#14B8A6',
  logoUrl: '',
  receiptFooterText: 'Roomee Escrow & Verified Leasing · Nairobi, Kenya',
};

const DEFAULT_OPERATIONS: PlatformOperationsConfig = {
  reservationHoldFeeKes: 1500,
  reservationHoldMinutes: 45,
  instantViewingFeeKes: 300,
  hostDispatchRadiusKm: 4.5,
  defaultDepositMonths: 1,
  lateRentPenaltyPercent: 5,
  platformVatPercent: 16,
  escrowReleaseHours: 24,
  viewingPinTtlMinutes: 30,
  defaultCurrency: 'KES',
  requireLandlordKycBeforePublish: true,
  autoApproveVerifiedListings: false,
  allowGuestBrowsing: true,
  maintenanceMode: false,
  maintenanceBannerText:
    'Scheduled platform maintenance is in progress. New bookings may take a few extra seconds.',
};

const BRAND_FIELD_LABELS: Record<keyof PlatformBrandConfig, string> = {
  platformName: 'Platform Name',
  tagline: 'Public Tagline',
  supportEmail: 'Support Email',
  supportPhone: 'Support Phone',
  regionLabel: 'Primary Region',
  primaryColor: 'Primary Brand Color',
  accentColor: 'Accent Color',
  logoUrl: 'Brand Logo URL',
  receiptFooterText: 'Receipt Footer Text',
};

const OPS_FIELD_LABELS: Record<keyof PlatformOperationsConfig, string> = {
  reservationHoldFeeKes: 'Reservation Hold Fee (KES)',
  reservationHoldMinutes: 'Hold Lock Timer (min)',
  instantViewingFeeKes: 'Instant Viewing Fee (KES)',
  hostDispatchRadiusKm: 'Host Dispatch Radius (km)',
  defaultDepositMonths: 'Deposit Multiplier (months)',
  lateRentPenaltyPercent: 'Late Rent Penalty (%)',
  platformVatPercent: 'Platform VAT (%)',
  escrowReleaseHours: 'Escrow Release Window (hrs)',
  viewingPinTtlMinutes: 'Viewing PIN TTL (min)',
  defaultCurrency: 'Default Currency',
  requireLandlordKycBeforePublish: 'Require Landlord KYC',
  autoApproveVerifiedListings: 'Auto-Approve Verified Listings',
  allowGuestBrowsing: 'Allow Guest Browsing',
  maintenanceMode: 'Platform Maintenance Mode',
  maintenanceBannerText: 'Maintenance Advisory Banner',
};

class PlatformSettingsService {
  private brand: PlatformBrandConfig = { ...DEFAULT_BRAND };
  private operations: PlatformOperationsConfig = { ...DEFAULT_OPERATIONS };
  private updatedAt: string = new Date().toISOString();
  private auditLog: PlatformSettingsAuditEntry[] = [
    {
      id: 'pset_init_001',
      section: 'OPERATIONS',
      action: 'SYSTEM_DEFAULTS_INITIALIZED',
      severity: 'STANDARD',
      changedKeys: ['platformName', 'reservationHoldFeeKes', 'platformVatPercent'],
      changedFields: [
        { field: 'platformName', label: 'Platform Name', after: DEFAULT_BRAND.platformName },
        {
          field: 'reservationHoldFeeKes',
          label: 'Reservation Hold Fee (KES)',
          after: String(DEFAULT_OPERATIONS.reservationHoldFeeKes),
        },
        {
          field: 'platformVatPercent',
          label: 'Platform VAT (%)',
          after: `${DEFAULT_OPERATIONS.platformVatPercent}%`,
        },
        {
          field: 'requireLandlordKycBeforePublish',
          label: 'Require Landlord KYC',
          after: String(DEFAULT_OPERATIONS.requireLandlordKycBeforePublish),
        },
      ],
      summary: 'Initialized default platform branding & financial operating policy',
      reason: 'System bootstrap defaults',
      updatedBy: 'SYSTEM',
      actorRole: 'SYSTEM',
      updatedAt: new Date().toISOString(),
    },
  ];

  private appendAudit(entry: Omit<PlatformSettingsAuditEntry, 'id' | 'updatedAt'>): PlatformSettingsAuditEntry {
    const now = new Date().toISOString();
    this.updatedAt = now;
    const record: PlatformSettingsAuditEntry = {
      id: `pset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
      changedFields: sanitizeChangedFields(entry.changedFields),
      updatedAt: now,
    };
    this.auditLog.unshift(record);
    if (this.auditLog.length > 250) {
      this.auditLog = this.auditLog.slice(0, 250);
    }
    return record;
  }

  getBrand(): PlatformBrandConfig {
    return { ...this.brand };
  }

  getOperations(): PlatformOperationsConfig {
    return { ...this.operations };
  }

  getAuditLog(): PlatformSettingsAuditEntry[] {
    return this.auditLog.map((e) => ({
      ...e,
      changedKeys: [...e.changedKeys],
      changedFields: e.changedFields.map((f) => ({ ...f })),
    }));
  }

  queryActivityLogs(filters: ActivityLogQueryFilters = {}): ActivityLogQueryResult {
    const allLogs = this.auditLog;
    const total = allLogs.length;
    const criticalCount = allLogs.filter((l) => l.severity === 'CRITICAL').length;
    const highCount = allLogs.filter((l) => l.severity === 'HIGH').length;
    const standardCount = allLogs.filter((l) => l.severity === 'STANDARD').length;
    const latest = allLogs[0] || null;

    const sectionFilter = sanitizePlainText(filters.section, 40).toUpperCase();
    const severityFilter = sanitizePlainText(filters.severity, 20).toUpperCase();
    const searchQuery = sanitizePlainText(filters.search, 120).toLowerCase();
    const rawLimit = Number(filters.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 250) : 100;

    const filtered = allLogs.filter((entry) => {
      if (sectionFilter && sectionFilter !== 'ALL') {
        if (VALID_SECTIONS.has(sectionFilter as PlatformSettingsSection) && entry.section !== sectionFilter) {
          return false;
        }
      }
      if (severityFilter && severityFilter !== 'ALL') {
        if (VALID_SEVERITIES.has(severityFilter as ActivitySeverity) && entry.severity !== severityFilter) {
          return false;
        }
      }
      if (searchQuery) {
        const haystack = [
          entry.section,
          entry.action,
          entry.summary,
          entry.reason,
          entry.updatedBy,
          entry.actorEmail || '',
          entry.actorRole || '',
          ...entry.changedKeys,
          ...entry.changedFields.map((f) => `${f.field} ${f.label} ${f.before || ''} ${f.after || ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchQuery)) return false;
      }
      return true;
    });

    return {
      logs: filtered.slice(0, limit).map((e) => ({
        ...e,
        changedKeys: [...e.changedKeys],
        changedFields: e.changedFields.map((f) => ({ ...f })),
      })),
      stats: {
        total,
        criticalCount,
        highCount,
        standardCount,
        lastUpdatedAt: latest ? latest.updatedAt : null,
        lastUpdatedBy: latest ? latest.updatedBy : null,
      },
    };
  }

  getPublicSnapshot(): PublicPlatformSettingsSnapshot {
    return {
      brand: this.getBrand(),
      publicOps: {
        defaultCurrency: this.operations.defaultCurrency,
        reservationHoldFeeKes: this.operations.reservationHoldFeeKes,
        reservationHoldMinutes: this.operations.reservationHoldMinutes,
        instantViewingFeeKes: this.operations.instantViewingFeeKes,
        defaultDepositMonths: this.operations.defaultDepositMonths,
        allowGuestBrowsing: this.operations.allowGuestBrowsing,
        maintenanceMode: this.operations.maintenanceMode,
        maintenanceBannerText: this.operations.maintenanceBannerText,
      },
      updatedAt: this.updatedAt,
    };
  }

  updateBrand(
    patch: Partial<PlatformBrandConfig>,
    updatedBy: string,
    reason = 'Super Admin brand customization update',
    actorMeta: ActorMetadata = {}
  ): PlatformBrandConfig {
    const prev = { ...this.brand };
    const next: PlatformBrandConfig = { ...this.brand };
    const changedKeys: string[] = [];
    const changedFields: PlatformSettingsDiffField[] = [];

    const recordBrandDiff = (key: keyof PlatformBrandConfig, afterVal: string) => {
      if (afterVal !== prev[key]) {
        changedKeys.push(key);
        changedFields.push({
          field: key,
          label: BRAND_FIELD_LABELS[key],
          before: prev[key] || '(empty)',
          after: afterVal || '(empty)',
        });
      }
      next[key] = afterVal;
    };

    if (patch.platformName !== undefined) {
      const cleanName = sanitizePlainText(patch.platformName, 40);
      if (cleanName.length < 2) {
        const err: any = new Error('Platform brand name must be at least 2 characters.');
        err.statusCode = 400;
        throw err;
      }
      recordBrandDiff('platformName', cleanName);
    }

    if (patch.tagline !== undefined) {
      const cleanTagline = sanitizePlainText(patch.tagline, 140);
      if (!cleanTagline) {
        const err: any = new Error('Platform tagline cannot be empty.');
        err.statusCode = 400;
        throw err;
      }
      recordBrandDiff('tagline', cleanTagline);
    }

    if (patch.supportEmail !== undefined) {
      const cleanEmail = sanitizePlainText(patch.supportEmail, 120).toLowerCase();
      if (!EMAIL_REGEX.test(cleanEmail)) {
        const err: any = new Error('Support email must be a valid email address.');
        err.statusCode = 400;
        throw err;
      }
      recordBrandDiff('supportEmail', cleanEmail);
    }

    if (patch.supportPhone !== undefined) {
      const cleanPhone = sanitizePlainText(patch.supportPhone, 24);
      if (!PHONE_REGEX.test(cleanPhone)) {
        const err: any = new Error('Support phone must be a valid contact number.');
        err.statusCode = 400;
        throw err;
      }
      recordBrandDiff('supportPhone', cleanPhone);
    }

    if (patch.regionLabel !== undefined) {
      const cleanRegion = sanitizePlainText(patch.regionLabel, 60);
      if (cleanRegion.length < 2) {
        const err: any = new Error('Primary region label must be at least 2 characters.');
        err.statusCode = 400;
        throw err;
      }
      recordBrandDiff('regionLabel', cleanRegion);
    }

    if (patch.primaryColor !== undefined) {
      const hex = assertHexColor(patch.primaryColor, 'Primary brand color');
      recordBrandDiff('primaryColor', hex);
    }

    if (patch.accentColor !== undefined) {
      const hex = assertHexColor(patch.accentColor, 'Accent brand color');
      recordBrandDiff('accentColor', hex);
    }

    if (patch.logoUrl !== undefined) {
      const safeLogoUrl = validateLogoUrl(patch.logoUrl);
      recordBrandDiff('logoUrl', safeLogoUrl);
    }

    if (patch.receiptFooterText !== undefined) {
      const cleanFooter = sanitizePlainText(patch.receiptFooterText, 140);
      recordBrandDiff('receiptFooterText', cleanFooter);
    }

    this.brand = next;
    const isContactOrNameChange =
      changedKeys.includes('platformName') ||
      changedKeys.includes('supportEmail') ||
      changedKeys.includes('supportPhone');

    this.appendAudit({
      section: 'BRAND',
      action: isContactOrNameChange ? 'BRAND_IDENTITY_UPDATED' : 'BRAND_THEME_UPDATED',
      severity: isContactOrNameChange ? 'HIGH' : 'STANDARD',
      changedKeys: changedKeys.length ? changedKeys : ['brandProfile'],
      changedFields,
      summary: `Updated platform branding (${changedKeys.length ? changedKeys.join(', ') : 'verified profile'})`,
      reason: sanitizePlainText(reason, 180) || 'Super Admin brand customization update',
      updatedBy: sanitizePlainText(updatedBy, 80) || 'SUPER_ADMIN',
      ...(actorMeta.actorEmail ? { actorEmail: sanitizePlainText(actorMeta.actorEmail, 120) } : {}),
      ...(actorMeta.actorRole ? { actorRole: sanitizePlainText(actorMeta.actorRole, 40) } : {}),
      ...(actorMeta.ipAddress ? { ipAddress: sanitizePlainText(actorMeta.ipAddress, 64) } : {}),
    });

    return this.getBrand();
  }

  updateOperations(
    patch: Partial<PlatformOperationsConfig>,
    updatedBy: string,
    reason = 'Super Admin operational policy update',
    actorMeta: ActorMetadata = {}
  ): PlatformOperationsConfig {
    const prev = { ...this.operations };
    const next: PlatformOperationsConfig = { ...this.operations };
    const changedKeys: string[] = [];
    const changedFields: PlatformSettingsDiffField[] = [];

    const recordOpsDiff = <K extends keyof PlatformOperationsConfig>(
      key: K,
      afterVal: PlatformOperationsConfig[K]
    ) => {
      if (afterVal !== prev[key]) {
        changedKeys.push(key);
        changedFields.push({
          field: key,
          label: OPS_FIELD_LABELS[key],
          before: String(prev[key]),
          after: String(afterVal),
        });
      }
      next[key] = afterVal;
    };

    if (patch.reservationHoldFeeKes !== undefined) {
      recordOpsDiff(
        'reservationHoldFeeKes',
        assertBoundedNumber(patch.reservationHoldFeeKes, 'Reservation Hold Fee', 0, 500000, 0)
      );
    }

    if (patch.reservationHoldMinutes !== undefined) {
      recordOpsDiff(
        'reservationHoldMinutes',
        assertBoundedNumber(patch.reservationHoldMinutes, 'Reservation Hold Lock Timer (minutes)', 5, 1440, 0)
      );
    }

    if (patch.instantViewingFeeKes !== undefined) {
      recordOpsDiff(
        'instantViewingFeeKes',
        assertBoundedNumber(patch.instantViewingFeeKes, 'Instant Viewing Fee', 0, 50000, 0)
      );
    }

    if (patch.hostDispatchRadiusKm !== undefined) {
      recordOpsDiff(
        'hostDispatchRadiusKm',
        assertBoundedNumber(patch.hostDispatchRadiusKm, 'Host Dispatch Radius (km)', 0.5, 100, 1)
      );
    }

    if (patch.defaultDepositMonths !== undefined) {
      recordOpsDiff(
        'defaultDepositMonths',
        assertBoundedNumber(patch.defaultDepositMonths, 'Default Security Deposit Multiplier (months)', 0, 12, 1)
      );
    }

    if (patch.lateRentPenaltyPercent !== undefined) {
      recordOpsDiff(
        'lateRentPenaltyPercent',
        assertBoundedNumber(patch.lateRentPenaltyPercent, 'Late Rent Penalty (%)', 0, 50, 2)
      );
    }

    if (patch.platformVatPercent !== undefined) {
      recordOpsDiff(
        'platformVatPercent',
        assertBoundedNumber(patch.platformVatPercent, 'Platform VAT (%)', 0, 50, 2)
      );
    }

    if (patch.escrowReleaseHours !== undefined) {
      recordOpsDiff(
        'escrowReleaseHours',
        assertBoundedNumber(patch.escrowReleaseHours, 'Escrow Release Window (hours)', 1, 720, 0)
      );
    }

    if (patch.viewingPinTtlMinutes !== undefined) {
      recordOpsDiff(
        'viewingPinTtlMinutes',
        assertBoundedNumber(patch.viewingPinTtlMinutes, 'Viewing PIN Validity (minutes)', 5, 180, 0)
      );
    }

    if (patch.defaultCurrency !== undefined) {
      const curr = String(patch.defaultCurrency).trim().toUpperCase();
      if (!ALLOWED_CURRENCIES.has(curr)) {
        const err: any = new Error('Default currency must be KES, USD, UGX, or TZS.');
        err.statusCode = 400;
        throw err;
      }
      recordOpsDiff('defaultCurrency', curr as PlatformOperationsConfig['defaultCurrency']);
    }

    const booleanKeys: Array<
      keyof Pick<
        PlatformOperationsConfig,
        | 'requireLandlordKycBeforePublish'
        | 'autoApproveVerifiedListings'
        | 'allowGuestBrowsing'
        | 'maintenanceMode'
      >
    > = [
      'requireLandlordKycBeforePublish',
      'autoApproveVerifiedListings',
      'allowGuestBrowsing',
      'maintenanceMode',
    ];

    for (const k of booleanKeys) {
      if (patch[k] !== undefined) {
        recordOpsDiff(k, Boolean(patch[k]));
      }
    }

    if (patch.maintenanceBannerText !== undefined) {
      const cleanBanner =
        sanitizePlainText(patch.maintenanceBannerText, 220) || DEFAULT_OPERATIONS.maintenanceBannerText;
      recordOpsDiff('maintenanceBannerText', cleanBanner);
    }

    this.operations = next;

    const maintenanceChanged = changedKeys.includes('maintenanceMode');
    const kycWeakened =
      changedKeys.includes('requireLandlordKycBeforePublish') && !next.requireLandlordKycBeforePublish;
    const autoApproveChanged = changedKeys.includes('autoApproveVerifiedListings');

    const severity: ActivitySeverity =
      maintenanceChanged || kycWeakened || autoApproveChanged
        ? 'CRITICAL'
        : changedKeys.length > 0
        ? 'HIGH'
        : 'STANDARD';

    const action = maintenanceChanged
      ? next.maintenanceMode
        ? 'MAINTENANCE_MODE_ENABLED'
        : 'MAINTENANCE_MODE_DISABLED'
      : kycWeakened
      ? 'KYC_PUBLISH_GATE_DISABLED'
      : 'OPERATIONAL_POLICY_UPDATED';

    this.appendAudit({
      section: 'OPERATIONS',
      action,
      severity,
      changedKeys: changedKeys.length ? changedKeys : ['operationsPolicy'],
      changedFields,
      summary: `Updated platform rules (${changedKeys.length ? changedKeys.join(', ') : 'policy confirmed'})`,
      reason: sanitizePlainText(reason, 180) || 'Super Admin operational policy update',
      updatedBy: sanitizePlainText(updatedBy, 80) || 'SUPER_ADMIN',
      ...(actorMeta.actorEmail ? { actorEmail: sanitizePlainText(actorMeta.actorEmail, 120) } : {}),
      ...(actorMeta.actorRole ? { actorRole: sanitizePlainText(actorMeta.actorRole, 40) } : {}),
      ...(actorMeta.ipAddress ? { ipAddress: sanitizePlainText(actorMeta.ipAddress, 64) } : {}),
    });

    return this.getOperations();
  }

  recordCommissionCustomizationAudit(
    changedCategories: string[],
    updatedBy: string,
    reason: string,
    changedFields: PlatformSettingsDiffField[] = [],
    actorMeta: ActorMetadata = {}
  ) {
    this.appendAudit({
      section: 'COMMISSIONS',
      action: 'COMMISSION_RATES_UPDATED',
      severity: 'HIGH',
      changedKeys: changedCategories,
      changedFields,
      summary: `Updated commission percentages for ${changedCategories.join(', ')}`,
      reason: sanitizePlainText(reason, 180) || 'Super Admin commission percentage update',
      updatedBy: sanitizePlainText(updatedBy, 80) || 'SUPER_ADMIN',
      ...(actorMeta.actorEmail ? { actorEmail: sanitizePlainText(actorMeta.actorEmail, 120) } : {}),
      ...(actorMeta.actorRole ? { actorRole: sanitizePlainText(actorMeta.actorRole, 40) } : {}),
      ...(actorMeta.ipAddress ? { ipAddress: sanitizePlainText(actorMeta.ipAddress, 64) } : {}),
    });
  }

  recordExternalConfigActivity(input: {
    section: PlatformSettingsSection;
    action: string;
    severity: ActivitySeverity;
    changedFields: PlatformSettingsDiffField[];
    changedKeys?: string[];
    summary: string;
    reason?: string;
    updatedBy: string;
    actorEmail?: string;
    actorRole?: string;
    ipAddress?: string;
  }): PlatformSettingsAuditEntry {
    const cleanSection = VALID_SECTIONS.has(input.section) ? input.section : 'OPERATIONS';
    const cleanSeverity = VALID_SEVERITIES.has(input.severity) ? input.severity : 'STANDARD';
    const keys =
      input.changedKeys && input.changedKeys.length > 0
        ? input.changedKeys.map((k) => sanitizePlainText(k, 60))
        : input.changedFields.map((f) => sanitizePlainText(f.field, 60));

    return this.appendAudit({
      section: cleanSection,
      action: sanitizePlainText(input.action, 60).toUpperCase() || 'CONFIG_UPDATED',
      severity: cleanSeverity,
      changedKeys: keys.length > 0 ? keys : [cleanSection.toLowerCase()],
      changedFields: input.changedFields,
      summary: sanitizePlainText(input.summary, 200) || 'Updated system configuration',
      reason: sanitizePlainText(input.reason, 180) || 'Super Admin settings update',
      updatedBy: sanitizePlainText(input.updatedBy, 80) || 'SUPER_ADMIN',
      ...(input.actorEmail ? { actorEmail: sanitizePlainText(input.actorEmail, 120) } : {}),
      ...(input.actorRole ? { actorRole: sanitizePlainText(input.actorRole, 40) } : {}),
      ...(input.ipAddress ? { ipAddress: sanitizePlainText(input.ipAddress, 64) } : {}),
    });
  }

  resetSection(scope: 'brand' | 'operations' | 'all', updatedBy: string, actorMeta: ActorMetadata = {}) {
    const changedFields: PlatformSettingsDiffField[] = [];
    if (scope === 'brand' || scope === 'all') {
      if (this.brand.platformName !== DEFAULT_BRAND.platformName) {
        changedFields.push({
          field: 'platformName',
          label: 'Platform Name',
          before: this.brand.platformName,
          after: DEFAULT_BRAND.platformName,
        });
      }
      if (this.brand.primaryColor !== DEFAULT_BRAND.primaryColor) {
        changedFields.push({
          field: 'primaryColor',
          label: 'Primary Brand Color',
          before: this.brand.primaryColor,
          after: DEFAULT_BRAND.primaryColor,
        });
      }
      this.brand = { ...DEFAULT_BRAND };
    }
    if (scope === 'operations' || scope === 'all') {
      if (this.operations.maintenanceMode !== DEFAULT_OPERATIONS.maintenanceMode) {
        changedFields.push({
          field: 'maintenanceMode',
          label: 'Platform Maintenance Mode',
          before: String(this.operations.maintenanceMode),
          after: String(DEFAULT_OPERATIONS.maintenanceMode),
        });
      }
      if (this.operations.reservationHoldFeeKes !== DEFAULT_OPERATIONS.reservationHoldFeeKes) {
        changedFields.push({
          field: 'reservationHoldFeeKes',
          label: 'Reservation Hold Fee (KES)',
          before: String(this.operations.reservationHoldFeeKes),
          after: String(DEFAULT_OPERATIONS.reservationHoldFeeKes),
        });
      }
      this.operations = { ...DEFAULT_OPERATIONS };
    }
    this.appendAudit({
      section: 'RESET',
      action: `FACTORY_RESET_${scope.toUpperCase()}`,
      severity: 'CRITICAL',
      changedKeys: [scope],
      changedFields:
        changedFields.length > 0
          ? changedFields
          : [{ field: 'scope', label: 'Reset Scope', before: 'Custom overrides', after: `Defaults (${scope})` }],
      summary: `Restored ${scope === 'all' ? 'all platform & brand settings' : `${scope} settings`} to Roomee factory defaults`,
      reason: 'Super Admin factory reset',
      updatedBy: sanitizePlainText(updatedBy, 80) || 'SUPER_ADMIN',
      ...(actorMeta.actorEmail ? { actorEmail: sanitizePlainText(actorMeta.actorEmail, 120) } : {}),
      ...(actorMeta.actorRole ? { actorRole: sanitizePlainText(actorMeta.actorRole, 40) } : {}),
      ...(actorMeta.ipAddress ? { ipAddress: sanitizePlainText(actorMeta.ipAddress, 64) } : {}),
    });
    return {
      brand: this.getBrand(),
      operations: this.getOperations(),
    };
  }
}

export const platformSettingsService = new PlatformSettingsService();

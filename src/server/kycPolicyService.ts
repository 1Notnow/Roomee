import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  KycAcceptedFormat,
  KycPolicyAuditEntry,
  KycPolicySnapshot,
  KycPortalKey,
  PortalKycDocumentRequirement,
  PortalKycPolicy,
} from '../types/kycPolicy.ts';

class KycPolicyError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'KycPolicyError';
    this.statusCode = statusCode;
  }
}

const DATA_DIR = path.resolve(process.cwd(), '.roomee-data');
const PRIMARY_POLICY_STORE_FILE = path.join(DATA_DIR, 'kyc-policy-v1.json');
const FALLBACK_POLICY_STORE_FILE = path.join(os.tmpdir(), 'roomee-kyc-policy-v1.json');
const VALID_PORTALS = new Set<KycPortalKey>(['LANDLORD', 'AGENT', 'HOST', 'TENANT', 'HUNTER']);
const VALID_FORMATS = new Set<KycAcceptedFormat>([
  'IMAGE_OR_PDF',
  'IMAGE_ONLY',
  'PDF_ONLY',
  'REFERENCE_ONLY',
]);

function sanitizePlain(value: unknown, maxLen = 200): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function makeDocKey(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return slug || `doc_${Date.now().toString(36)}`;
}

export function normalizePortalKey(rawRole?: string | null): KycPortalKey {
  const upper = String(rawRole || '').trim().toUpperCase();
  if (upper === 'AGENT') return 'AGENT';
  if (upper === 'HOST' || upper === 'CARETAKER' || upper === 'PROPERTY_MANAGER') return 'HOST';
  if (upper === 'TENANT') return 'TENANT';
  if (upper === 'HUNTER') return 'HUNTER';
  return 'LANDLORD';
}

function createDefaultSnapshot(): KycPolicySnapshot {
  const now = new Date().toISOString();

  const makeDoc = (
    id: string,
    docKey: string,
    label: string,
    description: string,
    opts?: Partial<
      Pick<
        PortalKycDocumentRequirement,
        'acceptedFormats' | 'requiresReferenceNumber' | 'requiresFileUpload' | 'enabled' | 'required'
      >
    >
  ): PortalKycDocumentRequirement => ({
    id,
    docKey,
    label,
    description,
    acceptedFormats: opts?.acceptedFormats || 'IMAGE_OR_PDF',
    requiresReferenceNumber: opts?.requiresReferenceNumber ?? false,
    requiresFileUpload: opts?.requiresFileUpload ?? true,
    enabled: opts?.enabled ?? true,
    required: opts?.required ?? true,
    isBuiltIn: true,
    updatedAt: now,
  });

  const portals: Record<KycPortalKey, PortalKycPolicy> = {
    LANDLORD: {
      portal: 'LANDLORD',
      portalLabel: 'Landlord / Property Owner Portal',
      description:
        'Identity, property ownership authority, and payout account verification before listing units or receiving rent disbursements.',
      kycEnabled: true,
      documents: [
        makeDoc(
          'landlord_gov_id',
          'government_id',
          'Kenya National ID or Passport',
          'Front & back clear scan matching landlord account name and ID number.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'landlord_selfie',
          'selfie_liveness',
          'Live Selfie Biometric Check',
          'Real-time camera selfie confirming the account holder matches their ID.',
          {
            acceptedFormats: 'IMAGE_ONLY',
            requiresReferenceNumber: false,
            requiresFileUpload: true,
            enabled: true,
            required: true,
          }
        ),
        makeDoc(
          'landlord_title_deed',
          'property_authority_doc',
          'Title Deed, Certificate of Lease, or Management Contract',
          'Proof of ownership or legal authority to let units with LR / Title number.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'landlord_kra_pin',
          'kra_pin',
          'KRA PIN & Tax Compliance Certificate',
          'Valid Kenya Revenue Authority PIN for rental income compliance.',
          { requiresReferenceNumber: true, requiresFileUpload: false, enabled: true, required: false }
        ),
        makeDoc(
          'landlord_payout_mandate',
          'payout_ownership',
          'Payout Account Ownership (M-Pesa / Bank)',
          'Verified M-Pesa Paybill/Till or bank settlement account matching the owner.',
          {
            acceptedFormats: 'REFERENCE_ONLY',
            requiresReferenceNumber: true,
            requiresFileUpload: false,
            enabled: true,
            required: true,
          }
        ),
        makeDoc(
          'landlord_cr12',
          'corporate_cr12',
          'CR12 & Certificate of Incorporation (Corporate)',
          'Required only if onboarding under a registered property company.',
          {
            acceptedFormats: 'PDF_ONLY',
            requiresReferenceNumber: true,
            requiresFileUpload: true,
            enabled: true,
            required: false,
          }
        ),
      ],
      updatedAt: now,
    },
    AGENT: {
      portal: 'AGENT',
      portalLabel: 'Real Estate Agent Portal',
      description:
        'Practitioner licensing and identity checks before agents can publish listings or collect placement commissions.',
      kycEnabled: true,
      documents: [
        makeDoc(
          'agent_gov_id',
          'government_id',
          'Kenya National ID or Passport',
          'Government-issued photo identification for the practicing agent.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'agent_earb_license',
          'earb_license',
          'EARB Practicing Certificate & Agency Mandate',
          'Estate Agents Registration Board practicing license number and certificate.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'agent_kra_pin',
          'kra_pin',
          'Agent KRA PIN Certificate',
          'Tax PIN used on commission disbursement statements.',
          { requiresReferenceNumber: true, requiresFileUpload: false, enabled: true, required: false }
        ),
        makeDoc(
          'agent_payout',
          'payout_ownership',
          'Commission Payout Till / Bank Details',
          'Verified payout destination for referral and lease commissions.',
          {
            acceptedFormats: 'REFERENCE_ONLY',
            requiresReferenceNumber: true,
            requiresFileUpload: false,
            enabled: true,
            required: false,
          }
        ),
      ],
      updatedAt: now,
    },
    HOST: {
      portal: 'HOST',
      portalLabel: 'Viewing Host / Caretaker Portal',
      description:
        'Field concierge and caretaker identity screening before dispatching on-demand property tours.',
      kycEnabled: true,
      documents: [
        makeDoc(
          'host_gov_id',
          'government_id',
          'Kenya National ID or Passport',
          'Verified ID displayed to Hunters on arrival for safety.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'host_selfie',
          'selfie_liveness',
          'Live Selfie Portrait',
          'Biometric check matching caretaker badge profile photo.',
          {
            acceptedFormats: 'IMAGE_ONLY',
            requiresReferenceNumber: false,
            requiresFileUpload: true,
            enabled: true,
            required: true,
          }
        ),
        makeDoc(
          'host_appointment',
          'caretaker_appointment',
          'Property Caretaker Appointment Letter',
          'Signed authorization from the building landlord or property manager.',
          { requiresReferenceNumber: false, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'host_good_conduct',
          'good_conduct_cert',
          'Certificate of Good Conduct (DCI)',
          'Optional background clearance certificate for VIP concierge tier.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: false, required: false }
        ),
      ],
      updatedAt: now,
    },
    TENANT: {
      portal: 'TENANT',
      portalLabel: 'Tenant Resident Portal',
      description:
        'Optional identity verification for active lease holders accessing smart locks, rent invoices, and deposit records.',
      kycEnabled: false,
      documents: [
        makeDoc(
          'tenant_gov_id',
          'government_id',
          'Kenya National ID or Passport',
          'Used to match digital lease signatory details.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'tenant_lease_ref',
          'lease_confirmation',
          'Signed Tenancy Agreement / Employer Letter',
          'Optional tenancy reference uploaded during move-in.',
          { requiresReferenceNumber: false, requiresFileUpload: true, enabled: true, required: false }
        ),
      ],
      updatedAt: now,
    },
    HUNTER: {
      portal: 'HUNTER',
      portalLabel: 'House Hunter Portal',
      description:
        'Optional pre-screening for apartment hunters booking instant viewings or 24-hour escrow reservations.',
      kycEnabled: false,
      documents: [
        makeDoc(
          'hunter_gov_id',
          'government_id',
          'Kenya National ID / Student ID / Passport',
          'Confirms identity prior to gated estate entry or smart-lock self-tours.',
          { requiresReferenceNumber: true, requiresFileUpload: true, enabled: true, required: true }
        ),
        makeDoc(
          'hunter_selfie',
          'selfie_liveness',
          'Quick Selfie Verification',
          'Matches hunter ID for unattended smart-lock access.',
          {
            acceptedFormats: 'IMAGE_ONLY',
            requiresReferenceNumber: false,
            requiresFileUpload: true,
            enabled: false,
            required: false,
          }
        ),
      ],
      updatedAt: now,
    },
  };

  return {
    portals,
    auditLog: [
      {
        id: 'kyc_pol_seed_1',
        portal: 'LANDLORD',
        actor: 'System Compliance Policy',
        action: 'INITIALIZED',
        summary:
          'Default KYC rules initialized (Landlord, Agent, and Host portals active; Tenant and Hunter optional).',
        timestamp: now,
      },
    ],
  };
}

class KycPolicyServiceStore {
  private snapshot: KycPolicySnapshot;

  constructor() {
    this.snapshot = this.loadState();
  }

  private loadState(): KycPolicySnapshot {
    for (const candidate of [PRIMARY_POLICY_STORE_FILE, FALLBACK_POLICY_STORE_FILE]) {
      try {
        if (fs.existsSync(candidate)) {
          const raw = fs.readFileSync(candidate, 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed?.portals?.LANDLORD && parsed?.portals?.AGENT && parsed?.portals?.HOST) {
            return {
              portals: parsed.portals,
              auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
            };
          }
        }
      } catch {
        // Try next candidate
      }
    }
    return createDefaultSnapshot();
  }

  private persist(): void {
    const serialized = JSON.stringify(this.snapshot, null, 2);
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(PRIMARY_POLICY_STORE_FILE, serialized, 'utf8');
      return;
    } catch {
      // Fallback to temp directory if workspace root is read-only
    }
    try {
      fs.writeFileSync(FALLBACK_POLICY_STORE_FILE, serialized, 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }

  private recordAudit(
    portal: KycPortalKey,
    actor: string,
    action: string,
    summary: string
  ): void {
    this.snapshot.auditLog.unshift({
      id: `kyc_aud_${randomUUID().slice(0, 8)}`,
      portal,
      actor: sanitizePlain(actor, 80) || 'SUPER_ADMIN',
      action,
      summary: sanitizePlain(summary, 280),
      timestamp: new Date().toISOString(),
    });
    if (this.snapshot.auditLog.length > 150) {
      this.snapshot.auditLog = this.snapshot.auditLog.slice(0, 150);
    }
  }

  private requirePortal(rawPortal: string): PortalKycPolicy {
    const key = String(rawPortal || '').trim().toUpperCase() as KycPortalKey;
    if (!VALID_PORTALS.has(key)) {
      throw new KycPolicyError(
        `Invalid portal '${rawPortal}'. Allowed portals: LANDLORD, AGENT, HOST, TENANT, HUNTER.`
      );
    }
    return this.snapshot.portals[key];
  }

  getAdminSnapshot(): KycPolicySnapshot {
    return JSON.parse(JSON.stringify(this.snapshot));
  }

  getPublicPolicyForPortal(rawPortal: string): PortalKycPolicy {
    const policy = this.requirePortal(rawPortal);
    return {
      ...JSON.parse(JSON.stringify(policy)),
      documents: policy.documents.filter((d) => d.enabled),
    };
  }

  getPublicAllPortals(): Record<KycPortalKey, PortalKycPolicy> {
    const result = {} as Record<KycPortalKey, PortalKycPolicy>;
    (Array.from(VALID_PORTALS) as KycPortalKey[]).forEach((key) => {
      result[key] = this.getPublicPolicyForPortal(key);
    });
    return result;
  }

  setPortalKycEnabled(
    rawPortal: string,
    kycEnabled: boolean,
    actorName: string
  ): KycPolicySnapshot {
    const policy = this.requirePortal(rawPortal);
    const nextEnabled = Boolean(kycEnabled);
    policy.kycEnabled = nextEnabled;
    policy.updatedAt = new Date().toISOString();
    policy.updatedBy = actorName;

    this.recordAudit(
      policy.portal,
      actorName,
      nextEnabled ? 'ENABLE_PORTAL_KYC' : 'DISABLE_PORTAL_KYC',
      `${policy.portalLabel} KYC verification set to ${nextEnabled ? 'ENABLED' : 'DISABLED'}.`
    );
    this.persist();
    return this.getAdminSnapshot();
  }

  addPortalDocument(
    rawPortal: string,
    input: {
      label?: unknown;
      docKey?: unknown;
      description?: unknown;
      acceptedFormats?: unknown;
      requiresReferenceNumber?: unknown;
      requiresFileUpload?: unknown;
      enabled?: unknown;
      required?: unknown;
    },
    actorName: string
  ): KycPolicySnapshot {
    const policy = this.requirePortal(rawPortal);
    const label = sanitizePlain(input.label, 120);
    if (!label || label.length < 2) {
      throw new KycPolicyError('Document label must be at least 2 characters.');
    }

    const description = sanitizePlain(input.description, 260);
    const docKey = sanitizePlain(input.docKey, 50) || makeDocKey(label);
    const duplicate = policy.documents.some(
      (d) => d.docKey.toLowerCase() === docKey.toLowerCase()
    );
    const finalDocKey = duplicate ? `${docKey}_${randomUUID().slice(0, 4)}` : docKey;

    const acceptedFormats = VALID_FORMATS.has(input.acceptedFormats as KycAcceptedFormat)
      ? (input.acceptedFormats as KycAcceptedFormat)
      : 'IMAGE_OR_PDF';

    const now = new Date().toISOString();
    const doc: PortalKycDocumentRequirement = {
      id: `${policy.portal.toLowerCase()}_doc_${randomUUID().slice(0, 8)}`,
      docKey: finalDocKey,
      label,
      description: description || `Required ${label} verification record.`,
      acceptedFormats,
      requiresReferenceNumber: Boolean(input.requiresReferenceNumber),
      requiresFileUpload:
        acceptedFormats === 'REFERENCE_ONLY'
          ? false
          : input.requiresFileUpload !== false,
      enabled: input.enabled !== false,
      required: input.required !== false,
      isBuiltIn: false,
      updatedAt: now,
    };

    policy.documents.push(doc);
    policy.updatedAt = now;
    policy.updatedBy = actorName;

    this.recordAudit(
      policy.portal,
      actorName,
      'ADD_DOCUMENT',
      `Added '${doc.label}' (${doc.required ? 'Required' : 'Optional'}, ${doc.enabled ? 'Enabled' : 'Disabled'}) to ${policy.portal}.`
    );
    this.persist();
    return this.getAdminSnapshot();
  }

  updatePortalDocument(
    rawPortal: string,
    docId: string,
    patch: Partial<{
      label: unknown;
      description: unknown;
      acceptedFormats: unknown;
      requiresReferenceNumber: unknown;
      requiresFileUpload: unknown;
      enabled: unknown;
      required: unknown;
    }>,
    actorName: string
  ): KycPolicySnapshot {
    const policy = this.requirePortal(rawPortal);
    const idx = policy.documents.findIndex((d) => d.id === docId);
    if (idx === -1) {
      throw new KycPolicyError('KYC document rule not found.', 404);
    }
    const existing = policy.documents[idx];

    const label = patch.label !== undefined ? sanitizePlain(patch.label, 120) : existing.label;
    if (!label || label.length < 2) {
      throw new KycPolicyError('Document label cannot be empty.');
    }

    const description =
      patch.description !== undefined
        ? sanitizePlain(patch.description, 260)
        : existing.description;

    const acceptedFormats = VALID_FORMATS.has(patch.acceptedFormats as KycAcceptedFormat)
      ? (patch.acceptedFormats as KycAcceptedFormat)
      : existing.acceptedFormats;

    const nextEnabled = typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled;
    const nextRequired =
      typeof patch.required === 'boolean' ? patch.required : existing.required;

    const now = new Date().toISOString();
    policy.documents[idx] = {
      ...existing,
      label,
      description,
      acceptedFormats,
      requiresReferenceNumber:
        typeof patch.requiresReferenceNumber === 'boolean'
          ? patch.requiresReferenceNumber
          : existing.requiresReferenceNumber,
      requiresFileUpload:
        acceptedFormats === 'REFERENCE_ONLY'
          ? false
          : typeof patch.requiresFileUpload === 'boolean'
          ? patch.requiresFileUpload
          : existing.requiresFileUpload,
      enabled: nextEnabled,
      required: nextRequired,
      updatedAt: now,
    };

    policy.updatedAt = now;
    policy.updatedBy = actorName;

    this.recordAudit(
      policy.portal,
      actorName,
      'UPDATE_DOCUMENT',
      `Updated '${label}' on ${policy.portal}: ${nextEnabled ? 'Enabled' : 'Disabled'} · ${nextRequired ? 'Required' : 'Optional'}.`
    );
    this.persist();
    return this.getAdminSnapshot();
  }

  removePortalDocument(
    rawPortal: string,
    docId: string,
    actorName: string
  ): KycPolicySnapshot {
    const policy = this.requirePortal(rawPortal);
    const target = policy.documents.find((d) => d.id === docId);
    if (!target) {
      throw new KycPolicyError('KYC document rule not found.', 404);
    }

    policy.documents = policy.documents.filter((d) => d.id !== docId);
    policy.updatedAt = new Date().toISOString();
    policy.updatedBy = actorName;

    this.recordAudit(
      policy.portal,
      actorName,
      'REMOVE_DOCUMENT',
      `Removed document rule '${target.label}' from ${policy.portal}.`
    );
    this.persist();
    return this.getAdminSnapshot();
  }

  validateSubmissionAgainstPolicy(
    rawPortal: string,
    payload: {
      idNumber?: unknown;
      kraPin?: unknown;
      lrNumber?: unknown;
      payoutAccount?: unknown;
      selfieVerified?: unknown;
      submittedDocuments?: unknown;
    }
  ): {
    policy: PortalKycPolicy;
    normalizedSubmittedDocs: Array<{
      docId?: string;
      docKey: string;
      label: string;
      referenceNumber?: string;
      fileName?: string;
    }>;
  } {
    const policy = this.getPublicPolicyForPortal(rawPortal);
    if (!policy.kycEnabled) {
      throw new KycPolicyError(
        `KYC verification is currently disabled for the ${policy.portalLabel} by the Super Admin.`,
        403
      );
    }

    const rawSubmitted = Array.isArray(payload.submittedDocuments)
      ? payload.submittedDocuments
      : [];

    const normalizedSubmittedDocs = rawSubmitted
      .filter((item) => item && typeof item === 'object')
      .slice(0, 30)
      .map((item: any) => ({
        docId: sanitizePlain(item.docId, 80) || undefined,
        docKey: sanitizePlain(item.docKey, 60),
        label: sanitizePlain(item.label, 120) || sanitizePlain(item.docKey, 60),
        referenceNumber: sanitizePlain(item.referenceNumber, 80) || undefined,
        fileName: sanitizePlain(item.fileName, 160) || undefined,
      }))
      .filter((d) => Boolean(d.docKey || d.docId));

    const findMatchingSubmission = (doc: PortalKycDocumentRequirement) =>
      normalizedSubmittedDocs.find(
        (s) =>
          (s.docId && s.docId === doc.id) ||
          s.docKey.toLowerCase() === doc.docKey.toLowerCase()
      );

    for (const reqDoc of policy.documents) {
      if (!reqDoc.enabled || !reqDoc.required) continue;

      const match = findMatchingSubmission(reqDoc);
      const refVal = match?.referenceNumber || '';
      const fileVal = match?.fileName || '';

      // Support built-in legacy fields smoothly in addition to submittedDocuments
      let hasLegacyRef = false;
      let hasLegacyFileOrFlag = false;
      if (reqDoc.docKey === 'government_id') {
        const idNum = sanitizePlain(payload.idNumber, 40);
        hasLegacyRef = idNum.length >= 4;
        hasLegacyFileOrFlag = hasLegacyRef;
      } else if (reqDoc.docKey === 'property_authority_doc' || reqDoc.docKey === 'earb_license') {
        const lr = sanitizePlain(payload.lrNumber, 60);
        hasLegacyRef = lr.length >= 2;
        hasLegacyFileOrFlag = hasLegacyRef;
      } else if (reqDoc.docKey === 'kra_pin') {
        const kra = sanitizePlain(payload.kraPin, 24);
        hasLegacyRef = kra.length >= 4;
        hasLegacyFileOrFlag = hasLegacyRef;
      } else if (reqDoc.docKey === 'payout_ownership') {
        const payout = sanitizePlain(payload.payoutAccount, 60);
        hasLegacyRef = payout.length >= 3;
        hasLegacyFileOrFlag = hasLegacyRef;
      } else if (reqDoc.docKey === 'selfie_liveness') {
        hasLegacyFileOrFlag = Boolean(payload.selfieVerified);
      }

      if (reqDoc.requiresReferenceNumber && refVal.length < 2 && !hasLegacyRef) {
        throw new KycPolicyError(
          `Missing required reference number for "${reqDoc.label}".`,
          400
        );
      }

      if (reqDoc.requiresFileUpload && !fileVal && !hasLegacyFileOrFlag && !refVal) {
        throw new KycPolicyError(
          `Please attach or provide "${reqDoc.label}" as required for ${policy.portalLabel}.`,
          400
        );
      }
    }

    return { policy, normalizedSubmittedDocs };
  }
}

export const kycPolicyService = new KycPolicyServiceStore();

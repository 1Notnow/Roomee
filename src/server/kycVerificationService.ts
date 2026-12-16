import { commissionEngine } from './commissionEngine.ts';

export type KycApplicantRole = 'LANDLORD' | 'HOST' | 'AGENT' | 'TENANT' | 'HUNTER' | 'PROPERTY';
export type KycEntityType = 'INDIVIDUAL' | 'CORPORATE';
export type KycCaseStatus =
  | 'PENDING_REVIEW'
  | 'IN_REVIEW'
  | 'INFO_REQUESTED'
  | 'VERIFIED'
  | 'REJECTED';
export type KycCheckStatus = 'VERIFIED' | 'PENDING' | 'FAILED';
export type KycRiskTier = 'LOW' | 'MEDIUM' | 'HIGH';
export type KycAmlStatus = 'CLEAR' | 'REVIEW' | 'FLAGGED';

export interface KycCheckMatrix {
  identityMatch: KycCheckStatus;
  kraTaxCheck: KycCheckStatus;
  biometricLiveness: KycCheckStatus;
  payoutOwnershipCheck: KycCheckStatus;
}

export interface KycDocumentAsset {
  id: string;
  label: string;
  docType: string;
  referenceMasked: string;
  uploadedAt: string;
  status: KycCheckStatus;
  previewUrl: string;
  notes?: string;
}

export interface KycAuditEntry {
  id: string;
  actor: string;
  action: 'SUBMITTED' | 'CHECK_UPDATED' | 'APPROVE' | 'REQUEST_INFO' | 'REJECT' | 'FLAG_RISK';
  previousStatus: KycCaseStatus;
  newStatus: KycCaseStatus;
  notes: string;
  timestamp: string;
}

export interface KycCaseRecord {
  id: string;
  caseNumber: string;
  userId?: string;
  applicantName: string;
  organizationName?: string;
  role: KycApplicantRole;
  entityType: KycEntityType;
  email: string;
  phoneMasked: string;
  idDocumentType: 'NATIONAL_ID' | 'PASSPORT' | 'CERTIFICATE_OF_INC';
  idNumberMasked: string;
  kraPinMasked: string;
  countyCity: string;
  selfieLivenessScore: number;
  amlPepStatus: KycAmlStatus;
  riskTier: KycRiskTier;
  beneficiaryId?: string;
  propertyId?: string;
  propertyTitle?: string;
  authorityRole?: string;
  authorityDocumentType?: string;
  lrNumber?: string;
  payoutChannel: 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE';
  payoutAccountMasked: string;
  checks: KycCheckMatrix;
  documents: KycDocumentAsset[];
  status: KycCaseStatus;
  submittedAt: string;
  updatedAt: string;
  reviewedBy?: string;
  decisionNotes?: string;
  auditTrail: KycAuditEntry[];
}

export interface ApplicantKycCaseView {
  id: string;
  caseNumber: string;
  userId?: string;
  applicantName: string;
  organizationName?: string;
  role: KycApplicantRole;
  entityType: KycEntityType;
  email: string;
  phoneMasked: string;
  idDocumentType: 'NATIONAL_ID' | 'PASSPORT' | 'CERTIFICATE_OF_INC';
  idNumberMasked: string;
  kraPinMasked: string;
  countyCity: string;
  propertyTitle?: string;
  authorityRole?: string;
  authorityDocumentType?: string;
  lrNumber?: string;
  payoutChannel: 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE';
  payoutAccountMasked: string;
  checks: KycCheckMatrix;
  documents: Array<{
    id: string;
    label: string;
    docType: string;
    referenceMasked: string;
    uploadedAt: string;
    status: KycCheckStatus;
  }>;
  status: KycCaseStatus;
  submittedAt: string;
  updatedAt: string;
  decisionNotes?: string;
}

export interface KycSummaryKpis {
  totalCases: number;
  pendingCount: number;
  infoRequestedCount: number;
  verifiedCount: number;
  rejectedCount: number;
  flaggedRiskCount: number;
  avgLivenessScore: number;
}

function maskSensitiveId(raw: string): string {
  const clean = raw.replace(/\s+/g, '').trim();
  if (!clean) return '••••';
  if (clean.length <= 4) return `${clean[0] || ''}•••`;
  return `${clean.slice(0, 2)}${'•'.repeat(Math.min(6, clean.length - 4))}${clean.slice(-2)}`;
}

function sanitizeText(raw: unknown, maxLen = 280): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

class KycVerificationServiceStore {
  private cases = new Map<string, KycCaseRecord>();

  constructor() {
    this.seedInitialCases();
  }

  private seedInitialCases() {
    const now = Date.now();
    const isoOffset = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

    const seeds: KycCaseRecord[] = [
      {
        id: 'kyc_101',
        caseNumber: 'KYC-2026-0101',
        applicantName: 'Grace Wanjiku Kamau',
        organizationName: 'Lavington Court Properties Ltd',
        role: 'LANDLORD',
        entityType: 'CORPORATE',
        email: 'grace.kamau@lavingtoncourt.co.ke',
        phoneMasked: '+254 722 ••• 408',
        idDocumentType: 'CERTIFICATE_OF_INC',
        idNumberMasked: 'CPR/2021/••••89',
        kraPinMasked: 'P05••••41K',
        countyCity: 'Lavington, Nairobi',
        selfieLivenessScore: 96,
        amlPepStatus: 'CLEAR',
        riskTier: 'MEDIUM',
        beneficiaryId: 'landlord_unverified_demo',
        propertyId: 'prop_pending_kyc',
        propertyTitle: 'Lavington Pending Court',
        payoutChannel: 'BANK_TRANSFER',
        payoutAccountMasked: 'KCB •••• 8920 (PENDING KYC)',
        checks: {
          identityMatch: 'VERIFIED',
          kraTaxCheck: 'VERIFIED',
          biometricLiveness: 'VERIFIED',
          payoutOwnershipCheck: 'PENDING',
        },
        documents: [
          {
            id: 'kdoc_101_id',
            label: 'Director National ID & CR12',
            docType: 'National Identity / CR12',
            referenceMasked: '28••••14',
            uploadedAt: isoOffset(95),
            status: 'VERIFIED',
            previewUrl:
              'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=640&q=80',
            notes: 'Director signature and CR12 share registry verified.',
          },
          {
            id: 'kdoc_101_deed',
            label: 'Title Deed & Payout Bank Confirmation',
            docType: 'Ownership & Bank Mandate',
            referenceMasked: 'LR 209/••••/11',
            uploadedAt: isoOffset(92),
            status: 'PENDING',
            previewUrl:
              'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=640&q=80',
            notes: 'Bank IBAN / KCB settlement letter awaiting Super Admin sign-off.',
          },
        ],
        status: 'PENDING_REVIEW',
        submittedAt: isoOffset(95),
        updatedAt: isoOffset(92),
        auditTrail: [
          {
            id: 'aud_101_1',
            actor: 'KYC Intake Pipeline',
            action: 'SUBMITTED',
            previousStatus: 'PENDING_REVIEW',
            newStatus: 'PENDING_REVIEW',
            notes: 'Corporate landlord KYC dossier submitted; payout settlement held pending review.',
            timestamp: isoOffset(95),
          },
        ],
      },
      {
        id: 'kyc_102',
        caseNumber: 'KYC-2026-0102',
        applicantName: 'David Njoroge',
        organizationName: 'Highlands Holdings',
        role: 'LANDLORD',
        entityType: 'INDIVIDUAL',
        email: 'dnjoroge@highlands.co.ke',
        phoneMasked: '+254 714 ••• 998',
        idDocumentType: 'NATIONAL_ID',
        idNumberMasked: '19••••32',
        kraPinMasked: 'A00••••72B',
        countyCity: 'Westlands, Nairobi',
        selfieLivenessScore: 84,
        amlPepStatus: 'REVIEW',
        riskTier: 'HIGH',
        payoutChannel: 'MPESA_PAYBILL',
        payoutAccountMasked: 'Paybill 522522 · Acct ••••419',
        checks: {
          identityMatch: 'PENDING',
          kraTaxCheck: 'VERIFIED',
          biometricLiveness: 'PENDING',
          payoutOwnershipCheck: 'PENDING',
        },
        documents: [
          {
            id: 'kdoc_102_id',
            label: 'National ID Front & Back',
            docType: 'Kenya National ID',
            referenceMasked: '19••••32',
            uploadedAt: isoOffset(45),
            status: 'PENDING',
            previewUrl:
              'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=640&q=80',
            notes: 'Glare detected near hologram edge; manual eye check requested.',
          },
          {
            id: 'kdoc_102_selfie',
            label: 'Biometric Liveness Capture',
            docType: 'Live Selfie Match',
            referenceMasked: '84% Confidence',
            uploadedAt: isoOffset(44),
            status: 'PENDING',
            previewUrl:
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
            notes: 'Name fuzzy-match flagged secondary PEP screening review.',
          },
        ],
        status: 'IN_REVIEW',
        submittedAt: isoOffset(45),
        updatedAt: isoOffset(40),
        auditTrail: [
          {
            id: 'aud_102_1',
            actor: 'AML Screening Engine',
            action: 'FLAG_RISK',
            previousStatus: 'PENDING_REVIEW',
            newStatus: 'IN_REVIEW',
            notes: 'Liveness 84% (below 90% auto-pass threshold); escalated to Super Admin KYC desk.',
            timestamp: isoOffset(40),
          },
        ],
      },
      {
        id: 'kyc_103',
        caseNumber: 'KYC-2026-0103',
        applicantName: 'Sarah Wambui',
        organizationName: 'PrimeHomes Kenya Agency',
        role: 'AGENT',
        entityType: 'CORPORATE',
        email: 'sarah.wambui@primehomes.co.ke',
        phoneMasked: '+254 733 ••• 512',
        idDocumentType: 'NATIONAL_ID',
        idNumberMasked: '26••••89',
        kraPinMasked: 'A01••••91M',
        countyCity: 'Kilimani, Nairobi',
        selfieLivenessScore: 98,
        amlPepStatus: 'CLEAR',
        riskTier: 'LOW',
        payoutChannel: 'MPESA_TILL',
        payoutAccountMasked: 'Till 819•••',
        checks: {
          identityMatch: 'VERIFIED',
          kraTaxCheck: 'VERIFIED',
          biometricLiveness: 'VERIFIED',
          payoutOwnershipCheck: 'VERIFIED',
        },
        documents: [
          {
            id: 'kdoc_103_earb',
            label: 'EARB Estate Agent Practicing Certificate',
            docType: 'EARB License 2026',
            referenceMasked: 'EARB/2026/••••',
            uploadedAt: isoOffset(420),
            status: 'VERIFIED',
            previewUrl:
              'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=640&q=80',
            notes: 'Active standing verified with Estate Agents Registration Board.',
          },
        ],
        status: 'VERIFIED',
        submittedAt: isoOffset(420),
        updatedAt: isoOffset(310),
        reviewedBy: 'Super Admin Operations',
        decisionNotes: 'EARB practicing certificate, KRA TCC, and director ID verified cleanly.',
        auditTrail: [
          {
            id: 'aud_103_1',
            actor: 'Super Admin Operations',
            action: 'APPROVE',
            previousStatus: 'PENDING_REVIEW',
            newStatus: 'VERIFIED',
            notes: 'All 4 KYC compliance checks verified.',
            timestamp: isoOffset(310),
          },
        ],
      },
      {
        id: 'kyc_104',
        caseNumber: 'KYC-2026-0104',
        applicantName: 'James Kariuki',
        organizationName: 'Roomee Field Host Network',
        role: 'HOST',
        entityType: 'INDIVIDUAL',
        email: 'james.k@roomee.co.ke',
        phoneMasked: '+254 701 ••• 224',
        idDocumentType: 'NATIONAL_ID',
        idNumberMasked: '31••••05',
        kraPinMasked: 'A00••••18N',
        countyCity: 'Parklands, Nairobi',
        selfieLivenessScore: 94,
        amlPepStatus: 'CLEAR',
        riskTier: 'LOW',
        payoutChannel: 'MPESA_PAYBILL',
        payoutAccountMasked: 'M-Pesa +254 701 ••• 224',
        checks: {
          identityMatch: 'VERIFIED',
          kraTaxCheck: 'VERIFIED',
          biometricLiveness: 'VERIFIED',
          payoutOwnershipCheck: 'PENDING',
        },
        documents: [
          {
            id: 'kdoc_104_pcc',
            label: 'DCI Police Clearance Certificate',
            docType: 'Good Conduct Certificate',
            referenceMasked: 'DCI/PCC/••••67',
            uploadedAt: isoOffset(180),
            status: 'VERIFIED',
            previewUrl:
              'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=640&q=80',
            notes: 'Valid host safety clearance for solo property viewings.',
          },
        ],
        status: 'INFO_REQUESTED',
        submittedAt: isoOffset(180),
        updatedAt: isoOffset(120),
        reviewedBy: 'Super Admin Operations',
        decisionNotes: 'Please upload signed M-Pesa Safaricom line ownership confirmation.',
        auditTrail: [
          {
            id: 'aud_104_1',
            actor: 'Super Admin Operations',
            action: 'REQUEST_INFO',
            previousStatus: 'PENDING_REVIEW',
            newStatus: 'INFO_REQUESTED',
            notes: 'Requested Safaricom SIM registration ownership screenshot for host payout.',
            timestamp: isoOffset(120),
          },
        ],
      },
      {
        id: 'kyc_105',
        caseNumber: 'KYC-2026-0105',
        applicantName: 'Peter Mwangi',
        organizationName: 'Sunrise Properties Management',
        role: 'LANDLORD',
        entityType: 'CORPORATE',
        email: 'peter@sunriseproperties.co.ke',
        phoneMasked: '+254 722 ••• 233',
        idDocumentType: 'CERTIFICATE_OF_INC',
        idNumberMasked: 'CPR/2018/••••21',
        kraPinMasked: 'P05••••98X',
        countyCity: 'Westlands, Nairobi',
        selfieLivenessScore: 99,
        amlPepStatus: 'CLEAR',
        riskTier: 'LOW',
        beneficiaryId: 'landlord_peter',
        propertyId: 'prop_sunrise',
        propertyTitle: 'Sunrise Apartments · Parklands',
        payoutChannel: 'MPESA_PAYBILL',
        payoutAccountMasked: 'Paybill 247247 · Acct ••••9402',
        checks: {
          identityMatch: 'VERIFIED',
          kraTaxCheck: 'VERIFIED',
          biometricLiveness: 'VERIFIED',
          payoutOwnershipCheck: 'VERIFIED',
        },
        documents: [
          {
            id: 'kdoc_105_1',
            label: 'Certificate of Incorporation & KRA TCC',
            docType: 'Corporate Compliance Pack',
            referenceMasked: 'CPR/2018/••••21',
            uploadedAt: isoOffset(1440),
            status: 'VERIFIED',
            previewUrl:
              'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=640&q=80',
            notes: 'Verified primary corporate landlord partner.',
          },
        ],
        status: 'VERIFIED',
        submittedAt: isoOffset(1440),
        updatedAt: isoOffset(1300),
        reviewedBy: 'Super Admin Operations',
        decisionNotes: 'Verified landlord settlement partner.',
        auditTrail: [
          {
            id: 'aud_105_1',
            actor: 'Super Admin Operations',
            action: 'APPROVE',
            previousStatus: 'PENDING_REVIEW',
            newStatus: 'VERIFIED',
            notes: 'Full corporate KYC & payout beneficiary verified.',
            timestamp: isoOffset(1300),
          },
        ],
      },
    ];

    seeds.forEach((c) => this.cases.set(c.id, c));
  }

  listCases(filters?: {
    role?: string;
    status?: string;
    risk?: string;
    q?: string;
  }): { cases: KycCaseRecord[]; kpis: KycSummaryKpis } {
    const all = Array.from(this.cases.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    const kpis: KycSummaryKpis = {
      totalCases: all.length,
      pendingCount: all.filter((c) => c.status === 'PENDING_REVIEW' || c.status === 'IN_REVIEW').length,
      infoRequestedCount: all.filter((c) => c.status === 'INFO_REQUESTED').length,
      verifiedCount: all.filter((c) => c.status === 'VERIFIED').length,
      rejectedCount: all.filter((c) => c.status === 'REJECTED').length,
      flaggedRiskCount: all.filter((c) => c.riskTier === 'HIGH' || c.amlPepStatus !== 'CLEAR').length,
      avgLivenessScore:
        all.length > 0
          ? Math.round(all.reduce((sum, c) => sum + c.selfieLivenessScore, 0) / all.length)
          : 0,
    };

    const filtered = all.filter((item) => {
      if (filters?.role && filters.role !== 'ALL' && item.role !== filters.role.toUpperCase()) {
        return false;
      }
      if (filters?.status && filters.status !== 'ALL' && item.status !== filters.status.toUpperCase()) {
        return false;
      }
      if (filters?.risk && filters.risk !== 'ALL' && item.riskTier !== filters.risk.toUpperCase()) {
        return false;
      }
      if (filters?.q && filters.q.trim()) {
        const q = filters.q.trim().toLowerCase();
        const hay = `${item.caseNumber} ${item.applicantName} ${item.organizationName || ''} ${item.email} ${item.countyCity} ${item.idNumberMasked} ${item.kraPinMasked} ${item.payoutAccountMasked}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return { cases: filtered, kpis };
  }

  sanitizeCaseForApplicant(record: KycCaseRecord | null): ApplicantKycCaseView | null {
    if (!record) return null;
    return {
      id: record.id,
      caseNumber: record.caseNumber,
      userId: record.userId,
      applicantName: record.applicantName,
      organizationName: record.organizationName,
      role: record.role,
      entityType: record.entityType,
      email: record.email,
      phoneMasked: record.phoneMasked,
      idDocumentType: record.idDocumentType,
      idNumberMasked: record.idNumberMasked,
      kraPinMasked: record.kraPinMasked,
      countyCity: record.countyCity,
      propertyTitle: record.propertyTitle,
      authorityRole: record.authorityRole,
      authorityDocumentType: record.authorityDocumentType,
      lrNumber: record.lrNumber ? maskSensitiveId(record.lrNumber) : undefined,
      payoutChannel: record.payoutChannel,
      payoutAccountMasked: record.payoutAccountMasked,
      checks: { ...record.checks },
      documents: record.documents.map((doc) => ({
        id: doc.id,
        label: doc.label,
        docType: doc.docType,
        referenceMasked: doc.referenceMasked,
        uploadedAt: doc.uploadedAt,
        status: doc.status,
      })),
      status: record.status,
      submittedAt: record.submittedAt,
      updatedAt: record.updatedAt,
      decisionNotes: record.decisionNotes,
    };
  }

  findLatestCaseForUser(userId?: string, email?: string): KycCaseRecord | null {
    const cleanId = String(userId || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const matches = Array.from(this.cases.values())
      .filter((c) => (cleanId && c.userId === cleanId) || (cleanEmail && c.email.toLowerCase() === cleanEmail))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return matches[0] || null;
  }

  createCase(
    input: {
      userId?: string;
      applicantName: string;
      organizationName?: string;
      role: KycApplicantRole;
      entityType: KycEntityType;
      email: string;
      phone: string;
      idDocumentType: 'NATIONAL_ID' | 'PASSPORT' | 'CERTIFICATE_OF_INC';
      idNumber?: string;
      kraPin?: string;
      countyCity: string;
      payoutChannel?: 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE';
      payoutAccount?: string;
      propertyTitle?: string;
      authorityRole?: string;
      authorityDocumentType?: string;
      lrNumber?: string;
      submittedDocuments?: Array<{
        docId?: string;
        docKey: string;
        label?: string;
        referenceNumber?: string;
        fileName?: string;
      }>;
    },
    actorName: string
  ): KycCaseRecord {
    const applicantName = sanitizeText(input.applicantName, 100);
    const email = sanitizeText(input.email, 120).toLowerCase();
    const idNumber = sanitizeText(input.idNumber, 40);
    const kraPin = sanitizeText(input.kraPin, 24).toUpperCase();
    const countyCity = sanitizeText(input.countyCity, 80) || 'Nairobi';
    const authorityRole = sanitizeText(input.authorityRole, 60) || undefined;
    const authorityDocumentType = sanitizeText(input.authorityDocumentType, 80) || undefined;
    const lrNumber = sanitizeText(input.lrNumber, 60) || undefined;

    if (!applicantName || applicantName.length < 2) {
      throw Object.assign(new Error('Applicant full name is required.'), { statusCode: 400 });
    }
    if (!email.includes('@')) {
      throw Object.assign(new Error('Valid applicant email address is required.'), { statusCode: 400 });
    }

    const allowedRoles: KycApplicantRole[] = ['LANDLORD', 'HOST', 'AGENT', 'TENANT', 'HUNTER', 'PROPERTY'];
    const role = allowedRoles.includes(input.role) ? input.role : 'LANDLORD';
    const entityType: KycEntityType = input.entityType === 'CORPORATE' ? 'CORPORATE' : 'INDIVIDUAL';
    const now = new Date().toISOString();
    const seq = 106 + this.cases.size;
    const id = `kyc_${seq}_${Date.now().toString(36)}`;
    const caseNumber = `KYC-2026-0${seq}`;

    const docs: KycDocumentAsset[] = [];
    if (idNumber) {
      docs.push({
        id: `kdoc_${seq}_1`,
        label: `${input.idDocumentType.replace(/_/g, ' ')} Submission`,
        docType: input.idDocumentType,
        referenceMasked: maskSensitiveId(idNumber),
        uploadedAt: now,
        status: 'PENDING',
        previewUrl: '',
        notes: 'Submitted to Super Admin KYC queue for manual inspection.',
      });
    }

    if (authorityDocumentType) {
      docs.push({
        id: `kdoc_${seq}_2`,
        label: authorityDocumentType,
        docType: 'AUTHORITY_PROOF',
        referenceMasked: lrNumber ? maskSensitiveId(lrNumber) : 'PROVIDED',
        uploadedAt: now,
        status: 'PENDING',
        previewUrl: '',
        notes: authorityRole ? `Capacity: ${authorityRole}` : 'Authority / ownership proof uploaded.',
      });
    }

    if (Array.isArray(input.submittedDocuments)) {
      input.submittedDocuments.forEach((sub, idx) => {
        const label = sanitizeText(sub.label || sub.docKey, 120);
        if (!label) return;
        const refMasked = sub.referenceNumber
          ? maskSensitiveId(sanitizeText(sub.referenceNumber, 60))
          : sanitizeText(sub.fileName, 120) || 'ATTACHED';
        docs.push({
          id: `kdoc_${seq}_dyn_${idx + 1}`,
          label,
          docType: sanitizeText(sub.docKey, 60) || 'PORTAL_DOCUMENT',
          referenceMasked: refMasked,
          uploadedAt: now,
          status: 'PENDING',
          previewUrl: '',
          notes: sub.fileName
            ? `File: ${sanitizeText(sub.fileName, 120)}`
            : 'Portal KYC policy document submitted.',
        });
      });
    }

    const record: KycCaseRecord = {
      id,
      caseNumber,
      userId: sanitizeText(input.userId, 64) || undefined,
      applicantName,
      organizationName: sanitizeText(input.organizationName, 100) || undefined,
      role,
      entityType,
      email,
      phoneMasked: maskSensitiveId(sanitizeText(input.phone, 24) || '+254700000000'),
      idDocumentType: ['NATIONAL_ID', 'PASSPORT', 'CERTIFICATE_OF_INC'].includes(input.idDocumentType)
        ? input.idDocumentType
        : 'NATIONAL_ID',
      idNumberMasked: idNumber ? maskSensitiveId(idNumber) : 'POLICY-EXEMPT',
      kraPinMasked: kraPin ? maskSensitiveId(kraPin) : 'NOT-PROVIDED',
      countyCity,
      selfieLivenessScore: 91,
      amlPepStatus: 'CLEAR',
      riskTier: 'MEDIUM',
      propertyTitle: sanitizeText(input.propertyTitle, 100) || undefined,
      authorityRole,
      authorityDocumentType,
      lrNumber: lrNumber ? maskSensitiveId(lrNumber) : undefined,
      payoutChannel: input.payoutChannel || 'BANK_TRANSFER',
      payoutAccountMasked: sanitizeText(input.payoutAccount, 60)
        ? maskSensitiveId(sanitizeText(input.payoutAccount, 60))
        : 'PENDING-VERIFICATION',
      checks: {
        identityMatch: 'PENDING',
        kraTaxCheck: kraPin ? 'PENDING' : 'FAILED',
        biometricLiveness: 'VERIFIED',
        payoutOwnershipCheck: 'PENDING',
      },
      documents: docs,
      status: 'PENDING_REVIEW',
      submittedAt: now,
      updatedAt: now,
      auditTrail: [
        {
          id: `aud_${seq}_1`,
          actor: actorName,
          action: 'SUBMITTED',
          previousStatus: 'PENDING_REVIEW',
          newStatus: 'PENDING_REVIEW',
          notes: `New KYC verification dossier created for ${applicantName} (${role}${authorityRole ? ` · ${authorityRole}` : ''}).`,
          timestamp: now,
        },
      ],
    };

    this.cases.set(record.id, record);
    return record;
  }

  updateCheck(
    caseId: string,
    checkKey: keyof KycCheckMatrix,
    status: KycCheckStatus,
    actorName: string
  ): KycCaseRecord {
    const rec = this.cases.get(caseId);
    if (!rec) {
      throw Object.assign(new Error(`KYC case '${caseId}' not found.`), { statusCode: 404 });
    }
    const validKeys: Array<keyof KycCheckMatrix> = [
      'identityMatch',
      'kraTaxCheck',
      'biometricLiveness',
      'payoutOwnershipCheck',
    ];
    if (!validKeys.includes(checkKey)) {
      throw Object.assign(new Error(`Invalid KYC check field '${String(checkKey)}'.`), { statusCode: 400 });
    }
    if (!['VERIFIED', 'PENDING', 'FAILED'].includes(status)) {
      throw Object.assign(new Error(`Invalid check status '${String(status)}'.`), { statusCode: 400 });
    }

    const now = new Date().toISOString();
    const prevStatus = rec.status;
    rec.checks[checkKey] = status;
    if (rec.status === 'PENDING_REVIEW') {
      rec.status = 'IN_REVIEW';
    }
    rec.updatedAt = now;
    rec.auditTrail.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actor: actorName,
      action: 'CHECK_UPDATED',
      previousStatus: prevStatus,
      newStatus: rec.status,
      notes: `Compliance check '${checkKey}' marked as ${status}.`,
      timestamp: now,
    });

    this.cases.set(rec.id, rec);
    return rec;
  }

  applyDecision(
    caseId: string,
    params: {
      decision: 'APPROVE' | 'INFO_REQUESTED' | 'REJECT' | 'FLAG_RISK';
      notes?: string;
    },
    actorName: string
  ): KycCaseRecord {
    const rec = this.cases.get(caseId);
    if (!rec) {
      throw Object.assign(new Error(`KYC case '${caseId}' not found.`), { statusCode: 404 });
    }

    const decision = params.decision;
    const notes = sanitizeText(params.notes, 400);
    if (
      (decision === 'REJECT' || decision === 'INFO_REQUESTED' || decision === 'FLAG_RISK') &&
      notes.length < 5
    ) {
      throw Object.assign(
        new Error('A clear compliance reason (minimum 5 characters) is required for this KYC decision.'),
        { statusCode: 400 }
      );
    }

    const now = new Date().toISOString();
    const prevStatus = rec.status;

    if (decision === 'APPROVE') {
      rec.checks = {
        identityMatch: 'VERIFIED',
        kraTaxCheck: 'VERIFIED',
        biometricLiveness: 'VERIFIED',
        payoutOwnershipCheck: 'VERIFIED',
      };
      rec.documents = rec.documents.map((d) => ({ ...d, status: 'VERIFIED' }));
      rec.amlPepStatus = 'CLEAR';
      rec.riskTier = 'LOW';
      rec.status = 'VERIFIED';
      rec.reviewedBy = actorName;
      rec.decisionNotes = notes || 'All KYC identity, tax, liveness, and payout ownership checks verified.';
    } else if (decision === 'INFO_REQUESTED') {
      rec.status = 'INFO_REQUESTED';
      rec.reviewedBy = actorName;
      rec.decisionNotes = notes;
    } else if (decision === 'FLAG_RISK') {
      rec.status = 'IN_REVIEW';
      rec.amlPepStatus = 'FLAGGED';
      rec.riskTier = 'HIGH';
      rec.reviewedBy = actorName;
      rec.decisionNotes = notes;
    } else if (decision === 'REJECT') {
      rec.status = 'REJECTED';
      rec.reviewedBy = actorName;
      rec.decisionNotes = notes;
      rec.documents = rec.documents.map((d) =>
        d.status === 'PENDING' ? { ...d, status: 'FAILED' } : d
      );
    } else {
      throw Object.assign(new Error(`Unsupported KYC decision '${String(decision)}'.`), {
        statusCode: 400,
      });
    }

    rec.updatedAt = now;
    rec.auditTrail.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actor: actorName,
      action:
        decision === 'APPROVE'
          ? 'APPROVE'
          : decision === 'INFO_REQUESTED'
          ? 'REQUEST_INFO'
          : decision === 'FLAG_RISK'
          ? 'FLAG_RISK'
          : 'REJECT',
      previousStatus: prevStatus,
      newStatus: rec.status,
      notes: rec.decisionNotes || `Decision ${decision} applied.`,
      timestamp: now,
    });

    // Synchronize real settlement eligibility in commissionEngine when beneficiaryId is linked
    if (rec.beneficiaryId) {
      try {
        commissionEngine.verifyBeneficiary(
          rec.beneficiaryId,
          {
            verificationStatus:
              decision === 'APPROVE'
                ? 'VERIFIED'
                : decision === 'REJECT'
                ? 'REJECTED'
                : 'PENDING',
            identityVerified: rec.checks.identityMatch === 'VERIFIED',
            ownershipAuthorityVerified: rec.checks.payoutOwnershipCheck === 'VERIFIED',
            payoutAccountVerified: rec.checks.payoutOwnershipCheck === 'VERIFIED',
            notes: rec.decisionNotes,
          },
          actorName
        );
      } catch {
        // Ignore if beneficiary record was removed externally
      }
    }

    this.cases.set(rec.id, rec);
    return rec;
  }
}

export const kycVerificationService = new KycVerificationServiceStore();

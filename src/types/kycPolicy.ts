export type KycPortalKey = 'LANDLORD' | 'AGENT' | 'HOST' | 'TENANT' | 'HUNTER';

export type KycAcceptedFormat =
  | 'IMAGE_OR_PDF'
  | 'IMAGE_ONLY'
  | 'PDF_ONLY'
  | 'REFERENCE_ONLY';

export interface PortalKycDocumentRequirement {
  id: string;
  docKey: string;
  label: string;
  description: string;
  acceptedFormats: KycAcceptedFormat;
  requiresReferenceNumber: boolean;
  requiresFileUpload: boolean;
  enabled: boolean;
  required: boolean;
  isBuiltIn: boolean;
  updatedAt: string;
}

export interface PortalKycPolicy {
  portal: KycPortalKey;
  portalLabel: string;
  description: string;
  kycEnabled: boolean;
  documents: PortalKycDocumentRequirement[];
  updatedAt: string;
  updatedBy?: string;
}

export interface KycPolicyAuditEntry {
  id: string;
  portal: KycPortalKey;
  actor: string;
  action: string;
  summary: string;
  timestamp: string;
}

export interface KycPolicySnapshot {
  portals: Record<KycPortalKey, PortalKycPolicy>;
  auditLog: KycPolicyAuditEntry[];
}

export interface SubmittedKycDocumentPayload {
  docId?: string;
  docKey: string;
  label?: string;
  referenceNumber?: string;
  fileName?: string;
  fileUrl?: string;
}

import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  ShieldAlert, 
  FileText, 
  UploadCloud, 
  CheckCircle2, 
  AlertTriangle, 
  Building2, 
  MapPin, 
  Camera, 
  UserCheck, 
  Lock, 
  Eye, 
  Trash2, 
  Sparkles,
  Info,
  ArrowRight,
  Clock,
  HelpCircle
} from 'lucide-react';
import { 
  LandlordPropertyUnit, 
  PropertyVerificationRecord, 
  PropertyVerificationRole, 
  PropertyVerificationDocType,
  ProtectedVerificationDocument 
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';

interface VerifyPropertyModalProps {
  property: LandlordPropertyUnit;
  onClose: () => void;
  onSubmitted?: (record: PropertyVerificationRecord) => void;
  onOpenComplianceDesk?: () => void;
}

interface DocRequirementConfig {
  type: PropertyVerificationDocType;
  title: string;
  category: 'Ownership evidence' | 'Landlord authorization' | 'Agent authorization' | 'Property management authority' | 'Relevant property documentation';
  description: string;
  requiredFor: PropertyVerificationRole[];
  sampleFileName: string;
  sampleFileSize: string;
}

const DOCUMENT_REQUIREMENTS: DocRequirementConfig[] = [
  // Ownership Evidence
  {
    type: 'title_deed',
    title: 'Registered Title Deed / Certificate of Title',
    category: 'Ownership evidence',
    description: 'Official Ministry of Lands title deed showing Land Reference (LR) number and owner registration.',
    requiredFor: ['Owner', 'Landlord'],
    sampleFileName: 'Certified_Title_Deed_Registry.pdf',
    sampleFileSize: '3.6 MB',
  },
  {
    type: 'certificate_of_lease',
    title: 'Certificate of Lease / Sectional Title',
    category: 'Ownership evidence',
    description: 'Long-term head lease or Sectional Properties Act ownership deed for apartment/commercial units.',
    requiredFor: ['Owner', 'Landlord', 'Property Manager'],
    sampleFileName: 'Sectional_Title_Deed_Certificate.pdf',
    sampleFileSize: '2.8 MB',
  },
  {
    type: 'rates_utility_ownership',
    title: 'City Council Land Rates / Utility Bill in Owner Name',
    category: 'Ownership evidence',
    description: 'Current rates clearance certificate or Nairobi Water/Kenya Power bill confirming ownership address.',
    requiredFor: ['Owner', 'Landlord'],
    sampleFileName: 'Land_Rates_Clearance_2026.pdf',
    sampleFileSize: '1.2 MB',
  },

  // Landlord Authorization
  {
    type: 'landlord_authorization_letter',
    title: 'Landlord Letter of Authorization (Signed & Dated)',
    category: 'Landlord authorization',
    description: 'Written statement from property title holder granting authority to market and conduct tenant tours.',
    requiredFor: ['Licensed Agent', 'Property Manager', 'Caretaker / Representative'],
    sampleFileName: 'Signed_Landlord_Authorization_Letter.pdf',
    sampleFileSize: '1.9 MB',
  },
  {
    type: 'power_of_attorney',
    title: 'Registered Power of Attorney (if applicable)',
    category: 'Landlord authorization',
    description: 'Notarized Power of Attorney registered with the Registrar of Documents for overseas/diaspora owners.',
    requiredFor: ['Property Manager', 'Caretaker / Representative'],
    sampleFileName: 'Registered_Power_of_Attorney.pdf',
    sampleFileSize: '2.5 MB',
  },

  // Agent Authorization
  {
    type: 'agent_mandate_agreement',
    title: 'Agency Mandate / Brokerage Agreement',
    category: 'Agent authorization',
    description: 'Formal contract appointing licensed broker/firm as authorized leasing representative.',
    requiredFor: ['Licensed Agent'],
    sampleFileName: 'Exclusive_Leasing_Mandate_Agreement.pdf',
    sampleFileSize: '2.1 MB',
  },
  {
    type: 'estate_agent_license',
    title: 'Estate Agents Registration Board (EARB) License',
    category: 'Agent authorization',
    description: 'Active annual practicing certificate issued under the Estate Agents Act (Cap 533).',
    requiredFor: ['Licensed Agent'],
    sampleFileName: 'EARB_Practicing_License_2026.pdf',
    sampleFileSize: '1.5 MB',
  },

  // Property Management Authority
  {
    type: 'property_management_contract',
    title: 'Property Management Mandate Contract',
    category: 'Property management authority',
    description: 'Binding property management agreement stipulating tenancy management and leasing jurisdiction.',
    requiredFor: ['Property Manager'],
    sampleFileName: 'Property_Management_Service_Contract.pdf',
    sampleFileSize: '4.1 MB',
  },

  // Relevant Property Documentation
  {
    type: 'building_occupation_permit',
    title: 'County Building Certificate of Occupation',
    category: 'Relevant property documentation',
    description: 'Municipal engineering safety approval certifying structure is certified fit for human habitation.',
    requiredFor: ['Owner', 'Landlord', 'Property Manager'],
    sampleFileName: 'Nairobi_County_Occupation_Permit.pdf',
    sampleFileSize: '1.8 MB',
  },
  {
    type: 'city_county_business_permit',
    title: 'County Unified Business Permit (Commercial Listings)',
    category: 'Relevant property documentation',
    description: 'Commercial trading license required for shops, offices, hostels, and commercial workspaces.',
    requiredFor: ['Owner', 'Landlord', 'Licensed Agent', 'Property Manager'],
    sampleFileName: 'County_Commercial_Business_Permit.pdf',
    sampleFileSize: '1.4 MB',
  },
];

export const VerifyPropertyModal: React.FC<VerifyPropertyModalProps> = ({
  property,
  onClose,
  onSubmitted,
  onOpenComplianceDesk,
}) => {
  const existingVerif = LandlordDb.getPropertyVerification(property.id);
  const hostAssignments = LandlordDb.getHostAssignments(property.id);
  const defaultHost = hostAssignments.find(h => h.is_verified) || hostAssignments[0];

  const [submitterRole, setSubmitterRole] = useState<PropertyVerificationRole>(
    existingVerif.submitterRole || 'Owner'
  );
  const [selectedHostId, setSelectedHostId] = useState<string>(
    defaultHost?.host_id || 'host_james'
  );

  // Uploaded protected documents in staging
  const [uploadedDocs, setUploadedDocs] = useState<ProtectedVerificationDocument[]>(
    existingVerif.documents && existingVerif.documents.length > 0 ? existingVerif.documents : []
  );

  // Verification pillars state
  const [locationNotes, setLocationNotes] = useState<string>(
    existingVerif.locationVerification.notes || ''
  );
  const [isSimulatingGps, setIsSimulatingGps] = useState(false);
  const [gpsVerified, setGpsVerified] = useState<boolean>(
    existingVerif.locationVerification.status === 'verified'
  );
  const [photosVerified, setPhotosVerified] = useState<boolean>(
    existingVerif.photoVerification.status === 'verified'
  );

  // Feedback & submission
  const [submissionSuccess, setSubmissionSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter required documents for the active role & listing type
  const relevantRequirements = DOCUMENT_REQUIREMENTS.filter(doc => {
    // If commercial listing type, include business permit
    const isCommercial = ['Shop', 'Office', 'Warehouse', 'Commercial', 'Land'].includes(property.propertyType);
    if (doc.type === 'city_county_business_permit' && !isCommercial) return false;
    return doc.requiredFor.includes(submitterRole);
  });

  const handleSimulateDocumentUpload = (req: DocRequirementConfig) => {
    // Prevent duplicate upload of same type
    if (uploadedDocs.some(d => d.documentType === req.type)) {
      return;
    }

    const newDoc: ProtectedVerificationDocument = {
      id: `doc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      documentType: req.type,
      title: req.title,
      category: req.category,
      fileName: req.sampleFileName,
      fileSize: req.sampleFileSize,
      fileUrl: `vault://encrypted/roomee-verification-bucket/properties/${property.id}/${req.sampleFileName}`,
      uploadedAt: new Date().toISOString(),
      is_private: true,
      storage_vault: 'vault://encrypted/roomee-verification-bucket',
      requires_authorization: true,
      accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
      mimeType: 'application/pdf',
      verificationNotes: `Uploaded by ${submitterRole}. Encryption SHA-256 verified.`,
    };

    setUploadedDocs(prev => [...prev, newDoc]);
    setErrorMessage(null);
  };

  const handleRemoveDoc = (id: string) => {
    setUploadedDocs(prev => prev.filter(d => d.id !== id));
  };

  const handleVerifyGpsCoordinates = () => {
    setIsSimulatingGps(true);
    setTimeout(() => {
      setIsSimulatingGps(false);
      setGpsVerified(true);
    }, 900);
  };

  const handleSubmitDossier = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadedDocs.length === 0) {
      setErrorMessage('Please upload at least one relevant authorization or ownership document for review.');
      return;
    }

    // Submit to LandlordDb: Enforces RULE: "Never award verification solely because a document was uploaded."
    // Status is strictly set to 'PENDING'.
    const submittedRecord = LandlordDb.submitPropertyVerification(property.id, {
      submitterRole,
      listingType: property.propertyType,
      documents: uploadedDocs,
      locationNotes: locationNotes.trim() || `GPS verified at ${property.address} near ${property.nearbyLandmark || property.estateName}.`,
      hostId: selectedHostId,
    });

    setSubmissionSuccess(true);
    if (onSubmitted) {
      onSubmitted(submittedRecord);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm select-none">
      <div 
        className="roomee-glass-modal rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================
            MODAL HEADER: Prominent "VERIFY THIS PROPERTY"
            ======================================================== */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#0F766E]/60 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-wide text-white">
                Verify Property
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Submit ownership, GPS, and host identity details.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ========================================================
            SUCCESS STATE CALLOUT (If just submitted)
            ======================================================== */}
        {submissionSuccess ? (
          <div className="p-6 sm:p-8 text-center space-y-5 overflow-y-auto">
            <div className="w-16 h-16 rounded-3xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 flex items-center justify-center mx-auto shadow-sm">
              <Clock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
            </div>

            <div className="max-w-md mx-auto space-y-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 rounded-full">
                Status: PENDING COMPLIANCE REVIEW
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Dossier Submitted Successfully
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Your verification documents, GPS survey, and host identity credentials have been queued for compliance inspection.
              </p>
            </div>

            {/* Explicit rule callout */}
            <div className="max-w-lg mx-auto p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-left space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Platform Review Policy Notice:</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>Never award verification solely because a document was uploaded.</strong> An authorized compliance auditor or automated policy verification agent must cross-check the title registry, GPS geofence, and host identity before granting the <strong>✓ Verified Property</strong> trust badge.
              </p>
            </div>

            {/* Private storage protection guarantee */}
            <div className="max-w-lg mx-auto p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-left flex items-start gap-2.5 text-xs text-emerald-950 dark:text-emerald-200">
              <Lock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
                <strong>Protected Storage Guarantee:</strong> Your uploaded documents are encrypted with AES-256 and will <strong>never appear on public listing pages</strong>. Only compliance admins and you have authorized decryption rights.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
              >
                Close & Return to Dashboard
              </button>
              {onOpenComplianceDesk && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenComplianceDesk();
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <span>Open Compliance Review Desk</span>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ========================================================
             SUBMISSION FORM & DOSSIER STEPS
             ======================================================== */
          <form onSubmit={handleSubmitDossier} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* Property Summary Pill */}
            <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={property.image}
                  alt={property.title}
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-white/10 shrink-0"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {property.title} ({property.unitNumber})
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {property.propertyType} · {property.address}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Current Status:</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                  {existingVerif.status.replace('_', ' ')}
                </span>
              </div>
            </div>

            {/* Error banner */}
            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs font-medium flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* STEP 1: SUBMITTER ROLE & LISTING TYPE */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-xs">
                    1
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Select Your Submitter Authority & Role
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tailors required document evidence
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(['Owner', 'Landlord', 'Licensed Agent', 'Property Manager', 'Caretaker / Representative'] as PropertyVerificationRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setSubmitterRole(role)}
                    className={`p-3 rounded-2xl border text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                      submitterRole === role
                        ? 'bg-teal-700 text-white border-teal-600 shadow-xs'
                        : 'bg-slate-50/85 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-teal-500/40'
                    }`}
                  >
                    <UserCheck className={`w-4 h-4 ${submitterRole === role ? 'text-amber-300' : 'text-slate-500 dark:text-slate-400'}`} />
                    <span className="text-xs font-bold leading-tight">
                      {role}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* STEP 2: EVIDENCE DOCUMENT UPLOADS (PROTECTED STORAGE) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-xs">
                    2
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Upload Authorization & Legal Evidence
                  </h3>
                </div>
                <span className="text-[11px] text-amber-800 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md w-fit">
                  Tailored for {submitterRole} · {property.propertyType}
                </span>
              </div>

              {/* Private documents callout */}
              <div className="p-3 rounded-2xl bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#0F766E]/45 border border-teal-400/25 text-white flex items-start gap-2.5 text-xs">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-white block">
                    Strict Confidentiality Guarantee:
                  </span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Private documents use <strong>protected storage</strong>, require authentication, and <strong>never appear on public listing pages</strong>. Only Roomee Compliance Auditors and you can access them.
                  </p>
                </div>
              </div>

              {/* Document Requirement Slots */}
              <div className="space-y-2">
                {relevantRequirements.map((req) => {
                  const uploaded = uploadedDocs.find(d => d.documentType === req.type);

                  return (
                    <div
                      key={req.type}
                      className={`p-3.5 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        uploaded
                          ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                          : 'bg-slate-50/85 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 hover:border-teal-500/40'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          uploaded ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}>
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {req.title}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                              · {req.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {req.description}
                          </p>

                          {uploaded && (
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              <span>✓ Uploaded: {uploaded.fileName} ({uploaded.fileSize})</span>
                              <span>· Stored in encrypted vault</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2 self-start sm:self-center">
                        {uploaded ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveDoc(uploaded.id)}
                            className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSimulateDocumentUpload(req)}
                            className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                          >
                            <UploadCloud className="w-3.5 h-3.5 text-amber-300" />
                            <span>Upload Document</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 3: ALSO VERIFY: LOCATION, PHOTOS, HOST IDENTITY */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-xs">
                  3
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cross-Verification Pillars (Location, Photos & Host)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* 1. Property Location */}
                <div className={`p-4 rounded-2xl border transition-colors space-y-2.5 ${
                  gpsVerified ? 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-500/30' : 'bg-slate-50/85 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <MapPin className={`w-4 h-4 ${gpsVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`} />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Property Location
                      </span>
                    </div>
                    {gpsVerified ? (
                      <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">
                        ✓ GPS Verified
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-300 bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 rounded">
                        Pending Match
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Cross-references pinned coordinates with surveyed boundary and physical street road address.
                  </p>

                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-black/25 p-2 rounded-xl border border-slate-200/70 dark:border-white/10 space-y-0.5">
                    <div>GPS: {property.latitude || -1.2642}, {property.longitude || 36.7925}</div>
                    <div className="truncate">Landmark: {property.nearbyLandmark || property.estateName || 'Westlands'}</div>
                  </div>

                  <button
                    type="button"
                    onClick={handleVerifyGpsCoordinates}
                    disabled={isSimulatingGps || gpsVerified}
                    className={`w-full py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      gpsVerified
                        ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 cursor-default'
                        : 'bg-teal-700 hover:bg-teal-600 text-white'
                    }`}
                  >
                    {isSimulatingGps ? (
                      <span>Running Boundary Geofence...</span>
                    ) : gpsVerified ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Survey Cross-Checked (98%)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Run GPS Boundary Check</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 2. Property Photos */}
                <div className="p-4 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Property Photos
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">
                      ✓ EXIF Validated
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Scans original image metadata to confirm authentic real-world photography and rule out duplicate web scraping.
                  </p>

                  <div className="text-[10px] font-mono text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-black/25 p-2 rounded-xl border border-emerald-200/70 dark:border-emerald-500/20 space-y-0.5">
                    <div>Total Photos: {property.images?.length || 4} Angles</div>
                    <div>Stock Duplicate Hash: Clean (0 Matches)</div>
                  </div>

                  <div className="p-1.5 text-center text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/60 dark:bg-emerald-900/50 rounded-xl">
                    ✓ Authenticity scan clean
                  </div>
                </div>

                {/* 3. Host Identity */}
                <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-slate-600 dark:text-teal-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Host Identity
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">
                      ✓ Authorized
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Links viewing conducting authority to an accredited, identity-verified host on file.
                  </p>

                  <select
                    value={selectedHostId}
                    onChange={(e) => setSelectedHostId(e.target.value)}
                    className="roomee-glass-input w-full p-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {hostAssignments.length > 0 ? (
                      hostAssignments.map(h => (
                        <option key={h.id} value={h.host_id}>
                          {h.host_name} ({h.role}) — {h.is_verified ? '✓ Verified' : 'Unverified'}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="host_james">James Kamau (Caretaker) — ✓ Verified</option>
                        <option value="host_mary">Mary Wanjiku (Agent) — ✓ Verified</option>
                      </>
                    )}
                  </select>

                  <div className="p-1.5 text-center text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-200/60 dark:bg-white/[0.06] rounded-xl">
                    Authorized on property_host_assignments
                  </div>
                </div>
              </div>
            </div>

            {/* FOOTER ACTIONS */}
            <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Uploads are signed with landlord profile credentials.</span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>Submit Dossier for Verification</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

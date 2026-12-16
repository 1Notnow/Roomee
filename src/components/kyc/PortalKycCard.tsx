import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  Upload,
  RefreshCw,
  FileText,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import type {
  KycAcceptedFormat,
  KycPortalKey,
  PortalKycDocumentRequirement,
  PortalKycPolicy,
} from '../../types/kycPolicy.ts';

interface PortalKycCardProps {
  portal: KycPortalKey;
  applicantName?: string;
  phone?: string;
  onStatusChange?: (user?: AuthSessionUser | null) => void;
}

function getAcceptAttr(format: KycAcceptedFormat): string {
  switch (format) {
    case 'IMAGE_ONLY':
      return 'image/*';
    case 'PDF_ONLY':
      return '.pdf,application/pdf';
    default:
      return 'image/*,.pdf';
  }
}

export const PortalKycCard: React.FC<PortalKycCardProps> = ({
  portal,
  applicantName,
  phone,
  onStatusChange,
}) => {
  const [policy, setPolicy] = useState<PortalKycPolicy | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string>('unverified');
  const [latestCaseStatus, setLatestCaseStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [docInputs, setDocInputs] = useState<
    Record<string, { referenceNumber: string; fileName: string }>
  >({});

  const hasSession = Boolean(authClient.getStoredToken());

  const loadPolicyAndStatus = useCallback(async () => {
    setLoading(true);
    try {
      const token = authClient.getStoredToken();
      if (token) {
        const meRes = await authClient.getMyKycStatus();
        if (meRes.ok && meRes.portalKycPolicy) {
          setPolicy(meRes.portalKycPolicy);
          setVerificationStatus(meRes.user?.verificationStatus || 'unverified');
          setLatestCaseStatus(meRes.kycCase?.status || null);
          onStatusChange?.(meRes.user);
          return;
        }
      }
      const pubRes = await authClient.getPortalKycPolicy(portal);
      if (pubRes.ok && pubRes.policy) {
        setPolicy(pubRes.policy);
        const stored = authClient.getStoredUser();
        setVerificationStatus(stored?.verificationStatus || 'unverified');
      }
    } catch {
      // Fail gracefully without blocking portal UI
    } finally {
      setLoading(false);
    }
  }, [portal, onStatusChange]);

  useEffect(() => {
    void loadPolicyAndStatus();
  }, [loadPolicyAndStatus]);

  if (loading || !policy || !policy.kycEnabled) {
    return null;
  }

  const enabledDocs = policy.documents.filter((d) => d.enabled);
  const isVerified = verificationStatus === 'verified';
  const isPending = verificationStatus === 'pending';

  const updateDocInput = (
    docId: string,
    field: 'referenceNumber' | 'fileName',
    value: string
  ) => {
    setErrorMsg(null);
    setDocInputs((prev) => ({
      ...prev,
      [docId]: {
        referenceNumber: prev[docId]?.referenceNumber || '',
        fileName: prev[docId]?.fileName || '',
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!hasSession) {
      setErrorMsg('Please sign in with an active account to submit KYC documents.');
      return;
    }

    // Validate enabled & required rules client-side before sending
    for (const doc of enabledDocs) {
      if (!doc.required) continue;
      const val = docInputs[doc.id] || { referenceNumber: '', fileName: '' };
      if (doc.requiresReferenceNumber && val.referenceNumber.trim().length < 2) {
        setErrorMsg(`Please enter a valid reference number for "${doc.label}".`);
        return;
      }
      if (
        doc.requiresFileUpload &&
        doc.acceptedFormats !== 'REFERENCE_ONLY' &&
        !val.fileName.trim()
      ) {
        setErrorMsg(`Please attach "${doc.label}" (${doc.required ? 'Required' : 'Optional'}).`);
        return;
      }
    }

    const findDocValue = (key: string) => {
      const target = enabledDocs.find((d) => d.docKey === key);
      if (!target) return { referenceNumber: '', fileName: '' };
      return docInputs[target.id] || { referenceNumber: '', fileName: '' };
    };

    const govIdVal = findDocValue('government_id');
    const kraVal = findDocValue('kra_pin');
    const payoutVal = findDocValue('payout_ownership');
    const selfieVal = findDocValue('selfie_liveness');

    const submittedDocuments = enabledDocs
      .map((doc) => {
        const entry = docInputs[doc.id];
        if (!entry || (!entry.referenceNumber.trim() && !entry.fileName.trim())) {
          return null;
        }
        return {
          docId: doc.id,
          docKey: doc.docKey,
          label: doc.label,
          referenceNumber: entry.referenceNumber.trim() || undefined,
          fileName: entry.fileName.trim() || undefined,
        };
      })
      .filter(Boolean) as Array<{
      docId: string;
      docKey: string;
      label: string;
      referenceNumber?: string;
      fileName?: string;
    }>;

    const storedUser = authClient.getStoredUser();
    setSubmitting(true);
    const res = await authClient.submitMyKycVerification({
      applicantName: applicantName || storedUser?.fullName || 'Roomee Member',
      phone: phone || storedUser?.phoneE164 || undefined,
      idDocumentType: 'NATIONAL_ID',
      idNumber: govIdVal.referenceNumber.trim() || undefined,
      kraPin: kraVal.referenceNumber.trim() || undefined,
      payoutAccount: payoutVal.referenceNumber.trim() || undefined,
      payoutChannel: payoutVal.referenceNumber.trim() ? 'MPESA_PAYBILL' : 'NONE',
      selfieVerified: Boolean(selfieVal.fileName || selfieVal.referenceNumber),
      submittedDocuments,
    });
    setSubmitting(false);

    if (!res.ok || !res.success) {
      setErrorMsg(res.error || 'Could not submit KYC documents. Please check required items.');
      return;
    }

    setVerificationStatus(res.user?.verificationStatus || 'pending');
    setLatestCaseStatus(res.kycCase?.status || 'PENDING_REVIEW');
    setShowForm(false);
    setSuccessMsg('KYC documents submitted for Super Admin review.');
    onStatusChange?.(res.user);
  };

  return (
    <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isVerified
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                : isPending
                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                : 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400'
            }`}
          >
            {isVerified ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : isPending ? (
              <Clock className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Portal KYC Verification
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {isVerified
                ? 'Your KYC documents have been approved by Super Admin compliance.'
                : isPending
                ? `Verification dossier is ${latestCaseStatus || 'under review'} by Super Admin.`
                : `Required documents configured for ${policy.portalLabel}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isPending && (
            <button
              type="button"
              onClick={() => void loadPolicyAndStatus()}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Status</span>
            </button>
          )}
          {!isVerified && !isPending && (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {showForm ? 'Hide KYC Form' : 'Submit KYC Docs'}
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {!showForm && !isVerified && enabledDocs.length > 0 && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Super Admin Document Checklist ({enabledDocs.filter((d) => d.required).length} required ·{' '}
            {enabledDocs.filter((d) => !d.required).length} optional)
          </div>
          <div className="space-y-1">
            {enabledDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
              >
                <span className="truncate pr-2">{doc.label}</span>
                <span
                  className={`text-[10px] font-semibold shrink-0 ${
                    doc.required
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {doc.required ? 'Required' : 'Optional'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showForm && !isVerified && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {!hasSession && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Demo preview session: Sign in with a real account to submit KYC documents.</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {enabledDocs.map((doc: PortalKycDocumentRequirement) => {
            const val = docInputs[doc.id] || { referenceNumber: '', fileName: '' };
            return (
              <div
                key={doc.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {doc.label}{' '}
                      <span
                        className={
                          doc.required
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-400 font-normal'
                        }
                      >
                        ({doc.required ? 'Required' : 'Optional'})
                      </span>
                    </div>
                    {doc.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {doc.description}
                      </p>
                    )}
                  </div>
                </div>

                {doc.requiresReferenceNumber && (
                  <input
                    type="text"
                    value={val.referenceNumber}
                    onChange={(e) => updateDocInput(doc.id, 'referenceNumber', e.target.value)}
                    placeholder={`Enter reference number for ${doc.label}`}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-base sm:text-xs font-mono font-semibold focus:outline-hidden focus:border-teal-500"
                    required={doc.required}
                  />
                )}

                {doc.requiresFileUpload && doc.acceptedFormats !== 'REFERENCE_ONLY' && (
                  <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 cursor-pointer hover:border-teal-500 transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      {val.fileName ? (
                        <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                        {val.fileName || 'Attach file...'}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 shrink-0">
                      {val.fileName ? 'Change' : 'Choose'}
                    </span>
                    <input
                      type="file"
                      accept={getAcceptAttr(doc.acceptedFormats)}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) updateDocInput(doc.id, 'fileName', file.name);
                      }}
                    />
                  </label>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !hasSession}
              className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-55 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Verification'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

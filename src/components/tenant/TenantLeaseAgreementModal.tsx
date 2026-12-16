import React, { useState, useEffect } from 'react';
import {
  FileText,
  X,
  CheckCircle2,
  AlertCircle,
  Download,
  Printer,
  History,
  ShieldCheck,
  ChevronDown,
  Lock,
  Layers
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { LeaseDocumentViewer } from '../lease/LeaseDocumentViewer.tsx';
import { ElectronicSignaturePad, SignaturePayload } from '../lease/ElectronicSignaturePad.tsx';
import { LeaseAuditTrailModal } from '../lease/LeaseAuditTrailModal.tsx';
import { LeasePrintPreviewModal } from '../lease/LeasePrintPreviewModal.tsx';
import { downloadLeaseAsPdf } from '../../utils/leasePdfGenerator.ts';

interface TenantLeaseAgreementModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string;
  onLeaseSigned?: (lease: any) => void;
}

export const TenantLeaseAgreementModal: React.FC<TenantLeaseAgreementModalProps> = ({
  isOpen,
  onClose,
  tenantId = 'user_mohammed',
  onLeaseSigned,
}) => {
  const [leases, setLeases] = useState<any[]>([]);
  const [selectedLeaseId, setSelectedLeaseId] = useState<string | null>(null);
  const [activeLease, setActiveLease] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningOpen, setIsSigningOpen] = useState(false);
  const [isAuditTrailOpen, setIsAuditTrailOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotification = (type: 'success' | 'error', text: string) => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadTenantLeases = async () => {
    setIsLoading(true);
    try {
      const effectiveTenantId = authClient.getStoredUser()?.id || tenantId;
      const res = await authClient.authFetch(`/api/leases?tenantId=${encodeURIComponent(effectiveTenantId)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.leases)) {
        setLeases(data.leases);
        const pending = data.leases.find((l: any) => l.status === 'SENT' || l.status === 'VIEWED');
        const defaultId = pending ? pending.id : data.leases[0]?.id;
        setSelectedLeaseId(defaultId);
        if (defaultId) {
          fetchSingleLease(defaultId);
        }
      }
    } catch (err: any) {
      console.error('Failed to load tenant leases:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSingleLease = async (leaseId: string) => {
    try {
      const res = await authClient.authFetch(`/api/leases/${leaseId}`);
      const data = await res.json();
      if (data.success && data.lease) {
        setActiveLease(data.lease);

        if (data.lease.status === 'SENT') {
          authClient
            .authFetch(`/api/leases/${leaseId}/view`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tenantId: authClient.getStoredUser()?.id || tenantId,
                tenantName: data.lease.tenant_name || 'Mohammed Kamau',
              }),
            })
            .then((vRes) => vRes.json())
            .then((vData) => {
              if (vData.success && vData.lease) {
                setActiveLease(vData.lease);
                setLeases((prev) =>
                  prev.map((l) => (l.id === leaseId ? { ...l, status: 'VIEWED', viewed_at: vData.lease.viewed_at } : l))
                );
              }
            })
            .catch((vErr) => console.warn('Could not record view:', vErr));
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch single lease:', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadTenantLeases();
    }
  }, [isOpen]);

  const handleSelectLease = (id: string) => {
    setSelectedLeaseId(id);
    fetchSingleLease(id);
  };

  const handleExecuteSignature = async (payload: SignaturePayload) => {
    if (!activeLease) return;
    setIsSubmitting(true);
    try {
      const res = await authClient.authFetch(`/api/leases/${activeLease.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerRole: 'TENANT',
          signatureType: payload.signatureType,
          signatureValue: payload.signatureData,
          signatureData: payload.signatureData,
          signerName: payload.signerName,
          signerIdNumber: payload.signerIdNumber,
          legalConsent: true,
          consentAccepted: true,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.lease) {
        setActiveLease(data.lease);
        setLeases((prev) =>
          prev.map((l) => (l.id === data.lease.id ? data.lease : l))
        );
        setIsSigningOpen(false);
        showNotification(
          'success',
          data.dualExecuted
            ? `Lease dual-executed & activated! Combined seal: ${data.lease.signature_hash?.slice(0, 16)}...`
            : `Lease executed successfully! Tamper seal hash: ${data.lease.signature_hash?.slice(0, 16)}...`
        );
        onLeaseSigned?.(data.lease);
      } else {
        showNotification('error', data.error || 'Failed to execute digital signature.');
      }
    } catch (err: any) {
      showNotification('error', `Error executing signature: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectLease = async () => {
    if (!activeLease) return;
    if (!rejectionReason.trim()) {
      showNotification('error', 'Please provide a clear reason for rejecting the agreement.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authClient.authFetch(`/api/leases/${activeLease.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: rejectionReason.trim(),
          tenantId: authClient.getStoredUser()?.id || tenantId,
          tenantName: activeLease.tenant_name || 'Mohammed Kamau',
        }),
      });

      const data = await res.json();
      if (data.success && data.lease) {
        setActiveLease(data.lease);
        setLeases((prev) =>
          prev.map((l) => (l.id === data.lease.id ? data.lease : l))
        );
        setIsRejectModalOpen(false);
        setRejectionReason('');
        showNotification(
          'error',
          'Tenancy agreement rejected. The landlord has been notified with your feedback.'
        );
      } else {
        showNotification('error', data.error || 'Failed to submit rejection.');
      }
    } catch (err: any) {
      showNotification('error', `Error rejecting lease: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl roomee-glass-modal rounded-3xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shadow-xs shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                Digital Tenancy Agreement
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Statutory Electronic Execution under Kenya Law (KICA Cap 411A)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {leases.length > 1 && (
              <div className="relative">
                <select
                  value={selectedLeaseId || ''}
                  onChange={(e) => handleSelectLease(e.target.value)}
                  className="px-3 py-1.5 rounded-xl roomee-glass-input text-[11px] font-mono pr-8 cursor-pointer"
                >
                  {leases.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.unit_id} ({l.status}) · {l.start_date?.slice(0, 4)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            <button
              onClick={onClose}
              aria-label="Close tenancy agreement"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {notification && (
          <div
            className={`p-3 text-xs font-bold flex items-center gap-2 ${
              notification.type === 'success'
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.text}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {isLoading ? (
            <div className="py-20 text-center text-slate-400 animate-pulse font-mono text-xs">
              Retrieving legal tenancy agreement and statutory clauses...
            </div>
          ) : !activeLease ? (
            <div className="py-16 text-center text-slate-400 font-mono text-xs">
              No tenancy agreements found for this tenant account.
            </div>
          ) : (
            <LeaseDocumentViewer
              lease={activeLease}
              onOpenAuditTrail={() => setIsAuditTrailOpen(true)}
              onSignClick={() => setIsSigningOpen(true)}
              onRejectClick={() => setIsRejectModalOpen(true)}
              isTenantView={true}
              onToast={(msg) => showNotification('success', msg)}
            />
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 font-mono text-[10px]">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Fiduciary Escrow & Legal Tenancy Registry · Roomee FMS</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeLease && (
              <>
                <button
                  type="button"
                  onClick={() => setIsPrintPreviewOpen(true)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-teal-600 dark:text-[#14B8A6]" />
                  <span>Print Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filename = downloadLeaseAsPdf(activeLease);
                    showNotification('success', `Downloaded digital lease: ${filename}`);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {isSigningOpen && activeLease && (
        <ElectronicSignaturePad
          signerRole="TENANT"
          leaseId={activeLease.id}
          agreementTitle={`${activeLease.property_title} · ${activeLease.unit_id}`}
          signerName={activeLease.tenant_name || 'Mohammed Kamau'}
          signerIdNumber={activeLease.tenant_id_number || '28491024'}
          onSign={handleExecuteSignature}
          onCancel={() => setIsSigningOpen(false)}
          isSubmitting={isSubmitting}
        />
      )}

      {isAuditTrailOpen && activeLease && (
        <LeaseAuditTrailModal
          leaseId={activeLease.id}
          leaseTitle={`${activeLease.property_title} ${activeLease.unit_id}`}
          signatureHash={activeLease.signature_hash || activeLease.landlord_signature_hash}
          onClose={() => setIsAuditTrailOpen(false)}
        />
      )}

      <LeasePrintPreviewModal
        lease={activeLease}
        isOpen={isPrintPreviewOpen}
        onClose={() => setIsPrintPreviewOpen(false)}
        onToast={(msg) => showNotification('success', msg)}
      />

      {isRejectModalOpen && activeLease && (
        <div className="fixed inset-0 z-60 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/75 dark:border-white/10">
              <h3 className="font-bold text-rose-700 dark:text-rose-400 text-sm">
                Reject Tenancy Agreement
              </h3>
              <button
                onClick={() => setIsRejectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600 dark:text-slate-300">
              Please specify your reason for rejecting the agreement for{' '}
              <strong>{activeLease.property_title} {activeLease.unit_id}</strong>. The landlord will receive your feedback to adjust terms or draft a revision.
            </p>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Reason for Rejection *
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Monthly rent increased above expected rate, or need clarification on parking allocation..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full p-2.5 roomee-glass-input rounded-xl"
                required
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleRejectLease}
                disabled={isSubmitting || !rejectionReason.trim()}
                className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer shadow-md disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting...' : 'Confirm Rejection'}
              </button>
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

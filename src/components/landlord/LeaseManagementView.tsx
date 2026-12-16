import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  CheckCircle2,
  Send,
  ShieldCheck,
  Search,
  X,
  History,
  Printer,
  Download,
  PenTool,
  AlertTriangle,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient } from '../../services/authClient.ts';
import { LandlordRentCollectionView } from './LandlordRentCollectionView.tsx';
import { LeaseDocumentViewer } from '../lease/LeaseDocumentViewer.tsx';
import { LeaseAuditTrailModal } from '../lease/LeaseAuditTrailModal.tsx';
import { StandardLeaseGeneratorModal } from '../lease/StandardLeaseGeneratorModal.tsx';
import { ElectronicSignaturePad, SignaturePayload } from '../lease/ElectronicSignaturePad.tsx';
import { LeasePrintPreviewModal } from '../lease/LeasePrintPreviewModal.tsx';
import { downloadLeaseAsPdf } from '../../utils/leasePdfGenerator.ts';
import { LeaseStatus } from '../../server/financeDb.ts';

interface LeaseManagementViewProps {
  onToast?: (msg: string) => void;
}

export const LeaseManagementView: React.FC<LeaseManagementViewProps> = ({ onToast }) => {
  useTheme();
  const [activeSubTab, setActiveSubTab] = useState<'leases' | 'rent_collection'>('leases');
  const [leases, setLeases] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingLease, setViewingLease] = useState<any | null>(null);
  const [previewLease, setPreviewLease] = useState<any | null>(null);
  const [auditLease, setAuditLease] = useState<any | null>(null);
  const [signingLease, setSigningLease] = useState<any | null>(null);
  const [isSigningSubmitting, setIsSigningSubmitting] = useState(false);
  const [terminatingLease, setTerminatingLease] = useState<any | null>(null);
  const [terminationReason, setTerminationReason] = useState('Mutual settlement');
  const [isTerminatingSubmitting, setIsTerminatingSubmitting] = useState(false);

  const loadLeases = () => {
    setIsLoading(true);
    authClient
      .authFetch('/api/leases')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.leases)) {
          setLeases(data.leases);
          setViewingLease((prev: any) =>
            prev ? data.leases.find((item: any) => item.id === prev.id) || prev : null
          );
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadLeases();
  }, []);

  const handleSendToTenant = async (leaseId: string) => {
    try {
      const storedUser = authClient.getStoredUser();
      const res = await authClient.authFetch(`/api/leases/${leaseId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorName: storedUser?.fullName || 'Peter Mwangi (Landlord)' }),
      });
      const data = await res.json();
      if (data.success) {
        onToast?.('Agreement dispatched to tenant for electronic signature!');
        loadLeases();
      } else {
        onToast?.(`Send failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      onToast?.(`Send failed: ${err.message}`);
    }
  };

  const handleActivateLease = async (leaseId: string) => {
    try {
      const storedUser = authClient.getStoredUser();
      const res = await authClient.authFetch(`/api/leases/${leaseId}/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actorName: storedUser?.fullName || 'Peter Mwangi (Landlord)' }),
      });
      const data = await res.json();
      if (data.success) {
        onToast?.('Lease formally confirmed and activated!');
        loadLeases();
      } else {
        onToast?.(`Activation failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      onToast?.(`Activation failed: ${err.message}`);
    }
  };

  const handleConfirmTerminateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminatingLease) return;
    setIsTerminatingSubmitting(true);
    try {
      const res = await authClient.authFetch(`/api/leases/${terminatingLease.id}/terminate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: terminationReason.trim() || 'Mutual settlement' }),
      });
      const data = await res.json();
      if (data.success) {
        onToast?.('Lease status updated to TERMINATED.');
        setTerminatingLease(null);
        setTerminationReason('Mutual settlement');
        loadLeases();
      } else {
        onToast?.(`Termination failed: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      onToast?.(`Termination failed: ${err.message}`);
    } finally {
      setIsTerminatingSubmitting(false);
    }
  };

  const handleLandlordExecuteSignature = async (payload: SignaturePayload) => {
    if (!signingLease) return;
    setIsSigningSubmitting(true);
    try {
      const res = await authClient.authFetch(`/api/leases/${signingLease.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signerRole: 'LANDLORD',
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
        setSigningLease(null);
        setLeases((prev) => prev.map((l) => (l.id === data.lease.id ? data.lease : l)));
        if (viewingLease && viewingLease.id === data.lease.id) {
          setViewingLease(data.lease);
        }
        onToast?.(
          data.dualExecuted
            ? 'Counter-signature captured! Agreement dual-sealed and activated.'
            : 'Landlord electronic signature captured and sealed under KICA Sec 83B.'
        );
      } else {
        onToast?.(`Signature failed: ${data.error || 'Unable to execute Landlord signature.'}`);
      }
    } catch (err: any) {
      onToast?.(`Signature failed: ${err.message}`);
    } finally {
      setIsSigningSubmitting(false);
    }
  };

  const filteredLeases = leases.filter((l) => {
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        l.property_title?.toLowerCase().includes(q) ||
        l.unit_id?.toLowerCase().includes(q) ||
        l.tenant_name?.toLowerCase().includes(q) ||
        l.id?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getStatusClass = (status: LeaseStatus) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'SIGNED':
        return 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      case 'VIEWED':
        return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'SENT':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'DRAFT':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
      case 'EXPIRED':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'TERMINATED':
        return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveSubTab('leases')}
          className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeSubTab === 'leases'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span>Digital Leases & Tenancies</span>
          <span className="font-mono tabular-nums opacity-85">({leases.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rent_collection')}
          className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeSubTab === 'rent_collection'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <span>Automated Rent Collection</span>
        </button>
      </div>

      {activeSubTab === 'rent_collection' ? (
        <LandlordRentCollectionView onToast={onToast} />
      ) : (
        <div className="space-y-4">
          {/* Header & Generate Button */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100 uppercase">
                Standardized Digital Leases & E-Signatures
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate pre-filled Kenyan residential agreements, capture dual-party signatures, and verify audit seals.
              </p>
            </div>

            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Generate Digital Lease</span>
            </button>
          </div>

          {/* Status Filter Tabs */}
          <div className="roomee-glass-card flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl text-xs">
            {['ALL', 'DRAFT', 'SENT', 'VIEWED', 'SIGNED', 'ACTIVE', 'EXPIRED', 'TERMINATED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer tabular-nums ${
                  statusFilter === st
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st}
                <span className="ml-1.5 opacity-75">
                  ({st === 'ALL' ? leases.length : leases.filter((l) => l.status === st).length})
                </span>
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by tenant name, property title, unit number, or agreement ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="roomee-glass-input w-full pl-9 pr-3 py-2.5 rounded-2xl text-xs outline-hidden"
            />
          </div>

          {/* Leases List */}
          {isLoading ? (
            <div className="py-16 text-center text-xs text-slate-400 font-mono">
              Loading digital tenancy agreements...
            </div>
          ) : filteredLeases.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 font-mono roomee-glass-card rounded-3xl p-8">
              No agreements matching filter "{statusFilter}".
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLeases.map((l) => {
                const landlordSigned = Boolean(l.landlord_signed_at || l.landlord_signature_hash);
                const tenantSigned = Boolean(l.signed_at);
                const canLandlordSign =
                  !landlordSigned && l.status !== 'TERMINATED' && l.status !== 'EXPIRED';

                return (
                  <div
                    key={l.id}
                    className="roomee-glass-card roomee-glass-card-hover p-4 sm:p-5 rounded-3xl space-y-3 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 flex items-center justify-center font-bold shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              {l.property_title} · {l.unit_id}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${getStatusClass(
                                l.status
                              )}`}
                            >
                              {l.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5 tabular-nums">
                            Tenant: <strong className="text-slate-800 dark:text-slate-200">{l.tenant_name}</strong>{' '}
                            (ID: {l.tenant_id_number || 'Pending'} · {l.tenant_phone})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                        <button
                          onClick={() => setViewingLease(l)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 font-bold text-slate-700 dark:text-slate-200 text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View Document</span>
                        </button>

                        <button
                          onClick={() => setAuditLease(l)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 font-bold text-slate-700 dark:text-slate-200 text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Audit History"
                        >
                          <History className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          <span>Audit Trail</span>
                        </button>
                      </div>
                    </div>

                    {/* Financial & Term Specs */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                      <div className="p-2.5 bg-slate-50/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                        <span className="text-slate-500 dark:text-slate-400 block text-[9px]">MONTHLY RENT</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          KSh {Number(l.rent_monthly || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                        <span className="text-slate-500 dark:text-slate-400 block text-[9px]">ESCROW DEPOSIT</span>
                        <span className="font-bold text-teal-700 dark:text-teal-300">
                          KSh {Number(l.deposit_amount || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                        <span className="text-slate-500 dark:text-slate-400 block text-[9px]">COMMENCEMENT</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{l.start_date}</span>
                      </div>
                      <div className="p-2.5 bg-slate-50/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                        <span className="text-slate-500 dark:text-slate-400 block text-[9px]">EXPIRATION</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{l.end_date}</span>
                      </div>
                    </div>

                    {/* Signature Progress & Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
                        <span className="text-slate-600 dark:text-slate-400">
                          <strong className={landlordSigned ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                            {landlordSigned ? 'Landlord Signed' : 'Landlord Pending'}
                          </strong>
                          {' · '}
                          <strong className={tenantSigned ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                            {tenantSigned ? 'Tenant Signed' : 'Tenant Pending'}
                          </strong>
                        </span>

                        {(l.signature_hash || l.landlord_signature_hash) && (
                          <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-bold text-[10px]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              Seal: {(l.signature_hash || l.landlord_signature_hash).slice(0, 18)}...
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canLandlordSign && (
                          <button
                            onClick={() => setSigningLease(l)}
                            className="px-3 py-1.5 rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <PenTool className="w-3 h-3" />
                            <span>{tenantSigned ? 'Counter-Sign & Activate' : 'Sign as Landlord'}</span>
                          </button>
                        )}

                        {l.status === 'DRAFT' && (
                          <button
                            onClick={() => handleSendToTenant(l.id)}
                            className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send to Tenant</span>
                          </button>
                        )}

                        {l.status === 'SIGNED' && landlordSigned && (
                          <button
                            onClick={() => handleActivateLease(l.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Activate Tenancy</span>
                          </button>
                        )}

                        {l.status === 'ACTIVE' && (
                          <button
                            onClick={() => {
                              setTerminatingLease(l);
                              setTerminationReason('Mutual settlement');
                            }}
                            className="px-2.5 py-1.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Terminate
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPreviewLease(l)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Open A4 Print Preview"
                        >
                          <Printer className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                          <span>Print Preview</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const filename = downloadLeaseAsPdf(l);
                            onToast?.(`Downloaded digital lease: ${filename}`);
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="One-Click Download Digital Lease PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download PDF</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STANDARDIZED LEASE GENERATOR MODAL */}
          <StandardLeaseGeneratorModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onCreated={(_lease, message) => {
              onToast?.(message);
              loadLeases();
            }}
            onError={(errMsg) => onToast?.(errMsg)}
          />

          {/* VIEW AGREEMENT MODAL */}
          {viewingLease && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
              <div className="w-full max-w-4xl roomee-glass-modal rounded-3xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
                <div className="px-5 py-4 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.03] shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                        Legal Tenancy Agreement
                      </h3>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {viewingLease.property_title} {viewingLease.unit_id} · #{viewingLease.id}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewingLease(null)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 sm:p-6 overflow-y-auto flex-1">
                  <LeaseDocumentViewer
                    lease={viewingLease}
                    onOpenAuditTrail={() => setAuditLease(viewingLease)}
                    onLandlordSignClick={
                      !viewingLease.landlord_signed_at &&
                      viewingLease.status !== 'TERMINATED' &&
                      viewingLease.status !== 'EXPIRED'
                        ? () => setSigningLease(viewingLease)
                        : undefined
                    }
                    isTenantView={false}
                    onToast={onToast}
                  />
                </div>

                <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewLease(viewingLease)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-teal-600" />
                      <span>Print Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const filename = downloadLeaseAsPdf(viewingLease);
                        onToast?.(`Downloaded digital lease: ${filename}`);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingLease(null)}
                    className="px-4 py-2 bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LANDLORD E-SIGNATURE CAPTURE MODAL */}
          {signingLease && (
            <ElectronicSignaturePad
              signerRole="LANDLORD"
              leaseId={signingLease.id}
              agreementTitle={`${signingLease.property_title} · ${signingLease.unit_id}`}
              signerName={authClient.getStoredUser()?.fullName || 'Peter Mwangi'}
              signerIdNumber={signingLease.landlord_id_number || '22194011'}
              onSign={handleLandlordExecuteSignature}
              onCancel={() => setSigningLease(null)}
              isSubmitting={isSigningSubmitting}
            />
          )}

          {/* INLINE TERMINATION CONFIRMATION MODAL */}
          {terminatingLease && (
            <div className="fixed inset-0 z-60 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
              <form
                onSubmit={handleConfirmTerminateLease}
                className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                  <h3 className="font-bold text-rose-700 dark:text-rose-400 text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Terminate Tenancy Agreement</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTerminatingLease(null)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-slate-600 dark:text-slate-300">
                  Confirm termination for{' '}
                  <strong>
                    {terminatingLease.property_title} · {terminatingLease.unit_id}
                  </strong>{' '}
                  ({terminatingLease.tenant_name}). This records an immutable termination event in the audit log.
                </p>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Reason for Termination *
                  </label>
                  <textarea
                    rows={3}
                    value={terminationReason}
                    onChange={(e) => setTerminationReason(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl outline-hidden"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isTerminatingSubmitting || !terminationReason.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {isTerminatingSubmitting ? 'Terminating...' : 'Confirm Termination'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminatingLease(null)}
                    className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* AUDIT TRAIL MODAL */}
          {auditLease && (
            <LeaseAuditTrailModal
              leaseId={auditLease.id}
              leaseTitle={`${auditLease.property_title} ${auditLease.unit_id}`}
              signatureHash={auditLease.signature_hash || auditLease.landlord_signature_hash}
              onClose={() => setAuditLease(null)}
            />
          )}

          {/* ONE-CLICK A4 PRINT PREVIEW & PDF DOWNLOAD MODAL */}
          <LeasePrintPreviewModal
            lease={previewLease}
            isOpen={Boolean(previewLease)}
            onClose={() => setPreviewLease(null)}
            onToast={onToast}
          />
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  FileText,
  ScanFace,
  Landmark,
  BadgeCheck,
  History,
  Plus,
  RefreshCw,
  Eye,
  Lock,
  X,
  Building2,
  Flag,
  MessageSquareWarning,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { AdminVerificationCenterView } from './AdminVerificationCenterView.tsx';
import { AdminKycPolicyView } from './AdminKycPolicyView.tsx';

type KycApplicantRole = 'LANDLORD' | 'HOST' | 'AGENT' | 'TENANT' | 'HUNTER' | 'PROPERTY';
type KycEntityType = 'INDIVIDUAL' | 'CORPORATE';
type KycCaseStatus = 'PENDING_REVIEW' | 'IN_REVIEW' | 'INFO_REQUESTED' | 'VERIFIED' | 'REJECTED';
type KycCheckStatus = 'VERIFIED' | 'PENDING' | 'FAILED';

interface KycCheckMatrix {
  identityMatch: KycCheckStatus;
  kraTaxCheck: KycCheckStatus;
  biometricLiveness: KycCheckStatus;
  payoutOwnershipCheck: KycCheckStatus;
}

interface KycDocumentAsset {
  id: string;
  label: string;
  docType: string;
  referenceMasked: string;
  uploadedAt: string;
  status: KycCheckStatus;
  previewUrl: string;
  notes?: string;
}

interface KycAuditEntry {
  id: string;
  actor: string;
  action: string;
  previousStatus: KycCaseStatus;
  newStatus: KycCaseStatus;
  notes: string;
  timestamp: string;
}

interface KycCaseRecord {
  id: string;
  caseNumber: string;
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
  amlPepStatus: 'CLEAR' | 'REVIEW' | 'FLAGGED';
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH';
  beneficiaryId?: string;
  propertyId?: string;
  propertyTitle?: string;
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

interface KycSummaryKpis {
  totalCases: number;
  pendingCount: number;
  infoRequestedCount: number;
  verifiedCount: number;
  rejectedCount: number;
  flaggedRiskCount: number;
  avgLivenessScore: number;
}

interface BeneficiarySummary {
  beneficiaryId: string;
  beneficiaryName: string;
  verificationStatus: string;
  isVerified: boolean;
  payoutAccount: string;
  payoutChannel: string;
}

interface AdminKycVerificationPortalViewProps {
  adminUser?: AuthSessionUser | null;
  onToast: (msg: string) => void;
}

const CHECK_LABELS: Array<{
  key: keyof KycCheckMatrix;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'identityMatch',
    title: 'Government ID / CR12',
    subtitle: 'National ID, Passport or Registrar of Companies match',
  },
  {
    key: 'kraTaxCheck',
    title: 'KRA PIN & Tax Clearance',
    subtitle: 'Tax compliance certificate validity & owner match',
  },
  {
    key: 'biometricLiveness',
    title: 'Biometric Selfie Liveness',
    subtitle: 'Anti-spoofing face match against ID photo',
  },
  {
    key: 'payoutOwnershipCheck',
    title: 'Payout & Title Ownership',
    subtitle: 'Bank / M-Pesa Paybill ownership & property mandate',
  },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export const AdminKycVerificationPortalView: React.FC<AdminKycVerificationPortalViewProps> = ({
  adminUser,
  onToast,
}) => {
  const [portalDesk, setPortalDesk] = useState<'identity_kyc' | 'property_4pillar' | 'portal_policy'>('identity_kyc');
  const [cases, setCases] = useState<KycCaseRecord[]>([]);
  const [kpis, setKpis] = useState<KycSummaryKpis>({
    totalCases: 0,
    pendingCount: 0,
    infoRequestedCount: 0,
    verifiedCount: 0,
    rejectedCount: 0,
    flaggedRiskCount: 0,
    avgLivenessScore: 0,
  });
  const [beneficiaries, setBeneficiaries] = useState<BeneficiarySummary[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [decisionNotes, setDecisionNotes] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<KycDocumentAsset | null>(null);

  // New KYC Dossier Modal
  const [showNewModal, setShowNewModal] = useState<boolean>(false);
  const [newForm, setNewForm] = useState({
    applicantName: '',
    organizationName: '',
    role: 'LANDLORD' as KycApplicantRole,
    entityType: 'INDIVIDUAL' as KycEntityType,
    email: '',
    phone: '+2547',
    idDocumentType: 'NATIONAL_ID' as 'NATIONAL_ID' | 'PASSPORT' | 'CERTIFICATE_OF_INC',
    idNumber: '',
    kraPin: '',
    countyCity: 'Westlands, Nairobi',
    payoutChannel: 'MPESA_PAYBILL' as 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER',
    payoutAccount: '',
    propertyTitle: '',
  });

  const activeRole = adminUser?.role || authClient.getStoredUser()?.role || 'GUEST';

  const fetchCases = useCallback(async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());

      const res = await authClient.authFetch(`/api/admin/kyc/cases?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAccessError(data.error || 'Super Admin authorization required for KYC Verification Portal.');
        setCases([]);
        return;
      }
      const nextCases: KycCaseRecord[] = Array.isArray(data.cases) ? data.cases : [];
      setCases(nextCases);
      if (data.kpis) setKpis(data.kpis);
      if (Array.isArray(data.beneficiaries)) setBeneficiaries(data.beneficiaries);

      setSelectedCaseId((prev) => {
        if (prev && nextCases.some((c) => c.id === prev)) return prev;
        return nextCases[0]?.id || null;
      });
    } catch (err: any) {
      setAccessError(err?.message || 'Unable to connect to KYC Verification server.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, searchQuery]);

  useEffect(() => {
    void fetchCases();
  }, [fetchCases]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || cases[0] || null,
    [cases, selectedCaseId]
  );

  const linkedBeneficiary = useMemo(() => {
    if (!selectedCase?.beneficiaryId) return null;
    return beneficiaries.find((b) => b.beneficiaryId === selectedCase.beneficiaryId) || null;
  }, [beneficiaries, selectedCase]);

  const handleUpdateCheck = async (checkKey: keyof KycCheckMatrix, status: KycCheckStatus) => {
    if (!selectedCase) return;
    setSubmitting(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/cases/${encodeURIComponent(selectedCase.id)}/checks`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkKey, status }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not update KYC check.');
        return;
      }
      await fetchCases();
      onToast(`Updated ${checkKey} to ${status}`);
    } catch (err: any) {
      onToast(err?.message || 'Network error updating check.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (decision: 'APPROVE' | 'INFO_REQUESTED' | 'REJECT' | 'FLAG_RISK') => {
    if (!selectedCase) return;
    if (decision !== 'APPROVE' && decisionNotes.trim().length < 5) {
      onToast('Enter compliance notes (min 5 characters) before submitting this decision.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/cases/${encodeURIComponent(selectedCase.id)}/decision`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision,
            notes:
              decisionNotes.trim() ||
              (decision === 'APPROVE'
                ? 'All identity, KRA tax, liveness, and payout ownership documents verified by Super Admin.'
                : ''),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not apply KYC decision.');
        return;
      }
      setDecisionNotes('');
      await fetchCases();
      onToast(data.message || `KYC decision ${decision} recorded.`);
    } catch (err: any) {
      onToast(err?.message || 'Network error applying KYC decision.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDossier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authClient.authFetch('/api/admin/kyc/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not submit KYC dossier.');
        return;
      }
      setShowNewModal(false);
      setNewForm({
        applicantName: '',
        organizationName: '',
        role: 'LANDLORD',
        entityType: 'INDIVIDUAL',
        email: '',
        phone: '+2547',
        idDocumentType: 'NATIONAL_ID',
        idNumber: '',
        kraPin: '',
        countyCity: 'Westlands, Nairobi',
        payoutChannel: 'MPESA_PAYBILL',
        payoutAccount: '',
        propertyTitle: '',
      });
      await fetchCases();
      if (data.kycCase?.id) setSelectedCaseId(data.kycCase.id);
      onToast(data.message || 'KYC dossier created.');
    } catch (err: any) {
      onToast(err?.message || 'Network error creating KYC dossier.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: KycCaseStatus) => {
    switch (status) {
      case 'VERIFIED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
      case 'PENDING_REVIEW':
        return 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
      case 'IN_REVIEW':
        return 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800';
      case 'INFO_REQUESTED':
        return 'bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800';
      case 'REJECTED':
        return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Super Admin KYC Verification Portal Banner */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 rounded-2xl border border-white/15 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#14B8A6] to-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-md">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                Super Admin KYC Verification Portal
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30">
                Super Admin Only
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                Payout Settlement Sync
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Review National ID / CR12 documents, KRA tax compliance, biometric liveness, and beneficiary payout ownership before unlocking disbursements.
            </p>
          </div>
        </div>

        {/* Desk Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="p-1 rounded-xl bg-white/10 border border-white/15 flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setPortalDesk('identity_kyc')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                portalDesk === 'identity_kyc'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Identity &amp; Payout KYC
            </button>
            <button
              type="button"
              onClick={() => setPortalDesk('property_4pillar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                portalDesk === 'property_4pillar'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Property 4-Pillar Queue
            </button>
            <button
              type="button"
              onClick={() => setPortalDesk('portal_policy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                portalDesk === 'portal_policy'
                  ? 'bg-amber-400 text-[#0B1220] shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Portal KYC &amp; Docs
            </button>
          </div>

          {portalDesk === 'identity_kyc' && !accessError && (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-300 text-[#0B1220] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New KYC Case</span>
            </button>
          )}
        </div>
      </div>

      {portalDesk === 'portal_policy' ? (
        <AdminKycPolicyView adminUser={adminUser} onToast={onToast} />
      ) : portalDesk === 'property_4pillar' ? (
        <AdminVerificationCenterView onToast={onToast} />
      ) : accessError ? (
        <div className="roomee-glass-panel rounded-2xl border border-rose-500/30 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Super Admin Authentication Required
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {accessError} (Current session role: <span className="font-bold">{activeRole}</span>)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchCases()}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="roomee-glass-card p-3.5 rounded-2xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Pending KYC Queue
              </span>
              <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5 block">
                {kpis.pendingCount}
              </span>
            </div>
            <div className="roomee-glass-card p-3.5 rounded-2xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Verified Partners
              </span>
              <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 block">
                {kpis.verifiedCount}
              </span>
            </div>
            <div className="roomee-glass-card p-3.5 rounded-2xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                AML / Risk Flagged
              </span>
              <span className="text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 block">
                {kpis.flaggedRiskCount}
              </span>
            </div>
            <div className="roomee-glass-card p-3.5 rounded-2xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Info Requested
              </span>
              <span className="text-xl font-extrabold text-violet-600 dark:text-violet-400 tabular-nums mt-0.5 block">
                {kpis.infoRequestedCount}
              </span>
            </div>
            <div className="roomee-glass-card p-3.5 rounded-2xl col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Avg Biometric Liveness
              </span>
              <span className="text-xl font-extrabold text-[#0F766E] dark:text-[#14B8A6] tabular-nums mt-0.5 block">
                {kpis.avgLivenessScore}%
              </span>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="roomee-glass-panel p-3.5 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {(['ALL', 'LANDLORD', 'HOST', 'AGENT', 'TENANT', 'HUNTER'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    roleFilter === r
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'roomee-glass-card-hover text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="roomee-glass-input px-3 py-2 rounded-xl text-xs font-semibold"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="INFO_REQUESTED">Info Requested</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, case #, ID, KRA..."
                  className="roomee-glass-input w-full pl-8 pr-3 py-2 text-xs rounded-xl"
                />
              </div>

              <button
                type="button"
                onClick={() => void fetchCases()}
                disabled={loading}
                className="roomee-glass-card-hover p-2 rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
                title="Refresh KYC Queue"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Two-Pane KYC Workstation */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left Pane: KYC Queue List */}
            <div className="xl:col-span-5 space-y-2.5">
              {loading && cases.length === 0 ? (
                <div className="roomee-glass-panel rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Loading KYC Verification Queue...
                </div>
              ) : cases.length === 0 ? (
                <div className="roomee-glass-panel rounded-2xl p-8 text-center space-y-2">
                  <ShieldCheck className="w-9 h-9 text-slate-400 mx-auto" />
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    No KYC dossiers match your filters
                  </p>
                </div>
              ) : (
                cases.map((item) => {
                  const isSelected = selectedCase?.id === item.id;
                  const passedChecks = Object.values(item.checks).filter((s) => s === 'VERIFIED').length;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCaseId(item.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-teal-500/10 dark:bg-[#14B8A6]/15 border-[#14B8A6] ring-1 ring-[#14B8A6]/30 shadow-sm'
                          : 'roomee-glass-card-hover'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 bg-slate-200/70 dark:bg-white/10 px-2 py-0.5 rounded-md tabular-nums">
                            {item.caseNumber}
                          </span>
                          <span className="text-[10px] font-bold uppercase text-[#0F766E] dark:text-[#14B8A6] bg-teal-500/15 px-2 py-0.5 rounded-md">
                            {item.role}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${statusBadge(
                            item.status
                          )}`}
                        >
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.applicantName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.organizationName ? `${item.organizationName} · ` : ''}
                          {item.countyCity}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {passedChecks}/4 Checks
                          </span>
                          <span
                            className={`font-bold px-2 py-0.5 rounded-md text-[10px] ${
                              item.riskTier === 'HIGH'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : item.riskTier === 'MEDIUM'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {item.riskTier} RISK
                          </span>
                        </div>
                        <span className="text-slate-500 dark:text-slate-400 font-medium">
                          {formatRelativeTime(item.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Pane: Selected KYC Dossier Inspector */}
            <div className="xl:col-span-7">
              {selectedCase ? (
                <div className="roomee-glass-panel rounded-2xl overflow-hidden">
                  {/* Dossier Header */}
                  <div className="p-5 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-start justify-between gap-3 bg-slate-100/60 dark:bg-white/5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          {selectedCase.caseNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${statusBadge(
                            selectedCase.status
                          )}`}
                        >
                          {selectedCase.status.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                            selectedCase.amlPepStatus === 'CLEAR'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : selectedCase.amlPepStatus === 'REVIEW'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          AML/PEP: {selectedCase.amlPepStatus}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                        {selectedCase.applicantName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedCase.organizationName || selectedCase.entityType} · {selectedCase.role} · {selectedCase.countyCity}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                        Biometric Liveness
                      </span>
                      <div className="flex items-center justify-end gap-1.5 mt-0.5">
                        <ScanFace className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                        <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {selectedCase.selfieLivenessScore}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 space-y-5 text-xs">
                    {/* Masked Identity & Payout Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="roomee-glass-card p-3.5 rounded-xl space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          Identity &amp; Tax Profile
                        </span>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">{selectedCase.idDocumentType.replace(/_/g, ' ')}:</span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {selectedCase.idNumberMasked}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">KRA PIN:</span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {selectedCase.kraPinMasked}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Phone / Email:</span>
                          <span className="text-slate-700 dark:text-slate-300 truncate max-w-[180px] tabular-nums">
                            {selectedCase.phoneMasked}
                          </span>
                        </div>
                      </div>

                      <div className="roomee-glass-card p-3.5 rounded-xl space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                          Settlement &amp; Beneficiary Sync
                        </span>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Channel:</span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {selectedCase.payoutChannel.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Account:</span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {selectedCase.payoutAccountMasked}
                          </span>
                        </div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Settlement Gate:</span>
                          {linkedBeneficiary ? (
                            <span
                              className={`font-bold text-[10px] px-2 py-0.5 rounded-lg ${
                                linkedBeneficiary.isVerified
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {linkedBeneficiary.isVerified ? 'PAYOUT ENABLED' : 'PAYOUT LOCKED'}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400 font-medium">
                              {selectedCase.status === 'VERIFIED' ? 'Cleared' : 'Awaiting KYC'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 4-Check Compliance Matrix */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          4-Point KYC Compliance Matrix
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Toggle individual verification gates
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {CHECK_LABELS.map((check) => {
                          const current = selectedCase.checks[check.key];
                          return (
                            <div
                              key={check.key}
                              className="roomee-glass-card p-3 rounded-xl flex flex-col justify-between gap-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-bold text-slate-900 dark:text-white">
                                    {check.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    {check.subtitle}
                                  </p>
                                </div>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                                    current === 'VERIFIED'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : current === 'FAILED'
                                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {current}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => void handleUpdateCheck(check.key, 'VERIFIED')}
                                  className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] cursor-pointer transition-colors"
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => void handleUpdateCheck(check.key, 'PENDING')}
                                  className="flex-1 py-1.5 rounded-lg bg-slate-200/70 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-semibold text-[11px] cursor-pointer transition-colors"
                                >
                                  Pending
                                </button>
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => void handleUpdateCheck(check.key, 'FAILED')}
                                  className="flex-1 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-bold text-[11px] cursor-pointer transition-colors"
                                >
                                  Fail
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Submitted KYC Documents */}
                    <div className="space-y-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        Submitted Verification Evidence ({selectedCase.documents.length})
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {selectedCase.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="roomee-glass-card p-2.5 rounded-xl flex items-center gap-3"
                          >
                            <img
                              src={doc.previewUrl}
                              alt={doc.label}
                              className="w-14 h-14 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {doc.label}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                {doc.referenceMasked}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    doc.status === 'VERIFIED'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : doc.status === 'FAILED'
                                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {doc.status}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setPreviewDoc(doc)}
                                  className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>Inspect</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Super Admin Decision Controls */}
                    <div className="roomee-glass-card p-4 rounded-2xl space-y-3">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                        Compliance Decision &amp; Audit Rationale
                      </label>
                      <textarea
                        rows={2}
                        value={decisionNotes}
                        onChange={(e) => setDecisionNotes(e.target.value)}
                        placeholder="Enter verification confirmation or specific reason for requesting documents / rejecting..."
                        className="roomee-glass-input w-full px-3 py-2 text-xs rounded-xl"
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDecision('APPROVE')}
                          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve KYC</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDecision('INFO_REQUESTED')}
                          className="py-2.5 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5" />
                          <span>Request Docs</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDecision('FLAG_RISK')}
                          className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#0B1220] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Flag AML Risk</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleDecision('REJECT')}
                          className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject KYC</span>
                        </button>
                      </div>
                    </div>

                    {/* Immutable Audit Trail */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <History className="w-3.5 h-3.5" />
                        <span>Immutable KYC Audit Trail</span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 no-scrollbar">
                        {selectedCase.auditTrail.map((log) => (
                          <div
                            key={log.id}
                            className="roomee-glass-card p-2.5 rounded-xl flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {log.actor}
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                                  {log.action}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                {log.notes}
                              </p>
                            </div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                              {formatRelativeTime(log.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="roomee-glass-panel rounded-2xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Select a KYC dossier from the queue to inspect identity documents and issue a compliance decision.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Document Zoom Inspection Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-xl rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/15">
              <div>
                <p className="text-xs font-bold">{previewDoc.label}</p>
                <p className="text-[11px] text-slate-300 tabular-nums">
                  Ref: {previewDoc.referenceMasked}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <img
                src={previewDoc.previewUrl}
                alt={previewDoc.label}
                className="w-full max-h-[60vh] object-contain rounded-xl bg-slate-100 dark:bg-[#0B1220]"
              />
              {previewDoc.notes && (
                <p className="roomee-glass-card text-xs text-slate-700 dark:text-slate-300 p-3 rounded-xl">
                  {previewDoc.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New KYC Dossier Intake Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <form
            onSubmit={handleCreateDossier}
            className="roomee-glass-modal w-full max-w-lg rounded-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/15">
              <h3 className="text-sm font-bold">New Super Admin KYC Intake</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto no-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Full Name *</label>
                  <input
                    required
                    value={newForm.applicantName}
                    onChange={(e) => setNewForm((p) => ({ ...p, applicantName: e.target.value }))}
                    placeholder="e.g. Mary Muthoni"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Organization / Agency</label>
                  <input
                    value={newForm.organizationName}
                    onChange={(e) => setNewForm((p) => ({ ...p, organizationName: e.target.value }))}
                    placeholder="Optional"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Portal Role</label>
                  <select
                    value={newForm.role}
                    onChange={(e) =>
                      setNewForm((p) => ({ ...p, role: e.target.value as KycApplicantRole }))
                    }
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  >
                    <option value="LANDLORD">LANDLORD</option>
                    <option value="HOST">HOST</option>
                    <option value="AGENT">AGENT</option>
                    <option value="TENANT">TENANT</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Entity Type</label>
                  <select
                    value={newForm.entityType}
                    onChange={(e) =>
                      setNewForm((p) => ({ ...p, entityType: e.target.value as KycEntityType }))
                    }
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  >
                    <option value="INDIVIDUAL">INDIVIDUAL</option>
                    <option value="CORPORATE">CORPORATE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={newForm.email}
                    onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="partner@roomee.co.ke"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Phone *</label>
                  <input
                    required
                    value={newForm.phone}
                    onChange={(e) => setNewForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+254712345678"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">ID Doc Type</label>
                  <select
                    value={newForm.idDocumentType}
                    onChange={(e) =>
                      setNewForm((p) => ({
                        ...p,
                        idDocumentType: e.target.value as any,
                      }))
                    }
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  >
                    <option value="NATIONAL_ID">National ID</option>
                    <option value="PASSPORT">Passport</option>
                    <option value="CERTIFICATE_OF_INC">CR12 / Cert of Inc</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">ID / Reg Number *</label>
                  <input
                    required
                    value={newForm.idNumber}
                    onChange={(e) => setNewForm((p) => ({ ...p, idNumber: e.target.value }))}
                    placeholder="34881209"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">KRA PIN</label>
                  <input
                    value={newForm.kraPin}
                    onChange={(e) => setNewForm((p) => ({ ...p, kraPin: e.target.value }))}
                    placeholder="A00912345Z"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Payout Channel</label>
                  <select
                    value={newForm.payoutChannel}
                    onChange={(e) =>
                      setNewForm((p) => ({ ...p, payoutChannel: e.target.value as any }))
                    }
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  >
                    <option value="MPESA_PAYBILL">M-Pesa Paybill</option>
                    <option value="MPESA_TILL">M-Pesa Till</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">Payout Account / Paybill</label>
                  <input
                    value={newForm.payoutAccount}
                    onChange={(e) => setNewForm((p) => ({ ...p, payoutAccount: e.target.value }))}
                    placeholder="e.g. Paybill 247247"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="roomee-glass-card-hover px-4 py-2 rounded-xl text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold cursor-pointer transition-colors"
                >
                  Create KYC Dossier
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

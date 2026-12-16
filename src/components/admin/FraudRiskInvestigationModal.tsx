import React, { useState } from 'react';
import {
  X,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Eye,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  History,
  UserX,
  Building,
  CreditCard,
  Copy,
  Zap,
  Users,
  CalendarX,
  ArrowRight,
  Check
} from 'lucide-react';
import {
  FraudRiskSignal,
  FraudRiskStore,
  FraudRiskLevel
} from '../../data/fraudRiskCenterDb.ts';
import { CURRENT_ADMIN } from '../../data/mockData.ts';

interface FraudRiskInvestigationModalProps {
  signal: FraudRiskSignal;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const FraudRiskInvestigationModal: React.FC<FraudRiskInvestigationModalProps> = ({
  signal,
  onClose,
  onToast,
}) => {
  // Action Sub-Modal State
  const [activeActionModal, setActiveActionModal] = useState<
    | 'OPEN_INVESTIGATION'
    | 'REQUEST_VERIFICATION'
    | 'TEMPORARILY_RESTRICT'
    | 'SUSPEND_LISTING'
    | 'SUSPEND_ACCOUNT'
    | 'CLEAR_SIGNAL'
    | null
  >(null);

  // Form Inputs
  const [actionReason, setActionReason] = useState('');
  const [restrictionHours, setRestrictionHours] = useState(24);
  const [validationError, setValidationError] = useState('');

  // Risk badge color helper
  const getRiskBadge = (level: FraudRiskLevel) => {
    switch (level) {
      case 'CRITICAL':
        return 'bg-rose-950 text-rose-300 border-rose-600';
      case 'HIGH':
        return 'bg-orange-950 text-orange-300 border-orange-600';
      case 'MEDIUM':
        return 'bg-amber-950 text-amber-300 border-amber-600';
      case 'LOW':
        return 'bg-slate-800 text-slate-300 border-slate-600';
    }
  };

  // 1. OPEN INVESTIGATION
  const handleConfirmOpenInvestigation = (e: React.FormEvent) => {
    e.preventDefault();
    FraudRiskStore.openInvestigation(
      signal.id,
      CURRENT_ADMIN.name,
      actionReason || 'Assigned to active investigator for evidence gathering.'
    );
    onToast(`Investigation opened for ${signal.id}. Logged to audit trail.`);
    setActiveActionModal(null);
    setActionReason('');
  };

  // 2. REQUEST VERIFICATION
  const handleConfirmRequestVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setValidationError('Please specify the verification documents or proof required.');
      return;
    }
    FraudRiskStore.requestVerification(signal.id, CURRENT_ADMIN.name, actionReason.trim());
    onToast(`Verification requested for ${signal.targetName}.`);
    setActiveActionModal(null);
    setActionReason('');
    setValidationError('');
  };

  // 3. TEMPORARILY RESTRICT
  const handleConfirmRestrict = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setValidationError('Please provide justification for temporary restriction.');
      return;
    }
    FraudRiskStore.temporarilyRestrict(
      signal.id,
      CURRENT_ADMIN.name,
      restrictionHours,
      actionReason.trim()
    );
    onToast(`Temporary restriction (${restrictionHours}h) applied to ${signal.targetName}.`);
    setActiveActionModal(null);
    setActionReason('');
    setValidationError('');
  };

  // 4. SUSPEND LISTING
  const handleConfirmSuspendListing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setValidationError('Mandatory: Reason for listing suspension must be provided.');
      return;
    }
    FraudRiskStore.suspendListing(signal.id, CURRENT_ADMIN.name, actionReason.trim());
    onToast(`Listing suspended. Permanent audit entry created.`);
    setActiveActionModal(null);
    setActionReason('');
    setValidationError('');
  };

  // 5. SUSPEND ACCOUNT
  const handleConfirmSuspendAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setValidationError('Mandatory: Reason for account suspension must be provided.');
      return;
    }
    FraudRiskStore.suspendAccount(signal.id, CURRENT_ADMIN.name, actionReason.trim());
    onToast(`Account suspended permanently. Permanent audit entry created.`);
    setActiveActionModal(null);
    setActionReason('');
    setValidationError('');
  };

  // 6. CLEAR SIGNAL
  const handleConfirmClearSignal = (e: React.FormEvent) => {
    e.preventDefault();
    FraudRiskStore.clearSignal(
      signal.id,
      CURRENT_ADMIN.name,
      actionReason || 'Verified legitimate operational activity.'
    );
    onToast(`Signal ${signal.id} cleared as legitimate.`);
    setActiveActionModal(null);
    setActionReason('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0B1220]/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl roomee-glass-modal rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#4C0519] text-white flex items-center justify-between border-b border-white/12 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-bold text-rose-300 bg-rose-500/20 px-2.5 py-1 rounded-xl border border-rose-400/35 tabular-nums shrink-0">
              {signal.id}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight truncate">
                Fraud & Risk Signal Inspector
              </h3>
              <p className="text-[11px] text-slate-300 tabular-nums truncate">
                Detected {signal.timeAgo} ({signal.detectedAt})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs no-scrollbar">
          {/* IMPORTANT PRINCIPLE BANNER */}
          <div className="p-3.5 bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/35 rounded-2xl flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-amber-950 dark:text-amber-200 uppercase text-[11px] tracking-wide">
                Important Operational Doctrine:
              </h4>
              <p className="text-amber-900 dark:text-amber-100 font-semibold mt-0.5 leading-relaxed text-xs">
                &ldquo;A risk signal is not automatically proof of fraud. Admin must investigate.&rdquo;
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                Maintain procedural neutrality. Validate evidence, corroborate account history, and give respondents a legitimate avenue to verify identity before taking punitive action.
              </p>
            </div>
          </div>

          {/* Signal Category & Target Ribbon */}
          <div className="p-4 roomee-glass-card rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getRiskBadge(signal.riskLevel)}`}>
                  {signal.riskLevel} RISK
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">
                  Status: <strong className="text-slate-900 dark:text-white">{signal.status.replace(/_/g, ' ')}</strong>
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">
                {signal.categoryLabel}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Target: <strong className="text-slate-800 dark:text-slate-200">{signal.targetName}</strong> ({signal.targetType})
              </p>
              {signal.secondaryTarget && (
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{signal.secondaryTarget}</p>
              )}
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">Investigator</span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {signal.assignedAdmin || 'Unassigned Queue'}
              </span>
            </div>
          </div>

          {/* EVIDENCE DEEP DIVE */}
          <div className="p-4 roomee-glass-card rounded-2xl space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 block">
              Heuristic Telemetry & Evidence Dossier
            </span>

            <div className="p-3 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              <strong className="text-slate-900 dark:text-white block mb-0.5">Automated Summary:</strong>
              {signal.evidence.summary}
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {signal.evidence.details}
            </p>

            {/* Metrics Breakdown */}
            {signal.evidence.metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {Object.entries(signal.evidence.metrics).map(([key, val], idx) => (
                  <div key={idx} className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">{key}</span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">{val}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Photo thumbnails if Duplicate Property Photos */}
            {signal.evidence.photoThumbnails && (
              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Matching Photo Media:</span>
                <div className="flex flex-wrap gap-2">
                  {signal.evidence.photoThumbnails.map((url, idx) => (
                    <div key={idx} className="w-28 h-20 rounded-xl border border-slate-200/80 dark:border-white/12 overflow-hidden bg-slate-100 dark:bg-white/5">
                      <img src={url} alt={`Evidence ${idx}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Chat or log snippets */}
            {signal.evidence.logSnippets && (
              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Flagged Transcript Excerpt:</span>
                {signal.evidence.logSnippets.map((snip, idx) => (
                  <div key={idx} className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-900 dark:text-rose-200">
                    {snip}
                  </div>
                ))}
              </div>
            )}

            {/* Linked Accounts Cluster */}
            {signal.evidence.clusterAccounts && (
              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Linked Hardware Cluster Accounts:</span>
                <div className="flex flex-wrap gap-1.5">
                  {signal.evidence.clusterAccounts.map((acc, idx) => (
                    <span key={idx} className="px-2.5 py-1 bg-slate-100/90 dark:bg-white/10 text-slate-800 dark:text-slate-200 rounded-lg text-[11px] border border-slate-200/70 dark:border-white/10 tabular-nums">
                      {acc}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* THE 6 MANDATORY ACTIONS TOOLBAR */}
          <div className="p-4 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl border border-white/12 space-y-3 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] uppercase font-bold text-teal-300 tracking-wider">
                Authorized Administrative Intervention Actions
              </span>
              <span className="text-[10px] text-slate-300">
                Audit Trail Required
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-0.5">
              <button
                onClick={() => {
                  setActionReason('Operator initiated formal forensic inquiry.');
                  setActiveActionModal('OPEN_INVESTIGATION');
                }}
                className="px-3 py-2 bg-white/10 hover:bg-white/18 text-white border border-white/12 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5 text-sky-300" />
                <span>Open Investigation</span>
              </button>

              <button
                onClick={() => {
                  setActionReason('Please provide utility bill or title deed scan to verify listing authenticity.');
                  setActiveActionModal('REQUEST_VERIFICATION');
                }}
                className="px-3 py-2 bg-white/10 hover:bg-white/18 text-white border border-white/12 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>Request Verification</span>
              </button>

              <button
                onClick={() => {
                  setActionReason('Temporarily restricted pending review of customer reports.');
                  setActiveActionModal('TEMPORARILY_RESTRICT');
                }}
                className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Temporarily Restrict</span>
              </button>

              <button
                onClick={() => {
                  setActionReason('Duplicate media and unverified ownership confirmed.');
                  setActiveActionModal('SUSPEND_LISTING');
                }}
                className="px-3 py-2 bg-[#DC2626] hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Building className="w-3.5 h-3.5" />
                <span>Suspend Listing</span>
              </button>

              <button
                onClick={() => {
                  setActionReason('Fraudulent off-platform payment demands confirmed.');
                  setActiveActionModal('SUSPEND_ACCOUNT');
                }}
                className="px-3 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Suspend Account</span>
              </button>

              <button
                onClick={() => {
                  setActionReason('Investigation verified legitimate authorized co-brokerage with valid documentation.');
                  setActiveActionModal('CLEAR_SIGNAL');
                }}
                className="px-3 py-2 bg-[#16A34A] hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Clear Signal</span>
              </button>
            </div>
          </div>

          {/* IMMUTABLE AUDIT TRAIL LOG */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Immutable Investigation Audit Trail ({signal.auditTrail.length})
                </h4>
              </div>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-bold">
                Required Audit Log Active
              </span>
            </div>

            <div className="space-y-2">
              {signal.auditTrail.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 roomee-glass-card rounded-xl text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{log.actionLabel}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">{log.timestamp}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Operator: <strong className="text-slate-900 dark:text-white">{log.adminName}</strong> · Target: <span className="text-slate-700 dark:text-slate-200 tabular-nums">{log.targetEntity}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-[#0B1220]/50 p-2.5 rounded-lg border border-slate-200/70 dark:border-white/10 mt-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block text-[10px] uppercase">Reason / Justification:</span>
                    {log.reason}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50/80 dark:bg-[#0B1220]/70 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between shrink-0 gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Audit Trail Active · Operator: {CURRENT_ADMIN.name}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
          >
            Close Inspector
          </button>
        </div>
      </div>

      {/* ACTION EXECUTION SUB-MODALS */}
      {activeActionModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/85 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={(e) => {
              if (activeActionModal === 'OPEN_INVESTIGATION') handleConfirmOpenInvestigation(e);
              else if (activeActionModal === 'REQUEST_VERIFICATION') handleConfirmRequestVerification(e);
              else if (activeActionModal === 'TEMPORARILY_RESTRICT') handleConfirmRestrict(e);
              else if (activeActionModal === 'SUSPEND_LISTING') handleConfirmSuspendListing(e);
              else if (activeActionModal === 'SUSPEND_ACCOUNT') handleConfirmSuspendAccount(e);
              else if (activeActionModal === 'CLEAR_SIGNAL') handleConfirmClearSignal(e);
            }}
            className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                <AlertOctagon className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>
                  Confirm Action: {activeActionModal.replace(/_/g, ' ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveActionModal(null);
                  setValidationError('');
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600 dark:text-slate-300">
              Target: <strong className="text-slate-900 dark:text-white">{signal.targetName}</strong> ({signal.id})
            </p>

            {activeActionModal === 'TEMPORARILY_RESTRICT' && (
              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                  Restriction Duration
                </label>
                <select
                  value={restrictionHours}
                  onChange={(e) => setRestrictionHours(Number(e.target.value))}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-semibold"
                >
                  <option value={12}>12 Hours</option>
                  <option value={24}>24 Hours</option>
                  <option value={48}>48 Hours</option>
                  <option value={72}>72 Hours</option>
                  <option value={168}>7 Days</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                Investigation Findings / Audit Rationale <span className="text-rose-600 dark:text-rose-400">* (Mandatory)</span>
              </label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => {
                  setActionReason(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Log rationale for audit trail (e.g. Verified evidence of duplicate listings)..."
                className={`roomee-glass-input w-full p-2.5 text-xs rounded-xl ${
                  validationError ? 'border-rose-500 ring-2 ring-rose-500/25' : ''
                }`}
                required
              />
              {validationError && (
                <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold block mt-1">
                  {validationError}
                </span>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveActionModal(null);
                  setValidationError('');
                }}
                className="px-3.5 py-2 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                Commit Action to Audit Trail
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

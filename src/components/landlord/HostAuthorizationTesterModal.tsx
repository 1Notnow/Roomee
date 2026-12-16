import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  Building2, 
  User, 
  KeyRound, 
  Sparkles,
  ArrowRight,
  Info
} from 'lucide-react';
import { 
  PropertyHostAssignment, 
  LandlordPropertyUnit 
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';

interface HostAuthorizationTesterModalProps {
  isOpen: boolean;
  onClose: () => void;
  hosts: PropertyHostAssignment[];
  properties: LandlordPropertyUnit[];
  initialHostId?: string;
}

export const HostAuthorizationTesterModal: React.FC<HostAuthorizationTesterModalProps> = ({
  isOpen,
  onClose,
  hosts,
  properties,
  initialHostId,
}) => {
  const [selectedHostId, setSelectedHostId] = useState<string>(
    initialHostId || (hosts[0]?.host_id || 'host_james')
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    properties[0]?.id || 'prop_01'
  );
  const [viewingType, setViewingType] = useState<'instant' | 'scheduled'>('instant');
  const [auditResult, setAuditResult] = useState<{
    tested: boolean;
    authorized: boolean;
    reason?: string;
    assignment?: PropertyHostAssignment;
  } | null>(null);

  if (!isOpen) return null;

  const handleRunAudit = () => {
    const res = LandlordDb.canHostConductViewing(selectedPropertyId, selectedHostId, viewingType);
    setAuditResult({
      tested: true,
      authorized: res.authorized,
      reason: res.reason,
      assignment: res.assignment,
    });
  };

  const selectedHost = hosts.find((h) => h.host_id === selectedHostId);
  const selectedProperty = properties.find((p) => p.id === selectedPropertyId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg roomee-glass-modal rounded-3xl shadow-2xl overflow-hidden my-6 text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-400/20 border border-teal-400/30 text-teal-300 flex items-center justify-center font-bold shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">
                Viewing Authorization Gate
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Rule: A host cannot conduct a viewing without valid authorization
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-slate-900/50 border border-slate-200/70 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">
              Strict Gate Policy Verification
            </span>
            Before any instant or scheduled viewing is matched, dispatched, or checked in, the platform validates <code className="bg-slate-200/70 dark:bg-white/10 px-1 py-0.5 rounded-sm font-bold text-slate-900 dark:text-teal-300">property_host_assignments</code> for valid status, verified identity, and granular capability.
          </div>

          {/* Test Controls */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Select Host to Test
              </label>
              <select
                value={selectedHostId}
                onChange={(e) => {
                  setSelectedHostId(e.target.value);
                  setAuditResult(null);
                }}
                className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {hosts.map((h) => (
                  <option key={h.id} value={h.host_id}>
                    {h.host_name} ({h.role}) — {h.is_verified ? '✓ Verified' : 'Unverified'} · {h.status.toUpperCase()}
                  </option>
                ))}
                <option value="host_unauthorized_stranger">
                  ⚠️ Unauthorized External Person (No Assignment)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Target Property
              </label>
              <select
                value={selectedPropertyId}
                onChange={(e) => {
                  setSelectedPropertyId(e.target.value);
                  setAuditResult(null);
                }}
                className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} — {p.unitNumber} ({p.estateName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Viewing Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewingType('instant');
                    setAuditResult(null);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    viewingType === 'instant'
                      ? 'bg-teal-500/15 border-teal-500 text-teal-800 dark:text-teal-300 shadow-2xs'
                      : 'bg-white/55 dark:bg-slate-900/45 border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-teal-400/50'
                  }`}
                >
                  ⚡ Instant Viewing
                  <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                    Requires: can_accept_instant_viewings
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewingType('scheduled');
                    setAuditResult(null);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    viewingType === 'scheduled'
                      ? 'bg-teal-500/15 border-teal-500 text-teal-800 dark:text-teal-300 shadow-2xs'
                      : 'bg-white/55 dark:bg-slate-900/45 border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-teal-400/50'
                  }`}
                >
                  📅 Scheduled Tour
                  <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                    Requires: can_manage_viewings
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Test Button */}
          <button
            type="button"
            onClick={handleRunAudit}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-teal-200" />
            <span>RUN STRICT AUTHORIZATION CHECK</span>
          </button>

          {/* Audit Result Display */}
          {auditResult && (
            <div className={`p-4 rounded-2xl border transition-colors ${
              auditResult.authorized
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-950 dark:text-emerald-100'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-950 dark:text-rose-100'
            }`}>
              <div className="flex items-start gap-3">
                {auditResult.authorized ? (
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <XCircle className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-bold uppercase">
                    {auditResult.authorized ? '✓ AUTHORIZATION GRANTED' : '🚫 AUTHORIZATION DENIED'}
                  </h4>
                  <p className="text-xs font-semibold mt-1">
                    {auditResult.authorized
                      ? `Host is fully verified, active, and holds valid granular authorization to conduct ${viewingType} viewings for ${selectedProperty?.title || 'this property'}.`
                      : auditResult.reason || 'Host cannot conduct a viewing for this property without valid authorization.'}
                  </p>
                </div>
              </div>

              {auditResult.assignment && (
                <div className="mt-3 pt-3 border-t border-slate-200/50 dark:border-white/10 text-[11px] grid grid-cols-2 gap-2 font-mono">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Status:</span>
                    <span className="font-bold">{auditResult.assignment.status}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Verification:</span>
                    <span className="font-bold">{auditResult.assignment.is_verified ? '✓ Verified' : 'Unverified'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">can_accept_instant_viewings:</span>
                    <span className="font-bold">{String(auditResult.assignment.can_accept_instant_viewings)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">can_manage_viewings:</span>
                    <span className="font-bold">{String(auditResult.assignment.can_manage_viewings)}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

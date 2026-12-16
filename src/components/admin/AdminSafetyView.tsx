import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  EyeOff,
  AlertTriangle,
  BadgeAlert,
  CheckCircle2,
  Lock,
  Unlock,
  Radio,
  UserX,
  Send,
  Check
} from 'lucide-react';
import {
  SafetyIncidentsDb,
  SafetyIncidentRecord
} from '../../data/safetyIncidentsDb.ts';
import {
  RiskSignalsEngine,
  RiskSignalRecord
} from '../../data/riskSignalsDb.ts';
import { SafetySubcategory } from '../../data/adminControlCenterDb.ts';

import { AdminFraudRiskCenterView } from './AdminFraudRiskCenterView.tsx';
import { FraudRiskStore, FraudRiskSignal } from '../../data/fraudRiskCenterDb.ts';
import { AdminSafetyCaseManagementView } from './AdminSafetyCaseManagementView.tsx';
import { SafetyCaseStore } from '../../data/safetyCaseManagementDb.ts';

interface AdminSafetyViewProps {
  currentSubcat: SafetySubcategory;
  onSelectSubcat: (subcat: SafetySubcategory) => void;
  onToast: (msg: string) => void;
}

export const AdminSafetyView: React.FC<AdminSafetyViewProps> = ({
  currentSubcat,
  onSelectSubcat,
  onToast,
}) => {
  const [incidents, setIncidents] = useState<SafetyIncidentRecord[]>(() =>
    SafetyIncidentsDb.getHighRiskIncidents()
  );
  const [riskSignals, setRiskSignals] = useState<RiskSignalRecord[]>(() =>
    RiskSignalsEngine.getAllSignals()
  );
  const [fraudRiskCount, setFraudRiskCount] = useState<number>(() =>
    FraudRiskStore.getAllSignals().filter((s: FraudRiskSignal) => s.status !== 'CLEARED').length
  );
  const [safetyCaseCount, setSafetyCaseCount] = useState<number>(() =>
    SafetyCaseStore.getAllCases().filter((c) => c.status !== 'RESOLVED').length
  );

  useEffect(() => {
    const unsubSafety = SafetyIncidentsDb.subscribe(() => {
      setIncidents(SafetyIncidentsDb.getHighRiskIncidents());
    });
    const unsubRisk = RiskSignalsEngine.subscribe(() => {
      setRiskSignals(RiskSignalsEngine.getAllSignals());
    });
    const unsubFraudStore = FraudRiskStore.subscribe(() => {
      setFraudRiskCount(
        FraudRiskStore.getAllSignals().filter((s: FraudRiskSignal) => s.status !== 'CLEARED').length
      );
    });
    const unsubCases = SafetyCaseStore.subscribe(() => {
      setSafetyCaseCount(
        SafetyCaseStore.getAllCases().filter((c) => c.status !== 'RESOLVED').length
      );
    });
    return () => {
      unsubSafety();
      unsubRisk();
      unsubFraudStore();
      unsubCases();
    };
  }, []);

  const handleUpdateIncidentStatus = (id: string, status: any, note: string) => {
    SafetyIncidentsDb.updateIncidentStatus(id, status, note);
    setIncidents(SafetyIncidentsDb.getHighRiskIncidents());
    onToast(`Incident ${id} updated to ${status}`);
  };

  const handleUpdateSignalStatus = (id: string, status: any, note: string) => {
    RiskSignalsEngine.updateSignalStatus(id, status, note);
    setRiskSignals(RiskSignalsEngine.getAllSignals());
    onToast(`Signal ${id} updated to ${status}`);
  };

  return (
    <div className="space-y-4">
      {/* Subcategory Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 roomee-glass-panel p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => onSelectSubcat('user_reports')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'user_reports'
                ? 'bg-[#DC2626] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <ShieldAlert className={`w-3.5 h-3.5 ${currentSubcat === 'user_reports' ? 'text-white' : 'text-[#DC2626] dark:text-rose-400'}`} />
            <span className="tabular-nums">Safety Case Management ({safetyCaseCount})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('risk_signals')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'risk_signals'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${currentSubcat === 'risk_signals' ? 'text-white' : 'text-[#DC2626] dark:text-rose-400'}`} />
            <span className="tabular-nums">Fraud &amp; Risk Center ({fraudRiskCount})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('fraud_reports')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'fraud_reports'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <BadgeAlert className={`w-3.5 h-3.5 ${currentSubcat === 'fraud_reports' ? 'text-white' : 'text-[#F59E0B] dark:text-amber-400'}`} />
            <span>Fraud Reports</span>
          </button>
        </div>

        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] items-center gap-1.5 hidden sm:flex">
          <EyeOff className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <span>Reporter Identity Protected by Default</span>
        </div>
      </div>

      {/* 1. FRAUD REPORTS */}
      {currentSubcat === 'fraud_reports' && (
        <div className="space-y-3">
          <div className="bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-rose-950/90 text-white rounded-2xl p-4 sm:p-5 border border-rose-500/30 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DC2626]/20 border border-rose-500/40 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                  Anti-Fraud &amp; Impersonation Watch
                </h4>
                <p className="text-[11px] text-rose-200/90 mt-0.5">
                  Monitors unverified keys, unauthorized agent listings, and outside payment attempts.
                </p>
              </div>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-200 bg-rose-500/20 px-2.5 py-1 rounded-lg border border-rose-500/30 self-start sm:self-center shrink-0">
              Active Heuristics
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'FRD-109',
                target: 'Unverified Listing: 2 Bed Kilimani (Highlands)',
                suspicion: 'Listing photos match an existing registered property under different ownership.',
                severity: 'HIGH',
                status: 'QUARANTINED',
                reportedAt: 'Today, 10:40 AM',
              },
              {
                id: 'FRD-107',
                target: 'Phone Contact: +254 799 ••• 112',
                suspicion: 'Solicited KSh 5,000 "Gate Reservation Pass" via direct WhatsApp prior to physical viewing.',
                severity: 'CRITICAL',
                status: 'PHONE_BLACKLISTED',
                reportedAt: 'Yesterday, 6:00 PM',
              },
            ].map((fraud) => (
              <div
                key={fraud.id}
                className="roomee-glass-card roomee-glass-card-hover p-4 sm:p-5 rounded-2xl border-rose-300/70 dark:border-rose-500/30 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">{fraud.id}</span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-rose-500/15 text-[#DC2626] dark:text-rose-300 border border-rose-500/25 font-bold uppercase tracking-wider">
                      {fraud.severity} SEVERITY
                    </span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8] font-semibold">
                      {fraud.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">{fraud.reportedAt}</span>
                </div>

                <div className="font-bold text-sm text-[#0F172A] dark:text-[#F8FAFC]">{fraud.target}</div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] bg-slate-900/5 dark:bg-white/5 p-3 rounded-xl border border-slate-200/70 dark:border-white/10 leading-relaxed">
                  {fraud.suspicion}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={() => onToast(`Enforced permanent blacklisting for ${fraud.id}`)}
                    className="px-3.5 py-2 bg-[#DC2626] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    Confirm Blacklist
                  </button>
                  <button
                    onClick={() => onToast(`Sent inquiry notice to listing author`)}
                    className="px-3.5 py-2 roomee-glass-card hover:bg-white/95 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Contact Author
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. SAFETY CASE MANAGEMENT (CASE #SAFE2041, TIMELINE, ALL 5 ACTIONS, IMMUTABLE HISTORY) */}
      {currentSubcat === 'user_reports' && (
        <AdminSafetyCaseManagementView onToast={onToast} />
      )}

      {/* 3. FRAUD & RISK CENTER (ALL 9 SIGNALS, 4 RISK LEVELS, 6 AUDITED ACTIONS) */}
      {currentSubcat === 'risk_signals' && (
        <AdminFraudRiskCenterView onToast={onToast} defaultCategoryFilter="ALL" />
      )}
    </div>
  );
};

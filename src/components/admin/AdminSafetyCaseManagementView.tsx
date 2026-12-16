import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  EyeOff,
  Search,
  Filter,
  Clock,
  Building,
  User,
  MessageSquare,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  BadgeAlert,
  FileText,
  Scale
} from 'lucide-react';
import {
  SafetyCase,
  SafetyCaseStore,
  SafetyCasePriority,
  SafetyCaseStatus
} from '../../data/safetyCaseManagementDb.ts';
import { AdminSafetyCaseModal } from './AdminSafetyCaseModal.tsx';

interface AdminSafetyCaseManagementViewProps {
  onToast: (msg: string) => void;
}

export const AdminSafetyCaseManagementView: React.FC<AdminSafetyCaseManagementViewProps> = ({
  onToast,
}) => {
  const [cases, setCases] = useState<SafetyCase[]>(() => SafetyCaseStore.getAllCases());
  const [selectedCase, setSelectedCase] = useState<SafetyCase | null>(null);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | SafetyCasePriority>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ALL' | SafetyCaseStatus>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');

  const officer = SafetyCaseStore.getActiveOfficer();

  // Reactive subscription
  useEffect(() => {
    const unsub = SafetyCaseStore.subscribe(() => {
      setCases(SafetyCaseStore.getAllCases());
      if (selectedCase) {
        const fresh = SafetyCaseStore.getCaseById(selectedCase.id);
        if (fresh) setSelectedCase(fresh);
      }
    });
    return () => unsub();
  }, [selectedCase]);

  const counts = SafetyCaseStore.getCounts();

  const getPriorityBadge = (pri: SafetyCasePriority) => {
    switch (pri) {
      case 'CRITICAL':
        return 'bg-rose-500/15 text-[#DC2626] dark:text-rose-300 border-rose-500/30 font-bold';
      case 'HIGH':
        return 'bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 border-amber-500/30 font-bold';
      case 'MEDIUM':
        return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 font-semibold';
      case 'LOW':
        return 'bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8] border-slate-200/70 dark:border-white/15 font-medium';
    }
  };

  const getStatusBadge = (st: SafetyCaseStatus) => {
    switch (st) {
      case 'OPEN':
        return 'bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 border-amber-500/30 font-bold';
      case 'INVESTIGATING':
        return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 font-bold';
      case 'ACTION_TAKEN':
        return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30 font-bold';
      case 'ESCALATED':
        return 'bg-rose-500/15 text-[#DC2626] dark:text-rose-300 border-rose-500/30 font-bold';
      case 'RESOLVED':
        return 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border-emerald-500/30 font-bold';
    }
  };

  const filteredCases = cases.filter((c) => {
    if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
    if (statusFilter === 'ACTIVE' && c.status === 'RESOLVED') return false;
    if (statusFilter !== 'ACTIVE' && statusFilter !== 'ALL' && c.status !== statusFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        c.id.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        c.viewingId.toLowerCase().includes(q) ||
        c.propertyTitle.toLowerCase().includes(q) ||
        c.targetAccount.name.toLowerCase().includes(q) ||
        c.reporter.referenceCode.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* 1. RESTRICTED CLEARANCE & POLICY BANNER */}
      <div className="bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-rose-950/90 border border-rose-500/35 rounded-2xl p-4 sm:p-5 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/35 text-[11px] font-bold tracking-wider uppercase">
              <Lock className="w-3.5 h-3.5" />
              <span>Restricted Access: Authorized Safety Personnel Only</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Admin Safety Case Management
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Investigate viewing incidents, enforce authorized safety interventions, add internal notes, and maintain immutable case history pursuant to marketplace guest &amp; host protection standards.
            </p>
          </div>

          <div className="flex flex-col md:items-end gap-1.5 shrink-0">
            <div className="flex items-center gap-2 text-xs bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-emerald-300 font-bold">{officer.badge}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-100">{officer.name}</span>
            </div>
            <span className="text-[10px] text-slate-300">
              Immutable append-only history enforced
            </span>
          </div>
        </div>
      </div>

      {/* 2. STATS CHIPS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
          <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block tracking-wider">
            Open Safety Cases
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
              {counts.open}
            </span>
            <span className="text-[10px] text-[#F59E0B] dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-lg font-bold">
              Unassigned
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-rose-300/70 dark:border-rose-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-[#DC2626] dark:text-rose-400 block tracking-wider">
            Critical / High Priority
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#DC2626] dark:text-rose-300 tabular-nums">
              {counts.highAndCritical}
            </span>
            <span className="text-[10px] text-[#DC2626] dark:text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded-lg font-bold">
              Immediate SLA
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-sky-300/70 dark:border-sky-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-sky-600 dark:text-sky-400 block tracking-wider">
            Active Investigations
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-sky-700 dark:text-sky-300 tabular-nums">
              {counts.investigating}
            </span>
            <span className="text-[10px] text-sky-700 dark:text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded-lg font-semibold">
              In Triage
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-emerald-300/70 dark:border-emerald-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-[#16A34A] dark:text-emerald-400 block tracking-wider">
            Resolved Cases
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#16A34A] dark:text-emerald-300 tabular-nums">
              {counts.resolved}
            </span>
            <span className="text-[10px] text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/15 px-2 py-0.5 rounded-lg font-semibold">
              Concluded
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-teal-300/70 dark:border-teal-500/30 space-y-1 col-span-2 sm:col-span-4 lg:col-span-1">
          <span className="text-[10px] uppercase font-bold text-[#0F766E] dark:text-[#14B8A6] block tracking-wider">
            Total Case File
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
              {counts.total}
            </span>
            <span className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] bg-teal-500/15 px-2 py-0.5 rounded-lg font-semibold">
              Audited
            </span>
          </div>
        </div>
      </div>

      {/* 3. SEARCH & FILTERS BAR */}
      <div className="roomee-glass-panel p-3 sm:p-4 rounded-2xl space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search safety cases by case #, viewing #, property, host, or keyword..."
              className="roomee-glass-input w-full pl-9 pr-4 py-2 rounded-xl text-xs"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Priority Segments */}
            <div className="flex items-center gap-1 bg-slate-900/5 dark:bg-white/5 p-1 rounded-xl shrink-0 overflow-x-auto no-scrollbar">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((pri) => (
                <button
                  key={pri}
                  onClick={() => setPriorityFilter(pri)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    priorityFilter === pri
                      ? pri === 'CRITICAL'
                        ? 'bg-[#DC2626] text-white shadow-sm'
                        : pri === 'HIGH'
                        ? 'bg-[#F59E0B] text-white shadow-sm'
                        : 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {pri === 'ALL' ? 'All Priorities' : pri}
                </button>
              ))}
            </div>

            {/* Status Segments */}
            <div className="flex items-center gap-1 bg-slate-900/5 dark:bg-white/5 p-1 rounded-xl shrink-0 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setStatusFilter('ACTIVE')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'ACTIVE'
                    ? 'bg-white dark:bg-[#14233A] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                Active Queue
              </button>
              <button
                onClick={() => setStatusFilter('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'ALL'
                    ? 'bg-white dark:bg-[#14233A] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                All Cases
              </button>
              <button
                onClick={() => setStatusFilter('RESOLVED')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'RESOLVED'
                    ? 'bg-white dark:bg-[#14233A] text-[#0F172A] dark:text-[#F8FAFC] shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                Resolved
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. SAFETY CASES LIST */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] px-1">
          <span className="font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
            Incident Docket ({filteredCases.length} Cases)
          </span>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Click any case card to open authorized safety actions &amp; chronological timeline
          </span>
        </div>

        {filteredCases.length === 0 ? (
          <div className="roomee-glass-panel p-12 text-center rounded-2xl space-y-2">
            <CheckCircle2 className="w-10 h-10 text-[#16A34A] dark:text-emerald-400 mx-auto" />
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">No Safety Cases Matching Criteria</h4>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
              All active safety cases have been addressed or no incidents match the selected priority filter.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCases.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedCase(item)}
                className={`roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 sm:p-5 cursor-pointer group space-y-3 relative overflow-hidden ${
                  item.priority === 'CRITICAL'
                    ? 'border-rose-400/70 dark:border-rose-500/40'
                    : item.priority === 'HIGH'
                    ? 'border-amber-400/70 dark:border-amber-500/40'
                    : ''
                }`}
              >
                {/* Accent ribbon */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1 ${
                    item.priority === 'CRITICAL'
                      ? 'bg-[#DC2626]'
                      : item.priority === 'HIGH'
                      ? 'bg-[#F59E0B]'
                      : item.priority === 'MEDIUM'
                      ? 'bg-sky-500'
                      : 'bg-slate-400'
                  }`}
                />

                {/* Top Row: Case ID, Priority, Status, Reported Timestamp */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 rounded-lg border border-slate-200/70 dark:border-white/15 tabular-nums">
                      {item.id}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] tracking-wider border ${getPriorityBadge(item.priority)}`}>
                      {item.priority} PRIORITY
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] tracking-wider border ${getStatusBadge(item.status)}`}>
                      {item.status}
                    </span>
                  </div>

                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    Reported: {item.reportedAt}
                  </span>
                </div>

                {/* Case Type & Property Header */}
                <div>
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#0F766E] dark:group-hover:text-[#14B8A6] transition-colors">
                    {item.type}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 flex-wrap">
                    <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">Viewing: {item.viewingId}</span>
                    <span>·</span>
                    <span className="flex items-center gap-1 text-[#0F172A] dark:text-slate-200">
                      <Building className="w-3.5 h-3.5 text-[#14B8A6]" />
                      <strong>{item.propertyTitle}</strong>
                    </span>
                    <span>·</span>
                    <span className="flex items-center gap-1 text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/10 px-2 py-0.5 rounded-lg font-semibold">
                      <EyeOff className="w-3 h-3" />
                      {item.reporter.referenceCode}
                    </span>
                  </div>
                </div>

                {/* Target Account & Evidence Bar */}
                <div className="p-3 bg-slate-900/5 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase font-bold">Target Account:</span>
                    <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{item.targetAccount.name}</strong>
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">({item.targetAccount.role})</span>
                    {item.targetAccount.status === 'TEMPORARILY_RESTRICTED' && (
                      <span className="text-[10px] font-bold text-[#DC2626] dark:text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded-lg border border-rose-500/25 tabular-nums">
                        RESTRICTED ({item.targetAccount.restrictionExpiresAt})
                      </span>
                    )}
                  </div>

                  {item.isPropertyPaused && (
                    <span className="text-[10px] font-bold text-[#F59E0B] dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-lg border border-amber-500/25 self-start md:self-center">
                      Property Instant Tours Paused
                    </span>
                  )}
                </div>

                {/* Timeline Progress Pills */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#64748B] dark:text-[#94A3B8] block tracking-wider">
                    Incident Timeline Milestones:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.timeline.slice(0, 4).map((stage, idx) => (
                      <div
                        key={stage.id}
                        className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-xl bg-slate-900/5 dark:bg-white/5 text-[#0F172A] dark:text-slate-200 border border-slate-200/70 dark:border-white/10"
                      >
                        <span className="w-4 h-4 rounded-full bg-[#0F766E] text-white text-[9px] flex items-center justify-center font-bold tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="font-semibold">{stage.stageName}</span>
                      </div>
                    ))}
                    {item.timeline.length > 4 && (
                      <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        +{item.timeline.length - 4} officer updates
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="pt-2.5 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-[#64748B] dark:text-[#94A3B8] text-[11px] tabular-nums">
                    <span>{item.internalNotes.length} internal notes</span>
                    <span>·</span>
                    <span>{item.caseHistory.length} audit records</span>
                  </div>

                  <span className="font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-1 transition-colors">
                    <span>Inspect Case &amp; Authorized Actions</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. CASE INVESTIGATION MODAL */}
      {selectedCase && (
        <AdminSafetyCaseModal
          safetyCase={selectedCase}
          onClose={() => setSelectedCase(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

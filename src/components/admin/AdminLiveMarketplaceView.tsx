import React, { useState, useEffect } from 'react';
import {
  LiveMarketplaceCase,
  LiveOnlineHost,
  LiveMarketplaceStatus,
  LiveMarketplaceDb
} from '../../data/liveMarketplaceDb.ts';
import { LiveOperationalMap } from './LiveOperationalMap.tsx';
import { LiveCaseInspectorModal } from './LiveCaseInspectorModal.tsx';
import {
  Clock,
  CheckCircle2,
  Navigation,
  KeyRound,
  AlertTriangle,
  Search,
  Filter,
  ShieldCheck,
  Radio,
  Eye,
  RefreshCw,
  AlertOctagon,
  ChevronRight,
  Zap,
  Building,
  User,
  ExternalLink
} from 'lucide-react';

interface AdminLiveMarketplaceViewProps {
  onToast: (msg: string) => void;
}

export const AdminLiveMarketplaceView: React.FC<AdminLiveMarketplaceViewProps> = ({ onToast }) => {
  // Operational state
  const [statusFilter, setStatusFilter] = useState<LiveMarketplaceStatus | 'ALL'>('SEARCHING');
  const [counts, setCounts] = useState(() => LiveMarketplaceDb.getCounts());
  const [cases, setCases] = useState(() => LiveMarketplaceDb.getCases('ALL'));
  const [onlineHosts, setOnlineHosts] = useState(() => LiveMarketplaceDb.getOnlineHosts());
  const [searchQuery, setSearchQuery] = useState('');

  // Selected case for detailed inspection
  const [selectedCase, setSelectedCase] = useState<LiveMarketplaceCase | null>(null);

  useEffect(() => {
    const unsub = LiveMarketplaceDb.subscribe(() => {
      setCounts(LiveMarketplaceDb.getCounts());
      setCases(LiveMarketplaceDb.getCases('ALL'));
      setOnlineHosts(LiveMarketplaceDb.getOnlineHosts());
    });
    return () => unsub();
  }, []);

  // Filtered cases for list
  const filteredCases = cases.filter((c) => {
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const matchesSearch =
      c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.property.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.property.neighborhood.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.customer.accountRef.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.host && c.host.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      {/* Top Operations Header Ribbon */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-4 sm:p-5 rounded-2xl border border-white/15 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#0F766E] text-white flex items-center justify-center font-bold shadow-md shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                Live Marketplace Operations Theatre
              </h2>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-lg border border-emerald-400/30">
                Live Dispatch
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Real-time spatial telemetry of active viewings, online hosts, and matching health across Nairobi Metro.
            </p>
          </div>
        </div>

        {/* Privacy Shield Status */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 text-slate-100 text-xs">
            <ShieldCheck className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <div className="text-[11px]">
              <span className="font-bold block">Zero-Leakage Privacy Active</span>
              <span className="text-slate-300 text-[10px]">Customer locations fuzzed ~800m</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToast('Pinging all GPS nodes across Nairobi Metro...')}
            className="p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/15 transition-colors cursor-pointer"
            title="Refresh GPS Coordinates"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main 2-Column Desktop Grid: Left Operational Sidebar + Right Real-time Map Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 roomee-glass-panel rounded-2xl p-4 flex flex-col space-y-3.5">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                Dispatch Status Queue
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {cases.length} Live Transactions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-xl transition-colors cursor-pointer tabular-nums ${
                statusFilter === 'ALL'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/10'
              }`}
            >
              All ({cases.length})
            </button>
          </div>

          {/* 5 Status Sidebar Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {/* 1. SEARCHING */}
            <button
              type="button"
              onClick={() => setStatusFilter('SEARCHING')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                statusFilter === 'SEARCHING'
                  ? 'bg-amber-600 text-white border-amber-500 shadow-sm'
                  : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-amber-400/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className={`w-4 h-4 ${statusFilter === 'SEARCHING' ? 'text-white' : 'text-amber-500'}`} />
                <span className="font-bold text-xs uppercase tracking-wider">
                  Searching
                </span>
              </div>
              <span className={`font-bold text-xs tabular-nums px-2.5 py-0.5 rounded-lg ${
                statusFilter === 'SEARCHING' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}>
                {counts.SEARCHING}
              </span>
            </button>

            {/* 2. MATCHED */}
            <button
              type="button"
              onClick={() => setStatusFilter('MATCHED')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                statusFilter === 'MATCHED'
                  ? 'bg-[#0F766E] text-white border-[#14B8A6]/60 shadow-sm'
                  : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-[#14B8A6]/40'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className={`w-4 h-4 ${statusFilter === 'MATCHED' ? 'text-white' : 'text-[#0F766E] dark:text-[#14B8A6]'}`} />
                <span className="font-bold text-xs uppercase tracking-wider">
                  Matched
                </span>
              </div>
              <span className={`font-bold text-xs tabular-nums px-2.5 py-0.5 rounded-lg ${
                statusFilter === 'MATCHED' ? 'bg-white/20 text-white' : 'bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6]'
              }`}>
                {counts.MATCHED}
              </span>
            </button>

            {/* 3. EN ROUTE */}
            <button
              type="button"
              onClick={() => setStatusFilter('EN_ROUTE')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                statusFilter === 'EN_ROUTE'
                  ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                  : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-sky-400/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Navigation className={`w-4 h-4 ${statusFilter === 'EN_ROUTE' ? 'text-white' : 'text-sky-500'}`} />
                <span className="font-bold text-xs uppercase tracking-wider">
                  En Route
                </span>
              </div>
              <span className={`font-bold text-xs tabular-nums px-2.5 py-0.5 rounded-lg ${
                statusFilter === 'EN_ROUTE' ? 'bg-white/20 text-white' : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
              }`}>
                {counts.EN_ROUTE}
              </span>
            </button>

            {/* 4. IN VIEWING */}
            <button
              type="button"
              onClick={() => setStatusFilter('IN_VIEWING')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                statusFilter === 'IN_VIEWING'
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                  : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-emerald-400/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className={`w-4 h-4 ${statusFilter === 'IN_VIEWING' ? 'text-white' : 'text-emerald-500'}`} />
                <span className="font-bold text-xs uppercase tracking-wider">
                  In Viewing
                </span>
              </div>
              <span className={`font-bold text-xs tabular-nums px-2.5 py-0.5 rounded-lg ${
                statusFilter === 'IN_VIEWING' ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              }`}>
                {counts.IN_VIEWING}
              </span>
            </button>

            {/* 5. ISSUES */}
            <button
              type="button"
              onClick={() => setStatusFilter('ISSUES')}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between sm:col-span-2 lg:col-span-1 ${
                statusFilter === 'ISSUES'
                  ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                  : 'bg-rose-500/10 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30 hover:border-rose-500/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className={`w-4 h-4 ${statusFilter === 'ISSUES' ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />
                <span className="font-bold text-xs uppercase tracking-wider">
                  Issues
                </span>
              </div>
              <span className={`font-bold text-xs tabular-nums px-2.5 py-0.5 rounded-lg ${
                statusFilter === 'ISSUES' ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-800 dark:text-rose-200'
              }`}>
                {counts.ISSUES}
              </span>
            </button>
          </div>

          {/* Search within filtered list */}
          <div className="relative pt-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, property, customer ref..."
              className="roomee-glass-input w-full pl-8 pr-3 py-2 text-xs rounded-xl"
            />
          </div>

          {/* Cases List */}
          <div className="space-y-2 flex-1 max-h-[340px] overflow-y-auto no-scrollbar pt-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 tabular-nums">
              Active Cases ({filteredCases.length})
            </div>

            {filteredCases.map((c) => {
              const isSelected = selectedCase?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCase(c)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#0F766E] text-white border-[#14B8A6]/60 shadow-sm'
                      : 'roomee-glass-card-hover text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold tabular-nums">{c.id}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}>
                      {c.property.neighborhood}
                    </span>
                  </div>

                  <div className="font-bold truncate mt-1">{c.property.title}</div>

                  <div className={`text-[11px] flex items-center justify-between mt-1 tabular-nums ${
                    isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                  }`}>
                    <span>Ref: {c.customer.accountRef}</span>
                    <span className="font-medium">{c.eta}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* =====================================================================
            RIGHT: REAL-TIME OPERATIONAL MAP CANVAS & ACTION DECK
           ===================================================================== */}
        <div className="lg:col-span-8 space-y-4">
          {/* Operational Map */}
          <LiveOperationalMap
            cases={cases}
            onlineHosts={onlineHosts}
            selectedCaseId={selectedCase?.id || null}
            onSelectCase={(c) => setSelectedCase(c)}
            statusFilter={statusFilter}
          />

          {/* Quick Support Action Deck for Issues & Selected Case */}
          {statusFilter === 'ISSUES' ? (
            <div className="roomee-glass-panel border border-rose-500/35 bg-rose-500/5 dark:bg-rose-500/10 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <h4 className="font-bold text-xs uppercase tracking-wider text-rose-900 dark:text-rose-200">
                    Authorized Operations Incident Investigation Desk ({counts.ISSUES} Issues)
                  </h4>
                </div>
                <span className="text-[10px] text-rose-800 dark:text-rose-200 bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 rounded-lg font-bold">
                  SLA At Risk
                </span>
              </div>

              <p className="text-[11px] text-rose-800 dark:text-rose-200/90">
                Staff are authorized to review matching failure telemetry, smart lock hardware status, and customer communication logs. All sensitive admin access is recorded.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {cases
                  .filter((c) => c.status === 'ISSUES')
                  .map((issue) => (
                    <div
                      key={issue.id}
                      onClick={() => setSelectedCase(issue)}
                      className="roomee-glass-card-hover p-3.5 rounded-xl border border-rose-500/30 cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-rose-700 dark:text-rose-300 tabular-nums">{issue.id}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300">
                          {issue.issueDetails?.type}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900 dark:text-white">{issue.property.title}</div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {issue.issueDetails?.diagnosis}
                      </p>
                      <div className="pt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-white/10">
                        <span>Customer: {issue.customer.accountRef}</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400">Inspect &amp; Resolve →</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div className="roomee-glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900 dark:text-white block">
                  Click any pin on the map or operational case in the queue
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Inspects Viewing ID, Property, Host, Customer account reference, Current state, Timeline, and Support controls.
                </p>
              </div>

              {selectedCase && (
                <button
                  type="button"
                  onClick={() => setSelectedCase(selectedCase)}
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-sm"
                >
                  Open {selectedCase.id} Inspector
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Case Inspector Modal Drawer when a case is selected */}
      {selectedCase && (
        <LiveCaseInspectorModal
          caseItem={selectedCase}
          onlineHosts={onlineHosts}
          onClose={() => setSelectedCase(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

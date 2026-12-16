import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Search,
  Filter,
  ArrowUpRight,
  Eye,
  RefreshCw,
  Copy,
  MapPin,
  Zap,
  Users,
  CalendarX,
  CreditCard,
  UserX,
  Clock,
  CheckCircle2,
  Lock,
  Scale,
  FileText,
  ChevronRight
} from 'lucide-react';
import {
  FraudRiskStore,
  FraudRiskSignal,
  FraudRiskLevel,
  FraudRiskSignalCategory,
  CATEGORY_META
} from '../../data/fraudRiskCenterDb.ts';
import { FraudRiskInvestigationModal } from './FraudRiskInvestigationModal.tsx';

interface AdminFraudRiskCenterViewProps {
  onToast: (msg: string) => void;
  defaultCategoryFilter?: FraudRiskSignalCategory | 'ALL';
}

export const AdminFraudRiskCenterView: React.FC<AdminFraudRiskCenterViewProps> = ({
  onToast,
  defaultCategoryFilter = 'ALL',
}) => {
  const [signals, setSignals] = useState<FraudRiskSignal[]>(() => FraudRiskStore.getAllSignals());
  const [selectedSignal, setSelectedSignal] = useState<FraudRiskSignal | null>(null);

  // Filters
  const [riskFilter, setRiskFilter] = useState<FraudRiskLevel | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<FraudRiskSignalCategory | 'ALL'>(defaultCategoryFilter);
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE'); // ACTIVE, ALL, CLEARED
  const [searchQuery, setSearchQuery] = useState('');

  // Subscribe to real-time changes
  useEffect(() => {
    const unsub = FraudRiskStore.subscribe(() => {
      setSignals(FraudRiskStore.getAllSignals());
      // Keep selected signal updated if modal is open
      if (selectedSignal) {
        const updated = FraudRiskStore.getSignalById(selectedSignal.id);
        if (updated) setSelectedSignal(updated);
      }
    });
    return () => unsub();
  }, [selectedSignal]);

  const counts = FraudRiskStore.getCounts();

  // Category Icon Resolver
  const getCategoryIcon = (cat: FraudRiskSignalCategory) => {
    switch (cat) {
      case 'DUPLICATE_PROPERTY_PHOTOS':
        return <Copy className="w-4 h-4 text-purple-400" />;
      case 'REPEATED_DUPLICATE_LOCATIONS':
        return <MapPin className="w-4 h-4 text-amber-400" />;
      case 'UNUSUALLY_FREQUENT_LISTING_CREATION':
        return <Zap className="w-4 h-4 text-yellow-400" />;
      case 'MULTIPLE_ACCOUNTS_SUSPICIOUS_PATTERNS':
        return <Users className="w-4 h-4 text-rose-400" />;
      case 'REPEATED_CUSTOMER_REPORTS':
        return <AlertTriangle className="w-4 h-4 text-orange-400" />;
      case 'MISLEADING_AVAILABILITY':
        return <CalendarX className="w-4 h-4 text-blue-400" />;
      case 'SUSPICIOUS_PAYMENT_REQUESTS':
        return <CreditCard className="w-4 h-4 text-rose-500" />;
      case 'REPEATED_HOST_NO_SHOWS':
        return <UserX className="w-4 h-4 text-red-400" />;
      case 'REPEATED_CUSTOMER_NO_SHOWS':
        return <Clock className="w-4 h-4 text-slate-400" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-slate-400" />;
    }
  };

  // Risk Pill Styling
  const getRiskPill = (level: FraudRiskLevel) => {
    switch (level) {
      case 'CRITICAL':
        return 'bg-rose-950 text-rose-300 border border-rose-600 font-bold';
      case 'HIGH':
        return 'bg-orange-950 text-orange-300 border border-orange-600 font-bold';
      case 'MEDIUM':
        return 'bg-amber-950 text-amber-300 border border-amber-600 font-semibold';
      case 'LOW':
        return 'bg-slate-800 text-slate-300 border border-slate-600 font-medium';
    }
  };

  // Status Pill Styling
  const getStatusPill = (status: FraudRiskSignal['status']) => {
    switch (status) {
      case 'OPEN':
        return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35';
      case 'INVESTIGATING':
        return 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/35';
      case 'VERIFICATION_REQUESTED':
        return 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-500/35';
      case 'TEMPORARILY_RESTRICTED':
        return 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/35';
      case 'LISTING_SUSPENDED':
      case 'ACCOUNT_SUSPENDED':
        return 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/35 font-bold';
      case 'CLEARED':
        return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/35';
    }
  };

  // Filtered signals list
  const filteredSignals = signals.filter((s) => {
    if (riskFilter !== 'ALL' && s.riskLevel !== riskFilter) return false;
    if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
    if (statusFilter === 'ACTIVE' && s.status === 'CLEARED') return false;
    if (statusFilter === 'CLEARED' && s.status !== 'CLEARED') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchText = (
        s.id +
        ' ' +
        s.categoryLabel +
        ' ' +
        s.targetName +
        ' ' +
        s.evidence.summary +
        ' ' +
        s.evidence.details
      ).toLowerCase();
      if (!matchText.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* 1. MANDATED CORE PRINCIPLE BANNER */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#4C0519] border border-white/12 rounded-2xl p-5 sm:p-6 text-white shadow-[0_12px_36px_rgb(2,6,23,0.45)] relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-6 opacity-10 pointer-events-none">
          <Scale className="w-64 h-64 text-rose-200" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/35 text-[11px] font-bold tracking-wider uppercase">
              <Scale className="w-3.5 h-3.5" />
              <span>Core Administrative Standard</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              A risk signal is not automatically proof of fraud. Admin must investigate.
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Heuristic flags are observational indicators calculated across photo hashes, device fingerprints, dispatch timing, and payment requests. Every action is subject to strict audit trails with mandatory rationale.
            </p>
          </div>

          <div className="flex flex-wrap md:flex-col items-start md:items-end gap-1.5 shrink-0">
            <div className="flex items-center gap-2 text-xs bg-white/8 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/12 tabular-nums">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              <span className="text-rose-200 font-bold">{counts.critical} Critical</span>
              <span className="text-slate-400">·</span>
              <span className="text-orange-200 font-bold">{counts.high} High</span>
            </div>
            <span className="text-[10px] text-slate-300/80">
              All 6 enforcement actions logged
            </span>
          </div>
        </div>
      </div>

      {/* 2. STATS OVERVIEW CHIPS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block tracking-wider">
            Active Signals
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {counts.total - signals.filter((s) => s.status === 'CLEARED').length}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Queue</span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-rose-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-300 block tracking-wider">
            Critical Risk
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-rose-700 dark:text-rose-200 tabular-nums">
              {counts.critical}
            </span>
            <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded-full">Immediate</span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-orange-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-orange-700 dark:text-orange-300 block tracking-wider">
            High Risk
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-orange-700 dark:text-orange-200 tabular-nums">
              {counts.high}
            </span>
            <span className="text-[10px] font-semibold text-orange-700 dark:text-orange-300 bg-orange-500/15 px-2 py-0.5 rounded-full">Priority</span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-amber-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-300 block tracking-wider">
            Medium / Low
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-amber-700 dark:text-amber-200 tabular-nums">
              {counts.medium + counts.low}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Watchlist</span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-sky-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-sky-700 dark:text-sky-300 block tracking-wider">
            In Inquiry
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-sky-700 dark:text-sky-200 tabular-nums">
              {counts.investigating}
            </span>
            <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded-full">Assigned</span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-emerald-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300 block tracking-wider">
            Cleared
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-200 tabular-nums">
              {signals.filter((s) => s.status === 'CLEARED').length}
            </span>
            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">Verified</span>
          </div>
        </div>
      </div>

      {/* 3. CONTROLS: SEARCH & RISK LEVEL FILTERS */}
      <div className="roomee-glass-panel p-3 sm:p-4 rounded-2xl space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search risk signals by ID, target name, phone, or keyword..."
              className="roomee-glass-input w-full pl-9 pr-4 py-2 rounded-xl text-xs"
            />
          </div>

          {/* Risk Level Segmented Control */}
          <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-white/6 p-1 rounded-xl shrink-0 overflow-x-auto no-scrollbar border border-slate-200/70 dark:border-white/10">
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((level) => (
              <button
                key={level}
                onClick={() => setRiskFilter(level)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  riskFilter === level
                    ? level === 'CRITICAL'
                      ? 'bg-[#DC2626] text-white shadow-xs'
                      : level === 'HIGH'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : level === 'MEDIUM'
                      ? 'bg-[#F59E0B] text-slate-950 shadow-xs'
                      : 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10'
                }`}
              >
                {level === 'ALL' ? 'All Risks' : level}
              </button>
            ))}
          </div>

          {/* Status Segmented Control */}
          <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-white/6 p-1 rounded-xl shrink-0 overflow-x-auto no-scrollbar border border-slate-200/70 dark:border-white/10">
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'ACTIVE'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Active Queue
            </button>
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'ALL'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Signals
            </button>
            <button
              onClick={() => setStatusFilter('CLEARED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'CLEARED'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Cleared
            </button>
          </div>
        </div>

        {/* Category Horizontal Badges */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-2 no-scrollbar border-t border-slate-200/70 dark:border-white/10">
          <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 shrink-0 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Category:
          </span>

          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
              categoryFilter === 'ALL'
                ? 'bg-[#0F766E] text-white'
                : 'bg-slate-100/90 dark:bg-white/8 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/12'
            }`}
          >
            All 9 Categories
          </button>

          {(Object.keys(CATEGORY_META) as FraudRiskSignalCategory[]).map((cat) => {
            const meta = CATEGORY_META[cat];
            const isSelected = categoryFilter === cat;
            const signalCount = signals.filter((s) => s.category === cat && s.status !== 'CLEARED').length;
            return (
              <button
                key={cat}
                onClick={() => setCategoryFilter(isSelected ? 'ALL' : cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                  isSelected
                    ? 'bg-[#DC2626] text-white border-rose-500'
                    : 'bg-slate-50/80 dark:bg-white/6 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/12'
                }`}
              >
                {getCategoryIcon(cat)}
                <span>{meta.label}</span>
                {signalCount > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/90 dark:bg-white/12 text-slate-800 dark:text-slate-200'
                  }`}>
                    {signalCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. SIGNAL CARDS GRID */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400 px-1">
          <span className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 tabular-nums">
            Risk Signal Queue ({filteredSignals.length} results)
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Click any card to open investigation dossier & authorized controls
          </span>
        </div>

        {filteredSignals.length === 0 ? (
          <div className="roomee-glass-panel p-12 text-center rounded-2xl space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">No Risk Signals in this View</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              All signals matching current filter criteria have been addressed or no matching patterns were detected.
            </p>
            <button
              onClick={() => {
                setRiskFilter('ALL');
                setCategoryFilter('ALL');
                setStatusFilter('ACTIVE');
                setSearchQuery('');
              }}
              className="mt-3 px-4 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredSignals.map((signal) => (
              <div
                key={signal.id}
                onClick={() => setSelectedSignal(signal)}
                className={`roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer flex flex-col justify-between group relative overflow-hidden ${
                  signal.riskLevel === 'CRITICAL'
                    ? 'border-rose-500/45 ring-1 ring-rose-500/20'
                    : signal.riskLevel === 'HIGH'
                    ? 'border-orange-500/40'
                    : ''
                }`}
              >
                {/* Accent ribbon */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1 ${
                    signal.riskLevel === 'CRITICAL'
                      ? 'bg-rose-500'
                      : signal.riskLevel === 'HIGH'
                      ? 'bg-orange-500'
                      : signal.riskLevel === 'MEDIUM'
                      ? 'bg-amber-500'
                      : 'bg-teal-500'
                  }`}
                />

                <div className="space-y-3">
                  {/* Top Bar: ID, Risk Level, Time */}
                  <div className="flex items-center justify-between pt-0.5 gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        {signal.id}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] tracking-wider ${getRiskPill(signal.riskLevel)}`}>
                        {signal.riskLevel}
                      </span>
                    </div>

                    <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                      {signal.timeAgo}
                    </span>
                  </div>

                  {/* Category Title */}
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      {getCategoryIcon(signal.category)}
                      <span>{signal.categoryLabel}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {signal.targetName}
                    </div>
                  </div>

                  {/* Evidence Summary Quote / Box */}
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-[#0B1220]/50 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10 line-clamp-2 leading-relaxed">
                    {signal.evidence.summary}
                  </div>

                  {/* Key Heuristic Metric Badges */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {Object.entries(signal.evidence.metrics).slice(0, 2).map(([key, val]) => (
                      <span
                        key={key}
                        className="text-[10px] bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-lg border border-slate-200/70 dark:border-white/10 tabular-nums"
                      >
                        <strong className="text-slate-900 dark:text-white">{key}:</strong> {String(val)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bottom Bar: Status and CTA */}
                <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] border truncate ${getStatusPill(signal.status)}`}>
                      {signal.status.replace(/_/g, ' ')}
                    </span>
                    {signal.auditTrail.length > 0 && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        {signal.auditTrail.length} {signal.auditTrail.length === 1 ? 'audit' : 'audits'}
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 group-hover:text-rose-500 flex items-center gap-0.5 transition-colors shrink-0">
                    <span>Investigate</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. MODAL INVESTIGATION DOSSIER */}
      {selectedSignal && (
        <FraudRiskInvestigationModal
          signal={selectedSignal}
          onClose={() => setSelectedSignal(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

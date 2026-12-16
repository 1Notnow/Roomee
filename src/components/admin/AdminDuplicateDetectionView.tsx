import React, { useState, useEffect } from 'react';
import {
  Layers,
  AlertTriangle,
  GitMerge,
  CheckCircle2,
  X,
  Search,
  Filter,
  ArrowRight,
  ShieldAlert,
  Building,
  MapPin,
  Image as ImageIcon,
  User,
  PlusCircle,
  HelpCircle,
  ChevronRight,
  Sparkles,
  Scale
} from 'lucide-react';
import {
  DuplicateListingCase,
  DuplicateListingStore,
  DuplicateStatus
} from '../../data/duplicateListingEngine.ts';
import { DuplicateComparisonModal } from './DuplicateComparisonModal.tsx';

interface AdminDuplicateDetectionViewProps {
  onToast: (msg: string) => void;
}

export const AdminDuplicateDetectionView: React.FC<AdminDuplicateDetectionViewProps> = ({
  onToast,
}) => {
  const [cases, setCases] = useState<DuplicateListingCase[]>(() =>
    DuplicateListingStore.getAllCases()
  );
  const [selectedCase, setSelectedCase] = useState<DuplicateListingCase | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | DuplicateStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);

  // Reactive subscription
  useEffect(() => {
    const unsub = DuplicateListingStore.subscribe(() => {
      setCases(DuplicateListingStore.getAllCases());
      if (selectedCase) {
        const fresh = DuplicateListingStore.getCaseById(selectedCase.id);
        if (fresh) setSelectedCase(fresh);
      }
    });
    return () => unsub();
  }, [selectedCase]);

  // Counts
  const pendingCount = cases.filter((c) => c.status === 'POSSIBLE_DUPLICATE').length;
  const mergedCount = cases.filter((c) => c.status === 'RESOLVED_MERGED').length;
  const approvedBothCount = cases.filter((c) => c.status === 'RESOLVED_APPROVED_BOTH').length;
  const rejectedCount = cases.filter((c) => c.status === 'RESOLVED_REJECTED').length;
  const clarificationCount = cases.filter((c) => c.status === 'CLARIFICATION_REQUESTED').length;

  const filteredCases = cases.filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        c.id.toLowerCase().includes(q) ||
        c.listingA.title.toLowerCase().includes(q) ||
        c.listingB.title.toLowerCase().includes(q) ||
        c.listingA.address.toLowerCase().includes(q) ||
        c.listingB.address.toLowerCase().includes(q) ||
        c.listingA.owner.name.toLowerCase().includes(q) ||
        c.listingB.owner.name.toLowerCase().includes(q) ||
        c.similarity.summaryHeadline.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Handle simulation of real-time property submission
  const handleTriggerIntakeSimulation = () => {
    setIsSimulating(true);
    setTimeout(() => {
      const created = DuplicateListingStore.simulatePropertySubmission({
        title: 'Sunrise Court Executive Suite 4B (Re-Submitted)',
        buildingName: 'Sunrise Apartments Complex',
        unitNumber: 'Unit 4B',
        address: '14 Parklands Ave, Nairobi',
        neighborhood: 'Parklands',
        coordinates: { lat: -1.26181, lng: 36.81893 },
        rentMonthly: 67000,
      });
      setIsSimulating(false);
      onToast(`New property submitted! 8-point comparator flagged duplicate ${created.id} (${created.similarity.overallScore}% Match).`);
      setSelectedCase(created);
    }, 400);
  };

  return (
    <div className="space-y-5">
      {/* 1. CORE GOVERNING POLICY BANNER */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] border border-white/12 rounded-2xl p-5 sm:p-6 text-white shadow-[0_12px_36px_rgb(2,6,23,0.45)] relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35 text-[11px] font-bold tracking-wider uppercase">
              <Scale className="w-3.5 h-3.5" />
              <span>Multi-Dimensional Intake Comparator</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Duplicate Listing Detection: Do not automatically delete solely based on similarity.
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              When new properties are submitted, the engine compares: <strong>Coordinates</strong>, <strong>Address</strong>, <strong>Property/Building Name</strong>, <strong>Unit Number</strong>, <strong>Images</strong>, <strong>Owner</strong>, <strong>Assigned Agents</strong>, and <strong>Permitted Phone/Account Relationships</strong>. Flagged cases require human administrative adjudication.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <button
              onClick={handleTriggerIntakeSimulation}
              disabled={isSimulating}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-md disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isSimulating ? 'Comparing...' : 'Simulate Property Submission'}</span>
            </button>
            <span className="text-[10px] text-teal-200/80">
              Live intake collision tester
            </span>
          </div>
        </div>
      </div>

      {/* 2. STATS CHIPS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl border-amber-500/35 space-y-1">
          <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-300 block tracking-wider">
            Possible Duplicates
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-amber-800 dark:text-amber-200 tabular-nums">
              {pendingCount}
            </span>
            <span className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-full font-semibold">
              Action Req.
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-purple-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-purple-700 dark:text-purple-300 block tracking-wider">
            Merged & Resolved
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-purple-800 dark:text-purple-200 tabular-nums">
              {mergedCount}
            </span>
            <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded-full font-semibold">
              Consolidated
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-emerald-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300 block tracking-wider">
            Approved Both
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-emerald-800 dark:text-emerald-200 tabular-nums">
              {approvedBothCount}
            </span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full font-semibold">
              Distinct Units
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-rose-500/30 space-y-1">
          <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-300 block tracking-wider">
            Duplicate Rejected
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-rose-800 dark:text-rose-200 tabular-nums">
              {rejectedCount}
            </span>
            <span className="text-[10px] text-rose-700 dark:text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded-full font-semibold">
              Preserved A
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl border-sky-500/30 space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] uppercase font-bold text-sky-700 dark:text-sky-300 block tracking-wider">
            Clarification Out
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-sky-800 dark:text-sky-200 tabular-nums">
              {clarificationCount}
            </span>
            <span className="text-[10px] text-sky-700 dark:text-sky-300 bg-sky-500/15 px-2 py-0.5 rounded-full font-semibold">
              Awaiting Proof
            </span>
          </div>
        </div>
      </div>

      {/* 3. FILTERS & SEARCH */}
      <div className="roomee-glass-panel p-3 sm:p-4 rounded-2xl space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search duplicates by listing ID, building, address, owner..."
              className="roomee-glass-input w-full pl-9 pr-4 py-2 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-white/6 p-1 rounded-xl shrink-0 overflow-x-auto no-scrollbar border border-slate-200/70 dark:border-white/10">
            {(
              [
                { id: 'ALL', label: 'All Cases' },
                { id: 'POSSIBLE_DUPLICATE', label: 'Possible Duplicates' },
                { id: 'RESOLVED_MERGED', label: 'Merged' },
                { id: 'RESOLVED_APPROVED_BOTH', label: 'Approved Both' },
                { id: 'RESOLVED_REJECTED', label: 'Rejected' },
                { id: 'CLARIFICATION_REQUESTED', label: 'Inquiry Out' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. DUPLICATE CASES LIST */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400 px-1">
          <span className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 tabular-nums">
            Intake Duplicate Queue ({filteredCases.length} Cases)
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Click any comparison card to inspect 8 indicators & execute decisions
          </span>
        </div>

        {filteredCases.length === 0 ? (
          <div className="roomee-glass-panel p-12 text-center rounded-2xl space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800 dark:text-white">No Matching Duplicate Cases</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              All submitted listings meet unique threshold parameters or active filters have zero collisions.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCases.map((item) => {
              const sim = item.similarity;
              const isPending = item.status === 'POSSIBLE_DUPLICATE';

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedCase(item)}
                  className={`roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 sm:p-5 cursor-pointer group space-y-3.5 relative overflow-hidden ${
                    isPending ? 'border-amber-500/45 ring-1 ring-amber-400/25' : ''
                  }`}
                >
                  {/* Top Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white bg-slate-100/90 dark:bg-white/10 px-2.5 py-0.5 rounded-lg tabular-nums">
                        {item.id}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border tabular-nums ${
                          sim.overallScore >= 85
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {sim.overallScore}% SIMILARITY
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        Detected: {item.detectedAt}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          item.status === 'POSSIBLE_DUPLICATE'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35'
                            : item.status === 'RESOLVED_MERGED'
                            ? 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/35'
                            : item.status === 'RESOLVED_APPROVED_BOTH'
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/35'
                            : item.status === 'RESOLVED_REJECTED'
                            ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/35'
                            : 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/35'
                        }`}
                      >
                        {item.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Summary Headline */}
                  <div className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50/80 dark:bg-[#0B1220]/50 p-3 rounded-xl border border-slate-200/70 dark:border-white/10 font-medium">
                    {sim.summaryHeadline}
                  </div>

                  {/* Dual Listings Comparative Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                    {/* Listing A Mini */}
                    <div className="p-3.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/80 dark:border-white/10 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-[11px] flex items-center gap-1.5 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-teal-600 dark:bg-teal-400" />
                          LISTING A: {item.listingA.code}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                          KSh {item.listingA.rentMonthly.toLocaleString()}/mo
                        </span>
                      </div>
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.listingA.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span>{item.listingA.address}</span>
                        <span>·</span>
                        <strong className="text-slate-700 dark:text-slate-200">{item.listingA.unitNumber}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        Owner: <strong>{item.listingA.owner.name}</strong> ({item.listingA.owner.maskedPhone})
                      </div>
                    </div>

                    {/* Listing B Mini */}
                    <div className="p-3.5 bg-amber-500/8 dark:bg-amber-500/10 rounded-xl border border-amber-500/30 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-amber-800 dark:text-amber-300 text-[11px] flex items-center gap-1.5 tabular-nums">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          LISTING B: {item.listingB.code}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                          KSh {item.listingB.rentMonthly.toLocaleString()}/mo
                        </span>
                      </div>
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.listingB.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{item.listingB.address}</span>
                        <span>·</span>
                        <strong className="text-slate-700 dark:text-slate-200">{item.listingB.unitNumber}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        Owner: <strong>{item.listingB.owner.name}</strong> ({item.listingB.owner.maskedPhone})
                      </div>
                    </div>
                  </div>

                  {/* Collision Parameter Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 tabular-nums">
                      Coords: <strong>{sim.coordinates.distanceMeters}m ({sim.coordinates.matchPercent}%)</strong>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10">
                      Unit: <strong>{sim.unitNumber.isExactMatch ? 'Exact Match' : 'Different'}</strong>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 tabular-nums">
                      Photos: <strong>{sim.images.matchingCount} Duplicates ({sim.images.matchPercent}%)</strong>
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-lg border ${
                      sim.owner.isConflict
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                        : 'bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 border-slate-200/70 dark:border-white/10'
                    }`}>
                      Owner: <strong>{sim.owner.status}</strong>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/8 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10">
                      Agents: <strong>{sim.assignedAgents.status}</strong>
                    </span>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.auditLogs.length} audit {item.auditLogs.length === 1 ? 'record' : 'records'}
                    </span>
                    <span className="font-bold text-teal-700 dark:text-teal-300 group-hover:text-teal-500 flex items-center gap-1 transition-colors">
                      <span>Compare Duplicates & Decide</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. COMPARISON MODAL */}
      {selectedCase && (
        <DuplicateComparisonModal
          duplicateCase={selectedCase}
          onClose={() => setSelectedCase(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

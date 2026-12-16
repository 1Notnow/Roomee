import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  Check,
  X,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  History,
  Building,
  User,
  Radio,
  Award,
  Lock,
  Eye,
  RefreshCw
} from 'lucide-react';
import {
  VerificationCategory,
  VerificationQueueItem,
  VerificationCenterStore,
  ChecklistItemStatus
} from '../../data/verificationCenterDb.ts';
import { VerificationReviewModal } from './VerificationReviewModal.tsx';
import { DuplicateListingStore, DuplicateListingCase } from '../../data/duplicateListingEngine.ts';
import { DuplicateComparisonModal } from './DuplicateComparisonModal.tsx';

interface AdminVerificationCenterViewProps {
  onToast: (msg: string) => void;
}

export const AdminVerificationCenterView: React.FC<AdminVerificationCenterViewProps> = ({
  onToast,
}) => {
  // Tabs: LANDLORDS | HOSTS | AGENTS | PROPERTIES
  const [activeTab, setActiveTab] = useState<VerificationCategory>('PROPERTIES');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'VERIFIED' | 'INFO_REQUESTED' | 'REJECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected item for review
  const [selectedReviewItem, setSelectedReviewItem] = useState<VerificationQueueItem | null>(null);
  const [selectedDuplicateCase, setSelectedDuplicateCase] = useState<DuplicateListingCase | null>(null);

  // Reactive subscription
  const [categoryCounts, setCategoryCounts] = useState(() => VerificationCenterStore.getCategoryCounts());
  const [items, setItems] = useState<VerificationQueueItem[]>(() =>
    VerificationCenterStore.getItemsByCategory('PROPERTIES')
  );

  useEffect(() => {
    const unsub = VerificationCenterStore.subscribe(() => {
      setCategoryCounts(VerificationCenterStore.getCategoryCounts());
      setItems(VerificationCenterStore.getItemsByCategory(activeTab));
      // Update selected item if modal is open
      if (selectedReviewItem) {
        const fresh = VerificationCenterStore.getItemById(selectedReviewItem.id);
        if (fresh) setSelectedReviewItem(fresh);
      }
    });
    return () => unsub();
  }, [activeTab, selectedReviewItem]);

  const handleTabChange = (cat: VerificationCategory) => {
    setActiveTab(cat);
    setItems(VerificationCenterStore.getItemsByCategory(cat));
  };

  const filteredItems = items.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.displayCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.applicant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.details.address.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Render checklist indicator matching exact prompt style:
  // Identity ✓
  // Location ✓
  // Documents Pending
  // Photos ✓
  const renderChecklistPillarRow = (label: string, status: ChecklistItemStatus) => {
    return (
      <div className="flex items-center justify-between text-xs py-1.5 border-b border-slate-200/70 dark:border-white/10 last:border-b-0">
        <span className="text-slate-600 dark:text-slate-300 font-medium">{label}</span>
        {status === 'VERIFIED' ? (
          <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 tabular-nums">
            <span>✓ Verified</span>
          </span>
        ) : status === 'PENDING' ? (
          <span className="text-amber-700 dark:text-amber-400 font-semibold text-[11px] tabular-nums">
            Pending
          </span>
        ) : status === 'FAILED' ? (
          <span className="text-rose-700 dark:text-rose-400 font-bold tabular-nums">
            ✗ Failed
          </span>
        ) : (
          <span className="text-slate-400 dark:text-slate-500 text-[11px]">
            Not Provided
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Verification Center Header Banner */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 sm:p-6 rounded-2xl border border-white/12 shadow-[0_12px_36px_rgb(2,6,23,0.45)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-teal-500/20 border border-teal-400/35 text-teal-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Admin Verification Center
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-200 bg-teal-500/20 px-2.5 py-0.5 rounded-full border border-teal-400/35">
                AUDITED INTAKE
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Strict 4-Pillar Verification: &ldquo;Admin must manually or programmatically review verification according to platform policy. Never award verification solely because a document was uploaded.&rdquo;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 bg-white/8 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/12 self-start md:self-center">
          <div className="text-left md:text-right">
            <span className="text-[10px] text-slate-300 uppercase font-semibold tracking-wider block">Pending Queue</span>
            <span className="text-sm font-bold text-amber-300 tabular-nums">
              {VerificationCenterStore.getAllPendingCount()} Applications
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          THE 4 REQUIRED TABS:
          LANDLORDS | HOSTS | AGENTS | PROPERTIES
         ========================================================================= */}
      <div className="roomee-glass-panel p-3 sm:p-3.5 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          {(['LANDLORDS', 'HOSTS', 'AGENTS', 'PROPERTIES'] as VerificationCategory[]).map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeTab === tab
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{tab}</span>
              {categoryCounts[tab].pending > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  activeTab === tab
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300/60 dark:border-amber-400/30'
                }`}>
                  {categoryCounts[tab].pending}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Filter by status */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold uppercase hidden sm:inline shrink-0">Status:</span>
          {(['ALL', 'PENDING', 'VERIFIED', 'INFO_REQUESTED', 'REJECTED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'bg-slate-100/80 dark:bg-white/8 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/12'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab.toLowerCase()} by title, code, applicant...`}
            className="roomee-glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl"
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Showing {filteredItems.length} of {items.length} queue items
        </div>
      </div>

      {/* QUEUE CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.length === 0 ? (
          <div className="col-span-full py-12 text-center roomee-glass-panel rounded-2xl">
            <ShieldCheck className="w-10 h-10 text-teal-600 dark:text-teal-400 mx-auto mb-2 opacity-75" />
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">No applications matching criteria</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              All {activeTab.toLowerCase()} items have been processed or none match search.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="roomee-glass-card roomee-glass-card-hover rounded-2xl flex flex-col justify-between overflow-hidden"
            >
              {/* Card Header: Code, Title, Submitted */}
              <div className="p-4 space-y-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 bg-slate-100/90 dark:bg-white/10 px-2.5 py-0.5 rounded-lg border border-slate-200/80 dark:border-white/12 tabular-nums">
                    {item.displayCode}
                  </span>

                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      item.status === 'VERIFIED'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : item.status === 'PENDING'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        : item.status === 'INFO_REQUESTED'
                        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                    }`}
                  >
                    {item.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  {item.subtitle && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.subtitle}</p>
                  )}
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Submitted:</span>
                  <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{item.submittedTimeAgo}</strong>
                </div>
              </div>

              {/* Verification Checklist Pillars */}
              <div className="p-4 bg-slate-50/70 dark:bg-[#0B1220]/40 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider block mb-1">
                  Verification Pillars
                </span>
                {renderChecklistPillarRow('Identity', item.checklist.identity)}
                {renderChecklistPillarRow('Location', item.checklist.location)}
                {renderChecklistPillarRow('Documents', item.checklist.documents)}
                {renderChecklistPillarRow('Photos', item.checklist.photos)}
              </div>

              {/* Duplicate Listing Indicator (if collision flagged) */}
              {item.category === 'PROPERTIES' && (() => {
                const dupCase = DuplicateListingStore.getAllCases().find(
                  (c) =>
                    c.listingA.code.includes(item.id) ||
                    c.listingB.code.includes(item.id) ||
                    item.title.toLowerCase().includes(c.listingA.buildingName.toLowerCase().slice(0, 10))
                );
                if (!dupCase || dupCase.status !== 'POSSIBLE_DUPLICATE') return null;
                return (
                  <div className="mx-3 my-2 p-2.5 rounded-xl bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/35 text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-semibold text-[11px] truncate">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="truncate tabular-nums">Possible Duplicate ({dupCase.similarity.overallScore}%)</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDuplicateCase(dupCase);
                      }}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-bold text-[10px] cursor-pointer shrink-0 transition-colors"
                    >
                      Compare
                    </button>
                  </div>
                );
              })()}

              {/* Actions: REVIEW */}
              <div className="p-3.5 bg-white/60 dark:bg-white/5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {item.documents.length} docs attached
                </span>

                <button
                  onClick={() => setSelectedReviewItem(item)}
                  className="px-4 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1.5 uppercase tracking-wider"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>REVIEW</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* =========================================================================
          IMMUTABLE VERIFICATION HISTORY LOGS OVERVIEW
         ========================================================================= */}
      <div className="roomee-glass-panel rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Live Verification Audit Log Stream
            </h3>
          </div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-semibold self-start sm:self-auto">
            Policy Rule: Never modify verification history silently
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3">Target Application</th>
                <th className="py-2.5 px-3">Admin Operator</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Reason / Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/8 text-slate-700 dark:text-slate-300">
              {items
                .flatMap((i) => i.historyLogs.map((log) => ({ ...log, target: i.displayCode })))
                .slice(0, 8)
                .map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white tabular-nums">{log.target}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">{log.admin}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          log.action === 'APPROVE'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : log.action === 'REJECT'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : log.action === 'REQUEST_MORE_INFORMATION'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                            : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
                        }`}
                      >
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{log.timestamp}</td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300 max-w-xs truncate" title={log.reason}>
                      {log.reason}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal Drawer */}
      {selectedReviewItem && (
        <VerificationReviewModal
          item={selectedReviewItem}
          onClose={() => setSelectedReviewItem(null)}
          onToast={onToast}
        />
      )}

      {/* Duplicate Comparison Modal */}
      {selectedDuplicateCase && (
        <DuplicateComparisonModal
          duplicateCase={selectedDuplicateCase}
          onClose={() => setSelectedDuplicateCase(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

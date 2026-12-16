import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Search,
  Download,
  Eye,
  X,
  Plus,
  ShieldCheck,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react';
import { authFetch } from '../../../services/authClient.ts';
import { TransactionStatusPill } from '../../ui/TransactionStatusPill.tsx';

export type AuditCategoryFilter =
  | 'ALL'
  | 'BENEFICIARY_PAYOUT'
  | 'COMMISSION_DEDUCTION'
  | 'RECONCILIATION_ADJUSTMENT';

export type AuditSortField =
  | 'timestamp'
  | 'category'
  | 'reference'
  | 'beneficiary'
  | 'amount'
  | 'status'
  | 'actor';

export type SortOrder = 'asc' | 'desc';

export interface FinanceAuditTrailEntry {
  id: string;
  category: 'BENEFICIARY_PAYOUT' | 'COMMISSION_DEDUCTION' | 'RECONCILIATION_ADJUSTMENT';
  reference: string;
  source_reference?: string;
  beneficiary_or_entity: string;
  beneficiary_type?: string;
  rail_or_account: string;
  amount: number;
  fee_or_rate_note?: string;
  currency: string;
  direction?: 'CREDIT' | 'DEBIT' | 'DEDUCTION' | 'DISBURSEMENT';
  status: string;
  actor: string;
  description: string;
  property_context?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

interface AuditTrailSummary {
  totalEntries: number;
  payoutCount: number;
  payoutVolumeKes: number;
  commissionCount: number;
  commissionTotalKes: number;
  adjustmentCount: number;
  adjustmentVolumeKes: number;
}

interface AdminAuditTrailTabProps {
  onToast?: (msg: string) => void;
}

const CATEGORY_LABELS: Record<FinanceAuditTrailEntry['category'], string> = {
  BENEFICIARY_PAYOUT: 'Beneficiary Payout',
  COMMISSION_DEDUCTION: 'Commission Deduction',
  RECONCILIATION_ADJUSTMENT: 'Reconciliation Adjustment',
};

const CATEGORY_STYLES: Record<FinanceAuditTrailEntry['category'], string> = {
  BENEFICIARY_PAYOUT:
    'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800',
  COMMISSION_DEDUCTION:
    'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800',
  RECONCILIATION_ADJUSTMENT:
    'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800',
};

export const AdminAuditTrailTab: React.FC<AdminAuditTrailTabProps> = ({ onToast }) => {
  const [entries, setEntries] = useState<FinanceAuditTrailEntry[]>([]);
  const [summary, setSummary] = useState<AuditTrailSummary>({
    totalEntries: 0,
    payoutCount: 0,
    payoutVolumeKes: 0,
    commissionCount: 0,
    commissionTotalKes: 0,
    adjustmentCount: 0,
    adjustmentVolumeKes: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter & Sort State
  const [categoryFilter, setCategoryFilter] = useState<AuditCategoryFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<AuditSortField>('timestamp');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Modals
  const [selectedEntry, setSelectedEntry] = useState<FinanceAuditTrailEntry | null>(null);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState<boolean>(false);
  const [adjReference, setAdjReference] = useState<string>(() => `REC-ADJ-${Date.now().toString().slice(-6)}`);
  const [adjAmount, setAdjAmount] = useState<string>('500');
  const [adjDirection, setAdjDirection] = useState<'DEBIT_CLEARING' | 'CREDIT_CLEARING'>('DEBIT_CLEARING');
  const [adjDescription, setAdjDescription] = useState<string>('');
  const [isSubmittingAdj, setIsSubmittingAdj] = useState<boolean>(false);

  const fetchAuditTrail = useCallback(
    async (manual = false) => {
      if (manual) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams();
        if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
        if (statusFilter !== 'ALL') params.set('status', statusFilter);
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        params.set('sortBy', sortField);
        params.set('sortOrder', sortOrder);

        const res = await authFetch(`/api/finance/audit-trail?${params.toString()}`, {
          headers: {
            'x-roomee-role': 'FINANCE_ADMIN',
            'x-roomee-admin-name': 'Alex Mwangi (Lead Finance Architect)',
          },
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed to retrieve audit trail (HTTP ${res.status})`);
        }
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        if (data.summary) setSummary(data.summary);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to fetch financial audit logs.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [categoryFilter, statusFilter, searchQuery, sortField, sortOrder]
  );

  useEffect(() => {
    fetchAuditTrail(false);
  }, [fetchAuditTrail]);

  const handleSort = (field: AuditSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'timestamp' || field === 'amount' ? 'desc' : 'asc');
    }
  };

  const sortedEntries = useMemo(() => {
    const copy = [...entries];
    const dir = sortOrder === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'category':
          cmp = a.category.localeCompare(b.category);
          break;
        case 'reference':
          cmp = a.reference.localeCompare(b.reference);
          break;
        case 'beneficiary':
          cmp = a.beneficiary_or_entity.localeCompare(b.beneficiary_or_entity);
          break;
        case 'amount':
          cmp = a.amount - b.amount;
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'actor':
          cmp = a.actor.localeCompare(b.actor);
          break;
        case 'timestamp':
        default:
          cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
          break;
      }
      return cmp * dir;
    });
    return copy;
  }, [entries, sortField, sortOrder]);

  const renderSortIcon = (field: AuditSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-70" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'Audit ID',
      'Timestamp',
      'Category',
      'Reference',
      'Source Reference',
      'Beneficiary / Entity',
      'Account / Rail',
      'Amount',
      'Currency',
      'Status',
      'Authorized Actor',
      'Description',
    ];
    const rows = sortedEntries.map((item) =>
      [
        item.id,
        item.timestamp,
        CATEGORY_LABELS[item.category],
        item.reference,
        item.source_reference || '',
        item.beneficiary_or_entity,
        item.rail_or_account,
        item.amount,
        item.currency,
        item.status,
        item.actor,
        item.description,
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roomee-finance-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast?.('Finance Audit Trail exported to CSV.');
  };

  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(adjAmount);
    if (!adjReference.trim() || !adjDescription.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      onToast?.('Enter a valid reference, positive amount, and adjustment reason.');
      return;
    }

    setIsSubmittingAdj(true);
    try {
      const res = await authFetch('/api/finance/reconciliation/adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': 'FINANCE_ADMIN',
          'x-roomee-admin-name': 'Alex Mwangi (Lead Finance Architect)',
        },
        body: JSON.stringify({
          reference: adjReference.trim(),
          amount: numericAmount,
          currency: 'KES',
          direction: adjDirection,
          description: adjDescription.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record reconciliation adjustment.');
      }
      onToast?.(`Reconciliation adjustment ${adjReference.trim()} recorded to immutable ledger.`);
      setIsAdjustModalOpen(false);
      setAdjReference(`REC-ADJ-${Date.now().toString().slice(-6)}`);
      setAdjDescription('');
      await fetchAuditTrail(true);
    } catch (err: any) {
      onToast?.(err?.message || 'Error posting reconciliation adjustment.');
    } finally {
      setIsSubmittingAdj(false);
    }
  };

  const categoryTabs: Array<{ id: AuditCategoryFilter; label: string; count: number }> = [
    { id: 'ALL', label: 'All Events', count: summary.totalEntries },
    { id: 'BENEFICIARY_PAYOUT', label: 'Beneficiary Payouts', count: summary.payoutCount },
    { id: 'COMMISSION_DEDUCTION', label: 'Commission Deductions', count: summary.commissionCount },
    { id: 'RECONCILIATION_ADJUSTMENT', label: 'Reconciliation Adjustments', count: summary.adjustmentCount },
  ];

  return (
    <div className="space-y-5">
      {/* Audit Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="roomee-glass-card p-4 rounded-2xl">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Audited Events
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {summary.totalEntries}
            </span>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Immutable Ledger</span>
          </div>
        </div>

        <div className="roomee-glass-card p-4 rounded-2xl">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Settled Beneficiary Payouts
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              KSh {summary.payoutVolumeKes.toLocaleString()}
            </span>
            <span className="text-[11px] font-mono text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
              {summary.payoutCount} logs
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-4 rounded-2xl">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Commission Deductions
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums">
              KSh {summary.commissionTotalKes.toLocaleString()}
            </span>
            <span className="text-[11px] font-mono text-[#16A34A] dark:text-emerald-400 tabular-nums">
              {summary.commissionCount} deductions
            </span>
          </div>
        </div>

        <div className="roomee-glass-card p-4 rounded-2xl">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Reconciliation Adjustments
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-xl font-bold text-[#F59E0B] dark:text-amber-400 tabular-nums">
              KSh {summary.adjustmentVolumeKes.toLocaleString()}
            </span>
            <span className="text-[11px] font-mono text-[#F59E0B] dark:text-amber-400 tabular-nums">
              {summary.adjustmentCount} entries
            </span>
          </div>
        </div>
      </div>

      {/* Controls & Category Segmentation */}
      <div className="roomee-glass-panel p-4 rounded-2xl space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Interactive Category Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 rounded-xl overflow-x-auto no-scrollbar whitespace-nowrap max-w-full">
            {categoryTabs.map((tab) => {
              const isActive = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#0F766E] text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`font-mono text-[10px] tabular-nums ${isActive ? 'text-teal-100' : 'text-slate-400'}`}>
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAdjustModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Adjustment</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => fetchAuditTrail(true)}
              disabled={isRefreshing}
              className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Search & Status Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-200/80 dark:border-white/10">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference, beneficiary, actor, rule ID, or property..."
              className="roomee-glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter audit logs by status"
            className="roomee-glass-input px-3 py-2 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="APPLIED">Applied</option>
            <option value="PENDING">Pending</option>
            <option value="PROCESSING">Processing</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchAuditTrail(true)}
            className="px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-500/30 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Sortable Audit Logs Table */}
      <div className="roomee-glass-panel rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
            <FileSpreadsheet className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <span>Financial Audit & Reconciliation Logs</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {sortedEntries.length} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('timestamp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Timestamp</span>
                    {renderSortIcon('timestamp')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Event Category</span>
                    {renderSortIcon('category')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('reference')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Reference</span>
                    {renderSortIcon('reference')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('beneficiary')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Beneficiary / Account</span>
                    {renderSortIcon('beneficiary')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer ml-auto"
                  >
                    <span>Amount</span>
                    {renderSortIcon('amount')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('actor')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>Actor / Rule</span>
                    {renderSortIcon('actor')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#14B8A6]" />
                    <span>Loading audit trail records...</span>
                  </td>
                </tr>
              ) : sortedEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No matching audit trail events found for the selected filters.
                  </td>
                </tr>
              ) : (
                sortedEntries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <div>{new Date(entry.timestamp).toLocaleDateString()}</div>
                      <div className="text-[10px]">
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                          CATEGORY_STYLES[entry.category]
                        }`}
                      >
                        {CATEGORY_LABELS[entry.category]}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.reference}
                      </div>
                      {entry.source_reference && (
                        <div className="text-[10px] text-slate-400">
                          Src: {entry.source_reference}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-[230px]">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {entry.beneficiary_or_entity}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {entry.rail_or_account}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {entry.currency} {entry.amount.toLocaleString()}
                      </div>
                      {entry.fee_or_rate_note && (
                        <div className="text-[10px] text-slate-400 truncate max-w-[180px] ml-auto">
                          {entry.fee_or_rate_note}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <TransactionStatusPill status={entry.status} />
                    </td>

                    <td className="py-3 px-4 max-w-[200px]">
                      <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {entry.actor}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {entry.description}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Inspector Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="roomee-glass-modal w-full max-w-lg rounded-2xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                  Audit Log Record Detail
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Reference</span>
                  <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                    {selectedEntry.reference}
                  </span>
                </div>
                <TransactionStatusPill status={selectedEntry.status} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Category</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {CATEGORY_LABELS[selectedEntry.category]}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Amount</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {selectedEntry.currency} {selectedEntry.amount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Beneficiary / Account</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {selectedEntry.beneficiary_or_entity}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Rail / Ledger Code</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {selectedEntry.rail_or_account}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Authorized Actor</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {selectedEntry.actor}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Timestamp</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                    {new Date(selectedEntry.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="roomee-glass-card p-3 rounded-xl space-y-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  Description & Audit Context
                </span>
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  {selectedEntry.description}
                </p>
                {selectedEntry.fee_or_rate_note && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {selectedEntry.fee_or_rate_note}
                  </p>
                )}
              </div>

              {selectedEntry.metadata && (
                <div className="roomee-glass-card p-3 rounded-xl space-y-1.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block">
                    Immutable Metadata Snapshot
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono">
                    {Object.entries(selectedEntry.metadata)
                      .filter(([, val]) => val !== undefined && val !== null && val !== '')
                      .map(([key, val]) => (
                        <div key={key} className="truncate">
                          <span className="text-slate-400">{key}: </span>
                          <span className="text-slate-800 dark:text-slate-200">{String(val)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Record Reconciliation Adjustment Modal */}
      {isAdjustModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="roomee-glass-modal w-full max-w-md rounded-2xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.03]">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Record Double-Entry Reconciliation Adjustment
              </h4>
              <button
                type="button"
                onClick={() => setIsAdjustModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAdjustment} className="p-5 space-y-3.5">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Adjustment Reference
                </label>
                <input
                  type="text"
                  required
                  value={adjReference}
                  onChange={(e) => setAdjReference(e.target.value)}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Amount (KES)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Ledger Direction
                  </label>
                  <select
                    value={adjDirection}
                    onChange={(e) =>
                      setAdjDirection(e.target.value as 'DEBIT_CLEARING' | 'CREDIT_CLEARING')
                    }
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
                  >
                    <option value="DEBIT_CLEARING">Debit Clearing (Dr 1100 / Cr 3900)</option>
                    <option value="CREDIT_CLEARING">Credit Clearing (Dr 3900 / Cr 1100)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Audit Justification
                </label>
                <textarea
                  rows={3}
                  required
                  value={adjDescription}
                  onChange={(e) => setAdjDescription(e.target.value)}
                  placeholder="e.g. Manual clearing variance match for Paystack settlement batch..."
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdj}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {isSubmittingAdj && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Commit Adjustment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

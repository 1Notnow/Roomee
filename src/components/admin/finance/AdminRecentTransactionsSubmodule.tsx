import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Search,
  Building2,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Download,
  Eye,
  X,
  CreditCard,
} from 'lucide-react';
import { authFetch } from '../../../services/authClient.ts';
import { TransactionStatusPill } from '../../ui/TransactionStatusPill.tsx';
import { OfficialPaidStamp, ReceiptQrBadge } from '../../tenant/OfficialReceiptModal.tsx';
import { formatStampDate, isPaidReceiptStatus } from '../../../utils/receiptPdfGenerator.ts';

export type RecentTxSortField =
  | 'customer_name'
  | 'property_id'
  | 'status'
  | 'created_at'
  | 'amount';

export type SortDirection = 'asc' | 'desc';

export interface RecentTransactionItem {
  id: string;
  reference: string;
  internal_reference?: string;
  provider_reference?: string;
  receipt_number?: string;
  provider: string;
  purpose: string;
  customer_id: string;
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  property_id?: string;
  unit_id?: string;
  beneficiary_id?: string;
  beneficiary_name?: string;
  beneficiary_type?: string;
  amount: number;
  currency: string;
  platform_fee?: number;
  net_amount?: number;
  status: string;
  created_at: string;
  verified_at?: string;
  error_message?: string;
}

interface AdminRecentTransactionsSubmoduleProps {
  onAuthorizeRefund?: (tx: RecentTransactionItem) => void;
  onToast?: (msg: string) => void;
}

export const AdminRecentTransactionsSubmodule: React.FC<AdminRecentTransactionsSubmoduleProps> = ({
  onAuthorizeRefund,
  onToast,
}) => {
  const [transactions, setTransactions] = useState<RecentTransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Local controls
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [limit, setLimit] = useState<number>(50);
  const [sortField, setSortField] = useState<RecentTxSortField>('created_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedTx, setSelectedTx] = useState<RecentTransactionItem | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');

  const fetchRecentTransactions = useCallback(
    async (manual = false) => {
      if (manual) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams();
        params.set('sortBy', sortField);
        params.set('sortOrder', sortDirection);
        if (limit > 0) params.set('limit', String(limit));
        if (statusFilter !== 'ALL') params.set('status', statusFilter);
        if (searchQuery.trim()) params.set('search', searchQuery.trim());

        const res = await authFetch(`/api/finance/transactions?${params.toString()}`, {
          headers: {
            'x-roomee-role': 'FINANCE_ADMIN',
            'x-roomee-admin-name': 'Alex Mwangi',
          },
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed to load transactions (HTTP ${res.status})`);
        }
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        setLastUpdatedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to retrieve recent payment transactions.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [sortField, sortDirection, limit, statusFilter, searchQuery]
  );

  useEffect(() => {
    fetchRecentTransactions(false);
  }, [fetchRecentTransactions]);

  const handleSort = (field: RecentTxSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'created_at' || field === 'amount' ? 'desc' : 'asc');
    }
  };

  // Client-side sorted mirror for instant responsiveness
  const sortedTransactions = useMemo(() => {
    const copy = [...transactions];
    const dir = sortDirection === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'customer_name':
          cmp = (a.customer_name || '').localeCompare(b.customer_name || '');
          break;
        case 'property_id':
          cmp = (a.property_id || 'platform').localeCompare(b.property_id || 'platform');
          break;
        case 'status':
          cmp = (a.status || '').localeCompare(b.status || '');
          break;
        case 'amount':
          cmp = (Number(a.amount) || 0) - (Number(b.amount) || 0);
          break;
        case 'created_at':
        default:
          cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
      }
      return cmp * dir;
    });
    return copy;
  }, [transactions, sortField, sortDirection]);

  const handleExportViewCSV = () => {
    const header = [
      'Reference',
      'User Name',
      'Customer ID',
      'Property ID',
      'Unit ID',
      'Purpose',
      'Gateway',
      'Amount',
      'Currency',
      'Status',
      'Timestamp',
    ];
    const escapeCell = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = sortedTransactions.map((tx) =>
      [
        tx.reference || tx.id,
        tx.customer_name,
        tx.customer_id,
        tx.property_id || 'PLATFORM',
        tx.unit_id || '',
        tx.purpose,
        tx.provider,
        tx.amount,
        tx.currency,
        tx.status,
        tx.created_at,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roomee-recent-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast?.('Exported sorted recent transactions CSV.');
  };

  const renderSortIcon = (field: RecentTxSortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
    );
  };

  const formatTimestamp = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso || '—';
    return dt.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const summaryCounts = useMemo(() => {
    const successful = sortedTransactions.filter((t) =>
      ['SUCCESSFUL', 'SUCCESS', 'SETTLED'].includes(t.status)
    ).length;
    const pending = sortedTransactions.filter((t) => t.status === 'PENDING').length;
    const failed = sortedTransactions.filter((t) =>
      ['FAILED', 'CANCELLED', 'TIMED_OUT'].includes(t.status)
    ).length;
    return { total: sortedTransactions.length, successful, pending, failed };
  }, [sortedTransactions]);

  return (
    <section
      aria-label="Recent Payment Transactions Sub-module"
      className="roomee-glass-panel rounded-3xl p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/30 text-xs font-medium">
              <CreditCard className="w-3.5 h-3.5" />
              <span>Payment Activity Feed</span>
            </span>
            {lastUpdatedAt && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Retrieved at {lastUpdatedAt}
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
            Recent Payment Transactions
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Sortable ledger view displaying payer name, property ID, transaction status, and timestamp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportViewCSV}
            disabled={sortedTransactions.length === 0}
            className="px-3 py-2 rounded-xl bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 border border-slate-200/80 dark:border-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => fetchRecentTransactions(true)}
            disabled={isRefreshing}
            className="px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh List'}</span>
          </button>
        </div>
      </div>

      {/* Controls Bar: Search, Status Filters, Limit & Mobile Sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search user name, property ID, or reference..."
            className="roomee-glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by transaction status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="roomee-glass-input px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESSFUL">Successful</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <select
            aria-label="Number of recent records"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="roomee-glass-input px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value={25}>Latest 25</option>
            <option value={50}>Latest 50</option>
            <option value={100}>Latest 100</option>
            <option value={0}>All Records</option>
          </select>

          {/* Mobile Sort Selector */}
          <div className="flex md:hidden items-center gap-1.5">
            <select
              aria-label="Sort field"
              value={sortField}
              onChange={(e) => setSortField(e.target.value as RecentTxSortField)}
              className="roomee-glass-input px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="created_at">Sort: Timestamp</option>
              <option value="customer_name">Sort: User Name</option>
              <option value="property_id">Sort: Property ID</option>
              <option value="status">Sort: Status</option>
              <option value="amount">Sort: Amount</option>
            </select>
            <button
              type="button"
              onClick={() => setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="roomee-glass-input px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {sortDirection === 'asc' ? 'Asc' : 'Desc'}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Count Strip */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {summaryCounts.total} transactions
        </span>
        <span>·</span>
        <span className="text-[#16A34A] dark:text-emerald-400 font-medium">
          {summaryCounts.successful} successful
        </span>
        <span>·</span>
        <span className="text-[#F59E0B] dark:text-amber-400 font-medium">
          {summaryCounts.pending} pending
        </span>
        <span>·</span>
        <span className="text-[#DC2626] dark:text-rose-400 font-medium">
          {summaryCounts.failed} failed
        </span>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Loading / Empty / Data Views */}
      {isLoading && transactions.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="roomee-skeleton h-12 rounded-xl" />
          ))}
        </div>
      ) : sortedTransactions.length === 0 ? (
        <div className="roomee-glass-card p-8 text-center rounded-2xl border-dashed text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          No payment transactions match the current search or status filter.
        </div>
      ) : (
        <>
          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {sortedTransactions.map((tx) => {
              return (
                <div
                  key={tx.id}
                  onClick={() => setSelectedTx(tx)}
                  className="roomee-glass-card-hover p-3.5 rounded-2xl space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{tx.customer_name || 'Unknown User'}</span>
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 block">
                        {tx.reference || tx.id} · {tx.purpose}
                      </span>
                    </div>
                    <TransactionStatusPill status={tx.status} className="shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-white/10 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <Building2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                      <span className="font-medium">
                        {tx.property_id ? tx.property_id : 'Platform Service'}
                        {tx.unit_id ? ` · ${tx.unit_id}` : ''}
                      </span>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {tx.currency} {Number(tx.amount).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatTimestamp(tx.created_at)}
                    </span>
                    <span className="text-[#0F766E] dark:text-[#14B8A6] font-medium">Details</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop/Tablet Sortable Table (md+) */}
          <div className="hidden md:block rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden bg-white/40 dark:bg-white/[0.02]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('customer_name')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>User Name</span>
                        {renderSortIcon('customer_name')}
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('property_id')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>Property ID</span>
                        {renderSortIcon('property_id')}
                      </button>
                    </th>
                    <th className="py-3 px-4">Reference &amp; Type</th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('amount')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>Amount</span>
                        {renderSortIcon('amount')}
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>Status</span>
                        {renderSortIcon('status')}
                      </button>
                    </th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleSort('created_at')}
                        className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>Timestamp</span>
                        {renderSortIcon('created_at')}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300 text-xs">
                  {sortedTransactions.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedTx(tx)}
                        className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {tx.customer_name || 'Unknown User'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.customer_phone || tx.customer_email || tx.customer_id}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {tx.property_id ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100/80 dark:bg-white/10 text-slate-800 dark:text-slate-200 font-medium">
                                {tx.property_id}
                              </span>
                              {tx.unit_id && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {tx.unit_id}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Platform / General</span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {tx.reference || tx.id}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.purpose} · {tx.provider}
                          </div>
                        </td>

                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {tx.currency} {Number(tx.amount).toLocaleString()}
                        </td>

                        <td className="py-3 px-4">
                          <TransactionStatusPill status={tx.status} />
                        </td>

                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {formatTimestamp(tx.created_at)}
                        </td>

                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedTx(tx)}
                              className="p-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                              title="View transaction details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {onAuthorizeRefund &&
                              (tx.status === 'SUCCESSFUL' || tx.status === 'SUCCESS') && (
                                <button
                                  type="button"
                                  onClick={() => onAuthorizeRefund(tx)}
                                  className="px-2 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Refund</span>
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Detail Inspection Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="roomee-glass-modal w-full max-w-md rounded-3xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Transaction Record
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="roomee-glass-card p-3.5 rounded-2xl space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">User Name</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {selectedTx.customer_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Property ID</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {selectedTx.property_id || 'Platform Service'}
                  {selectedTx.unit_id ? ` (${selectedTx.unit_id})` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Transaction Status</span>
                <TransactionStatusPill status={selectedTx.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Timestamp</span>
                <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatTimestamp(selectedTx.created_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Reference</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {selectedTx.reference || selectedTx.id}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Gross Amount</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {selectedTx.currency} {Number(selectedTx.amount).toLocaleString()}
                </span>
              </div>
              {selectedTx.beneficiary_name && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Beneficiary</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedTx.beneficiary_name} ({selectedTx.beneficiary_type})
                  </span>
                </div>
              )}
              {selectedTx.error_message && (
                <div className="pt-1 text-rose-600 dark:text-rose-400">
                  Reason: {selectedTx.error_message}
                </div>
              )}
              {isPaidReceiptStatus(selectedTx.status) && (
                <>
                  <div className="pt-3 mt-1 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                        Roomee Verified Settlement
                      </span>
                      <span className="font-mono">{selectedTx.receipt_number || selectedTx.reference || selectedTx.id}</span>
                    </div>
                    <OfficialPaidStamp
                      status="PAID"
                      dateText={formatStampDate(selectedTx.verified_at || selectedTx.created_at)}
                      serial={selectedTx.receipt_number || selectedTx.reference || selectedTx.id}
                      size="sm"
                    />
                  </div>
                  <ReceiptQrBadge
                    compact
                    identifier={selectedTx.receipt_number || selectedTx.provider_reference || selectedTx.reference || selectedTx.id}
                    label="Scan QR to Authenticate Payment"
                    className="mt-2"
                  />
                </>
              )}
            </div>

            <div className="flex justify-end gap-2">
              {onAuthorizeRefund &&
                (selectedTx.status === 'SUCCESSFUL' || selectedTx.status === 'SUCCESS') && (
                  <button
                    type="button"
                    onClick={() => {
                      const tx = selectedTx;
                      setSelectedTx(null);
                      onAuthorizeRefund(tx);
                    }}
                    className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-medium cursor-pointer transition-colors"
                  >
                    Authorize Refund
                  </button>
                )}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-medium cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  XCircle,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Search,
  Filter,
  Download,
  ShieldCheck,
  FileText,
  DollarSign,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  SlidersHorizontal,
  Lock,
  Layers,
  HelpCircle,
  Check,
  X
} from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { authFetch } from '../../../services/authClient.ts';

export interface ReconciliationMetrics {
  totalTransactions: number;
  totalVolume: number;
  successful: { count: number; volume: number };
  pending: { count: number; volume: number };
  failed: { count: number; volume: number };
  unmatched: { count: number; volume: number };
  refunded: { count: number; volume: number };
  currency: string;
  lastReconciledAt: string;
  clearingBalanced: boolean;
}

export interface ReconciledTransaction {
  id: string;
  reference: string;
  provider: 'mpesa' | 'paystack' | 'dpopay';
  provider_reference: string | null;
  purpose: string;
  amount: number;
  currency: string;
  processing_fee: number;
  platform_fee: number;
  net_amount: number;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'UNMATCHED' | 'REFUNDED' | 'CANCELLED' | 'TIMED_OUT';
  error_message: string | null;
  metadata: string;
  created_at: string;
  updated_at: string;
  verified_at: string | null;
}

export interface InvestigationData {
  transaction: ReconciledTransaction;
  attempts: any[];
  events: any[];
  discrepancyDiagnosis: {
    type: 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'UNLINKED_REFERENCE' | 'DELAYED_TIMEOUT' | 'UNKNOWN';
    title: string;
    description: string;
    expectedAmount: number;
    receivedAmount: number;
    variance: number;
    expectedCurrency: string;
    receivedCurrency: string;
    recommendedAction: string;
  };
}

interface FinancialReconciliationCenterProps {
  onToast: (msg: string) => void;
}

export const FinancialReconciliationCenter: React.FC<FinancialReconciliationCenterProps> = ({ onToast }) => {
  const { isDark } = useTheme();

  // Metrics & Transactions state
  const [metrics, setMetrics] = useState<ReconciliationMetrics | null>(null);
  const [transactions, setTransactions] = useState<ReconciledTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);

  // Filters state
  const [providerFilter, setProviderFilter] = useState<'all' | 'mpesa' | 'paystack' | 'dpopay'>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | 'KES' | 'USD' | 'EUR' | 'GBP'>('all');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED' | 'UNMATCHED' | 'REFUNDED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Investigation Modal State
  const [investigatingRef, setInvestigatingRef] = useState<string | null>(null);
  const [investigationData, setInvestigationData] = useState<InvestigationData | null>(null);
  const [isInvestigatingLoading, setIsInvestigatingLoading] = useState(false);

  // Resolution Form in Modal
  const [resolutionAction, setResolutionAction] = useState<'MANUAL_MATCH' | 'FORCE_REFUND' | 'WRITE_OFF'>('MANUAL_MATCH');
  const [adminNotes, setAdminNotes] = useState('');
  const [correctedAmount, setCorrectedAmount] = useState<string>('');
  const [isResolving, setIsResolving] = useState(false);

  // Load metrics & transactions
  const loadData = () => {
    setIsLoading(true);

    const queryParams = new URLSearchParams();
    if (providerFilter !== 'all') queryParams.set('provider', providerFilter);
    if (dateRangeFilter !== 'ALL') queryParams.set('dateRange', dateRangeFilter);
    if (currencyFilter !== 'all') queryParams.set('currency', currencyFilter);
    if (statusFilter !== 'ALL') queryParams.set('status', statusFilter);
    if (searchQuery.trim()) queryParams.set('search', searchQuery.trim());

    Promise.all([
      authFetch(`/api/finance/reconciliation/stats?${queryParams.toString()}`).then((r) => r.json()),
      authFetch(`/api/finance/reconciliation/transactions?${queryParams.toString()}`).then((r) => r.json()),
    ])
      .then(([statsRes, txRes]) => {
        if (statsRes.success && statsRes.metrics) {
          setMetrics(statsRes.metrics);
        }
        if (txRes.success && Array.isArray(txRes.transactions)) {
          setTransactions(txRes.transactions);
        }
      })
      .catch((err) => {
        console.error('Failed to load reconciliation data:', err);
        onToast('Failed to load financial reconciliation data.');
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [providerFilter, dateRangeFilter, currencyFilter, statusFilter]);

  // Handle Search submit / debounce
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  // Run automated reconciliation scan
  const handleRunReconciliation = async () => {
    setIsScanning(true);
    try {
      const res = await authFetch('/api/finance/reconciliation/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      const data = await res.json();
      if (data.success) {
        onToast(data.message || 'Automated reconciliation completed.');
        loadData();
      } else {
        onToast(`Reconciliation error: ${data.error}`);
      }
    } catch (err: any) {
      onToast(`Failed to run reconciliation: ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  // Open Investigation Modal
  const handleInvestigate = async (reference: string) => {
    setInvestigatingRef(reference);
    setIsInvestigatingLoading(true);
    setAdminNotes('');
    setCorrectedAmount('');

    try {
      const res = await authFetch(`/api/finance/reconciliation/investigate/${reference}`);
      const data = await res.json();
      if (data.success && data.report) {
        setInvestigationData(data.report);
        setCorrectedAmount(String(data.report.discrepancyDiagnosis.receivedAmount || data.report.transaction.amount));
      } else {
        onToast(`Error loading investigation: ${data.error}`);
        setInvestigatingRef(null);
      }
    } catch (err: any) {
      onToast(`Investigation failed: ${err.message}`);
      setInvestigatingRef(null);
    } finally {
      setIsInvestigatingLoading(false);
    }
  };

  // Submit Resolution for Unmatched Transaction
  const handleResolveUnmatched = async () => {
    if (!investigatingRef || !adminNotes.trim()) {
      onToast('Please enter an authoritative admin investigation note.');
      return;
    }

    setIsResolving(true);
    try {
      const res = await authFetch('/api/finance/reconciliation/resolve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reference: investigatingRef,
          action: resolutionAction,
          adminNotes: adminNotes.trim(),
          correctedAmount: correctedAmount ? Number(correctedAmount) : undefined,
          authorizedBy: 'Alex Mwangi (Lead Finance Architect)',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast(data.message || 'Transaction resolved and balanced in ledger.');
        setInvestigatingRef(null);
        setInvestigationData(null);
        loadData();
      } else {
        onToast(`Resolution error: ${data.error || data.message}`);
      }
    } catch (err: any) {
      onToast(`Failed to resolve transaction: ${err.message}`);
    } finally {
      setIsResolving(false);
    }
  };

  // Export auditable reconciliation report
  const handleExportAuditReport = () => {
    const csvHeader = 'Internal Reference,Provider,Provider Ref,Purpose,Amount,Currency,Customer,Status,Created At,Verified At\n';
    const csvRows = transactions.map((t) =>
      `"${t.reference}","${t.provider}","${t.provider_reference || ''}","${t.purpose}",${t.amount},"${t.currency}","${t.customer_name}","${t.status}","${t.created_at}","${t.verified_at || ''}"`
    ).join('\n');

    const blob = new Blob([csvHeader + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `roomee-reconciliation-report-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onToast('Exported auditable reconciliation report (CSV)');
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Automated Lifecycle Trigger */}
      <div className="roomee-glass-panel p-5 sm:p-6 rounded-3xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Financial Reconciliation Engine
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Authoritative payment lifecycle independent of checkout UI. Automatically sweeps pending STK pushes, validates callback authenticity, deduplicates repeated webhooks, and maintains double-entry balanced ledger entries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <button
              onClick={handleExportAuditReport}
              className="px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit CSV</span>
            </button>

            <button
              onClick={handleRunReconciliation}
              disabled={isScanning}
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Sweeping Rails…' : 'Run Reconciliation Scan'}</span>
            </button>
          </div>
        </div>

        {/* Ledger Integrity Assurance Callout */}
        <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5 text-[#16A34A] dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Double-Entry Safe: Zero frontend ledger editing permitted. All reconciliations post balanced debit/credit records.</span>
          </div>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            Last Sweep: {metrics?.lastReconciledAt ? new Date(metrics.lastReconciledAt).toLocaleTimeString() : 'Just now'}
          </span>
        </div>
      </div>

      {/* 2. Primary 6 Stat Cards (Total, Successful, Pending, Failed, Unmatched, Refunded) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Metric 1: Total Transactions */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-md'
              : 'roomee-glass-card hover:border-[#14B8A6]/50 text-slate-800 dark:text-slate-100'
          }`}
        >
          <span className="text-[10px] font-mono font-bold uppercase opacity-75 block">Total Transactions</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.totalTransactions || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.totalVolume || 0).toLocaleString()}
          </span>
        </div>

        {/* Metric 2: Successful */}
        <div
          onClick={() => setStatusFilter('SUCCESS')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === 'SUCCESS'
              ? 'bg-[#16A34A] text-white border-[#16A34A] shadow-md'
              : 'roomee-glass-card hover:border-emerald-500/50 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <span className="text-[10px] font-mono font-bold uppercase opacity-80 block">Successful</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.successful.count || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.successful.volume || 0).toLocaleString()}
          </span>
        </div>

        {/* Metric 3: Pending */}
        <div
          onClick={() => setStatusFilter('PENDING')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === 'PENDING'
              ? 'bg-[#F59E0B] text-white border-[#F59E0B] shadow-md'
              : 'roomee-glass-card hover:border-amber-500/50 text-amber-700 dark:text-amber-400'
          }`}
        >
          <span className="text-[10px] font-mono font-bold uppercase opacity-80 block">Pending</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.pending.count || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.pending.volume || 0).toLocaleString()}
          </span>
        </div>

        {/* Metric 4: Failed */}
        <div
          onClick={() => setStatusFilter('FAILED')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === 'FAILED'
              ? 'bg-[#DC2626] text-white border-[#DC2626] shadow-md'
              : 'roomee-glass-card hover:border-rose-500/50 text-rose-700 dark:text-rose-400'
          }`}
        >
          <span className="text-[10px] font-mono font-bold uppercase opacity-80 block">Failed</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.failed.count || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.failed.volume || 0).toLocaleString()}
          </span>
        </div>

        {/* Metric 5: Unmatched (High Attention) */}
        <div
          onClick={() => setStatusFilter('UNMATCHED')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer relative overflow-hidden ${
            statusFilter === 'UNMATCHED'
              ? 'bg-purple-700 text-white border-purple-700 shadow-md'
              : 'roomee-glass-card border-purple-300/60 dark:border-purple-500/30 hover:border-purple-500 text-purple-700 dark:text-purple-300'
          }`}
        >
          {(metrics?.unmatched.count || 0) > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#DC2626]" />
          )}
          <span className="text-[10px] font-mono font-bold uppercase opacity-80 block">Unmatched</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.unmatched.count || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.unmatched.volume || 0).toLocaleString()}
          </span>
        </div>

        {/* Metric 6: Refunded */}
        <div
          onClick={() => setStatusFilter('REFUNDED')}
          className={`p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === 'REFUNDED'
              ? 'bg-sky-600 text-white border-sky-600 shadow-md'
              : 'roomee-glass-card hover:border-sky-500/50 text-sky-700 dark:text-sky-400'
          }`}
        >
          <span className="text-[10px] font-mono font-bold uppercase opacity-80 block">Refunded</span>
          <div className="text-xl font-bold font-mono tabular-nums mt-1">
            {metrics?.refunded.count || 0}
          </div>
          <span className="text-[10px] opacity-80 font-mono tabular-nums mt-0.5 block truncate">
            KSh {(metrics?.refunded.volume || 0).toLocaleString()}
          </span>
        </div>
      </div>

      {/* 3. Filter Controls Toolbar */}
      <div className="roomee-glass-panel p-4 rounded-3xl flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Left Filters Group */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Provider Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">Provider:</span>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value as any)}
              className="roomee-glass-input px-2.5 py-1.5 rounded-xl font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="all">All Providers</option>
              <option value="mpesa">Safaricom M-Pesa</option>
              <option value="paystack">Paystack Engine</option>
              <option value="dpopay">DPO Pay by Network</option>
            </select>
          </div>

          {/* Date Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">Date:</span>
            <select
              value={dateRangeFilter}
              onChange={(e) => setDateRangeFilter(e.target.value as any)}
              className="roomee-glass-input px-2.5 py-1.5 rounded-xl font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="ALL">All Time</option>
              <option value="TODAY">Today (24h)</option>
              <option value="7D">Last 7 Days</option>
              <option value="30D">This Month (30d)</option>
            </select>
          </div>

          {/* Currency Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">Currency:</span>
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value as any)}
              className="roomee-glass-input px-2.5 py-1.5 rounded-xl font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="all">All Currencies</option>
              <option value="KES">KES (Kenya Shilling)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="roomee-glass-input px-2.5 py-1.5 rounded-xl font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUCCESS">Successful</option>
              <option value="PENDING">Pending Verification</option>
              <option value="FAILED">Failed</option>
              <option value="UNMATCHED">Unmatched (Action Needed)</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>
        </div>

        {/* Right: Search Box */}
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ref, provider token, name..."
            className="roomee-glass-input w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </form>
      </div>

      {/* 4. Discrepancy Alert Banner if Unmatched transactions exist */}
      {(metrics?.unmatched.count || 0) > 0 && (
        <div className="roomee-glass-panel p-4 border border-purple-500/30 bg-purple-500/10 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <span className="font-bold text-purple-950 dark:text-purple-100 text-sm block tabular-nums">
                {metrics?.unmatched.count} Unmatched Settlement Discrepanc{metrics?.unmatched.count === 1 ? 'y' : 'ies'} Detected
              </span>
              <p className="text-purple-800 dark:text-purple-300 text-[11px] leading-relaxed">
                Inbound payments arrived with amount variances, unlinked reservation references, or delayed timeouts. Authorized finance staff must investigate and authorize balanced ledger matching or refund reversals.
              </p>
            </div>
          </div>

          <button
            onClick={() => setStatusFilter('UNMATCHED')}
            className="px-4 py-2 bg-purple-700 hover:bg-purple-600 text-white font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            Review Unmatched Only
          </button>
        </div>
      )}

      {/* 5. Authoritative Transactions Reconciliation Table */}
      <div className="roomee-glass-panel rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              Reconciled Payment Records
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              ({transactions.length} records found)
            </span>
          </div>

          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Immutable Audit Trail Active
          </span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 font-mono text-xs space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#14B8A6]" />
            <p>Retrieving ledger entries and payment provider settlements…</p>
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-16 text-center text-slate-500 dark:text-slate-400 font-mono text-xs">
            No transactions match the selected filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Internal Reference</th>
                  <th className="py-3 px-4">Provider & Token</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Customer Details</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {transactions.map((tx) => {
                  const isUnmatched = tx.status === 'UNMATCHED';
                  const isPending = ['PENDING', 'INITIATED', 'PROCESSING'].includes(tx.status);

                  return (
                    <tr
                      key={tx.id || tx.reference}
                      className={`hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors ${
                        isUnmatched ? 'bg-purple-500/10' : ''
                      }`}
                    >
                      {/* 1. Internal Reference */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {tx.reference}
                      </td>

                      {/* 2. Provider & Token */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                              tx.provider === 'mpesa'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : tx.provider === 'paystack'
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                            }`}
                          >
                            {tx.provider}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 block truncate max-w-[140px] mt-0.5">
                          {tx.provider_reference || 'Awaiting Token'}
                        </span>
                      </td>

                      {/* 3. Purpose */}
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100/80 dark:bg-white/10 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {tx.purpose}
                        </span>
                      </td>

                      {/* 4. Customer */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                          {tx.customer_name}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block">
                          {tx.customer_phone || tx.customer_email || 'N/A'}
                        </span>
                      </td>

                      {/* 5. Amount */}
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {tx.currency} {tx.amount.toLocaleString()}
                      </td>

                      {/* 6. Date */}
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(tx.created_at).toLocaleDateString()}
                        <span className="block text-[10px] text-slate-400">
                          {new Date(tx.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      {/* 7. Status Badge */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                            tx.status === 'SUCCESS'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                              : tx.status === 'PENDING'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                              : tx.status === 'UNMATCHED'
                              ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30'
                              : tx.status === 'REFUNDED'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              tx.status === 'SUCCESS'
                                ? 'bg-[#16A34A]'
                                : tx.status === 'PENDING'
                                ? 'bg-[#F59E0B]'
                                : tx.status === 'UNMATCHED'
                                ? 'bg-purple-500'
                                : tx.status === 'REFUNDED'
                                ? 'bg-sky-500'
                                : 'bg-[#DC2626]'
                            }`}
                          />
                          <span>{tx.status}</span>
                        </span>
                      </td>

                      {/* 8. Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isUnmatched ? (
                          <button
                            type="button"
                            onClick={() => handleInvestigate(tx.reference)}
                            className="px-3 py-1 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
                          >
                            Investigate
                          </button>
                        ) : isPending ? (
                          <button
                            type="button"
                            onClick={() => handleInvestigate(tx.reference)}
                            className="px-2.5 py-1 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-white font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            Verify Rail
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleInvestigate(tx.reference)}
                            className="px-2.5 py-1 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-white/5 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Inspect
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. INVESTIGATION & RESOLUTION MODAL FOR UNMATCHED TRANSACTIONS */}
      {investigatingRef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-md animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-2xl rounded-3xl p-6 space-y-5 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-600 dark:text-purple-300 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Forensic Investigation — {investigatingRef}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Authoritative reconciliation verification and ledger resolution
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setInvestigatingRef(null);
                  setInvestigationData(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
              {isInvestigatingLoading ? (
                <div className="p-10 text-center text-slate-500 dark:text-slate-400 font-mono space-y-2">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-[#14B8A6]" />
                  <p>Loading forensic payment attempts and callback events…</p>
                </div>
              ) : investigationData ? (
                <>
                  {/* Diagnosis Alert Box */}
                  <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-purple-950 dark:text-purple-100 text-xs">
                        {investigationData.discrepancyDiagnosis.title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-800 dark:text-purple-200 font-mono text-[10px] font-bold">
                        {investigationData.discrepancyDiagnosis.type}
                      </span>
                    </div>
                    <p className="text-purple-900 dark:text-purple-200 text-[11px] leading-relaxed">
                      {investigationData.discrepancyDiagnosis.description}
                    </p>
                    <div className="pt-1 text-[11px] text-purple-700 dark:text-purple-300">
                      <strong>Recommended Protocol:</strong> {investigationData.discrepancyDiagnosis.recommendedAction}
                    </div>
                  </div>

                  {/* Transaction Metadata Grid */}
                  <div className="roomee-glass-card grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl font-mono text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">PAYMENT PROVIDER</span>
                      <span className="font-bold uppercase text-slate-900 dark:text-slate-100">
                        {investigationData.transaction.provider}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">PROVIDER REFERENCE</span>
                      <span className="font-bold text-[#0F766E] dark:text-[#14B8A6]">
                        {investigationData.transaction.provider_reference || 'None (Unlinked)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">CUSTOMER / PAYER</span>
                      <span className="text-slate-800 dark:text-slate-200 font-sans font-semibold">
                        {investigationData.transaction.customer_name} ({investigationData.transaction.customer_phone})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">PAYMENT PURPOSE</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {investigationData.transaction.purpose}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">EXPECTED INVOICE AMOUNT</span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {investigationData.discrepancyDiagnosis.expectedCurrency} {investigationData.discrepancyDiagnosis.expectedAmount.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block text-[10px]">RECEIVED SETTLED AMOUNT</span>
                      <span className="font-bold tabular-nums text-[#DC2626] dark:text-rose-400">
                        {investigationData.discrepancyDiagnosis.receivedCurrency} {investigationData.discrepancyDiagnosis.receivedAmount.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Payment Attempt & Inbound Callback Logs */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                      Raw Provider Event Payloads & Attempts
                    </span>
                    <div className="p-3 bg-slate-100/80 dark:bg-[#0B1220] rounded-xl border border-slate-200/80 dark:border-white/10 font-mono text-[10px] text-slate-700 dark:text-slate-300 max-h-36 overflow-y-auto space-y-1">
                      {investigationData.events.length > 0 ? (
                        investigationData.events.map((e, idx) => (
                          <div key={idx} className="pb-1 border-b border-slate-200/70 dark:border-white/10">
                            <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">{e.event_type}</span> •{' '}
                            <span className="tabular-nums">{new Date(e.created_at).toLocaleTimeString()}</span>:
                            <div className="truncate">{e.event_payload}</div>
                          </div>
                        ))
                      ) : (
                        <span className="text-slate-400 italic">No inbound webhook events recorded for this reference.</span>
                      )}
                    </div>
                  </div>

                  {/* Authoritative Resolution Controls */}
                  <div className="roomee-glass-card p-4 rounded-2xl space-y-3">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      Execute Authoritative Ledger Resolution
                    </span>

                    {/* Action Selector */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setResolutionAction('MANUAL_MATCH')}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          resolutionAction === 'MANUAL_MATCH'
                            ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                            : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Manual Match
                      </button>

                      <button
                        type="button"
                        onClick={() => setResolutionAction('FORCE_REFUND')}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          resolutionAction === 'FORCE_REFUND'
                            ? 'bg-[#DC2626] text-white border-[#DC2626] shadow-xs'
                            : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Force Refund
                      </button>

                      <button
                        type="button"
                        onClick={() => setResolutionAction('WRITE_OFF')}
                        className={`p-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          resolutionAction === 'WRITE_OFF'
                            ? 'bg-[#101B2D] text-white border-[#14B8A6]/40 shadow-xs'
                            : 'bg-white/60 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Variance Write-Off
                      </button>
                    </div>

                    {/* Settled Amount Input (if manual match) */}
                    {resolutionAction === 'MANUAL_MATCH' && (
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Settlement Amount to Credit (KES)
                        </label>
                        <input
                          type="number"
                          value={correctedAmount}
                          onChange={(e) => setCorrectedAmount(e.target.value)}
                          className="roomee-glass-input w-full p-2.5 rounded-xl font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}

                    {/* Mandatory Admin Investigation Note */}
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                        Authoritative Investigation Audit Note <span className="text-[#DC2626]">*</span>
                      </label>
                      <textarea
                        rows={2}
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        placeholder="e.g., Verified bank statement. Partial rent payment of KSh 15,000 accepted; tenant agreed to clear KSh 3,000 variance by Friday."
                        className="roomee-glass-input w-full p-2.5 rounded-xl text-xs text-slate-900 dark:text-slate-100"
                        required
                      />
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/80 dark:border-white/10 shrink-0">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                Authorized by: Alex Mwangi (Lead Finance Architect)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInvestigatingRef(null);
                    setInvestigationData(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-white/5 cursor-pointer transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={isResolving || !adminNotes.trim()}
                  onClick={handleResolveUnmatched}
                  className="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isResolving ? 'Balancing Ledger…' : 'Execute Resolution'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

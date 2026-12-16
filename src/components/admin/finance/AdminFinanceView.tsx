import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  TrendingUp,
  CreditCard,
  Building,
  RotateCcw,
  Receipt,
  FileCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Download,
  Filter,
  Check,
  ArrowUpRight,
  ShieldCheck,
  Layers,
  ArrowRight,
  Lock,
  Printer,
  X,
  FileText,
  Calendar,
  ChevronDown,
  Sliders,
  Eye,
  Send,
  Clock,
  AlertTriangle,
  Plus,
  Users
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { PaymentGatewaysConfig } from '../settings/PaymentGatewaysConfig.tsx';
import { FinancialReconciliationCenter } from './FinancialReconciliationCenter.tsx';
import { AdminPaymentRoutingView } from './AdminPaymentRoutingView.tsx';
import { AdminDashboardAnalyticsSection } from '../AdminDashboardAnalyticsSection.tsx';
import { AdminRecentTransactionsSubmodule } from './AdminRecentTransactionsSubmodule.tsx';
import { AdminAuditTrailTab } from './AdminAuditTrailTab.tsx';
import { TransactionStatusPill } from '../../ui/TransactionStatusPill.tsx';
import {
  AdminControlCenterStore,
  AdminKPIs,
  AdminPropertyUnit,
  AdminSidebarSection,
} from '../../../data/adminControlCenterDb.ts';
import { authFetch } from '../../../services/authClient.ts';

interface AdminFinanceViewProps {
  initialTab?: FinanceTab;
  kpis?: AdminKPIs;
  units?: AdminPropertyUnit[];
  onNavigate?: (section: AdminSidebarSection, subcat?: string) => void;
  onToast: (msg: string) => void;
}

export type FinanceTab =
  | 'analytics'
  | 'transactions'
  | 'recent_transactions'
  | 'gateways'
  | 'invoices'
  | 'rent_collection'
  | 'refunds'
  | 'payouts'
  | 'payment_routing'
  | 'reconciliation'
  | 'audit_trail'
  | 'reports';

interface FilterState {
  datePreset: 'all' | 'today' | 'week' | 'month' | 'last30' | 'custom';
  startDate: string;
  endDate: string;
  provider: string;
  currency: string;
  purpose: string;
  status: string;
  search: string;
}

export const AdminFinanceView: React.FC<AdminFinanceViewProps> = ({
  initialTab,
  kpis,
  units,
  onNavigate,
  onToast,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<FinanceTab>(initialTab || 'transactions');
  const [showLiveCharts, setShowLiveCharts] = useState<boolean>(true);
  const resolvedKpis = kpis ?? AdminControlCenterStore.getKPIs();
  const resolvedUnits = units ?? AdminControlCenterStore.getUnits();

  // Filters state
  const [filters, setFilters] = useState<FilterState>({
    datePreset: 'all',
    startDate: '',
    endDate: '',
    provider: 'all',
    currency: 'all',
    purpose: 'all',
    status: 'all',
    search: '',
  });

  const [showFilterDrawer, setShowFilterDrawer] = useState<boolean>(false);

  // Overview metrics & data lists from backend
  const [overview, setOverview] = useState<any | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [reportData, setReportData] = useState<any | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('monthly');
  const [reportStartDate, setReportStartDate] = useState<string>('2026-11-01');
  const [reportEndDate, setReportEndDate] = useState<string>('2026-11-14');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Modals state
  const [refundTargetTx, setRefundTargetTx] = useState<any | null>(null);
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState<string>('Duplicate payment requested by customer');

  const [showNewPayoutModal, setShowNewPayoutModal] = useState<boolean>(false);
  const [payoutRecipient, setPayoutRecipient] = useState<string>('Peter Mwangi (Sunrise Properties Ltd)');
  const [payoutRecipientId, setPayoutRecipientId] = useState<string>('landlord_peter');
  const [payoutType, setPayoutType] = useState<'LANDLORD' | 'HOST' | 'AGENCY' | 'HUNTER'>('LANDLORD');
  const [payoutAmount, setPayoutAmount] = useState<number>(18000);
  const [payoutCurrency, setPayoutCurrency] = useState<string>('KES');
  const [payoutPhone, setPayoutPhone] = useState<string>('+254711223344');
  const [payoutBank, setPayoutBank] = useState<string>('Equity Bank');
  const [payoutAccount, setPayoutAccount] = useState<string>('011029384721');
  const [payoutProvider, setPayoutProvider] = useState<'mpesa_b2c' | 'bank_transfer' | 'paystack_payout'>('mpesa_b2c');
  const [payoutSourceTxRef, setPayoutSourceTxRef] = useState<string>('');
  const [payoutProviderConfirmed, setPayoutProviderConfirmed] = useState<boolean>(false);
  const [payoutErrorBanner, setPayoutErrorBanner] = useState<string | null>(null);
  const [eligibleQueue, setEligibleQueue] = useState<{
    eligibleTransactions: any[];
    failedPayouts: any[];
    processingPayouts: any[];
    unmatchedTransactions: any[];
  }>({ eligibleTransactions: [], failedPayouts: [], processingPayouts: [], unmatchedTransactions: [] });

  // Build query string based on filters
  const buildQueryParams = (customFilters?: Partial<FilterState>) => {
    const f = { ...filters, ...customFilters };
    const params = new URLSearchParams();

    if (f.provider && f.provider !== 'all') params.set('provider', f.provider);
    if (f.currency && f.currency !== 'all') params.set('currency', f.currency);
    if (f.purpose && f.purpose !== 'all') params.set('purpose', f.purpose);
    if (f.status && f.status !== 'all') params.set('status', f.status);
    if (f.search) params.set('search', f.search);

    // Compute date ranges
    const now = new Date();
    if (f.datePreset === 'today') {
      const todayStr = now.toISOString().split('T')[0];
      params.set('startDate', `${todayStr}T00:00:00.000Z`);
      params.set('endDate', `${todayStr}T23:59:59.999Z`);
    } else if (f.datePreset === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 86400000);
      params.set('startDate', weekAgo.toISOString());
    } else if (f.datePreset === 'month') {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      params.set('startDate', monthStart.toISOString());
    } else if (f.datePreset === 'last30') {
      const thirtyAgo = new Date(now.getTime() - 30 * 86400000);
      params.set('startDate', thirtyAgo.toISOString());
    } else if (f.datePreset === 'custom') {
      if (f.startDate) params.set('startDate', f.startDate);
      if (f.endDate) params.set('endDate', f.endDate);
    }

    return params.toString();
  };

  // Fetch data from backend records
  const loadFinanceData = (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    const q = buildQueryParams();
    const reportParams = new URLSearchParams({ period: reportPeriod });
    if (reportPeriod === 'custom') {
      if (reportStartDate) reportParams.set('startDate', reportStartDate);
      if (reportEndDate) reportParams.set('endDate', reportEndDate);
    }

    Promise.all([
      authFetch(`/api/finance/overview?${q}`).then((r) => r.json()),
      authFetch(`/api/finance/transactions?${q}`).then((r) => r.json()),
      authFetch('/api/finance/invoices').then((r) => r.json()),
      authFetch('/api/finance/payouts').then((r) => r.json()),
      authFetch('/api/finance/payouts/eligible').then((r) => r.json()),
      authFetch('/api/finance/refunds').then((r) => r.json()),
      authFetch(`/api/finance/reports?${reportParams.toString()}`).then((r) => r.json()),
    ])
      .then(([ovRes, txRes, invRes, poRes, elRes, refRes, repRes]) => {
        if (ovRes.success) setOverview(ovRes.overview);
        if (txRes.success) setTransactions(txRes.transactions);
        if (invRes.success) setInvoices(invRes.invoices);
        if (poRes.success) setPayouts(poRes.payouts);
        if (elRes.success) {
          setEligibleQueue({
            eligibleTransactions: elRes.eligibleTransactions || [],
            failedPayouts: elRes.failedPayouts || [],
            processingPayouts: elRes.processingPayouts || [],
            unmatchedTransactions: elRes.unmatchedTransactions || [],
          });
        }
        if (refRes.success) setRefunds(refRes.refunds);
        if (repRes.success) setReportData(repRes.report);
      })
      .catch((err) => {
        console.error('Error fetching backend finance data:', err);
        onToast('Failed to load live finance records.');
      })
      .finally(() => {
        setIsLoading(false);
        setIsRefreshing(false);
      });
  };

  useEffect(() => {
    loadFinanceData();
  }, [filters, reportPeriod, reportStartDate, reportEndDate]);

  // Execute Refund
  const handleExecuteRefund = async () => {
    if (!refundTargetTx) return;
    try {
      const res = await authFetch('/api/finance/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          transactionReference: refundTargetTx.reference,
          amount: Number(refundAmount),
          reason: refundReason,
          authorizedBy: 'FINANCE_ADMIN_ALEX',
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`Refund authorized: ${data.message}`);
        setRefundTargetTx(null);
        loadFinanceData(true);
      } else {
        onToast(`Refund failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast(`Refund failed: ${err.message}`);
    }
  };

  // Create Payout
  const handleCreatePayout = async () => {
    setPayoutErrorBanner(null);
    try {
      const res = await authFetch('/api/finance/payouts/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipientName: payoutRecipient,
          recipientId: payoutRecipientId,
          recipientType: payoutType,
          amount: Number(payoutAmount),
          currency: payoutCurrency,
          phone: payoutPhone,
          bank: payoutBank,
          account: payoutAccount,
          provider: payoutProvider,
          sourceTransactionRef: payoutSourceTxRef || undefined,
          providerConfirmed: payoutProviderConfirmed,
          idempotencyKey: `po_${payoutSourceTxRef || payoutRecipientId}_${payoutAmount}_${Date.now()}`,
          purpose:
            payoutType === 'HOST'
              ? 'VIEWING_COMMISSION'
              : payoutType === 'AGENCY'
              ? 'AGENCY_SETTLEMENT'
              : payoutType === 'HUNTER'
              ? 'HUNTER_REIMBURSEMENT'
              : 'RENT_DISBURSEMENT',
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(data.message || 'Payout disbursement initiated.');
        setShowNewPayoutModal(false);
        setPayoutSourceTxRef('');
        loadFinanceData(true);
      } else {
        setPayoutErrorBanner(data.error || 'Payout failed');
        onToast(`Payout blocked: ${data.error}`);
      }
    } catch (err: any) {
      setPayoutErrorBanner(err.message);
      onToast(`Payout error: ${err.message}`);
    }
  };

  const handleConfirmPayoutOutcome = async (payoutId: string, outcome: 'COMPLETED' | 'FAILED') => {
    try {
      const res = await authFetch(`/api/finance/payouts/${payoutId}/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          outcome,
          providerReference: outcome === 'COMPLETED' ? `B2C-CONF-${Date.now()}` : undefined,
          failureReason: outcome === 'FAILED' ? 'Disbursement rail declined settlement; ready for investigation/retry.' : undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast(`Payout ${data.payout.reference} updated to ${outcome}.`);
        loadFinanceData(true);
      } else {
        onToast(data.error || 'Unable to confirm payout.');
      }
    } catch (err: any) {
      onToast(err.message);
    }
  };

  // Trigger CSV export (iframe-safe blob download, no window.open)
  const handleExportCSV = async (type: 'transactions' | 'reports' | 'payouts' | 'invoices' | 'refunds') => {
    try {
      const params = new URLSearchParams(buildQueryParams());
      params.set('type', type);
      if (type === 'reports') {
        params.set('period', reportPeriod);
        if (reportPeriod === 'custom') {
          if (reportStartDate) params.set('startDate', reportStartDate);
          if (reportEndDate) params.set('endDate', reportEndDate);
        }
      }
      const downloadUrl = `/api/finance/export?${params.toString()}`;
      const res = await authFetch(downloadUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const csvBlob = await res.blob();
      const blobUrl = URL.createObjectURL(csvBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `roomee-${type}-export.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      onToast(`Downloaded Roomee ${type} CSV export.`);
    } catch (err: any) {
      onToast(`Export failed: ${err.message}`);
    }
  };

  // Trigger Print/PDF
  const handlePrintReport = () => {
    window.print();
  };

  // Reset Filters
  const handleResetFilters = () => {
    setFilters({
      datePreset: 'all',
      startDate: '',
      endDate: '',
      provider: 'all',
      currency: 'all',
      purpose: 'all',
      status: 'all',
      search: '',
    });
    onToast('Finance filters reset to default.');
  };

  // Formatting helpers
  const isUsdDisplay = overview?.displayCurrency === 'USD' || filters.currency === 'USD';
  const formatKSh = (num: number | undefined) => {
    const prefix = isUsdDisplay ? '$' : 'KSh ';
    if (num === undefined || isNaN(num)) return `${prefix}0`;
    return `${prefix}${num.toLocaleString()}`;
  };

  return (
    <div className="space-y-6 font-sans">
      {/* 1. Header with Live Status & Sync */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 sm:p-6 border border-white/10 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
            <span className="text-[10px] font-mono font-bold tracking-widest text-[#14B8A6] uppercase bg-[#14B8A6]/15 px-2.5 py-0.5 rounded-full border border-[#14B8A6]/30">
              Double-Entry Clearing Ledger Active
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-1.5">
            Roomee Finance Dashboard
          </h1>
          <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
            Authoritative Gross Payment Volume (GPV), platform revenue realization, multi-rail settlement clearing, and automated rent escrow dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              handleExportCSV(
                activeTab === 'reports'
                  ? 'reports'
                  : activeTab === 'payouts'
                  ? 'payouts'
                  : activeTab === 'invoices'
                  ? 'invoices'
                  : activeTab === 'refunds'
                  ? 'refunds'
                  : 'transactions'
              )
            }
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-white/15"
          >
            <Download className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => loadFinanceData(true)}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm disabled:opacity-50 border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Re-Syncing...' : 'Sync Records'}</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          OVERVIEW METRICS (8 REQUIRED METRICS)
          ======================================================== */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
              Consolidated Overview Metrics
            </h2>
            <span className="text-[10px] font-bold text-[#16A34A] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">
              ● Derived from backend records
            </span>
          </div>

          <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {overview?.totalTransactions ?? 0} total records
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {/* 1. Gross Payment Volume */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Gross Vol (GPV)</span>
              <DollarSign className="w-3.5 h-3.5 text-[#16A34A]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {formatKSh(overview?.grossPaymentVolume)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              Total marketplace flow
            </span>
          </div>

          {/* 2. Platform Revenue */}
          <div className="roomee-glass-card p-3.5 rounded-2xl border-[#0F766E]/40 dark:border-[#14B8A6]/40 bg-teal-50/70 dark:bg-[#0F766E]/20 space-y-1">
            <div className="flex items-center justify-between text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-bold uppercase tracking-wider">
              <span>Platform Revenue</span>
              <TrendingUp className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-[#115E59] dark:text-white truncate">
              {formatKSh(overview?.platformRevenue)}
            </div>
            <span className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] block font-semibold truncate" title="Excludes landlord rent principal">
              Roomee fee earnings
            </span>
          </div>

          {/* 3. Rent Collected */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Rent Collected</span>
              <Building className="w-3.5 h-3.5 text-[#14B8A6]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {formatKSh(overview?.rentCollected)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              Landlord rent escrow
            </span>
          </div>

          {/* 4. Reservation Fees */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Reservation Fees</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6] truncate">
              {formatKSh(overview?.reservationFees)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              100% Roomee revenue
            </span>
          </div>

          {/* 5. Subscription Revenue */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Subscriptions</span>
              <Receipt className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="text-lg font-bold tabular-nums text-sky-700 dark:text-sky-300 truncate">
              {formatKSh(overview?.subscriptionRevenue)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              Landlords &amp; Agencies
            </span>
          </div>

          {/* 6. Refunds */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Refunds</span>
              <RotateCcw className="w-3.5 h-3.5 text-[#DC2626]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-[#DC2626] dark:text-rose-400 truncate">
              {formatKSh(overview?.totalRefunds)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              Settled refunds
            </span>
          </div>

          {/* 7. Pending Settlements */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Pending Settle</span>
              <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-[#F59E0B] dark:text-amber-300 truncate">
              {formatKSh(overview?.pendingSettlements)}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
              Awaiting payout batch
            </span>
          </div>

          {/* 8. Failed Transactions */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider">
              <span>Failed Txs</span>
              <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
            </div>
            <div className="text-lg font-bold tabular-nums text-[#DC2626] dark:text-rose-400 truncate">
              {overview?.failedTransactions ?? 0}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate tabular-nums">
              {formatKSh(overview?.failedVolume)}
            </span>
          </div>
        </div>

        {/* Clear Platform Revenue Distinction Banner */}
        <div className="mt-3 p-3.5 rounded-2xl roomee-glass-panel border-teal-200/70 dark:border-[#14B8A6]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-teal-900 dark:text-slate-200">
            <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
            <span className="tabular-nums">
              <strong>Accounting Rule Enforced:</strong> Gross Rent Collected ({formatKSh(overview?.rentCollected)}) is held in clearing for landlords ({formatKSh(overview?.landlordDisbursable)} disbursable principal). Only Roomee&apos;s earned 2.5% convenience fee ({formatKSh(Math.round((overview?.rentCollected || 0) * 0.025))}) plus 100% reservation &amp; subscription fees is recognized as Roomee revenue.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeTab !== 'analytics' && (
              <button
                type="button"
                onClick={() => setShowLiveCharts((prev) => !prev)}
                className="text-xs font-medium text-[#0F766E] dark:text-[#14B8A6] bg-white/80 dark:bg-white/10 px-3 py-1 rounded-lg border border-teal-200/70 dark:border-[#14B8A6]/30 hover:border-[#0F766E] transition-colors cursor-pointer"
              >
                {showLiveCharts ? 'Hide Recharts Analytics' : 'Show Recharts Analytics'}
              </button>
            )}
            <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6] bg-white/80 dark:bg-white/10 px-2.5 py-1 rounded-lg border border-teal-200/70 dark:border-[#14B8A6]/30">
              GAAP / IFRS 15
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================
          RECHARTS FINANCE MODULE
          ======================================================== */}
      {showLiveCharts && activeTab !== 'analytics' && (
        <AdminDashboardAnalyticsSection
          kpis={resolvedKpis}
          units={resolvedUnits}
          onNavigate={onNavigate}
        />
      )}

      {/* ========================================================
          MULTI-COLUMN FILTERS BAR
          ======================================================== */}
      <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search reference, phone, customer name, purpose..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-9 pr-3 py-2 roomee-glass-input rounded-xl text-xs"
            />
          </div>

          {/* Quick Filter Selectors */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <select
              value={filters.provider}
              onChange={(e) => setFilters({ ...filters, provider: e.target.value })}
              aria-label="Filter by payment provider"
              className="px-3 py-2 roomee-glass-input rounded-xl font-medium cursor-pointer"
            >
              <option value="all">All Providers</option>
              <option value="mpesa">Safaricom M-Pesa</option>
              <option value="paystack">Paystack</option>
              <option value="dpopay">DPO Pay</option>
              <option value="stripe">Stripe</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="airtel">Airtel Money</option>
            </select>

            <select
              value={filters.currency}
              onChange={(e) => setFilters({ ...filters, currency: e.target.value })}
              aria-label="Filter by currency"
              className="px-3 py-2 roomee-glass-input rounded-xl font-medium cursor-pointer"
            >
              <option value="all">All Currencies</option>
              <option value="KES">KES (Kenyan Shilling)</option>
              <option value="USD">USD (US Dollar)</option>
            </select>

            <select
              value={filters.purpose}
              onChange={(e) => setFilters({ ...filters, purpose: e.target.value })}
              aria-label="Filter by payment purpose"
              className="px-3 py-2 roomee-glass-input rounded-xl font-medium cursor-pointer"
            >
              <option value="all">All Payment Types</option>
              <option value="RENT">Monthly Rent</option>
              <option value="RESERVATION">Reservation Fee</option>
              <option value="SUBSCRIPTION">SaaS Subscription</option>
              <option value="FEATURED_LISTING">Featured Listing / Promotion</option>
              <option value="VIEWING_FEE">Viewing Fee</option>
              <option value="REFUND">Refund</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              aria-label="Filter by payment status"
              className="px-3 py-2 roomee-glass-input rounded-xl font-medium cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="SUCCESSFUL">SUCCESSFUL</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
              <option value="REFUNDED">REFUNDED</option>
              <option value="SETTLED">SETTLED</option>
            </select>

            {/* Date Preset Buttons */}
            <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-1 rounded-xl">
              {(['all', 'today', 'week', 'month', 'last30', 'custom'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFilters({ ...filters, datePreset: preset })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                    filters.datePreset === preset
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {preset === 'last30' ? '30 Days' : preset}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-xs font-semibold cursor-pointer transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {filters.datePreset === 'custom' && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-slate-600 dark:text-slate-300">Custom Date Range:</span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="px-2.5 py-1.5 roomee-glass-input rounded-lg text-xs"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="px-2.5 py-1.5 roomee-glass-input rounded-lg text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* ========================================================
          NAVIGATION TABS
          ======================================================== */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200/70 dark:border-white/10 pb-2.5 text-xs font-semibold">
        {[
          { id: 'transactions', label: 'Transactions', count: transactions.length },
          { id: 'recent_transactions', label: 'Recent Payments' },
          { id: 'analytics', label: 'Revenue & Occupancy' },
          { id: 'gateways', label: 'Payment Gateways' },
          { id: 'invoices', label: 'Invoices', count: invoices.length },
          { id: 'rent_collection', label: 'Rent Collection' },
          { id: 'refunds', label: 'Refunds', count: refunds.length },
          { id: 'payouts', label: 'Payouts', count: payouts.length },
          { id: 'payment_routing', label: 'Payment Routing' },
          { id: 'reconciliation', label: 'Reconciliation' },
          { id: 'audit_trail', label: 'Audit Trail' },
          { id: 'reports', label: 'Reports' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as FinanceTab)}
            className={`px-3.5 py-2 rounded-2xl whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'roomee-glass-panel text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ========================================================
          TAB 0: REVENUE, ACTIVE LEASES & REAL-TIME OCCUPANCY
          ======================================================== */}
      {activeTab === 'analytics' && (
        <AdminDashboardAnalyticsSection
          kpis={resolvedKpis}
          units={resolvedUnits}
          onNavigate={onNavigate}
        />
      )}

      {/* ========================================================
          TAB 0B: RECENT PAYMENT TRANSACTIONS SUB-MODULE
          ======================================================== */}
      {activeTab === 'recent_transactions' && (
        <AdminRecentTransactionsSubmodule
          onToast={onToast}
          onAuthorizeRefund={(tx) => {
            setRefundTargetTx(tx);
            setRefundAmount(tx.amount);
          }}
        />
      )}

      {/* ========================================================
          TAB 0C: AUDIT TRAIL
          ======================================================== */}
      {activeTab === 'audit_trail' && <AdminAuditTrailTab onToast={onToast} />}

      {/* ========================================================
          TAB 1: TRANSACTIONS
          ======================================================== */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              Showing {transactions.length} filtered records from backend ledger
            </span>
            <button
              onClick={() => handleExportCSV('transactions')}
              className="text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Transactions CSV</span>
            </button>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Gateway</th>
                    <th className="py-3 px-4">Payment Type</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Gross Amount</th>
                    <th className="py-3 px-4">Roomee Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                        <div>{t.reference || t.id}</div>
                        <span className="text-[10px] text-slate-400 font-normal">
                          {t.provider_reference || 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono uppercase text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                          {t.provider}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[11px]">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.purpose === 'RENT'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : t.purpose === 'RESERVATION'
                            ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                            : t.purpose === 'SUBSCRIPTION'
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            : t.purpose === 'FEATURED_LISTING'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                        }`}>
                          {t.purpose}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{t.customer_name}</div>
                        <div className="text-[10px] text-slate-400 tabular-nums">{t.customer_phone || t.customer_email || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {t.currency} {t.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#0F766E] dark:text-[#14B8A6] font-bold">
                        {t.platform_fee ? `+${t.currency} ${t.platform_fee.toLocaleString()}` : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <TransactionStatusPill status={t.status} />
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {(t.status === 'SUCCESSFUL' || t.status === 'SUCCESS') && (
                          <button
                            onClick={() => {
                              setRefundTargetTx(t);
                              setRefundAmount(t.amount);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: PAYMENT GATEWAYS
          ======================================================== */}
      {activeTab === 'gateways' && (
        <PaymentGatewaysConfig onToast={onToast} />
      )}

      {/* ========================================================
          TAB 3: INVOICES
          ======================================================== */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <span className="text-slate-500 dark:text-slate-400">
              Active rent invoices across managed tenancies
            </span>
            <button
              onClick={() => handleExportCSV('invoices')}
              className="text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Invoices CSV</span>
            </button>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Tenant</th>
                    <th className="py-3 px-4">Unit</th>
                    <th className="py-3 px-4">Billing Month</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Amount Due</th>
                    <th className="py-3 px-4">Paid</th>
                    <th className="py-3 px-4">Balance</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">{inv.invoice_number}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200">{inv.tenant_name}</td>
                      <td className="py-3.5 px-4">{inv.unit_id || 'Unit A4'}</td>
                      <td className="py-3.5 px-4 tabular-nums">{inv.billing_month}</td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-500 dark:text-slate-400">{inv.due_date}</td>
                      <td className="py-3.5 px-4 tabular-nums font-bold text-slate-900 dark:text-slate-100">KSh {inv.amount_due.toLocaleString()}</td>
                      <td className="py-3.5 px-4 tabular-nums text-[#16A34A] font-bold">KSh {inv.amount_paid.toLocaleString()}</td>
                      <td className="py-3.5 px-4 tabular-nums font-bold text-[#DC2626]">KSh {inv.balance.toLocaleString()}</td>
                      <td className="py-3.5 px-4">
                        <TransactionStatusPill status={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 4: RENT COLLECTION
          ======================================================== */}
      {activeTab === 'rent_collection' && (
        <div className="space-y-5">
          {/* Rent Escrow Clearing Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="roomee-glass-card p-5 rounded-3xl space-y-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Gross Rent Transacted</span>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatKSh(overview?.rentCollected)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Collected from tenants through M-Pesa STK push and Bank rails.</p>
            </div>

            <div className="roomee-glass-card p-5 rounded-3xl space-y-2 border-[#0F766E]/30 dark:border-[#14B8A6]/30">
              <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] uppercase tracking-wider">Roomee 2.5% Platform Fee</span>
              <div className="text-2xl font-bold tabular-nums text-[#115E59] dark:text-white">
                {formatKSh(Math.round((overview?.rentCollected || 0) * 0.025))}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Recognized as Roomee platform revenue upon collection settlement.</p>
            </div>

            <div className="roomee-glass-card p-5 rounded-3xl space-y-2">
              <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] uppercase tracking-wider">Landlord Disbursable Principal</span>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatKSh(overview?.landlordDisbursable)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Held in Escrow clearing account, disbursed automatically to Landlords.</p>
            </div>
          </div>

          {/* Collection Engine Policies */}
          <div className="roomee-glass-panel p-5 rounded-3xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Automated Rent Invoicing &amp; Escrow Protocol
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rules enforced by the Roomee Billing &amp; Escrow Gateway.
                </p>
              </div>
              <span className="text-[11px] font-bold text-[#16A34A] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50 tabular-nums">
                96.8% Invoiced Collection Rate
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
              <div className="p-3.5 roomee-glass-card rounded-2xl">
                <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">5-Day Grace Period</span>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Invoices issued 5 days prior to month due date; late fee applied automatically on 6th.</p>
              </div>
              <div className="p-3.5 roomee-glass-card rounded-2xl">
                <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">Deep Link STK Push</span>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Push notifications and emails sent 3 days before due date with instant Pay Now deep link.</p>
              </div>
              <div className="p-3.5 roomee-glass-card rounded-2xl">
                <span className="font-bold text-slate-900 dark:text-slate-100 block mb-1">T+1 Landlord Remittance</span>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Rent collections auto-remitted to Landlord bank or M-Pesa B2C next business morning.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 5: REFUNDS
          ======================================================== */}
      {activeTab === 'refunds' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              Total Authorized Refunds: {refunds.length} ({formatKSh(overview?.totalRefunds)})
            </span>
            <button
              type="button"
              onClick={() => handleExportCSV('refunds')}
              className="text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Refunds CSV</span>
            </button>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Refund Ref</th>
                    <th className="py-3 px-4">Original Transaction</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Authorized By</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">{r.refund_reference}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400">{r.original_transaction_ref}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{r.customer_name}</td>
                      <td className="py-3.5 px-4 tabular-nums font-bold text-[#DC2626]">
                        {r.currency} {r.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">{r.reason}</td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">{r.authorized_by}</td>
                      <td className="py-3.5 px-4">
                        <TransactionStatusPill status={r.status} />
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 6: PAYOUTS
          ======================================================== */}
      {activeTab === 'payouts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <span className="text-slate-500 dark:text-slate-400">
              Landlord &amp; Viewing Host clearing disbursements
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleExportCSV('payouts')}
                className="text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Payouts CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewPayoutModal(true)}
                className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>Initiate Payout</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Eligible Beneficiary Settlements Queue */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Eligible Beneficiary Settlements ({eligibleQueue.eligibleTransactions.length})
                </h4>
                <span className="text-[11px] text-[#16A34A] dark:text-emerald-400 font-medium">Verified Ready</span>
              </div>
              {eligibleQueue.eligibleTransactions.length === 0 ? (
                <p className="text-xs text-slate-400">All eligible beneficiary transactions are settled.</p>
              ) : (
                <div className="divide-y divide-slate-200/60 dark:divide-white/10 max-h-48 overflow-y-auto">
                  {eligibleQueue.eligibleTransactions.slice(0, 8).map((tx) => (
                    <div key={tx.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tx.beneficiary_name || tx.beneficiary_id} ({tx.beneficiary_type})
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-400">
                          {tx.reference || tx.id} · Net {tx.currency} {Number(tx.net_amount ?? tx.amount).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPayoutRecipient(tx.beneficiary_name || 'Verified Recipient');
                          setPayoutRecipientId(tx.beneficiary_id || 'landlord_peter');
                          setPayoutType((tx.beneficiary_type === 'PLATFORM' ? 'LANDLORD' : tx.beneficiary_type) || 'LANDLORD');
                          setPayoutAmount(Number(tx.net_amount ?? tx.amount));
                          setPayoutCurrency(tx.currency || 'KES');
                          setPayoutSourceTxRef(tx.reference || tx.id);
                          setPayoutErrorBanner(null);
                          setShowNewPayoutModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold cursor-pointer shrink-0 transition-colors"
                      >
                        Queue Payout
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Processing & Failed Payout Investigation */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Processing &amp; Failed Payouts ({eligibleQueue.processingPayouts.length + eligibleQueue.failedPayouts.length})
                </h4>
                <span className="text-[11px] text-[#F59E0B] font-medium">Awaiting Provider Callback</span>
              </div>
              {eligibleQueue.processingPayouts.length + eligibleQueue.failedPayouts.length === 0 ? (
                <p className="text-xs text-slate-400">No pending or failed payouts requiring investigation.</p>
              ) : (
                <div className="divide-y divide-slate-200/60 dark:divide-white/10 max-h-48 overflow-y-auto">
                  {[...eligibleQueue.processingPayouts, ...eligibleQueue.failedPayouts].map((po) => (
                    <div key={po.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {po.reference} · {po.recipient_name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {po.currency} {Number(po.amount).toLocaleString()} · Status: {po.status}
                          {po.failure_reason ? ` — ${po.failure_reason}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {po.status !== 'COMPLETED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleConfirmPayoutOutcome(po.id, 'COMPLETED')}
                              className="px-2 py-1 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              Confirm
                            </button>
                            {po.status !== 'FAILED' && (
                              <button
                                type="button"
                                onClick={() => handleConfirmPayoutOutcome(po.id, 'FAILED')}
                                className="px-2 py-1 rounded-lg border border-rose-300/80 dark:border-rose-800/50 text-[#DC2626] dark:text-rose-400 text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                Mark Failed
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Payout Ref</th>
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Account / Phone</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Purpose</th>
                    <th className="py-3 px-4">Rail</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                  {payouts.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">{po.reference}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">{po.recipient_name}</td>
                      <td className="py-3.5 px-4 font-mono text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-bold">
                          {po.recipient_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-slate-500 dark:text-slate-400">{po.recipient_phone || po.recipient_bank || '—'}</td>
                      <td className="py-3.5 px-4 tabular-nums font-bold text-slate-900 dark:text-slate-100">
                        {po.currency} {po.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-slate-300">{po.purpose}</td>
                      <td className="py-3.5 px-4 font-mono uppercase text-[10px]">{po.provider}</td>
                      <td className="py-3.5 px-4">
                        <TransactionStatusPill status={po.status} />
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(po.initiated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 6B: PAYMENT ROUTING & CUSTOM COMMISSION ENGINE
          ======================================================== */}
      {activeTab === 'payment_routing' && (
        <AdminPaymentRoutingView onToast={onToast} />
      )}

      {/* ========================================================
          TAB 7: RECONCILIATION
          ======================================================== */}
      {activeTab === 'reconciliation' && (
        <FinancialReconciliationCenter onToast={onToast} />
      )}

      {/* ========================================================
          TAB 8: REPORTS (Daily, Weekly, Monthly, Custom Range)
          ======================================================== */}
      {activeTab === 'reports' && reportData && (
        <div className="space-y-6">
          {/* Controls Bar for Reports */}
          <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Reporting Granularity:</span>
                <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-1 rounded-xl text-xs font-bold">
                  {(['daily', 'weekly', 'monthly', 'custom'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPeriod(p)}
                      className={`px-3 py-1 rounded-lg capitalize transition-colors cursor-pointer ${
                        reportPeriod === p
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {p === 'custom' ? 'Custom Range' : p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintReport}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Print / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCSV('reports')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Report CSV</span>
                </button>
              </div>
            </div>

            {reportPeriod === 'custom' && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">Report Date Range:</span>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Report start date"
                    value={reportStartDate}
                    onChange={(e) => setReportStartDate(e.target.value)}
                    className="px-2.5 py-1.5 roomee-glass-input rounded-lg text-xs"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    aria-label="Report end date"
                    value={reportEndDate}
                    onChange={(e) => setReportEndDate(e.target.value)}
                    className="px-2.5 py-1.5 roomee-glass-input rounded-lg text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Timeseries Volume Chart */}
          <div className="roomee-glass-panel p-5 rounded-3xl space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Revenue Realization Trend ({reportPeriod.toUpperCase()})
            </h3>
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={reportData.entries} margin={{ top: 10, right: 15, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0].payload;
                      const entries = reportData?.entries || [];
                      const idx = entries.findIndex((e: any) => e.date === d.date && e.label === d.label);
                      const prev = idx > 0 ? entries[idx - 1] : null;
                      const calcGrowth = (curr: number, prior?: number | null) =>
                        prior && prior > 0 ? (((curr - prior) / prior) * 100) : null;
                      const revGrowth = calcGrowth(d.platformRevenue, prev?.platformRevenue);
                      const gpvGrowth = calcGrowth(d.grossVolume, prev?.grossVolume);
                      const rentGrowth = calcGrowth(d.rentCollected, prev?.rentCollected);
                      const takeRate = d.grossVolume > 0 ? ((d.platformRevenue / d.grossVolume) * 100).toFixed(2) : '0.00';

                      const renderPct = (pct: number | null) => {
                        if (pct === null) {
                          return <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">Baseline</span>;
                        }
                        const pos = pct >= 0;
                        return (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold tabular-nums ${pos ? 'bg-[#16A34A]/20 text-emerald-300' : 'bg-[#DC2626]/20 text-rose-300'}`}>
                            {pos ? '+' : ''}{pct.toFixed(1)}%
                          </span>
                        );
                      };

                      return (
                        <div className="min-w-[255px] bg-[#0B1220]/95 backdrop-blur-md border border-white/15 text-white p-3.5 rounded-2xl shadow-xl text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                            <span className="font-semibold text-[#14B8A6]">{d.label}</span>
                            {renderPct(revGrowth)}
                          </div>
                          <div className="space-y-1.5 tabular-nums">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-slate-300">Platform Revenue:</span>
                              <span className="flex items-center gap-1.5 font-bold text-[#14B8A6]">
                                <span>{formatKSh(d.platformRevenue)}</span>
                                {renderPct(revGrowth)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-slate-400">Gross Volume:</span>
                              <span className="flex items-center gap-1.5 font-semibold text-slate-100">
                                <span>{formatKSh(d.grossVolume)}</span>
                                {renderPct(gpvGrowth)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-slate-400">Rent Collected:</span>
                              <span className="flex items-center gap-1.5 text-slate-200">
                                <span>{formatKSh(d.rentCollected)}</span>
                                {renderPct(rentGrowth)}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-[10px] tabular-nums">
                            <div className="bg-white/5 rounded-lg px-2 py-1">
                              <span className="text-slate-400 block">Res. Fees</span>
                              <span className="font-semibold text-white">{formatKSh(d.reservationFees || 0)}</span>
                            </div>
                            <div className="bg-white/5 rounded-lg px-2 py-1">
                              <span className="text-slate-400 block">Plans</span>
                              <span className="font-semibold text-white">{formatKSh(d.subscriptions || 0)}</span>
                            </div>
                            <div className="bg-white/5 rounded-lg px-2 py-1">
                              <span className="text-slate-400 block">Take Rate</span>
                              <span className="font-semibold text-[#14B8A6]">{takeRate}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ fontSize: 11, paddingBottom: 10 }} />
                  <Bar dataKey="grossVolume" name="Gross Payment Volume (KES)" fill="#cbd5e1" radius={[6, 6, 0, 0]} barSize={20} />
                  <Bar dataKey="rentCollected" name="Rent Collected (KES)" fill="#94a3b8" radius={[6, 6, 0, 0]} barSize={20} />
                  <Line type="monotone" dataKey="platformRevenue" name="Roomee Platform Revenue (KES)" stroke="#0F766E" strokeWidth={3} dot={{ r: 4, fill: '#14B8A6' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Statutory P&L Revenue Statement */}
          <div className="roomee-glass-panel p-6 rounded-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight">
                  P&amp;L Platform Revenue Statement
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Strictly segregates landlord principal fiduciary pass-through from Roomee platform margin.
                </p>
              </div>
              <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                Generated {new Date().toLocaleDateString()}
              </span>
            </div>

            <div className="space-y-2 text-xs divide-y divide-slate-200/60 dark:divide-white/10 tabular-nums">
              <div className="flex justify-between py-2 text-slate-600 dark:text-slate-400">
                <span>Gross Marketplace Transacted Volume (GMV / GPV)</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{formatKSh(overview?.grossPaymentVolume)}</span>
              </div>
              <div className="flex justify-between py-2 text-slate-600 dark:text-slate-400">
                <span>Less: Landlord Disbursable Rent Principal (Pass-Through Escrow)</span>
                <span className="text-[#DC2626] font-bold">- {formatKSh(overview?.landlordDisbursable)}</span>
              </div>
              <div className="flex justify-between py-2 text-[#0F766E] dark:text-[#14B8A6] font-bold bg-teal-50/70 dark:bg-[#0F766E]/20 px-3 rounded-xl">
                <span>Roomee Gross Platform Revenue (Fees, Subscriptions &amp; Promotions)</span>
                <span>{formatKSh(overview?.platformRevenue)}</span>
              </div>
              <div className="flex justify-between py-2 text-slate-600 dark:text-slate-400">
                <span>Less: Direct Payment Rail Fees (Safaricom Daraja, Paystack, DPO, Stripe)</span>
                <span className="text-[#DC2626]">- {formatKSh(overview?.totalProcessingFees)}</span>
              </div>
              <div className="flex justify-between py-2 text-sm font-bold text-[#16A34A] dark:text-emerald-400 border-t-2 border-slate-200 dark:border-white/15 pt-3">
                <span>Net Platform Operating Margin (Before OpEx)</span>
                <span>{formatKSh(overview?.netOperatingMargin)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODALS
          ======================================================== */}
      {/* 1. REFUND MODAL */}
      {refundTargetTx && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Authorize Transaction Refund
              </h3>
              <button onClick={() => setRefundTargetTx(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-xl space-y-1 text-[11px] tabular-nums">
              <div>Ref: <strong className="font-mono text-slate-900 dark:text-slate-100">{refundTargetTx.reference}</strong></div>
              <div className="text-slate-600 dark:text-slate-300">Customer: {refundTargetTx.customer_name} ({refundTargetTx.customer_phone || refundTargetTx.customer_email})</div>
              <div className="text-slate-600 dark:text-slate-300">Original Amount: {refundTargetTx.currency} {refundTargetTx.amount.toLocaleString()}</div>
            </div>

            <div>
              <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Refund Amount ({refundTargetTx.currency})</label>
              <input
                type="number"
                max={refundTargetTx.amount}
                value={refundAmount}
                onChange={(e) => setRefundAmount(Number(e.target.value))}
                className="w-full p-2.5 roomee-glass-input rounded-xl tabular-nums"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Reason for Refund</label>
              <textarea
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full p-2.5 roomee-glass-input rounded-xl"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleExecuteRefund}
                className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs shadow-md cursor-pointer transition-colors"
              >
                Execute Refund
              </button>
              <button
                onClick={() => setRefundTargetTx(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. INITIATE PAYOUT MODAL */}
      {showNewPayoutModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Initiate Multi-Beneficiary Payout
              </h3>
              <button onClick={() => setShowNewPayoutModal(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {payoutErrorBanner && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-[#DC2626] dark:text-rose-300 text-[11px]">
                {payoutErrorBanner}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Recipient ID</label>
                  <input
                    type="text"
                    value={payoutRecipientId}
                    onChange={(e) => setPayoutRecipientId(e.target.value)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={payoutRecipient}
                    onChange={(e) => setPayoutRecipient(e.target.value)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Recipient Type</label>
                  <select
                    value={payoutType}
                    onChange={(e) => setPayoutType(e.target.value as any)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl"
                  >
                    <option value="LANDLORD">Landlord</option>
                    <option value="HOST">Viewing Host</option>
                    <option value="AGENCY">Authorized Agency</option>
                    <option value="HUNTER">Hunter Reimbursement</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Disbursement Rail</label>
                  <select
                    value={payoutProvider}
                    onChange={(e) => setPayoutProvider(e.target.value as any)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl"
                  >
                    <option value="mpesa_b2c">Safaricom M-Pesa B2C</option>
                    <option value="bank_transfer">Direct Bank Clearing</option>
                    <option value="paystack_payout">Paystack Transfer</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Amount</label>
                  <input
                    type="number"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(Number(e.target.value))}
                    className="w-full p-2.5 roomee-glass-input rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Currency</label>
                  <select
                    value={payoutCurrency}
                    onChange={(e) => setPayoutCurrency(e.target.value)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl"
                  >
                    <option value="KES">KES</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              {payoutProvider === 'mpesa_b2c' ? (
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Recipient Phone (M-Pesa)</label>
                  <input
                    type="text"
                    value={payoutPhone}
                    onChange={(e) => setPayoutPhone(e.target.value)}
                    className="w-full p-2.5 roomee-glass-input rounded-xl tabular-nums"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={payoutBank}
                      onChange={(e) => setPayoutBank(e.target.value)}
                      className="w-full p-2.5 roomee-glass-input rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Account Number</label>
                    <input
                      type="text"
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccount(e.target.value)}
                      className="w-full p-2.5 roomee-glass-input rounded-xl font-mono"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 pt-1 cursor-pointer text-[11px] text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={payoutProviderConfirmed}
                  onChange={(e) => setPayoutProviderConfirmed(e.target.checked)}
                />
                <span>Mark COMPLETED immediately (provider rail confirmation verified)</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleCreatePayout}
                className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs shadow-md cursor-pointer transition-colors"
              >
                Disburse Payout
              </button>
              <button
                onClick={() => setShowNewPayoutModal(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

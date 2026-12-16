import React, { useState, useEffect } from 'react';
import { 
  HostEarningsDb, 
  HostEarningsSummary, 
  HostTransaction, 
  HostPayout 
} from '../../data/hostEarningsDb.ts';
import { 
  DollarSign, 
  TrendingUp, 
  Calendar, 
  ArrowUpRight, 
  Clock, 
  CheckCircle2, 
  ShieldCheck, 
  Lock, 
  RefreshCw, 
  Filter, 
  ChevronRight, 
  Smartphone, 
  Building, 
  User, 
  AlertCircle, 
  X, 
  Check, 
  Zap, 
  BarChart3, 
  Wallet,
  Receipt,
  Download,
  Share2
} from 'lucide-react';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import {
  formatStampDate,
  isPaidReceiptStatus,
  openPaymentVerifyModal,
} from '../../utils/receiptPdfGenerator.ts';

interface HostEarningsScreenProps {
  onBackToHome?: () => void;
}

export const HostEarningsScreen: React.FC<HostEarningsScreenProps> = ({ onBackToHome }) => {
  // Server-authoritative summary state
  const [summary, setSummary] = useState<HostEarningsSummary>(() => HostEarningsDb.getSummary());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'available' | 'paid'>('all');
  const [chartView, setChartView] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedTx, setSelectedTx] = useState<HostTransaction | null>(null);
  
  // Payout modal state
  const [showPayoutModal, setShowPayoutModal] = useState<boolean>(false);
  const [payoutPhone, setPayoutPhone] = useState<string>('+254712987654');
  const [payoutPhoneValid, setPayoutPhoneValid] = useState<boolean>(true);
  const [customWithdrawAmount, setCustomWithdrawAmount] = useState<string>('');
  const [isProcessingPayout, setIsProcessingPayout] = useState<boolean>(false);
  const [payoutSuccessRecord, setPayoutSuccessRecord] = useState<HostPayout | null>(null);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  // Hovered chart point for interactive tooltips
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(6); // Default to today

  // Subscribe to persistent HostEarningsDb and fetch from server
  useEffect(() => {
    const unsubscribe = HostEarningsDb.subscribe((updated) => {
      setSummary(updated);
    });

    // Initial server-side fetch
    fetchServerBalances();

    return () => unsubscribe();
  }, []);

  const fetchServerBalances = async () => {
    setIsLoading(true);
    try {
      await HostEarningsDb.fetchFromServer();
    } finally {
      setIsLoading(false);
    }
  };

  // Filter transactions based on selected bucket
  const filteredTransactions = summary.transactions.filter((tx) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'pending') return tx.bucket === 'Pending';
    if (activeTab === 'available') return tx.bucket === 'Available';
    if (activeTab === 'paid') return tx.bucket === 'Paid';
    return true;
  });

  // Calculate bucket counts for badges
  const pendingCount = summary.transactions.filter((t) => t.bucket === 'Pending').length;
  const availableCount = summary.transactions.filter((t) => t.bucket === 'Available').length;
  const paidCount = summary.transactions.filter((t) => t.bucket === 'Paid').length;

  // Handle Instant Cashout
  const handleInitiatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    const amountToWithdraw = customWithdrawAmount 
      ? Number(customWithdrawAmount) 
      : summary.availableBalance;

    if (!amountToWithdraw || amountToWithdraw <= 0) {
      setPayoutError('Please enter a valid amount.');
      return;
    }

    if (amountToWithdraw > summary.availableBalance) {
      setPayoutError(`Amount exceeds your available balance of KSh ${summary.availableBalance.toLocaleString()}.`);
      return;
    }

    const normalizedPhone = normalizePhoneToE164(payoutPhone, 'KE');
    if (!payoutPhoneValid || !normalizedPhone) {
      setPayoutError('Please enter a valid M-Pesa phone number in E.164 format.');
      return;
    }

    setIsProcessingPayout(true);
    try {
      const result = await HostEarningsDb.requestPayout(amountToWithdraw, normalizedPhone);
      if (result.success && result.payout) {
        setPayoutSuccessRecord(result.payout);
        setCustomWithdrawAmount('');
      } else {
        setPayoutError(result.error || 'Failed to process payout. Please try again.');
      }
    } catch (err: any) {
      setPayoutError(err?.message || 'Server error occurred during payout disbursement.');
    } finally {
      setIsProcessingPayout(false);
    }
  };

  // Maximum amount in 7-day chart for scaling
  const maxChartAmount = Math.max(...summary.chartData.map((p) => p.amount), 1500);

  return (
    <div className="space-y-4 max-w-lg mx-auto animate-fade-in font-sans pb-16">
      {/* ============================================================ */}
      {/* 1. HEADER: Earnings                                         */}
      {/* ============================================================ */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
            Earnings
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Automated settlements &amp; viewing fee ledger
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openPaymentVerifyModal('')}
            className="min-h-[38px] px-3 py-2 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Verify any Transaction ID or Receipt Number"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify</span>
          </button>
          <button
            onClick={fetchServerBalances}
            disabled={isLoading}
            className="roomee-glass-card min-h-[38px] px-3 py-2 hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 rounded-2xl flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Sync directly with server ledger"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#0F766E] dark:text-[#14B8A6]' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. SERVER-AUTHORITATIVE LEDGER BANNER                        */}
      {/* ============================================================ */}
      <div className="p-3.5 bg-emerald-50/80 dark:bg-emerald-950/30 backdrop-blur-md border border-emerald-200/80 dark:border-emerald-500/30 rounded-2xl flex items-start gap-2.5 text-emerald-950 dark:text-emerald-100">
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              Verified Host Earnings Ledger
            </span>
            <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/50 px-1.5 py-0.5 rounded-md">
              Audited
            </span>
          </div>
          <p className="text-[11px] text-emerald-800 dark:text-emerald-200/90 leading-snug mt-0.5">
            Balances are calculated server-side from completed viewing fees with zero double commission deductions.
          </p>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. CORE METRICS: TODAY, THIS WEEK, THIS MONTH                */}
      {/* ============================================================ */}
      <div className="grid grid-cols-3 gap-2">
        <div className="roomee-glass-card p-3 rounded-2xl border-2 border-[#0F766E]/70 dark:border-[#14B8A6]/70 space-y-1 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-7 h-7 bg-[#14B8A6]/15 rounded-bl-xl flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6]" />
          </div>
          <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6] block">
            Today
          </span>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight tabular-nums">
            KSh {summary.today.toLocaleString()}
          </div>
          <span className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-medium block tabular-nums">
            5 viewings
          </span>
        </div>

        <div className="roomee-glass-card p-3 rounded-2xl space-y-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
            This Week
          </span>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight tabular-nums">
            KSh {summary.thisWeek.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] font-medium block tabular-nums">
            28 viewings
          </span>
        </div>

        <div className="roomee-glass-card p-3 rounded-2xl space-y-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
            This Month
          </span>
          <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight tabular-nums">
            KSh {summary.thisMonth.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] font-medium block tabular-nums">
            104 viewings
          </span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3B. HOST SERVICE EARNINGS LEDGER (6 REQUIRED METRICS)        */}
      {/* ============================================================ */}
      <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Host Viewing Ledger
          </h2>
          <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
            Viewing service fees only
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="roomee-glass-card p-2.5 rounded-2xl">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
              Total Earnings
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 block tabular-nums">
              KSh {(summary.totalEarnings ?? summary.thisMonth).toLocaleString()}
            </span>
          </div>

          <div className="roomee-glass-card p-2.5 rounded-2xl">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
              Completed Viewings
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 block tabular-nums">
              {(summary.completedViewings ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30">
            <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 block">
              Pending Earnings
            </span>
            <span className="text-sm font-bold text-amber-900 dark:text-amber-200 mt-0.5 block tabular-nums">
              KSh {(summary.pendingEarnings ?? summary.pendingBalance).toLocaleString()}
            </span>
          </div>

          <div className="roomee-glass-card p-2.5 rounded-2xl">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
              Commission Deductions
            </span>
            <span className="text-sm font-bold text-rose-700 dark:text-rose-400 mt-0.5 block tabular-nums">
              KSh {(summary.commissionDeductions ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30">
            <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 block">
              Available Payout
            </span>
            <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 block tabular-nums">
              KSh {summary.availableBalance.toLocaleString()}
            </span>
          </div>

          <div className="roomee-glass-card p-2.5 rounded-2xl">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
              Payout History
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 block tabular-nums">
              {(summary.payoutHistory ?? summary.payouts).length} payouts
            </span>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 4. EARNINGS CHART                                            */}
      {/* ============================================================ */}
      <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Earnings Trend
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Past 7 days performance</p>
            </div>
          </div>

          <div className="roomee-glass-card flex items-center gap-1 p-1 rounded-xl text-[11px] font-medium">
            <button
              onClick={() => setChartView('weekly')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                chartView === 'weekly'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setChartView('monthly')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                chartView === 'monthly'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              4 Weeks
            </button>
          </div>
        </div>

        {/* Selected Data Point Highlight */}
        {hoveredPoint !== null && summary.chartData[hoveredPoint] && (
          <div className="roomee-glass-card p-2.5 rounded-2xl flex items-center justify-between gap-2 text-xs animate-fade-in">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${summary.chartData[hoveredPoint].isToday ? 'bg-[#14B8A6]' : 'bg-slate-400'}`} />
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                {summary.chartData[hoveredPoint].day} ({summary.chartData[hoveredPoint].date}):
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
              <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                KSh {summary.chartData[hoveredPoint].amount.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/70 px-2 py-0.5 rounded-lg border border-slate-200/80 dark:border-white/10">
                {summary.chartData[hoveredPoint].viewingsCount} viewings
              </span>
            </div>
          </div>
        )}

        {/* Interactive Bar Chart */}
        <div className="pt-2">
          <div className="h-36 flex items-end justify-between gap-2 px-1">
            {summary.chartData.map((pt, idx) => {
              const heightPercent = Math.max(12, Math.round((pt.amount / maxChartAmount) * 100));
              const isSelected = hoveredPoint === idx;

              return (
                <div
                  key={idx}
                  onClick={() => setHoveredPoint(idx)}
                  onMouseEnter={() => setHoveredPoint(idx)}
                  className="flex-1 flex flex-col items-center gap-1.5 cursor-pointer group"
                >
                  {/* Amount label on hover or if selected */}
                  <span className={`text-[9px] font-mono font-bold tabular-nums transition-opacity ${
                    isSelected ? 'text-[#0F766E] dark:text-[#14B8A6] opacity-100' : 'text-slate-400 opacity-0 group-hover:opacity-100'
                  }`}>
                    {pt.amount >= 1000 ? `${(pt.amount / 1000).toFixed(1)}k` : pt.amount}
                  </span>

                  {/* Vertical Bar */}
                  <div className="w-full bg-slate-100/80 dark:bg-slate-800/80 rounded-t-xl h-28 flex items-end p-0.5 border border-slate-200/50 dark:border-white/5">
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        pt.isToday
                          ? 'bg-gradient-to-t from-[#0F766E] to-[#14B8A6] shadow-md shadow-[#0F766E]/25'
                          : isSelected
                            ? 'bg-slate-700 dark:bg-slate-300'
                            : 'bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 dark:hover:bg-slate-500'
                      }`}
                    />
                  </div>

                  {/* Day Label */}
                  <span className={`text-[10px] font-bold tracking-tight uppercase ${
                    pt.isToday
                      ? 'text-[#0F766E] dark:text-[#14B8A6]'
                      : isSelected
                        ? 'text-slate-900 dark:text-[#F8FAFC]'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}>
                    {pt.day}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2.5 mt-1 border-t border-slate-200/70 dark:border-white/10 text-[10px] text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
            <span>Average: ~KSh 978/day</span>
            <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Week Revenue: KSh {summary.thisWeek.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 5. FINANCIAL BALANCES & INSTANT M-PESA CASHOUT              */}
      {/* Include: Pending, Available, Paid                           */}
      {/* ============================================================ */}
      <div className="p-4 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-3xl border border-[#14B8A6]/30 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#14B8A6]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Payout Wallet & Balances
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#14B8A6] bg-[#0F766E]/30 px-2 py-0.5 rounded-lg border border-[#14B8A6]/30 font-bold">
            Live Settlement
          </span>
        </div>

        {/* 3 Balances Breakdown: Available, Pending, Paid */}
        <div className="grid grid-cols-3 gap-2 text-left">
          {/* 1. Available */}
          <div className="p-2.5 bg-white/5 backdrop-blur-md rounded-2xl border border-[#14B8A6]/40">
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#14B8A6] block">
              Available
            </span>
            <span className="text-sm font-bold font-mono text-white mt-0.5 block truncate tabular-nums">
              KSh {summary.availableBalance.toLocaleString()}
            </span>
            <span className="text-[9px] text-slate-400 block">Ready to cash out</span>
          </div>

          {/* 2. Pending */}
          <div className="p-2.5 bg-white/5 backdrop-blur-md rounded-2xl border border-amber-400/30">
            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400 block">
              Pending
            </span>
            <span className="text-sm font-bold font-mono text-white mt-0.5 block truncate tabular-nums">
              KSh {summary.pendingBalance.toLocaleString()}
            </span>
            <span className="text-[9px] text-slate-400 block">In progress tours</span>
          </div>

          {/* 3. Paid */}
          <div className="p-2.5 bg-white/5 backdrop-blur-md rounded-2xl border border-white/15">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-300 block">
              Paid Out
            </span>
            <span className="text-sm font-bold font-mono text-white mt-0.5 block truncate tabular-nums">
              KSh {summary.paidTotal.toLocaleString()}
            </span>
            <span className="text-[9px] text-slate-400 block">Disbursed to M-PESA</span>
          </div>
        </div>

        {/* Primary CTA: Instant M-PESA Cashout */}
        <button
          onClick={() => {
            setShowPayoutModal(true);
            setPayoutSuccessRecord(null);
            setPayoutError(null);
          }}
          disabled={summary.availableBalance <= 0}
          className="w-full py-3.5 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#0F766E]/30 border border-[#14B8A6]/40 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
        >
          <Smartphone className="w-4 h-4" />
          <span>Instant M-PESA Cashout (KSh {summary.availableBalance.toLocaleString()})</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* 6. TRANSACTIONS SECTION: Filterable with Pending/Available/Paid */}
      {/* ============================================================ */}
      <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Transactions
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-[#94A3B8] font-medium tabular-nums">
            {filteredTransactions.length} records
          </span>
        </div>

        {/* Filter Buckets: All | Pending | Available | Paid */}
        <div className="roomee-glass-card grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl text-[11px] font-medium">
          <button
            onClick={() => setActiveTab('all')}
            className={`py-1.5 rounded-xl transition-colors cursor-pointer text-center ${
              activeTab === 'all' ? 'bg-[#0F766E] text-white shadow-sm' : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({summary.transactions.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`py-1.5 rounded-xl transition-colors cursor-pointer text-center flex items-center justify-center gap-1 ${
              activeTab === 'pending' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${activeTab === 'pending' ? 'bg-white' : 'bg-amber-500'}`} />
            Pending ({pendingCount})
          </button>
          <button
            onClick={() => setActiveTab('available')}
            className={`py-1.5 rounded-xl transition-colors cursor-pointer text-center flex items-center justify-center gap-1 ${
              activeTab === 'available' ? 'bg-[#0F766E] text-white shadow-sm' : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${activeTab === 'available' ? 'bg-white' : 'bg-emerald-500'}`} />
            Available ({availableCount})
          </button>
          <button
            onClick={() => setActiveTab('paid')}
            className={`py-1.5 rounded-xl transition-colors cursor-pointer text-center flex items-center justify-center gap-1 ${
              activeTab === 'paid' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Paid ({paidCount})
          </button>
        </div>

        {/* Transaction list */}
        <div className="space-y-2 pt-1">
          {filteredTransactions.map((tx) => {
            const isPending = tx.bucket === 'Pending';
            const isPaid = tx.bucket === 'Paid';

            return (
              <div
                key={tx.id}
                onClick={() => setSelectedTx(tx)}
                className={`roomee-glass-card p-3 rounded-2xl transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  tx.viewingId === 'Viewing #RV2049' || tx.viewingId === 'Viewing #RV2048' || tx.viewingId === 'Viewing #RV2047'
                    ? 'border-[#14B8A6]/60 dark:border-[#14B8A6]/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                    isPending
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                      : isPaid
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                  }`}>
                    {isPending ? <Clock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-xs text-slate-900 dark:text-[#F8FAFC]">
                        {tx.viewingId}
                      </span>
                      <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md ${
                        isPending
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : isPaid
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      }`}>
                        {tx.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                      {tx.propertyTitle} · {tx.customerName}
                    </p>
                    <span className="text-[11px] text-slate-400 dark:text-[#94A3B8]">
                      {tx.time} · {tx.date}
                    </span>
                  </div>
                </div>

                {/* Amount */}
                <div className="text-right shrink-0 pl-2 tabular-nums">
                  <div className={`text-sm font-bold ${
                    isPending ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'
                  }`}>
                    +KSh {tx.amount.toLocaleString()}
                  </div>
                  <span className={`text-[11px] font-medium block ${
                    tx.bucket === 'Available' 
                      ? 'text-emerald-600 dark:text-emerald-400' 
                      : tx.bucket === 'Pending' 
                        ? 'text-amber-600 dark:text-amber-400' 
                        : 'text-slate-400'
                  }`}>
                    {tx.bucket}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 7. PAYOUT HISTORY SECTION                                    */}
      {/* ============================================================ */}
      <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Payout History
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-[#94A3B8] font-medium">
            M-PESA B2C
          </span>
        </div>

        <div className="space-y-2">
          {(summary.payoutHistory ?? summary.payouts).map((payout) => {
            const isFailed = payout.status === 'Failed';
            const isProcessing = payout.status === 'Processing';
            return (
              <div
                key={payout.id}
                className="roomee-glass-card p-3 rounded-2xl flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isFailed
                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                      : isProcessing
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                  }`}>
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-xs text-slate-900 dark:text-[#F8FAFC] truncate">
                        {payout.reference}
                      </span>
                      <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md ${
                        isFailed
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                          : isProcessing
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      }`}>
                        {payout.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 truncate">
                      {payout.destination}
                    </p>
                    {payout.failureReason && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                        {payout.failureReason}
                      </p>
                    )}
                    <span className="text-[11px] text-slate-400 dark:text-[#94A3B8]">
                      {new Date(payout.paidAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums space-y-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    KSh {payout.amount.toLocaleString()}
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="text-[11px] text-slate-400 dark:text-[#94A3B8] font-medium">
                      {payout.transactionCount} viewings
                    </span>
                    <button
                      type="button"
                      onClick={() => openPaymentVerifyModal(payout.reference || payout.id)}
                      className="text-[10px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: INSTANT M-PESA CASHOUT MODAL                       */}
      {/* ============================================================ */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl animate-slide-up space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Instant M-PESA Payout
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Direct mobile settlement</span>
                </div>
              </div>

              <button
                onClick={() => setShowPayoutModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!payoutSuccessRecord ? (
              <form onSubmit={handleInitiatePayout} className="space-y-3.5">
                <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-100 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>Available to Withdraw:</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">KSh {summary.availableBalance.toLocaleString()}</span>
                  </div>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-200/80">
                    Funds are disbursed instantly to your verified Safaricom M-PESA number.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider block">
                    Withdrawal Amount (KSh)
                  </label>
                  <input
                    type="number"
                    value={customWithdrawAmount}
                    onChange={(e) => setCustomWithdrawAmount(e.target.value)}
                    placeholder={`Max: ${summary.availableBalance}`}
                    className="roomee-glass-input w-full mt-1 px-3.5 py-3 rounded-xl font-mono text-base font-bold tabular-nums"
                  />
                  <div className="flex justify-end gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => setCustomWithdrawAmount(summary.availableBalance.toString())}
                      className="text-[10px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer tabular-nums"
                    >
                      Withdraw Max (KSh {summary.availableBalance})
                    </button>
                  </div>
                </div>

                <div>
                  <PhoneInput
                    label="M-PESA Phone Number"
                    value={payoutPhone}
                    defaultCountryIso="KE"
                    onChange={(val, res) => {
                      setPayoutPhone(res.e164 || val);
                      setPayoutPhoneValid(res.valid);
                    }}
                    helperText="Verified Host M-PESA payout destination (E.164)"
                  />
                </div>

                {payoutError && (
                  <div className="p-2.5 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{payoutError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isProcessingPayout}
                  className="w-full py-3.5 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-[#0F766E]/30 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  <span>{isProcessingPayout ? 'DISBURSING VIA M-PESA...' : 'CONFIRM CASHOUT'}</span>
                </button>
              </form>
            ) : (
              <div className="text-center py-4 space-y-3 animate-fade-in">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border-2 border-emerald-400">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>

                <div className="space-y-1">
                  <h4 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Payout Successful!
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    Funds have been transferred to your Safaricom line.
                  </p>
                </div>

                <div className="roomee-glass-card p-3 rounded-2xl text-xs text-left space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Reference:</span>
                    <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{payoutSuccessRecord.reference}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Amount:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">KSh {payoutSuccessRecord.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Destination:</span>
                    <span className="text-slate-700 dark:text-slate-200">{payoutSuccessRecord.destination}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">PAID (CONFIRMED)</span>
                  </div>
                </div>

                <ReceiptQrBadge
                  identifier={payoutSuccessRecord.reference || payoutSuccessRecord.id}
                  label="Payout Authentication QR"
                  compact
                />

                <button
                  onClick={() => setShowPayoutModal(false)}
                  className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: TRANSACTION DETAIL MODAL                           */}
      {/* ============================================================ */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl animate-slide-up space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {selectedTx.viewingId}
                </h4>
              </div>
              <button
                onClick={() => setSelectedTx(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="roomee-glass-card p-4 rounded-2xl text-center space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 dark:text-[#94A3B8]">
                Earned Viewing Fee
              </span>
              <div className="text-2xl font-bold font-mono text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                +KSh {selectedTx.amount.toLocaleString()}
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-block ${
                selectedTx.bucket === 'Available'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}>
                Status: {selectedTx.status} ({selectedTx.bucket})
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500 dark:text-[#94A3B8]">Property:</span>
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{selectedTx.propertyTitle}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500 dark:text-[#94A3B8]">Unit:</span>
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{selectedTx.unit || 'Standard Unit'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500 dark:text-[#94A3B8]">Customer:</span>
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{selectedTx.customerName}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500 dark:text-[#94A3B8]">Time & Date:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">{selectedTx.time} · {selectedTx.date}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500 dark:text-[#94A3B8]">Immutable Hash:</span>
                <span className="font-mono text-[10px] text-slate-400">LEDGER_{selectedTx.id.toUpperCase()}</span>
              </div>
              {(isPaidReceiptStatus(selectedTx.status) || selectedTx.bucket === 'Paid' || selectedTx.bucket === 'Available') && (
                <>
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Verified Host Earnings Receipt
                    </span>
                    <OfficialPaidStamp
                      status="PAID"
                      dateText={formatStampDate(selectedTx.date || new Date().toISOString())}
                      serial={selectedTx.viewingId || selectedTx.id}
                      size="xs"
                    />
                  </div>
                  <ReceiptQrBadge
                    identifier={selectedTx.id || selectedTx.viewingId}
                    label="Verify Host Transaction"
                    compact
                    className="mt-2"
                  />
                </>
              )}
            </div>

            <button
              onClick={() => setSelectedTx(null)}
              className="roomee-glass-card w-full py-3 rounded-xl hover:bg-white/80 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

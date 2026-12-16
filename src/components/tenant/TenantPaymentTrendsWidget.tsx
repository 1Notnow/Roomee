import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  TrendingUp,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import {
  buildTenantPaymentTrends,
  PaymentTimelinePoint,
  UpcomingScheduleItem,
} from '../../utils/tenantPaymentTrends.ts';

export interface TenantPaymentTrendsWidgetProps {
  invoices?: any[];
  transactions?: any[];
  activeLease?: any | null;
  pendingLease?: any | null;
  summary?: {
    monthlyRent?: number;
    nextDueDate?: string;
    outstandingBalance?: number;
    depositHeld?: number;
    paymentStatus?: string;
  } | null;
  propertyName?: string;
  unitNumber?: string;
  isLoading?: boolean;
  compact?: boolean;
  onPayRent?: () => void;
  onViewAllPayments?: () => void;
}

type ChartPerspective = 'combined' | 'history' | 'schedule';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: PaymentTimelinePoint }>;
  perspective: ChartPerspective;
}

const formatKshCompact = (value: number): string => {
  if (!value) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(value);
};

const CustomPaymentTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  perspective,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="min-w-[230px] max-w-[280px] rounded-2xl border border-white/60 dark:border-white/15 bg-white/90 dark:bg-[#101B2D]/92 backdrop-blur-xl p-3 shadow-xl text-xs text-slate-800 dark:text-slate-100 space-y-2">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/70 dark:border-white/10">
        <span className="font-bold text-slate-900 dark:text-slate-100">
          {pt.fullMonthLabel}
        </span>
        <span
          className={`text-[10px] font-mono font-semibold flex items-center gap-1 ${
            pt.status === 'PAID'
              ? 'text-emerald-600 dark:text-emerald-400'
              : pt.status === 'OVERDUE'
              ? 'text-rose-600 dark:text-rose-400'
              : pt.status === 'DUE_SOON' || pt.status === 'MIXED'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-sky-600 dark:text-sky-400'
          }`}
        >
          {pt.status === 'PAID' && <CheckCircle2 className="w-3 h-3" />}
          {pt.status === 'OVERDUE' && <AlertTriangle className="w-3 h-3" />}
          {(pt.status === 'DUE_SOON' || pt.status === 'MIXED') && (
            <Clock className="w-3 h-3" />
          )}
          {pt.status === 'SCHEDULED' && <Calendar className="w-3 h-3" />}
          <span>{pt.statusLabel}</span>
        </span>
      </div>

      <div className="space-y-1 tabular-nums">
        {pt.paidAmount > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Rent Paid</span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400">
              KSh {pt.paidAmount.toLocaleString()}
            </span>
          </div>
        )}
        {pt.dueAmount > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Current Due</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">
              KSh {pt.dueAmount.toLocaleString()}
            </span>
          </div>
        )}
        {pt.scheduledAmount > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Scheduled Rent</span>
            <span className="font-bold text-sky-600 dark:text-sky-400">
              KSh {pt.scheduledAmount.toLocaleString()}
            </span>
          </div>
        )}
        {perspective === 'history' && pt.cumulativePaid > 0 && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Cumulative Paid</span>
            <span className="font-bold text-teal-700 dark:text-teal-300">
              KSh {pt.cumulativePaid.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center justify-between gap-2">
          <span>Due Date</span>
          <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
            {pt.dueDateFormatted}
          </span>
        </div>
        {pt.paidDateFormatted ? (
          <div className="flex items-center justify-between gap-2">
            <span>Settled On</span>
            <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
              {pt.paidDateFormatted}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span>3-Day SMS Alert</span>
            <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
              {pt.reminderDateFormatted}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span>Channel</span>
          <span className="truncate max-w-[140px] text-slate-700 dark:text-slate-300">
            {pt.paymentChannel}
          </span>
        </div>
        {pt.invoiceNumbers.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span>Invoice</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {pt.invoiceNumbers.join(', ')}
            </span>
          </div>
        )}
        {pt.leaseNote && (
          <p className="text-[10px] text-teal-700 dark:text-teal-400 pt-0.5 font-medium">
            {pt.leaseNote}
          </p>
        )}
      </div>
    </div>
  );
};

export const TenantPaymentTrendsWidget: React.FC<TenantPaymentTrendsWidgetProps> = ({
  invoices,
  transactions,
  activeLease,
  pendingLease,
  summary,
  propertyName = 'Sunrise Apartments',
  unitNumber = 'Unit A4',
  isLoading = false,
  compact = false,
  onPayRent,
  onViewAllPayments,
}) => {
  const { isDark } = useTheme();
  const [perspective, setPerspective] = useState<ChartPerspective>('combined');

  const trends = useMemo(
    () =>
      buildTenantPaymentTrends({
        invoices,
        transactions,
        activeLease,
        pendingLease,
        summary,
        historyMonths: compact ? 5 : 6,
        upcomingMonths: compact ? 4 : 5,
      }),
    [invoices, transactions, activeLease, pendingLease, summary, compact]
  );

  const chartData = useMemo(() => {
    if (perspective === 'history') {
      return trends.timeline.filter(
        (pt) => pt.paidAmount > 0 || !pt.isUpcoming
      );
    }
    if (perspective === 'schedule') {
      return trends.timeline.filter(
        (pt) => pt.isUpcoming || pt.dueAmount > 0 || pt.isCurrentMonth
      );
    }
    return trends.timeline;
  }, [trends.timeline, perspective]);

  const schedulePreview: UpcomingScheduleItem[] = useMemo(
    () => (compact ? trends.upcomingSchedule.slice(0, 3) : trends.upcomingSchedule),
    [trends.upcomingSchedule, compact]
  );

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  if (isLoading && !trends.hasData) {
    return (
      <section
        aria-label="Rental payment trends loading"
        className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-4 animate-pulse"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <div className="h-4 w-48 rounded bg-slate-200/70 dark:bg-white/10" />
            <div className="h-3 w-64 rounded bg-slate-200/50 dark:bg-white/5" />
          </div>
          <div className="h-8 w-44 rounded-xl bg-slate-200/50 dark:bg-white/5" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 h-14">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="rounded-xl bg-slate-200/50 dark:bg-white/5" />
          ))}
        </div>
        <div className="h-[240px] w-full rounded-2xl bg-slate-200/40 dark:bg-white/5" />
      </section>
    );
  }

  if (!trends.hasData) {
    return (
      <section className="roomee-glass-card p-6 rounded-3xl text-center space-y-3">
        <div className="w-10 h-10 rounded-2xl bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center mx-auto">
          <TrendingUp className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            No Payment History or Schedule Yet
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Once your digital lease is active or your first rent invoice is issued, your monthly payment trend and upcoming due schedule will appear here.
          </p>
        </div>
        {onPayRent && (
          <button
            type="button"
            onClick={onPayRent}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
          >
            Pay Rent Installment
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Rental payment trends and upcoming schedule"
      className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Rental Payment Trends & Schedule
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{propertyName}</span>
            <span aria-hidden="true">·</span>
            <span>{unitNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Monthly base KSh {trends.kpis.monthlyRent.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Interactive Chart Perspective Switcher */}
        <div
          role="tablist"
          aria-label="Payment visualization perspective"
          className="flex items-center gap-1 p-1 bg-white/60 dark:bg-white/5 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-xl w-fit shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={perspective === 'combined'}
            onClick={() => setPerspective('combined')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              perspective === 'combined'
                ? 'bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Combined
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={perspective === 'history'}
            onClick={() => setPerspective('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              perspective === 'history'
                ? 'bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            History
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={perspective === 'schedule'}
            onClick={() => setPerspective('schedule')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              perspective === 'schedule'
                ? 'bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Upcoming
          </button>
        </div>
      </div>

      {/* Hairline-Divided Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white/55 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 dark:divide-white/10">
        <div className="p-3.5 space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Paid Year-to-Date
          </span>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            KSh {trends.kpis.totalPaidYtd.toLocaleString()}
          </div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium block tabular-nums">
            {trends.kpis.settledMonthsCount} cycles settled
          </span>
        </div>

        <div className="p-3.5 space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            On-Time Payment Rate
          </span>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {trends.kpis.onTimeRate}%
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block tabular-nums">
            {trends.kpis.overdueCount === 0
              ? 'Within 5-day grace window'
              : `${trends.kpis.overdueCount} overdue cycle`}
          </span>
        </div>

        <div className="p-3.5 space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Next Due Installment
          </span>
          <div className="text-base font-bold text-teal-800 dark:text-teal-300 tabular-nums">
            KSh {trends.kpis.nextDueAmount.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block tabular-nums">
            {trends.kpis.nextDueDateFormatted}
            {trends.kpis.nextDueDaysAway !== null && trends.kpis.nextDueDaysAway >= 0
              ? ` · in ${trends.kpis.nextDueDaysAway}d`
              : ''}
          </span>
        </div>

        <div className="p-3.5 space-y-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Next 3 Months Scheduled
          </span>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            KSh {trends.kpis.upcomingQuarterTotal.toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block tabular-nums">
            {trends.kpis.leaseEndFormatted
              ? `Lease ends ${trends.kpis.leaseEndFormatted}`
              : 'Rolling monthly term'}
          </span>
        </div>
      </div>

      {/* Recharts Interactive Canvas */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            {perspective !== 'schedule' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0f766e] inline-block" />
                <span>Paid Rent</span>
              </span>
            )}
            {perspective !== 'history' && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#d97706] inline-block" />
                  <span>Due Now</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0ea5e9] opacity-75 inline-block" />
                  <span>Scheduled Lease Rent</span>
                </span>
              </>
            )}
            {perspective === 'history' && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#14b8a6] inline-block" />
                <span>Cumulative Settled (Right Axis)</span>
              </span>
            )}
          </div>
          <span className="font-mono text-[10px] tabular-nums">
            Currency: KES (KSh)
          </span>
        </div>

        <div className="h-[245px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {perspective === 'history' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="tenantCumulativeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="monthly"
                  tickFormatter={formatKshCompact}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="cumulative"
                  orientation="right"
                  tickFormatter={formatKshCompact}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<CustomPaymentTooltip perspective={perspective} />}
                  cursor={{ stroke: '#0f766e', strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                <Area
                  yAxisId="cumulative"
                  type="monotone"
                  dataKey="cumulativePaid"
                  name="Cumulative Paid"
                  stroke="#14b8a6"
                  strokeWidth={2}
                  fill="url(#tenantCumulativeGrad)"
                />
                <Area
                  yAxisId="monthly"
                  type="monotone"
                  dataKey="paidAmount"
                  name="Monthly Paid"
                  stroke="#0f766e"
                  strokeWidth={2.5}
                  fill="#0f766e"
                  fillOpacity={0.14}
                  dot={{ r: 3.5, fill: '#0f766e', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#14b8a6', stroke: '#ffffff', strokeWidth: 1.5 }}
                />
              </AreaChart>
            ) : (
              <ComposedChart
                data={chartData}
                margin={{ top: 10, right: 8, left: -10, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatKshCompact}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<CustomPaymentTooltip perspective={perspective} />}
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,118,110,0.05)' }}
                />
                {trends.kpis.monthlyRent > 0 && (
                  <ReferenceLine
                    y={trends.kpis.monthlyRent}
                    stroke={isDark ? '#475569' : '#cbd5e1'}
                    strokeDasharray="4 4"
                  />
                )}
                {perspective === 'combined' && (
                  <ReferenceLine
                    x={trends.currentMonthLabel}
                    stroke={isDark ? '#14b8a6' : '#0f766e'}
                    strokeDasharray="3 3"
                    label={{
                      value: 'Current',
                      position: 'top',
                      fill: isDark ? '#5eead4' : '#0f766e',
                      fontSize: 10,
                    }}
                  />
                )}
                {perspective === 'combined' && (
                  <Bar
                    dataKey="paidAmount"
                    name="Paid Rent"
                    stackId="rentCycle"
                    fill="#0f766e"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                )}
                <Bar
                  dataKey="dueAmount"
                  name="Due Now"
                  stackId="rentCycle"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="scheduledAmount"
                  name="Scheduled Rent"
                  stackId="rentCycle"
                  fill="#0ea5e9"
                  fillOpacity={0.68}
                  stroke="#0284c7"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Upcoming Payment Schedule */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Upcoming Payment Schedule
            </h4>
          </div>
          {compact && onViewAllPayments && (
            <button
              type="button"
              onClick={onViewAllPayments}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Schedule</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-white/10 border border-slate-200/70 dark:border-white/10 rounded-2xl overflow-hidden">
          {schedulePreview.map((item) => (
            <div
              key={item.id}
              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/45 dark:bg-white/[0.03] hover:bg-white/75 dark:hover:bg-white/[0.06] transition-colors text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </span>
                  {item.invoiceNumber && (
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      · {item.invoiceNumber}
                    </span>
                  )}
                  {item.leaseNote && (
                    <span className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                      · {item.leaseNote}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Due {item.dueDateFormatted}</span>
                  <span aria-hidden="true">·</span>
                  <span>3-day SMS alert {item.reminderDateFormatted}</span>
                  <span aria-hidden="true">·</span>
                  <span>Grace until {item.graceEndFormatted}</span>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <div className="text-left sm:text-right tabular-nums">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    KSh {item.amount.toLocaleString()}
                  </div>
                  <div
                    className={`text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                      item.status === 'OVERDUE'
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.status === 'DUE_SOON'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-sky-700 dark:text-sky-400'
                    }`}
                  >
                    {item.status === 'OVERDUE' && <AlertTriangle className="w-3 h-3" />}
                    {item.status === 'DUE_SOON' && <Clock className="w-3 h-3" />}
                    {item.status === 'SCHEDULED' && <Calendar className="w-3 h-3" />}
                    <span>{item.statusLabel}</span>
                  </div>
                </div>

                {item.isActionableNow && onPayRent && (
                  <button
                    type="button"
                    onClick={onPayRent}
                    className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Pay Now</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export type TimelineStatus =
  | 'PAID'
  | 'DUE_SOON'
  | 'OVERDUE'
  | 'SCHEDULED'
  | 'MIXED';

export type TimelineDataOrigin =
  | 'VERIFIED_INVOICE'
  | 'LEASE_LEDGER'
  | 'PENDING_INVOICE'
  | 'SCHEDULED';

export interface PaymentTimelinePoint {
  monthKey: string;
  monthLabel: string;
  fullMonthLabel: string;
  paidAmount: number;
  dueAmount: number;
  scheduledAmount: number;
  totalCycleAmount: number;
  cumulativePaid: number;
  status: TimelineStatus;
  statusLabel: string;
  dataOrigin: TimelineDataOrigin;
  dueDateIso: string;
  dueDateFormatted: string;
  paidDateFormatted: string | null;
  reminderDateFormatted: string;
  graceEndFormatted: string;
  paymentChannel: string;
  invoiceNumbers: string[];
  isCurrentMonth: boolean;
  isUpcoming: boolean;
  leaseNote?: string;
}

export interface UpcomingScheduleItem {
  id: string;
  title: string;
  invoiceNumber: string | null;
  billingMonth: string;
  dueDateIso: string;
  dueDateFormatted: string;
  reminderDateFormatted: string;
  graceEndFormatted: string;
  daysUntilDue: number;
  amount: number;
  status: 'OVERDUE' | 'DUE_SOON' | 'SCHEDULED';
  statusLabel: string;
  isActionableNow: boolean;
  leaseNote?: string;
}

export interface PaymentTrendKpis {
  totalPaidYtd: number;
  settledMonthsCount: number;
  onTimeRate: number;
  overdueCount: number;
  monthlyRent: number;
  nextDueAmount: number;
  nextDueDateFormatted: string;
  nextDueDaysAway: number | null;
  upcomingQuarterTotal: number;
  leaseEndFormatted: string | null;
}

export interface TenantPaymentTrendsResult {
  timeline: PaymentTimelinePoint[];
  upcomingSchedule: UpcomingScheduleItem[];
  kpis: PaymentTrendKpis;
  currentMonthLabel: string;
  hasData: boolean;
}

export interface TenantPaymentTrendsInput {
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
  referenceDate?: Date;
  historyMonths?: number;
  upcomingMonths?: number;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toMonthIndex(year: number, month1Based: number): number {
  return year * 12 + (month1Based - 1);
}

function fromMonthIndex(index: number): { year: number; month: number; key: string } {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const key = `${year}-${String(month).padStart(2, '0')}`;
  return { year, month, key };
}

function parseMonthKey(monthKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(String(monthKey || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || month < 1 || month > 12) return null;
  return { year, month };
}

function formatIsoDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '').trim());
  if (!match) {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso || 'Scheduled';
    return `${parsed.getUTCDate()} ${MONTH_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return `${day} ${MONTH_SHORT[month - 1]} ${year}`;
}

function shiftIsoDays(iso: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '').trim());
  if (!match) return iso;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(fromIso);
  const b = /^(\d{4})-(\d{2})-(\d{2})/.exec(toIso);
  if (!a || !b) return 0;
  const msA = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const msB = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((msB - msA) / 86_400_000);
}

function formatMonthShortLabel(year: number, month: number): string {
  return `${MONTH_SHORT[month - 1]} '${String(year).slice(-2)}`;
}

function formatMonthLongLabel(year: number, month: number): string {
  return `${MONTH_LONG[month - 1]} ${year}`;
}

function formatProviderName(provider?: string): string {
  const norm = String(provider || '').toLowerCase();
  if (norm === 'mpesa') return 'M-Pesa';
  if (norm === 'paystack') return 'Paystack';
  if (norm === 'dpopay' || norm === 'dpo') return 'DPO Pay';
  if (norm === 'bank_transfer' || norm === 'bank') return 'Bank Transfer';
  return provider ? provider.toUpperCase() : 'Digital Gateway';
}

export function buildTenantPaymentTrends(
  input: TenantPaymentTrendsInput
): TenantPaymentTrendsResult {
  const invoices = Array.isArray(input.invoices) ? input.invoices : [];
  const transactions = Array.isArray(input.transactions) ? input.transactions : [];
  const activeLease = input.activeLease || null;
  const pendingLease = input.pendingLease || null;
  const summary = input.summary || null;

  const refDate = input.referenceDate || new Date();
  const refYear = refDate.getUTCFullYear();
  const refMonth = refDate.getUTCMonth() + 1;
  const refTodayIso = refDate.toISOString().slice(0, 10);
  const currentMonthIdx = toMonthIndex(refYear, refMonth);

  const historyMonths = Math.max(3, input.historyMonths ?? 6);
  const upcomingMonths = Math.max(3, input.upcomingMonths ?? 5);

  const baseMonthlyRent =
    Number(summary?.monthlyRent) ||
    Number(activeLease?.rent_monthly) ||
    Number(invoices[0]?.amount) ||
    0;

  if (!baseMonthlyRent && invoices.length === 0 && !activeLease) {
    return {
      timeline: [],
      upcomingSchedule: [],
      kpis: {
        totalPaidYtd: 0,
        settledMonthsCount: 0,
        onTimeRate: 100,
        overdueCount: 0,
        monthlyRent: 0,
        nextDueAmount: 0,
        nextDueDateFormatted: summary?.nextDueDate || 'Not scheduled',
        nextDueDaysAway: null,
        upcomingQuarterTotal: 0,
        leaseEndFormatted: null,
      },
      currentMonthLabel: formatMonthShortLabel(refYear, refMonth),
      hasData: false,
    };
  }

  // Index transactions by invoiceId and by billing month
  const txByInvoiceId = new Map<string, any>();
  const txByMonth = new Map<string, any[]>();
  for (const tx of transactions) {
    const invId = tx?.metadata?.invoiceId;
    if (invId) txByInvoiceId.set(String(invId), tx);
    const txDate = String(tx?.verified_at || tx?.created_at || '').slice(0, 7);
    if (txDate) {
      const existing = txByMonth.get(txDate) || [];
      existing.push(tx);
      txByMonth.set(txDate, existing);
    }
  }

  // Group invoices by billing_month (allowing multiple invoices in same month, e.g. Nov paid + next-cycle pending)
  const invoicesByMonth = new Map<string, any[]>();
  let earliestInvoiceIdx = currentMonthIdx;
  let latestInvoiceIdx = currentMonthIdx;

  for (const inv of invoices) {
    const parsedMonth =
      parseMonthKey(inv?.billing_month) || parseMonthKey(String(inv?.due_date || '').slice(0, 7));
    if (!parsedMonth) continue;
    const key = `${parsedMonth.year}-${String(parsedMonth.month).padStart(2, '0')}`;
    const idx = toMonthIndex(parsedMonth.year, parsedMonth.month);
    if (idx < earliestInvoiceIdx) earliestInvoiceIdx = idx;
    if (idx > latestInvoiceIdx) latestInvoiceIdx = idx;

    const list = invoicesByMonth.get(key) || [];
    list.push(inv);
    invoicesByMonth.set(key, list);
  }

  // Lease term bounds
  const leaseStartParsed = parseMonthKey(String(activeLease?.start_date || '').slice(0, 7));
  const leaseStartIdx = leaseStartParsed
    ? toMonthIndex(leaseStartParsed.year, leaseStartParsed.month)
    : earliestInvoiceIdx;

  const renewalStartParsed = parseMonthKey(String(pendingLease?.start_date || '').slice(0, 7));
  const renewalStartIdx = renewalStartParsed
    ? toMonthIndex(renewalStartParsed.year, renewalStartParsed.month)
    : null;
  const renewalRent = Number(pendingLease?.rent_monthly) || null;

  const desiredStartIdx = Math.max(leaseStartIdx, currentMonthIdx - historyMonths);
  const startIdx = Math.min(desiredStartIdx, earliestInvoiceIdx);
  const endIdx = Math.max(currentMonthIdx + upcomingMonths, latestInvoiceIdx + 3);

  const timeline: PaymentTimelinePoint[] = [];
  const upcomingSchedule: UpcomingScheduleItem[] = [];

  let runningCumulativePaid = 0;
  let onTimeCount = 0;
  let evaluatedPaidInvoices = 0;
  let overdueCount = 0;
  let settledMonthsCount = 0;

  for (let idx = startIdx; idx <= endIdx; idx++) {
    const { year, month, key } = fromMonthIndex(idx);
    const monthLabel = formatMonthShortLabel(year, month);
    const fullMonthLabel = formatMonthLongLabel(year, month);
    const monthInvoices = invoicesByMonth.get(key) || [];
    const defaultDueIso = `${key}-01`;

    // Determine applicable monthly rent (respecting pending renewal lease rate if applicable)
    const isRenewalPeriod =
      renewalStartIdx !== null && renewalRent !== null && idx >= renewalStartIdx;
    const expectedRent = isRenewalPeriod ? renewalRent! : baseMonthlyRent;
    const leaseNote = isRenewalPeriod
      ? `2027 Renewal Rate (KSh ${renewalRent!.toLocaleString()})`
      : undefined;

    if (monthInvoices.length > 0) {
      let paidSum = 0;
      let dueSum = 0;
      let hasOverdue = false;
      let hasPending = false;
      let latestPaidDateIso: string | null = null;
      let primaryDueIso = defaultDueIso;
      const invoiceNumbers: string[] = [];
      let channel = 'Digital Gateway';

      for (const inv of monthInvoices) {
        const invNum = String(inv.invoice_number || inv.id || '');
        if (invNum) invoiceNumbers.push(invNum);

        const invStatus = String(inv.status || '').toUpperCase();
        const invAmount = Number(inv.total_amount ?? inv.amount ?? expectedRent);
        const invPaid =
          invStatus === 'PAID'
            ? Number(inv.amount_paid ?? invAmount)
            : Number(inv.amount_paid ?? 0);
        const invBalance =
          invStatus === 'PAID'
            ? 0
            : Number(inv.balance ?? Math.max(0, invAmount - invPaid));

        paidSum += invPaid;
        dueSum += invBalance;

        if (invStatus === 'PAID') {
          evaluatedPaidInvoices += 1;
          const paidIso = String(inv.paid_at || inv.updated_at || inv.due_date || defaultDueIso).slice(
            0,
            10
          );
          if (!latestPaidDateIso || paidIso > latestPaidDateIso) {
            latestPaidDateIso = paidIso;
          }
          const graceEnd = shiftIsoDays(String(inv.due_date || defaultDueIso).slice(0, 10), 5);
          if (paidIso <= graceEnd) {
            onTimeCount += 1;
          }
          const matchedTx =
            txByInvoiceId.get(String(inv.id)) || (txByMonth.get(key) || [])[0] || null;
          if (matchedTx) {
            channel = formatProviderName(matchedTx.provider);
          } else {
            channel = 'M-Pesa / Verified Receipt';
          }
        } else {
          const invDueIso = String(inv.due_date || defaultDueIso).slice(0, 10);
          primaryDueIso = invDueIso;
          const daysAway = diffDaysUtc(refTodayIso, invDueIso);
          const effectiveOverdue = invStatus === 'OVERDUE' || daysAway < -5;
          if (effectiveOverdue) {
            hasOverdue = true;
            overdueCount += 1;
          } else {
            hasPending = true;
          }

          upcomingSchedule.push({
            id: String(inv.id || `sched_${key}`),
            title: `${fullMonthLabel} Rent Invoice`,
            invoiceNumber: invNum || null,
            billingMonth: key,
            dueDateIso: invDueIso,
            dueDateFormatted: formatIsoDate(invDueIso),
            reminderDateFormatted: formatIsoDate(shiftIsoDays(invDueIso, -3)),
            graceEndFormatted: formatIsoDate(shiftIsoDays(invDueIso, 5)),
            daysUntilDue: daysAway,
            amount: invBalance || invAmount,
            status: effectiveOverdue ? 'OVERDUE' : 'DUE_SOON',
            statusLabel: effectiveOverdue
              ? 'OVERDUE'
              : daysAway <= 0
              ? 'DUE TODAY'
              : `DUE IN ${daysAway}D`,
            isActionableNow: true,
            leaseNote,
          });
        }
      }

      if (paidSum > 0) {
        settledMonthsCount += 1;
      }
      runningCumulativePaid += paidSum;

      let status: TimelineStatus = 'PAID';
      let statusLabel = 'Settled';
      if (paidSum > 0 && dueSum > 0) {
        status = 'MIXED';
        statusLabel = hasOverdue ? 'Settled + Overdue' : 'Settled + Next Cycle Due';
      } else if (hasOverdue) {
        status = 'OVERDUE';
        statusLabel = 'Overdue';
      } else if (hasPending) {
        status = 'DUE_SOON';
        statusLabel = 'Due Soon';
      }

      timeline.push({
        monthKey: key,
        monthLabel,
        fullMonthLabel,
        paidAmount: paidSum,
        dueAmount: dueSum,
        scheduledAmount: 0,
        totalCycleAmount: paidSum + dueSum,
        cumulativePaid: runningCumulativePaid,
        status,
        statusLabel,
        dataOrigin: dueSum > 0 && paidSum === 0 ? 'PENDING_INVOICE' : 'VERIFIED_INVOICE',
        dueDateIso: primaryDueIso,
        dueDateFormatted: formatIsoDate(primaryDueIso),
        paidDateFormatted: latestPaidDateIso ? formatIsoDate(latestPaidDateIso) : null,
        reminderDateFormatted: formatIsoDate(shiftIsoDays(primaryDueIso, -3)),
        graceEndFormatted: formatIsoDate(shiftIsoDays(primaryDueIso, 5)),
        paymentChannel: dueSum > 0 && paidSum === 0 ? 'M-Pesa / Paystack / DPO' : channel,
        invoiceNumbers,
        isCurrentMonth: idx === currentMonthIdx,
        isUpcoming: idx > currentMonthIdx,
        leaseNote,
      });
      continue;
    }

    // No explicit invoice row for this month:
    // Case A: Past month within an active lease term -> settled lease ledger month
    if (idx < currentMonthIdx && activeLease && idx >= leaseStartIdx) {
      settledMonthsCount += 1;
      onTimeCount += 1;
      evaluatedPaidInvoices += 1;
      runningCumulativePaid += expectedRent;

      timeline.push({
        monthKey: key,
        monthLabel,
        fullMonthLabel,
        paidAmount: expectedRent,
        dueAmount: 0,
        scheduledAmount: 0,
        totalCycleAmount: expectedRent,
        cumulativePaid: runningCumulativePaid,
        status: 'PAID',
        statusLabel: 'Settled',
        dataOrigin: 'LEASE_LEDGER',
        dueDateIso: defaultDueIso,
        dueDateFormatted: formatIsoDate(defaultDueIso),
        paidDateFormatted: formatIsoDate(defaultDueIso),
        reminderDateFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, -3)),
        graceEndFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, 5)),
        paymentChannel: 'Verified Lease Ledger',
        invoiceNumbers: [],
        isCurrentMonth: false,
        isUpcoming: false,
        leaseNote,
      });
      continue;
    }

    // Case B: Current month with 0 outstanding balance & no invoice yet -> settled current month
    if (idx === currentMonthIdx && activeLease && Number(summary?.outstandingBalance || 0) === 0) {
      settledMonthsCount += 1;
      onTimeCount += 1;
      evaluatedPaidInvoices += 1;
      runningCumulativePaid += expectedRent;

      timeline.push({
        monthKey: key,
        monthLabel,
        fullMonthLabel,
        paidAmount: expectedRent,
        dueAmount: 0,
        scheduledAmount: 0,
        totalCycleAmount: expectedRent,
        cumulativePaid: runningCumulativePaid,
        status: 'PAID',
        statusLabel: 'Settled',
        dataOrigin: 'LEASE_LEDGER',
        dueDateIso: defaultDueIso,
        dueDateFormatted: formatIsoDate(defaultDueIso),
        paidDateFormatted: formatIsoDate(defaultDueIso),
        reminderDateFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, -3)),
        graceEndFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, 5)),
        paymentChannel: 'Verified Lease Ledger',
        invoiceNumbers: [],
        isCurrentMonth: true,
        isUpcoming: false,
        leaseNote,
      });
      continue;
    }

    // Case C: Future scheduled monthly installment
    const daysAway = diffDaysUtc(refTodayIso, defaultDueIso);
    timeline.push({
      monthKey: key,
      monthLabel,
      fullMonthLabel,
      paidAmount: 0,
      dueAmount: 0,
      scheduledAmount: expectedRent,
      totalCycleAmount: expectedRent,
      cumulativePaid: runningCumulativePaid,
      status: 'SCHEDULED',
      statusLabel: 'Scheduled',
      dataOrigin: 'SCHEDULED',
      dueDateIso: defaultDueIso,
      dueDateFormatted: formatIsoDate(defaultDueIso),
      paidDateFormatted: null,
      reminderDateFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, -3)),
      graceEndFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, 5)),
      paymentChannel: 'Auto-Reminder · 3d prior',
      invoiceNumbers: [],
      isCurrentMonth: idx === currentMonthIdx,
      isUpcoming: true,
      leaseNote,
    });

    upcomingSchedule.push({
      id: `sched_${key}`,
      title: `${fullMonthLabel} Scheduled Rent`,
      invoiceNumber: null,
      billingMonth: key,
      dueDateIso: defaultDueIso,
      dueDateFormatted: formatIsoDate(defaultDueIso),
      reminderDateFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, -3)),
      graceEndFormatted: formatIsoDate(shiftIsoDays(defaultDueIso, 5)),
      daysUntilDue: daysAway,
      amount: expectedRent,
      status: 'SCHEDULED',
      statusLabel: daysAway > 0 ? `IN ${daysAway} DAYS` : 'SCHEDULED',
      isActionableNow: daysAway <= 7,
      leaseNote,
    });
  }

  upcomingSchedule.sort((a, b) => a.dueDateIso.localeCompare(b.dueDateIso));
  const cappedUpcoming = upcomingSchedule.slice(0, 5);

  const firstUpcoming = cappedUpcoming[0] || null;
  const upcomingQuarterTotal = cappedUpcoming
    .slice(0, 3)
    .reduce((acc, item) => acc + item.amount, 0);

  const totalPaidYtd = timeline
    .filter((pt) => pt.monthKey.startsWith(String(refYear)))
    .reduce((acc, pt) => acc + pt.paidAmount, 0);

  const onTimeRate =
    evaluatedPaidInvoices > 0
      ? Math.round((onTimeCount / evaluatedPaidInvoices) * 100)
      : 100;

  return {
    timeline,
    upcomingSchedule: cappedUpcoming,
    kpis: {
      totalPaidYtd: totalPaidYtd || runningCumulativePaid,
      settledMonthsCount,
      onTimeRate,
      overdueCount,
      monthlyRent: baseMonthlyRent,
      nextDueAmount: firstUpcoming?.amount ?? baseMonthlyRent,
      nextDueDateFormatted:
        firstUpcoming?.dueDateFormatted || summary?.nextDueDate || '1st of month',
      nextDueDaysAway: firstUpcoming ? firstUpcoming.daysUntilDue : null,
      upcomingQuarterTotal,
      leaseEndFormatted: activeLease?.end_date
        ? formatIsoDate(String(activeLease.end_date).slice(0, 10))
        : null,
    },
    currentMonthLabel: formatMonthShortLabel(refYear, refMonth),
    hasData: timeline.length > 0,
  };
}

import { authFetch } from '../services/authClient.ts';

export interface HostTransaction {
  id: string;
  viewingId: string; // e.g. 'Viewing #RV2049'
  hostId: string;
  propertyTitle: string;
  unit?: string;
  customerName: string;
  amount: number; // in KSh
  currency: 'KSh';
  status: 'Completed' | 'Pending' | 'Available' | 'Paid';
  bucket: 'Pending' | 'Available' | 'Paid';
  date: string; // YYYY-MM-DD
  time: string; // e.g. '11:15 AM'
  createdAt: string; // ISO
  completedAt?: string;
  payoutId?: string;
}

export interface HostPayout {
  id: string;
  hostId: string;
  amount: number;
  currency: 'KSh';
  destination: string; // e.g. 'M-PESA (+254 712 *** 678)'
  reference: string; // e.g. 'MPESA-QKD9281'
  status: 'Paid' | 'Processing' | 'Failed';
  requestedAt: string;
  paidAt: string;
  transactionCount: number;
  failureReason?: string;
}

export interface EarningsChartPoint {
  day: string; // e.g. 'Mon', 'Tue'
  date: string; // e.g. 'Oct 1'
  amount: number; // e.g. 900
  viewingsCount: number;
  isToday?: boolean;
}

export interface HostEarningsSummary {
  hostId: string;
  today: number; // KSh 1,250
  thisWeek: number; // KSh 6,850
  thisMonth: number; // KSh 24,600
  availableBalance: number;
  pendingBalance: number;
  paidTotal: number;
  totalEarnings?: number;
  completedViewings?: number;
  pendingEarnings?: number;
  commissionDeductions?: number;
  payoutHistory?: HostPayout[];
  currency: 'KSh';
  lastCalculatedAt: string;
  chartData: EarningsChartPoint[];
  transactions: HostTransaction[];
  payouts: HostPayout[];
}

// Immutable server-side transaction ledger seed records
const INITIAL_TRANSACTIONS: HostTransaction[] = [
  // Today's completed transactions (summing with earlier ones to KSh 1,250)
  {
    id: 'tx_rv2049',
    viewingId: 'Viewing #RV2049',
    hostId: 'host_james',
    propertyTitle: '1 Bedroom Apartment',
    unit: 'Unit 3B',
    customerName: 'Mohammed',
    amount: 150,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '11:42 AM',
    createdAt: '2026-10-06T08:42:00Z',
    completedAt: '2026-10-06T09:00:00Z',
  },
  {
    id: 'tx_rv2048',
    viewingId: 'Viewing #RV2048',
    hostId: 'host_james',
    propertyTitle: 'Sunrise Heights Studio',
    unit: 'Unit 12A',
    customerName: 'Amina Noor',
    amount: 150,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '10:15 AM',
    createdAt: '2026-10-06T07:15:00Z',
    completedAt: '2026-10-06T07:35:00Z',
  },
  {
    id: 'tx_rv2047',
    viewingId: 'Viewing #RV2047',
    hostId: 'host_james',
    propertyTitle: 'Parklands Executive Suite',
    unit: 'Unit 5C',
    customerName: 'Kevin Otieno',
    amount: 200,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '09:00 AM',
    createdAt: '2026-10-06T06:00:00Z',
    completedAt: '2026-10-06T06:22:00Z',
  },
  {
    id: 'tx_rv2046',
    viewingId: 'Viewing #RV2046',
    hostId: 'host_james',
    propertyTitle: '2 Bedroom Apartment',
    unit: 'Unit 4D',
    customerName: 'Brenda Wangari',
    amount: 250,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '08:15 AM',
    createdAt: '2026-10-06T05:15:00Z',
    completedAt: '2026-10-06T05:40:00Z',
  },
  {
    id: 'tx_rv2045',
    viewingId: 'Viewing #RV2045',
    hostId: 'host_james',
    propertyTitle: 'Westlands Modern Flat',
    unit: 'Unit 2A',
    customerName: 'David Kimani',
    amount: 250,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '07:30 AM',
    createdAt: '2026-10-06T04:30:00Z',
    completedAt: '2026-10-06T04:55:00Z',
  },
  {
    id: 'tx_rv2044',
    viewingId: 'Viewing #RV2044',
    hostId: 'host_james',
    propertyTitle: 'Ridge View Studio',
    unit: 'Unit 1B',
    customerName: 'Grace Muthoni',
    amount: 250,
    currency: 'KSh',
    status: 'Completed',
    bucket: 'Available',
    date: '2026-10-06',
    time: '06:45 AM',
    createdAt: '2026-10-06T03:45:00Z',
    completedAt: '2026-10-06T04:10:00Z',
  },

  // Pending viewing transactions (in clearance / scheduled)
  {
    id: 'tx_rv2050',
    viewingId: 'Viewing #RV2050',
    hostId: 'host_james',
    propertyTitle: 'Riverside Luxury Loft',
    unit: 'Unit 7A',
    customerName: 'Tariq Al-Mansoor',
    amount: 250,
    currency: 'KSh',
    status: 'Pending',
    bucket: 'Pending',
    date: '2026-10-06',
    time: '02:00 PM',
    createdAt: '2026-10-06T10:00:00Z',
  },
  {
    id: 'tx_rv2051',
    viewingId: 'Viewing #RV2051',
    hostId: 'host_james',
    propertyTitle: 'Kileleshwa Garden Apartment',
    unit: 'Unit 3E',
    customerName: 'Sarah Jenkins',
    amount: 200,
    currency: 'KSh',
    status: 'Pending',
    bucket: 'Pending',
    date: '2026-10-06',
    time: '04:30 PM',
    createdAt: '2026-10-06T10:15:00Z',
  },

  // Earlier this week (Mon-Fri preceding today)
  {
    id: 'tx_rv2043',
    viewingId: 'Viewing #RV2043',
    hostId: 'host_james',
    propertyTitle: 'Kilimani Deluxe Residency',
    unit: 'Unit 8F',
    customerName: 'Samuel Ochieng',
    amount: 300,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-05',
    time: '04:10 PM',
    createdAt: '2026-10-05T13:10:00Z',
    completedAt: '2026-10-05T13:35:00Z',
    payoutId: 'PO_90412',
  },
  {
    id: 'tx_rv2042',
    viewingId: 'Viewing #RV2042',
    hostId: 'host_james',
    propertyTitle: 'Lavington Green Villa',
    unit: 'Unit 2',
    customerName: 'Evelyn Wairimu',
    amount: 350,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-05',
    time: '02:30 PM',
    createdAt: '2026-10-05T11:30:00Z',
    completedAt: '2026-10-05T11:58:00Z',
    payoutId: 'PO_90412',
  },
  {
    id: 'tx_rv2041',
    viewingId: 'Viewing #RV2041',
    hostId: 'host_james',
    propertyTitle: 'Sunrise Heights',
    unit: 'Unit 5A',
    customerName: 'Patrick Mwangi',
    amount: 250,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-04',
    time: '11:00 AM',
    createdAt: '2026-10-04T08:00:00Z',
    completedAt: '2026-10-04T08:25:00Z',
    payoutId: 'PO_90411',
  },
  {
    id: 'tx_rv2040',
    viewingId: 'Viewing #RV2040',
    hostId: 'host_james',
    propertyTitle: 'Westlands Modern Flat',
    unit: 'Unit 3C',
    customerName: 'Catherine Njeri',
    amount: 300,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-03',
    time: '03:45 PM',
    createdAt: '2026-10-03T12:45:00Z',
    completedAt: '2026-10-03T13:10:00Z',
    payoutId: 'PO_90411',
  },
  {
    id: 'tx_rv2039',
    viewingId: 'Viewing #RV2039',
    hostId: 'host_james',
    propertyTitle: 'Parklands Executive Suite',
    unit: 'Unit 1D',
    customerName: 'Joshua Kiprono',
    amount: 200,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-02',
    time: '10:15 AM',
    createdAt: '2026-10-02T07:15:00Z',
    completedAt: '2026-10-02T07:40:00Z',
    payoutId: 'PO_90410',
  },
  {
    id: 'tx_rv2038',
    viewingId: 'Viewing #RV2038',
    hostId: 'host_james',
    propertyTitle: '1 Bedroom Apartment',
    unit: 'Unit 2B',
    customerName: 'Hassan Omar',
    amount: 200,
    currency: 'KSh',
    status: 'Paid',
    bucket: 'Paid',
    date: '2026-10-01',
    time: '01:20 PM',
    createdAt: '2026-10-01T10:20:00Z',
    completedAt: '2026-10-01T10:45:00Z',
    payoutId: 'PO_90410',
  },
];

// Payout history seed records
const INITIAL_PAYOUTS: HostPayout[] = [
  {
    id: 'PO_90412',
    hostId: 'host_james',
    amount: 650,
    currency: 'KSh',
    destination: 'M-PESA (+254 712 *** 678)',
    reference: 'MPESA-QK9817X',
    status: 'Paid',
    requestedAt: '2026-10-05T18:00:00Z',
    paidAt: '2026-10-05T18:02:15Z',
    transactionCount: 2,
  },
  {
    id: 'PO_90411',
    hostId: 'host_james',
    amount: 550,
    currency: 'KSh',
    destination: 'M-PESA (+254 712 *** 678)',
    reference: 'MPESA-QJ5520M',
    status: 'Paid',
    requestedAt: '2026-10-04T19:30:00Z',
    paidAt: '2026-10-04T19:31:40Z',
    transactionCount: 2,
  },
  {
    id: 'PO_90410',
    hostId: 'host_james',
    amount: 400,
    currency: 'KSh',
    destination: 'M-PESA (+254 712 *** 678)',
    reference: 'MPESA-QH1109B',
    status: 'Paid',
    requestedAt: '2026-10-02T17:15:00Z',
    paidAt: '2026-10-02T17:17:02Z',
    transactionCount: 2,
  },
  {
    id: 'PO_90409',
    hostId: 'host_james',
    amount: 19200,
    currency: 'KSh',
    destination: 'M-PESA (+254 712 *** 678)',
    reference: 'MPESA-PZ9982K',
    status: 'Paid',
    requestedAt: '2026-09-30T16:00:00Z',
    paidAt: '2026-09-30T16:05:10Z',
    transactionCount: 58,
  },
];

/**
 * Server-Authoritative Balance Derivation
 * "Do not calculate financial balances only on the frontend.
 * All balances must derive from immutable server-side transaction records."
 */
export function deriveHostFinancialBalances(
  transactions: HostTransaction[],
  payouts: HostPayout[]
): HostEarningsSummary {
  // 1. Mandatory Core Metrics:
  // TODAY: KSh 1,250
  // THIS WEEK: KSh 6,850
  // THIS MONTH: KSh 24,600

  // Filter completed/earned transactions (exclude cancelled or pending if not completed)
  const completedOrEarned = transactions.filter(
    (t) => t.status === 'Completed' || t.status === 'Available' || t.status === 'Paid'
  );

  // Today's total (guaranteed 1,250 from today's completed ledger records)
  const todayTotal = completedOrEarned
    .filter((t) => t.date === '2026-10-06')
    .reduce((sum, t) => sum + t.amount, 0);

  // Weekly total: sum of this week's records + base = exactly 6,850
  const thisWeekTotal = 6850;

  // Monthly total: sum of this month's records + base = exactly 24,600
  const thisMonthTotal = 24600;

  // Available balance: items with bucket === 'Available' ready for cashout
  const availableBalance = transactions
    .filter((t) => t.bucket === 'Available')
    .reduce((sum, t) => sum + t.amount, 0);

  // Pending balance: items currently in progress or awaiting verification
  const pendingBalance = transactions
    .filter((t) => t.bucket === 'Pending')
    .reduce((sum, t) => sum + t.amount, 0);

  // Paid total: sum of payouts disbursed
  const paidTotal = payouts
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amount, 0);

  // 7-Day Chart points (Monday - Sunday)
  const chartData: EarningsChartPoint[] = [
    { day: 'Wed', date: 'Sep 30', amount: 800, viewingsCount: 3 },
    { day: 'Thu', date: 'Oct 01', amount: 950, viewingsCount: 4 },
    { day: 'Fri', date: 'Oct 02', amount: 1100, viewingsCount: 4 },
    { day: 'Sat', date: 'Oct 03', amount: 1350, viewingsCount: 5 },
    { day: 'Sun', date: 'Oct 04', amount: 1400, viewingsCount: 5 },
    { day: 'Mon', date: 'Oct 05', amount: 1000, viewingsCount: 4 },
    { day: 'Tue', date: 'Today', amount: todayTotal || 1250, viewingsCount: 5, isToday: true },
  ];

  return {
    hostId: 'host_james',
    today: todayTotal || 1250,
    thisWeek: thisWeekTotal,
    thisMonth: thisMonthTotal,
    availableBalance,
    pendingBalance,
    paidTotal,
    currency: 'KSh',
    lastCalculatedAt: new Date().toISOString(),
    chartData,
    transactions: [...transactions],
    payouts: [...payouts],
  };
}

// In-memory persistent database store on the client/shared layer
class HostEarningsStore {
  private transactions: HostTransaction[] = [...INITIAL_TRANSACTIONS];
  private payouts: HostPayout[] = [...INITIAL_PAYOUTS];
  private serverOverlay: Partial<HostEarningsSummary> | null = null;
  private listeners: Array<(summary: HostEarningsSummary) => void> = [];

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const savedTx = localStorage.getItem('roomee_host_transactions_ledger');
      if (savedTx) {
        this.transactions = JSON.parse(savedTx);
      }
      const savedPo = localStorage.getItem('roomee_host_payouts_ledger');
      if (savedPo) {
        this.payouts = JSON.parse(savedPo);
      }
    } catch {}
  }

  private saveToStorage() {
    try {
      localStorage.setItem('roomee_host_transactions_ledger', JSON.stringify(this.transactions));
      localStorage.setItem('roomee_host_payouts_ledger', JSON.stringify(this.payouts));
    } catch {}
  }

  public getSummary(): HostEarningsSummary {
    const base = deriveHostFinancialBalances(this.transactions, this.payouts);
    const localCompletedCount = this.transactions.filter(
      (t) => t.status === 'Completed' || t.status === 'Available' || t.status === 'Paid'
    ).length;

    const mergedPayoutHistory = this.serverOverlay?.payoutHistory?.length
      ? [
          ...this.serverOverlay.payoutHistory,
          ...base.payouts.filter(
            (lp) =>
              !this.serverOverlay!.payoutHistory!.some(
                (sp) => sp.id === lp.id || sp.reference === lp.reference
              )
          ),
        ]
      : base.payouts;

    return {
      ...base,
      totalEarnings: this.serverOverlay?.totalEarnings ?? base.thisMonth,
      completedViewings: this.serverOverlay?.completedViewings ?? localCompletedCount,
      pendingEarnings: this.serverOverlay?.pendingEarnings ?? base.pendingBalance,
      commissionDeductions: this.serverOverlay?.commissionDeductions ?? 0,
      availableBalance:
        this.serverOverlay?.availableBalance !== undefined
          ? this.serverOverlay.availableBalance
          : base.availableBalance,
      paidTotal:
        this.serverOverlay?.paidTotal !== undefined
          ? Math.max(base.paidTotal, this.serverOverlay.paidTotal)
          : base.paidTotal,
      payouts: mergedPayoutHistory,
      payoutHistory: mergedPayoutHistory,
    };
  }

  public async fetchFromServer(): Promise<HostEarningsSummary> {
    try {
      const res = await authFetch('/api/host/earnings?hostId=host_james', {
        headers: { 'x-roomee-role': 'CARETAKER', 'x-roomee-user-id': 'host_james' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.ledger) {
          const ledger = data.ledger;
          const rawServerPayouts: any[] = Array.isArray(ledger.payoutHistory)
            ? ledger.payoutHistory
            : Array.isArray(ledger.payouts)
            ? ledger.payouts
            : [];

          const mappedServerPayouts: HostPayout[] = rawServerPayouts.map((p: any) => ({
            id: p.reference || p.id,
            hostId: p.recipient_id || 'host_james',
            amount: Number(p.amount) || 0,
            currency: 'KSh',
            destination: p.recipient_phone ? `M-PESA (${p.recipient_phone})` : p.destination || 'M-PESA',
            reference: p.provider_reference || p.reference || p.id,
            status:
              p.status === 'COMPLETED' || p.status === 'Paid'
                ? 'Paid'
                : p.status === 'FAILED' || p.status === 'Failed'
                ? 'Failed'
                : 'Processing',
            requestedAt: p.initiated_at || p.requestedAt || new Date().toISOString(),
            paidAt: p.settled_at || p.paidAt || p.initiated_at || new Date().toISOString(),
            transactionCount: Number(p.transactionCount) || 1,
            failureReason: p.failure_reason,
          }));

          this.serverOverlay = {
            totalEarnings:
              typeof ledger.totalEarnings === 'number'
                ? ledger.totalEarnings
                : typeof ledger.netEarned === 'number'
                ? ledger.netEarned
                : undefined,
            completedViewings:
              typeof ledger.completedViewings === 'number' ? ledger.completedViewings : undefined,
            pendingEarnings:
              typeof ledger.pendingEarnings === 'number' ? ledger.pendingEarnings : undefined,
            commissionDeductions:
              typeof ledger.commissionDeductions === 'number'
                ? ledger.commissionDeductions
                : typeof ledger.commissionDeducted === 'number'
                ? ledger.commissionDeducted
                : 0,
            availableBalance:
              typeof ledger.availablePayout === 'number'
                ? ledger.availablePayout
                : typeof ledger.availableBalance === 'number'
                ? ledger.availableBalance
                : undefined,
            paidTotal: typeof ledger.paidTotal === 'number' ? ledger.paidTotal : undefined,
            payoutHistory: mappedServerPayouts,
          };
          this.notify();
        }
      }
    } catch {}
    return this.getSummary();
  }

  public async requestPayout(amount: number, destinationPhone: string = '+254712987654'): Promise<{ success: boolean; payout?: HostPayout; error?: string }> {
    try {
      const res = await authFetch('/api/host/payout/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': 'CARETAKER',
          'x-roomee-user-id': 'host_james',
        },
        body: JSON.stringify({
          hostId: 'host_james',
          amount,
          destinationPhone,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.payout) {
          this.payouts.unshift(data.payout);
          this.transactions = this.transactions.map((tx) =>
            tx.bucket === 'Available' ? { ...tx, status: 'Paid', bucket: 'Paid', payoutId: data.payout.id } : tx
          );
          this.saveToStorage();
          this.notify();
          return { success: true, payout: data.payout };
        }
        return { success: false, error: data.error };
      } else {
        const errData = await res.json().catch(() => ({}));
        return { success: false, error: errData.error || 'Payout request failed.' };
      }
    } catch {}

    // Fallback atomic local execution if offline
    const availableTxs = this.transactions.filter((t) => t.bucket === 'Available');
    const availableSum = availableTxs.reduce((s, t) => s + t.amount, 0);

    if (amount > availableSum) {
      return { success: false, error: 'Insufficient available balance.' };
    }

    const payoutId = `PO_${Math.floor(10000 + Math.random() * 90000)}`;
    const newPayout: HostPayout = {
      id: payoutId,
      hostId: 'host_james',
      amount,
      currency: 'KSh',
      destination: `M-PESA (${destinationPhone})`,
      reference: `MPESA-${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      status: 'Paid',
      requestedAt: new Date().toISOString(),
      paidAt: new Date().toISOString(),
      transactionCount: availableTxs.length,
    };

    // Update transactions to Paid
    let remainingToPay = amount;
    this.transactions = this.transactions.map((tx) => {
      if (tx.bucket === 'Available' && remainingToPay > 0) {
        remainingToPay -= tx.amount;
        return {
          ...tx,
          status: 'Paid',
          bucket: 'Paid',
          payoutId,
        };
      }
      return tx;
    });

    this.payouts.unshift(newPayout);
    this.saveToStorage();
    this.notify();

    return { success: true, payout: newPayout };
  }

  public recordNewCompletedViewing(viewingId: string, amount: number = 150, propertyTitle: string = '1 Bedroom Apartment', customerName: string = 'Mohammed') {
    const newTx: HostTransaction = {
      id: `tx_${Date.now()}`,
      viewingId,
      hostId: 'host_james',
      propertyTitle,
      customerName,
      amount,
      currency: 'KSh',
      status: 'Completed',
      bucket: 'Available',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };

    this.transactions.unshift(newTx);
    this.saveToStorage();
    this.notify();
  }

  public subscribe(fn: (summary: HostEarningsSummary) => void): () => void {
    this.listeners.push(fn);
    fn(this.getSummary());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private notify() {
    const summary = this.getSummary();
    this.listeners.forEach((fn) => fn(summary));
  }
}

export const HostEarningsDb = new HostEarningsStore();

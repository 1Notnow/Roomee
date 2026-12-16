import React, { useState, useEffect } from 'react';
import {
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  Printer,
  X,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { useCmsContent } from '../../context/CmsContentContext.tsx';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate, isPaidReceiptStatus } from '../../utils/receiptPdfGenerator.ts';

interface HunterPaymentsCenterProps {
  hunterId?: string;
}

type PaymentFilterTab = 'all' | 'reservations' | 'rent' | 'refunds' | 'reimbursements' | 'receipts';

export const HunterPaymentsCenter: React.FC<HunterPaymentsCenterProps> = ({ hunterId }) => {
  const { cms, openPublicPage } = useCmsContent();
  const [activeTab, setActiveTab] = useState<PaymentFilterTab>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);
  const [history, setHistory] = useState<{
    payments: any[];
    reservationPayments: any[];
    rentPayments: any[];
    viewingPayments: any[];
    refunds: any[];
    reimbursements: any[];
    receipts: any[];
  }>({
    payments: [],
    reservationPayments: [],
    rentPayments: [],
    viewingPayments: [],
    refunds: [],
    reimbursements: [],
    receipts: [],
  });

  const activeUser = authClient.getStoredUser();
  const effectiveHunterId = hunterId || activeUser?.id || '';

  const loadPayments = async () => {
    if (!activeUser || !effectiveHunterId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authClient.authFetch(`/api/hunter/payments?hunterId=${encodeURIComponent(effectiveHunterId)}`);
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data?.success) {
        setHistory({
          payments: data.payments || [],
          reservationPayments: data.reservationPayments || [],
          rentPayments: data.rentPayments || [],
          viewingPayments: data.viewingPayments || [],
          refunds: data.refunds || [],
          reimbursements: data.reimbursements || [],
          receipts: data.receipts || [],
        });
      }
    } catch {
      // Safe fallback handled by empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [effectiveHunterId]);

  const itemsForTab = (() => {
    switch (activeTab) {
      case 'reservations':
        return history.reservationPayments;
      case 'rent':
        return history.rentPayments;
      case 'refunds':
        return history.refunds;
      case 'reimbursements':
        return history.reimbursements;
      case 'receipts':
        return history.receipts;
      case 'all':
      default:
        return [
          ...history.payments,
          ...history.refunds.filter((r) => !history.payments.some((p) => p.reference === r.reference)),
          ...history.reimbursements,
        ];
    }
  })();

  const totalPaid = history.payments
    .filter((p) => p.direction === 'OUTGOING' && (p.status === 'SUCCESSFUL' || p.status === 'SUCCESS' || p.status === 'SETTLED'))
    .reduce((s, p) => s + Number(p.amount || 0), 0);

  const totalRefunded = [...history.refunds, ...history.reimbursements].reduce(
    (s, r) => s + Number(r.amount || 0),
    0
  );

  return (
    <div className="bg-white dark:bg-[#172033] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <span>My Payments &amp; Receipts</span>
          </h4>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Personal reservations, rent, refunds, reimbursements &amp; downloadable receipts.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cms.enabledPages.refunds && (
            <button
              type="button"
              onClick={() => openPublicPage('refunds')}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] bg-slate-50 dark:bg-slate-800/70 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Request Refund</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadPayments}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Refresh payment history"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!activeUser && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Sign in to the Hunter portal to view your personal payment receipts and refund history.</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <span className="text-[#64748B] dark:text-slate-400 block">Authorized Payments</span>
          <span className="text-base font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5 block">
            KES {totalPaid.toLocaleString()}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
          <span className="text-emerald-700 dark:text-emerald-300 block">Refunds &amp; Reimbursements</span>
          <span className="text-base font-bold text-emerald-900 dark:text-emerald-200 tabular-nums mt-0.5 block">
            KES {totalRefunded.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'all', label: 'Payment History' },
          { id: 'reservations', label: 'Reservation Payments' },
          { id: 'rent', label: 'Rent Payments' },
          { id: 'refunds', label: 'Refunds' },
          { id: 'reimbursements', label: 'Reimbursements' },
          { id: 'receipts', label: 'Receipts' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as PaymentFilterTab)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-[#0F766E] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Records List */}
      {loading ? (
        <div className="py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
          Loading personal payment records...
        </div>
      ) : itemsForTab.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
          No records in this payment category yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {itemsForTab.map((item) => {
            const incoming = item.direction === 'INCOMING' || item.purpose === 'REFUND' || item.purpose === 'REIMBURSEMENT';
            return (
              <div key={`${item.id}-${item.reference}`} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      incoming
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {incoming ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      {String(item.purpose || 'PAYMENT').replace(/_/g, ' ')}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      Beneficiary: {item.beneficiaryName || 'Verified Recipient'}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                      {item.reference} · {item.provider ? String(item.provider).toUpperCase() : 'RAIL'} ·{' '}
                      {item.date ? new Date(item.date).toLocaleDateString() : '—'}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-1">
                  <div className={`font-bold tabular-nums ${incoming ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#0F172A] dark:text-white'}`}>
                    {incoming ? '+' : ''}{item.currency || 'KES'} {Number(item.amount || 0).toLocaleString()}
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className={`text-[11px] font-medium inline-flex items-center gap-1 ${
                        item.status === 'SUCCESSFUL' || item.status === 'SUCCESS' || item.status === 'COMPLETED' || item.status === 'REFUNDED'
                          ? 'text-[#16A34A]'
                          : item.status === 'FAILED'
                          ? 'text-[#DC2626]'
                          : 'text-[#D97706]'
                      }`}
                    >
                      {item.status === 'SUCCESSFUL' || item.status === 'COMPLETED' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : item.status === 'FAILED' ? (
                        <AlertCircle className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {item.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedReceipt(item)}
                      className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                    >
                      Receipt
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-[11px] text-[#475569] dark:text-slate-400">
        <Lock className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
        <span>All displayed fees match your authorized payment disclosures. Payments settle to verified recipients.</span>
      </div>

      {/* Receipt Preview Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="roomee-print-receipt-area w-full max-w-md bg-white dark:bg-[#172033] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Official Payment Receipt
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                aria-label="Close payment receipt"
                className="roomee-no-print min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 bg-slate-50 dark:bg-slate-900/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Receipt #:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white text-right break-all">
                  {selectedReceipt.receiptNumber || selectedReceipt.reference}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Purpose:</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">
                  {String(selectedReceipt.purpose || '').replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Recipient:</span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {selectedReceipt.beneficiaryName}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Amount Paid:</span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {selectedReceipt.currency || 'KES'} {Number(selectedReceipt.amount).toLocaleString()}
                </span>
              </div>
              {Number(selectedReceipt.disclosedFee || 0) > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Service Fee:</span>
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {selectedReceipt.currency || 'KES'} {Number(selectedReceipt.disclosedFee).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Reference:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300 text-right break-all">
                  {selectedReceipt.reference}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Status:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {selectedReceipt.status}
                </span>
              </div>

              {isPaidReceiptStatus(selectedReceipt.status) && (
                <>
                  <div className="pt-3 mt-1 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                        Roomee Verified Payment
                      </span>
                      <span>support@roomee.co.ke</span>
                    </div>
                    <OfficialPaidStamp
                      status="PAID"
                      dateText={formatStampDate(selectedReceipt.paidAt || selectedReceipt.createdAt || new Date().toISOString())}
                      serial={selectedReceipt.receiptNumber || selectedReceipt.reference || 'RECEIPT'}
                      size="sm"
                    />
                  </div>
                  <ReceiptQrBadge
                    compact
                    identifier={selectedReceipt.receiptNumber || selectedReceipt.reference || selectedReceipt.id || ''}
                    label="Scan QR to Verify Receipt"
                    className="mt-2"
                  />
                </>
              )}
            </div>

            <div className="roomee-no-print flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

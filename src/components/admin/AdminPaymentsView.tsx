import React, { useState } from 'react';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  RotateCcw,
  Send,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Check,
  X
} from 'lucide-react';
import {
  AdminTransaction,
  AdminRefundRequest,
  AdminPayoutBatch,
  PaymentSubcategory,
  AdminControlCenterStore
} from '../../data/adminControlCenterDb.ts';
import { TransactionStatusPill } from '../ui/TransactionStatusPill.tsx';

interface AdminPaymentsViewProps {
  currentSubcat: PaymentSubcategory;
  onSelectSubcat: (subcat: PaymentSubcategory) => void;
  transactions: AdminTransaction[];
  refunds: AdminRefundRequest[];
  payoutBatches: AdminPayoutBatch[];
  onToast: (msg: string) => void;
}

export const AdminPaymentsView: React.FC<AdminPaymentsViewProps> = ({
  currentSubcat,
  onSelectSubcat,
  transactions,
  refunds,
  payoutBatches,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const handleProcessRefund = (refundId: string, approved: boolean) => {
    AdminControlCenterStore.processRefund(
      refundId,
      approved,
      approved ? 'Approved by Admin Ops' : 'Rejected - outside return policy'
    );
    onToast(`Refund ${refundId} ${approved ? 'Approved and queued for M-Pesa reversal' : 'Rejected'}`);
  };

  const handleTriggerPayout = (batchId: string) => {
    AdminControlCenterStore.triggerPayoutBatch(batchId);
    onToast(`Dispatched batch ${batchId} to M-Pesa B2C Gateway!`);
  };

  return (
    <div className="space-y-4">
      {/* Subcategory Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 roomee-glass-panel p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => onSelectSubcat('transactions')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'transactions'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span className="tabular-nums">Transactions ({transactions.length})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('refunds')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'refunds'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="tabular-nums">Refunds ({refunds.filter((r) => r.status === 'PENDING').length} Pending)</span>
          </button>

          <button
            onClick={() => onSelectSubcat('payouts')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'payouts'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Payouts &amp; Bulk B2C</span>
          </button>
        </div>

        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] hidden sm:block font-medium">
          M-Pesa Daraja 3.0 &amp; Pesalink Engine
        </div>
      </div>

      {/* 1. TRANSACTIONS LEDGER */}
      {currentSubcat === 'transactions' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transaction ID, user, reference..."
                className="roomee-glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl outline-hidden"
              />
            </div>
            <div className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold tabular-nums">
              Total Volume: KSh {transactions.reduce((acc, t) => acc + t.amount, 0).toLocaleString()}
            </div>
          </div>

          <div className="roomee-glass-panel rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    <th className="py-3 px-4">Txn ID &amp; Ref</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Parties</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                  {transactions
                    .filter(
                      (t) =>
                        t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        t.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        t.user.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((txn) => (
                      <tr key={txn.id} className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors">
                        <td className="py-3.5 px-4 tabular-nums">
                          <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{txn.id}</div>
                          <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">{txn.reference}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-[10px] px-2 py-0.5 rounded-lg roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] font-semibold">
                            {txn.type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{txn.user}</div>
                          <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">To: {txn.recipient}</div>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                          KSh {txn.amount.toLocaleString()}
                          {txn.fee > 0 && (
                            <span className="block text-[10px] text-[#64748B] dark:text-[#94A3B8] font-normal">
                              +KSh {txn.fee} fee
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {txn.method}
                        </td>
                        <td className="py-3.5 px-4">
                          <TransactionStatusPill status={txn.status} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. REFUNDS QUEUE */}
      {currentSubcat === 'refunds' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-bold uppercase tracking-wider">
              Viewing &amp; Deposit Refund Approvals Queue
            </span>
            <span className="font-medium">Automated M-Pesa B2C Reversal</span>
          </div>

          <div className="space-y-3">
            {refunds.map((ref) => (
              <div
                key={ref.id}
                className="roomee-glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{ref.id}</span>
                    <span className="text-[10px] tabular-nums roomee-glass-panel px-2 py-0.5 rounded-md text-[#64748B] dark:text-[#94A3B8]">
                      Txn: {ref.transactionId}
                    </span>
                    <TransactionStatusPill status={ref.status} />
                  </div>
                  <div className="text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                    User: <strong>{ref.user}</strong> · Amount: <strong className="tabular-nums text-[#0F766E] dark:text-[#14B8A6]">KSh {ref.amount.toLocaleString()}</strong>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] italic">
                    Reason: {ref.reason}
                  </p>
                </div>

                {ref.status === 'PENDING' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleProcessRefund(ref.id, true)}
                      className="px-3 py-1.5 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Refund</span>
                    </button>
                    <button
                      onClick={() => handleProcessRefund(ref.id, false)}
                      className="px-3 py-1.5 bg-red-500/15 hover:bg-[#DC2626] text-[#DC2626] hover:text-white dark:text-red-300 border border-red-500/30 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. PAYOUTS & BULK B2C */}
      {currentSubcat === 'payouts' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-bold uppercase tracking-wider">
              Weekly Dispatches &amp; Landlord Escrow Settlements
            </span>
            <span className="font-medium">Direct Bank &amp; M-Pesa Disbursals</span>
          </div>

          <div className="space-y-3">
            {payoutBatches.map((batch) => (
              <div
                key={batch.id}
                className="roomee-glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{batch.id}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md roomee-glass-panel text-[#64748B] dark:text-[#94A3B8] font-bold">
                      {batch.recipientType}
                    </span>
                    <TransactionStatusPill status={batch.status} />
                  </div>
                  <h4 className="font-bold text-xs text-[#0F172A] dark:text-[#F8FAFC]">{batch.recipientName}</h4>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Channel: {batch.channel} · Scheduled: {batch.scheduledDate}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="sm:text-right">
                    <div className="text-base font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                      KSh {batch.amount.toLocaleString()}
                    </div>
                    <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] block tabular-nums">{batch.unitsCount} recipients</span>
                  </div>

                  {batch.status !== 'PAID' && (
                    <button
                      onClick={() => handleTriggerPayout(batch.id)}
                      className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-sm shrink-0"
                    >
                      Process Payout
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

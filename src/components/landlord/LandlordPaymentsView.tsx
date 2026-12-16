import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  ShieldCheck,
  Download,
  RefreshCw,
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Receipt,
  Check,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { TransactionStatusPill } from '../ui/TransactionStatusPill.tsx';
import {
  buildPaymentVerifyUrl,
  openPaymentVerifyModal,
} from '../../utils/receiptPdfGenerator.ts';

interface LandlordPaymentsViewProps {
  landlordId?: string;
}

export const LandlordPaymentsView: React.FC<LandlordPaymentsViewProps> = ({ landlordId }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settlements, setSettlements] = useState<any | null>(null);
  const [copiedVerifyRef, setCopiedVerifyRef] = useState<string | null>(null);

  const handleCopyVerifyLink = async (identifier: string) => {
    const clean = String(identifier || '').trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(buildPaymentVerifyUrl(clean));
      setCopiedVerifyRef(clean);
      window.setTimeout(() => setCopiedVerifyRef(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const storedUser = authClient.getStoredUser();
  const effectiveLandlordId = storedUser?.id || landlordId || 'landlord_peter';

  const loadSettlements = async () => {
    setLoading(true);
    setError(null);
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const res = await authClient.authFetch(
          `/api/landlord/payments?landlordId=${encodeURIComponent(effectiveLandlordId)}`,
          {
            headers: {
              Accept: 'application/json',
              'x-roomee-role': 'LANDLORD',
              'x-roomee-user-id': effectiveLandlordId,
            },
          }
        );

        const contentType = res.headers.get('content-type') || '';
        const rawText = await res.text();
        const trimmed = rawText.trim();
        const looksLikeHtml =
          trimmed.startsWith('<') || !contentType.toLowerCase().includes('application/json');

        if (looksLikeHtml) {
          if (attempt < maxAttempts) {
            await new Promise((r) => window.setTimeout(r, 450 * attempt));
            continue;
          }
          setError(
            res.status >= 500
              ? 'Payment gateway is temporarily restarting. Please tap Retry in a moment.'
              : 'Received an unexpected non-JSON response from the payments service. Please tap Retry.'
          );
          break;
        }

        const data = JSON.parse(rawText);
        if (!res.ok || !data.success) {
          if (res.status >= 500 && attempt < maxAttempts) {
            await new Promise((r) => window.setTimeout(r, 450 * attempt));
            continue;
          }
          setError(data.error || 'Unable to load landlord settlements.');
        } else {
          setSettlements(data.settlements);
        }
        break;
      } catch (err: any) {
        if (attempt < maxAttempts) {
          await new Promise((r) => window.setTimeout(r, 450 * attempt));
          continue;
        }
        setError(err?.message || 'Network error fetching landlord settlement ledger.');
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    void loadSettlements();
  }, [effectiveLandlordId]);

  const handleExportCsv = () => {
    if (!settlements) return;
    const txs = settlements.transactionHistory || settlements.transactions || [];
    const headers = ['Reference', 'Purpose', 'Customer', 'Unit', 'Gross Amount', 'Applicable Fees', 'Net Settlement', 'Provider', 'Status', 'Date'];
    const rows = txs.map((t: any) => [
      t.reference || t.id,
      t.purpose,
      `"${t.customer_name || ''}"`,
      t.unit_id || 'N/A',
      t.amount,
      t.platform_fee || 0,
      t.net_amount ?? t.amount - (t.platform_fee || 0),
      t.provider,
      t.status,
      t.created_at,
    ]);
    const csv = [headers.join(','), ...rows.map((r: any[]) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roomee-landlord-settlements-${effectiveLandlordId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="roomee-glass-card p-8 rounded-3xl text-center text-sm text-slate-500 dark:text-slate-400">
        Loading verified landlord financial center...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 dark:bg-rose-950/30 p-5 rounded-3xl border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadSettlements()}
          className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer self-end sm:self-center shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const beneficiary = settlements?.beneficiaryAccount;
  const transactions = settlements?.transactionHistory || settlements?.transactions || [];
  const payouts = settlements?.payouts || [];

  return (
    <div className="space-y-5 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
            Landlord Financial Center
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Rent received, protected deposits, applicable commission disclosures, and verified payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openPaymentVerifyModal('')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl border border-teal-500/40 bg-teal-50/90 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify Payment</span>
          </button>
          <button
            type="button"
            onClick={loadSettlements}
            className="min-h-[38px] px-3 py-2 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer hover:border-teal-500/40"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Beneficiary Verification Status Banner */}
      {beneficiary && (
        <div
          className={`p-3.5 rounded-2xl border backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            beneficiary.verificationStatus === 'VERIFIED'
              ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
              : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <div>
              <div className="font-semibold">
                Settlement Account: {beneficiary.payoutAccount} ({beneficiary.payoutChannel})
              </div>
              <div className="text-[11px] opacity-85">
                {beneficiary.beneficiaryName} · Verification status: {beneficiary.verificationStatus}
              </div>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/80 dark:bg-slate-900/70 border border-current self-start sm:self-center">
            {beneficiary.verificationStatus}
          </span>
        </div>
      )}

      {/* 7 Financial Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Rent Received</span>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            KES {Number(settlements?.rentReceived || 0).toLocaleString()}
          </div>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Security Deposits</span>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            KES {Number(settlements?.securityDeposits || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block">Escrow protected (0% fee)</span>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Property Reservations</span>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            KES {Number(settlements?.propertyReservations || 0).toLocaleString()}
          </div>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Property Income</span>
          <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            KES {Number(settlements?.propertyIncome || 0).toLocaleString()}
          </div>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Applicable Fees</span>
          <div className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            - KES {Number(settlements?.applicableFees || 0).toLocaleString()}
          </div>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl border-2 border-teal-500/70 space-y-1">
          <span className="text-xs font-medium text-teal-700 dark:text-teal-400">Net Settlement</span>
          <div className="text-lg font-bold text-teal-900 dark:text-teal-200 tabular-nums">
            KES {Number(settlements?.netSettlement || 0).toLocaleString()}
          </div>
        </div>
        <div className="roomee-glass-card p-4 rounded-2xl space-y-1 col-span-2 sm:col-span-1 lg:col-span-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Payouts</span>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            KES {Number(settlements?.pendingPayouts || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Disbursed to date: KES {Number(settlements?.totalDisbursed || 0).toLocaleString()}
          </span>
        </div>
      </div>

      {/* Transaction History */}
      <div className="roomee-glass-card rounded-3xl overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Property Settlement Transaction History</span>
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{transactions.length} transactions</span>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-white/10">
          {transactions.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No settled rent or security deposit transactions recorded on this landlord account yet.
            </div>
          ) : (
            transactions.map((t: any) => (
              <div key={t.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-slate-900 dark:text-white truncate">
                      {t.reference || t.id}
                    </div>
                    <div className="font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                      {t.purpose} · {t.customer_name} {t.unit_id ? `(${t.unit_id})` : ''}
                    </div>
                  </div>
                  <TransactionStatusPill status={t.status} />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] bg-slate-50/80 dark:bg-white/[0.04] p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                  <div>
                    <span className="text-slate-400 block">Gross</span>
                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-semibold">
                      {t.currency} {Number(t.amount).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Fee</span>
                    <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {t.platform_fee ? `-${t.currency} ${Number(t.platform_fee).toLocaleString()}` : 'Exempt'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block">Net</span>
                    <span className="font-mono tabular-nums font-bold text-teal-700 dark:text-teal-300">
                      {t.currency} {Number(t.net_amount ?? t.amount - (t.platform_fee || 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      openPaymentVerifyModal(t.receipt_number || t.internal_reference || t.reference || t.id)
                    }
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Verify</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyVerifyLink(t.receipt_number || t.internal_reference || t.reference || t.id)
                    }
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedVerifyRef === (t.receipt_number || t.internal_reference || t.reference || t.id) ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Copied Link</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4">Tenant / Payer</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4 text-right">Gross</th>
                <th className="py-3 px-4 text-right">Fee</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Verify Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10 text-slate-700 dark:text-slate-300">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    No settled rent or security deposit transactions recorded on this landlord account yet.
                  </td>
                </tr>
              ) : (
                transactions.map((t: any) => {
                  const verifyId = t.receipt_number || t.internal_reference || t.reference || t.id;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                        {t.reference || t.id}
                      </td>
                      <td className="py-3 px-4 font-medium">{t.purpose}</td>
                      <td className="py-3 px-4">{t.customer_name}</td>
                      <td className="py-3 px-4 font-mono">{t.unit_id || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {t.currency} {Number(t.amount).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        {t.platform_fee ? `-${t.currency} ${Number(t.platform_fee).toLocaleString()}` : 'Exempt'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-teal-700 dark:text-teal-400">
                        {t.currency} {Number(t.net_amount ?? t.amount - (t.platform_fee || 0)).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <TransactionStatusPill status={t.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPaymentVerifyModal(verifyId)}
                            className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Verify</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyVerifyLink(verifyId)}
                            title="Copy payment verification link"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            {copiedVerifyRef === verifyId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payout Disbursements History */}
      {payouts.length > 0 && (
        <div className="roomee-glass-card rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-white/10">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Disbursed Payout History</span>
            </h3>
          </div>

          {/* Mobile Payout Cards */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-white/10">
            {payouts.map((po: any) => (
              <div key={po.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white truncate">{po.reference}</div>
                  <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                    {po.provider} · {new Date(po.settled_at || po.initiated_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {po.currency} {Number(po.amount).toLocaleString()}
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <TransactionStatusPill status={po.status} />
                    <button
                      type="button"
                      onClick={() => openPaymentVerifyModal(po.reference || po.id)}
                      className="px-2 py-0.5 rounded-md bg-teal-600/15 text-teal-800 dark:text-teal-300 font-semibold text-[10px] cursor-pointer"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Payout Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Payout Ref</th>
                  <th className="py-2.5 px-4">Rail</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4 text-right">Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {payouts.map((po: any) => (
                  <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">{po.reference}</td>
                    <td className="py-2.5 px-4 font-mono uppercase text-slate-600 dark:text-slate-300">{po.provider}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {po.currency} {Number(po.amount).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <TransactionStatusPill status={po.status} />
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {new Date(po.settled_at || po.initiated_at).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openPaymentVerifyModal(po.reference || po.id)}
                        className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Verify</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

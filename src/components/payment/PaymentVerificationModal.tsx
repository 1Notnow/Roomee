import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { HostEarningsDb } from '../../data/hostEarningsDb.ts';
import { ReservationClientDb } from '../../data/reservationClientDb.ts';
import { AgentDb } from '../../data/agentDb.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import {
  buildPaymentVerifyUrl,
  computeReceiptChecksum,
  formatCleanPaymentMethod,
  formatStampDate,
} from '../../utils/receiptPdfGenerator.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';

export interface VerifiedPaymentRecord {
  source: string;
  transactionId: string;
  receiptNumber: string;
  internalReference: string;
  providerReference?: string;
  invoiceNumber?: string;
  status: 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  rawStatus: string;
  stampLabel: string;
  isPaid: boolean;
  amount: number;
  currency: string;
  platformFee?: number;
  netAmount?: number;
  purpose: string;
  provider: string;
  payerName: string;
  payerPhone?: string;
  payerEmail?: string;
  beneficiaryName: string;
  beneficiaryType?: string;
  propertyName?: string;
  unitId?: string;
  billingPeriod?: string;
  paidAt: string;
  checksum: string;
  matchedField: string;
}

interface PaymentVerificationModalProps {
  mode?: 'modal' | 'page';
  isOpen?: boolean;
  initialQuery?: string;
  onClose?: () => void;
}

function searchClientFallbackStores(rawQuery: string): VerifiedPaymentRecord | null {
  const clean = String(rawQuery || '').trim();
  if (!clean) return null;
  const norm = clean.toUpperCase();
  const eq = (val?: string | null) => Boolean(val && String(val).trim().toUpperCase() === norm);

  // 1. Host Earnings local/cached summary
  const hostSummary = HostEarningsDb.getSummary();
  for (const tx of hostSummary.transactions) {
    if (
      eq(tx.id) ||
      eq(tx.viewingId) ||
      eq(`LEDGER_${tx.id}`) ||
      eq(tx.viewingId.replace(/\s+/g, ''))
    ) {
      const isPaid = tx.bucket === 'Paid' || tx.bucket === 'Available' || tx.status === 'Completed' || tx.status === 'Paid';
      const status = isPaid ? 'PAID' : 'PENDING';
      return {
        source: 'HOST_EARNINGS',
        transactionId: tx.id,
        receiptNumber: tx.viewingId,
        internalReference: tx.id,
        status,
        rawStatus: tx.status,
        stampLabel: isPaid ? 'PAID' : 'PENDING',
        isPaid,
        amount: Number(tx.amount) || 0,
        currency: 'KES',
        netAmount: Number(tx.amount) || 0,
        purpose: 'VIEWING_FEE',
        provider: 'M-PESA',
        payerName: tx.customerName || 'Property Hunter',
        beneficiaryName: 'Authorized Viewing Host',
        beneficiaryType: 'HOST',
        propertyName: tx.propertyTitle,
        unitId: tx.unit,
        paidAt: tx.completedAt || tx.createdAt,
        checksum: computeReceiptChecksum(tx.viewingId, Number(tx.amount) || 0),
        matchedField: eq(tx.id) ? 'Transaction ID' : 'Receipt Reference',
      };
    }
  }

  for (const po of hostSummary.payouts) {
    if (eq(po.id) || eq(po.reference)) {
      const isPaid = po.status === 'Paid';
      const status = isPaid ? 'PAID' : po.status === 'Failed' ? 'FAILED' : 'PENDING';
      return {
        source: 'HOST_PAYOUT',
        transactionId: po.id,
        receiptNumber: po.reference,
        internalReference: po.reference,
        providerReference: po.reference,
        status,
        rawStatus: po.status,
        stampLabel: isPaid ? 'PAID' : po.status.toUpperCase(),
        isPaid,
        amount: Number(po.amount) || 0,
        currency: 'KES',
        netAmount: Number(po.amount) || 0,
        purpose: 'HOST_PAYOUT',
        provider: 'MPESA_B2C',
        payerName: 'Roomee Host Settlement Treasury',
        beneficiaryName: 'Verified Host',
        beneficiaryType: 'HOST',
        paidAt: po.paidAt || po.requestedAt,
        checksum: computeReceiptChecksum(po.reference, Number(po.amount) || 0),
        matchedField: eq(po.id) ? 'Payout ID' : 'Payout Reference',
      };
    }
  }

  // 2. Customer Reservations local cache
  const reservations = ReservationClientDb.getAll();
  for (const r of reservations) {
    if (eq(r.id) || eq(r.providerReference)) {
      const isPaid = r.paymentStatus === 'PAID';
      return {
        source: 'RESERVATION_CLIENT',
        transactionId: r.id,
        receiptNumber: r.id,
        internalReference: r.id,
        providerReference: r.providerReference,
        status: isPaid ? 'PAID' : 'PENDING',
        rawStatus: r.paymentStatus,
        stampLabel: isPaid ? 'PAID' : 'PENDING',
        isPaid,
        amount: Number(r.paymentAmount) || 0,
        currency: 'KES',
        netAmount: Number(r.paymentAmount) || 0,
        purpose: 'RESERVATION',
        provider: formatCleanPaymentMethod(r.paymentMethod).toUpperCase(),
        payerName: 'Roomee Customer',
        beneficiaryName: r.hostName || 'Roomee Escrow',
        beneficiaryType: 'LANDLORD',
        propertyName: r.propertyTitle,
        unitId: r.unitId,
        paidAt: r.confirmedAt || r.createdAt,
        checksum: computeReceiptChecksum(r.id, Number(r.paymentAmount) || 0),
        matchedField: eq(r.providerReference) ? 'Confirmation ID' : 'Reservation Receipt ID',
      };
    }
  }

  // 3. Agent Reservation Commission Ledger cache
  const agentRes = AgentDb.getReservations();
  for (const ar of agentRes) {
    if (eq(ar.id) || eq(ar.reservationCode)) {
      return {
        source: 'AGENCY_COMMISSION',
        transactionId: ar.id,
        receiptNumber: ar.reservationCode,
        internalReference: ar.reservationCode,
        status: 'PAID',
        rawStatus: ar.status,
        stampLabel: 'PAID',
        isPaid: true,
        amount: Number(ar.depositAmount || 1000),
        currency: 'KES',
        netAmount: Number(ar.depositAmount || 1000),
        purpose: 'RESERVATION_COMMISSION',
        provider: 'M-PESA',
        payerName: ar.tenantName,
        beneficiaryName: 'Verified Agency Escrow',
        beneficiaryType: 'AGENCY',
        propertyName: ar.unitTitle,
        unitId: ar.unitNumber,
        paidAt: new Date().toISOString(),
        checksum: computeReceiptChecksum(ar.reservationCode, Number(ar.depositAmount || 1000)),
        matchedField: 'Reservation Code',
      };
    }
  }

  return null;
}

export const PaymentVerificationModal: React.FC<PaymentVerificationModalProps> = ({
  mode = 'modal',
  isOpen = true,
  initialQuery = '',
  onClose,
}) => {
  const { isDark } = useTheme();
  const [queryInput, setQueryInput] = useState<string>(initialQuery);
  const [loading, setLoading] = useState<boolean>(false);
  const [record, setRecord] = useState<VerifiedPaymentRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const runVerification = useCallback(async (rawTarget: string) => {
    const clean = String(rawTarget || '').trim();
    if (!clean) {
      setRecord(null);
      setErrorMsg('Enter a Transaction ID, Receipt Number, or Reference to authenticate payment.');
      setHasSearched(true);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setHasSearched(true);

    try {
      const token = authClient.getStoredToken();
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(
        `/api/payments/authenticate?q=${encodeURIComponent(clean)}`,
        { headers }
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.payment) {
        setRecord(data.payment as VerifiedPaymentRecord);
        setErrorMsg(null);
        setLoading(false);
        return;
      }

      const clientFallback = searchClientFallbackStores(clean);
      if (clientFallback) {
        setRecord(clientFallback);
        setErrorMsg(null);
        setLoading(false);
        return;
      }

      setRecord(null);
      setErrorMsg(
        data?.error ||
          `No payment record matched "${clean}". Check the Transaction ID, Receipt Number, or Reference.`
      );
    } catch {
      const clientFallback = searchClientFallbackStores(clean);
      if (clientFallback) {
        setRecord(clientFallback);
        setErrorMsg(null);
      } else {
        setRecord(null);
        setErrorMsg('Unable to reach payment verification ledger right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setQueryInput(initialQuery);
    if (isOpen && initialQuery.trim()) {
      void runVerification(initialQuery);
    } else if (isOpen && !initialQuery.trim()) {
      setRecord(null);
      setErrorMsg(null);
      setHasSearched(false);
    }
  }, [initialQuery, isOpen, runVerification]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runVerification(queryInput);
  };

  const handleCopyShareLink = async () => {
    if (!record) return;
    const url = buildPaymentVerifyUrl(record.receiptNumber || record.internalReference || record.transactionId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const formattedDate = record?.paidAt
    ? new Date(record.paidAt).toLocaleString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Verified';

  const bodyContent = (
    <div className="space-y-4">
      {/* Lookup Form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          Transaction ID, Receipt Number, or Payment Reference
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. RCT-202611A4, RM-TX-..., QGH789KLM2"
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-xs sm:text-sm font-mono bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F766E] dark:focus:border-[#14B8A6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Authenticate</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Lookup Hints for Earners */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Sample IDs:</span>
          {['RCT-202611A4', 'RM-RES-20491', 'MPESA-QKD9281', 'tx_rv2049'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQueryInput(sample);
                void runVerification(sample);
              }}
              className="font-mono text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {/* Loading Indicator */}
      {loading && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-2 text-center">
          <Loader2 className="w-6 h-6 text-[#0F766E] dark:text-[#14B8A6] animate-spin" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Authenticating payment signature against Roomee Ledger...
          </p>
        </div>
      )}

      {/* Error / Not Found State */}
      {!loading && errorMsg && hasSearched && (
        <div className="p-4 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <h4 className="text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-200">
              Payment Could Not Be Authenticated
            </h4>
            <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
              {errorMsg}
            </p>
          </div>
        </div>
      )}

      {/* Authenticated Payment Certificate */}
      {!loading && record && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden shadow-xs space-y-0">
          {/* Status Banner */}
          <div
            className={`px-4 py-3.5 border-b flex items-center justify-between gap-3 ${
              record.isPaid
                ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
                : record.status === 'FAILED'
                ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60'
                : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {record.isPaid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : record.status === 'FAILED' ? (
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div className="min-w-0">
                <span
                  className={`text-xs sm:text-sm font-bold block ${
                    record.isPaid
                      ? 'text-emerald-900 dark:text-emerald-200'
                      : record.status === 'FAILED'
                      ? 'text-rose-900 dark:text-rose-200'
                      : 'text-amber-900 dark:text-amber-200'
                  }`}
                >
                  {record.isPaid
                    ? 'Authentic Roomee Payment Verified'
                    : record.status === 'FAILED'
                    ? 'Transaction Failed / Unsettled'
                    : 'Payment Pending Confirmation'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate block">
                  Matched by {record.matchedField} · {record.checksum}
                </span>
              </div>
            </div>

            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide shrink-0 ${
                record.isPaid
                  ? 'bg-emerald-600 text-white'
                  : record.status === 'FAILED'
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {record.stampLabel}
            </span>
          </div>

          {/* Main Details & Stamp */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Authenticated Amount
                </span>
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6] mt-0.5">
                  {record.currency} {Number(record.amount || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                  {String(record.purpose || '').replace(/_/g, ' ')} · {formatCleanPaymentMethod(record.provider)}
                </span>
              </div>

              <OfficialPaidStamp
                status={record.status}
                dateText={formatStampDate(record.paidAt)}
                serial={record.receiptNumber || record.internalReference}
                size="sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Receipt Number
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white break-all">
                    {record.receiptNumber}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Transaction ID
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 break-all">
                    {record.transactionId}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Internal Reference
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 break-all">
                    {record.internalReference}
                  </span>
                </div>
                {record.providerReference && (
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Confirmation ID
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 break-all">
                      {record.providerReference}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-white/10 space-y-1.5">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Paid By
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    {record.payerName}
                  </span>
                  {record.payerPhone && (
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 block">
                      {record.payerPhone}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Beneficiary / Earner
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    {record.beneficiaryName}
                  </span>
                </div>
                {(record.propertyName || record.unitId) && (
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Property &amp; Unit
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 block">
                      {[record.propertyName, record.unitId].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Verified Timestamp
                  </span>
                  <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums block">
                    {formattedDate}
                  </span>
                </div>
              </div>
            </div>

            <ReceiptQrBadge
              identifier={record.receiptNumber || record.internalReference || record.transactionId}
              label="Share or Re-Scan Official Payment QR"
              onVerify={(id) => void runVerification(id)}
              compact
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono">Signature: {record.checksum}</span>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Verification Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Shareable Verify Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (mode === 'page') {
    return (
      <div className="min-h-screen roomee-ambient-canvas text-slate-900 dark:text-slate-100 flex flex-col">
        <header className="roomee-glass-nav border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-30">
          <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Roomee Portal</span>
          </button>
        </header>

        <main className="flex-1 flex items-start justify-center p-4 sm:p-8">
          <div className="w-full max-w-2xl roomee-glass-modal rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl border border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200/70 dark:border-white/10">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Roomee Payment Authentication
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Instant verification for landlords, hosts, agents, and tenants
                </p>
              </div>
            </div>

            {bodyContent}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] flex flex-col roomee-glass-modal rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Verify Payment Authenticity"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Verify &amp; Authenticate Payment
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Look up any Transaction ID, Receipt Number, or Reference
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment verifier"
            className="min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-6 flex-1">{bodyContent}</div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Printer,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  OfficialReceiptData,
  buildPaymentVerifyUrl,
  downloadReceiptAsPdf,
  formatCleanPaymentMethod,
  formatStampDate,
  generateReceiptQrDataUrl,
  generateReceiptQrSvgMarkup,
  getPaidStampSvgMarkup,
  openPaymentVerifyModal,
  resolveStampAppearance,
} from '../../utils/receiptPdfGenerator.ts';

export type { OfficialReceiptData };

const STAMP_SIZE_CLASS: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-16 h-16 sm:w-20 sm:h-20',
  sm: 'w-20 h-20 sm:w-24 sm:h-24',
  md: 'w-24 h-24 sm:w-28 sm:h-28',
  lg: 'w-28 h-28 sm:w-32 sm:h-32',
};

export const OfficialPaidStamp: React.FC<{
  status?: string;
  dateText?: string;
  serial?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({
  status = 'PAID',
  dateText,
  serial = 'ROOMEE',
  size = 'md',
  className = '',
}) => {
  const { ink, label } = resolveStampAppearance(status);
  const resolvedDate = dateText || formatStampDate(new Date().toISOString());
  const uid = serial.replace(/[^A-Za-z0-9]/g, '').slice(-8) || 'STAMP';
  const sizeClass = STAMP_SIZE_CLASS[size];

  return (
    <div
      className={`select-none pointer-events-none shrink-0 ${className}`}
      aria-label={`Verification stamp: ${label}`}
    >
      <svg
        width="112"
        height="112"
        viewBox="0 0 180 180"
        xmlns="http://www.w3.org/2000/svg"
        className={`${sizeClass} opacity-95`}
      >
        <defs>
          <path id={`topArc-${uid}`} d="M 30,90 A 60,60 0 1,1 150,90" />
          <path id={`botArc-${uid}`} d="M 152,92 A 62,62 0 1,1 28,92" />
        </defs>

        <circle cx="90" cy="90" r="82" fill="none" stroke={ink} strokeWidth="3.2" />
        <circle cx="90" cy="90" r="76" fill="none" stroke={ink} strokeWidth="1.2" />
        <circle
          cx="90"
          cy="90"
          r="52"
          fill="none"
          stroke={ink}
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        <text
          fill={ink}
          fontSize="10.2"
          fontWeight="800"
          letterSpacing="1.8"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          <textPath href={`#topArc-${uid}`} startOffset="50%" textAnchor="middle">
            ROOMEE VERIFIED
          </textPath>
        </text>

        <text
          fill={ink}
          fontSize="8.8"
          fontWeight="700"
          letterSpacing="1.6"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          <textPath href={`#botArc-${uid}`} startOffset="50%" textAnchor="middle">
            NAIROBI · KENYA
          </textPath>
        </text>

        <g transform="rotate(-9 90 90)">
          <rect
            x="16"
            y="66"
            width="148"
            height="48"
            rx="6"
            className="fill-white dark:fill-slate-900"
            fillOpacity="0.96"
            stroke={ink}
            strokeWidth="2.6"
          />
          <rect
            x="20"
            y="70"
            width="140"
            height="40"
            rx="4"
            fill="none"
            stroke={ink}
            strokeWidth="1"
          />
          <text
            x="90"
            y="88"
            textAnchor="middle"
            fill={ink}
            fontSize="14.5"
            fontWeight="900"
            letterSpacing="1.6"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {label}
          </text>
          <text
            x="90"
            y="103"
            textAnchor="middle"
            fill={ink}
            fontSize="8.5"
            fontWeight="700"
            letterSpacing="1.1"
            fontFamily="ui-monospace, SFMono-Regular, monospace"
          >
            {resolvedDate}
          </text>
        </g>
      </svg>
    </div>
  );
};

export const ReceiptQrBadge: React.FC<{
  identifier: string;
  label?: string;
  compact?: boolean;
  onVerify?: (id: string) => void;
  className?: string;
}> = ({
  identifier,
  label = 'Scan QR to Verify',
  compact = false,
  onVerify,
  className = '',
}) => {
  const cleanId = String(identifier || '').trim();
  const [qrSrc, setQrSrc] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    if (!cleanId) {
      setQrSrc('');
      return;
    }
    void generateReceiptQrDataUrl(cleanId, compact ? 132 : 168)
      .then((url) => {
        if (active) setQrSrc(url);
      })
      .catch(() => {
        if (active) setQrSrc('');
      });
    return () => {
      active = false;
    };
  }, [cleanId, compact]);

  if (!cleanId) return null;
  const verifyUrl = buildPaymentVerifyUrl(cleanId);

  const handleCopyVerifyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleVerifyClick = () => {
    if (onVerify) {
      onVerify(cleanId);
    } else {
      openPaymentVerifyModal(cleanId);
    }
  };

  return (
    <div
      className={`flex items-center gap-3 p-2.5 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-900/75 ${className}`}
    >
      <div
        className={`${
          compact ? 'w-14 h-14' : 'w-16 h-16 sm:w-20 sm:h-20'
        } rounded-xl bg-white p-1 border border-slate-200 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs`}
      >
        {qrSrc ? (
          <img
            src={qrSrc}
            alt={`Payment verification QR code for ${cleanId}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <QrCode className="w-6 h-6 text-slate-400" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 block leading-tight">
            {label}
          </span>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate block tabular-nums">
            {cleanId}
          </span>
        </div>

        <div className="roomee-no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleVerifyClick}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ExternalLink className="w-3 h-3 shrink-0" />
            <span>Verify</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyVerifyLink()}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            {copiedLink ? (
              <>
                <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 shrink-0" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export function triggerReceiptPrint(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  document.body.classList.add('roomee-printing-receipt');
  const cleanup = () => {
    document.body.classList.remove('roomee-printing-receipt');
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  window.setTimeout(cleanup, 1200);
}

export async function downloadReceiptHtml(receipt: OfficialReceiptData): Promise<void> {
  if (typeof document === 'undefined') return;
  const stampDate = formatStampDate(receipt.timestamp);
  const baseRent = receipt.baseRentAmount ?? receipt.amountPaid + (receipt.referralCreditApplied || 0);
  const serviceFee = receipt.serviceChargeAmount ?? 0;
  const discount = receipt.referralCreditApplied ?? 0;
  const platformFee = receipt.platformFee ?? 0;
  const netAmountDue = Math.max(0, baseRent + serviceFee + platformFee - discount);
  const balance = receipt.remainingBalance ?? Math.max(0, netAmountDue - receipt.amountPaid);
  const cleanMethod = formatCleanPaymentMethod(receipt.paymentMethod, receipt.paybillOrChannel);
  const statusLabel =
    receipt.status === 'PARTIALLY_PAID'
      ? 'PARTIAL PAID'
      : receipt.status === 'PENDING'
      ? 'PENDING'
      : 'PAID';
  const stampSvg = getPaidStampSvgMarkup({
    status: receipt.status,
    dateText: stampDate,
    serial: receipt.receiptNumber,
    size: 112,
  });
  const verifyId =
    receipt.receiptNumber || receipt.internalReference || receipt.providerReference || 'RECEIPT';
  const verifyUrl = buildPaymentVerifyUrl(verifyId);
  let qrSvg = '';
  try {
    qrSvg = await generateReceiptQrSvgMarkup(verifyId, 96);
  } catch {
    qrSvg = '';
  }

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Roomee Receipt - ${receipt.receiptNumber}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 28px; }
    .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    .head { background: #0f172a; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .head h1 { margin: 0; font-size: 20px; letter-spacing: -0.02em; }
    .muted { font-size: 12px; color: #94a3b8; margin-top: 4px; }
    .serial { text-align: right; font-family: ui-monospace, monospace; font-size: 12px; }
    .hero { background: #f8fafc; padding: 20px 28px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
    .hero-amt { font-size: 28px; font-weight: 800; color: #0f766e; }
    .body { padding: 24px 28px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding-bottom: 20px; border-bottom: 1px solid #e2e8f0; }
    .label { font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 6px; }
    .row { font-size: 13px; margin-bottom: 4px; color: #334155; }
    .line { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .num { font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
    .total { display: flex; justify-content: space-between; padding-top: 14px; font-weight: 800; font-size: 15px; border-top: 2px solid #0f172a; margin-top: 4px; }
    .footer { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; }
    .meta { font-size: 12px; color: #475569; line-height: 1.75; }
    .mono { font-family: ui-monospace, monospace; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <h1>Roomee.</h1>
        <div class="muted">Rent Payment Receipt · Nairobi</div>
      </div>
      <div class="serial">
        <div style="font-size:14px;font-weight:700;">${receipt.receiptNumber}</div>
        <div class="muted">Issued ${new Date(receipt.timestamp).toLocaleString()}</div>
      </div>
    </div>
    <div class="hero">
      <div>
        <div class="label" style="margin-bottom:2px;">Total Paid</div>
        <div class="hero-amt">KSh ${receipt.amountPaid.toLocaleString()}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;font-size:13px;">${statusLabel}</div>
        ${receipt.billingPeriod ? `<div class="muted" style="color:#64748b;">${receipt.billingPeriod}</div>` : ''}
      </div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="label">Paid By</div>
          <div class="row"><strong>${receipt.tenantName}</strong></div>
          ${receipt.tenantPhone ? `<div class="row">${receipt.tenantPhone}</div>` : ''}
          ${receipt.tenantEmail ? `<div class="row">${receipt.tenantEmail}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div class="label">Property</div>
          <div class="row"><strong>${receipt.propertyName} · ${receipt.unitNumber}</strong></div>
          ${receipt.propertyAddress ? `<div class="row">${receipt.propertyAddress}</div>` : ''}
          <div class="row">${receipt.beneficiaryName}</div>
        </div>
      </div>
      <div style="margin-top:8px;">
        <div class="line"><span>Monthly Rent</span><span class="num">KSh ${baseRent.toLocaleString()}</span></div>
        ${serviceFee > 0 ? `<div class="line"><span>Utilities &amp; Service Charge</span><span class="num">KSh ${serviceFee.toLocaleString()}</span></div>` : ''}
        ${discount > 0 ? `<div class="line" style="color:#059669;"><span>Referral Credit</span><span class="num">- KSh ${discount.toLocaleString()}</span></div>` : ''}
        ${platformFee > 0 ? `<div class="line"><span>Service Fee</span><span class="num">KSh ${platformFee.toLocaleString()}</span></div>` : ''}
        ${discount > 0 ? `<div class="line" style="font-weight:600;color:#0f172a;"><span>Net Amount Due</span><span class="num">KSh ${netAmountDue.toLocaleString()}</span></div>` : ''}
        <div class="total"><span>Total Paid</span><span class="num" style="color:#0f766e;">KSh ${receipt.amountPaid.toLocaleString()}</span></div>
        <div class="line" style="border-bottom:none;color:#64748b;"><span>Remaining Balance</span><span class="num">KSh ${balance.toLocaleString()}</span></div>
      </div>
      <div class="footer">
        <div class="meta">
          <div><strong>Payment Method:</strong> ${cleanMethod}</div>
          <div class="mono"><strong>Reference:</strong> ${receipt.internalReference}</div>
          ${receipt.providerReference ? `<div class="mono"><strong>Confirmation ID:</strong> ${receipt.providerReference}</div>` : ''}
          <div style="margin-top:10px;"><strong>Approved By:</strong> ${receipt.authorizedSignatory || receipt.beneficiaryName}</div>
          <div style="margin-top:8px;font-size:11px;">
            <strong>Verify Payment:</strong> <a href="${verifyUrl}" style="color:#0f766e;">${verifyUrl}</a>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:14px;">
          ${qrSvg ? `<div style="text-align:center;border:1px solid #e2e8f0;border-radius:10px;padding:6px;background:#fff;">${qrSvg}<div style="font-size:9px;font-weight:700;color:#0f766e;margin-top:2px;">SCAN TO VERIFY</div></div>` : ''}
          ${stampSvg}
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Roomee-Receipt-${receipt.receiptNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface OfficialReceiptDocumentProps {
  receipt: OfficialReceiptData;
  onCopy?: (val: string) => void;
}

export const OfficialReceiptDocument: React.FC<OfficialReceiptDocumentProps> = ({
  receipt,
  onCopy,
}) => {
  const [copiedKey, setCopiedKey] = useState<'receipt' | 'ref' | null>(null);

  const referralCredit = receipt.referralCreditApplied ?? 0;
  const serviceCharge = receipt.serviceChargeAmount ?? 0;
  const baseRent =
    receipt.baseRentAmount ??
    Math.max(0, receipt.amountPaid + referralCredit - serviceCharge);
  const platformFee = receipt.platformFee ?? 0;
  const netAmountDue = Math.max(0, baseRent + serviceCharge + platformFee - referralCredit);
  const remainingBalance =
    receipt.remainingBalance ?? Math.max(0, netAmountDue - receipt.amountPaid);
  const issuedDate = new Date(receipt.timestamp);
  const formattedDateTime = Number.isNaN(issuedDate.getTime())
    ? receipt.timestamp
    : issuedDate.toLocaleString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
  const stampDate = formatStampDate(receipt.timestamp);
  const cleanPaymentMethod = formatCleanPaymentMethod(
    receipt.paymentMethod,
    receipt.paybillOrChannel
  );

  const isPartial = receipt.status === 'PARTIALLY_PAID';
  const isPending = receipt.status === 'PENDING';
  const statusLabel = isPending
    ? 'Pending Verification'
    : isPartial
    ? 'Partial Payment'
    : 'Paid';

  const handleCopy = async (value: string, key: 'receipt' | 'ref') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
      onCopy?.(value);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <article
      aria-label={`Payment receipt ${receipt.receiptNumber}`}
      className="roomee-print-receipt-area bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden text-sm"
    >
      {/* Top Brand & Receipt Number Band */}
      <header className="bg-slate-900 dark:bg-slate-950 text-white px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-600/20 border border-teal-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight leading-none">
              Roomee<span className="text-teal-400">.</span>
            </div>
            <p className="text-xs text-slate-300 mt-1">Rent Payment Receipt</p>
          </div>
        </div>

        <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-1">
          <button
            type="button"
            onClick={() => void handleCopy(receipt.receiptNumber, 'receipt')}
            className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-semibold tabular-nums text-white hover:text-teal-300 transition-colors cursor-pointer"
            title="Copy receipt number"
          >
            <span>{receipt.receiptNumber}</span>
            <span className="roomee-no-print text-slate-400">
              {copiedKey === 'receipt' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </span>
          </button>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {formattedDateTime}
          </span>
        </div>
      </header>

      {/* Hero Payment Summary */}
      <div className="px-4 py-4 sm:px-6 sm:py-5 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Total Paid
          </span>
          <div className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums whitespace-nowrap mt-0.5">
            KSh {receipt.amountPaid.toLocaleString()}
          </div>
        </div>

        <div className="text-left sm:text-right">
          <div
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${
              isPending
                ? 'text-amber-600 dark:text-amber-400'
                : isPartial
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {isPending ? (
              <Clock className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusLabel}</span>
          </div>
          {(receipt.billingPeriod || receipt.invoiceNumber) && (
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
              {[receipt.billingPeriod, receipt.invoiceNumber].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 py-4 sm:px-6 sm:py-5 space-y-5">
        {/* Tenant & Property Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Paid by
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {receipt.tenantName}
            </p>
            {receipt.tenantPhone && (
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                {receipt.tenantPhone}
              </p>
            )}
            {receipt.tenantEmail && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {receipt.tenantEmail}
              </p>
            )}
          </div>

          <div className="space-y-1 min-w-0 sm:text-right">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Property
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {receipt.propertyName} · {receipt.unitNumber}
            </p>
            {receipt.propertyAddress && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {receipt.propertyAddress}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {receipt.beneficiaryName}
            </p>
          </div>
        </div>

        {/* Clean Responsive Line Items (never wraps currency across lines) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Payment Breakdown</span>
            <span>Amount ({receipt.currency || 'KES'})</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            <div className="py-3 flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 block">
                  Monthly Rent
                </span>
                {(receipt.invoiceNumber || receipt.billingPeriod) && (
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {receipt.invoiceNumber || receipt.billingPeriod}
                  </span>
                )}
              </div>
              <span className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap shrink-0">
                KSh {baseRent.toLocaleString()}
              </span>
            </div>

            {serviceCharge > 0 && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100">
                  Utilities & Service Charge
                </span>
                <span className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap shrink-0">
                  KSh {serviceCharge.toLocaleString()}
                </span>
              </div>
            )}

            {referralCredit > 0 && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Referral Credit
                </span>
                <span className="text-xs sm:text-sm font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                  - KSh {referralCredit.toLocaleString()}
                </span>
              </div>
            )}

            {platformFee > 0 && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Service Fee
                </span>
                <span className="text-xs sm:text-sm font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap shrink-0">
                  KSh {platformFee.toLocaleString()}
                </span>
              </div>
            )}

            {referralCredit > 0 && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Net Amount Due
                </span>
                <span className="text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap shrink-0">
                  KSh {netAmountDue.toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="pt-3 border-t-2 border-slate-900 dark:border-slate-700 space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Total Paid
              </span>
              <span className="text-base font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums whitespace-nowrap shrink-0">
                KSh {receipt.amountPaid.toLocaleString()}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span>Remaining Balance</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                KSh {remainingBalance.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Method, Reference, Signature & Stamp */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 min-w-0 flex-1">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <span className="text-slate-500 dark:text-slate-400">Payment Method</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {cleanPaymentMethod}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
              <span className="text-slate-500 dark:text-slate-400">Reference</span>
              <button
                type="button"
                onClick={() => void handleCopy(receipt.internalReference, 'ref')}
                className="font-mono font-semibold text-slate-900 dark:text-white hover:text-teal-600 dark:hover:text-teal-400 inline-flex items-center gap-1.5 cursor-pointer py-0.5"
              >
                <span className="break-all">{receipt.internalReference}</span>
                <span className="roomee-no-print shrink-0">
                  {copiedKey === 'ref' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </span>
              </button>
            </div>

            {receipt.providerReference && (
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <span className="text-slate-500 dark:text-slate-400">Confirmation ID</span>
                <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                  {receipt.providerReference}
                </span>
              </div>
            )}

            {/* Minimal Signature */}
            <div className="pt-3">
              <svg
                width="110"
                height="24"
                viewBox="0 0 140 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="text-slate-800 dark:text-slate-200"
              >
                <path
                  d="M6 24 C 18 6, 28 6, 32 22 C 35 12, 46 8, 52 20 C 58 14, 68 12, 76 19 C 86 11, 102 15, 132 16"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="w-48 max-w-full border-t border-slate-300 dark:border-slate-700 pt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  {receipt.authorizedSignatory || receipt.beneficiaryName}
                </span>
                <span>Approved Signatory</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-3 shrink-0">
            <div className="flex justify-end">
              <OfficialPaidStamp
                status={receipt.status}
                dateText={stampDate}
                serial={receipt.receiptNumber}
              />
            </div>
          </div>
        </div>

        {/* Scannable QR Code + Direct Verification Link */}
        <ReceiptQrBadge
          identifier={receipt.receiptNumber || receipt.internalReference || receipt.providerReference || ''}
          label="Scan QR to Authenticate Payment"
        />
      </div>

      {/* Quiet Footer */}
      <footer className="bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Roomee Verified Digital Receipt</span>
        <span>support@roomee.co.ke</span>
      </footer>
    </article>
  );
};

interface OfficialReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receipt: OfficialReceiptData | null;
  onToast?: (msg: string) => void;
}

export const OfficialReceiptModal: React.FC<OfficialReceiptModalProps> = ({
  isOpen,
  onClose,
  receipt,
  onToast,
}) => {
  if (!isOpen || !receipt) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] flex flex-col roomee-glass-modal rounded-t-3xl sm:rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="roomee-no-print flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/80 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Payment Receipt
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                {receipt.receiptNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="overflow-y-auto p-3.5 sm:p-6 flex-1">
          <OfficialReceiptDocument
            receipt={receipt}
            onCopy={(val) => onToast?.(`Copied ${val} to clipboard.`)}
          />
        </div>

        {/* Ergonomic Bottom Action Bar */}
        <div className="roomee-no-print px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-950/60 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              void downloadReceiptAsPdf(receipt).then((filename) => {
                onToast?.(`Saved receipt as ${filename}`);
              });
            }}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerReceiptPrint();
              onToast?.('Opening print dialog.');
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Print</span>
          </button>
        </div>
      </div>
    </div>
  );
};

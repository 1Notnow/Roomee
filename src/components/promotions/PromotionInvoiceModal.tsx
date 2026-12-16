import React from 'react';
import { X, Download, Printer, ShieldCheck, CheckCircle2, Clock } from 'lucide-react';
import type { PromotionInvoicePayload } from '../../services/promotionClient.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import {
  buildPaymentVerifyUrl,
  formatStampDate,
  generateReceiptQrSvgMarkup,
  getPaidStampSvgMarkup,
  isPaidReceiptStatus,
} from '../../utils/receiptPdfGenerator.ts';

interface PromotionInvoiceModalProps {
  invoice: PromotionInvoicePayload | null;
  onClose: () => void;
}

export const PromotionInvoiceModal: React.FC<PromotionInvoiceModalProps> = ({
  invoice,
  onClose,
}) => {
  if (!invoice) return null;

  const { campaign, payment } = invoice;

  const isPaid = isPaidReceiptStatus(campaign.paymentStatus);
  const stampDate = formatStampDate(payment?.verifiedAt || payment?.createdAt || invoice.generatedAt);
  const stampSerial = payment?.receiptNumber || invoice.invoiceNumber;

  const verifyIdentifier = payment?.receiptNumber || payment?.internalReference || campaign.campaignCode || invoice.invoiceNumber;

  const handleDownloadInvoice = async () => {
    const safe = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const stampMarkup = isPaid
      ? getPaidStampSvgMarkup({
          status: 'PAID',
          dateText: stampDate,
          serial: stampSerial,
          size: 112,
        })
      : '';
    const verifyUrl = buildPaymentVerifyUrl(verifyIdentifier);
    const qrSvg = await generateReceiptQrSvgMarkup(verifyIdentifier, 108);

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safe(invoice.invoiceNumber)} — ROOMEE Listing Promotion Receipt</title>
  <style>
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 720px; margin: 40px auto; padding: 24px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f766e; padding-bottom: 16px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
    .total { font-size: 18px; font-weight: 700; color: #0f766e; }
    .verify-row { margin-top: 20px; padding: 14px; border: 1px solid #cbd5e1; border-radius: 12px; background: #f8fafc; display: flex; align-items: center; gap: 14px; }
    .verify-qr { width: 84px; height: 84px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 4px; flex-shrink: 0; }
    .verify-qr svg { width: 100%; height: 100%; display: block; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1 style="margin:0;color:#0f766e;">ROOMEE</h1>
      <p style="margin:4px 0 0;font-size:13px;color:#475569;">Paid Listing Promotion Tax Receipt &amp; Invoice</p>
    </div>
    <div style="text-align:right;font-size:13px;">
      <strong>${safe(invoice.invoiceNumber)}</strong><br/>
      Category: LISTING_PROMOTION<br/>
      Issued: ${safe(new Date(invoice.generatedAt).toLocaleString())}
    </div>
  </div>
  <div class="box">
    <strong>Billed Account:</strong> ${safe(campaign.userName)} (${safe(campaign.userRole)})<br/>
    <strong>Property:</strong> ${safe(campaign.listingTitle)} (${safe(campaign.unitNumber)}) — ${safe(campaign.listingNeighborhood)}<br/>
    <strong>Campaign Code:</strong> ${safe(campaign.campaignCode)} · Status: ${safe(campaign.status)}
  </div>
  <table>
    <thead><tr><th>Package</th><th>Duration</th><th>Gateway</th><th>Ref</th><th>Amount</th></tr></thead>
    <tbody>
      <tr>
        <td>${safe(campaign.packageName)}</td>
        <td>${campaign.durationDays} Days</td>
        <td>${safe((payment?.provider || campaign.paymentProvider || '').toUpperCase())}</td>
        <td>${safe(payment?.internalReference || campaign.paymentReference)}</td>
        <td class="total">KSh ${campaign.amountKsh.toLocaleString()}</td>
      </tr>
    </tbody>
  </table>
  <div style="margin-top:24px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;">
    <p style="margin:0;font-size:12px;color:#475569;flex:1;">${safe(invoice.isolationNotice)}</p>
    ${stampMarkup}
  </div>
  <div class="verify-row">
    <div class="verify-qr">${qrSvg}</div>
    <div style="font-size:12px;line-height:1.45;">
      <strong style="color:#0f766e;">Scan QR Code to Authenticate Payment</strong><br/>
      Ref: <code style="font-family:monospace;">${safe(verifyIdentifier)}</code><br/>
      <a href="${safe(verifyUrl)}" style="color:#0f766e;font-size:11px;word-break:break-all;">${safe(verifyUrl)}</a>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.invoiceNumber}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="roomee-print-receipt-area w-full max-w-lg bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl text-slate-900 dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/15 shadow-[0_24px_70px_-15px_rgba(2,6,23,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/80 dark:bg-[#101B2D]/80">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
              LISTING_PROMOTION RECEIPT
            </span>
            <h3 className="text-base font-bold mt-0.5">{invoice.invoiceNumber}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="roomee-no-print w-9 h-9 rounded-full bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#101B2D] border border-slate-200/80 dark:border-white/10 space-y-2.5">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Billed Account:</span>
              <span className="font-bold text-right">
                {campaign.userName} ({campaign.userRole})
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Listing:</span>
              <span className="font-bold text-right">{campaign.listingTitle}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Package:</span>
              <span className="font-bold text-right">
                {campaign.packageName} ({campaign.durationDays} days)
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Campaign Code:</span>
              <span className="font-mono font-bold">{campaign.campaignCode}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Gateway &amp; Ref:</span>
              <span className="font-mono text-right break-all">
                {(payment?.provider || campaign.paymentProvider || '').toUpperCase()} ·{' '}
                {payment?.internalReference || campaign.paymentReference}
              </span>
            </div>
            {payment?.receiptNumber && (
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-[#94A3B8]">Receipt No:</span>
                <span className="font-mono font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  {payment.receiptNumber}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 dark:text-[#94A3B8]">Payment Status:</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#16A34A] dark:text-emerald-400">
                {campaign.paymentStatus === 'PAID' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {campaign.paymentStatus}
              </span>
            </div>
            <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 flex justify-between items-baseline">
              <span className="font-bold text-sm">Total Paid (Platform Revenue):</span>
              <span className="text-lg font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                KSh {campaign.amountKsh.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-teal-500/10 dark:bg-[#0F766E]/20 border border-teal-500/25 dark:border-[#14B8A6]/30 flex items-center justify-between gap-3 text-[11px] text-[#115E59] dark:text-teal-200">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E] dark:text-[#14B8A6]" />
              <span>{invoice.isolationNotice}</span>
            </div>
            {isPaid && (
              <OfficialPaidStamp
                status="PAID"
                dateText={stampDate}
                serial={stampSerial}
                size="sm"
              />
            )}
          </div>

          {isPaid && (
            <ReceiptQrBadge
              compact
              identifier={verifyIdentifier}
              label="Scan QR to Verify Payment"
            />
          )}

          <div className="roomee-no-print flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadInvoice()}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Invoice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

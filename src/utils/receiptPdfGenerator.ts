import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

export interface OfficialReceiptData {
  receiptNumber: string;
  internalReference: string;
  providerReference?: string;
  invoiceNumber?: string;
  billingPeriod?: string;
  leaseId?: string;
  status: 'PAID' | 'SETTLED' | 'PARTIALLY_PAID' | 'PENDING';
  amountPaid: number;
  baseRentAmount?: number;
  serviceChargeAmount?: number;
  referralCreditApplied?: number;
  platformFee?: number;
  remainingBalance?: number;
  currency?: string;
  paymentMethod: string;
  paybillOrChannel?: string;
  timestamp: string;
  tenantName: string;
  tenantId: string;
  tenantPhone?: string;
  tenantEmail?: string;
  propertyName: string;
  propertyAddress?: string;
  unitNumber: string;
  beneficiaryName: string;
  authorizedSignatory?: string;
  smsConfirmationNote?: string;
}

/**
 * Strips vendor, gateway, and internal jargon (Paybill, TalkSasa, SMS, STK Push)
 * so payment method labels stay clean and user-friendly.
 */
export function formatCleanPaymentMethod(method?: string, _channel?: string): string {
  const raw = (method || '').trim();
  const lower = raw.toLowerCase();
  if (!raw || lower.includes('mpesa') || lower.includes('m-pesa') || lower.includes('stk')) {
    return 'M-Pesa';
  }
  if (lower.includes('card') || lower.includes('visa') || lower.includes('mastercard')) {
    return 'Card';
  }
  if (lower.includes('bank') || lower.includes('eft') || lower.includes('rtgs')) {
    return 'Bank Transfer';
  }
  return raw
    .replace(/\b(stk\s*push|paybill\s*\d*|talksasa|sms)\b/gi, '')
    .replace(/[·\-|]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || 'M-Pesa';
}

export function numberToKesWords(value: number): string {
  const num = Math.max(0, Math.round(value));
  if (num === 0) return 'Zero Kenya Shillings Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const belowThousand = (n: number): string => {
    const parts: string[] = [];
    if (n >= 100) {
      parts.push(`${ones[Math.floor(n / 100)]} Hundred`);
      n %= 100;
    }
    if (n >= 20) {
      parts.push(tens[Math.floor(n / 10)] + (n % 10 ? `-${ones[n % 10]}` : ''));
    } else if (n > 0) {
      parts.push(ones[n]);
    }
    return parts.join(' ');
  };

  const millions = Math.floor(num / 1_000_000);
  const thousands = Math.floor((num % 1_000_000) / 1_000);
  const rest = num % 1_000;

  const segments: string[] = [];
  if (millions > 0) segments.push(`${belowThousand(millions)} Million`);
  if (thousands > 0) segments.push(`${belowThousand(thousands)} Thousand`);
  if (rest > 0) segments.push(belowThousand(rest));

  return `${segments.join(' ')} Kenya Shillings Only`;
}

export function formatStampDate(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) {
    return new Date()
      .toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      .toUpperCase();
  }
  return d
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    .toUpperCase();
}

export function computeReceiptChecksum(reference: string, amount: number): string {
  const seed = `${reference}:${amount}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `RM-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export type OfficialStampStatus =
  | OfficialReceiptData['status']
  | 'SUCCESSFUL'
  | 'SUCCESS'
  | 'COMPLETED'
  | 'CONFIRMED'
  | 'CONFIRMED_ESCROW';

export function isPaidReceiptStatus(status?: string | null): boolean {
  const normalized = String(status || '').trim().toUpperCase();
  return (
    normalized === 'PAID' ||
    normalized === 'PAID IN FULL' ||
    normalized === 'SETTLED' ||
    normalized === 'SUCCESSFUL' ||
    normalized === 'SUCCESS' ||
    normalized === 'COMPLETED' ||
    normalized === 'CONFIRMED' ||
    normalized === 'CONFIRMED_ESCROW' ||
    normalized === 'AVAILABLE'
  );
}

export function resolveStampAppearance(status?: string | null): {
  ink: string;
  label: string;
  rgb: [number, number, number];
} {
  const normalized = String(status || 'PAID').trim().toUpperCase();
  if (normalized === 'PENDING' || normalized === 'INITIATED' || normalized === 'AWAITING_CONFIRMATION') {
    return { ink: '#D97706', label: 'PENDING', rgb: [180, 83, 9] };
  }
  if (normalized === 'PARTIALLY_PAID' || normalized === 'PARTIAL' || normalized === 'PARTIAL PAID') {
    return { ink: '#0284C7', label: 'PARTIAL PAID', rgb: [3, 105, 161] };
  }
  return { ink: '#0D9488', label: 'PAID', rgb: [15, 118, 110] };
}

export function buildPaymentVerifyUrl(identifier: string): string {
  const clean = String(identifier || '').trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://roomee.co.ke';
  if (!clean) return `${origin}/?verifyPayment=`;
  return `${origin}/?verifyPayment=${encodeURIComponent(clean)}`;
}

export function parsePaymentVerifyIdentifier(rawPayload: string): string | null {
  const trimmed = String(rawPayload || '').trim();
  if (!trimmed) return null;

  // Check query params inside URL payloads (e.g. https://roomee.co.ke/?verifyPayment=RCT-202611A4)
  try {
    const url = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? new URL(trimmed)
      : trimmed.startsWith('/') || trimmed.startsWith('?')
      ? new URL(trimmed, 'https://roomee.co.ke')
      : null;
    if (url) {
      const vp = url.searchParams.get('verifyPayment') || url.searchParams.get('verify');
      if (vp && vp.trim()) {
        return vp.trim();
      }
    }
  } catch {
    // Not a URL; check structured prefix / code patterns below
  }

  // Fallback regex for URL fragments without standard base
  const paramMatch = trimmed.match(/(?:verifyPayment|verify)=([^&#\s]+)/i);
  if (paramMatch?.[1]) {
    try {
      return decodeURIComponent(paramMatch[1]).trim();
    } catch {
      return paramMatch[1].trim();
    }
  }

  // Known Roomee receipt, transaction, reference, invoice, or M-Pesa code patterns
  if (
    /^(RCT-|RM-|INV-|PROMO-|EXP-|ESC-|RF-|MPESA|PH-|PSTK|REC_|tx_|Viewing\s*#?RV|LEDGER_|RES-|Q[A-Z0-9]{7,}|S[A-Z0-9]{7,}|U[A-Z0-9]{7,})/i.test(
      trimmed
    ) &&
    !trimmed.toUpperCase().startsWith('RM-QR-')
  ) {
    return trimmed;
  }

  return null;
}

export function openPaymentVerifyModal(identifier: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('roomee:open-payment-verify', {
      detail: { query: String(identifier || '').trim() },
    })
  );
}

export async function generateReceiptQrDataUrl(
  identifier: string,
  width = 180
): Promise<string> {
  const verifyUrl = buildPaymentVerifyUrl(identifier);
  return QRCode.toDataURL(verifyUrl, {
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

export async function generateReceiptQrSvgMarkup(
  identifier: string,
  width = 112
): Promise<string> {
  const verifyUrl = buildPaymentVerifyUrl(identifier);
  return QRCode.toString(verifyUrl, {
    type: 'svg',
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

export function getPaidStampSvgMarkup(options?: {
  status?: string | null;
  dateText?: string;
  serial?: string;
  size?: number;
}): string {
  const { ink, label } = resolveStampAppearance(options?.status);
  const safeDate = String(options?.dateText || formatStampDate(new Date().toISOString()))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const uid =
    String(options?.serial || 'STAMP')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(-8) || 'STAMP';
  const size = options?.size ?? 112;

  return `<svg width="${size}" height="${size}" viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Official Roomee Verification Stamp: ${label}">
  <defs>
    <path id="topArc-${uid}" d="M 30,90 A 60,60 0 1,1 150,90" />
    <path id="botArc-${uid}" d="M 152,92 A 62,62 0 1,1 28,92" />
  </defs>
  <circle cx="90" cy="90" r="82" fill="none" stroke="${ink}" stroke-width="3.2" />
  <circle cx="90" cy="90" r="76" fill="none" stroke="${ink}" stroke-width="1.2" />
  <circle cx="90" cy="90" r="52" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="3 3" />
  <text fill="${ink}" font-size="10.2" font-weight="800" letter-spacing="1.8" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif">
    <textPath href="#topArc-${uid}" startOffset="50%" text-anchor="middle">ROOMEE VERIFIED</textPath>
  </text>
  <text fill="${ink}" font-size="8.8" font-weight="700" letter-spacing="1.6" font-family="ui-monospace, SFMono-Regular, monospace">
    <textPath href="#botArc-${uid}" startOffset="50%" text-anchor="middle">NAIROBI · KENYA</textPath>
  </text>
  <g transform="rotate(-9 90 90)">
    <rect x="16" y="66" width="148" height="48" rx="6" fill="#ffffff" fill-opacity="0.96" stroke="${ink}" stroke-width="2.6" />
    <rect x="20" y="70" width="140" height="40" rx="4" fill="none" stroke="${ink}" stroke-width="1" />
    <text x="90" y="88" text-anchor="middle" fill="${ink}" font-size="14.5" font-weight="900" letter-spacing="1.6" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif">${label}</text>
    <text x="90" y="103" text-anchor="middle" fill="${ink}" font-size="8.5" font-weight="700" letter-spacing="1.1" font-family="ui-monospace, SFMono-Regular, monospace">${safeDate}</text>
  </g>
</svg>`;
}

function drawVectorStamp(
  doc: jsPDF,
  cx: number,
  cy: number,
  status: OfficialReceiptData['status'],
  dateText: string
): void {
  const { rgb, label } = resolveStampAppearance(status);

  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  doc.setLineWidth(0.9);
  doc.circle(cx, cy, 21, 'S');
  doc.setLineWidth(0.35);
  doc.circle(cx, cy, 19.3, 'S');

  doc.setLineDashPattern([1.2, 1.2], 0);
  doc.setLineWidth(0.3);
  doc.circle(cx, cy, 13.8, 'S');
  doc.setLineDashPattern([], 0);

  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('ROOMEE VERIFIED', cx, cy - 15.1, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.setFontSize(5.4);
  doc.text('NAIROBI · KENYA', cx, cy + 17, { align: 'center' });

  const rad = (-9 * Math.PI) / 180;
  const rot = (x: number, y: number): [number, number] => [
    cx + x * Math.cos(rad) - y * Math.sin(rad),
    cy + x * Math.sin(rad) + y * Math.cos(rad),
  ];

  const drawRotatedBox = (hw: number, hh: number, style: 'FD' | 'S') => {
    const p0 = rot(-hw, -hh);
    const p1 = rot(hw, -hh);
    const p2 = rot(hw, hh);
    const p3 = rot(-hw, hh);
    doc.lines(
      [
        [p1[0] - p0[0], p1[1] - p0[1]],
        [p2[0] - p1[0], p2[1] - p1[1]],
        [p3[0] - p2[0], p3[1] - p2[1]],
      ],
      p0[0],
      p0[1],
      [1, 1],
      style,
      true
    );
  };

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  doc.setLineWidth(0.75);
  drawRotatedBox(20, 6.6, 'FD');

  doc.setLineWidth(0.28);
  drawRotatedBox(18.9, 5.5, 'S');

  const topPos = rot(0, -0.7);
  const subPos = rot(0, 3.5);

  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.text(label, topPos[0], topPos[1], { align: 'center', angle: 9 });

  doc.setFont('courier', 'bold');
  doc.setFontSize(5.5);
  doc.text(dateText, subPos[0], subPos[1], { align: 'center', angle: 9 });
}

export interface ReceiptPdfOptions {
  qrDataUrl?: string;
  verifyUrl?: string;
}

export function createReceiptPdfDocument(
  receipt: OfficialReceiptData,
  options?: ReceiptPdfOptions
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;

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

  const referralCredit = receipt.referralCreditApplied ?? 0;
  const serviceCharge = receipt.serviceChargeAmount ?? 0;
  const baseRent =
    receipt.baseRentAmount ??
    Math.max(0, receipt.amountPaid + referralCredit - serviceCharge);
  const platformFee = receipt.platformFee ?? 0;
  const netAmountDue = Math.max(0, baseRent + serviceCharge + platformFee - referralCredit);
  const remainingBalance =
    receipt.remainingBalance ?? Math.max(0, netAmountDue - receipt.amountPaid);
  const cleanMethod = formatCleanPaymentMethod(receipt.paymentMethod, receipt.paybillOrChannel);

  // Subtle document frame
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(10, 10, pageWidth - 20, 277, 4, 4, 'S');

  // Clean header band
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(10, 10, pageWidth - 20, 32, 4, 4, 'F');
  doc.rect(10, 34, pageWidth - 20, 8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Roomee.', margin, 23);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Rent Payment Receipt · Nairobi', margin, 29.5);

  doc.setTextColor(94, 234, 212);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PAYMENT RECEIPT', rightEdge, 20, { align: 'right' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.text(receipt.receiptNumber, rightEdge, 26.5, { align: 'right' });

  doc.setTextColor(203, 213, 225);
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.text(`Issued ${formattedDateTime}`, rightEdge, 33, { align: 'right' });

  // Hero Total Summary Strip
  let y = 52;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y - 5, contentWidth, 20, 3, 3, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('TOTAL PAID', margin + 5, y + 1);

  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`KSh ${receipt.amountPaid.toLocaleString()}`, margin + 5, y + 9.5);

  const statusText =
    receipt.status === 'PARTIALLY_PAID'
      ? 'Partial Payment'
      : receipt.status === 'PENDING'
      ? 'Pending'
      : 'Paid';
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(statusText, rightEdge - 5, y + 2, { align: 'right' });

  if (receipt.billingPeriod || receipt.invoiceNumber) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    const metaRight = [receipt.billingPeriod, receipt.invoiceNumber].filter(Boolean).join(' · ');
    doc.text(metaRight, rightEdge - 5, y + 8.5, { align: 'right' });
  }

  // Parties & Property (2 columns)
  y = 82;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Paid By', margin, y);
  doc.text('Property', rightEdge, y, { align: 'right' });

  y += 6;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(receipt.tenantName, margin, y);
  doc.text(`${receipt.propertyName} · ${receipt.unitNumber}`, rightEdge, y, { align: 'right' });

  y += 5.2;
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  if (receipt.tenantPhone) {
    doc.text(receipt.tenantPhone, margin, y);
  }
  if (receipt.propertyAddress) {
    doc.text(receipt.propertyAddress, rightEdge, y, { align: 'right' });
  }

  y += 4.8;
  if (receipt.tenantEmail) {
    doc.text(receipt.tenantEmail, margin, y);
  }
  doc.text(receipt.beneficiaryName, rightEdge, y, { align: 'right' });

  y += 8;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, rightEdge, y);

  // Clean Breakdown List
  y += 10;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Payment Breakdown', margin, y);
  doc.text(`Amount (${receipt.currency || 'KES'})`, rightEdge, y, { align: 'right' });

  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, rightEdge, y);

  const drawRow = (
    desc: string,
    subRef: string | undefined,
    amountText: string,
    color: [number, number, number] = [15, 23, 42]
  ) => {
    y += 9;
    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.text(desc, margin, y);

    if (subRef) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(subRef, margin + 70, y);
    }

    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.8);
    doc.text(amountText, rightEdge, y, { align: 'right' });

    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.25);
    doc.line(margin, y + 3.2, rightEdge, y + 3.2);
  };

  drawRow(
    'Monthly Rent',
    receipt.invoiceNumber || receipt.billingPeriod || receipt.unitNumber,
    `KSh ${baseRent.toLocaleString()}`
  );

  if (serviceCharge > 0) {
    drawRow('Utilities & Service Charge', undefined, `KSh ${serviceCharge.toLocaleString()}`);
  }

  if (referralCredit > 0) {
    drawRow(
      'Referral Credit',
      undefined,
      `- KSh ${referralCredit.toLocaleString()}`,
      [4, 120, 87]
    );
  }

  if (platformFee > 0) {
    drawRow('Service Fee', undefined, `KSh ${platformFee.toLocaleString()}`, [71, 85, 105]);
  }

  if (referralCredit > 0) {
    drawRow('Net Amount Due', undefined, `KSh ${netAmountDue.toLocaleString()}`, [15, 23, 42]);
  }

  // Total & Balance
  y += 6;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.65);
  doc.line(margin, y, rightEdge, y);

  y += 7.5;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Total Paid', margin, y);

  doc.setTextColor(15, 118, 110);
  doc.setFont('courier', 'bold');
  doc.setFontSize(12.5);
  doc.text(`KSh ${receipt.amountPaid.toLocaleString()}`, rightEdge, y, { align: 'right' });

  y += 6.2;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text('Remaining Balance', margin, y);
  doc.setFont('courier', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text(`KSh ${remainingBalance.toLocaleString()}`, rightEdge, y, { align: 'right' });

  // Payment Details & Stamp
  y += 16;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, rightEdge, y);

  const trailStartY = y + 10;
  let trailY = trailStartY;

  const drawTrailLine = (labelText: string, valueText: string, mono = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${labelText}:`, margin, trailY);

    doc.setFont(mono ? 'courier' : 'helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(valueText, margin + 36, trailY);
    trailY += 6;
  };

  drawTrailLine('Payment Method', cleanMethod);
  drawTrailLine('Reference', receipt.internalReference, true);
  if (receipt.providerReference) {
    drawTrailLine('Confirmation ID', receipt.providerReference, true);
  }

  // Minimal signatory flourish + line
  trailY += 8;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.45);
  doc.lines(
    [
      [4, -4],
      [3, 4],
      [4, -3],
      [3, 2],
      [6, -2],
      [14, 0.5],
    ],
    margin + 2,
    trailY,
    [1, 1],
    'S',
    false
  );
  trailY += 3;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(margin, trailY, margin + 68, trailY);
  trailY += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(receipt.authorizedSignatory || receipt.beneficiaryName, margin, trailY);
  trailY += 3.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Approved Signatory', margin, trailY);

  // Stamp on bottom right
  drawVectorStamp(doc, rightEdge - 24, trailStartY + 18, receipt.status, stampDate);

  // Scannable QR Verification Block beside the stamp
  const verifyId =
    receipt.receiptNumber || receipt.internalReference || receipt.providerReference || '';
  const verifyUrl = options?.verifyUrl || (verifyId ? buildPaymentVerifyUrl(verifyId) : '');
  if (options?.qrDataUrl) {
    const qrSize = 24;
    const qrX = rightEdge - 56 - qrSize;
    const qrY = trailStartY + 3;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(qrX - 1.5, qrY - 1.5, qrSize + 3, qrSize + 3, 2, 2, 'FD');
    doc.addImage(options.qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(15, 118, 110);
    doc.text('SCAN TO VERIFY', qrX + qrSize / 2, qrY + qrSize + 5.2, { align: 'center' });
  }

  // Quiet bottom strip
  doc.setFillColor(248, 250, 252);
  doc.rect(10.5, 272, pageWidth - 21, 14.5, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(10.5, 272, pageWidth - 10.5, 272);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Roomee Rentals · Verified Digital Receipt', margin, 278.5);
  doc.text('support@roomee.co.ke', rightEdge, 278.5, { align: 'right' });

  if (verifyUrl) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(15, 118, 110);
    const shortVerify = verifyUrl.length > 78 ? `${verifyUrl.slice(0, 75)}...` : verifyUrl;
    doc.textWithLink(`Verify: ${shortVerify}`, margin, 283.5, { url: verifyUrl });
  }

  return doc;
}

export async function downloadReceiptAsPdf(receipt: OfficialReceiptData): Promise<string> {
  const verifyId =
    receipt.receiptNumber || receipt.internalReference || receipt.providerReference || 'RECEIPT';
  let qrDataUrl: string | undefined;
  let verifyUrl: string | undefined;
  try {
    verifyUrl = buildPaymentVerifyUrl(verifyId);
    qrDataUrl = await generateReceiptQrDataUrl(verifyId, 180);
  } catch {
    qrDataUrl = undefined;
  }

  const doc = createReceiptPdfDocument(receipt, { qrDataUrl, verifyUrl });
  const safeSerial = (receipt.receiptNumber || receipt.internalReference || 'RECEIPT').replace(
    /[^A-Za-z0-9_-]/g,
    '_'
  );
  const filename = `Roomee-Receipt-${safeSerial}.pdf`;
  doc.save(filename);
  return filename;
}

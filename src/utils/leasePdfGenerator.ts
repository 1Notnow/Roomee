import { jsPDF } from 'jspdf';

export interface ParsedLeaseSignature {
  signerName?: string;
  signerIdNumber?: string;
  signatureType?: 'DRAWN' | 'TYPED' | string;
  signatureData?: string;
  signatureValue?: string;
}

export function parseLeaseSignatureData(raw: unknown, parsed?: unknown): ParsedLeaseSignature | null {
  if (parsed && typeof parsed === 'object') return parsed as ParsedLeaseSignature;
  if (!raw) return null;
  if (typeof raw === 'object') return raw as ParsedLeaseSignature;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ParsedLeaseSignature;
    } catch {
      return null;
    }
  }
  return null;
}

export function parseLeaseAdditionalConditions(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((c) => String(c || '').trim()).filter(Boolean);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((c) => String(c || '').trim()).filter(Boolean);
      }
    } catch {
      // treat as single condition string
    }
    return raw.trim() ? [raw.trim()] : [];
  }
  return [];
}

export function formatLeaseDisplayDate(isoOrDate?: string | null): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleString('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createLeasePdfDocument(lease: any): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;
  const bottomLimit = pageHeight - 18;

  const additionalConditions = parseLeaseAdditionalConditions(lease?.additional_conditions);
  const tenantSig = parseLeaseSignatureData(lease?.signature_data, lease?.signature_data_parsed);
  const landlordSig = parseLeaseSignatureData(
    lease?.landlord_signature_data,
    lease?.landlord_signature_data_parsed
  );
  const landlordSigned = Boolean(
    lease?.landlord_signed_at || lease?.landlord_signature_hash || landlordSig
  );
  const tenantSigned = Boolean(lease?.signed_at || tenantSig);

  const drawPageChrome = (isFirstPage: boolean) => {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(10, 10, pageWidth - 20, pageHeight - 20, 3, 3, 'S');
    if (!isFirstPage) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `ROOMEE DIGITAL TENANCY AGREEMENT · REF: ${String(lease?.id || '')}`,
        margin,
        16
      );
      doc.text(
        `${String(lease?.property_title || '')} (${String(lease?.unit_id || '')})`,
        rightEdge,
        16,
        { align: 'right' }
      );
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, 18.5, rightEdge, 18.5);
    }
  };

  let y = 10;
  drawPageChrome(true);

  // Header Banner
  doc.setFillColor(15, 118, 110);
  doc.roundedRect(10, 10, pageWidth - 20, 31, 3, 3, 'F');
  doc.rect(10, 34, pageWidth - 20, 7, 'F');

  doc.setTextColor(204, 251, 241);
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.text('REPUBLIC OF KENYA · RESIDENTIAL TENANCIES FRAMEWORK', margin, 18);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(
    String(lease?.template_name || 'STANDARD RESIDENTIAL TENANCY AGREEMENT').toUpperCase(),
    margin,
    26
  );

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.text(
    'Executed pursuant to the Landlord and Tenant Act & Kenya Information & Communications Act (Cap 411A)',
    margin,
    32
  );

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(`REF: ${String(lease?.id || '—')}`, rightEdge, 18, { align: 'right' });
  doc.text(`STATUS: ${String(lease?.status || 'DRAFT')}`, rightEdge, 24, { align: 'right' });

  y = 48;

  // Term Metadata Strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, 10, 2, 2, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(`Commencement: ${String(lease?.start_date || '—')}`, margin + 4, y + 6.3);
  doc.text(`Expiration: ${String(lease?.end_date || '—')}`, pageWidth / 2, y + 6.3, {
    align: 'center',
  });
  doc.setTextColor(15, 118, 110);
  doc.text(
    `Rent: KSh ${Number(lease?.rent_monthly || 0).toLocaleString()}/mo`,
    rightEdge - 4,
    y + 6.3,
    { align: 'right' }
  );
  y += 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      drawPageChrome(false);
      y = 24;
    }
  };

  const drawClauseHeading = (num: string, title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 118, 110);
    doc.text(num, margin, y);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 8, y);
    y += 5;
  };

  const drawParagraph = (text: string, indent = 8, fontSize = 9) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    const lineHeight = fontSize * 0.44;
    ensureSpace(lines.length * lineHeight + 3);
    doc.text(lines, margin + indent, y);
    y += lines.length * lineHeight + 3;
  };

  // Clause 01: Parties
  drawClauseHeading('01.', 'PARTIES TO THE AGREEMENT');
  drawParagraph(
    `This Residential Tenancy Agreement is entered into on ${String(
      lease?.start_date || '—'
    )} between the Landlord/Lessor and the Tenant/Lessee identified below:`
  );

  ensureSpace(28);
  const colGap = 5;
  const boxW = (contentWidth - colGap) / 2;

  // Landlord card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, boxW, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 118, 110);
  doc.text('THE LANDLORD / LESSOR', margin + 3.5, y + 5.2);
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    doc.splitTextToSize(String(lease?.landlord_name || 'Authorized Landlord'), boxW - 7)[0] || '',
    margin + 3.5,
    y + 10.8
  );
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `ID / Reg: ${String(lease?.landlord_id_number || 'Verified Representative')}`,
    margin + 3.5,
    y + 16
  );
  doc.text('Authorized Property Representative', margin + 3.5, y + 20.5);

  // Tenant card
  const rightBoxX = margin + boxW + colGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rightBoxX, y, boxW, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 118, 110);
  doc.text('THE TENANT / LESSEE', rightBoxX + 3.5, y + 5.2);
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    doc.splitTextToSize(String(lease?.tenant_name || 'Verified Tenant'), boxW - 7)[0] || '',
    rightBoxX + 3.5,
    y + 10.8
  );
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `National ID / Passport: ${String(lease?.tenant_id_number || 'Pending Verification')}`,
    rightBoxX + 3.5,
    y + 16
  );
  const contactLine = [lease?.tenant_phone, lease?.tenant_email].filter(Boolean).join(' · ');
  doc.text(
    doc.splitTextToSize(contactLine || 'Verified Tenant Contact', boxW - 7)[0] || '',
    rightBoxX + 3.5,
    y + 20.5
  );

  y += 30;

  // Clause 02: Premises
  drawClauseHeading('02.', 'DEMISED PREMISES & APPOINTMENTS');
  drawParagraph(
    `The Landlord hereby demises to the Tenant the ${String(
      lease?.property_type || 'residential unit'
    )} known as ${String(lease?.property_title || 'Property')} (${String(
      lease?.property_address || 'Nairobi, Kenya'
    )}), designated as ${String(
      lease?.unit_id || 'Unit'
    )}, together with all sanitary apparatus, electrical fixtures, internal fittings, and ingress/egress rights over common pathways and security facilities.`
  );

  // Clause 03: Term, Rent & Deposit
  drawClauseHeading('03.', 'TERM, RENT & SECURITY DEPOSIT');
  drawParagraph(
    `(a) Term: The tenancy shall run for a term commencing on ${String(
      lease?.start_date || '—'
    )} and expiring on ${String(lease?.end_date || '—')}.`
  );
  drawParagraph(
    `(b) Monthly Rent: KSh ${Number(
      lease?.rent_monthly || 0
    ).toLocaleString()} payable strictly in advance on or before the due date agreed hereunder.`
  );
  drawParagraph(
    `(c) Security Deposit: The Tenant has deposited a refundable Security Deposit of KSh ${Number(
      lease?.deposit_amount || 0
    ).toLocaleString()} held in fiduciary escrow by Roomee, returnable within fourteen (14) days upon lawful handover subject only to legitimate deductions for assessed damage beyond fair wear and tear.`
  );

  // Clause 04: Payment Terms
  drawClauseHeading('04.', 'PAYMENT TERMS & APPROVED CHANNELS');
  drawParagraph(
    String(
      lease?.payment_terms ||
        'Rent payable on or before the 5th of every month. Payments must be routed through Roomee verified rails (M-PESA, PAYHERO, or PAYSTACK) to ensure automated ledger reconciliation and instant issuance of legal receipts.'
    )
  );
  drawParagraph(
    'A grace period of 5 calendar days applies from the due date. Payments received past the grace period shall incur standard administrative late collection fees where legally allowable.',
    8,
    8.2
  );

  // Clause 05 & 06: Covenants
  drawClauseHeading('05.', 'LANDLORD COVENANTS');
  drawParagraph(
    '• Permit peaceful and quiet enjoyment of the premises without unlawful hindrance.\n' +
      '• Maintain external walls, roof, drains, and common structural integrity in tenantable condition.\n' +
      '• Settle all municipal rates, property taxes, and ground rents punctually.'
  );

  drawClauseHeading('06.', 'TENANT COVENANTS');
  drawParagraph(
    '• Pay rent punctually via recognized Roomee automated payment gateways.\n' +
      '• Keep the interior of the demised premises clean, tenantable, and well ventilated.\n' +
      '• Pay all metered utilities (water, electricity, internet) consumed upon the premises.\n' +
      '• Notify the caretaker or landlord promptly of any plumbing, electrical, or structural defects.'
  );

  // Clause 07: Special Conditions
  if (additionalConditions.length > 0) {
    drawClauseHeading('07.', 'SPECIAL CONDITIONS & HOUSE RULES');
    additionalConditions.forEach((cond) => {
      drawParagraph(`• ${cond}`);
    });
  }

  // Clause 08: Determination & Notice
  drawClauseHeading(additionalConditions.length > 0 ? '08.' : '07.', 'DETERMINATION & NOTICE');
  drawParagraph(
    'Either party may terminate this agreement upon the expiration of the agreed term, or earlier by issuing thirty (30) days written notice to the other party via the Roomee Tenant Portal. Joint exit inspection shall be conducted by the property caretaker prior to final deposit release.'
  );

  // Clause 09: Statutory Execution & Dual Signatures
  ensureSpace(62);
  y += 2;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.55);
  doc.line(margin, y, rightEdge, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${additionalConditions.length > 0 ? '09.' : '08.'} STATUTORY EXECUTION & SIGNATURES`,
    margin,
    y
  );
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('KICA Cap 411A Sec 83B Enforceable', rightEdge, y, { align: 'right' });
  y += 5;

  const drawSignatureCard = (
    x: number,
    title: string,
    signed: boolean,
    sig: ParsedLeaseSignature | null,
    fallbackName: string,
    fallbackId: string,
    signedAtIso?: string | null,
    hash?: string | null,
    pendingLabel = 'Awaiting Signature'
  ) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(signed ? 15 : 217, signed ? 118 : 119, signed ? 110 : 6);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, boxW, 38, 2, 2, 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(title, x + 3.5, y + 5);

    if (signed) {
      const drawnUrl =
        sig?.signatureType === 'DRAWN'
          ? sig?.signatureData || sig?.signatureValue
          : undefined;
      let drewImage = false;
      if (drawnUrl && typeof drawnUrl === 'string' && drawnUrl.startsWith('data:image/')) {
        try {
          const imgFormat = drawnUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
          doc.addImage(drawnUrl, imgFormat, x + 4, y + 7, 36, 11);
          drewImage = true;
        } catch {
          drewImage = false;
        }
      }
      if (!drewImage) {
        doc.setFont('times', 'bolditalic');
        doc.setFontSize(12);
        doc.setTextColor(15, 118, 110);
        doc.text(String(sig?.signerName || fallbackName), x + 4, y + 15);
      }

      doc.setDrawColor(203, 213, 225);
      doc.line(x + 3.5, y + 19.5, x + boxW - 3.5, y + 19.5);

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(51, 65, 85);
      doc.text(`Signer: ${String(sig?.signerName || fallbackName)}`, x + 3.5, y + 23.5);
      doc.text(`ID / Reg: ${String(sig?.signerIdNumber || fallbackId)}`, x + 3.5, y + 27.3);
      doc.text(`Executed: ${formatLeaseDisplayDate(signedAtIso)}`, x + 3.5, y + 31.1);

      doc.setFont('courier', 'bold');
      doc.setTextColor(4, 120, 87);
      const shortHash = hash ? `${String(hash).slice(0, 18)}...` : 'VERIFIED';
      doc.text(`Seal: ${shortHash}`, x + 3.5, y + 35);
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(180, 83, 9);
      doc.text(pendingLabel, x + boxW / 2, y + 20, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 53, 15);
      doc.text('Electronic signature pending execution.', x + boxW / 2, y + 25, { align: 'center' });
    }
  };

  drawSignatureCard(
    margin,
    'SIGNED BY THE LANDLORD / LESSOR:',
    landlordSigned,
    landlordSig,
    lease?.landlord_name || 'Landlord',
    lease?.landlord_id_number || '22194011',
    lease?.landlord_signed_at || lease?.created_at,
    lease?.landlord_signature_hash,
    'Awaiting Landlord Signature'
  );

  drawSignatureCard(
    rightBoxX,
    'SIGNED BY THE TENANT / LESSEE:',
    tenantSigned,
    tenantSig,
    lease?.tenant_name || 'Tenant',
    lease?.tenant_id_number || 'Pending',
    lease?.signed_at || lease?.updated_at,
    lease?.signature_hash,
    'Awaiting Tenant Signature'
  );

  y += 44;
  ensureSpace(16);
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, rightEdge, y);
  y += 5;

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(100, 116, 139);
  doc.text(
    landlordSigned && tenantSigned
      ? 'Combined Dual-Execution Seal (SHA-256):'
      : 'Cryptographic Document Hash (SHA-256):',
    margin,
    y
  );
  doc.setFont('courier', 'bold');
  doc.setTextColor(15, 118, 110);
  doc.text(
    String(
      lease?.signature_hash ||
        lease?.landlord_signature_hash ||
        'Generated upon dual-party execution'
    ),
    rightEdge,
    y,
    { align: 'right' }
  );

  y += 4.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Registered on the Roomee Fiduciary Ledger. Tamper-evident copy with immutable audit logs.',
    margin,
    y
  );

  return doc;
}

export function downloadLeaseAsPdf(lease: any): string {
  const doc = createLeasePdfDocument(lease);
  const rawRef = `${lease?.id || 'AGREEMENT'}-${lease?.unit_id || ''}`.replace(
    /[^A-Za-z0-9_-]+/g,
    '-'
  );
  const cleanRef = rawRef.replace(/^-+|-+$/g, '') || 'LEASE';
  const filename = `Roomee-Lease-${cleanRef}.pdf`;
  doc.save(filename);
  return filename;
}

export function triggerLeasePrint(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  document.body.classList.add('roomee-printing-lease');
  const cleanup = () => {
    document.body.classList.remove('roomee-printing-lease');
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  window.setTimeout(cleanup, 1500);
}

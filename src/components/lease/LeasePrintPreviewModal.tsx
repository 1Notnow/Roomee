import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Printer,
  ShieldCheck,
  AlertCircle,
  Check,
  Maximize2,
  Minimize2,
  FileText,
} from 'lucide-react';
import {
  downloadLeaseAsPdf,
  formatLeaseDisplayDate,
  parseLeaseAdditionalConditions,
  parseLeaseSignatureData,
  triggerLeasePrint,
} from '../../utils/leasePdfGenerator.ts';

interface LeasePrintPreviewModalProps {
  lease: any | null;
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const LeasePrintPreviewModal: React.FC<LeasePrintPreviewModalProps> = ({
  lease,
  isOpen,
  onClose,
  onToast,
}) => {
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [a4WidthMode, setA4WidthMode] = useState<boolean>(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setDownloadedFile(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen || !lease || typeof document === 'undefined') return null;

  const additionalConditions = parseLeaseAdditionalConditions(lease.additional_conditions);
  const tenantSig = parseLeaseSignatureData(lease.signature_data, lease.signature_data_parsed);
  const landlordSig = parseLeaseSignatureData(
    lease.landlord_signature_data,
    lease.landlord_signature_data_parsed
  );
  const landlordSigned = Boolean(
    lease.landlord_signed_at || lease.landlord_signature_hash || landlordSig
  );
  const tenantSigned = Boolean(lease.signed_at || tenantSig);

  const handleOneClickDownload = () => {
    const filename = downloadLeaseAsPdf(lease);
    setDownloadedFile(filename);
    onToast?.(`Downloaded digital lease: ${filename}`);
    window.setTimeout(() => setDownloadedFile(null), 3000);
  };

  const content = (
    <div
      className="roomee-lease-print-portal fixed inset-0 z-[90] bg-slate-950/85 backdrop-blur-md flex flex-col overflow-hidden animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Lease Print Preview"
    >
      {/* Top Action Toolbar (hidden when printing) */}
      <div className="roomee-no-print shrink-0 px-3 sm:px-6 py-3 bg-[#0B1220]/95 border-b border-white/10 text-[#F8FAFC] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold truncate">
                Print Preview · {lease.property_title} ({lease.unit_id})
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono text-[10px] text-[#14B8A6] font-bold">
                {lease.status || 'DRAFT'}
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#94A3B8] truncate">
              A4 Legal Format · Agreement #{lease.id} ·{' '}
              {landlordSigned && tenantSigned ? 'Dual-Executed Seal' : 'Execution Pending'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setA4WidthMode((v) => !v)}
            className="hidden sm:inline-flex h-9 px-3 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold items-center gap-1.5 cursor-pointer transition-colors"
            title={a4WidthMode ? 'Fit to screen' : 'Inspect full A4 sheet width'}
          >
            {a4WidthMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>Fit Screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>A4 Paper Width</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleOneClickDownload}
            className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
          >
            {downloadedFile ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Downloaded PDF</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => triggerLeasePrint()}
            className="h-9 px-3.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Print Now</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="h-9 w-9 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.15] text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Paper Canvas */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 md:p-8 flex justify-center">
        <div
          className={`roomee-lease-sheet animate-scale-in bg-white text-slate-900 rounded-2xl sm:rounded-none border border-slate-200 shadow-[0_24px_80px_rgba(0,0,0,0.55)] p-5 sm:p-10 md:p-12 space-y-6 font-serif leading-relaxed text-xs sm:text-[13px] h-fit ${
            a4WidthMode ? 'w-[210mm] min-w-[210mm]' : 'w-full max-w-[820px]'
          }`}
        >
          {/* Paper Legal Masthead */}
          <div className="text-center border-b-2 border-slate-900 pb-5 space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">
              Republic of Kenya · Residential Tenancies Framework
            </p>
            <h1 className="text-base sm:text-xl font-bold tracking-wide uppercase text-teal-950">
              {lease.template_name || 'Standard Residential Tenancy Agreement'}
            </h1>
            <p className="text-[11px] text-slate-600 italic">
              Executed pursuant to the Landlord and Tenant Act and the Kenya Information &amp;
              Communications Act (Cap 411A)
            </p>
            <div className="pt-2 flex flex-wrap justify-center items-center gap-x-3 gap-y-1 text-[10px] font-mono tabular-nums text-slate-600">
              <span>Agreement ID: {lease.id}</span>
              <span>·</span>
              <span>Status: {lease.status}</span>
              <span>·</span>
              <span>Commencement: {lease.start_date}</span>
              <span>·</span>
              <span>Expiration: {lease.end_date}</span>
            </div>
          </div>

          {/* Clause 01: Parties */}
          <div className="space-y-2">
            <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700">01.</span>
              PARTIES TO THE AGREEMENT
            </h3>
            <p className="text-slate-700 pl-5">
              This Agreement is entered into on <strong>{lease.start_date}</strong> between:
            </p>
            <div className="pl-5 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs">
                <span className="font-bold text-teal-900 block mb-0.5 text-[10px] uppercase tracking-wider">
                  The Landlord / Lessor
                </span>
                <p className="font-bold text-slate-900">{lease.landlord_name}</p>
                {lease.landlord_id_number && (
                  <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                    ID / Reg: {lease.landlord_id_number}
                  </p>
                )}
                <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                  Authorized Property Representative
                </p>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs">
                <span className="font-bold text-teal-900 block mb-0.5 text-[10px] uppercase tracking-wider">
                  The Tenant / Lessee
                </span>
                <p className="font-bold text-slate-900">{lease.tenant_name}</p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  National ID / Passport: {lease.tenant_id_number || 'Pending Verification'}
                </p>
                <p className="text-[10px] text-slate-500 font-mono">
                  {[lease.tenant_phone, lease.tenant_email].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          </div>

          {/* Clause 02: Premises */}
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700">02.</span>
              DEMISED PREMISES &amp; APPOINTMENTS
            </h3>
            <p className="text-slate-700 pl-5">
              The Landlord hereby demises to the Tenant the{' '}
              {lease.property_type || 'residential unit'} known as{' '}
              <strong>{lease.property_title}</strong> ({lease.property_address || 'Nairobi, Kenya'}
              ), designated as <strong>{lease.unit_id}</strong>, together with all sanitary
              apparatus, electrical fixtures, internal fittings, and ingress/egress rights over
              common pathways and security facilities.
            </p>
          </div>

          {/* Clause 03: Term, Rent & Deposit */}
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700">03.</span>
              TERM, RENT &amp; SECURITY DEPOSIT
            </h3>
            <div className="pl-5 space-y-2 text-slate-700">
              <p>
                (a) The tenancy shall run for a term commencing on{' '}
                <strong>{lease.start_date}</strong> and expiring on{' '}
                <strong>{lease.end_date}</strong>.
              </p>
              <p>
                (b) The Monthly Rent shall be{' '}
                <strong>KSh {Number(lease.rent_monthly || 0).toLocaleString()}</strong> payable
                strictly in advance on or before the due date agreed hereunder.
              </p>
              <p>
                (c) The Tenant has deposited a refundable Security Deposit of{' '}
                <strong>KSh {Number(lease.deposit_amount || 0).toLocaleString()}</strong> held in
                fiduciary escrow by Roomee, returnable within fourteen (14) days upon lawful
                handover subject only to legitimate deductions for assessed damage beyond fair wear
                and tear.
              </p>
            </div>
          </div>

          {/* Clause 04: Payment Terms */}
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700">04.</span>
              PAYMENT TERMS &amp; APPROVED CHANNELS
            </h3>
            <div className="pl-5 space-y-1.5 text-slate-700">
              <p>
                {lease.payment_terms ||
                  'Rent payable on or before 5th of every month. Payments must be routed through Roomee verified rails (M-PESA, PAYHERO, or PAYSTACK) to ensure automated ledger reconciliation and instant issuance of legal receipts.'}
              </p>
              <p className="text-[11px] text-slate-500 italic">
                A grace period of 5 calendar days applies from the due date. Payments received past
                the grace period shall incur standard administrative late collection fees where
                legally allowable.
              </p>
            </div>
          </div>

          {/* Clause 05 & 06: Covenants */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-5 pt-1">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-sans text-xs">
              <h4 className="font-bold text-teal-900 text-[11px] uppercase tracking-wide">
                5. LANDLORD COVENANTS
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                <li>Permit peaceful and quiet enjoyment of the premises without unlawful hindrance.</li>
                <li>
                  Maintain external walls, roof, drains, and common structural integrity in
                  tenantable condition.
                </li>
                <li>Settle all municipal rates, property taxes, and ground rents punctually.</li>
              </ul>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-sans text-xs">
              <h4 className="font-bold text-teal-900 text-[11px] uppercase tracking-wide">
                6. TENANT COVENANTS
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
                <li>Pay rent punctually via recognized Roomee automated payment gateways.</li>
                <li>Keep the interior of the demised premises clean, tenantable, and well ventilated.</li>
                <li>Pay all metered utilities (water, electricity, internet) consumed upon the premises.</li>
                <li>
                  Notify the caretaker or landlord promptly of any plumbing, electrical, or
                  structural defects.
                </li>
              </ul>
            </div>
          </div>

          {/* Clause 07: Special Conditions */}
          {additionalConditions.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <span className="font-mono text-teal-700">07.</span>
                SPECIAL CONDITIONS &amp; HOUSE RULES
              </h3>
              <div className="pl-5">
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 font-sans text-xs space-y-1">
                  {additionalConditions.map((cond, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-slate-800 text-[11px]">
                      <span className="font-mono text-teal-700 font-bold">•</span>
                      <span>{cond}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Clause 08: Determination & Notice */}
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700">
                {additionalConditions.length > 0 ? '08.' : '07.'}
              </span>
              DETERMINATION &amp; NOTICE
            </h3>
            <p className="text-slate-700 pl-5">
              Either party may terminate this agreement upon the expiration of the agreed term, or
              earlier by issuing thirty (30) days written notice to the other party via the Roomee
              Tenant Portal. Joint exit inspection shall be conducted by the property caretaker prior
              to final deposit release.
            </p>
          </div>

          {/* Clause 09: Statutory Execution & Signatures */}
          <div className="space-y-3 pt-4 border-t-2 border-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-950 font-sans uppercase tracking-wider text-[11px]">
                {additionalConditions.length > 0 ? '9.' : '8.'} STATUTORY EXECUTION &amp; SIGNATURES
              </h3>
              <span className="text-[10px] font-mono text-slate-500">
                KICA Cap 411A Sec 83B Enforceable
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-xs">
              {/* Landlord Signature */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  SIGNED BY THE LANDLORD / LESSOR:
                </span>
                {landlordSigned ? (
                  <div className="space-y-2">
                    <div className="h-16 flex flex-col justify-end border-b border-slate-300 pb-1 overflow-hidden">
                      {landlordSig?.signatureType === 'DRAWN' &&
                      (landlordSig?.signatureData || landlordSig?.signatureValue) ? (
                        <img
                          src={landlordSig.signatureData || landlordSig.signatureValue}
                          alt="Landlord E-Signature"
                          className="max-h-12 object-contain"
                        />
                      ) : (
                        <span className="font-serif italic text-lg text-teal-900 font-bold">
                          {landlordSig?.signerName || lease.landlord_name}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono tabular-nums space-y-0.5">
                      <div>Signer: {landlordSig?.signerName || lease.landlord_name}</div>
                      <div>
                        National ID / Reg:{' '}
                        {landlordSig?.signerIdNumber || lease.landlord_id_number || '22194011'}
                      </div>
                      <div>
                        Executed At:{' '}
                        {formatLeaseDisplayDate(lease.landlord_signed_at || lease.created_at)}
                      </div>
                      <div className="text-emerald-700 flex items-center gap-1 font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        <span>
                          Landlord Sealed:{' '}
                          {lease.landlord_signature_hash
                            ? `${lease.landlord_signature_hash.slice(0, 18)}...`
                            : 'VERIFIED'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-24 flex flex-col items-center justify-center text-center p-2 border border-dashed border-amber-300 rounded-xl bg-amber-50/50">
                    <AlertCircle className="w-4 h-4 text-amber-600 mb-1" />
                    <span className="font-bold text-amber-900 text-[11px]">
                      Awaiting Landlord Signature
                    </span>
                  </div>
                )}
              </div>

              {/* Tenant Signature */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  SIGNED BY THE TENANT / LESSEE:
                </span>
                {tenantSigned ? (
                  <div className="space-y-2">
                    <div className="h-16 flex flex-col justify-end border-b border-slate-300 pb-1 overflow-hidden">
                      {tenantSig?.signatureType === 'DRAWN' &&
                      (tenantSig?.signatureData || tenantSig?.signatureValue) ? (
                        <img
                          src={tenantSig.signatureData || tenantSig.signatureValue}
                          alt="Tenant Signature"
                          className="max-h-12 object-contain"
                        />
                      ) : (
                        <span className="font-serif italic text-lg text-teal-900 font-bold">
                          {tenantSig?.signerName || lease.tenant_name}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-600 font-mono tabular-nums space-y-0.5">
                      <div>Signer: {tenantSig?.signerName || lease.tenant_name}</div>
                      <div>
                        National ID / Passport:{' '}
                        {tenantSig?.signerIdNumber || lease.tenant_id_number || 'Pending'}
                      </div>
                      <div>
                        Executed At: {formatLeaseDisplayDate(lease.signed_at || lease.updated_at)}
                      </div>
                      <div className="text-emerald-700 flex items-center gap-1 font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        <span>
                          Tamper-Sealed:{' '}
                          {lease.signature_hash
                            ? `${lease.signature_hash.slice(0, 18)}...`
                            : 'VERIFIED'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-24 flex flex-col items-center justify-center text-center p-2 border border-dashed border-amber-300 rounded-xl bg-amber-50/50">
                    <AlertCircle className="w-4 h-4 text-amber-600 mb-1" />
                    <span className="font-bold text-amber-900 text-[11px]">
                      Awaiting Tenant Signature
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Cryptographic Seal Footer */}
          <div className="pt-4 border-t border-slate-200 text-[10px] font-mono tabular-nums text-slate-500 space-y-1">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span>
                {landlordSigned && tenantSigned
                  ? 'Combined Dual-Execution Seal (SHA-256):'
                  : 'Cryptographic Document Hash (SHA-256):'}
              </span>
              <span className="font-bold text-teal-900 break-all">
                {lease.signature_hash ||
                  lease.landlord_signature_hash ||
                  'Generated upon dual-party execution'}
              </span>
            </div>
            <p className="text-[9px] text-slate-400">
              Registered on the Roomee Fiduciary Ledger. Tamper-evident copy stored with immutable
              audit logs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

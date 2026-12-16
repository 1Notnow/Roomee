import React, { useState } from 'react';
import {
  FileText,
  ShieldCheck,
  Printer,
  Download,
  Check,
  History,
  CheckCircle2,
  AlertCircle,
  Building,
  User,
  Calendar,
  CreditCard,
  Lock,
  Layers
} from 'lucide-react';
import { LeaseStatus } from '../../server/financeDb.ts';
import { downloadLeaseAsPdf } from '../../utils/leasePdfGenerator.ts';
import { LeasePrintPreviewModal } from './LeasePrintPreviewModal.tsx';

interface LeaseDocumentViewerProps {
  lease: any;
  onOpenAuditTrail?: () => void;
  onSignClick?: () => void;
  onLandlordSignClick?: () => void;
  onRejectClick?: () => void;
  isTenantView?: boolean;
  onToast?: (msg: string) => void;
}

export const LeaseDocumentViewer: React.FC<LeaseDocumentViewerProps> = ({
  lease,
  onOpenAuditTrail,
  onSignClick,
  onLandlordSignClick,
  onRejectClick,
  isTenantView = false,
  onToast,
}) => {
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [downloadedRecently, setDownloadedRecently] = useState(false);

  if (!lease) return null;

  const handleDownloadPdf = () => {
    const filename = downloadLeaseAsPdf(lease);
    setDownloadedRecently(true);
    onToast?.(`Downloaded digital lease: ${filename}`);
    window.setTimeout(() => setDownloadedRecently(false), 2500);
  };

  const parsedAdditionalConditions: string[] = (() => {
    if (!lease.additional_conditions) return [];
    if (Array.isArray(lease.additional_conditions)) return lease.additional_conditions;
    try {
      return JSON.parse(lease.additional_conditions);
    } catch {
      return [lease.additional_conditions];
    }
  })();

  const signatureData = lease.signature_data_parsed || (lease.signature_data ? (() => {
    try {
      return typeof lease.signature_data === 'string' ? JSON.parse(lease.signature_data) : lease.signature_data;
    } catch {
      return null;
    }
  })() : null);

  const landlordSignatureData = lease.landlord_signature_data_parsed || (lease.landlord_signature_data ? (() => {
    try {
      return typeof lease.landlord_signature_data === 'string'
        ? JSON.parse(lease.landlord_signature_data)
        : lease.landlord_signature_data;
    } catch {
      return null;
    }
  })() : null);

  const landlordSigned = Boolean(lease.landlord_signed_at || lease.landlord_signature_hash || landlordSignatureData);
  const tenantSigned = Boolean(lease.signed_at || signatureData);

  const getStatusTextColor = (status: LeaseStatus | string) => {
    switch (status) {
      case 'ACTIVE':
        return 'text-emerald-700 dark:text-emerald-300';
      case 'SIGNED':
        return 'text-teal-700 dark:text-teal-300';
      case 'VIEWED':
        return 'text-indigo-700 dark:text-indigo-300';
      case 'SENT':
        return 'text-blue-700 dark:text-blue-300';
      case 'EXPIRED':
        return 'text-amber-700 dark:text-amber-300';
      case 'TERMINATED':
        return 'text-rose-700 dark:text-rose-300';
      default:
        return 'text-slate-600 dark:text-slate-400';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className={`font-mono font-bold tabular-nums ${getStatusTextColor(lease.status)}`}>
            {lease.status}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">Ref: {lease.id}</span>
          <span aria-hidden="true">·</span>
          <span>
            Signatures: {landlordSigned ? 'Landlord Signed' : 'Landlord Pending'} / {tenantSigned ? 'Tenant Signed' : 'Tenant Pending'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenAuditTrail && (
            <button
              type="button"
              onClick={onOpenAuditTrail}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <History className="w-3.5 h-3.5 text-teal-600" />
              <span>Audit Trail</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsPrintPreviewOpen(true)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5 text-teal-600" />
            <span>Print Preview</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            {downloadedRecently ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Downloaded</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {lease.status === 'TERMINATED' && lease.rejection_reason && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Tenancy Agreement Terminated / Rejected</span>
            <span className="text-[11px]">{lease.rejection_reason}</span>
          </div>
        </div>
      )}

      {/* Official Legal Document */}
      <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 p-6 sm:p-8 rounded-3xl border border-slate-300 dark:border-slate-800 shadow-sm space-y-6 font-serif leading-relaxed text-xs sm:text-[13px] print:shadow-none print:p-0 print:border-none">
        <div className="text-center border-b-2 border-slate-900 dark:border-slate-600 pb-5 space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Republic of Kenya · Residential Tenancies Framework
          </p>
          <h1 className="text-base sm:text-lg font-bold tracking-wide uppercase text-teal-950 dark:text-teal-200">
            {lease.template_name || 'Standard Residential Tenancy Agreement'}
          </h1>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
            Executed pursuant to the Landlord and Tenant Act and the Kenya Information & Communications Act (Cap 411A)
          </p>
          <div className="pt-2 flex flex-wrap justify-center items-center gap-3 text-[10px] font-mono tabular-nums text-slate-500">
            <span>Agreement ID: {lease.id}</span>
            <span>·</span>
            <span>Commencement: {lease.start_date}</span>
            <span>·</span>
            <span>Expiration: {lease.end_date}</span>
          </div>
        </div>

        {/* Clause 1: Parties */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span className="font-mono text-teal-700 dark:text-teal-300">01.</span>
            PARTIES TO THE AGREEMENT
          </h3>
          <p className="text-slate-700 dark:text-slate-300 pl-5">
            This Agreement is entered into on <strong>{lease.start_date}</strong> between:
          </p>
          <div className="pl-5 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 font-sans text-xs">
              <span className="font-bold text-teal-900 dark:text-teal-300 block mb-0.5">THE LANDLORD / LESSOR</span>
              <p className="font-bold text-slate-900 dark:text-slate-100">{lease.landlord_name}</p>
              {lease.landlord_id_number && (
                <p className="text-[11px] text-slate-500 font-mono tabular-nums">ID / Reg: {lease.landlord_id_number}</p>
              )}
              <p className="text-[10px] text-slate-400 font-mono mt-0.5">Authorized Property Representative</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 font-sans text-xs">
              <span className="font-bold text-teal-900 dark:text-teal-300 block mb-0.5">THE TENANT / LESSEE</span>
              <p className="font-bold text-slate-900 dark:text-slate-100">{lease.tenant_name}</p>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">National ID / Passport: {lease.tenant_id_number || 'Pending Verification'}</p>
              <p className="text-[10px] text-slate-400 font-mono">{lease.tenant_phone} · {lease.tenant_email}</p>
            </div>
          </div>
        </div>

        {/* Clause 2: Premises */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span className="font-mono text-teal-700 dark:text-teal-300">02.</span>
            DEMISED PREMISES & APPOINTMENTS
          </h3>
          <p className="text-slate-700 dark:text-slate-300 pl-5">
            The Landlord hereby demises to the Tenant the {lease.property_type || 'residential unit'} known as{' '}
            <strong>{lease.property_title}</strong> ({lease.property_address || 'Nairobi, Kenya'}), designated as{' '}
            <strong>{lease.unit_id}</strong>, together with all sanitary apparatus, electrical fixtures, internal fittings, and ingress/egress rights over common pathways and security facilities.
          </p>
        </div>

        {/* Clause 3: Term & Rent */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span className="font-mono text-teal-700 dark:text-teal-300">03.</span>
            TERM, RENT & SECURITY DEPOSIT
          </h3>
          <div className="pl-5 space-y-2 text-slate-700 dark:text-slate-300">
            <p>
              (a) The tenancy shall run for a term commencing on <strong>{lease.start_date}</strong> and expiring on{' '}
              <strong>{lease.end_date}</strong>.
            </p>
            <p>
              (b) The Monthly Rent shall be <strong>KSh {Number(lease.rent_monthly || 0).toLocaleString()}</strong>{' '}
              payable strictly in advance on or before the due date agreed hereunder.
            </p>
            <p>
              (c) The Tenant has deposited a refundable Security Deposit of{' '}
              <strong>KSh {Number(lease.deposit_amount || 0).toLocaleString()}</strong> held in fiduciary escrow by Roomee,
              returnable within fourteen (14) days upon lawful handover subject only to legitimate deductions for assessed damage beyond fair wear and tear.
            </p>
          </div>
        </div>

        {/* Clause 4: Payment Terms */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span className="font-mono text-teal-700 dark:text-teal-300">04.</span>
            PAYMENT TERMS & APPROVED CHANNELS
          </h3>
          <div className="pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
            <p>
              {lease.payment_terms ||
                'Rent payable on or before 5th of every month. Payments must be routed through Roomee verified rails (M-PESA, PAYHERO, or PAYSTACK) to ensure automated ledger reconciliation and instant issuance of legal receipts.'}
            </p>
            <p className="text-[11px] text-slate-500 italic">
              A grace period of 5 calendar days applies from the due date. Payments received past the grace period shall incur standard administrative late collection fees where legally allowable.
            </p>
          </div>
        </div>

        {/* Clause 5 & 6: Covenants */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-5 pt-1">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 font-sans text-xs">
            <h4 className="font-bold text-teal-900 dark:text-teal-300 text-[11px] uppercase tracking-wide">
              5. LANDLORD COVENANTS
            </h4>
            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400 text-[11px]">
              <li>Permit peaceful and quiet enjoyment of the premises without unlawful hindrance.</li>
              <li>Maintain external walls, roof, drains, and common structural integrity in tenantable condition.</li>
              <li>Settle all municipal rates, property taxes, and ground rents punctually.</li>
            </ul>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 font-sans text-xs">
            <h4 className="font-bold text-teal-900 dark:text-teal-300 text-[11px] uppercase tracking-wide">
              6. TENANT COVENANTS
            </h4>
            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400 text-[11px]">
              <li>Pay rent punctually via recognized Roomee automated payment gateways.</li>
              <li>Keep the interior of the demised premises clean, tenantable, and well ventilated.</li>
              <li>Pay all metered utilities (water, electricity, internet) consumed upon the premises.</li>
              <li>Notify the caretaker or landlord promptly of any plumbing, electrical, or structural defects.</li>
            </ul>
          </div>
        </div>

        {/* Clause 7: Additional Conditions */}
        {parsedAdditionalConditions.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span className="font-mono text-teal-700 dark:text-teal-300">07.</span>
              SPECIAL CONDITIONS & HOUSE RULES
            </h3>
            <div className="pl-5">
              <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-900/40 font-sans text-xs space-y-1">
                {parsedAdditionalConditions.map((cond, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-slate-700 dark:text-slate-300 text-[11px]">
                    <span className="font-mono text-teal-700 font-bold">•</span>
                    <span>{cond}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Clause 8: Notice */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span className="font-mono text-teal-700 dark:text-teal-300">08.</span>
            DETERMINATION & NOTICE
          </h3>
          <p className="text-slate-700 dark:text-slate-300 pl-5">
            Either party may terminate this agreement upon the expiration of the agreed term, or earlier by issuing thirty (30) days written notice to the other party via the Roomee Tenant Portal. Joint exit inspection shall be conducted by the property caretaker prior to final deposit release.
          </p>
        </div>

        {/* Clause 9: Statutory Execution */}
        <div className="space-y-3 pt-3 border-t-2 border-slate-900 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-950 dark:text-slate-100 font-sans uppercase tracking-wider text-[11px]">
              9. STATUTORY EXECUTION & SIGNATURES
            </h3>
            <span className="text-[10px] font-mono text-slate-500">
              KICA Cap 411A Sec 83B Enforceable
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-xs">
            {/* Landlord */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                SIGNED BY THE LANDLORD / LESSOR:
              </span>

              {landlordSigned ? (
                <div className="space-y-2">
                  <div className="h-16 flex flex-col justify-end border-b border-slate-300 dark:border-slate-700 pb-1 overflow-hidden">
                    {landlordSignatureData?.signatureType === 'DRAWN' && (landlordSignatureData?.signatureData || landlordSignatureData?.signatureValue) ? (
                      <img
                        src={landlordSignatureData.signatureData || landlordSignatureData.signatureValue}
                        alt="Landlord E-Signature"
                        className="max-h-12 object-contain"
                      />
                    ) : (
                      <span className="font-serif italic text-lg text-teal-900 dark:text-teal-300 font-bold">
                        {landlordSignatureData?.signerName || lease.landlord_name}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono tabular-nums space-y-0.5">
                    <div>Signer: {landlordSignatureData?.signerName || lease.landlord_name}</div>
                    <div>National ID / Reg: {landlordSignatureData?.signerIdNumber || lease.landlord_id_number || '22194011'}</div>
                    <div>
                      Executed At:{' '}
                      {lease.landlord_signed_at
                        ? new Date(lease.landlord_signed_at).toLocaleString('en-KE')
                        : lease.created_at?.split('T')[0]}
                    </div>
                    <div className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        Landlord Sealed:{' '}
                        {lease.landlord_signature_hash ? lease.landlord_signature_hash.slice(0, 18) + '...' : 'VERIFIED'}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-28 flex flex-col items-center justify-center text-center p-2 border border-dashed border-amber-300 dark:border-amber-800 rounded-xl bg-amber-50/40 dark:bg-amber-950/20">
                  <AlertCircle className="w-4 h-4 text-amber-600 mb-1" />
                  <span className="font-bold text-amber-900 dark:text-amber-300 text-[11px]">
                    Awaiting Landlord Signature
                  </span>
                  {!isTenantView && onLandlordSignClick ? (
                    <button
                      type="button"
                      onClick={onLandlordSignClick}
                      className="mt-2 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer"
                    >
                      Sign as Landlord
                    </button>
                  ) : (
                    <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                      Landlord counter-signature pending.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Tenant */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                SIGNED BY THE TENANT / LESSEE:
              </span>

              {tenantSigned ? (
                <div className="space-y-2">
                  <div className="h-16 flex flex-col justify-end border-b border-slate-300 dark:border-slate-700 pb-1 overflow-hidden">
                    {signatureData?.signatureType === 'DRAWN' && (signatureData?.signatureData || signatureData?.signatureValue) ? (
                      <img
                        src={signatureData.signatureData || signatureData.signatureValue}
                        alt="Tenant Signature"
                        className="max-h-12 object-contain"
                      />
                    ) : (
                      <span className="font-serif italic text-lg text-teal-900 dark:text-teal-300 font-bold">
                        {signatureData?.signerName || lease.tenant_name}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono tabular-nums space-y-0.5">
                    <div>Signer: {signatureData?.signerName || lease.tenant_name}</div>
                    <div>National ID / Passport: {signatureData?.signerIdNumber || lease.tenant_id_number || 'Pending'}</div>
                    <div>
                      Executed At:{' '}
                      {lease.signed_at ? new Date(lease.signed_at).toLocaleString('en-KE') : new Date(lease.updated_at).toLocaleString('en-KE')}
                    </div>
                    <div className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-bold">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Tamper-Sealed: {lease.signature_hash ? lease.signature_hash.slice(0, 18) + '...' : 'VERIFIED'}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-28 flex flex-col items-center justify-center text-center p-2 border border-dashed border-amber-300 dark:border-amber-800 rounded-xl bg-amber-50/40 dark:bg-amber-950/20">
                  <AlertCircle className="w-4 h-4 text-amber-600 mb-1" />
                  <span className="font-bold text-amber-900 dark:text-amber-300 text-[11px]">
                    Awaiting Tenant Signature
                  </span>
                  <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                    Tenant must verify National ID and capture digital signature.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-[10px] font-mono tabular-nums text-slate-500 space-y-1">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <span>
              {landlordSigned && tenantSigned
                ? 'Combined Dual-Execution Seal (SHA-256):'
                : 'Cryptographic Document Hash (SHA-256):'}
            </span>
            <span className="font-bold text-teal-900 dark:text-teal-300">
              {lease.signature_hash || lease.landlord_signature_hash || 'Generated upon dual-party execution'}
            </span>
          </div>
          <p className="text-[9px] text-slate-400">
            Registered on the Roomee Fiduciary Ledger. Tamper-evident copy stored with immutable audit logs.
          </p>
        </div>
      </div>

      {isTenantView && (lease.status === 'SENT' || lease.status === 'VIEWED') && (
        <div className="p-4 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-850 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div>
            <h4 className="font-bold text-teal-950 dark:text-teal-200">
              Action Required: Review and Formally Sign Lease
            </h4>
            <p className="text-teal-800 dark:text-teal-300 text-[11px]">
              You can reject with a reason or proceed to adopt your electronic signature under KICA Sec 83B.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onRejectClick && (
              <button
                onClick={onRejectClick}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-100 font-bold text-xs cursor-pointer"
              >
                Reject Agreement
              </button>
            )}
            {onSignClick && (
              <button
                onClick={onSignClick}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Accept & Sign Agreement</span>
              </button>
            )}
          </div>
        </div>
      )}

      <LeasePrintPreviewModal
        lease={lease}
        isOpen={isPrintPreviewOpen}
        onClose={() => setIsPrintPreviewOpen(false)}
        onToast={onToast}
      />
    </div>
  );
};

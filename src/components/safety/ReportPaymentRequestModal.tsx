import React, { useState } from 'react';
import { 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  Check, 
  X, 
  Info, 
  Lock, 
  Send, 
  FileText, 
  CheckCircle2 
} from 'lucide-react';
import { RiskSignalsEngine, RiskSignalType } from '../../data/riskSignalsDb.ts';

interface ReportPaymentRequestModalProps {
  propertyTitle?: string;
  propertyId?: string;
  hostName?: string;
  hostId?: string;
  initialMessageSnippet?: string;
  onClose: () => void;
  onSubmitted?: (signalId: string) => void;
}

export const ReportPaymentRequestModal: React.FC<ReportPaymentRequestModalProps> = ({
  propertyTitle = '1 Bedroom Apartment',
  propertyId = 'prop_18k',
  hostName = 'James K.',
  hostId = 'ct_james_01',
  initialMessageSnippet = '',
  onClose,
  onSubmitted,
}) => {
  const [paymentType, setPaymentType] = useState<RiskSignalType>('DIRECT_MPESA_REQUEST');
  const [details, setDetails] = useState<string>(initialMessageSnippet || '');
  const [amountMentioned, setAmountMentioned] = useState<string>('');
  const [requestedMethod, setRequestedMethod] = useState<string>('Personal M-Pesa Number');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedSignalId, setSubmittedSignalId] = useState<string | null>(null);

  const paymentOptions: Array<{ id: RiskSignalType; label: string; desc: string }> = [
    {
      id: 'DIRECT_MPESA_REQUEST',
      label: 'Direct personal M-Pesa request',
      desc: 'Host asked you to send money directly to an unverified phone or till number',
    },
    {
      id: 'OFF_PLATFORM_CASH',
      label: 'Physical cash demand',
      desc: 'Host or caretaker insisted on paper currency before keys or tour entry',
    },
    {
      id: 'ADVANCE_DEPOSIT_DEMAND',
      label: 'Pre-viewing holding fee',
      desc: 'Host demanded non-refundable payment simply to unlock or view the unit',
    },
    {
      id: 'BYPASS_ROOMEE_ESCROW',
      label: 'Encouraging off-platform booking',
      desc: 'Host asked to bypass Roomee in exchange for a verbal discount',
    },
    {
      id: 'UNVERIFIED_BANK_WIRE',
      label: 'Personal bank wire / unknown account',
      desc: 'Host provided personal banking credentials without escrow protection',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      const record = RiskSignalsEngine.createRiskSignal({
        source: 'MANUAL_USER_REPORT',
        propertyId,
        propertyTitle,
        hostId,
        hostName,
        signalType: paymentType,
        userNotes: details.trim(),
        messageSnippet: initialMessageSnippet || details.trim(),
        amountMentioned: amountMentioned.trim() || undefined,
        requestedPaymentMethod: requestedMethod,
        reporterName: 'Mohammed K.',
        reporterPhone: '+254 712 345 678',
      });

      setIsSubmitting(false);
      setSubmittedSignalId(record.id);

      if (onSubmitted) {
        onSubmitted(record.id);
      }
    }, 600);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                REPORT PAYMENT REQUEST
              </h3>
              <p className="text-[11px] text-slate-300">
                Confidential Risk Signal Review
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        {submittedSignalId ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h4 className="text-base font-bold text-slate-900">
                Risk Signal Queued for Review
              </h4>
              <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                Thank you for helping keep the Roomee community safe. A neutral risk signal 
                (<span className="font-mono font-bold text-slate-800">{submittedSignalId}</span>) has been forwarded to our 24/7 Safety Command.
              </p>
            </div>

            {/* Zero-Accusation Neutral Clarification */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left text-xs text-slate-600 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Zero-Accusation Review Policy</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Roomee reviews payment signals objectively without automatically accusing the host of fraud. 
                Our team will verify the payment request with building management. Your identity is strictly masked.
              </p>
            </div>

            <button
              onClick={onClose}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all uppercase tracking-wider"
            >
              Done & Return
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 no-scrollbar">
            {/* Host & Property Target Card */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Reported Host & Listing
                </span>
                <span className="font-bold text-slate-900">{hostName}</span>
                <span className="text-slate-500 block text-[11px] truncate max-w-[220px]">
                  {propertyTitle}
                </span>
              </div>
              <span className="text-[10px] font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                Identity Masked
              </span>
            </div>

            {/* Crucial Explanatory Anti-Accusation Banner */}
            <div className="p-3 bg-blue-50 border border-blue-200/80 rounded-2xl flex items-start gap-2.5 text-xs text-blue-900">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold block text-[11px]">Fair Review Guarantee</span>
                <p className="text-[11px] text-blue-800 leading-snug">
                  When you submit this report, Roomee creates a <strong>risk signal for review without automatically accusing the person of fraud</strong>. 
                  Our operations team investigates verified payment rails safely.
                </p>
              </div>
            </div>

            {/* What kind of payment was requested */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Type of Payment Request
              </label>

              <div className="space-y-2">
                {paymentOptions.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      paymentType === opt.id
                        ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentType"
                      checked={paymentType === opt.id}
                      onChange={() => setPaymentType(opt.id)}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="flex-1">
                      <span className="text-xs font-bold text-slate-900 block">
                        {opt.label}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-snug">
                        {opt.desc}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Optional Amount */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Amount Requested (Optional)
              </label>
              <input
                type="text"
                value={amountMentioned}
                onChange={(e) => setAmountMentioned(e.target.value)}
                placeholder="e.g. KSh 3,000 or 1 month deposit"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-900"
              />
            </div>

            {/* Additional details */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Message Quote or Explanation
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                placeholder="Paste the message or describe what payment method was proposed..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-900 resize-none"
              />
            </div>

            {/* Strict Privacy Assurance */}
            <div className="p-3 bg-slate-100 rounded-2xl flex items-center justify-between text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                <span>Reporter identity never exposed to host:</span>
              </div>
              <span className="font-mono font-bold text-slate-800">M*** K***</span>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-xs uppercase tracking-wider shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed active:scale-[0.99]"
              >
                {isSubmitting ? (
                  <span>Recording Risk Signal...</span>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span>REPORT PAYMENT REQUEST</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

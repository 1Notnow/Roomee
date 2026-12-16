import React, { useState } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight, 
  Lock, 
  CreditCard, 
  ExternalLink 
} from 'lucide-react';
import { ReportPaymentRequestModal } from './ReportPaymentRequestModal.tsx';

interface ProtectYourselfCardProps {
  propertyTitle?: string;
  propertyId?: string;
  hostName?: string;
  hostId?: string;
  variant?: 'full' | 'compact' | 'modal';
  onReportOpened?: () => void;
}

export const ProtectYourselfCard: React.FC<ProtectYourselfCardProps> = ({
  propertyTitle = '1 Bedroom Apartment',
  propertyId = 'prop_18k',
  hostName = 'James K.',
  hostId = 'ct_james_01',
  variant = 'full',
  onReportOpened,
}) => {
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  const handleOpenReport = () => {
    setShowReportModal(true);
    if (onReportOpened) {
      onReportOpened();
    }
  };

  return (
    <>
      <div className="p-4 bg-gradient-to-br from-amber-50 via-white to-orange-50/40 rounded-3xl border border-amber-200/90 shadow-sm space-y-3">
        {/* Header: "Protect yourself" */}
        <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-700 flex items-center justify-center border border-amber-400/40">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                Protect yourself
              </h4>
              <span className="text-[10px] text-amber-700 font-medium">
                Official Roomee Anti-Fraud & Payment Guidelines
              </span>
            </div>
          </div>

          <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-300">
            Escrow Protected
          </span>
        </div>

        {/* 4 Core Bullet Points exactly as specified:
            - Verify the property before making significant payments.
            - Use supported Roomee payment methods where available.
            - Check the verified host/property status.
            - Report anyone requesting suspicious off-platform payments.
        */}
        <div className="space-y-2 text-xs text-slate-700">
          <div className="flex items-start gap-2.5">
            <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            <p className="leading-snug">
              <strong className="text-slate-900">Verify the property</strong> before making significant payments.
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            <p className="leading-snug">
              <strong className="text-slate-900">Use supported Roomee payment methods</strong> where available.
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            <p className="leading-snug">
              <strong className="text-slate-900">Check the verified host/property status</strong>.
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-4 h-4 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <p className="leading-snug">
              <strong className="text-slate-900">Report anyone requesting suspicious off-platform payments</strong>.
            </p>
          </div>
        </div>

        {/* Explanatory footnote: neutral review without accusation */}
        <p className="text-[10px] text-slate-500 pt-1 border-t border-amber-100/80 leading-tight">
          When reported, Roomee creates objective risk signals for review without automatically accusing the person of fraud.
        </p>

        {/* Action Button: "REPORT PAYMENT REQUEST" */}
        <div className="pt-1">
          <button
            type="button"
            onClick={handleOpenReport}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-900/10 hover:bg-amber-900/15 border border-amber-400/50 text-amber-950 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
            <span>REPORT PAYMENT REQUEST</span>
          </button>
        </div>
      </div>

      {showReportModal && (
        <ReportPaymentRequestModal
          propertyTitle={propertyTitle}
          propertyId={propertyId}
          hostName={hostName}
          hostId={hostId}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </>
  );
};

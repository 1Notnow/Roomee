import React from 'react';
import { X, ShieldCheck, Scale, FileText, CheckCircle2, AlertTriangle, Building, Lock } from 'lucide-react';

interface LandlordRulesModalProps {
  type: 'rules' | 'terms' | 'privacy';
  onClose: () => void;
  onAccept?: () => void;
  isAccepted?: boolean;
}

export const LandlordRulesModal: React.FC<LandlordRulesModalProps> = ({
  type,
  onClose,
  onAccept,
  isAccepted = false,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in">
      <div 
        className="roomee-glass-modal rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-400/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shadow-xs shrink-0">
              {type === 'rules' && <Scale className="w-5 h-5 text-amber-300" />}
              {type === 'terms' && <FileText className="w-5 h-5 text-sky-300" />}
              {type === 'privacy' && <ShieldCheck className="w-5 h-5 text-emerald-300" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">
                {type === 'rules' && 'Roomee Landlord Rules & Standards'}
                {type === 'terms' && 'Roomee Terms of Service for Landlords'}
                {type === 'privacy' && 'Landlord Data Privacy & Protection'}
              </h3>
              <p className="text-[11px] text-slate-300 font-mono truncate">
                {type === 'rules' && 'RLR-2026-v2 · Compliance & Trust Policy'}
                {type === 'terms' && 'LTS-2026-v1 · Binding Marketplace Agreement'}
                {type === 'privacy' && 'DP-2026-v1 · Data Protection Act Compliant'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
          {type === 'rules' && (
            <>
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-100 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-xs">Strict Zero-Fraud Commitment</h4>
                  <p className="text-[11px] mt-0.5 text-amber-900 dark:text-amber-200">
                    Roomee maintains an active fraud-prevention registry. All properties undergo title verification. Uploading false documents or misrepresenting units triggers permanent blacklisting.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="border border-slate-200/70 dark:border-white/10 rounded-xl p-3 bg-white/55 dark:bg-slate-900/45">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Rule 1: Proof of Legal Authority</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 text-[11px]">
                    Landlords must hold valid ownership (Title Deed / Certificate of Lease) or written legal agency authorization (Power of Attorney / Management Contract). Subletting without authority is strictly prohibited.
                  </p>
                </div>

                <div className="border border-slate-200/70 dark:border-white/10 rounded-xl p-3 bg-white/55 dark:bg-slate-900/45">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Rule 2: Accurate Listing Representation</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 text-[11px]">
                    Photos, rental prices, deposit terms, and amenities must reflect current unit conditions. Bait-and-switch pricing or outdated photos result in immediate listing deactivation.
                  </p>
                </div>

                <div className="border border-slate-200/70 dark:border-white/10 rounded-xl p-3 bg-white/55 dark:bg-slate-900/45">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Rule 3: Non-Discrimination Policy</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 text-[11px]">
                    In compliance with the Constitution of Kenya and international fair housing laws, viewing requests and tenancy applications cannot be denied based on tribe, ethnicity, religion, gender, marital status, or nationality.
                  </p>
                </div>

                <div className="border border-slate-200/70 dark:border-white/10 rounded-xl p-3 bg-white/55 dark:bg-slate-900/45">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Building className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Rule 4: Prompt Viewing Access & Host Coordination</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 text-[11px]">
                    For on-demand viewings, units must either be equipped with verified Roomee smartlocks or have an on-site caretaker/host ready to grant access within 10 minutes of booking.
                  </p>
                </div>

                <div className="border border-slate-200/70 dark:border-white/10 rounded-xl p-3 bg-white/55 dark:bg-slate-900/45">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <Lock className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Rule 5: Escrow Payouts & Rent Transparency</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-400 text-[11px]">
                    Tenant deposits and initial month rent are held in Roomee Escrow until physical key handover and digital lease execution. Payouts are transferred automatically to your verified M-Pesa or bank account.
                  </p>
                </div>
              </div>
            </>
          )}

          {type === 'terms' && (
            <div className="space-y-3">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">1. Acceptance of Terms</h4>
              <p>
                By creating a Landlord account on Roomee, you agree to comply with our platform policies, lease management standards, and transaction settlement terms.
              </p>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">2. Listing & Host Dispatch Rights</h4>
              <p>
                You grant Roomee the license to display photos, location maps, virtual tours, and price matrices of listed units to verified prospective tenants and authorized caretakers.
              </p>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">3. Verification & Compliance</h4>
              <p>
                Roomee reserves the right to review national identification, verify title registry records with the Ministry of Lands, and perform biometric liveness confirmation prior to granting the Verified Landlord badge.
              </p>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">4. Fees & Payout Remittance</h4>
              <p>
                Service fees for tenant acquisition and viewing facilitation are deducted transparently at settlement as indicated during onboarding and payout setup.
              </p>
            </div>
          )}

          {type === 'privacy' && (
            <div className="space-y-3">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">1. Data Collection & Purpose</h4>
              <p>
                We collect your full legal name, national identity document, property title numbers, contact details, and payout coordinates exclusively for account verification, fraud prevention, and rent remittance.
              </p>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">2. Document Storage & Encryption</h4>
              <p>
                Uploaded identity documents and property deeds are encrypted at rest using AES-256 standard and accessible solely to authorized Roomee Trust & Safety compliance officers.
              </p>
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">3. Sharing with Prospective Tenants</h4>
              <p>
                Only your verified landlord name, badge status, and property details are visible to tenants. Your National ID document, selfie biometric vectors, and private banking credentials are never disclosed.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white/55 dark:bg-slate-900/55 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {isAccepted ? '✓ You have accepted this document' : 'Please review and accept to continue'}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 font-semibold hover:bg-white/60 dark:hover:bg-white/10 transition-colors text-xs cursor-pointer"
            >
              Close
            </button>
            {onAccept && (
              <button
                onClick={() => {
                  onAccept();
                  onClose();
                }}
                className="px-4 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
              >
                Accept & Proceed
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

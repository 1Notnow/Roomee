import React, { useState } from 'react';
import {
  FileText,
  ShieldCheck,
  CheckCircle2,
  X,
  Key,
  Home,
  ArrowRight,
  Shield,
  Calendar,
  Lock,
  Building
} from 'lucide-react';

interface TenancyConfirmationModalProps {
  reservationId: string;
  propertyTitle: string;
  unitNumber: string;
  monthlyRent: number;
  tenantName: string;
  onClose: () => void;
  onConfirmed: () => void;
}

export const TenancyConfirmationModal: React.FC<TenancyConfirmationModalProps> = ({
  reservationId,
  propertyTitle,
  unitNumber,
  monthlyRent,
  tenantName,
  onClose,
  onConfirmed,
}) => {
  const [signatureName, setSignatureName] = useState(tenantName || 'Mohammed Kamau');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [agreeRentSchedule, setAgreeRentSchedule] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleConfirmTenancy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms || !agreeRentSchedule || !signatureName.trim()) {
      setErrorMessage('Please review all lease conditions and type your legal name to sign.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const signatureHash = `SIG-SHA256-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

      const res = await fetch('/api/tenant/confirm-tenancy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId,
          propertyId: 'prop_sunrise',
          propertyTitle: propertyTitle || 'Sunrise Apartments',
          unitId: unitNumber || 'Unit A4',
          tenantId: 'user_mohammed',
          tenantName: signatureName.trim(),
          tenantEmail: 'mohammed.k@example.com',
          tenantPhone: '+254 712 345 678',
          rentMonthly: monthlyRent || 18000,
          depositAmount: monthlyRent || 18000,
          signatureHash,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsSuccess(true);
      } else {
        setErrorMessage(data.error || 'Failed to activate tenancy.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error confirming tenancy.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto text-xs">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Lease Agreement & Tenancy Activation
              </h3>
              <p className="text-[10px] text-slate-500">
                Formal transition from Unit Reservation to Active Tenancy
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Business Rule Banner */}
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 space-y-1">
          <span className="font-bold flex items-center gap-1.5 text-xs">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>Formal Confirmation Required</span>
          </span>
          <p className="text-[11px] leading-relaxed">
            A reservation holds your unit exclusively, but does not activate an active tenancy without the required confirmation and signed agreements.
          </p>
        </div>

        {!isSuccess ? (
          <form onSubmit={handleConfirmTenancy} className="space-y-4">
            {/* Agreement Specs */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Property:</span>
                <strong className="text-slate-900 dark:text-slate-100">{propertyTitle} ({unitNumber})</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Landlord:</span>
                <span className="text-slate-900 dark:text-slate-100">Peter Mwangi (Sunrise Properties Ltd)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Monthly Rent:</span>
                <strong className="text-slate-900 dark:text-slate-100">KSh {monthlyRent.toLocaleString()}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Deposit Protected:</span>
                <span className="text-teal-600 dark:text-teal-400 font-bold">KSh {monthlyRent.toLocaleString()} (Roomee Escrow)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lease Term:</span>
                <span className="text-slate-900 dark:text-slate-100">12 Months (Renewable)</span>
              </div>
            </div>

            {/* Terms Checkboxes */}
            <div className="space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded-sm text-teal-600 focus:ring-teal-500"
                />
                <span className="text-[11px] text-slate-700 dark:text-slate-300">
                  I confirm that I have reviewed the property condition, residential rules, and garbage/water service specifications.
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeRentSchedule}
                  onChange={(e) => setAgreeRentSchedule(e.target.checked)}
                  className="mt-0.5 rounded-sm text-teal-600 focus:ring-teal-500"
                />
                <span className="text-[11px] text-slate-700 dark:text-slate-300">
                  I agree to the monthly rent schedule of <strong>KSh {monthlyRent.toLocaleString()}</strong> payable on or before the 1st of each calendar month.
                </span>
              </label>
            </div>

            {/* Signature Input */}
            <div className="space-y-1.5 pt-1">
              <label className="font-bold text-slate-800 dark:text-slate-200 block">
                Electronic Signature (Type Legal Full Name)
              </label>
              <input
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                placeholder="e.g. Mohammed Kamau"
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-xs text-slate-900 dark:text-slate-100 outline-hidden focus:border-teal-500"
                required
              />
              <span className="text-[10px] text-slate-400 block">
                Typing your full legal name constitutes a legally enforceable electronic signature under the Kenya Kenya Information and Communications Act.
              </span>
            </div>

            {errorMessage && (
              <div className="p-2.5 bg-rose-50 text-rose-800 rounded-xl border border-rose-200 text-xs">
                {errorMessage}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-3 bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                {isSubmitting ? 'Activating Tenancy...' : 'Sign Agreement & Activate Tenancy'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          /* Confirmation Success State */
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-md">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 block">
                Tenancy Formally Confirmed
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                Welcome Home, {signatureName}!
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Your residential lease for <strong>{propertyTitle} ({unitNumber})</strong> is officially executed and active. You now have full access to the Tenant Dashboard.
              </p>
            </div>

            <button
              onClick={() => {
                onConfirmed();
                onClose();
              }}
              className="w-full py-3.5 bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs rounded-xl shadow-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>Launch Tenant Dashboard</span>
              <ArrowRight className="w-4 h-4 text-emerald-300" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

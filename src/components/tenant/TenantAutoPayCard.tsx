import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';

export interface TenantAutoPayMandatePayload {
  tenant_id: string;
  enabled: boolean;
  payment_method: 'mpesa' | 'card';
  mpesa_phone?: string;
  card_brand?: 'Visa' | 'Mastercard';
  card_last4?: string;
  card_expiry?: string;
  cardholder_name?: string;
  debit_day_of_month: number;
  apply_referral_credits: boolean;
  monthly_rent_cap: number;
  mandate_reference: string;
  next_debit_date: string;
  authorization_consent: boolean;
  authorized_at?: string;
  updated_at: string;
}

interface TenantAutoPayCardProps {
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  monthlyRent: number;
  outstandingBalance: number;
  initialMandate?: TenantAutoPayMandatePayload | null;
  availableCreditBalance?: number;
  onToast?: (msg: string) => void;
  onMandateUpdated?: (mandate: TenantAutoPayMandatePayload) => void;
}

export const TenantAutoPayCard: React.FC<TenantAutoPayCardProps> = ({
  tenantId,
  tenantName,
  tenantPhone,
  monthlyRent,
  outstandingBalance,
  initialMandate = null,
  availableCreditBalance = 0,
  onToast,
  onMandateUpdated,
}) => {
  const [mandate, setMandate] = useState<TenantAutoPayMandatePayload | null>(initialMandate);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'card'>(
    initialMandate?.payment_method || 'mpesa'
  );
  const [mpesaPhone, setMpesaPhone] = useState<string>(
    initialMandate?.mpesa_phone || tenantPhone || '+254712345678'
  );
  const [mpesaPhoneValid, setMpesaPhoneValid] = useState<boolean>(true);
  const [cardBrand, setCardBrand] = useState<'Visa' | 'Mastercard'>(
    initialMandate?.card_brand || 'Visa'
  );
  const [cardholderName, setCardholderName] = useState<string>(
    initialMandate?.cardholder_name || tenantName || 'Mohammed Kamau'
  );
  const [cardLast4, setCardLast4] = useState<string>(initialMandate?.card_last4 || '4242');
  const [cardExpiry, setCardExpiry] = useState<string>(initialMandate?.card_expiry || '08/29');
  const [debitDay, setDebitDay] = useState<number>(initialMandate?.debit_day_of_month || 1);
  const [applyReferralCredits, setApplyReferralCredits] = useState<boolean>(
    initialMandate?.apply_referral_credits ?? true
  );
  const [consentChecked, setConsentChecked] = useState<boolean>(
    Boolean(initialMandate?.authorization_consent)
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAutoPay = useCallback(async () => {
    try {
      const res = await authClient.authFetch(
        `/api/tenant/autopay?tenantId=${encodeURIComponent(tenantId)}`
      );
      const data = await res.json();
      if (data.success && data.autoPay) {
        const m: TenantAutoPayMandatePayload = data.autoPay;
        setMandate(m);
        setPaymentMethod(m.payment_method);
        setMpesaPhone(m.mpesa_phone || tenantPhone || '+254712345678');
        setCardBrand(m.card_brand || 'Visa');
        setCardholderName(m.cardholder_name || tenantName);
        setCardLast4(m.card_last4 || '4242');
        setCardExpiry(m.card_expiry || '08/29');
        setDebitDay(m.debit_day_of_month || 1);
        setApplyReferralCredits(m.apply_referral_credits);
        setConsentChecked(Boolean(m.authorization_consent || m.enabled));
      }
    } catch {
      // Non-blocking initial sync
    }
  }, [tenantId, tenantName, tenantPhone]);

  useEffect(() => {
    void loadAutoPay();
  }, [loadAutoPay]);

  const effectiveDebitEstimate = applyReferralCredits
    ? Math.max(0, (outstandingBalance > 0 ? outstandingBalance : monthlyRent) - availableCreditBalance)
    : outstandingBalance > 0
    ? outstandingBalance
    : monthlyRent;

  const isEnabled = Boolean(mandate?.enabled);

  const persistMandate = async (nextEnabled: boolean) => {
    setErrorMsg(null);
    if (nextEnabled) {
      if (paymentMethod === 'mpesa' && !mpesaPhoneValid) {
        setErrorMsg('Enter a valid Kenyan Safaricom M-Pesa number (+2547... or +2541...).');
        return;
      }
      if (paymentMethod === 'card') {
        const digits = cardLast4.replace(/\D/g, '');
        if (digits.length < 4 || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim()) || !cardholderName.trim()) {
          setErrorMsg('Complete cardholder name, last 4 digits, and MM/YY expiry for recurring card debit.');
          return;
        }
      }
      if (!consentChecked) {
        setErrorMsg('Confirm the recurring authorization consent checkbox to schedule Auto-Pay.');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await authClient.authFetch('/api/tenant/autopay', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          enabled: nextEnabled,
          paymentMethod,
          mpesaPhone: mpesaPhone.trim(),
          cardBrand,
          cardLast4: cardLast4.replace(/\D/g, '').slice(-4),
          cardExpiry: cardExpiry.trim(),
          cardholderName: cardholderName.trim(),
          debitDayOfMonth: debitDay,
          applyReferralCredits,
          authorizationConsent: nextEnabled ? true : consentChecked,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not update Schedule Auto-Pay.');
        return;
      }

      setMandate(data.autoPay);
      setIsEditing(false);
      onMandateUpdated?.(data.autoPay);
      onToast?.(data.message);
    } catch {
      setErrorMsg('Network error saving Auto-Pay authorization.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSwitch = () => {
    if (isEnabled) {
      void persistMandate(false);
    } else {
      setErrorMsg(null);
      setIsEditing(true);
    }
  };

  return (
    <section
      aria-label="Schedule Auto-Pay"
      className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-3.5"
    >
      {/* Header Row with Schedule Auto-Pay Switch */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-300'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Schedule Auto-Pay
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEnabled && mandate
                ? `Active · ${
                    mandate.payment_method === 'mpesa'
                      ? `M-Pesa (${mandate.mpesa_phone})`
                      : `${mandate.card_brand} •••• ${mandate.card_last4}`
                  } · Next debit ${mandate.next_debit_date}`
                : 'Authorize recurring monthly M-Pesa or card rent debits'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          aria-label="Toggle Schedule Auto-Pay"
          disabled={saving}
          onClick={handleToggleSwitch}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
            isEnabled
              ? 'bg-emerald-600 border-emerald-600'
              : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
              isEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Active Mandate Summary Strip (when enabled & collapsed) */}
      {isEnabled && mandate && !isEditing && (
        <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Recurring Monthly Mandate Authorized</span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Ref: {mandate.mandate_reference}</span>
              <span>·</span>
              <span>Day {mandate.debit_day_of_month} monthly</span>
              <span>·</span>
              <span>Est. KSh {effectiveDebitEstimate.toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              Edit Mandate
            </button>
          </div>
        </div>
      )}

      {/* Configuration & Authorization Form (when toggling ON or editing) */}
      {isEditing && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3.5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Rail Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Recurring Payment Rail
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('mpesa')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                  paymentMethod === 'mpesa'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold">M-Pesa Recurring</div>
                  <div className="text-[10px] opacity-80">Monthly STK Prompt</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                  paymentMethod === 'card'
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <CreditCard className="w-4 h-4 text-teal-600 shrink-0" />
                <div>
                  <div className="font-bold">Debit / Credit Card</div>
                  <div className="text-[10px] opacity-80">Visa · Mastercard</div>
                </div>
              </button>
            </div>
          </div>

          {paymentMethod === 'mpesa' ? (
            <PhoneInput
              id="autopay-mpesa-phone"
              label="Safaricom M-Pesa Auto-Debit Number"
              required
              compact
              defaultCountryIso="KE"
              value={mpesaPhone}
              onChange={(val, info) => {
                setMpesaPhone(info.e164 || val);
                setMpesaPhoneValid(info.valid);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Card Network
                </label>
                <select
                  value={cardBrand}
                  onChange={(e) => setCardBrand(e.target.value as 'Visa' | 'Mastercard')}
                  className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                  placeholder="Mohammed Kamau"
                  className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Card Last 4 Digits
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4242"
                  className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expiry (MM/YY)
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  placeholder="08/29"
                  className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Monthly Debit Day
              </label>
              <select
                value={debitDay}
                onChange={(e) => setDebitDay(Number(e.target.value))}
                className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs text-slate-900 dark:text-slate-100"
              >
                <option value={1}>1st of every month</option>
                <option value={3}>3rd of every month</option>
                <option value={5}>5th of every month</option>
                <option value={28}>28th of every month (Advance)</option>
              </select>
            </div>
            <div className="p-2.5 rounded-xl bg-white/55 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-center">
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Scheduled Debit Estimate
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                KSh {effectiveDebitEstimate.toLocaleString()} / month
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={applyReferralCredits}
                onChange={(e) => setApplyReferralCredits(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>Automatically deduct Roomee Referral credits before monthly charge</span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                I authorize Roomee Fiduciary Escrow to debit KSh {monthlyRent.toLocaleString()} max per month via{' '}
                {paymentMethod === 'mpesa' ? 'M-Pesa' : 'my saved card'} on day {debitDay} until paused.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistMandate(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{saving ? 'Authorizing...' : 'Authorize Auto-Pay'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

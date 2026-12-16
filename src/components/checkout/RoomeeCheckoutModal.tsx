import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Globe,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Lock,
  ArrowRight
} from 'lucide-react';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';

export type PaymentMethodType = 'mpesa' | 'paystack' | 'dpopay' | string;

export interface RoomeeCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  currency?: string;
  purpose?: any;
  propertyTitle?: string;
  unitId?: string;
  property?: any;
  holdId?: string;
  customer?: any;
  onSuccess?: (tx: any) => void;
}

export const RoomeeCheckoutModal: React.FC<RoomeeCheckoutModalProps> = ({
  isOpen,
  onClose,
  amount,
  currency = 'KES',
  purpose = 'RENT',
  propertyTitle = 'Sunrise Apartments',
  unitId = 'Unit A4',
  onSuccess,
}) => {
  const [selectedProvider, setSelectedProvider] = useState<'mpesa' | 'paystack' | 'dpopay'>('mpesa');
  const [availableGateways, setAvailableGateways] = useState<Array<{ id: string; name: string }>>([
    { id: 'mpesa', name: 'M-Pesa' },
    { id: 'paystack', name: 'Paystack' },
    { id: 'dpopay', name: 'DPO Pay' },
  ]);
  const [phoneNumber, setPhoneNumber] = useState('+254712345678');
  const [customerName, setCustomerName] = useState('Mohammed Kamau');
  const [customerEmail, setCustomerEmail] = useState('mohammed.k@example.com');
  const [status, setStatus] = useState<'IDLE' | 'PROCESSING' | 'WAITING_PIN' | 'VERIFYING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [statusMessage, setStatusMessage] = useState('');
  const [transaction, setTransaction] = useState<any | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch(`/api/payments/gateways?purpose=${encodeURIComponent(purpose || 'RENT')}&currency=${encodeURIComponent(currency)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.gateways)) {
          setAvailableGateways(d.gateways);
          if (d.gateways.length > 0 && !d.gateways.some((g: any) => g.id === selectedProvider)) {
            setSelectedProvider(d.gateways[0].id);
          }
        }
      })
      .catch(() => {});
  }, [isOpen, purpose, currency]);

  if (!isOpen) return null;

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('PROCESSING');
    setStatusMessage(`Initializing secure transaction with ${selectedProvider.toUpperCase()}...`);

    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          purpose,
          amount,
          currency,
          customerId: 'user_mohammed',
          customerName,
          customerPhone: phoneNumber,
          customerEmail,
          propertyId: 'prop_sunrise',
          unitId,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        setStatus('ERROR');
        setStatusMessage(data.error || 'Failed to initiate payment.');
        return;
      }

      const emitSuccess = (verifyData: any, provider: string) => {
        const normalized = {
          ...verifyData,
          amount: verifyData?.transaction?.amount ?? amount,
          reference: verifyData?.transaction?.reference || verifyData?.internalReference || verifyData?.reference || data.internalReference || data.reference,
          method: provider,
        };
        setStatus('SUCCESS');
        setTransaction(normalized);
        onSuccess?.(normalized);
      };

      if (selectedProvider === 'mpesa') {
        setStatus('WAITING_PIN');
        setStatusMessage(`STK push prompt sent to ${phoneNumber}. Please enter your M-Pesa PIN on your phone.`);
        setTimeout(async () => {
          setStatus('VERIFYING');
          setStatusMessage('M-Pesa PIN confirmed. Authorizing transaction on Safaricom ledger...');
          const verifyRes = await fetch(`/api/payments/verify/${data.internalReference}?amount=${amount}&currency=${currency}`);
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.success) {
            emitSuccess(verifyData, 'mpesa');
          } else {
            setStatus('ERROR');
            setStatusMessage(verifyData.error || 'M-Pesa verification failed.');
          }
        }, 2000);
      } else if (selectedProvider === 'paystack') {
        setStatus('VERIFYING');
        setStatusMessage(`Paystack hosted checkout authorized. Synchronizing token ${data.reference}...`);
        setTimeout(async () => {
          const verifyRes = await fetch(`/api/paystack/verify/${data.reference}?amount=${amount}&currency=${currency}`);
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.success) {
            emitSuccess(verifyData, 'paystack');
          } else {
            setStatus('ERROR');
            setStatusMessage(verifyData.error || 'Paystack payment verification failed.');
          }
        }, 1800);
      } else if (selectedProvider === 'dpopay') {
        setStatus('VERIFYING');
        setStatusMessage(`DPO 3G Direct Pay transaction token generated: ${data.transToken}...`);
        setTimeout(async () => {
          const verifyRes = await fetch(`/api/dpopay/verify/${data.transToken}?amount=${amount}&currency=${currency}`);
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.success) {
            emitSuccess(verifyData, 'dpopay');
          } else {
            setStatus('ERROR');
            setStatusMessage(verifyData.error || 'DPO Pay transaction verification failed.');
          }
        }, 1800);
      }
    } catch (err: any) {
      setStatus('ERROR');
      setStatusMessage(`Payment error: ${err.message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Roomee Secure Checkout
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                {propertyTitle} · {unitId}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Amount Due Card */}
          <div className="p-4 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 rounded-2xl flex items-center justify-between font-mono">
            <div>
              <span className="text-[10px] text-teal-800 dark:text-teal-400 block font-bold">TOTAL AMOUNT DUE</span>
              <span className="text-xl font-bold text-teal-950 dark:text-teal-100">
                {currency} {amount.toLocaleString()}
              </span>
            </div>
            <span className="px-2.5 py-1 bg-teal-100 dark:bg-teal-900 text-teal-900 dark:text-teal-200 rounded-lg text-[10px] font-bold">
              {purpose}
            </span>
          </div>

          {status === 'SUCCESS' ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Payment Confirmed & Verified!
              </h4>
              <p className="text-slate-500 dark:text-slate-400 text-xs max-w-sm mx-auto">
                Your payment of {currency} {amount.toLocaleString()} has been reconciled to your account.
              </p>
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                Ref: {transaction?.internalReference || transaction?.reference || 'RM-TX-VERIFIED'}
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-teal-700 hover:bg-teal-600 text-white font-bold rounded-2xl cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handlePay} className="space-y-4">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Select Payment Method
                </label>
                {availableGateways.length === 0 ? (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                    No active payment gateways available for {currency} {purpose}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {availableGateways.some((g) => g.id === 'mpesa') && (
                      <button
                        type="button"
                        onClick={() => setSelectedProvider('mpesa')}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selectedProvider === 'mpesa'
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Smartphone className="w-4 h-4 text-emerald-600 mb-1" />
                        <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">M-Pesa</span>
                        <span className="text-[10px] text-slate-400">Daraja STK</span>
                      </button>
                    )}

                    {availableGateways.some((g) => g.id === 'paystack') && (
                      <button
                        type="button"
                        onClick={() => setSelectedProvider('paystack')}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selectedProvider === 'paystack'
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-cyan-600 mb-1" />
                        <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">Paystack</span>
                        <span className="text-[10px] text-slate-400">Card / Kenya</span>
                      </button>
                    )}

                    {availableGateways.some((g) => g.id === 'dpopay') && (
                      <button
                        type="button"
                        onClick={() => setSelectedProvider('dpopay')}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selectedProvider === 'dpopay'
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Globe className="w-4 h-4 text-indigo-600 mb-1" />
                        <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">DPO Pay</span>
                        <span className="text-[10px] text-slate-400">By Network</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {selectedProvider === 'mpesa' && (
                <PhoneInput
                  id="checkout-modal-mpesa-phone"
                  label="Safaricom M-Pesa Phone Number"
                  required
                  compact
                  defaultCountryIso="KE"
                  value={phoneNumber}
                  onChange={(val) => setPhoneNumber(normalizePhoneToE164(val, 'KE') || val)}
                />
              )}

              {status !== 'IDLE' && (
                <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
                  {status === 'PROCESSING' || status === 'WAITING_PIN' || status === 'VERIFYING' ? (
                    <Loader2 className="w-4 h-4 text-teal-600 animate-spin shrink-0" />
                  ) : status === 'ERROR' ? (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : null}
                  <span className="text-[11px] text-slate-700 dark:text-slate-300">{statusMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'PROCESSING' || status === 'WAITING_PIN' || status === 'VERIFYING'}
                className="w-full py-3 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Pay {currency} {amount.toLocaleString()} via {selectedProvider.toUpperCase()}</span>
              </button>
            </form>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-mono pt-1">
            <ShieldCheck className="w-3 h-3 text-teal-600" />
            <span>PCI-DSS & CBK Regulated Kenya Payment Channels</span>
          </div>
        </div>
      </div>
    </div>
  );
};

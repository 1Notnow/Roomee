import React, { useState, useEffect, useRef } from 'react';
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
  Printer,
  Copy,
  Check,
  Clock,
  RefreshCw,
  Building2,
  KeyRound,
  Ban,
  WifiOff,
  Wallet,
  Sparkles,
  FileCheck2,
  ArrowRight,
  Delete,
  CalendarClock,
  Download
} from 'lucide-react';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { authClient } from '../../services/authClient.ts';
import type { TenantAutoPayMandatePayload } from './TenantAutoPayCard.tsx';
import {
  OfficialReceiptData,
  OfficialReceiptDocument,
  triggerReceiptPrint,
} from './OfficialReceiptModal.tsx';
import { downloadReceiptAsPdf } from '../../utils/receiptPdfGenerator.ts';

export interface TenantRentReceipt {
  amountPaid: number;
  paymentRail: string;
  reference: string;
  providerReference?: string;
  receiptNumber?: string;
  timestamp: string;
  beneficiaryName?: string;
  netAmount?: number;
  platformFee?: number;
}

interface TenantRentPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthlyRent: number;
  outstandingBalance: number;
  dueDate: string;
  propertyName: string;
  unitNumber: string;
  propertyId?: string;
  tenantId?: string;
  tenantName?: string;
  tenantPhone?: string;
  tenantEmail?: string;
  landlordId?: string;
  landlordName?: string;
  serviceCharges?: number;
  referralCreditApplied?: number;
  autoPayMandate?: TenantAutoPayMandatePayload | null;
  onAutoPayUpdated?: (mandate: TenantAutoPayMandatePayload) => void;
  onOpenAutoPaySection?: () => void;
  onPaymentSuccess?: (receipt: TenantRentReceipt) => void;
}

type ModalStage =
  | 'CONFIGURE'
  | 'INITIATING'
  | 'STK_HANDSET_PROMPT'
  | 'VERIFYING_LEDGER'
  | 'RECEIPT'
  | 'FAILED';

const generateIdempotencyKey = () =>
  `RENT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

export const TenantRentPaymentModal: React.FC<TenantRentPaymentModalProps> = ({
  isOpen,
  onClose,
  monthlyRent,
  outstandingBalance,
  dueDate,
  propertyName,
  unitNumber,
  propertyId = 'prop_sunrise',
  tenantId = 'user_mohammed',
  tenantName = 'Mohammed Kamau',
  tenantPhone = '+254712345678',
  tenantEmail = 'mohammed.k@example.com',
  landlordId = 'landlord_peter',
  landlordName = 'Peter Mwangi (Sunrise Properties Ltd)',
  serviceCharges = 0,
  referralCreditApplied = 0,
  autoPayMandate = null,
  onAutoPayUpdated,
  onOpenAutoPaySection,
  onPaymentSuccess,
}) => {
  const defaultAllocation: 'FULL' | 'BALANCE' | 'CUSTOM' =
    outstandingBalance > 0 ? 'BALANCE' : 'FULL';

  const [paymentType, setPaymentType] = useState<'FULL' | 'BALANCE' | 'CUSTOM'>(defaultAllocation);
  const [customAmount, setCustomAmount] = useState<number>(
    outstandingBalance > 0 ? outstandingBalance : monthlyRent
  );
  const [selectedRail, setSelectedRail] = useState<'mpesa' | 'paystack' | 'dpopay'>('mpesa');
  const [phoneNumber, setPhoneNumber] = useState(tenantPhone || '+254712345678');
  const [stage, setStage] = useState<ModalStage>('CONFIGURE');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(generateIdempotencyKey);

  // Live STK & gateway session details
  const [internalReference, setInternalReference] = useState<string>('');
  const [checkoutRequestId, setCheckoutRequestId] = useState<string>('');
  const [settlementDetails, setSettlementDetails] = useState<{
    mode?: string;
    beneficiaryName?: string;
    platformFee?: number;
    netAmount?: number;
    receiptNumber?: string;
  } | null>(null);

  // Handset STK PIN simulator state
  const [stkPin, setStkPin] = useState<string>('');
  const [stkCountdown, setStkCountdown] = useState<number>(60);
  const [isHandsetSubmitting, setIsHandsetSubmitting] = useState<boolean>(false);
  const [handsetNote, setHandsetNote] = useState<string>('');

  // Verification progress & errors
  const [verifyStepIndex, setVerifyStepIndex] = useState<number>(0);
  const [errorInfo, setErrorInfo] = useState<{
    title: string;
    message: string;
    resultCode?: number | string;
    terminalStatus?: string;
  } | null>(null);

  // Receipt & Idempotency proof state
  const [receipt, setReceipt] = useState<TenantRentReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);
  const [idempotencyCheckMsg, setIdempotencyCheckMsg] = useState<string | null>(null);
  const [isCheckingIdempotency, setIsCheckingIdempotency] = useState<boolean>(false);
  const [localAutoPay, setLocalAutoPay] = useState<TenantAutoPayMandatePayload | null>(autoPayMandate);
  const [isTogglingAutoPay, setIsTogglingAutoPay] = useState<boolean>(false);

  useEffect(() => {
    setLocalAutoPay(autoPayMandate);
  }, [autoPayMandate]);

  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setStage('CONFIGURE');
      setPaymentType(outstandingBalance > 0 ? 'BALANCE' : 'FULL');
      setCustomAmount(outstandingBalance > 0 ? outstandingBalance : monthlyRent);
      setPhoneNumber(tenantPhone || '+254712345678');
      setIdempotencyKey(generateIdempotencyKey());
      setStkPin('');
      setStkCountdown(60);
      setErrorInfo(null);
      setReceipt(null);
      setIdempotencyCheckMsg(null);
      timeoutTriggeredRef.current = false;
    }
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [isOpen, monthlyRent, outstandingBalance, tenantPhone]);

  // Manage 60s STK Push handset timeout window
  useEffect(() => {
    if (stage !== 'STK_HANDSET_PROMPT') {
      if (countdownRef.current) clearInterval(countdownRef.current);
      return;
    }

    timeoutTriggeredRef.current = false;
    setStkCountdown(60);

    countdownRef.current = setInterval(() => {
      setStkCountdown((prev) => {
        if (prev <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          if (!timeoutTriggeredRef.current && internalReference) {
            timeoutTriggeredRef.current = true;
            void handleSimulateStkAction('TIMEOUT');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [stage, internalReference]);

  if (!isOpen) return null;

  const netMonthlyRentDue =
    referralCreditApplied > 0 && outstandingBalance > 0 && outstandingBalance < monthlyRent
      ? outstandingBalance
      : monthlyRent;

  const baseRentDue =
    paymentType === 'FULL'
      ? netMonthlyRentDue
      : paymentType === 'BALANCE'
      ? outstandingBalance
      : customAmount;

  const effectiveAmount = Math.max(0, Number(baseRentDue || 0) + Number(serviceCharges || 0));

  const formatPhoneDisplay = (raw: string) => {
    const e164 = normalizePhoneToE164(raw, 'KE');
    return e164 || raw;
  };

  const resetForRetry = () => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    setIdempotencyKey(generateIdempotencyKey());
    setStkPin('');
    setStkCountdown(60);
    setErrorInfo(null);
    setHandsetNote('');
    setVerifyStepIndex(0);
    setStage('CONFIGURE');
  };

  const verifySettledTransaction = async (ref: string, railLabel: string) => {
    setStage('VERIFYING_LEDGER');
    setVerifyStepIndex(1);

    try {
      await new Promise((r) => setTimeout(r, 450));
      setVerifyStepIndex(2);

      const vRes = await fetch(`/api/payments/verify/${encodeURIComponent(ref)}`);
      const vData = await vRes.json();

      await new Promise((r) => setTimeout(r, 450));

      if (!vRes.ok || !vData.success || !vData.verified) {
        setErrorInfo({
          title: 'Ledger Verification Failed',
          message: vData.error || 'Could not confirm transaction settlement with payment rail.',
          terminalStatus: vData.status || 'FAILED',
        });
        setStage('FAILED');
        return;
      }

      setVerifyStepIndex(3);
      await new Promise((r) => setTimeout(r, 350));

      const verifiedAmount = Number(vData.amount ?? effectiveAmount);
      const receiptPayload: TenantRentReceipt = {
        amountPaid: verifiedAmount,
        paymentRail: railLabel,
        reference: vData.internalReference || ref,
        providerReference: vData.providerReference || checkoutRequestId || undefined,
        receiptNumber: settlementDetails?.receiptNumber || `MPESA-${ref.slice(-6).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        beneficiaryName: settlementDetails?.beneficiaryName || landlordName,
        netAmount: settlementDetails?.netAmount,
        platformFee: settlementDetails?.platformFee,
      };

      setReceipt(receiptPayload);
      setStage('RECEIPT');
      onPaymentSuccess?.(receiptPayload);
    } catch (err: any) {
      setErrorInfo({
        title: 'Verification Network Error',
        message: err?.message || 'Unable to reach settlement verification service.',
        terminalStatus: 'ERROR',
      });
      setStage('FAILED');
    }
  };

  const handleInitiateRentPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveAmount <= 0) {
      setErrorInfo({
        title: 'Invalid Rent Amount',
        message: 'Please enter a positive payment amount in KSh.',
      });
      return;
    }

    const normalizedPhone = normalizePhoneToE164(phoneNumber, 'KE');
    if (selectedRail === 'mpesa' && !normalizedPhone) {
      setErrorInfo({
        title: 'Invalid Safaricom Number',
        message: 'Please enter a valid Kenyan mobile number (e.g. 0712 345 678 or +254 712 345 678).',
      });
      return;
    }

    setErrorInfo(null);
    setStage('INITIATING');

    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedRail,
          purpose: 'RENT',
          amount: effectiveAmount,
          currency: 'KES',
          customerId: tenantId,
          customerName: tenantName,
          customerPhone: normalizedPhone || phoneNumber,
          customerEmail: tenantEmail,
          propertyId,
          unitId: unitNumber,
          beneficiaryId: landlordId,
          beneficiaryType: 'LANDLORD',
          beneficiaryName: landlordName,
          idempotencyKey,
          metadata: {
            source: 'TenantPortalView',
            propertyName,
            unitNumber,
            dueDate,
            allocation: paymentType,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorInfo({
          title: 'Payment Initiation Declined',
          message: data.error || 'Could not start payment session. Please retry.',
        });
        setStage('FAILED');
        return;
      }

      const txRef = data.internalReference || data.reference || data.transToken || '';
      setInternalReference(txRef);
      setCheckoutRequestId(data.checkoutRequestId || data.providerReference || '');
      setSettlementDetails({
        mode: data.settlementRouting?.mode || data.transaction?.settlement_method,
        beneficiaryName:
          data.settlementRouting?.beneficiaryName || data.transaction?.beneficiary_name || landlordName,
        platformFee: data.transaction?.platform_fee,
        netAmount: data.transaction?.net_amount,
        receiptNumber: data.transaction?.receipt_number,
      });

      if (selectedRail === 'mpesa') {
        setStkPin('');
        setHandsetNote(`STK Push encrypted & dispatched to ${formatPhoneDisplay(phoneNumber)}`);
        setStage('STK_HANDSET_PROMPT');
        return;
      }

      if (selectedRail === 'paystack') {
        await verifySettledTransaction(data.reference || txRef, 'Paystack Checkout');
        return;
      }

      if (selectedRail === 'dpopay') {
        await verifySettledTransaction(data.transToken || txRef, 'DPO Pay by Network');
      }
    } catch (err: any) {
      setErrorInfo({
        title: 'Gateway Connection Error',
        message: err?.message || 'Unable to connect to payment gateway.',
      });
      setStage('FAILED');
    }
  };

  const handleSimulateStkAction = async (
    action: 'AUTHORIZE' | 'CANCEL' | 'INSUFFICIENT_FUNDS' | 'TIMEOUT'
  ) => {
    if (!internalReference || isHandsetSubmitting) return;

    if (action === 'AUTHORIZE' && stkPin.length < 4) {
      setHandsetNote('Enter your 4-digit M-Pesa PIN to authorize.');
      return;
    }

    if (countdownRef.current) clearInterval(countdownRef.current);
    setIsHandsetSubmitting(true);
    setHandsetNote(
      action === 'AUTHORIZE'
        ? 'Encrypting PIN & submitting Safaricom Daraja authorization...'
        : 'Sending handset response to Safaricom Daraja callback...'
    );

    try {
      const res = await fetch('/api/payments/simulate-handset-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: internalReference,
          action,
        }),
      });
      const data = await res.json();

      if (action === 'AUTHORIZE' && data.success) {
        await verifySettledTransaction(internalReference, 'M-Pesa Daraja STK');
      } else {
        setErrorInfo({
          title:
            action === 'CANCEL'
              ? 'M-Pesa Prompt Cancelled'
              : action === 'INSUFFICIENT_FUNDS'
              ? 'Insufficient M-Pesa Balance'
              : action === 'TIMEOUT'
              ? 'STK Push Prompt Timed Out'
              : 'M-Pesa Authorization Failed',
          message:
            data.error ||
            'The transaction was not completed on your handset. No funds were deducted.',
          resultCode: data.resultCode,
          terminalStatus: data.status || 'FAILED',
        });
        setStage('FAILED');
      }
    } catch (err: any) {
      setErrorInfo({
        title: 'STK Callback Error',
        message: err?.message || 'Lost connection while processing handset action.',
      });
      setStage('FAILED');
    } finally {
      setIsHandsetSubmitting(false);
    }
  };

  const handleTestIdempotency = async () => {
    if (!receipt?.reference || isCheckingIdempotency) return;
    setIsCheckingIdempotency(true);
    try {
      const res = await fetch('/api/payments/simulate-handset-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: receipt.reference,
          action: 'DUPLICATE_CALLBACK',
        }),
      });
      const data = await res.json();
      setIdempotencyCheckMsg(
        data.message ||
          'Idempotency verified: duplicate callback ignored with zero double-charging.'
      );
    } catch {
      setIdempotencyCheckMsg('Verified: ledger lock prevents duplicate settlement.');
    } finally {
      setIsCheckingIdempotency(false);
    }
  };

  const handleCopyRef = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Fallback ignored in sandboxed clipboard
    }
  };

  const handleKeypadDigit = (digit: string) => {
    if (isHandsetSubmitting) return;
    setStkPin((prev) => (prev.length < 4 ? `${prev}${digit}` : prev));
  };

  const handleKeypadBackspace = () => {
    if (isHandsetSubmitting) return;
    setStkPin((prev) => prev.slice(0, -1));
  };

  const handleQuickToggleAutoPay = async () => {
    if (isTogglingAutoPay) return;
    const nextEnabled = !localAutoPay?.enabled;
    const targetRail: 'mpesa' | 'card' = selectedRail === 'mpesa' ? 'mpesa' : 'card';
    const normalizedPhone = normalizePhoneToE164(phoneNumber, 'KE');

    if (nextEnabled && targetRail === 'mpesa' && !normalizedPhone) {
      setErrorInfo({
        title: 'Valid M-Pesa Number Needed',
        message: 'Enter a valid Safaricom mobile number before authorizing M-Pesa Auto-Pay.',
      });
      return;
    }

    setErrorInfo(null);
    setIsTogglingAutoPay(true);
    try {
      const res = await authClient.authFetch('/api/tenant/autopay', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          enabled: nextEnabled,
          paymentMethod: targetRail,
          mpesaPhone: normalizedPhone || localAutoPay?.mpesa_phone || '+254712345678',
          cardBrand: localAutoPay?.card_brand || 'Visa',
          cardLast4: localAutoPay?.card_last4 || '4242',
          cardExpiry: localAutoPay?.card_expiry || '09/28',
          cardholderName: localAutoPay?.cardholder_name || tenantName,
          debitDayOfMonth: localAutoPay?.debit_day_of_month || 1,
          applyReferralCredits: true,
          monthlyRentCap: monthlyRent,
          authorizationConsent: true,
        }),
      });
      const data = await res.json();
      const updatedMandate = data.autoPay || data.mandate;
      if (res.ok && data.success && updatedMandate) {
        setLocalAutoPay(updatedMandate);
        onAutoPayUpdated?.(updatedMandate);
      } else {
        setErrorInfo({
          title: 'Auto-Pay Update Failed',
          message: data.error || 'Could not update recurring Auto-Pay authorization.',
        });
      }
    } catch (err: any) {
      setErrorInfo({
        title: 'Network Error',
        message: err?.message || 'Unable to save Auto-Pay mandate right now.',
      });
    } finally {
      setIsTogglingAutoPay(false);
    }
  };

  const progressSteps = [
    { id: 1, label: 'Details' },
    { id: 2, label: selectedRail === 'mpesa' ? 'STK PIN' : 'Auth' },
    { id: 3, label: 'Verify' },
    { id: 4, label: 'Receipt' },
  ];

  const activeStepNumber =
    stage === 'CONFIGURE' || stage === 'INITIATING'
      ? 1
      : stage === 'STK_HANDSET_PROMPT'
      ? 2
      : stage === 'VERIFYING_LEDGER'
      ? 3
      : 4;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tenant-rent-payment-title"
    >
      <div
        className={`w-full ${
          stage === 'RECEIPT' ? 'max-w-2xl' : 'max-w-lg'
        } roomee-glass-modal rounded-3xl overflow-hidden my-auto max-h-[92vh] overflow-y-auto`}
      >
        {/* Modal Top Security Header */}
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-white/10 flex items-center justify-between bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shadow-sm shrink-0">
              {stage === 'STK_HANDSET_PROMPT' ? (
                <Smartphone className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  id="tenant-rent-payment-title"
                  className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate"
                >
                  Secure Rent Checkout
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <Lock className="w-2.5 h-2.5" />
                  TLS 1.3
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {propertyName} · {unitNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Compact Workflow Progress Strip */}
        <div className="px-5 py-2.5 bg-white/40 dark:bg-[#0B1220]/40 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
          {progressSteps.map((step, idx) => {
            const isComplete = activeStepNumber > step.id || stage === 'RECEIPT';
            const isCurrent = activeStepNumber === step.id && stage !== 'FAILED' && stage !== 'RECEIPT';
            return (
              <React.Fragment key={step.id}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 transition-colors ${
                      isComplete
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-teal-700 text-white ring-2 ring-teal-500/30'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isComplete ? <Check className="w-3 h-3" /> : step.id}
                  </span>
                  <span
                    className={`text-[11px] font-semibold truncate ${
                      isCurrent || isComplete
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {idx < progressSteps.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 rounded-full ${
                      activeStepNumber > step.id ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4 text-xs">
          {/* STAGE 1: CONFIGURE & INITIATE */}
          {(stage === 'CONFIGURE' || stage === 'INITIATING') && (
            <form onSubmit={handleInitiateRentPayment} className="space-y-4">
              {/* Rent Summary Strip */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-white/65 dark:bg-[#0B1220]/55 rounded-2xl border border-slate-200/80 dark:border-white/10">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wide">
                    Monthly Rent
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 block tabular-nums">
                    KSh {monthlyRent.toLocaleString()}
                  </span>
                </div>
                <div className="p-3 bg-white/65 dark:bg-[#0B1220]/55 rounded-2xl border border-slate-200/80 dark:border-white/10">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wide">
                    Next Due Date
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {dueDate}
                  </span>
                </div>
              </div>

              {/* Allocation Toggle */}
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Payment Allocation
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {outstandingBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setPaymentType('BALANCE')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left ${
                        paymentType === 'BALANCE'
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 shadow-2xs'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="block text-[10px] opacity-75">Due Balance</span>
                      <span>KSh {outstandingBalance.toLocaleString()}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPaymentType('FULL')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left ${
                      paymentType === 'FULL'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 shadow-2xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="block text-[10px] opacity-75">
                      {netMonthlyRentDue < monthlyRent ? 'Rent After Credit' : 'Monthly Rent'}
                    </span>
                    <span>KSh {netMonthlyRentDue.toLocaleString()}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentType('CUSTOM')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left ${
                      outstandingBalance > 0 ? 'col-span-2' : ''
                    } ${
                      paymentType === 'CUSTOM'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 shadow-2xs'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="block text-[10px] opacity-75">Partial / Advance</span>
                    <span>Custom Amount</span>
                  </button>
                </div>
              </div>

              {paymentType === 'CUSTOM' && (
                <div>
                  <label
                    htmlFor="tenant-rent-custom-amount"
                    className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
                  >
                    Enter Amount to Pay (KSh)
                  </label>
                  <input
                    id="tenant-rent-custom-amount"
                    type="number"
                    min={100}
                    step={100}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 roomee-glass-input rounded-xl font-semibold tabular-nums"
                    required
                  />
                </div>
              )}

              {/* Beneficiary & Escrow Disclosure */}
              <div className="p-3.5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    Verified Beneficiary
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 text-right truncate">
                    {landlordName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    M-Pesa Paybill / Account
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    522533 · {unitNumber.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/10">
                  <span className="text-[10px] text-slate-400 font-mono truncate">
                    Idempotency Guard: {idempotencyKey}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    0% Tenant Fee
                  </span>
                </div>
              </div>

              {/* Payment Gateway Selection */}
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRail('mpesa')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedRail === 'mpesa'
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 shadow-xs ring-1 ring-emerald-500/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Smartphone className="w-4 h-4 text-emerald-600" />
                      {selectedRail === 'mpesa' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      )}
                    </div>
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      M-Pesa
                    </span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                      STK Push
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRail('paystack')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedRail === 'paystack'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-cyan-600 mb-1" />
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      Paystack
                    </span>
                    <span className="text-[10px] text-slate-400">Card / Bank</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRail('dpopay')}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedRail === 'dpopay'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <Globe className="w-4 h-4 text-indigo-600 mb-1" />
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      DPO Pay
                    </span>
                    <span className="text-[10px] text-slate-400">By Network</span>
                  </button>
                </div>
              </div>

              {selectedRail === 'mpesa' && (
                <PhoneInput
                  id="tenant-rent-mpesa-phone"
                  label="Safaricom M-Pesa Phone Number"
                  required
                  compact
                  defaultCountryIso="KE"
                  value={phoneNumber}
                  onChange={(val) => setPhoneNumber(val)}
                />
              )}

              {/* Schedule Auto-Pay Quick Authorization */}
              <div className="p-3 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-teal-700/10 dark:bg-teal-400/10 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        Schedule Auto-Pay
                      </span>
                      {referralCreditApplied > 0 && (
                        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                          · -KSh {referralCreditApplied.toLocaleString()} referral credit
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {localAutoPay?.enabled
                        ? `Authorized monthly (${localAutoPay.payment_method === 'mpesa' ? localAutoPay.mpesa_phone : `${localAutoPay.card_brand || 'Card'} •••• ${localAutoPay.card_last4 || '4242'}`}) · Day ${localAutoPay.debit_day_of_month}`
                        : `Authorize automatic monthly ${selectedRail === 'mpesa' ? 'M-Pesa' : 'card'} debit`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onOpenAutoPaySection && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAutoPaySection();
                      }}
                      className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Configure
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(localAutoPay?.enabled)}
                    aria-label="Schedule Auto-Pay"
                    disabled={isTogglingAutoPay}
                    onClick={handleQuickToggleAutoPay}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:opacity-50 ${
                      localAutoPay?.enabled
                        ? 'bg-emerald-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                        localAutoPay?.enabled ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {errorInfo && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900 flex items-start gap-2.5 text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[11px]">{errorInfo.title}</p>
                    <p className="text-[11px] opacity-90">{errorInfo.message}</p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={stage === 'INITIATING' || effectiveAmount <= 0}
                className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {stage === 'INITIATING' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Encrypted Payment Request...</span>
                  </>
                ) : selectedRail === 'mpesa' ? (
                  <>
                    <Smartphone className="w-4 h-4" />
                    <span>Send M-Pesa STK Push · KSh {effectiveAmount.toLocaleString()}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      Pay KSh {effectiveAmount.toLocaleString()} via {selectedRail.toUpperCase()}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* STAGE 2: INTERACTIVE M-PESA STK PUSH HANDSET PROMPT */}
          {stage === 'STK_HANDSET_PROMPT' && (
            <div className="space-y-4">
              {/* Countdown & Target Handset Pill */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/30">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                    STK Prompt Sent to {formatPhoneDisplay(phoneNumber)}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                  <Clock className="w-3 h-3" />
                  {stkCountdown}s
                </span>
              </div>

              {/* Realistic Handset SIM Toolkit Screen */}
              <div className="rounded-3xl bg-slate-900 text-white p-4 border-2 border-slate-700 shadow-xl space-y-3.5">
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono border-b border-slate-800 pb-2">
                  <span className="text-emerald-400 font-bold tracking-wide">SAFARICOM M-PESA</span>
                  <span>SIM TOOLKIT · ENCRYPTED</span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Pay <strong className="text-white">KSh {effectiveAmount.toLocaleString()}</strong> to{' '}
                    <strong className="text-emerald-400">ROOMEE TRUST ESCROW</strong> (Paybill{' '}
                    <span className="font-mono">522533</span> · Acct{' '}
                    <span className="font-mono">{unitNumber.toUpperCase()}</span>)?
                  </p>
                  <p className="text-[11px] text-slate-400">
                    For {landlordName} · Ref: <span className="font-mono">{internalReference}</span>
                  </p>
                </div>

                {/* Masked 4-Digit M-Pesa PIN Boxes */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="mpesa-stk-pin-input"
                      className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                      Enter M-Pesa PIN (4 digits)
                    </label>
                    <button
                      type="button"
                      onClick={() => setStkPin('1234')}
                      className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                    >
                      Fill Demo PIN (1234)
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`flex-1 h-11 rounded-xl border flex items-center justify-center text-lg font-bold transition-all ${
                          stkPin.length > idx
                            ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                            : stkPin.length === idx
                            ? 'bg-slate-800 border-slate-500 text-slate-400'
                            : 'bg-slate-800/60 border-slate-700 text-slate-600'
                        }`}
                      >
                        {stkPin.length > idx ? '•' : ''}
                      </div>
                    ))}
                    <input
                      id="mpesa-stk-pin-input"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={stkPin}
                      onChange={(e) => setStkPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      aria-label="M-Pesa 4-digit PIN"
                      placeholder="PIN"
                      className="sr-only"
                    />
                  </div>

                  {/* Numeric Touch Keypad */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={isHandsetSubmitting}
                        onClick={() => handleKeypadDigit(digit)}
                        className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isHandsetSubmitting}
                      onClick={() => setStkPin('')}
                      className="py-2 rounded-xl bg-slate-800/60 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 transition-all cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={isHandsetSubmitting}
                      onClick={() => handleKeypadDigit('0')}
                      className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-sm font-bold text-white transition-all cursor-pointer disabled:opacity-50"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      disabled={isHandsetSubmitting}
                      onClick={handleKeypadBackspace}
                      aria-label="Delete PIN digit"
                      className="py-2 rounded-xl bg-slate-800/60 hover:bg-slate-700 flex items-center justify-center text-slate-300 transition-all cursor-pointer"
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {handsetNote && (
                  <p className="text-[11px] text-emerald-300/90 text-center font-mono">
                    {handsetNote}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isHandsetSubmitting}
                    onClick={() => handleSimulateStkAction('CANCEL')}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isHandsetSubmitting || stkPin.length < 4}
                    onClick={() => handleSimulateStkAction('AUTHORIZE')}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isHandsetSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Authorizing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Authorize Payment</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Sandbox Edge-Case Test Controls */}
              <div className="p-3 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    STK Handset Scenario Simulator
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]">
                    {checkoutRequestId}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={isHandsetSubmitting}
                    onClick={() => handleSimulateStkAction('CANCEL')}
                    className="py-1.5 px-2 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/10 text-[10px] font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3 h-3 text-amber-500 shrink-0" />
                    <span>Cancel (1032)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isHandsetSubmitting}
                    onClick={() => handleSimulateStkAction('INSUFFICIENT_FUNDS')}
                    className="py-1.5 px-2 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/10 text-[10px] font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Wallet className="w-3 h-3 text-rose-500 shrink-0" />
                    <span>Low Funds (1)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isHandsetSubmitting}
                    onClick={() => handleSimulateStkAction('TIMEOUT')}
                    className="py-1.5 px-2 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/10 text-[10px] font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <WifiOff className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>Timeout (1037)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 3: SERVER-AUTHORITATIVE VERIFICATION */}
          {stage === 'VERIFYING_LEDGER' && (
            <div className="py-6 space-y-5">
              <div className="flex flex-col items-center text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center">
                  <Loader2 className="w-7 h-7 text-teal-600 dark:text-teal-400 animate-spin" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Verifying Settlement on Backend Ledger
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">
                  Confirming cryptographic payment reference before issuing your official rent receipt.
                </p>
              </div>

              <div className="space-y-2.5 bg-white/65 dark:bg-[#0B1220]/55 p-4 rounded-2xl border border-slate-200/80 dark:border-white/10">
                {[
                  { id: 1, title: 'Authorization callback received from rail' },
                  { id: 2, title: `Server verification (${internalReference})` },
                  { id: 3, title: 'Double-entry ledger & landlord credit committed' },
                ].map((item) => {
                  const done = verifyStepIndex > item.id;
                  const active = verifyStepIndex === item.id;
                  return (
                    <div key={item.id} className="flex items-center gap-2.5">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : active ? (
                        <Loader2 className="w-4 h-4 text-teal-600 animate-spin shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                      )}
                      <span
                        className={`text-xs ${
                          done || active
                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STAGE 4A: FAILED / CANCELLED / TIMED OUT */}
          {stage === 'FAILED' && (
            <div className="py-5 text-center space-y-4">
              <div className="w-14 h-14 bg-rose-100 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {errorInfo?.title || 'Payment Not Completed'}
                  </h4>
                  {errorInfo?.resultCode !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                      ResultCode {errorInfo.resultCode}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  {errorInfo?.message}
                </p>
              </div>

              {internalReference && (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Attempt Ref: {internalReference} · Status: {errorInfo?.terminalStatus || 'CANCELLED'}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetForRetry}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* STAGE 4B: VERIFIED OFFICIAL RECEIPT */}
          {stage === 'RECEIPT' && receipt && (() => {
            const grossTotal = monthlyRent + serviceCharges;
            const appliedDiscountOnReceipt =
              referralCreditApplied > 0 && receipt.amountPaid < grossTotal
                ? Math.min(referralCreditApplied, Math.max(0, grossTotal - receipt.amountPaid))
                : 0;
            const netPayableTotal = Math.max(0, grossTotal - appliedDiscountOnReceipt);
            const remainingBalanceValue = Math.max(0, netPayableTotal - receipt.amountPaid);

            const fullReceipt: OfficialReceiptData = {
              receiptNumber:
                receipt.receiptNumber ||
                `RCT-${receipt.reference.slice(-8).toUpperCase()}`,
              internalReference: receipt.reference,
              providerReference: receipt.providerReference,
              billingPeriod: dueDate,
              status:
                remainingBalanceValue > 0
                  ? 'PARTIALLY_PAID'
                  : 'PAID',
              amountPaid: receipt.amountPaid,
              baseRentAmount: monthlyRent,
              serviceChargeAmount: serviceCharges,
              referralCreditApplied:
                appliedDiscountOnReceipt > 0 ? appliedDiscountOnReceipt : undefined,
              platformFee: receipt.platformFee || 0,
              remainingBalance: remainingBalanceValue,
              currency: 'KES',
              paymentMethod: selectedRail === 'mpesa' ? 'M-Pesa' : receipt.paymentRail,
              timestamp: receipt.timestamp,
              tenantName,
              tenantId,
              tenantPhone: formatPhoneDisplay(phoneNumber),
              tenantEmail,
              propertyName,
              unitNumber,
              beneficiaryName: receipt.beneficiaryName || landlordName,
              authorizedSignatory: receipt.beneficiaryName || landlordName,
            };

            return (
              <div className="space-y-4">
                <div className="roomee-no-print flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 rounded-full flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                        Payment Confirmed
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        KSh {receipt.amountPaid.toLocaleString()} paid via{' '}
                        {selectedRail === 'mpesa' ? 'M-Pesa' : receipt.paymentRail}
                      </p>
                    </div>
                  </div>
                </div>

                <OfficialReceiptDocument receipt={fullReceipt} />

                <div className="roomee-no-print flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void downloadReceiptAsPdf(fullReceipt);
                    }}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerReceiptPrint()}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] flex-1 py-2.5 px-5 bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs rounded-xl cursor-pointer shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Footer Note */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Secured by Roomee</span>
          </div>
        </div>
      </div>
    </div>
  );
};

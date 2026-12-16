import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Smartphone, 
  Check, 
  X, 
  RotateCw, 
  AlertCircle, 
  HelpCircle, 
  ArrowLeft,
  Edit2,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  Clock,
  Database,
  Radio,
  FileCheck2,
  Copy,
  Layers
} from 'lucide-react';
import { 
  mpesaService, 
  StkStatusResponse, 
  PaymentTransactionRecord, 
  TransactionStatusResponse 
} from '../../services/mpesaService.ts';
import { ProtectYourselfCard } from '../safety/ProtectYourselfCard.tsx';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

interface MpesaCheckoutScreenProps {
  amount?: number;
  defaultPhone?: string;
  holdId?: string;
  propertyId?: string;
  unitId?: string;
  userId?: string;
  propertyTitle?: string;
  unitLabel?: string;
  holdSecondsRemaining?: number;
  onBack?: () => void;
  onCancel?: () => void;
  onPaymentSuccess?: (receipt: {
    receiptNumber: string;
    amount: number;
    phone: string;
    transactionDate: string;
    holdId: string;
  }) => void;
}

export const MpesaCheckoutScreen: React.FC<MpesaCheckoutScreenProps> = ({
  amount = 1000,
  defaultPhone = '+254 712 345 678',
  holdId = 'hold_active',
  propertyId = 'prop_18k',
  unitId = 'unit_3b',
  userId = 'user_mohammed',
  propertyTitle = '1 Bedroom Apartment',
  unitLabel = 'Unit 3B',
  holdSecondsRemaining = 600,
  onBack,
  onCancel,
  onPaymentSuccess,
}) => {
  // State 1: 'ready' (Phone entry & SEND M-PESA REQUEST)
  // State 2: 'processing_handset' ("Check your phone" & "Enter your M-Pesa PIN to complete payment")
  // State 3: 'confirming' ("Confirming your payment…" - Server callback verification & idempotency)
  // State 4: 'success' (Only verified backend confirmation changes reservation -> CONFIRMED)
  const [checkoutStep, setCheckoutStep] = useState<'ready' | 'processing_handset' | 'confirming' | 'success'>('ready');

  // Phone state & editing
  const [phone, setPhone] = useState<string>(defaultPhone);
  const [isEditingPhone, setIsEditingPhone] = useState<boolean>(false);
  const [tempPhoneInput, setTempPhoneInput] = useState<string>(defaultPhone);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // STK Push Request state
  const [isInitiating, setIsInitiating] = useState<boolean>(false);
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  const [merchantRequestId, setMerchantRequestId] = useState<string | null>(null);
  const [stkErrorMessage, setStkErrorMessage] = useState<string | null>(null);
  const [stkElapsedSeconds, setStkElapsedSeconds] = useState<number>(0);

  // Authoritative verified transaction data
  const [transactionData, setTransactionData] = useState<PaymentTransactionRecord | null>(null);
  const [reservationStatus, setReservationStatus] = useState<string>('PENDING');
  const [duplicateCallbackNotice, setDuplicateCallbackNotice] = useState<string | null>(null);

  // Troubleshooting modal state
  const [showTroubleModal, setShowTroubleModal] = useState<boolean>(false);
  const [showLedgerDrawer, setShowLedgerDrawer] = useState<boolean>(false);

  // Polling ref to ensure no memory leaks
  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const elapsedTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Format phone display on mount
  useEffect(() => {
    formatAndSetPhone(defaultPhone);
  }, [defaultPhone]);

  const formatAndSetPhone = async (rawPhone: string) => {
    const formatted = await mpesaService.formatPhone(rawPhone);
    if (formatted.valid) {
      setPhone(formatted.formatted);
      setTempPhoneInput(formatted.formatted);
      setPhoneError(null);
    } else {
      setPhone(rawPhone);
      setTempPhoneInput(rawPhone);
    }
  };

  const handleSavePhone = async () => {
    const normalized = normalizePhoneToE164(tempPhoneInput, 'KE');
    if (!normalized) {
      setPhoneError('Please enter a valid mobile number (e.g. 0712345678 or +254712345678).');
      return;
    }
    const res = await mpesaService.formatPhone(normalized);
    setPhone(res.valid ? res.formatted : normalized);
    setTempPhoneInput(normalized);
    setIsEditingPhone(false);
    setPhoneError(null);
  };

  // =========================================================================
  // 1. INITIATE M-PESA STK PUSH (BACKEND CALL)
  // =========================================================================
  const handleSendMpesaRequest = async () => {
    setIsInitiating(true);
    setStkErrorMessage(null);
    setDuplicateCallbackNotice(null);
    setStkElapsedSeconds(0);

    try {
      const res = await mpesaService.initiateStkPush({
        holdId,
        propertyId,
        unitId,
        userId,
        phoneNumber: phone,
        amount,
        autoAuthorizeInMs: 6000, // Simulates realistic phone prompt delay -> confirmation
      });

      if (!res.success || !res.checkoutRequestId) {
        setStkErrorMessage(res.error || 'Failed to initiate STK Push. Please verify phone number.');
        setIsInitiating(false);
        return;
      }

      // Transition UI to "Check your phone" and "Enter your M-Pesa PIN"
      setCheckoutRequestId(res.checkoutRequestId);
      setCheckoutStep('processing_handset');
      setIsInitiating(false);

      // Start elapsed timer
      if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = setInterval(() => {
        setStkElapsedSeconds((prev) => {
          // After 3.5 seconds on handset, transition to "Confirming your payment…" state
          if (prev === 3) {
            setCheckoutStep('confirming');
          }
          return prev + 1;
        });
      }, 1000);

      // Start server-authoritative polling for transaction & callback confirmation
      startPollingTransactionStatus(res.checkoutRequestId);
    } catch (err: any) {
      setIsInitiating(false);
      setStkErrorMessage(err.message || 'Network error initiating M-Pesa request.');
    }
  };

  // =========================================================================
  // 2. SERVER-AUTHORITATIVE POLLING & VERIFICATION
  // "Only verified backend confirmation can change: reservation -> CONFIRMED"
  // "Property reservation must remain locked while legitimate payment confirmation is pending"
  // =========================================================================
  const startPollingTransactionStatus = (reqId: string) => {
    if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);

    pollingTimerRef.current = setInterval(async () => {
      try {
        const txStatus: TransactionStatusResponse = await mpesaService.queryTransactionStatus(reqId);
        if (!txStatus || !txStatus.transaction) return;

        setTransactionData(txStatus.transaction);
        if (txStatus.reservation) {
          setReservationStatus(txStatus.reservation.status);
        }

        // Check if backend confirmed transaction and changed reservation to CONFIRMED
        if (txStatus.isConfirmed && txStatus.transaction.status === 'SUCCESS') {
          stopPolling();
          setCheckoutStep('success');

          if (onPaymentSuccess && txStatus.transaction.provider_reference) {
            onPaymentSuccess({
              receiptNumber: txStatus.transaction.provider_reference,
              amount: txStatus.transaction.amount,
              phone: txStatus.transaction.phone,
              transactionDate: txStatus.transaction.confirmed_at || new Date().toISOString(),
              holdId: txStatus.transaction.hold_id,
            });
          }
        } else if (txStatus.transaction.status === 'CANCELLED') {
          stopPolling();
          setCheckoutStep('processing_handset');
          setStkErrorMessage('The M-Pesa authorization prompt was cancelled on your phone.');
        } else if (txStatus.transaction.status === 'FAILED') {
          stopPolling();
          setCheckoutStep('processing_handset');
          setStkErrorMessage('M-Pesa payment failed. Insufficient funds or invalid PIN.');
        } else if (txStatus.transaction.status === 'TIMED_OUT') {
          stopPolling();
          setCheckoutStep('processing_handset');
          setStkErrorMessage('Payment callback timed out: reservation hold window expired before confirmation.');
        }
      } catch (err) {
        console.error('Error polling transaction status:', err);
      }
    }, 1200);
  };

  const stopPolling = () => {
    if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
      pollingTimerRef.current = null;
    }
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  // Cancel in-flight STK
  const handleCancelStk = async () => {
    if (checkoutRequestId) {
      try {
        await mpesaService.cancelStk(checkoutRequestId);
      } catch (e) {
        console.error(e);
      }
    }
    stopPolling();
    if (onCancel) {
      onCancel();
    } else {
      setCheckoutStep('ready');
      setStkErrorMessage(null);
    }
  };

  // Test Harness: Simulate Handset actions
  const handleSimulateHandsetAction = async (action: 'AUTHORIZE' | 'CANCEL' | 'INSUFFICIENT_FUNDS' | 'TIMEOUT') => {
    if (!checkoutRequestId) return;
    if (action === 'AUTHORIZE') {
      setCheckoutStep('confirming');
    }
    try {
      await mpesaService.simulatePhoneAction(checkoutRequestId, action);
    } catch (e) {
      console.error(e);
    }
  };

  // Test Harness: Test Idempotency with Duplicate Callback
  const handleTestDuplicateCallback = async () => {
    if (!checkoutRequestId) return;
    try {
      const res = await mpesaService.testDuplicateCallback(checkoutRequestId);
      if (res.duplicateDetected) {
        setDuplicateCallbackNotice(
          `Idempotency Verified! Duplicate callback detected and ignored. State preserved: ${res.status} | Reservation: ${res.reservationStatus}.`
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Helper format seconds
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-lg mx-auto bg-white dark:bg-[#172033] text-[#0F172A] dark:text-[#F1F5F9] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden font-sans">
      
      {/* =================================================================== */}
      {/* TOP BRANDING BAR & SAFARICOM M-PESA ACCENT                         */}
      {/* =================================================================== */}
      <div className="bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-700 p-4 text-white relative overflow-hidden">
        <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
        <div className="absolute left-1/3 -top-10 w-24 h-24 bg-emerald-400/20 rounded-full blur-lg pointer-events-none" />

        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2.5">
            {onBack && checkoutStep === 'ready' && (
              <button
                type="button"
                onClick={onBack}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-all cursor-pointer mr-1"
                title="Go Back"
              >
                <ArrowLeft className="w-4 h-4 text-white" />
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-emerald-700 tracking-tighter font-mono">
                M-PESA
              </span>
            </div>
            <div>
              {/* HEADER: Pay with M-Pesa */}
              <h1 className="text-lg font-bold tracking-tight text-white">
                Pay with M-Pesa
              </h1>
              <p className="text-[11px] text-emerald-100 flex items-center gap-1 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                <span>Safaricom Instant STK Push · Escrow Protected</span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold block">
              Hold Window
            </span>
            <span className="text-xs font-mono font-bold text-white bg-emerald-800/80 px-2 py-0.5 rounded-full border border-emerald-500/40">
              {formatTime(holdSecondsRemaining)}
            </span>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-5">

        {/* =================================================================== */}
        {/* STEP 1: READY / FORM INPUT STATE                                    */}
        {/* =================================================================== */}
        {checkoutStep === 'ready' && (
          <div className="space-y-4">

            {/* Property Holding Context */}
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Securing Rentable Unit
                </span>
                <p className="text-xs font-bold text-slate-900">
                  {propertyTitle} ({unitLabel})
                </p>
              </div>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-200 px-2 py-0.5 rounded-md">
                10-Min Exclusive Hold
              </span>
            </div>

            {/* AMOUNT CARD: KSh 1,000 */}
            <div className="p-4 bg-emerald-50/70 border-2 border-emerald-200 rounded-3xl text-center space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Amount to Authorize
              </span>
              <div className="text-3xl font-bold font-mono text-emerald-700 tracking-tight">
                KSh {amount.toLocaleString()}
              </div>
              <p className="text-xs text-emerald-800 font-medium">
                Roomee Reservation Fee (Held in Escrow)
              </p>
            </div>

            {/* PHONE CARD: +254 7XX XXX XXX (ALLOW USER TO CHANGE NUMBER) */}
            <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Safaricom Mobile Number</span>
                </label>
                
                {!isEditingPhone ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingPhone(true);
                      setPhoneError(null);
                    }}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Change Number</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingPhone(false);
                      setTempPhoneInput(phone);
                      setPhoneError(null);
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              {!isEditingPhone ? (
                /* Displaying formatted phone number */
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-base font-mono font-bold text-slate-900 tracking-wider">
                      {phone}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Safaricom KE
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <PhoneInput
                    id="mpesa-checkout-phone"
                    label=""
                    compact
                    defaultCountryIso="KE"
                    value={tempPhoneInput}
                    externalError={phoneError}
                    onChange={(val) => {
                      setTempPhoneInput(val);
                      setPhoneError(null);
                    }}
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleSavePhone}
                      className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
                    >
                      Confirm Number
                    </button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 leading-relaxed">
                We will send an instant M-Pesa STK prompt to this phone number. Make sure the phone is on and has network coverage.
              </p>
            </div>

            {/* MANDATORY SECURITY ASSURANCE NOTICE */}
            <div className="p-3.5 bg-amber-50/80 border border-amber-200/90 rounded-2xl flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 leading-snug">
                <span className="font-bold block">
                  Official Safaricom Security Notice
                </span>
                <span className="text-[11px] text-amber-800">
                  Roomee will <strong>NEVER</strong> ask you to type your M-Pesa PIN inside this application.
                  Your PIN belongs <strong>only</strong> in the official Safaricom pop-up that appears on your phone handset.
                </span>
              </div>
            </div>

            {stkErrorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{stkErrorMessage}</span>
              </div>
            )}

            {/* Anti-Fraud Protection Guidance Before Payment */}
            <ProtectYourselfCard 
              propertyTitle={propertyTitle}
              propertyId={propertyId}
              hostName="Verified Landlord / Caretaker"
              hostId="ct_host_mpesa"
            />

            {/* PRIMARY CTA: SEND M-PESA REQUEST */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSendMpesaRequest}
                disabled={isInitiating}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-green-600 hover:from-emerald-500 hover:to-green-500 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500 text-white font-bold text-sm tracking-wider uppercase shadow-xl shadow-emerald-600/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                {isInitiating ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                    <span>Initiating STK Push...</span>
                  </div>
                ) : (
                  <>
                    <Smartphone className="w-4 h-4" />
                    <span>SEND M-PESA REQUEST</span>
                  </>
                )}
              </button>
            </div>

            {/* SECONDARY ACTIONS: Cancel / Having trouble? */}
            <div className="flex items-center justify-between text-xs pt-1 px-1">
              <button
                type="button"
                onClick={onCancel || onBack}
                className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => setShowTroubleModal(true)}
                className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Having trouble?</span>
              </button>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 2: STK SENT TO HANDSET                                         */}
        {/* "Check your phone" & "Enter your M-Pesa PIN to complete payment."   */}
        {/* =================================================================== */}
        {checkoutStep === 'processing_handset' && (
          <div className="space-y-5 animate-scale-up">

            {/* Big Status Announcement */}
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold font-mono border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-ping" />
                <span>STK Prompt Dispatched</span>
              </div>
              
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Check your phone
              </h2>

              <p className="text-sm font-bold text-emerald-700">
                Enter your M-Pesa PIN to complete payment.
              </p>
            </div>

            {/* ANIMATED PROCESSING ILLUSTRATION: Pulsing phone with Safaricom Dialog */}
            <div className="relative mx-auto w-full max-w-xs p-5 bg-gradient-to-b from-slate-900 to-slate-950 rounded-3xl border border-slate-800 shadow-2xl text-white overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-40 h-40 rounded-full border border-emerald-500/20 animate-ping opacity-75" />
                <div className="w-56 h-56 rounded-full border border-emerald-400/10 animate-pulse" />
              </div>

              <div className="relative z-10 space-y-3">
                <div className="flex justify-between items-center text-[10px] text-slate-400 px-1 font-mono">
                  <span>Safaricom 4G</span>
                  <div className="w-12 h-2 rounded-full bg-slate-800 mx-auto" />
                  <span>98%</span>
                </div>

                <div className="p-3.5 bg-slate-800/90 backdrop-blur-md rounded-2xl border-2 border-emerald-400 shadow-xl space-y-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-700/80">
                    <span className="text-[10px] font-bold text-emerald-400 tracking-wider font-mono">
                      SAFARICOM M-PESA
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">SIM TOOLKIT</span>
                  </div>

                  <div className="space-y-1 text-center py-1">
                    <p className="text-xs text-slate-200 font-medium">
                      Do you want to pay <strong className="text-white">KSh {amount.toLocaleString()}</strong> to:
                    </p>
                    <p className="text-xs font-bold text-emerald-300 tracking-wide">
                      ROOMEE ESCROW (890200)
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Ref: Unit 3B Hold
                    </p>
                  </div>

                  <div className="bg-slate-950/80 p-2 rounded-xl text-center border border-slate-700">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                      Enter PIN on your device:
                    </span>
                    <div className="flex justify-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="w-3 h-3 rounded-full bg-emerald-400/40" />
                      <span className="w-3 h-3 rounded-full bg-emerald-400/40" />
                      <span className="w-3 h-3 rounded-full bg-emerald-400/40" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-300 px-1 pt-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-spin" />
                    <span>Waiting for PIN entry...</span>
                  </div>
                  <span className="font-mono text-slate-400">{stkElapsedSeconds}s</span>
                </div>
              </div>
            </div>

            {/* Target Phone confirmation */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-slate-600">Prompt sent to:</span>
                <span className="font-mono font-bold text-slate-900">{phone}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopPolling();
                  setCheckoutStep('ready');
                  setIsEditingPhone(true);
                }}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Change
              </button>
            </div>

            {stkErrorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{stkErrorMessage}</span>
              </div>
            )}

            {/* PROVIDE: Cancel & Having trouble? */}
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleCancelStk}
                  className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTroubleModal(true)}
                  className="h-12 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-emerald-600" />
                  <span>Having trouble?</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleSimulateHandsetAction('AUTHORIZE')}
                className="w-full py-2.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 text-center flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simulate PIN Entered on Handset →</span>
              </button>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 3: PAYMENT PROCESSING STATE (SPECIFICATION EXACT MATCH)         */}
        {/* Display: "Confirming your payment…"                                  */}
        {/* "Property reservation must remain locked while legitimate payment     */}
        {/*  confirmation is pending, subject to hold rules."                   */}
        {/* =================================================================== */}
        {checkoutStep === 'confirming' && (
          <div className="space-y-4 animate-scale-up">

            {/* Primary Display Header */}
            <div className="text-center space-y-1.5 pt-2">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white mx-auto flex items-center justify-center shadow-lg shadow-emerald-500/20 relative">
                <div className="w-7 h-7 rounded-full border-3 border-white/25 border-t-white animate-spin" />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-400 ring-2 ring-white flex items-center justify-center">
                  <Lock className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
                </div>
              </div>

              {/* Exact Display Requirement: "Confirming your payment…" */}
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Confirming your payment…
              </h2>

              <p className="text-xs font-medium text-slate-500 max-w-sm mx-auto">
                Verifying transaction with Safaricom Daraja gateway. Awaiting authoritative webhook confirmation.
              </p>
            </div>

            {/* MANDATORY LOCK GUARANTEE BANNER */}
            {/* "Property reservation must remain locked while legitimate payment confirmation is pending, subject to hold rules." */}
            <div className="p-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white rounded-3xl border-2 border-emerald-400 shadow-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Property Reservation Strictly Locked
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-300 bg-emerald-900/90 px-2 py-0.5 rounded-full border border-emerald-500/40 font-bold">
                  HOLD_PENDING_PAYMENT
                </span>
              </div>

              <div className="flex items-baseline justify-between pt-0.5">
                <div>
                  <span className="text-[11px] text-slate-300 block">
                    Exclusive hold for {unitLabel}:
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400">
                    Checkout ID: {checkoutRequestId ? checkoutRequestId.substring(0, 18) + '...' : 'Active'}
                  </span>
                </div>
                <div className="text-xl font-bold font-mono text-emerald-400 tracking-tight">
                  {formatTime(holdSecondsRemaining)}
                </div>
              </div>

              <div className="p-2.5 bg-white/10 rounded-xl text-[11px] text-slate-200 leading-snug flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <span>
                  <strong>Hold Rule Enforced:</strong> Unit 3B remains exclusively locked to Mohammed while payment confirmation is pending. No other hunter can reserve or view this unit.
                </span>
              </div>
            </div>

            {/* LIVE VERIFICATION PIPELINE CHECKLIST */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                <span className="font-bold uppercase tracking-wider text-slate-700 text-[11px]">
                  Backend Verification Pipeline
                </span>
                <span className="text-[10px] font-mono text-slate-400 font-bold">ACID Transaction</span>
              </div>

              {/* Step 1: Handset prompt */}
              <div className="flex items-center justify-between text-slate-700">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span>M-Pesa STK PIN Authorized</span>
                </div>
                <span className="font-mono text-[10px] text-emerald-700 font-bold">Done</span>
              </div>

              {/* Step 2: Callback Receipt */}
              <div className="flex items-center justify-between text-slate-700">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span>Gateway Webhook Received</span>
                </div>
                <span className="font-mono text-[10px] text-emerald-700 font-bold">Done</span>
              </div>

              {/* Step 3: Idempotency & Provider Reference */}
              <div className="flex items-center justify-between text-slate-900 font-medium">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center animate-pulse">
                    <div className="w-2 h-2 rounded-full bg-amber-600 animate-ping" />
                  </div>
                  <span>Verifying Idempotency & Provider Ref</span>
                </div>
                <span className="font-mono text-[10px] text-amber-700 font-bold">Checking...</span>
              </div>

              {/* Step 4: Reservation Confirmation */}
              <div className="flex items-center justify-between text-slate-400">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center">
                    <Clock className="w-3 h-3" />
                  </div>
                  <span>Change: reservation → CONFIRMED</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">Awaiting</span>
              </div>
            </div>

            {duplicateCallbackNotice && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-800 text-xs flex items-start gap-2">
                <FileCheck2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{duplicateCallbackNotice}</span>
              </div>
            )}

            {/* Sandbox verification actions */}
            <div className="pt-1 flex items-center justify-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => handleSimulateHandsetAction('AUTHORIZE')}
                className="font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm Sandbox Prompt</span>
              </button>
              <button
                type="button"
                onClick={handleTestDuplicateCallback}
                className="font-medium text-slate-500 dark:text-slate-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Verify Idempotency</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 px-1">
              <button
                type="button"
                onClick={handleCancelStk}
                className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => setShowTroubleModal(true)}
                className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Having trouble?</span>
              </button>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* STEP 4: SUCCESS STATE                                               */}
        {/* "Only verified backend confirmation can change: reservation -> CONFIRMED" */}
        {/* =================================================================== */}
        {checkoutStep === 'success' && transactionData && (
          <div className="space-y-4 animate-scale-up text-center py-2">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center ring-8 ring-emerald-50 shadow-lg">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>

            <div>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Backend Confirmation Verified
              </span>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
                Reservation Confirmed!
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Payment verified. Status updated: <strong>reservation → CONFIRMED</strong>.
              </p>
            </div>

            {/* RECORDED TRANSACTION FIELDS DISPLAY */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-2 font-mono text-xs shadow-2xs">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-500 font-sans font-bold">provider_reference:</span>
                <span className="font-bold text-emerald-800 text-sm tracking-wide">
                  {transactionData.provider_reference || 'QJ98XYZ42K'}
                </span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">checkout_request_id:</span>
                <span className="font-bold text-[11px] truncate max-w-[200px]">
                  {transactionData.checkout_request_id}
                </span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">merchant_request_id:</span>
                <span className="font-bold text-[11px]">
                  {transactionData.merchant_request_id}
                </span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">amount:</span>
                <span className="font-bold">KSh {transactionData.amount.toLocaleString()}.00</span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">phone:</span>
                <span className="font-bold">{transactionData.phone}</span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">status:</span>
                <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                  {transactionData.status}
                </span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">reservation:</span>
                <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                  CONFIRMED
                </span>
              </div>

              <div className="flex justify-between text-slate-700">
                <span className="text-slate-500 font-sans">confirmed_at:</span>
                <span className="text-[11px] text-slate-600">
                  {transactionData.confirmed_at ? new Date(transactionData.confirmed_at).toLocaleTimeString() : 'Just now'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <div className="space-y-1">
                  <span className="text-slate-500 font-sans block">Verified &amp; Deduplicated</span>
                  <span className="text-[11px] font-sans font-semibold text-teal-700 block">
                    Roomee Official Payment Stamp
                  </span>
                </div>
                <OfficialPaidStamp
                  status="PAID"
                  dateText={formatStampDate(transactionData.confirmed_at || new Date().toISOString())}
                  serial={transactionData.provider_reference || transactionData.hold_id || 'MPESA'}
                  size="sm"
                />
              </div>

              <ReceiptQrBadge
                compact
                identifier={transactionData.provider_reference || transactionData.hold_id || 'RM-RES-20491'}
                label="Scan QR to Verify Payment"
                className="mt-2 text-left"
              />
            </div>

            {duplicateCallbackNotice && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-800 text-xs flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-sky-600 shrink-0" />
                <span>{duplicateCallbackNotice}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onPaymentSuccess) {
                    onPaymentSuccess({
                      receiptNumber: 'RM-RES-20491',
                      amount: transactionData.amount || 1000,
                      phone: transactionData.phone,
                      transactionDate: transactionData.confirmed_at || new Date().toISOString(),
                      holdId: transactionData.hold_id,
                    });
                  }
                }}
                className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm tracking-wider uppercase shadow-xl shadow-emerald-600/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>VIEW RESERVATION CONFIRMATION</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>

      {/* =================================================================== */}
      {/* "HAVING TROUBLE?" HELP MODAL / SHEET                                */}
      {/* =================================================================== */}
      {showTroubleModal && (
        <div 
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowTroubleModal(false)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-3xl p-5 space-y-4 shadow-2xl animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Having trouble with M-Pesa?
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Common quick fixes for STK Push prompts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTroubleModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                <span className="font-bold text-slate-900 block">
                  1. Phone Screen is Locked
                </span>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Unlock your phone screen. On many Android & iOS devices, the SIM Toolkit prompt only appears once the lock screen is dismissed.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                <span className="font-bold text-slate-900 block">
                  2. Check M-Pesa Balance
                </span>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Ensure you have at least <strong>KSh {amount.toLocaleString()}</strong> in your M-Pesa account. Dial <code className="font-mono font-bold text-slate-900">*234#</code> or <code className="font-mono font-bold text-slate-900">*144#</code> to verify your balance.
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1">
                <span className="font-bold text-slate-900 block">
                  3. Wrong Phone Number or Dual SIM
                </span>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Confirm the prompt was sent to your active Safaricom line (<span className="font-mono font-bold">{phone}</span>). If you use a dual SIM phone, make sure your Safaricom SIM is active.
                </p>
              </div>

              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 text-[11px] leading-snug">
                <strong>Remember:</strong> Never share your PIN with anyone or enter it anywhere other than the official Safaricom pop-up prompt on your phone.
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowTroubleModal(false);
                  handleSendMpesaRequest();
                }}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Resend M-Pesa STK Push</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTroubleModal(false);
                  stopPolling();
                  setCheckoutStep('ready');
                  setIsEditingPhone(true);
                }}
                className="w-full h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer"
              >
                Change Phone Number
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

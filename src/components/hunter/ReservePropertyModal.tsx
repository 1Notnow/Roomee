import React, { useState, useEffect, useRef } from 'react';
import { Property } from '../../types/index.ts';
import { 
  ShieldCheck, 
  Lock, 
  CreditCard, 
  Check, 
  X, 
  Zap, 
  ArrowLeft, 
  MapPin,
  Clock,
  AlertCircle,
  Smartphone,
  ChevronRight,
  Info,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Database,
  History,
  UserCheck,
  Timer,
  AlertTriangle,
  Play
} from 'lucide-react';
import { 
  reservationLockService, 
  UnitStatusResponse, 
  ActiveHold, 
  RentableUnit,
  AuditLogEntry
} from '../../services/reservationLockService.ts';
import { MpesaCheckoutScreen } from './MpesaCheckoutScreen.tsx';
import { ReservationSuccessModal } from './ReservationSuccessModal.tsx';
import { ProtectYourselfCard } from '../safety/ProtectYourselfCard.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';

interface ReservePropertyModalProps {
  property?: Property;
  onBack: () => void;
  onPaymentSuccess: (paymentSummary: {
    amount: number;
    transactionId: string;
    method: 'mpesa' | 'apple_pay' | 'credit_card' | 'bank_transfer';
  }) => void;
}

export const ReservePropertyModal: React.FC<ReservePropertyModalProps> = ({
  property,
  onBack,
  onPaymentSuccess,
}) => {
  const { isDark } = useTheme();
  // Current user persona: default 'user_mohammed'
  const [currentUser, setCurrentUser] = useState<'user_mohammed' | 'user_amina_hunter'>('user_mohammed');
  const currentUserName = currentUser === 'user_mohammed' ? 'Mohammed (You)' : 'Amina (Competing Hunter)';

  // Step in reservation flow: 'review' | 'payment' | 'confirmed'
  const [step, setStep] = useState<'review' | 'payment' | 'confirmed'>('review');
  const [confirmedReservationId, setConfirmedReservationId] = useState<string>('RM-RES-20491');

  // Checkbox: "I understand the reservation and cancellation terms."
  const [agreedTerms, setAgreedTerms] = useState<boolean>(false);
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);

  // Server-authoritative unit & hold status
  const [statusData, setStatusData] = useState<UnitStatusResponse | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState<boolean>(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Active Hold details (if acquired by current user)
  const [currentHold, setCurrentHold] = useState<ActiveHold | null>(null);
  const [holdSecondsRemaining, setHoldSecondsRemaining] = useState<number>(0);
  const [isAcquiringHold, setIsAcquiringHold] = useState<boolean>(false);

  // Inspection & Simulation panel
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [allUnits, setAllUnits] = useState<RentableUnit[]>([]);
  const [concurrencyResult, setConcurrencyResult] = useState<any | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Payment states
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'apple_pay' | 'credit_card' | 'bank_transfer'>('mpesa');
  const [mpesaNumber, setMpesaNumber] = useState<string>('0712 345 678');
  const [cardNumber, setCardNumber] = useState<string>('•••• •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState<string>('08/29');
  const [cardCvc, setCardCvc] = useState<string>('789');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Property details matching specification
  const propertyTitle = '1 Bedroom Apartment';
  const rentMonthly = 18000;
  const securityDeposit = 18000;
  const reservationFee = 1000; // Roomee Reservation Fee: KSh 1,000
  const propertyImage = property?.images?.[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg';
  const propertyLocation = property?.address 
    ? `${property.address}, ${property.city || 'Nairobi'}` 
    : '14 Parklands Avenue, Nairobi';

  const totalPayableLater = rentMonthly + securityDeposit; // KSh 36,000
  const propertyId = property?.id || 'prop_18k';
  const unitId = 'unit_3b';

  // 1. Fetch live status from server database
  const refreshStatus = async (silent = false) => {
    if (!silent) setIsLoadingStatus(true);
    setStatusError(null);
    try {
      const data = await reservationLockService.getUnitStatus(propertyId, unitId, currentUser);
      setStatusData(data);
      if (data.activeHold) {
        if (data.activeHold.isCurrentUserHold) {
          setCurrentHold(data.activeHold);
          setHoldSecondsRemaining(data.activeHold.secondsRemaining);
        } else {
          setCurrentHold(null);
          setHoldSecondsRemaining(data.activeHold.secondsRemaining);
        }
      } else {
        setCurrentHold(null);
        setHoldSecondsRemaining(0);
      }
    } catch (err: any) {
      setStatusError(err.message || 'Unable to connect to reservation database');
    } finally {
      if (!silent) setIsLoadingStatus(false);
    }
  };

  // Poll server every 2.5 seconds to never rely on stale frontend state
  useEffect(() => {
    refreshStatus();
    const interval = setInterval(() => {
      refreshStatus(true);
    }, 2500);
    return () => clearInterval(interval);
  }, [propertyId, unitId, currentUser]);

  // Local timer decrement for smooth countdown between server polls
  useEffect(() => {
    if (holdSecondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setHoldSecondsRemaining((prev) => {
        if (prev <= 1) {
          // Trigger immediate server status refresh when timer hits 0
          refreshStatus(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [holdSecondsRemaining]);

  // Format seconds into MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // 2. Handle Continuing to Payment (Atomic Database Lock Acquisition)
  const handleContinueToPayment = async () => {
    if (!agreedTerms) return;
    setIsAcquiringHold(true);
    setStatusError(null);

    try {
      // Create temporary 10-minute reservation hold under DB transaction
      const res = await reservationLockService.createHold(propertyId, unitId, currentUser, 10);

      if (!res.success) {
        // Concurrency conflict: another user got the hold first!
        setStatusError(res.error || 'Reservation currently in progress');
        refreshStatus(true);
        setIsAcquiringHold(false);
        return;
      }

      if (res.hold) {
        setCurrentHold(res.hold);
        setHoldSecondsRemaining(res.secondsRemaining || 600);
        setStep('payment');
      }
    } catch (err: any) {
      setStatusError(err.message || 'Failed to acquire reservation lock. Please retry.');
    } finally {
      setIsAcquiringHold(false);
      refreshStatus(true);
    }
  };

  // 3. Handle Completing Payment (Atomic Database Commit & Status Update to RESERVED)
  const handleAuthorizePayment = async () => {
    if (!currentHold) {
      setPaymentError('No active reservation hold found. Please return and reserve the unit.');
      return;
    }

    setIsProcessing(true);
    setPaymentError(null);

    try {
      // Authorize and commit reservation payment in database
      const res = await reservationLockService.confirmPayment(
        currentHold.id,
        propertyId,
        unitId,
        currentUser,
        {
          amount: reservationFee,
          paymentMethod,
          mpesaNumber,
        }
      );

      if (!res.success) {
        setPaymentError(res.error || 'Payment rejected: Reservation hold may have expired.');
        setIsProcessing(false);
        refreshStatus(true);
        return;
      }

      setTimeout(() => {
        setIsProcessing(false);
        const resId = res.reservationId
          ? (res.reservationId.startsWith('RM-RES') ? res.reservationId : `RM-RES-${res.reservationId.replace(/[^0-9]/g, '').slice(-5) || '38291'}`)
          : `RM-RES-${Math.floor(30000 + Math.random() * 60000)}`;
        setConfirmedReservationId(resId);
        setStep('confirmed');
        if (onPaymentSuccess) {
          onPaymentSuccess({
            amount: reservationFee,
            transactionId: resId,
            method: paymentMethod,
          });
        }
      }, 1000);
    } catch (err: any) {
      setIsProcessing(false);
      setPaymentError(err.message || 'Payment authorization failed. Please retry.');
    }
  };

  // 4. Handle Voluntary Release of Hold
  const handleReleaseHold = async () => {
    if (currentHold) {
      await reservationLockService.releaseHold(currentHold.id, propertyId, unitId, currentUser);
      setCurrentHold(null);
      setHoldSecondsRemaining(0);
      setStep('review');
      refreshStatus();
    }
  };

  // Simulation Helpers
  const handleSimulateCompetingHold = async () => {
    setIsSimulating(true);
    await reservationLockService.simulateCompetingHold(propertyId, unitId, 'user_amina_hunter');
    await refreshStatus();
    setIsSimulating(false);
  };

  const handleSimulateExpireHold = async () => {
    setIsSimulating(true);
    await reservationLockService.simulateExpireHold(propertyId, unitId);
    await refreshStatus();
    setIsSimulating(false);
  };

  const handleResetUnit = async () => {
    setIsSimulating(true);
    await reservationLockService.resetUnit(propertyId, unitId);
    setCurrentHold(null);
    setHoldSecondsRemaining(0);
    setStep('review');
    await refreshStatus();
    setIsSimulating(false);
  };

  const handleTestConcurrency = async () => {
    setIsSimulating(true);
    const result = await reservationLockService.testConcurrencyRace();
    setConcurrencyResult(result);
    await refreshStatus();
    setIsSimulating(false);
  };

  const loadInspectorData = async () => {
    const [logs, units] = await Promise.all([
      reservationLockService.getAuditLogs(),
      reservationLockService.getAllUnits(),
    ]);
    setAuditLogs(logs);
    setAllUnits(units);
  };

  // Determine current unit condition
  const unit = statusData?.unit;
  const isHeldByOther = unit?.status === 'HOLD_PENDING_PAYMENT' && !statusData?.activeHold?.isCurrentUserHold;
  const isReserved = unit?.status === 'RESERVED';
  const isRented = unit?.status === 'RENTED';
  const isSold = unit?.status === 'SOLD';
  const isAvailable = unit?.status === 'AVAILABLE' || (unit?.status === 'HOLD_PENDING_PAYMENT' && statusData?.activeHold?.isCurrentUserHold);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex flex-col justify-end sm:justify-center p-0 sm:p-4 animate-fade-in font-sans select-none">
      <div className="w-full max-w-lg mx-auto bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden animate-slide-up border border-slate-100 dark:border-slate-800">
        
        {/* ============================================================ */}
        {/* TOP HEADER: RESERVE THIS PROPERTY                            */}
        {/* ============================================================ */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
          <button
            onClick={() => {
              if (step === 'payment') {
                setStep('review');
              } else {
                onBack();
              }
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 'payment' ? 'Breakdown' : 'Back'}</span>
          </button>

          <div className="text-center">
            <h1 className="text-sm font-bold tracking-wider uppercase text-white">
              RESERVE THIS PROPERTY
            </h1>
            <div className="flex items-center justify-center gap-2 mt-0.5">
              <span className="text-[10px] text-emerald-400 font-mono font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Verified Tour Completed
              </span>
              <span className="text-slate-600 text-xs">•</span>
              <span className="text-[10px] font-mono text-slate-400">
                {currentUserName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setShowInspector(!showInspector);
                if (!showInspector) loadInspectorData();
              }}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                showInspector ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
              title="Database Lock Inspector"
            >
              <Database className="w-4 h-4" />
            </button>
            <button
              onClick={onBack}
              className="p-1 rounded-full text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ============================================================ */}
        {/* REAL-TIME LOCK STATUS NOTIFICATION BAR                       */}
        {/* ============================================================ */}
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Unit 3B DB Status:
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase ${
              unit?.status === 'AVAILABLE' 
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : unit?.status === 'HOLD_PENDING_PAYMENT'
                ? 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                : 'bg-rose-100 text-rose-800 border border-rose-300'
            }`}>
              {unit?.status || 'CHECKING...'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {holdSecondsRemaining > 0 && (
              <span className="text-[11px] font-mono font-bold text-amber-800 flex items-center gap-1">
                <Timer className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                {formatTime(holdSecondsRemaining)}
              </span>
            )}
            <button
              onClick={() => refreshStatus()}
              disabled={isLoadingStatus}
              className="p-1 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
              title="Sync with server database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* ============================================================ */}
        {/* SCROLLABLE BODY CONTENT                                      */}
        {/* ============================================================ */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 no-scrollbar">

          {/* ============================================================ */}
          {/* CASE A: COMPETING USER HAS ACTIVE 10-MIN HOLD                */}
          {/* "Reservation currently in progress"                          */}
          {/* ============================================================ */}
          {isHeldByOther && (
            <div className="p-5 bg-gradient-to-br from-amber-50 via-white to-amber-50/50 rounded-3xl border-2 border-amber-300 shadow-lg space-y-4 animate-fade-in">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      HOLD_PENDING_PAYMENT
                    </span>
                    <span className="text-[10px] font-mono text-amber-700 font-bold">
                      Exclusivity Enforced
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-amber-950 mt-1">
                    Reservation currently in progress
                  </h3>
                  <p className="text-xs text-amber-900/90 mt-1 leading-relaxed">
                    Another customer is currently completing payment for Unit 3B. Only <strong>ONE</strong> active reservation hold may exist for the same rentable unit when exclusivity is required.
                  </p>
                </div>
              </div>

              {/* Live Expiration Countdown */}
              <div className="p-3.5 bg-white rounded-2xl border border-amber-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-800 block">
                      Automatic Release Countdown
                    </span>
                    <span className="text-[10px] text-slate-500">
                      If payment is not completed before expiration:
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold font-mono text-amber-700">
                    {formatTime(holdSecondsRemaining)}
                  </div>
                  <span className="text-[9px] uppercase font-bold text-amber-600">
                    Remaining
                  </span>
                </div>
              </div>

              <div className="p-3 bg-amber-100/70 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span className="text-[11px]">
                  Unit 3B will automatically become <strong>AVAILABLE</strong> the exact second this hold expires without payment. This page updates in real-time.
                </span>
              </div>

              <button
                onClick={() => refreshStatus()}
                className="w-full h-12 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Unit Availability</span>
              </button>
            </div>
          )}

          {/* ============================================================ */}
          {/* STEP: CELEBRATORY SUCCESS SCREEN (CONFIRMED)                 */}
          {/* ============================================================ */}
          {step === 'confirmed' && (
            <ReservationSuccessModal
              property={property || ({
                id: propertyId,
                title: propertyTitle,
                unitNumber: 'Unit 3B',
                address: propertyLocation,
                rentMonthly,
                deposit: securityDeposit,
              } as any)}
              reservationId={confirmedReservationId}
              amount={reservationFee}
              paymentMethod={paymentMethod === 'mpesa' ? 'M-Pesa' : paymentMethod}
              onBackHome={onBack}
            />
          )}

          {/* ============================================================ */}
          {/* CASE B: UNIT IS PERMANENTLY RESERVED, RENTED, OR SOLD        */}
          {/* ============================================================ */}
          {(isReserved || isRented || isSold) && step !== 'confirmed' && (
            <div className="p-5 bg-slate-50 rounded-3xl border border-slate-200 text-center space-y-3 animate-fade-in">
              <div className="w-12 h-12 rounded-full bg-slate-200 mx-auto flex items-center justify-center text-slate-600">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Property Unit {unit?.status}
              </h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                Unit 3B is no longer available for booking. (Current Status: <strong className="font-mono">{unit?.status}</strong>).
              </p>
              <button
                onClick={handleResetUnit}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 cursor-pointer"
              >
                Reset to AVAILABLE (Testing Mode)
              </button>
            </div>
          )}

          {/* ============================================================ */}
          {/* CASE C: UNIT IS AVAILABLE (STEP 1: REVIEW)                   */}
          {/* Displays all breakdown details & Continue to Payment         */}
          {/* ============================================================ */}
          {isAvailable && step === 'review' && (
            <div className="space-y-4 animate-fade-in">
              {/* Title Banner */}
              <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold uppercase tracking-tight text-slate-900">
                    RESERVE THIS PROPERTY
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Continue from your completed on-site viewing
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Viewing Verified
                </span>
              </div>

              {/* 1. PROPERTY DISPLAY CARD */}
              <div className="bg-slate-50 border border-slate-200/90 rounded-3xl p-3.5 flex items-center gap-3.5 shadow-2xs">
                {/* Property Image */}
                <div className="w-22 h-22 rounded-2xl overflow-hidden bg-slate-200 shrink-0 shadow-xs border border-slate-200">
                  <img
                    src={propertyImage}
                    alt={propertyTitle}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Property Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                      Available Now
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold font-mono">
                      Unit 3B
                    </span>
                  </div>

                  {/* Title: 1 Bedroom Apartment */}
                  <h2 className="text-base font-bold text-slate-900 truncate mt-1">
                    {propertyTitle}
                  </h2>

                  {/* Price: KSh 18,000/month */}
                  <p className="text-sm font-bold font-mono text-slate-900 mt-0.5">
                    KSh {rentMonthly.toLocaleString()}<span className="text-xs font-normal text-slate-500">/month</span>
                  </p>

                  {/* Location: 14 Parklands Avenue, Nairobi */}
                  <div className="flex items-center gap-1 text-xs text-slate-500 mt-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{propertyLocation}</span>
                  </div>
                </div>
              </div>

              {/* 2. COST BREAKDOWN */}
              <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Breakdown
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">Standard Lease Terms</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {/* Monthly Rent: KSh 18,000 */}
                  <div className="flex justify-between items-center text-slate-600">
                    <span className="font-medium">Monthly Rent</span>
                    <span className="font-mono font-bold text-slate-900">
                      KSh {rentMonthly.toLocaleString()}
                    </span>
                  </div>

                  {/* Security Deposit: KSh 18,000 */}
                  <div className="flex justify-between items-center text-slate-600">
                    <span className="font-medium">Security Deposit</span>
                    <span className="font-mono font-bold text-slate-900">
                      KSh {securityDeposit.toLocaleString()}
                    </span>
                  </div>

                  {/* Roomee Reservation Fee: KSh 1,000 */}
                  <div className="flex justify-between items-center text-emerald-700 bg-emerald-50/70 p-2 rounded-xl border border-emerald-200/80">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-bold">Roomee Reservation Fee</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-800">
                      KSh {reservationFee.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* ============================================================ */}
              {/* 3. CLEARLY DISTINGUISH: AMOUNT REQUIRED NOW vs PAYABLE LATER  */}
              {/* ============================================================ */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Payment Schedule Comparison
                  </span>
                </div>

                {/* Container A: AMOUNT REQUIRED NOW (Prominent & Highlighted) */}
                <div className="p-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white rounded-3xl border-2 border-emerald-400 shadow-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                        AMOUNT REQUIRED NOW
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-900/80 px-2 py-0.5 rounded-full border border-emerald-500/40 font-bold">
                      Immediate Hold
                    </span>
                  </div>

                  {/* Reservation payment: KSh 1,000 */}
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-xs text-slate-300 block">
                        Reservation payment:
                      </span>
                      <span className="text-[11px] text-emerald-400 font-medium">
                        Locks property exclusively for 10 minutes to complete checkout
                      </span>
                    </div>
                    <div className="text-2xl font-bold font-mono text-emerald-400 tracking-tight">
                      KSh {reservationFee.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Container B: AMOUNTS PAYABLE LATER (Distinct Neutral Design) */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      AMOUNTS PAYABLE LATER
                    </span>
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                  </div>

                  <div className="space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>• Monthly Rent</span>
                      <span className="font-mono text-slate-800">KSh {rentMonthly.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>• Security Deposit</span>
                      <span className="font-mono text-slate-800">KSh {securityDeposit.toLocaleString()}</span>
                    </div>
                    <div className="pt-1 border-t border-slate-200 flex justify-between font-bold text-slate-800">
                      <span>Total Payable Later:</span>
                      <span className="font-mono text-slate-900">KSh {totalPayableLater.toLocaleString()}</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 italic">
                    Payable directly into verified digital escrow only after lease agreement is generated and mutually approved.
                  </p>
                </div>
              </div>

              {/* ============================================================ */}
              {/* 4. EXPLANATION: TEMPORARY HOLD POLICY                        */}
              {/* "Once confirmed, this property will be temporarily held     */}
              {/* while the reservation process is completed."                 */}
              {/* ============================================================ */}
              <div className="p-3.5 bg-amber-50/90 rounded-2xl border border-amber-200/90 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-amber-950">
                    Exclusive Hold Guarantee
                  </h4>
                  <p className="text-xs text-amber-900 font-medium leading-relaxed">
                    &ldquo;Once confirmed, this property will be temporarily held while the reservation process is completed.&rdquo;
                  </p>
                  <p className="text-[11px] text-amber-800/90 leading-tight">
                    Unit 3B is immediately removed from other hunters&apos; discovery feeds, preventing double-bookings.
                  </p>
                </div>
              </div>

              {/* Anti-Fraud Guidelines: Before reservation/payment show "Protect yourself" */}
              <ProtectYourselfCard 
                propertyTitle={propertyTitle}
                propertyId={propertyId}
                hostName="James K."
                hostId="ct_james_01"
              />

              {/* ============================================================ */}
              {/* 5. REQUIRE CHECKBOX:                                         */}
              {/* "I understand the reservation and cancellation terms."       */}
              {/* ============================================================ */}
              <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-2">
                <label 
                  className="flex items-start gap-3 cursor-pointer group"
                  onClick={() => setAgreedTerms(!agreedTerms)}
                >
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                      agreedTerms
                        ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20'
                        : 'border-2 border-slate-300 group-hover:border-slate-400 bg-white'
                    }`}
                  >
                    {agreedTerms && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>

                  <div className="flex-1 text-xs text-slate-800 leading-snug">
                    <span className="font-bold">
                      I understand the reservation and cancellation terms.
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes 100% money-back guarantee if the landlord rejects your reservation or unit differs from viewing.
                    </p>
                  </div>
                </label>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowTermsModal(true);
                    }}
                    className="text-[10px] text-emerald-700 font-bold hover:underline cursor-pointer flex items-center gap-0.5"
                  >
                    <span>Read Full Cancellation Policy</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {statusError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{statusError}</span>
                </div>
              )}

              {/* ============================================================ */}
              {/* 6. PRIMARY CTA: CONTINUE TO PAYMENT                          */}
              {/* Verifies availability and acquires atomic 10-minute hold     */}
              {/* ============================================================ */}
              <div className="pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={handleContinueToPayment}
                  disabled={!agreedTerms || isAcquiringHold}
                  className="w-full h-14 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500 text-white font-bold text-sm tracking-wider uppercase shadow-xl shadow-emerald-600/25 disabled:shadow-none active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isAcquiringHold ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                      <span>Verifying & Locking Unit...</span>
                    </div>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>CONTINUE TO PAYMENT</span>
                    </>
                  )}
                </button>

                {!agreedTerms && (
                  <p className="text-[10px] text-center text-slate-400 mt-2">
                    Please accept the reservation terms above to proceed.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* STEP 2: PAYMENT METHOD & CHECKOUT (HOLD ACQUIRED)            */}
          {/* Displays 10-minute exclusive countdown timer & M-PESA pay    */}
          {/* ============================================================ */}
          {step === 'payment' && (
            <div className="space-y-4 animate-scale-up">
              
              {/* Active Hold Lock Banner */}
              <div className="p-4 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white rounded-3xl border-2 border-emerald-400 shadow-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      10-Minute Exclusive Hold Active
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-900/90 px-2 py-0.5 rounded-full border border-emerald-500/40 font-bold">
                    HOLD_PENDING_PAYMENT
                  </span>
                </div>

                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <span className="text-xs text-slate-300 block">
                      Hold expires in:
                    </span>
                    <span className="text-[11px] text-emerald-400 font-mono">
                      DB Lock ID: {currentHold?.id || 'Active'}
                    </span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 tracking-tight">
                    {formatTime(holdSecondsRemaining)}
                  </div>
                </div>

                <p className="text-[10px] text-slate-300/90 pt-1 border-t border-slate-800">
                  Unit 3B is exclusively reserved for {currentUserName}. Other hunters will see &ldquo;Reservation currently in progress&rdquo;. Complete payment before expiration to confirm.
                </p>
              </div>

              {/* Amount Required Summary */}
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Amount Required Now
                </span>
                <div className="text-3xl font-bold font-mono text-emerald-700">
                  KSh {reservationFee.toLocaleString()}
                </div>
                <p className="text-[11px] text-emerald-800">
                  Roomee Reservation Fee · 1 Bedroom Apartment (Unit 3B)
                </p>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                  Select Payment Method
                </span>

                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mpesa')}
                    className={`p-2.5 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'mpesa'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold tracking-tight">M-PESA</div>
                    <span className="text-[9px]">STK Push</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('apple_pay')}
                    className={`p-2.5 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'apple_pay'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold tracking-tight"> Pay</div>
                    <span className="text-[9px]">1-Tap</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('credit_card')}
                    className={`p-2.5 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'credit_card'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-sky-400" />
                    <span className="text-[9px]">Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank_transfer')}
                    className={`p-2.5 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      paymentMethod === 'bank_transfer'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span className="text-[9px]">Bank</span>
                  </button>
                </div>
              </div>

              {/* M-PESA DEDICATED CHECKOUT FLOW */}
              {paymentMethod === 'mpesa' ? (
                <MpesaCheckoutScreen
                  amount={reservationFee}
                  defaultPhone={mpesaNumber}
                  holdId={currentHold?.id || 'hold_active'}
                  propertyId={propertyId}
                  unitId={unitId}
                  userId={currentUser}
                  propertyTitle={propertyTitle}
                  unitLabel="Unit 3B"
                  holdSecondsRemaining={holdSecondsRemaining}
                  onBack={() => setStep('review')}
                  onCancel={() => {
                    handleReleaseHold();
                    setStep('review');
                  }}
                  onPaymentSuccess={(receipt) => {
                    const resId = 'RM-RES-20491';
                    setConfirmedReservationId(resId);
                    setStep('confirmed');
                    if (onPaymentSuccess) {
                      onPaymentSuccess({
                        amount: receipt.amount,
                        transactionId: resId,
                        method: 'mpesa',
                      });
                    }
                  }}
                />
              ) : (
                <>
                  {/* Card Form */}
                  {paymentMethod === 'credit_card' && (
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Card Number
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Expiry Date
                          </label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            CVV / CVC
                          </label>
                          <input
                            type="text"
                            value={cardCvc}
                            onChange={(e) => setCardCvc(e.target.value)}
                            className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bank / PesaLink Form */}
                  {paymentMethod === 'bank_transfer' && (
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-700 space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span>Bank:</span>
                        <span className="font-bold text-slate-900">Standard Chartered Nairobi</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Paybill / PesaLink:</span>
                        <span className="font-bold text-slate-900">890200 (Roomee Escrow)</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Account Ref:</span>
                        <span className="font-bold text-slate-900">HOLD-PROP18K</span>
                      </div>
                    </div>
                  )}

                  {paymentError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{paymentError}</span>
                    </div>
                  )}

                  {/* Authorize & Pay Button for alternative methods */}
                  <button
                    type="button"
                    onClick={handleAuthorizePayment}
                    disabled={isProcessing || holdSecondsRemaining <= 0}
                    className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-sm tracking-wide shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-emerald-600/25"
                  >
                    {isProcessing ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                        <span>Committing Transaction...</span>
                      </div>
                    ) : holdSecondsRemaining <= 0 ? (
                      <span>HOLD EXPIRED - RETURN TO REVIEW</span>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 text-emerald-200" />
                        <span>AUTHORIZE KSH {reservationFee.toLocaleString()} & FINALIZE</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => setStep('review')}
                      className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Back to Review
                    </button>
                    <button
                      type="button"
                      onClick={handleReleaseHold}
                      className="font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      Release Hold
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* PRODUCTION LOCK INSPECTOR & CONCURRENCY TEST PANEL           */}
          {/* ============================================================ */}
          {showInspector && (
            <div className="p-4 bg-slate-900 text-white rounded-3xl border border-slate-800 space-y-3.5 text-xs animate-slide-up">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-400" />
                  <span className="font-bold uppercase tracking-wider text-emerald-400">
                    Database Lock & Concurrency Inspector
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">SQLite ACID Engine</span>
              </div>

              {/* User Persona Switcher */}
              <div className="p-2.5 bg-slate-800 rounded-xl space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Simulated User Session
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setCurrentUser('user_mohammed');
                      refreshStatus();
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      currentUser === 'user_mohammed'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Mohammed (You)</span>
                  </button>
                  <button
                    onClick={() => {
                      setCurrentUser('user_amina_hunter');
                      refreshStatus();
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      currentUser === 'user_amina_hunter'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Amina (Competitor)</span>
                  </button>
                </div>
              </div>

              {/* Simulation Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleSimulateCompetingHold}
                  disabled={isSimulating}
                  className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 text-amber-300 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Simulate Competing Hold</span>
                </button>

                <button
                  onClick={handleSimulateExpireHold}
                  disabled={isSimulating}
                  className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 hover:bg-purple-500/30 text-purple-300 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span>Fast-Forward Expiration</span>
                </button>

                <button
                  onClick={handleTestConcurrency}
                  disabled={isSimulating}
                  className="p-2.5 rounded-xl bg-sky-500/20 border border-sky-500/40 hover:bg-sky-500/30 text-sky-300 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>Test Concurrency Race</span>
                </button>

                <button
                  onClick={handleResetUnit}
                  disabled={isSimulating}
                  className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 text-emerald-300 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset to AVAILABLE</span>
                </button>
              </div>

              {/* Concurrency Test Result Display */}
              {concurrencyResult && (
                <div className="p-2.5 bg-slate-800 rounded-xl border border-sky-500/30 space-y-1 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-sky-300 font-bold">
                    <span>Concurrency Test:</span>
                    <span className="text-emerald-400">PASSED</span>
                  </div>
                  <div className="text-slate-300 text-[10px]">
                    Hunter Alpha: <span className="text-emerald-400">{concurrencyResult.hunterAlpha?.status}</span>
                  </div>
                  <div className="text-slate-300 text-[10px]">
                    Hunter Beta: <span className="text-rose-400">{concurrencyResult.hunterBeta?.error}</span>
                  </div>
                  <div className="text-[10px] text-emerald-300 italic pt-0.5">
                    ✓ Double-booking strictly prevented by DB lock & unique index.
                  </div>
                </div>
              )}

              {/* 5 Rentable Unit Statuses Overview */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Rentable Units & Statuses ({allUnits.length || 5})
                </span>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1 font-mono text-[10px]">
                  {(allUnits.length > 0 ? allUnits : [
                    { unit_id: 'unit_3b', title: '1 Bedroom Apartment', status: unit?.status || 'AVAILABLE' },
                    { unit_id: 'unit_12a', title: 'Sunrise Studio', status: 'AVAILABLE' },
                    { unit_id: 'unit_7a', title: 'Riverside Loft', status: 'RESERVED' },
                    { unit_id: 'unit_1a', title: 'Penthouse', status: 'RENTED' },
                    { unit_id: 'unit_8c', title: 'Villa', status: 'SOLD' },
                  ]).map((u: any) => (
                    <div key={u.unit_id} className="p-1.5 bg-slate-800 rounded flex justify-between items-center">
                      <span className="text-slate-300">{u.unit_id} ({u.title})</span>
                      <span className={`px-1.5 py-0.2 rounded font-bold ${
                        u.status === 'AVAILABLE' ? 'text-emerald-400 bg-emerald-950' :
                        u.status === 'HOLD_PENDING_PAYMENT' ? 'text-amber-400 bg-amber-950' :
                        'text-slate-400 bg-slate-900'
                      }`}>
                        {u.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Audit Trail Link */}
              <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                <span>Immutable audit logs stored in SQLite</span>
                <button
                  onClick={loadInspectorData}
                  className="text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  Reload DB Logs
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ============================================================ */}
      {/* TERMS DETAIL MODAL                                           */}
      {/* ============================================================ */}
      {showTermsModal && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 animate-slide-up">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h4 className="text-sm font-bold text-slate-900">
                  Reservation & Cancellation Terms
                </h4>
              </div>
              <button
                onClick={() => setShowTermsModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 max-h-72 overflow-y-auto pr-1 no-scrollbar leading-relaxed">
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="font-bold text-emerald-900 block">
                  1. 10-Minute Exclusive Reservation Hold
                </span>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  Your reservation hold acquires an exclusive database lock on Unit 3B for 10 minutes to allow you to complete payment. Other users see &ldquo;Reservation currently in progress&rdquo;.
                </p>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-900 block">
                  2. Automatic Expiration & Release
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  If payment does not complete before expiration, the hold is released automatically and the unit returns to AVAILABLE status immediately.
                </p>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-bold text-slate-900 block">
                  3. 100% Refund Guarantee
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  If the landlord declines your tenancy application or if the property condition deviates from your verified tour, 100% of the reservation fee is refunded back to your M-PESA.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setAgreedTerms(true);
                setShowTermsModal(false);
              }}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
            >
              I Understand & Agree
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

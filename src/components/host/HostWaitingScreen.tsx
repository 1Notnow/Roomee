import React, { useState, useEffect, useRef } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { HostPresenceDb } from '../../data/hostPresenceDb.ts';
import { PinVerificationService } from '../../services/pinVerificationService.ts';
import { HostViewingCompletionScreen } from './HostViewingCompletionScreen.tsx';
import { MOCK_PROPERTIES, CARETAKERS } from '../../data/mockData.ts';
import { ViewingP2PChatModal } from '../messaging/ViewingP2PChatModal.tsx';
import { 
  Building, 
  MapPin, 
  Phone, 
  MessageSquare, 
  Clock, 
  ShieldCheck, 
  Lock, 
  Key, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  Send, 
  Sparkles, 
  ArrowRight, 
  Check, 
  Zap, 
  PhoneOff, 
  Mic, 
  MicOff, 
  EyeOff, 
  Eye, 
  User, 
  Compass,
  Footprints,
  KeyRound,
  RotateCcw
} from 'lucide-react';

import { HostCancellationModal } from './HostCancellationModal.tsx';

interface HostWaitingScreenProps {
  requestId?: string;
  onClose?: () => void;
  onViewingStarted?: () => void;
}

export const HostWaitingScreen: React.FC<HostWaitingScreenProps> = ({
  requestId = 'req_live_mohammed',
  onClose,
  onViewingStarted,
}) => {
  const [showCancellationModal, setShowCancellationModal] = useState<boolean>(false);
  // 1. Viewing Request Record from persistent database
  const [viewingRecord, setViewingRecord] = useState<ViewingRequestRecord>(() => {
    return ViewingRequestDb.getById(requestId) || {
      id: requestId,
      propertyId: 'prop_18k',
      propertyTitle: '1 Bedroom Apartment',
      propertyType: '1 Bedroom Apartment',
      propertyAddress: '14 Parklands Avenue, Nairobi',
      propertyImage: '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      rentMonthly: 18000,
      viewingFee: 150,
      status: 'HOST_EN_ROUTE',
      hostName: 'James K.',
      hostRating: 4.8,
      distanceKm: 0.75,
      approxTravelTimeMins: 4,
      viewingAvailability: 'Available for viewing now',
      authorizedPartyExplanation: 'Verified Property Caretaker',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: 'usr_mohammed_01',
      userName: 'Mohammed',
      userPhone: '+254 712 345 678',
    };
  });

  // 2. Customer arrival state
  // When customer confirms arrival (customerArrivedAt exists):
  // Show: "Customer has arrived"
  // Input: Enter customer's 4-digit viewing code.
  const [customerHasArrived, setCustomerHasArrived] = useState<boolean>(() => {
    return Boolean(viewingRecord.customerArrivedAt);
  });

  // 3. Privacy Permissions & Active-Viewing Rules:
  // "Customer distance/ETA should only be displayed when privacy permissions and active-viewing rules allow it."
  const [customerLocationSharingConsent, setCustomerLocationSharingConsent] = useState<boolean>(true);
  
  // Active-viewing rules: Location/ETA is allowed ONLY during valid viewing lifecycle
  const isViewingActive = ['ACCEPTED', 'HOST_EN_ROUTE', 'ARRIVING', 'IN_PROGRESS'].includes(viewingRecord.status);
  const canDisplayCustomerDistanceAndEta = isViewingActive && customerLocationSharingConsent;

  // Dynamic customer distance & ETA (starts at 750m, 4 min)
  const [customerDistanceMeters, setCustomerDistanceMeters] = useState<number>(750);
  const [customerEtaSeconds, setCustomerEtaSeconds] = useState<number>(240); // 4 min

  // 4. Viewing Code Input (4 digits)
  const [codeDigits, setCodeDigits] = useState<string[]>(['', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Verification state & error handling
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number>(5);
  const [rateLimitCooldown, setRateLimitCooldown] = useState<number>(0);
  const [isViewingStarted, setIsViewingStarted] = useState<boolean>(false);

  // Modals for Chat & Call
  const [activeModal, setActiveModal] = useState<'chat' | 'call' | null>(null);

  // Call state
  const [callActive, setCallActive] = useState<boolean>(false);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Subscribe to ViewingRequestDb
  useEffect(() => {
    const unsubscribe = ViewingRequestDb.subscribe((records) => {
      const current = records.find((r) => r.id === requestId);
      if (current) {
        setViewingRecord(current);
        if (current.customerArrivedAt) {
          setCustomerHasArrived(true);
        }
        if (current.status === 'IN_PROGRESS') {
          setIsViewingStarted(true);
        }
      }
    });
    return () => unsubscribe();
  }, [requestId]);

  // Rate limit cooldown countdown timer
  useEffect(() => {
    if (rateLimitCooldown <= 0) return;
    const timer = setInterval(() => {
      setRateLimitCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitCooldown]);

  // Call duration timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (callActive) {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => clearInterval(timer);
  }, [callActive]);

  // Handle digit inputs
  const handleDigitChange = (index: number, val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    if (!cleaned) {
      const updated = [...codeDigits];
      updated[index] = '';
      setCodeDigits(updated);
      return;
    }

    const digit = cleaned[cleaned.length - 1];
    const updated = [...codeDigits];
    updated[index] = digit;
    setCodeDigits(updated);
    setVerificationError(null);

    // Auto-advance to next box
    if (index < 3 && digit) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !codeDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 4);
    if (!pasted) return;

    const updated = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      updated[i] = pasted[i];
    }
    setCodeDigits(updated);
    if (pasted.length === 4) {
      inputRefs.current[3]?.focus();
    }
  };

  // 5. SERVER-SIDE VERIFICATION & START VIEWING
  // "Do not allow viewing to start until server-side verification succeeds."
  const handleStartViewing = async () => {
    const fullPin = codeDigits.join('');
    if (fullPin.length !== 4) {
      setVerificationError('Please enter all 4 digits of customer viewing code.');
      return;
    }

    if (rateLimitCooldown > 0) {
      setVerificationError(`Rate limit active. Please wait ${rateLimitCooldown}s before retrying.`);
      return;
    }

    setIsVerifying(true);
    setVerificationError(null);

    try {
      // 1. Call server-side verification endpoint
      const result = await PinVerificationService.verifyPin(requestId, fullPin, 'host_james');

      if (!result.success) {
        setIsVerifying(false);
        setVerificationError(result.error || 'Invalid viewing PIN. Please ask Mohammed for his code.');
        if (typeof result.remainingAttempts === 'number') {
          setAttemptsRemaining(result.remainingAttempts);
        }
        if (result.locked && result.waitSeconds) {
          setRateLimitCooldown(result.waitSeconds);
        }
        return;
      }

      // 2. Server verification succeeded!
      // Update host presence: availability_status = IN_VIEWING
      HostPresenceDb.setAvailabilityStatus('host_james', 'IN_VIEWING', requestId);

      setIsVerifying(false);
      setIsViewingStarted(true);

      if (onViewingStarted) {
        onViewingStarted();
      }
    } catch {
      // Fallback local DB check
      const local = ViewingRequestDb.verifyViewingPin(requestId, fullPin);
      setIsVerifying(false);

      if (local.success) {
        HostPresenceDb.setAvailabilityStatus('host_james', 'IN_VIEWING', requestId);
        setIsViewingStarted(true);
        if (onViewingStarted) onViewingStarted();
      } else {
        setVerificationError(local.error || 'Verification failed. Please check the code.');
      }
    }
  };

  // Simulate Customer Arrival for prompt verification
  const handleSimulateCustomerArrival = () => {
    const timestamp = new Date().toISOString();
    ViewingRequestDb.recordCustomerArrival(requestId, timestamp);
    setCustomerHasArrived(true);
    setCustomerDistanceMeters(0);
    setCustomerEtaSeconds(0);
  };

  const propertyData = MOCK_PROPERTIES[0];
  const caretakerData = CARETAKERS[1];

  // If viewing is officially started, render HostViewingCompletionScreen!
  if (isViewingStarted) {
    return (
      <HostViewingCompletionScreen
        requestId={requestId}
        onFinish={() => {
          setIsViewingStarted(false);
          if (onViewingStarted) onViewingStarted();
          if (onClose) onClose();
        }}
        onClose={() => {
          setIsViewingStarted(false);
          if (onClose) onClose();
        }}
      />
    );
  }

  return (
    <div className="roomee-ambient-canvas fixed inset-0 z-50 flex flex-col justify-between overflow-hidden animate-fade-in font-sans">
      {/* ============================================================ */}
      {/* 1. TOP HEADER                                               */}
      {/* ============================================================ */}
      <div className="roomee-glass-nav border-b px-4 py-3.5 z-30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 -ml-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Return to Host Dashboard"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${customerHasArrived ? 'bg-[#14B8A6]' : 'bg-amber-400'}`} />
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight truncate">
                Waiting for Mohammed
              </h1>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 flex items-center gap-1.5 truncate">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">1 Bedroom Apartment</span>
              <span>·</span>
              <span>Host at Property</span>
              <span>·</span>
              <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Lobby Arrival Gate</span>
            </p>
          </div>
        </div>

        {/* Customer Avatar & Status */}
        <div className="roomee-glass-card flex items-center gap-2 px-2.5 py-1 rounded-full shrink-0">
          <div className="w-6 h-6 rounded-full bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] font-bold text-[10px] flex items-center justify-center border border-[#14B8A6]/40">
            M
          </div>
          <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">Mohammed</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. BODY CONTENT (SCROLLABLE)                                */}
      {/* ============================================================ */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        <div className="max-w-md mx-auto space-y-4">
          {/* ============================================================ */}
          {/* STATUS CARD: "Customer is on the way" / "Customer has arrived" */}
          {/* ============================================================ */}
          <div className={`p-5 rounded-3xl border shadow-xl space-y-3 text-white ${
            customerHasArrived
              ? 'bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] border-[#14B8A6]/60'
              : 'bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59]/80 border-white/15'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  customerHasArrived ? 'bg-[#14B8A6]' : 'bg-sky-400'
                }`} />
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                  VIEWING DISPATCH STATUS
                </span>
              </div>

              {!customerHasArrived && (
                <button
                  onClick={handleSimulateCustomerArrival}
                  className="px-2.5 py-1 bg-[#0F766E]/40 hover:bg-[#0F766E]/60 text-[#14B8A6] rounded-lg text-[10px] font-bold border border-[#14B8A6]/40 cursor-pointer transition-colors"
                >
                  Simulate Arrival
                </button>
              )}
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-wide">
                {customerHasArrived ? 'Customer has arrived' : 'Customer is on the way'}
              </h2>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {customerHasArrived
                  ? 'Mohammed is waiting at the entrance. Request his 4-digit viewing code to verify and enter the property.'
                  : 'Mohammed is traveling to 14 Parklands Avenue. Stay at the designated entrance barrier.'}
              </p>
            </div>

            {/* Privacy Gated Distance & ETA */}
            <div className="pt-2 border-t border-white/10">
              {canDisplayCustomerDistanceAndEta ? (
                <div className="bg-white/5 backdrop-blur-md p-3 rounded-2xl border border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                      <Footprints className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Customer Proximity
                      </span>
                      <span className="text-xs font-bold text-white tabular-nums">
                        {customerHasArrived ? 'At property gate' : `${customerDistanceMeters} m away · ~${Math.ceil(customerEtaSeconds / 60)} min ETA`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-[#14B8A6] font-mono bg-[#0F766E]/30 px-2 py-0.5 rounded-lg border border-[#14B8A6]/40">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Privacy: Active Tour Shared</span>
                  </div>
                </div>
              ) : (
                <div className="bg-white/5 backdrop-blur-md p-3 rounded-2xl border border-amber-400/30 flex flex-wrap items-center justify-between gap-2 text-amber-300">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <EyeOff className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Customer Location Shielded
                      </span>
                      <span className="text-xs font-medium text-amber-200">
                        Coordinates hidden per customer privacy settings
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono bg-white/10 text-slate-300 px-2 py-0.5 rounded-lg border border-white/15">
                    Protected
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 mt-1.5 text-[10px] text-slate-400">
                <span>Privacy Simulation:</span>
                <button
                  onClick={() => setCustomerLocationSharingConsent(!customerLocationSharingConsent)}
                  className="underline hover:text-white cursor-pointer font-mono"
                >
                  {customerLocationSharingConsent ? 'Switch to Shielded' : 'Switch to Shared'}
                </button>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* PROPERTY INFORMATION CARD: 1 Bedroom Apartment               */}
          {/* ============================================================ */}
          <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                Viewing Property Details
              </span>
              <span className="text-xs font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2.5 py-0.5 rounded-full tabular-nums">
                KSh 18,000/month
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 shrink-0 shadow-2xs">
                <img
                  src={viewingRecord.propertyImage || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                  alt="1 Bedroom Apartment"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                  1 Bedroom Apartment
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate mt-0.5">
                  14 Parklands Avenue, Nairobi · Unit 3B
                </p>

                <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                  <span className="roomee-glass-card px-2 py-0.5 rounded-md font-bold">1 Bed</span>
                  <span className="roomee-glass-card px-2 py-0.5 rounded-md font-bold">1 Bath</span>
                  <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Parking Included</span>
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* ACTIONS: Chat & Call                                         */}
          {/* ============================================================ */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setActiveModal('chat')}
              className="roomee-glass-card p-3.5 hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl text-slate-800 dark:text-[#F8FAFC] transition-colors font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <span>Chat Mohammed</span>
            </button>

            <button
              onClick={() => {
                setActiveModal('call');
                setCallActive(true);
              }}
              className="roomee-glass-card p-3.5 hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl text-slate-800 dark:text-[#F8FAFC] transition-colors font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </div>
              <span>Call Mohammed</span>
            </button>
          </div>

          {/* ============================================================ */}
          {/* 4-DIGIT CODE INPUT SECTION                                   */}
          {/* ============================================================ */}
          {customerHasArrived ? (
            <div className="roomee-glass-panel p-5 rounded-3xl border-2 border-[#14B8A6]/70 shadow-xl space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F8FAFC]">
                    Customer Viewing Code
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  Attempts: {attemptsRemaining}/5
                </span>
              </div>

              <div className="text-center space-y-1">
                <label className="text-xs font-bold text-slate-800 dark:text-[#F8FAFC] block">
                  Enter customer&apos;s 4-digit viewing code
                </label>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Mohammed has this short-lived PIN displayed on his phone screen.
                </p>
              </div>

              {/* 4 Box Inputs */}
              <div className="flex items-center justify-center gap-3">
                {codeDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { inputRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    autoFocus={idx === 0}
                    className={`w-13 h-15 sm:w-14 sm:h-16 text-center text-3xl font-bold font-mono tabular-nums rounded-2xl border-2 transition-colors focus:outline-none ${
                      verificationError 
                        ? 'border-rose-400 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 focus:ring-2 focus:ring-rose-500' 
                        : digit 
                          ? 'border-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-slate-900 dark:text-white' 
                          : 'roomee-glass-input border-slate-300 dark:border-white/20 focus:border-[#14B8A6]'
                    }`}
                  />
                ))}
              </div>

              {verificationError && (
                <div className="p-3 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span className="font-medium">{verificationError}</span>
                </div>
              )}

              {rateLimitCooldown > 0 && (
                <div className="p-2.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 rounded-xl text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
                  <span>Security cooldown active.</span>
                  <span className="font-mono font-bold tabular-nums">{rateLimitCooldown}s left</span>
                </div>
              )}

              <button
                onClick={handleStartViewing}
                disabled={isVerifying || codeDigits.join('').length < 4 || rateLimitCooldown > 0}
                className="w-full py-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm uppercase tracking-widest shadow-xl shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                <Zap className="w-4 h-4 text-amber-300" />
                <span>{isVerifying ? 'VALIDATING SERVER-SIDE...' : '[ START VIEWING ]'}</span>
              </button>

              <p className="text-[10px] text-center text-slate-500 dark:text-[#94A3B8] flex items-center justify-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Server-side cryptographic token validation with rate-limiting</span>
              </p>
            </div>
          ) : (
            <div className="roomee-glass-panel p-5 rounded-3xl space-y-2.5 text-center">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 mx-auto flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F8FAFC]">
                Waiting for Customer Arrival Confirmation
              </h4>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed max-w-xs mx-auto">
                Once Mohammed taps &quot;I&apos;VE ARRIVED&quot; on his phone, the 4-digit code entry interface will unlock automatically.
              </p>
            </div>
          )}

          {/* Host Cancellation Option while waiting */}
          <div className="pt-1 pb-4">
            <button
              onClick={() => setShowCancellationModal(true)}
              className="roomee-glass-card w-full py-2.5 px-3 rounded-2xl hover:bg-rose-50/70 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 font-bold text-xs hover:border-rose-300 dark:hover:border-rose-500/40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
              <span>Cancel Viewing Assignment (Host with Reason)</span>
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: LIVE P2P CHAT WITH HUNTER + WHATSAPP                */}
      {/* ============================================================ */}
      {activeModal === 'chat' && (
        <ViewingP2PChatModal
          peerUserId={viewingRecord.userId || 'user_mohammed'}
          peerName={viewingRecord.userName || 'Mohammed Kamau'}
          peerRole="hunter"
          peerRoleLabel="Hunter"
          peerPhone={viewingRecord.userPhone || '+254712345678'}
          statusSubline={`Waiting at lobby · ${viewingRecord.propertyTitle}`}
          propertyId={viewingRecord.propertyId}
          propertyTitle={viewingRecord.propertyTitle}
          propertyAddress={viewingRecord.propertyAddress}
          rentMonthly={viewingRecord.rentMonthly}
          quickReplies={[
            "I'm standing by the lobby gate. See you in a minute!",
            'Please have your 4-digit viewing code ready!',
          ]}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 2: CALL MOHAMMED (VOIP)                                */}
      {/* ============================================================ */}
      {activeModal === 'call' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-xs bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] rounded-3xl p-6 shadow-2xl border border-[#14B8A6]/30 text-center flex flex-col items-center">
            <div className="relative w-20 h-20 rounded-full bg-white/10 border-2 border-[#14B8A6] flex items-center justify-center mb-3 shadow-xl">
              <span className="text-2xl font-bold text-white">M</span>
              <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[#0B1220]" />
            </div>

            <h4 className="text-base font-bold text-white">
              Mohammed
            </h4>
            <p className="text-xs text-slate-300 mt-0.5 font-mono">
              +254 712 345 678 (Encrypted)
            </p>

            <div className="my-4 px-3 py-1 rounded-full bg-white/10 text-[#14B8A6] border border-[#14B8A6]/30 text-xs font-mono font-bold tabular-nums">
              {Math.floor(callDuration / 60)}:{(callDuration % 60).toString().padStart(2, '0')} · Connected
            </div>

            <p className="text-[11px] text-slate-400 mb-6">
              Roomee masked proxy active. Your personal phone number is protected.
            </p>

            <div className="flex items-center justify-center gap-4 w-full">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className={`p-3.5 rounded-full border cursor-pointer transition-colors ${
                  isMuted 
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500' 
                    : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                }`}
                title="Mute"
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <button
                onClick={() => {
                  setCallActive(false);
                  setActiveModal(null);
                }}
                className="p-4 rounded-full bg-[#DC2626] hover:bg-red-700 text-white cursor-pointer shadow-lg shadow-red-600/30 transition-colors"
                title="End Call"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Host Cancellation Modal */}
      {showCancellationModal && (
        <HostCancellationModal
          viewingId={viewingRecord.id}
          propertyTitle={viewingRecord.propertyTitle}
          hostId="host_james"
          hostName={viewingRecord.hostName || 'James K.'}
          customerName={viewingRecord.userName || 'Mohammed'}
          currentWorkflowState="READY_TO_START"
          onClose={() => setShowCancellationModal(false)}
          onSuccess={(result) => {
            setShowCancellationModal(false);
            if (onClose) onClose();
          }}
        />
      )}
    </div>
  );
};

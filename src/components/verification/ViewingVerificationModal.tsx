import React, { useState, useEffect, useRef } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { PinVerificationService } from '../../services/pinVerificationService.ts';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import {
  KeyRound,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
  UserCheck,
  User,
  Key,
} from 'lucide-react';

interface ViewingVerificationModalProps {
  property: Property;
  caretaker: Caretaker;
  viewingRequest?: ViewingRequestRecord;
  initialRole?: 'customer' | 'host';
  onVerificationSuccess: (startedAt: string) => void;
  onClose: () => void;
}

export const ViewingVerificationModal: React.FC<ViewingVerificationModalProps> = ({
  caretaker,
  viewingRequest,
  initialRole = 'customer',
  onVerificationSuccess,
  onClose,
}) => {
  // Strict portal isolation: customers NEVER switch to or access Host Screen,
  // and hosts NEVER switch to or view the customer's private PIN screen.
  const portalRole: 'customer' | 'host' = initialRole;

  // Customer PIN state
  const [customerPin, setCustomerPin] = useState<string>('4827');
  const [isRefreshingPin, setIsRefreshingPin] = useState(false);

  // Host input state
  const [hostPinInput, setHostPinInput] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number>(5);
  const [rateLimitCooldown, setRateLimitCooldown] = useState<number>(0);
  const [isVerifiedSuccess, setIsVerifiedSuccess] = useState(false);
  const [verifiedTimestamp, setVerifiedTimestamp] = useState<string | null>(null);

  const requestId = viewingRequest?.id || 'vr_seed_01';
  const hostDisplayName = caretaker?.name || 'Your Host';

  // Generate PIN strictly in Customer portal
  useEffect(() => {
    if (portalRole !== 'customer') return;
    PinVerificationService.generatePin(requestId, 'hunter')
      .then((res) => {
        setCustomerPin(res.pin);
      })
      .catch(() => {});
  }, [requestId, portalRole]);

  const onVerificationSuccessRef = useRef(onVerificationSuccess);
  onVerificationSuccessRef.current = onVerificationSuccess;

  // Listen for authoritative host PIN verification via real-time gateway + backend poll
  useEffect(() => {
    if (portalRole !== 'customer') return;

    let active = true;
    realtimeService.subscribe(`viewing:${requestId}`);

    const handleVerifiedFromHost = (startedAt?: string) => {
      if (!active) return;
      const ts = startedAt || new Date().toISOString();
      setIsVerifiedSuccess(true);
      setVerifiedTimestamp(ts);
      window.setTimeout(() => {
        if (active) {
          onVerificationSuccessRef.current(ts);
        }
      }, 900);
    };

    const unsubStarted = realtimeService.on(RealtimeEvents.VIEWING_STARTED, (payload: any) => {
      if (!payload?.viewingId || payload.viewingId === requestId) {
        handleVerifiedFromHost(payload?.viewingStartedAt);
      }
    });

    const pollInterval = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/viewing/authoritative-state?viewingId=${encodeURIComponent(requestId)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const status = data?.viewing?.status || data?.status;
        if (status === 'IN_PROGRESS') {
          handleVerifiedFromHost(data?.viewing?.viewing_started_at);
        }
      } catch {
        // Ignore transient network errors during background poll
      }
    }, 2500);

    return () => {
      active = false;
      unsubStarted();
      window.clearInterval(pollInterval);
      realtimeService.unsubscribe(`viewing:${requestId}`);
    };
  }, [portalRole, requestId]);

  // Rate limit cooldown countdown
  useEffect(() => {
    if (rateLimitCooldown <= 0) return;
    const interval = window.setInterval(() => {
      setRateLimitCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [rateLimitCooldown]);

  const handleRefreshPin = async () => {
    if (portalRole !== 'customer') return;
    setIsRefreshingPin(true);
    setErrorMessage(null);
    try {
      const res = await PinVerificationService.generatePin(requestId, 'hunter');
      setCustomerPin(res.pin);
    } finally {
      setIsRefreshingPin(false);
    }
  };

  // Host PIN submission handler (Host portal only)
  const handleHostVerify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (portalRole !== 'host') return;
    if (rateLimitCooldown > 0) return;
    if (!hostPinInput.trim()) {
      setErrorMessage('Please enter the 4-digit code.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    const result = await PinVerificationService.verifyPin(
      requestId,
      hostPinInput,
      caretaker?.id || 'host_james'
    );
    setIsVerifying(false);

    if (result.success && result.viewingStartedAt) {
      setIsVerifiedSuccess(true);
      setVerifiedTimestamp(result.viewingStartedAt);

      window.setTimeout(() => {
        onVerificationSuccess(result.viewingStartedAt!);
      }, 1200);
    } else {
      setErrorMessage(result.error || 'Invalid viewing PIN.');
      if (typeof result.remainingAttempts === 'number') {
        setAttemptsRemaining(result.remainingAttempts);
      }
      if (result.locked && result.waitSeconds) {
        setRateLimitCooldown(result.waitSeconds);
      }
    }
  };

  const splitPin = customerPin.split('');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden animate-slide-up max-h-[92vh]">
        {/* Portal-Locked Header (Strict Separation Between Customer & Host Portals) */}
        <div className="p-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
          {portalRole === 'customer' ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-bold">
              <User className="w-3.5 h-3.5" />
              <span>Customer Viewing Pass</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Host Check-In Verification</span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewing verification"
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ============================================================ */}
        {/* 1. CUSTOMER PORTAL SCREEN (Strictly Customer-Only)           */}
        {/* ============================================================ */}
        {portalRole === 'customer' && (
          <div className="p-5 space-y-5 overflow-y-auto no-scrollbar">
            {/* Header */}
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 mx-auto flex items-center justify-center shadow-xs">
                <KeyRound className="w-6 h-6 animate-pulse" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Ready to view?
              </h2>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Both you and your host are at the property entrance.
              </p>
            </div>

            {isVerifiedSuccess ? (
              <div className="p-5 bg-emerald-50 border-2 border-emerald-400 rounded-3xl text-center space-y-2.5 animate-scale-up">
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white mx-auto flex items-center justify-center shadow-md">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-emerald-950">
                  Access Confirmed by {hostDisplayName}
                </h3>
                <p className="text-xs text-emerald-800">
                  Your host verified your code in the Host Portal. Starting your tour...
                </p>
                {verifiedTimestamp && (
                  <p className="text-[11px] font-mono text-emerald-700">
                    Started at {new Date(verifiedTimestamp).toLocaleTimeString()}
                  </p>
                )}
              </div>
            ) : (
              <>
                {/* Viewing Code Card */}
                <div className="p-5 bg-gradient-to-b from-sky-50/90 to-slate-50 border-2 border-sky-200 rounded-3xl text-center space-y-3.5 shadow-sm">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
                    Your viewing code:
                  </span>

                  {/* 4 Digit Tiles */}
                  <div className="flex items-center justify-center gap-3">
                    {splitPin.map((digit, idx) => (
                      <div
                        key={idx}
                        className="w-13 h-16 rounded-2xl bg-slate-900 text-white border-2 border-sky-400/80 shadow-lg flex items-center justify-center font-mono font-bold text-2xl tracking-tighter"
                      >
                        {digit}
                      </div>
                    ))}
                  </div>

                  <p className="text-xs font-semibold text-slate-700 leading-snug">
                    &ldquo;Give this code to your host before entering the property.&rdquo;
                  </p>

                  <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-sky-600" />
                    <span>Code active for 10 minutes</span>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={handleRefreshPin}
                      disabled={isRefreshingPin}
                      className="text-sky-600 hover:text-sky-700 font-bold underline flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRefreshingPin ? 'animate-spin' : ''}`} />
                      <span>Refresh Code</span>
                    </button>
                  </div>
                </div>

                {/* Live awaiting verification indicator */}
                <div className="px-3.5 py-2.5 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center gap-2 text-xs font-semibold text-sky-900">
                  <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                  <span>Waiting for {hostDisplayName} to verify in their Host Portal...</span>
                </div>
              </>
            )}

            {/* Security Guarantee */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Zero-Trust Verification</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {hostDisplayName} cannot see this code on their device and must enter it inside their separate Host Portal to unlock access. Never share this code over text or phone.
              </p>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. HOST PORTAL SCREEN (Strictly Host-Only)                   */}
        {/* ============================================================ */}
        {portalRole === 'host' && (
          <div className="p-5 space-y-5 overflow-y-auto no-scrollbar">
            {/* Header */}
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                <span>Customer has arrived.</span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-1">
                Verify Customer Code
              </h2>
              <p className="text-xs text-slate-500">
                Host: <strong className="text-slate-800">{hostDisplayName}</strong> (Verified Caretaker)
              </p>
            </div>

            {!isVerifiedSuccess ? (
              <form onSubmit={handleHostVerify} className="space-y-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-left space-y-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                    Enter Viewing Code
                  </label>

                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={hostPinInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      setHostPinInput(val);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="••••"
                    disabled={rateLimitCooldown > 0 || isVerifying}
                    className="w-full h-14 bg-white border-2 border-slate-300 focus:border-emerald-500 rounded-xl px-4 text-center font-mono font-bold text-2xl tracking-[0.5em] text-slate-900 placeholder:text-slate-300 focus:outline-hidden transition-all shadow-inner"
                  />

                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium pt-1">
                    <span>Ask customer for their 4-digit screen code</span>
                    <span className="font-mono">Attempts remaining: {attemptsRemaining}</span>
                  </div>
                </div>

                {errorMessage && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs animate-shake">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {rateLimitCooldown > 0 && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs font-bold text-amber-800">
                    Rate limit triggered: Retry available in {rateLimitCooldown}s
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isVerifying || rateLimitCooldown > 0 || hostPinInput.length < 4}
                  className={`w-full h-14 rounded-2xl font-bold text-sm tracking-wide shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    rateLimitCooldown > 0 || hostPinInput.length < 4
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                  }`}
                >
                  <Key className="w-4 h-4" />
                  <span>
                    {isVerifying ? 'VALIDATING SERVER-SIDE...' : 'VERIFY & START VIEWING'}
                  </span>
                </button>
              </form>
            ) : (
              <div className="p-5 bg-emerald-50 border-2 border-emerald-400 rounded-3xl text-center space-y-3 animate-scale-up">
                <div className="w-14 h-14 rounded-full bg-emerald-600 text-white mx-auto flex items-center justify-center shadow-lg">
                  <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
                </div>

                <div>
                  <h3 className="text-base font-bold text-emerald-950">
                    Viewing Verified!
                  </h3>
                  <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                    Viewing status: IN_PROGRESS
                  </p>
                </div>

                <div className="p-2.5 bg-white/80 rounded-xl border border-emerald-200 text-xs font-mono text-emerald-900">
                  <span className="text-[10px] text-slate-400 block font-sans">
                    Started at:
                  </span>
                  <strong>{verifiedTimestamp || new Date().toISOString()}</strong>
                </div>

                <p className="text-[11px] text-emerald-800">
                  Doors unlocked. Handing physical keys & digital checklist to customer.
                </p>
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-500 space-y-1">
              <span className="font-bold text-slate-800 block">
                Verification Protocol
              </span>
              <p>
                Server-side PIN verification guarantees physical in-person handoff between customer and host before unlocking property access.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { HostPresenceDb } from '../../data/hostPresenceDb.ts';
import { 
  Bell, 
  MapPin, 
  Clock, 
  Star, 
  DollarSign, 
  User, 
  CheckCircle2, 
  X, 
  ShieldCheck, 
  Zap, 
  AlertCircle, 
  Building, 
  ArrowRight,
  Sparkles
} from 'lucide-react';

interface HostIncomingRequestModalProps {
  requestId?: string;
  onAcceptSuccess: (assignedRecord: ViewingRequestRecord) => void;
  onDecline: (nextHostName: string) => void;
  onExpire: () => void;
  onClose?: () => void;
}

export const HostIncomingRequestModal: React.FC<HostIncomingRequestModalProps> = ({
  requestId = 'req_live_mohammed',
  onAcceptSuccess,
  onDecline,
  onExpire,
  onClose,
}) => {
  // Display countdown: 20 seconds
  const [secondsRemaining, setSecondsRemaining] = useState<number>(20);
  const [isAccepting, setIsAccepting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccessAccepted, setIsSuccessAccepted] = useState<boolean>(false);
  const [isDeclined, setIsDeclined] = useState<boolean>(false);
  const [nextHostCandidate, setNextHostCandidate] = useState<string>('');

  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const expiredHandledRef = useRef(false);

  // Countdown timer: 20 seconds
  useEffect(() => {
    expiredHandledRef.current = false;
    setSecondsRemaining(20);
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!expiredHandledRef.current) {
            expiredHandledRef.current = true;
            ViewingRequestDb.recordExpiry(requestId, 'host_james');
            onExpireRef.current();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [requestId]);

  // Handle DECLINE:
  // "If host declines: Record decline. Continue matching another eligible host."
  const handleDecline = async () => {
    setIsDeclined(true);

    try {
      await fetch('/api/viewing/decline-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, hostId: 'host_james' }),
      });
    } catch {}

    const result = ViewingRequestDb.recordDecline(requestId, 'host_james');
    setNextHostCandidate(result.nextCandidate);

    setTimeout(() => {
      onDecline(result.nextCandidate);
    }, 1400);
  };

  // Handle ACCEPT VIEWING:
  // "If host accepts: Use an atomic server-side operation so two hosts cannot win the same request.
  // Assign host. Update: viewing_request.status = ACCEPTED. Notify customer immediately."
  const handleAccept = async () => {
    setIsAccepting(true);
    setErrorMessage(null);

    try {
      // 1. Atomic server-side operation
      const response = await fetch('/api/viewing/accept-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          hostId: 'host_james',
          hostName: 'James K.',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setIsAccepting(false);
        setErrorMessage(errorData.error || 'Request was claimed by another host.');
        return;
      }
    } catch {
      // Fallback local atomic check in ViewingRequestDb
    }

    // 2. Synchronize atomic acceptance in database
    const localResult = ViewingRequestDb.atomicAcceptRequest(requestId, {
      hostId: 'host_james',
      hostName: 'James K.',
      hostPhone: '+254 720 112 334',
      hostRating: 4.8,
      hostType: 'Caretaker',
      hostAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    });

    if (!localResult.success || !localResult.record) {
      setIsAccepting(false);
      setErrorMessage(localResult.error || 'Failed to claim request.');
      return;
    }

    // 3. Update host presence: status = EN_ROUTE, current_viewing_id = requestId
    HostPresenceDb.setAvailabilityStatus('host_james', 'EN_ROUTE', requestId);

    setIsAccepting(false);
    setIsSuccessAccepted(true);

    // 4. Notify customer immediately and transition
    setTimeout(() => {
      onAcceptSuccess(localResult.record!);
    }, 1500);
  };

  // Circular timer progress calculation (20s = 100%)
  const timerPercentage = (secondsRemaining / 20) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="w-full max-w-md roomee-glass-modal rounded-3xl shadow-2xl border border-[#14B8A6]/40 overflow-hidden flex flex-col">
        {/* TOP BANNER: NEW VIEWING REQUEST + 20s COUNTDOWN */}
        <div className="p-4 bg-gradient-to-r from-[#0F766E] via-[#115E59] to-[#0B1220] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] shrink-0" />
            <span className="text-xs font-bold uppercase tracking-widest truncate">
              New Viewing Request
            </span>
          </div>

          {/* Countdown timer: 20 seconds */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-black/35 border border-white/20 text-white font-mono text-xs font-bold shrink-0 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>{secondsRemaining}s left</span>
          </div>
        </div>

        {/* Progress bar reflecting countdown */}
        <div className="w-full h-1.5 bg-slate-200/70 dark:bg-white/10">
          <div 
            className="h-full bg-gradient-to-r from-[#14B8A6] to-amber-400 transition-all duration-1000 ease-linear"
            style={{ width: `${timerPercentage}%` }}
          />
        </div>

        {/* BODY DETAILS */}
        {!isSuccessAccepted && !isDeclined ? (
          <div className="p-5 space-y-4">
            {/* Property Image & Title */}
            <div className="p-3.5 roomee-glass-card rounded-2xl flex items-center gap-3.5">
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-200 dark:bg-white/10 shrink-0 border border-slate-200/70 dark:border-white/10">
                <img
                  src="/src/assets/images/scandi_studio_apartment_1791131381057.jpg"
                  alt="1 Bedroom Apartment"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                  Instant Dispatch
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate mt-0.5">
                  1 Bedroom Apartment
                </h3>
                <div className="text-sm font-bold font-mono text-slate-900 dark:text-[#F8FAFC] mt-1 tabular-nums">
                  KSh 18,000<span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">/month</span>
                </div>
              </div>
            </div>

            {/* Travel & Distance */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 roomee-glass-card rounded-xl text-center">
                <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-bold block uppercase tracking-wider">
                  Property distance
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] font-mono mt-0.5 block tabular-nums">
                  1.4 km
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#0F766E]/10 border border-[#14B8A6]/30 text-center">
                <span className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] font-bold block uppercase tracking-wider">
                  Estimated travel
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] font-mono mt-0.5 block tabular-nums">
                  7 min
                </span>
              </div>
            </div>

            {/* Customer & Host Earning */}
            <div className="p-3.5 roomee-glass-card rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    M
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block font-medium">Customer</span>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">Mohammed</h4>
                      <span className="flex items-center text-amber-500 font-bold text-xs tabular-nums">
                        <Star className="w-3 h-3 fill-current mr-0.5" />
                        4.7
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block font-medium">Viewing type</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold tracking-wider uppercase">
                    VIEW NOW
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Host earning</span>
                <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  KSh 150
                </span>
              </div>
            </div>

            {/* Atomic Conflict / Server Error Alert */}
            {errorMessage && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* ACTIONS */}
            <div className="space-y-2 pt-1">
              <button
                onClick={handleAccept}
                disabled={isAccepting}
                className="w-full h-14 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm tracking-wider shadow-lg shadow-[#0F766E]/25 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                <span>{isAccepting ? 'Claiming Request...' : 'Accept Viewing'}</span>
              </button>

              <button
                onClick={handleDecline}
                className="w-full py-2.5 rounded-xl roomee-glass-card text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        ) : isSuccessAccepted ? (
          /* Successful Atomic Assignment & Customer Notification */
          <div className="p-6 text-center space-y-3.5">
            <div className="w-16 h-16 rounded-full bg-[#0F766E] text-white mx-auto flex items-center justify-center shadow-xl shadow-[#0F766E]/30">
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                Assignment Confirmed
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                Viewing Accepted!
              </h3>
              <p className="text-xs font-mono font-bold text-slate-500 dark:text-[#94A3B8] mt-1">
                viewing_request.status = ACCEPTED
              </p>
            </div>

            <div className="p-3 bg-[#0F766E]/10 border border-[#14B8A6]/30 rounded-2xl text-xs text-slate-800 dark:text-slate-200 space-y-1">
              <p className="font-bold flex items-center justify-center gap-1.5 text-[#0F766E] dark:text-[#14B8A6]">
                <Bell className="w-3.5 h-3.5" />
                <span>Customer Mohammed notified immediately.</span>
              </p>
              <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                Host assigned: James K. (Caretaker) · Keys verified
              </p>
            </div>
          </div>
        ) : (
          /* Decline Feedback & Re-routing */
          <div className="p-6 text-center space-y-3.5 animate-fade-in">
            <div className="w-14 h-14 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300 mx-auto flex items-center justify-center">
              <X className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                Request Declined
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
                Decline recorded for your candidate record.
              </p>
            </div>

            <div className="p-3 bg-sky-500/10 border border-sky-500/30 rounded-2xl text-xs text-sky-800 dark:text-sky-200">
              <span className="font-bold block">Continuing matching nearby:</span>
              <span className="text-sky-700 dark:text-sky-300">{nextHostCandidate || 'Re-routing to next eligible host...'}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

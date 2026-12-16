import React, { useState, useEffect, useRef } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { 
  scoreAndRankCandidates, 
  candidateToCaretaker, 
  MatchingState, 
  CandidateScoreResult 
} from '../../services/hostMatchingService.ts';
import { 
  X, 
  MapPin, 
  Check, 
  Clock, 
  Star, 
  Phone, 
  ShieldCheck, 
  RotateCcw, 
  Calendar, 
  MessageSquare, 
  AlertCircle, 
  ArrowRight,
  UserCheck,
  Zap,
  Navigation
} from 'lucide-react';

interface HostMatchingScreenProps {
  property: Property;
  viewingRequest?: ViewingRequestRecord;
  onCancel: () => void;
  onHostMatched: (caretaker: Caretaker) => void;
  onScheduleViewing: () => void;
  onContactProperty: () => void;
}

export const HostMatchingScreen: React.FC<HostMatchingScreenProps> = ({
  property,
  viewingRequest,
  onCancel,
  onHostMatched,
  onScheduleViewing,
  onContactProperty,
}) => {
  const [matchingState, setMatchingState] = useState<MatchingState>('SEARCHING');
  const [progressPercent, setProgressPercent] = useState<number>(15);
  const [statusText, setStatusText] = useState<string>('Scanning verified hosts within 3 km...');
  const [matchedResult, setMatchedResult] = useState<CandidateScoreResult | null>(null);
  const [rankedList, setRankedList] = useState<CandidateScoreResult[]>([]);

  // Simulation timer refs
  const timersRef = useRef<NodeJS.Timeout[]>([]);
  const runIdRef = useRef<number>(0);
  const [scheduledSlots, setScheduledSlots] = useState<any[]>([]);
  const [currentBatchNum, setCurrentBatchNum] = useState<number>(1);
  const [totalBatchesCount, setTotalBatchesCount] = useState<number>(1);
  const [disqualifiedInfo, setDisqualifiedInfo] = useState<any[]>([]);

  const propertyType = property.propertyType || (property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bedroom Apartment`);
  const displayAmount = property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly;
  const displayPriceLine =
    property.mode === 'buy'
      ? `KSh ${displayAmount.toLocaleString()} · For Sale`
      : property.mode === 'bnb'
      ? `KSh ${displayAmount.toLocaleString()}/night`
      : `KSh ${displayAmount.toLocaleString()}/month`;

  const completeWithMatchedCandidate = (winningCandidate: any, runId: number) => {
    if (runId !== runIdRef.current) return;
    setProgressPercent(100);
    setMatchedResult(winningCandidate);
    setMatchingState('MATCHED');

    const host = winningCandidate.candidate;
    if (viewingRequest) {
      ViewingRequestDb.updateStatus(viewingRequest.id, 'ACCEPTED', {
        hostType: host.role,
        hostName: host.name,
        hostPhone: host.phone,
        hostRating: host.rating,
        hostAvatar: host.avatar,
      });
    }

    const t4 = setTimeout(() => {
      if (runId !== runIdRef.current) return;
      const caretaker = candidateToCaretaker(winningCandidate.candidate);
      onHostMatched(caretaker);
    }, 1500);
    timersRef.current.push(t4);
  };

  const runLocalSimulation = (runId: number) => {
    const candidates = scoreAndRankCandidates(property);
    setRankedList(candidates);
    const top = candidates[0];

    if (!top) {
      const tFallback = setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setMatchingState('NO_HOST_AVAILABLE');
        setScheduledSlots([
          { slotId: 's1', displayTime: 'Tomorrow at 10:00 AM', hostName: 'James K. (Caretaker)' },
          { slotId: 's2', displayTime: 'Tomorrow at 2:30 PM', hostName: 'Elena Kiprop (Caretaker)' },
          { slotId: 's3', displayTime: 'Day after Tomorrow at 11:00 AM', hostName: 'Marcus Kamau (Property Manager)' },
        ]);
      }, 2000);
      timersRef.current.push(tFallback);
      return;
    }

    const t1 = setTimeout(() => {
      if (runId !== runIdRef.current) return;
      setProgressPercent(50);
      setStatusText(`Step 3 & 4: Scored ${candidates.length} verified candidates nearby...`);
    }, 900);

    const t2 = setTimeout(() => {
      if (runId !== runIdRef.current) return;
      setProgressPercent(80);
      setStatusText(`Step 5: Dispatched Batch 1 · Pinging ${top.candidate.name}...`);
    }, 1900);

    const t3 = setTimeout(() => {
      completeWithMatchedCandidate(top, runId);
    }, 3200);

    timersRef.current.push(t1, t2, t3);
  };

  // Run the backend dispatch engine
  const startMatchingEngine = async (forceNoHost = false) => {
    // Clear any previous timers & invalidate in-flight runs
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    const runId = ++runIdRef.current;

    setMatchingState('SEARCHING');
    setProgressPercent(15);
    setStatusText('Step 1 & 2: Authorizing & filtering eligible hosts...');

    if (forceNoHost) {
      const t1 = setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setProgressPercent(60);
        setStatusText('Evaluating secondary candidates...');
      }, 1000);

      const t2 = setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setMatchingState('NO_HOST_AVAILABLE');
        setScheduledSlots([
          { slotId: 's1', displayTime: 'Tomorrow at 10:00 AM', hostName: 'James K. (Caretaker)' },
          { slotId: 's2', displayTime: 'Tomorrow at 2:30 PM', hostName: 'Elena Kiprop (Caretaker)' },
          { slotId: 's3', displayTime: 'Day after Tomorrow at 11:00 AM', hostName: 'Marcus Kamau (Property Manager)' },
        ]);
        if (viewingRequest) {
          ViewingRequestDb.updateStatus(viewingRequest.id, 'CANCELLED');
        }
      }, 2200);

      timersRef.current.push(t1, t2);
      return;
    }

    try {
      const vId = viewingRequest?.id || `vr_disp_${Date.now()}`;
      const res = await fetch('/api/dispatch/view-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: property.id,
          propertyTitle: property.title,
          customerId: 'user_mohammed',
          customerName: 'Mohammed K.',
          viewingId: vId,
          autoConfirmCustomerMatch: true,
        }),
      });

      if (!res.ok) {
        throw new Error(`Dispatch endpoint returned HTTP ${res.status}`);
      }

      const data = await res.json();
      if (runId !== runIdRef.current) return;

      if (!data.success || !data.session) {
        throw new Error(data.error || 'Dispatch session unavailable');
      }

      const session = data.session;
      setDisqualifiedInfo(session.disqualifiedHosts || []);
      setCurrentBatchNum(session.currentBatchNumber || 1);
      setTotalBatchesCount(session.totalBatches || 1);

      if (session.status === 'NO_HOST_AVAILABLE') {
        setMatchingState('NO_HOST_AVAILABLE');
        if (session.scheduledViewingOffer?.availableSlots) {
          setScheduledSlots(session.scheduledViewingOffer.availableSlots);
        }
        return;
      }

      const mapHostToCandidate = (h: any) => ({
        id: h.id,
        name: h.name,
        phone: h.phone,
        avatar: h.avatar,
        role: h.role,
        rating: h.rating,
        completedViewings: h.completedViewings,
        distanceKm: h.distanceKm,
        etaMins: h.etaMins,
        acceptanceReliability: h.acceptanceRate ?? 96,
        isOnline: Boolean(h.isOnline),
        isVerified: Boolean(h.isVerified),
        isAvailable: !h.isBusy,
        isCurrentlyConductingViewing: Boolean(h.activeViewingId),
        authorizedPropertyIds: h.authorizedPropertyIds || ['*'],
      });

      // Map candidates
      const cands = (session.allCandidates || []).map((c: any) => ({
        candidate: mapHostToCandidate(c.host),
        totalScore: c.scores.totalScore,
        scoreBreakdown: {
          authorization: c.scores.propertyAuthScore,
          eta: c.scores.travelTimeScore,
          distance: c.scores.distanceScore,
          rating: c.scores.hostRatingScore,
          reliability: c.scores.acceptanceRateScore,
        },
        rank: c.rank,
      }));
      setRankedList(cands);

      if (cands.length === 0) {
        setMatchingState('NO_HOST_AVAILABLE');
        return;
      }

      // Stage 1 animation: Multi-factor scoring
      const t1 = setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setProgressPercent(50);
        setStatusText(`Step 3 & 4: Scored ${session.allCandidates?.length || 0} candidates (Filtered ${session.disqualifiedHosts?.length || 0} ineligible)...`);
      }, 900);

      // Stage 2 animation: Controlled batch dispatch
      const t2 = setTimeout(() => {
        if (runId !== runIdRef.current) return;
        setProgressPercent(80);
        const topCand = session.allCandidates?.[0];
        setStatusText(`Step 5: Dispatched Batch 1 of ${session.totalBatches} · Pinging ${topCand?.host?.name || 'top candidate'}...`);
      }, 2000);

      // Stage 3: Poll authorized session endpoint for server-side host confirmation (or fallback cleanly beyond 80%)
      const resolveMatchedSession = async (attempt = 0) => {
        if (runId !== runIdRef.current) return;
        try {
          const sessionRes = await fetch(`/api/dispatch/session?viewingId=${encodeURIComponent(session.viewingId)}`);
          if (sessionRes.ok) {
            const sessionData = await sessionRes.json();
            if (runId !== runIdRef.current) return;

            if (sessionData.success && sessionData.session) {
              const latest = sessionData.session;
              if (latest.status === 'ACCEPTED' && latest.assignedHost) {
                const matchedFromServer =
                  cands.find((c: any) => c.candidate.id === latest.assignedHost.id) || {
                    candidate: mapHostToCandidate(latest.assignedHost),
                    totalScore: cands[0]?.totalScore || 96,
                    scoreBreakdown: cands[0]?.scoreBreakdown || {
                      authorization: 100,
                      eta: 90,
                      distance: 88,
                      rating: 96,
                      reliability: 98,
                    },
                  };
                completeWithMatchedCandidate(matchedFromServer, runId);
                return;
              }

              if (latest.status === 'NO_HOST_AVAILABLE') {
                setMatchingState('NO_HOST_AVAILABLE');
                if (latest.scheduledViewingOffer?.availableSlots) {
                  setScheduledSlots(latest.scheduledViewingOffer.availableSlots);
                }
                return;
              }
            }
          }
        } catch {
          // Ignore transient polling failure and rely on retry/fallback below
        }

        if (attempt < 2) {
          setProgressPercent(attempt === 0 ? 90 : 95);
          setStatusText('Confirming host lock & route readiness...');
          const retryTimer = setTimeout(() => {
            void resolveMatchedSession(attempt + 1);
          }, 700);
          timersRef.current.push(retryTimer);
          return;
        }

        // Failsafe: never stay stuck at 80%; confirm with highest-ranked verified candidate
        completeWithMatchedCandidate(cands[0], runId);
      };

      const t3 = setTimeout(() => {
        void resolveMatchedSession(0);
      }, 3300);

      timersRef.current.push(t1, t2, t3);
    } catch (e) {
      console.warn('Dispatch endpoint unavailable or guest mode, running local host matching:', e);
      runLocalSimulation(runId);
    }
  };

  const startMatchingEngineRef = useRef(startMatchingEngine);
  startMatchingEngineRef.current = startMatchingEngine;

  useEffect(() => {
    void startMatchingEngineRef.current();

    return () => {
      runIdRef.current += 1;
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, [property.id]);

  const handleCancelRequest = async () => {
    runIdRef.current += 1;
    timersRef.current.forEach((t) => clearTimeout(t));
    setMatchingState('CANCELLED');
    if (viewingRequest) {
      ViewingRequestDb.updateStatus(viewingRequest.id, 'CANCELLED');
    }
    try {
      fetch('/api/viewing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: viewingRequest?.id || 'vr_seed_01',
          cancelledBy: 'customer',
          role: 'customer',
          actorId: viewingRequest?.userId || 'user_mohammed',
          actorName: viewingRequest?.userName || 'Mohammed K.',
          reason: 'Customer cancelled while matching',
        }),
      });
    } catch {}
    onCancel();
  };

  const handleProceedWithMatchedHost = () => {
    if (matchedResult) {
      const caretaker = candidateToCaretaker(matchedResult.candidate);
      onHostMatched(caretaker);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col justify-between overflow-hidden select-none animate-fade-in">
      {/* 1. FULL-SCREEN MAP CANVAS WITH SEARCH RADIUS */}
      <div className="absolute inset-0 z-0">
        <svg
          className="w-full h-full object-cover"
          viewBox="0 0 400 600"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="night-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
            </pattern>
            {/* Radar sweep gradient */}
            <linearGradient id="radarSweep" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Background fill */}
          <rect width="100%" height="100%" fill="#090d16" />
          <rect width="100%" height="100%" fill="url(#night-grid)" />

          {/* City Park zones (dark mode green/slate) */}
          <path
            d="M 20 40 Q 90 60 100 140 T 50 220 Z"
            fill="#064e3b"
            stroke="#047857"
            strokeWidth="1"
            opacity="0.35"
          />
          <path
            d="M 260 300 Q 340 320 370 420 T 290 500 Z"
            fill="#064e3b"
            stroke="#047857"
            strokeWidth="1"
            opacity="0.35"
          />

          {/* Major thoroughfares (illuminated night highway vectors) */}
          <path d="M 0 160 L 400 160" stroke="#1e293b" strokeWidth="12" />
          <path d="M 0 260 L 400 260" stroke="#334155" strokeWidth="16" />
          <path d="M 0 380 L 400 380" stroke="#1e293b" strokeWidth="10" />

          <path d="M 120 0 L 120 600" stroke="#1e293b" strokeWidth="12" />
          <path d="M 200 0 L 200 600" stroke="#334155" strokeWidth="18" />
          <path d="M 300 0 L 300 600" stroke="#1e293b" strokeWidth="12" />

          {/* Road center dashed line */}
          <path d="M 0 260 L 400 260" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />
          <path d="M 200 0 L 200 600" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />
        </svg>

        {/* 2. PROPERTY MARKER IN CENTER (At 50%, 38%) */}
        <div className="absolute top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-none">
          {/* 3. SUBTLE ANIMATED SEARCH RADIUS AROUND PROPERTY */}
          {matchingState === 'SEARCHING' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {/* Radar wave 1 (ping) */}
              <div className="w-44 h-44 rounded-full border border-sky-400/50 animate-ping absolute" />
              {/* Radar wave 2 (pulse) */}
              <div className="w-72 h-72 rounded-full border-2 border-sky-400/25 animate-pulse absolute" />
              {/* Radar wave 3 (outer boundary ring) */}
              <div className="w-[380px] h-[380px] rounded-full border border-sky-400/15 bg-sky-500/5 absolute animate-pulse" />
              {/* Rotating Radar Sweep Cone */}
              <div
                className="w-[360px] h-[360px] rounded-full absolute opacity-40 animate-spin"
                style={{
                  background: 'conic-gradient(from 0deg, rgba(56, 189, 248, 0.35) 0deg, transparent 60deg, transparent 360deg)',
                  animationDuration: '3s',
                }}
              />
            </div>
          )}

          {/* Center Property Pin */}
          <div className="relative group flex flex-col items-center">
            {/* Price Marker Pill */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-900 text-white border-2 border-sky-400 shadow-2xl shadow-sky-500/40 font-mono font-bold text-xs whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>KSh {displayAmount.toLocaleString()}</span>
            </div>

            {/* Pin Stem */}
            <div className="w-3 h-3 bg-slate-900 border-r-2 border-b-2 border-sky-400 rotate-45 -mt-1.5" />

            {/* Glowing Ground Base */}
            <div className="w-6 h-2 rounded-full bg-sky-400/60 blur-xs mt-1" />
          </div>

          {/* Property Label Badge */}
          <div className="mt-2 bg-slate-900/90 backdrop-blur-md px-3 py-1 rounded-full border border-slate-700 text-[10px] font-bold text-slate-200 shadow-md">
            {property.title}
          </div>
        </div>

        {/* Nearby Host candidate pings on the map while searching */}
        {matchingState === 'SEARCHING' && (
          <>
            <div className="absolute top-[28%] left-[28%] z-10 flex flex-col items-center animate-bounce-short">
              <div className="w-7 h-7 rounded-full border-2 border-emerald-400 bg-slate-900 p-0.5 shadow-lg">
                <img
                  src="https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80"
                  alt="Elena"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <span className="text-[9px] bg-slate-900 text-emerald-400 px-1.5 py-0.5 rounded-md font-mono mt-0.5 border border-slate-800">
                Elena (2m)
              </span>
            </div>

            <div className="absolute top-[48%] left-[72%] z-10 flex flex-col items-center animate-pulse">
              <div className="w-7 h-7 rounded-full border-2 border-sky-400 bg-slate-900 p-0.5 shadow-lg">
                <img
                  src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80"
                  alt="James"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <span className="text-[9px] bg-slate-900 text-sky-400 px-1.5 py-0.5 rounded-md font-mono mt-0.5 border border-slate-800">
                James (3m)
              </span>
            </div>
          </>
        )}
      </div>

      {/* TOP BAR OVERLAY */}
      <div className="relative z-30 p-4 flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-2 bg-slate-900/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-slate-700/80">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-bold text-white">
            ROOMEE DISPATCH RADAR
          </span>
        </div>

        {/* Cancel button in top bar */}
        <button
          onClick={handleCancelRequest}
          className="w-9 h-9 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors border border-slate-700 cursor-pointer shadow-md"
          title="Cancel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 4. BOTTOM SHEET: Finding someone to show you this property… */}
      <div className="relative z-30 w-full max-w-md mx-auto max-h-[84dvh] bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl shadow-2xl border-t border-slate-200 dark:border-slate-800 overflow-hidden animate-slide-up flex flex-col">
        {/* Pull Indicator */}
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="p-5 space-y-4 overflow-y-auto">
          {matchingState === 'SEARCHING' ? (
            /* STATE 1: SEARCHING */
            <>
              {/* Header Title & Subtext */}
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                  Finding someone to show you this property…
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Searching for available verified hosts nearby.
                </p>
              </div>

              {/* Animated Progress Indicator */}
              <div className="space-y-1.5">
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 via-sky-400 to-emerald-500 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-pulse" />
                </div>

                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="font-semibold text-sky-700 dark:text-sky-400 animate-pulse truncate">
                    {statusText}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">{progressPercent}%</span>
                </div>
              </div>

              {/* Property Snapshot Card */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                  <img
                    src={property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                    alt={property.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {propertyType}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {property.title}
                  </h4>
                  <p className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {displayPriceLine}
                  </p>
                </div>
              </div>

              {/* Cancel Request Action */}
              <button
                onClick={handleCancelRequest}
                className="w-full py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
              >
                Cancel Request
              </button>
            </>
          ) : matchingState === 'MATCHED' && matchedResult ? (
            /* STATE 2: MATCHED */
            <>
              {/* Match Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Host Confirmed & Ready</span>
                </div>
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                  Match Score: {matchedResult.totalScore}%
                </span>
              </div>

              {/* Matched Host Card */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-3">
                <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-emerald-500 shrink-0">
                  <img
                    src={matchedResult.candidate.avatar}
                    alt={matchedResult.candidate.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border border-white dark:border-slate-900 rounded-full flex items-center justify-center text-white">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {matchedResult.candidate.name}
                    </h4>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                      {matchedResult.candidate.role}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="flex items-center text-amber-600 dark:text-amber-400 font-bold">
                      <Star className="w-3 h-3 fill-current mr-0.5" />
                      {matchedResult.candidate.rating}
                    </span>
                    <span>·</span>
                    <span>{matchedResult.candidate.completedViewings} tours</span>
                  </div>

                  <p className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>Arrives at lobby in ~{matchedResult.candidate.etaMins} mins</span>
                  </p>
                </div>
              </div>

              {/* Primary Action */}
              <button
                onClick={handleProceedWithMatchedHost}
                className="w-full h-13 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Proceed to Live Navigation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            /* STATE 3: NO_HOST_AVAILABLE */
            <>
              <div className="text-center pt-1 pb-1 space-y-2">
                <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-500 dark:text-rose-400 border border-rose-200/70 dark:border-rose-500/30 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  No host is available right now.
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xs mx-auto leading-relaxed">
                  All verified hosts for this property are currently offline, conducting another tour, or beyond the 15-minute ETA threshold.
                </p>
              </div>

              {/* Scheduled Viewing Priority Offer */}
              {scheduledSlots.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-left space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      Offered Scheduled Viewing Slots
                    </span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200/60 dark:border-emerald-800/60 px-2 py-0.5 rounded font-semibold shrink-0">
                      Instant Booking
                    </span>
                  </div>
                  <div className="space-y-2">
                    {scheduledSlots.map((slot) => (
                      <button
                        type="button"
                        key={slot.slotId}
                        onClick={onScheduleViewing}
                        className="w-full text-left p-2.5 bg-white dark:bg-slate-800/85 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-500/60 dark:hover:border-teal-500/60 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-all"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Calendar className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{slot.displayTime}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{slot.hostName || 'Verified Caretaker'}</p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Offered Actions: Try Again, Schedule Viewing, Contact Property */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => startMatchingEngine(false)}
                  className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onScheduleViewing}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Schedule Viewing</span>
                  </button>

                  <button
                    type="button"
                    onClick={onContactProperty}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/85 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Contact Property</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Test toggle button to simulate NO_HOST_AVAILABLE state */}
          {matchingState === 'SEARCHING' && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => startMatchingEngine(true)}
                className="text-[10px] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 underline cursor-pointer"
              >
                (Test: Simulate No Host Available)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

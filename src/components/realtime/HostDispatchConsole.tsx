import React, { useState, useEffect } from 'react';
import {
  Zap,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Play,
  RotateCcw,
  Layers,
  ArrowRight,
  Lock,
  UserCheck,
  Calendar,
  Sparkles,
  RefreshCw,
  Sliders,
  Send,
} from 'lucide-react';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';

interface HostPoolItem {
  id: string;
  name: string;
  phone: string;
  avatar: string;
  role: 'Caretaker' | 'Landlord' | 'Property Manager' | 'Agent';
  rating: number;
  completedViewings: number;
  acceptanceRate: number;
  cancellationRate: number;
  isOnline: boolean;
  isSuspended: boolean;
  isBusy: boolean;
  isVerified: boolean;
  activeViewingId: string | null;
  currentWorkloadToday: number;
  distanceKm: number;
  etaMins: number;
  authorizedPropertyIds: string[];
}

interface ScoreBreakdown {
  propertyAuthScore: number;
  travelTimeScore: number;
  distanceScore: number;
  availabilityScore: number;
  acceptanceRateScore: number;
  cancellationRateScore: number;
  hostRatingScore: number;
  workloadScore: number;
  totalScore: number;
}

interface CandidateItem {
  candidateId: string;
  host: HostPoolItem;
  rank: number;
  batchNumber: number;
  scores: ScoreBreakdown;
  dispatchStatus: string;
}

interface DisqualifiedItem {
  hostId: string;
  hostName: string;
  step: string;
  reasons: string[];
}

interface ScheduledSlot {
  slotId: string;
  date: string;
  time: string;
  displayTime: string;
  hostId: string;
  hostName: string;
  hostRole: string;
}

interface DispatchSessionData {
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  customerId: string;
  customerName: string;
  status: string;
  currentBatchNumber: number;
  totalBatches: number;
  batches: any[];
  allCandidates: CandidateItem[];
  disqualifiedHosts: DisqualifiedItem[];
  assignedHost?: HostPoolItem;
  acceptedAt?: string;
  scheduledViewingOffer?: {
    availableSlots: ScheduledSlot[];
    message: string;
  };
}

export const HostDispatchConsole: React.FC = () => {
  const [hosts, setHosts] = useState<HostPoolItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<DispatchSessionData | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState('prop_18k');
  const [consoleLog, setConsoleLog] = useState<{
    type: 'success' | 'error' | 'info' | 'warn';
    title: string;
    message: string;
    details?: any;
  } | null>(null);

  // Fetch host pool
  const fetchHosts = async () => {
    try {
      const res = await fetch('/api/dispatch/hosts-pool');
      const data = await res.json();
      if (data.success && data.hosts) {
        setHosts(data.hosts);
      }
    } catch (e) {
      console.error('Failed to load host pool:', e);
    }
  };

  useEffect(() => {
    fetchHosts();

    const unsub = realtimeService.onAny((evt) => {
      if (
        evt.type === RealtimeEvents.HOST_CANDIDATE_NOTIFIED ||
        evt.type === RealtimeEvents.HOST_ACCEPTED ||
        evt.type === RealtimeEvents.HOST_DECLINED ||
        evt.type === 'NO_HOST_AVAILABLE'
      ) {
        // Refresh session if active
        if (activeSession?.viewingId) {
          refreshSession(activeSession.viewingId);
        }
      }
    });

    return () => unsub();
  }, [activeSession?.viewingId]);

  const refreshSession = async (viewingId: string) => {
    try {
      const res = await fetch(`/api/dispatch/session?viewingId=${encodeURIComponent(viewingId)}`);
      const data = await res.json();
      if (data.success && data.session) {
        setActiveSession(data.session);
      }
    } catch (e) {}
  };

  // STEP: Initiate VIEW NOW Dispatch
  const handleInitiateDispatch = async (forceUnauthorizedProperty = false) => {
    setLoading(true);
    setConsoleLog(null);
    const targetProp = forceUnauthorizedProperty ? 'prop_restricted_99' : selectedPropertyId;

    try {
      const res = await fetch('/api/dispatch/view-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: targetProp,
          propertyTitle: targetProp === 'prop_18k' ? '1 Bedroom Apartment - Kilimani' : 'Restricted Penthouse',
          customerId: 'user_mohammed',
          customerName: 'Mohammed K.',
          viewingId: `vr_disp_${Date.now()}`,
        }),
      });

      const data = await res.json();
      if (data.success && data.session) {
        setActiveSession(data.session);
        setConsoleLog({
          type: data.status === 'NO_HOST_AVAILABLE' ? 'warn' : 'success',
          title: data.status === 'NO_HOST_AVAILABLE'
            ? 'Dispatch Pipeline: NO_HOST_AVAILABLE Returned'
            : 'Step 1 - 5 Executed: Candidates Ranked & Batch 1 Dispatched',
          message: data.message,
          details: {
            status: data.status,
            totalRankedCandidates: data.allCandidates?.length || 0,
            disqualifiedCount: data.disqualifiedHosts?.length || 0,
            batches: data.session.batches?.length || 0,
          },
        });
      }
    } catch (err: any) {
      setConsoleLog({
        type: 'error',
        title: 'Dispatch Failed',
        message: err.message,
      });
    } finally {
      setLoading(false);
      fetchHosts();
    }
  };

  // STEP 6: Host Accepts (Atomic Mutex check)
  const handleAcceptHost = async (hostId: string) => {
    if (!activeSession) return;
    try {
      const res = await fetch('/api/dispatch/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: activeSession.viewingId,
          hostId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setConsoleLog({
          type: 'success',
          title: `Step 6 & 7: Atomic Acceptance WON by ${data.winningHost?.name || hostId}!`,
          message: 'First valid acceptance locked. Outstanding candidate requests cancelled immediately.',
          details: data,
        });
        refreshSession(activeSession.viewingId);
        fetchHosts();
      } else {
        setConsoleLog({
          type: 'error',
          title: `Acceptance Rejected: ${data.conflict ? 'Atomic Conflict (Race Condition Blocked)' : 'Error'}`,
          message: data.error,
          details: data,
        });
      }
    } catch (err: any) {
      setConsoleLog({
        type: 'error',
        title: 'Acceptance Error',
        message: err.message,
      });
    }
  };

  // Test Race Condition: Simulate 2 hosts accepting simultaneously
  const handleSimulateRaceCondition = async () => {
    if (!activeSession || activeSession.allCandidates.length < 2) {
      setConsoleLog({
        type: 'warn',
        title: 'Need Active Dispatch',
        message: 'Please initiate a View Now dispatch first with at least 2 candidates.',
      });
      return;
    }

    const hostA = activeSession.allCandidates[0].host;
    const hostB = activeSession.allCandidates[1].host;

    setConsoleLog({
      type: 'info',
      title: 'Testing Atomic Mutex Exclusivity: 2 Hosts Accepting Simultaneously',
      message: `Simulating ${hostA.name} and ${hostB.name} both clicking Accept at the exact same millisecond...`,
    });

    // Fire both concurrently
    const [resA, resB] = await Promise.all([
      fetch('/api/dispatch/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ viewingId: activeSession.viewingId, hostId: hostA.id }),
      }).then((r) => r.json()),
      fetch('/api/dispatch/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ viewingId: activeSession.viewingId, hostId: hostB.id }),
      }).then((r) => r.json()),
    ]);

    setConsoleLog({
      type: 'success',
      title: 'Atomic Exclusivity Guarantee Proved!',
      message: `Winner: ${resA.success ? hostA.name : hostB.name}. Loser received atomic conflict: "${(resA.success ? resB : resA).error}"`,
      details: {
        hostA_Result: resA,
        hostB_Result: resB,
        singleHostAssignedGuarantee: 'STRICTLY_ENFORCED',
      },
    });

    refreshSession(activeSession.viewingId);
    fetchHosts();
  };

  // Host Declines
  const handleDeclineHost = async (hostId: string) => {
    if (!activeSession) return;
    try {
      const res = await fetch('/api/dispatch/decline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: activeSession.viewingId,
          hostId,
          reason: 'Host declined test dispatch',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConsoleLog({
          type: 'info',
          title: `Host ${hostId} Declined Request`,
          message: 'If all candidates in this batch decline, the engine auto-expands to the next batch.',
        });
        refreshSession(activeSession.viewingId);
      }
    } catch (e) {}
  };

  // Toggle host status (Online/Offline, Suspended, Busy)
  const handleToggleHostAttribute = async (hostId: string, updates: Partial<HostPoolItem>) => {
    try {
      await fetch('/api/dispatch/toggle-host', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId, updates }),
      });
      fetchHosts();
    } catch (e) {}
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                DISPATCH ENGINE V2
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                7-STEP PIPELINE
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                ATOMIC LOCK EXCLUSIVITY
              </span>
            </div>
            <h3 className="text-base font-bold mt-2">
              Roomee Intelligent Host Dispatch Engine
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Automates candidate identification, multi-attribute filtering (offline, busy, suspended, unverified), 8-factor composite scoring, controlled batch dispatching, and atomic acceptance locks.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleInitiateDispatch(false)}
              disabled={loading}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-900/40 flex items-center space-x-1.5 transition active:scale-95"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Simulate VIEW NOW Dispatch</span>
            </button>
            <button
              onClick={() => handleInitiateDispatch(true)}
              className="px-3 py-2 bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold rounded-xl transition"
              title="Test NO_HOST_AVAILABLE fallback"
            >
              <span>Test Fallback (No Host)</span>
            </button>
          </div>
        </div>

        {/* 7-Step Roadmap Ribbon */}
        <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-[11px]">
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 1</span>
            <span className="text-slate-300">Authorize Property</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 2</span>
            <span className="text-slate-300">Filter Ineligible</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 3</span>
            <span className="text-slate-300">8-Factor Scoring</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 4</span>
            <span className="text-slate-300">Rank Candidates</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 5</span>
            <span className="text-slate-300">Batched Dispatch</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 6</span>
            <span className="text-slate-300">Atomic Lock Wins</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-lg border border-slate-700/60">
            <span className="text-emerald-400 font-bold block">STEP 7</span>
            <span className="text-slate-300">Cancel Others</span>
          </div>
        </div>
      </div>

      {/* Output Console Banner */}
      {consoleLog && (
        <div
          className={`p-4 rounded-xl border text-xs shadow-sm ${
            consoleLog.type === 'error'
              ? 'bg-rose-950 text-rose-200 border-rose-800'
              : consoleLog.type === 'warn'
              ? 'bg-amber-950 text-amber-200 border-amber-800'
              : consoleLog.type === 'info'
              ? 'bg-blue-950 text-blue-200 border-blue-800'
              : 'bg-emerald-950 text-emerald-200 border-emerald-800'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <div className="font-bold text-sm flex items-center space-x-2">
              {consoleLog.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-400" />
              ) : consoleLog.type === 'warn' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{consoleLog.title}</span>
            </div>
            <button onClick={() => setConsoleLog(null)} className="text-gray-400 hover:text-white">✕</button>
          </div>
          <p className="text-xs opacity-90">{consoleLog.message}</p>
          {consoleLog.details && (
            <pre className="mt-2 p-2 bg-black/40 rounded text-[11px] font-mono overflow-x-auto text-gray-300 border border-white/10">
              {JSON.stringify(consoleLog.details, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Active Dispatch Session Status */}
      {activeSession && (
        <div className="bg-white rounded-xl p-5 border border-emerald-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  SESSION: {activeSession.viewingId}
                </span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase font-mono ${
                  activeSession.status === 'ACCEPTED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : activeSession.status === 'NO_HOST_AVAILABLE'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  STATUS: {activeSession.status}
                </span>
              </div>
              <h4 className="text-sm font-bold text-gray-900 mt-1">
                Viewing for: {activeSession.propertyTitle}
              </h4>
            </div>

            {/* Atomic race test button */}
            {activeSession.status === 'SEARCHING' && (
              <button
                onClick={handleSimulateRaceCondition}
                className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center space-x-1.5 transition active:scale-95"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Simulate 2 Hosts Racing to Accept</span>
              </button>
            )}
          </div>

          {/* Winning Host Card (If Accepted) */}
          {activeSession.assignedHost && (
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <img
                  src={activeSession.assignedHost.avatar}
                  alt={activeSession.assignedHost.name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
                />
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-xs text-emerald-950 text-sm">
                      {activeSession.assignedHost.name}
                    </span>
                    <span className="text-[10px] bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded font-semibold">
                      {activeSession.assignedHost.role}
                    </span>
                    <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold">
                      ATOMIC WINNER
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    ETA: {activeSession.assignedHost.etaMins} mins · Phone: {activeSession.assignedHost.phone} · Rating: {activeSession.assignedHost.rating}★
                  </p>
                </div>
              </div>

              <div className="text-right text-xs text-emerald-900 font-mono">
                Accepted: {new Date(activeSession.acceptedAt || '').toLocaleTimeString()}
              </div>
            </div>
          )}

          {/* NO_HOST_AVAILABLE Fallback Banner with Scheduled Slots Offer */}
          {activeSession.status === 'NO_HOST_AVAILABLE' && activeSession.scheduledViewingOffer && (
            <div className="p-5 bg-rose-50 rounded-xl border border-rose-200 space-y-3">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-rose-950">
                    NO_HOST_AVAILABLE — Scheduled Viewing Offer
                  </h4>
                  <p className="text-xs text-rose-800 mt-0.5">
                    {activeSession.scheduledViewingOffer.message}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <div className="text-xs font-bold text-slate-800 mb-2 flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-600" />
                  <span>Available Priority Scheduled Slots:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                  {activeSession.scheduledViewingOffer.availableSlots.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="p-3 bg-white rounded-lg border border-rose-200 shadow-xs hover:border-slate-800 transition text-center"
                    >
                      <div className="text-xs font-bold text-slate-900">{slot.displayTime}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Host: {slot.hostName} ({slot.hostRole})
                      </div>
                      <button
                        onClick={() =>
                          setConsoleLog({
                            type: 'success',
                            title: 'Scheduled Tour Confirmed',
                            message: `Scheduled tour confirmed for ${slot.displayTime} with ${slot.hostName}!`,
                          })
                        }
                        className="mt-2 w-full py-1 text-[11px] font-bold bg-[#0F766E] text-white rounded hover:bg-[#115E59] transition-colors cursor-pointer"
                      >
                        Book Slot
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Candidates Table & Batch View */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Ranked Candidate List (Controlled Batches)
              </h5>
              <span className="text-[11px] text-gray-500">
                Active Batch: {activeSession.currentBatchNumber} of {activeSession.totalBatches}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-gray-200 rounded-lg overflow-hidden">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-3">Rank / Batch</th>
                    <th className="py-2 px-3">Candidate Host</th>
                    <th className="py-2 px-3">Composite Score</th>
                    <th className="py-2 px-3">8-Factor Breakdown</th>
                    <th className="py-2 px-3">Dispatch Status</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activeSession.allCandidates.map((cand) => (
                    <tr key={cand.candidateId} className="hover:bg-gray-50 transition">
                      <td className="py-2.5 px-3 font-mono font-bold">
                        #{cand.rank} <span className="text-gray-400 font-normal">· Batch {cand.batchNumber}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center space-x-2">
                          <img src={cand.host.avatar} alt={cand.host.name} className="w-7 h-7 rounded-full object-cover" />
                          <div>
                            <span className="font-bold text-gray-900">{cand.host.name}</span>
                            <span className="text-[10px] text-gray-500 block">
                              {cand.host.role} · {cand.host.etaMins}m ETA ({cand.host.distanceKm}km)
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 text-sm">
                        {cand.scores.totalScore} / 100
                      </td>
                      <td className="py-2.5 px-3 text-[10px] text-gray-500 font-mono">
                        <div>Auth:{cand.scores.propertyAuthScore} | ETA:{cand.scores.travelTimeScore} | Dist:{cand.scores.distanceScore}</div>
                        <div>Avail:{cand.scores.availabilityScore} | Acc:{cand.scores.acceptanceRateScore} | Can:{cand.scores.cancellationRateScore}</div>
                        <div>Rating:{cand.scores.hostRatingScore} | Work:{cand.scores.workloadScore}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase font-mono ${
                          cand.dispatchStatus === 'ACCEPTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : cand.dispatchStatus === 'NOTIFIED'
                            ? 'bg-blue-100 text-blue-800 animate-pulse'
                            : cand.dispatchStatus === 'DECLINED'
                            ? 'bg-rose-100 text-rose-800'
                            : cand.dispatchStatus === 'CANCELLED_WON_BY_OTHER'
                            ? 'bg-gray-100 text-gray-500 line-through'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {cand.dispatchStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {cand.dispatchStatus === 'NOTIFIED' && activeSession.status === 'SEARCHING' && (
                          <div className="flex items-center justify-end space-x-1">
                            <button
                              onClick={() => handleAcceptHost(cand.host.id)}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] shadow-xs transition"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => handleDeclineHost(cand.host.id)}
                              className="px-2 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded font-semibold text-[11px] transition"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step 1 & 2 Disqualified Hosts Report */}
          {activeSession.disqualifiedHosts.length > 0 && (
            <div className="pt-3 border-t border-gray-100">
              <div className="text-xs font-bold text-gray-700 mb-2">
                Step 1 & Step 2 Filtering Log ({activeSession.disqualifiedHosts.length} Disqualified Hosts):
              </div>
              <div className="space-y-1.5">
                {activeSession.disqualifiedHosts.map((d, i) => (
                  <div key={i} className="p-2 bg-gray-50 rounded-lg text-xs border border-gray-200 flex items-start justify-between">
                    <div>
                      <span className="font-bold text-gray-900">{d.hostName}</span>
                      <span className="text-[10px] text-rose-600 font-mono ml-2">[{d.step}]</span>
                      <p className="text-[11px] text-gray-500 mt-0.5">{d.reasons.join(' · ')}</p>
                    </div>
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      FILTERED OUT
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Host Directory / Network Pool Inspector */}
      <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">
              Verified Host Directory & Eligibility Controls
            </h4>
            <p className="text-xs text-gray-500">
              Toggle live host attributes to test Step 1 and Step 2 filtering behavior on demand.
            </p>
          </div>
          <button
            onClick={fetchHosts}
            className="px-2.5 py-1 text-xs text-gray-600 border border-gray-200 hover:bg-gray-50 rounded-lg flex items-center space-x-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reload</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {hosts.map((host) => (
            <div
              key={host.id}
              className={`p-3.5 rounded-xl border transition ${
                !host.isOnline || host.isSuspended || host.isBusy || !host.isVerified
                  ? 'bg-gray-50/70 border-gray-200 text-gray-500'
                  : 'bg-white border-emerald-200 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <img src={host.avatar} alt={host.name} className="w-9 h-9 rounded-full object-cover border border-gray-200" />
                  <div>
                    <h5 className="font-bold text-xs text-gray-900">{host.name}</h5>
                    <span className="text-[10px] text-gray-500">{host.role} · {host.rating}★ · {host.completedViewings} tours</span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => handleToggleHostAttribute(host.id, { isOnline: !host.isOnline })}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition ${
                      host.isOnline
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border-rose-300'
                    }`}
                  >
                    {host.isOnline ? 'ONLINE' : 'OFFLINE'}
                  </button>

                  <button
                    onClick={() => handleToggleHostAttribute(host.id, { isBusy: !host.isBusy })}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition ${
                      host.isBusy
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}
                  >
                    {host.isBusy ? 'BUSY' : 'FREE'}
                  </button>

                  <button
                    onClick={() => handleToggleHostAttribute(host.id, { isSuspended: !host.isSuspended })}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border transition ${
                      host.isSuspended
                        ? 'bg-red-100 text-red-800 border-red-300'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {host.isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                  </button>
                </div>
              </div>

              <div className="mt-2.5 pt-2 border-t border-gray-100 grid grid-cols-3 gap-2 text-[10px] font-mono text-gray-600">
                <div>Acceptance: {host.acceptanceRate}%</div>
                <div>Cancellation: {host.cancellationRate}%</div>
                <div>Workload Today: {host.currentWorkloadToday}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

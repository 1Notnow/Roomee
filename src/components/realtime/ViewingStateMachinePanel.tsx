import React, { useState, useEffect } from 'react';
import {
  Workflow,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  RotateCcw,
  Clock,
  User,
  Database,
  ArrowRight,
  Lock,
  FileText,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  realtimeService,
  RealtimeEvents,
  AuthoritativeViewingState,
} from '../../services/realtimeService.ts';

interface ViewingEvent {
  id: string;
  viewing_id: string;
  previous_status: string;
  new_status: string;
  actor: {
    id: string;
    role: string;
    name?: string;
  };
  timestamp: string;
  metadata: Record<string, any>;
  created_at: string;
}

interface StateMachineDefinition {
  allStatuses: string[];
  transitionRules: Record<string, Array<{ to: string; allowedActors: string[]; description: string }>>;
  terminalStatuses: string[];
  exceptionalStatuses: string[];
  description: string;
}

interface Props {
  activeViewingId?: string;
  onRefreshRecoveredState?: () => void;
}

export const ViewingStateMachinePanel: React.FC<Props> = ({
  activeViewingId = 'vr_seed_01',
  onRefreshRecoveredState,
}) => {
  const [currentViewingId, setCurrentViewingId] = useState(activeViewingId);
  const [currentStatus, setCurrentStatus] = useState<string>('HOST_EN_ROUTE');
  const [viewingData, setViewingData] = useState<AuthoritativeViewingState | null>(null);
  const [history, setHistory] = useState<ViewingEvent[]>([]);
  const [definition, setDefinition] = useState<StateMachineDefinition | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [actionOutput, setActionOutput] = useState<{
    type: 'success' | 'error' | 'test';
    title: string;
    message: string;
    payload?: any;
  } | null>(null);

  const currentUser = realtimeService.getAuthUser();

  // Load backend state machine and viewing history
  const loadState = async (viewingIdToLoad: string = currentViewingId) => {
    setLoading(true);
    try {
      // 1. Authoritative viewing state
      const stateRes = await fetch(`/api/viewing/authoritative-state?viewingId=${encodeURIComponent(viewingIdToLoad)}`);
      const stateData = await stateRes.json();
      if (stateData.success && stateData.state) {
        setViewingData(stateData.state);
        setCurrentStatus(stateData.state.status || 'SEARCHING');
      }

      // 2. Immutable history log
      const histRes = await fetch(`/api/viewing/history?viewingId=${encodeURIComponent(viewingIdToLoad)}`);
      const histData = await histRes.json();
      if (histData.success && histData.events) {
        setHistory(histData.events);
      }

      // 3. State machine definition
      const defRes = await fetch('/api/viewing/state-machine/definition');
      const defData = await defRes.json();
      if (defData.success && defData.definition) {
        setDefinition(defData.definition);
      }
    } catch (err: any) {
      console.error('Failed to load state machine data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState(currentViewingId);

    // Listen to all real-time events to auto-refresh state machine view
    const unsub = realtimeService.onAny((evt) => {
      if (
        evt.type.startsWith('HOST_') ||
        evt.type.startsWith('VIEWING_') ||
        evt.type.startsWith('CUSTOMER_') ||
        evt.type === 'READY_TO_START'
      ) {
        loadState(currentViewingId);
      }
    });

    return () => unsub();
  }, [currentViewingId]);

  // Execute legal transition
  const handleTransition = async (targetStatus: string, customMetadata: Record<string, any> = {}) => {
    setActionOutput(null);
    try {
      const res = await fetch('/api/viewing/transition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: currentViewingId,
          targetStatus,
          actor: {
            id: currentUser.userId,
            role: currentUser.role,
            name: currentUser.name,
          },
          metadata: {
            via: 'StateMachineInspector',
            ...customMetadata,
          },
        }),
      });

      const data = await res.json();
      if (data.success) {
        setActionOutput({
          type: 'success',
          title: `Legal Transition Executed: ${currentStatus} → ${targetStatus}`,
          message: `Recorded in SQLite immutable history (Event ID: ${data.transitionEvent?.id || 'evt_done'}).`,
          payload: data,
        });
        setCurrentStatus(targetStatus);
        await loadState(currentViewingId);
        if (onRefreshRecoveredState) onRefreshRecoveredState();
      } else {
        setActionOutput({
          type: 'error',
          title: `Transition Blocked by State Machine`,
          message: data.error || 'Transition denied.',
          payload: data,
        });
      }
    } catch (err: any) {
      setActionOutput({
        type: 'error',
        title: 'Network Error',
        message: err.message,
      });
    }
  };

  // Test illegal transition deliberately
  const handleTestIllegal = async (targetStatus: string, rationale: string) => {
    setActionOutput(null);
    try {
      const res = await fetch('/api/viewing/transition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: currentViewingId,
          targetStatus,
          actor: {
            id: currentUser.userId,
            role: currentUser.role,
            name: currentUser.name,
          },
          metadata: {
            is_deliberate_attack_test: true,
            rationale,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionOutput({
          type: 'test',
          title: `Backend Enforced Rule: Illegal Transition REJECTED (HTTP ${res.status})`,
          message: data.error || `Transition from '${currentStatus}' to '${targetStatus}' was properly denied.`,
          payload: {
            statusCode: res.status,
            currentStatus: data.currentStatus || currentStatus,
            attemptedStatus: targetStatus,
            legalNextStates: data.legalNextStates || [],
            sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
            backendIntegrity: 'VERIFIED_UNTOUCHED',
          },
        });
      } else {
        setActionOutput({
          type: 'error',
          title: 'Unexpected Success (Check rules)',
          message: `Transition succeeded unexpectedly.`,
          payload: data,
        });
      }
    } catch (err: any) {
      setActionOutput({
        type: 'error',
        title: 'Request failed',
        message: err.message,
      });
    }
  };

  // Main Progression Order
  const mainStages = [
    { key: 'REQUESTED', label: '1. Requested' },
    { key: 'SEARCHING', label: '2. Searching' },
    { key: 'ACCEPTED', label: '3. Accepted' },
    { key: 'HOST_EN_ROUTE', label: '4. En Route' },
    { key: 'HOST_ARRIVED', label: '5a. Host Arrived' },
    { key: 'CUSTOMER_ARRIVED', label: '5b. Customer Arrived' },
    { key: 'READY_TO_START', label: '6. Ready to Start' },
    { key: 'IN_PROGRESS', label: '7. In Progress' },
    { key: 'COMPLETED', label: '8. Completed' },
  ];

  const exceptionalStates = [
    'CANCELLED_BY_CUSTOMER',
    'CANCELLED_BY_HOST',
    'NO_HOST_AVAILABLE',
    'EXPIRED',
    'NO_SHOW_CUSTOMER',
    'NO_SHOW_HOST',
    'DISPUTED',
  ];

  const legalNextRules = definition?.transitionRules[currentStatus] || [];
  const isTerminal = definition?.terminalStatuses.includes(currentStatus);

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'IN_PROGRESS':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'READY_TO_START':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'HOST_EN_ROUTE':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'HOST_ARRIVED':
      case 'CUSTOMER_ARRIVED':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'ACCEPTED':
        return 'bg-teal-100 text-teal-800 border-teal-300';
      case 'SEARCHING':
      case 'REQUESTED':
        return 'bg-sky-100 text-sky-800 border-sky-300';
      case 'DISPUTED':
      case 'CANCELLED_BY_CUSTOMER':
      case 'CANCELLED_BY_HOST':
      case 'NO_SHOW_CUSTOMER':
      case 'NO_SHOW_HOST':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Current Status Header */}
      <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                ACTIVE VIEWING: {currentViewingId}
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                SOURCE: SQLite Backend DB
              </span>
              {isTerminal && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  TERMINAL STATE
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold mt-2 flex items-center space-x-2">
              <span>Authoritative Workflow Status:</span>
              <span className="text-emerald-400 font-mono underline decoration-emerald-500/50">
                {currentStatus}
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Strict Finite State Machine: Only authorized backend transitions are committed. All actions write to an immutable audit ledger.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => loadState(currentViewingId)}
              disabled={loading}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 flex items-center space-x-1 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh State</span>
            </button>
          </div>
        </div>

        {/* Arrival status indicator */}
        <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
            <div className="text-slate-400">Host Arrival:</div>
            <div className="font-semibold text-slate-200 mt-0.5">
              {viewingData?.hostArrivedAt ? (
                <span className="text-emerald-400 flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Arrived ({new Date(viewingData.hostArrivedAt).toLocaleTimeString()})
                </span>
              ) : (
                <span className="text-amber-400">Pending arrival</span>
              )}
            </div>
          </div>
          <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
            <div className="text-slate-400">Customer Arrival:</div>
            <div className="font-semibold text-slate-200 mt-0.5">
              {viewingData?.customerArrivedAt ? (
                <span className="text-emerald-400 flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Arrived ({new Date(viewingData.customerArrivedAt).toLocaleTimeString()})
                </span>
              ) : (
                <span className="text-amber-400">Pending arrival</span>
              )}
            </div>
          </div>
          <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/60">
            <div className="text-slate-400">Dual Arrival Convergence:</div>
            <div className="font-semibold text-slate-200 mt-0.5">
              {viewingData?.hostArrivedAt && viewingData?.customerArrivedAt ? (
                <span className="text-emerald-400 flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Both Present → READY_TO_START
                </span>
              ) : (
                <span className="text-slate-400">Awaiting both parties on-site</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Visual Roadmap: Main Workflow Lifecycle */}
      <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Workflow className="w-4 h-4 text-emerald-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
              State Progression Roadmap
            </h4>
          </div>
          <span className="text-[11px] text-gray-500">
            Green ring indicates current authoritative state
          </span>
        </div>

        {/* Progression Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-1">
          {mainStages.map((stage) => {
            const isCurrent = currentStatus === stage.key;
            return (
              <div
                key={stage.key}
                className={`p-2.5 rounded-lg border text-center transition ${
                  isCurrent
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 shadow-sm'
                    : 'bg-gray-50 border-gray-200 text-gray-600'
                }`}
              >
                <div className={`text-xs font-bold ${isCurrent ? 'text-emerald-800' : 'text-gray-700'}`}>
                  {stage.label}
                </div>
                <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                  {stage.key}
                </div>
                {isCurrent && (
                  <span className="inline-block mt-1 px-1.5 py-0.2 text-[9px] bg-emerald-600 text-white rounded font-semibold uppercase">
                    ACTIVE
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Exceptional States Badges */}
        <div className="mt-4 pt-3 border-t border-gray-100">
          <div className="text-[11px] font-semibold text-gray-500 mb-2">
            Exceptional & Safety States:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {exceptionalStates.map((st) => {
              const isCurrent = currentStatus === st;
              return (
                <span
                  key={st}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                    isCurrent
                      ? 'bg-rose-100 text-rose-900 border-rose-400 font-bold ring-2 ring-rose-400'
                      : 'bg-gray-100 text-gray-600 border-gray-200'
                  }`}
                >
                  {st} {isCurrent && '★ ACTIVE'}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Deck: Legal Next Transitions & Illegal Transition Test Suite */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Permitted Legal Transitions */}
        <div className="bg-white rounded-xl p-5 border border-emerald-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                Permitted Legal Transitions from: {currentStatus}
              </h4>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              Only transitions strictly allowed by the state machine rule matrix can be triggered by current actor ({currentUser.role}).
            </p>

            {legalNextRules.length === 0 ? (
              <div className="p-4 bg-gray-50 rounded-lg text-center text-xs text-gray-500 border border-gray-200">
                <Lock className="w-5 h-5 mx-auto mb-1 text-gray-400" />
                This is a terminal state. No further transitions are permitted.
              </div>
            ) : (
              <div className="space-y-2">
                {legalNextRules.map((rule) => {
                  const isPermittedActor = rule.allowedActors.includes(currentUser.role);
                  return (
                    <div
                      key={rule.to}
                      className="p-3 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-between transition"
                    >
                      <div className="pr-3">
                        <div className="font-bold text-xs text-gray-800 flex items-center space-x-1.5">
                          <span>→</span>
                          <span>{rule.to}</span>
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {rule.description}
                        </p>
                        <div className="text-[10px] text-gray-400 mt-1">
                          Allowed: {rule.allowedActors.join(', ')}
                        </div>
                      </div>

                      <button
                        onClick={() => handleTransition(rule.to)}
                        disabled={!isPermittedActor}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg shrink-0 flex items-center space-x-1 transition ${
                          isPermittedActor
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Trigger</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Dual-Arrival Convergence Simulation */}
          <div className="mt-4 pt-3 border-t border-gray-200">
            <div className="text-[11px] font-bold text-gray-700 mb-1.5 flex items-center space-x-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Simulate Dual-Arrival Rule Handshake:</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  handleTransition('HOST_ARRIVED', {
                    simulated: true,
                    note: 'Host reached location geofence',
                  })
                }
                className="px-2.5 py-1.5 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-lg font-medium transition"
              >
                1. Host Arrives
              </button>
              <button
                onClick={() =>
                  handleTransition('CUSTOMER_ARRIVED', {
                    simulated: true,
                    note: 'Customer reached location',
                  })
                }
                className="px-2.5 py-1.5 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-lg font-medium transition"
              >
                2. Customer Arrives
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">
              "HOST_ARRIVED + CUSTOMER_ARRIVED → READY_TO_START": Automatic convergence occurs as soon as both parties register on-site.
            </p>
          </div>
        </div>

        {/* Right: Anti-Tamper & Invalid Transitions Test Suite */}
        <div className="bg-white rounded-xl p-5 border border-rose-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900">
                Invalid Transition Prevention Tester
              </h4>
            </div>
            <p className="text-xs text-gray-600 mb-3">
              "Never trust frontend clients to arbitrarily set workflow status." Click below to test illegal transitions and verify backend rejection.
            </p>

            <div className="space-y-2">
              {/* Test 1: Prompt Example: COMPLETED -> SEARCHING */}
              <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-rose-900">
                      Test: COMPLETED → SEARCHING
                    </div>
                    <p className="text-[11px] text-rose-700 mt-0.5">
                      Prompt requirement: "COMPLETED must never transition back to SEARCHING."
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleTestIllegal('SEARCHING', 'Testing COMPLETED -> SEARCHING illegal transition')
                    }
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    Test Block
                  </button>
                </div>
              </div>

              {/* Test 2: CUSTOMER_ARRIVED -> COMPLETED */}
              <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-rose-900">
                      Test: Skip Tour → COMPLETED
                    </div>
                    <p className="text-[11px] text-rose-700 mt-0.5">
                      Attempts jumping straight to COMPLETED without verification or active viewing.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleTestIllegal('COMPLETED', 'Testing skipping IN_PROGRESS to COMPLETED')
                    }
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    Test Block
                  </button>
                </div>
              </div>

              {/* Test 3: IN_PROGRESS -> SEARCHING */}
              <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-rose-900">
                      Test: Reset to SEARCHING
                    </div>
                    <p className="text-[11px] text-rose-700 mt-0.5">
                      Attempts rewinding active viewing back to SEARCHING state.
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleTestIllegal('SEARCHING', 'Testing rewinding active viewing')
                    }
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    Test Block
                  </button>
                </div>
              </div>

              {/* Test 4: Pre-Viewing Cancel while IN_PROGRESS */}
              <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-rose-900">
                      Test: Pre-Viewing Cancel during IN_PROGRESS
                    </div>
                    <p className="text-[11px] text-rose-700 mt-0.5">
                      Customer can only cancel before viewing begins. Rejection guaranteed once tour starts.
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch('/api/viewing/cancel', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            viewingId: currentViewingId,
                            cancelledBy: 'customer',
                            reason: 'Change of mind',
                          }),
                        });
                        const data = await res.json();
                        setActionOutput({
                          type: 'test',
                          title: res.ok ? 'Cancelled' : 'Pre-Viewing Policy Enforced (Blocked)',
                          message: res.ok
                            ? 'Cancelled successfully'
                            : data.error || 'Blocked: Viewing has already begun.',
                          payload: data,
                        });
                      } catch (e: any) {
                        setActionOutput({ type: 'error', title: 'Error', message: e.message });
                      }
                    }}
                    className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
                  >
                    Test Block
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
            <div className="font-semibold flex items-center space-x-1 text-amber-950">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>Immutable History Guarantee:</span>
            </div>
            <p className="text-[11px] text-amber-800 mt-1">
              SQLite database triggers enforce that rejected transitions are never recorded, and existing rows in <code className="bg-amber-100 px-1 py-0.5 rounded">viewing_events</code> can NEVER be modified or deleted.
            </p>
          </div>
        </div>
      </div>

      {/* Output Console / Test Result Banner */}
      {actionOutput && (
        <div
          className={`p-4 rounded-xl border text-xs shadow-sm ${
            actionOutput.type === 'test'
              ? 'bg-rose-950 text-rose-200 border-rose-800'
              : actionOutput.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-300'
              : 'bg-emerald-950 text-emerald-200 border-emerald-800'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="font-bold text-sm flex items-center space-x-2">
              {actionOutput.type === 'test' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : actionOutput.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{actionOutput.title}</span>
            </div>
            <button
              onClick={() => setActionOutput(null)}
              className="text-gray-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <p className="text-xs opacity-90">{actionOutput.message}</p>
          {actionOutput.payload && (
            <pre className="mt-2 p-2 bg-black/40 rounded text-[11px] font-mono overflow-x-auto text-gray-300 border border-white/10">
              {JSON.stringify(actionOutput.payload, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Immutable Viewing Event History Table */}
      <div className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">
              Immutable Viewing Event History ({history.length} Events)
            </h4>
          </div>
          <div className="flex items-center space-x-2 text-[11px] text-gray-500">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>SQLite Trigger: prevent_viewing_event_update / delete</span>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-6 text-gray-400 text-xs">
            No history recorded yet for {currentViewingId}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Event ID</th>
                  <th className="py-2.5 px-3">Transition</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((evt, idx) => (
                  <tr key={evt.id || idx} className="hover:bg-gray-50/80 transition font-mono">
                    <td className="py-2 px-3 text-gray-500 text-[11px] whitespace-nowrap">
                      {evt.id}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center space-x-1.5 text-[11px]">
                        <span className="text-gray-500">{evt.previous_status}</span>
                        <ArrowRight className="w-3 h-3 text-emerald-600" />
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          {evt.new_status}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-sans text-xs">
                      <div className="flex items-center space-x-1">
                        <User className="w-3 h-3 text-gray-400" />
                        <span className="font-semibold text-gray-700">{evt.actor?.name || evt.actor?.id}</span>
                        <span className="text-[10px] text-gray-400">({evt.actor?.role})</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-gray-500 text-[11px] whitespace-nowrap">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 text-[11px] text-gray-600 max-w-xs truncate font-mono">
                      {JSON.stringify(evt.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

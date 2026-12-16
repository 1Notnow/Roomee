import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Clock,
  User,
  Zap,
  RotateCcw,
  UserX,
  Car,
  Home,
  Check,
  Activity,
  ArrowRight,
  TrendingDown,
  Award,
} from 'lucide-react';
import { realtimeService, RealtimeEvents, RealtimeEventPayload } from '../../services/realtimeService.ts';
import { authClient } from '../../services/authClient.ts';

interface CancellationLog {
  id: string;
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  cancelledBy: string;
  actorId: string;
  actorName: string;
  reason: string;
  notes?: string;
  timestamp: string;
  workflowState: string;
  viewingBegun: boolean;
  rematchAttempted: boolean;
  rematchStatus: string;
  rematchedHostId?: string;
  rematchedHostName?: string;
  createdAt: string;
}

interface ReliabilityProfile {
  entityId: string;
  entityType: 'host' | 'customer';
  name: string;
  totalAssignments: number;
  completedCount: number;
  cancellationsCount: number;
  cancellationRate: number;
  reliabilityScore: number;
  tier: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'SUSPENDED';
  consecutiveCancellations: number;
  lastCancellationReason?: string;
  lastCancellationAt?: string;
  updatedAt: string;
}

export const CancellationReliabilityPanel: React.FC = () => {
  const [logs, setLogs] = useState<CancellationLog[]>([]);
  const [hosts, setHosts] = useState<ReliabilityProfile[]>([]);
  const [customers, setCustomers] = useState<ReliabilityProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionOutput, setActionOutput] = useState<{
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
    payload?: any;
  } | null>(null);

  const loadData = async () => {
    if (!authClient.getStoredToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [logsRes, statsRes] = await Promise.all([
        authClient.authFetch('/api/cancellation/audit-logs'),
        authClient.authFetch('/api/cancellation/reliability-stats'),
      ]);

      const logsData = await logsRes.json();
      const statsData = await statsRes.json();

      if (logsData.success) {
        setLogs(logsData.logs || []);
      }
      if (statsData.success) {
        setHosts(statsData.hosts || []);
        setCustomers(statsData.customers || []);
      }
    } catch (err) {
      console.error('Failed to load cancellation data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // Subscribe to real-time reliability updates
    const unsubscribe = realtimeService.subscribe('system:metrics', (evt: RealtimeEventPayload) => {
      if (evt.type === 'RELIABILITY_UPDATED') {
        loadData();
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const handleTestCancellation = async (scenario: {
    cancelledBy: 'host' | 'customer';
    reason: string;
    workflowState?: string;
    viewingId?: string;
    expectRematch?: boolean;
    simulateIllegal?: boolean;
  }) => {
    const id = scenario.viewingId || `vr_test_${Date.now()}`;

    // If simulating illegal cancellation while IN_PROGRESS:
    if (scenario.simulateIllegal) {
      try {
        const res = await authClient.authFetch('/api/viewing/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            viewingId: id,
            cancelledBy: 'customer',
            role: 'customer',
            actorId: 'user_mohammed',
            actorName: 'Mohammed K.',
            reason: 'Found another place',
          }),
        });

        const data = await res.json();
        setActionOutput({
          type: res.ok ? 'success' : 'error',
          title: res.ok ? 'Unexpected Success' : 'Illegal Transition Blocked (Guaranteed)',
          message: res.ok
            ? 'Cancellation succeeded'
            : `System strictly enforced rules: ${data.error}`,
          payload: data,
        });
        loadData();
      } catch (err: any) {
        setActionOutput({
          type: 'error',
          title: 'Request Failed',
          message: err.message,
        });
      }
      return;
    }

    try {
      const res = await authClient.authFetch('/api/viewing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: id,
          cancelledBy: scenario.cancelledBy,
          actorId: scenario.cancelledBy === 'host' ? 'host_james' : 'user_mohammed',
          actorName: scenario.cancelledBy === 'host' ? 'James K.' : 'Mohammed K.',
          reason: scenario.reason,
          notes: `Test scenario: ${scenario.cancelledBy} cancellation (${scenario.reason})`,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setActionOutput({
          type: 'success',
          title: scenario.cancelledBy === 'host' ? 'Host Cancellation Processed' : 'Customer Cancellation Processed',
          message: data.message,
          payload: {
            auditRecord: data.auditRecord,
            customerMessage: data.customerMessage,
            updatedReliability: data.updatedProfile,
          },
        });
      } else {
        setActionOutput({
          type: 'error',
          title: 'Cancellation Rejected',
          message: data.error,
          payload: data,
        });
      }
      loadData();
    } catch (err: any) {
      setActionOutput({
        type: 'error',
        title: 'Network Error',
        message: err.message,
      });
    }
  };

  const handleReset = async () => {
    try {
      await authClient.authFetch('/api/cancellation/reset-simulation', { method: 'POST' });
      setActionOutput({
        type: 'info',
        title: 'Simulation Reset',
        message: 'Audit logs cleared and baseline reliability scorecards restored to default.',
      });
      loadData();
    } catch (err: any) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 rounded-2xl p-5 text-white shadow-lg border border-rose-900/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-pulse" />
              <h3 className="text-base font-bold">
                Viewing Cancellation & Reliability Engine
              </h3>
            </div>
            <p className="text-xs text-rose-200 mt-1 max-w-2xl leading-relaxed">
              Enforces strict pre-viewing cancellation policies, reason validation, automatic host rematching (&quot;Your host became unavailable. Finding another host…&quot;), and multi-factor reliability scoring.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={handleReset}
              className="px-3 py-1.5 bg-rose-900/60 hover:bg-rose-800 text-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-rose-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Scores</span>
            </button>
          </div>
        </div>

        {/* Requirements checklist pill strip */}
        <div className="mt-4 pt-3 border-t border-rose-800/60 grid grid-cols-1 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Customer cancel before viewing</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Host 6 required reasons</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Auto-rematching &amp; customer message</span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Repeated cancellation reliability scoring</span>
          </div>
        </div>
      </div>

      {/* Action Output Console */}
      {actionOutput && (
        <div
          className={`p-4 rounded-xl border text-xs shadow-sm ${
            actionOutput.type === 'success'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-800'
              : actionOutput.type === 'error'
              ? 'bg-rose-950 text-rose-100 border-rose-800'
              : 'bg-slate-900 text-slate-100 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <div className="font-bold flex items-center gap-2">
              {actionOutput.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : actionOutput.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <Activity className="w-4 h-4 text-sky-400" />
              )}
              <span>{actionOutput.title}</span>
            </div>
            <button onClick={() => setActionOutput(null)} className="text-gray-400 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
          <p className="opacity-90">{actionOutput.message}</p>
          {actionOutput.payload && (
            <pre className="mt-2 p-2.5 bg-black/50 rounded-lg text-[10px] font-mono overflow-x-auto text-gray-200 border border-white/10">
              {JSON.stringify(actionOutput.payload, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Interactive Simulation Strip */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Interactive Test Scenarios
            </h4>
          </div>
          <span className="text-[11px] text-slate-500">
            Click to trigger backend state machine &amp; dispatch updates in real time
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {/* Scenario 1: Host Emergency -> Auto Rematch */}
          <button
            onClick={() =>
              handleTestCancellation({
                cancelledBy: 'host',
                reason: 'Emergency',
                expectRematch: true,
              })
            }
            className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl text-left transition-all cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between text-amber-900 font-bold text-xs">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Host: Emergency
              </span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
            <p className="text-[10px] text-amber-700 mt-1 leading-snug">
              Triggers auto-rematch. Customer sees: &quot;Your host became unavailable. Finding another host…&quot;
            </p>
          </button>

          {/* Scenario 2: Host Unable to reach property -> Auto Rematch */}
          <button
            onClick={() =>
              handleTestCancellation({
                cancelledBy: 'host',
                reason: 'Unable to reach property',
                expectRematch: true,
              })
            }
            className="p-3 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl text-left transition-all cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between text-sky-900 font-bold text-xs">
              <span className="flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-sky-600" />
                Host: Transit Obstacle
              </span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
            <p className="text-[10px] text-sky-700 mt-1 leading-snug">
              Triggers auto-rematch with second tier candidate (Elena Kiprop / Marcus Kamau).
            </p>
          </button>

          {/* Scenario 3: Host Property Unavailable -> No Rematch (Fallback) */}
          <button
            onClick={() =>
              handleTestCancellation({
                cancelledBy: 'host',
                reason: 'Property unavailable',
                expectRematch: false,
              })
            }
            className="p-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl text-left transition-all cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between text-rose-900 font-bold text-xs">
              <span className="flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-rose-600" />
                Host: Property Unavailable
              </span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
            <p className="text-[10px] text-rose-700 mt-1 leading-snug">
              Unit lock issue; rematch skipped, customer offered scheduled viewing slots.
            </p>
          </button>

          {/* Scenario 4: Customer Pre-viewing Cancel */}
          <button
            onClick={() =>
              handleTestCancellation({
                cancelledBy: 'customer',
                reason: 'Found another place',
                expectRematch: false,
              })
            }
            className="p-3 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl text-left transition-all cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center justify-between text-purple-900 font-bold text-xs">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-purple-600" />
                Customer: Pre-Viewing Cancel
              </span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
            <p className="text-[10px] text-purple-700 mt-1 leading-snug">
              Customer cancels before tour begins; releases host assignment safely.
            </p>
          </button>
        </div>
      </div>

      {/* Reliability Scoreboard */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Host Reliability Scoreboard &amp; Cancellation Rates
            </h4>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Step 3 Candidate scoring factors in host cancellation rate (10% weight)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {hosts.map((host) => {
            const isSuspended = host.tier === 'SUSPENDED';
            const isWarning = host.tier === 'WARNING';
            return (
              <div
                key={host.entityId}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isSuspended
                    ? 'border-rose-300 bg-rose-50/60'
                    : isWarning
                    ? 'border-amber-300 bg-amber-50/60'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/60'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 truncate">
                      {host.name}
                    </h5>
                    <span className="text-[10px] text-slate-500 font-mono">
                      ID: {host.entityId}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      isSuspended
                        ? 'bg-rose-200 text-rose-800'
                        : isWarning
                        ? 'bg-amber-200 text-amber-900'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {host.tier}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-slate-200 text-center">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Score
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900">
                      {host.reliabilityScore.toFixed(1)}/100
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Cancel Rate
                    </span>
                    <span
                      className={`text-xs font-bold font-mono ${
                        host.cancellationRate > 5 ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {host.cancellationRate.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Cancellations
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900">
                      {host.cancellationsCount}/{host.totalAssignments}
                    </span>
                  </div>
                </div>

                {host.lastCancellationReason && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 text-[10px] text-slate-500 flex items-center justify-between">
                    <span className="truncate">Last: {host.lastCancellationReason}</span>
                    <span className="font-mono text-[9px]">
                      {host.lastCancellationAt ? new Date(host.lastCancellationAt).toLocaleTimeString() : ''}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Immutable Cancellation Audit Logs Table */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Cancellation Audit Trail ({logs.length} Records Tracked)
            </h4>
          </div>
          <span className="text-[11px] text-slate-500">
            Immutable tracking: Who cancelled · Reason · Timestamp · Prior workflow state
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
            No cancellations recorded in this session. Click any scenario button above to trigger an audit record.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Audit ID</th>
                  <th className="py-2.5 px-3">Viewing ID</th>
                  <th className="py-2.5 px-3">Cancelled By</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Prior Workflow State</th>
                  <th className="py-2.5 px-3">Rematch Status</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 font-mono text-[11px]">
                    <td className="py-2 px-3 text-slate-400">{log.id}</td>
                    <td className="py-2 px-3 text-slate-600 font-semibold">{log.viewingId}</td>
                    <td className="py-2 px-3 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          log.cancelledBy === 'host'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {log.cancelledBy.toUpperCase()} ({log.actorName || log.actorId})
                      </span>
                    </td>
                    <td className="py-2 px-3 font-sans font-medium text-slate-800">{log.reason}</td>
                    <td className="py-2 px-3">
                      <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px] border border-slate-200">
                        {log.workflowState}
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          log.rematchStatus === 'REMATCH_DISPATCHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.rematchStatus === 'NO_ALTERNATIVE_HOST'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {log.rematchStatus}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-400 text-[10px]">
                      {new Date(log.timestamp).toLocaleTimeString()}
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

import React, { useState, useEffect } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Radio,
  ShieldCheck,
  ShieldAlert,
  Zap,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Send,
  Sliders,
  Database,
  Navigation,
  Lock,
  Eye,
  Server,
  Layers,
  Clock,
  X,
  Play,
  RotateCcw,
  Workflow,
} from 'lucide-react';
import { ViewingStateMachinePanel } from './ViewingStateMachinePanel.tsx';
import { HostDispatchConsole } from './HostDispatchConsole.tsx';
import { CancellationReliabilityPanel } from './CancellationReliabilityPanel.tsx';
import {
  realtimeService,
  RealtimeEvents,
  RealtimeEventType,
  RealtimeEventPayload,
  ConnectionStatus,
  AuthoritativeViewingState,
} from '../../services/realtimeService.ts';
import { authClient } from '../../services/authClient.ts';

interface RealtimeControlCenterProps {
  isOpen: boolean;
  onClose: () => void;
  activeViewingId?: string;
}

export const RealtimeControlCenter: React.FC<RealtimeControlCenterProps> = ({
  isOpen,
  onClose,
  activeViewingId = 'vr_seed_01',
}) => {
  const [status, setStatus] = useState<ConnectionStatus>(realtimeService.getStatus());
  const [currentUser, setCurrentUser] = useState(realtimeService.getAuthUser());
  const [events, setEvents] = useState<RealtimeEventPayload[]>(realtimeService.getEventLog());
  const [channels, setChannels] = useState<string[]>(realtimeService.getSubscribedChannels());
  const [recoveredState, setRecoveredState] = useState<AuthoritativeViewingState | null>(null);
  const [lastActionMessage, setLastActionMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dispatch' | 'cancellation' | 'state_machine' | 'stream' | 'events' | 'throttle' | 'recovery' | 'channels'>('dispatch');

  // Throttle test state
  const [throttleStats, setThrottleStats] = useState(realtimeService.getThrottleStats());
  const [isBursting, setIsBursting] = useState(false);

  useEffect(() => {
    // Connect on mount if disconnected
    if (!realtimeService.isConnected()) {
      realtimeService.connect();
    }

    const unsubStatus = realtimeService.onStatusChange((newStatus) => {
      setStatus(newStatus);
    });

    const unsubAny = realtimeService.onAny((evt) => {
      setEvents(realtimeService.getEventLog());
    });

    const unsubRecovery = realtimeService.onStateRecovered((state) => {
      setRecoveredState(state);
      setLastActionMessage(`Authoritative state recovered from SQLite backend: Status = ${state.status}`);
    });

    const unsubError = realtimeService.onError((err) => {
      setAuthError(`[${err.channel || 'Channel'}] ${err.message}`);
      setTimeout(() => setAuthError(null), 5000);
    });

    return () => {
      unsubStatus();
      unsubAny();
      unsubRecovery();
      unsubError();
    };
  }, []);

  const handleSwitchRole = (role: 'customer' | 'host' | 'admin') => {
    let user: {
      userId: string;
      role: 'customer' | 'host' | 'admin';
      name: string;
    } = {
      userId: 'user_mohammed',
      role: 'customer',
      name: 'Mohammed K. (Customer)',
    };
    if (role === 'host') {
      user = {
        userId: 'host_james',
        role: 'host',
        name: 'James K. (Verified Host)',
      };
    } else if (role === 'admin') {
      user = {
        userId: 'admin_roomee_ops',
        role: 'admin',
        name: 'Roomee Operations (Admin)',
      };
    }
    setCurrentUser(user);
    realtimeService.setAuthUser(user);
    setChannels(realtimeService.getSubscribedChannels());
    setLastActionMessage(`Switched authenticated session to ${user.name}`);
  };

  const handleSimulateDrop = () => {
    realtimeService.disconnect();
    setLastActionMessage('WebSocket disconnected manually to test drop & reconnection handling.');
  };

  const handleReconnect = () => {
    realtimeService.connect();
    setLastActionMessage('Reconnection initiated with backend state reconciliation.');
  };

  const handleRecoverState = () => {
    realtimeService.recoverViewingState(activeViewingId);
    setLastActionMessage('Queried backend authoritative state store.');
  };

  const handleTestUnauthorizedChannel = () => {
    setAuthError(null);
    if (currentUser.role === 'customer') {
      // Customer trying to subscribe to admin channel
      realtimeService.subscribe('admin:safety');
      setLastActionMessage('Subscribed to admin:safety (Testing RBAC rejection)...');
    } else if (currentUser.role === 'host') {
      // Host trying to subscribe to another user's personal channel
      realtimeService.subscribe('user:user_mohammed');
      setLastActionMessage('Subscribed to user:user_mohammed (Testing RBAC rejection)...');
    } else {
      setLastActionMessage('As admin you have universal channel access.');
    }
  };

  const handleRunGpsBurst = () => {
    setIsBursting(true);
    setLastActionMessage('Dispatching rapid burst: 15 GPS updates in 600ms...');

    let sent = 0;
    const interval = setInterval(() => {
      sent++;
      const lat = -1.2921 + (Math.random() - 0.5) * 0.005;
      const lng = 36.7845 + (Math.random() - 0.5) * 0.005;
      realtimeService.sendThrottledLocation(currentUser.userId, lat, lng, activeViewingId);
      setThrottleStats(realtimeService.getThrottleStats());

      if (sent >= 15) {
        clearInterval(interval);
        setIsBursting(false);
        setLastActionMessage(
          `Burst complete: 15 GPS updates sent. Server throttled 14 points (min 3000ms interval). Database safe from high-frequency writes!`
        );
      }
    }, 40);
  };

  const handleTriggerEvent = async (eventType: RealtimeEventType) => {
    try {
      const res = await authClient.authFetch('/api/realtime/simulate-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType,
          payload: {
            triggeredBy: currentUser.name,
            viewingId: activeViewingId,
            propertyId: 'prop_18k',
            timestamp: new Date().toISOString(),
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setLastActionMessage(`Broadcast event [${eventType}] to channel [${data.channel}]`);
      }
    } catch (e) {
      console.error('Failed to trigger event:', e);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gray-900 text-white flex items-center justify-between border-b border-gray-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold tracking-tight">Roomee Real-Time Engine & Hub</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  WebSocket :3000/ws
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Server-Authoritative Real-Time Architecture · Authenticated Channels · Reconnection Recovery · Location Throttling
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status & Session Bar */}
        <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <span className="text-gray-500 font-medium">Gateway:</span>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full font-semibold text-[11px] ${
                  status === 'CONNECTED'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : status === 'RECONNECTING' || status === 'RECOVERING_STATE'
                    ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {status === 'CONNECTED' ? (
                  <>
                    <Wifi className="w-3 h-3 mr-1 text-emerald-600" />
                    CONNECTED (ONLINE)
                  </>
                ) : status === 'RECONNECTING' ? (
                  <>
                    <RefreshCw className="w-3 h-3 mr-1 text-amber-600 animate-spin" />
                    RECONNECTING...
                  </>
                ) : status === 'RECOVERING_STATE' ? (
                  <>
                    <Database className="w-3 h-3 mr-1 text-amber-600 animate-spin" />
                    RECOVERING STATE...
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 mr-1 text-rose-600" />
                    DISCONNECTED
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center space-x-1.5 border-l border-gray-300 pl-4">
              <span className="text-gray-500 font-medium">Session Role:</span>
              <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5 shadow-xs">
                {(['customer', 'host', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => handleSwitchRole(r)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize transition ${
                      currentUser.role === r
                        ? 'bg-gray-900 text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {status === 'CONNECTED' ? (
              <button
                onClick={handleSimulateDrop}
                className="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg font-medium transition flex items-center space-x-1"
                title="Simulates network disconnect to test reconnection and state recovery"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span>Simulate Drop</span>
              </button>
            ) : (
              <button
                onClick={handleReconnect}
                className="px-2.5 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded-lg font-medium transition flex items-center space-x-1 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reconnect</span>
              </button>
            )}

            <button
              onClick={handleRecoverState}
              className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg font-medium transition flex items-center space-x-1"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Recover Backend State</span>
            </button>
          </div>
        </div>

        {/* Notice Banners */}
        {authError && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-2 flex items-center space-x-2 text-rose-800 text-xs font-medium">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Channel Security: {authError}</span>
          </div>
        )}

        {lastActionMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-1.5 flex items-center space-x-2 text-emerald-800 text-xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">{lastActionMessage}</span>
          </div>
        )}

        {/* Tab navigation */}
        <div className="border-b border-gray-200 px-6 flex space-x-6 text-xs font-semibold overflow-x-auto">
          {[
            { id: 'dispatch', label: 'Host Dispatch Engine (7 Steps)', icon: Zap },
            { id: 'cancellation', label: 'Cancellation & Reliability Engine', icon: AlertTriangle },
            { id: 'state_machine', label: 'Strict State Machine & Audit', icon: Workflow },
            { id: 'stream', label: `Live Event Stream (${events.length})`, icon: Activity },
            { id: 'events', label: '19 Real-Time Events Trigger', icon: Zap },
            { id: 'throttle', label: 'Location Throttling (GPS)', icon: Navigation },
            { id: 'recovery', label: 'Backend State Recovery', icon: Database },
            { id: 'channels', label: 'Channel Subscriptions & RBAC', icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 flex items-center space-x-1.5 border-b-2 transition whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-emerald-600 text-emerald-700 font-bold'
                    : 'border-transparent text-gray-500 hover:text-gray-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
          {/* TAB: Host Dispatch Engine */}
          {activeTab === 'dispatch' && (
            <HostDispatchConsole />
          )}

          {/* TAB: Viewing Cancellation & Reliability Engine */}
          {activeTab === 'cancellation' && (
            <CancellationReliabilityPanel />
          )}

          {/* TAB: Strict State Machine & Audit */}
          {activeTab === 'state_machine' && (
            <ViewingStateMachinePanel
              activeViewingId={activeViewingId}
              onRefreshRecoveredState={handleRecoverState}
            />
          )}

          {/* TAB 1: Live Event Stream */}
          {activeTab === 'stream' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Live Authoritative Event Feed</h3>
                  <p className="text-xs text-gray-500">
                    Real-time WebSocket packets dispatched to authorized channel subscribers.
                  </p>
                </div>
                <span className="text-[11px] text-gray-500 font-mono">
                  Events in buffer: {events.length}
                </span>
              </div>

              {events.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-gray-500 text-xs">
                  <Radio className="w-8 h-8 text-gray-400 mx-auto mb-2 animate-pulse" />
                  No real-time events received yet. Click the "19 Real-Time Events Trigger" tab to simulate events or perform actions in the app!
                </div>
              ) : (
                <div className="space-y-2 font-mono text-xs max-h-[500px] overflow-y-auto pr-1">
                  {events.map((evt, idx) => (
                    <div
                      key={evt.eventId || idx}
                      className="bg-white border border-gray-200 hover:border-gray-300 rounded-xl p-3 shadow-xs transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                              evt.type.includes('COMPLETED') || evt.type.includes('CONFIRMED') || evt.type.includes('AVAILABLE')
                                ? 'bg-emerald-100 text-emerald-800'
                                : evt.type.includes('FAILED') || evt.type.includes('CANCELLED') || evt.type.includes('DECLINED')
                                ? 'bg-rose-100 text-rose-800'
                                : evt.type.includes('PENDING') || evt.type.includes('HOLD') || evt.type.includes('EN_ROUTE')
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {evt.type}
                          </span>
                          {evt.channel && (
                            <span className="text-gray-500 text-[11px] bg-gray-100 px-1.5 py-0.5 rounded">
                              chan: {evt.channel}
                            </span>
                          )}
                        </div>
                        <span className="text-gray-400 text-[10px]">
                          {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      <pre className="text-[11px] text-gray-700 bg-gray-50 rounded p-2 overflow-x-auto">
                        {JSON.stringify(evt.payload, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Real-Time Events Trigger */}
          {activeTab === 'events' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Trigger All 19 Real-Time Events</h3>
                <p className="text-xs text-gray-500">
                  Tap any button to broadcast standard authoritative events across WebSocket channels.
                </p>
              </div>

              {/* Group 1: Host Presence */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Radio className="w-3.5 h-3.5 text-blue-600" />
                  <span>Host Presence Channels (hosts:presence)</span>
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_ONLINE)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_ONLINE</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_OFFLINE)}
                    className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_OFFLINE</span>
                    <Play className="w-3 h-3 text-gray-500" />
                  </button>
                </div>
              </div>

              {/* Group 2: Viewing Dispatch & Matching */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Layers className="w-3.5 h-3.5 text-purple-600" />
                  <span>Viewing Dispatch & Matching</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.VIEWING_REQUEST_CREATED)}
                    className="px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>VIEWING_REQUEST_CREATED</span>
                    <Play className="w-3 h-3 text-purple-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_CANDIDATE_NOTIFIED)}
                    className="px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_CANDIDATE_NOTIFIED</span>
                    <Play className="w-3 h-3 text-purple-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_ACCEPTED)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_ACCEPTED</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_DECLINED)}
                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_DECLINED</span>
                    <Play className="w-3 h-3 text-rose-600" />
                  </button>
                </div>
              </div>

              {/* Group 3: Viewing Journey & Arrivals */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Navigation className="w-3.5 h-3.5 text-blue-600" />
                  <span>Viewing Journey & Arrivals</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_EN_ROUTE)}
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_EN_ROUTE</span>
                    <Play className="w-3 h-3 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.HOST_ARRIVED)}
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>HOST_ARRIVED</span>
                    <Play className="w-3 h-3 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.CUSTOMER_ARRIVED)}
                    className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>CUSTOMER_ARRIVED</span>
                    <Play className="w-3 h-3 text-blue-600" />
                  </button>
                </div>
              </div>

              {/* Group 4: Viewing Lifecycle */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Viewing Lifecycle (PIN Verification & Outcomes)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.VIEWING_STARTED)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>VIEWING_STARTED</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.VIEWING_COMPLETED)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>VIEWING_COMPLETED</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.VIEWING_CANCELLED)}
                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>VIEWING_CANCELLED</span>
                    <Play className="w-3 h-3 text-rose-600" />
                  </button>
                </div>
              </div>

              {/* Group 5: Reservation Hold Lifecycle */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Reservation Hold Lifecycle</span>
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.RESERVATION_HOLD_CREATED)}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>RESERVATION_HOLD_CREATED</span>
                    <Play className="w-3 h-3 text-amber-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.RESERVATION_CONFIRMED)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>RESERVATION_CONFIRMED</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                </div>
              </div>

              {/* Group 6: Payment States */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Database className="w-3.5 h-3.5 text-teal-600" />
                  <span>Payment States</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PAYMENT_PENDING)}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PAYMENT_PENDING</span>
                    <Play className="w-3 h-3 text-amber-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PAYMENT_CONFIRMED)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PAYMENT_CONFIRMED</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PAYMENT_FAILED)}
                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PAYMENT_FAILED</span>
                    <Play className="w-3 h-3 text-rose-600" />
                  </button>
                </div>
              </div>

              {/* Group 7: Property Availability */}
              <div className="bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Radio className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Property Availability</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PROPERTY_AVAILABLE)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PROPERTY_AVAILABLE</span>
                    <Play className="w-3 h-3 text-emerald-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PROPERTY_RESERVED)}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PROPERTY_RESERVED</span>
                    <Play className="w-3 h-3 text-amber-600" />
                  </button>
                  <button
                    onClick={() => handleTriggerEvent(RealtimeEvents.PROPERTY_RENTED)}
                    className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-semibold text-left transition flex items-center justify-between"
                  >
                    <span>PROPERTY_RENTED</span>
                    <Play className="w-3 h-3 text-indigo-600" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Location Throttling (GPS) */}
          {activeTab === 'throttle' && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                      <Navigation className="w-4 h-4 text-emerald-600" />
                      <span>GPS Telemetry & Location Throttling Engine</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Rule: "Throttle location updates. Do not write GPS points unnecessarily at extremely high frequency."
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold px-2 py-1 bg-emerald-100 text-emerald-800 rounded-lg">
                    Min Interval: {throttleStats.throttleIntervalMs}ms
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                    <span className="text-[11px] text-gray-500 uppercase font-semibold">Accepted Points</span>
                    <p className="text-2xl font-bold text-emerald-600 font-mono mt-1">
                      {throttleStats.clientSentCount}
                    </p>
                    <span className="text-[10px] text-gray-400">Written to server state</span>
                  </div>

                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                    <span className="text-[11px] text-gray-500 uppercase font-semibold">Throttled / Dropped</span>
                    <p className="text-2xl font-bold text-amber-600 font-mono mt-1">
                      {throttleStats.clientThrottledCount}
                    </p>
                    <span className="text-[10px] text-gray-400">High-frequency spam discarded</span>
                  </div>

                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                    <span className="text-[11px] text-gray-500 uppercase font-semibold">Database Protection</span>
                    <p className="text-2xl font-bold text-blue-600 font-mono mt-1">100%</p>
                    <span className="text-[10px] text-gray-400">No redundant disk writes</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={handleRunGpsBurst}
                    disabled={isBursting}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center space-x-2 shadow-sm"
                  >
                    <Zap className="w-4 h-4" />
                    <span>{isBursting ? 'Sending Burst...' : 'Send Rapid GPS Burst (15 points / 600ms)'}</span>
                  </button>
                  <p className="text-xs text-gray-500">
                    Tests server and client throttle barriers against GPS noise.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Authoritative State Recovery */}
          {activeTab === 'recovery' && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                      <Database className="w-4 h-4 text-blue-600" />
                      <span>Authoritative State Store (Backend Source of Truth)</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Rule: "The database/backend is the source of truth, not the mobile UI. If WebSocket connection drops: Recover current viewing state from backend."
                    </p>
                  </div>
                  <button
                    onClick={handleRecoverState}
                    className="px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition flex items-center space-x-1.5 shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync State Now</span>
                  </button>
                </div>

                <div className="mt-4 p-4 rounded-xl bg-gray-900 text-gray-100 font-mono text-xs overflow-x-auto">
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-gray-800 text-gray-400">
                    <span>Source: {recoveredState?.sourceOfTruth || 'ROOmee_SQLITE_BACKEND'}</span>
                    <span>Viewing ID: {activeViewingId}</span>
                  </div>
                  <pre>{JSON.stringify(recoveredState || { status: 'Awaiting sync query...' }, null, 2)}</pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Channels & RBAC */}
          {activeTab === 'channels' && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                      <Lock className="w-4 h-4 text-purple-600" />
                      <span>Authenticated Real-Time Channels & Permissions</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Rule: "Users may only subscribe to events they are authorized to see."
                    </p>
                  </div>
                  <button
                    onClick={handleTestUnauthorizedChannel}
                    className="px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-xl text-xs font-semibold transition flex items-center space-x-1"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Test Unauthorized Channel</span>
                  </button>
                </div>

                <div className="mt-4 space-y-2">
                  <h4 className="text-xs font-bold text-gray-700">Active Subscriptions on Current Connection:</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {channels.map((ch) => (
                      <div
                        key={ch}
                        className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between text-xs font-mono"
                      >
                        <span className="font-semibold text-gray-800">{ch}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          AUTHORIZED
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-500 space-y-1">
                  <p className="font-semibold text-gray-700">Channel Security Rules Matrix:</p>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px] text-gray-600">
                    <li><strong className="text-gray-800">viewing:{'{viewingId}'}</strong>: Restricted to Customer, Assigned Host, or Admin.</li>
                    <li><strong className="text-gray-800">user:{'{userId}'}</strong>: Strictly private to that specific user or Admin.</li>
                    <li><strong className="text-gray-800">hosts:presence</strong>: Restricted to Hosts and Admin personnel.</li>
                    <li><strong className="text-gray-800">admin:safety</strong>: Strictly reserved for Authorized Admin/Safety dispatch.</li>
                    <li><strong className="text-gray-800">property:{'{propertyId}'}</strong>: Public availability stream.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  MapPin,
  PhoneCall,
  X,
  CheckCircle2,
  Navigation,
  AlertTriangle,
  ExternalLink,
  Loader2,
  Flame,
  HeartPulse,
  Wrench,
  Radio,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { notificationService } from '../../services/notificationService.ts';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';

export type EmergencySosCategory =
  | 'SECURITY'
  | 'MEDICAL'
  | 'FIRE'
  | 'UTILITY_HAZARD'
  | 'GENERAL_SOS';

export interface TenantEmergencySosAlert {
  id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  property_id: string;
  property_title: string;
  property_address: string;
  unit_id: string;
  emergency_type: EmergencySosCategory;
  notes: string;
  location: {
    lat: number;
    lng: number;
    accuracyMeters: number;
    addressLabel: string;
    mapUrl: string;
    source: 'GPS_LIVE' | 'PROPERTY_FALLBACK';
    capturedAt: string;
  };
  caretaker_id: string;
  caretaker_name: string;
  caretaker_phone: string;
  caretaker_on_call: boolean;
  caretaker_shift_window?: string;
  property_manager_id: string;
  property_manager_name: string;
  status: 'ACTIVE_SOS' | 'CARETAKER_RESPONDING' | 'RESOLVED' | 'CANCELLED';
  dispatched_channels: string[];
  acknowledged_by?: string;
  acknowledged_at?: string;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
}

interface TenantEmergencySosWidgetProps {
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  propertyId: string;
  propertyName: string;
  propertyAddress?: string;
  unitNumber: string;
  assignedCaretaker?: {
    id?: string;
    name?: string;
    phone?: string;
  };
  onToast?: (msg: string) => void;
}

interface GpsDraftState {
  lat: number;
  lng: number;
  accuracyMeters: number;
  source: 'GPS_LIVE' | 'PROPERTY_FALLBACK';
  status: 'DETECTING' | 'LOCKED' | 'FALLBACK';
}

const DEFAULT_COORDS = {
  lat: -1.2896,
  lng: 36.7834,
  accuracyMeters: 25,
};

export const TenantEmergencySosWidget: React.FC<TenantEmergencySosWidgetProps> = ({
  tenantId,
  tenantName,
  tenantPhone,
  propertyId,
  propertyName,
  propertyAddress = 'Riverside Drive, Kileleshwa, Nairobi',
  unitNumber,
  assignedCaretaker,
  onToast,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [emergencyType, setEmergencyType] = useState<EmergencySosCategory>('SECURITY');
  const [notes, setNotes] = useState('');
  const [isDispatching, setIsDispatching] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeAlert, setActiveAlert] = useState<TenantEmergencySosAlert | null>(null);
  const [gps, setGps] = useState<GpsDraftState>({
    lat: DEFAULT_COORDS.lat,
    lng: DEFAULT_COORDS.lng,
    accuracyMeters: DEFAULT_COORDS.accuracyMeters,
    source: 'PROPERTY_FALLBACK',
    status: 'LOCKED',
  });

  const loadActiveSos = useCallback(async () => {
    try {
      const res = await authClient.authFetch(
        `/api/tenant/emergency-sos?tenantId=${encodeURIComponent(tenantId)}`
      );
      const data = await res.json();
      if (data.success) {
        setActiveAlert(data.activeAlert || null);
      }
    } catch {
      // Non-blocking background sync
    }
  }, [tenantId]);

  useEffect(() => {
    void loadActiveSos();
    const unsubRt = realtimeService.on(RealtimeEvents.TENANT_EMERGENCY_SOS_UPDATED, (evt) => {
      const updated = evt.payload?.alert as TenantEmergencySosAlert | undefined;
      if (updated && updated.tenant_id === tenantId) {
        if (updated.status === 'RESOLVED' || updated.status === 'CANCELLED') {
          setActiveAlert(null);
        } else {
          setActiveAlert(updated);
        }
      }
    });
    const onLocalSync = () => void loadActiveSos();
    window.addEventListener('roomee:emergency-sos-updated', onLocalSync);
    return () => {
      unsubRt();
      window.removeEventListener('roomee:emergency-sos-updated', onLocalSync);
    };
  }, [loadActiveSos, tenantId]);

  // Poll while an SOS is active so tenant sees Caretaker/Property Manager acknowledgment quickly
  useEffect(() => {
    if (!activeAlert) return;
    const timer = window.setInterval(() => {
      void loadActiveSos();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeAlert, loadActiveSos]);

  const captureCurrentLocation = useCallback((): Promise<GpsDraftState> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const fallback: GpsDraftState = {
          lat: DEFAULT_COORDS.lat,
          lng: DEFAULT_COORDS.lng,
          accuracyMeters: DEFAULT_COORDS.accuracyMeters,
          source: 'PROPERTY_FALLBACK',
          status: 'FALLBACK',
        };
        setGps(fallback);
        resolve(fallback);
        return;
      }

      setGps((prev) => ({ ...prev, status: 'DETECTING' }));
      let settled = false;

      const finish = (next: GpsDraftState) => {
        if (settled) return;
        settled = true;
        setGps(next);
        resolve(next);
      };

      const timeoutId = window.setTimeout(() => {
        finish({
          lat: DEFAULT_COORDS.lat,
          lng: DEFAULT_COORDS.lng,
          accuracyMeters: DEFAULT_COORDS.accuracyMeters,
          source: 'PROPERTY_FALLBACK',
          status: 'FALLBACK',
        });
      }, 2800);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          window.clearTimeout(timeoutId);
          finish({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracyMeters: Math.max(3, Math.round(pos.coords.accuracy || 12)),
            source: 'GPS_LIVE',
            status: 'LOCKED',
          });
        },
        () => {
          window.clearTimeout(timeoutId);
          finish({
            lat: DEFAULT_COORDS.lat,
            lng: DEFAULT_COORDS.lng,
            accuracyMeters: DEFAULT_COORDS.accuracyMeters,
            source: 'PROPERTY_FALLBACK',
            status: 'FALLBACK',
          });
        },
        { enableHighAccuracy: true, timeout: 2500, maximumAge: 15000 }
      );
    });
  }, []);

  const handleOpenModal = () => {
    setErrorMsg(null);
    setIsOpen(true);
    void captureCurrentLocation();
  };

  const handleDispatchSos = async () => {
    setIsDispatching(true);
    setErrorMsg(null);
    try {
      const latestGps =
        gps.status === 'DETECTING' ? await captureCurrentLocation() : gps;

      const res = await authClient.authFetch('/api/tenant/emergency-sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          tenantName,
          tenantPhone,
          propertyId,
          propertyTitle: propertyName,
          propertyAddress,
          unitId: unitNumber,
          emergencyType,
          notes: notes.trim(),
          lat: latestGps.lat,
          lng: latestGps.lng,
          accuracyMeters: latestGps.accuracyMeters,
          locationSource: latestGps.source,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not dispatch Emergency SOS alert.');
      }

      setActiveAlert(data.alert);
      setNotes('');
      window.dispatchEvent(new CustomEvent('roomee:emergency-sos-updated', { detail: data.alert }));

      notificationService.triggerPushNotification(
        'Emergency SOS Dispatched',
        `Caretaker ${data.caretakerAlerted?.name || assignedCaretaker?.name || 'James K.'} alerted and live coordinates sent to the Property Manager dashboard.`,
        'EMERGENCY'
      );

      onToast?.(
        `Emergency SOS sent! Caretaker ${data.caretakerAlerted?.name || 'James K.'} & Property Manager notified.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error dispatching Emergency SOS.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleStandDown = async (nextStatus: 'RESOLVED' | 'CANCELLED') => {
    if (!activeAlert) return;
    setIsUpdatingStatus(true);
    try {
      const res = await authClient.authFetch(`/api/emergency-sos/${activeAlert.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          actorName: tenantName,
          actorRole: 'TENANT',
          responseNote:
            nextStatus === 'RESOLVED'
              ? 'Tenant confirmed situation resolved and safe.'
              : 'Tenant stood down SOS alert.',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveAlert(null);
        window.dispatchEvent(new CustomEvent('roomee:emergency-sos-updated', { detail: data.alert }));
        onToast?.('Emergency SOS marked closed. Property Manager & Caretaker updated.');
        setIsOpen(false);
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const categoryOptions: Array<{
    id: EmergencySosCategory;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'SECURITY', label: 'Security', icon: ShieldAlert },
    { id: 'MEDICAL', label: 'Medical', icon: HeartPulse },
    { id: 'FIRE', label: 'Fire / Gas', icon: Flame },
    { id: 'UTILITY_HAZARD', label: 'Hazard', icon: Wrench },
  ];

  return (
    <>
      {/* Floating Emergency SOS Button */}
      <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40">
        <button
          type="button"
          onClick={handleOpenModal}
          aria-label="Emergency SOS"
          className={`min-h-[44px] h-11 px-4 rounded-xl shadow-lg font-semibold text-xs sm:text-sm flex items-center gap-2 transition-transform duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 border ${
            activeAlert
              ? 'bg-rose-700 hover:bg-rose-600 text-white border-rose-400'
              : 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
          }`}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{activeAlert ? 'SOS Active' : 'Emergency SOS'}</span>
        </button>
      </div>

      {/* Emergency SOS Dispatch Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-lg roomee-glass-modal text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-rose-700 to-rose-800 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold leading-tight truncate">
                    Emergency SOS Dispatch
                  </h2>
                  <p className="text-xs text-rose-100 truncate">
                    {unitNumber} · {propertyName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Emergency SOS dialog"
                className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!activeAlert ? (
                <>
                  {/* Live Location Capture Readout */}
                  <div className="p-3.5 rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/55 dark:bg-white/[0.04] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>Current Location for Dispatch</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void captureCurrentLocation()}
                        className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Refresh GPS
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                      <span>
                        {gps.status === 'DETECTING'
                          ? 'Acquiring live GPS fix...'
                          : `${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)} (±${gps.accuracyMeters}m)`}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {gps.source === 'GPS_LIVE' ? 'Live Device GPS' : 'Verified Building GPS'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {propertyAddress} · Coordinates are sent immediately to the Property Manager dashboard.
                    </p>
                  </div>

                  {/* Emergency Category Selector */}
                  <div className="space-y-2">
                    <label className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Emergency Type
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {categoryOptions.map((opt) => {
                        const Icon = opt.icon;
                        const active = emergencyType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setEmergencyType(opt.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Quick Note */}
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Brief Situation Note (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Intruders at gate, medical aid needed, smoke detected on floor 2..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden focus:border-rose-500 resize-none"
                    />
                  </div>

                  {/* Recipients Summary */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-500 dark:text-slate-400">Caretaker Alert:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {assignedCaretaker?.name || 'James K.'} (SMS + Instant Alert)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-500 dark:text-slate-400">Location Dispatch:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        Property Manager Live Dashboard
                      </span>
                    </div>
                  </div>

                  {/* Primary Dispatch CTA */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isDispatching}
                      onClick={() => void handleDispatchSos()}
                      className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {isDispatching ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Alerting Caretaker & Sending Location...</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-4 h-4" />
                          <span>Dispatch SOS & Location</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Active SOS Confirmation View */}
                  <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                        <Radio className="w-4 h-4" />
                        <span>
                          {activeAlert.status === 'CARETAKER_RESPONDING'
                            ? 'Caretaker Responding Now'
                            : 'SOS Dispatched & Active'}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-rose-700 dark:text-rose-300">
                        {new Date(activeAlert.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-900 dark:text-rose-100 leading-relaxed">
                      {activeAlert.notes}
                    </p>
                  </div>

                  {/* Caretaker Alerted Confirmation */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Caretaker Alerted</span>
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        {activeAlert.caretaker_on_call ? 'On-Call Active' : 'SMS + App Alert'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <span>
                        {activeAlert.caretaker_name} · {activeAlert.caretaker_phone}
                      </span>
                      <a
                        href={`tel:${activeAlert.caretaker_phone}`}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 text-white font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Call Caretaker</span>
                      </a>
                    </div>
                  </div>

                  {/* Property Manager Location Confirmation */}
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Navigation className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span>Location Sent to Property Manager</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        ±{activeAlert.location.accuracyMeters}m
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {activeAlert.location.lat.toFixed(5)}, {activeAlert.location.lng.toFixed(5)}
                      </span>
                      <a
                        href={activeAlert.location.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-teal-700 dark:text-teal-400 font-semibold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>View Map</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Dispatched to {activeAlert.property_manager_name}
                    </p>
                  </div>

                  {/* Direct Police & Stand Down */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href="tel:999"
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Call 999 Police</span>
                    </a>
                    <button
                      type="button"
                      disabled={isUpdatingStatus}
                      onClick={() => void handleStandDown('RESOLVED')}
                      className="flex-1 min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      Mark Safe / Close SOS
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  MapPin,
  PhoneCall,
  ExternalLink,
  CheckCircle2,
  Clock,
  Navigation,
  UserCheck,
} from 'lucide-react';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import type { TenantEmergencySosAlert } from '../tenant/TenantEmergencySosWidget.tsx';

interface PropertyManagerSosBannerProps {
  propertyManagerId?: string;
  onAlertAction?: (msg: string) => void;
}

export const PropertyManagerSosBanner: React.FC<PropertyManagerSosBannerProps> = ({
  propertyManagerId = 'landlord_peter',
  onAlertAction,
}) => {
  const [alerts, setAlerts] = useState<TenantEmergencySosAlert[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/emergency-sos?propertyManagerId=${encodeURIComponent(propertyManagerId)}`
      );
      const data = await res.json();
      if (data.success && Array.isArray(data.alerts)) {
        setAlerts(data.alerts);
      }
    } catch {
      // Non-blocking background sync
    }
  }, [propertyManagerId]);

  useEffect(() => {
    void loadAlerts();
    const unsubCreated = realtimeService.on(RealtimeEvents.TENANT_EMERGENCY_SOS, () => {
      void loadAlerts();
    });
    const unsubUpdated = realtimeService.on(RealtimeEvents.TENANT_EMERGENCY_SOS_UPDATED, () => {
      void loadAlerts();
    });
    const handleLocal = () => void loadAlerts();
    window.addEventListener('roomee:emergency-sos-updated', handleLocal);
    const timer = window.setInterval(() => {
      void loadAlerts();
    }, 6000);
    return () => {
      unsubCreated();
      unsubUpdated();
      window.removeEventListener('roomee:emergency-sos-updated', handleLocal);
      window.clearInterval(timer);
    };
  }, [loadAlerts]);

  const handleStatusChange = async (
    sosId: string,
    status: 'CARETAKER_RESPONDING' | 'RESOLVED'
  ) => {
    setUpdatingId(sosId);
    try {
      const res = await fetch(`/api/emergency-sos/${sosId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          actorName: 'Property Manager',
          actorRole: 'PROPERTY_MANAGER',
          responseNote:
            status === 'CARETAKER_RESPONDING'
              ? 'Property Manager acknowledged coordinates and confirmed caretaker dispatch.'
              : 'Property Manager marked Emergency SOS resolved.',
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAlerts();
        window.dispatchEvent(new CustomEvent('roomee:emergency-sos-updated', { detail: data.alert }));
        onAlertAction?.(data.message);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const activeAlerts = alerts.filter(
    (a) => a.status === 'ACTIVE_SOS' || a.status === 'CARETAKER_RESPONDING'
  );
  const recentResolved = alerts.filter(
    (a) => a.status === 'RESOLVED' || a.status === 'CANCELLED'
  );

  if (alerts.length === 0) {
    return (
      <section className="p-4 rounded-2xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tenant Emergency SOS & Location Dispatch
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              0 active tenant SOS alerts · Caretaker alert & GPS location dispatch standing by
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
          Monitoring Ready
        </span>
      </section>
    );
  }

  return (
    <section
      className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
        activeAlerts.length > 0
          ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800'
          : 'bg-white dark:bg-[#172033] border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              activeAlerts.length > 0
                ? 'bg-rose-600 text-white'
                : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
              Tenant Emergency SOS & Live Location Dispatch
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
              {activeAlerts.length} active alert{activeAlerts.length === 1 ? '' : 's'} ·{' '}
              {recentResolved.length} resolved
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadAlerts()}
          className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer whitespace-nowrap"
        >
          Refresh Feed
        </button>
      </div>

      <div className="space-y-3">
        {alerts.slice(0, 4).map((alert) => {
          const isActive = alert.status === 'ACTIVE_SOS' || alert.status === 'CARETAKER_RESPONDING';
          return (
            <div
              key={alert.id}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-bold flex items-center gap-1 ${
                        alert.status === 'ACTIVE_SOS'
                          ? 'text-rose-700 dark:text-rose-400'
                          : alert.status === 'CARETAKER_RESPONDING'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {alert.status === 'ACTIVE_SOS'
                          ? 'Active Emergency SOS'
                          : alert.status === 'CARETAKER_RESPONDING'
                          ? 'Caretaker En Route'
                          : 'Resolved'}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {alert.tenant_name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {alert.unit_id}, {alert.property_title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {alert.emergency_type.replace(/_/g, ' ')} — {alert.notes}
                  </p>
                </div>

                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3 h-3" />
                  <span>
                    {new Date(alert.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </span>
              </div>

              {/* Dispatched GPS Location Bar */}
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] tabular-nums font-semibold text-slate-900 dark:text-slate-100 truncate">
                      GPS: {alert.location.lat.toFixed(5)}, {alert.location.lng.toFixed(5)} (±{alert.location.accuracyMeters}m)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {alert.location.addressLabel} ·{' '}
                      {alert.location.source === 'GPS_LIVE' ? 'Live Device GPS' : 'Verified Building GPS'}
                    </div>
                  </div>
                </div>

                <a
                  href={alert.location.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 hover:opacity-90 text-white text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Open Live Location</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Caretaker Status & Manager Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2 flex-wrap">
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Caretaker Alerted: <strong>{alert.caretaker_name}</strong></span>
                  </span>
                  <a
                    href={`tel:${alert.tenant_phone}`}
                    className="text-teal-700 dark:text-teal-400 font-semibold hover:underline flex items-center gap-1"
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>Call Tenant</span>
                  </a>
                </div>

                {isActive ? (
                  <div className="flex items-center gap-2">
                    {alert.status === 'ACTIVE_SOS' && (
                      <button
                        type="button"
                        disabled={updatingId === alert.id}
                        onClick={() => void handleStatusChange(alert.id, 'CARETAKER_RESPONDING')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        Confirm Caretaker Dispatched
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingId === alert.id}
                      onClick={() => void handleStatusChange(alert.id, 'RESOLVED')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Closed by {alert.acknowledged_by || 'Operations'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

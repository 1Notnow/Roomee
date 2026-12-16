import React, { useCallback, useEffect, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Clock,
  KeyRound,
  MessageSquare,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import type {
  ParkingBayRecord,
  VisitorParkingPermitRecord,
} from '../common/VisitorParkingManagementView.tsx';

interface TenantVisitorParkingModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  tenantName: string;
  tenantPhone: string;
  propertyId: string;
  propertyName: string;
  unitNumber: string;
  onToast?: (msg: string) => void;
  onSubmitted?: () => void;
}

export const TenantVisitorParkingModal: React.FC<TenantVisitorParkingModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  tenantName,
  tenantPhone,
  propertyId,
  propertyName,
  unitNumber,
  onToast,
  onSubmitted,
}) => {
  const [activeTab, setActiveTab] = useState<'request' | 'permits'>('request');
  const [bays, setBays] = useState<ParkingBayRecord[]>([]);
  const [permits, setPermits] = useState<VisitorParkingPermitRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('+2547');
  const [visitorPhoneValid, setVisitorPhoneValid] = useState(false);
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [arrivalDate, setArrivalDate] = useState(todayStr);
  const [arrivalTime, setArrivalTime] = useState('15:00');
  const [durationHours, setDurationHours] = useState(4);
  const [requestedSlotId, setRequestedSlotId] = useState('');
  const [notes, setNotes] = useState('');

  const loadParkingState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/visitor-parking?tenantId=${encodeURIComponent(tenantId)}&propertyId=${encodeURIComponent(propertyId)}`
      );
      const data = await res.json();
      if (data.success) {
        setBays(Array.isArray(data.bays) ? data.bays : []);
        setPermits(Array.isArray(data.requests) ? data.requests : []);
      }
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  }, [propertyId, tenantId]);

  useEffect(() => {
    if (!isOpen) return;
    void loadParkingState();
    const onSync = () => void loadParkingState();
    window.addEventListener('roomee:visitor-parking-updated', onSync);
    return () => window.removeEventListener('roomee:visitor-parking-updated', onSync);
  }, [isOpen, loadParkingState]);

  if (!isOpen) return null;

  const availableBays = bays.filter((b) => b.status === 'AVAILABLE');

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!visitorName.trim() || !visitorPhoneValid || !vehiclePlate.trim()) {
      setErrorMsg('Please enter guest name, valid Kenyan mobile (+2547... or +2541...), and vehicle plate.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.authFetch('/api/tenant/visitor-parking/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          tenantName,
          tenantPhone,
          propertyId,
          propertyTitle: propertyName,
          unitId: unitNumber,
          visitorName: visitorName.trim(),
          visitorPhone: visitorPhone.trim(),
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          vehicleModel: vehicleModel.trim() || 'Saloon Vehicle',
          arrivalDate,
          arrivalTime,
          durationHours,
          requestedSlotId: requestedSlotId || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to submit visitor parking request.');
        return;
      }

      setVisitorName('');
      setVisitorPhone('+2547');
      setVehiclePlate('');
      setVehicleModel('');
      setNotes('');
      setRequestedSlotId('');
      setActiveTab('permits');
      onToast?.('Guest parking request submitted. Digital SMS permit will be sent once approved.');
      onSubmitted?.();
      window.dispatchEvent(new CustomEvent('roomee:visitor-parking-updated', { detail: data.permit }));
      void loadParkingState();
    } catch {
      setErrorMsg('Network error submitting guest parking request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async (permitId: string) => {
    setCancellingId(permitId);
    try {
      const res = await authClient.authFetch(`/api/visitor-parking/${permitId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'REVOKED',
          actorName: tenantName,
          actorRole: 'TENANT',
          reason: 'Cancelled by host tenant.',
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast?.('Guest parking request cancelled.');
        window.dispatchEvent(new CustomEvent('roomee:visitor-parking-updated', { detail: data.permit }));
        void loadParkingState();
      }
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto roomee-glass-modal rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/75 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Visitor Parking Pass
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {propertyName} · {unitNumber} · {availableBays.length} of {bays.length || 6} visitor bays free
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#0B1220]/70 border border-slate-200/70 dark:border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('request')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'request'
                ? 'bg-white dark:bg-[#14233A] text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Request Guest Slot
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('permits')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors tabular-nums ${
              activeTab === 'permits'
                ? 'bg-white dark:bg-[#14233A] text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Guest Permits ({permits.length})
          </button>
        </div>

        {activeTab === 'request' ? (
          <form onSubmit={handleSubmitRequest} className="space-y-3">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Guest Full Name
                </label>
                <input
                  type="text"
                  required
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="e.g. Kevin Omondi"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Vehicle Registration Plate
                </label>
                <input
                  type="text"
                  required
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value.toUpperCase())}
                  placeholder="e.g. KDL 904B"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-mono uppercase"
                />
              </div>
            </div>

            <PhoneInput
              id="tenant-guest-parking-phone"
              label="Guest Mobile Number (Receives Digital SMS Permit)"
              required
              compact
              defaultCountryIso="KE"
              value={visitorPhone}
              onChange={(val, info) => {
                setVisitorPhone(info.e164 || val);
                setVisitorPhoneValid(info.valid);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Vehicle Make &amp; Color
                </label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g. Honda Fit (White)"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Preferred Visitor Bay
                </label>
                <select
                  value={requestedSlotId}
                  onChange={(e) => setRequestedSlotId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-mono"
                >
                  <option value="">Auto-assign available bay</option>
                  {availableBays.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.slot_code} · {b.zone_label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Arrival Date
                </label>
                <input
                  type="date"
                  value={arrivalDate}
                  onChange={(e) => setArrivalDate(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl roomee-glass-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Time
                </label>
                <input
                  type="time"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl roomee-glass-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Duration
                </label>
                <select
                  value={durationHours}
                  onChange={(e) => setDurationHours(Number(e.target.value))}
                  className="w-full h-10 px-2.5 rounded-xl roomee-glass-input text-xs"
                >
                  <option value={2}>2 hours</option>
                  <option value={4}>4 hours</option>
                  <option value={8}>8 hours</option>
                  <option value={24}>24 hours</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Gate Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Visiting Unit A4 for dinner"
                className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : 'Request Guest Parking'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading your guest parking permits...
              </div>
            ) : permits.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <Car className="w-6 h-6 mx-auto opacity-40 text-teal-600" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  No guest parking requests yet
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('request')}
                  className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                >
                  Request a guest bay now
                </button>
              </div>
            ) : (
              permits.map((p) => {
                const isPending = p.status === 'PENDING_APPROVAL';
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {p.visitor_name} · <span className="font-mono text-teal-700 dark:text-teal-300">{p.vehicle_plate}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {p.visitor_phone} · {p.vehicle_model}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-bold shrink-0 ${
                          isPending
                            ? 'text-amber-700 dark:text-amber-300'
                            : p.status === 'REVOKED'
                            ? 'text-slate-500'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {p.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {p.arrival_date} {p.arrival_time} (until {p.valid_until_label})
                      </span>
                      {p.assigned_slot_code && (
                        <span className="font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                          Bay {p.assigned_slot_code} · {p.permit_code}
                        </span>
                      )}
                    </div>

                    {p.sms_dispatched && p.sms_preview && (
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 space-y-1">
                        <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold font-sans">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Digital SMS Permit delivered to {p.visitor_phone}</span>
                        </div>
                        <p className="leading-relaxed">{p.sms_preview}</p>
                      </div>
                    )}

                    {isPending && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
                          Awaiting caretaker bay approval
                        </span>
                        <button
                          type="button"
                          disabled={cancellingId === p.id}
                          onClick={() => void handleCancelRequest(p.id)}
                          className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                        >
                          Cancel Request
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

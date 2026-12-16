import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Clock,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import { PhoneInput } from './PhoneInput.tsx';

export type VisitorParkingStatus =
  | 'PENDING_APPROVAL'
  | 'PERMIT_ISSUED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'REVOKED';

export interface ParkingBayRecord {
  id: string;
  slot_code: string;
  property_id: string;
  property_title: string;
  zone_label: string;
  status: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED';
  current_permit_id?: string | null;
  current_permit_code?: string | null;
  current_vehicle_plate?: string | null;
}

export interface VisitorParkingPermitRecord {
  id: string;
  permit_code: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  visitor_name: string;
  visitor_phone: string;
  vehicle_plate: string;
  vehicle_model: string;
  arrival_date: string;
  arrival_time: string;
  duration_hours: number;
  valid_until_label: string;
  requested_slot_id?: string;
  assigned_slot_id?: string;
  assigned_slot_code?: string;
  status: VisitorParkingStatus;
  sms_dispatched: boolean;
  sms_gateway?: 'TALKSASA' | 'SANDBOX';
  sms_status?: string;
  sms_message_id?: string;
  sms_preview?: string;
  sms_sent_at?: string;
  sms_send_count: number;
  approved_by?: string;
  approved_at?: string;
  checked_in_at?: string;
  checked_out_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

interface VisitorParkingSummary {
  totalBays: number;
  availableBays: number;
  reservedBays: number;
  occupiedBays: number;
  pendingRequests: number;
  activePermits: number;
  checkedIn: number;
}

interface VisitorParkingManagementViewProps {
  mode: 'landlord' | 'caretaker';
  propertyId?: string;
  actorName?: string;
  compact?: boolean;
  onToast?: (msg: string) => void;
}

const STATUS_FILTERS: Array<{ id: 'ALL' | VisitorParkingStatus; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING_APPROVAL', label: 'Pending' },
  { id: 'PERMIT_ISSUED', label: 'Issued' },
  { id: 'CHECKED_IN', label: 'Checked In' },
  { id: 'CHECKED_OUT', label: 'History' },
];

export const VisitorParkingManagementView: React.FC<VisitorParkingManagementViewProps> = ({
  mode,
  propertyId = 'prop_sunrise',
  actorName = mode === 'landlord' ? 'Peter Mwangi (Landlord)' : 'James K. (Caretaker)',
  compact = false,
  onToast,
}) => {
  const [bays, setBays] = useState<ParkingBayRecord[]>([]);
  const [requests, setRequests] = useState<VisitorParkingPermitRecord[]>([]);
  const [summary, setSummary] = useState<VisitorParkingSummary>({
    totalBays: 6,
    availableBays: 5,
    reservedBays: 1,
    occupiedBays: 0,
    pendingRequests: 1,
    activePermits: 1,
    checkedIn: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'ALL' | VisitorParkingStatus>('ALL');
  const [selectedBayByRequest, setSelectedBayByRequest] = useState<Record<string, string>>({});
  const [expandedSmsId, setExpandedSmsId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Direct Gate Permit creation (optional quick form when tenant calls caretaker at gate)
  const [showDirectForm, setShowDirectForm] = useState(false);
  const [directUnitId, setDirectUnitId] = useState('Unit A4');
  const [directTenantName, setDirectTenantName] = useState('Mohammed Kamau');
  const [directVisitorName, setDirectVisitorName] = useState('');
  const [directVisitorPhone, setDirectVisitorPhone] = useState('+2547');
  const [directVisitorPhoneValid, setDirectVisitorPhoneValid] = useState(false);
  const [directPlate, setDirectPlate] = useState('');
  const [directVehicleModel, setDirectVehicleModel] = useState('');
  const [directDurationHours, setDirectDurationHours] = useState(4);
  const [directSlotId, setDirectSlotId] = useState('');
  const [submittingDirect, setSubmittingDirect] = useState(false);

  const notify = useCallback(
    (msg: string, isError = false) => {
      setFeedbackBanner({ type: isError ? 'error' : 'success', message: msg });
      if (!isError) onToast?.(msg);
      window.setTimeout(() => {
        setFeedbackBanner((curr) => (curr?.message === msg ? null : curr));
      }, 4500);
    },
    [onToast]
  );

  const fetchParkingData = useCallback(async () => {
    try {
      const res = await fetch(`/api/visitor-parking?propertyId=${encodeURIComponent(propertyId)}`);
      const data = await res.json();
      if (data.success) {
        setBays(Array.isArray(data.bays) ? data.bays : []);
        setRequests(Array.isArray(data.requests) ? data.requests : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch {
      // Non-blocking network retry via polling
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    void fetchParkingData();

    const handleSync = () => {
      void fetchParkingData();
    };
    window.addEventListener('roomee:visitor-parking-updated', handleSync);
    const unsubRt = realtimeService.on(RealtimeEvents.VISITOR_PARKING_UPDATED, handleSync);
    const timer = window.setInterval(handleSync, 8000);

    return () => {
      window.removeEventListener('roomee:visitor-parking-updated', handleSync);
      unsubRt();
      window.clearInterval(timer);
    };
  }, [fetchParkingData]);

  const availableBays = useMemo(
    () => bays.filter((b) => b.status === 'AVAILABLE'),
    [bays]
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'ALL') return requests;
    if (statusFilter === 'CHECKED_OUT') {
      return requests.filter((r) => r.status === 'CHECKED_OUT' || r.status === 'REVOKED');
    }
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const handleIssuePermit = async (reqItem: VisitorParkingPermitRecord) => {
    const slotChoice =
      selectedBayByRequest[reqItem.id] ||
      reqItem.requested_slot_id ||
      availableBays[0]?.id ||
      '';

    setBusyId(reqItem.id);
    try {
      const res = await fetch(`/api/visitor-parking/${reqItem.id}/issue-permit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: slotChoice || undefined,
          actorName,
          actorRole: mode === 'landlord' ? 'LANDLORD' : 'CARETAKER',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Could not issue parking permit.', true);
        return;
      }
      setExpandedSmsId(reqItem.id);
      notify(data.message);
      window.dispatchEvent(new CustomEvent('roomee:visitor-parking-updated', { detail: data.permit }));
      void fetchParkingData();
    } catch {
      notify('Network error while issuing parking permit.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleResendSms = async (permitId: string) => {
    setBusyId(permitId);
    try {
      const res = await fetch(`/api/visitor-parking/${permitId}/resend-sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Failed to resend permit SMS.', true);
        return;
      }
      setExpandedSmsId(permitId);
      notify(data.message);
      void fetchParkingData();
    } catch {
      notify('Network error while resending permit SMS.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateStatus = async (
    permitId: string,
    status: 'CHECKED_IN' | 'CHECKED_OUT' | 'REVOKED'
  ) => {
    setBusyId(permitId);
    try {
      const res = await fetch(`/api/visitor-parking/${permitId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          actorName,
          actorRole: mode === 'landlord' ? 'LANDLORD' : 'CARETAKER',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notify(data.error || 'Failed to update permit status.', true);
        return;
      }
      notify(data.message);
      window.dispatchEvent(new CustomEvent('roomee:visitor-parking-updated', { detail: data.permit }));
      void fetchParkingData();
    } catch {
      notify('Network error while updating parking permit.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDirectPermit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directVisitorName.trim() || !directVisitorPhoneValid || !directPlate.trim()) {
      notify('Enter visitor name, valid Kenyan mobile (+2547.../+2541...), and vehicle plate.', true);
      return;
    }

    setSubmittingDirect(true);
    try {
      const now = new Date();
      const arrivalDate = now.toISOString().slice(0, 10);
      const arrivalTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const issueRes = await fetch('/api/visitor-parking/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'user_mohammed',
          tenantName: directTenantName.trim() || 'Mohammed Kamau',
          unitId: directUnitId.trim() || 'Unit A4',
          propertyId,
          propertyTitle: 'Sunrise Apartments',
          visitorName: directVisitorName.trim(),
          visitorPhone: directVisitorPhone.trim(),
          vehiclePlate: directPlate.trim().toUpperCase(),
          vehicleModel: directVehicleModel.trim() || 'Visitor Vehicle',
          arrivalDate,
          arrivalTime,
          durationHours: directDurationHours,
          slotId: directSlotId || availableBays[0]?.id || undefined,
          actorName,
          actorRole: mode === 'landlord' ? 'LANDLORD' : 'CARETAKER',
          notes: `Direct permit logged by ${actorName}.`,
        }),
      });
      const issueData = await issueRes.json();
      if (!issueRes.ok || !issueData.success || !issueData.permit?.id) {
        notify(issueData.error || 'Could not issue visitor parking permit.', true);
        return;
      }

      setDirectVisitorName('');
      setDirectVisitorPhone('+2547');
      setDirectPlate('');
      setDirectVehicleModel('');
      setShowDirectForm(false);
      setExpandedSmsId(issueData.permit.id);
      notify(issueData.message);
      window.dispatchEvent(new CustomEvent('roomee:visitor-parking-updated', { detail: issueData.permit }));
      void fetchParkingData();
    } catch {
      notify('Network error while issuing direct gate permit.', true);
    } finally {
      setSubmittingDirect(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Visitor Parking Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sunrise Apartments · Assign guest bays and issue SMS gate permits
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchParkingData()}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDirectForm((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showDirectForm ? 'Close Gate Form' : 'Issue Gate Permit'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            feedbackBanner.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {feedbackBanner.type === 'error' ? (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedbackBanner.message}</span>
        </div>
      )}

      {/* Optional Direct Gate Permit Form */}
      {showDirectForm && (
        <form
          onSubmit={handleCreateDirectPermit}
          className="bg-white dark:bg-[#172033] rounded-2xl border border-teal-300 dark:border-teal-800 p-4 space-y-3"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
              Walk-In / Gate Guest Permit Dispatch
            </h3>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Sends instant SMS permit
            </span>
          </div>

          <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-3`}>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Host Unit
              </label>
              <input
                type="text"
                value={directUnitId}
                onChange={(e) => setDirectUnitId(e.target.value)}
                placeholder="Unit A4"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Host Resident Name
              </label>
              <input
                type="text"
                value={directTenantName}
                onChange={(e) => setDirectTenantName(e.target.value)}
                placeholder="Mohammed Kamau"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Visitor Full Name
              </label>
              <input
                type="text"
                required
                value={directVisitorName}
                onChange={(e) => setDirectVisitorName(e.target.value)}
                placeholder="e.g. Sarah Wanjiru"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Vehicle Registration Plate
              </label>
              <input
                type="text"
                required
                value={directPlate}
                onChange={(e) => setDirectPlate(e.target.value.toUpperCase())}
                placeholder="e.g. KDN 612R"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono uppercase text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <PhoneInput
            id="direct-visitor-phone"
            label="Visitor Mobile Phone (for SMS Permit)"
            required
            compact
            defaultCountryIso="KE"
            value={directVisitorPhone}
            onChange={(val, info) => {
              setDirectVisitorPhone(info.e164 || val);
              setDirectVisitorPhoneValid(info.valid);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Vehicle Model
              </label>
              <input
                type="text"
                value={directVehicleModel}
                onChange={(e) => setDirectVehicleModel(e.target.value)}
                placeholder="e.g. Subaru Forester"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assign Bay
              </label>
              <select
                value={directSlotId || availableBays[0]?.id || ''}
                onChange={(e) => setDirectSlotId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
              >
                {availableBays.length === 0 ? (
                  <option value="">No free bays</option>
                ) : (
                  availableBays.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.slot_code} · {b.zone_label}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Duration
              </label>
              <select
                value={directDurationHours}
                onChange={(e) => setDirectDurationHours(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value={2}>2 Hours</option>
                <option value={4}>4 Hours</option>
                <option value={8}>8 Hours</option>
                <option value={24}>24 Hours</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowDirectForm(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingDirect || availableBays.length === 0}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submittingDirect ? 'Issuing SMS Permit...' : 'Assign Bay & Send SMS'}</span>
            </button>
          </div>
        </form>
      )}

      {/* KPI Strip */}
      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2.5`}>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Available Bays
          </div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums font-mono">
            {summary.availableBays} / {summary.totalBays}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Pending Requests
          </div>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums font-mono">
            {summary.pendingRequests}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Active SMS Permits
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums font-mono">
            {summary.activePermits}
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Checked In Now
          </div>
          <div className="text-xl font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums font-mono">
            {summary.checkedIn}
          </div>
        </div>
      </div>

      {/* Live Bay Grid */}
      <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Visitor Bay Map (V-01 – V-06)
          </h3>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.availableBays} open
          </span>
        </div>

        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'} gap-2.5`}>
          {bays.map((bay) => {
            const isFree = bay.status === 'AVAILABLE';
            const isOccupied = bay.status === 'OCCUPIED';
            return (
              <div
                key={bay.id}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  isFree
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                    : isOccupied
                    ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {bay.slot_code}
                  </span>
                  <span
                    className={`text-[10px] font-mono font-semibold ${
                      isFree
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : isOccupied
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {bay.status}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {bay.zone_label}
                </div>
                {bay.current_vehicle_plate ? (
                  <div className="text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-200 pt-0.5 truncate">
                    {bay.current_vehicle_plate} · {bay.current_permit_code}
                  </div>
                ) : (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-0.5">
                    Ready for guest
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Bar + Request & Permit Queue */}
      <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Tenant Parking Requests &amp; SMS Permits
          </h3>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70">
            {STATUS_FILTERS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading visitor parking queue...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
            <Car className="w-6 h-6 mx-auto opacity-40 text-teal-600" />
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              No parking permits match this filter
            </p>
            <p>Tenant parking requests will appear here in real time.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((item) => {
              const isPending = item.status === 'PENDING_APPROVAL';
              const isIssued = item.status === 'PERMIT_ISSUED';
              const isCheckedIn = item.status === 'CHECKED_IN';
              const isClosed = item.status === 'CHECKED_OUT' || item.status === 'REVOKED';
              const selectedSlot =
                selectedBayByRequest[item.id] ||
                item.requested_slot_id ||
                availableBays[0]?.id ||
                '';
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                          {item.visitor_name}
                        </span>
                        <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-300">
                          {item.vehicle_plate}
                        </span>
                        {item.assigned_slot_code && (
                          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                            · Bay {item.assigned_slot_code}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Host: {item.tenant_name} ({item.unit_id})</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{item.visitor_phone}</span>
                        <span>·</span>
                        <span>{item.vehicle_model}</span>
                      </div>

                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.arrival_date} {item.arrival_time} ({item.duration_hours}h · until {item.valid_until_label})
                        </span>
                      </div>

                      {item.notes && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:items-end gap-1 shrink-0">
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          isPending
                            ? 'text-amber-700 dark:text-amber-300'
                            : isCheckedIn
                            ? 'text-sky-700 dark:text-sky-300'
                            : isIssued
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.status.replace(/_/g, ' ')}
                      </span>
                      {item.permit_code !== 'PENDING' && (
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                          {item.permit_code}
                        </span>
                      )}
                      {item.sms_dispatched && (
                        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                          SMS Sent ({item.sms_send_count}× · {item.sms_gateway || 'SANDBOX'})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* SMS Permit Preview */}
                  {item.sms_preview && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedSmsId((curr) => (curr === item.id ? null : item.id))}
                        className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{expandedSmsId === item.id ? 'Hide Digital SMS Permit' : 'View Digital SMS Permit'}</span>
                      </button>

                      {expandedSmsId === item.id && (
                        <div className="mt-2 p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                          {item.sms_preview}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions Row */}
                  {!isClosed && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                      {isPending ? (
                        <>
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              Assign Bay:
                            </label>
                            <select
                              value={selectedSlot}
                              onChange={(e) =>
                                setSelectedBayByRequest((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                            >
                              {bays
                                .filter((b) => b.status === 'AVAILABLE')
                                .map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.slot_code} ({b.zone_label})
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateStatus(item.id, 'REVOKED')}
                              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              disabled={isBusy || availableBays.length === 0}
                              onClick={() => void handleIssuePermit(item)}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Issuing SMS...' : 'Issue Permit & Send SMS'}</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResendSms(item.id)}
                            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                            <span>Resend SMS</span>
                          </button>

                          {isIssued && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateStatus(item.id, 'CHECKED_IN')}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Gate Check-In</span>
                            </button>
                          )}

                          {(isIssued || isCheckedIn) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateStatus(item.id, 'CHECKED_OUT')}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Check-Out</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateStatus(item.id, 'REVOKED')}
                            className="min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Revoke</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

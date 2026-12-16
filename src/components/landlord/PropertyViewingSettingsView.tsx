import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Calendar, 
  ShieldCheck, 
  AlertTriangle, 
  Check, 
  CheckCircle2, 
  X, 
  Plus, 
  Trash2, 
  Sparkles, 
  Zap, 
  Sliders, 
  CalendarOff, 
  Flag, 
  Info, 
  Building2, 
  Layers, 
  UserCheck, 
  Save, 
  ChevronRight,
  ShieldAlert,
  ArrowRight,
  Users
} from 'lucide-react';
import { 
  PropertyViewingSettings, 
  DayOfWeek, 
  DayAvailability, 
  BlockedDateEntry, 
  HolidayEntry, 
  CustomAvailabilityEntry, 
  ViewingSlotInfo,
  PropertyHostAssignment,
  LandlordPropertyUnit,
  LandlordBuilding
} from '../../types/landlord.ts';
import { LandlordDb, parseTimeToMinutes, formatMinutesToTime } from '../../data/landlordDb.ts';

interface PropertyViewingSettingsViewProps {
  properties: LandlordPropertyUnit[];
  buildings: LandlordBuilding[];
  selectedPropertyId?: string;
  onNavigateToHosts?: () => void;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const PropertyViewingSettingsView: React.FC<PropertyViewingSettingsViewProps> = ({
  properties,
  buildings,
  selectedPropertyId: initialPropertyId = '*',
  onNavigateToHosts,
}) => {
  const [activePropertyId, setActivePropertyId] = useState<string>(initialPropertyId);
  const [settings, setSettings] = useState<PropertyViewingSettings>(() => LandlordDb.getViewingSettings(initialPropertyId));
  const [eligibleHosts, setEligibleHosts] = useState<PropertyHostAssignment[]>([]);
  
  // Feedback & Save states
  const [saveToast, setSaveToast] = useState<{ message: string; isError?: boolean } | null>(null);
  const [instantWarningModal, setInstantWarningModal] = useState<string | null>(null);

  // New Blocked Date Input state
  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newBlockedReason, setNewBlockedReason] = useState('');

  // New Custom Availability Input state
  const [newCustomDate, setNewCustomDate] = useState('');
  const [newCustomStart, setNewCustomStart] = useState('10:00');
  const [newCustomEnd, setNewCustomEnd] = useState('16:00');
  const [newCustomNote, setNewCustomNote] = useState('');

  // Overlap Simulator state
  const [simulatorDate, setSimulatorDate] = useState<string>('2026-10-18');
  const [simulatorHostId, setSimulatorHostId] = useState<string>('host_james');
  const [simulatedSlots, setSimulatedSlots] = useState<ViewingSlotInfo[]>([]);
  const [testBookingAlert, setTestBookingAlert] = useState<{ slot: string; success: boolean; message: string } | null>(null);

  // Load settings & eligible hosts when property changes
  useEffect(() => {
    const s = LandlordDb.getViewingSettings(activePropertyId);
    setSettings(s);
    setEligibleHosts(LandlordDb.getEligibleInstantViewingHosts(activePropertyId));
  }, [activePropertyId]);

  // Recalculate simulator slots
  useEffect(() => {
    const slots = LandlordDb.generateAvailableViewingSlots(activePropertyId, simulatorDate, simulatorHostId);
    setSimulatedSlots(slots);
    setTestBookingAlert(null);
  }, [activePropertyId, simulatorDate, simulatorHostId, settings]);

  // Subscribe to landlord db updates (e.g. host presence changes)
  useEffect(() => {
    const unsub = LandlordDb.subscribe(() => {
      setEligibleHosts(LandlordDb.getEligibleInstantViewingHosts(activePropertyId));
    });
    return unsub;
  }, [activePropertyId]);

  const handleInstantToggle = (nextState: boolean) => {
    if (nextState) {
      // Prompt Rule: If enabled: Require at least one eligible viewing host.
      const check = LandlordDb.validateInstantViewingToggle(activePropertyId, true);
      if (!check.canEnable) {
        setInstantWarningModal(check.error || 'At least one eligible viewing host is required before enabling "View Now".');
        return;
      }
    }
    setSettings((prev) => ({
      ...prev,
      allowInstantViewNow: nextState,
    }));
  };

  const handleDayChange = (day: DayOfWeek, field: keyof DayAvailability, value: any) => {
    setSettings((prev) => ({
      ...prev,
      weeklyAvailability: {
        ...prev.weeklyAvailability,
        [day]: {
          ...prev.weeklyAvailability[day],
          [field]: value,
        },
      },
    }));
  };

  const handleApplyWeekdays = () => {
    const mondayConfig = settings.weeklyAvailability.Monday;
    setSettings((prev) => ({
      ...prev,
      weeklyAvailability: {
        ...prev.weeklyAvailability,
        Tuesday: { ...mondayConfig },
        Wednesday: { ...mondayConfig },
        Thursday: { ...mondayConfig },
        Friday: { ...mondayConfig },
      },
    }));
    showToast('Applied Monday schedule to Tuesday through Friday.');
  };

  const handleAddBlockedDate = () => {
    if (!newBlockedDate) return;
    const entry: BlockedDateEntry = {
      id: `blk_${Date.now()}`,
      date: newBlockedDate,
      reason: newBlockedReason.trim() || 'Date blocked by property manager',
    };
    setSettings((prev) => ({
      ...prev,
      blockedDates: [entry, ...prev.blockedDates],
    }));
    setNewBlockedDate('');
    setNewBlockedReason('');
  };

  const handleRemoveBlockedDate = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      blockedDates: prev.blockedDates.filter((b) => b.id !== id),
    }));
  };

  const handleToggleHoliday = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      holidays: prev.holidays.map((h) => (h.id === id ? { ...h, blocked: !h.blocked } : h)),
    }));
  };

  const handleAddCustomAvailability = () => {
    if (!newCustomDate) return;
    const entry: CustomAvailabilityEntry = {
      id: `cst_${Date.now()}`,
      date: newCustomDate,
      startTime: newCustomStart,
      endTime: newCustomEnd,
      note: newCustomNote.trim() || 'Custom viewing hours',
    };
    setSettings((prev) => ({
      ...prev,
      customAvailability: [entry, ...prev.customAvailability],
    }));
    setNewCustomDate('');
    setNewCustomNote('');
  };

  const handleRemoveCustomAvailability = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      customAvailability: prev.customAvailability.filter((c) => c.id !== id),
    }));
  };

  const handleSaveAll = () => {
    const result = LandlordDb.saveViewingSettings(settings);
    if (result.warning) {
      setSaveToast({ message: result.warning, isError: true });
    } else {
      setSaveToast({ message: 'Viewing settings saved & synchronized successfully ✓' });
    }
    setTimeout(() => setSaveToast(null), 3500);
  };

  const showToast = (message: string) => {
    setSaveToast({ message });
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleQuickEnableHost = () => {
    // If no hosts are online, find James Kamau and toggle presence online
    const james = LandlordDb.getHostAssignments().find((h) => h.host_id === 'host_james');
    if (james) {
      if (!james.is_online) {
        LandlordDb.toggleHostPresence(james.id);
      }
      LandlordDb.updateHostPermissions(james.id, {
        can_accept_instant_viewings: true,
        status: 'active',
      });
      setEligibleHosts(LandlordDb.getEligibleInstantViewingHosts(activePropertyId));
      setInstantWarningModal(null);
      setSettings((prev) => ({ ...prev, allowInstantViewNow: true }));
      showToast('James Kamau set Online with instant viewing permissions! "View Now" enabled.');
    }
  };

  const handleTestSlotBooking = (slot: ViewingSlotInfo) => {
    if (!slot.isAvailable) {
      setTestBookingAlert({
        slot: slot.time,
        success: false,
        message: slot.conflictReason || 'Appointment cannot be booked for this slot.',
      });
    } else {
      setTestBookingAlert({
        slot: slot.time,
        success: true,
        message: `Booking Confirmed: Slot ${slot.time} (${slot.startTimeFormatted}–${slot.endTimeFormatted}) successfully reserved with host. 15-minute buffer safely held until ${formatMinutesToTime(slot.bufferEndMinutes)}.`,
      });
    }
  };

  const allHosts = LandlordDb.getHostAssignments();

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      {/* Top Banner / Scope Switcher */}
      <div className="roomee-glass-panel p-5 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold shrink-0">
              <Sliders className="w-4 h-4" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Property Viewing Settings
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            Configure instant "View Now" criteria, weekly scheduled availability, buffers, blocked holidays, and host appointment overlap prevention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Target Property Scope */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Apply To:</span>
            <select
              value={activePropertyId}
              onChange={(e) => setActivePropertyId(e.target.value)}
              className="roomee-glass-input p-2 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer max-w-[240px] truncate"
            >
              <option value="*">⭐ All Estate Properties (Master Settings)</option>
              <optgroup label="Buildings">
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    🏢 {b.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Individual Units">
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    🚪 {p.title} — {p.unitNumber}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Manage Hosts Link */}
          {onNavigateToHosts && (
            <button
              type="button"
              onClick={onNavigateToHosts}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Viewing Hosts ({allHosts.length})</span>
            </button>
          )}

          {/* Save Button */}
          <button
            type="button"
            onClick={handleSaveAll}
            className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
          >
            <Save className="w-4 h-4 text-teal-200" />
            <span>SAVE SETTINGS</span>
          </button>
        </div>
      </div>

      {/* Save Toast Notification */}
      {saveToast && (
        <div className={`p-4 rounded-2xl border backdrop-blur-md text-xs font-bold flex items-center justify-between gap-3 shadow-sm ${
          saveToast.isError
            ? 'bg-rose-500/15 border-rose-500/30 text-rose-800 dark:text-rose-200'
            : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            {saveToast.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>{saveToast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveToast(null)}
            className="w-6 h-6 rounded-full hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================
          1. INSTANT VIEWINGS (Prompt Requirement)
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                <Zap className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                INSTANT VIEWINGS
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Allow prospective tenants to request immediate in-person walkthroughs on demand.
            </p>
          </div>

          {/* Toggle: Allow "View Now" */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Allow "View Now":
            </span>
            <button
              type="button"
              onClick={() => handleInstantToggle(!settings.allowInstantViewNow)}
              className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                settings.allowInstantViewNow ? 'bg-[#0F766E]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  settings.allowInstantViewNow ? 'translate-x-7' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Rule Display: "If enabled: Require at least one eligible viewing host." */}
        <div className={`p-4 rounded-2xl border transition-colors ${
          settings.allowInstantViewNow
            ? eligibleHosts.length > 0
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-950 dark:text-emerald-100'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-950 dark:text-amber-100'
            : 'bg-white/50 dark:bg-slate-900/45 border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className={`w-5 h-5 shrink-0 mt-0.5 ${
                settings.allowInstantViewNow && eligibleHosts.length > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`} />
              <div className="text-xs space-y-1">
                <div className="font-bold flex flex-wrap items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  <span>Host Eligibility Gate:</span>
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    If enabled, requires at least one eligible viewing host.
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Eligible host criteria: <strong>Active status</strong> · <strong>✓ Verified</strong> · <strong>Currently Online</strong> · <strong>can_accept_instant_viewings = true</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${
                eligibleHosts.length > 0
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
              }`}>
                {eligibleHosts.length} Eligible Host{eligibleHosts.length !== 1 ? 's' : ''} Online
              </span>
            </div>
          </div>

          {/* List of Eligible Hosts or Alert */}
          {eligibleHosts.length > 0 ? (
            <div className="mt-3 pt-3 border-t border-emerald-500/20 flex flex-wrap gap-2 text-xs">
              {eligibleHosts.map((h) => (
                <div
                  key={h.id}
                  className="bg-white/75 dark:bg-slate-900/60 px-3 py-1.5 rounded-xl border border-emerald-500/25 flex items-center gap-2 shadow-2xs"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-bold text-slate-900 dark:text-slate-100">{h.host_name}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">({h.role})</span>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded-sm">✓ Verified</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 pt-3 border-t border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] text-amber-800 dark:text-amber-200 font-medium">
                No eligible hosts are currently online with instant viewing authorization.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {onNavigateToHosts && (
                  <button
                    type="button"
                    onClick={onNavigateToHosts}
                    className="px-3 py-1.5 rounded-xl border border-amber-500/30 hover:bg-amber-500/15 text-amber-900 dark:text-amber-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Manage Hosts
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleQuickEnableHost}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  Set James Kamau Online & Authorize
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
          2. SCHEDULED VIEWINGS & WEEKLY AVAILABILITY
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-teal-500/15 border border-teal-500/25 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold">
                <Calendar className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                SCHEDULED VIEWINGS
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Set weekly operating hours, viewing durations, buffers, blocked dates, and advance booking policies.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyWeekdays}
              className="px-3 py-1.5 rounded-xl bg-white/60 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 border border-slate-200/70 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              title="Copy Monday's hours across Tue-Fri"
            >
              Copy Mon Hours to Weekdays
            </button>
          </div>
        </div>

        {/* Weekly Availability Schedule (Prompt Requirement) */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Weekly Operating Availability
            </h3>
            <span className="text-[10px] text-slate-500">
              Standard: 8:00 AM – 6:00 PM
            </span>
          </div>

          <div className="divide-y divide-slate-200/70 dark:divide-white/10 border border-slate-200/70 dark:border-white/10 rounded-2xl overflow-hidden bg-white/40 dark:bg-slate-900/35">
            {DAYS.map((day) => {
              const dayData = settings.weeklyAvailability[day];
              return (
                <div
                  key={day}
                  className={`p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    dayData.enabled ? 'bg-white/60 dark:bg-slate-900/50' : 'bg-slate-100/50 dark:bg-slate-950/35 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-3 w-32 shrink-0">
                    <input
                      type="checkbox"
                      id={`day-${day}`}
                      checked={dayData.enabled}
                      onChange={(e) => handleDayChange(day, 'enabled', e.target.checked)}
                      className="rounded-sm border-slate-300 dark:border-white/20 text-[#0F766E] focus:ring-teal-500 w-4 h-4 cursor-pointer"
                    />
                    <label
                      htmlFor={`day-${day}`}
                      className={`text-xs font-bold cursor-pointer ${
                        dayData.enabled ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {day}
                    </label>
                  </div>

                  {dayData.enabled ? (
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">From:</span>
                        <input
                          type="time"
                          value={dayData.startTime}
                          onChange={(e) => handleDayChange(day, 'startTime', e.target.value)}
                          className="roomee-glass-input px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">({formatMinutesToTime(parseTimeToMinutes(dayData.startTime))})</span>
                      </div>

                      <span className="text-slate-400 font-bold">–</span>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">To:</span>
                        <input
                          type="time"
                          value={dayData.endTime}
                          onChange={(e) => handleDayChange(day, 'endTime', e.target.value)}
                          className="roomee-glass-input px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                        />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">({formatMinutesToTime(parseTimeToMinutes(dayData.endTime))})</span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-slate-400 dark:text-slate-500 italic">
                      Closed for viewings
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Durations, Buffers & Booking Window (Prompt Requirements) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
          {/* Viewing Duration */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Viewing Duration
              </span>
              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-sm shrink-0">
                30 min
              </span>
            </div>
            <select
              value={settings.viewingDurationMinutes}
              onChange={(e) => setSettings((p) => ({ ...p, viewingDurationMinutes: parseInt(e.target.value, 10) }))}
              className="roomee-glass-input w-full p-2 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option value={15}>15 minutes</option>
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes (Standard)</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Allocated walkthrough length with the authorized host.
            </p>
          </div>

          {/* Buffer Between Viewings */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Buffer Between Viewings
              </span>
              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-sm shrink-0">
                15 min
              </span>
            </div>
            <select
              value={settings.bufferMinutes}
              onChange={(e) => setSettings((p) => ({ ...p, bufferMinutes: parseInt(e.target.value, 10) }))}
              className="roomee-glass-input w-full p-2 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option value={0}>0 minutes</option>
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes (Standard)</option>
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes</option>
            </select>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Protects host travel time and prevents back-to-back overlaps.
            </p>
          </div>

          {/* Minimum Notice */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-1.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
              Minimum Notice
            </span>
            <select
              value={settings.minimumNoticeHours}
              onChange={(e) => setSettings((p) => ({ ...p, minimumNoticeHours: parseInt(e.target.value, 10) }))}
              className="roomee-glass-input w-full p-2 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option value={1}>1 hour notice</option>
              <option value={2}>2 hours notice (Default)</option>
              <option value={4}>4 hours notice</option>
              <option value={12}>12 hours notice</option>
              <option value={24}>24 hours notice</option>
            </select>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Prevents sudden unannounced tour bookings.
            </p>
          </div>

          {/* Maximum Future Booking Window */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-1.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
              Max Future Booking Window
            </span>
            <select
              value={settings.maxFutureBookingDays}
              onChange={(e) => setSettings((p) => ({ ...p, maxFutureBookingDays: parseInt(e.target.value, 10) }))}
              className="roomee-glass-input w-full p-2 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option value={7}>7 days ahead</option>
              <option value={14}>14 days ahead (Standard)</option>
              <option value={30}>30 days ahead</option>
              <option value={60}>60 days ahead</option>
            </select>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              How far in advance hunters can select viewing appointments.
            </p>
          </div>
        </div>

        {/* Prevent Overlapping Confirmed Appointments (Prompt Requirement) */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-teal-400/20 border border-teal-400/30 text-teal-300 flex items-center justify-center font-bold shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="text-xs space-y-0.5">
              <h4 className="font-bold text-white">
                Prevent Overlapping Confirmed Appointments
              </h4>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                Automatically prevents overlapping confirmed appointments for the same host when impossible to fulfill (enforces 30m duration + 15m travel buffer).
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer self-start sm:self-center shrink-0">
            <span className="text-xs font-mono font-bold text-teal-300">
              {settings.preventOverlappingHostAppointments ? 'ACTIVE GUARD' : 'DISABLED'}
            </span>
            <input
              type="checkbox"
              checked={settings.preventOverlappingHostAppointments}
              onChange={(e) => setSettings((p) => ({ ...p, preventOverlappingHostAppointments: e.target.checked }))}
              className="rounded-sm border-white/25 text-teal-400 focus:ring-teal-400 w-5 h-5 cursor-pointer"
            />
          </label>
        </div>

        {/* Blocked Dates, Holidays & Custom Availability Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
          {/* 1. Blocked Dates */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CalendarOff className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase">
                  Blocked Dates ({settings.blockedDates.length})
                </h4>
              </div>
            </div>

            {/* Add Date */}
            <div className="space-y-2 bg-white/70 dark:bg-slate-950/40 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <input
                type="date"
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="roomee-glass-input w-full px-2 py-1 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Reason (e.g. Fumigation, Maintenance)"
                value={newBlockedReason}
                onChange={(e) => setNewBlockedReason(e.target.value)}
                className="roomee-glass-input w-full px-2 py-1 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddBlockedDate}
                className="w-full py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Blocked Date</span>
              </button>
            </div>

            {/* List */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {settings.blockedDates.map((b) => (
                <div
                  key={b.id}
                  className="p-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{b.date}</span>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[170px]">{b.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlockedDate(b.id)}
                    className="w-6 h-6 rounded-lg text-slate-400 hover:text-rose-500 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Public Holidays */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase">
                  National Holidays
                </h4>
              </div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                {settings.holidays.filter((h) => h.blocked).length} Blocked
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Toggle days off when viewings should automatically be paused.
            </p>

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {settings.holidays.map((h) => (
                <div
                  key={h.id}
                  onClick={() => handleToggleHoliday(h.id)}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    h.blocked
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200 font-bold'
                      : 'bg-white/70 dark:bg-slate-900/60 border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="truncate">
                    <span className="block truncate">{h.name}</span>
                    <span className="text-[10px] font-mono opacity-70">{h.date}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                    h.blocked ? 'bg-rose-500/20 text-rose-800 dark:text-rose-200' : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}>
                    {h.blocked ? 'Blocked' : 'Open'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Custom Availability Overrides */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase">
                  Custom Availability
                </h4>
              </div>
            </div>

            {/* Add Custom Override */}
            <div className="space-y-2 bg-white/70 dark:bg-slate-950/40 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <input
                type="date"
                value={newCustomDate}
                onChange={(e) => setNewCustomDate(e.target.value)}
                className="roomee-glass-input w-full px-2 py-1 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="time"
                  value={newCustomStart}
                  onChange={(e) => setNewCustomStart(e.target.value)}
                  className="roomee-glass-input px-2 py-1 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                <input
                  type="time"
                  value={newCustomEnd}
                  onChange={(e) => setNewCustomEnd(e.target.value)}
                  className="roomee-glass-input px-2 py-1 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <input
                type="text"
                placeholder="Note (e.g. Sunday Open House)"
                value={newCustomNote}
                onChange={(e) => setNewCustomNote(e.target.value)}
                className="roomee-glass-input w-full px-2 py-1 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddCustomAvailability}
                className="w-full py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Custom Override</span>
              </button>
            </div>

            {/* List */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {settings.customAvailability.map((c) => (
                <div
                  key={c.id}
                  className="p-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{c.date}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block">
                      {formatMinutesToTime(parseTimeToMinutes(c.startTime))} – {formatMinutesToTime(parseTimeToMinutes(c.endTime))}
                    </span>
                    {c.note && <p className="text-[10px] text-slate-400 italic truncate">{c.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomAvailability(c.id)}
                    className="w-6 h-6 rounded-lg text-slate-400 hover:text-rose-500 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          3. INTERACTIVE APPOINTMENT SLOT & OVERLAP COLLISION SIMULATOR
          "Prevent overlapping confirmed appointments for the same host when impossible to fulfill."
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-teal-500/15 border border-teal-500/25 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold">
                <Clock className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Interactive Slot Availability & Overlap Collision Simulator
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Demonstrates slot generation across the day ({settings.viewingDurationMinutes}m tour + {settings.bufferMinutes}m buffer) and verifies that overlapping confirmed tours cannot be double-booked.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Host:</span>
            <select
              value={simulatorHostId}
              onChange={(e) => setSimulatorHostId(e.target.value)}
              className="roomee-glass-input p-1.5 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              {allHosts.map((h) => (
                <option key={h.id} value={h.host_id}>
                  {h.host_name} ({h.role})
                </option>
              ))}
            </select>

            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 ml-1">Date:</span>
            <input
              type="date"
              value={simulatorDate}
              onChange={(e) => setSimulatorDate(e.target.value)}
              className="roomee-glass-input p-1.5 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
            />
          </div>
        </div>

        {/* Test Booking Alert Result */}
        {testBookingAlert && (
          <div className={`p-3.5 rounded-2xl border backdrop-blur-md text-xs font-bold flex items-start gap-2.5 ${
            testBookingAlert.success
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-900 dark:text-rose-200'
          }`}>
            {testBookingAlert.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="block font-bold">
                {testBookingAlert.success ? '✓ BOOKING SUCCESSFUL' : '🚫 OVERLAP COLLISION PREVENTED'}
              </span>
              <p className="text-[11px] font-medium mt-0.5 leading-relaxed">
                {testBookingAlert.message}
              </p>
            </div>
          </div>
        )}

        {/* Discrete Generated Slots Grid */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>Generated Bookable Slots for {simulatorDate} ({simulatedSlots.length} slots)</span>
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Overlapping / Blocked
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {simulatedSlots.map((slot, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleTestSlotBooking(slot)}
                className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                  slot.isAvailable
                    ? 'bg-white/65 dark:bg-slate-900/55 border-emerald-500/30 hover:border-emerald-500 hover:bg-emerald-500/10 shadow-2xs'
                    : 'bg-rose-500/10 border-rose-500/25 opacity-80'
                }`}
                title={slot.conflictReason || 'Click to test booking this slot'}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                      {slot.time}
                    </span>
                    <span className={`w-2 h-2 rounded-full ${slot.isAvailable ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block mt-0.5">
                    {slot.startTimeFormatted} – {slot.endTimeFormatted}
                  </span>
                </div>

                <div className="mt-2 pt-1 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[9px]">
                  {slot.isAvailable ? (
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">Bookable</span>
                  ) : (
                    <span className="text-rose-700 dark:text-rose-400 font-bold truncate max-w-[90px]">
                      {slot.isOverlapping ? 'Overlaps Host' : 'Unavailable'}
                    </span>
                  )}
                  <ArrowRight className="w-2.5 h-2.5 text-slate-400" />
                </div>
              </button>
            ))}
          </div>

          {simulatedSlots.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 italic bg-white/40 dark:bg-slate-900/40 rounded-2xl border border-slate-200/70 dark:border-white/10">
              No slots available for this date.
            </div>
          )}
        </div>
      </div>

      {/* Instant Viewing Warning Modal (Prompt requirement: If enabled, require at least one eligible viewing host) */}
      {instantWarningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl shadow-2xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Eligible Viewing Host Required
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {instantWarningModal}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/55 dark:bg-slate-900/50 border border-slate-200/70 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
              <span className="font-bold text-slate-900 dark:text-slate-100 block">Required Host Criteria:</span>
              <p>• Must be assigned to property</p>
              <p>• Must have status = active and ✓ Verified badge</p>
              <p>• Must be currently Online</p>
              <p>• Must have can_accept_instant_viewings = true</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setInstantWarningModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              {onNavigateToHosts && (
                <button
                  type="button"
                  onClick={() => {
                    setInstantWarningModal(null);
                    onNavigateToHosts();
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-white/60 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Manage Hosts
                </button>
              )}
              <button
                type="button"
                onClick={handleQuickEnableHost}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer shadow-md"
              >
                Set James Kamau Online & Enable
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

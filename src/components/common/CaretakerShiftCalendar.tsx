import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Building2,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Phone,
  Plus,
  Radio,
  ShieldAlert,
  Smartphone,
  Trash2,
  UserCheck,
} from 'lucide-react';

export interface CaretakerRosterItem {
  id: string;
  name: string;
  role: string;
  phone: string;
  property_ids: string[];
  avatar?: string;
}

export interface CaretakerOnCallShiftItem {
  id: string;
  caretaker_id: string;
  caretaker_name: string;
  caretaker_role: string;
  caretaker_phone: string;
  property_id: string;
  property_title: string;
  date_iso: string;
  start_hour: number;
  end_hour: number;
  shift_label?: string;
  is_on_call: boolean;
  instant_emergency_sms: boolean;
  instant_emergency_push: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
}

interface CaretakerShiftCalendarProps {
  mode: 'caretaker' | 'property_manager';
  caretakerId?: string;
  caretakerName?: string;
  propertyId?: string;
  propertyTitle?: string;
  compact?: boolean;
  onToast?: (message: string, isError?: boolean) => void;
  onShiftUpdated?: () => void;
}

const PROPERTY_OPTIONS = [
  { id: 'prop_sunrise', title: 'Sunrise Apartments' },
  { id: 'prop_18k', title: 'Silver Oak Residency' },
];

const SHIFT_PRESETS = [
  { id: 'morning', label: 'Morning 06:00–14:00', startHour: 6, endHour: 14 },
  { id: 'afternoon', label: 'Afternoon 14:00–22:00', startHour: 14, endHour: 22 },
  { id: 'night', label: 'Night Watch 22:00–00:00', startHour: 22, endHour: 24 },
  { id: 'full', label: '24h Full Standby', startHour: 0, endHour: 24 },
] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, idx) => idx);

function normalizeClientPropertyId(raw?: string): string {
  if (!raw || raw === 'all') return 'prop_sunrise';
  if (raw === 'bld_sunrise_apt' || raw.startsWith('prop_sn_')) return 'prop_sunrise';
  if (raw === 'bld_silver_oak' || raw === 'prop_2bed') return 'prop_18k';
  return raw;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export const CaretakerShiftCalendar: React.FC<CaretakerShiftCalendarProps> = ({
  mode,
  caretakerId = 'host_james',
  propertyId,
  propertyTitle,
  compact = false,
  onToast,
  onShiftUpdated,
}) => {
  const lockedPropertyId = propertyId ? normalizeClientPropertyId(propertyId) : null;
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    lockedPropertyId || 'prop_sunrise'
  );
  const [selectedCaretakerId, setSelectedCaretakerId] = useState<string>(caretakerId);

  const todayDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toLocalIsoDate(todayDate), [todayDate]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
  );
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  const [shifts, setShifts] = useState<CaretakerOnCallShiftItem[]>([]);
  const [roster, setRoster] = useState<CaretakerRosterItem[]>([]);
  const [activeNowShifts, setActiveNowShifts] = useState<CaretakerOnCallShiftItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Instant notification channel toggles + custom block editor
  const [instantSms, setInstantSms] = useState<boolean>(true);
  const [instantPush, setInstantPush] = useState<boolean>(true);
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [customStartHour, setCustomStartHour] = useState<number>(8);
  const [customEndHour, setCustomEndHour] = useState<number>(17);
  const [customLabel, setCustomLabel] = useState<string>('Emergency On-Call Shift');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    if (lockedPropertyId) {
      setSelectedPropertyId(lockedPropertyId);
    }
  }, [lockedPropertyId]);

  const activePropertyTitle = useMemo(() => {
    if (lockedPropertyId && propertyTitle) return propertyTitle;
    return PROPERTY_OPTIONS.find((p) => p.id === selectedPropertyId)?.title || 'Sunrise Apartments';
  }, [lockedPropertyId, propertyTitle, selectedPropertyId]);

  const emitShiftSync = useCallback(() => {
    window.dispatchEvent(new CustomEvent('roomee:caretaker-shifts-updated'));
    onShiftUpdated?.();
  }, [onShiftUpdated]);

  const notify = useCallback(
    (msg: string, isError = false) => {
      setFeedbackMsg(msg);
      setTimeout(() => setFeedbackMsg(null), 3500);
      onToast?.(msg, isError);
    },
    [onToast]
  );

  const loadSchedule = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (selectedPropertyId) params.set('propertyId', selectedPropertyId);
      const res = await fetch(`/api/caretaker-shifts?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setShifts(Array.isArray(data.shifts) ? data.shifts : []);
        setRoster(Array.isArray(data.roster) ? data.roster : []);
        setActiveNowShifts(Array.isArray(data.activeOnCallShifts) ? data.activeOnCallShifts : []);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setIsLoading(false);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    void loadSchedule();
    const handler = () => void loadSchedule();
    window.addEventListener('roomee:caretaker-shifts-updated', handler);
    return () => window.removeEventListener('roomee:caretaker-shifts-updated', handler);
  }, [loadSchedule]);

  const targetCaretakerId = mode === 'caretaker' ? caretakerId : selectedCaretakerId;

  const isTargetCaretakerOnCallNow = useMemo(() => {
    return activeNowShifts.some((s) => s.caretaker_id === targetCaretakerId);
  }, [activeNowShifts, targetCaretakerId]);

  // Calendar grid dates
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateIso: string; dayNum: number } | null> = [];
    for (let i = 0; i < firstDayIndex; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(year, month, d);
      cells.push({
        dateIso: toLocalIsoDate(cellDate),
        dayNum: d,
      });
    }
    return cells;
  }, [viewMonth]);

  // Hours covered per day for badge summary inside calendar
  const dayCoverageMap = useMemo(() => {
    const map = new Map<string, { totalHours: number; caretakerCount: number; includesTarget: boolean }>();
    const grouped = new Map<string, Set<number>>();
    const caretakersPerDay = new Map<string, Set<string>>();
    const targetDays = new Set<string>();

    shifts.forEach((s) => {
      if (!s.is_on_call) return;
      if (!grouped.has(s.date_iso)) grouped.set(s.date_iso, new Set());
      if (!caretakersPerDay.has(s.date_iso)) caretakersPerDay.set(s.date_iso, new Set());

      const hoursSet = grouped.get(s.date_iso)!;
      for (let h = s.start_hour; h < s.end_hour; h++) {
        hoursSet.add(h);
      }
      caretakersPerDay.get(s.date_iso)!.add(s.caretaker_id);
      if (s.caretaker_id === targetCaretakerId) {
        targetDays.add(s.date_iso);
      }
    });

    grouped.forEach((hoursSet, dateIso) => {
      map.set(dateIso, {
        totalHours: hoursSet.size,
        caretakerCount: caretakersPerDay.get(dateIso)?.size || 0,
        includesTarget: targetDays.has(dateIso),
      });
    });
    return map;
  }, [shifts, targetCaretakerId]);

  const selectedDateShifts = useMemo(
    () => shifts.filter((s) => s.date_iso === selectedDateIso),
    [shifts, selectedDateIso]
  );

  // Map hour 0..23 -> coverage info on selected date
  const hourlyStatus = useMemo(() => {
    return HOURS.map((hour) => {
      const targetCovered = selectedDateShifts.some(
        (s) =>
          s.is_on_call &&
          s.caretaker_id === targetCaretakerId &&
          s.start_hour <= hour &&
          hour < s.end_hour
      );
      const otherCovering = selectedDateShifts.filter(
        (s) =>
          s.is_on_call &&
          s.caretaker_id !== targetCaretakerId &&
          s.start_hour <= hour &&
          hour < s.end_hour
      );
      return {
        hour,
        targetCovered,
        otherCovering,
      };
    });
  }, [selectedDateShifts, targetCaretakerId]);

  const handleToggleHour = async (hour: number) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/caretaker-shifts/toggle-hour', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretakerId: targetCaretakerId,
          propertyId: selectedPropertyId,
          propertyTitle: activePropertyTitle,
          dateIso: selectedDateIso,
          hour,
          instantEmergencySms: instantSms,
          instantEmergencyPush: instantPush,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadSchedule();
        emitShiftSync();
        notify(
          data.action === 'ADDED'
            ? `On-call marked for ${formatHour(hour)}–${formatHour(hour + 1)}`
            : `Removed on-call for ${formatHour(hour)}–${formatHour(hour + 1)}`
        );
      } else {
        notify(data.error || 'Could not update hour slot.', true);
      }
    } catch {
      notify('Network error updating hour slot.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyPreset = async (preset: (typeof SHIFT_PRESETS)[number]) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/caretaker-shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretakerId: targetCaretakerId,
          propertyId: selectedPropertyId,
          propertyTitle: activePropertyTitle,
          dateIso: selectedDateIso,
          startHour: preset.startHour,
          endHour: preset.endHour,
          shiftLabel: preset.label,
          isOnCall: true,
          instantEmergencySms: instantSms,
          instantEmergencyPush: instantPush,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadSchedule();
        emitShiftSync();
        notify(data.message || 'On-call shift scheduled.');
      } else {
        notify(data.error || 'Unable to schedule shift.', true);
      }
    } catch {
      notify('Network error scheduling shift.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCustomShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customEndHour <= customStartHour) {
      notify('End hour must be after start hour.', true);
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/caretaker-shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretakerId: targetCaretakerId,
          propertyId: selectedPropertyId,
          propertyTitle: activePropertyTitle,
          dateIso: selectedDateIso,
          startHour: customStartHour,
          endHour: customEndHour,
          shiftLabel: customLabel.trim() || 'Emergency On-Call Shift',
          isOnCall: true,
          instantEmergencySms: instantSms,
          instantEmergencyPush: instantPush,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCustomForm(false);
        await loadSchedule();
        emitShiftSync();
        notify(data.message || 'Custom on-call shift saved.');
      } else {
        notify(data.error || 'Unable to save shift.', true);
      }
    } catch {
      notify('Network error saving custom shift.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleOnCallNow = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/caretaker-shifts/on-call-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretakerId: targetCaretakerId,
          propertyId: selectedPropertyId,
          propertyTitle: activePropertyTitle,
          active: !isTargetCaretakerOnCallNow,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadSchedule();
        emitShiftSync();
        notify(data.message);
      }
    } catch {
      notify('Failed to toggle instant on-call status.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleShiftActive = async (shift: CaretakerOnCallShiftItem) => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/caretaker-shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: shift.id,
          caretakerId: shift.caretaker_id,
          propertyId: shift.property_id,
          propertyTitle: shift.property_title,
          dateIso: shift.date_iso,
          startHour: shift.start_hour,
          endHour: shift.end_hour,
          shiftLabel: shift.shift_label,
          isOnCall: !shift.is_on_call,
          instantEmergencySms: shift.instant_emergency_sms,
          instantEmergencyPush: shift.instant_emergency_push,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadSchedule();
        emitShiftSync();
        notify(
          !shift.is_on_call
            ? `Enabled emergency alerts for ${shift.caretaker_name}`
            : `Paused emergency alerts for ${shift.caretaker_name}`
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteShift = async (shiftId: string) => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/caretaker-shifts/${shiftId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        await loadSchedule();
        emitShiftSync();
        notify('Shift removed from calendar.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const selectedDateHuman = useMemo(() => {
    const [y, m, d] = selectedDateIso.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDateIso]);

  const monthTitle = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const activeCaretakerNow = activeNowShifts[0] || null;
  const currentTargetName =
    roster.find((r) => r.id === targetCaretakerId)?.name || 'James K.';

  return (
    <div className="space-y-4">
      {/* Live Emergency On-Call Routing Header */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172033] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Radio
                className={`w-4 h-4 shrink-0 ${
                  activeCaretakerNow
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400'
                }`}
              />
              <span>On-Call Emergency Shift Calendar</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeCaretakerNow ? (
                <>
                  Active now: <strong className="text-slate-800 dark:text-slate-200">{activeCaretakerNow.caretaker_name}</strong> ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatHour(activeCaretakerNow.start_hour)}–{formatHour(activeCaretakerNow.end_hour)}
                  </span>{' '}
                  · {activeCaretakerNow.property_title}
                </>
              ) : (
                <>No caretaker currently on-call for {activePropertyTitle}.</>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleToggleOnCallNow()}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
              isTargetCaretakerOnCallNow
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-900 hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600 text-white'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>
              {isTargetCaretakerOnCallNow
                ? mode === 'caretaker'
                  ? 'On-Call Active Now (Pause)'
                  : `${currentTargetName} On-Call (Pause)`
                : mode === 'caretaker'
                ? 'Go On-Call Now'
                : `Put ${currentTargetName} On-Call`}
            </span>
          </button>
        </div>

        {/* Filter & Notification Delivery Controls */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {!lockedPropertyId && (
              <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Filter by property"
                  value={selectedPropertyId}
                  onChange={(e) => setSelectedPropertyId(e.target.value)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {PROPERTY_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {mode === 'property_manager' && roster.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Select caretaker to schedule"
                  value={selectedCaretakerId}
                  onChange={(e) => setSelectedCaretakerId(e.target.value)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {roster.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.role})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInstantSms((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                instantSms
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Emergency SMS {instantSms ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setInstantPush((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                instantPush
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Instant Push {instantPush ? 'On' : 'Off'}</span>
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div className="px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-900 dark:text-teal-200 flex items-center gap-2">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
      </div>

      {/* Main Split: Calendar Month View + Selected Date Hourly Schedule */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Left: Interactive Monthly Shift Calendar */}
        <div
          className={`p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172033] space-y-3 ${
            compact ? '' : 'lg:col-span-5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <CalendarIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>{monthTitle}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setViewMonth(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
                  setSelectedDateIso(todayIso);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
                }
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
                }
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-[48px]" />;
              }
              const cov = dayCoverageMap.get(cell.dateIso);
              const isSelected = cell.dateIso === selectedDateIso;
              const isToday = cell.dateIso === todayIso;

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDateIso(cell.dateIso)}
                  className={`min-h-[50px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : cov?.includesTarget
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100 hover:border-emerald-500'
                      : cov
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 text-slate-800 dark:text-slate-200 hover:border-slate-400'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/20 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-semibold tabular-nums">{cell.dayNum}</span>
                    {isToday && (
                      <span
                        className={`text-[9px] font-semibold ${
                          isSelected ? 'text-teal-100' : 'text-teal-600 dark:text-teal-400'
                        }`}
                      >
                        Now
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-mono tabular-nums truncate ${
                      isSelected
                        ? 'text-teal-100'
                        : cov
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {cov ? `${cov.totalHours}h` : '—'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Selected: {selectedDateHuman}</span>
            <span className="tabular-nums">
              {dayCoverageMap.get(selectedDateIso)?.totalHours || 0}h covered
            </span>
          </div>
        </div>

        {/* Right: Hourly On-Call Matrix & Shift Controls */}
        <div
          className={`p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172033] space-y-4 ${
            compact ? '' : 'lg:col-span-7'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                On-Call Hours · {selectedDateHuman}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Tap any hour or preset to mark {currentTargetName} on-call at {activePropertyTitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-teal-600" />
              <span>{showCustomForm ? 'Close Shift Form' : 'Add Shift Block'}</span>
            </button>
          </div>

          {/* Custom Shift Block Form */}
          {showCustomForm && (
            <form
              onSubmit={handleSaveCustomShift}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Shift Label
                  </label>
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="e.g. Weekend Duty"
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Start Hour
                  </label>
                  <select
                    value={customStartHour}
                    onChange={(e) => setCustomStartHour(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {formatHour(h)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    End Hour
                  </label>
                  <select
                    value={customEndHour}
                    onChange={(e) => setCustomEndHour(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {HOURS.map((h) => (
                      <option key={h + 1} value={h + 1}>
                        {formatHour(h + 1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Save On-Call Shift
                </button>
              </div>
            </form>
          )}

          {/* Quick Shift Presets */}
          <div className="flex flex-wrap gap-2">
            {SHIFT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isSaving}
                onClick={() => void handleApplyPreset(preset)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:border-teal-500 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                + {preset.label}
              </button>
            ))}
          </div>

          {/* 24-Hour Interactive Grid */}
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {hourlyStatus.map((slot) => {
              const isCurrentHour =
                selectedDateIso === todayIso && todayDate.getHours() === slot.hour;
              return (
                <button
                  key={slot.hour}
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleToggleHour(slot.hour)}
                  title={
                    slot.targetCovered
                      ? `On-call (${formatHour(slot.hour)}–${formatHour(slot.hour + 1)}) — tap to remove`
                      : `Off-duty — tap to mark ${currentTargetName} on-call`
                  }
                  className={`min-h-[44px] px-2 py-1.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                    slot.targetCovered
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : slot.otherCovering.length > 0
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[11px] font-mono font-semibold tabular-nums">
                      {formatHour(slot.hour)}
                    </span>
                    {isCurrentHour && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          slot.targetCovered ? 'bg-white' : 'bg-teal-600'
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] truncate ${
                      slot.targetCovered
                        ? 'text-teal-100 font-medium'
                        : slot.otherCovering.length > 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {slot.targetCovered
                      ? 'On-Call'
                      : slot.otherCovering.length > 0
                      ? slot.otherCovering[0].caretaker_name.split(' ')[0]
                      : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Shifts List for Selected Date */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
              <span>Scheduled Coverage ({selectedDateHuman})</span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {isLoading ? 'Loading...' : `${selectedDateShifts.length} shift(s)`}
              </span>
            </div>

            {selectedDateShifts.length === 0 ? (
              <div className="p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  No on-call caretaker scheduled on {selectedDateHuman}. Tap any hour above or use a preset to assign emergency coverage.
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDateShifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span className="font-mono tabular-nums">
                          {formatHour(shift.start_hour)} – {formatHour(shift.end_hour)}
                        </span>
                        <span>·</span>
                        <span className="truncate">{shift.caretaker_name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {shift.property_title} · {shift.caretaker_phone} ·{' '}
                        {shift.instant_emergency_sms ? 'Emergency SMS' : 'SMS Off'} ·{' '}
                        {shift.instant_emergency_push ? 'Instant Push' : 'Push Off'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleToggleShiftActive(shift)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          shift.is_on_call
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {shift.is_on_call ? 'On-Call Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleDeleteShift(shift.id)}
                        aria-label={`Delete ${shift.caretaker_name} shift`}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

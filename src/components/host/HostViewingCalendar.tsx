import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  MapPin,
  Plus,
  User,
  Phone,
  Building2,
  Lock,
  Unlock,
  Key,
  X,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { MOCK_PROPERTIES } from '../../data/mockData.ts';
import { Property } from '../../types/index.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import {
  CaretakerAvailabilityDb,
  CalendarSlotBooking,
  DAILY_VIEWING_TIME_SLOTS,
  toDateIso,
  addDays,
  formatReadableDate,
} from '../../data/caretakerAvailabilityDb.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';

export type { CalendarSlotBooking };

interface HostViewingCalendarProps {
  hostName: string;
  hostPhone: string;
  hostRoleLabel?: string;
  onBookingCreated?: (booking: CalendarSlotBooking, record: ViewingRequestRecord) => void;
  onStartCheckIn?: (booking: CalendarSlotBooking) => void;
}

const DAILY_TIME_SLOTS = DAILY_VIEWING_TIME_SLOTS;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HostViewingCalendar: React.FC<HostViewingCalendarProps> = ({
  hostName,
  hostPhone,
  hostRoleLabel = 'Caretaker',
  onBookingCreated,
  onStartCheckIn,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toDateIso(today), [today]);

  const [visibleMonth, setVisibleMonth] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [selectedSlotToBook, setSelectedSlotToBook] = useState<string | null>(null);

  const [bookings, setBookings] = useState<CalendarSlotBooking[]>(() =>
    CaretakerAvailabilityDb.getBookings()
  );
  const [blockedSlots, setBlockedSlots] = useState<string[]>(() =>
    CaretakerAvailabilityDb.getBlockedSlots()
  );

  useEffect(() => {
    const unsub = CaretakerAvailabilityDb.subscribe((snap) => {
      setBookings(snap.bookings);
      setBlockedSlots(snap.blockedSlots);
    });
    return () => unsub();
  }, []);

  // Direct booking form state
  const [propertyId, setPropertyId] = useState<string>(MOCK_PROPERTIES[0].id);
  const [hunterName, setHunterName] = useState<string>('');
  const [hunterPhone, setHunterPhone] = useState<string>('');
  const [viewingMode, setViewingMode] = useState<'escorted' | 'smart_lock'>('escorted');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [recentBookingConfirm, setRecentBookingConfirm] = useState<CalendarSlotBooking | null>(null);

  // Calendar grid days (leading blanks + days in month)
  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{
      dateIso: string | null;
      dayNum: number | null;
      isPast: boolean;
    }> = [];

    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ dateIso: null, dayNum: null, isPast: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(year, month, d);
      const iso = toDateIso(cellDate);
      cells.push({
        dateIso: iso,
        dayNum: d,
        isPast: iso < todayIso,
      });
    }
    return cells;
  }, [visibleMonth, todayIso]);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, CalendarSlotBooking[]>();
    for (const b of bookings) {
      if (b.status === 'CANCELLED') continue;
      const existing = map.get(b.dateIso) || [];
      existing.push(b);
      map.set(b.dateIso, existing);
    }
    return map;
  }, [bookings]);

  const selectedDayBookings = useMemo(
    () => bookingsByDate.get(selectedDateIso) || [],
    [bookingsByDate, selectedDateIso]
  );

  const selectedIsPast = selectedDateIso < todayIso;

  const openSlotCountForDay = useMemo(() => {
    if (selectedIsPast) return 0;
    return DAILY_TIME_SLOTS.filter((slot) => {
      const isBooked = selectedDayBookings.some((b) => b.timeSlot === slot);
      const isBlocked = blockedSlots.includes(`${selectedDateIso}::${slot}`);
      return !isBooked && !isBlocked;
    }).length;
  }, [selectedIsPast, selectedDayBookings, blockedSlots, selectedDateIso]);

  const handleToggleBlockSlot = (slot: string) => {
    CaretakerAvailabilityDb.toggleBlockSlot(selectedDateIso, slot);
    if (selectedSlotToBook === slot) {
      setSelectedSlotToBook(null);
    }
  };

  const handleCancelBooking = (bookingId: string) => {
    CaretakerAvailabilityDb.cancelBooking(bookingId);
  };

  const handleConfirmDirectBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedSlotToBook) {
      setFormError('Select an available time slot first.');
      return;
    }
    if (!hunterName.trim()) {
      setFormError('Enter the renter or client name for this viewing.');
      return;
    }
    const normalizedPhone = normalizePhoneToE164(hunterPhone, 'KE');
    if (!normalizedPhone) {
      setFormError('Enter a valid Kenyan mobile number starting with 7 or 1 (e.g. 712 345 678).');
      return;
    }

    const prop: Property =
      MOCK_PROPERTIES.find((p) => p.id === propertyId) || MOCK_PROPERTIES[0];

    const res = CaretakerAvailabilityDb.bookViewingSlot({
      property: prop,
      dateIso: selectedDateIso,
      timeSlot: selectedSlotToBook,
      hunterName: hunterName.trim(),
      hunterPhone: hunterPhone.trim(),
      hostName,
      hostPhone,
      hostType:
        hostRoleLabel === 'Landlord' ||
        hostRoleLabel === 'Agent' ||
        hostRoleLabel === 'Property Manager'
          ? hostRoleLabel
          : 'Caretaker',
      viewingMode,
      notes: notes.trim() || undefined,
    });

    if (!res.success || !res.booking || !res.record) {
      setFormError(res.error || 'Could not complete booking.');
      return;
    }

    setRecentBookingConfirm(res.booking);
    setSelectedSlotToBook(null);
    setHunterName('');
    setHunterPhone('');
    setNotes('');

    onBookingCreated?.(res.booking, res.record);
  };

  const monthTitle = visibleMonth.toLocaleDateString('en-KE', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="roomee-glass-panel rounded-3xl overflow-hidden transition-colors">
      {/* Header */}
      <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center border border-[#14B8A6]/30 shrink-0">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC] leading-tight">
              Interactive Viewing Calendar
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Pick a date and available time slot to book a viewing directly
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            setSelectedDateIso(todayIso);
            setSelectedSlotToBook(null);
          }}
          className="px-3 py-1.5 rounded-xl roomee-glass-card hover:border-[#14B8A6]/40 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Today
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Recent Confirmation Banner */}
        {recentBookingConfirm && (
          <div className="p-3.5 rounded-2xl bg-[#0F766E]/10 border border-[#14B8A6]/30 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5 min-w-0">
                <p className="font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                  Viewing Booked · {formatReadableDate(recentBookingConfirm.dateIso)} at {recentBookingConfirm.timeSlot}
                </p>
                <p className="text-slate-700 dark:text-slate-200">
                  {recentBookingConfirm.hunterName} · {recentBookingConfirm.propertyTitle} ({recentBookingConfirm.unitNumber}) · Check-in PIN:{' '}
                  <span className="font-mono font-bold tabular-nums">{recentBookingConfirm.viewingPin}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecentBookingConfirm(null)}
              className="text-[#0F766E] dark:text-[#14B8A6] hover:opacity-75 cursor-pointer shrink-0"
              aria-label="Dismiss booking notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Month Controls */}
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {monthTitle}
          </h4>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1)
                )
              }
              className="w-8 h-8 rounded-xl roomee-glass-card hover:border-[#14B8A6]/40 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setVisibleMonth(
                  new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1)
                )
              }
              className="w-8 h-8 rounded-xl roomee-glass-card hover:border-[#14B8A6]/40 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Column Calendar Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((wd) => (
              <span
                key={wd}
                className="text-[11px] font-medium text-slate-400 dark:text-[#94A3B8] py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateIso || cell.dayNum === null) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }

              const dayBookings = bookingsByDate.get(cell.dateIso) || [];
              const isSelected = cell.dateIso === selectedDateIso;
              const isToday = cell.dateIso === todayIso;

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => {
                    setSelectedDateIso(cell.dateIso!);
                    setSelectedSlotToBook(null);
                    setFormError(null);
                  }}
                  className={`h-11 rounded-xl flex flex-col items-center justify-center relative transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-[#0F766E] border-[#14B8A6] text-white shadow-md shadow-[#0F766E]/25'
                      : isToday
                      ? 'bg-[#0F766E]/10 border-[#14B8A6]/50 text-[#0F766E] dark:text-[#14B8A6]'
                      : cell.isPast
                      ? 'bg-slate-200/30 dark:bg-white/[0.02] border-transparent text-slate-400 dark:text-slate-600'
                      : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-[#14B8A6]/50'
                  }`}
                >
                  <span className="text-xs font-semibold leading-none tabular-nums">
                    {cell.dayNum}
                  </span>
                  <div className="flex items-center gap-0.5 mt-1 h-1.5">
                    {dayBookings.slice(0, 3).map((b) => (
                      <span
                        key={b.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-teal-200' : 'bg-[#14B8A6]'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Summary + Slot Legend */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] block">
                {formatReadableDate(selectedDateIso)}
                {selectedDateIso === todayIso ? ' (Today)' : ''}
              </span>
              <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                {selectedIsPast
                  ? 'Past date — select today or an upcoming date to book'
                  : `${openSlotCountForDay} open slots · ${selectedDayBookings.length} booked`}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Open
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                Booked
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                Blocked
              </span>
            </div>
          </div>

          {/* Interactive Time Slot Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DAILY_TIME_SLOTS.map((slot) => {
              const bookedItem = selectedDayBookings.find((b) => b.timeSlot === slot);
              const isBlocked = blockedSlots.includes(`${selectedDateIso}::${slot}`);
              const isPickedForBooking = selectedSlotToBook === slot;

              if (bookedItem) {
                return (
                  <div
                    key={slot}
                    className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800 dark:text-sky-200">
                        <Clock className="w-3.5 h-3.5 text-sky-500" />
                        <span className="tabular-nums">{slot}</span>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-800 dark:text-sky-200">
                        Booked
                      </span>
                    </div>

                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {bookedItem.propertyTitle} · {bookedItem.unitNumber}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 flex items-center gap-1 truncate">
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{bookedItem.hunterName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-[11px] tabular-nums">PIN {bookedItem.viewingPin}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      {onStartCheckIn && (
                        <button
                          type="button"
                          onClick={() => onStartCheckIn(bookedItem)}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Key className="w-3 h-3" />
                          <span>Check In</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(bookedItem.id)}
                        className="px-2.5 py-1.5 rounded-xl roomee-glass-card hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-400 text-slate-600 dark:text-slate-300 text-[11px] font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              }

              if (isBlocked) {
                return (
                  <div
                    key={slot}
                    className="p-3 rounded-2xl bg-slate-200/50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <div>
                        <span className="font-semibold block tabular-nums">{slot}</span>
                        <span className="text-[11px]">Unavailable / Break</span>
                      </div>
                    </div>
                    {!selectedIsPast && (
                      <button
                        type="button"
                        onClick={() => handleToggleBlockSlot(slot)}
                        className="px-2.5 py-1.5 rounded-xl roomee-glass-card text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/50 cursor-pointer flex items-center gap-1"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Open</span>
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={slot}
                  className={`p-3 rounded-2xl border transition-colors flex items-center justify-between gap-2 ${
                    isPickedForBooking
                      ? 'bg-[#0F766E]/10 border-[#14B8A6] ring-1 ring-[#14B8A6]/40'
                      : selectedIsPast
                      ? 'bg-slate-200/40 dark:bg-white/[0.03] border-slate-200/50 dark:border-white/5 opacity-60'
                      : 'roomee-glass-card hover:border-[#14B8A6]/50'
                  }`}
                >
                  <button
                    type="button"
                    disabled={selectedIsPast}
                    onClick={() => {
                      setSelectedSlotToBook(isPickedForBooking ? null : slot);
                      setFormError(null);
                    }}
                    className="flex-1 text-left flex items-center gap-2.5 cursor-pointer disabled:cursor-not-allowed min-w-0"
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isPickedForBooking
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6]'
                      }`}
                    >
                      {isPickedForBooking ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] block tabular-nums">
                        {slot}
                      </span>
                      <span className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-medium block truncate">
                        {isPickedForBooking ? 'Selected — fill details below' : 'Available · Book slot'}
                      </span>
                    </div>
                  </button>

                  {!selectedIsPast && (
                    <button
                      type="button"
                      onClick={() => handleToggleBlockSlot(slot)}
                      title="Mark time slot unavailable"
                      className="px-2 py-1 rounded-lg text-[11px] text-slate-500 dark:text-[#94A3B8] hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      Block
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Direct Viewing Booking Form */}
        {selectedSlotToBook && !selectedIsPast && (
          <form
            onSubmit={handleConfirmDirectBooking}
            className="p-4 rounded-2xl roomee-glass-card border-[#14B8A6]/50 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Book Viewing · {formatReadableDate(selectedDateIso)} at {selectedSlotToBook}
                </h4>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Assign an authorized unit and renter details to lock this slot
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSlotToBook(null)}
                className="w-7 h-7 rounded-full roomee-glass-card flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer shrink-0"
                aria-label="Close booking form"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Property &amp; Unit
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl roomee-glass-input text-xs font-medium"
                  >
                    {MOCK_PROPERTIES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.unitNumber}) · {p.neighborhood} · KSh {p.rentMonthly.toLocaleString()}/mo
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Renter / Hunter Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={hunterName}
                      onChange={(e) => setHunterName(e.target.value)}
                      placeholder="e.g. Brian Ochieng"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl roomee-glass-input text-xs"
                    />
                  </div>
                </div>

                <div>
                  <PhoneInput
                    id="host-calendar-hunter-phone"
                    label="Kenyan Mobile Number"
                    compact
                    showE164Preview={false}
                    defaultCountryIso="KE"
                    value={hunterPhone}
                    onChange={(val) => setHunterPhone(val)}
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Viewing Access Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setViewingMode('escorted')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      viewingMode === 'escorted'
                        ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                        : 'roomee-glass-card text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="font-semibold block">Escorted Tour</span>
                    <span className="text-[11px] opacity-80 block">
                      Host meets renter on-site
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingMode('smart_lock')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      viewingMode === 'smart_lock'
                        ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                        : 'roomee-glass-card text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="font-semibold block">Smart Lock Window</span>
                    <span className="text-[11px] opacity-80 block">
                      PIN-verified self-entry
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  Arrival Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Gate pass ready, ask for House 3B"
                  className="w-full px-3 py-2 rounded-xl roomee-glass-input text-xs"
                />
              </div>

              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs">
                  {formError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                  Generates 4-digit arrival PIN automatically
                </span>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold shadow-sm cursor-pointer shrink-0"
                >
                  Confirm &amp; Book Viewing
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

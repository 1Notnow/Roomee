import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
  CheckCircle2,
  Lock,
  User,
  Phone,
  ShieldCheck,
  Key,
  XCircle,
  Video,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  CaretakerAvailabilityDb,
  CalendarSlotBooking,
  DAILY_VIEWING_TIME_SLOTS,
  toDateIso,
  formatReadableDate,
} from '../../data/caretakerAvailabilityDb.ts';
import { authClient } from '../../services/authClient.ts';
import { CURRENT_HUNTER } from '../../data/mockData.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface PropertyCalendarBookingPanelProps {
  property: Property;
  caretakerName: string;
  caretakerPhone?: string;
  onBookingConfirmed?: (booking: CalendarSlotBooking, record: ViewingRequestRecord) => void;
}

export const PropertyCalendarBookingPanel: React.FC<PropertyCalendarBookingPanelProps> = ({
  property,
  caretakerName,
  caretakerPhone,
  onBookingConfirmed,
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
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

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

  const storedUser = authClient.getStoredUser();
  const [tenantName, setTenantName] = useState<string>(
    storedUser?.fullName || CURRENT_HUNTER.name
  );
  const [tenantPhone, setTenantPhone] = useState<string>(
    storedUser?.phoneE164 || CURRENT_HUNTER.phone || '+254 712 345 678'
  );
  const [viewingMode, setViewingMode] = useState<'escorted' | 'smart_lock' | 'virtual_tour'>('escorted');
  const [virtualPlatform, setVirtualPlatform] = useState<'roomee_video' | 'whatsapp_video' | 'google_meet' | 'zoom'>('roomee_video');
  const [notes, setNotes] = useState<string>('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [latestBooking, setLatestBooking] = useState<CalendarSlotBooking | null>(null);

  // Calendar grid cells for visible month
  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{
      dateIso: string | null;
      dayNum: number | null;
      isPast: boolean;
      openCount: number;
    }> = [];

    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ dateIso: null, dayNum: null, isPast: false, openCount: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toDateIso(new Date(year, month, d));
      const isPast = iso < todayIso;
      const openCount = isPast
        ? 0
        : DAILY_VIEWING_TIME_SLOTS.filter((slot) => {
            if (blockedSlots.includes(`${iso}::${slot}`)) return false;
            const active = bookings.filter(
              (b) => b.status !== 'CANCELLED' && b.dateIso === iso && b.timeSlot === slot
            );
            const bookedSameUnit = active.some((b) => b.propertyId === property.id);
            const bookedCaretaker = active.some(
              (b) =>
                !b.caretakerName ||
                b.caretakerName.toLowerCase() === caretakerName.toLowerCase()
            );
            return !bookedSameUnit && !bookedCaretaker;
          }).length;

      cells.push({ dateIso: iso, dayNum: d, isPast, openCount });
    }
    return cells;
  }, [visibleMonth, todayIso, bookings, blockedSlots, property.id, caretakerName]);

  // Evaluate slots for selected date
  const slotStates = useMemo(() => {
    return DAILY_VIEWING_TIME_SLOTS.map((slot) => ({
      slot,
      state: CaretakerAvailabilityDb.getSlotState(
        selectedDateIso,
        slot,
        property.id,
        caretakerName
      ),
    }));
  }, [selectedDateIso, property.id, caretakerName, bookings, blockedSlots]);

  const openSlotsTodayCount = useMemo(
    () => slotStates.filter((s) => s.state.status === 'AVAILABLE').length,
    [slotStates]
  );

  const upcomingUnitBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.propertyId === property.id &&
          b.status !== 'CANCELLED' &&
          b.dateIso >= todayIso
      ),
    [bookings, property.id, todayIso]
  );

  const monthTitle = visibleMonth.toLocaleDateString('en-KE', {
    month: 'long',
    year: 'numeric',
  });

  const handleConfirmSlotBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);

    if (!selectedSlot) {
      setBookingError('Please select an available viewing time slot.');
      return;
    }
    if (!tenantName.trim()) {
      setBookingError('Please enter your full name.');
      return;
    }
    const normalizedPhone = normalizePhoneToE164(tenantPhone, 'KE');
    if (!normalizedPhone) {
      setBookingError('Please enter a valid mobile number starting with 7 or 1 (e.g. 712 345 678).');
      return;
    }

    const res = CaretakerAvailabilityDb.bookViewingSlot({
      property,
      dateIso: selectedDateIso,
      timeSlot: selectedSlot,
      hunterName: tenantName.trim(),
      hunterPhone: tenantPhone.trim(),
      hostName: caretakerName,
      hostPhone: caretakerPhone || property.caretaker?.phone,
      hostType: 'Caretaker',
      viewingMode,
      virtualPlatform: viewingMode === 'virtual_tour' ? virtualPlatform : undefined,
      notes: notes.trim() || undefined,
    });

    if (!res.success || !res.booking || !res.record) {
      setBookingError(res.error || 'Selected time slot is no longer available.');
      return;
    }

    setLatestBooking(res.booking);
    setSelectedSlot(null);
    setNotes('');
    onBookingConfirmed?.(res.booking, res.record);
  };

  const handleCancelBooking = (bookingId: string) => {
    CaretakerAvailabilityDb.cancelBooking(bookingId);
    if (latestBooking?.id === bookingId) {
      setLatestBooking(null);
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-[#0B1220]/70 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-4 select-text">
      {/* Sync Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
            <span>Select Date &amp; Caretaker Time Slot</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Synced live with {caretakerName} · {openSlotsTodayCount} open on{' '}
            {formatReadableDate(selectedDateIso)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            setSelectedDateIso(todayIso);
            setSelectedSlot(null);
            setBookingError(null);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
        >
          Today
        </button>
      </div>

      {/* Confirmed Booking Receipt */}
      {latestBooking && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-emerald-950 dark:text-emerald-200">
                  Viewing Confirmed · {formatReadableDate(latestBooking.dateIso)} at{' '}
                  {latestBooking.timeSlot}
                </p>
                <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                  Caretaker {caretakerName} has this slot locked on their calendar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLatestBooking(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer shrink-0"
              aria-label="Dismiss confirmation"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/70 text-xs">
            <span className="text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Arrival Check-In PIN:</span>
              <strong className="font-mono tracking-wider">{latestBooking.viewingPin}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleCancelBooking(latestBooking.id)}
              className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
            >
              Cancel slot
            </button>
          </div>
        </div>
      )}

      {/* Month Navigator */}
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-900 dark:text-white">{monthTitle}</h4>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setVisibleMonth(
                new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1)
              )
            }
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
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
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 7-Column Calendar Grid */}
      <div>
        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-[10px] font-medium text-slate-400 dark:text-slate-500 py-0.5"
            >
              {day}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((cell, idx) => {
            if (!cell.dateIso || cell.dayNum === null) {
              return <div key={`blank-${idx}`} className="h-10" />;
            }

            const isSelected = cell.dateIso === selectedDateIso;
            const isToday = cell.dateIso === todayIso;
            const isFull = !cell.isPast && cell.openCount === 0;

            return (
              <button
                key={cell.dateIso}
                type="button"
                disabled={cell.isPast}
                onClick={() => {
                  setSelectedDateIso(cell.dateIso!);
                  setSelectedSlot(null);
                  setBookingError(null);
                }}
                className={`h-10 rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : cell.isPast
                    ? 'bg-slate-100/60 dark:bg-slate-900/40 border-transparent text-slate-300 dark:text-slate-600'
                    : isToday
                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                    : 'bg-white dark:bg-[#172033] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#0F766E]'
                }`}
              >
                <span className="text-xs font-semibold tabular-nums leading-none">
                  {cell.dayNum}
                </span>
                {!cell.isPast && (
                  <span
                    className={`w-1.5 h-1 rounded-full mt-1 ${
                      isSelected
                        ? 'bg-teal-200'
                        : isFull
                        ? 'bg-slate-300 dark:bg-slate-600'
                        : 'bg-emerald-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Time Slots Grid for Selected Date */}
      <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {formatReadableDate(selectedDateIso)} Time Slots
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {openSlotsTodayCount} available
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {slotStates.map(({ slot, state }) => {
            const isAvailable = state.status === 'AVAILABLE';
            const isSelected = selectedSlot === slot;

            let subLabel = 'Available';
            if (state.status === 'BOOKED_THIS_UNIT') subLabel = 'Unit booked';
            else if (state.status === 'BOOKED_OTHER_UNIT') subLabel = 'Caretaker busy';
            else if (state.status === 'CARETAKER_BLOCKED') subLabel = 'Unavailable';
            else if (state.status === 'PAST') subLabel = 'Past window';
            else if (isSelected) subLabel = 'Selected';

            return (
              <button
                key={slot}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  setSelectedSlot(isSelected ? null : slot);
                  setBookingError(null);
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : isAvailable
                    ? 'bg-white dark:bg-[#172033] border-slate-200 dark:border-slate-700 hover:border-[#0F766E] text-slate-900 dark:text-slate-100'
                    : 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <span className="text-xs font-semibold block tabular-nums">{slot}</span>
                  <span
                    className={`text-[10px] block truncate ${
                      isSelected
                        ? 'text-teal-100'
                        : isAvailable
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {subLabel}
                  </span>
                </div>

                {isSelected ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : isAvailable ? (
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tenant Booking Confirmation Form (when an open slot is selected) */}
      {selectedSlot && (
        <form
          onSubmit={handleConfirmSlotBooking}
          className="p-3.5 rounded-xl bg-white dark:bg-[#172033] border border-[#0F766E]/60 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Book {formatReadableDate(selectedDateIso)} · {selectedSlot}
            </span>
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Change slot
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setViewingMode('escorted')}
              className={`min-h-[40px] p-2 rounded-xl border text-left text-[11px] transition-colors cursor-pointer ${
                viewingMode === 'escorted'
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-[#0F766E] text-[#0F766E] dark:text-teal-200 font-semibold'
                  : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="block truncate">Escorted</span>
              <span className="text-[10px] opacity-75 font-normal block truncate">
                Meet {caretakerName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewingMode('smart_lock')}
              className={`min-h-[40px] p-2 rounded-xl border text-left text-[11px] transition-colors cursor-pointer ${
                viewingMode === 'smart_lock'
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-[#0F766E] text-[#0F766E] dark:text-teal-200 font-semibold'
                  : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="block truncate">Smart Lock</span>
              <span className="text-[10px] opacity-75 font-normal block truncate">
                Self-entry PIN
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewingMode('virtual_tour')}
              className={`min-h-[40px] p-2 rounded-xl border text-left text-[11px] transition-colors cursor-pointer ${
                viewingMode === 'virtual_tour'
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-[#0F766E] text-[#0F766E] dark:text-teal-200 font-semibold'
                  : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="flex items-center gap-1 truncate">
                <Video className="w-3 h-3 shrink-0" />
                <span>Virtual Tour</span>
              </span>
              <span className="text-[10px] opacity-75 font-normal block truncate">
                Live video
              </span>
            </button>
          </div>

          {viewingMode === 'virtual_tour' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'roomee_video', label: 'Roomee Live' },
                  { id: 'whatsapp_video', label: 'WhatsApp' },
                  { id: 'google_meet', label: 'Google Meet' },
                  { id: 'zoom', label: 'Zoom' },
                ] as const
              ).map((plat) => (
                <button
                  key={plat.id}
                  type="button"
                  onClick={() => setVirtualPlatform(plat.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    virtualPlatform === plat.id
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {plat.label}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 text-xs">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                placeholder="Your full name"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden focus:border-[#0F766E]"
              />
            </div>

            <PhoneInput
              id="calendar-booking-phone"
              label=""
              compact
              showE164Preview={false}
              defaultCountryIso="KE"
              value={tenantPhone}
              onChange={(val) => setTenantPhone(val)}
            />

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for caretaker (e.g. gate pass)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden focus:border-[#0F766E]"
            />
          </div>

          {bookingError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {bookingError}
            </p>
          )}

          <div className="space-y-2 pt-0.5">
            <button
              type="submit"
              className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Confirm Booking · {formatReadableDate(selectedDateIso)} at {selectedSlot}
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Free cancellation up to 1 hour before arrival.</span>
            </p>
          </div>
        </form>
      )}

      {/* Existing Upcoming Bookings for this Property */}
      {upcomingUnitBookings.length > 0 && (
        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Scheduled Viewings for {property.unitNumber || property.title}
          </p>
          <div className="space-y-1.5">
            {upcomingUnitBookings.map((b) => (
              <div
                key={b.id}
                className="p-2.5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 truncate tabular-nums">
                    <span>{formatReadableDate(b.dateIso)} · {b.timeSlot}</span>
                    {b.viewingMode === 'virtual_tour' && (
                      <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 text-[10px] font-bold">
                        Virtual
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                    {b.hunterName} · PIN <span className="font-mono">{b.viewingPin}</span>
                    {b.virtualJoinUrl ? ` · ${b.virtualJoinUrl}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCancelBooking(b.id)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RotateCcw,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  BnbBookingsDb,
  getBookedNightsForProperty,
  hasBlockedNightInRange,
  toBnbDateIso,
  calculateBnbPricing,
} from '../../data/bnbBookingsDb.ts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatReadableShort(iso: string): string {
  if (!iso) return 'Select date';
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface BnbAvailabilityCalendarProps {
  property: Property;
  checkInDate: string;
  checkOutDate: string;
  onSelectDates: (checkInDate: string, checkOutDate: string) => void;
  compact?: boolean;
}

export const BnbAvailabilityCalendar: React.FC<BnbAvailabilityCalendarProps> = ({
  property,
  checkInDate,
  checkOutDate,
  onSelectDates,
  compact = false,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toBnbDateIso(today), [today]);

  const [visibleMonth, setVisibleMonth] = useState<Date>(() => {
    if (checkInDate) {
      const [y, m] = checkInDate.split('-').map((n) => parseInt(n, 10));
      if (y && m) return new Date(y, m - 1, 1);
    }
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectionMessage, setSelectionMessage] = useState<string | null>(null);
  const [availabilityVersion, setAvailabilityVersion] = useState(0);

  // Real-time subscription to live BNB bookings (instant update on book or cancel)
  useEffect(() => {
    const unsub = BnbBookingsDb.subscribe(() => {
      setAvailabilityVersion((v) => v + 1);
    });
    return () => unsub();
  }, []);

  const bookedNights = useMemo(
    () => getBookedNightsForProperty(property.id),
    [property.id, availabilityVersion]
  );

  const minNights = Math.max(1, property.minNights || 1);
  const isPickingCheckout = Boolean(checkInDate && !checkOutDate);

  const monthLabel = useMemo(
    () =>
      visibleMonth.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [visibleMonth]
  );

  const canGoPrevMonth =
    visibleMonth.getFullYear() > today.getFullYear() ||
    (visibleMonth.getFullYear() === today.getFullYear() &&
      visibleMonth.getMonth() > today.getMonth());

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{
      dateIso: string | null;
      dayNum: number | null;
      isPast: boolean;
      isToday: boolean;
      isBookedNight: boolean;
      canBeCheckoutBoundary: boolean;
    }> = [];

    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({
        dateIso: null,
        dayNum: null,
        isPast: false,
        isToday: false,
        isBookedNight: false,
        canBeCheckoutBoundary: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(year, month, day);
      const dateIso = toBnbDateIso(dt);
      const isPast = dateIso < todayIso;
      const isToday = dateIso === todayIso;
      const isBookedNight = bookedNights.has(dateIso);

      // A booked night can still serve as a valid morning check-out boundary
      // if the user already picked an earlier check-in and all nights in [checkIn, dateIso) are open.
      const canBeCheckoutBoundary =
        isPickingCheckout &&
        isBookedNight &&
        dateIso > checkInDate &&
        !hasBlockedNightInRange(property.id, checkInDate, dateIso);

      cells.push({
        dateIso,
        dayNum: day,
        isPast,
        isToday,
        isBookedNight,
        canBeCheckoutBoundary,
      });
    }

    return cells;
  }, [
    visibleMonth,
    todayIso,
    bookedNights,
    isPickingCheckout,
    checkInDate,
    property.id,
  ]);

  const openNightsInMonth = useMemo(
    () =>
      calendarDays.filter(
        (c) => c.dateIso && !c.isPast && !c.isBookedNight
      ).length,
    [calendarDays]
  );

  const handleDayClick = (cell: {
    dateIso: string | null;
    isPast: boolean;
    isBookedNight: boolean;
    canBeCheckoutBoundary: boolean;
  }) => {
    if (!cell.dateIso || cell.isPast) return;
    setSelectionMessage(null);

    const clickedIso = cell.dateIso;

    // Starting fresh check-in selection (or restarting because clicked <= checkIn or both already set)
    if (!checkInDate || (checkInDate && checkOutDate) || clickedIso <= checkInDate) {
      if (cell.isBookedNight) {
        setSelectionMessage('That night is already booked. Pick an open green date for check-in.');
        return;
      }
      onSelectDates(clickedIso, '');
      return;
    }

    // Completing check-out selection
    if (cell.isBookedNight && !cell.canBeCheckoutBoundary) {
      setSelectionMessage('Selected stay crosses already-booked nights. Pick an earlier checkout or new check-in.');
      return;
    }

    if (hasBlockedNightInRange(property.id, checkInDate, clickedIso)) {
      setSelectionMessage('Selected dates overlap with booked nights. Choose contiguous open nights.');
      return;
    }

    const nightsCount = Math.round(
      (Date.parse(clickedIso) - Date.parse(checkInDate)) / (1000 * 60 * 60 * 24)
    );
    if (nightsCount < minNights) {
      setSelectionMessage(
        `Minimum stay is ${minNights} night${minNights > 1 ? 's' : ''} for this BNB.`
      );
      return;
    }

    onSelectDates(checkInDate, clickedIso);
  };

  const pricingPreview = useMemo(() => {
    if (!checkInDate || !checkOutDate) return null;
    return calculateBnbPricing(property, checkInDate, checkOutDate);
  }, [property, checkInDate, checkOutDate]);

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700/80 ${
        compact ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-4 space-y-3'
      }`}
    >
      {/* Live Status Header & Month Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              Live Availability
            </span>
            <span className="text-[11px] text-slate-400">·</span>
            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium tabular-nums truncate">
              {openNightsInMonth} open nights
            </span>
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            {monthLabel}
          </h4>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {(checkInDate || checkOutDate) && (
            <button
              type="button"
              onClick={() => {
                setSelectionMessage(null);
                onSelectDates('', '');
              }}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
              title="Clear selected dates"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="button"
            disabled={!canGoPrevMonth}
            onClick={() =>
              setVisibleMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              )
            }
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setVisibleMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              )
            }
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selected Check-in / Check-out Pills */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className={`px-3 py-2 rounded-xl border text-left transition-colors ${
            !checkInDate
              ? 'border-[#0F766E] bg-teal-50/70 dark:bg-teal-950/40'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#172033]'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <CalendarDays className="w-3 h-3 text-[#0F766E] dark:text-teal-400" />
            <span>Check-in</span>
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-white block mt-0.5 tabular-nums">
            {checkInDate ? formatReadableShort(checkInDate) : 'Tap open date'}
          </span>
        </div>

        <div
          className={`px-3 py-2 rounded-xl border text-left transition-colors ${
            isPickingCheckout
              ? 'border-[#0F766E] bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-[#0F766E]/30'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#172033]'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <CalendarDays className="w-3 h-3 text-[#0F766E] dark:text-teal-400" />
            <span>Check-out</span>
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-white block mt-0.5 tabular-nums">
            {checkOutDate
              ? formatReadableShort(checkOutDate)
              : isPickingCheckout
              ? 'Tap checkout date'
              : 'Select check-out'}
          </span>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center pt-1">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 py-1"
          >
            {day}
          </div>
        ))}

        {/* Day Cells */}
        {calendarDays.map((cell, idx) => {
          if (!cell.dateIso || cell.dayNum === null) {
            return <div key={`empty_${idx}`} className="h-9" />;
          }

          const isCheckIn = cell.dateIso === checkInDate;
          const isCheckOut = cell.dateIso === checkOutDate;
          const isInRange =
            Boolean(checkInDate && checkOutDate) &&
            cell.dateIso > checkInDate &&
            cell.dateIso < checkOutDate;

          const isDisabled =
            cell.isPast || (cell.isBookedNight && !cell.canBeCheckoutBoundary);

          return (
            <button
              key={cell.dateIso}
              type="button"
              disabled={isDisabled}
              onClick={() => handleDayClick(cell)}
              title={
                cell.isPast
                  ? 'Past date'
                  : cell.canBeCheckoutBoundary
                  ? 'Available for morning check-out only'
                  : cell.isBookedNight
                  ? 'Already booked'
                  : `Available · KSh ${(property.nightlyRate || property.rentMonthly).toLocaleString()}/night`
              }
              className={`relative h-9 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition-all tabular-nums ${
                isCheckIn || isCheckOut
                  ? 'bg-[#0F766E] text-white font-bold shadow-sm cursor-pointer ring-2 ring-teal-300/60'
                  : isInRange
                  ? 'bg-teal-100 dark:bg-teal-900/50 text-[#0F766E] dark:text-teal-200 cursor-pointer'
                  : cell.isPast
                  ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                  : cell.canBeCheckoutBoundary
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-dashed border-amber-400 cursor-pointer hover:bg-amber-100'
                  : cell.isBookedNight
                  ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-400 dark:text-rose-500/80 line-through cursor-not-allowed'
                  : 'bg-slate-50 dark:bg-[#172033] hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 cursor-pointer'
              }`}
            >
              <span>{cell.dayNum}</span>
              {cell.isToday && !isCheckIn && !isCheckOut && (
                <span className="w-1 h-1 rounded-full bg-[#0F766E] dark:bg-teal-400 absolute bottom-1" />
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Feedback / Validation Notice */}
      {selectionMessage && (
        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-medium text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{selectionMessage}</span>
        </div>
      )}

      {/* Legend + Live Price Estimate */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-slate-100 dark:bg-[#172033] border border-slate-300 dark:border-slate-600" />
            <span>Open</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-[#0F766E]" />
            <span>Selected</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800" />
            <span>Booked</span>
          </span>
        </div>

        {pricingPreview ? (
          <span className="font-bold text-[#0F766E] dark:text-teal-300 flex items-center gap-1 tabular-nums">
            <Sparkles className="w-3 h-3" />
            <span>
              {pricingPreview.nights}n · KSh {pricingPreview.totalAmount.toLocaleString()} est.
            </span>
          </span>
        ) : (
          <span className="text-slate-400 font-medium">
            Min {minNights} night{minNights > 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  );
};

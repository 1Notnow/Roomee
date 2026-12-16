import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  MapPin,
  CalendarClock,
  Zap,
  CheckCircle2,
  Eye,
  Navigation,
  ChevronRight,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  LatLngPoint,
  NearbyAvailableSlotSuggestion,
  findNearbyAvailableSlots,
} from '../../utils/locationProximity.ts';
import {
  CalendarSlotBooking,
  CaretakerAvailabilityDb,
  formatReadableDate,
} from '../../data/caretakerAvailabilityDb.ts';
import { authClient } from '../../services/authClient.ts';
import { CURRENT_HUNTER } from '../../data/mockData.ts';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { getListingUnitLabel, getPriceSuffix } from '../../utils/propertyLabels.ts';

interface NearbySlotsSuggestionsProps {
  variant: 'sheet' | 'inline';
  isOpen?: boolean;
  onClose?: () => void;
  properties: Property[];
  anchorCoords?: LatLngPoint | null;
  locationLabel: string;
  activeMode?: 'Rent' | 'Buy' | 'BNB' | 'Commercial' | 'All';
  onSelectProperty: (property: Property) => void;
  onRequestInstantViewing: (property: Property, record?: ViewingRequestRecord) => void;
  onBookBnb?: (property: Property) => void;
  onChangeLocation?: () => void;
  onSlotBooked?: (booking: CalendarSlotBooking, record: ViewingRequestRecord) => void;
}

const RADIUS_OPTIONS = [3, 5, 10, 25] as const;

export const NearbySlotsSuggestions: React.FC<NearbySlotsSuggestionsProps> = ({
  variant,
  isOpen = true,
  onClose,
  properties,
  anchorCoords,
  locationLabel,
  activeMode = 'All',
  onSelectProperty,
  onRequestInstantViewing,
  onBookBnb,
  onChangeLocation,
  onSlotBooked,
}) => {
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [dayFilter, setDayFilter] = useState<'today' | 'tomorrow'>('today');
  const [availabilityTick, setAvailabilityTick] = useState(0);
  const [confirmedBooking, setConfirmedBooking] = useState<CalendarSlotBooking | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = CaretakerAvailabilityDb.subscribe(() => {
      setAvailabilityTick((t) => t + 1);
    });
    return () => unsub();
  }, []);

  const suggestions = useMemo<NearbyAvailableSlotSuggestion[]>(() => {
    void availabilityTick;
    return findNearbyAvailableSlots(properties, anchorCoords, {
      maxRadiusKm: radiusKm,
      mode: activeMode,
      limit: variant === 'inline' ? 6 : 12,
    });
  }, [properties, anchorCoords, radiusKm, activeMode, variant, availabilityTick]);

  const handleBookSlot = (item: NearbyAvailableSlotSuggestion, slotTime: string) => {
    setBookingError(null);
    const user = authClient.getStoredUser();
    const hunterName = user?.fullName || CURRENT_HUNTER.name;
    const rawPhone = user?.phoneE164 || CURRENT_HUNTER.phone || '+254712345678';
    const safePhone = normalizePhoneToE164(rawPhone, 'KE') || '+254712345678';
    const targetDateIso = dayFilter === 'today' ? item.todayIso : item.tomorrowIso;

    const result = CaretakerAvailabilityDb.bookViewingSlot({
      property: item.property,
      dateIso: targetDateIso,
      timeSlot: slotTime,
      hunterName,
      hunterPhone: safePhone,
      hostName: item.property.caretaker?.name || 'Verified Host',
      hostPhone: item.property.caretaker?.phone,
      hostType: 'Caretaker',
      viewingMode: item.property.smartLockId ? 'smart_lock' : 'escorted',
      notes: `Booked from nearby suggestions near ${locationLabel}`,
    });

    if (!result.success || !result.booking || !result.record) {
      setBookingError(result.error || 'Selected time slot is no longer available.');
      return;
    }

    setConfirmedBooking(result.booking);
    onSlotBooked?.(result.booking, result.record);
  };

  if (variant === 'sheet' && !isOpen) {
    return null;
  }

  const totalSlotsVisible = suggestions.reduce((sum, item) => {
    const slots = dayFilter === 'today' ? item.todaySlots : item.tomorrowSlots;
    return sum + slots.length;
  }, 0);

  const renderCard = (item: NearbyAvailableSlotSuggestion, compact: boolean) => {
    const prop = item.property;
    const daySlots = dayFilter === 'today' ? item.todaySlots : item.tomorrowSlots;
    const displayPrice =
      prop.mode === 'bnb' ? prop.nightlyRate || prop.rentMonthly : prop.rentMonthly;

    return (
      <div
        key={prop.id}
        className={`group roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl p-3.5 flex flex-col justify-between gap-3 hover:border-[#14B8A6] ${
          compact ? 'w-[300px] sm:w-[320px] shrink-0 snap-start' : 'w-full'
        }`}
      >
        <div className="space-y-2.5">
          {/* Top row: Image + Title + Distance */}
          <div className="flex items-start gap-3">
            <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
              <img
                src={
                  prop.images?.[0] ||
                  '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'
                }
                alt={prop.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover roomee-card-img-zoom"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums whitespace-nowrap">
                  {item.distanceKm.toFixed(1)} km · ~{item.distanceMins} min
                </span>
                {item.instantTourReady && (
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    Instant Ready
                  </span>
                )}
              </div>

              <h4
                onClick={() => onSelectProperty(prop)}
                className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5 cursor-pointer hover:text-[#0F766E] dark:hover:text-[#14B8A6]"
              >
                {prop.title}
              </h4>

              <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {prop.neighborhood} · {getListingUnitLabel(prop)} · KSh{' '}
                {displayPrice.toLocaleString()}
                {getPriceSuffix(prop) === '/night' ? '/n' : getPriceSuffix(prop)}
              </p>
            </div>
          </div>

          {/* Available Viewing Slots */}
          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                <span>{dayFilter === 'today' ? 'Open today' : 'Open tomorrow'}</span>
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400">
                {daySlots.length} {daySlots.length === 1 ? 'slot' : 'slots'}
              </span>
            </div>

            {daySlots.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {daySlots.slice(0, 3).map((slotTime) => (
                  <button
                    key={slotTime}
                    type="button"
                    onClick={() => handleBookSlot(item, slotTime)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-teal-500/12 dark:bg-teal-400/12 hover:bg-[#0F766E] hover:text-white text-[#0F766E] dark:text-[#14B8A6] dark:hover:text-white border border-teal-500/30 text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap"
                    title={`Reserve ${slotTime} viewing slot at ${prop.title}`}
                  >
                    {slotTime}
                  </button>
                ))}
                {daySlots.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onSelectProperty(prop)}
                    className="min-h-[36px] px-2 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    +{daySlots.length - 3} more
                  </button>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {item.instantTourReady
                  ? 'Caretaker online now for an immediate walk-in tour.'
                  : 'Switch day tab or open property calendar for more times.'}
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (prop.mode === 'bnb' && onBookBnb) {
                onBookBnb(prop);
              } else {
                onRequestInstantViewing(prop);
              }
            }}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{prop.mode === 'bnb' ? 'Book Stay' : 'View Now'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectProperty(prop)}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>Details</span>
          </button>
        </div>
      </div>
    );
  };

  if (variant === 'inline') {
    if (suggestions.length === 0) return null;

    return (
      <section
        aria-label="Nearby available viewing slots"
        className="space-y-3 roomee-glass-card rounded-2xl p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Nearby Available Slots
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate tabular-nums">
              {suggestions.length} nearby units · {totalSlotsVisible} open{' '}
              {dayFilter === 'today' ? 'today' : 'tomorrow'} near {locationLabel}
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-white/8 rounded-lg border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setDayFilter('today')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  dayFilter === 'today'
                    ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDayFilter('tomorrow')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  dayFilter === 'tomorrow'
                    ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Tomorrow
              </button>
            </div>
          </div>
        </div>

        {confirmedBooking && (
          <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-950 dark:text-emerald-200 truncate tabular-nums">
                Slot booked: {confirmedBooking.propertyTitle} · {formatReadableDate(confirmedBooking.dateIso)} at{' '}
                {confirmedBooking.timeSlot} (PIN {confirmedBooking.viewingPin})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmedBooking(null)}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory py-2 -my-1 -mx-1 px-1 no-scrollbar">
          {suggestions.map((item) => renderCard(item, true))}
        </div>
      </section>
    );
  }

  // Modal / Sheet Variant (shown automatically after accepting location)
  return (
    <div className="fixed inset-0 z-[65] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-3xl roomee-glass-modal rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden animate-slide-up sm:animate-scale-in">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
              <Navigation className="w-3.5 h-3.5 rotate-45 shrink-0" />
              <span className="truncate">{locationLabel}</span>
              {onChangeLocation && (
                <button
                  type="button"
                  onClick={onChangeLocation}
                  className="underline font-semibold hover:text-[#14B8A6] cursor-pointer whitespace-nowrap shrink-0 ml-1"
                >
                  Change
                </button>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-0.5 [text-wrap:balance]">
              Nearby Available Viewing Slots
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {suggestions.length} available {suggestions.length === 1 ? 'property' : 'properties'} ·{' '}
              {totalSlotsVisible} open {dayFilter === 'today' ? 'slots today' : 'slots tomorrow'} sorted closest to you
            </p>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
              aria-label="Close nearby slots suggestions"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Toolbar: Radius + Day */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-white/35 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 mr-0.5" />
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                  radiusKm === km
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'bg-white/75 dark:bg-white/8 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-white/12 hover:border-[#14B8A6]'
                }`}
              >
                {km === 25 ? 'Within 25 km' : `${km} km`}
              </button>
            ))}
          </div>

          <div className="flex items-center p-0.5 bg-slate-200/75 dark:bg-white/8 border border-slate-200/70 dark:border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setDayFilter('today')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                dayFilter === 'today'
                  ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDayFilter('tomorrow')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                dayFilter === 'tomorrow'
                  ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tomorrow
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 no-scrollbar">
          {confirmedBooking && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 text-xs">
                  <p className="font-bold text-emerald-950 dark:text-emerald-200">
                    Viewing Slot Confirmed · {confirmedBooking.propertyTitle}
                  </p>
                  <p className="text-emerald-800 dark:text-emerald-300 mt-0.5 tabular-nums">
                    {formatReadableDate(confirmedBooking.dateIso)} at {confirmedBooking.timeSlot} · Caretaker:{' '}
                    {confirmedBooking.caretakerName || 'Verified Host'} · Check-in PIN:{' '}
                    <strong>{confirmedBooking.viewingPin}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap self-end sm:self-center"
              >
                Done
              </button>
            </div>
          )}

          {bookingError && (
            <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {bookingError}
            </div>
          )}

          {suggestions.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No slots within {radiusKm} km
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Expand your search radius or switch day to view available caretaker slots.
              </p>
              <button
                type="button"
                onClick={() => setRadiusKm(25)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer"
              >
                Expand to 25 km
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {suggestions.map((item) => renderCard(item, false))}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        {onClose && (
          <div className="px-4 sm:px-6 py-3 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0 bg-white/40 dark:bg-white/[0.03]">
            <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
              Tap any time slot to lock a viewing instantly.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white/15 hover:bg-slate-800 dark:hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Explore Map Radar</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  X,
  Users,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  Smartphone,
  CreditCard,
  Sparkles,
  Clock,
  MapPin,
  Minus,
  Plus,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  BnbBookingsDb,
  BnbBookingRecord,
  calculateBnbPricing,
  findFirstAvailableRange,
  hasBlockedNightInRange,
} from '../../data/bnbBookingsDb.ts';
import { BnbAvailabilityCalendar } from './BnbAvailabilityCalendar.tsx';

interface BnbBookingModalProps {
  property: Property;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  onClose: () => void;
  onBookingConfirmed: (booking: BnbBookingRecord) => void;
}

export const BnbBookingModal: React.FC<BnbBookingModalProps> = ({
  property,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  onClose,
  onBookingConfirmed,
}) => {
  const minNights = Math.max(1, property.minNights || 1);
  const maxGuests = Math.max(1, property.maxGuests || 2);

  const resolvedInitialRange = useMemo(() => {
    if (
      initialCheckIn &&
      initialCheckOut &&
      initialCheckOut > initialCheckIn &&
      !hasBlockedNightInRange(property.id, initialCheckIn, initialCheckOut)
    ) {
      const initialPricing = calculateBnbPricing(
        property,
        initialCheckIn,
        initialCheckOut
      );
      if (initialPricing.isValidDates && initialPricing.meetsMinNights) {
        return { checkInDate: initialCheckIn, checkOutDate: initialCheckOut };
      }
    }
    return findFirstAvailableRange(property.id, minNights);
  }, [property, initialCheckIn, initialCheckOut, minNights]);

  const [checkInDate, setCheckInDate] = useState<string>(
    resolvedInitialRange.checkInDate
  );
  const [checkOutDate, setCheckOutDate] = useState<string>(
    resolvedInitialRange.checkOutDate
  );
  const [guests, setGuests] = useState<number>(
    Math.min(maxGuests, Math.max(1, initialGuests || 1))
  );
  const [paymentMethod, setPaymentMethod] = useState<'M-Pesa' | 'Card'>('M-Pesa');
  const [mpesaPhone, setMpesaPhone] = useState<string>('+254 712 345 678');
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BnbBookingRecord | null>(null);
  const [copiedPin, setCopiedPin] = useState<boolean>(false);

  const pricing = useMemo(
    () => calculateBnbPricing(property, checkInDate, checkOutDate),
    [property, checkInDate, checkOutDate]
  );

  const hasSelectedDates = Boolean(checkInDate && checkOutDate && pricing.isValidDates);

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!checkInDate || !checkOutDate || !pricing.isValidDates) {
      setErrorMsg('Please select your check-in and check-out dates on the calendar.');
      return;
    }
    if (!pricing.meetsMinNights) {
      setErrorMsg(
        `Minimum stay is ${pricing.minNights} night${pricing.minNights > 1 ? 's' : ''} for this BNB.`
      );
      return;
    }
    if (hasBlockedNightInRange(property.id, checkInDate, checkOutDate)) {
      setErrorMsg('Selected dates overlap with booked nights. Choose open calendar dates.');
      return;
    }
    if (paymentMethod === 'M-Pesa' && mpesaPhone.trim().length < 9) {
      setErrorMsg('Enter a valid M-Pesa phone number to complete payment.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const record = BnbBookingsDb.createBooking({
          property,
          checkInDate,
          checkOutDate,
          guests,
          paymentMethod,
          paymentPhone: paymentMethod === 'M-Pesa' ? mpesaPhone.trim() : undefined,
          specialRequests,
        });
        setIsProcessing(false);
        setConfirmedBooking(record);
      } catch (err: any) {
        setIsProcessing(false);
        setErrorMsg(err?.message || 'Unable to complete BNB booking.');
      }
    }, 600);
  };

  const handleCopyPin = () => {
    if (!confirmedBooking) return;
    navigator.clipboard?.writeText(confirmedBooking.doorPinCode).catch(() => {});
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[92vh] flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[10px] font-bold uppercase tracking-wider">
                Roomee BNB
              </span>
              {property.instantBook !== false && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-semibold flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Instant Book</span>
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate mt-1">
              {confirmedBooking ? 'BNB Stay Confirmed' : 'Book Your BNB Stay'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            aria-label="Close booking modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {confirmedBooking ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                  Booking Confirmed · {confirmedBooking.confirmationCode}
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                  Your {confirmedBooking.nights}-night stay at {confirmedBooking.propertyTitle} is locked and protected by Roomee Escrow.
                </p>
              </div>
            </div>

            {/* Stay Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex gap-3 items-center">
                <img
                  src={confirmedBooking.propertyImage}
                  alt={confirmedBooking.propertyTitle}
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {confirmedBooking.propertyTitle}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#0F766E] shrink-0" />
                    <span className="truncate">{confirmedBooking.propertyAddress}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0F766E] dark:text-teal-400 mt-1 tabular-nums">
                    {confirmedBooking.nights} nights · {confirmedBooking.guests} guest{confirmedBooking.guests > 1 ? 's' : ''}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Check-In
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white block mt-0.5 tabular-nums">
                    {confirmedBooking.checkInDate}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    From {confirmedBooking.checkInTime}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                    Check-Out
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white block mt-0.5 tabular-nums">
                    {confirmedBooking.checkOutDate}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    By {confirmedBooking.checkOutTime}
                  </span>
                </div>
              </div>
            </div>

            {/* Smart Lock Self Check-In Pass */}
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-300 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  <span>Smart-Lock Self Check-In Access</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {confirmedBooking.smartLockId}
                </span>
              </div>

              <div className="flex items-center justify-between bg-slate-800/80 px-3.5 py-2.5 rounded-xl border border-slate-700">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">
                    Temporary Stay Door PIN
                  </span>
                  <span className="text-xl font-bold font-mono tracking-widest text-amber-300">
                    {confirmedBooking.doorPinCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyPin}
                  className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedPin ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy PIN</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] text-slate-300">
                Host {confirmedBooking.hostName} ({confirmedBooking.hostPhone}) has been notified. Total paid via {confirmedBooking.paymentMethod}: <strong className="text-white tabular-nums">KSh {confirmedBooking.totalAmount.toLocaleString()}</strong> (Ref {confirmedBooking.providerReference}).
              </p>
            </div>

            <button
              type="button"
              onClick={() => onBookingConfirmed(confirmedBooking)}
              className="w-full py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm cursor-pointer transition-colors"
            >
              View Stay in My Activity
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleConfirmBooking}
            className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar"
          >
            {/* Property Mini Card */}
            <div className="flex gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 items-center">
              <img
                src={property.images?.[0]}
                alt={property.title}
                className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {property.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {property.neighborhood} · {property.propertyType}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm font-bold text-[#0F766E] dark:text-teal-300 tabular-nums">
                    KSh {pricing.nightlyRate.toLocaleString()}/night
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    · Max {maxGuests} guests · Min {minNights} night{minNights > 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Real-Time Availability & Date Selection Calendar */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Select Stay Dates (Real-Time Availability)
              </label>
              <BnbAvailabilityCalendar
                property={property}
                checkInDate={checkInDate}
                checkOutDate={checkOutDate}
                compact
                onSelectDates={(inIso, outIso) => {
                  setCheckInDate(inIso);
                  setCheckOutDate(outIso);
                  setErrorMsg(null);
                }}
              />
            </div>

            {/* Guests Stepper & Check-in/Check-out Times */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#0F766E] dark:text-teal-400">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Guests
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>Check-in {property.checkInTime || '2:00 PM'} · Out {property.checkOutTime || '11:00 AM'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.max(1, g - 1))}
                  disabled={guests <= 1}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  aria-label="Decrease guests"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center text-sm font-bold tabular-nums">
                  {guests}
                </span>
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))}
                  disabled={guests >= maxGuests}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  aria-label="Increase guests"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>
                  KSh {pricing.nightlyRate.toLocaleString()} × {pricing.nights} night{pricing.nights > 1 ? 's' : ''}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  KSh {pricing.baseSubtotal.toLocaleString()}
                </span>
              </div>

              {pricing.weeklyDiscountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Weekly Stay Discount (7+ nights)</span>
                  <span className="font-mono font-semibold tabular-nums">
                    - KSh {pricing.weeklyDiscountAmount.toLocaleString()}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Turnover &amp; Linen Cleaning Fee</span>
                <span className="font-mono font-semibold tabular-nums">
                  KSh {pricing.cleaningFee.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Roomee Stay Protection (5%)</span>
                <span className="font-mono font-semibold tabular-nums">
                  KSh {pricing.serviceFee.toLocaleString()}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-sm font-bold text-slate-900 dark:text-white">
                <span>Total Due</span>
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-teal-300">
                  KSh {pricing.totalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2.5">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('M-Pesa')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    paymentMethod === 'M-Pesa'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>M-Pesa Express</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Card')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    paymentMethod === 'Card'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Visa / Mastercard</span>
                </button>
              </div>

              {paymentMethod === 'M-Pesa' && (
                <input
                  type="tel"
                  value={mpesaPhone}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                  placeholder="M-Pesa Phone e.g. +254 712 345 678"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-xs font-mono"
                />
              )}

              <input
                type="text"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Arrival time or special request (optional)"
                maxLength={140}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-xs"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>Escrow protected: host receives payout 24h after verified check-in.</span>
            </div>

            <button
              type="submit"
              disabled={isProcessing || !hasSelectedDates || !pricing.meetsMinNights}
              className="w-full py-3.5 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-55 text-white font-bold text-sm shadow-lg cursor-pointer transition-colors"
            >
              {isProcessing
                ? 'Confirming BNB Stay...'
                : !hasSelectedDates
                ? 'Select Check-in & Check-out Dates'
                : `Confirm & Pay KSh ${pricing.totalAmount.toLocaleString()}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

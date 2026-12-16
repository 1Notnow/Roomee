import { Property } from '../types/index.ts';

export interface BnbBookingRecord {
  id: string;
  confirmationCode: string;
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  propertyNeighborhood: string;
  propertyImage: string;
  unitNumber: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  nights: number;
  guests: number;
  nightlyRate: number;
  cleaningFee: number;
  weeklyDiscountAmount: number;
  serviceFee: number;
  totalAmount: number;
  paymentMethod: 'M-Pesa' | 'Card';
  paymentPhone?: string;
  providerReference: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';
  smartLockId: string;
  doorPinCode: string;
  checkInTime: string;
  checkOutTime: string;
  hostName: string;
  hostPhone: string;
  specialRequests?: string;
  createdAt: string;
}

const STORAGE_KEY = 'roomee_bnb_bookings_v1';

let bookingsCache: BnbBookingRecord[] = [];
type Listener = (bookings: BnbBookingRecord[]) => void;
const listeners = new Set<Listener>();

export function toBnbDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toBnbDateIso(dt);
}

function initStore(): BnbBookingRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        bookingsCache = parsed;
        return bookingsCache;
      }
    }
  } catch {}

  bookingsCache = [];
  saveToStorage();
  return bookingsCache;
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookingsCache));
  } catch {}
}

function notify() {
  const snapshot = [...bookingsCache];
  listeners.forEach((cb) => cb(snapshot));
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      initStore();
      notify();
    }
  });
}

/**
 * Deterministic pre-existing guest reservations per BNB unit so each listing
 * reflects realistic live occupancy while remaining consistent across renders.
 */
function getSeededExternalBookedNights(propertyId: string): string[] {
  let hash = 0;
  for (let i = 0; i < propertyId.length; i++) {
    hash = (hash * 31 + propertyId.charCodeAt(i)) % 997;
  }

  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = toBnbDateIso(todayLocal);

  const offsets = [
    4 + (hash % 3),
    5 + (hash % 3),
    11 + (hash % 4),
    12 + (hash % 4),
    13 + (hash % 4),
    20 + (hash % 5),
    21 + (hash % 5),
  ];

  return Array.from(new Set(offsets)).map((offset) => addDaysIso(todayIso, offset));
}

export function getBookedNightsForProperty(propertyId: string): Set<string> {
  if (bookingsCache.length === 0) {
    initStore();
  }

  const booked = new Set<string>(getSeededExternalBookedNights(propertyId));

  for (const booking of bookingsCache) {
    if (booking.propertyId !== propertyId || booking.status === 'CANCELLED') {
      continue;
    }
    let cursor = booking.checkInDate;
    let safety = 0;
    while (cursor < booking.checkOutDate && safety < 90) {
      booked.add(cursor);
      cursor = addDaysIso(cursor, 1);
      safety++;
    }
  }

  return booked;
}

export function hasBlockedNightInRange(
  propertyId: string,
  checkInDate: string,
  checkOutDate: string
): boolean {
  if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
    return false;
  }
  const booked = getBookedNightsForProperty(propertyId);
  let cursor = checkInDate;
  let safety = 0;
  while (cursor < checkOutDate && safety < 90) {
    if (booked.has(cursor)) {
      return true;
    }
    cursor = addDaysIso(cursor, 1);
    safety++;
  }
  return false;
}

export function findFirstAvailableRange(
  propertyId: string,
  minNights = 1
): { checkInDate: string; checkOutDate: string } {
  const nights = Math.max(1, minNights);
  const now = new Date();
  const todayIso = toBnbDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const booked = getBookedNightsForProperty(propertyId);

  for (let startOffset = 1; startOffset <= 45; startOffset++) {
    const startIso = addDaysIso(todayIso, startOffset);
    const endIso = addDaysIso(startIso, nights);
    let ok = true;
    let cursor = startIso;
    while (cursor < endIso) {
      if (booked.has(cursor)) {
        ok = false;
        break;
      }
      cursor = addDaysIso(cursor, 1);
    }
    if (ok) {
      return { checkInDate: startIso, checkOutDate: endIso };
    }
  }

  const fallbackStart = addDaysIso(todayIso, 1);
  return { checkInDate: fallbackStart, checkOutDate: addDaysIso(fallbackStart, nights) };
}

export function calculateBnbPricing(
  property: Property,
  checkInDate: string,
  checkOutDate: string
): {
  nights: number;
  nightlyRate: number;
  baseSubtotal: number;
  weeklyDiscountAmount: number;
  cleaningFee: number;
  serviceFee: number;
  totalAmount: number;
  isValidDates: boolean;
  meetsMinNights: boolean;
  minNights: number;
} {
  const minNights = Math.max(1, property.minNights || 1);
  const nightlyRate = property.nightlyRate || property.rentMonthly || 5000;
  const cleaningFee = property.cleaningFee ?? 1200;

  const startMs = Date.parse(checkInDate);
  const endMs = Date.parse(checkOutDate);
  const rawNights =
    !Number.isNaN(startMs) && !Number.isNaN(endMs)
      ? Math.round((endMs - startMs) / (1000 * 60 * 60 * 24))
      : 0;

  const isValidDates = rawNights >= 1;
  const meetsMinNights = rawNights >= minNights;
  const nights = Math.max(1, rawNights);

  const baseSubtotal = nights * nightlyRate;
  const discountPct =
    nights >= 7 ? property.weeklyDiscountPercent ?? 10 : 0;
  const weeklyDiscountAmount = Math.round((baseSubtotal * discountPct) / 100);
  const discountedAccommodation = baseSubtotal - weeklyDiscountAmount;
  const serviceFee = Math.round(discountedAccommodation * 0.05);
  const totalAmount = discountedAccommodation + cleaningFee + serviceFee;

  return {
    nights: isValidDates ? rawNights : 1,
    nightlyRate,
    baseSubtotal,
    weeklyDiscountAmount,
    cleaningFee,
    serviceFee,
    totalAmount,
    isValidDates,
    meetsMinNights,
    minNights,
  };
}

export const BnbBookingsDb = {
  getAll(): BnbBookingRecord[] {
    if (bookingsCache.length === 0) {
      initStore();
    }
    return [...bookingsCache];
  },

  createBooking(params: {
    property: Property;
    checkInDate: string;
    checkOutDate: string;
    guests: number;
    paymentMethod: 'M-Pesa' | 'Card';
    paymentPhone?: string;
    specialRequests?: string;
  }): BnbBookingRecord {
    if (bookingsCache.length === 0) {
      initStore();
    }

    const pricing = calculateBnbPricing(
      params.property,
      params.checkInDate,
      params.checkOutDate
    );

    if (!pricing.isValidDates) {
      throw new Error('Check-out date must be at least 1 night after check-in.');
    }
    if (!pricing.meetsMinNights) {
      throw new Error(
        `This BNB requires a minimum stay of ${pricing.minNights} night${pricing.minNights > 1 ? 's' : ''}.`
      );
    }
    if (hasBlockedNightInRange(params.property.id, params.checkInDate, params.checkOutDate)) {
      throw new Error('Selected dates overlap with an existing booking. Please choose open nights.');
    }

    const maxGuests = Math.max(1, params.property.maxGuests || 2);
    const boundedGuests = Math.min(Math.max(1, params.guests), maxGuests);

    const randomCode = Math.floor(100000 + Math.random() * 900000);
    const pinCode =
      params.property.lockPasscode ||
      `${Math.floor(1000 + Math.random() * 9000)}#`;

    const record: BnbBookingRecord = {
      id: `BNB-${Date.now().toString().slice(-6)}`,
      confirmationCode: `RMB-${randomCode}`,
      propertyId: params.property.id,
      propertyTitle: params.property.title,
      propertyAddress: params.property.address,
      propertyNeighborhood: params.property.neighborhood,
      propertyImage:
        params.property.images?.[0] ||
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
      unitNumber: params.property.unitNumber || 'Suite',
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      nights: pricing.nights,
      guests: boundedGuests,
      nightlyRate: pricing.nightlyRate,
      cleaningFee: pricing.cleaningFee,
      weeklyDiscountAmount: pricing.weeklyDiscountAmount,
      serviceFee: pricing.serviceFee,
      totalAmount: pricing.totalAmount,
      paymentMethod: params.paymentMethod,
      paymentPhone: params.paymentPhone,
      providerReference:
        params.paymentMethod === 'M-Pesa'
          ? `MP${Math.floor(10000000 + Math.random() * 89999999)}`
          : `CD${Math.floor(10000000 + Math.random() * 89999999)}`,
      status: 'CONFIRMED',
      smartLockId: params.property.smartLockId || 'LK-BNB-SMART',
      doorPinCode: pinCode,
      checkInTime: params.property.checkInTime || '2:00 PM',
      checkOutTime: params.property.checkOutTime || '11:00 AM',
      hostName: params.property.caretaker?.name || 'Roomee Host',
      hostPhone: params.property.caretaker?.phone || '+254 712 345 678',
      specialRequests: params.specialRequests?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    bookingsCache = [record, ...bookingsCache];
    saveToStorage();
    notify();
    return record;
  },

  cancelBooking(id: string): void {
    if (bookingsCache.length === 0) initStore();
    bookingsCache = bookingsCache.map((b) =>
      b.id === id ? { ...b, status: 'CANCELLED' as const } : b
    );
    saveToStorage();
    notify();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

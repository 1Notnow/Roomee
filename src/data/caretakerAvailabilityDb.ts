import { MOCK_PROPERTIES } from './mockData.ts';
import { Property } from '../types/index.ts';
import { ViewingRequestDb, ViewingRequestRecord, HostType } from './viewingRequestsDb.ts';

export const DAILY_VIEWING_TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
] as const;

export interface CalendarSlotBooking {
  id: string;
  dateIso: string; // YYYY-MM-DD
  timeSlot: string;
  propertyId: string;
  propertyTitle: string;
  unitNumber: string;
  address: string;
  rentMonthly: number;
  hunterName: string;
  hunterPhone: string;
  caretakerName?: string;
  viewingMode: 'escorted' | 'smart_lock' | 'virtual_tour';
  virtualPlatform?: 'roomee_video' | 'whatsapp_video' | 'google_meet' | 'zoom';
  virtualJoinUrl?: string;
  virtualFocusTopics?: string[];
  status: 'CONFIRMED' | 'CHECKED_IN' | 'CANCELLED';
  viewingPin: string;
  notes?: string;
  createdAt: string;
}

export type SlotAvailabilityStatus =
  | 'AVAILABLE'
  | 'BOOKED_THIS_UNIT'
  | 'BOOKED_OTHER_UNIT'
  | 'CARETAKER_BLOCKED'
  | 'PAST';

export interface SlotStateResult {
  status: SlotAvailabilityStatus;
  booking?: CalendarSlotBooking;
}

const BOOKINGS_STORAGE_KEY = 'roomee_host_calendar_bookings_v1';
const BLOCKED_STORAGE_KEY = 'roomee_host_blocked_slots_v1';

export function toDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatReadableDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-KE', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function getTodayIso(): string {
  const now = new Date();
  return toDateIso(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
}

function buildSeedBookings(): CalendarSlotBooking[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = toDateIso(today);
  const tomorrowIso = toDateIso(addDays(today, 1));

  const p1 = MOCK_PROPERTIES[1] || MOCK_PROPERTIES[0];
  const p2 = MOCK_PROPERTIES[0];
  const p3 = MOCK_PROPERTIES[2] || MOCK_PROPERTIES[0];

  return [
    {
      id: 'cal_seed_1',
      dateIso: todayIso,
      timeSlot: '10:30 AM',
      propertyId: p1.id,
      propertyTitle: p1.title,
      unitNumber: p1.unitNumber,
      address: p1.address,
      rentMonthly: p1.rentMonthly,
      hunterName: 'Maya Wanjiku',
      hunterPhone: '+254 712 345 678',
      caretakerName: p1.caretaker?.name || 'Elena Kiprop',
      viewingMode: 'escorted',
      status: 'CONFIRMED',
      viewingPin: '4827',
      notes: 'Requested borehole water check & parking inspection',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cal_seed_2',
      dateIso: todayIso,
      timeSlot: '03:30 PM',
      propertyId: p2.id,
      propertyTitle: p2.title,
      unitNumber: p2.unitNumber,
      address: p2.address,
      rentMonthly: p2.rentMonthly,
      hunterName: 'Mohammed K.',
      hunterPhone: '+254 722 419 882',
      caretakerName: p2.caretaker?.name || 'James K.',
      viewingMode: 'escorted',
      status: 'CONFIRMED',
      viewingPin: '6194',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cal_seed_3',
      dateIso: tomorrowIso,
      timeSlot: '12:00 PM',
      propertyId: p3.id,
      propertyTitle: p3.title,
      unitNumber: p3.unitNumber,
      address: p3.address,
      rentMonthly: p3.rentMonthly,
      hunterName: 'Grace Muthoni',
      hunterPhone: '+254 733 502 119',
      caretakerName: p3.caretaker?.name || 'Marcus Kamau',
      viewingMode: 'smart_lock',
      status: 'CONFIRMED',
      viewingPin: '3508',
      createdAt: new Date().toISOString(),
    },
  ];
}

let bookingsStore: CalendarSlotBooking[] | null = null;
let blockedStore: string[] | null = null;

function readBookingsFromStorage(): CalendarSlotBooking[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}
  const seeded = buildSeedBookings();
  try {
    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(seeded));
  } catch {}
  return seeded;
}

function readBlockedFromStorage(): string[] {
  try {
    const raw = localStorage.getItem(BLOCKED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  const initialBlocked = [`${getTodayIso()}::12:00 PM`];
  try {
    localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(initialBlocked));
  } catch {}
  return initialBlocked;
}

function ensureInit() {
  if (!bookingsStore) {
    bookingsStore = readBookingsFromStorage();
  }
  if (!blockedStore) {
    blockedStore = readBlockedFromStorage();
  }
}

function persistBookings() {
  if (!bookingsStore) return;
  try {
    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookingsStore));
  } catch {}
}

function persistBlocked() {
  if (!blockedStore) return;
  try {
    localStorage.setItem(BLOCKED_STORAGE_KEY, JSON.stringify(blockedStore));
  } catch {}
}

type AvailabilityListener = (snapshot: {
  bookings: CalendarSlotBooking[];
  blockedSlots: string[];
}) => void;

const listeners = new Set<AvailabilityListener>();

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === BOOKINGS_STORAGE_KEY || e.key === BLOCKED_STORAGE_KEY) {
      bookingsStore = readBookingsFromStorage();
      blockedStore = readBlockedFromStorage();
      CaretakerAvailabilityDb.notify();
    }
  });
}

export const CaretakerAvailabilityDb = {
  getBookings(): CalendarSlotBooking[] {
    ensureInit();
    return [...(bookingsStore || [])];
  },

  getBlockedSlots(): string[] {
    ensureInit();
    return [...(blockedStore || [])];
  },

  isSlotBlocked(dateIso: string, timeSlot: string): boolean {
    ensureInit();
    return (blockedStore || []).includes(`${dateIso}::${timeSlot}`);
  },

  getSlotState(
    dateIso: string,
    timeSlot: string,
    propertyId?: string,
    caretakerName?: string
  ): SlotStateResult {
    ensureInit();
    const todayIso = getTodayIso();
    if (dateIso < todayIso) {
      return { status: 'PAST' };
    }

    if (this.isSlotBlocked(dateIso, timeSlot)) {
      return { status: 'CARETAKER_BLOCKED' };
    }

    const activeForSlot = (bookingsStore || []).filter(
      (b) => b.status !== 'CANCELLED' && b.dateIso === dateIso && b.timeSlot === timeSlot
    );

    if (propertyId) {
      const sameUnit = activeForSlot.find((b) => b.propertyId === propertyId);
      if (sameUnit) {
        return { status: 'BOOKED_THIS_UNIT', booking: sameUnit };
      }
    }

    if (caretakerName) {
      const sameCaretaker = activeForSlot.find(
        (b) => !b.caretakerName || b.caretakerName.toLowerCase() === caretakerName.toLowerCase()
      );
      if (sameCaretaker) {
        return { status: 'BOOKED_OTHER_UNIT', booking: sameCaretaker };
      }
    } else if (activeForSlot.length > 0) {
      return { status: 'BOOKED_OTHER_UNIT', booking: activeForSlot[0] };
    }

    return { status: 'AVAILABLE' };
  },

  getOpenSlotCountForDay(
    dateIso: string,
    propertyId?: string,
    caretakerName?: string
  ): number {
    if (dateIso < getTodayIso()) return 0;
    return DAILY_VIEWING_TIME_SLOTS.filter(
      (slot) => this.getSlotState(dateIso, slot, propertyId, caretakerName).status === 'AVAILABLE'
    ).length;
  },

  toggleBlockSlot(dateIso: string, timeSlot: string): boolean {
    ensureInit();
    const key = `${dateIso}::${timeSlot}`;
    const list = blockedStore || [];
    const willBlock = !list.includes(key);
    blockedStore = willBlock ? [...list, key] : list.filter((item) => item !== key);
    persistBlocked();
    this.notify();
    return willBlock;
  },

  bookViewingSlot(payload: {
    property: Property;
    dateIso: string;
    timeSlot: string;
    hunterName: string;
    hunterPhone: string;
    hostName: string;
    hostPhone?: string;
    hostType?: HostType;
    viewingMode?: 'escorted' | 'smart_lock' | 'virtual_tour';
    virtualPlatform?: 'roomee_video' | 'whatsapp_video' | 'google_meet' | 'zoom';
    virtualFocusTopics?: string[];
    notes?: string;
  }): {
    success: boolean;
    error?: string;
    booking?: CalendarSlotBooking;
    record?: ViewingRequestRecord;
  } {
    ensureInit();

    const currentState = this.getSlotState(
      payload.dateIso,
      payload.timeSlot,
      payload.property.id,
      payload.hostName
    );
    if (currentState.status !== 'AVAILABLE') {
      return {
        success: false,
        error:
          currentState.status === 'CARETAKER_BLOCKED'
            ? 'This time slot was marked unavailable by the caretaker.'
            : currentState.status === 'PAST'
            ? 'Cannot book a slot on a past date.'
            : 'This viewing slot has already been booked.',
      };
    }

    const record = ViewingRequestDb.createScheduledViewing({
      property: payload.property,
      dateIso: payload.dateIso,
      dateLabel: formatReadableDate(payload.dateIso),
      timeSlot: payload.timeSlot,
      hunterName: payload.hunterName.trim(),
      hunterPhone: payload.hunterPhone.trim(),
      hostName: payload.hostName,
      hostPhone: payload.hostPhone,
      hostType: payload.hostType || 'Caretaker',
      viewingMode: payload.viewingMode || 'escorted',
      virtualPlatform: payload.virtualPlatform,
      virtualFocusTopics: payload.virtualFocusTopics,
      notes: payload.notes?.trim() || undefined,
    });

    const newBooking: CalendarSlotBooking = {
      id: record.id,
      dateIso: payload.dateIso,
      timeSlot: payload.timeSlot,
      propertyId: payload.property.id,
      propertyTitle: payload.property.title,
      unitNumber: payload.property.unitNumber,
      address: payload.property.address,
      rentMonthly: payload.property.rentMonthly,
      hunterName: payload.hunterName.trim(),
      hunterPhone: payload.hunterPhone.trim(),
      caretakerName: payload.hostName,
      viewingMode: payload.viewingMode || 'escorted',
      virtualPlatform: payload.virtualPlatform,
      virtualJoinUrl: record.virtualJoinUrl,
      virtualFocusTopics: payload.virtualFocusTopics,
      status: 'CONFIRMED',
      viewingPin: record.viewingPin || '4827',
      notes: payload.notes?.trim() || undefined,
      createdAt: record.createdAt,
    };

    bookingsStore = [newBooking, ...(bookingsStore || [])];
    persistBookings();
    this.notify();

    return { success: true, booking: newBooking, record };
  },

  cancelBooking(bookingId: string) {
    ensureInit();
    bookingsStore = (bookingsStore || []).map((b) =>
      b.id === bookingId ? { ...b, status: 'CANCELLED' } : b
    );
    persistBookings();
    ViewingRequestDb.cancelViewing(bookingId, 'Cancelled via viewing calendar');
    this.notify();
  },

  subscribe(listener: AvailabilityListener): () => void {
    ensureInit();
    listeners.add(listener);
    listener({
      bookings: [...(bookingsStore || [])],
      blockedSlots: [...(blockedStore || [])],
    });
    return () => {
      listeners.delete(listener);
    };
  },

  notify() {
    ensureInit();
    const snapshot = {
      bookings: [...(bookingsStore || [])],
      blockedSlots: [...(blockedStore || [])],
    };
    listeners.forEach((l) => l(snapshot));
  },
};

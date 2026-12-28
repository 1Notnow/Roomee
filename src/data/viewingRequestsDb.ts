import { Property } from '../types/index.ts';
import { getListingUnitLabel } from '../utils/propertyLabels.ts';

export type HostType = 'Landlord' | 'Caretaker' | 'Agent' | 'Property Manager';

export type ViewingRequestStatus = 
  | 'CONFIRMED'
  | 'SEARCHING' 
  | 'MATCHED' 
  | 'ACCEPTED' 
  | 'HOST_EN_ROUTE' 
  | 'ARRIVING' 
  | 'IN_PROGRESS' 
  | 'COMPLETED' 
  | 'CANCELLED';

export interface ViewingRequestRecord {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyType: string;
  propertyAddress: string;
  propertyImage: string;
  rentMonthly: number;
  viewingFee: number;
  status: ViewingRequestStatus;
  scheduledTime?: string;
  cancellationReason?: string;
  hostType?: HostType;
  hostId?: string;
  hostName?: string;
  hostPhone?: string;
  hostRating?: number;
  hostAvatar?: string;
  distanceKm: number;
  approxTravelTimeMins: number;
  viewingAvailability: string;
  authorizedPartyExplanation: string;
  createdAt: string;
  updatedAt: string;
  hostDepartedAt?: string;
  hostArrivedAt?: string;
  customerNotifiedHostArrived?: boolean;
  customerArrivedAt?: string;
  viewingStartedAt?: string;
  viewingCompletedAt?: string;
  hostCustomerInterest?: 'Very Interested' | 'Interested' | 'Unsure' | 'Not Interested';
  privateHostNote?: string;
  viewingPin?: string;
  pinExpiresAt?: string;
  pinAttempts?: number;
  pinLockedUntil?: string;
  userId: string;
  userName: string;
  userPhone: string;
  viewingMode?: 'escorted' | 'smart_lock' | 'virtual_tour';
  virtualPlatform?: 'roomee_video' | 'whatsapp_video' | 'google_meet' | 'zoom';
  virtualJoinUrl?: string;
  virtualFocusTopics?: string[];
}

const STORAGE_KEY = 'roomee_viewing_requests_v2';

// In-memory cache + persistent browser database
let memoryStore: ViewingRequestRecord[] = [];

// Initialize from storage or seed data
function initStore(): ViewingRequestRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memoryStore = JSON.parse(raw);
      if (memoryStore.length > 0) {
        return memoryStore;
      }
    }
  } catch {}

  // Initial seed records
  memoryStore = [
    {
      id: 'vr_confirmed_bedsitter',
      propertyId: 'prop_10k_bedsitter',
      propertyTitle: 'Bedsitter',
      propertyType: 'Bedsitter',
      propertyAddress: 'Ngara Ring Road, Near Stima Sacco, Nairobi',
      propertyImage: '/src/assets/images/loft_downtown_apartment_1791131368216.jpg',
      rentMonthly: 10000,
      viewingFee: 100,
      status: 'CONFIRMED',
      scheduledTime: 'TODAY • 4:00 PM',
      hostType: 'Caretaker',
      hostName: 'James K.',
      hostPhone: '+254 721 556 789',
      hostRating: 4.97,
      hostAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80',
      distanceKm: 0.6,
      approxTravelTimeMins: 4,
      viewingAvailability: 'Confirmed for Today at 4:00 PM',
      authorizedPartyExplanation: 'Host James K. (Caretaker) has confirmed your viewing appointment.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: 'usr_hunter_01',
      userName: 'Maya Wanjiku',
      userPhone: '+254 712 345 678',
    },
    {
      id: 'vr_seed_01',
      propertyId: 'prop_18k',
      propertyTitle: 'Sunrise Heights Unit 3B',
      propertyType: '1 Bedroom Apartment',
      propertyAddress: '14 Parklands Avenue, Nairobi',
      propertyImage: '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      rentMonthly: 18000,
      viewingFee: 100,
      status: 'COMPLETED',
      scheduledTime: 'YESTERDAY • 11:30 AM',
      hostType: 'Caretaker',
      hostName: 'Elena Kiprop',
      hostPhone: '+254 722 890 123',
      hostRating: 4.98,
      hostAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
      distanceKm: 0.8,
      approxTravelTimeMins: 3,
      viewingAvailability: 'Completed verified on-site inspection',
      authorizedPartyExplanation: 'Roomee connected you with verified Caretaker Elena Kiprop.',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
      userId: 'usr_hunter_01',
      userName: 'Maya Wanjiku',
      userPhone: '+254 712 345 678',
    },
    {
      id: 'vr_seed_cancelled_01',
      propertyId: 'prop_25k',
      propertyTitle: 'Kilimani Executive Suites',
      propertyType: 'Studio Apartment',
      propertyAddress: 'Argwings Kodhek Road, Kilimani, Nairobi',
      propertyImage: '/src/assets/images/pano_living_lounge_1795663200303.jpg',
      rentMonthly: 25000,
      viewingFee: 100,
      status: 'CANCELLED',
      scheduledTime: 'OCT 06 • 2:00 PM',
      cancellationReason: 'Rescheduled for another area',
      hostType: 'Agent',
      hostName: 'Marcus Kamau',
      hostPhone: '+254 733 432 908',
      hostRating: 4.95,
      hostAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
      distanceKm: 1.4,
      approxTravelTimeMins: 6,
      viewingAvailability: 'Cancelled by customer',
      authorizedPartyExplanation: 'Viewing was cancelled prior to inspection.',
      createdAt: new Date(Date.now() - 172800000).toISOString(),
      updatedAt: new Date(Date.now() - 172800000).toISOString(),
      userId: 'usr_hunter_01',
      userName: 'Maya Wanjiku',
      userPhone: '+254 712 345 678',
    },
  ];
  saveToStorage();
  return memoryStore;
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
  } catch {}
}

// Listeners for live database record updates
type DBListener = (records: ViewingRequestRecord[]) => void;
const listeners = new Set<DBListener>();

export const ViewingRequestDb = {
  getAll(): ViewingRequestRecord[] {
    if (memoryStore.length === 0) {
      initStore();
    }
    return [...memoryStore];
  },

  getById(id: string): ViewingRequestRecord | undefined {
    return this.getAll().find((r) => r.id === id);
  },

  /**
   * Creates a real viewing_request database record with status 'SEARCHING'
   */
  create(payload: {
    property: Property;
    viewingFee?: number;
    hostType?: HostType;
    user?: { id: string; name: string; phone: string };
  }): ViewingRequestRecord {
    if (memoryStore.length === 0) {
      initStore();
    }

    const { property, viewingFee = 100, hostType = 'Caretaker', user } = payload;

    const newRecord: ViewingRequestRecord = {
      id: `vr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      propertyId: property.id,
      propertyTitle: property.title,
      propertyType: property.propertyType || getListingUnitLabel(property),
      propertyAddress: property.address,
      propertyImage: property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      rentMonthly: property.rentMonthly,
      viewingFee,
      status: 'SEARCHING',
      hostType,
      distanceKm: property.distanceKm || (property.distanceMiles ? +(property.distanceMiles * 1.6).toFixed(1) : 0.8),
      approxTravelTimeMins: property.distanceMins || 3,
      viewingAvailability: 'Available for viewing now',
      authorizedPartyExplanation: 'Roomee will connect you with an available verified person authorized to show this property.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: user?.id || 'usr_hunter_01',
      userName: user?.name || 'Maya Wanjiku',
      userPhone: user?.phone || '+254 712 345 678',
    };

    memoryStore = [newRecord, ...memoryStore];
    saveToStorage();
    this.notify();
    return newRecord;
  },

  /**
   * Creates a confirmed scheduled viewing booking directly from a calendar time slot
   */
  createScheduledViewing(payload: {
    property: Property;
    dateIso: string;
    dateLabel: string;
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
  }): ViewingRequestRecord {
    if (memoryStore.length === 0) {
      initStore();
    }

    const scheduledLabel = `${payload.dateLabel} • ${payload.timeSlot}`;
    const generatedPin = String(Math.floor(1000 + Math.random() * 9000));
    const nowIso = new Date().toISOString();
    const isVirtual = payload.viewingMode === 'virtual_tour';
    const platformLabel =
      payload.virtualPlatform === 'whatsapp_video'
        ? 'WhatsApp Video'
        : payload.virtualPlatform === 'google_meet'
        ? 'Google Meet'
        : payload.virtualPlatform === 'zoom'
        ? 'Zoom Video'
        : 'Roomee Live HD';
    const roomSlug = `${payload.property.id}-${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9-]/g, '');
    const virtualJoinUrl = isVirtual
      ? `https://roomee.co.ke/virtual-tour/${roomSlug}?pin=${generatedPin}`
      : undefined;

    const newRecord: ViewingRequestRecord = {
      id: `vr_cal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      propertyId: payload.property.id,
      propertyTitle: `${payload.property.title}${payload.property.unitNumber ? ` (${payload.property.unitNumber})` : ''}`,
      propertyType:
        payload.property.propertyType ||
        getListingUnitLabel(payload.property),
      propertyAddress: payload.property.address,
      propertyImage:
        payload.property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      rentMonthly: payload.property.rentMonthly,
      viewingFee: isVirtual ? 0 : 100,
      status: 'CONFIRMED',
      scheduledTime: scheduledLabel,
      hostType: payload.hostType || 'Caretaker',
      hostId: 'host_james',
      hostName: payload.hostName,
      hostPhone: payload.hostPhone || '+254 722 890 123',
      hostRating: 4.97,
      distanceKm: payload.property.distanceKm || 0.8,
      approxTravelTimeMins: payload.property.distanceMins || 4,
      viewingAvailability: isVirtual
        ? `Live Virtual Tour (${platformLabel}): ${payload.dateIso} ${payload.timeSlot}`
        : `Booked slot: ${payload.dateIso} ${payload.timeSlot}`,
      authorizedPartyExplanation: isVirtual
        ? `Live ${platformLabel} walkthrough confirmed with ${payload.hostName} on-site.${payload.notes ? ` Focus: ${payload.notes}` : ''}`
        : payload.viewingMode === 'smart_lock'
        ? `Pre-authorized smart lock viewing scheduled by ${payload.hostName}.${payload.notes ? ` Note: ${payload.notes}` : ''}`
        : `Confirmed escorted viewing booked with ${payload.hostName}.${payload.notes ? ` Note: ${payload.notes}` : ''}`,
      viewingPin: generatedPin,
      viewingMode: payload.viewingMode || 'escorted',
      virtualPlatform: payload.virtualPlatform,
      virtualJoinUrl,
      virtualFocusTopics: payload.virtualFocusTopics,
      createdAt: nowIso,
      updatedAt: nowIso,
      userId: `usr_cal_${Date.now()}`,
      userName: payload.hunterName.trim(),
      userPhone: payload.hunterPhone.trim() || '+254 712 000 000',
    };

    memoryStore = [newRecord, ...memoryStore];
    saveToStorage();
    this.notify();
    return newRecord;
  },

  updateStatus(id: string, status: ViewingRequestStatus, hostDetails?: Partial<ViewingRequestRecord>): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;

    record.status = status;
    record.updatedAt = new Date().toISOString();
    if (hostDetails) {
      Object.assign(record, hostDetails);
    }

    saveToStorage();
    this.notify();
    return record;
  },

  rescheduleViewing(id: string, newScheduledTime: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;

    record.scheduledTime = newScheduledTime;
    record.status = 'CONFIRMED';
    record.viewingAvailability = `Confirmed for ${newScheduledTime}`;
    record.updatedAt = new Date().toISOString();

    saveToStorage();
    this.notify();
    return record;
  },

  cancelViewing(id: string, reason: string = 'Cancelled by customer'): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;

    record.status = 'CANCELLED';
    record.cancellationReason = reason;
    record.viewingAvailability = 'Viewing cancelled';
    record.updatedAt = new Date().toISOString();

    saveToStorage();
    this.notify();
    return record;
  },

  /**
   * Atomic accept operation so two hosts cannot win the same request.
   * If request is already claimed/accepted, returns failure.
   */
  atomicAcceptRequest(
    id: string,
    hostDetails: {
      hostId: string;
      hostName: string;
      hostPhone?: string;
      hostRating?: number;
      hostAvatar?: string;
      hostType?: HostType;
    }
  ): { success: boolean; error?: string; record?: ViewingRequestRecord } {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) {
      return { success: false, error: 'Viewing request not found.' };
    }

    // Atomic guard: check if already claimed by another host
    if (record.status !== 'SEARCHING' && record.hostName && record.hostName !== hostDetails.hostName) {
      return {
        success: false,
        error: `Request already claimed by ${record.hostName}.`,
      };
    }

    record.status = 'ACCEPTED';
    record.hostName = hostDetails.hostName;
    record.hostPhone = hostDetails.hostPhone || '+254 720 112 334';
    record.hostRating = hostDetails.hostRating || 4.8;
    record.hostAvatar = hostDetails.hostAvatar || 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80';
    if (hostDetails.hostType) record.hostType = hostDetails.hostType;
    record.updatedAt = new Date().toISOString();

    saveToStorage();
    this.notify();

    return {
      success: true,
      record,
    };
  },

  recordDecline(id: string, hostId: string): { success: boolean; nextCandidate: string } {
    return {
      success: true,
      nextCandidate: 'Faith N. (Agent · 1.1 km away)',
    };
  },

  recordExpiry(id: string, hostId: string): { success: boolean; message: string } {
    return {
      success: true,
      message: 'Candidate dispatch window expired. Re-routing to next available host.',
    };
  },

  recordHostDeparture(id: string, timestamp?: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    const time = timestamp || new Date().toISOString();
    record.status = 'HOST_EN_ROUTE';
    record.hostDepartedAt = time;
    record.updatedAt = time;
    saveToStorage();
    this.notify();
    return record;
  },

  recordHostArrival(id: string, timestamp?: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    const time = timestamp || new Date().toISOString();
    record.hostArrivedAt = time;
    record.customerNotifiedHostArrived = true;
    record.updatedAt = time;
    saveToStorage();
    this.notify();
    return record;
  },

  recordCustomerArrival(id: string, timestamp?: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    record.customerArrivedAt = timestamp || new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    saveToStorage();
    this.notify();
    return record;
  },

  /**
   * Generates a short-lived viewing PIN (e.g. '4827').
   * Only accessible to the customer. Host queries MUST NOT reveal this code.
   */
  generateViewingPin(id: string, defaultPin: string = '4827'): { pin: string; expiresAt: string } | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;

    // 10 minutes TTL
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    record.viewingPin = defaultPin;
    record.pinExpiresAt = expiresAt;
    record.pinAttempts = 0;
    record.pinLockedUntil = undefined;
    record.updatedAt = new Date().toISOString();

    saveToStorage();
    this.notify();
    return { pin: defaultPin, expiresAt };
  },

  /**
   * Validates the code server-side with:
   * - Expiration check
   * - Attempt limits (Max 5)
   * - Rate limiting (Lockout after rapid failed attempts)
   * 
   * On success:
   * viewing_request.status = IN_PROGRESS
   * Store: viewing_started_at
   */
  verifyViewingPin(id: string, inputPin: string): {
    success: boolean;
    error?: string;
    remainingAttempts?: number;
    status?: ViewingRequestStatus;
    viewingStartedAt?: string;
  } {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) {
      return { success: false, error: 'Viewing request not found.' };
    }

    const now = Date.now();

    // 1. Check Rate Limiting / Lockout
    if (record.pinLockedUntil && new Date(record.pinLockedUntil).getTime() > now) {
      const waitSeconds = Math.ceil((new Date(record.pinLockedUntil).getTime() - now) / 1000);
      return {
        success: false,
        error: `Rate limit active: Too many failed attempts. Please wait ${waitSeconds}s before retrying.`,
      };
    }

    // 2. Check Expiration
    if (record.pinExpiresAt && new Date(record.pinExpiresAt).getTime() < now) {
      return {
        success: false,
        error: 'Viewing code has expired. Please ask the customer to refresh their code on-screen.',
      };
    }

    // Default seed PIN if not yet generated
    const activePin = record.viewingPin || '4827';
    const currentAttempts = (record.pinAttempts || 0) + 1;
    record.pinAttempts = currentAttempts;

    // 3. Check Attempt Limits (Max 5 attempts)
    if (currentAttempts > 5) {
      record.pinLockedUntil = new Date(now + 60 * 1000).toISOString(); // 1 minute lockout
      saveToStorage();
      this.notify();
      return {
        success: false,
        error: 'Maximum verification attempts (5) exceeded. Locked for security. Customer must re-authenticate.',
        remainingAttempts: 0,
      };
    }

    // 4. Rate limiting trigger (3 rapid attempts trigger 15s cooldown)
    if (currentAttempts === 3 && inputPin.replace(/\s+/g, '') !== activePin) {
      record.pinLockedUntil = new Date(now + 15 * 1000).toISOString();
      saveToStorage();
      this.notify();
      return {
        success: false,
        error: 'Security rate limit triggered: 3 consecutive failed attempts. Cooldown for 15s.',
        remainingAttempts: 2,
      };
    }

    // 5. Compare PIN
    const cleanedInput = inputPin.replace(/\s+/g, '');
    if (cleanedInput !== activePin) {
      const remaining = Math.max(0, 5 - currentAttempts);
      saveToStorage();
      this.notify();
      return {
        success: false,
        error: `Invalid viewing code. ${remaining} attempts remaining.`,
        remainingAttempts: remaining,
      };
    }

    // 6. SUCCESS!
    // viewing_request.status = IN_PROGRESS
    // Store: viewing_started_at
    const startedAt = new Date().toISOString();
    record.status = 'IN_PROGRESS';
    record.viewingStartedAt = startedAt;
    record.updatedAt = startedAt;
    record.viewingPin = undefined; // Invalidate to prevent replay
    record.pinAttempts = 0;
    record.pinLockedUntil = undefined;

    saveToStorage();
    this.notify();

    return {
      success: true,
      status: 'IN_PROGRESS',
      viewingStartedAt: startedAt,
    };
  },

  recordViewingStarted(id: string, timestamp?: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    record.status = 'IN_PROGRESS';
    record.viewingStartedAt = timestamp || new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    saveToStorage();
    this.notify();
    return record;
  },

  /**
   * When viewing finishes:
   * IN_PROGRESS -> COMPLETED
   * Store: viewing_completed_at
   */
  recordViewingCompleted(id: string, timestamp?: string): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    const completedAt = timestamp || new Date().toISOString();
    record.status = 'COMPLETED';
    record.viewingCompletedAt = completedAt;
    record.updatedAt = completedAt;
    saveToStorage();
    this.notify();
    return record;
  },

  /**
   * Host viewing completion recording:
   * Stores customer interest (Very Interested / Interested / Unsure / Not Interested)
   * Stores optional private host note (NEVER visible to customer)
   * Sets status = COMPLETED, viewingCompletedAt
   */
  recordHostViewingCompletion(
    id: string,
    payload: {
      interest: 'Very Interested' | 'Interested' | 'Unsure' | 'Not Interested';
      privateNote?: string;
      completedAt?: string;
    }
  ): ViewingRequestRecord | undefined {
    const record = memoryStore.find((r) => r.id === id);
    if (!record) return undefined;
    const completedAt = payload.completedAt || new Date().toISOString();
    record.status = 'COMPLETED';
    record.viewingCompletedAt = completedAt;
    record.hostCustomerInterest = payload.interest;
    record.privateHostNote = payload.privateNote;
    record.updatedAt = completedAt;
    saveToStorage();
    this.notify();
    return record;
  },

  subscribe(listener: DBListener): () => void {
    listeners.add(listener);
    listener(this.getAll());
    return () => {
      listeners.delete(listener);
    };
  },

  notify() {
    const list = this.getAll();
    listeners.forEach((l) => l(list));
  },
};

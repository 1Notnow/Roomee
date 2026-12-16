export type HostAvailabilityStatus = 
  | 'OFFLINE'
  | 'AVAILABLE'
  | 'REQUEST_PENDING'
  | 'EN_ROUTE'
  | 'IN_VIEWING'
  | 'BUSY';

export interface HostLocation {
  lat: number;
  lng: number;
  address: string;
  accuracyMeters?: number;
}

export interface HostEligibilityChecks {
  isVerified: boolean;
  isNotSuspended: boolean;
  isProfileComplete: boolean;
  hasAuthorizedProperties: boolean;
  authorizedPropertiesCount: number;
  locationPermissionGranted: boolean;
}

export interface HostPresenceRecord {
  host_id: string;
  online_status: 'ONLINE' | 'OFFLINE';
  last_location: HostLocation;
  last_seen_at: string;
  current_viewing_id: string | null;
  availability_status: HostAvailabilityStatus;
  eligibility: HostEligibilityChecks;
  updated_at: string;
}

const STORAGE_KEY = 'roomee_host_presence_v1';

// Initial default presence record for James K.
const defaultJamesPresence: HostPresenceRecord = {
  host_id: 'host_james',
  online_status: 'OFFLINE',
  last_location: {
    lat: -1.2618,
    lng: 36.8045,
    address: 'Mpaka Road, Westlands, Nairobi',
    accuracyMeters: 8,
  },
  last_seen_at: new Date().toISOString(),
  current_viewing_id: null,
  availability_status: 'OFFLINE',
  eligibility: {
    isVerified: true,
    isNotSuspended: true,
    isProfileComplete: true,
    hasAuthorizedProperties: true,
    authorizedPropertiesCount: 14,
    locationPermissionGranted: true,
  },
  updated_at: new Date().toISOString(),
};

let inMemoryStore: Record<string, HostPresenceRecord> = {};

function initStore(): Record<string, HostPresenceRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      inMemoryStore = JSON.parse(raw);
      return inMemoryStore;
    }
  } catch {}

  inMemoryStore = {
    host_james: defaultJamesPresence,
  };
  saveToStorage();
  return inMemoryStore;
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inMemoryStore));
  } catch {}
}

type PresenceListener = (presence: HostPresenceRecord) => void;
const listeners = new Set<PresenceListener>();

export const HostPresenceDb = {
  getPresence(hostId: string = 'host_james'): HostPresenceRecord {
    if (!inMemoryStore[hostId]) {
      initStore();
    }
    return inMemoryStore[hostId] || { ...defaultJamesPresence, host_id: hostId };
  },

  /**
   * Run 5 eligibility and compliance checks before allowing a host to go online:
   * 1. Host account verified
   * 2. Host not suspended
   * 3. Required profile complete
   * 4. Host has at least one authorized property
   * 5. Location permission available when required for instant dispatch
   */
  evaluateEligibility(hostId: string = 'host_james'): {
    canGoOnline: boolean;
    failedChecks: string[];
    checks: HostEligibilityChecks;
  } {
    const presence = this.getPresence(hostId);
    const checks = presence.eligibility;
    const failedChecks: string[] = [];

    if (!checks.isVerified) {
      failedChecks.push('1. Host account verification is pending or unapproved.');
    }
    if (!checks.isNotSuspended) {
      failedChecks.push('2. Host account is suspended due to compliance review.');
    }
    if (!checks.isProfileComplete) {
      failedChecks.push('3. Required profile information (photo, government ID, phone) is incomplete.');
    }
    if (!checks.hasAuthorizedProperties || checks.authorizedPropertiesCount < 1) {
      failedChecks.push('4. Host must have at least one authorized property assigned.');
    }
    if (!checks.locationPermissionGranted) {
      failedChecks.push('5. Location permission is required for instant viewing dispatch.');
    }

    return {
      canGoOnline: failedChecks.length === 0,
      failedChecks,
      checks,
    };
  },

  /**
   * GO ONLINE
   * Validates all 5 checks, then creates/updates host_presence:
   * online_status = 'ONLINE', availability_status = 'AVAILABLE', last_seen_at = now
   */
  goOnline(
    hostId: string = 'host_james',
    location?: Partial<HostLocation>
  ): {
    success: boolean;
    errors?: string[];
    presence?: HostPresenceRecord;
  } {
    const { canGoOnline, failedChecks } = this.evaluateEligibility(hostId);

    if (!canGoOnline) {
      return {
        success: false,
        errors: failedChecks,
      };
    }

    const presence = this.getPresence(hostId);
    const now = new Date().toISOString();

    presence.online_status = 'ONLINE';
    // If not in an active viewing, set to AVAILABLE
    if (!presence.current_viewing_id) {
      presence.availability_status = 'AVAILABLE';
    }
    presence.last_seen_at = now;
    presence.updated_at = now;

    if (location) {
      presence.last_location = {
        ...presence.last_location,
        ...location,
      };
    }

    inMemoryStore[hostId] = presence;
    saveToStorage();
    this.notify(presence);

    return {
      success: true,
      presence,
    };
  },

  /**
   * GO OFFLINE
   * Rule: "If host has an active viewing, prevent accidental offline state until the active workflow is safely handled."
   */
  goOffline(
    hostId: string = 'host_james',
    options?: { force?: boolean }
  ): {
    success: boolean;
    hasActiveViewing?: boolean;
    activeViewingId?: string;
    error?: string;
    presence?: HostPresenceRecord;
  } {
    const presence = this.getPresence(hostId);

    // Check for active viewing
    const hasActiveViewing = 
      Boolean(presence.current_viewing_id) || 
      presence.availability_status === 'EN_ROUTE' || 
      presence.availability_status === 'IN_VIEWING';

    if (hasActiveViewing && !options?.force) {
      return {
        success: false,
        hasActiveViewing: true,
        activeViewingId: presence.current_viewing_id || 'active_viewing_live',
        error: 'Active viewing in progress. You cannot go offline while travelling or conducting a tour.',
      };
    }

    const now = new Date().toISOString();
    presence.online_status = 'OFFLINE';
    presence.availability_status = 'OFFLINE';
    presence.last_seen_at = now;
    presence.updated_at = now;

    inMemoryStore[hostId] = presence;
    saveToStorage();
    this.notify(presence);

    return {
      success: true,
      presence,
    };
  },

  /**
   * Update host availability status:
   * OFFLINE, AVAILABLE, REQUEST_PENDING, EN_ROUTE, IN_VIEWING, BUSY
   */
  setAvailabilityStatus(
    hostId: string = 'host_james',
    status: HostAvailabilityStatus,
    viewingId?: string | null
  ): HostPresenceRecord {
    const presence = this.getPresence(hostId);
    const now = new Date().toISOString();

    presence.availability_status = status;
    presence.last_seen_at = now;
    presence.updated_at = now;

    if (viewingId !== undefined) {
      presence.current_viewing_id = viewingId;
    }

    if (status === 'OFFLINE') {
      presence.online_status = 'OFFLINE';
    } else {
      presence.online_status = 'ONLINE';
    }

    inMemoryStore[hostId] = presence;
    saveToStorage();
    this.notify(presence);

    return presence;
  },

  /**
   * Update eligibility checks for simulation/testing
   */
  updateEligibility(hostId: string = 'host_james', patch: Partial<HostEligibilityChecks>): HostPresenceRecord {
    const presence = this.getPresence(hostId);
    presence.eligibility = {
      ...presence.eligibility,
      ...patch,
    };
    presence.updated_at = new Date().toISOString();
    inMemoryStore[hostId] = presence;
    saveToStorage();
    this.notify(presence);
    return presence;
  },

  /**
   * Rule: "Do not send instant requests to OFFLINE or BUSY hosts."
   */
  canReceiveInstantRequests(hostId: string = 'host_james'): boolean {
    const presence = this.getPresence(hostId);
    if (presence.online_status === 'OFFLINE') return false;
    if (presence.availability_status === 'OFFLINE' || presence.availability_status === 'BUSY') {
      return false;
    }
    return presence.availability_status === 'AVAILABLE';
  },

  subscribe(listener: PresenceListener): () => void {
    listeners.add(listener);
    listener(this.getPresence());
    return () => {
      listeners.delete(listener);
    };
  },

  notify(record: HostPresenceRecord) {
    listeners.forEach((l) => l(record));
  },
};

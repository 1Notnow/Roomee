/**
 * Roomee Safety Incident Database & Real-Time Alert Engine
 * Manages safety reports, high-risk escalations, emergency alerts,
 * and trusted contact viewing shares with strict privacy protection.
 */

export type SafetyIssueType =
  | 'Property does not exist'
  | 'Different property shown'
  | 'Host identity concern'
  | 'Unsafe location'
  | 'Harassment'
  | 'Asked for unauthorized cash payment'
  | 'Fraud/scam'
  | 'Other';

export type IncidentPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type IncidentStatus = 
  | 'OPEN' 
  | 'INVESTIGATING' 
  | 'ACTION_TAKEN' 
  | 'ESCALATED_POLICE' 
  | 'RESOLVED';

export interface SafetyIncidentRecord {
  id: string; // e.g. SAFE-INC-98214
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  hostId: string;
  hostName: string;
  hostRole: string;
  issueType: SafetyIssueType;
  priority: IncidentPriority;
  isHighRisk: boolean;
  status: IncidentStatus;
  notes: string;
  reporterRole: 'customer' | 'host' | 'anonymous';
  isAnonymous: boolean;
  maskedReporterName: string; // "Never expose the reporter's identity unnecessarily"
  maskedReporterPhone: string;
  emergencyTriggered: boolean;
  locationCoordinates?: {
    lat: number;
    lng: number;
    label: string;
  };
  safetyPersonnelNotified: boolean;
  actionTakenNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrustedContactShareRecord {
  id: string;
  viewingId: string;
  propertyTitle: string;
  hostName: string;
  contactName: string;
  contactPhone: string;
  shareMethod: 'WHATSAPP' | 'SMS' | 'LINK_COPY';
  sharedAt: string;
}

const INCIDENTS_STORAGE_KEY = 'roomee_safety_incidents_v1';
const SHARES_STORAGE_KEY = 'roomee_safety_trusted_shares_v1';

// Initial realistic incidents for safety personnel demonstration
const INITIAL_INCIDENTS: SafetyIncidentRecord[] = [
  {
    id: 'SAFE-INC-84912',
    viewingId: 'vr_seed_prev_01',
    propertyId: 'prop_prev_99',
    propertyTitle: 'Sunset Heights Block B',
    propertyAddress: 'Ngong Road, Near Prestige Plaza',
    hostId: 'ct_unv_09',
    hostName: 'Brian O.',
    hostRole: 'Caretaker Assistant',
    issueType: 'Asked for unauthorized cash payment',
    priority: 'HIGH',
    isHighRisk: true,
    status: 'ACTION_TAKEN',
    notes: 'Host insisted on KSh 2,500 physical gate entrance fee before opening the door. Reporter refused and left.',
    reporterRole: 'customer',
    isAnonymous: false,
    maskedReporterName: 'M*** K***',
    maskedReporterPhone: '+254 7** *** 89',
    emergencyTriggered: false,
    safetyPersonnelNotified: true,
    actionTakenNotes: 'Host account suspended immediately pending investigation. Reporter account credited with safety voucher.',
    createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 23 * 3600 * 1000).toISOString(),
  },
  {
    id: 'SAFE-INC-84755',
    viewingId: 'vr_seed_prev_02',
    propertyId: 'prop_prev_98',
    propertyTitle: 'Riverside Garden Flats',
    propertyAddress: 'Riverside Drive, Nairobi',
    hostId: 'ct_ext_14',
    hostName: 'David N.',
    hostRole: 'Third-Party Agent',
    issueType: 'Different property shown',
    priority: 'MEDIUM',
    isHighRisk: false,
    status: 'INVESTIGATING',
    notes: 'Photos in listing showed modern 2 bedroom with parquet floors; actual unit was uncompleted ground floor under renovation.',
    reporterRole: 'customer',
    isAnonymous: true,
    maskedReporterName: 'Anonymous Reporter (Protected)',
    maskedReporterPhone: 'Masked',
    emergencyTriggered: false,
    safetyPersonnelNotified: true,
    actionTakenNotes: 'Property listing unverified and deactivated until in-person re-inspection.',
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 47 * 3600 * 1000).toISOString(),
  },
];

const INITIAL_SHARES: TrustedContactShareRecord[] = [
  {
    id: 'tcs_01',
    viewingId: 'vr_seed_01',
    propertyTitle: '1 Bedroom Apartment (14 Parklands Avenue)',
    hostName: 'James K.',
    contactName: 'Mum (Grace)',
    contactPhone: '+254 722 *** 119',
    shareMethod: 'WHATSAPP',
    sharedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
  },
];

let incidentsCache: SafetyIncidentRecord[] = [];
let sharesCache: TrustedContactShareRecord[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();

function initStores() {
  try {
    const rawIncidents = localStorage.getItem(INCIDENTS_STORAGE_KEY);
    if (rawIncidents) {
      incidentsCache = JSON.parse(rawIncidents);
    } else {
      incidentsCache = [...INITIAL_INCIDENTS];
      localStorage.setItem(INCIDENTS_STORAGE_KEY, JSON.stringify(incidentsCache));
    }
  } catch {
    incidentsCache = [...INITIAL_INCIDENTS];
  }

  try {
    const rawShares = localStorage.getItem(SHARES_STORAGE_KEY);
    if (rawShares) {
      sharesCache = JSON.parse(rawShares);
    } else {
      sharesCache = [...INITIAL_SHARES];
      localStorage.setItem(SHARES_STORAGE_KEY, JSON.stringify(sharesCache));
    }
  } catch {
    sharesCache = [...INITIAL_SHARES];
  }
}

function persistIncidents() {
  try {
    localStorage.setItem(INCIDENTS_STORAGE_KEY, JSON.stringify(incidentsCache));
  } catch {}
}

function persistShares() {
  try {
    localStorage.setItem(SHARES_STORAGE_KEY, JSON.stringify(sharesCache));
  } catch {}
}

// Check if an issue type is inherently High Risk
export function isIssueTypeHighRisk(issueType: SafetyIssueType): boolean {
  return [
    'Harassment',
    'Unsafe location',
    'Asked for unauthorized cash payment',
    'Fraud/scam',
    'Host identity concern',
  ].includes(issueType);
}

// Mask person name strictly to protect identity: "Maya Kamau" -> "M*** K***"
export function maskName(fullName?: string): string {
  if (!fullName) return 'Anonymous Reporter (Protected)';
  const parts = fullName.trim().split(/\s+/);
  return parts
    .map((p) => (p.length > 0 ? `${p[0]}***` : '***'))
    .join(' ');
}

// Mask phone: "+254712345678" -> "+254 7** *** 78"
export function maskPhone(phone?: string): string {
  if (!phone) return 'Protected';
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 8) return 'Protected';
  const start = clean.slice(0, 5);
  const end = clean.slice(-2);
  return `${start} ** *** ${end}`;
}

export const SafetyIncidentsDb = {
  getAllIncidents(): SafetyIncidentRecord[] {
    if (incidentsCache.length === 0) {
      initStores();
    }
    return [...incidentsCache];
  },

  getHighRiskIncidents(): SafetyIncidentRecord[] {
    return this.getAllIncidents().filter((i) => i.isHighRisk);
  },

  getIncidentById(id: string): SafetyIncidentRecord | undefined {
    return this.getAllIncidents().find((i) => i.id === id);
  },

  createIncident(input: {
    viewingId: string;
    propertyId: string;
    propertyTitle: string;
    propertyAddress: string;
    hostId: string;
    hostName: string;
    hostRole?: string;
    issueType: SafetyIssueType;
    notes: string;
    isAnonymous?: boolean;
    reporterName?: string;
    reporterPhone?: string;
    emergencyTriggered?: boolean;
    locationCoordinates?: { lat: number; lng: number; label: string };
  }): SafetyIncidentRecord {
    if (incidentsCache.length === 0) {
      initStores();
    }

    const highRisk = 
      Boolean(input.emergencyTriggered) || 
      isIssueTypeHighRisk(input.issueType);

    const priority: IncidentPriority = input.emergencyTriggered
      ? 'CRITICAL'
      : input.issueType === 'Harassment' || input.issueType === 'Unsafe location'
      ? 'CRITICAL'
      : highRisk
      ? 'HIGH'
      : 'MEDIUM';

    // Privacy-preserving masking (Strict rule: Never expose the reporter's identity unnecessarily)
    const isAnonymous = Boolean(input.isAnonymous);
    const maskedReporterName = isAnonymous
      ? 'Anonymous Reporter (Identity Fully Protected)'
      : maskName(input.reporterName || 'Maya Kamau');
    const maskedReporterPhone = isAnonymous
      ? 'Confidential (Not Stored)'
      : maskPhone(input.reporterPhone || '+254712345678');

    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const id = `SAFE-INC-${randomSuffix}`;

    const newRecord: SafetyIncidentRecord = {
      id,
      viewingId: input.viewingId,
      propertyId: input.propertyId,
      propertyTitle: input.propertyTitle,
      propertyAddress: input.propertyAddress,
      hostId: input.hostId,
      hostName: input.hostName,
      hostRole: input.hostRole || 'Property Caretaker',
      issueType: input.issueType,
      priority,
      isHighRisk: highRisk,
      status: input.emergencyTriggered ? 'INVESTIGATING' : 'OPEN',
      notes: input.notes,
      reporterRole: isAnonymous ? 'anonymous' : 'customer',
      isAnonymous,
      maskedReporterName,
      maskedReporterPhone,
      emergencyTriggered: Boolean(input.emergencyTriggered),
      locationCoordinates: input.locationCoordinates || {
        lat: -1.2680,
        lng: 36.8120,
        label: '14 Parklands Avenue, Nairobi',
      },
      safetyPersonnelNotified: highRisk,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    incidentsCache = [newRecord, ...incidentsCache];
    persistIncidents();
    this.notify();
    return newRecord;
  },

  updateIncidentStatus(
    id: string,
    status: IncidentStatus,
    actionNotes?: string
  ): SafetyIncidentRecord | undefined {
    if (incidentsCache.length === 0) {
      initStores();
    }
    const idx = incidentsCache.findIndex((i) => i.id === id);
    if (idx === -1) return undefined;

    incidentsCache[idx] = {
      ...incidentsCache[idx],
      status,
      actionTakenNotes: actionNotes || incidentsCache[idx].actionTakenNotes,
      updatedAt: new Date().toISOString(),
    };

    persistIncidents();
    this.notify();
    return incidentsCache[idx];
  },

  // -------------------------------------------------------------
  // Trusted Contact Share Records
  // -------------------------------------------------------------
  getSharesForViewing(viewingId: string): TrustedContactShareRecord[] {
    if (sharesCache.length === 0) {
      initStores();
    }
    return sharesCache.filter((s) => s.viewingId === viewingId);
  },

  recordShare(input: {
    viewingId: string;
    propertyTitle: string;
    hostName: string;
    contactName: string;
    contactPhone: string;
    shareMethod: 'WHATSAPP' | 'SMS' | 'LINK_COPY';
  }): TrustedContactShareRecord {
    if (sharesCache.length === 0) {
      initStores();
    }

    const newShare: TrustedContactShareRecord = {
      id: `tcs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      viewingId: input.viewingId,
      propertyTitle: input.propertyTitle,
      hostName: input.hostName,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      shareMethod: input.shareMethod,
      sharedAt: new Date().toISOString(),
    };

    sharesCache = [newShare, ...sharesCache];
    persistShares();
    this.notify();
    return newShare;
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  notify() {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('SafetyIncidentsDb notification error:', err);
      }
    });
  },
};

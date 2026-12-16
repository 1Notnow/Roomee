/**
 * Roomee Admin Verification Center Data Engine
 * Centralized observable store managing verification queues for:
 * Landlords, Hosts, Agents, and Properties with strict audit logging.
 * Rule: "Never modify verification history silently."
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';
import { CURRENT_ADMIN } from './mockData.ts';

export type VerificationCategory = 'LANDLORDS' | 'HOSTS' | 'AGENTS' | 'PROPERTIES';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'INFO_REQUESTED' | 'REJECTED';
export type ChecklistItemStatus = 'VERIFIED' | 'PENDING' | 'FAILED' | 'NOT_PROVIDED';

export interface VerificationChecklist {
  identity: ChecklistItemStatus;
  location: ChecklistItemStatus;
  documents: ChecklistItemStatus;
  photos: ChecklistItemStatus;
}

export interface VerificationHistoryLog {
  id: string;
  admin: string; // Operator who performed the action
  action: 'APPROVE' | 'REQUEST_MORE_INFORMATION' | 'REJECT' | 'CHECKLIST_UPDATE';
  timestamp: string; // Human-readable timestamp
  timestampIso: string;
  reason: string; // Mandatory explanation
  previousStatus: VerificationStatus;
  newStatus: VerificationStatus;
}

export interface SubmittedDocument {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  fileType: 'image' | 'pdf';
  uploadedAt: string;
  status: 'VALID' | 'PENDING' | 'BLURRY' | 'REJECTED';
  notes?: string;
}

export interface VerificationQueueItem {
  id: string; // e.g. 'RM20481'
  displayCode: string; // e.g. 'PROPERTY #RM20481'
  category: VerificationCategory;
  title: string; // e.g. 'Sunrise Apartments'
  subtitle?: string; // e.g. 'Ahmed Properties Ltd · Parklands'
  submittedTimeAgo: string; // e.g. '2 hours ago'
  submittedAt: string;
  applicant: {
    name: string;
    phone: string;
    email: string;
    idNumberMasked: string; // Redacted National ID / alien number
    idType: string;
    avatar?: string;
  };
  details: {
    address: string;
    neighborhood: string;
    coordinates?: { lat: number; lng: number };
    lrNumber?: string; // Land registry title deed number
    licenseNumber?: string; // Agent license number
    unitsCount?: number;
    description?: string;
  };
  checklist: VerificationChecklist;
  documents: SubmittedDocument[];
  photos: string[];
  status: VerificationStatus;
  historyLogs: VerificationHistoryLog[];
}

// ----------------------------------------------------------------------------
// Initial Queue Seeds
// ----------------------------------------------------------------------------

const SEED_VERIFICATION_ITEMS: VerificationQueueItem[] = [
  // 1. PROPERTIES: PROPERTY #RM20481 (EXACTLY AS SPECIFIED IN USER REQUEST)
  {
    id: 'RM20481',
    displayCode: 'PROPERTY #RM20481',
    category: 'PROPERTIES',
    title: 'Sunrise Apartments',
    subtitle: 'Ahmed Properties Ltd · Parklands',
    submittedTimeAgo: '2 hours ago',
    submittedAt: 'Today, 10:45 AM',
    applicant: {
      name: 'Ahmed Properties Ltd (Rep: Farouk Ahmed)',
      phone: '+254 720 ••• 110',
      email: 'mgmt@ahmedproperties.co.ke',
      idNumberMasked: 'CPR/2018/••••',
      idType: 'Certificate of Incorporation',
      avatar: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=300&q=80',
    },
    details: {
      address: '14 Parklands Avenue, Nairobi',
      neighborhood: 'Parklands',
      coordinates: { lat: -1.2618, lng: 36.8189 },
      lrNumber: 'LR NO. 209/18491/2 (Parklands)',
      unitsCount: 16,
      description: 'Modern 16-unit residential complex featuring on-site caretaker station and biometric gate locks.',
    },
    // Verification: Identity ✓, Location ✓, Documents Pending, Photos ✓
    checklist: {
      identity: 'VERIFIED',
      location: 'VERIFIED',
      documents: 'PENDING',
      photos: 'VERIFIED',
    },
    documents: [
      {
        id: 'doc_title_01',
        title: 'Title Deed LR 209/18491/2 (Ministry of Lands Registry)',
        type: 'Title Deed Certificate',
        fileUrl: 'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '2 hours ago',
        status: 'PENDING',
        notes: 'Awaiting operator seal verification against ArdhiSasa land register.',
      },
      {
        id: 'doc_kplc_01',
        title: 'KPLC Commercial Power Meter Bill (Account #881204)',
        type: 'Utility Bill Authorization',
        fileUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '2 hours ago',
        status: 'VALID',
        notes: 'Address matches 14 Parklands Avenue.',
      },
      {
        id: 'doc_tax_01',
        title: 'KRA Tax Compliance Certificate (KRA/2026/8819)',
        type: 'Tax Authority Clearance',
        fileUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '2 hours ago',
        status: 'VALID',
        notes: 'Valid through Dec 2026.',
      },
    ],
    photos: [
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
    ],
    status: 'PENDING',
    historyLogs: [
      {
        id: 'LOG-001',
        admin: 'System Intake Service',
        action: 'CHECKLIST_UPDATE',
        timestamp: '2 hours ago (10:45 AM)',
        timestampIso: new Date(Date.now() - 7200000).toISOString(),
        reason: 'Automated GPS geofence match and photo liveness pass. Title Deed document queued for human operator review.',
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
      },
    ],
  },

  // 2. PROPERTIES: The Obsidian Loft (Kilimani)
  {
    id: 'RM20484',
    displayCode: 'PROPERTY #RM20484',
    category: 'PROPERTIES',
    title: 'The Obsidian Loft 4B',
    subtitle: 'Samuel Gathii · Kilimani',
    submittedTimeAgo: '4 hours ago',
    submittedAt: 'Today, 08:30 AM',
    applicant: {
      name: 'Samuel Gathii',
      phone: '+254 711 ••• 320',
      email: 'samuel.gathii@zenithrealty.co.ke',
      idNumberMasked: '11••••76',
      idType: 'National Identity Card',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80',
    },
    details: {
      address: 'Wood Avenue, Kilimani, Nairobi',
      neighborhood: 'Kilimani',
      coordinates: { lat: -1.2921, lng: 36.7856 },
      lrNumber: 'LR NO. 209/10492/4 (Kilimani)',
      unitsCount: 8,
      description: 'Industrial aesthetic duplex loft with floor-to-ceiling windows and fiber internet.',
    },
    checklist: {
      identity: 'VERIFIED',
      location: 'VERIFIED',
      documents: 'VERIFIED',
      photos: 'VERIFIED',
    },
    documents: [
      {
        id: 'doc_obsidian_01',
        title: 'Title Deed LR 209/10492/4 (Verified by Nairobi Land Registry)',
        type: 'Title Deed Certificate',
        fileUrl: 'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '4 hours ago',
        status: 'VALID',
        notes: 'Land Registry official stamp confirmed.',
      },
    ],
    photos: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
    ],
    status: 'PENDING',
    historyLogs: [
      {
        id: 'LOG-002',
        admin: 'System Intake Service',
        action: 'CHECKLIST_UPDATE',
        timestamp: '4 hours ago',
        timestampIso: new Date(Date.now() - 14400000).toISOString(),
        reason: 'Automated 4-pillar verification checks matched.',
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
      },
    ],
  },

  // 3. LANDLORDS: David Njoroge (Highlands Holdings)
  {
    id: 'LL-4019',
    displayCode: 'LANDLORD #LL-4019',
    category: 'LANDLORDS',
    title: 'David Njoroge (Highlands Holdings)',
    subtitle: 'Lavington Portfolio · 1 Property',
    submittedTimeAgo: '1 hour ago',
    submittedAt: 'Today, 11:30 AM',
    applicant: {
      name: 'David Njoroge',
      phone: '+254 714 ••• 998',
      email: 'dnjoroge@yahoo.com',
      idNumberMasked: '19••••32',
      idType: 'National Identity Card',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    },
    details: {
      address: 'Gitanga Road, Lavington, Nairobi',
      neighborhood: 'Lavington',
      coordinates: { lat: -1.2815, lng: 36.7688 },
      lrNumber: 'LR NO. 209/7718/1 (Lavington)',
      unitsCount: 6,
      description: 'Private landlord submitting personal national identity and ownership authority for Gitanga residency.',
    },
    // Verification: Identity Pending, Location ✓, Documents Pending, Photos ✓
    checklist: {
      identity: 'PENDING',
      location: 'VERIFIED',
      documents: 'PENDING',
      photos: 'VERIFIED',
    },
    documents: [
      {
        id: 'doc_nid_01',
        title: 'National Identity Card Scan (Front & Back)',
        type: 'Government ID',
        fileUrl: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '1 hour ago',
        status: 'BLURRY',
        notes: 'Back barcode is unreadable due to low scanner resolution.',
      },
      {
        id: 'doc_deed_lav',
        title: 'Deed of Transfer / Grant of Probate',
        type: 'Ownership Authority',
        fileUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '1 hour ago',
        status: 'PENDING',
        notes: 'Missing certified advocate stamp.',
      },
    ],
    photos: [
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80',
    ],
    status: 'PENDING',
    historyLogs: [
      {
        id: 'LOG-003',
        admin: 'System Intake Service',
        action: 'CHECKLIST_UPDATE',
        timestamp: '1 hour ago',
        timestampIso: new Date(Date.now() - 3600000).toISOString(),
        reason: 'Application queued. OCR flag: ID scan blur index exceeded 18%.',
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
      },
    ],
  },

  // 4. HOSTS: Brian Otieno (Accreditation Queue)
  {
    id: 'HST-8921',
    displayCode: 'HOST #HST-8921',
    category: 'HOSTS',
    title: 'Brian Otieno (Host Accreditation)',
    subtitle: 'Lavington & Valley Arcade Sector',
    submittedTimeAgo: '3 hours ago',
    submittedAt: 'Today, 09:15 AM',
    applicant: {
      name: 'Brian Otieno',
      phone: '+254 734 ••• 202',
      email: 'brian.otieno@gmail.com',
      idNumberMasked: '28••••91',
      idType: 'National ID & Police Clearance',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    },
    details: {
      address: 'Valley Arcade Shopping Centre, Nairobi',
      neighborhood: 'Lavington',
      coordinates: { lat: -1.2840, lng: 36.7710 },
      description: 'Accreditation applicant applying for licensed property host status across Lavington sector.',
    },
    // Verification: Identity ✓, Location ✓, Documents Pending, Photos ✓
    checklist: {
      identity: 'VERIFIED',
      location: 'VERIFIED',
      documents: 'PENDING',
      photos: 'VERIFIED',
    },
    documents: [
      {
        id: 'doc_police_01',
        title: 'Directorate of Criminal Investigations (DCI) Police Clearance Certificate',
        type: 'Good Conduct Certificate',
        fileUrl: 'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '3 hours ago',
        status: 'PENDING',
        notes: 'Serial #DCI/2026/89401 awaiting eCitizen digital QR verification.',
      },
      {
        id: 'doc_landlord_auth_01',
        title: 'Caretaker Representation Letter from Valley Suites Mgmt',
        type: 'Authorization Letter',
        fileUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '3 hours ago',
        status: 'VALID',
        notes: 'Signed by Building Manager.',
      },
    ],
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
    ],
    status: 'PENDING',
    historyLogs: [
      {
        id: 'LOG-004',
        admin: 'System Intake Service',
        action: 'CHECKLIST_UPDATE',
        timestamp: '3 hours ago',
        timestampIso: new Date(Date.now() - 10800000).toISOString(),
        reason: 'Host applicant passed background liveness check. Awaiting DCI QR code validation.',
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
      },
    ],
  },

  // 5. AGENTS: Kevin Mwangi (Knight Frank Nairobi)
  {
    id: 'AGT-3302',
    displayCode: 'AGENT #AGT-3302',
    category: 'AGENTS',
    title: 'Kevin Mwangi (Knight Frank Nairobi)',
    subtitle: 'Estate Agents Registration Board (EARB) Queue',
    submittedTimeAgo: '5 hours ago',
    submittedAt: 'Today, 07:45 AM',
    applicant: {
      name: 'Kevin Mwangi',
      phone: '+254 734 ••• 921',
      email: 'kmwangi@urbanrealty.ke',
      idNumberMasked: '27••••15',
      idType: 'EARB Practicing Certificate',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=300&q=80',
    },
    details: {
      address: 'Lion Place, Waiyaki Way, Westlands, Nairobi',
      neighborhood: 'Westlands',
      licenseNumber: 'EARB/2026/1102',
      coordinates: { lat: -1.2640, lng: 36.8010 },
      description: 'Senior commercial & residential real estate agent applying for verified platform agent tier with 42 listings.',
    },
    // Verification: Identity ✓, Location ✓, Documents Pending, Photos ✓
    checklist: {
      identity: 'VERIFIED',
      location: 'VERIFIED',
      documents: 'PENDING',
      photos: 'VERIFIED',
    },
    documents: [
      {
        id: 'doc_earb_01',
        title: 'Estate Agents Registration Board (EARB) 2026 Annual License',
        type: 'Professional Practicing License',
        fileUrl: 'https://images.unsplash.com/photo-1618042164219-62c820f10723?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '5 hours ago',
        status: 'PENDING',
        notes: 'Awaiting EARB gazetted list verification.',
      },
      {
        id: 'doc_pi_01',
        title: 'Professional Indemnity Insurance Policy (KSh 50M cover)',
        type: 'Indemnity Insurance',
        fileUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80',
        fileType: 'image',
        uploadedAt: '5 hours ago',
        status: 'VALID',
        notes: 'Covered by Jubilee Insurance Kenya.',
      },
    ],
    photos: [
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80',
    ],
    status: 'PENDING',
    historyLogs: [
      {
        id: 'LOG-005',
        admin: 'System Intake Service',
        action: 'CHECKLIST_UPDATE',
        timestamp: '5 hours ago',
        timestampIso: new Date(Date.now() - 18000000).toISOString(),
        reason: 'Agency letter of affiliation verified. EARB practicing certificate queued for human check.',
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
      },
    ],
  },
];

class VerificationCenterEngine {
  private items: VerificationQueueItem[] = [...SEED_VERIFICATION_ITEMS];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getItemsByCategory(category: VerificationCategory): VerificationQueueItem[] {
    return this.items.filter((item) => item.category === category);
  }

  public getItemById(id: string): VerificationQueueItem | undefined {
    return this.items.find((item) => item.id === id);
  }

  public getAllPendingCount(): number {
    return this.items.filter((item) => item.status === 'PENDING').length;
  }

  public getCategoryCounts(): Record<VerificationCategory, { total: number; pending: number }> {
    const counts: Record<VerificationCategory, { total: number; pending: number }> = {
      LANDLORDS: { total: 0, pending: 0 },
      HOSTS: { total: 0, pending: 0 },
      AGENTS: { total: 0, pending: 0 },
      PROPERTIES: { total: 0, pending: 0 },
    };

    this.items.forEach((item) => {
      counts[item.category].total += 1;
      if (item.status === 'PENDING') {
        counts[item.category].pending += 1;
      }
    });

    return counts;
  }

  /**
   * Action 1: APPROVE
   * Approves verification, awards Verified Badge, and logs permanent audit entry.
   * Requirement: Never modify verification history silently.
   */
  public approveVerification(itemId: string, adminName: string, reason: string): boolean {
    const item = this.items.find((i) => i.id === itemId);
    if (!item) return false;

    const previousStatus = item.status;
    item.status = 'VERIFIED';
    item.checklist.documents = 'VERIFIED';
    item.checklist.identity = 'VERIFIED';
    item.checklist.location = 'VERIFIED';
    item.checklist.photos = 'VERIFIED';

    const timestampIso = new Date().toISOString();
    const timestampFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    const logEntry: VerificationHistoryLog = {
      id: `VLOG-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'APPROVE',
      timestamp: timestampFormatted,
      timestampIso,
      reason: reason || 'Verified all submitted documentation, land registry records, and physical inspection checklist.',
      previousStatus,
      newStatus: 'VERIFIED',
    };

    item.historyLogs = [logEntry, ...item.historyLogs];

    // Mirror to global immutable audit trail
    AdminControlCenterStore.addAuditLog(
      'VERIFICATION_APPROVED',
      `${item.displayCode} (${item.title})`,
      'SUCCESS',
      `Admin: ${adminName}. Reason: ${logEntry.reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 2: REQUEST MORE INFORMATION
   * Requires items to be resubmitted, logs permanent audit entry.
   * Requirement: Never modify verification history silently.
   */
  public requestMoreInformation(itemId: string, adminName: string, requiredItemsReason: string): boolean {
    const item = this.items.find((i) => i.id === itemId);
    if (!item) return false;

    const previousStatus = item.status;
    item.status = 'INFO_REQUESTED';
    item.checklist.documents = 'PENDING';

    const timestampIso = new Date().toISOString();
    const timestampFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    const logEntry: VerificationHistoryLog = {
      id: `VLOG-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'REQUEST_MORE_INFORMATION',
      timestamp: timestampFormatted,
      timestampIso,
      reason: requiredItemsReason,
      previousStatus,
      newStatus: 'INFO_REQUESTED',
    };

    item.historyLogs = [logEntry, ...item.historyLogs];

    // Mirror to global immutable audit trail
    AdminControlCenterStore.addAuditLog(
      'VERIFICATION_INFO_REQUESTED',
      `${item.displayCode} (${item.title})`,
      'WARNING',
      `Admin: ${adminName}. Requested: ${requiredItemsReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 3: REJECT
   * MANDATORY REQUIREMENT: Require reason for rejection.
   * Logs: Admin, Action, Timestamp, Reason. Never modify history silently.
   */
  public rejectVerification(itemId: string, adminName: string, mandatoryReason: string): boolean {
    if (!mandatoryReason || !mandatoryReason.trim()) {
      throw new Error('Mandatory requirement: Reason for rejection must be provided.');
    }

    const item = this.items.find((i) => i.id === itemId);
    if (!item) return false;

    const previousStatus = item.status;
    item.status = 'REJECTED';
    item.checklist.documents = 'FAILED';

    const timestampIso = new Date().toISOString();
    const timestampFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    const logEntry: VerificationHistoryLog = {
      id: `VLOG-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'REJECT',
      timestamp: timestampFormatted,
      timestampIso,
      reason: mandatoryReason.trim(),
      previousStatus,
      newStatus: 'REJECTED',
    };

    item.historyLogs = [logEntry, ...item.historyLogs];

    // Mirror to global immutable audit trail
    AdminControlCenterStore.addAuditLog(
      'VERIFICATION_REJECTED',
      `${item.displayCode} (${item.title})`,
      'FAILED',
      `Admin: ${adminName}. Rejection Reason: ${mandatoryReason.trim()}`
    );

    this.notify();
    return true;
  }

  /**
   * Checklist pillar status updater
   */
  public updateChecklistPillar(
    itemId: string,
    pillar: keyof VerificationChecklist,
    status: ChecklistItemStatus,
    adminName: string
  ) {
    const item = this.items.find((i) => i.id === itemId);
    if (!item) return;

    item.checklist[pillar] = status;

    const timestampFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    item.historyLogs = [
      {
        id: `VLOG-${Date.now().toString().slice(-4)}`,
        admin: adminName,
        action: 'CHECKLIST_UPDATE',
        timestamp: timestampFormatted,
        timestampIso: new Date().toISOString(),
        reason: `Updated ${pillar} checklist status to ${status}.`,
        previousStatus: item.status,
        newStatus: item.status,
      },
      ...item.historyLogs,
    ];

    this.notify();
  }
}

export const VerificationCenterStore = new VerificationCenterEngine();

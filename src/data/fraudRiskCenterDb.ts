/**
 * Roomee Fraud & Risk Center Data Engine
 * 
 * Core Principle: "A risk signal is not automatically proof of fraud. Admin must investigate."
 * 
 * Covers all 9 required heuristic risk categories:
 * 1. Duplicate property photos
 * 2. Repeated duplicate locations
 * 3. Unusually frequent listing creation
 * 4. Multiple accounts associated with suspicious patterns
 * 5. Repeated customer reports
 * 6. Misleading availability
 * 7. Suspicious payment requests
 * 8. Repeated host no-shows
 * 9. Repeated customer no-shows
 * 
 * Risk levels: LOW | MEDIUM | HIGH | CRITICAL
 * Actions:
 * - Open Investigation
 * - Request Verification
 * - Temporarily Restrict
 * - Suspend Listing
 * - Suspend Account
 * - Clear Signal
 * 
 * Immutable Audit Trail for all administrative actions.
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';
import { CURRENT_ADMIN } from './mockData.ts';

export type FraudRiskSignalCategory =
  | 'DUPLICATE_PROPERTY_PHOTOS'
  | 'REPEATED_DUPLICATE_LOCATIONS'
  | 'UNUSUALLY_FREQUENT_LISTING_CREATION'
  | 'MULTIPLE_ACCOUNTS_SUSPICIOUS_PATTERNS'
  | 'REPEATED_CUSTOMER_REPORTS'
  | 'MISLEADING_AVAILABILITY'
  | 'SUSPICIOUS_PAYMENT_REQUESTS'
  | 'REPEATED_HOST_NO_SHOWS'
  | 'REPEATED_CUSTOMER_NO_SHOWS';

export type FraudRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type FraudRiskSignalStatus =
  | 'OPEN'
  | 'INVESTIGATING'
  | 'VERIFICATION_REQUESTED'
  | 'TEMPORARILY_RESTRICTED'
  | 'LISTING_SUSPENDED'
  | 'ACCOUNT_SUSPENDED'
  | 'CLEARED';

export interface FraudRiskAuditEntry {
  id: string;
  signalId: string;
  adminName: string;
  action:
    | 'OPEN_INVESTIGATION'
    | 'REQUEST_VERIFICATION'
    | 'TEMPORARILY_RESTRICT'
    | 'SUSPEND_LISTING'
    | 'SUSPEND_ACCOUNT'
    | 'CLEAR_SIGNAL';
  actionLabel: string;
  timestamp: string;
  reason: string;
  targetEntity: string;
  previousStatus: FraudRiskSignalStatus;
  newStatus: FraudRiskSignalStatus;
}

export interface FraudRiskSignal {
  id: string;
  category: FraudRiskSignalCategory;
  categoryLabel: string;
  riskLevel: FraudRiskLevel;
  status: FraudRiskSignalStatus;
  detectedAt: string;
  timeAgo: string;
  targetType: 'LISTING' | 'USER_ACCOUNT' | 'HOST' | 'HUNTER' | 'DEVICE_CLUSTER';
  targetId: string;
  targetName: string;
  secondaryTarget?: string;
  evidence: {
    summary: string;
    details: string;
    metrics: Record<string, string | number>;
    photoThumbnails?: string[];
    clusterAccounts?: string[];
    logSnippets?: string[];
  };
  investigationNotes?: string;
  assignedAdmin?: string;
  auditTrail: FraudRiskAuditEntry[];
}

export const CATEGORY_META: Record<FraudRiskSignalCategory, { label: string; defaultRisk: FraudRiskLevel; iconName: string }> = {
  DUPLICATE_PROPERTY_PHOTOS: {
    label: 'Duplicate Property Photos',
    defaultRisk: 'CRITICAL',
    iconName: 'Copy',
  },
  REPEATED_DUPLICATE_LOCATIONS: {
    label: 'Repeated Duplicate Locations',
    defaultRisk: 'HIGH',
    iconName: 'MapPin',
  },
  UNUSUALLY_FREQUENT_LISTING_CREATION: {
    label: 'Unusually Frequent Listing Creation',
    defaultRisk: 'HIGH',
    iconName: 'Zap',
  },
  MULTIPLE_ACCOUNTS_SUSPICIOUS_PATTERNS: {
    label: 'Multiple Accounts (Suspicious Patterns)',
    defaultRisk: 'CRITICAL',
    iconName: 'Users',
  },
  REPEATED_CUSTOMER_REPORTS: {
    label: 'Repeated Customer Reports',
    defaultRisk: 'HIGH',
    iconName: 'AlertTriangle',
  },
  MISLEADING_AVAILABILITY: {
    label: 'Misleading Availability',
    defaultRisk: 'MEDIUM',
    iconName: 'CalendarX',
  },
  SUSPICIOUS_PAYMENT_REQUESTS: {
    label: 'Suspicious Payment Requests',
    defaultRisk: 'CRITICAL',
    iconName: 'CreditCard',
  },
  REPEATED_HOST_NO_SHOWS: {
    label: 'Repeated Host No-Shows',
    defaultRisk: 'HIGH',
    iconName: 'UserX',
  },
  REPEATED_CUSTOMER_NO_SHOWS: {
    label: 'Repeated Customer No-Shows',
    defaultRisk: 'LOW',
    iconName: 'Clock',
  },
};

// ----------------------------------------------------------------------------
// Initial Realistic Seeds Covering All 9 Categories
// ----------------------------------------------------------------------------

const SEED_SIGNALS: FraudRiskSignal[] = [
  // 1. Duplicate property photos
  {
    id: 'SIG-RISK-201',
    category: 'DUPLICATE_PROPERTY_PHOTOS',
    categoryLabel: 'Duplicate Property Photos',
    riskLevel: 'CRITICAL',
    status: 'OPEN',
    detectedAt: 'Today, 11:42 AM',
    timeAgo: '45 mins ago',
    targetType: 'LISTING',
    targetId: 'prop_rev_9021',
    targetName: 'Kilimani Luxury 2 Bedroom Apartment',
    secondaryTarget: 'Matched with: prop_roysambu_401 (Listed 2025)',
    evidence: {
      summary: 'Computer Vision perceptual hash (pHash) match of 98.4% across 4 interior living room and balcony photographs.',
      details: 'Listing photos for Kilimani Luxury 2 Bed were submitted under a newly registered account, but identical pixel composition exists on a different property registered in Roysambu under a distinct landlord.',
      metrics: {
        'Perceptual Hash Match': '98.4%',
        'Matching Photo Count': '4 of 6 photos',
        'Prior Listing Age': '4 months ago',
        'Metadata Exif Delta': 'Stripped EXIF tags',
      },
      photoThumbnails: [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=500&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=500&q=80',
      ],
    },
    auditTrail: [
      {
        id: 'AUD-SIG-201-1',
        signalId: 'SIG-RISK-201',
        adminName: 'Computer Vision Heuristics Engine',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 11:42 AM',
        reason: 'Automated perceptual hash match flagged duplicate media against catalog database.',
        targetEntity: 'Listing: prop_rev_9021',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 2. Repeated duplicate locations
  {
    id: 'SIG-RISK-202',
    category: 'REPEATED_DUPLICATE_LOCATIONS',
    categoryLabel: 'Repeated Duplicate Locations',
    riskLevel: 'HIGH',
    status: 'OPEN',
    detectedAt: 'Today, 10:15 AM',
    timeAgo: '2 hours ago',
    targetType: 'LISTING',
    targetId: 'prop_mpaka_clst',
    targetName: '4 Separate Studio Listings on Mpaka Road',
    secondaryTarget: 'GPS Coordinates: -1.2618, 36.8045',
    evidence: {
      summary: '4 distinct listings submitted under 3 different landlord accounts share identical GPS coordinates within a 1.5-meter radius.',
      details: 'Automated geospatial clustering detected simultaneous active listings claiming different building names (Sunrise Court, Mpaka Heights, Westlands Deluxe) on the exact same physical parcel boundary.',
      metrics: {
        'Coordinate Coincidence': '1.5m radius',
        'Distinct Landlord IDs': '3 accounts',
        'Different Building Names': '3 claimed names',
        'Rent Variance': 'KSh 18k - KSh 35k',
      },
    },
    auditTrail: [
      {
        id: 'AUD-SIG-202-1',
        signalId: 'SIG-RISK-202',
        adminName: 'Geospatial Heuristics Engine',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 10:15 AM',
        reason: 'Parcel density outlier: Multiple non-cooperating landlords registering same physical parcel.',
        targetEntity: 'Parcel: LR 209/18491',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 3. Unusually frequent listing creation
  {
    id: 'SIG-RISK-203',
    category: 'UNUSUALLY_FREQUENT_LISTING_CREATION',
    categoryLabel: 'Unusually Frequent Listing Creation',
    riskLevel: 'HIGH',
    status: 'INVESTIGATING',
    detectedAt: 'Today, 08:30 AM',
    timeAgo: '4 hours ago',
    targetType: 'USER_ACCOUNT',
    targetId: 'usr_l_rapid_99',
    targetName: 'Landlord Account: David K. (Rapid Submissions)',
    evidence: {
      summary: 'Newly created account published 14 premium listings in 18 minutes from a single residential IP address.',
      details: 'Account was registered at 08:12 AM and completed 14 multi-bedroom apartment listings with stock images before 08:30 AM without saving drafts or previewing.',
      metrics: {
        'Listings Created': '14 properties',
        'Creation Cadence': '1 listing every 77 seconds',
        'Account Age': '4 hours old',
        'Draft Time Spent': '< 10 seconds per listing',
      },
    },
    assignedAdmin: 'Alex Otieno (Admin Ops)',
    investigationNotes: 'Reviewing automated intake rate limiter. Contacted user phone to verify portfolio agency affiliation.',
    auditTrail: [
      {
        id: 'AUD-SIG-203-1',
        signalId: 'SIG-RISK-203',
        adminName: 'Rate Limiter Engine',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 08:30 AM',
        reason: 'Velocity threshold exceeded: > 5 listings created in 1 hour by unverified tier account.',
        targetEntity: 'User: usr_l_rapid_99',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
      {
        id: 'AUD-SIG-203-2',
        signalId: 'SIG-RISK-203',
        adminName: 'Alex Otieno (Admin Ops)',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Open Investigation',
        timestamp: 'Today, 09:10 AM',
        reason: 'Assigned to human investigator to determine if bulk agent or fraudulent scraper.',
        targetEntity: 'User: usr_l_rapid_99',
        previousStatus: 'OPEN',
        newStatus: 'INVESTIGATING',
      },
    ],
  },

  // 4. Multiple accounts associated with suspicious patterns
  {
    id: 'SIG-RISK-204',
    category: 'MULTIPLE_ACCOUNTS_SUSPICIOUS_PATTERNS',
    categoryLabel: 'Multiple Accounts (Suspicious Patterns)',
    riskLevel: 'CRITICAL',
    status: 'OPEN',
    detectedAt: 'Today, 07:15 AM',
    timeAgo: '5 hours ago',
    targetType: 'DEVICE_CLUSTER',
    targetId: 'DEV-FPR-88192',
    targetName: 'Device Fingerprint Cluster (5 Accounts)',
    evidence: {
      summary: '3 landlord accounts and 2 host accounts share identical WebGL canvas fingerprint, TCP user-agent, and common M-Pesa till prefix.',
      details: 'Hardware entropy analysis detected multiple ostensibly independent accounts operating from the same hardware browser instance with cyclical cross-viewing requests.',
      metrics: {
        'Linked Accounts': '5 total (3 Landlords, 2 Hosts)',
        'Canvas Hash': 'SHA256: d8f1...39c0',
        'Common IP Subnet': '197.237.112.0/24',
        'Cross-Booking Loops': '8 viewing requests among cluster',
      },
      clusterAccounts: [
        'usr_landlord_alpha (John M.)',
        'usr_landlord_beta (Francis K.)',
        'usr_landlord_gamma (Kelvin O.)',
        'ct_host_pair_1 (Eric W.)',
        'ct_host_pair_2 (Simon M.)',
      ],
    },
    auditTrail: [
      {
        id: 'AUD-SIG-204-1',
        signalId: 'SIG-RISK-204',
        adminName: 'Security Fingerprint Engine',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 07:15 AM',
        reason: 'Multi-account collusion graph detected: Shared hardware canvas with self-referential bookings.',
        targetEntity: 'Cluster: DEV-FPR-88192',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 5. Repeated customer reports
  {
    id: 'SIG-RISK-205',
    category: 'REPEATED_CUSTOMER_REPORTS',
    categoryLabel: 'Repeated Customer Reports',
    riskLevel: 'HIGH',
    status: 'INVESTIGATING',
    detectedAt: 'Yesterday, 04:30 PM',
    timeAgo: '1 day ago',
    targetType: 'HOST',
    targetId: 'ct_charles_m',
    targetName: 'Host: Charles M. (Parklands)',
    evidence: {
      summary: '4 independent hunters filed reports within 48 hours stating host demanded outside viewing payment.',
      details: 'Reporters stated that upon arrival at Silver Springs Court, caretaker claimed Roomee viewing fee was only for online booking and demanded KSh 1,000 cash at the gate.',
      metrics: {
        'Independent Reports': '4 unique hunters',
        'Time Window': '48 hours',
        'Property Involved': 'Silver Springs Court B4',
        'Reporters Verified': '100% verified viewings',
      },
      logSnippets: [
        '"Host said we must pay KSh 1,000 to his pocket or he will not open the gate." - Hunter #1',
        '"Demanded cash holding fee at entrance gate." - Hunter #2',
      ],
    },
    assignedAdmin: 'Alex Otieno (Admin Ops)',
    investigationNotes: 'Reviewed in-app chat logs. Interviewed property landlord Ahmed Properties regarding gate protocol.',
    auditTrail: [
      {
        id: 'AUD-SIG-205-1',
        signalId: 'SIG-RISK-205',
        adminName: 'Customer Safety Triage',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Yesterday, 04:30 PM',
        reason: 'Report count threshold: 4 verified customer safety reports on single host account.',
        targetEntity: 'Host: ct_charles_m',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
      {
        id: 'AUD-SIG-205-2',
        signalId: 'SIG-RISK-205',
        adminName: 'Alex Otieno (Admin Ops)',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Open Investigation',
        timestamp: 'Yesterday, 05:00 PM',
        reason: 'Opened formal review to protect platform trust without pre-judging.',
        targetEntity: 'Host: ct_charles_m',
        previousStatus: 'OPEN',
        newStatus: 'INVESTIGATING',
      },
    ],
  },

  // 6. Misleading availability
  {
    id: 'SIG-RISK-206',
    category: 'MISLEADING_AVAILABILITY',
    categoryLabel: 'Misleading Availability',
    riskLevel: 'MEDIUM',
    status: 'OPEN',
    detectedAt: 'Yesterday, 02:00 PM',
    timeAgo: '1 day ago',
    targetType: 'LISTING',
    targetId: 'prop_kile_avail',
    targetName: 'Kileleshwa Garden Flat 5 (Instant View Active)',
    evidence: {
      summary: 'Unit advertised as vacant with View Now enabled, but 3 instant dispatches were aborted due to "unit occupied by existing tenant".',
      details: 'Discrepancy detected between marketing status and real physical status. Landlord confirmed tenant lease runs through April 2026.',
      metrics: {
        'Aborted Dispatches': '3 tours aborted',
        'Customer Refund Costs': 'KSh 900 refunded',
        'Current Physical Occupancy': 'Occupied by existing tenant',
      },
    },
    auditTrail: [
      {
        id: 'AUD-SIG-206-1',
        signalId: 'SIG-RISK-206',
        adminName: 'Dispatch Telemetry Monitor',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Yesterday, 02:00 PM',
        reason: 'Viewing abortion anomaly: Repeated landlord cancellations for unvacated units.',
        targetEntity: 'Listing: prop_kile_avail',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 7. Suspicious payment requests
  {
    id: 'SIG-RISK-207',
    category: 'SUSPICIOUS_PAYMENT_REQUESTS',
    categoryLabel: 'Suspicious Payment Requests',
    riskLevel: 'CRITICAL',
    status: 'OPEN',
    detectedAt: 'Today, 12:10 PM',
    timeAgo: '25 mins ago',
    targetType: 'HOST',
    targetId: 'ct_brian_o',
    targetName: 'Host: Brian Otieno (Valley Arcade)',
    evidence: {
      summary: 'In-app chat NLP heuristic detected direct solicitation of KSh 5,000 personal M-Pesa transfer to bypass Roomee Escrow.',
      details: 'Host sent message: "Send KSh 5,000 holding deposit to my personal M-Pesa 0734202110 right now so I guarantee nobody else gets the keys." Violates escrow safety standards.',
      metrics: {
        'Keywords Flagged': 'personal mpesa, bypass app, holding fee direct',
        'Amount Demanded': 'KSh 5,000',
        'Channel': 'In-App Secure Chat',
        'Confidence Score': '99.1%',
      },
      logSnippets: [
        '"Send KSh 5,000 holding deposit to my personal M-Pesa 0734202110 right now so I guarantee nobody else gets the keys."'
      ],
    },
    auditTrail: [
      {
        id: 'AUD-SIG-207-1',
        signalId: 'SIG-RISK-207',
        adminName: 'Payment Heuristics NLP Filter',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 12:10 PM',
        reason: 'Zero-tolerance off-platform deposit solicitation detected in chat session.',
        targetEntity: 'Host: ct_brian_o',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 8. Repeated host no-shows
  {
    id: 'SIG-RISK-208',
    category: 'REPEATED_HOST_NO_SHOWS',
    categoryLabel: 'Repeated Host No-Shows',
    riskLevel: 'HIGH',
    status: 'OPEN',
    detectedAt: 'Today, 01:20 PM',
    timeAgo: '15 mins ago',
    targetType: 'HOST',
    targetId: 'ct_geoffrey_n',
    targetName: 'Accredited Host: Geoffrey N. (Westlands)',
    evidence: {
      summary: 'Host missed 3 consecutive scheduled viewing appointments in 24 hours without cancelling or answering dispatch alerts.',
      details: 'Automated GPS geofence confirmed host was located > 8km away from property gates during confirmed booking windows with phone reachable.',
      metrics: {
        'Consecutive No-Shows': '3 tours',
        'Hunter Waiting Time': 'Avg 28 minutes',
        'Geofence Distance at Booking Time': '8.4 km away',
        'Customer Satisfaction Impact': '3 one-star ratings',
      },
    },
    auditTrail: [
      {
        id: 'AUD-SIG-208-1',
        signalId: 'SIG-RISK-208',
        adminName: 'Viewing Attendance Geofence Engine',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Today, 01:20 PM',
        reason: 'Host reliability drop: 3 consecutive unexcused no-shows.',
        targetEntity: 'Host: ct_geoffrey_n',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },

  // 9. Repeated customer no-shows
  {
    id: 'SIG-RISK-209',
    category: 'REPEATED_CUSTOMER_NO_SHOWS',
    categoryLabel: 'Repeated Customer No-Shows',
    riskLevel: 'LOW',
    status: 'OPEN',
    detectedAt: 'Yesterday, 06:15 PM',
    timeAgo: '1 day ago',
    targetType: 'HUNTER',
    targetId: 'usr_h_ghost_12',
    targetName: 'Hunter Account: Victor M. (Ghost Bookings)',
    evidence: {
      summary: 'Hunter initiated and abandoned 5 on-demand viewing dispatches in 3 days, causing hosts to arrive at empty meeting gates.',
      details: 'Hosts arrived at gates on time and waited for 15 minutes without hunter answering phone calls or showing up.',
      metrics: {
        'Abandoned Tours': '5 viewings',
        'Lost Host Travel Time': '124 minutes aggregate',
        'Account Age': '1 week old',
      },
    },
    auditTrail: [
      {
        id: 'AUD-SIG-209-1',
        signalId: 'SIG-RISK-209',
        adminName: 'Hunter Attendance Monitor',
        action: 'OPEN_INVESTIGATION',
        actionLabel: 'Signal Detected',
        timestamp: 'Yesterday, 06:15 PM',
        reason: 'High no-show frequency: 5 unattended dispatches.',
        targetEntity: 'Hunter: usr_h_ghost_12',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
  },
];

class FraudRiskCenterEngine {
  private signals: FraudRiskSignal[] = [...SEED_SIGNALS];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getAllSignals(): FraudRiskSignal[] {
    return [...this.signals];
  }

  public getSignals(filterLevel?: FraudRiskLevel | 'ALL', filterCategory?: FraudRiskSignalCategory | 'ALL'): FraudRiskSignal[] {
    return this.signals.filter((s) => {
      const matchLevel = !filterLevel || filterLevel === 'ALL' || s.riskLevel === filterLevel;
      const matchCat = !filterCategory || filterCategory === 'ALL' || s.category === filterCategory;
      return matchLevel && matchCat;
    });
  }

  public getSignalById(id: string): FraudRiskSignal | undefined {
    return this.signals.find((s) => s.id === id);
  }

  public getCounts() {
    const total = this.signals.length;
    const critical = this.signals.filter((s) => s.riskLevel === 'CRITICAL' && s.status !== 'CLEARED').length;
    const high = this.signals.filter((s) => s.riskLevel === 'HIGH' && s.status !== 'CLEARED').length;
    const medium = this.signals.filter((s) => s.riskLevel === 'MEDIUM' && s.status !== 'CLEARED').length;
    const low = this.signals.filter((s) => s.riskLevel === 'LOW' && s.status !== 'CLEARED').length;
    const investigating = this.signals.filter((s) => s.status === 'INVESTIGATING').length;
    const open = this.signals.filter((s) => s.status === 'OPEN').length;

    return { total, critical, high, medium, low, investigating, open };
  }

  // --------------------------------------------------------------------------
  // ADMINISTRATIVE INVESTIGATION ACTIONS (WITH MANDATORY AUDIT TRAIL)
  // --------------------------------------------------------------------------

  /**
   * Action 1: Open Investigation
   */
  public openInvestigation(signalId: string, adminName: string, notes: string): boolean {
    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'INVESTIGATING';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = notes;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'OPEN_INVESTIGATION',
      actionLabel: 'Investigation Opened',
      timestamp,
      reason: notes || 'Admin opened formal inquiry to examine evidence without automatic accusations.',
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'INVESTIGATING',
    };

    signal.auditTrail.unshift(auditEntry);

    // Global audit trail mirror
    AdminControlCenterStore.addAuditLog(
      'FRAUD_INVESTIGATION_OPENED',
      `${signal.id} (${signal.categoryLabel})`,
      'WARNING',
      `Admin: ${adminName}. Notes: ${notes}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 2: Request Verification
   */
  public requestVerification(signalId: string, adminName: string, details: string): boolean {
    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'VERIFICATION_REQUESTED';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = `Verification Requested: ${details}`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'REQUEST_VERIFICATION',
      actionLabel: 'Verification Requested',
      timestamp,
      reason: details,
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'VERIFICATION_REQUESTED',
    };

    signal.auditTrail.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'FRAUD_VERIFICATION_REQUESTED',
      `${signal.id} (${signal.targetName})`,
      'WARNING',
      `Admin: ${adminName}. Requested proof: ${details}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 3: Temporarily Restrict
   */
  public temporarilyRestrict(signalId: string, adminName: string, durationHours: number, reason: string): boolean {
    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'TEMPORARILY_RESTRICTED';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = `Restricted for ${durationHours}h: ${reason}`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'TEMPORARILY_RESTRICT',
      actionLabel: `Restricted (${durationHours}h)`,
      timestamp,
      reason,
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'TEMPORARILY_RESTRICTED',
    };

    signal.auditTrail.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'ACCOUNT_TEMPORARILY_RESTRICTED',
      `${signal.id} (${signal.targetName})`,
      'WARNING',
      `Admin: ${adminName}. Duration: ${durationHours}h. Rationale: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 4: Suspend Listing
   */
  public suspendListing(signalId: string, adminName: string, mandatoryReason: string): boolean {
    if (!mandatoryReason.trim()) throw new Error('Mandatory reason required for listing suspension.');

    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'LISTING_SUSPENDED';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = `Listing Suspended: ${mandatoryReason}`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'SUSPEND_LISTING',
      actionLabel: 'Listing Suspended',
      timestamp,
      reason: mandatoryReason,
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'LISTING_SUSPENDED',
    };

    signal.auditTrail.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'LISTING_SUSPENDED',
      `${signal.id} (${signal.targetName})`,
      'FAILED',
      `Admin: ${adminName}. Reason: ${mandatoryReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 5: Suspend Account
   */
  public suspendAccount(signalId: string, adminName: string, mandatoryReason: string): boolean {
    if (!mandatoryReason.trim()) throw new Error('Mandatory reason required for account suspension.');

    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'ACCOUNT_SUSPENDED';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = `Account Suspended: ${mandatoryReason}`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'SUSPEND_ACCOUNT',
      actionLabel: 'Account Suspended',
      timestamp,
      reason: mandatoryReason,
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'ACCOUNT_SUSPENDED',
    };

    signal.auditTrail.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'USER_ACCOUNT_SUSPENDED',
      `${signal.id} (${signal.targetName})`,
      'FAILED',
      `Admin: ${adminName}. Reason: ${mandatoryReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 6: Clear Signal
   */
  public clearSignal(signalId: string, adminName: string, justification: string): boolean {
    const signal = this.signals.find((s) => s.id === signalId);
    if (!signal) return false;

    const previousStatus = signal.status;
    signal.status = 'CLEARED';
    signal.assignedAdmin = adminName;
    signal.investigationNotes = `Cleared Legitimate: ${justification}`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();
    const auditEntry: FraudRiskAuditEntry = {
      id: `AUD-FRAUD-${Date.now().toString().slice(-4)}`,
      signalId,
      adminName,
      action: 'CLEAR_SIGNAL',
      actionLabel: 'Signal Cleared (Legitimate)',
      timestamp,
      reason: justification || 'Investigation concluded: Legitimate behavior verified with no fraudulent intent.',
      targetEntity: `${signal.targetType}: ${signal.targetName}`,
      previousStatus,
      newStatus: 'CLEARED',
    };

    signal.auditTrail.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'FRAUD_SIGNAL_CLEARED',
      `${signal.id} (${signal.targetName})`,
      'SUCCESS',
      `Admin: ${adminName}. Legitimate justification: ${justification}`
    );

    this.notify();
    return true;
  }
}

export const FraudRiskStore = new FraudRiskCenterEngine();

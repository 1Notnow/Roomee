/**
 * Roomee Admin Safety Case Management Data Engine
 * 
 * Manages formal safety cases, timelines, authorized actions, internal notes,
 * and immutable case history with strict access restricted to authorized safety personnel.
 * 
 * Case Example:
 * CASE #SAFE2041
 * Priority: HIGH
 * Type: Suspicious Off-Platform Payment Request
 * Viewing: #RV10292
 * Property: Sunrise Apartments
 * Reporter: Protected user reference
 * 
 * Timeline:
 * - Viewing requested
 * - Host accepted
 * - Chat interaction
 * - Issue reported
 * 
 * Authorized Actions:
 * - Contact User
 * - Temporarily Restrict Account
 * - Pause Property
 * - Escalate
 * - Resolve
 * 
 * Internal Case Notes
 * Immutable Case History
 * Restrict access to authorized safety personnel
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';
import { CURRENT_ADMIN } from './mockData.ts';

export type SafetyCasePriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type SafetyCaseStatus = 'OPEN' | 'INVESTIGATING' | 'ACTION_TAKEN' | 'ESCALATED' | 'RESOLVED';

export type SafetyCaseActionType =
  | 'CONTACT_USER'
  | 'TEMPORARILY_RESTRICT_ACCOUNT'
  | 'PAUSE_PROPERTY'
  | 'ESCALATE'
  | 'RESOLVE'
  | 'ADD_INTERNAL_NOTE'
  | 'CASE_OPENED';

export interface SafetyCaseTimelineEvent {
  id: string;
  stageName: string; // e.g. "Viewing requested", "Host accepted", "Chat interaction", "Issue reported"
  timestamp: string;
  detail: string;
  iconType: 'request' | 'accept' | 'chat' | 'report' | 'action' | 'note' | 'resolve';
  actor?: string;
  chatSnippet?: string;
}

export interface SafetyCaseInternalNote {
  id: string;
  author: string;
  authorRole: string;
  timestamp: string;
  content: string;
}

export interface SafetyCaseHistoryLog {
  id: string;
  admin: string;
  action: SafetyCaseActionType;
  actionLabel: string;
  timestamp: string;
  reason: string;
  targetEntity: string;
  previousStatus: SafetyCaseStatus;
  newStatus: SafetyCaseStatus;
}

export interface SafetyCase {
  id: string; // e.g. "CASE #SAFE2041"
  code: string; // "SAFE2041"
  priority: SafetyCasePriority;
  type: string; // "Suspicious Off-Platform Payment Request"
  viewingId: string; // "#RV10292"
  propertyTitle: string; // "Sunrise Apartments"
  propertyAddress: string;
  propertyId: string;
  isPropertyPaused: boolean;
  reporter: {
    referenceCode: string; // "Protected user reference"
    protectedLabel: string;
    maskedPhone: string;
    accountRole: 'Hunter' | 'Verified Resident' | 'Anonymous';
    isIdentityRedacted: boolean;
  };
  targetAccount: {
    id: string;
    name: string; // "Charles M."
    role: 'HOST' | 'CARETAKER' | 'AGENT' | 'LANDLORD';
    maskedPhone: string;
    status: 'ACTIVE' | 'TEMPORARILY_RESTRICTED' | 'SUSPENDED';
    restrictionDurationHours?: number;
    restrictionExpiresAt?: string;
  };
  status: SafetyCaseStatus;
  reportedAt: string;
  timeline: SafetyCaseTimelineEvent[];
  internalNotes: SafetyCaseInternalNote[];
  caseHistory: SafetyCaseHistoryLog[];
  assignedSafetyOfficer?: string;
  clearanceLevelRequired: 'AUTHORIZED_SAFETY_PERSONNEL';
  evidenceDetails: {
    chatSummary: string;
    offPlatformAmount?: number;
    paymentChannelRequested?: string;
    hunterSafetyImpact: string;
  };
}

// ----------------------------------------------------------------------------
// Initial Realistic Seeds Featuring Exact CASE #SAFE2041
// ----------------------------------------------------------------------------

const SEED_SAFETY_CASES: SafetyCase[] = [
  // 1. EXACT CASE FROM SPECIFICATION: CASE #SAFE2041
  {
    id: 'CASE #SAFE2041',
    code: 'SAFE2041',
    priority: 'HIGH',
    type: 'Suspicious Off-Platform Payment Request',
    viewingId: '#RV10292',
    propertyTitle: 'Sunrise Apartments',
    propertyAddress: '14 Parklands Avenue, Nairobi',
    propertyId: 'prop_sunrise_01',
    isPropertyPaused: false,
    reporter: {
      referenceCode: 'Protected user reference',
      protectedLabel: 'Protected user reference (#USR-REF-99214)',
      maskedPhone: '+254 712 ••• 678',
      accountRole: 'Hunter',
      isIdentityRedacted: true,
    },
    targetAccount: {
      id: 'ct_charles_m',
      name: 'Charles M.',
      role: 'HOST',
      maskedPhone: '+254 720 ••• 110',
      status: 'ACTIVE',
    },
    status: 'OPEN',
    reportedAt: 'Today, 10:25 AM',
    timeline: [
      {
        id: 'TL-01',
        stageName: 'Viewing requested',
        timestamp: 'Today, 10:15 AM',
        detail: 'Hunter initiated instant View Now request for Unit 4B at Sunrise Apartments. Escrow fee held by Roomee vault.',
        iconType: 'request',
        actor: 'Protected user reference',
      },
      {
        id: 'TL-02',
        stageName: 'Host accepted',
        timestamp: 'Today, 10:17 AM',
        detail: 'Host Charles M. accepted viewing dispatch with estimated 8-minute ETA to main compound entrance.',
        iconType: 'accept',
        actor: 'Charles M. (Host)',
      },
      {
        id: 'TL-03',
        stageName: 'Chat interaction',
        timestamp: 'Today, 10:22 AM',
        detail: 'Host initiated chat requesting direct off-platform funds prior to unlock.',
        iconType: 'chat',
        actor: 'Charles M. (Host)',
        chatSnippet: '"Kindly send KSh 3,500 security deposit pass to my personal M-Pesa line 0720•••110 right now so the gate caretaker can issue the electronic keycard before you enter the lobby."',
      },
      {
        id: 'TL-04',
        stageName: 'Issue reported',
        timestamp: 'Today, 10:25 AM',
        detail: 'Hunter reported suspicious payment demand using in-app viewing safety shield. Viewing immediately paused; case auto-routed to Tier 2 Safety triage.',
        iconType: 'report',
        actor: 'Protected user reference',
      },
    ],
    internalNotes: [
      {
        id: 'NOTE-101',
        author: 'Alex Otieno',
        authorRole: 'Lead Safety Officer (#SO-401)',
        timestamp: 'Today, 10:30 AM',
        content: 'Cross-checked chat transcripts against NLP regex patterns. Clear violation of marketplace payment terms (zero-tolerance off-platform deposit demand). Host has 2 active viewing dispatches today that require inspection.',
      },
      {
        id: 'NOTE-102',
        author: 'Faith Muthoni',
        authorRole: 'Trust & Safety Analyst',
        timestamp: 'Today, 10:38 AM',
        content: 'Contacted Sunrise Apartments property management office (Ahmed Properties Ltd). Landlord confirmed they do not mandate pre-viewing gate fees. Charles M. is acting without landlord authorization.',
      },
    ],
    caseHistory: [
      {
        id: 'AUD-SAFE-2041-01',
        admin: 'Intake Safety Triage Engine',
        action: 'CASE_OPENED',
        actionLabel: 'Safety Case Created',
        timestamp: 'Today, 10:25 AM',
        reason: 'Automated viewing incident escalation for off-platform payment solicitation.',
        targetEntity: 'Host: Charles M. / Property: Sunrise Apartments',
        previousStatus: 'OPEN',
        newStatus: 'OPEN',
      },
    ],
    assignedSafetyOfficer: 'Alex Otieno (Lead Safety Officer)',
    clearanceLevelRequired: 'AUTHORIZED_SAFETY_PERSONNEL',
    evidenceDetails: {
      chatSummary: 'Direct WhatsApp/chat solicitation of KSh 3,500 fee outside Roomee escrow system.',
      offPlatformAmount: 3500,
      paymentChannelRequested: 'Personal M-Pesa (0720•••110)',
      hunterSafetyImpact: 'Hunter aborted viewing before arriving at property gate; funds in escrow secure.',
    },
  },

  // 2. CRITICAL CASE: Harassment / Threat Concern at Ngong Road
  {
    id: 'CASE #SAFE2038',
    code: 'SAFE2038',
    priority: 'CRITICAL',
    type: 'Host Aggression & Unsafe Conduct',
    viewingId: '#RV10280',
    propertyTitle: 'Sunset Heights Block B',
    propertyAddress: 'Ngong Road, Near Prestige Plaza',
    propertyId: 'prop_sunset_02',
    isPropertyPaused: true,
    reporter: {
      referenceCode: 'Protected user reference',
      protectedLabel: 'Protected user reference (#USR-REF-84112)',
      maskedPhone: '+254 733 ••• 901',
      accountRole: 'Hunter',
      isIdentityRedacted: true,
    },
    targetAccount: {
      id: 'ct_unv_09',
      name: 'Brian O.',
      role: 'HOST',
      maskedPhone: '+254 711 ••• 334',
      status: 'TEMPORARILY_RESTRICTED',
      restrictionDurationHours: 72,
      restrictionExpiresAt: 'In 48 hours',
    },
    status: 'ACTION_TAKEN',
    reportedAt: 'Yesterday, 04:30 PM',
    timeline: [
      {
        id: 'TL-2038-01',
        stageName: 'Viewing requested',
        timestamp: 'Yesterday, 04:00 PM',
        detail: 'Scheduled viewing requested for 2-bedroom unit.',
        iconType: 'request',
        actor: 'Protected user reference',
      },
      {
        id: 'TL-2038-02',
        stageName: 'Host accepted',
        timestamp: 'Yesterday, 04:05 PM',
        detail: 'Host Brian O. met hunter at building lobby.',
        iconType: 'accept',
        actor: 'Brian O. (Host)',
      },
      {
        id: 'TL-2038-03',
        stageName: 'Chat interaction',
        timestamp: 'Yesterday, 04:20 PM',
        detail: 'Host demanded hunter hand over physical national ID and demanded cash payment to view rooftop amenities.',
        iconType: 'chat',
        actor: 'Brian O. (Host)',
        chatSnippet: '"You must leave your physical ID card with me and pay KSh 1,000 cash or no viewing upstairs."',
      },
      {
        id: 'TL-2038-04',
        stageName: 'Issue reported',
        timestamp: 'Yesterday, 04:30 PM',
        detail: 'Hunter exited premises and triggered safety escalation.',
        iconType: 'report',
        actor: 'Protected user reference',
      },
    ],
    internalNotes: [
      {
        id: 'NOTE-2038-1',
        author: 'Alex Otieno',
        authorRole: 'Lead Safety Officer',
        timestamp: 'Yesterday, 04:45 PM',
        content: 'Applied emergency 72h temporary account restriction. Property listing paused pending full investigation with building management.',
      },
    ],
    caseHistory: [
      {
        id: 'AUD-SAFE-2038-01',
        admin: 'Alex Otieno',
        action: 'TEMPORARILY_RESTRICT_ACCOUNT',
        actionLabel: 'Account Temporarily Restricted (72h)',
        timestamp: 'Yesterday, 04:45 PM',
        reason: 'Violation of guest privacy & physical intimidation reported.',
        targetEntity: 'Host: Brian O.',
        previousStatus: 'OPEN',
        newStatus: 'ACTION_TAKEN',
      },
      {
        id: 'AUD-SAFE-2038-02',
        admin: 'Alex Otieno',
        action: 'PAUSE_PROPERTY',
        actionLabel: 'Property Paused',
        timestamp: 'Yesterday, 04:48 PM',
        reason: 'Temporary marketplace delist until host replacement verified.',
        targetEntity: 'Property: Sunset Heights Block B',
        previousStatus: 'ACTION_TAKEN',
        newStatus: 'ACTION_TAKEN',
      },
    ],
    assignedSafetyOfficer: 'Alex Otieno (Lead Safety Officer)',
    clearanceLevelRequired: 'AUTHORIZED_SAFETY_PERSONNEL',
    evidenceDetails: {
      chatSummary: 'Coercive ID confiscation demand & unauthorized cash access charge.',
      offPlatformAmount: 1000,
      paymentChannelRequested: 'Physical Cash',
      hunterSafetyImpact: 'Hunter left safely without physical injury; safety voucher issued.',
    },
  },

  // 3. MEDIUM PRIORITY: Misleading Unit / Bait & Switch
  {
    id: 'CASE #SAFE2035',
    code: 'SAFE2035',
    priority: 'MEDIUM',
    type: 'Different Property Shown (Bait & Switch)',
    viewingId: '#RV10264',
    propertyTitle: 'Riverside Garden Flats',
    propertyAddress: 'Riverside Drive, Nairobi',
    propertyId: 'prop_riverside_04',
    isPropertyPaused: false,
    reporter: {
      referenceCode: 'Protected user reference',
      protectedLabel: 'Protected user reference (#USR-REF-71042)',
      maskedPhone: '+254 722 ••• 998',
      accountRole: 'Hunter',
      isIdentityRedacted: true,
    },
    targetAccount: {
      id: 'ct_ext_14',
      name: 'David N.',
      role: 'AGENT',
      maskedPhone: '+254 734 ••• 882',
      status: 'ACTIVE',
    },
    status: 'INVESTIGATING',
    reportedAt: '2 days ago',
    timeline: [
      {
        id: 'TL-2035-01',
        stageName: 'Viewing requested',
        timestamp: '2 days ago, 02:00 PM',
        detail: 'Hunter booked viewing for listed penthouse unit with balcony.',
        iconType: 'request',
        actor: 'Protected user reference',
      },
      {
        id: 'TL-2035-02',
        stageName: 'Host accepted',
        timestamp: '2 days ago, 02:10 PM',
        detail: 'Agent David N. confirmed appointment.',
        iconType: 'accept',
        actor: 'David N. (Agent)',
      },
      {
        id: 'TL-2035-03',
        stageName: 'Chat interaction',
        timestamp: '2 days ago, 02:30 PM',
        detail: 'Agent stated on arrival: "The penthouse was just taken an hour ago, but let me show you this ground floor unit instead."',
        iconType: 'chat',
        actor: 'David N. (Agent)',
      },
      {
        id: 'TL-2035-04',
        stageName: 'Issue reported',
        timestamp: '2 days ago, 03:00 PM',
        detail: 'Hunter reported bait and switch. Unit shown did not match verified listing photos.',
        iconType: 'report',
        actor: 'Protected user reference',
      },
    ],
    internalNotes: [
      {
        id: 'NOTE-2035-1',
        author: 'Alex Otieno',
        authorRole: 'Lead Safety Officer',
        timestamp: '2 days ago, 03:15 PM',
        content: 'Agent claims honest timing mismatch. Reviewing listing update timestamps with landlord.',
      },
    ],
    caseHistory: [
      {
        id: 'AUD-SAFE-2035-01',
        admin: 'Alex Otieno',
        action: 'CONTACT_USER',
        actionLabel: 'Contacted Agent & Reporter',
        timestamp: '2 days ago, 03:20 PM',
        reason: 'Requested proof of lease date for penthouse unit.',
        targetEntity: 'Agent: David N.',
        previousStatus: 'OPEN',
        newStatus: 'INVESTIGATING',
      },
    ],
    assignedSafetyOfficer: 'Alex Otieno (Lead Safety Officer)',
    clearanceLevelRequired: 'AUTHORIZED_SAFETY_PERSONNEL',
    evidenceDetails: {
      chatSummary: 'Unannounced substitution of listed penthouse for ground floor studio.',
      hunterSafetyImpact: 'Hunter spent travel time; viewing fee refunded.',
    },
  },
];

// ----------------------------------------------------------------------------
// Reactive Store Implementation
// ----------------------------------------------------------------------------

class SafetyCaseManagementEngine {
  private cases: SafetyCase[] = [...SEED_SAFETY_CASES];
  private isAuthorizedOfficer: boolean = true; // Authorized Safety Personnel session
  private activeOfficerName: string = CURRENT_ADMIN.name;
  private activeOfficerRole: string = 'Lead Safety Officer (Clearance L3)';
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getAllCases(): SafetyCase[] {
    return [...this.cases];
  }

  public getCaseById(id: string): SafetyCase | undefined {
    return this.cases.find((c) => c.id === id || c.code === id.replace('CASE #', '').trim());
  }

  public getCounts() {
    const total = this.cases.length;
    const open = this.cases.filter((c) => c.status === 'OPEN').length;
    const highAndCritical = this.cases.filter((c) => (c.priority === 'HIGH' || c.priority === 'CRITICAL') && c.status !== 'RESOLVED').length;
    const investigating = this.cases.filter((c) => c.status === 'INVESTIGATING' || c.status === 'ACTION_TAKEN').length;
    const resolved = this.cases.filter((c) => c.status === 'RESOLVED').length;

    return { total, open, highAndCritical, investigating, resolved };
  }

  public isUserAuthorized(): boolean {
    return this.isAuthorizedOfficer;
  }

  public getActiveOfficer() {
    return {
      name: this.activeOfficerName,
      role: this.activeOfficerRole,
      badge: '#SO-401 (Trust & Safety Lead)',
      clearance: 'LEVEL_3_SECURITY',
    };
  }

  // --------------------------------------------------------------------------
  // AUTHORIZED ACTIONS (EXACT 5 AS REQUESTED)
  // --------------------------------------------------------------------------

  /**
   * Action 1: Contact User
   */
  public contactUser(
    caseId: string,
    adminName: string,
    targetRecipient: 'REPORTER' | 'HOST' | 'BOTH',
    messageSubject: string,
    messageBody: string
  ): boolean {
    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const previousStatus = safetyCase.status;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    const recipientLabel = targetRecipient === 'REPORTER'
      ? safetyCase.reporter.referenceCode
      : targetRecipient === 'HOST'
      ? `${safetyCase.targetAccount.name} (${safetyCase.targetAccount.role})`
      : 'Both Reporter and Host';

    // 1. Append Timeline event
    safetyCase.timeline.push({
      id: `TL-ACT-${Date.now().toString().slice(-4)}`,
      stageName: `Safety Officer Outbound Message: ${messageSubject}`,
      timestamp,
      detail: `Dispatched official inquiry to ${recipientLabel}. Message: "${messageBody}"`,
      iconType: 'action',
      actor: adminName,
    });

    // 2. Append Audit Log
    const auditEntry: SafetyCaseHistoryLog = {
      id: `AUD-ACT-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'CONTACT_USER',
      actionLabel: `Contacted ${recipientLabel}`,
      timestamp,
      reason: `Subject: ${messageSubject}. Message: ${messageBody}`,
      targetEntity: recipientLabel,
      previousStatus,
      newStatus: safetyCase.status,
    };
    safetyCase.caseHistory.unshift(auditEntry);

    // 3. Mirror to AdminControlCenterStore
    AdminControlCenterStore.addAuditLog(
      'SAFETY_CASE_USER_CONTACTED',
      `${safetyCase.id} (${recipientLabel})`,
      'WARNING',
      `Admin: ${adminName}. Subject: ${messageSubject}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 2: Temporarily Restrict Account
   */
  public temporarilyRestrictAccount(
    caseId: string,
    adminName: string,
    durationHours: number,
    mandatoryReason: string
  ): boolean {
    if (!mandatoryReason.trim()) throw new Error('Mandatory rationale required for temporary restriction.');

    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const previousStatus = safetyCase.status;
    safetyCase.status = 'ACTION_TAKEN';
    safetyCase.targetAccount.status = 'TEMPORARILY_RESTRICTED';
    safetyCase.targetAccount.restrictionDurationHours = durationHours;
    safetyCase.targetAccount.restrictionExpiresAt = `In ${durationHours} hours`;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    // 1. Timeline event
    safetyCase.timeline.push({
      id: `TL-ACT-${Date.now().toString().slice(-4)}`,
      stageName: `Account Temporarily Restricted (${durationHours}h)`,
      timestamp,
      detail: `Applied ${durationHours}-hour lock on account ${safetyCase.targetAccount.name}. Dispatches and viewings frozen. Reason: ${mandatoryReason}`,
      iconType: 'action',
      actor: adminName,
    });

    // 2. Audit history
    const auditEntry: SafetyCaseHistoryLog = {
      id: `AUD-ACT-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'TEMPORARILY_RESTRICT_ACCOUNT',
      actionLabel: `Restricted Account (${durationHours}h)`,
      timestamp,
      reason: mandatoryReason,
      targetEntity: `Account: ${safetyCase.targetAccount.name} (${safetyCase.targetAccount.role})`,
      previousStatus,
      newStatus: 'ACTION_TAKEN',
    };
    safetyCase.caseHistory.unshift(auditEntry);

    // 3. Mirror
    AdminControlCenterStore.addAuditLog(
      'ACCOUNT_TEMPORARILY_RESTRICTED',
      `${safetyCase.id} (${safetyCase.targetAccount.name})`,
      'FAILED',
      `Admin: ${adminName}. Duration: ${durationHours}h. Reason: ${mandatoryReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 3: Pause Property
   */
  public pauseProperty(
    caseId: string,
    adminName: string,
    mandatoryReason: string
  ): boolean {
    if (!mandatoryReason.trim()) throw new Error('Mandatory rationale required to pause property.');

    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const previousStatus = safetyCase.status;
    safetyCase.isPropertyPaused = !safetyCase.isPropertyPaused; // toggle or pause
    const actionState = safetyCase.isPropertyPaused ? 'PAUSED' : 'UNPAUSED';

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    // 1. Timeline event
    safetyCase.timeline.push({
      id: `TL-ACT-${Date.now().toString().slice(-4)}`,
      stageName: `Property ${actionState === 'PAUSED' ? 'Paused & Delisted' : 'Restored'}`,
      timestamp,
      detail: `${safetyCase.propertyTitle} is now ${actionState}. Marketplace instant tours halted. Reason: ${mandatoryReason}`,
      iconType: 'action',
      actor: adminName,
    });

    // 2. Audit history
    const auditEntry: SafetyCaseHistoryLog = {
      id: `AUD-ACT-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'PAUSE_PROPERTY',
      actionLabel: `Property ${actionState}`,
      timestamp,
      reason: mandatoryReason,
      targetEntity: `Property: ${safetyCase.propertyTitle}`,
      previousStatus,
      newStatus: safetyCase.status,
    };
    safetyCase.caseHistory.unshift(auditEntry);

    // 3. Mirror
    AdminControlCenterStore.addAuditLog(
      'SAFETY_PROPERTY_PAUSED',
      `${safetyCase.id} (${safetyCase.propertyTitle})`,
      'WARNING',
      `Admin: ${adminName}. Action: ${actionState}. Reason: ${mandatoryReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 4: Escalate
   */
  public escalateCase(
    caseId: string,
    adminName: string,
    escalationTier: 'LEAD_SAFETY_OFFICER' | 'LEGAL_COMPLIANCE' | 'EXTERNAL_LAW_ENFORCEMENT',
    escalationNotes: string
  ): boolean {
    if (!escalationNotes.trim()) throw new Error('Mandatory explanation required for safety case escalation.');

    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const previousStatus = safetyCase.status;
    safetyCase.status = 'ESCALATED';

    const tierLabels: Record<string, string> = {
      LEAD_SAFETY_OFFICER: 'Lead Safety Officer (Tier 2 Review)',
      LEGAL_COMPLIANCE: 'Legal & Regulatory Compliance Directorate',
      EXTERNAL_LAW_ENFORCEMENT: 'National Police Service / Cybercrime Unit',
    };

    const tierDisplay = tierLabels[escalationTier] || escalationTier;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    // 1. Timeline event
    safetyCase.timeline.push({
      id: `TL-ACT-${Date.now().toString().slice(-4)}`,
      stageName: `Case Escalated to ${tierDisplay}`,
      timestamp,
      detail: `Formal safety escalation triggered. Priority raised. Notes: ${escalationNotes}`,
      iconType: 'action',
      actor: adminName,
    });

    // 2. Audit history
    const auditEntry: SafetyCaseHistoryLog = {
      id: `AUD-ACT-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'ESCALATE',
      actionLabel: `Escalated: ${tierDisplay}`,
      timestamp,
      reason: escalationNotes,
      targetEntity: safetyCase.id,
      previousStatus,
      newStatus: 'ESCALATED',
    };
    safetyCase.caseHistory.unshift(auditEntry);

    // 3. Mirror
    AdminControlCenterStore.addAuditLog(
      'SAFETY_CASE_ESCALATED',
      `${safetyCase.id} → ${tierDisplay}`,
      'FAILED',
      `Admin: ${adminName}. Reason: ${escalationNotes}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 5: Resolve
   */
  public resolveCase(
    caseId: string,
    adminName: string,
    resolutionSummary: string,
    reopenAccount: boolean = false
  ): boolean {
    if (!resolutionSummary.trim()) throw new Error('Mandatory resolution summary required.');

    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const previousStatus = safetyCase.status;
    safetyCase.status = 'RESOLVED';
    if (reopenAccount && safetyCase.targetAccount.status === 'TEMPORARILY_RESTRICTED') {
      safetyCase.targetAccount.status = 'ACTIVE';
      delete safetyCase.targetAccount.restrictionExpiresAt;
    }

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    // 1. Timeline event
    safetyCase.timeline.push({
      id: `TL-ACT-${Date.now().toString().slice(-4)}`,
      stageName: 'Case Concluded & Resolved',
      timestamp,
      detail: `Safety case officially resolved by ${adminName}. Summary: ${resolutionSummary}`,
      iconType: 'resolve',
      actor: adminName,
    });

    // 2. Audit history
    const auditEntry: SafetyCaseHistoryLog = {
      id: `AUD-ACT-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'RESOLVE',
      actionLabel: 'Case Resolved',
      timestamp,
      reason: resolutionSummary,
      targetEntity: safetyCase.id,
      previousStatus,
      newStatus: 'RESOLVED',
    };
    safetyCase.caseHistory.unshift(auditEntry);

    // 3. Mirror
    AdminControlCenterStore.addAuditLog(
      'SAFETY_CASE_RESOLVED',
      safetyCase.id,
      'SUCCESS',
      `Admin: ${adminName}. Resolution: ${resolutionSummary}`
    );

    this.notify();
    return true;
  }

  /**
   * Add Internal Case Note
   */
  public addInternalNote(
    caseId: string,
    authorName: string,
    authorRole: string,
    noteText: string
  ): boolean {
    if (!noteText.trim()) return false;

    const safetyCase = this.getCaseById(caseId);
    if (!safetyCase) return false;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + new Date().toLocaleDateString();

    const newNote: SafetyCaseInternalNote = {
      id: `NOTE-${Date.now().toString().slice(-4)}`,
      author: authorName,
      authorRole,
      timestamp,
      content: noteText.trim(),
    };

    safetyCase.internalNotes.unshift(newNote);

    // Timeline event
    safetyCase.timeline.push({
      id: `TL-NOTE-${Date.now().toString().slice(-4)}`,
      stageName: 'Internal Case Note Added',
      timestamp,
      detail: `Note by ${authorName}: "${noteText.trim().slice(0, 100)}${noteText.length > 100 ? '...' : ''}"`,
      iconType: 'note',
      actor: authorName,
    });

    // Audit log
    safetyCase.caseHistory.unshift({
      id: `AUD-NOTE-${Date.now().toString().slice(-4)}`,
      admin: authorName,
      action: 'ADD_INTERNAL_NOTE',
      actionLabel: 'Internal Note Recorded',
      timestamp,
      reason: `Added note: ${noteText.trim().slice(0, 120)}`,
      targetEntity: safetyCase.id,
      previousStatus: safetyCase.status,
      newStatus: safetyCase.status,
    });

    this.notify();
    return true;
  }
}

export const SafetyCaseStore = new SafetyCaseManagementEngine();

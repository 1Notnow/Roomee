/**
 * Roomee Anti-Fraud & Payment Risk Signals Engine
 * 
 * "When a host sends messages containing suspicious payment requests,
 * create risk signals for review without automatically accusing the person of fraud."
 * 
 * Provides automated heuristic detection, user-initiated reporting,
 * and high-priority escalation to authorized Roomee safety personnel.
 */

import { notificationService } from '../services/notificationService.ts';

export type RiskSignalType = 
  | 'SUSPICIOUS_PAYMENT_REQUEST'
  | 'OFF_PLATFORM_CASH'
  | 'DIRECT_MPESA_REQUEST'
  | 'ADVANCE_DEPOSIT_DEMAND'
  | 'UNVERIFIED_BANK_WIRE'
  | 'BYPASS_ROOMEE_ESCROW';

export type RiskSignalStatus = 
  | 'FLAGGED_FOR_REVIEW'
  | 'INVESTIGATING'
  | 'CLEARED_LEGITIMATE'
  | 'WARNING_ISSUED'
  | 'HOST_SUSPENDED';

export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface RiskSignalRecord {
  id: string; // e.g. RISK-SIG-90812
  source: 'HOST_CHAT_MESSAGE' | 'MANUAL_USER_REPORT' | 'PAYMENT_CHECKOUT' | 'VIEWING_SESSION';
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  hostId: string;
  hostName: string;
  hostPhone?: string;
  signalType: RiskSignalType;
  riskLevel: RiskLevel;
  status: RiskSignalStatus;
  detectedKeywords: string[];
  messageSnippet?: string;
  userNotes?: string;
  amountMentioned?: string;
  requestedPaymentMethod?: string;
  isAutomaticAccusation: false; // Never automatically accuses of fraud; recorded as objective risk signal
  reporterRole: 'renter' | 'system' | 'anonymous';
  maskedReporterName: string; // Protects user identity: "Never expose the reporter's identity unnecessarily"
  maskedReporterPhone: string;
  reviewNotes?: string;
  safetyPersonnelNotified: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'roomee_payment_risk_signals_v1';

// Seed realistic risk signals for review
const INITIAL_SIGNALS: RiskSignalRecord[] = [
  {
    id: 'RISK-SIG-77102',
    source: 'HOST_CHAT_MESSAGE',
    propertyId: 'prop_18k',
    propertyTitle: '1 Bedroom Apartment',
    propertyAddress: '14 Parklands Avenue, Nairobi',
    hostId: 'ct_james_01',
    hostName: 'James K.',
    hostPhone: '+254 721 556 789',
    signalType: 'DIRECT_MPESA_REQUEST',
    riskLevel: 'HIGH',
    status: 'FLAGGED_FOR_REVIEW',
    detectedKeywords: ['send to my personal mpesa', 'holding fee', 'bypass app'],
    messageSnippet: 'Can you send KSh 3,000 reservation fee directly to my personal M-Pesa 0721556789 so I lock the keys for you before others arrive?',
    amountMentioned: 'KSh 3,000',
    requestedPaymentMethod: 'Personal M-Pesa',
    isAutomaticAccusation: false,
    reporterRole: 'system',
    maskedReporterName: 'M*** W***',
    maskedReporterPhone: '+254 7** *** 78',
    safetyPersonnelNotified: true,
    reviewNotes: 'Auto-detected off-platform payment language in chat. Objective risk signal created for Safety Ops audit.',
    createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
  },
  {
    id: 'RISK-SIG-76980',
    source: 'MANUAL_USER_REPORT',
    propertyId: 'prop_west_32k',
    propertyTitle: 'Modern Studio Suite',
    propertyAddress: 'Westlands Commercial Hub, Nairobi',
    hostId: 'ct_marcus_02',
    hostName: 'Marcus Kamau',
    hostPhone: '+254 733 998 112',
    signalType: 'OFF_PLATFORM_CASH',
    riskLevel: 'MEDIUM',
    status: 'INVESTIGATING',
    detectedKeywords: ['cash on site', 'no receipt'],
    messageSnippet: 'Asked for cash payment of KSh 5,000 viewing guarantee at the security gate before granting building access.',
    userNotes: 'Host caretaker said building committee demands physical cash only. I declined.',
    amountMentioned: 'KSh 5,000',
    requestedPaymentMethod: 'Physical Cash',
    isAutomaticAccusation: false,
    reporterRole: 'renter',
    maskedReporterName: 'A*** K***',
    maskedReporterPhone: '+254 7** *** 33',
    safetyPersonnelNotified: true,
    reviewNotes: 'Safety team contacted building management to verify gate entry policy.',
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
];

export class RiskSignalsEngine {
  private static listeners: Array<() => void> = [];

  private static getStored(): RiskSignalRecord[] {
    if (typeof window === 'undefined') return INITIAL_SIGNALS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SIGNALS));
        return INITIAL_SIGNALS;
      }
      return JSON.parse(raw);
    } catch {
      return INITIAL_SIGNALS;
    }
  }

  private static save(items: RiskSignalRecord[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      this.notifyListeners();
    } catch (e) {
      console.warn('Failed to save risk signals to localStorage', e);
    }
  }

  public static subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private static notifyListeners(): void {
    this.listeners.forEach((l) => {
      try {
        l();
      } catch (err) {
        console.error(err);
      }
    });
  }

  /**
   * Retrieves all recorded payment risk signals.
   */
  public static getAllSignals(): RiskSignalRecord[] {
    return this.getStored();
  }

  /**
   * Retrieves signals currently requiring safety/admin personnel review.
   */
  public static getPendingReviewSignals(): RiskSignalRecord[] {
    return this.getStored().filter(
      (s) => s.status === 'FLAGGED_FOR_REVIEW' || s.status === 'INVESTIGATING'
    );
  }

  /**
   * Heuristic pattern detection for suspicious off-platform payment attempts in chat.
   * Checks keywords without accusing the person of fraud.
   */
  public static detectSuspiciousPaymentPatterns(messageText: string): {
    isSuspicious: boolean;
    detectedKeywords: string[];
    suggestedType: RiskSignalType;
  } {
    const textLower = messageText.toLowerCase();

    const patternRules: Array<{
      keywords: string[];
      type: RiskSignalType;
    }> = [
      {
        keywords: [
          'personal mpesa',
          'my mpesa',
          'mpesa directly',
          'send to 07',
          'send to +254',
          'my number',
          'till number',
          'pay to my line',
        ],
        type: 'DIRECT_MPESA_REQUEST',
      },
      {
        keywords: [
          'cash only',
          'physical cash',
          'bring cash',
          'hard cash',
          'cash payment',
          'paper money',
        ],
        type: 'OFF_PLATFORM_CASH',
      },
      {
        keywords: [
          'bypass roomee',
          'outside roomee',
          'outside the app',
          'off app',
          'skip roomee',
          'avoid fee',
          'without the app',
        ],
        type: 'BYPASS_ROOMEE_ESCROW',
      },
      {
        keywords: [
          'advance deposit',
          'holding fee',
          'gate fee',
          'viewing deposit',
          'pay before viewing',
          'pay before keys',
          'pay me first',
        ],
        type: 'ADVANCE_DEPOSIT_DEMAND',
      },
      {
        keywords: [
          'bank wire',
          'direct transfer',
          'my bank account',
          'equity account',
          'kcb account',
        ],
        type: 'UNVERIFIED_BANK_WIRE',
      },
    ];

    const matchedKeywords: string[] = [];
    let detectedType: RiskSignalType = 'SUSPICIOUS_PAYMENT_REQUEST';

    for (const rule of patternRules) {
      for (const kw of rule.keywords) {
        if (textLower.includes(kw)) {
          matchedKeywords.push(kw);
          detectedType = rule.type;
        }
      }
    }

    return {
      isSuspicious: matchedKeywords.length > 0,
      detectedKeywords: matchedKeywords,
      suggestedType: detectedType,
    };
  }

  /**
   * Creates a risk signal for review without automatically accusing the host of fraud.
   */
  public static createRiskSignal(params: {
    source: 'HOST_CHAT_MESSAGE' | 'MANUAL_USER_REPORT' | 'PAYMENT_CHECKOUT' | 'VIEWING_SESSION';
    propertyId: string;
    propertyTitle: string;
    propertyAddress?: string;
    hostId: string;
    hostName: string;
    hostPhone?: string;
    signalType?: RiskSignalType;
    riskLevel?: RiskLevel;
    detectedKeywords?: string[];
    messageSnippet?: string;
    userNotes?: string;
    amountMentioned?: string;
    requestedPaymentMethod?: string;
    reporterName?: string;
    reporterPhone?: string;
  }): RiskSignalRecord {
    const list = this.getStored();
    const id = `RISK-SIG-${Math.floor(10000 + Math.random() * 90000)}`;
    const now = new Date().toISOString();

    const maskedName = params.reporterName
      ? this.maskName(params.reporterName)
      : 'Renter (Identity Protected)';
    const maskedPhone = params.reporterPhone
      ? this.maskPhone(params.reporterPhone)
      : '+254 7** *** **';

    const newSignal: RiskSignalRecord = {
      id,
      source: params.source,
      propertyId: params.propertyId,
      propertyTitle: params.propertyTitle,
      propertyAddress: params.propertyAddress || 'Nairobi Area',
      hostId: params.hostId,
      hostName: params.hostName,
      hostPhone: params.hostPhone,
      signalType: params.signalType || 'SUSPICIOUS_PAYMENT_REQUEST',
      riskLevel: params.riskLevel || 'HIGH',
      status: 'FLAGGED_FOR_REVIEW',
      detectedKeywords: params.detectedKeywords || ['unauthorized payment terms'],
      messageSnippet: params.messageSnippet,
      userNotes: params.userNotes,
      amountMentioned: params.amountMentioned,
      requestedPaymentMethod: params.requestedPaymentMethod,
      isAutomaticAccusation: false, // Strict requirement compliance
      reporterRole: 'renter',
      maskedReporterName: maskedName,
      maskedReporterPhone: maskedPhone,
      safetyPersonnelNotified: true,
      reviewNotes: 'Risk signal submitted for objective neutral review by Roomee Safety Operations.',
      createdAt: now,
      updatedAt: now,
    };

    const updated = [newSignal, ...list];
    this.save(updated);

    // Push notification to notify safety operators
    notificationService.triggerPushNotification(
      'Payment Risk Signal Created',
      `Signal #${id} queued for review (${params.hostName} • ${params.propertyTitle}). Identity protected.`,
      'SECURITY_ALERT'
    );

    return newSignal;
  }

  /**
   * Updates review status by safety/admin personnel.
   */
  public static updateSignalStatus(
    id: string,
    status: RiskSignalStatus,
    reviewNotes?: string
  ): boolean {
    const list = this.getStored();
    const idx = list.findIndex((s) => s.id === id);
    if (idx === -1) return false;

    list[idx] = {
      ...list[idx],
      status,
      reviewNotes: reviewNotes || list[idx].reviewNotes,
      updatedAt: new Date().toISOString(),
    };

    this.save(list);
    return true;
  }

  public static maskName(name: string): string {
    if (!name || name.trim().length === 0) return 'Verified Renter';
    const parts = name.trim().split(' ');
    return parts
      .map((p) => {
        if (p.length <= 1) return p;
        return `${p[0]}***`;
      })
      .join(' ');
  }

  public static maskPhone(phone: string): string {
    if (!phone || phone.length < 8) return '+254 7** *** **';
    const clean = phone.trim();
    if (clean.length > 6) {
      const start = clean.slice(0, 7);
      const end = clean.slice(-2);
      return `${start} *** ${end}`;
    }
    return '+254 7** *** **';
  }
}

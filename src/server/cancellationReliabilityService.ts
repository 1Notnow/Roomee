import { DatabaseSync } from 'node:sqlite';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';
import { viewingStateMachine, ViewingStatuses, type ViewingStatus } from './viewingStateMachine.ts';
import { hostDispatchEngine } from './hostDispatchEngine.ts';

/**
 * HOST CANCELLATION REASONS
 * Strictly defined per specification:
 * - Emergency
 * - Unable to reach property
 * - Property unavailable
 * - Customer requested cancellation
 * - Scheduling conflict
 * - Other
 */
export const HOST_CANCELLATION_REASONS = [
  'Emergency',
  'Unable to reach property',
  'Property unavailable',
  'Customer requested cancellation',
  'Scheduling conflict',
  'Other',
] as const;

export type HostCancellationReason = (typeof HOST_CANCELLATION_REASONS)[number];

export const CUSTOMER_CANCELLATION_REASONS = [
  'Found another place',
  'Schedule conflict / unavailable today',
  'Prefer a different location or price',
  'Change of mind / personal reason',
  'Host running late',
  'Other',
] as const;

export type CustomerCancellationReason = (typeof CUSTOMER_CANCELLATION_REASONS)[number];

export interface CancellationAuditRecord {
  id: string;
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  cancelledBy: 'host' | 'customer' | 'admin' | 'system';
  actorId: string;
  actorName: string;
  reason: string;
  notes?: string;
  timestamp: string;
  workflowState: ViewingStatus;
  viewingBegun: boolean;
  rematchAttempted: boolean;
  rematchStatus: 'REMATCH_DISPATCHED' | 'NO_ALTERNATIVE_HOST' | 'NOT_APPLICABLE' | 'MANUAL_OFFER';
  rematchedHostId?: string;
  rematchedHostName?: string;
  createdAt: string;
}

export interface ReliabilityProfile {
  entityId: string;
  entityType: 'host' | 'customer';
  name: string;
  totalAssignments: number;
  completedCount: number;
  cancellationsCount: number;
  cancellationRate: number; // 0 - 100%
  reliabilityScore: number; // 0 - 100
  tier: 'EXCELLENT' | 'GOOD' | 'WARNING' | 'SUSPENDED';
  consecutiveCancellations: number;
  lastCancellationReason?: string;
  lastCancellationAt?: string;
  cancellationHistory: Array<{
    viewingId: string;
    reason: string;
    timestamp: string;
    workflowState: string;
    penaltyApplied: number;
  }>;
  updatedAt: string;
}

export interface ProcessCancellationParams {
  viewingId: string;
  cancelledBy: 'host' | 'customer';
  actorId?: string;
  actorName?: string;
  reason: string;
  notes?: string;
}

class CancellationReliabilityService {
  private db: DatabaseSync;
  private memoryAuditLogs: CancellationAuditRecord[] = [];
  private reliabilityProfiles: Map<string, ReliabilityProfile> = new Map();

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.initializeSchema();
    this.seedReliabilityProfiles();
  }

  private initializeSchema() {
    try {
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS viewing_cancellations (
          id TEXT PRIMARY KEY,
          viewing_id TEXT NOT NULL,
          property_id TEXT NOT NULL,
          property_title TEXT NOT NULL,
          cancelled_by TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          actor_name TEXT,
          reason TEXT NOT NULL,
          notes TEXT,
          timestamp TEXT NOT NULL,
          workflow_state TEXT NOT NULL,
          viewing_begun INTEGER NOT NULL DEFAULT 0,
          rematch_attempted INTEGER NOT NULL DEFAULT 0,
          rematch_status TEXT NOT NULL,
          rematched_host_id TEXT,
          rematched_host_name TEXT,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reliability_scores (
          entity_id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          name TEXT NOT NULL,
          total_assignments INTEGER NOT NULL DEFAULT 0,
          completed_count INTEGER NOT NULL DEFAULT 0,
          cancellations_count INTEGER NOT NULL DEFAULT 0,
          cancellation_rate REAL NOT NULL DEFAULT 0.0,
          reliability_score REAL NOT NULL DEFAULT 100.0,
          tier TEXT NOT NULL DEFAULT 'EXCELLENT',
          consecutive_cancellations INTEGER NOT NULL DEFAULT 0,
          last_cancellation_reason TEXT,
          last_cancellation_at TEXT,
          updated_at TEXT NOT NULL
        );
      `);
    } catch (e) {
      console.warn('[CancellationService] Schema init notice:', e);
    }
  }

  private seedReliabilityProfiles() {
    const seedHosts: Array<Partial<ReliabilityProfile> & { entityId: string; name: string }> = [
      {
        entityId: 'host_james',
        entityType: 'host',
        name: 'James K. (Verified Caretaker)',
        totalAssignments: 142,
        completedCount: 139,
        cancellationsCount: 3,
        cancellationRate: 2.1,
        reliabilityScore: 97.5,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
      {
        entityId: 'host_elena',
        entityType: 'host',
        name: 'Elena Kiprop (Caretaker)',
        totalAssignments: 98,
        completedCount: 96,
        cancellationsCount: 2,
        cancellationRate: 2.0,
        reliabilityScore: 98.0,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
      {
        entityId: 'host_marcus',
        entityType: 'host',
        name: 'Marcus Kamau (Property Manager)',
        totalAssignments: 88,
        completedCount: 86,
        cancellationsCount: 2,
        cancellationRate: 2.3,
        reliabilityScore: 96.5,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
      {
        entityId: 'host_faith',
        entityType: 'host',
        name: 'Faith Ndegwa (Agent)',
        totalAssignments: 204,
        completedCount: 200,
        cancellationsCount: 4,
        cancellationRate: 1.9,
        reliabilityScore: 98.2,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
      {
        entityId: 'host_sarah',
        entityType: 'host',
        name: 'Sarah Mutua (Landlord)',
        totalAssignments: 35,
        completedCount: 34,
        cancellationsCount: 1,
        cancellationRate: 2.8,
        reliabilityScore: 95.0,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
    ];

    const seedCustomers: Array<Partial<ReliabilityProfile> & { entityId: string; name: string }> = [
      {
        entityId: 'user_mohammed',
        entityType: 'customer',
        name: 'Mohammed K.',
        totalAssignments: 12,
        completedCount: 11,
        cancellationsCount: 1,
        cancellationRate: 8.3,
        reliabilityScore: 95.0,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
      {
        entityId: 'usr_hunter_01',
        entityType: 'customer',
        name: 'Maya Wanjiku',
        totalAssignments: 8,
        completedCount: 7,
        cancellationsCount: 1,
        cancellationRate: 12.5,
        reliabilityScore: 92.0,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
      },
    ];

    const now = new Date().toISOString();
    [...seedHosts, ...seedCustomers].forEach((p) => {
      const fullProfile: ReliabilityProfile = {
        entityId: p.entityId,
        entityType: p.entityType || 'host',
        name: p.name,
        totalAssignments: p.totalAssignments || 10,
        completedCount: p.completedCount || 9,
        cancellationsCount: p.cancellationsCount || 1,
        cancellationRate: p.cancellationRate || 10.0,
        reliabilityScore: p.reliabilityScore || 95.0,
        tier: p.tier || 'EXCELLENT',
        consecutiveCancellations: p.consecutiveCancellations || 0,
        cancellationHistory: [],
        updatedAt: now,
      };
      this.reliabilityProfiles.set(p.entityId, fullProfile);
    });
  }

  /**
   * PROCESS VIEWING CANCELLATION
   * Handles:
   * - Pre-viewing validation (customer can only cancel BEFORE viewing begins)
   * - Host cancellation with mandatory reason
   * - Comprehensive tracking: who cancelled, reason, timestamp, workflow state
   * - Rematching trigger if host cancels before viewing begins
   * - Customer messaging: "Your host became unavailable." "Finding another host…"
   * - Reliability score penalty & updates
   */
  public processCancellation(params: ProcessCancellationParams): {
    success: boolean;
    error?: string;
    auditRecord?: CancellationAuditRecord;
    rematchResult?: any;
    updatedProfile?: ReliabilityProfile;
    customerMessage?: {
      headline: string;
      subline: string;
      message: string;
    };
  } {
    const { viewingId, cancelledBy, actorId, actorName, reason, notes } = params;
    const now = new Date().toISOString();

    // 1. Fetch current viewing state
    const currentViewing = viewingStateMachine.getViewing(viewingId);
    const currentWorkflowState: ViewingStatus = currentViewing?.status || 'ACCEPTED';

    // 2. Validate viewing lifecycle:
    // Has the viewing already begun?
    // In Roomee, viewing begins once PIN code is verified -> IN_PROGRESS or COMPLETED
    const viewingBegun =
      currentWorkflowState === 'IN_PROGRESS' || currentWorkflowState === 'COMPLETED';

    if (cancelledBy === 'customer') {
      // "Customer can cancel before viewing begins."
      if (viewingBegun) {
        return {
          success: false,
          error: `Customer pre-viewing cancellation rejected: The viewing for '${viewingId}' has already begun (status: ${currentWorkflowState}). Pre-viewing cancellation is only permitted before tour begins.`,
        };
      }
    }

    // 3. Validate host cancellation reason
    if (cancelledBy === 'host') {
      const isValidHostReason = HOST_CANCELLATION_REASONS.includes(reason as any);
      if (!isValidHostReason) {
        return {
          success: false,
          error: `Invalid host cancellation reason '${reason}'. Permitted reasons are: [${HOST_CANCELLATION_REASONS.join(', ')}].`,
        };
      }
    }

    const hostId = currentViewing?.host_id || actorId || 'host_james';
    const hostName = currentViewing?.host_name || actorName || 'James K.';
    const customerId = currentViewing?.customer_id || actorId || 'user_mohammed';
    const customerName = currentViewing?.customer_name || actorName || 'Mohammed K.';
    const propertyId = currentViewing?.property_id || 'prop_18k';
    const propertyTitle = currentViewing?.property_title || '1 Bedroom Apartment';

    // 4. Determine if rematching should be attempted
    // "If host cancels before viewing: Attempt rematching where appropriate."
    // Reasons where rematching IS appropriate:
    // - Emergency
    // - Unable to reach property
    // - Scheduling conflict
    // - Other
    // Reasons where rematching is NOT appropriate:
    // - Property unavailable (property itself is not ready or keys missing; rematching another host would send them to an unavailable property)
    // - Customer requested cancellation (customer expressly asked to cancel)
    const isHostCancellation = cancelledBy === 'host';
    const shouldAttemptRematch =
      isHostCancellation &&
      !viewingBegun &&
      reason !== 'Property unavailable' &&
      reason !== 'Customer requested cancellation';

    let rematchStatus: CancellationAuditRecord['rematchStatus'] = 'NOT_APPLICABLE';
    let rematchResult: any = null;
    let rematchedHost: any = null;

    // 5. Update Reliability Scoring
    const targetEntityId = isHostCancellation ? hostId : customerId;
    const targetEntityType = isHostCancellation ? 'host' : 'customer';
    const updatedProfile = this.recordCancellationInReliability({
      entityId: targetEntityId,
      entityType: targetEntityType,
      name: isHostCancellation ? hostName : customerName,
      viewingId,
      reason,
      workflowState: currentWorkflowState,
      timestamp: now,
    });

    // 6. State Machine & Dispatch Engine Execution
    if (shouldAttemptRematch) {
      rematchStatus = 'REMATCH_DISPATCHED';

      // Transition backend state machine to SEARCHING (authorized for system/host rematch)
      try {
        viewingStateMachine.transition({
          viewingId,
          targetStatus: 'SEARCHING',
          actor: { id: hostId, role: 'host', name: hostName },
          metadata: {
            action: 'HOST_CANCELLED_AUTOMATIC_REMATCH',
            reason,
            originalHostId: hostId,
            originalWorkflowState: currentWorkflowState,
          },
        });
      } catch (err: any) {
        console.warn('[CancellationService] State transition notice:', err?.message);
      }

      // Initiate automatic rematching in dispatch engine, excluding the host who cancelled
      try {
        rematchResult = hostDispatchEngine.rematchViewing({
          viewingId,
          propertyId,
          propertyTitle,
          customerId,
          customerName,
          excludedHostId: hostId,
          reason,
        });

        if (rematchResult?.status === 'NO_HOST_AVAILABLE') {
          rematchStatus = 'NO_ALTERNATIVE_HOST';
        }
      } catch (err: any) {
        console.error('[CancellationService] Rematch dispatch error:', err);
        rematchStatus = 'NO_ALTERNATIVE_HOST';
      }

      // Real-time broadcast for customer UI:
      // "Customer sees: 'Your host became unavailable.' 'Finding another host…'"
      realtimeHub.broadcast(
        'HOST_UNAVAILABLE_REMATCHING' as any,
        `viewing:${viewingId}`,
        {
          viewingId,
          status: 'SEARCHING',
          isRematching: true,
          previousHost: { id: hostId, name: hostName },
          reason,
          headline: 'Your host became unavailable.',
          subline: 'Finding another host…',
          message: `${hostName} reported an urgent ${reason.toLowerCase()}. Roomee is automatically finding another authorized host for you now.`,
          dispatchedBatches: rematchResult?.batches?.length || 0,
          scheduledViewingOffer: rematchResult?.scheduledViewingOffer,
        }
      );
    } else {
      // Terminal cancellation for this session
      const targetStatus: ViewingStatus = isHostCancellation
        ? 'CANCELLED_BY_HOST'
        : 'CANCELLED_BY_CUSTOMER';

      try {
        viewingStateMachine.transition({
          viewingId,
          targetStatus,
          actor: {
            id: isHostCancellation ? hostId : customerId,
            role: isHostCancellation ? 'host' : 'customer',
            name: isHostCancellation ? hostName : customerName,
          },
          metadata: {
            action: isHostCancellation ? 'HOST_CANCELLED_SESSION' : 'CUSTOMER_PRE_VIEWING_CANCEL',
            reason,
            notes,
            priorWorkflowState: currentWorkflowState,
          },
        });
      } catch (err: any) {
        console.warn('[CancellationService] State machine transition warning:', err?.message);
      }

      // Free host in dispatch engine
      hostDispatchEngine.freeHost(hostId);

      // Broadcast terminal cancellation
      realtimeHub.broadcast(RealtimeEvents.VIEWING_CANCELLED, `viewing:${viewingId}`, {
        viewingId,
        cancelledBy,
        actorId: isHostCancellation ? hostId : customerId,
        actorName: isHostCancellation ? hostName : customerName,
        status: targetStatus,
        reason,
        notes,
        priorWorkflowState: currentWorkflowState,
        cancelledAt: now,
        message: isHostCancellation
          ? `Viewing cancelled by host ${hostName} (${reason}).`
          : `Viewing cancelled by customer ${customerName} before viewing began.`,
      });
    }

    // 7. Record immutable audit record
    const auditRecord: CancellationAuditRecord = {
      id: `canc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      viewingId,
      propertyId,
      propertyTitle,
      cancelledBy,
      actorId: isHostCancellation ? hostId : customerId,
      actorName: isHostCancellation ? hostName : customerName,
      reason,
      notes,
      timestamp: now,
      workflowState: currentWorkflowState,
      viewingBegun,
      rematchAttempted: shouldAttemptRematch,
      rematchStatus,
      rematchedHostId: rematchedHost?.id,
      rematchedHostName: rematchedHost?.name,
      createdAt: now,
    };

    this.memoryAuditLogs.unshift(auditRecord);
    this.persistAuditRecord(auditRecord);

    // Broadcast reliability update event
    realtimeHub.broadcast('RELIABILITY_UPDATED' as any, 'system:metrics', {
      entityId: targetEntityId,
      entityType: targetEntityType,
      profile: updatedProfile,
      auditRecord,
    });

    return {
      success: true,
      auditRecord,
      rematchResult,
      updatedProfile,
      customerMessage: shouldAttemptRematch
        ? {
            headline: 'Your host became unavailable.',
            subline: 'Finding another host…',
            message: `${hostName} reported: ${reason}. System is dispatching another verified host automatically.`,
          }
        : undefined,
    };
  }

  /**
   * Reliability Scoring calculation & history tracking
   */
  private recordCancellationInReliability(params: {
    entityId: string;
    entityType: 'host' | 'customer';
    name: string;
    viewingId: string;
    reason: string;
    workflowState: string;
    timestamp: string;
  }): ReliabilityProfile {
    let profile = this.reliabilityProfiles.get(params.entityId);
    if (!profile) {
      profile = {
        entityId: params.entityId,
        entityType: params.entityType,
        name: params.name,
        totalAssignments: 10,
        completedCount: 9,
        cancellationsCount: 1,
        cancellationRate: 10.0,
        reliabilityScore: 92.0,
        tier: 'EXCELLENT',
        consecutiveCancellations: 0,
        cancellationHistory: [],
        updatedAt: params.timestamp,
      };
      this.reliabilityProfiles.set(params.entityId, profile);
    }

    // Weight penalty according to situation severity
    let penalty = 8.0;
    if (params.reason === 'Emergency') {
      penalty = 4.0; // Unavoidable emergency
    } else if (params.reason === 'Customer requested cancellation') {
      penalty = 0.0; // Customer initiated, no host penalty
    } else if (params.reason === 'Property unavailable') {
      penalty = 5.0; // Maintenance / key issue
    } else if (params.reason === 'Scheduling conflict') {
      penalty = 12.0; // Preventable double-booking
    } else if (params.reason === 'Unable to reach property') {
      penalty = 9.0;
    } else {
      penalty = 10.0;
    }

    profile.totalAssignments += 1;
    profile.cancellationsCount += 1;
    profile.consecutiveCancellations += 1;
    profile.lastCancellationReason = params.reason;
    profile.lastCancellationAt = params.timestamp;

    // Recalculate cancellation rate
    profile.cancellationRate = +(
      (profile.cancellationsCount / profile.totalAssignments) *
      100
    ).toFixed(1);

    // Apply score deduction
    profile.reliabilityScore = Math.max(0, +(profile.reliabilityScore - penalty).toFixed(1));

    // Determine status tier
    if (profile.reliabilityScore >= 90 && profile.consecutiveCancellations < 2) {
      profile.tier = 'EXCELLENT';
    } else if (profile.reliabilityScore >= 75 && profile.consecutiveCancellations < 3) {
      profile.tier = 'GOOD';
    } else if (profile.reliabilityScore >= 55 && profile.consecutiveCancellations < 4) {
      profile.tier = 'WARNING';
    } else {
      profile.tier = 'SUSPENDED';
    }

    profile.cancellationHistory.unshift({
      viewingId: params.viewingId,
      reason: params.reason,
      timestamp: params.timestamp,
      workflowState: params.workflowState,
      penaltyApplied: penalty,
    });

    profile.updatedAt = params.timestamp;

    // Update dispatch engine's host cancellation rate so Step 3 scoring down-ranks repeatedly cancelling hosts
    if (params.entityType === 'host') {
      hostDispatchEngine.updateHostCancellationMetrics(
        params.entityId,
        profile.cancellationRate,
        profile.tier === 'SUSPENDED'
      );
    }

    return profile;
  }

  /**
   * Completing a viewing successfully restores reliability points
   */
  public recordViewingCompleted(entityId: string, role: 'host' | 'customer') {
    const profile = this.reliabilityProfiles.get(entityId);
    if (!profile) return;

    profile.totalAssignments += 1;
    profile.completedCount += 1;
    profile.consecutiveCancellations = 0;
    // Small restoration on successful delivery
    profile.reliabilityScore = Math.min(100, +(profile.reliabilityScore + 1.5).toFixed(1));
    profile.cancellationRate = +(
      (profile.cancellationsCount / profile.totalAssignments) *
      100
    ).toFixed(1);
    profile.updatedAt = new Date().toISOString();

    if (profile.reliabilityScore >= 90) {
      profile.tier = 'EXCELLENT';
    } else if (profile.reliabilityScore >= 75) {
      profile.tier = 'GOOD';
    }
  }

  private persistAuditRecord(record: CancellationAuditRecord) {
    try {
      const stmt = this.db.prepare(`
        INSERT INTO viewing_cancellations (
          id, viewing_id, property_id, property_title, cancelled_by,
          actor_id, actor_name, reason, notes, timestamp, workflow_state,
          viewing_begun, rematch_attempted, rematch_status, rematched_host_id,
          rematched_host_name, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        record.id,
        record.viewingId,
        record.propertyId,
        record.propertyTitle,
        record.cancelledBy,
        record.actorId,
        record.actorName || null,
        record.reason,
        record.notes || null,
        record.timestamp,
        record.workflowState,
        record.viewingBegun ? 1 : 0,
        record.rematchAttempted ? 1 : 0,
        record.rematchStatus,
        record.rematchedHostId || null,
        record.rematchedHostName || null,
        record.createdAt
      );
    } catch (e) {
      console.warn('[CancellationService] DB insertion notice:', e);
    }
  }

  public getAuditLogs(limit = 50): CancellationAuditRecord[] {
    return this.memoryAuditLogs.slice(0, limit);
  }

  public getReliabilityProfile(entityId: string): ReliabilityProfile | undefined {
    return this.reliabilityProfiles.get(entityId);
  }

  public getAllReliabilityProfiles(): ReliabilityProfile[] {
    return Array.from(this.reliabilityProfiles.values());
  }

  public resetSimulationLogs() {
    this.memoryAuditLogs = [];
    this.seedReliabilityProfiles();
  }
}

export const cancellationReliabilityService = new CancellationReliabilityService();

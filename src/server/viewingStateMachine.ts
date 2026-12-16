import { DatabaseSync } from 'node:sqlite';

/**
 * STRICT ROOmee BACKEND VIEWING STATE MACHINE
 * 
 * VIEWING STATES:
 * - REQUESTED
 * - SEARCHING
 * - ACCEPTED
 * - HOST_EN_ROUTE
 * - HOST_ARRIVED
 * - CUSTOMER_ARRIVED
 * - READY_TO_START
 * - IN_PROGRESS
 * - COMPLETED
 * 
 * Exceptional states:
 * - CANCELLED_BY_CUSTOMER
 * - CANCELLED_BY_HOST
 * - NO_HOST_AVAILABLE
 * - EXPIRED
 * - NO_SHOW_CUSTOMER
 * - NO_SHOW_HOST
 * - DISPUTED
 * 
 * Rules:
 * - Define exactly which state transitions are legal.
 * - Prevent invalid transitions (e.g., COMPLETED must never transition back to SEARCHING).
 * - Every transition records: previous_status, new_status, actor, timestamp, metadata.
 * - Create immutable viewing event history (enforced with SQLite triggers).
 * - Never trust frontend clients to arbitrarily set workflow status.
 */

export const ViewingStatuses = {
  // Main progression states
  REQUESTED: 'REQUESTED',
  SEARCHING: 'SEARCHING',
  ACCEPTED: 'ACCEPTED',
  HOST_EN_ROUTE: 'HOST_EN_ROUTE',
  HOST_ARRIVED: 'HOST_ARRIVED',
  CUSTOMER_ARRIVED: 'CUSTOMER_ARRIVED',
  READY_TO_START: 'READY_TO_START',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',

  // Exceptional / Terminal states
  CANCELLED_BY_CUSTOMER: 'CANCELLED_BY_CUSTOMER',
  CANCELLED_BY_HOST: 'CANCELLED_BY_HOST',
  NO_HOST_AVAILABLE: 'NO_HOST_AVAILABLE',
  EXPIRED: 'EXPIRED',
  NO_SHOW_CUSTOMER: 'NO_SHOW_CUSTOMER',
  NO_SHOW_HOST: 'NO_SHOW_HOST',
  DISPUTED: 'DISPUTED',
} as const;

export type ViewingStatus = (typeof ViewingStatuses)[keyof typeof ViewingStatuses];

export type ActorRole = 'customer' | 'host' | 'system' | 'admin';

export interface TransitionActor {
  id: string;
  role: ActorRole;
  name?: string;
}

export interface ViewingEventRecord {
  id: string;
  viewing_id: string;
  previous_status: ViewingStatus;
  new_status: ViewingStatus;
  actor: TransitionActor;
  timestamp: string;
  metadata: Record<string, any>;
  created_at: string;
}

export interface ViewingRecord {
  id: string;
  property_id: string;
  property_title: string;
  customer_id: string;
  customer_name: string;
  host_id?: string;
  host_name?: string;
  host_phone?: string;
  status: ViewingStatus;
  pin_verified: boolean;
  host_arrived_at?: string;
  customer_arrived_at?: string;
  viewing_started_at?: string;
  viewing_completed_at?: string;
  created_at: string;
  updated_at: string;
  source_of_truth: 'ROOmee_SQLITE_BACKEND';
}

export interface TransitionRule {
  to: ViewingStatus;
  allowedActors: ActorRole[];
  description: string;
}

export class InvalidStateTransitionError extends Error {
  public readonly viewingId: string;
  public readonly currentStatus: ViewingStatus;
  public readonly attemptedStatus: ViewingStatus;
  public readonly legalNextStates: ViewingStatus[];
  public readonly actorRole: ActorRole;

  constructor(
    viewingId: string,
    currentStatus: ViewingStatus,
    attemptedStatus: ViewingStatus,
    legalNextStates: ViewingStatus[],
    actorRole: ActorRole,
    customMessage?: string
  ) {
    const msg = customMessage || 
      `Invalid state transition: Cannot transition viewing '${viewingId}' from '${currentStatus}' to '${attemptedStatus}'. Legal transitions from '${currentStatus}' are: [${legalNextStates.join(', ') || 'NONE (Terminal State)'}]. Actor '${actorRole}' is not permitted or transition is illegal.`;
    super(msg);
    this.name = 'InvalidStateTransitionError';
    this.viewingId = viewingId;
    this.currentStatus = currentStatus;
    this.attemptedStatus = attemptedStatus;
    this.legalNextStates = legalNextStates;
    this.actorRole = actorRole;
  }
}

/**
 * State Transition Matrix Definition
 * Explicitly defines all legal outgoing transitions and permitted actors for each state.
 */
export const STATE_TRANSITION_RULES: Record<ViewingStatus, TransitionRule[]> = {
  REQUESTED: [
    { to: 'SEARCHING', allowedActors: ['system', 'customer', 'admin'], description: 'System dispatches match requests to nearby candidate hosts' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancels viewing request before search commences' },
    { to: 'EXPIRED', allowedActors: ['system', 'admin'], description: 'Request expired before search processing' },
  ],

  SEARCHING: [
    { to: 'ACCEPTED', allowedActors: ['host', 'admin'], description: 'First responding candidate host accepts the viewing' },
    { to: 'NO_HOST_AVAILABLE', allowedActors: ['system', 'admin'], description: 'All eligible candidate hosts declined or none available in radius' },
    { to: 'EXPIRED', allowedActors: ['system', 'admin'], description: 'Searching window timed out' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancelled while matching was underway' },
  ],

  ACCEPTED: [
    { to: 'HOST_EN_ROUTE', allowedActors: ['host', 'admin'], description: 'Host departs towards property and broadcasts telemetry' },
    { to: 'HOST_ARRIVED', allowedActors: ['host', 'admin', 'system'], description: 'Host is already on site or arrives at property' },
    { to: 'CUSTOMER_ARRIVED', allowedActors: ['customer', 'admin'], description: 'Customer arrives at the property location ahead of the host' },
    { to: 'SEARCHING', allowedActors: ['system', 'host', 'admin'], description: 'Host unavailable before departure; system automatically rematches next authorized candidate host' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancelled after host accepted' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host cancelled accepted assignment' },
    { to: 'NO_SHOW_HOST', allowedActors: ['system', 'customer', 'admin'], description: 'Host failed to depart within allotted timeframe' },
  ],

  HOST_EN_ROUTE: [
    { to: 'HOST_ARRIVED', allowedActors: ['host', 'admin', 'system'], description: 'Host reaches property geofence' },
    { to: 'CUSTOMER_ARRIVED', allowedActors: ['customer', 'admin'], description: 'Customer reaches property while host is en route' },
    { to: 'READY_TO_START', allowedActors: ['host', 'system', 'admin'], description: 'Host arrives when customer was already on-site (dual arrival satisfied)' },
    { to: 'SEARCHING', allowedActors: ['system', 'host', 'admin'], description: 'Host emergency en route; system automatically rematches next candidate host' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancelled while host was navigating' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host had emergency en route' },
    { to: 'NO_SHOW_HOST', allowedActors: ['system', 'customer', 'admin'], description: 'Host failed to arrive within ETA window' },
  ],

  HOST_ARRIVED: [
    { to: 'READY_TO_START', allowedActors: ['customer', 'system', 'host', 'admin'], description: 'Customer arrives on-site while host is waiting (dual arrival satisfied)' },
    { to: 'SEARCHING', allowedActors: ['system', 'host', 'admin'], description: 'Host unavailable on-site; system automatically rematches next candidate host' },
    { to: 'NO_SHOW_CUSTOMER', allowedActors: ['host', 'system', 'admin'], description: 'Customer did not show up within grace period' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancels after host arrived' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host cancelled after arrival' },
    { to: 'DISPUTED', allowedActors: ['host', 'customer', 'admin'], description: 'Dispute raised at arrival' },
  ],

  CUSTOMER_ARRIVED: [
    { to: 'READY_TO_START', allowedActors: ['host', 'system', 'customer', 'admin'], description: 'Host arrives on-site while customer is waiting (dual arrival satisfied)' },
    { to: 'HOST_EN_ROUTE', allowedActors: ['host', 'admin'], description: 'Host departs while customer is already at property' },
    { to: 'HOST_ARRIVED', allowedActors: ['host', 'admin'], description: 'Host arrives at property' },
    { to: 'SEARCHING', allowedActors: ['system', 'host', 'admin'], description: 'Host unavailable while customer is waiting; system rematches next candidate host' },
    { to: 'NO_SHOW_HOST', allowedActors: ['customer', 'system', 'admin'], description: 'Host did not show up within grace period' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer leaves and cancels' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host cancels' },
    { to: 'DISPUTED', allowedActors: ['customer', 'host', 'admin'], description: 'Dispute raised at property' },
  ],

  READY_TO_START: [
    { to: 'IN_PROGRESS', allowedActors: ['host', 'system', 'admin'], description: 'Host verifies customer PIN code and starts tour' },
    { to: 'SEARCHING', allowedActors: ['system', 'host', 'admin'], description: 'Host issue before PIN verification; system rematches candidate host' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cancels before unlocking unit' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host cancels before starting tour' },
    { to: 'DISPUTED', allowedActors: ['customer', 'host', 'admin'], description: 'Dispute over identity, unit access, or safety' },
  ],

  IN_PROGRESS: [
    { to: 'COMPLETED', allowedActors: ['host', 'admin'], description: 'Viewing completed, checklist submitted, customer interest recorded' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['customer', 'admin'], description: 'Customer cuts viewing short' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['host', 'admin'], description: 'Host cuts viewing short' },
    { to: 'DISPUTED', allowedActors: ['customer', 'host', 'admin'], description: 'Incident or safety concern occurred during viewing' },
  ],

  // Terminal states (NO outgoing transitions allowed)
  COMPLETED: [],
  CANCELLED_BY_CUSTOMER: [
    { to: 'DISPUTED', allowedActors: ['customer', 'admin'], description: 'Customer disputes cancellation penalty' },
  ],
  CANCELLED_BY_HOST: [
    { to: 'SEARCHING', allowedActors: ['system', 'admin'], description: 'System initiates automatic rematching for customer after host cancellation' },
    { to: 'DISPUTED', allowedActors: ['host', 'admin'], description: 'Host disputes cancellation sanction' },
  ],
  NO_HOST_AVAILABLE: [],
  EXPIRED: [],
  NO_SHOW_CUSTOMER: [
    { to: 'DISPUTED', allowedActors: ['customer', 'admin'], description: 'Customer claims they were present' },
  ],
  NO_SHOW_HOST: [
    { to: 'DISPUTED', allowedActors: ['host', 'admin'], description: 'Host claims they were present' },
  ],
  DISPUTED: [
    { to: 'COMPLETED', allowedActors: ['admin'], description: 'Admin dispute resolution approves completion' },
    { to: 'CANCELLED_BY_CUSTOMER', allowedActors: ['admin'], description: 'Admin dispute resolution refunds customer' },
    { to: 'CANCELLED_BY_HOST', allowedActors: ['admin'], description: 'Admin dispute resolution penalizes host' },
  ],
};

/**
 * Backend SQLite Store & State Machine Engine
 */
class ViewingStateMachineEngine {
  private db: DatabaseSync;

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.initializeSchema();
    this.seedDefaultViewing();
  }

  private initializeSchema() {
    this.db.exec(`
      PRAGMA foreign_keys = ON;

      -- Viewings Table
      CREATE TABLE IF NOT EXISTS viewings (
        id TEXT PRIMARY KEY,
        property_id TEXT NOT NULL,
        property_title TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        host_id TEXT,
        host_name TEXT,
        host_phone TEXT,
        status TEXT NOT NULL,
        pin_verified INTEGER NOT NULL DEFAULT 0,
        host_arrived_at TEXT,
        customer_arrived_at TEXT,
        viewing_started_at TEXT,
        viewing_completed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- Immutable Viewing Event History Table
      CREATE TABLE IF NOT EXISTS viewing_events (
        id TEXT PRIMARY KEY,
        viewing_id TEXT NOT NULL,
        previous_status TEXT NOT NULL,
        new_status TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        actor_name TEXT,
        timestamp TEXT NOT NULL,
        metadata TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (viewing_id) REFERENCES viewings(id)
      );

      -- Enforce Immutability via SQLite Triggers
      CREATE TRIGGER IF NOT EXISTS prevent_viewing_event_update
      BEFORE UPDATE ON viewing_events
      BEGIN
        SELECT RAISE(FAIL, 'Immutable History: viewing_events records cannot be updated.');
      END;

      CREATE TRIGGER IF NOT EXISTS prevent_viewing_event_delete
      BEFORE DELETE ON viewing_events
      BEGIN
        SELECT RAISE(FAIL, 'Immutable History: viewing_events records cannot be deleted.');
      END;
    `);
  }

  private seedDefaultViewing() {
    const seedId = 'vr_seed_01';
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO viewings (
        id, property_id, property_title, customer_id, customer_name,
        host_id, host_name, host_phone, status, pin_verified,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      seedId,
      'prop_18k',
      '1 Bedroom Apartment - Kilimani',
      'user_mohammed',
      'Mohammed K.',
      'host_james',
      'James K. (Verified Caretaker)',
      '+254 712 345 678',
      'HOST_EN_ROUTE',
      0,
      now,
      now
    );

    // Initial event record in history
    this.recordEventInternal({
      id: `evt_init_${Date.now()}`,
      viewing_id: seedId,
      previous_status: 'ACCEPTED',
      new_status: 'HOST_EN_ROUTE',
      actor: {
        id: 'host_james',
        role: 'host',
        name: 'James K.',
      },
      timestamp: now,
      metadata: { note: 'Seed viewing in route navigation state' },
      created_at: now,
    });
  }

  /**
   * Internal recorder that directly inserts into viewing_events
   */
  private recordEventInternal(event: ViewingEventRecord) {
    const stmt = this.db.prepare(`
      INSERT INTO viewing_events (
        id, viewing_id, previous_status, new_status,
        actor_id, actor_role, actor_name, timestamp,
        metadata, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      event.id,
      event.viewing_id,
      event.previous_status,
      event.new_status,
      event.actor.id,
      event.actor.role,
      event.actor.name || null,
      event.timestamp,
      JSON.stringify(event.metadata || {}),
      event.created_at
    );
  }

  /**
   * Check if a transition is legal from current status
   */
  public canTransition(
    currentStatus: ViewingStatus,
    targetStatus: ViewingStatus,
    actorRole?: ActorRole
  ): { allowed: boolean; reason?: string; legalNextStates: ViewingStatus[] } {
    const rules = STATE_TRANSITION_RULES[currentStatus] || [];
    const legalNextStates = rules.map((r) => r.to);

    const matchingRule = rules.find((r) => r.to === targetStatus);
    if (!matchingRule) {
      if (currentStatus === 'COMPLETED') {
        return {
          allowed: false,
          reason: `COMPLETED is a terminal state and can never transition back to ${targetStatus} or any other state.`,
          legalNextStates,
        };
      }
      return {
        allowed: false,
        reason: `Transition from '${currentStatus}' to '${targetStatus}' is not permitted by the viewing state machine.`,
        legalNextStates,
      };
    }

    if (actorRole && !matchingRule.allowedActors.includes(actorRole)) {
      return {
        allowed: false,
        reason: `Actor role '${actorRole}' is not authorized to execute transition '${currentStatus} → ${targetStatus}'. Permitted roles: [${matchingRule.allowedActors.join(', ')}].`,
        legalNextStates,
      };
    }

    return {
      allowed: true,
      legalNextStates,
    };
  }

  /**
   * Return legal next states for given status
   */
  public getLegalNextStates(status: ViewingStatus): ViewingStatus[] {
    const rules = STATE_TRANSITION_RULES[status] || [];
    return rules.map((r) => r.to);
  }

  /**
   * Get Viewing by ID
   */
  public getViewing(viewingId: string): ViewingRecord | undefined {
    const stmt = this.db.prepare('SELECT * FROM viewings WHERE id = ?');
    const row = stmt.get(viewingId) as any;
    if (!row) return undefined;

    return {
      id: row.id,
      property_id: row.property_id,
      property_title: row.property_title,
      customer_id: row.customer_id,
      customer_name: row.customer_name,
      host_id: row.host_id || undefined,
      host_name: row.host_name || undefined,
      host_phone: row.host_phone || undefined,
      status: row.status as ViewingStatus,
      pin_verified: Boolean(row.pin_verified),
      host_arrived_at: row.host_arrived_at || undefined,
      customer_arrived_at: row.customer_arrived_at || undefined,
      viewing_started_at: row.viewing_started_at || undefined,
      viewing_completed_at: row.viewing_completed_at || undefined,
      created_at: row.created_at,
      updated_at: row.updated_at,
      source_of_truth: 'ROOmee_SQLITE_BACKEND',
    };
  }

  /**
   * Retrieve all viewings
   */
  public getAllViewings(): ViewingRecord[] {
    const stmt = this.db.prepare('SELECT * FROM viewings ORDER BY updated_at DESC');
    const rows = stmt.all() as any[];
    return rows.map((row) => ({
      id: row.id,
      property_id: row.property_id,
      property_title: row.property_title,
      customer_id: row.customer_id,
      customer_name: row.customer_name,
      host_id: row.host_id || undefined,
      host_name: row.host_name || undefined,
      host_phone: row.host_phone || undefined,
      status: row.status as ViewingStatus,
      pin_verified: Boolean(row.pin_verified),
      host_arrived_at: row.host_arrived_at || undefined,
      customer_arrived_at: row.customer_arrived_at || undefined,
      viewing_started_at: row.viewing_started_at || undefined,
      viewing_completed_at: row.viewing_completed_at || undefined,
      created_at: row.created_at,
      updated_at: row.updated_at,
      source_of_truth: 'ROOmee_SQLITE_BACKEND',
    }));
  }

  /**
   * Create a new viewing record starting in REQUESTED or SEARCHING
   */
  public createViewing(params: {
    id?: string;
    property_id: string;
    property_title: string;
    customer_id: string;
    customer_name: string;
    initial_status?: ViewingStatus;
    actor: TransitionActor;
  }): { viewing: ViewingRecord; event: ViewingEventRecord } {
    const id = params.id || `req_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const initialStatus = params.initial_status || 'SEARCHING';

    const insertStmt = this.db.prepare(`
      INSERT INTO viewings (
        id, property_id, property_title, customer_id, customer_name,
        status, pin_verified, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);

    insertStmt.run(
      id,
      params.property_id,
      params.property_title,
      params.customer_id,
      params.customer_name,
      initialStatus,
      now,
      now
    );

    const event: ViewingEventRecord = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      viewing_id: id,
      previous_status: 'REQUESTED',
      new_status: initialStatus,
      actor: params.actor,
      timestamp: now,
      metadata: {
        action: 'CREATE_VIEWING',
        property_id: params.property_id,
        property_title: params.property_title,
      },
      created_at: now,
    };

    this.recordEventInternal(event);

    const viewing = this.getViewing(id)!;
    return { viewing, event };
  }

  /**
   * Authoritative Transition Execution
   * Validates legal transition, validates actor permissions, updates SQLite,
   * records immutable history event, and returns updated state.
   */
  public transition(params: {
    viewingId: string;
    targetStatus: ViewingStatus;
    actor: TransitionActor;
    metadata?: Record<string, any>;
    arrivalData?: {
      isHostArrival?: boolean;
      isCustomerArrival?: boolean;
    };
    hostAssignment?: {
      hostId: string;
      hostName: string;
      hostPhone?: string;
    };
  }): { viewing: ViewingRecord; event: ViewingEventRecord } {
    const { viewingId, actor, metadata = {} } = params;
    let { targetStatus } = params;

    const currentViewing = this.getViewing(viewingId);
    if (!currentViewing) {
      throw new Error(`Viewing '${viewingId}' not found in backend store.`);
    }

    const previousStatus = currentViewing.status;
    const now = new Date().toISOString();

    // DUAL-ARRIVAL AUTOMATIC CONVERGENCE LOGIC:
    // "HOST_ARRIVED + CUSTOMER_ARRIVED → READY_TO_START"
    let hostArrivedAt = currentViewing.host_arrived_at;
    let customerArrivedAt = currentViewing.customer_arrived_at;

    if (params.arrivalData?.isHostArrival || targetStatus === 'HOST_ARRIVED') {
      hostArrivedAt = hostArrivedAt || now;
      // If customer has already arrived at property, automatically converge to READY_TO_START!
      if (customerArrivedAt && (previousStatus === 'CUSTOMER_ARRIVED' || targetStatus === 'HOST_ARRIVED')) {
        targetStatus = 'READY_TO_START';
        metadata.convergence = 'Host arrived and customer already present. Dual-arrival satisfied → READY_TO_START.';
      }
    }

    if (params.arrivalData?.isCustomerArrival || targetStatus === 'CUSTOMER_ARRIVED') {
      customerArrivedAt = customerArrivedAt || now;
      // If host has already arrived at property, automatically converge to READY_TO_START!
      if (hostArrivedAt && (previousStatus === 'HOST_ARRIVED' || targetStatus === 'CUSTOMER_ARRIVED')) {
        targetStatus = 'READY_TO_START';
        metadata.convergence = 'Customer arrived and host already present. Dual-arrival satisfied → READY_TO_START.';
      }
    }

    // STRICT VALIDATION: Check legal transition
    const check = this.canTransition(previousStatus, targetStatus, actor.role);
    if (!check.allowed) {
      throw new InvalidStateTransitionError(
        viewingId,
        previousStatus,
        targetStatus,
        check.legalNextStates,
        actor.role,
        check.reason
      );
    }

    // Specific domain validations
    let pinVerified = currentViewing.pin_verified;
    let viewingStartedAt = currentViewing.viewing_started_at;
    let viewingCompletedAt = currentViewing.viewing_completed_at;

    if (targetStatus === 'IN_PROGRESS') {
      pinVerified = true;
      viewingStartedAt = viewingStartedAt || now;
    } else if (targetStatus === 'COMPLETED') {
      viewingCompletedAt = viewingCompletedAt || now;
    }

    let hostId = currentViewing.host_id;
    let hostName = currentViewing.host_name;
    let hostPhone = currentViewing.host_phone;

    if (params.hostAssignment) {
      hostId = params.hostAssignment.hostId;
      hostName = params.hostAssignment.hostName;
      hostPhone = params.hostAssignment.hostPhone || hostPhone;
    }

    // Update SQLite Viewings table
    const updateStmt = this.db.prepare(`
      UPDATE viewings SET
        status = ?,
        host_id = ?,
        host_name = ?,
        host_phone = ?,
        pin_verified = ?,
        host_arrived_at = ?,
        customer_arrived_at = ?,
        viewing_started_at = ?,
        viewing_completed_at = ?,
        updated_at = ?
      WHERE id = ?
    `);

    updateStmt.run(
      targetStatus,
      hostId || null,
      hostName || null,
      hostPhone || null,
      pinVerified ? 1 : 0,
      hostArrivedAt || null,
      customerArrivedAt || null,
      viewingStartedAt || null,
      viewingCompletedAt || null,
      now,
      viewingId
    );

    // Record Immutable Event History
    const event: ViewingEventRecord = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      viewing_id: viewingId,
      previous_status: previousStatus,
      new_status: targetStatus,
      actor,
      timestamp: now,
      metadata: {
        ...metadata,
        host_arrived: Boolean(hostArrivedAt),
        customer_arrived: Boolean(customerArrivedAt),
        pin_verified: pinVerified,
      },
      created_at: now,
    };

    this.recordEventInternal(event);

    const updatedViewing = this.getViewing(viewingId)!;
    return { viewing: updatedViewing, event };
  }

  /**
   * Retrieve immutable event history for a viewing
   */
  public getViewingHistory(viewingId: string): ViewingEventRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM viewing_events 
      WHERE viewing_id = ? 
      ORDER BY timestamp ASC, rowid ASC
    `);
    const rows = stmt.all(viewingId) as any[];

    return rows.map((row) => ({
      id: row.id,
      viewing_id: row.viewing_id,
      previous_status: row.previous_status as ViewingStatus,
      new_status: row.new_status as ViewingStatus,
      actor: {
        id: row.actor_id,
        role: row.actor_role as ActorRole,
        name: row.actor_name || undefined,
      },
      timestamp: row.timestamp,
      metadata: JSON.parse(row.metadata || '{}'),
      created_at: row.created_at,
    }));
  }

  /**
   * Get full state machine specification for API documentation / inspectors
   */
  public getStateMachineDefinition() {
    return {
      allStatuses: Object.values(ViewingStatuses),
      transitionRules: STATE_TRANSITION_RULES,
      terminalStatuses: ['COMPLETED', 'NO_HOST_AVAILABLE', 'EXPIRED'],
      exceptionalStatuses: [
        'CANCELLED_BY_CUSTOMER',
        'CANCELLED_BY_HOST',
        'NO_HOST_AVAILABLE',
        'EXPIRED',
        'NO_SHOW_CUSTOMER',
        'NO_SHOW_HOST',
        'DISPUTED',
      ],
      description: 'Strict backend finite state machine preventing arbitrary client mutations.',
    };
  }
}

export const viewingStateMachine = new ViewingStateMachineEngine();

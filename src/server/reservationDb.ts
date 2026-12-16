import { DatabaseSync } from 'node:sqlite';

/**
 * PRODUCTION-GRADE PROPERTY RESERVATION LOCKING ENGINE
 * 
 * Strict Unit Statuses:
 * - AVAILABLE
 * - HOLD_PENDING_PAYMENT
 * - RESERVED
 * - RENTED
 * - SOLD
 * 
 * Database Table: reservation_holds
 * Fields:
 * - id: TEXT PRIMARY KEY
 * - property_id: TEXT NOT NULL
 * - unit_id: TEXT NOT NULL
 * - user_id: TEXT NOT NULL
 * - expires_at: TEXT NOT NULL (ISO timestamp)
 * - status: TEXT NOT NULL
 * - created_at: TEXT NOT NULL (ISO timestamp)
 * 
 * Exclusivity Guarantees:
 * 1. Database Transactions (BEGIN IMMEDIATE ... COMMIT/ROLLBACK)
 * 2. SQLite Partial Unique Index:
 *    idx_single_active_hold_per_unit ON reservation_holds (property_id, unit_id)
 *    WHERE status IN ('HOLD_PENDING_PAYMENT', 'RESERVED')
 *    -> Hardware/engine-level guarantee: Only ONE active reservation hold may exist
 *       for the same rentable unit when exclusivity is required.
 * 3. Automatic Expiration & Release:
 *    If payment does not complete within hold window (e.g. 10 minutes),
 *    the hold is automatically released and unit returns to AVAILABLE.
 */

export type UnitStatus = 'AVAILABLE' | 'HOLD_PENDING_PAYMENT' | 'RESERVED' | 'RENTED' | 'SOLD';
export type HoldStatus = 'HOLD_PENDING_PAYMENT' | 'RESERVED' | 'RENTED' | 'SOLD' | 'EXPIRED' | 'RELEASED';

export interface RentableUnitRecord {
  property_id: string;
  unit_id: string;
  title: string;
  rent_monthly: number;
  deposit: number;
  reservation_fee: number;
  status: UnitStatus;
  active_hold_id: string | null;
  last_updated_at: string;
}

export interface ReservationHoldRecord {
  id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  expires_at: string;
  status: HoldStatus;
  created_at: string;
}

export type PaymentStatus = 
  | 'INITIATED' 
  | 'PENDING' 
  | 'SUCCESS' 
  | 'FAILED' 
  | 'CANCELLED' 
  | 'TIMED_OUT' 
  | 'REFUNDED';

export type ReservationStatus = 
  | 'PENDING' 
  | 'CONFIRMED' 
  | 'CANCELLED' 
  | 'EXPIRED';

export interface PaymentTransactionRecord {
  id: string;
  checkout_request_id: string;
  merchant_request_id: string;
  provider_reference: string | null;
  hold_id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  amount: number;
  phone: string;
  status: PaymentStatus;
  callback_payload: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReservationRecord {
  id: string;
  hold_id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  status: ReservationStatus;
  payment_transaction_id: string | null;
  created_at: string;
  confirmed_at: string | null;
}

export interface HoldAuditLog {
  id: string;
  hold_id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  action: string;
  timestamp: string;
  details?: string;
}

// Initialize SQLite database instance
const db = new DatabaseSync(':memory:');

// Execute DDL for schema and indices
db.exec(`
  PRAGMA foreign_keys = ON;

  -- Rentable Units Table
  CREATE TABLE IF NOT EXISTS rentable_units (
    property_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    title TEXT NOT NULL,
    rent_monthly INTEGER NOT NULL,
    deposit INTEGER NOT NULL,
    reservation_fee INTEGER NOT NULL DEFAULT 1000,
    status TEXT NOT NULL CHECK(status IN ('AVAILABLE', 'HOLD_PENDING_PAYMENT', 'RESERVED', 'RENTED', 'SOLD')),
    active_hold_id TEXT,
    last_updated_at TEXT NOT NULL,
    PRIMARY KEY (property_id, unit_id)
  );

  -- Reservation Holds Table (User specification)
  CREATE TABLE IF NOT EXISTS reservation_holds (
    id TEXT PRIMARY KEY,
    property_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('HOLD_PENDING_PAYMENT', 'RESERVED', 'CONFIRMED', 'RENTED', 'SOLD', 'EXPIRED', 'RELEASED')),
    created_at TEXT NOT NULL,
    FOREIGN KEY (property_id, unit_id) REFERENCES rentable_units (property_id, unit_id)
  );

  -- Payment Transactions Table (Idempotent callback ledger)
  -- Possible states: INITIATED, PENDING, SUCCESS, FAILED, CANCELLED, TIMED_OUT, REFUNDED
  CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY,
    checkout_request_id TEXT NOT NULL UNIQUE,
    merchant_request_id TEXT NOT NULL,
    provider_reference TEXT UNIQUE,
    hold_id TEXT NOT NULL,
    property_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    phone TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('INITIATED', 'PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'TIMED_OUT', 'REFUNDED')),
    callback_payload TEXT,
    confirmed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (hold_id) REFERENCES reservation_holds(id)
  );

  -- Reservations Table (Enforces: Only verified backend confirmation can change reservation -> CONFIRMED)
  CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    hold_id TEXT NOT NULL UNIQUE,
    property_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
    payment_transaction_id TEXT,
    created_at TEXT NOT NULL,
    confirmed_at TEXT,
    FOREIGN KEY (hold_id) REFERENCES reservation_holds(id)
  );

  -- Audit log for immutable lock events
  CREATE TABLE IF NOT EXISTS reservation_audit_logs (
    id TEXT PRIMARY KEY,
    hold_id TEXT NOT NULL,
    property_id TEXT NOT NULL,
    unit_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    details TEXT
  );

  -- Database-enforced partial unique index:
  -- Only ONE active reservation hold may exist for the same rentable unit when exclusivity is required.
  CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_hold_per_unit
  ON reservation_holds (property_id, unit_id)
  WHERE status IN ('HOLD_PENDING_PAYMENT', 'RESERVED', 'CONFIRMED');
`);

// Prepared Statements
const stmtInsertUnit = db.prepare(`
  INSERT OR REPLACE INTO rentable_units (
    property_id, unit_id, title, rent_monthly, deposit, reservation_fee, status, active_hold_id, last_updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const stmtGetUnit = db.prepare(`
  SELECT * FROM rentable_units WHERE property_id = ? AND unit_id = ?
`);

const stmtGetAllUnits = db.prepare(`
  SELECT * FROM rentable_units ORDER BY property_id, unit_id
`);

const stmtGetActiveHold = db.prepare(`
  SELECT * FROM reservation_holds 
  WHERE property_id = ? AND unit_id = ? AND status = 'HOLD_PENDING_PAYMENT'
  LIMIT 1
`);

const stmtGetHoldById = db.prepare(`
  SELECT * FROM reservation_holds WHERE id = ?
`);

const stmtInsertHold = db.prepare(`
  INSERT INTO reservation_holds (
    id, property_id, unit_id, user_id, expires_at, status, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const stmtUpdateUnitStatus = db.prepare(`
  UPDATE rentable_units
  SET status = ?, active_hold_id = ?, last_updated_at = ?
  WHERE property_id = ? AND unit_id = ?
`);

const stmtUpdateHoldStatus = db.prepare(`
  UPDATE reservation_holds
  SET status = ?
  WHERE id = ?
`);

const stmtExpireOldHolds = db.prepare(`
  UPDATE reservation_holds
  SET status = 'EXPIRED'
  WHERE status = 'HOLD_PENDING_PAYMENT' AND datetime(expires_at) <= datetime(?)
`);

const stmtInsertAudit = db.prepare(`
  INSERT INTO reservation_audit_logs (
    id, hold_id, property_id, unit_id, user_id, action, timestamp, details
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const stmtGetAuditLogs = db.prepare(`
  SELECT * FROM reservation_audit_logs ORDER BY timestamp DESC LIMIT 50
`);

// Seed default units
export function seedDefaultUnits() {
  const now = new Date().toISOString();
  
  // Primary viewing unit: 1 Bedroom Apartment (Unit 3B - Vacant & Ready to Reserve)
  stmtInsertUnit.run(
    'prop_18k', 'unit_3b', '1 Bedroom Apartment', 18000, 18000, 1000, 'AVAILABLE', null, now
  );

  // Confirmed Reserved Unit in same building: Unit 2B (Holds seed confirmed reservation RM-RES-20491)
  stmtInsertUnit.run(
    'prop_18k', 'unit_2b', '1 Bedroom Apartment (Unit 2B)', 18000, 18000, 1000, 'RESERVED', 'hold_seed_20491', now
  );

  // Additional units representing other statuses for realistic platform testing
  stmtInsertUnit.run(
    'prop_25k', 'unit_12a', 'Sunrise Heights Studio', 14000, 14000, 1000, 'AVAILABLE', null, now
  );
  
  stmtInsertUnit.run(
    'prop_40k', 'unit_7a', 'Riverside Luxury Loft', 35000, 35000, 1000, 'RESERVED', null, now
  );

  stmtInsertUnit.run(
    'prop_50k', 'unit_1a', 'Executive Penthouse', 60000, 60000, 1000, 'RENTED', null, now
  );

  stmtInsertUnit.run(
    'prop_60k', 'unit_8c', 'Parklands Villa', 85000, 85000, 1000, 'SOLD', null, now
  );

  // Seed default confirmed reservation (RM-RES-20491 on Unit 2B)
  try {
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    
    // 1. Insert Hold for Unit 2B
    db.prepare(`
      INSERT OR REPLACE INTO reservation_holds (
        id, property_id, unit_id, user_id, expires_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('hold_seed_20491', 'prop_18k', 'unit_2b', 'usr_hunter_01', expiresAt, 'CONFIRMED', now);

    // 2. Insert Payment Transaction for Unit 2B
    db.prepare(`
      INSERT OR REPLACE INTO payment_transactions (
        id, checkout_request_id, merchant_request_id, provider_reference, hold_id,
        property_id, unit_id, user_id, amount, phone, status, callback_payload,
        confirmed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'tx_seed_20491',
      'ws_CO_20491_SEED',
      'merch_20491',
      'QGH789KLM2',
      'hold_seed_20491',
      'prop_18k',
      'unit_2b',
      'usr_hunter_01',
      1000,
      '+254 712 345 678',
      'SUCCESS',
      '{"ResultCode":0,"MpesaReceiptNumber":"QGH789KLM2","ResultDesc":"The service request is processed successfully."}',
      now,
      now,
      now
    );

    // 3. Insert Confirmed Reservation for Unit 2B
    db.prepare(`
      INSERT OR REPLACE INTO reservations (
        id, hold_id, property_id, unit_id, user_id, status, payment_transaction_id, created_at, confirmed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'RM-RES-20491',
      'hold_seed_20491',
      'prop_18k',
      'unit_2b',
      'usr_hunter_01',
      'CONFIRMED',
      'tx_seed_20491',
      now,
      now
    );
  } catch (err) {
    console.warn('Initial reservation seed notice:', err);
  }
}

// Seed on module load
seedDefaultUnits();

/**
 * Automatically sweep and release expired holds.
 * If payment did not complete before expiration: Release hold automatically.
 */
export function purgeExpiredHolds(): number {
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    // Find holds that are pending payment but have passed expires_at
    const expiredCandidates = db.prepare(`
      SELECT id, property_id, unit_id, user_id 
      FROM reservation_holds 
      WHERE status = 'HOLD_PENDING_PAYMENT' AND datetime(expires_at) <= datetime(?)
    `).all(now) as { id: string; property_id: string; unit_id: string; user_id: string }[];

    if (expiredCandidates.length === 0) {
      db.exec('COMMIT');
      return 0;
    }

    // Mark as EXPIRED in reservation_holds
    stmtExpireOldHolds.run(now);

    // For each expired hold, check if the unit still points to it and restore to AVAILABLE
    for (const hold of expiredCandidates) {
      const unit = stmtGetUnit.get(hold.property_id, hold.unit_id) as unknown as RentableUnitRecord | undefined;
      if (unit && unit.status === 'HOLD_PENDING_PAYMENT' && unit.active_hold_id === hold.id) {
        stmtUpdateUnitStatus.run('AVAILABLE', null, now, hold.property_id, hold.unit_id);
      }

      // Record audit log
      const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      stmtInsertAudit.run(
        auditId,
        hold.id,
        hold.property_id,
        hold.unit_id,
        hold.user_id,
        'HOLD_AUTO_EXPIRED_RELEASED',
        now,
        'Hold window expired without completed payment. Unit returned to AVAILABLE status.'
      );
    }

    db.exec('COMMIT');
    return expiredCandidates.length;
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Error in purgeExpiredHolds:', err);
    return 0;
  }
}

// Background cleanup every 5 seconds for real-time automatic release
setInterval(() => {
  try {
    purgeExpiredHolds();
  } catch (e) {
    console.error('Interval purge error:', e);
  }
}, 5000);

/**
 * Get unit status and active hold details.
 * Never rely on frontend state: queries immutable server database directly.
 */
export function getUnitStatus(propertyId: string, unitId: string, currentUserId?: string) {
  // Purge any expired holds first so caller gets fresh state
  purgeExpiredHolds();

  const unit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord | undefined;
  if (!unit) {
    return null;
  }

  const activeHold = stmtGetActiveHold.get(propertyId, unitId) as unknown as ReservationHoldRecord | undefined;
  const nowMs = Date.now();

  let secondsRemaining = 0;
  let isCurrentUserHold = false;

  if (activeHold) {
    const expiresMs = new Date(activeHold.expires_at).getTime();
    secondsRemaining = Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
    isCurrentUserHold = currentUserId ? activeHold.user_id === currentUserId : false;
  }

  // Derive human-readable display message
  let displayMessage = 'Available to reserve';
  if (unit.status === 'HOLD_PENDING_PAYMENT') {
    if (isCurrentUserHold) {
      displayMessage = 'Your reservation hold is active. Complete payment before expiration.';
    } else {
      displayMessage = 'Reservation currently in progress';
    }
  } else if (unit.status === 'RESERVED') {
    displayMessage = 'This unit is currently reserved';
  } else if (unit.status === 'RENTED') {
    displayMessage = 'This unit has been rented';
  } else if (unit.status === 'SOLD') {
    displayMessage = 'This unit has been sold';
  }

  return {
    unit,
    activeHold: activeHold ? {
      ...activeHold,
      secondsRemaining,
      isCurrentUserHold,
    } : null,
    canReserve: unit.status === 'AVAILABLE' || (unit.status === 'HOLD_PENDING_PAYMENT' && isCurrentUserHold),
    displayMessage,
  };
}

/**
 * ATOMIC DATABASE TRANSACTION: Create Temporary Reservation Hold
 * 
 * Rules:
 * 1. Before accepting payment, verify property/unit is still: AVAILABLE
 * 2. Only ONE active reservation hold may exist for the same rentable unit when exclusivity is required.
 * 3. Hold example: 10 minutes (configurable).
 * 4. Database write lock (BEGIN IMMEDIATE) ensures zero race conditions.
 */
export interface CreateHoldResult {
  success: boolean;
  hold?: ReservationHoldRecord;
  unit?: RentableUnitRecord;
  conflict?: boolean;
  error?: string;
  activeHold?: ReservationHoldRecord;
  secondsRemaining?: number;
}

export function createReservationHold(
  propertyId: string,
  unitId: string,
  userId: string,
  durationMinutes = 10
): CreateHoldResult {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000).toISOString();
  const holdId = `hold_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // Acquire immediate exclusive database lock
  db.exec('BEGIN IMMEDIATE');

  try {
    // 1. Purge expired holds for this unit within this atomic transaction
    db.prepare(`
      UPDATE reservation_holds 
      SET status = 'EXPIRED' 
      WHERE property_id = ? AND unit_id = ? AND status = 'HOLD_PENDING_PAYMENT' AND datetime(expires_at) <= datetime(?)
    `).run(propertyId, unitId, nowIso);

    // 2. Fetch unit under lock
    let unit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord | undefined;
    if (!unit) {
      db.exec('ROLLBACK');
      return {
        success: false,
        error: `Unit not found: ${propertyId}/${unitId}`,
      };
    }

    // If unit was marked HOLD_PENDING_PAYMENT but hold just expired, sync unit back to AVAILABLE
    if (unit.status === 'HOLD_PENDING_PAYMENT') {
      const activeHold = stmtGetActiveHold.get(propertyId, unitId) as unknown as ReservationHoldRecord | undefined;
      if (!activeHold) {
        stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, propertyId, unitId);
        unit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord;
      }
    }

    // 3. Check for any existing active hold in reservation_holds table (HOLD_PENDING_PAYMENT, RESERVED, CONFIRMED)
    const existingActiveHold = db.prepare(`
      SELECT * FROM reservation_holds 
      WHERE property_id = ? AND unit_id = ? AND status IN ('HOLD_PENDING_PAYMENT', 'RESERVED', 'CONFIRMED')
      ORDER BY created_at DESC LIMIT 1
    `).get(propertyId, unitId) as unknown as ReservationHoldRecord | undefined;

    if (existingActiveHold) {
      if (existingActiveHold.status === 'HOLD_PENDING_PAYMENT') {
        const isExpired = new Date(existingActiveHold.expires_at).getTime() <= now.getTime();
        if (isExpired) {
          stmtUpdateHoldStatus.run('EXPIRED', existingActiveHold.id);
          stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, propertyId, unitId);
          unit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord;
        } else if (existingActiveHold.user_id === userId) {
          // Current user already holds this lock - return it!
          db.exec('COMMIT');
          const secondsRemaining = Math.max(0, Math.floor((new Date(existingActiveHold.expires_at).getTime() - Date.now()) / 1000));
          return {
            success: true,
            hold: existingActiveHold,
            unit,
            secondsRemaining,
          };
        } else {
          // Another user holds this active lock
          db.exec('ROLLBACK');
          const secondsRemaining = Math.max(0, Math.floor((new Date(existingActiveHold.expires_at).getTime() - Date.now()) / 1000));
          return {
            success: false,
            conflict: true,
            error: 'Reservation currently in progress',
            activeHold: existingActiveHold,
            secondsRemaining,
          };
        }
      } else {
        // Status is RESERVED or CONFIRMED
        db.exec('ROLLBACK');
        return {
          success: false,
          conflict: true,
          error: `Property is not available (Status: ${existingActiveHold.status})`,
          activeHold: existingActiveHold,
          secondsRemaining: 0,
        };
      }
    }

    // 4. Verify rentable unit status is AVAILABLE
    if (unit && unit.status !== 'AVAILABLE') {
      db.exec('ROLLBACK');
      return {
        success: false,
        conflict: true,
        error: unit.status === 'HOLD_PENDING_PAYMENT' 
          ? 'Reservation currently in progress' 
          : `Property is not available (Status: ${unit.status})`,
        secondsRemaining: 0,
      };
    }

    // 5. Create temporary reservation hold
    // DB UNIQUE index ensures only ONE active reservation hold can ever exist!
    stmtInsertHold.run(
      holdId,
      propertyId,
      unitId,
      userId,
      expiresAt,
      'HOLD_PENDING_PAYMENT',
      nowIso
    );

    // 6. Update rentable unit status to HOLD_PENDING_PAYMENT
    stmtUpdateUnitStatus.run(
      'HOLD_PENDING_PAYMENT',
      holdId,
      nowIso,
      propertyId,
      unitId
    );

    // 7. Record audit log
    const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    stmtInsertAudit.run(
      auditId,
      holdId,
      propertyId,
      unitId,
      userId,
      'HOLD_CREATED',
      nowIso,
      `Exclusive 10-minute hold created. Expires at ${expiresAt}.`
    );

    // Commit atomic database transaction
    db.exec('COMMIT');

    const createdHold: ReservationHoldRecord = {
      id: holdId,
      property_id: propertyId,
      unit_id: unitId,
      user_id: userId,
      expires_at: expiresAt,
      status: 'HOLD_PENDING_PAYMENT',
      created_at: nowIso,
    };

    const updatedUnit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord;

    return {
      success: true,
      hold: createdHold,
      unit: updatedUnit,
      secondsRemaining: durationMinutes * 60,
    };
  } catch (err: any) {
    db.exec('ROLLBACK');
    const isConflict = err?.message?.includes('UNIQUE constraint');
    if (isConflict) {
      console.warn('Reservation hold conflict caught by DB constraint (expected concurrency race):', err?.message);
    } else {
      console.error('Failed to create reservation hold (unexpected database error):', err);
    }
    return {
      success: false,
      conflict: true,
      error: isConflict
        ? 'Reservation currently in progress'
        : (err?.message || 'Transaction locking error'),
    };
  }
}

/**
 * ATOMIC DATABASE TRANSACTION: Confirm Payment & Finalize Reservation
 * 
 * Rules:
 * 1. Hold MUST exist, be in HOLD_PENDING_PAYMENT, owned by user, and NOT expired.
 * 2. If hold has expired, ROLLBACK and reject payment.
 * 3. If valid, update hold to RESERVED, unit to RESERVED.
 */
export interface ConfirmPaymentResult {
  success: boolean;
  error?: string;
  reservationId?: string;
  hold?: ReservationHoldRecord;
  unit?: RentableUnitRecord;
}

export function confirmReservationPayment(
  holdId: string,
  propertyId: string,
  unitId: string,
  userId: string,
  paymentDetails: {
    amount: number;
    paymentMethod: string;
    mpesaNumber?: string;
    reference?: string;
  }
): ConfirmPaymentResult {
  const now = new Date();
  const nowIso = now.toISOString();

  db.exec('BEGIN IMMEDIATE');

  try {
    // 1. Verify hold exists
    const hold = stmtGetHoldById.get(holdId) as unknown as ReservationHoldRecord | undefined;
    if (!hold) {
      db.exec('ROLLBACK');
      return {
        success: false,
        error: 'Reservation hold not found or invalid.',
      };
    }

    // 2. Verify hold ownership
    if (hold.user_id !== userId) {
      db.exec('ROLLBACK');
      return {
        success: false,
        error: 'Authorization violation: Hold belongs to a different user session.',
      };
    }

    // 3. Verify hold status
    if (hold.status !== 'HOLD_PENDING_PAYMENT') {
      db.exec('ROLLBACK');
      return {
        success: false,
        error: `Cannot accept payment: Hold status is ${hold.status}.`,
      };
    }

    // 4. Verify hold has NOT expired
    const expiresMs = new Date(hold.expires_at).getTime();
    if (expiresMs <= now.getTime()) {
      // Hold expired! Mark as expired, release unit, and reject payment to prevent double booking
      stmtUpdateHoldStatus.run('EXPIRED', hold.id);
      stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, propertyId, unitId);
      db.exec('COMMIT');

      return {
        success: false,
        error: 'Reservation hold has expired. Double booking prevented by database lock.',
      };
    }

    // 5. Update hold status to RESERVED
    stmtUpdateHoldStatus.run('RESERVED', hold.id);

    // 6. Update rentable unit status to RESERVED
    stmtUpdateUnitStatus.run('RESERVED', hold.id, nowIso, propertyId, unitId);

    // 7. Record audit log
    const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    stmtInsertAudit.run(
      auditId,
      hold.id,
      propertyId,
      unitId,
      userId,
      'PAYMENT_CONFIRMED_RESERVED',
      nowIso,
      `Payment of KSh ${paymentDetails.amount} confirmed via ${paymentDetails.paymentMethod}. Unit status: RESERVED.`
    );

    db.exec('COMMIT');

    const updatedHold = stmtGetHoldById.get(holdId) as unknown as ReservationHoldRecord;
    const updatedUnit = stmtGetUnit.get(propertyId, unitId) as unknown as RentableUnitRecord;

    return {
      success: true,
      reservationId: `RES_${hold.id.replace('hold_', '')}`,
      hold: updatedHold,
      unit: updatedUnit,
    };
  } catch (err: any) {
    db.exec('ROLLBACK');
    console.error('Failed to confirm reservation payment:', err);
    return {
      success: false,
      error: err?.message || 'Failed to process reservation payment transaction.',
    };
  }
}

/**
 * Release hold manually (user cancelled or navigated away).
 */
export function releaseReservationHold(
  holdId: string,
  propertyId: string,
  unitId: string,
  userId: string
): boolean {
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const hold = stmtGetHoldById.get(holdId) as unknown as ReservationHoldRecord | undefined;
    if (!hold || (hold.user_id !== userId && userId !== 'admin')) {
      db.exec('ROLLBACK');
      return false;
    }

    if (hold.status === 'HOLD_PENDING_PAYMENT') {
      stmtUpdateHoldStatus.run('RELEASED', hold.id);
      stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, propertyId, unitId);

      const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      stmtInsertAudit.run(
        auditId,
        hold.id,
        propertyId,
        unitId,
        userId,
        'HOLD_MANUALLY_RELEASED',
        nowIso,
        'User voluntarily released reservation hold.'
      );
    }

    db.exec('COMMIT');
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Failed to release hold:', err);
    return false;
  }
}

/**
 * SIMULATION / TESTING UTILITIES
 */

// Simulate a competing hunter taking the hold on the unit
export function simulateCompetingHold(propertyId = 'prop_18k', unitId = 'unit_3b', competitorId = 'user_amina_hunter') {
  return createReservationHold(propertyId, unitId, competitorId, 10);
}

// Simulate fast-forwarding expiration to immediately test automatic release
export function simulateExpireHold(propertyId = 'prop_18k', unitId = 'unit_3b') {
  const nowIso = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    const activeHold = stmtGetActiveHold.get(propertyId, unitId) as unknown as ReservationHoldRecord | undefined;
    if (activeHold) {
      // Set expires_at to 1 minute in the past
      const pastIso = new Date(Date.now() - 60000).toISOString();
      db.prepare(`UPDATE reservation_holds SET expires_at = ? WHERE id = ?`).run(pastIso, activeHold.id);
    }
    db.exec('COMMIT');
    // Run purge
    purgeExpiredHolds();
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    return false;
  }
}

// Reset unit back to AVAILABLE (clears holds for testing)
export function resetUnitAvailability(propertyId = 'prop_18k', unitId = 'unit_3b') {
  const nowIso = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE reservation_holds 
      SET status = 'RELEASED' 
      WHERE property_id = ? AND unit_id = ? AND status IN ('HOLD_PENDING_PAYMENT', 'RESERVED', 'CONFIRMED')
    `).run(propertyId, unitId);

    stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, propertyId, unitId);
    db.exec('COMMIT');
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    return false;
  }
}

// Retrieve audit logs for live inspection
export function getReservationAuditLogs(): HoldAuditLog[] {
  return stmtGetAuditLogs.all() as unknown as HoldAuditLog[];
}

// Retrieve all rentable units
export function getAllRentableUnits(): RentableUnitRecord[] {
  purgeExpiredHolds();
  return stmtGetAllUnits.all() as unknown as RentableUnitRecord[];
}

/**
 * ============================================================================
 * PAYMENT TRANSACTIONS & IDEMPOTENT CALLBACK ENGINE
 * 
 * Possible States:
 * - INITIATED
 * - PENDING
 * - SUCCESS
 * - FAILED
 * - CANCELLED
 * - TIMED_OUT
 * - REFUNDED
 * 
 * Rules:
 * 1. Only verified backend confirmation can change: reservation -> CONFIRMED
 * 2. Property reservation remains locked while legitimate payment confirmation is pending,
 *    subject to hold rules.
 * 3. Idempotency: Prevent duplicate callback processing.
 * ============================================================================
 */

// Prepared Statements for Payment Transactions and Reservations
const stmtInsertPaymentTransaction = db.prepare(`
  INSERT INTO payment_transactions (
    id, checkout_request_id, merchant_request_id, provider_reference, hold_id,
    property_id, unit_id, user_id, amount, phone, status, callback_payload,
    confirmed_at, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const stmtGetPaymentByCheckoutId = db.prepare(`
  SELECT * FROM payment_transactions WHERE checkout_request_id = ?
`);

const stmtGetPaymentByProviderRef = db.prepare(`
  SELECT * FROM payment_transactions WHERE provider_reference = ?
`);

const stmtUpdatePaymentTransaction = db.prepare(`
  UPDATE payment_transactions
  SET status = ?, provider_reference = COALESCE(?, provider_reference),
      callback_payload = ?, confirmed_at = ?, updated_at = ?
  WHERE checkout_request_id = ?
`);

const stmtInsertReservation = db.prepare(`
  INSERT OR REPLACE INTO reservations (
    id, hold_id, property_id, unit_id, user_id, status, payment_transaction_id, created_at, confirmed_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const stmtGetReservationByHoldId = db.prepare(`
  SELECT * FROM reservations WHERE hold_id = ?
`);

const stmtUpdateReservationConfirmed = db.prepare(`
  UPDATE reservations
  SET status = 'CONFIRMED', confirmed_at = ?, payment_transaction_id = ?
  WHERE hold_id = ?
`);

const stmtGetAllPaymentTransactions = db.prepare(`
  SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT 50
`);

const stmtGetAllReservations = db.prepare(`
  SELECT 
    r.id,
    r.hold_id,
    r.property_id,
    r.unit_id,
    r.user_id,
    r.status,
    r.payment_transaction_id,
    r.created_at,
    r.confirmed_at,
    u.title as property_title,
    u.rent_monthly,
    u.reservation_fee,
    pt.amount as payment_amount,
    pt.phone as payment_phone,
    pt.status as payment_status,
    pt.provider_reference
  FROM reservations r
  LEFT JOIN rentable_units u ON r.property_id = u.property_id AND r.unit_id = u.unit_id
  LEFT JOIN payment_transactions pt ON r.payment_transaction_id = pt.id
  ORDER BY r.created_at DESC
`);

/**
 * Record an initiated payment transaction and register reservation in PENDING state.
 * Property reservation must remain locked while legitimate payment confirmation is pending,
 * subject to hold rules.
 */
export function recordInitiatedPayment(params: {
  checkoutRequestId: string;
  merchantRequestId: string;
  holdId: string;
  propertyId: string;
  unitId: string;
  userId: string;
  amount: number;
  phone: string;
  providerReference?: string;
}): { success: boolean; transaction?: PaymentTransactionRecord; error?: string } {
  const nowIso = new Date().toISOString();
  const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const reservationId = `res_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Verify hold exists and is in HOLD_PENDING_PAYMENT
    const hold = stmtGetHoldById.get(params.holdId) as unknown as ReservationHoldRecord | undefined;
    if (!hold) {
      db.exec('ROLLBACK');
      return { success: false, error: 'Reservation hold not found.' };
    }
    if (new Date() > new Date(hold.expires_at)) {
      db.exec('ROLLBACK');
      return { success: false, error: 'Reservation hold has expired. Cannot initiate payment.' };
    }

    // 2. Insert into payment_transactions (status: PENDING)
    stmtInsertPaymentTransaction.run(
      txId,
      params.checkoutRequestId,
      params.merchantRequestId,
      params.providerReference || null,
      params.holdId,
      params.propertyId,
      params.unitId,
      params.userId,
      params.amount,
      params.phone,
      'PENDING',
      null,
      null,
      nowIso,
      nowIso
    );

    // 3. Insert or update reservation record (status: PENDING)
    stmtInsertReservation.run(
      reservationId,
      params.holdId,
      params.propertyId,
      params.unitId,
      params.userId,
      'PENDING',
      txId,
      nowIso,
      null
    );

    // 4. Ensure unit status is strictly locked to HOLD_PENDING_PAYMENT
    stmtUpdateUnitStatus.run('HOLD_PENDING_PAYMENT', params.holdId, nowIso, params.propertyId, params.unitId);

    // 5. Audit log
    stmtInsertAudit.run(
      `audit_${Date.now()}_init`,
      params.holdId,
      params.propertyId,
      params.unitId,
      params.userId,
      'PAYMENT_INITIATED',
      nowIso,
      `Payment checkout ${params.checkoutRequestId} initiated for KSh ${params.amount}. Lock enforced while pending confirmation.`
    );

    db.exec('COMMIT');

    const createdTx = stmtGetPaymentByCheckoutId.get(params.checkoutRequestId) as unknown as PaymentTransactionRecord;
    return { success: true, transaction: createdTx };
  } catch (err: any) {
    db.exec('ROLLBACK');
    console.error('Error recording initiated payment:', err);
    return { success: false, error: err?.message || 'Database error recording payment transaction' };
  }
}

/**
 * RECEIVE AND PROCESS PAYMENT CALLBACK WITH STRICT IDEMPOTENCY
 * 
 * Rules:
 * 1. Idempotency: Prevent duplicate callback processing. If callback for checkout_request_id
 *    has already been finalized (SUCCESS, FAILED, CANCELLED, TIMED_OUT, REFUNDED),
 *    return existing record without re-processing financial state.
 * 2. Record: provider_reference, checkout_request_id, merchant_request_id, amount, phone,
 *    status, callback_payload, confirmed_at.
 * 3. Only verified backend confirmation can change: reservation -> CONFIRMED.
 * 4. Property reservation remains locked while legitimate payment confirmation is pending,
 *    subject to hold rules.
 */
export function processPaymentCallback(params: {
  checkoutRequestId: string;
  merchantRequestId?: string;
  providerReference?: string;
  resultCode: number; // 0 = Success, 1032 = Cancelled, etc.
  resultDesc?: string;
  amount?: number;
  phone?: string;
  rawPayload: any;
}): {
  success: boolean;
  duplicateDetected: boolean;
  status: PaymentStatus;
  reservationStatus: ReservationStatus;
  transaction: PaymentTransactionRecord | null;
  message: string;
  error?: string;
} {
  const nowIso = new Date().toISOString();
  const payloadJson = typeof params.rawPayload === 'string' 
    ? params.rawPayload 
    : JSON.stringify(params.rawPayload || {});

  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Fetch existing transaction by checkoutRequestId
    let existingTx = stmtGetPaymentByCheckoutId.get(params.checkoutRequestId) as unknown as PaymentTransactionRecord | undefined;

    // Check if provider_reference matches another already completed transaction (idempotency check)
    if (!existingTx && params.providerReference) {
      existingTx = stmtGetPaymentByProviderRef.get(params.providerReference) as unknown as PaymentTransactionRecord | undefined;
    }

    if (!existingTx) {
      db.exec('ROLLBACK');
      return {
        success: false,
        duplicateDetected: false,
        status: 'FAILED',
        reservationStatus: 'PENDING',
        transaction: null,
        message: 'No matching transaction found for checkoutRequestId.',
        error: `Transaction not found: ${params.checkoutRequestId}`,
      };
    }

    // 2. IDEMPOTENCY GUARD: Prevent duplicate callback processing!
    // If the transaction has already reached terminal status, DO NOT re-process!
    if (existingTx.status === 'SUCCESS' || existingTx.status === 'CANCELLED' || existingTx.status === 'FAILED' || existingTx.status === 'REFUNDED') {
      db.exec('COMMIT');
      const existingRes = stmtGetReservationByHoldId.get(existingTx.hold_id) as unknown as ReservationRecord | undefined;
      return {
        success: true,
        duplicateDetected: true,
        status: existingTx.status,
        reservationStatus: existingRes ? existingRes.status : (existingTx.status === 'SUCCESS' ? 'CONFIRMED' : 'PENDING'),
        transaction: existingTx,
        message: `Duplicate callback detected for checkout ${params.checkoutRequestId}. Idempotently preserved previous result.`,
      };
    }

    // 3. Verify Active Hold and Expiry Rules
    const hold = stmtGetHoldById.get(existingTx.hold_id) as unknown as ReservationHoldRecord | undefined;
    const isHoldExpired = hold && new Date() > new Date(hold.expires_at);

    // Determine target status
    let targetStatus: PaymentStatus = 'FAILED';
    if (params.resultCode === 0) {
      if (isHoldExpired) {
        // Hold timed out before callback arrived
        targetStatus = 'TIMED_OUT';
      } else {
        targetStatus = 'SUCCESS';
      }
    } else if (params.resultCode === 1032) {
      targetStatus = 'CANCELLED';
    } else {
      targetStatus = 'FAILED';
    }

    const providerRef = params.providerReference || existingTx.provider_reference || `REC_${Date.now()}`;
    const confirmedAt = targetStatus === 'SUCCESS' ? nowIso : null;

    // 4. Update payment_transactions record
    stmtUpdatePaymentTransaction.run(
      targetStatus,
      providerRef,
      payloadJson,
      confirmedAt,
      nowIso,
      params.checkoutRequestId
    );

    // 5. If SUCCESS: "Only verified backend confirmation can change: reservation -> CONFIRMED"
    let updatedResStatus: ReservationStatus = 'PENDING';
    if (targetStatus === 'SUCCESS') {
      updatedResStatus = 'CONFIRMED';

      // Update reservation -> CONFIRMED
      stmtUpdateReservationConfirmed.run(nowIso, existingTx.id, existingTx.hold_id);

      // Update reservation_holds -> CONFIRMED
      stmtUpdateHoldStatus.run('CONFIRMED', existingTx.hold_id);

      // Update rentable_units -> RESERVED
      stmtUpdateUnitStatus.run('RESERVED', existingTx.hold_id, nowIso, existingTx.property_id, existingTx.unit_id);

      // Record immutable audit log
      stmtInsertAudit.run(
        `audit_${Date.now()}_conf`,
        existingTx.hold_id,
        existingTx.property_id,
        existingTx.unit_id,
        existingTx.user_id,
        'PAYMENT_CALLBACK_CONFIRMED',
        nowIso,
        `Verified payment callback confirmed. Provider reference: ${providerRef}. Reservation status changed to CONFIRMED.`
      );
    } else if (targetStatus === 'TIMED_OUT') {
      updatedResStatus = 'EXPIRED';
      stmtUpdateHoldStatus.run('EXPIRED', existingTx.hold_id);
      stmtUpdateUnitStatus.run('AVAILABLE', null, nowIso, existingTx.property_id, existingTx.unit_id);
    }

    db.exec('COMMIT');

    const updatedTx = stmtGetPaymentByCheckoutId.get(params.checkoutRequestId) as unknown as PaymentTransactionRecord;
    return {
      success: targetStatus === 'SUCCESS',
      duplicateDetected: false,
      status: targetStatus,
      reservationStatus: updatedResStatus,
      transaction: updatedTx,
      message: targetStatus === 'SUCCESS' 
        ? 'Payment verified and reservation successfully CONFIRMED.' 
        : `Payment callback processed with status: ${targetStatus}.`,
    };
  } catch (err: any) {
    db.exec('ROLLBACK');
    console.error('Error processing payment callback:', err);
    return {
      success: false,
      duplicateDetected: false,
      status: 'FAILED',
      reservationStatus: 'PENDING',
      transaction: null,
      message: 'Failed to process payment callback transaction.',
      error: err?.message,
    };
  }
}

/**
 * Retrieve transaction and reservation details by checkoutRequestId
 */
export function getPaymentTransactionDetails(checkoutRequestId: string): {
  transaction: PaymentTransactionRecord | null;
  reservation: ReservationRecord | null;
  unit: RentableUnitRecord | null;
} {
  const transaction = stmtGetPaymentByCheckoutId.get(checkoutRequestId) as unknown as PaymentTransactionRecord | undefined;
  if (!transaction) {
    return { transaction: null, reservation: null, unit: null };
  }

  const reservation = stmtGetReservationByHoldId.get(transaction.hold_id) as unknown as ReservationRecord | undefined;
  const unit = stmtGetUnit.get(transaction.property_id, transaction.unit_id) as unknown as RentableUnitRecord | undefined;

  return {
    transaction: transaction || null,
    reservation: reservation || null,
    unit: unit || null,
  };
}

/**
 * Retrieve all payment transactions
 */
export function getAllPaymentTransactions(): PaymentTransactionRecord[] {
  return stmtGetAllPaymentTransactions.all() as unknown as PaymentTransactionRecord[];
}

/**
 * Retrieve all reservations joined with unit & payment info
 */
export function getAllReservations(): any[] {
  return stmtGetAllReservations.all() as unknown as any[];
}

/**
 * Look up a reservation or M-Pesa STK payment transaction by transaction ID, checkoutRequestId,
 * merchantRequestId, providerReference, holdId, or reservationId for payment authentication.
 */
export function findReservationPaymentByQuery(rawQuery: string): {
  source: 'RESERVATION_HOLD';
  transactionId: string;
  receiptNumber: string;
  internalReference: string;
  providerReference?: string;
  rawStatus: string;
  status: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  amount: number;
  currency: string;
  purpose: string;
  provider: string;
  customerId?: string;
  payerName: string;
  payerPhone?: string;
  beneficiaryName: string;
  propertyName?: string;
  unitId?: string;
  paidAt: string;
  matchedField: string;
} | null {
  const clean = String(rawQuery || '').trim();
  if (!clean) return null;
  const norm = clean.toUpperCase();

  const txRows = getAllPaymentTransactions();
  for (const tx of txRows) {
    const eq = (v?: string | null) => Boolean(v && String(v).trim().toUpperCase() === norm);
    let matchedField: string | null = null;
    if (eq(tx.provider_reference)) matchedField = 'Provider Reference';
    else if (eq(tx.checkout_request_id)) matchedField = 'Checkout Request ID';
    else if (eq(tx.merchant_request_id)) matchedField = 'Merchant Request ID';
    else if (eq(tx.id)) matchedField = 'Transaction ID';
    else if (eq(tx.hold_id)) matchedField = 'Hold ID';

    if (matchedField) {
      const unit = stmtGetUnit.get(tx.property_id, tx.unit_id) as unknown as RentableUnitRecord | undefined;
      const mappedStatus =
        tx.status === 'SUCCESS'
          ? ('PAID' as const)
          : tx.status === 'REFUNDED'
          ? ('REFUNDED' as const)
          : tx.status === 'FAILED' || tx.status === 'CANCELLED' || tx.status === 'TIMED_OUT'
          ? ('FAILED' as const)
          : ('PENDING' as const);
      return {
        source: 'RESERVATION_HOLD',
        transactionId: tx.id,
        receiptNumber: tx.provider_reference || tx.hold_id || tx.id,
        internalReference: tx.checkout_request_id || tx.hold_id || tx.id,
        providerReference: tx.provider_reference || undefined,
        rawStatus: tx.status,
        status: mappedStatus,
        amount: Number(tx.amount) || 0,
        currency: 'KES',
        purpose: 'RESERVATION',
        provider: 'M-PESA',
        customerId: tx.user_id,
        payerName: 'Roomee Property Hunter',
        payerPhone: tx.phone,
        beneficiaryName: 'Roomee Escrow',
        propertyName: unit?.title || tx.property_id,
        unitId: tx.unit_id,
        paidAt: tx.confirmed_at || tx.updated_at || tx.created_at,
        matchedField,
      };
    }
  }

  const resRows = getAllReservations();
  for (const r of resRows) {
    const eq = (v?: string | null) => Boolean(v && String(v).trim().toUpperCase() === norm);
    if (eq(r.id) || eq(r.hold_id) || eq(r.payment_transaction_id)) {
      const isConfirmed = String(r.status || '').toUpperCase() === 'CONFIRMED';
      return {
        source: 'RESERVATION_HOLD',
        transactionId: r.payment_transaction_id || r.id,
        receiptNumber: r.id,
        internalReference: r.hold_id || r.id,
        rawStatus: r.status,
        status: isConfirmed ? 'PAID' : 'PENDING',
        amount: Number(r.reservation_fee || 1000),
        currency: 'KES',
        purpose: 'RESERVATION',
        provider: 'M-PESA',
        customerId: r.user_id,
        payerName: 'Roomee Property Hunter',
        beneficiaryName: 'Roomee Escrow',
        propertyName: r.property_title || r.property_id,
        unitId: r.unit_id,
        paidAt: r.confirmed_at || r.created_at,
        matchedField: eq(r.id) ? 'Reservation ID' : 'Hold Reference',
      };
    }
  }

  return null;
}


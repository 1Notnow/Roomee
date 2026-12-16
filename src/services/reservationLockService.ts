/**
 * Production-Grade Property Reservation Client Service
 * Interacts with server-authoritative database transactions and locks.
 */

export type UnitStatus = 'AVAILABLE' | 'HOLD_PENDING_PAYMENT' | 'RESERVED' | 'RENTED' | 'SOLD';
export type HoldStatus = 'HOLD_PENDING_PAYMENT' | 'RESERVED' | 'RENTED' | 'SOLD' | 'EXPIRED' | 'RELEASED';

export interface RentableUnit {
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

export interface ActiveHold {
  id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  expires_at: string;
  status: HoldStatus;
  created_at: string;
  secondsRemaining: number;
  isCurrentUserHold: boolean;
}

export interface UnitStatusResponse {
  success: boolean;
  unit: RentableUnit;
  activeHold: ActiveHold | null;
  canReserve: boolean;
  displayMessage: string;
  error?: string;
}

export interface CreateHoldResponse {
  success: boolean;
  message?: string;
  hold?: ActiveHold;
  unit?: RentableUnit;
  secondsRemaining?: number;
  conflict?: boolean;
  error?: string;
  activeHold?: ActiveHold;
}

export interface ConfirmPaymentResponse {
  success: boolean;
  message?: string;
  reservationId?: string;
  hold?: ActiveHold;
  unit?: RentableUnit;
  error?: string;
}

export interface AuditLogEntry {
  id: string;
  hold_id: string;
  property_id: string;
  unit_id: string;
  user_id: string;
  action: string;
  timestamp: string;
  details?: string;
}

export const reservationLockService = {
  /**
   * Fetch live unit status and hold details from server database
   */
  async getUnitStatus(propertyId = 'prop_18k', unitId = 'unit_3b', userId = 'user_mohammed'): Promise<UnitStatusResponse> {
    const res = await fetch(
      `/api/reservation/status?propertyId=${encodeURIComponent(propertyId)}&unitId=${encodeURIComponent(unitId)}&userId=${encodeURIComponent(userId)}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch unit reservation status');
    }
    return res.json();
  },

  /**
   * Acquire a 10-minute temporary reservation hold under DB transaction
   */
  async createHold(propertyId = 'prop_18k', unitId = 'unit_3b', userId = 'user_mohammed', durationMinutes = 10): Promise<CreateHoldResponse> {
    const res = await fetch('/api/reservation/create-hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, unitId, userId, durationMinutes }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        success: false,
        conflict: res.status === 409,
        error: data.error || 'Reservation currently in progress',
        activeHold: data.activeHold,
        secondsRemaining: data.secondsRemaining,
      };
    }
    return data;
  },

  /**
   * Confirm payment and transition hold to RESERVED
   */
  async confirmPayment(
    holdId: string,
    propertyId = 'prop_18k',
    unitId = 'unit_3b',
    userId = 'user_mohammed',
    paymentDetails: {
      amount: number;
      paymentMethod: string;
      mpesaNumber?: string;
    }
  ): Promise<ConfirmPaymentResponse> {
    const res = await fetch('/api/reservation/confirm-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        holdId,
        propertyId,
        unitId,
        userId,
        ...paymentDetails,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        success: false,
        error: data.error || 'Payment confirmation failed',
      };
    }
    return data;
  },

  /**
   * Release hold voluntarily
   */
  async releaseHold(holdId: string, propertyId = 'prop_18k', unitId = 'unit_3b', userId = 'user_mohammed'): Promise<boolean> {
    const res = await fetch('/api/reservation/release-hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ holdId, propertyId, unitId, userId }),
    });
    const data = await res.json().catch(() => ({ success: false }));
    return data.success;
  },

  /**
   * Simulate a competing user creating a hold
   */
  async simulateCompetingHold(propertyId = 'prop_18k', unitId = 'unit_3b', competitorId = 'user_amina_hunter') {
    const res = await fetch('/api/reservation/simulate-competing-hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, unitId, competitorId }),
    });
    return res.json();
  },

  /**
   * Simulate fast-forwarding hold expiration
   */
  async simulateExpireHold(propertyId = 'prop_18k', unitId = 'unit_3b') {
    const res = await fetch('/api/reservation/simulate-expire-hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, unitId }),
    });
    return res.json();
  },

  /**
   * Reset unit availability
   */
  async resetUnit(propertyId = 'prop_18k', unitId = 'unit_3b') {
    const res = await fetch('/api/reservation/reset-unit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId, unitId }),
    });
    return res.json();
  },

  /**
   * Test concurrency race
   */
  async testConcurrencyRace() {
    const res = await fetch('/api/reservation/test-concurrency-race', {
      method: 'POST',
    });
    return res.json();
  },

  /**
   * Fetch audit logs
   */
  async getAuditLogs(): Promise<AuditLogEntry[]> {
    const res = await fetch('/api/reservation/audit-logs');
    const data = await res.json();
    return data.logs || [];
  },

  /**
   * Fetch all units
   */
  async getAllUnits(): Promise<RentableUnit[]> {
    const res = await fetch('/api/reservation/units');
    const data = await res.json();
    return data.units || [];
  },
};

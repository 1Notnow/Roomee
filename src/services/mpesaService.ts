/**
 * Client Service for Roomee M-Pesa Checkout & STK Push Integration
 * Interacts with backend Daraja endpoints, idempotent payment callbacks, and server-authoritative polling.
 */

export interface InitiateStkResponse {
  success: boolean;
  checkoutRequestId?: string;
  customerMessage?: string;
  formattedPhone?: string;
  error?: string;
}

export type PaymentTransactionStatus = 
  | 'INITIATED' 
  | 'PENDING' 
  | 'SUCCESS' 
  | 'FAILED' 
  | 'CANCELLED' 
  | 'TIMED_OUT' 
  | 'REFUNDED';

export type ReservationConfirmationStatus = 
  | 'PENDING' 
  | 'CONFIRMED' 
  | 'CANCELLED' 
  | 'EXPIRED';

export interface StkStatusResponse {
  success: boolean;
  status: 'PENDING_USER_PIN' | 'SUCCESS' | 'CANCELLED_BY_USER' | 'FAILED' | 'EXPIRED';
  checkoutRequestId: string;
  amount: number;
  phoneNumber: string;
  mpesaReceiptNumber?: string;
  transactionDate?: string;
  errorMessage?: string;
  holdId: string;
}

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
  status: PaymentTransactionStatus;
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
  status: ReservationConfirmationStatus;
  payment_transaction_id: string | null;
  created_at: string;
  confirmed_at: string | null;
}

export interface TransactionStatusResponse {
  success: boolean;
  transaction: PaymentTransactionRecord;
  reservation: ReservationRecord | null;
  unit: any;
  isPendingConfirmation: boolean;
  isConfirmed: boolean;
  isLocked: boolean;
  error?: string;
}

export interface CallbackResponse {
  success: boolean;
  duplicateDetected: boolean;
  idempotent: boolean;
  status: PaymentTransactionStatus;
  reservationStatus: ReservationConfirmationStatus;
  message: string;
  transaction: PaymentTransactionRecord;
  error?: string;
}

export const mpesaService = {
  /**
   * Validate and format phone number into +254 7XX XXX XXX
   */
  async formatPhone(phoneNumber: string): Promise<{ valid: boolean; formatted: string; national: string }> {
    try {
      const res = await fetch('/api/mpesa/format-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber }),
      });
      return await res.json();
    } catch {
      const digits = phoneNumber.replace(/\D/g, '');
      const valid = digits.length >= 9;
      return { valid, formatted: phoneNumber, national: phoneNumber };
    }
  },

  /**
   * Request backend to trigger Safaricom M-Pesa STK Push
   */
  async initiateStkPush(params: {
    holdId: string;
    propertyId: string;
    unitId: string;
    userId: string;
    phoneNumber: string;
    amount?: number;
    autoAuthorizeInMs?: number;
  }): Promise<InitiateStkResponse> {
    const res = await fetch('/api/mpesa/initiate-stk-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  },

  /**
   * Poll backend for authoritative STK Push status
   */
  async queryStatus(checkoutRequestId: string): Promise<StkStatusResponse> {
    const res = await fetch(`/api/mpesa/query-status?checkoutRequestId=${encodeURIComponent(checkoutRequestId)}`);
    return await res.json();
  },

  /**
   * Poll backend for authoritative Transaction and Reservation confirmation status
   * Only verified backend confirmation can report reservationStatus: 'CONFIRMED'.
   * Property reservation remains locked while legitimate payment confirmation is pending.
   */
  async queryTransactionStatus(checkoutRequestId: string): Promise<TransactionStatusResponse> {
    const res = await fetch(`/api/payment/transaction-status?checkoutRequestId=${encodeURIComponent(checkoutRequestId)}`);
    return await res.json();
  },

  /**
   * Trigger payment callback webhook (used for gateway simulation or manual callback)
   */
  async sendPaymentCallback(params: {
    checkout_request_id: string;
    merchant_request_id?: string;
    provider_reference?: string;
    resultCode: number;
    resultDesc?: string;
    amount?: number;
    phone?: string;
    rawPayload?: any;
  }): Promise<CallbackResponse> {
    const res = await fetch('/api/payment/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  },

  /**
   * Test idempotency: send duplicate callback and verify rejection
   */
  async testDuplicateCallback(checkoutRequestId: string): Promise<any> {
    const res = await fetch('/api/payment/test-duplicate-callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkoutRequestId }),
    });
    return await res.json();
  },

  /**
   * Cancel an in-flight STK Push request
   */
  async cancelStk(checkoutRequestId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch('/api/mpesa/cancel-stk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkoutRequestId }),
    });
    return await res.json();
  },

  /**
   * Test harness: simulate handset action (e.g., user authorizes PIN or cancels on handset)
   */
  async simulatePhoneAction(
    checkoutRequestId: string,
    action: 'AUTHORIZE' | 'CANCEL' | 'INSUFFICIENT_FUNDS' | 'TIMEOUT'
  ): Promise<{ success: boolean; session?: any; error?: string }> {
    const res = await fetch('/api/mpesa/simulate-phone-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkoutRequestId, action }),
    });
    return await res.json();
  },

  /**
   * Fetch all payment transactions for audit ledger
   */
  async getAllTransactions(): Promise<{ success: boolean; transactions: PaymentTransactionRecord[] }> {
    const res = await fetch('/api/payment/transactions');
    return await res.json();
  },
};

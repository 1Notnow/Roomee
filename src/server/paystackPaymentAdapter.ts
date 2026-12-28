import { createHmac, timingSafeEqual } from 'node:crypto';
import { financeRepository, type GatewayConfig, type TransactionRecord } from './financeDb.ts';

export class PaystackPaymentAdapter {
  static async initializePayment(
    params: {
      internalReference?: string;
      amount: number;
      currency?: string;
      email?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      customerId?: string;
      purpose?: any;
      propertyId?: string;
      unitId?: string;
      reservationId?: string;
      hostId?: string;
      propertyType?: string;
      agencyId?: string;
      beneficiaryId?: string;
      beneficiaryType?: 'LANDLORD' | 'HOST' | 'HUNTER' | 'AGENCY' | 'PLATFORM';
      beneficiaryName?: string;
      metadata?: any;
    },
    config?: GatewayConfig
  ) {
    if (config && !config.is_enabled) {
      throw new Error('Paystack gateway is disabled.');
    }
    if (config && ((config.connection_status as string) === 'OUTAGE' || (config.connection_status as string) === 'OFFLINE')) {
      throw new Error('Paystack provider outage: temporarily unreachable.');
    }
    if (!Number.isFinite(params.amount) || params.amount <= 0) {
      throw new Error('Amount must be greater than zero.');
    }

    const internalRef = params.internalReference || `RM-PSTK-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const paystackRef = `pstk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const authorizationUrl = `https://checkout.paystack.com/${paystackRef}`;
    const email = params.email || params.customerEmail || 'tenant@roomee.co.ke';
    const customerName = params.customerName || 'Mohammed Kamau';
    const customerId = params.customerId || 'user_mohammed';
    const purpose = params.purpose || params.metadata?.purpose || 'RENT';
    const tx = financeRepository.createTransaction({
      internal_reference: internalRef,
      provider: 'paystack',
      provider_reference: paystackRef,
      purpose,
      customer_id: customerId,
      customer_name: customerName,
      customer_email: email,
      customer_phone: params.customerPhone,
      property_id: params.propertyId,
      unit_id: params.unitId,
      reservation_id: params.reservationId,
      host_id: params.hostId,
      property_type: params.propertyType,
      agency_id: params.agencyId,
      beneficiary_id: params.beneficiaryId,
      beneficiary_type: params.beneficiaryType,
      beneficiary_name: params.beneficiaryName,
      amount: params.amount,
      currency: params.currency || 'KES',
      status: 'PENDING',
      metadata: params.metadata,
    });

    return {
      success: true,
      provider: 'paystack',
      internalReference: internalRef,
      reference: paystackRef,
      accessCode: `acc_${paystackRef}`,
      authorizationUrl,
      checkoutUrl: authorizationUrl,
      amount: params.amount,
      currency: params.currency || 'KES',
      splitMetadata: {
        mode: tx.settlement_method || 'COLLECTION_AND_PAYOUT',
        beneficiaryId: tx.beneficiary_id,
        beneficiaryType: tx.beneficiary_type,
        beneficiaryAccount: tx.beneficiary_account,
        netBeneficiaryAmount: tx.net_amount,
      },
      transaction: tx,
    };
  }

  static async verifyPayment(
    reference: string,
    expectedAmount?: number,
    expectedCurrency?: string,
    config?: GatewayConfig
  ) {
    const tx = financeRepository.getTransactionByReference(reference);
    if (!tx) {
      return {
        success: false,
        verified: false,
        status: 'UNMATCHED',
        error: `No transaction found for Paystack reference ${reference}`,
      };
    }

    if (expectedAmount !== undefined && Math.abs(tx.amount - expectedAmount) > 0.01) {
      return {
        success: false,
        verified: false,
        status: 'FAILED',
        error: `Amount mismatch: expected ${expectedAmount}, got ${tx.amount}`,
      };
    }

    if (expectedCurrency && tx.currency !== expectedCurrency) {
      return {
        success: false,
        verified: false,
        status: 'FAILED',
        error: `Currency mismatch: expected ${expectedCurrency}, got ${tx.currency}`,
      };
    }

    if (tx.status === 'FAILED' || tx.status === 'CANCELLED' || tx.status === 'TIMED_OUT' || tx.status === 'REFUNDED') {
      return {
        success: false,
        verified: false,
        status: tx.status,
        error: `Paystack transaction ${reference} cannot be confirmed because status is '${tx.status}'.`,
      };
    }

    financeRepository.updateTransactionStatus(tx.reference || reference, 'SUCCESSFUL');

    if (config) {
      config.last_successful_transaction = new Date().toISOString();
    }

    return {
      success: true,
      verified: true,
      status: 'SUCCESSFUL',
      provider: 'paystack',
      internalReference: tx.internal_reference,
      reference: tx.provider_reference || reference,
      amount: tx.amount,
      currency: tx.currency,
      customerName: tx.customer_name,
      paidAt: tx.updated_at,
    };
  }

  static async processWebhook(
    payload: any,
    headers: Record<string, string>,
    rawBody: string,
    config?: GatewayConfig
  ) {
    const signature =
      headers['x-paystack-signature'] ||
      headers['X-Paystack-Signature'] ||
      '';
    const secret = config?.secret_key || process.env.PAYSTACK_SECRET_KEY || '';
    if (!secret) {
      return {
        success: false,
        statusCode: 401,
        error: 'Paystack webhook secret is not configured on the server.',
      };
    }
    const bodyToSign = rawBody || JSON.stringify(payload || {});
    const expectedSig = createHmac('sha512', secret).update(bodyToSign).digest('hex');

    let signatureValid = false;
    if (signature && signature.length === expectedSig.length) {
      try {
        signatureValid = timingSafeEqual(
          Buffer.from(signature, 'utf8'),
          Buffer.from(expectedSig, 'utf8')
        );
      } catch {
        signatureValid = false;
      }
    }

    if (!signatureValid) {
      return {
        success: false,
        statusCode: 401,
        error: 'Webhook signature verification failed: invalid or missing x-paystack-signature.',
      };
    }

    const event = payload?.event || 'charge.success';
    const data = payload?.data;
    const reference = data?.reference;

    if (!reference) {
      return {
        success: false,
        statusCode: 400,
        error: 'Missing transaction reference in Paystack webhook payload.',
      };
    }

    const existing = financeRepository.getTransactionByReference(reference);
    if (!existing) {
      return {
        success: false,
        statusCode: 404,
        error: `Unmatched Paystack reference '${reference}'.`,
      };
    }

    if (existing.status === 'SUCCESSFUL' || existing.status === 'SUCCESS' || existing.status === 'REFUNDED') {
      return {
        success: true,
        isDuplicate: true,
        duplicateDetected: true,
        event,
        reference,
        reconciled: false,
        message: 'Duplicate Paystack webhook ignored idempotently.',
      };
    }

    const targetStatus = event === 'charge.failed' ? 'FAILED' : 'SUCCESSFUL';
    financeRepository.updateTransactionStatus(reference, targetStatus);

    return {
      success: targetStatus === 'SUCCESSFUL',
      isDuplicate: false,
      duplicateDetected: false,
      event,
      reference,
      status: targetStatus,
      reconciled: true,
    };
  }

  static async requestRefund(
    reference: string,
    amount: number,
    reason: string,
    authorizedBy: string,
    config?: GatewayConfig
  ) {
    const tx = financeRepository.getTransactionByReference(reference);
    if (!tx) {
      throw new Error(`Transaction '${reference}' not found for Paystack refund.`);
    }
    if (tx.status === 'REFUNDED') {
      throw new Error(`Transaction '${reference}' has already been refunded.`);
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > tx.amount) {
      throw new Error(`Invalid refund amount: requested ${amount}, max refundable is ${tx.amount}.`);
    }

    financeRepository.updateTransactionStatus(tx.reference, 'REFUNDED');

    return {
      success: true,
      refundId: `ref_pstk_${Date.now()}`,
      reference: tx.reference,
      amount,
      reason,
      status: 'PROCESSED',
      authorizedBy,
    };
  }
}

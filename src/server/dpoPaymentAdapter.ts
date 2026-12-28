import { financeRepository, type GatewayConfig, type PaymentPurpose } from './financeDb.ts';

export class DpoPaymentAdapter {
  static async createToken(
    params: {
      purpose: PaymentPurpose;
      amount: number;
      currency: string;
      customerId: string;
      customerName: string;
      customerEmail?: string;
      customerPhone?: string;
      propertyId?: string;
      unitId?: string;
      reservationId?: string;
      hostId?: string;
      propertyType?: string;
      agencyId?: string;
      beneficiaryId?: string;
      beneficiaryType?: 'LANDLORD' | 'HOST' | 'HUNTER' | 'AGENCY' | 'PLATFORM';
      beneficiaryName?: string;
      serviceType?: string;
      serviceDescription?: string;
      redirectUrl?: string;
      backUrl?: string;
      metadata?: any;
    },
    config?: GatewayConfig
  ) {
    if (config && !config.is_enabled) {
      throw new Error('DPO Pay gateway is disabled.');
    }
    if (config && ((config.connection_status as string) === 'OUTAGE' || (config.connection_status as string) === 'OFFLINE')) {
      throw new Error('DPO Pay provider outage: temporarily unreachable.');
    }
    if (!Number.isFinite(params.amount) || params.amount <= 0) {
      throw new Error('Amount must be greater than zero.');
    }

    const transToken = `DPO-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const paymentUrl = `https://secure.3gdirectpay.com/payv3.php?ID=${transToken}`;
    const internalRef = `RM-DPO-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const tx = financeRepository.createTransaction({
      internal_reference: internalRef,
      provider: 'dpopay',
      provider_reference: transToken,
      purpose: params.purpose,
      customer_id: params.customerId,
      customer_name: params.customerName,
      customer_phone: params.customerPhone,
      customer_email: params.customerEmail,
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
      transToken,
      paymentUrl,
      checkoutUrl: paymentUrl,
      internalReference: internalRef,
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

  static async verifyToken(
    transToken: string,
    expectedAmount?: number,
    expectedCurrency?: string,
    config?: GatewayConfig
  ) {
    const tx = financeRepository.getTransactionByReference(transToken);
    if (!tx) {
      return {
        success: false,
        verified: false,
        result: '900',
        resultExplanation: `No transaction found for token ${transToken}`,
        status: 'UNMATCHED',
      };
    }

    if (expectedAmount !== undefined && Math.abs(tx.amount - expectedAmount) > 0.01) {
      return {
        success: false,
        verified: false,
        result: '901',
        resultExplanation: `Amount mismatch: expected ${expectedAmount}, found ${tx.amount}`,
        status: 'FAILED',
      };
    }

    if (expectedCurrency && tx.currency !== expectedCurrency) {
      return {
        success: false,
        verified: false,
        result: '902',
        resultExplanation: `Currency mismatch: expected ${expectedCurrency}, found ${tx.currency}`,
        status: 'FAILED',
      };
    }

    if (tx.status === 'FAILED' || tx.status === 'CANCELLED' || tx.status === 'TIMED_OUT' || tx.status === 'REFUNDED') {
      return {
        success: false,
        verified: false,
        result: '904',
        resultExplanation: `Transaction token ${transToken} is in terminal '${tx.status}' state.`,
        status: tx.status,
      };
    }

    financeRepository.updateTransactionStatus(tx.reference || transToken, 'SUCCESSFUL');

    if (config) {
      config.last_successful_transaction = new Date().toISOString();
    }

    return {
      success: true,
      verified: true,
      result: '000',
      resultExplanation: 'Transaction Paid',
      status: 'SUCCESSFUL',
      provider: 'dpopay',
      transToken,
      internalReference: tx.internal_reference,
      amount: tx.amount,
      currency: tx.currency,
      customerName: tx.customer_name,
      customerPhone: tx.customer_phone,
    };
  }

  static async processNotification(payload: any, config?: GatewayConfig) {
    const token = payload?.TransToken || payload?.TransactionToken || payload?.transToken;
    const suppliedCompanyToken = payload?.CompanyToken || payload?.companyToken;
    const expectedCompanyToken = config?.company_token || config?.merchant_id || process.env.DPO_COMPANY_TOKEN || '';

    if (!expectedCompanyToken) {
      return {
        success: false,
        statusCode: 401,
        error: 'DPO CompanyToken is not configured on the server.',
      };
    }

    if (!suppliedCompanyToken || suppliedCompanyToken !== expectedCompanyToken) {
      return {
        success: false,
        statusCode: 401,
        error: 'Invalid or missing DPO CompanyToken in notification payload.',
      };
    }

    if (!token) {
      return {
        success: false,
        statusCode: 400,
        error: 'Missing TransToken in DPO notification.',
      };
    }

    const existing = financeRepository.getTransactionByReference(token);
    if (!existing) {
      return {
        success: false,
        statusCode: 404,
        error: `Transaction not found for token '${token}'.`,
      };
    }

    if (existing.status === 'SUCCESSFUL' || existing.status === 'SUCCESS' || existing.status === 'REFUNDED') {
      return {
        success: true,
        isDuplicate: true,
        duplicateDetected: true,
        acknowledged: true,
        token,
        message: 'Duplicate DPO IPN ignored idempotently.',
      };
    }

    const resultCode = String(payload?.Result || payload?.result || '000');
    const targetStatus = resultCode === '000' ? 'SUCCESSFUL' : 'FAILED';
    financeRepository.updateTransactionStatus(token, targetStatus);

    return {
      success: targetStatus === 'SUCCESSFUL',
      isDuplicate: false,
      duplicateDetected: false,
      acknowledged: true,
      status: targetStatus,
      token,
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
      throw new Error(`Transaction '${reference}' not found for DPO refund.`);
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
      refundId: `ref_dpo_${Date.now()}`,
      reference: tx.reference,
      amount,
      reason,
      status: 'PROCESSED',
      authorizedBy,
    };
  }
}

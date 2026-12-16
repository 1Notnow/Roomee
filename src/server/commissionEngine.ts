export type CommissionCategory =
  | 'RESERVATION'
  | 'VIEWING_FEE'
  | 'HOST_EARNINGS'
  | 'HOST_PAYOUT'
  | 'RENT'
  | 'DEPOSIT'
  | 'PROPERTY_SALE'
  | 'AGENCY_SERVICE'
  | 'FEATURED_LISTING'
  | 'LISTING_PROMOTION'
  | 'PROMOTION'
  | 'PLATFORM_SERVICE'
  | 'SUBSCRIPTION'
  | 'LANDLORD_SUBSCRIPTION'
  | 'AGENCY_SUBSCRIPTION'
  | 'SERVICE_CHARGE'
  | 'REFUND'
  | 'REIMBURSEMENT'
  | 'LANDLORD_REFUND';

export type BeneficiaryType = 'LANDLORD' | 'HOST' | 'HUNTER' | 'AGENCY' | 'PLATFORM';

export type CommissionCalculationMethod =
  | 'PERCENTAGE'
  | 'FIXED'
  | 'PERCENTAGE_PLUS_FIXED'
  | 'TIERED'
  | 'EXEMPT';

export type CommissionPayer = 'PAYER' | 'BENEFICIARY' | 'SPLIT';

export type SettlementMethod =
  | 'DIRECT_SPLIT'
  | 'COLLECTION_AND_PAYOUT'
  | 'ESCROW_HOLD'
  | 'ORIGINAL_RAIL_REVERSAL'
  | 'PLATFORM_DIRECT';

export type VerificationStatus =
  | 'VERIFIED'
  | 'PENDING'
  | 'REJECTED'
  | 'REVERIFICATION_REQUIRED';

export interface CommissionTier {
  minAmount: number;
  maxAmount: number | null;
  percentage: number;
  fixedAmount?: number;
}

export interface CommissionRule {
  id: string;
  category: CommissionCategory;
  ruleName: string;
  label: string;
  calculationMethod: CommissionCalculationMethod;
  percentage: number; // 0 - 100
  flatFee: number; // fixed amount in currency
  tiers?: CommissionTier[];
  minCommission?: number | null;
  maxCommission?: number | null;
  currency: string;
  commissionPayer: CommissionPayer;
  processingFeePercent: number; // Customer / gateway rail fee if applicable
  beneficiaryType: BeneficiaryType;
  settlementMethod: SettlementMethod;
  effectiveStartDate: string;
  effectiveEndDate?: string | null;
  isActive: boolean;
  exemptionConditions?: string[];
  allowProtectedDepositDeduction?: boolean;
  propertyType?: string; // e.g., 'APARTMENT', 'VILLA', 'COMMERCIAL'
  agencyId?: string;
  hostId?: string;
  version: number;
  description: string;
  updatedAt: string;
  updatedBy: string;
}

export interface PropertyBeneficiaryAccount {
  beneficiaryId: string;
  beneficiaryType: BeneficiaryType;
  beneficiaryName: string;
  propertyId?: string;
  propertyTitle?: string;
  agencyId?: string;
  payoutAccount: string;
  payoutChannel: 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'MPESA_B2C' | 'PLATFORM_ESCROW';
  identityVerified: boolean;
  ownershipAuthorityVerified: boolean;
  payoutAccountVerified: boolean;
  verificationStatus: VerificationStatus;
  isVerified: boolean; // true only when verificationStatus === 'VERIFIED'
  verifiedAt?: string;
  verifiedBy?: string;
  accountChangedAt?: string;
  verificationNotes?: string;
}

export interface PaymentRoutingRule {
  id: string;
  transactionType: CommissionCategory | string;
  label: string;
  payerRole: 'HUNTER' | 'TENANT' | 'LANDLORD' | 'AGENCY' | 'PLATFORM' | 'ANY';
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryType: BeneficiaryType;
  preferredProvider: 'mpesa' | 'payhero' | 'paystack' | 'dpopay' | 'bank_transfer';
  commissionRuleId: string;
  settlementMethod: SettlementMethod;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface CommissionCalculationSnapshot {
  category: CommissionCategory;
  ruleId: string;
  ruleName: string;
  ruleVersion: number;
  calculationMethod: CommissionCalculationMethod;
  commissionPayer: CommissionPayer;
  grossAmount: number;
  commissionRatePercent: number;
  flatFeeApplied: number;
  platformCommission: number;
  processingFee: number;
  disclosedCustomerFee: number;
  netBeneficiaryAmount: number;
  beneficiaryId: string;
  beneficiaryType: BeneficiaryType;
  beneficiaryName: string;
  beneficiaryAccount: string;
  beneficiaryVerified: boolean;
  beneficiaryVerificationStatus: VerificationStatus;
  settlementMethod: SettlementMethod;
  settlementStatus: 'PLATFORM_DIRECT' | 'PENDING_SETTLEMENT' | 'ESCROW_HELD';
  ruleSnapshotAt: string;
  doubleDeductionProtected: boolean;
}

export interface CommissionAuditEntry {
  id: string;
  ruleId?: string;
  category: CommissionCategory | string;
  action: 'CREATE_RULE' | 'UPDATE_RULE' | 'TOGGLE_RULE' | 'UPDATE_ROUTING' | 'VERIFY_BENEFICIARY';
  previousPercent: number;
  newPercent: number;
  previousFlatFee: number;
  newFlatFee: number;
  previousMethod?: CommissionCalculationMethod;
  newMethod?: CommissionCalculationMethod;
  previousVersion?: number;
  newVersion?: number;
  updatedBy: string;
  reason: string;
  timestamp: string;
}

const RESTRICTED_SETTLEMENT_CATEGORIES: Set<string> = new Set([
  'RENT',
  'DEPOSIT',
  'PROPERTY_SALE',
  'AGENCY_SERVICE',
]);

class CommissionEngineStore {
  private rules: Map<string, CommissionRule> = new Map();
  private categoryDefaultRuleId: Map<CommissionCategory, string> = new Map();
  private beneficiaries: Map<string, PropertyBeneficiaryAccount> = new Map();
  private propertyToBeneficiaryId: Map<string, string> = new Map();
  private routingRules: Map<string, PaymentRoutingRule> = new Map();
  private auditHistory: CommissionAuditEntry[] = [];

  constructor() {
    const now = new Date().toISOString();
    const effectiveStart = '2026-01-01T00:00:00.000Z';

    const defaultRules: CommissionRule[] = [
      {
        id: 'rule_rent_default',
        category: 'RENT',
        ruleName: 'Monthly Rent Standard Commission',
        label: 'Monthly Rent Settlement Commission',
        calculationMethod: 'PERCENTAGE',
        percentage: 2.5,
        flatFee: 0,
        minCommission: 100,
        maxCommission: 25000,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'LANDLORD',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: [],
        version: 1,
        description: 'Roomee deducts 2.5% commission from gross rent before net settlement to verified property owner.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_deposit_exempt',
        category: 'DEPOSIT',
        ruleName: 'Protected Security Deposit (Exempt)',
        label: 'Security Deposit Escrow Commission',
        calculationMethod: 'EXEMPT',
        percentage: 0,
        flatFee: 0,
        minCommission: 0,
        maxCommission: 0,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'LANDLORD',
        settlementMethod: 'ESCROW_HOLD',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: ['PROTECTED_SECURITY_DEPOSIT'],
        allowProtectedDepositDeduction: false,
        version: 1,
        description: 'Protected security deposits are held in escrow with 0% commission deduction unless legally authorized.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_reservation_default',
        category: 'RESERVATION',
        ruleName: 'Property Reservation Holding Fee',
        label: 'Property Reservation Holding Fee',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Reservation dispatch & holding fee earned directly by Roomee platform.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_viewing_fee_default',
        category: 'VIEWING_FEE',
        ruleName: 'Assisted Viewing Host Fee Commission',
        label: 'Assisted Viewing Host Fee Commission',
        calculationMethod: 'PERCENTAGE',
        percentage: 10,
        flatFee: 0,
        minCommission: 0,
        maxCommission: 1000,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'HOST',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Platform service commission on customer viewing fees; net credits verified Host Earnings.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_host_earnings_default',
        category: 'HOST_EARNINGS',
        ruleName: 'Host Earnings Ledger Settlement',
        label: 'Host Ledger Settlement Commission',
        calculationMethod: 'EXEMPT',
        percentage: 0,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'HOST',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: ['COMMISSION_DEDUCTED_AT_COLLECTION'],
        version: 1,
        description: 'Zero additional deduction on host payouts (prevents double commission).',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_host_payout_default',
        category: 'HOST_PAYOUT',
        ruleName: 'Host Cashout Anti-Double-Deduction',
        label: 'Host Ledger Cashout Fee',
        calculationMethod: 'EXEMPT',
        percentage: 0,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'HOST',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: ['COMMISSION_DEDUCTED_AT_COLLECTION'],
        version: 1,
        description: 'Zero additional deduction on payouts when viewing commission was snapshotted at collection.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_property_sale_tiered',
        category: 'PROPERTY_SALE',
        ruleName: 'Tiered Property Sale Commission',
        label: 'Property Sale Escrow Commission',
        calculationMethod: 'TIERED',
        percentage: 3.0,
        flatFee: 0,
        tiers: [
          { minAmount: 0, maxAmount: 5000000, percentage: 3.0, fixedAmount: 0 },
          { minAmount: 5000001, maxAmount: 20000000, percentage: 2.0, fixedAmount: 0 },
          { minAmount: 20000001, maxAmount: null, percentage: 1.5, fixedAmount: 0 },
        ],
        minCommission: 10000,
        maxCommission: 750000,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'LANDLORD',
        settlementMethod: 'ESCROW_HOLD',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Tiered closing commission on verified property sale transactions remitted to Seller.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_agency_service_default',
        category: 'AGENCY_SERVICE',
        ruleName: 'Agency Brokerage & Management Split',
        label: 'Agency Management Commission',
        calculationMethod: 'PERCENTAGE_PLUS_FIXED',
        percentage: 5.0,
        flatFee: 250,
        minCommission: 250,
        maxCommission: 15000,
        currency: 'KES',
        commissionPayer: 'BENEFICIARY',
        processingFeePercent: 0,
        beneficiaryType: 'AGENCY',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Platform commission applied to authorized agency service collections before agency payout.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_featured_listing_default',
        category: 'FEATURED_LISTING',
        ruleName: 'Featured Listing Promotion Fee',
        label: 'Featured Listing Promotion Revenue',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Sponsored placement fee earned directly by Roomee.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_listing_promotion_default',
        category: 'LISTING_PROMOTION',
        ruleName: 'Paid Listing Promotion Revenue',
        label: 'Paid Listing Promotion & Advertising Revenue',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Direct Roomee advertising revenue from landlord and agent paid listing promotions (isolated from rent, deposits, sales, and host earnings).',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_promotion_default',
        category: 'PROMOTION',
        ruleName: 'Listing Promotion Revenue',
        label: 'Listing Promotion Revenue',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Promoted listing package earned by Roomee.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_platform_service_default',
        category: 'PLATFORM_SERVICE',
        ruleName: 'Platform Service Fee',
        label: 'Roomee Platform Service Fee',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Direct Roomee platform service revenue.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_subscription_default',
        category: 'SUBSCRIPTION',
        ruleName: 'SaaS Subscription Plan Revenue',
        label: 'Platform Plan Revenue',
        calculationMethod: 'PERCENTAGE',
        percentage: 100,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'PLATFORM',
        settlementMethod: 'PLATFORM_DIRECT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        version: 1,
        description: 'Commercial subscription revenue earned directly by Roomee.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_refund_exempt',
        category: 'REFUND',
        ruleName: 'Hunter Approved Refund (Exempt)',
        label: 'Hunter Refund Reversal',
        calculationMethod: 'EXEMPT',
        percentage: 0,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'HUNTER',
        settlementMethod: 'ORIGINAL_RAIL_REVERSAL',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: ['APPROVED_CUSTOMER_REFUND'],
        version: 1,
        description: 'Refunds return funds to the original Hunter payer without commission deduction.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'rule_reimbursement_exempt',
        category: 'REIMBURSEMENT',
        ruleName: 'Hunter Reimbursement (Exempt)',
        label: 'Hunter Reimbursement Disbursement',
        calculationMethod: 'EXEMPT',
        percentage: 0,
        flatFee: 0,
        currency: 'KES',
        commissionPayer: 'PAYER',
        processingFeePercent: 0,
        beneficiaryType: 'HUNTER',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        effectiveStartDate: effectiveStart,
        effectiveEndDate: null,
        isActive: true,
        exemptionConditions: ['APPROVED_HUNTER_REIMBURSEMENT'],
        version: 1,
        description: 'Reimbursements remit 100% to verified Hunter account with zero platform commission.',
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
    ];

    defaultRules.forEach((r) => {
      this.rules.set(r.id, r);
      this.categoryDefaultRuleId.set(r.category, r.id);
    });
    // Map subscription & service aliases to platform defaults
    this.categoryDefaultRuleId.set('LANDLORD_SUBSCRIPTION', 'rule_subscription_default');
    this.categoryDefaultRuleId.set('AGENCY_SUBSCRIPTION', 'rule_subscription_default');
    this.categoryDefaultRuleId.set('SERVICE_CHARGE', 'rule_platform_service_default');
    this.categoryDefaultRuleId.set('LANDLORD_REFUND', 'rule_refund_exempt');

    // Seed verified beneficiary accounts
    const seededBeneficiaries: PropertyBeneficiaryAccount[] = [
      {
        beneficiaryId: 'landlord_peter',
        beneficiaryType: 'LANDLORD',
        beneficiaryName: 'Peter Mwangi (Sunrise Properties Ltd)',
        propertyId: 'prop_sunrise',
        propertyTitle: 'Sunrise Apartments',
        payoutAccount: 'PAYBILL-542542-ACC-SUNRISE01',
        payoutChannel: 'MPESA_PAYBILL',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Trust & Safety Admin',
      },
      {
        beneficiaryId: 'landlord_ahmed',
        beneficiaryType: 'LANDLORD',
        beneficiaryName: 'Ahmed Hassan (Al-Noor Estates)',
        propertyId: 'prop_alnoor',
        propertyTitle: 'Al-Noor Residency',
        payoutAccount: 'MPESA-TILL-881204',
        payoutChannel: 'MPESA_TILL',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Trust & Safety Admin',
      },
      {
        beneficiaryId: 'landlord_grace',
        beneficiaryType: 'LANDLORD',
        beneficiaryName: 'Grace Wambui (Parkview Heights)',
        propertyId: 'prop_parkview',
        propertyTitle: 'Parkview Heights',
        payoutAccount: 'SCB-KE-019283748912',
        payoutChannel: 'BANK_TRANSFER',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Trust & Safety Admin',
      },
      {
        beneficiaryId: 'host_james',
        beneficiaryType: 'HOST',
        beneficiaryName: 'James Kariuki (Verified Viewing Host)',
        payoutAccount: '+254712987654',
        payoutChannel: 'MPESA_B2C',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Operations Admin',
      },
      {
        beneficiaryId: 'host_collins',
        beneficiaryType: 'HOST',
        beneficiaryName: 'Collins Kiprono (Verified Viewing Host)',
        payoutAccount: '+254711334455',
        payoutChannel: 'MPESA_B2C',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Operations Admin',
      },
      {
        beneficiaryId: 'agt_sarah_prime',
        beneficiaryType: 'AGENCY',
        beneficiaryName: 'Prime Metro Realty Agency (Sarah Wanjiku)',
        agencyId: 'agency_prime',
        payoutAccount: 'KCB-011892340012',
        payoutChannel: 'BANK_TRANSFER',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'Finance Admin',
      },
      {
        beneficiaryId: 'platform_roomee',
        beneficiaryType: 'PLATFORM',
        beneficiaryName: 'Roomee Platform Revenue Clearing',
        payoutAccount: 'MPESA-PAYBILL-ROOMEESCROW',
        payoutChannel: 'PLATFORM_ESCROW',
        identityVerified: true,
        ownershipAuthorityVerified: true,
        payoutAccountVerified: true,
        verificationStatus: 'VERIFIED',
        isVerified: true,
        verifiedAt: now,
        verifiedBy: 'System',
      },
      {
        beneficiaryId: 'landlord_unverified_demo',
        beneficiaryType: 'LANDLORD',
        beneficiaryName: 'New Landlord Onboarding (Unverified)',
        propertyId: 'prop_pending_kyc',
        propertyTitle: 'Lavington Pending Court',
        payoutAccount: 'PENDING-KYC-SUBMIT',
        payoutChannel: 'BANK_TRANSFER',
        identityVerified: false,
        ownershipAuthorityVerified: false,
        payoutAccountVerified: false,
        verificationStatus: 'PENDING',
        isVerified: false,
        verificationNotes: 'Awaiting title deed & payout account verification',
      },
    ];

    seededBeneficiaries.forEach((b) => {
      this.beneficiaries.set(b.beneficiaryId, b);
      if (b.propertyId) {
        this.propertyToBeneficiaryId.set(b.propertyId, b.beneficiaryId);
      }
    });

    // Map additional seeded properties to landlord_peter
    ['prop_18k', 'prop_obsidian', 'prop_10k_bedsitter'].forEach((pid) => {
      this.propertyToBeneficiaryId.set(pid, 'landlord_peter');
    });

    // Default Configurable Payment Beneficiary Routing Rules
    const defaultRouting: PaymentRoutingRule[] = [
      {
        id: 'route_monthly_rent',
        transactionType: 'RENT',
        label: 'Monthly Rent',
        payerRole: 'TENANT',
        beneficiaryId: 'landlord_peter',
        beneficiaryName: 'Verified Landlord / Property Owner',
        beneficiaryType: 'LANDLORD',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_rent_default',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_security_deposit',
        transactionType: 'DEPOSIT',
        label: 'Security Deposit',
        payerRole: 'TENANT',
        beneficiaryId: 'landlord_peter',
        beneficiaryName: 'Designated Deposit Escrow Beneficiary',
        beneficiaryType: 'LANDLORD',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_deposit_exempt',
        settlementMethod: 'ESCROW_HOLD',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_property_sale',
        transactionType: 'PROPERTY_SALE',
        label: 'Property Sale',
        payerRole: 'HUNTER',
        beneficiaryId: 'landlord_peter',
        beneficiaryName: 'Verified Property Seller',
        beneficiaryType: 'LANDLORD',
        preferredProvider: 'bank_transfer',
        commissionRuleId: 'rule_property_sale_tiered',
        settlementMethod: 'ESCROW_HOLD',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_viewing_service',
        transactionType: 'VIEWING_FEE',
        label: 'Viewing Service',
        payerRole: 'HUNTER',
        beneficiaryId: 'host_james',
        beneficiaryName: 'Authorized Viewing Host',
        beneficiaryType: 'HOST',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_viewing_fee_default',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_hunter_refund',
        transactionType: 'REFUND',
        label: 'Hunter Refund',
        payerRole: 'PLATFORM',
        beneficiaryId: 'ORIGINAL_PAYER',
        beneficiaryName: 'Original Hunter Payer',
        beneficiaryType: 'HUNTER',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_refund_exempt',
        settlementMethod: 'ORIGINAL_RAIL_REVERSAL',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_hunter_reimbursement',
        transactionType: 'REIMBURSEMENT',
        label: 'Hunter Reimbursement',
        payerRole: 'PLATFORM',
        beneficiaryId: 'APPROVED_HUNTER',
        beneficiaryName: 'Approved Hunter Beneficiary Account',
        beneficiaryType: 'HUNTER',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_reimbursement_exempt',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_landlord_refund',
        transactionType: 'LANDLORD_REFUND',
        label: 'Landlord Refund',
        payerRole: 'LANDLORD',
        beneficiaryId: 'ORIGINAL_PAYER',
        beneficiaryName: 'Original Payer / Authorized Beneficiary',
        beneficiaryType: 'HUNTER',
        preferredProvider: 'paystack',
        commissionRuleId: 'rule_refund_exempt',
        settlementMethod: 'ORIGINAL_RAIL_REVERSAL',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_agency_commission',
        transactionType: 'AGENCY_SERVICE',
        label: 'Agency Commission',
        payerRole: 'HUNTER',
        beneficiaryId: 'agt_sarah_prime',
        beneficiaryName: 'Authorized Agency (Prime Metro Realty)',
        beneficiaryType: 'AGENCY',
        preferredProvider: 'paystack',
        commissionRuleId: 'rule_agency_service_default',
        settlementMethod: 'COLLECTION_AND_PAYOUT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_roomee_service',
        transactionType: 'RESERVATION',
        label: 'Property Reservation & Roomee Service Fee',
        payerRole: 'HUNTER',
        beneficiaryId: 'platform_roomee',
        beneficiaryName: 'Roomee Platform Account',
        beneficiaryType: 'PLATFORM',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_reservation_default',
        settlementMethod: 'PLATFORM_DIRECT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_featured_listing',
        transactionType: 'FEATURED_LISTING',
        label: 'Featured Listing Promotion',
        payerRole: 'LANDLORD',
        beneficiaryId: 'platform_roomee',
        beneficiaryName: 'Roomee Platform Account',
        beneficiaryType: 'PLATFORM',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_featured_listing_default',
        settlementMethod: 'PLATFORM_DIRECT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
      {
        id: 'route_listing_promotion',
        transactionType: 'LISTING_PROMOTION',
        label: 'Paid Listing Promotion Advertising',
        payerRole: 'LANDLORD',
        beneficiaryId: 'platform_roomee',
        beneficiaryName: 'Roomee Platform Account',
        beneficiaryType: 'PLATFORM',
        preferredProvider: 'mpesa',
        commissionRuleId: 'rule_listing_promotion_default',
        settlementMethod: 'PLATFORM_DIRECT',
        isActive: true,
        updatedAt: now,
        updatedBy: 'Finance Admin',
      },
    ];

    defaultRouting.forEach((rt) => this.routingRules.set(rt.id, rt));
  }

  getAllRules(): CommissionRule[] {
    return Array.from(this.rules.values());
  }

  getRuleById(ruleId: string): CommissionRule | undefined {
    return this.rules.get(ruleId);
  }

  getRule(
    category: CommissionCategory | string,
    context?: { propertyType?: string; agencyId?: string; hostId?: string }
  ): CommissionRule {
    const rawKey = (category || 'RENT').toUpperCase();
    const key = (rawKey === 'SECURITY_DEPOSIT' ? 'DEPOSIT' : rawKey) as CommissionCategory;
    const nowMs = Date.now();
    const all = this.getAllRules();

    // Check scoped custom overrides first (agency > host > propertyType)
    if (context && (context.agencyId || context.hostId || context.propertyType)) {
      const scopedMatch = all.find((r) => {
        if (!r.isActive || r.category !== key) return false;
        if (r.effectiveStartDate && new Date(r.effectiveStartDate).getTime() > nowMs) return false;
        if (r.effectiveEndDate && new Date(r.effectiveEndDate).getTime() < nowMs) return false;
        if (context.agencyId && r.agencyId === context.agencyId) return true;
        if (context.hostId && r.hostId === context.hostId) return true;
        if (context.propertyType && r.propertyType === context.propertyType) return true;
        return false;
      });
      if (scopedMatch) return scopedMatch;
    }

    const defaultId = this.categoryDefaultRuleId.get(key);
    if (defaultId && this.rules.has(defaultId)) {
      return this.rules.get(defaultId)!;
    }

    const byCategory = all.find((r) => r.category === key && !r.agencyId && !r.hostId && !r.propertyType);
    return byCategory || this.rules.get('rule_rent_default')!;
  }

  getAuditHistory(): CommissionAuditEntry[] {
    return [...this.auditHistory];
  }

  // ---- Routing Rules Management ----
  getAllRoutingRules(): PaymentRoutingRule[] {
    return Array.from(this.routingRules.values());
  }

  getRoutingRuleForPurpose(purpose: string): PaymentRoutingRule | undefined {
    const rawKey = (purpose || '').toUpperCase();
    const key = rawKey === 'SECURITY_DEPOSIT' ? 'DEPOSIT' : rawKey;
    return this.getAllRoutingRules().find((r) => r.transactionType === key && r.isActive);
  }

  upsertRoutingRule(
    rule: Partial<PaymentRoutingRule> & { transactionType: string },
    adminActor: string = 'Finance Admin',
    reason: string = 'Admin payment routing update'
  ): PaymentRoutingRule {
    const id = rule.id || `route_${rule.transactionType.toLowerCase()}_${Date.now()}`;
    const existing = this.routingRules.get(id);
    const now = new Date().toISOString();

    const commissionRule =
      (rule.commissionRuleId && this.rules.get(rule.commissionRuleId)) ||
      this.getRule(rule.transactionType);

    const next: PaymentRoutingRule = {
      id,
      transactionType: rule.transactionType.toUpperCase(),
      label: rule.label || existing?.label || `${rule.transactionType} Routing`,
      payerRole: rule.payerRole || existing?.payerRole || 'ANY',
      beneficiaryId: rule.beneficiaryId || existing?.beneficiaryId || 'platform_roomee',
      beneficiaryName: rule.beneficiaryName || existing?.beneficiaryName || 'Roomee Platform Account',
      beneficiaryType: rule.beneficiaryType || existing?.beneficiaryType || commissionRule.beneficiaryType,
      preferredProvider: rule.preferredProvider || existing?.preferredProvider || 'mpesa',
      commissionRuleId: rule.commissionRuleId || existing?.commissionRuleId || commissionRule.id,
      settlementMethod: rule.settlementMethod || existing?.settlementMethod || commissionRule.settlementMethod,
      isActive: rule.isActive !== undefined ? Boolean(rule.isActive) : (existing?.isActive ?? true),
      updatedAt: now,
      updatedBy: adminActor,
    };

    this.routingRules.set(id, next);

    this.auditHistory.unshift({
      id: `comm_audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleId: id,
      category: next.transactionType,
      action: 'UPDATE_ROUTING',
      previousPercent: commissionRule.percentage,
      newPercent: commissionRule.percentage,
      previousFlatFee: commissionRule.flatFee,
      newFlatFee: commissionRule.flatFee,
      updatedBy: adminActor,
      reason: `${reason} -> Beneficiary: ${next.beneficiaryName} (${next.beneficiaryType}), Method: ${next.settlementMethod}, Active: ${next.isActive}`,
      timestamp: now,
    });

    return next;
  }

  // ---- Beneficiary Registry & Verification ----
  getAllPropertyBeneficiaries(): PropertyBeneficiaryAccount[] {
    return Array.from(this.beneficiaries.values());
  }

  getBeneficiaryById(beneficiaryId?: string): PropertyBeneficiaryAccount | undefined {
    if (!beneficiaryId) return undefined;
    return this.beneficiaries.get(beneficiaryId);
  }

  getBeneficiaryForProperty(propertyId?: string): PropertyBeneficiaryAccount {
    if (propertyId) {
      const mappedId = this.propertyToBeneficiaryId.get(propertyId);
      if (mappedId && this.beneficiaries.has(mappedId)) {
        return this.beneficiaries.get(mappedId)!;
      }
      const directMatch = this.getAllPropertyBeneficiaries().find((b) => b.propertyId === propertyId);
      if (directMatch) return directMatch;
    }
    return this.beneficiaries.get('landlord_peter')!;
  }

  registerPropertyBeneficiary(
    account: Partial<PropertyBeneficiaryAccount> & { beneficiaryId: string; beneficiaryName: string; payoutAccount: string },
    adminActor: string = 'Finance Admin'
  ): PropertyBeneficiaryAccount {
    const existing = this.beneficiaries.get(account.beneficiaryId);
    const now = new Date().toISOString();

    // Critical Security Rule: Changing payout account details MUST trigger re-verification
    const payoutChanged = existing && existing.payoutAccount !== account.payoutAccount;
    const verificationStatus: VerificationStatus = payoutChanged
      ? 'REVERIFICATION_REQUIRED'
      : account.verificationStatus || existing?.verificationStatus || 'PENDING';
    const isVerified = verificationStatus === 'VERIFIED';

    const record: PropertyBeneficiaryAccount = {
      beneficiaryId: account.beneficiaryId,
      beneficiaryType: account.beneficiaryType || existing?.beneficiaryType || 'LANDLORD',
      beneficiaryName: account.beneficiaryName,
      propertyId: account.propertyId ?? existing?.propertyId,
      propertyTitle: account.propertyTitle ?? existing?.propertyTitle,
      agencyId: account.agencyId ?? existing?.agencyId,
      payoutAccount: account.payoutAccount,
      payoutChannel: account.payoutChannel || existing?.payoutChannel || 'BANK_TRANSFER',
      identityVerified: account.identityVerified ?? existing?.identityVerified ?? false,
      ownershipAuthorityVerified: account.ownershipAuthorityVerified ?? existing?.ownershipAuthorityVerified ?? false,
      payoutAccountVerified: payoutChanged ? false : (account.payoutAccountVerified ?? existing?.payoutAccountVerified ?? false),
      verificationStatus,
      isVerified,
      verifiedAt: isVerified ? (existing?.verifiedAt || now) : undefined,
      verifiedBy: isVerified ? (existing?.verifiedBy || adminActor) : undefined,
      accountChangedAt: payoutChanged ? now : existing?.accountChangedAt,
      verificationNotes: payoutChanged
        ? 'Payout destination modified — automatic re-verification required before settlement.'
        : account.verificationNotes || existing?.verificationNotes,
    };

    this.beneficiaries.set(record.beneficiaryId, record);
    if (record.propertyId) {
      this.propertyToBeneficiaryId.set(record.propertyId, record.beneficiaryId);
    }

    return record;
  }

  verifyBeneficiary(
    beneficiaryId: string,
    params: {
      verificationStatus: VerificationStatus;
      identityVerified?: boolean;
      ownershipAuthorityVerified?: boolean;
      payoutAccountVerified?: boolean;
      notes?: string;
    },
    adminActor: string = 'Finance Admin'
  ): PropertyBeneficiaryAccount {
    const existing = this.beneficiaries.get(beneficiaryId);
    if (!existing) {
      throw new Error(`Beneficiary '${beneficiaryId}' not found.`);
    }

    const now = new Date().toISOString();
    const isVerified = params.verificationStatus === 'VERIFIED';

    const updated: PropertyBeneficiaryAccount = {
      ...existing,
      identityVerified: params.identityVerified !== undefined ? params.identityVerified : isVerified,
      ownershipAuthorityVerified:
        params.ownershipAuthorityVerified !== undefined ? params.ownershipAuthorityVerified : isVerified,
      payoutAccountVerified:
        params.payoutAccountVerified !== undefined ? params.payoutAccountVerified : isVerified,
      verificationStatus: params.verificationStatus,
      isVerified,
      verifiedAt: isVerified ? now : undefined,
      verifiedBy: isVerified ? adminActor : undefined,
      verificationNotes: params.notes || existing.verificationNotes,
    };

    this.beneficiaries.set(beneficiaryId, updated);

    this.auditHistory.unshift({
      id: `comm_audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleId: beneficiaryId,
      category: 'BENEFICIARY_VERIFICATION',
      action: 'VERIFY_BENEFICIARY',
      previousPercent: 0,
      newPercent: 0,
      previousFlatFee: 0,
      newFlatFee: 0,
      updatedBy: adminActor,
      reason: `Beneficiary ${updated.beneficiaryName} verification set to ${updated.verificationStatus}${params.notes ? `: ${params.notes}` : ''}`,
      timestamp: now,
    });

    return updated;
  }

  assertBeneficiaryEligibleForSettlement(beneficiaryId: string, categoryOrPurpose: string): { eligible: boolean; reason?: string; beneficiary?: PropertyBeneficiaryAccount } {
    const beneficiary = this.beneficiaries.get(beneficiaryId);
    const cat = (categoryOrPurpose || '').toUpperCase();
    const requiresStrictVerification = RESTRICTED_SETTLEMENT_CATEGORIES.has(cat) ||
      cat === 'RENT_DISBURSEMENT' ||
      cat === 'AGENCY_SETTLEMENT' ||
      cat === 'PROPERTY_SALE_SETTLEMENT';

    if (!beneficiary) {
      if (requiresStrictVerification) {
        return {
          eligible: false,
          reason: `Beneficiary '${beneficiaryId}' is not registered or verified for ${cat} settlements.`,
        };
      }
      return { eligible: true };
    }

    if (beneficiary.beneficiaryType === 'PLATFORM') {
      return { eligible: true, beneficiary };
    }

    if (requiresStrictVerification && beneficiary.verificationStatus !== 'VERIFIED') {
      return {
        eligible: false,
        beneficiary,
        reason: `Settlement blocked: Beneficiary '${beneficiary.beneficiaryName}' status is ${beneficiary.verificationStatus}. Identity, property authority, and payout account verification required.`,
      };
    }

    return { eligible: true, beneficiary };
  }

  // ---- Commission Rule Creation & Versioning ----
  createRule(
    input: Partial<CommissionRule> & { category: CommissionCategory; ruleName: string },
    adminActor: string = 'Finance Admin',
    reason: string = 'Created custom commission rule'
  ): CommissionRule {
    const now = new Date().toISOString();
    const id = input.id || `rule_${input.category.toLowerCase()}_${Date.now()}`;
    const baseRule = this.getRule(input.category);

    const rule: CommissionRule = {
      id,
      category: input.category,
      ruleName: input.ruleName,
      label: input.label || input.ruleName,
      calculationMethod: input.calculationMethod || 'PERCENTAGE',
      percentage: Math.max(0, Math.min(100, Number(input.percentage ?? 0))),
      flatFee: Math.max(0, Number(input.flatFee ?? 0)),
      tiers: input.tiers,
      minCommission: input.minCommission !== undefined ? input.minCommission : null,
      maxCommission: input.maxCommission !== undefined ? input.maxCommission : null,
      currency: input.currency || 'KES',
      commissionPayer: input.commissionPayer || baseRule.commissionPayer || 'BENEFICIARY',
      processingFeePercent: Math.max(0, Math.min(20, Number(input.processingFeePercent ?? 0))),
      beneficiaryType: input.beneficiaryType || baseRule.beneficiaryType,
      settlementMethod: input.settlementMethod || baseRule.settlementMethod,
      effectiveStartDate: input.effectiveStartDate || now,
      effectiveEndDate: input.effectiveEndDate ?? null,
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      exemptionConditions: input.exemptionConditions || [],
      allowProtectedDepositDeduction: Boolean(input.allowProtectedDepositDeduction),
      propertyType: input.propertyType,
      agencyId: input.agencyId,
      hostId: input.hostId,
      version: 1,
      description: input.description || `${input.ruleName} custom rule`,
      updatedAt: now,
      updatedBy: adminActor,
    };

    this.rules.set(id, rule);
    if (!rule.propertyType && !rule.agencyId && !rule.hostId) {
      this.categoryDefaultRuleId.set(rule.category, id);
    }

    this.auditHistory.unshift({
      id: `comm_audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleId: id,
      category: rule.category,
      action: 'CREATE_RULE',
      previousPercent: 0,
      newPercent: rule.percentage,
      previousFlatFee: 0,
      newFlatFee: rule.flatFee,
      newMethod: rule.calculationMethod,
      previousVersion: 0,
      newVersion: 1,
      updatedBy: adminActor,
      reason,
      timestamp: now,
    });

    return rule;
  }

  /**
   * Admin-only rule update. Increments rule version; historical records retain their immutable snapshot.
   */
  updateRule(
    categoryOrRuleId: CommissionCategory | string,
    updates: {
      ruleName?: string;
      calculationMethod?: CommissionCalculationMethod;
      percentage?: number;
      flatFee?: number;
      tiers?: CommissionTier[];
      minCommission?: number | null;
      maxCommission?: number | null;
      currency?: string;
      commissionPayer?: CommissionPayer;
      beneficiaryType?: BeneficiaryType;
      settlementMethod?: SettlementMethod;
      effectiveStartDate?: string;
      effectiveEndDate?: string | null;
      processingFeePercent?: number;
      isActive?: boolean;
      exemptionConditions?: string[];
      allowProtectedDepositDeduction?: boolean;
      propertyType?: string;
      agencyId?: string;
      hostId?: string;
      description?: string;
    },
    adminActor: string = 'Finance Admin',
    reason: string = 'Platform commission adjustment'
  ): CommissionRule {
    let existing = this.rules.get(categoryOrRuleId);
    if (!existing) {
      const mappedId = this.categoryDefaultRuleId.get(String(categoryOrRuleId).toUpperCase() as CommissionCategory);
      if (mappedId) existing = this.rules.get(mappedId);
    }
    if (!existing) {
      throw new Error(`Commission category or rule '${categoryOrRuleId}' does not exist.`);
    }

    const nextMethod = updates.calculationMethod || existing.calculationMethod;
    const nextPercent =
      nextMethod === 'EXEMPT'
        ? 0
        : updates.percentage !== undefined
        ? Math.max(0, Math.min(100, Number(updates.percentage)))
        : existing.percentage;
    const nextFlatFee =
      nextMethod === 'EXEMPT'
        ? 0
        : updates.flatFee !== undefined
        ? Math.max(0, Number(updates.flatFee))
        : existing.flatFee;
    const nextProcPercent =
      updates.processingFeePercent !== undefined
        ? Math.max(0, Math.min(20, Number(updates.processingFeePercent)))
        : existing.processingFeePercent;
    const nextVersion = existing.version + 1;
    const now = new Date().toISOString();

    this.auditHistory.unshift({
      id: `comm_audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleId: existing.id,
      category: existing.category,
      action: 'UPDATE_RULE',
      previousPercent: existing.percentage,
      newPercent: nextPercent,
      previousFlatFee: existing.flatFee,
      newFlatFee: nextFlatFee,
      previousMethod: existing.calculationMethod,
      newMethod: nextMethod,
      previousVersion: existing.version,
      newVersion: nextVersion,
      updatedBy: adminActor,
      reason,
      timestamp: now,
    });

    const updated: CommissionRule = {
      ...existing,
      ruleName: updates.ruleName || existing.ruleName,
      calculationMethod: nextMethod,
      percentage: nextPercent,
      flatFee: nextFlatFee,
      tiers: updates.tiers !== undefined ? updates.tiers : existing.tiers,
      minCommission: updates.minCommission !== undefined ? updates.minCommission : existing.minCommission,
      maxCommission: updates.maxCommission !== undefined ? updates.maxCommission : existing.maxCommission,
      currency: updates.currency || existing.currency,
      commissionPayer: updates.commissionPayer || existing.commissionPayer,
      beneficiaryType: updates.beneficiaryType || existing.beneficiaryType,
      settlementMethod: updates.settlementMethod || existing.settlementMethod,
      effectiveStartDate: updates.effectiveStartDate || existing.effectiveStartDate,
      effectiveEndDate: updates.effectiveEndDate !== undefined ? updates.effectiveEndDate : existing.effectiveEndDate,
      processingFeePercent: nextProcPercent,
      isActive: updates.isActive !== undefined ? Boolean(updates.isActive) : existing.isActive,
      exemptionConditions: updates.exemptionConditions !== undefined ? updates.exemptionConditions : existing.exemptionConditions,
      allowProtectedDepositDeduction:
        updates.allowProtectedDepositDeduction !== undefined
          ? Boolean(updates.allowProtectedDepositDeduction)
          : existing.allowProtectedDepositDeduction,
      propertyType: updates.propertyType !== undefined ? updates.propertyType : existing.propertyType,
      agencyId: updates.agencyId !== undefined ? updates.agencyId : existing.agencyId,
      hostId: updates.hostId !== undefined ? updates.hostId : existing.hostId,
      version: nextVersion,
      description: updates.description || existing.description,
      updatedAt: now,
      updatedBy: adminActor,
    };

    this.rules.set(existing.id, updated);
    return updated;
  }

  /**
   * Computes authoritative backend split and beneficiary routing at payment time.
   * Rules enforced:
   * - Calculated strictly on the backend.
   * - Records exact ruleId & version onto transaction snapshot.
   * - Supports PERCENTAGE, FIXED, PERCENTAGE_PLUS_FIXED, TIERED, and EXEMPT.
   * - Protected Security Deposits are never deducted unless explicitly authorized.
   * - Never deducts commission twice.
   */
  calculateBreakdown(params: {
    purpose: string;
    amount: number;
    propertyId?: string;
    propertyType?: string;
    agencyId?: string;
    customerId?: string;
    hostId?: string;
    hostName?: string;
    beneficiaryId?: string;
    beneficiaryType?: BeneficiaryType;
    beneficiaryName?: string;
    provider?: string;
  }): CommissionCalculationSnapshot {
    const grossAmount = Math.max(0, Number(params.amount || 0));
    const rawCat = (params.purpose || 'RENT').toUpperCase();
    const category = (rawCat === 'SECURITY_DEPOSIT' ? 'DEPOSIT' : rawCat) as CommissionCategory;
    const routingRule = this.getRoutingRuleForPurpose(category);

    const rule =
      (routingRule?.commissionRuleId && this.rules.get(routingRule.commissionRuleId)) ||
      this.getRule(category, {
        propertyType: params.propertyType,
        agencyId: params.agencyId,
        hostId: params.hostId,
      });

    const nowMs = Date.now();
    const isWithinEffectiveDates =
      (!rule.effectiveStartDate || new Date(rule.effectiveStartDate).getTime() <= nowMs) &&
      (!rule.effectiveEndDate || new Date(rule.effectiveEndDate).getTime() >= nowMs);

    const isDepositProtected = category === 'DEPOSIT' && !rule.allowProtectedDepositDeduction;
    const isRuleApplicable = rule.isActive && isWithinEffectiveDates && !isDepositProtected;

    let effectivePercent = 0;
    let effectiveFlat = 0;
    let platformCommission = 0;

    if (isRuleApplicable) {
      switch (rule.calculationMethod) {
        case 'EXEMPT': {
          platformCommission = 0;
          effectivePercent = 0;
          effectiveFlat = 0;
          break;
        }
        case 'FIXED': {
          effectiveFlat = rule.flatFee;
          platformCommission = Math.round(effectiveFlat);
          break;
        }
        case 'PERCENTAGE_PLUS_FIXED': {
          effectivePercent = rule.percentage;
          effectiveFlat = rule.flatFee;
          platformCommission = Math.round((grossAmount * effectivePercent) / 100 + effectiveFlat);
          break;
        }
        case 'TIERED': {
          const tiers = rule.tiers || [];
          const matchedTier =
            tiers.find(
              (t) => grossAmount >= t.minAmount && (t.maxAmount === null || grossAmount <= t.maxAmount)
            ) || tiers[tiers.length - 1];
          effectivePercent = matchedTier ? matchedTier.percentage : rule.percentage;
          effectiveFlat = matchedTier?.fixedAmount || 0;
          platformCommission = Math.round((grossAmount * effectivePercent) / 100 + effectiveFlat);
          break;
        }
        case 'PERCENTAGE':
        default: {
          effectivePercent = rule.percentage;
          effectiveFlat = 0;
          platformCommission = Math.round((grossAmount * effectivePercent) / 100);
          break;
        }
      }

      if (rule.minCommission !== null && rule.minCommission !== undefined && platformCommission > 0) {
        platformCommission = Math.max(rule.minCommission, platformCommission);
      }
      if (rule.maxCommission !== null && rule.maxCommission !== undefined) {
        platformCommission = Math.min(rule.maxCommission, platformCommission);
      }
      if (platformCommission > grossAmount) {
        platformCommission = grossAmount;
      }
    }

    // Disclosed customer gateway processing fee estimate (transparent, separate from platform commission)
    const providerFeeRate =
      rule.processingFeePercent > 0
        ? rule.processingFeePercent
        : params.provider === 'paystack'
        ? 2.9
        : params.provider === 'dpopay'
        ? 3.5
        : params.provider === 'payhero'
        ? 1.5
        : params.provider === 'mpesa'
        ? 1.5
        : 0;
    const processingFee =
      rule.processingFeePercent > 0
        ? Math.round((grossAmount * rule.processingFeePercent) / 100)
        : 0;
    const disclosedCustomerFee =
      category === 'REFUND' || category === 'REIMBURSEMENT' || category === 'HOST_PAYOUT'
        ? 0
        : (params.provider === 'mpesa' || params.provider === 'payhero') && grossAmount > 0
        ? Math.max(15, Math.round((grossAmount * 1.5) / 100))
        : Math.round((grossAmount * providerFeeRate) / 100);

    const netBeneficiaryAmount = Math.max(0, grossAmount - platformCommission - processingFee);

    // Beneficiary resolution (from explicit params -> routing rule -> property registry)
    let beneficiaryType: BeneficiaryType =
      params.beneficiaryType || routingRule?.beneficiaryType || rule.beneficiaryType;
    let beneficiaryId = params.beneficiaryId || 'platform_roomee';
    let beneficiaryName = params.beneficiaryName || 'Roomee Platform Revenue';
    let beneficiaryAccount = 'MPESA-PAYBILL-ROOMEESCROW';
    let beneficiaryVerified = true;
    let beneficiaryVerificationStatus: VerificationStatus = 'VERIFIED';
    let settlementStatus: CommissionCalculationSnapshot['settlementStatus'] = 'PLATFORM_DIRECT';
    const settlementMethod: SettlementMethod = routingRule?.settlementMethod || rule.settlementMethod;

    if (beneficiaryType === 'LANDLORD') {
      const propBen =
        (params.beneficiaryId && this.beneficiaries.get(params.beneficiaryId)) ||
        this.getBeneficiaryForProperty(params.propertyId);
      if (params.customerId && propBen.beneficiaryId === params.customerId) {
        throw new Error('Invalid recipient routing: payer cannot receive landlord rent settlement as self-beneficiary.');
      }
      beneficiaryId = propBen.beneficiaryId;
      beneficiaryName = params.beneficiaryName || propBen.beneficiaryName;
      beneficiaryAccount = propBen.payoutAccount;
      beneficiaryVerified = propBen.isVerified;
      beneficiaryVerificationStatus = propBen.verificationStatus;
      settlementStatus =
        category === 'DEPOSIT' || category === 'PROPERTY_SALE' ? 'ESCROW_HELD' : 'PENDING_SETTLEMENT';
    } else if (beneficiaryType === 'HOST') {
      const hostBen = this.beneficiaries.get(params.hostId || params.beneficiaryId || 'host_james');
      beneficiaryId = params.hostId || hostBen?.beneficiaryId || 'host_james';
      beneficiaryName = params.hostName || hostBen?.beneficiaryName || 'James Kariuki (Verified Host)';
      beneficiaryAccount = hostBen?.payoutAccount || '+254712987654';
      beneficiaryVerified = hostBen ? hostBen.isVerified : true;
      beneficiaryVerificationStatus = hostBen?.verificationStatus || 'VERIFIED';
      settlementStatus = 'PENDING_SETTLEMENT';
    } else if (beneficiaryType === 'AGENCY') {
      const agencyBen =
        this.beneficiaries.get(params.beneficiaryId || params.agencyId || 'agt_sarah_prime') ||
        this.beneficiaries.get('agt_sarah_prime')!;
      beneficiaryId = agencyBen.beneficiaryId;
      beneficiaryName = params.beneficiaryName || agencyBen.beneficiaryName;
      beneficiaryAccount = agencyBen.payoutAccount;
      beneficiaryVerified = agencyBen.isVerified;
      beneficiaryVerificationStatus = agencyBen.verificationStatus;
      settlementStatus = 'PENDING_SETTLEMENT';
    } else if (beneficiaryType === 'HUNTER') {
      beneficiaryId = params.beneficiaryId || params.customerId || 'user_mohammed';
      beneficiaryName = params.beneficiaryName || 'Hunter Beneficiary';
      beneficiaryAccount = 'ORIGINAL_PAYMENT_RAIL';
      beneficiaryVerified = true;
      beneficiaryVerificationStatus = 'VERIFIED';
      settlementStatus = 'PENDING_SETTLEMENT';
    }

    return {
      category,
      ruleId: rule.id,
      ruleName: rule.ruleName,
      ruleVersion: rule.version,
      calculationMethod: isDepositProtected ? 'EXEMPT' : rule.calculationMethod,
      commissionPayer: rule.commissionPayer,
      grossAmount,
      commissionRatePercent: effectivePercent,
      flatFeeApplied: effectiveFlat,
      platformCommission,
      processingFee,
      disclosedCustomerFee,
      netBeneficiaryAmount,
      beneficiaryId,
      beneficiaryType,
      beneficiaryName,
      beneficiaryAccount,
      beneficiaryVerified,
      beneficiaryVerificationStatus,
      settlementMethod,
      settlementStatus,
      ruleSnapshotAt: new Date().toISOString(),
      doubleDeductionProtected: true,
    };
  }
}

export const CommissionEngine = new CommissionEngineStore();
export const commissionEngine = CommissionEngine;

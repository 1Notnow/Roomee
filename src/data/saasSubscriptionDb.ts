/**
 * Roomee SaaS Subscription Engine & Configurable Commercial Pricing Catalog
 * 
 * Centralized, observable store for all SaaS subscription plans, feature entitlements,
 * property limits, commercial pricing, and subscriber management.
 * 
 * Core Architectural Requirement:
 * - DO NOT hard-code commercial prices deeply into application logic.
 * - Create configurable subscription plans from Admin.
 * 
 * Default Seed Plans:
 * 1. FREE: 1 active property, Basic analytics
 * 2. STARTER: Up to 10 properties, Vacancy management, Viewing management, Basic analytics
 * 3. PRO: Up to 50 properties, Multiple hosts, Advanced analytics, Lead management, Priority tools
 * 4. AGENCY: Large portfolio, Team accounts, CRM, Advanced reporting, Multiple agents
 * 5. ENTERPRISE: Custom limits, Property developers, Large property managers, Custom permissions
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';

export type PlanSlug = 'FREE' | 'STARTER' | 'PRO' | 'AGENCY' | 'ENTERPRISE' | string;

export type BillingCycle = 'MONTHLY' | 'ANNUAL' | 'CUSTOM_TERMS';

export type SubscriberStatus = 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELLED' | 'CUSTOM_NEGOTIATION';

export interface PlanLimitsConfig {
  maxActiveProperties: number; // e.g. 1, 10, 50, 250, -1 for unlimited
  maxHosts: number; // e.g. 1, 2, 10, 25, -1
  maxAgents: number; // e.g. 0, 1, 3, 15, -1
  maxTeamMembers: number; // e.g. 1, 2, 5, 20, -1
  storageGb?: number;
  apiRequestsPerDay?: number;
}

export interface PlanFeatureMatrix {
  // Free / Starter features
  hasVacancyManagement: boolean;
  hasViewingManagement: boolean;
  hasBasicAnalytics: boolean;
  
  // Pro features
  hasMultipleHosts: boolean;
  hasAdvancedAnalytics: boolean;
  hasLeadManagement: boolean;
  hasPriorityTools: boolean;
  
  // Agency features
  hasTeamAccounts: boolean;
  hasCrm: boolean;
  hasAdvancedReporting: boolean;
  hasMultipleAgents: boolean;
  
  // Enterprise features
  hasCustomLimits: boolean;
  hasCustomPermissions: boolean;
  hasDedicatedAccountManager: boolean;
  hasSlaGuarantee: boolean;
  hasCustomApiAccess: boolean;
}

export interface SubscriptionPlanConfig {
  id: string; // e.g. 'plan_free', 'plan_starter', etc.
  slug: PlanSlug;
  name: string;
  tagline: string;
  targetAudience: string;
  
  // Commercial Pricing (Configurable from Admin - NOT hardcoded in logic)
  pricing: {
    monthlyKsh: number;
    annualKsh: number; // typically ~20% discount
    currency: 'KSh' | 'USD';
    isCustomQuote: boolean; // e.g. true for Enterprise
    setupFeeKsh?: number;
    discountPercentageAnnual: number;
  };

  // Portfolio Limits (Configurable from Admin)
  limits: PlanLimitsConfig;

  // Granular Feature Entitlements
  features: PlanFeatureMatrix;

  // Display Highlights
  featureHighlights: string[];
  
  // UI Badges & Status
  badgeText?: string;
  isPopular?: boolean;
  isRecommended?: boolean;
  status: 'ACTIVE' | 'ARCHIVED' | 'DRAFT';
  updatedAt: string;
  updatedBy: string;
}

export interface SubscriberRecord {
  id: string; // e.g. 'SUB-101'
  subscriberName: string;
  companyName: string;
  subscriberType: 'LANDLORD' | 'AGENCY' | 'DEVELOPER';
  contactEmail: string;
  contactPhone: string;
  
  // Plan linkage
  planId: string;
  planSlug: PlanSlug;
  billingCycle: BillingCycle;
  currentFeeKsh: number; // actual billed rate per period
  
  // Property and portfolio utilization
  activePropertiesCount: number;
  propertyAllowance: number; // -1 for unlimited
  
  // Lifecycle
  status: SubscriberStatus;
  startDate: string;
  renewalDate: string;
  autoRenew: boolean;
  notes: string;
  
  // Optional custom tenant-level overrides (e.g. for enterprise developers)
  customOverrides?: {
    customPriceKsh?: number;
    customPropertyLimit?: number;
    customPermissionsGranted?: string[];
  };
}

export interface SubscriptionAuditLog {
  id: string;
  timestamp: string;
  adminName: string;
  action:
    | 'PLAN_PRICE_UPDATED'
    | 'PLAN_LIMIT_UPDATED'
    | 'PLAN_CREATED'
    | 'PLAN_ARCHIVED'
    | 'PLAN_FEATURE_TOGGLED'
    | 'SUBSCRIBER_PLAN_ASSIGNED'
    | 'SUBSCRIBER_CUSTOM_OVERRIDE';
  targetPlanOrSubscriber: string;
  reason: string;
  previousValue?: string;
  newValue?: string;
}

// ----------------------------------------------------------------------------
// INITIAL SEED PLANS (Completely Configurable & Editable)
// ----------------------------------------------------------------------------

const INITIAL_PLANS: SubscriptionPlanConfig[] = [
  // 1. FREE PLAN
  {
    id: 'plan_free',
    slug: 'FREE',
    name: 'Free',
    tagline: 'Ideal for individual landlords getting started with their first unit',
    targetAudience: 'Single-unit landlords & room rentals',
    pricing: {
      monthlyKsh: 0,
      annualKsh: 0,
      currency: 'KSh',
      isCustomQuote: false,
      discountPercentageAnnual: 0,
    },
    limits: {
      maxActiveProperties: 1, // 1 active property
      maxHosts: 1,
      maxAgents: 0,
      maxTeamMembers: 1,
      storageGb: 1,
      apiRequestsPerDay: 100,
    },
    features: {
      hasVacancyManagement: false,
      hasViewingManagement: false,
      hasBasicAnalytics: true, // Basic analytics
      hasMultipleHosts: false,
      hasAdvancedAnalytics: false,
      hasLeadManagement: false,
      hasPriorityTools: false,
      hasTeamAccounts: false,
      hasCrm: false,
      hasAdvancedReporting: false,
      hasMultipleAgents: false,
      hasCustomLimits: false,
      hasCustomPermissions: false,
      hasDedicatedAccountManager: false,
      hasSlaGuarantee: false,
      hasCustomApiAccess: false,
    },
    featureHighlights: [
      '1 active property listing',
      'Basic listing analytics & impression counts',
      'Standard hunter chat messaging',
      'M-Pesa escrow protection for viewing fees',
      'Community trust badges',
    ],
    badgeText: 'Free Forever',
    isPopular: false,
    status: 'ACTIVE',
    updatedAt: '2026-10-24 10:00 AM',
    updatedBy: 'Alex Otieno (Admin Ops)',
  },

  // 2. STARTER PLAN
  {
    id: 'plan_starter',
    slug: 'STARTER',
    name: 'Starter',
    tagline: 'Growing residential landlords managing small apartment blocks or multi-units',
    targetAudience: 'Emerging landlords (2 to 10 units)',
    pricing: {
      monthlyKsh: 2500,
      annualKsh: 24000, // 20% savings
      currency: 'KSh',
      isCustomQuote: false,
      discountPercentageAnnual: 20,
    },
    limits: {
      maxActiveProperties: 10, // Up to 10 properties
      maxHosts: 2,
      maxAgents: 1,
      maxTeamMembers: 2,
      storageGb: 5,
      apiRequestsPerDay: 500,
    },
    features: {
      hasVacancyManagement: true, // Vacancy management
      hasViewingManagement: true, // Viewing management
      hasBasicAnalytics: true, // Basic analytics
      hasMultipleHosts: false,
      hasAdvancedAnalytics: false,
      hasLeadManagement: false,
      hasPriorityTools: false,
      hasTeamAccounts: false,
      hasCrm: false,
      hasAdvancedReporting: false,
      hasMultipleAgents: false,
      hasCustomLimits: false,
      hasCustomPermissions: false,
      hasDedicatedAccountManager: false,
      hasSlaGuarantee: false,
      hasCustomApiAccess: false,
    },
    featureHighlights: [
      'Up to 10 active properties',
      'Real-time vacancy control & freshness badges',
      'On-demand View Now scheduling & slot management',
      'Basic conversion analytics & daily tour logs',
      'Automated tenant holding deposit escrow',
      'Single caretaker dispatch authorization',
    ],
    badgeText: 'Great for Growth',
    isPopular: false,
    status: 'ACTIVE',
    updatedAt: '2026-10-24 10:00 AM',
    updatedBy: 'Alex Otieno (Admin Ops)',
  },

  // 3. PRO PLAN
  {
    id: 'plan_pro',
    slug: 'PRO',
    name: 'Pro',
    tagline: 'Comprehensive suite for professional landlords, caretakers, and property managers',
    targetAudience: 'Professional landlords & medium estates (up to 50 units)',
    pricing: {
      monthlyKsh: 7500,
      annualKsh: 72000, // 20% savings
      currency: 'KSh',
      isCustomQuote: false,
      discountPercentageAnnual: 20,
    },
    limits: {
      maxActiveProperties: 50, // Up to 50 properties
      maxHosts: 8, // Multiple hosts
      maxAgents: 3,
      maxTeamMembers: 6,
      storageGb: 25,
      apiRequestsPerDay: 2500,
    },
    features: {
      hasVacancyManagement: true,
      hasViewingManagement: true,
      hasBasicAnalytics: true,
      hasMultipleHosts: true, // Multiple hosts
      hasAdvancedAnalytics: true, // Advanced analytics
      hasLeadManagement: true, // Lead management
      hasPriorityTools: true, // Priority tools
      hasTeamAccounts: false,
      hasCrm: false,
      hasAdvancedReporting: false,
      hasMultipleAgents: false,
      hasCustomLimits: false,
      hasCustomPermissions: false,
      hasDedicatedAccountManager: false,
      hasSlaGuarantee: false,
      hasCustomApiAccess: false,
    },
    featureHighlights: [
      'Up to 50 active properties & multi-unit buildings',
      'Multiple accredited host dispatches & caretaker delegation',
      'Advanced funnel analytics, drop-off analysis & heatmaps',
      'Hunter lead management & automated follow-ups',
      'Priority tools: Instant Smart Lock bypass & priority triage',
      'Bulk unit vacancy updates & automated tenancy renewals',
    ],
    badgeText: 'Most Popular',
    isPopular: true,
    isRecommended: true,
    status: 'ACTIVE',
    updatedAt: '2026-10-24 10:00 AM',
    updatedBy: 'Alex Otieno (Admin Ops)',
  },

  // 4. AGENCY PLAN
  {
    id: 'plan_agency',
    slug: 'AGENCY',
    name: 'Agency',
    tagline: 'Full operational platform for real estate agencies, brokerages, and leasing teams',
    targetAudience: 'Commercial agencies, property firms & brokerages',
    pricing: {
      monthlyKsh: 24000,
      annualKsh: 230000, // 20% savings
      currency: 'KSh',
      isCustomQuote: false,
      discountPercentageAnnual: 20,
    },
    limits: {
      maxActiveProperties: 250, // Large portfolio
      maxHosts: 30,
      maxAgents: 20, // Multiple agents
      maxTeamMembers: 25, // Team accounts
      storageGb: 100,
      apiRequestsPerDay: 10000,
    },
    features: {
      hasVacancyManagement: true,
      hasViewingManagement: true,
      hasBasicAnalytics: true,
      hasMultipleHosts: true,
      hasAdvancedAnalytics: true,
      hasLeadManagement: true,
      hasPriorityTools: true,
      hasTeamAccounts: true, // Team accounts
      hasCrm: true, // CRM
      hasAdvancedReporting: true, // Advanced reporting
      hasMultipleAgents: true, // Multiple agents
      hasCustomLimits: false,
      hasCustomPermissions: false,
      hasDedicatedAccountManager: true,
      hasSlaGuarantee: false,
      hasCustomApiAccess: false,
    },
    featureHighlights: [
      'Large portfolio allowance (250+ units)',
      'Multi-agent accounts with individual performance metrics',
      'Integrated real estate CRM with pipeline staging',
      'Advanced reporting: custom CSV/PDF export & revenue forecasts',
      'Team accounts with role-based viewing dispatch permissions',
      'Agency co-branding & verified broker badge on all listings',
    ],
    badgeText: 'Best for Agencies',
    isPopular: false,
    status: 'ACTIVE',
    updatedAt: '2026-10-24 10:00 AM',
    updatedBy: 'Alex Otieno (Admin Ops)',
  },

  // 5. ENTERPRISE PLAN
  {
    id: 'plan_enterprise',
    slug: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'Bespoke infrastructure for institutional property developers and nationwide portfolios',
    targetAudience: 'Property developers & institutional fund managers',
    pricing: {
      monthlyKsh: 65000, // Baseline negotiable quote
      annualKsh: 650000,
      currency: 'KSh',
      isCustomQuote: true, // Custom limits & quotes
      discountPercentageAnnual: 17,
    },
    limits: {
      maxActiveProperties: -1, // Custom limits (unlimited)
      maxHosts: -1,
      maxAgents: -1,
      maxTeamMembers: -1,
      storageGb: 1000,
      apiRequestsPerDay: 100000,
    },
    features: {
      hasVacancyManagement: true,
      hasViewingManagement: true,
      hasBasicAnalytics: true,
      hasMultipleHosts: true,
      hasAdvancedAnalytics: true,
      hasLeadManagement: true,
      hasPriorityTools: true,
      hasTeamAccounts: true,
      hasCrm: true,
      hasAdvancedReporting: true,
      hasMultipleAgents: true,
      hasCustomLimits: true, // Custom limits
      hasCustomPermissions: true, // Custom permissions
      hasDedicatedAccountManager: true,
      hasSlaGuarantee: true,
      hasCustomApiAccess: true,
    },
    featureHighlights: [
      'Unlimited / custom portfolio capacity for new developments',
      'Dedicated infrastructure for property developers & fund managers',
      'Granular custom permissions & enterprise audit trails',
      'Custom ERP/PropTech API integrations & webhook pipes',
      'Dedicated Roomee Account Director & on-site staff onboarding',
      'Contractual 99.9% viewing dispatch SLA & custom legal terms',
    ],
    badgeText: 'Custom Architecture',
    isPopular: false,
    status: 'ACTIVE',
    updatedAt: '2026-10-24 10:00 AM',
    updatedBy: 'Alex Otieno (Admin Ops)',
  },
];

// ----------------------------------------------------------------------------
// INITIAL SEED SUBSCRIBERS
// ----------------------------------------------------------------------------

const INITIAL_SUBSCRIBERS: SubscriberRecord[] = [
  {
    id: 'SUB-101',
    subscriberName: 'Prime Homes Kenya',
    companyName: 'Prime Homes Kenya Ltd',
    subscriberType: 'AGENCY',
    contactEmail: 'accounts@primehomes.co.ke',
    contactPhone: '+254 722 512 890',
    planId: 'plan_agency',
    planSlug: 'AGENCY',
    billingCycle: 'MONTHLY',
    currentFeeKsh: 24000,
    activePropertiesCount: 84,
    propertyAllowance: 250,
    status: 'ACTIVE',
    startDate: 'March 15, 2025',
    renewalDate: 'March 15, 2026',
    autoRenew: true,
    notes: 'Primary agency partner in Westlands and Parklands corridor.',
  },
  {
    id: 'SUB-102',
    subscriberName: 'Knight Frank Nairobi',
    companyName: 'Knight Frank Kenya',
    subscriberType: 'AGENCY',
    contactEmail: 'leasing.nairobi@knightfrank.co.ke',
    contactPhone: '+254 734 921 102',
    planId: 'plan_agency',
    planSlug: 'AGENCY',
    billingCycle: 'ANNUAL',
    currentFeeKsh: 230000, // Annual rate
    activePropertiesCount: 140,
    propertyAllowance: 250,
    status: 'ACTIVE',
    startDate: 'March 28, 2025',
    renewalDate: 'March 28, 2026',
    autoRenew: true,
    notes: 'Premium agency managing luxury high-rises and commercial complexes.',
  },
  {
    id: 'SUB-103',
    subscriberName: 'Ahmed Properties Ltd',
    companyName: 'Ahmed Properties Holdings',
    subscriberType: 'LANDLORD',
    contactEmail: 'mgmt@ahmedproperties.co.ke',
    contactPhone: '+254 720 110 445',
    planId: 'plan_pro',
    planSlug: 'PRO',
    billingCycle: 'MONTHLY',
    currentFeeKsh: 7500,
    activePropertiesCount: 8,
    propertyAllowance: 50,
    status: 'ACTIVE',
    startDate: 'Jan 10, 2026',
    renewalDate: 'March 10, 2026',
    autoRenew: true,
    notes: 'Multi-property landlord managing Sunrise Apartments and Al-Noor Residency.',
  },
  {
    id: 'SUB-104',
    subscriberName: 'Samuel Gathii',
    companyName: 'Zenith Kileleshwa Group',
    subscriberType: 'LANDLORD',
    contactEmail: 'samuel.gathii@zenithrealty.co.ke',
    contactPhone: '+254 711 320 891',
    planId: 'plan_starter',
    planSlug: 'STARTER',
    billingCycle: 'MONTHLY',
    currentFeeKsh: 2500,
    activePropertiesCount: 3,
    propertyAllowance: 10,
    status: 'ACTIVE',
    startDate: 'Feb 05, 2026',
    renewalDate: 'March 05, 2026',
    autoRenew: true,
    notes: 'Landlord adding newly completed 3rd floor units at Zenith Kileleshwa.',
  },
  {
    id: 'SUB-105',
    subscriberName: 'Centum Real Estate (Two Rivers)',
    companyName: 'Centum RE Developments',
    subscriberType: 'DEVELOPER',
    contactEmail: 'invest@centumre.co.ke',
    contactPhone: '+254 700 889 000',
    planId: 'plan_enterprise',
    planSlug: 'ENTERPRISE',
    billingCycle: 'ANNUAL',
    currentFeeKsh: 650000,
    activePropertiesCount: 320,
    propertyAllowance: -1, // Unlimited
    status: 'ACTIVE',
    startDate: 'Jan 01, 2026',
    renewalDate: 'Dec 31, 2026',
    autoRenew: true,
    notes: 'Institutional developer with custom building management ERP integration.',
    customOverrides: {
      customPriceKsh: 650000,
      customPropertyLimit: -1,
      customPermissionsGranted: ['BULK_SMARTLOCK_KEY_INJECTION', 'DIRECT_PAYOUT_PESALINK_BYPASS'],
    },
  },
  {
    id: 'SUB-106',
    subscriberName: 'Mama Lucy Wanjohi',
    companyName: 'Wanjohi Family Estate',
    subscriberType: 'LANDLORD',
    contactEmail: 'lucy.w@gmail.com',
    contactPhone: '+254 712 990 123',
    planId: 'plan_free',
    planSlug: 'FREE',
    billingCycle: 'MONTHLY',
    currentFeeKsh: 0,
    activePropertiesCount: 1,
    propertyAllowance: 1,
    status: 'ACTIVE',
    startDate: 'Feb 12, 2026',
    renewalDate: 'March 12, 2026',
    autoRenew: true,
    notes: 'Free single-bedsitter account in Ngara.',
  },
];

// ----------------------------------------------------------------------------
// INITIAL AUDIT LOGS
// ----------------------------------------------------------------------------

const INITIAL_AUDIT_LOGS: SubscriptionAuditLog[] = [
  {
    id: 'AUD-SUB-01',
    timestamp: 'Today, 11:20 AM',
    adminName: 'Alex Otieno (Admin Ops)',
    action: 'PLAN_PRICE_UPDATED',
    targetPlanOrSubscriber: 'plan_pro (Pro Tier)',
    reason: 'Aligned annual promotional discount to 20% for early adopter landlords.',
    previousValue: 'Annual: KSh 76,500',
    newValue: 'Annual: KSh 72,000',
  },
  {
    id: 'AUD-SUB-02',
    timestamp: 'Yesterday, 04:30 PM',
    adminName: 'Alex Otieno (Admin Ops)',
    action: 'SUBSCRIBER_CUSTOM_OVERRIDE',
    targetPlanOrSubscriber: 'SUB-105 (Centum Real Estate)',
    reason: 'Approved developer multi-phase unit rollout with unlimited unit allowance.',
    previousValue: 'Limits: Standard 250 units',
    newValue: 'Limits: Unlimited (-1) custom developer capacity',
  },
];

// ----------------------------------------------------------------------------
// REACTIVE SAAS SUBSCRIPTION STORE
// ----------------------------------------------------------------------------

class SaaSSubscriptionEngine {
  private plans: SubscriptionPlanConfig[] = [...INITIAL_PLANS];
  private subscribers: SubscriberRecord[] = [...INITIAL_SUBSCRIBERS];
  private auditLogs: SubscriptionAuditLog[] = [...INITIAL_AUDIT_LOGS];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  // --------------------------------------------------------------------------
  // Plan Catalog Queries (Dynamic - No Hard-Coded Prices)
  // --------------------------------------------------------------------------

  public getAllPlans(): SubscriptionPlanConfig[] {
    return [...this.plans];
  }

  public getActivePlans(): SubscriptionPlanConfig[] {
    return this.plans.filter((p) => p.status === 'ACTIVE');
  }

  public getPlanById(planId: string): SubscriptionPlanConfig | undefined {
    return this.plans.find((p) => p.id === planId || p.slug === planId);
  }

  public getPlanBySlug(slug: string): SubscriptionPlanConfig | undefined {
    return this.plans.find((p) => p.slug.toUpperCase() === slug.toUpperCase());
  }

  // --------------------------------------------------------------------------
  // Subscriber Queries
  // --------------------------------------------------------------------------

  public getAllSubscribers(): SubscriberRecord[] {
    return [...this.subscribers];
  }

  public getSubscriberById(id: string): SubscriberRecord | undefined {
    return this.subscribers.find((s) => s.id === id);
  }

  public getAuditLogs(): SubscriptionAuditLog[] {
    return [...this.auditLogs];
  }

  // --------------------------------------------------------------------------
  // Financial & Operational Metrics (MRR, ARR, ARPU)
  // --------------------------------------------------------------------------

  public getSubscriptionMetrics() {
    const activeSubs = this.subscribers.filter((s) => s.status === 'ACTIVE');
    
    // Calculate true dynamic MRR (normalized to monthly value)
    const mrr = activeSubs.reduce((acc, sub) => {
      if (sub.billingCycle === 'ANNUAL') {
        return acc + Math.round(sub.currentFeeKsh / 12);
      }
      return acc + sub.currentFeeKsh;
    }, 0);

    const arr = mrr * 12;

    const totalSubscribersCount = activeSubs.length;
    const payingSubscribersCount = activeSubs.filter((s) => s.currentFeeKsh > 0).length;

    const arpu = payingSubscribersCount > 0 ? Math.round(mrr / payingSubscribersCount) : 0;

    const totalListingsUnderSubscription = activeSubs.reduce((acc, s) => acc + s.activePropertiesCount, 0);

    return {
      mrr,
      arr,
      totalSubscribersCount,
      payingSubscribersCount,
      arpu,
      totalListingsUnderSubscription,
      churnRate: 0.8, // 0.8% industry leading
    };
  }

  // --------------------------------------------------------------------------
  // ADMIN PLAN CONFIGURATION ACTIONS (Configurable Plans from Admin)
  // --------------------------------------------------------------------------

  /**
   * Update commercial pricing for any plan without code change
   */
  public updatePlanPricing(
    planId: string,
    monthlyKsh: number,
    annualKsh: number,
    isCustomQuote: boolean,
    discountPercentageAnnual: number,
    adminName: string = 'Alex Otieno (Admin Ops)',
    reason: string = 'Commercial pricing adjustment via Admin'
  ): boolean {
    const plan = this.getPlanById(planId);
    if (!plan) return false;

    const prevStr = `Monthly: KSh ${plan.pricing.monthlyKsh.toLocaleString()}, Annual: KSh ${plan.pricing.annualKsh.toLocaleString()}`;
    const newStr = `Monthly: KSh ${monthlyKsh.toLocaleString()}, Annual: KSh ${annualKsh.toLocaleString()} (${discountPercentageAnnual}% off)`;

    plan.pricing.monthlyKsh = monthlyKsh;
    plan.pricing.annualKsh = annualKsh;
    plan.pricing.isCustomQuote = isCustomQuote;
    plan.pricing.discountPercentageAnnual = discountPercentageAnnual;
    plan.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today';
    plan.updatedBy = adminName;

    // Log to subscription audit
    this.auditLogs.unshift({
      id: `AUD-PRC-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'PLAN_PRICE_UPDATED',
      targetPlanOrSubscriber: `${plan.id} (${plan.name})`,
      reason,
      previousValue: prevStr,
      newValue: newStr,
    });

    // Mirror to AdminControlCenterStore
    AdminControlCenterStore.addAuditLog(
      'SAAS_PLAN_PRICING_UPDATED',
      `${plan.name} (${plan.id})`,
      'SUCCESS',
      `Admin: ${adminName}. ${newStr}. Reason: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Update limits (max active properties, hosts, agents, etc.)
   */
  public updatePlanLimits(
    planId: string,
    limits: Partial<PlanLimitsConfig>,
    adminName: string = 'Alex Otieno (Admin Ops)',
    reason: string = 'Operational limits modified via Admin'
  ): boolean {
    const plan = this.getPlanById(planId);
    if (!plan) return false;

    const prevStr = `Max Props: ${plan.limits.maxActiveProperties}, Max Hosts: ${plan.limits.maxHosts}`;
    plan.limits = { ...plan.limits, ...limits };
    const newStr = `Max Props: ${plan.limits.maxActiveProperties}, Max Hosts: ${plan.limits.maxHosts}`;

    plan.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today';
    plan.updatedBy = adminName;

    this.auditLogs.unshift({
      id: `AUD-LIM-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'PLAN_LIMIT_UPDATED',
      targetPlanOrSubscriber: `${plan.id} (${plan.name})`,
      reason,
      previousValue: prevStr,
      newValue: newStr,
    });

    AdminControlCenterStore.addAuditLog(
      'SAAS_PLAN_LIMITS_UPDATED',
      `${plan.name} (${plan.id})`,
      'SUCCESS',
      `Admin: ${adminName}. ${newStr}. Reason: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Toggle a specific feature flag on or off for a plan
   */
  public togglePlanFeature(
    planId: string,
    featureKey: keyof PlanFeatureMatrix,
    enabled: boolean,
    adminName: string = 'Alex Otieno (Admin Ops)'
  ): boolean {
    const plan = this.getPlanById(planId);
    if (!plan) return false;

    const prev = plan.features[featureKey];
    plan.features[featureKey] = enabled;
    plan.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today';
    plan.updatedBy = adminName;

    this.auditLogs.unshift({
      id: `AUD-FET-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'PLAN_FEATURE_TOGGLED',
      targetPlanOrSubscriber: `${plan.id} (${plan.name})`,
      reason: `Feature flag ${featureKey} set to ${enabled ? 'ENABLED' : 'DISABLED'}`,
      previousValue: String(prev),
      newValue: String(enabled),
    });

    AdminControlCenterStore.addAuditLog(
      'SAAS_PLAN_FEATURE_TOGGLED',
      `${plan.name} (${featureKey})`,
      'SUCCESS',
      `Admin: ${adminName}. Set to ${enabled}`
    );

    this.notify();
    return true;
  }

  /**
   * Create a completely new custom subscription plan from Admin
   */
  public createPlan(
    newPlanData: Omit<SubscriptionPlanConfig, 'id' | 'updatedAt' | 'updatedBy'>,
    adminName: string = 'Alex Otieno (Admin Ops)'
  ): SubscriptionPlanConfig {
    const id = `plan_${newPlanData.slug.toLowerCase().replace(/\s+/g, '_')}_${Date.now().toString().slice(-4)}`;
    
    const created: SubscriptionPlanConfig = {
      ...newPlanData,
      id,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      updatedBy: adminName,
    };

    this.plans.push(created);

    this.auditLogs.unshift({
      id: `AUD-NEW-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'PLAN_CREATED',
      targetPlanOrSubscriber: `${created.id} (${created.name})`,
      reason: `New SaaS tier configured by admin: ${created.name}`,
      newValue: `Monthly: KSh ${created.pricing.monthlyKsh}, Max props: ${created.limits.maxActiveProperties}`,
    });

    AdminControlCenterStore.addAuditLog(
      'SAAS_NEW_PLAN_CONFIGURED',
      `${created.name} (${created.id})`,
      'SUCCESS',
      `Admin: ${adminName}. Slug: ${created.slug}. Monthly: KSh ${created.pricing.monthlyKsh}`
    );

    this.notify();
    return created;
  }

  /**
   * Assign or upgrade a subscriber's plan
   */
  public assignSubscriberPlan(
    subscriberId: string,
    newPlanId: string,
    billingCycle: BillingCycle,
    customFeeKsh?: number,
    adminName: string = 'Alex Otieno (Admin Ops)',
    reason: string = 'Admin plan assignment'
  ): boolean {
    const subscriber = this.getSubscriberById(subscriberId);
    if (!subscriber) return false;

    const plan = this.getPlanById(newPlanId);
    if (!plan) return false;

    const prevPlan = subscriber.planSlug;
    const fee = customFeeKsh !== undefined
      ? customFeeKsh
      : billingCycle === 'ANNUAL'
      ? plan.pricing.annualKsh
      : plan.pricing.monthlyKsh;

    subscriber.planId = plan.id;
    subscriber.planSlug = plan.slug;
    subscriber.billingCycle = billingCycle;
    subscriber.currentFeeKsh = fee;
    subscriber.propertyAllowance = plan.limits.maxActiveProperties;

    this.auditLogs.unshift({
      id: `AUD-ASG-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'SUBSCRIBER_PLAN_ASSIGNED',
      targetPlanOrSubscriber: `${subscriber.id} (${subscriber.subscriberName})`,
      reason,
      previousValue: `Plan: ${prevPlan}`,
      newValue: `Plan: ${plan.slug} (${billingCycle}, KSh ${fee.toLocaleString()})`,
    });

    AdminControlCenterStore.addAuditLog(
      'SAAS_SUBSCRIBER_PLAN_CHANGED',
      `${subscriber.subscriberName} (${subscriber.id})`,
      'SUCCESS',
      `Upgraded/Assigned to ${plan.slug}. Fee: KSh ${fee.toLocaleString()}. Reason: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Helper to check if a subscriber can add another property
   */
  public canAddProperty(subscriberId: string): { allowed: boolean; reason?: string; limit: number; current: number } {
    const sub = this.getSubscriberById(subscriberId);
    if (!sub) return { allowed: true, limit: 10, current: 0 };

    if (sub.propertyAllowance === -1) {
      return { allowed: true, limit: -1, current: sub.activePropertiesCount };
    }

    if (sub.activePropertiesCount >= sub.propertyAllowance) {
      return {
        allowed: false,
        reason: `Your plan (${sub.planSlug}) allows up to ${sub.propertyAllowance} active listings. Upgrade to expand your portfolio allowance.`,
        limit: sub.propertyAllowance,
        current: sub.activePropertiesCount,
      };
    }

    return {
      allowed: true,
      limit: sub.propertyAllowance,
      current: sub.activePropertiesCount,
    };
  }
}

export const SaaSSubscriptionStore = new SaaSSubscriptionEngine();

import { authClient } from './authClient.ts';
import type {
  CampaignStatus,
  EligibleListingCheckResult,
  PromotionAnalyticsSummary,
  PromotionAuditLogRecord,
  PromotionCampaignRecord,
  PromotionEventType,
  PromotionGatewayProvider,
  PromotionGlobalSettings,
  PromotionListingPurpose,
  PromotionNotificationRecord,
  PromotionPackageRecord,
  PromotionPaymentRecord,
  PromotionPlacementSurface,
  PromotionRefundRecord,
  RegisteredListingSummary,
} from '../types/promotion.ts';

const PROMO_SESSION_STORAGE_KEY = 'roomee_promo_analytics_session_v1';

export function getPromotionAnalyticsSessionKey(): string {
  try {
    let key = sessionStorage.getItem(PROMO_SESSION_STORAGE_KEY);
    if (!key) {
      key = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(PROMO_SESSION_STORAGE_KEY, key);
    }
    return key;
  } catch {
    return 'sess_browser_fallback';
  }
}

export interface PromotedPlacementItem {
  campaignId: string;
  campaignCode: string;
  listingId: string;
  packageType: PromotionPackageRecord['packageType'];
  badgeLabel: 'Sponsored' | 'Featured' | 'Promoted';
  placements: PromotionPlacementSurface[];
  priorityWeight: number;
  listing: RegisteredListingSummary | null;
}

export interface PromoterCampaignWithAnalytics extends PromotionCampaignRecord {
  analytics: PromotionAnalyticsSummary;
  payment: PromotionPaymentRecord | null;
}

export interface PromotionInvoicePayload {
  invoiceNumber: string;
  category: 'LISTING_PROMOTION';
  beneficiary: string;
  isolationNotice: string;
  campaign: PromotionCampaignRecord;
  payment: PromotionPaymentRecord | null;
  generatedAt: string;
}

export interface AdminPromotionsOverviewResponse {
  summary: {
    activeCampaigns: number;
    scheduledCampaigns: number;
    pausedCampaigns: number;
    pendingPayments: number;
    totalPromotionRevenueKsh: number;
    totalRefundedKsh: number;
    netPromotionRevenueKsh: number;
    totalImpressions: number;
    totalViews: number;
    totalConversions: number;
    byGateway: Record<string, { count: number; totalKsh: number }>;
  };
  packages: PromotionPackageRecord[];
  settings: PromotionGlobalSettings;
  campaigns: PromoterCampaignWithAnalytics[];
  payments: PromotionPaymentRecord[];
  refunds: PromotionRefundRecord[];
  auditLogs: PromotionAuditLogRecord[];
  listings: RegisteredListingSummary[];
}

export const promotionClient = {
  async getPublicPackages(): Promise<{
    packages: PromotionPackageRecord[];
    termsText: string;
    refundPolicySummary: string;
    disclosure: string;
  }> {
    const res = await fetch('/api/promotions/packages');
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load promotion packages.');
    }
    return {
      packages: data.packages || [],
      termsText: data.termsText || '',
      refundPolicySummary: data.refundPolicySummary || '',
      disclosure: data.disclosure || '',
    };
  },

  async getPlacements(filters?: {
    surface?: PromotionPlacementSurface;
    purpose?: PromotionListingPurpose | 'ALL';
    county?: string;
    neighborhood?: string;
    propertyType?: string;
    minPrice?: number;
    maxPrice?: number;
    query?: string;
    limit?: number;
  }): Promise<PromotedPlacementItem[]> {
    const params = new URLSearchParams();
    if (filters?.surface) params.set('surface', filters.surface);
    if (filters?.purpose) params.set('purpose', filters.purpose);
    if (filters?.county) params.set('county', filters.county);
    if (filters?.neighborhood) params.set('neighborhood', filters.neighborhood);
    if (filters?.propertyType) params.set('propertyType', filters.propertyType);
    if (filters?.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
    if (filters?.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
    if (filters?.query) params.set('query', filters.query);
    if (filters?.limit !== undefined) params.set('limit', String(filters.limit));

    const qs = params.toString();
    const res = await fetch(`/api/promotions/placements${qs ? `?${qs}` : ''}`);
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to fetch active placements.');
    }
    return data.placements || [];
  },

  async recordAnalyticsEvent(params: {
    campaignId?: string;
    listingId: string;
    eventType: PromotionEventType;
    surface?: PromotionPlacementSurface | 'DIRECT';
  }): Promise<{ recorded: boolean; deduplicated: boolean }> {
    try {
      const res = await authClient.authFetch('/api/promotions/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...params,
          sessionKey: getPromotionAnalyticsSessionKey(),
        }),
      });
      const data = await res.json();
      return {
        recorded: Boolean(data?.recorded),
        deduplicated: Boolean(data?.deduplicated),
      };
    } catch {
      return { recorded: false, deduplicated: false };
    }
  },

  async getEnabledGateways(): Promise<Array<{ id: PromotionGatewayProvider; name: string; priority: number }>> {
    const allowedCompanyNames: Record<'mpesa' | 'payhero' | 'paystack', { name: string; priority: number }> = {
      mpesa: { name: 'M-PESA', priority: 1 },
      payhero: { name: 'PAYHERO', priority: 2 },
      paystack: { name: 'PAYSTACK', priority: 3 },
    };
    const fallback: Array<{ id: PromotionGatewayProvider; name: string; priority: number }> = [
      { id: 'mpesa', name: 'M-PESA', priority: 1 },
      { id: 'payhero', name: 'PAYHERO', priority: 2 },
      { id: 'paystack', name: 'PAYSTACK', priority: 3 },
    ];
    try {
      const res = await fetch('/api/payments/gateways?purpose=LISTING_PROMOTION&currency=KES');
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.gateways)) {
        return fallback;
      }
      const filtered = (data.gateways as Array<{ id: string }>)
        .filter((gw): gw is { id: 'mpesa' | 'payhero' | 'paystack' } =>
          gw.id === 'mpesa' || gw.id === 'payhero' || gw.id === 'paystack'
        )
        .map((gw) => ({
          id: gw.id as PromotionGatewayProvider,
          name: allowedCompanyNames[gw.id].name,
          priority: allowedCompanyNames[gw.id].priority,
        }))
        .sort((a, b) => a.priority - b.priority);
      return filtered.length > 0 ? filtered : fallback;
    } catch {
      return fallback;
    }
  },

  async getPromoterListings(): Promise<EligibleListingCheckResult[]> {
    const res = await authClient.authFetch('/api/promotions/promoter/listings');
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load your promotable listings.');
    }
    return data.listings || [];
  },

  async registerListing(
    listing: Partial<RegisteredListingSummary> & { listingId: string; title: string }
  ): Promise<RegisteredListingSummary> {
    const res = await authClient.authFetch('/api/promotions/promoter/listings/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(listing),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to register listing for promotion.');
    }
    return data.listing;
  },

  async getPromoterCampaigns(): Promise<{
    campaigns: PromoterCampaignWithAnalytics[];
    payments: PromotionPaymentRecord[];
  }> {
    const res = await authClient.authFetch('/api/promotions/promoter/campaigns');
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load promotion campaigns.');
    }
    return {
      campaigns: data.campaigns || [],
      payments: data.payments || [],
    };
  },

  async getNotifications(): Promise<PromotionNotificationRecord[]> {
    const res = await authClient.authFetch('/api/promotions/promoter/notifications');
    const data = await res.json();
    if (!res.ok || !data.success) return [];
    return data.notifications || [];
  },

  async markNotificationRead(notificationId?: string): Promise<PromotionNotificationRecord[]> {
    const res = await authClient.authFetch('/api/promotions/promoter/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notificationId }),
    });
    const data = await res.json();
    return data?.notifications || [];
  },

  async initiateCheckout(payload: {
    listingId: string;
    packageId: string;
    provider: PromotionGatewayProvider;
    scheduledStartAt?: string | null;
    acceptedTerms: boolean;
    idempotencyKey?: string;
    customerPhone?: string;
    customerEmail?: string;
    expectedPriceKsh?: number;
    targeting?: Partial<PromotionCampaignRecord['targeting']>;
  }): Promise<{
    success: boolean;
    idempotentReplay: boolean;
    campaign: PromotionCampaignRecord;
    payment: PromotionPaymentRecord;
    internalReference: string;
    providerReference: string;
    checkoutUrl: string | null;
    gatewayMessage: string;
  }> {
    const res = await authClient.authFetch('/api/promotions/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Promotion checkout failed.');
    }
    return data;
  },

  async verifyPayment(campaignIdOrRef: string): Promise<{
    success: boolean;
    verified: boolean;
    status?: string;
    error?: string;
    campaign: PromotionCampaignRecord;
    payment: PromotionPaymentRecord;
  }> {
    const res = await authClient.authFetch(
      `/api/promotions/verify/${encodeURIComponent(campaignIdOrRef)}`
    );
    const data = await res.json();
    return {
      success: Boolean(data?.success),
      verified: Boolean(data?.verified),
      status: data?.status,
      error: data?.error,
      campaign: data?.campaign,
      payment: data?.payment,
    };
  },

  async getInvoice(campaignId: string): Promise<PromotionInvoicePayload> {
    const res = await authClient.authFetch(
      `/api/promotions/campaigns/${encodeURIComponent(campaignId)}/invoice`
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load campaign invoice.');
    }
    return data.invoice;
  },

  async pauseCampaign(campaignId: string, reason?: string): Promise<PromotionCampaignRecord> {
    const res = await authClient.authFetch(
      `/api/promotions/campaigns/${encodeURIComponent(campaignId)}/pause`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to pause campaign.');
    }
    return data.campaign;
  },

  async resumeCampaign(campaignId: string): Promise<PromotionCampaignRecord> {
    const res = await authClient.authFetch(
      `/api/promotions/campaigns/${encodeURIComponent(campaignId)}/resume`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to resume campaign.');
    }
    return data.campaign;
  },

  async cancelCampaign(
    campaignId: string,
    reason?: string
  ): Promise<{ campaign: PromotionCampaignRecord; refund: PromotionRefundRecord | null }> {
    const res = await authClient.authFetch(
      `/api/promotions/campaigns/${encodeURIComponent(campaignId)}/cancel`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to cancel campaign.');
    }
    return { campaign: data.campaign, refund: data.refund || null };
  },

  // Admin endpoints
  async getAdminOverview(filters?: {
    status?: CampaignStatus | 'ALL';
    search?: string;
  }): Promise<AdminPromotionsOverviewResponse> {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString();
    const res = await authClient.authFetch(`/api/admin/promotions/overview${qs ? `?${qs}` : ''}`);
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load Admin promotions overview.');
    }
    return data;
  },

  async savePackage(pkg: Partial<PromotionPackageRecord>): Promise<PromotionPackageRecord> {
    const isUpdate = Boolean(pkg.id);
    const url = isUpdate
      ? `/api/admin/promotions/packages/${encodeURIComponent(pkg.id!)}`
      : '/api/admin/promotions/packages';
    const res = await authClient.authFetch(url, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pkg),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to save promotion package.');
    }
    return data.package;
  },

  async updateSettings(patch: Partial<PromotionGlobalSettings>): Promise<PromotionGlobalSettings> {
    const res = await authClient.authFetch('/api/admin/promotions/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update promotion settings.');
    }
    return data.settings;
  },

  async moderateCampaign(
    campaignId: string,
    decision: 'APPROVE' | 'REJECT' | 'PAUSE' | 'RESUME' | 'TERMINATE',
    reason?: string,
    issueRefundOnReject = false
  ): Promise<{ campaign: PromotionCampaignRecord; refund?: PromotionRefundRecord | null }> {
    const res = await authClient.authFetch(
      `/api/admin/promotions/campaigns/${encodeURIComponent(campaignId)}/moderate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason, issueRefundOnReject }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to moderate campaign.');
    }
    return data;
  },

  async processRefund(params: {
    campaignId: string;
    refundAmount?: number;
    reason: string;
  }): Promise<PromotionRefundRecord> {
    const res = await authClient.authFetch('/api/admin/promotions/refunds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to process refund.');
    }
    return data.refund;
  },

  async setListingModerationState(
    listingId: string,
    patch: {
      isSuspended?: boolean;
      suspensionReason?: string;
      isPublished?: boolean;
      isVerified?: boolean;
      availabilityStatus?: RegisteredListingSummary['availabilityStatus'];
    }
  ): Promise<{ listing: RegisteredListingSummary; autoPausedCampaigns: string[] }> {
    const res = await authClient.authFetch(
      `/api/admin/promotions/listings/${encodeURIComponent(listingId)}/moderation`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update listing moderation state.');
    }
    return data;
  },

  async runSchedulerTick(): Promise<{ activated: number; expired: number; notifiedExpiring: number }> {
    const res = await authClient.authFetch('/api/admin/promotions/scheduler/tick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to trigger scheduler tick.');
    }
    return data;
  },

  async downloadLedgerCsv(): Promise<void> {
    const res = await authClient.authFetch('/api/admin/promotions/ledger/export');
    if (!res.ok) {
      throw new Error('Failed to export promotion ledger CSV.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roomee-listing-promotions-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

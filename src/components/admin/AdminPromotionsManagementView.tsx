import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Flame,
  Award,
  Globe,
  Layers,
  ShieldCheck,
  Edit3,
  Plus,
  AlertTriangle,
  RefreshCw,
  Download,
  Clock,
  PauseCircle,
  PlayCircle,
  XCircle,
  CheckCircle2,
  X,
  Sliders,
  Receipt,
  History,
  RotateCcw,
  Search,
  Ban,
} from 'lucide-react';
import type {
  CampaignStatus,
  PromotionGlobalSettings,
  PromotionPackageRecord,
  PromotionPackageType,
  PromotionPaymentRecord,
  PromotionPlacementSurface,
  RegisteredListingSummary,
} from '../../types/promotion.ts';
import {
  promotionClient,
  type AdminPromotionsOverviewResponse,
  type PromoterCampaignWithAnalytics,
} from '../../services/promotionClient.ts';

type AdminPromoTab = 'packages' | 'campaigns' | 'ledger' | 'audits';

const ALL_SURFACES: Array<{ id: PromotionPlacementSurface; label: string }> = [
  { id: 'HOMEPAGE_FEATURED', label: 'Homepage Featured' },
  { id: 'FEATURED_CAROUSEL', label: 'Featured Carousel' },
  { id: 'BOOSTED_SEARCH', label: 'Boosted Search Results' },
  { id: 'SPONSORED_MAP_MARKER', label: 'Sponsored Map Markers' },
  { id: 'FEATURED_NEARBY', label: 'Featured Nearby' },
  { id: 'CATEGORY_DISCOVERY', label: 'Category Discovery' },
  { id: 'PROMOTIONAL_SECTION', label: 'Promotional Section' },
];

const PACKAGE_TYPES: PromotionPackageType[] = [
  'BOOSTED_LISTING',
  'FEATURED_LISTING',
  'PREMIUM_SPOTLIGHT',
  'HOMEPAGE_FEATURE',
  'CUSTOM_CAMPAIGN',
];

const PACKAGE_ICONS: Record<PromotionPackageType, React.ComponentType<{ className?: string }>> = {
  BOOSTED_LISTING: Flame,
  FEATURED_LISTING: Sparkles,
  PREMIUM_SPOTLIGHT: Award,
  HOMEPAGE_FEATURE: Globe,
  CUSTOM_CAMPAIGN: Layers,
};

function getCampaignStatusBadgeClass(status: CampaignStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30';
    case 'SCHEDULED':
      return 'bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/30';
    case 'PAUSED':
    case 'PENDING_PAYMENT':
    case 'PAYMENT_PROCESSING':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30';
    case 'REJECTED':
    case 'CANCELLED':
      return 'bg-rose-500/15 text-[#DC2626] dark:text-rose-300 border border-rose-500/30';
    case 'REFUNDED':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/25';
  }
}

export const AdminPromotionsManagementView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminPromoTab>('packages');
  const [overview, setOverview] = useState<AdminPromotionsOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [campaignStatusFilter, setCampaignStatusFilter] = useState<CampaignStatus | 'ALL'>('ALL');
  const [campaignSearch, setCampaignSearch] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingPackage, setEditingPackage] = useState<Partial<PromotionPackageRecord> | null>(null);
  const [savingPackage, setSavingPackage] = useState<boolean>(false);

  const [settingsDraft, setSettingsDraft] = useState<PromotionGlobalSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  const [refundTarget, setRefundTarget] = useState<{
    campaign: PromoterCampaignWithAnalytics;
    amount: number;
    reason: string;
  } | null>(null);
  const [processingRefund, setProcessingRefund] = useState<boolean>(false);

  const [rejectTarget, setRejectTarget] = useState<{
    campaign: PromoterCampaignWithAnalytics;
    reason: string;
    issueRefund: boolean;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadOverview = async (
    statusOverride?: CampaignStatus | 'ALL',
    searchOverride?: string
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await promotionClient.getAdminOverview({
        status: statusOverride ?? campaignStatusFilter,
        search: searchOverride ?? campaignSearch,
      });
      setOverview(data);
      setSettingsDraft(data.settings);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Admin promotions control center.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const handleOpenCreatePackage = () => {
    setEditingPackage({
      packageType: 'CUSTOM_CAMPAIGN',
      name: '',
      tagline: '',
      description: '',
      priceKsh: 2500,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 7,
      availablePlacements: ['BOOSTED_SEARCH', 'FEATURED_NEARBY'],
      maxActiveCampaigns: 30,
      maxActivePerListing: 1,
      badgeLabel: 'Sponsored',
      priorityWeight: 70,
      isActive: true,
      benefits: [
        'Boosted placement in matching search queries',
        'Sponsored badge disclosure',
        'Real-time campaign analytics',
      ],
      eligibilityRules: {
        requiresPublished: true,
        requiresVerified: true,
        allowSuspended: false,
        requiresAvailable: true,
        minPhotos: 1,
        allowedPurposes: ['RENT', 'BUY', 'BNB', 'COMMERCIAL'],
        allowedPropertyTypes: [],
        allowedRoles: ['LANDLORD', 'AGENT', 'PROPERTY_MANAGER', 'SUPER_ADMIN'],
      },
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kiambu', 'Kisumu'],
        neighborhoods: [],
        propertyTypes: [],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 30,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 2,
      },
    });
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPackage) return;
    setSavingPackage(true);
    try {
      const saved = await promotionClient.savePackage(editingPackage);
      setEditingPackage(null);
      showToast(
        `Package "${saved.name}" saved (KSh ${saved.priceKsh.toLocaleString()} / ${saved.durationDays}d).`
      );
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save package.');
    } finally {
      setSavingPackage(false);
    }
  };

  const handleTogglePackageActive = async (pkg: PromotionPackageRecord) => {
    setBusyId(pkg.id);
    try {
      await promotionClient.savePackage({ id: pkg.id, isActive: !pkg.isActive });
      showToast(`Package "${pkg.name}" ${pkg.isActive ? 'disabled' : 'enabled'}.`);
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update package.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveGlobalSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      await promotionClient.updateSettings(settingsDraft);
      showToast('Global placement caps & policy settings saved.');
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save global settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleModerate = async (
    campaignId: string,
    decision: 'APPROVE' | 'REJECT' | 'PAUSE' | 'RESUME' | 'TERMINATE',
    reason?: string,
    issueRefundOnReject = false
  ) => {
    setBusyId(campaignId);
    try {
      const res = await promotionClient.moderateCampaign(
        campaignId,
        decision,
        reason,
        issueRefundOnReject
      );
      showToast(
        res.refund
          ? `Campaign ${decision} completed. Refund ${res.refund.refundReference} issued.`
          : `Campaign updated (${res.campaign.status}).`
      );
      setRejectTarget(null);
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Moderation failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setProcessingRefund(true);
    try {
      const refund = await promotionClient.processRefund({
        campaignId: refundTarget.campaign.id,
        refundAmount: refundTarget.amount,
        reason: refundTarget.reason,
      });
      setRefundTarget(null);
      showToast(
        `Refund ${refund.refundReference} processed (KSh ${refund.refundAmount.toLocaleString()}).`
      );
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Refund failed.');
    } finally {
      setProcessingRefund(false);
    }
  };

  const handleToggleListingSuspension = async (listing: RegisteredListingSummary) => {
    setBusyId(listing.listingId);
    try {
      const res = await promotionClient.setListingModerationState(listing.listingId, {
        isSuspended: !listing.isSuspended,
        suspensionReason: !listing.isSuspended
          ? 'Suspended by Super Admin compliance audit'
          : '',
      });
      showToast(
        res.listing.isSuspended
          ? `Listing "${res.listing.title}" suspended (${res.autoPausedCampaigns.length} active campaign(s) auto-paused).`
          : `Listing "${res.listing.title}" restored.`
      );
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update listing state.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunScheduler = async () => {
    try {
      const res = await promotionClient.runSchedulerTick();
      showToast(
        `Scheduler executed: ${res.activated} activated, ${res.expired} expired, ${res.notifiedExpiring} expiring alerts.`
      );
      await loadOverview();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Scheduler tick failed.');
    }
  };

  const handleExportCsv = async () => {
    try {
      await promotionClient.downloadLedgerCsv();
      showToast('LISTING_PROMOTION ledger exported to CSV.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to export CSV.');
    }
  };

  const summary = overview?.summary;
  const packages = overview?.packages || [];
  const campaigns = overview?.campaigns || [];
  const payments: PromotionPaymentRecord[] = overview?.payments || [];
  const refunds = overview?.refunds || [];
  const auditLogs = overview?.auditLogs || [];
  const registeredListings = overview?.listings || [];

  const maxGatewayRev = Math.max(
    1,
    ...(['mpesa', 'payhero', 'paystack', 'dpopay'] as const).map(
      (gw) => summary?.byGateway?.[gw]?.totalKsh || 0
    )
  );

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-100/90 via-teal-50/35 to-slate-100/80 dark:from-[#0B1220] dark:via-[#101B2D] dark:to-[#0C1D24] border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-5 lg:p-6 space-y-5 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_-18px_rgba(2,6,23,0.85)]">
      {/* Subtle Ambient Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[#14B8A6]/12 dark:bg-[#14B8A6]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#0F766E]/10 dark:bg-[#0F766E]/15 blur-3xl"
      />

      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0B1220]/95 backdrop-blur-md text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-2xl border border-white/15 flex items-center gap-2 max-w-[92vw]">
          <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      <div className="relative space-y-5">
        {/* Header Glass Panel */}
        <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/90 dark:border-white/12 p-4 sm:p-6 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.1)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(15,118,110,0.6)]">
                <Sparkles className="w-4 h-4" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                Paid Listing Promotions &amp; Advertising Control
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-teal-500/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-mono font-bold text-[10px] border border-teal-500/25 dark:border-[#14B8A6]/30">
                LISTING_PROMOTION ENGINE
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-2xl leading-relaxed">
              Manage dynamic promotion packages, placement slot caps, campaign moderation, listing suspensions, refunds, and revenue isolated from rent, escrow deposits, sales, and viewing fees.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleRunScheduler()}
              className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>Run Scheduler Tick</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void loadOverview()}
              className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#14B8A6] ${loading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleOpenCreatePackage}
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(15,118,110,0.55)] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Package</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Revenue & Analytics KPI Strip */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 shadow-sm space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                Net Promotion Revenue
              </span>
              <div className="text-2xl font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                KSh {summary.netPromotionRevenueKsh.toLocaleString()}
              </div>
              <span className="text-[11px] text-slate-600 dark:text-[#94A3B8] block tabular-nums">
                Gross: KSh {summary.totalPromotionRevenueKsh.toLocaleString()} · Refunded: KSh{' '}
                {summary.totalRefundedKsh.toLocaleString()}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 shadow-sm space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                Campaign Pipeline
              </span>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {summary.activeCampaigns} Active
              </div>
              <span className="text-[11px] text-slate-600 dark:text-[#94A3B8] block tabular-nums">
                {summary.scheduledCampaigns} Scheduled · {summary.pausedCampaigns} Paused ·{' '}
                {summary.pendingPayments} Pending
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 shadow-sm space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                Ad Delivery &amp; Conversions
              </span>
              <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {summary.totalImpressions.toLocaleString()} Impr.
              </div>
              <span className="text-[11px] text-slate-600 dark:text-[#94A3B8] block tabular-nums">
                {summary.totalViews.toLocaleString()} Views ·{' '}
                {summary.totalConversions.toLocaleString()} Conversions
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 shadow-sm space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                Gateway Breakdown
              </span>
              <div className="space-y-1.5 text-[11px]">
                {(['mpesa', 'payhero', 'paystack', 'dpopay'] as const).map((gw) => {
                  const val = summary.byGateway?.[gw]?.totalKsh || 0;
                  const pct = Math.min(100, Math.round((val / maxGatewayRev) * 100));
                  return (
                    <div key={gw} className="space-y-0.5">
                      <div className="flex justify-between font-mono">
                        <span className="uppercase text-slate-600 dark:text-[#94A3B8]">{gw}</span>
                        <span className="font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          KSh {val.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6]"
                          style={{ width: `${val > 0 ? Math.max(6, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            {
              id: 'packages' as AdminPromoTab,
              label: `Packages & Rules (${packages.length})`,
              icon: Sliders,
            },
            {
              id: 'campaigns' as AdminPromoTab,
              label: `Campaigns & Moderation (${campaigns.length})`,
              icon: Sparkles,
            },
            {
              id: 'ledger' as AdminPromoTab,
              label: `Ledger & Refunds (${payments.length})`,
              icon: Receipt,
            },
            {
              id: 'audits' as AdminPromoTab,
              label: `Audit Logs (${auditLogs.length})`,
              icon: History,
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`h-10 px-4 rounded-2xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white shadow-[0_8px_20px_-6px_rgba(15,118,110,0.55)]'
                    : 'bg-white/80 dark:bg-white/[0.05] text-slate-700 dark:text-[#94A3B8] border border-slate-200/80 dark:border-white/12 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PACKAGES & GLOBAL SETTINGS */}
        {activeTab === 'packages' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {packages.map((pkg) => {
                const Icon = PACKAGE_ICONS[pkg.packageType] || Sparkles;
                return (
                  <div
                    key={pkg.id}
                    className={`p-5 rounded-3xl border backdrop-blur-md flex flex-col justify-between gap-4 transition-all ${
                      pkg.isActive
                        ? 'bg-white/85 dark:bg-[#101B2D]/78 border-slate-200/85 dark:border-white/12 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)]'
                        : 'bg-white/55 dark:bg-white/[0.02] border-slate-200/60 dark:border-white/8 opacity-70'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-teal-500/12 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                              {pkg.name}
                            </h4>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8] block">
                              {pkg.packageType}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === pkg.id}
                          onClick={() => void handleTogglePackageActive(pkg)}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer shrink-0 ${
                            pkg.isActive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/25'
                          }`}
                        >
                          {pkg.isActive ? 'ACTIVE' : 'DISABLED'}
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-[#0B1220]/75 border border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 dark:text-[#94A3B8] block">
                            Price
                          </span>
                          <span className="text-lg font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                            KSh {pkg.priceKsh.toLocaleString()}
                          </span>
                          {pkg.isExamplePricing && (
                            <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              Example
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase text-slate-500 dark:text-[#94A3B8] block">
                            Duration
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                            {pkg.durationDays} Days
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                        {pkg.description}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        {pkg.availablePlacements.map((pl) => (
                          <span
                            key={pl}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300"
                          >
                            {pl}
                          </span>
                        ))}
                      </div>

                      <div className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] space-y-0.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                        <div>
                          Quota: max {pkg.maxActiveCampaigns} active · {pkg.maxActivePerListing}/listing
                        </div>
                        <div>
                          Purposes: {pkg.eligibilityRules.allowedPurposes.join(', ')} · Badge: &ldquo;
                          {pkg.badgeLabel}&rdquo;
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingPackage(JSON.parse(JSON.stringify(pkg)))}
                      className="w-full h-10 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] text-slate-800 dark:text-[#F8FAFC] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#14B8A6]" />
                      <span>Edit Price, Rules &amp; Placements</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Global Placement Caps & Policy Settings */}
            {settingsDraft && (
              <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      Global Sponsored Placement Caps &amp; Refund Policy
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                      Prevents marketplace ad clutter and configures automated eligibility &amp; cancellation refunds.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => void handleSaveGlobalSettings()}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{savingSettings ? 'Saving…' : 'Save Global Policy'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                  {[
                    { key: 'maxSponsoredListingsPerSearch', label: 'Max Boosted Search' },
                    { key: 'maxHomepageFeaturedSlots', label: 'Homepage Featured Cap' },
                    { key: 'maxCarouselSlots', label: 'Carousel Slots Cap' },
                    { key: 'maxNearbySponsoredSlots', label: 'Nearby Sponsored Cap' },
                    { key: 'maxSponsoredMapMarkers', label: 'Map Markers Cap' },
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <label className="text-[10px] font-mono uppercase text-slate-500 dark:text-[#94A3B8] font-bold block">
                        {field.label}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={(settingsDraft as unknown as Record<string, number>)[field.key]}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            [field.key]: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220] font-mono font-bold text-xs text-slate-900 dark:text-[#F8FAFC]"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                      Promotion Terms Shown at Checkout
                    </label>
                    <textarea
                      rows={3}
                      value={settingsDraft.promotionTermsText}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          promotionTermsText: e.target.value,
                        })
                      }
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                      Cancellation &amp; Refund Policy Summary
                    </label>
                    <textarea
                      rows={3}
                      value={settingsDraft.refundPolicySummary}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          refundPolicySummary: e.target.value,
                        })
                      }
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.autoPauseOnSuspensionOrUnavailable}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          autoPauseOnSuspensionOrUnavailable: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#0F766E]"
                    />
                    <span className="font-semibold">
                      Auto-pause active campaigns if listing becomes suspended, unverified, or occupied
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.refundPolicyPartialAfterActivation}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          refundPolicyPartialAfterActivation: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#0F766E]"
                    />
                    <span className="font-semibold">
                      Allow pro-rata partial refund when active campaign is cancelled
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CAMPAIGNS & MODERATION */}
        {activeTab === 'campaigns' && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={campaignSearch}
                    onChange={(e) => setCampaignSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void loadOverview(campaignStatusFilter, campaignSearch);
                    }}
                    placeholder="Search campaign code, user, listing..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-[#F8FAFC]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={campaignStatusFilter}
                    onChange={(e) => {
                      const next = e.target.value as CampaignStatus | 'ALL';
                      setCampaignStatusFilter(next);
                      void loadOverview(next, campaignSearch);
                    }}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1220] text-xs font-bold text-slate-900 dark:text-[#F8FAFC]"
                  >
                    <option value="ALL">All Statuses</option>
                    {[
                      'ACTIVE',
                      'SCHEDULED',
                      'PAUSED',
                      'PENDING_PAYMENT',
                      'PAYMENT_PROCESSING',
                      'EXPIRED',
                      'CANCELLED',
                      'REJECTED',
                      'REFUNDED',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadOverview(campaignStatusFilter, campaignSearch)}
                    className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white text-xs font-bold cursor-pointer"
                  >
                    Filter
                  </button>
                </div>
              </div>

              {/* Mobile Campaign Moderation Cards */}
              <div className="md:hidden space-y-3">
                {campaigns.map((camp) => {
                  const isBusy = busyId === camp.id;
                  return (
                    <div
                      key={camp.id}
                      className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                            {camp.listingTitle}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8]">
                            {camp.campaignCode} · {camp.listingNeighborhood}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getCampaignStatusBadgeClass(
                            camp.status
                          )}`}
                        >
                          {camp.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#94A3B8]">
                        <span>
                          {camp.userName} ({camp.userRole})
                        </span>
                        <span className="font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                          KSh {camp.amountKsh.toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        <span>{camp.analytics?.impressions || 0} impr</span>
                        <span>{camp.analytics?.listingViews || 0} views</span>
                        <span>{camp.analytics?.enquiries || 0} enq</span>
                        <span>{camp.analytics?.viewingBookings || 0} tours</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                        {camp.status === 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerate(camp.id, 'PAUSE', 'Paused by Super Admin')
                            }
                            className="h-8 px-3 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <PauseCircle className="w-3 h-3" />
                            <span>Pause</span>
                          </button>
                        )}
                        {camp.status === 'PAUSED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerate(camp.id, 'RESUME', 'Resumed by Super Admin')
                            }
                            className="h-8 px-3 rounded-lg bg-[#16A34A] text-white text-[11px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <PlayCircle className="w-3 h-3" />
                            <span>Resume</span>
                          </button>
                        )}
                        {(camp.status === 'SCHEDULED' || camp.status === 'PAUSED') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerate(camp.id, 'APPROVE', 'Approved by Super Admin')
                            }
                            className="h-8 px-3 rounded-lg bg-[#0F766E] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {(camp.status === 'ACTIVE' ||
                          camp.status === 'SCHEDULED' ||
                          camp.status === 'PAUSED') && (
                          <button
                            type="button"
                            onClick={() =>
                              setRejectTarget({
                                campaign: camp,
                                reason: 'Listing quality or policy violation',
                                issueRefund: camp.paymentStatus === 'PAID',
                              })
                            }
                            className="h-8 px-3 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        )}
                        {camp.paymentStatus === 'PAID' && (
                          <button
                            type="button"
                            onClick={() =>
                              setRefundTarget({
                                campaign: camp,
                                amount: camp.amountKsh,
                                reason: 'Admin approved promotion refund',
                              })
                            }
                            className="h-8 px-3 rounded-lg border border-purple-500/35 bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Refund</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Moderation Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-white/10 text-[10px] font-mono uppercase text-slate-500 dark:text-[#94A3B8]">
                      <th className="py-2.5 px-2">Campaign &amp; Listing</th>
                      <th className="py-2.5 px-2">Advertiser</th>
                      <th className="py-2.5 px-2">Package &amp; Paid</th>
                      <th className="py-2.5 px-2">Analytics</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {campaigns.map((camp) => {
                      const isBusy = busyId === camp.id;
                      return (
                        <tr
                          key={camp.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-3 px-2">
                            <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                              {camp.listingTitle}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                              {camp.campaignCode} · {camp.listingNeighborhood}
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {camp.userName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                              {camp.userRole}
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                              {camp.packageName}
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                              KSh {camp.amountKsh.toLocaleString()} (
                              {camp.paymentProvider?.toUpperCase() || '—'})
                            </div>
                          </td>
                          <td className="py-3 px-2 font-mono text-[11px] tabular-nums">
                            <div>
                              {camp.analytics?.impressions || 0} impr ·{' '}
                              {camp.analytics?.listingViews || 0} views
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                              {camp.analytics?.enquiries || 0} enq ·{' '}
                              {camp.analytics?.viewingBookings || 0} tours
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${getCampaignStatusBadgeClass(
                                camp.status
                              )}`}
                            >
                              {camp.status}
                            </span>
                            {camp.statusReason && (
                              <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-0.5 max-w-[180px] truncate">
                                {camp.statusReason}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {camp.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleModerate(camp.id, 'PAUSE', 'Paused by Super Admin')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold cursor-pointer"
                                >
                                  Pause
                                </button>
                              )}
                              {camp.status === 'PAUSED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleModerate(camp.id, 'RESUME', 'Resumed by Super Admin')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#16A34A] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Resume
                                </button>
                              )}
                              {(camp.status === 'SCHEDULED' || camp.status === 'PAUSED') && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleModerate(camp.id, 'APPROVE', 'Approved by Super Admin')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#0F766E] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {(camp.status === 'ACTIVE' ||
                                camp.status === 'SCHEDULED' ||
                                camp.status === 'PAUSED') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRejectTarget({
                                      campaign: camp,
                                      reason: 'Listing quality or policy violation',
                                      issueRefund: camp.paymentStatus === 'PAID',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              )}
                              {camp.paymentStatus === 'PAID' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRefundTarget({
                                      campaign: camp,
                                      amount: camp.amountKsh,
                                      reason: 'Admin approved promotion refund',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[10px] font-bold cursor-pointer"
                                >
                                  Refund
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Listing Suspension & Auto-Pause Guard */}
            <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-4 sm:p-5 shadow-sm space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                  <Ban className="w-4 h-4 text-[#DC2626]" />
                  <span>Listing Suspension &amp; Auto-Pause Guard ({registeredListings.length})</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Suspending a listing immediately excludes it from paid discovery placements and auto-pauses active campaigns while preserving remaining paid time.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {registeredListings.slice(0, 9).map((lst) => (
                  <div
                    key={lst.listingId}
                    className="p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-white/[0.03] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {lst.title}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                        {lst.publicationStatus} · {lst.neighborhood}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === lst.listingId}
                      onClick={() => void handleToggleListingSuspension(lst)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold shrink-0 cursor-pointer transition-colors ${
                        lst.isSuspended
                          ? 'bg-[#16A34A] hover:bg-emerald-500 text-white'
                          : 'bg-[#DC2626] hover:bg-rose-700 text-white'
                      }`}
                    >
                      {lst.isSuspended ? 'Restore' : 'Suspend'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FINANCIAL LEDGER & REFUNDS */}
        {activeTab === 'ledger' && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Dedicated LISTING_PROMOTION Payment Ledger ({payments.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    100% ROOMEE platform revenue. Never co-mingled with tenant rent, escrow deposits, sales, or host viewing payouts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportCsv()}
                  className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV Ledger</span>
                </button>
              </div>

              {/* Mobile Payment Cards */}
              <div className="md:hidden space-y-2.5">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {pay.listingTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {pay.userName} ({pay.userRole}) · {pay.packageName}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/12 text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                        {pay.paymentStatus}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
                      <div className="font-mono text-[10px] text-slate-500 dark:text-[#94A3B8]">
                        {pay.internalReference} · {pay.provider.toUpperCase()}
                      </div>
                      <div className="font-bold tabular-nums text-sm text-slate-900 dark:text-[#F8FAFC]">
                        KSh {pay.amount.toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Ledger Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-white/10 text-[10px] font-mono uppercase text-slate-500 dark:text-[#94A3B8]">
                      <th className="py-2.5 px-2">Ref &amp; Receipt</th>
                      <th className="py-2.5 px-2">Payer Account</th>
                      <th className="py-2.5 px-2">Listing &amp; Package</th>
                      <th className="py-2.5 px-2">Gateway</th>
                      <th className="py-2.5 px-2">Amount</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2">Refund</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {payments.map((pay) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                      >
                        <td className="py-2.5 px-2 font-mono">
                          <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                            {pay.internalReference}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                            {pay.receiptNumber}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold">{pay.userName}</div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                            {pay.userRole}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-bold">{pay.listingTitle}</div>
                          <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                            {pay.packageName}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono uppercase font-bold">
                          {pay.provider}
                        </td>
                        <td className="py-2.5 px-2 font-bold tabular-nums">
                          KSh {pay.amount.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[10px] font-bold">
                          {pay.paymentStatus}
                        </td>
                        <td className="py-2.5 px-2 text-[10px] font-mono">
                          {pay.refundStatus === 'NONE'
                            ? '—'
                            : `${pay.refundStatus} (KSh ${(pay.refundAmount || 0).toLocaleString()})`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {refunds.length > 0 && (
              <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-4 sm:p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Processed Promotion Refunds ({refunds.length})
                </h3>
                <div className="space-y-2 text-xs">
                  {refunds.map((ref) => (
                    <div
                      key={ref.id}
                      className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                          {ref.refundReference} · {ref.listingTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {ref.userName} · Reason: {ref.reason}
                        </div>
                      </div>
                      <div className="sm:text-right font-mono">
                        <div className="font-bold text-purple-700 dark:text-purple-400 tabular-nums">
                          KSh {ref.refundAmount.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                          {ref.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: AUDIT LOGS */}
        {activeTab === 'audits' && (
          <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-4 sm:p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Immutable Promotion Audit Trail ({auditLogs.length})
            </h3>
            <div className="space-y-2.5 text-xs">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-teal-500/12 text-[#0F766E] dark:text-[#14B8A6] font-mono text-[10px] font-bold">
                        {log.action}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#94A3B8]">
                        {log.entityType}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800 dark:text-[#F8FAFC]">
                      {log.summary}
                    </p>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                      Actor: {log.actorName} ({log.actorRole})
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8] shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: EDIT / CREATE PACKAGE */}
      {editingPackage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingPackage(null)}
        >
          <div
            className="bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl text-slate-900 dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 dark:border-white/15 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/80 dark:bg-[#101B2D]/80">
              <h3 className="text-base font-bold">
                {editingPackage.id
                  ? `Edit Package: ${editingPackage.name}`
                  : 'Create Promotion Package'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPackage(null)}
                className="w-8 h-8 rounded-full bg-slate-200/70 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSavePackage(e)}
              className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold block">Package Name *</label>
                  <input
                    type="text"
                    required
                    value={editingPackage.name || ''}
                    onChange={(e) =>
                      setEditingPackage({ ...editingPackage, name: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">Package Type *</label>
                  <select
                    value={editingPackage.packageType || 'CUSTOM_CAMPAIGN'}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        packageType: e.target.value as PromotionPackageType,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono"
                  >
                    {PACKAGE_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold block">Price (KSh) *</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={editingPackage.priceKsh ?? 1500}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        priceKsh: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">Duration (Days) *</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={editingPackage.durationDays ?? 7}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        durationDays: Math.max(1, parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">Badge Label</label>
                  <select
                    value={editingPackage.badgeLabel || 'Sponsored'}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        badgeLabel: e.target.value as 'Sponsored' | 'Featured' | 'Promoted',
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-bold"
                  >
                    <option value="Sponsored">Sponsored</option>
                    <option value="Featured">Featured</option>
                    <option value="Promoted">Promoted</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold block">Description</label>
                <textarea
                  rows={2}
                  value={editingPackage.description || ''}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, description: e.target.value })
                  }
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D]"
                />
              </div>

              <div className="space-y-2">
                <label className="font-bold block">Available Placements</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ALL_SURFACES.map((s) => {
                    const checked = (editingPackage.availablePlacements || []).includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-white/[0.03] flex items-center gap-2 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const curr = editingPackage.availablePlacements || [];
                            const next = e.target.checked
                              ? [...curr, s.id]
                              : curr.filter((x) => x !== s.id);
                            setEditingPackage({ ...editingPackage, availablePlacements: next });
                          }}
                          className="accent-[#0F766E]"
                        />
                        <span className="text-[11px]">{s.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold block">Max Active Campaigns</label>
                  <input
                    type="number"
                    min={1}
                    value={editingPackage.maxActiveCampaigns ?? 30}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        maxActiveCampaigns: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold block">Priority Weight</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={editingPackage.priorityWeight ?? 50}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        priorityWeight: parseInt(e.target.value, 10) || 50,
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingPackage.isExamplePricing)}
                    onChange={(e) =>
                      setEditingPackage({ ...editingPackage, isExamplePricing: e.target.checked })
                    }
                    className="accent-[#0F766E]"
                  />
                  <span>Label as Example Price</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPackage.isActive !== false}
                    onChange={(e) =>
                      setEditingPackage({ ...editingPackage, isActive: e.target.checked })
                    }
                    className="accent-[#0F766E]"
                  />
                  <span>Active for Checkout</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingPackage(null)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPackage}
                  className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white font-bold cursor-pointer"
                >
                  {savingPackage ? 'Saving…' : 'Save Package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REJECT CAMPAIGN (Destructive Action Styled Distinctly) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl text-slate-900 dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 border border-rose-500/35 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#DC2626] dark:text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold">
                Reject Campaign {rejectTarget.campaign.campaignCode}
              </h3>
            </div>
            <div className="space-y-1">
              <label className="font-bold block">Rejection Reason</label>
              <textarea
                rows={3}
                value={rejectTarget.reason}
                onChange={(e) => setRejectTarget({ ...rejectTarget, reason: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D]"
              />
            </div>
            {rejectTarget.campaign.paymentStatus === 'PAID' && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rejectTarget.issueRefund}
                  onChange={(e) =>
                    setRejectTarget({ ...rejectTarget, issueRefund: e.target.checked })
                  }
                  className="accent-[#DC2626]"
                />
                <span>
                  Issue full refund (KSh {rejectTarget.campaign.amountKsh.toLocaleString()})
                </span>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleModerate(
                    rejectTarget.campaign.id,
                    'REJECT',
                    rejectTarget.reason,
                    rejectTarget.issueRefund
                  )
                }
                className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REFUND */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRefundTarget(null)}
        >
          <form
            onSubmit={(e) => void handleProcessRefund(e)}
            className="bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl text-slate-900 dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 border border-purple-500/35 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold">
              Process Refund: {refundTarget.campaign.campaignCode}
            </h3>
            <div className="space-y-1">
              <label className="font-bold block">
                Refund Amount (KSh, max {refundTarget.campaign.amountKsh})
              </label>
              <input
                type="number"
                min={1}
                max={refundTarget.campaign.amountKsh}
                value={refundTarget.amount}
                onChange={(e) =>
                  setRefundTarget({ ...refundTarget, amount: parseInt(e.target.value, 10) || 1 })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D] font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold block">Reason</label>
              <textarea
                rows={2}
                required
                value={refundTarget.reason}
                onChange={(e) => setRefundTarget({ ...refundTarget, reason: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#101B2D]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processingRefund}
                className="h-10 px-4 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-bold cursor-pointer"
              >
                {processingRefund ? 'Processing…' : 'Confirm Refund'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

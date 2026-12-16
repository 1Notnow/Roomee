import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Sparkles,
  Plus,
  RefreshCw,
  Eye,
  MousePointerClick,
  MessageSquare,
  Calendar,
  PauseCircle,
  PlayCircle,
  XCircle,
  FileText,
  ShieldCheck,
  Bell,
  Check,
  Clock,
  AlertTriangle,
  Receipt,
  TrendingUp,
  Bookmark,
  CheckCircle2,
  Wallet,
  Zap,
  Activity,
} from 'lucide-react';
import type {
  CampaignStatus,
  PromotionCampaignRecord,
  PromotionNotificationRecord,
  PromotionPaymentRecord,
} from '../../types/promotion.ts';
import {
  promotionClient,
  type PromoterCampaignWithAnalytics,
  type PromotionInvoicePayload,
} from '../../services/promotionClient.ts';
import {
  PromotionCheckoutModal,
  type LocalPromotableListingSeed,
} from './PromotionCheckoutModal.tsx';
import { PromotionInvoiceModal } from './PromotionInvoiceModal.tsx';

interface PromotionsDashboardViewProps {
  portalRoleLabel?: string;
  localListings?: LocalPromotableListingSeed[];
  preselectedListingId?: string | null;
  onClearPreselectedListing?: () => void;
  onToast?: (msg: string) => void;
}

const STATUS_BADGE_MAP: Record<
  CampaignStatus,
  { label: string; badgeClass: string; hint: string }
> = {
  DRAFT: {
    label: 'DRAFT',
    badgeClass:
      'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-400/30',
    hint: 'Draft campaign not yet submitted to payment checkout.',
  },
  PENDING_PAYMENT: {
    label: 'PENDING PAYMENT',
    badgeClass:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    hint: 'Payment has not been verified server-side yet. Campaign is inactive.',
  },
  PAYMENT_PROCESSING: {
    label: 'VERIFYING PAYMENT',
    badgeClass:
      'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30',
    hint: 'Awaiting gateway confirmation callback before activation.',
  },
  SCHEDULED: {
    label: 'SCHEDULED',
    badgeClass:
      'bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/30',
    hint: 'Paid & verified. Will auto-activate at your scheduled start time.',
  },
  ACTIVE: {
    label: 'ACTIVE',
    badgeClass:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30',
    hint: 'Campaign is live across eligible marketplace placements.',
  },
  PAUSED: {
    label: 'PAUSED',
    badgeClass:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    hint: 'Distribution paused. Remaining paid duration is preserved.',
  },
  EXPIRED: {
    label: 'EXPIRED',
    badgeClass:
      'bg-slate-500/15 text-slate-700 dark:text-slate-400 border border-slate-500/25',
    hint: 'Campaign duration ended. Promotional placement stopped automatically.',
  },
  CANCELLED: {
    label: 'CANCELLED',
    badgeClass:
      'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30',
    hint: 'Cancelled by advertiser or Admin.',
  },
  REJECTED: {
    label: 'REJECTED',
    badgeClass:
      'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30',
    hint: 'Rejected during Admin compliance review.',
  },
  REFUNDED: {
    label: 'REFUNDED',
    badgeClass:
      'bg-purple-500/15 text-purple-800 dark:text-purple-300 border border-purple-500/30',
    hint: 'Promotion payment refunded to your account.',
  },
};

const SURFACE_SHORT_LABELS: Record<string, string> = {
  HOMEPAGE_FEATURED: 'Homepage',
  FEATURED_CAROUSEL: 'Carousel',
  BOOSTED_SEARCH: 'Search Boost',
  SPONSORED_MAP_MARKER: 'Map Marker',
  FEATURED_NEARBY: 'Nearby',
  CATEGORY_DISCOVERY: 'Discovery',
  PROMOTIONAL_SECTION: 'Spotlight',
};

function formatRemainingDuration(ms: number): string {
  if (!ms || ms <= 0) return '0h remaining';
  const totalHours = Math.ceil(ms / 3600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}d ${hours}h remaining`;
  return `${hours}h remaining`;
}

interface GlassChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
}

const GlassChartTooltip: React.FC<GlassChartTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md border border-slate-200 dark:border-white/15 px-3.5 py-2.5 shadow-xl text-xs space-y-1">
      <div className="font-semibold text-slate-900 dark:text-[#F8FAFC] border-b border-slate-200/70 dark:border-white/10 pb-1">
        {label}
      </div>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 tabular-nums">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || '#14B8A6' }}
            />
            {entry.name}
          </span>
          <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">
            {Number(entry.value || 0).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
};

export const PromotionsDashboardView: React.FC<PromotionsDashboardViewProps> = ({
  portalRoleLabel = 'Listing Manager',
  localListings = [],
  preselectedListingId,
  onClearPreselectedListing,
  onToast,
}) => {
  const [campaigns, setCampaigns] = useState<PromoterCampaignWithAnalytics[]>([]);
  const [payments, setPayments] = useState<PromotionPaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<PromotionNotificationRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'ALL'>('ALL');
  const [selectedChartCampaignId, setSelectedChartCampaignId] = useState<string>('ALL');
  const [chartMode, setChartMode] = useState<'reach' | 'conversions'>('reach');
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(Boolean(preselectedListingId));
  const [checkoutPreselectedId, setCheckoutPreselectedId] = useState<string | undefined>(
    preselectedListingId || undefined
  );
  const [invoiceModal, setInvoiceModal] = useState<PromotionInvoicePayload | null>(null);

  useEffect(() => {
    if (preselectedListingId) {
      setCheckoutPreselectedId(preselectedListingId);
      setCheckoutOpen(true);
    }
  }, [preselectedListingId]);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [campRes, notifList] = await Promise.all([
        promotionClient.getPromoterCampaigns(),
        promotionClient.getNotifications(),
      ]);
      setCampaigns(campRes.campaigns);
      setPayments(campRes.payments);
      setNotifications(notifList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to load promotion campaigns.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredCampaigns = useMemo(() => {
    if (statusFilter === 'ALL') return campaigns;
    return campaigns.filter((c) => c.status === statusFilter);
  }, [campaigns, statusFilter]);

  const kpis = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.status === 'ACTIVE').length;
    const scheduledCount = campaigns.filter((c) => c.status === 'SCHEDULED').length;
    const pausedCount = campaigns.filter((c) => c.status === 'PAUSED').length;

    const totalImpressions = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.impressions || 0),
      0
    );
    const totalViews = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.listingViews || 0),
      0
    );
    const totalEnquiries = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.enquiries || 0),
      0
    );
    const totalViewNowRequests = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.viewNowRequests || 0),
      0
    );
    const totalViewingBookings = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.viewingBookings || 0),
      0
    );
    const totalSaves = campaigns.reduce(
      (sum, c) => sum + (c.analytics?.favoriteSaves || 0),
      0
    );

    const totalConversions =
      totalEnquiries + totalViewNowRequests + totalViewingBookings;
    const totalPaidKsh = payments
      .filter((p) => p.paymentStatus === 'PAID')
      .reduce((sum, p) => sum + p.amount, 0);
    const ctrPercent =
      totalImpressions > 0 ? Number(((totalViews / totalImpressions) * 100).toFixed(1)) : 0;
    const conversionRatePercent =
      totalViews > 0 ? Number(((totalConversions / totalViews) * 100).toFixed(1)) : 0;

    return {
      activeCount,
      scheduledCount,
      pausedCount,
      totalImpressions,
      totalViews,
      totalEnquiries,
      totalViewNowRequests,
      totalViewingBookings,
      totalConversions,
      totalSaves,
      totalPaidKsh,
      ctrPercent,
      conversionRatePercent,
    };
  }, [campaigns, payments]);

  const chartSeries = useMemo(() => {
    if (selectedChartCampaignId !== 'ALL') {
      const target = campaigns.find((c) => c.id === selectedChartCampaignId);
      if (target?.analytics?.dailySeries?.length) {
        return target.analytics.dailySeries.map((pt) => ({
          ...pt,
          label: pt.date.slice(5),
        }));
      }
    }

    const byDate = new Map<
      string,
      {
        date: string;
        label: string;
        impressions: number;
        listingViews: number;
        enquiries: number;
        bookings: number;
        saves: number;
      }
    >();

    for (const camp of campaigns) {
      for (const pt of camp.analytics?.dailySeries || []) {
        const existing = byDate.get(pt.date) || {
          date: pt.date,
          label: pt.date.slice(5),
          impressions: 0,
          listingViews: 0,
          enquiries: 0,
          bookings: 0,
          saves: 0,
        };
        existing.impressions += pt.impressions || 0;
        existing.listingViews += pt.listingViews || 0;
        existing.enquiries += pt.enquiries || 0;
        existing.bookings += pt.bookings || 0;
        existing.saves += pt.saves || 0;
        byDate.set(pt.date, existing);
      }
    }

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [campaigns, selectedChartCampaignId]);

  const recentActivity = useMemo(() => {
    type ActivityItem = {
      id: string;
      title: string;
      detail: string;
      timestamp: string;
      tone: 'teal' | 'success' | 'warning' | 'danger';
    };

    const items: ActivityItem[] = [];

    for (const notif of notifications.slice(0, 6)) {
      const tone: ActivityItem['tone'] =
        notif.eventType === 'PAYMENT_FAILED' || notif.eventType === 'CAMPAIGN_REJECTED'
          ? 'danger'
          : notif.eventType === 'CAMPAIGN_EXPIRING_SOON' ||
            notif.eventType === 'CAMPAIGN_PAUSED' ||
            notif.eventType === 'PAYMENT_PENDING'
          ? 'warning'
          : notif.eventType === 'CAMPAIGN_ACTIVATED' || notif.eventType === 'PAYMENT_RECEIVED'
          ? 'success'
          : 'teal';

      items.push({
        id: `notif-${notif.id}`,
        title: notif.title,
        detail: notif.message,
        timestamp: notif.createdAt,
        tone,
      });
    }

    if (items.length < 6) {
      for (const pay of payments.slice(0, 4)) {
        items.push({
          id: `pay-${pay.id}`,
          title: `${pay.provider.toUpperCase()} · KSh ${pay.amount.toLocaleString()}`,
          detail: `${pay.listingTitle} (${pay.packageName}) — ${pay.paymentStatus}`,
          timestamp: pay.verifiedAt || pay.createdAt,
          tone:
            pay.paymentStatus === 'PAID'
              ? 'success'
              : pay.paymentStatus === 'FAILED'
              ? 'danger'
              : 'warning',
        });
      }
    }

    if (items.length < 6) {
      for (const camp of campaigns.slice(0, 4)) {
        items.push({
          id: `camp-${camp.id}`,
          title: `${camp.packageName} · ${camp.status}`,
          detail: `${camp.listingTitle} (${camp.campaignCode})`,
          timestamp: camp.updatedAt || camp.createdAt,
          tone:
            camp.status === 'ACTIVE'
              ? 'success'
              : camp.status === 'PAUSED' || camp.status === 'PENDING_PAYMENT'
              ? 'warning'
              : camp.status === 'REJECTED' || camp.status === 'CANCELLED'
              ? 'danger'
              : 'teal',
        });
      }
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [notifications, payments, campaigns]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const handleVerifyPending = async (campaign: PromotionCampaignRecord) => {
    setBusyCampaignId(campaign.id);
    try {
      const res = await promotionClient.verifyPayment(campaign.id);
      if (res.verified) {
        onToast?.(`Payment verified for "${campaign.listingTitle}". Status: ${res.campaign.status}`);
      } else {
        onToast?.(res.error || 'Payment still awaiting confirmation from gateway.');
      }
      await loadData();
    } catch (err: unknown) {
      onToast?.(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handlePause = async (campaignId: string) => {
    setBusyCampaignId(campaignId);
    try {
      const updated = await promotionClient.pauseCampaign(
        campaignId,
        'Paused from promoter dashboard'
      );
      onToast?.(
        `Campaign paused. ${formatRemainingDuration(updated.remainingMs)} saved for resume.`
      );
      await loadData();
    } catch (err: unknown) {
      onToast?.(err instanceof Error ? err.message : 'Unable to pause campaign.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleResume = async (campaignId: string) => {
    setBusyCampaignId(campaignId);
    try {
      await promotionClient.resumeCampaign(campaignId);
      onToast?.('Campaign resumed with remaining paid duration.');
      await loadData();
    } catch (err: unknown) {
      onToast?.(err instanceof Error ? err.message : 'Unable to resume campaign.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleConfirmCancel = async (campaignId: string) => {
    setBusyCampaignId(campaignId);
    try {
      const res = await promotionClient.cancelCampaign(
        campaignId,
        'Cancelled by listing manager'
      );
      setConfirmCancelId(null);
      onToast?.(
        res.refund
          ? `Campaign cancelled. Refund of KSh ${res.refund.refundAmount.toLocaleString()} processed (${res.refund.refundReference}).`
          : 'Campaign cancelled per ROOMEE refund & cancellation rules.'
      );
      await loadData();
    } catch (err: unknown) {
      onToast?.(err instanceof Error ? err.message : 'Failed to cancel campaign.');
    } finally {
      setBusyCampaignId(null);
    }
  };

  const handleOpenInvoice = async (campaignId: string) => {
    try {
      const inv = await promotionClient.getInvoice(campaignId);
      setInvoiceModal(inv);
    } catch (err: unknown) {
      onToast?.(err instanceof Error ? err.message : 'Could not load invoice.');
    }
  };

  const handleMarkAllNotifsRead = async () => {
    const updated = await promotionClient.markNotificationRead();
    setNotifications(updated);
  };

  const statusTabs: Array<{ key: CampaignStatus | 'ALL'; label: string; count: number }> = useMemo(
    () => [
      { key: 'ALL', label: 'All', count: campaigns.length },
      { key: 'ACTIVE', label: 'Active', count: campaigns.filter((c) => c.status === 'ACTIVE').length },
      {
        key: 'SCHEDULED',
        label: 'Scheduled',
        count: campaigns.filter((c) => c.status === 'SCHEDULED').length,
      },
      { key: 'PAUSED', label: 'Paused', count: campaigns.filter((c) => c.status === 'PAUSED').length },
      {
        key: 'PENDING_PAYMENT',
        label: 'Pending',
        count: campaigns.filter((c) => c.status === 'PENDING_PAYMENT').length,
      },
      {
        key: 'EXPIRED',
        label: 'Expired',
        count: campaigns.filter((c) => c.status === 'EXPIRED').length,
      },
      {
        key: 'CANCELLED',
        label: 'Cancelled',
        count: campaigns.filter((c) => c.status === 'CANCELLED').length,
      },
      {
        key: 'REFUNDED',
        label: 'Refunded',
        count: campaigns.filter((c) => c.status === 'REFUNDED').length,
      },
    ],
    [campaigns]
  );

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-100/90 via-teal-50/35 to-slate-100/80 dark:from-[#0B1220] dark:via-[#101B2D] dark:to-[#0C1D24] border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-5 lg:p-6 pb-20 space-y-5 shadow-[0_18px_48px_-22px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_-18px_rgba(2,6,23,0.85)]">
      {/* Subtle ambient depth orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 w-80 h-80 rounded-full bg-[#14B8A6]/12 dark:bg-[#14B8A6]/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -left-24 w-72 h-72 rounded-full bg-[#0F766E]/10 dark:bg-[#0F766E]/14 blur-3xl"
      />

      <div className="relative space-y-5">
        {/* Header Hero Glass Panel */}
        <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md border border-slate-200/90 dark:border-white/12 p-4 sm:p-6 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.1)] dark:shadow-[0_14px_38px_-14px_rgba(2,6,23,0.65)] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(15,118,110,0.6)]">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                    Listing Promotions &amp; Ad Performance
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-500/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-semibold tracking-wide uppercase border border-teal-600/20 dark:border-[#14B8A6]/30">
                    {portalRoleLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-2xl mt-0.5 leading-relaxed">
                  Boost verified listings across ROOMEE discovery placements. All promotion fees are billed separately from rent, deposits, sales, or viewing payouts.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
            <button
              type="button"
              onClick={() => void loadData()}
              className="h-10 px-4 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] ${
                  loading ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCheckoutPreselectedId(undefined);
                setCheckoutOpen(true);
              }}
              className="h-10 px-4 sm:px-5 rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_10px_24px_-8px_rgba(15,118,110,0.65)] whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Promote Listing</span>
            </button>
          </div>
        </div>

        {/* Unread Alerts Glass Strip */}
        {unreadNotifs.length > 0 && (
          <div className="rounded-2xl bg-teal-500/10 dark:bg-[#0F766E]/20 backdrop-blur-md border border-teal-500/25 dark:border-[#14B8A6]/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#115E59] dark:text-[#14B8A6]">
                <Bell className="w-4 h-4 shrink-0" />
                <span>Promotion Alerts ({unreadNotifs.length} unread)</span>
              </div>
              <button
                type="button"
                onClick={() => void handleMarkAllNotifsRead()}
                className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {unreadNotifs.slice(0, 4).map((notif) => (
                <div
                  key={notif.id}
                  className="p-3 rounded-2xl bg-white/85 dark:bg-[#0B1220]/70 border border-slate-200/80 dark:border-white/10 text-xs flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {notif.title}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] line-clamp-2">
                      {notif.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void promotionClient.markNotificationRead(notif.id).then(setNotifications)
                    }
                    className="text-[10px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Primary KPI Glass Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 border border-slate-200/80 dark:border-white/12 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              <span>Total Promotion Spend</span>
              <Wallet className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
              KSh {kpis.totalPaidKsh.toLocaleString()}
            </div>
            <div className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-medium">
              Dedicated LISTING_PROMOTION billing
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 border border-slate-200/80 dark:border-white/12 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              <span>Active Campaigns</span>
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {kpis.activeCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {kpis.scheduledCount} scheduled · {kpis.pausedCount} paused
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 border border-slate-200/80 dark:border-white/12 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              <span>Listing Impressions</span>
              <Eye className="w-3.5 h-3.5 text-[#14B8A6]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
              {kpis.totalImpressions.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Session-deduplicated placement reach
            </div>
          </div>

          <div className="rounded-2xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 border border-slate-200/80 dark:border-white/12 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              <span>Listing Views</span>
              <MousePointerClick className="w-3.5 h-3.5 text-[#14B8A6]" />
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                {kpis.totalViews.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {kpis.ctrPercent}% CTR
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Click-through from promoted slots
            </div>
          </div>
        </div>

        {/* Real Event Conversion Breakdown Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] backdrop-blur-md px-4 py-3 border border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
                Hunter Enquiries
              </span>
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {kpis.totalEnquiries.toLocaleString()}
              </span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>

          <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] backdrop-blur-md px-4 py-3 border border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
                View Now Requests
              </span>
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {kpis.totalViewNowRequests.toLocaleString()}
              </span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4" />
            </div>
          </div>

          <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] backdrop-blur-md px-4 py-3 border border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
                Completed Viewings
              </span>
              <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {kpis.totalViewingBookings.toLocaleString()}
              </span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] backdrop-blur-md px-4 py-3 border border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] block">
                Favorites &amp; Conversion
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                  {kpis.totalSaves.toLocaleString()}
                </span>
                <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                  {kpis.conversionRatePercent}% conv
                </span>
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
              <Bookmark className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Performance Chart + Recent Activity Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Performance Chart */}
          <div
            className={`${
              recentActivity.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
            } rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 sm:p-5 border border-slate-200/85 dark:border-white/12 shadow-[0_12px_34px_-14px_rgba(15,23,42,0.1)] space-y-4`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Campaign Performance &amp; Conversion Trend</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  Real recorded marketplace impressions, views, enquiries, bookings &amp; saves
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl p-0.5 bg-slate-100/90 dark:bg-[#0B1220]/70 border border-slate-200/80 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setChartMode('reach')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      chartMode === 'reach'
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-[#94A3B8]'
                    }`}
                  >
                    Reach &amp; Views
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('conversions')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      chartMode === 'conversions'
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-600 dark:text-[#94A3B8]'
                    }`}
                  >
                    Leads &amp; Saves
                  </button>
                </div>

                <select
                  value={selectedChartCampaignId}
                  onChange={(e) => setSelectedChartCampaignId(e.target.value)}
                  className="h-8 px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1220]/80 text-[11px] font-semibold text-slate-800 dark:text-[#F8FAFC] max-w-[210px]"
                >
                  <option value="ALL">All Campaigns ({campaigns.length})</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.campaignCode} — {c.listingTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {chartSeries.length > 0 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartSeries}
                    margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="promoImprGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.34} />
                        <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="promoViewGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0F766E" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="promoConvGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16A34A" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148, 163, 184, 0.18)"
                      vertical={false}
                    />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                    <Tooltip content={<GlassChartTooltip />} />
                    {chartMode === 'reach' ? (
                      <>
                        <Area
                          type="monotone"
                          dataKey="impressions"
                          name="Impressions"
                          stroke="#14B8A6"
                          strokeWidth={2}
                          fill="url(#promoImprGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="listingViews"
                          name="Listing Views"
                          stroke="#0F766E"
                          strokeWidth={2}
                          fill="url(#promoViewGrad)"
                        />
                      </>
                    ) : (
                      <>
                        <Area
                          type="monotone"
                          dataKey="enquiries"
                          name="Enquiries"
                          stroke="#14B8A6"
                          strokeWidth={2}
                          fill="url(#promoImprGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="bookings"
                          name="Viewings"
                          stroke="#16A34A"
                          strokeWidth={2}
                          fill="url(#promoConvGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="saves"
                          name="Favorites"
                          stroke="#F59E0B"
                          strokeWidth={2}
                          fill="url(#promoViewGrad)"
                        />
                      </>
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 rounded-2xl border border-dashed border-slate-200 dark:border-white/15 flex flex-col items-center justify-center text-center p-4 space-y-2">
                <Activity className="w-6 h-6 text-[#14B8A6]" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No daily event data recorded yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] max-w-xs">
                  Daily impressions, views, enquiries, and viewing conversions appear here once a campaign receives traffic.
                </p>
              </div>
            )}
          </div>

          {/* Recent Promotion Activity Feed */}
          {recentActivity.length > 0 && (
            <div className="lg:col-span-4 rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 sm:p-5 border border-slate-200/85 dark:border-white/12 shadow-[0_12px_34px_-14px_rgba(15,23,42,0.1)] flex flex-col justify-between space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Recent Promotion Activity</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  Latest campaign launches, payments &amp; billing events
                </p>
              </div>

              <div className="space-y-2 flex-1">
                {recentActivity.map((item) => {
                  const dotClass =
                    item.tone === 'success'
                      ? 'bg-[#16A34A]'
                      : item.tone === 'warning'
                      ? 'bg-[#F59E0B]'
                      : item.tone === 'danger'
                      ? 'bg-[#DC2626]'
                      : 'bg-[#14B8A6]';

                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                          <span className="truncate">{item.title}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] shrink-0 tabular-nums">
                          {new Date(item.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] line-clamp-2 pl-3.5">
                        {item.detail}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Campaigns List & Controls */}
        <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 sm:p-5 border border-slate-200/85 dark:border-white/12 shadow-[0_12px_34px_-14px_rgba(15,23,42,0.1)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Your Promotion Campaigns ({filteredCampaigns.length})
            </h3>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {statusTabs.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white shadow-sm'
                        : 'bg-white/70 dark:bg-white/[0.05] text-slate-600 dark:text-[#94A3B8] border border-slate-200/80 dark:border-white/10 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {tab.count > 0 ? ` (${tab.count})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#14B8A6]" />
              Loading your campaign ledger…
            </div>
          ) : filteredCampaigns.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 border border-dashed border-slate-300/80 dark:border-white/15 rounded-2xl bg-slate-50/50 dark:bg-white/[0.02]">
              <Sparkles className="w-8 h-8 text-[#14B8A6] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  No campaigns in this state
                </p>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
                  Promote a published and verified property to appear in Homepage Featured, Featured Carousel, Boosted Search, and Sponsored Map markers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="h-10 px-4 rounded-2xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Promotion Campaign</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredCampaigns.map((camp) => {
                const meta = STATUS_BADGE_MAP[camp.status] || STATUS_BADGE_MAP.DRAFT;
                const isBusy = busyCampaignId === camp.id;

                return (
                  <div
                    key={camp.id}
                    className={`p-4 rounded-2xl border backdrop-blur-sm space-y-3.5 transition-all duration-200 ${
                      camp.status === 'ACTIVE'
                        ? 'border-teal-500/35 dark:border-[#14B8A6]/35 bg-gradient-to-br from-teal-50/45 via-white/85 to-white/75 dark:from-[#0F766E]/15 dark:via-[#0B1220]/70 dark:to-[#101B2D]/70 shadow-[0_10px_28px_-14px_rgba(20,184,166,0.3)]'
                        : 'border-slate-200/85 dark:border-white/10 bg-white/70 dark:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                      {/* Listing Preview & Metadata */}
                      <div className="flex items-start gap-3.5 min-w-0">
                        <img
                          src={camp.listingImageUrl}
                          alt={camp.listingTitle}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-white/15"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 text-[10px] font-bold">
                              {camp.badgeLabel}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8]">
                              {camp.campaignCode}
                            </span>
                          </div>
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                            {camp.listingTitle} {camp.unitNumber ? `(${camp.unitNumber})` : ''}
                          </h4>
                          <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                              {camp.packageName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {camp.listingNeighborhood}, {camp.listingCounty}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                              KSh {camp.amountKsh.toLocaleString()} ({camp.durationDays}d)
                            </span>
                          </div>
                          {camp.placements?.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {camp.placements.slice(0, 4).map((p) => (
                                <span
                                  key={p}
                                  className="px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 text-[10px] text-slate-600 dark:text-slate-300"
                                >
                                  {SURFACE_SHORT_LABELS[p] || p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Real Per-Campaign Event Metrics Grid */}
                      <div className="grid grid-cols-3 sm:grid-cols-6 xl:grid-cols-5 gap-2 bg-white/90 dark:bg-[#0B1220]/75 p-2.5 sm:px-3.5 sm:py-2.5 rounded-2xl border border-slate-200/80 dark:border-white/10 text-center shrink-0">
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block">
                            Impr.
                          </span>
                          <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {(camp.analytics?.impressions || 0).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block">
                            Views
                          </span>
                          <span className="text-xs sm:text-sm font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                            {(camp.analytics?.listingViews || 0).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block">
                            Enquiries
                          </span>
                          <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {(camp.analytics?.enquiries || 0) +
                              (camp.analytics?.viewNowRequests || 0)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block">
                            Viewings
                          </span>
                          <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {camp.analytics?.viewingBookings || 0}
                          </span>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block">
                            Saves / CTR
                          </span>
                          <span className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {camp.analytics?.favoriteSaves || 0} · {camp.analytics?.ctrPercent || 0}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Footer: Schedule & Action Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-200/70 dark:border-white/10 text-[11px]">
                      <div className="space-y-1 text-slate-600 dark:text-[#94A3B8]">
                        <p className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                          <span>{camp.statusReason || meta.hint}</span>
                        </p>
                        <div className="font-mono text-[10px] text-slate-500 dark:text-[#94A3B8] flex flex-wrap gap-x-4 gap-y-0.5 tabular-nums">
                          {camp.startAt && (
                            <span>Start: {new Date(camp.startAt).toLocaleString()}</span>
                          )}
                          {camp.endAt && (
                            <span>End: {new Date(camp.endAt).toLocaleString()}</span>
                          )}
                          {camp.status === 'PAUSED' && (
                            <span className="text-amber-600 dark:text-amber-400 font-bold">
                              {formatRemainingDuration(camp.remainingMs)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {(camp.status === 'PENDING_PAYMENT' ||
                          camp.status === 'PAYMENT_PROCESSING') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerifyPending(camp)}
                            className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Verifying…' : 'Verify Payment'}</span>
                          </button>
                        )}

                        {camp.status === 'ACTIVE' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePause(camp.id)}
                            className="h-9 px-3.5 rounded-xl border border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>Pause</span>
                          </button>
                        )}

                        {camp.status === 'PAUSED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResume(camp.id)}
                            className="h-9 px-3.5 rounded-xl bg-[#16A34A] hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>Resume ({formatRemainingDuration(camp.remainingMs)})</span>
                          </button>
                        )}

                        {(camp.status === 'ACTIVE' ||
                          camp.status === 'SCHEDULED' ||
                          camp.status === 'PAUSED') &&
                          (confirmCancelId === camp.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmCancel(camp.id)}
                                className="h-9 px-3 rounded-xl bg-[#DC2626] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                              >
                                Confirm Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="h-9 px-3 rounded-xl border border-slate-300 dark:border-white/15 text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(camp.id)}
                              className="h-9 px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/8 text-[#DC2626] dark:text-rose-400 hover:bg-rose-500/15 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          ))}

                        {camp.paymentId && (
                          <button
                            type="button"
                            onClick={() => void handleOpenInvoice(camp.id)}
                            className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#14B8A6]" />
                            <span>Invoice</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Promotion Payment History (Mobile Glass Cards + Desktop Table) */}
        <div className="rounded-3xl bg-white/85 dark:bg-[#101B2D]/78 backdrop-blur-md p-4 sm:p-5 border border-slate-200/85 dark:border-white/12 shadow-[0_12px_34px_-14px_rgba(15,23,42,0.1)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Promotion Payment History ({payments.length})</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Dedicated <span className="font-mono font-bold">LISTING_PROMOTION</span> billing records — isolated from rent, deposits, sales, and host viewing fees.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-3 py-1 rounded-full bg-teal-500/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/25 dark:border-[#14B8A6]/30 self-start sm:self-auto shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              Account-Isolated Billing
            </span>
          </div>

          {payments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-6 text-center">
              No promotion payments recorded yet.
            </p>
          ) : (
            <>
              {/* Mobile & Small Tablet Cards */}
              <div className="md:hidden space-y-2.5">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {pay.listingTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {pay.packageName} · {pay.provider.toUpperCase()}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          pay.paymentStatus === 'PAID'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : pay.paymentStatus === 'FAILED'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : pay.paymentStatus === 'REFUNDED'
                            ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {pay.paymentStatus}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
                      <div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                          {pay.internalReference}
                        </div>
                        <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          KSh {pay.amount.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleOpenInvoice(pay.campaignId)}
                        className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] text-[#0F766E] dark:text-[#14B8A6] font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Glass Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-white/10 text-[10px] font-mono uppercase text-slate-500 dark:text-[#94A3B8]">
                      <th className="py-2.5 px-2">Reference</th>
                      <th className="py-2.5 px-2">Listing &amp; Package</th>
                      <th className="py-2.5 px-2">Gateway</th>
                      <th className="py-2.5 px-2">Amount</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2">Refund</th>
                      <th className="py-2.5 px-2 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {payments.map((pay) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-2 font-mono">
                          <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                            {pay.internalReference}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                            {pay.receiptNumber}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                            {pay.listingTitle}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                            {pay.packageName}
                          </div>
                        </td>
                        <td className="py-3 px-2 font-mono uppercase font-bold text-slate-700 dark:text-slate-300">
                          {pay.provider}
                        </td>
                        <td className="py-3 px-2 font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          KSh {pay.amount.toLocaleString()}
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              pay.paymentStatus === 'PAID'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : pay.paymentStatus === 'FAILED'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : pay.paymentStatus === 'REFUNDED'
                                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {pay.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                          {pay.refundStatus === 'NONE'
                            ? '—'
                            : `${pay.refundStatus} (KSh ${(pay.refundAmount || 0).toLocaleString()})`}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => void handleOpenInvoice(pay.campaignId)}
                            className="text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline cursor-pointer"
                          >
                            Invoice
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Checkout Modal */}
      <PromotionCheckoutModal
        isOpen={checkoutOpen}
        onClose={() => {
          setCheckoutOpen(false);
          setCheckoutPreselectedId(undefined);
          onClearPreselectedListing?.();
        }}
        preselectedListingId={checkoutPreselectedId}
        localListings={localListings}
        onCampaignUpdated={() => {
          void loadData();
        }}
        onToast={onToast}
      />

      {/* Invoice Viewer */}
      <PromotionInvoiceModal invoice={invoiceModal} onClose={() => setInvoiceModal(null)} />
    </div>
  );
};

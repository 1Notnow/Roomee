import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Lock, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import {
  promotionClient,
  type PromoterCampaignWithAnalytics,
} from '../../services/promotionClient.ts';

interface LandlordBoostPerformanceBannerProps {
  isAccountVerified: boolean;
  eligibleListingsCount: number;
  refreshKey?: number;
  onPromoteListing: (propertyId?: string) => void;
  onManageCampaigns: () => void;
}

function formatRemainingDuration(campaign: PromoterCampaignWithAnalytics): string {
  const remainingMs =
    campaign.endAt && campaign.status === 'ACTIVE'
      ? Math.max(0, new Date(campaign.endAt).getTime() - Date.now())
      : Math.max(0, campaign.remainingMs || 0);

  if (remainingMs <= 0) return 'Ending soon';
  const totalHours = Math.ceil(remainingMs / 3_600_000);
  if (totalHours >= 24) {
    const days = Math.ceil(totalHours / 24);
    return `${days}d left`;
  }
  return `${totalHours}h left`;
}

export const LandlordBoostPerformanceBanner: React.FC<LandlordBoostPerformanceBannerProps> = ({
  isAccountVerified,
  eligibleListingsCount,
  refreshKey = 0,
  onPromoteListing,
  onManageCampaigns,
}) => {
  const [campaigns, setCampaigns] = useState<PromoterCampaignWithAnalytics[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCampaignPerformance = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);
    try {
      const res = await promotionClient.getPromoterCampaigns();
      setCampaigns(res.campaigns || []);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to load active boost metrics.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaignPerformance(false);
  }, [loadCampaignPerformance, refreshKey]);

  const summary = useMemo(() => {
    const active = campaigns.filter((c) => c.status === 'ACTIVE');
    const scheduled = campaigns.filter((c) => c.status === 'SCHEDULED');
    const paused = campaigns.filter((c) => c.status === 'PAUSED');

    const sourceSet = active.length > 0 ? active : campaigns;
    const impressions = sourceSet.reduce(
      (acc, c) => acc + (c.analytics?.impressions || 0),
      0
    );
    const views = sourceSet.reduce(
      (acc, c) => acc + (c.analytics?.listingViews || 0),
      0
    );
    const leads = sourceSet.reduce(
      (acc, c) =>
        acc +
        (c.analytics?.enquiries || 0) +
        (c.analytics?.viewNowRequests || 0) +
        (c.analytics?.viewingBookings || 0),
      0
    );
    const saves = sourceSet.reduce(
      (acc, c) => acc + (c.analytics?.favoriteSaves || 0),
      0
    );
    const ctrPercent =
      impressions > 0 ? ((views / impressions) * 100).toFixed(1) : '0.0';
    const totalSpendKsh = active.reduce((acc, c) => acc + (c.amountKsh || 0), 0);

    const topPerformers = [...active]
      .sort((a, b) => {
        const scoreA = (a.analytics?.listingViews || 0) * 5 + (a.analytics?.impressions || 0);
        const scoreB = (b.analytics?.listingViews || 0) * 5 + (b.analytics?.impressions || 0);
        return scoreB - scoreA;
      })
      .slice(0, 2);

    return {
      activeCount: active.length,
      scheduledCount: scheduled.length,
      pausedCount: paused.length,
      impressions,
      views,
      leads,
      saves,
      ctrPercent,
      totalSpendKsh,
      topPerformers,
    };
  }, [campaigns]);

  if (loading) {
    return (
      <section
        aria-label="Active Boost Performance Loading"
        className="relative overflow-hidden rounded-3xl bg-white/80 dark:bg-[#101B2D]/80 backdrop-blur-md border border-slate-200/80 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-[0_12px_34px_-14px_rgba(15,23,42,0.12)] dark:shadow-[0_18px_42px_-16px_rgba(2,6,23,0.7)]"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-5 w-48 rounded-lg roomee-skeleton" />
            <div className="h-3.5 w-72 max-w-full rounded-lg roomee-skeleton" />
          </div>
          <div className="h-10 w-32 rounded-xl roomee-skeleton shrink-0" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200/70 dark:border-white/10">
          {[0, 1, 2, 3].map((slot) => (
            <div key={slot} className="space-y-2">
              <div className="h-3 w-20 rounded roomee-skeleton" />
              <div className="h-6 w-16 rounded roomee-skeleton" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Active Listing Boost Performance"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white/95 via-teal-50/45 to-white/90 dark:from-[#0B1220]/95 dark:via-[#101B2D]/90 dark:to-[#0D2229]/90 backdrop-blur-lg text-slate-900 dark:text-[#F8FAFC] border border-slate-200/90 dark:border-white/12 p-5 sm:p-6 shadow-[0_16px_42px_-16px_rgba(15,118,110,0.16)] dark:shadow-[0_20px_50px_-14px_rgba(2,6,23,0.75)] transition-all duration-200"
    >
      {/* Subtle ambient ROOMEE teal aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#14B8A6]/15 dark:bg-[#14B8A6]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-[#0F766E]/10 dark:bg-[#0F766E]/18 blur-3xl"
      />

      <div className="relative space-y-5">
        {/* Header Zone */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 dark:bg-[#14B8A6]/15 border border-teal-600/20 dark:border-[#14B8A6]/30 text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6]">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {summary.activeCount > 0
                  ? 'Live Listing Boost Performance'
                  : 'ROOMEE Listing Spotlight'}
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] [text-wrap:balance]">
              {summary.activeCount > 0
                ? `${summary.activeCount} active ${
                    summary.activeCount === 1 ? 'listing boost is' : 'listing boosts are'
                  } capturing verified hunter traffic`
                : 'Amplify visibility across your verified vacant units'}
            </h2>

            <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
              {summary.activeCount > 0
                ? `Real-time impressions, clicks, and enquiries across sponsored placements · KSh ${summary.totalSpendKsh.toLocaleString()} active ad budget`
                : `${eligibleListingsCount} unit(s) ready · Feature published listings in top search, carousels, and radar map markers.`}
            </p>
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadCampaignPerformance(true)}
              disabled={refreshing}
              title="Refresh live boost analytics"
              aria-label="Refresh boost performance metrics"
              className="h-10 px-3.5 rounded-2xl border border-slate-200/90 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onManageCampaigns}
              className="h-10 px-4 rounded-2xl border border-slate-200/90 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Manage Boosts</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onPromoteListing(undefined)}
              className={`h-10 px-4 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                isAccountVerified
                  ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white shadow-[0_8px_22px_-6px_rgba(15,118,110,0.55)] active:scale-95'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isAccountVerified ? (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{summary.activeCount > 0 ? 'Boost Another' : 'Boost a Listing'}</span>
            </button>
          </div>
        </div>

        {/* Inline Error Banner */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
            <span>Unable to sync live promotion stats: {errorMsg}</span>
            <button
              type="button"
              onClick={() => void loadCampaignPerformance(true)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-600 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        )}

        {/* 4-Column Glass KPI Strip */}
        {!errorMsg && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white/75 dark:bg-white/[0.04] backdrop-blur-sm border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                Active Boosts
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {summary.activeCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                {summary.scheduledCount} scheduled · {summary.pausedCount} paused
              </div>
            </div>

            <div className="rounded-2xl bg-white/75 dark:bg-white/[0.04] backdrop-blur-sm border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                Boost Impressions
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {summary.impressions.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {summary.activeCount > 0
                  ? 'Verified search & featured reach'
                  : 'Tracked per active session'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/75 dark:bg-white/[0.04] backdrop-blur-sm border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                Listing Views &amp; CTR
              </div>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                  {summary.views.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {summary.ctrPercent}% CTR
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                Direct listing detail opens
              </div>
            </div>

            <div className="rounded-2xl bg-white/75 dark:bg-white/[0.04] backdrop-blur-sm border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-4">
              <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                Leads &amp; Bookings
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {summary.leads.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                Enquiries &amp; tours · {summary.saves.toLocaleString()} saves
              </div>
            </div>
          </div>
        )}

        {/* Top Performing Active Campaigns Glass Strip */}
        {!errorMsg && summary.topPerformers.length > 0 && (
          <div className="rounded-2xl bg-white/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 p-3.5 sm:p-4 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              Top Performing Active Campaigns
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {summary.topPerformers.map((camp) => {
                const campLeads =
                  (camp.analytics?.enquiries || 0) +
                  (camp.analytics?.viewNowRequests || 0) +
                  (camp.analytics?.viewingBookings || 0);

                return (
                  <div
                    key={camp.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors hover:bg-white/60 dark:hover:bg-white/[0.04] rounded-xl px-2 -mx-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {camp.listingTitle}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">
                          {camp.packageName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{camp.badgeLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRemainingDuration(camp)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{camp.listingNeighborhood}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-xs tabular-nums">
                      <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 font-medium">
                        <span>{(camp.analytics?.impressions || 0).toLocaleString()} impr</span>
                        <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                          /
                        </span>
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">
                          {(camp.analytics?.listingViews || 0).toLocaleString()} views
                        </span>
                        <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                          /
                        </span>
                        <span>{campLeads} leads</span>
                      </div>

                      <button
                        type="button"
                        onClick={onManageCampaigns}
                        className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

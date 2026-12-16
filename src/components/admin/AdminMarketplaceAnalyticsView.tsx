import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Search,
  Eye,
  FileText,
  Clock,
  Compass,
  CheckCircle2,
  Bookmark,
  Percent,
  CreditCard,
  XCircle,
  UserX,
  TrendingUp,
  Shield,
  ShieldCheck,
  Lock,
  Filter,
  RefreshCw,
  Building,
  MapPin,
  Tag,
  DollarSign,
  ChevronDown,
  ArrowRight,
  Info,
  Calendar,
  AlertCircle,
  HelpCircle,
  Users,
  Flame
} from 'lucide-react';
import { DemandInsightsView } from '../demand/DemandInsightsView.tsx';
import { AdminHostCoverageAnalyticsView } from './AdminHostCoverageAnalyticsView.tsx';
import {
  MarketplaceAnalyticsStore,
  MarketplaceMetricsResult,
  FunnelStageData,
  AnalyticsFilterState,
  AnalyticsDatePreset,
  PropertyTypeFilter,
  PriceBandFilter,
  REGISTERED_LANDLORDS,
  REGISTERED_AGENCIES,
  KENYA_GEOGRAPHY,
  PrivacyAuditLogRecord
} from '../../data/marketplaceAnalyticsDb.ts';

interface AdminMarketplaceAnalyticsViewProps {
  onToast: (msg: string) => void;
}

export const AdminMarketplaceAnalyticsView: React.FC<AdminMarketplaceAnalyticsViewProps> = ({ onToast }) => {
  const [filters, setFilters] = useState<AnalyticsFilterState>(() => MarketplaceAnalyticsStore.getFilters());
  const [metrics, setMetrics] = useState<MarketplaceMetricsResult>(() => MarketplaceAnalyticsStore.computeMetrics());
  const [funnelStages, setFunnelStages] = useState<FunnelStageData[]>(() => MarketplaceAnalyticsStore.getFunnelStages());
  const [privacyLogs, setPrivacyLogs] = useState<PrivacyAuditLogRecord[]>(() => MarketplaceAnalyticsStore.getPrivacyLogs());

  // Active view tab inside analytics
  const [activeTab, setActiveTab] = useState<'funnel' | 'demand_insights' | 'host_coverage' | 'geo' | 'property_types' | 'privacy_audit'>('funnel');
  const [selectedFunnelStage, setSelectedFunnelStage] = useState<FunnelStageData | null>(null);

  // Sync with store
  useEffect(() => {
    const unsub = MarketplaceAnalyticsStore.subscribe(() => {
      setFilters(MarketplaceAnalyticsStore.getFilters());
      setMetrics(MarketplaceAnalyticsStore.computeMetrics());
      setFunnelStages(MarketplaceAnalyticsStore.getFunnelStages());
      setPrivacyLogs(MarketplaceAnalyticsStore.getPrivacyLogs());
    });
    return unsub;
  }, []);

  const handleFilterChange = (partial: Partial<AnalyticsFilterState>) => {
    MarketplaceAnalyticsStore.setFilters(partial);
    onToast('Analytics recalculated with updated dimensions');
  };

  const handleResetFilters = () => {
    MarketplaceAnalyticsStore.resetFilters();
    onToast('All analytics filters reset to platform defaults');
  };

  // Derive geographical towns & neighbourhoods based on selected county
  const selectedCountyObj = KENYA_GEOGRAPHY.find((g) => g.county === filters.county);
  const availableTowns = selectedCountyObj ? selectedCountyObj.towns.map((t) => t.town) : [];
  const selectedTownObj = selectedCountyObj?.towns.find((t) => t.town === filters.town);
  const availableNeighbourhoods = selectedTownObj ? selectedTownObj.neighbourhoods : [];

  const activeLandlord = MarketplaceAnalyticsStore.getActiveLandlordScope();
  const activeAgency = MarketplaceAnalyticsStore.getActiveAgencyScope();

  const countActiveFilters = [
    filters.datePreset !== 'last_30_days',
    filters.county !== 'ALL',
    filters.town !== 'ALL',
    filters.neighbourhood !== 'ALL',
    filters.propertyType !== 'ALL',
    filters.priceBand !== 'ALL',
    filters.landlordId !== 'ALL',
    filters.agencyId !== 'ALL',
  ].filter(Boolean).length;

  const neighbourhoodData = MarketplaceAnalyticsStore.getNeighbourhoodBreakdown();
  const propertyTypeData = MarketplaceAnalyticsStore.getPropertyTypeBreakdown();

  const getRetentionWidthClass = (pct: number) => {
    if (pct >= 95) return 'w-full';
    if (pct >= 85) return 'w-11/12';
    if (pct >= 75) return 'w-3/4';
    if (pct >= 60) return 'w-3/5';
    if (pct >= 50) return 'w-1/2';
    if (pct >= 33) return 'w-1/3';
    if (pct >= 20) return 'w-1/5';
    if (pct > 0) return 'w-1/12';
    return 'w-0';
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & PRIVACY BANNER */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] rounded-xl border border-teal-500/25">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
                Marketplace Analytics
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Real-time full-funnel conversion telemetry, operational velocity, and search-to-move-in metrics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-emerald-500/25 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-emerald-400" />
              <span>Live Engine Synced</span>
            </div>
            {countActiveFilters > 0 && (
              <button
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold roomee-glass-card hover:bg-white/95 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="tabular-nums">Reset ({countActiveFilters})</span>
              </button>
            )}
          </div>
        </div>

        {/* STRICT PRIVACY BANNER */}
        <div className={`p-3.5 sm:p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          activeLandlord
            ? 'bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-amber-950/90 border-amber-500/35 text-amber-100'
            : 'bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] border-teal-500/30 text-slate-100'
        }`}>
          <div className="flex items-start sm:items-center gap-2.5">
            <div className={`p-1.5 rounded-lg shrink-0 ${activeLandlord ? 'bg-amber-500/20 text-amber-300' : 'bg-white/10 text-[#14B8A6]'}`}>
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold uppercase tracking-wider text-[11px] text-amber-300">
                  {activeLandlord ? 'Scoped Landlord Privacy Isolation' : 'Multi-Tenant Data Isolation Active'}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-emerald-300 font-semibold">
                  Row-Level Partition
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                {activeLandlord ? (
                  <>
                    Telemetry strictly scoped to <span className="font-bold text-white underline">{activeLandlord.name}</span>. Competing landlords&apos; unit views, private earnings, and drop-off figures are cryptographically withheld and isolated.
                  </>
                ) : (
                  <>
                    Platform-wide aggregated telemetry. By constitutional platform rule, <strong>no individual landlord&apos;s private analytics are leaked or exposed to competing landlords.</strong>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="text-[11px] text-slate-300 shrink-0 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Anti-Leakage Guard v2.4</span>
          </div>
        </div>
      </div>

      {/* 2. COMPREHENSIVE MULTI-DIMENSIONAL FILTER BAR */}
      <div className="roomee-glass-panel p-4 rounded-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
              Marketplace Dimensions &amp; Segmentation
            </span>
          </div>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {countActiveFilters === 0 ? 'Showing All Geographies & Portfolios' : `${countActiveFilters} active filter(s)`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Date Range
            </label>
            <select
              value={filters.datePreset}
              onChange={(e) => handleFilterChange({ datePreset: e.target.value as AnalyticsDatePreset })}
              className="roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="last_7_days">Last 7 Days</option>
              <option value="last_30_days">Last 30 Days</option>
              <option value="last_90_days">Last 90 Days</option>
              <option value="year_to_date">Year to Date</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              County
            </label>
            <select
              value={filters.county}
              onChange={(e) => {
                const val = e.target.value;
                handleFilterChange({
                  county: val,
                  town: 'ALL',
                  neighbourhood: 'ALL',
                });
              }}
              className="roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer"
            >
              <option value="ALL">All Counties</option>
              {KENYA_GEOGRAPHY.map((g) => (
                <option key={g.county} value={g.county}>
                  {g.county}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Town
            </label>
            <select
              value={filters.town}
              disabled={filters.county === 'ALL'}
              onChange={(e) => {
                handleFilterChange({
                  town: e.target.value,
                  neighbourhood: 'ALL',
                });
              }}
              className={`roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl ${
                filters.county === 'ALL' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <option value="ALL">All Towns</option>
              {availableTowns.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Neighbourhood
            </label>
            <select
              value={filters.neighbourhood}
              disabled={filters.town === 'ALL'}
              onChange={(e) => handleFilterChange({ neighbourhood: e.target.value })}
              className={`roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl ${
                filters.town === 'ALL' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <option value="ALL">All Neighbourhoods</option>
              {availableNeighbourhoods.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Property Type
            </label>
            <select
              value={filters.propertyType}
              onChange={(e) => handleFilterChange({ propertyType: e.target.value as PropertyTypeFilter })}
              className="roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer"
            >
              <option value="ALL">All Types</option>
              <option value="Bedsitter">Bedsitter</option>
              <option value="Studio">Studio</option>
              <option value="1 Bedroom">1 Bedroom</option>
              <option value="2 Bedroom">2 Bedroom</option>
              <option value="3 Bedroom+">3 Bedroom+</option>
              <option value="Commercial">Commercial</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Price Band
            </label>
            <select
              value={filters.priceBand}
              onChange={(e) => handleFilterChange({ priceBand: e.target.value as PriceBandFilter })}
              className="roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer"
            >
              <option value="ALL">All Price Bands</option>
              <option value="BAND_UNDER_15K">&lt; KSh 15,000</option>
              <option value="BAND_15K_30K">KSh 15k - 30k</option>
              <option value="BAND_30K_60K">KSh 30k - 60k</option>
              <option value="BAND_60K_100K">KSh 60k - 100k</option>
              <option value="BAND_OVER_100K">&gt; KSh 100,000</option>
            </select>
          </div>

          <div className="relative">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1 flex items-center justify-between">
              <span>Landlord</span>
              <Lock className="w-2.5 h-2.5 text-[#F59E0B]" />
            </label>
            <select
              value={filters.landlordId}
              onChange={(e) => handleFilterChange({ landlordId: e.target.value })}
              className={`roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer ${
                filters.landlordId !== 'ALL' ? 'border-amber-400/70' : ''
              }`}
            >
              <option value="ALL">All Landlords (Aggregated)</option>
              {REGISTERED_LANDLORDS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
              Agency
            </label>
            <select
              value={filters.agencyId}
              onChange={(e) => handleFilterChange({ agencyId: e.target.value })}
              className={`roomee-glass-input w-full text-xs font-semibold py-2 px-2.5 rounded-xl cursor-pointer ${
                filters.agencyId !== 'ALL' ? 'border-teal-400/70' : ''
              }`}
            >
              <option value="ALL">All Agencies</option>
              {REGISTERED_AGENCIES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3. THE 13 KEY METRICS GRID */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2">
            <span>Primary Marketplace Metrics</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]">
              13 Core KPIs
            </span>
          </h2>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Filtered Period: {filters.datePreset.replace(/_/g, ' ').toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">1. Searches</span>
              <Search className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.searches.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold flex items-center gap-0.5 tabular-nums">
                <TrendingUp className="w-3 h-3" />
                <span>+{metrics.deltas.searches}% vs prior</span>
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Total search queries</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">2. Impressions</span>
              <Eye className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.propertyImpressions.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold flex items-center gap-0.5 tabular-nums">
                <TrendingUp className="w-3 h-3" />
                <span>+{metrics.deltas.propertyImpressions}% vs prior</span>
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Cards shown in feeds/map</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">3. Detail Views</span>
              <FileText className="w-3.5 h-3.5 text-violet-500" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.propertyDetailViews.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {((metrics.propertyDetailViews / (metrics.propertyImpressions || 1)) * 100).toFixed(1)}% CTR
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Full dossier clicks</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">4. View Now Requests</span>
              <Compass className="w-3.5 h-3.5 text-[#F59E0B]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#F59E0B] dark:text-amber-300 tabular-nums">
                {metrics.viewNowRequests.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold flex items-center gap-0.5 tabular-nums">
                <TrendingUp className="w-3 h-3" />
                <span>+{metrics.deltas.viewNowRequests}% vs prior</span>
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Instant tours submitted</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">5. Host Acceptance</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums">
                {metrics.hostAcceptanceRate}%
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {metrics.matchedViewings} dispatches accepted
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Host dispatch rate</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">6. Avg Match Time</span>
              <Clock className="w-3.5 h-3.5 text-[#14B8A6]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                {metrics.avgMatchTimeMinutes} min
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold">
                SLA: &lt; 3.0 min (Met)
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Request to host match</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">7. Avg Arrival Time</span>
              <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.avgHostArrivalTimeMinutes} min
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                Host en route to door
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Acceptance to gate</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">8. Completed Tours</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.completedViewings.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold">
                Verified with GPS pin
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Physical visits finished</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">9. Reservations</span>
              <Bookmark className="w-3.5 h-3.5 text-[#F59E0B]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {metrics.reservations.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold flex items-center gap-0.5 tabular-nums">
                <TrendingUp className="w-3 h-3" />
                <span>+{metrics.deltas.reservations}% vs prior</span>
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">24hr holds placed</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">10. Res. Conversion</span>
              <Percent className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                {metrics.reservationConversionRate}%
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                Holds per viewing
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Tours converting to holds</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">11. Payment Success</span>
              <CreditCard className="w-3.5 h-3.5 text-[#16A34A]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums">
                {metrics.paymentSuccessRate}%
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                M-Pesa STK + Card
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Escrow settlement clear</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">12. Cancellation Rate</span>
              <XCircle className="w-3.5 h-3.5 text-[#DC2626]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#DC2626] dark:text-rose-400 tabular-nums">
                {metrics.cancellationRate}%
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                Pre-arrival cancellations
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Hunter/host aborts</span>
          </div>

          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
              <span className="text-[10px] font-bold uppercase tracking-wider">13. No-Show Rate</span>
              <UserX className="w-3.5 h-3.5 text-[#DC2626]" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-[#DC2626] dark:text-rose-400 tabular-nums">
                {metrics.noShowRate}%
              </div>
              <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold tabular-nums">
                Industry avg: 14.5%
              </div>
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Dispatched non-arrivals</span>
          </div>

          <div className="p-3.5 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl border border-teal-500/30 shadow-md flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-300">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Gross Transaction Value
              </span>
              <DollarSign className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="my-1.5">
              <div className="text-lg font-bold text-white tabular-nums">
                KSh {(metrics.grossTransactionValueKsh / 1000).toFixed(0)}k
              </div>
              <div className="text-[10px] text-slate-300 tabular-nums">
                {metrics.moveInCompleted} move-ins completed
              </div>
            </div>
            <span className="text-[10px] text-slate-300">Filtered escrow value</span>
          </div>
        </div>
      </div>

      {/* 4. TABS NAVIGATION */}
      <div className="roomee-glass-panel p-2 rounded-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('funnel')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'funnel'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>8-Stage Conversion Funnel</span>
          </button>

          <button
            onClick={() => setActiveTab('demand_insights')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'demand_insights'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${activeTab === 'demand_insights' ? 'text-white fill-white' : 'text-[#DC2626] fill-rose-500'}`} />
            <span>Demand Insights &amp; Heatmap</span>
          </button>

          <button
            onClick={() => setActiveTab('host_coverage')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'host_coverage'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${activeTab === 'host_coverage' ? 'text-white' : 'text-indigo-500'}`} />
            <span>Host Coverage &amp; Recruitment</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#DC2626] text-white font-bold">
              Deficits
            </span>
          </button>

          <button
            onClick={() => setActiveTab('geo')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'geo'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Geographic Velocity</span>
          </button>

          <button
            onClick={() => setActiveTab('property_types')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'property_types'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Property Types &amp; Demand</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy_audit')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'privacy_audit'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Shield className={`w-3.5 h-3.5 ${activeTab === 'privacy_audit' ? 'text-white' : 'text-[#F59E0B]'}`} />
            <span>Privacy &amp; Multi-Tenant Audit Trail</span>
          </button>
        </div>

        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] hidden xl:inline pr-2 shrink-0 tabular-nums">
          Overall Funnel Conversion: <strong className="text-[#16A34A] dark:text-emerald-400">{metrics.overallFunnelConversionRate}%</strong>
        </span>
      </div>

      {/* 5. TAB 1: 8-STAGE CONVERSION FUNNEL */}
      {activeTab === 'funnel' && (
        <div className="space-y-4">
          <div className="roomee-glass-panel p-5 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Marketplace End-to-End Funnel Progression
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Step-by-step conversion drop-offs from initial hunter search to verified tenant move-in
                </p>
              </div>
              <div className="text-[11px] px-3 py-1.5 rounded-xl bg-slate-900/5 dark:bg-white/10 text-[#0F172A] dark:text-[#F8FAFC] font-bold self-start sm:self-auto tabular-nums">
                Search → Move-In Conversion: {metrics.overallFunnelConversionRate}%
              </div>
            </div>

            <div className="space-y-3">
              {funnelStages.map((stage, idx) => {
                const isFirst = idx === 0;
                const isSelected = selectedFunnelStage?.stageId === stage.stageId;

                const badgeColor =
                  idx === 0 ? 'bg-[#0B1220] text-white' :
                  idx === 1 ? 'bg-indigo-700 text-white' :
                  idx === 2 ? 'bg-sky-700 text-white' :
                  idx === 3 ? 'bg-cyan-700 text-white' :
                  idx === 4 ? 'bg-[#0F766E] text-white' :
                  idx === 5 ? 'bg-[#F59E0B] text-white' :
                  idx === 6 ? 'bg-[#16A34A] text-white' :
                  'bg-emerald-900 text-emerald-300';

                return (
                  <div key={stage.stageId} className="space-y-2">
                    {!isFirst && (
                      <div className="flex items-center justify-center -my-1">
                        <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          <span>↓ {stage.conversionFromPrevious}% converted</span>
                          <span className="text-[#DC2626] dark:text-rose-400">({stage.dropoffRate}% drop-off)</span>
                        </div>
                      </div>
                    )}

                    <div
                      onClick={() => setSelectedFunnelStage(isSelected ? null : stage)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'roomee-glass-card border-[#14B8A6] ring-1 ring-teal-500/30'
                          : 'roomee-glass-card roomee-glass-card-hover'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${badgeColor}`}>
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-wider">
                                {stage.title}
                              </h4>
                              {stage.avgTimeInStageMinutes !== undefined && (
                                <span className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                                  Avg: {stage.avgTimeInStageMinutes > 60
                                    ? `${(stage.avgTimeInStageMinutes / 60).toFixed(1)} hrs`
                                    : `${stage.avgTimeInStageMinutes} min`}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{stage.subtitle}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase block">Volume</span>
                            <span className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                              {stage.count.toLocaleString()}
                            </span>
                          </div>

                          <div className="w-32 hidden sm:block">
                            <div className="flex justify-between text-[10px] text-[#64748B] dark:text-[#94A3B8] mb-1 tabular-nums">
                              <span>Retention</span>
                              <span>{stage.conversionFromPrevious}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-900/10 dark:bg-white/10 rounded-full overflow-hidden">
                              <div
                                className={`h-full bg-[#0F766E] dark:bg-[#14B8A6] rounded-full transition-all duration-500 ${getRetentionWidthClass(stage.conversionFromPrevious)}`}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[#64748B] dark:text-[#94A3B8] bg-slate-900/5 dark:bg-white/5 p-3 rounded-xl">
                          <div className="flex items-center gap-2">
                            <Info className="w-4 h-4 text-[#14B8A6] shrink-0" />
                            <span><strong className="text-[#0F172A] dark:text-[#F8FAFC]">Operational Context:</strong> {stage.highlightNote}</span>
                          </div>
                          <div className="text-[11px] tabular-nums">
                            Drop-off rate: <span className="font-bold text-[#DC2626] dark:text-rose-400">{stage.dropoffRate}%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DEMAND INSIGHTS & MAP HEATMAP */}
      {activeTab === 'demand_insights' && (
        <div className="space-y-4">
          <DemandInsightsView isEmbeddedInAdmin={true} onToast={onToast} />
        </div>
      )}

      {/* HOST COVERAGE & RECRUITMENT ANALYTICS */}
      {activeTab === 'host_coverage' && (
        <AdminHostCoverageAnalyticsView onToast={onToast} />
      )}

      {/* 6. TAB 2: GEOGRAPHIC VELOCITY */}
      {activeTab === 'geo' && (
        <div className="roomee-glass-panel rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Neighbourhood Viewing &amp; Reservation Density
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Performance breakdown across Nairobi metro corridors and secondary towns
              </p>
            </div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">{neighbourhoodData.length} Neighbourhoods</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead className="bg-slate-900/5 dark:bg-white/5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] border-b border-slate-200/70 dark:border-white/10">
                <tr>
                  <th className="py-3 px-4">Neighbourhood</th>
                  <th className="py-3 px-4 text-right">Searches</th>
                  <th className="py-3 px-4 text-right">Detail Views</th>
                  <th className="py-3 px-4 text-right">View Now Requests</th>
                  <th className="py-3 px-4 text-right">Reservations</th>
                  <th className="py-3 px-4 text-right">View-to-Hold %</th>
                  <th className="py-3 px-4 text-right">Gross Transacted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                {neighbourhoodData.map((n) => (
                  <tr key={n.neighbourhood} className="hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 px-4 font-bold flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#14B8A6]" />
                      <span>{n.neighbourhood}</span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{n.searches.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{n.views.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#F59E0B] dark:text-amber-300">
                      {n.requests.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#16A34A] dark:text-emerald-400">
                      {n.reservations.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">
                      {n.conversionRate}%
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">
                      KSh {n.gross.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. TAB 3: PROPERTY TYPES & DEMAND */}
      {activeTab === 'property_types' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="roomee-glass-panel p-5 rounded-2xl space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Property Unit Demand Matrix
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Tour velocity and lease reservations by unit layout
              </p>
            </div>

            <div className="space-y-3">
              {propertyTypeData.map((pt) => (
                <div key={pt.type} className="roomee-glass-card p-3.5 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#0F172A] dark:text-[#F8FAFC] font-bold">{pt.type}</span>
                    <span className="text-[#16A34A] dark:text-emerald-400 font-bold tabular-nums">{pt.reservationRate}% Conversion</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    <div>
                      <span className="block text-[9px] uppercase">Requests</span>
                      <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{pt.requests}</strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase">Completed</span>
                      <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{pt.completed}</strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase">Holds</span>
                      <strong className="text-[#0F766E] dark:text-[#14B8A6]">{pt.reservations}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="roomee-glass-panel p-5 rounded-2xl space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Fulfillment Velocity &amp; Operational SLAs
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Ground host response benchmark across active dispatches
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#16A34A]/10 border border-emerald-500/25 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">Host Dispatch Matching: 1.8 mins</h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    94.2% of instant View Now requests are accepted within 3 minutes by accredited local building hosts or caretakers.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-start gap-3">
                <MapPin className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">Average Arrival Time: 9.4 mins</h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Hosts arrive at compound gates with master access keycards or biometric clearances well within the 15-minute guarantee window.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#F59E0B] dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">Zero Chargeback Escrow Settlement</h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    98.6% of holding deposits complete instantly via direct M-Pesa STK push and are backed by Roomee 24-hr grace inspection escrow.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. TAB 4: PRIVACY & MULTI-TENANT AUDIT TRAIL */}
      {activeTab === 'privacy_audit' && (
        <div className="roomee-glass-panel rounded-2xl overflow-hidden space-y-4">
          <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#F59E0B]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                  Multi-Tenant Cryptographic Partition Audit Logs
                </h3>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Every query, filter application, and scoped landlord investigation is permanently logged to verify that no competitor leakage occurs.
              </p>
            </div>
            <div className="px-3 py-1 rounded-xl bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-emerald-500/25 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero Leakage Enforced</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[740px]">
              <thead className="bg-slate-900/5 dark:bg-white/5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] border-b border-slate-200/70 dark:border-white/10">
                <tr>
                  <th className="py-3 px-4">Log ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Admin Operator</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Scoped Entity</th>
                  <th className="py-3 px-4">Isolation Status</th>
                  <th className="py-3 px-4">Audit Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                {privacyLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 px-4 font-bold tabular-nums">{log.id}</td>
                    <td className="py-3 px-4 text-[#64748B] dark:text-[#94A3B8] tabular-nums">{log.timestamp}</td>
                    <td className="py-3 px-4 font-bold">{log.adminName}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F766E] dark:text-[#14B8A6]">{log.action}</td>
                    <td className="py-3 px-4 font-bold">{log.scopedLandlordName}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.isolationStatus === 'STRICT_PARTITION_ENFORCED'
                          ? 'bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 border border-amber-500/25'
                          : 'bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]'
                      }`}>
                        {log.isolationStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#64748B] dark:text-[#94A3B8] max-w-xs truncate">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

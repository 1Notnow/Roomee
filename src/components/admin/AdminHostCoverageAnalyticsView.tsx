import React, { useState, useEffect } from 'react';
import {
  Users,
  Eye,
  Clock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  MapPin,
  Building,
  ShieldCheck,
  Search,
  Filter,
  Plus,
  Briefcase,
  DollarSign,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  Sparkles,
  Phone,
  Layers,
  X,
  Send,
  Navigation,
  Download,
  Flame,
  Check
} from 'lucide-react';
import {
  HostCoverageStore,
  AreaHostCoverageRecord,
  HostCoverageAggregateKPIs,
  RecruitmentCampaign,
  CoverageHealth,
  DemandTier,
  HostSupplyTier
} from '../../data/hostCoverageDb.ts';

interface AdminHostCoverageAnalyticsViewProps {
  onToast: (msg: string) => void;
}

export const AdminHostCoverageAnalyticsView: React.FC<AdminHostCoverageAnalyticsViewProps> = ({
  onToast,
}) => {
  const [areas, setAreas] = useState<AreaHostCoverageRecord[]>(() => HostCoverageStore.getAreas());
  const [kpis, setKpis] = useState<HostCoverageAggregateKPIs>(() => HostCoverageStore.getKPIs());
  const [campaigns, setCampaigns] = useState<RecruitmentCampaign[]>(() => HostCoverageStore.getCampaigns());

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<'ALL' | CoverageHealth>('ALL');
  const [countyFilter, setCountyFilter] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'matrix' | 'deficit_radar' | 'campaigns'>('matrix');

  // Selected Area for detailed inspection drawer
  const [selectedArea, setSelectedArea] = useState<AreaHostCoverageRecord | null>(null);

  // Recruitment Campaign Modal State
  const [recruitmentModalArea, setRecruitmentModalArea] = useState<AreaHostCoverageRecord | null>(null);
  const [campaignTargetCount, setCampaignTargetCount] = useState<number>(3);
  const [campaignRoleType, setCampaignRoleType] = useState<'Caretaker' | 'Agent' | 'Roaming Host'>('Caretaker');
  const [campaignOpsLead, setCampaignOpsLead] = useState<string>('Kariuki Evans (Field Ops)');
  const [campaignNotes, setCampaignNotes] = useState<string>('');

  useEffect(() => {
    const unsub = HostCoverageStore.subscribe(() => {
      setAreas(HostCoverageStore.getAreas());
      setKpis(HostCoverageStore.getKPIs());
      setCampaigns(HostCoverageStore.getCampaigns());
      if (selectedArea) {
        const updated = HostCoverageStore.getAreaById(selectedArea.areaId);
        if (updated) setSelectedArea(updated);
      }
    });
    return () => unsub();
  }, [selectedArea]);

  // Filtered areas
  const filteredAreas = areas.filter((a) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        a.areaName.toLowerCase().includes(q) ||
        a.county.toLowerCase().includes(q) ||
        a.subCounty.toLowerCase().includes(q) ||
        a.primaryPropertyClusters.some((c) => c.toLowerCase().includes(q));
      if (!match) return false;
    }
    if (healthFilter !== 'ALL' && a.coverageHealth !== healthFilter) {
      return false;
    }
    if (countyFilter !== 'ALL' && !a.county.includes(countyFilter)) {
      return false;
    }
    return true;
  });

  const criticalDeficitAreas = areas.filter(
    (a) => a.propertyDemandStatus === 'HIGH' && (a.hostCoverageStatus === 'CRITICAL_LOW' || a.hostCoverageStatus === 'LOW')
  );

  const handleCreateCampaignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recruitmentModalArea) return;

    HostCoverageStore.createRecruitmentCampaign(
      recruitmentModalArea.areaId,
      campaignTargetCount,
      campaignRoleType,
      campaignNotes || `Aggressive caretaker recruitment in ${recruitmentModalArea.areaName} targeting ${recruitmentModalArea.primaryPropertyClusters.join(', ')}.`,
      campaignOpsLead
    );

    onToast(`Recruitment campaign created for ${recruitmentModalArea.areaName}`);
    setRecruitmentModalArea(null);
    setCampaignNotes('');
  };

  const handleDispatchRoamingHost = (areaId: string, areaName: string) => {
    HostCoverageStore.dispatchRoamingHost(areaId);
    onToast(`Dispatched Mobile Roaming Host to ${areaName}. Match time reduced.`);
  };

  const handleToggleHostStatus = (areaId: string, hostId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ONLINE' ? 'OFFLINE' : 'ONLINE';
    HostCoverageStore.markHostStatus(areaId, hostId, nextStatus);
    onToast(`Host status changed to ${nextStatus}`);
  };

  return (
    <div className="space-y-5 animate-fade-in text-slate-800 dark:text-slate-200">
      {/* 1. RESTRICTED INTERNAL CONFIDENTIALITY BANNER */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl p-5 border border-white/15 shadow-lg relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold uppercase tracking-wider">
                Internal Ops Only
              </span>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30 text-[10px] font-bold">
                Supply Liquidity &amp; Recruiter Radar
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Marketplace Host Coverage Analytics
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Real-time monitoring of instant tour capacity. Isolates high property demand zones
              suffering from low host coverage to target caretaker and agent onboarding.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onToast('Exporting Host Coverage & Recruitment Priority Report (CSV)...');
              }}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-slate-100 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-white/15 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const highPriority = criticalDeficitAreas[0];
                if (highPriority) {
                  setRecruitmentModalArea(highPriority);
                  setCampaignTargetCount(highPriority.recommendedRecruitmentCount);
                }
              }}
              className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#14B8A6] hover:text-[#0B1220] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 border border-[#14B8A6]/40 shadow-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Recruitment Drive</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. TOP 4 CORE METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Properties offering View Now */}
        <div className="roomee-glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Properties Offering View Now
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {kpis.totalPropertiesOfferingViewNow}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
              +18% this month
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Across 10 active Nairobi &amp; Kiambu clusters
          </p>
        </div>

        {/* Metric 2: Online authorized hosts */}
        <div className="roomee-glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Online Authorized Hosts
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {kpis.totalOnlineAuthorizedHosts}
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
              Caretakers &amp; Agents
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {kpis.caretakersNeededMarketplace} additional recruits needed for full parity
          </p>
        </div>

        {/* Metric 3: Average matching time */}
        <div className="roomee-glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Average Matching Time
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {kpis.marketplaceAvgMatchingTimeMins}
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400 ml-1">mins</span>
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
              Target &lt; 3.0m
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Hunter request broadcast to host acceptance
          </p>
        </div>

        {/* Metric 4: Unfulfilled viewing requests */}
        <div className="roomee-glass-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Unfulfilled Viewing Requests
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {kpis.totalUnfulfilledViewingRequests}
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 tabular-nums">
              {kpis.unfulfilledRequestRate}% rate
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            ~KSh {kpis.estimatedLostGTVKsh.toLocaleString()} potential lost conversion
          </p>
        </div>
      </div>

      {/* 3. CRITICAL DEFICIT CALLOUT: HIGH DEMAND / LOW COVERAGE RADAR */}
      <div className="roomee-glass-panel border border-rose-500/30 bg-rose-500/5 dark:bg-rose-500/10 rounded-2xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                Critical Recruitment Gaps Identified ({criticalDeficitAreas.length} Areas)
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
              These areas exhibit <strong className="text-slate-900 dark:text-white font-bold">HIGH PROPERTY DEMAND</strong> from prospective hunters but suffer from <strong className="text-rose-700 dark:text-rose-300 font-bold">CRITICAL LOW HOST COVERAGE</strong>. Hunters wait up to 11 minutes or abandon tours completely due to lack of an on-site building caretaker.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {criticalDeficitAreas.map((area) => (
              <button
                type="button"
                key={area.areaId}
                onClick={() => setSelectedArea(area)}
                className="roomee-glass-card-hover px-3 py-2 rounded-xl border border-rose-500/30 text-left cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate max-w-[140px]">
                  {area.areaName.split('/')[0]}
                </div>
                <div className="text-[10px] text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                  {area.unfulfilledRequestsCount} unfulfilled · Needs {area.recommendedRecruitmentCount} hosts
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. NAVIGATION SUB-TABS & FILTERS */}
      <div className="roomee-glass-panel flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 rounded-2xl">
        {/* Left: Tab selection */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'matrix'
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Coverage Matrix ({filteredAreas.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('deficit_radar')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'deficit_radar'
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-rose-500" />
            <span>Deficit Radar</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-500 text-white font-bold tabular-nums">
              {criticalDeficitAreas.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'campaigns'
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Active Campaigns ({campaigns.length})</span>
          </button>
        </div>

        {/* Right: Search & Health Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value as any)}
            className="roomee-glass-input text-xs rounded-xl px-2.5 py-2 font-semibold cursor-pointer"
          >
            <option value="ALL">All Health Statuses</option>
            <option value="CRITICAL_DEFICIT">Critical Deficit</option>
            <option value="MODERATE_DEFICIT">Moderate Deficit</option>
            <option value="BALANCED">Balanced</option>
            <option value="OPTIMAL">Optimal</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search area, cluster..."
              className="roomee-glass-input w-full pl-8 pr-3 py-2 text-xs rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* 5. TAB 1: AREA COVERAGE MATRIX TABLE */}
      {activeTab === 'matrix' && (
        <div className="roomee-glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Area &amp; Neighborhood</th>
                  <th className="py-3 px-3">Demand vs Supply</th>
                  <th className="py-3 px-3">Properties (View Now)</th>
                  <th className="py-3 px-3">Authorized Hosts</th>
                  <th className="py-3 px-3">Avg Match Time</th>
                  <th className="py-3 px-3">Unfulfilled Requests</th>
                  <th className="py-3 px-3">Recruitment Target</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {filteredAreas.map((area) => {
                  const isCritical = area.coverageHealth === 'CRITICAL_DEFICIT';

                  return (
                    <tr
                      key={area.areaId}
                      className={`hover:bg-slate-100/50 dark:hover:bg-white/[0.04] transition-colors ${
                        isCritical ? 'bg-rose-500/[0.03]' : ''
                      }`}
                    >
                      {/* Area */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{area.areaName}</span>
                          {isCritical && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {area.county} · {area.subCounty}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]">
                          Clusters: {area.primaryPropertyClusters.slice(0, 2).join(', ')}...
                        </div>
                      </td>

                      {/* Demand vs Supply */}
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold inline-block w-fit ${
                              area.propertyDemandStatus === 'HIGH'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            DEMAND: {area.propertyDemandStatus}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold inline-block w-fit ${
                              area.hostCoverageStatus === 'CRITICAL_LOW'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                                : area.hostCoverageStatus === 'LOW'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            SUPPLY: {area.hostCoverageStatus.replace('_', ' ')}
                          </span>
                        </div>
                      </td>

                      {/* Properties offering View Now */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {area.propertiesOfferingViewNow} units
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {area.weeklyHunterSearches} weekly searches
                        </div>
                      </td>

                      {/* Online Authorized Hosts */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              area.onlineAuthorizedHosts > 0 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span className="font-bold text-slate-900 dark:text-white">
                            {area.onlineAuthorizedHosts} online
                          </span>
                          <span className="text-[11px] text-slate-400">
                            ({area.totalRegisteredHosts} total)
                          </span>
                        </div>
                      </td>

                      {/* Average Matching Time */}
                      <td className="py-3 px-3">
                        <span
                          className={`font-bold tabular-nums ${
                            area.avgMatchingTimeMins > 6
                              ? 'text-rose-600 dark:text-rose-400'
                              : area.avgMatchingTimeMins > 3
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {area.avgMatchingTimeMins} mins
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {area.avgMatchingTimeMins > 6 ? 'Excessive delay' : 'Good response'}
                        </div>
                      </td>

                      {/* Unfulfilled Requests */}
                      <td className="py-3 px-3 tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-bold ${
                              area.unfulfilledRequestsCount > 10
                                ? 'text-rose-600 dark:text-rose-400'
                                : area.unfulfilledRequestsCount > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {area.unfulfilledRequestsCount}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ({area.unfulfilledRatePercent}%)
                          </span>
                        </div>
                      </td>

                      {/* Recruitment Target */}
                      <td className="py-3 px-3">
                        {area.recommendedRecruitmentCount > 0 ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-lg bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 text-[10px] font-bold tabular-nums">
                              +{area.recommendedRecruitmentCount} Caretakers
                            </span>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              ~KSh {area.projectedMonthlyHostEarningsKsh.toLocaleString()}/mo est.
                            </div>
                          </div>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px] flex items-center gap-1">
                            <Check className="w-3 h-3 stroke-[3]" /> Fully Staffed
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {area.recommendedRecruitmentCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setRecruitmentModalArea(area);
                                setCampaignTargetCount(area.recommendedRecruitmentCount);
                              }}
                              className="px-2.5 py-1 bg-teal-500/15 hover:bg-teal-500/25 text-[#0F766E] dark:text-[#14B8A6] rounded-lg text-[11px] font-bold border border-[#14B8A6]/30 transition-colors cursor-pointer"
                              title="Start Field Recruitment Campaign"
                            >
                              Recruit
                            </button>
                          )}

                          {isCritical && (
                            <button
                              type="button"
                              onClick={() => handleDispatchRoamingHost(area.areaId, area.areaName)}
                              className="px-2 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 rounded-lg text-[10px] font-bold border border-amber-500/30 transition-colors cursor-pointer"
                              title="Dispatch Mobile Roaming Host to cover this zone"
                            >
                              Dispatch
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedArea(area)}
                            className="px-2.5 py-1 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. TAB 2: DEFICIT RADAR (High Property Demand & Low Host Coverage Cards) */}
      {activeTab === 'deficit_radar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {criticalDeficitAreas.map((area) => (
            <div
              key={area.areaId}
              className="roomee-glass-panel rounded-2xl p-5 border border-rose-500/35 relative overflow-hidden flex flex-col justify-between"
            >
              <div className="absolute top-0 right-0 px-3 py-1 bg-rose-600 text-white text-[10px] font-bold uppercase rounded-bl-xl tabular-nums">
                Priority Score: {area.recruitmentPriorityScore}/100
              </div>

              <div>
                <div className="flex items-center gap-2 pr-28">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {area.areaName}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {area.county} · {area.subCounty}
                </p>

                {/* Demand & Supply Badges */}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-[10px] tabular-nums">
                    HIGH DEMAND ({area.weeklyHunterSearches} searches/wk)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 text-rose-800 dark:text-rose-300 font-bold text-[10px] border border-rose-500/30 tabular-nums">
                    CRITICAL LOW HOSTS ({area.onlineAuthorizedHosts} Online)
                  </span>
                </div>

                {/* Key Metrics Grid */}
                <div className="roomee-glass-card grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl text-center">
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">View Now</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                      {area.propertiesOfferingViewNow}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">Match Delay</div>
                    <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                      {area.avgMatchingTimeMins} mins
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">Lost Requests</div>
                    <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                      {area.unfulfilledRequestsCount} ({area.unfulfilledRatePercent}%)
                    </div>
                  </div>
                </div>

                {/* Target Building Clusters */}
                <div className="mt-4">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block">
                    Target Canvassing Clusters:
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {area.primaryPropertyClusters.map((cluster, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-medium"
                      >
                        {cluster}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Recruiter Pitch Guidance */}
                <div className="mt-3 p-3 bg-teal-500/10 rounded-xl border border-[#14B8A6]/30 text-[11px] text-slate-800 dark:text-slate-200">
                  <div className="font-bold flex items-center gap-1.5 text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Caretaker Pitch: Earn KSh {area.projectedMonthlyHostEarningsKsh.toLocaleString()}/mo</span>
                  </div>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300 text-[10px]">
                    Resident caretakers in {area.areaName} can earn ~KSh 500 per verified tour + move-in bonuses without leaving their building grounds.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleDispatchRoamingHost(area.areaId, area.areaName)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Navigation className="w-3 h-3" />
                  <span>Dispatch Roaming Host</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedArea(area)}
                    className="roomee-glass-card-hover px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    View Logs
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecruitmentModalArea(area);
                      setCampaignTargetCount(area.recommendedRecruitmentCount);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Launch Campaign (+{area.recommendedRecruitmentCount})</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. TAB 3: ACTIVE RECRUITMENT CAMPAIGNS */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Field Operations Recruitment Campaigns
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active caretaker and agent recruiting drives deployed by Roomee expansion ops
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const high = criticalDeficitAreas[0] || areas[0];
                setRecruitmentModalArea(high);
                setCampaignTargetCount(high.recommendedRecruitmentCount);
              }}
              className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Initiate New Campaign</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="roomee-glass-card rounded-2xl p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300 tabular-nums">
                      {camp.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                      {camp.status}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-2">
                    {camp.areaName}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                      Target: +{camp.targetCount} {camp.roleType}s
                    </span>
                    <span>·</span>
                    <span>Assigned: {camp.assignedOpsLead}</span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 bg-slate-100/70 dark:bg-white/5 p-2.5 rounded-xl border border-slate-200/60 dark:border-white/10">
                    {camp.notes}
                  </p>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Est. Host Pay: KSh {camp.estimatedEarnings.toLocaleString()}/mo</span>
                    <span>Started: {camp.createdAt}</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Targeting: {camp.leadTargetClusters.join(', ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToast(`Campaign ${camp.id} marked as progressing. 2 caretakers interview pending.`)}
                    className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
                  >
                    Log Interview →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. AREA INSPECTOR SLIDE-OUT DRAWER / MODAL */}
      {selectedArea && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-3xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col animate-slide-up">
            {/* Header */}
            <div className="p-5 border-b border-white/15 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold uppercase">
                    Zone Coverage Audit
                  </span>
                  <span className="text-xs text-slate-300 tabular-nums">
                    ID: {selectedArea.areaId}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white mt-1">
                  {selectedArea.areaName} ({selectedArea.county})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArea(null)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-5 overflow-y-auto space-y-5 no-scrollbar">
              {/* Snapshot Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="roomee-glass-card p-3 rounded-xl">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">View Now Properties</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedArea.propertiesOfferingViewNow}
                  </div>
                  <div className="text-[10px] text-slate-400 tabular-nums">{selectedArea.totalVacantUnits} vacant units</div>
                </div>
                <div className="roomee-glass-card p-3 rounded-xl">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Online Hosts</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {selectedArea.onlineAuthorizedHosts} / {selectedArea.totalRegisteredHosts}
                  </div>
                  <div className="text-[10px] text-slate-400">Authorized Caretakers</div>
                </div>
                <div className="roomee-glass-card p-3 rounded-xl">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Avg Match Time</div>
                  <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                    {selectedArea.avgMatchingTimeMins} mins
                  </div>
                  <div className="text-[10px] text-slate-400">Hunter tap to accept</div>
                </div>
                <div className="roomee-glass-card p-3 rounded-xl">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">Unfulfilled Requests</div>
                  <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                    {selectedArea.unfulfilledRequestsCount}
                  </div>
                  <div className="text-[10px] text-slate-400 tabular-nums">{selectedArea.unfulfilledRatePercent}% fail rate</div>
                </div>
              </div>

              {/* Unfulfilled Requests Log */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                    <span>Recent Unfulfilled Viewing Requests ({selectedArea.recentUnfulfilledLogs.length})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400">Past 7 days incident log</span>
                </div>

                {selectedArea.recentUnfulfilledLogs.length > 0 ? (
                  <div className="space-y-2">
                    {selectedArea.recentUnfulfilledLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {log.propertyTitle} ({log.propertyUnit})
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">{log.requestedAt}</span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-300 text-[11px]">
                          <strong>Failure Reason:</strong>{' '}
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">
                            {log.failureReason.replace(/_/g, ' ')}
                          </span>{' '}
                          (Timeout: {log.timeoutMins} mins)
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          &ldquo;{log.hunterOutcome}&rdquo; · {log.hunterRef}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/30 text-center text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    ✓ Zero unfulfilled viewing requests recorded in this zone for the past 7 days.
                  </div>
                )}
              </div>

              {/* Registered Hosts Roster in this Zone */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                    <span>Zone Caretakers &amp; Host Roster ({selectedArea.registeredHosts.length})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400">Real-time status</span>
                </div>

                {selectedArea.registeredHosts.length > 0 ? (
                  <div className="roomee-glass-card divide-y divide-slate-200/70 dark:divide-white/10 rounded-2xl overflow-hidden">
                    {selectedArea.registeredHosts.map((host) => (
                      <div
                        key={host.hostId}
                        className="p-3 flex items-center justify-between gap-2 hover:bg-slate-100/50 dark:hover:bg-white/5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{host.name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold ${
                                host.status === 'ONLINE'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {host.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {host.role} · {host.assignedBuilding} · {host.rating}★ ({host.completedViewings30d} tours)
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleHostStatus(selectedArea.areaId, host.hostId, host.status)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                              host.status === 'ONLINE'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                            }`}
                          >
                            Set {host.status === 'ONLINE' ? 'Offline' : 'Online'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-amber-500/10 rounded-xl border border-amber-500/30 text-center text-xs text-amber-800 dark:text-amber-300 font-medium">
                    Zero resident caretakers currently registered in this area. Field recruitment needed.
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200/70 dark:border-white/10 bg-slate-100/70 dark:bg-white/5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Recommended Recruits: <strong className="text-slate-900 dark:text-white">+{selectedArea.recommendedRecruitmentCount} hosts</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedArea(null)}
                  className="roomee-glass-card-hover px-3.5 py-1.5 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecruitmentModalArea(selectedArea);
                    setCampaignTargetCount(selectedArea.recommendedRecruitmentCount);
                    setSelectedArea(null);
                  }}
                  className="px-3.5 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Create Recruitment Brief
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. RECRUITMENT CAMPAIGN CREATION MODAL */}
      {recruitmentModalArea && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-xl rounded-2xl overflow-hidden animate-slide-up">
            <div className="p-5 border-b border-white/15 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-lg bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30 text-[10px] font-bold uppercase">
                  Field Operations Drive
                </span>
                <h3 className="text-base font-bold text-white mt-1">
                  Launch Caretaker Recruitment: {recruitmentModalArea.areaName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRecruitmentModalArea(null)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaignSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1.5">Target Role</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Caretaker', 'Agent', 'Roaming Host'] as const).map((role) => (
                    <button
                      type="button"
                      key={role}
                      onClick={() => setCampaignRoleType(role)}
                      className={`py-2 text-center rounded-xl font-bold border transition-colors cursor-pointer ${
                        campaignRoleType === role
                          ? 'bg-[#0F766E] text-white border-[#14B8A6] shadow-xs'
                          : 'roomee-glass-card text-slate-700 dark:text-slate-300 hover:border-[#14B8A6]/40'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Caretakers to Onboard
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={campaignTargetCount}
                    onChange={(e) => setCampaignTargetCount(parseInt(e.target.value) || 1)}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Projected Host Pay
                  </label>
                  <div className="roomee-glass-card px-3 py-2 rounded-xl font-bold text-slate-900 dark:text-white tabular-nums">
                    KSh {recruitmentModalArea.projectedMonthlyHostEarningsKsh.toLocaleString()}/mo
                  </div>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Assigned Field Lead
                </label>
                <input
                  type="text"
                  value={campaignOpsLead}
                  onChange={(e) => setCampaignOpsLead(e.target.value)}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Target Canvassing Notes &amp; Clusters
                </label>
                <textarea
                  rows={3}
                  value={campaignNotes}
                  onChange={(e) => setCampaignNotes(e.target.value)}
                  placeholder={`e.g. Canvassing buildings along ${recruitmentModalArea.primaryPropertyClusters.join(', ')}. Target caretakers with smartphone WhatsApp capability.`}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecruitmentModalArea(null)}
                  className="roomee-glass-card-hover px-4 py-2 text-slate-700 dark:text-slate-200 font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold rounded-xl cursor-pointer shadow-xs"
                >
                  Deploy Field Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

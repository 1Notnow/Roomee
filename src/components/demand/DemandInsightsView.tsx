import React, { useState, useEffect } from 'react';
import {
  Flame,
  TrendingUp,
  MapPin,
  Search,
  Building,
  DollarSign,
  Shield,
  ShieldCheck,
  Lock,
  Layers,
  Info,
  ChevronRight,
  Filter,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Plus,
  HelpCircle,
  EyeOff,
  UserCheck
} from 'lucide-react';
import {
  DemandInsightsStore,
  AreaDemandRecord,
  DemandFilterState,
  CustomerPrivacyGuarantee
} from '../../data/demandInsightsDb.ts';

interface DemandInsightsViewProps {
  onAddProperty?: () => void;
  onToast?: (msg: string) => void;
  isEmbeddedInAdmin?: boolean;
}

export const DemandInsightsView: React.FC<DemandInsightsViewProps> = ({
  onAddProperty,
  onToast,
  isEmbeddedInAdmin = false,
}) => {
  const [records, setRecords] = useState<AreaDemandRecord[]>(() => DemandInsightsStore.getFilteredRecords());
  const [filters, setFilters] = useState<DemandFilterState>(() => DemandInsightsStore.getFilters());
  const [metrics, setMetrics] = useState(() => DemandInsightsStore.getSummaryMetrics());
  const [privacyInfo, setPrivacyInfo] = useState<CustomerPrivacyGuarantee>(() => DemandInsightsStore.getPrivacyGuarantee());

  const [selectedAreaId, setSelectedAreaId] = useState<string>('DEM-01'); // Default to example card
  const [showPrivacyExplainer, setShowPrivacyExplainer] = useState<boolean>(false);
  const [mapLayer, setMapLayer] = useState<'all' | '1bed' | 'bedsitter' | '2bed'>('all');

  useEffect(() => {
    const unsub = DemandInsightsStore.subscribe(() => {
      setRecords(DemandInsightsStore.getFilteredRecords());
      setFilters(DemandInsightsStore.getFilters());
      setMetrics(DemandInsightsStore.getSummaryMetrics());
    });
    return unsub;
  }, []);

  const handleFilter = (partial: Partial<DemandFilterState>) => {
    DemandInsightsStore.setFilters(partial);
    if (onToast) onToast('Demand signals filtered');
  };

  const handleReset = () => {
    DemandInsightsStore.resetFilters();
    if (onToast) onToast('Filters reset to all marketplace corridors');
  };

  const selectedRecord = records.find((r) => r.id === selectedAreaId) || records[0];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. TOP HEADER WITH PERMISSION BADGE */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 border border-rose-200">
                <Flame className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                <span>Marketplace Demand Intelligence</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-mono font-bold border border-emerald-200">
                ✓ Authorized Clearance
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-1">
              Roomee Demand Insights
            </h1>
            <p className="text-xs text-slate-500">
              Aggregated real-time renter search volumes, budget distributions, and supply-demand imbalances across Nairobi
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPrivacyExplainer(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
              <span>Customer Privacy Guard</span>
            </button>

            {onAddProperty && (
              <button
                onClick={onAddProperty}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Add Unit to Capture Demand</span>
              </button>
            )}
          </div>
        </div>

        {/* STRICT PRIVACY BANNER: "Never show landlords exactly which identifiable users searched..." */}
        <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-slate-800 text-amber-400 shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-amber-300 font-mono uppercase tracking-wider">
                  Aggregated Telemetry · Customer Privacy Protected
                </h3>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                  k-Anonymity ≥ 50
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Roomee aggregates high-intent renter search criteria to help landlords price and design units appropriately.
                {' '}<strong>Never show landlords exactly which identifiable users searched particular private criteria unless those users intentionally become leads.</strong>
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right hidden lg:block">
            <div className="text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1 justify-end">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Zero Identity Exposure</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Audited {privacyInfo.lastAuditedTimestamp}
            </div>
          </div>
        </div>
      </div>

      {/* 2. THE PROMINENT EXACT SPECIFICATION CARD (HIGH DEMAND · 1 Bedroom · Preferred Area) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-linear-to-br from-rose-950 via-slate-900 to-slate-950 text-white border-2 border-rose-500/40 shadow-xl relative overflow-hidden">
        {/* Glowing Ambient Glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-rose-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          {/* Top Label & Opportunity Badge */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-rose-600 text-white shadow-xs flex items-center gap-1.5 animate-pulse">
                <Flame className="w-3.5 h-3.5 fill-white" />
                <span>HIGH DEMAND</span>
              </span>
              <span className="text-xs font-mono text-slate-300 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                Corridor #DEM-01
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-mono uppercase tracking-wider">Opportunity:</span>
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider bg-emerald-500 text-slate-950 shadow-sm">
                HIGH
              </span>
            </div>
          </div>

          {/* Primary Specification Details */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 py-2 border-y border-slate-800/80">
            {/* 1. Property Type & Preferred Area */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                Unit Type & Corridor
              </span>
              <div className="text-xl font-bold text-white">
                1 Bedroom
              </div>
              <div className="text-xs font-semibold text-rose-300 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                <span>Preferred Area</span>
              </div>
            </div>

            {/* 2. Typical Search Budget */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                Typical Search Budget
              </span>
              <div className="text-xl font-bold font-mono text-amber-300 tabular-nums">
                KSh 15,000–25,000
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Median willingness: KSh 21,000
              </div>
            </div>

            {/* 3. Recent Aggregated Searches */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                Recent Aggregated Searches
              </span>
              <div className="text-2xl font-bold font-mono text-white tabular-nums flex items-baseline gap-2">
                <span>1,248</span>
                <span className="text-xs font-semibold text-emerald-400 font-sans">+22.4% this mo</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Verified high-intent renters
              </div>
            </div>

            {/* 4. Available Matching Supply */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                Available Matching Supply
              </span>
              <div className="text-2xl font-bold font-mono text-rose-400 tabular-nums flex items-baseline gap-2">
                <span>84</span>
                <span className="text-xs font-bold text-slate-300 font-mono">units listed</span>
              </div>
              <div className="text-[11px] text-amber-300/90 font-mono font-bold">
                14.8x search pressure (Severe Deficit)
              </div>
            </div>
          </div>

          {/* Actionable Strategic Takeaway for Landlords */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Landlord Strategy:</strong> 1 Bedroom units priced at <strong>KSh 18k–22k</strong> in Preferred Area lease in an average of <strong>3.2 days</strong> with zero vacancy loss.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-mono">
                Top Demanded: <strong>Borehole Water, Biometrics, Wi-Fi</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. INTERACTIVE MAP HEATMAP */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4">
        {/* Heatmap Header & Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Marketplace Demand Heatmap
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live spatial search intensity across Nairobi metro & commuter hubs
            </p>
          </div>

          {/* Map Layer Filter */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl self-start md:self-auto">
            {[
              { id: 'all', label: 'All Units' },
              { id: '1bed', label: '1 Bedroom' },
              { id: 'bedsitter', label: 'Bedsitters' },
              { id: '2bed', label: '2 Bedroom' },
            ].map((layer) => (
              <button
                key={layer.id}
                onClick={() => {
                  setMapLayer(layer.id as any);
                  if (layer.id === '1bed') handleFilter({ propertyType: '1 Bedroom' });
                  else if (layer.id === 'bedsitter') handleFilter({ propertyType: 'Bedsitter' });
                  else if (layer.id === '2bed') handleFilter({ propertyType: '2 Bedroom' });
                  else handleFilter({ propertyType: 'ALL' });
                }}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mapLayer === layer.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>
        </div>

        {/* Heatmap Canvas Container */}
        <div className="p-4 sm:p-5 pt-0">
          <div className="relative w-full h-80 sm:h-96 rounded-2xl bg-slate-900 overflow-hidden border border-slate-800 shadow-inner select-none">
            {/* Map Grid Lines Styling */}
            <div 
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, #94a3b8 1px, transparent 0)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Stylized Vector Corridors Background */}
            <svg className="absolute inset-0 w-full h-full opacity-30 stroke-slate-700" fill="none">
              <path d="M 50 180 Q 250 120 450 160 T 800 240" strokeWidth="3" strokeDasharray="6 4" />
              <path d="M 200 50 Q 300 200 400 350" strokeWidth="4" />
              <path d="M 100 320 Q 350 280 600 300 T 900 200" strokeWidth="2.5" />
              <circle cx="52%" cy="44%" r="90" className="fill-rose-500/10 stroke-rose-500/30" strokeWidth="2" />
              <circle cx="62%" cy="38%" r="70" className="fill-rose-600/15 stroke-rose-600/40" strokeWidth="2" />
              <circle cx="42%" cy="58%" r="65" className="fill-amber-500/15 stroke-amber-500/30" strokeWidth="2" />
            </svg>

            {/* Interactive Area Heatmap Nodes */}
            {records.map((rec) => {
              const isSelected = selectedAreaId === rec.id;
              const isCrimson = rec.demandLevel === 'VERY HIGH DEMAND' || rec.demandLevel === 'HIGH DEMAND';
              const pulseColor = isCrimson ? 'bg-rose-500' : 'bg-amber-500';
              const ringColor = isCrimson ? 'ring-rose-400' : 'ring-amber-400';

              return (
                <div
                  key={rec.id}
                  onClick={() => setSelectedAreaId(rec.id)}
                  style={{ left: `${rec.mapPosition.xPercent}%`, top: `${rec.mapPosition.yPercent}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group z-20"
                >
                  {/* Outer Pulsing Glow */}
                  <div className={`absolute -inset-3 rounded-full ${pulseColor} opacity-25 group-hover:opacity-40 animate-ping`} />

                  {/* Hotspot Pin */}
                  <div className={`relative px-2.5 py-1.5 rounded-2xl flex items-center gap-1.5 border transition-all ${
                    isSelected
                      ? 'bg-white text-slate-950 font-bold shadow-lg scale-110 ring-4 ' + ringColor
                      : 'bg-slate-900/90 text-white font-bold border-slate-700 hover:scale-105'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${pulseColor} animate-pulse`} />
                    <span className="text-[11px] font-mono whitespace-nowrap">
                      {rec.areaName} ({rec.searchPressureMultiplier}x)
                    </span>
                  </div>

                  {/* Hover Tooltip Preview */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2.5 rounded-xl bg-slate-950/95 border border-slate-800 text-white text-[10px] shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30 space-y-1">
                    <div className="font-bold text-amber-300">
                      {rec.areaName} · {rec.propertyType}
                    </div>
                    <div className="text-slate-300">
                      Searches: <strong>{rec.recentAggregatedSearches.toLocaleString()}</strong> · Supply: <strong>{rec.availableMatchingSupply}</strong>
                    </div>
                    <div className="text-emerald-400 font-mono font-bold">
                      Budget: {rec.typicalSearchBudget}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Map Legend Overlay */}
            <div className="absolute bottom-3 left-3 z-10 bg-slate-950/90 backdrop-blur-md p-2.5 rounded-xl border border-slate-800 text-white text-[10px] space-y-1.5 shadow-md">
              <span className="font-bold text-slate-400 uppercase tracking-wider block">Demand Intensity</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span>High (14x–20x)</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span>Moderate (8x–12x)</span>
                </div>
                <div className="flex items-center gap-1 text-slate-400">
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                  <span>Aggregated Data</span>
                </div>
              </div>
            </div>

            {/* Selected Area Inspector Overlay Card */}
            {selectedRecord && (
              <div className="absolute top-3 right-3 z-10 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200 text-slate-900 shadow-xl max-w-xs space-y-2 hidden sm:block">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    {selectedRecord.demandLevel}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    Opp: {selectedRecord.opportunity}
                  </span>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    {selectedRecord.areaName} ({selectedRecord.propertyType})
                  </h4>
                  <div className="text-[11px] font-mono text-slate-600">
                    Budget: <strong className="text-slate-900">{selectedRecord.typicalSearchBudget}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono pt-1 border-t border-slate-100">
                  <div>
                    <span className="text-slate-400 block">Searches</span>
                    <strong className="text-slate-900">{selectedRecord.recentAggregatedSearches.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Matching Supply</span>
                    <strong className="text-rose-600">{selectedRecord.availableMatchingSupply} units</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. ALL AGGREGATED DEMAND CARDS BY AREA */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Aggregated Marketplace Demand Signals by Corridor
            </h3>
            <p className="text-[11px] text-slate-500">
              Showing {records.length} high-density market zones (k-anonymity enforced)
            </p>
          </div>

          {/* Quick Filters */}
          <div className="flex items-center gap-2">
            <select
              value={filters.propertyType}
              onChange={(e) => handleFilter({ propertyType: e.target.value })}
              className="text-xs font-semibold py-1 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-hidden cursor-pointer"
            >
              <option value="ALL">All Property Types</option>
              <option value="1 Bedroom">1 Bedroom</option>
              <option value="Bedsitter">Bedsitter</option>
              <option value="Studio">Studio</option>
              <option value="2 Bedroom">2 Bedroom</option>
              <option value="3 Bedroom+">3 Bedroom+</option>
            </select>

            <select
              value={filters.demandLevel}
              onChange={(e) => handleFilter({ demandLevel: e.target.value })}
              className="text-xs font-semibold py-1 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-hidden cursor-pointer"
            >
              <option value="ALL">All Demand Levels</option>
              <option value="HIGH DEMAND">High Demand</option>
              <option value="VERY HIGH DEMAND">Very High Demand</option>
              <option value="MODERATE DEMAND">Moderate</option>
            </select>
          </div>
        </div>

        {/* Demand Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((rec) => {
            const isHigh = rec.opportunity === 'HIGH' || rec.opportunity === 'VERY HIGH';
            const isSelected = selectedAreaId === rec.id;

            return (
              <div
                key={rec.id}
                onClick={() => setSelectedAreaId(rec.id)}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-rose-500 bg-rose-50/20 shadow-md ring-2 ring-rose-200'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 ${
                      rec.demandLevel === 'VERY HIGH DEMAND'
                        ? 'bg-rose-600 text-white'
                        : rec.demandLevel === 'HIGH DEMAND'
                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}>
                      <Flame className="w-3 h-3" />
                      <span>{rec.demandLevel}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-slate-400 font-mono uppercase">Opportunity:</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                        {rec.opportunity}
                      </span>
                    </div>
                  </div>

                  {/* Title & Area */}
                  <div>
                    <h4 className="text-base font-bold text-slate-900">
                      {rec.propertyType}
                    </h4>
                    <div className="text-xs font-bold text-slate-600 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{rec.areaName}</span>
                      <span className="text-[10px] text-slate-400 font-normal">({rec.town})</span>
                    </div>
                  </div>

                  {/* Typical Search Budget */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                      Typical search budget
                    </span>
                    <div className="text-sm font-bold font-mono text-slate-900 mt-0.5 tabular-nums">
                      {rec.typicalSearchBudget}
                    </div>
                  </div>

                  {/* Metrics Row: Searches vs Supply */}
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-1">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block uppercase">Recent Searches</span>
                      <strong className="text-sm font-bold text-slate-900 tabular-nums">
                        {rec.recentAggregatedSearches.toLocaleString()}
                      </strong>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                      <span className="text-[10px] text-slate-400 block uppercase">Matching Supply</span>
                      <strong className="text-sm font-bold text-rose-600 tabular-nums">
                        {rec.availableMatchingSupply} units
                      </strong>
                    </div>
                  </div>

                  {/* Pressure Ratio & Unmet Demand */}
                  <div className="text-[11px] text-slate-600 flex items-center justify-between font-mono pt-1">
                    <span>Search Pressure:</span>
                    <strong className="text-rose-600 font-bold">{rec.searchPressureMultiplier}x Demand Deficit</strong>
                  </div>

                  {/* Demanded Amenities */}
                  <div className="space-y-1 pt-1 border-t border-slate-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                      Top Demanded Features
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {rec.topDemandedAmenities.map((amenity, idx) => (
                        <span key={idx} className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-mono text-emerald-700 font-bold">
                    Avg lease turnover: {rec.avgDaysToLease} days
                  </span>
                  <div className="flex items-center gap-1 text-slate-700 font-bold text-[11px]">
                    <span>Inspect</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. CUSTOMER PRIVACY MODAL EXPLAINER */}
      {showPrivacyExplainer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Customer Privacy Architecture
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500">
                    Zero Customer Identity Leakage Policy
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowPrivacyExplainer(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 font-semibold space-y-1">
                <span className="font-bold block">Strict Non-Exposure Mandate:</span>
                <p className="text-[11px]">
                  <strong>Never show landlords exactly which identifiable users searched particular private criteria unless those users intentionally become leads.</strong>
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  How Roomee Safeguards Renters:
                </h4>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>k-Anonymity Aggregation (k ≥ 50):</strong> Demand insights are only computed when at least 50 distinct renters submit matching queries in a cluster. Individual queries cannot be isolated.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Identity Masking:</strong> Customer names, phone numbers, exact current GPS coordinates, and historical browsing logs are never stored in or accessible through Demand Insights.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Intentional Lead Conversion:</strong> A landlord only receives identifiable hunter details when that hunter clicks "View Now", requests a physical slot, or initiates an authorized chat inquiry.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowPrivacyExplainer(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer shadow-xs"
              >
                Understood & Acknowledged
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

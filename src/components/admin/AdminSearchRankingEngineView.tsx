import React, { useState, useEffect } from 'react';
import {
  SlidersHorizontal,
  Search,
  Sparkles,
  ShieldCheck,
  Award,
  Layers,
  ArrowRight,
  TrendingUp,
  RotateCcw,
  AlertCircle,
  Eye,
  Info,
  DollarSign,
  MapPin,
  Building,
  CheckCircle2
} from 'lucide-react';
import {
  SearchRankingEngine,
  RankedPropertyResult,
  RankingSignalsWeights,
  DEFAULT_RANKING_WEIGHTS,
  SearchContext
} from '../../data/searchRankingEngine.ts';
import { MOCK_PROPERTIES } from '../../data/mockData.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { RankingTransparencyModal } from '../hunter/RankingTransparencyModal.tsx';

interface AdminSearchRankingEngineViewProps {
  onToast: (msg: string) => void;
}

export const AdminSearchRankingEngineView: React.FC<AdminSearchRankingEngineViewProps> = ({ onToast }) => {
  const [weights, setWeights] = useState<RankingSignalsWeights>(() => SearchRankingEngine.getWeights());
  
  // Simulation context
  const [testQuery, setTestQuery] = useState('1 Bedroom Westlands');
  const [testBudgetMax, setTestBudgetMax] = useState<number>(25000);
  const [testPropertyType, setTestPropertyType] = useState<string>('1 Bedroom');

  // Simulation output
  const [rankedResults, setRankedResults] = useState<RankedPropertyResult[]>([]);
  const [selectedResultForInspect, setSelectedResultForInspect] = useState<RankedPropertyResult | null>(null);

  // Run simulation
  const runSimulation = () => {
    const context: SearchContext = {
      query: testQuery,
      targetLocation: 'Westlands, Nairobi',
      targetBudgetMin: 10000,
      targetBudgetMax: testBudgetMax,
      targetPropertyType: testPropertyType,
      userPreferredAmenities: ['Borehole Water', 'Wi-Fi', 'Parking'],
    };

    const evaluated = SearchRankingEngine.rankProperties(MOCK_PROPERTIES, context);
    setRankedResults(evaluated.rankedResults);
  };

  useEffect(() => {
    runSimulation();
  }, [weights, testQuery, testBudgetMax, testPropertyType]);

  const handleWeightChange = (key: keyof RankingSignalsWeights, val: number) => {
    const updated = { ...weights, [key]: val };
    setWeights(updated);
    SearchRankingEngine.updateWeights(updated);
    onToast(`Updated weight for ${key}: ${(val * 100).toFixed(0)}%`);
  };

  const handleResetWeights = () => {
    setWeights({ ...DEFAULT_RANKING_WEIGHTS });
    SearchRankingEngine.resetWeights();
    onToast('Ranking signal weights reset to baseline defaults');
  };

  const organicLeader = rankedResults.find((r) => r.organicRank === 1);
  const sponsoredListing = rankedResults.find((r) => r.isSponsored);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. HEADER */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 border border-[#0F766E]/20 dark:border-[#14B8A6]/25">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Search Algorithm Governance</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#16A34A]/10 dark:bg-[#16A34A]/20 text-[#16A34A] dark:text-emerald-400 text-[10px] font-bold border border-[#16A34A]/20">
                Active in Production
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight mt-1.5">
              Search Ranking Engine &amp; Signals Auditor
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Govern the 11 legitimate marketplace signals and verify anti-corruption separation between organic merit and advertising.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleResetWeights}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold roomee-glass-card hover:border-[#0F766E]/40 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
              <span>Reset Weights</span>
            </button>
          </div>
        </div>

        {/* CORE INTEGRITY BANNER */}
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white border border-white/15 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-amber-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Organic Merit Protected · Advertising Decoupled
              </h3>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                <strong>Do not automatically make the highest-paying advertiser appear to be the best organic match.</strong>{' '}
                Sponsored properties remain clearly labelled <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 font-bold text-[10px] rounded">SPONSORED</span> while organic scores stay strictly determined by legitimate marketplace quality signals.
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right text-[11px] text-slate-300 hidden lg:block tabular-nums">
            <span className="text-[#14B8A6] font-bold block">11 Legitimate Signals</span>
            <span>Zero Score Spoofing</span>
          </div>
        </div>
      </div>

      {/* 2. LIVE QUERY SIMULATOR & TEST BENCH */}
      <div className="roomee-glass-panel p-5 rounded-3xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Live Search Ranking Simulator
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
            Evaluating {rankedResults.length} properties
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1.5">
              Search Query
            </label>
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="e.g. 1 Bedroom Westlands"
              className="w-full p-2.5 text-xs font-semibold roomee-glass-input"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1.5">
              Max Budget Constraint (KSh)
            </label>
            <input
              type="number"
              value={testBudgetMax}
              step="1000"
              onChange={(e) => setTestBudgetMax(Number(e.target.value))}
              className="w-full p-2.5 text-xs font-bold tabular-nums roomee-glass-input"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1.5">
              Target Property Type
            </label>
            <select
              value={testPropertyType}
              onChange={(e) => setTestPropertyType(e.target.value)}
              className="w-full p-2.5 text-xs font-semibold roomee-glass-input cursor-pointer"
            >
              <option value="1 Bedroom">1 Bedroom</option>
              <option value="Bedsitter">Bedsitter</option>
              <option value="Studio">Studio</option>
              <option value="2 Bedroom">2 Bedroom</option>
              <option value="3 Bedroom+">3 Bedroom+</option>
            </select>
          </div>
        </div>

        {/* Comparison Highlights: Organic Winner vs Sponsored Placement */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {organicLeader && (
            <div className="p-4 rounded-2xl bg-[#16A34A]/10 dark:bg-[#16A34A]/15 border border-[#16A34A]/25 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/15 px-2 py-0.5 rounded-full">
                  Organic #1 (Merit Winner)
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-1.5 truncate">
                  {organicLeader.property.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums mt-0.5">
                  {organicLeader.property.neighborhood} · KSh {organicLeader.property.rentMonthly.toLocaleString()}/mo
                </p>
                <div className="text-[11px] text-[#16A34A] dark:text-emerald-300 mt-1 tabular-nums">
                  Evaluated at <strong>{organicLeader.totalOrganicScore} / 100 pts</strong> across all 11 legitimate signals.
                </div>
              </div>

              <button
                onClick={() => setSelectedResultForInspect(organicLeader)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0F766E] hover:bg-[#115E59] text-white transition-colors cursor-pointer shrink-0"
              >
                Inspect Signals
              </button>
            </div>
          )}

          {sponsoredListing && (
            <div className="p-4 rounded-2xl bg-[#F59E0B]/10 dark:bg-[#F59E0B]/15 border border-[#F59E0B]/25 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-950 bg-amber-400 px-2 py-0.5 rounded-full">
                  SPONSORED (Promoted Placement)
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-1.5 truncate">
                  {sponsoredListing.property.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums mt-0.5">
                  {sponsoredListing.property.neighborhood} · KSh {sponsoredListing.property.rentMonthly.toLocaleString()}/mo
                </p>
                <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-1 tabular-nums">
                  True Organic Merit: <strong>{sponsoredListing.totalOrganicScore} pts (Organic #{sponsoredListing.organicRank})</strong>. Clearly labeled.
                </div>
              </div>

              <button
                onClick={() => setSelectedResultForInspect(sponsoredListing)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0F766E] hover:bg-[#115E59] text-white transition-colors cursor-pointer shrink-0"
              >
                Inspect Signals
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. SIMULATED SEARCH RESULTS TABLE */}
      <div className="roomee-glass-panel rounded-3xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Final Display Order &amp; Signal Breakdown
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Notice how organic rank remains transparently distinct from sponsored promotions.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-[#94A3B8] font-semibold">
            Query: &ldquo;{testQuery}&rdquo;
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs text-left border-collapse">
            <thead className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              <tr>
                <th className="py-3 px-4">Display #</th>
                <th className="py-3 px-4">Property</th>
                <th className="py-3 px-4">Rent (KSh)</th>
                <th className="py-3 px-4">Commercial Label</th>
                <th className="py-3 px-4 text-center">Organic Rank</th>
                <th className="py-3 px-4 text-right">Organic Merit Score</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200 tabular-nums">
              {rankedResults.map((item) => (
                <tr key={item.property.id} className="hover:bg-[#0F766E]/5 dark:hover:bg-white/5 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-[#F8FAFC]">
                    #{item.finalDisplayRank}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">{item.property.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      {item.property.neighborhood} · {item.property.unitNumber}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-[#F8FAFC]">
                    KSh {item.property.rentMonthly.toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    {item.isSponsored ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950">
                        SPONSORED
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 text-[11px] font-medium">Organic</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="font-bold text-slate-900 dark:text-[#F8FAFC] bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 rounded-lg">
                      #{item.organicRank}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-bold">
                    <span className={item.totalOrganicScore >= 80 ? 'text-[#16A34A] dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}>
                      {item.totalOrganicScore} / 100
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedResultForInspect(item)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold roomee-glass-card hover:border-[#0F766E]/40 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                    >
                      Audit 11 Signals
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. THE 11 LEGITIMATE SIGNALS GOVERNANCE WEIGHTS */}
      <div className="roomee-glass-panel p-5 rounded-3xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              The 11 Legitimate Marketplace Signals &amp; Algorithmic Weights
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Adjust baseline mathematical weights (normalized sum = 100%)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {[
            { key: 'distance', label: '1. Distance', desc: 'Proximity to user coordinates/hub' },
            { key: 'searchRelevance', label: '2. Search Relevance', desc: 'Query match on title & estate' },
            { key: 'budgetMatch', label: '3. Budget Match', desc: 'Closeness to target rent range' },
            { key: 'propertyType', label: '4. Property Type', desc: 'Exact match on layout (1BR, Bedsitter)' },
            { key: 'availabilityFreshness', label: '5. Availability Freshness', desc: 'LIVE confirmation (<2h) boost' },
            { key: 'verification', label: '6. Verification', desc: 'Verified Landlord & physical inspection' },
            { key: 'userPreferences', label: '7. User Preferences', desc: 'Borehole water, parking, Wi-Fi' },
            { key: 'propertyQuality', label: '8. Property Quality', desc: 'Photos count, smart lock, sqft' },
            { key: 'listingCompleteness', label: '9. Listing Completeness', desc: 'Deposit, utilities, unit number' },
            { key: 'viewingAvailability', label: '10. Viewing Availability', desc: 'On-demand View Now dispatch readiness' },
            { key: 'historicalEngagement', label: '11. Historical Engagement', desc: 'Host rating & tour completions' },
          ].map((item) => {
            const weightVal = weights[item.key as keyof RankingSignalsWeights];
            const pct = Math.round(weightVal * 100);

            return (
              <div key={item.key} className="p-3.5 rounded-2xl roomee-glass-card-hover space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs">{item.label}</span>
                  <span className="font-bold text-xs text-[#0F766E] dark:text-[#14B8A6] tabular-nums">{pct}%</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-snug">{item.desc}</p>
                <input
                  type="range"
                  min="0"
                  max="0.30"
                  step="0.01"
                  value={weightVal}
                  onChange={(e) => handleWeightChange(item.key as keyof RankingSignalsWeights, parseFloat(e.target.value))}
                  className="w-full accent-[#0F766E] dark:accent-[#14B8A6] cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. MODAL: RANKING TRANSPARENCY INSPECTOR */}
      {selectedResultForInspect && (
        <RankingTransparencyModal
          rankedResult={selectedResultForInspect}
          onClose={() => setSelectedResultForInspect(null)}
        />
      )}
    </div>
  );
};

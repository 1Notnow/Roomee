import React from 'react';
import {
  X,
  ShieldCheck,
  Award,
  Sparkles,
  MapPin,
  Search,
  DollarSign,
  Building,
  Clock,
  CheckCircle2,
  Heart,
  Image,
  FileText,
  Compass,
  Star,
  Lock,
  Tag,
  AlertCircle
} from 'lucide-react';
import { RankedPropertyResult } from '../../data/searchRankingEngine.ts';

interface RankingTransparencyModalProps {
  rankedResult: RankedPropertyResult;
  onClose: () => void;
}

export const RankingTransparencyModal: React.FC<RankingTransparencyModalProps> = ({
  rankedResult,
  onClose,
}) => {
  const { property, totalOrganicScore, organicRank, isSponsored, sponsoredCampaign, breakdown, signalRationales } = rankedResult;

  const signalItems = [
    {
      name: 'Distance',
      icon: MapPin,
      score: breakdown.distanceScore,
      rationale: signalRationales.distance,
      weight: '15%',
    },
    {
      name: 'Search Relevance',
      icon: Search,
      score: breakdown.searchRelevanceScore,
      rationale: signalRationales.searchRelevance,
      weight: '15%',
    },
    {
      name: 'Budget Match',
      icon: DollarSign,
      score: breakdown.budgetMatchScore,
      rationale: signalRationales.budgetMatch,
      weight: '12%',
    },
    {
      name: 'Property Type',
      icon: Building,
      score: breakdown.propertyTypeScore,
      rationale: signalRationales.propertyType,
      weight: '10%',
    },
    {
      name: 'Availability Freshness',
      icon: Clock,
      score: breakdown.availabilityFreshnessScore,
      rationale: signalRationales.availabilityFreshness,
      weight: '12%',
    },
    {
      name: 'Verification',
      icon: ShieldCheck,
      score: breakdown.verificationScore,
      rationale: signalRationales.verification,
      weight: '10%',
    },
    {
      name: 'User Preferences',
      icon: Heart,
      score: breakdown.userPreferencesScore,
      rationale: signalRationales.userPreferences,
      weight: '8%',
    },
    {
      name: 'Property Quality',
      icon: Image,
      score: breakdown.propertyQualityScore,
      rationale: signalRationales.propertyQuality,
      weight: '6%',
    },
    {
      name: 'Listing Completeness',
      icon: FileText,
      score: breakdown.listingCompletenessScore,
      rationale: signalRationales.listingCompleteness,
      weight: '4%',
    },
    {
      name: 'Viewing Availability',
      icon: Compass,
      score: breakdown.viewingAvailabilityScore,
      rationale: signalRationales.viewingAvailability,
      weight: '5%',
    },
    {
      name: 'Historical Engagement',
      icon: Star,
      score: breakdown.historicalEngagementScore,
      rationale: signalRationales.historicalEngagement,
      weight: '3%',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
                Marketplace Signal Auditor
              </span>
              {isSponsored && (
                <span className="px-2 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[9px] font-bold font-mono">
                  SPONSORED PROMOTION
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Ranking Transparency: {property.title}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Top Score Summary Banner */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Organic Merit Score
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold font-mono text-slate-900 tabular-nums">
                  {totalOrganicScore}
                </span>
                <span className="text-xs text-slate-400 font-mono">/ 100 pts</span>
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold font-mono">
                Organic Rank: #{organicRank} in marketplace
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block">
                Verification Status
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full mt-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified Match</span>
              </span>
            </div>
          </div>

          {/* Sponsored Separation Guarantee Notice */}
          {isSponsored && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Commercial Advertising Disclosure</span>
              </div>
              <p className="text-[11px] text-amber-900/90 leading-relaxed">
                This property appears in the featured promotional position via an authorized advertising auction (Campaign: <strong>{sponsoredCampaign?.campaignId || 'SPON-PROMO'}</strong>).
                {' '}<strong>Its organic ranking score ({totalOrganicScore}/100) is calculated strictly from legitimate marketplace signals and is never inflated by ad bids.</strong>
              </p>
            </div>
          )}

          {/* 11 Signals Breakdown List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono border-b border-slate-100 pb-1">
              <span>11 Legitimate Ranking Signals</span>
              <span>Score & Weight</span>
            </div>

            <div className="space-y-2">
              {signalItems.map((item, idx) => {
                const Icon = item.icon;
                const scoreColor =
                  item.score >= 85
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : item.score >= 65
                    ? 'text-blue-700 bg-blue-50 border-blue-200'
                    : 'text-amber-700 bg-amber-50 border-amber-200';

                return (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white border border-slate-200/80 hover:border-slate-300 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 text-xs">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono ml-2">
                            Weight: {item.weight}
                          </span>
                        </div>
                      </div>

                      <div className={`px-2 py-0.5 rounded-md font-mono font-bold text-xs border ${scoreColor}`}>
                        {item.score}/100
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 pl-8 leading-tight">
                      {item.rationale}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500 font-mono">
            Organic ranking algorithm version 3.2 · Zero-pill discipline
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { X, Sparkles, Building2, Check, ArrowRight, Home } from 'lucide-react';
import { AgentDb } from '../../data/agentDb.ts';
import { AgentLead, AgentPropertyItem } from '../../types/agent.ts';

interface RecommendPropertyModalProps {
  lead: AgentLead;
  onClose: () => void;
  onSuccess: (propertyTitle: string) => void;
}

export const RecommendPropertyModal: React.FC<RecommendPropertyModalProps> = ({
  lead,
  onClose,
  onSuccess,
}) => {
  const properties = AgentDb.getProperties();
  const [selectedPropId, setSelectedPropId] = useState<string>(properties[0]?.id || 'prop_p2');

  const handleRecommend = (prop: AgentPropertyItem) => {
    AgentDb.recommendPropertyToLead(
      lead.id,
      prop.id,
      `${prop.title} (${prop.unitNumber})`,
      prop.rentFormatted
    );
    onSuccess(prop.title);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in font-sans">
      <div className="w-full max-w-lg roomee-glass-modal rounded-3xl overflow-hidden flex flex-col max-h-[90vh] animate-slide-up">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#14B8A6]/20 text-[#14B8A6] border border-[#14B8A6]/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Recommend Property
              </h3>
              <p className="text-[11px] text-slate-300 font-medium truncate">
                For <strong className="text-white">{lead.clientName}</strong> ({lead.lookingFor} • {lead.budgetFormatted})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Lead Match Criteria Bar */}
        <div className="bg-slate-100/80 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-[#94A3B8]">
            <span>Criteria:</span>
            <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{lead.lookingFor}</span>
            <span>•</span>
            <span className="font-mono text-[#0F766E] dark:text-[#14B8A6] font-bold tabular-nums">{lead.budgetFormatted}</span>
          </div>
          <span className="text-[10px] font-mono bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 font-bold px-2.5 py-0.5 rounded-full tabular-nums">
            84 Listings Available
          </span>
        </div>

        {/* Property Recommendations List */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          {properties.map((prop) => {
            const isRecommendedAlready = (lead.recommendedPropertyIds || []).includes(prop.id);
            return (
              <div
                key={prop.id}
                className="p-3.5 rounded-2xl roomee-glass-card roomee-glass-card-hover flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prop.image}
                    alt={prop.title}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200/70 dark:border-white/10"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-xs text-slate-900 dark:text-[#F8FAFC] truncate">{prop.title}</h4>
                      <span className="text-[10px] font-mono bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 px-1.5 py-0.5 rounded font-bold shrink-0">
                        {prop.unitNumber}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 truncate">{prop.address}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-bold font-mono text-[#0F766E] dark:text-[#14B8A6] tabular-nums">{prop.rentFormatted}</span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">• {prop.viewsCount} views</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-white/10">
                  {isRecommendedAlready ? (
                    <span className="text-xs font-bold text-[#16A34A] dark:text-[#14B8A6] flex items-center gap-1 bg-[#16A34A]/12 px-2.5 py-1 rounded-xl border border-[#16A34A]/30">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Recommended</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => handleRecommend(prop)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                    >
                      <span>Recommend</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#14B8A6]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50/80 dark:bg-white/5 border-t border-slate-200/70 dark:border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

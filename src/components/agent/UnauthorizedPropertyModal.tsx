import React, { useState } from 'react';
import { ShieldAlert, Lock, Building2, AlertTriangle, X, Check, Send } from 'lucide-react';
import { PortfolioBuilding } from '../../types/agent.ts';

interface UnauthorizedPropertyModalProps {
  building: PortfolioBuilding;
  actionAttempted?: string;
  onClose: () => void;
  onRequestRepresentation?: (buildingName: string) => void;
}

export const UnauthorizedPropertyModal: React.FC<UnauthorizedPropertyModalProps> = ({
  building,
  actionAttempted = 'edit this property',
  onClose,
  onRequestRepresentation,
}) => {
  const [proposalSent, setProposalSent] = useState(false);
  const [notes, setNotes] = useState('');

  const handleSendProposal = (e: React.FormEvent) => {
    e.preventDefault();
    setProposalSent(true);
    setTimeout(() => {
      onRequestRepresentation?.(building.name);
      onClose();
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in font-sans">
      <div className="w-full max-w-lg roomee-glass-modal rounded-3xl overflow-hidden border border-rose-500/35">
        
        {/* Security Warning Header */}
        <div className="bg-gradient-to-r from-[#0B1220] via-rose-950/90 to-[#101B2D] p-5 text-[#F8FAFC] flex items-start justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center text-rose-300 shrink-0">
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-rose-300 font-bold bg-rose-950/70 px-2 py-0.5 rounded border border-rose-500/40">
                  Access Restriction
                </span>
                <span className="text-[10px] font-mono text-slate-300">Policy: Agent RBAC 4.2</span>
              </div>
              <h3 className="text-base font-bold text-white mt-1">
                Outside Assigned Portfolio
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-4 text-xs">
          
          {/* Main Error Explanation */}
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-900 dark:text-rose-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#DC2626] dark:text-rose-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Cannot {actionAttempted}</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Agents on Roomee can only manage and edit properties they are <strong>explicitly authorized to manage</strong> under a verified Landlord-Agent Agreement.
            </p>
          </div>

          {/* Property & Landlord Metadata Card */}
          <div className="p-4 rounded-2xl roomee-glass-card space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-[#94A3B8]">
              <span>Target Listing:</span>
              <strong className="text-slate-900 dark:text-[#F8FAFC] font-bold text-right">{building.name}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-[#94A3B8]">
              <span>Property Landlord:</span>
              <strong className="text-slate-900 dark:text-[#F8FAFC] font-mono text-right">{building.landlordName}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-[#94A3B8]">
              <span>Location:</span>
              <span className="text-slate-700 dark:text-slate-200 text-right">{building.location}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-[#94A3B8] pt-1 border-t border-slate-200/70 dark:border-white/10">
              <span>Your Authorization Status:</span>
              <span className="text-[10px] font-mono font-bold bg-rose-500/12 text-[#DC2626] dark:text-rose-300 px-2 py-0.5 rounded-full border border-rose-500/30 flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" />
                <span>UNAUTHORIZED (Read-Only)</span>
              </span>
            </div>
          </div>

          {/* Optional: Submit representation request */}
          {!proposalSent ? (
            <form onSubmit={handleSendProposal} className="space-y-3 pt-1">
              <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                Want to manage this property? Request authorization from {building.landlordName}:
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hi Ahmed, Prime Homes Kenya would like to request agent management rights for this building..."
                rows={2}
                className="w-full p-2.5 text-xs rounded-xl roomee-glass-input resize-none"
              />

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Understood, Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Send className="w-3.5 h-3.5 text-[#14B8A6]" />
                  <span>Request Authorization</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 rounded-2xl bg-[#16A34A]/12 border border-[#16A34A]/30 text-[#16A34A] dark:text-emerald-300 flex items-center gap-3 animate-fade-in">
              <div className="w-8 h-8 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
              <div className="text-xs">
                <div className="font-bold">Representation Request Dispatched!</div>
                <div className="text-[11px] opacity-90">Sent to {building.landlordName} for review.</div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

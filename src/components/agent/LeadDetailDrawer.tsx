import React, { useState } from 'react';
import {
  X,
  MessageSquare,
  Calendar,
  Sparkles,
  Lock,
  Clock,
  MapPin,
  DollarSign,
  Phone,
  Eye,
  CheckCircle2,
  ChevronRight,
  Shield,
  FileText,
  User,
  Plus,
  Send,
  Building2,
  Activity,
  History
} from 'lucide-react';
import { 
  AgentLead, 
  LeadPipelineStage, 
  PrivateInternalNote, 
  LeadActivityItem 
} from '../../types/agent.ts';
import { AgentDb, PIPELINE_STAGES } from '../../data/agentDb.ts';
import { ScheduleViewingModal } from './ScheduleViewingModal.tsx';
import { RecommendPropertyModal } from './RecommendPropertyModal.tsx';

interface LeadDetailDrawerProps {
  leadId: string;
  onClose: () => void;
  onOpenChat: (clientName: string) => void;
  onToast: (msg: string) => void;
}

export const LeadDetailDrawer: React.FC<LeadDetailDrawerProps> = ({
  leadId,
  onClose,
  onOpenChat,
  onToast,
}) => {
  const [lead, setLead] = useState<AgentLead | undefined>(() => AgentDb.getLeadById(leadId));
  const [newNoteText, setNewNoteText] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showRecommendModal, setShowRecommendModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'history'>('overview');

  // Refresh lead data when DB mutates
  React.useEffect(() => {
    const unsub = AgentDb.subscribe(() => {
      setLead(AgentDb.getLeadById(leadId));
    });
    return () => unsub();
  }, [leadId]);

  if (!lead) return null;

  const handleStageChange = (newStage: LeadPipelineStage) => {
    AgentDb.updateLeadStage(lead.id, newStage);
    onToast(`Pipeline stage moved to "${newStage}"`);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    AgentDb.addPrivateNote(lead.id, newNoteText.trim(), 'Sarah (Agent)');
    setNewNoteText('');
    onToast('🔒 Private internal note saved');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex justify-end animate-fade-in font-sans">
      <div className="w-full max-w-md sm:max-w-lg roomee-glass-modal h-full flex flex-col animate-slide-left border-l border-slate-200/80 dark:border-white/12">
        
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#14B8A6]">
              Agent Lead CRM • Profile & Pipeline
            </span>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Lead Header Profile Info */}
          <div className="flex items-start gap-3.5 pt-1">
            <div className="relative shrink-0">
              <img
                src={lead.avatar}
                alt={lead.clientName}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-[#14B8A6] shadow-md"
              />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#16A34A] border-2 border-[#0B1220] flex items-center justify-center text-[9px] text-white">
                ✓
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#F8FAFC] truncate">
                  {lead.clientName}
                </h2>
              </div>
              <p className="text-xs text-[#94A3B8] tabular-nums mt-0.5 truncate">
                {lead.clientPhoneMasked} • via {lead.source}
              </p>
              
              {/* Current Stage Badge */}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] text-[#94A3B8] uppercase font-semibold">Stage:</span>
                <select
                  value={lead.stage}
                  onChange={(e) => handleStageChange(e.target.value as LeadPipelineStage)}
                  className="bg-[#0B1220]/85 text-[#14B8A6] text-xs font-bold px-2.5 py-1 rounded-xl border border-[#14B8A6]/35 cursor-pointer focus:outline-none"
                >
                  {PIPELINE_STAGES.map((s) => (
                    <option key={s.stage} value={s.stage}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* 4 PRIMARY ACTION BUTTONS */}
        <div className="grid grid-cols-4 gap-1.5 p-3 bg-slate-100/70 dark:bg-[#0B1220]/60 border-b border-slate-200/80 dark:border-white/10 text-center">
          <button
            onClick={() => onOpenChat(lead.clientName)}
            className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-900 dark:text-[#F8FAFC] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            title="Open Secure Roomee Chat"
          >
            <MessageSquare className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <span className="text-[10px] font-bold">Message</span>
          </button>

          <button
            onClick={() => setShowScheduleModal(true)}
            className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-900 dark:text-[#F8FAFC] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            title="Schedule Physical Tour"
          >
            <Calendar className="w-4 h-4 text-[#F59E0B]" />
            <span className="text-[10px] font-bold">Schedule</span>
          </button>

          <button
            onClick={() => setShowRecommendModal(true)}
            className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-900 dark:text-[#F8FAFC] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            title="Recommend Listing from Portfolio"
          >
            <Sparkles className="w-4 h-4 text-[#16A34A]" />
            <span className="text-[10px] font-bold">Recommend</span>
          </button>

          <button
            onClick={() => setActiveTab('notes')}
            className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-900 dark:text-[#F8FAFC] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            title="Add Confidential Internal Note"
          >
            <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span className="text-[10px] font-bold">Add Note</span>
          </button>
        </div>

        {/* Sub-tab navigation */}
        <div className="flex border-b border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#101B2D]/60 px-4 text-xs font-bold text-slate-500 dark:text-[#94A3B8] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 px-3 border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-[#0F766E] dark:border-[#14B8A6] text-[#0F766E] dark:text-[#14B8A6]'
                : 'border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFC]'
            }`}
          >
            Lead Card Info
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`py-2.5 px-3 border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'notes'
                ? 'border-purple-600 dark:border-purple-400 text-purple-700 dark:text-purple-300'
                : 'border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Lock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            <span className="tabular-nums">Private Notes ({lead.privateNotes.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-2.5 px-3 border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'history'
                ? 'border-[#0F766E] dark:border-[#14B8A6] text-[#0F766E] dark:text-[#14B8A6]'
                : 'border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFC]'
            }`}
          >
            <History className="w-3 h-3 text-[#0F766E] dark:text-[#14B8A6]" />
            <span className="tabular-nums">Activity Log ({lead.activityHistory.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 no-scrollbar">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4 text-xs">
              
              {/* Criteria & Preferences */}
              <div className="roomee-glass-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]">
                    Criteria & Preferences
                  </span>
                  <span className="text-[10px] font-bold bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300 px-2.5 py-0.5 rounded-full border border-[#16A34A]/25">
                    High Match Confidence
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Looking for:</span>
                  <strong className="text-slate-900 dark:text-[#F8FAFC] text-sm font-bold text-right">{lead.lookingFor}</strong>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Budget:</span>
                  <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold text-sm tabular-nums text-right">{lead.budgetFormatted}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Area:</span>
                  <strong className="text-slate-900 dark:text-[#F8FAFC] text-right">{lead.preferredArea}</strong>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium shrink-0">Last Activity:</span>
                  <span className="font-bold text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2.5 py-0.5 rounded-lg border border-[#14B8A6]/25 truncate">
                    {lead.lastActivity}
                  </span>
                </div>
              </div>

              {/* Scheduled Viewing Banner */}
              {lead.scheduledViewing && (
                <div className="bg-[#F59E0B]/10 rounded-2xl p-3.5 border border-[#F59E0B]/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-bold">
                    <Calendar className="w-4 h-4 text-[#F59E0B]" />
                    <span>Scheduled Physical Tour Active</span>
                  </div>
                  <p className="text-[11px] text-amber-900 dark:text-amber-200/90 tabular-nums">
                    {lead.scheduledViewing.propertyTitle} on <strong>{lead.scheduledViewing.date} at {lead.scheduledViewing.time}</strong> with host {lead.scheduledViewing.hostName}.
                  </p>
                </div>
              )}

              {/* Pipeline Progress Indicator */}
              <div className="roomee-glass-card rounded-2xl p-4 space-y-2.5">
                <span className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider block">
                  Lead Pipeline Journey (8 Stages)
                </span>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] text-center">
                  {PIPELINE_STAGES.map((s) => {
                    const isCurrent = lead.stage === s.stage;
                    return (
                      <button
                        key={s.stage}
                        onClick={() => handleStageChange(s.stage)}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer truncate ${
                          isCurrent
                            ? 'bg-[#0F766E] text-white font-bold border-[#14B8A6]/60 shadow-xs'
                            : 'bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-[#94A3B8] border-slate-200/80 dark:border-white/10 hover:bg-slate-200/70 dark:hover:bg-white/10'
                        }`}
                        title={s.desc}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Confidentiality Notice */}
              <div className="bg-purple-500/10 rounded-2xl p-3.5 border border-purple-500/25 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-purple-900 dark:text-purple-200 leading-snug">
                  <strong>Roomee Privacy Standard:</strong> Phone numbers are masked (<span className="tabular-nums">{lead.clientPhoneMasked}</span>). All internal agent notes and activity logs are strictly confidential and never displayed on public listing pages or client dashboards.
                </p>
              </div>

            </div>
          )}

          {/* TAB 2: PRIVATE INTERNAL NOTES */}
          {activeTab === 'notes' && (
            <div className="space-y-4 text-xs">
              
              {/* Private Notes Banner */}
              <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-purple-950/90 text-white p-3.5 rounded-2xl border border-purple-400/25 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-xs text-amber-300">
                  <Lock className="w-4 h-4" />
                  <span>Confidential Internal Notes</span>
                </div>
                <p className="text-[11px] text-purple-200 leading-relaxed">
                  These notes are private to Sarah and the Prime Homes Kenya team. They are never shared with prospective renters or hosts.
                </p>
              </div>

              {/* Add Note Form */}
              <form onSubmit={handleAddNote} className="space-y-2.5">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                  Add Private Note for {lead.clientName}:
                </label>
                <textarea
                  rows={3}
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="e.g. Client is pre-approved for rent, requested quiet floor, works at Sankara Westlands..."
                  className="roomee-glass-input w-full p-3 text-xs rounded-xl"
                />
                <button
                  type="submit"
                  disabled={!newNoteText.trim()}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    newNoteText.trim()
                      ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-xs'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Confidential Note</span>
                </button>
              </form>

              {/* List of Existing Private Notes */}
              <div className="space-y-2.5 pt-2">
                <h4 className="text-[11px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider tabular-nums">
                  Existing Notes ({lead.privateNotes.length})
                </h4>

                {lead.privateNotes.map((note) => (
                  <div key={note.id} className="p-3.5 rounded-2xl roomee-glass-card space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1">
                        <Lock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                        <span>{note.author}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums">{note.timeFormatted}</span>
                    </div>
                    <p className="text-xs text-slate-800 dark:text-[#F8FAFC] leading-relaxed font-normal">
                      {note.text}
                    </p>
                  </div>
                ))}

                {lead.privateNotes.length === 0 && (
                  <div className="p-6 text-center text-slate-400 dark:text-[#94A3B8]">
                    <p>No internal notes yet. Use the field above to add the first private note.</p>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 3: ACTIVITY HISTORY AUDIT LOG */}
          {activeTab === 'history' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between pb-1">
                <h4 className="text-[11px] font-bold text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider tabular-nums">
                  Complete Activity Trail ({lead.activityHistory.length} Events)
                </h4>
                <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-bold">
                  ● Real-time logged
                </span>
              </div>

              <div className="space-y-3 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200/80 dark:before:bg-white/10">
                {lead.activityHistory.map((act) => (
                  <div key={act.id} className="relative flex items-start gap-3 pl-1">
                    <div className="w-6 h-6 rounded-full bg-[#0F766E] text-white flex items-center justify-center shrink-0 text-[10px] z-10 shadow-xs mt-0.5">
                      <Activity className="w-3 h-3 text-[#14B8A6]" />
                    </div>

                    <div className="flex-1 roomee-glass-card p-3 rounded-2xl space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="font-bold text-xs text-slate-900 dark:text-[#F8FAFC]">{act.title}</h5>
                        <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums shrink-0">{act.timeAgo}</span>
                      </div>
                      {act.description && (
                        <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                          {act.description}
                        </p>
                      )}
                      <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block pt-0.5">
                        Actor: {act.actor}
                      </span>
                    </div>
                  </div>
                ))}

                {lead.activityHistory.length === 0 && (
                  <div className="p-6 text-center text-slate-400 dark:text-[#94A3B8]">
                    <p>No activity records logged yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#0B1220]/75 backdrop-blur-md flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
            Lead ID: {lead.id}
          </span>
          <button
            onClick={() => onOpenChat(lead.clientName)}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold cursor-pointer transition-colors shadow-xs"
          >
            Open Client Chat
          </button>
        </div>

      </div>

      {/* Schedule Viewing Modal */}
      {showScheduleModal && (
        <ScheduleViewingModal
          lead={lead}
          onClose={() => setShowScheduleModal(false)}
          onSuccess={(title, date, time) => {
            onToast(`Tour scheduled for ${title} on ${date} at ${time}`);
          }}
        />
      )}

      {/* Recommend Property Modal */}
      {showRecommendModal && (
        <RecommendPropertyModal
          lead={lead}
          onClose={() => setShowRecommendModal(false)}
          onSuccess={(title) => {
            onToast(`Recommended ${title} to ${lead.clientName}`);
          }}
        />
      )}

    </div>
  );
};

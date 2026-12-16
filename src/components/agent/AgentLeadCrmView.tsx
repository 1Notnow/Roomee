import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  MessageSquare,
  Calendar,
  Sparkles,
  FileText,
  Lock,
  ChevronRight,
  TrendingUp,
  LayoutGrid,
  List,
  Plus,
  ArrowRight,
  MapPin,
  Clock,
  Eye,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react';
import { 
  AgentLead, 
  LeadPipelineStage 
} from '../../types/agent.ts';
import { AgentDb, PIPELINE_STAGES } from '../../data/agentDb.ts';
import { LeadDetailDrawer } from './LeadDetailDrawer.tsx';
import { ScheduleViewingModal } from './ScheduleViewingModal.tsx';
import { RecommendPropertyModal } from './RecommendPropertyModal.tsx';

interface AgentLeadCrmViewProps {
  onOpenChat: (clientName: string) => void;
  onToast: (msg: string) => void;
}

export const AgentLeadCrmView: React.FC<AgentLeadCrmViewProps> = ({
  onOpenChat,
  onToast,
}) => {
  const [leads, setLeads] = useState<AgentLead[]>(() => AgentDb.getLeads());
  const [activeStageFilter, setActiveStageFilter] = useState<'ALL' | LeadPipelineStage>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');

  // Modals & Selected Lead
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [schedulingLead, setSchedulingLead] = useState<AgentLead | null>(null);
  const [recommendingLead, setRecommendingLead] = useState<AgentLead | null>(null);

  // Quick note modal
  const [noteModalLead, setNoteModalLead] = useState<AgentLead | null>(null);
  const [inlineNoteText, setInlineNoteText] = useState('');

  useEffect(() => {
    const unsub = AgentDb.subscribe(() => {
      setLeads(AgentDb.getLeads());
    });
    return () => unsub();
  }, []);

  const handleStageChange = (leadId: string, newStage: LeadPipelineStage, e?: React.MouseEvent) => {
    e?.stopPropagation();
    AgentDb.updateLeadStage(leadId, newStage);
    onToast(`Lead moved to ${newStage}`);
  };

  const handleSaveInlineNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModalLead || !inlineNoteText.trim()) return;
    AgentDb.addPrivateNote(noteModalLead.id, inlineNoteText.trim(), 'Sarah (Agent)');
    setInlineNoteText('');
    setNoteModalLead(null);
    onToast('🔒 Private internal note saved');
  };

  const filteredLeads = leads.filter((lead) => {
    if (activeStageFilter !== 'ALL' && lead.stage !== activeStageFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = lead.clientName.toLowerCase().includes(q);
      const matchLooking = lead.lookingFor.toLowerCase().includes(q);
      const matchArea = lead.preferredArea.toLowerCase().includes(q);
      const matchActivity = lead.lastActivity.toLowerCase().includes(q);
      return matchName || matchLooking || matchArea || matchActivity;
    }
    return true;
  });

  return (
    <div className="space-y-4 font-sans">
      
      {/* CRM Header Bar */}
      <div className="roomee-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                Agent Lead CRM Pipeline
              </h2>
              <span className="text-xs font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 px-2.5 py-0.5 rounded-full tabular-nums">
                {leads.length} Total Leads
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Track inquiries through 8 pipeline stages from discovery to executed lease
            </p>
          </div>

          {/* Toggle between List and Pipeline Kanban View */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="flex items-center bg-slate-100/80 dark:bg-[#0B1220]/70 p-1 rounded-xl border border-slate-200/80 dark:border-white/10 text-xs font-bold">
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List View</span>
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kanban Board</span>
              </button>
            </div>
          </div>
        </div>

        {/* 8-Stage Pipeline Summary Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 pt-2 border-t border-slate-200/80 dark:border-white/10">
          {PIPELINE_STAGES.map((s) => {
            const count = leads.filter((l) => l.stage === s.stage).length;
            const isSelected = activeStageFilter === s.stage;
            return (
              <button
                key={s.stage}
                onClick={() => setActiveStageFilter(isSelected ? 'ALL' : s.stage)}
                className={`p-2 rounded-xl border text-center transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#0F766E] text-white border-[#14B8A6]/50 shadow-xs'
                    : 'roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="text-sm font-bold tabular-nums block">{count}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider truncate block mt-0.5">
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search leads (e.g. Mohammed Ali, 1 Bedroom, Westlands)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="roomee-glass-input w-full h-9 pl-8 pr-3 text-xs rounded-xl"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setActiveStageFilter('ALL')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors tabular-nums border ${
                activeStageFilter === 'ALL'
                  ? 'bg-[#0F766E] text-white border-[#14B8A6]/50'
                  : 'roomee-glass-card text-slate-600 dark:text-[#94A3B8]'
              }`}
            >
              All Stages ({leads.length})
            </button>
            {activeStageFilter !== 'ALL' && (
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                Filtering: <strong className="text-slate-900 dark:text-[#F8FAFC]">{activeStageFilter}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="space-y-3.5">
          {filteredLeads.map((lead) => {
            const isMohamed = lead.clientName.toLowerCase().includes('mohammed');
            return (
              <div
                key={lead.id}
                onClick={() => setSelectedLeadId(lead.id)}
                className={`roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 cursor-pointer relative ${
                  isMohamed
                    ? 'border-[#14B8A6]/60 ring-2 ring-[#14B8A6]/20'
                    : ''
                }`}
              >
                {/* Lead Card Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={lead.avatar}
                      alt={lead.clientName}
                      className="w-12 h-12 rounded-2xl object-cover border border-slate-200/80 dark:border-white/15 shadow-2xs shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {lead.clientName}
                        </h3>
                        {lead.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#14B8A6] shrink-0" />
                        )}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums block truncate">
                        {lead.clientPhoneMasked} • {lead.timeAgo}
                      </span>
                    </div>
                  </div>

                  {/* Stage Dropdown Selector */}
                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] uppercase hidden sm:inline">Stage:</span>
                    <select
                      value={lead.stage}
                      onChange={(e) => handleStageChange(lead.id, e.target.value as LeadPipelineStage)}
                      className="roomee-glass-input text-xs font-bold px-2.5 py-1 rounded-xl cursor-pointer"
                    >
                      {PIPELINE_STAGES.map((s) => (
                        <option key={s.stage} value={s.stage}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* DETAILS SECTION */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 py-3 text-xs">
                  <div className="bg-slate-100/70 dark:bg-white/5 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                      Looking for:
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] mt-0.5 block">
                      {lead.lookingFor}
                    </span>
                  </div>

                  <div className="bg-slate-100/70 dark:bg-white/5 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                      Budget:
                    </span>
                    <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums mt-0.5 block">
                      {lead.budgetFormatted}
                    </span>
                  </div>

                  <div className="bg-slate-100/70 dark:bg-white/5 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                      Area:
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                      {lead.preferredArea}
                    </span>
                  </div>

                  <div className="bg-slate-100/70 dark:bg-white/5 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                      Last Activity:
                    </span>
                    <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] mt-0.5 block truncate">
                      {lead.lastActivity}
                    </span>
                  </div>
                </div>

                {/* Private Notes & Activity Count Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#94A3B8] py-1.5 px-1">
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="flex items-center gap-1 font-medium text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/25">
                      <Lock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                      <span>{lead.privateNotes.length} Private Notes</span>
                    </span>

                    <span className="flex items-center gap-1 font-medium text-slate-600 dark:text-[#94A3B8]">
                      <Clock className="w-3 h-3 text-slate-400 dark:text-[#94A3B8]" />
                      <span>{lead.activityHistory.length} Activity Events</span>
                    </span>
                  </div>

                  <span className="text-[10px] text-slate-400 dark:text-[#94A3B8]">
                    Tap card to view full history
                  </span>
                </div>

                {/* 4 ACTIONS */}
                <div 
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => onOpenChat(lead.clientName)}
                    className="h-10 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#14B8A6]" />
                    <span>Message</span>
                  </button>

                  <button
                    onClick={() => setSchedulingLead(lead)}
                    className="h-10 px-3 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="truncate">Schedule Viewing</span>
                  </button>

                  <button
                    onClick={() => setRecommendingLead(lead)}
                    className="h-10 px-3 rounded-xl bg-[#115E59] hover:bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span className="truncate">Recommend</span>
                  </button>

                  <button
                    onClick={() => setNoteModalLead(lead)}
                    className="h-10 px-3 rounded-xl roomee-glass-card roomee-glass-card-hover hover:border-purple-400/50 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Add Note</span>
                  </button>
                </div>

              </div>
            );
          })}

          {filteredLeads.length === 0 && (
            <div className="roomee-glass-panel rounded-3xl p-10 text-center text-slate-400 dark:text-[#94A3B8] space-y-2">
              <Users className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-medium">No leads match this filter criteria</p>
            </div>
          )}
        </div>
      )}

      {/* KANBAN BOARD VIEW */}
      {viewMode === 'kanban' && (
        <div className="flex gap-3 overflow-x-auto pb-4 pt-1 no-scrollbar">
          {PIPELINE_STAGES.map((col) => {
            const colLeads = leads.filter((l) => l.stage === col.stage);
            return (
              <div
                key={col.stage}
                className="w-72 roomee-glass-panel rounded-3xl p-3 flex flex-col shrink-0 max-h-[75vh]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/10 mb-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">{col.label}</h4>
                  </div>
                  <span className="text-[10px] font-bold tabular-nums bg-slate-100/90 dark:bg-white/10 text-slate-700 dark:text-slate-200 px-2 py-0.5 rounded-full">
                    {colLeads.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 no-scrollbar">
                  {colLeads.map((l) => (
                    <div
                      key={l.id}
                      onClick={() => setSelectedLeadId(l.id)}
                      className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-3 cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-[#F8FAFC] truncate">{l.clientName}</span>
                        <span className="text-[10px] text-[#0F766E] dark:text-[#14B8A6] font-bold tabular-nums shrink-0">{l.budgetFormatted}</span>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] space-y-0.5">
                        <p><strong className="text-slate-800 dark:text-slate-200">Looking for:</strong> {l.lookingFor}</p>
                        <p className="truncate"><strong className="text-slate-800 dark:text-slate-200">Area:</strong> {l.preferredArea}</p>
                        <p className="text-[#0F766E] dark:text-[#14B8A6] text-[10px] truncate">
                          <strong>Last:</strong> {l.lastActivity}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-white/10 text-[10px]">
                        <span className="text-purple-700 dark:text-purple-300 font-medium flex items-center gap-0.5 tabular-nums">
                          <Lock className="w-2.5 h-2.5" />
                          <span>{l.privateNotes.length} notes</span>
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChat(l.clientName);
                          }}
                          className="px-2.5 py-0.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Chat
                        </button>
                      </div>
                    </div>
                  ))}

                  {colLeads.length === 0 && (
                    <div className="p-4 text-center text-slate-400 dark:text-[#94A3B8] text-xs italic">
                      Empty stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Lead Detail Drawer */}
      {selectedLeadId && (
        <LeadDetailDrawer
          leadId={selectedLeadId}
          onClose={() => setSelectedLeadId(null)}
          onOpenChat={onOpenChat}
          onToast={onToast}
        />
      )}

      {/* Schedule Viewing Modal */}
      {schedulingLead && (
        <ScheduleViewingModal
          lead={schedulingLead}
          onClose={() => setSchedulingLead(null)}
          onSuccess={(title, date, time) => {
            onToast(`Tour scheduled for ${title} on ${date} at ${time}`);
          }}
        />
      )}

      {/* Recommend Property Modal */}
      {recommendingLead && (
        <RecommendPropertyModal
          lead={recommendingLead}
          onClose={() => setRecommendingLead(null)}
          onSuccess={(title) => {
            onToast(`Recommended ${title} to ${recommendingLead.clientName}`);
          }}
        />
      )}

      {/* Quick Add Private Note Modal */}
      {noteModalLead && (
        <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-3 animate-slide-up">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/25 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Add Private Note: {noteModalLead.clientName}
                  </h3>
                  <span className="text-[10px] text-purple-700 dark:text-purple-300 font-bold">
                    Strictly Confidential (Internal Only)
                  </span>
                </div>
              </div>
              <button
                onClick={() => setNoteModalLead(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInlineNote} className="space-y-3">
              <textarea
                rows={3}
                value={inlineNoteText}
                onChange={(e) => setInlineNoteText(e.target.value)}
                placeholder="Write private internal note (e.g. client credit background, viewing preferences, special lease terms)..."
                className="roomee-glass-input w-full p-3 text-xs rounded-xl"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoteModalLead(null)}
                  className="px-3.5 py-2 rounded-xl roomee-glass-card text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!inlineNoteText.trim()}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

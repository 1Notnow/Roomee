import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  AlertOctagon,
  Clock,
  Building,
  User,
  EyeOff,
  Lock,
  Unlock,
  Send,
  MessageSquare,
  CheckCircle2,
  Pause,
  Play,
  ArrowUpRight,
  History,
  FileText,
  BadgeAlert,
  ChevronRight,
  ExternalLink,
  Scale
} from 'lucide-react';
import {
  SafetyCase,
  SafetyCaseStore,
  SafetyCasePriority
} from '../../data/safetyCaseManagementDb.ts';
import { CURRENT_ADMIN } from '../../data/mockData.ts';

interface AdminSafetyCaseModalProps {
  safetyCase: SafetyCase;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const AdminSafetyCaseModal: React.FC<AdminSafetyCaseModalProps> = ({
  safetyCase,
  onClose,
  onToast,
}) => {
  // Active Action Submodal: 'CONTACT_USER' | 'RESTRICT_ACCOUNT' | 'PAUSE_PROPERTY' | 'ESCALATE' | 'RESOLVE' | null
  const [activeActionModal, setActiveActionModal] = useState<
    'CONTACT_USER' | 'RESTRICT_ACCOUNT' | 'PAUSE_PROPERTY' | 'ESCALATE' | 'RESOLVE' | null
  >(null);

  // Active tab inside modal: 'OVERVIEW_TIMELINE' | 'INTERNAL_NOTES' | 'IMMUTABLE_HISTORY'
  const [activeTab, setActiveTab] = useState<'OVERVIEW_TIMELINE' | 'INTERNAL_NOTES' | 'IMMUTABLE_HISTORY'>('OVERVIEW_TIMELINE');

  // Internal Note form
  const [newNoteText, setNewNoteText] = useState('');

  // Action form inputs
  const [contactRecipient, setContactRecipient] = useState<'REPORTER' | 'HOST' | 'BOTH'>('HOST');
  const [contactSubject, setContactSubject] = useState('Official Notice: Marketplace Payment Policy Inquiry');
  const [contactMessage, setContactMessage] = useState(
    'You have been flagged for requesting off-platform payments prior to viewing. Direct payment solicitation is strictly prohibited under Roomee Safety Terms.'
  );

  const [restrictionHours, setRestrictionHours] = useState(48);
  const [restrictionReason, setRestrictionReason] = useState(
    'Temporary account restriction applied pending investigation into unauthorized off-platform payment demand during viewing #RV10292.'
  );

  const [propertyPauseReason, setPropertyPauseReason] = useState(
    'Sunrise Apartments Unit 4B temporarily paused from instant viewings while caretaker payment conduct is audited.'
  );

  const [escalationTier, setEscalationTier] = useState<
    'LEAD_SAFETY_OFFICER' | 'LEGAL_COMPLIANCE' | 'EXTERNAL_LAW_ENFORCEMENT'
  >('LEAD_SAFETY_OFFICER');
  const [escalationNotes, setEscalationNotes] = useState(
    'Repeated off-platform deposit demand. Escalating to Tier 2 Trust & Safety lead for potential permanent host blacklisting.'
  );

  const [resolutionOutcome, setResolutionOutcome] = useState(
    'Host admitted to unauthorized fee request; issued formal final warning. Landlord notified. Hunter refunded viewing fee. Case closed.'
  );
  const [unrestrictOnResolve, setUnrestrictOnResolve] = useState(false);

  const [formError, setFormError] = useState('');

  const officer = SafetyCaseStore.getActiveOfficer();

  // Priority badge styling
  const getPriorityBadge = (pri: SafetyCasePriority) => {
    switch (pri) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-200 border-rose-400/40 font-bold';
      case 'HIGH':
        return 'bg-amber-500/20 text-amber-200 border-amber-400/40 font-bold';
      case 'MEDIUM':
        return 'bg-sky-500/20 text-sky-200 border-sky-400/40 font-semibold';
      case 'LOW':
        return 'bg-white/10 text-slate-200 border-white/20 font-medium';
    }
  };

  // Status badge styling
  const getStatusBadge = (st: SafetyCase['status']) => {
    switch (st) {
      case 'OPEN':
        return 'bg-amber-500/20 text-amber-200 border-amber-400/40';
      case 'INVESTIGATING':
        return 'bg-sky-500/20 text-sky-200 border-sky-400/40';
      case 'ACTION_TAKEN':
        return 'bg-orange-500/20 text-orange-200 border-orange-400/40 font-bold';
      case 'ESCALATED':
        return 'bg-rose-500/20 text-rose-200 border-rose-400/40 font-bold';
      case 'RESOLVED':
        return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 font-bold';
    }
  };

  // 1. ADD INTERNAL NOTE
  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    SafetyCaseStore.addInternalNote(
      safetyCase.id,
      officer.name,
      officer.role,
      newNoteText.trim()
    );
    onToast(`Internal note recorded by ${officer.name}.`);
    setNewNoteText('');
  };

  // 2. CONTACT USER
  const handleConfirmContactUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactMessage.trim()) {
      setFormError('Please enter outbound message content.');
      return;
    }
    SafetyCaseStore.contactUser(
      safetyCase.id,
      officer.name,
      contactRecipient,
      contactSubject,
      contactMessage.trim()
    );
    onToast(`Official communication dispatched to ${contactRecipient}. Logged to case history.`);
    setActiveActionModal(null);
    setFormError('');
  };

  // 3. TEMPORARILY RESTRICT ACCOUNT
  const handleConfirmRestrictAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restrictionReason.trim()) {
      setFormError('Mandatory reason required for account restriction.');
      return;
    }
    SafetyCaseStore.temporarilyRestrictAccount(
      safetyCase.id,
      officer.name,
      restrictionHours,
      restrictionReason.trim()
    );
    onToast(`Account ${safetyCase.targetAccount.name} restricted for ${restrictionHours}h.`);
    setActiveActionModal(null);
    setFormError('');
  };

  // 4. PAUSE PROPERTY
  const handleConfirmPauseProperty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyPauseReason.trim()) {
      setFormError('Mandatory reason required to pause property.');
      return;
    }
    SafetyCaseStore.pauseProperty(
      safetyCase.id,
      officer.name,
      propertyPauseReason.trim()
    );
    onToast(`Property ${safetyCase.propertyTitle} status updated. Instant viewings paused.`);
    setActiveActionModal(null);
    setFormError('');
  };

  // 5. ESCALATE
  const handleConfirmEscalate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalationNotes.trim()) {
      setFormError('Mandatory justification required for case escalation.');
      return;
    }
    SafetyCaseStore.escalateCase(
      safetyCase.id,
      officer.name,
      escalationTier,
      escalationNotes.trim()
    );
    onToast(`Case escalated to ${escalationTier}. Immediate priority flag raised.`);
    setActiveActionModal(null);
    setFormError('');
  };

  // 6. RESOLVE
  const handleConfirmResolve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolutionOutcome.trim()) {
      setFormError('Mandatory resolution summary required.');
      return;
    }
    SafetyCaseStore.resolveCase(
      safetyCase.id,
      officer.name,
      resolutionOutcome.trim(),
      unrestrictOnResolve
    );
    onToast(`Safety Case ${safetyCase.id} concluded and marked RESOLVED.`);
    setActiveActionModal(null);
    setFormError('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto animate-fade-in">
      <div className="roomee-glass-modal rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* HEADER */}
        <div className="bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#DC2626] text-white flex items-center justify-center font-bold shadow-md shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-rose-300 tabular-nums">
                  {safetyCase.id}
                </span>
                <span className="text-slate-400">·</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${getPriorityBadge(safetyCase.priority)}`}>
                  Priority: {safetyCase.priority}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${getStatusBadge(safetyCase.status)}`}>
                  {safetyCase.status}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white mt-1 truncate">
                Type: {safetyCase.type}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right hidden sm:block">
              <span className="text-[10px] text-slate-300 block uppercase">Safety Personnel Clearance</span>
              <span className="text-xs font-bold text-amber-300">
                {officer.badge}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* RESTRICTED ACCESS AUTHORIZATION BANNER */}
        <div className="bg-rose-950/85 border-b border-rose-500/30 px-4 sm:px-5 py-2.5 text-rose-100 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="font-semibold">
              Restricted Access: Authorized Safety Personnel Only.
            </span>
            <span className="text-slate-300 hidden md:inline">
              All officer actions, internal notes, and timeline changes are permanently audited.
            </span>
          </div>
          <span className="text-[10px] text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-lg border border-emerald-500/30 font-bold shrink-0">
            ✓ Officer Authenticated ({officer.name})
          </span>
        </div>

        {/* TOP METADATA TILES: VIEWING, PROPERTY, REPORTER, TARGET ACCOUNT */}
        <div className="p-4 bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs shrink-0">
          {/* Viewing */}
          <div className="roomee-glass-card p-3 rounded-xl space-y-1">
            <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
              Viewing Reference
            </span>
            <strong className="text-[#0F172A] dark:text-[#F8FAFC] text-sm block tabular-nums">
              {safetyCase.viewingId}
            </strong>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block truncate tabular-nums">
              Reported: {safetyCase.reportedAt}
            </span>
          </div>

          {/* Property */}
          <div className="roomee-glass-card p-3 rounded-xl space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8]">
                Property
              </span>
              {safetyCase.isPropertyPaused && (
                <span className="text-[9px] font-bold text-[#DC2626] dark:text-rose-300 bg-rose-500/15 px-1.5 py-0.5 rounded border border-rose-500/25">
                  PAUSED
                </span>
              )}
            </div>
            <strong className="text-[#0F172A] dark:text-[#F8FAFC] text-sm block truncate">
              {safetyCase.propertyTitle}
            </strong>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block truncate">
              {safetyCase.propertyAddress}
            </span>
          </div>

          {/* Reporter (Protected) */}
          <div className="roomee-glass-card p-3 rounded-xl border-emerald-400/50 dark:border-emerald-500/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-[#16A34A] dark:text-emerald-300 flex items-center gap-1">
                <EyeOff className="w-3 h-3" />
                Reporter
              </span>
              <span className="text-[9px] font-bold text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/15 px-1.5 py-0.5 rounded">
                Protected
              </span>
            </div>
            <strong className="text-[#0F172A] dark:text-[#F8FAFC] text-xs block truncate tabular-nums">
              {safetyCase.reporter.referenceCode}
            </strong>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] block truncate tabular-nums">
              Masked Phone: {safetyCase.reporter.maskedPhone}
            </span>
          </div>

          {/* Target Account */}
          <div className="roomee-glass-card p-3 rounded-xl space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8]">
                Target ({safetyCase.targetAccount.role})
              </span>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                safetyCase.targetAccount.status === 'TEMPORARILY_RESTRICTED'
                  ? 'bg-rose-500/15 text-[#DC2626] dark:text-rose-300 border border-rose-500/25'
                  : 'bg-slate-900/10 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]'
              }`}>
                {safetyCase.targetAccount.status}
              </span>
            </div>
            <strong className="text-[#0F172A] dark:text-[#F8FAFC] text-xs block truncate">
              {safetyCase.targetAccount.name}
            </strong>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] block tabular-nums">
              {safetyCase.targetAccount.maskedPhone}
            </span>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div className="flex items-center gap-1.5 bg-slate-900/5 dark:bg-white/5 px-4 sm:px-5 py-2.5 border-b border-slate-200/70 dark:border-white/10 text-xs font-bold shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('OVERVIEW_TIMELINE')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'OVERVIEW_TIMELINE'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${activeTab === 'OVERVIEW_TIMELINE' ? 'text-white' : 'text-[#F59E0B]'}`} />
            <span className="tabular-nums">Timeline ({safetyCase.timeline.length} Stages)</span>
          </button>

          <button
            onClick={() => setActiveTab('INTERNAL_NOTES')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'INTERNAL_NOTES'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <FileText className={`w-3.5 h-3.5 ${activeTab === 'INTERNAL_NOTES' ? 'text-white' : 'text-sky-500'}`} />
            <span className="tabular-nums">Internal Case Notes ({safetyCase.internalNotes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('IMMUTABLE_HISTORY')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'IMMUTABLE_HISTORY'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <History className={`w-3.5 h-3.5 ${activeTab === 'IMMUTABLE_HISTORY' ? 'text-white' : 'text-[#14B8A6]'}`} />
            <span className="tabular-nums">Immutable Case History ({safetyCase.caseHistory.length})</span>
          </button>
        </div>

        {/* SCROLLABLE CONTENT BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 no-scrollbar">

          {/* TAB 1: OVERVIEW & TIMELINE */}
          {activeTab === 'OVERVIEW_TIMELINE' && (
            <div className="space-y-5">
              {/* Timeline Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                    Viewing Safety Timeline
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Chronological audit of viewing request, host acceptance, chat interaction, and issue report
                  </p>
                </div>
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] bg-slate-900/5 dark:bg-white/10 px-2.5 py-1 rounded-lg tabular-nums">
                  Viewing: {safetyCase.viewingId}
                </span>
              </div>

              {/* TIMELINE CARDS */}
              <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-white/15">
                {safetyCase.timeline.map((item, idx) => (
                  <div key={item.id} className="relative group">
                    <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-[#0F766E] text-white flex items-center justify-center text-[10px] font-bold border-2 border-white dark:border-[#101B2D] shadow-xs tabular-nums">
                      {idx + 1}
                    </div>

                    <div className="roomee-glass-card rounded-2xl p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                          {item.stageName}
                        </span>
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {item.timestamp}
                        </span>
                      </div>

                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                        {item.detail}
                      </p>

                      {item.chatSnippet && (
                        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-[#0F172A] dark:text-amber-100 space-y-1">
                          <span className="text-[10px] font-bold uppercase text-[#F59E0B] dark:text-amber-300 block">
                            Flagged Chat Interaction (Zero-Tolerance Payment Solicit):
                          </span>
                          <blockquote className="italic font-medium leading-relaxed">
                            {item.chatSnippet}
                          </blockquote>
                        </div>
                      )}

                      {item.actor && (
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] pt-1.5 border-t border-slate-200/60 dark:border-white/10">
                          Actor: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{item.actor}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Evidence Dossier Summary */}
              <div className="p-4 bg-gradient-to-br from-[#0B1220] to-[#101B2D] text-white rounded-2xl border border-white/10 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block">
                  Safety Triage Evidence Summary
                </span>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {safetyCase.evidenceDetails.chatSummary}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] tabular-nums">
                  {safetyCase.evidenceDetails.offPlatformAmount && (
                    <span className="px-2.5 py-1 rounded-lg bg-white/10 text-amber-300 border border-white/10">
                      Amount Demanded: <strong>KSh {safetyCase.evidenceDetails.offPlatformAmount.toLocaleString()}</strong>
                    </span>
                  )}
                  {safetyCase.evidenceDetails.paymentChannelRequested && (
                    <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 border border-white/10">
                      Channel: <strong>{safetyCase.evidenceDetails.paymentChannelRequested}</strong>
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 text-emerald-300 border border-white/10">
                    Impact: {safetyCase.evidenceDetails.hunterSafetyImpact}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: INTERNAL CASE NOTES */}
          {activeTab === 'INTERNAL_NOTES' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                    Authorized Safety Personnel Internal Notes
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Confidential internal annotations, background checks, and officer coordination logs
                  </p>
                </div>
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] bg-slate-900/5 dark:bg-white/10 px-2.5 py-1 rounded-lg">
                  Officer: {officer.name}
                </span>
              </div>

              {/* Add Note Form */}
              <form onSubmit={handleAddNote} className="roomee-glass-card p-4 rounded-2xl space-y-2.5">
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block">
                  Add Internal Case Note:
                </label>
                <textarea
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  rows={3}
                  className="roomee-glass-input w-full text-xs p-3 rounded-xl"
                  placeholder="Record investigative findings, landlord phone verification, or coordination notes..."
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                    Logged under: {officer.role}
                  </span>
                  <button
                    type="submit"
                    disabled={!newNoteText.trim()}
                    className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                  >
                    Record Note
                  </button>
                </div>
              </form>

              {/* Notes List */}
              <div className="space-y-2.5">
                {safetyCase.internalNotes.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8] roomee-glass-card rounded-2xl">
                    No internal notes recorded yet.
                  </div>
                ) : (
                  safetyCase.internalNotes.map((note) => (
                    <div
                      key={note.id}
                      className="roomee-glass-card p-3.5 rounded-2xl space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{note.author}</strong>
                          <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] bg-slate-900/5 dark:bg-white/10 px-2 py-0.5 rounded-lg">
                            {note.authorRole}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {note.timestamp}
                        </span>
                      </div>
                      <p className="text-[#0F172A] dark:text-slate-200 leading-relaxed">
                        {note.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: IMMUTABLE CASE HISTORY */}
          {activeTab === 'IMMUTABLE_HISTORY' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                    Immutable Safety Audit Trail
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Strict Policy: &ldquo;Maintain immutable case history.&rdquo; Every action is permanently recorded.
                  </p>
                </div>
                <span className="text-[10px] text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/15 px-2.5 py-1 rounded-lg border border-emerald-500/25 font-bold">
                  Anti-Tamper Audit Active
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl roomee-glass-panel">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3">Officer</th>
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Target / Reason</th>
                      <th className="py-2.5 px-3">Status Transition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                    {safetyCase.caseHistory.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                        <td className="py-2.5 px-3 font-bold">
                          {item.actionLabel}
                        </td>
                        <td className="py-2.5 px-3">
                          <strong>{item.admin}</strong>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {item.timestamp}
                        </td>
                        <td className="py-2.5 px-3 max-w-xs truncate text-[#64748B] dark:text-[#94A3B8]" title={item.reason}>
                          {item.reason}
                        </td>
                        <td className="py-2.5 px-3 text-[11px]">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">{item.previousStatus}</span> →{' '}
                          <strong className="text-[#0F766E] dark:text-[#14B8A6]">{item.newStatus}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BAR: ALL 5 AUTHORIZED ACTIONS */}
        <div className="bg-slate-900/5 dark:bg-white/5 p-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Authorized Safety Actions:</span>
            <span className="hidden sm:inline">Restricted to Level 2/3 Safety Personnel</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveActionModal('CONTACT_USER')}
              className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Contact User</span>
            </button>

            <button
              onClick={() => setActiveActionModal('RESTRICT_ACCOUNT')}
              className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Temporarily Restrict Account</span>
            </button>

            <button
              onClick={() => setActiveActionModal('PAUSE_PROPERTY')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm ${
                safetyCase.isPropertyPaused
                  ? 'bg-[#0F172A] hover:bg-slate-800 text-emerald-400'
                  : 'bg-[#F59E0B] hover:bg-amber-600 text-white'
              }`}
            >
              {safetyCase.isPropertyPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{safetyCase.isPropertyPaused ? 'Unpause Property' : 'Pause Property'}</span>
            </button>

            <button
              onClick={() => setActiveActionModal('ESCALATE')}
              className="px-3.5 py-2 bg-[#DC2626] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <BadgeAlert className="w-3.5 h-3.5" />
              <span>Escalate</span>
            </button>

            <button
              onClick={() => setActiveActionModal('RESOLVE')}
              className="px-3.5 py-2 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Resolve</span>
            </button>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* ACTION SUB-MODALS */}
        {/* ------------------------------------------------------------------- */}

        {/* SUBMODAL 1: CONTACT USER */}
        {activeActionModal === 'CONTACT_USER' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-2xl p-5 max-w-lg w-full space-y-4">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-sky-500" />
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Contact User (Outbound Safety Communication)
                  </h4>
                </div>
                <button
                  onClick={() => setActiveActionModal(null)}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Select Recipient:</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['HOST', 'REPORTER', 'BOTH'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setContactRecipient(r)}
                        className={`p-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          contactRecipient === r
                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                        }`}
                      >
                        {r === 'HOST' ? 'Host (Target)' : r === 'REPORTER' ? 'Reporter (Hunter)' : 'Both Parties'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Message Subject:</label>
                  <input
                    type="text"
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Inquiry / Notice Body:</label>
                  <textarea
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    rows={4}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                  />
                </div>

                {formError && <span className="text-[11px] text-[#DC2626] dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-3.5 py-2 text-xs roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] rounded-xl cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmContactUser}
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Audited Notice</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL 2: TEMPORARILY RESTRICT ACCOUNT */}
        {activeActionModal === 'RESTRICT_ACCOUNT' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-2xl p-5 max-w-lg w-full space-y-4 border-orange-400/50 dark:border-orange-500/35">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Lock className="w-5 h-5 text-orange-500" />
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Temporarily Restrict Host Account
                  </h4>
                </div>
                <button
                  onClick={() => setActiveActionModal(null)}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <p className="text-[#64748B] dark:text-[#94A3B8]">
                  Target Account: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{safetyCase.targetAccount.name}</strong> ({safetyCase.targetAccount.role}).
                  Temporary restriction freezes on-demand dispatches, locks instant viewing acceptance, and halts host payouts pending inquiry.
                </p>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Restriction Duration:</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[24, 48, 72].map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setRestrictionHours(hrs)}
                        className={`p-2 rounded-xl border text-xs font-bold cursor-pointer tabular-nums transition-colors ${
                          restrictionHours === hrs
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                        }`}
                      >
                        {hrs} Hours
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Mandatory Restriction Rationale:</label>
                  <textarea
                    value={restrictionReason}
                    onChange={(e) => setRestrictionReason(e.target.value)}
                    rows={3}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                    placeholder="Document specific policy breach..."
                  />
                </div>

                {formError && <span className="text-[11px] text-[#DC2626] dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-3.5 py-2 text-xs roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] rounded-xl cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestrictAccount}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Confirm Account Restriction
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL 3: PAUSE PROPERTY */}
        {activeActionModal === 'PAUSE_PROPERTY' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-2xl p-5 max-w-lg w-full space-y-4 border-amber-400/50 dark:border-amber-500/35">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Pause className="w-5 h-5 text-[#F59E0B]" />
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {safetyCase.isPropertyPaused ? 'Unpause Property' : 'Pause Property Marketplace Listing'}
                  </h4>
                </div>
                <button
                  onClick={() => setActiveActionModal(null)}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <p className="text-[#64748B] dark:text-[#94A3B8]">
                  Target Property: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{safetyCase.propertyTitle}</strong> ({safetyCase.propertyAddress}).
                  Pausing this listing temporarily halts instant booking dispatches and removes the unit from public search until safety verification concludes.
                </p>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Mandatory Operational Rationale:</label>
                  <textarea
                    value={propertyPauseReason}
                    onChange={(e) => setPropertyPauseReason(e.target.value)}
                    rows={3}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                    placeholder="Enter reason for pausing or unpausing property..."
                  />
                </div>

                {formError && <span className="text-[11px] text-[#DC2626] dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-3.5 py-2 text-xs roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] rounded-xl cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPauseProperty}
                  className="px-4 py-2 bg-[#F59E0B] hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  {safetyCase.isPropertyPaused ? 'Confirm Unpause' : 'Confirm Property Pause'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL 4: ESCALATE */}
        {activeActionModal === 'ESCALATE' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-2xl p-5 max-w-lg w-full space-y-4 border-rose-400/50 dark:border-rose-500/35">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <BadgeAlert className="w-5 h-5 text-[#DC2626]" />
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Escalate Safety Case
                  </h4>
                </div>
                <button
                  onClick={() => setActiveActionModal(null)}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Select Escalation Tier:</label>
                  <select
                    value={escalationTier}
                    onChange={(e) => setEscalationTier(e.target.value as any)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-medium"
                  >
                    <option value="LEAD_SAFETY_OFFICER">Tier 2: Lead Safety Officer Priority Queue</option>
                    <option value="LEGAL_COMPLIANCE">Legal &amp; Regulatory Directorate</option>
                    <option value="EXTERNAL_LAW_ENFORCEMENT">National Police Service / Cybercrime Referral</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Mandatory Escalation Briefing:</label>
                  <textarea
                    value={escalationNotes}
                    onChange={(e) => setEscalationNotes(e.target.value)}
                    rows={3}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                    placeholder="Detail specific threats, repeated incidents, or statutory concerns..."
                  />
                </div>

                {formError && <span className="text-[11px] text-[#DC2626] dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-3.5 py-2 text-xs roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] rounded-xl cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmEscalate}
                  className="px-4 py-2 bg-[#DC2626] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Execute Escalation
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBMODAL 5: RESOLVE */}
        {activeActionModal === 'RESOLVE' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-2xl p-5 max-w-lg w-full space-y-4 border-emerald-400/50 dark:border-emerald-500/35">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
                  <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    Resolve &amp; Conclude Safety Case
                  </h4>
                </div>
                <button
                  onClick={() => setActiveActionModal(null)}
                  className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Mandatory Resolution Outcome Summary:
                  </label>
                  <textarea
                    value={resolutionOutcome}
                    onChange={(e) => setResolutionOutcome(e.target.value)}
                    rows={3}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                    placeholder="Summarize investigation conclusions, penalties enforced, and user notifications..."
                  />
                </div>

                {safetyCase.targetAccount.status === 'TEMPORARILY_RESTRICTED' && (
                  <label className="flex items-center gap-2 cursor-pointer p-2.5 bg-slate-900/5 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <input
                      type="checkbox"
                      checked={unrestrictOnResolve}
                      onChange={(e) => setUnrestrictOnResolve(e.target.checked)}
                      className="rounded text-[#16A34A]"
                    />
                    <span className="text-[#0F172A] dark:text-[#F8FAFC] font-medium">
                      Lift temporary restriction on account {safetyCase.targetAccount.name} upon resolution
                    </span>
                  </label>
                )}

                {formError && <span className="text-[11px] text-[#DC2626] dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-3.5 py-2 text-xs roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] rounded-xl cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmResolve}
                  className="px-4 py-2 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Confirm Resolution
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

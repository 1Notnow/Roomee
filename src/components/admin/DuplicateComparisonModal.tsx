import React, { useState } from 'react';
import {
  X,
  Check,
  AlertTriangle,
  GitMerge,
  CheckCircle2,
  Building,
  MapPin,
  Image as ImageIcon,
  User,
  Users,
  Phone,
  Clock,
  ShieldAlert,
  Scale,
  FileText,
  Send,
  ArrowRight,
  Layers,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import {
  DuplicateListingCase,
  DuplicateListingStore,
  ListingSnapshot
} from '../../data/duplicateListingEngine.ts';
import { CURRENT_ADMIN } from '../../data/mockData.ts';

interface DuplicateComparisonModalProps {
  duplicateCase: DuplicateListingCase;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const DuplicateComparisonModal: React.FC<DuplicateComparisonModalProps> = ({
  duplicateCase,
  onClose,
  onToast,
}) => {
  // Action sub-modal: 'MERGE' | 'APPROVE_BOTH' | 'REJECT' | 'CLARIFICATION' | null
  const [activeAction, setActiveAction] = useState<
    'MERGE' | 'APPROVE_BOTH' | 'REJECT' | 'CLARIFICATION' | null
  >(null);

  // Form states
  const [masterChoice, setMasterChoice] = useState<'A' | 'B'>('A');
  const [rejectedChoice, setRejectedChoice] = useState<'A' | 'B'>('B');
  const [actionReason, setActionReason] = useState('');
  const [clarificationRecipient, setClarificationRecipient] = useState(
    duplicateCase.listingB.owner.name
  );
  const [clarificationQuery, setClarificationQuery] = useState(
    'Please provide documentation demonstrating exclusive marketing authorization or registered lease agreement for Unit 4B at 14 Parklands Avenue.'
  );
  const [deadlineHours, setDeadlineHours] = useState(48);
  const [formError, setFormError] = useState('');

  const sim = duplicateCase.similarity;
  const listingA = duplicateCase.listingA;
  const listingB = duplicateCase.listingB;

  // Status Pill
  const getStatusBadge = () => {
    switch (duplicateCase.status) {
      case 'POSSIBLE_DUPLICATE':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Possible Duplicate</span>
          </span>
        );
      case 'RESOLVED_MERGED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-400/40 flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5" />
            <span>Resolved: Merged</span>
          </span>
        );
      case 'RESOLVED_APPROVED_BOTH':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Approved Both (Distinct)</span>
          </span>
        );
      case 'RESOLVED_REJECTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-400/40 flex items-center gap-1.5">
            <X className="w-3.5 h-3.5" />
            <span>Duplicate Rejected</span>
          </span>
        );
      case 'CLARIFICATION_REQUESTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-400/40 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Clarification Requested</span>
          </span>
        );
    }
  };

  // 1. MERGE HANDLER
  const handleConfirmMerge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setFormError('Please enter a rationale for merging.');
      return;
    }
    DuplicateListingStore.mergeAndResolve(
      duplicateCase.id,
      CURRENT_ADMIN.name,
      masterChoice,
      actionReason.trim()
    );
    onToast(`Merged listings into master Listing ${masterChoice}. Audit log recorded.`);
    setActiveAction(null);
    setActionReason('');
    setFormError('');
  };

  // 2. APPROVE BOTH HANDLER
  const handleConfirmApproveBoth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setFormError('Please enter justification for approving both listings.');
      return;
    }
    DuplicateListingStore.approveBoth(
      duplicateCase.id,
      CURRENT_ADMIN.name,
      actionReason.trim()
    );
    onToast(`Both listings approved as distinct legitimate entities.`);
    setActiveAction(null);
    setActionReason('');
    setFormError('');
  };

  // 3. REJECT DUPLICATE HANDLER
  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionReason.trim()) {
      setFormError('Mandatory: Enter a concrete reason for rejecting this duplicate submission.');
      return;
    }
    DuplicateListingStore.rejectDuplicate(
      duplicateCase.id,
      CURRENT_ADMIN.name,
      rejectedChoice,
      actionReason.trim()
    );
    onToast(`Rejected duplicate Listing ${rejectedChoice}. Authentic listing preserved.`);
    setActiveAction(null);
    setActionReason('');
    setFormError('');
  };

  // 4. REQUEST CLARIFICATION HANDLER
  const handleConfirmClarification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clarificationQuery.trim()) {
      setFormError('Please enter the clarification inquiry details.');
      return;
    }
    DuplicateListingStore.requestClarification(
      duplicateCase.id,
      CURRENT_ADMIN.name,
      clarificationRecipient,
      clarificationQuery.trim(),
      deadlineHours
    );
    onToast(`Inquiry dispatched to ${clarificationRecipient} with ${deadlineHours}h response deadline.`);
    setActiveAction(null);
    setFormError('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fade-in">
      <div className="roomee-glass-modal rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 border-b border-white/12 flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-amber-300 tabular-nums">
                  {duplicateCase.id}
                </span>
                <span className="text-slate-400">·</span>
                <h3 className="text-base font-bold text-white truncate">
                  Duplicate Listing Analysis & Resolution
                </h3>
                {getStatusBadge()}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                8-Point Algorithmic Comparison: Coordinates, Address, Building, Unit, Photos, Owner, Agents, and Permitted Account Links
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <span className="text-[10px] text-slate-300 block uppercase font-semibold">Similarity Score</span>
              <span
                className={`text-lg font-bold tabular-nums ${
                  sim.overallScore >= 85
                    ? 'text-rose-400'
                    : sim.overallScore >= 70
                    ? 'text-amber-300'
                    : 'text-teal-300'
                }`}
              >
                {sim.overallScore}% MATCH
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

        {/* Core Governing Banner */}
        <div className="bg-amber-500/12 dark:bg-amber-950/50 border-b border-amber-500/30 px-5 py-2.5 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-semibold">
              Core Administrative Policy: &ldquo;Do not automatically delete solely based on similarity. Admin must investigate.&rdquo;
            </span>
          </div>
          <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-500/30 shrink-0">
            Human Adjudication Required
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 no-scrollbar">
          {/* Summary Alert */}
          <div className="roomee-glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Heuristic Collision Summary
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {sim.summaryHeadline}
              </h4>
            </div>
            <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#0B1220] text-amber-300 border border-white/12 shrink-0 tabular-nums self-start sm:self-center">
              {sim.confidenceTier} CONFIDENCE ({sim.overallScore}%)
            </span>
          </div>

          {/* SIDE-BY-SIDE COMPARISON */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Side-by-Side Property Comparison
              </span>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Compare submitted metadata across both entities
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Listing A Card */}
              <div className="roomee-glass-card rounded-2xl p-4 space-y-3.5 border-teal-500/35 relative">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-[#0F766E] text-white">
                      LISTING A
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {listingA.code}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 bg-slate-100/90 dark:bg-white/10 px-2 py-0.5 rounded-lg">
                    Status: {listingA.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                    {listingA.title}
                  </h5>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Building className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>{listingA.buildingName}</span>
                    <span>·</span>
                    <strong className="text-slate-900 dark:text-white">{listingA.unitNumber}</strong>
                  </div>
                </div>

                {/* Address & GPS */}
                <div className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs space-y-1">
                  <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                    <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{listingA.address}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-5 tabular-nums">
                    Lat: {listingA.coordinates.lat.toFixed(5)}, Lng: {listingA.coordinates.lng.toFixed(5)}
                  </div>
                </div>

                {/* Photos thumbnail preview */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" />
                    Submitted Photos ({listingA.images.length})
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {listingA.images.map((img, idx) => (
                      <div
                        key={idx}
                        className="aspect-4/3 rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/12 bg-slate-100 dark:bg-white/5 relative"
                      >
                        <img src={img} alt="Listing A" className="w-full h-full object-cover" />
                        <span className="absolute bottom-1 right-1 text-[9px] bg-black/75 text-white px-1.5 py-0.5 rounded tabular-nums">
                          A-{idx + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Owner & Agent */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-slate-400 dark:text-slate-500 text-[9px] uppercase font-bold block">Owner / Landlord</span>
                    <strong className="text-slate-900 dark:text-white block truncate">{listingA.owner.name}</strong>
                    <span className="text-slate-500 dark:text-slate-400 text-[10px] tabular-nums">{listingA.owner.maskedPhone}</span>
                  </div>

                  <div className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-slate-400 dark:text-slate-500 text-[9px] uppercase font-bold block">Assigned Agent</span>
                    <strong className="text-slate-900 dark:text-white block truncate">
                      {listingA.assignedAgents[0]?.name || 'Direct Landlord'}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400 text-[10px] truncate block">
                      {listingA.assignedAgents[0]?.agencyName || 'No Agency'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>Monthly Rent: <strong className="text-slate-900 dark:text-white">KSh {listingA.rentMonthly.toLocaleString()}</strong></span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{listingA.submittedAt}</span>
                </div>
              </div>

              {/* Listing B Card */}
              <div className="roomee-glass-card rounded-2xl p-4 space-y-3.5 border-amber-500/45 relative">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950">
                      LISTING B
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {listingB.code}
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-lg font-bold border border-amber-500/30">
                    Intake: {listingB.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                    {listingB.title}
                  </h5>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Building className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{listingB.buildingName}</span>
                    <span>·</span>
                    <strong className="text-slate-900 dark:text-white">{listingB.unitNumber}</strong>
                  </div>
                </div>

                {/* Address & GPS */}
                <div className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs space-y-1">
                  <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
                    <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{listingB.address}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pl-5 tabular-nums">
                    Lat: {listingB.coordinates.lat.toFixed(5)}, Lng: {listingB.coordinates.lng.toFixed(5)} ({sim.coordinates.distanceMeters}m away)
                  </div>
                </div>

                {/* Photos thumbnail preview */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" />
                    Submitted Photos ({listingB.images.length})
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {listingB.images.map((img, idx) => {
                      const isMatchingA = listingA.images.includes(img);
                      return (
                        <div
                          key={idx}
                          className={`aspect-4/3 rounded-xl overflow-hidden border bg-slate-100 dark:bg-white/5 relative ${
                            isMatchingA ? 'border-amber-500 ring-2 ring-amber-400/50' : 'border-slate-200/80 dark:border-white/12'
                          }`}
                        >
                          <img src={img} alt="Listing B" className="w-full h-full object-cover" />
                          <span
                            className={`absolute bottom-1 right-1 text-[9px] px-1.5 py-0.5 rounded tabular-nums ${
                              isMatchingA ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-black/75 text-white'
                            }`}
                          >
                            {isMatchingA ? 'DUPLICATE' : `B-${idx + 1}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Owner & Agent */}
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div
                    className={`p-2.5 rounded-xl border ${
                      sim.owner.isConflict
                        ? 'bg-rose-500/12 border-rose-500/35 text-rose-900 dark:text-rose-200'
                        : 'bg-slate-50/80 dark:bg-[#0B1220]/50 border-slate-200/70 dark:border-white/10'
                    }`}
                  >
                    <span className="text-slate-400 dark:text-slate-500 text-[9px] uppercase font-bold block">Owner / Landlord</span>
                    <strong className="block truncate text-slate-900 dark:text-white">{listingB.owner.name}</strong>
                    <span className="text-[10px] block text-slate-500 dark:text-slate-400 tabular-nums">{listingB.owner.maskedPhone}</span>
                  </div>

                  <div className="p-2.5 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <span className="text-slate-400 dark:text-slate-500 text-[9px] uppercase font-bold block">Assigned Agent</span>
                    <strong className="text-slate-900 dark:text-white block truncate">
                      {listingB.assignedAgents[0]?.name || 'Direct Landlord'}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400 text-[10px] truncate block">
                      {listingB.assignedAgents[0]?.agencyName || 'No Agency'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>Monthly Rent: <strong className="text-slate-900 dark:text-white">KSh {listingB.rentMonthly.toLocaleString()}</strong></span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{listingB.submittedAt}</span>
                </div>
              </div>
            </div>
          </div>

          {/* DETAILED 8-POINT SIMILARITY INDICATORS */}
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              8-Point Heuristic Similarity Breakdown
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 1. Coordinates */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    Coordinates
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      sim.coordinates.status === 'EXACT'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {sim.coordinates.matchPercent}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.coordinates.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                  Distance: {sim.coordinates.distanceMeters}m
                </div>
              </div>

              {/* 2. Address */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-sky-500" />
                    Address
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      sim.address.status === 'HIGH'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.address.matchPercent}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.address.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">
                  Tier: {sim.address.status} MATCH
                </div>
              </div>

              {/* 3. Building Name */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    Building Name
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      sim.buildingName.status === 'HIGH'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.buildingName.matchPercent}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.buildingName.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">
                  Normalized Token Comparison
                </div>
              </div>

              {/* 4. Unit Number */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-500" />
                    Unit Number
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                      sim.unitNumber.isExactMatch
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {sim.unitNumber.isExactMatch ? '100% COLLISION' : 'DIFFERENT'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.unitNumber.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">
                  {sim.unitNumber.isExactMatch ? 'Exact Floor & Unit Collision' : 'Distinct Unit Designation'}
                </div>
              </div>

              {/* 5. Images */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-500" />
                    Images (Visual Hash)
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-lg tabular-nums ${
                      sim.images.status === 'HIGH'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.images.matchPercent}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.images.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                  Overlap: {sim.images.matchingCount} / {sim.images.totalCompared} photos
                </div>
              </div>

              {/* 6. Owner */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-amber-500" />
                    Owner Identity
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                      sim.owner.isConflict
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : sim.owner.isSameOwner
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.owner.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.owner.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">
                  Title Deed Registry Cross-Ref
                </div>
              </div>

              {/* 7. Assigned Agents */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-500" />
                    Assigned Agents
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                      sim.assignedAgents.isCompetingBroker
                        ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.assignedAgents.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.assignedAgents.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">
                  Brokerage Mandate Verification
                </div>
              </div>

              {/* 8. Phone / Account Relationships */}
              <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-violet-500" />
                    Phone / Account Link
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                      sim.phoneAccount.status === 'LINKED'
                        ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                        : 'bg-slate-500/12 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sim.phoneAccount.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">{sim.phoneAccount.detail}</p>
                <div className="text-[10px] text-slate-400 dark:text-slate-500" title={sim.phoneAccount.complianceNote}>
                  Privacy Compliant (DPA 2019)
                </div>
              </div>
            </div>
          </div>

          {/* AUDIT TRAIL TIMELINE */}
          {duplicateCase.auditLogs.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                Investigation Audit Log ({duplicateCase.auditLogs.length} events)
              </span>
              <div className="space-y-2">
                {duplicateCase.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 roomee-glass-card rounded-xl text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-slate-900 dark:text-white">{log.actionLabel}</strong>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-300">Admin: <strong className="text-slate-900 dark:text-white">{log.admin}</strong></span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{log.reason}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                      {log.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BAR: ALL 4 ADMIN ACTIONS */}
        <div className="bg-slate-50/80 dark:bg-[#0B1220]/70 p-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Available Decisions:</span>
            <span>All actions require logged audit rationale</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setActiveAction('MERGE');
                setActionReason(
                  'Consolidated valid photos and contact metadata into primary verified listing; retired redundant duplicate submission.'
                );
              }}
              className="px-3.5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <GitMerge className="w-3.5 h-3.5" />
              <span>Merge / Resolve</span>
            </button>

            <button
              onClick={() => {
                setActiveAction('APPROVE_BOTH');
                setActionReason(
                  'Verified as distinct legitimate listings (confirmed adjacent units with distinct architectural floorplans and separate electric meters).'
                );
              }}
              className="px-3.5 py-2 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve Both</span>
            </button>

            <button
              onClick={() => {
                setActiveAction('REJECT');
                setActionReason(
                  'Duplicate listing rejected: Listing B represents an unauthorized duplicate submission of an already registered and verified property.'
                );
              }}
              className="px-3.5 py-2 bg-[#DC2626] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reject Duplicate</span>
            </button>

            <button
              onClick={() => {
                setActiveAction('CLARIFICATION');
              }}
              className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>Request Clarification</span>
            </button>
          </div>
        </div>

        {/* SUB-MODAL 1: MERGE & RESOLVE */}
        {activeAction === 'MERGE' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-3xl p-5 max-w-lg w-full space-y-4 border-purple-500/35">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <GitMerge className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Merge / Resolve Duplicate Listings
                  </h4>
                </div>
                <button
                  onClick={() => setActiveAction(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <p>
                  Merging consolidates unique photos, assigned agents, and metadata into the selected master listing, and sets the secondary listing to <code className="px-1 py-0.5 bg-slate-100 dark:bg-white/10 rounded">MERGED</code> status without permanent data loss.
                </p>
                <div className="space-y-1">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Select Master (Primary) Listing to Retain:</span>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label
                      onClick={() => setMasterChoice('A')}
                      className={`p-3 rounded-xl border cursor-pointer text-xs space-y-1 transition-all ${
                        masterChoice === 'A'
                          ? 'border-purple-500 bg-purple-500/15 text-purple-950 dark:text-purple-200 font-bold'
                          : 'border-slate-200/80 dark:border-white/12 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <input
                        type="radio"
                        name="masterChoice"
                        checked={masterChoice === 'A'}
                        onChange={() => setMasterChoice('A')}
                        className="mr-2"
                      />
                      <span>Listing A ({listingA.code})</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                        Earlier verified submission
                      </span>
                    </label>

                    <label
                      onClick={() => setMasterChoice('B')}
                      className={`p-3 rounded-xl border cursor-pointer text-xs space-y-1 transition-all ${
                        masterChoice === 'B'
                          ? 'border-purple-500 bg-purple-500/15 text-purple-950 dark:text-purple-200 font-bold'
                          : 'border-slate-200/80 dark:border-white/12 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <input
                        type="radio"
                        name="masterChoice"
                        checked={masterChoice === 'B'}
                        onChange={() => setMasterChoice('B')}
                        className="mr-2"
                      />
                      <span>Listing B ({listingB.code})</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                        Newer intake with updated photos
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Mandatory Audit Rationale:
                </label>
                <textarea
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  rows={3}
                  className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                  placeholder="Explain why these duplicate entries are being merged..."
                />
                {formError && <span className="text-[11px] text-rose-600 dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmMerge}
                  className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Confirm Merge & Resolve
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL 2: APPROVE BOTH */}
        {activeAction === 'APPROVE_BOTH' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-3xl p-5 max-w-lg w-full space-y-4 border-emerald-500/35">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Approve Both as Distinct Legitimate Listings
                  </h4>
                </div>
                <button
                  onClick={() => setActiveAction(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Use this when human review confirms the heuristic similarity is a false positive (for example, adjacent apartments with mirrored layouts, or co-agency representation authorized by the landlord).
              </p>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Mandatory Verification Justification:
                </label>
                <textarea
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  rows={3}
                  className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                  placeholder="Document verified evidence proving these are distinct entities..."
                />
                {formError && <span className="text-[11px] text-rose-600 dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApproveBoth}
                  className="px-4 py-2 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Confirm Approve Both
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL 3: REJECT DUPLICATE */}
        {activeAction === 'REJECT' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-3xl p-5 max-w-lg w-full space-y-4 border-rose-500/35">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <X className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Reject Duplicate Submission
                  </h4>
                </div>
                <button
                  onClick={() => setActiveAction(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-bold text-slate-700 dark:text-slate-200 block">Select Listing to Reject:</span>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    onClick={() => setRejectedChoice('B')}
                    className={`p-3 rounded-xl border cursor-pointer text-xs space-y-1 transition-all ${
                      rejectedChoice === 'B'
                        ? 'border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-200 font-bold'
                        : 'border-slate-200/80 dark:border-white/12 hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <input
                      type="radio"
                      name="rejectedChoice"
                      checked={rejectedChoice === 'B'}
                      onChange={() => setRejectedChoice('B')}
                      className="mr-2"
                    />
                    <span>Reject Listing B ({listingB.code})</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      Preserve verified Listing A
                    </span>
                  </label>

                  <label
                    onClick={() => setRejectedChoice('A')}
                    className={`p-3 rounded-xl border cursor-pointer text-xs space-y-1 transition-all ${
                      rejectedChoice === 'A'
                        ? 'border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-200 font-bold'
                        : 'border-slate-200/80 dark:border-white/12 hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <input
                      type="radio"
                      name="rejectedChoice"
                      checked={rejectedChoice === 'A'}
                      onChange={() => setRejectedChoice('A')}
                      className="mr-2"
                    />
                    <span>Reject Listing A ({listingA.code})</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      Preserve Listing B
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Mandatory Rejection Reason (Sent to applicant):
                </label>
                <textarea
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  rows={3}
                  className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                  placeholder="Enter specific, legally compliant reason for rejection..."
                />
                {formError && <span className="text-[11px] text-rose-600 dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  className="px-4 py-2 bg-[#DC2626] hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUB-MODAL 4: REQUEST CLARIFICATION */}
        {activeAction === 'CLARIFICATION' && (
          <div className="fixed inset-0 z-60 bg-[#0B1220]/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
            <div className="roomee-glass-modal rounded-3xl p-5 max-w-lg w-full space-y-4 border-sky-500/35">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Request Clarification from Applicant
                  </h4>
                </div>
                <button
                  onClick={() => setActiveAction(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">Inquiry Recipient:</label>
                  <input
                    type="text"
                    value={clarificationRecipient}
                    onChange={(e) => setClarificationRecipient(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Clarification Query & Requested Proof:
                  </label>
                  <textarea
                    value={clarificationQuery}
                    onChange={(e) => setClarificationQuery(e.target.value)}
                    rows={3}
                    className="roomee-glass-input w-full text-xs p-2.5 rounded-xl"
                    placeholder="Specify the documentation required (e.g. title deed, utility bill, brokerage mandate)..."
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Response Window:
                  </label>
                  <select
                    value={deadlineHours}
                    onChange={(e) => setDeadlineHours(Number(e.target.value))}
                    className="roomee-glass-input p-2.5 rounded-xl text-xs w-full"
                  >
                    <option value={24}>24 Hours</option>
                    <option value={48}>48 Hours (Standard)</option>
                    <option value={72}>72 Hours</option>
                  </select>
                </div>

                {formError && <span className="text-[11px] text-rose-600 dark:text-rose-400 block">{formError}</span>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveAction(null)}
                  className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClarification}
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Dispatch Clarification</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  MapPin,
  Building,
  User,
  Check,
  AlertOctagon,
  Eye,
  Camera,
  ExternalLink,
  RotateCcw,
  History,
  Lock,
  Download,
  ArrowRight
} from 'lucide-react';
import {
  VerificationQueueItem,
  VerificationCenterStore,
  ChecklistItemStatus
} from '../../data/verificationCenterDb.ts';
import { CURRENT_ADMIN } from '../../data/mockData.ts';
import { DuplicateListingStore, DuplicateListingCase } from '../../data/duplicateListingEngine.ts';
import { DuplicateComparisonModal } from './DuplicateComparisonModal.tsx';

interface VerificationReviewModalProps {
  item: VerificationQueueItem;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const VerificationReviewModal: React.FC<VerificationReviewModalProps> = ({
  item,
  onClose,
  onToast,
}) => {
  // Action Modals State
  const [activeSubModal, setActiveSubModal] = useState<'APPROVE' | 'REQUEST_INFO' | 'REJECT' | 'IMAGE_VIEW' | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);

  // Duplicate collision lookup
  const matchingDuplicateCase = DuplicateListingStore.getAllCases().find(
    (c) =>
      c.listingA.code.includes(item.id) ||
      c.listingB.code.includes(item.id) ||
      item.title.toLowerCase().includes(c.listingA.buildingName.toLowerCase().slice(0, 10))
  );

  // Form inputs
  const [approveReason, setApproveReason] = useState('All 4 verification pillars confirmed valid against government records and physical photos.');
  const [infoRequestReason, setInfoRequestReason] = useState('Please provide a higher-resolution scan of Title Deed page 2 and an updated utility bill.');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  // Pillar render helper
  const renderPillarBadge = (status: ChecklistItemStatus) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
            <span>Verified</span>
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-500/30">
            <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            <span>Pending</span>
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-500/15 px-2.5 py-0.5 rounded-full border border-rose-500/30">
            <X className="w-3 h-3 text-rose-600 dark:text-rose-400" />
            <span>Failed</span>
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-500/10 px-2.5 py-0.5 rounded-full">
            Not Provided
          </span>
        );
    }
  };

  // 1. APPROVE ACTION
  const handleConfirmApprove = (e: React.FormEvent) => {
    e.preventDefault();
    VerificationCenterStore.approveVerification(
      item.id,
      CURRENT_ADMIN.name,
      approveReason.trim()
    );
    onToast(`Approved ${item.displayCode}. Verified badge awarded!`);
    setActiveSubModal(null);
  };

  // 2. REQUEST MORE INFORMATION ACTION
  const handleConfirmRequestInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoRequestReason.trim()) return;

    VerificationCenterStore.requestMoreInformation(
      item.id,
      CURRENT_ADMIN.name,
      infoRequestReason.trim()
    );
    onToast(`Information request dispatched to applicant for ${item.displayCode}.`);
    setActiveSubModal(null);
  };

  // 3. REJECT ACTION (MANDATORY REASON VALIDATION)
  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      setRejectError('Mandatory Requirement: You must enter a concrete reason for rejection.');
      return;
    }

    VerificationCenterStore.rejectVerification(
      item.id,
      CURRENT_ADMIN.name,
      rejectReason.trim()
    );
    onToast(`Application ${item.displayCode} rejected. Reason logged to immutable audit trail.`);
    setActiveSubModal(null);
    setRejectReason('');
    setRejectError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0B1220]/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl roomee-glass-modal rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/12 shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-bold text-teal-200 bg-teal-500/20 px-2.5 py-1 rounded-xl border border-teal-400/35 tabular-nums shrink-0">
              {item.displayCode}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight truncate">
                Verification Review Console
              </h3>
              <p className="text-[11px] text-slate-300 tabular-nums truncate">
                Submitted {item.submittedTimeAgo} ({item.submittedAt})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs no-scrollbar">
          {/* Target Title & Status Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 roomee-glass-card rounded-2xl">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                Application Review Target
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {item.title}
              </h2>
              {item.subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Status:</span>
              <span
                className={`px-3 py-1 rounded-full text-[10px] font-bold border ${
                  item.status === 'VERIFIED'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : item.status === 'PENDING'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                    : item.status === 'INFO_REQUESTED'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                }`}
              >
                {item.status.replace(/_/g, ' ')}
              </span>
            </div>
          </div>

          {/* 4-PILLAR VERIFICATION STATUS CARD */}
          <div className="p-4 roomee-glass-card rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                4-Pillar Verification Checklist
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">Platform Standard</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-1.5">
                <span className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">Identity</span>
                <div>{renderPillarBadge(item.checklist.identity)}</div>
              </div>
              <div className="p-3 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-1.5">
                <span className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">Location</span>
                <div>{renderPillarBadge(item.checklist.location)}</div>
              </div>
              <div className="p-3 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-1.5">
                <span className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">Documents</span>
                <div>{renderPillarBadge(item.checklist.documents)}</div>
              </div>
              <div className="p-3 bg-slate-50/80 dark:bg-[#0B1220]/50 rounded-xl border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-1.5">
                <span className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">Photos</span>
                <div>{renderPillarBadge(item.checklist.photos)}</div>
              </div>
            </div>
          </div>

          {/* Possible Duplicate Collision Alert */}
          {matchingDuplicateCase && (
            <div className="p-4 bg-amber-500/12 dark:bg-amber-500/15 border border-amber-500/35 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      Possible Duplicate Listing Detected
                    </strong>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 font-bold tabular-nums">
                      {matchingDuplicateCase.similarity.overallScore}% MATCH
                    </span>
                    <span className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-lg">
                      Status: {matchingDuplicateCase.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                    {matchingDuplicateCase.similarity.summaryHeadline}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowDuplicateModal(true)}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 shadow-xs"
              >
                <span>Compare Listing A & B</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SUBMITTED INFORMATION GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Applicant Information */}
            <div className="p-4 roomee-glass-card rounded-2xl space-y-2.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Submitted Applicant Information</span>
              </span>

              <div className="space-y-1.5 pt-1 text-slate-700 dark:text-slate-300">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Legal Name / Entity:</span>
                  <strong className="text-slate-900 dark:text-white text-xs">{item.applicant.name}</strong>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span>Email:</span>
                  <span className="text-slate-800 dark:text-slate-200">{item.applicant.email}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span>Phone:</span>
                  <span className="text-slate-800 dark:text-slate-200 tabular-nums">{item.applicant.phone}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                  <span>ID Type ({item.applicant.idType}):</span>
                  <span className="font-bold bg-slate-100/90 dark:bg-white/10 px-2 py-0.5 rounded-lg text-slate-800 dark:text-slate-200 tabular-nums">
                    {item.applicant.idNumberMasked}
                  </span>
                </div>
              </div>
            </div>

            {/* Entity Coordinates & Authority */}
            <div className="p-4 roomee-glass-card rounded-2xl space-y-2.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Physical & Legal Coordinates</span>
              </span>

              <div className="space-y-1.5 pt-1 text-slate-700 dark:text-slate-300">
                <div>
                  <span className="text-slate-400 dark:text-slate-500 block text-[10px]">Physical Address:</span>
                  <strong className="text-slate-900 dark:text-white text-xs">{item.details.address}</strong>
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">{item.details.neighborhood}</span>
                </div>

                {item.details.lrNumber && (
                  <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                    <span>Title Deed LR No:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{item.details.lrNumber}</span>
                  </div>
                )}

                {item.details.licenseNumber && (
                  <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                    <span>License No:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{item.details.licenseNumber}</span>
                  </div>
                )}

                {item.details.unitsCount && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span>Units Registered:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{item.details.unitsCount} Units</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* AUTHORIZED DOCUMENTS SUBMITTED */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Authorized Submitted Documents ({item.documents.length})</span>
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500">Government Registry Scans</span>
            </div>

            <div className="space-y-2">
              {item.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 roomee-glass-card rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div
                      onClick={() => {
                        setSelectedImageUrl(doc.fileUrl);
                        setActiveSubModal('IMAGE_VIEW');
                      }}
                      className="w-12 h-12 rounded-xl border border-slate-200/80 dark:border-white/12 overflow-hidden bg-slate-100 dark:bg-white/5 shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
                      title="Click to view document"
                    >
                      <img src={doc.fileUrl} alt={doc.title} className="w-full h-full object-cover" />
                    </div>

                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{doc.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {doc.type} · Uploaded {doc.uploadedAt}
                      </div>
                      {doc.notes && (
                        <div className="text-[10px] text-amber-700 dark:text-amber-300 italic mt-0.5">
                          {doc.notes}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        doc.status === 'VALID'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : doc.status === 'BLURRY'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {doc.status}
                    </span>

                    <button
                      onClick={() => {
                        setSelectedImageUrl(doc.fileUrl);
                        setActiveSubModal('IMAGE_VIEW');
                      }}
                      className="px-3 py-1.5 bg-slate-100/90 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* INSPECTION PHOTOS GALLERY */}
          {item.photos && item.photos.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Submitted Physical Inspection Photos ({item.photos.length})</span>
              </span>

              <div className="grid grid-cols-3 gap-2.5">
                {item.photos.map((p, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setSelectedImageUrl(p);
                      setActiveSubModal('IMAGE_VIEW');
                    }}
                    className="h-24 rounded-xl border border-slate-200/80 dark:border-white/12 overflow-hidden cursor-pointer hover:opacity-90 transition-opacity bg-slate-100 dark:bg-white/5"
                  >
                    <img src={p} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACTIONS BUTTON BAR */}
          <div className="p-4 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl border border-white/12 space-y-2.5 shadow-md">
            <span className="text-[10px] uppercase font-bold text-teal-300 tracking-wider block">
              Official Administrative Determination
            </span>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                onClick={() => setActiveSubModal('APPROVE')}
                className="px-4 py-2 bg-[#16A34A] hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>APPROVE</span>
              </button>

              <button
                onClick={() => setActiveSubModal('REQUEST_INFO')}
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#14B8A6] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>REQUEST MORE INFORMATION</span>
              </button>

              <button
                onClick={() => setActiveSubModal('REJECT')}
                className="px-4 py-2 bg-[#DC2626] hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <X className="w-3.5 h-3.5 stroke-[3]" />
                <span>REJECT</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-300">
              * Every decision is committed to the immutable audit log with your operator identity.
            </p>
          </div>

          {/* VERIFICATION HISTORY & AUDIT LOG */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Permanent Verification History & Audit Log
                </h4>
              </div>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                Immutable Ledger
              </span>
            </div>

            <div className="space-y-2">
              {item.historyLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 roomee-glass-card rounded-xl text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">{log.id}</span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          log.action === 'APPROVE'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : log.action === 'REJECT'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : log.action === 'REQUEST_MORE_INFORMATION'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                            : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
                        }`}
                      >
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                      {log.timestamp}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Admin Operator: <strong className="text-slate-900 dark:text-white">{log.admin}</strong>
                  </div>

                  <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-[#0B1220]/50 p-2.5 rounded-lg border border-slate-200/70 dark:border-white/10 mt-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block text-[10px] uppercase">Reason / Justification:</span>
                    {log.reason}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-50/80 dark:bg-[#0B1220]/70 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between shrink-0 gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Audit Protocol v3.0 · Operator: {CURRENT_ADMIN.name}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
          >
            Close Review
          </button>
        </div>
      </div>

      {/* SUB-MODAL 1: APPROVE CONFIRMATION */}
      {activeSubModal === 'APPROVE' && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/85 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={handleConfirmApprove}
            className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <h4 className="font-bold text-sm">
                  Confirm Verification Approval
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Awards the official Roomee Verified badge.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              You are approving <strong className="text-slate-900 dark:text-white">{item.displayCode}</strong> ({item.title}). All 4 verification pillars will be marked Verified and published to the live marketplace.
            </p>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Approval Audit Rationale (Logged to history)
              </label>
              <textarea
                rows={2}
                value={approveReason}
                onChange={(e) => setApproveReason(e.target.value)}
                className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveSubModal(null)}
                className="px-3.5 py-2 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#16A34A] hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                Confirm & Issue Verified Badge
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 2: REQUEST MORE INFORMATION */}
      {activeSubModal === 'REQUEST_INFO' && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/85 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={handleConfirmRequestInfo}
            className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-sky-700 dark:text-sky-300">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <h4 className="font-bold text-sm">
                  Request Additional Information
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sends notice to applicant with required document updates.
                </p>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Required Updates / Missing Information (Mandatory)
              </label>
              <textarea
                rows={3}
                value={infoRequestReason}
                onChange={(e) => setInfoRequestReason(e.target.value)}
                placeholder="Specify which documents or details need clarification..."
                className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveSubModal(null)}
                className="px-3.5 py-2 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                Send Request to Applicant
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 3: REJECT */}
      {activeSubModal === 'REJECT' && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/85 backdrop-blur-sm animate-fade-in">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 border-rose-500/40 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-400">
              <AlertOctagon className="w-5 h-5 shrink-0" />
              <div>
                <h4 className="font-bold text-sm">
                  Reject Verification Application
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mandatory rejection justification required.
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-500/12 border border-rose-500/30 rounded-xl text-[11px] text-rose-900 dark:text-rose-200 leading-relaxed">
              <strong>MANDATORY POLICY ENFORCEMENT:</strong> Platform regulations prohibit rejecting verifications silently. You must state the concrete reason for rejection. This reason is logged permanently to the applicant&apos;s record and the administrative audit trail.
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                Reason for Rejection <span className="text-rose-600 dark:text-rose-400">* (Required)</span>
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => {
                  setRejectReason(e.target.value);
                  if (rejectError) setRejectError('');
                }}
                placeholder="Enter mandatory reason for rejection (e.g. Land registry LR number mismatch, uncertified power of attorney)..."
                className={`roomee-glass-input w-full p-2.5 text-xs rounded-xl ${
                  rejectError ? 'border-rose-500 ring-2 ring-rose-500/25' : ''
                }`}
                required
              />
              {rejectError && (
                <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold block mt-1">
                  {rejectError}
                </span>
              )}
            </div>

            {/* Quick pre-set reasons */}
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">Quick Justification Presets:</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Title deed LR number mismatch with land registry',
                  'National ID copy is unreadable / low resolution',
                  'Location coordinates do not match registered parcel plan',
                  'Missing certified advocate authorization stamp',
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setRejectReason(preset);
                      if (rejectError) setRejectError('');
                    }}
                    className="text-[10px] bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSubModal(null);
                  setRejectError('');
                }}
                className="px-3.5 py-2 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#DC2626] hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                Confirm Rejection & Log Audit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 4: IMAGE FULL PREVIEW */}
      {activeSubModal === 'IMAGE_VIEW' && selectedImageUrl && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/90 backdrop-blur-sm animate-fade-in">
          <div className="relative max-w-2xl max-h-[85vh] roomee-glass-modal rounded-2xl overflow-hidden p-2">
            <button
              onClick={() => setActiveSubModal(null)}
              className="absolute top-4 right-4 z-10 p-2 bg-[#0B1220]/85 text-white rounded-full hover:bg-white/20 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={selectedImageUrl}
              alt="Inspection Document"
              className="max-h-[75vh] w-auto mx-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Duplicate Comparison Modal */}
      {showDuplicateModal && matchingDuplicateCase && (
        <DuplicateComparisonModal
          duplicateCase={matchingDuplicateCase}
          onClose={() => setShowDuplicateModal(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
};

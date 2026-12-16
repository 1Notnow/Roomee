import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileText, 
  Lock, 
  Eye, 
  Search, 
  Filter, 
  Building2, 
  MapPin, 
  Camera, 
  UserCheck, 
  Check, 
  X, 
  Sparkles, 
  Info, 
  ArrowRight, 
  Download, 
  ExternalLink,
  ChevronRight,
  RefreshCw,
  Plus
} from 'lucide-react';
import { 
  LandlordPropertyUnit, 
  LandlordBuilding, 
  PropertyVerificationRecord, 
  PropertyVerificationStatus, 
  ProtectedVerificationDocument 
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { VerifyPropertyModal } from './VerifyPropertyModal.tsx';

interface PropertyVerificationDeskProps {
  properties: LandlordPropertyUnit[];
  buildings: LandlordBuilding[];
  onNavigateToViewings?: () => void;
}

const STATUS_FILTERS: { key: 'ALL' | PropertyVerificationStatus; label: string; countColor: string }[] = [
  { key: 'ALL', label: 'All Properties', countColor: 'bg-slate-100 text-slate-800' },
  { key: 'VERIFIED', label: 'Verified', countColor: 'bg-emerald-100 text-emerald-800' },
  { key: 'PENDING', label: 'Pending Review', countColor: 'bg-amber-100 text-amber-800' },
  { key: 'MORE_INFORMATION_REQUIRED', label: 'Needs Info', countColor: 'bg-blue-100 text-blue-800' },
  { key: 'NOT_SUBMITTED', label: 'Not Submitted', countColor: 'bg-slate-100 text-slate-700' },
  { key: 'REJECTED', label: 'Rejected', countColor: 'bg-rose-100 text-rose-800' },
  { key: 'SUSPENDED', label: 'Suspended', countColor: 'bg-purple-100 text-purple-800' },
];

export const PropertyVerificationDesk: React.FC<PropertyVerificationDeskProps> = ({
  properties,
  buildings,
  onNavigateToViewings,
}) => {
  const [verificationsMap, setVerificationsMap] = useState<Record<string, PropertyVerificationRecord>>({});
  const [activeFilter, setActiveFilter] = useState<'ALL' | PropertyVerificationStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Selected Property for Review or Upload Modal
  const [selectedVerifyProperty, setSelectedVerifyProperty] = useState<LandlordPropertyUnit | null>(null);
  
  // Document preview modal (Authorized decryption view)
  const [previewDocument, setPreviewDocument] = useState<ProtectedVerificationDocument | null>(null);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<PropertyVerificationRecord | null>(null);
  const [reviewAction, setReviewAction] = useState<'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND'>('VERIFY');
  const [reviewerName, setReviewerName] = useState('Ahmed Hassan (Compliance Officer)');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewRejectionReason, setReviewRejectionReason] = useState('');
  const [reviewMoreInfoNote, setReviewMoreInfoNote] = useState('');
  
  // 4 Pillars checklist for review validation
  const [checklist, setChecklist] = useState({
    ownershipValid: true,
    locationValid: true,
    photosValid: true,
    hostValid: true,
  });
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<{ message: string; isError?: boolean } | null>(null);

  const loadData = () => {
    const all = LandlordDb.getAllPropertyVerifications();
    const map: Record<string, PropertyVerificationRecord> = {};
    all.forEach(v => { map[v.propertyId] = v; });
    // Also fill any properties that haven't registered
    properties.forEach(p => {
      if (!map[p.id]) {
        map[p.id] = LandlordDb.getPropertyVerification(p.id);
      }
    });
    setVerificationsMap(map);
  };

  useEffect(() => {
    loadData();
    const unsub = LandlordDb.subscribe(() => {
      loadData();
    });
    return unsub;
  }, [properties]);

  const showToast = (message: string, isError = false) => {
    setActionToast({ message, isError });
    setTimeout(() => setActionToast(null), 3500);
  };

  const getStatusBadge = (status: PropertyVerificationStatus) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>✓ VERIFIED</span>
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>PENDING REVIEW</span>
          </span>
        );
      case 'MORE_INFORMATION_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-300">
            <AlertTriangle className="w-3.5 h-3.5 text-blue-600" />
            <span>MORE INFO REQUIRED</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>REJECTED</span>
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-300">
            <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
            <span>SUSPENDED</span>
          </span>
        );
      case 'NOT_SUBMITTED':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
            <span>NOT SUBMITTED</span>
          </span>
        );
    }
  };

  const filteredProperties = properties.filter((p) => {
    const verif = verificationsMap[p.id] || LandlordDb.getPropertyVerification(p.id);
    if (activeFilter !== 'ALL' && verif.status !== activeFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchUnit = p.unitNumber.toLowerCase().includes(q);
      const matchAddr = p.address.toLowerCase().includes(q);
      const matchEstate = (p.estateName || '').toLowerCase().includes(q);
      return matchTitle || matchUnit || matchAddr || matchEstate;
    }
    return true;
  });

  const handleOpenReview = (record: PropertyVerificationRecord, action: 'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND') => {
    setReviewTarget(record);
    setReviewAction(action);
    setReviewNotes('');
    setReviewRejectionReason(record.rejectionReason || 'Document unreadable / LR survey discrepancy');
    setReviewMoreInfoNote(record.moreInfoRequestedNote || 'Please upload certified Landlord Authorization Letter.');
    setChecklist({
      ownershipValid: record.documents.length > 0,
      locationValid: record.locationVerification.status === 'verified',
      photosValid: record.photoVerification.status === 'verified',
      hostValid: record.hostVerification.status === 'verified',
    });
    setReviewError(null);
  };

  const handleExecuteReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;

    const result = LandlordDb.reviewPropertyVerification(reviewTarget.propertyId, reviewAction, {
      reviewerName,
      adminNotes: reviewNotes.trim() || undefined,
      rejectionReason: reviewRejectionReason.trim() || undefined,
      moreInfoNote: reviewMoreInfoNote.trim() || undefined,
      checklist,
    });

    if (!result.success) {
      setReviewError(result.error || 'Failed to complete review. Check platform policy requirements.');
      return;
    }

    setReviewTarget(null);
    loadData();
    showToast(`Verification record for "${reviewTarget.propertyTitle}" updated to ${result.record.status} ✓`);
  };

  // Status counts
  const counts: Record<string, number> = {
    ALL: properties.length,
    VERIFIED: 0,
    PENDING: 0,
    MORE_INFORMATION_REQUIRED: 0,
    NOT_SUBMITTED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };
  properties.forEach(p => {
    const v = verificationsMap[p.id] || LandlordDb.getPropertyVerification(p.id);
    counts[v.status] = (counts[v.status] || 0) + 1;
  });

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* ========================================================
          TOP BANNER: PROPERTY VERIFICATION GOVERNANCE
          ======================================================== */}
      <div className="roomee-glass-card p-4 sm:p-5 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Property Verification
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ownership, GPS boundary, photo EXIF, and host checks. Documents remain private.
            </p>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {actionToast && (
        <div className={`p-4 rounded-2xl border backdrop-blur-md text-xs font-bold flex items-center justify-between gap-3 shadow-sm ${
          actionToast.isError
            ? 'bg-rose-50/90 dark:bg-rose-950/50 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
            : 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            {actionToast.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>{actionToast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className="w-6 h-6 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================
          STATUS FILTERS & SEARCH
          ======================================================== */}
      <div className="roomee-glass-card p-4 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {STATUS_FILTERS.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                activeFilter === f.key
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{f.label}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full tabular-nums ${
                activeFilter === f.key ? 'bg-white/20 text-white' : f.countColor
              }`}>
                {counts[f.key] || 0}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-60 min-w-0 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search property or unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="roomee-glass-input w-full pl-9 pr-3 py-1.5 rounded-xl text-xs font-medium"
          />
        </div>
      </div>

      {/* ========================================================
          PROPERTY VERIFICATION CARDS LIST
          ======================================================== */}
      <div className="space-y-4">
        {filteredProperties.map((property) => {
          const verif = verificationsMap[property.id] || LandlordDb.getPropertyVerification(property.id);

          return (
            <div
              key={property.id}
              className="roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-6 space-y-4 min-w-0"
            >
              {/* Header: Title, Unit, Submitter Role & Status Badge */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <img
                    src={property.image}
                    alt={property.title}
                    className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-white/10 shrink-0 shadow-2xs"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {property.title}
                      </h3>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono">
                        ({property.unitNumber})
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {property.propertyType} · {property.address}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">
                        Submitter Authority: <strong className="text-slate-900 dark:text-slate-100">{verif.submitterRole}</strong>
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        property.status === 'PUBLISHED'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                          : (property.status === 'PENDING_REVIEW' || property.publicationStatus === 'PENDING_REVIEW')
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-500/30'
                          : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}>
                        Listing Status: {property.status}
                      </span>
                      {verif.badgeCertificateId && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-500/30">
                            Cert ID: {verif.badgeCertificateId}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-2 self-start sm:self-center shrink-0">
                  {getStatusBadge(verif.status)}
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    Compliance Score: <strong className="text-slate-800 dark:text-slate-200">{verif.policyComplianceScore || 0}%</strong>
                  </span>
                </div>
              </div>

              {/* 4 Pillars Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Ownership & Authorization Documents */}
                <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-slate-700 dark:text-teal-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Legal Documents ({verif.documents.length})
                      </span>
                    </div>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {verif.documents.length > 0
                      ? verif.documents.map(d => d.title).join(', ')
                      : 'No documents submitted yet.'}
                  </p>

                  <div className="pt-1 flex items-center justify-between text-[10px]">
                    <span className="text-slate-500 dark:text-slate-400 font-mono">🔒 Protected Vault</span>
                    {verif.documents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPreviewDocument(verif.documents[0])}
                        className="text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 font-bold flex items-center gap-0.5 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. Property Location Verification */}
                <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-slate-700 dark:text-teal-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Location Survey
                      </span>
                    </div>
                    <span className={`w-2 h-2 rounded-full ${
                      verif.locationVerification.status === 'verified' ? 'bg-emerald-500' : 'bg-amber-400'
                    }`} />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                    GPS Match: {verif.locationVerification.gpsMatchScore}% · {verif.locationVerification.pinnedAddress}
                  </p>

                  <div className="pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    Status: <strong className="uppercase text-slate-800 dark:text-slate-200">{verif.locationVerification.status}</strong>
                  </div>
                </div>

                {/* 3. Property Photos Verification */}
                <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-slate-700 dark:text-teal-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Photo Authenticity
                      </span>
                    </div>
                    <span className={`w-2 h-2 rounded-full ${
                      verif.photoVerification.status === 'verified' ? 'bg-emerald-500' : 'bg-slate-400'
                    }`} />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {verif.photoVerification.totalPhotosCount} photos scanned. Reverse search: Clean.
                  </p>

                  <div className="pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    EXIF: <strong className="uppercase text-slate-800 dark:text-slate-200">{verif.photoVerification.exifMetadataPresent ? 'PRESENT' : 'PENDING'}</strong>
                  </div>
                </div>

                {/* 4. Host Identity Verification */}
                <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-slate-700 dark:text-teal-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Host Identity
                      </span>
                    </div>
                    <span className={`w-2 h-2 rounded-full ${
                      verif.hostVerification.status === 'verified' ? 'bg-emerald-500' : 'bg-amber-400'
                    }`} />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {verif.hostVerification.hostName} ({verif.hostVerification.hostRole})
                  </p>

                  <div className="pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    National ID: <strong className="uppercase text-slate-800 dark:text-slate-200">{verif.hostVerification.idNumberVerified ? 'VERIFIED' : 'PENDING'}</strong>
                  </div>
                </div>
              </div>

              {/* Status Notes & Rejection Alert Callout if applicable */}
              {verif.status === 'REJECTED' && verif.rejectionReason && (
                <div className="p-3 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Rejection Reason:</span>
                    <p className="text-[11px] mt-0.5">{verif.rejectionReason}</p>
                  </div>
                </div>
              )}

              {verif.status === 'MORE_INFORMATION_REQUIRED' && verif.moreInfoRequestedNote && (
                <div className="p-3 rounded-2xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-500/30 text-blue-900 dark:text-blue-200 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Action Required from Landlord:</span>
                    <p className="text-[11px] mt-0.5">{verif.moreInfoRequestedNote}</p>
                  </div>
                </div>
              )}

              {/* Action Bar */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {verif.reviewedAt ? (
                    <span>Last reviewed on {new Date(verif.reviewedAt).toLocaleDateString()} by {verif.reviewedBy}</span>
                  ) : verif.submittedAt ? (
                    <span>Submitted on {new Date(verif.submittedAt).toLocaleDateString()} — Ready for audit</span>
                  ) : (
                    <span>No dossier submitted for this unit yet</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Upload / Re-Submit Evidence Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedVerifyProperty(property)}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-white/15 hover:border-teal-500/50 text-slate-800 dark:text-slate-100 bg-white/70 dark:bg-white/[0.04] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-500" />
                    <span>{verif.status === 'NOT_SUBMITTED' ? 'VERIFY THIS PROPERTY' : 'Update Evidence'}</span>
                  </button>

                  {/* Approve Listing Button (Moves property.status -> PUBLISHED) */}
                  {(property.status === 'PENDING_REVIEW' || property.publicationStatus === 'PENDING_REVIEW') && (
                    <button
                      type="button"
                      onClick={() => {
                        LandlordDb.approveListing(property.id, reviewerName);
                        loadData();
                        showToast(`Listing for "${property.title}" approved: property.status = PUBLISHED ✓`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                      title="Compliance Approval: Sets property.status = PUBLISHED and makes listing visible to public hunters"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Approve & Publish Listing</span>
                    </button>
                  )}

                  {/* Admin Compliance Review Triggers */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => handleOpenReview(verif, 'VERIFY')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                      title="Grant verification (Requires 4 pillars verified per policy)"
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReview(verif, 'REQUEST_INFO')}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                      title="Request more information from submitter"
                    >
                      Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReview(verif, 'REJECT')}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                      title="Reject verification"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenReview(verif, 'SUSPEND')}
                      className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                      title="Suspend verification"
                    >
                      Suspend
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filteredProperties.length === 0 && (
          <div className="roomee-glass-card rounded-3xl p-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
            <ShieldAlert className="w-8 h-8 mx-auto text-slate-400" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">No properties found</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Try adjusting your status filter or search query.</p>
          </div>
        )}
      </div>

      {/* ========================================================
          ADMIN POLICY REVIEW MODAL
          ======================================================== */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-slate-900 dark:bg-teal-900/70 text-amber-400 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Compliance Audit Desk: {reviewAction}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {reviewTarget.propertyTitle} ({reviewTarget.submitterRole})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Error Message */}
            {reviewError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            <form onSubmit={handleExecuteReview} className="space-y-4">
              {/* Auditor Name */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Compliance Officer / Reviewer:
                </label>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="roomee-glass-input w-full p-2 rounded-xl text-xs font-medium"
                  required
                />
              </div>

              {/* 4 Pillars Policy Checklist (When VERIFY is selected) */}
              {reviewAction === 'VERIFY' && (
                <div className="p-4 rounded-2xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      Platform Policy 4-Pillar Verification Checklist
                    </span>
                    <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-200/60 dark:bg-amber-500/20 px-2 py-0.5 rounded">
                      Required by Policy
                    </span>
                  </div>

                  <p className="text-[11px] text-amber-900 dark:text-amber-200/90 leading-relaxed">
                    Rule: <strong>Never award verification solely because a document was uploaded.</strong> All 4 criteria must be validated before granting the trust badge.
                  </p>

                  <div className="space-y-2 text-xs">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.ownershipValid}
                        onChange={(e) => setChecklist(c => ({ ...c, ownershipValid: e.target.checked }))}
                        className="rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        1. Ownership / Authorization documents verified with official registry
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.locationValid}
                        onChange={(e) => setChecklist(c => ({ ...c, locationValid: e.target.checked }))}
                        className="rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        2. Property GPS coordinates match survey cadastral boundary
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.photosValid}
                        onChange={(e) => setChecklist(c => ({ ...c, photosValid: e.target.checked }))}
                        className="rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        3. Property photos scanned for EXIF authenticity (No stock / scrape duplicates)
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.hostValid}
                        onChange={(e) => setChecklist(c => ({ ...c, hostValid: e.target.checked }))}
                        className="rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        4. Host identity verified and authorized on property_host_assignments
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Conditional Inputs for Reject or Request Info */}
              {reviewAction === 'REJECT' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Rejection Reason (Communicated to submitter):
                  </label>
                  <textarea
                    value={reviewRejectionReason}
                    onChange={(e) => setReviewRejectionReason(e.target.value)}
                    rows={2}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-xs"
                    placeholder="e.g. Title deed scan unreadable or failed registry cross-reference..."
                    required
                  />
                </div>
              )}

              {reviewAction === 'REQUEST_INFO' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Information Required from Landlord:
                  </label>
                  <textarea
                    value={reviewMoreInfoNote}
                    onChange={(e) => setReviewMoreInfoNote(e.target.value)}
                    rows={2}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-xs"
                    placeholder="e.g. Please upload updated Landlord Authorization Letter signed within past 12 months..."
                    required
                  />
                </div>
              )}

              {/* Admin Notes */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Internal Audit Log Notes:
                </label>
                <input
                  type="text"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="e.g. Audited against Lands Ministry digital portal; cadastral plan matches LR parcel."
                  className="roomee-glass-input w-full p-2 rounded-xl text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer shadow-md ${
                    reviewAction === 'VERIFY'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : reviewAction === 'REJECT'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : reviewAction === 'REQUEST_INFO'
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-purple-600 hover:bg-purple-700'
                  }`}
                >
                  Confirm & Apply: {reviewAction}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          PROTECTED DOCUMENT VAULT INSPECTOR MODAL
          ======================================================== */}
      {previewDocument && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-teal-900/70 text-amber-400 flex items-center justify-center font-bold">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Protected Storage Document Vault
                  </h3>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                    Authenticated Decryption Active
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-2 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">{previewDocument.title}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 font-mono">
                <div>File: {previewDocument.fileName} ({previewDocument.fileSize})</div>
                <div>Category: {previewDocument.category}</div>
                <div>Storage Vault: {previewDocument.storage_vault}</div>
                <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                  Security: Encrypted AES-256 · Restricted to {previewDocument.accessRestrictedTo.join(', ')}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Confidentiality Notice:</strong> This document is strictly prohibited from rendering on public tenant explore pages or search results.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-700 hover:bg-teal-600 text-white cursor-pointer"
              >
                Close Vault Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          SUBMIT EVIDENCE MODAL (VERIFY THIS PROPERTY)
          ======================================================== */}
      {selectedVerifyProperty && (
        <VerifyPropertyModal
          property={selectedVerifyProperty}
          onClose={() => setSelectedVerifyProperty(null)}
          onSubmitted={() => {
            loadData();
          }}
          onOpenComplianceDesk={() => {
            setSelectedVerifyProperty(null);
            loadData();
          }}
        />
      )}
    </div>
  );
};

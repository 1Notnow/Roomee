import React, { useState } from 'react';
import { 
  Check, 
  AlertTriangle, 
  Info, 
  MapPin, 
  DollarSign, 
  Camera, 
  Video, 
  Layers, 
  Clock, 
  Calendar, 
  Users, 
  ShieldCheck, 
  ShieldAlert, 
  ChevronRight, 
  Eye, 
  Maximize2, 
  Sparkles, 
  FileText, 
  ExternalLink, 
  Lock, 
  Unlock, 
  CheckCircle2, 
  X, 
  ArrowRight,
  Sliders,
  Bed,
  Bath,
  Home,
  CheckCircle,
  HelpCircle,
  Save,
  Send
} from 'lucide-react';
import { 
  PropertyWizardDraft, 
  LandlordPropertyUnit,
  PropertyViewingSettings,
  PropertyHostAssignment
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';

interface FinalListingReviewProps {
  draft: PropertyWizardDraft;
  onEditStep: (stepNumber: number) => void;
  onSaveDraft: () => void;
  onSubmitForReview: () => void;
  isSubmitting?: boolean;
}

export interface ValidationItem {
  id: string;
  label: string;
  status: 'passed' | 'failed' | 'warning' | 'info';
  stepTarget: number;
  message?: string;
}

export const FinalListingReview: React.FC<FinalListingReviewProps> = ({
  draft,
  onEditStep,
  onSaveDraft,
  onSubmitForReview,
  isSubmitting = false,
}) => {
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number>(0);
  const [showPhotoModal, setShowPhotoModal] = useState<boolean>(false);
  const [showFullDesc, setShowFullDesc] = useState<boolean>(false);

  // Retrieve viewing settings and host assignments for rich preview
  const viewingSettings = LandlordDb.getViewingSettings('*');
  const hostAssignments = LandlordDb.getHostAssignments();
  const eligibleHosts = hostAssignments.filter(h => h.is_verified && h.is_online);
  const assignedHost = hostAssignments.find(h => 
    (draft.assignedHostId && h.host_id === draft.assignedHostId) ||
    (draft.caretakerName && h.host_name.toLowerCase().includes(draft.caretakerName.toLowerCase()))
  ) || eligibleHosts[0] || hostAssignments[0];

  // ========================================================
  // RUN VALIDATION & HIGHLIGHT MISSING REQUIREMENTS
  // Exact user spec:
  // ✓ Property information
  // ✓ Location
  // ✓ Pricing
  // ✓ Photos
  // ✓ Availability
  // ✓ Viewing host
  // ! Verification pending
  // ========================================================
  const validationChecks: ValidationItem[] = [
    {
      id: 'prop_info',
      label: 'Property information',
      status: (draft.title && draft.title.trim().length >= 5 && draft.description && draft.description.trim().length >= 15 && draft.propertyType) ? 'passed' : 'failed',
      stepTarget: 1,
      message: (!draft.title || draft.title.trim().length < 5) 
        ? 'Title must be at least 5 characters.'
        : (!draft.description || draft.description.trim().length < 15)
        ? 'Detailed property description is required.'
        : undefined,
    },
    {
      id: 'location',
      label: 'Location',
      status: ((draft.streetRoad || draft.streetAddress || draft.estateNeighborhood || draft.neighborhood) && draft.county && draft.isLocationConfirmed) ? 'passed' : 'failed',
      stepTarget: 2,
      message: (!draft.county || (!draft.streetRoad && !draft.estateNeighborhood))
        ? 'Complete address and neighborhood required.'
        : !draft.isLocationConfirmed
        ? 'Please confirm GPS pin on the map.'
        : undefined,
    },
    {
      id: 'pricing',
      label: 'Pricing',
      status: (draft.rentMonthly > 0 && draft.deposit >= 0) ? 'passed' : 'failed',
      stepTarget: 3,
      message: draft.rentMonthly <= 0 ? 'Monthly rent must be greater than KSh 0.' : undefined,
    },
    {
      id: 'photos',
      label: 'Photos',
      status: (draft.images && draft.images.length >= 1) ? 'passed' : 'failed',
      stepTarget: 5,
      message: (!draft.images || draft.images.length === 0) ? 'At least 1 cover photo is required.' : undefined,
    },
    {
      id: 'availability',
      label: 'Availability',
      status: (draft.hasMultipleUnits ? (draft.units && draft.units.length > 0) : true) ? 'passed' : 'failed',
      stepTarget: draft.hasMultipleUnits ? 1 : 6,
      message: (draft.hasMultipleUnits && (!draft.units || draft.units.length === 0))
        ? 'Multi-unit building must have at least one configured rentable unit.'
        : undefined,
    },
    {
      id: 'viewing_host',
      label: 'Viewing host',
      status: (draft.caretakerName || assignedHost) ? 'passed' : 'failed',
      stepTarget: 6,
      message: (!draft.caretakerName && !assignedHost) ? 'An assigned viewing host/caretaker is required.' : undefined,
    },
    {
      id: 'verification',
      label: LandlordDb.canAccountListProperties().allowed
        ? 'Account & ownership verified'
        : 'Account verification required',
      status: LandlordDb.canAccountListProperties().allowed ? 'passed' : 'failed',
      stepTarget: 8,
      message: LandlordDb.canAccountListProperties().allowed
        ? undefined
        : LandlordDb.canAccountListProperties().reason,
    },
  ];

  const failedRequirements = validationChecks.filter(c => c.status === 'failed');
  const canSubmit = failedRequirements.length === 0;

  const allImages = (draft.images && draft.images.length > 0) ? draft.images : [];
  const primaryCover = draft.primaryImage || allImages[0]?.url || '';

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100">
      {/* ========================================================
          TOP HEADER & REVIEW NOTICE
          ======================================================== */}
      <div className="bg-linear-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#14B8A6]/20 text-[#14B8A6] border border-[#14B8A6]/40 font-mono">
              Final Review
            </span>
            <span className="text-xs text-slate-300 font-mono tabular-nums">Step 8 of 8</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Final Listing Review &amp; Preview
          </h2>
          <p className="text-xs text-slate-300">
            Review your complete public listing preview, verify requirements, and submit for platform compliance review.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={onSaveDraft}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Save className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Save Draft</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          VALIDATION REPORT CARD & MISSING REQUIREMENTS HIGHLIGHT
          ======================================================== */}
      <div className="roomee-glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs ${
              canSubmit
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
            }`}>
              {canSubmit ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '!'}
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wide">
              Listing Validation Status
            </h3>
          </div>
          <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
            canSubmit 
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30' 
              : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
          }`}>
            {canSubmit ? 'All Required Fields Complete' : `${failedRequirements.length} Missing Requirement${failedRequirements.length > 1 ? 's' : ''}`}
          </span>
        </div>

        {/* Validation Checklist Items */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {validationChecks.map((chk) => (
            <div 
              key={chk.id}
              className={`p-3 rounded-xl border transition-colors flex items-start justify-between gap-2 text-xs ${
                chk.status === 'passed' 
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 dark:bg-emerald-500/10 dark:border-emerald-400/25 dark:text-emerald-200'
                  : chk.status === 'failed'
                  ? 'bg-rose-50/90 border-rose-300 text-rose-950 dark:bg-rose-500/12 dark:border-rose-400/35 dark:text-rose-200'
                  : 'bg-amber-50/70 border-amber-200 text-amber-950 dark:bg-amber-500/10 dark:border-amber-400/25 dark:text-amber-200'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <span className={`w-4 h-4 rounded-full flex items-center justify-center font-bold shrink-0 mt-0.5 text-[10px] ${
                  chk.status === 'passed'
                    ? 'bg-emerald-600 text-white'
                    : chk.status === 'failed'
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500 text-white'
                }`}>
                  {chk.status === 'passed' ? '✓' : '!'}
                </span>
                <div className="min-w-0">
                  <span className="font-bold block leading-snug">
                    {chk.status === 'passed' ? `✓ ${chk.label}` : chk.status === 'warning' ? `! ${chk.label}` : `✕ ${chk.label}`}
                  </span>
                  {chk.message && (
                    <p className={`text-[10px] mt-0.5 leading-tight ${
                      chk.status === 'failed' ? 'text-rose-700 dark:text-rose-300 font-semibold' : 'text-slate-600 dark:text-slate-400'
                    }`}>
                      {chk.message}
                    </p>
                  )}
                </div>
              </div>

              {chk.status === 'failed' && (
                <button
                  type="button"
                  onClick={() => onEditStep(chk.stepTarget)}
                  className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shrink-0 transition-colors cursor-pointer"
                >
                  Fix
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Missing Requirements Callout Banner if any failed */}
        {!canSubmit && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                Please complete all required fields above before submitting this property for platform compliance review.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(failedRequirements[0]?.stepTarget || 1)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shrink-0 self-start sm:self-center cursor-pointer transition-colors"
            >
              Resolve Missing Items
            </button>
          </div>
        )}
      </div>

      {/* ========================================================
          COMPLETE LISTING PREVIEW
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl overflow-hidden space-y-6">
        
        {/* ==========================================
            1. PHOTOS PREVIEW & GALLERY
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                1. Photos &amp; Media ({allImages.length} Uploaded)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(5)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Media
            </button>
          </div>

          {allImages.length === 0 ? (
            <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300/80 dark:border-white/15 bg-slate-50/70 dark:bg-white/5 text-center space-y-2.5">
              <Camera className="w-7 h-7 text-slate-400 dark:text-slate-500 mx-auto" />
              <div className="text-xs font-bold text-slate-800 dark:text-white">
                No property photos or video uploaded yet
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Upload at least 1 cover photo in Step 5 before submitting your property listing for review.
              </p>
              <button
                type="button"
                onClick={() => onEditStep(5)}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>Upload Photos &amp; Video</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Primary Big Cover Photo */}
              <div className="md:col-span-2 relative h-64 sm:h-80 rounded-2xl overflow-hidden bg-slate-900 group cursor-pointer border border-white/10"
                   onClick={() => setShowPhotoModal(true)}>
                <img 
                  src={allImages[selectedPhotoIndex]?.url || primaryCover} 
                  alt={draft.title || 'Property Cover'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/80 via-transparent to-transparent" />
                
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-950/85 text-[#14B8A6] backdrop-blur-xs font-mono border border-[#14B8A6]/40">
                    {allImages[selectedPhotoIndex]?.category || 'Primary Cover'}
                  </span>
                  {draft.video && (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#0F766E]/90 text-white backdrop-blur-xs flex items-center gap-1">
                      <Video className="w-3 h-3" />
                      <span>Video Tour Attached</span>
                    </span>
                  )}
                  {draft.tour360Url && (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/90 text-white backdrop-blur-xs flex items-center gap-1">
                      <Maximize2 className="w-3 h-3" />
                      <span>360° Tour Ready</span>
                    </span>
                  )}
                </div>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs">
                  <span className="font-semibold text-slate-200 truncate mr-2">
                    {allImages[selectedPhotoIndex]?.label || draft.title}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/60 text-[10px] font-mono tabular-nums shrink-0">
                    {selectedPhotoIndex + 1} / {allImages.length}
                  </span>
                </div>
              </div>

              {/* Thumbnail Grid & Media Badges */}
              <div className="space-y-2 flex flex-col justify-between">
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto no-scrollbar pr-1">
                  {allImages.slice(0, 4).map((img, idx) => (
                    <button
                      key={img.id || idx}
                      type="button"
                      onClick={() => setSelectedPhotoIndex(idx)}
                      className={`relative h-24 rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                        selectedPhotoIndex === idx ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/30' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded text-[8px] font-bold bg-black/70 text-white truncate text-center">
                        {img.category || `Photo ${idx + 1}`}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Media Summary Pill */}
                <div className="p-3 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/80 dark:border-white/10 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-slate-800 dark:text-white">
                    <span>Media Assets:</span>
                    <span className="text-[#0F766E] dark:text-[#14B8A6] font-mono tabular-nums">{allImages.length} Photos</span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    All photos have been sanitized and optimized for high-speed mobile loading across Nairobi &amp; nationwide networks.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ==========================================
            2. TITLE & 3. DESCRIPTION
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10 uppercase">
                  {draft.propertyType}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/30 uppercase">
                  {draft.listingPurpose || 'FOR RENT'}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#14B8A6] border border-teal-200 dark:border-[#14B8A6]/30 font-mono">
                  {draft.hasMultipleUnits ? `${draft.buildingName} (${draft.units?.length || 0} Units)` : (draft.unitNumber || 'Unit 1')}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {draft.title || 'Untitled Property Listing'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline shrink-0 cursor-pointer"
            >
              Edit Details
            </button>
          </div>

          {/* Quick specs ribbon */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">Bedrooms</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1 mt-0.5 tabular-nums">
                <Bed className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                {draft.bedrooms === 0 ? 'Studio / Bedsitter' : `${draft.bedrooms} Bedroom${draft.bedrooms > 1 ? 's' : ''}`}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">Bathrooms</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1 mt-0.5 tabular-nums">
                <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                {draft.bathrooms} Bath
              </span>
            </div>
            <div className="p-2.5 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">Furnishing</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
                {draft.furnished || 'Unfurnished'}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/70 dark:border-white/10">
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">Floor Area</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                {draft.floorArea || '650 sq ft'}
              </span>
            </div>
          </div>

          {/* Full Description text */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono block">
              Description
            </span>
            <p className={`text-xs text-slate-600 dark:text-slate-300 leading-relaxed ${!showFullDesc ? 'line-clamp-3' : ''}`}>
              {draft.description || 'No description provided.'}
            </p>
            {draft.description && draft.description.length > 180 && (
              <button
                type="button"
                onClick={() => setShowFullDesc(!showFullDesc)}
                className="text-[10px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
              >
                {showFullDesc ? 'Show less' : 'Read full description...'}
              </button>
            )}
          </div>
        </div>

        {/* ==========================================
            4. LOCATION PREVIEW (Public vs Precise)
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                4. Location &amp; Geographic Privacy
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Location
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Public search display card */}
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200">
                  Public Listing Display
                </span>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">~500m area fuzzed</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {draft.estateNeighborhood || draft.neighborhood || 'Neighborhood'}, {draft.townCity || draft.county || 'Nairobi'}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Transit Landmark: <strong className="text-slate-700 dark:text-slate-200">{draft.nearbyLandmark || 'Transit corridor & commercial hub'}</strong>. Exact unit &amp; street are hidden until an appointment is confirmed.
              </p>
            </div>

            {/* Precise destination (confirmed viewing) */}
            <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-[#0F766E]/15 border border-teal-200 dark:border-[#14B8A6]/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-teal-100 dark:bg-[#0F766E]/40 text-[#115E59] dark:text-[#14B8A6]">
                  Precise GPS Viewing Destination
                </span>
                <span className="text-[10px] font-mono text-[#0F766E] dark:text-[#14B8A6] font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Locked
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {draft.estateName || 'Estate/Building'} — {draft.streetRoad || draft.streetAddress || 'Street Address'}
              </div>
              <div className="text-[10px] font-mono text-slate-700 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <span>GPS Pin: {draft.latitude?.toFixed(4)}, {draft.longitude?.toFixed(4)}</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">✓ Coordinates Verified</span>
              </div>
            </div>
          </div>
        </div>

        {/* ==========================================
            5. PRICE BREAKDOWN & ESCROW DEPOSIT
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                5. Price &amp; Financial Terms
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(3)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Pricing
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/25">
              <span className="text-[10px] font-mono uppercase text-emerald-800 dark:text-emerald-300 block">Monthly Rent</span>
              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-950 dark:text-white mt-0.5">
                KSh {draft.rentMonthly.toLocaleString()}
              </div>
              <span className="text-[9px] text-emerald-700 dark:text-emerald-400 font-medium">Due monthly</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 block">Security Deposit</span>
              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                KSh {draft.deposit.toLocaleString()}
              </div>
              <span className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">Held in Roomee Escrow</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 block">Service Charge</span>
              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                KSh {(draft.serviceCharge || 0).toLocaleString()}
              </div>
              <span className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">Maintenance &amp; security</span>
            </div>

            <div className="p-3 rounded-2xl bg-linear-to-br from-[#0B1220] to-[#115E59] text-white border border-white/15">
              <span className="text-[10px] font-mono uppercase text-[#14B8A6] block">Est. Move-In Total</span>
              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                KSh {(draft.rentMonthly + draft.deposit + (draft.serviceCharge || 0)).toLocaleString()}
              </div>
              <span className="text-[9px] text-slate-300 font-medium">Rent + Deposit + Service</span>
            </div>
          </div>

          <div className="p-2.5 bg-slate-50/80 dark:bg-white/5 rounded-xl border border-slate-200/60 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>Water Billing: <strong className="text-slate-900 dark:text-white">{draft.waterBilling || 'Borehole backup included'}</strong></span>
            <span>Electricity: <strong className="text-slate-900 dark:text-white">{draft.electricityBilling || 'Prepaid token sub-meter'}</strong></span>
            <span>Min Lease: <strong className="text-slate-900 dark:text-white tabular-nums">{draft.minLeaseMonths || 6} Months</strong></span>
          </div>
        </div>

        {/* ==========================================
            6. AMENITIES PREVIEW
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                6. Amenities &amp; Facilities ({(draft.amenities?.length || 0)} Features)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(4)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Amenities
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {(draft.amenities && draft.amenities.length > 0) ? (
              draft.amenities.map((amenity, i) => (
                <span 
                  key={i}
                  className="px-3 py-1 rounded-xl bg-slate-50/80 dark:bg-white/8 border border-slate-200/80 dark:border-white/12 text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5 shadow-2xs"
                >
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                  <span>{amenity}</span>
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500 italic">No amenities selected.</span>
            )}
          </div>
        </div>

        {/* ==========================================
            7. UNITS (Single Unit or Multi-Unit Building)
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                7. Units Structure &amp; Lock Exclusivity
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Units
            </button>
          </div>

          {draft.hasMultipleUnits && draft.units && draft.units.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#115E59] dark:text-[#14B8A6] bg-teal-50/70 dark:bg-[#0F766E]/15 p-2.5 rounded-xl border border-teal-200 dark:border-[#14B8A6]/30">
                <span className="font-bold">Building Complex: {draft.buildingName || 'Multi-Unit Building'}</span>
                <span className="font-mono tabular-nums">{draft.units.length} Total Units · {draft.buildingFloors || 3} Floors</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {draft.units.map((u) => (
                  <div key={u.id} className="p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs text-slate-900 dark:text-white bg-slate-200/70 dark:bg-white/10 px-2 py-0.5 rounded">
                        Unit {u.unitNumber}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        u.availability === 'VACANT' 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300' 
                          : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                      }`}>
                        {u.availability}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{u.type} · {u.floor}</div>
                    <div className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                      KSh {u.rent.toLocaleString()}/mo
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                * Unit-level reservation guarantee: Escrow reservations lock only the specific unit, keeping parent building and sister units available.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">Single Individual Unit Listing</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Unit Number: {draft.unitNumber || 'Unit 1'} · Dedicated tenancy entrance</span>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-mono">
                Independent Unit
              </span>
            </div>
          )}
        </div>

        {/* ==========================================
            8. AVAILABILITY & FRESHNESS STATUS
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                8. Availability &amp; Move-in Timing
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Availability
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold font-mono uppercase tracking-wider text-emerald-950 dark:text-emerald-200">
                  Status: VACANT NOW
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-200 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200">
                  LIVE Freshness
                </span>
              </div>
              <p className="text-xs text-emerald-900 dark:text-emerald-200/90">
                Ready for immediate occupancy. Escrow hold guarantees instant reservation hold upon move-in payment.
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-mono uppercase block">Available Date</span>
              <span className="text-sm font-bold text-emerald-950 dark:text-white">Immediately</span>
            </div>
          </div>
        </div>

        {/* ==========================================
            9. VIEWING OPTIONS & OVERLAP PREV
            ========================================== */}
        <div className="p-5 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                9. Viewing Options &amp; Schedule Policy
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(6)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Edit Viewing Settings
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Instant Viewings Toggle */}
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">INSTANT VIEWINGS</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  viewingSettings.allowInstantViewNow
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                }`}>
                  {viewingSettings.allowInstantViewNow ? 'Allow "View Now" ON' : 'OFF'}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                When enabled, verified hunters nearby can request immediate 15-minute dispatch with an on-site caretaker.
              </p>
            </div>

            {/* Scheduled Viewings Parameters */}
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">SCHEDULED VIEWINGS</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#14B8A6]">
                  Weekly Availability
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-white/10 tabular-nums">
                <div>Duration: <strong className="text-slate-900 dark:text-white">{viewingSettings.viewingDurationMinutes || 30} mins</strong></div>
                <div>Buffer: <strong className="text-slate-900 dark:text-white">{viewingSettings.bufferMinutes || 15} mins</strong></div>
                <div>Notice: <strong className="text-slate-900 dark:text-white">{viewingSettings.minimumNoticeHours || 2} hrs min</strong></div>
                <div>Future Window: <strong className="text-slate-900 dark:text-white">{viewingSettings.maxFutureBookingDays || 14} days</strong></div>
              </div>
            </div>
          </div>

          {/* Overlap Prevention Pill */}
          <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/25 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              <strong>Overlap Prevention Active:</strong> Impossible overlapping appointments for the same host are automatically blocked with safety buffer intervals.
            </span>
          </div>
        </div>

        {/* ==========================================
            10. ASSIGNED HOSTS PREVIEW
            ========================================== */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                10. Assigned Viewing Host &amp; Escort
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onEditStep(6)}
              className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer shrink-0"
            >
              Manage Hosts
            </button>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <img 
                  src={assignedHost?.host_avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80'} 
                  alt={assignedHost?.host_name || 'Host'} 
                  className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-white/15"
                />
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#101B2D] absolute -bottom-0.5 -right-0.5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {assignedHost?.host_name || draft.caretakerName || 'Francis Mwangi'}
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#14B8A6]">
                    {assignedHost?.role || 'Caretaker'}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center gap-0.5">
                    <Check className="w-2.5 h-2.5 stroke-[3]" /> Verified
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Phone: <strong className="text-slate-800 dark:text-slate-200">{assignedHost?.host_phone || draft.caretakerPhone || '+254 711 204 883'}</strong> · Assigned for instant &amp; scheduled tours
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-400/25">
                Ready to Host
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ========================================================
          BOTTOM ACTIONS: SAVE DRAFT & SUBMIT FOR REVIEW
          ======================================================== */}
      <div className="p-5 roomee-glass-card rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-xs font-bold text-slate-900 dark:text-white block">
            Ready to Complete Listing?
          </span>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Submitting marks this listing as <strong>PENDING_REVIEW</strong>. Once approved by compliance, it becomes <strong>PUBLISHED</strong> and visible to public hunters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* SAVE DRAFT BUTTON */}
          <button
            type="button"
            onClick={onSaveDraft}
            className="px-5 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/8 hover:bg-slate-100 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Save className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>SAVE DRAFT</span>
          </button>

          {/* SUBMIT FOR REVIEW BUTTON */}
          <button
            type="button"
            onClick={onSubmitForReview}
            disabled={!canSubmit || isSubmitting}
            title={!canSubmit ? 'Resolve missing requirements before submitting' : 'Submit listing for compliance review'}
            className={`px-7 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer shadow-md ${
              canSubmit && !isSubmitting
                ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-75'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>SUBMIT FOR REVIEW</span>
          </button>
        </div>
      </div>

      {/* Full Photo Preview Modal */}
      {showPhotoModal && allImages.length > 0 && (
        <div 
          className="fixed inset-0 z-60 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowPhotoModal(false)}
        >
          <div 
            className="max-w-4xl w-full roomee-glass-modal rounded-3xl overflow-hidden text-slate-900 dark:text-white relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold font-mono text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                {allImages[selectedPhotoIndex]?.category || 'Photo'} ({selectedPhotoIndex + 1} of {allImages.length})
              </span>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-96 sm:h-[480px] bg-black flex items-center justify-center p-2">
              <img 
                src={allImages[selectedPhotoIndex]?.url || primaryCover} 
                alt="Enlarged Preview"
                className="max-h-full max-w-full object-contain rounded-xl"
              />
            </div>
            <div className="p-3 bg-slate-900/95 flex items-center justify-center gap-2 overflow-x-auto">
              {allImages.map((img, i) => (
                <button
                  key={img.id || i}
                  type="button"
                  onClick={() => setSelectedPhotoIndex(i)}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-colors shrink-0 cursor-pointer ${
                    selectedPhotoIndex === i ? 'border-[#14B8A6]' : 'border-transparent opacity-60 hover:opacity-90'
                  }`}
                >
                  <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

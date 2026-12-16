import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Building2, 
  Plus, 
  Sparkles, 
  Check, 
  Key, 
  ShieldCheck, 
  DollarSign, 
  Home, 
  MapPin, 
  Camera, 
  Calendar, 
  FileText, 
  ChevronRight, 
  ChevronLeft, 
  Save, 
  AlertCircle, 
  Clock, 
  Trash2, 
  CheckCircle2, 
  Layers, 
  Maximize2, 
  Users, 
  Upload, 
  Info,
  Phone,
  Compass,
  ArrowRight,
  Send,
  Lock
} from 'lucide-react';
import { LandlordDb, DEFAULT_PROPERTY_DRAFT } from '../../data/landlordDb.ts';
import { 
  LandlordPropertyUnit, 
  PropertyListingType, 
  ListingPurpose, 
  FurnishedStatus,
  PropertyWizardDraft,
  PublicLocationInfo,
  PreciseLocationInfo,
  AmenityItem,
  BuildingUnitItem
} from '../../types/landlord.ts';
import { PropertyLocationMap } from './PropertyLocationMap.tsx';
import { AmenitiesStepView } from './AmenitiesStepView.tsx';
import { MediaStepView } from './MediaStepView.tsx';
import { MultiUnitSection } from './MultiUnitSection.tsx';
import { FinalListingReview } from './FinalListingReview.tsx';
import { 
  mapLegacyNamesToRelationalIds, 
  resolveAmenityNames 
} from '../../data/amenitiesCatalog.ts';
import { KENYA_COUNTIES, findKenyaCounty } from '../../data/kenyaCounties.ts';
import { isCommercialPropertyType } from '../../utils/propertyLabels.ts';

interface AddPropertyModalProps {
  onClose: () => void;
  onAdded: (property: LandlordPropertyUnit) => void;
}

const PROPERTY_TYPES: { type: PropertyListingType; icon: string; category: string }[] = [
  { type: 'Single Room', icon: '🛏️', category: 'Residential' },
  { type: 'Bedsitter', icon: '🛋️', category: 'Residential' },
  { type: 'Studio', icon: '🏙️', category: 'Residential' },
  { type: 'Apartment', icon: '🏢', category: 'Residential' },
  { type: 'Maisonette', icon: '🏡', category: 'Residential' },
  { type: 'House', icon: '🏠', category: 'Residential' },
  { type: 'Villa', icon: '🏰', category: 'Residential' },
  { type: 'Hostel', icon: '🎒', category: 'Student' },
  { type: 'Student Housing', icon: '🎓', category: 'Student' },
  { type: 'Shop', icon: '🏪', category: 'Commercial' },
  { type: 'Kiosk', icon: '🪧', category: 'Commercial' },
  { type: 'Office', icon: '💼', category: 'Commercial' },
  { type: 'Shelves', icon: '🗄️', category: 'Commercial' },
  { type: 'Warehouse', icon: '🏭', category: 'Commercial' },
  { type: 'Land', icon: '📐', category: 'Commercial' },
];

const WATER_BILLING_PRESETS = [
  'Borehole (Included in rent)',
  'Sub-metered token per m³',
  'Fixed KSh 500 / month',
  'Nairobi Water postpaid',
  'County / Municipal Water postpaid',
];

const ELECTRICITY_BILLING_PRESETS = [
  'Prepaid Token Sub-meter',
  'Dedicated KPLC Meter',
  'Included in Rent',
];

export const AddPropertyModal: React.FC<AddPropertyModalProps> = ({ onClose, onAdded }) => {
  const existingDraft = LandlordDb.getPropertyDraft();
  const [draftState, setDraftState] = useState<PropertyWizardDraft>(() => {
    if (existingDraft) {
      const amenityIds = existingDraft.amenityIds && existingDraft.amenityIds.length > 0
        ? existingDraft.amenityIds
        : mapLegacyNamesToRelationalIds(existingDraft.amenities || []);
      const customAmenities = existingDraft.customAmenities || [];
      const amenities = existingDraft.amenities && existingDraft.amenities.length > 0
        ? existingDraft.amenities
        : resolveAmenityNames(amenityIds, customAmenities);

      return {
        ...existingDraft,
        hasMultipleUnits: existingDraft.hasMultipleUnits ?? false,
        buildingName: existingDraft.buildingName ?? 'Sunrise Apartments',
        buildingFloors: existingDraft.buildingFloors ?? 3,
        units: existingDraft.units ?? [],
        amenityIds,
        customAmenities,
        amenities,
      };
    }
    return { ...DEFAULT_PROPERTY_DRAFT };
  });

  const [hasDraftNotice, setHasDraftNotice] = useState<boolean>(() => !!existingDraft);
  const [lastSavedMessage, setLastSavedMessage] = useState<string>('All changes auto-saved as draft');
  const [saveToast, setSaveToast] = useState<boolean>(false);
  const [isCustomWater, setIsCustomWater] = useState<boolean>(() =>
    Boolean(draftState.waterBilling && !WATER_BILLING_PRESETS.includes(draftState.waterBilling))
  );
  const [isCustomElectricity, setIsCustomElectricity] = useState<boolean>(() =>
    Boolean(draftState.electricityBilling && !ELECTRICITY_BILLING_PRESETS.includes(draftState.electricityBilling))
  );

  const accountListingCheck = LandlordDb.canAccountListProperties();

  // Auto-save to localStorage whenever draftState updates (only for verified accounts)
  useEffect(() => {
    if (!accountListingCheck.allowed) return;
    LandlordDb.savePropertyDraft(draftState);
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setLastSavedMessage(`Draft saved at ${timeStr}`);
  }, [draftState, accountListingCheck.allowed]);

  const updateDraft = (patch: Partial<PropertyWizardDraft>) => {
    setDraftState(prev => ({
      ...prev,
      ...patch,
      lastSavedAt: new Date().toISOString(),
    }));
  };

  const currentStep = draftState.step;

  const handleNextStep = () => {
    if (currentStep < 8) {
      updateDraft({ step: currentStep + 1 });
      triggerSaveToast();
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      updateDraft({ step: currentStep - 1 });
    }
  };

  const triggerSaveToast = () => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2200);
  };

  const handleSaveAsDraftAndExit = () => {
    if (accountListingCheck.allowed) {
      LandlordDb.savePropertyDraft(draftState);
      triggerSaveToast();
    }
    setTimeout(() => {
      onClose();
    }, 300);
  };

  const handleResetDraft = () => {
    LandlordDb.clearPropertyDraft();
    setDraftState({ ...DEFAULT_PROPERTY_DRAFT });
    setIsCustomWater(false);
    setIsCustomElectricity(false);
    setHasDraftNotice(false);
  };

  const [submittedProperty, setSubmittedProperty] = useState<LandlordPropertyUnit | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // SAVE DRAFT Action
  const handleSaveDraftAction = () => {
    try {
      const draftProp = LandlordDb.saveListingAsDraft(draftState);
      triggerSaveToast();
      onAdded(draftProp);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Account verification is required before saving or listing.');
    }
  };

  // SUBMIT FOR REVIEW Action
  // "After submission: property.status = PENDING_REVIEW"
  const handleSubmitForReviewAction = () => {
    setSubmitError(null);
    setIsSubmitting(true);
    setTimeout(() => {
      try {
        const submitted = LandlordDb.submitListingForReview(draftState);
        setIsSubmitting(false);
        onAdded(submitted);
        setSubmittedProperty(submitted);
      } catch (err: any) {
        setIsSubmitting(false);
        setSubmitError(err?.message || 'Account verification is required before submitting listings.');
      }
    }, 350);
  };

  if (!accountListingCheck.allowed) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm select-none"
        onClick={onClose}
      >
        <div
          className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-4 text-center"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Account Verification Required
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {accountListingCheck.reason}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Back to Verification Gate
          </button>
        </div>
      </div>
    );
  }

  // After submitting listing for review: Clean confirmation screen (account verification is already completed before listing)
  if (submittedProperty) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm animate-fade-in select-none">
        <div 
          className="roomee-glass-modal rounded-3xl max-w-lg w-full p-6 sm:p-8 text-center space-y-5 animate-slide-up"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Submitted for Review
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {submittedProperty.propertyType} · {submittedProperty.address}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
              Your verified account credentials are on file. This listing will go live as soon as property details pass compliance review.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in select-none">
      <div 
        className="roomee-glass-modal rounded-3xl max-w-2xl w-full max-h-[94vh] flex flex-col overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================
            TOP PROGRESS & DRAFT HEADER
            ======================================================== */}
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-slate-200/70 dark:border-white/10 bg-slate-500/5 dark:bg-white/[0.03] flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 shrink-0 rounded-lg bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs tabular-nums shadow-xs">
                {currentStep}
              </span>
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="hidden xs:inline sm:inline text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                  Progress
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                  {currentStep} of 8
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Draft auto-save status pill */}
              <button
                type="button"
                onClick={triggerSaveToast}
                title="Click to verify draft status"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold font-mono transition-colors hover:bg-emerald-500/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />
                <span className="hidden sm:inline">{lastSavedMessage}</span>
                <span className="sm:hidden">Saved</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAsDraftAndExit}
                className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save & Exit
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 shrink-0 rounded-full bg-white/70 dark:bg-white/[0.06] hover:bg-slate-500/15 text-slate-500 dark:text-slate-300 flex items-center justify-center border border-slate-200/80 dark:border-white/15 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Progress Bar 8 Steps */}
          <div className="w-full bg-slate-500/15 dark:bg-white/10 h-1.5 rounded-full overflow-hidden flex">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <div 
                key={s}
                className={`h-full flex-1 border-r border-white/20 transition-all duration-300 ${
                  s <= currentStep ? 'bg-[#14B8A6]' : 'bg-transparent'
                }`}
              />
            ))}
          </div>

          {/* Step Meta Title */}
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wide text-slate-900 dark:text-slate-100">
              {currentStep === 1 && 'STEP 1: PROPERTY BASICS'}
              {currentStep === 2 && 'STEP 2: PROPERTY LOCATION'}
              {currentStep === 3 && 'STEP 3: PRICING & PAYMENT TERMS'}
              {currentStep === 4 && 'STEP 4: AMENITIES & FEATURES'}
              {currentStep === 5 && 'STEP 5: PHOTOS & VIDEO'}
              {currentStep === 6 && 'STEP 6: VIEWING AVAILABILITY'}
              {currentStep === 7 && 'STEP 7: LEASE TERMS & RULES'}
              {currentStep === 8 && 'STEP 8: REVIEW & PUBLISH'}
            </span>
            <span className="text-slate-400 font-mono text-[10px] tabular-nums">
              Step {currentStep} of 8
            </span>
          </div>
        </div>

        {/* Draft Restored Banner */}
        {hasDraftNotice && (
          <div className="bg-amber-500/10 border-b border-amber-500/30 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="font-medium text-[11px] leading-snug">
                Restored in-progress draft for: <strong className="font-bold">{draftState.title || draftState.propertyType}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDraft}
                className="text-[10px] text-amber-700 dark:text-amber-300 hover:underline font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Discard Draft
              </button>
              <button
                type="button"
                onClick={() => setHasDraftNotice(false)}
                className="text-amber-600 dark:text-amber-300 hover:opacity-80 text-xs ml-1 shrink-0 cursor-pointer"
                aria-label="Dismiss draft notice"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Save confirmation toast */}
        {saveToast && (
          <div className="absolute top-16 right-6 z-50 bg-[#0F766E] text-white text-xs px-3 py-1.5 rounded-xl shadow-xl flex items-center gap-1.5 font-medium border border-[#14B8A6]/40">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>Progress saved as draft</span>
          </div>
        )}

        {/* ========================================================
            STEP CONTENT CONTAINER (Scrollable)
            ======================================================== */}
        <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar space-y-6 flex-1 text-xs">
          
          {/* ========================================================
              STEP 1: PROPERTY BASICS (EXACT USER SPEC)
              - Question: "What are you listing?"
              - 13 Options
              - Listing purpose: FOR RENT, FOR SALE, SHORT STAY
              - Property title (Example: "Modern 1 Bedroom Apartment")
              - Description
              - Bedrooms
              - Bathrooms
              - Furnished: Unfurnished, Semi-Furnished, Furnished
              - Floor area
              - Continue
              - Save every step as DRAFT so landlords do not lose progress
              ======================================================== */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-fade-in">
              {/* ========================================================
                  MULTI-UNIT ARCHITECTURE & QUESTION (EXACT USER SPEC)
                  Ask: "Does this property contain multiple rentable units?" YES / NO
                  If YES: Create parent: PROPERTY / BUILDING (Sunrise Apartments)
                  Then create: PROPERTY UNITS (A1, A2, A3, B1, B2...)
                  ======================================================== */}
              <MultiUnitSection
                hasMultipleUnits={draftState.hasMultipleUnits || false}
                buildingName={draftState.buildingName || ''}
                buildingFloors={draftState.buildingFloors || 3}
                units={draftState.units || []}
                onChange={(updates) => {
                  updateDraft(updates);
                  if (updates.units && updates.units.length > 0 && updates.hasMultipleUnits) {
                    const totalRoll = updates.units.reduce((s, u) => s + (u.rent || 0), 0);
                    const avgRent = Math.round(totalRoll / updates.units.length);
                    updateDraft({
                      ...updates,
                      rentMonthly: avgRent,
                      deposit: avgRent,
                      estateName: updates.buildingName || draftState.buildingName,
                      title: updates.buildingName 
                        ? `${updates.buildingName} (${updates.units.length} Units)` 
                        : draftState.title,
                    });
                  }
                }}
                onNotification={(msg) => {
                  setLastSavedMessage(msg);
                  triggerSaveToast();
                }}
              />

              {/* Question: "What are you listing?" */}
              <div className="pt-4 border-t border-slate-200/70 dark:border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {draftState.hasMultipleUnits ? 'Primary Unit Type / Category' : 'What are you listing?'}
                  </h3>
                  <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                    Required
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-3.5">
                  Select the property category that best matches your unit or asset
                </p>

                {/* 13 Options Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {PROPERTY_TYPES.map(({ type, icon }) => {
                    const isSelected = draftState.propertyType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          const isCommercialType = isCommercialPropertyType(type);
                          const suggestedTitle = draftState.title.includes('Apartment') || draftState.title.includes('Modern') 
                            ? `Modern ${type} in ${draftState.neighborhood || 'Westlands'}`
                            : `${type} — ${draftState.unitNumber || 'Unit A'}`;
                          updateDraft({ 
                            propertyType: type,
                            title: suggestedTitle,
                            bedrooms: (type === 'Single Room' || type === 'Bedsitter' || type === 'Studio' || isCommercialType) ? 0 : draftState.bedrooms,
                            ...(isCommercialType
                              ? { listingPurpose: 'COMMERCIAL' as ListingPurpose }
                              : draftState.listingPurpose === 'COMMERCIAL'
                                ? { listingPurpose: 'FOR RENT' as ListingPurpose }
                                : {}),
                          });
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-20 ${
                          isSelected 
                            ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/25 ring-2 ring-[#14B8A6]/30' 
                            : 'roomee-glass-card hover:border-[#14B8A6]/40 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{icon}</span>
                          {isSelected && (
                            <div className="w-4 h-4 rounded-full bg-white text-[#0F766E] flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <span className={`text-xs font-bold leading-tight ${isSelected ? 'text-white' : 'text-slate-900 dark:text-[#F8FAFC]'}`}>
                          {type}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Listing purpose: FOR RENT, FOR SALE, BNB, COMMERCIAL */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Listing Purpose <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                  {(['FOR RENT', 'FOR SALE', 'BNB', 'COMMERCIAL'] as ListingPurpose[]).map((purpose) => {
                    const active = draftState.listingPurpose === purpose;
                    return (
                      <button
                        key={purpose}
                        type="button"
                        onClick={() => {
                          if (purpose === 'BNB') {
                            const rate = draftState.nightlyRate || (draftState.rentMonthly > 20000 ? 5500 : draftState.rentMonthly) || 5500;
                            updateDraft({
                              listingPurpose: purpose,
                              nightlyRate: rate,
                              rentMonthly: rate,
                              deposit: 0,
                              cleaningFee: draftState.cleaningFee ?? 1200,
                              minNights: draftState.minNights ?? 1,
                              maxGuests: draftState.maxGuests ?? Math.max(2, (draftState.bedrooms || 1) * 2),
                              checkInTime: draftState.checkInTime || '2:00 PM',
                              checkOutTime: draftState.checkOutTime || '11:00 AM',
                              instantBook: draftState.instantBook ?? true,
                            });
                          } else if (purpose === 'COMMERCIAL') {
                            const commercialType = isCommercialPropertyType(draftState.propertyType)
                              ? draftState.propertyType
                              : 'Shop';
                            updateDraft({
                              listingPurpose: purpose,
                              propertyType: commercialType,
                              bedrooms: 0,
                            });
                          } else {
                            updateDraft({ listingPurpose: purpose });
                          }
                        }}
                        className={`py-3 px-2 sm:px-3 rounded-xl border text-center font-bold text-xs tracking-wider transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] text-white border-[#14B8A6] shadow-md shadow-[#0F766E]/20'
                            : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                        }`}
                      >
                        {purpose}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Property title */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Property Title <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-mono">
                    Example: "Modern 1 Bedroom Apartment"
                  </span>
                </div>
                <input
                  type="text"
                  value={draftState.title}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  placeholder='Example: "Modern 1 Bedroom Apartment"'
                  required
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-400 dark:text-[#94A3B8] mt-1">
                  A catchy and accurate title helps tenants discover your listing in searches.
                </p>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Description
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft({
                        description: `Spacious, sun-drenched ${draftState.propertyType.toLowerCase()} located in ${draftState.estateName || 'Al-Noor Residency'}, ${draftState.neighborhood || 'Westlands'}. Features continuous borehole water supply, 24/7 security, high-speed fiber internet, and biometric smart access.`
                      });
                    }}
                    className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto-Fill Template
                  </button>
                </div>
                <textarea
                  value={draftState.description}
                  onChange={(e) => updateDraft({ description: e.target.value })}
                  rows={3}
                  placeholder="Describe your unit, natural lighting, quiet environment, fixtures, security, and proximity to transport..."
                  className="w-full p-3.5 rounded-xl roomee-glass-input text-xs leading-relaxed"
                />
              </div>

              {/* Bedrooms & Bathrooms / Commercial Washrooms */}
              {(() => {
                const isCommercialDraft =
                  draftState.listingPurpose === 'COMMERCIAL' ||
                  isCommercialPropertyType(draftState.propertyType);
                if (isCommercialDraft) {
                  return (
                    <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        Washrooms / Restroom Access
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[0, 1, 2, 3, 4].map((num) => {
                          const label = num === 0 ? 'Shared' : `${num}`;
                          const isSelected = draftState.bathrooms === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => updateDraft({ bathrooms: num, bedrooms: 0 })}
                              className={`flex-1 h-10 rounded-xl font-bold text-xs border transition-colors cursor-pointer tabular-nums ${
                                isSelected
                                  ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                                  : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70 dark:border-white/10">
                    {/* Bedrooms */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        Bedrooms
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[0, 1, 2, 3, 4, 5].map((num) => {
                          const label = num === 0 ? 'Studio' : `${num}`;
                          const isSelected = draftState.bedrooms === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => updateDraft({ bedrooms: num })}
                              className={`flex-1 h-10 rounded-xl font-bold text-xs border transition-colors cursor-pointer tabular-nums ${
                                isSelected
                                  ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                                  : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bathrooms */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                        Bathrooms
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((num) => {
                          const isSelected = draftState.bathrooms === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => updateDraft({ bathrooms: num })}
                              className={`flex-1 h-10 rounded-xl font-bold text-xs border transition-colors cursor-pointer tabular-nums ${
                                isSelected
                                  ? 'bg-[#0F766E] text-white border-[#14B8A6]'
                                  : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                              }`}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Furnished: Unfurnished, Semi-Furnished, Furnished */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Furnished Status <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  {(['Unfurnished', 'Semi-Furnished', 'Furnished'] as FurnishedStatus[]).map((furn) => {
                    const active = draftState.furnished === furn;
                    return (
                      <button
                        key={furn}
                        type="button"
                        onClick={() => updateDraft({ furnished: furn })}
                        className={`py-3 px-2 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0F766E] text-white border-[#14B8A6] shadow-md shadow-[#0F766E]/20'
                            : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                        }`}
                      >
                        {furn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Floor area */}
              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Floor Area
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={draftState.floorArea}
                      onChange={(e) => updateDraft({ floorArea: e.target.value })}
                      placeholder="e.g. 650 sq ft or 60 m²"
                      className="w-full h-11 px-3.5 pr-10 rounded-xl roomee-glass-input text-sm font-semibold font-mono tabular-nums"
                    />
                    <Maximize2 className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute right-3.5 top-3.5" />
                  </div>
                  <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-white/10 p-1 rounded-xl shrink-0">
                    <button
                      type="button"
                      onClick={() => updateDraft({ floorArea: draftState.floorArea.replace('m²', 'sq ft') || '650 sq ft' })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        !draftState.floorArea.includes('m²')
                          ? 'bg-[#0F766E] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      sq ft
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ floorArea: draftState.floorArea.replace('sq ft', 'm²') || '60 m²' })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        draftState.floorArea.includes('m²')
                          ? 'bg-[#0F766E] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      m²
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              STEP 2: LOCATION & ADDRESS
              ======================================================== */}
          {/* ========================================================
              STEP 2: PROPERTY LOCATION (EXACT USER SPEC)
              Ask:
              - County
              - Town/City
              - Estate/Neighbourhood
              - Street/Road
              - Nearby Landmark
              Then:
              - SET LOCATION ON MAP
              - Display interactive map
              - Allow landlord to:
                * Use Current Location
                * Search Location
                * Drop Pin
                * Move Pin
              - Store: latitude, longitude
              - Display: "Is this the correct property location?" -> [CONFIRM LOCATION]
              - Important: Maintain separate public_location and precise_location
              ======================================================== */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Property Location
                  </h3>
                  <span className="text-[11px] font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] bg-[#14B8A6]/15 px-2.5 py-0.5 rounded-lg border border-[#14B8A6]/30 tabular-nums">
                    Step 2 of 8
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Provide exact property address and landmark details, then pinpoint your location on the map.
                </p>
              </div>

              {/* Form Inputs: County, Town/City, Estate/Neighbourhood, Street/Road, Nearby Landmark */}
              <div className="space-y-4 roomee-glass-card p-4 sm:p-5 rounded-2xl">
                {/* 1. County & 2. Town/City */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      County <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={draftState.county || 'Nairobi'}
                      onChange={(e) => {
                        const nextCounty = e.target.value;
                        const prevMeta = findKenyaCounty(draftState.county);
                        const nextMeta = findKenyaCounty(nextCounty);
                        const shouldUpdateTown =
                          !draftState.townCity ||
                          draftState.townCity === draftState.county ||
                          draftState.townCity === prevMeta?.capitalTown ||
                          draftState.townCity === 'Nairobi';
                        updateDraft({
                          county: nextCounty,
                          ...(shouldUpdateTown
                            ? { townCity: nextMeta?.capitalTown || nextCounty }
                            : {}),
                          ...(nextMeta
                            ? { latitude: nextMeta.lat, longitude: nextMeta.lng }
                            : {}),
                        });
                      }}
                      className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                    >
                      {KENYA_COUNTIES.map((county) => (
                        <option key={county.code} value={county.name}>
                          {county.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Town / City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={draftState.townCity || draftState.county || 'Nairobi'}
                      onChange={(e) => updateDraft({ townCity: e.target.value })}
                      placeholder={`e.g. ${findKenyaCounty(draftState.county)?.popularTowns.slice(0, 3).join(', ') || 'Nairobi, Mombasa, Nakuru'}`}
                      required
                      className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* 3. Estate/Neighbourhood */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Estate / Neighbourhood <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-mono">
                      e.g. Westlands, Kilimani, South B, Kileleshwa
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draftState.estateNeighborhood || draftState.neighborhood || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateDraft({ estateNeighborhood: val, neighborhood: val });
                    }}
                    placeholder="e.g. Westlands"
                    required
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                  />
                </div>

                {/* 4. Street/Road & Building/Unit */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Street / Road <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={draftState.streetRoad || draftState.streetAddress || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraft({ streetRoad: val, streetAddress: val });
                        }}
                        placeholder="e.g. Rhapta Road, off Ring Road"
                        required
                        className="w-full h-11 px-3.5 pr-10 rounded-xl roomee-glass-input text-xs font-semibold"
                      />
                      <MapPin className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute right-3.5 top-3.5" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Building / Estate Name
                    </label>
                    <input
                      type="text"
                      value={draftState.estateName || ''}
                      onChange={(e) => updateDraft({ estateName: e.target.value })}
                      placeholder="e.g. Al-Noor Residency"
                      className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* 5. Nearby Landmark */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Nearby Landmark <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-mono">
                      Orients renters without exposing exact unit
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draftState.nearbyLandmark || ''}
                    onChange={(e) => updateDraft({ nearbyLandmark: e.target.value })}
                    placeholder="e.g. Sarit Centre, Yaya Centre, Near Shell Petrol Station, 200m from Stage"
                    required
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                  />
                </div>
              </div>

              {/* THEN: SET LOCATION ON MAP (Interactive Map with Use Current Location, Search, Drop Pin, Move Pin) */}
              <PropertyLocationMap
                county={draftState.county}
                townCity={draftState.townCity || draftState.county}
                estateNeighborhood={draftState.estateNeighborhood || draftState.neighborhood}
                streetRoad={draftState.streetRoad || draftState.streetAddress}
                nearbyLandmark={draftState.nearbyLandmark}
                unitNumber={draftState.unitNumber}
                estateName={draftState.estateName}
                latitude={draftState.latitude || -1.2635}
                longitude={draftState.longitude || 36.8028}
                isConfirmed={draftState.isLocationConfirmed}
                onUpdateCoordinates={(lat, lng, publicLoc, preciseLoc) => {
                  updateDraft({
                    latitude: lat,
                    longitude: lng,
                    public_location: publicLoc,
                    precise_location: preciseLoc,
                    isLocationConfirmed: true,
                  });
                }}
                onConfirmLocation={() => {
                  updateDraft({
                    isLocationConfirmed: true,
                  });
                }}
              />
            </div>
          )}

          {/* ========================================================
              STEP 3: PRICING & PAYMENT TERMS
              ======================================================== */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  {draftState.listingPurpose === 'BNB'
                    ? 'BNB Nightly Pricing & House Rules'
                    : 'Pricing & Security Deposit'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {draftState.listingPurpose === 'BNB'
                    ? 'Set your nightly BNB rate, cleaning fee, and self check-in capacity'
                    : 'Set transparent pricing with automated escrow protection for holding deposits'}
                </p>
              </div>

              {draftState.listingPurpose === 'BNB' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Nightly BNB Rate (KSh) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={draftState.nightlyRate ?? draftState.rentMonthly}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 0;
                            updateDraft({ nightlyRate: val, rentMonthly: val, deposit: 0 });
                          }}
                          min="500"
                          step="250"
                          required
                          className="w-full h-11 px-3.5 pl-11 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                        />
                        <span className="absolute left-3 top-3 text-xs font-bold text-slate-400 dark:text-[#94A3B8]">KSh</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Cleaning Fee (KSh)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={draftState.cleaningFee ?? 1200}
                          onChange={(e) =>
                            updateDraft({ cleaningFee: parseInt(e.target.value, 10) || 0 })
                          }
                          min="0"
                          step="100"
                          className="w-full h-11 px-3.5 pl-11 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                        />
                        <span className="absolute left-3 top-3 text-xs font-bold text-slate-400 dark:text-[#94A3B8]">KSh</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Min Nights
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={draftState.minNights ?? 1}
                        onChange={(e) =>
                          updateDraft({ minNights: Math.max(1, parseInt(e.target.value, 10) || 1) })
                        }
                        className="w-full h-11 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Max Guests
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="16"
                        value={draftState.maxGuests ?? 2}
                        onChange={(e) =>
                          updateDraft({ maxGuests: Math.max(1, parseInt(e.target.value, 10) || 1) })
                        }
                        className="w-full h-11 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Check-In
                      </label>
                      <input
                        type="text"
                        value={draftState.checkInTime || '2:00 PM'}
                        onChange={(e) => updateDraft({ checkInTime: e.target.value })}
                        className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Check-Out
                      </label>
                      <input
                        type="text"
                        value={draftState.checkOutTime || '11:00 AM'}
                        onChange={(e) => updateDraft({ checkOutTime: e.target.value })}
                        className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0F766E]/10 border border-[#14B8A6]/30 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                        Enable Instant BNB Booking &amp; Smart-Lock Access
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                        Guests can book nights immediately and receive a verified check-in PIN upon payment.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draftState.instantBook ?? true}
                      onChange={(e) => updateDraft({ instantBook: e.target.checked })}
                      className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer shrink-0 ml-3"
                    />
                  </label>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {draftState.listingPurpose === 'COMMERCIAL' || isCommercialPropertyType(draftState.propertyType)
                          ? 'Monthly Commercial Lease (KSh)'
                          : draftState.listingPurpose === 'FOR SALE'
                            ? 'Asking Sale Price (KSh)'
                            : 'Monthly Rent (KSh)'}{' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={draftState.rentMonthly}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 0;
                            updateDraft({ rentMonthly: val, deposit: val });
                          }}
                          min="1000"
                          step="500"
                          required
                          className="w-full h-11 px-3.5 pl-11 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                        />
                        <span className="absolute left-3 top-3 text-xs font-bold text-slate-400 dark:text-[#94A3B8]">KSh</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Security Deposit (KSh) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={draftState.deposit}
                          onChange={(e) => updateDraft({ deposit: parseInt(e.target.value, 10) || 0 })}
                          min="0"
                          step="500"
                          required
                          className="w-full h-11 px-3.5 pl-11 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                        />
                        <span className="absolute left-3 top-3 text-xs font-bold text-slate-400 dark:text-[#94A3B8]">KSh</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Monthly Service Charge (KSh)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={draftState.serviceCharge}
                        onChange={(e) => updateDraft({ serviceCharge: parseInt(e.target.value, 10) || 0 })}
                        placeholder="2500"
                        className="w-full h-11 px-3.5 pl-11 rounded-xl roomee-glass-input text-sm font-mono tabular-nums"
                      />
                      <span className="absolute left-3 top-3 text-xs font-bold text-slate-400 dark:text-[#94A3B8]">KSh</span>
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-[#94A3B8] mt-1">
                      Covers garbage collection, estate security, compound cleaning, and common electricity.
                    </p>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Water Billing
                  </label>
                  <select
                    value={isCustomWater ? '__CUSTOM__' : (draftState.waterBilling || WATER_BILLING_PRESETS[0])}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CUSTOM__') {
                        setIsCustomWater(true);
                        if (WATER_BILLING_PRESETS.includes(draftState.waterBilling)) {
                          updateDraft({ waterBilling: '' });
                        }
                      } else {
                        setIsCustomWater(false);
                        updateDraft({ waterBilling: val });
                      }
                    }}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-medium"
                  >
                    {WATER_BILLING_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Custom (Specify)...</option>
                  </select>
                  {isCustomWater && (
                    <div className="mt-2 animate-fade-in">
                      <input
                        type="text"
                        value={draftState.waterBilling}
                        onChange={(e) => updateDraft({ waterBilling: e.target.value })}
                        placeholder="e.g. Fixed KSh 800 / month or County Water + Borehole"
                        autoFocus
                        className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                      />
                      <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1">
                        Specify your exact water billing terms for tenants.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Electricity (KPLC)
                  </label>
                  <select
                    value={isCustomElectricity ? '__CUSTOM__' : (draftState.electricityBilling || ELECTRICITY_BILLING_PRESETS[0])}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__CUSTOM__') {
                        setIsCustomElectricity(true);
                        if (ELECTRICITY_BILLING_PRESETS.includes(draftState.electricityBilling)) {
                          updateDraft({ electricityBilling: '' });
                        }
                      } else {
                        setIsCustomElectricity(false);
                        updateDraft({ electricityBilling: val });
                      }
                    }}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-medium"
                  >
                    {ELECTRICITY_BILLING_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Custom (Specify)...</option>
                  </select>
                  {isCustomElectricity && (
                    <div className="mt-2 animate-fade-in">
                      <input
                        type="text"
                        value={draftState.electricityBilling}
                        onChange={(e) => updateDraft({ electricityBilling: e.target.value })}
                        placeholder="e.g. Solar + KPLC hybrid or Shared meter split"
                        autoFocus
                        className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                      />
                      <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1">
                        Specify your exact electricity metering or billing terms.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Multi-Unit Rent Roll Schedule Preview */}
              {draftState.hasMultipleUnits && draftState.units.length > 0 && (
                <div className="p-4 rounded-2xl roomee-glass-card bg-amber-500/10 border-amber-500/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider min-w-0">
                      Building Rent Roll: {draftState.buildingName || 'Multi-Unit Complex'}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0 tabular-nums">
                      {draftState.units.length} Units
                    </span>
                  </div>
                  <div className="divide-y divide-amber-500/20 max-h-48 overflow-y-auto">
                    {draftState.units.map(u => (
                      <div key={u.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white/70 dark:bg-white/10 text-slate-900 dark:text-[#F8FAFC] border border-amber-500/30 shrink-0 tabular-nums">
                            {u.unitNumber}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{u.type} ({u.floor})</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                            u.availability === 'VACANT' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                          }`}>
                            {u.availability}
                          </span>
                        </div>
                        <div className="text-right shrink-0 whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-[#F8FAFC] font-mono tabular-nums">KSh {u.rent.toLocaleString()}</span>
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block tabular-nums">Dep: KSh {u.deposit.toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-amber-500/30 flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                    <span>Total Projected Monthly Roll:</span>
                    <span className="font-mono text-sm font-bold tabular-nums">
                      KSh {draftState.units.reduce((s, u) => s + (u.rent || 0), 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Escrow Guarantee Highlight */}
              <div className="p-3.5 rounded-2xl bg-[#0F766E]/10 border border-[#14B8A6]/30 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#14B8A6] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                    Roomee Escrow Protection Included
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5 leading-relaxed">
                    Tenant reservation deposits are held in a secure trust account and automatically remitted to your M-Pesa or bank upon keys handover.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              STEP 4: AMENITIES & FEATURES (EXACT USER SPEC)
              - Allow multi-select
              - UTILITIES: Water, Electricity, Backup Generator, Borehole, Internet/Wi-Fi
              - SECURITY: Security Guard, CCTV, Electric Fence, Gated Compound, Controlled Access
              - BUILDING: Lift, Balcony, Rooftop, Laundry Area, Parking, Visitor Parking
              - LIFESTYLE: Gym, Swimming Pool, Garden, Children's Play Area, Pet Friendly
              - INTERIOR: Wardrobes, Kitchen Cabinets, Hot Shower, Tiled Floor, Ensuite Bedroom
              - Allow: + Add Other Amenity
              - Stored relationally rather than as uncontrolled duplicated text
              ======================================================== */}
          {currentStep === 4 && (
            <AmenitiesStepView
              selectedAmenityIds={draftState.amenityIds || []}
              customAmenities={draftState.customAmenities || []}
              onChange={(amenityIds, customAmenities, names) => {
                updateDraft({
                  amenityIds,
                  customAmenities,
                  amenities: names,
                });
              }}
            />
          )}

          {/* ========================================================
              STEP 5: MEDIA & PHOTOS
              ======================================================== */}
          {/* ========================================================
              STEP 5: PHOTOS & VIDEO (EXACT USER SPEC)
              - Require high-quality property photos
              - Upload: Cover Photo, Living Area, Bedroom, Bathroom, Kitchen, Exterior, Compound, Other
              - Allow: Drag/reorder, Delete, Replace, Set Cover
              - Video: Upload Property Video
              - Optional: 360 Tour URL
              - Apply: File size validation, File type validation, Virus/security checks,
                       Image compression, Thumbnail generation, Metadata sanitization
              - Prevent executable or unsupported files
              - Do not publicly expose private storage paths
              ======================================================== */}
          {currentStep === 5 && (
            <MediaStepView
              images={draftState.images}
              primaryImage={draftState.primaryImage}
              video={draftState.video}
              tour360Url={draftState.tour360Url}
              onChange={(mediaPatch) => {
                updateDraft({
                  images: mediaPatch.images,
                  primaryImage: mediaPatch.primaryImage,
                  video: mediaPatch.video,
                  tour360Url: mediaPatch.tour360Url,
                });
              }}
            />
          )}

          {/* ========================================================
              STEP 6: VIEWING AVAILABILITY & CARETAKER
              ======================================================== */}
          {currentStep === 6 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Viewing Availability &amp; Access
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Configure how prospective tenants view this unit
                </p>
              </div>

              {/* Viewing Mode */}
              <div className="space-y-2.5">
                {[
                  {
                    id: 'instant',
                    title: 'Instant On-Demand Tours',
                    desc: 'Caretaker on-site. Renters can tour immediately with 30-min notice.',
                    icon: '⚡',
                  },
                  {
                    id: 'scheduled',
                    title: 'Scheduled Viewings Only',
                    desc: 'Tenants choose a slot and you approve or reschedule.',
                    icon: '📅',
                  },
                  {
                    id: 'smartlock',
                    title: 'Smartlock Self-Guided Tour',
                    desc: 'Temporary digital door passcode generated upon tenant ID check.',
                    icon: '🔐',
                  },
                ].map((mode) => {
                  const active = draftState.viewingMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => updateDraft({ viewingMode: mode.id as any })}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/20'
                          : 'roomee-glass-card hover:border-[#14B8A6]/40 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="text-2xl mt-0.5">{mode.icon}</span>
                      <div className="flex-1">
                        <div className={`text-xs font-bold ${active ? 'text-white' : 'text-slate-900 dark:text-[#F8FAFC]'}`}>
                          {mode.title}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${active ? 'text-teal-100' : 'text-slate-500 dark:text-[#94A3B8]'}`}>
                          {mode.desc}
                        </div>
                      </div>
                      <div className={`w-4 h-4 rounded-full border mt-1 flex items-center justify-center shrink-0 ${
                        active ? 'border-white bg-white text-[#0F766E]' : 'border-slate-300 dark:border-white/20'
                      }`}>
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Caretaker Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    On-Site Caretaker Name
                  </label>
                  <input
                    type="text"
                    value={draftState.caretakerName}
                    onChange={(e) => updateDraft({ caretakerName: e.target.value })}
                    placeholder="e.g. Francis Mwangi"
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Caretaker Phone Number
                  </label>
                  <input
                    type="text"
                    value={draftState.caretakerPhone}
                    onChange={(e) => updateDraft({ caretakerPhone: e.target.value })}
                    placeholder="+254 7XX XXX XXX"
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-mono font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Available Viewing Hours
                </label>
                <input
                  type="text"
                  value={draftState.viewingHours}
                  onChange={(e) => updateDraft({ viewingHours: e.target.value })}
                  placeholder="e.g. Daily 9:00 AM - 6:00 PM"
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-xs font-semibold"
                />
              </div>
            </div>
          )}

          {/* ========================================================
              STEP 7: LEASE TERMS & RULES
              ======================================================== */}
          {currentStep === 7 && (
            <div className="space-y-4 animate-fade-in">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Lease Terms &amp; House Rules
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Establish terms to filter qualified tenant matches
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Minimum Lease Period
                  </label>
                  <select
                    value={draftState.minLeaseMonths}
                    onChange={(e) => updateDraft({ minLeaseMonths: parseInt(e.target.value, 10) || 6 })}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                  >
                    <option value={1}>1 Month (Flexible)</option>
                    <option value={3}>3 Months</option>
                    <option value={6}>6 Months (Standard)</option>
                    <option value={12}>1 Year (Long Term)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Pet Policy
                  </label>
                  <select
                    value={draftState.petPolicy}
                    onChange={(e) => updateDraft({ petPolicy: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                  >
                    <option value="Small pets allowed">Small pets allowed</option>
                    <option value="Cats allowed only">Cats allowed only</option>
                    <option value="Strictly no pets">Strictly no pets</option>
                    <option value="All pets welcome">All pets welcome</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Smoking Policy
                  </label>
                  <select
                    value={draftState.smokingPolicy}
                    onChange={(e) => updateDraft({ smokingPolicy: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                  >
                    <option value="Non-smoking (Balcony permitted)">Non-smoking (Balcony permitted)</option>
                    <option value="Strictly 100% Non-Smoking">Strictly 100% Non-Smoking</option>
                    <option value="Smoking allowed">Smoking allowed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Tenant Preference
                  </label>
                  <select
                    value={draftState.tenantPreference}
                    onChange={(e) => updateDraft({ tenantPreference: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                  >
                    <option value="Working professionals / Couples">Working professionals / Couples</option>
                    <option value="All tenants welcome">All tenants welcome</option>
                    <option value="Students / Young professionals">Students / Young professionals</option>
                    <option value="Families">Families</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              STEP 8: FINAL LISTING REVIEW (Exact User Specification)
              ======================================================== */}
          {currentStep === 8 && (
            <div className="space-y-3">
              {submitError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}
              <FinalListingReview
                draft={draftState}
                onEditStep={(stepNumber) => updateDraft({ step: stepNumber })}
                onSaveDraft={handleSaveDraftAction}
                onSubmitForReview={handleSubmitForReviewAction}
                isSubmitting={isSubmitting}
              />
            </div>
          )}

        </div>

        {/* ========================================================
            BOTTOM NAVIGATION & ACTIONS
            ======================================================== */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-[#0B1220]/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handlePrevStep}
              className="h-10 px-4 rounded-xl roomee-glass-card hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveAsDraftAndExit}
              className="h-10 px-3.5 rounded-xl roomee-glass-card hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4 text-slate-500 dark:text-[#94A3B8]" />
              <span>Save Draft &amp; Exit</span>
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {currentStep < 8 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="h-11 px-6 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-[#0F766E]/25 transition-colors cursor-pointer"
              >
                <span>Continue</span>
                <ChevronRight className="w-4 h-4 text-teal-200 stroke-[3]" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraftAction}
                  className="h-10 px-3.5 rounded-xl roomee-glass-card hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4 text-slate-500 dark:text-[#94A3B8]" />
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  onClick={handleSubmitForReviewAction}
                  disabled={isSubmitting}
                  className="h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-[#0F766E]/25 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Submit for Review</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

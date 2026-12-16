import React, { useState, useEffect } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { HostPresenceDb } from '../../data/hostPresenceDb.ts';
import { MOCK_PROPERTIES, CARETAKERS } from '../../data/mockData.ts';
import { 
  Building, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  Lock, 
  Check, 
  Sparkles, 
  User, 
  MessageSquare, 
  FileText, 
  AlertCircle, 
  X, 
  ArrowRight, 
  Zap, 
  ThumbsUp, 
  HelpCircle, 
  ThumbsDown, 
  Star,
  Flame,
  Radio,
  Send
} from 'lucide-react';

export type CustomerInterestLevel = 'Very Interested' | 'Interested' | 'Unsure' | 'Not Interested';

interface HostViewingCompletionScreenProps {
  requestId?: string;
  onFinish?: () => void;
  onClose?: () => void;
}

export const HostViewingCompletionScreen: React.FC<HostViewingCompletionScreenProps> = ({
  requestId = 'req_live_mohammed',
  onFinish,
  onClose,
}) => {
  // 1. Fetch current viewing record
  const [viewingRecord, setViewingRecord] = useState<ViewingRequestRecord>(() => {
    return ViewingRequestDb.getById(requestId) || {
      id: requestId,
      propertyId: 'prop_18k',
      propertyTitle: '1 Bedroom Apartment',
      propertyType: '1 Bedroom Apartment',
      propertyAddress: '14 Parklands Avenue, Nairobi',
      propertyImage: '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      rentMonthly: 18000,
      viewingFee: 150,
      status: 'IN_PROGRESS',
      hostName: 'James K.',
      hostRating: 4.8,
      distanceKm: 0.75,
      approxTravelTimeMins: 4,
      viewingAvailability: 'Available for viewing now',
      authorizedPartyExplanation: 'Verified Property Caretaker',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      viewingStartedAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(), // 18 mins ago
      userId: 'usr_mohammed_01',
      userName: 'Mohammed',
      userPhone: '+254 712 345 678',
    };
  });

  // Flow State: 'IN_PROGRESS' | 'AFTER_COMPLETION_FEEDBACK' | 'SUCCESS_AVAILABLE'
  const [currentStep, setCurrentStep] = useState<'IN_PROGRESS' | 'FEEDBACK' | 'SUCCESS'>('IN_PROGRESS');

  // Duration in seconds: initialized to 18 minutes (18 * 60 = 1080 seconds)
  const [durationSeconds, setDurationSeconds] = useState<number>(18 * 60);

  // After completion feedback state
  const [customerInterest, setCustomerInterest] = useState<CustomerInterestLevel>('Very Interested');
  const [privateHostNote, setPrivateHostNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionCompleteTime, setSubmissionCompleteTime] = useState<string | null>(null);

  // Active tour duration timer
  useEffect(() => {
    if (currentStep !== 'IN_PROGRESS') return;
    const interval = setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [currentStep]);

  // Format Started Time (Started: 10:42 AM)
  const startedTimeString = '10:42 AM';

  // Format duration display: "18 minutes"
  const elapsedMinutes = Math.floor(durationSeconds / 60);
  const elapsedSeconds = durationSeconds % 60;
  const durationDisplayString = `${elapsedMinutes} minutes`;

  // Handle Primary CTA: COMPLETE VIEWING
  const handleTapCompleteViewing = () => {
    setCurrentStep('FEEDBACK');
  };

  // Handle Submission of Feedback & Note:
  // Store viewing completion
  // Update host: IN_VIEWING -> AVAILABLE
  // Host can now receive another request
  const handleSubmitFeedbackAndBecomeAvailable = async () => {
    setIsSubmitting(true);
    const completedAt = new Date().toISOString();
    setSubmissionCompleteTime(completedAt);

    // 1. Store viewing completion in ViewingRequestDb
    // Sets status = COMPLETED, stores viewingCompletedAt, interest, and private note
    ViewingRequestDb.recordHostViewingCompletion(requestId, {
      interest: customerInterest,
      privateNote: privateHostNote.trim() || undefined,
      completedAt,
    });

    // 2. Call backend endpoint: POST /api/viewing/host-complete-viewing
    try {
      await fetch('/api/viewing/host-complete-viewing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          hostId: 'host_james',
          interest: customerInterest,
          privateNote: privateHostNote.trim() || undefined,
        }),
      });
    } catch {}

    // 3. Update host: IN_VIEWING -> AVAILABLE
    // Clears current_viewing_id so host can receive another request
    HostPresenceDb.setAvailabilityStatus('host_james', 'AVAILABLE', null);

    setIsSubmitting(false);
    setCurrentStep('SUCCESS');
  };

  // Return to host dashboard
  const handleFinishAndReturnToHome = () => {
    if (onFinish) {
      onFinish();
    } else if (onClose) {
      onClose();
    }
  };

  return (
    <div className="roomee-ambient-canvas fixed inset-0 z-50 flex flex-col justify-between overflow-hidden animate-fade-in font-sans">
      {/* ============================================================ */}
      {/* 1. TOP HEADER                                               */}
      {/* ============================================================ */}
      <div className="roomee-glass-nav border-b px-4 py-3.5 z-30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 -ml-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] shrink-0" />
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F8FAFC] uppercase tracking-wider truncate">
                {currentStep === 'IN_PROGRESS' 
                  ? 'VIEWING IN PROGRESS' 
                  : currentStep === 'FEEDBACK' 
                    ? 'Viewing Completion Record' 
                    : 'Viewing Complete · Host Available'}
              </h1>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 flex items-center gap-1.5 truncate">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">1 Bedroom Apartment</span>
              <span>·</span>
              <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Physical Walkthrough</span>
            </p>
          </div>
        </div>

        {/* Customer Badge */}
        <div className="roomee-glass-card flex items-center gap-2 px-2.5 py-1 rounded-full shrink-0">
          <div className="w-6 h-6 rounded-full bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] font-bold text-[10px] flex items-center justify-center border border-[#14B8A6]/40">
            M
          </div>
          <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">Mohammed</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. MAIN BODY CONTENT                                         */}
      {/* ============================================================ */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
        {/* ============================================================ */}
        {/* STEP 1: DURING VIEWING DISPLAY                               */}
        {/* ============================================================ */}
        {currentStep === 'IN_PROGRESS' && (
          <div className="space-y-4 max-w-md mx-auto animate-fade-in">
            {/* Header Status Card: VIEWING IN PROGRESS */}
            <div className="p-5 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] rounded-3xl border border-[#14B8A6]/40 text-white shadow-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#14B8A6]">
                  ACTIVE ON-SITE TOUR
                </span>
                <span className="px-2.5 py-0.5 bg-[#0F766E]/30 text-[#14B8A6] border border-[#14B8A6]/40 rounded-full text-[10px] font-mono font-bold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#14B8A6]" />
                  Live Tour
                </span>
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-wide">
                  VIEWING IN PROGRESS
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Walk Mohammed through the unit. Verify lighting, fixtures, and water pressure. Answer questions regarding lease terms.
                </p>
              </div>

              {/* Time Metrics Grid: Started 10:42 AM · Duration 18 minutes */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                <div className="p-3 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Started:
                  </span>
                  <span className="text-base font-bold font-mono text-white mt-0.5 block tabular-nums">
                    {startedTimeString}
                  </span>
                </div>

                <div className="p-3 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Duration:
                  </span>
                  <span className="text-base font-bold font-mono text-[#14B8A6] mt-0.5 block tabular-nums">
                    {durationDisplayString}
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono tabular-nums">
                    ({elapsedMinutes}:{elapsedSeconds.toString().padStart(2, '0')} active)
                  </span>
                </div>
              </div>
            </div>

            {/* Customer & Property Card */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  Viewing Context
                </span>
                <span className="text-[10px] font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  Verified In-Person
                </span>
              </div>

              {/* Customer: Mohammed */}
              <div className="roomee-glass-card p-3 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] font-bold text-sm flex items-center justify-center border border-[#14B8A6]/40">
                    M
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-bold uppercase tracking-wider block">
                      Customer:
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      Mohammed
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 rounded-lg border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>4.7</span>
                </div>
              </div>

              {/* Property: 1 Bedroom Apartment */}
              <div className="roomee-glass-card p-3 rounded-2xl flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                  <img
                    src={viewingRecord.propertyImage || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                    alt="1 Bedroom Apartment"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-bold uppercase tracking-wider block">
                    Property:
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                    1 Bedroom Apartment
                  </h4>
                  <p className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-mono font-bold mt-0.5 tabular-nums">
                    KSh 18,000/month · Unit 3B
                  </p>
                </div>
              </div>
            </div>

            {/* Checklist Guide */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                Standard Viewing Checklist
              </span>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                <div className="roomee-glass-card flex items-center gap-2 p-2.5 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                  <span>Show bedroom storage and closet capacity</span>
                </div>
                <div className="roomee-glass-card flex items-center gap-2 p-2.5 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                  <span>Demonstrate kitchen water pressure & power points</span>
                </div>
                <div className="roomee-glass-card flex items-center gap-2 p-2.5 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                  <span>Explain building amenities (Security, Parking, Water)</span>
                </div>
              </div>
            </div>

            {/* Primary CTA: COMPLETE VIEWING */}
            <div className="pt-2">
              <button
                onClick={handleTapCompleteViewing}
                className="w-full py-4 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm tracking-widest uppercase shadow-xl shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                <span>COMPLETE VIEWING</span>
              </button>
              <p className="text-[11px] text-center text-slate-500 dark:text-[#94A3B8] mt-2">
                Concludes physical tour and opens host interest evaluation
              </p>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 2: AFTER COMPLETION FEEDBACK FORM                       */}
        {/* ============================================================ */}
        {currentStep === 'FEEDBACK' && (
          <div className="space-y-4 max-w-md mx-auto animate-fade-in">
            {/* Header banner */}
            <div className="p-4 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-3xl border border-[#14B8A6]/30 shadow-lg space-y-1 text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#14B8A6]">
                TOUR COMPLETED · 18 MINUTES
              </span>
              <h2 className="text-lg font-bold">
                How was the viewing with Mohammed?
              </h2>
              <p className="text-xs text-slate-300">
                Please evaluate customer interest to help finalize tenancy records.
              </p>
            </div>

            {/* 1. Customer interest choices: Very Interested, Interested, Unsure, Not Interested */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
              <div className="flex items-center justify-between pb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-[#F8FAFC] block">
                  Customer interest:
                </label>
                <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-bold">Select one</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {/* Option 1: Very Interested */}
                <button
                  type="button"
                  onClick={() => setCustomerInterest('Very Interested')}
                  className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer flex flex-col justify-between h-24 ${
                    customerInterest === 'Very Interested'
                      ? 'border-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#0F766E]/25 text-slate-900 dark:text-white shadow-sm'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Flame className={`w-5 h-5 ${customerInterest === 'Very Interested' ? 'text-[#0F766E] dark:text-[#14B8A6]' : 'text-slate-400'}`} />
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                      customerInterest === 'Very Interested' ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {customerInterest === 'Very Interested' && '✓'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold block">Very Interested</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] leading-tight">High intent / Ready to reserve</span>
                  </div>
                </button>

                {/* Option 2: Interested */}
                <button
                  type="button"
                  onClick={() => setCustomerInterest('Interested')}
                  className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer flex flex-col justify-between h-24 ${
                    customerInterest === 'Interested'
                      ? 'border-sky-500 bg-sky-500/10 dark:bg-sky-500/20 text-slate-900 dark:text-white shadow-sm'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-sky-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <ThumbsUp className={`w-5 h-5 ${customerInterest === 'Interested' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}`} />
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                      customerInterest === 'Interested' ? 'border-sky-500 bg-sky-500 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {customerInterest === 'Interested' && '✓'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold block">Interested</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] leading-tight">Liked the unit / Likely to apply</span>
                  </div>
                </button>

                {/* Option 3: Unsure */}
                <button
                  type="button"
                  onClick={() => setCustomerInterest('Unsure')}
                  className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer flex flex-col justify-between h-24 ${
                    customerInterest === 'Unsure'
                      ? 'border-amber-500 bg-amber-500/10 dark:bg-amber-500/20 text-slate-900 dark:text-white shadow-sm'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-amber-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <HelpCircle className={`w-5 h-5 ${customerInterest === 'Unsure' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`} />
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                      customerInterest === 'Unsure' ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {customerInterest === 'Unsure' && '✓'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold block">Unsure</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] leading-tight">Comparing / Needs time</span>
                  </div>
                </button>

                {/* Option 4: Not Interested */}
                <button
                  type="button"
                  onClick={() => setCustomerInterest('Not Interested')}
                  className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer flex flex-col justify-between h-24 ${
                    customerInterest === 'Not Interested'
                      ? 'border-rose-500 bg-rose-500/10 dark:bg-rose-500/20 text-slate-900 dark:text-white shadow-sm'
                      : 'roomee-glass-card text-slate-700 dark:text-slate-200 hover:border-rose-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <ThumbsDown className={`w-5 h-5 ${customerInterest === 'Not Interested' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] ${
                      customerInterest === 'Not Interested' ? 'border-rose-500 bg-rose-500 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {customerInterest === 'Not Interested' && '✓'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold block">Not Interested</span>
                    <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] leading-tight">Looking for other units</span>
                  </div>
                </button>
              </div>
            </div>

            {/* 2. Optional private host note */}
            <div className="roomee-glass-panel p-4 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-[#F8FAFC] block">
                  Optional private host note.
                </label>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {privateHostNote.length}/300
                </span>
              </div>

              {/* Private security shield banner */}
              <div className="p-2.5 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
                <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Private notes must NEVER be visible to the customer.</span>
              </div>

              <textarea
                value={privateHostNote}
                onChange={(e) => setPrivateHostNote(e.target.value.slice(0, 300))}
                placeholder='Example: "Customer asked about moving in next week."'
                rows={3}
                className="roomee-glass-input w-full p-3 rounded-2xl text-xs leading-relaxed"
              />

              {/* Quick note suggestion chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPrivateHostNote("Customer asked about moving in next week.")}
                  className="roomee-glass-card px-2.5 py-1 rounded-full hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-[10px] font-medium cursor-pointer"
                >
                  &quot;Moving in next week&quot;
                </button>
                <button
                  type="button"
                  onClick={() => setPrivateHostNote("Liked the natural light and clean kitchen finishes.")}
                  className="roomee-glass-card px-2.5 py-1 rounded-full hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-[10px] font-medium cursor-pointer"
                >
                  &quot;Liked light & kitchen&quot;
                </button>
                <button
                  type="button"
                  onClick={() => setPrivateHostNote("Requested landlord confirmation on pet policy.")}
                  className="roomee-glass-card px-2.5 py-1 rounded-full hover:bg-white/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-[10px] font-medium cursor-pointer"
                >
                  &quot;Pet policy inquiry&quot;
                </button>
              </div>
            </div>

            {/* Submit Action: Store viewing completion & update host to AVAILABLE */}
            <div className="pt-2">
              <button
                onClick={handleSubmitFeedbackAndBecomeAvailable}
                disabled={isSubmitting}
                className="w-full py-4 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm uppercase tracking-widest shadow-xl shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Zap className="w-4 h-4 text-amber-300" />
                <span>{isSubmitting ? 'SAVING & UPDATING AVAILABILITY...' : 'SUBMIT & BECOME AVAILABLE'}</span>
              </button>
              <p className="text-[10px] text-center text-slate-500 dark:text-[#94A3B8] mt-2">
                Updates host presence: <strong>IN_VIEWING → AVAILABLE</strong>
              </p>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 3: SUCCESS CONFIRMATION - HOST IS NOW AVAILABLE         */}
        {/* ============================================================ */}
        {currentStep === 'SUCCESS' && (
          <div className="space-y-4 max-w-md mx-auto animate-fade-in text-center py-6">
            <div className="w-20 h-20 rounded-full bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] border-2 border-[#14B8A6] flex items-center justify-center mx-auto shadow-xl">
              <Check className="w-10 h-10 stroke-[3]" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#0F766E] dark:text-[#14B8A6]">
                TOUR ARCHIVED & PERSISTED
              </span>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                Viewing Completed
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-xs mx-auto leading-relaxed">
                Thank you, James! Your evaluation and private notes have been stored securely.
              </p>
            </div>

            {/* Host Availability Card: IN_VIEWING -> AVAILABLE */}
            <div className="roomee-glass-panel p-4 rounded-3xl text-left space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  Host Availability Status
                </span>
                <span className="px-2.5 py-0.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 rounded-full text-[10px] font-mono font-bold flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  AVAILABLE
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="roomee-glass-card flex justify-between items-center p-2.5 rounded-xl">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Presence Transition:</span>
                  <span className="font-mono text-[#0F766E] dark:text-[#14B8A6] font-bold text-xs sm:text-sm">IN_VIEWING → AVAILABLE</span>
                </div>
                <div className="flex justify-between text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Renter Interest Logged:</span>
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{customerInterest}</span>
                </div>
                <div className="flex justify-between text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Private Host Note:</span>
                  <span className="text-[#0F766E] dark:text-[#14B8A6] font-medium">Encrypted & Stored (Private)</span>
                </div>
              </div>

              <div className="p-2.5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                <span className="font-bold">Host can now receive another request.</span>
              </div>
            </div>

            <button
              onClick={handleFinishAndReturnToHome}
              className="w-full py-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm uppercase tracking-wider shadow-xl shadow-[#0F766E]/25 cursor-pointer transition-colors"
            >
              Return to Host Home
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

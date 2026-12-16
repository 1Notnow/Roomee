import React, { useState } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { PostViewingFeedbackModal } from './PostViewingFeedbackModal.tsx';
import { RoomeeSafetyCenterModal } from '../safety/RoomeeSafetyCenterModal.tsx';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import { RealtimeStatusBadge } from '../realtime/RealtimeStatusBadge.tsx';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';
import { 
  Building, 
  Clock, 
  ShieldCheck, 
  ShieldAlert, 
  MapPin, 
  CheckCircle2, 
  AlertTriangle, 
  Info, 
  Car, 
  Droplet, 
  Bed, 
  Bath, 
  DollarSign, 
  X, 
  User, 
  ChevronRight,
  Send,
  Star,
  Sparkles,
  Lock,
  ArrowRight
} from 'lucide-react';

interface ViewingInProgressScreenProps {
  property: Property;
  caretaker: Caretaker;
  viewingRequest?: ViewingRequestRecord;
  onFinishViewing: () => void;
  onReserveProperty?: () => void;
  onSaveForLater?: () => void;
  onShowSimilarProperties?: () => void;
}

export const ViewingInProgressScreen: React.FC<ViewingInProgressScreenProps> = ({
  property,
  caretaker,
  viewingRequest,
  onFinishViewing,
  onReserveProperty,
  onSaveForLater,
  onShowSimilarProperties,
}) => {
  // Strictly isolated to Customer View inside the Hunter portal

  // Modals for actions
  const [showFullDetailsModal, setShowFullDetailsModal] = useState<boolean>(false);
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [showSafetyCenterModal, setShowSafetyCenterModal] = useState<boolean>(false);
  const [showTrustProfileModal, setShowTrustProfileModal] = useState<boolean>(false);
  const [reportIssueType, setReportIssueType] = useState<string>('Maintenance issue');
  const [reportNotes, setReportNotes] = useState<string>('');
  const [reportSubmitted, setReportSubmitted] = useState<boolean>(false);

  // Completion state
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [completionTimestamp, setCompletionTimestamp] = useState<string | null>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [customerArrived, setCustomerArrived] = useState<boolean>(false);
  const [authoritativeStateNotice, setAuthoritativeStateNotice] = useState<string | null>(null);

  const requestId = viewingRequest?.id || 'vr_seed_01';

  // Authenticated real-time channel subscription & reconnection handling
  React.useEffect(() => {
    // Authenticated channel subscription
    realtimeService.subscribe(`viewing:${requestId}`);

    const unsubStarted = realtimeService.on(RealtimeEvents.VIEWING_STARTED, () => {
      setAuthoritativeStateNotice('Viewing verified & active via real-time gateway.');
    });

    const unsubCompleted = realtimeService.on(RealtimeEvents.VIEWING_COMPLETED, () => {
      if (!isCompleted) {
        setIsCompleted(true);
        setShowFeedbackModal(true);
      }
    });

    const unsubCustArrived = realtimeService.on(RealtimeEvents.CUSTOMER_ARRIVED, () => {
      setCustomerArrived(true);
    });

    // Reconnection handling: Recover current viewing state from backend database
    // "The database/backend is the source of truth, not the mobile UI."
    const unsubRecovered = realtimeService.onStateRecovered((backendState) => {
      if (backendState.viewingId === requestId) {
        setAuthoritativeStateNotice(`Reconciled with SQLite backend: ${backendState.status}`);
        if (backendState.status === 'COMPLETED' && !isCompleted) {
          setIsCompleted(true);
          setShowFeedbackModal(true);
        }
        if (backendState.customerArrivedAt) {
          setCustomerArrived(true);
        }
      }
    });

    return () => {
      unsubStarted();
      unsubCompleted();
      unsubCustArrived();
      unsubRecovered();
      realtimeService.unsubscribe(`viewing:${requestId}`);
    };
  }, [requestId, isCompleted]);

  const handleCustomerArrivedAction = async () => {
    setCustomerArrived(true);
    try {
      await fetch('/api/viewing/customer-arrived', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          customerId: viewingRequest?.userId || 'user_mohammed',
          customerName: viewingRequest?.userName || 'Mohammed K.',
        }),
      });
    } catch (e) {
      console.error('Customer arrived dispatch failed:', e);
    }
  };

  // Format Started Time (e.g. "10:42 AM")
  const formatStartedTime = () => {
    if (viewingRequest?.viewingStartedAt) {
      try {
        const d = new Date(viewingRequest.viewingStartedAt);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {}
    }
    return '10:42 AM';
  };

  const startedTimeDisplay = formatStartedTime();

  // Complete Viewing handler: IN_PROGRESS -> COMPLETED, store viewing_completed_at
  const handleFinishViewing = () => {
    const completedAt = new Date().toISOString();
    setCompletionTimestamp(completedAt);
    setIsCompleted(true);

    if (viewingRequest) {
      ViewingRequestDb.recordViewingCompleted(viewingRequest.id, completedAt);
    }

    // Trigger backend viewing completion to emit RealtimeEvents.VIEWING_COMPLETED
    fetch('/api/viewing/host-complete-viewing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId,
        hostId: 'host_james',
        interest: 'Interested',
      }),
    }).catch((e) => console.error('Complete viewing request failed:', e));

    // Immediately after viewing is completed, open post-viewing feedback & decision modal
    setTimeout(() => {
      setShowFeedbackModal(true);
    }, 400);
  };

  const handleSubmitProblem = (e: React.FormEvent) => {
    e.preventDefault();
    setReportSubmitted(true);
    setTimeout(() => {
      setShowReportModal(false);
      setReportSubmitted(false);
      setReportNotes('');
    }, 1400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col justify-between overflow-hidden select-none animate-fade-in font-sans">
      {/* TOP HEADER CONTROLS (Customer Portal Only) */}
      <div className="relative z-30 p-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between shadow-md">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-bold">
          <User className="w-3.5 h-3.5" />
          <span>Customer Tour Session</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Live Real-time Status Badge & Hub Control */}
          <RealtimeStatusBadge activeViewingId={requestId} />

          {/* Roomee Safety Center Trigger Button */}
          <button
            onClick={() => setShowSafetyCenterModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-950/80 border border-rose-500/60 text-rose-300 hover:text-white hover:bg-rose-900 text-[10px] font-bold transition-all cursor-pointer shadow-xs active:scale-95"
            title="Open Roomee Safety Center"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            <span>Safety Center</span>
          </button>

          {/* Live In-Progress Status Pill */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>IN PROGRESS</span>
          </div>
        </div>
      </div>

      {authoritativeStateNotice && (
        <div className="bg-slate-900/90 border-b border-slate-800 px-4 py-1.5 flex items-center justify-between text-[11px] text-emerald-400 font-mono">
          <div className="flex items-center space-x-1.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>{authoritativeStateNotice}</span>
          </div>
          <button
            onClick={() => setAuthoritativeStateNotice(null)}
            className="text-slate-500 hover:text-slate-300 ml-2"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* CUSTOMER VIEW (Portal-Locked)                                */}
      {/* ============================================================ */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar max-w-md mx-auto w-full">
          {/* Main Status Header: "Viewing in progress" */}
          <div className="p-4 bg-slate-900 rounded-3xl border border-slate-800 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                On-Site Inspection
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Started: {startedTimeDisplay}
              </span>
            </div>

            <h1 className="text-xl font-bold text-white">
              Viewing in progress
            </h1>

            <div className="flex items-center justify-between pt-1 border-t border-slate-800">
              <div 
                onClick={() => setShowTrustProfileModal(true)}
                className="flex items-center gap-3 cursor-pointer group"
              >
                <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-emerald-500 shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                  <img
                    src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80"
                    alt="James K."
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border border-white rounded-full" />
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors flex items-center gap-1">
                      <span>James K.</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    </h3>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-1.5 py-0.5 rounded">
                      Host on Premises
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Escorting you through the unit & answering questions
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTrustProfileModal(true)}
                className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Trust Profile</span>
              </button>
            </div>
          </div>

          {/* Quick Property Information Card */}
          <div className="p-4 bg-white dark:bg-[#172033] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
                  Property Snapshot
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {property.propertyType || (property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bedroom Apartment`)}
                </h3>
              </div>

              <div className="text-right shrink-0">
                <span className="text-base font-bold font-mono text-slate-900 dark:text-white">
                  KSh {(property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly).toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">
                  {property.mode === 'buy' ? 'For Sale' : property.mode === 'bnb' ? '/night' : '/month'}
                </span>
              </div>
            </div>

            {/* Quick Specs Grid */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                <Bed className="w-4 h-4 text-slate-700 dark:text-slate-300 mb-1" />
                <span className="font-bold text-slate-900 dark:text-white">
                  {property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bed`}
                </span>
                <span className="text-[9px] text-slate-500 dark:text-slate-400">{property.sqft ? `${property.sqft} sq ft` : 'Verified Unit'}</span>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                <Bath className="w-4 h-4 text-slate-700 dark:text-slate-300 mb-1" />
                <span className="font-bold text-slate-900 dark:text-white">{property.bathrooms} Bath</span>
                <span className="text-[9px] text-slate-500 dark:text-slate-400">Instant Shower</span>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                <Car className="w-4 h-4 text-slate-700 dark:text-slate-300 mb-1" />
                <span className="font-bold text-slate-900 dark:text-white">Parking</span>
                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">Reserved Bay</span>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                <Droplet className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-1" />
                <span className="font-bold text-slate-900 dark:text-white">Water</span>
                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">Borehole 24/7</span>
              </div>

              <div className="p-2.5 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center col-span-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-bold text-slate-900 dark:text-white">Security</span>
                </div>
                <span className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Access Control · CCTV · 24hr Guard
                </span>
              </div>
            </div>
          </div>

          {/* ACTIONS: View Details & Roomee Safety Center */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setShowFullDetailsModal(true)}
              className="py-3 px-2 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
            >
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Property Details</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSafetyCenterModal(true)}
              className="py-3 px-2 rounded-2xl border border-rose-300 dark:border-rose-500/50 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-bold flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 animate-pulse" />
              <span>Safety Center · SOS</span>
            </button>
          </div>

          {/* Customer Arrival Notification */}
          {!customerArrived && !isCompleted && (
            <button
              onClick={handleCustomerArrivedAction}
              className="w-full py-2.5 px-3 bg-sky-50 border border-sky-300 hover:bg-sky-100 text-sky-800 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <MapPin className="w-4 h-4 text-sky-600" />
              <span>I'VE ARRIVED AT PROPERTY (Emit CUSTOMER_ARRIVED)</span>
            </button>
          )}

          {/* PRIMARY CTA: FINISH VIEWING / RESERVE THIS PROPERTY */}
          <div className="pt-2">
            {isCompleted ? (
              <button
                onClick={() => {
                  if (onReserveProperty) onReserveProperty();
                }}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm tracking-wider uppercase shadow-xl shadow-emerald-600/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border border-emerald-400"
              >
                <Lock className="w-5 h-5 text-white" />
                <span>RESERVE THIS PROPERTY</span>
              </button>
            ) : (
              <button
                onClick={handleFinishViewing}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 hover:from-slate-900 hover:to-slate-800 text-white font-bold text-sm tracking-wide shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-700"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-400 stroke-[2.5]" />
                <span>FINISH VIEWING</span>
              </button>
            )}

            <p className="text-[10px] text-center text-slate-500 mt-2 font-medium">
              {isCompleted
                ? 'Viewing verified! Tap Reserve This Property to secure your 24h exclusive hold.'
                : 'Tapping Finish Viewing records viewing completion and unlocks lease reservation.'}
            </p>
          </div>
        </div>

      {/* MODAL 1: VIEW FULL PROPERTY DETAILS */}
      {showFullDetailsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
          <div className="w-full max-w-md bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 space-y-4 animate-slide-up max-h-[80vh] flex flex-col overflow-hidden border-t sm:border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Building className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {property.title}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {property.propertyType || 'Property'} · Full Specs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFullDetailsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3.5 text-xs no-scrollbar">
              <div className="w-full h-36 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={property.images?.[0] || '/src/assets/images/loft_downtown_apartment_1791131368216.jpg'}
                  alt={property.title}
                  onError={(e) => {
                    e.currentTarget.src = '/src/assets/images/loft_downtown_apartment_1791131368216.jpg';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Pricing & Breakdown
                </span>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>{property.mode === 'buy' ? 'Asking Price:' : property.mode === 'bnb' ? 'Nightly Rate:' : 'Monthly Rent:'}</span>
                  <strong className="text-slate-900 dark:text-white">
                    KSh {(property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly).toLocaleString()}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Security Deposit:</span>
                  <strong className="text-slate-900 dark:text-white">
                    {property.deposit ? `KSh ${property.deposit.toLocaleString()}` : 'Included / Negotiable'}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Service Charge:</span>
                  <strong className="text-slate-900 dark:text-white">Included</strong>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Key Amenities Checked
                </span>
                <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                  {property.amenities?.slice(0, 6).map((a) => `✓ ${a}`).join(' · ') || '✓ Verified Building & Security'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowFullDetailsModal(false)}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
            >
              Done Viewing Details
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: REPORT A PROBLEM */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in select-none">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Report a Problem
                </h3>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {!reportSubmitted ? (
              <form onSubmit={handleSubmitProblem} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Issue Category</label>
                  <select
                    value={reportIssueType}
                    onChange={(e) => setReportIssueType(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-900 focus:outline-hidden"
                  >
                    <option value="Maintenance issue">Maintenance / Broken Fixture</option>
                    <option value="Misleading Photos">Photos Differ from Reality</option>
                    <option value="Host Conduct">Host Unprofessional / Missing</option>
                    <option value="Water/Power Unavailable">Water / Power Unavailable</option>
                    <option value="Other">Other Concern</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Optional Details</label>
                  <textarea
                    rows={3}
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                    placeholder="Briefly describe what you observed..."
                    className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 bg-emerald-50 rounded-2xl text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="text-xs font-bold text-emerald-950">
                  Report Received
                </h4>
                <p className="text-[11px] text-emerald-700">
                  Roomee Support team has been notified.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post-Viewing Feedback & Decision Modal */}
      {showFeedbackModal && (
        <PostViewingFeedbackModal
          property={property}
          caretaker={caretaker}
          viewingRequest={viewingRequest}
          onReserve={() => {
            setShowFeedbackModal(false);
            if (onReserveProperty) onReserveProperty();
            else onFinishViewing();
          }}
          onSaveForLater={() => {
            if (onSaveForLater) onSaveForLater();
          }}
          onShowSimilarProperties={() => {
            setShowFeedbackModal(false);
            if (onShowSimilarProperties) onShowSimilarProperties();
            else onFinishViewing();
          }}
          onClose={() => {
            setShowFeedbackModal(false);
            onFinishViewing();
          }}
        />
      )}

      {/* Roomee Safety Center Modal */}
      {showSafetyCenterModal && (
        <RoomeeSafetyCenterModal
          property={property}
          caretaker={caretaker}
          viewingId={viewingRequest?.id || 'VR-2026-9812'}
          startTimeText={startedTimeDisplay}
          onClose={() => setShowSafetyCenterModal(false)}
        />
      )}

      {/* Public Trust Profile Modal */}
      {showTrustProfileModal && (
        <PublicTrustProfileModal
          hostName="James K."
          onClose={() => setShowTrustProfileModal(false)}
        />
      )}
    </div>
  );
};

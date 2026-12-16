import React, { useState, useEffect } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { ViewingVerificationModal } from '../verification/ViewingVerificationModal.tsx';
import { RoomeeSafetyCenterModal } from '../safety/RoomeeSafetyCenterModal.tsx';
import { ViewingP2PChatModal } from '../messaging/ViewingP2PChatModal.tsx';
import { 
  ArrowLeft, 
  MapPin, 
  Navigation, 
  Phone, 
  MessageSquare, 
  Clock, 
  Compass, 
  Star, 
  CheckCircle2, 
  ShieldCheck, 
  ShieldAlert, 
  Send, 
  X, 
  Building, 
  User, 
  ChevronRight,
  ExternalLink,
  Footprints
} from 'lucide-react';

interface CustomerNavigationScreenProps {
  property: Property;
  caretaker: Caretaker;
  viewingRequest?: ViewingRequestRecord;
  onConfirmArrival: () => void;
  onBack?: () => void;
  onCancelViewing?: () => void;
}

export const CustomerNavigationScreen: React.FC<CustomerNavigationScreenProps> = ({
  property,
  caretaker,
  viewingRequest,
  onConfirmArrival,
  onBack,
  onCancelViewing,
}) => {
  // Distance & Travel Time state (starts at 750 m and 4 min as specified)
  const [distanceMeters, setDistanceMeters] = useState<number>(750);
  const [travelTimeSeconds, setTravelTimeSeconds] = useState<number>(240); // 4 minutes

  // Customer coordinates along the recommended route: (x: 290, y: 340) -> (x: 290, y: 240) -> (x: 200, y: 240)
  const [customerPos, setCustomerPos] = useState<{ x: number; y: number }>({ x: 290, y: 340 });

  // Modals for actions: Get Directions, Chat, Call
  const [activeModal, setActiveModal] = useState<'directions' | 'chat' | 'call' | null>(null);
  const [showSafetyCenter, setShowSafetyCenter] = useState<boolean>(false);

  // Explicit arrival & verification state
  const [isConfirmingArrival, setIsConfirmingArrival] = useState(false);
  const [arrivalRecordedTime, setArrivalRecordedTime] = useState<string | null>(null);
  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);

  // Live customer walking simulation along recommended route toward property (200, 240)
  useEffect(() => {
    const timer = setInterval(() => {
      setTravelTimeSeconds((prevSec) => (prevSec > 10 ? prevSec - 5 : 0));
      setDistanceMeters((prevDist) => (prevDist > 30 ? prevDist - 15 : 20));

      // Interpolate customer coordinate along path toward the property entrance
      setCustomerPos((prev) => {
        const targetX = 200;
        const targetY = 240;
        if (Math.abs(prev.x - targetX) < 4 && Math.abs(prev.y - targetY) < 4) {
          return { x: targetX, y: targetY };
        }
        // First move north, then turn west toward property
        if (prev.y > targetY + 2) {
          return { x: prev.x, y: prev.y - 3 };
        }
        return { x: prev.x - 3, y: targetY };
      });
    }, 1500);

    return () => clearInterval(timer);
  }, []);

  const travelMinutes = Math.max(1, Math.ceil(travelTimeSeconds / 60));
  const displayAmount = property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly;
  const mapPriceLabel =
    property.mode === 'buy'
      ? `KSh ${displayAmount.toLocaleString()}`
      : property.mode === 'bnb'
      ? `KSh ${displayAmount.toLocaleString()}/night`
      : `KSh ${displayAmount.toLocaleString()}/mo`;
  const displayPropertyType =
    property.propertyType ||
    (property.mode === 'commercial'
      ? property.commercialCategory === 'office'
        ? 'Commercial Office'
        : property.commercialCategory === 'kiosk'
        ? 'Commercial Kiosk'
        : property.commercialCategory === 'shelves'
        ? 'Retail Bay'
        : 'Retail Space'
      : property.bedrooms === 0
      ? 'Studio'
      : `${property.bedrooms} Bedroom Apartment`);

  // Handle explicit customer arrival confirmation
  // "Do not automatically start the viewing simply because GPS indicates arrival. The user must explicitly confirm arrival. Record: customer_arrived_at"
  const handleExplicitArrival = () => {
    const arrivedIso = new Date().toISOString();
    setArrivalRecordedTime(arrivedIso);
    setIsConfirmingArrival(true);

    if (viewingRequest) {
      ViewingRequestDb.recordCustomerArrival(viewingRequest.id, arrivedIso);
    }

    try {
      fetch('/api/viewing/customer-arrived', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: viewingRequest?.id || 'vr_seed_01',
          customerId: viewingRequest?.userId || 'user_mohammed',
          customerName: viewingRequest?.userName || 'Mohammed K.',
        }),
      }).catch((err) => console.warn('Customer arrival backend sync warning:', err));
    } catch {}

    setTimeout(() => {
      setIsConfirmingArrival(false);
      setShowVerificationModal(true);
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col justify-between overflow-hidden select-none animate-fade-in font-sans">
      {/* 1. TOP HEADER: "Head to your viewing" */}
      <div className="relative z-30 p-4 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              onClick={onBack}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">
              Head to your viewing
            </h1>
            <span className="text-[11px] text-sky-400 font-medium">
              Walking Route · {distanceMeters} m remaining
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Safety Center Trigger */}
          <button
            onClick={() => setShowSafetyCenter(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/80 border border-rose-500/60 text-rose-300 hover:text-white hover:bg-rose-900 text-[10px] font-bold transition-all cursor-pointer shadow-xs active:scale-95"
            title="Open Roomee Safety Center"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            <span>Safety Center</span>
          </button>

          {/* Live GPS status pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/60 text-emerald-400 text-[10px] font-bold font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>GPS Active</span>
          </div>
        </div>
      </div>

      {/* 2. LIVE MAP CANVAS WITH CUSTOMER, PROPERTY, RECOMMENDED ROUTE */}
      <div className="absolute inset-0 z-0">
        <svg
          className="w-full h-full object-cover"
          viewBox="0 0 400 650"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="nav-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Canvas Background */}
          <rect width="100%" height="100%" fill="#0a0f1d" />
          <rect width="100%" height="100%" fill="url(#nav-grid)" opacity="0.85" />

          {/* City Parks & Green Spaces */}
          <path d="M 15 40 Q 80 55 90 120 T 30 190 Z" fill="#064e3b" stroke="#047857" strokeWidth="1" opacity="0.35" />
          <path d="M 270 280 Q 350 300 375 390 T 290 480 Z" fill="#064e3b" stroke="#047857" strokeWidth="1" opacity="0.35" />

          {/* Road Network */}
          <path d="M 0 120 L 400 120" stroke="#1e293b" strokeWidth="14" />
          <path d="M 0 240 L 400 240" stroke="#334155" strokeWidth="20" />
          <path d="M 0 340 L 400 340" stroke="#1e293b" strokeWidth="14" />

          <path d="M 80 0 L 80 650" stroke="#1e293b" strokeWidth="14" />
          <path d="M 200 0 L 200 650" stroke="#334155" strokeWidth="20" />
          <path d="M 290 0 L 290 650" stroke="#1e293b" strokeWidth="16" />

          {/* Street Centerlines */}
          <path d="M 0 240 L 400 240" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />
          <path d="M 200 0 L 200 650" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />

          {/* RECOMMENDED ROUTE (From Customer 290, 340 -> 290, 240 -> Property 200, 240) */}
          <path
            d="M 290 340 L 290 240 L 200 240"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
            strokeDasharray="10,6"
            className="animate-pulse"
          />
          <path
            d="M 290 340 L 290 240 L 200 240"
            fill="none"
            stroke="#0284c7"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.3"
          />
        </svg>

        {/* PROPERTY LOCATION MARKER (Target: 200, 240) */}
        <div
          className="absolute z-20 flex flex-col items-center pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(200 / 400) * 100}%`,
            top: `${(240 / 650) * 100}%`,
          }}
        >
          <div className="relative flex flex-col items-center">
            {/* Price Pill */}
            <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white border-2 border-emerald-400 shadow-2xl shadow-emerald-500/40 text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              <span>{mapPriceLabel}</span>
            </div>

            {/* Pin Stem */}
            <div className="w-3 h-3 bg-slate-900 border-r-2 border-b-2 border-emerald-400 rotate-45 -mt-1.5" />

            {/* Base Glow */}
            <div className="w-8 h-2 rounded-full bg-emerald-400/50 blur-xs mt-1" />
          </div>

          {/* Property Label Badge */}
          <div className="mt-1 bg-slate-900/95 text-emerald-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/80 shadow-md whitespace-nowrap flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-400" />
            <span>{property.title}</span>
          </div>

          {/* Host Waiting at Property Marker Badge */}
          <div className="mt-1 flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-[9px] shadow-lg animate-bounce-short whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
            <span>{caretaker.name} Waiting at Lobby</span>
          </div>
        </div>

        {/* CUSTOMER LOCATION MARKER (Live moving along path) */}
        <div
          className="absolute z-25 flex flex-col items-center pointer-events-none transition-all duration-700 ease-linear -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(customerPos.x / 400) * 100}%`,
            top: `${(customerPos.y / 650) * 100}%`,
          }}
        >
          <div className="relative flex items-center justify-center">
            {/* Pulsating user radar ring */}
            <div className="w-11 h-11 rounded-full bg-sky-400/30 animate-ping absolute" />
            <div className="w-7 h-7 rounded-full bg-sky-500 border-3 border-white shadow-2xl flex items-center justify-center text-white">
              <Navigation className="w-3.5 h-3.5 fill-current -rotate-45" />
            </div>
          </div>
          {/* Customer Label */}
          <div className="mt-1 px-2 py-0.5 rounded-full bg-slate-900/95 border border-sky-400 text-sky-200 text-[9px] font-bold font-mono shadow-md whitespace-nowrap">
            You ({distanceMeters}m away)
          </div>
        </div>
      </div>

      {/* 3. BOTTOM PANEL: Property, Host status, actions, and I'VE ARRIVED */}
      <div className="relative z-30 w-full max-w-md mx-auto bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl shadow-2xl border-t border-slate-200 dark:border-slate-800 overflow-hidden animate-slide-up flex flex-col max-h-[76dvh] sm:max-h-[68vh]">
        {/* Pull Handle */}
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto no-scrollbar">
          {/* HEADER DETAILS */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block">
                Destination · {displayPropertyType}
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {property.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {property.address}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Distance: 750 m */}
              <div className="p-2 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 text-center min-w-[60px]">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block">Distance</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap">
                  {distanceMeters} m
                </span>
              </div>

              {/* Estimated travel: 4 min */}
              <div className="p-2 bg-sky-50 dark:bg-sky-950/60 rounded-xl border border-sky-200/80 dark:border-sky-800/60 text-center min-w-[58px]">
                <span className="text-[10px] text-sky-700 dark:text-sky-400 font-medium block">Travel</span>
                <span className="text-xs font-bold text-sky-900 dark:text-sky-200 font-mono whitespace-nowrap">
                  {travelMinutes} min
                </span>
              </div>
            </div>
          </div>

          {/* HOST CARD & STATUS */}
          <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-emerald-500 shrink-0 shadow-xs">
                <img
                  src={caretaker.avatar || 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80'}
                  alt={caretaker.name}
                  onError={(e) => {
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80';
                  }}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{caretaker.name}</h3>
                  <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/70 px-1.5 py-0.5 rounded whitespace-nowrap">
                    Verified Host
                  </span>
                </div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Your host is waiting for you.</span>
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  <span className="flex items-center text-amber-600 dark:text-amber-400 font-bold">
                    <Star className="w-3 h-3 fill-current mr-0.5" />
                    {caretaker.rating || 4.8}
                  </span>
                  <span>·</span>
                  <span>{caretaker.reviewsCount || 124} completed viewings</span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-700/60 px-2 py-1 rounded-full shadow-2xs whitespace-nowrap">
                On Premises
              </span>
            </div>
          </div>

          {/* 3 BUTTONS: Get Directions, Chat, Call */}
          <div className="grid grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveModal('directions')}
              className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
              <span>Directions</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('chat')}
              className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('call')}
              className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Call</span>
            </button>
          </div>

          {/* PRIMARY BOTTOM ACTION: I'VE ARRIVED */}
          <div className="space-y-1.5 pt-1">
            <button
              type="button"
              onClick={handleExplicitArrival}
              disabled={isConfirmingArrival}
              className="w-full h-13 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm tracking-wide shadow-xl shadow-emerald-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer border border-emerald-400"
            >
              <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
              <span>{isConfirmingArrival ? 'RECORDING ARRIVAL...' : "I'VE ARRIVED"}</span>
            </button>

            <p className="text-[10px] text-center text-slate-500 dark:text-slate-400 font-medium">
              Explicit confirmation required. Viewing will begin with {caretaker.name} on-site.
            </p>
          </div>
        </div>
      </div>

      {/* MODAL 1: GET DIRECTIONS (Step-by-step turn-by-turn guidance) */}
      {activeModal === 'directions' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center animate-fade-in select-none">
          <div className="w-full max-w-md bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl shadow-2xl p-5 space-y-4 animate-slide-up max-h-[75vh] flex flex-col border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <Footprints className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Walking Directions
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    To {property.title} · {distanceMeters} m ({travelMinutes} min)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs overflow-y-auto pr-1">
              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-700 text-white font-mono text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Head toward {property.neighborhood}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Continue along {property.address}</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-700 text-white font-mono text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Enter Main Security Gate</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Proceed to reception for {property.title}</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-mono text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Arrive at {property.title} Lobby</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{caretaker.name} is waiting inside the reception entrance</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
            >
              Close Guide
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: LIVE P2P CHAT WITH HOST + WHATSAPP */}
      {activeModal === 'chat' && (
        <ViewingP2PChatModal
          peerUserId={caretaker.id || 'host_james'}
          peerName={caretaker.name}
          peerRole="host"
          peerRoleLabel="Verified Host"
          peerAvatar={caretaker.avatar}
          peerPhone={caretaker.phone || '+254712987654'}
          statusSubline={`Walking route · ${distanceMeters}m away`}
          propertyId={property.id}
          propertyTitle={property.title}
          propertyAddress={property.address}
          rentMonthly={property.rentMonthly}
          quickReplies={[
            "I'm walking up now",
            'Where is the entrance gate?',
            'Be there in 2 minutes',
          ]}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* MODAL 3: CALL HOST */}
      {activeModal === 'call' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in select-none">
          <div className="w-full max-w-sm bg-slate-900 text-white rounded-3xl p-6 shadow-2xl border border-slate-800 text-center space-y-5 animate-scale-up">
            <div className="w-20 h-20 rounded-full mx-auto p-1 border-2 border-emerald-400 animate-pulse overflow-hidden">
              <img
                src={caretaker.avatar || 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80'}
                alt={caretaker.name}
                onError={(e) => {
                  e.currentTarget.src = 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80';
                }}
                className="w-full h-full object-cover rounded-full"
              />
            </div>

            <div>
              <h3 className="text-lg font-bold">Calling {caretaker.name}</h3>
              <p className="text-xs text-slate-400 mt-1">
                Encrypted in-app audio · Host waiting on-site
              </p>
              <span className="text-[11px] font-mono text-emerald-400 mt-1 block">
                00:08 · Connected
              </span>
            </div>

            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <Phone className="w-6 h-6 rotate-135" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Property Viewing Verification Modal (Customer Portal Only) */}
      {showVerificationModal && (
        <ViewingVerificationModal
          property={property}
          caretaker={caretaker}
          viewingRequest={viewingRequest}
          initialRole="customer"
          onVerificationSuccess={(startedAt) => {
            setShowVerificationModal(false);
            onConfirmArrival();
          }}
          onClose={() => setShowVerificationModal(false)}
        />
      )}

      {/* Roomee Safety Center Modal */}
      {showSafetyCenter && (
        <RoomeeSafetyCenterModal
          property={property}
          caretaker={caretaker}
          viewingId={viewingRequest?.id || 'VR-2026-9812'}
          startTimeText="En Route · Active Session"
          onClose={() => setShowSafetyCenter(false)}
        />
      )}
    </div>
  );
};

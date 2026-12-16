import React, { useState, useEffect, useRef } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { CustomerNavigationScreen } from './CustomerNavigationScreen.tsx';
import { RoomeeSafetyCenterModal } from '../safety/RoomeeSafetyCenterModal.tsx';
import { ViewingCancelModal } from './ViewingCancelModal.tsx';
import { realtimeService, RealtimeEvents, RealtimeEventPayload } from '../../services/realtimeService.ts';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';
import { ViewingP2PChatModal } from '../messaging/ViewingP2PChatModal.tsx';
import { 
  Check, 
  MapPin, 
  Phone, 
  MessageSquare, 
  Navigation, 
  X, 
  Star, 
  Clock, 
  ShieldCheck, 
  ShieldAlert, 
  ChevronRight, 
  Send, 
  Compass, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  Bell,
  Building,
  Lock,
  User,
  Radio,
  Sparkles,
  RotateCcw,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';

interface ViewingMatchedScreenProps {
  property: Property;
  caretaker: Caretaker;
  viewingRequest?: ViewingRequestRecord;
  onArrivedAtProperty: () => void;
  onCancelViewing: () => void;
}

type EnRouteLifecycleState = 'HOST_EN_ROUTE' | 'ARRIVING';

export const ViewingMatchedScreen: React.FC<ViewingMatchedScreenProps> = ({
  property,
  caretaker,
  viewingRequest,
  onArrivedAtProperty,
  onCancelViewing,
}) => {
  // State machine: HOST_EN_ROUTE -> ARRIVING
  const [lifecycleState, setLifecycleState] = useState<EnRouteLifecycleState>('HOST_EN_ROUTE');
  const [showCustomerNavScreen, setShowCustomerNavScreen] = useState<boolean>(false);
  const [showSafetyCenter, setShowSafetyCenter] = useState<boolean>(false);
  const [showTrustProfileModal, setShowTrustProfileModal] = useState<boolean>(false);

  // Active Caretaker Host (updates smoothly upon rematch without restarting)
  const [activeHost, setActiveHost] = useState<Caretaker>(caretaker);
  const [isRematching, setIsRematching] = useState<boolean>(false);
  const [rematchInfo, setRematchInfo] = useState<{
    headline: string;
    subline: string;
    reason: string;
    previousHostName: string;
  } | null>(null);

  // Candidates currently notified on the radar during rematch
  const [candidateRadarHosts, setCandidateRadarHosts] = useState<
    Array<{ name: string; role: string; distance: string; rating: number; status: string }>
  >([
    { name: 'Elena Kiprop', role: 'Verified Caretaker', distance: '0.7 km away', rating: 4.9, status: 'Notified (Priority Match)' },
    { name: 'Marcus Kamau', role: 'Property Manager', distance: '1.1 km away', rating: 4.9, status: 'Standby Candidate' },
    { name: 'Faith Ndegwa', role: 'Verified Agent', distance: '1.4 km away', rating: 5.0, status: 'Standby Candidate' },
  ]);

  // Push notification banner state
  const [pushNotification, setPushNotification] = useState<{
    show: boolean;
    title: string;
    message: string;
  }>({
    show: true,
    title: 'Roomee Instant Viewing',
    message: `Your viewing has been accepted. ${caretaker.name} will meet you at the property.`,
  });

  // ETA countdown in seconds: Initialized from caretaker ETA or default 6 minutes
  const [etaSecondsRemaining, setEtaSecondsRemaining] = useState<number>(
    Math.max(180, (caretaker.distanceMins || 6) * 60)
  );

  // Multi-point route waypoints from Host start to Property
  const waypoints = React.useMemo(
    () => [
      { x: 75, y: 120 },
      { x: 140, y: 120 },
      { x: 200, y: 120 },
      { x: 200, y: 180 },
      { x: 200, y: 240 },
    ],
    []
  );
  const [waypointIndex, setWaypointIndex] = useState<number>(0);
  const [hostPos, setHostPos] = useState<{ x: number; y: number }>(waypoints[0]);

  const onCancelViewingRef = useRef(onCancelViewing);
  onCancelViewingRef.current = onCancelViewing;
  const isRematchingRef = useRef(isRematching);
  isRematchingRef.current = isRematching;
  const activeHostNameRef = useRef(activeHost.name);
  activeHostNameRef.current = activeHost.name;
  const lifecycleStateRef = useRef(lifecycleState);
  lifecycleStateRef.current = lifecycleState;
  const waypointIndexRef = useRef(waypointIndex);
  waypointIndexRef.current = waypointIndex;
  const viewingRequestRef = useRef(viewingRequest);
  viewingRequestRef.current = viewingRequest;

  // Privacy safeguard: tracking is active ONLY during this live viewing
  const isLocationSharingActive = useRef<boolean>(true);

  // Modals for user actions: Chat, Call, Directions, Cancel
  const [activeModal, setActiveModal] = useState<'chat' | 'call' | 'directions' | 'cancel' | null>(null);

  // Real-time WebSocket listener for HOST_UNAVAILABLE_REMATCHING & HOST_ACCEPTED
  useEffect(() => {
    const viewingChannel = `viewing:${viewingRequest?.id || 'vr_seed_01'}`;
    const unsubscribe = realtimeService.subscribe(viewingChannel, (evt: RealtimeEventPayload) => {
      if (evt.type === 'HOST_UNAVAILABLE_REMATCHING') {
        setIsRematching(true);
        setRematchInfo({
          headline: evt.payload?.headline || 'Your host became unavailable.',
          subline: evt.payload?.subline || 'Finding another host…',
          reason: evt.payload?.reason || 'Emergency',
          previousHostName: evt.payload?.previousHost?.name || activeHostNameRef.current,
        });
        setPushNotification({
          show: true,
          title: 'Your host became unavailable.',
          message: 'Finding another host… Roomee is matching another verified host for your viewing.',
        });
      }

      if (evt.type === 'HOST_ACCEPTED' && isRematchingRef.current) {
        const winning = evt.payload?.assignedHost;
        if (winning) {
          setActiveHost({
            id: winning.id || 'host_rematched',
            name: winning.name,
            phone: winning.phone || '+254 722 889 900',
            role: winning.role || 'Verified Caretaker',
            rating: winning.rating || 4.9,
            reviewsCount: 38,
            responseTime: 'under 3 mins',
            avatar: winning.avatar || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
            isOnline: true,
            distanceMins: winning.etaMins || 6,
          });
          setIsRematching(false);
          setEtaSecondsRemaining(winning.etaMins ? winning.etaMins * 60 : 360);
          setPushNotification({
            show: true,
            title: 'New Host Confirmed!',
            message: `${winning.name} accepted your tour request. ETA: ${winning.etaMins || 6} mins.`,
          });
        }
      }

      if (evt.type === 'VIEWING_CANCELLED' && evt.payload?.cancelledBy === 'customer') {
        onCancelViewingRef.current();
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [viewingRequest?.id]);

  // Handler for simulating host cancellation & automatic rematching
  const handleSimulateHostCancellation = async (reason = 'Emergency') => {
    try {
      setIsRematching(true);
      setRematchInfo({
        headline: 'Your host became unavailable.',
        subline: 'Finding another host…',
        reason,
        previousHostName: activeHost.name,
      });
      setPushNotification({
        show: true,
        title: 'Your host became unavailable.',
        message: 'Finding another host… System is auto-rematching nearby verified hosts.',
      });

      // Call backend cancel endpoint which triggers rematching
      await fetch('/api/viewing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: viewingRequest?.id || 'vr_seed_01',
          cancelledBy: 'host',
          role: 'host',
          actorId: 'host_james',
          actorName: activeHost.name,
          reason,
        }),
      });

      // Auto-simulate candidate acceptance without making customer restart
      setTimeout(() => {
        const replacementHost: Caretaker = {
          id: 'host_elena',
          name: 'Elena Kiprop',
          phone: '+254 722 889 900',
          role: 'Verified Caretaker',
          rating: 4.9,
          reviewsCount: 42,
          responseTime: 'under 2 mins',
          avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
          isOnline: true,
          distanceMins: 6,
        };
        setActiveHost(replacementHost);
        setIsRematching(false);
        setEtaSecondsRemaining(360);
        setPushNotification({
          show: true,
          title: 'Rematch Successful!',
          message: `${replacementHost.name} (${replacementHost.role}) accepted your viewing! ETA: 6 mins.`,
        });
      }, 3000);
    } catch (err) {
      console.error('Error simulating host cancellation:', err);
    }
  };

  // 1. Initial Lifecycle: Update DB to HOST_EN_ROUTE immediately as host begins traveling
  useEffect(() => {
    isLocationSharingActive.current = true;

    if (viewingRequest) {
      const normalizedRole = (activeHost.role || '').toLowerCase();
      const resolvedHostType: 'Landlord' | 'Caretaker' | 'Agent' | 'Property Manager' =
        normalizedRole.includes('landlord')
          ? 'Landlord'
          : normalizedRole.includes('agent')
          ? 'Agent'
          : normalizedRole.includes('manager')
          ? 'Property Manager'
          : 'Caretaker';

      ViewingRequestDb.updateStatus(viewingRequest.id, 'HOST_EN_ROUTE', {
        hostType: resolvedHostType,
        hostName: activeHost.name,
        hostPhone: activeHost.phone,
        hostRating: activeHost.rating,
        hostAvatar: activeHost.avatar,
      });
    }

    // Auto-hide initial push notification after 5 seconds
    const notificationTimer = setTimeout(() => {
      setPushNotification((prev) => ({ ...prev, show: false }));
    }, 5000);

    return () => {
      clearTimeout(notificationTimer);
      // Privacy rule: "Do not continuously expose host location outside an active viewing."
      isLocationSharingActive.current = false;
    };
  }, []);

  // Listen to ViewingRequestDb updates for Host arrival
  const [hostHasArrived, setHostHasArrived] = useState<boolean>(() => {
    return Boolean(viewingRequest?.hostArrivedAt || viewingRequest?.customerNotifiedHostArrived);
  });

  useEffect(() => {
    const unsubscribe = ViewingRequestDb.subscribe((records) => {
      const current = records.find((r) => r.id === viewingRequest?.id);
      if (current && current.hostArrivedAt) {
        setHostHasArrived(true);
        setLifecycleState('ARRIVING');
        setEtaSecondsRemaining(0);
        setPushNotification({
          show: true,
          title: 'Host Arrival Confirmed',
          message: 'Your host has arrived.',
        });
      }
    });
    return () => unsubscribe();
  }, [viewingRequest?.id]);

  // 2. Real-time updates: Decrement ETA & advance host location along the route
  useEffect(() => {
    const timer = setInterval(() => {
      // If location sharing is deactivated (viewing ended/cancelled), stop tracking
      if (!isLocationSharingActive.current) return;

      setEtaSecondsRemaining((prev) => {
        const next = prev > 5 ? prev - 5 : 0;

        // When host gets sufficiently close to property (<= 60s or arrived):
        if (next <= 60 && lifecycleStateRef.current === 'HOST_EN_ROUTE') {
          setLifecycleState('ARRIVING');

          if (viewingRequestRef.current) {
            ViewingRequestDb.updateStatus(viewingRequestRef.current.id, 'ARRIVING');
          }

          // Notify customer: "{activeHost.name} is arriving at the property."
          setPushNotification({
            show: true,
            title: 'Host Arriving Now',
            message: `${activeHostNameRef.current} is arriving at the property.`,
          });
        }
        return next;
      });

      // Smooth real-time host location movement along route toward the property
      setHostPos((currentPos) => {
        const currentWaypointIdx = waypointIndexRef.current;
        const target = waypoints[Math.min(currentWaypointIdx + 1, waypoints.length - 1)];
        const dx = target.x - currentPos.x;
        const dy = target.y - currentPos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 4) {
          if (currentWaypointIdx < waypoints.length - 1) {
            setWaypointIndex((prevIdx) => prevIdx + 1);
          }
          return target;
        }

        // Move 3.5px per tick toward target
        const speed = 3.5;
        return {
          x: currentPos.x + (dx / dist) * speed,
          y: currentPos.y + (dy / dist) * speed,
        };
      });
    }, 1200);

    return () => clearInterval(timer);
  }, [waypoints]);

  // Formatted ETA string: e.g. "6 mins", "5 mins", or "Arriving now"
  const etaMinutesNumber = Math.max(1, Math.ceil(etaSecondsRemaining / 60));
  const etaDisplayString = lifecycleState === 'ARRIVING' || etaSecondsRemaining <= 45
    ? 'Arriving now'
    : `${etaMinutesNumber} ${etaMinutesNumber === 1 ? 'min' : 'mins'}`;

  const displayAmount = property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly;
  const mapPriceLabel =
    property.mode === 'buy'
      ? `KSh ${displayAmount.toLocaleString()}`
      : property.mode === 'bnb'
      ? `KSh ${displayAmount.toLocaleString()}/night`
      : `KSh ${displayAmount.toLocaleString()}/mo`;
  const propertyCardPriceLabel =
    property.mode === 'buy'
      ? `KSh ${displayAmount.toLocaleString()} · For Sale`
      : property.mode === 'bnb'
      ? `KSh ${displayAmount.toLocaleString()}/night`
      : `KSh ${displayAmount.toLocaleString()}/month`;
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

  const handleCancelAndCleanup = () => {
    // Privacy safeguard: Stop location stream immediately
    isLocationSharingActive.current = false;
    if (viewingRequest) {
      ViewingRequestDb.updateStatus(viewingRequest.id, 'CANCELLED');
    }
    setActiveModal(null);
    onCancelViewing();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col justify-between overflow-hidden select-none animate-fade-in font-sans">
      {/* 1. TOP PUSH NOTIFICATION BANNER */}
      {pushNotification.show && (
        <div className="absolute top-3 inset-x-3 z-50 animate-slide-down">
          <div className="bg-slate-900/95 backdrop-blur-xl border border-sky-400/50 p-3.5 rounded-2xl shadow-2xl shadow-sky-500/15 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-emerald-400 text-white flex items-center justify-center shrink-0 shadow-md">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                  {pushNotification.title}
                </span>
                <span className="text-[9px] text-slate-400 font-mono">Just now</span>
              </div>
              <p className="text-xs font-semibold text-white mt-0.5 leading-snug">
                {pushNotification.message}
              </p>
            </div>
            <button
              onClick={() => setPushNotification((prev) => ({ ...prev, show: false }))}
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. FULL-SCREEN LIVE MAP */}
      <div className="absolute inset-0 z-0">
        <svg
          className="w-full h-full object-cover"
          viewBox="0 0 400 650"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id="enroute-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Map Background */}
          <rect width="100%" height="100%" fill="#0a0f1d" />
          <rect width="100%" height="100%" fill="url(#enroute-grid)" opacity="0.8" />

          {/* City Parks & Greenery */}
          <path d="M 10 30 Q 75 45 85 110 T 25 180 Z" fill="#064e3b" stroke="#047857" strokeWidth="1" opacity="0.3" />
          <path d="M 270 270 Q 350 290 370 380 T 290 470 Z" fill="#064e3b" stroke="#047857" strokeWidth="1" opacity="0.3" />

          {/* Road Network Vectors */}
          <path d="M 0 120 L 400 120" stroke="#1e293b" strokeWidth="14" />
          <path d="M 0 240 L 400 240" stroke="#334155" strokeWidth="18" />
          <path d="M 0 360 L 400 360" stroke="#1e293b" strokeWidth="12" />

          <path d="M 75 0 L 75 650" stroke="#1e293b" strokeWidth="14" />
          <path d="M 200 0 L 200 650" stroke="#334155" strokeWidth="20" />
          <path d="M 320 0 L 320 650" stroke="#1e293b" strokeWidth="12" />

          {/* Street Centerlines */}
          <path d="M 0 240 L 400 240" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />
          <path d="M 200 0 L 200 650" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6,4" />

          {/* DRAW THE APPROPRIATE ROUTE TOWARD THE PROPERTY */}
          {/* Host Route Polyline: (75, 120) -> (200, 120) -> (200, 240) */}
          <path
            d="M 75 120 L 200 120 L 200 240"
            fill="none"
            stroke="#0284c7"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.4"
          />
          <path
            d="M 75 120 L 200 120 L 200 240"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="8,6"
            className="animate-pulse"
          />

          {/* Dotted Customer Approach Line */}
          <path
            d="M 290 240 L 200 240"
            fill="none"
            stroke="#c084fc"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="4,4"
            opacity="0.8"
          />
        </svg>

        {/* MAP MARKER 1: HOST (Moving live along the route toward the property) */}
        <div
          className="absolute z-20 flex flex-col items-center pointer-events-none transition-all duration-700 ease-linear -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(hostPos.x / 400) * 100}%`,
            top: `${(hostPos.y / 650) * 100}%`,
          }}
        >
          <div className="relative">
            {/* Host avatar marker pin */}
            <div className="w-11 h-11 rounded-full border-3 border-sky-400 bg-slate-900 shadow-2xl shadow-sky-500/60 p-0.5 overflow-hidden">
              <img
                src={activeHost.avatar || 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80'}
                alt={`Host: ${activeHost.name}`}
                onError={(e) => {
                  e.currentTarget.src = 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80';
                }}
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            {/* Moving transit compass badge */}
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-md border-2 border-slate-900">
              <Navigation className="w-2.5 h-2.5 rotate-45" />
            </div>
          </div>

          {/* Host Marker Label */}
          <div className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-sky-400 text-sky-300 text-[10px] font-bold font-mono shadow-md whitespace-nowrap flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
            <span>Host: {activeHost.name}</span>
          </div>
        </div>

        {/* MAP MARKER 2: PROPERTY (Target: 200, 240) */}
        <div
          className="absolute z-15 flex flex-col items-center pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(200 / 400) * 100}%`,
            top: `${(240 / 650) * 100}%`,
          }}
        >
          <div className="relative flex flex-col items-center">
            {/* Property Marker Price Tag */}
            <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white border-2 border-emerald-400 shadow-2xl shadow-emerald-500/30 text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              <span>{mapPriceLabel}</span>
            </div>

            {/* Pin Stem */}
            <div className="w-3 h-3 bg-slate-900 border-r-2 border-b-2 border-emerald-400 rotate-45 -mt-1.5" />

            {/* Glowing Ground Base */}
            <div className="w-8 h-2 rounded-full bg-emerald-400/40 blur-xs mt-1" />
          </div>

          {/* Property Marker Label */}
          <div className="mt-1 bg-slate-900/95 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/80 shadow-md whitespace-nowrap flex items-center gap-1">
            <MapPin className="w-2.5 h-2.5 text-emerald-400" />
            <span>Property Location</span>
          </div>
        </div>

        {/* MAP MARKER 3: CUSTOMER (Position: 290, 240) */}
        <div
          className="absolute z-10 flex flex-col items-center pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${(290 / 400) * 100}%`,
            top: `${(240 / 650) * 100}%`,
          }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-9 h-9 rounded-full bg-purple-500/30 animate-ping absolute" />
            <div className="w-5 h-5 rounded-full bg-purple-600 border-2 border-white shadow-xl flex items-center justify-center text-white">
              <User className="w-2.5 h-2.5" />
            </div>
          </div>
          {/* Customer Marker Label */}
          <div className="mt-1 px-2 py-0.5 rounded-md bg-purple-950/95 border border-purple-400 text-purple-200 text-[9px] font-bold font-mono shadow-md whitespace-nowrap">
            Customer
          </div>
        </div>
      </div>

      {/* TOP HEADER CONTROLS, SAFETY BUTTON, TEST SIMULATION & PRIVACY BADGE */}
      <div className="relative z-30 p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-md px-2.5 sm:px-3 py-1.5 rounded-full border border-slate-700/80">
            <span className={`w-2 h-2 rounded-full ${isRematching ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
            <span className="text-[11px] sm:text-xs font-bold text-white whitespace-nowrap">
              {isRematching ? 'AUTO-REMATCHING' : lifecycleState === 'ARRIVING' ? 'HOST ARRIVING' : 'HOST EN ROUTE'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowSafetyCenter(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-950/85 border border-rose-500/60 text-rose-300 hover:text-white hover:bg-rose-900 text-[10px] font-bold transition-all cursor-pointer shadow-md active:scale-95 whitespace-nowrap"
            title="Open Roomee Safety Center"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            <span>Safety</span>
          </button>

          {/* Quick Simulation Trigger for evaluation */}
          <button
            type="button"
            onClick={() => handleSimulateHostCancellation('Emergency')}
            disabled={isRematching}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 hover:text-white hover:bg-amber-500/30 text-[10px] font-bold transition-all cursor-pointer shadow-md active:scale-95 disabled:opacity-50 whitespace-nowrap"
            title="Test Host Emergency Cancellation and Automatic Rematching"
          >
            <AlertTriangle className="w-3 h-3 text-amber-400" />
            <span>{isRematching ? 'Finding Host…' : 'Simulate Cancel'}</span>
          </button>
        </div>

        {/* Privacy rule notice */}
        <div className="bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-full border border-slate-700 text-[10px] text-slate-300 font-medium flex items-center gap-1 shadow-xs whitespace-nowrap">
          <Lock className="w-3 h-3 text-emerald-400" />
          <span>Active transit only</span>
        </div>
      </div>

      {/* 3. BOTTOM SHEET */}
      <div className="relative z-30 w-full max-w-md mx-auto bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl shadow-2xl border-t border-slate-200 dark:border-slate-800 overflow-hidden animate-slide-up flex flex-col max-h-[78dvh] sm:max-h-[70vh]">
        {/* Pull Handle */}
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto no-scrollbar">
          {/* BOTTOM SHEET HEADER: Normal OR Automatic Rematching Card */}
          {isRematching ? (
            <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 dark:from-amber-950/60 dark:via-orange-950/50 dark:to-amber-950/60 border-2 border-amber-400 dark:border-amber-500/50 p-4 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-3 h-3 rounded-full bg-amber-500 animate-ping shrink-0" />
                  <h2 className="text-sm font-bold text-amber-950 dark:text-amber-100 tracking-wide truncate">
                    Your host became unavailable.
                  </h2>
                </div>
                <span className="text-[10px] font-bold uppercase bg-amber-200 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-full font-mono shrink-0">
                  Auto-Rematch
                </span>
              </div>
              
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-spin shrink-0" />
                <span>Finding another host…</span>
              </p>

              <p className="text-[11px] text-amber-800 dark:text-amber-200/80 leading-relaxed">
                {rematchInfo?.previousHostName || activeHost.name} reported an urgent {rematchInfo?.reason?.toLowerCase() || 'emergency'}. Do not restart — Roomee is dispatching verified candidates automatically.
              </p>

              {/* Candidate Radar Preview */}
              <div className="mt-2.5 pt-2 border-t border-amber-200/80 dark:border-amber-700/40 space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-amber-900 dark:text-amber-300 block">
                  Dispatched Candidate Hosts (Controlled Batches)
                </span>
                {candidateRadarHosts.map((cand, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-[11px] bg-white/90 dark:bg-slate-900/80 p-2 rounded-xl border border-amber-200 dark:border-amber-700/40 shadow-2xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-bold text-[10px] flex items-center justify-center shrink-0">
                        {cand.name.charAt(0)}
                      </div>
                      <div className="min-w-0 truncate">
                        <span className="font-bold text-slate-900 dark:text-white">{cand.name}</span>
                        <span className="text-slate-500 dark:text-slate-400 text-[10px] ml-1.5">({cand.role})</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                      {cand.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                  {hostHasArrived
                    ? 'Your host has arrived'
                    : lifecycleState === 'ARRIVING'
                      ? `${activeHost.name} is arriving at the property`
                      : `${activeHost.name} is heading to the property`}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 mt-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {hostHasArrived ? 'Waiting at property' : activeHost.role || 'Verified Property Host'}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500">·</span>
                  <span className="inline-flex items-center text-amber-600 dark:text-amber-400 font-bold whitespace-nowrap">
                    <Star className="w-3.5 h-3.5 fill-current mr-0.5" />
                    {activeHost.rating || 4.8}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500">·</span>
                  <button
                    type="button"
                    onClick={() => setShowTrustProfileModal(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Trust Profile</span>
                  </button>
                </div>
              </div>

              {/* ETA Display */}
              <div className="text-right bg-sky-50 dark:bg-sky-950/60 px-3 py-2 rounded-2xl border border-sky-200/80 dark:border-sky-800/60 shrink-0 min-w-[78px]">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block uppercase tracking-wider">
                  {hostHasArrived ? 'STATUS' : 'ETA'}
                </span>
                <span className="text-sm font-bold font-mono text-sky-800 dark:text-sky-300 whitespace-nowrap">
                  {hostHasArrived ? 'Arrived' : etaDisplayString}
                </span>
              </div>
            </div>
          )}

          {/* 4 ACTIONS: Chat, Call, Directions, Cancel Viewing */}
          <div className="grid grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveModal('chat')}
              className="py-2.5 px-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('call')}
              className="py-2.5 px-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Call</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomerNavScreen(true)}
              className="py-2.5 px-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              <Navigation className="w-4 h-4 text-purple-600 dark:text-purple-400 rotate-45" />
              <span>Directions</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('cancel')}
              className="py-2.5 px-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/85 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              <X className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span className="truncate max-w-full">Cancel</span>
            </button>
          </div>

          {/* PROPERTY CARD: Dynamic Property Type, Price & Image */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-800 rounded-2xl flex items-center gap-3">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800 shadow-2xs">
              <img
                src={property.images?.[0] || '/src/assets/images/loft_downtown_apartment_1791131368216.jpg'}
                alt={property.title}
                onError={(e) => {
                  e.currentTarget.src = '/src/assets/images/loft_downtown_apartment_1791131368216.jpg';
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                  {displayPropertyType}
                </span>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/60 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  Keys Ready
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                {property.title}
              </h4>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mt-1">
                <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300 whitespace-nowrap">
                  {propertyCardPriceLabel}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full sm:max-w-[175px]">
                  {property.address}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Action Button: Open Customer Navigation / Confirm Arrival */}
          <button
            type="button"
            onClick={() => setShowCustomerNavScreen(true)}
            className="w-full h-12 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-bold text-xs sm:text-sm shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {hostHasArrived
                ? 'Your Host Has Arrived · Meet At Property'
                : lifecycleState === 'ARRIVING'
                  ? 'Head To Lobby · Confirm Arrival'
                  : 'Head To Property · Live Route'}
            </span>
            <ArrowRight className="w-4 h-4 text-teal-100 shrink-0" />
          </button>
        </div>
      </div>

      {/* ACTION MODAL 1: LIVE P2P CHAT + WHATSAPP */}
      {activeModal === 'chat' && (
        <ViewingP2PChatModal
          peerUserId={activeHost.id || 'host_james'}
          peerName={activeHost.name}
          peerRole="host"
          peerRoleLabel="Verified Host"
          peerAvatar={activeHost.avatar}
          peerPhone={activeHost.phone || '+254712987654'}
          statusSubline={`En Route (${etaDisplayString}) · ${property.title}`}
          propertyId={property.id}
          propertyTitle={property.title}
          propertyAddress={property.address}
          rentMonthly={property.rentMonthly}
          quickReplies={[
            "I'm at the gate",
            'How many minutes away?',
            'Wait at main reception please',
          ]}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* ACTION MODAL 2: CALL */}
      {activeModal === 'call' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in select-none">
          <div className="w-full max-w-sm bg-slate-900 text-white rounded-3xl p-6 shadow-2xl border border-slate-800 text-center space-y-5 animate-scale-up">
            <div className="w-20 h-20 rounded-full mx-auto p-1 border-2 border-emerald-400 animate-pulse overflow-hidden">
              <img
                src={activeHost.avatar || 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80'}
                alt={activeHost.name}
                onError={(e) => {
                  e.currentTarget.src = 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80';
                }}
                className="w-full h-full object-cover rounded-full"
              />
            </div>

            <div>
              <h3 className="text-lg font-bold">Calling {activeHost.name}</h3>
              <p className="text-xs text-slate-400 mt-1">
                Encrypted in-app voice · {activeHost.role || 'Property Host'}
              </p>
              <span className="text-[11px] font-mono text-emerald-400 mt-1 block">
                00:06 · Connected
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

      {/* ACTION MODAL 3: DIRECTIONS */}
      {activeModal === 'directions' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center animate-fade-in select-none">
          <div className="w-full max-w-md bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl shadow-2xl p-5 space-y-4 animate-slide-up max-h-[70vh] flex flex-col border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Directions to {property.title}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Walking Route · 2 mins (180 meters)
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
                  <p className="font-bold text-slate-900 dark:text-white">Head north along {property.address}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Walk 120 meters toward the main entrance</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-700 text-white font-mono text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Turn right at the main gate</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Signboard reads &ldquo;{property.title}&rdquo; · Security checkpoint at entrance
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-900/75 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-mono text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Meet {activeHost.name} at the Lobby</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeHost.name} will verify keys and grant instant access
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-bold text-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ACTION MODAL 4: CANCEL VIEWING (PRE-VIEWING WITH REASON & AUDIT LOG) */}
      {activeModal === 'cancel' && (
        <ViewingCancelModal
          viewing={
            viewingRequest || {
              id: 'vr_seed_01',
              propertyId: property.id,
              propertyTitle: property.title,
              propertyType: property.propertyType || '1 Bedroom Apartment',
              propertyAddress: property.address,
              propertyImage: property.images[0] || '',
              rentMonthly: property.rentMonthly,
              viewingFee: 150,
              status: 'ACCEPTED',
              hostName: activeHost.name,
              distanceKm: 0.8,
              approxTravelTimeMins: 6,
              viewingAvailability: 'Available now',
              authorizedPartyExplanation: 'Verified Property Caretaker',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              userId: 'user_mohammed',
              userName: 'Mohammed K.',
              userPhone: '+254 712 345 678',
            }
          }
          onClose={() => setActiveModal(null)}
          onSuccess={() => {
            setActiveModal(null);
            onCancelViewing();
          }}
        />
      )}

      {/* Customer Navigation Screen (Interactive Live Walking Navigation & Arrival) */}
      {showCustomerNavScreen && (
        <CustomerNavigationScreen
          property={property}
          caretaker={activeHost}
          viewingRequest={viewingRequest}
          onConfirmArrival={() => {
            setShowCustomerNavScreen(false);
            onArrivedAtProperty();
          }}
          onBack={() => setShowCustomerNavScreen(false)}
          onCancelViewing={() => {
            setShowCustomerNavScreen(false);
            onCancelViewing();
          }}
        />
      )}

      {/* Roomee Safety Center Modal */}
      {showSafetyCenter && (
        <RoomeeSafetyCenterModal
          property={property}
          caretaker={caretaker}
          viewingId={viewingRequest?.id || 'VR-2026-9812'}
          startTimeText="En Route · Transit Active"
          onClose={() => setShowSafetyCenter(false)}
        />
      )}

      {/* Public Trust Profile Modal */}
      {showTrustProfileModal && (
        <PublicTrustProfileModal
          hostName={activeHost.name}
          onClose={() => setShowTrustProfileModal(false)}
        />
      )}
    </div>
  );
};

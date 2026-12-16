import React, { useState, useEffect, useRef } from 'react';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { HostPresenceDb } from '../../data/hostPresenceDb.ts';
import { MOCK_PROPERTIES, CARETAKERS } from '../../data/mockData.ts';
import { HostWaitingScreen } from './HostWaitingScreen.tsx';
import { ViewingVerificationModal } from '../verification/ViewingVerificationModal.tsx';
import { realtimeService } from '../../services/realtimeService.ts';
import { ViewingP2PChatModal } from '../messaging/ViewingP2PChatModal.tsx';
import { 
  Navigation, 
  MapPin, 
  Phone, 
  MessageSquare, 
  Clock, 
  Compass, 
  Star, 
  CheckCircle2, 
  ShieldCheck, 
  Send, 
  X, 
  Building, 
  User, 
  ChevronRight,
  ExternalLink,
  Volume2,
  AlertCircle,
  Radio,
  Sparkles,
  ArrowRight,
  RotateCcw,
  Check,
  Zap,
  PhoneOff,
  Mic,
  MicOff,
  Crosshair
} from 'lucide-react';

import { HostCancellationModal } from './HostCancellationModal.tsx';

interface HostNavigationScreenProps {
  requestId?: string;
  onClose?: () => void;
  onViewingCompleted?: () => void;
}

export const HostNavigationScreen: React.FC<HostNavigationScreenProps> = ({
  requestId = 'req_live_mohammed',
  onClose,
  onViewingCompleted,
}) => {
  const [showCancellationModal, setShowCancellationModal] = useState<boolean>(false);
  // 1. Viewing Request and Host Presence records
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
      status: 'ACCEPTED',
      hostName: 'James K.',
      hostRating: 4.8,
      distanceKm: 1.4,
      approxTravelTimeMins: 7,
      viewingAvailability: 'Available for viewing now',
      authorizedPartyExplanation: 'Verified Property Caretaker',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId: 'usr_mohammed_01',
      userName: 'Mohammed',
      userPhone: '+254 712 345 678',
    };
  });

  // Departure and arrival states
  const [hasDeparted, setHasDeparted] = useState<boolean>(() => {
    return Boolean(viewingRecord.hostDepartedAt || viewingRecord.status === 'HOST_EN_ROUTE' || viewingRecord.status === 'ARRIVING');
  });

  const [hasArrived, setHasArrived] = useState<boolean>(() => {
    return Boolean(viewingRecord.hostArrivedAt);
  });

  const [inGeofence, setInGeofence] = useState<boolean>(false);
  const [showArrivalToast, setShowArrivalToast] = useState<boolean>(false);
  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);
  const [showHostWaitingScreen, setShowHostWaitingScreen] = useState<boolean>(false);

  // Dynamic distance and ETA
  // Distance starts at 1.4 km (1400 meters) and ETA starts at 7 min (420 seconds)
  const [distanceMeters, setDistanceMeters] = useState<number>(1400);
  const [etaSeconds, setEtaSeconds] = useState<number>(420); // 7 minutes
  const [isSimulatingTravel, setIsSimulatingTravel] = useState<boolean>(true);

  // Route Waypoints: Host (Mpaka Rd) -> Ring Rd Parklands -> 14 Parklands Ave
  const waypoints = React.useMemo(
    () => [
      { x: 50, y: 350, street: 'Mpaka Road, Westlands', lat: -1.2644, lng: 36.8041 },
      { x: 110, y: 310, street: 'Westlands Roundabout', lat: -1.2631, lng: 36.8078 },
      { x: 170, y: 260, street: 'Ring Road Parklands', lat: -1.2612, lng: 36.8125 },
      { x: 230, y: 190, street: 'Parklands Avenue Junction', lat: -1.2595, lng: 36.818 },
      { x: 280, y: 130, street: '14 Parklands Avenue Entrance', lat: -1.258, lng: 36.822 },
    ],
    []
  );
  const [routeProgressIndex, setRouteProgressIndex] = useState<number>(0);
  const [hostCoords, setHostCoords] = useState<{ x: number; y: number }>(waypoints[0]);

  // Destination property coordinates
  const propertyCoords = React.useMemo(() => waypoints[waypoints.length - 1], [waypoints]);

  // Action Modals: Navigate | Chat Customer | Call Customer
  const [activeModal, setActiveModal] = useState<'navigate' | 'chat' | 'call' | null>(null);

  // Call simulation state
  const [callActive, setCallActive] = useState<boolean>(false);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Sync with ViewingRequestDb
  useEffect(() => {
    const unsubscribe = ViewingRequestDb.subscribe((records) => {
      const found = records.find((r) => r.id === requestId);
      if (found) {
        setViewingRecord(found);
        if (found.hostDepartedAt) setHasDeparted(true);
        if (found.hostArrivedAt) setHasArrived(true);
      }
    });
    return () => unsubscribe();
  }, [requestId]);

  // Call duration timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (callActive) {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => clearInterval(timer);
  }, [callActive]);

  // Real-time travel simulation along route
  useEffect(() => {
    if (!hasDeparted || hasArrived || !isSimulatingTravel) return;

    const interval = setInterval(() => {
      setRouteProgressIndex((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= waypoints.length) {
          // Reached property destination!
          setHostCoords(propertyCoords);
          setDistanceMeters(35); // Within 50m geofence!
          setEtaSeconds(0);
          setInGeofence(true);
          return waypoints.length - 1;
        }

        const nextPoint = waypoints[nextIdx];
        setHostCoords(nextPoint);

        // Throttle location updates over WebSocket pipeline (Rule: do not write GPS points at high frequency)
        realtimeService.sendThrottledLocation('host_james', nextPoint.lat, nextPoint.lng, requestId);

        // Progressively decrease distance and ETA
        const remainingFraction = (waypoints.length - 1 - nextIdx) / (waypoints.length - 1);
        const newDist = Math.max(35, Math.round(1400 * remainingFraction));
        const newEta = Math.max(0, Math.round(420 * remainingFraction));

        setDistanceMeters(newDist);
        setEtaSeconds(newEta);

        // Check 50m geofence
        if (newDist <= 50) {
          setInGeofence(true);
        }

        return nextIdx;
      });
    }, 4500);

    return () => clearInterval(interval);
  }, [hasDeparted, hasArrived, isSimulatingTravel, propertyCoords, waypoints]);

  /**
   * PRIMARY STATUS: "ON MY WAY"
   * After departure:
   * host status = EN_ROUTE
   * viewing status = HOST_EN_ROUTE
   */
  const handleDepart = async () => {
    const timestamp = new Date().toISOString();
    setHasDeparted(true);

    // 1. Update host status = EN_ROUTE in HostPresenceDb
    HostPresenceDb.setAvailabilityStatus('host_james', 'EN_ROUTE', requestId);

    // 2. Update viewing status = HOST_EN_ROUTE in ViewingRequestDb
    ViewingRequestDb.recordHostDeparture(requestId, timestamp);

    // 3. Notify server-side API
    try {
      await fetch('/api/viewing/host-departed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, hostId: 'host_james' }),
      });
    } catch {}
  };

  /**
   * WHEN HOST REACHES GEOFENCE:
   * Show: "I'VE ARRIVED"
   * After host confirms:
   * Store host_arrived_at
   * Notify customer: "Your host has arrived."
   */
  const handleConfirmArrival = async () => {
    const timestamp = new Date().toISOString();
    setHasArrived(true);
    setInGeofence(true);
    setDistanceMeters(0);
    setEtaSeconds(0);

    // 1. Store host_arrived_at in ViewingRequestDb
    ViewingRequestDb.recordHostArrival(requestId, timestamp);

    // 2. Server-side notification
    try {
      await fetch('/api/viewing/host-arrived', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, hostId: 'host_james' }),
      });
    } catch {}

    // 3. Trigger customer notification toast
    setShowArrivalToast(true);
  };

  // Immediate Geofence Trigger for Testing/Demo
  const handleSimulateGeofence = () => {
    setHostCoords(propertyCoords);
    setDistanceMeters(40); // 40m away (inside 50m geofence)
    setEtaSeconds(30);
    setInGeofence(true);
    if (!hasDeparted) {
      handleDepart();
    }
  };

  // Reset route
  const handleResetRoute = () => {
    setHostCoords(waypoints[0]);
    setRouteProgressIndex(0);
    setDistanceMeters(1400);
    setEtaSeconds(420);
    setInGeofence(false);
    setHasArrived(false);
  };

  // Distance string: e.g. "1.4 km" or "350 m"
  const formattedDistance = distanceMeters >= 1000 
    ? `${(distanceMeters / 1000).toFixed(1)} km` 
    : `${distanceMeters} m`;

  // ETA string: e.g. "7 min", "4 min", or "Arriving now"
  const formattedEta = hasArrived 
    ? 'Arrived' 
    : etaSeconds <= 45 
      ? 'Arriving now' 
      : `${Math.ceil(etaSeconds / 60)} min`;

  return (
    <div className="roomee-ambient-canvas fixed inset-0 z-50 flex flex-col justify-between overflow-hidden animate-fade-in font-sans">
      {/* ============================================================ */}
      {/* 1. TOP HEADER                                               */}
      {/* ============================================================ */}
      <div className="roomee-glass-nav border-b px-4 py-3 z-30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 -ml-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Return to Host Home"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] shrink-0" />
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight truncate">
                Meet Mohammed at the property
              </h1>
            </div>
            
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 truncate">
              <span className="font-semibold text-slate-700 dark:text-slate-300">1 Bedroom Apartment</span>
              <span>·</span>
              <span className="truncate max-w-[120px] sm:max-w-none">14 Parklands Ave</span>
              <span>·</span>
              <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Live Navigation</span>
            </div>
          </div>
        </div>

        {/* Customer Avatar & Rating */}
        <div className="roomee-glass-card flex items-center gap-2 px-2.5 py-1 rounded-full shrink-0">
          <div className="w-6 h-6 rounded-full bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] font-bold text-[10px] flex items-center justify-center border border-[#14B8A6]/40">
            M
          </div>
          <div className="flex items-center gap-1 text-[11px]">
            <span className="font-bold text-slate-900 dark:text-[#F8FAFC] hidden xs:inline">Mohammed</span>
            <span className="flex items-center text-amber-500 text-[10px] font-bold tabular-nums">
              <Star className="w-2.5 h-2.5 fill-amber-400 inline mr-0.5" />
              4.7
            </span>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. CUSTOMER ARRIVAL TOAST BANNER                            */}
      {/* ============================================================ */}
      {showArrivalToast && (
        <div className="absolute top-16 inset-x-3 z-40 animate-fade-in">
          <div className="bg-[#0F766E]/95 backdrop-blur-md text-white p-3.5 rounded-2xl shadow-xl border border-[#14B8A6] flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider truncate">
                  Arrival Confirmed · Mohammed Notified
                </p>
                <p className="text-[11px] text-emerald-100 font-medium truncate">
                  Customer notification dispatched: &quot;Your host has arrived.&quot;
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowArrivalToast(false)}
              className="text-white/80 hover:text-white p-1 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 3. FULL INTERACTIVE MAP DISPLAY                             */}
      {/* ============================================================ */}
      <div className="relative flex-1 w-full bg-slate-950 overflow-hidden">
        {/* SVG Navigation Map Canvas */}
        <svg
          className="w-full h-full"
          viewBox="0 0 360 440"
          preserveAspectRatio="xMidYMid slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Map Background Grid Pattern */}
            <pattern id="host-map-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#1e293b" strokeWidth="0.8" opacity="0.6" />
            </pattern>

            {/* Glowing route filters */}
            <filter id="host-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            <linearGradient id="hostRouteGradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="50%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>

            {/* Geofence Radial Gradient */}
            <radialGradient id="geofenceGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
              <stop offset="70%" stopColor="#10b981" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Background Map Fill & Streets */}
          <rect width="360" height="440" fill="#090d16" />
          <rect width="360" height="440" fill="url(#host-map-grid)" />

          {/* Road Network Lines (Nairobi Westlands / Parklands) */}
          {/* Waiyaki Way */}
          <path d="M -20 400 L 380 340" stroke="#1e293b" strokeWidth="18" fill="none" />
          <path d="M -20 400 L 380 340" stroke="#334155" strokeWidth="12" fill="none" />
          <text x="180" y="380" fill="#64748b" fontSize="8" fontWeight="bold" letterSpacing="1">
            WAIYAKI WAY
          </text>

          {/* Mpaka Road */}
          <path d="M 40 440 L 90 280 L 160 220" stroke="#334155" strokeWidth="10" fill="none" />
          <text x="35" y="385" fill="#64748b" fontSize="7" fontWeight="bold" transform="rotate(-70 40 385)">
            MPAKA ROAD
          </text>

          {/* Ring Road Parklands */}
          <path d="M 160 220 L 250 160 L 320 120" stroke="#334155" strokeWidth="12" fill="none" />
          <text x="180" y="200" fill="#64748b" fontSize="7" fontWeight="bold">
            RING ROAD PARKLANDS
          </text>

          {/* Parklands Avenue */}
          <path d="M 230 250 L 280 130 L 340 40" stroke="#334155" strokeWidth="10" fill="none" />
          <text x="290" y="110" fill="#64748b" fontSize="7" fontWeight="bold">
            PARKLANDS AVENUE
          </text>

          {/* Secondary streets */}
          <path d="M 90 280 L 20 250" stroke="#1e293b" strokeWidth="5" fill="none" />
          <path d="M 160 220 L 190 320" stroke="#1e293b" strokeWidth="5" fill="none" />
          <path d="M 250 160 L 220 70" stroke="#1e293b" strokeWidth="5" fill="none" />

          {/* Sarit Centre Landmark */}
          <rect x="95" y="240" width="34" height="26" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <text x="112" y="255" fill="#94a3b8" fontSize="6" fontWeight="bold" textAnchor="middle">
            SARIT
          </text>

          {/* ============================================================ */}
          {/* PROPERTY GEOFENCE (50m Radius)                               */}
          {/* ============================================================ */}
          <circle
            cx={propertyCoords.x}
            cy={propertyCoords.y}
            r="44"
            fill="url(#geofenceGradient)"
            stroke={inGeofence ? '#22c55e' : '#10b981'}
            strokeWidth="1.5"
            strokeDasharray="4 3"
            className={inGeofence ? 'animate-pulse' : ''}
          />
          <text
            x={propertyCoords.x}
            y={propertyCoords.y - 48}
            fill="#10b981"
            fontSize="7"
            fontWeight="bold"
            textAnchor="middle"
            letterSpacing="0.5"
          >
            50m GEOFENCE BOUNDARY
          </text>

          {/* ============================================================ */}
          {/* RECOMMENDED ROUTE POLYLINE                                  */}
          {/* ============================================================ */}
          {/* Background route glow */}
          <polyline
            points={waypoints.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="#10b981"
            strokeWidth="10"
            strokeOpacity="0.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#host-glow)"
          />

          {/* Route path */}
          <polyline
            points={waypoints.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="url(#hostRouteGradient)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="8 4"
            className="animate-pulse"
          />

          {/* Intermediate Waypoint Dots */}
          {waypoints.slice(1, -1).map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="3"
              fill="#06b6d4"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          ))}

          {/* ============================================================ */}
          {/* PROPERTY DESTINATION PIN                                     */}
          {/* ============================================================ */}
          <g transform={`translate(${propertyCoords.x}, ${propertyCoords.y})`}>
            {/* Pulsing ring */}
            <circle r="18" fill="#10b981" fillOpacity="0.2" className="animate-ping" />
            <circle r="14" fill="#0f172a" stroke="#22c55e" strokeWidth="2.5" />
            
            {/* Building Icon inside destination */}
            <g transform="translate(-7, -7)">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
            </g>

            {/* Destination Tag */}
            <rect x="18" y="-14" width="105" height="28" rx="6" fill="#0f172a" stroke="#22c55e" strokeWidth="1.2" />
            <text x="24" y="-3" fill="#ffffff" fontSize="8" fontWeight="bold">
              1 Bedroom Apt
            </text>
            <text x="24" y="8" fill="#94a3b8" fontSize="6.5">
              14 Parklands Ave
            </text>
          </g>

          {/* ============================================================ */}
          {/* HOST CURRENT LOCATION MARKER (James K.)                      */}
          {/* ============================================================ */}
          <g transform={`translate(${hostCoords.x}, ${hostCoords.y})`}>
            {/* Radar wave */}
            <circle r="22" fill="#0284c7" fillOpacity="0.15" className="animate-ping" />
            <circle r="16" fill="#0284c7" fillOpacity="0.3" />
            
            {/* Host pin base */}
            <circle r="13" fill="#0284c7" stroke="#ffffff" strokeWidth="2.5" className="shadow-lg" />

            {/* Navigation arrow or Host icon */}
            <g transform="translate(-5, -5)">
              <Navigation className="w-2.5 h-2.5 text-white fill-white transform rotate-45" />
            </g>

            {/* Host Callout Label */}
            <rect x="-45" y="-32" width="90" height="18" rx="5" fill="#0284c7" stroke="#38bdf8" strokeWidth="1" />
            <text x="0" y="-20" fill="#ffffff" fontSize="7.5" fontWeight="bold" textAnchor="middle">
              You (James K.)
            </text>
          </g>
        </svg>

        {/* Turn-by-Turn GPS Banner Overlay */}
        <div className="absolute top-3 inset-x-3 z-20 pointer-events-auto">
          <div className="bg-[#0B1220]/85 backdrop-blur-md border border-white/15 p-3 rounded-2xl shadow-xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E]/30 text-[#14B8A6] border border-[#14B8A6]/40 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5 transform -rotate-45" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {hasArrived 
                    ? 'You have arrived at 14 Parklands Avenue' 
                    : inGeofence 
                      ? 'Within 50m of destination. Park by main entrance.' 
                      : 'Follow Ring Road Parklands toward Avenue'}
                </p>
                <p className="text-[11px] text-slate-300 flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <span className="text-[#14B8A6] font-bold">{formattedDistance}</span>
                  <span>·</span>
                  <span>{formattedEta} remaining</span>
                  <span>·</span>
                  <span className="text-sky-400 hidden sm:inline">GPS signal strong</span>
                </p>
              </div>
            </div>

            <button
              onClick={handleSimulateGeofence}
              className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] font-bold rounded-xl border border-white/15 shrink-0 cursor-pointer transition-colors"
              title="Test reaching geofence immediately"
            >
              Skip to 40m
            </button>
          </div>
        </div>

        {/* Map Control Floating Buttons (Right) */}
        <div className="absolute right-3 bottom-4 z-20 flex flex-col gap-2">
          <button
            onClick={() => setHostCoords(propertyCoords)}
            className="w-9 h-9 rounded-xl bg-[#0B1220]/85 backdrop-blur-md border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors"
            title="Focus Property"
          >
            <Building className="w-4 h-4 text-[#14B8A6]" />
          </button>
          <button
            onClick={() => setHostCoords(waypoints[0])}
            className="w-9 h-9 rounded-xl bg-[#0B1220]/85 backdrop-blur-md border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors"
            title="Focus Host"
          >
            <Crosshair className="w-4 h-4 text-sky-400" />
          </button>
          <button
            onClick={handleResetRoute}
            className="w-9 h-9 rounded-xl bg-[#0B1220]/85 backdrop-blur-md border border-white/15 text-slate-300 hover:text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors"
            title="Reset Simulation"
          >
            <RotateCcw className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Geofence Active Alert Indicator */}
        {inGeofence && !hasArrived && (
          <div className="absolute bottom-3 inset-x-4 z-20 animate-fade-in">
            <div className="bg-[#0F766E]/95 backdrop-blur-md text-white font-bold px-3 py-2 rounded-xl shadow-lg border border-[#14B8A6] text-xs flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-[#14B8A6]" />
              <span>You have entered the 50m Property Geofence!</span>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* 4. BOTTOM SHEET: PROPERTY INFO, ACTIONS & PRIMARY STATUS     */}
      {/* ============================================================ */}
      <div className="roomee-glass-modal rounded-t-3xl shadow-2xl p-4 sm:p-5 z-30 border-t">
        <div className="w-10 h-1 bg-slate-300 dark:bg-white/20 rounded-full mx-auto mb-3" />

        {/* PROPERTY CARD & TRAVEL METRICS */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 shrink-0">
              <img
                src={viewingRecord.propertyImage || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                alt="1 Bedroom Apartment"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2 py-0.5 rounded-md">
                  Destination
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8]">
                  Unit 3B
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] truncate mt-0.5">
                1 Bedroom Apartment
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                14 Parklands Avenue, Nairobi
              </p>
            </div>
          </div>

          {/* Distance & ETA Badges */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="roomee-glass-card px-3 py-1.5 rounded-xl text-center flex-1 sm:flex-none">
              <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 dark:text-[#94A3B8] block">
                Distance
              </span>
              <span className="text-sm font-bold font-mono text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {formattedDistance}
              </span>
            </div>

            <div className="bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border border-[#14B8A6]/40 px-3 py-1.5 rounded-xl text-center flex-1 sm:flex-none">
              <span className="text-[9px] uppercase tracking-wider font-bold text-[#0F766E] dark:text-[#14B8A6] block">
                ETA
              </span>
              <span className="text-sm font-bold font-mono text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                {formattedEta}
              </span>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* 5. ACTIONS: Navigate | Chat Customer | Call Customer         */}
        {/* ============================================================ */}
        <div className="grid grid-cols-3 gap-2.5 mb-4">
          <button
            onClick={() => setActiveModal('navigate')}
            className="roomee-glass-card flex flex-col items-center justify-center gap-1 py-2.5 px-1 hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl text-slate-700 dark:text-slate-200 transition-colors font-bold text-xs cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Navigation className="w-4 h-4" />
            </div>
            <span>Navigate</span>
          </button>

          <button
            onClick={() => setActiveModal('chat')}
            className="roomee-glass-card relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl text-slate-700 dark:text-slate-200 transition-colors font-bold text-xs cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-[#0F766E]/15 dark:bg-[#14B8A6]/20 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <span>Chat Customer</span>
          </button>

          <button
            onClick={() => {
              setActiveModal('call');
              setCallActive(true);
            }}
            className="roomee-glass-card flex flex-col items-center justify-center gap-1 py-2.5 px-1 hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl text-slate-700 dark:text-slate-200 transition-colors font-bold text-xs cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Phone className="w-4 h-4" />
            </div>
            <span>Call Customer</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* 6. PRIMARY STATUS & GEOFENCE ACTIONS                         */}
        {/* ============================================================ */}
        {hasArrived ? (
          <div className="space-y-2">
            <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-500/30 rounded-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#0F766E] text-white flex items-center justify-center font-bold shrink-0">
                  ✓
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block truncate">
                    HOST AT PROPERTY · WAITING
                  </span>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-300 block truncate">
                    Arrival recorded. Mohammed notified.
                  </span>
                </div>
              </div>

              <span className="text-[10px] font-mono text-emerald-800 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-900/50 px-2 py-0.5 rounded-md font-bold tabular-nums shrink-0">
                {viewingRecord.hostArrivedAt ? new Date(viewingRecord.hostArrivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
              </span>
            </div>

            <button
              onClick={() => setShowHostWaitingScreen(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm tracking-wide shadow-lg shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span>WAITING FOR MOHAMMED · ENTER CODE</span>
            </button>
          </div>
        ) : inGeofence ? (
          <div className="space-y-2 animate-fade-in">
            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6]">
              <span className="flex items-center gap-1 tabular-nums">
                <Radio className="w-3.5 h-3.5" />
                Property Geofence Detected ({formattedDistance})
              </span>
              <span className="text-slate-500 dark:text-[#94A3B8]">Tap to confirm arrival</span>
            </div>

            <button
              onClick={handleConfirmArrival}
              className="w-full py-4 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-base tracking-widest shadow-xl shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors border border-[#14B8A6]"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              <span>I&apos;VE ARRIVED</span>
            </button>
          </div>
        ) : !hasDeparted ? (
          <div className="space-y-1.5">
            <button
              onClick={handleDepart}
              className="w-full py-4 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-base tracking-wider shadow-xl shadow-[#0F766E]/30 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Navigation className="w-5 h-5 transform rotate-45" />
              <span>ON MY WAY</span>
            </button>
            <p className="text-center text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Sets host status to <strong className="text-slate-700 dark:text-slate-200">EN_ROUTE</strong> &amp; viewing status to <strong className="text-slate-700 dark:text-slate-200">HOST_EN_ROUTE</strong>
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#115E59] text-white font-bold text-sm flex items-center justify-between shadow-md border border-[#14B8A6]/30">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
                <span className="tracking-wide uppercase text-xs">
                  HOST STATUS: EN_ROUTE
                </span>
              </div>
              <span className="text-[11px] text-[#14B8A6] font-mono font-bold tabular-nums">
                {formattedDistance} · {formattedEta}
              </span>
            </div>

            <button
              onClick={handleSimulateGeofence}
              className="roomee-glass-card w-full py-2.5 px-3 rounded-xl hover:bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6] font-bold text-xs border-[#14B8A6]/40 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Simulate Reaching Geofence (Trigger &quot;I&apos;VE ARRIVED&quot;)</span>
            </button>
          </div>
        )}

        {/* Host Cancellation Option */}
        <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 mt-2">
          <button
            onClick={() => setShowCancellationModal(true)}
            className="roomee-glass-card w-full py-2 px-3 rounded-xl hover:bg-rose-50/70 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 font-bold text-xs hover:border-rose-300 dark:hover:border-rose-500/40 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
            <span>Cancel Viewing Assignment (Host with Reason)</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: NAVIGATE (TURN-BY-TURN & EXTERNAL MAPS)             */}
      {/* ============================================================ */}
      {activeModal === 'navigate' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-md rounded-3xl overflow-hidden shadow-2xl animate-slide-up">
            <div className="p-4 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <Navigation className="w-5 h-5 text-[#14B8A6]" />
                <h3 className="font-bold text-sm">
                  Turn-by-Turn Route Guidance
                </h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="text-slate-300 hover:text-white p-1.5 rounded-xl hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="p-3 bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border border-[#14B8A6]/40 rounded-2xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 font-bold">
                  1
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Depart via Mpaka Road
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                    Head North toward Westlands Roundabout (350 m)
                  </p>
                </div>
              </div>

              <div className="roomee-glass-card p-3 rounded-2xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-800 dark:bg-white/15 text-white flex items-center justify-center shrink-0 font-bold">
                  2
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Turn Right onto Ring Road Parklands
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                    Continue past Sarit Centre intersection (650 m)
                  </p>
                </div>
              </div>

              <div className="roomee-glass-card p-3 rounded-2xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-800 dark:bg-white/15 text-white flex items-center justify-center shrink-0 font-bold">
                  3
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Arrive at 14 Parklands Avenue
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                    Destination on left. Look for Sunrise Heights barrier (400 m)
                  </p>
                </div>
              </div>

              <a
                href="https://www.google.com/maps/dir/?api=1&destination=-1.2618,36.8045"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
              >
                <ExternalLink className="w-4 h-4 text-[#14B8A6]" />
                <span>Open in Google Maps / Waze</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: LIVE P2P CHAT CUSTOMER + WHATSAPP                   */}
      {/* ============================================================ */}
      {activeModal === 'chat' && (
        <ViewingP2PChatModal
          peerUserId={viewingRecord.userId || 'user_mohammed'}
          peerName={viewingRecord.userName || 'Mohammed Kamau'}
          peerRole="hunter"
          peerRoleLabel="Hunter"
          peerPhone={viewingRecord.userPhone || '+254712345678'}
          statusSubline={`Host navigation · ${viewingRecord.propertyTitle}`}
          propertyId={viewingRecord.propertyId}
          propertyTitle={viewingRecord.propertyTitle}
          propertyAddress={viewingRecord.propertyAddress}
          rentMonthly={viewingRecord.rentMonthly}
          quickReplies={[
            "I'm on my way now! ETA is a few minutes.",
            "I've just arrived by the main gate.",
            'Please have your 4-digit viewing code ready!',
          ]}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 3: CALL CUSTOMER (VOIP SIMULATION)                     */}
      {/* ============================================================ */}
      {activeModal === 'call' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-xs bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] rounded-3xl p-6 shadow-2xl border border-[#14B8A6]/30 text-center flex flex-col items-center">
            <div className="relative w-20 h-20 rounded-full bg-white/10 border-2 border-[#14B8A6] flex items-center justify-center mb-3 shadow-xl">
              <span className="text-2xl font-bold text-white">M</span>
              <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[#0B1220]" />
            </div>

            <h4 className="text-base font-bold text-white">
              Mohammed
            </h4>
            <p className="text-xs text-slate-300 mt-0.5 font-mono">
              +254 712 345 678 (Encrypted)
            </p>

            <div className="my-4 px-3 py-1 rounded-full bg-white/10 text-[#14B8A6] border border-[#14B8A6]/30 text-xs font-mono font-bold tabular-nums">
              {Math.floor(callDuration / 60)}:{(callDuration % 60).toString().padStart(2, '0')} · Connected
            </div>

            <p className="text-[11px] text-slate-400 mb-6">
              Roomee masked proxy active. Your personal phone number is protected.
            </p>

            <div className="flex items-center justify-center gap-4 w-full">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className={`p-3.5 rounded-full border cursor-pointer transition-colors ${
                  isMuted 
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500' 
                    : 'bg-white/10 text-slate-200 border-white/20 hover:bg-white/20'
                }`}
                title="Mute"
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <button
                onClick={() => {
                  setCallActive(false);
                  setActiveModal(null);
                }}
                className="p-4 rounded-full bg-[#DC2626] hover:bg-red-700 text-white cursor-pointer shadow-lg shadow-red-600/30 transition-colors"
                title="End Call"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* HOST WAITING SCREEN: "Waiting for Mohammed"                  */}
      {/* ============================================================ */}
      {showHostWaitingScreen && (
        <HostWaitingScreen
          requestId={requestId}
          onClose={() => setShowHostWaitingScreen(false)}
          onViewingStarted={() => {
            setShowHostWaitingScreen(false);
            if (onViewingCompleted) onViewingCompleted();
          }}
        />
      )}

      {/* ============================================================ */}
      {/* VIEWING CODE VERIFICATION MODAL                             */}
      {/* ============================================================ */}
      {showVerificationModal && (
        <ViewingVerificationModal
          property={MOCK_PROPERTIES[0]}
          caretaker={CARETAKERS[1]}
          viewingRequest={viewingRecord}
          initialRole="host"
          onVerificationSuccess={() => {
            setShowVerificationModal(false);
            if (onViewingCompleted) onViewingCompleted();
          }}
          onClose={() => setShowVerificationModal(false)}
        />
      )}

      {/* Host Cancellation Modal with 6 reasons */}
      {showCancellationModal && (
        <HostCancellationModal
          viewingId={viewingRecord.id}
          propertyTitle={viewingRecord.propertyTitle}
          hostId="host_james"
          hostName={viewingRecord.hostName || 'James K.'}
          customerName={viewingRecord.userName || 'Mohammed'}
          currentWorkflowState={viewingRecord.status}
          onClose={() => setShowCancellationModal(false)}
          onSuccess={(result) => {
            setShowCancellationModal(false);
            if (onClose) onClose();
          }}
        />
      )}
    </div>
  );
};

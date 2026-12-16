import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Compass,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  MapPin,
  Ruler,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Eye,
  Lock,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { Panorama360Canvas, PanoramaHotspot } from './Panorama360Canvas.tsx';

interface VirtualTour360ModalProps {
  property: Property;
  onClose: () => void;
  onBookViewing?: (property: Property) => void;
  onOpenDetails?: (property: Property) => void;
}

interface EmbeddedVirtualTour360Props {
  property: Property;
  onExpandFullTour?: () => void;
}

interface TourRoom {
  id: string;
  name: string;
  subtitle: string;
  dimensionsLabel: string;
  areaSqm: number;
  ceilingHeightLabel: string;
  orientationLabel: string;
  imageUrl: string;
  fallbackUrl: string;
  initialYaw: number;
  hotspots: PanoramaHotspot[];
}

const PANORAMA_ASSETS = {
  living: '/src/assets/images/pano_living_lounge_1795663200303.jpg',
  kitchen: '/src/assets/images/pano_kitchen_suite_1795663200832.jpg',
  bedroom: '/src/assets/images/pano_bedroom_suite_1795663201712.jpg',
  balcony: '/src/assets/images/pano_balcony_terrace_1795663201942.jpg',
};

function normalizeYaw(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function getCompassHeading(yawDeg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(normalizeYaw(yawDeg) / 45) % 8;
  return dirs[index];
}

function buildPropertyTourRooms(property: Property): TourRoom[] {
  const isStudioOrBedsitter = property.bedrooms === 0;
  const totalSqm = Math.max(24, Math.round((property.sqft || (property.bedrooms === 0 ? 340 : 680)) * 0.0929));
  const livingSqm = Math.max(12, Math.round(totalSqm * (isStudioOrBedsitter ? 0.52 : 0.36)));
  const kitchenSqm = Math.max(6, Math.round(totalSqm * 0.16));
  const bedroomSqm = Math.max(10, Math.round(totalSqm * 0.28));
  const balconySqm = Math.max(4, Math.round(totalSqm * 0.12));

  const dimText = (sqm: number, ratio = 1.32) => {
    const w = Math.sqrt(sqm / ratio);
    const l = w * ratio;
    return `${l.toFixed(1)}m × ${w.toFixed(1)}m`;
  };

  const amenitiesLower = (property.amenities || []).join(' ').toLowerCase();
  const hasBorehole = amenitiesLower.includes('water') || amenitiesLower.includes('borehole');
  const hasWifi = amenitiesLower.includes('wi-fi') || amenitiesLower.includes('wifi');

  return [
    {
      id: 'living',
      name: isStudioOrBedsitter ? 'Main Living Suite' : 'Living Lounge',
      subtitle: `${property.neighborhood} daylight orientation`,
      dimensionsLabel: dimText(livingSqm, 1.35),
      areaSqm: livingSqm,
      ceilingHeightLabel: '2.85m Ceiling',
      orientationLabel: 'East-South Daylight',
      imageUrl: PANORAMA_ASSETS.living,
      fallbackUrl: PANORAMA_ASSETS.living,
      initialYaw: 28,
      hotspots: [
        {
          id: 'hs_living_win',
          yawDeg: 36,
          pitchDeg: 4,
          type: 'info',
          label: 'Daylight Casement Windows',
          detailTitle: 'Cross-Ventilated Natural Lighting',
          detailBody:
            'Full-width acoustic aluminum casement bay letting in natural light with double curtain rails installed.',
        },
        {
          id: 'hs_living_kitchen',
          yawDeg: 145,
          pitchDeg: -2,
          type: 'nav',
          label: 'Walk to Kitchenette',
          targetRoomId: 'kitchen',
        },
        {
          id: 'hs_living_fibre',
          yawDeg: 278,
          pitchDeg: -4,
          type: 'info',
          label: hasWifi ? 'Fibre Drop & Sockets' : 'Prepaid KPLC Point',
          detailTitle: hasWifi ? 'Dual ISP Fibre Ready' : 'Dedicated KPLC Sub-Meter',
          detailBody: hasWifi
            ? 'Safaricom Home Fibre and Zuku wall termination box wired neatly beside TV console sockets.'
            : 'Prepaid individual KPLC token display panel positioned beside entryway switchboard.',
        },
      ],
    },
    {
      id: 'kitchen',
      name: 'Kitchenette & Dining',
      subtitle: 'Stone worktops & extractor',
      dimensionsLabel: dimText(kitchenSqm, 1.4),
      areaSqm: kitchenSqm,
      ceilingHeightLabel: '2.80m Ceiling',
      orientationLabel: 'Interior Pantry Wing',
      imageUrl: PANORAMA_ASSETS.kitchen,
      fallbackUrl: PANORAMA_ASSETS.kitchen,
      initialYaw: 52,
      hotspots: [
        {
          id: 'hs_kit_water',
          yawDeg: 62,
          pitchDeg: 2,
          type: 'info',
          label: hasBorehole ? '24/7 Borehole Supply' : 'Pressurized Kitchen Line',
          detailTitle: 'Verified Water Pressure & Reserve',
          detailBody:
            'Hot & cold mixer tap pressure-tested with dedicated rooftop borehole reserve tanks.',
        },
        {
          id: 'hs_kit_bed',
          yawDeg: 215,
          pitchDeg: 0,
          type: 'nav',
          label: isStudioOrBedsitter ? 'Go to Sleeping Zone' : 'Enter Bedroom Suite',
          targetRoomId: 'bedroom',
        },
      ],
    },
    {
      id: 'bedroom',
      name: isStudioOrBedsitter ? 'Sleeping Bay' : 'Bedroom Suite',
      subtitle: 'Built-in wardrobes & acoustic seal',
      dimensionsLabel: dimText(bedroomSqm, 1.24),
      areaSqm: bedroomSqm,
      ceilingHeightLabel: '2.85m Ceiling',
      orientationLabel: 'Quiet Wing Exposure',
      imageUrl: PANORAMA_ASSETS.bedroom,
      fallbackUrl: PANORAMA_ASSETS.bedroom,
      initialYaw: 95,
      hotspots: [
        {
          id: 'hs_bed_storage',
          yawDeg: 105,
          pitchDeg: 3,
          type: 'info',
          label: 'Full-Height Wardrobes',
          detailTitle: 'Built-In Timber Storage',
          detailBody:
            'Floor-to-ceiling ash cabinetry with lockable compartment drawers and overhead luggage shelf.',
        },
        {
          id: 'hs_bed_balcony',
          yawDeg: 285,
          pitchDeg: 1,
          type: 'nav',
          label: 'Step Out to Balcony',
          targetRoomId: 'balcony',
        },
      ],
    },
    {
      id: 'balcony',
      name: 'Balcony & Outlook',
      subtitle: `${property.neighborhood}, ${property.city}`,
      dimensionsLabel: dimText(balconySqm, 2.1),
      areaSqm: balconySqm,
      ceilingHeightLabel: 'Covered Deck',
      orientationLabel: `${property.neighborhood} Skyline`,
      imageUrl: PANORAMA_ASSETS.balcony,
      fallbackUrl: PANORAMA_ASSETS.balcony,
      initialYaw: 175,
      hotspots: [
        {
          id: 'hs_bal_sec',
          yawDeg: 184,
          pitchDeg: -6,
          type: 'info',
          label: 'Compound & Lock Access',
          detailTitle: `Verified Gate Security (${property.smartLockId || 'SMART-LOCK'})`,
          detailBody:
            '24/7 guarded compound with CCTV perimeter monitoring and biometric main lobby access.',
        },
        {
          id: 'hs_bal_back',
          yawDeg: 22,
          pitchDeg: 2,
          type: 'nav',
          label: 'Return to Living Lounge',
          targetRoomId: 'living',
        },
      ],
    },
  ];
}

// Compact SVG directional wedge showing 360 camera orientation inside the room footprint
const SpatialCompassWedge: React.FC<{ yawDeg: number; fovDeg: number }> = ({ yawDeg, fovDeg }) => {
  const half = fovDeg / 2;
  const startRad = ((yawDeg - 90 - half) * Math.PI) / 180;
  const endRad = ((yawDeg - 90 + half) * Math.PI) / 180;
  const cx = 24;
  const cy = 24;
  const r = 18;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = fovDeg > 180 ? 1 : 0;

  return (
    <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0" aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="40"
        height="40"
        rx="8"
        fill="#0F172A"
        stroke="#334155"
        strokeWidth="1.25"
      />
      <path
        d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
        fill="rgba(20, 184, 166, 0.34)"
        stroke="#14B8A6"
        strokeWidth="1.25"
      />
      <circle cx={cx} cy={cy} r="3" fill="#2DD4BF" />
    </svg>
  );
};

// Lightweight embedded 360 viewer for PropertyDetailSheet's media switcher tab
export const EmbeddedVirtualTour360: React.FC<EmbeddedVirtualTour360Props> = ({
  property,
  onExpandFullTour,
}) => {
  const rooms = useMemo(() => buildPropertyTourRooms(property), [property]);
  const [activeRoomId, setActiveRoomId] = useState<string>('living');
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];

  const [yaw, setYaw] = useState<number>(activeRoom.initialYaw);
  const [fov, setFov] = useState<number>(76);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [resetCounter, setResetCounter] = useState<number>(0);
  const [selectedHotspot, setSelectedHotspot] = useState<PanoramaHotspot | null>(null);
  const targetLookRef = useRef<{ yawDeg: number; pitchDeg: number } | null>(null);

  const handleRoomSwitch = (roomId: string) => {
    const next = rooms.find((r) => r.id === roomId);
    if (!next) return;
    setActiveRoomId(next.id);
    setYaw(next.initialYaw);
    setSelectedHotspot(null);
  };

  return (
    <div className="relative w-full h-full bg-slate-950 select-none">
      <Panorama360Canvas
        imageUrl={activeRoom.imageUrl}
        fallbackUrl={activeRoom.fallbackUrl}
        roomKey={activeRoom.id}
        initialYaw={activeRoom.initialYaw}
        fov={fov}
        autoRotate={autoRotate}
        hotspots={activeRoom.hotspots}
        selectedHotspotId={selectedHotspot?.id}
        onCameraChange={(nextYaw) => setYaw(nextYaw)}
        onFovChange={(nextFov) => setFov(nextFov)}
        onUserInteract={() => setAutoRotate(false)}
        onHotspotClick={(hs) => {
          if (hs.type === 'nav' && hs.targetRoomId) {
            handleRoomSwitch(hs.targetRoomId);
          } else {
            setAutoRotate(false);
            targetLookRef.current = { yawDeg: hs.yawDeg, pitchDeg: hs.pitchDeg };
            setSelectedHotspot((prev) => (prev?.id === hs.id ? null : hs));
          }
        }}
        resetTrigger={resetCounter}
        targetLookRef={targetLookRef}
      />

      {/* Top Room Spatial Spec Strip (No backdrop-blur over WebGL) */}
      <div className="absolute bottom-14 left-3 z-20 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-[11px] text-slate-200 flex items-center gap-2 pointer-events-none">
        <Ruler className="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span className="font-semibold text-white">{activeRoom.name}</span>
        <span className="text-slate-500">·</span>
        <span className="font-mono tabular-nums text-teal-300">
          {activeRoom.dimensionsLabel} ({activeRoom.areaSqm} m²)
        </span>
      </div>

      {/* Expand Fullscreen Tour Button */}
      {onExpandFullTour && (
        <button
          type="button"
          onClick={onExpandFullTour}
          className="absolute bottom-14 right-3 z-20 px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-md border border-teal-400/50 cursor-pointer whitespace-nowrap"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Full 360° Tour</span>
        </button>
      )}

      {/* Selected Hotspot Info Box */}
      {selectedHotspot && (
        <div className="absolute top-16 inset-x-3 z-30 p-3 rounded-xl bg-slate-950/95 border border-teal-500/60 text-xs text-slate-200 shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-semibold text-teal-300">{selectedHotspot.detailTitle || selectedHotspot.label}</span>
            <button
              type="button"
              onClick={() => setSelectedHotspot(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close hotspot info"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] leading-relaxed">{selectedHotspot.detailBody}</p>
        </div>
      )}

      {/* Compact Bottom Room Bar */}
      <div className="absolute bottom-2 inset-x-3 z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {rooms.map((rm) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => handleRoomSwitch(rm.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                rm.id === activeRoom.id
                  ? 'bg-teal-700 border-teal-400 text-white'
                  : 'bg-slate-950/90 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {rm.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0 bg-slate-950/90 border border-slate-700 rounded-lg px-1.5 py-0.5 text-[10px] font-mono tabular-nums text-slate-300">
          <span>{getCompassHeading(yaw)} {Math.round(yaw)}°</span>
          <button
            type="button"
            onClick={() => setResetCounter((c) => c + 1)}
            className="p-1 hover:text-white cursor-pointer"
            title="Reset angle"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((a) => !a)}
            className="p-1 hover:text-teal-300 cursor-pointer"
            title={autoRotate ? 'Pause auto-orbit' : 'Auto-orbit'}
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </div>
  );
};

export const VirtualTour360Modal: React.FC<VirtualTour360ModalProps> = ({
  property,
  onClose,
  onBookViewing,
  onOpenDetails,
}) => {
  const rooms = useMemo(() => buildPropertyTourRooms(property), [property]);
  const [activeRoomId, setActiveRoomId] = useState<string>('living');
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];

  const [yaw, setYaw] = useState<number>(activeRoom.initialYaw);
  const [fov, setFov] = useState<number>(75);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedHotspot, setSelectedHotspot] = useState<PanoramaHotspot | null>(null);
  const [resetCounter, setResetCounter] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const targetLookRef = useRef<{ yawDeg: number; pitchDeg: number } | null>(null);

  const isReservedOrOccupied =
    property.status === 'reserved' ||
    property.status === 'occupied' ||
    property.availability_status === 'RESERVED' ||
    property.availability_status === 'OCCUPIED';

  const switchRoom = useCallback(
    (roomId: string) => {
      const target = rooms.find((r) => r.id === roomId);
      if (!target) return;
      setActiveRoomId(target.id);
      setYaw(target.initialYaw);
      setSelectedHotspot(null);
    },
    [rooms]
  );

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  // Keyboard shortcuts: Escape closes, H toggles bottom dock, R resets view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key.toLowerCase() === 'h') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.key.toLowerCase() === 'r') {
        setFov(75);
        setResetCounter((c) => c + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalSqm = useMemo(
    () => Math.max(24, Math.round((property.sqft || (property.bedrooms === 0 ? 340 : 680)) * 0.0929)),
    [property.sqft, property.bedrooms]
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`360-degree virtual tour of ${property.title}`}
    >
      <div
        ref={stageRef}
        className="w-full max-w-6xl bg-slate-950 text-white rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col h-[92vh] max-h-[860px]"
      >
        {/* Top Bar: Clean 3-zone property title, spatial summary, and close action */}
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-white truncate">
              {property.title} · {property.unitNumber}
            </h3>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>
                {property.neighborhood}, {property.city}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-semibold tabular-nums">
                KSh {property.rentMonthly.toLocaleString()}/mo
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-slate-300">
                {totalSqm} m² ({property.sqft || Math.round(totalSqm * 10.76)} sq ft)
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Toggle fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              aria-label="Close 360 tour"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Central 3D WebGL 360-Degree Viewport (100% Unobstructed Center) */}
        <div className="relative flex-1 min-h-[340px] bg-slate-950 overflow-hidden">
          <Panorama360Canvas
            imageUrl={activeRoom.imageUrl}
            fallbackUrl={activeRoom.fallbackUrl}
            roomKey={activeRoom.id}
            initialYaw={activeRoom.initialYaw}
            fov={fov}
            autoRotate={autoRotate}
            hotspots={activeRoom.hotspots}
            selectedHotspotId={selectedHotspot?.id}
            onCameraChange={(nextYaw) => setYaw(nextYaw)}
            onFovChange={(nextFov) => setFov(nextFov)}
            onUserInteract={() => setAutoRotate(false)}
            onHotspotClick={(hs) => {
              if (hs.type === 'nav' && hs.targetRoomId) {
                switchRoom(hs.targetRoomId);
              } else {
                setAutoRotate(false);
                targetLookRef.current = { yawDeg: hs.yawDeg, pitchDeg: hs.pitchDeg };
                setSelectedHotspot((prev) => (prev?.id === hs.id ? null : hs));
              }
            }}
            resetTrigger={resetCounter}
            targetLookRef={targetLookRef}
          />

          {/* Top-Left Compact Room Spatial HUD (Zero backdrop-blur over WebGL canvas) */}
          <div className="absolute top-3 left-3 z-20 flex items-center gap-2.5 bg-slate-950/90 border border-slate-800 rounded-2xl p-2 pr-3.5 pointer-events-none">
            <SpatialCompassWedge yawDeg={yaw} fovDeg={fov} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Compass className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span className="truncate">{activeRoom.name}</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[11px] text-teal-300 tabular-nums">
                  {getCompassHeading(yaw)} {Math.round(yaw)}°
                </span>
              </div>
              {showDimensions && (
                <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5 tabular-nums">
                  <span>{activeRoom.dimensionsLabel}</span>
                  <span className="text-slate-500">·</span>
                  <span>{activeRoom.areaSqm} m²</span>
                  <span className="text-slate-500 hidden sm:inline">·</span>
                  <span className="hidden sm:inline">{activeRoom.ceilingHeightLabel}</span>
                </div>
              )}
            </div>
          </div>

          {/* Selected Spatial Feature Info Card */}
          {selectedHotspot && selectedHotspot.type === 'info' && (
            <div className="absolute top-20 left-3 sm:left-4 z-30 max-w-xs p-3.5 rounded-2xl bg-slate-950/95 border border-teal-500/60 shadow-2xl space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-teal-300">
                  {selectedHotspot.detailTitle || selectedHotspot.label}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedHotspot(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Dismiss detail"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {selectedHotspot.detailBody}
              </p>
            </div>
          )}

          {/* Collapsible Bottom Control Dock (Cinema / Zen Toggle) */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl flex flex-col items-center">
            <button
              type="button"
              onClick={() => setControlsCollapsed((prev) => !prev)}
              className="mb-1.5 px-3 py-1 rounded-t-xl rounded-b-lg bg-slate-950/92 hover:bg-slate-900 border border-slate-700 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap"
            >
              {controlsCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-teal-400" />
                  <span>Show Controls (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-teal-400" />
                  <span>Hide Controls (H)</span>
                </>
              )}
            </button>

            {!controlsCollapsed && (
              <div className="w-full bg-slate-950/92 border border-slate-800 rounded-2xl p-2.5 sm:p-3 shadow-2xl space-y-2.5">
                {/* Row 1: Room Switcher & Camera Controls */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {rooms.map((room) => {
                      const isSelected = room.id === activeRoom.id;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => switchRoom(room.id)}
                          className={`flex items-center gap-2 p-1.5 pr-3 rounded-xl border text-left transition-colors shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-teal-950 border-teal-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <img
                            src={room.imageUrl}
                            alt={room.name}
                            onError={(e) => {
                              e.currentTarget.src = room.fallbackUrl;
                            }}
                            className="w-10 h-8 rounded-lg object-cover shrink-0 bg-slate-800"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold block leading-tight whitespace-nowrap">
                              {room.name}
                            </span>
                            <span className="text-[10px] text-slate-400 block leading-tight tabular-nums whitespace-nowrap">
                              {room.dimensionsLabel} · {room.areaSqm} m²
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Camera Controls */}
                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl shrink-0 self-start lg:self-auto">
                    <button
                      type="button"
                      onClick={() => setAutoRotate((prev) => !prev)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        autoRotate
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{autoRotate ? 'Orbit On' : 'Orbit'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowDimensions((d) => !d)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        showDimensions
                          ? 'bg-slate-800 text-teal-300 border border-teal-500/40'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                      title="Toggle room dimensions"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Dimensions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFov((f) => Math.max(45, f - 10))}
                      className="w-8 h-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-200 cursor-pointer"
                      title="Zoom in"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 px-1">
                      {Math.round(fov)}°
                    </span>
                    <button
                      type="button"
                      onClick={() => setFov((f) => Math.min(95, f + 10))}
                      className="w-8 h-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-200 cursor-pointer"
                      title="Zoom out"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFov(75);
                        setResetCounter((c) => c + 1);
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-200 cursor-pointer"
                      title="Reset camera angle (R)"
                      aria-label="Reset camera angle"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Row 2: Property Spatial Summary & Direct Viewing Action */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    {property.isVerified && (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Vacant Space
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span>
                      {property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bed`} · {property.bathrooms} Bath · Drag to look 360°
                    </span>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {onOpenDetails && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDetails(property);
                        }}
                        className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Full Details
                      </button>
                    )}
                    {onBookViewing && (
                      isReservedOrOccupied ? (
                        <span className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5" />
                          Currently Reserved
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onBookViewing(property);
                          }}
                          className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Request In-Person Viewing</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

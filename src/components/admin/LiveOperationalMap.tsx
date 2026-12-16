import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  APILoadingStatus,
  ColorScheme,
} from '@vis.gl/react-google-maps';
import {
  LiveMarketplaceCase,
  LiveOnlineHost,
  LiveMarketplaceStatus,
} from '../../data/liveMarketplaceDb.ts';
import {
  Navigation,
  Clock,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Lock,
  KeyRound,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Globe,
} from 'lucide-react';
import {
  GOOGLE_MAP_ID,
  GOOGLE_MAPS_ATTRIBUTION_IDS,
  NAIROBI_CENTER,
  useMapsConfigured,
} from '../map/GoogleMapsConfig.tsx';

interface LiveOperationalMapProps {
  cases: LiveMarketplaceCase[];
  onlineHosts: LiveOnlineHost[];
  selectedCaseId: string | null;
  onSelectCase: (caseItem: LiveMarketplaceCase) => void;
  statusFilter: LiveMarketplaceStatus | 'ALL';
}

function percentCoordsToNairobiLatLng(coords: { x: number; y: number }): google.maps.LatLngLiteral {
  const lat = -1.245 - (Math.max(0, Math.min(100, coords.y)) / 100) * 0.082;
  const lng = 36.755 + (Math.max(0, Math.min(100, coords.x)) / 100) * 0.115;
  return { lat, lng };
}

function getCaseLatLng(c: LiveMarketplaceCase): google.maps.LatLngLiteral {
  if (
    c.customer.isPreciseLocationRevealed &&
    typeof c.customer.preciseCoordinates?.lat === 'number' &&
    typeof c.customer.preciseCoordinates?.lng === 'number'
  ) {
    return {
      lat: c.customer.preciseCoordinates.lat,
      lng: c.customer.preciseCoordinates.lng,
    };
  }
  return percentCoordsToNairobiLatLng(c.property.coordinates);
}

interface CaseAdvancedMarkerProps {
  caseItem: LiveMarketplaceCase;
  isSelected: boolean;
  isInfoOpen: boolean;
  onSelect: (caseItem: LiveMarketplaceCase) => void;
  onCloseInfo: () => void;
}

const CaseAdvancedMarker: React.FC<CaseAdvancedMarkerProps> = ({
  caseItem,
  isSelected,
  isInfoOpen,
  onSelect,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const position = useMemo(() => getCaseLatLng(caseItem), [caseItem]);
  const isIssue = caseItem.status === 'ISSUES';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        zIndex={isSelected ? 80 : isIssue ? 60 : 25}
        onClick={() => onSelect(caseItem)}
        title={`${caseItem.id} - ${caseItem.property.title} (${caseItem.status})`}
      >
        <div className="flex flex-col items-center cursor-pointer">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold shadow-lg border backdrop-blur-md transition-colors ${
              isSelected
                ? 'ring-2 ring-[#14B8A6] shadow-[#14B8A6]/30 '
                : ''
            }${
              isIssue
                ? 'bg-rose-950/95 text-rose-200 border-rose-500'
                : caseItem.status === 'IN_VIEWING'
                ? 'bg-emerald-950/95 text-emerald-200 border-emerald-500'
                : caseItem.status === 'EN_ROUTE'
                ? 'bg-sky-950/95 text-sky-200 border-sky-400'
                : caseItem.status === 'MATCHED'
                ? 'bg-teal-950/95 text-teal-200 border-[#14B8A6]'
                : 'bg-amber-950/95 text-amber-200 border-amber-400'
            }`}
          >
            {isIssue ? (
              <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
            ) : caseItem.status === 'IN_VIEWING' ? (
              <KeyRound className="w-3 h-3 text-emerald-400 shrink-0" />
            ) : caseItem.status === 'EN_ROUTE' ? (
              <Navigation className="w-3 h-3 text-sky-400 shrink-0" />
            ) : caseItem.status === 'MATCHED' ? (
              <CheckCircle2 className="w-3 h-3 text-[#14B8A6] shrink-0" />
            ) : (
              <Clock className="w-3 h-3 text-amber-400 shrink-0" />
            )}
            <span className="tabular-nums">{caseItem.id}</span>
          </div>
          <div className="mt-0.5 whitespace-nowrap bg-[#0B1220]/90 text-[9px] text-slate-200 px-1.5 py-0.5 rounded-md border border-white/15 font-medium">
            {caseItem.property.title.split(' ')[0]} {caseItem.property.unitNumber}
          </div>
        </div>
      </AdvancedMarker>

      {isInfoOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={250}>
          <div className="p-1 text-slate-900 space-y-1 text-xs min-w-[200px]">
            <div className="font-bold text-slate-900">
              {caseItem.id} · {caseItem.property.title}
            </div>
            <div className="text-[11px] text-slate-600">
              {caseItem.property.neighborhood} · Unit {caseItem.property.unitNumber}
            </div>
            <div className="text-[11px] text-slate-700 pt-1 border-t border-slate-100">
              Status: <span className="font-semibold">{caseItem.status}</span> · ETA {caseItem.eta}
            </div>
            {caseItem.host && (
              <div className="text-[11px] text-teal-700 font-medium">
                Host: {caseItem.host.name} (★ {caseItem.host.rating})
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface OpsMapSyncProps {
  selectedCase: LiveMarketplaceCase | undefined;
  onMapReady: (map: google.maps.Map | null) => void;
}

const OpsMapSync: React.FC<OpsMapSyncProps> = ({ selectedCase, onMapReady }) => {
  const map = useMap();
  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;

  useEffect(() => {
    onMapReadyRef.current(map);
  }, [map]);

  useEffect(() => {
    if (!map || !selectedCase) return;
    map.panTo(getCaseLatLng(selectedCase));
  }, [map, selectedCase]);

  return null;
};

export const LiveOperationalMap: React.FC<LiveOperationalMapProps> = ({
  cases,
  onlineHosts,
  selectedCaseId,
  onSelectCase,
  statusFilter,
}) => {
  const hasApiKey = useMapsConfigured();
  const apiStatus = useApiLoadingStatus();

  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [showHostLayer, setShowHostLayer] = useState(true);
  const [showPropertyLayer, setShowPropertyLayer] = useState(true);
  const [showPrivacyRings, setShowPrivacyRings] = useState(true);
  const [infoCaseId, setInfoCaseId] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');

  const visibleCases = useMemo(
    () =>
      cases.filter((c) => {
        if (statusFilter === 'ALL') return true;
        return c.status === statusFilter;
      }),
    [cases, statusFilter]
  );

  const selectedCase = useMemo(
    () => visibleCases.find((c) => c.id === selectedCaseId),
    [visibleCases, selectedCaseId]
  );

  const isFailed =
    !hasApiKey ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="relative w-full h-[460px] sm:h-[580px] bg-[#0B1220] rounded-2xl border border-white/15 overflow-hidden shadow-lg flex flex-col">
      {/* Map Control Overlay */}
      <div className="absolute top-3 left-3 right-16 z-20 flex flex-wrap items-center gap-2 bg-[#0F172A]/90 backdrop-blur-xl px-3 py-2 rounded-2xl border border-white/15 text-xs text-slate-300 shadow-lg w-fit max-w-[calc(100%-5rem)]">
        <div className="flex items-center gap-1.5 font-semibold text-white whitespace-nowrap">
          <Navigation className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <span>Nairobi Operations Map</span>
        </div>
        <span className="text-slate-600 hidden sm:inline" aria-hidden="true">|</span>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setShowHostLayer(!showHostLayer)}
            className={`min-h-[30px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              showHostLayer
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Hosts ({onlineHosts.length})
          </button>
          <button
            type="button"
            onClick={() => setShowPropertyLayer(!showPropertyLayer)}
            className={`min-h-[30px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              showPropertyLayer
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Cases ({visibleCases.length})
          </button>
          <button
            type="button"
            onClick={() => setShowPrivacyRings(!showPrivacyRings)}
            className={`min-h-[30px] px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              showPrivacyRings
                ? 'bg-teal-500/20 text-[#14B8A6] border border-[#14B8A6]/40 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Privacy Ring: Fuzzed ~800m for customer privacy"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Privacy Mode</span>
          </button>
        </div>
      </div>

      {/* Map Legend & Privacy Notice */}
      <div className="absolute bottom-3 left-3 z-20 bg-[#0F172A]/90 backdrop-blur-xl px-3.5 py-2.5 rounded-2xl border border-white/15 text-[11px] text-slate-300 space-y-1.5 shadow-lg max-w-xs hidden sm:block">
        <div className="font-semibold text-white flex items-center justify-between gap-3">
          <span>Status Legend</span>
          <span className="text-[10px] font-semibold text-emerald-400">Live</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Host</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Searching</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#14B8A6]" />
            <span>Matched</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            <span>En Route</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Issue</span>
          </div>
        </div>
        <div className="text-slate-300 flex items-center gap-1.5 pt-1 border-t border-white/10 text-[10px]">
          <Lock className="w-3 h-3 text-[#14B8A6] shrink-0" />
          <span>
            {showPrivacyRings
              ? 'Customer precision protected (~800m radius)'
              : 'Sector overlay active'}
          </span>
        </div>
      </div>

      {/* Zoom / Reset Controls (40px touch-friendly rail) */}
      {!isFailed && (
        <div className="absolute top-3 right-3 z-20 flex flex-col rounded-2xl overflow-hidden bg-[#0F172A]/90 backdrop-blur-xl border border-white/15 divide-y divide-white/10 shadow-lg">
          <button
            type="button"
            onClick={() => {
              if (!mapInstance) return;
              mapInstance.setZoom(Math.min((mapInstance.getZoom() ?? 12.5) + 1, 18));
            }}
            className="w-10 h-10 flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Zoom In"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!mapInstance) return;
              mapInstance.setZoom(Math.max((mapInstance.getZoom() ?? 12.5) - 1, 9));
            }}
            className="w-10 h-10 flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Zoom Out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
            }
            className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${
              mapTypeId === 'hybrid'
                ? 'text-teal-300 bg-teal-950/80'
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
            title="Toggle Satellite View"
            aria-label="Toggle satellite view"
          >
            <Globe className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!mapInstance) return;
              mapInstance.panTo(NAIROBI_CENTER);
              mapInstance.setZoom(12.5);
            }}
            className="w-10 h-10 flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Reset View"
            aria-label="Reset view"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Google Map Surface Viewport */}
      {isFailed ? (
        <div className="w-full flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-slate-300">
          <AlertTriangle className="w-8 h-8 text-amber-400 mb-2" />
          <div className="text-sm font-semibold text-white">
            Operations Map Temporarily Unavailable
          </div>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            {!hasApiKey
              ? 'Google Maps API key is not configured for this workspace.'
              : 'Unable to reach map tiles right now. Check your network connection.'}
          </p>
        </div>
      ) : (
        <div className="w-full flex-1 min-h-[420px]">
          <GoogleMap
            id="roomee-admin-ops-google-map"
            defaultCenter={NAIROBI_CENTER}
            defaultZoom={12.5}
            mapId={GOOGLE_MAP_ID}
            mapTypeId={mapTypeId}
            colorScheme={ColorScheme.DARK}
            gestureHandling="greedy"
            disableDefaultUI={true}
            internalUsageAttributionIds={GOOGLE_MAPS_ATTRIBUTION_IDS}
            onClick={() => setInfoCaseId(null)}
            style={{ width: '100%', height: '100%' }}
          >
            <OpsMapSync selectedCase={selectedCase} onMapReady={setMapInstance} />

            {/* 1. Property / Case Markers */}
            {showPropertyLayer &&
              visibleCases.map((c) => (
                <CaseAdvancedMarker
                  key={c.id}
                  caseItem={c}
                  isSelected={selectedCaseId === c.id}
                  isInfoOpen={infoCaseId === c.id}
                  onSelect={(item) => {
                    setInfoCaseId(item.id);
                    onSelectCase(item);
                  }}
                  onCloseInfo={() => setInfoCaseId(null)}
                />
              ))}

            {/* 2. Online Hosts Layer */}
            {showHostLayer &&
              onlineHosts.map((host) => {
                const pos = percentCoordsToNairobiLatLng(host.coordinates);
                return (
                  <AdvancedMarker
                    key={host.id}
                    position={pos}
                    zIndex={35}
                    title={`${host.name} (${host.status}) · Sector: ${host.sector} · Battery: ${host.batteryPct}%`}
                  >
                    <div className="relative flex flex-col items-center group">
                      <div className="w-8 h-8 rounded-full border-2 border-emerald-400 overflow-hidden shadow-md bg-[#0B1220]">
                        <img
                          src={host.avatar}
                          alt={host.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#0B1220]" />
                    </div>
                  </AdvancedMarker>
                );
              })}
          </GoogleMap>
        </div>
      )}
    </div>
  );
};

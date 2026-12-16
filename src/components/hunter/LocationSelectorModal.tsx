import React, { useMemo, useState } from 'react';
import { X, MapPin, Navigation, Search, ChevronRight, AlertCircle, RefreshCw } from 'lucide-react';
import {
  LatLngPoint,
  resolveHubCoordsFromLabel,
  resolveNearestAreaFromCoords,
} from '../../utils/locationProximity.ts';
import { KENYA_COUNTIES } from '../../data/kenyaCounties.ts';

interface LocationSelectorModalProps {
  currentLocation: string;
  onSelectLocation: (
    location: string,
    coords?: LatLngPoint,
    source?: 'gps_device' | 'manual_search'
  ) => void;
  onClose: () => void;
}

interface AreaOption {
  name: string;
  cityLabel: string;
  desc: string;
  coords?: LatLngPoint;
}

export const LocationSelectorModal: React.FC<LocationSelectorModalProps> = ({
  currentLocation,
  onSelectLocation,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const places: AreaOption[] = useMemo(
    () => [
      { name: 'Westlands', cityLabel: 'Nairobi', desc: 'Commercial & Arts Hub · 14 vacant now' },
      { name: 'Kilimani', cityLabel: 'Nairobi', desc: 'Green Quarter · 9 vacant now' },
      { name: 'Riverside Drive', cityLabel: 'Nairobi', desc: 'Waterfront Diplomatic Zone · 6 vacant now' },
      { name: 'Parklands', cityLabel: 'Nairobi', desc: 'Quiet Residential · 11 vacant now' },
      { name: 'Upper Hill', cityLabel: 'Nairobi', desc: 'Skyline Business District · 6 vacant now' },
      { name: 'Kileleshwa', cityLabel: 'Nairobi', desc: 'Serene Leafy Suburb · 8 vacant now' },
      { name: 'Lavington', cityLabel: 'Nairobi', desc: 'Suburban Villas & Penthouses · 7 vacant now' },
      { name: 'South C', cityLabel: 'Nairobi', desc: 'Metro Connected · 5 vacant now' },
      { name: 'Ngara', cityLabel: 'Nairobi', desc: 'Transit Connected · 8 vacant now' },
      { name: 'Nyali', cityLabel: 'Mombasa', desc: 'Coastal Hub · 8 vacant now' },
      { name: 'Ruiru Town', cityLabel: 'Kiambu', desc: 'Thika Road Corridor · 10 vacant now' },
      ...KENYA_COUNTIES.map((county) => ({
        name: `${county.name} County`,
        cityLabel: county.capitalTown,
        desc: `${county.region} · HQ: ${county.capitalTown}`,
        coords: { lat: county.lat, lng: county.lng },
      })),
    ],
    []
  );

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return places.slice(0, 14);
    return places.filter(
      (p) =>
        p.name.toLowerCase().includes(clean) ||
        p.cityLabel.toLowerCase().includes(clean) ||
        p.desc.toLowerCase().includes(clean)
    );
  }, [places, query]);

  const applyFallbackHub = () => {
    const resolved = resolveNearestAreaFromCoords(-1.2648, 36.8019);
    const label = `${resolved.areaName}, ${resolved.city}`;
    onSelectLocation(label, resolved.anchorCoords, 'manual_search');
    onClose();
  };

  const handleUseCurrentGps = () => {
    setGpsError(null);
    setIsDetecting(true);

    const isEmbeddedFrame = (() => {
      try {
        return typeof window !== 'undefined' && window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const startedAt = Date.now();
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const resolved = resolveNearestAreaFromCoords(
            pos.coords.latitude,
            pos.coords.longitude
          );
          setIsDetecting(false);
          onSelectLocation(resolved.displayLabel, resolved.anchorCoords, 'gps_device');
          onClose();
        },
        (error) => {
          const elapsedMs = Date.now() - startedAt;
          const msgLower = (error?.message || '').toLowerCase();
          const isRestrictedOrUnavailable =
            msgLower.includes('permissions policy') ||
            msgLower.includes('feature policy') ||
            (isEmbeddedFrame && error.code === 1 && elapsedMs < 400) ||
            error.code === 2 ||
            error.code === 3;

          setIsDetecting(false);
          if (isRestrictedOrUnavailable) {
            applyFallbackHub();
            return;
          }
          setGpsError(
            'Location permission is turned off in browser settings. Retry GPS or pick any Kenyan area below.'
          );
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
      );
    } else {
      setIsDetecting(false);
      applyFallbackHub();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md roomee-glass-modal rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85vh] flex flex-col animate-slide-up sm:animate-scale-in">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Where do you want to live?
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Accept GPS location or pick an area for nearby available slots
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 flex items-center justify-center text-slate-600 dark:text-slate-200 transition-colors cursor-pointer"
            aria-label="Close location selector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-3 space-y-2">
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={isDetecting}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-teal-500/12 dark:bg-teal-500/15 hover:bg-teal-500/20 border border-teal-500/30 flex items-center justify-between transition-colors text-left cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                {isDetecting ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white/25 border-t-white animate-spin" />
                ) : (
                  <Navigation className="w-4 h-4 rotate-45" />
                )}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  {isDetecting ? 'Detecting Current Location...' : 'Use Current GPS Location'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate block">
                  {currentLocation}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] whitespace-nowrap shrink-0 ml-2">
              {isDetecting ? 'Locating' : 'Detect GPS'}
            </span>
          </button>

          {gpsError && (
            <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>{gpsError}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry GPS</span>
                </button>
                <button
                  type="button"
                  onClick={applyFallbackHub}
                  className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-bold cursor-pointer"
                >
                  Use Westlands, Nairobi
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="relative mb-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search estate, town or county..."
            className="w-full pl-9 pr-4 py-2.5 roomee-glass-input rounded-xl text-xs font-semibold"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 no-scrollbar max-h-60 pr-1">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No areas match &ldquo;{query}&rdquo;. Try another estate, town, or county.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  const label = item.name.endsWith('County')
                    ? item.name
                    : `${item.name}, ${item.cityLabel}`;
                  onSelectLocation(
                    label,
                    item.coords || resolveHubCoordsFromLabel(item.name) || undefined,
                    'manual_search'
                  );
                  onClose();
                }}
                className="w-full min-h-[46px] p-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-white/5 hover:border-[#14B8A6] hover:bg-white dark:hover:bg-white/10 text-left flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                      {item.name}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                      {item.desc}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

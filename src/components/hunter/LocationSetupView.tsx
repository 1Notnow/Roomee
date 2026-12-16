import React, { useMemo, useState } from 'react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { LocationSetupIllustration } from './LocationSetupIllustration.tsx';
import {
  Navigation,
  MapPin,
  Search,
  Check,
  ArrowRight,
  AlertCircle,
  Building2,
  Layers,
  Landmark,
  ChevronRight,
  ShieldCheck,
  CalendarClock,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { KENYA_COUNTIES } from '../../data/kenyaCounties.ts';
import { MOCK_PROPERTIES } from '../../data/mockData.ts';
import {
  LatLngPoint,
  findNearbyAvailableSlots,
  resolveHubCoordsFromLabel,
  resolveNearestAreaFromCoords,
} from '../../utils/locationProximity.ts';

export interface LocationSelectionPayload {
  label: string;
  coords?: LatLngPoint;
  source: 'gps_device' | 'manual_search' | 'skipped';
}

interface LocationSetupViewProps {
  hunterName?: string;
  onLocationSelected: (locationName: string, details?: LocationSelectionPayload) => void;
  onSkip?: () => void;
}

interface ManualLocationItem {
  id: string;
  name: string;
  type: 'county' | 'town' | 'estate' | 'landmark';
  parentArea: string;
  cityLabel: string;
  vacancies: number;
  coords?: LatLngPoint;
}

const KENYAN_LOCATIONS: ManualLocationItem[] = [
  { id: 'est_1', name: 'Westlands', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 14 },
  { id: 'est_2', name: 'Kilimani', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 9 },
  { id: 'est_3', name: 'Riverside Drive', type: 'estate', parentArea: 'Westlands Sub-County', cityLabel: 'Nairobi', vacancies: 6 },
  { id: 'est_4', name: 'Kileleshwa', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 8 },
  { id: 'est_5', name: 'Lavington', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 7 },
  { id: 'est_6', name: 'Parklands', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 11 },
  { id: 'est_7', name: 'South C', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 5 },
  { id: 'est_8', name: 'Karen', type: 'estate', parentArea: 'Nairobi Town, Nairobi County', cityLabel: 'Nairobi', vacancies: 4 },
  { id: 'lmk_1', name: 'Sarit Centre', type: 'landmark', parentArea: 'Westlands, Nairobi', cityLabel: 'Nairobi', vacancies: 12 },
  { id: 'lmk_2', name: 'Yaya Centre', type: 'landmark', parentArea: 'Kilimani, Nairobi', cityLabel: 'Nairobi', vacancies: 8 },
  { id: 'lmk_3', name: 'The Junction Mall', type: 'landmark', parentArea: 'Ngong Road, Nairobi', cityLabel: 'Nairobi', vacancies: 5 },
  { id: 'lmk_4', name: 'Two Rivers Mall', type: 'landmark', parentArea: 'Ruaka / Runda, Kiambu', cityLabel: 'Kiambu', vacancies: 7 },
  { id: 'lmk_5', name: 'Village Market', type: 'landmark', parentArea: 'Gigiri / Limuru Road', cityLabel: 'Nairobi', vacancies: 4 },
  { id: 'twn_1', name: 'Nairobi CBD', type: 'town', parentArea: 'Nairobi County', cityLabel: 'Nairobi', vacancies: 18 },
  { id: 'twn_2', name: 'Ruiru Town', type: 'town', parentArea: 'Kiambu County', cityLabel: 'Kiambu', vacancies: 10 },
  { id: 'twn_3', name: 'Kikuyu Town', type: 'town', parentArea: 'Kiambu County', cityLabel: 'Kiambu', vacancies: 6 },
  { id: 'twn_4', name: 'Nyali', type: 'town', parentArea: 'Mombasa County', cityLabel: 'Mombasa', vacancies: 8 },
  ...KENYA_COUNTIES.map((county, idx): ManualLocationItem => {
    const featuredVacancies: Record<string, number> = {
      Nairobi: 64,
      Kiambu: 22,
      Mombasa: 16,
      Nakuru: 12,
      Kisumu: 10,
      Kajiado: 9,
      Machakos: 9,
      'Uasin Gishu': 8,
      Kilifi: 7,
    };
    return {
      id: `cty_${county.code}`,
      name: `${county.name} County`,
      type: 'county',
      parentArea: `${county.region} · HQ: ${county.capitalTown}`,
      cityLabel: county.capitalTown,
      vacancies: featuredVacancies[county.name] ?? ((idx % 5) + 2),
      coords: { lat: county.lat, lng: county.lng },
    };
  }),
];

function readSavedAnchorCoords(): LatLngPoint {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const savedDevice = localStorage.getItem('roomee_device_location');
      if (savedDevice) {
        const parsed = JSON.parse(savedDevice);
        if (typeof parsed?.latitude === 'number' && typeof parsed?.longitude === 'number') {
          return { lat: parsed.latitude, lng: parsed.longitude };
        }
      }
      const savedSearch = localStorage.getItem('roomee_search_location');
      if (savedSearch) {
        const parsed = JSON.parse(savedSearch);
        if (typeof parsed?.coords?.lat === 'number' && typeof parsed?.coords?.lng === 'number') {
          return { lat: parsed.coords.lat, lng: parsed.coords.lng };
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return { lat: -1.2648, lng: 36.8019 };
}

export const LocationSetupView: React.FC<LocationSetupViewProps> = ({
  hunterName,
  onLocationSelected,
  onSkip,
}) => {
  const { isDark } = useTheme();
  const [mode, setMode] = useState<'prompt' | 'granted' | 'manual_search'>('prompt');
  const [isLocating, setIsLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [usedFallbackAnchor, setUsedFallbackAnchor] = useState(false);

  const [detectedLabel, setDetectedLabel] = useState<string>('Westlands, Nairobi (Near You)');
  const [detectedCoords, setDetectedCoords] = useState<LatLngPoint>({ lat: -1.2648, lng: 36.8019 });

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'estate' | 'landmark' | 'town' | 'county'>('all');

  const nearbySlotPreview = useMemo(
    () =>
      findNearbyAvailableSlots(MOCK_PROPERTIES, detectedCoords, {
        maxRadiusKm: 10,
        limit: 3,
      }),
    [detectedCoords]
  );

  const totalOpenSlotsCount = useMemo(
    () =>
      nearbySlotPreview.reduce(
        (sum, item) => sum + item.openSlotsCount + (item.instantTourReady ? 1 : 0),
        0
      ),
    [nearbySlotPreview]
  );

  const finalizeGpsLocation = (
    lat: number,
    lng: number,
    accuracy?: number,
    isFallbackAnchor = false
  ) => {
    const resolved = resolveNearestAreaFromCoords(lat, lng);
    const label = isFallbackAnchor
      ? `${resolved.areaName}, ${resolved.city}`
      : resolved.displayLabel;

    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        if (!isFallbackAnchor) {
          localStorage.setItem(
            'roomee_device_location',
            JSON.stringify({
              latitude: lat,
              longitude: lng,
              accuracy: accuracy || 35,
              timestamp: new Date().toISOString(),
            })
          );
        }
        localStorage.setItem(
          'roomee_search_location',
          JSON.stringify({
            name: label,
            area: resolved.areaName,
            city: resolved.city,
            coords: resolved.anchorCoords,
            source: isFallbackAnchor ? 'manual_search' : 'gps_device',
            updatedAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore storage restrictions
      }
    }

    setDetectedLabel(label);
    setDetectedCoords(resolved.anchorCoords);
    setUsedFallbackAnchor(isFallbackAnchor);
    setPermissionDenied(false);
    setIsLocating(false);
    setMode('granted');
  };

  const handleUseMyLocation = () => {
    setIsLocating(true);
    setPermissionDenied(false);
    setUsedFallbackAnchor(false);

    const isEmbeddedFrame = (() => {
      try {
        return typeof window !== 'undefined' && window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      const requestStartedAt = Date.now();
      navigator.geolocation.getCurrentPosition(
        (position) => {
          finalizeGpsLocation(
            position.coords.latitude,
            position.coords.longitude,
            position.coords.accuracy,
            false
          );
        },
        (error) => {
          const elapsedMs = Date.now() - requestStartedAt;
          const msgLower = (error?.message || '').toLowerCase();
          const isPolicyOrSensorRestricted =
            msgLower.includes('permissions policy') ||
            msgLower.includes('feature policy') ||
            (isEmbeddedFrame && error.code === 1 && elapsedMs < 400) ||
            error.code === 2 ||
            error.code === 3;

          if (isPolicyOrSensorRestricted) {
            const fallback = readSavedAnchorCoords();
            finalizeGpsLocation(fallback.lat, fallback.lng, 120, true);
            return;
          }

          setIsLocating(false);
          setPermissionDenied(true);
          setMode('manual_search');
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
      );
    } else {
      const fallback = readSavedAnchorCoords();
      window.setTimeout(() => {
        finalizeGpsLocation(fallback.lat, fallback.lng, 120, true);
      }, 450);
    }
  };

  const handleProceedWithGranted = () => {
    onLocationSelected(detectedLabel, {
      label: detectedLabel,
      coords: detectedCoords,
      source: usedFallbackAnchor ? 'manual_search' : 'gps_device',
    });
  };

  const handleSelectManualLocation = (item: ManualLocationItem) => {
    const hubCoords =
      item.coords ||
      resolveHubCoordsFromLabel(item.name) ||
      { lat: -1.2648, lng: 36.8019 };
    const cleanLabel =
      item.type === 'county' ? item.name : `${item.name}, ${item.cityLabel}`;

    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(
          'roomee_search_location',
          JSON.stringify({
            name: cleanLabel,
            id: item.id,
            type: item.type,
            coords: hubCoords,
            selectedAt: new Date().toISOString(),
            source: 'manual_search',
          })
        );
      } catch {
        // ignore storage errors
      }
    }

    onLocationSelected(cleanLabel, {
      label: cleanLabel,
      coords: hubCoords,
      source: 'manual_search',
    });
  };

  const handleQuickSelectWestlands = () => {
    handleSelectManualLocation(KENYAN_LOCATIONS[0]);
  };

  const handleSkipLocation = () => {
    if (onSkip) {
      onSkip();
      return;
    }
    onLocationSelected('Westlands, Nairobi', {
      label: 'Westlands, Nairobi',
      coords: { lat: -1.2648, lng: 36.8019 },
      source: 'skipped',
    });
  };

  const filteredLocations = KENYAN_LOCATIONS.filter((item) => {
    if (activeCategory !== 'all' && item.type !== activeCategory) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const query = searchQuery.trim().toLowerCase();
    return (
      item.name.toLowerCase().includes(query) ||
      item.parentArea.toLowerCase().includes(query) ||
      item.cityLabel.toLowerCase().includes(query)
    );
  });

  const firstName = hunterName ? hunterName.trim().split(/\s+/)[0] : '';

  return (
    <div className="fixed inset-0 z-[70] roomee-ambient-canvas text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto no-scrollbar animate-fade-in">
      {/* Top Bar */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between gap-3 pt-1">
        <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />

        <div className="flex items-center gap-2">
          {(mode === 'manual_search' || mode === 'granted') && (
            <button
              type="button"
              onClick={() => setMode('prompt')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#14B8A6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={handleSkipLocation}
            className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Skip for now
          </button>
        </div>
      </div>

      {/* Center Glass Surface */}
      <div className="my-auto py-4 max-w-md w-full mx-auto">
        <div className="roomee-glass-modal rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
          {mode === 'prompt' && (
            <div className="flex flex-col items-center text-center">
              <div className="w-full mb-5">
                <LocationSetupIllustration isLocating={isLocating} centeredOnUser={false} />
              </div>

              {firstName && (
                <p className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] mb-1">
                  Welcome back, {firstName}
                </p>
              )}

              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                Accept location for nearby available slots
              </h2>

              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-w-sm">
                Share your location so Roomee can automatically match nearby vacant homes and open viewing time slots around you today.
              </p>

              <div className="w-full mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-950/25 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
                >
                  {isLocating ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-white/25 border-t-white animate-spin" />
                      <span>Finding Nearby Slots...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-4 h-4 rotate-45 text-teal-200 shrink-0" />
                      <span>Accept &amp; Use My Location</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPermissionDenied(false);
                    setMode('manual_search');
                  }}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-2xl roomee-glass-card hover:border-[#14B8A6] text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>Choose Location Manually</span>
                </button>
              </div>
            </div>
          )}

          {mode === 'granted' && (
            <div className="flex flex-col items-center text-center animate-fade-in">
              <div className="w-full mb-4">
                <LocationSetupIllustration isLocating={false} centeredOnUser={true} />
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] mb-1">
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{usedFallbackAnchor ? 'Area Anchored' : 'Location Accepted'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{totalOpenSlotsCount} open slots nearby</span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white [text-wrap:balance]">
                {detectedLabel}
              </h3>

              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-sm">
                {usedFallbackAnchor
                  ? `Live browser GPS is restricted in this view, so we anchored you on ${detectedLabel} with ${nearbySlotPreview.length} nearby properties ready today.`
                  : `We found ${nearbySlotPreview.length} nearby properties ready for viewing today and tomorrow.`}
              </p>

              {/* Quick Preview of Suggested Nearby Slots */}
              {nearbySlotPreview.length > 0 && (
                <div className="w-full mt-4 space-y-2 text-left">
                  {nearbySlotPreview.map((item) => (
                    <div
                      key={item.property.id}
                      className="p-2.5 rounded-xl bg-white/65 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.property.title}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate tabular-nums">
                          {item.distanceKm.toFixed(1)} km · {item.property.neighborhood} · KSh{' '}
                          {item.property.rentMonthly.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums whitespace-nowrap">
                          {item.instantTourReady ? (
                            <>
                              <Zap className="w-3 h-3" />
                              <span>{item.nextSlotTime || 'Now'}</span>
                            </>
                          ) : (
                            <>
                              <CalendarClock className="w-3 h-3" />
                              <span>{item.nextSlotDateLabel} {item.nextSlotTime}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="w-full mt-5 space-y-2">
                <button
                  type="button"
                  onClick={handleProceedWithGranted}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-950/25 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Show Nearby Available Slots</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPermissionDenied(false);
                    setMode('manual_search');
                  }}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Change Estate or Town Manually
                </button>
              </div>
            </div>
          )}

          {mode === 'manual_search' && (
            <div className="space-y-4 animate-slide-up">
              {permissionDenied && (
                <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-bold block">Location permission is turned off</span>
                      <span className="text-[11px] text-amber-800 dark:text-amber-300 block leading-relaxed">
                        You can retry GPS after enabling browser permissions, or pick any area below.
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3 h-3 shrink-0" />
                      <span>Retry GPS</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickSelectWestlands}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>Use Westlands, Nairobi</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Choose Location Manually
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Search or pick an area to suggest nearby available slots:
                </p>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Westlands, Kilimani, Mombasa, Nakuru..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl roomee-glass-input text-xs font-semibold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'estate', 'landmark', 'town', 'county'] as const).map((cat) => {
                  const isActive = activeCategory === cat;
                  const label =
                    cat === 'all'
                      ? 'All'
                      : cat === 'estate'
                      ? 'Estates'
                      : cat === 'landmark'
                      ? 'Landmarks'
                      : cat === 'town'
                      ? 'Towns'
                      : 'Counties';
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/14'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto no-scrollbar pr-1">
                {filteredLocations.length === 0 ? (
                  <div className="p-5 rounded-xl bg-white/50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      No areas match &ldquo;{searchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setActiveCategory('all');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Show All Kenyan Areas
                    </button>
                  </div>
                ) : (
                  filteredLocations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectManualLocation(item)}
                      className="w-full min-h-[48px] p-2.5 rounded-xl bg-white/65 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 hover:border-[#14B8A6] text-left flex items-center justify-between transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-teal-500/12 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                          {item.type === 'county' ? (
                            <Layers className="w-4 h-4" />
                          ) : item.type === 'town' ? (
                            <Building2 className="w-4 h-4" />
                          ) : item.type === 'landmark' ? (
                            <Landmark className="w-4 h-4" />
                          ) : (
                            <MapPin className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                            {item.parentArea}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          {item.vacancies} vacant
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#14B8A6]" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="text-center pt-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Your device coordinates remain private and are only used to surface nearby slots.</span>
        </div>
      </div>
    </div>
  );
};

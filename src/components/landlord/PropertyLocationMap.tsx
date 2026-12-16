import React, { useState, useRef, useEffect } from 'react';
import { 
  Navigation, 
  MapPin, 
  Search, 
  Check, 
  Compass, 
  Layers, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  Crosshair, 
  Maximize2, 
  Sparkles,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Building2,
  Lock
} from 'lucide-react';
import { PublicLocationInfo, PreciseLocationInfo } from '../../types/landlord.ts';
import { KENYA_COUNTIES } from '../../data/kenyaCounties.ts';

interface PropertyLocationMapProps {
  county: string;
  townCity: string;
  estateNeighborhood: string;
  streetRoad: string;
  nearbyLandmark: string;
  unitNumber?: string;
  estateName?: string;
  latitude: number;
  longitude: number;
  isConfirmed: boolean;
  onUpdateCoordinates: (lat: number, lng: number, publicLoc: PublicLocationInfo, preciseLoc: PreciseLocationInfo) => void;
  onConfirmLocation: () => void;
}

interface KnownLocation {
  name: string;
  neighborhood: string;
  townCity: string;
  county: string;
  landmark: string;
  lat: number;
  lng: number;
}

const KENYAN_POPULAR_HUBS: KnownLocation[] = [
  { name: 'Rhapta Road, Westlands', neighborhood: 'Westlands', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Sarit Centre & Westgate Mall', lat: -1.2635, lng: 36.8028 },
  { name: 'Kilimani, Argwings Kodhek', neighborhood: 'Kilimani', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Yaya Centre & Adlife Plaza', lat: -1.2921, lng: 36.7856 },
  { name: 'Kileleshwa, Mandera Road', neighborhood: 'Kileleshwa', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Kasuku Centre & Kileleshwa Police', lat: -1.2789, lng: 36.7901 },
  { name: 'Parklands, 4th Avenue', neighborhood: 'Parklands', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Aga Khan Hospital & Diamond Plaza', lat: -1.2580, lng: 36.8180 },
  { name: 'Riverside Drive, Westlands', neighborhood: 'Riverside', townCity: 'Nairobi', county: 'Nairobi', landmark: 'German Embassy & Prime Bank HQ', lat: -1.2690, lng: 36.7950 },
  { name: 'Lavington, James Gichuru', neighborhood: 'Lavington', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Lavington Mall & Jaffery Sports Club', lat: -1.2820, lng: 36.7680 },
  { name: 'South B, Plainsview', neighborhood: 'South B', townCity: 'Nairobi', county: 'Nairobi', landmark: 'Capital Centre & South B Mosque', lat: -1.3120, lng: 36.8420 },
  { name: 'South C, Muhoho Avenue', neighborhood: 'South C', townCity: 'Nairobi', county: 'Nairobi', landmark: 'The Hub Mall South C & Boma Hotel', lat: -1.3200, lng: 36.8280 },
  { name: 'Karen, Langata Road', neighborhood: 'Karen', townCity: 'Nairobi', county: 'Nairobi', landmark: 'The Hub Karen & Karen Crossroads', lat: -1.3190, lng: 36.7080 },
  { name: 'Ruiru, Eastern Bypass', neighborhood: 'Ruiru', townCity: 'Ruiru', county: 'Kiambu', landmark: 'Rainbow Ruiru Resort & Kenyatta Univ', lat: -1.1450, lng: 36.9600 },
  { name: 'Nyali, Links Road', neighborhood: 'Nyali', townCity: 'Mombasa', county: 'Mombasa', landmark: 'Nyali Cinemax & City Mall', lat: -4.0320, lng: 39.7020 },
  ...KENYA_COUNTIES.map((c): KnownLocation => ({
    name: `${c.capitalTown}, ${c.name} County`,
    neighborhood: c.popularNeighborhoods[0] || c.capitalTown,
    townCity: c.capitalTown,
    county: c.name,
    landmark: `${c.name} County HQ (${c.code})`,
    lat: c.lat,
    lng: c.lng,
  })),
];

export const PropertyLocationMap: React.FC<PropertyLocationMapProps> = ({
  county,
  townCity,
  estateNeighborhood,
  streetRoad,
  nearbyLandmark,
  unitNumber = 'Unit A',
  estateName = 'Residential Complex',
  latitude,
  longitude,
  isConfirmed,
  onUpdateCoordinates,
  onConfirmLocation,
}) => {
  const [currentLat, setCurrentLat] = useState<number>(latitude || -1.2635);
  const [currentLng, setCurrentLng] = useState<number>(longitude || 36.8028);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<KnownLocation[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [mapMode, setMapMode] = useState<'streets' | 'satellite' | 'dark'>('streets');
  const [isDroppingPin, setIsDroppingPin] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(16);
  const [previewTab, setPreviewTab] = useState<'public' | 'precise'>('public');
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Sync internal state if props change from outside
  useEffect(() => {
    if (latitude && longitude) {
      setCurrentLat(latitude);
      setCurrentLng(longitude);
    }
  }, [latitude, longitude]);

  // Generate public and precise location records based on coordinates
  const syncLocationOutputs = (lat: number, lng: number) => {
    // Fuzz coordinates by ~350-500m for public view
    const fuzzedLat = Number((lat + 0.0025).toFixed(6));
    const fuzzedLng = Number((lng - 0.003).toFixed(6));

    const publicLoc: PublicLocationInfo = {
      approximateArea: `${estateNeighborhood || 'Westlands'}, ${townCity || 'Nairobi'} (approx. 500m radius)`,
      county: county || 'Nairobi',
      townCity: townCity || 'Nairobi',
      estateNeighborhood: estateNeighborhood || 'Westlands',
      nearbyLandmark: nearbyLandmark || 'Near Transit Hub',
      fuzzedLat,
      fuzzedLng,
      radiusMeters: 500,
      isObfuscated: true,
    };

    const preciseLoc: PreciseLocationInfo = {
      latitude: lat,
      longitude: lng,
      buildingName: estateName || 'Al-Noor Residency',
      unitNumber: unitNumber || 'Unit A',
      streetRoad: streetRoad || 'Rhapta Road',
      estateNeighborhood: estateNeighborhood || 'Westlands',
      townCity: townCity || 'Nairobi',
      county: county || 'Nairobi',
      nearbyLandmark: nearbyLandmark || 'Sarit Centre',
      accessNotes: 'Exact coordinates and building entrance only unlocked upon confirmed viewing appointment.',
      requiresConfirmedViewing: true,
    };

    onUpdateCoordinates(lat, lng, publicLoc, preciseLoc);
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  // 1. Use Current Location
  const handleUseCurrentLocation = () => {
    setGpsLoading(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = Number(position.coords.latitude.toFixed(6));
          const lng = Number(position.coords.longitude.toFixed(6));
          setCurrentLat(lat);
          setCurrentLng(lng);
          syncLocationOutputs(lat, lng);
          setGpsLoading(false);
          showNotification(`GPS Acquired: ${lat}, ${lng}`);
        },
        (error) => {
          console.warn('Geolocation failed or denied, using high accuracy Westlands location:', error.message);
          // Fallback to high-accuracy Kenyan coordinates
          const fallbackLat = -1.263512;
          const fallbackLng = 36.802845;
          setCurrentLat(fallbackLat);
          setCurrentLng(fallbackLng);
          syncLocationOutputs(fallbackLat, fallbackLng);
          setGpsLoading(false);
          showNotification('Defaulted to Nairobi Westlands coordinates');
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setGpsLoading(false);
      showNotification('Geolocation not supported, centered on Westlands');
    }
  };

  // 2. Search Location
  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (!val.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const q = val.toLowerCase();
    const matches = KENYAN_POPULAR_HUBS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.neighborhood.toLowerCase().includes(q) ||
        loc.landmark.toLowerCase().includes(q) ||
        loc.county.toLowerCase().includes(q)
    );
    setSearchResults(matches);
  };

  const handleSelectLocation = (loc: KnownLocation) => {
    setCurrentLat(loc.lat);
    setCurrentLng(loc.lng);
    setSearchQuery(loc.name);
    setIsSearching(false);
    syncLocationOutputs(loc.lat, loc.lng);
    showNotification(`Centered map on: ${loc.neighborhood}, ${loc.townCity}`);
  };

  // 3. Drop Pin on click
  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapContainerRef.current) return;
    const rect = mapContainerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Convert click position to offset from center in coordinates
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const dx = (x - centerX) / rect.width;
    const dy = (y - centerY) / rect.height;

    // Coordinate scaling factor based on zoom
    const scale = 0.008 / (zoomLevel / 16);
    const newLat = Number((currentLat - dy * scale).toFixed(6));
    const newLng = Number((currentLng + dx * scale).toFixed(6));

    setCurrentLat(newLat);
    setCurrentLng(newLng);
    syncLocationOutputs(newLat, newLng);
    showNotification(`Pin dropped at ${newLat}, ${newLng}`);
  };

  // 4. Move Pin Micro-Adjustments (N, S, E, W)
  const handleNudge = (direction: 'N' | 'S' | 'E' | 'W') => {
    const delta = 0.0003; // ~30 meters
    let newLat = currentLat;
    let newLng = currentLng;
    if (direction === 'N') newLat += delta;
    if (direction === 'S') newLat -= delta;
    if (direction === 'E') newLng += delta;
    if (direction === 'W') newLng -= delta;

    newLat = Number(newLat.toFixed(6));
    newLng = Number(newLng.toFixed(6));
    setCurrentLat(newLat);
    setCurrentLng(newLng);
    syncLocationOutputs(newLat, newLng);
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header: Pin Property Location */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg border border-white/15">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#0F766E] border border-[#14B8A6]/40 text-white flex items-center justify-center shrink-0">
              <Crosshair className="w-4 h-4" />
            </span>
            <h3 className="text-sm font-bold tracking-tight">
              Pin Property Location
            </h3>
          </div>
          <p className="text-[11px] text-slate-300 mt-1">
            Set the exact building coordinates. Roomee separates the <strong className="text-[#14B8A6]">public search area</strong> from <strong className="text-emerald-300">exact entrance coordinates</strong>.
          </p>
        </div>

        {/* Use Current Location Action */}
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={gpsLoading}
          className="min-h-[40px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors shrink-0 cursor-pointer whitespace-nowrap"
        >
          <Navigation className={`w-3.5 h-3.5 text-[#14B8A6] ${gpsLoading ? 'animate-spin' : ''}`} />
          <span>{gpsLoading ? 'Locating GPS...' : 'Use Current Location'}</span>
        </button>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
          <span>{notification}</span>
        </div>
      )}

      {/* Search Location Bar */}
      <div className="relative">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search location (e.g. Westlands, Rhapta Road, Sarit Centre, Kilimani...)"
            className="w-full h-11 pl-10 pr-24 rounded-xl roomee-glass-input text-xs font-semibold"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults([]);
              }}
              className="absolute right-3 top-2.5 min-h-[24px] text-[11px] font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 rounded-md cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {isSearching && searchResults.length > 0 && (
          <div className="absolute top-12 left-0 right-0 z-30 roomee-glass-modal rounded-2xl shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-white/10 max-h-60 overflow-y-auto">
            {searchResults.map((res, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectLocation(res)}
                className="w-full p-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 transition-colors flex items-start gap-2.5 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{res.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {res.landmark} · {res.county} County ({res.lat}, {res.lng})
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Map Canvas & Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200/85 dark:border-white/15 bg-slate-950 shadow-lg select-none">
        {/* Map Top Controls Bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/90 backdrop-blur-xl px-3 py-1.5 rounded-xl border border-white/15 text-white text-[11px] font-medium shadow-md tabular-nums">
            <MapPin className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
            <span>{currentLat}, {currentLng}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {/* Map Style Toggle */}
            <div className="bg-slate-900/90 backdrop-blur-xl p-1 rounded-xl border border-white/15 flex items-center gap-1 text-[11px] font-semibold text-white shadow-md">
              <button
                type="button"
                onClick={() => setMapMode('streets')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${mapMode === 'streets' ? 'bg-[#0F766E] text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Street
              </button>
              <button
                type="button"
                onClick={() => setMapMode('satellite')}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${mapMode === 'satellite' ? 'bg-[#0F766E] text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Satellite
              </button>
            </div>

            {/* Drop Pin mode indicator */}
            <button
              type="button"
              onClick={() => setIsDroppingPin(!isDroppingPin)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 shadow-md transition-colors cursor-pointer whitespace-nowrap ${
                isDroppingPin
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900/90 text-slate-200 border border-white/15 hover:bg-slate-800'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>{isDroppingPin ? 'Tap Map to Drop' : 'Drop Pin'}</span>
            </button>
          </div>
        </div>

        {/* Map Interactive Area */}
        <div
          ref={mapContainerRef}
          onClick={handleMapClick}
          className="relative w-full h-80 sm:h-96 cursor-crosshair overflow-hidden"
          title="Click or tap anywhere on the map to drop or move the pin"
        >
          {/* Vector Cartography SVG */}
          <svg className="w-full h-full absolute inset-0" viewBox="0 0 800 500" preserveAspectRatio="none">
            <defs>
              <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke={mapMode === 'satellite' ? '#1e293b' : '#334155'} strokeWidth="0.5" opacity="0.3" />
              </pattern>
              <radialGradient id="fuzz-public-radius" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
                <stop offset="70%" stopColor="#0284c7" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Base Background */}
            <rect width="100%" height="100%" fill={mapMode === 'satellite' ? '#0b1320' : '#0f172a'} />
            <rect width="100%" height="100%" fill="url(#grid-pattern)" />

            {/* Green Belt & Arboretum Zone */}
            <path d="M 50 40 Q 150 60 220 180 T 100 320 Z" fill="#064e3b" opacity="0.4" />
            <path d="M 600 300 Q 720 280 780 440 T 580 480 Z" fill="#064e3b" opacity="0.4" />

            {/* Nairobi River Tributary */}
            <path
              d="M 0 380 Q 220 330 400 390 T 800 420"
              fill="none"
              stroke="#0284c7"
              strokeWidth="12"
              opacity="0.35"
            />

            {/* Major Arterial Roads in Westlands Nairobi */}
            <path d="M 0 160 L 800 160" stroke="#334155" strokeWidth="20" />
            <path d="M 0 160 L 800 160" stroke="#f59e0b" strokeWidth="2" strokeDasharray="14,12" opacity="0.7" />
            <path d="M 280 0 L 280 500" stroke="#334155" strokeWidth="16" />
            <path d="M 280 0 L 280 500" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="10,8" opacity="0.5" />
            <path d="M 120 240 Q 400 220 750 250" stroke="#475569" strokeWidth="14" />
            <path d="M 120 240 Q 400 220 750 250" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="6,6" opacity="0.6" />
            <path d="M 520 0 L 520 500" stroke="#334155" strokeWidth="14" />
            <path d="M 0 320 L 800 320" stroke="#334155" strokeWidth="12" />

            {/* Building parcels */}
            <rect x="320" y="80" width="60" height="50" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <text x="350" y="110" fill="#94a3b8" fontSize="9" fontWeight="bold" textAnchor="middle">GTC</text>

            <rect x="420" y="80" width="70" height="50" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <text x="455" y="110" fill="#f59e0b" fontSize="8" fontWeight="bold" textAnchor="middle">Sarit Centre</text>

            <rect x="180" y="190" width="80" height="35" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <text x="220" y="212" fill="#94a3b8" fontSize="8" textAnchor="middle">Al-Noor Heights</text>

            <rect x="320" y="260" width="90" height="40" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="1" />
            <text x="365" y="285" fill="#38bdf8" fontSize="8" textAnchor="middle">Westgate Mall</text>

            {/* PUBLIC FUZZED AREA CIRCLE (~500m radius) */}
            <circle cx="400" cy="250" r="110" fill="url(#fuzz-public-radius)" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4,4" />
            <text x="400" y="125" fill="#38bdf8" fontSize="9" fontWeight="bold" textAnchor="middle">
              Public Search Area (~500m radius)
            </text>
          </svg>

          {/* Centered Precise Pin */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none flex flex-col items-center">
            <div className="w-14 h-14 rounded-full bg-[#14B8A6]/15 border border-[#14B8A6]/30 absolute -top-2" />

            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-slate-900 border-2 border-[#14B8A6] shadow-2xl flex items-center justify-center text-[#14B8A6]">
                <MapPin className="w-5 h-5 fill-[#14B8A6] text-slate-900" />
              </div>
              <div className="w-2.5 h-2.5 bg-slate-900 rotate-45 absolute -bottom-1 left-3.5 border-r-2 border-b-2 border-[#14B8A6]" />
            </div>

            <div className="mt-2 px-3 py-1 rounded-full bg-slate-900/95 border border-[#14B8A6]/60 text-white text-[11px] font-semibold shadow-xl flex items-center gap-1.5 whitespace-nowrap">
              <span>{streetRoad || 'Rhapta Road'}, {estateNeighborhood || 'Westlands'}</span>
            </div>
          </div>

          {/* Watermark instructions */}
          <div className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-5rem)] bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15 text-slate-200 text-[11px] font-medium flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
            <span className="truncate">Tap anywhere on the map to adjust the pin</span>
          </div>

          {/* Zoom controls (40px touch rail) */}
          <div className="absolute bottom-3 right-3 z-20 flex flex-col rounded-2xl overflow-hidden bg-slate-900/90 backdrop-blur-xl border border-white/15 divide-y divide-white/10 shadow-lg">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomLevel((z) => Math.min(z + 1, 20));
              }}
              aria-label="Zoom in"
              className="w-10 h-10 text-white flex items-center justify-center font-bold text-base hover:bg-slate-800 cursor-pointer"
            >
              +
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomLevel((z) => Math.max(z - 1, 12));
              }}
              aria-label="Zoom out"
              className="w-10 h-10 text-white flex items-center justify-center font-bold text-base hover:bg-slate-800 cursor-pointer"
            >
              -
            </button>
          </div>
        </div>

        {/* Nudge D-Pad Controls for Fine-Tuning Location */}
        <div className="p-3 bg-slate-900/95 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-white">
                Fine-Tune Entrance Pin
              </div>
              <div className="text-[11px] text-slate-400">
                Nudge by 30m steps to align directly with the compound gate
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleNudge('W')}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Move Pin West"
              aria-label="Move pin west"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => handleNudge('N')}
                className="w-10 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Move Pin North"
                aria-label="Move pin north"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNudge('S')}
                className="w-10 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Move Pin South"
                aria-label="Move pin south"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleNudge('E')}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Move Pin East"
              aria-label="Move pin east"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Card */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-colors roomee-glass-card ${
        isConfirmed 
          ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30' 
          : 'border-slate-200 dark:border-white/15'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                isConfirmed ? 'bg-emerald-600 text-white' : 'bg-teal-100 dark:bg-teal-950/60 text-[#0F766E] dark:text-[#14B8A6]'
              }`}>
                {isConfirmed ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <MapPin className="w-3.5 h-3.5" />}
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Is this the correct property location?
              </h4>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 pl-8 space-y-0.5">
              <p className="font-semibold text-slate-900 dark:text-white">
                {streetRoad || 'Rhapta Road'}, {estateNeighborhood || 'Westlands'}, {townCity || 'Nairobi'}
              </p>
              {nearbyLandmark && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Landmark: <strong>{nearbyLandmark}</strong>
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Coordinates: {currentLat}, {currentLng}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:self-center">
            {isConfirmed ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Location Confirmed</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    syncLocationOutputs(currentLat, currentLng);
                    onConfirmLocation();
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer transition-colors"
                >
                  Re-Pin
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  syncLocationOutputs(currentLat, currentLng);
                  onConfirmLocation();
                  showNotification('Property location confirmed!');
                }}
                className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-900/20 cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4 text-teal-200 stroke-[2.5]" />
                <span>Confirm Location</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Privacy & Coordinate Protection */}
      <div className="roomee-glass-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Privacy &amp; Coordinate Protection
            </span>
          </div>

          {/* View Toggles: Public vs Precise */}
          <div className="flex items-center bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/15 rounded-xl p-1 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setPreviewTab('public')}
              className={`min-h-[32px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                previewTab === 'public'
                  ? 'bg-[#0F766E] text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Public Listing</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('precise')}
              className={`min-h-[32px] flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                previewTab === 'precise'
                  ? 'bg-[#115E59] text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Precise Viewing</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Public Location Representation */}
        {previewTab === 'public' && (
          <div className="p-3.5 rounded-xl bg-white/70 dark:bg-slate-900/50 border border-amber-200/80 dark:border-amber-500/30 space-y-2 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                Public Search Area · Casual Browsing
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                ~500m radius blur
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {estateNeighborhood || 'Westlands'}, {townCity || 'Nairobi'} — Near {nearbyLandmark || 'Transit & Amenities'}
            </p>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Renters browsing the map only see an approximate circle to prevent unsolicited drop-ins and safeguard building security. Exact street numbers stay hidden.
            </p>
          </div>
        )}

        {/* Tab 2: Precise Location Representation */}
        {previewTab === 'precise' && (
          <div className="p-3.5 rounded-xl bg-white/70 dark:bg-slate-900/50 border border-teal-200/80 dark:border-teal-500/30 space-y-2 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                Exact Location · Confirmed Viewings Only
              </span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>Locked Behind Verification</span>
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">
                {estateName || 'Al-Noor Residency'}, {unitNumber || 'Unit A'}, {streetRoad || 'Rhapta Road'}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                Exact Coordinates: {currentLat}, {currentLng}
              </div>
            </div>

            <p className="text-[11px] text-[#0F766E] dark:text-teal-300 leading-relaxed">
              Authorized viewing workflows provide turn-by-turn navigation, gate security details, and caretaker contact exclusively after the viewing request is confirmed.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

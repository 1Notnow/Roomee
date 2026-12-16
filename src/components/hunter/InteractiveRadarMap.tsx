import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  APILoadingStatus,
  ColorScheme,
  MapCameraChangedEvent,
} from '@vis.gl/react-google-maps';
import { Property, Caretaker } from '../../types/index.ts';
import {
  Navigation,
  Layers,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  MapPin,
  BedDouble,
  Bath,
  Globe,
  Flame,
  ChevronDown,
  ChevronUp,
  X,
  Shield,
  ShieldCheck,
  HeartPulse,
  ShoppingCart,
  Star,
  ExternalLink,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import {
  GOOGLE_MAP_ID,
  GOOGLE_MAPS_ATTRIBUTION_IDS,
  NAIROBI_CENTER,
  useMapsConfigured,
  useRoomeeMapCache,
} from '../map/GoogleMapsConfig.tsx';
import { CachedOfflineTileMap } from '../map/CachedOfflineTileMap.tsx';
import { D3AffordabilityHeatmapOverlay } from './D3AffordabilityHeatmapOverlay.tsx';
import {
  AFFORDABILITY_BANDS,
  computeNeighborhoodStats,
  formatCompactKsh,
  HeatmapMode,
  HeatmapScope,
  LocalAffordabilityEstimate,
  NeighborhoodAffordabilityStat,
} from '../../utils/affordabilityHeatmap.ts';

import {
  ClusterPriceMetric,
  DynamicGeoCluster,
  GeoClusterInput,
  clusterNodesByZoom,
  formatClusterCompactAmount,
  getClusterPrimaryLabel,
  getClusterSecondaryLabel,
  getEffectivePropertyCoords,
  getPropertyListingPrice,
} from '../../utils/mapClustering.ts';
import { SearchMapSkeleton } from '../ui/SkeletonLoader.tsx';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import { promotionClient } from '../../services/promotionClient.ts';
import {
  DEFAULT_SAFETY_VISIBILITY,
  SAFETY_AMENITY_CATEGORIES,
  SAFETY_AMENITY_META,
  SafetyAmenityCategory,
  SafetyAmenityPin,
  SafetyAmenityVisibility,
} from '../../types/safetyAmenities.ts';
import {
  buildAmenityMapsLink,
  calcHaversineKm,
  computeSafetyEssentialsInsight,
  estimateAmenityTravel,
  formatDistanceKm,
} from '../../utils/safetyAmenities.ts';
import { useSafetyAmenitiesData } from '../../hooks/useSafetyAmenitiesData.ts';
import { GooglePlacesSafetyLayer } from './GooglePlacesSafetyLayer.tsx';
import { SafetyAmenityHudPanel } from './SafetyAmenityHudPanel.tsx';
import {
  isCommercialProperty,
  getListingUnitLabel,
  formatListingPrimarySpec,
  getPriceSuffix,
} from '../../utils/propertyLabels.ts';

interface InteractiveRadarMapProps {
  properties: Property[];
  marketProperties?: Property[];
  selectedProperty: Property | null;
  onSelectProperty: (property: Property) => void;
  userCoords?: { x: number; y: number };
  caretakers?: Caretaker[];
  onSearchThisArea: (panOffset: { x: number; y: number }, zoomScale: number) => void;
  isSearchingArea?: boolean;
  isLoading?: boolean;
  activeNeighborhood?: string | null;
  onSelectNeighborhood?: (neighborhood: string | null) => void;
  userGpsCoords?: { lat: number; lng: number } | null;
  focusAreaCoords?: { lat: number; lng: number } | null;
}

const HOST_NAIROBI_POSITIONS: google.maps.LatLngLiteral[] = [
  { lat: -1.2648, lng: 36.8019 }, // Westlands
  { lat: -1.2921, lng: 36.7856 }, // Kilimani
  { lat: -1.2755, lng: 36.8215 }, // Ngara
  { lat: -1.2705, lng: 36.7945 }, // Riverside
];

function formatPriceMarker(amount: number): string {
  return formatClusterCompactAmount(amount, true);
}

interface ClusterAdvancedMarkerProps {
  cluster: DynamicGeoCluster<Property>;
  metric: ClusterPriceMetric;
  hasSelectedChild: boolean;
  isInfoOpen: boolean;
  onClusterClick: (cluster: DynamicGeoCluster<Property>) => void;
  onZoomCluster: (cluster: DynamicGeoCluster<Property>) => void;
  onSelectProperty: (prop: Property) => void;
  onCloseInfo: () => void;
}

const ClusterAdvancedMarker: React.FC<ClusterAdvancedMarkerProps> = ({
  cluster,
  metric,
  hasSelectedChild,
  isInfoOpen,
  onClusterClick,
  onZoomCluster,
  onSelectProperty,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isDense = cluster.count >= 4;
  const primaryLabel = getClusterPrimaryLabel(cluster, metric);
  const secondaryLabel = getClusterSecondaryLabel(cluster, metric);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: cluster.lat, lng: cluster.lng }}
        zIndex={isInfoOpen ? 85 : hasSelectedChild ? 65 : isDense ? 52 : 45}
        onClick={() => onClusterClick(cluster)}
        title={`${cluster.count} listings in ${cluster.primaryNeighborhood} · ${primaryLabel} (click to ${cluster.hasColocatedOnly ? 'view units' : 'zoom in'})`}
      >
        <div
          className={`flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full shadow-[0_6px_20px_rgb(15,23,42,0.18)] border cursor-pointer transition-all duration-150 hover:scale-105 ${
            isDense
              ? 'bg-[#0F766E] text-white border-teal-300/60'
              : 'bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md text-[#0F172A] dark:text-[#F1F5F9] border-[#0F766E]/45 dark:border-teal-400/50'
          } ${hasSelectedChild ? 'ring-2 ring-[#14B8A6] ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''}`}
        >
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] tabular-nums shrink-0 ${
              isDense
                ? 'bg-white text-[#0F766E]'
                : 'bg-[#0F766E] text-white'
            }`}
          >
            {cluster.count}
          </span>
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[11px] font-bold whitespace-nowrap tabular-nums">
              {primaryLabel}
            </span>
            <span
              className={`text-[10px] font-medium whitespace-nowrap tabular-nums ${
                isDense
                  ? 'text-teal-100'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {secondaryLabel}
            </span>
          </div>
        </div>
      </AdvancedMarker>

      {isInfoOpen && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onCloseInfo}
          maxWidth={300}
        >
          <div className="p-1 text-slate-900 space-y-2 min-w-[240px]">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 leading-tight">
                  {cluster.count} Listings · {cluster.primaryNeighborhood}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                  Avg {formatPriceMarker(cluster.avgPrice)}
                  {cluster.priceSuffix} · {formatClusterCompactAmount(cluster.minPrice, false)}–
                  {formatClusterCompactAmount(cluster.maxPrice, false)}
                </div>
              </div>
              {!cluster.hasColocatedOnly && (
                <button
                  type="button"
                  onClick={() => onZoomCluster(cluster)}
                  className="px-2.5 py-1 rounded-lg bg-teal-50 text-[#0F766E] hover:bg-teal-100 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Zoom in
                </button>
              )}
            </div>

            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 pr-0.5">
              {cluster.items.map((item) => {
                const prop = item.data;
                const price = getPropertyListingPrice(prop);
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => {
                      onCloseInfo();
                      onSelectProperty(prop);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2 py-2 hover:bg-teal-50/70 rounded-lg text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-900 truncate">
                        {prop.title}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {prop.unitNumber} · {getListingUnitLabel(prop)} · {prop.neighborhood}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#0F766E] tabular-nums whitespace-nowrap">
                      {formatPriceMarker(price)}
                      {prop.mode === 'bnb' ? '/n' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface PropertyAdvancedMarkerProps {
  node: GeoClusterInput<Property>;
  isSelected: boolean;
  isInfoOpen: boolean;
  onSelect: (prop: Property) => void;
  onCloseInfo: () => void;
}

const PropertyAdvancedMarker: React.FC<PropertyAdvancedMarkerProps> = ({
  node,
  isSelected,
  isInfoOpen,
  onSelect,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const prop = node.data;
  const displayPrice = getPropertyListingPrice(prop);
  const activePromo = PromotionsDb.getActiveCampaignForProperty(prop.id);
  const isSponsored = PromotionsDb.hasSyncedBackend()
    ? Boolean(activePromo)
    : Boolean(activePromo || prop.isSponsored);
  const badgeLabel = activePromo?.badgeLabel || 'Featured';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: node.lat, lng: node.lng }}
        zIndex={isSelected ? 90 : isSponsored ? 50 : 20}
        onClick={() => onSelect(prop)}
        title={`${isSponsored ? `[${badgeLabel}] ` : ''}${prop.title} · ${prop.neighborhood} (${formatPriceMarker(displayPrice)}${prop.mode === 'bnb' ? '/night' : '/mo'})`}
      >
        <div
          className={`relative flex flex-col items-center cursor-pointer transition-all duration-150 ${
            isSelected ? 'scale-110' : 'hover:scale-105'
          }`}
        >
          <div
            className={`relative flex items-center gap-1 px-2.5 py-1 rounded-full text-xs whitespace-nowrap border transition-shadow ${
              isSelected
                ? 'bg-[#0F766E] text-white border-teal-300 shadow-[0_8px_22px_rgb(15,118,110,0.42)] ring-2 ring-teal-300/60 font-bold'
                : isSponsored
                ? 'bg-amber-50 dark:bg-[#1E1B16] text-amber-950 dark:text-amber-100 border-amber-400/90 dark:border-amber-500/70 shadow-[0_4px_14px_rgb(15,23,42,0.16)] font-bold'
                : 'bg-white/95 dark:bg-[#0F172A]/95 text-[#0F172A] dark:text-[#F8FAFC] border-slate-200/90 dark:border-white/18 shadow-[0_4px_14px_rgb(15,23,42,0.16)] font-semibold'
            }`}
          >
            <span className="tabular-nums text-[11px] tracking-tight leading-none">
              {formatPriceMarker(displayPrice)}
              {prop.mode === 'bnb' ? '/n' : ''}
            </span>
          </div>
        </div>
      </AdvancedMarker>

      {isInfoOpen && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onCloseInfo}
          maxWidth={270}
        >
          <div className="p-1 text-slate-900 space-y-1.5 min-w-[210px]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {isSponsored && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block mb-0.5">
                    {badgeLabel}
                  </span>
                )}
                <div className="text-xs font-bold text-slate-900 leading-tight truncate">
                  {prop.title} · {prop.unitNumber}
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                  <span className="truncate">{prop.neighborhood}, {prop.city}</span>
                </div>
              </div>
              <span className="text-xs font-bold text-[#0F766E] whitespace-nowrap tabular-nums shrink-0">
                {formatPriceMarker(displayPrice)}
                {getPriceSuffix(prop)}
              </span>
            </div>

            {isCommercialProperty(prop) ? (
              <div className="flex items-center gap-2 text-[11px] text-slate-600 pt-1.5 border-t border-slate-100">
                <span className="font-semibold text-slate-800">{getListingUnitLabel(prop)}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{formatListingPrimarySpec(prop)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-3 text-[11px] text-slate-600 pt-1.5 border-t border-slate-100">
                <span className="inline-flex items-center gap-1">
                  <BedDouble className="w-3 h-3 text-slate-400" />
                  {prop.bedrooms === 0 ? 'Studio/Bedsitter' : `${prop.bedrooms} Bed`}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Bath className="w-3 h-3 text-slate-400" />
                  {prop.bathrooms} Bath
                </span>
              </div>
            )}

            <div className="text-[11px] text-emerald-700 font-medium">
              {prop.instantTourAvailable ? 'Instant Viewing Available' : prop.availableDate}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface AmenityAdvancedMarkerProps {
  pin: SafetyAmenityPin;
  isDark: boolean;
  isSelected: boolean;
  referenceLat: number;
  referenceLng: number;
  referenceLabel: string;
  onSelect: (pin: SafetyAmenityPin) => void;
  onClose: () => void;
}

const AmenityAdvancedMarker: React.FC<AmenityAdvancedMarkerProps> = ({
  pin,
  isDark,
  isSelected,
  referenceLat,
  referenceLng,
  referenceLabel,
  onSelect,
  onClose,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = SAFETY_AMENITY_META[pin.category];
  const distKm = calcHaversineKm(referenceLat, referenceLng, pin.lat, pin.lng);
  const travel = estimateAmenityTravel(distKm);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pin.lat, lng: pin.lng }}
        zIndex={isSelected ? 88 : 30}
        onClick={() => onSelect(pin)}
        title={`${meta.singularLabel}: ${pin.name} (${formatDistanceKm(distKm)})`}
      >
        <div
          className={`w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center text-white cursor-pointer transition-transform duration-150 hover:scale-110 ${
            isSelected ? `scale-115 ring-2 ${meta.ringClass}` : ''
          }`}
          style={{ backgroundColor: isDark ? meta.darkHex : meta.hex }}
        >
          {pin.category === 'police' ? (
            <Shield className="w-3.5 h-3.5" />
          ) : pin.category === 'hospital' ? (
            <HeartPulse className="w-3.5 h-3.5" />
          ) : (
            <ShoppingCart className="w-3.5 h-3.5" />
          )}
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onClose}
          maxWidth={270}
        >
          <div className="p-1 text-slate-900 space-y-1.5 min-w-[210px]">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-white"
                style={{ backgroundColor: meta.hex }}
              >
                {meta.singularLabel}
              </span>
              {typeof pin.rating === 'number' && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 tabular-nums">
                  <Star className="w-3 h-3 fill-current" />
                  {pin.rating.toFixed(1)}
                  {typeof pin.userRatingCount === 'number' && (
                    <span className="text-[10px] font-normal text-slate-500">
                      ({pin.userRatingCount})
                    </span>
                  )}
                </span>
              )}
            </div>

            <div className="text-xs font-bold text-slate-900 leading-snug">
              {pin.name}
            </div>

            {pin.address && (
              <div className="text-[11px] text-slate-500 flex items-start gap-1">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                <span>{pin.address}</span>
              </div>
            )}

            <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-700 font-semibold tabular-nums">
              {formatDistanceKm(distKm)} from {referenceLabel} · {travel.summary}
            </div>

            <a
              href={buildAmenityMapsLink(pin)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline pt-0.5"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapCameraSynchronizerProps {
  selectedProperty: Property | null;
  nodes: GeoClusterInput<Property>[];
  onMapReady: (map: google.maps.Map | null) => void;
}

const MapCameraSynchronizer: React.FC<MapCameraSynchronizerProps> = ({
  selectedProperty,
  nodes,
  onMapReady,
}) => {
  const map = useMap();
  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;
  const lastPannedKeyRef = useRef<string>('');

  useEffect(() => {
    onMapReadyRef.current(map);
  }, [map]);

  useEffect(() => {
    if (!map || !selectedProperty) return;
    const matched = nodes.find((n) => n.data.id === selectedProperty.id);
    if (matched) {
      const nextKey = `${selectedProperty.id}:${matched.lat.toFixed(5)}:${matched.lng.toFixed(5)}`;
      if (lastPannedKeyRef.current === nextKey) return;
      lastPannedKeyRef.current = nextKey;
      map.panTo({ lat: matched.lat, lng: matched.lng });
    }
  }, [map, selectedProperty, nodes]);

  return null;
};

export const InteractiveRadarMap: React.FC<InteractiveRadarMapProps> = ({
  properties,
  marketProperties,
  selectedProperty,
  onSelectProperty,
  userCoords = { x: 50, y: 50 },
  caretakers = [],
  onSearchThisArea,
  isSearchingArea = false,
  isLoading = false,
  activeNeighborhood = null,
  onSelectNeighborhood,
  userGpsCoords = null,
  focusAreaCoords = null,
}) => {
  const { isDark } = useTheme();
  const hasApiKey = useMapsConfigured();
  const apiStatus = useApiLoadingStatus();
  const { isOnline, captureViewportTiles } = useRoomeeMapCache();

  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [isMapCanvasSettled, setIsMapCanvasSettled] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(13);
  const [cameraCenter, setCameraCenter] = useState<google.maps.LatLngLiteral>(
    () => focusAreaCoords || NAIROBI_CENTER
  );
  const [showSearchAreaBtn, setShowSearchAreaBtn] = useState<boolean>(false);
  const [isClusteringEnabled, setIsClusteringEnabled] = useState<boolean>(true);
  const [clusterMetric, setClusterMetric] = useState<ClusterPriceMetric>('avg');
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const [infoPropertyId, setInfoPropertyId] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');

  // D3 Rental Affordability Heatmap & Unified Map Layers Dock state
  const [isHeatmapEnabled, setIsHeatmapEnabled] = useState<boolean>(true);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('affordability');
  const [heatmapScope, setHeatmapScope] = useState<HeatmapScope>('market');
  const [hoveredEstimate, setHoveredEstimate] =
    useState<LocalAffordabilityEstimate | null>(null);
  const [focusedHoodName, setFocusedHoodName] = useState<string | null>(null);
  const [activeHudTab, setActiveHudTab] = useState<
    'heatmap' | 'clusters' | 'safety' | null
  >(null);

  // Filterable Neighborhood Safety & Essential Amenities state (Police, Hospitals, Supermarkets)
  const [isSafetyLayerEnabled, setIsSafetyLayerEnabled] = useState<boolean>(true);
  const [amenityVisibility, setAmenityVisibility] =
    useState<SafetyAmenityVisibility>(DEFAULT_SAFETY_VISIBILITY);
  const [selectedAmenityId, setSelectedAmenityId] = useState<string | null>(null);
  const [googlePlacesPins, setGooglePlacesPins] = useState<SafetyAmenityPin[]>([]);
  const [googlePlacesUnavailable, setGooglePlacesUnavailable] =
    useState<boolean>(false);

  const baselineProperties = useMemo(
    () =>
      marketProperties && marketProperties.length > 0
        ? marketProperties
        : properties,
    [marketProperties, properties]
  );

  const heatmapSourceProperties = useMemo(() => {
    if (heatmapScope === 'filtered' && properties.length > 0) {
      return properties;
    }
    return baselineProperties;
  }, [heatmapScope, properties, baselineProperties]);

  const neighborhoodStats = useMemo(
    () => computeNeighborhoodStats(heatmapSourceProperties, properties),
    [heatmapSourceProperties, properties]
  );

  const activeOrFocusedNeighborhood = useMemo(() => {
    const query = (activeNeighborhood || focusedHoodName || '').trim().toLowerCase();
    if (!query) return null;
    return (
      neighborhoodStats.find(
        (n) =>
          n.name.toLowerCase() === query ||
          n.name.toLowerCase().includes(query) ||
          query.includes(n.name.toLowerCase())
      ) || null
    );
  }, [activeNeighborhood, focusedHoodName, neighborhoodStats]);

  const marketSummary = useMemo(() => {
    const rents = heatmapSourceProperties.map((p) => p.rentMonthly).sort((a, b) => a - b);
    if (rents.length === 0) {
      return { min: 0, median: 0, max: 0, count: 0 };
    }
    const mid = Math.floor(rents.length / 2);
    const median =
      rents.length % 2 === 0
        ? Math.round((rents[mid - 1] + rents[mid]) / 2)
        : rents[mid];
    return {
      min: rents[0],
      median,
      max: rents[rents.length - 1],
      count: rents.length,
    };
  }, [heatmapSourceProperties]);

  const handleNeighborhoodFocus = useCallback(
    (hood: NeighborhoodAffordabilityStat) => {
      const isSameActive =
        activeNeighborhood &&
        (hood.name.toLowerCase().includes(activeNeighborhood.toLowerCase()) ||
          activeNeighborhood.toLowerCase().includes(hood.name.toLowerCase()));

      if (isSameActive) {
        setFocusedHoodName(null);
        onSelectNeighborhood?.(null);
        setCameraCenter(NAIROBI_CENTER);
        setCurrentZoom(13);
        if (mapInstance) {
          mapInstance.panTo(NAIROBI_CENTER);
          mapInstance.setZoom(13);
        }
        return;
      }

      setFocusedHoodName(hood.name);
      const nextCenter = { lat: hood.lat, lng: hood.lng };
      const targetZoom = Math.max((mapInstance?.getZoom() ?? currentZoom) || 13, 13.8);
      setCameraCenter(nextCenter);
      setCurrentZoom(targetZoom);
      if (mapInstance) {
        mapInstance.panTo(nextCenter);
        mapInstance.setZoom(targetZoom);
      }
      if (onSelectNeighborhood) {
        const filterKeyword =
          hood.name === 'Parklands / CBD' ? 'Parklands' : hood.name;
        onSelectNeighborhood(filterKeyword);
      }
    },
    [activeNeighborhood, currentZoom, mapInstance, onSelectNeighborhood]
  );

  const geoNodes = useMemo<GeoClusterInput<Property>[]>(
    () =>
      properties.map((p, idx) => {
        const coords = getEffectivePropertyCoords(p, idx, NAIROBI_CENTER);
        return {
          id: p.id,
          lat: coords.lat,
          lng: coords.lng,
          price: getPropertyListingPrice(p),
          neighborhood: p.neighborhood,
          mode: p.mode || 'rent',
          isVerified: p.isVerified,
          instantAvailable: p.instantTourAvailable || p.instantBook,
          data: p,
        };
      }),
    [properties]
  );

  const quantizedZoom = Math.round(currentZoom * 4) / 4;
  const dynamicClusters = useMemo<DynamicGeoCluster<Property>[]>(
    () =>
      clusterNodesByZoom({
        nodes: geoNodes,
        zoom: quantizedZoom,
        enabled: isClusteringEnabled,
      }),
    [geoNodes, quantizedZoom, isClusteringEnabled]
  );

  const multiUnitClusterCount = useMemo(
    () => dynamicClusters.filter((c) => c.isCluster).length,
    [dynamicClusters]
  );

  const hunterLatLng = useMemo<google.maps.LatLngLiteral>(() => {
    if (userGpsCoords) {
      return {
        lat: userGpsCoords.lat,
        lng: userGpsCoords.lng,
      };
    }
    const offsetLat = ((userCoords?.y ?? 50) - 50) * -0.0008;
    const offsetLng = ((userCoords?.x ?? 50) - 50) * 0.0008;
    return {
      lat: NAIROBI_CENTER.lat + offsetLat,
      lng: NAIROBI_CENTER.lng + offsetLng,
    };
  }, [userCoords, userGpsCoords]);

  const isFailed =
    !hasApiKey ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;
  const useCachedFallback = !isOnline || isFailed;
  const offlineReason: 'offline' | 'api_failed' | 'unconfigured' = !isOnline
    ? 'offline'
    : !hasApiKey
    ? 'unconfigured'
    : 'api_failed';

  const safetyReference = useMemo<{
    lat: number;
    lng: number;
    label: string;
  }>(() => {
    if (selectedProperty) {
      const matched = geoNodes.find((n) => n.id === selectedProperty.id);
      if (matched) {
        return {
          lat: matched.lat,
          lng: matched.lng,
          label: selectedProperty.title.split('·')[0].trim(),
        };
      }
    }
    if (activeOrFocusedNeighborhood) {
      return {
        lat: activeOrFocusedNeighborhood.lat,
        lng: activeOrFocusedNeighborhood.lng,
        label: activeOrFocusedNeighborhood.name,
      };
    }
    if (focusAreaCoords) {
      return {
        lat: focusAreaCoords.lat,
        lng: focusAreaCoords.lng,
        label: 'Your Location',
      };
    }
    return {
      lat: cameraCenter.lat,
      lng: cameraCenter.lng,
      label: 'Map Focus',
    };
  }, [
    selectedProperty,
    geoNodes,
    activeOrFocusedNeighborhood,
    focusAreaCoords,
    cameraCenter.lat,
    cameraCenter.lng,
  ]);

  const {
    pins: amenityPins,
    groundingSummary,
    groundingLinks,
    attribution: amenityAttribution,
    isLoadingAmenities,
  } = useSafetyAmenitiesData({
    centerLat: cameraCenter.lat,
    centerLng: cameraCenter.lng,
    enabled: isSafetyLayerEnabled,
    preferGooglePlaces: !useCachedFallback,
    googlePlacesPins,
    googlePlacesUnavailable,
  });

  const visibleAmenityPins = useMemo(
    () =>
      isSafetyLayerEnabled
        ? amenityPins.filter((p) => amenityVisibility[p.category])
        : [],
    [isSafetyLayerEnabled, amenityPins, amenityVisibility]
  );

  const visibleAmenityCount = visibleAmenityPins.length;
  const activeAmenityCategoryCount = useMemo(
    () =>
      SAFETY_AMENITY_CATEGORIES.filter((cat) => amenityVisibility[cat]).length,
    [amenityVisibility]
  );

  const safetyInsight = useMemo(
    () =>
      computeSafetyEssentialsInsight({
        pins: amenityPins,
        referenceLat: safetyReference.lat,
        referenceLng: safetyReference.lng,
        referenceLabel: safetyReference.label,
      }),
    [
      amenityPins,
      safetyReference.lat,
      safetyReference.lng,
      safetyReference.label,
    ]
  );

  const handleToggleAmenityCategory = useCallback(
    (category: SafetyAmenityCategory) => {
      setAmenityVisibility((prev) => ({
        ...prev,
        [category]: !prev[category],
      }));
      setSelectedAmenityId(null);
    },
    []
  );

  const handleSetAllAmenities = useCallback((enabled: boolean) => {
    setAmenityVisibility({
      police: enabled,
      hospital: enabled,
      supermarket: enabled,
    });
    setSelectedAmenityId(null);
  }, []);

  const handleFocusAmenityPin = useCallback(
    (pin: SafetyAmenityPin) => {
      setIsSafetyLayerEnabled(true);
      setAmenityVisibility((prev) => ({ ...prev, [pin.category]: true }));
      setInfoPropertyId(null);
      setActiveClusterId(null);
      setSelectedAmenityId(pin.id);
      const nextCenter = { lat: pin.lat, lng: pin.lng };
      const targetZoom = Math.max(currentZoom, 14.5);
      setCameraCenter(nextCenter);
      setCurrentZoom(targetZoom);
      if (mapInstance) {
        mapInstance.panTo(nextCenter);
        mapInstance.setZoom(targetZoom);
      }
      setActiveHudTab(null);
    },
    [currentZoom, mapInstance]
  );

  const handleSelectAmenity = useCallback((pin: SafetyAmenityPin | null) => {
    if (!pin) {
      setSelectedAmenityId(null);
      return;
    }
    setInfoPropertyId(null);
    setActiveClusterId(null);
    setSelectedAmenityId((prev) => (prev === pin.id ? null : pin.id));
  }, []);

  const lastFocusKeyRef = useRef<string>(
    focusAreaCoords ? `${focusAreaCoords.lat.toFixed(5)}:${focusAreaCoords.lng.toFixed(5)}` : ''
  );

  useEffect(() => {
    if (!focusAreaCoords) return;
    const nextKey = `${focusAreaCoords.lat.toFixed(5)}:${focusAreaCoords.lng.toFixed(5)}`;
    if (lastFocusKeyRef.current === nextKey) {
      if (mapInstance) {
        mapInstance.panTo(focusAreaCoords);
      }
      return;
    }
    lastFocusKeyRef.current = nextKey;
    setCameraCenter(focusAreaCoords);
    setShowSearchAreaBtn(false);
    if (mapInstance) {
      mapInstance.panTo(focusAreaCoords);
    }
  }, [focusAreaCoords, mapInstance]);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    const nextCenter = ev.detail.center;
    const nextZoom = ev.detail.zoom;
    setCameraCenter(nextCenter);
    setCurrentZoom(nextZoom);
    setActiveHudTab(null);

    const movedDistance = Math.hypot(
      nextCenter.lat - NAIROBI_CENTER.lat,
      nextCenter.lng - NAIROBI_CENTER.lng
    );
    if (movedDistance > 0.004 || Math.abs(nextZoom - 13) > 0.4) {
      setShowSearchAreaBtn(true);
    }
  }, []);

  const handleSearchClick = () => {
    setShowSearchAreaBtn(false);
    const panOffset = {
      x: Math.round((cameraCenter.lng - NAIROBI_CENTER.lng) * 2000),
      y: Math.round((cameraCenter.lat - NAIROBI_CENTER.lat) * -2000),
    };
    const zoomScale = Number((currentZoom / 13).toFixed(2));
    onSearchThisArea(panOffset, zoomScale);
  };

  const handleZoomIn = () => {
    const z = mapInstance ? mapInstance.getZoom() ?? currentZoom : currentZoom;
    const next = Math.min(z + 1, 19);
    if (mapInstance) mapInstance.setZoom(next);
    setCurrentZoom(next);
    setActiveClusterId(null);
    setShowSearchAreaBtn(true);
  };

  const handleZoomOut = () => {
    const z = mapInstance ? mapInstance.getZoom() ?? currentZoom : currentZoom;
    const next = Math.max(z - 1, 9);
    if (mapInstance) mapInstance.setZoom(next);
    setCurrentZoom(next);
    setActiveClusterId(null);
    setShowSearchAreaBtn(true);
  };

  const handleRecenter = () => {
    const targetCenter = focusAreaCoords || NAIROBI_CENTER;
    if (mapInstance) {
      mapInstance.panTo(targetCenter);
      mapInstance.setZoom(13);
    }
    setCurrentZoom(13);
    setCameraCenter(targetCenter);
    setActiveClusterId(null);
    setShowSearchAreaBtn(false);
  };

  const handleZoomCluster = useCallback(
    (cluster: DynamicGeoCluster<Property>) => {
      setInfoPropertyId(null);
      setActiveClusterId(null);
      const targetZoom = Math.min(
        16.8,
        Math.max(currentZoom + 1.5, cluster.expansionZoom)
      );
      const targetCenter = { lat: cluster.lat, lng: cluster.lng };
      if (mapInstance) {
        mapInstance.panTo(targetCenter);
        mapInstance.setZoom(targetZoom);
      }
      setCameraCenter(targetCenter);
      setCurrentZoom(targetZoom);
      setShowSearchAreaBtn(true);
    },
    [currentZoom, mapInstance]
  );

  const handleClusterClick = useCallback(
    (cluster: DynamicGeoCluster<Property>) => {
      setInfoPropertyId(null);
      setSelectedAmenityId(null);
      if (!cluster.hasColocatedOnly && currentZoom < 16) {
        handleZoomCluster(cluster);
      } else {
        setActiveClusterId((prev) => (prev === cluster.id ? null : cluster.id));
      }
    },
    [currentZoom, handleZoomCluster]
  );

  const handleMarkerSelect = useCallback(
    (prop: Property) => {
      setActiveClusterId(null);
      setSelectedAmenityId(null);
      setInfoPropertyId(prop.id);
      const activePromo = PromotionsDb.getActiveCampaignForProperty(prop.id);
      if (activePromo) {
        void promotionClient.recordAnalyticsEvent({
          campaignId: activePromo.id,
          listingId: prop.id,
          eventType: 'LISTING_VIEW',
          surface: 'SPONSORED_MAP_MARKER',
        });
      }
      onSelectProperty(prop);
    },
    [onSelectProperty]
  );

  const recordedImpressionsRef = useRef<Set<string>>(new Set());

  // Record map marker impression when promoted listings render on radar
  useEffect(() => {
    if (isLoading || properties.length === 0) return;
    for (const p of properties) {
      const activePromo = PromotionsDb.getActiveCampaignForProperty(p.id);
      if (activePromo) {
        const key = `${activePromo.id}:${p.id}`;
        if (recordedImpressionsRef.current.has(key)) continue;
        recordedImpressionsRef.current.add(key);
        void promotionClient.recordAnalyticsEvent({
          campaignId: activePromo.id,
          listingId: p.id,
          eventType: 'IMPRESSION',
          surface: 'SPONSORED_MAP_MARKER',
        });
      }
    }
  }, [isLoading, properties]);

  const lastCaptureKeyRef = useRef<string>('');

  // Passively store recent map tiles & property coordinates in RoomeeMapsProvider cache
  useEffect(() => {
    const nodeSig = geoNodes
      .map((n) => `${n.id}:${n.lat.toFixed(5)}:${n.lng.toFixed(5)}`)
      .join('|');
    const captureKey = `${cameraCenter.lat.toFixed(4)},${cameraCenter.lng.toFixed(4)},${currentZoom.toFixed(2)},${mapTypeId},${isDark},${nodeSig}`;
    if (lastCaptureKeyRef.current === captureKey) return;

    const timer = window.setTimeout(() => {
      lastCaptureKeyRef.current = captureKey;
      const w = typeof window !== 'undefined' ? Math.min(window.innerWidth, 1200) : 800;
      const h = typeof window !== 'undefined' ? Math.min(window.innerHeight, 720) : 520;
      void captureViewportTiles({
        center: cameraCenter,
        zoom: currentZoom,
        width: w,
        height: h,
        mapType: mapTypeId,
        isDark,
        properties: geoNodes.map((n) => ({
          id: n.data.id,
          title: n.data.title,
          unitNumber: n.data.unitNumber,
          neighborhood: n.data.neighborhood,
          city: n.data.city || 'Nairobi',
          rentMonthly: n.data.rentMonthly,
          bedrooms: n.data.bedrooms,
          bathrooms: n.data.bathrooms,
          lat: n.lat,
          lng: n.lng,
          isSponsored: n.data.isSponsored,
          instantTourAvailable: n.data.instantTourAvailable,
          availableDate: n.data.availableDate,
          cachedAt: Date.now(),
        })),
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [cameraCenter, currentZoom, mapTypeId, isDark, geoNodes, captureViewportTiles]);

  // Ensure initial Google Map skeleton settles cleanly once map instance or fallback timer resolves
  useEffect(() => {
    if (useCachedFallback) {
      setIsMapCanvasSettled(true);
      return;
    }
    if (!mapInstance) return;
    const safetyTimer = window.setTimeout(() => {
      setIsMapCanvasSettled(true);
    }, 950);
    return () => window.clearTimeout(safetyTimer);
  }, [mapInstance, useCachedFallback]);

  const isSdkInitializing =
    !useCachedFallback &&
    (apiStatus === APILoadingStatus.LOADING ||
      apiStatus === APILoadingStatus.NOT_LOADED ||
      !isMapCanvasSettled);
  const showInitialMapSkeleton =
    isSdkInitializing || (isLoading && !isMapCanvasSettled);
  const showRefreshMapSkeleton = !showInitialMapSkeleton && (isLoading || isSearchingArea);

  const hasFilterDifference =
    baselineProperties.length > 0 &&
    properties.length !== baselineProperties.length;

  return (
    <div
      className={`relative w-full h-full min-h-0 overflow-hidden select-none isolate transition-colors duration-200 ${
        isDark ? 'bg-[#0B1220]' : 'bg-[#F8FAFC]'
      }`}
    >
      {/* Unified Floating Map Layers Dock (consistent, airy & responsive across mobile, tablet & desktop) */}
      <div className="absolute top-3 left-3 right-16 md:right-auto z-20 flex flex-col items-start gap-2 pointer-events-none">
        {/* Single-Row Translucent Pill Bar */}
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-xl border border-slate-200/85 dark:border-white/12 shadow-[0_8px_28px_rgb(15,23,42,0.10)] dark:shadow-[0_12px_32px_rgb(2,6,23,0.5)] max-w-full overflow-x-auto no-scrollbar">
          {!isFailed && (
            <button
              type="button"
              onClick={() =>
                setActiveHudTab((prev) => (prev === 'heatmap' ? null : 'heatmap'))
              }
              aria-expanded={activeHudTab === 'heatmap'}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeHudTab === 'heatmap'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : isHeatmapEnabled
                  ? 'bg-teal-500/12 dark:bg-teal-400/12 text-[#0F766E] dark:text-teal-300 hover:bg-teal-500/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <Flame
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeHudTab === 'heatmap'
                    ? 'text-teal-100'
                    : isHeatmapEnabled
                    ? 'text-[#0F766E] dark:text-teal-400'
                    : 'text-slate-400'
                }`}
              />
              <span>Heatmap</span>
              {isHeatmapEnabled && marketSummary.median > 0 && (
                <span
                  className={`hidden sm:inline text-[10px] font-bold tabular-nums ${
                    activeHudTab === 'heatmap'
                      ? 'text-teal-100'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  · {formatCompactKsh(marketSummary.median).replace('KSh ', '')}
                </span>
              )}
              <ChevronDown
                className={`w-3 h-3 shrink-0 transition-transform ${
                  activeHudTab === 'heatmap' ? 'rotate-180' : 'opacity-65'
                }`}
              />
            </button>
          )}

          {properties.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setActiveHudTab((prev) => (prev === 'clusters' ? null : 'clusters'))
              }
              aria-expanded={activeHudTab === 'clusters'}
              className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeHudTab === 'clusters'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <Layers
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeHudTab === 'clusters'
                    ? 'text-teal-100'
                    : 'text-[#0F766E] dark:text-teal-400'
                }`}
              />
              <span className="tabular-nums">
                {isClusteringEnabled
                  ? multiUnitClusterCount > 0
                    ? `${multiUnitClusterCount} ${multiUnitClusterCount === 1 ? 'cluster' : 'clusters'}`
                    : `${geoNodes.length} pins`
                  : `${geoNodes.length} pins`}
              </span>
              <ChevronDown
                className={`w-3 h-3 shrink-0 transition-transform ${
                  activeHudTab === 'clusters' ? 'rotate-180' : 'opacity-65'
                }`}
              />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setActiveHudTab((prev) => (prev === 'safety' ? null : 'safety'))
            }
            aria-expanded={activeHudTab === 'safety'}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeHudTab === 'safety'
                ? 'bg-[#0F766E] text-white shadow-xs'
                : isSafetyLayerEnabled
                ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                activeHudTab === 'safety'
                  ? 'text-teal-100'
                  : isSafetyLayerEnabled
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="tabular-nums">
              Safety {isSafetyLayerEnabled ? `(${visibleAmenityCount})` : 'Off'}
            </span>
            <ChevronDown
              className={`w-3 h-3 shrink-0 transition-transform ${
                activeHudTab === 'safety' ? 'rotate-180' : 'opacity-65'
              }`}
            />
          </button>
        </div>

        {/* Live Cursor / Active Neighborhood Compact Strip (visible at rest without blocking map) */}
        {!activeHudTab && isHeatmapEnabled && !isFailed && (hoveredEstimate || activeOrFocusedNeighborhood) && (
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border border-slate-200/85 dark:border-white/12 shadow-md text-[11px] max-w-full">
            {hoveredEstimate ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {hoveredEstimate.nearestNeighborhood?.name || 'Local Area'}
                </span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="font-bold text-[#0F766E] dark:text-teal-300 tabular-nums whitespace-nowrap">
                  Est. {formatCompactKsh(hoveredEstimate.estimatedRent)}/mo
                </span>
                <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  ({hoveredEstimate.band.label})
                </span>
              </>
            ) : activeOrFocusedNeighborhood ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {activeOrFocusedNeighborhood.name}
                </span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="font-bold text-[#0F766E] dark:text-teal-300 tabular-nums whitespace-nowrap">
                  Med {formatCompactKsh(activeOrFocusedNeighborhood.medianRent)}
                </span>
                <span className="hidden sm:inline text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  · {activeOrFocusedNeighborhood.totalCount} {activeOrFocusedNeighborhood.totalCount === 1 ? 'unit' : 'units'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedHoodName(null);
                    onSelectNeighborhood?.(null);
                  }}
                  className="ml-0.5 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  aria-label="Clear focused neighborhood"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            ) : null}
          </div>
        )}

        {/* Unified Single-Open Expandable Drawer (Heatmap / Clusters / Safety) */}
        {activeHudTab === 'heatmap' && !isFailed && (
          <div className="pointer-events-auto w-[300px] sm:w-[336px] max-w-full max-h-[46vh] overflow-y-auto bg-white/94 dark:bg-[#0F172A]/94 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 space-y-2.5 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  Affordability Heatmap
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsHeatmapEnabled((prev) => !prev)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    isHeatmapEnabled
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {isHeatmapEnabled ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveHudTab(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close heatmap panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isHeatmapEnabled ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/90 rounded-xl flex-1">
                    <button
                      type="button"
                      onClick={() => setHeatmapMode('affordability')}
                      className={`flex-1 min-h-[32px] py-1 px-2 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        heatmapMode === 'affordability'
                          ? 'bg-white dark:bg-[#0B1220] text-[#0F766E] dark:text-teal-300 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      Rent Tiers
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeatmapMode('density')}
                      className={`flex-1 min-h-[32px] py-1 px-2 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        heatmapMode === 'density'
                          ? 'bg-white dark:bg-[#0B1220] text-[#0F766E] dark:text-teal-300 shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      Supply Density
                    </button>
                  </div>
                  {hasFilterDifference && (
                    <button
                      type="button"
                      onClick={() =>
                        setHeatmapScope((prev) =>
                          prev === 'market' ? 'filtered' : 'market'
                        )
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
                    >
                      {heatmapScope === 'market' ? 'All City' : 'Filtered'}
                    </button>
                  )}
                </div>

                {heatmapMode === 'affordability' ? (
                  <div className="space-y-1.5">
                    <div
                      className="h-2 w-full rounded-full"
                      style={{
                        background:
                          'linear-gradient(90deg, #10B981 0%, #14B8A6 20%, #0EA5E9 45%, #F59E0B 70%, #F97316 85%, #E11D48 100%)',
                      }}
                    />
                    <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {AFFORDABILITY_BANDS.map((band) => (
                        <div key={band.id} className="flex items-center gap-1 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: band.color }}
                          />
                          <span className="truncate">{band.shortRange}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div
                      className="h-2 w-full rounded-full"
                      style={{
                        background: isDark
                          ? 'linear-gradient(90deg, #0F766E 0%, #14B8A6 30%, #38BDF8 60%, #FBBF24 82%, #FB7185 100%)'
                          : 'linear-gradient(90deg, #CCFBF1 0%, #2DD4BF 30%, #0D9488 60%, #0284C7 82%, #0F172A 100%)',
                      }}
                    />
                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Sparse listings</span>
                      <span>{marketSummary.count} units mapped</span>
                      <span>High supply</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
                  <span>
                    Range:{' '}
                    <strong className="text-slate-800 dark:text-slate-100">
                      {formatCompactKsh(marketSummary.min).replace('KSh ', '')}–
                      {formatCompactKsh(marketSummary.max).replace('KSh ', '')}
                    </strong>
                  </span>
                  <span>
                    Median:{' '}
                    <strong className="text-slate-800 dark:text-slate-100">
                      {formatCompactKsh(marketSummary.median)}/mo
                    </strong>
                  </span>
                </div>

                {neighborhoodStats.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-1.5">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                      Jump to neighborhood
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {neighborhoodStats.map((hood) => {
                        const isActive =
                          activeOrFocusedNeighborhood?.name === hood.name;
                        return (
                          <button
                            key={hood.name}
                            type="button"
                            onClick={() => {
                              handleNeighborhoodFocus(hood);
                              setActiveHudTab(null);
                            }}
                            className={`min-h-[32px] px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-[#0F766E] text-white border-[#0F766E] font-semibold'
                                : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-500 font-medium'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: isActive ? '#5EEAD4' : hood.color,
                              }}
                            />
                            <span>{hood.name}</span>
                            <span className="tabular-nums opacity-75">
                              {formatCompactKsh(hood.medianRent).replace('KSh ', '')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Heatmap layer is off. Turn it <strong>On</strong> above to explore neighborhood rent tiers and supply density.
              </p>
            )}
          </div>
        )}

        {activeHudTab === 'clusters' && properties.length > 0 && (
          <div className="pointer-events-auto w-[300px] sm:w-[320px] max-w-full bg-white/94 dark:bg-[#0F172A]/94 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate tabular-nums">
                  {isClusteringEnabled
                    ? `${multiUnitClusterCount} clusters · ${geoNodes.length} homes`
                    : `${geoNodes.length} individual pins`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  Zoom {currentZoom.toFixed(1)}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveHudTab(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close cluster panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Group nearby pins
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsClusteringEnabled((prev) => !prev);
                  setActiveClusterId(null);
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  isClusteringEnabled
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {isClusteringEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {isClusteringEnabled && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Cluster price badge
                </span>
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70"
                  role="group"
                  aria-label="Cluster aggregate pricing display"
                >
                  {(
                    [
                      { id: 'avg', label: 'Average' },
                      { id: 'range', label: 'Range' },
                      { id: 'min', label: 'From' },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setClusterMetric(option.id)}
                      className={`min-h-[34px] py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        clusterMetric === option.id
                          ? 'bg-[#0F766E] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeHudTab === 'safety' && (
          <div className="pointer-events-auto w-[300px] sm:w-[336px] max-w-full max-h-[46vh] overflow-y-auto bg-white/94 dark:bg-[#0F172A]/94 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 animate-fade-in">
            <SafetyAmenityHudPanel
              variant="embedded"
              isLayerEnabled={isSafetyLayerEnabled}
              onToggleLayer={() => {
                setIsSafetyLayerEnabled((prev) => !prev);
                setSelectedAmenityId(null);
              }}
              visibility={amenityVisibility}
              onToggleCategory={handleToggleAmenityCategory}
              onSetAllVisibility={handleSetAllAmenities}
              insight={safetyInsight}
              isExpanded={true}
              onToggleExpand={() => {}}
              onFocusPin={handleFocusAmenityPin}
              isLoading={isLoadingAmenities}
              attribution={amenityAttribution}
              groundingSummary={groundingSummary}
              groundingLinks={groundingLinks}
              onCloseMobile={() => setActiveHudTab(null)}
            />
          </div>
        )}
      </div>

      {/* Floating "Search this area" button (positioned clear of the unified top-left pill bar and right rail) */}
      {showSearchAreaBtn && !isFailed && !activeHudTab && (
        <div className="absolute top-[62px] xl:top-3.5 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            onClick={handleSearchClick}
            disabled={isSearchingArea}
            className="min-h-[40px] flex items-center gap-2 px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white rounded-full shadow-[0_10px_28px_rgb(15,118,110,0.35)] border border-teal-400/40 text-xs font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-teal-200 ${
                isSearchingArea ? 'animate-spin' : ''
              }`}
            />
            <span>{isSearchingArea ? 'Searching Area...' : 'Search this area'}</span>
          </button>
        </div>
      )}

      {useCachedFallback ? (
        <div className="relative z-0 isolate w-full h-full min-h-0">
          <CachedOfflineTileMap
            properties={properties}
            selectedProperty={selectedProperty}
            onSelectProperty={onSelectProperty}
            center={cameraCenter}
            zoom={currentZoom}
            onCameraChange={(nextCenter, nextZoom) => {
              setCameraCenter(nextCenter);
              setCurrentZoom(nextZoom);
              setShowSearchAreaBtn(true);
            }}
            mapTypeId={mapTypeId}
            isDark={isDark}
            userCoords={userCoords}
            offlineReason={offlineReason}
            clusteringEnabled={isClusteringEnabled}
            clusterMetric={clusterMetric}
            amenityPins={visibleAmenityPins}
            selectedAmenityId={selectedAmenityId}
            onSelectAmenity={handleSelectAmenity}
            safetyReference={safetyReference}
          />
        </div>
      ) : (
        <div className="relative z-0 isolate w-full h-full min-h-0">
          <GoogleMap
            id="roomee-hunter-google-map"
            defaultCenter={NAIROBI_CENTER}
            defaultZoom={13}
            mapId={GOOGLE_MAP_ID}
            mapTypeId={mapTypeId}
            colorScheme={isDark ? ColorScheme.DARK : ColorScheme.LIGHT}
            gestureHandling="greedy"
            disableDefaultUI={true}
            internalUsageAttributionIds={GOOGLE_MAPS_ATTRIBUTION_IDS}
            onCameraChanged={handleCameraChanged}
            onTilesLoaded={() => setIsMapCanvasSettled(true)}
            onIdle={() => setIsMapCanvasSettled(true)}
            onClick={() => {
              setInfoPropertyId(null);
              setActiveClusterId(null);
              setSelectedAmenityId(null);
              setActiveHudTab(null);
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <MapCameraSynchronizer
              selectedProperty={selectedProperty}
              nodes={geoNodes}
              onMapReady={setMapInstance}
            />

            {/* D3 Rental Affordability Heatmap Overlay synchronized with Google Maps projection */}
            <D3AffordabilityHeatmapOverlay
              properties={heatmapSourceProperties}
              filteredProperties={properties}
              enabled={isHeatmapEnabled}
              mode={heatmapMode}
              isDark={isDark}
              activeNeighborhood={activeOrFocusedNeighborhood?.name || null}
              onHoverEstimate={setHoveredEstimate}
              onSelectNeighborhood={handleNeighborhoodFocus}
            />

            {/* Hunter Current Location */}
            <AdvancedMarker
              position={hunterLatLng}
              zIndex={40}
              title="Your Current Location"
            >
              <div className="relative flex flex-col items-center pointer-events-none">
                <div className="relative flex items-center justify-center">
                  <div className="w-5 h-5 rounded-full bg-[#0F766E] border-2 border-white shadow-lg flex items-center justify-center ring-4 ring-teal-500/25">
                    <div className="w-2 h-2 rounded-full bg-white" />
                  </div>
                </div>
                <span className="mt-1 whitespace-nowrap bg-slate-900/90 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md shadow-xs">
                  You
                </span>
              </div>
            </AdvancedMarker>

            {/* Roaming Hosts */}
            {caretakers.map((ct, idx) => {
              const pos = HOST_NAIROBI_POSITIONS[idx % HOST_NAIROBI_POSITIONS.length];
              return (
                <AdvancedMarker
                  key={ct.id}
                  position={pos}
                  zIndex={15}
                  title={`${ct.name} · ${ct.role} (${ct.responseTime})`}
                >
                  <div className="relative flex flex-col items-center">
                    <div className="w-7 h-7 rounded-full border-2 border-[#14B8A6] p-0.5 bg-white dark:bg-[#0F172A] shadow-md overflow-hidden">
                      <img
                        src={ct.avatar}
                        alt={ct.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <span className="mt-0.5 bg-white/95 dark:bg-[#0F172A]/95 text-[10px] font-semibold text-[#0F172A] dark:text-slate-200 px-1.5 py-0.5 rounded-md shadow-xs border border-slate-200/80 dark:border-white/15 whitespace-nowrap">
                      {ct.name.split(' ')[0]}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* Dynamic Zoom-Responsive Property Clusters & Individual Markers */}
            {!isLoading &&
              !isSearchingArea &&
              dynamicClusters.map((cluster) => {
                if (!cluster.isCluster) {
                  const node = cluster.items[0];
                  return (
                    <PropertyAdvancedMarker
                      key={node.id}
                      node={node}
                      isSelected={selectedProperty?.id === node.id}
                      isInfoOpen={infoPropertyId === node.id}
                      onSelect={handleMarkerSelect}
                      onCloseInfo={() => setInfoPropertyId(null)}
                    />
                  );
                }

                const hasSelectedChild = Boolean(
                  selectedProperty &&
                    cluster.items.some((item) => item.id === selectedProperty.id)
                );

                return (
                  <ClusterAdvancedMarker
                    key={cluster.id}
                    cluster={cluster}
                    metric={clusterMetric}
                    hasSelectedChild={hasSelectedChild}
                    isInfoOpen={activeClusterId === cluster.id}
                    onClusterClick={handleClusterClick}
                    onZoomCluster={handleZoomCluster}
                    onSelectProperty={handleMarkerSelect}
                    onCloseInfo={() => setActiveClusterId(null)}
                  />
                );
              })}

            {/* Google Places API (New) Live Nearby Safety & Essentials Loader */}
            <GooglePlacesSafetyLayer
              centerLat={cameraCenter.lat}
              centerLng={cameraCenter.lng}
              enabled={isSafetyLayerEnabled && !useCachedFallback}
              onPlacesLoaded={(pins) => {
                setGooglePlacesPins(pins);
                if (pins.length > 0) setGooglePlacesUnavailable(false);
              }}
              onPlacesUnavailable={() => setGooglePlacesUnavailable(true)}
            />

            {/* Filterable Police, Hospital & Supermarket AdvancedMarkers */}
            {visibleAmenityPins.map((pin) => (
              <AmenityAdvancedMarker
                key={pin.id}
                pin={pin}
                isDark={isDark}
                isSelected={selectedAmenityId === pin.id}
                referenceLat={safetyReference.lat}
                referenceLng={safetyReference.lng}
                referenceLabel={safetyReference.label}
                onSelect={handleSelectAmenity}
                onClose={() => setSelectedAmenityId(null)}
              />
            ))}
          </GoogleMap>
        </div>
      )}

      {/* Initial Map / SDK Loading Skeleton & Area Refresh Skeleton Overlay */}
      {showInitialMapSkeleton && (
        <SearchMapSkeleton
          mode="initial"
          label={
            isSdkInitializing
              ? 'Loading Nairobi map tiles...'
              : 'Loading nearby property pins...'
          }
        />
      )}
      {showRefreshMapSkeleton && (
        <SearchMapSkeleton
          mode="refresh"
          label={
            isSearchingArea
              ? 'Searching listings in this area...'
              : 'Updating map listings...'
          }
        />
      )}

      {/* Floating Right Navigation Rail (40px touch-friendly buttons for Satellite, Zoom, Recenter) */}
      {(!useCachedFallback || properties.length > 0) && (
        <div className="absolute top-3 right-3 z-30 flex flex-col rounded-2xl overflow-hidden shadow-[0_8px_28px_rgb(15,23,42,0.12)] border border-slate-200/85 dark:border-white/12 divide-y divide-slate-200/70 dark:divide-white/10 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-xl">
          <button
            type="button"
            onClick={() =>
              setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
            }
            className={`w-10 h-10 flex items-center justify-center transition-colors cursor-pointer ${
              mapTypeId === 'hybrid'
                ? 'bg-[#0F766E] text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/10'
            }`}
            title={
              mapTypeId === 'roadmap'
                ? 'Switch to Satellite View'
                : 'Switch to Street View'
            }
            aria-label={
              mapTypeId === 'roadmap'
                ? 'Switch to Satellite View'
                : 'Switch to Street View'
            }
          >
            <Globe className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleZoomIn}
            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleZoomOut}
            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="w-10 h-10 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Recenter Nairobi"
            aria-label="Recenter Nairobi"
          >
            <Navigation className="w-4 h-4 rotate-45" />
          </button>
        </div>
      )}
    </div>
  );
};

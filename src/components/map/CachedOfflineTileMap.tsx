import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BedDouble,
  Bath,
  ExternalLink,
  HeartPulse,
  MapPin,
  Shield,
  ShoppingCart,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  SAFETY_AMENITY_META,
  SafetyAmenityPin,
} from '../../types/safetyAmenities.ts';
import {
  buildAmenityMapsLink,
  calcHaversineKm,
  estimateAmenityTravel,
  formatDistanceKm,
} from '../../utils/safetyAmenities.ts';
import {
  CachedMapTile,
  CachedMapType,
  CachedPropertyLocation,
  latLngToViewportPixel,
  latLngToWorldFraction,
  pixelDeltaToLatLng,
} from '../../services/mapTileCache.ts';
import {
  formatCacheAgeLabel,
  NAIROBI_CENTER,
  useRoomeeMapCache,
} from './GoogleMapsConfig.tsx';
import {
  ClusterPriceMetric,
  DynamicGeoCluster,
  GeoClusterInput,
  clusterNodesByZoom,
  getClusterPrimaryLabel,
  getClusterSecondaryLabel,
  getPropertyListingPrice,
} from '../../utils/mapClustering.ts';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import {
  isCommercialProperty,
  getListingUnitLabel,
  formatListingPrimarySpec,
} from '../../utils/propertyLabels.ts';

interface CachedOfflineTileMapProps {
  properties: Property[];
  selectedProperty: Property | null;
  onSelectProperty: (property: Property) => void;
  center: { lat: number; lng: number };
  zoom: number;
  onCameraChange: (center: { lat: number; lng: number }, zoom: number) => void;
  mapTypeId: CachedMapType;
  isDark: boolean;
  userCoords?: { x: number; y: number };
  offlineReason: 'offline' | 'api_failed' | 'unconfigured';
  clusteringEnabled?: boolean;
  clusterMetric?: ClusterPriceMetric;
  amenityPins?: SafetyAmenityPin[];
  selectedAmenityId?: string | null;
  onSelectAmenity?: (pin: SafetyAmenityPin | null) => void;
  safetyReference?: { lat: number; lng: number; label: string };
}

interface OfflineNodePayload {
  id: string;
  title: string;
  unitNumber: string;
  neighborhood: string;
  city: string;
  rentMonthly: number;
  displayPrice: number;
  mode: 'rent' | 'bnb' | 'buy' | 'commercial';
  propertyType?: string;
  bedrooms: number;
  bathrooms: number;
  lat: number;
  lng: number;
  isSponsored?: boolean;
  instantTourAvailable?: boolean;
  availableDate?: string;
  raw?: Property;
}

function formatCompactPrice(amount: number): string {
  if (amount >= 1000000) {
    const m = (amount / 1000000).toFixed(1).replace(/\.0$/, '');
    return `KSh ${m}M`;
  }
  if (amount >= 1000) {
    const k = Math.round(amount / 1000);
    return `KSh ${k}K`;
  }
  return `KSh ${amount}`;
}

export const CachedOfflineTileMap: React.FC<CachedOfflineTileMapProps> = ({
  properties,
  selectedProperty,
  onSelectProperty,
  center,
  zoom,
  onCameraChange,
  mapTypeId,
  isDark,
  userCoords = { x: 50, y: 50 },
  offlineReason,
  clusteringEnabled = true,
  clusterMetric = 'avg',
  amenityPins = [],
  selectedAmenityId = null,
  onSelectAmenity,
  safetyReference,
}) => {
  const {
    cachedProperties,
    lastSyncedAt,
    setCachedMapBrowsing,
    getTilesForViewport,
    captureViewportTiles,
  } = useRoomeeMapCache();

  useEffect(() => {
    setCachedMapBrowsing(true);
    return () => {
      setCachedMapBrowsing(false);
    };
  }, [setCachedMapBrowsing]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 480,
  });
  const [tiles, setTiles] = useState<Array<CachedMapTile & { fromCache: boolean }>>([]);
  const [infoPropertyId, setInfoPropertyId] = useState<string | null>(null);
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startCenter: { lat: number; lng: number };
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startCenter: center,
    moved: false,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load cached tiles for active viewport
  useEffect(() => {
    let active = true;
    void getTilesForViewport({
      center,
      zoom,
      width: viewportSize.width,
      height: viewportSize.height,
      mapType: mapTypeId,
      isDark,
    }).then((resolved) => {
      if (active) setTiles(resolved);
    });
    return () => {
      active = false;
    };
  }, [
    center,
    zoom,
    viewportSize.width,
    viewportSize.height,
    mapTypeId,
    isDark,
    getTilesForViewport,
  ]);

  // Hydrate missing properties from provider cache when offline
  const displayNodes = useMemo<OfflineNodePayload[]>(() => {
    const source: OfflineNodePayload[] = [];

    if (properties.length > 0) {
      properties.forEach((p, index) => {
        const hasValidLatLng =
          typeof p.lat === 'number' &&
          typeof p.lng === 'number' &&
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lng) &&
          Math.abs(p.lat) > 0.01 &&
          Math.abs(p.lng) > 0.01;
        const lat = hasValidLatLng
          ? (p.lat as number)
          : NAIROBI_CENTER.lat + ((p.yPercent ?? 50) - 50) * -0.0012;
        const lng = hasValidLatLng
          ? (p.lng as number)
          : NAIROBI_CENTER.lng + ((p.xPercent ?? 50) - 50) * 0.0015 + index * 0.001;

        source.push({
          id: p.id,
          title: p.title,
          unitNumber: p.unitNumber,
          neighborhood: p.neighborhood,
          city: p.city || 'Nairobi',
          rentMonthly: p.rentMonthly,
          displayPrice: getPropertyListingPrice(p),
          mode: p.mode || 'rent',
          propertyType: p.propertyType,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          lat,
          lng,
          isSponsored: PromotionsDb.hasSyncedBackend()
            ? Boolean(PromotionsDb.getActiveCampaignForProperty(p.id))
            : Boolean(PromotionsDb.getActiveCampaignForProperty(p.id) || p.isSponsored),
          instantTourAvailable: p.instantTourAvailable,
          availableDate: p.availableDate,
          raw: p,
        });
      });
      return source;
    }

    cachedProperties.forEach((cp: CachedPropertyLocation) => {
      source.push({
        id: cp.id,
        title: cp.title,
        unitNumber: cp.unitNumber,
        neighborhood: cp.neighborhood,
        city: cp.city || 'Nairobi',
        rentMonthly: cp.rentMonthly,
        displayPrice: cp.rentMonthly,
        mode: 'rent',
        bedrooms: cp.bedrooms,
        bathrooms: cp.bathrooms,
        lat: cp.lat,
        lng: cp.lng,
        isSponsored: PromotionsDb.hasSyncedBackend()
          ? Boolean(PromotionsDb.getActiveCampaignForProperty(cp.id))
          : Boolean(PromotionsDb.getActiveCampaignForProperty(cp.id) || cp.isSponsored),
        instantTourAvailable: cp.instantTourAvailable,
        availableDate: cp.availableDate,
      });
    });
    return source;
  }, [properties, cachedProperties]);

  const quantizedZoom = Math.round(zoom * 4) / 4;
  const clusters = useMemo<DynamicGeoCluster<OfflineNodePayload>[]>(() => {
    const inputs: GeoClusterInput<OfflineNodePayload>[] = displayNodes.map((n) => ({
      id: n.id,
      lat: n.lat,
      lng: n.lng,
      price: n.displayPrice,
      neighborhood: n.neighborhood,
      mode: n.mode,
      instantAvailable: n.instantTourAvailable,
      data: n,
    }));
    return clusterNodesByZoom({
      nodes: inputs,
      zoom: quantizedZoom,
      enabled: clusteringEnabled,
    });
  }, [displayNodes, quantizedZoom, clusteringEnabled]);

  const lastCaptureKeyRef = useRef<string>('');

  // Seed initial fallback tiles if none stored yet so intermittent drop immediately has tile geometry
  useEffect(() => {
    if (displayNodes.length === 0) return;
    const nodeSig = displayNodes
      .map((n) => `${n.id}:${n.lat.toFixed(5)}:${n.lng.toFixed(5)}`)
      .join('|');
    const captureKey = `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${zoom.toFixed(2)},${viewportSize.width}x${viewportSize.height},${mapTypeId},${isDark},${nodeSig}`;
    if (lastCaptureKeyRef.current === captureKey) return;
    lastCaptureKeyRef.current = captureKey;

    void captureViewportTiles({
      center,
      zoom,
      width: viewportSize.width,
      height: viewportSize.height,
      mapType: mapTypeId,
      isDark,
      properties: displayNodes.map((n) => ({
        id: n.id,
        title: n.title,
        unitNumber: n.unitNumber,
        neighborhood: n.neighborhood,
        city: n.city,
        rentMonthly: n.rentMonthly,
        bedrooms: n.bedrooms,
        bathrooms: n.bathrooms,
        lat: n.lat,
        lng: n.lng,
        isSponsored: n.isSponsored,
        instantTourAvailable: n.instantTourAvailable,
        availableDate: n.availableDate,
        cachedAt: Date.now(),
      })),
    });
  }, [center, zoom, viewportSize.width, viewportSize.height, mapTypeId, isDark, displayNodes, captureViewportTiles]);

  const integerZoom = Math.max(10, Math.min(18, Math.round(zoom)));
  const tileScaleFactor = 2 ** (zoom - integerZoom);
  const renderedTileSize = 256 * tileScaleFactor;
  const worldScaleAtCurrentZoom = 256 * 2 ** zoom;
  const originWorld = latLngToWorldFraction(center.lat, center.lng);

  const hunterPos = useMemo(() => {
    const hunterLat = NAIROBI_CENTER.lat + ((userCoords?.y ?? 50) - 50) * -0.0008;
    const hunterLng = NAIROBI_CENTER.lng + ((userCoords?.x ?? 50) - 50) * 0.0008;
    return latLngToViewportPixel(
      hunterLat,
      hunterLng,
      center,
      zoom,
      viewportSize.width,
      viewportSize.height
    );
  }, [userCoords, center, zoom, viewportSize.width, viewportSize.height]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('[data-map-pin="true"]')) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startCenter: center,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    if (Math.hypot(dx, dy) > 3) {
      dragStateRef.current.moved = true;
    }
    const nextCenter = pixelDeltaToLatLng(dx, dy, dragStateRef.current.startCenter, zoom);
    onCameraChange(nextCenter, zoom);
  };

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return;
    const didMove = dragStateRef.current.moved;
    dragStateRef.current.active = false;
    if (!didMove) {
      setInfoPropertyId(null);
      setActiveClusterId(null);
      onSelectAmenity?.(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.5 : -0.5;
    const nextZoom = Math.max(10, Math.min(17, Number((zoom + delta).toFixed(1))));
    if (nextZoom !== zoom) {
      onCameraChange(center, nextZoom);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      className={`relative w-full h-full min-h-[360px] overflow-hidden cursor-grab active:cursor-grabbing ${
        isDark ? 'bg-[#111927]' : 'bg-[#f3f5f8]'
      }`}
      aria-label="Cached property locations map"
    >
      {/* Mercator Cached Tile Layer */}
      <div className="absolute inset-0 pointer-events-none">
        {tiles.map((tile) => {
          const n = 2 ** tile.z;
          const tileLeft =
            viewportSize.width / 2 + (tile.x / n - originWorld.wx) * worldScaleAtCurrentZoom;
          const tileTop =
            viewportSize.height / 2 + (tile.y / n - originWorld.wy) * worldScaleAtCurrentZoom;

          return (
            <img
              key={tile.key}
              src={tile.dataUrl}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                left: `${tileLeft}px`,
                top: `${tileTop}px`,
                width: `${renderedTileSize + 0.75}px`,
                height: `${renderedTileSize + 0.75}px`,
              }}
              className="select-none"
            />
          );
        })}
      </div>

      {/* Hunter Current Location Pin */}
      <div
        className="absolute z-10 pointer-events-none -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
        style={{ left: `${hunterPos.px}px`, top: `${hunterPos.py}px` }}
      >
        <div className="relative w-5 h-5 rounded-full bg-[#0F766E] border-2 border-white shadow-lg flex items-center justify-center ring-4 ring-teal-500/25">
          <div className="w-2 h-2 rounded-full bg-white" />
        </div>
        <span className="mt-1 whitespace-nowrap bg-slate-900/90 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md shadow-xs">
          You
        </span>
      </div>

      {/* Dynamic Property Clusters & Individual Pins */}
      {clusters.map((cluster) => {
        const pos = latLngToViewportPixel(
          cluster.lat,
          cluster.lng,
          center,
          zoom,
          viewportSize.width,
          viewportSize.height
        );

        if (
          pos.px < -120 ||
          pos.px > viewportSize.width + 120 ||
          pos.py < -120 ||
          pos.py > viewportSize.height + 120
        ) {
          return null;
        }

        if (cluster.isCluster) {
          const containsSelected = cluster.items.some((item) => item.id === selectedProperty?.id);
          const isOpen = activeClusterId === cluster.id;
          const primaryLabel = getClusterPrimaryLabel(cluster, clusterMetric);
          const secondaryLabel = getClusterSecondaryLabel(cluster, clusterMetric);

          return (
            <div
              key={cluster.id}
              data-map-pin="true"
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${pos.px}px`,
                top: `${pos.py}px`,
                zIndex: isOpen ? 50 : containsSelected ? 40 : 32,
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!cluster.hasColocatedOnly && zoom < 16) {
                    const nextZoom = Math.min(17, Math.max(zoom + 1.5, cluster.expansionZoom));
                    setActiveClusterId(null);
                    onCameraChange({ lat: cluster.lat, lng: cluster.lng }, Number(nextZoom.toFixed(1)));
                  } else {
                    setActiveClusterId((prev) => (prev === cluster.id ? null : cluster.id));
                  }
                }}
                className={`group flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full shadow-[0_6px_20px_rgb(15,23,42,0.18)] border transition-all duration-150 hover:scale-105 cursor-pointer ${
                  cluster.count >= 4
                    ? 'bg-[#0F766E] text-white border-teal-300/60'
                    : 'bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md text-slate-900 dark:text-slate-100 border-[#0F766E]/45 dark:border-teal-400/50'
                } ${containsSelected ? 'ring-2 ring-[#14B8A6]' : ''}`}
                title={`${cluster.count} listings in ${cluster.primaryNeighborhood} · ${primaryLabel}`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold tabular-nums shrink-0 ${
                    cluster.count >= 4
                      ? 'bg-white text-[#0F766E]'
                      : 'bg-[#0F766E] text-white'
                  }`}
                >
                  {cluster.count}
                </span>
                <div className="flex flex-col items-start leading-tight text-left">
                  <span className="text-[11px] font-bold tabular-nums whitespace-nowrap">
                    {primaryLabel}
                  </span>
                  <span
                    className={`text-[10px] font-medium tabular-nums whitespace-nowrap ${
                      cluster.count >= 4
                        ? 'text-teal-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {secondaryLabel}
                  </span>
                </div>
              </button>

              {isOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 space-y-2 text-left"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {cluster.count} listings · {cluster.primaryNeighborhood}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Avg {formatCompactPrice(cluster.avgPrice)}
                        {cluster.priceSuffix}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveClusterId(null)}
                      aria-label="Close cluster list"
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10">
                    {cluster.items.map((item) => {
                      const payload = item.data;
                      return (
                        <button
                          key={payload.id}
                          type="button"
                          onClick={() => {
                            setActiveClusterId(null);
                            if (payload.raw) {
                              onSelectProperty(payload.raw);
                            }
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-teal-50/70 dark:hover:bg-teal-950/40 text-left transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {payload.title}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {payload.unitNumber} ·{' '}
                              {payload.raw
                                ? getListingUnitLabel(payload.raw)
                                : payload.mode === 'commercial'
                                ? payload.propertyType || 'Commercial Space'
                                : payload.bedrooms === 0
                                ? 'Studio'
                                : `${payload.bedrooms} Bed`}
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 tabular-nums whitespace-nowrap">
                            {formatCompactPrice(payload.displayPrice)}
                            {payload.mode === 'bnb' ? '/n' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        }

        const node = cluster.items[0].data;
        const isSelected = selectedProperty?.id === node.id;
        const isInfoOpen = infoPropertyId === node.id;

        return (
          <div
            key={node.id}
            data-map-pin="true"
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{
              left: `${pos.px}px`,
              top: `${pos.py}px`,
              zIndex: isSelected || isInfoOpen ? 45 : node.isSponsored ? 30 : 20,
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveClusterId(null);
                setInfoPropertyId(node.id);
                if (node.raw) {
                  onSelectProperty(node.raw);
                }
              }}
              className={`relative flex flex-col items-center cursor-pointer transition-all duration-150 ${
                isSelected ? 'scale-110' : 'hover:scale-105'
              }`}
              title={`${node.title} · ${node.neighborhood} (${formatCompactPrice(node.displayPrice)}${node.mode === 'bnb' ? '/night' : '/mo'})`}
            >
              <div
                className={`relative flex items-center px-2.5 py-1 rounded-full text-xs whitespace-nowrap border ${
                  isSelected
                    ? 'bg-[#0F766E] text-white border-teal-300 shadow-[0_8px_22px_rgb(15,118,110,0.42)] ring-2 ring-teal-300/60 font-bold'
                    : node.isSponsored
                    ? 'bg-amber-50 dark:bg-[#1E1B16] text-amber-950 dark:text-amber-100 border-amber-400/90 dark:border-amber-500/70 shadow-[0_4px_14px_rgb(15,23,42,0.16)] font-bold'
                    : 'bg-white/95 dark:bg-[#0F172A]/95 text-[#0F172A] dark:text-[#F8FAFC] border-slate-200/90 dark:border-white/18 shadow-[0_4px_14px_rgb(15,23,42,0.16)] font-semibold'
                }`}
              >
                <span className="tabular-nums text-[11px] tracking-tight leading-none">
                  {formatCompactPrice(node.displayPrice)}
                  {node.mode === 'bnb' ? '/n' : ''}
                </span>
              </div>
            </button>

            {isInfoOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 space-y-1.5 text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {node.title} · {node.unitNumber}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                      <MapPin className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="truncate">
                        {node.neighborhood}, {node.city}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#0F766E] dark:text-teal-300 whitespace-nowrap tabular-nums">
                    {formatCompactPrice(node.displayPrice)}
                    {node.mode === 'bnb' ? '/night' : '/mo'}
                  </span>
                </div>

                {node.raw && isCommercialProperty(node.raw) ? (
                  <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-100 dark:border-white/10 truncate">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {getListingUnitLabel(node.raw)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{formatListingPrimarySpec(node.raw)}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-100 dark:border-white/10">
                    <span className="inline-flex items-center gap-1">
                      <BedDouble className="w-3 h-3 text-slate-400" />
                      {node.bedrooms === 0 ? 'Studio/Bedsitter' : `${node.bedrooms} Bed`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Bath className="w-3 h-3 text-slate-400" />
                      {node.bathrooms} Bath
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Filterable Neighborhood Safety & Essentials Pins (Police, Hospitals, Supermarkets) */}
      {amenityPins.map((pin) => {
        const pos = latLngToViewportPixel(
          pin.lat,
          pin.lng,
          center,
          zoom,
          viewportSize.width,
          viewportSize.height
        );

        if (
          pos.px < -80 ||
          pos.px > viewportSize.width + 80 ||
          pos.py < -80 ||
          pos.py > viewportSize.height + 80
        ) {
          return null;
        }

        const meta = SAFETY_AMENITY_META[pin.category];
        const isOpen = selectedAmenityId === pin.id;
        const refLat = safetyReference?.lat ?? center.lat;
        const refLng = safetyReference?.lng ?? center.lng;
        const distKm = calcHaversineKm(refLat, refLng, pin.lat, pin.lng);
        const travel = estimateAmenityTravel(distKm);

        return (
          <div
            key={pin.id}
            data-map-pin="true"
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${pos.px}px`,
              top: `${pos.py}px`,
              zIndex: isOpen ? 55 : 28,
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInfoPropertyId(null);
                setActiveClusterId(null);
                onSelectAmenity?.(isOpen ? null : pin);
              }}
              aria-label={`${meta.singularLabel}: ${pin.name}`}
              title={`${meta.singularLabel}: ${pin.name} (${formatDistanceKm(distKm)})`}
              className={`w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center text-white transition-transform duration-150 hover:scale-110 cursor-pointer ${
                isOpen ? `scale-115 ring-2 ${meta.ringClass}` : ''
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
            </button>

            {isOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-2xl p-3 space-y-1.5 text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${meta.badgeClass}`}
                  >
                    {meta.singularLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectAmenity?.(null)}
                    aria-label="Close amenity details"
                    className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {pin.name}
                </div>

                {pin.address && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{pin.address}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-white/10 text-[11px] tabular-nums">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatDistanceKm(distKm)} · {travel.summary}
                  </span>
                  {typeof pin.rating === 'number' && (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                      <Star className="w-3 h-3 fill-current" />
                      {pin.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                <a
                  href={buildAmenityMapsLink(pin)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:underline pt-0.5"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        );
      })}

      {/* Non-overlapping Offline Map Indicator (top-left below floating layer dock) */}
      <div className="absolute top-[60px] left-3 z-10 pointer-events-none">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border border-slate-200/85 dark:border-white/12 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-sm">
          <WifiOff className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="whitespace-nowrap">
            {offlineReason === 'offline'
              ? `Offline map${lastSyncedAt ? ` · ${formatCacheAgeLabel(lastSyncedAt)}` : ''}`
              : 'Cached map view'}
          </span>
        </div>
      </div>
    </div>
  );
};

import { Property } from '../types/index.ts';
import { latLngToWorldFraction } from '../services/mapTileCache.ts';

export type ClusterPriceMetric = 'avg' | 'range' | 'min';

export interface GeoBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface GeoClusterInput<T = Property> {
  id: string;
  lat: number;
  lng: number;
  price: number;
  neighborhood: string;
  mode: 'rent' | 'bnb' | 'buy' | 'commercial';
  isVerified?: boolean;
  instantAvailable?: boolean;
  data: T;
}

export interface DynamicGeoCluster<T = Property> {
  id: string;
  lat: number;
  lng: number;
  bounds: GeoBoundsLiteral;
  items: GeoClusterInput<T>[];
  count: number;
  isCluster: boolean;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  medianPrice: number;
  modeSummary: 'rent' | 'bnb' | 'buy' | 'commercial' | 'mixed';
  priceSuffix: string;
  primaryNeighborhood: string;
  verifiedCount: number;
  instantCount: number;
  expansionZoom: number;
  hasColocatedOnly: boolean;
}

const DEFAULT_NAIROBI_CENTER = { lat: -1.2833, lng: 36.8172 };

export function getPropertyListingPrice(prop: Pick<Property, 'mode' | 'rentMonthly' | 'nightlyRate'>): number {
  if (prop.mode === 'bnb') {
    return prop.nightlyRate && prop.nightlyRate > 0 ? prop.nightlyRate : prop.rentMonthly;
  }
  return prop.rentMonthly;
}

export function getEffectivePropertyCoords(
  prop: Pick<Property, 'lat' | 'lng' | 'xPercent' | 'yPercent'>,
  index: number,
  fallbackCenter: { lat: number; lng: number } = DEFAULT_NAIROBI_CENTER
): { lat: number; lng: number } {
  if (
    typeof prop.lat === 'number' &&
    typeof prop.lng === 'number' &&
    Number.isFinite(prop.lat) &&
    Number.isFinite(prop.lng) &&
    Math.abs(prop.lat) > 0.01 &&
    Math.abs(prop.lng) > 0.01
  ) {
    return { lat: prop.lat, lng: prop.lng };
  }

  const offsetLat = ((prop.yPercent ?? 50) - 50) * -0.0012;
  const offsetLng = ((prop.xPercent ?? 50) - 50) * 0.0015 + index * 0.001;
  return {
    lat: fallbackCenter.lat + offsetLat,
    lng: fallbackCenter.lng + offsetLng,
  };
}

export function formatClusterCompactAmount(amount: number, includePrefix = true): string {
  const safe = Math.max(0, Math.round(amount));
  let formatted: string;
  if (safe >= 1_000_000) {
    const m = (safe / 1_000_000).toFixed(1).replace(/\.0$/, '');
    formatted = `${m}M`;
  } else if (safe >= 1_000) {
    const kVal = safe < 10_000 && safe % 1000 !== 0 ? (safe / 1000).toFixed(1).replace(/\.0$/, '') : String(Math.round(safe / 1000));
    formatted = `${kVal}K`;
  } else {
    formatted = String(safe);
  }
  return includePrefix ? `KSh ${formatted}` : formatted;
}

export function getDynamicClusterPixelRadius(zoom: number): number {
  if (zoom <= 11.2) return 88;
  if (zoom <= 12.5) return 74;
  if (zoom <= 13.8) return 64;
  if (zoom <= 15.0) return 48;
  if (zoom <= 16.2) return 34;
  return 24;
}

export function getClusterPrimaryLabel<T>(
  cluster: DynamicGeoCluster<T>,
  metric: ClusterPriceMetric
): string {
  if (metric === 'range') {
    if (cluster.minPrice === cluster.maxPrice) {
      return `${formatClusterCompactAmount(cluster.avgPrice)}${cluster.priceSuffix}`;
    }
    return `${formatClusterCompactAmount(cluster.minPrice, false)}–${formatClusterCompactAmount(cluster.maxPrice, false)}${cluster.priceSuffix}`;
  }
  if (metric === 'min') {
    return `From ${formatClusterCompactAmount(cluster.minPrice)}${cluster.priceSuffix}`;
  }
  return `Avg ${formatClusterCompactAmount(cluster.avgPrice)}${cluster.priceSuffix}`;
}

export function getClusterSecondaryLabel<T>(
  cluster: DynamicGeoCluster<T>,
  metric: ClusterPriceMetric
): string {
  const hood = cluster.primaryNeighborhood;
  if (metric === 'range') {
    return `${hood} · Avg ${formatClusterCompactAmount(cluster.avgPrice, false)}`;
  }
  if (cluster.minPrice === cluster.maxPrice) {
    return hood;
  }
  return `${hood} · ${formatClusterCompactAmount(cluster.minPrice, false)}–${formatClusterCompactAmount(cluster.maxPrice, false)}`;
}

function buildClusterStats<T>(
  group: GeoClusterInput<T>[],
  currentZoom: number,
  radiusPx: number
): DynamicGeoCluster<T> {
  let sumLat = 0;
  let sumLng = 0;
  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;
  let sumPrice = 0;
  let verifiedCount = 0;
  let instantCount = 0;

  const prices: number[] = [];
  const hoodCounts: Record<string, number> = {};
  const modeCounts: Record<'rent' | 'bnb' | 'buy' | 'commercial', number> = {
    rent: 0,
    bnb: 0,
    buy: 0,
    commercial: 0,
  };

  for (const item of group) {
    sumLat += item.lat;
    sumLng += item.lng;
    if (item.lat > north) north = item.lat;
    if (item.lat < south) south = item.lat;
    if (item.lng > east) east = item.lng;
    if (item.lng < west) west = item.lng;

    prices.push(item.price);
    sumPrice += item.price;

    if (item.isVerified) verifiedCount += 1;
    if (item.instantAvailable) instantCount += 1;

    const hood = (item.neighborhood || 'Nairobi').split('/')[0].trim() || 'Nairobi';
    hoodCounts[hood] = (hoodCounts[hood] || 0) + 1;
    modeCounts[item.mode] = (modeCounts[item.mode] || 0) + 1;
  }

  prices.sort((a, b) => a - b);
  const count = group.length;
  const minPrice = prices[0] ?? 0;
  const maxPrice = prices[prices.length - 1] ?? 0;
  const avgPrice = count > 0 ? Math.round(sumPrice / count) : 0;
  const mid = Math.floor(count / 2);
  const medianPrice =
    count === 0
      ? 0
      : count % 2 === 0
      ? Math.round((prices[mid - 1] + prices[mid]) / 2)
      : prices[mid];

  let primaryNeighborhood = 'Nairobi';
  let topHoodCount = -1;
  for (const hood of Object.keys(hoodCounts)) {
    if (hoodCounts[hood] > topHoodCount) {
      topHoodCount = hoodCounts[hood];
      primaryNeighborhood = hood;
    }
  }

  const activeModes = (['rent', 'bnb', 'buy', 'commercial'] as const).filter((m) => modeCounts[m] > 0);
  const modeSummary: 'rent' | 'bnb' | 'buy' | 'commercial' | 'mixed' =
    activeModes.length === 1 ? activeModes[0] : 'mixed';
  const priceSuffix =
    modeSummary === 'bnb' ? '/n' : modeSummary === 'rent' || modeSummary === 'commercial' ? '/mo' : '';

  const latSpan = north - south;
  const lngSpan = east - west;
  const hasColocatedOnly = count > 1 && latSpan < 0.0005 && lngSpan < 0.0005;

  // Estimate zoom level needed so the cluster spans comfortably beyond clustering radius
  let expansionZoom = Math.min(17.5, Number((currentZoom + 1.5).toFixed(2)));
  if (count > 1 && !hasColocatedOnly) {
    const swWorld = latLngToWorldFraction(south, west);
    const neWorld = latLngToWorldFraction(north, east);
    const worldSpan = Math.max(
      Math.abs(neWorld.wx - swWorld.wx),
      Math.abs(swWorld.wy - neWorld.wy),
      0.00001
    );
    const desiredPixelSpan = Math.max(radiusPx * 2.4, 150);
    const zoomToSeparate = Math.log2(desiredPixelSpan / (256 * worldSpan));
    expansionZoom = Math.max(
      currentZoom + 1.2,
      Math.min(17.2, Number(zoomToSeparate.toFixed(2)))
    );
  } else if (hasColocatedOnly) {
    expansionZoom = Math.max(currentZoom, 16.5);
  }

  const sortedIds = group
    .map((g) => g.id)
    .sort()
    .slice(0, 3)
    .join('_');

  return {
    id: count === 1 ? `pin_${group[0].id}` : `cluster_${count}_${sortedIds}`,
    lat: sumLat / count,
    lng: sumLng / count,
    bounds: { north, south, east, west },
    items: group,
    count,
    isCluster: count > 1,
    minPrice,
    maxPrice,
    avgPrice,
    medianPrice,
    modeSummary,
    priceSuffix,
    primaryNeighborhood,
    verifiedCount,
    instantCount,
    expansionZoom,
    hasColocatedOnly,
  };
}

export function clusterNodesByZoom<T>(params: {
  nodes: GeoClusterInput<T>[];
  zoom: number;
  enabled?: boolean;
  pixelRadiusOverride?: number;
}): DynamicGeoCluster<T>[] {
  const { nodes, zoom, enabled = true, pixelRadiusOverride } = params;
  if (nodes.length === 0) return [];

  if (!enabled) {
    return nodes.map((node) => buildClusterStats([node], zoom, 0));
  }

  const radiusPx = pixelRadiusOverride ?? getDynamicClusterPixelRadius(zoom);
  const worldPx = 256 * 2 ** zoom;

  const projected = [...nodes]
    .sort((a, b) => (b.lat !== a.lat ? b.lat - a.lat : a.lng - b.lng))
    .map((node) => {
      const world = latLngToWorldFraction(node.lat, node.lng);
      return {
        node,
        px: world.wx * worldPx,
        py: world.wy * worldPx,
      };
    });

  const assigned: Record<string, boolean> = {};
  const clusters: DynamicGeoCluster<T>[] = [];

  for (let i = 0; i < projected.length; i++) {
    const seed = projected[i];
    if (assigned[seed.node.id]) continue;
    assigned[seed.node.id] = true;

    const group: GeoClusterInput<T>[] = [seed.node];
    let centroidPx = seed.px;
    let centroidPy = seed.py;

    for (let j = i + 1; j < projected.length; j++) {
      const candidate = projected[j];
      if (assigned[candidate.node.id]) continue;
      const dist = Math.hypot(candidate.px - centroidPx, candidate.py - centroidPy);
      if (dist <= radiusPx) {
        assigned[candidate.node.id] = true;
        group.push(candidate.node);
        const len = group.length;
        centroidPx = (centroidPx * (len - 1) + candidate.px) / len;
        centroidPy = (centroidPy * (len - 1) + candidate.py) / len;
      }
    }

    clusters.push(buildClusterStats(group, zoom, radiusPx));
  }

  return clusters;
}

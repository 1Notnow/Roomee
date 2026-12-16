import * as d3 from 'd3';
import { Property } from '../types/index.ts';

const NAIROBI_CENTER = {
  lat: -1.2833,
  lng: 36.8172,
};

export type HeatmapMode = 'affordability' | 'density';
export type HeatmapScope = 'market' | 'filtered';
export type AffordabilityBandId = 'budget' | 'moderate' | 'mid_upper' | 'premium';

export interface AffordabilityBand {
  id: AffordabilityBandId;
  label: string;
  shortRange: string;
  minRent: number;
  maxRent: number | null;
  color: string;
  darkColor: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export interface GeoPropertyPoint {
  property: Property;
  lat: number;
  lng: number;
  rent: number;
  normalizedNeighborhood: string;
}

export interface NeighborhoodAffordabilityStat {
  name: string;
  lat: number;
  lng: number;
  medianRent: number;
  avgRent: number;
  minRent: number;
  maxRent: number;
  totalCount: number;
  filteredCount: number;
  band: AffordabilityBand;
  color: string;
}

export interface LocalAffordabilityEstimate {
  estimatedRent: number;
  strength: number;
  band: AffordabilityBand;
  nearestNeighborhood: NeighborhoodAffordabilityStat | null;
  distanceKm: number;
}

export const AFFORDABILITY_BANDS: AffordabilityBand[] = [
  {
    id: 'budget',
    label: 'Budget Friendly',
    shortRange: '≤ 15K',
    minRent: 0,
    maxRent: 15000,
    color: '#10B981',
    darkColor: '#34D399',
    badgeBgClass: 'bg-emerald-500/15 border-emerald-500/30',
    badgeTextClass: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'moderate',
    label: 'Moderate',
    shortRange: '15K–35K',
    minRent: 15001,
    maxRent: 35000,
    color: '#0EA5E9',
    darkColor: '#38BDF8',
    badgeBgClass: 'bg-sky-500/15 border-sky-500/30',
    badgeTextClass: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'mid_upper',
    label: 'Mid-Upper',
    shortRange: '35K–65K',
    minRent: 35001,
    maxRent: 65000,
    color: '#F59E0B',
    darkColor: '#FBBF24',
    badgeBgClass: 'bg-amber-500/15 border-amber-500/30',
    badgeTextClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'premium',
    label: 'Premium',
    shortRange: '65K+',
    minRent: 65001,
    maxRent: null,
    color: '#F43F5E',
    darkColor: '#FB7185',
    badgeBgClass: 'bg-rose-500/15 border-rose-500/30',
    badgeTextClass: 'text-rose-700 dark:text-rose-300',
  },
];

export const RENT_CONTOUR_THRESHOLDS: number[] = [
  6000,
  11000,
  16000,
  24000,
  35000,
  50000,
  70000,
  95000,
  130000,
];

export function formatCompactKsh(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'KSh 0';
  if (amount >= 1_000_000) {
    return `KSh ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (amount >= 1000) {
    return `KSh ${Math.round(amount / 1000)}K`;
  }
  return `KSh ${Math.round(amount).toLocaleString()}`;
}

export function classifyAffordabilityBand(rent: number): AffordabilityBand {
  if (rent <= 15000) return AFFORDABILITY_BANDS[0];
  if (rent <= 35000) return AFFORDABILITY_BANDS[1];
  if (rent <= 65000) return AFFORDABILITY_BANDS[2];
  return AFFORDABILITY_BANDS[3];
}

export function createRentColorScale(): d3.ScaleLinear<string, string> {
  return d3
    .scaleLinear<string>()
    .domain([8000, 15000, 28000, 48000, 75000, 130000])
    .range(['#10B981', '#14B8A6', '#0EA5E9', '#F59E0B', '#F97316', '#E11D48'])
    .interpolate(d3.interpolateRgb)
    .clamp(true);
}

export function createDensityColorScale(
  maxDensity: number,
  isDark: boolean
): d3.ScaleSequential<string> {
  const interpolator = isDark
    ? d3.interpolateRgbBasis(['#0F766E', '#14B8A6', '#38BDF8', '#FBBF24', '#FB7185'])
    : d3.interpolateRgbBasis(['#CCFBF1', '#2DD4BF', '#0D9488', '#0284C7', '#0F172A']);
  return d3.scaleSequential(interpolator).domain([0, Math.max(maxDensity, 0.0001)]);
}

export function normalizeNeighborhoodName(raw: string): string {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('ngara')) return 'Ngara';
  if (lower.includes('cbd') || lower.includes('university way')) return 'Parklands / CBD';
  if (lower.includes('parklands') && !lower.includes('westlands')) return 'Parklands';
  if (lower.includes('westlands')) return 'Westlands';
  if (lower.includes('kilimani')) return 'Kilimani';
  if (lower.includes('riverside')) return 'Riverside';
  if (lower.includes('upper hill')) return 'Upper Hill';
  if (lower.includes('lavington')) return 'Lavington';
  if (lower.includes('karen')) return 'Karen';
  return raw?.trim() || 'Nairobi';
}

export function extractPropertyCoords(
  prop: Property,
  index: number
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
    lat: NAIROBI_CENTER.lat + offsetLat,
    lng: NAIROBI_CENTER.lng + offsetLng,
  };
}

export function buildGeoPoints(properties: Property[]): GeoPropertyPoint[] {
  return properties.map((property, index) => {
    const coords = extractPropertyCoords(property, index);
    return {
      property,
      lat: coords.lat,
      lng: coords.lng,
      rent: property.rentMonthly,
      normalizedNeighborhood: normalizeNeighborhoodName(property.neighborhood),
    };
  });
}

export function computeNeighborhoodStats(
  marketProperties: Property[],
  filteredProperties: Property[]
): NeighborhoodAffordabilityStat[] {
  const marketPoints = buildGeoPoints(marketProperties);
  const filteredIds: Record<string, boolean> = {};
  for (const p of filteredProperties) {
    filteredIds[p.id] = true;
  }

  const grouped = d3.group(marketPoints, (d) => d.normalizedNeighborhood);
  const colorScale = createRentColorScale();
  const stats: NeighborhoodAffordabilityStat[] = [];

  grouped.forEach((items, name) => {
    const rents = items.map((i) => i.rent);
    const medianRent = Math.round(d3.median(rents) ?? rents[0] ?? 0);
    const avgRent = Math.round(d3.mean(rents) ?? medianRent);
    const minRent = Math.round(d3.min(rents) ?? medianRent);
    const maxRent = Math.round(d3.max(rents) ?? medianRent);
    const lat = d3.mean(items, (i) => i.lat) ?? NAIROBI_CENTER.lat;
    const lng = d3.mean(items, (i) => i.lng) ?? NAIROBI_CENTER.lng;
    const filteredCount = items.filter((i) => filteredIds[i.property.id]).length;
    const band = classifyAffordabilityBand(medianRent);

    stats.push({
      name,
      lat,
      lng,
      medianRent,
      avgRent,
      minRent,
      maxRent,
      totalCount: items.length,
      filteredCount,
      band,
      color: colorScale(medianRent),
    });
  });

  stats.sort((a, b) => a.medianRent - b.medianRent);
  return stats;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateLocalAffordability(
  lat: number,
  lng: number,
  points: GeoPropertyPoint[],
  neighborhoodStats: NeighborhoodAffordabilityStat[],
  sigmaKm = 1.15
): LocalAffordabilityEstimate | null {
  if (points.length === 0) return null;

  let weightSum = 0;
  let weightedRentSum = 0;
  let maxSingleWeight = 0;
  const twoSigmaSq = 2 * sigmaKm * sigmaKm;

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const dist = haversineKm(lat, lng, pt.lat, pt.lng);
    const w = Math.exp(-(dist * dist) / twoSigmaSq);
    if (w > maxSingleWeight) maxSingleWeight = w;
    weightSum += w;
    weightedRentSum += w * pt.rent;
  }

  let nearestNeighborhood: NeighborhoodAffordabilityStat | null = null;
  let nearestDist = Infinity;
  for (let i = 0; i < neighborhoodStats.length; i++) {
    const hood = neighborhoodStats[i];
    const dist = haversineKm(lat, lng, hood.lat, hood.lng);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestNeighborhood = hood;
    }
  }

  if (maxSingleWeight < 0.08 || weightSum <= 0) {
    return null;
  }

  const estimatedRent = Math.round(weightedRentSum / weightSum);
  return {
    estimatedRent,
    strength: Math.min(1, maxSingleWeight),
    band: classifyAffordabilityBand(estimatedRent),
    nearestNeighborhood,
    distanceKm: Number(nearestDist.toFixed(2)),
  };
}

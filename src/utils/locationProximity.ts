import { Property } from '../types/index.ts';
import {
  CaretakerAvailabilityDb,
  DAILY_VIEWING_TIME_SLOTS,
  toDateIso,
  addDays,
} from '../data/caretakerAvailabilityDb.ts';
import { getEffectivePropertyCoords } from './mapClustering.ts';
import { PromotionsDb } from '../data/promotionsDb.ts';
import { KENYA_COUNTIES } from '../data/kenyaCounties.ts';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface KenyaAreaHub {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
}

export const KENYA_AREA_HUBS: KenyaAreaHub[] = [
  { id: 'westlands', name: 'Westlands', city: 'Nairobi', lat: -1.2648, lng: 36.8019 },
  { id: 'kilimani', name: 'Kilimani', city: 'Nairobi', lat: -1.2921, lng: 36.7856 },
  { id: 'riverside', name: 'Riverside Drive', city: 'Nairobi', lat: -1.2705, lng: 36.7945 },
  { id: 'ngara', name: 'Ngara', city: 'Nairobi', lat: -1.2750, lng: 36.8220 },
  { id: 'kileleshwa', name: 'Kileleshwa', city: 'Nairobi', lat: -1.2815, lng: 36.7795 },
  { id: 'lavington', name: 'Lavington', city: 'Nairobi', lat: -1.2798, lng: 36.7664 },
  { id: 'parklands', name: 'Parklands', city: 'Nairobi', lat: -1.2618, lng: 36.8172 },
  { id: 'upper_hill', name: 'Upper Hill', city: 'Nairobi', lat: -1.2985, lng: 36.8165 },
  { id: 'south_c', name: 'South C', city: 'Nairobi', lat: -1.3208, lng: 36.8275 },
  { id: 'cbd', name: 'Nairobi CBD', city: 'Nairobi', lat: -1.2833, lng: 36.8172 },
  { id: 'gigiri', name: 'Gigiri', city: 'Nairobi', lat: -1.2335, lng: 36.8065 },
  { id: 'ruaka', name: 'Ruaka', city: 'Kiambu', lat: -1.2097, lng: 36.7805 },
  { id: 'karen', name: 'Karen', city: 'Nairobi', lat: -1.3189, lng: 36.7063 },
  { id: 'ruiru', name: 'Ruiru Town', city: 'Kiambu', lat: -1.1481, lng: 36.9606 },
  { id: 'kikuyu', name: 'Kikuyu Town', city: 'Kiambu', lat: -1.2462, lng: 36.6634 },
  { id: 'nyali', name: 'Nyali', city: 'Mombasa', lat: -4.0273, lng: 39.7131 },
  { id: 'sarit', name: 'Sarit Centre', city: 'Westlands, Nairobi', lat: -1.2611, lng: 36.8016 },
  { id: 'yaya', name: 'Yaya Centre', city: 'Kilimani, Nairobi', lat: -1.2928, lng: 36.7875 },
  { id: 'junction', name: 'The Junction Mall', city: 'Ngong Road, Nairobi', lat: -1.2988, lng: 36.7623 },
  { id: 'two_rivers', name: 'Two Rivers Mall', city: 'Ruaka, Nairobi', lat: -1.2116, lng: 36.7945 },
  { id: 'village_market', name: 'Village Market', city: 'Gigiri, Nairobi', lat: -1.2291, lng: 36.8049 },
];

export const DEFAULT_NAIROBI_HUB: KenyaAreaHub = KENYA_AREA_HUBS[0];

export function calculateHaversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 10) / 10;
}

export interface ResolvedLocationResult {
  areaName: string;
  city: string;
  displayLabel: string;
  anchorCoords: LatLngPoint;
  rawDeviceCoords?: LatLngPoint;
  isDeviceInsideMarketRegion: boolean;
}

/**
 * Resolves a device GPS coordinate to the closest Kenyan neighborhood/marketplace hub.
 * If the browser is running from outside Kenya (e.g., remote preview / desktop VPN),
 * preserves the private device coordinates cleanly while anchoring discovery on Westlands
 * so nearby available slots and viewings remain accurate and actionable.
 */
export function resolveNearestAreaFromCoords(lat: number, lng: number): ResolvedLocationResult {
  const devicePoint: LatLngPoint = { lat, lng };
  let closestHub = DEFAULT_NAIROBI_HUB;
  let minKm = Infinity;

  for (const hub of KENYA_AREA_HUBS) {
    const km = calculateHaversineKm(devicePoint, hub);
    if (km < minKm) {
      minKm = km;
      closestHub = hub;
    }
  }

  const isInsideRegion = Number.isFinite(minKm) && minKm <= 120;
  const activeHub = isInsideRegion ? closestHub : DEFAULT_NAIROBI_HUB;
  const anchorCoords = isInsideRegion ? devicePoint : { lat: activeHub.lat, lng: activeHub.lng };
  const areaLabel = `${activeHub.name}, ${activeHub.city}`;

  return {
    areaName: activeHub.name,
    city: activeHub.city,
    displayLabel: isInsideRegion ? `${areaLabel} (Near You)` : `${areaLabel} (GPS Active)`,
    anchorCoords,
    rawDeviceCoords: devicePoint,
    isDeviceInsideMarketRegion: isInsideRegion,
  };
}

export function resolveHubCoordsFromLabel(label?: string | null): LatLngPoint | null {
  if (!label) return null;
  const clean = label.toLowerCase().replace(/\s+county\b/g, '').trim();
  const matched = KENYA_AREA_HUBS.find(
    (h) =>
      clean.includes(h.name.toLowerCase()) ||
      clean.includes(h.id.toLowerCase())
  );
  if (matched) {
    return { lat: matched.lat, lng: matched.lng };
  }

  const matchedCounty = KENYA_COUNTIES.find(
    (county) =>
      clean.includes(county.name.toLowerCase()) ||
      clean.includes(county.capitalTown.toLowerCase()) ||
      county.popularTowns.some((t) => clean.includes(t.toLowerCase())) ||
      county.popularNeighborhoods.some((n) => clean.includes(n.toLowerCase()))
  );
  if (matchedCounty) {
    return { lat: matchedCounty.lat, lng: matchedCounty.lng };
  }

  return null;
}

export function enrichPropertiesWithProximity(
  properties: Property[],
  anchorCoords?: LatLngPoint | null
): Property[] {
  if (!anchorCoords) return properties;
  return properties.map((prop, idx) => {
    const coords = getEffectivePropertyCoords(prop, idx, anchorCoords);
    const km = Math.max(0.2, calculateHaversineKm(anchorCoords, coords));
    const miles = Math.round((km * 0.621371) * 10) / 10;
    const mins = Math.max(3, Math.round(km * 3.5 + 2));
    return {
      ...prop,
      distanceKm: km,
      distanceMiles: miles,
      distanceMins: mins,
    };
  });
}

export interface NearbyAvailableSlotSuggestion {
  property: Property;
  distanceKm: number;
  distanceMins: number;
  todayIso: string;
  tomorrowIso: string;
  todaySlots: string[];
  tomorrowSlots: string[];
  nextSlotDateIso: string;
  nextSlotDateLabel: 'Today' | 'Tomorrow';
  nextSlotTime: string | null;
  openSlotsCount: number;
  instantTourReady: boolean;
  isSponsored: boolean;
}

export function findNearbyAvailableSlots(
  properties: Property[],
  anchorCoords?: LatLngPoint | null,
  options?: {
    maxRadiusKm?: number;
    mode?: 'Rent' | 'Buy' | 'BNB' | 'Commercial' | 'All';
    limit?: number;
  }
): NearbyAvailableSlotSuggestion[] {
  const maxRadiusKm = options?.maxRadiusKm ?? 25;
  const mode = options?.mode ?? 'All';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = toDateIso(today);
  const tomorrowIso = toDateIso(addDays(today, 1));

  const enriched = anchorCoords
    ? enrichPropertiesWithProximity(properties, anchorCoords)
    : properties;

  const suggestions: NearbyAvailableSlotSuggestion[] = [];

  for (let i = 0; i < enriched.length; i++) {
    const prop = enriched[i];
    if (prop.status === 'reserved' || prop.availability_status === 'RESERVED') {
      continue;
    }

    if (mode === 'BNB' && prop.mode !== 'bnb') continue;
    if (mode === 'Buy' && prop.mode !== 'buy' && prop.rentMonthly < 500000) continue;
    if (mode === 'Commercial' && prop.mode !== 'commercial') continue;
    if (mode === 'Rent' && (prop.mode === 'bnb' || prop.mode === 'buy' || prop.mode === 'commercial')) continue;

    const coords = getEffectivePropertyCoords(prop, i);
    const distKm = anchorCoords
      ? Math.max(0.2, calculateHaversineKm(anchorCoords, coords))
      : prop.distanceKm || (prop.distanceMiles ? Math.round(prop.distanceMiles * 1.6 * 10) / 10 : 1.0);

    if (distKm > maxRadiusKm) {
      continue;
    }

    const hostName = prop.caretaker?.name;
    const todaySlots = DAILY_VIEWING_TIME_SLOTS.filter(
      (slot) => CaretakerAvailabilityDb.getSlotState(todayIso, slot, prop.id, hostName).status === 'AVAILABLE'
    );
    const tomorrowSlots = DAILY_VIEWING_TIME_SLOTS.filter(
      (slot) => CaretakerAvailabilityDb.getSlotState(tomorrowIso, slot, prop.id, hostName).status === 'AVAILABLE'
    );

    const openSlotsCount = todaySlots.length + tomorrowSlots.length;
    const instantTourReady = Boolean(prop.instantTourAvailable && prop.caretaker?.isOnline !== false);

    if (openSlotsCount === 0 && !instantTourReady) {
      continue;
    }

    const hasToday = todaySlots.length > 0;
    const nextSlotDateIso = hasToday ? todayIso : tomorrowIso;
    const nextSlotDateLabel: 'Today' | 'Tomorrow' = hasToday ? 'Today' : 'Tomorrow';
    const nextSlotTime = hasToday ? todaySlots[0] : tomorrowSlots[0] || null;
    const distMins = Math.max(3, Math.round(distKm * 3.5 + 2));
    const isSponsored = Boolean(PromotionsDb.getActiveCampaignForProperty(prop.id) || prop.isSponsored);

    suggestions.push({
      property: {
        ...prop,
        distanceKm: distKm,
        distanceMins: distMins,
      },
      distanceKm: distKm,
      distanceMins: distMins,
      todayIso,
      tomorrowIso,
      todaySlots: [...todaySlots],
      tomorrowSlots: [...tomorrowSlots],
      nextSlotDateIso,
      nextSlotDateLabel,
      nextSlotTime,
      openSlotsCount,
      instantTourReady,
      isSponsored,
    });
  }

  suggestions.sort((a, b) => {
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    if (a.todaySlots.length !== b.todaySlots.length) {
      return b.todaySlots.length - a.todaySlots.length;
    }
    return Number(b.instantTourReady) - Number(a.instantTourReady);
  });

  if (options?.limit && options.limit > 0) {
    return suggestions.slice(0, options.limit);
  }
  return suggestions;
}

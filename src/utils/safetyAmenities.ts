import {
  NearestCategoryInsight,
  SAFETY_AMENITY_CATEGORIES,
  SafetyAmenityCategory,
  SafetyAmenityPin,
  SafetyEssentialsInsightSummary,
} from '../types/safetyAmenities.ts';

export function calcHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km)) return '—';
  if (km < 0.1) return `${Math.max(20, Math.round(km * 1000))} m`;
  if (km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
  return `${km.toFixed(1)} km`;
}

export function estimateAmenityTravel(km: number): {
  walkMins: number;
  driveMins: number;
  summary: string;
} {
  const safeKm = Math.max(0.05, km);
  // Urban walking ~4.5 km/h, Nairobi intra-neighborhood drive ~18 km/h
  const walkMins = Math.max(1, Math.round((safeKm / 4.5) * 60));
  const driveMins = Math.max(1, Math.round((safeKm / 18) * 60));
  const summary =
    safeKm <= 1.2
      ? `${walkMins} min walk`
      : `${driveMins} min drive`;
  return { walkMins, driveMins, summary };
}

export function buildAmenityMapsLink(pin: SafetyAmenityPin): string {
  if (pin.googleMapsUri) return pin.googleMapsUri;
  const q = encodeURIComponent(`${pin.name}`);
  return `https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lng}&query_place_id=${encodeURIComponent(pin.placeId || '') || q}`;
}

export function dedupeSafetyAmenityPins(
  pins: SafetyAmenityPin[]
): SafetyAmenityPin[] {
  const kept: SafetyAmenityPin[] = [];
  for (const pin of pins) {
    if (
      !pin ||
      !pin.name ||
      !Number.isFinite(pin.lat) ||
      !Number.isFinite(pin.lng)
    ) {
      continue;
    }
    const normName = pin.name.trim().toLowerCase();
    const duplicate = kept.find((existing) => {
      if (existing.category !== pin.category) return false;
      if (pin.placeId && existing.placeId && pin.placeId === existing.placeId) {
        return true;
      }
      const distKm = calcHaversineKm(
        existing.lat,
        existing.lng,
        pin.lat,
        pin.lng
      );
      if (distKm < 0.09) return true;
      if (existing.name.trim().toLowerCase() === normName && distKm < 0.3) {
        return true;
      }
      return false;
    });
    if (!duplicate) {
      kept.push(pin);
    } else if (
      duplicate.source !== 'google_places' &&
      pin.source === 'google_places'
    ) {
      // Prefer richer Google Places metadata over OpenStreetMap if same place
      const idx = kept.indexOf(duplicate);
      if (idx >= 0) kept[idx] = pin;
    }
  }
  return kept;
}

export function computeSafetyEssentialsInsight(params: {
  pins: SafetyAmenityPin[];
  referenceLat: number;
  referenceLng: number;
  referenceLabel: string;
}): SafetyEssentialsInsightSummary {
  const { pins, referenceLat, referenceLng, referenceLabel } = params;

  const countsByCategory: Record<SafetyAmenityCategory, number> = {
    police: 0,
    hospital: 0,
    supermarket: 0,
  };

  const nearestByCategory = {} as Record<
    SafetyAmenityCategory,
    NearestCategoryInsight
  >;

  for (const category of SAFETY_AMENITY_CATEGORIES) {
    const categoryPins = pins.filter((p) => p.category === category);
    countsByCategory[category] = categoryPins.length;

    let bestPin: SafetyAmenityPin | null = null;
    let bestKm = Infinity;

    for (const pin of categoryPins) {
      const distKm = calcHaversineKm(
        referenceLat,
        referenceLng,
        pin.lat,
        pin.lng
      );
      if (distKm < bestKm) {
        bestKm = distKm;
        bestPin = pin;
      }
    }

    if (bestPin && Number.isFinite(bestKm)) {
      const travel = estimateAmenityTravel(bestKm);
      nearestByCategory[category] = {
        category,
        pin: bestPin,
        distanceKm: Number(bestKm.toFixed(2)),
        walkMins: travel.walkMins,
        driveMins: travel.driveMins,
      };
    } else {
      nearestByCategory[category] = {
        category,
        pin: null,
        distanceKm: null,
        walkMins: null,
        driveMins: null,
      };
    }
  }

  // Compute an interpretable Safety & Essentials Readiness score from actual nearest distances
  const scoreCategory = (km: number | null, idealKm: number, maxKm: number): number => {
    if (km === null) return 0;
    if (km <= idealKm) return 100;
    if (km >= maxKm) return 35;
    const ratio = (km - idealKm) / (maxKm - idealKm);
    return Math.round(100 - ratio * 65);
  };

  const policeScore = scoreCategory(nearestByCategory.police.distanceKm, 1.2, 4.5);
  const hospitalScore = scoreCategory(nearestByCategory.hospital.distanceKm, 1.5, 5.0);
  const supermarketScore = scoreCategory(
    nearestByCategory.supermarket.distanceKm,
    0.8,
    3.5
  );

  const availableScores = [
    nearestByCategory.police.pin ? policeScore : null,
    nearestByCategory.hospital.pin ? hospitalScore : null,
    nearestByCategory.supermarket.pin ? supermarketScore : null,
  ].filter((v): v is number => v !== null);

  const readinessScore =
    availableScores.length > 0
      ? Math.round(
          availableScores.reduce((sum, v) => sum + v, 0) / availableScores.length
        )
      : 0;

  let readinessLabel = 'Scanning Nearby Area';
  if (availableScores.length > 0) {
    if (readinessScore >= 85) {
      readinessLabel = 'High Safety & Essentials Access';
    } else if (readinessScore >= 68) {
      readinessLabel = 'Well-Served Neighborhood';
    } else {
      readinessLabel = 'Essential Services Nearby';
    }
  }

  return {
    referenceLabel,
    referenceLat,
    referenceLng,
    nearestByCategory,
    countsByCategory,
    readinessLabel,
    readinessScore,
  };
}

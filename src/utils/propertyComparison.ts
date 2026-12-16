import { Property } from '../types/index.ts';
import {
  SIDEBAR_AMENITIES,
  matchesAmenityFilter,
} from '../components/hunter/HunterFilterSidebar.tsx';

export const MAX_COMPARE_PROPERTIES = 3;

export interface AmenityLandmark {
  name: string;
  category: 'transit' | 'shopping' | 'hospital' | 'campus' | 'cbd';
  lat: number;
  lng: number;
}

export interface NearestAmenityMetric {
  landmarkName: string;
  distanceKm: number;
  travelMins: number;
  travelMode: 'walk' | 'transit';
}

export interface PropertyAmenityDistances {
  nearestTransit: NearestAmenityMetric;
  nearestShopping: NearestAmenityMetric;
  nearestHospital: NearestAmenityMetric;
  nearestCampus: NearestAmenityMetric;
  cbdDistance: NearestAmenityMetric;
}

export interface PropertyComparisonSummary {
  property: Property;
  moveInTotal: number;
  monthlyTotalEst: number;
  pricePerSqft: number;
  sqftApproxSqm: number;
  matchedAmenityCount: number;
  featureMap: Record<string, boolean>;
  distances: PropertyAmenityDistances;
}

export interface ComparisonWinners {
  lowestRentId: string | null;
  lowestMoveInId: string | null;
  largestSqftId: string | null;
  mostFeaturesId: string | null;
  closestTransitId: string | null;
  closestShoppingId: string | null;
  closestHospitalId: string | null;
  closestCampusId: string | null;
  closestCbdId: string | null;
}

const NAIROBI_AMENITY_LANDMARKS: AmenityLandmark[] = [
  // Transit Hubs
  { name: 'Westlands Matatu & BRT Stage', category: 'transit', lat: -1.2647, lng: 36.802 },
  { name: 'Ngara Fig Tree Transit Stage', category: 'transit', lat: -1.2755, lng: 36.8232 },
  { name: 'Kilimani Argwings Kodhek Stage', category: 'transit', lat: -1.2925, lng: 36.7875 },
  { name: 'Parklands Limuru Rd Stage', category: 'transit', lat: -1.263, lng: 36.8178 },
  { name: 'Upper Hill Haile Selassie Stage', category: 'transit', lat: -1.2988, lng: 36.8165 },
  { name: 'Lavington Green Stage', category: 'transit', lat: -1.279, lng: 36.766 },
  // Shopping & Groceries
  { name: 'Sarit Centre & Carrefour Westlands', category: 'shopping', lat: -1.261, lng: 36.8017 },
  { name: 'Yaya Centre Kilimani', category: 'shopping', lat: -1.2927, lng: 36.788 },
  { name: 'Diamond Plaza Parklands', category: 'shopping', lat: -1.2607, lng: 36.818 },
  { name: 'Lavington Mall & Chandarana', category: 'shopping', lat: -1.2793, lng: 36.7712 },
  { name: 'Nairobi Central Market', category: 'shopping', lat: -1.2833, lng: 36.8172 },
  // Hospitals & Clinics
  { name: 'Aga Khan University Hospital', category: 'hospital', lat: -1.2618, lng: 36.824 },
  { name: 'M.P. Shah Hospital Parklands', category: 'hospital', lat: -1.2637, lng: 36.8147 },
  { name: 'The Nairobi Hospital Upper Hill', category: 'hospital', lat: -1.2957, lng: 36.8047 },
  { name: 'Coptic Hospital Kilimani', category: 'hospital', lat: -1.2966, lng: 36.7949 },
  // Universities & Campuses
  { name: 'University of Nairobi Main Campus', category: 'campus', lat: -1.2793, lng: 36.8166 },
  { name: 'UoN Parklands Law Campus', category: 'campus', lat: -1.2633, lng: 36.8152 },
  { name: 'Daystar Valley Road Campus', category: 'campus', lat: -1.2974, lng: 36.7995 },
  { name: 'Strathmore University Madaraka', category: 'campus', lat: -1.3106, lng: 36.8124 },
  // CBD
  { name: 'Nairobi CBD (Kenyatta Ave)', category: 'cbd', lat: -1.2841, lng: 36.8219 },
];

export function haversineDistanceKm(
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
  return Math.round(earthRadiusKm * c * 10) / 10;
}

function findNearestByCategory(
  lat: number,
  lng: number,
  category: AmenityLandmark['category']
): NearestAmenityMetric {
  const candidates = NAIROBI_AMENITY_LANDMARKS.filter(
    (item) => item.category === category
  );
  let best = candidates[0];
  let minKm = Infinity;

  for (const candidate of candidates) {
    const km = haversineDistanceKm(lat, lng, candidate.lat, candidate.lng);
    if (km < minKm) {
      minKm = km;
      best = candidate;
    }
  }

  const safeKm = Math.max(0.2, minKm);
  const isWalkable = safeKm <= 1.1;
  const travelMins = isWalkable
    ? Math.max(3, Math.round((safeKm / 4.6) * 60))
    : Math.max(5, Math.round((safeKm / 20) * 60));

  return {
    landmarkName: best.name,
    distanceKm: safeKm,
    travelMins,
    travelMode: isWalkable ? 'walk' : 'transit',
  };
}

export function computePropertyAmenityDistances(
  property: Property
): PropertyAmenityDistances {
  const lat = Number.isFinite(property.lat) ? property.lat : -1.268;
  const lng = Number.isFinite(property.lng) ? property.lng : 36.812;

  return {
    nearestTransit: findNearestByCategory(lat, lng, 'transit'),
    nearestShopping: findNearestByCategory(lat, lng, 'shopping'),
    nearestHospital: findNearestByCategory(lat, lng, 'hospital'),
    nearestCampus: findNearestByCategory(lat, lng, 'campus'),
    cbdDistance: findNearestByCategory(lat, lng, 'cbd'),
  };
}

export const COMPARISON_FEATURE_KEYS: Array<{
  key: string;
  label: string;
}> = [
  { key: 'Water', label: 'Constant / Reserve Water' },
  { key: 'Borehole', label: 'Borehole Water Backup' },
  { key: 'Wi-Fi', label: 'Wi-Fi / High-Speed Fiber' },
  { key: 'Parking', label: 'Dedicated Parking' },
  { key: 'Security', label: '24/7 Security / Gate' },
  { key: 'CCTV', label: 'CCTV Surveillance' },
  { key: 'Balcony', label: 'Private Balcony' },
  { key: 'Generator', label: 'Backup Generator' },
  { key: 'Lift', label: 'Elevator / Lift' },
  { key: 'Gym', label: 'Residents Gym' },
  { key: 'Swimming Pool', label: 'Swimming Pool' },
  { key: 'SmartLock', label: 'Smart Keyless Entry' },
  { key: 'VideoTour', label: '360° / Video Walkthrough' },
];

export function evaluatePropertyFeatureMap(
  property: Property
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const amenity of SIDEBAR_AMENITIES) {
    map[amenity] = matchesAmenityFilter(property, amenity);
  }
  // Treat Borehole also as satisfying general water availability if not explicitly listed
  if (map['Borehole']) {
    map['Water'] = true;
  }
  map['SmartLock'] =
    Boolean(property.smartLockId) ||
    property.amenities.some(
      (a) =>
        a.toLowerCase().includes('keyless') ||
        a.toLowerCase().includes('biometric')
    );
  map['VideoTour'] = Boolean(
    property.hasVideoTour || property.videoUrl || property.video
  );
  return map;
}

export function buildPropertyComparison(properties: Property[]): {
  summaries: PropertyComparisonSummary[];
  winners: ComparisonWinners;
} {
  const capped = properties.slice(0, MAX_COMPARE_PROPERTIES);

  const summaries: PropertyComparisonSummary[] = capped.map((property) => {
    const featureMap = evaluatePropertyFeatureMap(property);
    const matchedAmenityCount = COMPARISON_FEATURE_KEYS.filter(
      (item) => featureMap[item.key]
    ).length;
    const deposit = Number(property.deposit || 0);
    const utilityEst = Number(property.utilityEst || 0);
    const rentMonthly = Number(property.rentMonthly || 0);
    const sqft = Number(property.sqft || 0);

    return {
      property,
      moveInTotal: rentMonthly + deposit,
      monthlyTotalEst: rentMonthly + utilityEst,
      pricePerSqft: sqft > 0 ? Math.round(rentMonthly / sqft) : 0,
      sqftApproxSqm: sqft > 0 ? Math.round(sqft * 0.0929) : 0,
      matchedAmenityCount,
      featureMap,
      distances: computePropertyAmenityDistances(property),
    };
  });

  if (summaries.length < 2) {
    return {
      summaries,
      winners: {
        lowestRentId: null,
        lowestMoveInId: null,
        largestSqftId: null,
        mostFeaturesId: null,
        closestTransitId: null,
        closestShoppingId: null,
        closestHospitalId: null,
        closestCampusId: null,
        closestCbdId: null,
      },
    };
  }

  const pickMinId = (
    selector: (item: PropertyComparisonSummary) => number
  ): string | null => {
    let bestVal = Infinity;
    let bestId: string | null = null;
    let tied = false;
    for (const s of summaries) {
      const val = selector(s);
      if (val < bestVal) {
        bestVal = val;
        bestId = s.property.id;
        tied = false;
      } else if (val === bestVal) {
        tied = true;
      }
    }
    return tied ? null : bestId;
  };

  const pickMaxId = (
    selector: (item: PropertyComparisonSummary) => number
  ): string | null => {
    let bestVal = -Infinity;
    let bestId: string | null = null;
    let tied = false;
    for (const s of summaries) {
      const val = selector(s);
      if (val > bestVal) {
        bestVal = val;
        bestId = s.property.id;
        tied = false;
      } else if (val === bestVal) {
        tied = true;
      }
    }
    return tied ? null : bestId;
  };

  return {
    summaries,
    winners: {
      lowestRentId: pickMinId((s) => s.property.rentMonthly),
      lowestMoveInId: pickMinId((s) => s.moveInTotal),
      largestSqftId: pickMaxId((s) => s.property.sqft),
      mostFeaturesId: pickMaxId((s) => s.matchedAmenityCount),
      closestTransitId: pickMinId((s) => s.distances.nearestTransit.distanceKm),
      closestShoppingId: pickMinId(
        (s) => s.distances.nearestShopping.distanceKm
      ),
      closestHospitalId: pickMinId(
        (s) => s.distances.nearestHospital.distanceKm
      ),
      closestCampusId: pickMinId((s) => s.distances.nearestCampus.distanceKm),
      closestCbdId: pickMinId((s) => s.distances.cbdDistance.distanceKm),
    },
  };
}

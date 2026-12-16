export type SafetyAmenityCategory = 'police' | 'hospital' | 'supermarket';

export type SafetyAmenitySource =
  | 'google_places'
  | 'maps_grounding'
  | 'openstreetmap';

export interface SafetyAmenityPin {
  id: string;
  placeId?: string;
  name: string;
  category: SafetyAmenityCategory;
  lat: number;
  lng: number;
  address?: string;
  neighborhood?: string;
  rating?: number;
  userRatingCount?: number;
  isOpenNow?: boolean;
  googleMapsUri?: string;
  source: SafetyAmenitySource;
}

export type SafetyAmenityVisibility = Record<SafetyAmenityCategory, boolean>;

export interface GroundingSourceLink {
  title: string;
  uri: string;
  placeId?: string;
}

export interface NearestCategoryInsight {
  category: SafetyAmenityCategory;
  pin: SafetyAmenityPin | null;
  distanceKm: number | null;
  walkMins: number | null;
  driveMins: number | null;
}

export interface SafetyEssentialsInsightSummary {
  referenceLabel: string;
  referenceLat: number;
  referenceLng: number;
  nearestByCategory: Record<SafetyAmenityCategory, NearestCategoryInsight>;
  countsByCategory: Record<SafetyAmenityCategory, number>;
  readinessLabel: string;
  readinessScore: number; // 0-100
}

export interface SafetyAmenityCategoryMeta {
  id: SafetyAmenityCategory;
  label: string;
  singularLabel: string;
  description: string;
  hex: string;
  darkHex: string;
  activeChipClass: string;
  badgeClass: string;
  ringClass: string;
}

export const SAFETY_AMENITY_CATEGORIES: SafetyAmenityCategory[] = [
  'police',
  'hospital',
  'supermarket',
];

export const DEFAULT_SAFETY_VISIBILITY: SafetyAmenityVisibility = {
  police: true,
  hospital: true,
  supermarket: true,
};

export const SAFETY_AMENITY_META: Record<
  SafetyAmenityCategory,
  SafetyAmenityCategoryMeta
> = {
  police: {
    id: 'police',
    label: 'Police',
    singularLabel: 'Police Station',
    description: 'Law enforcement stations & rapid-response posts',
    hex: '#2563EB',
    darkHex: '#3B82F6',
    activeChipClass:
      'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    ringClass: 'ring-blue-400',
  },
  hospital: {
    id: 'hospital',
    label: 'Hospitals',
    singularLabel: 'Hospital & Clinic',
    description: '24/7 hospitals, urgent care & medical clinics',
    hex: '#E11D48',
    darkHex: '#F43F5E',
    activeChipClass:
      'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:border-rose-500',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    ringClass: 'ring-rose-400',
  },
  supermarket: {
    id: 'supermarket',
    label: 'Supermarkets',
    singularLabel: 'Supermarket',
    description: 'Groceries, pharmacies & daily household essentials',
    hex: '#D97706',
    darkHex: '#F59E0B',
    activeChipClass:
      'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:border-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    ringClass: 'ring-amber-400',
  },
};

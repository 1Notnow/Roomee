import React, { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  SafetyAmenityCategory,
  SafetyAmenityPin,
} from '../../types/safetyAmenities.ts';
import { dedupeSafetyAmenityPins } from '../../utils/safetyAmenities.ts';

interface GooglePlacesSafetyLayerProps {
  centerLat: number;
  centerLng: number;
  enabled: boolean;
  onPlacesLoaded: (pins: SafetyAmenityPin[]) => void;
  onPlacesUnavailable?: () => void;
}

const CATEGORY_TYPE_GROUPS: Array<{
  category: SafetyAmenityCategory;
  includedTypes: string[];
}> = [
  { category: 'police', includedTypes: ['police'] },
  {
    category: 'hospital',
    includedTypes: ['hospital', 'general_hospital', 'medical_clinic'],
  },
  {
    category: 'supermarket',
    includedTypes: ['supermarket', 'grocery_store'],
  },
];

function extractLatLng(
  loc: google.maps.LatLng | google.maps.LatLngLiteral | null | undefined
): { lat: number; lng: number } | null {
  if (!loc) return null;
  const rawLat =
    typeof (loc as google.maps.LatLng).lat === 'function'
      ? (loc as google.maps.LatLng).lat()
      : (loc as google.maps.LatLngLiteral).lat;
  const rawLng =
    typeof (loc as google.maps.LatLng).lng === 'function'
      ? (loc as google.maps.LatLng).lng()
      : (loc as google.maps.LatLngLiteral).lng;
  if (typeof rawLat !== 'number' || typeof rawLng !== 'number') return null;
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng)) return null;
  return { lat: rawLat, lng: rawLng };
}

function extractDisplayName(displayName: unknown): string {
  if (typeof displayName === 'string') return displayName.trim();
  if (
    displayName &&
    typeof displayName === 'object' &&
    'text' in displayName &&
    typeof (displayName as { text?: unknown }).text === 'string'
  ) {
    return ((displayName as { text: string }).text || '').trim();
  }
  return '';
}

function isFatalQuotaOrAuthError(err: unknown): {
  isQuota: boolean;
  shouldHalt: boolean;
} {
  const msg = String((err as any)?.message || err || '').toUpperCase();
  const status = (err as any)?.status || (err as any)?.code;
  const isQuota =
    status === 429 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QUOTA');
  const shouldHalt =
    isQuota ||
    status === 403 ||
    status === 400 ||
    msg.includes('REQUEST_DENIED') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('INVALID_ARGUMENT');
  return { isQuota, shouldHalt };
}

export const GooglePlacesSafetyLayer: React.FC<
  GooglePlacesSafetyLayerProps
> = ({
  centerLat,
  centerLng,
  enabled,
  onPlacesLoaded,
  onPlacesUnavailable,
}) => {
  const placesLib = useMapsLibrary('places');

  const onPlacesLoadedRef = useRef(onPlacesLoaded);
  const onPlacesUnavailableRef = useRef(onPlacesUnavailable);
  onPlacesLoadedRef.current = onPlacesLoaded;
  onPlacesUnavailableRef.current = onPlacesUnavailable;

  const cacheRef = useRef<Record<string, SafetyAmenityPin[]>>({});
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<SafetyAmenityPin[]>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const haltedByErrorRef = useRef<boolean>(false);

  const gridLat = Number(centerLat.toFixed(2));
  const gridLng = Number(centerLng.toFixed(2));
  const requestKey = `${gridLat}:${gridLng}`;

  useEffect(() => {
    if (!enabled || !placesLib || haltedByErrorRef.current) return;

    const cached = cacheRef.current[requestKey];
    if (cached) {
      onPlacesLoadedRef.current(cached);
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    const PlaceCtor = placesLib.Place;
    const RankPref = placesLib.SearchNearbyRankPreference;

    if (!PlaceCtor || typeof PlaceCtor.searchNearby !== 'function') {
      haltedByErrorRef.current = true;
      onPlacesUnavailableRef.current?.();
      return;
    }

    const runSearch = async (): Promise<SafetyAmenityPin[]> => {
      const center = { lat: gridLat, lng: gridLng };
      const radiusMeters = 4500; // Strictly <= 50,000m per Places API (New) rules

      const settled = await Promise.all(
        CATEGORY_TYPE_GROUPS.map(async (group) => {
          const request = {
            fields: [
              'id',
              'displayName',
              'location',
              'formattedAddress',
              'rating',
              'userRatingCount',
              'googleMapsURI',
            ],
            locationRestriction: {
              center,
              radius: radiusMeters,
            },
            includedPrimaryTypes: group.includedTypes,
            maxResultCount: 10,
            rankPreference: RankPref?.DISTANCE,
            language: 'en',
            region: 'ke',
            internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
          };

          const { places } = await PlaceCtor.searchNearby(
            request as google.maps.places.SearchNearbyRequest
          );

          const pins: SafetyAmenityPin[] = [];
          for (const place of places || []) {
            const coords = extractLatLng(place.location);
            const name = extractDisplayName(place.displayName);
            if (!coords || !name) continue;
            pins.push({
              id: `gplaces_${group.category}_${place.id || `${coords.lat.toFixed(5)}_${coords.lng.toFixed(5)}`}`,
              placeId: place.id,
              name,
              category: group.category,
              lat: coords.lat,
              lng: coords.lng,
              address: place.formattedAddress || undefined,
              rating: typeof place.rating === 'number' ? place.rating : undefined,
              userRatingCount:
                typeof place.userRatingCount === 'number'
                  ? place.userRatingCount
                  : undefined,
              googleMapsUri: place.googleMapsURI || undefined,
              source: 'google_places',
            });
          }
          return pins;
        })
      );

      return dedupeSafetyAmenityPins(settled.flat());
    };

    const sharedPromise =
      inFlightRef.current && inFlightRef.current.key === requestKey
        ? inFlightRef.current.promise
        : (() => {
            const p = runSearch();
            inFlightRef.current = { key: requestKey, promise: p };
            return p;
          })();

    sharedPromise
      .then((pins) => {
        lastFetchedKeyRef.current = requestKey;
        cacheRef.current[requestKey] = pins;
        if (!cancelled) {
          onPlacesLoadedRef.current(pins);
          if (pins.length === 0) {
            onPlacesUnavailableRef.current?.();
          }
        }
      })
      .catch((err) => {
        // Latch lastFetchedKeyRef on errors so failed requests never auto-retry
        lastFetchedKeyRef.current = requestKey;
        const { isQuota, shouldHalt } = isFatalQuotaOrAuthError(err);
        if (shouldHalt) {
          haltedByErrorRef.current = true;
        }
        if (isQuota && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          onPlacesUnavailableRef.current?.();
        }
      })
      .finally(() => {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, placesLib, gridLat, gridLng, requestKey]);

  return null;
};

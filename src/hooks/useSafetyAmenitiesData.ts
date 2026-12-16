import { useEffect, useRef, useState } from 'react';
import {
  GroundingSourceLink,
  SafetyAmenityPin,
} from '../types/safetyAmenities.ts';
import { dedupeSafetyAmenityPins } from '../utils/safetyAmenities.ts';

interface UseSafetyAmenitiesParams {
  centerLat: number;
  centerLng: number;
  enabled: boolean;
  preferGooglePlaces: boolean;
  googlePlacesPins: SafetyAmenityPin[];
  googlePlacesUnavailable: boolean;
}

interface BackendAmenityCacheEntry {
  pins: SafetyAmenityPin[];
  groundingSummary?: string;
  groundingLinks?: GroundingSourceLink[];
  attribution?: string;
}

export function useSafetyAmenitiesData({
  centerLat,
  centerLng,
  enabled,
  preferGooglePlaces,
  googlePlacesPins,
  googlePlacesUnavailable,
}: UseSafetyAmenitiesParams) {
  const [backendPins, setBackendPins] = useState<SafetyAmenityPin[]>([]);
  const [groundingSummary, setGroundingSummary] = useState<string | null>(null);
  const [groundingLinks, setGroundingLinks] = useState<GroundingSourceLink[]>([]);
  const [attribution, setAttribution] = useState<string | null>(null);
  const [isLoadingAmenities, setIsLoadingAmenities] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const cacheRef = useRef<Record<string, BackendAmenityCacheEntry>>({});
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<BackendAmenityCacheEntry>;
  } | null>(null);
  const lastFetchedKeyRef = useRef<string>('');

  const gridLat = Number(centerLat.toFixed(2));
  const gridLng = Number(centerLng.toFixed(2));
  const requestKey = `${gridLat}:${gridLng}`;

  const shouldUseBackend =
    enabled && (!preferGooglePlaces || googlePlacesUnavailable || googlePlacesPins.length === 0);

  useEffect(() => {
    if (!shouldUseBackend) return;

    const cached = cacheRef.current[requestKey];
    if (cached) {
      setBackendPins(cached.pins);
      setGroundingSummary(cached.groundingSummary || null);
      setGroundingLinks(cached.groundingLinks || []);
      setAttribution(cached.attribution || null);
      setLoadError(null);
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setIsLoadingAmenities(true);
    setLoadError(null);

    const runFetch = async (): Promise<BackendAmenityCacheEntry> => {
      const res = await fetch(
        `/api/marketplace/safety-amenities?lat=${encodeURIComponent(
          String(gridLat)
        )}&lng=${encodeURIComponent(String(gridLng))}&radiusMeters=5500`
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        success?: boolean;
        pins?: SafetyAmenityPin[];
        groundingSummary?: string;
        groundingLinks?: GroundingSourceLink[];
        attribution?: string;
      };
      return {
        pins: Array.isArray(json.pins) ? json.pins : [],
        groundingSummary: json.groundingSummary,
        groundingLinks: Array.isArray(json.groundingLinks)
          ? json.groundingLinks
          : [],
        attribution: json.attribution,
      };
    };

    const shared =
      inFlightRef.current && inFlightRef.current.key === requestKey
        ? inFlightRef.current.promise
        : (() => {
            const p = runFetch();
            inFlightRef.current = { key: requestKey, promise: p };
            return p;
          })();

    shared
      .then((entry) => {
        lastFetchedKeyRef.current = requestKey;
        if (entry.pins.length > 0) {
          cacheRef.current[requestKey] = entry;
        }
        if (!cancelled) {
          setBackendPins(entry.pins);
          setGroundingSummary(entry.groundingSummary || null);
          setGroundingLinks(entry.groundingLinks || []);
          setAttribution(entry.attribution || null);
          setIsLoadingAmenities(false);
        }
      })
      .catch(() => {
        lastFetchedKeyRef.current = requestKey;
        if (!cancelled) {
          setLoadError('Live nearby places unavailable offline');
          setIsLoadingAmenities(false);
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
  }, [shouldUseBackend, gridLat, gridLng, requestKey]);

  const combinedPins = dedupeSafetyAmenityPins([
    ...googlePlacesPins,
    ...(googlePlacesPins.length > 0 ? [] : backendPins),
  ]);

  return {
    pins: combinedPins,
    groundingSummary,
    groundingLinks,
    attribution:
      googlePlacesPins.length > 0 ? 'Google Places' : attribution,
    isLoadingAmenities: shouldUseBackend && isLoadingAmenities,
    loadError,
  };
}

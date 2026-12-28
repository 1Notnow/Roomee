import { Router, type Request, type Response } from 'express';
import type {
  GroundingSourceLink,
  SafetyAmenityCategory,
  SafetyAmenityPin,
} from '../types/safetyAmenities.ts';
import { createGeminiClient, getGeminiApiKey } from './geminiClient.ts';

export const safetyAmenitiesRoutes = Router();

interface CachedAmenityResponse {
  pins: SafetyAmenityPin[];
  groundingSummary?: string;
  groundingLinks?: GroundingSourceLink[];
  attribution: string;
  fetchedAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const amenityCache = new Map<string, CachedAmenityResponse>();
const inFlightRequests = new Map<string, Promise<CachedAmenityResponse>>();
let geminiGroundingCooldownUntil = 0;

function calcKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatOsmName(rawName: unknown, category: SafetyAmenityCategory, roadOrArea?: string): string | null {
  const cleaned = typeof rawName === 'string' ? rawName.trim() : '';
  if (cleaned) {
    // Skip ultra-generic single-word lowercase entries unless we can pair them with street name
    const lower = cleaned.toLowerCase();
    if (
      (lower === 'supermarket' || lower === 'hospital' || lower === 'police') &&
      roadOrArea
    ) {
      const label =
        category === 'police'
          ? 'Police Post'
          : category === 'hospital'
          ? 'Medical Clinic'
          : 'Supermarket';
      return `${label} · ${roadOrArea}`;
    }
    return cleaned;
  }
  if (roadOrArea) {
    const label =
      category === 'police'
        ? 'Police Post'
        : category === 'hospital'
        ? 'Health Clinic'
        : 'Supermarket';
    return `${label} (${roadOrArea})`;
  }
  return null;
}

async function fetchNominatimCategory(
  category: SafetyAmenityCategory,
  lat: number,
  lng: number,
  deltaLat: number,
  deltaLng: number
): Promise<SafetyAmenityPin[]> {
  const osmTag =
    category === 'police'
      ? '[amenity=police]'
      : category === 'hospital'
      ? '[amenity=hospital]'
      : '[shop=supermarket]';

  const left = (lng - deltaLng).toFixed(5);
  const top = (lat + deltaLat).toFixed(5);
  const right = (lng + deltaLng).toFixed(5);
  const bottom = (lat - deltaLat).toFixed(5);

  const url =
    `https://nominatim.openstreetmap.org/search?` +
    `q=${encodeURIComponent(osmTag)}&format=jsonv2&addressdetails=1&limit=20` +
    `&viewbox=${left},${top},${right},${bottom}&bounded=1`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'RoomeeKenyaHousingApp/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<Record<string, any>>;
    if (!Array.isArray(rows)) return [];

    const out: SafetyAmenityPin[] = [];
    for (const row of rows) {
      const pLat = Number(row.lat);
      const pLng = Number(row.lon);
      if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;

      const addr = row.address && typeof row.address === 'object' ? row.address : {};
      const road = typeof addr.road === 'string' ? addr.road : undefined;
      const neighborhood =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city_district ||
        undefined;

      const resolvedName = formatOsmName(row.name, category, road || neighborhood);
      if (!resolvedName) continue;

      const addressParts = [road, neighborhood, addr.city || 'Nairobi'].filter(
        (part): part is string => typeof part === 'string' && part.trim().length > 0
      );

      out.push({
        id: `osm_${category}_${row.osm_type || 'n'}_${row.osm_id || row.place_id}`,
        name: resolvedName,
        category,
        lat: pLat,
        lng: pLng,
        address: addressParts.join(', ') || undefined,
        neighborhood: typeof neighborhood === 'string' ? neighborhood : undefined,
        googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
        source: 'openstreetmap',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchPhotonCategory(
  category: SafetyAmenityCategory,
  lat: number,
  lng: number,
  deltaLat: number,
  deltaLng: number
): Promise<SafetyAmenityPin[]> {
  const queries =
    category === 'police'
      ? [{ q: 'police', tag: 'amenity:police' }]
      : category === 'hospital'
      ? [
          { q: 'hospital', tag: 'amenity:hospital' },
          { q: 'clinic', tag: 'amenity:clinic' },
        ]
      : [
          { q: 'supermarket', tag: 'shop:supermarket' },
          { q: 'Naivas', tag: 'shop:supermarket' },
          { q: 'Carrefour', tag: 'shop:supermarket' },
          { q: 'Quickmart', tag: 'shop:supermarket' },
        ];

  const bbox = `${(lng - deltaLng).toFixed(5)},${(lat - deltaLat).toFixed(5)},${(lng + deltaLng).toFixed(5)},${(lat + deltaLat).toFixed(5)}`;

  const results = await Promise.all(
    queries.map(async ({ q, tag }) => {
      const url =
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}` +
        `&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}` +
        `&bbox=${bbox}&osm_tag=${encodeURIComponent(tag)}&limit=10`;
      try {
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) return [] as SafetyAmenityPin[];
        const json = (await res.json()) as {
          features?: Array<{
            properties?: Record<string, any>;
            geometry?: { coordinates?: [number, number] };
          }>;
        };
        const features = Array.isArray(json?.features) ? json.features : [];
        const pins: SafetyAmenityPin[] = [];
        for (const f of features) {
          const coords = f.geometry?.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) continue;
          const pLng = Number(coords[0]);
          const pLat = Number(coords[1]);
          if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;

          const props = f.properties || {};
          const street = typeof props.street === 'string' ? props.street : undefined;
          const locality =
            typeof props.locality === 'string'
              ? props.locality
              : typeof props.district === 'string'
              ? props.district
              : undefined;
          const resolvedName = formatOsmName(
            props.name,
            category,
            street || locality
          );
          if (!resolvedName) continue;

          const addr = [street, locality, props.city || 'Nairobi']
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .join(', ');

          pins.push({
            id: `photon_${category}_${props.osm_type || 'N'}_${props.osm_id || `${pLat.toFixed(5)}_${pLng.toFixed(5)}`}`,
            name: resolvedName,
            category,
            lat: pLat,
            lng: pLng,
            address: addr || undefined,
            neighborhood: locality,
            googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
            source: 'openstreetmap',
          });
        }
        return pins;
      } catch {
        return [] as SafetyAmenityPin[];
      }
    })
  );

  return results.flat();
}

async function fetchOptionalMapsGroundingInsight(
  lat: number,
  lng: number
): Promise<{ groundingSummary?: string; groundingLinks?: GroundingSourceLink[] }> {
  if (!getGeminiApiKey() || Date.now() < geminiGroundingCooldownUntil) {
    return {};
  }

  try {
    const ai = createGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        'Give a brief 2-sentence neighborhood safety and daily convenience overview for renters near this coordinate, noting nearby police posts, hospitals, and major supermarkets.',
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: { latitude: lat, longitude: lng },
          },
        },
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const links: GroundingSourceLink[] = [];
    for (const chunk of chunks as Array<{ maps?: { uri?: string; title?: string; placeId?: string } }>) {
      if (chunk?.maps?.uri && chunk?.maps?.title) {
        links.push({
          title: chunk.maps.title,
          uri: chunk.maps.uri,
          placeId: chunk.maps.placeId,
        });
      }
    }

    return {
      groundingSummary: response.text?.trim() || undefined,
      groundingLinks: links.length > 0 ? links.slice(0, 8) : undefined,
    };
  } catch (err: any) {
    const status = err?.status || err?.statusCode;
    if (status === 429 || status === 403 || String(err?.message || '').includes('429')) {
      geminiGroundingCooldownUntil = Date.now() + 10 * 60 * 1000;
    }
    return {};
  }
}

function dedupeAndSortByDistance(
  pins: SafetyAmenityPin[],
  lat: number,
  lng: number,
  maxRadiusKm: number
): SafetyAmenityPin[] {
  const byCategory: Record<SafetyAmenityCategory, SafetyAmenityPin[]> = {
    police: [],
    hospital: [],
    supermarket: [],
  };

  for (const pin of pins) {
    const distKm = calcKm(lat, lng, pin.lat, pin.lng);
    if (distKm > maxRadiusKm) continue;

    const bucket = byCategory[pin.category];
    const norm = pin.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const exists = bucket.some((existing) => {
      const sameDist = calcKm(existing.lat, existing.lng, pin.lat, pin.lng) < 0.1;
      const existingNorm = existing.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      return sameDist || (norm === existingNorm && calcKm(existing.lat, existing.lng, pin.lat, pin.lng) < 0.35);
    });
    if (!exists) {
      bucket.push(pin);
    }
  }

  const finalList: SafetyAmenityPin[] = [];
  (['police', 'hospital', 'supermarket'] as SafetyAmenityCategory[]).forEach((cat) => {
    const sorted = byCategory[cat]
      .sort((a, b) => calcKm(lat, lng, a.lat, a.lng) - calcKm(lat, lng, b.lat, b.lng))
      .slice(0, 12);
    finalList.push(...sorted);
  });

  return finalList;
}

safetyAmenitiesRoutes.get(
  '/api/marketplace/safety-amenities',
  async (req: Request, res: Response) => {
    const rawLat = Number(req.query.lat ?? -1.2833);
    const rawLng = Number(req.query.lng ?? 36.8172);
    const rawRadius = Number(req.query.radiusMeters ?? 5500);
    const includeGrounding = req.query.grounding === '1';

    if (
      !Number.isFinite(rawLat) ||
      !Number.isFinite(rawLng) ||
      rawLat < -90 ||
      rawLat > 90 ||
      rawLng < -180 ||
      rawLng > 180
    ) {
      return res.status(400).json({
        success: false,
        error: 'Valid lat and lng coordinates are required.',
      });
    }

    const radiusMeters = Math.min(12000, Math.max(1000, Number.isFinite(rawRadius) ? rawRadius : 5500));
    const maxRadiusKm = radiusMeters / 1000;
    const gridKey = `${rawLat.toFixed(2)}:${rawLng.toFixed(2)}:${Math.round(radiusMeters / 500) * 500}`;

    const cached = amenityCache.get(gridKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return res.json({
        success: true,
        cached: true,
        ...cached,
      });
    }

    let pending = inFlightRequests.get(gridKey);
    if (!pending) {
      const deltaLat = maxRadiusKm / 111;
      const deltaLng =
        maxRadiusKm / (111 * Math.max(0.2, Math.cos((rawLat * Math.PI) / 180)));

      pending = (async (): Promise<CachedAmenityResponse> => {
        const [
          nomPolice,
          nomHospital,
          nomSupermarket,
          phPolice,
          phHospital,
          phSupermarket,
          grounding,
        ] = await Promise.all([
          fetchNominatimCategory('police', rawLat, rawLng, deltaLat, deltaLng),
          fetchNominatimCategory('hospital', rawLat, rawLng, deltaLat, deltaLng),
          fetchNominatimCategory('supermarket', rawLat, rawLng, deltaLat, deltaLng),
          fetchPhotonCategory('police', rawLat, rawLng, deltaLat, deltaLng),
          fetchPhotonCategory('hospital', rawLat, rawLng, deltaLat, deltaLng),
          fetchPhotonCategory('supermarket', rawLat, rawLng, deltaLat, deltaLng),
          includeGrounding
            ? fetchOptionalMapsGroundingInsight(rawLat, rawLng)
            : Promise.resolve<{
                groundingSummary?: string;
                groundingLinks?: GroundingSourceLink[];
              }>({}),
        ]);

        const merged = dedupeAndSortByDistance(
          [
            ...nomPolice,
            ...phPolice,
            ...nomHospital,
            ...phHospital,
            ...nomSupermarket,
            ...phSupermarket,
          ],
          rawLat,
          rawLng,
          maxRadiusKm
        );

        const payload: CachedAmenityResponse = {
          pins: merged,
          ...(grounding.groundingSummary
            ? { groundingSummary: grounding.groundingSummary }
            : {}),
          ...(grounding.groundingLinks
            ? { groundingLinks: grounding.groundingLinks }
            : {}),
          attribution: '© OpenStreetMap contributors',
          fetchedAt: Date.now(),
        };

        if (merged.length > 0) {
          amenityCache.set(gridKey, payload);
        }
        return payload;
      })().finally(() => {
        inFlightRequests.delete(gridKey);
      });

      inFlightRequests.set(gridKey, pending);
    }

    try {
      const result = await pending;
      return res.json({
        success: true,
        cached: false,
        ...result,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || 'Unable to load nearby neighborhood amenities.',
      });
    }
  }
);

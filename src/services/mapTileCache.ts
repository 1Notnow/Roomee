export type CachedMapType = 'roadmap' | 'hybrid';

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface TileCoord {
  z: number;
  x: number;
  y: number;
}

export interface CachedPropertyLocation {
  id: string;
  title: string;
  unitNumber: string;
  neighborhood: string;
  city: string;
  rentMonthly: number;
  bedrooms: number;
  bathrooms: number;
  lat: number;
  lng: number;
  isSponsored?: boolean;
  instantTourAvailable?: boolean;
  availableDate?: string;
  image?: string;
  cachedAt: number;
}

export interface CachedMapTile {
  key: string;
  z: number;
  x: number;
  y: number;
  mapType: CachedMapType;
  isDark: boolean;
  bounds: GeoBounds;
  dataUrl: string;
  cachedAt: number;
  lastAccessedAt: number;
}

export interface CachedViewportState {
  center: { lat: number; lng: number };
  zoom: number;
  mapType: CachedMapType;
  updatedAt: number;
}

const DB_NAME = 'roomee_map_cache_db';
const DB_VERSION = 1;
const TILES_STORE = 'tiles';
const META_STORE = 'meta';
const TILE_CACHE_NAME = 'roomee-map-tiles-v1';

// Compliance limits: keep recent tiles up to 24h and property coords max 30 days
export const MAX_CACHED_TILE_SLOTS = 240;
export const TILE_TTL_MS = 24 * 60 * 60 * 1000;
export const COORDINATE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const NAIROBI_ARTERIALS: Array<{
  name: string;
  points: Array<[number, number]>;
  weight: number;
}> = [
  {
    name: 'Waiyaki Way',
    weight: 2.2,
    points: [
      [-1.258, 36.742],
      [-1.265, 36.784],
      [-1.269, 36.803],
      [-1.278, 36.817],
    ],
  },
  {
    name: 'Uhuru Hwy / Mombasa Rd',
    weight: 2.4,
    points: [
      [-1.278, 36.817],
      [-1.292, 36.821],
      [-1.318, 36.834],
      [-1.345, 36.885],
    ],
  },
  {
    name: 'Thika Superhighway',
    weight: 2.2,
    points: [
      [-1.275, 36.823],
      [-1.256, 36.846],
      [-1.233, 36.876],
      [-1.216, 36.898],
    ],
  },
  {
    name: 'Ngong Rd',
    weight: 2.0,
    points: [
      [-1.291, 36.813],
      [-1.298, 36.786],
      [-1.304, 36.752],
      [-1.318, 36.722],
    ],
  },
  {
    name: 'Limuru Rd',
    weight: 1.7,
    points: [
      [-1.274, 36.821],
      [-1.261, 36.816],
      [-1.242, 36.811],
      [-1.224, 36.802],
    ],
  },
  {
    name: 'Langata Rd',
    weight: 1.9,
    points: [
      [-1.302, 36.821],
      [-1.319, 36.806],
      [-1.335, 36.774],
      [-1.354, 36.746],
    ],
  },
  {
    name: 'Ring Rd Westlands / Kilimani',
    weight: 1.6,
    points: [
      [-1.258, 36.808],
      [-1.271, 36.798],
      [-1.289, 36.787],
      [-1.301, 36.792],
    ],
  },
  {
    name: 'Jogoo Rd',
    weight: 1.7,
    points: [
      [-1.288, 36.835],
      [-1.292, 36.862],
      [-1.289, 36.893],
    ],
  },
];

const NAIROBI_GREEN_ZONES: Array<{
  name: string;
  lat: number;
  lng: number;
  rxDeg: number;
  ryDeg: number;
}> = [
  { name: 'Karura Forest', lat: -1.241, lng: 36.831, rxDeg: 0.019, ryDeg: 0.015 },
  { name: 'Uhuru Park', lat: -1.290, lng: 36.816, rxDeg: 0.006, ryDeg: 0.005 },
  { name: 'Nairobi Arboretum', lat: -1.274, lng: 36.803, rxDeg: 0.006, ryDeg: 0.005 },
  { name: 'City Park', lat: -1.263, lng: 36.829, rxDeg: 0.007, ryDeg: 0.006 },
];

const NAIROBI_LOCAL_LABELS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Westlands', lat: -1.2648, lng: 36.8019 },
  { name: 'Kilimani', lat: -1.2921, lng: 36.7856 },
  { name: 'Parklands', lat: -1.2626, lng: 36.8184 },
  { name: 'CBD', lat: -1.2833, lng: 36.8172 },
  { name: 'Ngara', lat: -1.2755, lng: 36.8215 },
  { name: 'Riverside', lat: -1.2705, lng: 36.7945 },
  { name: 'Kileleshwa', lat: -1.2812, lng: 36.7795 },
  { name: 'Lavington', lat: -1.2825, lng: 36.7625 },
  { name: 'South B', lat: -1.3105, lng: 36.8342 },
  { name: 'Roysambu', lat: -1.2185, lng: 36.8895 },
];

export function buildTileKey(mapType: CachedMapType, z: number, x: number, y: number): string {
  return `${mapType}:${z}:${x}:${y}`;
}

export function latLngToWorldFraction(lat: number, lng: number): { wx: number; wy: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const wx = (lng + 180) / 360;
  const wy = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
  return { wx, wy };
}

export function latLngToTileCoords(lat: number, lng: number, zoom: number): TileCoord {
  const z = Math.max(0, Math.min(19, Math.floor(zoom)));
  const n = 2 ** z;
  const { wx, wy } = latLngToWorldFraction(lat, lng);
  const x = Math.max(0, Math.min(n - 1, Math.floor(wx * n)));
  const y = Math.max(0, Math.min(n - 1, Math.floor(wy * n)));
  return { z, x, y };
}

export function tileCoordsToLatLngBounds(z: number, x: number, y: number): GeoBounds {
  const n = 2 ** z;
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const northRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const southRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n)));
  return {
    north: (northRad * 180) / Math.PI,
    south: (southRad * 180) / Math.PI,
    east,
    west,
  };
}

export function latLngToViewportPixel(
  lat: number,
  lng: number,
  center: { lat: number; lng: number },
  zoom: number,
  width: number,
  height: number
): { px: number; py: number } {
  const scale = 256 * 2 ** zoom;
  const target = latLngToWorldFraction(lat, lng);
  const origin = latLngToWorldFraction(center.lat, center.lng);
  return {
    px: width / 2 + (target.wx - origin.wx) * scale,
    py: height / 2 + (target.wy - origin.wy) * scale,
  };
}

export function pixelDeltaToLatLng(
  dx: number,
  dy: number,
  center: { lat: number; lng: number },
  zoom: number
): { lat: number; lng: number } {
  const scale = 256 * 2 ** zoom;
  const origin = latLngToWorldFraction(center.lat, center.lng);
  const wx = origin.wx - dx / scale;
  const wy = Math.max(0.01, Math.min(0.99, origin.wy - dy / scale));
  const lng = wx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * wy;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

export function getViewportTileCoords(params: {
  center: { lat: number; lng: number };
  zoom: number;
  width: number;
  height: number;
}): TileCoord[] {
  const z = Math.max(10, Math.min(18, Math.round(params.zoom)));
  const n = 2 ** z;
  const scale = 256 * n;
  const origin = latLngToWorldFraction(params.center.lat, params.center.lng);
  const halfW = Math.max(160, params.width) / 2;
  const halfH = Math.max(180, params.height) / 2;

  const minTileX = Math.max(0, Math.floor(((origin.wx * scale - halfW) / 256)));
  const maxTileX = Math.min(n - 1, Math.floor(((origin.wx * scale + halfW) / 256)));
  const minTileY = Math.max(0, Math.floor(((origin.wy * scale - halfH) / 256)));
  const maxTileY = Math.min(n - 1, Math.floor(((origin.wy * scale + halfH) / 256)));

  const coords: TileCoord[] = [];
  for (let x = minTileX; x <= maxTileX; x++) {
    for (let y = minTileY; y <= maxTileY; y++) {
      coords.push({ z, x, y });
      if (coords.length >= 24) return coords;
    }
  }
  return coords;
}

function latLngToTilePixel(
  lat: number,
  lng: number,
  z: number,
  tileX: number,
  tileY: number
): { x: number; y: number } {
  const n = 2 ** z;
  const { wx, wy } = latLngToWorldFraction(lat, lng);
  return {
    x: (wx * n - tileX) * 256,
    y: (wy * n - tileY) * 256,
  };
}

export function renderCartographicFallbackTileUrl(params: {
  z: number;
  x: number;
  y: number;
  mapType: CachedMapType;
  isDark: boolean;
}): string {
  const { z, x, y, mapType, isDark } = params;
  const bounds = tileCoordsToLatLngBounds(z, x, y);
  const bg =
    mapType === 'hybrid'
      ? isDark
        ? '#0f1c1a'
        : '#1e2c26'
      : isDark
      ? '#111927'
      : '#f3f5f8';
  const gridStroke =
    mapType === 'hybrid'
      ? 'rgba(148,163,184,0.12)'
      : isDark
      ? 'rgba(148,163,184,0.08)'
      : 'rgba(148,163,184,0.22)';
  const minorBlockFill =
    mapType === 'hybrid'
      ? 'rgba(255,255,255,0.03)'
      : isDark
      ? 'rgba(30,41,59,0.55)'
      : 'rgba(226,232,240,0.45)';
  const roadStroke =
    mapType === 'hybrid'
      ? '#cbd5e1'
      : isDark
      ? '#334155'
      : '#cbd5e1';
  const arterialStroke =
    mapType === 'hybrid'
      ? '#f59e0b'
      : isDark
      ? '#0f766e'
      : '#94a3b8';
  const parkFill =
    mapType === 'hybrid'
      ? 'rgba(16,185,129,0.22)'
      : isDark
      ? 'rgba(6,95,70,0.28)'
      : 'rgba(187,247,208,0.65)';
  const textFill = isDark || mapType === 'hybrid' ? '#94a3b8' : '#475569';

  // Deterministic subtle urban block rectangles per tile
  const blockSeed = ((x * 73856093) ^ (y * 19349663) ^ z) >>> 0;
  const blocks: string[] = [];
  for (let i = 0; i < 6; i++) {
    const bx = ((blockSeed >> (i * 4)) & 7) * 28 + 12;
    const by = ((blockSeed >> (i * 3 + 2)) & 7) * 28 + 12;
    const bw = 20 + (((blockSeed + i * 17) & 3) * 8);
    const bh = 16 + (((blockSeed + i * 11) & 3) * 6);
    blocks.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="${minorBlockFill}"/>`);
  }

  // Green zones intersecting or close to tile
  const parks = NAIROBI_GREEN_ZONES.filter(
    (gz) =>
      gz.lat + gz.ryDeg >= bounds.south &&
      gz.lat - gz.ryDeg <= bounds.north &&
      gz.lng + gz.rxDeg >= bounds.west &&
      gz.lng - gz.rxDeg <= bounds.east
  )
    .map((gz) => {
      const p1 = latLngToTilePixel(gz.lat + gz.ryDeg, gz.lng - gz.rxDeg, z, x, y);
      const p2 = latLngToTilePixel(gz.lat - gz.ryDeg, gz.lng + gz.rxDeg, z, x, y);
      const cx = (p1.x + p2.x) / 2;
      const cy = (p1.y + p2.y) / 2;
      const rx = Math.max(8, Math.abs(p2.x - p1.x) / 2);
      const ry = Math.max(8, Math.abs(p2.y - p1.y) / 2);
      return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${parkFill}"/>`;
    })
    .join('');

  // Major arterial highways clipped naturally to 256x256 tile space
  const roads = NAIROBI_ARTERIALS.map((road) => {
    const pts = road.points.map(([lat, lng]) => latLngToTilePixel(lat, lng, z, x, y));
    const inExtendedTile = pts.some(
      (pt) => pt.x >= -140 && pt.x <= 396 && pt.y >= -140 && pt.y <= 396
    );
    if (!inExtendedTile) return '';
    const d = pts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');
    return `<path d="${d}" fill="none" stroke="${arterialStroke}" stroke-width="${(road.weight * 1.4).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>`;
  }).join('');

  // Neighborhood labels inside tile bounds
  const labels = NAIROBI_LOCAL_LABELS.filter(
    (l) =>
      l.lat <= bounds.north &&
      l.lat >= bounds.south &&
      l.lng >= bounds.west &&
      l.lng <= bounds.east
  )
    .map((l) => {
      const p = latLngToTilePixel(l.lat, l.lng, z, x, y);
      return `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="600" fill="${textFill}" opacity="0.9">${l.name}</text>`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect width="256" height="256" fill="${bg}"/>
    <path d="M64 0V256M128 0V256M192 0V256M0 64H256M0 128H256M0 192H256" stroke="${gridStroke}" stroke-width="1"/>
    <path d="M0 32H256M0 160H256M96 0V256M224 0V256" stroke="${roadStroke}" stroke-width="0.75" opacity="0.45"/>
    ${blocks.join('')}
    ${parks}
    ${roads}
    ${labels}
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

class RoomeeMapTileCacheManager {
  private memoryTiles: Record<string, CachedMapTile> = {};
  private lruOrder: string[] = [];
  private cachedProperties: CachedPropertyLocation[] = [];
  private lastViewport: CachedViewportState | null = null;
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private hydrated = false;

  private openDatabase(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(TILES_STORE)) {
            db.createObjectStore(TILES_STORE, { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains(META_STORE)) {
            db.createObjectStore(META_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  async hydrate(): Promise<void> {
    if (this.hydrated) return;
    this.hydrated = true;

    const now = Date.now();
    const db = await this.openDatabase();
    if (!db) {
      this.hydrateFromLocalStorage(now);
      return;
    }

    try {
      const tx = db.transaction([TILES_STORE, META_STORE], 'readonly');
      const tileStore = tx.objectStore(TILES_STORE);
      const metaStore = tx.objectStore(META_STORE);

      const tiles = await new Promise<CachedMapTile[]>((resolve) => {
        const req = tileStore.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      });

      const validTiles = tiles
        .filter((t) => now - t.cachedAt <= TILE_TTL_MS)
        .sort((a, b) => b.lastAccessedAt - a.lastAccessedAt)
        .slice(0, MAX_CACHED_TILE_SLOTS);

      for (const tile of validTiles) {
        this.memoryTiles[tile.key] = tile;
        this.lruOrder.push(tile.key);
      }

      const propsMeta = await new Promise<{ items?: CachedPropertyLocation[] } | null>((resolve) => {
        const req = metaStore.get('recent_properties');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (propsMeta?.items) {
        this.cachedProperties = propsMeta.items.filter(
          (p) => now - p.cachedAt <= COORDINATE_TTL_MS
        );
      }

      const vpMeta = await new Promise<{ state?: CachedViewportState } | null>((resolve) => {
        const req = metaStore.get('last_viewport');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (vpMeta?.state && now - vpMeta.state.updatedAt <= TILE_TTL_MS) {
        this.lastViewport = vpMeta.state;
      }
    } catch {
      this.hydrateFromLocalStorage(now);
    }
  }

  private hydrateFromLocalStorage(now: number): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const rawProps = window.localStorage.getItem('roomee_cached_property_locs_v1');
      if (rawProps) {
        const parsed = JSON.parse(rawProps);
        if (Array.isArray(parsed)) {
          this.cachedProperties = parsed.filter((p) => now - (p.cachedAt || 0) <= COORDINATE_TTL_MS);
        }
      }
      const rawVp = window.localStorage.getItem('roomee_cached_viewport_v1');
      if (rawVp) {
        const parsedVp = JSON.parse(rawVp);
        if (parsedVp && now - (parsedVp.updatedAt || 0) <= TILE_TTL_MS) {
          this.lastViewport = parsedVp;
        }
      }
    } catch {
      // Ignore storage parsing errors
    }
  }

  private touchLruKey(key: string): void {
    this.lruOrder = [key, ...this.lruOrder.filter((k) => k !== key)];
    while (this.lruOrder.length > MAX_CACHED_TILE_SLOTS) {
      const evicted = this.lruOrder.pop();
      if (evicted) {
        delete this.memoryTiles[evicted];
        void this.deleteTileFromIdb(evicted);
      }
    }
  }

  private async deleteTileFromIdb(key: string): Promise<void> {
    const db = await this.openDatabase();
    if (!db) return;
    try {
      const tx = db.transaction(TILES_STORE, 'readwrite');
      tx.objectStore(TILES_STORE).delete(key);
    } catch {
      // Ignore deletion errors
    }
  }

  private async persistTilesToIdb(tiles: CachedMapTile[]): Promise<void> {
    if (tiles.length === 0) return;
    const db = await this.openDatabase();
    if (!db) return;
    try {
      const tx = db.transaction(TILES_STORE, 'readwrite');
      const store = tx.objectStore(TILES_STORE);
      for (const tile of tiles) {
        store.put(tile);
      }
    } catch {
      // Ignore write failures
    }
  }

  private async persistMeta(
    properties?: CachedPropertyLocation[],
    viewport?: CachedViewportState
  ): Promise<void> {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        if (properties) {
          window.localStorage.setItem(
            'roomee_cached_property_locs_v1',
            JSON.stringify(properties)
          );
        }
        if (viewport) {
          window.localStorage.setItem('roomee_cached_viewport_v1', JSON.stringify(viewport));
        }
      } catch {
        // Ignore quota exceeded
      }
    }

    const db = await this.openDatabase();
    if (!db) return;
    try {
      const tx = db.transaction(META_STORE, 'readwrite');
      const store = tx.objectStore(META_STORE);
      if (properties) {
        store.put({ id: 'recent_properties', items: properties });
      }
      if (viewport) {
        store.put({ id: 'last_viewport', state: viewport });
      }
    } catch {
      // Ignore IDB write error
    }
  }

  async captureViewportTiles(params: {
    center: { lat: number; lng: number };
    zoom: number;
    width: number;
    height: number;
    mapType: CachedMapType;
    isDark: boolean;
    properties?: CachedPropertyLocation[];
  }): Promise<number> {
    await this.hydrate();
    const now = Date.now();
    const coords = getViewportTileCoords({
      center: params.center,
      zoom: params.zoom,
      width: params.width,
      height: params.height,
    });

    const newlyStored: CachedMapTile[] = [];
    for (const c of coords) {
      const key = buildTileKey(params.mapType, c.z, c.x, c.y);
      const existing = this.memoryTiles[key];
      const shouldRefreshVisual =
        !existing || existing.isDark !== params.isDark || now - existing.cachedAt > TILE_TTL_MS;

      const tile: CachedMapTile = shouldRefreshVisual
        ? {
            key,
            z: c.z,
            x: c.x,
            y: c.y,
            mapType: params.mapType,
            isDark: params.isDark,
            bounds: tileCoordsToLatLngBounds(c.z, c.x, c.y),
            dataUrl: renderCartographicFallbackTileUrl({
              z: c.z,
              x: c.x,
              y: c.y,
              mapType: params.mapType,
              isDark: params.isDark,
            }),
            cachedAt: now,
            lastAccessedAt: now,
          }
        : {
            ...existing,
            lastAccessedAt: now,
          };

      this.memoryTiles[key] = tile;
      this.touchLruKey(key);
      newlyStored.push(tile);
    }

    await this.persistTilesToIdb(newlyStored);

    if (params.properties && params.properties.length > 0) {
      const byId: Record<string, CachedPropertyLocation> = {};
      for (const existingProp of this.cachedProperties) {
        if (now - existingProp.cachedAt <= COORDINATE_TTL_MS) {
          byId[existingProp.id] = existingProp;
        }
      }
      for (const incoming of params.properties) {
        byId[incoming.id] = { ...incoming, cachedAt: now };
      }
      this.cachedProperties = Object.values(byId).slice(0, 120);
    }

    const viewportState: CachedViewportState = {
      center: params.center,
      zoom: params.zoom,
      mapType: params.mapType,
      updatedAt: now,
    };
    this.lastViewport = viewportState;

    await this.persistMeta(
      params.properties ? this.cachedProperties : undefined,
      viewportState
    );

    return Object.keys(this.memoryTiles).length;
  }

  async getTilesForViewport(params: {
    center: { lat: number; lng: number };
    zoom: number;
    width: number;
    height: number;
    mapType: CachedMapType;
    isDark: boolean;
  }): Promise<Array<CachedMapTile & { fromCache: boolean }>> {
    await this.hydrate();
    const now = Date.now();
    const coords = getViewportTileCoords({
      center: params.center,
      zoom: params.zoom,
      width: params.width,
      height: params.height,
    });

    const resolved: Array<CachedMapTile & { fromCache: boolean }> = [];
    for (const c of coords) {
      const key = buildTileKey(params.mapType, c.z, c.x, c.y);
      const exact = this.memoryTiles[key];
      if (exact && now - exact.cachedAt <= TILE_TTL_MS) {
        exact.lastAccessedAt = now;
        this.touchLruKey(key);
        resolved.push({ ...exact, fromCache: true });
        continue;
      }

      // Check alternate mapType at same (z,x,y)
      const altKey = buildTileKey(
        params.mapType === 'roadmap' ? 'hybrid' : 'roadmap',
        c.z,
        c.x,
        c.y
      );
      const alt = this.memoryTiles[altKey];
      if (alt && now - alt.cachedAt <= TILE_TTL_MS) {
        resolved.push({ ...alt, fromCache: true });
        continue;
      }

      // Check parent zoom cached tile (1..2 levels up) so adjacent pans keep cached coverage
      let parentFound: CachedMapTile | null = null;
      for (let dz = 1; dz <= 2; dz++) {
        const pz = c.z - dz;
        if (pz < 10) break;
        const px = Math.floor(c.x / 2 ** dz);
        const py = Math.floor(c.y / 2 ** dz);
        const pKey = buildTileKey(params.mapType, pz, px, py);
        const pTile = this.memoryTiles[pKey];
        if (pTile && now - pTile.cachedAt <= TILE_TTL_MS) {
          parentFound = pTile;
          break;
        }
      }

      resolved.push({
        key,
        z: c.z,
        x: c.x,
        y: c.y,
        mapType: params.mapType,
        isDark: params.isDark,
        bounds: tileCoordsToLatLngBounds(c.z, c.x, c.y),
        dataUrl: renderCartographicFallbackTileUrl({
          z: c.z,
          x: c.x,
          y: c.y,
          mapType: params.mapType,
          isDark: params.isDark,
        }),
        cachedAt: parentFound?.cachedAt || now,
        lastAccessedAt: now,
        fromCache: Boolean(parentFound),
      });
    }

    return resolved;
  }

  async getStats(): Promise<{
    tileCount: number;
    swCachedCount: number;
    cachedProperties: CachedPropertyLocation[];
    lastViewport: CachedViewportState | null;
  }> {
    await this.hydrate();
    let swCachedCount = 0;
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await window.caches.open(TILE_CACHE_NAME);
        const keys = await cache.keys();
        swCachedCount = keys.length;
      } catch {
        swCachedCount = 0;
      }
    }

    return {
      tileCount: Object.keys(this.memoryTiles).length,
      swCachedCount,
      cachedProperties: this.cachedProperties,
      lastViewport: this.lastViewport,
    };
  }

  async clearCache(): Promise<void> {
    this.memoryTiles = {};
    this.lruOrder = [];
    this.cachedProperties = [];
    this.lastViewport = null;

    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.removeItem('roomee_cached_property_locs_v1');
        window.localStorage?.removeItem('roomee_cached_viewport_v1');
      } catch {
        // Ignore
      }
      if ('caches' in window) {
        try {
          await window.caches.delete(TILE_CACHE_NAME);
        } catch {
          // Ignore
        }
      }
    }

    const db = await this.openDatabase();
    if (db) {
      try {
        const tx = db.transaction([TILES_STORE, META_STORE], 'readwrite');
        tx.objectStore(TILES_STORE).clear();
        tx.objectStore(META_STORE).clear();
      } catch {
        // Ignore
      }
    }
  }
}

export const mapTileCache = new RoomeeMapTileCacheManager();

export async function registerMapTileServiceWorker(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.register('/roomee-map-tile-sw.js', {
      scope: '/',
    });
    return Boolean(reg);
  } catch {
    return false;
  }
}

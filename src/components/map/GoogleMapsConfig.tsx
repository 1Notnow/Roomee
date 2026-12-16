import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { WifiOff, X } from 'lucide-react';
import {
  CachedMapTile,
  CachedMapType,
  CachedPropertyLocation,
  CachedViewportState,
  mapTileCache,
  registerMapTileServiceWorker,
} from '../../services/mapTileCache.ts';

export const GOOGLE_MAPS_API_KEY: string =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const GOOGLE_MAP_ID = 'DEMO_MAP_ID';

export const GOOGLE_MAPS_ATTRIBUTION_IDS: string[] = [
  'gmp_mcp_codeassist_v1_aistudio',
];

export const NAIROBI_CENTER: google.maps.LatLngLiteral = {
  lat: -1.2833,
  lng: 36.8172,
};

interface MapsConfiguredContextValue {
  hasApiKey: boolean;
}

const MapsConfiguredContext = createContext<MapsConfiguredContextValue>({
  hasApiKey: false,
});

export function useMapsConfigured(): boolean {
  return useContext(MapsConfiguredContext).hasApiKey;
}

export interface RoomeeMapCacheContextValue {
  isOnline: boolean;
  swActive: boolean;
  cachedTileCount: number;
  cachedProperties: CachedPropertyLocation[];
  lastViewport: CachedViewportState | null;
  lastSyncedAt: number | null;
  isCachedMapBrowsing: boolean;
  setCachedMapBrowsing: (active: boolean) => void;
  captureViewportTiles: (params: {
    center: { lat: number; lng: number };
    zoom: number;
    width: number;
    height: number;
    mapType: CachedMapType;
    isDark: boolean;
    properties?: CachedPropertyLocation[];
  }) => Promise<void>;
  getTilesForViewport: (params: {
    center: { lat: number; lng: number };
    zoom: number;
    width: number;
    height: number;
    mapType: CachedMapType;
    isDark: boolean;
  }) => Promise<Array<CachedMapTile & { fromCache: boolean }>>;
  clearTileCache: () => Promise<void>;
}

const RoomeeMapCacheContext = createContext<RoomeeMapCacheContextValue>({
  isOnline: true,
  swActive: false,
  cachedTileCount: 0,
  cachedProperties: [],
  lastViewport: null,
  lastSyncedAt: null,
  isCachedMapBrowsing: false,
  setCachedMapBrowsing: () => {},
  captureViewportTiles: async () => {},
  getTilesForViewport: async () => [],
  clearTileCache: async () => {},
});

export function useRoomeeMapCache(): RoomeeMapCacheContextValue {
  return useContext(RoomeeMapCacheContext);
}

export function formatCacheAgeLabel(timestampMs: number | null, nowMs: number = Date.now()): string {
  if (!timestampMs) return 'earlier';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export const RoomeeMapsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const hasApiKey = Boolean(
    GOOGLE_MAPS_API_KEY &&
      GOOGLE_MAPS_API_KEY !== 'MY_GOOGLE_MAPS_API_KEY'
  );

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swActive, setSwActive] = useState<boolean>(false);
  const [cachedTileCount, setCachedTileCount] = useState<number>(0);
  const [cachedProperties, setCachedProperties] = useState<CachedPropertyLocation[]>([]);
  const [lastViewport, setLastViewport] = useState<CachedViewportState | null>(null);
  const [isCachedMapBrowsing, setIsCachedMapBrowsing] = useState<boolean>(false);
  const [offlineNoticeDismissed, setOfflineNoticeDismissed] = useState<boolean>(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const statsSignatureRef = React.useRef<{
    tileCount: number;
    propsSig: string;
    viewportSig: string;
  }>({
    tileCount: -1,
    propsSig: '',
    viewportSig: '',
  });

  const refreshStats = useCallback(async () => {
    const stats = await mapTileCache.getStats();
    const nextTileCount = stats.tileCount + stats.swCachedCount;
    const nextPropsSig = stats.cachedProperties
      .map((p) => `${p.id}:${p.lat.toFixed(5)}:${p.lng.toFixed(5)}:${p.rentMonthly}:${p.availableDate || ''}`)
      .join('|');
    const nextViewportSig = stats.lastViewport
      ? `${stats.lastViewport.center.lat.toFixed(4)},${stats.lastViewport.center.lng.toFixed(4)},${stats.lastViewport.zoom.toFixed(2)},${stats.lastViewport.mapType}`
      : 'null';

    if (statsSignatureRef.current.tileCount !== nextTileCount) {
      statsSignatureRef.current.tileCount = nextTileCount;
      setCachedTileCount(nextTileCount);
    }
    if (statsSignatureRef.current.propsSig !== nextPropsSig) {
      statsSignatureRef.current.propsSig = nextPropsSig;
      setCachedProperties(stats.cachedProperties);
    }
    if (statsSignatureRef.current.viewportSig !== nextViewportSig) {
      statsSignatureRef.current.viewportSig = nextViewportSig;
      setLastViewport(stats.lastViewport);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    void registerMapTileServiceWorker().then((registered) => {
      if (mounted && registered) setSwActive(true);
    });
    void refreshStats();

    const handleOnline = () => {
      setIsOnline(true);
      setOfflineNoticeDismissed(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setOfflineNoticeDismissed(false);
      setNowTick(Date.now());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('roomee-map-tile-cache');
        channel.onmessage = () => {
          if (mounted) void refreshStats();
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (channel) channel.close();
    };
  }, [refreshStats]);

  // Periodically refresh relative cache-age text while offline notice is displayed
  useEffect(() => {
    if (isOnline) return;
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => window.clearInterval(interval);
  }, [isOnline]);

  const setCachedMapBrowsing = useCallback((active: boolean) => {
    setIsCachedMapBrowsing(active);
  }, []);

  const captureViewportTiles = useCallback(
    async (params: {
      center: { lat: number; lng: number };
      zoom: number;
      width: number;
      height: number;
      mapType: CachedMapType;
      isDark: boolean;
      properties?: CachedPropertyLocation[];
    }) => {
      await mapTileCache.captureViewportTiles(params);
      await refreshStats();
    },
    [refreshStats]
  );

  const getTilesForViewport = useCallback(
    async (params: {
      center: { lat: number; lng: number };
      zoom: number;
      width: number;
      height: number;
      mapType: CachedMapType;
      isDark: boolean;
    }) => {
      const tiles = await mapTileCache.getTilesForViewport(params);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsCachedMapBrowsing(true);
      }
      return tiles;
    },
    []
  );

  const clearTileCache = useCallback(async () => {
    await mapTileCache.clearCache();
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_TILE_CACHE' });
    }
    await refreshStats();
  }, [refreshStats]);

  const lastSyncedAt = useMemo(() => {
    if (lastViewport?.updatedAt) return lastViewport.updatedAt;
    if (cachedProperties.length > 0) {
      return Math.max(...cachedProperties.map((p) => p.cachedAt || 0)) || null;
    }
    return null;
  }, [lastViewport, cachedProperties]);

  const showOfflineCachedToast =
    !isOnline &&
    !offlineNoticeDismissed &&
    (isCachedMapBrowsing || cachedTileCount > 0 || cachedProperties.length > 0);

  const mapsConfiguredValue = useMemo<MapsConfiguredContextValue>(
    () => ({ hasApiKey }),
    [hasApiKey]
  );

  const cacheContextValue = useMemo<RoomeeMapCacheContextValue>(
    () => ({
      isOnline,
      swActive,
      cachedTileCount,
      cachedProperties,
      lastViewport,
      lastSyncedAt,
      isCachedMapBrowsing,
      setCachedMapBrowsing,
      captureViewportTiles,
      getTilesForViewport,
      clearTileCache,
    }),
    [
      isOnline,
      swActive,
      cachedTileCount,
      cachedProperties,
      lastViewport,
      lastSyncedAt,
      isCachedMapBrowsing,
      setCachedMapBrowsing,
      captureViewportTiles,
      getTilesForViewport,
      clearTileCache,
    ]
  );

  return (
    <MapsConfiguredContext.Provider value={mapsConfiguredValue}>
      <RoomeeMapCacheContext.Provider value={cacheContextValue}>
        {hasApiKey ? (
          <APIProvider
            apiKey={GOOGLE_MAPS_API_KEY}
            libraries={['marker', 'places']}
            language="en"
            region="KE"
          >
            {children}
          </APIProvider>
        ) : (
          children
        )}

        {showOfflineCachedToast && (
          <div
            role="status"
            aria-live="polite"
            data-testid="roomee-offline-map-toast"
            className="fixed bottom-20 sm:bottom-5 right-4 z-50 max-w-xs bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md border border-amber-200 dark:border-amber-800/70 rounded-2xl shadow-lg px-3.5 py-2.5 flex items-start gap-2.5 text-slate-800 dark:text-slate-100"
          >
            <div className="w-7 h-7 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <WifiOff className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                Offline · Viewing cached map
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                {lastSyncedAt
                  ? `Saved ${formatCacheAgeLabel(lastSyncedAt, nowTick)}. `
                  : ''}
                Property locations and availability may be outdated.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOfflineNoticeDismissed(true)}
              aria-label="Dismiss offline map notice"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </RoomeeMapCacheContext.Provider>
    </MapsConfiguredContext.Provider>
  );
};

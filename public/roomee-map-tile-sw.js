// Roomee Map Tile & SDK Caching Service Worker
// Passively caches recently requested map tiles & Maps SDK scripts using Stale-While-Revalidate
// so property locations remain accessible on intermittent or offline connections.

const TILE_CACHE_NAME = 'roomee-map-tiles-v1';
const MAX_CACHED_TILES = 240;

const MAP_TILE_HOSTS = [
  'maps.googleapis.com',
  'maps.gstatic.com',
  'tile.googleapis.com',
  'khms0.googleapis.com',
  'khms1.googleapis.com',
  'khms2.googleapis.com',
  'khms3.googleapis.com',
  'mts0.googleapis.com',
  'mts1.googleapis.com',
  'mts2.googleapis.com',
  'mts3.googleapis.com',
];

function isCacheableMapRequest(request) {
  if (request.method !== 'GET') return false;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }

  if (MAP_TILE_HOSTS.includes(url.hostname)) {
    const p = url.pathname;
    if (
      p.includes('/maps/vt') ||
      p.includes('/vt/') ||
      p.includes('/v1/2dtiles') ||
      p.includes('/kh') ||
      p.includes('/maps/api/js') ||
      p.includes('/maps-api-v3/') ||
      p.includes('/mapfiles/')
    ) {
      return true;
    }
  }

  return false;
}

function notifyClients(payload) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('roomee-map-tile-cache');
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // Ignore broadcast restrictions
  }
}

async function pruneCacheIfNeeded(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_CACHED_TILES) return;
    const excess = keys.length - MAX_CACHED_TILES;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } catch {
    // Ignore cache pruning errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('roomee-map-tiles-') && name !== TILE_CACHE_NAME)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (!isCacheableMapRequest(event.request)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(TILE_CACHE_NAME);
      const cached = await cache.match(event.request);

      const networkPromise = fetch(event.request)
        .then(async (response) => {
          if (response && (response.ok || response.type === 'opaque')) {
            await cache.put(event.request, response.clone());
            await pruneCacheIfNeeded(cache);
            notifyClients({ type: 'TILE_CACHED', url: event.request.url });
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        notifyClients({ type: 'TILE_SERVED_FROM_CACHE', url: event.request.url });
        return cached;
      }

      const fresh = await networkPromise;
      if (fresh) return fresh;

      return new Response(null, { status: 504, statusText: 'Map tile offline and uncached' });
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'CLEAR_TILE_CACHE') {
    event.waitUntil(
      caches.delete(TILE_CACHE_NAME).then(() => {
        notifyClients({ type: 'CACHE_CLEARED' });
      })
    );
  }
});

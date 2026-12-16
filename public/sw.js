/**
 * JakSim Persistent Asset Service Worker (L3 Cache Storage)
 *
 * Design invariants:
 * - Strictly same-origin GET only; never caches errors, partial 206, opaque, or empty responses.
 * - Content-addressed immutable assets (`/assets/*` hashed chunks & `/assets/static/*` hashed binaries/logos/audio)
 *   are served strictly CACHE-FIRST so repeated visits & unchanged deploys transfer ZERO bytes!
 * - Mutable entry points (`/`, `/index.html`, `/asset-manifest.json`, `/compiled/manifest*.json`, `/compiled/parcels-meta*.json`)
 *   use NETWORK-FIRST with last-valid-cache rollback if offline or an update fails!
 * - Multi-tab safe: NEVER purges caches on activate/deploy. Retains every URL pinned by ANY active tab
 *   and runs bounded LRU garbage collection ONLY on unreferenced stale hashed assets.
 */

const IMMUTABLE_CACHE = 'jaksim-immutable-v1';
const SHELL_CACHE = 'jaksim-shell-v1';
const MAX_IMMUTABLE_ENTRIES = 600;

/** @type {Map<string, Set<string>>} clientId -> Set of pinned immutable pathnames */
const _tabPinnedUrls = new Map();

function isContentAddressedImmutable(pathname) {
  if (pathname.startsWith('/assets/static/')) {
    return /\.[a-f0-9]{8,64}\.[a-z0-9]+(?:\.gz)?$/i.test(pathname);
  }
  if (pathname.startsWith('/assets/') && !pathname.startsWith('/assets/ground/')) {
    return /-[a-zA-Z0-9_-]{6,}\.(?:js|css|wasm|webp|png|mp3|ogg|bin|json)(?:\.gz)?$/i.test(pathname);
  }
  if (pathname.startsWith('/compiled/')) {
    return /-ds[24]-[a-f0-9]{12,64}\.bin\.gz$/i.test(pathname) || /\.[a-f0-9]{12,64}\.(?:bin|json)\.gz$/i.test(pathname);
  }
  return false;
}

function isMutableShellOrManifest(pathname) {
  return (
    pathname === '/' ||
    pathname === '/index.html' ||
    pathname === '/asset-manifest.json' ||
    /^\/compiled\/(?:manifest|parcels-meta)(?:-[a-z]+)?\.json$/i.test(pathname)
  );
}

function isCacheableOkResponse(res) {
  if (!res || !res.ok || res.status !== 200) return false;
  if (res.type !== 'basic' && res.type !== 'default') return false;
  const cl = res.headers.get('content-length');
  if (cl !== null && Number(cl) === 0) return false;
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  // NEVER purge `jaksim-immutable-v1` on activate! Active sibling tabs on an older deployment
  // must retain their immutable assets until they close or upgrade.
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.get('nocache') === '1') return;

  const pathname = url.pathname;

  // 1) Verified content-addressed immutable assets: strictly CACHE-FIRST
  if (isContentAddressedImmutable(pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(IMMUTABLE_CACHE);
      const cached = await cache.match(req.url, { ignoreSearch: false });
      if (cached && isCacheableOkResponse(cached)) {
        return cached;
      }
      // On first reload right after SW activates, page.reload() sets req.cache='reload'.
      // Force-cache against req.url lets browser L2 HTTP cache satisfy already-downloaded
      // immutable hashed bundles/binaries with ZERO extra network transfer!
      const netRes = await fetch(req.url, { cache: 'force-cache', credentials: 'same-origin' });
      if (isCacheableOkResponse(netRes)) {
        const clone = netRes.clone();
        event.waitUntil(
          cache.put(req.url, clone).catch(async () => {
            // Quota fallback: evict oldest unreferenced entries for subsequent writes
            await runBoundedGc(40);
          }),
        );
      }
      return netRes;
    })());
    return;
  }

  // 2) Mutable shell & manifests: NETWORK-FIRST with atomic rollback to last valid cached response
  if (isMutableShellOrManifest(pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        // Use req.url (never fetch(navigateReq, init) which throws TypeError on mode:'navigate' in Fetch spec!)
        const netRes = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'follow' });
        if (isCacheableOkResponse(netRes)) {
          // Validate JSON manifests before committing to shell cache so broken deploys never overwrite good state!
          if (pathname.endsWith('.json')) {
            const checkClone = netRes.clone();
            const text = await checkClone.text();
            const parsed = JSON.parse(text);
            if (!parsed || typeof parsed !== 'object') throw new Error('Invalid manifest JSON');
          }
          event.waitUntil(cache.put(pathname, netRes.clone()).catch(() => {}));
          return netRes;
        }
        const fallback = await cache.match(pathname);
        if (fallback) return fallback;
        return netRes;
      } catch (err) {
        const fallback = await cache.match(pathname);
        if (fallback) return fallback;
        throw err;
      }
    })());
  }
});

async function pruneClosedTabPins() {
  try {
    const active = await self.clients.matchAll({ includeUncontrolled: true });
    const liveIds = new Set(active.map(c => c.id));
    for (const cid of _tabPinnedUrls.keys()) {
      if (!liveIds.has(cid)) _tabPinnedUrls.delete(cid);
    }
  } catch (_) {}
}

async function runBoundedGc(evictLimit = 64) {
  await pruneClosedTabPins();
  const pinned = new Set();
  for (const s of _tabPinnedUrls.values()) {
    for (const p of s) pinned.add(p);
  }
  const cache = await caches.open(IMMUTABLE_CACHE);
  const keys = await cache.keys();
  let removed = 0;

  // Phase 1: remove unreferenced stale hashed assets ONLY when at least one tab has registered its manifest
  if (pinned.size > 0) {
    for (let i = 0; i < keys.length && removed < evictLimit; i++) {
      let pathname = '';
      try { pathname = new URL(keys[i].url).pathname; } catch (_) {}
      if (pathname.startsWith('/assets/static/') && !pinned.has(pathname)) {
        const ok = await cache.delete(keys[i]);
        if (ok) removed++;
      }
    }
  }

  // Phase 2: enforce bounded total cap (oldest non-pinned entries first)
  const remKeys = removed > 0 ? await cache.keys() : keys;
  const excess = remKeys.length - MAX_IMMUTABLE_ENTRIES;
  for (let i = 0; i < remKeys.length && i < excess; i++) {
    let pathname = '';
    try { pathname = new URL(remKeys[i].url).pathname; } catch (_) {}
    if (pinned.has(pathname)) continue;
    const ok = await cache.delete(remKeys[i]);
    if (ok) removed++;
  }
  return removed;
}

async function collectCacheStats() {
  let immutableCount = 0;
  let immutableBytes = 0;
  let shellCount = 0;
  try {
    const ic = await caches.open(IMMUTABLE_CACHE);
    const ik = await ic.keys();
    immutableCount = ik.length;
    for (let i = 0; i < ik.length; i++) {
      const r = await ic.match(ik[i]);
      if (!r) continue;
      const cl = r.headers.get('content-length');
      if (cl && Number(cl) > 0) {
        immutableBytes += Number(cl);
      } else {
        try { immutableBytes += (await r.clone().arrayBuffer()).byteLength; } catch (_) {}
      }
    }
  } catch (_) {}
  try {
    const sc = await caches.open(SHELL_CACHE);
    shellCount = (await sc.keys()).length;
  } catch (_) {}
  return {
    immutableCache: IMMUTABLE_CACHE,
    shellCache: SHELL_CACHE,
    immutableCount,
    immutableBytes,
    shellCount,
    activeTabsPinned: _tabPinnedUrls.size,
  };
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  const reply = (payload) => { if (port) port.postMessage(payload); };

  if (data.type === 'REGISTER_TAB_MANIFEST') {
    const cid = event.source?.id || data.tabId || 'default';
    const urls = Array.isArray(data.urls) ? data.urls : [];
    _tabPinnedUrls.set(cid, new Set(urls));
    reply({ ok: true, pinned: urls.length });
    return;
  }

  if (data.type === 'REQUEST_GC') {
    event.waitUntil(
      runBoundedGc(data.limit || 64)
        .then(removed => reply({ ok: true, removed }))
        .catch(err => reply({ ok: false, error: err?.message || String(err) })),
    );
    return;
  }

  if (data.type === 'GET_STATS') {
    event.waitUntil(
      collectCacheStats()
        .then(stats => reply({ ok: true, stats }))
        .catch(err => reply({ ok: false, error: err?.message || String(err) })),
    );
    return;
  }

  if (data.type === 'CLEAR_CACHE') {
    event.waitUntil((async () => {
      _tabPinnedUrls.clear();
      await caches.delete(IMMUTABLE_CACHE).catch(() => {});
      await caches.delete(SHELL_CACHE).catch(() => {});
      reply({ ok: true });
    })());
  }
});

/**
 * Persistent binary asset cache shared across main thread and Dedicated Web Workers.
 *
 * Features:
 * - Zero DOM dependencies (works identically in Window and DedicatedWorkerGlobalScope)
 * - In-flight request coalescing (prevents duplicate concurrent fetches for the same URL)
 * - Dual persistent backend: Cache Storage (`jaksim-assets-v1`) with automatic IndexedDB
 *   (`jaksim-asset-cache-v1`) fallback for Safari/WebKit or contexts where Cache API is disabled
 * - Content-addressed per-asset versioned keys (`__jkn` + `__jkv`) + selective per-asset pruning
 *   (`pruneAssetCacheExcept`) so updating ONE asset NEVER evicts unchanged siblings!
 * - Corrupt/truncated payload detection (gzip magic + optional byte-length/validator check) with
 *   automatic cache eviction and clean network recovery
 * - Bounded LRU eviction on `QuotaExceededError` + telemetry counters (`deduped`, `corruptEvicted`)
 */

export const ASSET_CACHE_NAME = 'jaksim-assets-v1';
export const ASSET_IDB_NAME = 'jaksim-asset-cache-v1';
const IDB_STORE = 'assets';
const MAX_CACHE_ENTRIES = 128;

const _inFlight = new Map();
let _idbPromise = null;

function hasCacheApi() {
  try {
    return typeof caches !== 'undefined' && typeof caches.open === 'function';
  } catch (_) {
    return false;
  }
}

function hasIdb() {
  try {
    return typeof indexedDB !== 'undefined' && typeof indexedDB.open === 'function';
  } catch (_) {
    return false;
  }
}

function openAssetIdb() {
  if (_idbPromise) return _idbPromise;
  _idbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(ASSET_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { _idbPromise = null; reject(req.error || new Error('IDB open failed')); };
    } catch (e) {
      _idbPromise = null;
      reject(e);
    }
  });
  return _idbPromise;
}

async function readIdb(key) {
  if (!hasIdb()) return null;
  try {
    const db = await openAssetIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const v = req.result;
        if (v instanceof ArrayBuffer) resolve(v);
        else if (ArrayBuffer.isView(v)) resolve(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

async function writeIdb(key, buf) {
  if (!hasIdb() || !buf || !buf.byteLength) return false;
  try {
    const db = await openAssetIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(buf, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_) {
    return false;
  }
}

async function deleteKeyFromBoth(cacheKey) {
  if (hasCacheApi()) {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      await cache.delete(cacheKey);
    } catch (_) {}
  }
  if (hasIdb()) {
    try {
      const db = await openAssetIdb();
      await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(cacheKey);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  }
}

async function evictOldestCacheEntries(count = 16) {
  let evicted = 0;
  if (hasCacheApi()) {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const keys = await cache.keys();
      for (let i = 0; i < keys.length && evicted < count; i++) {
        if (await cache.delete(keys[i])) evicted++;
      }
    } catch (_) {}
  }
  if (hasIdb()) {
    try {
      const db = await openAssetIdb();
      await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          const keys = req.result || [];
          const n = Math.min(keys.length, count);
          for (let i = 0; i < n; i++) {
            store.delete(keys[i]);
            evicted++;
          }
        };
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  }
  return evicted;
}

export function makeAssetCacheKey(url, versionTag = '', namespace = '') {
  if (!versionTag && !namespace) return url;
  try {
    const u = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/');
    if (namespace) u.searchParams.set('__jkn', String(namespace));
    if (versionTag) u.searchParams.set('__jkv', String(versionTag));
    return u.href;
  } catch (_) {
    return `${url}#${namespace}:${versionTag}`;
  }
}

function isCacheDisabled(url) {
  try {
    if (typeof location !== 'undefined' && /[?&]nocache=1\b/.test(location.search)) return true;
    if (typeof url === 'string' && /[?&]nocache=1\b/.test(url)) return true;
  } catch (_) {}
  return false;
}

function isBufferValid(buf, url, opts) {
  if (!buf || buf.byteLength === 0) return false;
  if (opts.expectedBytes && buf.byteLength !== opts.expectedBytes) return false;
  const u8 = new Uint8Array(buf);
  const looksBinaryOrGz = typeof url === 'string' && /\.(?:gz|bin)(?:[?#]|$)/i.test(url);
  if (looksBinaryOrGz) {
    if (u8.length < 4) return false;
    // Reject HTML error / SPA fallback pages accidentally returned with HTTP 200
    if (u8[0] === 0x3c) return false; // '<' (<!DOCTYPE / <html)
    // If gzip magic is present, verify minimum valid gzip frame length (10B header + 8B trailer)
    if (u8[0] === 0x1f && u8[1] === 0x8b && u8.length < 18) return false;
  }
  if (opts.expectGzip) {
    const isGz = u8.length >= 18 && u8[0] === 0x1f && u8[1] === 0x8b;
    const isJkbk = u8.length >= 16 && u8[0] === 0x4a && u8[1] === 0x4b; // 'JK'
    const isJson = u8.length >= 2 && (u8[0] === 0x5b || u8[0] === 0x7b); // '[' or '{'
    if (!isGz && !isJkbk && !isJson) return false;
  }
  if (typeof opts.validate === 'function') {
    try {
      if (!opts.validate(buf)) return false;
    } catch (_) {
      return false;
    }
  }
  return true;
}

/**
 * Fetch a binary asset as an ArrayBuffer with persistent Cache Storage / IndexedDB + in-flight dedup.
 * When multiple concurrent callers await the same URL, each caller receives its own detachable
 * ArrayBuffer so transferable `postMessage(..., [buf])` never fails.
 */
export async function fetchCachedArrayBuffer(url, opts = {}) {
  const versionTag = opts.versionTag || '';
  const namespace = opts.namespace || '';
  const skipCache = !!opts.skipCache || isCacheDisabled(url);
  const signal = opts.signal || undefined;
  const dedupKey = `${url}|${namespace}|${versionTag}|${skipCache ? 1 : 0}`;

  const existing = _inFlight.get(dedupKey);
  if (existing) {
    const res = await existing;
    return {
      buf: res.buf.slice(0),
      cacheHit: res.cacheHit,
      bytes: res.bytes,
      fetchMs: res.fetchMs,
      deduped: true,
      corruptEvicted: res.corruptEvicted || false,
    };
  }

  const run = (async () => {
    const t0 = performance.now();
    const cacheKey = makeAssetCacheKey(url, versionTag, namespace);
    let corruptEvicted = false;

    // 1) Try persistent Cache API first, then IndexedDB fallback (e.g. Safari/WebKit restricted Cache API)
    if (!skipCache) {
      if (hasCacheApi()) {
        try {
          const cache = await caches.open(ASSET_CACHE_NAME);
          const cached = await cache.match(cacheKey);
          if (cached && cached.ok) {
            const buf = await cached.arrayBuffer();
            if (isBufferValid(buf, url, opts)) {
              return {
                buf,
                cacheHit: true,
                bytes: buf.byteLength,
                fetchMs: Math.round(performance.now() - t0),
                deduped: false,
                corruptEvicted: false,
              };
            }
            corruptEvicted = true;
            await deleteKeyFromBoth(cacheKey);
          }
        } catch (_) {}
      }
      const idbBuf = await readIdb(cacheKey);
      if (idbBuf) {
        if (isBufferValid(idbBuf, url, opts)) {
          return {
            buf: idbBuf,
            cacheHit: true,
            bytes: idbBuf.byteLength,
            fetchMs: Math.round(performance.now() - t0),
            deduped: false,
            corruptEvicted: false,
          };
        }
        corruptEvicted = true;
        await deleteKeyFromBoth(cacheKey);
      }
    }

    // 2) Fetch from network (let browser L2 / SW L3 serve immutable content-addressed URLs with 0 bytes!)
    const fetchOpts = signal ? { signal } : undefined;
    const res = await fetch(url, fetchOpts);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

    let storedInCacheApi = false;
    let cloneForCache = null;
    if (!skipCache && hasCacheApi()) {
      try {
        cloneForCache = res.clone();
      } catch (_) {}
    }

    const buf = await res.arrayBuffer();
    if (!isBufferValid(buf, url, opts)) {
      throw new Error(`Corrupt or truncated payload (${buf?.byteLength || 0} bytes) for ${url}`);
    }

    // Persist compressed wire bytes (with automatic quota eviction retry + IDB fallback)
    let persistPromise = null;
    if (!skipCache) {
      if (cloneForCache && hasCacheApi()) {
        persistPromise = caches.open(ASSET_CACHE_NAME)
          .then(async (cache) => {
            try {
              await cache.put(cacheKey, cloneForCache);
              storedInCacheApi = true;
            } catch (putErr) {
              // QuotaExceededError recovery: evict oldest entries once and retry, else fall back to IDB
              await evictOldestCacheEntries(12);
              try {
                await cache.put(cacheKey, new Response(buf.slice(0), {
                  status: 200,
                  headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' },
                }));
                storedInCacheApi = true;
              } catch (_) {
                if (!storedInCacheApi && buf && buf.byteLength) {
                  await writeIdb(cacheKey, buf.slice(0)).catch(() => {});
                }
              }
            }
          })
          .catch(() => {
            if (!storedInCacheApi && buf && buf.byteLength) {
              return writeIdb(cacheKey, buf.slice(0)).catch(() => {});
            }
          });
      } else if (hasIdb() && buf && buf.byteLength) {
        persistPromise = writeIdb(cacheKey, buf.slice(0)).catch(() => {});
      }
    }
    if (opts.awaitPersist && persistPromise) {
      await persistPromise;
    }

    return {
      buf,
      cacheHit: false,
      bytes: buf.byteLength,
      fetchMs: Math.round(performance.now() - t0),
      deduped: false,
      corruptEvicted,
    };
  })();

  _inFlight.set(dedupKey, run);
  try {
    const out = await run;
    return out;
  } finally {
    if (_inFlight.get(dedupKey) === run) _inFlight.delete(dedupKey);
  }
}

/**
 * Remove stale versioned entries from `jaksim-assets-v1` (and IndexedDB fallback) scoped to
 * `namespace` so pruning one manifest/asset never evicts unrelated namespaces.
 * Accepts either a single `activeVersionTag` string OR a `Set`/`Array` of active version tags
 * (so per-asset hashed packs keep every unchanged sibling intact!).
 */
export async function pruneAssetCache(activeVersionTags = '', namespace = '') {
  const tagList = Array.isArray(activeVersionTags)
    ? activeVersionTags.filter(Boolean).map(String)
    : activeVersionTags instanceof Set
      ? [...activeVersionTags].filter(Boolean).map(String)
      : (activeVersionTags ? [String(activeVersionTags)] : []);
  if (!tagList.length) return 0;

  const verTokens = tagList.map(t => `__jkv=${encodeURIComponent(t)}`);
  const nsToken = namespace ? `__jkn=${encodeURIComponent(String(namespace))}` : '';
  const isStaleKey = (k) => {
    if (typeof k !== 'string' || !k.includes('__jkv=')) return false;
    if (nsToken && !k.includes(nsToken)) return false;
    for (let i = 0; i < verTokens.length; i++) {
      if (k.includes(verTokens[i])) return false;
    }
    return true;
  };

  let removed = 0;
  if (hasCacheApi()) {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const keys = await cache.keys();
      for (let i = 0; i < keys.length; i++) {
        const reqUrl = keys[i].url || '';
        if (isStaleKey(reqUrl)) {
          const ok = await cache.delete(keys[i]);
          if (ok) removed++;
        }
      }
      // Enforce bounded total entry cap
      if (keys.length - removed > MAX_CACHE_ENTRIES) {
        const rem = await cache.keys();
        const over = rem.length - MAX_CACHE_ENTRIES;
        for (let i = 0; i < over && i < rem.length; i++) {
          if (!isStaleKey(rem[i].url || '')) continue;
          if (await cache.delete(rem[i])) removed++;
        }
      }
    } catch (_) {}
  }
  if (hasIdb()) {
    try {
      const db = await openAssetIdb();
      await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAllKeys();
        req.onsuccess = () => {
          const keys = req.result || [];
          for (let i = 0; i < keys.length; i++) {
            if (isStaleKey(keys[i])) {
              store.delete(keys[i]);
              removed++;
            }
          }
        };
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  }
  return removed;
}

/**
 * Inspect persistent binary asset cache size & entry count (for dev diagnostics panel).
 */
export async function getAssetCacheStats() {
  let cacheEntries = 0;
  let cacheBytes = 0;
  let idbEntries = 0;
  let idbBytes = 0;
  if (hasCacheApi()) {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const keys = await cache.keys();
      cacheEntries = keys.length;
      for (let i = 0; i < keys.length; i++) {
        const r = await cache.match(keys[i]);
        if (!r) continue;
        const cl = r.headers.get('content-length');
        if (cl && Number(cl) > 0) cacheBytes += Number(cl);
        else {
          try { cacheBytes += (await r.clone().arrayBuffer()).byteLength; } catch (_) {}
        }
      }
    } catch (_) {}
  }
  if (hasIdb()) {
    try {
      const db = await openAssetIdb();
      await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) return resolve(true);
          idbEntries++;
          const v = cur.value;
          if (v instanceof ArrayBuffer) idbBytes += v.byteLength;
          else if (ArrayBuffer.isView(v)) idbBytes += v.byteLength;
          cur.continue();
        };
        req.onerror = () => resolve(false);
      });
    } catch (_) {}
  }
  return { cacheEntries, cacheBytes, idbEntries, idbBytes, totalBytes: cacheBytes + idbBytes };
}

/**
 * Wipe `jaksim-assets-v1` and `jaksim-asset-cache-v1` cleanly (manual diagnostics reset).
 */
export async function clearAssetCache() {
  if (hasCacheApi()) {
    await caches.delete(ASSET_CACHE_NAME).catch(() => {});
  }
  if (hasIdb()) {
    try {
      const db = await openAssetIdb();
      await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  }
}

export async function gunzipArrayBuffer(buf) {
  const u8 = new Uint8Array(buf);
  const isGz = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  if (!isGz) return buf;
  return await new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
  ).arrayBuffer();
}

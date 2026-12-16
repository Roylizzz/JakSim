/**
 * Unified Client Asset Manager & Layered Cache Coordinator (L1 + L2 + L3 SW + L4 OPFS/IDB).
 *
 * Responsibilities:
 * - Loads `/asset-manifest.json` once atomically at boot (with rollback to last-valid cached manifest on error)
 * - Resolves every logical static asset path (`compiled/*`, `logos/*`, `audio/*`, `assets/ground/*`)
 *   to its deterministic content-addressed immutable URL + per-asset SHA-256 hash
 * - Deduplicates aliases (e.g. `logos/kemenko-ekon.png` -> `logos/garuda-pancasila.png`)
 * - L1 in-memory request coalescing (`loadImage`, `fetchBuffer`) across all subsystems
 * - Registers `/sw.js`, pins active tab's manifest URLs for multi-tab safe GC, requests `storage.persist()`
 * - Tracks zero-overhead telemetry exposed via `window.__assetDiagnostics()` and `?assetDebug=1`
 */

import { clearAssetCache, getAssetCacheStats } from './asset-cache.js';
import { clearDerivedCache, getDerivedCacheStats } from './cache.js';

const MANIFEST_IDB_DB = 'jaksim-manifest-v1';
const MANIFEST_IDB_STORE = 'manifests';
const MANIFEST_KEY = 'last-valid';

const LOGICAL_ALIASES = {
  'logos/kemenko-ekon.png': 'logos/garuda-pancasila.png',
};

function normalizeLogicalPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  let p = rawPath.trim();
  p = p.replace(/^[./]+/, '').replace(/^\/+/, '');
  p = p.split(/[?#]/)[0];
  return LOGICAL_ALIASES[p] || p;
}

class AssetManager {
  constructor() {
    this.manifest = null;
    this.manifestPromise = null;
    this.manifestSource = 'uninitialized';
    this.baseUrl = '/';
    this.swRegistration = null;
    this.storagePersisted = null;
    this.tabId = `tab-${Date.now().toString(36)}-${Math.floor(performance.now() * 1000).toString(36)}`;

    /** @type {Map<string, Promise<HTMLImageElement>>} L1 image coalescing */
    this._imageCache = new Map();
    /** @type {Map<string, {status:string, bytes:number, updatedAt:number}>} */
    this.regionStatus = new Map();

    this.stats = {
      networkBytes: 0,
      localBytes: 0,
      l1Hits: 0,
      l3Hits: 0,
      l4Hits: 0,
      networkRequests: 0,
      inFlight: 0,
      dedupedRequests: 0,
      corruptRecoveries: 0,
      invalidationReasons: [],
      assets: {},
    };
  }

  _normalizeBase(baseUrl = '/') {
    const b = String(baseUrl || '/');
    return b.endsWith('/') ? b : `${b}/`;
  }

  async _readLastValidManifest() {
    if (typeof indexedDB === 'undefined') return null;
    try {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(MANIFEST_IDB_DB, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(MANIFEST_IDB_STORE)) {
            req.result.createObjectStore(MANIFEST_IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      return await new Promise((resolve) => {
        const tx = db.transaction(MANIFEST_IDB_STORE, 'readonly');
        const req = tx.objectStore(MANIFEST_IDB_STORE).get(MANIFEST_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async _saveLastValidManifest(manifest) {
    if (typeof indexedDB === 'undefined' || !manifest?.assets) return;
    try {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(MANIFEST_IDB_DB, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(MANIFEST_IDB_STORE)) {
            req.result.createObjectStore(MANIFEST_IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise((resolve) => {
        const tx = db.transaction(MANIFEST_IDB_STORE, 'readwrite');
        tx.objectStore(MANIFEST_IDB_STORE).put(manifest, MANIFEST_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  }

  _diffManifestInvalidations(prev, next) {
    if (!prev?.assets || !next?.assets) return;
    if (prev.manifestHash === next.manifestHash) return;
    const changed = [];
    for (const [k, entry] of Object.entries(next.assets)) {
      const old = prev.assets[k];
      if (!old) changed.push(`added:${k}`);
      else if (old.sha256 !== entry.sha256) changed.push(`updated:${k} (${old.sha256.slice(0, 8)}->${entry.sha256.slice(0, 8)})`);
    }
    if (changed.length) {
      this.stats.invalidationReasons = changed.slice(0, 24);
    }
  }

  /**
   * Load `/asset-manifest.json` atomically once per session.
   * Preserves previous valid manifest if network/JSON fails.
   */
  async init(baseUrl = '/') {
    this.baseUrl = this._normalizeBase(baseUrl);
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      const prev = await this._readLastValidManifest();
      let next = null;
      const manifestUrl = `${this.baseUrl}asset-manifest.json`;
      if (typeof fetch === 'function' && typeof location !== 'undefined') {
        try {
          const res = await fetch(manifestUrl, { cache: 'no-cache' });
          if (res.ok) {
            const parsed = await res.json();
            if (parsed && parsed.schemaVersion >= 1 && parsed.assets && typeof parsed.assets === 'object') {
              next = parsed;
              this.manifestSource = 'network';
            }
          }
        } catch (_) {}
      }

      if (next) {
        this._diffManifestInvalidations(prev, next);
        this.manifest = next;
        this._saveLastValidManifest(next).catch(() => {});
      } else if (prev && prev.assets) {
        this.manifest = prev;
        this.manifestSource = 'rollback-idb';
        this.stats.invalidationReasons.push('manifest-network-failed:rolled-back-to-last-valid');
      } else {
        this.manifest = { schemaVersion: 1, manifestHash: 'dev-unhashed', assets: {} };
        this.manifestSource = 'fallback-direct';
      }

      this._initServiceWorkerAndStorage().catch(() => {});
      return this.manifest;
    })();

    return this.manifestPromise;
  }

  async _initServiceWorkerAndStorage() {
    if (typeof navigator === 'undefined') return;
    // Request persistent storage where supported so browser won't silently evict L3/L4 caches
    if (navigator.storage?.persist) {
      try {
        this.storagePersisted = await navigator.storage.persist();
      } catch (_) {}
    }

    if (!('serviceWorker' in navigator)) return;
    // Skip SW registration during unit tests or non-http(s) protocols
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return;
    try {
      const reg = await navigator.serviceWorker.register(`${this.baseUrl}sw.js`, {
        scope: this.baseUrl,
        updateViaCache: 'none',
      });
      this.swRegistration = reg;
      const pinToSw = () => {
        const ctrl = navigator.serviceWorker.controller || reg.active;
        if (!ctrl || !this.manifest?.assets) return;
        const urls = Object.values(this.manifest.assets)
          .map(e => e?.url)
          .filter(u => typeof u === 'string' && u.startsWith('/'));
        try {
          ctrl.postMessage({ type: 'REGISTER_TAB_MANIFEST', tabId: this.tabId, urls });
          // Schedule bounded multi-tab safe GC in idle time (never on critical boot!)
          setTimeout(() => {
            try { ctrl.postMessage({ type: 'REQUEST_GC', limit: 64 }); } catch (_) {}
          }, 8000);
        } catch (_) {}
      };
      pinToSw();
      navigator.serviceWorker.addEventListener('controllerchange', pinToSw, { once: true });
    } catch (_) {}
  }

  /**
   * Look up manifest entry for a logical asset path (e.g. `compiled/world.json.gz`, `logos/bca.png`, `audio/reg_city_traffic.mp3`).
   */
  getEntry(logicalPath) {
    const key = normalizeLogicalPath(logicalPath);
    return this.manifest?.assets?.[key] || null;
  }

  /**
   * Resolve a logical asset path to its content-addressed immutable URL (falls back seamlessly to direct path in dev).
   */
  resolveUrl(logicalPath) {
    const key = normalizeLogicalPath(logicalPath);
    const entry = this.manifest?.assets?.[key];
    if (entry && entry.url) return entry.url;
    return `${this.baseUrl}${key}`;
  }

  /**
   * Resolve the per-asset content hash (used for independent L3/L4 cache keying & partial-deploy isolation).
   */
  resolveHash(logicalPath, fallback = '') {
    const entry = this.getEntry(logicalPath);
    return entry?.sha256 || fallback;
  }

  recordTransfer(logicalOrUrl, { bytes = 0, source = 'network', deduped = false, corruptEvicted = false } = {}) {
    if (deduped) this.stats.dedupedRequests++;
    if (corruptEvicted) this.stats.corruptRecoveries++;
    if (source === 'network') {
      this.stats.networkBytes += bytes;
      this.stats.networkRequests++;
    } else {
      this.stats.localBytes += bytes;
      if (source === 'l1') this.stats.l1Hits++;
      else if (source === 'l4') this.stats.l4Hits++;
      else this.stats.l3Hits++;
    }
    const key = String(logicalOrUrl || '').split('/').pop() || 'asset';
    this.stats.assets[key] = { bytes, source, deduped, at: Math.round(performance.now()) };
  }

  markRegion(regionName, status, bytes = 0) {
    this.regionStatus.set(regionName, { status, bytes, updatedAt: Math.round(performance.now()) });
  }

  /**
   * Unified L1-coalesced Image loader for ALL logos, brand sheets, and atlases.
   * Ensures concurrent callers (e.g. `official-logos.js` + `jakarta-retail-kits.js`) share ONE
   * resolved `HTMLImageElement` and ALWAYS use the content-addressed immutable URL!
   */
  loadImage(logicalPath) {
    const key = normalizeLogicalPath(logicalPath);
    const existing = this._imageCache.get(key);
    if (existing) {
      this.stats.dedupedRequests++;
      this.stats.l1Hits++;
      return existing;
    }

    const url = this.resolveUrl(key);
    const entry = this.getEntry(key);
    this.stats.inFlight++;

    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        this.stats.inFlight = Math.max(0, this.stats.inFlight - 1);
        // Inspect Resource Timing if available to distinguish network vs browser/SW cache hit accurately
        let transferSize = entry?.size || 0;
        let source = 'network';
        try {
          const absUrl = new URL(url, location.href).href;
          const perfEntries = performance.getEntriesByName(absUrl, 'resource');
          const last = perfEntries.length ? perfEntries[perfEntries.length - 1] : null;
          if (last) {
            if (last.transferSize === 0 && last.decodedBodySize > 0) {
              source = 'l3';
              transferSize = last.encodedBodySize || entry?.size || 0;
            } else if (last.transferSize > 0) {
              transferSize = last.transferSize;
            }
          }
        } catch (_) {}
        this.recordTransfer(key, { bytes: transferSize, source });
        resolve(img);
      };
      img.onerror = (err) => {
        this.stats.inFlight = Math.max(0, this.stats.inFlight - 1);
        this._imageCache.delete(key);
        reject(err || new Error(`Image load failed: ${url}`));
      };
      img.src = url;
    });

    this._imageCache.set(key, promise);
    return promise;
  }

  async _querySw(msg) {
    const ctrl = typeof navigator !== 'undefined' ? (navigator.serviceWorker?.controller || this.swRegistration?.active) : null;
    if (!ctrl || typeof MessageChannel === 'undefined') return null;
    return await new Promise((resolve) => {
      const ch = new MessageChannel();
      const timer = setTimeout(() => resolve(null), 1500);
      ch.port1.onmessage = (ev) => {
        clearTimeout(timer);
        resolve(ev.data || null);
      };
      try {
        ctrl.postMessage(msg, [ch.port2]);
      } catch (_) {
        clearTimeout(timer);
        resolve(null);
      }
    });
  }

  /**
   * Comprehensive async diagnostics snapshot (used by `?assetDebug=1` panel & Playwright tests).
   */
  async getDiagnostics() {
    const [assetCacheStats, derivedStats, swResp] = await Promise.all([
      getAssetCacheStats().catch(() => null),
      getDerivedCacheStats().catch(() => null),
      this._querySw({ type: 'GET_STATS' }).catch(() => null),
    ]);

    let quota = null;
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        quota = {
          usage: est.usage || 0,
          quota: est.quota || 0,
          pct: est.quota ? +((est.usage / est.quota) * 100).toFixed(2) : 0,
          persisted: this.storagePersisted,
        };
      } catch (_) {}
    }

    // Also summarize browser Resource Timing transferred vs decoded bytes for authoritative ground truth
    let rtTransferred = 0;
    let rtEncoded = 0;
    let rtCachedEntries = 0;
    let rtTotalEntries = 0;
    try {
      const list = performance.getEntriesByType('resource');
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        rtTotalEntries++;
        rtTransferred += e.transferSize || 0;
        rtEncoded += e.encodedBodySize || 0;
        if (e.transferSize === 0 && (e.encodedBodySize > 0 || e.decodedBodySize > 0)) {
          rtCachedEntries++;
        }
      }
    } catch (_) {}

    const totalHits = this.stats.l1Hits + this.stats.l3Hits + this.stats.l4Hits;
    const totalOps = totalHits + this.stats.networkRequests;
    const hitRatio = totalOps > 0 ? +(totalHits / totalOps).toFixed(3) : 0;

    return {
      manifestHash: this.manifest?.manifestHash || 'none',
      manifestSchema: this.manifest?.schemaVersion || 0,
      manifestSource: this.manifestSource,
      manifestAssetCount: Object.keys(this.manifest?.assets || {}).length,
      swActive: !!(typeof navigator !== 'undefined' && navigator.serviceWorker?.controller),
      networkBytes: this.stats.networkBytes,
      localBytes: this.stats.localBytes,
      resourceTiming: {
        transferredBytes: rtTransferred,
        encodedBytes: rtEncoded,
        cachedEntries: rtCachedEntries,
        totalEntries: rtTotalEntries,
      },
      hits: { l1: this.stats.l1Hits, l3: this.stats.l3Hits, l4: this.stats.l4Hits, total: totalHits },
      misses: this.stats.networkRequests,
      hitRatio,
      inFlight: this.stats.inFlight,
      dedupedRequests: this.stats.dedupedRequests,
      corruptRecoveries: this.stats.corruptRecoveries,
      invalidationReasons: [...this.stats.invalidationReasons],
      regions: Object.fromEntries(this.regionStatus.entries()),
      persistentCache: {
        l3AssetBytes: assetCacheStats?.totalBytes || 0,
        l3SwBytes: swResp?.stats?.immutableBytes || 0,
        l3SwEntries: swResp?.stats?.immutableCount || 0,
        l4DerivedBytes: derivedStats?.totalBytes || 0,
        totalBytes: (assetCacheStats?.totalBytes || 0) + (swResp?.stats?.immutableBytes || 0) + (derivedStats?.totalBytes || 0),
        activeTabsPinned: swResp?.stats?.activeTabsPinned || 0,
      },
      quota,
    };
  }

  /**
   * Manual full cache reset (L1 + L3 SW + L3 AssetCache + L4 DerivedCache + last-valid manifest).
   */
  async resetAllCaches() {
    this._imageCache.clear();
    await Promise.all([
      clearAssetCache().catch(() => {}),
      clearDerivedCache().catch(() => {}),
      this._querySw({ type: 'CLEAR_CACHE' }).catch(() => {}),
      (async () => {
        if (typeof indexedDB !== 'undefined') {
          try { indexedDB.deleteDatabase(MANIFEST_IDB_DB); } catch (_) {}
        }
      })(),
    ]);
    this.stats.invalidationReasons.push(`manual-reset:${new Date().toISOString()}`);
    return true;
  }
}

export const assetManager = new AssetManager();

if (typeof window !== 'undefined') {
  window.__assetManager = assetManager;
  window.__assetDiagnostics = () => assetManager.getDiagnostics();
  window.__resetAssetCache = () => assetManager.resetAllCaches();
}

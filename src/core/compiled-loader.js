import { decodeJKBK } from './jkbk-format.js';
import { fetchCachedArrayBuffer, gunzipArrayBuffer, pruneAssetCache } from './asset-cache.js';
import { assetManager } from './asset-manager.js';
import { loadOrBakePbr } from './derived-bake-runner.js';

async function fetchGunzipArrayBuffer(url, versionTag = '', onMetric = null, namespace = '') {
  const fetched = await fetchCachedArrayBuffer(url, { versionTag, namespace });
  const t0 = performance.now();
  const rawBuf = await gunzipArrayBuffer(fetched.buf);
  if (onMetric) {
    try {
      onMetric(url, {
        cacheHit: fetched.cacheHit,
        bytes: fetched.bytes,
        fetchMs: fetched.fetchMs,
        decompMs: Math.round(performance.now() - t0),
      });
    } catch (_) {}
  }
  return rawBuf;
}

/**
 * Bounded parallel Worker pool for zero-copy gunzip + binary decode of JKBK & raw assets
 * with persistent Cache Storage, in-flight request deduplication, and asset telemetry.
 * Falls back transparently to main-thread decoding if Workers are unavailable.
 */
export function createTileDecodePool(size = 2, opts = {}) {
  const workers = [];
  const pending = new Map();
  const inFlight = new Map();
  const onMetric = typeof opts.onMetric === 'function' ? opts.onMetric : null;
  let nextId = 1;
  const tails = new Map(); // async worker handlers otherwise overlap gzip inflations
  let rr = 0;
  let disposed = false;

  if (typeof Worker !== 'undefined') {
    const n = Math.max(1, Math.min(4, size));
    for (let i = 0; i < n; i++) {
      try {
        const w = new Worker(new URL('../workers/tile-decode.worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (ev) => {
          const { reqId, ok, data, meta, error } = ev.data || {};
          const entry = pending.get(reqId);
          if (!entry || entry.worker !== w) return;
          pending.delete(reqId);
          if (ok) {
            if (onMetric && meta) {
              try { onMetric(meta.url || entry.url, meta); } catch (_) {}
            }
            entry.resolve(data);
          } else {
            entry.reject(new Error(error || 'Tile decode worker failed'));
          }
        };
        w.onerror = (err) => {
          for (const [id, entry] of pending) {
            if (entry.worker === w) {
              pending.delete(id);
              entry.reject(err);
            }
          }
        };
        workers.push(w);
      } catch (_) {
        break;
      }
    }
  }

  function decode(url, kind, versionTag = '', namespace = '', sharedBacking = false) {
    if (disposed) return Promise.reject(new Error('TileDecodePool disposed'));
    const absUrl = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/').href;
    const dedupKey = `${sharedBacking}|${kind}|${absUrl}|${namespace}|${versionTag}`;
    const existing = inFlight.get(dedupKey);
    if (existing) return existing;

    const w = workers.length ? workers[rr++ % workers.length] : null;
    const run = () => {
      if (disposed) throw new Error('TileDecodePool disposed');
      if (!w) return fetchGunzipArrayBuffer(absUrl, versionTag, onMetric, namespace)
        .then(buf => kind === 'jkbk' ? decodeJKBK(buf, sharedBacking).entries : buf);
      const reqId = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(reqId, { resolve, reject, worker: w, url: absUrl });
        try { w.postMessage({ reqId, url: absUrl, kind, versionTag, namespace, sharedBacking }); }
        catch (err) { pending.delete(reqId); reject(err); }
      });
    };
    const p = (tails.get(w) || Promise.resolve()).then(run, run);
    tails.set(w, p);
    inFlight.set(dedupKey, p);
    p.finally(() => {
      if (tails.get(w) === p) tails.delete(w);
      if (inFlight.get(dedupKey) === p) inFlight.delete(dedupKey);
    }).catch(() => {});
    return p;
  }

  function dispose() {
    disposed = true;
    tails.clear();
    inFlight.clear();
    for (const entry of pending.values()) entry.reject(new Error('TileDecodePool disposed'));
    pending.clear();
    for (let i = 0; i < workers.length; i++) {
      try { workers[i].terminate(); } catch (_) {}
    }
    workers.length = 0;
  }

  return { decode, dispose, get workerCount() { return workers.length; } };
}

/**
 * Deterministic CPU box-downsampler for prebaked R8/RGBA8 textures and
 * exact monotonic max/min-pooled downsampler for non-negative RGBA16F height textures.
 * Slashes mobile CPU + GPU texture footprint by 4x (stride=2) or 16x (stride=4).
 */
export function downsampleBakeEntry(entry, stride = 1, kind = 'rgba8') {
  if (!entry || !entry.data || stride <= 1) return entry;
  const sw = entry.w | 0, sh = entry.h | 0;
  if (sw < stride * 2 || sh < stride * 2) return entry;
  const dw = Math.max(1, Math.floor(sw / stride));
  const dh = Math.max(1, Math.floor(sh / stride));

  if (kind === 'rgba16f') {
    const src = entry.data;
    const dst = new Uint16Array(dw * dh * 4);
    for (let y = 0; y < dh; y++) {
      const sy0 = y * stride;
      const sy1 = Math.min(sh, sy0 + stride);
      for (let x = 0; x < dw; x++) {
        const sx0 = x * stride;
        const sx1 = Math.min(sw, sx0 + stride);
        let maxR = 0, maxG = 0, minB = 15360, maxA = 0;
        for (let sy = sy0; sy < sy1; sy++) {
          const row = sy * sw;
          for (let sx = sx0; sx < sx1; sx++) {
            const o = (row + sx) * 4;
            const r = (src[o] & 0x8000) ? 0 : src[o];
            const g = (src[o + 1] & 0x8000) ? 0 : src[o + 1];
            const b = (src[o + 2] & 0x8000) ? 0 : src[o + 2];
            const a = (src[o + 3] & 0x8000) ? 0 : src[o + 3];
            if (r > maxR) maxR = r;
            if (g > maxG) maxG = g;
            if (b < minB) minB = b;
            if (a > maxA) maxA = a;
          }
        }
        const doff = (y * dw + x) * 4;
        dst[doff] = maxR; dst[doff + 1] = maxG; dst[doff + 2] = minB; dst[doff + 3] = maxA;
      }
    }
    return { ...entry, w: dw, h: dh, data: dst };
  }

  const ch = kind === 'r8' ? 1 : 4;
  const src = entry.data;
  const dst = new Uint8Array(dw * dh * ch);
  for (let y = 0; y < dh; y++) {
    const sy0 = y * stride;
    const sy1 = Math.min(sh, sy0 + stride);
    for (let x = 0; x < dw; x++) {
      const sx0 = x * stride;
      const sx1 = Math.min(sw, sx0 + stride);
      const cnt = (sy1 - sy0) * (sx1 - sx0);
      if (ch === 1) {
        let sum = 0;
        for (let sy = sy0; sy < sy1; sy++) {
          const row = sy * sw;
          for (let sx = sx0; sx < sx1; sx++) sum += src[row + sx];
        }
        dst[y * dw + x] = (sum / cnt + 0.5) | 0;
      } else {
        let sr = 0, sg = 0, sb = 0, sa = 0;
        for (let sy = sy0; sy < sy1; sy++) {
          const row = sy * sw;
          for (let sx = sx0; sx < sx1; sx++) {
            const o = (row + sx) * 4;
            sr += src[o]; sg += src[o + 1]; sb += src[o + 2]; sa += src[o + 3];
          }
        }
        const doff = (y * dw + x) * 4;
        dst[doff] = (sr / cnt + 0.5) | 0;
        dst[doff + 1] = (sg / cnt + 0.5) | 0;
        dst[doff + 2] = (sb / cnt + 0.5) | 0;
        dst[doff + 3] = (sa / cnt + 0.5) | 0;
      }
    }
  }
  return { ...entry, w: dw, h: dh, data: dst };
}

function compiledAssetVariant(opts) {
  if (opts.variant === 'canonical') return 'canonical';
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return params.get('fusion') === 'canonical' || params.get('world') === 'canonical' ? 'canonical' : '';
}

export async function loadPrebakedAssets(baseUrl = './', pool = null, opts = {}) {
  const base = baseUrl.replace(/\/?$/, '/');
  const variant = compiledAssetVariant(opts);
  const suffix = variant ? '-' + variant : '';
  const mobileLite = !!opts.mobileLite;
  const mobileShader = !!opts.mobileShader;
  const ds = mobileLite ? Math.max(2, opts.bakeDownsample || 2) : 1;
  try {
    await assetManager.init(base);
    const manRes = await fetch(`${base}compiled/manifest${suffix}.json`, { cache: 'no-cache' });
    if (!manRes.ok) return null;
    const manifest = await manRes.json();
    if (!manifest || (manifest.version !== 1 && manifest.version !== 2)) return null;

    const onMetric = typeof opts.onMetric === 'function' ? opts.onMetric : null;
    const recordToManager = (logical, meta) => {
      if (!meta) return;
      assetManager.recordTransfer(logical, {
        bytes: meta.bytes || 0,
        source: meta.cacheHit ? 'l3' : 'network',
        deduped: !!meta.deduped,
        corruptEvicted: !!meta.corruptEvicted,
      });
    };

    // Per-asset content-addressed resolution & independent cache keying (ZERO deployment-wide invalidation cascade!)
    const activeHashes = new Set();
    const resolveCompiled = (logical, fallbackHash = '') => {
      const entry = assetManager.getEntry(logical);
      const hash = entry?.sha256 || fallbackHash || manifest.sha256 || String(manifest.version || 'v2');
      activeHashes.add(hash);
      return {
        logical,
        url: assetManager.resolveUrl(logical),
        hash,
      };
    };

    const decodeRaw = (spec) => {
      if (pool) return pool.decode(spec.url, 'raw', spec.hash, 'prebaked');
      return fetchGunzipArrayBuffer(spec.url, spec.hash, (u, m) => { onMetric?.(u, m); recordToManager(spec.logical, m); }, 'prebaked');
    };
    const decodeJkbk = (spec, share) => {
      if (pool) return pool.decode(spec.url, 'jkbk', spec.hash, 'prebaked', share);
      return fetchGunzipArrayBuffer(spec.url, spec.hash, (u, m) => { onMetric?.(u, m); recordToManager(spec.logical, m); }, 'prebaked')
        .then(b => decodeJKBK(b, share).entries);
    };

    const hasCityBakes = manifest.version >= 2 && !!manifest.cityBakes;
    const loadMaps = async (name) => {
      const mobile = mobileLite && manifest.mobileBakes?.[name]?.[ds];
      if (mobile && /^[a-f0-9]{64}$/.test(mobile.hash)) {
        const mobLogical = `compiled/${name}${suffix}-ds${ds}.bin.gz`;
        const mobEntry = assetManager.getEntry(mobLogical);
        const mobSpec = mobEntry
          ? resolveCompiled(mobLogical, mobile.hash)
          : (() => {
              const h = manifest.hashes ? mobile.hash : (manifest.sha256 || mobile.hash);
              activeHashes.add(h);
              return { logical: mobLogical, url: `${base}compiled/${mobile.file}`, hash: h };
            })();
        try { return await decodeJkbk(mobSpec, name === 'surf-height'); } catch { /* fallback cleanly */ }
      }
      const fallbackHash = name === 'core-bakes' ? manifest.hashes?.coreBakes : manifest.hashes?.surfHeight;
      const spec = resolveCompiled(`compiled/${name}${suffix}.bin.gz`, fallbackHash);
      const maps = await decodeJkbk(spec, name === 'surf-height');
      if (mobileLite && maps) {
        for (const [key, entry] of Object.entries(maps)) {
          if (mobileShader && (key === 'greenBlur' || key === 'smog')) continue;
          maps[key] = downsampleBakeEntry(entry, ds, entry.format);
        }
      }
      return maps;
    };

    // PBR procedural textures (1.38 MB) are 100% pure math -> compute locally in Worker + L4 OPFS/IDB (0 MB network!).
    // Desktop wind-8dir (3.35 MB) & surf-height (22.55 MB) are also computed locally in Workers + L4 OPFS/IDB (0 MB network!).
    let pbr, windBuf = null, coreBakes = null;
    if (mobileLite) {
      pbr = await loadOrBakePbr();
      const windSpec = resolveCompiled(`compiled/wind-8dir${suffix}.bin.gz`, manifest.hashes?.wind);
      windBuf = await decodeRaw(windSpec);
      coreBakes = hasCityBakes ? await loadMaps('core-bakes') : null;
    } else {
      const tasks = [loadOrBakePbr()];
      if (hasCityBakes) tasks.push(loadMaps('core-bakes'));
      const res = await Promise.all(tasks);
      pbr = res[0];
      coreBakes = res[1] || null;
    }

    // Prune ONLY superseded prebaked hashes (never wipes unchanged siblings!)
    if (activeHashes.size > 0) {
      if (mobileLite && manifest.mobileBakes?.['surf-height']?.[ds]?.hash) {
        activeHashes.add(manifest.mobileBakes['surf-height'][ds].hash);
      }
      pruneAssetCache(activeHashes, 'prebaked').catch(() => {});
    }

    if (coreBakes && mobileLite && mobileShader) {
      delete coreBakes.greenBlur;
      delete coreBakes.smog;
    }

    // Desktop (`!mobileLite`): `surf-loader.js` uses L4 OPFS/IDB (`worldHash + surf-v4`) + non-blocking
    // `surf.worker.js` (0 MB network forever!) and never calls `loadSurfHeight()`.
    // Mobile (`mobileLite`) or explicit callers: lazily loads lossless JKBK-v2 `surf-height-ds2/ds4` (~3.2 MB / ~0.9 MB).
    let _surfPromise = null;
    const loadSurfHeight = () => {
      if (!hasCityBakes) return Promise.resolve(null);
      if (!_surfPromise) {
        _surfPromise = loadMaps('surf-height').catch(() => null);
      }
      return _surfPromise;
    };

    const wind = windBuf
      ? {
          bytes: new Uint8Array(windBuf),
          gw: manifest.wind.gw,
          gh: manifest.wind.gh,
          nd: manifest.wind.nd,
          scale: manifest.wind.scale || 1.75,
        }
      : null;

    return {
      manifest,
      base,
      pbr,
      wind,
      cityBakes: coreBakes || null,
      surfHeightPromise: null,
      loadSurfHeight: hasCityBakes ? loadSurfHeight : null,
    };
  } catch (err) {
    console.warn('[JakSim compiled-loader] Fallback to runtime bakes:', err?.message || err);
    return null;
  }
}

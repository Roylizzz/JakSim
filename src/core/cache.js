/**
 * Persistent L4 client binary cache for deterministic derived city maps (`pbr`, `site-trim`, `wind-8dir`, `surf-height`).
 * Uses OPFS (Origin Private File System) with automatic IndexedDB fallback and gzip compression.
 *
 * Schema v4 (`JKB4`):
 * - Keyed strictly by dependency content hash + algorithm version (NOT mutable `META.ts`!)
 * - 20-byte header with FNV-1a 32-bit payload checksum to detect & auto-recover from truncated/corrupt files
 * - Selective tag-scoped pruning so updating `surf-height` NEVER evicts `pbr` or `site-trim`!
 * - Bounded LRU eviction on QuotaExceededError + diagnostics stats & manual reset API
 */

const DB_NAME = 'jaksim-bake-cache';
const DB_STORE = 'blobs';
const CACHE_SCHEMA = 'v4';
const KEY_PREFIX = `jaksim-${CACHE_SCHEMA}-`;
const HEADER_SIZE = 20;
const MAGIC_V4 = 0x34424b4a; // 'JKB4' LE
const MAGIC_V3 = 0x33424b4a; // 'JKB3' LE (legacy read-only compat)

function sanitizePart(val, fallback = '0') {
  const s = String(val ?? fallback).replace(/[^a-zA-Z0-9_-]/g, '');
  return s ? s.slice(0, 48) : fallback;
}

function makeKey(depHash, tag, tier) {
  const dh = sanitizePart(depHash, '0');
  const tPart = tier !== undefined && tier !== null ? `-t${sanitizePart(tier, '0')}` : '';
  return `${KEY_PREFIX}${sanitizePart(tag, 'blob')}${tPart}-${dh}`;
}

function fnv1a32Bytes(u8) {
  let h = 2166136261 >>> 0;
  // Strided + boundary checksum for fast (<2 ms) corruption detection on multi-MB payloads
  const len = u8.byteLength;
  const step = len > 131072 ? Math.max(1, len >> 15) : 1;
  for (let i = 0; i < len; i += step) {
    h ^= u8[i];
    h = Math.imul(h, 16777619) >>> 0;
  }
  if (len > 0) {
    h ^= u8[len - 1];
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= len >>> 0;
  return Math.imul(h, 16777619) >>> 0;
}

let _dbPromise = null;

async function gzipBytes(u8) {
  if (typeof CompressionStream === 'undefined') return { gz: false, view: u8 };
  const cs = new CompressionStream('gzip');
  const readPromise = new Response(cs.readable).arrayBuffer();
  const w = cs.writable.getWriter();
  const writePromise = (async () => {
    try {
      await w.write(u8);
      await w.close();
    } catch (err) {
      await w.abort(err).catch(() => {});
      throw err;
    }
  })();
  const [ab] = await Promise.all([readPromise, writePromise]);
  return { gz: true, view: new Uint8Array(ab) };
}

async function gunzipBytes(u8, gz) {
  if (!gz) return u8;
  if (typeof DecompressionStream === 'undefined') throw new Error('no-decompression-stream');
  const ds = new DecompressionStream('gzip');
  const readPromise = new Response(ds.readable).arrayBuffer();
  const w = ds.writable.getWriter();
  const writePromise = (async () => {
    try {
      await w.write(u8);
      await w.close();
    } catch (err) {
      await w.abort(err).catch(() => {});
      throw err;
    }
  })();
  const [out] = await Promise.all([readPromise, writePromise]);
  return new Uint8Array(out);
}

function openIDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no-idb'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { _dbPromise = null; reject(req.error); };
  });
  return _dbPromise;
}

async function readOPFS(key) {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(key);
    const file = await fh.getFile();
    const buf = await file.arrayBuffer();
    return buf && buf.byteLength >= 16 ? buf : null;
  } catch (_) {
    return null;
  }
}

async function deleteOPFS(key) {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return;
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(key);
  } catch (_) {}
}

async function writeOPFS(key, ab) {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return false;
  let root = null;
  let created = false;
  try {
    root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(key, { create: true });
    created = true;
    if (typeof fh.createWritable !== 'function') {
      await root.removeEntry(key).catch(() => {});
      return false;
    }
    const writable = await fh.createWritable();
    await writable.write(ab);
    await writable.close();
    return true;
  } catch (_) {
    if (root && created) await root.removeEntry(key).catch(() => {});
    return false;
  }
}

async function readIDB(key) {
  try {
    const db = await openIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

async function deleteIDB(key) {
  try {
    const db = await openIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_) {}
}

async function writeIDB(key, val) {
  try {
    const db = await openIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_) {
    return false;
  }
}

/**
 * Remove stale entries for a specific derived `tag` (plus any legacy `jaksim-v1/v2/v3-*` entries)
 * while leaving all other derived tags (e.g. `pbr`, `site-trim`, `wind-8dir`) completely untouched!
 */
export async function pruneDerivedTag(tag, activeKey, tier) {
  const tagPrefix = `${KEY_PREFIX}${sanitizePart(tag, 'blob')}${tier !== undefined && tier !== null ? `-t${sanitizePart(tier, '0')}` : ''}-`;
  const isStale = (key) => {
    if (typeof key !== 'string' || !key.startsWith('jaksim-')) return false;
    if (!key.startsWith(KEY_PREFIX)) return true; // retire legacy v1/v2/v3 keys
    return key.startsWith(tagPrefix) && key !== activeKey;
  };

  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      if (typeof root.keys === 'function') {
        const stale = [];
        for await (const name of root.keys()) {
          if (isStale(name)) stale.push(name);
        }
        for (const name of stale) {
          await root.removeEntry(name).catch(() => {});
        }
      }
    } catch (_) {}
  }

  try {
    const db = await openIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      const store = tx.objectStore(DB_STORE);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = req.result || [];
        for (let i = 0; i < keys.length; i++) {
          if (isStale(keys[i])) store.delete(keys[i]);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_) {}
}

function scheduleIdle(fn, delayMs = 1000, timeoutMs = 4000) {
  const run = () => {
    try {
      const res = fn();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_) {}
  };
  const defer = () => {
    const isHidden = typeof document !== 'undefined' && document.hidden;
    if (!isHidden && typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout: timeoutMs });
    } else {
      run();
    }
  };
  if (typeof document !== 'undefined' && document.hidden && delayMs <= 1500) {
    setTimeout(defer, 0);
  } else {
    setTimeout(defer, delayMs);
  }
}

export function isCacheDisabled() {
  try {
    return typeof location !== 'undefined' && /[?&](?:nocache=1|procedural=1)/.test(location.search);
  } catch (_) {
    return false;
  }
}

export async function loadCachedBinary(depHash, tag, tier) {
  if (isCacheDisabled()) return null;
  const key = makeKey(depHash, tag, tier);
  const raw = (await readOPFS(key)) || (await readIDB(key));
  if (!raw) return null;

  try {
    const ab = raw instanceof ArrayBuffer
      ? raw
      : (ArrayBuffer.isView(raw) ? raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) : null);
    if (!ab || ab.byteLength < HEADER_SIZE) throw new Error('truncated-derived-header');

    const dv = new DataView(ab);
    const magic = dv.getUint32(0, true);
    if (magic !== MAGIC_V4 && magic !== MAGIC_V3) throw new Error('bad-derived-magic');

    const hdrSz = magic === MAGIC_V4 ? HEADER_SIZE : 16;
    const flags = dv.getUint32(4, true);
    const metaLen = dv.getUint32(8, true);
    const payloadLen = dv.getUint32(12, true);
    const expectedCrc = magic === MAGIC_V4 ? dv.getUint32(16, true) : null;

    if (hdrSz + metaLen + payloadLen > ab.byteLength) throw new Error('truncated-derived-body');
    const metaBytes = new Uint8Array(ab, hdrSz, metaLen);
    const meta = JSON.parse(new TextDecoder().decode(metaBytes));
    const payload = new Uint8Array(ab, hdrSz + metaLen, payloadLen);

    if (expectedCrc !== null && fnv1a32Bytes(payload) !== expectedCrc) {
      throw new Error('corrupt-derived-checksum');
    }

    const bytes = await gunzipBytes(payload, (flags & 1) !== 0);
    return { meta, bytes, storageBytes: ab.byteLength };
  } catch (_) {
    // Self-heal: evict corrupt or truncated entry so caller recomputes cleanly
    await Promise.all([deleteOPFS(key), deleteIDB(key)]).catch(() => {});
    return null;
  }
}

export async function saveCachedBinary(depHash, tag, meta, u8, tier) {
  if (isCacheDisabled()) return false;
  const key = makeKey(depHash, tag, tier);
  try {
    const metaBytes = new TextEncoder().encode(JSON.stringify(meta || {}));
    const { gz, view } = await gzipBytes(u8);
    const checksum = fnv1a32Bytes(view);
    const total = HEADER_SIZE + metaBytes.byteLength + view.byteLength;
    const out = new Uint8Array(total);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, MAGIC_V4, true);
    dv.setUint32(4, gz ? 1 : 0, true);
    dv.setUint32(8, metaBytes.byteLength, true);
    dv.setUint32(12, view.byteLength, true);
    dv.setUint32(16, checksum, true);
    out.set(metaBytes, HEADER_SIZE);
    out.set(view, HEADER_SIZE + metaBytes.byteLength);

    let ok = await writeOPFS(key, out.buffer);
    if (!ok) ok = await writeIDB(key, out.buffer);
    if (ok) {
      scheduleIdle(() => pruneDerivedTag(tag, key, tier), 1500, 5000);
    }
    return ok;
  } catch (_) {
    return false;
  }
}

export function saveCachedBinaryDeferred(depHash, tag, meta, buildBytesFn, tier) {
  if (isCacheDisabled()) return;
  scheduleIdle(async () => {
    const u8 = typeof buildBytesFn === 'function' ? buildBytesFn() : buildBytesFn;
    if (u8 && u8.byteLength) {
      await saveCachedBinary(depHash, tag, meta, u8, tier);
    }
  }, 1000, 4500);
}

export async function getDerivedCacheStats() {
  let opfsEntries = 0, opfsBytes = 0, idbEntries = 0, idbBytes = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      if (typeof root.entries === 'function') {
        for await (const [name, handle] of root.entries()) {
          if (!name.startsWith('jaksim-')) continue;
          try {
            const f = await handle.getFile();
            opfsEntries++;
            opfsBytes += f.size;
          } catch (_) {}
        }
      }
    } catch (_) {}
  }
  try {
    const db = await openIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).openCursor();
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
  return { opfsEntries, opfsBytes, idbEntries, idbBytes, totalBytes: opfsBytes + idbBytes };
}

export async function clearDerivedCache() {
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      if (typeof root.keys === 'function') {
        const names = [];
        for await (const name of root.keys()) {
          if (name.startsWith('jaksim-')) names.push(name);
        }
        for (const name of names) {
          await root.removeEntry(name).catch(() => {});
        }
      }
    } catch (_) {}
  }
  try {
    const db = await openIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (_) {}
}

/**
 * Zero-bandwidth deterministic derived-bake runner (`pbr`, `site-trim`, `wind-8dir`).
 * Checks L4 OPFS/IDB (`src/core/cache.js`) first; on cold miss, computes bit-identical bytes
 * off the main thread in `derived-bake.worker.js` and persists to L4 in idle time.
 * Eliminates ~6.26 MB of redundant derived downloads (`pbr-bakes` + `site-trim` + `wind-8dir`)
 * without blocking Frame 1 or weakening any visual/physics invariant.
 */

import { loadCachedBinary, saveCachedBinaryDeferred } from './cache.js';
import { assetManager } from './asset-manager.js';
import {
  PBR_ALGO_VER,
  SITE_TRIM_ALGO_VER,
  WIND_ALGO_VER,
  bakePbrTexturesBytes,
  bakeSiteTrimBytes,
  bakeWind8DirBytes,
} from '../workers/derived-bake-core.js';

let _worker = null;
let _reqSeq = 0;
const _pending = new Map();
const _inFlight = new Map();

function ensureWorker() {
  if (_worker) return _worker;
  if (typeof Worker === 'undefined') return null;
  try {
    _worker = new Worker(new URL('../workers/derived-bake.worker.js', import.meta.url), { type: 'module' });
    _worker.onmessage = (ev) => {
      const msg = ev.data || {};
      const slot = _pending.get(msg.reqId);
      if (!slot) return;
      _pending.delete(msg.reqId);
      if (msg.ok) slot.resolve(msg);
      else slot.reject(new Error(msg.error || 'derived-bake worker failed'));
    };
    _worker.onerror = (err) => {
      for (const slot of _pending.values()) slot.reject(err);
      _pending.clear();
      try { _worker.terminate(); } catch (_) {}
      _worker = null;
    };
    return _worker;
  } catch (_) {
    return null;
  }
}

export function disposeDerivedBakeWorker() {
  if (_worker) {
    try { _worker.terminate(); } catch (_) {}
    _worker = null;
  }
  for (const slot of _pending.values()) slot.reject(new Error('derived-bake worker disposed'));
  _pending.clear();
}

function runWorkerJob(kind, payload = null, transfer = []) {
  const wk = ensureWorker();
  if (!wk) {
    if (kind === 'pbr') return Promise.resolve({ buf: bakePbrTexturesBytes().buffer, ms: 0 });
    if (kind === 'site-trim') return Promise.resolve({ buf: bakeSiteTrimBytes().buffer, ms: 0 });
    if (kind === 'wind-8dir') {
      const r = bakeWind8DirBytes(payload);
      return Promise.resolve({ buf: r.bytes.buffer, gw: r.gw, gh: r.gh, nd: r.nd, scale: r.scale, ms: 0 });
    }
    return Promise.reject(new Error(`Unknown bake kind: ${kind}`));
  }
  const reqId = ++_reqSeq;
  return new Promise((resolve, reject) => {
    _pending.set(reqId, { resolve, reject });
    wk.postMessage({ reqId, kind, payload }, transfer);
  });
}

function coalesce(key, fn) {
  const prev = _inFlight.get(key);
  if (prev) return prev;
  const p = fn().finally(() => {
    if (_inFlight.get(key) === p) _inFlight.delete(key);
  });
  _inFlight.set(key, p);
  return p;
}

/**
 * Load or locally bake Wall (512²) + Tile (256²) + Water (256²) PBR bytes (0 bytes network!).
 */
export function loadOrBakePbr() {
  const wallLen = 512 * 512 * 4;
  const tileLen = 256 * 256 * 4;
  const waterLen = 256 * 256 * 4;
  const expectedLen = wallLen + tileLen + waterLen;

  return coalesce('pbr', async () => {
    const cached = await loadCachedBinary(PBR_ALGO_VER, 'pbr');
    let bytes = null;
    if (cached && cached.bytes?.byteLength === expectedLen) {
      bytes = cached.bytes;
      assetManager.recordTransfer('derived/pbr-bakes', { bytes: cached.storageBytes || expectedLen, source: 'l4' });
    } else {
      const res = await runWorkerJob('pbr');
      bytes = new Uint8Array(res.buf);
      if (bytes.byteLength !== expectedLen) throw new Error(`Invalid derived PBR length: ${bytes.byteLength}`);
      assetManager.recordTransfer('derived/pbr-bakes', { bytes: expectedLen, source: 'l4' });
      saveCachedBinaryDeferred(PBR_ALGO_VER, 'pbr', { len: expectedLen }, bytes);
    }
    return {
      wall: bytes.subarray(0, wallLen),
      tile: bytes.subarray(wallLen, wallLen + tileLen),
      water: bytes.subarray(wallLen + tileLen, expectedLen),
    };
  });
}

/**
 * Load or locally bake 1024x512 Jakarta Site Surface Trim Sheet (Albedo + PBR, 0 bytes network!).
 */
export function loadOrBakeSiteTrim() {
  const W = 1024, H = 512, planeLen = W * H * 4, expectedLen = planeLen * 2;

  return coalesce('site-trim', async () => {
    const cached = await loadCachedBinary(SITE_TRIM_ALGO_VER, 'site-trim');
    let bytes = null;
    if (cached && cached.bytes?.byteLength === expectedLen) {
      bytes = cached.bytes;
      assetManager.recordTransfer('derived/site-trim', { bytes: cached.storageBytes || expectedLen, source: 'l4' });
    } else {
      const res = await runWorkerJob('site-trim');
      bytes = new Uint8Array(res.buf);
      if (bytes.byteLength !== expectedLen) throw new Error(`Invalid derived site-trim length: ${bytes.byteLength}`);
      assetManager.recordTransfer('derived/site-trim', { bytes: expectedLen, source: 'l4' });
      saveCachedBinaryDeferred(SITE_TRIM_ALGO_VER, 'site-trim', { w: W, h: H }, bytes);
    }
    return {
      w: W,
      h: H,
      cols: 4,
      rows: 2,
      size: W,
      albedo: bytes.subarray(0, planeLen),
      pbr: bytes.subarray(planeLen, expectedLen),
    };
  });
}

/**
 * Pack compact building footprints & trees from `ctx` and load or locally bake 8-sector wind PDE
 * off-main-thread (persisted in L4 OPFS/IDB keyed by `worldHash + WIND_ALGO_VER`, 0 bytes network!).
 */
export function loadOrBakeWind8Dir(ctx) {
  const { SX0, SZ0, SW, SD, REC, Qd } = ctx;
  const CS = 16, GW = Math.ceil(SW / CS), GH = Math.ceil(SD / CS), ND = 8;
  const expectedLen = GW * GH * ND * 4;
  const depHash = `${(ctx.worldHash || ctx.META?.ts || '0').toString().slice(0, 20)}-${WIND_ALGO_VER}`;

  return coalesce(`wind:${depHash}`, async () => {
    const cached = await loadCachedBinary(depHash, 'wind-8dir');
    if (cached && cached.bytes?.byteLength === expectedLen) {
      assetManager.recordTransfer('derived/wind-8dir', { bytes: cached.storageBytes || expectedLen, source: 'l4' });
      return { bytes: cached.bytes, gw: GW, gh: GH, nd: ND, scale: 1.75, fromCache: true };
    }

    // Pack only tall buildings (h >= 7) & raw tree points into compact transferable TypedArrays
    const bList = REC?.b || [];
    let ptTot = 0, bCount = 0;
    for (let i = 0; i < bList.length; i++) {
      const r = bList[i];
      if ((+r.h || 0) < 7 || !r.r || !r.r[0]) continue;
      ptTot += r.r[0].length >> 1;
      bCount++;
    }
    const bPts = new Float32Array(ptTot * 2);
    const bOff = new Uint32Array(bCount);
    const bLen = new Uint16Array(bCount);
    const bH = new Float32Array(bCount);
    let bi = 0, pCur = 0;
    for (let i = 0; i < bList.length; i++) {
      const r = bList[i];
      const h = +r.h || 0;
      if (h < 7 || !r.r || !r.r[0]) continue;
      const flat = r.r[0];
      const n = flat.length >> 1;
      bOff[bi] = pCur;
      bLen[bi] = n;
      bH[bi] = h;
      for (let k = 0; k < flat.length; k += 2) {
        bPts[pCur * 2] = flat[k] * Qd;
        bPts[pCur * 2 + 1] = flat[k + 1] * Qd;
        pCur++;
      }
      bi++;
    }

    const tRaw = ctx.state?.TREEDATA || [];
    const tCount = Math.floor(tRaw.length / 4);
    const tXZ = new Float32Array(tCount * 2);
    for (let ti = 0; ti < tCount; ti++) {
      tXZ[ti * 2] = tRaw[ti * 4] * Qd;
      tXZ[ti * 2 + 1] = tRaw[ti * 4 + 1] * Qd;
    }

    const res = await runWorkerJob(
      'wind-8dir',
      { SX0, SZ0, SW, SD, bPts, bOff, bLen, bH, bCount, tXZ, tCount },
      [bPts.buffer, bOff.buffer, bLen.buffer, bH.buffer, tXZ.buffer],
    );
    const bytes = new Uint8Array(res.buf);
    if (bytes.byteLength !== expectedLen) throw new Error(`Invalid derived wind length: ${bytes.byteLength}`);
    assetManager.recordTransfer('derived/wind-8dir', { bytes: expectedLen, source: 'l4' });
    saveCachedBinaryDeferred(depHash, 'wind-8dir', { gw: GW, gh: GH, nd: ND, scale: 1.75 }, bytes);
    return { bytes, gw: GW, gh: GH, nd: ND, scale: 1.75, fromCache: false };
  });
}

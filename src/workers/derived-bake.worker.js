/**
 * Dedicated Web Worker for zero-bandwidth deterministic derived bakes:
 *   - 'pbr'       : Wall 512² + Tile 256² + Water 256² RGBA8 (~200 ms, 0 bytes network)
 *   - 'site-trim' : 1024x512 Albedo + PBR site trim sheet (~210 ms, 0 bytes network)
 *   - 'wind-8dir' : 8-sector 16m city wind PDE (~750 ms, 0 bytes network)
 * Results are returned zero-copy via Transferables and persisted in L4 OPFS/IDB (`src/core/cache.js`).
 */

import { bakePbrTexturesBytes, bakeSiteTrimBytes, bakeWind8DirBytes } from './derived-bake-core.js';

self.onmessage = (ev) => {
  const { reqId, kind, payload } = ev.data || {};
  try {
    const t0 = performance.now();
    if (kind === 'pbr') {
      const bytes = bakePbrTexturesBytes();
      self.postMessage({ reqId, ok: true, kind, buf: bytes.buffer, ms: Math.round(performance.now() - t0) }, [bytes.buffer]);
      return;
    }
    if (kind === 'site-trim') {
      const bytes = bakeSiteTrimBytes();
      self.postMessage({ reqId, ok: true, kind, buf: bytes.buffer, ms: Math.round(performance.now() - t0) }, [bytes.buffer]);
      return;
    }
    if (kind === 'wind-8dir') {
      const res = bakeWind8DirBytes(payload);
      self.postMessage(
        { reqId, ok: true, kind, buf: res.bytes.buffer, gw: res.gw, gh: res.gh, nd: res.nd, scale: res.scale, ms: Math.round(performance.now() - t0) },
        [res.bytes.buffer],
      );
      return;
    }
    throw new Error(`Unknown derived bake kind: ${kind}`);
  } catch (err) {
    self.postMessage({ reqId, ok: false, kind, error: err?.message || String(err) });
  }
};

import { fetchCachedArrayBuffer } from '../core/asset-cache.js';

/**
 * Off-main-thread OSM gzip loader & JSON parser with persistent Cache Storage.
 * Fetches content-addressed `/assets/static/compiled/world.<hash>.json.gz`, validates
 * gzip integrity, awaits persistence before terminating, and parses JSON off the main thread.
 */
async function gunzipToText(buf) {
  const u8 = new Uint8Array(buf);
  const isGz = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  if (!isGz) return new TextDecoder().decode(u8);
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([buf]).stream().pipeThrough(ds);
  return new Response(stream).text();
}

self.onmessage = async (ev) => {
  const t0 = performance.now();
  try {
    const { url, versionTag = '', namespace = 'world' } = ev.data || {};
    const { buf, cacheHit, bytes, fetchMs, deduped, corruptEvicted } = await fetchCachedArrayBuffer(url, {
      versionTag,
      namespace,
      expectGzip: true,
      awaitPersist: true,
    });
    const tFetch = performance.now();
    const text = await gunzipToText(buf);
    const tDecomp = performance.now();
    const data = JSON.parse(text);
    const tParse = performance.now();
    self.postMessage({
      ok: true,
      data,
      metrics: {
        url,
        cacheHit,
        bytes,
        fetchMs,
        decompMs: Math.round(tDecomp - tFetch),
        parseMs: Math.round(tParse - tDecomp),
        totalMs: Math.round(tParse - t0),
        deduped,
        corruptEvicted,
      },
    });
  } catch (err) {
    self.postMessage({ ok: false, error: err?.message || String(err) });
  }
};

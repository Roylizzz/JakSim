import { decodeJKBK } from '../core/jkbk-format.js';
import { fetchCachedArrayBuffer, gunzipArrayBuffer } from '../core/asset-cache.js';

self.onmessage = async (ev) => {
  const { reqId, url, kind, versionTag = '', namespace = '' } = ev.data || {};
  try {
    const fetched = await fetchCachedArrayBuffer(url, {
      versionTag,
      namespace,
      expectGzip: /\.gz(?:[?#]|$)/i.test(String(url || '')),
      awaitPersist: true,
    });
    const tDec0 = performance.now();
    const rawBuf = await gunzipArrayBuffer(fetched.buf);
    const decompMs = Math.round(performance.now() - tDec0);
    const meta = {
      url,
      cacheHit: fetched.cacheHit,
      bytes: fetched.bytes,
      fetchMs: fetched.fetchMs,
      decompMs,
      deduped: fetched.deduped,
      corruptEvicted: fetched.corruptEvicted,
    };
    if (kind === 'jkbk') {
      const decoded = decodeJKBK(rawBuf, ev.data.sharedBacking === true);
      const { transfer, entries } = decoded;
      self.postMessage({ reqId, ok: true, kind, data: entries, meta }, transfer);
    } else {
      self.postMessage({ reqId, ok: true, kind: 'raw', data: rawBuf, meta }, [rawBuf]);
    }
  } catch (err) {
    self.postMessage({ reqId, ok: false, error: err?.message || String(err) });
  }
};

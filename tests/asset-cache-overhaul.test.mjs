import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import { encodeJKBK, decodeJKBK } from '../src/core/jkbk-format.js';
import {
  bakePbrTexturesBytes,
  bakeSiteTrimBytes,
} from '../src/workers/derived-bake-core.js';
import { buildSurfAndHeight } from '../src/workers/surf-core.js';
import {
  fetchCachedArrayBuffer,
  pruneAssetCache,
  getAssetCacheStats,
  clearAssetCache,
} from '../src/core/asset-cache.js';

const ROOT = process.cwd();

test('JKBK v2 row-planar-delta encodes smaller and decodes bit-identically IN-PLACE (zero extra full-buffer copy)', () => {
  const w = 128, h = 64;
  // Synthetic smooth spatial field like JakSim AO/sdf/biome bakes
  const r8 = new Uint8Array(w * h);
  const rgba8 = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      r8[i] = (x * 2 + y * 3) & 255;
      rgba8[i * 4] = (x + y * 2) & 255;
      rgba8[i * 4 + 1] = (128 + ((x * 3 - y) & 63)) & 255;
      rgba8[i * 4 + 2] = (200 - (y & 127)) & 255;
      rgba8[i * 4 + 3] = 255;
    }
  }
  const f16 = new Uint16Array(32 * 32 * 4);
  for (let i = 0; i < f16.length; i++) f16[i] = (i * 137) & 0xffff;

  const entries = [
    { name: 'ao', w, h, format: 'r8', data: r8 },
    { name: 'albedo', w, h, format: 'rgba8', data: rgba8 },
    { name: 'hfield', w: 32, h: 32, format: 'rgba16f', data: f16 },
  ];

  const v1Buf = encodeJKBK(entries, { version: 1 });
  const v2Buf = encodeJKBK(entries, { version: 2 });

  const v1Gz = zlib.gzipSync(v1Buf, { level: 9 });
  const v2Gz = zlib.gzipSync(v2Buf, { level: 9 });
  assert.ok(v2Gz.byteLength < v1Gz.byteLength, `expected JKBK v2 gzip (${v2Gz.byteLength}) < v1 gzip (${v1Gz.byteLength})`);

  // Decode v2 with sharedBacking=true (zero-copy transfer contract)
  const copyV2 = v2Buf.buffer.slice(v2Buf.byteOffset, v2Buf.byteOffset + v2Buf.byteLength);
  const decV2 = decodeJKBK(copyV2, true);
  assert.equal(decV2.transfer.length, 1, 'sharedBacking decode MUST transfer exactly 1 ArrayBuffer (in-place decode)');
  assert.equal(decV2.transfer[0], copyV2, 'transferred buffer must be the exact input ArrayBuffer');
  assert.deepEqual(Array.from(decV2.entries.ao.data), Array.from(r8), 'r8 entry must match bit-for-bit');
  assert.deepEqual(Array.from(decV2.entries.albedo.data), Array.from(rgba8), 'rgba8 entry must match bit-for-bit');
  assert.deepEqual(Array.from(decV2.entries.hfield.data), Array.from(f16), 'f16 entry must match bit-for-bit');

  // Backwards compatibility with v1
  const copyV1 = v1Buf.buffer.slice(v1Buf.byteOffset, v1Buf.byteOffset + v1Buf.byteLength);
  const decV1 = decodeJKBK(copyV1, true);
  assert.deepEqual(Array.from(decV1.entries.ao.data), Array.from(r8));
  assert.deepEqual(Array.from(decV1.entries.albedo.data), Array.from(rgba8));
});

test('Zero-bandwidth derived PBR & Site-Trim kernels match compiled binaries bit-for-bit', () => {
  const pbrPath = path.join(ROOT, 'public/compiled/pbr-bakes.bin.gz');
  if (fs.existsSync(pbrPath)) {
    const expectedPbr = new Uint8Array(zlib.gunzipSync(fs.readFileSync(pbrPath)));
    const actualPbr = bakePbrTexturesBytes();
    assert.equal(actualPbr.byteLength, expectedPbr.byteLength, 'derived PBR byte length mismatch');
    assert.equal(Buffer.compare(Buffer.from(actualPbr), Buffer.from(expectedPbr)), 0, 'derived PBR must be bit-identical to pbr-bakes.bin.gz');
  }

  const trimPath = path.join(ROOT, 'public/compiled/site-trim.bin.gz');
  if (fs.existsSync(trimPath)) {
    const expectedTrim = new Uint8Array(zlib.gunzipSync(fs.readFileSync(trimPath)));
    const actualTrim = bakeSiteTrimBytes();
    assert.equal(actualTrim.byteLength, expectedTrim.byteLength, 'derived site-trim byte length mismatch');
    assert.equal(Buffer.compare(Buffer.from(actualTrim), Buffer.from(expectedTrim)), 0, 'derived site-trim must be bit-identical to site-trim.bin.gz');
  }
});

test('surf-core buildSurfAndHeight handles G2=3 -> HG=4 mapping cleanly without out-of-bounds indexing', () => {
  const res = buildSurfAndHeight({
    SX0: -120,
    SZ0: -120,
    SW: 240,
    SD: 240,
    G2: 3,
    bPts: new Float32Array([0, 0, 30, 0, 30, 30, 0, 30]),
    bOff: new Uint32Array([0]),
    bLen: new Uint16Array([4]),
    bTyp: new Uint8Array([1]),
    bIsVilla: new Uint8Array([0]),
    bCX: new Float32Array([15]),
    bCZ: new Float32Array([15]),
    bH: new Float32Array([42]),
    bCount: 1,
    lmPts: new Float32Array(0),
    lmOff: new Uint32Array(0),
    lmLen: new Uint16Array(0),
    lmH: new Float32Array(0),
    lmCount: 0,
    monas: null,
    linePts: new Float32Array(0),
    lineOff: new Uint32Array(0),
    lineLen: new Uint16Array(0),
    lineHW: new Float32Array(0),
    lineH: new Float32Array(0),
    lineCount: 0,
    tXY: new Float32Array([50, 50]),
    tRad: new Float32Array([6]),
    tH: new Float32Array([12]),
    tCount: 1,
  });
  assert.equal(res.HX, Math.ceil(240 / 4));
  assert.equal(res.HZ, Math.ceil(240 / 4));
  assert.equal(res.hData.byteLength, res.HX * res.HZ * 8);
  let maxH = 0;
  for (let i = 0; i < res.hData.length; i += 4) if (res.hData[i] > maxH) maxH = res.hData[i];
  assert.ok(maxH > 0, 'expected non-zero encoded height values from building footprint');
});

test('asset-cache.js: request coalescing, corrupt payload self-healing, quota resilience, and partial-deploy pruning', async () => {
  const store = new Map();
  let simulateQuotaError = false;
  let fetchCount = 0;
  const origCaches = globalThis.caches;
  const origFetch = globalThis.fetch;

  const mockCache = {
    async match(key) {
      const k = typeof key === 'string' ? key : key?.url;
      const val = store.get(k);
      if (!val) return undefined;
      const resp = {
        ok: true,
        headers: new Headers({ 'content-length': String(val.byteLength) }),
        clone() { return resp; },
        async arrayBuffer() { return val.slice(0); },
        async blob() { return { size: val.byteLength }; },
      };
      return resp;
    },
    async put(key, response) {
      if (simulateQuotaError) {
        const err = new Error('Storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      const buf = await response.arrayBuffer();
      store.set(key, buf);
    },
    async delete(key) { return store.delete(typeof key === 'string' ? key : key?.url); },
    async keys() { return [...store.keys()].map(url => ({ url })); },
  };

  globalThis.caches = {
    async open() { return mockCache; },
    async delete() { store.clear(); return true; },
  };

  const validGzPayload = zlib.gzipSync(Buffer.from('{"ok":true,"city":"jakarta"}'));

  globalThis.fetch = async (url) => {
    fetchCount++;
    await new Promise(r => setTimeout(r, 10));
    const mkResp = () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'application/octet-stream' }),
      clone() { return mkResp(); },
      async arrayBuffer() { return validGzPayload.buffer.slice(validGzPayload.byteOffset, validGzPayload.byteOffset + validGzPayload.byteLength); },
    });
    return mkResp();
  };

  try {
    // 1. Concurrent request coalescing: 4 simultaneous callers -> 1 network fetch
    const results = await Promise.all([
      fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world', awaitPersist: true }),
      fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world', awaitPersist: true }),
      fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world', awaitPersist: true }),
      fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world', awaitPersist: true }),
    ]);
    assert.equal(fetchCount, 1, `concurrent fetches must coalesce into 1 network request (got ${fetchCount})`);
    assert.equal(results.filter(r => r.deduped).length, 3, '3 of 4 callers should be coalesced');

    // 2. Subsequent call hits L3 Cache Storage with 0 network requests
    const hit = await fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world' });
    assert.equal(hit.cacheHit, true);
    assert.equal(fetchCount, 1);

    // 3. Corrupt / truncated cache payload auto-evicts and recovers from network
    const corruptedKey = [...store.keys()][0];
    store.set(corruptedKey, new Uint8Array([0x1f, 0x8b, 0x08]).buffer); // truncated gzip frame!
    const recovered = await fetchCachedArrayBuffer('/assets/static/compiled/world.aaa111.json.gz', { versionTag: 'aaa111', namespace: 'world', awaitPersist: true });
    assert.equal(recovered.cacheHit, false);
    assert.equal(recovered.corruptEvicted, true);
    assert.equal(fetchCount, 2);

    // 4. Partial deployment pruning: keep unchanged hash 'keep222', replace 'old111' -> only 'old111' evicted!
    store.set('http://localhost/assets/static/compiled/parcels.keep222.bin.gz?__jkn=world&__jkv=keep222', validGzPayload.buffer.slice(0));
    store.set('http://localhost/assets/static/compiled/core.old111.bin.gz?__jkn=world&__jkv=old111', validGzPayload.buffer.slice(0));
    const pruned = await pruneAssetCache(new Set(['keep222', 'aaa111']), 'world');
    assert.ok(pruned >= 1, 'old replaced version must be pruned');
    assert.ok([...store.keys()].some(k => k.includes('keep222')), 'unchanged asset hash MUST survive partial deploy prune');
    assert.ok(![...store.keys()].some(k => k.includes('old111')), 'replaced asset hash must be removed');

    const statsBeforeQuota = await getAssetCacheStats();
    assert.ok(statsBeforeQuota.cacheEntries >= 2, `expected >= 2 cached entries before quota eviction, got ${statsBeforeQuota.cacheEntries}`);
    assert.ok(statsBeforeQuota.totalBytes > 0, `expected positive cached byte size, got ${statsBeforeQuota.totalBytes}`);

    // 5. QuotaExceededError resilience: evicts LRU entries cleanly, never throws, returns valid buffer
    simulateQuotaError = true;
    const quotaRes = await fetchCachedArrayBuffer('/assets/static/compiled/world.bbb222.json.gz', { versionTag: 'bbb222', namespace: 'world', awaitPersist: true });
    assert.equal(quotaRes.bytes, validGzPayload.byteLength);

    await clearAssetCache();
    assert.equal(store.size, 0);
  } finally {
    globalThis.caches = origCaches;
    globalThis.fetch = origFetch;
  }
});

test('Built dist/ production artifacts enforce content-addressed manifest, pruned bloat, and zero Frame-1 preload leaks', () => {
  const manifestPath = path.join(ROOT, 'dist/asset-manifest.json');
  const distHtmlPath = path.join(ROOT, 'dist/index.html');
  if (!fs.existsSync(manifestPath) || !fs.existsSync(distHtmlPath)) return;

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.schemaVersion, 1);
  assert.ok(typeof manifest.manifestHash === 'string' && manifest.manifestHash.length >= 16);
  const keys = Object.keys(manifest.assets);
  assert.ok(keys.length >= 100, `expected >= 100 manifest entries, got ${keys.length}`);

  // Verify every manifest entry points to an existing hashed file under /assets/static/
  for (const [logical, entry] of Object.entries(manifest.assets)) {
    assert.ok(entry.url.startsWith('/assets/static/'), `manifest url must be content-addressed: ${logical} -> ${entry.url}`);
    assert.match(entry.sha256, /^[0-9a-f]{64}$/, `invalid sha256 for ${logical}`);
    const diskPath = path.join(ROOT, 'dist', entry.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `missing hashed file on disk for ${logical}: ${diskPath}`);
  }

  // Verify dead bloat is pruned from dist/
  assert.equal(fs.existsSync(path.join(ROOT, 'dist/data')), false, 'dist/data/ (35.5 MiB dead raw dumps) must not ship');
  assert.equal(fs.existsSync(path.join(ROOT, 'dist/site-audit')), false, 'dist/site-audit/ must not ship');
  assert.equal(fs.existsSync(path.join(ROOT, 'dist/logos/kemenko-ekon.png')), false, 'duplicate kemenko-ekon.png must not ship');
  assert.equal(fs.existsSync(path.join(ROOT, 'dist/compiled/surf-height.bin.gz')), false, 'unhashed compiled binary must not duplicate hashed /assets/static/');

  // Verify dist/index.html does NOT eagerly preload deferred regional or disaster chunks
  const html = fs.readFileSync(distHtmlPath, 'utf8');
  for (const forbidden of ['landmarks-south', 'landmarks-west', 'rapier', 'world-b', 'asset-diagnostics']) {
    assert.doesNotMatch(html, new RegExp(`modulepreload[^>]*\\/assets\\/${forbidden}-|\\/assets\\/${forbidden}-[^>]*modulepreload`, 'i'),
      `dist/index.html MUST NOT modulepreload deferred chunk ${forbidden}`);
  }
});

test('compile-parcels.mjs hashes Map entries from buildOwnershipIndex (never Object.entries on Map)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/compile-parcels.mjs'), 'utf8');
  assert.doesNotMatch(src, /Object\.entries\(\s*_ownershipForHash\.(?:own|byId)\s*\)/,
    'Object.entries() on Map always returns [] and silently skips parcel recompilation');
  assert.match(src, /_ownershipForHash\.own\.entries\(\)/,
    'compile-parcels.mjs must iterate _ownershipForHash.own.entries()');
  assert.match(src, /_ownershipForHash\.byId\.entries\(\)/,
    'compile-parcels.mjs must iterate _ownershipForHash.byId.entries()');
});

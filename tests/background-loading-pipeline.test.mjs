import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createBackgroundLoadingPipeline,
  LOAD_STATE,
  BOOT_WORK_STAGES,
  TOTAL_BOOT_WORK_UNITS,
  CHECKPOINT_STORAGE_KEY,
} from '../src/core/background-loader.js';
import { fetchCachedArrayBuffer, pruneAssetCache, ASSET_CACHE_NAME } from '../src/core/asset-cache.js';

function createMockEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) { set = new Set(); listeners.set(type, set); }
      set.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, ev = {}) {
      const set = listeners.get(type);
      if (!set) return;
      for (const fn of [...set]) fn(ev);
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

test('BackgroundLoadingPipeline: yields in hidden tab without rAF and wakes stalled interactive rAF immediately on hide', async () => {
  const doc = { ...createMockEventTarget(), hidden: false, visibilityState: 'visible', wasDiscarded: false };
  const win = createMockEventTarget();
  const storage = createMemoryStorage();

  // Simulated rAF queue that NEVER fires once hidden (real Chrome/Safari behavior!)
  const rafQueue = [];
  let rafId = 1;
  const raf = (cb) => { const id = rafId++; rafQueue.push({ id, cb }); return id; };
  const cancelRaf = (id) => {
    const i = rafQueue.findIndex(x => x.id === id);
    if (i >= 0) rafQueue.splice(i, 1);
  };

  const pipeline = createBackgroundLoadingPipeline({
    document: doc,
    window: win,
    storage,
    raf,
    cancelRaf,
    isPointerBusy: () => true,
  });

  // 1) Start an interactive foreground yield (waits on rAF)
  let resolved = false;
  const p = pipeline.yieldTask({ interactive: true, preferRaf: true }).then(() => { resolved = true; });
  await Promise.resolve();
  assert.equal(resolved, false, 'should wait on rAF while foreground & interactive');
  assert.equal(rafQueue.length, 1, 'should have queued 1 rAF');

  // 2) User switches tab while mid-rAF -> MUST wake immediately and cancel pending rAF!
  doc.hidden = true;
  doc.visibilityState = 'hidden';
  doc.dispatch('visibilitychange');
  await p;
  assert.equal(resolved, true, 'must wake immediately on visibilitychange -> hidden');
  assert.equal(rafQueue.length, 0, 'canceled stale rAF on hide');

  // 3) Subsequent yields while hidden NEVER touch rAF and resolve swiftly!
  const t0 = performance.now();
  for (let i = 0; i < 15; i++) {
    await pipeline.yieldTask({ interactive: true, preferRaf: true });
  }
  const dt = performance.now() - t0;
  assert.equal(rafQueue.length, 0, 'hidden yields must never depend on requestAnimationFrame');
  assert.ok(dt < 200, `15 hidden cooperative yields should be fast (<200ms), got ${dt.toFixed(1)}ms`);

  const tel = pipeline.getTelemetry();
  assert.equal(tel.bgTransitions, 1);
  assert.equal(tel.bgYieldsCount, 15);
  assert.equal(tel.state, LOAD_STATE.LOADING_BG);

  pipeline.dispose();
  assert.equal(doc.listenerCount('visibilitychange'), 0, 'dispose must remove all document listeners');
  assert.equal(win.listenerCount('pagehide'), 0, 'dispose must remove all window listeners');
});

test('BackgroundLoadingPipeline: Page Lifecycle freeze pauses work without spinning and resume continues cleanly', async () => {
  const doc = { ...createMockEventTarget(), hidden: true, visibilityState: 'hidden', wasDiscarded: false };
  const win = createMockEventTarget();
  const storage = createMemoryStorage();
  const pipeline = createBackgroundLoadingPipeline({ document: doc, window: win, storage });

  doc.dispatch('freeze');
  assert.equal(pipeline.frozen, true);
  assert.equal(pipeline.state, LOAD_STATE.FROZEN);

  let resumed = false;
  const p = pipeline.yieldTask().then(() => { resumed = true; });
  await new Promise(r => setTimeout(r, 25));
  assert.equal(resumed, false, 'yieldTask must stay paused while tab is frozen');

  doc.dispatch('resume');
  await p;
  assert.equal(resumed, true, 'yieldTask must continue cleanly on resume');
  assert.equal(pipeline.frozen, false);

  const tel = pipeline.getTelemetry();
  assert.equal(tel.freezeCount, 1);
  assert.equal(tel.resumeCount, 1);
  pipeline.dispose();
});

test('BackgroundLoadingPipeline: GPU activation defers while hidden, supports mid-stage pause/resume, and never duplicates', async () => {
  const doc = { ...createMockEventTarget(), hidden: true, visibilityState: 'hidden', wasDiscarded: false };
  const win = createMockEventTarget();
  const storage = createMemoryStorage();
  const pipeline = createBackgroundLoadingPipeline({ document: doc, window: win, storage });

  let calls = 0;
  let stepCompleted = 0;
  const gpuFn = async () => {
    calls++;
    if (calls === 1) {
      // Simulate user switching away mid-shader-compile on first foreground visit
      stepCompleted = 1;
      return 'paused_hidden';
    }
    stepCompleted = 2;
    return 'activated';
  };

  // Registered while tab is hidden -> MUST defer immediately, zero GPU calls!
  const reg = pipeline.registerGpuActivation(gpuFn);
  assert.equal(reg.deferred, true);
  assert.equal(calls, 0);
  assert.equal(pipeline.state, LOAD_STATE.AWAITING_GPU);
  assert.equal(pipeline.gpuDeferredWhileHidden, true);

  // Foreground visit #1 -> runs batch 1, pauses mid-compile
  doc.hidden = false;
  doc.visibilityState = 'visible';
  doc.dispatch('visibilitychange');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls, 1);
  assert.equal(stepCompleted, 1);
  assert.equal(pipeline.gpuActivated, false);

  // Switch away again then back -> resumes batch 2 and completes ONCE
  doc.hidden = true;
  doc.visibilityState = 'hidden';
  doc.dispatch('visibilitychange');
  doc.hidden = false;
  doc.visibilityState = 'visible';
  doc.dispatch('visibilitychange');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls, 2);
  assert.equal(stepCompleted, 2);
  assert.equal(pipeline.gpuActivated, true);
  assert.equal(pipeline.state, LOAD_STATE.READY);

  // Further FG/BG cycles must NEVER re-run GPU activation!
  doc.hidden = true; doc.dispatch('visibilitychange');
  doc.hidden = false; doc.dispatch('visibilitychange');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(calls, 2, 'GPU activation must be strictly single-flight once activated');

  pipeline.dispose();
});

test('BackgroundLoadingPipeline: truthful strictly-monotonic work-unit progress & resumable discard checkpoints', () => {
  const doc = { ...createMockEventTarget(), hidden: true, visibilityState: 'hidden', wasDiscarded: true };
  const win = createMockEventTarget();
  const storage = createMemoryStorage();
  storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify({ v: 1, reason: 'freeze', progress: 0.64, completedStages: ['osm_fetch_decode'] }));

  const seen = [];
  const pipeline = createBackgroundLoadingPipeline({
    document: doc,
    window: win,
    storage,
    onProgress: (label, p) => seen.push([label, p]),
  });

  assert.equal(TOTAL_BOOT_WORK_UNITS, 1000, 'boot stage weights must sum to 1000 work units');

  let prevP = 0;
  for (const st of BOOT_WORK_STAGES) {
    pipeline.beginStage(st.id);
    // Simulate legacy backwards progress call (like old 52% -> 50% bug)
    pipeline.reportLegacyProgress('legacy-step', 0.10);
    pipeline.updateStage(st.id, 0.5);
    pipeline.completeStage(st.id);
    assert.ok(pipeline.progress >= prevP, `progress must be strictly monotonic (${pipeline.progress} < ${prevP})`);
    prevP = pipeline.progress;
  }
  assert.equal(pipeline.progress, 1, 'completing all work stages reaches exactly 1.0');
  for (let i = 1; i < seen.length; i++) {
    assert.ok(seen[i][1] >= seen[i - 1][1], `emitted progress dropped backwards at #${i}: ${seen[i - 1][1]} -> ${seen[i][1]}`);
  }

  const tel = pipeline.getTelemetry();
  assert.equal(tel.wasDiscarded, true);
  assert.equal(tel.resumedFromCheckpoint, true);
  assert.equal(tel.prevCheckpointProgress, 0.64);
  assert.equal(tel.bgCompletedStages, BOOT_WORK_STAGES.length);

  // Stale epoch fencing
  const ep1 = pipeline.epoch;
  assert.equal(pipeline.isStale(ep1), false);
  const ep2 = pipeline.bumpEpoch('reload');
  assert.equal(pipeline.isStale(ep1), true);
  assert.equal(pipeline.isStale(ep2), false);

  pipeline.dispose();
});

test('asset-cache: persistent Cache API hit/miss, in-flight dedup, and versioned cache pruning', async () => {
  const store = new Map();
  let fetchCalls = 0;
  const origFetch = globalThis.fetch;
  const origCaches = globalThis.caches;

  const mockCache = {
    async match(key) {
      const entry = store.get(key);
      if (!entry) return undefined;
      return { ok: true, arrayBuffer: async () => entry.slice(0) };
    },
    async put(key, res) {
      const ab = await res.arrayBuffer();
      store.set(key, ab.slice(0));
    },
    async keys() {
      return [...store.keys()].map(url => ({ url }));
    },
    async delete(req) {
      return store.delete(req.url);
    },
  };

  globalThis.caches = {
    async open(name) {
      assert.equal(name, ASSET_CACHE_NAME);
      return mockCache;
    },
  };
  globalThis.fetch = async (url) => {
    fetchCalls++;
    await new Promise(r => setTimeout(r, 15));
    const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
    return {
      ok: true,
      status: 200,
      clone() { return { arrayBuffer: async () => payload.slice(0) }; },
      async arrayBuffer() { return payload.slice(0); },
    };
  };

  try {
    // 1) Concurrent cold fetch -> deduplicated to 1 network fetch!
    const [a, b] = await Promise.all([
      fetchCachedArrayBuffer('https://jaksim.local/compiled/pbr-bakes.bin.gz', { versionTag: 'v10' }),
      fetchCachedArrayBuffer('https://jaksim.local/compiled/pbr-bakes.bin.gz', { versionTag: 'v10' }),
    ]);
    assert.equal(fetchCalls, 1, 'concurrent identical fetches must deduplicate to 1 network request');
    assert.equal(a.cacheHit, false);
    assert.equal(b.deduped, true);
    assert.notEqual(a.buf, b.buf, 'deduped callers must receive distinct detachable ArrayBuffers');

    // Allow async cache.put microtask to settle
    await new Promise(r => setTimeout(r, 10));

    // 2) Warm fetch -> persistent cache HIT, 0 additional network fetches!
    const c = await fetchCachedArrayBuffer('https://jaksim.local/compiled/pbr-bakes.bin.gz', { versionTag: 'v10' });
    assert.equal(c.cacheHit, true, 'warm fetch must hit persistent Cache Storage');
    assert.equal(fetchCalls, 1, 'warm fetch must not hit network');

    // 3) Prune stale version entries scoped by namespace: must evict stale prebaked v9 while preserving prebaked v10 AND parcels v2!
    store.set('https://jaksim.local/compiled/pbr-bakes.bin.gz?__jkn=prebaked&__jkv=v9', new ArrayBuffer(4));
    store.set('https://jaksim.local/compiled/parcels.bin.gz?__jkn=parcels&__jkv=v2', new ArrayBuffer(4));
    const removed = await pruneAssetCache('v10', 'prebaked');
    assert.equal(removed, 1, 'must prune ONLY stale prebaked v9 while preserving parcels namespace');
    assert.equal(store.has('https://jaksim.local/compiled/parcels.bin.gz?__jkn=parcels&__jkv=v2'), true, 'parcels entry must survive prebaked prune');
  } finally {
    globalThis.fetch = origFetch;
    globalThis.caches = origCaches;
  }
});

test('Architecture invariants: zero rAF boot deadlocks, zero fake LMAP creep, worker parcel decode, full lifecycle hooks', () => {
  const root = process.cwd();
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

  const fl = read('src/loop/frame-loop.js');
  assert.doesNotMatch(fl, /await new Promise\(r => requestAnimationFrame\(r\)\)/, 'frame-loop must never deadlock boot on raw rAF');
  assert.match(fl, /registerGpuActivation/, 'frame-loop must register foreground GPU activation via BackgroundLoadingPipeline');
  assert.match(fl, /addEventListener\('freeze'/, 'frame-loop must pause on Page Lifecycle freeze');
  assert.match(fl, /addEventListener\('resume'/, 'frame-loop must resume on Page Lifecycle resume');

  const osm = read('src/data/osm-runtime.js');
  assert.doesNotMatch(osm, /LMAP\.d\s*\+=\s*0\.0006/, 'LMAP must not fabricate frame-driven progress creep');
  assert.match(osm, /t:\s*'pause'/, 'LMAP OffscreenCanvas sweep worker must pause when tab is hidden');

  const mainSrc = read('src/main.js');
  assert.match(mainSrc, /createBackgroundLoadingPipeline/, 'main.js must wire BackgroundLoadingPipeline');
  assert.match(mainSrc, /loadParcelAssets\([^)]*tileDecodePool/, 'main.js must offload parcel decoding to bounded tileDecodePool workers');
  assert.doesNotMatch(mainSrc, /new Promise\(r => setTimeout\(r, 0\)\)/, 'main.js must not use 1Hz-throttled setTimeout(0) for Stage-1 slices');

  const audioSrc = read('src/audio/audio-engine.js');
  assert.match(audioSrc, /addEventListener\('freeze'/, 'audio-engine must suspend cleanly on freeze (no audio keep-alive hacks)');
});

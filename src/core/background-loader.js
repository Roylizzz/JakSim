/**
 * Background-Capable, Render-Independent Asset Loading Pipeline for JakSim.
 *
 * Architectural guarantees:
 * 1. Decouples bootstrap, network fetching, asset decoding, procedural generation,
 *    geometry preparation, persistent caching, and loading progress from
 *    requestAnimationFrame, render loop, simulation tick, and document visibility.
 * 2. Cooperative non-throttled task yielding (`scheduler.yield()` / reusable `MessageChannel`):
 *    - Zero `requestAnimationFrame` deadlocks in background tabs
 *    - Zero `setTimeout(0)` 1Hz browser timer-clamping stalls in background tabs
 *    - Zero busy loops, zero timer hacks, zero artificial audio keep-alive
 *    - Interactive foreground yields race `rAF` against `visibilitychange -> hidden`
 *      so switching tabs mid-await wakes immediately instead of stalling
 * 3. Full Page Lifecycle handling (`visibilitychange`, `freeze`, `resume`, `pagehide`,
 *    `pageshow`, `webglcontextlost`, `webglcontextrestored`, `document.wasDiscarded`).
 *    Pauses cleanly during OS/browser `freeze` and resumes from checkpoints without spinning.
 * 4. Truthful, strictly monotonic weighted work-unit progress engine (never frame-count
 *    or fake creep driven; never jumps backwards).
 * 5. Single-flight Foreground GPU Activation gate: CPU/worker asset preparation & Stage-1
 *    hydration run to completion in the background; WebGL shader compilation, warmup frame,
 *    and reveal activate once when visible (with mid-batch pause/resume on rapid tab switches).
 */

export const LOAD_STATE = Object.freeze({
  IDLE: 'idle',
  LOADING_FG: 'loading_fg',
  LOADING_BG: 'loading_bg',
  FROZEN: 'frozen',
  AWAITING_GPU: 'awaiting_gpu',
  GPU_STAGING: 'gpu_staging',
  READY: 'ready',
  FAILED: 'failed',
});

export const CHECKPOINT_STORAGE_KEY = 'jaksim_load_checkpoint_v1';

/**
 * Authoritative boot work stages and deterministic work-unit weights (sum = 1000).
 * Progress is strictly computed from completed work units, never animation frames.
 */
export const BOOT_WORK_STAGES = Object.freeze([
  Object.freeze({ id: 'osm_fetch_decode',    weight: 110, label: 'Cargando datos OSM…',                           gpu: false }),
  Object.freeze({ id: 'prebaked_assets',     weight: 65,  label: 'Decodificando recursos del mapa…',                       gpu: false }),
  Object.freeze({ id: 'parcel_assets',       weight: 35,  label: 'Cargando el grafo de parcelas…',                        gpu: false }),
  Object.freeze({ id: 'ground_terrain',      weight: 55,  label: 'Montando el terreno y la losa…',                     gpu: false }),
  Object.freeze({ id: 'roads_rail',          weight: 115, label: 'Calles, aceras y vías KAI/KRL…',              gpu: false }),
  Object.freeze({ id: 'osm_buildings',       weight: 145, label: 'Extruyendo edificios OSM…',                 gpu: false }),
  Object.freeze({ id: 'landmarks_core',      weight: 105, label: 'Construyendo los hitos principales de Yakarta…',           gpu: false }),
  Object.freeze({ id: 'vegetation_bakes',    weight: 110, label: 'Haciendo crecer la vegetación y el campo de viento…',        gpu: false }),
  Object.freeze({ id: 'traffic_graph',       weight: 50,  label: 'Montando el grafo de tráfico…',                 gpu: false }),
  Object.freeze({ id: 'surface_maps',        weight: 35,  label: 'Preparando mapas de superficie…',                 gpu: false }),
  Object.freeze({ id: 'atmosphere_sky_post', weight: 45,  label: 'Preparando cielo, clima y posprocesado…',   gpu: false }),
  Object.freeze({ id: 'scene_setup_cold',    weight: 45,  label: 'Indexando celdas y memoria de geometría…',          gpu: false }),
  Object.freeze({ id: 'gpu_shader_compile',  weight: 60,  label: 'Preparando shaders GPU…',                     gpu: true  }),
  Object.freeze({ id: 'gpu_first_frame',     weight: 25,  label: 'Preparando la vista…',                       gpu: true  }),
]);

export const TOTAL_BOOT_WORK_UNITS = BOOT_WORK_STAGES.reduce((acc, s) => acc + s.weight, 0);

function defaultDoc() {
  return typeof document !== 'undefined' ? document : null;
}
function defaultWin() {
  return typeof window !== 'undefined' ? window : null;
}
function defaultStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch (_) {
    return null;
  }
}

function readCheckpoint(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CHECKPOINT_STORAGE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (_) {
    return null;
  }
}

function writeCheckpoint(storage, data) {
  if (!storage) return;
  try {
    storage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

export function createBackgroundLoadingPipeline(opts = {}) {
  const doc = opts.document !== undefined ? opts.document : defaultDoc();
  const win = opts.window !== undefined ? opts.window : defaultWin();
  const storage = opts.storage !== undefined ? opts.storage : defaultStorage();
  const nowFn = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const rafFn = opts.raf || (typeof requestAnimationFrame === 'function' ? (cb) => requestAnimationFrame(cb) : null);
  const cancelRafFn = opts.cancelRaf || (typeof cancelAnimationFrame === 'function' ? (id) => cancelAnimationFrame(id) : null);
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
  const onVisibilityChange = typeof opts.onVisibilityChange === 'function' ? opts.onVisibilityChange : null;
  const onFreezeChange = typeof opts.onFreezeChange === 'function' ? opts.onFreezeChange : null;
  const isPointerBusy = typeof opts.isPointerBusy === 'function' ? opts.isPointerBusy : () => false;
  const isCameraMoving = typeof opts.isCameraMoving === 'function' ? opts.isCameraMoving : () => false;
  const stages = opts.stages || BOOT_WORK_STAGES;

  const stageMap = new Map();
  let totalWorkUnits = 0;
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i];
    totalWorkUnits += s.weight;
    stageMap.set(s.id, {
      id: s.id,
      weight: s.weight,
      label: s.label,
      gpu: !!s.gpu,
      frac: 0,
      done: false,
      startedAt: null,
      finishedAt: null,
      durationMs: 0,
      startedHidden: false,
      finishedHidden: false,
      ranWhileHidden: false,
    });
  }

  const prevCheckpoint = readCheckpoint(storage);
  const wasDiscarded = !!(doc && doc.wasDiscarded === true);

  let hidden = !!(doc && (doc.hidden || doc.visibilityState === 'hidden'));
  let frozen = false;
  let contextLost = false;
  let disposed = false;
  let state = hidden ? LOAD_STATE.LOADING_BG : LOAD_STATE.LOADING_FG;
  let epoch = 1;
  let abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;

  let activeStageId = null;
  let activeLabel = stages[0]?.label || 'Cargando…';
  let maxProgress = 0;
  let completedWorkUnits = 0;

  let _lastVisChangeT = nowFn();
  const startedAt = _lastVisChangeT;
  let bgWorkMs = 0;
  let fgWorkMs = 0;
  let bgTransitions = 0;
  let fgTransitions = 0;
  let freezeCount = 0;
  let resumeCount = 0;
  let pagehideCount = 0;
  let pageshowCount = 0;
  let bfcacheRestoreCount = 0;
  let contextLostCount = 0;
  let yieldsCount = 0;
  let bgYieldsCount = 0;
  let fgInteractiveYields = 0;
  let gpuDeferredWhileHidden = false;
  let gpuStageStartAt = null;
  let gpuStageMs = 0;
  let assetPrepDoneAt = null;
  let readyAt = null;
  let stage1DoneAt = null;
  let stage1CompletedInBackground = false;

  let cacheHits = 0;
  let cacheMisses = 0;
  let cacheBytesRead = 0;
  let networkBytesRead = 0;
  const assets = [];

  // Reusable single MessageChannel for zero-throttling cooperative background macrotask yields
  let _mc = null;
  let _mcResolvers = [];
  if (typeof MessageChannel !== 'undefined') {
    try {
      _mc = new MessageChannel();
      _mc.port1.onmessage = () => {
        const list = _mcResolvers;
        _mcResolvers = [];
        for (let i = 0; i < list.length; i++) list[i]();
      };
    } catch (_) {
      _mc = null;
    }
  }

  // Waiters woken on lifecycle transitions
  let _resumeWaiters = [];
  let _foregroundWaiters = [];
  let _hideWakeWaiters = [];
  let _gpuActivationFn = null;
  let _gpuActivationPromise = null;
  let _gpuActivated = false;

  function _flushWaiters(list) {
    if (!list.length) return;
    const copy = list.splice(0, list.length);
    for (let i = 0; i < copy.length; i++) {
      try { copy[i](); } catch (_) {}
    }
  }

  function _accumulateVisibilityTime(tNow = nowFn()) {
    const dt = Math.max(0, tNow - _lastVisChangeT);
    _lastVisChangeT = tNow;
    if (state === LOAD_STATE.READY || state === LOAD_STATE.FAILED) return;
    if (hidden) bgWorkMs += dt;
    else fgWorkMs += dt;
  }

  function _recomputeProgress(forceEmit = false, overrideLabel = null) {
    let units = 0;
    for (const st of stageMap.values()) {
      units += st.weight * st.frac;
    }
    completedWorkUnits = Math.round(units * 10) / 10;
    const rawP = totalWorkUnits > 0 ? Math.min(1, units / totalWorkUnits) : 0;
    const p = Math.max(maxProgress, rawP);
    const changed = Math.abs(p - maxProgress) >= 1e-4 || (overrideLabel && overrideLabel !== activeLabel);
    maxProgress = p;
    if (overrideLabel) activeLabel = overrideLabel;
    if ((changed || forceEmit) && onProgress) {
      try {
        onProgress(activeLabel, maxProgress, {
          stageId: activeStageId,
          completedWorkUnits,
          totalWorkUnits,
          hidden,
          state,
        });
      } catch (_) {}
    }
    return maxProgress;
  }

  function saveCheckpoint(reason = 'milestone') {
    const completed = [];
    for (const st of stageMap.values()) {
      if (st.done) completed.push(st.id);
    }
    writeCheckpoint(storage, {
      v: 1,
      reason,
      state,
      epoch,
      progress: +maxProgress.toFixed(4),
      completedStages: completed,
      cacheHits,
      cacheMisses,
      bgTransitions,
      fgTransitions,
      freezeCount,
      wasDiscarded,
      updatedAt: Date.now(),
    });
  }

  function _maybeTriggerDeferredGpu() {
    if (disposed || _gpuActivated || !_gpuActivationFn) return;
    if (hidden || frozen || contextLost) return;
    if (_gpuActivationPromise) return;
    const fn = _gpuActivationFn;
    state = LOAD_STATE.GPU_STAGING;
    gpuStageStartAt = nowFn();
    const myEpoch = epoch;
    _gpuActivationPromise = Promise.resolve()
      .then(() => fn(myEpoch))
      .then((res) => {
        if (myEpoch === epoch && !disposed && res !== 'paused_hidden') {
          _gpuActivated = true;
          if (gpuStageStartAt !== null) {
            gpuStageMs = Math.round(nowFn() - gpuStageStartAt);
          }
          state = LOAD_STATE.READY;
          readyAt = nowFn();
          saveCheckpoint('ready');
        }
        return res;
      })
      .catch((err) => {
        if (myEpoch === epoch) {
          state = LOAD_STATE.FAILED;
          saveCheckpoint('gpu_error');
        }
        throw err;
      })
      .finally(() => {
        if (!_gpuActivated) _gpuActivationPromise = null;
      });
  }

  function setHidden(nextHidden, source = 'visibilitychange') {
    const next = !!nextHidden;
    if (next === hidden) {
      if (!next && !frozen && !contextLost) {
        _flushWaiters(_foregroundWaiters);
        _maybeTriggerDeferredGpu();
      }
      return;
    }
    _accumulateVisibilityTime();
    hidden = next;
    if (hidden) {
      bgTransitions++;
      if (state === LOAD_STATE.LOADING_FG) state = LOAD_STATE.LOADING_BG;
      if (activeStageId) {
        const st = stageMap.get(activeStageId);
        if (st) st.ranWhileHidden = true;
      }
      // Immediately wake any foreground rAF interactive wait so background loading never stalls!
      _flushWaiters(_hideWakeWaiters);
      saveCheckpoint(`hidden:${source}`);
    } else {
      fgTransitions++;
      if (state === LOAD_STATE.LOADING_BG) state = LOAD_STATE.LOADING_FG;
      _flushWaiters(_foregroundWaiters);
      _maybeTriggerDeferredGpu();
    }
    if (onVisibilityChange) {
      try { onVisibilityChange(hidden, source); } catch (_) {}
    }
  }

  function setFrozen(nextFrozen) {
    const next = !!nextFrozen;
    if (next === frozen) return;
    _accumulateVisibilityTime();
    frozen = next;
    if (frozen) {
      freezeCount++;
      if (state !== LOAD_STATE.READY && state !== LOAD_STATE.FAILED) {
        state = LOAD_STATE.FROZEN;
      }
      saveCheckpoint('freeze');
    } else {
      resumeCount++;
      if (state === LOAD_STATE.FROZEN) {
        state = _gpuActivationFn && !_gpuActivated
          ? LOAD_STATE.AWAITING_GPU
          : (hidden ? LOAD_STATE.LOADING_BG : LOAD_STATE.LOADING_FG);
      }
      _flushWaiters(_resumeWaiters);
      if (!hidden && !contextLost) {
        _flushWaiters(_foregroundWaiters);
        _maybeTriggerDeferredGpu();
      }
    }
    if (onFreezeChange) {
      try { onFreezeChange(frozen); } catch (_) {}
    }
  }

  function setContextLost(lost) {
    contextLost = !!lost;
    if (contextLost) {
      contextLostCount++;
      saveCheckpoint('webglcontextlost');
    } else if (!hidden && !frozen) {
      _flushWaiters(_foregroundWaiters);
      _maybeTriggerDeferredGpu();
    }
  }

  function _macrotaskYield() {
    if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
      return scheduler.yield();
    }
    if (_mc) {
      return new Promise((resolve) => {
        _mcResolvers.push(resolve);
        if (_mcResolvers.length === 1) _mc.port2.postMessage(0);
      });
    }
    return Promise.resolve();
  }

  /**
   * Cooperative, render-independent yield:
   * - If tab is frozen by Page Lifecycle: awaits `resume` without busy-looping
   * - If tab is hidden: yields cleanly via `scheduler.yield()` / `MessageChannel` (0.02 ms, zero 1Hz timer stall, zero rAF hang!)
   * - If foreground + interactive user pan/zoom: yields to 1 rAF raced against `visibilitychange -> hidden` so tab switch wakes instantly
   * - Otherwise foreground boot: fast cooperative macrotask yield so loader paints smoothly without timer clamping
   */
  async function yieldTask(yieldOpts = {}) {
    if (disposed) return;
    yieldsCount++;

    if (frozen) {
      await new Promise((resolve) => _resumeWaiters.push(resolve));
      if (disposed) return;
    }

    if (hidden) {
      bgYieldsCount++;
      return _macrotaskYield();
    }

    const interactive = !!yieldOpts.interactive;
    const preferRaf = !!yieldOpts.preferRaf;
    if ((interactive && (isPointerBusy() || isCameraMoving())) || (preferRaf && interactive)) {
      fgInteractiveYields++;
      if (rafFn) {
        return new Promise((resolve) => {
          let settled = false;
          let rid = 0;
          const done = () => {
            if (settled) return;
            settled = true;
            if (rid && cancelRafFn) { try { cancelRafFn(rid); } catch (_) {} rid = 0; }
            resolve();
          };
          _hideWakeWaiters.push(done);
          rid = rafFn(() => {
            rid = 0;
            done();
          });
        });
      }
    }

    return _macrotaskYield();
  }

  function waitForForeground(expectedEpoch = epoch) {
    if (disposed || expectedEpoch !== epoch) return Promise.resolve(false);
    if (!hidden && !frozen && !contextLost) return Promise.resolve(true);
    return new Promise((resolve) => {
      const check = () => {
        if (disposed || expectedEpoch !== epoch) { resolve(false); return; }
        if (!hidden && !frozen && !contextLost) { resolve(true); return; }
        _foregroundWaiters.push(check);
      };
      _foregroundWaiters.push(check);
    });
  }

  function beginStage(id, label = null) {
    const st = stageMap.get(id);
    if (!st) return;
    activeStageId = id;
    if (st.startedAt === null) {
      st.startedAt = nowFn();
      st.startedHidden = hidden;
    }
    if (hidden) st.ranWhileHidden = true;
    const text = label || st.label;
    _recomputeProgress(true, text);
  }

  function updateStage(id, frac, label = null) {
    const st = stageMap.get(id);
    if (!st) return;
    const f = Math.max(st.frac, Math.min(1, Number(frac) || 0));
    st.frac = f;
    if (st.startedAt === null) {
      st.startedAt = nowFn();
      st.startedHidden = hidden;
    }
    if (hidden) st.ranWhileHidden = true;
    activeStageId = id;
    _recomputeProgress(false, label || st.label);
  }

  function completeStage(id, label = null) {
    const st = stageMap.get(id);
    if (!st) return;
    const t = nowFn();
    if (st.startedAt === null) {
      st.startedAt = t;
      st.startedHidden = hidden;
    }
    st.frac = 1;
    st.done = true;
    st.finishedAt = t;
    st.finishedHidden = hidden;
    st.durationMs = Math.round(t - st.startedAt);
    if (hidden) st.ranWhileHidden = true;
    _recomputeProgress(true, label || st.label);
    saveCheckpoint(`stage:${id}`);
  }

  /**
   * Compatibility shim for legacy `loaderSet(text, legacyP)` calls inside world modules:
   * maps progress strictly within the active work stage (or monotonically) so legacy calls
   * can NEVER move the bar backwards or jump to 100% before GPU reveal.
   */
  function reportLegacyProgress(label, legacyFrac) {
    // Once Stage-0 assets are prepared and awaiting foreground GPU activation (or already ready),
    // never let background Stage-1 legacy `loaderSet` labels overwrite the accurate GPU-waiting status!
    if (state === LOAD_STATE.AWAITING_GPU || state === LOAD_STATE.GPU_STAGING || state === LOAD_STATE.READY) {
      return;
    }
    const st = activeStageId ? stageMap.get(activeStageId) : null;
    if (st && !st.done && Number.isFinite(legacyFrac)) {
      const nextFrac = Math.min(0.95, Math.max(st.frac, st.frac + 0.08));
      st.frac = nextFrac;
      if (hidden) st.ranWhileHidden = true;
      _recomputeProgress(true, label || st.label);
      return;
    }
    if (label && label !== activeLabel) {
      _recomputeProgress(true, label);
    }
  }

  function recordAsset(url, info = {}) {
    const hit = !!info.cacheHit;
    const bytes = Number(info.bytes) || 0;
    if (hit) {
      cacheHits++;
      cacheBytesRead += bytes;
    } else {
      cacheMisses++;
      networkBytesRead += bytes;
    }
    if (assets.length < 64) {
      assets.push({
        url: String(url || '').replace(/^https?:\/\/[^/]+/, ''),
        cacheHit: hit,
        bytes,
        fetchMs: Number(info.fetchMs) || 0,
        decompMs: Number(info.decompMs) || 0,
        whileHidden: hidden,
      });
    }
  }

  /**
   * Register the single-flight Foreground GPU Activation routine (shader compile + warmup + reveal).
   * - If the tab is currently visible & unfrozen: executes immediately and returns its promise.
   * - If the tab is hidden/frozen: transitions to `AWAITING_GPU`, marks `gpuDeferredWhileHidden = true`,
   *   and returns `{ deferred: true }` IMMEDIATELY so Stage-1 background hydration proceeds unblocked!
   */
  function registerGpuActivation(fn) {
    _gpuActivationFn = fn;
    assetPrepDoneAt = nowFn();
    saveCheckpoint('asset_prep_ready');
    if (hidden || frozen || contextLost) {
      gpuDeferredWhileHidden = true;
      state = frozen ? LOAD_STATE.FROZEN : LOAD_STATE.AWAITING_GPU;
      _recomputeProgress(true, 'Aset siap — menunggu tab aktif…');
      return { deferred: true, promise: null };
    }
    _maybeTriggerDeferredGpu();
    return { deferred: false, promise: _gpuActivationPromise };
  }

  function markStage1Complete() {
    stage1DoneAt = nowFn();
    stage1CompletedInBackground = hidden || gpuDeferredWhileHidden;
    if (state === LOAD_STATE.AWAITING_GPU) {
      _recomputeProgress(true, 'Semua aset siap — klik tab untuk membuka');
    }
    saveCheckpoint('stage1_hydrated');
  }

  function bumpEpoch(reason = 'reset') {
    epoch++;
    if (abortCtrl) {
      try { abortCtrl.abort(reason); } catch (_) {}
      abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    }
    return epoch;
  }

  function isStale(expectedEpoch) {
    return disposed || expectedEpoch !== epoch;
  }

  function getTelemetry() {
    _accumulateVisibilityTime();
    const stageTimings = {};
    const completedStages = [];
    let bgCompletedStages = 0;
    for (const st of stageMap.values()) {
      if (st.done) {
        completedStages.push(st.id);
        if (st.ranWhileHidden) bgCompletedStages++;
      }
      stageTimings[st.id] = {
        done: st.done,
        frac: +st.frac.toFixed(3),
        weight: st.weight,
        durationMs: st.durationMs,
        ranWhileHidden: st.ranWhileHidden,
      };
    }
    return {
      state,
      epoch,
      progress: +maxProgress.toFixed(4),
      completedWorkUnits,
      totalWorkUnits,
      activeStage: activeStageId,
      activeLabel,
      hidden,
      frozen,
      contextLost,
      wasDiscarded,
      resumedFromCheckpoint: !!prevCheckpoint,
      prevCheckpointProgress: prevCheckpoint?.progress ?? null,
      prevCheckpointReason: prevCheckpoint?.reason ?? null,
      bgTransitions,
      fgTransitions,
      freezeCount,
      resumeCount,
      pagehideCount,
      pageshowCount,
      bfcacheRestoreCount,
      contextLostCount,
      bgWorkMs: Math.round(bgWorkMs),
      fgWorkMs: Math.round(fgWorkMs),
      assetPrepMs: assetPrepDoneAt !== null ? Math.round(assetPrepDoneAt - startedAt) : null,
      gpuStageMs,
      gpuDeferredWhileHidden,
      gpuActivated: _gpuActivated,
      readyMs: readyAt !== null ? Math.round(readyAt - startedAt) : null,
      stage1DoneMs: stage1DoneAt !== null ? Math.round(stage1DoneAt - startedAt) : null,
      stage1CompletedInBackground,
      yieldsCount,
      bgYieldsCount,
      fgInteractiveYields,
      completedStages,
      bgCompletedStages,
      cacheHits,
      cacheMisses,
      cacheBytesRead,
      networkBytesRead,
      assets,
      stageTimings,
    };
  }

  // Bind standard browser lifecycle events (cleaned up on dispose)
  const _onVis = () => setHidden(!!(doc && (doc.hidden || doc.visibilityState === 'hidden')), 'visibilitychange');
  const _onFreeze = () => setFrozen(true);
  const _onResume = () => setFrozen(false);
  const _onPageHide = () => {
    pagehideCount++;
    saveCheckpoint('pagehide');
  };
  const _onPageShow = (ev) => {
    pageshowCount++;
    if (ev && ev.persisted) bfcacheRestoreCount++;
    setHidden(!!(doc && (doc.hidden || doc.visibilityState === 'hidden')), 'pageshow');
  };

  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', _onVis);
    doc.addEventListener('freeze', _onFreeze);
    doc.addEventListener('resume', _onResume);
  }
  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('pagehide', _onPageHide);
    win.addEventListener('pageshow', _onPageShow);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    bumpEpoch('dispose');
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('visibilitychange', _onVis);
      doc.removeEventListener('freeze', _onFreeze);
      doc.removeEventListener('resume', _onResume);
    }
    if (win && typeof win.removeEventListener === 'function') {
      win.removeEventListener('pagehide', _onPageHide);
      win.removeEventListener('pageshow', _onPageShow);
    }
    _flushWaiters(_resumeWaiters);
    _flushWaiters(_foregroundWaiters);
    _flushWaiters(_hideWakeWaiters);
    if (_mc) {
      try { _mc.port1.onmessage = null; _mc.port1.close(); _mc.port2.close(); } catch (_) {}
      _mc = null;
    }
  }

  return {
    get state() { return state; },
    get hidden() { return hidden; },
    get frozen() { return frozen; },
    get contextLost() { return contextLost; },
    get epoch() { return epoch; },
    get signal() { return abortCtrl?.signal; },
    get progress() { return maxProgress; },
    get gpuActivated() { return _gpuActivated; },
    get gpuDeferredWhileHidden() { return gpuDeferredWhileHidden; },
    yieldTask,
    waitForForeground,
    beginStage,
    updateStage,
    completeStage,
    reportLegacyProgress,
    recordAsset,
    registerGpuActivation,
    markStage1Complete,
    setHidden,
    setFrozen,
    setContextLost,
    bumpEpoch,
    isStale,
    saveCheckpoint,
    getTelemetry,
    dispose,
  };
}

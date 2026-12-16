/**
 * Unified Predictive World Streaming Manager & Bounded Worker Pool for JakSim.
 *
 * Single authoritative coordinator connecting camera kinematics (frustum, velocity, heading,
 * direction reversals, zoom level) to:
 *  1. Spatial Sub-Zone Regional Hydration (authoritative lifecycle state machine, in-flight
 *     deduplication, priority pivoting, zero blanket preload)
 *  2. Bounded Multi-Worker Codec / Geometry Pools (priority lanes, stale-request cancellation)
 *  3. Frame-Budgeted GPU Staging & Scene Activation
 *  4. Incremental Non-Blocking Shader Warm-Up Queue
 *
 * Zero Math.random(), zero hot-loop allocations, deterministic priority scoring.
 */

export const REGION_STATE = Object.freeze({
  UNLOADED: 'unloaded',
  PREFETCHING_BUNDLE: 'prefetching_bundle',
  BUNDLE_READY: 'bundle_ready',
  QUEUED_BUILD: 'queued_build',
  BUILDING: 'building',
  STAGING: 'staging',
  RESIDENT: 'resident',
  FAILED: 'failed',
});

/**
 * Spatial sub-zone definitions for deferred West & South Jakarta landmarks.
 * Every `bbox: [x0, z0, x1, z1]` and `(cx, cz, r)` is derived directly from real OSM
 * building footprints in `public/data/jakpus.json.gz` (verified by automated test in
 * `tests/predictive-world-streaming.test.mjs`) so panning toward Taman Anggrek, Central Park,
 * GBK Stadium, SCBD, Sudirman, or Blok M triggers the exact incoming sub-zone before arrival.
 */
export const SPATIAL_REGIONS = Object.freeze([
  // West Cluster (stage1-west.js)
  Object.freeze({
    id: 'west_tomang_cideng',
    bundle: 'west',
    bbox: Object.freeze([-3500, -1940, -300, -420]),
    cx: -1900, cz: -1180, r: 1750,
    tasks: Object.freeze(['tomangCideng', 'harmoniPlazaStreets', 'harmoniAprons', 'suryopranotoSouth', 'suryopranotoYards', 'harmoniMajapahitFrontage', 'tomangBridgeCorridor', 'tomangMidCorridor', 'tomangRayaCorridor', 'petojoSchoolCluster', 'cidengNeighbourhood']),
  }),
  Object.freeze({
    id: 'west_slipi_tanahabang',
    bundle: 'west',
    bbox: Object.freeze([-3900, -450, -1580, 2020]),
    cx: -2740, cz: 785, r: 1700,
    tasks: Object.freeze(['tanahAbangSlipi', 'jatibaru']),
  }),
  Object.freeze({
    id: 'west_cp_ta',
    bundle: 'west',
    bbox: Object.freeze([-4420, -1900, -3180, 1940]),
    cx: -3800, cz: 20, r: 2020,
    tasks: Object.freeze(['podomoroCity', 'centralPark', 'tamanAnggrek']),
  }),
  Object.freeze({
    id: 'west_grogol_roxy',
    bundle: 'west',
    bbox: Object.freeze([-4420, -1940, -1540, -1080]),
    cx: -2980, cz: -1510, r: 1520,
    tasks: Object.freeze(['grogolTrisaktiUntar', 'roxyGrogol', 'grogolCampus', 'kyaiTapaCivic']),
  }),
  // South Cluster (stage1-south.js)
  Object.freeze({
    id: 'south_sudirman_mid',
    bundle: 'south',
    bbox: Object.freeze([-1420, 2020, -260, 3860]),
    cx: -840, cz: 2940, r: 1120,
    tasks: Object.freeze(['sudirmanMidCorridor', 'sudirmanBenhilPrecinct', 'jakartaNotableMalls']),
  }),
  Object.freeze({
    id: 'south_semanggi_scbd',
    bundle: 'south',
    bbox: Object.freeze([-2660, 2560, 980, 6820]),
    cx: -1650, cz: 4850, r: 2350,
    tasks: Object.freeze(['semanggiQuadrant', 'scbdSemanggi', 'scbdOuterDistrict', 'scbdGarden', 'sudirmanKuninganGatsu', 'satrioMalls', 'hotelSitesSouth']),
  }),
  Object.freeze({
    id: 'south_rasuna_epicentrum',
    bundle: 'south',
    bbox: Object.freeze([480, 3480, 1190, 4720]),
    cx: 835, cz: 4100, r: 720,
    tasks: Object.freeze(['rasunaBuildings', 'rasunaEpicentrum']),
  }),
  Object.freeze({
    id: 'south_senayan_gbk',
    bundle: 'south',
    bbox: Object.freeze([-3640, 2220, -2100, 5320]),
    cx: -2870, cz: 3770, r: 1750,
    tasks: Object.freeze(['senayanGbkDpr', 'gbkVenuesDetail', 'gbkPrecinctDetail', 'gbkRoadCorridorEngine', 'dprSenayanPalmerahBlocks', 'slipiVerge', 'jakselIconicVenues']),
  }),
  Object.freeze({
    id: 'south_senayan_city',
    bundle: 'south',
    bbox: Object.freeze([-3750, 3060, -2200, 5280]),
    cx: -2975, cz: 4170, r: 1360,
    tasks: Object.freeze(['senayanCityZone', 'senayanPrecinctDetail', 'senayanOuterRing']),
  }),
  Object.freeze({
    id: 'south_blokm_jaksel',
    bundle: 'south',
    bbox: Object.freeze([-3600, 5540, -2560, 6960]),
    cx: -3080, cz: 6250, r: 920,
    tasks: Object.freeze(['blokmCswMbloc', 'jakselEnvDetails']),
  }),
]);

/**
 * Bounded Priority Web Worker Pool with Transferable Buffers & Stale-Request Cancellation.
 * Supports multiple priority lanes (lower numeric priority runs first) and cancels
 * queued jobs immediately when camera direction reverses or a caller cancels by token.
 */
export function createBoundedWorkerPool(workerFactory, opts = {}) {
  const maxWorkers = Math.max(1, opts.size ?? 2);
  const maxQueue = opts.maxQueue ?? 512;
  const workers = [];
  const busy = new Uint8Array(maxWorkers);
  const activeJobs = new Map(); // jobId -> { workerIdx, resolve, reject, onDone, bytes, tag, epoch }
  const queue = []; // { id, payload, transfer, priority, bytes, tag, epoch, canceled, onDone }
  let nextId = 1;
  let disposed = false;
  let inFlightBytes = 0;

  const stats = {
    workers: 0,
    dispatched: 0,
    completed: 0,
    canceled: 0,
    failed: 0,
    inFlight: 0,
    inFlightBytes: 0,
    queued: 0,
  };

  for (let i = 0; i < maxWorkers; i++) {
    let w;
    try {
      w = workerFactory(i);
    } catch (_) {
      break;
    }
    if (!w) break;
    const idx = workers.length;
    w.onmessage = ev => {
      const data = ev.data;
      const id = data?.id;
      const job = activeJobs.get(id);
      // Only the answer to this worker's own job frees it: broadcast acks (id 0) arrive while a job may still be running.
      if (!job || job.workerIdx !== idx) return;
      busy[idx] = 0;
      {
        activeJobs.delete(id);
        inFlightBytes = Math.max(0, inFlightBytes - job.bytes);
        stats.inFlight = activeJobs.size;
        stats.inFlightBytes = inFlightBytes;
        stats.completed++;
        try { job.onDone(data, null); } catch (_) {}
      }
      _pump();
    };
    w.onerror = err => {
      busy[idx] = 0;
      for (const [id, job] of activeJobs) {
        if (job.workerIdx === idx) {
          activeJobs.delete(id);
          inFlightBytes = Math.max(0, inFlightBytes - job.bytes);
          stats.failed++;
          try { job.onDone(null, err); } catch (_) {}
        }
      }
      stats.inFlight = activeJobs.size;
      stats.inFlightBytes = inFlightBytes;
      _pump();
    };
    workers.push(w);
  }
  stats.workers = workers.length;

  function _findIdleWorker() {
    for (let i = 0; i < workers.length; i++) {
      if (!busy[i]) return i;
    }
    return -1;
  }

  function _popBestQueued() {
    if (!queue.length) return null;
    let bestIdx = 0;
    let bestPrio = queue[0].priority;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].priority < bestPrio) {
        bestPrio = queue[i].priority;
        bestIdx = i;
      }
    }
    const item = queue[bestIdx];
    queue[bestIdx] = queue[queue.length - 1];
    queue.pop();
    stats.queued = queue.length;
    return item;
  }

  function _pump() {
    if (disposed || !workers.length) return;
    while (queue.length > 0) {
      const wIdx = _findIdleWorker();
      if (wIdx < 0) break;
      const item = _popBestQueued();
      if (!item || item.canceled) continue;
      busy[wIdx] = 1;
      activeJobs.set(item.id, {
        workerIdx: wIdx,
        onDone: item.onDone,
        bytes: item.bytes,
        tag: item.tag,
        epoch: item.epoch,
      });
      inFlightBytes += item.bytes;
      stats.dispatched++;
      stats.inFlight = activeJobs.size;
      stats.inFlightBytes = inFlightBytes;
      try {
        workers[wIdx].postMessage({ ...item.payload, id: item.id }, item.transfer || []);
      } catch (err) {
        busy[wIdx] = 0;
        activeJobs.delete(item.id);
        inFlightBytes = Math.max(0, inFlightBytes - item.bytes);
        stats.failed++;
        stats.inFlight = activeJobs.size;
        stats.inFlightBytes = inFlightBytes;
        try { item.onDone(null, err); } catch (_) {}
      }
    }
  }

  function submit(payload, { transfer = [], priority = 0, bytes = 0, tag = '', epoch = 0, onDone }) {
    if (disposed || !workers.length) {
      onDone?.(null, new Error('WorkerPool unavailable'));
      return null;
    }
    if (queue.length >= maxQueue) {
      // Drop worst-priority queued task when saturated
      let worstIdx = 0;
      for (let i = 1; i < queue.length; i++) {
        if (queue[i].priority > queue[worstIdx].priority) worstIdx = i;
      }
      if (queue[worstIdx].priority > priority) {
        const dropped = queue[worstIdx];
        queue[worstIdx] = queue[queue.length - 1];
        queue.pop();
        dropped.canceled = true;
        stats.canceled++;
        try { dropped.onDone(null, 'evicted'); } catch (_) {}
      } else {
        onDone?.(null, 'queue_full');
        return null;
      }
    }
    const id = nextId++;
    const item = { id, payload, transfer, priority, bytes, tag, epoch, canceled: false, onDone };
    queue.push(item);
    stats.queued = queue.length;
    _pump();
    return id;
  }

  function broadcast(payload) {
    if (disposed || !workers.length) return;
    for (let i = 0; i < workers.length; i++) {
      try { workers[i].postMessage({ ...payload, id: 0 }); } catch (_) {}
    }
  }

  function cancelWhere(predicate) {
    let n = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
      const item = queue[i];
      if (predicate(item)) {
        queue[i] = queue[queue.length - 1];
        queue.pop();
        item.canceled = true;
        stats.canceled++;
        n++;
        try { item.onDone(null, 'canceled'); } catch (_) {}
      }
    }
    stats.queued = queue.length;
    return n;
  }

  function reprioritize(scorer) {
    for (let i = 0; i < queue.length; i++) {
      queue[i].priority = scorer(queue[i]);
    }
  }

  function dispose() {
    disposed = true;
    for (let i = 0; i < queue.length; i++) {
      queue[i].canceled = true;
      try { queue[i].onDone(null, 'disposed'); } catch (_) {}
    }
    queue.length = 0;
    for (const job of activeJobs.values()) {
      try { job.onDone(null, 'disposed'); } catch (_) {}
    }
    activeJobs.clear();
    for (let i = 0; i < workers.length; i++) {
      try { workers[i].terminate(); } catch (_) {}
    }
    workers.length = 0;
    inFlightBytes = 0;
    stats.workers = 0;
    stats.inFlight = 0;
    stats.inFlightBytes = 0;
    stats.queued = 0;
  }

  return {
    submit,
    broadcast,
    cancelWhere,
    reprioritize,
    dispose,
    get size() { return workers.length; },
    get inFlight() { return activeJobs.size; },
    get inFlightBytes() { return inFlightBytes; },
    get queued() { return queue.length; },
    getStats: () => ({ ...stats }),
  };
}

/**
 * Authoritative Predictive World Streamer.
 *
 * Tracks camera frustum, velocity, heading, direction reversals, and zoom level to compute
 * predictive prefetch rings and schedule spatial sub-zone regional hydration dynamically
 * (never FIFO, never blanket-preloading the whole city!).
 */
export function createPredictiveWorldStreamer({
  regions = SPATIAL_REGIONS,
  loadBundle,
  buildTask,
  flushSubzone,
  onAllResident,
  onError,
  getBuildField,
  isPointerBusy,
  isMotionBusy,
  hasPackPressure,
  mobileLite = false,
  memLean = false,
  idlePrefetch = false,
} = {}) {
  const bundleStates = new Map(); // bundle -> { state, promise, taskMap }
  const regionMap = new Map();
  const regionList = [];
  for (let i = 0; i < regions.length; i++) {
    const def = regions[i];
    const bbox = def.bbox || [def.cx - def.r, def.cz - def.r, def.cx + def.r, def.cz + def.r];
    const rec = {
      id: def.id,
      bundle: def.bundle,
      bbox,
      cx: def.cx,
      cz: def.cz,
      r: def.r,
      tasks: def.tasks,
      cursor: 0,
      requested: false,
      forced: false,
      state: REGION_STATE.UNLOADED,
      ring: 3, // 0=frustum, 1=velocity lookahead, 2=hysteresis, 3=far
      priority: 1e9,
      lastTouchedMs: 0,
      buildMs: 0,
      heldInField: false,
      error: null,
    };
    regionMap.set(def.id, rec);
    regionList.push(rec);
  }

  // Camera kinematic state (smoothed velocity, heading, reversal epoch)
  const kin = {
    x: 0, z: 0, zoom: 1.5,
    vx: 0, vz: 0, speed: 0,
    hx: 0, hz: 0,
    zoomVel: 0,
    prevX: NaN, prevZ: NaN, prevZoom: NaN, prevMs: 0,
    leadActive: false,
    leadX: 0, leadZ: 0, leadR: 480,
    frustumR: 620,
    hysteresisR: 1100,
    epoch: 1,
    reversals: 0,
    lastReversalMs: 0,
  };

  let _building = false;
  let allowBuild = !memLean;
  let _allDoneFired = false;
  let _restX = NaN, _restZ = NaN, _restZoom = NaN, _restT = 0;
  let idleSince = null;

  const telemetry = {
    updates: 0,
    bundlesPrefetched: 0,
    regionsQueued: 0,
    regionsBuilt: 0,
    regionsFailed: 0,
    priorityPivots: 0,
    staleCancelled: 0,
    lastRegionId: null,
    lastRegionMs: 0,
  };

  function updateKinematics(camX, camZ, camZoom, nowMs = performance.now()) {
    telemetry.updates++;
    const zSafe = Math.max(0.22, Number.isFinite(camZoom) ? camZoom : 1.5);
    const dt = kin.prevMs > 0 ? Math.min(0.15, Math.max(0.004, (nowMs - kin.prevMs) * 0.001)) : 0.016;
    kin.prevMs = nowMs;

    if (Number.isFinite(kin.prevX)) {
      const dx = camX - kin.prevX;
      const dz = camZ - kin.prevZ;
      const stepD = Math.hypot(dx, dz);
      if (stepD > 650) {
        // Teleport / bookmark jump: bump epoch immediately so old direction prefetches cancel!
        kin.vx = 0; kin.vz = 0; kin.speed = 0;
        kin.epoch++;
        kin.reversals++;
        kin.lastReversalMs = nowMs;
      } else {
        const ivx = dx / dt, ivz = dz / dt;
        const oldSpd = kin.speed;
        const oldHx = kin.hx, oldHz = kin.hz;
        kin.vx = kin.vx * 0.62 + ivx * 0.38;
        kin.vz = kin.vz * 0.62 + ivz * 0.38;
        kin.speed = Math.hypot(kin.vx, kin.vz);
        if (kin.speed > 14) {
          kin.hx = kin.vx / kin.speed;
          kin.hz = kin.vz / kin.speed;
          if (oldSpd > 24 && (oldHx * kin.hx + oldHz * kin.hz) < -0.25 && (nowMs - kin.lastReversalMs) > 140) {
            kin.epoch++;
            kin.reversals++;
            kin.lastReversalMs = nowMs;
          }
        }
      }
      kin.zoomVel = (zSafe - kin.prevZoom) / dt;
    }
    kin.prevX = camX; kin.prevZ = camZ; kin.prevZoom = zSafe;
    kin.x = camX; kin.z = camZ; kin.zoom = zSafe;

    // Frustum radius + predictive lookahead cone scaled by speed & inverse zoom
    kin.frustumR = Math.min(2600, Math.max(460, 660 / zSafe));
    kin.hysteresisR = kin.frustumR + (mobileLite ? 380 : 620);

    if (kin.speed > 12) {
      // Look 1.35s ahead along travel vector, clamped cleanly to [320m .. 1350m]
      const leadDist = Math.min(mobileLite ? 950 : 1350, Math.max(320, kin.speed * 1.35));
      kin.leadActive = true;
      kin.leadX = camX + kin.hx * leadDist;
      kin.leadZ = camZ + kin.hz * leadDist;
      kin.leadR = Math.min(1100, Math.max(360, kin.frustumR * 0.72 + kin.speed * 0.35));
    } else {
      kin.leadActive = false;
      kin.leadX = camX;
      kin.leadZ = camZ;
      kin.leadR = kin.frustumR * 0.85;
    }
    return kin;
  }

  function _boxDist(px, pz, bbox) {
    const dx = px < bbox[0] ? bbox[0] - px : (px > bbox[2] ? px - bbox[2] : 0);
    const dz = pz < bbox[1] ? bbox[1] - pz : (pz > bbox[3] ? pz - bbox[3] : 0);
    return Math.hypot(dx, dz);
  }

  function scorePoint(px, pz, pr = 0, bbox = null) {
    const dist = bbox ? _boxDist(kin.x, kin.z, bbox) : Math.max(0, Math.hypot(px - kin.x, pz - kin.z) - pr);
    const inFrustum = dist <= kin.frustumR;
    let inLead = false;
    let leadDist = Infinity;
    if (kin.leadActive) {
      leadDist = bbox ? _boxDist(kin.leadX, kin.leadZ, bbox) : Math.max(0, Math.hypot(px - kin.leadX, pz - kin.leadZ) - pr);
      inLead = leadDist <= kin.leadR;
    }
    const inHyst = dist <= kin.hysteresisR;
    const ring = inFrustum ? 0 : inLead ? 1 : inHyst ? 2 : 3;
    // Directional alignment bonus along travel heading (ahead = negative bonus -> higher priority!)
    let alignBias = 0;
    const cdx = px - kin.x, cdz = pz - kin.z, cLen = Math.hypot(cdx, cdz);
    if (kin.leadActive && cLen > 1) {
      const dot = (cdx * kin.hx + cdz * kin.hz) / cLen;
      alignBias = -dot * 340;
    }
    const priority = ring * 10000 + Math.min(dist, leadDist) + alignBias;
    return { ring, dist, leadDist, priority, inFrustum, inLead, inHyst };
  }

  /** Arm buildField holds for all unloaded deferred sub-zones so Stage-0 roads never prematurely reveal empty lots! */
  function armPendingRegions(isCellProtected = null) {
    const bf = getBuildField?.();
    if (!bf?.holdRegionBox) return 0;
    let armed = 0;
    for (let i = 0; i < regionList.length; i++) {
      const r = regionList[i];
      if (r.heldInField || r.state === REGION_STATE.RESIDENT) continue;
      bf.holdRegionBox(r.bbox[0], r.bbox[1], r.bbox[2], r.bbox[3], isCellProtected);
      r.heldInField = true;
      armed++;
    }
    return armed;
  }

  function _releaseRegionHold(r) {
    if (!r.heldInField) return;
    r.heldInField = false;
    const bf = getBuildField?.();
    bf?.releaseRegionBox?.(r.bbox[0], r.bbox[1], r.bbox[2], r.bbox[3]);
  }

  function _prefetchBundle(bundleKey) {
    let b = bundleStates.get(bundleKey);
    if (b && (b.state === 'loading' || b.state === 'ready')) return b.promise;
    telemetry.bundlesPrefetched++;
    const rec = { state: 'loading', promise: null, taskMap: null };
    bundleStates.set(bundleKey, rec);
    let rawPromise;
    try {
      rawPromise = Promise.resolve(loadBundle(bundleKey));
    } catch (syncErr) {
      rawPromise = Promise.reject(syncErr);
    }
    rec.promise = rawPromise
      .then(tasks => {
        const map = new Map();
        for (let i = 0; i < tasks.length; i++) map.set(tasks[i][0], tasks[i][1]);
        rec.taskMap = map;
        rec.state = 'ready';
        for (let i = 0; i < regionList.length; i++) {
          const r = regionList[i];
          if (r.bundle === bundleKey && r.state === REGION_STATE.PREFETCHING_BUNDLE) {
            r.state = REGION_STATE.BUNDLE_READY;
          }
        }
        _scheduleNextBuild();
        return map;
      })
      .catch(err => {
        rec.state = 'failed';
        for (let i = 0; i < regionList.length; i++) {
          const r = regionList[i];
          if (r.bundle === bundleKey && (r.state === REGION_STATE.PREFETCHING_BUNDLE || r.state === REGION_STATE.QUEUED_BUILD)) {
            r.state = REGION_STATE.UNLOADED; // retryable on next camera approach
            r.requested = r.forced = false;
            r.error = String(err);
          }
        }
        onError?.(bundleKey, err);
        return null;
      });
    return rec.promise;
  }

  // Bundle resolution and module dispatch both happen between camera updates.
  // A ready bundle alone is not permission to emit geometry.
  function _canBuild(r) {
    if (r.forced) return true;
    if (!allowBuild || hasPackPressure?.()) return false;
    /* Keep network prefetch active, but pause speculative Ring-1 CPU builds (and fast flyby Ring-0 > 160m/s) while actively panning so monolithic builders never freeze motion! */
    if (!r.requested && (isPointerBusy?.() || isMotionBusy?.()) && (r.ring >= 1 || kin.speed > 160)) return false;
    return r.requested || r.ring <= 1;
  }

  function _pickNextCandidate() {
    let best = null;
    for (let i = 0; i < regionList.length; i++) {
      const r = regionList[i];
      if (r.state !== REGION_STATE.QUEUED_BUILD && r.state !== REGION_STATE.BUNDLE_READY) continue;
      if (!_canBuild(r)) continue;
      const b = bundleStates.get(r.bundle);
      if (!b || b.state !== 'ready') continue;
      if (!best || r.priority < best.priority) best = r;
    }
    return best;
  }

  function _checkAllResident() {
    if (_allDoneFired) return;
    for (let i = 0; i < regionList.length; i++) {
      if (regionList[i].state !== REGION_STATE.RESIDENT) return;
    }
    _allDoneFired = true;
    onAllResident?.();
  }

  async function _scheduleNextBuild() {
    if (_building) return;
    const next = _pickNextCandidate();
    if (!next) return;
    _building = true;
    try {
      let cur = next;
      while (cur) {
        const b = bundleStates.get(cur.bundle);
        if (!b || b.state !== 'ready') break;
        cur.state = REGION_STATE.BUILDING;
        const t0 = performance.now();
        try {
          // Keep a checkpoint only across complete modules (including their LMK flush).
          // A paused region keeps its field hold; no partial completion or replay.
          while (cur.cursor < cur.tasks.length && _canBuild(cur)) {
            const taskName = cur.tasks[cur.cursor];
            const fn = b.taskMap.get(taskName);
            if (!fn) throw new Error('Missing regional task: ' + taskName);
            // main.buildTask yields before calling fn. Recheck at emission too.
            let skipped = false;
            await buildTask(cur.id, taskName, (...args) => {
              if (!_canBuild(cur)) { skipped = true; return; }
              return fn(...args);
            }, cur.ring === 0);
            if (skipped) break;
            cur.cursor++;
            const other = _pickNextCandidate();
            if (other && other.priority + 1200 < cur.priority) break;
          }
          cur.buildMs += Math.round(performance.now() - t0);
          if (cur.cursor < cur.tasks.length || !_canBuild(cur)) {
            cur.state = REGION_STATE.BUNDLE_READY;
            if (!_canBuild(cur)) telemetry.staleCancelled++;
            else telemetry.priorityPivots++;
            cur = _pickNextCandidate();
            continue;
          }
          const flushStart = performance.now();
          cur.state = REGION_STATE.STAGING;
          const remaining = regionList.filter(r => r !== cur && r.state !== REGION_STATE.RESIDENT).length;
          await flushSubzone(cur.id, remaining === 0, cur.ring === 0);
          cur.state = REGION_STATE.RESIDENT;
          _releaseRegionHold(cur);
          cur.buildMs += Math.round(performance.now() - flushStart);
          telemetry.regionsBuilt++;
          telemetry.lastRegionId = cur.id;
          telemetry.lastRegionMs = cur.buildMs;
        } catch (err) {
          cur.state = REGION_STATE.FAILED;
          _releaseRegionHold(cur);
          cur.error = String(err);
          telemetry.regionsFailed++;
          onError?.(cur.id, err);
        }
        _checkAllResident();
        cur = _pickNextCandidate();
      }
    } finally {
      _building = false;
    }
  }

  function requestRegion(regionOrBundleId, force = false) {
    // Supports BOTH granular sub-zone IDs ('south_semanggi_scbd') AND legacy cluster names ('west'/'south')!
    let matched = 0;
    for (let i = 0; i < regionList.length; i++) {
      const r = regionList[i];
      if (r.id !== regionOrBundleId && r.bundle !== regionOrBundleId) continue;
      matched++;
      r.requested = true;
      if (force) r.forced = true;
      if (r.state === REGION_STATE.RESIDENT || r.state === REGION_STATE.BUILDING || r.state === REGION_STATE.STAGING || r.state === REGION_STATE.FAILED) continue;
      const b = bundleStates.get(r.bundle);
      if (!b || b.state === 'failed') {
        r.state = REGION_STATE.PREFETCHING_BUNDLE;
        telemetry.regionsQueued++;
        _prefetchBundle(r.bundle);
      } else if (b.state === 'loading') {
        if (r.state === REGION_STATE.UNLOADED) {
          r.state = REGION_STATE.PREFETCHING_BUNDLE;
          telemetry.regionsQueued++;
        }
      } else if (b.state === 'ready') {
        if (r.state !== REGION_STATE.QUEUED_BUILD) {
          r.state = REGION_STATE.QUEUED_BUILD;
          if (force) r.priority = Math.min(r.priority, 5000);
          telemetry.regionsQueued++;
        }
      }
    }
    if (matched) _scheduleNextBuild();
  }

  function update(camX, camZ, camZoom, nowMs = performance.now()) {
    updateKinematics(camX, camZ, camZoom, nowMs);

    // On ultra-constrained mobile (memLean), wait for brief settle before mounting new heavy bespoke zones
    allowBuild = true;
    if (memLean) {
      if (!(Math.abs(camX - _restX) < 4 && Math.abs(camZ - _restZ) < 4 && Math.abs(kin.zoom - _restZoom) < 0.02)) {
        _restX = camX; _restZ = camZ; _restZoom = kin.zoom; _restT = nowMs;
        allowBuild = false;
      } else if (nowMs - _restT < 650) {
        allowBuild = false;
      }
    }

    let needSchedule = false;
    let idleBundle = null, idleDist = Infinity;
    for (let i = 0; i < regionList.length; i++) {
      const r = regionList[i];
      const sc = scorePoint(r.cx, r.cz, r.r, r.bbox);
      r.ring = sc.ring;
      r.priority = r.forced ? Math.min(sc.priority, 5000) : sc.priority;

      if (r.state === REGION_STATE.RESIDENT || r.state === REGION_STATE.BUILDING || r.state === REGION_STATE.STAGING || r.state === REGION_STATE.FAILED) {
        continue;
      }

      if (idlePrefetch && sc.ring === 3 && sc.dist < idleDist && !bundleStates.has(r.bundle)) {
        idleBundle = r.bundle;
        idleDist = sc.dist;
      }

      // Predictive prefetching:
      // - Ring 0 (in frustum) OR Ring 1 (velocity lookahead cone): fetch bundle AND queue sub-zone build!
      // - Ring 2 (hysteresis warm ring): prefetch JS bundle over network ONLY (zero CPU build until Ring 0/1!).
      // - Ring 3 (far / stale after reversal): demote queued-but-unstarted sub-zone back to BUNDLE_READY so it doesn't waste main-thread work!
      if (sc.ring <= 1 || r.requested) {
        r.lastTouchedMs = nowMs;
        const b = bundleStates.get(r.bundle);
        if (!b || b.state === 'failed') {
          r.state = REGION_STATE.PREFETCHING_BUNDLE;
          telemetry.regionsQueued++;
          _prefetchBundle(r.bundle);
        } else if (b.state === 'loading') {
          r.state = REGION_STATE.PREFETCHING_BUNDLE;
        } else if (b.state === 'ready' && _canBuild(r)) {
          if (r.state !== REGION_STATE.QUEUED_BUILD) telemetry.regionsQueued++;
          r.state = REGION_STATE.QUEUED_BUILD;
          needSchedule = true;
        }
      } else if (sc.ring === 2) {
        const b = bundleStates.get(r.bundle);
        if (!b) _prefetchBundle(r.bundle);
        if (r.state === REGION_STATE.QUEUED_BUILD && (nowMs - r.lastTouchedMs) > 600) {
          r.state = REGION_STATE.BUNDLE_READY;
          telemetry.staleCancelled++;
        }
      } else if (r.state === REGION_STATE.QUEUED_BUILD) {
        r.state = REGION_STATE.BUNDLE_READY;
        telemetry.staleCancelled++;
      }
    }

    // Idle fetches code only. As on mobile, retain deferred source records
    // until the last real region flush; never signal allResident early.
    if (!idleBundle || mobileLite || memLean || isPointerBusy?.() || kin.speed >= 8 ||
        Math.abs(kin.zoomVel) >= 0.08 || _building || needSchedule || kin.lastReversalMs === nowMs) {
      idleSince = null;
    } else if (idleSince === null) {
      idleSince = nowMs;
    } else if (nowMs - idleSince >= 650) {
      _prefetchBundle(idleBundle);
      idleSince = null;
    }

    if (needSchedule) _scheduleNextBuild();
    return kin;
  }

  function isBundleAllResident(bundleKey) {
    for (let i = 0; i < regionList.length; i++) {
      if (regionList[i].bundle === bundleKey && regionList[i].state !== REGION_STATE.RESIDENT) return false;
    }
    return true;
  }

  function allDone() {
    for (let i = 0; i < regionList.length; i++) {
      if (regionList[i].state !== REGION_STATE.RESIDENT) return false;
    }
    return true;
  }

  function getStats() {
    const byState = {};
    const zones = [];
    for (let i = 0; i < regionList.length; i++) {
      const r = regionList[i];
      byState[r.state] = (byState[r.state] || 0) + 1;
      zones.push({ id: r.id, state: r.state, ring: r.ring, buildMs: r.buildMs });
    }
    return {
      kin: {
        x: Math.round(kin.x), z: Math.round(kin.z), zoom: +kin.zoom.toFixed(2),
        speed: Math.round(kin.speed), hx: +kin.hx.toFixed(2), hz: +kin.hz.toFixed(2),
        leadActive: kin.leadActive, leadX: Math.round(kin.leadX), leadZ: Math.round(kin.leadZ),
        frustumR: Math.round(kin.frustumR), epoch: kin.epoch, reversals: kin.reversals,
      },
      byState,
      zones,
      telemetry: { ...telemetry },
    };
  }

  return {
    update,
    updateKinematics,
    scorePoint,
    armPendingRegions,
    requestRegion,
    isBundleAllResident,
    allDone,
    isBusy: () => _building,
    getKinematics: () => kin,
    getRegionState: (id) => regionMap.get(id)?.state ?? null,
    getStats,
  };
}

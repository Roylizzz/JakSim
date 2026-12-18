import * as THREE from 'three';
import { geoCodecSupported, pickEvictions } from '../core/geo-codec.js';
import { createCityBuildField } from '../core/city-build-field.js';
import { createBoundedWorkerPool } from '../core/world-streamer.js';

/**
 * Bounded residency for static merged geometry.
 *
 * Uses a bounded multi-worker codec pool (`2-4` workers desktop, `1-2` mobile) with priority lanes
 * (`URGENT_FRUSTUM > PREFETCH_LOOKAHEAD > BACKGROUND_PACK`), stale-request cancellation on camera
 * direction reversal, and a frame-budgeted GPU staging activation queue so regional pan/orbit/zoom
 * NEVER causes single-frame `gl.bufferData` stalls or worker starvation.
 */
const PARKED = new THREE.Sphere(new THREE.Vector3(0, -1e9, 0), 1);

export function createGeometryColdStore(ctx, opts = {}) {
  if (!geoCodecSupported() || typeof Worker === 'undefined') return null;
  const mLite = !!ctx.CFG?.mobileLite;
  const mUltra = !!ctx.CFG?.memLean;
  const hwCores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const poolSize = opts.workers ?? (mUltra ? 1 : mLite ? 2 : Math.min(4, Math.max(2, hwCores >> 1)));

  // Create bounded worker pool FIRST before mutating ctx.buildField or ctx.U.uTileBuildTex!
  const pool = createBoundedWorkerPool(
    () => new Worker(new URL('../workers/geo-codec.worker.js', import.meta.url), { type: 'module' }),
    { size: poolSize, maxQueue: 640 }
  );
  if (!pool.size) {
    pool.dispose();
    return null;
  }

  const budget = opts.gpuBudgetBytes ?? 256 * 1048576;
  const maxRadius = opts.maxRadius ?? 1400;
  const padView = opts.padView ?? (mLite ? 180 : 280), padCaster = opts.padCaster ?? 300;
  const maxInFlightBytes = opts.maxInFlightBytes ?? (mLite ? 20 : 56) * 1048576;
  const maxWarmsPerFrame = opts.maxWarmsPerFrame ?? (mLite ? 14 : 28);
  const maxWarmBytesPerFrame = opts.maxWarmBytesPerFrame ?? (mLite ? 6 : 14) * 1048576;
  const maxStageCountPerFrame = opts.maxStageCountPerFrame ?? (mLite ? 5 : 10);
  const maxStageBytesPerFrame = opts.maxStageBytesPerFrame ?? (mLite ? 2.4 : 6.0) * 1048576;
  const maxPacksInFlight = opts.maxPacksInFlight ?? (mLite ? 4 : 6);
  // A GPU eviction cannot free the CPU copy of a newly merged, uncompressed
  // batch. Apply backpressure to the producer, not to rendering or warmups.
  const packHighWater = opts.packHighWater ?? maxInFlightBytes * 3;
  // Charge uncompressed bytes from admission through queue, worker and staging.
  // A single indivisible mesh larger than the budget runs exclusively.
  let codecBytes = 0, peakCodecBytes = 0;
  function fitsCodec(e) {
    return codecBytes === 0 || codecBytes + e.bytes <= maxInFlightBytes;
  }
  function reserveCodec(e) {
    codecBytes += e.bytes;
    peakCodecBytes = Math.max(peakCodecBytes, codecBytes);
  }
  function discardStage(e) {
    if (!e.staged) return;
    codecBytes -= e.bytes;
    e.stagedBufs = null;
    e.staged = false;
  }
  let packBacklog = 0, draining = false;
  function hasPackPressure() {
    return !disposed && (draining || packBacklog >= packHighWater);
  }

  const entries = [];
  // Only completely parked, losslessly packed meshes can leave the active list.
  // Bounding spheres grow monotonically until the last occupant leaves a cell.
  const active = [], cells = new Map();
  function removeAt(list, e, slot) {
    const i = e[slot], last = list.pop();
    if (last !== e) { list[i] = last; last[slot] = i; }
    e[slot] = -1;
  }
  function wake(e) {
    const c = e.cell;
    if (!c) return;
    c.members.delete(e);
    if (!c.members.size) cells.delete(c.key);
    e.cell = null;
    e.activeSlot = active.length;
    active.push(e);
  }
  function pinShared(e) {
    wake(e);
    e.pinned = e.shared = true;
  }
  function park(e) {
    const { x, z } = e.world.center;
    const key = Math.floor(x / 512) + ',' + Math.floor(z / 512);
    let c = cells.get(key);
    if (!c) {
      c = { key, members: new Set(), world: e.world.clone() };
      cells.set(key, c);
    }
    // Fixed center avoids drift. Include either caster state even if it changes later.
    c.world.radius = Math.max(c.world.radius, c.world.center.distanceTo(e.world.center)
      + e.world.radius + Math.max(padCaster, padView) + 1e-5);
    c.members.add(e);
    e.cell = c;
    removeAt(active, e, 'activeSlot');
  }
  function wakeNearby() {
    for (const c of cells.values()) {
      if (!_frustum.intersectsSphere(c.world) && !inLead(c.world)) continue;
      for (const e of c.members) if (isSpatiallyInView(e)) wake(e);
    }
  }
  const byGeo = new Map();
  const seen = new WeakSet();
  const unsafeGeos = new WeakSet();
  const stageQueue = []; // unpacked entries ready for frame-budgeted GPU upload activation
  const stats = {
    adopted: 0, skipped: 0, packs: 0, warms: 0, staged: 0, canceled: 0, staleDropped: 0,
    evictions: 0, released: 0, rawBytes: 0, cpuBytes: 0, gpuBytes: 0, blobBytes: 0, failed: 0,
    workers: pool.size,
  };
  let warmInFlight = 0, packInFlight = 0, selfDispose = false, disposed = false, lastSweep = 0;
  let pendingShadowDirty = false, lastShadowFlushFrame = -999, lastKinEpoch = 0;
  const _warmCands = [], _packCands = [];

  // 4 KB 64x64 R8 build-progress field driving zero-overhead vertex-shader Tectonic Diorama Rise
  const buildField = createCityBuildField({ x0: ctx.SX0 ?? -5000, z0: ctx.SZ0 ?? -4000, w: ctx.SW ?? 10000, d: ctx.SD ?? 10000, size: 64 });
  ctx.buildField = buildField;
  const buildTex = new THREE.DataTexture(buildField.data, buildField.size, buildField.size, THREE.RedFormat, THREE.UnsignedByteType);
  buildTex.minFilter = THREE.LinearFilter;
  buildTex.magFilter = THREE.LinearFilter;
  buildTex.wrapS = THREE.ClampToEdgeWrapping;
  buildTex.wrapT = THREE.ClampToEdgeWrapping;
  buildTex.generateMipmaps = false;
  buildTex.flipY = false;
  buildTex.needsUpdate = true;
  if (ctx.U?.uTileBuildTex) {
    const oldTex = ctx.U.uTileBuildTex.value;
    ctx.U.uTileBuildTex.value = buildTex;
    if (oldTex && oldTex._isPlaceholder) oldTex.dispose();
  }
  let buildTexDirty = false, wasActiveInView = false, _hasFrustum = false;
  let prevTx = NaN, prevTz = NaN, prevUpdateMs = 0, velX = 0, velZ = 0;
  let _leadActive = false, _leadX = 0, _leadZ = 0, _leadR = 0, _hystR = 1100;
  const _cellSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const _isCellInFrustum = (cx, cz, r) => {
    _cellSphere.center.set(cx, 12, cz);
    _cellSphere.radius = r;
    return _frustum.intersectsSphere(_cellSphere);
  };
  const byStagePriority = (a, b) => a._stagePrio - b._stagePrio;
  const byWarmPriority = (a, b) => a._prio - b._prio;
  const _isCellProtected = (cx, cz, r) => {
    if (_hasFrustum && _isCellInFrustum(cx, cz, r)) return true;
    const camX = ctx.CAM?.cur?.x, camZ = ctx.CAM?.cur?.z;
    if (Number.isFinite(camX) && Number.isFinite(camZ)) {
      const dx = cx - camX, dz = cz - camZ;
      const safeR = 420 + r;
      if (dx * dx + dz * dz <= safeR * safeR) return true;
    }
    return false;
  };

  const _frustum = new THREE.Frustum(), _m4 = new THREE.Matrix4(), _sphere = new THREE.Sphere();

  function trackedAttrs(g) {
    const list = [];
    const buffers = new Set();
    for (const name in g.attributes) {
      const a = g.attributes[name];
      if (!a || a.isInterleavedBufferAttribute || !a._cpuDropBound) return null;
      list.push(a);
    }
    if (g.index) { if (!g.index._cpuDropBound) return null; list.push(g.index); }
    for (const a of list) {
      const arr = a.array;
      if (!arr || arr.byteOffset !== 0 || arr.byteLength !== arr.buffer.byteLength || arr.byteLength === 0 || buffers.has(arr.buffer)) return null;
      buffers.add(arr.buffer);
    }
    return list.length ? list : null;
  }

  function adopt(mesh) {
    const g = mesh.geometry;
    if (unsafeGeos.has(g) || g.userData?.noCold) return false;
    const other = byGeo.get(g);
    if (other) { pinShared(other); return false; } // shared geometry: keep it permanently drawable & never dispose on single-mesh removal
    if (Object.keys(g.morphAttributes || {}).length) return false;
    const attrs = trackedAttrs(g);
    if (!attrs) return false;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingBox) g.computeBoundingBox();
    const bs = g.boundingSphere;
    if (!bs || !(bs.radius > 0) || bs.radius > maxRadius || !Number.isFinite(bs.center.x)) return false;
    mesh.updateWorldMatrix(true, false);
    const world = bs.clone().applyMatrix4(mesh.matrixWorld);
    let bytes = 0;
    for (const a of attrs) bytes += a.array.byteLength;
    const cellBox = buildField.regionCellBox
      ? buildField.regionCellBox(world.center.x, world.center.z, world.radius)
      : buildField.sphereToCellBox(world.center.x, world.center.z, world.radius);
    const e = {
      mesh, geo: g, attrs, ctors: attrs.map(a => a.array.constructor), sphere: bs, world, bytes, cellBox,
      arrays: true, gpu: false, blob: null, blobBytes: 0, busy: null, pinned: false, shared: false, uploads: 0, last: -1e9,
    };
    for (const a of attrs) a.onUpload(() => { e.uploads++; });
    e.onDispose = () => { if (!selfDispose) drop(e, false); };
    e.onRemove = () => wake(e); // reparenting is legal until the next update
    g.addEventListener('dispose', e.onDispose);
    mesh.addEventListener('removed', e.onRemove);
    e.slot = entries.length;
    e.activeSlot = active.length;
    active.push(e);
    entries.push(e);
    byGeo.set(g, e);
    stats.adopted++; stats.rawBytes += bytes; stats.cpuBytes += bytes;
    packBacklog += bytes;
    return true;
  }

  function detach(e) {
    e.geo.removeEventListener('dispose', e.onDispose);
    e.mesh.removeEventListener('removed', e.onRemove);
  }
  function drop(e, disposeGeo) {
    if (e.dead) return;
    detach(e);
    wake(e);
    removeAt(active, e, 'activeSlot');
    removeAt(entries, e, 'slot');
    byGeo.delete(e.geo);
    if (e.arrays) stats.cpuBytes -= e.bytes;
    if (e.gpu) stats.gpuBytes -= e.bytes;
    stats.blobBytes -= e.blobBytes; stats.rawBytes -= e.bytes;
    discardStage(e);
    e.blob = null; e.dead = true;
    if (e.gpu || e.arrays || e.shared) e.geo.boundingSphere = e.sphere;
    if (disposeGeo && !e.shared) { selfDispose = true; try { e.geo.dispose(); } finally { selfDispose = false; } }
    stats.released++;
  }

  /** Register every eligible static mesh added to the scene since the last scan. */
  function scan() {
    if (disposed) return 0;
    const skipRoot = ctx.placeStreamer?.root || null;
    const streamed = ctx.mobileBldgStreamer ? new Set(ctx.REAL_BLDG || []) : null;
    const candidates = [];
    const visit = o => {
      if (o === skipRoot) return;
      if (o.isMesh && o.geometry) {
        const unsafe = o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.frustumCulled || o.userData?.dyn || o.userData?.noCold || o.geometry.userData?.noCold || (streamed && streamed.has(o));
        if (unsafe) {
          unsafeGeos.add(o.geometry);
          const prev = byGeo.get(o.geometry);
          if (prev) { pinShared(prev); }
        } else if (!seen.has(o)) {
          seen.add(o);
          candidates.push(o);
        }
      }
      const ch = o.children;
      for (let i = 0; i < ch.length; i++) visit(ch[i]);
    };
    visit(ctx.scene);
    let added = 0;
    for (let i = 0; i < candidates.length; i++) {
      if (adopt(candidates[i])) added++; else stats.skipped++;
    }
    return added;
  }

  function isDrawableVisible(e) {
    let o = e.mesh;
    while (o) { if (!o.visible) return false; o = o.parent; }
    return true;
  }

  function isSpatiallyInView(e) {
    _sphere.copy(e.world);
    _sphere.radius += e.mesh.castShadow ? padCaster : padView;
    if (_frustum.intersectsSphere(_sphere)) return true;
    // Predictive velocity look-ahead: start decompressing the next block along camera pan vector before it enters screen
    return inLead(e.world);
  }

  function inLead(world) {
    if (_leadActive) {
      const dx = world.center.x - _leadX, dz = world.center.z - _leadZ;
      const rr = _leadR + world.radius;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }
    return false;
  }

  function isNeeded(e) {
    return isDrawableVisible(e) && isSpatiallyInView(e);
  }

  function pack(e) {
    // Static geometry warmed for a predicted pan may never reach the GPU.
    // Park it again using its original lossless blob instead of re-encoding it.
    const bufs = e.blob ? null : e.attrs.map(a => a.array.buffer);
    for (const a of e.attrs) a.array = null;
    e.arrays = false; stats.cpuBytes -= e.bytes;
    if (!e.gpu) {
      e.geo.boundingSphere = PARKED;
      /* Only major structural meshes (never hidden zoom-only micro/detail sub-LODs) may arm an unvisited offscreen cell! */
      if ((e.mesh.userData?.minZ || 0) <= 0.45 && buildField.markColdOffscreen(e.cellBox, _isCellProtected)) {
        buildTexDirty = true;
      }
    }
    if (e.blob) return;
    e.busy = 'pack';
    reserveCodec(e);
    packInFlight++;
    pool.submit({ op: 'pack', bufs }, {
      transfer: bufs,
      priority: 50000 + e.bytes * 1e-4, // background lane: strictly lower priority than all warms!
      bytes: e.bytes,
      tag: 'pack',
      onDone: (res) => {
        e.busy = null;
        codecBytes -= e.bytes;
        packInFlight = Math.max(0, packInFlight - 1);
        if (e.dead) return;
        const out = res?.ok ? res.bufs : null;
        // Before successful transfer a rejected job still owns all original buffers.
        const returned = res?.bufs ?? (!out && bufs.every(b => b.byteLength > 0) ? bufs : null);
        if (!out) {
          stats.failed++;
          if (returned && returned.length === e.attrs.length) {
            e.pinned = true;
            for (let i = 0; i < e.attrs.length; i++) e.attrs[i].array = new e.ctors[i](returned[i]);
            e.arrays = true; stats.cpuBytes += e.bytes;
            e.geo.boundingSphere = e.sphere;
          } else if (!e.gpu) {
            e.geo.boundingSphere = PARKED;
            drop(e, false);
          } else {
            e.pinned = true;
          }
          return;
        }
        e.blob = out;
        e.blobBytes = out.reduce((s, b) => s + b.byteLength, 0);
        stats.blobBytes += e.blobBytes; stats.packs++;
      },
    });
  }

  function _stageEntryToGpu(e) {
    if (e.dead || !e.stagedBufs) return;
    const out = e.stagedBufs;
    discardStage(e);
    for (let i = 0; i < e.attrs.length; i++) e.attrs[i].array = new e.ctors[i](out[i]);
    e.arrays = true; e.uploads = 0; stats.cpuBytes += e.bytes;
    e.geo.boundingSphere = e.sphere;
    stats.staged++;
    if (e.mesh.castShadow) pendingShadowDirty = true;
    ctx.state.needRender = true;
  }

  function warm(e, priority, epoch) {
    e.busy = 'warm';
    e.warmEpoch = epoch;
    reserveCodec(e);
    warmInFlight++;
    const copies = e.blob.map(b => b.slice(0));
    pool.submit({ op: 'unpack', bufs: copies }, {
      transfer: copies,
      priority,
      bytes: e.bytes,
      tag: 'warm',
      epoch,
      onDone: (res, err) => {
        e.busy = null;
        codecBytes -= e.bytes;
        warmInFlight = Math.max(0, warmInFlight - 1);
        if (e.dead) return;
        if (err === 'canceled' || err === 'evicted' || err === 'disposed') {
          stats.canceled++;
          return;
        }
        const out = res?.ok ? res.bufs : null;
        if (!out) { stats.failed++; return; }
        // Stale-request drop: if user reversed direction while worker was unpacking and mesh is far outside view/hysteresis, drop cleanly without touching GPU!
        if (e.warmEpoch !== lastKinEpoch && !isSpatiallyInView(e)) {
          stats.staleDropped++;
          return;
        }
        stats.warms++;
        // Route into frame-budgeted GPU staging queue (never blast 28 meshes into gl.bufferData in 1 frame!)
        reserveCodec(e);
        e.stagedBufs = out;
        e.staged = true;
        stageQueue.push(e);
        ctx.state.needRender = true;
      },
    });
  }

  function evict(e) {
    selfDispose = true;
    try { e.geo.dispose(); } finally { selfDispose = false; }
    e.gpu = false; e.uploads = 0; stats.gpuBytes -= e.bytes;
    e.geo.boundingSphere = PARKED;
    stats.evictions++;
  }

  /** Call once per frame after visibility has been decided and before anything is rendered. */
  function update(frame) {
    if (disposed) return;
    if (!entries.length) { packBacklog = 0; draining = false; return; }
    const cam = ctx.state.cam;
    if (!cam) return;
    _frustum.setFromProjectionMatrix(_m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    _hasFrustum = true;
    _warmCands.length = 0;
    _packCands.length = 0;
    const tx = ctx.CAM?.cur?.x ?? 0, tz = ctx.CAM?.cur?.z ?? 0;
    const nowMs = performance.now();
    const dtSec = prevUpdateMs > 0 ? Math.min(0.1, Math.max(0.004, (nowMs - prevUpdateMs) * 0.001)) : 0.016;
    prevUpdateMs = nowMs;

    // Share authoritative velocity + reversal epoch with PredictiveWorldStreamer when wired!
    const kin = ctx.worldStreamer?.getKinematics?.() || null;
    if (kin) {
      _leadActive = kin.leadActive;
      _leadX = kin.leadX;
      _leadZ = kin.leadZ;
      _leadR = Math.min(mLite ? 720 : 1150, kin.leadR * 1.15);
      _hystR = kin.hysteresisR;
      if (kin.epoch !== lastKinEpoch) {
        lastKinEpoch = kin.epoch;
        // Direction reversal or teleport: cancel queued stale warm jobs immediately!
        pool.cancelWhere(item => item.tag === 'warm' && item.epoch !== lastKinEpoch); // onDone counts each cancellation
      }
    } else {
      if (Number.isFinite(prevTx)) {
        const dx = tx - prevTx, dz = tz - prevTz, stepD = Math.hypot(dx, dz);
        if (stepD > 480) { velX = 0; velZ = 0; lastKinEpoch++; }
        else {
          const ivx = dx / dtSec, ivz = dz / dtSec;
          velX = velX * 0.65 + ivx * 0.35;
          velZ = velZ * 0.65 + ivz * 0.35;
        }
      }
      prevTx = tx; prevTz = tz;
      const spd = Math.hypot(velX, velZ);
      if (spd > 14) {
        const leadDist = Math.min(mLite ? 560 : 880, Math.max(260, spd * 1.15));
        _leadActive = true;
        _leadX = tx + (velX / spd) * leadDist;
        _leadZ = tz + (velZ / spd) * leadDist;
        _leadR = Math.min(mLite ? 520 : 780, Math.max(240, 340 / Math.max(0.4, ctx.CAM?.cur?.zoom || 1.5)));
      } else {
        _leadActive = false;
      }
    }

    // 0) Frame-budgeted GPU staging activation: tighten upload blast during active camera motion so gl.bufferData never causes frame spikes!
    if (stageQueue.length > 0) {
      if (stageQueue.length > 1) {
        for (let i = 0; i < stageQueue.length; i++) {
          const se = stageQueue[i];
          const inF = _frustum.intersectsSphere(se.world);
          se._stagePrio = (inF ? 0 : 10000) + Math.hypot(se.world.center.x - tx, se.world.center.z - tz);
        }
        stageQueue.sort(byStagePriority);
      }
      const movingNow = Boolean((ctx.ptrs && ctx.ptrs.size > 0) || (ctx.JIT && (ctx.JIT.stillF || 0) < 4));
      const effStageCnt = movingNow ? Math.min(maxStageCountPerFrame, mLite ? 2 : 3) : maxStageCountPerFrame;
      const effStageBytes = movingNow ? Math.min(maxStageBytesPerFrame, (mLite ? 1.2 : 2.2) * 1048576) : maxStageBytesPerFrame;
      let stagedN = 0, stagedBytes = 0;
      let kept = 0;
      for (let i = 0; i < stageQueue.length; i++) {
        const se = stageQueue[i];
        if (se.dead || !se.stagedBufs) continue;
        // Drop stale staged entries if camera moved far away before staging!
        if (!isSpatiallyInView(se) && Math.hypot(se.world.center.x - tx, se.world.center.z - tz) > _hystR + se.world.radius) {
          discardStage(se);
          stats.staleDropped++;
          continue;
        }
        if (stagedN < effStageCnt && (stagedN === 0 || stagedBytes + se.bytes <= effStageBytes)) {
          _stageEntryToGpu(se);
          stagedN++;
          stagedBytes += se.bytes;
        } else {
          stageQueue[kept++] = se;
        }
      }
      stageQueue.length = kept;
    }

    buildField.beginFrame();
    wakeNearby();
    for (let i = active.length - 1; i >= 0; i--) {
      const e = active[i];
      if (!e.mesh.parent) { if (!e.busy) drop(e, true); continue; }
      const inView = isSpatiallyInView(e);
      const needed = e.pinned || (inView && isDrawableVisible(e));
      e.needed = needed;
      // Hysteresis protection: keep already GPU-resident buffers warm inside hysteresis ring even when temporarily hidden by LOD!
      const inHyst = e.gpu && (inView || Math.hypot(e.world.center.x - tx, e.world.center.z - tz) <= _hystR + e.world.radius);
      if (needed || inHyst) {
        e.last = frame;
      }
      if (needed) {
        buildField.noteVisibleMesh(e.cellBox, !e.gpu && !e.arrays);
      }
      if (e.busy || e.staged) continue;
      if (!inView && !needed && !e.gpu && !e.arrays && e.blob) {
        park(e);
        continue;
      }
      if (e.arrays && e.uploads >= e.attrs.length) {
        // Uploaded last frame: the GPU owns the data now, so the CPU copy becomes the compressed blob.
        e.gpu = true; e.uploads = 0; stats.gpuBytes += e.bytes;
        if (e.blob) { for (const a of e.attrs) a.array = null; e.arrays = false; stats.cpuBytes -= e.bytes; }
        else _packCands.push(e); // queue background pack after visible warms get priority
        continue;
      }
      if (e.gpu) {
        if (e.arrays && !e.blob && !e.pinned) _packCands.push(e);
        continue;
      }
      if (e.arrays) {
        if (!needed && !e.pinned && frame - e.last > 2) _packCands.push(e);
      } else if (needed && e.blob) {
        // Priority lane 0 = inside active frustum, lane 1 = velocity lookahead prefetch!
        const inFrustum = _frustum.intersectsSphere(e.world);
        const dist = Math.hypot(e.world.center.x - tx, e.world.center.z - tz);
        e._prio = (inFrustum ? 0 : 12000) + dist - Math.min(e.world.radius * 0.75, 420);
        _warmCands.push(e);
      }
    }
    // 1) Visible & lookahead warms ALWAYS take strict priority over background packs across all pool workers!
    const poolBusyTotal = pool.inFlight + pool.queued;
    if (_warmCands.length && poolBusyTotal < 64) {
      if (_warmCands.length > 1) _warmCands.sort(byWarmPriority);
      let started = 0, startedBytes = 0;
      for (let i = 0; i < _warmCands.length && started < maxWarmsPerFrame && (pool.inFlight + pool.queued) < 64; i++) {
        const e = _warmCands[i];
        if (!fitsCodec(e) || (started > 0 && startedBytes + e.bytes > maxWarmBytesPerFrame)) break;
        warm(e, e._prio, lastKinEpoch);
        started++;
        startedBytes += e.bytes;
      }
    }
    // Exclude pinned and visible-but-not-uploaded buffers: waiting for those
    // to compress could prevent a held region from ever completing its flush.
    packBacklog = 0;
    for (const e of _packCands) packBacklog += e.bytes;
    draining = packBacklog >= packHighWater * (draining ? .5 : 1);
    const warming = _warmCands.length || warmInFlight;
    const limit = warming ? (draining && pool.size > 1 ? 1 : 0) : maxPacksInFlight;
    if (_packCands.length && packInFlight < limit) {
      if (draining) _packCands.sort((a, b) => b.bytes - a.bytes);
      const cap = Math.min(_packCands.length, limit - packInFlight);
      for (let i = 0; i < cap; i++) {
        if (!_packCands[i].blob && !fitsCodec(_packCands[i])) break;
        pack(_packCands[i]);
      }
    }
    // Only the padded view and motion lead request warms. Offscreen ambient
    // unpacking cannot trigger a GPU upload and loops back into parking.
    const sweepInterval = stats.gpuBytes > budget * 1.08 ? 8 : 20;
    if (stats.gpuBytes > budget && frame - lastSweep > sweepInterval) {
      lastSweep = frame;
      const toEvict = pickEvictions(entries, stats.gpuBytes, budget, frame);
      /* Amortize GPU buffer disposals (<=4-6/frame) to prevent 28x synchronous geo.dispose() hitches! */
      const maxPerSweep = mLite ? 4 : 6;
      for (let i = 0; i < toEvict.length && i < maxPerSweep; i++) evict(toEvict[i]);
    }
    // Advance 64x64 Tectonic Diorama Rise field strictly for unrevealed incoming cells (0.000 ms steady-state GPU!)
    const snapFrozen = typeof window !== 'undefined' && Boolean(window.__bench?.freeze && !window.__bench.liveRise);
    const res = buildField.step(dtSec, _isCellInFrustum, snapFrozen || ctx.REDUCED);
    if (res.texDirty || buildTexDirty) {
      buildTex.needsUpdate = true;
      buildTexDirty = false;
    }
    if (ctx.U?.uBuildAnimOn) ctx.U.uBuildAnimOn.value = res.activeInView ? 1.0 : 0.0;
    const hitShadowMilestone = buildField.consumeShadowMilestone();
    const settledWarm = pendingShadowDirty && _warmCands.length === 0 && warmInFlight === 0 && stageQueue.length === 0 && !res.activeInView;
    const animJustDone = wasActiveInView && !res.activeInView;
    /* Cap Tectonic Rise shadow refreshes to ~3 Hz (every 18 frames) instead of 15 Hz + crisp final bake on animJustDone! */
    const syncedRiseShadow = res.activeInView && (res.texDirty || pendingShadowDirty) && (frame - lastShadowFlushFrame >= 18);
    if (syncedRiseShadow || hitShadowMilestone || animJustDone || settledWarm) {
      pendingShadowDirty = false;
      lastShadowFlushFrame = frame;
      ctx.state._staticVisDirty = true;
      if (ctx.SH) ctx.SH.needStatic = true;
    }
    if (res.activeInView || stageQueue.length > 0) ctx.state.needRender = true;
    wasActiveInView = res.activeInView;
  }

  function getStats() {
    let cold = 0, gpu = 0, hot = 0, busy = 0, waiting = 0;
    for (const e of entries) { if (e.busy || e.staged) busy++; else if (e.gpu) gpu++; else if (e.arrays) hot++; else cold++; if (e.needed && !e.gpu && !e.arrays) waiting++; }
    const mb = v => +(v / 1048576).toFixed(1);
    return { entries: entries.length, activeEntries: active.length, parkedCells: cells.size, cold, gpu, hot, busy, waiting, stagedQueue: stageQueue.length, rawMB: mb(stats.rawBytes), cpuMB: mb(stats.cpuBytes), gpuMB: mb(stats.gpuBytes), blobMB: mb(stats.blobBytes), budgetMB: mb(budget),
      codecBytes, peakCodecBytes, maxInFlightBytes, packBacklogMB: mb(packBacklog), draining: hasPackPressure(),
      workers: stats.workers, adopted: stats.adopted, skipped: stats.skipped, packs: stats.packs, warms: stats.warms, staged: stats.staged, canceled: stats.canceled, staleDropped: stats.staleDropped, evictions: stats.evictions, released: stats.released, failed: stats.failed };
  }

  function adoptMesh(o) {
    if (disposed || !o || !o.isMesh || seen.has(o)) return false;
    seen.add(o);
    const isStreamed = !!(ctx.mobileBldgStreamer && Array.isArray(ctx.REAL_BLDG) && ctx.REAL_BLDG.includes(o));
    const unsafe = o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.frustumCulled || !o.geometry || o.userData?.dyn || o.userData?.noCold || o.geometry.userData?.noCold || isStreamed;
    if (unsafe) {
      if (o.geometry) {
        unsafeGeos.add(o.geometry);
        const prev = byGeo.get(o.geometry);
        if (prev) { pinShared(prev); }
      }
      stats.skipped++;
      return false;
    }
    if (adopt(o)) return true;
    stats.skipped++;
    return false;
  }

  function dispose() {
    disposed = true;
    for (let i = 0; i < stageQueue.length; i++) {
      discardStage(stageQueue[i]);
    }
    stageQueue.length = 0;
    /* Only restore boundingSphere for entries still backed by GPU or CPU arrays; evicted cold entries keep PARKED so draws never crash on null arrays! */
    for (const e of entries) {
      detach(e);
      e.dead = true;
      if (e.gpu || e.arrays || e.shared) e.geo.boundingSphere = e.sphere;
    }
    _warmCands.length = _packCands.length = 0;
    entries.length = active.length = 0; cells.clear(); byGeo.clear();
    if (ctx.U?.uBuildAnimOn) ctx.U.uBuildAnimOn.value = 0;
    try { buildTex.dispose(); } catch (_) {}
    try { pool.dispose(); } catch (_) {}
  }

  return { scan, adoptMesh, update, getStats, hasPackPressure, getBuildField: () => buildField, dispose };
}

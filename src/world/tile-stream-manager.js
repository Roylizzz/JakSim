import * as THREE from 'three';

/**
 * Shallow BufferGeometry wrapper giving each InstancedMesh a unique `geometry.id` (and thus its own
 * WebGL2 VAO in Three.js WebGLBindingStates) while sharing the exact same underlying VBO BufferAttributes
 * & index buffer (ZERO duplicate VRAM or CPU bytes). Prevents catastrophic per-draw VAO thrashing when
 * dozens/hundreds of InstancedMeshes share one base geometry.
 */
export function wrapSharedGeometry(baseGeo) {
  if (!baseGeo || !baseGeo.isBufferGeometry) return baseGeo;
  if (!baseGeo.boundingBox && baseGeo.attributes?.position?.array) baseGeo.computeBoundingBox();
  if (!baseGeo.boundingSphere && baseGeo.attributes?.position?.array) baseGeo.computeBoundingSphere();
  const g = new THREE.BufferGeometry();
  g.index = baseGeo.index;
  g.attributes = Object.assign({}, baseGeo.attributes);
  g.morphAttributes = baseGeo.morphAttributes;
  g.morphTargetsRelative = baseGeo.morphTargetsRelative;
  g.groups = baseGeo.groups;
  if (baseGeo.boundingBox) g.boundingBox = baseGeo.boundingBox.clone();
  if (baseGeo.boundingSphere) g.boundingSphere = baseGeo.boundingSphere.clone();
  g.userData = { _sharedBase: baseGeo };
  // On dispose, detach shared attribute refs first so Three.js releases ONLY this wrapper's VAO without freeing sibling VBOs.
  g.dispose = function disposeSharedWrapper() {
    this.attributes = {};
    this.index = null;
    THREE.BufferGeometry.prototype.dispose.call(this);
  };
  return g;
}

/**
 * Release non-picking CPU TypedArray backing stores immediately after WebGL bufferData upload.
 * Keeps `position` & `aMeta` intact when `keepForPicking` is true so THREE.Raycaster keeps working.
 */
export function attachCpuDropOnUpload(geometry, keepForPicking = false) {
  if (!geometry || !geometry.attributes) return geometry;
  if (!geometry.boundingBox && geometry.attributes.position?.array) {
    geometry.computeBoundingBox();
  }
  if (!geometry.boundingSphere && geometry.attributes.position?.array) {
    geometry.computeBoundingSphere();
  }
  const attrs = geometry.attributes;
  for (const name in attrs) {
    if (keepForPicking && (name === 'position' || name === 'aMeta')) continue;
    const attr = attrs[name];
    if (attr && typeof attr.onUpload === 'function' && !attr._cpuDropBound) {
      attr._cpuDropBound = true;
      attr.onUpload(function dropAfterUpload() {
        this.array = null;
      });
    }
  }
  if (!keepForPicking && geometry.index && typeof geometry.index.onUpload === 'function' && !geometry.index._cpuDropBound) {
    geometry.index._cpuDropBound = true;
    geometry.index.onUpload(function dropIdxAfterUpload() {
      this.array = null;
    });
  }
  return geometry;
}

/**
 * Compact static vertex attributes for mobile unified-memory GPUs (iOS Metal / Android Adreno & Mali):
 * - Float32 normal (12B/v) -> normalized Int8Array (3B/v, -75%)
 * - Float32 [0..1] color (12B/v) -> normalized Uint8Array (3B/v, -75%, skipped if HDR > 1.01)
 * - Optionally strips dead aMeta (16B/v) on non-building landmark meshes where shader never reads vMeta.
 */
export function quantizeMobileGeometry(geometry, opts = {}) {
  if (!geometry || !geometry.attributes) return geometry;
  const attrs = geometry.attributes;
  const nAttr = attrs.normal;
  if (nAttr && nAttr.itemSize === 3 && nAttr.array instanceof Float32Array) {
    const src = nAttr.array, len = src.length;
    const dst = new Int8Array(len);
    for (let i = 0; i < len; i++) {
      const v = src[i];
      dst[i] = v >= 1 ? 127 : v <= -1 ? -127 : (v * 127 + (v >= 0 ? 0.5 : -0.5)) | 0;
    }
    geometry.setAttribute('normal', new THREE.BufferAttribute(dst, 3, true));
  }
  const cAttr = attrs.color;
  if (cAttr && cAttr.itemSize === 3 && cAttr.array instanceof Float32Array) {
    const src = cAttr.array, len = src.length;
    let isHdr = false;
    for (let i = 0; i < len; i++) { if (src[i] > 1.01 || src[i] < -0.01) { isHdr = true; break; } }
    if (!isHdr) {
      const dst = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        const v = src[i];
        dst[i] = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(dst, 3, true));
    }
  }
  if (opts.dropMeta && attrs.aMeta) {
    geometry.deleteAttribute('aMeta');
  }
  return geometry;
}

/**
 * Spatial Tile Streaming & Frame-Budgeted Upload Residency Manager.
 * Cooperative dispatch. A running callback cannot be preempted. The opt-in
 * residency API accounts only declared leases, not desktop replay meshes
 * (whose GPU buffers are managed by the geometry cold store).
 */
export function createTileStreamManager(ctx, opts = {}) {
  const mLite = !!ctx.CFG?.mobileLite;
  const mUltra = !!ctx.CFG?.memLean;
  const maxResident = opts.maxResident ?? (mUltra ? 12 : (mLite ? 20 : (ctx.GPU?.tier >= 2 ? 96 : ctx.GPU?.tier === 1 ? 64 : 36)));
  const keepPadM = mLite ? 520 : 900;
  const uploadQueue = []; // { id, cx, cz, radius, fn, done }
  let partial = null; // One resumable builder at a time, even after a camera reversal.
  const resident = new Map(); // id -> { scopeName, cx, cz, radius, lastFrame, bytes, meshes }
  const maxBytes = opts.maxResidentBytes ?? Number.MAX_SAFE_INTEGER;
  if (![maxResident, maxBytes].every(v => Number.isSafeInteger(v) && v >= 0)) throw RangeError('Invalid tile budget');
  let residentBytes = 0;
  let cameraX, cameraZ, evicting = false;

  const stats = {
    enqueued: 0,
    completed: 0,
    evicted: 0,
    rejected: 0,
    failed: 0,
    overruns: 0,
    maxOverrunMs: 0,
    lastPumpMs: 0,
  };

  function enqueueTask(id, cx, cz, radius, buildFn) {
    uploadQueue.push({ id, cx, cz, radius, fn: buildFn, done: false });
    stats.enqueued++;
  }

  // Call before attaching. False leaves ownership with the caller, which
  // must retain its fallback and release the refused resources.
  function registerResidentTile(id, scopeName, cx, cz, radius, meshes, bytes = 0) {
    if (evicting || resident.has(id) || !Number.isSafeInteger(bytes) || bytes < 0 || bytes > maxBytes || !maxResident) {
      stats.rejected++;
      return false;
    }
    const frame = ctx.state?.frame || 0;
    if (resident.size >= maxResident || bytes > maxBytes - residentBytes) {
      const candidates = [];
      let available = maxBytes - residentBytes;
      for (const [key, entry] of resident) {
        const d2 = (entry.cx - cameraX) ** 2 + (entry.cz - cameraZ) ** 2;
        if (!(d2 >= (entry.radius + keepPadM) ** 2)) continue; // unknown camera stays protected
        candidates.push({ key, entry, score: (frame - entry.lastFrame) * 1e6 + d2 });
        available += entry.bytes;
      }
      if (!candidates.length || available < bytes) {
        stats.rejected++;
        return false;
      }
      candidates.sort((a, b) => b.score - a.score);
      for (const {key, entry} of candidates) {
        evicting = true;
        try {
          for (const mesh of entry.meshes) ctx.scene?.remove?.(mesh);
          ctx.resources?.disposeScope?.(entry.scopeName);
        } finally { evicting = false; }
        resident.delete(key);
        residentBytes -= entry.bytes;
        stats.evicted++;
        if (resident.size < maxResident && bytes <= maxBytes - residentBytes) break;
      }
    }
    resident.set(id, {scopeName, cx, cz, radius, lastFrame: frame, bytes, meshes});
    residentBytes += bytes;
    return true;
  }

  /**
   * Execute up to `budgetMs` of camera-prioritized queued tile builds/uploads per frame.
   */
  function pump(camX, camZ, budgetMs = 2.0) {
    const t0 = performance.now();
    const curFrame = ctx.state?.frame || 0;

    cameraX = camX; cameraZ = camZ;
    if (resident.size > 0) {
      for (const entry of resident.values()) {
        const d2 = (entry.cx - camX) ** 2 + (entry.cz - camZ) ** 2;
        if (d2 <= (entry.radius + 1100) ** 2) entry.lastFrame = curFrame;
      }
    }

    if (!partial && uploadQueue.length === 0) {
      stats.lastPumpMs = 0;
      return 0;
    }

    let ran = 0;
    const kin = ctx.worldStreamer?.getKinematics?.() || null;
    const refX = kin?.leadActive ? (camX * 0.45 + kin.leadX * 0.55) : camX;
    const refZ = kin?.leadActive ? (camZ * 0.45 + kin.leadZ * 0.55) : camZ;
    function takeNearest() {
      // Pick highest-priority pending task toward active camera + velocity lookahead (O(Q))
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < uploadQueue.length; i++) {
        const t = uploadQueue[i];
        const dx = t.cx - refX, dz = t.cz - refZ;
        let sc = dx * dx + dz * dz;
        if (kin?.leadActive) {
          const cdx = t.cx - camX, cdz = t.cz - camZ;
          const dCam2 = cdx * cdx + cdz * cdz;
          if (dCam2 < sc) sc = dCam2;
        }
        if (sc < bestScore) { bestScore = sc; bestIdx = i; }
      }
      const task = uploadQueue[bestIdx];
      uploadQueue[bestIdx] = uploadQueue[uploadQueue.length - 1];
      uploadQueue.pop();
      return task;
    }
    const deadline = t0 + budgetMs;
    while (partial || uploadQueue.length) {
      const task = partial || takeNearest();
      if (!(budgetMs > 0) || performance.now() >= deadline) {
        partial = task; // reserve priority without invoking the callback
        break;
      }
      partial = null;
      try {
        // Explicit false = yielded, not mounted. No completion or shadow rescan yet.
        if (task.fn(deadline) === false) {
          partial = task;
          break;
        }
      } catch (e) {
        console.warn(`[TileStream:${task.id}] build failed:`, e);
        stats.failed++;
        continue;
      }
      stats.completed++;
      ran++;

      if (performance.now() - t0 >= budgetMs) break;
    }

    const elapsed = performance.now() - t0;
    stats.lastPumpMs = +elapsed.toFixed(2);
    if (elapsed > budgetMs) {
      stats.overruns++;
      stats.maxOverrunMs = Math.max(stats.maxOverrunMs, elapsed - budgetMs);
    }
    return ran;
  }

  function flushAll() {
    while (partial || uploadQueue.length) {
      const task = partial || uploadQueue.pop();
      partial = null;
      try {
        if (task.fn(Infinity) === false) {
          partial = task;
          return false;
        }
      } catch (e) {
        console.warn(`[TileStream:${task.id}] flush error:`, e);
        stats.failed++;
        continue;
      }
      stats.completed++;
    }
  }

  function getStats() {
    return {
      ...stats,
      queued: uploadQueue.length + Number(!!partial),
      inFlight: Number(!!partial),
      residentTiles: resident.size,
      residentBytes,
      maxResidentBytes: maxBytes,
      residentMB: +(residentBytes / 1048576).toFixed(2),
      maxResident,
    };
  }

  return {
    enqueueTask,
    registerResidentTile,
    pump,
    flushAll,
    getStats,
    get pendingCount() { return uploadQueue.length + Number(!!partial); },
  };
}

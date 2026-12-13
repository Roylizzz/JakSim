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
 * Guarantees O(k_visible) GPU/RAM residency via priority scheduling + LRU eviction,
 * and caps main-thread GPU buffer uploads to `budgetMs` per frame so pan/zoom never stutters.
 */
export function createTileStreamManager(ctx, opts = {}) {
  const mLite = !!ctx.CFG?.mobileLite;
  const mUltra = !!ctx.CFG?.memLean;
  const maxResident = opts.maxResident ?? (mUltra ? 12 : (mLite ? 20 : (ctx.GPU?.tier >= 2 ? 96 : ctx.GPU?.tier === 1 ? 64 : 36)));
  const keepPadM = mLite ? 520 : 900;
  const uploadQueue = []; // { id, cx, cz, radius, fn, done }
  let partial = null; // One resumable builder at a time, even after a camera reversal.
  const resident = new Map(); // id -> { scopeName, cx, cz, radius, lastFrame, bytes, meshes }
  const inFlight = new Set();
  const stats = {
    enqueued: 0,
    completed: 0,
    evicted: 0,
    residentTiles: 0,
    residentMB: 0,
    lastPumpMs: 0,
  };

  function enqueueTask(id, cx, cz, radius, buildFn) {
    uploadQueue.push({ id, cx, cz, radius, fn: buildFn, done: false });
    stats.enqueued++;
  }

  function registerResidentTile(id, scopeName, cx, cz, radius, meshes, bytes = 0) {
    resident.set(id, {
      scopeName,
      cx,
      cz,
      radius,
      lastFrame: ctx.state?.frame || 0,
      bytes,
      meshes,
    });
    stats.residentTiles = resident.size;
    stats.residentMB = +((stats.residentMB * 1048576 + bytes) / 1048576).toFixed(2);
  }

  function evictIfOverBudget(camX, camZ, curFrame) {
    if (resident.size <= maxResident) return 0;
    let evicted = 0;
    const candidates = [];
    for (const [id, entry] of resident) {
      const d2 = (entry.cx - camX) ** 2 + (entry.cz - camZ) ** 2;
      // Never evict tiles close to the active viewport
      if (d2 < (entry.radius + keepPadM) ** 2) continue;
      candidates.push({ id, entry, score: (curFrame - entry.lastFrame) * 1e6 + d2 });
    }
    candidates.sort((a, b) => b.score - a.score);
    const toDrop = Math.min(candidates.length, resident.size - maxResident);
    for (let i = 0; i < toDrop; i++) {
      const { id, entry } = candidates[i];
      for (let m = 0; m < entry.meshes.length; m++) {
        ctx.scene?.remove?.(entry.meshes[m]);
      }
      ctx.resources?.disposeScope?.(entry.scopeName);
      resident.delete(id);
      stats.evicted++;
      evicted++;
    }
    if (evicted > 0) {
      let totalB = 0;
      for (const e of resident.values()) totalB += e.bytes;
      stats.residentTiles = resident.size;
      stats.residentMB = +(totalB / 1048576).toFixed(2);
    }
    return evicted;
  }

  /**
   * Execute up to `budgetMs` of camera-prioritized queued tile builds/uploads per frame.
   */
  function pump(camX, camZ, budgetMs = 2.0) {
    const t0 = performance.now();
    const curFrame = ctx.state?.frame || 0;

    // Touch nearby resident tiles for LRU
    if (resident.size > 0) {
      for (const entry of resident.values()) {
        const d2 = (entry.cx - camX) ** 2 + (entry.cz - camZ) ** 2;
        if (d2 <= (entry.radius + 1100) ** 2) entry.lastFrame = curFrame;
      }
      if ((curFrame & 31) === 0) evictIfOverBudget(camX, camZ, curFrame);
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
      // Pick highest-priority pending task toward active camera + velocity lookahead (O(Q) where Q <= 220, < 0.01ms)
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
      partial = null;
      try {
        // Explicit false = yielded, not mounted. No completion or shadow rescan yet.
        if (task.fn(deadline) === false) {
          partial = task;
          break;
        }
      } catch (e) {
        console.warn(`[TileStream:${task.id}] build failed:`, e);
      }
      stats.completed++;
      ran++;

      if (performance.now() - t0 >= budgetMs) break;
    }

    stats.lastPumpMs = +(performance.now() - t0).toFixed(2);
    return ran;
  }

  function flushAll() {
    while (partial || uploadQueue.length) {
      const task = partial || uploadQueue.pop();
      partial = null;
      try { task.fn(Infinity); } catch (e) { console.warn(`[TileStream:${task.id}] flush error:`, e); }
      stats.completed++;
    }
  }

  function getStats() {
    return {
      ...stats,
      queued: uploadQueue.length + Number(!!partial),
      inFlight: inFlight.size,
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

/**
 * Spatial 64x64 build-progress field for JakSim's Tectonic Diorama Rise.
 *
 * Driven strictly by *currently visible* ColdStore waiting meshes (`frameWaiting`),
 * with a permanent `revealed` lock bitset so every district rises AT MOST ONCE per
 * session (never rebuilding on background LOD packs, evictions, or revisits!).
 *
 * Staggered vertex-shader tectonic phases:
 *   0.00 -> 0.34  roads, plazas, sidewalks, and water lift onto permanent baseplate
 *   0.14 -> 0.74  buildings & landmarks emerge rigidly from baseplate
 *   0.34 -> 0.56  vehicles, trains, and pedestrians appear onto locked roads
 *   0.62 -> 1.00  trees, palms, street lamps, and street props sprout from roots
 *   0.73 -> 0.88  shadows unlock cleanly ONLY once buildings reach finalized height
 */
export function createCityBuildField(opts = {}) {
  const x0 = opts.x0 ?? -5000;
  const z0 = opts.z0 ?? -4000;
  const w = Math.max(1, opts.w ?? 10000);
  const d = Math.max(1, opts.d ?? 10000);
  const size = opts.size ?? 64;
  const riseDurationSec = opts.riseDurationSec ?? 0.62;
  const totalCells = size * size;

  const data = new Uint8Array(totalCells);
  data.fill(255);
  const val = new Float32Array(totalCells);
  val.fill(1.0);
  // Permanent session reveal lock: once a cell is revealed at boot or completes pop-up, it NEVER resets to 0!
  const revealed = new Uint8Array(totalCells);
  const milestoneFlag = new Uint8Array(totalCells);

  // Per-frame count of visible (needed) cold meshes still decompressing per cell
  const frameWaiting = new Uint16Array(totalCells);
  const frameNeeded = new Uint16Array(totalCells);
  // Authoritative sub-zone build hold: prevents empty Stage-0 ground from prematurely rising & locking `revealed=1`
  // before a deferred West/South bespoke landmark sub-zone finishes building & staging!
  const regionHold = new Uint8Array(totalCells);
  const activeFlag = new Uint8Array(totalCells);
  const activeList = [];
  let shadowMilestonePending = false;

  const invW = size / w;
  const invD = size / d;
  const cellW = w / size;
  const cellD = d / size;
  const cellR = Math.hypot(cellW, cellD) * 0.6;
  const clampCell = (v) => (v < 0 ? 0 : v >= size ? size - 1 : v);

  function activate(idx) {
    if (!activeFlag[idx]) {
      activeFlag[idx] = 1;
      activeList.push(idx);
    }
  }

  function deactivate(idx) {
    if (!activeFlag[idx]) return;
    activeFlag[idx] = 0;
    const pos = activeList.indexOf(idx);
    if (pos >= 0) {
      activeList[pos] = activeList[activeList.length - 1];
      activeList.pop();
    }
  }

  function centerCell(cx, cz) {
    const ix = clampCell(Math.floor((cx - x0) * invW));
    const iz = clampCell(Math.floor((cz - z0) * invD));
    return iz * size + ix;
  }

  /** Exact center cell for a mesh (pad = 0 so background packing an off-screen neighbor NEVER bleeds into adjacent cells). */
  function sphereToCellBox(cx, cz) {
    const ix = clampCell(Math.floor((cx - x0) * invW));
    const iz = clampCell(Math.floor((cz - z0) * invD));
    return [ix, iz, ix, iz];
  }

  /**
   * Content-agnostic regional cell footprint for large procedural building/road chunks (radius >= 260 m),
   * bounded to <= 340 m so every cell inside a procedural district rises coherently alongside custom landmarks
   * while `markColdOffscreen`'s `revealed` & `isCellProtected` guards prevent any bleed into visible/boot regions.
   */
  function regionCellBox(cx, cz, radius = 0) {
    if (!(radius >= 160)) return sphereToCellBox(cx, cz);
    const rEff = Math.min(radius * 0.82, 460);
    return [
      clampCell(Math.floor((cx - rEff - x0) * invW)),
      clampCell(Math.floor((cz - rEff - z0) * invD)),
      clampCell(Math.floor((cx + rEff - x0) * invW)),
      clampCell(Math.floor((cz + rEff - z0) * invD)),
    ];
  }

  function cellCenterXZ(idx) {
    const iz = (idx / size) | 0;
    const ix = idx - iz * size;
    return [x0 + (ix + 0.5) * cellW, z0 + (iz + 0.5) * cellD];
  }

  /** Permanently lock all cells within `radius` of `(cx, cz)` as revealed (used at boot for the opening Monas viewport). */
  function lockRevealedRadius(cx, cz, radius) {
    const rEff = Math.max(0, radius) + cellR;
    const r2 = rEff * rEff;
    const ix0 = clampCell(Math.floor((cx - rEff - x0) * invW));
    const ix1 = clampCell(Math.floor((cx + rEff - x0) * invW));
    const iz0 = clampCell(Math.floor((cz - rEff - z0) * invD));
    const iz1 = clampCell(Math.floor((cz + rEff - z0) * invD));
    let dirty = false;
    for (let iz = iz0; iz <= iz1; iz++) {
      const ccz = z0 + (iz + 0.5) * cellD;
      const dz = ccz - cz;
      const row = iz * size;
      for (let ix = ix0; ix <= ix1; ix++) {
        const ccx = x0 + (ix + 0.5) * cellW;
        const dx = ccx - cx;
        if (dx * dx + dz * dz > r2) continue;
        const idx = row + ix;
        revealed[idx] = 1;
        milestoneFlag[idx] = 1;
        if (val[idx] < 1.0) {
          val[idx] = 1.0;
          dirty = true;
        }
        if (data[idx] !== 255) {
          data[idx] = 255;
          dirty = true;
        }
        deactivate(idx);
      }
    }
    return dirty;
  }

  /**
   * Called when an unvisited off-screen mesh is parked cold (`pack`).
   * Strictly ignores cells that are already `revealed` OR currently inside the protected camera frustum!
   */
  function markColdOffscreen(box, isCellProtected = null) {
    const [ix0, iz0, ix1, iz1] = box;
    let dirty = false;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * size;
      const cz = z0 + (iz + 0.5) * cellD;
      for (let ix = ix0; ix <= ix1; ix++) {
        const idx = row + ix;
        // Another packed mesh may overlap a rise already in progress.
        if (revealed[idx] || activeFlag[idx]) continue;
        if (isCellProtected) {
          const cx = x0 + (ix + 0.5) * cellW;
          if (isCellProtected(cx, cz, cellR + 80)) continue;
        }
        if (val[idx] > 0) {
          val[idx] = 0;
          data[idx] = 0;
          milestoneFlag[idx] = 0;
          dirty = true;
        }
        activate(idx);
      }
    }
    return dirty;
  }

  function minValForBox(box) {
    const [ix0, iz0, ix1, iz1] = box;
    let m = 1.0;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * size;
      for (let ix = ix0; ix <= ix1; ix++) {
        const v = val[row + ix];
        if (v < m) m = v;
      }
    }
    return m;
  }

  function consumeShadowMilestone() {
    if (!shadowMilestonePending) return false;
    shadowMilestonePending = false;
    return true;
  }

  function holdRegionBox(rx0, rz0, rx1, rz1, isCellProtected = null) {
    const ix0 = clampCell(Math.floor((rx0 - x0) * invW));
    const ix1 = clampCell(Math.floor((rx1 - x0) * invW));
    const iz0 = clampCell(Math.floor((rz0 - z0) * invD));
    const iz1 = clampCell(Math.floor((rz1 - z0) * invD));
    let dirty = false;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * size;
      const cz = z0 + (iz + 0.5) * cellD;
      for (let ix = ix0; ix <= ix1; ix++) {
        const idx = row + ix;
        if (revealed[idx]) continue;
        if (isCellProtected) {
          const cx = x0 + (ix + 0.5) * cellW;
          if (isCellProtected(cx, cz, cellR + 80)) continue;
        }
        if (regionHold[idx] < 255) regionHold[idx]++;
        if (val[idx] > 0) {
          val[idx] = 0;
          data[idx] = 0;
          milestoneFlag[idx] = 0;
          dirty = true;
        }
        activate(idx);
      }
    }
    return dirty;
  }

  function releaseRegionBox(rx0, rz0, rx1, rz1) {
    const ix0 = clampCell(Math.floor((rx0 - x0) * invW));
    const ix1 = clampCell(Math.floor((rx1 - x0) * invW));
    const iz0 = clampCell(Math.floor((rz0 - z0) * invD));
    const iz1 = clampCell(Math.floor((rz1 - z0) * invD));
    let released = 0;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * size;
      for (let ix = ix0; ix <= ix1; ix++) {
        const idx = row + ix;
        if (regionHold[idx] > 0) {
          regionHold[idx]--;
          released++;
        }
      }
    }
    return released;
  }

  /** Reset per-frame visible counters before ColdStore scans entries. */
  function beginFrame() {
    frameWaiting.fill(0);
    frameNeeded.fill(0);
  }

  /** Record a currently visible (`e.needed`) mesh and whether it is still waiting (`!gpu && !arrays`). */
  function noteVisibleMesh(box, isWaiting) {
    const [ix0, iz0, ix1, iz1] = box;
    for (let iz = iz0; iz <= iz1; iz++) {
      const row = iz * size;
      for (let ix = ix0; ix <= ix1; ix++) {
        const idx = row + ix;
        frameNeeded[idx]++;
        if (isWaiting) frameWaiting[idx]++;
      }
    }
  }

  /**
   * Advance active cells that are entering or inside the camera view (`isCellVisible(cx, cz, cellR + 110)`).
   * Off-screen unvisited cold cells stay cleanly parked at 0 until the camera approaches them.
   * Once any cell finishes rising (`val >= 0.999 && wait === 0`), it is permanently locked in `revealed`.
   */
  function step(dt, isCellVisible, snapReady = false) {
    const stepAmt = Math.max(0.001, Math.min(dt, 0.1) / riseDurationSec);
    let texDirty = false;
    let activeInView = false;

    for (let i = activeList.length - 1; i >= 0; i--) {
      const idx = activeList[i];
      if (revealed[idx]) {
        val[idx] = 1.0;
        if (data[idx] !== 255) { data[idx] = 255; texDirty = true; }
        activeFlag[idx] = 0;
        activeList[i] = activeList[activeList.length - 1];
        activeList.pop();
        continue;
      }
      const iz = (idx / size) | 0;
      const ix = idx - iz * size;
      const cx = x0 + (ix + 0.5) * cellW;
      const cz = z0 + (iz + 0.5) * cellD;
      // Prefetch warms geometry, but only the camera can start the first reveal.
      if (isCellVisible && !isCellVisible(cx, cz, cellR)) continue;

      const wait = frameWaiting[idx];
      const held = regionHold[idx] > 0;
      /* Atomic unified reveal: NEVER rise halfway (0.10 pancake or 0.42 stiff freeze!) while
         ANY mesh or deferred sub-zone in this cell is still loading. Hold cleanly at 0.0 until
         100% of the cell is GPU-ready, then rise in ONE unbroken organic wave (0.0 -> 1.0)! */
      const tgt = (held || wait > 0) ? 0.0 : 1.0;

      const prev = val[idx];
      let cur = prev;
      if (snapReady && tgt >= 0.999) {
        cur = 1.0;
      } else if (cur < tgt) {
        cur = Math.min(tgt, cur + stepAmt);
      }

      if (cur !== prev) {
        val[idx] = cur;
        const b = Math.max(0, Math.min(255, Math.round(cur * 255)));
        if (data[idx] !== b) {
          data[idx] = b;
          texDirty = true;
        }
        if (!milestoneFlag[idx] && cur >= 0.74) {
          milestoneFlag[idx] = 1;
          shadowMilestonePending = true;
        }
      }

      if (cur >= 0.999 && wait === 0 && !held) {
        val[idx] = 1.0;
        revealed[idx] = 1;
        milestoneFlag[idx] = 1;
        shadowMilestonePending = true;
        if (data[idx] !== 255) { data[idx] = 255; texDirty = true; }
        activeFlag[idx] = 0;
        activeList[i] = activeList[activeList.length - 1];
        activeList.pop();
      } else {
        activeInView = true;
      }
    }

    return { texDirty, activeInView, activeCount: activeList.length };
  }

  return {
    size,
    cellR,
    data,
    val,
    revealed,
    frameWaiting,
    frameNeeded,
    centerCell,
    sphereToCellBox,
    regionCellBox,
    cellCenterXZ,
    lockRevealedRadius,
    isRevealed: (idx) => revealed[idx] === 1,
    minValForBox,
    consumeShadowMilestone,
    markColdOffscreen,
    holdRegionBox,
    releaseRegionBox,
    beginFrame,
    noteVisibleMesh,
    step,
    getActiveCount: () => activeList.length,
  };
}

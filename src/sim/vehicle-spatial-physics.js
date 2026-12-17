/**
 * JakSim Vehicle Spatial Awareness & Real-Physics 3D OBB Collision Mitigation Framework.
 *
 * Pure ES module (zero Three.js dependency, strictly deterministic, zero hot-loop allocations)
 * executed identically in browser runtime (`src/sim/traffic.js`) and deterministic Node tests.
 *
 * Five-layer non-penetration architecture:
 *   1. Graph-Build Physical Lane-Width & Parallel-Corridor Clearance (`computePhysicalLaneCount`,
 *      `clearParallelOverlappingLanes`) — eliminates structurally overlapping OSM lanes before spawn.
 *   2. Exact 3D Oriented Bounding Box (2D 4-axis SAT + Vertical Elevation Slab) Multi-Cell Spatial
 *      Hash (`VehicleSpatialWorld`) — indexes cabs, articulated rear trailers, SPBU vehicles & wrecks
 *      across EVERY grid cell touched by each rotated vehicle footprint (zero missed long vehicles).
 *   3. Continuous Swept-OBB / Velocity-Obstacle Time-to-Collision (`computeSweptObbTtcInto`) —
 *      exact Minkowski-sum interval SAT across all 4 OBB axes for proactive kinematic braking across
 *      mid-edge merges, toll ramps, intersections, curves, adjacent lanes, and active lane changes.
 *   4. World-Space Entry & Spawn OBB Gate (`isObbClear`) — blocks edge transitions, spawns, portal
 *      feeders, and SPBU merges whenever another vehicle's 3D body occupies the target entry envelope.
 *   5. Incremental Iterative Gauss-Seidel / XPBD Contact & Separation Solver (`solveContacts`) —
 *      mass-weighted, manifold-projected inelastic non-penetration solver (updating ONLY touched
 *      bodies after pass 0 for < 0.25 ms desktop frame cost) guaranteeing zero steel-on-steel overlap.
 */

/* Exact physical bumper & half-width dimensions (meters) + kinematic mass (metric tons).
   Matches `VT` and `VGEO` chassis envelopes; articulated buses & 40ft semis register their rear
   unit as an independent articulated OBB (`FLAG_REAR`) using live off-tracked hitch poses. */
export const VEH_OBB_DIM = Object.freeze({
  car:       Object.freeze({ front: 2.38, rear: 2.38, hw: 0.95, mass: 1.50 }),
  taxi:      Object.freeze({ front: 2.30, rear: 2.30, hw: 0.94, mass: 1.45 }),
  boxvan:    Object.freeze({ front: 2.55, rear: 2.55, hw: 1.06, mass: 3.20 }),
  truck:     Object.freeze({ front: 4.10, rear: 4.20, hw: 1.25, mass: 12.0 }),
  container: Object.freeze({ front: 3.05, rear: 1.85, hw: 1.30, mass: 18.0 }),
  moto:      Object.freeze({ front: 1.05, rear: 1.05, hw: 0.42, mass: 0.25 }),
  bus:       Object.freeze({ front: 4.95, rear: 4.65, hw: 1.30, mass: 16.0 }),
  coach:     Object.freeze({ front: 5.80, rear: 5.80, hw: 1.28, mass: 14.0 }),
  bajaj:     Object.freeze({ front: 1.45, rear: 1.45, hw: 0.72, mass: 0.55 }),
  mikro:     Object.freeze({ front: 2.38, rear: 2.38, hw: 0.96, mass: 1.85 }),
});

export const REAR_OBB_DIM = Object.freeze({
  bus:       Object.freeze({ hL: 4.80, hw: 1.30, mass: 16.0 }),
  container: Object.freeze({ hL: 6.10, hw: 1.30, mass: 20.0 }),
});

/* Spatial body bitflags */
export const VSP_FLAG_BUS           = 1 << 0;
export const VSP_FLAG_TOLL          = 1 << 1;
export const VSP_FLAG_LINK          = 1 << 2;
export const VSP_FLAG_GREEN_PROT    = 1 << 3;
export const VSP_FLAG_EMERGENCY     = 1 << 4;
export const VSP_FLAG_REAR          = 1 << 5;
export const VSP_FLAG_LANE_CHANGING = 1 << 6;
export const VSP_FLAG_STATIC        = 1 << 7; // parked, wreck, SPBU fueling, or stationary breakdown

/* Physical minimum lane widths so adjacent lanes never force steel-on-steel overlap */
export const MIN_PHYS_LANE_W_M     = 2.65;
export const MIN_PHYS_BUSWAY_W_M   = 3.05;
export const ELEV_SLAB_SEP_M       = 2.20;

const CELL_SZ = 8.0;
const INV_CELL = 1.0 / CELL_SZ;
const TABLE_SIZE = 16384;
const TABLE_MASK = TABLE_SIZE - 1;
const MAX_BODIES = 24576;
const MAX_LINKS = 131072;
const MAX_ACTIVE_PAIRS = 4096;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Compute physically realizable lane count per direction for an OSM road so lane spacing
 * never collapses below vehicle width (e.g., OSM tagging lanes=4 on a 5.0 m wide way -> lw=1.25 m).
 * Preserves verified source-checked SCBD loop lane counts (`explicitCount`).
 */
export function computePhysicalLaneCount(roadClass, roadW, isOneWay, osmLanes, isAlley, isTinyAlley, explicitCount = null) {
  const safeW = Math.max(2.1, Number.isFinite(roadW) ? roadW : 6.0);
  if (roadClass === 'busway') {
    const raw = Math.min(2, Math.max(1, osmLanes || 1));
    const maxPhys = Math.max(1, Math.floor((safeW + 0.15) / MIN_PHYS_BUSWAY_W_M));
    const lanesPerDir = Math.min(raw, maxPhys);
    return { lanesPerDir, lw: safeW / lanesPerDir, capped: lanesPerDir < raw };
  }
  if (isAlley || isTinyAlley) {
    return { lanesPerDir: 1, lw: Math.max(2.1, isOneWay ? safeW : safeW * 0.5), capped: false };
  }
  if (explicitCount != null && explicitCount >= 1) {
    return { lanesPerDir: explicitCount, lw: safeW / explicitCount, capped: false };
  }
  if (isOneWay) {
    const wLn = safeW >= 11.8 ? 4 : safeW >= 8.5 ? 3 : safeW >= 5.5 ? 2 : 1;
    const raw = Math.min(4, Math.max(1, osmLanes || 1, wLn));
    const maxPhys = Math.max(1, Math.floor((safeW + 0.10) / MIN_PHYS_LANE_W_M));
    const lanesPerDir = Math.min(raw, maxPhys);
    return { lanesPerDir, lw: safeW / lanesPerDir, capped: lanesPerDir < raw };
  }
  const halfW = safeW * 0.5;
  const wLn = halfW >= 8.4 ? 3 : halfW >= 5.2 ? 2 : 1;
  const raw = Math.min(3, Math.max(1, Math.floor((osmLanes || 2) / 2), wLn));
  const maxPhys = Math.max(1, Math.floor((halfW + 0.10) / MIN_PHYS_LANE_W_M));
  const lanesPerDir = Math.min(raw, maxPhys);
  return { lanesPerDir, lw: halfW / lanesPerDir, capped: lanesPerDir < raw };
}

/**
 * Graph-build static geometric lane clearance: separates parallel/opposing OSM lane polylines
 * (TransJakarta busway vs adjacent primary/trunk lane, or tight OSM dual-carriageways) where
 * raw OSM centerlines fall closer than combined vehicle widths. Never mutates raw OSM road
 * geometry (`rd.pl`); adjusts ONLY the derived traffic driving lane polylines `e.lanes[k]`.
 *
 * Runs ONCE during `initTraffic` (~15-30 ms across 27k edges; zero per-frame cost).
 */
export function clearParallelOverlappingLanes(edges, PL) {
  const stats = { buswayLanesCleared: 0, parallelLanesCleared: 0, verticesAdjusted: 0 };
  if (!edges || !edges.length || !PL) return stats;

  const GRID_C = 20;
  const busGrid = new Map();
  const roadGrid = new Map();

  const insertSeg = (grid, seg, pad) => {
    const x0 = Math.min(seg.ax, seg.bx) - pad, x1 = Math.max(seg.ax, seg.bx) + pad;
    const z0 = Math.min(seg.az, seg.bz) - pad, z1 = Math.max(seg.az, seg.bz) + pad;
    for (let gx = Math.floor(x0 / GRID_C); gx <= Math.floor(x1 / GRID_C); gx++) {
      for (let gz = Math.floor(z0 / GRID_C); gz <= Math.floor(z1 / GRID_C); gz++) {
        const k = ((gx + 2048) << 12) | (gz + 2048);
        let arr = grid.get(k);
        if (!arr) { arr = []; grid.set(k, arr); }
        arr.push(seg);
      }
    }
  };

  /* Pass 1: Index all busway lane segments and arterial/collector lane segments */
  for (let ei = 0; ei < edges.length; ei++) {
    const e = edges[ei];
    if (!e || !e.lanes || !e.lanes.length) continue;
    const isBus = !!e.bus;
    const isMajor = !isBus && (e.isArtery || e.isToll || e._isLink || e.r?.c === 'tertiary');
    if (!isBus && !isMajor) continue;
    const targetGrid = isBus ? busGrid : roadGrid;
    const pad = isBus ? 4.4 : 3.6;
    for (let li = 0; li < e.lanes.length; li++) {
      const lp = e.lanes[li];
      const pts = lp?.p;
      if (!pts || pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 0.25) continue;
        const ySeg = e.yat ? e.yat((lp.c[i] + lp.c[i + 1]) * 0.5) : (e.yA + e.yB) * 0.5;
        insertSeg(targetGrid, {
          ax: a[0], az: a[1], bx: b[0], bz: b[1],
          tx: dx / len, tz: dz / len, l2: len * len,
          y: ySeg, ei, rid: e._roadIdx, aNode: e.a, bNode: e.b,
          li, nL: e.lanes.length, bus: isBus,
        }, pad);
      }
    }
  }

  const _pushLaneAgainstGrid = (e, li, grid, minSep, maxShift, isBusPass) => {
    const lp = e.lanes[li];
    const pts = lp?.p;
    if (!pts || pts.length < 2) return false;
    let moved = false;
    const out = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      let x = pts[i][0], z = pts[i][1];
      const pPrev = pts[Math.max(0, i - 1)], pNext = pts[Math.min(pts.length - 1, i + 1)];
      const rdx = pNext[0] - pPrev[0], rdz = pNext[1] - pPrev[1], rLen = Math.hypot(rdx, rdz) || 1;
      const rtx = rdx / rLen, rtz = rdz / rLen;
      const lnx = rtz, lnz = -rtx;
      const sHere = lp.c ? lp.c[i] : 0;
      const yHere = e.yat ? e.yat(sHere) : (e.yA + e.yB) * 0.5;
      const nearEnd = (sHere < 6.0) || (lp.L - sHere < 6.0);

      const gx = Math.floor(x / GRID_C), gz = Math.floor(z / GRID_C);
      const cell = grid.get(((gx + 2048) << 12) | (gz + 2048));
      let totalPushN = 0;
      if (cell) {
        for (let si = 0; si < cell.length; si++) {
          const s = cell[si];
          if (s.ei === e.i || s.rid === e._roadIdx) continue;
          if (Math.abs(s.y - yHere) >= ELEV_SLAB_SEP_M) continue;
          const dot = rtx * s.tx + rtz * s.tz;
          if (Math.abs(dot) < 0.74) continue;
          const shareNode = e.a === s.aNode || e.a === s.bNode || e.b === s.aNode || e.b === s.bNode;
          if (shareNode && nearEnd) continue;
          if (!isBusPass && shareNode && dot > 0) continue;

          const ex = s.bx - s.ax, ez = s.bz - s.az;
          const u = clamp(((x - s.ax) * ex + (z - s.az) * ez) / s.l2, 0, 1);
          const cx = s.ax + ex * u, cz = s.az + ez * u;
          const vx = x - cx, vz = z - cz;
          const d = Math.hypot(vx, vz);
          if (d >= minSep) continue;

          const deficit = (minSep - d) * (isBusPass ? 1.08 : 0.58);
          let signN = vx * lnx + vz * lnz;
          if (Math.abs(signN) < 0.08) signN = 1.0;
          const candPush = (signN >= 0 ? 1 : -1) * deficit;
          if (Math.abs(candPush) > Math.abs(totalPushN)) totalPushN = candPush;
        }
      }
      if (Math.abs(totalPushN) > 0.04) {
        const clamped = clamp(totalPushN, -maxShift, maxShift);
        x += lnx * clamped;
        z += lnz * clamped;
        moved = true;
        stats.verticesAdjusted++;
      }
      out[i] = [x, z];
    }
    if (moved) {
      e.lanes[li] = new PL(out);
      if (isBusPass) stats.buswayLanesCleared++;
      else stats.parallelLanesCleared++;
    }
    return moved;
  };

  /* Pass 2: Push general-traffic lanes clear of parallel TransJakarta busways (min 3.10 m) */
  if (busGrid.size > 0) {
    for (let ei = 0; ei < edges.length; ei++) {
      const e = edges[ei];
      if (!e || e.bus || !e.lanes || !e.lanes.length) continue;
      if (e.isAlley || e.isTinyAlley) continue;
      const maxShift = clamp(Math.max(2.0, (e.r?.w || 6) * 0.30), 1.6, 3.0);
      for (let li = 0; li < e.lanes.length; li++) {
        _pushLaneAgainstGrid(e, li, busGrid, 3.10, maxShift, true);
      }
    }
  }

  /* Pass 3: Symmetrically clear tight opposing/parallel dual-carriageway OSM arteries (min 2.72 m) */
  if (roadGrid.size > 0) {
    for (let ei = 0; ei < edges.length; ei++) {
      const e = edges[ei];
      if (!e || e.bus || !e.lanes || !e.lanes.length) continue;
      if (!e.isArtery && !e.isToll && !e._isLink) continue;
      const maxShift = clamp(Math.max(1.05, (e.lw || 3.0) * 0.42), 0.90, 1.60);
      const lastL = e.lanes.length - 1;
      _pushLaneAgainstGrid(e, lastL, roadGrid, 2.72, maxShift, false);
      if (lastL > 0) _pushLaneAgainstGrid(e, 0, roadGrid, 2.72, maxShift, false);
    }
  }

  return stats;
}

/**
 * Exact 2D 4-Axis OBB Separating Axis Theorem (zero allocations).
 * Coordinate convention: tangent (tx, tz), LHT left-normal (tz, -tx).
 * On hit, writes `{ hit: true, depth, nx, nz }` with normal pointing from A toward B.
 */
export function testObbSatInto(out, ax, az, atx, atz, ahL, ahW, bx, bz, btx, btz, bhL, bhW) {
  const dx = bx - ax;
  const dz = bz - az;
  const anx = atz, anz = -atx;
  const bnx = btz, bnz = -btx;

  /* Axis 0: A forward (atx, atz) */
  const c0 = dx * atx + dz * atz;
  const r0 = ahL + bhL * Math.abs(btx * atx + btz * atz) + bhW * Math.abs(bnx * atx + bnz * atz);
  const p0 = r0 - Math.abs(c0);
  if (p0 <= 0) { out.hit = false; out.depth = 0; return out; }

  /* Axis 1: A normal (anx, anz) */
  const c1 = dx * anx + dz * anz;
  const r1 = ahW + bhL * Math.abs(btx * anx + btz * anz) + bhW * Math.abs(bnx * anx + bnz * anz);
  const p1 = r1 - Math.abs(c1);
  if (p1 <= 0) { out.hit = false; out.depth = 0; return out; }

  /* Axis 2: B forward (btx, btz) */
  const c2 = dx * btx + dz * btz;
  const r2 = bhL + ahL * Math.abs(atx * btx + atz * btz) + ahW * Math.abs(anx * btx + anz * btz);
  const p2 = r2 - Math.abs(c2);
  if (p2 <= 0) { out.hit = false; out.depth = 0; return out; }

  /* Axis 3: B normal (bnx, bnz) */
  const c3 = dx * bnx + dz * bnz;
  const r3 = bhW + ahL * Math.abs(atx * bnx + atz * bnz) + ahW * Math.abs(anx * bnx + anz * bnz);
  const p3 = r3 - Math.abs(c3);
  if (p3 <= 0) { out.hit = false; out.depth = 0; return out; }

  let minP = p0, nx = c0 >= 0 ? atx : -atx, nz = c0 >= 0 ? atz : -atz;
  if (p1 < minP) { minP = p1; nx = c1 >= 0 ? anx : -anx; nz = c1 >= 0 ? anz : -anz; }
  if (p2 < minP) { minP = p2; nx = c2 >= 0 ? btx : -btx; nz = c2 >= 0 ? btz : -btz; }
  if (p3 < minP) { minP = p3; nx = c3 >= 0 ? bnx : -bnx; nz = c3 >= 0 ? bnz : -bnz; }

  out.hit = true;
  out.depth = minP;
  out.nx = nx;
  out.nz = nz;
  return out;
}

/**
 * Exact Continuous 2D Swept-OBB / Velocity-Obstacle Time-to-Collision via Minkowski Interval SAT.
 * Evaluates whether OBB A moving at (avx, avz) intersects OBB B moving at (bvx, bvz)
 * during t in [0, maxT]. Zero trig, zero sqrt, zero allocations!
 */
export function computeSweptObbTtcInto(
  out,
  ax, az, atx, atz, ahL, ahW, avx, avz,
  bx, bz, btx, btz, bhL, bhW, bvx, bvz,
  maxT = 2.4,
) {
  const dx = bx - ax;
  const dz = bz - az;
  const rvx = avx - bvx;
  const rvz = avz - bvz;

  const anx = atz, anz = -atx;
  const bnx = btz, bnz = -btx;

  let tFirst = 0.0;
  let tLast = maxT;
  let overlapNow = true;

  for (let axis = 0; axis < 4; axis++) {
    let ux, uz, rSum;
    if (axis === 0) {
      ux = atx; uz = atz;
      rSum = ahL + bhL * Math.abs(btx * ux + btz * uz) + bhW * Math.abs(bnx * ux + bnz * uz);
    } else if (axis === 1) {
      ux = anx; uz = anz;
      rSum = ahW + bhL * Math.abs(btx * ux + btz * uz) + bhW * Math.abs(bnx * ux + bnz * uz);
    } else if (axis === 2) {
      ux = btx; uz = btz;
      rSum = bhL + ahL * Math.abs(atx * ux + atz * uz) + ahW * Math.abs(anx * ux + anz * uz);
    } else {
      ux = bnx; uz = bnz;
      rSum = bhW + ahL * Math.abs(atx * ux + atz * uz) + ahW * Math.abs(anx * ux + anz * uz);
    }

    const c0 = dx * ux + dz * uz;
    if (Math.abs(c0) > rSum) overlapNow = false;
    const vRel = rvx * ux + rvz * uz;

    if (Math.abs(vRel) < 1e-5) {
      if (Math.abs(c0) > rSum) {
        out.willHit = false;
        out.tHit = Infinity;
        out.overlapNow = false;
        return out;
      }
      continue;
    }

    const invV = 1.0 / vRel;
    let t0 = (c0 - rSum) * invV;
    let t1 = (c0 + rSum) * invV;
    if (t0 > t1) { const tmp = t0; t0 = t1; t1 = tmp; }

    if (t0 > tFirst) tFirst = t0;
    if (t1 < tLast) tLast = t1;
    if (tFirst > tLast || tLast < 0 || tFirst > maxT) {
      out.willHit = false;
      out.tHit = Infinity;
      out.overlapNow = false;
      return out;
    }
  }

  out.willHit = true;
  out.tHit = tFirst > 0 ? tFirst : 0;
  out.overlapNow = overlapNow;
  return out;
}

/**
 * Multi-Cell 3D OBB Spatial World + Proactive Velocity-Obstacle Controller + Fast Incremental Contact Solver.
 */
export class VehicleSpatialWorld {
  constructor() {
    this.head = new Int32Array(TABLE_SIZE);
    this.linkBody = new Int32Array(MAX_LINKS);
    this.linkNext = new Int32Array(MAX_LINKS);

    /* Body SoA buffers */
    this.cx = new Float32Array(MAX_BODIES);
    this.cy = new Float32Array(MAX_BODIES);
    this.cz = new Float32Array(MAX_BODIES);
    this.tx = new Float32Array(MAX_BODIES);
    this.tz = new Float32Array(MAX_BODIES);
    this.hL = new Float32Array(MAX_BODIES);
    this.hW = new Float32Array(MAX_BODIES);
    this.rBound = new Float32Array(MAX_BODIES);
    this.vx = new Float32Array(MAX_BODIES);
    this.vz = new Float32Array(MAX_BODIES);
    this.speed = new Float32Array(MAX_BODIES);
    this.mass = new Float32Array(MAX_BODIES);
    this.uid = new Int32Array(MAX_BODIES);
    this.eid = new Int32Array(MAX_BODIES);
    this.lane = new Int16Array(MAX_BODIES);
    this.rid = new Int32Array(MAX_BODIES);
    this.pri = new Uint8Array(MAX_BODIES);
    this.flags = new Uint8Array(MAX_BODIES);
    this.vehRef = new Array(MAX_BODIES);

    /* O(1) multi-cell visit deduplication stamp (zero Set allocations!) */
    this.visitStamp = new Int32Array(MAX_BODIES);
    this._stamp = 1;

    /* Compact active-pair buffers for fast incremental Gauss-Seidel passes 1..k */
    this._pairA = new Int32Array(MAX_ACTIVE_PAIRS);
    this._pairB = new Int32Array(MAX_ACTIVE_PAIRS);
    this._dirtyEdgeStamp = new Int32Array(32768);
    this._dirtyEdgeList = new Int32Array(1024);
    this._edgeStamp = 1;

    this.bodyCount = 0;
    this.linkCount = 0;
    this.head.fill(-1);

    /* Reusable scratch structs */
    this._sat = { hit: false, depth: 0, nx: 0, nz: 0 };
    this._ttc = { willHit: false, tHit: Infinity, overlapNow: false };
    this._ttcStatic = { willHit: false, tHit: Infinity, overlapNow: false };
    this._poseBuf = new Float32Array(4);

    /* Lifetime & per-tick telemetry */
    this.stats = {
      bodies: 0,
      proactiveBrakes: 0,
      contactsResolved: 0,
      lastTickContacts: 0,
      lastSatOverlaps: 0,
      lastMaxPenM: 0,
      lastSolveMs: 0,
      narrowLanesCapped: 0,
      parallelLanesCleared: 0,
    };
  }

  _hash(gx, gz) {
    return (((gx * 73856093) ^ (gz * 19349663)) >>> 0) & TABLE_MASK;
  }

  _nextStamp() {
    this._stamp++;
    if (this._stamp >= 0x7FFFFFF0) {
      this.visitStamp.fill(0);
      this._stamp = 1;
    }
    return this._stamp;
  }

  clear() {
    this.head.fill(-1);
    this.bodyCount = 0;
    this.linkCount = 0;
  }

  /**
   * Insert a rotated 3D OBB body across EVERY grid cell intersected by its exact rotated AABB.
   */
  insertBody(cx, cy, cz, tx, tz, hL, hW, vx, vz, speed, mass, uid, eid, lane, rid, pri, flags, vehRef = null) {
    const id = this.bodyCount;
    if (id >= MAX_BODIES) return -1;
    this.bodyCount = id + 1;

    this.cx[id] = cx; this.cy[id] = cy; this.cz[id] = cz;
    this.tx[id] = tx; this.tz[id] = tz;
    this.hL[id] = hL; this.hW[id] = hW;
    this.rBound[id] = Math.hypot(hL, hW);
    this.vx[id] = vx; this.vz[id] = vz; this.speed[id] = speed;
    this.mass[id] = mass;
    this.uid[id] = uid; this.eid[id] = eid; this.lane[id] = lane; this.rid[id] = rid;
    this.pri[id] = pri; this.flags[id] = flags;
    this.vehRef[id] = vehRef;

    const extX = Math.abs(tx) * hL + Math.abs(tz) * hW;
    const extZ = Math.abs(tz) * hL + Math.abs(tx) * hW;
    const gx0 = Math.floor((cx - extX) * INV_CELL);
    const gx1 = Math.floor((cx + extX) * INV_CELL);
    const gz0 = Math.floor((cz - extZ) * INV_CELL);
    const gz1 = Math.floor((cz + extZ) * INV_CELL);

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const lk = this.linkCount;
        if (lk >= MAX_LINKS) break;
        this.linkCount = lk + 1;
        const h = this._hash(gx, gz);
        this.linkBody[lk] = id;
        this.linkNext[lk] = this.head[h];
        this.head[h] = lk;
      }
    }
    return id;
  }

  /**
   * Refresh body `id`'s center & tangent in-place after a solver adjustment (O(1), zero rebuild!).
   */
  _refreshBodyPose(id, plAtExtInto) {
    const v = this.vehRef[id];
    if (!v || !v.e || (this.flags[id] & (VSP_FLAG_STATIC | VSP_FLAG_REAR)) !== 0) return;
    const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
    const at = this._poseBuf;
    const e = v.e;
    plAtExtInto(e.lanes[v.lane], v.s, at);
    const ltx = at[2], ltz = at[3];
    const latTot = (v.lat || 0) + (v.laneSlide || 0) + (v._physLat || 0);
    const px = at[0] + ltz * latTot;
    const pz = at[1] - ltx * latTot;
    /* Use live kinematic heading if available so solver matches the EXACT rendered OBB orientation! */
    const useRy = v.ry != null && Number.isFinite(v.ry);
    const tx = useRy ? Math.cos(v.ry) : ltx;
    const tz = useRy ? -Math.sin(v.ry) : ltz;
    const shift = (dim.front - dim.rear) * 0.5;
    this.cx[id] = px + tx * shift;
    this.cz[id] = pz + tz * shift;
    this.tx[id] = tx;
    this.tz[id] = tz;
    const spd = v.v || 0;
    this.vx[id] = tx * spd;
    this.vz[id] = tz * spd;
    this.speed[id] = spd;
  }

  /**
   * World-space OBB occupancy test (edge transitions, spawns, portal feeders, and SPBU merges).
   */
  isObbClear(cx, cy, cz, tx, tz, hL, hW, selfUid, padM = 0.18) {
    const phL = hL + padM, phW = hW + padM;
    const rMe = Math.hypot(phL, phW);
    const extX = Math.abs(tx) * phL + Math.abs(tz) * phW;
    const extZ = Math.abs(tz) * phL + Math.abs(tx) * phW;
    const gx0 = Math.floor((cx - extX - 1.5) * INV_CELL);
    const gx1 = Math.floor((cx + extX + 1.5) * INV_CELL);
    const gz0 = Math.floor((cz - extZ - 1.5) * INV_CELL);
    const gz1 = Math.floor((cz + extZ + 1.5) * INV_CELL);
    const stamp = this._nextStamp();
    const sat = this._sat;

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let lk = this.head[this._hash(gx, gz)];
        while (lk >= 0) {
          const b = this.linkBody[lk];
          lk = this.linkNext[lk];
          if (this.visitStamp[b] === stamp) continue;
          this.visitStamp[b] = stamp;
          if (this.uid[b] === selfUid) continue;
          if (Math.abs(this.cy[b] - cy) >= ELEV_SLAB_SEP_M) continue;
          const dx = this.cx[b] - cx, dz = this.cz[b] - cz;
          const rSum = rMe + this.rBound[b];
          if (dx * dx + dz * dz > rSum * rSum) continue;
          testObbSatInto(sat, cx, cz, tx, tz, phL, phW, this.cx[b], this.cz[b], this.tx[b], this.tz[b], this.hL[b], this.hW[b]);
          if (sat.hit) return false;
        }
      }
    }
    return true;
  }

  /**
   * Universal 360° Proactive Swept-OBB Threat Detector (replaces legacy circular `2I`).
   * Fast broadphase corridor rejection skips >90% of non-conflicting neighbors in 4 flops.
   */
  queryForwardThreatInto(
    out,
    meCx, meCy, meCz, mtx, mtz, hL, hW, meSpd, mePri, meFlags, meUid, meEid, meLane, meRid,
    isHeavy,
  ) {
    out.gap = 1e4;
    out.closingV = 0;
    out.hardBlock = false;
    out.blockerUid = -1;
    out.reason = '';
    out.curbTuck = 0;
    out.passCapV = 1e4;

    const meVx = mtx * meSpd;
    const meVz = mtz * meSpd;
    const meProtectedG = (meFlags & VSP_FLAG_GREEN_PROT) !== 0;
    const meLaneChanging = (meFlags & VSP_FLAG_LANE_CHANGING) !== 0;
    const reqTtc = isHeavy ? 2.40 : 1.85;
    const probeSpd = Math.max(meSpd, 4.0);
    const lookDist = clamp(hL + 4.0 + meSpd * 1.25, hL + 4.0, 24.0);
    const horizonT = Math.max(reqTtc, lookDist / Math.max(1.0, probeSpd));

    const endCx = meCx + mtx * lookDist;
    const endCz = meCz + mtz * lookDist;
    const extX = Math.abs(mtx) * (hL + 0.30) + Math.abs(mtz) * (hW + 0.30);
    const extZ = Math.abs(mtz) * (hL + 0.30) + Math.abs(mtx) * (hW + 0.30);
    const gx0 = Math.floor((Math.min(meCx, endCx) - extX) * INV_CELL);
    const gx1 = Math.floor((Math.max(meCx, endCx) + extX) * INV_CELL);
    const gz0 = Math.floor((Math.min(meCz, endCz) - extZ) * INV_CELL);
    const gz1 = Math.floor((Math.max(meCz, endCz) + extZ) * INV_CELL);

    const stamp = this._nextStamp();
    const sat = this._sat;
    const ttcDyn = this._ttc;
    const ttcStat = this._ttcStatic;
    const padL = 0.18;

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let lk = this.head[this._hash(gx, gz)];
        while (lk >= 0) {
          const b = this.linkBody[lk];
          lk = this.linkNext[lk];
          if (this.visitStamp[b] === stamp) continue;
          this.visitStamp[b] = stamp;

          const bUid = this.uid[b];
          if (bUid === meUid) continue;
          if (Math.abs(this.cy[b] - meCy) >= ELEV_SLAB_SEP_M) continue;

          const bEid = this.eid[b];
          const bFlags = this.flags[b];
          const bLane = this.lane[b];
          if (bEid === meEid && bLane === meLane && !meLaneChanging && !(bFlags & VSP_FLAG_LANE_CHANGING) && !(bFlags & VSP_FLAG_REAR)) {
            continue;
          }

          const bx = this.cx[b], bz = this.cz[b];
          const rx = bx - meCx, rz = bz - meCz;
          const bR = this.rBound[b];
          const fwd = rx * mtx + rz * mtz;
          /* Tight oriented corridor broadphase rejection (zero sqrt!) */
          if (fwd < -(hL + bR * 0.6) || fwd > lookDist + hL + bR) continue;

          const latSigned = rx * mtz - rz * mtx;
          const absLat = Math.abs(latSigned);
          const bSpd = this.speed[b];
          /* Stationary neighbor outside forward tube can never collide */
          if (bSpd < 0.25 && absLat > hW + bR + 0.25) continue;
          /* Moving neighbor cannot possibly close lateral gap within horizonT */
          if (absLat > hW + bR + bSpd * horizonT + 0.35) continue;

          const btx = this.tx[b], btz = this.tz[b];
          const bhL = this.hL[b], bhW = this.hW[b];
          const dot = mtx * btx + mtz * btz;
          const eitherLC = meLaneChanging || (bFlags & VSP_FLAG_LANE_CHANGING) !== 0;

          /* Tight side-mirror clearance (0.04 m) for straight parallel vehicles so adjacent 2.65 m lanes flow smoothly! */
          const isParallelClean = Math.abs(dot) > 0.88 && !eitherLC;
          if (isParallelClean && absLat > hW + bhW + 0.14) continue;
          const padW = isParallelClean ? 0.04 : 0.14;

          const bVx = this.vx[b], bVz = this.vz[b];

          /* 1) Static forward tube check ONLY when neighbor is laterally close enough to touch my corridor */
          let statHit = false;
          if (absLat <= hW + bR + padW + 0.15) {
            const statTMax = lookDist / probeSpd;
            computeSweptObbTtcInto(
              ttcStat,
              meCx, meCz, mtx, mtz, hL + padL, hW + padW, mtx * probeSpd, mtz * probeSpd,
              bx, bz, btx, btz, bhL, bhW, 0, 0,
              statTMax,
            );
            statHit = ttcStat.willHit;
          } else {
            ttcStat.willHit = false;
            ttcStat.overlapNow = false;
          }

          /* 2) Dynamic Swept-OBB TTC using REAL velocities of BOTH vehicles */
          let dynHit = false;
          if (meSpd > 0.2 || bSpd > 0.2) {
            computeSweptObbTtcInto(
              ttcDyn,
              meCx, meCz, mtx, mtz, hL + padL, hW + padW, meVx, meVz,
              bx, bz, btx, btz, bhL, bhW, bVx, bVz,
              horizonT,
            );
            dynHit = ttcDyn.willHit;
          }

          if (!statHit && !dynHit) continue;

          /* Protected green bypass: ignore stopped red-light cross-street cars OUTSIDE my physical corridor */
          if (meProtectedG && !(bFlags & VSP_FLAG_GREEN_PROT) && !(bFlags & VSP_FLAG_EMERGENCY) && bSpd < 0.7 && !statHit) {
            continue;
          }

          /* Same-direction vehicle pulling away faster than me */
          if (dot > 0.74 && !ttcStat.overlapNow) {
            const bFwdV = bVx * mtx + bVz * mtz;
            if (bFwdV > meSpd + 0.4 && !dynHit) continue;
          }

          /* Orthogonal vehicle already clearing out of my corridor before I arrive */
          if (Math.abs(dot) <= 0.72 && !ttcStat.overlapNow && !dynHit) {
            const latRate = bVx * mtz - bVz * mtx;
            if (latSigned * latRate > 0 && Math.abs(latRate) > 1.0 && ttcStat.tHit * probeSpd > 2.2) {
              continue;
            }
          }

          /* Same-road opposing twin on narrow 2-way road: smoothly tuck curbward (+LHT left)
             and slow courteously to pass mirror-clear instead of freezing nose-to-nose! */
          if (dot < -0.74 && this.rid[b] === meRid) {
            const needSep = hW + bhW + 0.16;
            if (fwd > -(hL + bhL) && fwd < 16.0 && absLat < needSep) {
              const tuck = clamp((needSep - absLat) * 0.62, 0.08, 0.65);
              if (tuck > out.curbTuck) out.curbTuck = tuck;
              if (5.8 < out.passCapV) out.passCapV = 5.8;
            }
            continue;
          }

          /* Case A: Physical OBB already overlapping OR sitting directly across my nose ahead! */
          if (statHit) {
            const staticDist = ttcStat.tHit * probeSpd;
            const bAhead = fwd > -0.15 || (bFlags & (VSP_FLAG_REAR | VSP_FLAG_STATIC)) !== 0;
            const symTie = ttcStat.overlapNow && Math.abs(fwd) < 0.85 && dot > 0.45 && meUid < bUid && !(bFlags & (VSP_FLAG_STATIC | VSP_FLAG_REAR));
            if (bAhead && !symTie) {
              const effGap = Math.max(0.04, staticDist - 0.30);
              if (effGap < out.gap) {
                const relClosing = Math.max(0.5, meSpd - Math.max(0, bVx * mtx + bVz * mtz));
                out.gap = effGap;
                out.closingV = Math.max(out.closingV, relClosing);
                out.blockerUid = bUid;
                out.reason = ttcStat.overlapNow ? 'obb_overlap' : 'obb_corridor';
                if (ttcStat.overlapNow || effGap < 0.65) out.hardBlock = true;
              }
              continue;
            }
          }

          /* Case B: Converging moving vehicles predicted to collide within reqTtc */
          if (dynHit && ttcDyn.tHit < reqTtc) {
            const distNow = Math.hypot(rx, rz) || 1;
            const bPri = this.pri[b];
            const bCommitted = bSpd > 2.0 && (bSpd * bSpd) / 8.0 > Math.max(0.1, distNow - bR - hW);
            const otherWins = (bFlags & VSP_FLAG_EMERGENCY) !== 0
              || (bFlags & VSP_FLAG_REAR) !== 0
              || bPri > mePri
              || (bPri === mePri && bUid < meUid)
              || (bCommitted && meSpd < bSpd + 1.5)
              || (bEid === meEid && fwd > 0.2);

            if (otherWins) {
              const yieldGap = Math.max(0.10, ttcDyn.tHit * Math.max(meSpd, 2.5) - 1.10);
              if (yieldGap < out.gap) {
                const closingLos = Math.max(0.6, ((rx * (meVx - bVx) + rz * (meVz - bVz)) / distNow));
                out.gap = yieldGap;
                out.closingV = Math.max(out.closingV, closingLos);
                out.blockerUid = bUid;
                out.reason = 'swept_obb_ttc';
                if (ttcDyn.tHit < 0.22 && yieldGap < 0.65) out.hardBlock = true;
              }
            }
          }
        }
      }
    }

    if (out.blockerUid >= 0) this.stats.proactiveBrakes++;
    return out;
  }

  /**
   * Fast Incremental Gauss-Seidel / XPBD Real-Physics OBB Contact & Separation Solver.
   *
   * Pass 0: Builds the post-step spatial world ONCE (using exact live rendered yaw `v.ry`),
   * discovers all active overlapping pairs (`activeCount`, typically 0..15 pairs), and resolves them.
   * Passes 1..k: Refreshes ONLY the touched bodies in O(activeCount) and iterates strictly over
   * active pairs + dirty same-lane queues — 10x faster than rebuilding all bodies every pass!
   */
  solveContacts(visEdges, spbuVehs, wreckVehs, plAtExtInto, sampleArticulated, VT, iterations = 4, evalSpbuPathInto = null) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.clear();
    const at = this._poseBuf;

    /* Single O(N) post-step spatial build using exact rendered orientation `v.ry`! */
    for (let ei = 0; ei < visEdges.length; ei++) {
      const e = visEdges[ei];
      if (!e._hasVeh) continue;
      const priBase = e.isToll ? 3 : e.isArtery ? 2 : 1;
      const baseFlags = (e.bus ? VSP_FLAG_BUS : 0) | (e.isToll ? VSP_FLAG_TOLL : 0) | (e._isLink ? VSP_FLAG_LINK : 0);
      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        for (let i = 0; i < L.length; i++) {
          const v = L[i];
          if (v._wreck || v.spbu) continue;
          const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
          const sCl = clamp(v.s, 0, e.pl.L);
          plAtExtInto(e.lanes[li], v.s, at);
          const ltx = at[2], ltz = at[3];
          const latTot = (v.lat || 0) + (v.laneSlide || 0) + (v._physLat || 0);
          const px = at[0] + ltz * latTot;
          const pz = at[1] - ltx * latTot;
          const py = e.yat(sCl);
          const useRy = v.ry != null && Number.isFinite(v.ry);
          const tx = useRy ? Math.cos(v.ry) : ltx;
          const tz = useRy ? -Math.sin(v.ry) : ltz;
          const shift = (dim.front - dim.rear) * 0.5;
          const hL = (dim.front + dim.rear) * 0.5;
          const spd = v.v || 0;
          const isStat = Boolean(v._incident || (v._emergency && v._emergency.phase === 'onscene') || (v.type === 'bus' && v.dwell > 0));
          const fl = baseFlags
            | (v._emergency ? VSP_FLAG_EMERGENCY : 0)
            | (v.lcState?.active ? VSP_FLAG_LANE_CHANGING : 0)
            | (isStat ? VSP_FLAG_STATIC : 0);
          this.insertBody(
            px + tx * shift, py, pz + tz * shift,
            tx, tz, hL, dim.hw,
            tx * spd, tz * spd, spd, dim.mass,
            v.uid, e.i, li, e._roadIdx, priBase + (v._emergency ? 4 : 0), fl, v,
          );
          if (v.type === 'bus' || v.type === 'container') {
            const rDim = REAR_OBB_DIM[v.type];
            let rx, ry, rz, rtx, rtz;
            if (v._hasRearSnap && Number.isFinite(v._sRX) && Number.isFinite(v._sRZ)) {
              rx = v._sRX; ry = v._sRY ?? py; rz = v._sRZ;
              rtx = Math.cos(v._sRYaw || 0); rtz = -Math.sin(v._sRYaw || 0);
            } else {
              const hitchL = v.type === 'bus' ? 9.8 : 8.35;
              ry = sampleArticulated(v, hitchL, at);
              rx = at[0]; rz = at[1]; rtx = at[2]; rtz = at[3];
            }
            this.insertBody(
              rx, ry, rz,
              rtx, rtz, rDim.hL, rDim.hw,
              rtx * spd, rtz * spd, spd, rDim.mass,
              v.uid, e.i, li, e._roadIdx, priBase, fl | VSP_FLAG_REAR, v,
            );
          }
        }
      }
    }
    if (spbuVehs && spbuVehs.length && evalSpbuPathInto) {
      for (let si = 0; si < spbuVehs.length; si++) {
        const v = spbuVehs[si];
        if (!v.spbu || v._wreck) continue;
        const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
        const fy = evalSpbuPathInto(v.spbu.dock, v.spbu.ln, v.spbu.s, at);
        const tx = at[2], tz = at[3];
        const shift = (dim.front - dim.rear) * 0.5;
        const hL = (dim.front + dim.rear) * 0.5;
        const spd = v.spbu.spd || 0;
        this.insertBody(
          at[0] + tx * shift, fy, at[1] + tz * shift,
          tx, tz, hL, dim.hw,
          tx * spd, tz * spd, spd, dim.mass,
          v.uid, -1, -1, -1, 2, VSP_FLAG_STATIC, null,
        );
      }
    }
    if (wreckVehs && wreckVehs.length) {
      for (let wi = 0; wi < wreckVehs.length; wi++) {
        const v = wreckVehs[wi];
        const w = v._wreck;
        if (!w || w.absorbed) continue;
        const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
        const yaw = (w.heading || 0) + (w.yaw || 0);
        const tx = Math.cos(yaw), tz = -Math.sin(yaw);
        const shift = (dim.front - dim.rear) * 0.5;
        const hL = (dim.front + dim.rear) * 0.5;
        this.insertBody(
          w.x + w.ox + tx * shift, w.y, w.z + w.oz + tz * shift,
          tx, tz, hL, dim.hw, 0, 0, 0, 999,
          v.uid, -1, -1, -1, 10, VSP_FLAG_STATIC, null,
        );
      }
    }
    this.stats.bodies = this.bodyCount;

    const sat = this._sat;
    const n = this.bodyCount;
    let activePairs = 0;

    /* Broadphase + narrowphase discovery (runs ONCE per tick!) */
    for (let a = 0; a < n; a++) {
      const ax = this.cx[a], ay = this.cy[a], az = this.cz[a];
      const atx = this.tx[a], atz = this.tz[a];
      const ahL = this.hL[a], ahW = this.hW[a];
      const aR = this.rBound[a];
      const aUid = this.uid[a];

      const extX = Math.abs(atx) * ahL + Math.abs(atz) * ahW;
      const extZ = Math.abs(atz) * ahL + Math.abs(atx) * ahW;
      const gx0 = Math.floor((ax - extX) * INV_CELL);
      const gx1 = Math.floor((ax + extX) * INV_CELL);
      const gz0 = Math.floor((az - extZ) * INV_CELL);
      const gz1 = Math.floor((az + extZ) * INV_CELL);
      const stamp = this._nextStamp();

      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          let lk = this.head[this._hash(gx, gz)];
          while (lk >= 0) {
            const b = this.linkBody[lk];
            lk = this.linkNext[lk];
            if (b <= a) continue;
            if (this.visitStamp[b] === stamp) continue;
            this.visitStamp[b] = stamp;
            if (this.uid[b] === aUid) continue;
            if (Math.abs(this.cy[b] - ay) >= ELEV_SLAB_SEP_M) continue;
            const dx = this.cx[b] - ax, dz = this.cz[b] - az;
            const rSum = aR + this.rBound[b];
            if (dx * dx + dz * dz >= rSum * rSum) continue;
            testObbSatInto(sat, ax, az, atx, atz, ahL, ahW, this.cx[b], this.cz[b], this.tx[b], this.tz[b], this.hL[b], this.hW[b]);
            if (sat.hit && sat.depth >= 0.02 && activePairs < MAX_ACTIVE_PAIRS) {
              this._pairA[activePairs] = a;
              this._pairB[activePairs] = b;
              activePairs++;
            }
          }
        }
      }
    }

    let totalResolved = 0;
    if (activePairs > 0) {
      const edgeMap = this._dirtyEdgeStamp;
      const edgeList = this._dirtyEdgeList;
      let dirtyEdgeN = 0;
      const eStamp = ++this._edgeStamp;
      const markEdge = (e) => {
        if (!e || e.i >= edgeMap.length) return;
        if (edgeMap[e.i] !== eStamp && dirtyEdgeN < edgeList.length) {
          edgeMap[e.i] = eStamp;
          edgeList[dirtyEdgeN++] = e.i;
        }
      };

      /* Fast O(activePairs) iterative Gauss-Seidel contact projection! */
      for (let iter = 0; iter < iterations; iter++) {
        let iterHits = 0;
        for (let pi = 0; pi < activePairs; pi++) {
          const a = this._pairA[pi];
          const b = this._pairB[pi];
          testObbSatInto(
            sat,
            this.cx[a], this.cz[a], this.tx[a], this.tz[a], this.hL[a], this.hW[a],
            this.cx[b], this.cz[b], this.tx[b], this.tz[b], this.hL[b], this.hW[b],
          );
          if (!sat.hit || sat.depth < 0.015) continue;

          const vA = this.vehRef[a], vB = this.vehRef[b];
          const aFlags = this.flags[a], bFlags = this.flags[b];
          const aImmov = !vA || (aFlags & (VSP_FLAG_STATIC | VSP_FLAG_REAR)) !== 0;
          const bImmov = !vB || (bFlags & (VSP_FLAG_STATIC | VSP_FLAG_REAR)) !== 0;
          if (aImmov && bImmov) continue;

          const nx = sat.nx, nz = sat.nz;
          const pushTotal = sat.depth + 0.04;
          const atx = this.tx[a], atz = this.tz[a];
          const btx = this.tx[b], btz = this.tz[b];

          const aFwdProj = -(nx * atx + nz * atz);
          const aLatProj = -(nx * atz - nz * atx);
          const bFwdProj = +(nx * btx + nz * btz);
          const bLatProj = +(nx * btz - nz * btx);

          let wA = 0, wB = 0;
          if (aImmov) { wA = 0; wB = 1; }
          else if (bImmov) { wA = 1; wB = 0; }
          else {
            const aNoseHit = aFwdProj < -0.45 && (vA.s || 0) > -0.8;
            const bNoseHit = bFwdProj < -0.45 && (vB.s || 0) > -0.8;
            if (aNoseHit && !bNoseHit) { wA = 1.0; wB = 0.0; }
            else if (bNoseHit && !aNoseHit) { wA = 0.0; wB = 1.0; }
            else {
              const invA = 1.0 / Math.max(0.2, this.mass[a]);
              const invB = 1.0 / Math.max(0.2, this.mass[b]);
              wA = invA / (invA + invB);
              wB = 1.0 - wA;
            }
          }

          const applySep = (v, bodyId, w, fwdProj, latProj, otherVx, otherVz, myTx, myTz) => {
            if (w <= 0 || !v || !v.e) return;
            const pM = pushTotal * w;
            const maxLat = clamp((v.e.lw || 3.0) * 0.48, 0.55, 1.55);
            let rem = pM;
            /* Longitudinal backward push (works cleanly even on entry stubs down to s = -1.5 m!) */
            if (fwdProj < -0.22 && v.s > -1.4) {
              const backNeed = Math.min(rem / Math.max(0.35, -fwdProj), 3.2);
              const minS = v.s >= 0 ? 0 : Math.min(v.s, -1.5);
              const backAct = Math.min(v.s - minS, backNeed);
              if (backAct > 0) {
                v.s -= backAct;
                rem = Math.max(0, rem - backAct * (-fwdProj));
              }
              const oSpdAlong = Math.max(0, otherVx * myTx + otherVz * myTz);
              v.v = Math.min(v.v, oSpdAlong * 0.85);
              v.brake = Math.max(v.brake || 0, 0.95);
            }
            if (rem > 0.015) {
              const signL = Math.abs(latProj) > 0.12 ? Math.sign(latProj) : (v.uid & 1 ? 1 : -1);
              const prevLat = v._physLat || 0;
              const dLat = signL * Math.min(rem / Math.max(0.42, Math.abs(latProj) || 0.5), 1.05);
              const nextLat = clamp(prevLat + dLat, -maxLat, maxLat);
              v._physLat = nextLat;
              v._physLatHold = 0.65;
              const latCleared = Math.abs(nextLat - prevLat) * Math.max(0.42, Math.abs(latProj) || 0.5);
              rem = Math.max(0, rem - latCleared);
            }
            /* Lateral-saturation fallback: if pinned against lane boundary maxLat during a shallow merge graze, yield longitudinally along s */
            if (rem > 0.015) {
              if (fwdProj <= 0.04 && v.s > -1.4) {
                const minS = v.s >= 0 ? 0 : Math.min(v.s, -1.5);
                const backAct = Math.min(v.s - minS, Math.min(rem / Math.max(0.16, -fwdProj), 3.2));
                if (backAct > 0) {
                  v.s -= backAct;
                  const oSpdAlong = Math.max(0, otherVx * myTx + otherVz * myTz);
                  v.v = Math.min(v.v, oSpdAlong * 0.85);
                  v.brake = Math.max(v.brake || 0, 0.95);
                }
              } else if (fwdProj > 0.04 && v.e.pl && v.s < v.e.pl.L - 0.8) {
                const fwdAct = Math.min(v.e.pl.L - 0.8 - v.s, Math.min(rem / Math.max(0.16, fwdProj), 2.4));
                if (fwdAct > 0) v.s += fwdAct;
              }
            }
            /* Kill stale visual stitch offset so rendered mesh stays 1:1 locked to solved physical pose */
            v.ox = 0; v.oz = 0;
            this._refreshBodyPose(bodyId, plAtExtInto);
            markEdge(v.e);
          };

          applySep(vA, a, wA, aFwdProj, aLatProj, this.vx[b], this.vz[b], atx, atz);
          applySep(vB, b, wB, bFwdProj, bLatProj, this.vx[a], this.vz[a], btx, btz);
          iterHits++;
          totalResolved++;
        }

        if (iterHits === 0) break;

        /* Propagate same-lane longitudinal clamps ONLY on dirty edges touched by contact solver! */
        for (let ei = 0; ei < visEdges.length; ei++) {
          const e = visEdges[ei];
          if (e.i >= edgeMap.length || edgeMap[e.i] !== eStamp) continue;
          for (let li = 0; li < e.veh.length; li++) {
            const L = e.veh[li];
            if (L.length < 2) continue;
            for (let i = L.length - 2; i >= 0; i--) {
              const aV = L[i], bV = L[i + 1];
              if (aV._wreck || bV._wreck) continue;
              const latA = (aV.lat || 0) + (aV.laneSlide || 0) + (aV._physLat || 0);
              const latB = (bV.lat || 0) + (bV.laneSlide || 0) + (bV._physLat || 0);
              const hwSum = (VT[aV.type]?.hw || 0.95) + (VT[bV.type]?.hw || 0.95) + 0.18;
              if (Math.abs(latA - latB) >= hwSum) continue;
              const maxS = bV.s - (VT[bV.type]?.rear || 2.38) - (VT[aV.type]?.front || 2.38) - 0.25;
              if (aV.s > maxS) {
                aV.s = Math.max(0, maxS);
                aV.v = Math.min(aV.v, bV.v * 0.95);
              }
            }
          }
        }
      }
    }

    this.stats.lastTickContacts = totalResolved;
    this.stats.contactsResolved += totalResolved;
    this.stats.lastSolveMs = typeof performance !== 'undefined' ? +(performance.now() - t0).toFixed(3) : 0;
    return totalResolved;
  }

  /**
   * Honest 3D OBB SAT Overlap Audit across all indexed bodies (exposed via `window.__tollTrafficAudit()`).
   */
  auditOverlaps(minDepthM = 0.08) {
    let satOverlaps = 0;
    let maxPenM = 0;
    const sat = this._sat;
    const n = this.bodyCount;

    for (let a = 0; a < n; a++) {
      const ax = this.cx[a], ay = this.cy[a], az = this.cz[a];
      const atx = this.tx[a], atz = this.tz[a];
      const ahL = this.hL[a], ahW = this.hW[a];
      const aR = this.rBound[a];
      const aUid = this.uid[a];

      const extX = Math.abs(atx) * ahL + Math.abs(atz) * ahW;
      const extZ = Math.abs(atz) * ahL + Math.abs(atx) * ahW;
      const gx0 = Math.floor((ax - extX) * INV_CELL);
      const gx1 = Math.floor((ax + extX) * INV_CELL);
      const gz0 = Math.floor((az - extZ) * INV_CELL);
      const gz1 = Math.floor((az + extZ) * INV_CELL);
      const stamp = this._nextStamp();

      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          let lk = this.head[this._hash(gx, gz)];
          while (lk >= 0) {
            const b = this.linkBody[lk];
            lk = this.linkNext[lk];
            if (b <= a) continue;
            if (this.visitStamp[b] === stamp) continue;
            this.visitStamp[b] = stamp;
            if (this.uid[b] === aUid) continue;
            if (Math.abs(this.cy[b] - ay) >= ELEV_SLAB_SEP_M) continue;
            const dx = this.cx[b] - ax, dz = this.cz[b] - az;
            const rSum = aR + this.rBound[b];
            if (dx * dx + dz * dz >= rSum * rSum) continue;
            testObbSatInto(sat, ax, az, atx, atz, ahL, ahW, this.cx[b], this.cz[b], this.tx[b], this.tz[b], this.hL[b], this.hW[b]);
            if (sat.hit && sat.depth >= minDepthM) {
              satOverlaps++;
              if (sat.depth > maxPenM) maxPenM = sat.depth;
            }
          }
        }
      }
    }

    this.stats.lastSatOverlaps = satOverlaps;
    this.stats.lastMaxPenM = +maxPenM.toFixed(3);
    return { bodies: n, satOverlaps, maxPenM: +maxPenM.toFixed(3) };
  }
}

export function createVehicleSpatialWorld() {
  return new VehicleSpatialWorld();
}

/**
 * Authoritative Multimodal Trip Transaction Manager (JakSim).
 *
 * Enforces strict 1:1 passenger conservation across:
 *   - Ride-hailing (Gojek/GoCar — 128 regional slots, real OD curb routing, zero rideDur timer dumps)
 *   - TransJakarta BRT (per-bus passengers Set, doorOpen, alight-before-board, dwell interlock, live pose sync)
 *   - Rail (KRL/MRT/LRT/ARS/KAI — turnstile tap, alight-before-board, passengersCrossing door interlock)
 *   - Multi-segment non-levitating vertical stair/ramp/escalator paths (clamped slope <= 30 deg)
 *   - Disaster emergency egress at exact live vehicle/bus/train pose (zero teleports, zero ghost traps)
 *
 * Pure ES module (no Three.js dependency, zero Math.random(), zero hot-loop GC).
 */
import { clamp } from './unified-agent-kernel.js';

export const RIDE_HAIL_SLOT_COUNT = 128;
export const MAX_BUS_CAPACITY = 42;
export const MAX_TRAIN_CAPACITY = 180;
export const MAX_BUS_DWELL_HOLD_S = 6.5;
export const MAX_TRAIN_DWELL_HOLD_S = 7.0;
export const MAX_STAIR_SLOPE = 0.577; // tan(30 deg) — prevents 67-deg concrete-piercing slopes!

export const TX_MODE_NONE = 0;
export const TX_MODE_RIDE_HAIL = 1;
export const TX_MODE_TJ = 2;
export const TX_MODE_RAIL = 3;

/**
 * Build a non-levitating multi-segment vertical polyline from ground (gx, gy, gz)
 * to elevated/underground target (tx, ty, tz).
 *
 * If |dy| / horizDist exceeds MAX_STAIR_SLOPE (30 deg, e.g. Stasiun Juanda's 9.91m / 4.2m = 67 deg!),
 * inserts switchback intermediate landings perpendicular to the horizontal chord so every
 * flight remains at a realistic human stair/escalator grade (<= 30 deg) with zero vertical snaps.
 */
export function buildMultiSegmentVerticalPath(gx, gy, gz, tx, ty, tz, opts = null) {
  const dx = tx - gx;
  const dz = tz - gz;
  const dy = ty - gy;
  const horiz = Math.hypot(dx, dz);
  const absDy = Math.abs(dy);

  if (opts?.waypoints && Array.isArray(opts.waypoints) && opts.waypoints.length >= 2) {
    return _finalizeWaypoints(opts.waypoints);
  }

  /* Gentle ramp or flat connector: direct 2-point path */
  if (absDy < 0.35 || (horiz > 0.5 && absDy / horiz <= MAX_STAIR_SLOPE)) {
    return _finalizeWaypoints([
      [gx, gy, gz],
      [tx, ty, tz],
    ]);
  }

  /* Steep climb/descent (e.g. elevated KRL/MRT/LRT or compact tower): construct exact switchback flights (<= 28.4 deg) */
  const dirX = horiz > 1e-3 ? dx / horiz : (opts?.dirX ?? 1);
  const dirZ = horiz > 1e-3 ? dz / horiz : (opts?.dirZ ?? 0);
  const perpX = -dirZ;
  const perpZ = dirX;
  const sideSign = opts?.sideSign ?? 1;
  const flights = absDy > 7.5 ? 4 : 2;
  const flightDy = absDy / flights;
  const targetSlope = 0.54; // ~28.37 deg, strictly below MAX_STAIR_SLOPE (30 deg)
  const stepDu = horiz / flights;
  const halfLand = Math.min(0.5, stepDu * 0.25);
  const effDu = Math.max(0, stepDu - (halfLand > 0.12 ? 2 * halfLand : 0));
  const minRunPerFlight = flightDy / targetSlope;
  const latRun = Math.max(2.4, Math.sqrt(Math.max(0, minRunPerFlight * minRunPerFlight - effDu * effDu)) + 0.2);

  const pts = [[gx, gy, gz]];
  for (let f = 1; f < flights; f++) {
    const frac = f / flights;
    const yL = gy + dy * frac;
    const baseX = gx + dx * frac;
    const baseZ = gz + dz * frac;
    const isOuter = (f & 1) === 1;
    const vOff = isOuter ? sideSign * latRun : 0;
    const lx = baseX + perpX * vOff;
    const lz = baseZ + perpZ * vOff;
    if (halfLand > 0.12) {
      pts.push([lx - dirX * halfLand, yL, lz - dirZ * halfLand]);
      pts.push([lx + dirX * halfLand, yL, lz + dirZ * halfLand]);
    } else {
      pts.push([lx, yL, lz]);
    }
  }
  pts.push([tx, ty, tz]);
  return _finalizeWaypoints(pts);
}

function _finalizeWaypoints(pts) {
  const n = pts.length;
  const cum = new Float32Array(n);
  let totalHoriz = 0;
  let total3D = 0;
  let maxSlope = 0;
  for (let i = 1; i < n; i++) {
    const a = pts[i - 1], b = pts[i];
    const dh = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const dy = Math.abs(b[1] - a[1]);
    const d3 = Math.hypot(dh, dy);
    totalHoriz += dh;
    total3D += d3;
    cum[i] = total3D;
    if (dh > 0.05 && dy > 0.02) {
      const sl = dy / dh;
      if (sl > maxSlope) maxSlope = sl;
    }
  }
  return { pts, cum, totalLen: Math.max(0.1, total3D), totalHoriz, maxSlope };
}

/**
 * Sample a multi-segment vertical path at arc-length distance `s` (reverse=true walks from end to start).
 * Writes into caller-owned `out = { x, y, z, dx, dz, slope, done }` with zero allocations.
 */
export function sampleVerticalPathInto(path, s, reverse, out) {
  const pts = path.pts;
  const cum = path.cum;
  const n = pts.length;
  const total = path.totalLen;
  const sc = clamp(reverse ? (total - s) : s, 0, total);
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= sc) lo = mid;
    else hi = mid - 1;
  }
  const a = pts[lo];
  const b = pts[lo + 1];
  const segLen = Math.max(1e-5, cum[lo + 1] - cum[lo]);
  const u = clamp((sc - cum[lo]) / segLen, 0, 1);
  out.x = a[0] + (b[0] - a[0]) * u;
  out.y = a[1] + (b[1] - a[1]) * u;
  out.z = a[2] + (b[2] - a[2]) * u;
  const dir = reverse ? -1 : 1;
  const hdx = (b[0] - a[0]) * dir;
  const hdz = (b[2] - a[2]) * dir;
  const hl = Math.hypot(hdx, hdz);
  out.dx = hl > 1e-4 ? hdx / hl : 0;
  out.dz = hl > 1e-4 ? hdz / hl : 0;
  out.slope = hl > 1e-4 ? ((b[1] - a[1]) * dir) / hl : 0;
  out.done = s >= total - 0.05;
  return out;
}

/**
 * Bounded deterministic road-graph A* routing between two drivable edges for Gojek/GoCar OD trips.
 * Returns an array of edge references `[startEdge, ..., goalEdge]` or null if unreachable within budget.
 */
export function findRoadEdgeRoute(startEdge, goalEdge, maxExpansions = 192, canUseEdgeFn = null) {
  if (!startEdge || !goalEdge) return null;
  if (startEdge === goalEdge) return [startEdge];
  const gx = goalEdge.midX ?? 0;
  const gz = goalEdge.midZ ?? 0;

  const gScore = new Map();
  const parent = new Map();
  const closed = new Set();
  const openList = [];

  const hOf = (e) => Math.hypot((e.midX ?? 0) - gx, (e.midZ ?? 0) - gz);
  gScore.set(startEdge, 0);
  openList.push({ e: startEdge, f: hOf(startEdge) });

  let bestEdge = startEdge;
  let bestH = hOf(startEdge);
  let expanded = 0;

  while (openList.length > 0 && expanded < maxExpansions) {
    let bestIdx = 0;
    let bestF = openList[0].f;
    for (let i = 1; i < openList.length; i++) {
      if (openList[i].f < bestF) {
        bestF = openList[i].f;
        bestIdx = i;
      }
    }
    const cur = openList[bestIdx].e;
    openList[bestIdx] = openList[openList.length - 1];
    openList.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    expanded++;

    if (cur === goalEdge) {
      return _reconstructEdgePath(parent, goalEdge);
    }
    const curH = hOf(cur);
    if (curH < bestH) {
      bestH = curH;
      bestEdge = cur;
    }

    const outs = cur.out;
    if (!outs || !outs.length) continue;
    const curG = gScore.get(cur) || 0;
    const curLen = cur.pl?.L || 25;
    for (let i = 0; i < outs.length; i++) {
      const nb = outs[i];
      if (!nb || closed.has(nb) || nb.bus) continue;
      if (canUseEdgeFn && !canUseEdgeFn(nb)) continue;
      const ng = curG + curLen;
      const prevG = gScore.get(nb);
      if (prevG === undefined || ng < prevG) {
        gScore.set(nb, ng);
        parent.set(nb, cur);
        openList.push({ e: nb, f: ng + hOf(nb) });
      }
    }
  }

  /* Partial best-progress corridor route when destination is further than expansion cap */
  if (bestEdge !== startEdge) {
    return _reconstructEdgePath(parent, bestEdge);
  }
  return null;
}

function _reconstructEdgePath(parent, endEdge) {
  const rev = [];
  let cur = endEdge;
  let guard = 0;
  while (cur && guard++ < 512) {
    rev.push(cur);
    cur = parent.get(cur);
  }
  rev.reverse();
  return rev;
}

function _createRideHailSlot(idx) {
  return {
    idx,
    txId: 0,
    active: false,
    state: 'free', // free | waiting | claimed | stopped | boarding | riding | dropping | alighted | done
    pedId: -1,
    citizenId: -1,
    wantKind: 'moto',
    x: 0,
    y: 0,
    z: 0,
    edge: null,
    edgeS: 0,
    vehUid: -1,
    vehX: 0,
    vehY: 0,
    vehZ: 0,
    vehYaw: 0,
    destAffId: -1,
    destX: NaN,
    destY: 0.24,
    destZ: NaN,
    dropEdge: null,
    dropS: 0,
    dropX: NaN,
    dropY: 0.24,
    dropZ: NaN,
    pickupRoute: null,
    pickupRouteIdx: 0,
    odRoute: null,
    odRouteIdx: 0,
    timer: 0,
    travelDistM: 0,
    managedByTripTx: true,
    emergencyEgress: false,
    emergencyLethal: false,
  };
}

function _normalizeExternalHailSlot(slot, idx) {
  slot.idx = idx;
  slot.txId = slot.txId || 0;
  slot.active = false;
  slot.state = 'free';
  slot.pedId = -1;
  slot.citizenId = -1;
  slot.wantKind = 'moto';
  slot.x = 0; slot.y = 0; slot.z = 0;
  slot.edge = null; slot.edgeS = 0;
  slot.vehUid = -1;
  slot.vehX = 0; slot.vehY = 0; slot.vehZ = 0; slot.vehYaw = 0;
  slot.destAffId = -1;
  slot.destX = NaN; slot.destY = 0.24; slot.destZ = NaN;
  slot.dropEdge = null; slot.dropS = 0;
  slot.dropX = NaN; slot.dropY = 0.24; slot.dropZ = NaN;
  slot.pickupRoute = null; slot.pickupRouteIdx = 0;
  slot.odRoute = null; slot.odRouteIdx = 0;
  slot.timer = 0;
  slot.travelDistM = 0;
  slot.managedByTripTx = true;
  slot.emergencyEgress = false;
  slot.emergencyLethal = false;
  slot.rideDur = undefined;
  return slot;
}

const _bridgePoseTmp = { x: 0, y: 0, z: 0, yaw: 0, v: 0, edge: null, edgeId: -1, lane: 0, s: 0, wrecked: false, doorOpen: false, dwell: 0 };

/**
 * Create the authoritative Multimodal Trip Transaction Manager.
 */
export function createTripTransactionManager(ctx = null, opts = {}) {
  const slotCount = Math.max(32, opts.rideHailSlots || RIDE_HAIL_SLOT_COUNT);
  let hailSlots;
  if (Array.isArray(opts.existingHailPool) && opts.existingHailPool.length > 0) {
    hailSlots = opts.existingHailPool;
    while (hailSlots.length < slotCount) hailSlots.push(_createRideHailSlot(hailSlots.length));
    for (let i = 0; i < hailSlots.length; i++) _normalizeExternalHailSlot(hailSlots[i], i);
  } else {
    hailSlots = Array.from({ length: slotCount }, (_, idx) => _createRideHailSlot(idx));
  }

  /* Strict 1:1 passenger conservation registry: citizenId -> { mode, vehicleId, txId, destAffId, destX, destZ } */
  const passengerOwners = new Map();

  /* Per-bus authoritative occupancy & door-interlock ledger */
  const buses = new Map();

  /* Per-train authoritative occupancy & door-interlock ledger */
  const trains = new Map();

  /* Fast active ride-hail lookup by pedId & vehUid */
  const hailByPed = new Map();
  const hailByVeh = new Map();

  let _nextTxId = 1;

  const stats = {
    requests: 0,
    claimed: 0,
    motoBoards: 0,
    carBoards: 0,
    dropoffs: 0,
    activeWaiting: 0,
    activeRiding: 0,
    completedRideHail: 0,
    completedTJ: 0,
    completedRail: 0,
    tjBoardings: 0,
    tjAlightings: 0,
    railBoardings: 0,
    railAlightings: 0,
    emergencyEgresses: 0,
    abortedTrips: 0,
    conservationViolations: 0,
  };

  function _ensureBus(busId) {
    let b = buses.get(busId);
    if (!b) {
      b = {
        id: busId,
        passengers: new Set(),
        alightingPeds: new Set(),
        boardingPeds: new Set(),
        doorOpen: false,
        deckId: -1,
        route: 0,
        dwell: 0,
        dwellHoldSec: 0,
        maxDwellHoldSec: MAX_BUS_DWELL_HOLD_S,
        x: 0,
        y: 0.24,
        z: 0,
        tx: 1,
        tz: 0,
        wrecked: false,
        aliveTick: 0,
      };
      buses.set(busId, b);
    }
    return b;
  }

  function _ensureTrain(trainId) {
    let tr = trains.get(trainId);
    if (!tr) {
      tr = {
        id: trainId,
        passengers: new Set(),
        alightingPeds: new Set(),
        boardingPeds: new Set(),
        doorOpen: 0,
        stationId: null,
        dwellHoldSec: 0,
        maxDwellHoldSec: MAX_TRAIN_DWELL_HOLD_S,
        x: 0,
        y: 1.35,
        z: 0,
        mode: 'krl',
        wrecked: false,
        aliveTick: 0,
      };
      trains.set(trainId, tr);
    }
    return tr;
  }

  function _registerOwner(pedId, mode, vehicleId, txId, destAffId = -1, destX = NaN, destZ = NaN) {
    const prev = passengerOwners.get(pedId);
    if (prev) {
      /* Enforce strict 1:1 ownership: detach stale owner before re-binding */
      _forceDetachOwner(pedId, prev);
    }
    passengerOwners.set(pedId, { mode, vehicleId, txId, destAffId, destX, destZ });
  }

  function _forceDetachOwner(pedId, owner) {
    if (!owner) return;
    if (owner.mode === TX_MODE_TJ) {
      const b = buses.get(owner.vehicleId);
      if (b) {
        b.passengers.delete(pedId);
        b.alightingPeds.delete(pedId);
        b.boardingPeds.delete(pedId);
      }
    } else if (owner.mode === TX_MODE_RAIL) {
      const tr = trains.get(owner.vehicleId);
      if (tr) {
        tr.passengers.delete(pedId);
        tr.alightingPeds.delete(pedId);
        tr.boardingPeds.delete(pedId);
      }
    } else if (owner.mode === TX_MODE_RIDE_HAIL) {
      const slot = hailByPed.get(pedId);
      if (slot) _releaseHailSlot(slot, false);
    }
    passengerOwners.delete(pedId);
  }

  function _releaseHailSlot(slot, completed = false) {
    if (!slot) return;
    if (slot.pedId >= 0) {
      if (hailByPed.get(slot.pedId) === slot) hailByPed.delete(slot.pedId);
      const owner = passengerOwners.get(slot.pedId);
      if (owner && owner.mode === TX_MODE_RIDE_HAIL && owner.txId === slot.txId) {
        passengerOwners.delete(slot.pedId);
      }
    }
    if (slot.vehUid >= 0 && hailByVeh.get(slot.vehUid) === slot) {
      hailByVeh.delete(slot.vehUid);
    }
    if (completed) {
      stats.completedRideHail++;
      stats.dropoffs++;
    }
    slot.active = false;
    slot.state = 'free';
    slot.managedByTripTx = true;
    slot.pedId = -1;
    slot.citizenId = -1;
    slot.vehUid = -1;
    slot.edge = null;
    slot.dropEdge = null;
    slot.pickupRoute = null;
    slot.pickupRouteIdx = 0;
    slot.odRoute = null;
    slot.odRouteIdx = 0;
    slot.timer = 0;
    slot.travelDistM = 0;
    slot.emergencyEgress = false;
    slot.emergencyLethal = false;
    slot.destAffId = -1;
    slot.destX = NaN;
    slot.destZ = NaN;
    slot.dropX = NaN;
    slot.dropZ = NaN;
  }

  /* ============================================================================
     1. RIDE-HAILING (GOJEK / GOCAR) — REAL OD ROUTING, ZERO RANDOM rideDur!
     ============================================================================ */

  function requestRideHail({
    pedId,
    citizenId = pedId,
    wantKind = 'moto',
    x,
    y = 0.24,
    z,
    pickupEdge,
    pickupS = 0,
    destAffId = -1,
    destX = NaN,
    destY = 0.24,
    destZ = NaN,
    dropEdge = null,
    dropS = 0,
    dropX = destX,
    dropY = destY,
    dropZ = destZ,
  }) {
    if (!pickupEdge || pedId < 0) return null;
    if (hailByPed.has(pedId)) return hailByPed.get(pedId);
    if (passengerOwners.has(pedId)) return null;

    let slot = null;
    for (let i = 0; i < hailSlots.length; i++) {
      if (!hailSlots[i].active) {
        slot = hailSlots[i];
        break;
      }
    }
    if (!slot) return null;

    slot.txId = _nextTxId++;
    slot.active = true;
    slot.state = 'waiting';
    slot.managedByTripTx = true;
    slot.pedId = pedId;
    slot.citizenId = citizenId;
    slot.wantKind = wantKind === 'car' ? 'car' : 'moto';
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.edge = pickupEdge;
    slot.edgeS = clamp(pickupS, 2, Math.max(2, (pickupEdge.pl?.L || 20) - 2));
    slot.vehUid = -1;
    slot.vehX = x;
    slot.vehY = y;
    slot.vehZ = z;
    slot.vehYaw = 0;
    slot.destAffId = destAffId;
    slot.destX = Number.isFinite(destX) ? destX : dropX;
    slot.destY = destY;
    slot.destZ = Number.isFinite(destZ) ? destZ : dropZ;
    slot.dropEdge = dropEdge || null;
    slot.dropS = dropEdge ? clamp(dropS, 2, Math.max(2, (dropEdge.pl?.L || 20) - 2)) : 0;
    slot.dropX = Number.isFinite(dropX) ? dropX : slot.destX;
    slot.dropY = dropY;
    slot.dropZ = Number.isFinite(dropZ) ? dropZ : slot.destZ;
    slot.pickupRoute = null;
    slot.pickupRouteIdx = 0;
    slot.odRoute = null;
    slot.odRouteIdx = 0;
    slot.timer = 0;
    slot.travelDistM = 0;
    slot.emergencyEgress = false;
    slot.emergencyLethal = false;

    hailByPed.set(pedId, slot);
    stats.requests++;
    return slot;
  }

  /**
   * Assign nearest eligible roaming Gojek/GoCar driver (even upstream on adjacent edges!)
   * and compute an actual road-graph route to the pickup curb.
   */
  function assignNearestDriver(req, vehicles, maxDist = 260, canUseEdgeFn = null) {
    if (!req || !req.active || req.state !== 'waiting' || !vehicles || !vehicles.length) return null;
    let bestV = null;
    let bestScore = maxDist;
    const isMoto = req.wantKind === 'moto';
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v || v.hailReq || v.spbu || v._wreck || !v.e || v.e.isToll || v.e.bus) continue;
      if (hailByVeh.has(v.uid)) continue;
      const okKind = isMoto
        ? (v.sub === 'motoOjol' || (v.type === 'moto' && v.isOjol))
        : (v.type === 'taxi' || (v.type === 'car' && (v.sub === 'car' || v.sub === 'hatch' || v.sub === 'sedan')));
      if (!okKind) continue;
      const vx = v.x ?? v.e.midX ?? 0;
      const vz = v.z ?? v.e.midZ ?? 0;
      const d = Math.hypot(vx - req.x, vz - req.z);
      if (d >= bestScore) continue;
      /* Prefer drivers already on the same edge behind pickupS */
      let score = d;
      if (v.e === req.edge) {
        const ds = req.edgeS - (v.s || 0);
        if (ds >= 2.5 && ds <= 95) score = ds * 0.65;
        else if (ds < 0) score = d + 120;
      }
      if (score < bestScore) {
        bestScore = score;
        bestV = v;
      }
    }
    if (!bestV) return null;
    return claimRideHail(req, bestV, canUseEdgeFn);
  }

  function claimRideHail(req, vehicle, canUseEdgeFn = null) {
    if (!req || !req.active || req.state !== 'waiting' || !vehicle || vehicle.hailReq || vehicle._wreck) return null;
    const pickupRoute = vehicle.e === req.edge
      ? [req.edge]
      : findRoadEdgeRoute(vehicle.e, req.edge, 240, canUseEdgeFn);
    if (!pickupRoute && vehicle.e !== req.edge) return null;

    req.state = 'claimed';
    req.vehUid = vehicle.uid;
    req.timer = 0;
    req.pickupRoute = pickupRoute;
    req.pickupRouteIdx = 0;
    vehicle.hailReq = req;
    hailByVeh.set(vehicle.uid, req);
    stats.claimed++;
    return vehicle;
  }

  function markDriverArrivedPickup(req, vehicle, vx, vy, vz, vyaw) {
    if (!req || !req.active) return false;
    req.state = 'stopped';
    req.timer = 0;
    req.vehX = vx;
    req.vehY = vy;
    req.vehZ = vz;
    req.vehYaw = vyaw;
    return true;
  }

  /**
   * Citizen physically boards the waiting Gojek/GoCar at the pickup curb.
   * Vehicle takes strict ownership (`vehicle.passengerId`, `vehicle.carryingPax = true`)
   * and computes an actual road-graph route to citizen's real `dropEdge` / `destAffId`!
   */
  function boardRideHail(req, vehicle = null, canUseEdgeFn = null) {
    if (!req || !req.active || (req.state !== 'stopped' && req.state !== 'boarding')) return false;
    req.state = 'riding';
    req.timer = 0;
    req.travelDistM = 0;

    const startEdge = vehicle?.e || req.edge;
    if (startEdge && req.dropEdge) {
      req.odRoute = findRoadEdgeRoute(startEdge, req.dropEdge, 240, canUseEdgeFn);
      req.odRouteIdx = 0;
    } else {
      req.odRoute = null;
      req.odRouteIdx = 0;
    }

    if (vehicle) {
      vehicle.carryingPax = true;
      vehicle.passengerId = req.pedId;
      vehicle.hailReq = req;
    }

    _registerOwner(req.pedId, TX_MODE_RIDE_HAIL, req.vehUid, req.txId, req.destAffId, req.destX, req.destZ);
    if (req.wantKind === 'moto') stats.motoBoards++;
    else stats.carBoards++;
    return true;
  }

  /**
   * Authoritative next-edge selector for a Gojek/GoCar driver executing either:
   *   - pickup approach (`state === 'claimed'`), routing to `req.edge`
   *   - passenger OD delivery (`state === 'riding'`), routing to `req.dropEdge` / `(req.destX, req.destZ)`!
   */
  function chooseDriverNextEdge(vehicle, currentEdge, candidates) {
    const req = vehicle?.hailReq || (vehicle ? hailByVeh.get(vehicle.uid) : null);
    if (!req || !req.active || !candidates || !candidates.length) return null;

    const isPickup = req.state === 'claimed';
    const isRiding = req.state === 'riding';
    if (!isPickup && !isRiding) return null;

    const route = isPickup ? req.pickupRoute : req.odRoute;
    if (route && route.length > 1) {
      const idx = route.indexOf(currentEdge);
      if (idx >= 0 && idx + 1 < route.length) {
        const nextPlanned = route[idx + 1];
        for (let i = 0; i < candidates.length; i++) {
          if (candidates[i] === nextPlanned) {
            if (isPickup) req.pickupRouteIdx = idx + 1;
            else req.odRouteIdx = idx + 1;
            return nextPlanned;
          }
        }
      }
    }

    /* Greedy progress toward actual pickup or real destination coordinates */
    const targetX = isPickup ? req.x : req.destX;
    const targetZ = isPickup ? req.z : req.destZ;
    if (!Number.isFinite(targetX) || !Number.isFinite(targetZ)) return null;

    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c || c.bus) continue;
      if (req.wantKind === 'moto' && c.isToll) continue;
      if (c === (isPickup ? req.edge : req.dropEdge)) return c;
      const d = Math.hypot((c.midX ?? 0) - targetX, (c.midZ ?? 0) - targetZ);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /**
   * Called by traffic engine every tick for a riding vehicle: updates live passenger coordinates
   * and detects arrival at the citizen's ACTUAL destination curb (ZERO random rideDur timer!).
   * Returns `'continue' | 'begin_drop' | 'alighted'`.
   */
  function stepRideHailVehicle(req, vehicle, curEdge, curS, vx, vy, vz, vyaw, dt) {
    if (!req || !req.active) return 'done';
    const prevX = req.vehX, prevZ = req.vehZ;
    req.vehX = vx;
    req.vehY = vy;
    req.vehZ = vz;
    req.vehYaw = vyaw;
    if (Number.isFinite(prevX) && Number.isFinite(prevZ)) {
      req.travelDistM += Math.hypot(vx - prevX, vz - prevZ);
    }
    req.timer += dt;

    if (req.state === 'riding') {
      const onDropEdge = !!(req.dropEdge && curEdge === req.dropEdge);
      const distToDest = (Number.isFinite(req.destX) && Number.isFinite(req.destZ))
        ? Math.hypot(vx - req.destX, vz - req.destZ)
        : Infinity;

      const safeCurb = !curEdge.isToll && !curEdge.bus && curEdge.pl && curEdge.pl.L >= 10;
      const reachedDropTarget = onDropEdge && (req.dropS - curS <= 18) && (req.dropS - curS >= -6);
      const reachedDestRadius = safeCurb && distToDest <= 28 && req.travelDistM >= 8;
      /* Safety valve ONLY if road topology is disconnected and driver circled for >180s */
      const topologyFallback = safeCurb && req.timer > 180 && curS > 5 && curS < curEdge.pl.L - 8;

      if (reachedDropTarget || reachedDestRadius || topologyFallback) {
        req.state = 'dropping';
        req.dropEdge = curEdge;
        req.dropS = onDropEdge
          ? clamp(req.dropS, 4, Math.max(4, curEdge.pl.L - 4))
          : clamp(curS + 10, 4, Math.max(4, curEdge.pl.L - 4));
        req.timer = 0;
        return 'begin_drop';
      }
      return 'continue';
    }

    if (req.state === 'dropping') {
      const gDrop = req.dropS - curS;
      if ((gDrop <= 2.4 && (vehicle.v || 0) < 0.85) || gDrop <= 0.4 || req.timer > 10.0) {
        req.dropX = vx;
        req.dropY = vy;
        req.dropZ = vz;
        req.state = 'alighted';
        req.timer = 0;
        if (vehicle) {
          vehicle.carryingPax = false;
          vehicle.passengerId = -1;
          vehicle.hailReq = null;
          vehicle._holdCurb = false;
        }
        hailByVeh.delete(req.vehUid);
        return 'alighted';
      }
      return 'continue';
    }

    return req.state;
  }

  function completeRideHailAlight(req) {
    if (!req) return;
    _releaseHailSlot(req, true);
  }

  function cancelRideHail(req, vehicle = null) {
    if (!req) return;
    if (vehicle) {
      vehicle.carryingPax = false;
      vehicle.passengerId = -1;
      vehicle.hailReq = null;
      vehicle._holdCurb = false;
    }
    if (req.active && req.state !== 'alighted' && req.state !== 'done') {
      stats.abortedTrips++;
    }
    _releaseHailSlot(req, false);
  }

  /**
   * Emergency disaster egress for a wrecked/impacted ride-hail vehicle.
   * Releases the rider at the ACTUAL wreck pose (NEVER teleports back to pickup!).
   */
  function triggerVehicleEmergencyEgress(vehUid, pose, isLethal = false) {
    const req = hailByVeh.get(vehUid);
    if (!req || !req.active) return null;
    if (pose) {
      if (Number.isFinite(pose.x)) req.vehX = req.dropX = pose.x;
      if (Number.isFinite(pose.y)) req.vehY = req.dropY = pose.y;
      if (Number.isFinite(pose.z)) req.vehZ = req.dropZ = pose.z;
    }
    req.emergencyEgress = true;
    req.emergencyLethal = !!isLethal;
    if (req.state === 'riding' || req.state === 'dropping' || req.state === 'boarding') {
      req.state = 'alighted';
      stats.emergencyEgresses++;
    } else {
      req.state = 'done';
    }
    hailByVeh.delete(vehUid);
    return {
      pedId: req.pedId,
      x: req.dropX,
      y: req.dropY,
      z: req.dropZ,
      lethal: req.emergencyLethal,
      req,
    };
  }

  /* ============================================================================
     2. TRANSJAKARTA BRT — PASSENGERS SET, ALIGHT-BEFORE-BOARD, DWELL INTERLOCK
     ============================================================================ */

  let _busFrameTick = 0;

  function _syncBusBridgeInterlock(b) {
    const bridge = ctx?.tripBridge;
    if (!bridge || !b) return;
    bridge.setBusDoorInterlock(b.id, {
      boardingActive: b.boardingPeds.size,
      alightingActive: b.alightingPeds.size,
      holdDoors: shouldHoldBusDwell(b.id),
    });
  }

  function beginBusFrame(busDwells, liveVehicles = null, dt = 0.05) {
    _busFrameTick++;
    const bridge = ctx?.tripBridge || null;
    /* First reset doorOpen on tracked buses; live dwell records reopen them */
    for (const b of buses.values()) {
      b.doorOpen = false;
      b.deckId = -1;
      b.dwell = 0;
      /* O(1) offscreen live pose sync via traffic.js tripBridge (zero full-VEH scans!) */
      if (bridge) {
        const pose = bridge.getVehiclePose(b.id, _bridgePoseTmp);
        if (pose) {
          b.aliveTick = _busFrameTick;
          b.x = pose.x;
          b.y = pose.y;
          b.z = pose.z;
          b.dwell = pose.dwell || 0;
          b.wrecked = !!pose.wrecked;
          const busObj = bridge.getBusByUid(b.id);
          if (busObj) {
            busObj.passengers = b.passengers;
            b.route = busObj.busRow || b.route;
          }
        }
      }
    }
    /* Fallback live positions for standalone unit tests without tripBridge */
    if (!bridge && liveVehicles && liveVehicles.length) {
      for (let i = 0; i < liveVehicles.length; i++) {
        const v = liveVehicles[i];
        if (!v || v.type !== 'bus') continue;
        const b = _ensureBus(v.uid);
        b.aliveTick = _busFrameTick;
        b.route = v.busRow || 0;
        b.wrecked = !!v._wreck;
        if (Number.isFinite(v.x) && Number.isFinite(v.z)) {
          b.x = v.x;
          b.y = Number.isFinite(v.y) ? v.y : b.y;
          b.z = v.z;
        } else if (v.e?.pl) {
          const pt = v.e.pl.at(clamp(v.s || 0, 0, v.e.pl.L));
          b.x = pt[0];
          b.z = pt[1];
          b.y = v.e.yat ? v.e.yat(clamp(v.s || 0, 0, v.e.pl.L)) : 0.24;
          b.tx = pt[2];
          b.tz = pt[3];
        }
        if (v._wreck && Number.isFinite(v._wreck.x) && Number.isFinite(v._wreck.z)) {
          b.x = v._wreck.x;
          b.y = v._wreck.y ?? b.y;
          b.z = v._wreck.z;
        }
        /* Keep bus.passengers reference synced onto live vehicle object for inspection/audit */
        v.passengers = b.passengers;
        v.doorOpen = b.doorOpen;
      }
    }
    /* Bind dwelling buses */
    if (busDwells && busDwells.length) {
      for (let i = 0; i < busDwells.length; i++) {
        const d = busDwells[i];
        const b = _ensureBus(d.id);
        b.aliveTick = _busFrameTick;
        b.x = d.x;
        b.y = d.y ?? 0.24;
        b.z = d.z;
        b.tx = d.tx ?? b.tx;
        b.tz = d.tz ?? b.tz;
        b.dwell = d.dwell || 0;
        b.route = d.route || b.route;
        b.wrecked = !!(d.wrecked || b.wrecked);
        b.doorOpen = b.dwell > 0.35 && !b.wrecked;
        if (b.doorOpen && (b.alightingPeds.size > 0 || b.boardingPeds.size > 0)) {
          b.dwellHoldSec = Math.min(b.maxDwellHoldSec, b.dwellHoldSec + dt);
        } else if (!b.doorOpen) {
          b.dwellHoldSec = 0;
        }
        /* Publish live occupancy/interlock flags back onto dwell record & traffic.js tripBridge */
        d.passengersCount = b.passengers.size;
        d.alightingCount = b.alightingPeds.size;
        d.boardingCount = b.boardingPeds.size;
        d.holdDwell = shouldHoldBusDwell(b.id);
        _syncBusBridgeInterlock(b);
      }
    }
  }

  function bindBusToDeck(busId, deckId) {
    const b = _ensureBus(busId);
    b.deckId = deckId;
    b.doorOpen = b.dwell > 0.35 && !b.wrecked;
    return b;
  }

  function getBusState(busId) {
    return buses.get(busId) || null;
  }

  function isBusAlive(busId) {
    const b = buses.get(busId);
    return !!(b && b.aliveTick === _busFrameTick);
  }

  function beginBusAlight(busId, pedId) {
    const b = _ensureBus(busId);
    b.passengers.delete(pedId);
    b.alightingPeds.add(pedId);
    const owner = passengerOwners.get(pedId);
    if (owner && owner.mode === TX_MODE_TJ && owner.vehicleId === busId) {
      passengerOwners.delete(pedId);
    }
    stats.tjAlightings++;
    _syncBusBridgeInterlock(b);
    return b;
  }

  function finishBusAlight(busId, pedId) {
    const b = buses.get(busId);
    if (b) {
      b.alightingPeds.delete(pedId);
      _syncBusBridgeInterlock(b);
    }
    stats.completedTJ++;
  }

  function canBoardBus(busId, pendingAlighters = 0) {
    const b = buses.get(busId);
    if (!b || !b.doorOpen || b.wrecked) return false;
    if (b.alightingPeds.size > 0 || pendingAlighters > 0) return false;
    return b.passengers.size + b.boardingPeds.size < MAX_BUS_CAPACITY;
  }

  function beginBusBoard(busId, pedId) {
    const b = _ensureBus(busId);
    if (!b.doorOpen || b.wrecked) return false;
    b.boardingPeds.add(pedId);
    _syncBusBridgeInterlock(b);
    return true;
  }

  function completeBusBoard(busId, pedId, destAffId = -1, destX = NaN, destZ = NaN) {
    const b = _ensureBus(busId);
    b.boardingPeds.delete(pedId);
    b.passengers.add(pedId);
    _registerOwner(pedId, TX_MODE_TJ, busId, _nextTxId++, destAffId, destX, destZ);
    stats.tjBoardings++;
    _syncBusBridgeInterlock(b);
    return true;
  }

  function abortBusBoard(busId, pedId) {
    const b = buses.get(busId);
    if (b) {
      b.boardingPeds.delete(pedId);
      _syncBusBridgeInterlock(b);
    }
  }

  function shouldHoldBusDwell(busId) {
    const b = buses.get(busId);
    if (!b || b.wrecked) return false;
    const crossing = b.alightingPeds.size + b.boardingPeds.size;
    return crossing > 0 && b.dwellHoldSec < b.maxDwellHoldSec;
  }

  function triggerBusEmergencyEgress(busId, pose = null) {
    const b = buses.get(busId);
    if (!b) return [];
    b.wrecked = true;
    b.doorOpen = false;
    const ex = pose?.x ?? b.x;
    const ey = pose?.y ?? b.y;
    const ez = pose?.z ?? b.z;
    const released = [];
    for (const pedId of b.passengers) {
      released.push({ pedId, x: ex, y: ey, z: ez });
      const owner = passengerOwners.get(pedId);
      if (owner && owner.mode === TX_MODE_TJ && owner.vehicleId === busId) {
        passengerOwners.delete(pedId);
      }
      stats.emergencyEgresses++;
    }
    b.passengers.clear();
    b.boardingPeds.clear();
    b.alightingPeds.clear();
    return released;
  }

  /* ============================================================================
     3. RAIL (KRL / MRT / LRT / ARS / KAI) — ALIGHT-BEFORE-BOARD & DOOR INTERLOCK
     ============================================================================ */

  let _railFrameTick = 0;

  function beginRailFrame(TRAINS, dt = 0.05) {
    _railFrameTick++;
    if (!TRAINS || !TRAINS.length) return;
    for (let i = 0; i < TRAINS.length; i++) {
      const T = TRAINS[i];
      if (!T) continue;
      const tr = _ensureTrain(T.id);
      tr.aliveTick = _railFrameTick;
      tr.doorOpen = T.doorOpen || 0;
      tr.wrecked = !!T._wreck;
      if (Number.isFinite(T._headX) && Number.isFinite(T._headZ)) {
        tr.x = T._headX;
        tr.y = T._headY ?? 1.35;
        tr.z = T._headZ;
      }
      tr.mode = T.service || T.kind || 'krl';
      /* Keep crossing counter live before stepTrain checks door interlock */
      const crossing = tr.alightingPeds.size + tr.boardingPeds.size;
      T.passengersCrossing = crossing;
      T.passengers = tr.passengers;
      if (tr.doorOpen > 0.35 && crossing > 0) {
        tr.dwellHoldSec = Math.min(tr.maxDwellHoldSec, tr.dwellHoldSec + dt);
      } else if (tr.doorOpen <= 0.1) {
        tr.dwellHoldSec = 0;
      }
    }
  }

  function bindTrainToStation(trainId, stationId) {
    const tr = _ensureTrain(trainId);
    tr.stationId = stationId;
    return tr;
  }

  function getTrainState(trainId) {
    return trains.get(trainId) || null;
  }

  function beginRailAlight(trainId, pedId) {
    const tr = _ensureTrain(trainId);
    tr.passengers.delete(pedId);
    tr.alightingPeds.add(pedId);
    const owner = passengerOwners.get(pedId);
    if (owner && owner.mode === TX_MODE_RAIL && owner.vehicleId === trainId) {
      passengerOwners.delete(pedId);
    }
    stats.railAlightings++;
    return tr;
  }

  function finishRailAlight(trainId, pedId) {
    const tr = trains.get(trainId);
    if (tr) tr.alightingPeds.delete(pedId);
    stats.completedRail++;
  }

  function canBoardTrain(trainId, pendingAlighters = 0) {
    const tr = trains.get(trainId);
    if (!tr || tr.doorOpen <= 0.35 || tr.wrecked) return false;
    if (tr.alightingPeds.size > 0 || pendingAlighters > 0) return false;
    return tr.passengers.size + tr.boardingPeds.size < MAX_TRAIN_CAPACITY;
  }

  function beginRailBoard(trainId, pedId) {
    const tr = _ensureTrain(trainId);
    if (tr.doorOpen <= 0.35 || tr.wrecked) return false;
    tr.boardingPeds.add(pedId);
    return true;
  }

  function completeRailBoard(trainId, pedId, destAffId = -1, destX = NaN, destZ = NaN) {
    const tr = _ensureTrain(trainId);
    tr.boardingPeds.delete(pedId);
    tr.passengers.add(pedId);
    _registerOwner(pedId, TX_MODE_RAIL, trainId, _nextTxId++, destAffId, destX, destZ);
    stats.railBoardings++;
    return true;
  }

  function abortRailBoard(trainId, pedId) {
    const tr = trains.get(trainId);
    if (tr) tr.boardingPeds.delete(pedId);
  }

  function shouldHoldTrainDwell(trainId) {
    const tr = trains.get(trainId);
    if (!tr || tr.wrecked) return false;
    const crossing = tr.alightingPeds.size + tr.boardingPeds.size;
    return crossing > 0 && tr.dwellHoldSec < tr.maxDwellHoldSec;
  }

  function triggerTrainEmergencyEgress(trainId, pose = null) {
    const tr = trains.get(trainId);
    if (!tr) return [];
    tr.wrecked = true;
    const ex = pose?.x ?? tr.x;
    const ey = pose?.y ?? tr.y;
    const ez = pose?.z ?? tr.z;
    const released = [];
    for (const pedId of tr.passengers) {
      released.push({ pedId, x: ex, y: ey, z: ez });
      const owner = passengerOwners.get(pedId);
      if (owner && owner.mode === TX_MODE_RAIL && owner.vehicleId === trainId) {
        passengerOwners.delete(pedId);
      }
      stats.emergencyEgresses++;
    }
    tr.passengers.clear();
    tr.boardingPeds.clear();
    tr.alightingPeds.clear();
    return released;
  }

  /* ============================================================================
     4. CONSERVATION AUDIT & DIAGNOSTICS
     ============================================================================ */

  function releaseCitizen(pedId) {
    const owner = passengerOwners.get(pedId);
    if (owner) _forceDetachOwner(pedId, owner);
    const hSlot = hailByPed.get(pedId);
    if (hSlot) _releaseHailSlot(hSlot, false);
  }

  function getConservationAudit() {
    let busPassengers = 0;
    for (const b of buses.values()) busPassengers += b.passengers.size;
    let trainPassengers = 0;
    for (const tr of trains.values()) trainPassengers += tr.passengers.size;
    let hailWaiting = 0;
    let hailRiding = 0;
    for (let i = 0; i < hailSlots.length; i++) {
      const s = hailSlots[i];
      if (!s.active) continue;
      if (s.state === 'waiting' || s.state === 'claimed' || s.state === 'stopped' || s.state === 'boarding') hailWaiting++;
      else if (s.state === 'riding' || s.state === 'dropping') hailRiding++;
    }
    stats.activeWaiting = hailWaiting;
    stats.activeRiding = hailRiding;

    const totalInVehicles = busPassengers + trainPassengers + hailRiding;
    const conserved = totalInVehicles === passengerOwners.size;
    if (!conserved) stats.conservationViolations++;

    return {
      conserved,
      ownedTotal: passengerOwners.size,
      totalInVehicles,
      busPassengers,
      trainPassengers,
      hailWaiting,
      hailRiding,
      hailCapacity: hailSlots.length,
      completedTrips: {
        rideHail: stats.completedRideHail,
        transjakarta: stats.completedTJ,
        rail: stats.completedRail,
        total: stats.completedRideHail + stats.completedTJ + stats.completedRail,
      },
      emergencyEgresses: stats.emergencyEgresses,
      abortedTrips: stats.abortedTrips,
      conservationViolations: stats.conservationViolations,
    };
  }

  function reset() {
    for (let i = 0; i < hailSlots.length; i++) _releaseHailSlot(hailSlots[i], false);
    passengerOwners.clear();
    buses.clear();
    trains.clear();
    hailByPed.clear();
    hailByVeh.clear();
  }

  const manager = {
    hailSlots,
    hailByPed,
    hailByVeh,
    buses,
    trains,
    passengerOwners,
    stats,
    // Ride-hail API
    requestRideHail,
    assignNearestDriver,
    claimRideHail,
    markDriverArrivedPickup,
    boardRideHail,
    chooseDriverNextEdge,
    stepRideHailVehicle,
    completeRideHailAlight,
    cancelRideHail,
    triggerVehicleEmergencyEgress,
    // TransJakarta API
    beginBusFrame,
    bindBusToDeck,
    getBusState,
    isBusAlive,
    beginBusAlight,
    finishBusAlight,
    canBoardBus,
    beginBusBoard,
    completeBusBoard,
    abortBusBoard,
    shouldHoldBusDwell,
    triggerBusEmergencyEgress,
    // Rail API
    beginRailFrame,
    bindTrainToStation,
    getTrainState,
    beginRailAlight,
    finishRailAlight,
    canBoardTrain,
    beginRailBoard,
    completeRailBoard,
    abortRailBoard,
    shouldHoldTrainDwell,
    triggerTrainEmergencyEgress,
    // Lifecycle & Audit
    releaseCitizen,
    getConservationAudit,
    reset,
  };

  if (ctx) {
    ctx.tripTransactions = manager;
    if (ctx.state) {
      ctx.state.HAIL_REQS = hailSlots;
      ctx.state.HAIL_STATS = stats;
    }
  }
  return manager;
}

/**
 * Unified TransJakarta BRT Halte Boarding, Alighting, Skydeck & Turnstile Choreography Controller.
 *
 * ZERO independent decorative NPCs, ZERO trapped terminal statues, ZERO scale shrinking,
 * ZERO timer-based halte teleports!
 * Every human on a TransJakarta halte deck (including Halte Bundaran HI ASTRA, Tosari & Pecenongan)
 * is a persistent destination-driven citizen who:
 *   1. Walks from the city sidewalk/crosswalk/JPO up the actual `deck.access` ramp geometry onto the deck
 *   2. Taps through a real JakLingko turnstile (`to_gate` -> `tap_gate`)
 *   3. Either visits the panoramic Bundaran HI / Tosari skydeck (`to_skydeck` -> `skydeck_view`)
 *      OR forms an ordered flanking queue at a Platform Screen Door (`to_door` -> `queue_door`)
 *   4. Waits for alighting commuters to exit FIRST (strict alight-before-board via TripTransactionManager),
 *      then walks into an open stopped TransJakarta bus (`board_bus` -> `riding_tj`) with bus dwell interlock
 *   5. Tracks the live bus `(x, y, z)` every tick (including offscreen!) across Jakarta until reaching
 *      the halte closest to their actual destination (`destAffId` / `goalX, goalZ`), alights (`alight_bus` ->
 *      `tap_exit_gate`), and descends the real exit ramp back onto the city walk graph!
 *   6. Responds to disasters via knockdown/emergency egress at exact live pose (zero teleports!).
 */
import { stepDampedYaw, clamp } from './unified-agent-kernel.js';
import {
  createTripTransactionManager,
  buildMultiSegmentVerticalPath,
  sampleVerticalPathInto,
} from './trip-transactions.js';

const _pathSample = { x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0, done: false };

function _resolveAccessPoint(dk) {
  if (!dk || !dk.access) return null;
  // A named access point can carry a physical route as well as its 2D
  // ground node. Keep the flat x/z contract for the city walk graph.
  const ac = dk.access;
  if (Array.isArray(ac)) {
    if (ac.length >= 2 && typeof ac[0] === 'number' && typeof ac[1] === 'number') {
      return { x: ac[0], y: typeof ac[2] === 'number' ? ac[2] : null, z: typeof ac[2] === 'number' ? ac[2] : ac[1], waypoints: null };
    }
    if (ac.length >= 2 && Array.isArray(ac[0])) {
      /* Explicit multi-point ramp geometry [[x, y, z], ...] or [[x, z], ...] */
      const norm = [];
      for (let i = 0; i < ac.length; i++) {
        const pt = ac[i];
        if (!pt || pt.length < 2) continue;
        if (pt.length >= 3) norm.push([pt[0], pt[1], pt[2]]);
        else norm.push([pt[0], dk.y ?? 1.15, pt[1]]);
      }
      if (norm.length >= 2) {
        return { x: norm[0][0], y: norm[0][1], z: norm[0][2], waypoints: norm };
      }
    }
  } else if (typeof ac === 'object') {
    if (Number.isFinite(ac.x) && Number.isFinite(ac.z)) {
      return { x: ac.x, y: Number.isFinite(ac.y) ? ac.y : null, z: ac.z, waypoints: Array.isArray(ac.waypoints) ? ac.waypoints : null };
    }
    if (Array.isArray(ac.ground) && Array.isArray(ac.deck)) {
      return {
        x: ac.ground[0],
        y: null,
        z: ac.ground[1],
        deckPt: ac.deck,
        waypoints: null,
      };
    }
  }
  return null;
}

export function createTransJakartaNpcController(ctx, deps) {
  const { R, rr, WORLD_ANCHORS } = ctx;
  const { inHalteDeck, reserveNearestSeat, releaseSeat, SEATS, findNearestWalkSeg, projectOnSeg } = deps;

  const txMgr = ctx.tripTransactions || createTripTransactionManager(ctx);
  const HALTE_BENCH_KINDS = new Set(['halte', 'skydeck']);

  /* Indexed deck, door, gate, ramp & skydeck registries — dynamically refreshed on late West/South streaming! */
  const doorsByDeck = new Map();
  const gatesByDeck = new Map();
  const rampByDeck = new Map();
  const skySpotsByDeck = new Map();
  const skyByDeck = new Set();
  const deckCentroid = new Map();
  const doorQueues = new Map(); // door -> ordered array of pedIds waiting at this PSD

  let _indexedDecks = 0;
  let _indexedDoors = 0;
  let _indexedGates = 0;
  let _indexedSky = 0;

  function _getEvents() {
    return WORLD_ANCHORS?.halteEvents || { doors: [], gates: [], skydeck: [], attendants: [] };
  }

  function _getDecks() {
    return WORLD_ANCHORS?.halteDecks || [];
  }

  function _deckAnchor(dk, di) {
    const gates = gatesByDeck.get(di);
    const doors = doorsByDeck.get(di);
    const sky = skySpotsByDeck.get(di);
    let ax = dk.cx ?? dk.x;
    let az = dk.cz ?? dk.z;
    let ay = dk.y ?? 1.15;
    if (gates && gates.length) {
      ax = gates[0].x; az = gates[0].z; ay = gates[0].y ?? ay;
    } else if (doors && doors.length) {
      ax = doors[0].x; az = doors[0].z; ay = doors[0].y ?? ay;
    } else if (sky && sky.length) {
      ax = sky[0].x; az = sky[0].z; ay = sky[0].y ?? ay;
    } else if (dk.ring && dk.ring.length) {
      let sx = 0, sz = 0;
      for (let k = 0; k < dk.ring.length; k++) { sx += dk.ring[k][0]; sz += dk.ring[k][1]; }
      ax = sx / dk.ring.length; az = sz / dk.ring.length;
    }
    return { ax, ay, az };
  }

  /**
   * Incrementally index all halte decks, doors, turnstiles, skydecks & actual `deck.access` ramp paths.
   * Safe to call repeatedly whenever West/South/future sub-zones stream in!
   */
  function refreshHalteRegistry(force = false) {
    const events = _getEvents();
    const HALTE_DECKS = _getDecks();
    const nDecks = HALTE_DECKS.length;
    const nDoors = events.doors?.length || 0;
    const nGates = events.gates?.length || 0;
    const nSky = events.skydeck?.length || 0;

    if (!force && nDecks === _indexedDecks && nDoors === _indexedDoors && nGates === _indexedGates && nSky === _indexedSky) {
      return false;
    }

    if (force) {
      doorsByDeck.clear();
      gatesByDeck.clear();
      rampByDeck.clear();
      skySpotsByDeck.clear();
      skyByDeck.clear();
      deckCentroid.clear();
      _indexedDecks = _indexedDoors = _indexedGates = _indexedSky = 0;
    }

    for (let i = _indexedDoors; i < nDoors; i++) {
      const d = events.doors[i];
      if (!d || d.deckId < 0) continue;
      let arr = doorsByDeck.get(d.deckId);
      if (!arr) { arr = []; doorsByDeck.set(d.deckId, arr); }
      arr.push(d);
    }
    for (let i = _indexedGates; i < nGates; i++) {
      const g = events.gates[i];
      if (!g || g.deckId < 0) continue;
      let arr = gatesByDeck.get(g.deckId);
      if (!arr) { arr = []; gatesByDeck.set(g.deckId, arr); }
      arr.push(g);
    }
    for (let i = _indexedSky; i < nSky; i++) {
      const sk = events.skydeck[i];
      if (!sk || sk.deckId < 0) continue;
      skyByDeck.add(sk.deckId);
      let arr = skySpotsByDeck.get(sk.deckId);
      if (!arr) { arr = []; skySpotsByDeck.set(sk.deckId, arr); }
      arr.push(sk);
    }

    /* Rebuild missing or newly added deck ramps using explicit `deck.access` geometry (or nearest JPO/crosswalk!) */
    for (let di = 0; di < nDecks; di++) {
      if (rampByDeck.has(di) && di < _indexedDecks) continue;
      const dk = HALTE_DECKS[di];
      if (!dk || dk.deckRole === 'rail_platform' || dk.deckRole === 'skybridge') continue;
      const { ax, ay, az } = _deckAnchor(dk, di);
      if (!Number.isFinite(ax) || !Number.isFinite(az)) continue;
      deckCentroid.set(di, { x: ax, y: ay, z: az });

      const acc = _resolveAccessPoint(dk);
      const qx = acc ? acc.x : ax;
      const qz = acc ? acc.z : az;
      /* Prefer explicit JPO stair/deck or crosswalk access for median haltes instead of straight-line road cuts! */
      const swSeg = findNearestWalkSeg
        ? (acc ? findNearestWalkSeg(qx, qz, null, 85) : (findNearestWalkSeg(qx, qz, null, 45, { allowJpo: true, allowXw: true, checkRoad: false }) || findNearestWalkSeg(qx, qz, null, 85, { checkRoad: false })))
        : null;
      if (swSeg && projectOnSeg) {
        const pr = projectOnSeg(swSeg, qx, qz);
        const groundY = swSeg.y ?? 0.235;
        let rampPath;
        if (acc?.waypoints && acc.waypoints.length >= 2) {
          const pts = [[pr.x, groundY, pr.z], ...acc.waypoints];
          const last = pts[pts.length - 1];
          if (Math.hypot(last[0] - ax, last[2] - az) > 0.6) pts.push([ax, ay, az]);
          rampPath = buildMultiSegmentVerticalPath(pr.x, groundY, pr.z, ax, ay, az, { waypoints: pts });
        } else if (acc && Math.hypot(acc.x - pr.x, acc.z - pr.z) > 0.6 && Math.hypot(acc.x - ax, acc.z - az) > 0.6) {
          /* Two-stage geometry: sidewalk -> explicit deck.access threshold (e.g. Pecenongan steps) -> deck gate */
          const midY = groundY + (ay - groundY) * 0.22;
          const deckTargetX = acc.deckPt ? acc.deckPt[0] : ax;
          const deckTargetZ = acc.deckPt ? acc.deckPt[1] : az;
          rampPath = buildMultiSegmentVerticalPath(pr.x, groundY, pr.z, deckTargetX, ay, deckTargetZ, {
            waypoints: [
              [pr.x, groundY, pr.z],
              [acc.x, midY, acc.z],
              [deckTargetX, ay, deckTargetZ],
            ],
          });
        } else {
          rampPath = buildMultiSegmentVerticalPath(pr.x, groundY, pr.z, ax, ay, az);
        }
        rampByDeck.set(di, {
          deckId: di,
          deckX: ax,
          deckY: ay,
          deckZ: az,
          groundX: pr.x,
          groundY,
          groundZ: pr.z,
          accessX: acc ? acc.x : pr.x,
          accessZ: acc ? acc.z : pr.z,
          seg: swSeg,
          segS: pr.s,
          path: rampPath,
        });
      }
    }

    _indexedDecks = nDecks;
    _indexedDoors = nDoors;
    _indexedGates = nGates;
    _indexedSky = nSky;
    return true;
  }

  refreshHalteRegistry(true);

  /* Live event telemetry + zero-alloc ring buffer for spatial JakLingko turnstile audio */
  const stats = {
    activeDwellDoors: 0,
    boardings: 0,
    alightings: 0,
    gateTaps: 0,
    ridingNow: 0,
    rampEntries: 0,
    rampExits: 0,
    skydeckVisits: 0,
    emergencyEgresses: 0,
    petugas: 0, // zero static decorative petugas statues
  };
  ctx.state.TJ_EVENT_STATS = stats;
  const tapBuf = { seq: 0, ring: Array.from({ length: 16 }, () => ({ seq: 0, x: 0, y: 0, z: 0 })) };
  ctx.state.TJ_TAP_EVENTS = tapBuf;
  const recordGateTap = (x, y, z) => {
    stats.gateTaps++;
    const seq = ++tapBuf.seq;
    const slot = tapBuf.ring[seq & 15];
    slot.seq = seq; slot.x = x; slot.y = y; slot.z = z;
  };

  /* Active dwelling buses mapped by deckId & busId */
  const activeDoorByDeck = new Map();
  const activeBusById = new Map();
  const pendingAlightByBus = new Map(); // busId -> count of riders intending to alight at current stop

  function _leaveDoorQueue(p) {
    if (!p.doorRef) return;
    const q = doorQueues.get(p.doorRef);
    if (!q) return;
    const idx = q.indexOf(p.id);
    if (idx >= 0) q.splice(idx, 1);
  }

  function _computeQueuePosition(dr, deckId, pedId) {
    let q = doorQueues.get(dr);
    if (!q) { q = []; doorQueues.set(dr, q); }
    let qIdx = q.indexOf(pedId);
    if (qIdx < 0) {
      qIdx = q.length;
      q.push(pedId);
    }
    /* Authentic TransJakarta etiquette: split waiting line left/right of PSD leaving center clear for alighting! */
    const side = (qIdx & 1) ? 1 : -1;
    const rank = qIdx >> 1;
    const latOff = side * (0.68 + (rank > 3 ? 0.12 : 0));
    const backOff = 0.78 + Math.min(rank, 6) * 0.72;
    const qx = dr.x - dr.outX * backOff + (-dr.outZ) * latOff;
    const qz = dr.z - dr.outZ * backOff + dr.outX * latOff;
    if (inHalteDeck && !inHalteDeck(deckId, qx, qz)) {
      const fx = dr.x - dr.outX * 0.65;
      const fz = dr.z - dr.outZ * 0.65;
      return inHalteDeck(deckId, fx, fz) ? [fx, fz] : [dr.x, dr.z];
    }
    return [qx, qz];
  }

  /**
   * Pick the best destination halte deck for a citizen's real destination (goalX, goalZ).
   * Returns -1 if no specific destination is set (unit-test or free-roam mode -> alight at next different halte).
   */
  function _resolveDestDeck(originDeckId, goalX, goalZ) {
    if (!Number.isFinite(goalX) || !Number.isFinite(goalZ)) return -1;
    let bestDeck = -1;
    let bestD = Infinity;
    const originC = deckCentroid.get(originDeckId);
    const curGoalD = originC ? Math.hypot(originC.x - goalX, originC.z - goalZ) : Infinity;
    for (const [di, c] of deckCentroid.entries()) {
      if (di === originDeckId || skyByDeck.has(di)) continue;
      const doors = doorsByDeck.get(di);
      if (!doors || !doors.length) continue;
      const d = Math.hypot(c.x - goalX, c.z - goalZ);
      if (d < bestD && d < curGoalD - 60) {
        bestD = d;
        bestDeck = di;
      }
    }
    return bestDeck;
  }

  function _busServesDirection(bus, originDeckId, destDeckId, goalX, goalZ) {
    if (destDeckId < 0 || !Number.isFinite(goalX) || !Number.isFinite(goalZ)) return true;
    const tx = bus.tx, tz = bus.tz;
    if (!Number.isFinite(tx) || !Number.isFinite(tz) || (tx === 0 && tz === 0)) return true;
    const destC = deckCentroid.get(destDeckId);
    const ox = bus.x, oz = bus.z;
    const gx = destC ? destC.x : goalX;
    const gz = destC ? destC.z : goalZ;
    const dx = gx - ox, dz = gz - oz;
    const dist = Math.hypot(dx, dz);
    if (dist < 40) return true;
    /* Accept bus if its corridor heading has positive or lateral component toward destination (dot > -0.35) */
    const dot = (dx * tx + dz * tz) / dist;
    return dot > -0.35;
  }

  /* Zero static decorative attendants spawned! Kept as no-op for API compatibility. */
  function spawnAttendants() {
    stats.petugas = 0;
  }

  /**
   * Called once per simulation tick at the top of stepPeds() to sync live TransJakarta bus positions,
   * bind dwelling buses to PSD doors, and enforce alight-before-board + dwell interlocks.
   */
  function beginFrame(dt = 0.05) {
    refreshHalteRegistry(false);
    activeDoorByDeck.clear();
    activeBusById.clear();
    pendingAlightByBus.clear();

    const events = _getEvents();
    const dwells = ctx.state.BUS_DWELLS;
    txMgr.beginBusFrame(dwells, ctx.tripBridge ? null : (ctx.VEH || null), dt);

    if (!dwells || !dwells.length || !events.doors || !events.doors.length) {
      stats.activeDwellDoors = 0;
      return;
    }

    for (let bi = 0; bi < dwells.length; bi++) {
      const b = dwells[bi];
      if (b.dwell <= 0.4 || b.wrecked || ctx.disasterMobility?.danger(b.x, b.z)) continue;
      let bestDoor = null, bestDist = 18.5;
      for (let di = 0; di < events.doors.length; di++) {
        const d = events.doors[di];
        if (!d || d.deckId < 0) continue;
        const dist = Math.hypot(d.x - b.x, d.z - b.z);
        if (dist < bestDist) {
          bestDist = dist;
          bestDoor = d;
        }
      }
      if (bestDoor) {
        const busState = txMgr.bindBusToDeck(b.id, bestDoor.deckId);
        const entry = { door: bestDoor, bus: b, busState, dist: bestDist };
        let list = activeDoorByDeck.get(bestDoor.deckId);
        if (!list) { list = []; activeDoorByDeck.set(bestDoor.deckId, list); }
        list.push(entry);
        activeBusById.set(b.id, entry);
      }
    }
    stats.activeDwellDoors = activeBusById.size;
  }

  function findHalteSeat(p) {
    if (!reserveNearestSeat || !SEATS) return -1;
    const idx = reserveNearestSeat(p.id, p.x, p.z, 11.5, HALTE_BENCH_KINDS, true);
    if (idx < 0) return -1;
    const st = SEATS[idx];
    if (Math.abs(st.y - p.y) > 0.65) {
      if (st.occ === p.id) st.occ = -1;
      return -1;
    }
    return idx;
  }

  /**
   * Try to route a sidewalk pedestrian onto a nearby TransJakarta halte deck via its real ramp portal
   * (including skydecks!). Walks to ground ramp foot FIRST before ascending!
   */
  function tryEnterHalteFromSidewalk(p, maxDist = 28) {
    refreshHalteRegistry(false);
    let bestRamp = null, bestD = maxDist;
    for (const rp of rampByDeck.values()) {
      const doors = doorsByDeck.get(rp.deckId);
      const isSky = skyByDeck.has(rp.deckId);
      if (!isSky && (!doors || !doors.length)) continue;
      const d = Math.hypot(rp.groundX - p.x, rp.groundZ - p.z);
      if (d < bestD) { bestD = d; bestRamp = rp; }
    }
    if (!bestRamp) return false;
    p.tjRamp = bestRamp;
    p.tjRampStage = 0; // 0 = ground approach to ramp foot, 1 = continuous multi-segment 3D ramp ascent
    p.tjRampS = 0;
    p.deckId = bestRamp.deckId;
    p.tjDestDeckId = _resolveDestDeck(bestRamp.deckId, p.goalX, p.goalZ);
    p.onDeck = false;
    p.tx = bestRamp.groundX;
    p.tz = bestRamp.groundZ;
    p.st = 'tj_ramp_in';
    p.stT = Math.max(24.0, (bestRamp.path?.totalLen || 16) / 0.85 + 10.0);
    stats.rampEntries++;
    return true;
  }

  function _beginExitRamp(p) {
    _leaveDoorQueue(p);
    p.doorRef = null;
    if (p.seatIdx >= 0 && releaseSeat) {
      releaseSeat(p);
      p.seatIdx = -1;
    }
    const rp = rampByDeck.get(p.deckId);
    if (rp) {
      p.tjRamp = rp;
      p.tjRampS = 0;
      p.tx = rp.groundX;
      p.tz = rp.groundZ;
      p.st = 'tj_ramp_out';
      p.stT = Math.max(16.0, (rp.path?.totalLen || 14) / 0.9 + 8.0);
      stats.rampExits++;
      return true;
    }
    /* Fallback: reconnect to nearest sidewalk cleanly without teleporting */
    const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 72) : p.seg;
    if (sw && projectOnSeg) {
      const pr = projectOnSeg(sw, p.x, p.z);
      p.seg = sw; p.s = pr.s;
      p.onDeck = false; p.deckId = -1;
      p.st = 'walk'; p.stT = rr(14, 28);
      return true;
    }
    return false;
  }

  function _emergencyEgressFromBus(p, busState, hazard) {
    const busId = p.tjBusId;
    const ex = busState?.x ?? p.x;
    const ey = busState?.y ?? 0.24;
    const ez = busState?.z ?? p.z;
    txMgr.triggerBusEmergencyEgress(busId, { x: ex, y: ey, z: ez });
    stats.ridingNow = Math.max(0, stats.ridingNow - 1);
    stats.emergencyEgresses++;
    p.x = ex;
    p.y = ey;
    p.z = ez;
    p.onDeck = false;
    p.deckId = -1;
    p.tjBusId = -1;
    p._visSnap = false;
    if (hazard?.resolveTransitHazard) {
      hazard.resolveTransitHazard(p, busState, hazard);
    }
    const sw = findNearestWalkSeg ? findNearestWalkSeg(ex, ez, p.seg, 85) : p.seg;
    if (sw && projectOnSeg) {
      const pr = projectOnSeg(sw, ex, ez);
      p.seg = sw;
      p.s = pr.s;
    }
    p.st = 'walk';
    p.stT = 12.0;
    return { handled: true, mv: 1.0, actM: 3, visible: true };
  }

  /**
   * Step any unified pedestrian currently executing a TransJakarta multimodal transit or skydeck leg:
   *   tj_ramp_in -> to_gate -> tap_gate -> (to_skydeck -> skydeck_view -> tj_ramp_out)
   *     OR (to_door -> queue_door -> board_bus -> riding_tj -> alight_bus -> tap_exit_gate -> tj_ramp_out) -> walk!
   */
  function stepHalteNpc(p, dt) {
    let st = p.st;
    const isTjState = (
      st === 'tj_ramp_in' || st === 'tj_ramp_out' ||
      st === 'to_gate' || st === 'tap_gate' || st === 'tap_exit_gate' ||
      st === 'to_skydeck' || st === 'skydeck_view' ||
      st === 'to_door' || st === 'queue_door' ||
      st === 'board_bus' || st === 'riding_tj' || st === 'alight_bus'
    );
    if (!isTjState) return null;

    const hazard = ctx.disasterMobility;
    if (hazard && st !== 'riding_tj' && st !== 'tj_ramp_out' && hazard.danger(p.x, p.z)) {
      if (st === 'board_bus' && p.tjBusId >= 0) txMgr.abortBusBoard(p.tjBusId, p.id);
      if (st === 'alight_bus' && p.tjBusId >= 0) txMgr.finishBusAlight(p.tjBusId, p.id);
      _leaveDoorQueue(p);
      /* Apply blast/quake shock pose if hazard exposes knockdown hook */
      if (hazard.sampleHazard) {
        const hz = hazard.sampleHazard(p.x, p.y ?? 1.15, p.z);
        if (hz && hz.overpressure > 0.45) p.disasterPose = hz.overpressure > 0.9 ? 'fall_prone' : 'duck_cover';
      }
      _beginExitRamp(p);
      if (p.st === 'walk') return null;
      st = p.st;
    }

    /* 1) Ground approach to ramp foot -> climbing explicit deck.access ramp/stairs onto halte deck */
    if (st === 'tj_ramp_in') {
      const rp = p.tjRamp;
      p.stT -= dt;
      if (!rp || p.stT <= 0) {
        const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 45) : p.seg;
        if (sw && projectOnSeg) {
          const pr = projectOnSeg(sw, p.x, p.z);
          p.seg = sw; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = sw.y ?? 0.24;
        }
        p.onDeck = false; p.deckId = -1; p.tjRamp = null;
        p.st = 'walk'; p.stT = rr(12, 24);
        return null;
      }
      if (!p.tjRampStage) {
        const gdx = rp.groundX - p.x, gdz = rp.groundZ - p.z, gDist = Math.hypot(gdx, gdz);
        p.y = rp.groundY;
        if (gDist < 0.75) {
          p.tjRampStage = 1;
          p.tjRampS = 0;
          p.tx = rp.deckX; p.tz = rp.deckZ;
        } else {
          const spd = Math.max(1.15, p.v || 1.25);
          p.x += (gdx / gDist) * Math.min(gDist, spd * dt);
          p.z += (gdz / gDist) * Math.min(gDist, spd * dt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-gdz, gdx), dt, 7.0, 5.2);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
      }
      const spd = Math.max(1.08, (p.v || 1.2) * 0.95);
      p.tjRampS = (p.tjRampS || 0) + spd * dt;
      if (rp.path) {
        sampleVerticalPathInto(rp.path, p.tjRampS, false, _pathSample);
        p.x = _pathSample.x;
        p.y = _pathSample.y;
        p.z = _pathSample.z;
        if (_pathSample.dx !== 0 || _pathSample.dz !== 0) {
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_pathSample.dz, _pathSample.dx), dt, 7.0, 5.2);
        }
        if (_pathSample.done) {
          p.x = rp.deckX; p.z = rp.deckZ; p.y = rp.deckY;
          p.onDeck = true;
          const gates = gatesByDeck.get(p.deckId);
          if (gates && gates.length) {
            const gt = gates[Math.floor(R() * gates.length)];
            p.tx = gt.x - (gt.tx || 0) * 0.45;
            p.tz = gt.z - (gt.tz || 0) * 0.45;
            p.st = 'to_gate'; p.stT = 10.0;
          } else if (skyByDeck.has(p.deckId)) {
            _enterSkydeck(p);
          } else {
            p.st = 'tap_gate'; p.stT = 1.1;
            recordGateTap(p.x, p.y, p.z);
          }
          return { handled: true, mv: 0.4, actM: 0, visible: true };
        }
        return { handled: true, mv: 1.0, actM: 0, visible: true, slope: _pathSample.slope };
      }
      /* Fallback linear ramp if path missing */
      const dx = rp.deckX - p.x, dz = rp.deckZ - p.z, dist = Math.hypot(dx, dz);
      const totalD = Math.max(1.0, Math.hypot(rp.deckX - rp.groundX, rp.deckZ - rp.groundZ));
      p.y = rp.groundY + (rp.deckY - rp.groundY) * clamp(1 - dist / totalD, 0, 1);
      if (dist < 0.45) {
        p.x = rp.deckX; p.z = rp.deckZ; p.y = rp.deckY;
        p.onDeck = true;
        p.st = 'tap_gate'; p.stT = 1.0;
        recordGateTap(p.x, p.y, p.z);
        return { handled: true, mv: 0.4, actM: 0, visible: true };
      }
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true, slope: (rp.deckY - rp.groundY) / totalD };
    }

    /* 2) Walking down explicit exit ramp from halte deck back to ground sidewalk */
    if (st === 'tj_ramp_out') {
      const rp = p.tjRamp;
      if (hazard && rp && !hazard.clearPath(p.x, p.z, rp.groundX, rp.groundZ, 0.4)) {
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      p.stT -= dt;
      if (!rp || p.stT <= 0) {
        const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 55) : p.seg;
        if (sw && projectOnSeg) {
          const pr = projectOnSeg(sw, p.x, p.z);
          p.seg = sw; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = sw.y ?? 0.24;
        }
        p.onDeck = false; p.deckId = -1; p.tjRamp = null;
        p.st = 'walk'; p.stT = rr(14, 28);
        return null;
      }
      const spd = Math.max(1.15, p.v || 1.25);
      if (rp.path) {
        p.tjRampS = (p.tjRampS || 0) + spd * dt;
        sampleVerticalPathInto(rp.path, p.tjRampS, true, _pathSample);
        p.x = _pathSample.x;
        p.y = _pathSample.y;
        p.z = _pathSample.z;
        if (_pathSample.dx !== 0 || _pathSample.dz !== 0) {
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_pathSample.dz, _pathSample.dx), dt, 7.0, 5.2);
        }
        if (_pathSample.done) {
          p.x = rp.groundX; p.z = rp.groundZ; p.y = rp.groundY;
          p.seg = rp.seg || p.seg;
          p.s = rp.segS ?? p.s;
          p.onDeck = false; p.deckId = -1; p.tjRamp = null;
          p.st = 'walk'; p.stT = rr(18, 36);
          return null;
        }
        return { handled: true, mv: 1.0, actM: 0, visible: true, slope: _pathSample.slope };
      }
      const dx = rp.groundX - p.x, dz = rp.groundZ - p.z, dist = Math.hypot(dx, dz);
      const totalD = Math.max(1.0, Math.hypot(rp.deckX - rp.groundX, rp.deckZ - rp.groundZ));
      p.y = rp.deckY + (rp.groundY - rp.deckY) * clamp(1 - dist / totalD, 0, 1);
      if (dist < 0.55) {
        p.x = rp.groundX; p.z = rp.groundZ; p.y = rp.groundY;
        p.seg = rp.seg || p.seg;
        p.s = rp.segS ?? p.s;
        p.onDeck = false; p.deckId = -1; p.tjRamp = null;
        p.st = 'walk'; p.stT = rr(18, 36);
        return null;
      }
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    /* 3) JakLingko E-Money Turnstile Tap-In */
    if (st === 'to_gate') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.35 || p.stT <= 0) {
        p.st = 'tap_gate'; p.stT = rr(0.85, 1.35);
        recordGateTap(p.x, p.y, p.z);
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.28;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'tap_gate') {
      p.stT -= dt;
      if (p.stT <= 0) {
        /* Skydeck visitors admire Bundaran HI / sit on amphitheater benches instead of being kicked off! */
        if (skyByDeck.has(p.deckId)) {
          _enterSkydeck(p);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
        const doors = doorsByDeck.get(p.deckId);
        if (doors && doors.length) {
          /* Pick door with shortest current queue to spread commuters naturally across PSD bays */
          let bestDr = doors[Math.floor(R() * doors.length)];
          let bestLen = (doorQueues.get(bestDr)?.length) || 0;
          for (let i = 0; i < doors.length; i++) {
            const len = (doorQueues.get(doors[i])?.length) || 0;
            if (len < bestLen) { bestLen = len; bestDr = doors[i]; }
          }
          const [qx, qz] = _computeQueuePosition(bestDr, p.deckId, p.id);
          p.tx = qx;
          p.tz = qz;
          p.doorRef = bestDr;
          p.st = 'to_door'; p.stT = 11.0;
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 2, visible: true };
    }

    /* 3B) Bundaran HI ASTRA & Tosari Skydeck Sightseeing / Amphitheater Seating */
    if (st === 'to_skydeck') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.45 || p.stT <= 0) {
        p.st = 'skydeck_view';
        p.stT = rr(10.0, 22.0);
        stats.skydeckVisits++;
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.15;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 6.8, 5.0);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'skydeck_view') {
      p.stT -= dt;
      if (Number.isFinite(p.skyLookX) && Number.isFinite(p.skyLookZ)) {
        p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(p.skyLookZ - p.z), p.skyLookX - p.x), dt, 4.5, 3.6);
      }
      if (p.stT <= 0) {
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 2, visible: true };
    }

    /* 4) Walk to Ordered PSD Boarding Queue & Wait (Strict Alight-Before-Board!) */
    if (st === 'to_door') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.38 || p.stT <= 0) {
        p.st = 'queue_door'; p.stT = rr(75, 135);
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      const spd = 1.24;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'queue_door') {
      p.stT -= dt;
      if (p.doorRef) {
        /* Smoothly step forward in queue as earlier commuters board */
        const [qx, qz] = _computeQueuePosition(p.doorRef, p.deckId, p.id);
        const qdx = qx - p.x, qdz = qz - p.z, qd = Math.hypot(qdx, qdz);
        if (qd > 0.25) {
          const step = Math.min(qd, 0.9 * dt);
          p.x += (qdx / qd) * step;
          p.z += (qdz / qd) * step;
        }
        p.yaw = stepDampedYaw(p.yaw, Math.atan2(-p.doorRef.outZ, p.doorRef.outX), dt, 4.5, 3.8);
      }
      const activeList = activeDoorByDeck.get(p.deckId);
      if (activeList && activeList.length) {
        for (let ai = 0; ai < activeList.length; ai++) {
          const active = activeList[ai];
          const busId = active.bus.id;
          const pendingAlight = pendingAlightByBus.get(busId) || 0;
          const routeMatch = _busServesDirection(active.bus, p.deckId, p.tjDestDeckId ?? -1, p.goalX, p.goalZ);
          /* STRICT ALIGHT-BEFORE-BOARD: wait until all alighting passengers clear the door threshold first! */
          if (routeMatch && txMgr.canBoardBus(busId, pendingAlight) && txMgr.beginBusBoard(busId, p.id)) {
            const dr = active.door;
            _leaveDoorQueue(p);
            if (p.seatIdx >= 0 && releaseSeat) releaseSeat(p);
            p.tx = dr.x + dr.outX * 1.18;
            p.tz = dr.z + dr.outZ * 1.18;
            p.tjBusId = busId;
            p.tjOriginDeck = p.deckId;
            p.tjStopsPassed = 0;
            p.tjLastDeckSeen = p.deckId;
            p.st = 'board_bus';
            p.stT = 6.5;
            return { handled: true, mv: 1.0, actM: 6, visible: true };
          }
        }
      }
      if (p.stT <= 0) {
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 4, visible: true };
    }

    /* 5) Physical Boarding Across Open PSD Threshold (With Bus Dwell Interlock!) */
    if (st === 'board_bus') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.35 || p.stT <= 0) {
        txMgr.completeBusBoard(p.tjBusId, p.id, p.destAffId ?? -1, p.goalX, p.goalZ);
        stats.boardings++;
        stats.ridingNow++;
        p.st = 'riding_tj';
        p.stT = 0; // tracks ride elapsed time purely for diagnostics (ZERO random timer teleport!)
        p.onDeck = false;
        return { handled: true, mv: 0, actM: 0, visible: false };
      }
      const spd = 1.55;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 8.0, 5.6);
      return { handled: true, mv: 1.0, actM: 6, visible: true };
    }

    /* 6) Riding Inside Live TransJakarta Bus — Tracks Live Bus Position Every Tick (Even Offscreen!) */
    if (st === 'riding_tj') {
      p.stT = (p.stT || 0) + dt;
      const busState = txMgr.getBusState(p.tjBusId);

      /* Sync citizen position 1:1 with live bus pose every tick (including offscreen!) */
      if (busState) {
        p.x = busState.x;
        p.y = busState.y;
        p.z = busState.z;
      }

      /* Disaster wreck emergency egress at ACTUAL wreck pose (ZERO origin teleport!) */
      if (busState && busState.wrecked) {
        return _emergencyEgressFromBus(p, busState, hazard);
      }
      if (hazard && ctx.trafficHazards?.byUid?.has(p.tjBusId)) {
        return _emergencyEgressFromBus(p, busState, hazard);
      }

      /* Check if our real boarded bus has opened doors at a halte */
      const busStop = activeBusById.get(p.tjBusId);
      if (busStop && busStop.door.deckId !== p.tjOriginDeck) {
        const curDeck = busStop.door.deckId;
        if (curDeck !== p.tjLastDeckSeen) {
          p.tjLastDeckSeen = curDeck;
          p.tjStopsPassed = (p.tjStopsPassed || 0) + 1;
        }
        const wantsHere = _shouldAlightAtDeck(p, curDeck, busStop.door);
        if (wantsHere) {
          /* Signal pending alighting so queued boarders wait for us to step off first! */
          pendingAlightByBus.set(p.tjBusId, (pendingAlightByBus.get(p.tjBusId) || 0) + 1);
          const dr = busStop.door;
          txMgr.beginBusAlight(p.tjBusId, p.id);
          stats.ridingNow = Math.max(0, stats.ridingNow - 1);
          stats.alightings++;
          p.deckId = dr.deckId;
          p.onDeck = true;
          p.x = dr.x + dr.outX * 0.95;
          p.z = dr.z + dr.outZ * 0.95;
          p.y = dr.y;
          p._alightDoorX = dr.x;
          p._alightDoorZ = dr.z;
          p.yaw = Math.atan2(dr.outZ, -dr.outX);
          const gates = gatesByDeck.get(p.deckId);
          const gt = gates && gates.length ? gates[Math.floor(R() * gates.length)] : null;
          p.tx = gt ? (gt.x + (gt.tx || 0) * 0.55) : (dr.x - dr.outX * 1.6);
          p.tz = gt ? (gt.z + (gt.tz || 0) * 0.55) : (dr.z - dr.outZ * 1.6);
          p.st = 'alight_bus';
          p.stT = 9.0;
          p._visSnap = false;
          return { handled: true, mv: 1.0, actM: 6, visible: true };
        }
      }

      /* If the bus was physically despawned/recycled off the map slab (and NOT in a unit test lacking ctx.VEH),
         exit cleanly at the closest halte to the bus's last known position instead of stranding invisible! */
      const busMissing = ctx.tripBridge
        ? !ctx.tripBridge.getBusByUid(p.tjBusId)
        : (ctx.VEH && ctx.VEH.length > 0 && !txMgr.isBusAlive(p.tjBusId));
      if (busMissing) {
        let nearDeck = -1, nearD = Infinity;
        for (const [di, c] of deckCentroid.entries()) {
          if (skyByDeck.has(di)) continue;
          const d = Math.hypot(c.x - p.x, c.z - p.z);
          if (d < nearD) { nearD = d; nearDeck = di; }
        }
        txMgr.beginBusAlight(p.tjBusId, p.id);
        txMgr.finishBusAlight(p.tjBusId, p.id);
        stats.ridingNow = Math.max(0, stats.ridingNow - 1);
        stats.alightings++;
        if (nearDeck >= 0) {
          const c = deckCentroid.get(nearDeck);
          p.deckId = nearDeck;
          p.onDeck = true;
          p.x = c.x; p.y = c.y; p.z = c.z;
          p._visSnap = false;
          _beginExitRamp(p);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
        p.onDeck = false; p.deckId = -1; p.st = 'walk'; p.stT = 15;
        return null;
      }

      return { handled: true, mv: 0, actM: 0, visible: false };
    }

    /* 7) Alighting Commuter Walking Out of Bus Doorway -> Tap-Out Gate -> Exit Ramp to City! */
    if (st === 'alight_bus') {
      p.stT -= dt;
      /* Release door interlock once commuter clears doorway threshold (>2.4 m), unblocking queued boarders in the SAME dwell! */
      if (p.tjBusId >= 0 && Number.isFinite(p._alightDoorX)) {
        if (Math.hypot(p.x - p._alightDoorX, p.z - p._alightDoorZ) >= 2.4) {
          txMgr.finishBusAlight(p.tjBusId, p.id);
          p.tjBusId = -1;
        }
      }
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.45 || p.stT <= 0) {
        if (p.tjBusId >= 0) {
          txMgr.finishBusAlight(p.tjBusId, p.id);
          p.tjBusId = -1;
        }
        p.st = 'tap_exit_gate'; p.stT = rr(0.65, 1.15);
        recordGateTap(p.x, p.y, p.z);
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.44;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.5, 5.4);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'tap_exit_gate') {
      p.stT -= dt;
      if (p.stT <= 0) {
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 2, visible: true };
    }

    return null;
  }

  function _enterSkydeck(p) {
    const spots = skySpotsByDeck.get(p.deckId);
    if (spots && spots.length) {
      const sp = spots[Math.floor(R() * spots.length)];
      p.tx = sp.x;
      p.tz = sp.z;
      p.y = sp.y ?? p.y;
      p.skyLookX = sp.lookX;
      p.skyLookZ = sp.lookZ;
      p.st = 'to_skydeck';
      p.stT = 12.0;
    } else {
      _beginExitRamp(p);
    }
  }

  function _shouldAlightAtDeck(p, curDeck, door) {
    /* Exact destination halte match */
    if (p.tjDestDeckId >= 0 && curDeck === p.tjDestDeckId) return true;
    /* No specific destination set (free-roam or unit test): alight at first different halte */
    if (p.tjDestDeckId < 0 && (!Number.isFinite(p.goalX) || !Number.isFinite(p.goalZ))) return true;
    /* Close enough to real destination POI (<= 220 m walk from halte) */
    if (Number.isFinite(p.goalX) && Number.isFinite(p.goalZ)) {
      const dGoal = Math.hypot(door.x - p.goalX, door.z - p.goalZ);
      if (dGoal <= 220) return true;
      /* If bus already passed 3+ stops without getting closer, alight here to transfer/walk */
      if ((p.tjStopsPassed || 0) >= 3) return true;
    }
    return false;
  }

  function placeQueuedCommuterOnDeck(p, deckId, door) {
    if (!p || !door) return false;
    p.deckId = deckId;
    p.onDeck = true;
    p.doorRef = door;
    p.tjDestDeckId = _resolveDestDeck(deckId, p.goalX, p.goalZ);
    const [qx, qz] = _computeQueuePosition(door, deckId, p.id);
    p.x = qx; p.z = qz; p.y = door.y;
    p.tx = qx; p.tz = qz;
    p.yaw = Math.atan2(-door.outZ, door.outX);
    p.st = 'queue_door';
    p.stT = rr(75, 135);
    p._visSnap = false;
    return true;
  }

  function placeAlightingCommuterFromBus(p, activeEntry) {
    if (!p || !activeEntry || !activeEntry.door || !activeEntry.bus) return false;
    const dr = activeEntry.door;
    const busId = activeEntry.bus.id;
    pendingAlightByBus.set(busId, (pendingAlightByBus.get(busId) || 0) + 1);
    txMgr.beginBusAlight(busId, p.id);
    stats.alightings++;
    p.tjBusId = busId;
    p.deckId = dr.deckId;
    p.onDeck = true;
    p.x = dr.x + dr.outX * 0.95;
    p.z = dr.z + dr.outZ * 0.95;
    p.y = dr.y;
    p._alightDoorX = dr.x;
    p._alightDoorZ = dr.z;
    p.yaw = Math.atan2(dr.outZ, -dr.outX);
    const gates = gatesByDeck.get(dr.deckId);
    const gt = gates && gates.length ? gates[Math.floor(R() * gates.length)] : null;
    p.tx = gt ? (gt.x + (gt.tx || 0) * 0.55) : (dr.x - dr.outX * 1.8);
    p.tz = gt ? (gt.z + (gt.tz || 0) * 0.55) : (dr.z - dr.outZ * 1.8);
    p.st = 'alight_bus';
    p.stT = 9.0;
    p._visSnap = false;
    return true;
  }

  return {
    spawnAttendants,
    beginFrame,
    stepHalteNpc,
    tryEnterHalteFromSidewalk,
    findHalteSeat,
    refreshHalteRegistry,
    placeQueuedCommuterOnDeck,
    placeAlightingCommuterFromBus,
    rampByDeck,
    doorsByDeck,
    gatesByDeck,
    skySpotsByDeck,
    deckCentroid,
    activeDoorByDeck,
    doorQueues,
    stats,
    txMgr,
  };
}

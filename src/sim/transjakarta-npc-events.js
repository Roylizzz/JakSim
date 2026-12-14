/**
 * Unified TransJakarta BRT Halte Boarding, Alighting & Turnstile Choreography Controller.
 *
 * ZERO independent decorative NPCs, ZERO trapped terminal statues, ZERO scale shrinking!
 * Every human on a TransJakarta halte deck (including Halte Bundaran HI ASTRA & Tosari)
 * is a persistent destination-driven unified `PEDS` agent who:
 *   1. Walked from the city sidewalk/crosswalk/JPO up an explicit ramp/stair portal onto the halte deck
 *   2. Tapped through a real JakLingko turnstile (`to_gate` -> `tap_gate`)
 *   3. Queued at a Platform Screen Door (`to_door` -> `queue_door`) waiting for a real approaching bus
 *   4. Physically walked into an open stopped TransJakarta bus (`board_bus` -> `riding_tj`),
 *      actually riding inside `bus.passengers[]` across the city to a DIFFERENT destination halte
 *   5. Alighted when that real bus stopped at their destination halte (`alight_bus` -> `tap_exit_gate`),
 *      walked down the explicit exit ramp back onto the city sidewalk graph, and continued to their POI!
 */
import { stepDampedYaw, clamp } from './unified-agent-kernel.js';

export function createTransJakartaNpcController(ctx, deps) {
  const { R, rr, WORLD_ANCHORS } = ctx;
  const { inHalteDeck, reserveNearestSeat, releaseSeat, SEATS, findNearestWalkSeg, projectOnSeg } = deps;

  const events = WORLD_ANCHORS?.halteEvents || { doors: [], gates: [], skydeck: [], attendants: [] };
  const HALTE_DECKS = WORLD_ANCHORS?.halteDecks || [];
  const HALTE_BENCH_KINDS = new Set(['halte', 'skydeck']);

  /* Index doors, turnstile gates & ramp access thresholds by deckId for O(1) lookup */
  const doorsByDeck = new Map();
  const gatesByDeck = new Map();
  const rampByDeck = new Map();
  const skyByDeck = new Set();

  for (let i = 0; i < events.doors.length; i++) {
    const d = events.doors[i];
    if (d.deckId < 0) continue;
    let arr = doorsByDeck.get(d.deckId);
    if (!arr) { arr = []; doorsByDeck.set(d.deckId, arr); }
    arr.push(d);
  }
  for (let i = 0; i < events.gates.length; i++) {
    const g = events.gates[i];
    if (g.deckId < 0) continue;
    let arr = gatesByDeck.get(g.deckId);
    if (!arr) { arr = []; gatesByDeck.set(g.deckId, arr); }
    arr.push(g);
  }
  for (let i = 0; i < events.skydeck.length; i++) {
    if (events.skydeck[i].deckId >= 0) skyByDeck.add(events.skydeck[i].deckId);
  }

  /* Resolve explicit ground-sidewalk <-> halte-deck ramp/access connector for every halte deck */
  for (let di = 0; di < HALTE_DECKS.length; di++) {
    const dk = HALTE_DECKS[di];
    const gates = gatesByDeck.get(di);
    const doors = doorsByDeck.get(di);
    let ax = dk.cx, az = dk.cz, ay = dk.y ?? 1.15;
    if (gates && gates.length) {
      ax = gates[0].x; az = gates[0].z; ay = gates[0].y ?? ay;
    } else if (doors && doors.length) {
      ax = doors[0].x; az = doors[0].z; ay = doors[0].y ?? ay;
    } else if (dk.ring && dk.ring.length) {
      let sx = 0, sz = 0;
      for (let k = 0; k < dk.ring.length; k++) { sx += dk.ring[k][0]; sz += dk.ring[k][1]; }
      ax = sx / dk.ring.length; az = sz / dk.ring.length;
    }
    if (!Number.isFinite(ax) || !Number.isFinite(az)) continue;
    const swSeg = findNearestWalkSeg ? findNearestWalkSeg(...(dk.access || [ax, az]), null, 72) : null;
    if (swSeg && projectOnSeg) {
      const pr = projectOnSeg(swSeg, ...(dk.access || [ax, az]));
      rampByDeck.set(di, {
        deckId: di,
        deckX: ax, deckY: ay, deckZ: az,
        groundX: pr.x, groundY: swSeg.y ?? 0.235, groundZ: pr.z,
        seg: swSeg, segS: pr.s,
      });
    }
  }

  /* Live event telemetry + zero-alloc ring buffer for spatial JakLingko turnstile audio */
  const stats = {
    activeDwellDoors: 0,
    boardings: 0,
    alightings: 0,
    gateTaps: 0,
    ridingNow: 0,
    rampEntries: 0,
    rampExits: 0,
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

  /* Active dwelling buses mapped by deckId & busId (real bus passenger transport!) */
  const activeDoorByDeck = new Map();
  const activeBusById = new Map();

  /* Zero static decorative attendants spawned! Kept as no-op for API compatibility. */
  function spawnAttendants() {
    stats.petugas = 0;
  }

  /**
   * Called once per simulation tick at the top of stepPeds() to bind real stopped TransJakarta
   * buses (`ctx.state.BUS_DWELLS`) to their nearest halte PSD doors.
   */
  function beginFrame() {
    activeDoorByDeck.clear();
    activeBusById.clear();
    const dwells = ctx.state.BUS_DWELLS;
    if (!dwells || !dwells.length || !events.doors.length) {
      stats.activeDwellDoors = 0;
      return;
    }
    for (let bi = 0; bi < dwells.length; bi++) {
      const b = dwells[bi];
      if (b.dwell <= 0.4 || ctx.disasterMobility?.danger(b.x, b.z)) continue;
      let bestDoor = null, bestDist = 18.5;
      for (let di = 0; di < events.doors.length; di++) {
        const d = events.doors[di];
        if (d.deckId < 0) continue;
        const dist = Math.hypot(d.x - b.x, d.z - b.z);
        if (dist < bestDist) {
          bestDist = dist;
          bestDoor = d;
        }
      }
      if (bestDoor) {
        const entry = { door: bestDoor, bus: b, dist: bestDist };
        const prev = activeDoorByDeck.get(bestDoor.deckId);
        if (!prev || bestDist < prev.dist) activeDoorByDeck.set(bestDoor.deckId, entry);
        activeBusById.set(b.id, entry);
      }
    }
    stats.activeDwellDoors = activeDoorByDeck.size;
  }

  function findHalteSeat(p) {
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
    p.tjRampStage = 0; // 0 = ground approach to ramp foot, 1 = continuous 3D ramp ascent
    p.deckId = bestRamp.deckId;
    p.onDeck = false;
    p.tx = bestRamp.groundX;
    p.tz = bestRamp.groundZ;
    p.st = 'tj_ramp_in';
    p.stT = 24.0;
    stats.rampEntries++;
    return true;
  }

  function _beginExitRamp(p) {
    const rp = rampByDeck.get(p.deckId);
    if (rp) {
      p.tjRamp = rp;
      p.tx = rp.groundX;
      p.tz = rp.groundZ;
      p.st = 'tj_ramp_out';
      p.stT = 16.0;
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

  /**
   * Step any unified pedestrian currently executing a TransJakarta multimodal transit leg:
   *   tj_ramp_in -> to_gate -> tap_gate -> to_door -> queue_door -> board_bus -> riding_tj -> alight_bus -> tap_exit_gate -> tj_ramp_out -> sidewalk walk!
   */
  function stepHalteNpc(p, dt) {
    let st = p.st;
    const isTjState = (
      st === 'tj_ramp_in' || st === 'tj_ramp_out' ||
      st === 'to_gate' || st === 'tap_gate' || st === 'tap_exit_gate' ||
      st === 'to_door' || st === 'queue_door' ||
      st === 'board_bus' || st === 'riding_tj' || st === 'alight_bus'
    );
    if (!isTjState) return null;
    const hazard = ctx.disasterMobility;
    if (hazard && st !== 'riding_tj' && st !== 'tj_ramp_out' && hazard.danger(p.x, p.z)) {
      if (p.seatIdx >= 0) releaseSeat(p);
      _beginExitRamp(p);
      if (p.st === 'walk') return null;
      st = p.st;
    }

    /* 1) Ground approach to ramp foot -> climbing explicit access ramp/stairs onto halte deck (zero diagonal wall/busway clipping!) */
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
          p.tx = rp.deckX; p.tz = rp.deckZ;
        } else {
          const spd = Math.max(1.15, p.v || 1.25);
          p.x += (gdx / gDist) * Math.min(gDist, spd * dt);
          p.z += (gdz / gDist) * Math.min(gDist, spd * dt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-gdz, gdx), dt, 7.0, 5.2);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
      }
      const dx = rp.deckX - p.x, dz = rp.deckZ - p.z, dist = Math.hypot(dx, dz);
      const totalD = Math.max(1.0, Math.hypot(rp.deckX - rp.groundX, rp.deckZ - rp.groundZ));
      const prog = clamp(1 - dist / totalD, 0, 1);
      p.y = rp.groundY + (rp.deckY - rp.groundY) * prog;
      if (dist < 0.45) {
        p.x = rp.deckX; p.z = rp.deckZ; p.y = rp.deckY;
        p.onDeck = true;
        const gates = gatesByDeck.get(p.deckId);
        if (gates && gates.length) {
          const gt = gates[Math.floor(R() * gates.length)];
          p.tx = gt.x - gt.tx * 0.45; p.tz = gt.z - gt.tz * 0.45;
          p.st = 'to_gate'; p.stT = 10.0;
        } else {
          p.st = 'tap_gate'; p.stT = 1.1;
          recordGateTap(p.x, p.y, p.z);
        }
        return { handled: true, mv: 0.4, actM: 0, visible: true };
      }
      const spd = Math.max(1.05, (p.v || 1.2) * 0.95);
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true, slope: (rp.deckY - rp.groundY) / totalD };
    }

    /* 2) Walking down explicit exit ramp from halte deck back to ground sidewalk (smooth 3D elevation!) */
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
      const dx = rp.groundX - p.x, dz = rp.groundZ - p.z, dist = Math.hypot(dx, dz);
      const totalD = Math.max(1.0, Math.hypot(rp.deckX - rp.groundX, rp.deckZ - rp.groundZ));
      const prog = clamp(1 - dist / totalD, 0, 1);
      p.y = rp.deckY + (rp.groundY - rp.deckY) * prog;
      if (dist < 0.55) {
        p.x = rp.groundX; p.z = rp.groundZ; p.y = rp.groundY;
        p.seg = rp.seg || p.seg;
        p.s = rp.segS ?? p.s;
        p.onDeck = false; p.deckId = -1; p.tjRamp = null;
        p.st = 'walk'; p.stT = rr(18, 36);
        return null;
      }
      const spd = Math.max(1.15, p.v || 1.25);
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
        p.st = 'tap_gate'; p.stT = rr(0.9, 1.5);
        recordGateTap(p.x, p.y, p.z);
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.25;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'tap_gate') {
      p.stT -= dt;
      if (p.stT <= 0) {
        const doors = doorsByDeck.get(p.deckId);
        if (doors && doors.length) {
          const dr = doors[Math.floor(R() * doors.length)];
          const qx = dr.x - dr.outX * rr(0.55, 1.55) + (-dr.outZ) * rr(-0.55, 0.55);
          const qz = dr.z - dr.outZ * rr(0.55, 1.55) + dr.outX * rr(-0.55, 0.55);
          p.tx = inHalteDeck(p.deckId, qx, qz) ? qx : dr.x;
          p.tz = inHalteDeck(p.deckId, qx, qz) ? qz : dr.z;
          p.doorRef = dr;
          p.st = 'to_door'; p.stT = 11.0;
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 2, visible: true };
    }

    /* 4) Walk to PSD Boarding Queue & Wait for Real Approaching Bus */
    if (st === 'to_door') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.38 || p.stT <= 0) {
        p.st = 'queue_door'; p.stT = rr(18, 36);
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      const spd = 1.22;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'queue_door') {
      p.stT -= dt;
      if (p.doorRef) p.yaw = stepDampedYaw(p.yaw, Math.atan2(-p.doorRef.outZ, p.doorRef.outX), dt, 4.5, 3.8);
      const active = activeDoorByDeck.get(p.deckId);
      if (active) {
        /* Real stopped TransJakarta bus opened doors -> walk across PSD threshold into cabin! */
        const dr = active.door;
        if (p.seatIdx >= 0) releaseSeat(p);
        p.tx = dr.x + dr.outX * 1.18;
        p.tz = dr.z + dr.outZ * 1.18;
        p.tjBusId = active.bus.id;
        p.tjOriginDeck = p.deckId;
        p.st = 'board_bus';
        p.stT = 6.5;
        return { handled: true, mv: 1.0, actM: 6, visible: true };
      }
      /* Never stay stuck forever if route has low frequency: after waiting, exit back to city & take another mode */
      if (p.stT <= 0) {
        _beginExitRamp(p);
      }
      return { handled: true, mv: 0, actM: 4, visible: true };
    }

    /* 5) Physical Boarding Across Open PSD Threshold (ZERO scale shrinking!) */
    if (st === 'board_bus') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.35 || p.stT <= 0) {
        stats.boardings++;
        stats.ridingNow++;
        p.st = 'riding_tj';
        p.stT = rr(14.0, 38.0); // ride real bus until it stops at a DIFFERENT halte!
        p.onDeck = false;
        return { handled: true, mv: 0, actM: 0, visible: false };
      }
      const spd = 1.55;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 8.0, 5.6);
      return { handled: true, mv: 1.0, actM: 6, visible: true };
    }

    /* 6) Actually Riding Inside TransJakarta Bus Until Arrival at Destination Halte */
    if (st === 'riding_tj') {
      p.stT -= dt;
      /* Check if our real boarded bus has stopped at a DIFFERENT halte */
      const busStop = activeBusById.get(p.tjBusId);
      let destEntry = null;
      if (busStop && busStop.door.deckId !== p.tjOriginDeck) {
        destEntry = busStop;
      } else if (p.stT <= -14.0 && !(hazard && ctx.trafficHazards.byUid.has(p.tjBusId))) {
        /* Fallback only to a nearby corridor halte (< 950 m) if boarded bus recycled off-slab */
        let bestD = 950;
        for (const entry of activeDoorByDeck.values()) {
          if (entry.door.deckId === p.tjOriginDeck) continue;
          const d = Math.hypot(entry.door.x - p.x, entry.door.z - p.z);
          if (d < bestD) { bestD = d; destEntry = entry; }
        }
        if (!destEntry && p.stT <= -28.0) {
          stats.ridingNow = Math.max(0, stats.ridingNow - 1);
          p.deckId = p.tjOriginDeck;
          p.onDeck = true;
          _beginExitRamp(p);
          return { handled: true, mv: 0, actM: 0, visible: false };
        }
      }
      if (destEntry) {
        const dr = destEntry.door;
        stats.ridingNow = Math.max(0, stats.ridingNow - 1);
        stats.alightings++;
        p.deckId = dr.deckId;
        p.onDeck = true;
        p.x = dr.x + dr.outX * 0.95;
        p.z = dr.z + dr.outZ * 0.95;
        p.y = dr.y;
        p.yaw = Math.atan2(dr.outZ, -dr.outX);
        const gates = gatesByDeck.get(p.deckId);
        const gt = gates && gates.length ? gates[Math.floor(R() * gates.length)] : null;
        p.tx = gt ? (gt.x + gt.tx * 0.55) : (dr.x - dr.outX * 1.6);
        p.tz = gt ? (gt.z + gt.tz * 0.55) : (dr.z - dr.outZ * 1.6);
        p.st = 'alight_bus';
        p.stT = 9.0;
        p._visSnap = false;
        return { handled: true, mv: 1.0, actM: 6, visible: true };
      }
      return { handled: true, mv: 0, actM: 0, visible: false };
    }

    /* 7) Alighting Commuter Walking Out of Bus Doorway -> Tap-Out Gate -> Exit Ramp to City! */
    if (st === 'alight_bus') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.45 || p.stT <= 0) {
        p.st = 'tap_exit_gate'; p.stT = rr(0.7, 1.3);
        recordGateTap(p.x, p.y, p.z);
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.42;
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

  return {
    spawnAttendants,
    beginFrame,
    stepHalteNpc,
    tryEnterHalteFromSidewalk,
    findHalteSeat,
    rampByDeck,
    doorsByDeck,
    gatesByDeck,
  };
}

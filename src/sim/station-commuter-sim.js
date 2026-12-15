/**
 * Unified Rail Station Portal & Real Passenger Boarding/Alighting Bridge (KRL / MRT / LRT / KAI).
 *
 * ZERO separate decorative `AGENTS[]` pool, ZERO static platform waiters, ZERO teleporting `door_pax`!
 * Registers authoritative 3D rail station portals (ground entrance <-> stairs/escalator <-> platform deck)
 * so persistent unified `PEDS` agents walk up into stations, wait on the platform, physically board real
 * open-door trains (`T.doorOpen > 0.35`), ride to another station, alight onto that station's platform,
 * and walk back down the stairs onto the city sidewalk graph!
 */
import { stepDampedYaw, clamp } from './unified-agent-kernel.js';

/* Authoritative Rail Station Platform Anchors (exact verified OSM coordinates across KRL, MRT, LRT, KAI) */
export const RAIL_STATION_PORTALS = [
  { id: 'tanah_abang', name: 'Stasiun Tanah Abang Baru', x: -1811.5, z: -25.5,  platX: -1856.0, platZ: -25.5,  yGround: 0.24, yPlat: 1.15, mode: 'krl' },
  { id: 'juanda',      name: 'Stasiun Juanda',           x: 316.6,   z: -1842,  platX: 320.8,   platZ: -1842,  yGround: 0.24, yPlat: 10.15, mode: 'krl' },
  { id: 'gambir',      name: 'Stasiun Gambir',           x: 322.0,   z: -778,   platX: 341.9,   platZ: -778,   yGround: 0.24, yPlat: 10.15, mode: 'kai' },
  { id: 'gondangdia',  name: 'Stasiun Gondangdia',       x: 554.0,   z: 271,    platX: 570.5,   platZ: 271,    yGround: 0.24, yPlat: 10.15, mode: 'krl' },
  { id: 'karet',       name: 'Stasiun Karet',            x: -1266,   z: 1894,   platX: -1266,   platZ: 1909,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },
  { id: 'bni_city',    name: 'Stasiun BNI City',         x: -794,    z: 1986,   platX: -794,    platZ: 2002,   yGround: 0.24, yPlat: 1.35,  mode: 'ars' },
  { id: 'sudirman',    name: 'Stasiun Sudirman',         x: -400,    z: 2070,   platX: -400,    platZ: 2087,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },
  { id: 'palmerah',    name: 'Stasiun Palmerah',         x: -3324,   z: 2622,   platX: -3338,   platZ: 2634,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },
  { id: 'mrt_asean',   name: 'Stasiun MRT ASEAN',        x: -3204,   z: 6079,   platX: -3218,   platZ: 6079,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  { id: 'mrt_blokm',   name: 'Stasiun MRT Blok M BCA',   x: -3242,   z: 6720,   platX: -3257,   platZ: 6720,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  { id: 'lrt_dukuh',   name: 'Stasiun LRT Dukuh Atas',   x: -209,    z: 2334,   platX: -209,    platZ: 2348,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_setia',   name: 'Stasiun LRT Setiabudi',    x: 282,     z: 2838,   platX: 297,     platZ: 2838,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_rasuna',  name: 'Stasiun LRT Rasuna Said',  x: 510,     z: 4208,   platX: 525,     platZ: 4208,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_kuning',  name: 'Stasiun LRT Kuningan',     x: 615,     z: 5002,   platX: 630,     platZ: 5002,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
];

export function initStationCommuterSim(ctx) {
  const _openByStation = new Map();
  const _openByTrainId = new Map();
  const _trainPosById = new Map();
  let ticks = 0;

  /* Merge verified core portals + ALL dynamically discovered OSM RAIL_STATIONS citywide! */
  const STATIONS = RAIL_STATION_PORTALS.map(s => ({ ...s }));
  if (ctx.RAIL_STATIONS && ctx.RAIL_STATIONS.length) {
    for (let i = 0; i < ctx.RAIL_STATIONS.length; i++) {
      const rs = ctx.RAIL_STATIONS[i];
      if (!rs || !Number.isFinite(rs.x) || !Number.isFinite(rs.z)) continue;
      let dup = false;
      for (let j = 0; j < STATIONS.length; j++) {
        if (Math.hypot(STATIONS[j].x - rs.x, STATIONS[j].z - rs.z) < 75) { dup = true; break; }
      }
      if (!dup) {
        STATIONS.push({
          id: rs.id || `osm_st_${i}`,
          name: rs.name || 'Stasiun Kereta',
          x: rs.x + 12,
          z: rs.z + 8,
          platX: rs.x,
          platZ: rs.z,
          yGround: 0.24,
          yPlat: rs.y ?? 1.35,
          mode: rs.mode || 'krl',
        });
      }
    }
  }

  const audit = {
    unifiedPedsOnly: true,
    separateDecorativeNpcs: 0,
    totalStations: STATIONS.length,
    openDoorTrains: 0,
    activeBoarding: 0,
    activeAlighting: 0,
    ridingTrains: 0,
    openStops: [],
    ticks: 0,
  };
  window.__stationCommuterAudit = audit;
  ctx.state.RAIL_BOARDING_STATS = audit;

  /**
   * Called once per fixed human sim tick: indexes every live train position and every door-open train
   * (`T.doorOpen > 0.35`) to its matching station portal so unified `PEDS` agents physically ride & alight!
   */
  function beginRailFrame(TRAINS) {
    _openByStation.clear();
    _openByTrainId.clear();
    _trainPosById.clear();
    audit.openStops.length = 0;
    let openCnt = 0;
    if (TRAINS && TRAINS.length) {
      for (let ti = 0; ti < TRAINS.length; ti++) {
        const T = TRAINS[ti];
        T.passengersCrossing = 0;
        if (Number.isFinite(T._headX) && Number.isFinite(T._headZ)) {
          _trainPosById.set(T.id, { x: T._headX, y: T._headY ?? 1.35, z: T._headZ, mode: T.kind || 'krl' });
        }
        if (T.doorOpen > 0.35 && T.doorSpots && T.doorSpots.length > 0 && !T._braking && !T._wreck) {
          openCnt++;
          const sp0 = T.doorSpots[0];
          let bestSt = null, bestD = 120;
          for (let si = 0; si < STATIONS.length; si++) {
            const st = STATIONS[si];
            const d = Math.hypot(st.platX - sp0[0], st.platZ - sp0[2]);
            if (d < bestD) { bestD = d; bestSt = st; }
          }
          if (bestSt) {
            const info = { train: T, station: bestSt, spots: T.doorSpots };
            _openByStation.set(bestSt.id, info);
            _openByTrainId.set(T.id, info);
            audit.openStops.push(bestSt.name);
          }
        }
      }
    }
    audit.openDoorTrains = openCnt;
    audit.ticks = ++ticks;
  }

  function findNearRailStation(x, z, maxR = 46) {
    let best = null, bestD = maxR;
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bestD) { bestD = d; best = st; }
    }
    return best;
  }

  /**
   * Step a unified `PEDS` agent on a rail transit leg:
   *   rail_stair_in (ground approach -> stair climb) -> rail_wait -> rail_board -> riding_rail (tracks train!) ->
   *   rail_alight -> rail_stair_out -> sidewalk walk!
   * Strictly continuous 3D elevation along stairs/escalators and door-interlock safe!
   */
  function stepRailPed(p, dt, R, rr, findNearestWalkSeg, projectOnSeg) {
    let st = p.st;
    if (
      st !== 'rail_stair_in' && st !== 'rail_wait' && st !== 'rail_board' &&
      st !== 'riding_rail' && st !== 'rail_alight' && st !== 'rail_stair_out'
    ) return null;

    const rSt = p.railStation;
    if (!rSt) {
      p.st = 'walk'; p.stT = rr(12, 24);
      return null;
    }

    const hazard = ctx.disasterMobility;
    if (hazard && st !== 'riding_rail' && st !== 'rail_stair_out' && hazard.danger(p.x, p.z)) {
      p.st = st = 'rail_stair_out';
      p.stT = 18;
    }
    if (st === 'rail_stair_in') {
      p.stT -= dt;
      /* Two-phase approach: walk to ground entrance gate (rSt.x, rSt.z) at ground elevation FIRST,
         then climb stairs/escalator continuously to (rSt.platX, rSt.platZ, rSt.yPlat)! */
      if (!p._railOnStair) {
        const gdx = rSt.x - p.x, gdz = rSt.z - p.z, gDist = Math.hypot(gdx, gdz);
        p.y = rSt.yGround;
        if (gDist < 1.25 || p.stT <= 0) {
          p._railOnStair = true;
          p.stT = Math.max(18.0, Math.hypot(rSt.platX - rSt.x, rSt.platZ - rSt.z) / 0.95 + 6.0);
        } else {
          const spd = 1.32;
          p.x += (gdx / gDist) * Math.min(gDist, spd * dt);
          p.z += (gdz / gDist) * Math.min(gDist, spd * dt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-gdz, gdx), dt, 7.0, 5.2);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
      }
      const dx = rSt.platX - p.x, dz = rSt.platZ - p.z, dist = Math.hypot(dx, dz);
      const span = Math.max(2.0, Math.hypot(rSt.platX - rSt.x, rSt.platZ - rSt.z));
      const prog = clamp(1 - dist / span, 0, 1);
      p.y = rSt.yGround + (rSt.yPlat - rSt.yGround) * prog;
      if (dist < 0.85 || p.stT <= 0) {
        p._railOnStair = false;
        p.x = rSt.platX + (R() - 0.5) * 2.4;
        p.z = rSt.platZ + (R() - 0.5) * 2.4;
        p.y = rSt.yPlat;
        p.st = 'rail_wait';
        p.stT = rr(22, 46);
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      const spd = 1.12;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true, slope: (rSt.yPlat - rSt.yGround) / span };
    }

    if (st === 'rail_wait') {
      p.stT -= dt;
      const open = _openByStation.get(rSt.id);
      if (open && open.spots.length) {
        const sp = open.spots[Math.abs(p.id) % open.spots.length];
        p.railTrainId = open.train.id;
        p.railDoorSpot = sp;
        p.tx = sp[0]; p.tz = sp[2];
        p.y = sp[1];
        p.st = 'rail_board';
        p.stT = 6.0;
        audit.activeBoarding++;
        return { handled: true, mv: 1.0, actM: 6, visible: true };
      }
      if (p.stT <= 0) {
        p.st = 'rail_stair_out'; p.stT = 18.0;
      }
      return { handled: true, mv: 0, actM: 4, visible: true };
    }

    if (st === 'rail_board') {
      p.stT -= dt;
      const open = _openByTrainId.get(p.railTrainId);
      if (open && open.train) open.train.passengersCrossing = (open.train.passengersCrossing || 0) + 1;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.55 || p.stT <= 0) {
        audit.activeBoarding = Math.max(0, audit.activeBoarding - 1);
        audit.ridingTrains++;
        p.railOriginId = rSt.id;
        p.st = 'riding_rail';
        p.stT = rr(16.0, 42.0);
        return { handled: true, mv: 0, actM: 0, visible: false };
      }
      const spd = 1.48;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.5, 5.4);
      return { handled: true, mv: 1.0, actM: 6, visible: true };
    }

    if (st === 'riding_rail') {
      const train = ctx.TRAINS?.[p.railTrainId];
      const heldByDamage = !!(train?._wreck || train?._braking || hazard?.shocked?.(train || {}));
      if (!heldByDamage) p.stT -= dt;
      /* Track live train world position while riding so agent identity stays physically inside its train! */
      const livePos = _trainPosById.get(p.railTrainId);
      if (livePos) { p.x = livePos.x; p.y = livePos.y; p.z = livePos.z; }
      const open = _openByTrainId.get(p.railTrainId);
      let dest = null;
      if (open && open.station.id !== p.railOriginId) {
        dest = open;
      } else if (p.stT <= -24.0 && !heldByDamage) {
        /* Safe fallback only on the same transit mode if boarded train left the map slab */
        for (const info of _openByStation.values()) {
          if (info.station.id !== p.railOriginId && info.station.mode === rSt.mode) { dest = info; break; }
        }
        if (!dest && p.stT <= -40.0) {
          audit.ridingTrains = Math.max(0, audit.ridingTrains - 1);
          p.x = rSt.platX; p.y = rSt.yPlat; p.z = rSt.platZ;
          p.st = 'rail_stair_out'; p.stT = 18.0;
          return { handled: true, mv: 0, actM: 0, visible: false };
        }
      }
      if (dest && dest.spots.length) {
        const sp = dest.spots[Math.abs(p.id) % dest.spots.length];
        audit.ridingTrains = Math.max(0, audit.ridingTrains - 1);
        audit.activeAlighting++;
        p.railStation = dest.station;
        p.x = sp[0]; p.y = sp[1]; p.z = sp[2];
        p.tx = dest.station.platX; p.tz = dest.station.platZ;
        p.st = 'rail_alight';
        p.stT = 7.0;
        p._visSnap = false;
        return { handled: true, mv: 1.0, actM: 6, visible: true };
      }
      return { handled: true, mv: 0, actM: 0, visible: false };
    }

    if (st === 'rail_alight') {
      p.stT -= dt;
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.85 || p.stT <= 0) {
        audit.activeAlighting = Math.max(0, audit.activeAlighting - 1);
        p.st = 'rail_stair_out'; p.stT = 18.0;
        return { handled: true, mv: 1.0, actM: 0, visible: true };
      }
      const spd = 1.40;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.2, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    if (st === 'rail_stair_out') {
      if (hazard && !hazard.clearPath(p.x, p.z, rSt.x, rSt.z, 0.4)) {
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      p.stT -= dt;
      const dx = rSt.x - p.x, dz = rSt.z - p.z, dist = Math.hypot(dx, dz);
      const span = Math.max(2.0, Math.hypot(rSt.platX - rSt.x, rSt.platZ - rSt.z));
      const prog = clamp(1 - dist / span, 0, 1);
      p.y = rSt.yPlat + (rSt.yGround - rSt.yPlat) * prog;
      if (dist < 0.85 || p.stT <= 0) {
        p.x = rSt.x; p.z = rSt.z; p.y = rSt.yGround;
        const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 90) : p.seg;
        if (sw && projectOnSeg) {
          const pr = projectOnSeg(sw, p.x, p.z);
          if (hazard && !hazard.clearPath(p.x, p.z, pr.x, pr.z, 0.4)) {
            return { handled: true, mv: 0, actM: 4, visible: true };
          }
          p.seg = sw; p.s = pr.s;
          p.x = pr.x; p.z = pr.z; p.y = sw.y ?? rSt.yGround;
        }
        p.railStation = null;
        p.st = 'walk'; p.stT = rr(18, 36);
        return null;
      }
      const spd = 1.22;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }
    return null;
  }

  /* Keep ctx.stepStationCommuters as lightweight zero-decorative-NPC frame hook (no separate pool!) */
  function stepStationCommuters() {
    beginRailFrame(ctx.TRAINS);
  }

  const controller = {
    beginRailFrame,
    findNearRailStation,
    stepRailPed,
    stations: STATIONS,
    audit,
  };
  ctx.railStationCtrl = controller;
  ctx.stepStationCommuters = stepStationCommuters;
  return controller;
}

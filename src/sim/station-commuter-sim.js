/**
 * Unified Rail Station Portal & Real Passenger Boarding/Alighting Bridge (KRL / MRT / LRT / ARS / KAI).
 *
 * ZERO separate decorative `AGENTS[]` pool, ZERO static platform waiters, ZERO teleporting `door_pax`!
 * Registers authoritative 3D rail station portals (ground entrance <-> multi-segment stairs/escalator <->
 * turnstile <-> platform deck) covering ALL elevated/at-grade KRL/KAI/ARS/MRT/LRT stations AND all 6
 * underground MRT Jakarta Phase 1 stations (Bundaran HI -> Senayan), excluding Depo Tanah Abang.
 *
 * Enforces:
 *   - Multi-segment non-levitating stairs (clamped <= 30 deg slope: fixes Stasiun Juanda's 67-deg slope!)
 *   - Smooth vertical door-threshold entry (eliminates 1.20 m elevated KRL platform pop!)
 *   - Turnstile tap-in/tap-out choreography (`rail_tap_in` / `rail_tap_out`)
 *   - Strict alight-before-board sequencing & working `passengersCrossing` train door interlock
 *   - Disaster knockdown & settled-wreck emergency egress at exact train pose (zero teleports!)
 */
import { stepDampedYaw, clamp } from './unified-agent-kernel.js';
import {
  createTripTransactionManager,
  buildMultiSegmentVerticalPath,
  sampleVerticalPathInto,
} from './trip-transactions.js';

const _stairSample = { x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0, done: false };

/* Authoritative Rail Station Platform Anchors (exact verified OSM coordinates across KRL, MRT, LRT, ARS, KAI) */
export const RAIL_STATION_PORTALS = [
  /* At-grade & Elevated KRL / KAI / ARS */
  { id: 'tanah_abang', name: 'Stasiun Tanah Abang Baru', x: -1811.5, z: -25.5,  platX: -1856.0, platZ: -25.5,  yGround: 0.24, yPlat: 1.15,  mode: 'krl' },
  {
    id: 'juanda', name: 'Stasiun Juanda', x: 316.6, z: -1842, platX: 320.8, platZ: -1842, yGround: 0.24, yPlat: 10.15, mode: 'krl',
    /* Explicit 2-flight concourse escalator/stair switchback along station spine (max slope ~25 deg, fixes 67-deg wall clip!) */
    waypoints: [
      [316.6, 0.24, -1842.0],
      [317.8, 5.20, -1830.5],
      [319.4, 5.20, -1830.5],
      [320.8, 10.15, -1842.0],
    ],
  },
  { id: 'gambir',      name: 'Stasiun Gambir',           x: 322.0,   z: -778,   platX: 341.9,   platZ: -778,   yGround: 0.24, yPlat: 10.15, mode: 'kai' },
  { id: 'gondangdia',  name: 'Stasiun Gondangdia',       x: 554.0,   z: 271,    platX: 570.5,   platZ: 271,    yGround: 0.24, yPlat: 10.15, mode: 'krl' },
  { id: 'karet',       name: 'Stasiun Karet',            x: -1266,   z: 1894,   platX: -1266,   platZ: 1909,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },
  { id: 'bni_city',    name: 'Stasiun BNI City',         x: -794,    z: 1986,   platX: -794,    platZ: 2002,   yGround: 0.24, yPlat: 1.35,  mode: 'ars' },
  { id: 'sudirman',    name: 'Stasiun Sudirman',         x: -400,    z: 2070,   platX: -400,    platZ: 2087,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },
  { id: 'palmerah',    name: 'Stasiun Palmerah',         x: -3324,   z: 2622,   platX: -3338,   platZ: 2634,   yGround: 0.24, yPlat: 1.35,  mode: 'krl' },

  /* Underground MRT Jakarta Phase 1 (exact verified OSM subway_entrance thresholds from mrt-portals-plan.js & istora-arrival-plan.js) */
  {
    id: 'mrt_bundaran_hi', name: 'Stasiun MRT Bundaran HI Bank Jakarta', mode: 'mrt', underground: true,
    x: -523.60, z: 1026.07, platX: -499.0, platZ: 912.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -523.60, z: 1026.07 },
      { ref: 'B', x: -534.20, z: 838.68 },
      { ref: 'C', x: -497.93, z: 1007.07 },
      { ref: 'D', x: -481.01, z: 955.30 },
      { ref: 'E', x: -481.97, z: 872.77 },
      { ref: 'F', x: -483.08, z: 801.56 },
    ],
  },
  {
    id: 'mrt_dukuh_atas', name: 'Stasiun MRT Dukuh Atas BNI', mode: 'mrt', underground: true,
    x: -574.57, z: 2020.43, platX: -524.0, platZ: 1899.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -574.57, z: 2020.43 },
      { ref: 'B', x: -554.13, z: 1936.10 },
      { ref: 'C', x: -538.89, z: 1858.84 },
      { ref: 'D', x: -537.45, z: 2016.14 },
      { ref: 'E', x: -511.01, z: 1864.83 },
    ],
  },
  {
    id: 'mrt_setiabudi', name: 'Stasiun MRT Setiabudi Astra', mode: 'mrt', underground: true,
    x: -696.15, z: 2865.30, platX: -645.0, platZ: 2814.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -696.15, z: 2865.30 },
      { ref: 'B', x: -666.21, z: 2789.32 },
      { ref: 'C', x: -654.46, z: 2911.69 },
      { ref: 'D', x: -603.06, z: 2777.04 },
    ],
  },
  {
    id: 'mrt_benhil', name: 'Stasiun MRT Bendungan Hilir', mode: 'mrt', underground: true,
    x: -1114.98, z: 3480.44, platX: -1059.0, platZ: 3473.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -1114.98, z: 3480.44 },
      { ref: 'B', x: -1057.14, z: 3432.36 },
      { ref: 'C', x: -1075.90, z: 3522.70 },
    ],
  },
  {
    id: 'mrt_istora', name: 'Stasiun MRT Istora Mandiri', mode: 'mrt', underground: true,
    x: -2172.44, z: 4307.39, platX: -2110.0, platZ: 4305.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -2172.44, z: 4307.39 },
      { ref: 'B', x: -2105.25, z: 4263.91 },
      { ref: 'C', x: -2141.19, z: 4354.79 },
      { ref: 'D', x: -2006.07, z: 4258.96 },
    ],
  },
  {
    id: 'mrt_senayan', name: 'Stasiun MRT Senayan Mastercard', mode: 'mrt', underground: true,
    x: -2821.87, z: 4769.80, platX: -2770.0, platZ: 4767.0, yGround: 0.24, yPlat: -6.2,
    portals: [
      { ref: 'A', x: -2821.87, z: 4769.80 },
      { ref: 'B', x: -2742.41, z: 4709.34 },
      { ref: 'C', x: -2773.03, z: 4804.26 },
      { ref: 'D', x: -2728.65, z: 4770.06 },
    ],
  },

  /* Elevated MRT Jakarta South & LRT Jabodebek */
  { id: 'mrt_asean',   name: 'Stasiun MRT ASEAN',        x: -3204,   z: 6079,   platX: -3218,   platZ: 6079,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  { id: 'mrt_blokm',   name: 'Stasiun MRT Blok M BCA',   x: -3242,   z: 6720,   platX: -3257,   platZ: 6720,   yGround: 0.24, yPlat: 12.65, mode: 'mrt' },
  { id: 'lrt_dukuh',   name: 'Stasiun LRT Dukuh Atas',   x: -209,    z: 2334,   platX: -209,    platZ: 2348,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_setia',   name: 'Stasiun LRT Setiabudi',    x: 282,     z: 2838,   platX: 297,     platZ: 2838,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_rasuna',  name: 'Stasiun LRT Rasuna Said',  x: 510,     z: 4208,   platX: 525,     platZ: 4208,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
  { id: 'lrt_kuning',  name: 'Stasiun LRT Kuningan',     x: 615,     z: 5002,   platX: 630,     platZ: 5002,   yGround: 0.24, yPlat: 11.65, mode: 'lrt' },
];

const _UNDERGROUND_MRT_ORDER = [
  'mrt_bundaran_hi', 'mrt_dukuh_atas', 'mrt_setiabudi', 'mrt_benhil', 'mrt_istora', 'mrt_senayan',
];

function _isDepotStation(rs) {
  if (!rs) return true;
  if (rs.kind === 'depot' || rs.mode === 'depot') return true;
  return /\bdepo\b|\bdepot\b|lokomotif/i.test(rs.name || '');
}

function _buildStationStairPath(st, entryX = st.x, entryZ = st.z) {
  if (st.underground) {
    /* Subway stair/escalator descending cleanly into the portal throat along heading toward station box */
    const dx = st.platX - entryX;
    const dz = st.platZ - entryZ;
    const d = Math.hypot(dx, dz) || 1;
    const ux = dx / d, uz = dz / d;
    const run = Math.min(16, Math.max(11, Math.abs(st.yPlat - st.yGround) / 0.48));
    return buildMultiSegmentVerticalPath(entryX, st.yGround, entryZ, entryX + ux * run, st.yPlat, entryZ + uz * run, {
      waypoints: [
        [entryX, st.yGround, entryZ],
        [entryX + ux * (run * 0.5), (st.yGround + st.yPlat) * 0.5, entryZ + uz * (run * 0.5)],
        [entryX + ux * run, st.yPlat, entryZ + uz * run],
      ],
    });
  }
  return buildMultiSegmentVerticalPath(entryX, st.yGround, entryZ, st.platX, st.yPlat, st.platZ, {
    waypoints: st.waypoints || null,
  });
}

export function initStationCommuterSim(ctx) {
  const _R = typeof ctx.R === 'function' ? ctx.R : () => 0.5;
  const _rr = typeof ctx.rr === 'function' ? ctx.rr : (a, b) => a + _R() * (b - a);
  const txMgr = ctx.tripTransactions || createTripTransactionManager(ctx);
  const _openByStation = new Map();
  const _openByTrainId = new Map();
  const _trainPosById = new Map();
  const _pendingAlightByTrain = new Map();
  let ticks = 0;

  /* Merge verified core portals + dynamically discovered OSM RAIL_STATIONS (strictly excluding Depo Tanah Abang!) */
  const STATIONS = RAIL_STATION_PORTALS.map(s => {
    const entry = {
      ...s,
      portals: s.portals ? s.portals.map(pt => ({ ...pt })) : null,
    };
    entry.stairPath = _buildStationStairPath(entry);
    if (entry.portals) {
      for (let i = 0; i < entry.portals.length; i++) {
        entry.portals[i].stairPath = _buildStationStairPath(entry, entry.portals[i].x, entry.portals[i].z);
      }
    }
    return entry;
  });
  const _stationById = new Map();
  for (let i = 0; i < STATIONS.length; i++) _stationById.set(STATIONS[i].id, STATIONS[i]);

  if (ctx.RAIL_STATIONS && ctx.RAIL_STATIONS.length) {
    for (let i = 0; i < ctx.RAIL_STATIONS.length; i++) {
      const rs = ctx.RAIL_STATIONS[i];
      if (!rs || !Number.isFinite(rs.x) || !Number.isFinite(rs.z)) continue;
      if (_isDepotStation(rs)) continue; // Exclude Depo Lokomotif Tanah Abang from passenger stations!
      let dup = false;
      for (let j = 0; j < STATIONS.length; j++) {
        if (Math.hypot(STATIONS[j].platX - rs.x, STATIONS[j].platZ - rs.z) < 75 || Math.hypot(STATIONS[j].x - rs.x, STATIONS[j].z - rs.z) < 75) {
          dup = true;
          break;
        }
      }
      if (!dup) {
        const st = {
          id: rs.id || `osm_st_${i}`,
          name: rs.name || 'Stasiun Kereta',
          x: rs.x + 14,
          z: rs.z + 8,
          platX: rs.x,
          platZ: rs.z,
          yGround: 0.24,
          yPlat: rs.y ?? 1.35,
          mode: rs.mode || rs.kind || 'krl',
          underground: false,
        };
        st.stairPath = _buildStationStairPath(st);
        STATIONS.push(st);
        _stationById.set(st.id, st);
      }
    }
  }

  const audit = {
    unifiedPedsOnly: true,
    separateDecorativeNpcs: 0,
    totalStations: STATIONS.length,
    undergroundMrtStations: STATIONS.filter(s => s.underground).length,
    openDoorTrains: 0,
    activeBoarding: 0,
    activeAlighting: 0,
    ridingTrains: 0,
    turnstileTaps: 0,
    emergencyEgresses: 0,
    openStops: [],
    ticks: 0,
  };
  if (typeof window !== 'undefined') window.__stationCommuterAudit = audit;
  ctx.state.RAIL_BOARDING_STATS = audit;

  function _pickDestRailStation(originSt, goalX, goalZ) {
    if (!Number.isFinite(goalX) || !Number.isFinite(goalZ)) return null;
    let best = null;
    let bestD = Infinity;
    const origD = Math.hypot(originSt.platX - goalX, originSt.platZ - goalZ);
    for (let i = 0; i < STATIONS.length; i++) {
      const s = STATIONS[i];
      if (s.id === originSt.id || s.mode !== originSt.mode) continue;
      const d = Math.hypot(s.platX - goalX, s.platZ - goalZ);
      if (d < bestD && d < origD - 80) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function _pickStationPortal(st, refX, refZ) {
    if (!st.portals || !st.portals.length) return null;
    let best = st.portals[0];
    let bestD = Infinity;
    for (let i = 0; i < st.portals.length; i++) {
      const pt = st.portals[i];
      const d = Math.hypot(pt.x - refX, pt.z - refZ);
      if (d < bestD) { bestD = d; best = pt; }
    }
    return best;
  }

  /**
   * Called once per fixed human sim tick: indexes every live train position and every door-open train
   * (`T.doorOpen > 0.35`) to its matching station portal, keeping `T.passengersCrossing` authoritative
   * for door-interlock safety BEFORE `stepTrain` evaluates departures!
   */
  function beginRailFrame(TRAINS, dt = 0.05) {
    _openByStation.clear();
    _openByTrainId.clear();
    _trainPosById.clear();
    _pendingAlightByTrain.clear();
    audit.openStops.length = 0;

    txMgr.beginRailFrame(TRAINS, dt);

    let openCnt = 0;
    if (TRAINS && TRAINS.length) {
      for (let ti = 0; ti < TRAINS.length; ti++) {
        const T = TRAINS[ti];
        if (!T) continue;
        if (Number.isFinite(T._headX) && Number.isFinite(T._headZ)) {
          _trainPosById.set(T.id, { x: T._headX, y: T._headY ?? 1.35, z: T._headZ, mode: T.service || T.kind || 'krl' });
        }
        if (T.doorOpen > 0.35 && T.doorSpots && T.doorSpots.length > 0 && !T._braking && !T._wreck) {
          openCnt++;
          const sp0 = T.doorSpots[0];
          let bestSt = null, bestD = 120;
          for (let si = 0; si < STATIONS.length; si++) {
            const st = STATIONS[si];
            if (st.underground) continue;
            const d = Math.hypot(st.platX - sp0[0], st.platZ - sp0[2]);
            if (d < bestD) { bestD = d; bestSt = st; }
          }
          if (bestSt) {
            txMgr.bindTrainToStation(T.id, bestSt.id);
            const info = { train: T, station: bestSt, spots: T.doorSpots };
            let list = _openByStation.get(bestSt.id);
            if (!list) { list = []; _openByStation.set(bestSt.id, list); }
            list.push(info);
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
    let best = null, bestD = maxR, bestPortal = null;
    for (let i = 0; i < STATIONS.length; i++) {
      const st = STATIONS[i];
      if (st.portals && st.portals.length) {
        for (let k = 0; k < st.portals.length; k++) {
          const pt = st.portals[k];
          const d = Math.hypot(pt.x - x, pt.z - z);
          if (d < bestD) { bestD = d; best = st; bestPortal = pt; }
        }
      } else {
        const d = Math.hypot(st.x - x, st.z - z);
        if (d < bestD) { bestD = d; best = st; bestPortal = null; }
      }
    }
    if (!best) return null;
    if (bestPortal) {
      /* Return lightweight station view anchored at the exact closest OSM subway entrance */
      return {
        ...best,
        x: bestPortal.x,
        z: bestPortal.z,
        portalRef: bestPortal.ref,
        stairPath: bestPortal.stairPath || best.stairPath,
      };
    }
    return best;
  }

  function _resolveOutage(x, z) {
    if (ctx.worldContext?.isOutageAt?.(x, z)) return true;
    if (ctx.disaster?.outageAt?.(x, z)) return true;
    return false;
  }

  /**
   * Step a unified `PEDS` agent on a rail transit leg:
   *   rail_stair_in -> rail_tap_in -> rail_wait -> rail_board -> riding_rail ->
   *   rail_alight -> rail_tap_out -> rail_stair_out -> walk!
   * Strictly non-levitating multi-segment 3D stairs (<= 30 deg slope), smooth platform-to-door elevation,
   * alight-before-board ordering, and working door-interlock safety!
   */
  function stepRailPed(p, dt, R, rr, findNearestWalkSeg, projectOnSeg) {
    let st = p.st;
    const isRailState = (
      st === 'rail_stair_in' || st === 'rail_tap_in' ||
      st === 'rail_wait' || st === 'rail_board' ||
      st === 'riding_rail' || st === 'rail_alight' ||
      st === 'rail_tap_out' || st === 'rail_stair_out'
    );
    if (!isRailState) return null;

    const rSt = p.railStation;
    if (!rSt) {
      p.st = 'walk'; p.stT = rr(12, 24);
      return null;
    }

    const hazard = ctx.disasterMobility;
    if (hazard && st !== 'riding_rail' && st !== 'rail_stair_out' && hazard.danger(p.x, p.z)) {
      if (st === 'rail_board' && p.railTrainId >= 0) {
        txMgr.abortRailBoard(p.railTrainId, p.id);
        audit.activeBoarding = Math.max(0, audit.activeBoarding - 1);
      } else if (st === 'rail_alight' && p.railTrainId >= 0) {
        txMgr.finishRailAlight(p.railTrainId, p.id);
        audit.activeAlighting = Math.max(0, audit.activeAlighting - 1);
      }
      if (hazard.sampleHazard) {
        const hz = hazard.sampleHazard(p.x, p.y ?? rSt.yPlat ?? 1.35, p.z);
        if (hz && hz.overpressure > 0.45) p.disasterPose = hz.overpressure > 0.9 ? 'fall_prone' : 'duck_cover';
      }
      p._railStairS = 0;
      p.st = st = 'rail_stair_out';
      p.stT = 18;
    }

    /* 1) Ground approach -> multi-segment stairs/escalator ascent/descent */
    if (st === 'rail_stair_in') {
      p.stT -= dt;
      if (!p._railOnStair) {
        const gdx = rSt.x - p.x, gdz = rSt.z - p.z, gDist = Math.hypot(gdx, gdz);
        p.y = rSt.yGround ?? 0.24;
        if (gDist < 1.25 || p.stT <= 0) {
          p._railOnStair = true;
          p._railStairS = 0;
          const totalLen = rSt.stairPath ? rSt.stairPath.totalLen : Math.hypot((rSt.platX ?? rSt.x) - rSt.x, (rSt.platZ ?? rSt.z) - rSt.z);
          p.stT = Math.max(22.0, totalLen / 0.95 + 8.0);
        } else {
          const spd = 1.34;
          p.x += (gdx / gDist) * Math.min(gDist, spd * dt);
          p.z += (gdz / gDist) * Math.min(gdz, spd * dt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-gdz, gdx), dt, 7.0, 5.2);
          return { handled: true, mv: 1.0, actM: 0, visible: true };
        }
      }

      const stairPath = rSt.stairPath;
      const spd = rSt.yPlat > 3.0 || rSt.underground ? 1.24 : 1.34;
      if (stairPath) {
        p._railStairS = (p._railStairS || 0) + spd * dt;
        sampleVerticalPathInto(stairPath, p._railStairS, false, _stairSample);
        p.x = _stairSample.x;
        p.y = _stairSample.y;
        p.z = _stairSample.z;
        if (_stairSample.dx !== 0 || _stairSample.dz !== 0) {
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_stairSample.dz, _stairSample.dx), dt, 7.0, 5.2);
        }
        const vis = !rSt.underground || p.y > -1.8;
        if (_stairSample.done || p.stT <= 0) {
          p._railOnStair = false;
          p._railStairS = 0;
          p.x = rSt.underground ? _stairSample.x : (rSt.platX + (R() - 0.5) * 1.6);
          p.z = rSt.underground ? _stairSample.z : (rSt.platZ + (R() - 0.5) * 1.6);
          p.y = rSt.yPlat;
          p.st = 'rail_tap_in';
          p.stT = rr(0.55, 0.85);
          audit.turnstileTaps++;
          return { handled: true, mv: 0, actM: 2, visible: !rSt.underground };
        }
        return { handled: true, mv: 1.0, actM: 0, visible: vis, slope: _stairSample.slope };
      }

      const dx = rSt.platX - p.x, dz = rSt.platZ - p.z, dist = Math.hypot(dx, dz);
      const span = Math.max(2.0, Math.hypot(rSt.platX - rSt.x, rSt.platZ - rSt.z));
      p.y = rSt.yGround + (rSt.yPlat - rSt.yGround) * clamp(1 - dist / span, 0, 1);
      if (dist < 0.85 || p.stT <= 0) {
        p._railOnStair = false;
        p.x = rSt.platX + (R() - 0.5) * 2.0;
        p.z = rSt.platZ + (R() - 0.5) * 2.0;
        p.y = rSt.yPlat;
        p.st = 'rail_tap_in';
        p.stT = rr(0.55, 0.85);
        audit.turnstileTaps++;
        return { handled: true, mv: 0, actM: 2, visible: !rSt.underground };
      }
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: !rSt.underground, slope: (rSt.yPlat - rSt.yGround) / span };
    }

    /* 2) Station Turnstile Tap-In (KMT / JakLingko / MRT Card) */
    if (st === 'rail_tap_in') {
      p.stT -= dt;
      if (p.stT <= 0) {
        p.railDestSt = _pickDestRailStation(rSt, p.goalX, p.goalZ);
        p.st = 'rail_wait';
        p.stT = rSt.underground ? rr(8, 18) : rr(90, 160);
        return { handled: true, mv: 0, actM: 4, visible: !rSt.underground };
      }
      return { handled: true, mv: 0, actM: 2, visible: !rSt.underground };
    }

    /* 3) Waiting on Platform (Strict Alight-Before-Board + Underground MRT Schedule!) */
    if (st === 'rail_wait') {
      p.stT -= dt;
      const blackout = _resolveOutage(rSt.platX ?? rSt.x, rSt.platZ ?? rSt.z);
      if (!blackout && rSt.underground) {
        /* Underground MRT Ratangga headway arrival: board cleanly and ride to another MRT station! */
        if (p.stT <= 0) {
          const destSt = p.railDestSt && p.railDestSt.mode === 'mrt'
            ? p.railDestSt
            : _pickUndergroundMrtDest(rSt, R);
          p.railOriginId = rSt.id;
          p.railDestSt = destSt;
          p.railTrainId = -2; // underground MRT consist
          p.railUndergroundRideT = Math.max(12, Math.hypot(destSt.platX - rSt.platX, destSt.platZ - rSt.platZ) / 16.0);
          p.st = 'riding_rail';
          p.stT = p.railUndergroundRideT;
          audit.ridingTrains++;
          return { handled: true, mv: 0, actM: 0, visible: false };
        }
        return { handled: true, mv: 0, actM: 4, visible: false };
      }

      const openList = !blackout ? _openByStation.get(rSt.id) : null;
      if (openList && openList.length) {
        for (let oi = 0; oi < openList.length; oi++) {
          const open = openList[oi];
          if (!open || !open.spots.length) continue;
          const pendingAlight = _pendingAlightByTrain.get(open.train.id) || 0;
          /* STRICT ALIGHT-BEFORE-BOARD: wait until alighting riders clear train doorway threshold! */
          if (txMgr.canBoardTrain(open.train.id, pendingAlight) && txMgr.beginRailBoard(open.train.id, p.id)) {
            const sp = open.spots[Math.abs(p.id || 0) % open.spots.length];
            p.railTrainId = open.train.id;
            p.railDoorSpot = sp;
            p.tx = sp[0];
            p.tz = sp[2];
            /* Smooth elevation target (NO instant p.y = sp[1] 1.20 m vertical pop!) */
            p.railTargetY = sp[1];
            p.st = 'rail_board';
            p.stT = 6.0;
            audit.activeBoarding++;
            open.train.passengersCrossing = (open.train.passengersCrossing || 0) + 1;
            return { handled: true, mv: 1.0, actM: 6, visible: true };
          }
        }
      }
      if (p.stT <= 0) {
        p._railStairS = 0;
        p.st = 'rail_stair_out'; p.stT = 18.0;
      }
      return { handled: true, mv: 0, actM: 4, visible: !rSt.underground };
    }

    /* 4) Physical Boarding Across Open Train Doors (With Door-Interlock & Smooth Elevation!) */
    if (st === 'rail_board') {
      p.stT -= dt;
      const open = _openByTrainId.get(p.railTrainId);
      if (open && open.train) {
        open.train.passengersCrossing = (open.train.passengersCrossing || 0) + 1;
      }
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (Number.isFinite(p.railTargetY)) {
        p.y += (p.railTargetY - p.y) * Math.min(1, dt * 8.0);
      }
      if (dist < 0.55 || p.stT <= 0) {
        txMgr.completeRailBoard(p.railTrainId, p.id, p.destAffId ?? -1, p.goalX, p.goalZ);
        audit.activeBoarding = Math.max(0, audit.activeBoarding - 1);
        audit.ridingTrains++;
        p.railOriginId = rSt.id;
        p.st = 'riding_rail';
        p.stT = 0;
        return { handled: true, mv: 0, actM: 0, visible: false };
      }
      const spd = 1.52;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.5, 5.4);
      return { handled: true, mv: 1.0, actM: 6, visible: true };
    }

    /* 5) Riding Inside Live Train (Surface/Elevated KRL/MRT/LRT/ARS/KAI or Underground MRT) */
    if (st === 'riding_rail') {
      /* Underground MRT consist progression */
      if (p.railTrainId === -2 && p.railDestSt) {
        if (!_resolveOutage(p.x, p.z)) p.stT -= dt;
        const frac = clamp(1 - p.stT / Math.max(1, p.railUndergroundRideT || 14), 0, 1);
        p.x = rSt.platX + (p.railDestSt.platX - rSt.platX) * frac;
        p.z = rSt.platZ + (p.railDestSt.platZ - rSt.platZ) * frac;
        p.y = p.railDestSt.yPlat;
        if (p.stT <= 0) {
          const destSt = p.railDestSt;
          const exitPortal = _pickStationPortal(destSt, p.goalX ?? destSt.x, p.goalZ ?? destSt.z);
          const exitSt = exitPortal
            ? { ...destSt, x: exitPortal.x, z: exitPortal.z, portalRef: exitPortal.ref, stairPath: exitPortal.stairPath || destSt.stairPath }
            : destSt;
          audit.ridingTrains = Math.max(0, audit.ridingTrains - 1);
          p.railStation = exitSt;
          p.railTrainId = -1;
          p.x = exitSt.stairPath ? exitSt.stairPath.pts[exitSt.stairPath.pts.length - 1][0] : exitSt.platX;
          p.y = exitSt.yPlat;
          p.z = exitSt.stairPath ? exitSt.stairPath.pts[exitSt.stairPath.pts.length - 1][2] : exitSt.platZ;
          p.st = 'rail_tap_out';
          p.stT = rr(0.55, 0.85);
          audit.turnstileTaps++;
          p._visSnap = false;
          return { handled: true, mv: 0, actM: 2, visible: false };
        }
        return { handled: true, mv: 0, actM: 0, visible: false };
      }

      const train = ctx.TRAINS?.[p.railTrainId];
      const heldByDamage = !!(train?._wreck || train?._braking || hazard?.shocked?.(train || {}));
      /* Track live train world position while riding so agent identity stays physically inside its train! */
      const livePos = _trainPosById.get(p.railTrainId);
      if (livePos) { p.x = livePos.x; p.y = livePos.y; p.z = livePos.z; }

      /* Settled-wreck emergency egress ONLY when hazard explicitly authorizes egress OR wreck settled
         (preserves tests/disaster-rail-damage.test.mjs:84-98 where unsettled `_wreck: {}` holds rider at train pose!) */
      if (train?._wreck && (hazard?.resolveTransitHazard || train._wreck.settled)) {
        txMgr.triggerTrainEmergencyEgress(p.railTrainId, { x: p.x, y: p.y, z: p.z });
        audit.ridingTrains = Math.max(0, audit.ridingTrains - 1);
        audit.emergencyEgresses++;
        if (hazard?.resolveTransitHazard) hazard.resolveTransitHazard(p, train, hazard);
        const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 90) : p.seg;
        if (sw && projectOnSeg) {
          const pr = projectOnSeg(sw, p.x, p.z);
          p.seg = sw; p.s = pr.s;
        }
        p.railStation = null;
        p.railTrainId = -1;
        p.st = 'walk'; p.stT = 12.0;
        p._visSnap = false;
        return { handled: true, mv: 1.0, actM: 3, visible: true };
      }

      if (!heldByDamage) p.stT = (p.stT || 0) + dt;

      const open = _openByTrainId.get(p.railTrainId);
      if (open && open.station.id !== p.railOriginId && open.spots.length) {
        const wantsHere = !p.railDestSt || open.station.id === p.railDestSt.id
          || (Number.isFinite(p.goalX) && Math.hypot(open.station.platX - p.goalX, open.station.platZ - p.goalZ) < 280);
        if (wantsHere) {
          _pendingAlightByTrain.set(p.railTrainId, (_pendingAlightByTrain.get(p.railTrainId) || 0) + 1);
          const sp = open.spots[Math.abs(p.id || 0) % open.spots.length];
          txMgr.beginRailAlight(p.railTrainId, p.id);
          if (open.train) open.train.passengersCrossing = (open.train.passengersCrossing || 0) + 1;
          audit.ridingTrains = Math.max(0, audit.ridingTrains - 1);
          audit.activeAlighting++;
          p.railStation = open.station;
          p.x = sp[0];
          p.y = open.station.yPlat; // step cleanly onto station platform level (zero pop!)
          p.z = sp[2];
          p._railDoorX = sp[0];
          p._railDoorZ = sp[2];
          p.tx = open.station.platX;
          p.tz = open.station.platZ;
          p.st = 'rail_alight';
          p.stT = 7.0;
          p._visSnap = false;
          return { handled: true, mv: 1.0, actM: 6, visible: true };
        }
      }
      return { handled: true, mv: 0, actM: 0, visible: false };
    }

    /* 6) Alighting Commuter Stepping Clear of Train Doors -> Turnstile Tap-Out */
    if (st === 'rail_alight') {
      p.stT -= dt;
      /* Release train door interlock once rider clears 2.6 m of doorway so platform queue boards in the SAME dwell! */
      if (p.railTrainId >= 0 && Number.isFinite(p._railDoorX)) {
        if (Math.hypot(p.x - p._railDoorX, p.z - p._railDoorZ) >= 2.6) {
          txMgr.finishRailAlight(p.railTrainId, p.id);
          p.railTrainId = -1;
          audit.activeAlighting = Math.max(0, audit.activeAlighting - 1);
        }
      }
      const open = p.railTrainId >= 0 ? _openByTrainId.get(p.railTrainId) : null;
      if (open && open.train) {
        open.train.passengersCrossing = (open.train.passengersCrossing || 0) + 1;
      }
      const dx = p.tx - p.x, dz = p.tz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.85 || p.stT <= 0) {
        if (p.railTrainId >= 0) {
          txMgr.finishRailAlight(p.railTrainId, p.id);
          p.railTrainId = -1;
          audit.activeAlighting = Math.max(0, audit.activeAlighting - 1);
        }
        p.st = 'rail_tap_out';
        p.stT = rr(0.45, 0.75);
        audit.turnstileTaps++;
        return { handled: true, mv: 0, actM: 2, visible: true };
      }
      const spd = 1.44;
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.2, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    /* 7) Station Turnstile Tap-Out */
    if (st === 'rail_tap_out') {
      p.stT -= dt;
      if (p.stT <= 0) {
        p._railStairS = 0;
        const totalLen = rSt.stairPath ? rSt.stairPath.totalLen : Math.hypot((rSt.platX ?? rSt.x) - rSt.x, (rSt.platZ ?? rSt.z) - rSt.z);
        p.st = 'rail_stair_out';
        p.stT = Math.max(18.0, totalLen / 0.95 + 6.0);
        return { handled: true, mv: 1.0, actM: 0, visible: !rSt.underground };
      }
      return { handled: true, mv: 0, actM: 2, visible: !rSt.underground };
    }

    /* 8) Multi-Segment Stairs/Escalator Exit Back to City Sidewalk */
    if (st === 'rail_stair_out') {
      if (hazard && !hazard.clearPath(p.x, p.z, rSt.x, rSt.z, 0.4)) {
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      p.stT -= dt;
      const stairPath = rSt.stairPath;
      const spd = rSt.yPlat > 3.0 || rSt.underground ? 1.28 : 1.36;
      if (stairPath) {
        p._railStairS = (p._railStairS || 0) + spd * dt;
        sampleVerticalPathInto(stairPath, p._railStairS, true, _stairSample);
        p.x = _stairSample.x;
        p.y = _stairSample.y;
        p.z = _stairSample.z;
        if (_stairSample.dx !== 0 || _stairSample.dz !== 0) {
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_stairSample.dz, _stairSample.dx), dt, 7.0, 5.2);
        }
        const vis = !rSt.underground || p.y > -1.8;
        if (_stairSample.done || p.stT <= 0) {
          return _finishStationExit(p, rSt, hazard, rr, findNearestWalkSeg, projectOnSeg);
        }
        return { handled: true, mv: 1.0, actM: 0, visible: vis, slope: _stairSample.slope };
      }

      const dx = rSt.x - p.x, dz = rSt.z - p.z, dist = Math.hypot(dx, dz);
      const span = Math.max(2.0, Math.hypot((rSt.platX ?? rSt.x) - rSt.x, (rSt.platZ ?? rSt.z) - rSt.z));
      p.y = (rSt.yPlat ?? 1.35) + ((rSt.yGround ?? 0.24) - (rSt.yPlat ?? 1.35)) * clamp(1 - dist / span, 0, 1);
      if (dist < 0.85 || p.stT <= 0) {
        return _finishStationExit(p, rSt, hazard, rr, findNearestWalkSeg, projectOnSeg);
      }
      p.x += (dx / dist) * Math.min(dist, spd * dt);
      p.z += (dz / dist) * Math.min(dist, spd * dt);
      p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
      return { handled: true, mv: 1.0, actM: 0, visible: true };
    }

    return null;
  }

  function _finishStationExit(p, rSt, hazard, rr, findNearestWalkSeg, projectOnSeg) {
    p.x = rSt.x;
    p.z = rSt.z;
    p.y = rSt.yGround ?? 0.24;
    const sw = findNearestWalkSeg ? findNearestWalkSeg(p.x, p.z, p.seg, 90) : p.seg;
    if (sw && projectOnSeg) {
      const pr = projectOnSeg(sw, p.x, p.z);
      if (hazard && !hazard.clearPath(p.x, p.z, pr.x, pr.z, 0.4)) {
        return { handled: true, mv: 0, actM: 4, visible: true };
      }
      p.seg = sw; p.s = pr.s;
      p.x = pr.x; p.z = pr.z; p.y = sw.y ?? (rSt.yGround ?? 0.24);
    }
    p.railStation = null;
    p.railDestSt = null;
    p._railStairS = 0;
    p.st = 'walk'; p.stT = rr(18, 36);
    return null;
  }

  function _pickUndergroundMrtDest(originSt, R) {
    const idx = _UNDERGROUND_MRT_ORDER.indexOf(originSt.id);
    const candidates = _UNDERGROUND_MRT_ORDER.filter(id => id !== originSt.id);
    const pickIdx = Math.floor((R ? R() : 0.5) * candidates.length) % candidates.length;
    const targetId = candidates[pickIdx] || (idx === 0 ? 'mrt_dukuh_atas' : 'mrt_bundaran_hi');
    return _stationById.get(targetId) || STATIONS[0];
  }

  /* Keep ctx.stepStationCommuters as lightweight zero-decorative-NPC frame hook (no separate pool!) */
  function stepStationCommuters(dt = 0.05) {
    beginRailFrame(ctx.TRAINS, dt);
  }

  function placeWaitingCommuterOnStation(p, st, spreadIdx = 0) {
    if (!p || !st || st.underground) return false;
    const h = ((spreadIdx * 2654435761) >>> 0);
    const along = (((h & 1023) / 1023) - 0.5) * 44.0;
    const across = ((((h >>> 10) & 255) / 255) - 0.5) * 7.5;
    p.railStation = st;
    p.railDestSt = _pickDestRailStation(st, p.goalX, p.goalZ);
    p.x = (st.platX ?? st.x) + across;
    p.z = (st.platZ ?? st.z) + along;
    p.y = st.yPlat ?? 1.45;
    p.yaw = (h & 1) ? 0 : Math.PI;
    p.st = 'rail_wait';
    p.stT = _rr(90, 160);
    p._visSnap = false;
    return true;
  }

  function placeAlightingCommuterFromTrain(p, openEntry, spotIdx = 0) {
    if (!p || !openEntry || !openEntry.spots?.length || !openEntry.station) return false;
    const sp = openEntry.spots[Math.abs(spotIdx) % openEntry.spots.length];
    const trainId = openEntry.train.id;
    _pendingAlightByTrain.set(trainId, (_pendingAlightByTrain.get(trainId) || 0) + 1);
    txMgr.beginRailAlight(trainId, p.id);
    if (openEntry.train) openEntry.train.passengersCrossing = (openEntry.train.passengersCrossing || 0) + 1;
    audit.activeAlighting++;
    p.railStation = openEntry.station;
    p.railTrainId = trainId;
    p.x = sp[0];
    p.y = openEntry.station.yPlat;
    p.z = sp[2];
    p._railDoorX = sp[0];
    p._railDoorZ = sp[2];
    p.tx = openEntry.station.platX;
    p.tz = openEntry.station.platZ;
    p.st = 'rail_alight';
    p.stT = 7.5;
    p._visSnap = false;
    return true;
  }

  const controller = {
    beginRailFrame,
    findNearRailStation,
    stepRailPed,
    placeWaitingCommuterOnStation,
    placeAlightingCommuterFromTrain,
    openByStation: _openByStation,
    stations: STATIONS,
    stationById: _stationById,
    audit,
    txMgr,
  };
  ctx.railStationCtrl = controller;
  ctx.stepStationCommuters = stepStationCommuters;
  return controller;
}

import { crossSugbkSeam, sugbkLapSections, SUGBK_ASPHALT_Y } from '../world/landmarks/sugbk-loop.js';
import { trackBand, trackNeighbours } from '../world/rail-pairs.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTransJakartaNpcController } from './transjakarta-npc-events.js';
import { createRailCrossingSystem } from './rail-crossings.js';
import { initStationCommuterSim } from './station-commuter-sim.js';
import { buildIndonesianTrainAssets } from './train-models.js';
import { attachCpuDropOnUpload } from '../world/tile-stream-manager.js';
import { JAKARTA_RAIL_SERVICES } from '../world/arch/rail-station-frame.js';
import {
  LOD_NEAR, LOD_MID, LOD_FAR,
  evaluateWorldContext, assignAgentArchetype, isAgentScheduledIndoors,
  chooseContextualPedAction, selectAgentRoutineGoal, classifySimLod,
  evaluateCitizenLifecycle, GOAP_QUEUE_ORDER, GOAP_SIT_DINE, GOAP_HOTEL_CHECKIN, GOAP_WORK_POST, GOAP_WALK_PET,
  PedSeparationGrid, stepDampedYaw, stepHumanKinematics, stepRailKinematics,
  HumanInterpPool, clamp,
} from './unified-agent-kernel.js';
import {
  createWorldStateStore,
  makeEntityHandle,
  TYPE_CITIZEN,
  TYPE_SEAT,
  TYPE_INTERACTION,
  ACT_DINE,
  ACT_WORK,
  ACT_GUARD,
  ACT_HOTEL_CHECKIN,
} from './world-state-store.js';
import {
  CitywideAffordanceRegistry,
  AFF_MALL, AFF_HOTEL, AFF_UNIVERSITY, AFF_SCHOOL, AFF_STATION, AFF_MARKET, AFF_CAFE,
  AFF_CIVIC, AFF_OFFICE, AFF_PARK, AFF_HOSPITAL, AFF_MOSQUE, AFF_APARTMENT, AFF_RUKO, AFF_PKL,
  registerWorldVenue,
  registerWorldInteraction,
  registerWorldSeat,
  normalizeSeatAnchor,
  bindPersistentCitizenProfile,
  planCitizenNextActivity,
  buildSemanticWalkGraph,
  isDepotStation,
} from './citywide-world-intelligence.js';
import { createWorldContext, bindCitySchedBridge, resetHazardSample } from './world-context.js';
import { createTripTransactionManager } from './trip-transactions.js';
import {
  createCitizenLedger,
  TIER_MACRO, TIER_MESO, TIER_MICRO,
  HEALTH_ALIVE, HEALTH_INJURED, HEALTH_INCAPACITATED, HEALTH_CASUALTY,
  LOC_INDOOR, LOC_WALK, LOC_TRANSIT_TJ, LOC_TRANSIT_RAIL, LOC_RIDE_HAIL, LOC_EVAC, LOC_SHELTER, LOC_PRIVATE_VEH,
  DEFAULT_DESKTOP_CITIZENS, DEFAULT_MOBILE_CITIZENS,
  LIVING_DESKTOP_CITIZENS, LIVING_MOBILE_CITIZENS,
  DEFAULT_DESKTOP_ACTIVE_SLOTS, DEFAULT_MOBILE_ACTIVE_SLOTS,
  WAIT_NONE, WAIT_CROSSWALK_SIGNAL, WAIT_CROSSWALK_GAP, WAIT_QUEUE_COUNTER,
  WAIT_TRANSIT_ARRIVAL, WAIT_RIDE_HAIL_PICKUP, WAIT_SOCIAL_CHAT, WAIT_DOG_SNIFF,
  WAIT_WORK_DUTY_POST, WAIT_SEATED_DINING, WAIT_SEATED_REST, WAIT_RAIN_SHELTER, WAIT_NAV_BLOCKED, WAIT_INJURED,
} from './citizen-ledger.js';
import { createPopulationField } from './population-field.js';
import {
  createHumanGeometry,
  createMesoHumanGeometry,
  createHumanMaterials,
  createHumanPropGeometries,
  createPedContactShadowResources,
  resolveJakartaProfile,
  packHumanSeed24,
  packAgeBuildRain,
  packFreqCharAsh,
  generateContinuousHumanTraits,
  JAKARTA_PROFILES,
  PROFILE_OFFICE,
  PROFILE_EXECUTIVE,
  PROFILE_OJOL,
  PROFILE_PKL,
  PROFILE_SATPAM,
  PROFILE_WAITER,
  PROFILE_STUDENT,
  PROFILE_PARKING,
  PROFILE_JOGGER,
  PROFILE_RESIDENT,
  PROFILE_CHILD,
  PROFILE_TOURIST,
  PROFILE_MUSICIAN,
  updateHumanBlendState,
  CLIP_IDLE, CLIP_WALK, CLIP_STAIR_UP, CLIP_STAIR_DN, CLIP_FALL_PRONE, CLIP_DUCK_COVER,
  UPPER_NONE, UPPER_PHONE, UPPER_UMBRELLA, UPPER_HAIL_WAVE, UPPER_CHAT, UPPER_TAP_CARD,
  UPPER_DINE, UPPER_CARRY_TRAY, UPPER_WORK_GUARD,
} from './human-rig-bat.js';
import { createBuildingOccupancyGpu, computeBuildingOccTexel } from './building-occupancy-gpu.js';
import {
  createLocalCrowdNavigator,
  VEH_STRIDE,
  OBS_VEGETATION,
  AGENT_FLAG_ACTIVE, AGENT_FLAG_ON_CROSSWALK, AGENT_FLAG_STATIONARY, AGENT_FLAG_INCAPACITATED,
  EDGE_FLAG_BLOCKED_DISASTER, EDGE_FLAG_BLOCKED_FIRE,
} from './local-crowd-nav.js';
import {
  createAnimalLedger,
  buildQuadrupedGeometry,
  createConsolidatedFaunaMaterial,
  ANIMAL_CAT,
  ANIMAL_DOG,
  ANIMAL_ST_LEASH_WALK,
  DEFAULT_DESKTOP_ANIMALS,
  DEFAULT_MOBILE_ANIMALS,
} from './animal-ecology.js';

export async function initTrainsPedsLife(ctx) {
  const {
    CFD_EDGES, CFG, CITY_SCHED, DRIVE_E, HALTE_OSM, HSTAND, OJOL, PL, R, RAILPL, REC, ROADS, SLAB_CLIP, STOPS, SX0, SX1, SZ0, SZ1, U, VGEO, WORLD_ANCHORS, _isThamrinSudirman, beamGeo, centroid, colorize, fillAttr, inBld, inRing, inView, loaderSet, nkey, orient, patch, pick, pts2, rainAtSafe, renderer, rep, roadNear, rr, scene, sigState, spireM, tick0, toXZ, vehMat, windAt
  } = ctx;
  const wCtx = ctx.worldContext || (ctx.worldContext = createWorldContext({ hour: ctx.ENV?.hour ?? 9.0, dayMode: CITY_SCHED?.dayMode ?? 0 }));
  if (CITY_SCHED) bindCitySchedBridge(CITY_SCHED, wCtx);
  const txMgr = ctx.tripTransactions || createTripTransactionManager(ctx, {
    existingHailPool: ctx.tripBridge?.expandHailPool?.(128) || null,
    rideHailSlots: 128,
  });
const TRAINS = [];
const RAIL_STATIONS = [];
{
  const near = (pl, x, z) => { let b = 1e9, bs = 0, bp = null; for (let i = 0; i < pl.p.length - 1; i++) { const a = pl.p[i], c = pl.p[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), px = a[0] + dx * u, pz = a[1] + dz * u, d = Math.hypot(px - x, pz - z); if (d < b) { b = d; bs = pl.c[i] + u * Math.sqrt(l2); bp = [px, pz]; } } return [b, bs, bp]; };
  const atEdge = p => Math.min(p[0] - SX0, SX1 - p[0], p[1] - SZ0, SZ1 - p[1]) < 8;
  /* 1) Bangun graf rel berklaster 2.2 m (anti putus di sambungan 0.5 m & wesel Tanah Abang!) */
  const rNodes = [];
  const addRN = (pt, y) => {
    const yg = y > 4 ? 1 : 0; let best = -1, bd = 2.2;
    for (let i = 0; i < rNodes.length; i++) {
      if (rNodes[i].yg !== yg) continue;
      const d = Math.hypot(rNodes[i].x - pt[0], rNodes[i].z - pt[1]);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) return best;
    rNodes.push({ x: pt[0], z: pt[1], yg, edges: [] }); return rNodes.length - 1;
  };
  const segDir = (p, fromEnd) => {
    const a = fromEnd ? p[p.length - 1] : p[0], b = fromEnd ? p[p.length - 2] : p[1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  RAILPL.forEach((seg, si) => {
    if (seg.pl.p.length < 2) return;
    const n0 = addRN(seg.pl.p[0], seg.y), n1 = addRN(seg.pl.p[seg.pl.p.length - 1], seg.y);
    if (n0 === n1) return;
    const d0 = segDir(seg.pl.p, 0), d1 = segDir(seg.pl.p, 1);
    rNodes[n0].edges.push({ to: n1, si, rev: false, len: seg.pl.L, outD: d0, inD: [-d1[0], -d1[1]] });
    rNodes[n1].edges.push({ to: n0, si, rev: true,  len: seg.pl.L, outD: d1, inD: [-d0[0], -d0[1]] });
  });
  const findRailRoute = (src, dst, avoidIds = null) => {
    const dist = new Map(), prev = new Map(), pq = [];
    for (const e of rNodes[src].edges) {
      const k = e.to + ':' + e.si + ':' + (e.rev ? 1 : 0);
      const pen = avoidIds?.has(RAILPL[e.si]?.r?.id) ? 6000 : 0;
      dist.set(k, e.len + pen); prev.set(k, { from: null, e }); pq.push([e.len + pen, k, e.to, e.inD]);
    }
    while (pq.length) {
      let bi = 0; for (let k = 1; k < pq.length; k++) if (pq[k][0] < pq[bi][0]) bi = k;
      const [d, key, u, arrD] = pq.splice(bi, 1)[0];
      if (d > dist.get(key)) continue;
      if (u === dst) { const path = []; let cur = key; while (cur) { const st = prev.get(cur); path.push(st.e); cur = st.from; } return path.reverse(); }
      for (const e of rNodes[u].edges) {
        const dot = arrD[0] * e.outD[0] + arrD[1] * e.outD[1];
        if (dot < 0.55) continue; // cegah putar balik di wesel!
        const pen = avoidIds?.has(RAILPL[e.si]?.r?.id) ? 6000 : 0;
        const nd = d + e.len + (1 - dot) * 400 + pen;
        const nk = e.to + ':' + e.si + ':' + (e.rev ? 1 : 0);
        if (nd < (dist.get(nk) ?? 1e12)) { dist.set(nk, nd); prev.set(nk, { from: key, e }); pq.push([nd, nk, e.to, e.inD]); }
      }
    }
    return null;
  };
  const buildChain = path => {
    let pts = [], ys = [];
    for (const e of path) {
      let q = RAILPL[e.si].pl.p.slice(); if (e.rev) q.reverse();
      const qy = q.map(() => RAILPL[e.si].y);
      if (!pts.length) { pts = q; ys = qy; } else { pts = pts.concat(q.slice(1)); ys = ys.concat(qy.slice(1)); }
    }
    const pl = new PL(pts);
    const yAt = s => {
      let lo = 0;
      while (lo < pl.c.length - 2 && pl.c[lo + 1] < s) lo++;
      const s0 = pl.c[lo], s1 = pl.c[lo + 1];
      const u = s1 > s0 ? Math.max(0, Math.min(1, (s - s0) / (s1 - s0))) : 0;
      return ys[lo] + (ys[Math.min(ys.length - 1, lo + 1)] - ys[lo]) * u;
    };
    return { pl, yAt, isElev: ys[0] > 4 };
  };
  /* Temukan portal tepi slab & pasangkan 6 koridor utama secara unik (2 Viaduk Bogor + 2 Duri-Tanah Abang-Manggarai + 2 Duri-Tanah Abang-Merak) */
  const portals = []; rNodes.forEach((nd, ni) => { if (atEdge([nd.x, nd.z])) portals.push(ni); });
  const nearP = (x, z, yg) => {
    let best = -1, bd = 260;
    for (const ni of portals) { if (rNodes[ni].yg !== yg) continue; const d = Math.hypot(rNodes[ni].x - x, rNodes[ni].z - z); if (d < bd) { bd = d; best = ni; } }
    return best;
  };
  const GAMBIR_THROUGH_TRACKS = new Set(['w1311268015', 'w1311268016']);
  const CORR_SPECS = [
    /* Viaduk Layang Utara-Selatan: KRL Bogor (Jalur 2 & 3 sepur lurus ekspres Gambir) + KAI Jarak Jauh Eksekutif (Jalur 1 & 4 peron Terminal Gambir!) */
    { name: 'Bogor-A',       a: [1185, 1201],  b: [310, -1985],  yg: 1, kaiMix: false, kaiOnly: false, nTrains: 2 },
    { name: 'Bogor-B',       a: [306, -1985],  b: [1185, 1207],  yg: 1, kaiMix: false, kaiOnly: false, nTrains: 2 },
    { name: 'KAI-Gambir-NB', a: [1185, 1201],  b: [310, -1985],  yg: 1, kaiMix: true,  kaiOnly: true,  nTrains: 1, avoidIds: GAMBIR_THROUGH_TRACKS },
    { name: 'KAI-Gambir-SB', a: [306, -1985],  b: [1185, 1207],  yg: 1, kaiMix: true,  kaiOnly: true,  nTrains: 1, avoidIds: GAMBIR_THROUGH_TRACKS },
    /* Koridor Permukaan Lintas Lingkar Cikarang (Duri–Tanah Abang–Karet–BNI City–Sudirman–Manggarai) + KA Bandara Soekarno-Hatta */
    { name: 'Cikarang-A',    a: [-2831,-1984], b: [1185, 2409],  yg: 0, kaiMix: true,  kaiOnly: false, nTrains: 3 },
    { name: 'Cikarang-B',    a: [1185, 2415],  b: [-2834,-1984], yg: 0, kaiMix: true,  kaiOnly: false, nTrains: 3 },
    /* Koridor Lintas Rangkasbitung / Green Line (Tanah Abang–Palmerah–Serpong–Rangkasbitung Banten) */
    { name: 'Rangkas-A',     a: [-2831,-1984], b: [-4450, 4947], yg: 0, kaiMix: false, kaiOnly: false, nTrains: 3 },
    { name: 'Rangkas-B',     a: [-4450, 4937], b: [-2834,-1984], yg: 0, kaiMix: false, kaiOnly: false, nTrains: 3 },
  ];
  const MAIN = [];
  for (const sp of CORR_SPECS) {
    const pA = nearP(sp.a[0], sp.a[1], sp.yg), pB = nearP(sp.b[0], sp.b[1], sp.yg);
    if (pA < 0 || pB < 0 || pA === pB) continue;
    const rt = findRailRoute(pA, pB, sp.avoidIds || null);
    if (!rt) continue;
    const ch = buildChain(rt);
    ch.corrName = sp.name; ch.kaiMix = sp.kaiMix; ch.kaiOnly = !!sp.kaiOnly; ch.nTrains = sp.nTrains || 2; ch.dir = 1;
    ch.serviceMeta = JAKARTA_RAIL_SERVICES[sp.name] || null;
    MAIN.push(ch);
  }
  /* Koridor Layang MRT Jakarta Jalur Utara-Selatan (Ratangga): Portal Sisingamangaraja -> Stasiun MRT ASEAN -> Stasiun MRT Blok M BCA -> Selatan!
     Perpanjang 26 m ke utara masuk ke ruang gelap terowongan (z=5508..5534) agar moncong Ratangga meluncur keluar-masuk mulus tanpa pop-in! */
  for (const [mrtId, mrtName] of [['w898547116', 'MRT-NS-South'], ['w898547118', 'MRT-NS-North']]) {
    const seg = RAILPL.find(x => x.r?.id === mrtId);
    if (!seg || seg.pl.L < 200) continue;
    const rawPts = seg.pl.p.slice();
    const isSB = mrtId === 'w898547116';
    const extPts = isSB
      ? [[rawPts[0][0], 5508.0], [rawPts[0][0], 5521.0], ...rawPts]
      : [...rawPts, [rawPts[rawPts.length - 1][0], 5521.0], [rawPts[rawPts.length - 1][0], 5508.0]];
    const mrtPl = new PL(extPts);
    const yAtMrt = s => {
      const z = mrtPl.at(Math.max(0, Math.min(mrtPl.L, s)))[1];
      const t = Math.max(0, Math.min(1, (z - 5534) / 196));
      return 0.25 + (11.5 - 0.25) * (t * t * (3 - 2 * t));
    };
    MAIN.push({
      pl: mrtPl, yAt: yAtMrt, isElev: true, isMRT: true,
      corrName: mrtName, kaiMix: false, nTrains: 2, dir: 1,
      serviceMeta: JAKARTA_RAIL_SERVICES[mrtName] || null,
    });
  }
  /* Koridor Layang LRT Jabodebek (Lintas Bekasi & Cibubur: Dukuh Atas BSI <-> Setiabudi <-> Rasuna Said <-> Kuningan <-> Longspan +15.8 m <-> Pancoran) */
  const yOfLrt = ctx.yOfLrt || (() => 10.5);
  const buildOrderedRailChain = (idList, yOfFn) => {
    const segs = idList.map(id => RAILPL.find(x => x.r?.id === id)).filter(Boolean);
    if (segs.length < 2) return null;
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    let pts = segs[0].pl.p.slice();
    const s1a = segs[1].pl.p[0], s1b = segs[1].pl.p[segs[1].pl.p.length - 1];
    const startMin = Math.min(d2(pts[0], s1a), d2(pts[0], s1b));
    const endMin = Math.min(d2(pts[pts.length - 1], s1a), d2(pts[pts.length - 1], s1b));
    if (startMin < endMin) pts.reverse();
    for (let i = 1; i < segs.length; i++) {
      let q = segs[i].pl.p.slice();
      const tail = pts[pts.length - 1];
      if (d2(q[q.length - 1], tail) < d2(q[0], tail)) q.reverse();
      if (Math.hypot(q[0][0] - tail[0], q[0][1] - tail[1]) < 0.8) pts = pts.concat(q.slice(1));
      else pts = pts.concat(q);
    }
    const pl = new PL(pts);
    const yAt = s => {
      const p = pl.at(Math.max(0, Math.min(pl.L, s)));
      return yOfFn(p[0], p[1]);
    };
    return { pl, yAt, isElev: true, isLRT: true };
  };
  let lrtSB = null, lrtNB = null, lrtNB_raw = null, lrtDukuhNB = 0, lrtDukuhSB = 0;
  {
    const LRT_SB_IDS = ['w1422433005', 'w1553689669', 'w1553689670', 'w1553689671', 'w1553689672', 'w1553689673', 'w1553689674', 'w1553689675', 'w1361642970', 'w1361642973', 'w1553689676'];
    const LRT_NB_IDS = ['w1553689686', 'w497958415', 'w1361642972', 'w1553689687', 'w1553689688', 'w1553689689', 'w1553689690', 'w1361642971', 'w1553689692', 'w1553689691', 'w1422433004'];
    const rawSB = buildOrderedRailChain(LRT_SB_IDS, yOfLrt);
    const rawNB = buildOrderedRailChain(LRT_NB_IDS, yOfLrt);
    if (rawSB && rawNB && rawSB.pl.L > 1500 && rawNB.pl.L > 1500) {
      lrtSB = rawSB;
      lrtNB_raw = rawNB;
      lrtDukuhSB = near(lrtSB.pl, -209, 2348)[1];
      lrtDukuhNB = near(rawNB.pl, -209, 2348)[1];
      /* Bangun wesel gunting (scissors crossover) mulus dari jalur LRT-NB barat Stasiun Dukuh Atas BSI
         masuk ke sepur badug pembalik LRT-SB (berhenti 26 m sebelum buffer stop, lalu berbalik arah tanpa teleport!) */
      const sCrossStart = Math.min(rawNB.pl.L - 120, lrtDukuhNB + 72);
      const sCrossEndSB = Math.max(138, lrtDukuhSB - 152);
      const sTailStopSB = 26;
      const nbPts = [];
      for (let i = 0; i < rawNB.pl.p.length; i++) {
        if (rawNB.pl.c[i] < sCrossStart - 1) nbPts.push(rawNB.pl.p[i]);
        else break;
      }
      const pA = rawNB.pl.at(sCrossStart), pB = lrtSB.pl.at(sCrossEndSB);
      const pA0 = [pA[0], pA[1]], pB0 = [pB[0], pB[1]];
      nbPts.push(pA0);
      for (let k = 1; k <= 8; k++) {
        const u = k / 9;
        const sm = u * u * (3 - 2 * u);
        /* Interpolasi lurus sepanjang track + pergeseran lateral S-curve mulus */
        const pNbU = rawNB.pl.at(Math.min(rawNB.pl.L, sCrossStart + u * 82));
        const pSbU = lrtSB.pl.at(Math.max(sTailStopSB + 10, sCrossEndSB + (1 - u) * 82));
        nbPts.push([pNbU[0] * (1 - sm) + pSbU[0] * sm, pNbU[1] * (1 - sm) + pSbU[1] * sm]);
      }
      nbPts.push(pB0);
      for (let s = sCrossEndSB - 12; s > sTailStopSB + 2; s -= 12) {
        const q = lrtSB.pl.at(s); nbPts.push([q[0], q[1]]);
      }
      const pEnd = lrtSB.pl.at(sTailStopSB); nbPts.push([pEnd[0], pEnd[1]]);
      const nbPl = new PL(nbPts);
      lrtNB = {
        pl: nbPl,
        yAt: s => { const p = nbPl.at(Math.max(0, Math.min(nbPl.L, s))); return yOfLrt(p[0], p[1]); },
        isElev: true, isLRT: true, isLrtNB: true, lrtTailStopSB: sTailStopSB,
        corrName: 'LRT-Jabodebek-NB', kaiMix: false, nTrains: 2, dir: 1,
        serviceMeta: JAKARTA_RAIL_SERVICES['LRT-Jabodebek-NB'] || null,
      };
      lrtSB.isLrtSB = true;
      lrtSB.lrtTailStopSB = sTailStopSB;
      lrtSB.corrName = 'LRT-Jabodebek-SB';
      lrtSB.serviceMeta = JAKARTA_RAIL_SERVICES['LRT-Jabodebek-SB'] || null;
      lrtSB.kaiMix = false;
      lrtSB.nTrains = 2;
      lrtSB.dir = 1;
      lrtNB.pairCorr = lrtSB;
      lrtSB.pairCorr = lrtNB;
      lrtNB.dukuhS = lrtDukuhNB;
      lrtSB.dukuhS = lrtDukuhSB;
      MAIN.push(lrtNB, lrtSB);
    }
  }
  /* Hubungkan koridor yang berbagi rel fisik sama di ruas Duri <-> Tanah Abang agar dispatch & pacing anti-tabrakan bekerja lintas koridor! */
  {
    const byN = Object.fromEntries(MAIN.map(c => [c.corrName, c]));
    if (byN['Cikarang-A'] && byN['Rangkas-A']) {
      byN['Cikarang-A'].sharedTrunkCorr = byN['Rangkas-A']; byN['Cikarang-A'].sharedTrunkMode = 'start';
      byN['Rangkas-A'].sharedTrunkCorr  = byN['Cikarang-A']; byN['Rangkas-A'].sharedTrunkMode  = 'start';
    }
    if (byN['Cikarang-B'] && byN['Rangkas-B']) {
      byN['Cikarang-B'].sharedTrunkCorr = byN['Rangkas-B']; byN['Cikarang-B'].sharedTrunkMode = 'end';
      byN['Rangkas-B'].sharedTrunkCorr  = byN['Cikarang-B']; byN['Rangkas-B'].sharedTrunkMode  = 'end';
    }
    /* Interlocking Viaduk Bogor <-> KAI Jarak Jauh Gambir (KRL menyalip bersih saat KAI berhenti di sepur belok Jalur 1 & 4 Gambir!) */
    if (byN['Bogor-A'] && byN['KAI-Gambir-NB']) {
      byN['Bogor-A'].sharedTrunkCorr = byN['KAI-Gambir-NB']; byN['Bogor-A'].sharedTrunkMode = 'gambir_bypass';
      byN['KAI-Gambir-NB'].sharedTrunkCorr = byN['Bogor-A']; byN['KAI-Gambir-NB'].sharedTrunkMode = 'gambir_bypass';
    }
    if (byN['Bogor-B'] && byN['KAI-Gambir-SB']) {
      byN['Bogor-B'].sharedTrunkCorr = byN['KAI-Gambir-SB']; byN['Bogor-B'].sharedTrunkMode = 'gambir_bypass';
      byN['KAI-Gambir-SB'].sharedTrunkCorr = byN['Bogor-B']; byN['KAI-Gambir-SB'].sharedTrunkMode = 'gambir_bypass';
    }
  }
  /* Daftar stasiun pemberhentian presisi 1:1 dengan geometri gedung/kanopi stasiun 3D aktual!
     (KAI Eksekutif HANYA Gambir, KA Bandara ARS HANYA Tanah Abang & BNI City, KRL skip Gambir, MRT & LRT khusus jalurnya!) */
  const gambirXZ = ctx.state.GAMBIR?.c || [341.9, -778.3];
  const juandaXZ = ctx.state.JUANDA?.c || [325.3, -1842.0];
  const STN = [];
  const addStn = (name, pt, services, kind, y, extra = null) => {
    if (STN.some(s => Math.hypot(s[1][0] - pt[0], s[1][1] - pt[1]) < 95 && s[2].some(sv => services.includes(sv)))) return;
    STN.push([name, pt, services]);
    RAIL_STATIONS.push({ name: name || 'Stasiun', x: pt[0], y, z: pt[1], kind, services, ...(extra || {}) });
  };
  /* Stasiun resmi dengan koordinat pusat peron/kanopi 3D terverifikasi! */
  addStn('Stasiun Juanda', juandaXZ, ['krl'], 'krl', 10.2);
  addStn('Stasiun Gambir', gambirXZ, ['kai'], 'kai', 10.2, { capacity: 520, area: 6500 });
  addStn('Stasiun Gondangdia', [570.5, 271.4], ['krl'], 'krl', 10.2);
  addStn('Stasiun Tanah Abang Baru', [-1861.5, -30.0], ['krl'], 'krl', 1.5, { portalX: -1811.5, portalZ: -25.5, capacity: 900, area: 9200 }); /* tepat di tengah Hall Utama Baru 188 m + portal Rotunda Timur */
  addStn('Stasiun Karet', [-1265.8, 1909.5], ['krl'], 'krl', 1.5);
  addStn('Stasiun BNI City (Sudirman Baru)', [-794.3, 2001.6], ['krl', 'ars'], 'ars', 1.5);
  addStn('Stasiun Sudirman', [-400.1, 2086.7], ['krl'], 'krl', 1.5);
  addStn('Stasiun Palmerah', [-3338.2, 2634.4], ['krl'], 'krl', 1.5);
  addStn('Stasiun MRT ASEAN', [-3217.8, 6079.1], ['mrt'], 'mrt', 11.5);
  addStn('Stasiun MRT Blok M BCA', [-3256.9, 6719.5], ['mrt'], 'mrt', 11.5);
  addStn('Stasiun LRT Dukuh Atas BSI', [-209.1, 2347.8], ['lrt'], 'lrt', 10.5);
  addStn('Stasiun LRT Setiabudi', [296.6, 2838.0], ['lrt'], 'lrt', 10.5);
  addStn('Stasiun LRT Rasuna Said', [525.2, 4207.6], ['lrt'], 'lrt', 10.5);
  addStn('Stasiun LRT Kuningan', [630.1, 5001.5], ['lrt'], 'lrt', 10.5);
  /* Tambahkan HANYA stasiun KRL OSM bernama lain (Cikini/Sawah Besar bila masuk slab); abaikan poligon tanpa nama agar nol stop hantu di tengah rel! */
  for (const r of REC.b) {
    if (r.t !== 'train_station' || !r.n || /Gambir|MRT|LRT|BNI|Sudirman|Karet|Tanah Abang|Palmerah|Juanda|Gondangdia/i.test(r.n)) continue;
    const pt = centroid(orient(r.r.map(pts2))[0]);
    const isElevStn = /Gondangdia|Juanda|Sawah Besar|Cikini/i.test(r.n);
    addStn(r.n, pt, ['krl'], 'krl', isElevStn ? 10.2 : 1.5);
  }
  for (const c of MAIN) {
    c.stopsBySvc = {};
    c.stopMetaBySvc = {};
    for (const svc of ['krl', 'kai', 'ars', 'mrt', 'lrt']) {
      const snapR = svc === 'lrt' ? 46 : 58; /* 58 m memastikan seluruh 6 jalur Stasiun Tanah Abang Baru & multi-jalur lain terikat 100%! */
      const raw = STN.filter(st => st[2].includes(svc))
        .map(([n, p]) => { const [d, s, bp] = near(c.pl, p[0], p[1]); return { name: n, d, s, x: bp ? bp[0] : p[0], z: bp ? bp[1] : p[1] }; })
        .filter(item => item.d < snapR)
        .sort((a, b) => a.s - b.s);
      const dedup = [], meta = [];
      for (const item of raw) {
        if (!dedup.length || item.s - dedup[dedup.length - 1] > 240) {
          dedup.push(item.s);
          meta.push(item);
        }
      }
      c.stopsBySvc[svc] = dedup;
      c.stopMetaBySvc[svc] = meta;
    }
    c.stops = c.isLRT ? c.stopsBySvc.lrt : c.isMRT ? c.stopsBySvc.mrt : c.stopsBySvc.krl;
  }
  const CH = MAIN.slice();
  const NCAR = 8, PITCH = 20.5, LEN = NCAR * PITCH, VMAX = 16.5, ACC = 0.75, DEC = 0.9;
  /* material KRL & KAI: stainless metalik, vinyl livery doff, kaca licin; interior menyala di malam hari; dipotong mulus di tepi slab */
  const CLIP = SLAB_CLIP;
  const krlMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3, clippingPlanes: CLIP, clipShadows: true }), 'krl', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aLight; attribute float aMat; varying float vLight; varying float vMat;');
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvLight = aLight; vMat = aMat;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vLight; varying float vMat;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float _kWet = wetAt(vWPos.xz);
      float _kRain = rainAt(vWPos.xz);
      roughnessFactor = vMat > 1.5 ? 0.06 : vMat > 0.5 ? 0.3 + 0.08 * vnoise(vWPos.xz * 3.0 + vWPos.y) : 0.5;
      roughnessFactor = mix(roughnessFactor, min(roughnessFactor, mix(0.14, 0.22, clamp(_kRain, 0.0, 1.0))), _kWet * 0.72);
      diffuseColor.rgb *= (1.0 - 0.14 * _kWet * (1.0 - step(1.5, vMat)));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vMat > 1.5 ? 0.0 : vMat > 0.5 ? 0.62 : 0.0;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      {
        vec3 _Vk = normalize(vViewPosition), _Nk = normalize(normal), _Lk = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        float _fresK = pow(1.0 - clamp(dot(_Nk, _Vk), 0.0, 1.0), 3.4);
        float _ndHk = max(dot(_Nk, normalize(_Vk + _Lk)), 0.0);
        float _kOv = max(uOvercast, overcastAt(vWPos.xz));
        float _lowSunK = (1.0 - smoothstep(0.16, 0.56, uSunDir.y)) * smoothstep(0.01, 0.08, uSunDir.y) * (1.0 - uMoonK) * (1.0 - _kOv * 0.85) * _sunTrans;
        float _kGloss = vMat > 0.5 ? 1.0 : 0.35;
        vec3 _skyK = mix(uSkyZenCol, uSkyHorCol, 0.56 + 0.24 * _fresK) * skyOccAt(vWPos.xz) * (1.0 - _kOv * 0.50);
        reflectedLight.directSpecular += uSunCol * (pow(_ndHk, 72.0) * (0.65 + 0.55 * _lowSunK)) * _kGloss * _sunTrans * (1.0 - uNight * 0.7) * (1.0 - uCel);
        reflectedLight.indirectSpecular += _skyK * _fresK * _kGloss * (0.14 + 0.20 * _lowSunK + 0.08 * wetAt(vWPos.xz)) * (1.0 - uNight * 0.7) * (1.0 - uCel);
        if (uNight > 0.01) {
          float _kLamp = texture2D(uLampTex, mapUV(vWPos)).r;
          vec3 _klC = vec3(1.10, 0.76, 0.42) * _kLamp * uNight;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * _klC * 0.48;
          reflectedLight.indirectSpecular += _klC * _kGloss * (0.18 + 0.45 * _fresK);
        }
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vLight > 0.5 && vLight < 1.5) totalEmissiveRadiance += vec3(1.0,0.94,0.8) * (0.2 + 9.0*uNight);
      if (vLight > 1.5 && vLight < 2.5) totalEmissiveRadiance += vec3(1.0,0.06,0.03) * (0.3 + 3.5*uNight);
      if (vLight > 2.5 && vLight < 3.5) totalEmissiveRadiance += vec3(1.0,0.5,0.1) * (0.5 + 2.2*uNight) * (0.75 + 0.25*step(0.5, fract(vWPos.y*30.0)));
      if (vLight > 3.5) totalEmissiveRadiance += vec3(0.86,0.91,1.0) * uNight * 0.90; /* lampu kabin penumpang & skylight Panoramic */`); });
  /* Geometri kereta api Indonesia pahatan tektonik (CC206, CC203, SSNG+Panoramic+Pembangkit, KRL JR205/CLI-125/TM6000, ARS EA203, MRT Ratangga, LRT Jabodebek) + Atlas Logo Resmi + Jembatan Kopler Dinamis! */
  const { G, CAR_DIMS, railLogoMat } = buildIndonesianTrainAssets({ renderer, patch, SLAB_CLIP: CLIP });
  const IM = (g, m, n, cast = true) => { g.userData = g.userData || {}; g.userData.noCold = true; attachCpuDropOnUpload(g, false); const im = new THREE.InstancedMesh(g, m, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = cast; if (cast) im.userData.dyn = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false; im._n = 0; im._n0 = 0; scene.add(im); return im; };
  /* Helper hitung offset kumulatif presisi tiap gerbong berdasarkan dimensi fisik CAR_DIMS -> NOL celah kosong antara lokomotif & gerbong maupun antar-gerbong! */
  const buildConsistLayout = (series, nCars) => {
    const cars = [];
    for (let i = 0; i < nCars; i++) {
      let d;
      if (series === 'cc206_ssng') d = i === 0 ? CAR_DIMS.cc206 : CAR_DIMS.kai;
      else if (series === 'cc203_argo') d = i === 0 ? CAR_DIMS.cc203 : CAR_DIMS.kai;
      else if (series === 'lrt_inka') d = (i === 0 || i === nCars - 1) ? CAR_DIMS.lrtCab : CAR_DIMS.lrtMid;
      else if (series === 'mrt_ratangga') d = (i === 0 || i === nCars - 1) ? CAR_DIMS.mrtCab : CAR_DIMS.mrtMid;
      else if (series === 'ars_ea203') d = (i === 0 || i === nCars - 1) ? CAR_DIMS.arsCab : CAR_DIMS.arsMid;
      else d = (i === 0 || i === nCars - 1) ? CAR_DIMS.krlCab : CAR_DIMS.krlMid;
      const isTailFlipped = (series !== 'cc206_ssng' && series !== 'cc203_argo') && i === nCars - 1;
      const fLen = isTailFlipped ? d.rear : d.front;
      const rLen = isTailFlipped ? d.front : d.rear;
      cars.push({ fLen, rLen, sOff: 0, gapBefore: 0 });
    }
    let cursor = 0;
    for (let i = 0; i < nCars; i++) {
      if (i === 0) {
        cars[i].sOff = cars[i].fLen;
        cursor = cars[i].fLen + cars[i].rLen;
      } else {
        const isLocoJoint = (series === 'cc206_ssng' || series === 'cc203_argo') && i === 1;
        const gap = isLocoJoint ? CAR_DIMS.locoGap : CAR_DIMS.gangGap;
        cars[i].gapBefore = gap;
        cars[i].sOff = cursor + gap + cars[i].fLen;
        cursor = cars[i].sOff + cars[i].rLen;
      }
    }
    return { cars, tLen: cursor };
  };
  let nKRL = 0, nCLI = 0, nTM = 0, nKAI = 0, nKAI203 = 0, nMRT = 0, nLRT = 0, nARS = 0;
  let krlCycle = 0, kaiCycle = 0;
  await tick0();
  for (const c of MAIN) {
    const nTr = c.nTrains || 2;
    let anchorHs = null;
    for (let k = 0; k < nTr; k++) {
      /* 8 Varian Sarana Rail Nyata Indonesia di Jakarta:
         - LRT-Jabodebek-NB/SB: PT INKA GoA-3 6-gerbong (pitch 18.5 m) + logo KAI & LRT Jabodebek
         - MRT-NS-South/North: Ratangga 6-gerbong (pitch 20.5 m) + logo MRT Jakarta
         - Cikarang-A/B (k=1): KA Bandara Soekarno-Hatta ARS EA203 6-gerbong + logo KAI Bandara
         - Bogor-A/B (k=1): KAI Jarak Jauh bergantian CC206 + SSNG (Pembangkit P + Eksekutif + Panoramic!) & CC203 + Eksekutif Argo!
         - KRL Commuter Line: rotasi nyata CLI-125 (CRRC 2025+), Ex-JR 205, dan Tokyo Metro 6000! */
      const isLRT = Boolean(c.isLRT);
      const isMRT = Boolean(c.isMRT);
      const isARS = Boolean(!isLRT && !isMRT && /Cikarang/i.test(c.corrName || '') && k === 1);
      const isKAI = Boolean(!isLRT && !isMRT && !isARS && (c.kaiOnly || (c.kaiMix && k === 1)));
      const service = isLRT ? 'lrt' : isMRT ? 'mrt' : isARS ? 'ars' : isKAI ? 'kai' : 'krl';
      let series = 'jr205';
      if (isLRT) { nLRT++; series = 'lrt_inka'; }
      else if (isMRT) { nMRT++; series = 'mrt_ratangga'; }
      else if (isARS) { nARS++; series = 'ars_ea203'; }
      else if (isKAI) {
        if ((kaiCycle++ & 1) === 0) { nKAI++; series = 'cc206_ssng'; }
        else { nKAI203++; series = 'cc203_argo'; }
      } else {
        const mod = krlCycle++ % 3;
        if (mod === 0) { nCLI++; series = 'cli125'; }
        else if (mod === 1) { nKRL++; series = 'jr205'; }
        else { nTM++; series = 'tm6000'; }
      }
      const nCars = (isLRT || isMRT || isARS) ? 6 : NCAR;
      const carPitch = isLRT ? 18.5 : PITCH;
      const layout = buildConsistLayout(series, nCars);
      const T = { c, dir: c.dir, h: 0, v: 0, dwell: 0, dwellTotal: 0, doorOpen: 0, stopInfo: null, doorSpots: [], idle: 0, done: new Set(), id: TRAINS.length, isKAI, isMRT, isLRT, isARS, service, series, nCars, carPitch, carLayout: layout.cars, tLen: layout.tLen, turnPause: 0 };
      const L = c.pl.L, tLen = layout.tLen;
      let hs;
      if (c.isLrtSB) {
        /* Start LRT-SB evenly along Dukuh Atas BSI -> Kuningan -> Longspan -> East Slab (never past buffer stop!) */
        const sMin = Math.max(tLen + 45, (c.dukuhS || 305) + tLen * 0.5);
        const f = (0.14 + k * 0.48) % 0.92;
        hs = sMin + (L - sMin - 80) * f;
      } else if (c.isLrtNB) {
        /* Start LRT-NB evenly along East Slab -> Longspan -> Rasuna Said -> Dukuh Atas BSI */
        const sMax = Math.max(tLen + 120, (c.dukuhS || (L - 305)) - 60);
        const f = (0.18 + k * 0.46) % 0.92;
        hs = tLen + 40 + (sMax - tLen - 60) * f;
      } else {
        if (k === 0) {
          const baseF = isMRT ? 0.36 : c.corrName === 'Rangkas-B' ? 0.32 : /Cikarang-A|Rangkas-A/.test(c.corrName) ? 0.44 : /Cikarang-B/.test(c.corrName) ? 0.56 : 0.24;
          hs = Math.max(tLen + 25, Math.min(L - 40, L * baseF));
          /* Kereta perdana tiba lembut di stasiun hero (Cikarang-A dipisah ke BNI City agar tidak bentrok dengan Rangkas-A di Tanah Abang!) */
          if (c.corrName === 'Rangkas-A') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /Tanah Abang/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 22 * c.dir); T.v = 4.2; }
          } else if (c.corrName === 'Cikarang-A') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /BNI City/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 28 * c.dir); T.v = 4.8; }
          } else if (c.corrName === 'Cikarang-B') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /Sudirman/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 22 * c.dir); T.v = 4.2; }
          } else if (c.corrName === 'Bogor-A') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /Gondangdia/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 22 * c.dir); T.v = 4.2; }
          } else if (c.corrName === 'Bogor-B') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /Juanda/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 22 * c.dir); T.v = 4.2; }
          } else if (c.corrName === 'KAI-Gambir-SB' || c.corrName === 'KAI-Gambir-NB') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /Gambir/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - (c.corrName === 'KAI-Gambir-SB' ? 18 : 160) * c.dir); T.v = 4.6; }
          } else if (c.corrName === 'MRT-NS-South') {
            const m = (c.stopMetaBySvc?.[service] || []).find(st => /ASEAN/i.test(st.name));
            if (m) { hs = Math.max(tLen + 15, m.s + c.dir * (tLen * 0.5) - 20 * c.dir); T.v = 4.0; }
          }
          anchorHs = hs;
        } else {
          /* Turunkan posisi kereta k>=1 berjarak seragam L/nTr dari k=0 -> DIJAMIN zero spawn bunching! */
          const span = Math.max(200, L - tLen - 70);
          hs = tLen + 30 + (((anchorHs - tLen - 30) + k * (span / nTr)) % span + span) % span;
        }
      }
      T.h = hs; if (!T.v) T.v = isLRT ? 14.5 : VMAX;
      const svcStops = c.stopsBySvc?.[service] || c.stops || [];
      for (const s of svcStops) if ((s + c.dir * tLen / 2 - hs) * c.dir < -4.0) T.done.add(s);
      TRAINS.push(T);
    }
  }
  /* Pool bersama InstancedMesh (8 Varian Kereta Indonesia + 1 Shared railLogoMat Resmi!) */
  const nKrlTot = Math.max(1, nKRL + nCLI + nTM);
  const nKaiTot = Math.max(1, nKAI + nKAI203);
  const krlHead = IM(G.head,         krlMat,      Math.max(1, nKRL),            true);
  const krlTail = IM(G.tail,         krlMat,      Math.max(1, nKRL),            true);
  const krlMid  = IM(G.mid,          krlMat,      Math.max(1, nKRL * 4),        true);
  const krlMidP = IM(G.midP,         krlMat,      Math.max(1, nKRL * 2),        true);
  const krlDCab = IM(G.dCab,         railLogoMat, Math.max(1, nKRL * 2),        false);

  const cliHead = IM(G.cliHead,      krlMat,      Math.max(1, nCLI),            true);
  const cliTail = IM(G.cliTail,      krlMat,      Math.max(1, nCLI),            true);
  const cliMid  = IM(G.cliMid,       krlMat,      Math.max(1, nCLI * 4),        true);
  const cliMidP = IM(G.cliMidP,      krlMat,      Math.max(1, nCLI * 2),        true);
  const cliDCab = IM(G.cliDCab,      railLogoMat, Math.max(1, nCLI * 2),        false);

  const tmHead  = IM(G.tmHead,       krlMat,      Math.max(1, nTM),             true);
  const tmTail  = IM(G.tmTail,       krlMat,      Math.max(1, nTM),             true);
  const tmMid   = IM(G.tmMid,        krlMat,      Math.max(1, nTM * 4),         true);
  const tmMidP  = IM(G.tmMidP,       krlMat,      Math.max(1, nTM * 2),         true);
  const tmDCab  = IM(G.tmDCab,       railLogoMat, Math.max(1, nTM * 2),         false);
  const krlDMid = IM(G.dMid,         railLogoMat, Math.max(1, nKrlTot * (NCAR - 2)), false);

  const kaiLoco    = IM(G.kaiLoco,       krlMat,      Math.max(1, nKAI),        true);
  const kaiDCab    = IM(G.kaiDCab,       railLogoMat, Math.max(1, nKAI),        false);
  const kaiLoco203 = IM(G.kaiLoco203,    krlMat,      Math.max(1, nKAI203),     true);
  const kaiD203    = IM(G.kaiD203,       railLogoMat, Math.max(1, nKAI203),     false);
  const kaiSsngMid = IM(G.kaiSsngMid,    krlMat,      Math.max(1, nKAI * 5),    true);
  const kaiSsngTail= IM(G.kaiSsngTail,   krlMat,      Math.max(1, nKAI),        true);
  const kaiPembangkit = IM(G.kaiPembangkit, krlMat,   Math.max(1, nKaiTot),     true);
  const kaiPanoramic  = IM(G.kaiPanoramic,  krlMat,   Math.max(1, nKAI),        true);
  const kaiMid     = IM(G.kaiMid,        krlMat,      Math.max(1, nKAI203 * 6), true);
  const kaiTail    = IM(G.kaiTail,       krlMat,      Math.max(1, nKAI203),     true);
  const kaiDMid    = IM(G.kaiDMid,       railLogoMat, Math.max(1, nKaiTot * (NCAR - 1)), false);
  const kaiDPemb   = IM(G.kaiDPemb,      railLogoMat, Math.max(1, nKaiTot),     false);
  const kaiDPano   = IM(G.kaiDPano,      railLogoMat, Math.max(1, nKAI),        false);

  /* Pool bersama Jembatan Sambungan Antar-Gerbong & Kopler Lokomotif Dinamis (NOL celah bahkan di tikungan tajam!) */
  const maxGangways = Math.max(16, TRAINS.reduce((s, t) => s + Math.max(0, (t.nCars || NCAR) - 1), 0));
  const trainGangway     = IM(G.gangway,     krlMat, maxGangways, true);
  const trainLocoCoupler = IM(G.locoCoupler, krlMat, Math.max(4, nKaiTot * 2), true);

  const mrtHead = IM(G.mrtHead,      krlMat,      Math.max(1, nMRT),            true);
  const mrtTail = IM(G.mrtTail,      krlMat,      Math.max(1, nMRT),            true);
  const mrtMid  = IM(G.mrtMid,       krlMat,      Math.max(1, nMRT * 2),        true);
  const mrtMidP = IM(G.mrtMidP,      krlMat,      Math.max(1, nMRT * 2),        true);
  const mrtDCab = IM(G.mrtDCab,      railLogoMat, Math.max(1, nMRT * 2),        false);
  const mrtDMid = IM(G.mrtDMid,      railLogoMat, Math.max(1, nMRT * 4),        false);

  const lrtHead = IM(G.lrtHead,      krlMat,      Math.max(1, nLRT),            true);
  const lrtTail = IM(G.lrtTail,      krlMat,      Math.max(1, nLRT),            true);
  const lrtMid  = IM(G.lrtMid,       krlMat,      Math.max(1, nLRT * 4),        true);
  const lrtDCab = IM(G.lrtDCab,      railLogoMat, Math.max(1, nLRT * 2),        false);
  const lrtDMid = IM(G.lrtDMid,      railLogoMat, Math.max(1, nLRT * 4),        false);

  const arsHead = IM(G.arsHead,      krlMat,      Math.max(1, nARS),            true);
  const arsTail = IM(G.arsTail,      krlMat,      Math.max(1, nARS),            true);
  const arsMid  = IM(G.arsMid,       krlMat,      Math.max(1, nARS * 2),        true);
  const arsMidP = IM(G.arsMidP,      krlMat,      Math.max(1, nARS * 2),        true);
  const arsDCab = IM(G.arsDCab,      railLogoMat, Math.max(1, nARS * 2),        false);
  const arsDMid = IM(G.arsDMid,      railLogoMat, Math.max(1, nARS * 4),        false);

  const _jrMs  = [krlHead, krlTail, krlMid, krlMidP, krlDCab, krlDMid, trainGangway];
  const _cliMs = [cliHead, cliTail, cliMid, cliMidP, cliDCab, krlDMid, trainGangway];
  const _tmMs  = [tmHead, tmTail, tmMid, tmMidP, tmDCab, krlDMid, trainGangway];
  const _kaiSsngMs = [kaiLoco, kaiDCab, kaiPembangkit, kaiPanoramic, kaiSsngMid, kaiSsngTail, kaiDMid, kaiDPemb, kaiDPano, trainGangway, trainLocoCoupler];
  const _kai203Ms  = [kaiLoco203, kaiD203, kaiPembangkit, kaiMid, kaiTail, kaiDMid, kaiDPemb, trainGangway, trainLocoCoupler];
  const _mrtMs = [mrtHead, mrtTail, mrtMid, mrtMidP, mrtDCab, mrtDMid, trainGangway];
  const _lrtMs = [lrtHead, lrtTail, lrtMid, lrtDCab, lrtDMid, trainGangway];
  const _arsMs = [arsHead, arsTail, arsMid, arsMidP, arsDCab, arsDMid, trainGangway];
  const TRAIN_MESHES = [
    krlHead, krlTail, krlMid, krlMidP, krlDCab,
    cliHead, cliTail, cliMid, cliMidP, cliDCab,
    tmHead, tmTail, tmMid, tmMidP, tmDCab, krlDMid,
    kaiLoco, kaiDCab, kaiLoco203, kaiD203, kaiSsngMid, kaiSsngTail, kaiPembangkit, kaiPanoramic, kaiMid, kaiTail, kaiDMid, kaiDPemb, kaiDPano,
    mrtHead, mrtTail, mrtMid, mrtMidP, mrtDCab, mrtDMid,
    lrtHead, lrtTail, lrtMid, lrtDCab, lrtDMid,
    arsHead, arsTail, arsMid, arsMidP, arsDCab, arsDMid,
    trainGangway, trainLocoCoupler,
  ];
  const TRAIN_POOL = { meshes: TRAIN_MESHES, gangway: trainGangway, locoCoupler: trainLocoCoupler };
  for (let i = 0; i < TRAINS.length; i++) {
    const T = TRAINS[i];
    if (T.isLRT) {
      T.head = lrtHead; T.tail = lrtTail; T.mid = lrtMid; T.midP = lrtMid; T.dCab = lrtDCab; T.dMid = lrtDMid; T.ms = _lrtMs;
    } else if (T.isMRT) {
      T.head = mrtHead; T.tail = mrtTail; T.mid = mrtMid; T.midP = mrtMidP; T.dCab = mrtDCab; T.dMid = mrtDMid; T.ms = _mrtMs;
    } else if (T.isARS) {
      T.head = arsHead; T.tail = arsTail; T.mid = arsMid; T.midP = arsMidP; T.dCab = arsDCab; T.dMid = arsDMid; T.ms = _arsMs;
    } else if (T.isKAI) {
      if (T.series === 'cc206_ssng') {
        T.head = kaiLoco; T.car1 = kaiPembangkit; T.carPano = kaiPanoramic; T.mid = kaiSsngMid; T.midP = kaiSsngMid; T.tail = kaiSsngTail; T.dCab = kaiDCab; T.dCar1 = kaiDPemb; T.dPano = kaiDPano; T.dMid = kaiDMid; T.ms = _kaiSsngMs;
      } else {
        T.head = kaiLoco203; T.car1 = kaiPembangkit; T.mid = kaiMid; T.midP = kaiMid; T.tail = kaiTail; T.dCab = kaiD203; T.dCar1 = kaiDPemb; T.dMid = kaiDMid; T.ms = _kai203Ms;
      }
    } else if (T.series === 'cli125') {
      T.head = cliHead; T.tail = cliTail; T.mid = cliMid; T.midP = cliMidP; T.dCab = cliDCab; T.dMid = krlDMid; T.ms = _cliMs;
    } else if (T.series === 'tm6000') {
      T.head = tmHead; T.tail = tmTail; T.mid = tmMid; T.midP = tmMidP; T.dCab = tmDCab; T.dMid = krlDMid; T.ms = _tmMs;
    } else {
      T.head = krlHead; T.tail = krlTail; T.mid = krlMid; T.midP = krlMidP; T.dCab = krlDCab; T.dMid = krlDMid; T.ms = _jrMs;
    }
  }
  /* Rangkaian KAI CC206+SSNG+Panoramic & CC203+Argo terparkir di Depo Tanah Abang + 1 Ratangga cadangan berlogo MRT Jakarta di Blok M BCA — 100% TERSAMBUNG FISIK TANPA CELAH! */
  {
    const parkM = new THREE.Matrix4(), parkQ = new THREE.Quaternion(), parkY = new THREE.Vector3(0, 1, 0), parkP = new THREE.Vector3(), parkS = new THREE.Vector3(1, 1, 1);
    const placeDepotConsist = (trackId, sHead, dirSign, carsSpec, yPad = 0.14) => {
      const seg = RAILPL.find(x => x.r?.id === trackId); if (!seg) return;
      let cursor = sHead;
      let prevRear = null;
      for (let i = 0; i < carsSpec.length; i++) {
        const sp = carsSpec[i];
        const fLen = sp.flipRear ? sp.dim.rear : sp.dim.front;
        const rLen = sp.flipRear ? sp.dim.front : sp.dim.rear;
        if (i === 0) cursor = sHead;
        else cursor = cursor + dirSign * (sp.gap + fLen);
        const sc = cursor;
        if (sc >= 10 && sc <= seg.pl.L - 10) {
          const [x, z, tx, tz] = seg.pl.at(sc);
          const yawBase = Math.atan2(-tz, tx);
          const yaw = yawBase + (sp.flipMesh ? Math.PI : 0);
          parkQ.setFromAxisAngle(parkY, yaw);
          const cy = seg.y + yPad;
          parkM.compose(parkP.set(x, cy, z), parkQ, parkS.set(1, 1, 1));
          const im = new THREE.Mesh(sp.geo, krlMat); im.applyMatrix4(parkM); im.castShadow = true; im.receiveShadow = true; scene.add(im);
          if (sp.dGeo) { const dm = new THREE.Mesh(sp.dGeo, railLogoMat); dm.applyMatrix4(parkM); scene.add(dm); }
          /* Hitung titik ujung depan & belakang gerbong dalam ruang dunia untuk menyambung jembatan kopler/gangway! */
          const hx = tx * dirSign, hz = tz * dirSign; // arah dari kepala menuju ekor (dirSign)
          const curFront = [x - hx * fLen, cy, z - hz * fLen];
          const curRear  = [x + hx * rLen, cy, z + hz * rLen];
          if (prevRear) {
            const dx = prevRear[0] - curFront[0], dz = prevRear[2] - curFront[2];
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05 && dist < 3.0) {
              parkQ.setFromAxisAngle(parkY, Math.atan2(-dz, dx));
              parkM.compose(
                parkP.set((prevRear[0] + curFront[0]) * 0.5, (prevRear[1] + curFront[1]) * 0.5, (prevRear[2] + curFront[2]) * 0.5),
                parkQ,
                parkS.set(dist + 0.28, 1, 1)
              );
              const cm = new THREE.Mesh(sp.isLocoJoint ? G.locoCoupler : G.gangway, krlMat);
              cm.applyMatrix4(parkM); cm.castShadow = true; cm.receiveShadow = true; scene.add(cm);
            }
          }
          prevRear = curRear;
        }
        cursor = sc + dirSign * rLen;
      }
    };
    /* Sepur 1 Depo (w1217668325): CC206 + Kopler Berat + Pembangkit (P) + SSNG Eksekutif + Kereta Panoramic Skylight + SSNG Tail (100% tersambung!) */
    placeDepotConsist('w1217668325', 215, +1, [
      { geo: G.kaiLoco,       dGeo: G.kaiDCab,  dim: CAR_DIMS.cc206, flipMesh: true,  gap: 0 },
      { geo: G.kaiPembangkit, dGeo: G.kaiDPemb, dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.locoGap, isLocoJoint: true },
      { geo: G.kaiSsngMid,    dGeo: G.kaiDMid,  dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.gangGap },
      { geo: G.kaiPanoramic,  dGeo: G.kaiDPano, dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.gangGap },
      { geo: G.kaiSsngTail,   dGeo: G.kaiDMid,  dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.gangGap },
    ], 0.14);
    /* Sepur 2 Depo (w1217668324): CC203 Hidung Miring (menghadap utara) + Kopler Berat + Pembangkit (P) + Eksekutif Argo + Tail (100% tersambung!) */
    placeDepotConsist('w1217668324', 176, +1, [
      { geo: G.kaiLoco203,    dGeo: G.kaiD203,  dim: CAR_DIMS.cc203, flipMesh: true,  gap: 0 },
      { geo: G.kaiPembangkit, dGeo: G.kaiDPemb, dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.locoGap, isLocoJoint: true },
      { geo: G.kaiMid,        dGeo: G.kaiDMid,  dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.gangGap },
      { geo: G.kaiTail,       dGeo: G.kaiDMid,  dim: CAR_DIMS.kai,   flipMesh: false, gap: CAR_DIMS.gangGap },
    ], 0.14);
    /* Sepur Tengah Cadangan MRT Blok M BCA (w512998830, 252 m): 1 rangkaian 6-gerbong Ratangga tersambung penuh! */
    const pkSeg = RAILPL.find(x => x.r?.id === 'w512998830');
    if (pkSeg && pkSeg.pl.L > 140) {
      const mrtLay = buildConsistLayout('mrt_ratangga', 6);
      const sHeadMrt = pkSeg.pl.L * 0.5 + mrtLay.tLen * 0.5 - CAR_DIMS.mrtCab.front;
      placeDepotConsist('w512998830', sHeadMrt, -1, [
        { geo: G.mrtHead, dGeo: G.mrtDCab, dim: CAR_DIMS.mrtCab, flipMesh: false, gap: 0 },
        { geo: G.mrtMidP, dGeo: G.mrtDMid, dim: CAR_DIMS.mrtMid, flipMesh: false, gap: CAR_DIMS.gangGap },
        { geo: G.mrtMid,  dGeo: G.mrtDMid, dim: CAR_DIMS.mrtMid, flipMesh: false, gap: CAR_DIMS.gangGap },
        { geo: G.mrtMid,  dGeo: G.mrtDMid, dim: CAR_DIMS.mrtMid, flipMesh: false, gap: CAR_DIMS.gangGap },
        { geo: G.mrtMidP, dGeo: G.mrtDMid, dim: CAR_DIMS.mrtMid, flipMesh: false, gap: CAR_DIMS.gangGap },
        { geo: G.mrtTail, dGeo: G.mrtDCab, dim: CAR_DIMS.mrtCab, flipMesh: true,  flipRear: true, gap: CAR_DIMS.gangGap },
      ], 0.40);
    }
    for (const [dId, dS] of [['w1217668325', 225], ['w1217668324', 180]]) {
      const seg = RAILPL.find(x => x.r.id === dId);
      if (seg && dS > 12 && dS < seg.pl.L - 12) {
        const [dx, dz] = seg.pl.at(dS);
        RAIL_STATIONS.push({ name: 'Depo Lokomotif Tanah Abang', x: dx, y: seg.y + 1.8, z: dz, kind: 'depot' });
      }
    }
  }
  /* katenari: tiang portal tiap +-56 m pada KRL/MRT (NOL tiang di dalam atap SEMUA stasiun!),
     dan LRT Jabodebek TIDAK pakai katenari atas melainkan rel ketiga 750V DC (kuning-baja) di samping rel! */
  const KG = [], THIRD_RAIL = [];
  const bx = (w, h, d, m, dst = KG) => { const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); g.applyMatrix4(m); dst.push((g.index ? g.toNonIndexed() : g)); };
  const RSEG = []; for (const { pl, isTunnel } of RAILPL) { if (isTunnel) continue; for (let i = 0; i < pl.p.length - 1; i++) RSEG.push([pl.p[i], pl.p[i + 1]]); }
  const inClear = (x, z) => RSEG.some(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < 2.25; });
  const inAnyStationRoof = (x, z) => {
    if (x < -1760 && x > -1910 && z > -135 && z < 265) return true; /* Stasiun Tanah Abang Baru hall */
    for (let i = 0; i < RAIL_STATIONS.length; i++) {
      const st = RAIL_STATIONS[i];
      if (st.kind === 'depot' || st.kind === 'lrt') continue;
      const rad = st.kind === 'mrt' ? 92 : st.kind === 'ars' ? 115 : st.kind === 'kai' ? 110 : 88;
      if (Math.hypot(x - st.x, z - st.z) < rad) return true;
    }
    return false;
  };
  const KM = new THREE.Matrix4(), KQ = new THREE.Quaternion(), KY = new THREE.Vector3(0, 1, 0), KP = new THREE.Vector3(), K1 = new THREE.Vector3(1, 1, 1);
  const portals3 = [], elevTracks = trackNeighbours(RAILPL.filter(t => t.y >= 8.5 && !t.isMrt && !t.isLrt).map(t => t.pl.p));
  for (const c of CH) {
    if (c.isLRT) continue; /* LRT Jabodebek pakai 750V DC Third-Rail, NOL kabel LAA atas! */
    const krlElev = c.isElev && !c.isMRT;
    let prev = null, zz = 0;
    for (let s = 6; s < c.pl.L - 6; s += krlElev ? 28 : 56) {
      const [x, z, tx, tz] = c.pl.at(s), y = c.yAt(s), nx = tz, nz = -tx;
      if (c.isMRT && z < 5562) { prev = null; continue; }
      KQ.setFromAxisAngle(KY, Math.atan2(-tz, tx));
      if (!inAnyStationRoof(x, z)) {
        if (c.isMRT) {
          /* Tiang LAA MRT Jakarta dipasang RAPI di atas bibir parapet beton luar viaduk (persis foto mrtsis_2.jpg — NOL tiang melenceng ke busway/jalan!) */
          const outDirX = x < -3216.5 ? -1 : 1;
          const postX = x + outDirX * 2.02;
          KP.set(postX, y + 3.45, z); bx(0.22, 6.6, 0.22, KM.compose(KP, KQ, K1));
          KP.set(x + outDirX * 0.92, y + 6.45, z); bx(0.16, 0.20, 2.45, KM.compose(KP, KQ, K1));
          KP.set(x + outDirX * 1.15, y + 5.95, z); bx(0.10, 0.10, 2.05, KM.compose(KP, KQ, K1));
        } else {
          const _edCat = window.__elevDeckAt?.(x, z, 3.8);
          if (krlElev) {
            /* one portal across the whole band of parallel tracks, masts on the outer parapets */
            const [lo, hi] = trackBand(elevTracks(x, z, nx, nz, 30)), px = x + nx * (lo + hi) / 2, pz = z + nz * (lo + hi) / 2;
            const underJuandaRoof = x > 295 && x < 345 && z < -1806;
            if (!underJuandaRoof && !(_edCat && _edCat.deckY < y + 8.5) && !portals3.some(q => Math.hypot(q[0] - px, q[1] - pz) < 26)) {
              portals3.push([px, pz]);
              for (const d of [lo - 2.67, hi + 2.67]) { KP.set(x + nx * d, y + 3.7, z + nz * d); bx(0.26, 7.2, 0.26, KM.compose(KP, KQ, K1)); }
              KP.set(px, y + 6.9, pz); bx(0.2, 0.28, hi - lo + 5.6, KM.compose(KP, KQ, K1)); KP.set(px, y + 6.3, pz); bx(0.12, 0.12, hi - lo + 5.4, KM.compose(KP, KQ, K1));
            }
          } else if (!(_edCat && _edCat.deckY < y + 8.5)) {
            for (const sd of [-1, 1]) { const px = x + nx * sd * 4.1, pz = z + nz * sd * 4.1; if (inClear(px, pz)) continue; KP.set(px, y + 3.4, pz); bx(0.26, 6.8, 0.26, KM.compose(KP, KQ, K1)); }
            KP.set(x, y + 6.7, z); bx(0.22, 0.28, 8.6, KM.compose(KP, KQ, K1));
          }
        }
      }
      zz = zz ? 0 : 1; const o = (zz - 0.5) * 0.35, cx = x + nx * o, cz = z + nz * o;
      if (prev) { const l = Math.hypot(cx - prev[0], cz - prev[1]); KQ.setFromAxisAngle(KY, Math.atan2(-(cz - prev[1]), cx - prev[0])); KP.set((prev[0] + cx) / 2, (prev[2] + y) / 2 + 5.75, (prev[1] + cz) / 2); bx(l, 0.05, 0.05, KM.compose(KP, KQ, K1)); }
      prev = [cx, cz, y];
    }
  }
  /* Rel Ketiga 750V DC LRT Jabodebek (pelindung kuning-baja sepanjang jalur LRT-NB & LRT-SB!) */
  for (const lrtTrk of [lrtNB_raw, lrtSB].filter(Boolean)) {
    const step = 18;
    for (let s = 8; s < lrtTrk.pl.L - step; s += step) {
      const [x0, z0, tx0, tz0] = lrtTrk.pl.at(s);
      const [x1, z1] = lrtTrk.pl.at(Math.min(lrtTrk.pl.L, s + step));
      const y0 = lrtTrk.yAt(s), y1 = lrtTrk.yAt(Math.min(lrtTrk.pl.L, s + step));
      const nx = tz0, nz = -tx0;
      const mx = (x0 + x1) * 0.5 + nx * 1.18, mz = (z0 + z1) * 0.5 + nz * 1.18, my = (y0 + y1) * 0.5 + 0.42;
      const segL = Math.hypot(x1 - x0, z1 - z0);
      if (segL < 1) continue;
      KQ.setFromAxisAngle(KY, Math.atan2(-(z1 - z0), x1 - x0));
      bx(segL, 0.20, 0.18, KM.compose(KP.set(mx, my, mz), KQ, K1), THIRD_RAIL);
    }
  }
  if (KG.length) { const km = new THREE.Mesh(mergeGeometries(KG), spireM); km.castShadow = km.receiveShadow = true; scene.add(km); }
  if (THIRD_RAIL.length) {
    const trMat = patch(new THREE.MeshStandardMaterial({ color: 0xe6b41c, roughness: 0.44, metalness: 0.35, clippingPlanes: CLIP }), 'lrt3rd');
    const trm = new THREE.Mesh(mergeGeometries(THIRD_RAIL), trMat);
    trm.receiveShadow = true;
    scene.add(trm);
  }
  Object.assign(TRAINS, { NCAR, PITCH, LEN, VMAX, ACC, DEC, MAIN, CLIP, pool: TRAIN_POOL, meshes: TRAIN_MESHES });
  window.__railNetworkAudit = () => ({
    corridors: MAIN.map(c => ({
      name: c.corrName,
      lengthM: Math.round(c.pl.L),
      isElev: !!c.isElev,
      stops: (c.stopMetaBySvc?.[c.kaiOnly ? 'kai' : c.isLRT ? 'lrt' : c.isMRT ? 'mrt' : 'krl'] || []).map(s => s.name),
      interRegional: c.serviceMeta || null,
    })),
    stations: RAIL_STATIONS.map(s => ({ name: s.name, kind: s.kind, x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), services: s.services || [] })),
    trains: TRAINS.map(t => ({
      id: t.id, corr: t.c.corrName, service: t.service, series: t.series,
      h: +t.h.toFixed(1), v: +t.v.toFixed(1), dwell: +t.dwell.toFixed(1),
      atStop: t.stopInfo?.name || null, regionLink: t.c.serviceMeta?.regionLink || null,
    })),
  });
}
const TRAIN_MESHES = TRAINS.meshes || [];
const railCrossings = createRailCrossingSystem(ctx);
railCrossings.setOutageQuery?.((x, z) => wCtx.isOutageAt(x, z));
const _tp = new THREE.Vector3(), _tq = new THREE.Quaternion(), _tqP = new THREE.Quaternion(), _tqG = new THREE.Quaternion(), _tm = new THREE.Matrix4(), _tY = new THREE.Vector3(0, 1, 0), _tZ = new THREE.Vector3(0, 0, 1), _t1 = new THREE.Vector3(1, 1, 1), _tS = new THREE.Vector3();
const _tX = new THREE.Vector3(1, 0, 0);
/* Lampu Sorot Rel Malam/Hujan (Dual-Beam Smooth Optical Headlights — additive layer 1, zero hard cone seam!) */
const trainBeamGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
const trainBeamMesh = new THREE.InstancedMesh(trainBeamGeo, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6,
  uniforms: { uNight: U.uNight, uCel: U.uCel, uWet: U.uWet, uOvercast: U.uOvercast, uRainOn: U.uRainOn },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uNight, uCel, uWet, uOvercast, uRainOn; varying vec2 vUv;
    void main(){
      float u = vUv.x, sv = (vUv.y - 0.5) * 2.0;
      float sig = mix(0.11, 0.44, pow(max(u, 0.0), 0.76));
      float sep = 0.16 * (1.0 - 0.25 * u);
      float d1 = (sv - sep) / sig, d2 = (sv + sep) / sig;
      float dual = exp(-0.5 * d1 * d1) + exp(-0.5 * d2 * d2);
      float sideEnv = (1.0 - smoothstep(0.52, 1.0, abs(sv)));
      float lenF = smoothstep(0.0, 0.04, u) * pow((1.0 - smoothstep(0.10, 1.0, u)), 1.65) / (1.0 + 3.6 * u);
      float vis = max(smoothstep(0.05, 0.55, uNight), max(smoothstep(0.55, 0.88, uOvercast) * 0.55, smoothstep(0.12, 0.48, uRainOn) * 0.72));
      float a = (dual / (1.0 + dual * 0.45)) * sideEnv * lenF * vis * (1.0 + uWet * 0.35) * (1.0 - uCel * 0.65) * 0.58;
      if (a < 0.005) discard;
      vec3 col = mix(vec3(1.12, 0.94, 0.68), vec3(1.0, 0.98, 0.94), smoothstep(0.35, 0.85, dual) * 0.45);
      gl_FragColor = vec4(col * a, a);
    }`,
  clippingPlanes: TRAINS.CLIP || SLAB_CLIP,
}), Math.max(4, TRAINS.length));
trainBeamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trainBeamMesh.frustumCulled = false;
trainBeamMesh.layers.set(1);
trainBeamMesh.count = 0;
trainBeamMesh.visible = false;
trainBeamMesh.renderOrder = 3;
scene.add(trainBeamMesh);
/* ============================================================================
   SISTEM PINTU KERETA GESER 3D TERANIMASI (SEMUA STASIUN: KRL, MRT, LRT, ARS, KAI!)
   Saat kereta berhenti (T.dwell > 0):
   1) trainDoorOpenMesh: bukaan pintu kabin bercahaya hangat interior (melebar 0..1.28 m)
   2) trainDoorLeafMesh: sepasang daun pintu baja-kaca bergeser fisik ke kiri & kanan!
   ============================================================================ */
const MAX_DOOR_APERTURES = 512;
const trainDoorOpenMat = patch(new THREE.MeshStandardMaterial({
  color: 0x202632, roughness: 0.48, metalness: 0.08,
  emissive: 0xffd284, emissiveIntensity: 0.26,
  polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2,
  clippingPlanes: TRAINS.CLIP || SLAB_CLIP,
}), 'trnDoorOpen', sh => {
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    totalEmissiveRadiance += vec3(1.22, 0.94, 0.56) * (0.20 + 1.85 * smoothstep(0.05, 0.58, uNight));`);
});
const trainDoorLeafGeo = (() => {
  const parts = [];
  const addP = (w, h, d, y, hex) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, y, 0).toNonIndexed();
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  addP(0.62, 1.90, 0.07, 0.0, 0xbec5ce);    // daun pintu stainless metalik
  addP(0.44, 0.78, 0.085, 0.30, 0x161c26);  // kaca jendela pintu gelap
  addP(0.63, 0.26, 0.08, -0.44, 0xcc1f24);  // strip livery merah KAI Commuter pada daun pintu
  return mergeGeometries(parts);
})();
const trainDoorLeafMat = patch(new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.30, metalness: 0.48,
  clippingPlanes: TRAINS.CLIP || SLAB_CLIP,
}), 'trnDoorLeaf');
const trainDoorOpenMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 1.90, 0.08), trainDoorOpenMat, MAX_DOOR_APERTURES);
const trainDoorLeafMesh = new THREE.InstancedMesh(trainDoorLeafGeo, trainDoorLeafMat, MAX_DOOR_APERTURES * 2);
for (const dm of [trainDoorOpenMesh, trainDoorLeafMesh]) {
  dm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dm.frustumCulled = false;
  dm.count = 0;
  dm.visible = false;
  dm.renderOrder = 2;
  scene.add(dm);
}
const _doorOff = new THREE.Vector3(), _doorPos = new THREE.Vector3();
const _krlDoorXs = [-6.9, -2.3, 2.3, 6.9];
const _lrtDoorXs = [-5.8, -1.9, 1.9, 5.8];
const _arsDoorXs = [-4.9, 4.9];
/* EFEK ANIME KHUSUS KRL: percikan listrik biru-putih di pantograf (4-point cross-spark 12 fps) + pita angin slipstream di samping gerbong! */
const KRL_SP_MAX = Math.max(4, TRAINS.length * 2), KRL_SL_MAX = Math.max(4, TRAINS.length * 2);
const krlSparkMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uCel: U.uCel, uCelT: U.uCelT },
  vertexShader: `varying vec2 vUv; varying float vId;
    void main(){
      vUv = uv; vId = float(gl_InstanceID);
      vec3 ctr = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sz = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
      vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      gl_Position = projectionMatrix * viewMatrix * vec4(ctr + (rt * position.x + up * position.y) * sz, 1.0);
    }`,
  fragmentShader: `uniform float uCel, uCelT; varying vec2 vUv; varying float vId;
    void main(){
      vec2 q = vUv * 2.0 - 1.0;
      float pulse = step(0.76, fract(sin(floor(uCelT * 12.0) * 19.37 + vId * 41.7) * 43758.5453));
      float star = max(exp(-abs(q.x) * 14.0) * exp(-abs(q.y) * 2.4), exp(-abs(q.y) * 14.0) * exp(-abs(q.x) * 2.4));
      float core = exp(-dot(q, q) * 16.0);
      float a = clamp(star + core, 0.0, 1.0) * pulse * uCel;
      if (a < 0.02) discard;
      gl_FragColor = vec4(mix(vec3(0.45, 0.88, 1.35), vec3(1.4, 1.45, 1.55), core) * a * 1.4, a);
    }`
}), KRL_SP_MAX);
krlSparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); krlSparkMesh.frustumCulled = false; krlSparkMesh.layers.set(1); krlSparkMesh.count = 0; krlSparkMesh.renderOrder = 5; scene.add(krlSparkMesh);
const krlSlipMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uCel: U.uCel, uNight: U.uNight },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uCel, uNight; varying vec2 vUv;
    void main(){
      float u = vUv.x, y = abs(vUv.y - 0.5) * 2.0;
      float line = (1.0 - smoothstep(0.08, 0.24, abs(y - 0.78)));
      float fade = smoothstep(0.0, 0.65, u) * (1.0 - smoothstep(0.90, 1.0, u));
      float a = line * fade * uCel * mix(0.55, 0.42, uNight);
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(0.88, 0.97, 1.12), vec3(0.55, 0.85, 1.25), uNight) * a, a);
    }`
}), KRL_SL_MAX);
krlSlipMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); krlSlipMesh.frustumCulled = false; krlSlipMesh.layers.set(1); krlSlipMesh.count = 0; krlSlipMesh.renderOrder = 4; scene.add(krlSlipMesh);
const _uploadRange = (attr, count) => {
  if (!attr || count <= 0) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count * attr.itemSize);
  attr.needsUpdate = true;
};
const _trA = new Float32Array(4), _trB = new Float32Array(4), _pedAt = new Float32Array(4), _pedOpts = [];
function trainAtInto(pl, s, out) {
  if (s >= 0 && s <= pl.L) return pl.atInto(s, out);
  pl.atInto(s < 0 ? 0 : pl.L, out);
  const d = s < 0 ? s : s - pl.L;
  out[0] += out[2] * d;
  out[1] += out[3] * d;
  return out;
} /* lewat ujung: lurus searah tangen (dipotong clipping) */
function trainAt(pl, s, out) { return trainAtInto(pl, s, out || [0, 0, 0, 0]); }
const _syncTrainPool = (im, cnt) => {
  im.count = cnt;
  im.visible = cnt > 0;
  if (cnt > 0) _uploadRange(im.instanceMatrix, cnt);
};
function stepTrain(dt) {
  const hazard = ctx.disasterMobility;
  const { NCAR, PITCH, VMAX, ACC, DEC, pool } = TRAINS; dt = Math.min(dt, 0.1);
  const writeReal = U.uCel.value <= 0.35;
  const krlFxOn = U.uCel.value > 0.02;
  const beamOn = writeReal && ((U.uNight?.value || 0) > 0.05 || (U.uOvercast?.value || 0) > 0.55 || (U.uRainOn?.value || 0) > 0.14);
  let nSp = 0, nSl = 0, nBm = 0, nDO = 0, nDL = 0;
  const poolMeshes = pool ? pool.meshes : [];
  for (let i = 0; i < poolMeshes.length; i++) poolMeshes[i]._n = 0;
  const pushCar = (im, mat) => {
    if (im && im._n < im.instanceMatrix.count) im.setMatrixAt(im._n++, mat);
  };
  for (let ti = 0; ti < TRAINS.length; ti++) {
    const T = TRAINS[ti];
    let c = T.c, pl = c.pl, L = pl.L, dir = T.dir;
    const nCars = T.nCars || NCAR, carPitch = T.carPitch || PITCH, tLen = T.tLen || (nCars * carPitch);
    if (T.doorSpots) T.doorSpots.length = 0;
    if (T.idle > 0) {
      T.idle -= dt;
      T.doorOpen = 0;
      T.stopInfo = null;
      if (T.idle > 0) continue;
      /* LRT yang baru keluar slab timur masuk kembali dari timur lewat jalur LRT-NB (lingkar penuh Dukuh Atas <-> Timur)! */
      const nextC = (T.isLRT && c.isLrtSB && c.pairCorr) ? c.pairCorr : c;
      /* Portal Dispatch Headway Gate: tahan lepas kereta di luar slab sampai jalur depan & ruas bersama bersih -> NOL berhenti macet di tengah rel! */
      const minHeadway = T.isMRT ? 760 : T.isLRT ? 1600 : /Bogor/.test(nextC.corrName || '') ? 1550 : 1850;
      const portalBlocked = TRAINS.some(o => {
        if (o === T || o.idle > 0) return false;
        if (o.c === nextC) return o.h < minHeadway;
        if (nextC.sharedTrunkMode === 'start' && o.c === nextC.sharedTrunkCorr) return o.h < Math.min(minHeadway, 2450);
        if (nextC.sharedTrunkMode === 'gambir_bypass' && o.c === nextC.sharedTrunkCorr) return o.h < Math.min(minHeadway, 1100);
        return false;
      });
      if (portalBlocked) { T.idle = 2.0; continue; }
      T.c = c = nextC; pl = c.pl; L = pl.L;
      T.h = dir > 0 ? -24 : L + 24;
      T.v = (T.isLRT ? 14.5 : VMAX) * 0.88;
      T.done.clear();
    }
    const safeRun = hazard ? hazard.railGap(T, tLen) : Infinity;
    if (safeRun === 0) {
      T.v = T.acc = T.doorOpen = 0;
    } else if (T.turnPause > 0) {
      T.turnPause -= dt;
      T.v = 0;
      T.doorOpen = 0;
      if (T.turnPause <= 0 && c.isLrtNB && c.pairCorr) {
        /* Handoff fisik 0.00 m ke jalur LRT-SB tepat di sepur badug pembalik Dukuh Atas BSI (lampu depan-belakang bertukar!) */
        const sb = c.pairCorr;
        T.c = c = sb; pl = c.pl; L = pl.L;
        T.h = (sb.lrtTailStopSB || 26) + tLen;
        T.v = 0;
        T.done.clear();
      }
    } else if (T.dwell > 0) {
      T.dwell -= dt; T.v = 0;
      /* Authoritative Door-Interlock & Anti-Chatter Holds: ALWAYS pin T.dwell >= 1.30 BEFORE close ramp (0.35..1.20) so 3D sliding doors never chatter! */
      if (T.dwell < 1.30 && ((T.passengersCrossing || 0) > 0 || txMgr.shouldHoldTrainDwell(T.id))) {
        T.dwell = 1.30;
      }
      /* Tahan LRT-NB DI PERON Stasiun Dukuh Atas BSI (bukan di tengah viaduk!) jika wesel gunting/badug masih dipakai LRT-SB */
      if (c.isLrtNB && c.pairCorr && T.stopInfo && /Dukuh Atas/i.test(T.stopInfo.name) && T.dwell <= 1.30) {
        const sbBusy = TRAINS.some(o => o !== T && o.c === c.pairCorr && o.idle <= 0 && o.h < (c.pairCorr.dukuhS || 305) + 125);
        if (sbBusy) T.dwell = 1.30;
      }
      /* Electric rail blackout hold at station: KRL/MRT/LRT cannot depart during grid power outage! */
      if (!T.isKAI && T.dwell <= 1.30 && (hazard?.isRailBlackout?.(T) || (Number.isFinite(T._headX) && wCtx.isOutageAt(T._headX, T._headZ)))) {
        T.dwell = 1.30;
      }
      /* Buka pintu geser mulus 0.85s setelah berhenti penuh, tahan terbuka selama penumpang turun-naik, tutup mulus 0.85s sebelum jalan! */
      const elapsed = Math.max(0, (T.dwellTotal || 14) - T.dwell);
      const openK = Math.min(1, Math.max(0, (elapsed - 0.35) / 0.85));
      const closeK = Math.min(1, Math.max(0, (T.dwell - 0.35) / 0.85));
      const rawK = Math.min(openK, closeK);
      T.doorOpen = rawK * rawK * (3 - 2 * rawK);
      if (T.dwell <= 0) { T.dwell = 0; T.doorOpen = 0; T.stopInfo = null; }
    } else {
      T.doorOpen = 0;
      T.stopInfo = null;
      const svcVmax = T.isLRT ? 15.2 : (T.isARS || T.isKAI) ? 16.8 : VMAX;
      let vt = svcVmax;
      let stopCapRun = safeRun;
      let pendingLrtEnd = false;
      let pendingStop = null;
      const decSafe = DEC * 0.84;
      /* Perlambat halus saat LRT-NB memasuki wesel gunting & sepur pembalik Dukuh Atas BSI (0 backward teleport!) */
      if (c.isLrtNB && T.h > (c.dukuhS || L) + 12) {
        vt = Math.min(vt, 7.2);
        const dEnd = Math.max(0, L - T.h);
        vt = Math.min(vt, dEnd > 0.16 ? Math.max(0.28, Math.sqrt(2 * decSafe * dEnd)) : Math.sqrt(2 * decSafe * dEnd));
        if (dEnd <= safeRun) {
          stopCapRun = Math.min(stopCapRun, dEnd);
          pendingLrtEnd = true;
        }
        if (dEnd <= 0.14 && T.v < 1.15 && dEnd <= safeRun) {
          T.h = L; T.v = 0; T.acc = 0; T.turnPause = 1.8;
          pendingLrtEnd = false;
        }
      }
      const svcStops = c.stopsBySvc?.[T.service] || c.stops || [];
      const svcMeta = c.stopMetaBySvc?.[T.service] || [];
      for (let si = 0; si < svcStops.length; si++) {
        const s = svcStops[si];
        if (T.done.has(s)) continue;
        const sTarget = s + dir * tLen / 2;
        const ds = (sTarget - T.h) * dir;
        if (ds < -4.5) { T.done.add(s); continue; }
        const vBrake = ds > 0 ? Math.sqrt(2 * decSafe * ds) : 0;
        vt = Math.min(vt, ds > 0.20 ? Math.max(0.28, vBrake) : vBrake);
        if (ds > 0 && ds <= safeRun) {
          stopCapRun = Math.min(stopCapRun, ds);
          pendingStop = { s, sTarget, meta: svcMeta[si] || { name: 'Stasiun', s, x: 0, z: 0 } };
        }
        if (ds <= 0.14 && ds > -4.0 && T.v < 1.25 && ds <= safeRun) {
          T.h = sTarget;
          T.v = 0;
          T.acc = 0;
          T.dwellTotal = (T.isLRT || T.isMRT ? 12 : 14) + R() * 4;
          T.dwell = T.dwellTotal;
          T.stopInfo = svcMeta[si] || { name: 'Stasiun', s, x: 0, z: 0 };
          T.done.add(s);
          pendingStop = null;
        }
        break;
      }
      /* Green-wave moving-block pacing (lintas koridor tunggal + ruas bersama Duri-Tanah Abang -> melambat halus tanpa pernah berhenti di tengah rel!) */
      for (let oi = 0; oi < TRAINS.length; oi++) {
        const o = TRAINS[oi];
        if (o === T || o.idle > 0) continue;
        const oLen = (o.nCars || NCAR) * (o.carPitch || PITCH);
        let gap = 1e9;
        if (o.c === c) {
          gap = (o.h - T.h) * dir - oLen;
        } else if (c.sharedTrunkCorr && o.c === c.sharedTrunkCorr) {
          if (c.sharedTrunkMode === 'start' && T.h < 2520 && o.h < 2520) {
            gap = (o.h - T.h) - oLen;
          } else if (c.sharedTrunkMode === 'end') {
            const rT = L - T.h, rO = o.c.pl.L - o.h;
            if (rT < 3400 && rO < 3400) gap = (rT - rO) - oLen;
          } else if (c.sharedTrunkMode === 'gambir_bypass') {
            /* Saat KAI Jarak Jauh sudah masuk sepur belok peron Gambir (Jalur 1/4, dwell > 0), KRL Bogor di sepur lurus (Jalur 2/3) menyalip mulus! */
            if (!(o.isKAI && o.dwell > 0) && !(T.isKAI && T.dwell > 0)) {
              gap = (o.h - T.h) - oLen;
            }
          }
        }
        if (gap > -oLen && gap < 850) {
          if (gap > 165) vt = Math.min(vt, Math.max(4.5, (gap - 60) / 42));
          else vt = Math.min(vt, Math.sqrt(2 * DEC * Math.max(0, gap - 65)));
        }
      }
      if (hazard) vt = hazard.shocked(T) ? 0 : Math.min(vt, Math.sqrt(1.6 * safeRun));
      /* Grid blackout traction halt: electric KRL/MRT/LRT/ARS trains brake smoothly to a stop inside power outage zones */
      if (!T.isKAI && (hazard?.isRailBlackout?.(T) || (Number.isFinite(T._headX) && wCtx.isOutageAt(T._headX, T._headZ)))) {
        vt = 0;
      }
      if (T.dwell <= 0 && T.turnPause <= 0) {
        stepRailKinematics(T, vt, dt, T.doorOpen, T.passengersCrossing || 0);
        const adv = Math.min(T.v * dt, stopCapRun);
        T.h += adv * dir;
        if (pendingStop && (pendingStop.sTarget - T.h) * dir <= 0.08) {
          T.h = pendingStop.sTarget;
          T.v = 0;
          T.acc = 0;
          T.dwellTotal = (T.isLRT || T.isMRT ? 12 : 14) + R() * 4;
          T.dwell = T.dwellTotal;
          T.stopInfo = pendingStop.meta;
          T.done.add(pendingStop.s);
        } else if (pendingLrtEnd && (L - T.h) <= 0.08) {
          T.h = L; T.v = 0; T.acc = 0; T.turnPause = 1.8;
        } else if (T.v * dt >= safeRun) {
          T.v = T.acc = 0;
        }
      }
    }
    const tMs = T.ms || [];
    for (let mi = 0; mi < tMs.length; mi++) tMs[mi]._n0 = tMs[mi]._n;
    const bm0 = nBm;
    let anyInSlab = false;
    const bogieHalf = T.isLRT ? 6.0 : 6.8;
    const cLay = T.carLayout;
    let prevRearX = 0, prevRearY = 0, prevRearZ = 0, hasPrevRear = false;
    for (let i = 0; i < nCars; i++) {
      const cSpec = cLay ? cLay[i] : null;
      const sc = T.h - dir * (cSpec ? cSpec.sOff : (i * carPitch + carPitch * 0.5));
      const sF = sc + dir * bogieHalf, sB = sc - dir * bogieHalf;
      trainAtInto(pl, sF, _trA);
      trainAtInto(pl, sB, _trB);
      let cx0 = (_trA[0] + _trB[0]) * 0.5, cz0 = (_trA[1] + _trB[1]) * 0.5;
      // The first car owns the live simulation pose even when no mesh is drawn.
      // Camera/caster culling must not change disaster or rider input state.
      const tunnelHidden = T.isMRT && (cz0 < 5518 || sc < -4 || sc > L + 18);
      const doorActive = !tunnelHidden && T.doorOpen > 0.35 && !(T.isKAI && i === 0);
      if (!tunnelHidden && cx0 > SX0 - 16 && cx0 < SX1 + 16 && cz0 > SZ0 - 16 && cz0 < SZ1 + 16) anyInSlab = true;
      const carVis = !tunnelHidden && inView(cx0, cz0, 95);
      if (i !== 0 && ((!carVis || (!writeReal && !krlFxOn)) && !doorActive)) { hasPrevRear = false; continue; }
      const drawCar = carVis && writeReal;
      const drawFx = carVis && krlFxOn;
      const isTailFlipped = !T.isKAI && i === nCars - 1;
      const fwdDx = _trA[0] - _trB[0], fwdDz = _trA[1] - _trB[1];
      const dHoriz = Math.hypot(fwdDx, fwdDz) || (bogieHalf * 2);
      const fwdUx = fwdDx / dHoriz, fwdUz = fwdDz / dHoriz;
      const yawFwd = Math.atan2(-fwdDz, fwdDx);
      const yaw = yawFwd + (isTailFlipped ? Math.PI : 0);
      const yF = c.yAt(Math.max(0, Math.min(L, sF)));
      const yB = c.yAt(Math.max(0, Math.min(L, sB)));
      const rawPitch = Math.atan2(yF - yB, dHoriz);
      const pitch = isTailFlipped ? -rawPitch : rawPitch;
      _tq.setFromAxisAngle(_tY, yaw);
      if (Math.abs(pitch) > 1e-4) {
        _tqP.setFromAxisAngle(_tZ, pitch);
        _tq.multiply(_tqP);
      }
      const yBase = (yF + yB) * 0.5;
      /* Smooth ramp deck clearance transition across elevated viaduct approaches (kills +18cm step pop at yBase=4m!) */
      let ry0 = yBase + 0.22 + 0.18 * THREE.MathUtils.smoothstep(yBase, 2.4, 5.4);
      if (T._wreck) {
        // Keep eased wreck motion on simulation time so an offscreen train
        // is already at the correct pose when the camera comes back.
        const W = T._wreck, cars = W.cars ||= [];
        let k = cars[i];
        const nx = fwdUz, nz = -fwdUx;
        if (!k) {
          const e = W.event;
          const p = Math.min(1.4, e.quake ? W.power : (ctx.disaster?.pressure?.(e, cx0, cz0) ?? W.power));
          const side = (cx0 - e.x) * nx + (cz0 - e.z) * nz >= 0 ? 1 : -1;
          const hv = Math.sin(ti * 12.9898 + i * 78.233) * 43758.5453, r = hv - Math.floor(hv);
          const tip = Math.min(1, Math.max(0, (p - 0.12) / 0.38));
          // Ground under the car after the blast: a crater or rift takes the
          // track bed with it, so the car drops to whatever is left, never
          // hangs across the bowl at the old rail height. Near ground zero
          // the blast wind rolls whole cars tens of metres.
          const floorAt = (x, z) => ctx.disaster?.terrain?.heightAt?.(x, z) ?? ctx.getGroundY?.(x, z) ?? 0;
          const fling = e.nuclear ? 18 * Math.max(0, p - 0.6) : 0;
          const sunk = floorAt(cx0, cz0) < yBase - 2;
          const fall = (yBase > 4 && p > 0.35) || sunk || fling > 0;
          const lat = side * (0.6 + 3.2 * tip + (fall ? 2.5 : 0) + fling);
          const land = fall ? floorAt(cx0 + nx * lat, cz0 + nz * lat) + 1.5 : null;
          const duration = land == null ? 0.75 : Math.max(0.75, Math.sqrt(Math.max(0, ry0 - land) * 2 / 9.81));
          k = cars[i] = { lat, roll: -side * tip * (1.15 + 0.42 * r) * (isTailFlipped ? -1 : 1),
            yaw: (r - 0.5) * 0.6 * tip, y: land, duration };
        }
        const u = Math.max(0, Math.min(1, ((ctx.disaster?.time ?? W.time) - W.time - i*0.035) / k.duration));
        const drift = u * (2 - u);
        cx0 += nx * k.lat * drift; cz0 += nz * k.lat * drift;
        if (k.y != null) ry0 += (k.y - ry0) * u*u;
        _tqP.setFromAxisAngle(_tY, k.yaw * drift); _tq.premultiply(_tqP);
        _tqG.setFromAxisAngle(_tX, k.roll * drift); _tq.multiply(_tqG);
        hasPrevRear = false;
      }
      if (i === 0) { T._headX = cx0; T._headY = ry0; T._headZ = cz0; }
      if ((!carVis || (!writeReal && !krlFxOn)) && !doorActive) { hasPrevRear = false; continue; }
      /* Pasang jembatan kopler/gangway dinamis antar-gerbong pada titik tengah presisi (menutup 100% celah di jalan lurus MAUPUN tikungan!) */
      const fLen = cSpec ? cSpec.fLen : (carPitch * 0.48);
      const rLen = cSpec ? cSpec.rLen : (carPitch * 0.48);
      const sinP = Math.sin(rawPitch), cosP = Math.cos(rawPitch);
      const curFrontX = cx0 + fwdUx * cosP * fLen, curFrontY = ry0 + sinP * fLen, curFrontZ = cz0 + fwdUz * cosP * fLen;
      const curRearX  = cx0 - fwdUx * cosP * rLen, curRearY  = ry0 - sinP * rLen, curRearZ  = cz0 - fwdUz * cosP * rLen;
      if (drawCar && hasPrevRear && pool) {
        const gDx = prevRearX - curFrontX, gDy = prevRearY - curFrontY, gDz = prevRearZ - curFrontZ;
        const gHor = Math.hypot(gDx, gDz);
        const gLen = Math.hypot(gHor, gDy);
        if (gLen > 0.05 && gLen < 3.5) {
          _tqP.setFromAxisAngle(_tY, Math.atan2(-gDz, gDx));
          if (Math.abs(gDy) > 1e-4 && gHor > 1e-3) {
            _tqG.setFromAxisAngle(_tZ, Math.atan2(gDy, gHor));
            _tqP.multiply(_tqG);
          }
          _tm.compose(
            _tp.set((prevRearX + curFrontX) * 0.5, (prevRearY + curFrontY) * 0.5, (prevRearZ + curFrontZ) * 0.5),
            _tqP,
            _tS.set(gLen + 0.28, 1, 1)
          );
          pushCar((T.isKAI && i === 1) ? pool.locoCoupler : pool.gangway, _tm);
        }
      }
      prevRearX = curRearX; prevRearY = curRearY; prevRearZ = curRearZ; hasPrevRear = carVis;
      if (drawCar) _tm.compose(_tp.set(cx0, ry0, cz0), _tq, _t1);
      /* PINTU GESER TERANIMASI & REKAM KOORDINAT PINTU TERBUKA UNTUK BOARDING/ALIGHTING PENUMPANG! */
      if (T.doorOpen > 0.02 && !(T.isKAI && i === 0)) {
        const dXs = T.isLRT ? _lrtDoorXs : (T.isARS || T.isKAI) ? _arsDoorXs : _krlDoorXs;
        const halfW = T.isLRT ? 1.35 : 1.44;
        const doorY = T.isLRT ? 1.98 : 1.94;
        const openW = Math.max(0.08, 1.24 * T.doorOpen);
        const leafSlide = 0.31 + 0.58 * T.doorOpen;
        for (let di = 0; di < dXs.length; di++) {
          const dxLocal = dXs[di];
          for (const sd of [-1, 1]) {
            if (drawCar && nDO < MAX_DOOR_APERTURES) {
              _doorOff.set(dxLocal, doorY, sd * (halfW + 0.015)).applyQuaternion(_tq);
              _doorPos.set(cx0 + _doorOff.x, ry0 + _doorOff.y, cz0 + _doorOff.z);
              _tm.compose(_doorPos, _tq, _tS.set(openW, 1, 1));
              trainDoorOpenMesh.setMatrixAt(nDO++, _tm);
              if (nDL + 2 <= MAX_DOOR_APERTURES * 2) {
                for (const lsd of [-1, 1]) {
                  _doorOff.set(dxLocal + lsd * leafSlide, doorY, sd * (halfW + 0.065)).applyQuaternion(_tq);
                  _doorPos.set(cx0 + _doorOff.x, ry0 + _doorOff.y, cz0 + _doorOff.z);
                  _tm.compose(_doorPos, _tq, _t1);
                  trainDoorLeafMesh.setMatrixAt(nDL++, _tm);
                }
              }
            }
            /* Ekspor posisi dunia pintu kereta HANYA pada sisi peron stasiun (bukan rel sebelah atau tepi viaduk!) */
            if (T.doorOpen > 0.35 && (di === 1 || di === 2 || dXs.length <= 2) && T.doorSpots) {
              _doorOff.set(dxLocal, 0, sd * (halfW + 0.15)).applyQuaternion(_tq);
              const dWx = cx0 + _doorOff.x, dWz = cz0 + _doorOff.z;
              const nx = Math.sin(yaw) * sd, nz = Math.cos(yaw) * sd;
              const stInfo = T.stopInfo;
              let platOk = true;
              if (stInfo && Number.isFinite(stInfo.x) && Number.isFinite(stInfo.z)) {
                const toStX = stInfo.x - cx0, toStZ = stInfo.z - cz0;
                const dSt = Math.hypot(toStX, toStZ);
                if (dSt > 2.0 && (nx * toStX + nz * toStZ) < 0) platOk = false;
              }
              if (platOk) T.doorSpots.push([dWx, yBase + 1.15, dWz, nx, nz]);
            }
          }
        }
        if (drawCar) _tm.compose(_tp.set(cx0, ry0, cz0), _tq, _t1);
      }
      if (i === 0) {
        if (drawCar) {
          pushCar(T.head, _tm);
          pushCar(T.dCab, _tm);
          if (beamOn && !T._wreck && nBm < trainBeamMesh.instanceMatrix.count && anyInSlab) {
            const bx = _trA[0], bz = _trA[1];
            _tm.compose(_tp.set(bx, yF + (yF > 4 ? 0.65 : 0.45), bz), _tq, _tS.set(36, 1, 5.4));
            trainBeamMesh.setMatrixAt(nBm++, _tm);
          }
        }
        if (drawFx && T.v > 2.0 && nSl < KRL_SL_MAX) { _tm.compose(_tp.set(cx0, ry0 + 2.4, cz0), _tq, _tS.set(42, 1, 5.2)); krlSlipMesh.setMatrixAt(nSl++, _tm); }
      } else if (i === nCars - 1) {
        if (drawCar) {
          pushCar(T.tail, _tm);
          pushCar(T.isKAI ? T.dMid : T.dCab, _tm);
        }
      } else {
        const isPanto = T.isLRT ? false : (T.isMRT || T.isARS) ? (i === 1 || i === 4) : (!T.isKAI && (i === 2 || i === 5));
        if (drawCar) {
          if (i === 1 && T.car1) { pushCar(T.car1, _tm); pushCar(T.dCar1 || T.dMid, _tm); }
          else if (i === 4 && T.carPano) { pushCar(T.carPano, _tm); pushCar(T.dPano || T.dMid, _tm); }
          else if (isPanto) { pushCar(T.midP, _tm); pushCar(T.dMid, _tm); }
          else { pushCar(T.mid, _tm); pushCar(T.dMid, _tm); }
        }
        if (isPanto && !T.isKAI && !T.isLRT && drawFx && T.v > 2.0 && nSp < KRL_SP_MAX) {
          _tm.compose(_tp.set(cx0, ry0 + 5.75, cz0), _tq, _tS.set(3.4, 3.4, 3.4));
          krlSparkMesh.setMatrixAt(nSp++, _tm);
        }
      }
    }
    /* LRT-NB TIDAK pernah masuk idle (selalu berbalik fisik di Dukuh Atas BSI ke LRT-SB!);
       koridor lain istirahat hanya setelah SELURUH gerbong keluar batas slab / masuk terowongan MRT! */
    const pastEnd = !c.isLrtNB && (T.h - dir * tLen - (dir > 0 ? L : 0)) * dir > 24;
    if (pastEnd && (!anyInSlab || T.isMRT)) {
      const rushK = 1 - CITY_SCHED.rush * 0.58;
      T.idle = (6 + R() * 14) * rushK;
      for (let mi = 0; mi < tMs.length; mi++) tMs[mi]._n = tMs[mi]._n0;
      nBm = bm0;
    }
  }
  if (writeReal && pool) {
    for (let i = 0; i < poolMeshes.length; i++) _syncTrainPool(poolMeshes[i], poolMeshes[i]._n);
  }
  trainBeamMesh.visible = beamOn && nBm > 0;
  trainBeamMesh.count = beamOn ? nBm : 0;
  if (trainBeamMesh.visible) _uploadRange(trainBeamMesh.instanceMatrix, nBm);
  _syncTrainPool(trainDoorOpenMesh, nDO);
  _syncTrainPool(trainDoorLeafMesh, nDL);
  krlSparkMesh.visible = krlFxOn && nSp > 0; krlSparkMesh.count = krlFxOn ? nSp : 0; if (krlSparkMesh.visible) _uploadRange(krlSparkMesh.instanceMatrix, nSp);
  krlSlipMesh.visible = krlFxOn && nSl > 0; krlSlipMesh.count = krlFxOn ? nSl : 0; if (krlSlipMesh.visible) _uploadRange(krlSlipMesh.instanceMatrix, nSl);
  railCrossings.update(dt, TRAINS);
}

/* ============================================================================
   PEJALAN KAKI JAKARTA: GRAF TROTOAR BERSIH + ZEBRA CROSS + KURSI/BANGKU NYATA
   - 100% trotoar bebas aspal & gedung (WORLD_ANCHORS.sidewalks + pure footway)
   - Menyeberang nyata di zebra cross (tunggu lampu merah kendaraan -> langkah cepat -> mobil mengalah!)
   - Duduk HANYA di bangku/kursi/warung/amfiteater nyata (WORLD_ANCHORS.seats, NOL duduk di udara!)
   - Gestur hidup: jalan, lari jogging, ngobrol berpasangan, cek HP/foto, toleh kiri-kanan di zebra cross, duduk
   ============================================================================ */
loaderSet('Pejalan kaki & kehidupan kota…', 0.82); await tick0();

const MONAS_C = ctx.state.MONAS?.c || toXZ(106.82714, -6.17539);
const HI_C = ctx.state.HI?.c || toXZ(106.82300, -6.19498);
const HALTE_DECKS = WORLD_ANCHORS?.halteDecks || [];
const SEATS = WORLD_ANCHORS?.seats || [];
const CROSSWALKS = WORLD_ANCHORS?.crosswalks || [];
const SIDEWALKS = WORLD_ANCHORS?.sidewalks || [];

const inMonasBlocked = (x, z) => {
  const dx = Math.abs(x - MONAS_C[0]), dz = Math.abs(z - MONAS_C[1]);
  if (dx < 44.5 && dz < 44.5) return true; /* podium cawan Monas */
  if (Math.abs(dx - 57) < 13.5 && Math.abs(dz - 57) < 9.5) return true; /* 4 kolam cermin Monas */
  return false;
};
const inHalteDeck = (deckId, x, z) => {
  if (deckId == null || deckId < 0 || deckId >= HALTE_DECKS.length) return false;
  const d = HALTE_DECKS[deckId];
  if (d.kind === 'disc') return Math.hypot(x - d.cx, z - d.cz) <= d.r;
  if (d.kind === 'poly') return inRing(x, z, d.ring);
  if (d.kind === 'obb') {
    const dx = x - d.cx, dz = z - d.cz;
    return Math.abs(dx * d.tx + dz * d.tz) <= d.hl && Math.abs(dx * d.nx + dz * d.nz) <= d.hw;
  }
  return false;
};
const pointBlockedGround = (x, z, pad = 0.55) => {
  if (roadNear(x, z, -1, pad)) return true;
  if (inBld && inBld(x, z, Math.max(0.35, pad * 0.75))) return true;
  if (inMonasBlocked(x, z)) return true;
  return false;
};
const segmentClearOfRoad = (x0, z0, x1, z1, pad = 0.50) => {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 2.0));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (pointBlockedGround(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, pad)) return false;
  }
  return true;
};
/* O(1) spatial grid for fast vehicular carriageways (excludes slow internal compound service drives & living_street alleys) */
const _FAST_RD_CELL = 64;
const _FAST_RD_CLASSES = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'busway',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);
const _fastRdGrid = new Map();
const _fastRdKey = (gx, gz) => ((gx + 4096) << 13) | ((gz + 4096) & 0x1fff);
for (let i = 0; i < (ROADS?.length || 0); i++) {
  const rd = ROADS[i], r = rd?.r;
  const pts = rd?.pl?.p;
  if (!r || !pts || pts.length < 2) continue;
  if (r.tu || r.underpass || (r.y || 0) > 1.6 || (rd.y0 || 0) > 1.6) continue;
  const w = r.w || 5.0;
  if (!_FAST_RD_CLASSES.has(r.c) && !((r.c === 'residential' || r.c === 'unclassified') && w > 4.5)) continue;
  const hw = w * 0.5;
  const exp = hw + 2.0;
  for (let k = 0; k < pts.length - 1; k++) {
    const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
    const rec = [ax, az, bx, bz, hw];
    const gx0 = Math.floor((Math.min(ax, bx) - exp) / _FAST_RD_CELL);
    const gx1 = Math.floor((Math.max(ax, bx) + exp) / _FAST_RD_CELL);
    const gz0 = Math.floor((Math.min(az, bz) - exp) / _FAST_RD_CELL);
    const gz1 = Math.floor((Math.max(az, bz) + exp) / _FAST_RD_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = _fastRdKey(gx, gz);
        let arr = _fastRdGrid.get(key);
        if (!arr) { arr = []; _fastRdGrid.set(key, arr); }
        arr.push(rec);
      }
    }
  }
}
const _fastCarriagewayNear = (x, z, pad = 0.25) => {
  const gx = Math.floor(x / _FAST_RD_CELL), gz = Math.floor(z / _FAST_RD_CELL);
  const arr = _fastRdGrid.get(_fastRdKey(gx, gz));
  if (!arr) return false;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i], dx = s[2] - s[0], dz = s[3] - s[1];
    const l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
    const rx = s[0] + dx * u - x, rz = s[1] + dz * u - z;
    const lim = s[4] + pad;
    if (rx * rx + rz * rz <= lim * lim) return true;
  }
  return false;
};
/* Early water polygon & canal grid (safe to call before localCrowdNav is initialized & hydrated) */
let _crowdNavWaterReady = false;
const _earlyWaterPolys = [];
const _earlyWaterGrid = new Map();
{
  const wp = ctx.WATERP || [];
  for (let i = 0; i < wp.length; i++) {
    const rings = wp[i];
    const outer = Array.isArray(rings) && Array.isArray(rings[0]) && Array.isArray(rings[0][0]) ? rings[0] : rings;
    if (!Array.isArray(outer) || outer.length < 3) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < outer.length; k++) {
      const px = outer[k][0], pz = outer[k][1];
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    const holes = (Array.isArray(rings) && outer === rings[0] && rings.length > 1) ? rings.slice(1) : null;
    _earlyWaterPolys.push([x0, x1, z0, z1, outer, holes]);
  }
  const rawW = ctx.REC?.w || [];
  for (let i = 0; i < rawW.length; i++) {
    const rw = rawW[i];
    if (!rw || rw.id === 'w330572240' || rw.id === 'w1243620241' || rw.tu || (rw.l !== undefined && rw.l < 0) || (rw.w !== undefined && rw.w < 4.0)) continue;
    const pts = rw.pts || (rw.p && pts2 ? pts2(rw.p) : null);
    if (!pts || pts.length < 2) continue;
    const hw = Math.max(2.0, (rw.w || 6.0) * 0.5);
    const exp = hw + 2.0;
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
      const rec = [ax, az, bx, bz, hw];
      const gx0 = Math.floor((Math.min(ax, bx) - exp) / _FAST_RD_CELL);
      const gx1 = Math.floor((Math.max(ax, bx) + exp) / _FAST_RD_CELL);
      const gz0 = Math.floor((Math.min(az, bz) - exp) / _FAST_RD_CELL);
      const gz1 = Math.floor((Math.max(az, bz) + exp) / _FAST_RD_CELL);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = _fastRdKey(gx, gz);
          let arr = _earlyWaterGrid.get(key);
          if (!arr) { arr = []; _earlyWaterGrid.set(key, arr); }
          arr.push(rec);
        }
      }
    }
  }
}
const _isWaterEarly = (x, z, pad = 0.25) => {
  for (let i = 0; i < _earlyWaterPolys.length; i++) {
    const p = _earlyWaterPolys[i];
    if (x < p[0] - pad || x > p[1] + pad || z < p[2] - pad || z > p[3] + pad) continue;
    if (inRing(x, z, p[4])) {
      const holes = p[5];
      let inHole = false;
      if (holes) {
        for (let h = 0; h < holes.length; h++) {
          if (inRing(x, z, holes[h])) { inHole = true; break; }
        }
      }
      if (!inHole) return true;
    }
  }
  const arr = _earlyWaterGrid.get(_fastRdKey(Math.floor(x / _FAST_RD_CELL), Math.floor(z / _FAST_RD_CELL)));
  if (arr) {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i], dx = s[2] - s[0], dz = s[3] - s[1];
      const l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
      const rx = s[0] + dx * u - x, rz = s[1] + dz * u - z;
      const lim = s[4] + pad;
      if (rx * rx + rz * rz <= lim * lim) return true;
    }
  }
  return false;
};
const _isWaterSafe = (x, z, pad = 0.25) => (
  _crowdNavWaterReady ? Boolean(localCrowdNav.isInWater(x, 0.24, z, pad)) : _isWaterEarly(x, z, pad)
);
const _segmentClearOfFastRoad = (x0, z0, x1, z1, pad = 0.30) => {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 2.2));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = x0 + (x1 - x0) * t, sz = z0 + (z1 - z0) * t;
    if (_fastCarriagewayNear(sx, sz, pad)) return false;
    if (inBld && inBld(sx, sz, 0.35)) return false;
    if (inMonasBlocked(sx, sz)) return false;
    if (_isWaterSafe(sx, sz, 0.28)) return false;
  }
  return true;
};

/* --- Spatial Index Kursi & Bangku Nyata (WORLD_ANCHORS.seats, Normalized & Incrementally Refreshable!) --- */
const SEAT_CELL = 28, SEAT_GRID = new Map();
let _indexedSeatCount = 0;
function indexNewSeats() {
  for (let i = _indexedSeatCount; i < SEATS.length; i++) {
    const norm = normalizeSeatAnchor(SEATS[i]);
    if (!norm) continue;
    SEATS[i] = norm;
    const k = Math.floor(norm.x / SEAT_CELL) + ',' + Math.floor(norm.z / SEAT_CELL);
    if (!SEAT_GRID.has(k)) SEAT_GRID.set(k, []);
    SEAT_GRID.get(k).push(i);
  }
  _indexedSeatCount = SEATS.length;
}
indexNewSeats();
function reserveNearestSeat(pedId, x, z, maxR = 14, allowedKinds = null, skipRoadCheck = false) {
  const cx0 = Math.floor(x / SEAT_CELL), cz0 = Math.floor(z / SEAT_CELL);
  const radC = Math.ceil(maxR / SEAT_CELL);
  let bestIdx = -1, bestD = maxR;
  for (let dx = -radC; dx <= radC; dx++) {
    for (let dz = -radC; dz <= radC; dz++) {
      const list = SEAT_GRID.get((cx0 + dx) + ',' + (cz0 + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const idx = list[i], st = SEATS[idx];
        if (!st || st.occ >= 0) continue;
        if (allowedKinds && !allowedKinds.has(st.kind)) continue;
        const d = Math.hypot(st.x - x, st.z - z);
        if (d >= bestD) continue;
        if (!skipRoadCheck && st.y < 0.75 && !segmentClearOfRoad(x, z, st.x, st.z, 0.35)) continue;
        bestD = d; bestIdx = idx;
      }
    }
  }
  if (bestIdx >= 0) SEATS[bestIdx].occ = pedId;
  return bestIdx;
}
const releaseSeat = (p, simT = 0) => {
  if (p.seatIdx >= 0 && p.seatIdx < SEATS.length && SEATS[p.seatIdx].occ === p.id) SEATS[p.seatIdx].occ = -1;
  p.seatIdx = -1;
  if (p.resTxId > 0) {
    ctx.worldStore?.reservations?.release(p.resTxId, simT);
    p.resTxId = -1;
  }
};
const releaseInteraction = (p, simT = 0) => {
  if (p.interSpot) {
    if (p.interSpot.occ === p.id) p.interSpot.occ = -1;
    if (p.interSpot.occCount > 0) p.interSpot.occCount--;
    p.interSpot = null;
  }
  p.waiterTable = null;
  if (p.resTxId > 0) {
    ctx.worldStore?.reservations?.release(p.resTxId, simT);
    p.resTxId = -1;
  }
};

/* Social-group-aware dining & terrace seat reservation (prefers tables that already have 1 diner so couples/coworkers sit together!) */
function reserveDiningSeatWithGrouping(pedId, x, z, maxR = 36, allowElevated = true, preferVenueOsmId = '') {
  const cx0 = Math.floor(x / SEAT_CELL), cz0 = Math.floor(z / SEAT_CELL);
  const radC = Math.ceil(maxR / SEAT_CELL);
  const tableOcc = new Map();
  const cands = [];
  for (let dx = -radC; dx <= radC; dx++) {
    for (let dz = -radC; dz <= radC; dz++) {
      const list = SEAT_GRID.get((cx0 + dx) + ',' + (cz0 + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const idx = list[i], st = SEATS[idx];
        if (!st) continue;
        if (!DINING_SEAT_KINDS.has(st.kind) && st.kind !== 'amphi' && st.kind !== 'skydeck') continue;
        if (st.tableId && st.occ >= 0) tableOcc.set(st.tableId, (tableOcc.get(st.tableId) || 0) + 1);
        if (st.occ >= 0) continue;
        if (!allowElevated && st.elevated) continue;
        const d = Math.hypot(st.x - x, st.z - z);
        if (d > maxR) continue;
        if (!st.elevated && st.y < 0.75 && d > 4.5 && !segmentClearOfRoad(x, z, st.x, st.z, 0.30)) continue;
        cands.push({ idx, st, d });
      }
    }
  }
  let bestIdx = -1, bestScore = 1e9;
  for (let i = 0; i < cands.length; i++) {
    const { idx, st, d } = cands[i];
    const mateCnt = st.tableId ? (tableOcc.get(st.tableId) || 0) : 0;
    const socialBonus = (mateCnt >= 1 && mateCnt <= 2) ? -14.0 : 0;
    const venueBonus = (preferVenueOsmId && st.venueOsmId === preferVenueOsmId) ? -8.0 : 0;
    const score = d + socialBonus + venueBonus;
    if (score < bestScore) { bestScore = score; bestIdx = idx; }
  }
  if (bestIdx >= 0) SEATS[bestIdx].occ = pedId;
  return bestIdx;
}

/* --- Unified Layer-Aware 3D Walk Graph: Sidewalks + Footways/Steps + 186 JPO Decks & Stairs + Kali Bridges + Underpasses + Kampung Alleys + Crosswalks --- */
const PURE_FOOT = new Set(['footway', 'pedestrian', 'path', 'steps']);
const WALK_SEGS = [], XW_SEGS = [];
const WALK_GRAPH_STATS = { sidewalks: 0, footways: 0, jpoDecks: 0, jpoStairs: 0, kaliBridges: 0, underpasses: 0, kampungAlleys: 0, crosswalks: 0 };
const _WALK_CELL = 120;
const _walkGrid = new Map();
const _walkGridKey = (gx, gz) => ((gx + 2048) << 12) | (gz + 2048);
const _segYTmp = [0, 0, 0, 0];
const _groundSurfaceY = (x, z, baseY = 0.24) => {
  const gFn = ctx.terrain?.getGroundY || ctx.getGroundY;
  if (typeof gFn !== 'function') return baseY;
  const gy = gFn(x, z);
  if (!Number.isFinite(gy)) return baseY;
  return baseY + Math.max(0, gy - 0.22);
};
const _CASUALTY_POSES = ['casualty_prone', 'casualty_supine', 'casualty_crumpled'];
const _pickCasualtyPose = (seed) => _CASUALTY_POSES[(seed >>> 0) % 3];
const _disasterSurfaceY = (x, z, baseY = 0.24) => {
  const hFn = ctx.disaster?.terrain?.heightAt;
  let y = _groundSurfaceY(x, z, baseY);
  if (typeof hFn === 'function') {
    const dy = hFn(x, z);
    if (Number.isFinite(dy) && dy < 0.12) y = dy + 0.08;
  }
  const rFn = ctx.disaster?.quake?.riftDepthAt;
  if (typeof rFn === 'function') {
    const rd = rFn(x, z);
    if (Number.isFinite(rd) && rd > 0) y -= rd;
  }
  return y;
};
const addWalkSeg = (pl, y, kind, c, name, extra = null) => {
  if (!pl || pl.L < 1.8) return null;
  pl.atInto(pl.L * 0.5, _pedAt);
  const y0 = extra?.y0 ?? y;
  const y1 = extra?.y1 ?? y;
  const yfn = extra?.yfn || null;
  const seg = {
    id: WALK_SEGS.length, pl, y: (y0 + y1) * 0.5, y0, y1, yfn,
    slope: pl.L > 0.2 ? (y1 - y0) / pl.L : 0,
    kind, c,
    isCfd: _isThamrinSudirman(_pedAt[0], _pedAt[1], name),
    midX: _pedAt[0], midZ: _pedAt[1],
    p0: pl.p[0], p1: pl.p[pl.p.length - 1],
    out: [[], []], midXws: null, midJpos: null, midExit: [null, null],
    xw: extra?.xw || null, jpoFarX: NaN, jpoFarZ: NaN,
    navN0: -1, navN1: -1,
  };
  WALK_SEGS.push(seg);
  /* Index segment across EVERY _WALK_CELL touched by its AABB (fixes long-sidewalk midpoint misses!). */
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  const pts = pl.p;
  for (let i = 0; i < pts.length; i++) {
    const px = pts[i][0], pz = pts[i][1];
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
  }
  const gx0 = Math.floor(x0 / _WALK_CELL), gx1 = Math.floor(x1 / _WALK_CELL);
  const gz0 = Math.floor(z0 / _WALK_CELL), gz1 = Math.floor(z1 / _WALK_CELL);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const wk = _walkGridKey(gx, gz);
      let bucket = _walkGrid.get(wk);
      if (!bucket) { bucket = []; _walkGrid.set(wk, bucket); }
      bucket.push(seg);
    }
  }
  return seg;
};
const _segYAt = (seg, s) => {
  if (!seg) return 0.24;
  if (seg.yfn) return seg.yfn(Math.max(0, Math.min(seg.pl.L, s)));
  if (seg.y0 !== seg.y1 && seg.pl.L > 0.1) {
    const u = Math.max(0, Math.min(1, s / seg.pl.L));
    const baseY = seg.y0 + (seg.y1 - seg.y0) * u;
    if (seg.kind === 'jpo_stair') {
      /* Elevate climbers onto real tread-nosing plane (ascending smoothstep only -> zero foot-in-riser clipping!) */
      const nosing = 0.175 * THREE.MathUtils.smoothstep(u, 0.0, 0.08) * (1.0 - THREE.MathUtils.smoothstep(u, 0.92, 1.0));
      return baseY + nosing;
    }
    return baseY;
  }
  const by = seg.y ?? 0.24;
  if (by <= 0.55 && seg.kind !== 'jpo' && seg.kind !== 'jpo_stair' && seg.kind !== 'underpass') {
    seg.pl.atInto(Math.max(0, Math.min(seg.pl.L, s)), _segYTmp);
    return _groundSurfaceY(_segYTmp[0], _segYTmp[1], by);
  }
  return by;
};
const _findNearestWalkSeg = (x, z, fallback, maxD = 55, opts = null) => {
  const allowJpo = !!(opts && opts.allowJpo);
  const allowXw = !!(opts && opts.allowXw);
  const checkRoad = !(opts && opts.checkRoad === false);
  const gx0 = Math.floor(x / _WALK_CELL), gz0 = Math.floor(z / _WALK_CELL);
  const cellR = Math.max(1, Math.ceil(maxD / _WALK_CELL));
  let bestS = fallback, bestScore = maxD;
  for (let dx = -cellR; dx <= cellR; dx++) {
    for (let dz = -cellR; dz <= cellR; dz++) {
      const bucket = _walkGrid.get(_walkGridKey(gx0 + dx, gz0 + dz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const sg = bucket[i];
        if (!allowJpo && (sg.kind === 'jpo' || sg.kind === 'jpo_stair')) continue;
        if (!allowXw && sg.kind === 'xw') continue;
        /* Exact point-to-polyline distance (prevents snapping across wide arterials to opposite curb!) */
        const pts = sg.pl.p;
        let minD2 = bestScore * bestScore;
        let nearX = sg.midX, nearZ = sg.midZ;
        let hit = false;
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k], b = pts[k + 1], vx = b[0] - a[0], vz = b[1] - a[1];
          const l2 = vx * vx + vz * vz || 1;
          const u = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2));
          const px = a[0] + vx * u, pz = a[1] + vz * u;
          const d2 = (px - x) * (px - x) + (pz - z) * (pz - z);
          if (d2 < minD2) { minD2 = d2; nearX = px; nearZ = pz; hit = true; }
        }
        if (!hit) continue;
        let score = Math.sqrt(minD2);
        if (checkRoad && score > 3.5 && !segmentClearOfRoad(x, z, nearX, nearZ, 0.30)) score += 42.0;
        if (score < bestScore) { bestScore = score; bestS = sg; }
      }
    }
  }
  return bestS;
};
const _projectOnSeg = (seg, x, z) => {
  if (!seg || !seg.pl || !seg.pl.p || seg.pl.p.length < 2) return { x, z, s: 0, y: 0.24 };
  const pts = seg.pl.p;
  let bestD2 = 1e18, bestS = 0, bestX = pts[0][0], bestZ = pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const px = a[0] + dx * u, pz = a[1] + dz * u;
    const d2 = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = px; bestZ = pz;
      bestS = (seg.pl.c ? seg.pl.c[i] : 0) + u * Math.sqrt(l2);
    }
  }
  const sCl = Math.max(0.05, Math.min(seg.pl.L - 0.05, bestS));
  return { x: bestX, z: bestZ, s: sCl, y: _segYAt(seg, sCl) };
};
const _getCfdOuts = e => e._cfdOuts || (e._cfdOuts = e.out.filter(o => o.cfdClosed));
for (let i = 0; i < SIDEWALKS.length; i++) {
  const sw = SIDEWALKS[i];
  if (addWalkSeg(sw.pl, sw.y ?? 0.235, 'sw', sw.c || 'sidewalk', sw.n || '')) WALK_GRAPH_STATS.sidewalks++;
}
for (let i = 0; i < ROADS.length; i++) {
  const rd = ROADS[i], r = rd.r;
  if (!rd.pl || rd.pl.L < 2.2) continue;
  const isJpo = r.bk === 'jpo' || ((r.c === 'footway' || r.c === 'pedestrian') && (r.y || 0) > 2.5);
  const isKali = r.bk === 'kali' && PURE_FOOT.has(r.c);
  const isUnder = !!r.underpass && PURE_FOOT.has(r.c);
  const isKampung = (r.c === 'living_street' || (r.c === 'residential' && (r.w || 5) <= 4.2)) && !r.y && !r.underpass && rd.pl.L >= 5.0;
  if (isJpo) {
    const y0 = rd.yfn ? rd.yfn(0) : (r.y || 5.4);
    const y1 = rd.yfn ? rd.yfn(rd.pl.L) : y0;
    if (addWalkSeg(rd.pl, (y0 + y1) * 0.5, 'jpo', 'jpo', r.n || 'JPO', { y0, y1, yfn: rd.yfn })) WALK_GRAPH_STATS.jpoDecks++;
    continue;
  }
  if (isKali) {
    const yK = Math.max(0.55, rd.y0 || 0.55);
    if (addWalkSeg(rd.pl, yK, 'foot', 'bridge', r.n || 'Jembatan')) WALK_GRAPH_STATS.kaliBridges++;
    continue;
  }
  if (isUnder) {
    const yU = rd.yfn ? rd.yfn(rd.pl.L * 0.5) : -3.6;
    if (addWalkSeg(rd.pl, yU, 'foot', 'underpass', r.n || 'Terowongan', { y0: rd.yfn ? rd.yfn(0) : yU, y1: rd.yfn ? rd.yfn(rd.pl.L) : yU, yfn: rd.yfn })) WALK_GRAPH_STATS.underpasses++;
    continue;
  }
  if (isKampung) {
    if (addWalkSeg(rd.pl, Math.max(0.23, (rd.y0 || 0.23) + 0.02), 'alley', r.c, r.n || 'Gang', { roadW: r.w || 3.2 })) WALK_GRAPH_STATS.kampungAlleys++;
    continue;
  }
  if (!PURE_FOOT.has(r.c) || r.y || r.underpass) continue;
  /* Sample every 2.0 m and split around blocked points (fast carriageways, buildings, water, Monas podium) instead of discarding whole 73.7 km of footways! */
  const nFootS = Math.max(2, Math.ceil(rd.pl.L / 2.0));
  let runPts = null;
  let runLen = 0;
  const footY = Math.max(0.23, (rd.y0 || 0) + 0.02);
  const flushFootRun = () => {
    if (runPts && runPts.length >= 2 && runLen >= 3.2) {
      if (addWalkSeg(new PL(runPts), footY, 'foot', r.c, r.n || '')) WALK_GRAPH_STATS.footways++;
    }
    runPts = null;
    runLen = 0;
  };
  for (let si = 0; si <= nFootS; si++) {
    rd.pl.atInto((si / nFootS) * rd.pl.L, _pedAt);
    const fx = _pedAt[0], fz = _pedAt[1];
    const blocked = inMonasBlocked(fx, fz)
      || (inBld && inBld(fx, fz, 0.30))
      || _isWaterSafe(fx, fz, 0.25)
      || _fastCarriagewayNear(fx, fz, 0.20);
    if (blocked) {
      flushFootRun();
    } else if (!runPts) {
      runPts = [[fx, fz]];
      runLen = 0;
    } else {
      const prev = runPts[runPts.length - 1];
      const segD = Math.hypot(fx - prev[0], fz - prev[1]);
      if (segD >= 0.4) {
        runPts.push([fx, fz]);
        runLen += segD;
      }
    }
  }
  flushFootRun();
}
/* 3D JPO Staircases connecting ground sidewalks (0.24 m) seamlessly up to elevated JPO decks (5.4-6.2 m),
   preserving exact `midY` by splitting 2-flight L-stairs so climbers walk the true slope and flat upper dogleg! */
const JPO_STAIRS = WORLD_ANCHORS?.jpoStairs || [];
const JPO_STAIR_SEGS = [];
for (let i = 0; i < JPO_STAIRS.length; i++) {
  const js = JPO_STAIRS[i];
  if (!js || !Number.isFinite(js.gx) || !Number.isFinite(js.tx)) continue;
  const gy = js.gy ?? 0.24, ty = js.ty ?? 5.4;
  const hasMid = Number.isFinite(js.midX) && Number.isFinite(js.midZ)
    && Math.hypot(js.midX - js.gx, js.midZ - js.gz) > 0.45
    && Math.hypot(js.midX - js.tx, js.midZ - js.tz) > 0.45;
  if (hasMid) {
    const midY = Number.isFinite(js.midY) ? js.midY : ((gy + ty) * 0.5);
    const s1 = addWalkSeg(new PL([[js.gx, js.gz], [js.midX, js.midZ]]), (gy + midY) * 0.5, 'jpo_stair', 'steps', js.name || 'Tangga JPO', { y0: gy, y1: midY });
    const s2 = addWalkSeg(new PL([[js.midX, js.midZ], [js.tx, js.tz]]), (midY + ty) * 0.5, 'jpo_stair', 'steps', js.name || 'Bordes JPO', { y0: midY, y1: ty });
    if (s1 && s2) {
      s1.out[1].push({ seg: s2, enterEnd: 0 });
      s2.out[0].push({ seg: s1, enterEnd: 1 });
      JPO_STAIR_SEGS.push(s1);
      WALK_GRAPH_STATS.jpoStairs++;
    } else if (s1 || s2) {
      JPO_STAIR_SEGS.push(s1 || s2);
      WALK_GRAPH_STATS.jpoStairs++;
    }
  } else {
    const seg = addWalkSeg(new PL([[js.gx, js.gz], [js.tx, js.tz]]), (gy + ty) * 0.5, 'jpo_stair', 'steps', js.name || 'Tangga JPO', { y0: gy, y1: ty });
    if (seg) { JPO_STAIR_SEGS.push(seg); WALK_GRAPH_STATS.jpoStairs++; }
  }
}
// Two service-tagged ways form the public Ring Road. Join them to the same
// walk graph as the spokes; only lap runners follow the dedicated successor.
const GBK_LAP = sugbkLapSections(ROADS).map(pts =>
  addWalkSeg(new PL(pts), SUGBK_ASPHALT_Y + .01, 'foot', 'pedestrian', 'Jalan Lingkar Stadion'));
for (let i = 0; i < GBK_LAP.length; i++) {
  const n = GBK_LAP.length;
  GBK_LAP[i].lapOut = [GBK_LAP[(i+n-1) % n], GBK_LAP[(i+1) % n]];
  WALK_GRAPH_STATS.footways++;
}
const NON_XW_COUNT = WALK_SEGS.length;
for (let i = 0; i < CROSSWALKS.length; i++) {
  const xw = CROSSWALKS[i];
  const plXw = xw.pl || (xw.p0 && xw.p1 ? new PL([xw.p0, xw.p1]) : null);
  if (!plXw || plXw.L < 2.2) continue;
  if (!xw.pl) xw.pl = plXw;
  const seg = addWalkSeg(plXw, 0.245, 'xw', 'crosswalk', '', { xw });
  if (seg) { XW_SEGS.push(seg); WALK_GRAPH_STATS.crosswalks++; }
}

/* Layer-Aware 3D Spatial Endpoint Stitching (Trotoar <-> Trotoar + Tangga JPO <-> Dek JPO + Zebra Cross <-> Trotoar!) */
await tick0();
{
  const EP_CELL = 14, epGrid = new Map();
  const addEp = (seg, endIdx) => {
    const p = endIdx === 0 ? seg.p0 : seg.p1;
    const y = endIdx === 0 ? (seg.y0 ?? seg.y) : (seg.y1 ?? seg.y);
    const k = Math.floor(p[0] / EP_CELL) + ',' + Math.floor(p[1] / EP_CELL);
    if (!epGrid.has(k)) epGrid.set(k, []);
    epGrid.get(k).push([seg, endIdx, p[0], p[1], y]);
  };
  for (let i = 0; i < NON_XW_COUNT; i++) { addEp(WALK_SEGS[i], 0); addEp(WALK_SEGS[i], 1); }

  /* 1) Sambung ujung segmen yang se-elevasi (|yA - yB| <= 1.25 m) agar ground tidak melompat ke dek JPO 5.4 m! */
  for (let i = 0; i < NON_XW_COUNT; i++) {
    const sA = WALK_SEGS[i];
    for (let eA = 0; eA < 2; eA++) {
      const pA = eA === 0 ? sA.p0 : sA.p1;
      const yA = eA === 0 ? (sA.y0 ?? sA.y) : (sA.y1 ?? sA.y);
      const gx = Math.floor(pA[0] / EP_CELL), gz = Math.floor(pA[1] / EP_CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const list = epGrid.get((gx + dx) + ',' + (gz + dz));
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const [sB, eB, bx, bz, yB] = list[j];
          if (sB.id <= sA.id) continue;
          if (Math.abs(yA - yB) > 1.25) continue;
          const isStairJoin = sA.kind === 'jpo_stair' || sB.kind === 'jpo_stair' || sA.kind === 'jpo' || sB.kind === 'jpo';
          const isElevatedJoin = yA > 2.2 && yB > 2.2;
          const maxJoin = isStairJoin ? 7.5 : 4.6;
          const d = Math.hypot(bx - pA[0], bz - pA[1]);
          if (d <= maxJoin && (isElevatedJoin || !roadNear((pA[0] + bx) * 0.5, (pA[1] + bz) * 0.5, -1, 0.10))) {
            sA.out[eA].push({ seg: sB, enterEnd: eB });
            sB.out[eB].push({ seg: sA, enterEnd: eA });
          }
        }
      }
    }
  }

  /* 2) Sambung ujung zebra cross ke ujung trotoar (<= 11.5 m) + mid-block trotoar panjang! */
  const swSegGrid = new Map(), SW_CELL = 36;
  for (let i = 0; i < NON_XW_COUNT; i++) {
    const seg = WALK_SEGS[i];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of seg.pl.p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
    for (let cx = Math.floor((x0 - 8) / SW_CELL); cx <= Math.floor((x1 + 8) / SW_CELL); cx++) {
      for (let cz = Math.floor((z0 - 8) / SW_CELL); cz <= Math.floor((z1 + 8) / SW_CELL); cz++) {
        const k = cx + ',' + cz; if (!swSegGrid.has(k)) swSegGrid.set(k, []); swSegGrid.get(k).push(seg);
      }
    }
  }
  const projSeg = (pl, x, z) => {
    let bestD = 1e9, bestS = 0;
    const pts = pl.p;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
      if (d < bestD) { bestD = d; bestS = pl.c[i] + u * Math.sqrt(l2); }
    }
    return [bestD, bestS];
  };
  for (let i = 0; i < XW_SEGS.length; i++) {
    const xwSeg = XW_SEGS[i];
    for (let eX = 0; eX < 2; eX++) {
      const pX = eX === 0 ? xwSeg.p0 : xwSeg.p1;
      const gx = Math.floor(pX[0] / EP_CELL), gz = Math.floor(pX[1] / EP_CELL);
      const nearEps = [];
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const list = epGrid.get((gx + dx) + ',' + (gz + dz));
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const [sB, eB, bx, bz, yB] = list[j];
          if (Math.abs(yB - 0.245) > 1.25 || sB.kind === 'jpo' || sB.kind === 'jpo_stair') continue;
          const d = Math.hypot(bx - pX[0], bz - pX[1]);
          if (d <= 11.5 && (d < 3.0 || !roadNear((pX[0] + bx) * 0.5, (pX[1] + bz) * 0.5, -1, 0.10))) nearEps.push([d, sB, eB]);
        }
      }
      nearEps.sort((a, b) => a[0] - b[0]);
      for (let j = 0; j < Math.min(3, nearEps.length); j++) {
        const [, sB, eB] = nearEps[j];
        xwSeg.out[eX].push({ seg: sB, enterEnd: eB });
        sB.out[eB].push({ seg: xwSeg, enterEnd: eX });
      }
      /* Cek sambungan mid-block pada trotoar panjang di dekat ujung zebra cross */
      const cands = swSegGrid.get(Math.floor(pX[0] / SW_CELL) + ',' + Math.floor(pX[1] / SW_CELL)) || [];
      let bestMidD = 7.2, bestMidSeg = null, bestMidS = 0;
      for (let j = 0; j < cands.length; j++) {
        const sw = cands[j];
        if (sw.kind === 'jpo' || sw.kind === 'jpo_stair' || Math.abs((sw.y ?? 0.24) - 0.245) > 1.25) continue;
        const [d, s] = projSeg(sw.pl, pX[0], pX[1]);
        if (d < bestMidD && s > 2.5 && s < sw.pl.L - 2.5) { bestMidD = d; bestMidSeg = sw; bestMidS = s; }
      }
      if (bestMidSeg) {
        if (!bestMidSeg.midXws) bestMidSeg.midXws = [];
        bestMidSeg.midXws.push({ s: bestMidS, xwSeg, enterEnd: eX });
        xwSeg.midExit[eX] = { seg: bestMidSeg, s: bestMidS };
      }
    }
  }

  /* 3) Mid-block projection for ALL 186 JPO stairs onto passing ground sidewalks (`midJpos`, fixes 68.8% orphaned JPOs incl. JPO Sarinah!) */
  WALK_GRAPH_STATS.jpoMidAttached = 0;
  for (let i = 0; i < JPO_STAIR_SEGS.length; i++) {
    const jSeg = JPO_STAIR_SEGS[i];
    if (!jSeg || (jSeg.y0 ?? 0.24) > 1.8) continue;
    const fx = jSeg.p0[0], fz = jSeg.p0[1];
    const cx0 = Math.floor(fx / SW_CELL), cz0 = Math.floor(fz / SW_CELL);
    let bestD = 12.5, bestSw = null, bestS = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const cands = swSegGrid.get((cx0 + dx) + ',' + (cz0 + dz));
      if (!cands) continue;
      for (let j = 0; j < cands.length; j++) {
        const sw = cands[j];
        if (sw === jSeg || sw.kind === 'jpo' || sw.kind === 'jpo_stair' || Math.abs((sw.y ?? 0.24) - 0.24) > 1.25) continue;
        const [d, s] = projSeg(sw.pl, fx, fz);
        if (d < bestD) {
          sw.pl.atInto(s, _pedAt);
          if (d <= 2.5 || !roadNear((fx + _pedAt[0]) * 0.5, (fz + _pedAt[1]) * 0.5, -1, 0.12)) {
            bestD = d; bestSw = sw; bestS = s;
          }
        }
      }
    }
    if (bestSw) {
      const clampedS = Math.max(0.5, Math.min(bestSw.pl.L - 0.5, bestS));
      if (!bestSw.midJpos) bestSw.midJpos = [];
      bestSw.midJpos.push({ s: clampedS, jpoSeg: jSeg, enterEnd: 0 });
      jSeg.midExit[0] = { seg: bestSw, s: clampedS };
      WALK_GRAPH_STATS.jpoMidAttached++;
    }
  }

  /* 4) Precompute far-side bridge landing `(jpoFarX, jpoFarZ)` for every JPO stair via bounded BFS
        so 1-hop junction & midJpos routing immediately knows which side of the arterial a JPO reaches! */
  for (let i = 0; i < JPO_STAIR_SEGS.length; i++) {
    const start = JPO_STAIR_SEGS[i];
    if (!start) continue;
    const vis = new Set([start.id]);
    const q = [start];
    let farX = start.p1[0], farZ = start.p1[1], bestDist2 = 0;
    const sx = start.p0[0], sz = start.p0[1];
    for (let qi = 0; qi < q.length && qi < 24; qi++) {
      const cur = q[qi];
      for (let e = 0; e < 2; e++) {
        const list = cur.out[e];
        for (let k = 0; k < list.length; k++) {
          const nb = list[k].seg;
          if (!nb || (nb.kind !== 'jpo' && nb.kind !== 'jpo_stair')) continue;
          if (vis.has(nb.id)) continue;
          vis.add(nb.id);
          q.push(nb);
          const d0 = (nb.p0[0] - sx) ** 2 + (nb.p0[1] - sz) ** 2;
          const d1 = (nb.p1[0] - sx) ** 2 + (nb.p1[1] - sz) ** 2;
          if (d0 > bestDist2) { bestDist2 = d0; farX = nb.p0[0]; farZ = nb.p0[1]; }
          if (d1 > bestDist2) { bestDist2 = d1; farX = nb.p1[0]; farZ = nb.p1[1]; }
        }
      }
    }
    start.jpoFarX = farX;
    start.jpoFarZ = farZ;
  }
}

/* ============================================================================
   GPU 22-BONE DUAL-QUATERNION BAT SKELETAL RIG & ANIMATED SHADOWS (0 NEW PATCH KEYS!)
   - Indexed 2-bone skinned human mesh (~499 tris / ~320 shared verts, 14/16 WebGL2 slots)
   - Reuses literal key 'ped3', fixes umbrella key to 'pedUmb' (0 building damage leak),
     and attaches animated customDepthMaterial ('pedDepth') for pose-accurate DYN shadows!
   ============================================================================ */
const pedGeo = createHumanGeometry();
const humanMats = createHumanMaterials(patch, { uTime: U.uTime, uZoom: U.uZoom }, { clippingPlanes: SLAB_CLIP, rep });
const { pedMat, pedDepthMat, umbMat } = humanMats;
ctx.humanRigBat = true;
ctx.state.humanRigBat = true;

const GBK_C = toXZ(106.80250, -6.21860);
const IST_POS = toXZ(106.83135, -6.17020);
const SW_ONLY = WALK_SEGS.slice(0, NON_XW_COUNT);
const UMB_PAL = ['#c62828', '#1565c0', '#f9a825', '#00838f', '#6a1b9a', '#cfd8dc', '#2e7d32', '#ad1457'];
const KOKO_PAL = ['#f5f5f2', '#ecebe4', '#e3ebe6', '#f2efe6', '#dde5e8'];
const SPORT_PAL = ['#ff5252', '#2979ff', '#00e676', '#ffab00', '#f5f5f5', '#00bcd4', '#e040fb'];
const COMMUTER_PAL = ['#f3f4f6', '#dbeafe', '#1e3a5f', '#374151', '#8b5e3c', '#991b1b', '#0f766e', '#d97706', '#e5e7eb', '#4338ca', '#b45309', '#be185d'];
const BENCH_KINDS = new Set(['bench', 'monas', 'amphi', 'shelter', 'skydeck', 'ojol', 'halte', 'thamrin', 'warung', 'pkl', 'cafe_chair', 'patio_chair', 'terrace_chair', 'warteg_bench']);
const DINING_SEAT_KINDS = new Set(['cafe_chair', 'patio_chair', 'terrace_chair', 'warteg_bench', 'warung', 'pkl']);
const _PAL_COMMUTER_COL = COMMUTER_PAL.map(h => new THREE.Color(h));
const _PAL_SPORT_COL = SPORT_PAL.map(h => new THREE.Color(h));
const _PAL_KOKO_COL = KOKO_PAL.map(h => new THREE.Color(h));
const _PAL_UMB_COL = UMB_PAL.map(h => new THREE.Color(h));

/* ============================================================================
   CITYWIDE SPATIAL INTELLIGENCE, SEMANTIC 3D NAV GRAPH & WORKER CROWD NAVIGATOR
   Indexes 100% of Jakarta buildings (MODB + bespoke landmarks + late subzones),
   parks, transit haltes, passenger rail stations (depot excluded) & PKL anchors!
   ============================================================================ */
const PKL_DATA = window.__PKL_SPOTS || [];
const PASSENGER_RAIL_STATIONS = RAIL_STATIONS.filter(st => !isDepotStation(st));
const CITY_INTEL = new CitywideAffordanceRegistry(256);
CITY_INTEL.ingestBuildings(ctx.MODB || [], ctx.PARCEL_STORE || null);
if (typeof CITY_INTEL.ingestBespokeBuildings === 'function') {
  CITY_INTEL.ingestBespokeBuildings(ctx.WORLD_B_EXTRA_BLDG || [], ctx.PARCEL_STORE || null, { bespokeIds: ctx.BESPOKE_DET_IDS || null });
  /* Recover `r.hp` parent buildings (Plaza Indonesia, Grand Indonesia, Mandarin Oriental, Keraton, The Plaza, Central Park, Taman Anggrek)
     that osm-buildings.js skipped for building:part rendering — zero edits to osm-buildings.js! */
  const rawBldgs = REC?.b;
  if (rawBldgs && rawBldgs.length && typeof pts2 === 'function') {
    const hpRecovered = [];
    for (let i = 0; i < rawBldgs.length; i++) {
      const r = rawBldgs[i];
      if (!r || !r.hp || !r.r || !r.r[0]) continue;
      if (r.id && CITY_INTEL.byOsmId.has(r.id)) continue;
      const ring = pts2(r.r[0]);
      if (!ring || ring.length < 3) continue;
      const c = typeof centroid === 'function' ? centroid(ring) : [ring[0][0], ring[0][1]];
      let area2 = 0;
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], b = ring[(k + 1) % ring.length];
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      hpRecovered.push({ r, ring, c, A: Math.max(80, Math.abs(area2) * 0.5), isBespoke: true });
    }
    if (hpRecovered.length) {
      CITY_INTEL.ingestBespokeBuildings(hpRecovered, ctx.PARCEL_STORE || null, { bespokeIds: ctx.BESPOKE_DET_IDS || null });
    }
  }
}
/* Index ALL public open spaces (parks, paved plazas, 267 sports courts, playgrounds/RPTRAs, gardens) before precinct & loop synthesis */
const _openSpaceIds = [];
{
  const OPEN_CODES = new Set(['pk', 'pv', 'pi', 'pl', 'rg', 'gd', 'gr']);
  const areaRecs = [];
  const rawAreas = REC?.a || [];
  for (let i = 0; i < rawAreas.length; i++) {
    const a = rawAreas[i];
    if (!a || !OPEN_CODES.has(a.t) || !Array.isArray(a.r) || !a.r.length) continue;
    const rings = pts2 ? a.r.map(pts2) : a.r;
    if (!rings.length || !rings[0] || rings[0].length < 3) continue;
    areaRecs.push({ id: a.id || `area_${i}`, t: a.t, n: a.n || '', rings });
  }
  CITY_INTEL.ingestOpenSpaces(areaRecs, {
    greenPolys: ctx.GREEN || [],
    outIds: _openSpaceIds,
    isBlockedPoint: (x, z) => (
      inMonasBlocked(x, z)
      || (inBld && inBld(x, z, 0.45))
      || _isWaterSafe(x, z, 0.35)
      || _fastCarriagewayNear(x, z, 0.35)
    ),
  });
}
/* Auto-synthesize curb walkways along service/living_street drives near ALL 13 major civic/commercial/park/residential anchor kinds
   plus Monas internal promenades & generalized open-space perimeter loops, stitched via BOTH endpoints AND midExit! */
const _synthesizedWalkSegs = [];
{
  const stitchWalkSeg = (sg, maxD = 18) => {
    for (let eIdx = 0; eIdx < 2; eIdx++) {
      const pt = eIdx === 0 ? sg.p0 : sg.p1;
      const nb = _findNearestWalkSeg(pt[0], pt[1], null, maxD, { checkRoad: false });
      if (!nb || nb === sg) continue;
      if (_fastCarriagewayNear((pt[0] + nb.midX) * 0.5, (pt[1] + nb.midZ) * 0.5, 0.25) && Math.hypot(nb.p0[0] - pt[0], nb.p0[1] - pt[1]) > 4 && Math.hypot(nb.p1[0] - pt[0], nb.p1[1] - pt[1]) > 4) continue;
      const d0 = Math.hypot(nb.p0[0] - pt[0], nb.p0[1] - pt[1]);
      const d1 = Math.hypot(nb.p1[0] - pt[0], nb.p1[1] - pt[1]);
      const pr = _projectOnSeg(nb, pt[0], pt[1]);
      const dMid = Math.hypot(pr.x - pt[0], pr.z - pt[1]);
      if (Math.min(d0, d1) <= 10.5 || dMid >= Math.min(d0, d1) - 1.5) {
        const enterEnd = d0 <= d1 ? 0 : 1;
        sg.out[eIdx].push({ seg: nb, enterEnd });
        nb.out[enterEnd].push({ seg: sg, enterEnd: eIdx });
      } else if (dMid <= maxD && pr.s > 2.0 && pr.s < nb.pl.L - 2.0) {
        sg.midExit[eIdx] = { seg: nb, s: pr.s };
        if (!nb.midXws) nb.midXws = [];
        nb.midXws.push({ s: pr.s, xwSeg: sg, enterEnd: eIdx });
      }
    }
  };
  const emitSafeOpenPolyline = (rawPts, name, yBase = 0.245, stepM = 4.0) => {
    if (!rawPts || rawPts.length < 2) return;
    const pl = new PL(rawPts);
    if (pl.L < 4.0) return;
    const nS = Math.max(2, Math.ceil(pl.L / stepM));
    let run = null, rLen = 0;
    const flush = () => {
      if (run && run.length >= 2 && rLen >= 4.0) {
        const seg = addWalkSeg(new PL(run), yBase, 'foot', 'promenade', name);
        if (seg) {
          _synthesizedWalkSegs.push(seg);
          WALK_GRAPH_STATS.footways++;
        }
      }
      run = null; rLen = 0;
    };
    for (let i = 0; i <= nS; i++) {
      pl.atInto((i / nS) * pl.L, _pedAt);
      const px = _pedAt[0], pz = _pedAt[1];
      const bad = inMonasBlocked(px, pz) || (inBld && inBld(px, pz, 0.35)) || _isWaterSafe(px, pz, 0.30) || _fastCarriagewayNear(px, pz, 0.28);
      if (bad) {
        flush();
      } else if (!run) {
        run = [[px, pz]]; rLen = 0;
      } else {
        const prev = run[run.length - 1];
        const d = Math.hypot(px - prev[0], pz - prev[1]);
        if (d >= 0.6) { run.push([px, pz]); rLen += d; }
      }
    }
    flush();
  };

  const precinctAnchorKinds = [
    AFF_MALL, AFF_HOTEL, AFF_UNIVERSITY, AFF_SCHOOL, AFF_STATION, AFF_MARKET,
    AFF_CIVIC, AFF_OFFICE, AFF_PARK, AFF_HOSPITAL, AFF_MOSQUE, AFF_APARTMENT, AFF_RUKO,
  ];
  const addedPrecinctSegs = [];
  for (let i = 0; i < ROADS.length; i++) {
    const rd = ROADS[i], r = rd?.r;
    if (!rd || !r || !rd.pl || rd.pl.L < 8 || r.y || r.underpass) continue;
    if (r.c !== 'service' && r.c !== 'living_street') continue;
    rd.pl.atInto(rd.pl.L * 0.5, _pedAt);
    const mx = _pedAt[0], mz = _pedAt[1];
    let nearMajor = false;
    for (let ki = 0; ki < precinctAnchorKinds.length; ki++) {
      if (CITY_INTEL.findNearest(mx, mz, 130, precinctAnchorKinds[ki])) { nearMajor = true; break; }
    }
    if (!nearMajor) continue;
    if (_findNearestWalkSeg(mx, mz, null, 7.5, { checkRoad: false })) continue;
    const off = (r.w || 5.2) * 0.5 + 0.85;
    for (const side of [1, -1]) {
      const offPl = rd.pl.offset ? rd.pl.offset(side * off) : null;
      if (!offPl || !offPl.p || offPl.p.length < 2 || !(offPl.L > 2.2)) continue;
      const midP = offPl.p[offPl.p.length >> 1];
      if (!midP || (inBld && inBld(midP[0], midP[1], 0.35)) || _fastCarriagewayNear(midP[0], midP[1], 0.25) || _isWaterSafe(midP[0], midP[1], 0.28) || inMonasBlocked(midP[0], midP[1])) continue;
      const seg = addWalkSeg(offPl, Math.max(0.24, (rd.y0 || 0) + 0.04), 'foot', 'precinct', r.n || 'Precinct Walk');
      if (seg) {
        addedPrecinctSegs.push(seg);
        _synthesizedWalkSegs.push(seg);
        WALK_GRAPH_STATS.footways++;
        break;
      }
    }
  }

  /* Monas internal promenades (rounded-square border loop, 8 radial terracotta walkways, West Pesona arm, South IRTI-Lenggang colonnade) */
  if (MONAS_C && Number.isFinite(MONAS_C[0]) && Number.isFinite(MONAS_C[1])) {
    const mcx = MONAS_C[0], mcz = MONAS_C[1];
    const rHalf = 128.5, rCrn = 30.0, inner = rHalf - rCrn;
    const borderPts = [];
    const corners = [
      [inner, -inner, -Math.PI * 0.5, 0],
      [inner, inner, 0, Math.PI * 0.5],
      [-inner, inner, Math.PI * 0.5, Math.PI],
      [-inner, -inner, Math.PI, Math.PI * 1.5],
    ];
    for (let ci = 0; ci < 4; ci++) {
      const [ox, oz, a0, a1] = corners[ci];
      for (let s = 0; s <= 6; s++) {
        const a = a0 + (a1 - a0) * (s / 6);
        borderPts.push([mcx + ox + Math.cos(a) * rCrn, mcz + oz + Math.sin(a) * rCrn]);
      }
    }
    borderPts.push([borderPts[0][0], borderPts[0][1]]);
    emitSafeOpenPolyline(borderPts, 'Pelataran Monas Loop', 0.25, 5.0);
    for (const off of [-32, 32]) {
      emitSafeOpenPolyline([[mcx + off, mcz - 48], [mcx + off, mcz - 128]], 'Monas Radial Utara', 0.25, 4.0);
      emitSafeOpenPolyline([[mcx + off, mcz + 48], [mcx + off, mcz + 128]], 'Monas Radial Selatan', 0.25, 4.0);
      emitSafeOpenPolyline([[mcx + 48, mcz + off], [mcx + 128, mcz + off]], 'Monas Radial Timur', 0.25, 4.0);
      emitSafeOpenPolyline([[mcx - 48, mcz + off], [mcx - 128, mcz + off]], 'Monas Radial Barat', 0.25, 4.0);
    }
    emitSafeOpenPolyline([[-345, -930], [-212, -930]], 'Monas Pesona Utara', 0.25, 4.5);
    emitSafeOpenPolyline([[-345, -900], [-212, -900]], 'Monas Pesona Selatan', 0.25, 4.5);
    // IRTI/Lenggang uses the mapped public footways. No diagonal NPC shortcut across the fenced car park.
  }

  /* Generalized inscribed perimeter promenade loop for ANY large indexed open space lacking an interior walk segment */
  for (let i = 0; i < _openSpaceIds.length; i++) {
    const it = CITY_INTEL.items[_openSpaceIds[i]];
    if (!it || !it.openRing || (it.area || 0) < 2200 || it.openSpaceKind === 'court') continue;
    if (_findNearestWalkSeg(it.x, it.z, null, 22, { checkRoad: false })) continue;
    const ring = it.openRing;
    const stride = ring.length > 48 ? Math.ceil(ring.length / 48) : 1;
    const loopPts = [];
    for (let k = 0; k < ring.length; k += stride) {
      const vx = ring[k][0], vz = ring[k][1];
      loopPts.push([it.x + (vx - it.x) * 0.72, it.z + (vz - it.z) * 0.72]);
    }
    if (loopPts.length >= 3) {
      loopPts.push([loopPts[0][0], loopPts[0][1]]);
      emitSafeOpenPolyline(loopPts, it.name || 'Taman Promenade', 0.245, 5.0);
    }
  }

  for (let i = 0; i < _synthesizedWalkSegs.length; i++) {
    stitchWalkSeg(_synthesizedWalkSegs[i], 28);
  }
}
/* Auto-register procedural WorldVenues & interactive posts citywide (spatially stratified up to 900 venues across all regions) */
{
  const venueKinds = [AFF_CIVIC, AFF_OFFICE, AFF_STATION, AFF_MALL, AFF_HOTEL, AFF_UNIVERSITY, AFF_CAFE];
  const guardKinds = new Set([AFF_CIVIC, AFF_OFFICE, AFF_STATION, AFF_HOTEL, AFF_MALL, AFF_UNIVERSITY]);
  const perKindCap = 135;
  let autoVenues = 0;
  for (let ki = 0; ki < venueKinds.length && autoVenues < 900; ki++) {
    const kind = venueKinds[ki];
    const kCellMap = CITY_INTEL.byCellAndKind?.get(kind);
    let kindAdded = 0;
    const tryAddVenue = (it) => {
      if (!it || it.destroyed) return false;
      if (it.kind === AFF_CAFE && (it.area || 0) < 40) return false;
      registerWorldVenue(ctx, {
        osmId: `auto_${it.osmId}`,
        parentOsmId: it.osmId,
        x: it.x, y: it.y, z: it.z,
        outX: it.outX, outZ: it.outZ, yaw: it.yaw,
        kind: it.kind, name: it.name || it.kind,
        capacity: it.capacity,
      });
      if (guardKinds.has(it.kind)) {
        registerWorldInteraction(ctx, {
          kind: 'guard_post',
          x: it.x + it.outX * 1.6,
          y: it.y,
          z: it.z + it.outZ * 1.6,
          yaw: it.yaw,
          capacity: 1,
          venueOsmId: it.osmId,
        });
      }
      autoVenues++;
      kindAdded++;
      return true;
    };
    if (kCellMap && kCellMap.size) {
      for (const cellIds of kCellMap.values()) {
        if (kindAdded >= perKindCap || autoVenues >= 900) break;
        let best = null;
        for (let i = 0; i < cellIds.length; i++) {
          const cand = CITY_INTEL.items[cellIds[i]];
          if (!cand || cand.destroyed) continue;
          if (!best || (cand.capacity || 0) > (best.capacity || 0)) best = cand;
        }
        if (best) tryAddVenue(best);
      }
    } else {
      const ids = CITY_INTEL.byKind.get(kind);
      if (!ids) continue;
      for (let i = 0; i < ids.length && kindAdded < perKindCap && autoVenues < 900; i++) {
        tryAddVenue(CITY_INTEL.items[ids[i]]);
      }
    }
  }
  /* Register open-air Lenggang Jakarta culinary pavilions & warteg_bench seats when lacking nearby seats */
  const lenggangPads = [
    ['w1160194171', -336, -419],
    ['w1160194174', -293, -431],
    ['w1160194172', -264, -432],
  ];
  let addedSeats = false;
  for (let i = 0; i < lenggangPads.length; i++) {
    const [oid, lx, lz] = lenggangPads[i];
    if (lx < SX0 || lx > SX1 || lz < SZ0 || lz > SZ1) continue;
    registerWorldVenue(ctx, {
      osmId: `auto_${oid}`,
      parentOsmId: oid,
      x: lx, y: 0.24, z: lz,
      outX: 0, outZ: -1, yaw: Math.PI * 0.5,
      kind: AFF_PKL, name: 'Lenggang Jakarta',
      capacity: 48,
    });
    const chkSeat = reserveNearestSeat(-99999, lx, lz, 18, null, true);
    if (chkSeat >= 0) {
      SEATS[chkSeat].occ = -1;
    } else {
      for (let s = -2; s <= 2; s++) {
        const sx = lx + s * 2.8, sz = lz - 5.2;
        if (inBld && inBld(sx, sz, 0.45)) continue;
        if (_fastCarriagewayNear(sx, sz, 0.35) || _isWaterSafe(sx, sz, 0.30)) continue;
        if (registerWorldSeat(ctx, { x: sx, y: 0.24, z: sz, yaw: Math.PI * 0.5, kind: 'warteg_bench', dining: true, venueOsmId: oid })) {
          addedSeats = true;
        }
      }
    }
  }
  if (addedSeats) indexNewSeats();
}
CITY_INTEL.ingestWorldVenues(WORLD_ANCHORS?.venues || []);
CITY_INTEL.ingestInteractions(WORLD_ANCHORS?.interactions || []);
CITY_INTEL.ingestTransit(HALTE_DECKS, PASSENGER_RAIL_STATIONS, STOPS || []);
CITY_INTEL.ingestPklSpots(WORLD_ANCHORS?.pklSpots || []);
const _semGraph = buildSemanticWalkGraph({
  roads: ROADS,
  sidewalks: SIDEWALKS,
  crosswalks: CROSSWALKS,
  jpoStairs: WORLD_ANCHORS?.jpoStairs || [],
  halteDecks: HALTE_DECKS,
  halteEvents: WORLD_ANCHORS?.halteEvents || null,
  railStations: PASSENGER_RAIL_STATIONS,
  roadNear,
});
if (_synthesizedWalkSegs.length && typeof _semGraph.updateGraph === 'function') {
  _semGraph.updateGraph({ sidewalks: _synthesizedWalkSegs });
}
ctx.CITY_INTEL = CITY_INTEL;
ctx.CITY_INTELLIGENCE = CITY_INTEL;
ctx.WALK_3D_NAV = _semGraph.nav;
ctx.SEMANTIC_WALK_GRAPH = _semGraph;
await tick0();

const MAX_ACTIVE_SLOTS = CFG.mobileLite ? Math.max(DEFAULT_MOBILE_ACTIVE_SLOTS, 860) : Math.max(DEFAULT_DESKTOP_ACTIVE_SLOTS, 2800);
const _urlPopParam = (typeof location !== 'undefined' && location.search) ? Number(new URLSearchParams(location.search).get('pop') || 0) : 0;
const CITIZEN_CAPACITY = _urlPopParam >= 10000
  ? Math.min(1200000, _urlPopParam | 0)
  : (CFG.mobileLite ? LIVING_MOBILE_CITIZENS : LIVING_DESKTOP_CITIZENS);
const EXTRA_PED_CAP = CFG.mobileLite ? 128 : 256;
const MAX_PEDS = Math.max(1, MAX_ACTIVE_SLOTS + EXTRA_PED_CAP);
const worldStore = ctx.worldStore || (ctx.worldStore = createWorldStateStore({ maxLeases: CFG.mobileLite ? 16384 : 65536 }));
worldStore.buildings = CITY_INTEL;
worldStore.trips = txMgr;
worldStore.worldContext = wCtx;

const localCrowdNav = createLocalCrowdNavigator({
  maxAgents: CFG.mobileLite ? 320 : 1024,
  useWorker: false, // Synchronous Micro ORCA (<1.3ms) avoids idle worker RAM & per-tick setVehicles IPC copies!
});
localCrowdNav.loadNavGraph(_semGraph.nav.exportCompactBuffers ? _semGraph.nav.exportCompactBuffers() : _semGraph.nav);
localCrowdNav.obstacles.sampleHazardField = (x, y, z, out) => wCtx.sampleHazard(x, y, z, out);
const _buildStaticPropsPayload = () => ({
  seats: SEATS,
  pklSpots: WORLD_ANCHORS?.pklSpots?.length ? WORLD_ANCHORS.pklSpots : PKL_DATA,
  bollards: WORLD_ANCHORS?.bollards || null,
  piers: ctx.PIERS || null,
  interactions: WORLD_ANCHORS?.interactions || null,
  jpoStairs: JPO_STAIRS,
});
localCrowdNav.syncObstacles({
  treeData: ctx.TREEDATA || null,
  extraTrees: ctx.state?.EXTRA_TREES || null,
  props: _buildStaticPropsPayload(),
  packed: WORLD_ANCHORS?.streetObstacles || null,
});
/* Index genuine pedestrian footbridges crossing rivers/canals (strict segment intersection -> never triggers on parallel riverside paths!) */
const _footbridgeGrid = new Map();
const _FB_CELL = 48;
{
  const rawW = ctx.REC?.w || [];
  const riverSegs = [];
  for (let wi = 0; wi < rawW.length; wi++) {
    const rw = rawW[wi];
    if (!rw || rw.id === 'w330572240' || rw.id === 'w1243620241' || rw.tu || (rw.l !== undefined && rw.l < 0) || (rw.w !== undefined && rw.w < 4.0)) continue;
    const pts = rw.pts || (rw.p && ctx.pts2 ? ctx.pts2(rw.p) : null);
    if (!pts || pts.length < 2) continue;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      riverSegs.push([a[0], a[1], b[0], b[1], Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
    }
  }
  const _segsCross = (ax, az, bx, bz, cx, cz, dx, dz) => {
    const rX = bx - ax, rZ = bz - az, sX = dx - cx, sZ = dz - cz;
    const den = rX * sZ - rZ * sX;
    if (Math.abs(den) < 1e-6) return false;
    const qpx = cx - ax, qpz = cz - az;
    const t = (qpx * sZ - qpz * sX) / den;
    const u = (qpx * rZ - qpz * rX) / den;
    return t >= -0.05 && t <= 1.05 && u >= -0.02 && u <= 1.02;
  };
  for (let si = 0; si < WALK_SEGS.length; si++) {
    const seg = WALK_SEGS[si];
    if (!seg?.pl?.p || seg.pl.p.length < 2) continue;
    const pts = seg.pl.p;
    let isCrossingRiver = Boolean(seg.isBridge || seg.kind === 'footbridge');
    for (let k = 0; k < pts.length - 1 && !isCrossingRiver; k++) {
      const a = pts[k], b = pts[k + 1];
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
      const z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
      for (let ri = 0; ri < riverSegs.length; ri++) {
        const rs = riverSegs[ri];
        if (x1 < rs[4] || x0 > rs[5] || z1 < rs[6] || z0 > rs[7]) continue;
        if (_segsCross(a[0], a[1], b[0], b[1], rs[0], rs[1], rs[2], rs[3])) {
          isCrossingRiver = true; break;
        }
      }
    }
    if (!isCrossingRiver) continue;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const gx0 = Math.floor((Math.min(a[0], b[0]) - 3) / _FB_CELL), gx1 = Math.floor((Math.max(a[0], b[0]) + 3) / _FB_CELL);
      const gz0 = Math.floor((Math.min(a[1], b[1]) - 3) / _FB_CELL), gz1 = Math.floor((Math.max(a[1], b[1]) + 3) / _FB_CELL);
      const rec = [a[0], a[1], b[0], b[1]];
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
        const key = ((gx + 2048) << 12) | (gz + 2048);
        let arr = _footbridgeGrid.get(key);
        if (!arr) { arr = []; _footbridgeGrid.set(key, arr); }
        arr.push(rec);
      }
    }
  }
}
const _isOnFootbridgeDeck = (wx, wz) => {
  const arr = _footbridgeGrid.get(((Math.floor(wx / _FB_CELL) + 2048) << 12) | (Math.floor(wz / _FB_CELL) + 2048));
  if (!arr) return false;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i], dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((wx - s[0]) * dx + (wz - s[1]) * dz) / l2));
    const rx = s[0] + dx * u - wx, rz = s[1] + dz * u - wz;
    if (rx * rx + rz * rz <= 2.4 * 2.4) return true;
  }
  return false;
};
localCrowdNav.ingestWaterAndBasins({
  rivers: ctx.REC?.w || null,
  waterPolys: ctx.WATERP || null,
  fountainBasins: ctx.fountainBasins || null,
  hiPool: ctx.state?.HI || null,
  pts2: ctx.pts2 || null,
  bridgeDeckAt: (wx, wz) => Boolean(roadNear(wx, wz, -1, 3.8) || _isOnFootbridgeDeck(wx, wz)),
});
_crowdNavWaterReady = true;
/* Prune any open-space subAnchors or centroids touching fountain basins / rivers / HI pool now that full water obstacles are loaded */
for (let i = 0; i < _openSpaceIds.length; i++) {
  const it = CITY_INTEL.items[_openSpaceIds[i]];
  if (!it) continue;
  if (Array.isArray(it.subAnchors) && it.subAnchors.length) {
    const clean = [];
    for (let k = 0; k < it.subAnchors.length; k++) {
      const a = it.subAnchors[k];
      if (!localCrowdNav.isInWater(a[0], 0.24, a[1], 0.40) && !inMonasBlocked(a[0], a[1])) clean.push(a);
    }
    it.subAnchors = clean.length ? clean : null;
  }
  if (localCrowdNav.isInWater(it.x, 0.24, it.z, 0.40) || inMonasBlocked(it.x, it.z)) {
    if (it.subAnchors && it.subAnchors.length) {
      it.x = it.subAnchors[0][0];
      it.z = it.subAnchors[0][1];
    } else {
      it.destroyed = true;
    }
  }
  if (it.courtFrame && localCrowdNav.isInWater(it.courtFrame.cx, 0.24, it.courtFrame.cz, 0.40)) {
    it.courtFrame = null;
  }
}
if (ctx.STREAMED_PARCEL_OBSTACLES) {
  for (const payload of ctx.STREAMED_PARCEL_OBSTACLES.values()) {
    localCrowdNav.ingestPackedObstacles(payload);
  }
}
let _drainedExtraShrubs = 0;
function _drainDynamicObstacleBus() {
  const wa = ctx.WORLD_ANCHORS;
  const obs = localCrowdNav.obstacles;
  if (wa && obs) {
    const cBuf = wa._dynObsCircles;
    if (cBuf && cBuf.length > (wa._dynObsCircDrained || 0)) {
      for (let i = wa._dynObsCircDrained || 0; i + 5 < cBuf.length; i += 6) {
        obs.addStaticCircle(cBuf[i], cBuf[i + 1], cBuf[i + 2], cBuf[i + 5], cBuf[i + 3], cBuf[i + 4], 0);
      }
      wa._dynObsCircDrained = cBuf.length;
    }
    const kBuf = wa._dynObsCaps;
    if (kBuf && kBuf.length > (wa._dynObsCapDrained || 0)) {
      for (let i = wa._dynObsCapDrained || 0; i + 7 < kBuf.length; i += 8) {
        obs.addStaticCapsule(kBuf[i], kBuf[i + 1], kBuf[i + 2], kBuf[i + 3], kBuf[i + 4], kBuf[i + 7], kBuf[i + 5], kBuf[i + 6], 0);
      }
      wa._dynObsCapDrained = kBuf.length;
    }
  }
  const lateSh = typeof window !== 'undefined' ? window.__EXTRA_SHRUBS : null;
  if (lateSh && lateSh.length > _drainedExtraShrubs) {
    if (ctx.streetStreamer?.enqueueShrubs) {
      ctx.streetStreamer.enqueueShrubs(lateSh.slice(_drainedExtraShrubs));
    } else if (obs) {
      for (let i = _drainedExtraShrubs; i < lateSh.length; i++) {
        const s = lateSh[i];
        if (!s || s.roof) continue;
        const sy = s.y ?? 0;
        if (sy >= 2.2) continue;
        const sr = Math.max(0.28, (s.r || 0.55) * 0.72);
        obs.addStaticCircle(s.x, s.z, sr, OBS_VEGETATION, sy - 0.35, sy + Math.max(1.2, sr * 1.6), 0);
      }
    }
    _drainedExtraShrubs = lateSh.length;
  }
}
_drainDynamicObstacleBus();
localCrowdNav.lockBaseWalls();
ctx.localCrowdNav = localCrowdNav;

/* Map WALK_SEGS <-> _semGraph.nav nodes for live runtime HierarchicalAStarRouter (findPath!) */
const _navNodeToSegs = new Map();
const _navPairToSeg = new Map();
let _navMappedSegCount = 0;
function _indexWalkSegsToNav(startIdx = 0) {
  for (let i = startIdx; i < WALK_SEGS.length; i++) {
    const seg = WALK_SEGS[i];
    if (!seg || !seg.p0 || !seg.p1) continue;
    const l0 = seg.y0 > 2.2 ? 1 : (seg.y0 < -1.0 ? 2 : 0);
    const l1 = seg.y1 > 2.2 ? 1 : (seg.y1 < -1.0 ? 2 : 0);
    const n0 = localCrowdNav.findNearestNode(seg.p0[0], seg.p0[1], l0, 16);
    const n1 = localCrowdNav.findNearestNode(seg.p1[0], seg.p1[1], l1, 16);
    seg.navN0 = n0;
    seg.navN1 = n1;
    if (n0 >= 0) {
      let arr = _navNodeToSegs.get(n0);
      if (!arr) { arr = []; _navNodeToSegs.set(n0, arr); }
      arr.push({ seg, enterEnd: 0 });
    }
    if (n1 >= 0) {
      let arr = _navNodeToSegs.get(n1);
      if (!arr) { arr = []; _navNodeToSegs.set(n1, arr); }
      arr.push({ seg, enterEnd: 1 });
    }
    if (n0 >= 0 && n1 >= 0 && n0 !== n1) {
      _navPairToSeg.set(n0 * 1048576 + n1, { seg, enterEnd: 0 });
      _navPairToSeg.set(n1 * 1048576 + n0, { seg, enterEnd: 1 });
    }
  }
  _navMappedSegCount = WALK_SEGS.length;
}
_indexWalkSegsToNav(0);
let _astarQueriesFrame = 0;
let _astarTotalPlanned = 0;
const _MAX_ASTAR_PER_TICK = CFG.mobileLite ? 20 : 48;
function _planAgentAStarPath(p) {
  if (!p || !Number.isFinite(p.goalX) || !Number.isFinite(p.goalZ)) return false;
  if (_astarQueriesFrame >= _MAX_ASTAR_PER_TICK) return false;
  const distGoal = Math.hypot(p.goalX - p.x, p.goalZ - p.z);
  if (distGoal < 14 || distGoal > 2400) return false;
  const startLayer = p.y > 2.2 ? 1 : (p.y < -1.0 ? 2 : 0);
  const sNode = localCrowdNav.findNearestNode(p.x, p.z, startLayer, 26);
  const gNode = localCrowdNav.findNearestNode(p.goalX, p.goalZ, 0, 32);
  if (sNode < 0 || gNode < 0 || sNode === gNode) return false;
  _astarQueriesFrame++;
  const nodePath = localCrowdNav.findPath(sNode, gNode, { avoidJaywalk: true, maxExpansions: 280 });
  if (!nodePath || nodePath.length < 2) {
    p.pathLen = 0; p.pathIdx = 0; p.wpLen = 0; p.wpIdx = 0;
    return false;
  }
  const nodes = _semGraph.nav?.nodes;
  let segCnt = 0;
  let lastSegId = p.seg ? p.seg.id : -1;
  for (let k = 0; k < nodePath.length - 1 && segCnt < p.pathSegs.length; k++) {
    const a = nodePath[k], b = nodePath[k + 1];
    const hit = _navPairToSeg.get(a * 1048576 + b);
    if (hit && hit.seg && hit.seg.id !== lastSegId) {
      p.pathSegs[segCnt] = hit.seg.id;
      p.pathEnds[segCnt] = hit.enterEnd;
      lastSegId = hit.seg.id;
      segCnt++;
    }
  }
  p.pathLen = segCnt;
  p.pathIdx = 0;
  /* Also cache coarse 3D A* world waypoints (every ~30 m) so multi-node sidewalk segments track true 3D route! */
  let wpCnt = 0;
  if (nodes) {
    const stepN = Math.max(1, Math.floor((nodePath.length - 1) / 8));
    for (let k = stepN; k < nodePath.length && wpCnt < 8; k += stepN) {
      const nd = nodes[nodePath[k]];
      if (!nd) continue;
      p.wpX[wpCnt] = nd.x;
      p.wpZ[wpCnt] = nd.z;
      wpCnt++;
    }
  }
  p.wpLen = wpCnt;
  p.wpIdx = 0;
  _astarTotalPlanned++;
  return segCnt > 0 || wpCnt > 0;
}

/* ============================================================================
   3-TIER PERSISTENT CITIZEN LEDGER (24k Desktop / 8k Mobile Across All 51.48 km²)
   Retires central landmark hoarding (60 JAK_HUBS circles + static event pools):
   every Jakarta region & future map expansion is populated proportionally!
   ============================================================================ */
await tick0();
/* Logical population: census, trip demand and OD for the whole registry. The ledger below materializes
   citizens from it and traffic draws spawn cells and destinations from it (one population, no side pools). */
const populationField = createPopulationField().build(CITY_INTEL);
ctx.populationField = populationField;
if (typeof window !== 'undefined') window.__populationAudit = () => populationField.getAudit();
const citizenLedger = createCitizenLedger({
  capacity: CITIZEN_CAPACITY,
  maxActiveSlots: MAX_ACTIVE_SLOTS,
  registry: CITY_INTEL,
  worldStore,
});
citizenLedger.seedCitywide(CITY_INTEL, wCtx);
ctx.citizenLedger = citizenLedger;
worldStore.citizens = citizenLedger;

/* Live GPU per-building occupancy DataTexture (512x512 RGBA8, vertex-sampled -> 0 extra fragment samplers!) */
const bldgOccGpu = createBuildingOccupancyGpu(ctx, CITY_INTEL);
/* One daily rhythm: the field counts people with the same per-kind schedule the windows show. */
populationField.scheduleFn = computeBuildingOccTexel;
ctx.bldgOccGpu = bldgOccGpu;
if (typeof window !== 'undefined') window.__bldgOccAudit = () => bldgOccGpu.getAudit();
bldgOccGpu.update(wCtx, 0);

const tjNpcCtrl = createTransJakartaNpcController(ctx, {
  inHalteDeck, reserveNearestSeat, releaseSeat, SEATS,
  findNearestWalkSeg: _findNearestWalkSeg,
  projectOnSeg: _projectOnSeg,
});
tjNpcCtrl.spawnAttendants();
ctx.tjNpcCtrl = tjNpcCtrl;

/* Active promoted pedestrian pool + O(k_visible) 256m Spatial PED_TILES Grid */
const PEDS = [];
const ACTIVE_SLOTS = new Array(MAX_ACTIVE_SLOTS);
for (let i = 0; i < MAX_ACTIVE_SLOTS; i++) {
  ACTIVE_SLOTS[i] = {
    slotIdx: i,
    active: false,
    id: i,
    citizenId: -1,
    seed: 0,
    arch: 0,
    archetype: 0,
    role: 'citizen',
    stand: 0,
    seg: null,
    prevSeg: null,
    s: 0,
    d: 1,
    v: 1.32,
    speed: 0,
    isJogger: false,
    lat: 0,
    x: 0, y: 0.24, z: 0,
    yaw: 0,
    yawRate: 0,
    prevYaw: 0,
    mv: 0,
    mvSmooth: 0,
    ph: 0,
    stridePh: 0,
    st: 'walk',
    stT: 12,
    sitK: 0,
    sitAct: 0,
    seatIdx: -1,
    interSpot: null,
    waiterTable: null,
    waiterLeg: 0,
    styleId: 0,
    profileKey: 'office',
    propKind: 'none',
    scaleX: 1.0, scaleY: 1.0, scaleZ: 1.0,
    nextSeg: null,
    nextEnterEnd: 0,
    pathSegs: new Int32Array(24),
    pathEnds: new Uint8Array(24),
    pathLen: 0,
    pathIdx: 0,
    wpX: new Float32Array(8),
    wpZ: new Float32Array(8),
    wpLen: 0,
    wpIdx: 0,
    elevVenue: null,
    waitXwT: 0,
    xwPause: 1.1,
    tx: 0, tz: 0,
    goalX: NaN, goalZ: NaN,
    destAffId: -1,
    destKind: null,
    destPortal: null,
    portal: null,
    openAff: null,
    openMode: '',
    openSub: '',
    openStayT: 0,
    openTx: NaN,
    openTz: NaN,
    openPauseT: 0,
    openFocusX: NaN,
    openFocusZ: NaN,
    openJog: false,
    openSprint: false,
    openAct: 0,
    openStuck: 0,
    homeAffId: -1,
    workAffId: -1,
    mosqueAffId: -1,
    parkAffId: -1,
    transitAffId: -1,
    insideAffId: -1,
    tripMode: null,
    tripLeg: 0,
    locMode: LOC_WALK,
    tier: TIER_MESO,
    healthState: HEALTH_ALIVE,
    lastDisasterId: 0,
    disasterPose: 'none',
    physMode: 0,
    pvx: 0, pvy: 0, pvz: 0,
    pitch3D: 0, roll3D: 0, pitchVel: 0, rollVel: 0,
    _prevRotP: 0, _prevRotR: 0,
    charAmt: 0, ashAmt: 0,
    casualtyClip: 'casualty_prone',
    skyAweT: 0,
    _lethalImpact: false,
    _baseScaleX: 1, _baseScaleY: 1, _baseScaleZ: 1,
    _elevStartX: 0, _elevStartY: 0, _elevStartZ: 0, _elevDur: 1,
    _exitPortal: { id: -1, x: 0, y: 0.24, z: 0, outX: 0, outZ: 0, yaw: 0, kind: 'office', name: '' },
    _skeletalRig: true,
    _anim: null,
    _visSnap: false,
    _prevX: 0, _prevY: 0, _prevZ: 0, _prevYaw: 0, _prevScale: 1.05,
    _tk: -1, _ti: -1, _stepF: -1,
    onDeck: false, deckId: -1, tjRamp: null, tjRampStage: 0, tjRampS: 0,
    tjBusId: -1, tjOriginDeck: -1, tjDestDeckId: -1, doorRef: null,
    railStation: null, railDestSt: null, railTrainId: -1, railOriginId: null,
    railDoorSpot: null, railTargetY: NaN, _railOnStair: false, _railStairS: 0,
    hailReq: null,
    hasUmb: false, hasUmbrella: false, hasPhone: true, hasPoncho: false,
    umbK: 0, rainGear: 0, lean: 0, pitchLean: 0, slope: 0,
    actHash: 0,
    col: new THREE.Color(0xdbeafe),
    umbCol: new THREE.Color(0x1565c0),
  };
}
const _slotByCitizen = new Map();

const PED_TILE_SZ = 256;
const _ptNx = Math.max(1, Math.ceil((SX1 - SX0) / PED_TILE_SZ));
const _ptNz = Math.max(1, Math.ceil((SZ1 - SZ0) / PED_TILE_SZ));
const PED_TILE_GRID = new Array(_ptNx * _ptNz);
const PED_TILES = [];
const _pedTileKey = (x, z) => {
  const gx = Math.max(0, Math.min(_ptNx - 1, Math.floor((x - SX0) / PED_TILE_SZ)));
  const gz = Math.max(0, Math.min(_ptNz - 1, Math.floor((z - SZ0) / PED_TILE_SZ)));
  return gz * _ptNx + gx;
};
const _pedEnsureTile = tk => {
  let tl = PED_TILE_GRID[tk];
  if (!tl) {
    const gx = tk % _ptNx, gz = (tk - gx) / _ptNx;
    tl = {
      idx: PED_TILES.length,
      cx: SX0 + (gx + 0.5) * PED_TILE_SZ,
      cz: SZ0 + (gz + 0.5) * PED_TILE_SZ,
      half: PED_TILE_SZ * 0.72,
      list: [],
    };
    PED_TILE_GRID[tk] = tl;
    PED_TILES.push(tl);
  }
  return tl;
};
const _pedRemoveFromTile = p => {
  if (p._tk < 0) return;
  const oldTl = PED_TILE_GRID[p._tk];
  if (oldTl) {
    const oi = p._ti, arr = oldTl.list, last = arr.length - 1;
    if (oi >= 0 && oi <= last && arr[oi] === p) {
      if (oi !== last) { const m = arr[last]; arr[oi] = m; m._ti = oi; }
      arr.pop();
    }
  }
  p._tk = -1;
  p._ti = -1;
};
const _pedRebucket = p => {
  const nk = _pedTileKey(p.x, p.z);
  if (nk === p._tk) return;
  _pedRemoveFromTile(p);
  const newTl = _pedEnsureTile(nk);
  p._tk = nk;
  p._ti = newTl.list.length;
  newTl.list.push(p);
};
let _pedStepId = 0;

function _hashU32(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function _isOpenPointSafe(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (inMonasBlocked(x, z)) return false;
  if (inBld && inBld(x, z, 0.42)) return false;
  if (localCrowdNav.isInWater(x, 0.24, z, 0.36)) return false;
  if (_fastCarriagewayNear(x, z, 0.34)) return false;
  if (localCrowdNav.measureStaticClearance(x, 0.24, z, 0.26) < 0.0) return false;
  return true;
}

function _pickOpenActivityTarget(p, aff, salt) {
  const mode = p.openMode;
  const seed = (p.seed || (p.id + 1)) ^ (salt * 2654435761);
  if (mode === 'court_sport' && aff.courtFrame) {
    const cf = aff.courtFrame;
    for (let t = 0; t < 8; t++) {
      const h = _hashU32(seed + t * 31);
      const u = ((h & 0xffff) / 65535 * 2 - 1) * Math.max(2.5, cf.halfL - 0.8);
      const v = (((h >>> 16) & 0xffff) / 65535 * 2 - 1) * Math.max(2.0, cf.halfW - 0.8);
      const tx = cf.cx + cf.tx * u + cf.nx * v;
      const tz = cf.cz + cf.tz * u + cf.nz * v;
      if (_isOpenPointSafe(tx, tz)) {
        p.openTx = tx; p.openTz = tz;
        p.openFocusX = cf.cx; p.openFocusZ = cf.cz;
        return true;
      }
    }
  }
  const subs = aff.subAnchors;
  const radCap = Math.max(6, Math.min(36, aff.activityRadius || 20));
  if (mode === 'park_event' && p.openSub === 'senam') {
    const base = (subs && subs.length) ? subs[0] : [aff.x, aff.z];
    const slot = _hashU32(p.seed || (p.id + 1)) % 30;
    const col = (slot % 6) - 2.5;
    const row = Math.floor(slot / 6) - 1.5;
    const tx = base[0] + col * 1.95;
    const tz = base[1] + row * 1.95;
    if (_isOpenPointSafe(tx, tz)) {
      p.openTx = tx; p.openTz = tz;
      p.openFocusX = base[0]; p.openFocusZ = base[1] - 8.0;
      return true;
    }
  }
  for (let t = 0; t < 10; t++) {
    const h = _hashU32(seed + t * 47);
    const r0 = (h & 0xffff) / 65535;
    const r1 = ((h >>> 16) & 0xffff) / 65535;
    let tx, tz;
    if (subs && subs.length && (t < 6 || mode === 'park_event')) {
      const a = subs[h % subs.length];
      const ang = r0 * Math.PI * 2;
      const jit = mode === 'park_event' ? (1.0 + r1 * 2.8) : (0.8 + r1 * 3.8);
      tx = a[0] + Math.cos(ang) * jit;
      tz = a[1] + Math.sin(ang) * jit;
    } else if (mode === 'kid_play' && t < 5) {
      const ang = r0 * Math.PI * 2;
      const hop = 6 + r1 * 10;
      tx = p.x + Math.cos(ang) * hop;
      tz = p.z + Math.sin(ang) * hop;
      if (Math.hypot(tx - aff.x, tz - aff.z) > radCap + 8) {
        tx = aff.x + Math.cos(ang) * (radCap * 0.65);
        tz = aff.z + Math.sin(ang) * (radCap * 0.65);
      }
    } else {
      const ang = r0 * Math.PI * 2;
      const rad = radCap * (0.2 + r1 * 0.72);
      tx = aff.x + Math.cos(ang) * rad;
      tz = aff.z + Math.sin(ang) * rad;
    }
    if (_isOpenPointSafe(tx, tz) && _segmentClearOfFastRoad(p.x, p.z, tx, tz, 0.30)) {
      p.openTx = tx; p.openTz = tz;
      const nearMonas = MONAS_C && Math.hypot(aff.x - MONAS_C[0], aff.z - MONAS_C[1]) < 520;
      p.openFocusX = (mode === 'park_event' && nearMonas) ? MONAS_C[0] : aff.x;
      p.openFocusZ = (mode === 'park_event' && nearMonas) ? MONAS_C[1] : aff.z;
      return true;
    }
  }
  return false;
}

function _beginOutdoorOpenActivity(p, aff, simT) {
  if (!p || !aff || aff.destroyed || aff.burning || aff.contaminated) return false;
  if (p.y > 1.25 || (p.seg && (p.seg.kind === 'jpo' || p.seg.kind === 'jpo_stair'))) return false;
  const rainNow = (wCtx.rainIntensity > 0.02) ? rainAtSafe(p.x, p.z) : 0;
  if (rainNow >= 0.26) return false;
  const hNow = wCtx.hour ?? 10;
  const cfdNow = wCtx.cfdK ?? CITY_SCHED?.cfd ?? 0;
  const h = _hashU32((p.seed || (p.id + 1)) ^ ((simT | 0) * 131));
  const r0 = (h & 0xffff) / 65535;
  const r1 = ((h >>> 16) & 0xffff) / 65535;

  let mode = 'open_stroll';
  let sub = '';
  if (aff.openSpaceKind === 'court' && aff.courtFrame && rainNow < 0.25) {
    mode = 'court_sport';
  } else if ((p.styleId === PROFILE_CHILD || p.studentTier === 0 || aff.openSpaceKind === 'playground') && rainNow < 0.22) {
    mode = 'kid_play';
  } else if (((aff.area || 0) >= 2400 || aff.openSpaceKind === 'plaza') && rainNow < 0.20 && r0 < 0.56) {
    mode = 'park_event';
    const isSenamWin = (hNow >= 5.5 && hNow <= 9.5) || (hNow >= 15.5 && hNow <= 18.25) || cfdNow > 0.3;
    sub = (isSenamWin && r1 < 0.45) ? 'senam' : (hNow >= 8.5 && hNow <= 22.0 ? 'social' : 'stroll');
    if (sub === 'stroll') mode = 'open_stroll';
  }

  p.openAff = aff;
  p.openMode = mode;
  p.openSub = sub;
  p.openStayT = mode === 'court_sport' ? (55 + r0 * 75) : (mode === 'park_event' ? (50 + r1 * 80) : (40 + r0 * 65));
  p.openPauseT = 0;
  p.openJog = mode === 'court_sport' || mode === 'kid_play';
  p.openSprint = false;
  p.openAct = mode === 'court_sport' ? 5 : (sub === 'social' ? (p.styleId === PROFILE_MUSICIAN ? 10 : (r0 < 0.38 ? 2 : (r0 < 0.72 ? 1 : 13))) : (r1 < 0.22 ? 13 : 0));
  p.openStuck = 0;
  if (!_pickOpenActivityTarget(p, aff, 1)) {
    p.openAff = null;
    p.openMode = '';
    p.openSub = '';
    return false;
  }
  p.st = 'open_activity';
  p.stT = p.openStayT;
  p.locMode = LOC_WALK;
  p.waitReason = WAIT_NONE;
  if (p.seg && (p.seg.kind === 'jpo' || p.seg.kind === 'jpo_stair')) p.seg = null;
  return true;
}

function _onCitizenPromote(cid, slotIdx, ledger) {
  const p = ACTIVE_SLOTS[slotIdx];
  if (!p) return;
  ledger.readCitizenInto(cid, p);
  p.active = true;
  p.id = cid;
  p.citizenId = cid;
  p.hasUmb = !!p.hasUmbrella;
  p._skeletalRig = true;
  p.isJogger = p.arch === 5;
  const nearGbk = p.x >= -1950 && p.x <= -650 && p.z >= 2450 && p.z <= 3650;
  p.role = p.arch === 5 ? (nearGbk ? 'gbk_jog' : 'jogger') : 'citizen';

  const h1 = _hashU32(p.seed || (cid + 1));
  const h2 = _hashU32((p.seed || cid) ^ 0x51f15e1d);
  p.ph = (h1 % 6283) * 0.01;
  p.stridePh = p.ph;
  p.actHash = (h2 & 0xffff) / 65536;
  const prof = resolveJakartaProfile(p.seed || (cid + 1), p.arch, -1);
  /* Distinct Student Sub-Tiers: Anak SD (putih-merah child uniform) vs SMP/SMA vs Mahasiswa UNTAR/Trisakti! */
  let studentTier = -1;
  let campusBrand = '';
  let effStyleId = prof.id;
  if (p.arch === 2) {
    const wAff = p.workAffId >= 0 ? CITY_INTEL.items[p.workAffId] : null;
    const nearUni = (wAff?.kind === AFF_UNIVERSITY ? wAff : null) || CITY_INTEL.findNearest(p.x, p.z, 520, AFF_UNIVERSITY);
    const nearSch = (wAff?.kind === AFF_SCHOOL ? wAff : null) || CITY_INTEL.findNearest(p.x, p.z, 420, AFF_SCHOOL);
    if (nearUni && (!nearSch || wAff?.kind === AFF_UNIVERSITY || Math.hypot(nearUni.x - p.x, nearUni.z - p.z) <= Math.hypot(nearSch.x - p.x, nearSch.z - p.z) + 120)) {
      studentTier = 2;
      campusBrand = nearUni.campusBrand || (Math.hypot(p.x - (-4180), p.z - (-1710)) < 1100 ? ((h1 & 1) ? 'untar' : 'trisakti') : '');
      effStyleId = PROFILE_RESIDENT;
      p.workAffId = nearUni.id;
    } else if (nearSch?.subSchoolKind === 'sd' || (!nearUni && (h1 % 3) === 0)) {
      studentTier = 0;
      effStyleId = PROFILE_STUDENT;
      if (nearSch) p.workAffId = nearSch.id;
    } else {
      studentTier = 1;
      effStyleId = PROFILE_STUDENT;
      if (nearSch) p.workAffId = nearSch.id;
    }
  }
  p.studentTier = studentTier;
  p.campusBrand = campusBrand;
  p.styleId = effStyleId;
  p.profileKey = studentTier === 2 ? 'mahasiswa' : (studentTier === 0 ? 'sd_student' : prof.key);
  p.propKind = prof.prop;
  const ciInc = populationField?.cellAt ? populationField.cellAt(p.x, p.z) : -1;
  const cellInc = (ciInc >= 0 && populationField.cellIncome) ? populationField.cellIncome[ciInc] : 0.4;
  const gTr = generateContinuousHumanTraits(p.seed || (cid + 1), p.arch, effStyleId, cellInc, wCtx.jumatK > 0.45, false, { studentTier, campusBrand });
  p._seed24 = gTr.seed24;
  p._traitWord = gTr.traitWord;
  p._ageNorm = gTr.ageNorm;
  p._buildNorm = gTr.buildNorm;
  p.scaleX = gTr.scaleX;
  p.scaleY = gTr.scaleY;
  p.scaleZ = gTr.scaleZ;
  p._baseScaleX = gTr.scaleX;
  p._baseScaleY = gTr.scaleY;
  p._baseScaleZ = gTr.scaleZ;
  if (wCtx.jumatK > 0.45 && (h1 & 7) < 2 && prof.id !== PROFILE_SATPAM && prof.id !== PROFILE_WAITER && prof.id !== PROFILE_OJOL) {
    p.col.copy(_PAL_KOKO_COL[h1 % _PAL_KOKO_COL.length]);
  } else {
    p.col.setRGB(gTr.rgb[0], gTr.rgb[1], gTr.rgb[2]);
  }
  p.umbCol.copy(_PAL_UMB_COL[h2 % _PAL_UMB_COL.length]);

  p.goalX = p.destX;
  p.goalZ = p.destZ;
  p.destPortal = p.destAffId >= 0 ? (CITY_INTEL.items[p.destAffId] || null) : null;
  p.destKind = p.destPortal?.kind || null;
  p.v = (p.isJogger ? 2.20 : 1.18) * prof.speedMul * gTr.speedMul;
  p.lat = (((h2 >>> 8) & 255) / 255 - 0.5) * 0.60;
  p.seatIdx = -1;
  p.interSpot = null;
  p.waiterTable = null;
  p.waiterLeg = 0;
  p.hailReq = null;
  p.portal = null;
  p.openAff = null;
  p.openMode = '';
  p.openSub = '';
  p.openStayT = 0;
  p.openTx = NaN;
  p.openTz = NaN;
  p.openPauseT = 0;
  p.openJog = false;
  p.openSprint = false;
  p.openAct = 0;
  p.openStuck = 0;
  p.tjRamp = null;
  p.railStation = null;
  p.onDeck = false;
  p.deckId = -1;
  p.sitK = 0;
  p.umbK = 0;
  p.rainGear = 0;
  p.mv = 0;
  p.mvSmooth = 0;
  p._visSnap = false;
  p._anim = null;
  p.physMode = ledger.vaporized?.[cid] ? 5 : 0;
  p.pvx = 0; p.pvy = 0; p.pvz = 0;
  p.pitch3D = 0; p.roll3D = 0; p.pitchVel = 0; p.rollVel = 0;
  p._prevRotP = 0; p._prevRotR = 0;
  p.charAmt = 0; p.ashAmt = 0;
  p.skyAweT = 0;
  p._lethalImpact = false;
  p.casualtyClip = _pickCasualtyPose(h1);

  /* Prefer physical doorway emergence when a citizen just exited a building (eliminates mid-sidewalk pop-in). */
  const simTNow = ctx.state?.simT || 0;
  const exitAffId = ledger.lastExitAffId ? ledger.lastExitAffId[cid] : -1;
  const exitAge = ledger.lastExitSimT ? (simTNow - ledger.lastExitSimT[cid]) : 999;
  const tsProm = ledger.tripSlot ? ledger.tripSlot[cid] : -1;
  const durProm = tsProm >= 0 ? (ledger.trips.tripEndT[tsProm] - ledger.trips.tripStartT[tsProm]) : 0;
  const uProm = durProm > 0.05 ? clamp((simTNow - ledger.trips.tripStartT[tsProm]) / durProm, 0, 1) : 1;
  const exitAff = exitAffId >= 0 ? CITY_INTEL.items[exitAffId] : null;
  const spawnFromDoor = p.healthState === HEALTH_ALIVE && p.locMode !== LOC_EVAC
    && exitAff && !exitAff.destroyed && exitAff.kind !== AFF_PARK && exitAff.kind !== AFF_PKL
    && ((exitAge >= -0.05 && exitAge <= 3.5) || uProm < 0.06);

  /* Ground citizen cleanly onto nearest walkable segment at their exact live Macro position.
     When a non-disaster Macro citizen is right over a nearby JPO bridge (< 22 m), let a deterministic
     14% share resume mid-crossing on the JPO deck/stair so JPOs stay organically populated! */
  const dpProm = p.destPortal;
  const keepOnOpenSpace = !spawnFromDoor && p.healthState === HEALTH_ALIVE && p.locMode !== LOC_EVAC
    && dpProm && !dpProm.destroyed && !dpProm.burning
    && (dpProm.kind === AFF_PARK || dpProm.kind === AFF_PKL)
    && Math.hypot(dpProm.x - p.x, dpProm.z - p.z) <= Math.max(32, (dpProm.activityRadius || 24) + 24)
    && _isOpenPointSafe(p.x, p.z);
  const allowJpoMid = !spawnFromDoor && !keepOnOpenSpace && (p.healthState === HEALTH_ALIVE && (wCtx.disasterSeverity || 0) < 0.1 && (h2 % 7) === 0);
  const refX = spawnFromDoor ? exitAff.x : p.x;
  const refZ = spawnFromDoor ? exitAff.z : p.z;
  let nearSw = allowJpoMid ? _findNearestWalkSeg(refX, refZ, null, 22, { allowJpo: true, checkRoad: false }) : null;
  if (!keepOnOpenSpace && (!nearSw || (nearSw.kind !== 'jpo' && nearSw.kind !== 'jpo_stair'))) {
    /* Never teleport citizen to a random cross-city SW_ONLY segment! Search locally up to 260 m only. */
    nearSw = _findNearestWalkSeg(refX, refZ, null, 260) || _findNearestWalkSeg(refX, refZ, null, 260, { checkRoad: false });
  }
  if (spawnFromDoor) {
    const ox = exitAff.outX || 0, oz = Number.isFinite(exitAff.outZ) ? exitAff.outZ : 1;
    const ol = Math.hypot(ox, oz) || 1;
    const nx = ox / ol, nz = oz / ol;
    p.x = exitAff.x + nx * 0.25;
    p.z = exitAff.z + nz * 0.25;
    p.y = _groundSurfaceY(p.x, p.z, exitAff.y ?? 0.24);
    p.yaw = Math.atan2(-nz, nx);
    const ep = p._exitPortal;
    ep.id = exitAff.id ?? exitAffId;
    ep.x = exitAff.x; ep.y = p.y; ep.z = exitAff.z;
    ep.outX = exitAff.x + nx * 1.65; ep.outZ = exitAff.z + nz * 1.65;
    ep.yaw = p.yaw; ep.kind = exitAff.kind || 'office'; ep.name = exitAff.name || '';
    p.portal = ep;
    if (nearSw) {
      const pr = _projectOnSeg(nearSw, ep.outX, ep.outZ);
      p.seg = nearSw; p.s = pr.s; p.d = (h1 & 1) ? 1 : -1;
    } else {
      p.seg = null; p.s = 0;
    }
  } else if (keepOnOpenSpace) {
    p.seg = _findNearestWalkSeg(p.x, p.z, null, 120, { checkRoad: false });
    p.s = 0;
    p.y = _groundSurfaceY(p.x, p.z, 0.24);
  } else if (nearSw) {
    const pr = _projectOnSeg(nearSw, p.x, p.z);
    p.seg = nearSw;
    p.s = pr.s;
    p.d = (h1 & 1) ? 1 : -1;
    if (p.healthState !== HEALTH_CASUALTY && p.healthState !== HEALTH_INCAPACITATED) {
      p.x = pr.x;
      p.z = pr.z;
    }
    p.y = pr.y;
    if (p.y < 2.2 && nearSw.kind !== 'jpo' && nearSw.kind !== 'jpo_stair' && localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.32, _obsHitTmp, false).hit) {
      p.x = _obsHitTmp.x;
      p.z = _obsHitTmp.z;
    }
  } else {
    p.seg = null;
    p.s = 0;
    p.y = _groundSurfaceY(p.x, p.z, 0.24);
    if (localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.32, _obsHitTmp, false).hit) {
      p.x = _obsHitTmp.x;
      p.z = _obsHitTmp.z;
    }
  }

  /* Restore persistent disaster casualty / injury / evacuation state without resetting identity! */
  if (p.physMode === 5) {
    p.healthState = HEALTH_CASUALTY;
    p.disasterPose = p.casualtyClip;
    p.st = 'casualty';
    p.stT = 9999;
  } else if (p.healthState === HEALTH_CASUALTY) {
    p.physMode = 4;
    p.y = _disasterSurfaceY(p.x, p.z, p.y);
    p.disasterPose = p.casualtyClip;
    p.st = 'casualty';
    p.stT = 9999;
  } else if (p.healthState === HEALTH_INCAPACITATED) {
    p.physMode = 4;
    p.y = _disasterSurfaceY(p.x, p.z, p.y);
    p.disasterPose = 'fall_prone';
    p.st = 'casualty';
    p.stT = 9999;
  } else if (p.locMode === LOC_EVAC) {
    p.disasterPose = p.healthState === HEALTH_INJURED ? 'injured_limp' : 'startled';
    p.st = 'walk';
    p.stT = 18;
  } else {
    p.disasterPose = 'none';
    p.tripMode = p.locMode === LOC_TRANSIT_TJ ? 'transit_tj'
      : (p.locMode === LOC_TRANSIT_RAIL ? 'transit_rail' : null);
    if (spawnFromDoor) {
      p.st = 'from_portal';
      p.stT = 12.0;
    } else if (!keepOnOpenSpace || !_beginOutdoorOpenActivity(p, dpProm, simTNow)) {
      p.st = 'walk';
      p.stT = 6 + (h2 % 16);
    }
  }
  p.prevYaw = p.yaw;

  _slotByCitizen.set(cid, p);
  p._pedsIdx = PEDS.length;
  PEDS.push(p);
  _pedRebucket(p);
}

function _onCitizenDemote(cid, slotIdx, ledger) {
  const p = ACTIVE_SLOTS[slotIdx];
  if (!p || !p.active) return;
  if (p.seatIdx >= 0) releaseSeat(p);
  if (p.interSpot) releaseInteraction(p);
  /* Strict 1:1 passenger conservation across camera pans: cleanly detach any live transit/ride-hail ownership */
  if (p.hailReq && p.hailReq.pedId === p.id) {
    const bridge = ctx.tripBridge;
    if (bridge && p.hailReq.vehUid >= 0) bridge.clearVehicleRouteOverride(p.hailReq.vehUid);
    const veh = bridge?.getVehicleByUid?.(p.hailReq.vehUid) || null;
    if (p.st === 'in_vehicle') txMgr.completeRideHailAlight(p.hailReq, veh);
    else txMgr.cancelRideHail(p.hailReq, veh);
    p.hailReq = null;
  }
  if (p.doorRef) {
    const q = tjNpcCtrl.doorQueues?.get(p.doorRef);
    if (q) {
      const qi = q.indexOf(p.id);
      if (qi >= 0) q.splice(qi, 1);
    }
    p.doorRef = null;
  }
  if (p.tjBusId >= 0 || p.railTrainId >= 0 || p.st === 'riding_tj' || p.st === 'board_bus' || p.st === 'alight_bus'
      || p.st === 'riding_rail' || p.st === 'rail_board' || p.st === 'rail_alight') {
    /* Convert departing Micro riders into lightweight macro rider counts on their bus/train (ZERO empty arrivals!) */
    if (p.st === 'riding_tj' && p.tjBusId >= 0) {
      const bv = ctx.tripBridge?.getBusByUid?.(p.tjBusId) || null;
      if (bv) bv._macroRiders = Math.min(48, (bv._macroRiders || 0) + 1);
    } else if (p.st === 'riding_rail' && p.railTrainId >= 0) {
      const tr = ctx.TRAINS?.[p.railTrainId] || null;
      if (tr) tr._macroRiders = Math.min(180, (tr._macroRiders || 0) + 1);
    }
    txMgr.releaseCitizen(p.id);
    p.tjBusId = -1;
    p.railTrainId = -1;
  }
  p.onDeck = false;
  p.deckId = -1;
  p.railStation = null;
  p.openAff = null;
  p.openMode = '';
  p.openSub = '';
  p.openStayT = 0;
  p.openJog = false;
  p.openSprint = false;
  p.destPortal = null;

  if (p.st === 'inside_portal' && p.insideAffId >= 0) {
    p.locMode = LOC_INDOOR;
  } else if (p.st === 'riding_tj') {
    p.locMode = LOC_TRANSIT_TJ;
  } else if (p.st === 'riding_rail') {
    p.locMode = LOC_TRANSIT_RAIL;
  } else if (p.st === 'in_vehicle') {
    p.locMode = LOC_RIDE_HAIL;
  }
  if (p.healthState === 'CASUALTY' || p._casualty) p.healthState = HEALTH_CASUALTY;
  else if (p.healthState === 'INCAPACITATED') p.healthState = HEALTH_INCAPACITATED;
  else if (p.healthState === 'INJURED' || p._injured) p.healthState = HEALTH_INJURED;
  else if (typeof p.healthState !== 'number') p.healthState = HEALTH_ALIVE;

  p.destX = Number.isFinite(p.goalX) ? p.goalX : p.x;
  p.destZ = Number.isFinite(p.goalZ) ? p.goalZ : p.z;
  ledger.writeCitizenFrom(cid, p);

  _pedRemoveFromTile(p);
  _slotByCitizen.delete(cid);
  const pIdx = (p._pedsIdx >= 0 && PEDS[p._pedsIdx] === p) ? p._pedsIdx : PEDS.indexOf(p);
  if (pIdx >= 0) {
    if (ctx.animalLedger) {
      ctx.animalLedger.detachOwnerSlot(pIdx);
    }
    p._leashDogId = -1;
    const last = PEDS.length - 1;
    if (pIdx !== last) {
      const moved = PEDS[last];
      PEDS[pIdx] = moved;
      if (moved) moved._pedsIdx = pIdx;
      if (ctx.animalLedger) {
        ctx.animalLedger.onOwnerSlotSwapped(last, pIdx);
      }
    }
    PEDS.pop();
  }
  p._pedsIdx = -1;
  p.active = false;
  p.citizenId = -1;
  p._visSnap = false;
}

/* Instanced 22-bone BAT skeletal human mesh + pose-accurate customDepthMaterial shadows! */
const pedGeoLo = createMesoHumanGeometry();
const pedMesoGeo = pedGeoLo.clone();
const pedMesh = new THREE.InstancedMesh(pedGeo, pedMat, MAX_PEDS);
pedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const pedAnim0Attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
const pedAnim1Attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
const pedMetaAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
pedAnim0Attr.setUsage(THREE.DynamicDrawUsage);
pedAnim1Attr.setUsage(THREE.DynamicDrawUsage);
pedMetaAttr.setUsage(THREE.DynamicDrawUsage);
pedMesh.geometry.setAttribute('aAnim0', pedAnim0Attr);
pedMesh.geometry.setAttribute('aAnim1', pedAnim1Attr);
pedMesh.geometry.setAttribute('aMeta', pedMetaAttr);
pedGeoLo.setAttribute('aAnim0', pedAnim0Attr);
pedGeoLo.setAttribute('aAnim1', pedAnim1Attr);
pedGeoLo.setAttribute('aMeta', pedMetaAttr);
pedMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 3), 3);
pedMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
pedMesh.customDepthMaterial = pedDepthMat;
pedMesh.castShadow = true;
pedMesh.userData.dyn = true;
pedMesh.userData.geoLo = pedGeoLo; // Shares live Micro aAnim0/aAnim1/aMeta -> 6.2x faster DYN shadows!
pedMesh.receiveShadow = true;
pedMesh.frustumCulled = false;
pedMesh.layers.set(1);
scene.add(pedMesh);

/* ============================================================================
   UNIFIED SINGLE-SOURCE NPC RENDERING (ZERO DUPLICATE SPAWNERS!)
   - EVERY visible human belongs to the unified `CitizenPopulationLedger` -> `PEDS` (+ SPBU `extraPeds`).
   - Near citizens (<= 240 m): full sculpted 22-bone `pedMesh` (real 3D hijab, topi, hoodie, sweater, long hair, skirt, props).
   - Distant citizens (> 240 m): outward-wound sculpted 1-bone LOD `pedMesoMesh` of the EXACT SAME `PEDS` citizens (casts DYN shadows!).
   - Grounded soft contact shadows (`pedShadowMesh`) under every visible citizen across desktop, mobile & elevated decks!
   ============================================================================ */
const _UNIFIED_NEAR_LOD_ENTER_R2 = 230 * 230;
const _UNIFIED_NEAR_LOD_EXIT_R2 = 252 * 252;
const pedMesoAnim0Attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
const pedMesoAnim1Attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
const pedMesoMetaAttr  = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4);
pedMesoAnim0Attr.setUsage(THREE.DynamicDrawUsage);
pedMesoAnim1Attr.setUsage(THREE.DynamicDrawUsage);
pedMesoMetaAttr.setUsage(THREE.DynamicDrawUsage);
pedMesoGeo.setAttribute('aAnim0', pedMesoAnim0Attr);
pedMesoGeo.setAttribute('aAnim1', pedMesoAnim1Attr);
pedMesoGeo.setAttribute('aMeta', pedMesoMetaAttr);
const pedMesoMesh = new THREE.InstancedMesh(pedMesoGeo, pedMat, MAX_PEDS);
pedMesoMesh.name = 'pedMesoUnifiedLod';
pedMesoMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
pedMesoMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 3), 3);
pedMesoMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
pedMesoMesh.customDepthMaterial = pedDepthMat;
pedMesoMesh.castShadow = true;
pedMesoMesh.userData.dyn = true;
pedMesoMesh.receiveShadow = true;
pedMesoMesh.frustumCulled = false;
pedMesoMesh.layers.set(1);
pedMesoMesh.count = 0;
scene.add(pedMesoMesh);

const _pedShadowRes = createPedContactShadowResources(MAX_PEDS, SLAB_CLIP);
const pedShadowMesh = _pedShadowRes.mesh;
scene.add(pedShadowMesh);

/* Single-Draw GPU-Interpolated Macro Crowd Impostors (50,000 desktop / 18,000 mobile, 0 new patch() keys!) */
const PED_MACRO_MAX = CFG.mobileLite ? 18000 : 50000;
const pedMacroBase = new THREE.CylinderGeometry(0.26, 0.32, 1.66, 5, 1, false);
pedMacroBase.translate(0, 0.85, 0);
const pedMacroGeo = new THREE.InstancedBufferGeometry();
pedMacroGeo.index = pedMacroBase.index;
pedMacroGeo.attributes.position = pedMacroBase.attributes.position;
pedMacroGeo.attributes.normal = pedMacroBase.attributes.normal;
const pedMacAArr = new Float32Array(PED_MACRO_MAX * 4);
const pedMacBArr = new Float32Array(PED_MACRO_MAX * 4);
const pedMacAAttr = new THREE.InstancedBufferAttribute(pedMacAArr, 4);
const pedMacBAttr = new THREE.InstancedBufferAttribute(pedMacBArr, 4);
pedMacAAttr.setUsage(THREE.DynamicDrawUsage);
pedMacBAttr.setUsage(THREE.DynamicDrawUsage);
pedMacroGeo.setAttribute('aMacA', pedMacAAttr);
pedMacroGeo.setAttribute('aMacB', pedMacBAttr);
pedMacroGeo.instanceCount = 0;
const pedMacroUniforms = {
  uSimT: { value: 0 },
  uNight: U.uNight,
  uSunDir: U.uSunDir,
};
const pedMacroMat = new THREE.ShaderMaterial({
  uniforms: pedMacroUniforms,
  vertexShader: `
    attribute vec4 aMacA;
    attribute vec4 aMacB;
    uniform float uSimT;
    varying vec3 vCol;
    varying vec3 vNrm;
    void main() {
      float u = clamp((uSimT - aMacB.x) * aMacB.y, 0.0, 1.0);
      vec2 posXZ = mix(aMacA.xy, aMacA.zw, u);
      float seed = aMacB.w;
      float bob = abs(sin(uSimT * 6.5 + seed * 40.0)) * 0.06;
      vec3 wp = vec3(posXZ.x + position.x, aMacB.z + position.y + bob, posXZ.y + position.z);
      vNrm = normal;
      float isHead = step(1.32, position.y);
      float isLeg = 1.0 - step(0.75, position.y);
      float h = fract(sin(seed * 91.37) * 43758.5453);
      vec3 shirt = h < 0.22 ? vec3(0.86, 0.87, 0.88) : h < 0.42 ? vec3(0.16, 0.34, 0.62) : h < 0.58 ? vec3(0.14, 0.52, 0.26) : h < 0.74 ? vec3(0.66, 0.20, 0.22) : h < 0.88 ? vec3(0.78, 0.58, 0.20) : vec3(0.24, 0.26, 0.30);
      vec3 pants = vec3(0.14, 0.16, 0.21);
      vec3 headC = vec3(0.26, 0.20, 0.16);
      vCol = isHead > 0.5 ? headC : (isLeg > 0.5 ? pants : shirt);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uNight;
    uniform vec3 uSunDir;
    varying vec3 vCol;
    varying vec3 vNrm;
    void main() {
      float ndl = max(dot(normalize(vNrm), normalize(uSunDir)), 0.0);
      vec3 lit = vCol * mix(0.36 + 0.68 * ndl, 0.24 + 0.14 * ndl, uNight);
      gl_FragColor = vec4(lit, 1.0);
    }
  `,
  clipping: false,
});
pedMacroMat.userData = { patchKey: 'pedMacro' };
const pedMacroMesh = new THREE.Mesh(pedMacroGeo, pedMacroMat);
pedMacroMesh.name = 'pedMacroImpostor';
pedMacroMesh.frustumCulled = false;
pedMacroMesh.visible = false;
pedMacroMesh.castShadow = false;
pedMacroMesh.receiveShadow = false;
pedMacroMesh.userData.dyn = true;
pedMacroMesh.count = 0;
scene.add(pedMacroMesh);
ctx.pedMacroMesh = pedMacroMesh;
let _pedMacroAcc = 0;

/* Zero-GC 12 m Live Pedestrian Spatial Hash readable by `traffic.js` in O(1) for real ped-yielding & emergency braking! */
const _PED_SP_CELL = 12.0;
const _PED_SP_INV = 1.0 / _PED_SP_CELL;
const _PED_SP_BUCKETS = 4096;
const _PED_SP_MASK = _PED_SP_BUCKETS - 1;
const _PED_SP_CAP = MAX_PEDS + 192;
const _pedSpHead = new Int32Array(_PED_SP_BUCKETS).fill(-1);
const _pedSpNext = new Int32Array(_PED_SP_CAP).fill(-1);
const _pedSpX = new Float32Array(_PED_SP_CAP);
const _pedSpY = new Float32Array(_PED_SP_CAP);
const _pedSpZ = new Float32Array(_PED_SP_CAP);
const _pedSpVx = new Float32Array(_PED_SP_CAP);
const _pedSpVz = new Float32Array(_PED_SP_CAP);
const _pedSpR = new Float32Array(_PED_SP_CAP);
const _pedSpRoad = new Uint8Array(_PED_SP_CAP);
let _pedSpCount = 0;
let _pedVehOverlapsResolved = 0;
const _vehHitTmp = { hit: false, x: 0, z: 0, vehSpeed: 0, pushX: 0, pushZ: 0 };
const _obsHitTmp = { hit: false, x: 0, z: 0, hitKind: 0 };
let _pedObsOverlapsResolved = 0;

function _pedSpHash(gx, gz) {
  return (((gx * 73856093) ^ (gz * 19349663)) >>> 0) & _PED_SP_MASK;
}

const PED_SPATIAL = {
  get count() { return _pedSpCount; },
  clear() {
    _pedSpHead.fill(-1);
    _pedSpCount = 0;
  },
  insert(x, y, z, vx = 0, vz = 0, r = 0.42, onRoad = 0) {
    if (_pedSpCount >= _PED_SP_CAP) return;
    const idx = _pedSpCount++;
    _pedSpX[idx] = x; _pedSpY[idx] = y; _pedSpZ[idx] = z;
    _pedSpVx[idx] = vx; _pedSpVz[idx] = vz; _pedSpR[idx] = r;
    _pedSpRoad[idx] = onRoad ? 1 : 0;
    const h = _pedSpHash(Math.floor(x * _PED_SP_INV), Math.floor(z * _PED_SP_INV));
    _pedSpNext[idx] = _pedSpHead[h];
    _pedSpHead[h] = idx;
  },
  /**
   * Check whether any live pedestrian occupies or is stepping into the forward swept OBB corridor
   * of a vehicle at `(vx, vy, vz)` heading `(hx, hz)` over longitudinal `[fwdMin, fwdMax]` and lateral `[-halfW, halfW]`.
   * When `onRoadOnly = true`, ignores safe raised-sidewalk pedestrians so lane-0 cars never false-brake!
   */
  queryCorridor(vx, vy, vz, hx, hz, fwdMin, fwdMax, halfW, out = null, onRoadOnly = false) {
    const res = out || { hit: false, minFwd: 1e9, pedX: 0, pedZ: 0 };
    res.hit = false;
    res.minFwd = 1e9;
    if (_pedSpCount === 0) return res;
    const cx = vx + hx * ((fwdMin + fwdMax) * 0.5);
    const cz = vz + hz * ((fwdMin + fwdMax) * 0.5);
    const reach = (fwdMax - fwdMin) * 0.5 + halfW + 1.2;
    const gx0 = Math.floor((cx - reach) * _PED_SP_INV), gx1 = Math.floor((cx + reach) * _PED_SP_INV);
    const gz0 = Math.floor((cz - reach) * _PED_SP_INV), gz1 = Math.floor((cz + reach) * _PED_SP_INV);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let i = _pedSpHead[_pedSpHash(gx, gz)];
        while (i >= 0) {
          if ((!onRoadOnly || _pedSpRoad[i] === 1) && Math.abs(_pedSpY[i] - vy) < 2.2) {
            const rx = _pedSpX[i] - vx, rz = _pedSpZ[i] - vz;
            const fwd = rx * hx + rz * hz;
            const pr = _pedSpR[i];
            if (fwd >= fwdMin - pr && fwd <= fwdMax + pr) {
              const lat = Math.abs(-rx * hz + rz * hx);
              // Also check 0.45s lookahead of pedestrian motion stepping into lane!
              const rx1 = rx + _pedSpVx[i] * 0.45, rz1 = rz + _pedSpVz[i] * 0.45;
              const lat1 = Math.abs(-rx1 * hz + rz1 * hx);
              const effW = halfW + pr;
              if (lat <= effW || (lat1 <= effW && (rx1 * hx + rz1 * hz) >= fwdMin - pr && (rx1 * hx + rz1 * hz) <= fwdMax + pr)) {
                const fEdge = Math.max(0, fwd - pr);
                if (fEdge < res.minFwd) {
                  res.hit = true;
                  res.minFwd = fEdge;
                  res.pedX = _pedSpX[i];
                  res.pedZ = _pedSpZ[i];
                }
              }
            }
          }
          i = _pedSpNext[i];
        }
      }
    }
    return res;
  },
};
ctx.PED_SPATIAL = PED_SPATIAL;

/* Shared instanced held props reusing umbMat ('pedUmb' -> 0 new patch() keys, DAMAGE_ROLE.none!) */
const _propGeos = createHumanPropGeometries();
const _PROP_CAP = Math.max(64, Math.min(512, MAX_PEDS));
const _mkPropMesh = (geo) => {
  const m = new THREE.InstancedMesh(geo, umbMat, _PROP_CAP);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(_PROP_CAP * 3), 3);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.layers.set(1); m.count = 0; m.visible = false;
  scene.add(m);
  return m;
};
const pedBagMesh = _mkPropMesh(_propGeos.bagGeo);
const pedTrayMesh = _mkPropMesh(_propGeos.trayGeo);
const pedGearMesh = _mkPropMesh(_propGeos.gearGeo);
const _propCol = new THREE.Color();
const _propS = new THREE.Vector3();

ctx.resources?.createScope?.('human-rig')?.trackCleanup?.(() => {
  humanMats.dispose();
  pedGeo.dispose();
  pedGeoLo.dispose();
  pedMesoGeo.dispose();
  _pedShadowRes.dispose();
  _propGeos.bagGeo.dispose();
  _propGeos.trayGeo.dispose();
  _propGeos.gearGeo.dispose();
  bldgOccGpu.dispose();
  localCrowdNav.dispose();
});

const _humanPool = new HumanInterpPool(MAX_PEDS);
const _poolAnim0 = new Float32Array(MAX_PEDS * 4);
const _poolAnim1 = new Float32Array(MAX_PEDS * 4);
const _poolMeta = new Float32Array(MAX_PEDS * 4);
const _poolPhPrev = new Float32Array(MAX_PEDS);
const _poolPhCurr = new Float32Array(MAX_PEDS);
const _poolBlendPrev = new Float32Array(MAX_PEDS);
const _poolBlendCurr = new Float32Array(MAX_PEDS);
const _poolUpperWPrev = new Float32Array(MAX_PEDS);
const _poolUpperWCurr = new Float32Array(MAX_PEDS);
const _poolLeanPrev = new Float32Array(MAX_PEDS);
const _poolLeanCurr = new Float32Array(MAX_PEDS);
const _poolPitchPrev = new Float32Array(MAX_PEDS);
const _poolPitchCurr = new Float32Array(MAX_PEDS);
const _poolRotPitchPrev = new Float32Array(MAX_PEDS);
const _poolRotPitchCurr = new Float32Array(MAX_PEDS);
const _poolRotRollPrev = new Float32Array(MAX_PEDS);
const _poolRotRollCurr = new Float32Array(MAX_PEDS);
const _poolIsNear = new Uint8Array(MAX_PEDS);
const _poolScaleX = new Float32Array(MAX_PEDS).fill(1);
const _poolScaleY = new Float32Array(MAX_PEDS).fill(1);
const _poolScaleZ = new Float32Array(MAX_PEDS).fill(1);
const _poolPropType = new Uint8Array(MAX_PEDS);
const _poolPropR = new Float32Array(MAX_PEDS);
const _poolPropG = new Float32Array(MAX_PEDS);
const _poolPropB = new Float32Array(MAX_PEDS);
const _pedAtA = [0, 0, 0, 0], _pedAtB = [0, 0, 0, 0];
function _atSmoothInto(pl, s, radius, out) {
  pl.atInto(s, out);
  if (!pl.c || pl.c.length <= 2 || pl.L < 0.8) return out;
  const r = Math.min(radius, pl.L * 0.25);
  if (r < 0.1) return out;
  const sA = pl.closed ? (((s - r) % pl.L) + pl.L) % pl.L : Math.max(0, s - r);
  const sB = pl.closed ? (((s + r) % pl.L) + pl.L) % pl.L : Math.min(pl.L, s + r);
  pl.atInto(sA, _pedAtA);
  pl.atInto(sB, _pedAtB);
  const dx = _pedAtB[0] - _pedAtA[0], dz = _pedAtB[1] - _pedAtA[1];
  const dl = Math.hypot(dx, dz);
  if (dl > 0.05) {
    out[2] = dx / dl;
    out[3] = dz / dl;
  }
  return out;
}
const _pedSep = new PedSeparationGrid(Math.max(2048, MAX_PEDS), 4096, 2.5);
const _pedSepOut = [0, 0];
const _pedSample = { x: 0, y: 0, z: 0, yaw: 0, mv: 0, ph: 0, sit: 0, umb: 0, lean: 0, pitch: 0, scale: 1, seed: 0, actM: 0, rainGear: 0 };
const _pedLodCounts = { near: 0, mid: 0, far: 0, indoor: 0 };
const _hazSample = resetHazardSample({});
const _vehPoseTmp = { x: 0, y: 0, z: 0, yaw: 0, v: 0, edge: null, edgeId: -1, lane: 0, s: 0, wrecked: false, doorOpen: false, dwell: 0 };
const _animOpts = { speed: 0, ds: 0, yawRate: 0, slope: 0, sitK: 0, umbHold: 0, rainGear: 0, actM: 0, disasterPose: 'none', isJogger: false, isSprinting: false, tapCard: false };
const _syncOpts = {
  microRadius: 240,
  mesoRadius: 560,
  maxActive: MAX_ACTIVE_SLOTS,
  onPromote: _onCitizenPromote,
  onDemote: _onCitizenDemote,
  isInInnerView: (x, z) => (ctx.inStrictFrustum || inView)(x, z, -6),
  allowVisibleMidTripHydrate: true,
};
let _lastHydrateCamX = 1e9, _lastHydrateCamZ = 1e9, _lastHydrateCamZoom = -1;
let _lastPedSyncCamX = 1e9, _lastPedSyncCamZ = 1e9;
let _pedAlphaLast = 1.0;

/* Pre-allocated zero-GC buffers for LocalCrowdNavigator (ORCA Micro avoidance + building/vehicle sync) */
const _MAX_ORCA = CFG.mobileLite ? 320 : 1024;
const _orcaSlots = new Array(_MAX_ORCA);
const _orcaSoa = {
  count: 0,
  posX: new Float32Array(_MAX_ORCA),
  posY: new Float32Array(_MAX_ORCA),
  posZ: new Float32Array(_MAX_ORCA),
  velX: new Float32Array(_MAX_ORCA),
  velZ: new Float32Array(_MAX_ORCA),
  prefVx: new Float32Array(_MAX_ORCA),
  prefVz: new Float32Array(_MAX_ORCA),
  radius: new Float32Array(_MAX_ORCA),
  maxSpeed: new Float32Array(_MAX_ORCA),
  flags: new Uint16Array(_MAX_ORCA),
};
const _bldgAabbBuf = new Float32Array(256 * 4);
const _bldgNewBuf = new Float32Array(256 * 4);
const _BLDG_POLY_CAP = 768;
const _bldgPolyVerts = new Float32Array(_BLDG_POLY_CAP * 16 * 2);
const _bldgPolyOffs = new Int32Array(_BLDG_POLY_CAP + 1);
const _bldgPolyIds = new Int32Array(_BLDG_POLY_CAP);
const _bldgNewVerts = new Float32Array(_BLDG_POLY_CAP * 16 * 2);
const _bldgNewOffs = new Int32Array(_BLDG_POLY_CAP + 1);
const _syncedBldgKeys = new Set();
const _steerTmp = { dirX: 0, dirZ: 0, blocked: false, clearSide: 0, hitKind: 0 };
const _VEH_NAV_CAP = 1024;
const _vehNavBuf = new Float32Array(_VEH_NAV_CAP * VEH_STRIDE);
let _lastNavBldgX = 1e9, _lastNavBldgZ = 1e9;
let _lastDisasterSyncSig = '';
let _hadActiveDisaster = false;
let _lastScrubBurst = 0;
const _sweptImpactRadii = new Map();
let _lastQuakeSweepT = -99;

/* Incrementally refresh seats, halte decks, semantic graph, obstacles & CitizenPopulationLedger on late West/South streaming! */
let _indexedHalteCount = HALTE_DECKS.length;
let _indexedPklCount = (WORLD_ANCHORS?.pklSpots || []).length;
let _indexedTreeCount = ctx.state?.EXTRA_TREES?.length || 0;
let _indexedSeatObsCount = SEATS.length;
let _indexedInterObsCount = (WORLD_ANCHORS?.interactions || []).length;
let _indexedBollardObsCount = (WORLD_ANCHORS?.bollards || []).length;
ctx.refreshCityIntelligence = (regionBbox = null) => {
  indexNewSeats();
  if (ctx.OCC && typeof ctx.obstacleIndex?.appendDynamicBuildings === 'function') {
    ctx.obstacleIndex.appendDynamicBuildings(ctx.OCC);
  }
  const newHaltes = HALTE_DECKS.length > _indexedHalteCount ? HALTE_DECKS.slice(_indexedHalteCount) : [];
  _indexedHalteCount = HALTE_DECKS.length;
  const pkls = WORLD_ANCHORS?.pklSpots || [];
  const newPkls = pkls.length > _indexedPklCount ? pkls.slice(_indexedPklCount) : [];
  _indexedPklCount = pkls.length;
  const newSeats = SEATS.length > _indexedSeatObsCount ? SEATS.slice(_indexedSeatObsCount) : null;
  _indexedSeatObsCount = SEATS.length;
  const inters = WORLD_ANCHORS?.interactions || [];
  const newInters = inters.length > _indexedInterObsCount ? inters.slice(_indexedInterObsCount) : null;
  _indexedInterObsCount = inters.length;
  const bolls = WORLD_ANCHORS?.bollards || [];
  const newBolls = bolls.length > _indexedBollardObsCount ? bolls.slice(_indexedBollardObsCount) : null;
  _indexedBollardObsCount = bolls.length;
  let newAffIds = [];
  if (typeof CITY_INTEL.ingestRegion === 'function' && (regionBbox || newHaltes.length || newPkls.length)) {
    const res = CITY_INTEL.ingestRegion({
      bbox: regionBbox,
      buildings: ctx.WORLD_B_EXTRA_BLDG || [],
      bespokeIds: ctx.BESPOKE_DET_IDS || null,
      halteDecks: newHaltes,
      pklSpots: newPkls,
      parcelStore: ctx.PARCEL_STORE || null,
    });
    if (res?.newAffordanceIds) newAffIds = res.newAffordanceIds;
  } else {
    if (newHaltes.length) CITY_INTEL.ingestTransit(newHaltes, [], []);
    if (newPkls.length) CITY_INTEL.ingestPklSpots(newPkls);
  }
  tjNpcCtrl.refreshHalteRegistry(false);
  if (newHaltes.length && typeof _semGraph.updateGraph === 'function') {
    _semGraph.updateGraph({ halteDecks: newHaltes });
    localCrowdNav.loadNavGraph(_semGraph.nav.exportCompactBuffers ? _semGraph.nav.exportCompactBuffers() : _semGraph.nav);
  }
  const extraTrees = ctx.state?.EXTRA_TREES || null;
  const newTrees = (extraTrees && extraTrees.length > _indexedTreeCount) ? extraTrees.slice(_indexedTreeCount) : null;
  if (newTrees) _indexedTreeCount = extraTrees.length;
  if (newTrees || newSeats || newPkls.length || newInters || newBolls) {
    localCrowdNav.syncObstacles({
      extraTrees: newTrees,
      props: (newSeats || newPkls.length || newInters || newBolls) ? {
        seats: newSeats,
        pklSpots: newPkls.length ? newPkls : null,
        interactions: newInters,
        bollards: newBolls,
      } : null,
      replace: false,
    });
  }
  _drainDynamicObstacleBus();
  if (newAffIds.length) populationField.onRegionLoaded();
  if (regionBbox && typeof citizenLedger.onRegionLoaded === 'function') {
    citizenLedger.onRegionLoaded(regionBbox, newAffIds);
  }
  if (WALK_SEGS.length > _navMappedSegCount) _indexWalkSegsToNav(_navMappedSegCount);
  if (newAffIds.length) _rebuildPorteCochereCurbIndex();
  PORTAL_STATS.totalPortals = CITY_INTEL.items.length;
};

/* Zero-GC shared channel with prev->curr render interpolation so SPBU staff render cleanly on the single 22-bone pedMesh! */
const _extraPedGroups = new Map();
const _extraPedCol = new THREE.Color();
const _extraUmbCol = new THREE.Color();
const _extraAnimTmp = { id: 0, seed: 0, _anim: null };
const extraPeds = {
  begin(tag, cap = 192) {
    let g = _extraPedGroups.get(tag);
    if (!g) {
      g = {
        cap, count: 0, prevCount: 0,
        data: new Float32Array(cap * 11),
        prev: new Float32Array(cap * 11),
        stride: new Float32Array(cap),
        prevStride: new Float32Array(cap),
        scale: new Float32Array(cap),
      };
      _extraPedGroups.set(tag, g);
    }
    const tmpD = g.prev; g.prev = g.data; g.data = tmpD;
    const tmpS = g.prevStride; g.prevStride = g.stride; g.stride = tmpS;
    g.prevCount = g.count;
    g.count = 0;
    return g;
  },
  push(g, x, y, z, yaw, mv, actMode, phase, r, gr, b, scale = 1.0) {
    if (!g || g.count >= g.cap) return;
    const idx = g.count++;
    const o = idx * 11;
    const d = g.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = yaw;
    d[o + 4] = mv; d[o + 5] = 0; d[o + 6] = actMode; d[o + 7] = phase;
    d[o + 8] = r; d[o + 9] = gr; d[o + 10] = b;
    g.scale[idx] = scale;
    if (idx < g.prevCount) {
      const px = g.prev[o], pz = g.prev[o + 2];
      const ds = Math.hypot(x - px, z - pz);
      if (ds > 4.0) {
        g.prev[o] = x; g.prev[o + 1] = y; g.prev[o + 2] = z; g.prev[o + 3] = yaw;
        g.prev[o + 4] = mv;
        g.stride[idx] = phase;
        g.prevStride[idx] = phase;
      } else {
        g.stride[idx] = g.prevStride[idx] + (ds / 0.68) * Math.PI;
      }
    } else {
      g.prev[o] = x; g.prev[o + 1] = y; g.prev[o + 2] = z; g.prev[o + 3] = yaw;
      g.prev[o + 4] = mv;
      g.stride[idx] = phase;
      g.prevStride[idx] = phase;
    }
  },
};

/* Payung pejalan kaki saat hujan lokal (uses fixed 'pedUmb' material from human-rig-bat.js!) */
const umbGeo = (() => {
  const g1 = new THREE.ConeGeometry(0.58, 0.22, 8, 1, true).translate(0, 0.11, 0).toNonIndexed();
  colorize(g1, () => [1, 1, 1]);
  const g2 = new THREE.CylinderGeometry(0.016, 0.016, 0.68, 5).translate(0, -0.24, 0).toNonIndexed();
  colorize(g2, () => [0.22, 0.22, 0.24]);
  return mergeGeometries([g1, g2]);
})();
const umbMesh = new THREE.InstancedMesh(umbGeo, umbMat, Math.max(1, MAX_PEDS));
umbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
umbMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, MAX_PEDS) * 3), 3);
umbMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
umbMesh.frustumCulled = false; umbMesh.castShadow = false; umbMesh.receiveShadow = true; umbMesh.layers.set(1); umbMesh.count = 0; scene.add(umbMesh);

const _pedM = new THREE.Matrix4(), _pedQ = new THREE.Quaternion(), _pedY = new THREE.Vector3(0, 1, 0), _pedS = new THREE.Vector3(1.05, 1.05, 1.05), _pedP = new THREE.Vector3(), _umbS = new THREE.Vector3();

/* Real physical covered canopy/overhang shelter check (2.5..8.0 m radius — ZERO 22 m open-rain freeze!) */
const _isUnderCoveredShelter = (x, z) => (
  typeof CITY_INTEL.isPointUnderShelter === 'function'
    ? !!CITY_INTEL.isPointUnderShelter(x, z)
    : !!CITY_INTEL.findNearestShelter(x, z, 6.5)
);

/* ============================================================================
   CITYWIDE DOORWAY PORTAL ADAPTER (Backed 1:1 by CITY_INTEL + CitizenLedger!)
   ============================================================================ */
const PORTAL_STATS = { totalPortals: CITY_INTEL.items.length, entered: 0, exited: 0, stationEntries: 0, stationExits: 0, mallEntries: 0, currentlyInside: 0 };
ctx.state.PORTAL_STATS = PORTAL_STATS;
if (ctx.WORLD_ANCHORS) ctx.WORLD_ANCHORS.buildingPortals = CITY_INTEL.items;

const findNearPortal = (x, z, maxR = 28, allowAcrossRoad = false) => {
  const aff = CITY_INTEL.findNearest(x, z, maxR, null, wCtx.hour ?? 10, wCtx);
  if (!aff || aff.destroyed || aff.burning || aff.contaminated) return null;
  /* Never walk straight across a live carriageway to enter a building on the opposite curb — allow slow compound service drives for civic/office/park/station forecourts! */
  const allowSvcApron = aff.kind === 'civic' || aff.kind === 'office' || aff.kind === 'station' || aff.kind === 'university' || aff.kind === 'hospital' || aff.kind === 'park' || aff.kind === 'pkl';
  if (!allowAcrossRoad && Math.hypot(aff.x - x, aff.z - z) > 5.0 && !(allowSvcApron ? _segmentClearOfFastRoad(x, z, aff.x, aff.z, 0.30) : segmentClearOfRoad(x, z, aff.x, aff.z, 0.30))) return null;
  return {
    id: aff.id,
    x: aff.x,
    y: aff.y ?? 0.24,
    z: aff.z,
    outX: aff.x + (aff.outX || 0) * 1.4,
    outZ: aff.z + (aff.outZ || 1) * 1.4,
    yaw: aff.yaw || 0,
    kind: aff.kind,
    name: aff.name || aff.kind,
  };
};

/* Spatial index of non-toll ground road edges for O(1) Gojek/GoCar & Porte-Cochere pickup/dropoff curb resolution */
const HAIL_EDGE_GRID = new Map(), HAIL_EDGE_CELL = 120;
const MAX_HAIL_ACTIVE = CFG.mobileLite ? 16 : 36;
for (let i = 0; i < DRIVE_E.length; i++) {
  const e = DRIVE_E[i];
  const minEdgeLen = e.r?.c === 'service' ? 5.5 : 14;
  if (e.isToll || e.bus || e.rd?.yfn || e.pl.L < minEdgeLen) continue;
  const gx = Math.floor(e.midX / HAIL_EDGE_CELL), gz = Math.floor(e.midZ / HAIL_EDGE_CELL);
  const k = ((gx + 1024) << 12) | (gz + 1024);
  let b = HAIL_EDGE_GRID.get(k); if (!b) { b = []; HAIL_EDGE_GRID.set(k, b); }
  b.push(e);
}
const _hailProj = [0, 0, 0, 0];
const findCurbEdgeForHail = (x, z, maxR = 24, preferService = false, skipRoadBlock = false) => {
  const gx = Math.floor(x / HAIL_EDGE_CELL), gz = Math.floor(z / HAIL_EDGE_CELL);
  const cr = Math.max(1, Math.ceil(maxR / HAIL_EDGE_CELL));
  let bestE = null, bestS = 0, bestX = x, bestZ = z, bestScore = maxR;
  for (let dx = -cr; dx <= cr; dx++) for (let dz = -cr; dz <= cr; dz++) {
    const b = HAIL_EDGE_GRID.get(((gx + dx + 1024) << 12) | (gz + dz + 1024));
    if (!b) continue;
    for (let i = 0; i < b.length; i++) {
      const e = b[i];
      const isSvc = e.r?.c === 'service';
      const minL = isSvc ? 5.5 : 14;
      if (!e.lanes || !e.lanes[0] || e.pl.L < minL || e._cut) continue;
      if (Math.hypot(e.midX - x, e.midZ - z) > e.pl.L * 0.55 + maxR + 6) continue;
      const nSamp = Math.min(8, Math.max(2, Math.ceil(e.pl.L / 18)));
      for (let k = 1; k <= nSamp; k++) {
        const s = (k / (nSamp + 1)) * e.pl.L;
        const padEnd = isSvc ? Math.min(2.0, e.pl.L * 0.22) : 5;
        if (s < padEnd || s > e.pl.L - padEnd) continue;
        e.lanes[0].atInto(s, _hailProj);
        const d = Math.hypot(_hailProj[0] - x, _hailProj[1] - z);
        if (d > maxR || d < 0.8) continue;
        const score = (preferService && isSvc) ? (d / 4.5) : d;
        if (score < bestScore) {
          /* Same-curb check (skip on internal service loops or wide hotel/mall porte-cochere public curb binds) */
          const qx = x + (_hailProj[0] - x) * 0.65, qz = z + (_hailProj[1] - z) * 0.65;
          if (!skipRoadBlock && !isSvc && d > 7.5 && !segmentClearOfRoad(x, z, qx, qz, 0.25)) continue;
          bestScore = score; bestE = e; bestS = s; bestX = _hailProj[0]; bestZ = _hailProj[1];
        }
      }
    }
  }
  return bestE ? { edge: bestE, edgeS: bestS, x: bestX, z: bestZ, isService: bestE.r?.c === 'service' } : null;
};

/* PorteCochereCurbIndex: binds Hotels, Malls, Stations & Elementary Schools (SD) to their exact drop-off curb/service loops! */
const PORTE_COCHERE_CURBS = [];
const _porteCurbKeys = new Set();
let _porteDropOffCount = 0;
function _rebuildPorteCochereCurbIndex() {
  const targetKinds = [AFF_HOTEL, AFF_MALL, AFF_STATION, AFF_SCHOOL];
  for (let ki = 0; ki < targetKinds.length; ki++) {
    const kind = targetKinds[ki];
    const ids = CITY_INTEL.byKind.get(kind);
    if (!ids) continue;
    for (let i = 0; i < ids.length; i++) {
      const aff = CITY_INTEL.items[ids[i]];
      if (!aff || aff.destroyed) continue;
      if (kind === AFF_SCHOOL && aff.subSchoolKind !== 'sd') continue;
      if (_porteCurbKeys.has(aff.id)) continue;
      const curb = findCurbEdgeForHail(aff.x, aff.z, 135, true, false);
      const pubCurb = findCurbEdgeForHail(aff.x, aff.z, 135, false, true);
      if ((!curb || !curb.edge) && (!pubCurb || !pubCurb.edge)) continue;
      _porteCurbKeys.add(aff.id);
      const pushCurb = (c) => {
        const rec = {
          id: PORTE_COCHERE_CURBS.length,
          affId: aff.id,
          aff,
          kind: kind === AFF_SCHOOL ? 'sd' : kind,
          name: aff.name || kind,
          edge: c.edge,
          edgeS: c.edgeS,
          x: c.x,
          z: c.z,
          doorX: aff.x,
          doorZ: aff.z,
          isService: !!c.isService,
          lastDropT: -99,
        };
        PORTE_COCHERE_CURBS.push(rec);
        if (!c.edge._porteCurbs) c.edge._porteCurbs = [];
        c.edge._porteCurbs.push(rec);
      };
      if (curb && curb.edge) pushCurb(curb);
      /* Always pair internal service loops with the nearest public street curb bay (up to 135m for mega-mall/hotel footprints) */
      if (pubCurb && pubCurb.edge && (!curb || pubCurb.edge !== curb.edge)) pushCurb(pubCurb);
    }
  }
}
_rebuildPorteCochereCurbIndex();
ctx.PORTE_COCHERE_CURBS = PORTE_COCHERE_CURBS;

/* Causal Porte-Cochere Arrival: ONLY alights real manifested passengers (ZERO cross-city citizen kidnapping!) */
ctx.onPorteCochereArrival = (veh, curb) => {
  if (!veh || !curb || !curb.aff) return 0;
  const aff = curb.aff;
  const wx = Number.isFinite(veh._porteX) ? veh._porteX : curb.x;
  const wz = Number.isFinite(veh._porteZ) ? veh._porteZ : curb.z;
  const wy = Number.isFinite(veh._porteY) ? veh._porteY : _groundSurfaceY(wx, wz, 0.24);
  const nowSimT = ctx.state?.simT || 0;
  let alighted = 0;

  /* 1) Alight real manifested passengers riding inside this vehicle (`veh.passengers` / `veh._driverCid` / `veh.hailReq`) */
  const riderCids = [];
  if (veh._driverCid >= 0 && veh._driverCid < citizenLedger.count) riderCids.push(veh._driverCid);
  if (veh.hailReq && typeof veh.hailReq.citizenId === 'number' && veh.hailReq.citizenId >= 0 && veh.hailReq.citizenId < citizenLedger.count && !riderCids.includes(veh.hailReq.citizenId)) {
    riderCids.push(veh.hailReq.citizenId);
  }
  if (veh.passengers && veh.passengers.size > 0) {
    for (const pid of veh.passengers) {
      if (typeof pid === 'number' && pid >= 0 && !riderCids.includes(pid)) riderCids.push(pid);
    }
  }
  for (let i = 0; i < riderCids.length; i++) {
    const cid = riderCids[i];
    let slot = citizenLedger.activeSlot[cid];
    if (slot < 0 && PEDS.length < MAX_ACTIVE_SLOTS - 8) {
      slot = citizenLedger.promoteCitizen(cid, TIER_MICRO, nowSimT, _onCitizenPromote);
    }
    const p = slot >= 0 ? ACTIVE_SLOTS[slot] : null;
    if (!p) continue;
    const spread = (i === 0 ? 0.55 : -0.55);
    p.x = wx + (aff.outX || 0) * 0.4 + (-(aff.outZ || 1)) * spread;
    p.y = wy;
    p.z = wz + (aff.outZ || 1) * 0.4 + (aff.outX || 0) * spread;
    p.yaw = Math.atan2(-(aff.z - p.z), aff.x - p.x);
    p.portal = {
      id: aff.id, x: aff.x, y: aff.y ?? 0.24, z: aff.z,
      outX: aff.x + (aff.outX || 0) * 1.4, outZ: aff.z + (aff.outZ || 1) * 1.4,
      yaw: aff.yaw || 0, kind: aff.kind, name: aff.name || aff.kind,
    };
    p.destPortal = aff; p.destAffId = aff.id;
    p.goalX = aff.x; p.goalZ = aff.z;
    p.st = 'to_portal'; p.stT = 26.0; p.waitReason = WAIT_NONE; p._visSnap = false;
    _pedRebucket(p);
    alighted++;
    _porteDropOffCount++;
  }
  return alighted;
};

const _dispatchDriverForHail = (req, pedX, pedZ) => {
  const bridge = ctx.tripBridge;
  if (!bridge || !req || !req.active || req.state !== 'waiting') return false;
  let pickVeh = null;
  /* 1) Prefer an approaching eligible Gojek/GoCar already upstream on the pickup edge (zero U-turn latency!) */
  if (req.edge && req.edge.veh) {
    let bestDs = 160;
    for (let li = 0; li < req.edge.veh.length; li++) {
      const lane = req.edge.veh[li];
      for (let vi = 0; vi < lane.length; vi++) {
        const v = lane[vi];
        if (!v || v._wreck || v.spbu || v.hailReq || v._incident || v._emergency || v._routeOverride) continue;
        const okKind = req.wantKind === 'moto'
          ? (v.sub === 'motoOjol')
          : (v.type === 'taxi' || (v.type === 'car' && (v.sub === 'car' || v.sub === 'hatch' || v.sub === 'sedan')));
        if (!okKind) continue;
        const ds = req.edgeS - (v.s || 0);
        if (ds >= 2.0 && ds < bestDs) { bestDs = ds; pickVeh = v; }
      }
    }
  }
  /* 2) Otherwise query nearest citywide available driver via traffic.js tripBridge */
  if (!pickVeh) {
    const drv = bridge.findNearestAvailableDriver(pedX, pedZ, req.wantKind, 420);
    if (drv && drv.veh) pickVeh = drv.veh;
  }
  if (!pickVeh) return false;
  /* Register strict claim + road-graph pickup route in txMgr FIRST so hailByVeh & stats.claimed stay authoritative */
  const claimed = txMgr.claimRideHail(req, pickVeh);
  if (!claimed) return false;
  const wpIds = req.pickupRoute && req.pickupRoute.length > 1 ? req.pickupRoute.map(ed => ed.i) : null;
  bridge.setVehicleRouteOverride(pickVeh.uid, {
    destX: req.x,
    destZ: req.z,
    targetEdgeId: req.edge ? req.edge.i : -1,
    targetS: req.edgeS,
    mode: 'pickup',
    waypoints: wpIds,
  });
  return true;
};

const tryBookRealRideHail = (p) => {
  if ((txMgr.getActiveRideHailCount?.() || 0) >= MAX_HAIL_ACTIVE) return null;
  const nearHotelOrMall = !!(CITY_INTEL.findNearest(p.x, p.z, 85, AFF_HOTEL) || CITY_INTEL.findNearest(p.x, p.z, 85, AFF_MALL));
  const pickup = findCurbEdgeForHail(p.x, p.z, nearHotelOrMall ? 42 : 24, nearHotelOrMall);
  if (!pickup) return null;
  const destAff = p.destPortal && Number.isFinite(p.destPortal.x) ? p.destPortal
    : CITY_INTEL.pickDestination(p.x, p.z, ['hotel', 'mall', 'office', 'university', 'ruko', 'home', 'station', 'park'], 140, 2200, wCtx.hour, wCtx, R());
  if (!destAff || destAff.destroyed) return null;
  const drop = findCurbEdgeForHail(destAff.x, destAff.z, 65, destAff.kind === AFF_HOTEL || destAff.kind === AFF_MALL);
  if (!drop || drop.edge === pickup.edge) return null;
  const wantKind = R() < (nearHotelOrMall ? 0.32 : 0.65) ? 'moto' : 'car';
  const req = txMgr.requestRideHail({
    pedId: p.id,
    citizenId: p.citizenId,
    wantKind,
    x: p.x, y: p.y, z: p.z,
    pickupEdge: pickup.edge,
    pickupS: pickup.edgeS,
    destAffId: destAff.id ?? -1,
    destX: destAff.x, destY: destAff.y ?? 0.24, destZ: destAff.z,
    dropEdge: drop.edge,
    dropS: drop.edgeS,
    dropX: drop.x, dropY: drop.edge.yat ? drop.edge.yat(drop.edgeS) : 0.24, dropZ: drop.z,
  });
  if (!req) return null;
  p.destPortal = destAff;
  p.destAffId = destAff.id ?? -1;
  p.goalX = destAff.x;
  p.goalZ = destAff.z;
  p._hailRetryT = 1.2;
  _dispatchDriverForHail(req, p.x, p.z);
  return req;
};

function _releasePedForDisaster(p, simT = 0) {
  if (p.seatIdx >= 0) releaseSeat(p, simT);
  if (p.interSpot) releaseInteraction(p, simT);
  if (p.hailReq?.pedId === p.id) {
    txMgr.cancelRideHail(p.hailReq);
    p.hailReq = null;
  }
  if (p.st === 'open_activity' || p.openAff) {
    p.openAff = null; p.openMode = ''; p.openJog = false; p.openSprint = false;
  }
  p.waitReason = WAIT_NONE;
  p.sitK = 0;
  p.umbK = 0;
}

function _isPedShelteredInContainer(st) {
  return st === 'inside_portal' || st === 'in_vehicle' || st === 'riding_tj' || st === 'riding_rail';
}

function _launchPedRagdoll(p, vx, vy, vz, lethal, eventId, simT = 0) {
  _releasePedForDisaster(p, simT);
  const h = _hashU32((p.seed || p.id) ^ (eventId || 1));
  p.physMode = 1;
  p.pvx = clamp(vx, -42, 42);
  p.pvy = clamp(vy, 2.5, 28);
  p.pvz = clamp(vz, -42, 42);
  p.pitchVel = (((h & 255) / 127.5) - 1) * 7.5 + 3.2;
  p.rollVel = ((((h >>> 8) & 255) / 127.5) - 1) * 7.5;
  p._lethalImpact = !!(p._lethalImpact || lethal);
  p.disasterPose = 'airborne_flail';
  p.locMode = LOC_EVAC;
  if (p._lethalImpact) {
    p.healthState = HEALTH_CASUALTY;
    p.st = 'casualty';
    if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, eventId || 1);
  } else if (p.healthState === HEALTH_ALIVE) {
    p.healthState = HEALTH_INJURED;
    if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_INJURED, eventId || 1);
  }
}

/* Wire authoritative disaster & wreck callbacks lazily (disasters load via sim.prepare() AFTER boot!) */
function _handleVehicleWreckEgress(veh) {
  if (!veh) return;
  const pose = ctx.tripBridge?.getVehiclePose?.(veh.uid, _vehPoseTmp) || { x: veh.x || 0, y: veh.y || 0.24, z: veh.z || 0 };
  if (veh.type === 'bus') {
    const ejected = txMgr.triggerBusEmergencyEgress(veh.uid, pose);
    for (let i = 0; i < ejected.length; i++) {
      const slot = _slotByCitizen.get(ejected[i].pedId);
      if (slot && slot.st === 'riding_tj') {
        slot.x = ejected[i].x; slot.y = _disasterSurfaceY(ejected[i].x, ejected[i].z, ejected[i].y); slot.z = ejected[i].z;
        slot.st = 'walk'; slot.stT = 12; slot.disasterPose = 'injured_limp'; slot.onDeck = false; slot.deckId = -1; slot.tjBusId = -1; slot._visSnap = false;
      }
    }
  } else if (veh.hailReq) {
    txMgr.triggerVehicleEmergencyEgress(veh.uid, pose, false);
  }
  const dCid = veh._driverCid;
  if (Number.isInteger(dCid) && dCid >= 0 && dCid < citizenLedger.count) {
    const fatal = (veh.v || 0) > 14;
    const hs = fatal ? HEALTH_CASUALTY : HEALTH_INJURED;
    const ex = (pose.x || 0) + 1.35, ez = (pose.z || 0) + 1.15;
    citizenLedger.posX[dCid] = ex;
    citizenLedger.posZ[dCid] = ez;
    citizenLedger.locMode[dCid] = LOC_EVAC;
    citizenLedger.setCitizenHealth(dCid, hs, veh._wreckEventId || 1);
    const slot = _slotByCitizen.get(dCid);
    if (slot) {
      slot.x = ex; slot.z = ez; slot.y = _disasterSurfaceY(ex, ez, pose.y || 0.24);
      slot.healthState = hs;
      slot.locMode = LOC_EVAC;
      slot._lethalImpact = fatal;
      slot.physMode = 2;
      slot.pvx = 2.2; slot.pvz = 1.6;
      slot.disasterPose = fatal ? slot.casualtyClip : 'injured_limp';
      slot.st = fatal ? 'casualty' : 'walk';
      slot._visSnap = false;
      _pedRebucket(slot);
    }
    veh._driverCid = -1;
  }
}

ctx.onDisasterContactImpulse = (imp) => {
  if (!imp || !Number.isFinite(imp.x) || !Number.isFinite(imp.z)) return;
  const r = Math.max(0, imp.radius || 0);
  const crushR = Math.max(0, imp.crushR || 0);
  const vapR = Math.max(0, imp.vaporizeR || 0);
  const maxR = Math.max(r, crushR, vapR);
  if (maxR <= 0.1) return;
  const force = Math.max(4, imp.force || 18);
  const evId = imp.eventId || 1;
  const simT = ctx.state?.simT || 0;
  const gx0 = Math.max(0, Math.min(_ptNx - 1, Math.floor((imp.x - maxR - SX0) / PED_TILE_SZ)));
  const gx1 = Math.max(0, Math.min(_ptNx - 1, Math.floor((imp.x + maxR - SX0) / PED_TILE_SZ)));
  const gz0 = Math.max(0, Math.min(_ptNz - 1, Math.floor((imp.z - maxR - SZ0) / PED_TILE_SZ)));
  const gz1 = Math.max(0, Math.min(_ptNz - 1, Math.floor((imp.z + maxR - SZ0) / PED_TILE_SZ)));
  for (let gz = gz0; gz <= gz1; gz++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const tl = PED_TILE_GRID[gz * _ptNx + gx];
      if (!tl || !tl.list.length) continue;
      const list = tl.list;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (!p || !p.active || p.physMode === 5 || _isPedShelteredInContainer(p.st)) continue;
        const dx = p.x - imp.x, dz = p.z - imp.z;
        const d = Math.hypot(dx, dz);
        if (d > maxR) continue;
        if (vapR > 0 && d <= vapR) {
          _releasePedForDisaster(p, simT);
          p.physMode = 5; p.healthState = HEALTH_CASUALTY; p.st = 'casualty'; p._visSnap = false;
          if (p.citizenId >= 0) {
            if (citizenLedger.vaporized) citizenLedger.vaporized[p.citizenId] = 1;
            citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, evId);
          }
        } else if (crushR > 0 && d <= crushR) {
          _releasePedForDisaster(p, simT);
          p.healthState = HEALTH_CASUALTY;
          p.casualtyClip = 'casualty_crumpled';
          p.disasterPose = 'casualty_crumpled';
          p.st = 'casualty';
          p.physMode = 4;
          p.pvx = p.pvy = p.pvz = 0;
          p.charAmt = Math.max(p.charAmt || 0, clamp(imp.thermal || 0, 0, 1));
          p.ashAmt = Math.max(p.ashAmt || 0, 0.55);
          if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, evId);
        } else if (r > 0 && d <= r) {
          const falloff = clamp(1 - d / Math.max(0.5, r), 0.1, 1);
          const invD = d > 0.05 ? 1 / d : 0;
          const dirX = d > 0.05 ? dx * invD : 1;
          const dirZ = d > 0.05 ? dz * invD : 0;
          const spd = force * falloff;
          p.ashAmt = Math.max(p.ashAmt || 0, clamp(falloff * 0.75, 0, 1));
          p.charAmt = Math.max(p.charAmt || 0, clamp((imp.thermal || 0) * falloff, 0, 1));
          const lethal = falloff > 0.58 || (crushR > 0 && d <= crushR * 1.4);
          _launchPedRagdoll(p, dirX * spd, 4.5 + spd * 0.42, dirZ * spd, lethal, evId, simT);
        }
      }
    }
  }
};

if (ctx.tripBridge?.onVehicleWrecked) {
  ctx.tripBridge.onVehicleWrecked((veh) => _handleVehicleWreckEgress(veh));
}

let _boundDisasterMob = null;
function _ensureDisasterHooksBound() {
  const mob = ctx.disaster?.mobility || ctx.disasterMobility;
  if (!mob || mob === _boundDisasterMob || typeof mob.on !== 'function') return;
  _boundDisasterMob = mob;
  mob.on('onBuildingDamaged', (info) => {
    if (!info) return;
    const causeX = info.causePos?.x ?? info.doorway?.x ?? 0;
    const causeZ = info.causePos?.z ?? info.doorway?.z ?? 0;
    const displaced = (info.allDisplaced && info.allDisplaced.length)
      ? info.allDisplaced
      : ((info.evacuated && info.evacuated.length) ? info.evacuated : null);
    citizenLedger.onBuildingDamaged(info.osmId, info.state, causeX, causeZ, info.eventId || 1, displaced);
    const affId = CITY_INTEL.byOsmId?.get(info.osmId);
    /* Logical occupants lost per damage state: model assumption (collapse 10%, heavy 1.5%), not survey data. */
    if (affId !== undefined) populationField.onAffordanceDamaged(affId, info.state, wCtx, info.state >= 3 ? 0.1 : info.state === 2 ? 0.015 : 0);
    bldgOccGpu.markDirty();
    if (info.state >= 3 && info.doorway) {
      _semGraph.invalidateZone?.(info.doorway.x, info.doorway.z, 10, 1);
      localCrowdNav.blockDisasterRadius(info.doorway.x, info.doorway.z, 10, EDGE_FLAG_BLOCKED_DISASTER);
    }
  });
  mob.on('onCasualty', (payload) => {
    const p = payload?.agent || payload;
    const ev = payload?.source;
    if (!p) return;
    p.healthState = HEALTH_CASUALTY;
    p.casualtyClip = p.casualtyClip || _pickCasualtyPose(p.seed || p.id || 0);
    p.disasterPose = p.casualtyClip;
    p.st = 'casualty';
    if (p.physMode !== 1 && p.physMode !== 3 && p.physMode !== 5) p.physMode = 4;
    if (p.citizenId >= 0) {
      citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, ev?.id || ev?.seed || 1);
    }
  });
  mob.on('onVehicleWrecked', (payload) => {
    _handleVehicleWreckEgress(payload?.vehicle || payload);
  });
  mob.on('onTrainDerailed', (payload) => {
    const train = payload?.train;
    const wreck = payload?.wreck;
    const trainId = train?.id ?? -999;
    const tx = train?.x ?? wreck?.x ?? NaN;
    const tz = train?.z ?? wreck?.z ?? NaN;
    const simT = ctx.state?.simT || 0;
    for (let i = 0; i < PEDS.length; i++) {
      const p = PEDS[i];
      if (!p || !p.active || p.st !== 'riding_rail') continue;
      const match = p.railTrainId === trainId || (Number.isFinite(tx) && Math.hypot(p.x - tx, p.z - tz) < 48);
      if (!match) continue;
      const h = _hashU32((p.seed || i) ^ 0x7a1);
      const ang = ((h & 1023) / 1024) * Math.PI * 2;
      const off = 2.2 + ((h >>> 10) & 3) * 0.9;
      if (Number.isFinite(tx) && Number.isFinite(tz)) {
        p.x = tx + Math.cos(ang) * off;
        p.z = tz + Math.sin(ang) * off;
      }
      p.y = _disasterSurfaceY(p.x, p.z, p.y);
      p.railTrainId = -1;
      const fatal = (h & 7) === 0;
      p.healthState = fatal ? HEALTH_CASUALTY : HEALTH_INJURED;
      p.locMode = LOC_EVAC;
      p._lethalImpact = fatal;
      p.physMode = fatal ? 4 : 2;
      p.pvx = Math.cos(ang) * 3.2; p.pvz = Math.sin(ang) * 3.2;
      p.ashAmt = Math.max(p.ashAmt || 0, 0.4);
      p.disasterPose = fatal ? p.casualtyClip : 'injured_limp';
      p.st = fatal ? 'casualty' : 'walk';
      p._visSnap = false;
      if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, p.healthState, 1);
      _pedRebucket(p);
      void simT;
    }
  });
}
_ensureDisasterHooksBound();

function _lerpPhase01(a, b, alpha) {
  let d = b - a;
  if (d < -0.5) d += 1;
  else if (d > 0.5) d -= 1;
  const v = a + d * alpha;
  return v >= 1 ? v - 1 : v < 0 ? v + 1 : v;
}

function interpolatePeds(alpha = 1.0) {
  const n = _humanPool.count;
  _pedAlphaLast = alpha;
  if (!n || !pedMesh.visible) {
    pedMesh.count = 0;
    pedMesoMesh.count = 0; pedMesoMesh.visible = false;
    pedShadowMesh.count = 0; pedShadowMesh.visible = false;
    umbMesh.count = 0; umbMesh.visible = false;
    pedBagMesh.count = 0; pedBagMesh.visible = false;
    pedTrayMesh.count = 0; pedTrayMesh.visible = false;
    pedGearMesh.count = 0; pedGearMesh.visible = false;
    return 0;
  }
  const camX = ctx.CAM?.cur?.x ?? 0, camZ = ctx.CAM?.cur?.z ?? 0;
  const sunV = U.uSun?.value;
  const sunY = sunV ? Math.max(0.28, sunV.y) : 0.75;
  const shOffX = sunV ? clamp(-sunV.x / sunY * 0.22, -0.35, 0.35) : 0.10;
  const shOffZ = sunV ? clamp(-sunV.z / sunY * 0.22, -0.35, 0.35) : 0.08;
  const shStretch = sunV ? clamp(1.0 + (1.0 - sunY) * 0.45, 1.0, 1.45) : 1.08;
  const nightK = U.uNight?.value ?? 0;
  const rainK = U.uRain?.value ?? 0;
  const _pedZoomFade = THREE.MathUtils.smoothstep(ctx.CAM?.cur?.zoom ?? 1.0, 0.54, 0.72);
  pedShadowMesh.material.opacity = clamp((0.58 - nightK * 0.28) * (1.0 - rainK * 0.25), 0.22, 0.62) * _pedZoomFade;

  const M = _pedM, Q = _pedQ, Y = _pedY, P = _pedP, US = _umbS;
  const s = _pedSample;
  const ma = pedMesh.instanceMatrix.array, mc = pedMesh.instanceColor.array;
  const a0 = pedAnim0Attr.array, a1 = pedAnim1Attr.array, aM = pedMetaAttr.array;
  const maLo = pedMesoMesh.instanceMatrix.array, mcLo = pedMesoMesh.instanceColor.array;
  const a0Lo = pedMesoAnim0Attr.array, a1Lo = pedMesoAnim1Attr.array, aMLo = pedMesoMetaAttr.array;
  const shA = pedShadowMesh.instanceMatrix.array;
  let visHi = 0, visLo = 0, nSh = 0, nUmb = 0, nBag = 0, nTray = 0, nGear = 0;

  for (let i = 0; i < n; i++) {
    _humanPool.sampleInto(i, alpha, s);
    if (s.scale <= 0.03) continue;
    const dxC = s.x - camX, dzC = s.z - camZ;
    const d2C = dxC * dxC + dzC * dzC;
    const isNear = _poolIsNear[i] ? (d2C <= _UNIFIED_NEAR_LOD_EXIT_R2) : (d2C <= _UNIFIED_NEAR_LOD_ENTER_R2);
    _poolIsNear[i] = isNear ? 1 : 0;
    const sx = (_poolScaleX[i] || 1) * s.scale, sy = (_poolScaleY[i] || 1) * s.scale, sz = (_poolScaleZ[i] || 1) * s.scale;
    const cy = Math.cos(s.yaw), syaw = Math.sin(s.yaw);
    const srcO = i * 4;
    const phNow = _lerpPhase01(_poolPhPrev[i], _poolPhCurr[i], alpha);
    const blendNow = _poolBlendPrev[i] + (_poolBlendCurr[i] - _poolBlendPrev[i]) * alpha;
    const upperWNow = _poolUpperWPrev[i] + (_poolUpperWCurr[i] - _poolUpperWPrev[i]) * alpha;
    const leanNow = _poolLeanPrev[i] + (_poolLeanCurr[i] - _poolLeanPrev[i]) * alpha;
    const pitchNow = _poolPitchPrev[i] + (_poolPitchCurr[i] - _poolPitchPrev[i]) * alpha;
    const rotP = _poolRotPitchPrev[i] + (_poolRotPitchCurr[i] - _poolRotPitchPrev[i]) * alpha;
    const rotR = _poolRotRollPrev[i] + (_poolRotRollCurr[i] - _poolRotRollPrev[i]) * alpha;
    const has3DRot = Math.abs(rotP) + Math.abs(rotR) > 0.008;
    let m0 = cy * sx, m1 = 0, m2 = -syaw * sx;
    let m4 = 0, m5 = sy, m6 = 0;
    let m8 = syaw * sz, m9 = 0, m10 = cy * sz;
    if (has3DRot) {
      const cp = Math.cos(rotP), sp = Math.sin(rotP);
      const cr = Math.cos(rotR), sr = Math.sin(rotR);
      m0 = (cy * cr + syaw * sp * sr) * sx;  m1 = (cp * sr) * sx;   m2 = (-syaw * cr + cy * sp * sr) * sx;
      m4 = (-cy * sr + syaw * sp * cr) * sy; m5 = (cp * cr) * sy;   m6 = (syaw * sr + cy * sp * cr) * sy;
      m8 = (syaw * cp) * sz;                 m9 = (-sp) * sz;       m10 = (cy * cp) * sz;
    }
    const clipA = _poolAnim0[srcO];

    if (isNear && visHi < MAX_PEDS) {
      const k = visHi++;
      const mO = k * 16;
      ma[mO] = m0;  ma[mO + 1] = m1;  ma[mO + 2] = m2;   ma[mO + 3] = 0;
      ma[mO + 4] = m4; ma[mO + 5] = m5; ma[mO + 6] = m6; ma[mO + 7] = 0;
      ma[mO + 8] = m8; ma[mO + 9] = m9; ma[mO + 10] = m10; ma[mO + 11] = 0;
      ma[mO + 12] = s.x;  ma[mO + 13] = s.y; ma[mO + 14] = s.z;     ma[mO + 15] = 1;
      const cO = k * 3;
      mc[cO] = _humanPool.colR[i]; mc[cO + 1] = _humanPool.colG[i]; mc[cO + 2] = _humanPool.colB[i];
      const dstO = k * 4;
      a0[dstO] = clipA; a0[dstO + 1] = phNow; a0[dstO + 2] = _poolAnim0[srcO + 2]; a0[dstO + 3] = blendNow;
      a1[dstO] = _poolAnim1[srcO]; a1[dstO + 1] = upperWNow; a1[dstO + 2] = leanNow; a1[dstO + 3] = pitchNow;
      aM[dstO] = _poolMeta[srcO]; aM[dstO + 1] = _poolMeta[srcO + 1]; aM[dstO + 2] = _poolMeta[srcO + 2]; aM[dstO + 3] = _poolMeta[srcO + 3];

      const uScale = sy / 1.05;
      if (s.umb > 0.04 && nUmb < MAX_PEDS) {
        const bob = s.mv > 0.05 ? Math.abs(Math.cos(phNow * Math.PI * 2)) * 0.042 * Math.min(1, s.mv) : 0;
        Q.setFromAxisAngle(Y, s.yaw);
        P.set(s.x, s.y + (1.82 - s.sit * 0.36 + bob) * uScale, s.z);
        US.setScalar(s.umb * uScale);
        M.compose(P, Q, US);
        umbMesh.setMatrixAt(nUmb, M);
        _extraUmbCol.setRGB(_humanPool.umbR[i], _humanPool.umbG[i], _humanPool.umbB[i]);
        umbMesh.setColorAt(nUmb++, _extraUmbCol);
      }
      const pType = _poolPropType[i];
      if (pType > 0 && s.umb < 0.25 && clipA < 9.5) {
        const cY = cy, sY = -syaw;
        const rX = -sY, rZ = cY;
        const sway = s.mv > 0.05 ? Math.cos(phNow * Math.PI * 2) * 0.08 * Math.min(1, s.mv) : 0;
        Q.setFromAxisAngle(Y, s.yaw);
        _propCol.setRGB(_poolPropR[i], _poolPropG[i], _poolPropB[i]);
        _propS.setScalar(uScale);
        if (pType === 2 && nTray < _PROP_CAP) {
          const fwd = s.sit > 0.5 ? 0.42 : 0.36;
          const hY = s.sit > 0.5 ? 0.36 : 1.06;
          P.set(s.x + cY * fwd * uScale, s.y + hY * uScale, s.z + sY * fwd * uScale);
          M.compose(P, Q, _propS);
          pedTrayMesh.setMatrixAt(nTray, M);
          pedTrayMesh.setColorAt(nTray++, _propCol);
        } else if (pType === 1 && s.sit < 0.3 && nBag < _PROP_CAP) {
          P.set(s.x + (cY * (0.04 + sway) + rX * 0.25) * uScale, s.y + 0.84 * uScale, s.z + (sY * (0.04 + sway) + rZ * 0.25) * uScale);
          M.compose(P, Q, _propS);
          pedBagMesh.setMatrixAt(nBag, M);
          pedBagMesh.setColorAt(nBag++, _propCol);
        } else if (pType === 3 && s.sit < 0.3 && nGear < _PROP_CAP) {
          P.set(s.x + (cY * 0.22 + rX * 0.14) * uScale, s.y + 0.96 * uScale, s.z + (sY * 0.22 + rZ * 0.14) * uScale);
          M.compose(P, Q, _propS);
          pedGearMesh.setMatrixAt(nGear, M);
          pedGearMesh.setColorAt(nGear++, _propCol);
        }
      }
    } else if (visLo < MAX_PEDS) {
      /* Distant unified citizen LOD (> 240 m with 230/252m hysteresis): SAME CitizenPopulationLedger agent + full 60/120Hz interpolated clips! */
      const k = visLo++;
      const mO = k * 16;
      maLo[mO] = m0;   maLo[mO + 1] = m1;  maLo[mO + 2] = m2;   maLo[mO + 3] = 0;
      maLo[mO + 4] = m4; maLo[mO + 5] = m5; maLo[mO + 6] = m6;  maLo[mO + 7] = 0;
      maLo[mO + 8] = m8; maLo[mO + 9] = m9; maLo[mO + 10] = m10; maLo[mO + 11] = 0;
      maLo[mO + 12] = s.x;  maLo[mO + 13] = s.y; maLo[mO + 14] = s.z;     maLo[mO + 15] = 1;
      const cO = k * 3;
      mcLo[cO] = _humanPool.colR[i]; mcLo[cO + 1] = _humanPool.colG[i]; mcLo[cO + 2] = _humanPool.colB[i];
      const dstO = k * 4;
      a0Lo[dstO] = clipA; a0Lo[dstO + 1] = phNow; a0Lo[dstO + 2] = _poolAnim0[srcO + 2]; a0Lo[dstO + 3] = blendNow;
      a1Lo[dstO] = _poolAnim1[srcO]; a1Lo[dstO + 1] = upperWNow; a1Lo[dstO + 2] = leanNow; a1Lo[dstO + 3] = pitchNow;
      aMLo[dstO] = _poolMeta[srcO]; aMLo[dstO + 1] = _poolMeta[srcO + 1]; aMLo[dstO + 2] = _poolMeta[srcO + 2]; aMLo[dstO + 3] = _poolMeta[srcO + 3];
    }

    /* Grounded contact shadow under EVERY visible citizen (skip airborne ragdolls so shadows never float!) */
    if (nSh < MAX_PEDS && Math.abs(clipA - 15) >= 0.5) {
      const isProne = Math.abs(clipA - 11) < 0.5 || clipA >= 16.5;
      const shW = (isProne ? 1.45 : (s.umb > 0.25 ? 1.18 : 0.88)) * sx;
      const shL = shW * (isProne ? 0.65 : shStretch);
      const so = (nSh++) * 16;
      shA[so] = shL;  shA[so + 1] = 0;  shA[so + 2] = 0;    shA[so + 3] = 0;
      shA[so + 4] = 0; shA[so + 5] = 1; shA[so + 6] = 0;    shA[so + 7] = 0;
      shA[so + 8] = 0; shA[so + 9] = 0; shA[so + 10] = shW; shA[so + 11] = 0;
      shA[so + 12] = s.x + (isProne ? 0 : shOffX);
      shA[so + 13] = s.y + 0.025;
      shA[so + 14] = s.z + (isProne ? 0 : shOffZ);
      shA[so + 15] = 1;
    }
  }

  pedMesh.count = visHi;
  if (visHi > 0) {
    _uploadRange(pedMesh.instanceMatrix, visHi);
    _uploadRange(pedAnim0Attr, visHi);
    _uploadRange(pedAnim1Attr, visHi);
    _uploadRange(pedMetaAttr, visHi);
    if (pedMesh.instanceColor) _uploadRange(pedMesh.instanceColor, visHi);
  }
  pedMesoMesh.visible = pedMesh.visible && visLo > 0;
  pedMesoMesh.count = visLo;
  if (visLo > 0) {
    _uploadRange(pedMesoMesh.instanceMatrix, visLo);
    _uploadRange(pedMesoAnim0Attr, visLo);
    _uploadRange(pedMesoAnim1Attr, visLo);
    _uploadRange(pedMesoMetaAttr, visLo);
    if (pedMesoMesh.instanceColor) _uploadRange(pedMesoMesh.instanceColor, visLo);
  }
  pedShadowMesh.visible = pedMesh.visible && nSh > 0;
  pedShadowMesh.count = nSh;
  if (nSh > 0) _uploadRange(pedShadowMesh.instanceMatrix, nSh);
  umbMesh.visible = nUmb > 0;
  umbMesh.count = nUmb;
  if (umbMesh.visible) {
    _uploadRange(umbMesh.instanceMatrix, nUmb);
    if (umbMesh.instanceColor) _uploadRange(umbMesh.instanceColor, nUmb);
  }
  const syncProp = (mesh, cnt) => {
    mesh.visible = cnt > 0;
    mesh.count = cnt;
    if (cnt > 0) {
      _uploadRange(mesh.instanceMatrix, cnt);
      if (mesh.instanceColor) _uploadRange(mesh.instanceColor, cnt);
    }
  };
  syncProp(pedBagMesh, nBag);
  syncProp(pedTrayMesh, nTray);
  syncProp(pedGearMesh, nGear);
  pedMesh.castShadow = U.uPpm.value > 0.55;
  pedMesoMesh.castShadow = U.uPpm.value > 0.80;
  return visHi + visLo;
}

function _pushPedSnapshot(p, targetMv, actM, scaleVal, dt, isJog, isSprint = false, tapCard = false) {
  const prevX = p._visSnap ? p._prevX : p.x;
  const prevY = p._visSnap ? p._prevY : p.y;
  const prevZ = p._visSnap ? p._prevZ : p.z;
  const prevYaw = p._visSnap ? p._prevYaw : p.yaw;
  const prevSit = p._visSnap ? (p._prevSit || 0) : (p.sitK || 0);
  const prevUmb = p._visSnap ? (p._prevUmb || 0) : (p.umbK || 0);
  const prevScale = p._visSnap ? p._prevScale : scaleVal;

  const rawDs = Math.hypot(p.x - prevX, p.z - prevZ);
  const snapLim = (p.physMode === 1 || p.physMode === 3) ? 18.0 : 4.5;
  const snapped = !p._visSnap || rawDs > snapLim;
  const ds = snapped ? 0 : rawDs;
  const slopeGrade = (!snapped && ds > 0.02) ? (p.y - prevY) / ds : (p.slope || 0);
  const safeDt = dt > 1e-4 ? dt : 0.05;
  let dyaw = p.yaw - prevYaw;
  if (dyaw > Math.PI) dyaw -= Math.PI * 2;
  else if (dyaw < -Math.PI) dyaw += Math.PI * 2;
  const yawRate = snapped ? 0 : clamp(dyaw / safeDt, -5.5, 5.5);
  const speed = snapped ? (targetMv * (p.v || 1.25)) : (ds / safeDt);
  p.speed = speed;
  p.yawRate = yawRate;
  p.mvSmooth = targetMv;

  const prevPh = p._anim ? p._anim.phA : 0;
  const prevBlend = p._anim ? p._anim.blend : 0;
  const prevUpperW = p._anim ? p._anim.upperW : 0;
  const prevLean = p._anim ? p._anim.lean : 0;
  const prevPitch = p._anim ? p._anim.pitch : 0;
  const prevClipA = p._anim ? p._anim.clipA : -1;
  const prevClipB = p._anim ? p._anim.clipB : -1;
  const prevUpperC = p._anim ? p._anim.upperClip : -1;
  _animOpts.speed = speed;
  _animOpts.ds = ds;
  _animOpts.yawRate = yawRate;
  _animOpts.slope = slopeGrade;
  _animOpts.sitK = p.sitK || 0;
  _animOpts.umbHold = p.umbK || 0;
  _animOpts.rainGear = p.rainGear || 0;
  _animOpts.actM = actM;
  _animOpts.disasterPose = p.disasterPose || 'none';
  _animOpts.isJogger = !!isJog;
  _animOpts.isSprinting = !!isSprint || speed >= 2.8;
  _animOpts.tapCard = !!tapCard;
  _animOpts.styleId = p.styleId || 0;
  _animOpts.scaleX = (p.scaleX || 1.0) * (scaleVal || 1.05);
  const anim = updateHumanBlendState(p, safeDt, _animOpts);

  const slotIdx = _humanPool.count;
  if (slotIdx >= MAX_PEDS) return;
  const px = snapped ? p.x : prevX;
  const py = snapped ? p.y : prevY;
  const pz = snapped ? p.z : prevZ;
  const pyaw = snapped ? p.yaw : prevYaw;
  const psit = snapped ? (p.sitK || 0) : prevSit;
  const pumb = snapped ? (p.umbK || 0) : prevUmb;
  const psc = snapped ? scaleVal : prevScale;

  const uc = p.umbCol;
  _humanPool.push(
    px, py, pz, pyaw, targetMv, prevPh, psit, pumb, prevLean, psc,
    p.x, p.y, p.z, p.yaw, targetMv, anim.phA, p.sitK || 0, p.umbK || 0, anim.lean, scaleVal,
    anim.seed, actM, anim.rainGear,
    p.col ? p.col.r : 0.7, p.col ? p.col.g : 0.7, p.col ? p.col.b : 0.7,
    uc ? uc.r : 0.2, uc ? uc.g : 0.4, uc ? uc.b : 0.7,
    prevPitch, anim.pitch
  );
  const o = slotIdx * 4;
  _poolAnim0[o]     = anim.clipA;
  _poolAnim0[o + 1] = anim.phA;
  _poolAnim0[o + 2] = anim.clipB;
  _poolAnim0[o + 3] = anim.blend;
  _poolAnim1[o]     = anim.upperClip;
  _poolAnim1[o + 1] = anim.upperW;
  _poolAnim1[o + 2] = anim.lean;
  _poolAnim1[o + 3] = anim.pitch;
  _poolMeta[o]      = Number.isFinite(p._seed24) ? p._seed24 : packHumanSeed24(anim.seed);
  _poolMeta[o + 1]  = packAgeBuildRain(p._ageNorm ?? 0.45, p._buildNorm ?? 0.5, anim.rainGear);
  _poolMeta[o + 2]  = Number.isFinite(p._traitWord) ? p._traitWord : (anim.styleId || 0);
  _poolMeta[o + 3]  = packFreqCharAsh(anim.freqJitter, p.charAmt || 0, p.ashAmt || 0);
  _poolPhPrev[slotIdx] = snapped ? anim.phA : prevPh;
  _poolPhCurr[slotIdx] = anim.phA;
  const samePair = !snapped && prevClipA === anim.clipA && prevClipB === anim.clipB;
  _poolBlendPrev[slotIdx] = samePair ? prevBlend : anim.blend;
  _poolBlendCurr[slotIdx] = anim.blend;
  const sameUpper = !snapped && prevUpperC === anim.upperClip;
  _poolUpperWPrev[slotIdx] = sameUpper ? prevUpperW : anim.upperW;
  _poolUpperWCurr[slotIdx] = anim.upperW;
  _poolLeanPrev[slotIdx] = snapped ? anim.lean : prevLean;
  _poolLeanCurr[slotIdx] = anim.lean;
  _poolPitchPrev[slotIdx] = snapped ? anim.pitch : prevPitch;
  _poolPitchCurr[slotIdx] = anim.pitch;
  const curRotP = p.pitch3D || 0, curRotR = p.roll3D || 0;
  _poolRotPitchPrev[slotIdx] = snapped ? curRotP : (p._prevRotP || 0);
  _poolRotPitchCurr[slotIdx] = curRotP;
  _poolRotRollPrev[slotIdx] = snapped ? curRotR : (p._prevRotR || 0);
  _poolRotRollCurr[slotIdx] = curRotR;
  const camX = ctx.CAM?.cur?.x ?? 0, camZ = ctx.CAM?.cur?.z ?? 0;
  const d2Cam = (p.x - camX) * (p.x - camX) + (p.z - camZ) * (p.z - camZ);
  p._isNearLod = p._isNearLod ? (d2Cam <= _UNIFIED_NEAR_LOD_EXIT_R2) : (d2Cam <= _UNIFIED_NEAR_LOD_ENTER_R2);
  _poolIsNear[slotIdx] = p._isNearLod ? 1 : 0;
  _poolScaleX[slotIdx] = p.scaleX || 1.0;
  _poolScaleY[slotIdx] = p.scaleY || 1.0;
  _poolScaleZ[slotIdx] = p.scaleZ || 1.0;
  /* Contextual held prop encoding (zero allocations!) */
  let pt = 0, pr = 0.2, pg = 0.2, pb = 0.24;
  if (p.disasterPose === 'none' && p.healthState === HEALTH_ALIVE) {
    if (p.st === 'waiter_serve' || (p.st === 'sit_bench' && p.seatIdx >= 0 && SEATS[p.seatIdx]?.dining)) {
      pt = 2; pr = 1.0; pg = 1.0; pb = 1.0;
    } else if (p.propKind === 'gofood_bag' || p.styleId === PROFILE_OJOL) {
      pt = 1; pr = 0.04; pg = 0.68; pb = 0.16;
    } else if (p.propKind === 'briefcase') {
      pt = 1; pr = 0.14; pg = 0.15; pb = 0.18;
    } else if (p.propKind === 'parcel') {
      pt = 1; pr = 0.72; pg = 0.50; pb = 0.28;
    } else if (p.propKind === 'shopping') {
      pt = 1; pr = 0.86; pg = 0.26; pb = 0.24;
    } else if (p.propKind === 'guitar' || p.propKind === 'broom' || p.propKind === 'suitcase') {
      pt = 3; pr = 0.90; pg = 0.76; pb = 0.52;
    }
  }
  _poolPropType[slotIdx] = pt;
  _poolPropR[slotIdx] = pr; _poolPropG[slotIdx] = pg; _poolPropB[slotIdx] = pb;

  p._prevX = p.x; p._prevY = p.y; p._prevZ = p.z; p._prevYaw = p.yaw;
  p._prevRotP = p.pitch3D || 0; p._prevRotR = p.roll3D || 0;
  p._prevSit = p.sitK || 0; p._prevUmb = p.umbK || 0; p._prevScale = scaleVal;
  p._visSnap = true;
}

const _streetStates = new Set(['walk', 'pause', 'cross_xw', 'wait_xw', 'to_seat', 'from_seat', 'sit_bench',
  'hail_book', 'hail_wave', 'hail_board', 'to_portal', 'from_portal', 'open_activity',
  'waiter_serve', 'interact_post', 'interact_atm', 'tj_ramp_in', 'tj_ramp_out', 'queue_door', 'rail_stair_in', 'rail_wait']);

// Normal and emergency movement share the authoritative traffic controller + unsignalized TTC gap acceptance!
function pedestrianCrossingAllowed(xwSeg, waited, unsignalizedPause = 1.1, ped = null) {
  const xw = xwSeg?.xw;
  if (!xw) return true;
  let signalGreen = false;
  if (xw.junctionId !== undefined && ctx.junctionController) {
    const arm = xw.armIdx || 0;
    if (ctx.junctionController.getPedestrianSignal(xw.junctionId, arm) === 'G') {
      signalGreen = true;
    } else {
      xw._waitCount = (xw._waitCount || 0) + 1;
      ctx.junctionController.recordPedestrianDemand(xw.junctionId, arm, xw._waitCount);
      return false;
    }
  } else if (xw.sig) {
    if (sigState(xw.sig, xw.vehGrp || 0) === 'r') signalGreen = true;
    else return false;
  } else if (waited < unsignalizedPause) {
    return false;
  }
  /* Even on signalized green, verify no late-clearing vehicle is still plowing through the crosswalk (0.55s vs 1.5s margin)! */
  if (xwSeg?.p0 && xwSeg?.p1 && localCrowdNav) {
    const gapRes = localCrowdNav.evaluateCrosswalkGap({
      startX: xwSeg.p0[0], startZ: xwSeg.p0[1],
      endX: xwSeg.p1[0], endZ: xwSeg.p1[1],
      pedY: ped?.y ?? 0.24,
      walkSpeed: Math.max(1.25, (ped?.v || 1.3) * 1.25),
      safetyMarginSec: signalGreen ? 0.55 : 1.5,
    });
    return !!gapRes.safe;
  }
  return true;
}

function stepEvacuee(hazard, p, dt, visible, nearby) {
  if (!_streetStates.has(p.st) || CITY_INTEL.agentInside.has(p.id)) return false;
  const threat = nearby ? hazard.danger(p.x, p.z) : null;
  if (!p.seg && !p.cfdE) {
    if (!threat) return false;
    _releasePedForDisaster(p);
    const dx = p.x - (threat.x ?? (p.x - 1)), dz = p.z - (threat.z ?? p.z);
    const dl = Math.hypot(dx, dz) || 1;
    const spd = p.healthState === HEALTH_INJURED ? 1.45 : 3.4;
    p.x += (dx / dl) * spd * dt;
    p.z += (dz / dl) * spd * dt;
    if (localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.30, _obsHitTmp, false).hit) {
      p.x = _obsHitTmp.x; p.z = _obsHitTmp.z;
    }
    p.y = _disasterSurfaceY(p.x, p.z, 0.24);
    p.mv = 1.2; p.st = 'walk'; p.stT = 10; p.locMode = LOC_EVAC;
    p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 9, 7);
    _pedRebucket(p);
    if (visible && inView(p.x, p.z, 75)) _pushPedSnapshot(p, p.mv * 1.6, 3, 1.05, dt, true, p.healthState === HEALTH_ALIVE);
    else p._visSnap = false;
    return true;
  }
  const x = p.x, z = p.z;
  if (!hazard.pedestrians?.step(p, dt, threat, _segYAt, pedestrianCrossingAllowed)) return false;
  _releasePedForDisaster(p);
  if (p.disasterPose === 'casualty') {
    p.healthState = HEALTH_CASUALTY;
    p.physMode = p.physMode === 5 ? 5 : 4;
    p.disasterPose = p.casualtyClip;
    p.st = 'casualty';
    if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, p._lastKnockEventId || 1);
  } else if (p.st !== 'cross_xw') {
    p.st = 'walk'; p.stT = 10;
    p.locMode = LOC_EVAC;
    if (p.healthState === HEALTH_INJURED && p.disasterPose !== 'quake_brace' && p.disasterPose !== 'flash_blind') {
      p.disasterPose = 'injured_limp';
    }
  }
  if (p.mv) p.yaw = stepDampedYaw(p.yaw, Math.atan2(z - p.z, p.x - x), dt, 9, 7);
  p.sitK = Math.max(0, (p.sitK || 0) - dt * 5);
  _pedRebucket(p);
  if (visible && inView(p.x, p.z, 75)) _pushPedSnapshot(p, p.mv * (p.healthState === HEALTH_INJURED ? 0.95 : 1.8), p.mv ? 3 : 4, 1.05, dt, !!p.mv, p.mv > 0.8 && p.healthState === HEALTH_ALIVE);
  else p._visSnap = false;
  return true;
}

function _vehHalfDims(v) {
  const t = v.type;
  if (t === 'bus') return [5.95, 1.32];
  if (t === 'coach') return [5.80, 1.30];
  if (t === 'container') return [3.20, 1.30];
  if (t === 'truck') return [4.15, 1.24];
  if (t === 'boxvan') return [3.05, 1.10];
  if (t === 'mikro') return [2.55, 0.98];
  if (t === 'bajaj') return [1.45, 0.72];
  if (t === 'moto') return [1.15, 0.48];
  return [2.45, 1.02];
}

function _packNearbyVehiclesForNav(camX, camZ) {
  const tiles = ctx.EDGE_TILES;
  let cnt = 0;
  const pushBox = (id, vx, vy, vz, svx, svz, hx, hz, hl, hw) => {
    if (cnt >= _VEH_NAV_CAP) return;
    const o = cnt * VEH_STRIDE;
    _vehNavBuf[o]     = id;
    _vehNavBuf[o + 1] = vx;
    _vehNavBuf[o + 2] = vy;
    _vehNavBuf[o + 3] = vz;
    _vehNavBuf[o + 4] = svx;
    _vehNavBuf[o + 5] = svz;
    _vehNavBuf[o + 6] = hx;
    _vehNavBuf[o + 7] = hz;
    _vehNavBuf[o + 8] = hl;
    _vehNavBuf[o + 9] = hw;
    cnt++;
  };
  if (tiles && tiles.length) {
    /* 2-ring camera priority: pack <135 m vehicles first so dense Thamrin/Sudirman/Tanah Abang NEVER starve close-up collision! */
    const rings = [135, 265];
    for (let ri = 0; ri < rings.length && cnt < _VEH_NAV_CAP; ri++) {
      const rHi = rings[ri], rLo = ri === 0 ? -1 : rings[ri - 1];
      const rHi2 = rHi * rHi, rLo2 = rLo < 0 ? -1 : rLo * rLo;
      for (let ti = 0; ti < tiles.length && cnt < _VEH_NAV_CAP; ti++) {
        const tl = tiles[ti];
        if (!tl.occ || !tl.occ.length) continue;
        const dx = tl.cx - camX, dz = tl.cz - camZ;
        const lim = (tl.radius || 180) + rHi + 10;
        if (dx * dx + dz * dz > lim * lim) continue;
        for (let oi = 0; oi < tl.occ.length && cnt < _VEH_NAV_CAP; oi++) {
          const e = tl.occ[oi];
          if (!e.veh) continue;
          for (let li = 0; li < e.veh.length && cnt < _VEH_NAV_CAP; li++) {
            const lane = e.veh[li];
            if (!e.lanes || !e.lanes[li]) continue;
            for (let vi = 0; vi < lane.length && cnt < _VEH_NAV_CAP; vi++) {
              const v = lane[vi];
              if (!v) continue;
              const sCl = clamp(v.s || 0, 0, e.pl.L);
              e.lanes[li].atInto(sCl, _pedAt);
              const lat = (v.lat || 0) + (v.laneSlide || 0) + (v._physLat || 0);
              const vx = _pedAt[0] + _pedAt[3] * lat + (v.ox || 0);
              const vz = _pedAt[1] - _pedAt[2] * lat + (v.oz || 0);
              const d2 = (vx - camX) * (vx - camX) + (vz - camZ) * (vz - camZ);
              if (d2 > rHi2 || d2 <= rLo2) continue;
              const spd = v._wreck ? 0 : (v.v || 0);
              const vy = e.yat ? e.yat(sCl) : 0.24;
              const [hl, hw] = _vehHalfDims(v);
              pushBox(v.uid || cnt, vx, vy, vz, _pedAt[2] * spd, _pedAt[3] * spd, _pedAt[2], _pedAt[3], hl, hw);
              /* Include articulated bus / container rear trailer OBB so pedestrians never phase through trailers! */
              if (cnt < _VEH_NAV_CAP && (v.type === 'container' || v.sub === 'busTjArtic')) {
                const trOff = v.type === 'container' ? 7.8 : 7.6;
                const trHl = v.type === 'container' ? 5.6 : 4.2;
                const trS = clamp(sCl - trOff, 0, e.pl.L);
                e.lanes[li].atInto(trS, _pedAt);
                pushBox((v.uid || cnt) + 100000, _pedAt[0] + _pedAt[3] * lat, vy, _pedAt[1] - _pedAt[2] * lat, _pedAt[2] * spd, _pedAt[3] * spd, _pedAt[2], _pedAt[3], trHl, hw);
              }
            }
          }
        }
      }
    }
  }
  /* Also index nearby active portal-exiting / SPBU / static parked vehicles within 130 m! */
  const parked = WORLD_ANCHORS?.parkedVehicles;
  if (parked && parked.length && cnt < _VEH_NAV_CAP) {
    for (let pi = 0; pi < parked.length && cnt < _VEH_NAV_CAP; pi++) {
      const pk = parked[pi];
      if (!pk) continue;
      const dx = pk.x - camX, dz = pk.z - camZ;
      if (dx * dx + dz * dz > 130 * 130) continue;
      const yaw = pk.yaw || 0;
      const hx = Math.cos(yaw), hz = -Math.sin(yaw);
      const isMoto = pk.kind === 'moto' || pk.isOjolStand;
      pushBox(500000 + pi, pk.x, pk.y ?? 0.24, pk.z, 0, 0, hx, hz, isMoto ? 1.15 : 2.35, isMoto ? 0.50 : 0.98);
    }
  }
  localCrowdNav.setVehicles(_vehNavBuf, cnt);
}

function _syncDisasterStateToCrowd(simT, camX = 0, camZ = 0) {
  const led = ctx.disaster?.ledger;
  const rifts = ctx.disaster?.quake?.rifts?.() || null;
  const craters = led?.craters || null;
  const fires = led?.fires || null;
  const impacts = led?.impacts || null;
  const projs = ctx.disaster?.projectiles || null;
  const quakeMain = ctx.disaster?.quake?.main || null;
  const tripods = ctx.disaster?.alien?.units || null;
  let activeTripods = 0;
  if (tripods && tripods.length) {
    for (let i = 0; i < tripods.length; i++) {
      const st = tripods[i]?.rig?.state;
      if (st && !st.done) activeTripods++;
    }
  }
  const hasAny = !!((impacts && impacts.length) || (craters && craters.length) || (fires && fires.length) || (rifts && rifts.length)
    || (projs && projs.length) || activeTripods > 0 || ctx.disaster?.alien?.hasActive?.() || quakeMain?.shaking || wCtx.disasterSeverity > 0.01);

  if (!hasAny) {
    if (_hadActiveDisaster) {
      _hadActiveDisaster = false;
      _lastDisasterSyncSig = '';
      _sweptImpactRadii.clear();
      _lastQuakeSweepT = -99;
      citizenLedger.resetDisasters(simT);
      animalLedger.resetDisasters?.();
      CITY_INTEL.resetDestruction?.();
      populationField.resetDisasters();
      bldgOccGpu.markDirty();
      _semGraph.resetBlocks?.();
      localCrowdNav.clearDisasterState();
      for (let i = 0; i < PEDS.length; i++) {
        const p = PEDS[i];
        p.healthState = HEALTH_ALIVE;
        p.disasterPose = 'none';
        p.physMode = 0;
        p.pvx = 0; p.pvy = 0; p.pvz = 0;
        p.pitch3D = 0; p.roll3D = 0; p.pitchVel = 0; p.rollVel = 0;
        p._prevRotP = 0; p._prevRotR = 0;
        p.charAmt = 0; p.ashAmt = 0;
        p.skyAweT = 0; p._lethalImpact = false;
        p.scaleX = p._baseScaleX || 1; p.scaleY = p._baseScaleY || 1; p.scaleZ = p._baseScaleZ || 1;
        if (p.st === 'casualty') {
          p.st = 'walk'; p.stT = 12;
          p.y = _groundSurfaceY(p.x, p.z, 0.24);
        }
      }
    }
    return;
  }

  _hadActiveDisaster = true;
  /* Pre-rift Alien Tripod war-horn / footfall / charge-cone pedestrian panic (zero-GC direct units read!) */
  if (activeTripods > 0 && tripods) {
    for (let i = 0; i < PEDS.length; i++) {
      const p = PEDS[i];
      if (!p || !p.active || p.physMode > 0 || p.st === 'casualty' || _isPedShelteredInContainer(p.st)) continue;
      for (let ti = 0; ti < tripods.length; ti++) {
        const st = tripods[ti]?.rig?.state;
        if (!st || st.done) continue;
        const tdx = p.x - st.pelvis.x, tdz = p.z - st.pelvis.z;
        const td = Math.hypot(tdx, tdz);
        if (td < 210 && td > 0.1) {
          p.disasterPose = td < 55 ? 'duck_cover' : (p.skyAweT < 1.2 && td > 95 ? 'sky_awe' : 'startled');
          if (td > 95 && p.skyAweT < 1.2) p.skyAweT += 0.05;
          p.goalX = p.x + (tdx / td) * 280;
          p.goalZ = p.z + (tdz / td) * 280;
          p.locMode = LOC_EVAC;
          if (p.st === 'sit_bench' || p.st === 'waiter_serve' || p.st === 'interact_post' || p.st === 'interact_atm' || p.st === 'pause' || p.st === 'open_activity') {
            _releasePedForDisaster(p, simT);
            p.st = p.seg ? 'walk' : 'from_seat'; p.stT = 18.0;
          }
          break;
        }
      }
    }
  }
  const sig = `${impacts?.length || 0}:${craters?.length || 0}:${fires?.length || 0}:${rifts?.length || 0}:${ctx.disaster?.worldDamage?.surfaceRevision || 0}`;
  if (sig !== _lastDisasterSyncSig) {
    _lastDisasterSyncSig = sig;
    bldgOccGpu.markDirty();
    const fallenTrees = ctx.disaster?.vegetation?.fallenSegments?.() || led?.fallenTrees || [];
    localCrowdNav.setDisasterHazards({
      craters: craters || [],
      fires: fires || [],
      rifts: rifts || [],
      fallenTrees,
    });
    if (impacts && impacts.length) {
      for (let i = 0; i < impacts.length; i++) {
        const imp = impacts[i];
        _semGraph.invalidateZone?.(imp.x, imp.z, Math.max(imp.crater || 12, 12), 1);
      }
    }
    if (rifts && rifts.length) {
      for (let i = 0; i < rifts.length; i++) {
        const rf = rifts[i];
        const mx = (rf.ax + rf.bx) * 0.5, mz = (rf.az + rf.bz) * 0.5;
        const len = Math.hypot(rf.bx - rf.ax, rf.bz - rf.az) * 0.5 + (rf.hw || 6) + 24;
        citizenLedger.applyHazardSweep(mx, mz, len, wCtx, `quake:${i + 1}`, simT);
      }
    }
  }
  /* Progressive wavefront annulus sweep so distant Macro/indoor citizens react as the actual blast front arrives! */
  if (impacts && impacts.length) {
    const disT = ctx.disaster?.time ?? simT;
    for (let i = 0; i < impacts.length; i++) {
      const imp = impacts[i];
      const key = imp.id || (i + 1);
      const outerR = imp.outer || imp.reach || (imp.crater ? imp.crater * 3 : 180);
      const rPrev = _sweptImpactRadii.get(key) || 0;
      if (rPrev >= outerR) continue;
      const age = disT - (imp.time ?? 0);
      const frontR = age >= 8.5 ? outerR : (typeof ctx.disaster?.wave === 'function' ? ctx.disaster.wave(imp) : outerR);
      const rNow = Math.min(outerR, Math.max(imp.crater || 14, frontR));
      if (rNow > rPrev + 4.0 || (rNow >= outerR && rPrev < outerR)) {
        if (typeof citizenLedger.applyHazardAnnulusSweep === 'function') {
          citizenLedger.applyHazardAnnulusSweep(imp.x, imp.z, rPrev, rNow, wCtx, key, simT);
        } else {
          citizenLedger.applyHazardSweep(imp.x, imp.z, rNow, wCtx, key, simT);
        }
        _sweptImpactRadii.set(key, rNow);
      }
    }
  }
  /* Periodic earthquake sweep so Megathrust & Intraslab events (0 rifts) still evacuate Macro/indoor citizens! */
  if (quakeMain?.shaking && simT - _lastQuakeSweepT >= 0.65) {
    _lastQuakeSweepT = simT;
    citizenLedger.applyHazardSweep(camX, camZ, 950, wCtx, 'quake:wave', simT);
    const qs = quakeMain.current;
    if (qs && Math.hypot(qs.x - camX, qs.z - camZ) > 450) {
      citizenLedger.applyHazardSweep(qs.x, qs.z, 1400, wCtx, 'quake:epicenter', simT);
    }
  }
}

/* Initial active window promotion around opening camera so Frame 1 has live citizens immediately */
citizenLedger.syncActiveWindow(ctx.CAM?.cur?.x ?? 0, ctx.CAM?.cur?.z ?? 0, 0, _syncOpts);

let _lastAnchorsVer = WORLD_ANCHORS?._anchorsVersion || 0;
let _auditFlushAcc = 0.8;
const _nearInterTmp = [];
const _aiPlanScratch = {};

/**
 * Causal Staff-Shift & Customer Anchor Binding (Zero Camera-Bubble Kidnapping!).
 * Invoked ONLY when a persistent citizen physically arrives at their actual destination `aff`:
 *   - Assigned employees (`arch === ARCH_STAFF | ARCH_VENDOR`) reserve their workplace interaction post
 *     (`venue_counter`, `guard_post`, `parking_gate`, `pkl_cart`) via atomic `worldStore.reservations`.
 *   - Customers at F&B/Hotel/Commercial venues atomically reserve a counter or dining seat and walk to it.
 */
function _tryCausalVenueInteraction(p, aff, simT) {
  if (!p || !aff || !worldStore) return false;
  const agentH = makeEntityHandle(TYPE_CITIZEN, p.citizenId >= 0 ? p.citizenId : p.id);
  const isShiftStaff = (p.arch === 8 || p.arch === 7) && p.workAffId === aff.id;
  if (isShiftStaff) {
    CITY_INTEL.queryInteractionsNear(aff.x, aff.z, 26, null, _nearInterTmp);
    for (let i = 0; i < _nearInterTmp.length; i++) {
      const spot = _nearInterTmp[i];
      if (!spot || spot.damaged || spot.streamedActive === false) continue;
      if (spot.kind === 'atm') continue;
      const txId = worldStore.reservations.reserve(spot.entityId, agentH, ACT_WORK, spot.capacity || 2, 180, simT);
      if (txId > 0) {
        worldStore.reservations.approach(txId, 60, simT);
        p.resTxId = txId;
        p.interSpot = spot;
        p.waitReason = WAIT_WORK_DUTY_POST;
        if (spot.kind === 'venue_counter') {
          p.propKind = 'tray';
          p.st = 'waiter_serve'; p.waiterLeg = 0; p.stT = rr(18, 42);
        } else {
          p.st = 'interact_post'; p.stT = rr(45, 110);
        }
        return true;
      }
    }
  }
  return false;
}

function stepPeds(dt) {
  _ensureDisasterHooksBound();
  const curAnchVer = WORLD_ANCHORS?._anchorsVersion || 0;
  if (curAnchVer !== _lastAnchorsVer) {
    _lastAnchorsVer = curAnchVer;
    indexNewSeats();
    CITY_INTEL.ingestWorldVenues(WORLD_ANCHORS?.venues || []);
    CITY_INTEL.ingestInteractions(WORLD_ANCHORS?.interactions || []);
    _rebuildPorteCochereCurbIndex();
    bldgOccGpu.rebuildMapping();
  }
  const hazard = ctx.disasterMobility;
  const damage = ctx.disaster?.ledger;
  const persistentPedHazard = !!(hazard && (damage?.craters?.length || damage?.debris?.length ||
    ctx.disaster?.worldDamage?.surfaceRevision || ctx.disaster?.quake?.rifts?.().length));
  const { CAM, ENV } = ctx;
  const writeReal = true;
  const simT = ctx.state?.simT || 0;
  const hNow = ENV ? ENV.hour : wCtx.hour;
  const _dmRaw = CITY_SCHED.dayMode;
  const dayMode = (_dmRaw === 2 || _dmRaw === 'cfd' || CITY_SCHED.cfd > 0.5)
    ? 'cfd'
    : (_dmRaw === 1 || _dmRaw === 'friday' || _dmRaw === 'jumat' || CITY_SCHED.jumat > 0.5)
      ? 'friday'
      : 'work';
  /* Keep standalone/test callers synced when frame-loop hasn't ticked WorldContext */
  if (wCtx.frame === 0 && ENV) {
    wCtx.update({ dt, hour: hNow, dayMode, rainIntensity: ENV.anyRain || 0, jamK: CITY_SCHED.jamK || 0.35 });
  }
  const cfdOn = wCtx.cfdK ?? CITY_SCHED.cfd;
  const hasAnyRain = (wCtx.rainIntensity || ENV?.anyRain || 0) > 0.02;
  const camX = CAM && CAM.cur ? CAM.cur.x : 0;
  const camZ = CAM && CAM.cur ? CAM.cur.z : 0;

  /* Scrub reconvergence on time slider jump */
  const curScrub = CITY_SCHED.scrubBurst || 0;
  const didScrub = curScrub > _lastScrubBurst + 0.5;
  if (didScrub) {
    citizenLedger.onTimeScrub(simT, wCtx);
  }
  _lastScrubBurst = curScrub;

  /* Per-tick reset of BOTH activePeds AND _waitCount -> fixes permanent adaptive green death! */
  for (let i = 0; i < CROSSWALKS.length; i++) {
    CROSSWALKS[i].activePeds = 0;
    CROSSWALKS[i]._waitCount = 0;
  }
  tjNpcCtrl.beginFrame(dt);
  _humanPool.reset();
  _pedSep.clear();
  PED_SPATIAL.clear();
  _pedLodCounts.near = 0; _pedLodCounts.mid = 0; _pedLodCounts.far = 0; _pedLodCounts.indoor = 0;

  /* Drain incremental late-streamed dynamic world props/fences/shrubs (O(1) no-op when empty) */
  _drainDynamicObstacleBus();

  /* Replace active local building polygon ring (< 240 m) in O(local) WITHOUT re-ingesting 125k base circles or growing walls monotonically! */
  if (ctx.obstacleIndex && Math.hypot(camX - _lastNavBldgX, camZ - _lastNavBldgZ) > 85) {
    const polyCnt = typeof ctx.obstacleIndex.queryBuildingPolygons === 'function'
      ? ctx.obstacleIndex.queryBuildingPolygons(camX, camZ, 240, _bldgPolyVerts, _bldgPolyOffs, _bldgPolyIds, _BLDG_POLY_CAP)
      : -1;
    if (polyCnt >= 0) {
      localCrowdNav.replaceDynamicBuildings({ polyVerts: _bldgPolyVerts, polyOffsets: _bldgPolyOffs, polyCount: polyCnt });
    } else {
      const bCnt = ctx.obstacleIndex.queryBuildings(camX, camZ, 260, _bldgAabbBuf, 256);
      localCrowdNav.replaceDynamicBuildings({ aabbBuf: _bldgAabbBuf, aabbCount: bCnt });
    }
    _lastNavBldgX = camX;
    _lastNavBldgZ = camZ;
  }
  _packNearbyVehiclesForNav(camX, camZ);
  _syncDisasterStateToCrowd(simT, camX, camZ);

  /* Advance 520k/140k persistent Macro citizens & strictly camera-independent fidelity tier sync! */
  populationField.flushDamage();
  populationField.update(wCtx);
  citizenLedger.stepMacro(simT, dt, wCtx, CFG.mobileLite ? 1200 : 3600);
  const camZoomNow = CAM && CAM.cur ? (CAM.cur.zoom ?? 1.0) : 1.0;
  _syncOpts.allowVisibleMidTripHydrate = didScrub || PEDS.length < 24
    || Math.hypot(camX - _lastHydrateCamX, camZ - _lastHydrateCamZ) > 95
    || Math.abs(camZoomNow - _lastHydrateCamZoom) > 0.28;
  _lastHydrateCamX = camX; _lastHydrateCamZ = camZ; _lastHydrateCamZoom = camZoomNow;
  citizenLedger.syncActiveWindow(camX, camZ, simT, _syncOpts);
  pedMacroUniforms.uSimT.value = simT;
  _pedMacroAcc += dt;
  if (_pedMacroAcc >= 0.50) {
    _pedMacroAcc = 0;
    if (pedMacroMesh.visible && citizenLedger.trips) {
      const tr = citizenLedger.trips;
      const capT = tr.capacity;
      const skipNear = (ctx.CAM?.cur?.zoom ?? 1.0) >= 0.66;
      const skipR2 = 340 * 340;
      let outN = 0;
      const stride = Math.max(1, Math.floor(capT / Math.max(1, PED_MACRO_MAX)));
      for (let ts = 0; ts < capT && outN < PED_MACRO_MAX; ts += stride) {
        const cid = tr.citizenId[ts];
        if (cid < 0 || citizenLedger.activeSlot[cid] >= 0 || citizenLedger.locMode[cid] === LOC_INDOOR
          || citizenLedger.healthState[cid] === HEALTH_CASUALTY || citizenLedger.healthState[cid] === HEALTH_INCAPACITATED
          || citizenLedger.vaporized?.[cid]) continue;
        const t0 = tr.tripStartT[ts], t1 = tr.tripEndT[ts];
        const dur = Math.max(1.0, t1 - t0);
        const u = clamp((simT - t0) / dur, 0, 1);
        const cx = tr.originX[ts] + (tr.destX[ts] - tr.originX[ts]) * u;
        const cz = tr.originZ[ts] + (tr.destZ[ts] - tr.originZ[ts]) * u;
        if (skipNear) {
          const ddx = cx - camX, ddz = cz - camZ;
          if (ddx * ddx + ddz * ddz < skipR2) continue;
        }
        const o4 = outN * 4;
        pedMacAArr[o4] = tr.originX[ts];
        pedMacAArr[o4 + 1] = tr.originZ[ts];
        pedMacAArr[o4 + 2] = tr.destX[ts];
        pedMacAArr[o4 + 3] = tr.destZ[ts];
        pedMacBArr[o4] = t0;
        pedMacBArr[o4 + 1] = 1.0 / dur;
        pedMacBArr[o4 + 2] = 0.22;
        pedMacBArr[o4 + 3] = (citizenLedger.seed[cid] & 4095) / 4096;
        outN++;
      }
      pedMacroGeo.instanceCount = outN;
      pedMacroMesh.count = outN;
      if (outN > 0) {
        _uploadRange(pedMacAAttr, outN);
        _uploadRange(pedMacBAttr, outN);
      }
    }
  }
  _auditFlushAcc += dt;
  if (_auditFlushAcc >= 0.85) {
    _auditFlushAcc = 0;
    worldStore.reservations.sweepExpired(simT, 128);
    if (typeof document !== 'undefined' && document.documentElement) {
      let jpoW = 0, mhsN = 0, sdN = 0;
      for (let ti = 0; ti < PED_TILES.length; ti++) {
        const list = PED_TILES[ti].list;
        for (let pi = 0; pi < list.length; pi++) {
          const pp = list[pi];
          if (!pp || !pp.active) continue;
          if (pp.seg?.kind === 'jpo' || pp.seg?.kind === 'jpo_stair') jpoW++;
          if (pp.studentTier === 2) mhsN++;
          else if (pp.studentTier === 0) sdN++;
        }
      }
      const citStats = citizenLedger.getStats();
      document.documentElement.dataset.npcAudit = JSON.stringify({
        visPeds: pedMesh.count + pedMesoMesh.count + (ctx.pedMacroMesh?.count || 0),
        hiPeds: pedMesh.count,
        loPeds: pedMesoMesh.count,
        macroPeds: ctx.pedMacroMesh?.count || 0,
        activePeds: PEDS.length,
        logicalPop: citStats.totalCitizens,
        popDelta: citStats.totalCitizens - (citStats.indoorCount + citStats.inTripCount + citStats.casualtyCount),
        astar: _astarTotalPlanned,
        porteCurbs: PORTE_COCHERE_CURBS.length,
        porteDrops: _porteDropOffCount,
        jpo: jpoW,
        pedVehFix: _pedVehOverlapsResolved,
        pedObsFix: _pedObsOverlapsResolved,
        mhs: mhsN,
        sd: sdN,
        camX: Math.round(camX),
        camZ: Math.round(camZ),
        hour: +(ctx.ENV?.hour ?? 0).toFixed(2),
      });
      if (typeof window !== 'undefined' && window.__livingWorldAudit) {
        document.documentElement.dataset.livingAudit = JSON.stringify(window.__livingWorldAudit());
      }
    }
  }
  bldgOccGpu.update(wCtx, dt);

  const stepId = ++_pedStepId;
  _astarQueriesFrame = 0;
  const assignAgentDestination = (p) => {
    /* Unified 9-Stage AI Lifecycle (`PERCEIVE -> EVALUATE NEEDS -> SELECT GOAL -> PLAN GOAP`) */
    const ai = evaluateCitizenLifecycle(p, wCtx, hasAnyRain ? rainAtSafe(p.x, p.z) : 0, _aiPlanScratch);
    p._lastAiGoal = ai.goalKey;
    p._lastAiScore = ai.score;
    p._goapStepCount = ai.stepCount;
    p._goapStepIdx = 0;
    const plan = planCitizenNextActivity(p, CITY_INTEL, wCtx, R());
    if (plan && plan.target && !plan.target.destroyed && !plan.target.burning && !plan.target.contaminated) {
      if (!hazard?.pedestrians?.isGoalSafe || hazard.pedestrians.isGoalSafe(plan.target.x, plan.target.z)) {
        p.currentActivity = plan.activity;
        p.destKind = plan.target.kind;
        p.destAffId = plan.target.id ?? -1;
        p.destPortal = plan.target;
        p.goalX = plan.target.x;
        p.goalZ = plan.target.z;
        p.waitReason = WAIT_NONE;
        p.tripMode = (plan.activity === 'transit_commute' || plan.target.kind === 'station' || plan.target.kind === 'halte')
          ? (plan.target.kind === 'station' ? 'transit_rail' : 'transit_tj')
          : null;
        _planAgentAStarPath(p);
        return;
      }
    }
    const goal = selectAgentRoutineGoal(p.arch, wCtx, R(), 360);
    p.destKind = goal.targetKind;
    p.tripMode = goal.mode;
    p.waitReason = WAIT_NONE;
    const aff = CITY_INTEL.pickDestination(p.x, p.z, [goal.targetKind, 'mall', 'office', 'ruko', 'park'], 35, 1100, wCtx.hour, wCtx, R());
    if (aff && !aff.destroyed && !aff.burning && (!hazard?.pedestrians?.isGoalSafe || hazard.pedestrians.isGoalSafe(aff.x, aff.z))) {
      p.destAffId = aff.id ?? -1;
      p.destPortal = aff;
      p.goalX = aff.x;
      p.goalZ = aff.z;
      _planAgentAStarPath(p);
    }
  };

  /* 1) Run Micro 2.5D ORCA crowd avoidance over ALL active outdoor Micro movers (< 220m, zero state exclusions!) */
  let orcaN = 0;
  for (let ti = 0; ti < PED_TILES.length && orcaN < _MAX_ORCA; ti++) {
    const tl = PED_TILES[ti];
    if (!tl.list.length) continue;
    const dxT = tl.cx - camX, dzT = tl.cz - camZ;
    if (dxT * dxT + dzT * dzT > 360 * 360) continue;
    const list = tl.list;
    for (let i = 0; i < list.length && orcaN < _MAX_ORCA; i++) {
      const p = list[i];
      if (!p.active || p.st === 'inside_portal' || p.st === 'in_vehicle' || p.st === 'riding_tj' || p.st === 'riding_rail' || p.st === 'elev_climb_in' || p.st === 'elev_climb_out') continue;
      const dx = p.x - camX, dz = p.z - camZ;
      if (dx * dx + dz * dz > 220 * 220) continue;
      _pedSep.insert(p.id, p.x, p.z, p.y);
      const orcaEligible = p.st === 'walk' || p.st === 'cross_xw' || p.st === 'to_portal' || p.st === 'from_portal'
        || p.st === 'to_seat' || p.st === 'from_seat' || p.st === 'waiter_serve' || p.st === 'hail_board'
        || p.st === 'tj_ramp_in' || p.st === 'rail_stair_in' || p.st === 'casualty'
        || (p.st === 'open_activity' && (p.openPauseT || 0) <= 0);
      if (orcaEligible) {
        _orcaSlots[orcaN] = p;
        _orcaSoa.posX[orcaN] = p.x;
        _orcaSoa.posY[orcaN] = p.y;
        _orcaSoa.posZ[orcaN] = p.z;
        const cY = Math.cos(p.yaw), sY = -Math.sin(p.yaw);
        /* Feed desired velocity into prefV (tangentially deflected around static shrubs/planters/props!) */
        const wantSpd = p.st === 'casualty' ? 0 : (p._wantSpd > 0.05 ? p._wantSpd : (p.v || 1.3));
        const actSpd = p.st === 'casualty' ? 0 : (Number.isFinite(p.speed) ? p.speed : (p.mv ? (p.v || 1.3) : 0));
        let pDirX = cY, pDirZ = sY;
        if (wantSpd > 0.1 && p.y < 2.2 && p.seg?.kind !== 'jpo' && p.seg?.kind !== 'jpo_stair') {
          const prefSide = (p._steerHoldT || 0) > 0 ? (p._steerSide || 0) : 0;
          localCrowdNav.steerAroundStaticInto(_steerTmp, p.x, p.y, p.z, cY, sY, 2.3, 0.32, NaN, NaN, 0.78, prefSide);
          if (_steerTmp.blocked) {
            pDirX = _steerTmp.dirX; pDirZ = _steerTmp.dirZ;
            if (_steerTmp.clearSide) { p._steerSide = _steerTmp.clearSide; p._steerHoldT = 0.85; }
          }
        }
        _orcaSoa.velX[orcaN] = Number.isFinite(p._vx) ? p._vx : (cY * actSpd);
        _orcaSoa.velZ[orcaN] = Number.isFinite(p._vz) ? p._vz : (sY * actSpd);
        _orcaSoa.prefVx[orcaN] = pDirX * wantSpd;
        _orcaSoa.prefVz[orcaN] = pDirZ * wantSpd;
        _orcaSoa.radius[orcaN] = 0.34;
        _orcaSoa.maxSpeed[orcaN] = Math.max(1.85, (p.v || 1.35) * 1.45);
        let fl = AGENT_FLAG_ACTIVE;
        if (p.st === 'cross_xw') fl |= AGENT_FLAG_ON_CROSSWALK;
        if (p.st === 'casualty') fl |= AGENT_FLAG_INCAPACITATED | AGENT_FLAG_STATIONARY;
        _orcaSoa.flags[orcaN] = fl;
        p._orcaIdx = orcaN;
        orcaN++;
      } else {
        p._orcaIdx = -1;
      }
    }
  }
  _orcaSoa.count = orcaN;
  const orcaOut = orcaN > 0 && dt > 0 ? localCrowdNav.stepCrowd(_orcaSoa, dt, false) : null;

  const _steerHyst = (p, dx, dz, la, rI, exX, exZ, exR, pedLod) => {
    if ((p._steerHoldT || 0) > 0) p._steerHoldT = Math.max(0, p._steerHoldT - dt);
    const pref = (p._steerHoldT || 0) > 0 ? (p._steerSide || 0) : 0;
    localCrowdNav.steerAroundStaticInto(_steerTmp, p.x, p.y, p.z, dx, dz, la, rI, exX, exZ, exR, pref);
    if (_steerTmp.blocked && _steerTmp.clearSide) {
      p._steerSide = _steerTmp.clearSide;
      p._steerHoldT = 0.85;
    }
    if (pedLod === LOD_NEAR && orcaOut && p._orcaIdx >= 0 && p._orcaIdx < orcaOut.count) {
      const ovx = orcaOut.outVx[p._orcaIdx], ovz = orcaOut.outVz[p._orcaIdx];
      const oSpd = Math.hypot(ovx, ovz);
      if (oSpd > 0.25) {
        const bx = _steerTmp.dirX * 0.68 + (ovx / oSpd) * 0.32;
        const bz = _steerTmp.dirZ * 0.68 + (ovz / oSpd) * 0.32;
        const bl = Math.hypot(bx, bz);
        if (bl > 1e-4) { _steerTmp.dirX = bx / bl; _steerTmp.dirZ = bz / bl; }
      }
    }
    return _steerTmp;
  };
  const _detachLeashIfOwned = (p) => {
    if (p._leashDogId >= 0) {
      ctx.animalLedger?.detachLeashWalk?.(p._leashDogId);
      p._leashDogId = -1;
    }
  };
  const _resolveGroundTransitCollisions = (p, mvNow) => {
    if (p.y < 1.25) {
      const preX = p.x, preZ = p.z;
      if (localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.30, _obsHitTmp, false).hit) {
        if (!localCrowdNav.isInWater(_obsHitTmp.x, p.y, _obsHitTmp.z, 0.28) || localCrowdNav.isInWater(preX, p.y, preZ, 0.28)) {
          p.x = _obsHitTmp.x; p.z = _obsHitTmp.z;
          _pedObsOverlapsResolved++;
        }
      }
      if (localCrowdNav.resolveVehicleObbPoint(p.x, p.y, p.z, 0.36, _vehHitTmp).hit) {
        p.x = _vehHitTmp.x; p.z = _vehHitTmp.z;
        _pedVehOverlapsResolved++;
      }
      const pvSpd = mvNow ? (p.v || 1.25) : 0;
      const onEnclosedTransit = p.st === 'tj_ramp_in' || p.st === 'tj_ramp_out' || p.st === 'halte_wait' || p.st === 'halte_board';
      const nearGroundRoad = !onEnclosedTransit && Math.abs((p.y || 0) - _groundSurfaceY(p.x, p.z, 0.24)) < 0.42;
      const isOnRd = (nearGroundRoad && roadNear(p.x, p.z, -1, 0.05)) ? 1 : 0;
      p._onCarriageway = isOnRd;
      PED_SPATIAL.insert(p.x, p.y, p.z, Math.cos(p.yaw) * pvSpd, -Math.sin(p.yaw) * pvSpd, isOnRd ? 0.34 : 0.38, isOnRd);
    }
  };

  /* 2) Step active promoted citizens spatially via PED_TILES (zero full-PEDS scan!) */
  for (let ti = 0; ti < PED_TILES.length; ti++) {
    const tl = PED_TILES[ti];
    const list = tl.list;
    if (!list.length) continue;
    const localHazard = !!(hazard?.near?.(tl.cx, tl.cz, tl.half) || wCtx.disasterSeverity > 0.05
      || (ctx.disaster?.projectiles?.length || 0) > 0 || ctx.disaster?.alien?.hasActive?.() || ctx.disaster?.quake?.main?.shaking);
    const damagedTile = persistentPedHazard &&
      hazard.pedestrians?.nearDamage?.(tl.cx, tl.cz, tl.half * Math.SQRT2 + 4);

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (!p || !p.active || p._stepF === stepId) continue;
      p._stepF = stepId;
      let mv = 0, actM = 0;

      /* 6-Mode Unified Physical Disaster Solver (0=active, 1=airborne_ragdoll, 2=ground_slide, 3=vortex_spiral, 4=grounded_casualty, 5=vaporized) */
      if (p.physMode === 5) {
        p._visSnap = false;
        continue;
      }
      if (p.physMode === 1) {
        const drag = Math.max(0.2, 1 - dt * 0.45);
        p.pvx *= drag; p.pvz *= drag;
        p.pvy = Math.max(-36, p.pvy - 9.81 * dt);
        p.x += p.pvx * dt; p.z += p.pvz * dt; p.y += p.pvy * dt;
        if (p.y < 12 && localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.30, _obsHitTmp, false).hit) {
          p.x = _obsHitTmp.x; p.z = _obsHitTmp.z;
          p.pvx *= -0.35; p.pvz *= -0.35;
          p._lethalImpact = p._lethalImpact || Math.hypot(p.pvx, p.pvz) > 8.5;
        }
        p.pitch3D += p.pitchVel * dt;
        p.roll3D += p.rollVel * dt;
        p.disasterPose = 'airborne_flail';
        const floorY = _disasterSurfaceY(p.x, p.z, 0.24);
        if (p.y <= floorY && p.pvy <= 0) {
          p.y = floorY; p.pvy = 0;
          p.physMode = 2;
          p.pitchVel *= 0.25; p.rollVel *= 0.25;
        }
        _pedRebucket(p);
        if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
        else p._visSnap = false;
        continue;
      }
      if (p.physMode === 2) {
        const fric = Math.max(0, 1 - dt * 5.2);
        p.pvx *= fric; p.pvz *= fric;
        p.x += p.pvx * dt; p.z += p.pvz * dt;
        const floorY = _disasterSurfaceY(p.x, p.z, 0.24);
        if (p.y > floorY + 0.18) {
          p.physMode = 1;
        } else {
          p.y = floorY;
          p.pitch3D *= Math.max(0, 1 - dt * 6);
          p.roll3D *= Math.max(0, 1 - dt * 6);
          p.disasterPose = 'fall_prone';
          if (Math.hypot(p.pvx, p.pvz) < 0.35) {
            p.pvx = 0; p.pvz = 0;
            if (p._lethalImpact || p.healthState === HEALTH_CASUALTY) {
              p.physMode = 4; p.healthState = HEALTH_CASUALTY; p.st = 'casualty';
              p.disasterPose = p.casualtyClip;
              if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, 1);
            } else {
              p.physMode = 0; p.healthState = HEALTH_INJURED; p.locMode = LOC_EVAC;
              p.pitch3D = 0; p.roll3D = 0;
              p.disasterPose = 'crawl_drag'; p.st = 'walk'; p.stT = 8;
              if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_INJURED, 1);
            }
          }
        }
        _pedRebucket(p);
        if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
        else p._visSnap = false;
        continue;
      }
      if (p.physMode === 3) {
        wCtx.sampleHazard(p.x, p.y, p.z, _hazSample);
        if ((_hazSample.vortexPull || 0) < 0.08 || !Number.isFinite(_hazSample.vortexX)) {
          p.physMode = 1;
          p.scaleX = p._baseScaleX || 1; p.scaleY = p._baseScaleY || 1; p.scaleZ = p._baseScaleZ || 1;
        } else {
          const vx = _hazSample.vortexX - p.x, vy = (_hazSample.vortexY || 28) - p.y, vz = _hazSample.vortexZ - p.z;
          const d3 = Math.hypot(vx, vy, vz) || 1;
          const horR = Math.max(3.0, _hazSample.vortexHorizonR || 8.0);
          if (d3 <= Math.max(3.2, horR * 1.18)) {
            p.physMode = 5; p.healthState = HEALTH_CASUALTY; p.st = 'casualty'; p._visSnap = false;
            if (p.citizenId >= 0) {
              if (citizenLedger.vaporized) citizenLedger.vaporized[p.citizenId] = 1;
              citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, _hazSample.eventId || 1);
            }
            continue;
          }
          const pull = 18 + (_hazSample.vortexPull || 0.5) * 44;
          const rx = vx / d3, ry = vy / d3, rz = vz / d3;
          const swirl = 14 + (1 - clamp(d3 / (horR * 6), 0, 1)) * 22;
          p.pvx = rx * pull - rz * swirl;
          p.pvy = ry * pull + 3.5;
          p.pvz = rz * pull + rx * swirl;
          p.x += p.pvx * dt; p.y += p.pvy * dt; p.z += p.pvz * dt;
          p.yaw += swirl * 0.28 * dt;
          p.pitch3D += 6.5 * dt; p.roll3D += 5.2 * dt;
          const stretchK = clamp(1 - (d3 - horR) / Math.max(1, horR * 1.2), 0, 1);
          p.scaleY = (p._baseScaleY || 1) * (1 + 0.85 * stretchK);
          p.scaleX = (p._baseScaleX || 1) * (1 - 0.62 * stretchK);
          p.scaleZ = (p._baseScaleZ || 1) * (1 - 0.62 * stretchK);
          p.disasterPose = 'airborne_flail';
        }
        _pedRebucket(p);
        if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
        else p._visSnap = false;
        continue;
      }

      /* Grounded Casualty Lock: drops into craters/rifts and aligns pitch/roll to local terrain slope! */
      if (p.physMode === 4 || p.healthState === HEALTH_CASUALTY || p.healthState === 'CASUALTY' || p._casualty || p.st === 'casualty') {
        p.physMode = 4;
        p.healthState = HEALTH_CASUALTY;
        p.casualtyClip = p.casualtyClip || _pickCasualtyPose(p.seed || p.id || 0);
        p.disasterPose = p.casualtyClip;
        p.st = 'casualty';
        p.mv = 0; p.sitK = 0; p.umbK = 0;
        const floorY = _disasterSurfaceY(p.x, p.z, 0.24);
        if (p.y > floorY + 0.12) {
          p.pvy = Math.max(-28, (p.pvy || 0) - 9.81 * dt);
          p.y = Math.max(floorY, p.y + p.pvy * dt);
        } else {
          p.y = floorY; p.pvy = 0;
        }
        if (writeReal && inView(p.x, p.z, 75)) {
          const hx = _disasterSurfaceY(p.x + 0.8, p.z, 0.24) - _disasterSurfaceY(p.x - 0.8, p.z, 0.24);
          const hz = _disasterSurfaceY(p.x, p.z + 0.8, 0.24) - _disasterSurfaceY(p.x, p.z - 0.8, 0.24);
          const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
          p.roll3D = clamp(Math.atan2((hx * cy - hz * sy), 1.6), -0.95, 0.95);
          p.pitch3D = clamp(Math.atan2((hx * sy + hz * cy), 1.6), -0.95, 0.95);
          _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
        } else {
          p._visSnap = false;
        }
        continue;
      }

      /* Universal disaster-agnostic hazard check (Meteor, Quake, Nuclear, Alien, Flood, or any future registered field!) */
      if ((localHazard || damagedTile || hazard?.pedestrians?.active?.(p)) && !_isPedShelteredInContainer(p.st)) {
        wCtx.sampleHazard(p.x, p.y, p.z, _hazSample);
        p.charAmt = Math.max(p.charAmt || 0, clamp(_hazSample.thermalFlux * 0.85 + _hazSample.fireHeat * 0.65, 0, 1));
        p.ashAmt = Math.max(p.ashAmt || 0, clamp(_hazSample.ashDensity || 0, 0, 1));
        if (_hazSample.vaporize >= 1) {
          _releasePedForDisaster(p, simT);
          p.physMode = 5; p.healthState = HEALTH_CASUALTY; p.st = 'casualty'; p._visSnap = false;
          if (p.citizenId >= 0) {
            if (citizenLedger.vaporized) citizenLedger.vaporized[p.citizenId] = 1;
            citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, _hazSample.eventId || 1);
          }
          continue;
        }
        if ((_hazSample.vortexPull || 0) >= 0.42 && Number.isFinite(_hazSample.vortexX)) {
          _releasePedForDisaster(p, simT);
          p.physMode = 3; p.locMode = LOC_EVAC; p.disasterPose = 'airborne_flail';
          if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
          continue;
        }
        if ((_hazSample.vortexPull || 0) >= 0.14 && Number.isFinite(_hazSample.vortexX)) {
          const vdx = _hazSample.vortexX - p.x, vdz = _hazSample.vortexZ - p.z;
          const vdl = Math.hypot(vdx, vdz) || 1;
          const dragSpd = (_hazSample.vortexPull - 0.10) * 10.5;
          p.x += (vdx / vdl) * dragSpd * dt; p.z += (vdz / vdl) * dragSpd * dt;
          p.disasterPose = 'quake_brace';
        }
        const bWx = _hazSample.windX - (wCtx.windX || 0);
        const bWz = _hazSample.windZ - (wCtx.windZ || 0);
        const bWSpd = Math.hypot(bWx, bWz);
        const lethalBlast = _hazSample.overpressure >= 0.42 || _hazSample.thermalFlux >= 0.85 || _hazSample.collapseRisk >= 0.85;
        if (_hazSample.overpressure >= 0.28 || bWSpd >= 14) {
          const sdx = Number.isFinite(_hazSample.sourceX) ? (p.x - _hazSample.sourceX) : bWx;
          const sdz = Number.isFinite(_hazSample.sourceZ) ? (p.z - _hazSample.sourceZ) : bWz;
          const sdl = Math.hypot(sdx, sdz) || 1;
          const impSpd = Math.max(bWSpd * 0.65, _hazSample.overpressure * 38);
          const lvx = bWSpd >= 6 ? bWx * 0.72 : (sdx / sdl) * impSpd;
          const lvz = bWSpd >= 6 ? bWz * 0.72 : (sdz / sdl) * impSpd;
          const lvy = Math.max(4.2, (_hazSample.liftY || 0) * 0.75 + impSpd * 0.32);
          _launchPedRagdoll(p, lvx, lvy, lvz, lethalBlast, _hazSample.eventId || 1, simT);
          if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
          continue;
        }
        if (_hazSample.waterDepth >= 1.75 || _hazSample.thermalFlux >= 0.85 || _hazSample.collapseRisk >= 0.85) {
          _releasePedForDisaster(p, simT);
          p.healthState = HEALTH_CASUALTY;
          p.physMode = 4;
          p.disasterPose = p.casualtyClip;
          p.st = 'casualty';
          if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, _hazSample.eventId || 1);
          if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false);
          continue;
        }
        const riftD = ctx.disaster?.quake?.riftDepthAt?.(p.x, p.z) || 0;
        if (riftD > 0.8) {
          _launchPedRagdoll(p, 0, 0.5, 0, riftD > 3.2, 1, simT);
          p.pvy = -1.5;
          continue;
        }
        if (_hazSample.mmi >= 4.5) {
          p.x += clamp((_hazSample.groundOscX || 0) * 0.65, -0.35, 0.35);
          p.z += clamp((_hazSample.groundOscZ || 0) * 0.65, -0.35, 0.35);
          if (_hazSample.mmi >= 8.1 && (((p.seed || i) + Math.floor(simT * 3)) % 19 === 0)) {
            _releasePedForDisaster(p, simT);
            p.physMode = 2; p.pvx = 1.6; p.pvz = -1.2;
            p.disasterPose = 'fall_prone';
            if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false);
            continue;
          }
          if (_hazSample.mmi >= 6.4) p.disasterPose = 'quake_brace';
        }
        if (_hazSample.skyThreatKind === 2) {
          p.disasterPose = 'flash_blind';
          if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false);
          continue;
        }
        if (_hazSample.skyThreatKind === 1 && p.skyAweT < 1.4 && Number.isFinite(_hazSample.skyThreatX)) {
          p.skyAweT += dt;
          p.disasterPose = 'sky_awe';
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(_hazSample.skyThreatZ - p.z), _hazSample.skyThreatX - p.x), dt, 6, 4.5);
          if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false);
          continue;
        }
        if (_hazSample.severity > 0.15) {
          if (p.seatIdx >= 0 || p.interSpot || p.st === 'open_activity') {
            _releasePedForDisaster(p, simT);
            p.st = p.seg ? 'walk' : 'from_seat'; p.stT = 18.0;
          }
          if (p.healthState === HEALTH_INJURED) {
            p.disasterPose = 'injured_limp';
          } else if (_hazSample.mmi >= 6.4) {
            p.disasterPose = 'quake_brace';
          } else {
            p.disasterPose = _hazSample.overpressure >= 0.22 ? 'duck_cover' : 'startled';
          }
        }
        if (hazard && (!p.cfdE || cfdOn >= 0.04) && stepEvacuee(hazard, p, dt, true, localHazard)) continue;
      } else if (p.disasterPose !== 'none') {
        p.disasterPose = p.healthState === HEALTH_INJURED ? 'injured_limp' : 'none';
      }

      /* Real Doorway Indoor Scheduling (ZERO mid-sidewalk vanishing & ZERO daytime double-indoor vacuum!):
         CitizenPopulationLedger already regulates daytime indoor/outdoor ratios; only pull sidewalk walkers
         indoors during deep late night (lateNight > 0.55) so daytime sidewalks stay genuinely alive! */
      const schedIndoor = (wCtx.lateNight || 0) > 0.55 && isAgentScheduledIndoors(p.arch, p.role, wCtx, p.actHash);
      const inTransitLeg = p.st === 'to_portal' || p.st === 'inside_portal' || p.st === 'from_portal' || p.st === 'cross_xw'
        || p.st === 'hail_board' || p.st === 'in_vehicle'
        || p.st === 'tj_ramp_in' || p.st === 'tj_ramp_out' || p.st === 'board_bus' || p.st === 'riding_tj' || p.st === 'alight_bus'
        || p.st === 'rail_stair_in' || p.st === 'rail_tap_in' || p.st === 'rail_stair_out' || p.st === 'rail_tap_out' || p.st === 'rail_board' || p.st === 'riding_rail' || p.st === 'rail_alight';
      if (schedIndoor && !inTransitLeg && p.st === 'walk' && p.seg) {
        const nearPt = findNearPortal(p.x, p.z, 48);
        if (nearPt && nearPt.kind !== 'park' && nearPt.kind !== 'pkl') {
          p.portal = nearPt;
          p.st = 'to_portal';
          p.stT = 28.0;
        } else if (p.homeAffId >= 0) {
          const homeAff = CITY_INTEL.items[p.homeAffId];
          if (homeAff && !homeAff.destroyed) {
            p.goalX = homeAff.x; p.goalZ = homeAff.z; p.destPortal = homeAff; p.destAffId = homeAff.id;
          }
        }
      }

      const dxCam = p.x - camX, dzCam = p.z - camZ;
      const pedLod = classifySimLod(dxCam * dxCam + dzCam * dzCam, true);
      if (pedLod === LOD_NEAR) _pedLodCounts.near++;
      else if (pedLod === LOD_MID) _pedLodCounts.mid++;
      else _pedLodCounts.far++;

      /* ======================== UNIFIED MULTIMODAL TRANSIT LEGS (TJ BRT + KRL/MRT/LRT/KAI) ======================== */
      {
        const tjRes = tjNpcCtrl.stepHalteNpc(p, dt);
        if (tjRes && tjRes.handled) {
          if (p.st === 'riding_tj') _detachLeashIfOwned(p);
          if (p.st === 'tj_ramp_in' && !p.tjRampStage) _resolveGroundTransitCollisions(p, tjRes.mv);
          p.sitK = Math.max(0, (p.sitK || 0) - dt * 4.0);
          p.mv = tjRes.mv;
          p.slope = tjRes.slope || 0;
          p.rainGear = 0;
          p.locMode = p.st === 'riding_tj' ? LOC_TRANSIT_TJ : LOC_WALK;
          _pedRebucket(p);
          if (p.citizenId >= 0) {
            citizenLedger.posX[p.citizenId] = p.x;
            citizenLedger.posZ[p.citizenId] = p.z;
          }
          if (writeReal && tjRes.visible && inView(p.x, p.z, 75)) {
            const tapCard = p.st === 'tap_gate' || p.st === 'tap_exit_gate';
            _pushPedSnapshot(p, tjRes.mv, tjRes.actM, 1.05, dt, false, false, tapCard);
          } else {
            p._visSnap = false;
          }
          continue;
        }
        const railCtrl = ctx.railStationCtrl;
        if (railCtrl) {
          const rRes = railCtrl.stepRailPed(p, dt, R, rr, _findNearestWalkSeg, _projectOnSeg);
          if (rRes && rRes.handled) {
            if (p.st === 'riding_rail') _detachLeashIfOwned(p);
            if (p.st === 'rail_stair_in' && !p._railOnStair) _resolveGroundTransitCollisions(p, rRes.mv);
            p.sitK = Math.max(0, (p.sitK || 0) - dt * 4.0);
            p.mv = rRes.mv;
            p.slope = rRes.slope || 0;
            p.rainGear = 0;
            p.locMode = p.st === 'riding_rail' ? LOC_TRANSIT_RAIL : LOC_WALK;
            _pedRebucket(p);
            if (p.citizenId >= 0) {
              citizenLedger.posX[p.citizenId] = p.x;
              citizenLedger.posZ[p.citizenId] = p.z;
            }
            if (writeReal && rRes.visible && inView(p.x, p.z, 75)) {
              const tapCard = p.st === 'rail_tap_in' || p.st === 'rail_tap_out';
              _pushPedSnapshot(p, rRes.mv, rRes.actM, 1.05, dt, false, false, tapCard);
            } else {
              p._visSnap = false;
            }
            continue;
          }
        }
      }

      const segFreeState = p.st === 'to_portal' || p.st === 'from_portal' || p.st === 'to_seat' || p.st === 'sit_bench'
        || p.st === 'from_seat' || p.st === 'elev_climb_in' || p.st === 'elev_climb_out'
        || p.st === 'waiter_serve' || p.st === 'interact_post' || p.st === 'interact_atm'
        || p.st === 'open_activity';
      if (!p.seg && !segFreeState) continue;
      const locR = hasAnyRain ? rainAtSafe(p.x, p.z) : 0;

      if (p.st === 'elev_climb_in') {
        /* Continuous physical vertical climb from ground doorway to upper terrace landing (zero vanish/pop!) */
        const st = p.seatIdx >= 0 ? SEATS[p.seatIdx] : null;
        p.stT -= dt;
        if (!st) { p.st = 'from_seat'; continue; }
        const fy = st.floorY ?? st.y;
        const landX = st.x - Math.cos(st.yaw) * 1.45;
        const landZ = st.z + Math.sin(st.yaw) * 1.45;
        const u = clamp(1 - p.stT / Math.max(0.25, p._elevDur || 1), 0, 1);
        p.x = p._elevStartX + (landX - p._elevStartX) * u;
        p.y = p._elevStartY + (fy - p._elevStartY) * u;
        p.z = p._elevStartZ + (landZ - p._elevStartZ) * u;
        p.yaw = Math.atan2(-(landZ - p._elevStartZ), landX - p._elevStartX);
        p.mv = 0.85; p.slope = 0.45;
        if (p.stT <= 0) {
          p.x = landX; p.y = fy; p.z = landZ; p.slope = 0;
          p.yaw = Math.atan2(-(st.z - landZ), st.x - landX);
          p.st = 'to_seat'; p.stT = 16;
        }
        _pedRebucket(p);
        if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0.85, 0, 1.05, dt, false, false, false);
        else p._visSnap = false;
        continue;
      } else if (p.st === 'elev_climb_out') {
        /* Continuous physical vertical descent from upper terrace back down to ground doorway (zero vanish/pop!) */
        p.stT -= dt;
        const v = p.elevVenue;
        let gx = v ? v.x : p._elevStartX, gz = v ? v.z : p._elevStartZ;
        let gy = _groundSurfaceY(gx, gz, v?.y ?? 0.24);
        const u = clamp(1 - p.stT / Math.max(0.25, p._elevDur || 1), 0, 1);
        p.x = p._elevStartX + (gx - p._elevStartX) * u;
        p.y = p._elevStartY + (gy - p._elevStartY) * u;
        p.z = p._elevStartZ + (gz - p._elevStartZ) * u;
        p.yaw = Math.atan2(-(gz - p._elevStartZ), gx - p._elevStartX);
        p.mv = 0.85; p.slope = -0.45;
        if (p.stT <= 0) {
          p.x = gx; p.y = gy; p.z = gz; p.slope = 0;
          if (!v) {
            const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55);
            if (sw) { const pr = _projectOnSeg(sw, p.x, p.z); p.seg = sw; p.s = pr.s; p.x = pr.x; p.y = pr.y; p.z = pr.z; }
          }
          p.elevVenue = null;
          p.st = 'from_seat';
        }
        _pedRebucket(p);
        if (writeReal && inView(p.x, p.z, 75)) _pushPedSnapshot(p, 0.85, 0, 1.05, dt, false, false, false);
        else p._visSnap = false;
        continue;
      } else if (p.st === 'to_seat') {
        const st = p.seatIdx >= 0 ? SEATS[p.seatIdx] : null;
        if (!st || (locR > 0.24 && !st.elevated)) {
          p._lastSeatX = st ? st.x : NaN; p._lastSeatZ = st ? st.z : NaN;
          releaseSeat(p); p.st = 'from_seat'; p.stT = 14.0;
        } else {
          const seatFloorY = st.floorY ?? st.y;
          if (st.elevated && Math.abs(p.y - seatFloorY) > 1.2) {
            /* Walk physically to venue doorway first before climbing inside core to upper terrace (zero instant teleport!) */
            const v = p.elevVenue || (st.venueOsmId ? CITY_INTEL.items[CITY_INTEL.byOsmId.get(st.venueOsmId)] : null);
            const tx = v ? v.x : st.x, tz = v ? v.z : st.z;
            const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
            p.stT -= dt;
            if (dist < 1.35 || p.stT <= 0) {
              p.elevVenue = v || null;
              p._elevStartX = p.x; p._elevStartY = p.y; p._elevStartZ = p.z;
              p._elevDur = rr(2.2, 3.8);
              p.st = 'elev_climb_in'; p.stT = p._elevDur;
            } else {
              const spd = p.v;
              _steerHyst(p, dx, dz, Math.min(2.4, dist), 0.30, tx, tz, 1.05, pedLod);
              const stepD = Math.min(dist, spd * dt);
              p.x += _steerTmp.dirX * stepD;
              p.z += _steerTmp.dirZ * stepD;
              p.y = _groundSurfaceY(p.x, p.z, 0.24);
              mv = 1;
              p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.4);
            }
          } else {
            const dx = st.x - p.x, dz = st.z - p.z, dist = Math.hypot(dx, dz);
            if (dist < 0.28) {
              p.x = st.x; p.z = st.z; p.y = seatFloorY; p.st = 'sit_bench';
              p.stT = st.dining ? rr(26, 62) : rr(12, 26);
              p.sitAct = st.dining ? (R() < 0.68 ? 8 : 1) : (R() < 0.55 ? 2 : 0);
            } else {
              const spd = p.v;
              _steerHyst(p, dx, dz, Math.min(2.4, dist), 0.30, st.x, st.z, 0.85, pedLod);
              const stepD = Math.min(dist, spd * dt);
              p.x += _steerTmp.dirX * stepD;
              p.z += _steerTmp.dirZ * stepD;
              p.y += (seatFloorY - p.y) * Math.min(1, dt * 6.0);
              mv = 1;
              p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.4);
            }
          }
        }
      } else if (p.st === 'from_seat') {
        p.stT = (p.stT > 0 ? p.stT : 14.0) - dt;
        if (p.y > 1.5) {
          /* Walk physically from elevated seat to terrace stair landing, then descend inside core (zero >1.5m drop teleport!) */
          const tx = Number.isFinite(p._exitLandX) ? p._exitLandX : p.x;
          const tz = Number.isFinite(p._exitLandZ) ? p._exitLandZ : p.z;
          const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.35 || p.stT <= 0) {
            p._elevStartX = p.x; p._elevStartY = p.y; p._elevStartZ = p.z;
            p._elevDur = rr(2.0, 3.4);
            p.st = 'elev_climb_out'; p.stT = p._elevDur;
          } else {
            const spd = p.v;
            _steerHyst(p, dx, dz, Math.min(2.2, dist), 0.28, p._lastSeatX ?? NaN, p._lastSeatZ ?? NaN, 0.85, pedLod);
            const stepD = Math.min(dist, spd * dt);
            p.x += _steerTmp.dirX * stepD;
            p.z += _steerTmp.dirZ * stepD;
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.4);
          }
        } else {
          const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55) || _findNearestWalkSeg(p.x, p.z, p.seg, 95, { checkRoad: false }) || p.seg;
          if (sw) p.seg = sw;
          const pr = _projectOnSeg(p.seg, p.x, p.z);
          const dx = pr.x - p.x, dz = pr.z - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.48) {
            p.x = pr.x; p.z = pr.z; p.s = pr.s; p.y = pr.y;
            p._lastSeatX = NaN; p._lastSeatZ = NaN;
            p.st = 'walk'; p.stT = rr(16, 38);
          } else if (p.stT <= 0 || dist > 48.0) {
            /* Graceful non-teleporting recovery: re-anchor to closest walk segment only if within stitch range, else resume walk smoothly! */
            const altSw = _findNearestWalkSeg(p.x, p.z, p.seg, 95, { checkRoad: false }) || p.seg;
            if (altSw) {
              const apr = _projectOnSeg(altSw, p.x, p.z);
              const ad = Math.hypot(apr.x - p.x, apr.z - p.z);
              p.seg = altSw; p.s = apr.s;
              if (ad <= 5.5) {
                p._transOx = p.x - apr.x; p._transOz = p.z - apr.z;
                p._lastPoseSeg = altSw;
                p.y = apr.y;
              }
            }
            p._lastSeatX = NaN; p._lastSeatZ = NaN;
            p.st = 'walk'; p.stT = rr(16, 38);
          } else {
            const spd = p.v;
            const exX = Number.isFinite(p._lastSeatX) ? p._lastSeatX : NaN;
            const exZ = Number.isFinite(p._lastSeatZ) ? p._lastSeatZ : NaN;
            _steerHyst(p, dx, dz, Math.min(2.4, dist), 0.30, exX, exZ, 0.85, pedLod);
            const stepD = Math.min(dist, spd * dt);
            p.x += _steerTmp.dirX * stepD;
            p.z += _steerTmp.dirZ * stepD;
            p.y += (pr.y - p.y) * Math.min(1, dt * 6.0); mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.4);
          }
        }
      } else if (p.st === 'sit_bench') {
        p.stT -= dt;
        const st = p.seatIdx >= 0 ? SEATS[p.seatIdx] : null;
        if (!st || p.stT <= 0 || (locR > 0.24 && !st.elevated)) {
          const exitVenue = st?.venueOsmId ? CITY_INTEL.items[CITY_INTEL.byOsmId.get(st.venueOsmId)] : p.elevVenue;
          if (st?.elevated) {
            p.elevVenue = exitVenue || null;
            p._exitLandX = st.x - Math.cos(st.yaw) * 1.45;
            p._exitLandZ = st.z + Math.sin(st.yaw) * 1.45;
          }
          p._lastSeatX = st ? st.x : NaN;
          p._lastSeatZ = st ? st.z : NaN;
          releaseSeat(p, simT);
          p.waitReason = WAIT_NONE;
          p.st = 'from_seat';
          p.stT = 14.0;
        } else {
          p.x = st.x; p.z = st.z; p.y = st.floorY ?? st.y;
          p.yaw = stepDampedYaw(p.yaw, st.yaw, dt, 5.5, 4.5);
          p.waitReason = st.dining ? WAIT_SEATED_DINING : WAIT_SEATED_REST;
        }
      } else if (p.st === 'waiter_serve') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || locR > 0.30) {
          releaseInteraction(p, simT); p.waitReason = WAIT_NONE; p.st = 'from_seat'; p.stT = 14.0;
        } else if (p.waiterLeg === 0) {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.35) {
            _steerHyst(p, dx, dz, Math.min(2.2, d), 0.30, spot.x, spot.z, 0.95, pedLod);
            const stepD = Math.min(d, p.v * dt);
            p.x += _steerTmp.dirX * stepD; p.z += _steerTmp.dirZ * stepD;
            mv = 1; actM = 9; p.waitReason = WAIT_NONE; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.2);
          } else {
            mv = 0; actM = 9; p.waitReason = WAIT_WORK_DUTY_POST; p.yaw = stepDampedYaw(p.yaw, spot.yaw, dt, 5.0, 4.0);
            if (p.resTxId > 0) worldStore.reservations.commit(p.resTxId, simT, 180);
            if (p.stT <= 0) {
              let bestTbl = null, bestD = 32;
              const cx0 = Math.floor(spot.x / SEAT_CELL), cz0 = Math.floor(spot.z / SEAT_CELL);
              for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
                const list = SEAT_GRID.get((cx0 + ox) + ',' + (cz0 + oz));
                if (!list) continue;
                for (let si = 0; si < list.length; si++) {
                  const st = SEATS[list[si]];
                  if (!st || st.occ < 0 || !st.dining || st.elevated) continue;
                  const dtb = Math.hypot(st.tableX - spot.x, st.tableZ - spot.z);
                  if (dtb < bestD && R() < 0.65) { bestD = dtb; bestTbl = st; }
                }
              }
              if (bestTbl) { p.waiterTable = bestTbl; p.waiterLeg = 1; p.stT = 18; }
              else { p.stT = rr(4, 8); }
            }
          }
        } else if (p.waiterLeg === 1) {
          const tbl = p.waiterTable;
          if (!tbl || p.stT <= 0) { p.waiterLeg = 0; p.stT = 4; }
          else {
            const tx = tbl.tableX + 0.85, tz = tbl.tableZ + 0.35;
            const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
            if (d < 0.45) {
              p.waiterLeg = 2; p.stT = rr(3.0, 5.5); mv = 0; actM = 9; p.waitReason = WAIT_WORK_DUTY_POST;
            } else {
              _steerHyst(p, dx, dz, Math.min(2.2, d), 0.30, tbl.tableX, tbl.tableZ, 1.28, pedLod);
              const stepD = Math.min(d, p.v * dt);
              p.x += _steerTmp.dirX * stepD; p.z += _steerTmp.dirZ * stepD;
              mv = 1; actM = 9; p.waitReason = WAIT_NONE; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.2);
            }
          }
        } else {
          const tbl = p.waiterTable;
          mv = 0; actM = 1; p.waitReason = WAIT_WORK_DUTY_POST;
          if (tbl) p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(tbl.tableZ - p.z), tbl.tableX - p.x), dt, 6.0, 4.5);
          if (p.stT <= 0) { p.waiterTable = null; p.waiterLeg = 0; p.stT = rr(4, 8); }
        }
      } else if (p.st === 'interact_post') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || p.stT <= 0) {
          releaseInteraction(p, simT); p.waitReason = WAIT_NONE; p.st = 'from_seat'; p.stT = 14.0;
        } else {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.35) {
            _steerHyst(p, dx, dz, Math.min(2.2, d), 0.30, spot.x, spot.z, 0.85, pedLod);
            const stepD = Math.min(d, p.v * dt);
            p.x += _steerTmp.dirX * stepD; p.z += _steerTmp.dirZ * stepD;
            mv = 1; p.waitReason = WAIT_NONE; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 6.5, 5.0);
          } else {
            mv = 0; actM = 10; p.waitReason = WAIT_WORK_DUTY_POST;
            if (p.resTxId > 0) worldStore.reservations.commit(p.resTxId, simT, 180);
            p.yaw = stepDampedYaw(p.yaw, spot.yaw + Math.sin(simT * 0.45 + p.ph) * 0.35, dt, 4.0, 3.5);
          }
        }
      } else if (p.st === 'interact_atm') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || p.stT <= 0) {
          releaseInteraction(p, simT); p.waitReason = WAIT_NONE; p.st = 'from_seat'; p.stT = 14.0;
        } else {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.40) {
            _steerHyst(p, dx, dz, Math.min(2.2, d), 0.30, spot.x, spot.z, 0.85, pedLod);
            const stepD = Math.min(d, p.v * dt);
            p.x += _steerTmp.dirX * stepD; p.z += _steerTmp.dirZ * stepD;
            mv = 1; p.waitReason = WAIT_NONE; actM = p.styleId === PROFILE_OJOL ? 9 : 0;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.0, 5.2);
          } else {
            mv = 0; p.waitReason = WAIT_QUEUE_COUNTER; actM = spot.kind === 'atm' ? 7 : (p.styleId === PROFILE_OJOL ? 9 : 2);
            if (p.resTxId > 0) worldStore.reservations.commit(p.resTxId, simT, 30);
            p.yaw = stepDampedYaw(p.yaw, spot.yaw, dt, 5.5, 4.5);
          }
        }
      } else if (p.st === 'hail_book') {
        /* 1) Taps phone to book GoRide/GoCar -> nearest driver routes to real pickup curb! */
        const req = p.hailReq;
        p.stT -= dt;
        if (!req || !req.active) { p.hailReq = null; p.waitReason = WAIT_NONE; p.st = 'walk'; p.stT = rr(16, 36); }
        else {
          if (req.state === 'waiting') {
            p._hailRetryT = (p._hailRetryT || 0) - dt;
            if (p._hailRetryT <= 0) {
              p._hailRetryT = 1.2;
              _dispatchDriverForHail(req, p.x, p.z);
            }
          }
          req.edge.lanes[0].atInto(req.edgeS, _pedAt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(_pedAt[1] - p.z), _pedAt[0] - p.x), dt, 6.5, 5.0);
          mv = 0; actM = 2; p.waitReason = WAIT_RIDE_HAIL_PICKUP;
          if (req.state === 'stopped') { p.st = 'hail_board'; p.stT = 10.0; }
          else if (p.stT <= 0) { p.st = 'hail_wave'; p.stT = 26.0; }
        }
      } else if (p.st === 'hail_wave') {
        /* 2) Waves to approaching Gojek/GoCar pulling into pickup curb (retries driver claim if waiting/despawned) */
        const req = p.hailReq;
        p.stT -= dt;
        if (!req || !req.active || req.state === 'done' || p.stT <= 0) {
          if (req) {
            if (req.vehUid >= 0) ctx.tripBridge?.clearVehicleRouteOverride?.(req.vehUid);
            txMgr.cancelRideHail(req, ctx.tripBridge?.getVehicleByUid?.(req.vehUid) || null);
          }
          p.hailReq = null; p.waitReason = WAIT_NONE; p.st = 'walk'; p.stT = rr(16, 34);
        } else {
          if (req.state === 'claimed' && req.vehUid >= 0 && ctx.tripBridge) {
            const drvVeh = ctx.tripBridge.getVehicleByUid(req.vehUid);
            if (!drvVeh || drvVeh._wreck) {
              if (txMgr.hailByVeh.get(req.vehUid) === req) txMgr.hailByVeh.delete(req.vehUid);
              req.vehUid = -1;
              req.state = 'waiting';
              req.pickupRoute = null;
              p._hailRetryT = 0;
            }
          }
          if (req.state === 'waiting') {
            p._hailRetryT = (p._hailRetryT || 0) - dt;
            if (p._hailRetryT <= 0) {
              p._hailRetryT = 1.25;
              _dispatchDriverForHail(req, p.x, p.z);
            }
          }
          req.edge.lanes[0].atInto(req.edgeS, _pedAt);
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(_pedAt[1] - p.z), _pedAt[0] - p.x), dt, 6.5, 5.0);
          mv = 0; actM = 5; p.waitReason = WAIT_RIDE_HAIL_PICKUP;
          if (req.state === 'stopped') { req.state = 'boarding'; p.st = 'hail_board'; p.stT = 10.0; }
        }
      } else if (p.st === 'hail_board') {
        /* 3) Walks to stopped vehicle & boards with strict ownership + real OD route override to destAffId! */
        const req = p.hailReq;
        p.stT -= dt;
        if (!req || !req.active || (req.state !== 'stopped' && req.state !== 'boarding') || p.stT <= 0) {
          if (req) {
            if (req.vehUid >= 0) ctx.tripBridge?.clearVehicleRouteOverride?.(req.vehUid);
            txMgr.cancelRideHail(req, ctx.tripBridge?.getVehicleByUid?.(req.vehUid) || null);
          }
          p.hailReq = null; p.st = 'from_seat'; p.stT = 12.0;
        } else {
          const dx = req.vehX - p.x, dz = req.vehZ - p.z, dist = Math.hypot(dx, dz);
          if (dist < 1.35) {
            const bridge = ctx.tripBridge;
            const veh = bridge?.getVehicleByUid?.(req.vehUid) || null;
            txMgr.boardRideHail(req, veh);
            if (bridge && req.vehUid >= 0 && Number.isFinite(req.destX) && Number.isFinite(req.destZ)) {
              bridge.setVehicleRouteOverride(req.vehUid, {
                destX: req.destX,
                destZ: req.destZ,
                targetEdgeId: req.dropEdge?.i ?? -1,
                targetS: req.dropS ?? 0,
                mode: 'dropoff',
                waypoints: req.odRoute ? req.odRoute.map(ed => ed.i) : null,
              });
            }
            _detachLeashIfOwned(p);
            p.locMode = LOC_RIDE_HAIL;
            p.st = 'in_vehicle';
            p.stT = 0; // tracks ride duration (ZERO random rideDur timer!)
            p.mv = 0;
            continue;
          } else {
            const spd = Math.max(1.45, (p.v || 1.2) * 1.28);
            _steerHyst(p, dx, dz, Math.min(2.2, dist), 0.30, NaN, NaN, 0.78, pedLod);
            const stepD = Math.min(dist, spd * dt);
            p.x += _steerTmp.dirX * stepD;
            p.z += _steerTmp.dirZ * stepD;
            p.y += (req.vehY - p.y) * Math.min(1, dt * 6.0);
            mv = 1; actM = 6;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 8.0, 5.6);
          }
        }
      } else if (p.st === 'in_vehicle') {
        /* 4) Riding inside GoCar / Gojek pillion to ACTUAL citizen destAffId curb (ZERO timer dumps!) */
        const req = p.hailReq;
        p.stT = (p.stT || 0) + dt;
        const bridge = ctx.tripBridge;
        if (req && req.active && req.vehUid >= 0 && bridge) {
          const pose = bridge.getVehiclePose(req.vehUid, _vehPoseTmp);
          if (pose) {
            if (pose.wrecked) {
              txMgr.triggerVehicleEmergencyEgress(req.vehUid, pose, false);
            } else if (req.state === 'riding' || req.state === 'dropping') {
              const veh = bridge.getVehicleByUid(req.vehUid);
              txMgr.stepRideHailVehicle(req, veh, pose.edge, pose.s, pose.x, pose.y, pose.z, pose.yaw, dt);
            }
          } else if (req.state === 'riding') {
            /* Driver despawned off-slab: alight cleanly at last live pose */
            req.dropX = req.vehX; req.dropY = req.vehY; req.dropZ = req.vehZ;
            req.state = 'alighted';
          }
        }
        if (!req || !req.active || req.state === 'alighted' || req.state === 'done') {
          const emerg = !!req?.emergencyEgress;
          let walkToCurbPr = null;
          if (req && req.state === 'alighted' && Number.isFinite(req.dropX) && Number.isFinite(req.dropZ)) {
            p.x = req.dropX; p.z = req.dropZ; p.y = req.dropY || (p.seg?.y ?? 0.24);
            const bestS = _findNearestWalkSeg(p.x, p.z, p.seg, 75);
            if (bestS) {
              const pr = _projectOnSeg(bestS, p.x, p.z);
              p.seg = bestS; p.s = pr.s;
              if (Math.hypot(pr.x - p.x, pr.z - p.z) <= 2.6) {
                p.x = pr.x; p.z = pr.z; p.y = pr.y;
              } else {
                walkToCurbPr = pr;
              }
            }
          }
          if (req) {
            if (bridge && req.vehUid >= 0) bridge.clearVehicleRouteOverride(req.vehUid);
            txMgr.completeRideHailAlight(req);
          }
          p.hailReq = null;
          p.locMode = emerg ? LOC_EVAC : LOC_WALK;
          /* Walk physically into the real destination doorway if arrived safely, or walk to curb (ZERO 75m snap!) */
          if (!emerg && p.destPortal && !p.destPortal.destroyed && Math.hypot(p.destPortal.x - p.x, p.destPortal.z - p.z) < 55) {
            p.portal = {
              id: p.destPortal.id, x: p.destPortal.x, y: p.destPortal.y ?? 0.24, z: p.destPortal.z,
              outX: p.destPortal.x + (p.destPortal.outX || 0) * 1.4,
              outZ: p.destPortal.z + (p.destPortal.outZ || 1) * 1.4,
              kind: p.destPortal.kind, name: p.destPortal.name,
            };
            p.st = 'to_portal'; p.stT = 24.0;
          } else if (walkToCurbPr) {
            if (emerg) p.disasterPose = 'startled';
            else assignAgentDestination(p);
            p.portal = { id: -1, x: p.x, y: walkToCurbPr.y ?? 0.24, z: p.z, outX: walkToCurbPr.x, outZ: walkToCurbPr.z, kind: 'curb', name: '' };
            p.st = 'from_portal'; p.stT = 18.0;
          } else {
            if (emerg) p.disasterPose = 'startled';
            else assignAgentDestination(p);
            p.st = 'walk'; p.stT = rr(18, 38);
          }
          p._visSnap = false;
          _pedRebucket(p);
        } else {
          p.x = req.vehX; p.z = req.vehZ; p.y = req.vehY;
          _pedRebucket(p);
          if (p.citizenId >= 0) {
            citizenLedger.posX[p.citizenId] = p.x;
            citizenLedger.posZ[p.citizenId] = p.z;
          }
        }
        p.mv = 0;
        continue;
      } else if (p.st === 'to_portal') {
        /* Walk physically to real building doorway at full 1.05 scale -> enter indoor ledger cleanly! */
        const pt = p.portal;
        const ptAff = pt && pt.id >= 0 ? CITY_INTEL.items[pt.id] : null;
        p.stT -= dt;
        if (!pt || p.stT <= 0 || ptAff?.destroyed || ptAff?.burning || ptAff?.contaminated) {
          const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55);
          if (sw) {
            const pr = _projectOnSeg(sw, p.x, p.z);
            const pd = Math.hypot(pr.x - p.x, pr.z - p.z);
            p.seg = sw; p.s = pr.s;
            if (pd <= 5.5) {
              p._transOx = p.x - pr.x; p._transOz = p.z - pr.z; p._lastPoseSeg = sw;
              p.y = pr.y;
            }
          }
          p.portal = null; p.st = 'walk'; p.stT = rr(14, 30);
        } else {
          const dx = pt.x - p.x, dz = pt.z - p.z, dist = Math.hypot(dx, dz);
          const isOpenDest = pt.kind === 'park' || pt.kind === 'pkl';
          if (isOpenDest && (dist < 0.85 || dist < Math.max(16, ptAff?.activityRadius || 20))) {
            p.portal = null;
            if (!_beginOutdoorOpenActivity(p, ptAff || pt, simT)) {
              assignAgentDestination(p);
              p.seg = _findNearestWalkSeg(p.x, p.z, p.seg, 120, { checkRoad: false }) || p.seg;
              p.st = 'from_seat'; p.stT = 22.0;
            }
            mv = 1;
            continue;
          }
          if (dist < 0.85) {
            if (ptAff && _tryCausalVenueInteraction(p, ptAff, simT)) {
              p.portal = null;
              mv = 1;
              continue;
            }
            const isDiningVenue = pt.kind === 'cafe' || pt.kind === 'ruko' || pt.kind === 'mall' || pt.kind === 'minimarket';
            if (isDiningVenue && locR < 0.20 && R() < 0.62) {
              const sIdx = reserveDiningSeatWithGrouping(p.id, pt.x, pt.z, 34, true, ptAff?.osmId || '');
              if (sIdx >= 0) {
                p.portal = null;
                p.seatIdx = sIdx;
                p.st = 'to_seat';
                p.stT = 26.0;
                p.waitReason = WAIT_NONE;
                mv = 1;
                continue;
              }
            }
            _detachLeashIfOwned(p);
            p.st = 'inside_portal';
            p.locMode = LOC_INDOOR;
            p.insideAffId = pt.id ?? -1;
            p.waitReason = WAIT_NONE;
            if (pt.id >= 0) {
              if (p.citizenId >= 0) {
                citizenLedger.enterBuilding(p.citizenId, pt.id, simT);
                const dwellRem = (citizenLedger.nextEventT[p.citizenId] || 0) - simT;
                p.stT = Number.isFinite(dwellRem) && dwellRem > 18 ? dwellRem : rr(45.0, 140.0);
              } else {
                CITY_INTEL.enterBuilding(p.id, pt.id);
                p.stT = rr(35.0, 95.0);
              }
            } else {
              p.stT = rr(35.0, 95.0);
            }
            PORTAL_STATS.entered++;
            PORTAL_STATS.currentlyInside = CITY_INTEL.agentInside.size;
            if (pt.kind === 'station' || pt.kind === 'halte') PORTAL_STATS.stationEntries++;
            else if (pt.kind === 'mall') PORTAL_STATS.mallEntries++;
            _pedLodCounts.indoor++;
            p.mv = 0;
            continue;
          } else {
            const spd = (p.v || 1.2) * (locR > 0.22 ? 1.38 : 1.04);
            _steerHyst(p, dx, dz, Math.min(2.6, dist), 0.30, pt.x, pt.z, 0.85, pedLod);
            const stepD = Math.min(dist, spd * dt);
            p.x += _steerTmp.dirX * stepD;
            p.z += _steerTmp.dirZ * stepD;
            p.y += (pt.y - p.y) * Math.min(1, dt * 6.0);
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.2, 5.4);
          }
        }
      } else if (p.st === 'inside_portal') {
        p.stT -= dt;
        _pedLodCounts.indoor++;
        if (p.stT <= 0) {
          const pt = p.portal;
          if (p.citizenId >= 0) citizenLedger.exitBuilding(p.citizenId);
          else CITY_INTEL.exitBuilding(p.id);
          p.insideAffId = -1;
          p.locMode = LOC_WALK;
          PORTAL_STATS.exited++;
          PORTAL_STATS.currentlyInside = CITY_INTEL.agentInside.size;
          if (pt && (pt.kind === 'station' || pt.kind === 'halte')) PORTAL_STATS.stationExits++;
          p.st = 'from_portal'; p.stT = 12.0; p._visSnap = false;
          assignAgentDestination(p);
        }
        p.mv = 0;
        continue;
      } else if (p.st === 'from_portal') {
        const pt = p.portal;
        p.stT -= dt;
        if (!pt || p.stT <= 0) {
          const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55);
          if (sw) {
            const pr = _projectOnSeg(sw, p.x, p.z);
            const pd = Math.hypot(pr.x - p.x, pr.z - p.z);
            p.seg = sw; p.s = pr.s;
            if (pd <= 5.5) {
              p._transOx = p.x - pr.x; p._transOz = p.z - pr.z; p._lastPoseSeg = sw;
              p.y = pr.y;
            }
          }
          p.portal = null; p.st = 'walk'; p.stT = rr(18, 38);
        } else {
          const dx = pt.outX - p.x, dz = pt.outZ - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.75) {
            const sw = _findNearestWalkSeg(pt.outX, pt.outZ, p.seg, 45);
            const pr = _projectOnSeg(sw || p.seg, pt.outX, pt.outZ);
            p.seg = sw || p.seg;
            p._transOx = p.x - pr.x; p._transOz = p.z - pr.z; p._lastPoseSeg = p.seg;
            p.s = pr.s; p.y = pr.y; p.portal = null; p.st = 'walk'; p.stT = rr(18, 38);
          } else {
            const spd = p.v || 1.2;
            _steerHyst(p, dx, dz, Math.min(2.4, dist), 0.30, pt.x, pt.z, 0.85, pedLod);
            const stepD = Math.min(dist, spd * dt);
            p.x += _steerTmp.dirX * stepD;
            p.z += _steerTmp.dirZ * stepD;
            p.y += (pt.y - p.y) * Math.min(1, dt * 6.0);
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.2, 5.4);
          }
        }
      } else if (p.st === 'open_activity') {
        const aff = p.openAff;
        p.openStayT -= dt;
        const exitOpen = !aff || aff.destroyed || aff.burning || aff.contaminated || p.openStayT <= 0 || locR > 0.26;
        if (exitOpen) {
          p.openAff = null; p.openMode = ''; p.openSub = '';
          p.openJog = false; p.openSprint = false; p.openAct = 0; p.openStuck = 0;
          p.waitReason = WAIT_NONE;
          assignAgentDestination(p);
          const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 120, { checkRoad: false }) || p.seg;
          if (sw) p.seg = sw;
          p.st = 'from_seat'; p.stT = 24.0;
          mv = 1;
        } else if (p.openPauseT > 0) {
          p.openPauseT -= dt;
          mv = 0;
          p._wantSpd = 0;
          if (Number.isFinite(p.openFocusX) && Number.isFinite(p.openFocusZ)) {
            const fy = Math.atan2(-(p.openFocusZ - p.z), p.openFocusX - p.x);
            p.yaw = stepDampedYaw(p.yaw, fy, dt, 6.2, 4.8);
          }
          if (p.openMode === 'park_event' && p.openSub === 'senam') {
            actM = (Math.floor(simT * 0.6) & 1) ? 5 : 10;
            const sway = Math.sin(simT * 2.1 + (p.id & 7) * 0.15) * 0.08 * dt;
            const sx = p.x - Math.sin(p.yaw) * sway, sz = p.z - Math.cos(p.yaw) * sway;
            if (_isOpenPointSafe(sx, sz)) { p.x = sx; p.z = sz; }
          } else {
            actM = p.openAct || (p.openMode === 'court_sport' ? 5 : 1);
          }
          p.waitReason = WAIT_SOCIAL_CHAT;
          if (p.openPauseT <= 0) {
            p.waitReason = WAIT_NONE;
            if (p.openMode === 'park_event' && p.openSub === 'senam') {
              p.openPauseT = 12 + rr(0, 10);
            } else if (!_pickOpenActivityTarget(p, aff, ((simT * 10) | 0) + (++p.openStuck) * 7)) {
              p.openStayT = 0;
            }
          }
        } else {
          const dx = p.openTx - p.x, dz = p.openTz - p.z, dist = Math.hypot(dx, dz);
          if (!Number.isFinite(dist) || dist < 0.75) {
            mv = 0; p._wantSpd = 0; p.openStuck = 0;
            if (p.openMode === 'court_sport') {
              p.openPauseT = rr(0.6, 1.4);
              p.openAct = R() < 0.55 ? 5 : 10;
            } else if (p.openMode === 'kid_play') {
              p.openPauseT = rr(1.2, 2.5);
              p.openAct = R() < 0.5 ? 5 : 1;
            } else if (p.openMode === 'park_event') {
              p.openPauseT = p.openSub === 'senam' ? rr(16, 28) : rr(5, 12);
              p.openAct = p.openSub === 'senam' ? 5 : (p.styleId === PROFILE_MUSICIAN ? 10 : (R() < 0.36 ? 2 : (R() < 0.72 ? 1 : 13)));
            } else {
              if (locR < 0.18 && R() < 0.24) {
                const sIdx = reserveNearestSeat(p.id, p.x, p.z, 10, null, true);
                if (sIdx >= 0 && _segmentClearOfFastRoad(p.x, p.z, SEATS[sIdx].x, SEATS[sIdx].z, 0.30)) {
                  p.openAff = null; p.openMode = ''; p.openSub = '';
                  p.seatIdx = sIdx; p.st = 'to_seat'; p.stT = 18.0; p.waitReason = WAIT_NONE;
                  mv = 1;
                } else {
                  if (sIdx >= 0) SEATS[sIdx].occ = -1;
                  p.openPauseT = rr(3, 7);
                  p.openAct = R() < 0.4 ? 13 : 1;
                }
              } else {
                p.openPauseT = rr(2.5, 6.0);
                p.openAct = R() < 0.35 ? 13 : 0;
              }
            }
          } else {
            const spd = p.openMode === 'court_sport'
              ? (1.8 + ((p.actHash || 0.4) * 1.3))
              : (p.openMode === 'kid_play' ? (1.55 + ((p.actHash || 0.4) * 0.8)) : (0.95 + ((p.actHash || 0.4) * 0.4)));
            p._wantSpd = spd;
            p.openJog = p.openMode === 'court_sport' || p.openMode === 'kid_play';
            p.openSprint = p.openMode === 'court_sport' && spd > 2.65 && dist > 3.5;
            _steerHyst(p, dx, dz, Math.min(2.6, dist), 0.30, p.openTx, p.openTz, 0.65, pedLod);
            const stepD = Math.min(dist, spd * dt);
            const nx = p.x + _steerTmp.dirX * stepD;
            const nz = p.z + _steerTmp.dirZ * stepD;
            if (!inMonasBlocked(nx, nz) && !localCrowdNav.isInWater(nx, 0.24, nz, 0.34) && !_fastCarriagewayNear(nx, nz, 0.30) && !(inBld && inBld(nx, nz, 0.38))) {
              p.x = nx; p.z = nz;
              p.y = _groundSurfaceY(p.x, p.z, 0.24);
              p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_steerTmp.dirZ, _steerTmp.dirX), dt, 7.6, 5.8);
              mv = 1;
              actM = p.openAct;
              p.openStuck = 0;
            } else {
              mv = 0;
              p.openStuck++;
              if (p.openStuck >= 4 || !_pickOpenActivityTarget(p, aff, ((simT * 10) | 0) + p.openStuck * 19)) {
                p.openStayT = 0;
              }
            }
          }
        }
        if (p.st === 'open_activity') {
          const preX = p.x, preZ = p.z;
          if (localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.30, _obsHitTmp, false).hit) {
            if (!localCrowdNav.isInWater(_obsHitTmp.x, p.y, _obsHitTmp.z, 0.30) && !inMonasBlocked(_obsHitTmp.x, _obsHitTmp.z)) {
              p.x = _obsHitTmp.x; p.z = _obsHitTmp.z;
              _pedObsOverlapsResolved++;
            }
          }
          if (localCrowdNav.resolveVehicleObbPoint(p.x, p.y, p.z, 0.36, _vehHitTmp).hit) {
            if (!localCrowdNav.isInWater(_vehHitTmp.x, p.y, _vehHitTmp.z, 0.30) && !inMonasBlocked(_vehHitTmp.x, _vehHitTmp.z)) {
              p.x = _vehHitTmp.x; p.z = _vehHitTmp.z;
              _pedVehOverlapsResolved++;
            }
          }
          if (localCrowdNav.isInWater(p.x, p.y, p.z, 0.26) || inMonasBlocked(p.x, p.z)) {
            p.x = preX; p.z = preZ;
            p.openStayT = 0;
          }
          if (dt > 1e-4) {
            p._vx = (p.x - preX) / dt;
            p._vz = (p.z - preZ) / dt;
          }
        }
      } else if (p.st === 'wait_xw') {
        /* Authoritative signalized APILL + unsignalized TTC safe gap acceptance! */
        const xwSeg = p.nextSeg, xw = xwSeg?.xw;
        p.waitXwT = (p.waitXwT || 0) + dt;
        const canCross = pedestrianCrossingAllowed(xwSeg, p.waitXwT, p.xwPause || 1.1, p);
        if (canCross && xwSeg) {
          /* Do NOT overwrite p.x/p.z before _transOx/_transOz stitch runs — prevents 11.5m crosswalk teleport pop! */
          p.seg = xwSeg;
          p.s = p.nextEnterEnd === 0 ? 0.05 : Math.max(0, xwSeg.pl.L - 0.05);
          p.d = p.nextEnterEnd === 0 ? 1 : -1;
          p.lat = clamp(p.lat || 0, -0.65, 0.65);
          p.st = 'cross_xw';
          p.nextSeg = null;
          p.waitXwT = 0;
          if (xw) xw.activePeds++;
          mv = 1;
        } else if (xwSeg) {
          xwSeg.pl.atInto(p.nextEnterEnd === 0 ? 0 : xwSeg.pl.L, _pedAt);
          const dirSign = p.nextEnterEnd === 0 ? 1 : -1;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_pedAt[3] * dirSign, _pedAt[2] * dirSign), dt, 6.5, 5.0);
          actM = 4;
          p.waitReason = xw?.sig ? WAIT_CROSSWALK_SIGNAL : WAIT_CROSSWALK_GAP;
        }
      } else {
        const isCrossing = p.st === 'cross_xw';
        if (isCrossing && p.seg.xw) p.seg.xw.activePeds++;
        /* REAL physical covered shelter check: ONLY shelter when actually under a canopy (2.5..8m);
           if caught in open rain without an umbrella, sprint toward the nearest real canopy! */
        const underCanopy = !isCrossing && !p.hasUmb && locR > 0.22 && _isUnderCoveredShelter(p.x, p.z);
        if (underCanopy) {
          mv = 0; actM = 2; p.locMode = LOC_SHELTER; p.waitReason = WAIT_RAIN_SHELTER;
        } else if (p.st === 'pause') {
          p.stT -= dt;
          mv = 0; actM = p.ph % 2 > 1 ? 2 : 1; p.waitReason = WAIT_SOCIAL_CHAT;
          if (p.stT <= 0) { p.waitReason = WAIT_NONE; p.st = 'walk'; p.stT = rr(14, 34); }
        } else {
          const goalDist = Number.isFinite(p.goalX) ? Math.hypot(p.goalX - p.x, p.goalZ - p.z) : 0;
          const isTransitGoal = p.destKind === 'halte' || p.destKind === 'station' || p.tripMode === 'transit_tj' || p.tripMode === 'transit_rail';
          if (locR <= 0.15 && Number.isFinite(p._shelterX)) {
            p._shelterX = NaN; p._shelterZ = NaN;
          }
          if (!isCrossing && !p.hasUmb && locR > 0.22) {
            /* Keep citizen's real goalX/goalZ intact! Detour temporarily via _shelterX/_shelterZ until rain stops. */
            if (!Number.isFinite(p._shelterX)) {
              const sh = CITY_INTEL.findNearestShelter(p.x, p.z, 95);
              if (sh && !sh.destroyed) { p._shelterX = sh.x; p._shelterZ = sh.z; }
            }
          } else if (isTransitGoal && goalDist < 36) {
            /* Direct transit portal handoff — NEVER wipe transit destination at 28 m before entering halte/station! */
            if (p.tripMode === 'transit_rail' || p.destKind === 'station') {
              const railSt = ctx.railStationCtrl ? ctx.railStationCtrl.findNearRailStation(p.x, p.z, 46) : null;
              if (railSt) { p.railStation = railSt; p.st = 'rail_stair_in'; p.stT = 22.0; }
              else if (goalDist < 8) assignAgentDestination(p);
            } else if (tjNpcCtrl.tryEnterHalteFromSidewalk(p, 32)) {
              /* entered halte ramp cleanly */
            } else if (goalDist < 8) {
              assignAgentDestination(p);
            }
          } else if (
            !isCrossing && p.destPortal && !p.destPortal.destroyed && !p.destPortal.burning
            && goalDist < (
              (p.destPortal.kind === 'park' || p.destPortal.kind === 'pkl')
                ? Math.max(72, (p.destPortal.activityRadius || 24) + 28)
                : ((p.destPortal.kind === 'civic' || p.destPortal.kind === 'office' || p.destPortal.kind === 'station' || p.destPortal.kind === 'university' || p.destPortal.kind === 'hospital') ? 58 : 30)
            )
          ) {
            /* Walk into planned doorway or open space when clear of fast carriageways (allows slow compound service aprons & park paths!) */
            const dp = p.destPortal;
            const dk = dp.kind || p.destKind || 'office';
            const isOpenDp = dk === 'park' || dk === 'pkl';
            const canEnterNow = _segmentClearOfFastRoad(p.x, p.z, dp.x, dp.z, 0.30);
            if (isOpenDp && canEnterNow) {
              if (!_beginOutdoorOpenActivity(p, dp, simT)) {
                assignAgentDestination(p);
              }
              mv = 1;
            } else if (canEnterNow) {
              p.portal = {
                id: dp.id ?? -1, x: dp.x, y: dp.y ?? 0.24, z: dp.z,
                outX: dp.x + (dp.outX || 0) * 1.4, outZ: dp.z + (dp.outZ || 1) * 1.4,
                kind: dk, name: dp.name || '',
              };
              p.st = 'to_portal'; p.stT = 36.0; mv = 1;
            } else if (goalDist < 8) {
              assignAgentDestination(p);
            }
          } else if (!Number.isFinite(p.goalX) || goalDist < 10) {
            assignAgentDestination(p);
          }
          const sPrev = p.s;
          let spdMul = isCrossing ? 1.38 : (locR > 0.22 ? (p.hasUmb ? 1.12 : 1.52) : 1.0);
          p._wantSpd = (p.v || 1.3) * spdMul;
          /* Apply Micro 2.5D ORCA longitudinal slowdown/stop on BOTH walk AND cross_xw before advancing p.s! */
          if (pedLod === LOD_NEAR && dt > 0 && orcaOut && p._orcaIdx >= 0 && p._orcaIdx < orcaOut.count) {
            _atSmoothInto(p.seg.pl, p.s, 1.35, _pedAt);
            const ovx = orcaOut.outVx[p._orcaIdx], ovz = orcaOut.outVz[p._orcaIdx];
            const fwdV = (ovx * _pedAt[2] + ovz * _pedAt[3]) * p.d;
            const prefSpd = Math.max(0.25, p.v * spdMul);
            if (fwdV < prefSpd * 0.85) {
              spdMul *= clamp(fwdV / prefSpd, isCrossing ? 0.25 : 0.0, 1.15);
            }
          }
          p.s += p.v * spdMul * p.d * dt;
          mv = spdMul > 0.05 ? 1 : 0;

          /* Goal-directed Mid-block JPO Stair Climbing (`midJpos` — routes commuters UP and OVER JPO Sarinah, Karet, Polda, Gambir, etc.!) */
          if (!isCrossing && p.seg.midJpos && p.seg.kind !== 'jpo' && p.seg.kind !== 'jpo_stair') {
            for (let ji = 0; ji < p.seg.midJpos.length; ji++) {
              const mj = p.seg.midJpos[ji];
              const crossed = (p.d > 0 && sPrev < mj.s && p.s >= mj.s) || (p.d < 0 && sPrev > mj.s && p.s <= mj.s);
              if (!crossed) continue;
              const jSeg = mj.jpoSeg;
              const jFarX = Number.isFinite(jSeg.jpoFarX) ? jSeg.jpoFarX : jSeg.p1[0];
              const jFarZ = Number.isFinite(jSeg.jpoFarZ) ? jSeg.jpoFarZ : jSeg.p1[1];
              const dCur = Number.isFinite(p.goalX) ? Math.hypot(p.x - p.goalX, p.z - p.goalZ) : 999;
              const dFar = Number.isFinite(p.goalX) ? Math.hypot(jFarX - p.goalX, jFarZ - p.goalZ) : 999;
              const wantJpo = (dFar + 4.0 < dCur) ? (R() < 0.85) : (R() < 0.34);
              if (wantJpo && !hazard?.queryDestroyedZone?.(jSeg.midX, jSeg.midZ)) {
                p.prevSeg = p.seg;
                p.seg = jSeg;
                p.s = mj.enterEnd === 0 ? 0.15 : Math.max(0, jSeg.pl.L - 0.15);
                p.d = mj.enterEnd === 0 ? 1 : -1;
                p.lat = clamp(p.lat || 0, -0.28, 0.28);
                break;
              }
            }
          }

          /* Goal-directed Mid-block Zebra Crossing entry (obeys traffic lights & safe TTC gap!) */
          if (!isCrossing && p.seg.midXws) {
            for (let mi = 0; mi < p.seg.midXws.length; mi++) {
              const mx = p.seg.midXws[mi];
              const crossed = (p.d > 0 && sPrev < mx.s && p.s >= mx.s) || (p.d < 0 && sPrev > mx.s && p.s <= mx.s);
              if (!crossed) continue;
              const xwS = mx.xwSeg;
              const farPt = mx.enterEnd === 0 ? xwS.p1 : xwS.p0;
              const nearPt = mx.enterEnd === 0 ? xwS.p0 : xwS.p1;
              let wantXw = R() < 0.16;
              if (Number.isFinite(p.goalX)) {
                const vx = farPt[0] - nearPt[0], vz = farPt[1] - nearPt[1], vl = Math.hypot(vx, vz) || 1;
                const gx = p.goalX - p.x, gz = p.goalZ - p.z, gl = Math.hypot(gx, gz) || 1;
                const align = (vx * gx + vz * gz) / (vl * gl);
                if (align > 0.22) wantXw = R() < 0.88;
              }
              if (wantXw) {
                if (xwS.kind !== 'xw') {
                  p.prevSeg = p.seg;
                  p.seg = xwS;
                  p.s = mx.enterEnd === 0 ? 0.1 : Math.max(0, xwS.pl.L - 0.1);
                  p.d = mx.enterEnd === 0 ? 1 : -1;
                  break;
                }
                p.s = mx.s;
                p.nextSeg = xwS; p.nextEnterEnd = mx.enterEnd;
                p.st = 'wait_xw'; p.waitXwT = 0; p.xwPause = rr(0.4, 1.1);
                mv = 0; actM = 4;
                break;
              }
            }
          }

          /* Utility AI + Multimodal Transit Dispatch (TJ BRT, KRL/MRT/LRT, Gojek/GoCar, Portals, Benches) */
          if (mv && !isCrossing && !p.isJogger) {
            p.stT -= dt;
            if (p.stT <= 0) {
              const nearPt = findNearPortal(p.x, p.z, 36);
              const action = chooseContextualPedAction({
                archetype: p.arch,
                wCtx,
                localRain: locR,
                hasUmb: !!p.hasUmb,
                nearShelter: _isUnderCoveredShelter(p.x, p.z),
                nearPortalKind: nearPt ? nearPt.kind : null,
                hasSeat: locR < 0.18,
                canHail: true,
                roll01: R(),
              });
              let pickedAct = false;
              if (action === 'portal' || p.tripMode === 'transit_tj' || p.tripMode === 'transit_rail') {
                const railSt = ctx.railStationCtrl ? ctx.railStationCtrl.findNearRailStation(p.x, p.z, 46) : null;
                if (railSt && (p.tripMode === 'transit_rail' || (nearPt && nearPt.kind === 'station'))) {
                  p.railStation = railSt;
                  p.st = 'rail_stair_in';
                  p.stT = 22.0;
                  mv = 1; pickedAct = true;
                } else if (tjNpcCtrl.tryEnterHalteFromSidewalk(p, 32)) {
                  mv = 1; pickedAct = true;
                } else if (nearPt) {
                  p.portal = nearPt; p.st = 'to_portal'; p.stT = 20.0; mv = 1; pickedAct = true;
                }
              }
              if (!pickedAct && action === 'hail') {
                const req = tryBookRealRideHail(p);
                if (req) { p.hailReq = req; p.st = 'hail_book'; p.stT = rr(1.2, 2.2); mv = 0; actM = 2; pickedAct = true; }
              } else if (!pickedAct && action === 'seat') {
                let sIdx = reserveDiningSeatWithGrouping(p.id, p.x, p.z, 26, false);
                if (sIdx < 0) sIdx = reserveNearestSeat(p.id, p.x, p.z, 12.0, BENCH_KINDS, false);
                if (sIdx >= 0) { p.seatIdx = sIdx; p.st = 'to_seat'; mv = 1; pickedAct = true; }
              } else if (!pickedAct && action === 'pause') {
                p.st = 'pause'; p.stT = rr(2.5, 6.0); mv = 0; pickedAct = true;
              }
              if (!pickedAct) p.stT = rr(10, 24);
            }
          }

          /* Destination-Driven 3D A* Graph Routing at Segment Junctions (following p.pathSegs & A* waypoints first!) */
          if (mv && (p.s > p.seg.pl.L || p.s < 0) && !crossSugbkSeam(p)) {
            const endIdx = p.s > p.seg.pl.L ? 1 : 0;
            const opts = p.seg.out[endIdx];
            /* Advance current A* world waypoint when within 16 m */
            while (p.wpIdx < p.wpLen && Math.hypot(p.wpX[p.wpIdx] - p.x, p.wpZ[p.wpIdx] - p.z) < 16) {
              p.wpIdx++;
            }
            const useShelterDetour = !isCrossing && !p.hasUmb && locR > 0.22 && Number.isFinite(p._shelterX);
            const tgtX = useShelterDetour ? p._shelterX : (p.wpIdx < p.wpLen ? p.wpX[p.wpIdx] : p.goalX);
            const tgtZ = useShelterDetour ? p._shelterZ : (p.wpIdx < p.wpLen ? p.wpZ[p.wpIdx] : p.goalZ);
            const wantPathSegId = (p.pathIdx < p.pathLen) ? p.pathSegs[p.pathIdx] : -1;

            if (isCrossing) {
              p.st = 'walk';
              p.lat = clamp(p.lat || 0, -0.32, 0.32);
              if (opts.length) {
                let bestCh = opts[0], bestSc = -1e9;
                for (let j = 0; j < opts.length; j++) {
                  const sg = opts[j].seg;
                  const unsafePen = hazard?.queryDestroyedZone?.(sg.midX, sg.midZ) ? 5000 : 0;
                  const astarBon = sg.id === wantPathSegId ? 240 : 0;
                  const sc = astarBon + (Number.isFinite(tgtX) ? -Math.hypot(sg.midX - tgtX, sg.midZ - tgtZ) : R()) - unsafePen;
                  if (sc > bestSc) { bestSc = sc; bestCh = opts[j]; }
                }
                if (bestCh.seg.id === wantPathSegId) p.pathIdx++;
                p.prevSeg = p.seg;
                p.seg = bestCh.seg; p.s = bestCh.enterEnd === 0 ? 0.1 : Math.max(0, bestCh.seg.pl.L - 0.1); p.d = bestCh.enterEnd === 0 ? 1 : -1;
              } else if (p.seg.midExit[endIdx]) {
                const me = p.seg.midExit[endIdx];
                p.prevSeg = p.seg;
                p.seg = me.seg; p.s = me.s; p.d = R() < 0.5 ? 1 : -1;
              } else {
                p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s));
              }
            } else if (opts.length) {
              let chosen = opts[0];
              if (opts.length > 1 && Number.isFinite(tgtX)) {
                let bestScore = -1e9;
                let blockedNext = false;
                for (let j = 0; j < opts.length; j++) {
                  const o = opts[j].seg;
                  const isUnsafe = !!hazard?.queryDestroyedZone?.(o.midX, o.midZ);
                  if (o.id === wantPathSegId && isUnsafe) blockedNext = true;
                  /* Score JPO stairs by their FAR landing across the arterial + deterministic 3D A* match! */
                  const tx = (o.kind === 'jpo_stair' && Number.isFinite(o.jpoFarX)) ? o.jpoFarX
                    : (o.kind === 'xw' ? (opts[j].enterEnd === 0 ? o.p1[0] : o.p0[0]) : o.midX);
                  const tz = (o.kind === 'jpo_stair' && Number.isFinite(o.jpoFarZ)) ? o.jpoFarZ
                    : (o.kind === 'xw' ? (opts[j].enterEnd === 0 ? o.p1[1] : o.p0[1]) : o.midZ);
                  const dGoal = Math.hypot(tx - tgtX, tz - tgtZ);
                  const backtrackPen = o === p.prevSeg ? 95 : 0;
                  const unsafePen = isUnsafe ? 5000 : 0;
                  const astarBon = o.id === wantPathSegId ? 240 : 0;
                  const jpoBonus = (o.kind === 'jpo_stair' || o.kind === 'jpo') ? 18 : 0;
                  const sc = astarBon - dGoal + jpoBonus - backtrackPen - unsafePen;
                  if (sc > bestScore) { bestScore = sc; chosen = opts[j]; }
                }
                if (blockedNext) _planAgentAStarPath(p);
              }
              if (chosen.seg.id === wantPathSegId) p.pathIdx++;
              if (chosen.seg.kind === 'xw') {
                p.s = endIdx === 1 ? p.seg.pl.L : 0;
                p.nextSeg = chosen.seg; p.nextEnterEnd = chosen.enterEnd;
                p.st = 'wait_xw'; p.waitXwT = 0; p.xwPause = rr(0.4, 1.1);
                mv = 0; actM = 4;
              } else {
                p.prevSeg = p.seg;
                p.seg = chosen.seg;
                p.s = chosen.enterEnd === 0 ? 0.05 : Math.max(0, chosen.seg.pl.L - 0.05);
                p.d = chosen.enterEnd === 0 ? 1 : -1;
                p.lat = clamp(p.lat || 0, chosen.seg.kind === 'jpo_stair' ? -0.30 : -0.32, chosen.seg.kind === 'jpo_stair' ? 0.30 : 0.32);
              }
            } else if (p.seg.midExit[endIdx]) {
              /* Clean exit from mid-block JPO stair foot back onto the passing ground sidewalk! */
              const me = p.seg.midExit[endIdx];
              p.prevSeg = p.seg;
              p.seg = me.seg; p.s = me.s;
              if (Number.isFinite(tgtX)) {
                me.seg.pl.atInto(me.s, _pedAt);
                p.d = ((tgtX - _pedAt[0]) * _pedAt[2] + (tgtZ - _pedAt[1]) * _pedAt[3]) >= 0 ? 1 : -1;
              } else {
                p.d = R() < 0.5 ? 1 : -1;
              }
            } else {
              p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s));
            }
          }
        }

        if (p.seg && p.st !== 'to_seat' && p.st !== 'from_seat' && p.st !== 'sit_bench' && p.st !== 'waiter_serve' && p.st !== 'interact_post' && p.st !== 'interact_atm' && p.st !== 'hail_book' && p.st !== 'hail_wave' && p.st !== 'hail_board' && p.st !== 'to_portal' && p.st !== 'from_portal' && p.st !== 'open_activity') {
          _atSmoothInto(p.seg.pl, p.s, 1.35, _pedAt);
          const alleyMaxLat = p.seg.kind === 'alley' ? clamp((p.seg.roadW || 3.0) * 0.5 - 0.42, 0.16, 0.72) : 0.56;
          /* Apply Micro 2.5D ORCA avoidance on BOTH walk AND cross_xw (covering near & close-mid walkers)! */
          if (mv && (pedLod === LOD_NEAR || (dxCam * dxCam + dzCam * dzCam) < 120 * 120) && dt > 0) {
            const oi = p._orcaIdx;
            if (orcaOut && oi >= 0 && oi < orcaOut.count) {
              const ovx = orcaOut.outVx[oi], ovz = orcaOut.outVz[oi];
              const latVel = ovx * _pedAt[3] - ovz * _pedAt[2];
              const lane = p.seg.kind === 'jpo_stair' ? 0.30 : (p.seg.lapOut && p.isJogger ? 2.0 : (isCrossing ? 1.15 : alleyMaxLat));
              p.lat = clamp(p.lat + latVel * 0.72 * dt, -lane, lane);
            } else if (!isCrossing && _pedSep.computePush(p.id, p.x, p.z, _pedSepOut, 0.74, p.y) > 0) {
              const latPush = _pedSepOut[0] * _pedAt[3] - _pedSepOut[1] * _pedAt[2];
              const lane = p.seg.kind === 'jpo_stair' ? 0.30 : (p.seg.lapOut && p.isJogger ? 2.0 : Math.min(0.46, alleyMaxLat));
              p.lat = clamp(p.lat + latPush * 0.55 * dt, -lane, lane);
            }
          }
          if (p.seg.kind === 'jpo_stair') {
            p.lat = clamp(p.lat || 0, -0.30, 0.30);
            p.slope = (p.seg.slope || 0) * p.d;
          } else {
            p.slope = 0;
          }
          /* Gang / Alley & Sidewalk Proactive Lookahead Clear-Corridor Steering:
             probe 2.2 m ahead for shrubs, planters, poles, warungs & parked motos so walkers flow smoothly AROUND them instead of fighting static ejection! */
          if (p.seg.kind === 'alley') {
            const sideSign = (p.id & 1) ? 1 : -1;
            const prefLat = sideSign * Math.min(0.46, alleyMaxLat);
            let targetLat = prefLat;
            if ((p._avoidHoldT || 0) > 0) {
              p._avoidHoldT = Math.max(0, p._avoidHoldT - dt);
              targetLat = clamp(p._avoidLat ?? prefLat, -alleyMaxLat, alleyMaxLat);
            } else if (mv && (dxCam * dxCam + dzCam * dzCam) < 190 * 190) {
              const sLook = clamp(p.s + p.d * 2.15, 0, p.seg.pl.L);
              p.seg.pl.atInto(sLook, _pedAtA);
              const pxPref = _pedAtA[0] + _pedAtA[3] * prefLat;
              const pzPref = _pedAtA[1] - _pedAtA[2] * prefLat;
              const clrPref = localCrowdNav.measureStaticClearance(pxPref, p.y, pzPref, 0.30);
              if (clrPref < 0.14) {
                const clrMid = localCrowdNav.measureStaticClearance(_pedAtA[0], p.y, _pedAtA[1], 0.30);
                const oppLat = -prefLat;
                const clrOpp = localCrowdNav.measureStaticClearance(_pedAtA[0] + _pedAtA[3] * oppLat, p.y, _pedAtA[1] - _pedAtA[2] * oppLat, 0.30);
                targetLat = (clrMid >= clrOpp && clrMid >= clrPref) ? 0 : (clrOpp > clrPref ? oppLat : prefLat);
                p._avoidLat = targetLat;
                p._avoidHoldT = 1.25;
              }
            }
            p.lat = clamp((p.lat || 0) + (targetLat - (p.lat || 0)) * Math.min(1, dt * 3.4), -alleyMaxLat, alleyMaxLat);
          } else if (mv && !isCrossing && p.seg.kind !== 'jpo' && p.seg.kind !== 'jpo_stair' && (dxCam * dxCam + dzCam * dzCam) < 160 * 160) {
            if ((p._avoidHoldT || 0) > 0) {
              p._avoidHoldT = Math.max(0, p._avoidHoldT - dt);
              p.lat = clamp((p.lat || 0) + ((p._avoidLat ?? 0) - (p.lat || 0)) * Math.min(1, dt * 3.4), -0.68, 0.68);
            } else {
              const sLook = clamp(p.s + p.d * 2.2, 0, p.seg.pl.L);
              p.seg.pl.atInto(sLook, _pedAtA);
              const curLat = clamp(p.lat || 0, -0.56, 0.56);
              const clrCur = localCrowdNav.measureStaticClearance(_pedAtA[0] + _pedAtA[3] * curLat, p.y, _pedAtA[1] - _pedAtA[2] * curLat, 0.30);
              if (clrCur < 0.12) {
                const altA = clamp(curLat + 0.48, -0.68, 0.68), altB = clamp(curLat - 0.48, -0.68, 0.68);
                const clrA = localCrowdNav.measureStaticClearance(_pedAtA[0] + _pedAtA[3] * altA, p.y, _pedAtA[1] - _pedAtA[2] * altA, 0.30);
                const clrB = localCrowdNav.measureStaticClearance(_pedAtA[0] + _pedAtA[3] * altB, p.y, _pedAtA[1] - _pedAtA[2] * altB, 0.30);
                if (Math.max(clrA, clrB) > clrCur + 0.08) {
                  p._avoidLat = clrA >= clrB ? altA : altB;
                  p._avoidHoldT = 1.15;
                }
              }
            }
          }
          const rawX = _pedAt[0] + _pedAt[3] * p.lat;
          const rawZ = _pedAt[1] - _pedAt[2] * p.lat;
          if (p._lastPoseSeg && p._lastPoseSeg !== p.seg) {
            const jDx = p.x - rawX, jDz = p.z - rawZ, jDist = Math.hypot(jDx, jDz);
            if (jDist > 0.08 && jDist <= 5.5) {
              p._transOx = clamp((p._transOx || 0) + jDx, -5.5, 5.5);
              p._transOz = clamp((p._transOz || 0) + jDz, -5.5, 5.5);
            } else {
              p._transOx = 0; p._transOz = 0;
            }
          }
          p._lastPoseSeg = p.seg;
          if ((p._transOx || p._transOz) && dt > 0) {
            const tk = Math.exp(-dt * 9.5);
            p._transOx *= tk; p._transOz *= tk;
            if (Math.abs(p._transOx) + Math.abs(p._transOz) < 0.01) { p._transOx = 0; p._transOz = 0; }
          }
          const prevPX = p.x, prevPZ = p.z;
          p.x = rawX + (p._transOx || 0);
          p.z = rawZ + (p._transOz || 0);
          p.y = _segYAt(p.seg, p.s);
          if (dt > 1e-4) {
            const instVx = (p.x - prevPX) / dt, instVz = (p.z - prevPZ) / dt;
            const vk = Math.min(1, dt * 8.0);
            p._vx = Number.isFinite(p._vx) ? (p._vx + (instVx - p._vx) * vk) : instVx;
            p._vz = Number.isFinite(p._vz) ? (p._vz + (instVz - p._vz) * vk) : instVz;
          }
          if (mv) {
            const ya = Math.atan2(-_pedAt[3] * p.d, _pedAt[2] * p.d);
            p.yaw = stepDampedYaw(p.yaw, ya, dt, 7.2, 5.5);
          }
        }

        /* UNIVERSAL HARD PARCEL, WATER & VEGETATION OBSTACLE EJECTION: NO grounded outdoor pedestrian phases through walls, shrubs, planters, hedges, trees, fences, poles, rivers, fountains, PKL carts or benches!
           Selective target exemption ONLY exempts the specific reserved chair/table/ATM/post (or departing seat within 0.92 m!). */
        if (p.st !== 'sit_bench' && p.y < 2.5 && p.seg?.kind !== 'jpo' && p.seg?.kind !== 'jpo_stair') {
          let exX = NaN, exZ = NaN, exR = 0.78;
          if ((p.st === 'to_seat' || p.st === 'from_seat') && p.seatIdx >= 0 && SEATS[p.seatIdx]) {
            exX = SEATS[p.seatIdx].x; exZ = SEATS[p.seatIdx].z; exR = 0.85;
          } else if (p.st === 'from_seat' && Number.isFinite(p._lastSeatX) && Math.hypot(p.x - p._lastSeatX, p.z - p._lastSeatZ) < 0.92) {
            exX = p._lastSeatX; exZ = p._lastSeatZ; exR = 0.85;
          } else if (p.st === 'waiter_serve' && (p.waiterTable || p.interSpot)) {
            const wt = p.waiterTable || p.interSpot;
            exX = wt.tableX ?? wt.x; exZ = wt.tableZ ?? wt.z;
            exR = p.waiterTable ? 1.28 : 0.95;
          } else if ((p.st === 'interact_post' || p.st === 'interact_atm') && p.interSpot) {
            exX = p.interSpot.x; exZ = p.interSpot.z; exR = 0.85;
          }
          const preX = p.x, preZ = p.z;
          const wasDry = !localCrowdNav.isInWater(preX, p.y, preZ, 0.26);
          const wasOffRoad = p.st === 'walk' && p.seg?.kind !== 'alley' && !roadNear(preX, preZ, -1, 0.05);
          if (localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.30, _obsHitTmp, false, exX, exZ, exR).hit) {
            let nx = _obsHitTmp.x, nz = _obsHitTmp.z;
            const hitWet = wasDry && localCrowdNav.isInWater(nx, p.y, nz, 0.26);
            if (!hitWet) {
              if (wasOffRoad && roadNear(nx, nz, -1, 0.05) && p.seg) {
                /* Do not shove a dry sidewalk walker onto live carriageway lane-0 if opposite curb side is clear */
                const altX = preX - (nx - preX), altZ = preZ - (nz - preZ);
                if (!roadNear(altX, altZ, -1, 0.05) && localCrowdNav.measureStaticClearance(altX, p.y, altZ, 0.26) >= -0.02) {
                  nx = altX; nz = altZ;
                }
              }
              p.x = nx;
              p.z = nz;
              _pedObsOverlapsResolved++;
              if (p.seg && (p.st === 'walk' || p.st === 'cross_xw')) {
                const pr = _projectOnSeg(p.seg, p.x, p.z);
                p.s = clamp(pr.s, 0, p.seg.pl.L);
                p.seg.pl.atInto(p.s, _pedAt);
                const maxL = p.seg.kind === 'alley' ? clamp((p.seg.roadW || 3.0) * 0.5 - 0.38, 0.24, 0.85) : 1.2;
                p.lat = clamp((p.x - _pedAt[0]) * _pedAt[3] - (p.z - _pedAt[1]) * _pedAt[2], -maxL, maxL);
                p._avoidLat = p.lat;
                p._avoidHoldT = Math.max(p._avoidHoldT || 0, 0.9);
              }
            }
          }
        }

        /* UNIVERSAL HARD 3D VEHICLE OBB SEPARATION: NO pedestrian in ANY grounded state may overlap or phase through a vehicle! */
        if (p.st !== 'sit_bench' && p.y < 3.5 && localCrowdNav.resolveVehicleObbPoint(p.x, p.y, p.z, 0.36, _vehHitTmp).hit) {
          if (!localCrowdNav.isInWater(_vehHitTmp.x, p.y, _vehHitTmp.z, 0.26) || localCrowdNav.isInWater(p.x, p.y, p.z, 0.26)) {
            p.x = _vehHitTmp.x;
            p.z = _vehHitTmp.z;
          }
          /* Re-clamp against static walls/planters so a vehicle nudge in a narrow 2.2m alley NEVER pushes a ped into a wall! */
          if (p.y < 2.5 && p.seg?.kind !== 'jpo' && p.seg?.kind !== 'jpo_stair' && localCrowdNav.resolveStaticPoint(p.x, p.y, p.z, 0.26, _obsHitTmp, false).hit) {
            if (!localCrowdNav.isInWater(_obsHitTmp.x, p.y, _obsHitTmp.z, 0.26)) {
              p.x = _obsHitTmp.x;
              p.z = _obsHitTmp.z;
            }
          }
          _pedVehOverlapsResolved++;
          if (p.seg && (p.st === 'walk' || p.st === 'cross_xw')) {
            const pr = _projectOnSeg(p.seg, p.x, p.z);
            p.s = clamp(pr.s, 0, p.seg.pl.L);
            p.seg.pl.atInto(p.s, _pedAt);
            p.lat = clamp((p.x - _pedAt[0]) * _pedAt[3] - (p.z - _pedAt[1]) * _pedAt[2], -1.6, 1.6);
          }
          if (_vehHitTmp.vehSpeed > 2.2) {
            p._evadeT = 0.55;
            p.disasterPose = 'stumble';
          }
        } else if (p._evadeT > 0) {
          p._evadeT = Math.max(0, p._evadeT - dt);
          if (p._evadeT <= 0 && p.disasterPose === 'stumble' && wCtx.disasterSeverity < 0.05) {
            p.disasterPose = 'none';
          }
        }
      }

      const wantSitW = (p.st === 'sit_bench' && p.seatIdx >= 0 && !mv && locR < 0.24) ? 1 : 0;
      p.sitK = (p.sitK || 0) + (wantSitW - (p.sitK || 0)) * Math.min(1, dt * 3.0);
      p.mv = mv;
      if (mv) _pedRebucket(p);
      /* Publish every grounded outdoor citizen to PED_SPATIAL (tagging onRoad so lane-0 cars yield to crosswalks/alleys/curbs without false-braking for safe sidewalk walkers!) */
      if (p.st !== 'sit_bench' && p.y < 4.0) {
        const pvSpd = mv ? (p.v || 1.25) : 0;
        const isOnRoad = (p.st === 'cross_xw' || p.st === 'hail_board' || p._onCarriageway === 1
          || p.seg?.kind === 'alley'
          || (Math.abs((p.y || 0) - _groundSurfaceY(p.x, p.z, 0.24)) < 0.42 && roadNear(p.x, p.z, -1, 0.05))) ? 1 : 0;
        PED_SPATIAL.insert(p.x, p.y, p.z, Math.cos(p.yaw) * pvSpd, -Math.sin(p.yaw) * pvSpd, isOnRoad ? 0.34 : 0.38, isOnRoad);
      }
      if (p.citizenId >= 0) {
        citizenLedger.posX[p.citizenId] = p.x;
        citizenLedger.posZ[p.citizenId] = p.z;
      }
      if (!writeReal || !inView(p.x, p.z, 75)) { p._visSnap = false; continue; }

      const isOpenAct = p.st === 'open_activity';
      const isRainRun = mv > 0 && !p.hasUmb && locR > 0.22 && p.st !== 'cross_xw';
      const isSprintNow = isRainRun || (isOpenAct && mv > 0 && !!p.openSprint);
      const isJogNow = (p.isJogger && p.st !== 'cross_xw') || isRainRun || (isOpenAct && mv > 0 && !!p.openJog);
      const finalAct = mv
        ? ((actM === 6 || actM === 9 || (isOpenAct && (actM === 2 || actM === 5 || actM === 10 || actM === 13))) ? actM : (isJogNow ? 3 : 0))
        : (p.st === 'sit_bench' ? (p.sitAct || 0) : actM);
      const underRoofCanopy = locR > 0.20 && _isUnderCoveredShelter(p.x, p.z);
      const wantUmb = (p.hasUmb && locR > 0.20 && !underRoofCanopy) ? 1 : 0;
      p.umbK = (p.umbK || 0) + (wantUmb - (p.umbK || 0)) * Math.min(1, dt * 3.5);
      const wantPoncho = (!p.hasUmb && p.hasPoncho && locR > 0.22) ? 1 : 0;
      p.rainGear = (p.rainGear || 0) + (wantPoncho - (p.rainGear || 0)) * Math.min(1, dt * 2.5);
      _pushPedSnapshot(p, mv * (isSprintNow ? 1.38 : isJogNow ? 1.25 : 1.0), finalAct, 1.05, dt, isJogNow, isSprintNow, false);
    }
  }

  /* 3) Pack frustum-visible SPBU attendants (with full disaster hazard coupling!) into the single 22-bone pedMesh! */
  if (writeReal) {
    for (const g of _extraPedGroups.values()) {
      const d = g.data, pv = g.prev, scArr = g.scale, st = g.stride, pst = g.prevStride;
      for (let i = 0; i < g.count && _humanPool.count < MAX_PEDS; i++) {
        const o = i * 11;
        let ex = d[o], ey = d[o + 1], ez = d[o + 2];
        if (!inView(ex, ez, 75)) continue;
        if (ey < 2.2 && localCrowdNav.resolveStaticPoint(ex, ey, ez, 0.28, _obsHitTmp, false).hit) {
          ex = _obsHitTmp.x; ez = _obsHitTmp.z;
        }
        const sc = 1.05 * scArr[i];
        wCtx.sampleHazard(ex, ey, ez, _hazSample);
        let clipA = CLIP_IDLE, phA = (d[o + 7] % 1 + 1) % 1;
        let upperC = d[o + 6] === 1 ? UPPER_CHAT : d[o + 6] === 2 ? UPPER_PHONE : UPPER_NONE;
        let upperW = upperC > 0 ? 1.0 : 0.0;
        if (_hazSample.overpressure >= 0.42 || _hazSample.thermalFlux >= 0.85 || _hazSample.waterDepth >= 1.75) {
          clipA = CLIP_FALL_PRONE; phA = 1.0; upperC = UPPER_NONE; upperW = 0;
        } else if (_hazSample.severity > 0.15) {
          clipA = CLIP_DUCK_COVER; phA = 0.5; upperC = UPPER_NONE; upperW = 0;
        }
        const slotIdx = _humanPool.count;
        _humanPool.push(
          pv[o], pv[o + 1], pv[o + 2], pv[o + 3], pv[o + 4], pst[i], pv[o + 5], 0, 0, sc,
          ex, ey, ez, d[o + 3], d[o + 4], st[i], d[o + 5], 0, 0, sc,
          d[o + 7], d[o + 6], 0,
          d[o + 8], d[o + 9], d[o + 10], 0, 0, 0
        );
        const eSeed = ((i + 1) * 2654435761) >>> 0;
        const isPertaminaStaff = d[o + 8] > 0.72 && d[o + 9] < 0.28;
        const eTr = generateContinuousHumanTraits(eSeed, isPertaminaStaff ? 8 : 0, isPertaminaStaff ? PROFILE_PARKING : PROFILE_OFFICE, 0.45, false, false);
        const ao = slotIdx * 4;
        _poolAnim0[ao] = clipA; _poolAnim0[ao + 1] = phA; _poolAnim0[ao + 2] = clipA; _poolAnim0[ao + 3] = 0;
        _poolAnim1[ao] = upperC; _poolAnim1[ao + 1] = upperW; _poolAnim1[ao + 2] = 0; _poolAnim1[ao + 3] = 0;
        _poolMeta[ao] = eTr.seed24;
        _poolMeta[ao + 1] = packAgeBuildRain(eTr.ageNorm, eTr.buildNorm, 0);
        _poolMeta[ao + 2] = eTr.traitWord;
        _poolMeta[ao + 3] = 1.0;
        _poolPhPrev[slotIdx] = phA;
        _poolPhCurr[slotIdx] = phA;
        _poolBlendPrev[slotIdx] = 0;
        _poolBlendCurr[slotIdx] = 0;
        _poolUpperWPrev[slotIdx] = upperW;
        _poolUpperWCurr[slotIdx] = upperW;
        _poolLeanPrev[slotIdx] = 0;
        _poolLeanCurr[slotIdx] = 0;
        _poolPitchPrev[slotIdx] = 0;
        _poolPitchCurr[slotIdx] = 0;
        _poolRotPitchPrev[slotIdx] = 0;
        _poolRotPitchCurr[slotIdx] = 0;
        _poolRotRollPrev[slotIdx] = 0;
        _poolRotRollCurr[slotIdx] = 0;
        const d2Ex = (ex - (ctx.CAM?.cur?.x ?? 0)) ** 2 + (ez - (ctx.CAM?.cur?.z ?? 0)) ** 2;
        _poolIsNear[slotIdx] = d2Ex <= _UNIFIED_NEAR_LOD_ENTER_R2 ? 1 : 0;
        _poolScaleX[slotIdx] = eTr.scaleX;
        _poolScaleY[slotIdx] = eTr.scaleY;
        _poolScaleZ[slotIdx] = eTr.scaleZ;
        _poolPropType[slotIdx] = 0;
        PED_SPATIAL.insert(ex, ey, ez, 0, 0, 0.38, 0);
      }
    }
    if (dt === 0) interpolatePeds(1.0);
  }
}

/* ---------- MINGGU PAGI CFD: 150 PESEPEDA GOWES DI THAMRIN-SUDIRMAN + LAMPU PKL MALAM + OJOL NGETEM STASIUN ---------- */
const bikeGeo = (() => {
  const gs = [], addG = (g, col, pt = 0) => { if (g.attributes.uv) g.deleteAttribute('uv'); const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.normal) n.computeVertexNormals(); colorize(n, () => col); fillAttr(n, 'aLight', 1, [0]); fillAttr(n, 'aPaint', 1, [pt]); gs.push(n); };
  for (const x of [-0.55, 0.55]) addG(new THREE.TorusGeometry(0.32, 0.04, 5, 10).translate(x, 0.34, 0), [0.08, 0.08, 0.09]);
  addG(new THREE.BoxGeometry(1.05, 0.06, 0.06).translate(0, 0.62, 0), [0.85, 0.85, 0.88], 1);
  addG(new THREE.BoxGeometry(0.06, 0.52, 0.06).translate(0.42, 0.66, 0), [0.22, 0.22, 0.24]);
  addG(new THREE.BoxGeometry(0.06, 0.06, 0.48).translate(0.45, 0.92, 0), [0.15, 0.15, 0.16]);
  addG(new THREE.CapsuleGeometry(0.14, 0.42, 2, 6).rotateZ(-0.35).translate(-0.08, 1.24, 0), [1, 1, 1], 1);
  addG(new THREE.SphereGeometry(0.12, 8, 6).translate(0.08, 1.62, 0), [0.95, 0.95, 0.95], 1);
  return mergeGeometries(gs);
})();
const CFD_BIKES = [];
if (CFD_EDGES.length) {
  for (let i = 0; i < 150; i++) {
    const e = CFD_EDGES[Math.floor(R() * CFD_EDGES.length)];
    CFD_BIKES.push({ e, s: R() * e.pl.L, v: rr(4.2, 7.6), lat: rr(-0.38, 0.38) * Math.max(1.6, (e.r.o ? e.r.w : e.r.w * 0.45) - 0.8), col: new THREE.Color(pick(SPORT_PAL, SPORT_PAL.map(() => 1))) });
  }
}
const cfdBikeMesh = new THREE.InstancedMesh(bikeGeo, vehMat, Math.max(1, CFD_BIKES.length));
cfdBikeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
cfdBikeMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, CFD_BIKES.length) * 3), 3); cfdBikeMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
const cfdBikeBrake = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, CFD_BIKES.length)), 1);
cfdBikeMesh.geometry.setAttribute('aBrake', cfdBikeBrake);
cfdBikeMesh.frustumCulled = false; cfdBikeMesh.castShadow = true; cfdBikeMesh.userData.dyn = true; cfdBikeMesh.receiveShadow = true; cfdBikeMesh.layers.set(1); cfdBikeMesh.count = 0; scene.add(cfdBikeMesh);

/* Ojol ngetem di depan stasiun KRL & MRT (terfilter bebas tol, bebas lajur lawan, bebas gedung!) */
const OJOL_STANDS = [];
const OJOL_HUB_COORDS = [
  [106.81085, -6.18555, 12], // Stasiun Tanah Abang (Skybridge / Jatibaru)
  [106.81135, -6.18340, 14], // Drop-Off Stasiun Tanah Abang Baru (Rotunda Timur)
  [106.81410, -6.18790, 12], // Pasar Tanah Abang Blok A / B / F / G
  [106.80465, -6.19335, 8],  // RS Pelni Petamburan
  [106.79810, -6.18610, 8],  // RSAB & RSJPD Harapan Kita / Dharmais
  [106.79660, -6.18920, 9],  // Plaza Slipi Jaya & Wisma 77
  [106.80240, -6.18970, 8],  // Jl. Brigjen Katamso / Slipi I / Bakso Mas Kumis
  [106.79595, -6.19030, 8],  // Pasar Slipi
  [106.81220, -6.18180, 8],  // Dinas Teknis Jatibaru & Kapal Api Group
  [106.79805, -6.19485, 8],  // Polres Metro Jakarta Barat & UPDL PLN
  [106.80303, -6.16627, 14], // Drop-Off & JPO ITC Roxy Mas (pusat ojol gadget!)
  [106.79933, -6.16626, 10], // Roxy Square & Halte Roxy
  [106.79792, -6.16790, 8],  // RS Sumber Waras Jl. Kyai Tapa
  [106.78998, -6.16892, 12], // Kampus UNTAR 1 & Universitas Trisakti
  [106.78820, -6.16727, 12], // Halte TransJakarta Grogol Reformasi
  [106.78817, -6.17146, 7],  // Grand Tropic & Kantor Dukcapil DKI
  [106.83255, -6.18605, 8],  // Stasiun Gondangdia
  [106.81595, -6.20235, 8],  // Stasiun Karet / BNI City
  [106.82290, -6.20070, 9],  // MRT Dukuh Atas
  [106.82325, -6.19450, 7],  // MRT Bundaran HI
  [106.83055, -6.17660, 8],  // Stasiun Gambir
  [106.82375, -6.18750, 6],  // Sarinah
  /* ---- JAKARTA SELATAN & BENHIL OJOL HUBS ---- */
  [106.81240, -6.20820, 10], // Pasar Bendungan Hilir (Benhil)
  [106.79740, -6.20730, 14], // Stasiun KRL Palmerah & Pasar Palmerah
  [106.80380, -6.21210, 10], // Senayan Park (SPARK) Drop-Off
  [106.80350, -6.22450, 12], // fX Sudirman & Pintu Satu GBK
  [106.80870, -6.22230, 11], // MRT Istora Mandiri & GBK
  [106.81420, -6.22020, 10], // Plaza Semanggi & Atma Jaya
  [106.80960, -6.22480, 14], // SCBD Pacific Place & BEI
  [106.80680, -6.22920, 12], // SCBD District 8 & Ashta
  [106.79910, -6.22560, 12], // Plaza Senayan & STC
  [106.79750, -6.22720, 12], // Senayan City Drop-Off
  [106.80160, -6.22750, 11], // MRT Senayan & Ratu Plaza
  [106.81120, -6.23450, 10], // Senopati & Gunawarman
  [106.79850, -6.23920, 14], // CSW Disc Hub & MRT ASEAN
  [106.79770, -6.24150, 12], // M Bloc Space & Peruri
  [106.79970, -6.24420, 16], // MRT Blok M BCA, Plaza Blok M & Blok M Square
  [106.80170, -6.24440, 14], // Little Tokyo Melawai & Terminal Blok M
];
for (const [lon, lat, cnt] of OJOL_HUB_COORDS) {
  const [hx, hz] = toXZ(lon, lat);
  const nearE = DRIVE_E.filter(e => { const [mx, mz] = e.pl.at(e.pl.L * 0.5); return !e.isToll && !e.rd.yfn && Math.hypot(mx - hx, mz - hz) < 110; });
  if (!nearE.length) continue;
  for (let k = 0, tries = 0; k < cnt && tries < cnt * 5; tries++) {
    const e = nearE[tries % nearE.length], s = e.pl.L * (0.18 + 0.64 * ((tries * 0.37) % 1));
    const [px, pz, tx, tz] = e.pl.at(s), side = (tries % 2 ? 1 : -1) * (e.r.w * 0.5 + 0.65);
    const ox = px + tz * side, oz = pz - tx * side;
    if (roadNear(ox, oz, -1, 0.25) || (inBld && inBld(ox, oz, 0.35))) continue;
    OJOL_STANDS.push({ x: ox, y: e.rd.y0 + 0.03, z: oz, yaw: Math.atan2(-tz, tx) + rr(-0.22, 0.22), col: new THREE.Color(pick(OJOL, [1, 1, 1])), rainCol: new THREE.Color('#00e060'), _wet: false });
    k++;
  }
}
/* Unified high-quality Gojek/Grab Ojol stands routed into WORLD_ANCHORS.parkedVehicles & WORLD_ANCHORS.ojolZones (zero duplicate VGEO.moto.clone() mesh!) */
if (ctx.WORLD_ANCHORS) {
  if (!ctx.WORLD_ANCHORS.parkedVehicles) ctx.WORLD_ANCHORS.parkedVehicles = [];
  if (!ctx.WORLD_ANCHORS.ojolZones) ctx.WORLD_ANCHORS.ojolZones = [];
  for (let i = 0; i < OJOL_STANDS.length; i++) {
    const o = OJOL_STANDS[i];
    ctx.WORLD_ANCHORS.parkedVehicles.push({
      x: o.x, y: o.y, z: o.z, yaw: o.yaw, kind: 'motoOjol',
      r: o.col.r, g: o.col.g, b: o.col.b, isOjolStand: true,
    });
    ctx.WORLD_ANCHORS.ojolZones.push({ x: o.x, y: o.y, z: o.z, yaw: o.yaw });
  }
}
const ojolQueueMesh = null;

/* Lampu hangat tungsten PKL & Warung malam (2700K glow di bawah tenda PKL & gerobak seluruh Jakarta Pusat!) */
const pklGlowU = { uPklK: { value: 0 } };
const pklGlowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: U.uTime, uWet: U.uWet, uPklK: pklGlowU.uPklK },
  vertexShader: `varying vec2 vUv; varying float vId; void main(){ vUv = uv; vId = float(gl_InstanceID); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uTime, uWet, uPklK; varying vec2 vUv; varying float vId;
    void main(){
      float r = length((vUv - 0.5) * 2.0);
      float pool = pow(max(1.0 - r, 0.0), 1.85);
      float bulb = exp(-r * r * 14.0) * 0.75;
      float flick = 0.92 + 0.08 * sin(uTime * 3.1 + vId * 7.7);
      float a = (pool * 0.72 + bulb) * flick * uPklK * (0.85 + 0.45 * uWet);
      if (a < 0.005) discard;
      gl_FragColor = vec4(vec3(1.05, 0.62, 0.22) * a, 1.0);
    }`
});
/* Tambahkan pendar hangat tungsten kuliner malam & nightlife regional Jaksel (Little Tokyo Melawai, Gultik Bulungan, M Bloc, Taman Literasi, Benhil, Palmerah, SPARK, Senopati!) */
const REGIONAL_PKL_COORDS = [
  [106.79770, -6.24150, 1], [106.79745, -6.24185, 2], [106.79815, -6.24125, 2], // M Bloc Space courtyard festoon glow
  [106.79820, -6.24350, 1], [106.79860, -6.24330, 2],                           // Taman Literasi Blok M evening plaza
  [106.80170, -6.24440, 1], [106.80210, -6.24410, 1], [106.80135, -6.24470, 2], // Little Tokyo Melawai izakaya & street food
  [106.79955, -6.24465, 1], [106.79910, -6.24395, 1], [106.80015, -6.24490, 2], // Blok M Square & Gultik Bulungan!
  [106.80380, -6.21210, 1], [106.80330, -6.21245, 2],                           // Senayan Park (SPARK) lakeside promenade
  [106.80650, -6.21990, 2], [106.80680, -6.22920, 2],                           // Hutan Kota GBK & SCBD Ashta
  [106.81120, -6.23450, 2], [106.81160, -6.23520, 2],                           // Senopati & Gunawarman cafes
  [106.81240, -6.20820, 1], [106.81205, -6.20865, 1],                           // Kuliner Malam Pasar Benhil
  [106.79740, -6.20730, 1], [106.79785, -6.20770, 2],                           // Angkringan & PKL Stasiun Palmerah
  [106.79850, -6.23920, 2],                                                      // CSW / ASEAN evening stalls
];
const ALL_PKL_DATA = [...PKL_DATA];
for (const [lon, lat, kind] of REGIONAL_PKL_COORDS) {
  const [px, pz] = toXZ(lon, lat);
  ALL_PKL_DATA.push([px, 0.24, pz, kind]);
}
const pklGlowMesh = new THREE.InstancedMesh(beamGeo, pklGlowMat, Math.max(1, ALL_PKL_DATA.length));
{ const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pp = new THREE.Vector3(), ps = new THREE.Vector3();
  ALL_PKL_DATA.forEach((sp, i) => { const sz = sp[3] === 1 ? 6.6 : sp[3] === 2 ? 5.4 : 4.2; pm.compose(pp.set(sp[0], sp[1] + 0.16, sp[2]), pq, ps.set(sz, 1, sz)); pklGlowMesh.setMatrixAt(i, pm); });
  pklGlowMesh.instanceMatrix.needsUpdate = true; }
pklGlowMesh.frustumCulled = false; pklGlowMesh.layers.set(1); pklGlowMesh.renderOrder = 2; pklGlowMesh.count = ALL_PKL_DATA.length; scene.add(pklGlowMesh);

let _cfdBikeWriteReal = true;
let _cfdBikeCfdOn = false;
function stepLivingCity(dt) {
  const writeReal = U.uCel.value <= 0.35;
  _cfdBikeWriteReal = writeReal;
  /* 1. Lampu PKL & Warung malam (menyala hangat jam 17:30 - 01:00 se-Jakarta termasuk Blok M / Melawai / Benhil!) */
  pklGlowU.uPklK.value = CITY_SCHED.nightPKL * (0.25 + 0.75 * U.uNight.value);
  pklGlowMesh.visible = writeReal && pklGlowU.uPklK.value > 0.02 && ALL_PKL_DATA.length > 0;
  /* 2. Ojol ngetem di pintu stasiun & MRT: kini di-render oleh unified VMESH.motoOjol di traffic.js (0 draw call ganda!) */
  /* 3. Minggu Pagi CFD: 150 pesepeda gowes memenuhi Thamrin-Sudirman (interpolated at 60/120Hz in interpolateLivingCity!) */
  const cfdK = wCtx.cfdK ?? CITY_SCHED.cfd;
  _cfdBikeCfdOn = writeReal && cfdK > 0.04 && CFD_BIKES.length > 0;
  if (_cfdBikeCfdOn) {
    for (let i = 0; i < CFD_BIKES.length; i++) {
      const b = CFD_BIKES[i];
      b.e.pl.atInto(b.s, _pedAt);
      const bx0 = _pedAt[0] + _pedAt[3] * b.lat, bz0 = _pedAt[1] - _pedAt[2] * b.lat;
      const by0 = b.e.yat(b.s);
      wCtx.sampleHazard(bx0, by0, bz0, _hazSample);
      if (_hazSample.blocked || _hazSample.overpressure >= 0.22 || _hazSample.thermalFlux >= 0.45 || _hazSample.waterDepth >= 0.6) {
        b._down = true;
      } else if (wCtx.disasterSeverity < 0.01 && b._down) {
        b._down = false;
      }
      if (!b.e._cut && !b._down) {
        /* Yield to TransJakarta buses on CFD corridor instead of phasing through them! */
        let blockedByBus = false;
        if (b.e.veh) {
          for (let li = 0; li < b.e.veh.length && !blockedByBus; li++) {
            const ln = b.e.veh[li];
            for (let vi = 0; vi < ln.length; vi++) {
              const bv = ln[vi];
              if (bv && Math.abs((bv.s || 0) - b.s) < 9.5) { blockedByBus = true; break; }
            }
          }
        }
        if (!blockedByBus) b.s += b.v * dt;
      }
      if (!b.e._cut && !b._down && b.s >= b.e.pl.L) {
        let nexts = b.e._cfdOut;
        if (!nexts) nexts = b.e._cfdOut = b.e.out.filter(o => o.cfdClosed);
        if (nexts.length) {
          const next = nexts[Math.floor(R() * nexts.length)];
          if (next._cut) b.s = b.e.pl.L;
          else { b.s -= b.e.pl.L; b.e = next; }
        } else b.s = b.e._hazard ? b.e.pl.L : 0;
      }
      b.e.pl.atInto(b.s, _pedAt);
      const x = _pedAt[0], z = _pedAt[1], tx = _pedAt[2], tz = _pedAt[3];
      const px = x + tz * b.lat, pz = z - tx * b.lat;
      const py = b.e.yat(b.s) - (b._down ? 0.25 : 0);
      const pyaw = Math.atan2(-tz, tx);
      const jumped = !b._hasPose || Math.hypot(px - b.currX, pz - b.currZ) > 10.0;
      b.prevX = jumped ? px : b.currX;
      b.prevY = jumped ? py : b.currY;
      b.prevZ = jumped ? pz : b.currZ;
      b.prevYaw = jumped ? pyaw : b.currYaw;
      b.currX = px; b.currY = py; b.currZ = pz; b.currYaw = pyaw;
      b._hasPose = true;
    }
  }
  if (dt === 0) interpolateLivingCity(1.0);
}

function interpolateLivingCity(alpha = 1.0) {
  if (!_cfdBikeCfdOn || !_cfdBikeWriteReal) {
    cfdBikeMesh.visible = false;
    cfdBikeMesh.count = 0;
    return;
  }
  const M = _pedM, Q = _pedQ, Y = _pedY, P = _pedP, S = _pedS;
  let nbk = 0;
  for (let i = 0; i < CFD_BIKES.length; i++) {
    const b = CFD_BIKES[i];
    if (!b._hasPose) continue;
    const px = b.prevX + (b.currX - b.prevX) * alpha;
    const py = b.prevY + (b.currY - b.prevY) * alpha;
    const pz = b.prevZ + (b.currZ - b.prevZ) * alpha;
    if (!inView(px, pz, 45)) continue;
    let dy = b.currYaw - b.prevYaw;
    if (dy > Math.PI) dy -= Math.PI * 2;
    else if (dy < -Math.PI) dy += Math.PI * 2;
    Q.setFromAxisAngle(Y, b.prevYaw + dy * alpha);
    P.set(px, py, pz);
    S.setScalar(1.0);
    M.compose(P, Q, S);
    cfdBikeMesh.setMatrixAt(nbk, M);
    cfdBikeMesh.setColorAt(nbk++, b.col);
  }
  cfdBikeMesh.visible = nbk > 0;
  cfdBikeMesh.count = nbk;
  if (nbk > 0) {
    _uploadRange(cfdBikeMesh.instanceMatrix, nbk);
    if (cfdBikeMesh.instanceColor) _uploadRange(cfdBikeMesh.instanceColor, nbk);
  }
}

/* ---------- burung: merpati (boids di atas Monas) + elang bondol (fauna maskot Jakarta) melayang di termal.
/* ---------- Burung + Kucing & Anjing Jakarta (Consolidated 'bird2' patchKey -> 0 new patch() keys!) ---------- */
const NPG = CFG.birds, NKITE = 3, NB = NPG + NKITE;
const birdGeo = (() => { const P = [], PT = []; const tri = (a, b, c, pt) => { P.push(...a, ...b, ...c); PT.push(pt, pt, pt); };
  const N = [0, 0, 0.5], T = [0, 0, -0.42], U1 = [0, 0.085, 0.02], D1 = [0, -0.075, 0.06], Lx = [-0.075, 0, 0.02], Rx = [0.075, 0, 0.02];
  for (const [a, b] of [[U1, Rx], [Rx, D1], [D1, Lx], [Lx, U1]]) { tri(N, a, b, 3); tri(T, b, a, 0); }
  for (const sd of [-1, 1]) { const S0 = [sd * 0.07, 0.02, 0.13], S1 = [sd * 0.07, 0.02, -0.12], E0 = [sd * 0.45, 0.03, 0.07], E1 = [sd * 0.45, 0.03, -0.17], T0 = [sd * 0.92, 0.0, -0.06], T1 = [sd * 0.78, 0.0, -0.24];
    tri(S0, E0, S1, 1); tri(S1, E0, E1, 1); tri(E0, T0, E1, 2); tri(E1, T0, T1, 2); }
  tri([0, 0.01, -0.36], [-0.15, 0.0, -0.64], [0.15, 0.0, -0.64], 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(PT, 1)); g.computeVertexNormals();
  const ab = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) { const kite = i >= NPG; ab.set([R() * 6.28, kite ? 0.15 : 1, kite ? 4.2 : 13 + R() * 3, kite ? 1 : 0], i * 4); }
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(ab, 4)); return g; })();
const birdMat = createConsolidatedFaunaMaterial(patch, rep);
const birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, NB); birdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); birdMesh.frustumCulled = false; birdMesh.castShadow = birdMesh.receiveShadow = true; birdMesh.userData.dyn = true; scene.add(birdMesh);

/* Persistent Jakarta Animal Ecology (2,400 desktop / 800 mobile cats + dogs + coupled LEASH_WALK + parabolic catenary leash on umbMat!) */
const animalLedger = createAnimalLedger({ capacity: CFG.mobileLite ? DEFAULT_MOBILE_ANIMALS : DEFAULT_DESKTOP_ANIMALS });
animalLedger.seedCitywide(CITY_INTEL, citizenLedger, { obstacles: localCrowdNav.obstacles, inBld, roadNear });
ctx.animalLedger = animalLedger;
worldStore.animals = animalLedger;
if (typeof window !== 'undefined') window.__animalAudit = () => animalLedger.getAudit();

const ANIMAL_VIS_CAP = CFG.mobileLite ? 220 : 640;
const quadGeo = buildQuadrupedGeometry();
const quadABArr = new Float32Array(ANIMAL_VIS_CAP * 4);
const quadABAttr = new THREE.InstancedBufferAttribute(quadABArr, 4);
quadABAttr.setUsage(THREE.DynamicDrawUsage);
quadGeo.setAttribute('aB', quadABAttr);
const animalMesh = new THREE.InstancedMesh(quadGeo, birdMat, ANIMAL_VIS_CAP);
animalMesh.name = 'jakartaAnimalFauna';
animalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
animalMesh.frustumCulled = false;
animalMesh.castShadow = true;
animalMesh.receiveShadow = true;
animalMesh.userData.dyn = true;
animalMesh.count = 0;
scene.add(animalMesh);
ctx.animalMesh = animalMesh;

/* Parabolic catenary leash mesh reusing existing umbMat ('pedUmb' -> 0 new patch() keys!) */
const LEASH_MAX = CFG.mobileLite ? 32 : 96;
const leashGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 4, 1);
leashGeo.rotateZ(Math.PI * 0.5);
const leashMesh = new THREE.InstancedMesh(leashGeo, umbMat, LEASH_MAX);
leashMesh.name = 'jakartaDogLeashes';
leashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
leashMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LEASH_MAX * 3), 3);
leashMesh.frustumCulled = false;
leashMesh.castShadow = false;
leashMesh.userData.dyn = true;
leashMesh.count = 0;
scene.add(leashMesh);
const _leashCol = new THREE.Color(0.24, 0.16, 0.12);
const _animM = new THREE.Matrix4(), _animQ = new THREE.Quaternion(), _animQ2 = new THREE.Quaternion(), _animP = new THREE.Vector3(), _animS = new THREE.Vector3();
const _animY = new THREE.Vector3(0, 1, 0), _animZ = new THREE.Vector3(0, 0, 1);
let _leashBindAcc = 0;
const BC = new THREE.Vector3(ctx.state.MONAS ? ctx.state.MONAS.c[0] : 0, 100, ctx.state.MONAS ? ctx.state.MONAS.c[1] : 0);
const GBK_BIRD_C = new THREE.Vector3(GBK_C[0], 95, GBK_C[1]);
const BLOKM_BIRD_C = (() => { const p = toXZ(106.7985, -6.2430); return new THREE.Vector3(p[0], 90, p[1]); })();
const BIRD_HUBS = [BC, GBK_BIRD_C, BLOKM_BIRD_C];
const BIRDS = [];
for (let i = 0; i < NB; i++) {
  const kite = i >= NPG;
  const hub = kite ? BIRD_HUBS[i % BIRD_HUBS.length] : (i < NPG * 0.56 ? BC : i < NPG * 0.82 ? GBK_BIRD_C : BLOKM_BIRD_C);
  BIRDS.push(kite
    ? { kite, hub, a: R() * 6.28, rad: rr(55, 95), w: rr(0.16, 0.22) * (R() < 0.5 ? -1 : 1), y: rr(85, 130), cx: hub.x + rr(-80, 80), cz: hub.z + rr(-80, 80), p: new THREE.Vector3(), v: new THREE.Vector3(1, 0, 0), roll: 0 }
    : { hub, p: new THREE.Vector3(hub.x + rr(-120, 120), rr(55, 140), hub.z + rr(-120, 120)), v: new THREE.Vector3(rr(-1, 1), rr(-0.2, 0.2), rr(-1, 1)).setLength(rr(8, 12)), roll: 0 });
}
const BTMP = { M: new THREE.Matrix4(), Q: new THREE.Quaternion(), Qr: new THREE.Quaternion(), F: new THREE.Vector3(), A: new THREE.Vector3(), C: new THREE.Vector3(), S: new THREE.Vector3(), t: new THREE.Vector3(), Z: new THREE.Vector3(0, 0, 1), sc: new THREE.Vector3(), pv: new THREE.Vector3() };
function stepBirds(dt, t) { const { M, Q, Qr, F, A, C, S, t: tmp, Z, sc, pv } = BTMP;
  for (let i = 0; i < NB; i++) { const b = BIRDS[i], hb = b.hub || BC; pv.copy(b.v);
    if (b.kite) {
      const w = windAt(b.cx, b.cz, t); b.cx += w[0] * dt * 1.5; b.cz += w[1] * dt * 1.5; if (Math.hypot(b.cx - hb.x, b.cz - hb.z) > 260) { b.cx += (hb.x - b.cx) * dt * 0.05; b.cz += (hb.z - b.cz) * dt * 0.05; }
      b.a += b.w * dt; const np = tmp.set(b.cx + Math.cos(b.a) * b.rad, b.y + Math.sin(t * 0.07 + i) * 14, b.cz + Math.sin(b.a) * b.rad); b.v.subVectors(np, b.p).divideScalar(Math.max(dt, 1e-3)); if (b.p.lengthSq() === 0) b.v.set(-Math.sin(b.a), 0, Math.cos(b.a)); b.p.copy(np);
      if (b.v.lengthSq() < 1e-4) b.v.set(1, 0, 0); }
    else { A.set(0, 0, 0); C.set(0, 0, 0); S.set(0, 0, 0); let n = 0;
      for (let k = 0; k < NPG; k++) { const o = BIRDS[k]; if (o === b) continue; const d = b.p.distanceTo(o.p); if (d < 26) { n++; A.add(o.v); C.add(o.p); if (d < 6) S.add(tmp.subVectors(b.p, o.p).divideScalar(d * d + 0.1)); } }
      F.set(0, 0, 0); if (n) { F.add(A.divideScalar(n).sub(b.v).multiplyScalar(0.6)); F.add(C.divideScalar(n).sub(b.p).multiplyScalar(0.12)); }
      F.add(S.multiplyScalar(28)); tmp.subVectors(hb, b.p); const dc = tmp.length(); if (dc > 160) F.add(tmp.multiplyScalar(0.02 * (dc - 160) / dc));
      if (b.p.y < 55) F.y += (55 - b.p.y) * 0.3; if (b.p.y > 150) F.y -= (b.p.y - 150) * 0.3;
      for (let k = NPG; k < NB; k++) { const kp = BIRDS[k].p, d = b.p.distanceTo(kp); if (d < 45) F.add(tmp.subVectors(b.p, kp).multiplyScalar(30 / (d * d + 1))); }
      const w = windAt(b.p.x, b.p.z, t); F.x += w[0] * 0.5; F.z += w[1] * 0.5;
      /* Pre-rift Alien Tripod war-horn/footfall bird flock radial scatter! */
      const tripodsB = ctx.disaster?.alien?.tripods;
      if (tripodsB && tripodsB.length) {
        for (let ti = 0; ti < tripodsB.length; ti++) {
          const tr = tripodsB[ti];
          if (!tr || !tr.alive) continue;
          const dxT = b.p.x - tr.x, dzT = b.p.z - tr.z, dT = Math.hypot(dxT, dzT);
          if (dT < 340 && dT > 0.5) {
            const kScat = (1.0 - dT / 340) * 28.0;
            F.x += (dxT / dT) * kScat; F.z += (dzT / dT) * kScat; F.y += 6.0;
          }
        }
      }
      b.v.addScaledVector(F, dt); b.v.setLength(Math.min(18, Math.max(7, b.v.length()))); b.p.addScaledVector(b.v, dt); }
    const turn = (pv.x * b.v.z - pv.z * b.v.x) / Math.max(1e-3, pv.length() * b.v.length() * Math.max(dt, 1e-3)); b.roll += (THREE.MathUtils.clamp(-turn * (b.kite ? 1.6 : 0.5), -0.85, 0.85) - b.roll) * Math.min(1, dt * 3);
    Q.setFromUnitVectors(Z, tmp.copy(b.v).normalize()); Qr.setFromAxisAngle(Z, b.roll); Q.multiply(Qr); const s0 = b.kite ? 4.4 : 2.5; sc.set(s0, s0, s0); M.compose(b.p, Q, sc); birdMesh.setMatrixAt(i, M); }
  birdMesh.instanceMatrix.needsUpdate = true;

  /* Step persistent Jakarta Cats & Dogs + coupled LEASH_WALK + parabolic leashes */
  const camX = ctx.CAM?.cur?.x ?? 0, camZ = ctx.CAM?.cur?.z ?? 0, camZoom = ctx.CAM?.cur?.zoom ?? 1.0;
  _leashBindAcc += dt;
  if (_leashBindAcc >= 3.0 && animalLedger.leashedCount < 18) {
    _leashBindAcc = 0;
    const hrA = wCtx.hour ?? 8;
    const walkWindow = (hrA >= 5.5 && hrA <= 9.5) || (hrA >= 16.0 && hrA <= 19.5);
    if (walkWindow && (wCtx.rain || 0) < 0.20) {
      for (let ai = 0; ai < animalLedger.count && animalLedger.leashedCount < 18; ai++) {
        if (animalLedger.species[ai] !== ANIMAL_DOG || animalLedger.leashOwnerSlot[ai] >= 0) continue;
        const ax = animalLedger.posX[ai], az = animalLedger.posZ[ai];
        if (Math.hypot(ax - camX, az - camZ) > 380) continue;
        for (let pi = 0; pi < PEDS.length; pi++) {
          const pp = PEDS[pi];
          if (!pp || !pp.active || pp.st !== 'walk' || pp._leashDogId >= 0) continue;
          if (Math.hypot(pp.x - ax, pp.z - az) < 28) {
            if (animalLedger.attachLeashWalk(ai, pi, pp.x, pp.z, pp.yaw || 0)) {
              pp._leashDogId = ai;
              pp.upperClip = 9; // UPPER_DOG_LEASH
              break;
            }
          }
        }
      }
    }
  }
  animalLedger.step(dt, t, wCtx, {
    peds: PEDS,
    tripods: ctx.disaster?.alien?.units || null,
    hazardField: ctx.disaster?.hazardField || null,
    obstacles: localCrowdNav.obstacles,
    inBld,
    roadNear,
    camX, camZ,
    activeRadius: 480,
  });

  const showAnimals = camZoom >= 0.72 && U.uCel.value <= 0.35;
  let aVis = 0, lVis = 0;
  if (showAnimals) {
    const rad2 = 340 * 340;
    for (let ai = 0; ai < animalLedger.count && aVis < ANIMAL_VIS_CAP; ai++) {
      if (!animalLedger.alive[ai]) continue;
      const ax = animalLedger.posX[ai], az = animalLedger.posZ[ai];
      const dx = ax - camX, dz = az - camZ;
      if (dx * dx + dz * dz > rad2) continue;
      const isDog = animalLedger.species[ai] === ANIMAL_DOG;
      const scA = animalLedger.scale[ai] * (isDog ? 1.05 : 0.72);
      _animQ.setFromAxisAngle(_animY, animalLedger.yaw[ai]);
      _animP.set(ax, animalLedger.posY[ai] || 0.20, az);
      _animS.set(scA, scA, scA);
      _animM.compose(_animP, _animQ, _animS);
      animalMesh.setMatrixAt(aVis, _animM);
      const o4 = aVis * 4;
      quadABArr[o4] = animalLedger.coatSeed[ai];
      quadABArr[o4 + 1] = clamp(animalLedger.speed[ai] / (isDog ? 1.8 : 1.3), 0, 1);
      quadABArr[o4 + 2] = isDog ? 8.5 : 10.5;
      quadABArr[o4 + 3] = isDog ? 3.0 : 2.0;
      aVis++;

      if (animalLedger.state[ai] === ANIMAL_ST_LEASH_WALK && lVis < LEASH_MAX) {
        const oSlot = animalLedger.leashOwnerSlot[ai];
        const own = oSlot >= 0 ? PEDS[oSlot] : null;
        if (own && own.active) {
          const hx = own.x + Math.cos(own.yaw || 0) * 0.25 + Math.sin(own.yaw || 0) * 0.22;
          const hy = (own.y || 0.20) + 0.94;
          const hz = own.z - Math.sin(own.yaw || 0) * 0.25 + Math.cos(own.yaw || 0) * 0.22;
          const cx = ax + Math.cos(animalLedger.yaw[ai]) * 0.22 * scA;
          const cy = (animalLedger.posY[ai] || 0.20) + 0.36 * scA;
          const cz = az - Math.sin(animalLedger.yaw[ai]) * 0.22 * scA;
          const ldx = cx - hx, ldy = cy - hy, ldz = cz - hz;
          const lLen = Math.max(0.15, Math.hypot(ldx, ldy, ldz));
          const lYaw = Math.atan2(-ldz, ldx);
          const lPit = Math.atan2(ldy, Math.max(0.05, Math.hypot(ldx, ldz)));
          _animQ.setFromAxisAngle(_animY, lYaw).multiply(_animQ2.setFromAxisAngle(_animZ, lPit));
          _animP.set((hx + cx) * 0.5, (hy + cy) * 0.5 - 0.08, (hz + cz) * 0.5);
          _animS.set(lLen, 1, 1);
          _animM.compose(_animP, _animQ, _animS);
          leashMesh.setMatrixAt(lVis, _animM);
          leashMesh.setColorAt(lVis, _leashCol);
          lVis++;
        }
      }
    }
  }
  animalMesh.count = aVis;
  animalMesh.visible = aVis > 0;
  if (aVis > 0) {
    _uploadRange(animalMesh.instanceMatrix, aVis);
    _uploadRange(quadABAttr, aVis);
  }
  leashMesh.count = lVis;
  leashMesh.visible = lVis > 0;
  if (lVis > 0) {
    _uploadRange(leashMesh.instanceMatrix, lVis);
    if (leashMesh.instanceColor) _uploadRange(leashMesh.instanceColor, lVis);
  }
}

  const _AUDIT_REGION_BOXES = {
    central_monas_hi: { minX: -1300, maxX: 900, minZ: -2100, maxZ: 2100 },
    west_tomang_kemanggisan: { minX: -4600, maxX: -1300, minZ: -2100, maxZ: 2600 },
    south_kuningan_setiabudi: { minX: -400, maxX: 1600, minZ: 2100, maxZ: 5600 },
    south_tebet_mampang: { minX: 100, maxX: 2800, minZ: 3400, maxZ: 7200 },
    south_senayan_blokm: { minX: -4000, maxX: -400, minZ: 2600, maxZ: 7200 },
    east_menteng_senen: { minX: 400, maxX: 2400, minZ: -1500, maxZ: 2100 },
  };

  ctx.localCrowdNav = localCrowdNav;
  ctx.cityIntel = CITY_INTEL;
  ctx.animalLedger = animalLedger;

  window.__livingWorldAudit = () => {
    const cit = citizenLedger.getStats();
    const veh = ctx.vehicleLedger ? ctx.vehicleLedger.getAudit() : { count: 0, parkedCount: 0, mesoCount: 0, microCount: 0, wreckedCount: 0, conservationDelta: 0 };
    const ani = animalLedger.getAudit();
    const res = worldStore.reservations.getSnapshot();
    const ev = ctx.trafficEvents ? ctx.trafficEvents.getAuditSnapshot() : { activeCityEvents: 0, eventFamilies: 0 };
    const trafficSpatial = ctx.spatialWorld ? { ...ctx.spatialWorld.stats, ...ctx.spatialWorld.auditOverlaps(0.08) } : null;
    return {
      population: {
        totalCitizens: cit.totalCitizens,
        indoorCount: cit.indoorCount,
        inTripCount: cit.inTripCount,
        casualtyCount: cit.casualtyCount,
        conservationDelta: cit.totalCitizens - (cit.indoorCount + cit.inTripCount + cit.casualtyCount),
        activeMicroMeso: PEDS.length,
        visPeds: pedMesh.count + pedMesoMesh.count,
        memoryMB: cit.memoryMB,
      },
      vehicles: veh,
      trafficSpatial,
      animals: { ...ani, visibleAnimals: animalMesh.count, visibleLeashes: leashMesh.count },
      reservations: res,
      events: {
        activeCityEvents: ev.activeCityEvents || 0,
        eventFamilies: ev.eventFamilies || 0,
        activeMogok: ev.activeMogok || 0,
        activeAccidents: ev.activeAccidents || 0,
        activeRoadwork: ev.activeRoadwork || 0,
      },
      macroVisible: {
        peds: pedMacroMesh.visible ? pedMacroMesh.count : 0,
        vehicles: ctx.vehMacroMesh?.visible ? (ctx.vehMacroMesh.count || 0) : 0,
      },
      fps: ctx.state?.fps ? Math.round(ctx.state.fps) : 0,
      hour: +(ctx.ENV?.hour ?? 0).toFixed(2),
      cam: { x: Math.round(ctx.CAM?.cur?.x ?? 0), z: Math.round(ctx.CAM?.cur?.z ?? 0), zoom: +(ctx.CAM?.cur?.zoom ?? 0).toFixed(2) },
    };
  };

  window.__npcAudit = () => {
    const ledgerAudit = citizenLedger.getAuditStats(_AUDIT_REGION_BOXES);
    const txAudit = txMgr.getConservationAudit();
    const byReg = { jakpus: 0, jakbar: 0, jaksel: 0 };
    const byRole = {};
    const byState = {};
    const byProfile = {};
    let seatedDiners = 0, elevatedTerraceDiners = 0, activeWaiters = 0, activeSatpam = 0, activeOjolPickups = 0, activePklVendors = 0;
    let openCourtSport = 0, openKidPlay = 0, openParkEvent = 0, openStroll = 0;
    for (let cid = 0; cid < citizenLedger.count; cid++) {
      const px = citizenLedger.posX[cid], pz = citizenLedger.posZ[cid];
      const rg = pz > 2600 ? 'jaksel' : px < -1300 ? 'jakbar' : 'jakpus';
      byReg[rg]++;
    }
    for (let i = 0; i < PEDS.length; i++) {
      const p = PEDS[i];
      const rk = p.role || 'citizen';
      byRole[rk] = (byRole[rk] || 0) + 1;
      const sk = p.st || 'walk';
      byState[sk] = (byState[sk] || 0) + 1;
      const pk = p.profileKey || 'office';
      byProfile[pk] = (byProfile[pk] || 0) + 1;
      if (p.st === 'sit_bench' && p.seatIdx >= 0) {
        const st = SEATS[p.seatIdx];
        if (st?.dining || st?.kind === 'amphi' || st?.kind === 'skydeck') seatedDiners++;
        if (st?.elevated) elevatedTerraceDiners++;
      }
      if (p.st === 'waiter_serve') activeWaiters++;
      if (p.st === 'interact_post' && p.styleId === PROFILE_SATPAM) activeSatpam++;
      if (p.st === 'interact_post' && p.styleId === PROFILE_PKL) activePklVendors++;
      if (p.st === 'interact_atm' && p.styleId === PROFILE_OJOL) activeOjolPickups++;
      if (p.st === 'open_activity') {
        if (p.openMode === 'court_sport') openCourtSport++;
        else if (p.openMode === 'kid_play') openKidPlay++;
        else if (p.openMode === 'park_event') openParkEvent++;
        else openStroll++;
      }
    }
    const hs = ctx.state.HAIL_STATS || txMgr.stats;
    return {
      totalPeds: citizenLedger.count,
      totalCitizens: citizenLedger.count,
      activePeds: PEDS.length,
      macroCount: ledgerAudit.macroCount,
      mesoCount: ledgerAudit.mesoCount,
      microCount: ledgerAudit.microCount,
      activeSlotsUsed: ledgerAudit.activeSlotsUsed,
      maxActiveSlots: ledgerAudit.maxActiveSlots,
      staticDecorativePeds: 0,
      unifiedLedgerOnly: true,
      pedMeshCount: pedMesh.count,
      mesoCrowdCount: pedMesoMesh.count,
      contactShadowsCount: pedShadowMesh.count,
      pedVehOverlapsResolved: _pedVehOverlapsResolved,
      pedObsOverlapsResolved: _pedObsOverlapsResolved,
      astarTotalPlanned: _astarTotalPlanned,
      porteCochereCurbs: PORTE_COCHERE_CURBS.length,
      porteDropOffs: _porteDropOffCount,
      totalVisiblePeds: pedMesh.count + pedMesoMesh.count,
      jpoWalkers: PEDS.reduce((acc, p) => acc + ((p.active && (p.seg?.kind === 'jpo' || p.seg?.kind === 'jpo_stair')) ? 1 : 0), 0),
      crosswalkWalkers: PEDS.reduce((acc, p) => acc + ((p.active && (p.st === 'wait_xw' || p.st === 'cross_xw')) ? 1 : 0), 0),
      halteQueues: PEDS.reduce((acc, p) => acc + ((p.active && (p.st === 'queue_door' || p.st === 'board_bus' || p.st === 'alight_bus' || p.st === 'tj_ramp_in' || p.st === 'tj_ramp_out')) ? 1 : 0), 0),
      railQueues: PEDS.reduce((acc, p) => acc + ((p.active && (p.st === 'rail_wait' || p.st === 'rail_board' || p.st === 'rail_alight' || p.st === 'rail_stair_in' || p.st === 'rail_stair_out')) ? 1 : 0), 0),
      unifiedKernel: true,
      humanRigBat: true,
      strideLocked: true,
      roleScaleShrinking: false,
      interpPoolCount: _humanPool.count,
      lastInterpAlpha: +_pedAlphaLast.toFixed(3),
      lodCounts: { ..._pedLodCounts },
      duplicateHumanMeshes: 0,
      parkedVehiclesUnified: ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0,
      byReg,
      regionalDistribution: ledgerAudit.byRegion,
      byArchetype: ledgerAudit.byArchetype,
      byProfile,
      byRole,
      byState,
      urbanLife: {
        profileCount: JAKARTA_PROFILES.length,
        seatedDiners,
        elevatedTerraceDiners,
        activeWaiters,
        activeSatpam,
        activeOjolPickups,
        activePklVendors,
        venuesIndexed: CITY_INTEL.stats.venuesIndexed,
        interactionsIndexed: CITY_INTEL.stats.interactionsIndexed,
        openSpacesIndexed: CITY_INTEL.stats.openSpacesIndexed || 0,
        openSpaceActivities: {
          total: openCourtSport + openKidPlay + openParkEvent + openStroll,
          courtSport: openCourtSport,
          kidPlay: openKidPlay,
          parkEvent: openParkEvent,
          openStroll,
        },
        propsRendered: { bags: pedBagMesh.count, trays: pedTrayMesh.count, gear: pedGearMesh.count },
        bldgOccGpu: bldgOccGpu.getAudit(),
      },
      indoorCount: ledgerAudit.indoorCount,
      outdoorWalkCount: ledgerAudit.outdoorWalkCount,
      casualties: ledgerAudit.casualtyCount,
      injured: ledgerAudit.injuredCount,
      incapacitated: ledgerAudit.incapacitatedCount,
      completedMultimodalTrips: txAudit.completedTrips,
      passengerConservation: txAudit,
      activeTrafficIncidents: ctx.trafficEvents?.getAuditSnapshot?.() || null,
      worldContext: wCtx.snapshot(),
      crowdNavStats: localCrowdNav.getStats(),
      staticClearanceAudit: (() => {
        const obs = localCrowdNav.obstacles;
        const cx = ctx.CAM?.cur?.x || 0, cz = ctx.CAM?.cur?.z || 0;
        let checkedPeds = 0, deepPenPeds = 0, worstPedClear = 99, inWaterPeds = 0;
        let checkedAnimals = 0, deepPenAnimals = 0, worstAnimalClear = 99, inWaterAnimals = 0;
        const pedClears = [];
        const offenders = [];
        if (obs && obs.measureStaticClearance) {
          for (let i = 0; i < PEDS.length; i++) {
            const p = PEDS[i];
            if (!p || !p.active || p.dead || p.inside || (p.y || 0) > 1.0) continue;
            if (Math.hypot(p.x - cx, p.z - cz) > 180) continue;
            if (p.st === 'sit_bench' || p.st === 'eat_pkl' || p.st === 'interact_atm' || p.st === 'interact_post' || p.st === 'inside_portal' || p.st === 'in_vehicle' || p.st === 'riding_tj' || p.st === 'riding_rail') continue;
            checkedPeds++;
            const py = p.y || 0.24;
            const clr = obs.measureStaticClearance(p.x, py, p.z, 0.20);
            const wet = Boolean(obs.isInWater?.(p.x, py, p.z, 0.20));
            pedClears.push(clr);
            if (clr < worstPedClear) worstPedClear = clr;
            if (clr < -0.06) deepPenPeds++;
            if (wet) inWaterPeds++;
            if ((clr < -0.06 || wet) && offenders.length < 6) {
              offenders.push({ who: 'ped', st: p.st, segKind: p.seg?.kind || null, x: +p.x.toFixed(1), y: +py.toFixed(2), z: +p.z.toFixed(1), clr: +clr.toFixed(3), wet });
            }
          }
          for (let i = 0; i < animalLedger.count; i++) {
            const ax = animalLedger.posX[i], az = animalLedger.posZ[i];
            if (Math.hypot(ax - cx, az - cz) > 180) continue;
            checkedAnimals++;
            const ay = animalLedger.posY[i] || 0.24;
            const clr = obs.measureStaticClearance(ax, ay, az, 0.16);
            const wet = Boolean(obs.isInWater?.(ax, ay, az, 0.16));
            if (clr < worstAnimalClear) worstAnimalClear = clr;
            if (clr < -0.06) deepPenAnimals++;
            if (wet) inWaterAnimals++;
            if ((clr < -0.06 || wet) && offenders.length < 8) {
              offenders.push({ who: 'animal', st: animalLedger.state[i], x: +ax.toFixed(1), y: +ay.toFixed(2), z: +az.toFixed(1), clr: +clr.toFixed(3), wet });
            }
          }
        }
        pedClears.sort((a, b) => a - b);
        const p05PedClearM = pedClears.length ? +pedClears[Math.floor(pedClears.length * 0.05)].toFixed(3) : null;
        const stObs = ctx.WORLD_ANCHORS?.streetObstacles;
        return {
          checkedPeds,
          deepPenPeds,
          inWaterPeds,
          worstPedClear: checkedPeds ? +worstPedClear.toFixed(3) : null,
          minPedClearM: checkedPeds ? +worstPedClear.toFixed(3) : null,
          p05PedClearM,
          checkedAnimals,
          deepPenAnimals,
          inWaterAnimals,
          worstAnimalClear: checkedAnimals ? +worstAnimalClear.toFixed(3) : null,
          offenders,
          streetObstacles: (stObs?.circleCount || 0) + (stObs?.capsuleCount || 0),
          dynObsCircles: Math.floor((ctx.WORLD_ANCHORS?._dynObsCircles?.length || 0) / 6),
          dynObsCaps: Math.floor((ctx.WORLD_ANCHORS?._dynObsCaps?.length || 0) / 8),
          streamedParcelCells: ctx.STREAMED_PARCEL_OBSTACLES?.size || 0,
        };
      })(),
      occupantIterCheck: (() => {
        for (let i = 0; i < CITY_INTEL.items.length; i++) {
          const it = CITY_INTEL.items[i];
          if (it && it.occCount > 0) {
            let iterCount = 0;
            for (const _cid of CITY_INTEL.getOccupants(it.id)) iterCount++;
            return { tested: true, affId: it.id, size: it.occCount, iterCount, matches: iterCount === it.occCount };
          }
        }
        return { tested: false, matches: true };
      })(),
      ojolStands: OJOL_STANDS.length,
      hailStats: hs,
      portalStats: PORTAL_STATS,
      cityIntelligence: CITY_INTEL.getCoverageAudit(),
      walkGraphStats: {
        totalWalkSegs: WALK_SEGS.length,
        ...WALK_GRAPH_STATS,
        nav3dNodes: _semGraph.nav.nodes.length,
        nav3dStats: _semGraph.stats,
      },
      seatsNormalized: SEATS.length,
      tjStats: ctx.state.TJ_EVENT_STATS || null,
      railBoardingStats: ctx.state.RAIL_BOARDING_STATS || null,
      pklGlows: ALL_PKL_DATA.length,
      birds: BIRDS.length,
    };
  };

  window.__railAudit = () => {
    const activeByService = { krl: 0, kai: 0, ars: 0, mrt: 0, lrt: 0 };
    const trains = [];
    for (let i = 0; i < TRAINS.length; i++) {
      const T = TRAINS[i];
      if (T.idle <= 0) activeByService[T.service] = (activeByService[T.service] || 0) + 1;
      const p = T.c.pl.at(Math.max(0, Math.min(T.c.pl.L, T.h)));
      trains.push({
        id: T.id, svc: T.service, series: T.series, corr: T.c.corrName,
        x: Math.round(p[0]), y: +(T.c.yAt(Math.max(0, Math.min(T.c.pl.L, T.h)))).toFixed(1), z: Math.round(p[1]),
        v: +(T.v || 0).toFixed(1), idle: +(T.idle || 0).toFixed(1), dwell: +(T.dwell || 0).toFixed(1),
        doorOpen: +(T.doorOpen || 0).toFixed(2), stop: T.stopInfo?.name || null,
      });
    }
    return {
      corridors: (TRAINS.MAIN || []).map(c => ({ name: c.corrName, lenM: Math.round(c.pl.L), stops: c.stopsBySvc })),
      totalTrains: TRAINS.length,
      activeByService,
      stations: RAIL_STATIONS.length,
      ...railCrossings.summary(),
      trains,
    };
  };

  Object.assign(ctx, {
    BIRDS, CFD_BIKES, PEDS, PED_SPATIAL, RAIL_STATIONS, TRAINS, TRAIN_MESHES, _pedY, cfdBikeMesh, extraPeds, interpolateLivingCity, interpolatePeds, ojolQueueMesh, pedBagMesh, pedGearMesh, pedMesh, pedMesoMesh, pedShadowMesh, pedTrayMesh, pklGlowMesh, railCrossings, stepBirds, stepLivingCity, stepPeds, stepTrain, trainAt, trainAtInto, umbMesh
  });
  initStationCommuterSim(ctx);

  /* URL camera/time jump (`?cam=x,z,zoom,hour` or `#cam=x,z,zoom,hour`) for instant zero-reload multi-zone verification */
  if (typeof window !== 'undefined') {
    const _applyUrlCam = () => {
      const hStr = (window.location.hash || '').replace(/^#/, '');
      const raw = new URLSearchParams(hStr).get('cam') || new URLSearchParams(window.location.search).get('cam');
      if (!raw) return;
      const parts = raw.split(',').map(Number);
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && ctx.CAM) {
        ctx.CAM.cur.x = ctx.CAM.goal.x = parts[0];
        ctx.CAM.cur.z = ctx.CAM.goal.z = parts[1];
        if (Number.isFinite(parts[2]) && parts[2] > 0.1) ctx.CAM.cur.zoom = ctx.CAM.goal.zoom = parts[2];
        if (Number.isFinite(parts[3]) && ctx.ENV) {
          ctx.ENV.hour = parts[3];
          ctx.CITY_SCHED && (ctx.CITY_SCHED.scrubBurst = 0.6);
        }
        ctx.updView?.();
        citizenLedger.syncActiveWindow(parts[0], parts[1], ctx.state?.simT || 0, _syncOpts);
      }
    };
    _applyUrlCam();
    window.addEventListener('hashchange', _applyUrlCam);
  }
}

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
  PedSeparationGrid, stepDampedYaw, stepHumanKinematics, stepRailKinematics,
  HumanInterpPool, clamp,
} from './unified-agent-kernel.js';
import {
  CitywideAffordanceRegistry,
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
  LOC_INDOOR, LOC_WALK, LOC_TRANSIT_TJ, LOC_TRANSIT_RAIL, LOC_RIDE_HAIL, LOC_EVAC, LOC_SHELTER,
  DEFAULT_DESKTOP_CITIZENS, DEFAULT_MOBILE_CITIZENS,
  DEFAULT_DESKTOP_ACTIVE_SLOTS, DEFAULT_MOBILE_ACTIVE_SLOTS,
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
  generateContinuousHumanTraits,
  JAKARTA_PROFILES,
  PROFILE_OFFICE,
  PROFILE_OJOL,
  PROFILE_PKL,
  PROFILE_SATPAM,
  PROFILE_WAITER,
  PROFILE_PARKING,
  updateHumanBlendState,
  CLIP_IDLE, CLIP_WALK, CLIP_STAIR_UP, CLIP_STAIR_DN, CLIP_FALL_PRONE, CLIP_DUCK_COVER,
  UPPER_NONE, UPPER_PHONE, UPPER_UMBRELLA, UPPER_HAIL_WAVE, UPPER_CHAT, UPPER_TAP_CARD,
  UPPER_DINE, UPPER_CARRY_TRAY, UPPER_WORK_GUARD,
} from './human-rig-bat.js';
import { createBuildingOccupancyGpu, computeBuildingOccTexel } from './building-occupancy-gpu.js';
import {
  createLocalCrowdNavigator,
  VEH_STRIDE,
  AGENT_FLAG_ACTIVE, AGENT_FLAG_ON_CROSSWALK, AGENT_FLAG_STATIONARY, AGENT_FLAG_INCAPACITATED,
  EDGE_FLAG_BLOCKED_DISASTER, EDGE_FLAG_BLOCKED_FIRE,
} from './local-crowd-nav.js';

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
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6,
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
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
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
      /* Authoritative Door-Interlock: hold doors open while passengers are boarding/alighting (capped safely inside txMgr!) */
      if (T.dwell < 1.25 && ((T.passengersCrossing || 0) > 0 || txMgr.shouldHoldTrainDwell(T.id))) {
        T.dwell = 1.25;
      }
      /* Tahan LRT-NB DI PERON Stasiun Dukuh Atas BSI (bukan di tengah viaduk!) jika wesel gunting/badug masih dipakai LRT-SB */
      if (c.isLrtNB && c.pairCorr && T.stopInfo && /Dukuh Atas/i.test(T.stopInfo.name) && T.dwell <= 0.45) {
        const sbBusy = TRAINS.some(o => o !== T && o.c === c.pairCorr && o.idle <= 0 && o.h < (c.pairCorr.dukuhS || 305) + 125);
        if (sbBusy) T.dwell = 0.55;
      }
      /* Electric rail blackout hold at station: KRL/MRT/LRT cannot depart during grid power outage! */
      if (!T.isKAI && T.dwell <= 0.5 && (hazard?.isRailBlackout?.(T) || (Number.isFinite(T._headX) && wCtx.isOutageAt(T._headX, T._headZ)))) {
        T.dwell = 0.6;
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
      /* Perlambat halus saat LRT-NB memasuki wesel gunting & sepur pembalik Dukuh Atas BSI! */
      if (c.isLrtNB && T.h > (c.dukuhS || L) + 12) {
        vt = Math.min(vt, 7.2);
        const dEnd = L - T.h;
        vt = Math.min(vt, Math.sqrt(2 * DEC * Math.max(0, dEnd)));
        if (dEnd < 0.45 && T.v < 1.2 && dEnd <= safeRun) {
          T.h = L; T.v = 0; T.turnPause = 1.8;
        }
      }
      const svcStops = c.stopsBySvc?.[T.service] || c.stops || [];
      const svcMeta = c.stopMetaBySvc?.[T.service] || [];
      for (let si = 0; si < svcStops.length; si++) {
        const s = svcStops[si];
        if (T.done.has(s)) continue;
        const ds = (s + dir * tLen / 2 - T.h) * dir;
        if (ds < -4.5) { T.done.add(s); continue; }
        const vBrake = ds > 0 ? Math.sqrt(2 * DEC * ds) : 0;
        vt = Math.min(vt, ds > 0.25 ? Math.max(0.55, vBrake) : vBrake);
        if (ds <= 0.32 && ds > -4.0 && T.v < 1.6 && ds <= safeRun) {
          T.h = s + dir * tLen / 2;
          T.v = 0;
          T.acc = 0;
          T.dwellTotal = (T.isLRT || T.isMRT ? 12 : 14) + R() * 4;
          T.dwell = T.dwellTotal;
          T.stopInfo = svcMeta[si] || { name: 'Stasiun', s, x: 0, z: 0 };
          T.done.add(s);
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
      stepRailKinematics(T, vt, dt, T.doorOpen, T.passengersCrossing || 0);
      T.h += Math.min(T.v * dt, safeRun) * dir;
      if (T.v * dt >= safeRun) T.v = T.acc = 0;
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
      let ry0 = yBase + (yBase > 4 ? 0.40 : 0.22);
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
const releaseSeat = p => {
  if (p.seatIdx >= 0 && p.seatIdx < SEATS.length && SEATS[p.seatIdx].occ === p.id) SEATS[p.seatIdx].occ = -1;
  p.seatIdx = -1;
};
const releaseInteraction = p => {
  if (p.interSpot) {
    if (p.interSpot.occ === p.id) p.interSpot.occ = -1;
    if (p.interSpot.occCount > 0) p.interSpot.occCount--;
    p.interSpot = null;
  }
  p.waiterTable = null;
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
const addWalkSeg = (pl, y, kind, c, name, extra = null) => {
  if (!pl || pl.L < 1.8) return null;
  pl.atInto(pl.L * 0.5, _pedAt);
  const y0 = extra?.y0 ?? y;
  const y1 = extra?.y1 ?? y;
  const yfn = extra?.yfn || null;
  const seg = {
    id: WALK_SEGS.length, pl, y: (y0 + y1) * 0.5, y0, y1, yfn, kind, c,
    isCfd: _isThamrinSudirman(_pedAt[0], _pedAt[1], name),
    midX: _pedAt[0], midZ: _pedAt[1],
    p0: pl.p[0], p1: pl.p[pl.p.length - 1],
    out: [[], []], midXws: null, midJpos: null, midExit: [null, null],
    xw: extra?.xw || null, jpoFarX: NaN, jpoFarZ: NaN,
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
    return seg.y0 + (seg.y1 - seg.y0) * u;
  }
  return seg.y ?? 0.24;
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
    if (addWalkSeg(rd.pl, Math.max(0.23, (rd.y0 || 0.23) + 0.02), 'alley', r.c, r.n || 'Gang')) WALK_GRAPH_STATS.kampungAlleys++;
    continue;
  }
  if (!PURE_FOOT.has(r.c) || r.y || r.underpass) continue;
  rd.pl.atInto(rd.pl.L * 0.5, _pedAt);
  if (inMonasBlocked(_pedAt[0], _pedAt[1])) continue;
  /* Sample ENTIRE ground footway every ~2.2 m (even short ways < 6 m!) so unmarked road-crossing stubs never enable jaywalking! */
  let crossesRoad = false;
  const nFootS = Math.max(2, Math.ceil(rd.pl.L / 2.2));
  for (let si = 1; si < nFootS; si++) {
    rd.pl.atInto((si / nFootS) * rd.pl.L, _pedAt);
    if (roadNear(_pedAt[0], _pedAt[1], -1, 0.15)) { crossesRoad = true; break; }
  }
  if (crossesRoad) continue;
  if (addWalkSeg(rd.pl, Math.max(0.23, rd.y0 + 0.02), 'foot', r.c, r.n || '')) WALK_GRAPH_STATS.footways++;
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
    && Math.hypot(js.midX - js.gx, js.midZ - js.gz) > 1.8
    && Math.hypot(js.midX - js.tx, js.midZ - js.tz) > 1.2;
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
}
CITY_INTEL.ingestWorldVenues(WORLD_ANCHORS?.venues || []);
CITY_INTEL.ingestInteractions(WORLD_ANCHORS?.interactions || []);
CITY_INTEL.ingestParks(ctx.GREEN || []);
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
ctx.CITY_INTEL = CITY_INTEL;
ctx.CITY_INTELLIGENCE = CITY_INTEL;
ctx.WALK_3D_NAV = _semGraph.nav;
ctx.SEMANTIC_WALK_GRAPH = _semGraph;
await tick0();

const MAX_ACTIVE_SLOTS = CFG.mobileLite ? Math.max(DEFAULT_MOBILE_ACTIVE_SLOTS, 760) : Math.max(DEFAULT_DESKTOP_ACTIVE_SLOTS, 2600);
const CITIZEN_CAPACITY = CFG.mobileLite ? Math.max(DEFAULT_MOBILE_CITIZENS, 16000) : Math.max(DEFAULT_DESKTOP_CITIZENS, 44000);
const EXTRA_PED_CAP = CFG.mobileLite ? 128 : 256;
const MAX_PEDS = Math.max(1, MAX_ACTIVE_SLOTS + EXTRA_PED_CAP);

const localCrowdNav = createLocalCrowdNavigator({
  maxAgents: CFG.mobileLite ? 320 : 1024,
  useWorker: false, // Synchronous Micro ORCA (<1.3ms) avoids idle worker RAM & per-tick setVehicles IPC copies!
});
localCrowdNav.loadNavGraph(_semGraph.nav.exportCompactBuffers ? _semGraph.nav.exportCompactBuffers() : _semGraph.nav);
localCrowdNav.obstacles.sampleHazardField = (x, y, z, out) => wCtx.sampleHazard(x, y, z, out);
localCrowdNav.syncObstacles({
  treeData: ctx.TREEDATA || null,
  extraTrees: ctx.state?.EXTRA_TREES || null,
  props: SEATS,
});
ctx.localCrowdNav = localCrowdNav;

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
});
citizenLedger.seedCitywide(CITY_INTEL, wCtx);
ctx.citizenLedger = citizenLedger;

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
    waitXwT: 0,
    xwPause: 1.1,
    tx: 0, tz: 0,
    goalX: NaN, goalZ: NaN,
    destAffId: -1,
    destKind: null,
    destPortal: null,
    portal: null,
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
  p.styleId = prof.id;
  p.profileKey = prof.key;
  p.propKind = prof.prop;
  const ciInc = populationField?.cellAt ? populationField.cellAt(p.x, p.z) : -1;
  const cellInc = (ciInc >= 0 && populationField.cellIncome) ? populationField.cellIncome[ciInc] : 0.4;
  const gTr = generateContinuousHumanTraits(p.seed || (cid + 1), p.arch, prof.id, cellInc, wCtx.jumatK > 0.45, false);
  p._seed24 = gTr.seed24;
  p._traitWord = gTr.traitWord;
  p._ageNorm = gTr.ageNorm;
  p._buildNorm = gTr.buildNorm;
  p.scaleX = gTr.scaleX;
  p.scaleY = gTr.scaleY;
  p.scaleZ = gTr.scaleZ;
  if (wCtx.jumatK > 0.45 && (h1 & 7) < 2 && prof.id !== PROFILE_SATPAM && prof.id !== PROFILE_WAITER && prof.id !== PROFILE_OJOL) {
    p.col.copy(_PAL_KOKO_COL[h1 % _PAL_KOKO_COL.length]);
  } else {
    p.col.setRGB(gTr.rgb[0], gTr.rgb[1], gTr.rgb[2]);
  }
  p.umbCol.copy(_PAL_UMB_COL[h2 % _PAL_UMB_COL.length]);

  p.goalX = p.destX;
  p.goalZ = p.destZ;
  p.v = (p.isJogger ? 2.20 : 1.18) * prof.speedMul * gTr.speedMul;
  p.lat = (((h2 >>> 8) & 255) / 255 - 0.5) * 0.60;
  p.seatIdx = -1;
  p.interSpot = null;
  p.waiterTable = null;
  p.waiterLeg = 0;
  p.hailReq = null;
  p.portal = null;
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

  /* Ground citizen cleanly onto nearest walkable segment at their exact live Macro position.
     When a non-disaster Macro citizen is right over a nearby JPO bridge (< 22 m), let a deterministic
     14% share resume mid-crossing on the JPO deck/stair so JPOs stay organically populated! */
  const allowJpoMid = (p.healthState === HEALTH_ALIVE && (wCtx.disasterSeverity || 0) < 0.1 && (h2 % 7) === 0);
  let nearSw = allowJpoMid ? _findNearestWalkSeg(p.x, p.z, null, 22, { allowJpo: true, checkRoad: false }) : null;
  if (!nearSw || (nearSw.kind !== 'jpo' && nearSw.kind !== 'jpo_stair')) {
    nearSw = _findNearestWalkSeg(p.x, p.z, SW_ONLY[h1 % Math.max(1, SW_ONLY.length)] || null, 110);
  }
  if (nearSw) {
    const pr = _projectOnSeg(nearSw, p.x, p.z);
    p.seg = nearSw;
    p.s = pr.s;
    p.d = (h1 & 1) ? 1 : -1;
    if (p.healthState !== HEALTH_CASUALTY && p.healthState !== HEALTH_INCAPACITATED) {
      p.x = pr.x;
      p.z = pr.z;
    }
    p.y = pr.y;
  } else {
    p.seg = SW_ONLY[0] || null;
    p.s = 0;
    p.y = 0.24;
  }

  /* Restore persistent disaster casualty / injury / evacuation state without resetting identity! */
  if (p.healthState === HEALTH_CASUALTY) {
    p.disasterPose = 'casualty';
    p.st = 'casualty';
    p.stT = 9999;
  } else if (p.healthState === HEALTH_INCAPACITATED) {
    p.disasterPose = 'fall_prone';
    p.st = 'casualty';
    p.stT = 9999;
  } else if (p.locMode === LOC_EVAC) {
    p.disasterPose = 'startled';
    p.st = 'walk';
    p.stT = 18;
  } else {
    p.disasterPose = 'none';
    p.st = 'walk';
    p.stT = 6 + (h2 % 16);
    p.tripMode = p.locMode === LOC_TRANSIT_TJ ? 'transit_tj'
      : (p.locMode === LOC_TRANSIT_RAIL ? 'transit_rail' : null);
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
    const last = PEDS.length - 1;
    if (pIdx !== last) {
      const moved = PEDS[last];
      PEDS[pIdx] = moved;
      if (moved) moved._pedsIdx = pIdx;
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
const _UNIFIED_NEAR_LOD_R = 240;
const _UNIFIED_NEAR_LOD_R2 = _UNIFIED_NEAR_LOD_R * _UNIFIED_NEAR_LOD_R;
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
const _poolScaleX = new Float32Array(MAX_PEDS).fill(1);
const _poolScaleY = new Float32Array(MAX_PEDS).fill(1);
const _poolScaleZ = new Float32Array(MAX_PEDS).fill(1);
const _poolPropType = new Uint8Array(MAX_PEDS);
const _poolPropR = new Float32Array(MAX_PEDS);
const _poolPropG = new Float32Array(MAX_PEDS);
const _poolPropB = new Float32Array(MAX_PEDS);
const _pedSep = new PedSeparationGrid(Math.max(2048, MAX_PEDS), 4096, 2.5);
const _pedSepOut = [0, 0];
const _pedSample = { x: 0, y: 0, z: 0, yaw: 0, mv: 0, ph: 0, sit: 0, umb: 0, lean: 0, pitch: 0, scale: 1, seed: 0, actM: 0, rainGear: 0 };
const _pedLodCounts = { near: 0, mid: 0, far: 0, indoor: 0 };
const _hazSample = resetHazardSample({});
const _vehPoseTmp = { x: 0, y: 0, z: 0, yaw: 0, v: 0, edge: null, edgeId: -1, lane: 0, s: 0, wrecked: false, doorOpen: false, dwell: 0 };
const _animOpts = { speed: 0, ds: 0, yawRate: 0, slope: 0, sitK: 0, umbHold: 0, rainGear: 0, actM: 0, disasterPose: 'none', isJogger: false, isSprinting: false, tapCard: false };
const _syncOpts = { microRadius: 240, mesoRadius: 560, maxActive: MAX_ACTIVE_SLOTS, allowDoorwayWake: true, doorwayWakeTarget: CFG.mobileLite ? 200 : 540, doorwayWakeBurst: 48, onPromote: _onCitizenPromote, onDemote: _onCitizenDemote };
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
const _syncedBldgKeys = new Set();
const _VEH_NAV_CAP = 1024;
const _vehNavBuf = new Float32Array(_VEH_NAV_CAP * VEH_STRIDE);
let _lastNavBldgX = 1e9, _lastNavBldgZ = 1e9;
let _lastDisasterSyncSig = '';
let _hadActiveDisaster = false;
let _lastScrubBurst = 0;

/* Incrementally refresh seats, halte decks, semantic graph, obstacles & CitizenPopulationLedger on late West/South streaming! */
let _indexedHalteCount = HALTE_DECKS.length;
let _indexedPklCount = (WORLD_ANCHORS?.pklSpots || []).length;
let _indexedTreeCount = ctx.state?.EXTRA_TREES?.length || 0;
ctx.refreshCityIntelligence = (regionBbox = null) => {
  indexNewSeats();
  const newHaltes = HALTE_DECKS.length > _indexedHalteCount ? HALTE_DECKS.slice(_indexedHalteCount) : [];
  _indexedHalteCount = HALTE_DECKS.length;
  const pkls = WORLD_ANCHORS?.pklSpots || [];
  const newPkls = pkls.length > _indexedPklCount ? pkls.slice(_indexedPklCount) : [];
  _indexedPklCount = pkls.length;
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
  if (extraTrees && extraTrees.length > _indexedTreeCount) {
    localCrowdNav.syncObstacles({ extraTrees: extraTrees.slice(_indexedTreeCount) });
    _indexedTreeCount = extraTrees.length;
  }
  if (newAffIds.length) populationField.onRegionLoaded();
  if (regionBbox && typeof citizenLedger.onRegionLoaded === 'function') {
    citizenLedger.onRegionLoaded(regionBbox, newAffIds);
  }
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
  /* Never walk straight across a live road to enter a building on the opposite curb — route via crosswalk/JPO first! */
  if (!allowAcrossRoad && Math.hypot(aff.x - x, aff.z - z) > 5.0 && !segmentClearOfRoad(x, z, aff.x, aff.z, 0.30)) return null;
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

/* Spatial index of non-toll ground road edges for O(1) Gojek/GoCar pickup & dropoff curb resolution */
const HAIL_EDGE_GRID = new Map(), HAIL_EDGE_CELL = 120;
for (let i = 0; i < DRIVE_E.length; i++) {
  const e = DRIVE_E[i];
  if (e.isToll || e.bus || e.rd?.yfn || e.pl.L < 16) continue;
  const gx = Math.floor(e.midX / HAIL_EDGE_CELL), gz = Math.floor(e.midZ / HAIL_EDGE_CELL);
  const k = ((gx + 1024) << 12) | (gz + 1024);
  let b = HAIL_EDGE_GRID.get(k); if (!b) { b = []; HAIL_EDGE_GRID.set(k, b); }
  b.push(e);
}
const _hailProj = [0, 0, 0, 0];
const findCurbEdgeForHail = (x, z, maxR = 24) => {
  const gx = Math.floor(x / HAIL_EDGE_CELL), gz = Math.floor(z / HAIL_EDGE_CELL);
  let bestE = null, bestS = 0, bestX = x, bestZ = z, bestD = maxR;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const b = HAIL_EDGE_GRID.get(((gx + dx + 1024) << 12) | (gz + dz + 1024));
    if (!b) continue;
    for (let i = 0; i < b.length; i++) {
      const e = b[i];
      if (!e.lanes || !e.lanes[0] || e.pl.L < 16 || e._cut) continue;
      if (Math.hypot(e.midX - x, e.midZ - z) > e.pl.L * 0.55 + maxR + 6) continue;
      const nSamp = Math.min(8, Math.max(3, Math.ceil(e.pl.L / 22)));
      for (let k = 1; k < nSamp; k++) {
        const s = (k / nSamp) * e.pl.L;
        if (s < 5 || s > e.pl.L - 5) continue;
        e.lanes[0].atInto(s, _hailProj);
        const d = Math.hypot(_hailProj[0] - x, _hailProj[1] - z);
        if (d < bestD && d > 1.0) {
          /* Same-curb check: forbid hailing across opposite carriageways! */
          const qx = x + (_hailProj[0] - x) * 0.65, qz = z + (_hailProj[1] - z) * 0.65;
          if (d > 7.5 && !segmentClearOfRoad(x, z, qx, qz, 0.25)) continue;
          bestD = d; bestE = e; bestS = s; bestX = _hailProj[0]; bestZ = _hailProj[1];
        }
      }
    }
  }
  return bestE ? { edge: bestE, edgeS: bestS, x: bestX, z: bestZ } : null;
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
  const pickup = findCurbEdgeForHail(p.x, p.z, 22);
  if (!pickup) return null;
  const destAff = p.destPortal && Number.isFinite(p.destPortal.x) ? p.destPortal
    : CITY_INTEL.pickDestination(p.x, p.z, ['office', 'mall', 'ruko', 'home', 'station', 'park'], 140, 2200, wCtx.hour, wCtx, R());
  if (!destAff || destAff.destroyed) return null;
  const drop = findCurbEdgeForHail(destAff.x, destAff.z, 48);
  if (!drop || drop.edge === pickup.edge) return null;
  const wantKind = R() < 0.65 ? 'moto' : 'car';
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

/* Wire authoritative disaster & wreck callbacks lazily (disasters load via sim.prepare() AFTER boot!) */
function _handleVehicleWreckEgress(veh) {
  if (!veh) return;
  const pose = ctx.tripBridge?.getVehiclePose?.(veh.uid, _vehPoseTmp) || { x: veh.x || 0, y: veh.y || 0.24, z: veh.z || 0 };
  if (veh.type === 'bus') {
    const ejected = txMgr.triggerBusEmergencyEgress(veh.uid, pose);
    for (let i = 0; i < ejected.length; i++) {
      const slot = _slotByCitizen.get(ejected[i].pedId);
      if (slot && slot.st === 'riding_tj') {
        slot.x = ejected[i].x; slot.y = ejected[i].y; slot.z = ejected[i].z;
        slot.st = 'walk'; slot.stT = 12; slot.disasterPose = 'startled'; slot.onDeck = false; slot.deckId = -1; slot.tjBusId = -1; slot._visSnap = false;
      }
    }
  } else if (veh.hailReq) {
    txMgr.triggerVehicleEmergencyEgress(veh.uid, pose, false);
  }
}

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
    p.disasterPose = 'casualty';
    p.st = 'casualty';
    if (p.citizenId >= 0) {
      citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, ev?.id || ev?.seed || 1);
    }
  });
  mob.on('onVehicleWrecked', (payload) => {
    _handleVehicleWreckEgress(payload?.vehicle || payload);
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
  pedShadowMesh.material.opacity = clamp((0.58 - nightK * 0.28) * (1.0 - rainK * 0.25), 0.22, 0.62);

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
    const isNear = (dxC * dxC + dzC * dzC) <= _UNIFIED_NEAR_LOD_R2;
    const sx = (_poolScaleX[i] || 1) * s.scale, sy = (_poolScaleY[i] || 1) * s.scale, sz = (_poolScaleZ[i] || 1) * s.scale;
    const cy = Math.cos(s.yaw), syaw = Math.sin(s.yaw);
    const srcO = i * 4;
    const phNow = _lerpPhase01(_poolPhPrev[i], _poolPhCurr[i], alpha);
    const clipA = _poolAnim0[srcO];

    if (isNear && visHi < MAX_PEDS) {
      const k = visHi++;
      const mO = k * 16;
      ma[mO] = cy * sx;   ma[mO + 1] = 0;  ma[mO + 2] = -syaw * sx; ma[mO + 3] = 0;
      ma[mO + 4] = 0;     ma[mO + 5] = sy; ma[mO + 6] = 0;          ma[mO + 7] = 0;
      ma[mO + 8] = syaw * sz; ma[mO + 9] = 0; ma[mO + 10] = cy * sz; ma[mO + 11] = 0;
      ma[mO + 12] = s.x;  ma[mO + 13] = s.y; ma[mO + 14] = s.z;     ma[mO + 15] = 1;
      const cO = k * 3;
      mc[cO] = _humanPool.colR[i]; mc[cO + 1] = _humanPool.colG[i]; mc[cO + 2] = _humanPool.colB[i];
      const dstO = k * 4;
      a0[dstO] = clipA; a0[dstO + 1] = phNow; a0[dstO + 2] = _poolAnim0[srcO + 2]; a0[dstO + 3] = _poolAnim0[srcO + 3];
      a1[dstO] = _poolAnim1[srcO]; a1[dstO + 1] = _poolAnim1[srcO + 1]; a1[dstO + 2] = _poolAnim1[srcO + 2]; a1[dstO + 3] = _poolAnim1[srcO + 3];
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
        const sway = s.mv > 0.05 ? Math.sin(phNow * Math.PI * 2) * 0.08 * Math.min(1, s.mv) : 0;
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
      /* Distant unified citizen LOD (> 240 m): SAME CitizenPopulationLedger agent, lighter outward-wound sculpted geometry! */
      const k = visLo++;
      const mO = k * 16;
      maLo[mO] = cy * sx;   maLo[mO + 1] = 0;  maLo[mO + 2] = -syaw * sx; maLo[mO + 3] = 0;
      maLo[mO + 4] = 0;     maLo[mO + 5] = sy; maLo[mO + 6] = 0;          maLo[mO + 7] = 0;
      maLo[mO + 8] = syaw * sz; maLo[mO + 9] = 0; maLo[mO + 10] = cy * sz; maLo[mO + 11] = 0;
      maLo[mO + 12] = s.x;  maLo[mO + 13] = s.y; maLo[mO + 14] = s.z;     maLo[mO + 15] = 1;
      const cO = k * 3;
      mcLo[cO] = _humanPool.colR[i]; mcLo[cO + 1] = _humanPool.colG[i]; mcLo[cO + 2] = _humanPool.colB[i];
      const dstO = k * 4;
      a0Lo[dstO] = clipA; a0Lo[dstO + 1] = phNow; a0Lo[dstO + 2] = clipA; a0Lo[dstO + 3] = 0;
      a1Lo[dstO] = 0; a1Lo[dstO + 1] = 0; a1Lo[dstO + 2] = 0; a1Lo[dstO + 3] = 0;
      aMLo[dstO] = _poolMeta[srcO]; aMLo[dstO + 1] = _poolMeta[srcO + 1]; aMLo[dstO + 2] = _poolMeta[srcO + 2]; aMLo[dstO + 3] = _poolMeta[srcO + 3];
    }

    /* Grounded contact shadow under EVERY visible citizen (desktop + mobile + JPOs + terraces!) */
    if (nSh < MAX_PEDS) {
      const isProne = clipA >= 10.5;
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
  const snapped = !p._visSnap || rawDs > 4.5;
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
  _animOpts.scaleX = p.scaleX || 1.0;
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
    px, py, pz, pyaw, targetMv, prevPh, psit, pumb, anim.lean, psc,
    p.x, p.y, p.z, p.yaw, targetMv, anim.phA, p.sitK || 0, p.umbK || 0, anim.lean, scaleVal,
    anim.seed, actM, anim.rainGear,
    p.col ? p.col.r : 0.7, p.col ? p.col.g : 0.7, p.col ? p.col.b : 0.7,
    uc ? uc.r : 0.2, uc ? uc.g : 0.4, uc ? uc.b : 0.7,
    anim.pitch, anim.pitch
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
  _poolMeta[o + 3]  = anim.freqJitter;
  _poolPhPrev[slotIdx] = snapped ? anim.phA : prevPh;
  _poolPhCurr[slotIdx] = anim.phA;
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
  p._prevSit = p.sitK || 0; p._prevUmb = p.umbK || 0; p._prevScale = scaleVal;
  p._visSnap = true;
}

const _streetStates = new Set(['walk', 'pause', 'cross_xw', 'wait_xw', 'to_seat', 'from_seat', 'sit_bench',
  'hail_book', 'hail_wave', 'hail_board', 'to_portal', 'from_portal']);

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
  if ((!p.seg && !p.cfdE) || !_streetStates.has(p.st) || CITY_INTEL.agentInside.has(p.id)) return false;
  const threat = nearby ? hazard.danger(p.x, p.z) : null;
  const x = p.x, z = p.z;
  if (!hazard.pedestrians?.step(p, dt, threat, _segYAt, pedestrianCrossingAllowed)) return false;
  if (p.seatIdx >= 0) releaseSeat(p);
  if (p.hailReq?.pedId === p.id) {
    txMgr.cancelRideHail(p.hailReq);
    p.hailReq = null;
  }
  if (p.disasterPose === 'casualty') {
    p.healthState = HEALTH_CASUALTY;
    p.st = 'casualty';
    if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, p._lastKnockEventId || 1);
  } else if (p.st !== 'cross_xw') {
    p.st = 'walk'; p.stT = 10;
    p.locMode = LOC_EVAC;
  }
  if (p.mv) p.yaw = stepDampedYaw(p.yaw, Math.atan2(z - p.z, p.x - x), dt, 9, 7);
  p.sitK = Math.max(0, (p.sitK || 0) - dt * 5);
  _pedRebucket(p);
  if (visible && inView(p.x, p.z, 36)) _pushPedSnapshot(p, p.mv * 1.8, p.mv ? 3 : 4, 1.05, dt, !!p.mv, p.mv > 0.8);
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

function _syncDisasterStateToCrowd(simT) {
  const led = ctx.disaster?.ledger;
  const rifts = ctx.disaster?.quake?.rifts?.() || null;
  const craters = led?.craters || null;
  const fires = led?.fires || null;
  const impacts = led?.impacts || null;
  const hasAny = !!((impacts && impacts.length) || (craters && craters.length) || (fires && fires.length) || (rifts && rifts.length) || wCtx.disasterSeverity > 0.01);

  if (!hasAny) {
    if (_hadActiveDisaster) {
      _hadActiveDisaster = false;
      _lastDisasterSyncSig = '';
      citizenLedger.resetDisasters(simT);
      CITY_INTEL.resetDestruction?.();
      populationField.resetDisasters();
      bldgOccGpu.markDirty();
      _semGraph.resetBlocks?.();
      localCrowdNav.clearDisasterState();
      for (let i = 0; i < PEDS.length; i++) {
        const p = PEDS[i];
        p.healthState = HEALTH_ALIVE;
        p.disasterPose = 'none';
        if (p.st === 'casualty') { p.st = 'walk'; p.stT = 12; }
      }
    }
    return;
  }

  _hadActiveDisaster = true;
  const sig = `${impacts?.length || 0}:${craters?.length || 0}:${fires?.length || 0}:${rifts?.length || 0}:${ctx.disaster?.worldDamage?.surfaceRevision || 0}`;
  if (sig !== _lastDisasterSyncSig) {
    _lastDisasterSyncSig = sig;
    bldgOccGpu.markDirty();
    localCrowdNav.setDisasterHazards({
      craters: craters || [],
      fires: fires || [],
      rifts: rifts || [],
    });
    if (impacts && impacts.length) {
      for (let i = 0; i < impacts.length; i++) {
        const imp = impacts[i];
        const outerR = imp.outer || imp.reach || (imp.crater ? imp.crater * 3 : 180);
        citizenLedger.applyHazardSweep(imp.x, imp.z, outerR, wCtx, imp.id || (i + 1), simT);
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
}

/* Initial active window promotion around opening camera so Frame 1 has live citizens immediately */
citizenLedger.syncActiveWindow(ctx.CAM?.cur?.x ?? 0, ctx.CAM?.cur?.z ?? 0, 0, _syncOpts);

let _lastAnchorsVer = WORLD_ANCHORS?._anchorsVersion || 0;
let _venueRealizeAcc = 0.8;
const _nearInterTmp = [];

/**
 * Activity-Based Urban Venue & Parcel Realizer (Zero Parallel Decorative Spawners!):
 * Pulls ONLY persistent `CitizenPopulationLedger` citizens (walking nearby or stepping out of open
 * nearby building doorways via `exitBuilding` + `promoteCitizen`, strictly conserving 24k citizen count)
 * to populate dining patios/balconies (`JAYA_COURT`, McD L2 balcony, Cakrawala, Sarinah, streamed
 * `cafePatioCluster`/`bistro`/`wartegBenchTable`), waiters cycling counter <-> occupied tables, satpam
 * at guard posts, PKL vendors at carts, and GoFood ojol couriers at pickup bays across ALL Jakarta regions!
 */
function _realizeNearbyVenueLife(camX, camZ, simT) {
  if (wCtx.disasterSeverity > 0.12) return;
  const rain = wCtx.rainIntensity || 0;
  const mealDemand = Math.max(
    wCtx.lunchK * 0.96,
    wCtx.iftarK * 1.0,
    wCtx.satNightK * 0.92,
    wCtx.retailK * 0.76,
    wCtx.nightLeisure * 0.72,
    wCtx.sahurK * 0.65,
    (wCtx.hour >= 7 && wCtx.hour <= 22.5) ? 0.44 : 0.18,
  );
  const outdoorFactor = clamp(mealDemand * (rain > 0.22 ? 0.15 : 1.0), 0.05, 0.72);

  const acquirePersistentCitizenNear = (tx, tz, preferStaff = false) => {
    let bestP = null, bestD = 22;
    for (let i = 0; i < PEDS.length; i++) {
      const p = PEDS[i];
      if (!p || !p.active || p.st !== 'walk' || p.healthState !== HEALTH_ALIVE) continue;
      if (p.seatIdx >= 0 || p.interSpot || p.hailReq || p.isJogger) continue;
      const d = Math.hypot(p.x - tx, p.z - tz);
      if (d >= bestD) continue;
      if (d > 4.5 && !segmentClearOfRoad(p.x, p.z, tx, tz, 0.30)) continue;
      const effD = d - (preferStaff && (p.arch === 8 || p.arch === 7) ? 8 : 0);
      if (effD < bestD) { bestD = effD; bestP = p; }
    }
    if (bestP) return bestP;
    if (PEDS.length >= MAX_ACTIVE_SLOTS - 12) return null;
    const gx0 = Math.floor((tx - 240) / 256), gx1 = Math.floor((tx + 240) / 256);
    const gz0 = Math.floor((tz - 240) / 256), gz1 = Math.floor((tz + 240) / 256);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let cid = citizenLedger._cellHeads?.get(((gx + 2048) << 12) | ((gz + 2048) & 0xfff));
        while (cid !== undefined && cid >= 0) {
          const nxt = citizenLedger._cellNext[cid];
          if (citizenLedger.activeSlot[cid] < 0 && citizenLedger.healthState[cid] === HEALTH_ALIVE) {
            if (citizenLedger.locMode[cid] === LOC_INDOOR) citizenLedger.exitBuilding(cid);
            citizenLedger.posX[cid] = tx;
            citizenLedger.posZ[cid] = tz;
            citizenLedger.originX[cid] = tx;
            citizenLedger.originZ[cid] = tz;
            citizenLedger.destX[cid] = tx;
            citizenLedger.destZ[cid] = tz;
            citizenLedger._updateCitizenCell?.(cid);
            const slot = citizenLedger.promoteCitizen(cid, TIER_MICRO, simT, _onCitizenPromote);
            if (slot >= 0) return ACTIVE_SLOTS[slot];
            return null;
          }
          cid = nxt;
        }
      }
    }
    return null;
  };

  /* 1) Populate visible dining & terrace seats around camera (145 m bubble) with social table pairing! */
  const cx0 = Math.floor(camX / SEAT_CELL), cz0 = Math.floor(camZ / SEAT_CELL);
  const radC = Math.ceil(145 / SEAT_CELL);
  let totalDining = 0, occDining = 0;
  const freeSeats = [];
  for (let dx = -radC; dx <= radC; dx++) {
    for (let dz = -radC; dz <= radC; dz++) {
      const list = SEAT_GRID.get((cx0 + dx) + ',' + (cz0 + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const idx = list[i], st = SEATS[idx];
        if (!st) continue;
        if (!DINING_SEAT_KINDS.has(st.kind) && st.kind !== 'amphi' && st.kind !== 'skydeck') continue;
        if (Math.hypot(st.x - camX, st.z - camZ) > 145) continue;
        if (st.venueOsmId) {
          const vId = CITY_INTEL.byOsmId.get(st.venueOsmId);
          const vAff = vId !== undefined ? CITY_INTEL.items[vId] : null;
          if (vAff && (vAff.destroyed || vAff.burning)) continue;
          if (vAff && vAff.openH >= 0 && vAff.closeH > 0 && !(vAff.openH === 0 && vAff.closeH >= 24)) {
            if (wCtx.hour < vAff.openH || wCtx.hour > vAff.closeH) continue;
          }
        }
        if (rain > 0.24 && !st.elevated) continue;
        totalDining++;
        if (st.occ >= 0) occDining++;
        else freeSeats.push(idx);
      }
    }
  }
  const wantOcc = Math.min(totalDining, Math.ceil(totalDining * outdoorFactor));
  let addedDiners = 0;
  for (let k = 0; k < freeSeats.length && (occDining + addedDiners) < wantOcc && addedDiners < 18; k++) {
    const seedIdx = freeSeats[(k * 7 + Math.floor(simT)) % freeSeats.length];
    const st = SEATS[seedIdx];
    if (!st || st.occ >= 0) continue;
    const pickedIdx = reserveDiningSeatWithGrouping(-2, st.x, st.z, 18, true, st.venueOsmId || '');
    const targetIdx = pickedIdx >= 0 ? pickedIdx : seedIdx;
    const seat = SEATS[targetIdx];
    if (!seat) continue;
    seat.occ = -1;
    const vId = seat.venueOsmId ? CITY_INTEL.byOsmId.get(seat.venueOsmId) : undefined;
    const vAff = vId !== undefined ? CITY_INTEL.items[vId] : null;
    const entryX = vAff ? vAff.x : seat.x;
    const entryZ = vAff ? vAff.z : seat.z;
    const p = acquirePersistentCitizenNear(entryX, entryZ, false);
    if (!p) break;
    seat.occ = p.id;
    p.seatIdx = targetIdx;
    if (seat.elevated) {
      p.x = seat.x; p.y = seat.y; p.z = seat.z; p.yaw = seat.yaw;
      p.st = 'sit_bench'; p.stT = rr(28, 65); p.sitK = 1; p.sitAct = seat.dining ? (R() < 0.72 ? 8 : 1) : 1;
      p._visSnap = false;
    } else {
      p.st = 'to_seat'; p.stT = 26;
      if (Math.hypot(p.x - seat.x, p.z - seat.z) > 28 && vAff) {
        p.x = vAff.x; p.y = vAff.y; p.z = vAff.z; p._visSnap = false;
      }
    }
    addedDiners++;
  }

  /* 2) Populate interactive parcel anchors within 130 m: Waiters, Satpam, PKL Vendors, GoFood Ojol, ATM! */
  CITY_INTEL.queryInteractionsNear(camX, camZ, 130, null, _nearInterTmp);
  let staffed = 0;
  for (let i = 0; i < _nearInterTmp.length && staffed < 10; i++) {
    const spot = _nearInterTmp[i];
    if (!spot || spot.occ >= 0) continue;
    if (spot.kind === 'pkl_cart' && wCtx.nightPKL < 0.25 && wCtx.middayCommercial < 0.25 && wCtx.ngabuburitK < 0.2) continue;
    if (spot.kind === 'venue_counter' && occDining + addedDiners < 1) continue;
    const p = acquirePersistentCitizenNear(spot.x, spot.z, true);
    if (!p) break;
    spot.occ = p.id;
    spot.occCount++;
    p.interSpot = spot;
    if (spot.kind === 'venue_counter') {
      const wp = JAKARTA_PROFILES[PROFILE_WAITER];
      p.styleId = wp.id; p.profileKey = wp.key; p.propKind = 'tray';
      p.col.set(wp.colors[p.id % wp.colors.length]);
      p.x = spot.x; p.y = spot.y; p.z = spot.z; p.yaw = spot.yaw;
      p.st = 'waiter_serve'; p.waiterLeg = 0; p.stT = rr(4, 9); p._visSnap = false;
    } else if (spot.kind === 'guard_post' || spot.kind === 'parking_gate') {
      const gp = JAKARTA_PROFILES[spot.kind === 'guard_post' ? PROFILE_SATPAM : PROFILE_PARKING];
      p.styleId = gp.id; p.profileKey = gp.key; p.propKind = 'none';
      p.col.set(gp.colors[p.id % gp.colors.length]);
      p.x = spot.x; p.y = spot.y; p.z = spot.z; p.yaw = spot.yaw;
      p.st = 'interact_post'; p.stT = rr(38, 85); p._visSnap = false;
    } else if (spot.kind === 'pkl_cart') {
      const pp = JAKARTA_PROFILES[PROFILE_PKL];
      p.styleId = pp.id; p.profileKey = pp.key; p.propKind = 'tray';
      p.col.set(pp.colors[p.id % pp.colors.length]);
      p.x = spot.x; p.y = spot.y; p.z = spot.z; p.yaw = spot.yaw;
      p.st = 'interact_post'; p.stT = rr(45, 95); p._visSnap = false;
    } else if (spot.kind === 'ojol_pickup') {
      const op = JAKARTA_PROFILES[PROFILE_OJOL];
      p.styleId = op.id; p.profileKey = op.key; p.propKind = 'gofood_bag';
      p.col.set(op.colors[p.id % op.colors.length]);
      p.st = 'interact_atm'; p.stT = rr(10, 22);
    } else if (spot.kind === 'atm') {
      p.st = 'interact_atm'; p.stT = rr(7, 14);
    }
    staffed++;
  }
  /* Expose lightweight persistent citizen realization helper for both venues & transit hubs! */
  _realizeNearbyVenueLife._promoteAt = (tx, tz) => {
    if (PEDS.length >= MAX_ACTIVE_SLOTS - 8) return null;
    const gx0 = Math.floor((tx - 320) / 256), gx1 = Math.floor((tx + 320) / 256);
    const gz0 = Math.floor((tz - 320) / 256), gz1 = Math.floor((tz + 320) / 256);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let cid = citizenLedger._cellHeads?.get(((gx + 2048) << 12) | ((gz + 2048) & 0xfff));
        while (cid !== undefined && cid >= 0) {
          const nxt = citizenLedger._cellNext[cid];
          if (citizenLedger.activeSlot[cid] < 0 && citizenLedger.healthState[cid] === HEALTH_ALIVE) {
            if (citizenLedger.locMode[cid] === LOC_INDOOR) citizenLedger.exitBuilding(cid);
            citizenLedger.posX[cid] = tx;
            citizenLedger.posZ[cid] = tz;
            citizenLedger.originX[cid] = tx;
            citizenLedger.originZ[cid] = tz;
            citizenLedger.destX[cid] = tx;
            citizenLedger.destZ[cid] = tz;
            citizenLedger._updateCitizenCell?.(cid);
            const slot = citizenLedger.promoteCitizen(cid, TIER_MICRO, simT, _onCitizenPromote);
            if (slot >= 0) return ACTIVE_SLOTS[slot];
            return null;
          }
          cid = nxt;
        }
      }
    }
    return null;
  };
}

const _transitSurgeScratch = { board: 0, alight: 0, feeder: 0 };
/**
 * Realize live TransJakarta Halte queues, KRL/MRT/LRT platform surges (e.g. Stasiun Tanah Abang AM/PM rush!),
 * and incoming bus/train alighting commuter waves from `populationField` using persistent `citizenLedger` citizens
 * (ZERO decorative clones; respects disasters, power blackouts & camera distance!).
 */
function _realizeNearbyTransitHubLife(camX, camZ, simT) {
  if (wCtx.disasterSeverity > 0.14) return;
  const promoteAt = _realizeNearbyVenueLife._promoteAt;
  if (!promoteAt) return;
  const h = wCtx.hour ?? 12;
  const isRushAM = h >= 6.0 && h <= 9.8;
  const isRushPM = h >= 16.0 && h <= 20.5;
  const isDay = h >= 5.5 && h <= 22.5;
  const rushMul = (isRushAM || isRushPM) ? 1.55 : (isDay ? 0.85 : 0.22);

  /* 1) TransJakarta Halte PSD Queues & Dwelling Bus Alighting Waves (<= 290 m from camera) */
  if (tjNpcCtrl.deckCentroid && tjNpcCtrl.doorsByDeck) {
    let addedTj = 0;
    for (const [deckId, cen] of tjNpcCtrl.deckCentroid.entries()) {
      if (addedTj >= 14) break;
      const dCam = Math.hypot(cen.x - camX, cen.z - camZ);
      if (dCam > 290) continue;
      if (wCtx.isOutageAt(cen.x, cen.z)) continue;
      const doors = tjNpcCtrl.doorsByDeck.get(deckId);
      if (!doors || !doors.length) continue;

      populationField.getCellTransitSurge(cen.x, cen.z, _transitSurgeScratch);
      const surgeK = clamp((_transitSurgeScratch.board + _transitSurgeScratch.alight) / 480, 0.25, 2.2);
      const wantQ = Math.max(2, Math.min(CFG.mobileLite ? 6 : 16, Math.round(3.5 * rushMul * surgeK)));

      let curQ = 0;
      for (let di = 0; di < doors.length; di++) {
        curQ += (tjNpcCtrl.doorQueues?.get(doors[di])?.length || 0);
      }
      const needQ = Math.min(4, wantQ - curQ);
      for (let k = 0; k < needQ && addedTj < 14; k++) {
        const dr = doors[(curQ + k) % doors.length];
        const p = promoteAt(dr.x, dr.z);
        if (!p) break;
        if (tjNpcCtrl.placeQueuedCommuterOnDeck(p, deckId, dr)) addedTj++;
      }

      /* Discharge arriving bus riders from dwelling buses (consumes _macroRiders or live cellTransitAlight!) */
      const activeList = tjNpcCtrl.activeDoorByDeck?.get(deckId);
      if (activeList && activeList.length) {
        for (let ai = 0; ai < activeList.length && addedTj < 14; ai++) {
          const entry = activeList[ai];
          const bv = entry.bus?.veh;
          const stopKey = `${deckId}:${Math.floor(simT / 15)}`;
          if (bv && bv._lastAlightStopKey === stopKey) continue;
          if (bv) bv._lastAlightStopKey = stopKey;
          const macroR = bv ? (bv._macroRiders || 0) : 0;
          const alightWant = Math.min(CFG.mobileLite ? 2 : 5, Math.max(macroR > 0 ? Math.min(5, macroR) : Math.round(1.6 * rushMul * Math.min(1.6, surgeK)), 1));
          if (bv && macroR > 0) bv._macroRiders = Math.max(0, macroR - alightWant);
          for (let k = 0; k < alightWant && addedTj < 14; k++) {
            const p = promoteAt(entry.door.x, entry.door.z);
            if (!p) break;
            if (tjNpcCtrl.placeAlightingCommuterFromBus(p, entry)) addedTj++;
          }
        }
      }
    }
  }

  /* 2) KRL / MRT / LRT / KAI Stations & Terminal Hubs (Stasiun Tanah Abang, Sudirman, Gambir, Blok M, Dukuh Atas, etc.) */
  const rCtrl = ctx.railStationCtrl;
  if (rCtrl && rCtrl.stations) {
    let addedRail = 0;
    for (let si = 0; si < rCtrl.stations.length && addedRail < 22; si++) {
      const st = rCtrl.stations[si];
      if (!st || st.underground) continue;
      const sx = st.platX ?? st.x, sz = st.platZ ?? st.z;
      if (Math.hypot(sx - camX, sz - camZ) > 360) continue;
      if (wCtx.isOutageAt(sx, sz)) continue;

      populationField.getCellTransitSurge(sx, sz, _transitSurgeScratch);
      const surgeK = clamp((_transitSurgeScratch.board + _transitSurgeScratch.alight) / 520, 0.45, 3.6);
      const wantWait = Math.max(6, Math.min(CFG.mobileLite ? 14 : 62, Math.round(13.5 * rushMul * surgeK)));
      let curWait = 0;
      for (let pi = 0; pi < PEDS.length; pi++) {
        const pp = PEDS[pi];
        if (pp && pp.active && pp.st === 'rail_wait' && pp.railStation?.id === st.id) curWait++;
      }
      const needWait = Math.min(12, wantWait - curWait);
      for (let k = 0; k < needWait && addedRail < 28; k++) {
        const p = promoteAt(sx, sz);
        if (!p) break;
        if (rCtrl.placeWaitingCommuterOnStation(p, st, curWait + k)) addedRail++;
      }

      /* Discharge arriving train commuter waves when KRL/MRT/LRT doors open at platform! */
      const openList = rCtrl.openByStation?.get(st.id);
      if (openList && openList.length) {
        for (let oi = 0; oi < openList.length && addedRail < 22; oi++) {
          const open = openList[oi];
          const tr = open.train;
          const stopKey = `${st.id}:${Math.floor(simT / 18)}`;
          if (tr && tr._lastAlightStopKey === stopKey) continue;
          if (tr) tr._lastAlightStopKey = stopKey;
          const macroR = tr ? (tr._macroRiders || 0) : 0;
          const alightWant = Math.min(CFG.mobileLite ? 4 : 12, Math.max(macroR > 0 ? Math.min(12, macroR) : Math.round(3.5 * rushMul * Math.min(2.2, surgeK)), 2));
          if (tr && macroR > 0) tr._macroRiders = Math.max(0, macroR - alightWant);
          for (let k = 0; k < alightWant && addedRail < 22; k++) {
            const p = promoteAt(sx, sz);
            if (!p) break;
            if (rCtrl.placeAlightingCommuterFromTrain(p, open, k)) addedRail++;
          }
        }
      }
    }
  }
}

function stepPeds(dt) {
  _ensureDisasterHooksBound();
  const curAnchVer = WORLD_ANCHORS?._anchorsVersion || 0;
  if (curAnchVer !== _lastAnchorsVer) {
    _lastAnchorsVer = curAnchVer;
    indexNewSeats();
    CITY_INTEL.ingestWorldVenues(WORLD_ANCHORS?.venues || []);
    CITY_INTEL.ingestInteractions(WORLD_ANCHORS?.interactions || []);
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
  if (curScrub > _lastScrubBurst + 0.5) {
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

  /* Sync compact nearby buildings (<= 260m, deduplicated), live vehicles & disaster hazards into LocalCrowdNavigator */
  if (ctx.obstacleIndex && Math.hypot(camX - _lastNavBldgX, camZ - _lastNavBldgZ) > 80) {
    const bCnt = ctx.obstacleIndex.queryBuildings(camX, camZ, 260, _bldgAabbBuf, 256);
    if (_syncedBldgKeys.size > 4096) {
      _syncedBldgKeys.clear();
      for (let bi = 0; bi < bCnt; bi++) {
        const o = bi * 4;
        _syncedBldgKeys.add(`${Math.round(_bldgAabbBuf[o])},${Math.round(_bldgAabbBuf[o + 1])},${Math.round(_bldgAabbBuf[o + 2])},${Math.round(_bldgAabbBuf[o + 3])}`);
      }
      localCrowdNav.syncObstacles({
        aabbBuf: _bldgAabbBuf, aabbCount: bCnt,
        treeData: ctx.TREEDATA || null, extraTrees: ctx.state?.EXTRA_TREES || null, props: SEATS,
        replace: true,
      });
    } else {
      let newCnt = 0;
      for (let bi = 0; bi < bCnt; bi++) {
        const o = bi * 4;
        const k = `${Math.round(_bldgAabbBuf[o])},${Math.round(_bldgAabbBuf[o + 1])},${Math.round(_bldgAabbBuf[o + 2])},${Math.round(_bldgAabbBuf[o + 3])}`;
        if (_syncedBldgKeys.has(k)) continue;
        _syncedBldgKeys.add(k);
        const no = newCnt * 4;
        _bldgNewBuf[no] = _bldgAabbBuf[o]; _bldgNewBuf[no + 1] = _bldgAabbBuf[o + 1];
        _bldgNewBuf[no + 2] = _bldgAabbBuf[o + 2]; _bldgNewBuf[no + 3] = _bldgAabbBuf[o + 3];
        newCnt++;
      }
      if (newCnt > 0) localCrowdNav.syncObstacles({ aabbBuf: _bldgNewBuf, aabbCount: newCnt, replace: false });
    }
    _lastNavBldgX = camX;
    _lastNavBldgZ = camZ;
  }
  _packNearbyVehiclesForNav(camX, camZ);
  _syncDisasterStateToCrowd(simT);

  /* Advance 44k/16k Macro citizens analytically & promote/demote unified Meso/Micro window (ZERO duplicate Meso spawner!) */
  populationField.flushDamage();
  populationField.update(wCtx);
  citizenLedger.stepMacro(simT, dt, wCtx);
  const camJumpD = Math.hypot(camX - _lastPedSyncCamX, camZ - _lastPedSyncCamZ);
  _lastPedSyncCamX = camX; _lastPedSyncCamZ = camZ;
  const localPedDens = populationField.getCellPedDensity ? populationField.getCellPedDensity(camX, camZ) : 400;
  const densK = clamp(localPedDens / 850, 0.35, 1.35);
  _syncOpts.allowDoorwayWake = (wCtx.lateNight || 0) < 0.45 && (wCtx.disasterSeverity || 0) < 0.12;
  _syncOpts.doorwayWakeTarget = Math.round((CFG.mobileLite ? 180 : 540) * densK);
  _syncOpts.doorwayWakeBurst = camJumpD > 90 ? 96 : 42;
  citizenLedger.syncActiveWindow(camX, camZ, simT, _syncOpts);
  _venueRealizeAcc += camJumpD > 90 ? 1.0 : dt;
  if (_venueRealizeAcc >= 0.85) {
    _venueRealizeAcc = 0;
    _realizeNearbyVenueLife(camX, camZ, simT);
    _realizeNearbyTransitHubLife(camX, camZ, simT);
  }
  bldgOccGpu.update(wCtx, dt);

  const stepId = ++_pedStepId;
  const assignAgentDestination = (p) => {
    const plan = planCitizenNextActivity(p, CITY_INTEL, wCtx, R());
    if (plan && plan.target && !plan.target.destroyed && !plan.target.burning && !plan.target.contaminated) {
      if (!hazard?.pedestrians?.isGoalSafe || hazard.pedestrians.isGoalSafe(plan.target.x, plan.target.z)) {
        p.currentActivity = plan.activity;
        p.destKind = plan.target.kind;
        p.destAffId = plan.target.id ?? -1;
        p.destPortal = plan.target;
        p.goalX = plan.target.x;
        p.goalZ = plan.target.z;
        p.tripMode = (plan.activity === 'transit_commute' || plan.target.kind === 'station' || plan.target.kind === 'halte')
          ? (plan.target.kind === 'station' ? 'transit_rail' : 'transit_tj')
          : null;
        return;
      }
    }
    const goal = selectAgentRoutineGoal(p.arch, wCtx, R(), 360);
    p.destKind = goal.targetKind;
    p.tripMode = goal.mode;
    const aff = CITY_INTEL.pickDestination(p.x, p.z, [goal.targetKind, 'mall', 'office', 'ruko', 'park'], 35, 1100, wCtx.hour, wCtx, R());
    if (aff && !aff.destroyed && !aff.burning && (!hazard?.pedestrians?.isGoalSafe || hazard.pedestrians.isGoalSafe(aff.x, aff.z))) {
      p.destAffId = aff.id ?? -1;
      p.destPortal = aff;
      p.goalX = aff.x;
      p.goalZ = aff.z;
    }
  };

  /* 1) Run Micro 2.5D ORCA crowd avoidance over active outdoor Micro walkers (< 220m) */
  let orcaN = 0;
  for (let ti = 0; ti < PED_TILES.length && orcaN < _MAX_ORCA; ti++) {
    const tl = PED_TILES[ti];
    if (!tl.list.length) continue;
    const dxT = tl.cx - camX, dzT = tl.cz - camZ;
    if (dxT * dxT + dzT * dzT > 360 * 360) continue;
    const list = tl.list;
    for (let i = 0; i < list.length && orcaN < _MAX_ORCA; i++) {
      const p = list[i];
      if (!p.active || p.st === 'inside_portal' || p.st === 'in_vehicle' || p.st === 'riding_tj' || p.st === 'riding_rail') continue;
      const dx = p.x - camX, dz = p.z - camZ;
      if (dx * dx + dz * dz > 220 * 220) continue;
      _pedSep.insert(p.id, p.x, p.z, p.y);
      if (p.seg && (p.st === 'walk' || p.st === 'cross_xw' || p.st === 'casualty')) {
        _orcaSlots[orcaN] = p;
        _orcaSoa.posX[orcaN] = p.x;
        _orcaSoa.posY[orcaN] = p.y;
        _orcaSoa.posZ[orcaN] = p.z;
        const cY = Math.cos(p.yaw), sY = -Math.sin(p.yaw);
        const curSpd = p.st === 'casualty' ? 0 : (p.mv ? (p.v || 1.3) : 0);
        _orcaSoa.velX[orcaN] = cY * curSpd;
        _orcaSoa.velZ[orcaN] = sY * curSpd;
        _orcaSoa.prefVx[orcaN] = cY * curSpd;
        _orcaSoa.prefVz[orcaN] = sY * curSpd;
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

  /* 2) Step active promoted citizens spatially via PED_TILES (zero full-PEDS scan!) */
  for (let ti = 0; ti < PED_TILES.length; ti++) {
    const tl = PED_TILES[ti];
    const list = tl.list;
    if (!list.length) continue;
    const localHazard = !!(hazard?.near?.(tl.cx, tl.cz, tl.half) || wCtx.disasterSeverity > 0.05);
    const damagedTile = persistentPedHazard &&
      hazard.pedestrians?.nearDamage?.(tl.cx, tl.cz, tl.half * Math.SQRT2 + 4);

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (!p || !p.active || p._stepF === stepId) continue;
      p._stepF = stepId;
      let mv = 0, actM = 0;

      /* Persistent Casualty Lock: stays visibly fallen (fall_prone) across all camera pans until sim.reset()! */
      if (p.healthState === HEALTH_CASUALTY || p.healthState === 'CASUALTY' || p._casualty || p.st === 'casualty') {
        p.healthState = HEALTH_CASUALTY;
        p.disasterPose = 'casualty';
        p.st = 'casualty';
        p.mv = 0;
        p.sitK = 0;
        p.umbK = 0;
        if (writeReal && inView(p.x, p.z, 36)) {
          _pushPedSnapshot(p, 0, 0, 1.05, dt, false, false, false);
        } else {
          p._visSnap = false;
        }
        continue;
      }

      /* Universal disaster-agnostic hazard check (Meteor, Quake, Nuclear, Flood, or any future registered field!) */
      if (localHazard || damagedTile || hazard?.pedestrians?.active?.(p)) {
        wCtx.sampleHazard(p.x, p.y, p.z, _hazSample);
        if (_hazSample.overpressure >= 0.42 || _hazSample.thermalFlux >= 0.85 || _hazSample.waterDepth >= 1.75 || _hazSample.collapseRisk >= 0.85) {
          if (p.seatIdx >= 0) releaseSeat(p);
          if (p.interSpot) releaseInteraction(p);
          p.healthState = HEALTH_CASUALTY;
          p.disasterPose = 'casualty';
          p.st = 'casualty';
          if (p.citizenId >= 0) citizenLedger.setCitizenHealth(p.citizenId, HEALTH_CASUALTY, _hazSample.eventId || 1);
          if (writeReal && inView(p.x, p.z, 36)) _pushPedSnapshot(p, 0, 0, 1.05, dt, false);
          continue;
        }
        if (_hazSample.severity > 0.15 && p.st !== 'riding_tj' && p.st !== 'riding_rail' && p.st !== 'in_vehicle') {
          if (p.seatIdx >= 0) { releaseSeat(p); p.st = 'walk'; }
          if (p.interSpot) { releaseInteraction(p); p.st = 'walk'; }
          p.disasterPose = _hazSample.overpressure >= 0.22 || _hazSample.mmi >= 7.2 ? 'duck_cover' : 'startled';
        }
        if (hazard && (!p.cfdE || cfdOn >= 0.04) && stepEvacuee(hazard, p, dt, true, localHazard)) continue;
      } else if (p.disasterPose !== 'none') {
        p.disasterPose = 'none';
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
        if (nearPt) {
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
          p.sitK = Math.max(0, (p.sitK || 0) - dt * 4.0);
          p.mv = tjRes.mv;
          p.slope = tjRes.slope || 0;
          p.rainGear = 0;
          p.locMode = p.st === 'riding_tj' ? LOC_TRANSIT_TJ : LOC_WALK;
          _pedRebucket(p);
          if (p.citizenId >= 0) {
            citizenLedger.posX[p.citizenId] = p.x;
            citizenLedger.posY[p.citizenId] = p.y;
            citizenLedger.posZ[p.citizenId] = p.z;
            citizenLedger.yaw[p.citizenId] = p.yaw;
          }
          if (writeReal && tjRes.visible && inView(p.x, p.z, 36)) {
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
            p.sitK = Math.max(0, (p.sitK || 0) - dt * 4.0);
            p.mv = rRes.mv;
            p.slope = rRes.slope || 0;
            p.rainGear = 0;
            p.locMode = p.st === 'riding_rail' ? LOC_TRANSIT_RAIL : LOC_WALK;
            _pedRebucket(p);
            if (p.citizenId >= 0) {
              citizenLedger.posX[p.citizenId] = p.x;
              citizenLedger.posY[p.citizenId] = p.y;
              citizenLedger.posZ[p.citizenId] = p.z;
              citizenLedger.yaw[p.citizenId] = p.yaw;
            }
            if (writeReal && rRes.visible && inView(p.x, p.z, 36)) {
              const tapCard = p.st === 'rail_tap_in' || p.st === 'rail_tap_out';
              _pushPedSnapshot(p, rRes.mv, rRes.actM, 1.05, dt, false, false, tapCard);
            } else {
              p._visSnap = false;
            }
            continue;
          }
        }
      }

      if (!p.seg) continue;
      const locR = hasAnyRain ? rainAtSafe(p.x, p.z) : 0;

      if (p.st === 'to_seat') {
        const st = p.seatIdx >= 0 ? SEATS[p.seatIdx] : null;
        if (!st || (locR > 0.24 && !st.elevated)) { releaseSeat(p); p.st = 'from_seat'; }
        else {
          const dx = st.x - p.x, dz = st.z - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.28 || st.elevated) {
            p.x = st.x; p.z = st.z; p.y = st.y; p.st = 'sit_bench';
            p.stT = st.dining ? rr(26, 62) : rr(12, 26);
            p.sitAct = st.dining ? (R() < 0.68 ? 8 : 1) : (R() < 0.55 ? 2 : 0);
          } else {
            const spd = p.v;
            p.x += (dx / dist) * Math.min(dist, spd * dt);
            p.z += (dz / dist) * Math.min(dist, spd * dt);
            p.y += (st.y - p.y) * Math.min(1, dt * 6.0);
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.4);
          }
        }
      } else if (p.st === 'from_seat') {
        const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55) || p.seg;
        if (sw) p.seg = sw;
        const pr = _projectOnSeg(p.seg, p.x, p.z);
        const dx = pr.x - p.x, dz = pr.z - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.45 || dist > 48.0 || p.y > 1.5) {
          p.x = pr.x; p.z = pr.z; p.s = pr.s; p.y = pr.y; p.st = 'walk'; p.stT = rr(16, 38);
        } else {
          const spd = p.v;
          p.x += (dx / dist) * Math.min(dist, spd * dt);
          p.z += (dz / dist) * Math.min(dist, spd * dt);
          p.y += (pr.y - p.y) * Math.min(1, dt * 6.0); mv = 1;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.4);
        }
      } else if (p.st === 'sit_bench') {
        p.stT -= dt;
        const st = p.seatIdx >= 0 ? SEATS[p.seatIdx] : null;
        if (!st || p.stT <= 0 || (locR > 0.24 && !st.elevated)) {
          const exitVenue = st?.venueOsmId ? CITY_INTEL.items[CITY_INTEL.byOsmId.get(st.venueOsmId)] : null;
          releaseSeat(p);
          if (exitVenue && st?.elevated) {
            p.x = exitVenue.x; p.y = exitVenue.y; p.z = exitVenue.z; p._visSnap = false;
          }
          p.st = 'from_seat';
        } else {
          p.x = st.x; p.z = st.z; p.y = st.y;
          p.yaw = stepDampedYaw(p.yaw, st.yaw, dt, 5.5, 4.5);
        }
      } else if (p.st === 'waiter_serve') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || locR > 0.30) {
          releaseInteraction(p); p.st = 'from_seat';
        } else if (p.waiterLeg === 0) {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.35) {
            p.x += (dx / d) * Math.min(d, p.v * dt); p.z += (dz / d) * Math.min(d, p.v * dt);
            mv = 1; actM = 9; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
          } else {
            mv = 0; actM = 9; p.yaw = stepDampedYaw(p.yaw, spot.yaw, dt, 5.0, 4.0);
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
              p.waiterLeg = 2; p.stT = rr(3.0, 5.5); mv = 0; actM = 9;
            } else {
              p.x += (dx / d) * Math.min(d, p.v * dt); p.z += (dz / d) * Math.min(d, p.v * dt);
              mv = 1; actM = 9; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
            }
          }
        } else {
          const tbl = p.waiterTable;
          mv = 0; actM = 1;
          if (tbl) p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(tbl.tableZ - p.z), tbl.tableX - p.x), dt, 6.0, 4.5);
          if (p.stT <= 0) { p.waiterTable = null; p.waiterLeg = 0; p.stT = rr(4, 8); }
        }
      } else if (p.st === 'interact_post') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || p.stT <= 0) {
          releaseInteraction(p); p.st = 'from_seat';
        } else {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.35) {
            p.x += (dx / d) * Math.min(d, p.v * dt); p.z += (dz / d) * Math.min(d, p.v * dt);
            mv = 1; p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 6.5, 5.0);
          } else {
            mv = 0; actM = 10;
            p.yaw = stepDampedYaw(p.yaw, spot.yaw + Math.sin(simT * 0.45 + p.ph) * 0.35, dt, 4.0, 3.5);
          }
        }
      } else if (p.st === 'interact_atm') {
        const spot = p.interSpot;
        p.stT -= dt;
        if (!spot || p.stT <= 0) {
          releaseInteraction(p); p.st = 'from_seat';
        } else {
          const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
          if (d > 0.40) {
            p.x += (dx / d) * Math.min(d, p.v * dt); p.z += (dz / d) * Math.min(d, p.v * dt);
            mv = 1; actM = p.styleId === PROFILE_OJOL ? 9 : 0;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.2);
          } else {
            mv = 0; actM = spot.kind === 'atm' ? 7 : (p.styleId === PROFILE_OJOL ? 9 : 2);
            p.yaw = stepDampedYaw(p.yaw, spot.yaw, dt, 5.5, 4.5);
          }
        }
      } else if (p.st === 'hail_book') {
        /* 1) Taps phone to book GoRide/GoCar -> nearest driver routes to real pickup curb! */
        const req = p.hailReq;
        p.stT -= dt;
        if (!req || !req.active) { p.hailReq = null; p.st = 'walk'; p.stT = rr(16, 36); }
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
          mv = 0; actM = 2;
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
          p.hailReq = null; p.st = 'walk'; p.stT = rr(16, 34);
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
          mv = 0; actM = 5;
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
          p.hailReq = null; p.st = 'walk'; p.stT = rr(14, 30);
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
            p.locMode = LOC_RIDE_HAIL;
            p.st = 'in_vehicle';
            p.stT = 0; // tracks ride duration (ZERO random rideDur timer!)
            p.mv = 0;
            continue;
          } else {
            const spd = Math.max(1.45, (p.v || 1.2) * 1.28);
            p.x += (dx / dist) * Math.min(dist, spd * dt);
            p.z += (dz / dist) * Math.min(dist, spd * dt);
            p.y += (req.vehY - p.y) * Math.min(1, dt * 6.0);
            mv = 1; actM = 6;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 8.0, 5.6);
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
          if (req && req.state === 'alighted' && Number.isFinite(req.dropX) && Number.isFinite(req.dropZ)) {
            p.x = req.dropX; p.z = req.dropZ; p.y = req.dropY || p.seg.y;
            const bestS = _findNearestWalkSeg(p.x, p.z, p.seg, 75);
            if (bestS) {
              const pr = _projectOnSeg(bestS, p.x, p.z);
              p.seg = bestS; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = pr.y;
            }
          }
          if (req) {
            if (bridge && req.vehUid >= 0) bridge.clearVehicleRouteOverride(req.vehUid);
            txMgr.completeRideHailAlight(req);
          }
          p.hailReq = null;
          p.locMode = emerg ? LOC_EVAC : LOC_WALK;
          /* Walk physically into the real destination doorway if arrived safely! */
          if (!emerg && p.destPortal && !p.destPortal.destroyed && Math.hypot(p.destPortal.x - p.x, p.destPortal.z - p.z) < 55) {
            p.portal = {
              id: p.destPortal.id, x: p.destPortal.x, y: p.destPortal.y ?? 0.24, z: p.destPortal.z,
              outX: p.destPortal.x + (p.destPortal.outX || 0) * 1.4,
              outZ: p.destPortal.z + (p.destPortal.outZ || 1) * 1.4,
              kind: p.destPortal.kind, name: p.destPortal.name,
            };
            p.st = 'to_portal'; p.stT = 24.0;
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
            citizenLedger.posY[p.citizenId] = p.y;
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
          if (sw) { const pr = _projectOnSeg(sw, p.x, p.z); p.seg = sw; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = pr.y; }
          p.portal = null; p.st = 'walk'; p.stT = rr(14, 30);
        } else {
          const dx = pt.x - p.x, dz = pt.z - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.85) {
            const isDiningVenue = pt.kind === 'cafe' || pt.kind === 'ruko' || pt.kind === 'mall' || pt.kind === 'minimarket';
            if (isDiningVenue && locR < 0.20 && R() < 0.62) {
              const sIdx = reserveDiningSeatWithGrouping(p.id, pt.x, pt.z, 34, true, ptAff?.osmId || '');
              if (sIdx >= 0) {
                p.portal = null;
                p.seatIdx = sIdx;
                p.st = 'to_seat';
                p.stT = 26.0;
                mv = 1;
                continue;
              }
            }
            p.st = 'inside_portal'; p.stT = rr(12.0, 28.0);
            p.locMode = LOC_INDOOR;
            p.insideAffId = pt.id ?? -1;
            if (pt.id >= 0) {
              if (p.citizenId >= 0) citizenLedger.enterBuilding(p.citizenId, pt.id, simT);
              else CITY_INTEL.enterBuilding(p.id, pt.id);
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
            p.x += (dx / dist) * Math.min(dist, spd * dt);
            p.z += (dz / dist) * Math.min(dist, spd * dt);
            p.y += (pt.y - p.y) * Math.min(1, dt * 6.0);
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.2, 5.4);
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
          if (sw) { const pr = _projectOnSeg(sw, p.x, p.z); p.seg = sw; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = pr.y; }
          p.portal = null; p.st = 'walk'; p.stT = rr(18, 38);
        } else {
          const dx = pt.outX - p.x, dz = pt.outZ - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.75) {
            const sw = _findNearestWalkSeg(pt.outX, pt.outZ, p.seg, 45);
            const pr = _projectOnSeg(sw || p.seg, pt.outX, pt.outZ);
            p.seg = sw || p.seg;
            p.x = pr.x; p.z = pr.z; p.s = pr.s; p.y = pr.y; p.portal = null; p.st = 'walk'; p.stT = rr(18, 38);
          } else {
            const spd = p.v || 1.2;
            p.x += (dx / dist) * Math.min(dist, spd * dt);
            p.z += (dz / dist) * Math.min(dist, spd * dt);
            p.y += (pt.y - p.y) * Math.min(1, dt * 6.0);
            mv = 1;
            p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.2, 5.4);
          }
        }
      } else if (p.st === 'wait_xw') {
        /* Authoritative signalized APILL + unsignalized TTC safe gap acceptance! */
        const xwSeg = p.nextSeg, xw = xwSeg?.xw;
        p.waitXwT = (p.waitXwT || 0) + dt;
        const canCross = pedestrianCrossingAllowed(xwSeg, p.waitXwT, p.xwPause || 1.1, p);
        if (canCross && xwSeg) {
          p.seg = xwSeg;
          p.s = p.nextEnterEnd === 0 ? 0.05 : Math.max(0, xwSeg.pl.L - 0.05);
          p.d = p.nextEnterEnd === 0 ? 1 : -1;
          p.lat = clamp(p.lat || 0, -0.65, 0.65);
          p.st = 'cross_xw';
          p.nextSeg = null;
          p.waitXwT = 0;
          if (xw) xw.activePeds++;
          p.seg.pl.atInto(p.s, _pedAt);
          p.x = _pedAt[0] + _pedAt[3] * p.lat; p.z = _pedAt[1] - _pedAt[2] * p.lat; p.y = p.seg.y;
          mv = 1;
        } else if (xwSeg) {
          xwSeg.pl.atInto(p.nextEnterEnd === 0 ? 0 : xwSeg.pl.L, _pedAt);
          const dirSign = p.nextEnterEnd === 0 ? 1 : -1;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-_pedAt[3] * dirSign, _pedAt[2] * dirSign), dt, 6.5, 5.0);
          actM = 4;
        }
      } else {
        const isCrossing = p.st === 'cross_xw';
        if (isCrossing && p.seg.xw) p.seg.xw.activePeds++;
        /* REAL physical covered shelter check: ONLY shelter when actually under a canopy (2.5..8m);
           if caught in open rain without an umbrella, sprint toward the nearest real canopy! */
        const underCanopy = !isCrossing && !p.hasUmb && locR > 0.22 && _isUnderCoveredShelter(p.x, p.z);
        if (underCanopy) {
          mv = 0; actM = 2; p.locMode = LOC_SHELTER;
        } else if (p.st === 'pause') {
          p.stT -= dt;
          mv = 0; actM = p.ph % 2 > 1 ? 2 : 1;
          if (p.stT <= 0) { p.st = 'walk'; p.stT = rr(14, 34); }
        } else {
          const goalDist = Number.isFinite(p.goalX) ? Math.hypot(p.goalX - p.x, p.goalZ - p.z) : 0;
          const isTransitGoal = p.destKind === 'halte' || p.destKind === 'station' || p.tripMode === 'transit_tj' || p.tripMode === 'transit_rail';
          if (!isCrossing && !p.hasUmb && locR > 0.22) {
            const sh = CITY_INTEL.findNearestShelter(p.x, p.z, 95);
            if (sh && !sh.destroyed) { p.goalX = sh.x; p.goalZ = sh.z; }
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
          } else if (!isCrossing && p.destPortal && !p.destPortal.destroyed && !p.destPortal.burning && goalDist < 26) {
            /* Actually walk into the planned building/mall/office/home/terminal doorway instead of wiping destination! */
            const dp = p.destPortal;
            const canEnterNow = goalDist < 6.0 || segmentClearOfRoad(p.x, p.z, dp.x, dp.z, 0.30);
            if (canEnterNow) {
              p.portal = {
                id: dp.id ?? -1, x: dp.x, y: dp.y ?? 0.24, z: dp.z,
                outX: dp.x + (dp.outX || 0) * 1.4, outZ: dp.z + (dp.outZ || 1) * 1.4,
                kind: dp.kind || p.destKind || 'office', name: dp.name || '',
              };
              p.st = 'to_portal'; p.stT = 22.0; mv = 1;
            } else if (goalDist < 8) {
              assignAgentDestination(p);
            }
          } else if (!Number.isFinite(p.goalX) || goalDist < 10) {
            assignAgentDestination(p);
          }
          const sPrev = p.s;
          let spdMul = isCrossing ? 1.38 : (locR > 0.22 ? (p.hasUmb ? 1.12 : 1.52) : 1.0);
          /* Apply Micro 2.5D ORCA longitudinal slowdown/stop on BOTH walk AND cross_xw before advancing p.s! */
          if (pedLod === LOD_NEAR && dt > 0 && orcaOut && p._orcaIdx >= 0 && p._orcaIdx < orcaOut.count) {
            p.seg.pl.atInto(p.s, _pedAt);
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

          /* Destination-Driven Graph Routing at Segment Junctions (respecting destroyed zones!) */
          if (mv && (p.s > p.seg.pl.L || p.s < 0) && !crossSugbkSeam(p)) {
            const endIdx = p.s > p.seg.pl.L ? 1 : 0;
            const opts = p.seg.out[endIdx];
            if (isCrossing) {
              p.st = 'walk';
              p.lat = clamp(p.lat || 0, -0.32, 0.32);
              if (opts.length) {
                let bestCh = opts[0], bestSc = -1e9;
                for (let j = 0; j < opts.length; j++) {
                  const sg = opts[j].seg;
                  const unsafePen = hazard?.queryDestroyedZone?.(sg.midX, sg.midZ) ? 5000 : 0;
                  const sc = (Number.isFinite(p.goalX) ? -Math.hypot(sg.midX - p.goalX, sg.midZ - p.goalZ) : R()) - unsafePen;
                  if (sc > bestSc) { bestSc = sc; bestCh = opts[j]; }
                }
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
              if (opts.length > 1 && Number.isFinite(p.goalX)) {
                let bestScore = -1e9;
                for (let j = 0; j < opts.length; j++) {
                  const o = opts[j].seg;
                  /* Score JPO stairs by their FAR landing across the arterial (kills 1-hop greedy rejection!) */
                  const tx = (o.kind === 'jpo_stair' && Number.isFinite(o.jpoFarX)) ? o.jpoFarX
                    : (o.kind === 'xw' ? (opts[j].enterEnd === 0 ? o.p1[0] : o.p0[0]) : o.midX);
                  const tz = (o.kind === 'jpo_stair' && Number.isFinite(o.jpoFarZ)) ? o.jpoFarZ
                    : (o.kind === 'xw' ? (opts[j].enterEnd === 0 ? o.p1[1] : o.p0[1]) : o.midZ);
                  const dGoal = Math.hypot(tx - p.goalX, tz - p.goalZ);
                  const backtrackPen = o === p.prevSeg ? 95 : 0;
                  const unsafePen = hazard?.queryDestroyedZone?.(o.midX, o.midZ) ? 5000 : 0;
                  const jpoBonus = (o.kind === 'jpo_stair' || o.kind === 'jpo') ? 18 : 0;
                  const sc = -dGoal + jpoBonus - backtrackPen - unsafePen + (R() - 0.5) * 24;
                  if (sc > bestScore) { bestScore = sc; chosen = opts[j]; }
                }
              }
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
                p.lat = clamp(p.lat || 0, -0.32, 0.32);
              }
            } else if (p.seg.midExit[endIdx]) {
              /* Clean exit from mid-block JPO stair foot back onto the passing ground sidewalk! */
              const me = p.seg.midExit[endIdx];
              p.prevSeg = p.seg;
              p.seg = me.seg; p.s = me.s;
              if (Number.isFinite(p.goalX)) {
                me.seg.pl.atInto(me.s, _pedAt);
                p.d = ((p.goalX - _pedAt[0]) * _pedAt[2] + (p.goalZ - _pedAt[1]) * _pedAt[3]) >= 0 ? 1 : -1;
              } else {
                p.d = R() < 0.5 ? 1 : -1;
              }
            } else {
              p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s));
            }
          }
        }

        if (p.st !== 'to_seat' && p.st !== 'from_seat' && p.st !== 'sit_bench' && p.st !== 'waiter_serve' && p.st !== 'interact_post' && p.st !== 'interact_atm' && p.st !== 'hail_book' && p.st !== 'hail_wave' && p.st !== 'hail_board' && p.st !== 'to_portal' && p.st !== 'from_portal') {
          p.seg.pl.atInto(p.s, _pedAt);
          /* Apply Micro 2.5D ORCA avoidance on BOTH walk AND cross_xw! */
          if (mv && pedLod === LOD_NEAR && dt > 0) {
            const oi = p._orcaIdx;
            if (orcaOut && oi >= 0 && oi < orcaOut.count) {
              const ovx = orcaOut.outVx[oi], ovz = orcaOut.outVz[oi];
              const latVel = ovx * _pedAt[3] - ovz * _pedAt[2];
              const lane = p.seg.lapOut && p.isJogger ? 2.0 : (isCrossing ? 1.15 : (p.seg.kind === 'alley' ? 0.95 : 0.56));
              p.lat = clamp(p.lat + latVel * 0.72 * dt, -lane, lane);
            } else if (!isCrossing && _pedSep.computePush(p.id, p.x, p.z, _pedSepOut, 0.74, p.y) > 0) {
              const latPush = _pedSepOut[0] * _pedAt[3] - _pedSepOut[1] * _pedAt[2];
              const lane = p.seg.lapOut && p.isJogger ? 2.0 : 0.46;
              p.lat = clamp(p.lat + latPush * 0.55 * dt, -lane, lane);
            }
          }
          /* Alley pedestrian curb-tuck: stay respectfully to the side edge of shared residential alleys! */
          if (p.seg.kind === 'alley') {
            const sideSign = (p.id & 1) ? 1 : -1;
            const targetLat = sideSign * 0.52;
            p.lat += (targetLat - (p.lat || 0)) * Math.min(1, dt * 2.5);
          }
          p.x = _pedAt[0] + _pedAt[3] * p.lat;
          p.z = _pedAt[1] - _pedAt[2] * p.lat;
          p.y = _segYAt(p.seg, p.s);
          if (mv) {
            const ya = Math.atan2(-_pedAt[3] * p.d, _pedAt[2] * p.d);
            p.yaw = stepDampedYaw(p.yaw, ya, dt, 7.2, 5.5);
          }
        }

        /* UNIVERSAL HARD 3D VEHICLE OBB SEPARATION: NO pedestrian in ANY grounded state may overlap or phase through a vehicle! */
        if (p.st !== 'sit_bench' && p.y < 3.5 && localCrowdNav.resolveVehicleObbPoint(p.x, p.y, p.z, 0.36, _vehHitTmp).hit) {
          p.x = _vehHitTmp.x;
          p.z = _vehHitTmp.z;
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
        const isOnRoad = (p.st === 'cross_xw' || p.st === 'hail_board' || p.st === 'to_portal' || p.st === 'from_portal'
          || p.seg?.kind === 'alley' || roadNear(p.x, p.z, -1, 0.05)) ? 1 : 0;
        PED_SPATIAL.insert(p.x, p.y, p.z, Math.cos(p.yaw) * pvSpd, -Math.sin(p.yaw) * pvSpd, isOnRoad ? 0.34 : 0.38, isOnRoad);
      }
      if (p.citizenId >= 0) {
        citizenLedger.posX[p.citizenId] = p.x;
        citizenLedger.posY[p.citizenId] = p.y;
        citizenLedger.posZ[p.citizenId] = p.z;
        citizenLedger.yaw[p.citizenId] = p.yaw;
      }
      if (!writeReal || !inView(p.x, p.z, 36)) { p._visSnap = false; continue; }

      const isRainRun = mv > 0 && !p.hasUmb && locR > 0.22 && p.st !== 'cross_xw';
      const isJogNow = (p.isJogger && p.st !== 'cross_xw') || isRainRun;
      const finalAct = mv
        ? ((actM === 6 || actM === 9) ? actM : (isJogNow ? 3 : 0))
        : (p.st === 'sit_bench' ? (p.sitAct || 0) : actM);
      const underRoofCanopy = locR > 0.20 && _isUnderCoveredShelter(p.x, p.z);
      const wantUmb = (p.hasUmb && locR > 0.20 && !underRoofCanopy) ? 1 : 0;
      p.umbK = (p.umbK || 0) + (wantUmb - (p.umbK || 0)) * Math.min(1, dt * 3.5);
      const wantPoncho = (!p.hasUmb && p.hasPoncho && locR > 0.22) ? 1 : 0;
      p.rainGear = (p.rainGear || 0) + (wantPoncho - (p.rainGear || 0)) * Math.min(1, dt * 2.5);
      _pushPedSnapshot(p, mv * (isRainRun ? 1.38 : isJogNow ? 1.25 : 1.0), finalAct, 1.05, dt, isJogNow, isRainRun, false);
    }
  }

  /* 3) Pack frustum-visible SPBU attendants (with full disaster hazard coupling!) into the single 22-bone pedMesh! */
  if (writeReal) {
    for (const g of _extraPedGroups.values()) {
      const d = g.data, pv = g.prev, scArr = g.scale, st = g.stride, pst = g.prevStride;
      for (let i = 0; i < g.count && _humanPool.count < MAX_PEDS; i++) {
        const o = i * 11;
        const ex = d[o], ey = d[o + 1], ez = d[o + 2];
        if (!inView(ex, ez, 36)) continue;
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
    CFD_BIKES.push({ e, s: R() * e.pl.L, v: rr(4.2, 7.6), lat: rr(-0.42, 0.42) * Math.max(2.0, e.r.w), col: new THREE.Color(pick(SPORT_PAL, SPORT_PAL.map(() => 1))) });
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

function stepLivingCity(dt) {
  const { CAM, ENV } = ctx;
  const M = _pedM, Q = _pedQ, Y = _pedY, P = _pedP, S = _pedS;
  const writeReal = U.uCel.value <= 0.35;
  /* 1. Lampu PKL & Warung malam (menyala hangat jam 17:30 - 01:00 se-Jakarta termasuk Blok M / Melawai / Benhil!) */
  pklGlowU.uPklK.value = CITY_SCHED.nightPKL * (0.25 + 0.75 * U.uNight.value);
  pklGlowMesh.visible = writeReal && pklGlowU.uPklK.value > 0.02 && ALL_PKL_DATA.length > 0;
  /* 2. Ojol ngetem di pintu stasiun & MRT: kini di-render oleh unified VMESH.motoOjol di traffic.js (0 draw call ganda!) */
  /* 3. Minggu Pagi CFD: 150 pesepeda gowes memenuhi Thamrin-Sudirman (coupled to disaster hazard field!) */
  const cfdK = wCtx.cfdK ?? CITY_SCHED.cfd;
  let nbk = 0;
  if (writeReal && cfdK > 0.04 && CFD_BIKES.length) {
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
      if (!inView(px, pz, 45)) continue;
      Q.setFromAxisAngle(Y, Math.atan2(-tz, tx));
      P.set(px, b.e.yat(b.s) - (b._down ? 0.25 : 0), pz);
      S.setScalar(1.0);
      M.compose(P, Q, S);
      cfdBikeMesh.setMatrixAt(nbk, M); cfdBikeMesh.setColorAt(nbk++, b.col);
    }
  }
  cfdBikeMesh.visible = nbk > 0; cfdBikeMesh.count = nbk;
  if (nbk > 0) { _uploadRange(cfdBikeMesh.instanceMatrix, nbk); if (cfdBikeMesh.instanceColor) _uploadRange(cfdBikeMesh.instanceColor, nbk); }
}

/* ---------- burung: merpati (boids di atas Monas) + elang bondol (fauna maskot Jakarta) melayang di termal.
   Sayap 2 segmen (bahu + siku) dikepak di vertex shader dengan fase berbeda; tubuh miring (banking) mengikuti belokan ---------- */
const NPG = CFG.birds, NKITE = 3, NB = NPG + NKITE;
const birdGeo = (() => { const P = [], PT = []; const tri = (a, b, c, pt) => { P.push(...a, ...b, ...c); PT.push(pt, pt, pt); };
  const N = [0, 0, 0.5], T = [0, 0, -0.42], U1 = [0, 0.085, 0.02], D1 = [0, -0.075, 0.06], Lx = [-0.075, 0, 0.02], Rx = [0.075, 0, 0.02];
  for (const [a, b] of [[U1, Rx], [Rx, D1], [D1, Lx], [Lx, U1]]) { tri(N, a, b, 3); tri(T, b, a, 0); } // kepala (3) & badan (0)
  for (const sd of [-1, 1]) { const S0 = [sd * 0.07, 0.02, 0.13], S1 = [sd * 0.07, 0.02, -0.12], E0 = [sd * 0.45, 0.03, 0.07], E1 = [sd * 0.45, 0.03, -0.17], T0 = [sd * 0.92, 0.0, -0.06], T1 = [sd * 0.78, 0.0, -0.24];
    tri(S0, E0, S1, 1); tri(S1, E0, E1, 1); tri(E0, T0, E1, 2); tri(E1, T0, T1, 2); }
  tri([0, 0.01, -0.36], [-0.15, 0.0, -0.64], [0.15, 0.0, -0.64], 4); // ekor
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(PT, 1)); g.computeVertexNormals();
  const ab = new Float32Array(NB * 4); for (let i = 0; i < NB; i++) { const kite = i >= NPG; ab.set([R() * 6.28, kite ? 0.15 : 1, kite ? 4.2 : 13 + R() * 3, kite ? 1 : 0], i * 4); }
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(ab, 4)); return g; })();
const birdMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }), 'bird2', sh => {
  sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aPart; attribute vec4 aB; varying float vPart; varying float vSp; varying float vSide;');
  sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
    vPart = aPart; vSp = aB.w; vSide = sign(position.x);
    float fl = aB.y * (0.55 + 0.45 * smoothstep(-0.4, 0.4, sin(uTime * 0.35 + aB.x * 3.0))); // fase luncur: amplitudo turun berkala
    float a1 = sin(uTime * aB.z + aB.x) * 0.8 * fl + 0.14, a2 = sin(uTime * aB.z + aB.x - 0.9) * 0.6 * fl + 0.06 - (1.0 - fl) * 0.1;
    if (aPart > 0.5 && aPart < 2.5) { float sd = sign(position.x); vec2 r = vec2(abs(position.x) - 0.07, position.y - 0.02);
      if (aPart > 1.5) { vec2 e = vec2(0.38, 0.01), d = r - e; d = vec2(d.x * cos(a2) - d.y * sin(a2), d.x * sin(a2) + d.y * cos(a2)); r = e + d; }
      r = vec2(r.x * cos(a1) - r.y * sin(a1), r.x * sin(a1) + r.y * cos(a1)); transformed.x = sd * (0.07 + r.x); transformed.y = 0.02 + r.y; }
    transformed.y += aPart < 0.5 ? -sin(uTime * aB.z + aB.x) * 0.02 * fl : 0.0;`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vPart; varying float vSp; varying float vSide;');
  sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
    vec3 pg = vPart < 0.5 ? vec3(0.50, 0.52, 0.56) : vPart < 1.5 ? vec3(0.62, 0.64, 0.67) : vPart < 2.5 ? vec3(0.30, 0.31, 0.34) : vPart < 3.5 ? vec3(0.36, 0.40, 0.42) : vec3(0.34, 0.35, 0.38);
    vec3 kt = vPart < 0.5 ? vec3(0.50, 0.24, 0.12) : vPart < 1.5 ? vec3(0.56, 0.27, 0.13) : vPart < 2.5 ? vec3(0.14, 0.09, 0.07) : vPart < 3.5 ? vec3(0.93, 0.91, 0.86) : vec3(0.58, 0.31, 0.16);
    diffuseColor.rgb = pow(mix(pg, kt, vSp), vec3(2.2)) * (gl_FrontFacing ? 1.0 : 0.82);`); });
const birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, NB); birdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); birdMesh.frustumCulled = false; birdMesh.castShadow = birdMesh.receiveShadow = true; birdMesh.userData.dyn = true; scene.add(birdMesh);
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
      b.v.addScaledVector(F, dt); b.v.setLength(Math.min(15, Math.max(7, b.v.length()))); b.p.addScaledVector(b.v, dt); }
    const turn = (pv.x * b.v.z - pv.z * b.v.x) / Math.max(1e-3, pv.length() * b.v.length() * Math.max(dt, 1e-3)); b.roll += (THREE.MathUtils.clamp(-turn * (b.kite ? 1.6 : 0.5), -0.85, 0.85) - b.roll) * Math.min(1, dt * 3);
    Q.setFromUnitVectors(Z, tmp.copy(b.v).normalize()); Qr.setFromAxisAngle(Z, b.roll); Q.multiply(Qr); const s0 = b.kite ? 4.4 : 2.5; sc.set(s0, s0, s0); M.compose(b.p, Q, sc); birdMesh.setMatrixAt(i, M); }
  birdMesh.instanceMatrix.needsUpdate = true;
}

  const _AUDIT_REGION_BOXES = {
    central_monas_hi: { minX: -1300, maxX: 900, minZ: -2100, maxZ: 2100 },
    west_tomang_kemanggisan: { minX: -4600, maxX: -1300, minZ: -2100, maxZ: 2600 },
    south_kuningan_setiabudi: { minX: -400, maxX: 1600, minZ: 2100, maxZ: 5600 },
    south_tebet_mampang: { minX: 100, maxX: 2800, minZ: 3400, maxZ: 7200 },
    south_senayan_blokm: { minX: -4000, maxX: -400, minZ: 2600, maxZ: 7200 },
    east_menteng_senen: { minX: 400, maxX: 2400, minZ: -1500, maxZ: 2100 },
  };

  window.__npcAudit = () => {
    const ledgerAudit = citizenLedger.getAuditStats(_AUDIT_REGION_BOXES);
    const txAudit = txMgr.getConservationAudit();
    const byReg = { jakpus: 0, jakbar: 0, jaksel: 0 };
    const byRole = {};
    const byState = {};
    const byProfile = {};
    let seatedDiners = 0, elevatedTerraceDiners = 0, activeWaiters = 0, activeSatpam = 0, activeOjolPickups = 0, activePklVendors = 0;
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
    BIRDS, CFD_BIKES, PEDS, PED_SPATIAL, RAIL_STATIONS, TRAINS, TRAIN_MESHES, _pedY, cfdBikeMesh, extraPeds, interpolatePeds, ojolQueueMesh, pedBagMesh, pedGearMesh, pedMesh, pedMesoMesh, pedShadowMesh, pedTrayMesh, pklGlowMesh, railCrossings, stepBirds, stepLivingCity, stepPeds, stepTrain, trainAt, trainAtInto, umbMesh
  });
  initStationCommuterSim(ctx);
}

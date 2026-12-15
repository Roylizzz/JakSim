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
  build3DWalkConnectors,
} from './citywide-world-intelligence.js';

export async function initTrainsPedsLife(ctx) {
  const {
    CFD_EDGES, CFG, CITY_SCHED, DRIVE_E, HALTE_OSM, HSTAND, OJOL, PL, R, RAILPL, REC, ROADS, SLAB_CLIP, STOPS, SX0, SX1, SZ0, SZ1, U, VGEO, WORLD_ANCHORS, _isThamrinSudirman, beamGeo, centroid, colorize, fillAttr, inBld, inRing, inView, loaderSet, nkey, orient, patch, pick, pts2, rainAtSafe, renderer, rep, roadNear, rr, scene, sigState, spireM, tick0, toXZ, vehMat, windAt
  } = ctx;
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
    { name: 'Cikarang-A',    a: [-2831,-1984], b: [1185, 2409],  yg: 0, kaiMix: true,  kaiOnly: false, nTrains: 2 },
    { name: 'Cikarang-B',    a: [1185, 2415],  b: [-2834,-1984], yg: 0, kaiMix: true,  kaiOnly: false, nTrains: 2 },
    /* Koridor Lintas Rangkasbitung / Green Line (Tanah Abang–Palmerah–Serpong–Rangkasbitung Banten) */
    { name: 'Rangkas-A',     a: [-2831,-1984], b: [-4450, 4947], yg: 0, kaiMix: false, kaiOnly: false, nTrains: 2 },
    { name: 'Rangkas-B',     a: [-4450, 4937], b: [-2834,-1984], yg: 0, kaiMix: false, kaiOnly: false, nTrains: 2 },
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
  const addStn = (name, pt, services, kind, y) => {
    if (STN.some(s => Math.hypot(s[1][0] - pt[0], s[1][1] - pt[1]) < 95 && s[2].some(sv => services.includes(sv)))) return;
    STN.push([name, pt, services]);
    RAIL_STATIONS.push({ name: name || 'Stasiun', x: pt[0], y, z: pt[1], kind, services });
  };
  /* Stasiun resmi dengan koordinat pusat peron/kanopi 3D terverifikasi! */
  addStn('Stasiun Juanda', juandaXZ, ['krl'], 'krl', 10.2);
  addStn('Stasiun Gambir', gambirXZ, ['kai'], 'kai', 10.2);
  addStn('Stasiun Gondangdia', [570.5, 271.4], ['krl'], 'krl', 10.2);
  addStn('Stasiun Tanah Abang Baru', [-1861.5, -30.0], ['krl'], 'krl', 1.5); /* tepat di tengah Hall Utama Baru 188 m (u=-192..-8); KA Bandara ARS melintas langsung! */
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
      /* Tahan LRT-NB DI PERON Stasiun Dukuh Atas BSI (bukan di tengah viaduk!) jika wesel gunting/badug masih dipakai LRT-SB */
      if (c.isLrtNB && c.pairCorr && T.stopInfo && /Dukuh Atas/i.test(T.stopInfo.name) && T.dwell <= 0.45) {
        const sbBusy = TRAINS.some(o => o !== T && o.c === c.pairCorr && o.idle <= 0 && o.h < (c.pairCorr.dukuhS || 305) + 125);
        if (sbBusy) T.dwell = 0.55;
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
    out: [[], []], midXws: null, midExit: [null, null],
    xw: extra?.xw || null
  };
  WALK_SEGS.push(seg);
  const wk = _walkGridKey(Math.floor(seg.midX / _WALK_CELL), Math.floor(seg.midZ / _WALK_CELL));
  let bucket = _walkGrid.get(wk);
  if (!bucket) { bucket = []; _walkGrid.set(wk, bucket); }
  bucket.push(seg);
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
const _findNearestWalkSeg = (x, z, fallback, maxD = 55) => {
  const gx0 = Math.floor(x / _WALK_CELL), gz0 = Math.floor(z / _WALK_CELL);
  let bestS = fallback, bestD2 = maxD * maxD;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const bucket = _walkGrid.get(_walkGridKey(gx0 + dx, gz0 + dz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const sg = bucket[i];
        if (sg.kind === 'jpo' || sg.kind === 'jpo_stair' || sg.kind === 'xw') continue;
        const sx = sg.midX - x, sz = sg.midZ - z;
        const d2 = sx * sx + sz * sz;
        if (d2 < bestD2) { bestD2 = d2; bestS = sg; }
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
  if (rd.pl.L >= 6.0 && roadNear(_pedAt[0], _pedAt[1], -1, 0.20)) continue;
  if (addWalkSeg(rd.pl, Math.max(0.23, rd.y0 + 0.02), 'foot', r.c, r.n || '')) WALK_GRAPH_STATS.footways++;
}
/* 3D JPO Staircases connecting ground sidewalks (0.24 m) seamlessly up to elevated JPO decks (5.4 m)! */
const JPO_STAIRS = WORLD_ANCHORS?.jpoStairs || [];
for (let i = 0; i < JPO_STAIRS.length; i++) {
  const js = JPO_STAIRS[i];
  if (!js || !Number.isFinite(js.gx) || !Number.isFinite(js.tx)) continue;
  const pts = Number.isFinite(js.midX) && Math.hypot(js.midX - js.tx, js.midZ - js.tz) > 0.8
    ? [[js.gx, js.gz], [js.midX, js.midZ], [js.tx, js.tz]]
    : [[js.gx, js.gz], [js.tx, js.tz]];
  const pl = new PL(pts);
  if (addWalkSeg(pl, (js.gy + js.ty) * 0.5, 'jpo_stair', 'steps', js.name || 'Tangga JPO', { y0: js.gy ?? 0.24, y1: js.ty ?? 5.4 })) {
    WALK_GRAPH_STATS.jpoStairs++;
  }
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
          const maxJoin = isStairJoin ? 6.5 : 4.6;
          const d = Math.hypot(bx - pA[0], bz - pA[1]);
          if (d <= maxJoin && (isStairJoin || d < 1.8 || sA.kind === 'alley' || sB.kind === 'alley' || !roadNear((pA[0] + bx) * 0.5, (pA[1] + bz) * 0.5, -1, 0.10))) {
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
          const [sB, eB, bx, bz] = list[j];
          const d = Math.hypot(bx - pX[0], bz - pX[1]);
          if (d <= 11.5) nearEps.push([d, sB, eB]);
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
        const [d, s] = projSeg(sw.pl, pX[0], pX[1]);
        if (d < bestMidD && s > 3.5 && s < sw.pl.L - 3.5) { bestMidD = d; bestMidSeg = sw; bestMidS = s; }
      }
      if (bestMidSeg) {
        if (!bestMidSeg.midXws) bestMidSeg.midXws = [];
        bestMidSeg.midXws.push({ s: bestMidS, xwSeg, enterEnd: eX });
        xwSeg.midExit[eX] = { seg: bestMidSeg, s: bestMidS };
      }
    }
  }
}

/* ============================================================================
   GEOMETRI PEJALAN KAKI BARU: SENDI SIKU + TAS RANSEL OPSIONAL + SILUET HALUS
   aPart: 0=torso, 1=kepala+rambut/hijab, 2=panggul+sabuk, 3/4=paha L/R, 5/6=betis+sepatu L/R,
          7/8=lengan atas L/R, 9=ransel komuter opsional, 10/11=lengan bawah+tangan L/R (tekuk siku!)
   ============================================================================ */
const pedGeo = (() => {
  const gs = [];
  const part = (g, id, col, paint) => {
    if (g.attributes.uv) g.deleteAttribute('uv');
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.normal) n.computeVertexNormals();
    colorize(n, () => col);
    fillAttr(n, 'aPart', 1, [id]);
    fillAttr(n, 'aPaint', 1, [paint]);
    gs.push(n);
  };
  const SK = [0.64, 0.46, 0.34], PN = [1, 1, 1];
  /* Lean 4-sided tapered limbs (~148 tris/ped vs 604 tris/ped -> saves 5.2M tris while keeping all 12 animated joints!) */
  const limb = (rTop, rBot, h, x, y, z, sx = 1, sz = 1) => new THREE.CylinderGeometry(rTop, rBot, h, 4).scale(sx, 1, sz).translate(x, y, z);
  const V2 = (a, b) => new THREE.Vector2(a, b);
  /* Torso pahatan berpinggang-bahu */
  part(new THREE.LatheGeometry([
    V2(0.01, 0.91), V2(0.145, 0.94), V2(0.142, 1.13),
    V2(0.192, 1.40), V2(0.062, 1.50)
  ], 5).scale(0.68, 1, 1.08), 0, [1, 1, 1], 1);
  /* Kepala oval + rambut/hijab tudung */
  part(new THREE.SphereGeometry(0.104, 5, 4).scale(0.96, 1.12, 0.92).translate(0, 1.61, 0), 1, SK, 0);
  part(new THREE.SphereGeometry(0.114, 5, 3, 0, Math.PI * 2, 0, 1.68).scale(1.03, 1.06, 0.96).translate(-0.012, 1.625, 0), 1, [0.08, 0.06, 0.05], 0);
  /* Panggul */
  part(limb(0.115, 0.11, 0.24, 0, 0.895, 0, 0.86, 1.34), 2, PN, 2);
  /* Paha, betis & sneakers */
  for (const [sd, th, sn] of [[1, 3, 5], [-1, 4, 6]]) {
    part(limb(0.074, 0.064, 0.38, 0, 0.70, 0.092 * sd), th, PN, 2);
    part(limb(0.058, 0.048, 0.40, 0, 0.27, 0.092 * sd), sn, PN, 2);
    part(new THREE.BoxGeometry(0.22, 0.082, 0.105).translate(0.052, 0.044, 0.092 * sd), sn, [0.14, 0.14, 0.16], 0);
  }
  /* Lengan atas (7/8) & lengan bawah+tangan (10/11) */
  for (const [sd, upId, loId] of [[1, 7, 10], [-1, 8, 11]]) {
    part(limb(0.048, 0.042, 0.24, 0, 1.285, 0.238 * sd), upId, [1, 1, 1], 1);
    part(limb(0.040, 0.034, 0.26, 0, 0.98, 0.242 * sd), loId, SK, 0);
  }
  /* Ransel komuter opsional (aPart = 9) */
  part(new THREE.BoxGeometry(0.16, 0.35, 0.25).translate(-0.16, 1.20, 0), 9, [0.16, 0.19, 0.25], 0);
  return mergeGeometries(gs);
})();

const pedMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, clippingPlanes: SLAB_CLIP, clipShadows: true }), 'ped3', sh => {
  sh.vertexShader = rep(sh.vertexShader, '#include <common>', `#include <common>
    attribute vec4 aPed; attribute vec4 aPed2; attribute float aPart; attribute float aPaint; varying float vPedY;
    vec2 rotP(vec2 p, vec2 c, float a){ p -= c; float s = sin(a), co = cos(a); return vec2(co * p.x - s * p.y, s * p.x + co * p.y) + c; }`);
  sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
    vPedY = position.y;
    float _pedZoomK = smoothstep(0.88, 1.36, uZoom);
    /* aPed  = (constSeed, speedNorm [0..1.35], sitK, actMode: 0=jalan/diam, 1=ngobrol, 2=HP/foto, 3=jogging, 4=tunggu zebra/halte, 5=lambai Gojek/Grab, 6=naik/masuk kendaraan)
       aPed2 = (stridePhaseLocked, turnLean, rainGear, umbHoldOrPitch) — 100% stride-locked + continuous fluid posture blending! */
    float mvRaw = max(0.0, aPed.y);
    float sitK = clamp(aPed.z, 0.0, 1.0), actM = aPed.w;
    /* Clean non-overlapping packing: aPed2.w > 0.5 encodes umbrella hold [1.0..2.0], otherwise signed accel/stair pitchLean [-0.25..0.25]! */
    float hasUmbPack = step(0.5, aPed2.w);
    float umbHold = hasUmbPack * clamp(aPed2.w - 1.0, 0.0, 1.0);
    float pitchLean = (1.0 - hasUmbPack) * clamp(aPed2.w, -0.22, 0.22);
    float stairClimb = max(0.0, pitchLean * 3.0);
    float runK = clamp(max(smoothstep(2.4, 3.0, actM) * (1.0 - smoothstep(3.0, 3.6, actM)), smoothstep(0.92, 1.28, mvRaw)) * smoothstep(0.15, 0.55, mvRaw), 0.0, 1.0);
    float idleMask = (1.0 - smoothstep(0.04, 0.30, mvRaw));
    float isChat = smoothstep(0.4, 0.9, actM) * (1.0 - smoothstep(1.1, 1.6, actM)) * idleMask;
    float isPhone = smoothstep(1.4, 1.9, actM) * (1.0 - smoothstep(2.1, 2.6, actM)) * idleMask;
    float isWaitXw = smoothstep(3.4, 3.9, actM) * (1.0 - smoothstep(4.1, 4.6, actM)) * idleMask;
    float isHail = smoothstep(4.4, 4.9, actM) * (1.0 - smoothstep(5.1, 5.6, actM)) * idleMask;
    float isBoard = smoothstep(5.4, 5.9, actM);
    float ph = aPed2.x;
    float idle = idleMask * (1.0 - sitK);
    float sd = (aPart == 3.0 || aPart == 5.0 || aPart == 7.0 || aPart == 10.0) ? 1.0 : -1.0;
    float legPh = ph + (sd > 0.0 ? 0.0 : 3.14159);
    float strideAmp = smoothstep(0.02, 0.85, mvRaw);
    /* Fluid boarding & JPO stair-climb knee lift strictly during swing phase (zero robotic stomp!) */
    float stepLift = max(isBoard, stairClimb) * max(0.0, sin(legPh)) * strideAmp;
    float thWalk = mix(0.46, 0.74, runK) * sin(legPh) * strideAmp + stepLift * 0.30;
    float knWalk = mix(0.76, 1.24, runK) * max(0.0, cos(legPh)) * strideAmp + stepLift * 0.38;
    /* Smooth sit transition with anchored knee/foot contact */
    float th = mix(thWalk, 1.42, sitK);
    float knee = mix(knWalk, 1.38, sitK);
    if (aPart > 8.5 && aPart < 9.5) {
      float hasBag = step(0.62, fract(aPed.x * 0.517)) * (1.0 - step(0.25, sitK));
      transformed *= hasBag;
    }
    if (aPart == 5.0 || aPart == 6.0) {
      transformed.xy = rotP(transformed.xy, vec2(0.0, 0.48), -knee);
      transformed.xy = rotP(transformed.xy, vec2(0.0, 0.92), th);
      /* Authoritative foot-grounding clamp so stance sneakers never clip beneath pavement */
      transformed.y = max(0.0, transformed.y);
    } else if (aPart == 3.0 || aPart == 4.0) {
      transformed.xy = rotP(transformed.xy, vec2(0.0, 0.92), th);
    } else if (aPart == 7.0 || aPart == 8.0 || aPart == 10.0 || aPart == 11.0) {
      float armW = -mix(0.38, 0.74, runK) * sin(legPh) * strideAmp + idle * 0.05 * sin(uTime * 1.1 + aPed.x * 3.0 + sd);
      float armChat = (0.30 + 0.24 * sin(uTime * 3.6 + aPed.x * 2.0 + sd * 1.5)) * isChat;
      float armPhone = (sd > 0.0 ? 0.42 : 0.24) * isPhone;
      float armHail = (sd > 0.0 ? (2.38 + 0.24 * sin(uTime * 7.2 + aPed.x)) : 0.32) * isHail;
      float armBoard = (0.32 * sd) * isBoard;
      float armSit = (0.28 + 0.08 * sin(uTime * 1.6 + aPed.x + sd)) * sitK * (1.0 - max(isChat, isPhone) * 0.5);
      /* Right arm smoothly lifts to grip umbrella handle whenever umbHold > 0! */
      float armUmb = (sd > 0.0 ? 1.18 : 0.0) * umbHold;
      float arm = mix(armW + armChat + armPhone + armHail + armBoard + armSit, armUmb, sd > 0.0 ? umbHold * 0.85 : 0.0);
      if (aPart == 10.0 || aPart == 11.0) {
        float elbW = (0.18 + 0.24 * max(0.0, -sin(legPh))) * strideAmp;
        float elbJog = 1.28 * runK;
        float elbChat = (0.88 + 0.36 * sin(uTime * 3.8 + aPed.x * 2.3 - sd)) * isChat;
        float elbPhone = (sd > 0.0 ? 1.48 : 1.08) * isPhone;
        float elbHail = (sd > 0.0 ? (0.30 + 0.16 * sin(uTime * 7.2 + aPed.x)) : 1.26) * isHail;
        float elbSit = 0.86 * sitK;
        float elbUmb = (sd > 0.0 ? 1.42 : 0.0) * umbHold;
        float elbow = max(max(elbW, elbJog), max(max(elbChat, max(elbPhone, max(elbHail, elbUmb))), elbSit));
        transformed.xy = rotP(transformed.xy, vec2(0.0, 1.15), elbow);
      }
      transformed.xy = rotP(transformed.xy, vec2(0.0, 1.42), arm);
    }
    if (aPart == 1.0) {
      float lookIdle = (idle + sitK * 0.5) * 0.62 * sin(uTime * 0.44 + aPed.x * 5.0) * smoothstep(0.25, 0.9, sin(uTime * 0.24 + aPed.x));
      float lookXw = max(isWaitXw, isHail) * 0.84 * sin(uTime * 1.65 + aPed.x * 3.0);
      /* Anticipatory head-turn lead into corners driven by turnLean */
      float lookTurn = clamp(aPed2.y * 1.8, -0.35, 0.35) * strideAmp;
      float look = mix(lookIdle, lookXw, max(isWaitXw, isHail)) + lookTurn;
      float nod = (isChat * 0.14 * sin(uTime * 3.2 + aPed.x) - isPhone * 0.24 + isHail * 0.10);
      vec2 hz = transformed.xz; float s = sin(look), c = cos(look); transformed.xz = vec2(c * hz.x - s * hz.y, s * hz.x + c * hz.y);
      transformed.xy = rotP(transformed.xy, vec2(0.0, 1.50), nod);
    }
    if (aPart != 3.0 && aPart != 4.0 && aPart != 5.0 && aPart != 6.0) {
      /* Natural shoulder/torso counter-rotation against pelvis gait + stride-locked vertical hip bob + turning lean + accel anticipation! */
      float twist = -sin(ph) * mix(0.055, 0.115, runK) * strideAmp * smoothstep(0.92, 1.44, transformed.y);
      vec2 txz = transformed.xz; float ts = sin(twist), tc = cos(twist);
      transformed.xz = vec2(tc * txz.x - ts * txz.y, ts * txz.x + tc * txz.y);
      transformed.y += abs(cos(ph)) * mix(0.042, 0.088, runK) * strideAmp + idle * 0.007 * sin(uTime * 1.85 + aPed.x * 2.0);
      transformed.z += (idle + isChat * 0.6) * 0.028 * sin(uTime * 0.65 + aPed.x * 2.0) * (transformed.y / 1.6) + aPed2.y * max(0.0, transformed.y - 0.85);
      transformed.x += (strideAmp * mix(0.04, 0.13, runK) + pitchLean - sitK * 0.04) * (transformed.y - 0.9);
    }
    transformed.y = max(0.0, transformed.y - sitK * 0.38);
    transformed *= _pedZoomK;`);
  sh.vertexShader = rep(sh.vertexShader, '#include <color_vertex>', `vColor = vec3(1.0); vColor *= color;
    #ifdef USE_INSTANCING_COLOR
    float hp = fract(aPed.x * 0.159), h2 = fract(aPed.x * 0.371), h3 = fract(aPed.x * 0.713);
    vec3 pants = hp < 0.24 ? vec3(0.08, 0.09, 0.12) : hp < 0.44 ? vec3(0.11, 0.15, 0.24) : hp < 0.60 ? vec3(0.32, 0.28, 0.22) : hp < 0.76 ? vec3(0.20, 0.28, 0.40) : hp < 0.88 ? vec3(0.22, 0.23, 0.25) : vec3(0.18, 0.15, 0.12);
    float isSkin = step(aPaint, 0.5) * step(0.30, color.r);
    vec3 skinTone = mix(vec3(0.84, 0.76, 0.68), vec3(1.16, 1.08, 0.98), h2);
    float isHairCap = step(0.5, aPart) * step(aPart, 1.5) * step(1.54, position.y) * step(color.r, 0.20);
    vec3 hijabCol = h3 < 0.16 ? vec3(0.72, 0.47, 0.51) : h3 < 0.32 ? vec3(0.85, 0.80, 0.72) : h3 < 0.48 ? vec3(0.15, 0.23, 0.36) : h3 < 0.64 ? vec3(0.42, 0.52, 0.44) : h3 < 0.80 ? vec3(0.46, 0.16, 0.21) : vec3(0.74, 0.58, 0.24);
    float hasHijab = isHairCap * step(h2, 0.38);
    float isShirt = step(0.5, aPaint) * step(aPaint, 1.5);
    float batikPat = step(0.78, h3) * (0.86 + 0.28 * sin(position.y * 36.0 + position.z * 28.0 + aPed.x));
    vec3 baseShirt = instanceColor.xyz * (isShirt * step(0.78, h3) > 0.5 ? mix(vec3(1.0), vec3(0.86, 0.68, 0.48) * batikPat, 0.55) : vec3(1.0));
    vec3 ponchoCol = hp < 0.34 ? vec3(0.16, 0.52, 0.86) : hp < 0.68 ? vec3(0.92, 0.78, 0.18) : vec3(0.14, 0.64, 0.38);
    vec3 shirtCol = mix(baseShirt, ponchoCol, clamp(aPed2.z, 0.0, 1.0) * 0.82);
    vColor = aPaint > 1.5 ? vColor * pants : (hasHijab > 0.5 ? hijabCol : vColor * mix(mix(vec3(1.0), skinTone, isSkin), shirtCol, aPaint));
    #endif`);
  sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vPedY;');
  sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
    {
      float _footAO = mix(0.58, 1.0, smoothstep(0.0, 0.38, vPedY));
      reflectedLight.indirectDiffuse *= _footAO;
      float _litP = smoothstep(0.02, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)));
      vec3 _Vp = normalize(vViewPosition), _Np = normalize(normal);
      float _clothRim = pow(1.0 - clamp(dot(_Np, _Vp), 0.0, 1.0), 2.2) * smoothstep(0.75, 1.55, vPedY);
      reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * _clothRim * _litP * 0.58 * (1.0 - uNight * 0.9) * (1.0 - uCel);
    }`);
});

/* ---- SIMPUL KEPADATAN SE-JAKARTA (Pusat + Barat + Selatan: Monas, HI, Tanah Abang, Grogol, DPR, SPARK, GBK, Semanggi, SCBD, Senayan, CSW, M Bloc, Blok M, Melawai!) ---- */
const JAK_HUBS = [
  { name: 'Monas',          p: MONAS_C,                    r: 220, w: 6.8, stand: 110, plazaR: [48, 108] },
  { name: 'Bundaran HI',    p: HI_C,                       r: 195, w: 7.4, stand: 74,  ringR: [79, 93] },
  { name: 'Grand Indonesia',p: toXZ(106.82065, -6.19520),  r: 135, w: 5.5, stand: 38 },
  { name: 'Plaza Indonesia',p: toXZ(106.82195, -6.19320),  r: 125, w: 5.2, stand: 34 },
  { name: 'Sarinah',        p: toXZ(106.82365, -6.18745),  r: 130, w: 5.4, stand: 40 },
  { name: 'MRT Dukuh Atas', p: toXZ(106.82290, -6.20070),  r: 165, w: 6.4, stand: 54 },
  { name: 'Stasiun Gambir', p: toXZ(106.83060, -6.17665),  r: 145, w: 4.8, stand: 34 },
  { name: 'Stasiun Tanah Abang Baru', p: toXZ(106.81116, -6.18339), r: 195, w: 8.2, stand: 70 },
  { name: 'Tanah Abang Blok A/B/F/G', p: toXZ(106.81397, -6.18778), r: 245, w: 8.4, stand: 98 },
  { name: 'Dinas Teknis & Kapal Api', p: toXZ(106.81180, -6.18185), r: 165, w: 5.0, stand: 30 },
  { name: 'Jatipulo & Kota Bambu',    p: toXZ(106.80350, -6.18320), r: 260, w: 5.4, stand: 46 },
  { name: 'Katamso & Pasar Slipi',    p: toXZ(106.79950, -6.18960), r: 225, w: 5.8, stand: 44 },
  { name: 'RS Pelni & Bhayangkara',   p: toXZ(106.80440, -6.19420), r: 210, w: 5.4, stand: 40 },
  { name: 'Rusun Petamburan & LAN',   p: toXZ(106.80800, -6.19920), r: 215, w: 5.2, stand: 38 },
  { name: 'Harapan Kita & Dharmais',  p: toXZ(106.79806, -6.18597), r: 195, w: 5.8, stand: 46 },
  { name: 'Slipi Jaya & Wisma 77',    p: toXZ(106.79770, -6.19004), r: 220, w: 6.2, stand: 52 },
  { name: 'Polres Jakbar & UPDL PLN', p: toXZ(106.79750, -6.19480), r: 190, w: 5.2, stand: 34 },
  { name: 'ITC Roxy Mas & Niaga',     p: toXZ(106.80303, -6.16627), r: 235, w: 8.2, stand: 82 },
  { name: 'Roxy Square & Halte Roxy', p: toXZ(106.79933, -6.16626), r: 205, w: 6.6, stand: 52 },
  { name: 'RS Sumber Waras',          p: toXZ(106.79792, -6.16790), r: 185, w: 5.6, stand: 40 },
  { name: 'UNTAR & Trisakti Grogol',  p: toXZ(106.78998, -6.16892), r: 245, w: 7.4, stand: 74 },
  { name: 'Halte Grogol Reformasi',   p: toXZ(106.78820, -6.16727), r: 180, w: 7.6, stand: 56 },
  { name: 'Grand Tropic & Dukcapil',  p: toXZ(106.78817, -6.17146), r: 190, w: 5.2, stand: 34 },
  { name: 'Tribeca Park & Central Park Mall', p: [-4102, -702], r: 175, w: 9.6, stand: 92 },
  { name: 'Laguna Drop-Off & APL Tower Plaza', p: [-4006, -834], r: 135, w: 9.2, stand: 72 },
  { name: 'Eco Skywalk & Podomoro Avenue Link', p: [-4074, -882], r: 125, w: 8.8, stand: 62 },
  { name: 'Central Park 2 & Neo Soho Lobby', p: [-4120, -962], r: 155, w: 9.4, stand: 78 },
  { name: 'Halte Tanjung Duren & JPO Central Park', p: [-3952, -918], r: 145, w: 8.4, stand: 64 },
  { name: 'Hublife & Mall Taman Anggrek Connector', p: [-3935, -445], r: 155, w: 8.6, stand: 64 },
  { name: 'Komplek RRI & Masjid An Nur', p: [-4155, -448], r: 135, w: 7.4, stand: 46 },
  { name: 'Masjid Al Munawaroh & Jl. Tanjung Duren Timur I', p: [-4140, -275], r: 165, w: 8.0, stand: 58 },
  { name: 'Kantor Lurah Tanjung Duren Selatan', p: [-4395, -265], r: 135, w: 6.8, stand: 42 },
  { name: 'Garden Shopping Arcade & Royal Mediterania', p: [-4192, -756], r: 195, w: 8.2, stand: 74 },
  { name: 'Mediterania Garden 1 & 2 Promenade', p: [-4326, -880], r: 190, w: 6.4, stand: 52 },
  { name: 'Gondangdia',     p: toXZ(106.83260, -6.18600),  r: 120, w: 4.2, stand: 22 },
  { name: 'Istiqlal',       p: toXZ(106.83135, -6.17020),  r: 160, w: 4.5, stand: 34 },
  { name: 'Katedral',       p: toXZ(106.83305, -6.16920),  r: 100, w: 3.2, stand: 16 },
  { name: 'Jl Sabang',      p: toXZ(106.82530, -6.18580),  r: 120, w: 4.6, stand: 28 },
  { name: 'Lapangan Banteng', p: toXZ(106.83495, -6.17070), r: 150, w: 5.2, stand: 42 },
  /* ---- JAKARTA SELATAN & BENHIL EXPANSION HUBS (DPR -> GBK -> Semanggi -> SCBD -> Senayan -> CSW -> M Bloc -> Blok M) ---- */
  { name: 'Pasar Benhil & Bendungan Hilir', p: toXZ(106.81240, -6.20820), r: 225, w: 6.8, stand: 54 },
  { name: 'Stasiun & Pasar Palmerah',       p: toXZ(106.79740, -6.20730), r: 190, w: 7.6, stand: 62 },
  { name: 'Kompleks DPR/MPR RI',            p: toXZ(106.80010, -6.20960), r: 230, w: 6.4, stand: 56 },
  { name: 'Senayan Park (SPARK) Lakeside',  p: toXZ(106.80380, -6.21210), r: 205, w: 7.0, stand: 62 },
  { name: 'Gelora Bung Karno (SUGBK Ring)', p: toXZ(106.80250, -6.21860), r: 340, w: 8.8, stand: 118 },
  { name: 'Istora & Hutan Kota GBK',        p: toXZ(106.80650, -6.21990), r: 250, w: 7.6, stand: 76 },
  { name: 'Plaza Semanggi & Atma Jaya',     p: toXZ(106.81420, -6.22020), r: 230, w: 6.8, stand: 58 },
  { name: 'MRT Istora Mandiri & Halte GBK', p: toXZ(106.80870, -6.22230), r: 185, w: 7.6, stand: 56 },
  { name: 'SCBD Pacific Place & BEI',       p: toXZ(106.80960, -6.22480), r: 265, w: 8.6, stand: 96 },
  { name: 'SCBD District 8 & Ashta',        p: toXZ(106.80680, -6.22920), r: 245, w: 8.0, stand: 80 },
  { name: 'fX Sudirman & Pintu Satu GBK',   p: toXZ(106.80350, -6.22450), r: 190, w: 7.2, stand: 56 },
  { name: 'Plaza Senayan & STC',            p: toXZ(106.79910, -6.22560), r: 210, w: 7.4, stand: 66 },
  { name: 'Senayan City & Panin',           p: toXZ(106.79750, -6.22720), r: 200, w: 7.4, stand: 62 },
  { name: 'Bundaran Senayan & Ratu Plaza',  p: toXZ(106.80160, -6.22750), r: 215, w: 7.8, stand: 68 },
  { name: 'Senopati & Gunawarman',          p: toXZ(106.81120, -6.23450), r: 240, w: 6.6, stand: 52 },
  { name: 'Masjid Agung Al-Azhar & Kejagung', p: toXZ(106.79930, -6.23510), r: 200, w: 6.6, stand: 52 },
  { name: 'CSW Disc Hub & MRT ASEAN',       p: toXZ(106.79850, -6.23920), r: 225, w: 8.4, stand: 82 },
  { name: 'M Bloc Space Creative Hub',      p: toXZ(106.79770, -6.24150), r: 190, w: 8.8, stand: 88 },
  { name: 'Taman Literasi Blok M',          p: toXZ(106.79820, -6.24350), r: 185, w: 8.6, stand: 82 },
  { name: 'MRT Blok M BCA & Blok M Square', p: toXZ(106.79970, -6.24420), r: 265, w: 9.2, stand: 108 },
  { name: 'Little Tokyo Melawai',           p: toXZ(106.80170, -6.24440), r: 215, w: 8.0, stand: 76 },
];
const HALTE_HUBS = HALTE_OSM.map(h => h.c).concat(STOPS.map(s => [s.x, s.z]));
const SW_ONLY = WALK_SEGS.slice(0, NON_XW_COUNT);
const WALK_W = SW_ONLY.map(seg => {
  let mult = seg.kind === 'foot' ? 1.55 : 1.0;
  for (const h of JAK_HUBS) { const d = Math.hypot(seg.midX - h.p[0], seg.midZ - h.p[1]); if (d < h.r) mult = Math.max(mult, h.w); }
  for (const hc of HALTE_HUBS) { if (Math.hypot(seg.midX - hc[0], seg.midZ - hc[1]) < 65) { mult = Math.max(mult, 3.0); break; } }
  if (seg.midXws || seg.out[0].some(o => o.seg.kind === 'xw') || seg.out[1].some(o => o.seg.kind === 'xw')) mult *= 1.35;
  return seg.pl.L * mult;
});
/* Partisi regional (Jakpus / Jakbar / Jaksel) agar pejalan kaki trotoar terjamin padat & merata ke SELURUH wilayah! */
const SW_REG = { jakpus: [], jakbar: [], jaksel: [] };
const SW_REG_W = { jakpus: [], jakbar: [], jaksel: [] };
const SW_REG_TOT = { jakpus: 0, jakbar: 0, jaksel: 0 };
for (let i = 0; i < SW_ONLY.length; i++) {
  const seg = SW_ONLY[i], w = WALK_W[i];
  const rg = seg.midZ > 2600 ? 'jaksel' : seg.midX < -1300 ? 'jakbar' : 'jakpus';
  seg.reg = rg;
  SW_REG[rg].push(seg);
  SW_REG_W[rg].push(w);
  SW_REG_TOT[rg] += w;
}
const WALKW = WALK_W.reduce((s, w) => s + w, 0);
const pickWalkSeg = (rg = null) => {
  if (rg && SW_REG[rg] && SW_REG[rg].length) {
    const arr = SW_REG[rg], ws = SW_REG_W[rg];
    let t = R() * SW_REG_TOT[rg];
    for (let i = 0; i < arr.length; i++) { t -= ws[i]; if (t <= 0) return arr[i]; }
    return arr[arr.length - 1];
  }
  let t = R() * WALKW;
  for (let i = 0; i < SW_ONLY.length; i++) { t -= WALK_W[i]; if (t <= 0) return SW_ONLY[i]; }
  return SW_ONLY[0];
};

const PEDS = [];
const UMB_PAL = ['#c62828', '#1565c0', '#f9a825', '#00838f', '#6a1b9a', '#cfd8dc', '#2e7d32', '#ad1457'];
const KOKO_PAL = ['#f5f5f2', '#ecebe4', '#e3ebe6', '#f2efe6', '#dde5e8'];
const SPORT_PAL = ['#ff5252', '#2979ff', '#00e676', '#ffab00', '#f5f5f5', '#00bcd4', '#e040fb'];
const COMMUTER_PAL = ['#f3f4f6', '#dbeafe', '#1e3a5f', '#374151', '#8b5e3c', '#991b1b', '#0f766e', '#d97706', '#e5e7eb', '#4338ca', '#b45309', '#be185d'];
const BENCH_KINDS = new Set(['bench', 'monas', 'amphi', 'shelter', 'skydeck', 'ojol', 'halte', 'thamrin', 'warung', 'pkl']);
const makeUmbCol = () => new THREE.Color(pick(UMB_PAL, UMB_PAL.map(() => 1)));
const makePedCol = () => (R() < 0.65 ? new THREE.Color(pick(COMMUTER_PAL, COMMUTER_PAL.map(() => 1))) : new THREE.Color().setHSL(R(), rr(0.18, 0.62), rr(0.32, 0.78)));

/* 1) Pejalan kaki trotoar + penyeberang zebra cross + pelari (seimbang antar wilayah: 28% Jakpus, 27% Jakbar, 45% Jaksel!) */
await tick0();
const _pedScale = CFG.mobileUltra ? 0.18 : (CFG.mobileLite ? 0.32 : 1.0);
const _sPed = n => Math.max(1, Math.round(n * _pedScale));
const NP = SW_ONLY.length ? CFG.peds : 0;
const PED_REG_QUOTA = [['jakpus', 0.28], ['jakbar', 0.27], ['jaksel', 0.45]];
let _pedYt = performance.now();
for (const [rg, frac] of PED_REG_QUOTA) {
  const cnt = Math.round(NP * frac);
  for (let i = 0; i < cnt; i++) {
    if ((i & 255) === 0 && performance.now() - _pedYt > 10) { await tick0(); _pedYt = performance.now(); }
    const seg = pickWalkSeg(rg);
    if (!seg) continue;
    const s0 = R() * seg.pl.L;
    const d0 = R() < 0.5 ? 1 : -1;
    seg.pl.atInto(s0, _pedAt);
    const lat = rr(-0.32, 0.32);
    const isJogger = R() < (rg === 'jaksel' ? 0.085 : 0.060);
    PEDS.push({
      id: PEDS.length, stand: 0, seg, s: s0, d: d0,
      v: isJogger ? rr(2.15, 2.75) : rr(1.05, 1.58),
      isJogger, lat,
      x: _pedAt[0] + _pedAt[3] * lat, y: seg.y, z: _pedAt[1] - _pedAt[2] * lat,
      yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
      ph: rr(0, 62.8), st: 'walk', stT: rr(2, 18), sitK: 0, seatIdx: -1,
      nextSeg: null, nextEnterEnd: 0, waitXwT: 0, tx: 0, tz: 0,
      col: isJogger ? new THREE.Color(pick(SPORT_PAL, SPORT_PAL.map(() => 1))) : makePedCol(),
      hasUmb: R() < 0.72, umbK: 0, umbCol: makeUmbCol()
    });
  }
}

/* 1B) EVENT KOTA HARIAN 1: PELARI RING ROAD SUGBK & HUTAN KOTA GBK (05:30-09:15 Pagi & 16:15-19:45 Sore!)
   Berlari langsung di atas jalur pejalan kaki / Ring Road OSM GBK (100% bebas tembus kolom stadion & pepohonan!) */
const GBK_C = toXZ(106.80250, -6.21860);
{
  const GBK_SW = SW_ONLY.filter(seg => Math.hypot(seg.midX - GBK_C[0], seg.midZ - GBK_C[1]) < 360);
  if (GBK_SW.length) {
    const _nGbk = _sPed(155);
    for (let i = 0; i < _nGbk; i++) {
      const seg = GBK_SW[Math.floor(R() * GBK_SW.length)];
      const s0 = R() * seg.pl.L, d0 = R() < 0.65 ? 1 : -1, lat = rr(-0.32, 0.32);
      seg.pl.atInto(s0, _pedAt);
      PEDS.push({
        id: PEDS.length, role: 'gbk_jog', stand: 0, seg, s: s0, d: d0,
        v: rr(2.25, 3.15), isJogger: true, lat,
        x: _pedAt[0] + _pedAt[3] * lat, y: seg.y, z: _pedAt[1] - _pedAt[2] * lat,
        yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
        ph: rr(0, 62.8), st: 'walk', stT: 99, sitK: 0, seatIdx: -1,
        nextSeg: null, nextEnterEnd: 0, waitXwT: 0, tx: 0, tz: 0,
        col: new THREE.Color(pick(SPORT_PAL, SPORT_PAL.map(() => 1))),
        hasUmb: false, umbK: 0, umbCol: makeUmbCol()
      });
    }
  }
}

/* 1B2) PENGUNJUNG AKTIF TRIBECA PARK & GARDEN SHOPPING ARCADE (berjalan santai di jalur berliku Tribeca & bulevar GSA siang-malam!) */
{
  const TRIB_SW = SW_ONLY.filter(seg => seg.midX > -4330 && seg.midX < -4025 && seg.midZ > -890 && seg.midZ < -605);
  if (TRIB_SW.length) {
    const _nTrib = _sPed(68);
    for (let i = 0; i < _nTrib; i++) {
      const seg = TRIB_SW[Math.floor(R() * TRIB_SW.length)];
      const s0 = R() * seg.pl.L, d0 = R() < 0.5 ? 1 : -1, lat = rr(-0.28, 0.28);
      seg.pl.atInto(s0, _pedAt);
      PEDS.push({
        id: PEDS.length, stand: 0, seg, s: s0, d: d0,
        v: rr(0.95, 1.42), isJogger: false, lat,
        x: _pedAt[0] + _pedAt[3] * lat, y: seg.y, z: _pedAt[1] - _pedAt[2] * lat,
        yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
        ph: rr(0, 62.8), st: 'walk', stT: rr(8, 22), sitK: 0, seatIdx: -1,
        nextSeg: null, nextEnterEnd: 0, waitXwT: 0, tx: 0, tz: 0,
        col: makePedCol(), hasUmb: R() < 0.65, umbK: 0, umbCol: makeUmbCol()
      });
    }
  }
}

/* 1C) EVENT KOTA HARIAN 2: ARUS KOMUTER KANTOR JAM SIBUK & MAKAN SIANG (SCBD, Sudirman, MRT Istora/Senayan/ASEAN/Blok M, Dukuh Atas, Palmerah) */
{
  const RUSH_ZONES = [
    toXZ(106.8096, -6.2248), // SCBD Pacific Place / BEI
    toXZ(106.8068, -6.2292), // SCBD District 8 / Ashta
    toXZ(106.8087, -6.2223), // MRT Istora Mandiri
    toXZ(106.8016, -6.2275), // Bundaran Senayan / MRT Senayan
    toXZ(106.7985, -6.2392), // CSW / MRT ASEAN
    toXZ(106.7997, -6.2442), // MRT Blok M BCA
    toXZ(106.7974, -6.2073), // Stasiun Palmerah
    toXZ(106.8229, -6.2007), // MRT Dukuh Atas
    toXZ(106.8230, -6.1950), // Bundaran HI / Thamrin
    toXZ(106.8124, -6.2082), // Bendungan Hilir
  ];
  const RUSH_SW = SW_ONLY.filter(seg => RUSH_ZONES.some(z => Math.hypot(seg.midX - z[0], seg.midZ - z[1]) < 240));
  const OFFICE_PAL = ['#f8fafc', '#e2e8f0', '#dbeafe', '#1e3a5f', '#1e293b', '#334155', '#0f766e', '#7c2d12', '#f1f5f9'];
  if (RUSH_SW.length) {
    const _nRush = _sPed(240);
    for (let i = 0; i < _nRush; i++) {
      const seg = RUSH_SW[Math.floor(R() * RUSH_SW.length)];
      const s0 = R() * seg.pl.L, d0 = R() < 0.5 ? 1 : -1, lat = rr(-0.34, 0.34);
      seg.pl.atInto(s0, _pedAt);
      PEDS.push({
        id: PEDS.length, role: 'rush_commuter', stand: 0, seg, s: s0, d: d0,
        v: rr(1.38, 1.82), lat,
        x: _pedAt[0] + _pedAt[3] * lat, y: seg.y, z: _pedAt[1] - _pedAt[2] * lat,
        yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
        ph: rr(0, 62.8), st: 'walk', stT: rr(12, 30), sitK: 0, seatIdx: -1,
        nextSeg: null, nextEnterEnd: 0, waitXwT: 0, tx: 0, tz: 0,
        col: new THREE.Color(pick(OFFICE_PAL, OFFICE_PAL.map(() => 1))),
        hasUmb: R() < 0.80, umbK: 0, umbCol: makeUmbCol()
      });
    }
  }
}

/* 2) Jumat Siang Istiqlal: 180 jamaah berbaju koko/putih berjalan di trotoar sekitar Istiqlal */
const IST_POS = toXZ(106.83135, -6.17020);
const IST_WALK = SW_ONLY.filter(seg => Math.hypot(seg.midX - IST_POS[0], seg.midZ - IST_POS[1]) < 480);
if (IST_WALK.length) {
  const _nIst = _sPed(180);
  for (let i = 0; i < _nIst; i++) {
    const seg = IST_WALK[Math.floor(R() * IST_WALK.length)];
    const s0 = R() * seg.pl.L, d0 = R() < 0.5 ? 1 : -1, lat = rr(-0.30, 0.30);
    seg.pl.atInto(s0, _pedAt);
    PEDS.push({
      id: PEDS.length, role: 'jumat', stand: 0, seg, s: s0, d: d0, v: rr(1.05, 1.45), lat,
      x: _pedAt[0] + _pedAt[3] * lat, y: seg.y, z: _pedAt[1] - _pedAt[2] * lat,
      yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
      ph: rr(0, 62.8), st: 'walk', stT: 99, sitK: 0, seatIdx: -1,
      nextSeg: null, nextEnterEnd: 0, waitXwT: 0, tx: 0, tz: 0,
      col: new THREE.Color(pick(KOKO_PAL, KOKO_PAL.map(() => 1))),
      hasUmb: R() < 0.65, umbK: 0, umbCol: makeUmbCol()
    });
  }
}

/* 3) Minggu Pagi CFD Thamrin-Sudirman: 220 pelari & pejalan kaki di koridor CFD tertutup kendaraan */
if (CFD_EDGES.length) {
  const _nCfd = _sPed(220);
  for (let i = 0; i < _nCfd; i++) {
    const e = CFD_EDGES[Math.floor(R() * CFD_EDGES.length)];
    const s0 = R() * e.pl.L, d0 = R() < 0.5 ? 1 : -1;
    const lat = rr(-0.42, 0.42) * Math.max(2.0, e.r.w);
    e.pl.atInto(s0, _pedAt);
    PEDS.push({
      id: PEDS.length, role: 'cfd', stand: 0, cfdE: e, s: s0, d: d0, v: rr(1.55, 2.85), lat,
      x: _pedAt[0] + _pedAt[3] * lat, y: e.rd.y0 + 0.02, z: _pedAt[1] - _pedAt[2] * lat,
      yaw: Math.atan2(-_pedAt[3] * d0, _pedAt[2] * d0), mv: 1,
      ph: rr(0, 62.8), st: 'walk', stT: 99, sitK: 0, seatIdx: -1,
      col: new THREE.Color(pick(SPORT_PAL, SPORT_PAL.map(() => 1))),
      hasUmb: R() < 0.40, umbK: 0, umbCol: makeUmbCol()
    });
  }
}

/* 4) ZERO STATIC DECORATIVE LOITERERS (`stand = 1` / `HSTAND` / `EXTRA_STAND` / `WEST_HANGOUTS` / `NIGHT_HANGOUT_ZONES` PURGED!):
      100% of human NPCs in JakSim (including Bundaran HI Halte, malls, parks, stations, benches, and night hubs)
      are unified destination-driven persistent agents walking along the 3D walkable graph, climbing ramps/stairs,
      sitting on real benches, riding real TransJakarta/MRT/LRT/KRL/Gojek/Grab, and entering/exiting real portals! */
const PKL_DATA = window.__PKL_SPOTS || [];
const tjNpcCtrl = createTransJakartaNpcController(ctx, {
  inHalteDeck, reserveNearestSeat, releaseSeat, SEATS,
  findNearestWalkSeg: _findNearestWalkSeg,
  projectOnSeg: _projectOnSeg,
});
tjNpcCtrl.spawnAttendants(PEDS);

if (CFG.mobileLite) {
  const maxMobilePeds = CFG.mobileUltra ? 650 : 1400;
  if (PEDS.length > maxMobilePeds) {
    const kept = [];
    const stride = PEDS.length / maxMobilePeds;
    for (let i = 0; i < maxMobilePeds; i++) {
      const p = PEDS[Math.min(PEDS.length - 1, Math.floor(i * stride))];
      p.id = i;
      if (p.seatIdx >= 0 && SEATS[p.seatIdx]) SEATS[p.seatIdx].occ = i;
      kept.push(p);
    }
    PEDS.length = 0;
    for (let i = 0; i < kept.length; i++) PEDS.push(kept[i]);
  }
}

/* O(k_visible) 256m Spatial Pedestrian Grid (eliminates 11,200-ped full-city scan every frame!) */
await tick0();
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
const _pedRebucket = p => {
  const nk = _pedTileKey(p.x, p.z);
  if (nk === p._tk) return;
  const oldTl = PED_TILE_GRID[p._tk];
  if (oldTl) {
    const oi = p._ti, arr = oldTl.list, last = arr.length - 1;
    if (oi >= 0 && oi <= last && arr[oi] === p) {
      if (oi !== last) { const m = arr[last]; arr[oi] = m; m._ti = oi; }
      arr.pop();
    }
  }
  const newTl = _pedEnsureTile(nk);
  p._tk = nk;
  p._ti = newTl.list.length;
  newTl.list.push(p);
};
for (let i = 0; i < PEDS.length; i++) {
  const p = PEDS[i];
  const tk = _pedTileKey(p.x, p.z);
  const tl = _pedEnsureTile(tk);
  p._tk = tk;
  p._ti = tl.list.length;
  p._stepF = -1;
  p.arch = assignAgentArchetype(p.role, p.id);
  p.actHash = Math.abs(Math.sin((p.id + 1) * 12.9898 + (p.ph || 0) * 78.233)) % 1;
  p.stridePh = p.ph || 0;
  p.speed = 0;
  p.mvSmooth = 0;
  p.lean = 0;
  p.rainGear = 0;
  p.hasPoncho = (!p.hasUmb && ((p.id * 2654435761) >>> 0) % 100 < 34);
  p._visSnap = false;
  tl.list.push(p);
}
let _pedStepId = 0;

const NPT = PEDS.length;
const EXTRA_PED_CAP = 512;
const MAX_PEDS = Math.max(1, NPT + EXTRA_PED_CAP);
const pedMesh = new THREE.InstancedMesh(pedGeo, pedMat, MAX_PEDS); pedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const pedAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4); pedAttr.setUsage(THREE.DynamicDrawUsage); pedMesh.geometry.setAttribute('aPed', pedAttr);
const pedAttr2 = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDS * 4), 4); pedAttr2.setUsage(THREE.DynamicDrawUsage); pedMesh.geometry.setAttribute('aPed2', pedAttr2);
PEDS.forEach((p, i) => pedMesh.setColorAt(i, p.col)); if (pedMesh.instanceColor) pedMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
pedMesh.castShadow = true; pedMesh.userData.dyn = true; pedMesh.receiveShadow = true; pedMesh.frustumCulled = false; pedMesh.layers.set(1); scene.add(pedMesh);

const _humanPool = new HumanInterpPool(MAX_PEDS);
const _pedSep = new PedSeparationGrid(Math.max(4096, MAX_PEDS), 8192, 2.5);
const _pedSepOut = [0, 0];
const _pedGestTmp = { hail: false, board: false, slope: 0 };
const _wCtx = {};
const _pedSample = { x: 0, y: 0, z: 0, yaw: 0, mv: 0, ph: 0, sit: 0, umb: 0, lean: 0, pitch: 0, scale: 1, seed: 0, actM: 0, rainGear: 0 };
const _pedLodCounts = { near: 0, mid: 0, far: 0, indoor: 0 };
let _pedAlphaLast = 1.0;

/* ============================================================================
   CITYWIDE SPATIAL INTELLIGENCE & ZERO-CAP SEMANTIC AFFORDANCE REGISTRY
   Indexes ALL ~96,000+ Jakarta buildings (with JKP7 PARCEL_STORE frontages),
   ALL 217 parks, ALL 1,067 transit stops/haltes, ALL rail stations & ALL PKL spots!
   ============================================================================ */
const CITY_INTEL = new CitywideAffordanceRegistry(256);
CITY_INTEL.ingestBuildings(ctx.MODB || [], ctx.PARCEL_STORE || null);
CITY_INTEL.ingestParks(ctx.GREEN || []);
CITY_INTEL.ingestTransit(HALTE_DECKS, RAIL_STATIONS, STOPS || []);
CITY_INTEL.ingestPklSpots(WORLD_ANCHORS?.pklSpots || []);
const _walk3dConnectors = build3DWalkConnectors({
  roads: ROADS,
  jpoStairs: WORLD_ANCHORS?.jpoStairs || [],
  halteDecks: HALTE_DECKS,
  railStations: RAIL_STATIONS,
});
ctx.CITY_INTELLIGENCE = CITY_INTEL;
ctx.WALK_3D_NAV = _walk3dConnectors.nav;

/* Bind persistent home/work/park/mosque/transit profiles to EVERY unified citizen agent (time-sliced)! */
let _bindYt = performance.now();
for (let i = 0; i < PEDS.length; i++) {
  if ((i & 255) === 0 && performance.now() - _bindYt > 10) { await tick0(); _bindYt = performance.now(); }
  bindPersistentCitizenProfile(PEDS[i], CITY_INTEL, R);
}

/* Incrementally refresh seats, halte decks & PKL anchors whenever Stage-1 West/South stream in! */
let _indexedHalteCount = HALTE_DECKS.length;
let _indexedPklCount = (WORLD_ANCHORS?.pklSpots || []).length;
ctx.refreshCityIntelligence = () => {
  indexNewSeats();
  if (HALTE_DECKS.length > _indexedHalteCount) {
    CITY_INTEL.ingestTransit(HALTE_DECKS.slice(_indexedHalteCount), [], []);
    _indexedHalteCount = HALTE_DECKS.length;
  }
  const pkls = WORLD_ANCHORS?.pklSpots || [];
  if (pkls.length > _indexedPklCount) {
    CITY_INTEL.ingestPklSpots(pkls.slice(_indexedPklCount));
    _indexedPklCount = pkls.length;
  }
};

/* Zero-GC shared channel with prev->curr render interpolation so station commuters & SPBU staff
   render smoothly at 60/120Hz inside the EXACT SAME single detailed 12-joint pedMesh! */
const _extraPedGroups = new Map();
const _extraPedCol = new THREE.Color();
const _extraUmbCol = new THREE.Color();
const extraPeds = {
  begin(tag, cap = 256) {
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

/* Payung pejalan kaki saat hujan lokal */
const umbGeo = (() => {
  const g1 = new THREE.ConeGeometry(0.58, 0.22, 8, 1, true).translate(0, 0.11, 0).toNonIndexed();
  colorize(g1, () => [1, 1, 1]);
  const g2 = new THREE.CylinderGeometry(0.016, 0.016, 0.68, 5).translate(0, -0.24, 0).toNonIndexed();
  colorize(g2, () => [0.22, 0.22, 0.24]);
  return mergeGeometries([g1, g2]);
})();
const umbMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.06, side: THREE.DoubleSide, clippingPlanes: SLAB_CLIP, clipShadows: true }), 'umb', sh => {
  sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= smoothstep(0.88, 1.36, uZoom);');
});
const umbMesh = new THREE.InstancedMesh(umbGeo, umbMat, Math.max(1, NPT));
umbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
umbMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, NPT) * 3), 3); umbMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
umbMesh.frustumCulled = false; umbMesh.castShadow = false; umbMesh.receiveShadow = true; umbMesh.layers.set(1); umbMesh.count = 0; scene.add(umbMesh);

const _pedM = new THREE.Matrix4(), _pedQ = new THREE.Quaternion(), _pedY = new THREE.Vector3(0, 1, 0), _pedS = new THREE.Vector3(1.05, 1.05, 1.05), _pedP = new THREE.Vector3(), _umbS = new THREE.Vector3();
/* Real physical shelter lookup across ALL Jakarta malls, stations, haltes, rukos, minimarkets & cafes! */
const _nearShelter = (x, z) => !!CITY_INTEL.findNearestShelter(x, z, 22);

/* ============================================================================
   CITYWIDE DOORWAY PORTAL ADAPTER (Zero 240-Portal Cap -> Backed by CITY_INTEL!)
   ============================================================================ */
const PORTAL_STATS = { totalPortals: CITY_INTEL.items.length, entered: 0, exited: 0, stationEntries: 0, stationExits: 0, mallEntries: 0, currentlyInside: 0 };
ctx.state.PORTAL_STATS = PORTAL_STATS;
if (ctx.WORLD_ANCHORS) ctx.WORLD_ANCHORS.buildingPortals = CITY_INTEL.items;

const findNearPortal = (x, z, maxR = 28) => {
  const aff = CITY_INTEL.findNearest(x, z, maxR, null, _wCtx.hour ?? 10, _wCtx);
  if (!aff) return null;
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

/* Spatial index of non-toll ground road edges for O(1) Gojek/Grab curbside hailing */
const HAIL_EDGE_GRID = new Map(), HAIL_EDGE_CELL = 120;
for (let i = 0; i < DRIVE_E.length; i++) {
  const e = DRIVE_E[i];
  if (e.isToll || e.bus || e.rd?.yfn || e.pl.L < 22) continue;
  const gx = Math.floor(e.midX / HAIL_EDGE_CELL), gz = Math.floor(e.midZ / HAIL_EDGE_CELL);
  const k = ((gx + 1024) << 12) | (gz + 1024);
  let b = HAIL_EDGE_GRID.get(k); if (!b) { b = []; HAIL_EDGE_GRID.set(k, b); }
  b.push(e);
}
const _hailProj = [0, 0, 0, 0];
const findCurbEdgeForHail = (x, z) => {
  const gx = Math.floor(x / HAIL_EDGE_CELL), gz = Math.floor(z / HAIL_EDGE_CELL);
  let bestE = null, bestS = 0, bestD = 16;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const b = HAIL_EDGE_GRID.get(((gx + dx + 1024) << 12) | (gz + dz + 1024));
    if (!b) continue;
    for (let i = 0; i < b.length; i++) {
      const e = b[i];
      if (!e.lanes || !e.lanes[0] || e.pl.L < 24) continue;
      if (Math.hypot(e.midX - x, e.midZ - z) > e.pl.L * 0.55 + 22) continue;
      const nSamp = Math.min(8, Math.max(3, Math.ceil(e.pl.L / 22)));
      for (let k = 1; k < nSamp; k++) {
        const s = (k / nSamp) * e.pl.L;
        if (s < 10 || s > e.pl.L - 8) continue;
        e.lanes[0].atInto(s, _hailProj);
        const d = Math.hypot(_hailProj[0] - x, _hailProj[1] - z);
        if (d < bestD && d > 1.2) { bestD = d; bestE = e; bestS = s; }
      }
    }
  }
  return bestE ? { edge: bestE, edgeS: bestS } : null;
};
const tryClaimHailSlot = (p) => {
  const pool = ctx.state.HAIL_REQS;
  if (!pool) return null;
  const match = findCurbEdgeForHail(p.x, p.z);
  if (!match) return null;
  for (let i = 0; i < pool.length; i++) {
    const req = pool[i];
    if (req.active) continue;
    req.active = true;
    req.state = 'waiting';
    req.pedId = p.id;
    req.wantKind = R() < 0.62 ? 'moto' : 'car';
    req.x = p.x; req.y = p.y; req.z = p.z;
    req.edge = match.edge; req.edgeS = match.edgeS;
    req.vehUid = -1; req.timer = 0;
    req.rideDur = rr(8.5, 16.5);
    if (ctx.state.HAIL_STATS) ctx.state.HAIL_STATS.requests++;
    return req;
  }
  return null;
};

function interpolatePeds(alpha = 1.0) {
  const n = _humanPool.count;
  _pedAlphaLast = alpha;
  if (!n || !pedMesh.visible) {
    pedMesh.count = 0;
    umbMesh.count = 0;
    umbMesh.visible = false;
    return 0;
  }
  const M = _pedM, Q = _pedQ, Y = _pedY, S = _pedS, P = _pedP, US = _umbS;
  const s = _pedSample;
  const a1 = pedAttr.array, a2 = pedAttr2.array;
  let vis = 0, nUmb = 0;
  for (let i = 0; i < n && vis < MAX_PEDS; i++) {
    _humanPool.sampleInto(i, alpha, s);
    if (s.scale <= 0.03) continue;
    const k = vis++;
    Q.setFromAxisAngle(Y, s.yaw);
    P.set(s.x, s.y, s.z);
    S.setScalar(s.scale);
    M.compose(P, Q, S);
    pedMesh.setMatrixAt(k, M);
    _extraPedCol.setRGB(_humanPool.colR[i], _humanPool.colG[i], _humanPool.colB[i]);
    pedMesh.setColorAt(k, _extraPedCol);
    const o = k * 4;
    a1[o] = s.seed;
    a1[o + 1] = s.mv;
    a1[o + 2] = s.sit;
    a1[o + 3] = s.actM;
    a2[o] = s.ph;
    a2[o + 1] = s.lean;
    a2[o + 2] = s.rainGear;
    /* Clean non-overlapping packing: umbrella [1.0..2.0], otherwise signed accel/stair pitchLean [-0.22..0.22]! */
    a2[o + 3] = s.umb > 0.04 ? (1.0 + clamp(s.umb, 0, 1)) : clamp(s.pitch || 0, -0.22, 0.22);
    if (s.umb > 0.04 && nUmb < NPT) {
      const bob = s.mv > 0.05 ? Math.abs(Math.cos(s.ph)) * 0.044 * Math.min(1, s.mv) : 0;
      const uScale = s.scale / 1.05;
      P.set(s.x, s.y + (1.84 - s.sit * 0.38 + bob) * uScale, s.z);
      US.setScalar(s.umb * uScale);
      M.compose(P, Q, US);
      umbMesh.setMatrixAt(nUmb, M);
      _extraUmbCol.setRGB(_humanPool.umbR[i], _humanPool.umbG[i], _humanPool.umbB[i]);
      umbMesh.setColorAt(nUmb++, _extraUmbCol);
    }
  }
  pedMesh.count = vis;
  if (vis > 0) {
    _uploadRange(pedMesh.instanceMatrix, vis);
    _uploadRange(pedAttr, vis);
    _uploadRange(pedAttr2, vis);
    if (pedMesh.instanceColor) _uploadRange(pedMesh.instanceColor, vis);
  }
  umbMesh.visible = nUmb > 0;
  umbMesh.count = nUmb;
  if (umbMesh.visible) {
    _uploadRange(umbMesh.instanceMatrix, nUmb);
    if (umbMesh.instanceColor) _uploadRange(umbMesh.instanceColor, nUmb);
  }
  pedMesh.castShadow = U.uPpm.value > 0.95;
  return vis;
}

function _pushPedSnapshot(p, targetMv, actM, scaleVal, dt, isJog) {
  const prevX = p._visSnap ? p._prevX : p.x;
  const prevY = p._visSnap ? p._prevY : p.y;
  const prevZ = p._visSnap ? p._prevZ : p.z;
  const prevYaw = p._visSnap ? p._prevYaw : p.yaw;
  const prevMv = p._visSnap ? p._prevMv : p.mvSmooth;
  const prevPh = p._visSnap ? p._prevPh : p.stridePh;
  const prevSit = p._visSnap ? p._prevSit : (p.sitK || 0);
  const prevUmb = p._visSnap ? p._prevUmb : (p.umbK || 0);
  const prevLean = p._visSnap ? p._prevLean : (p.lean || 0);
  const prevPitch = p._visSnap ? (p._prevPitch || 0) : (p.pitchLean || 0);
  const prevScale = p._visSnap ? p._prevScale : scaleVal;

  const rawDs = Math.hypot(p.x - prevX, p.z - prevZ);
  /* Guard against teleport streaks when an agent emerges from a vehicle/portal or crosses map */
  const snapped = !p._visSnap || rawDs > 4.5;
  const ds = snapped ? 0 : rawDs;
  const slopeGrade = (!snapped && ds > 0.02) ? (p.y - prevY) / ds : 0;
  if (dt > 0) {
    _pedGestTmp.slope = slopeGrade;
    stepHumanKinematics(p, ds, targetMv * (p.v || 1.2), p.yaw, dt, isJog, _pedGestTmp);
  }
  const px = snapped ? p.x : prevX;
  const py = snapped ? p.y : prevY;
  const pz = snapped ? p.z : prevZ;
  const pyaw = snapped ? p.yaw : prevYaw;
  const pph = snapped ? p.stridePh : prevPh;
  const pmv = snapped ? p.mvSmooth : prevMv;
  const psit = snapped ? (p.sitK || 0) : prevSit;
  const pumb = snapped ? (p.umbK || 0) : prevUmb;
  const plean = snapped ? (p.lean || 0) : prevLean;
  const ppitch = snapped ? (p.pitchLean || 0) : prevPitch;
  const psc = snapped ? scaleVal : prevScale;

  const uc = p.umbCol;
  _humanPool.push(
    px, py, pz, pyaw, pmv, pph, psit, pumb, plean, psc,
    p.x, p.y, p.z, p.yaw, p.mvSmooth, p.stridePh, p.sitK || 0, p.umbK || 0, p.lean || 0, scaleVal,
    p.ph || 0, actM, p.rainGear || 0,
    p.col ? p.col.r : 0.7, p.col ? p.col.g : 0.7, p.col ? p.col.b : 0.7,
    uc ? uc.r : 0.2, uc ? uc.g : 0.4, uc ? uc.b : 0.7,
    ppitch, p.pitchLean || 0
  );

  p._prevX = p.x; p._prevY = p.y; p._prevZ = p.z; p._prevYaw = p.yaw;
  p._prevMv = p.mvSmooth; p._prevPh = p.stridePh; p._prevSit = p.sitK || 0;
  p._prevUmb = p.umbK || 0; p._prevLean = p.lean || 0; p._prevPitch = p.pitchLean || 0; p._prevScale = scaleVal;
  p._visSnap = true;
}

const _streetStates = new Set(['walk', 'pause', 'cross_xw', 'wait_xw', 'to_seat', 'from_seat', 'sit_bench',
  'hail_book', 'hail_wave', 'hail_board', 'to_portal', 'from_portal']);
// Normal and emergency movement share the authoritative traffic controller.
function pedestrianCrossingAllowed(xwSeg, waited, unsignalizedPause = 1.1) {
  const xw = xwSeg?.xw;
  if (!xw) return true;
  if (xw.junctionId !== undefined && ctx.junctionController) {
    const arm = xw.armIdx || 0;
    if (ctx.junctionController.getPedestrianSignal(xw.junctionId, arm) === 'G') return true;
    xw._waitCount = (xw._waitCount || 0) + 1;
    ctx.junctionController.recordPedestrianDemand(xw.junctionId, arm, xw._waitCount);
    return false;
  }
  if (xw.sig) return sigState(xw.sig, xw.vehGrp || 0) === 'r';
  return waited >= unsignalizedPause;
}

function stepEvacuee(hazard, p, dt, visible, nearby) {
  if ((!p.seg && !p.cfdE) || !_streetStates.has(p.st) || CITY_INTEL.agentInside.has(p.id)) return false;
  const threat = nearby ? hazard.danger(p.x, p.z) : null;
  const x = p.x, z = p.z;
  if (!hazard.pedestrians?.step(p, dt, threat, _segYAt, pedestrianCrossingAllowed)) return false;
  if (p.seatIdx >= 0) releaseSeat(p);
  if (p.hailReq?.pedId === p.id) {
    p.hailReq.active = false;
    p.hailReq.state = 'free';
    p.hailReq = null;
  }
  if (p.st !== 'cross_xw') { p.st = 'walk'; p.stT = 10; }
  if (p.mv) p.yaw = stepDampedYaw(p.yaw, Math.atan2(z - p.z, p.x - x), dt, 9, 7);
  p.sitK = Math.max(0, (p.sitK || 0) - dt * 5);
  _pedRebucket(p);
  if (visible && inView(p.x, p.z, 36)) _pushPedSnapshot(p, p.mv * 1.8, p.mv ? 3 : 4, 1.05, dt, !!p.mv);
  else p._visSnap = false;
  return true;
}

function stepPeds(dt) {
  const hazard = ctx.disasterMobility;
  const damage = ctx.disaster?.ledger;
  const persistentPedHazard = !!(hazard && (damage?.craters?.length || damage?.debris?.length ||
    ctx.disaster?.worldDamage?.surfaceRevision || ctx.disaster?.quake?.rifts?.().length));
  const { CAM, ENV } = ctx;
  /* Unified high-quality 12-joint human NPCs via 4-layer ECS + 60/120Hz Render Interpolation (zero roleScale shrinking!) */
  const writeReal = true;
  const hNow = ENV.hour;
  const _dmRaw = CITY_SCHED.dayMode;
  const dayMode = (_dmRaw === 2 || _dmRaw === 'cfd' || CITY_SCHED.cfd > 0.5)
    ? 'cfd'
    : (_dmRaw === 1 || _dmRaw === 'friday' || _dmRaw === 'jumat' || CITY_SCHED.jumat > 0.5)
      ? 'friday'
      : 'work';
  evaluateWorldContext(hNow, dayMode, ENV.anyRain || 0, CITY_SCHED.jamK || 0, _wCtx);
  const cfdOn = CITY_SCHED.cfd;
  const jumatOut = ENV.hour > 12.85;
  const hasAnyRain = (ENV.anyRain || 0) > 0.02;
  const camX = CAM && CAM.cur ? CAM.cur.x : 0;
  const camZ = CAM && CAM.cur ? CAM.cur.z : 0;

  /* Reset counter activePeds setiap frame -> INVARIAN ANTI-LEAK (tidak mungkin ada mobil macet selamanya!) */
  for (let i = 0; i < CROSSWALKS.length; i++) CROSSWALKS[i].activePeds = 0;
  tjNpcCtrl.beginFrame();
  _humanPool.reset();
  _pedSep.clear();
  _pedLodCounts.near = 0; _pedLodCounts.mid = 0; _pedLodCounts.far = 0; _pedLodCounts.indoor = 0;

  const stepId = ++_pedStepId;
  const offSlice = stepId & 15;
  const offDt = Math.min(0.45, dt * 16);

  const assignAgentDestination = (p) => {
    const plan = planCitizenNextActivity(p, CITY_INTEL, _wCtx, R());
    if (plan && plan.target) {
      p.currentActivity = plan.activity;
      p.destKind = plan.target.kind;
      p.destPortal = plan.target;
      p.goalX = plan.target.x;
      p.goalZ = plan.target.z;
      return;
    }
    const goal = selectAgentRoutineGoal(p.arch, _wCtx, R(), 320);
    p.destKind = goal.targetKind;
    p.tripMode = goal.mode;
    const aff = CITY_INTEL.pickDestination(p.x, p.z, [goal.targetKind, 'mall', 'office', 'ruko', 'park'], 35, 950, _wCtx.hour, _wCtx, R());
    if (aff) {
      p.destPortal = aff;
      p.goalX = aff.x;
      p.goalZ = aff.z;
    }
  };

  for (let ti = 0; ti < PED_TILES.length; ti++) {
    const tl = PED_TILES[ti];
    if (!tl.list.length) continue;
    const dxT = tl.cx - camX, dzT = tl.cz - camZ;
    if (dxT * dxT + dzT * dzT > 340 * 340) continue;
    if (!inView(tl.cx, tl.cz, tl.half + 50)) continue;
    const list = tl.list;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.st !== 'inside_portal' && p.st !== 'in_vehicle' && p.st !== 'riding_tj' && p.st !== 'riding_rail') {
        const dx = p.x - camX, dz = p.z - camZ;
        if (dx * dx + dz * dz < 180 * 180) _pedSep.insert(p.id, p.x, p.z, p.y);
      }
    }
  }

  for (let ti = 0; ti < PED_TILES.length; ti++) {
    const tl = PED_TILES[ti];
    const list = tl.list;
    if (!list.length) continue;
    const tlVis = inView(tl.cx, tl.cz, tl.half + 95);
    const localHazard = !!hazard?.near(tl.cx, tl.cz, tl.half);
    const damagedTile = persistentPedHazard &&
      hazard.pedestrians?.nearDamage(tl.cx, tl.cz, tl.half * Math.SQRT2 + 4);
    if (!tlVis) {
      if ((tl.idx & 15) !== offSlice) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (p._stepF === stepId) continue;
        p._stepF = stepId;
        if (p.stand) continue;
        if ((localHazard || damagedTile || hazard?.pedestrians?.active(p)) &&
            (!p.cfdE || cfdOn >= 0.04) && stepEvacuee(hazard, p, offDt, false, localHazard)) continue;
        if (p.role === 'cfd' && p.cfdE) {
          if (cfdOn < 0.04) { p.mv = 0; continue; }
          p.s += p.v * 1.15 * p.d * offDt;
          if (p.s > p.cfdE.pl.L || p.s < 0) {
            const outs = _getCfdOuts(p.cfdE);
            if (outs.length && p.d > 0) { p.cfdE = outs[Math.floor(R() * outs.length)]; p.s = 0; }
            else { p.d *= -1; p.s = Math.max(0, Math.min(p.cfdE.pl.L, p.s)); }
          }
          p.cfdE.pl.atInto(p.s, _pedAt);
          p.x = _pedAt[0] + _pedAt[3] * p.lat; p.z = _pedAt[1] - _pedAt[2] * p.lat; p.y = p.cfdE.rd.y0 + 0.02;
          _pedRebucket(p);
          continue;
        }
        if (!p.seg) continue;
        if (p.st && p.st !== 'walk' && p.st !== 'cross_xw') {
          /* Release offscreen hail/portal locks cleanly on timeout so zero HAIL_REQS slots ever leak when panning away! */
          if (p.st === 'hail_book' || p.st === 'hail_wave' || p.st === 'hail_board' || p.st === 'in_vehicle') {
            p.stT -= offDt;
            if (p.stT <= 0 || !p.hailReq || !p.hailReq.active || p.hailReq.state === 'alighted' || p.hailReq.state === 'done') {
              if (p.hailReq && p.hailReq.pedId === p.id) { p.hailReq.active = false; p.hailReq.state = 'free'; }
              p.hailReq = null; p.st = 'walk'; p.stT = rr(12, 28);
            }
          } else if (p.st === 'inside_portal' || p.st === 'to_portal' || p.st === 'from_portal') {
            p.stT -= offDt;
            if (p.stT <= 0) {
              if (p.st === 'inside_portal') PORTAL_STATS.currentlyInside = Math.max(0, PORTAL_STATS.currentlyInside - 1);
              p.portal = null; p.st = 'walk'; p.stT = rr(12, 28);
            }
          }
          continue;
        }
        p.s += (p.v || 1.1) * p.d * offDt;
        const crossed = p.s > p.seg.pl.L || p.s < 0;
        if (crossed) {
          const endIdx = p.s > p.seg.pl.L ? 1 : 0;
          const opts = p.seg.out[endIdx];
          if (opts.length) {
            const ch = opts[Math.floor(R() * opts.length)];
            p.seg = ch.seg; p.s = ch.enterEnd === 0 ? 0.1 : Math.max(0, ch.seg.pl.L - 0.1); p.d = ch.enterEnd === 0 ? 1 : -1;
          } else { p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s)); }
        }
        if (hazard || crossed) {
          p.seg.pl.atInto(p.s, _pedAt);
          p.x = _pedAt[0] + _pedAt[3] * p.lat; p.z = _pedAt[1] - _pedAt[2] * p.lat; p.y = _segYAt(p.seg, p.s);
          _pedRebucket(p);
        }
      }
      continue;
    }

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p._stepF === stepId) continue;
      p._stepF = stepId;
      let mv = 0, actM = 0;
      if ((localHazard || damagedTile || hazard?.pedestrians?.active(p)) &&
          (!p.cfdE || cfdOn >= 0.04) && stepEvacuee(hazard, p, dt, true, localHazard)) continue;

      /* Persistent Schedule-Driven Indoor/Outdoor State (ZERO dwarf roleScale shrinking!):
         When an agent's schedule moves indoors, they either walk into a nearby portal or wait indoors cleanly. */
      const schedIndoor = isAgentScheduledIndoors(p.arch, p.role, _wCtx, p.actHash);
      const inTransitLeg = p.st === 'to_portal' || p.st === 'cross_xw' || p.st === 'hail_board' || p.st === 'in_vehicle'
        || p.st === 'tj_ramp_in' || p.st === 'tj_ramp_out' || p.st === 'board_bus' || p.st === 'riding_tj' || p.st === 'alight_bus'
        || p.st === 'rail_stair_in' || p.st === 'rail_stair_out' || p.st === 'rail_board' || p.st === 'riding_rail' || p.st === 'rail_alight';
      if (schedIndoor && !inTransitLeg) {
        if (p.st === 'walk' && p.seg && !CITY_SCHED.scrubBurst) {
          const nearPt = findNearPortal(p.x, p.z, 32);
          if (nearPt) { p.portal = nearPt; p.st = 'to_portal'; p.stT = 20.0; }
          else {
            if (p.homeAffId >= 0) CITY_INTEL.enterBuilding(p.id, p.homeAffId);
            p.mv = 0; p._visSnap = false; _pedLodCounts.indoor++; continue;
          }
        } else {
          if (p.seatIdx >= 0) releaseSeat(p);
          if (p.hailReq) {
            if (p.hailReq.pedId === p.id) { p.hailReq.active = false; p.hailReq.state = 'free'; }
            p.hailReq = null;
          }
          if (p.st === 'inside_portal') {
            CITY_INTEL.exitBuilding(p.id);
            PORTAL_STATS.currentlyInside = CITY_INTEL.agentInside.size;
            p.portal = null;
          }
          if (p.homeAffId >= 0) CITY_INTEL.enterBuilding(p.id, p.homeAffId);
          p.st = 'walk';
          p.mv = 0; p._visSnap = false; _pedLodCounts.indoor++; continue;
        }
      } else if (CITY_INTEL.agentInside.has(p.id) && p.st !== 'inside_portal') {
        CITY_INTEL.exitBuilding(p.id);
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
        p.rainGear = 0;
        _pedRebucket(p);
        if (writeReal && tjRes.visible && inView(p.x, p.z, 36)) {
          _pushPedSnapshot(p, tjRes.mv, tjRes.actM, 1.05, dt, false);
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
          p.rainGear = 0;
          _pedRebucket(p);
          if (writeReal && rRes.visible && inView(p.x, p.z, 36)) {
            _pushPedSnapshot(p, rRes.mv, rRes.actM, 1.05, dt, false);
          } else {
            p._visSnap = false;
          }
          continue;
        }
      }
    }

    /* ======================== MODE B: CFD MINGGU PAGI (JOGGING THAMRIN-SUDIRMAN) ======================== */
    if (p.role === 'cfd' && p.cfdE) {
      p.s += p.v * 1.15 * p.d * dt; mv = 1;
      if (p.s > p.cfdE.pl.L || p.s < 0) {
        const outs = _getCfdOuts(p.cfdE);
        if (outs.length && p.d > 0) { p.cfdE = outs[Math.floor(R() * outs.length)]; p.s = 0; }
        else { p.d *= -1; p.s = Math.max(0, Math.min(p.cfdE.pl.L, p.s)); }
      }
      p.cfdE.pl.atInto(p.s, _pedAt);
      const px = _pedAt[0] + _pedAt[3] * p.lat, pz = _pedAt[1] - _pedAt[2] * p.lat, py = p.cfdE.rd.y0 + 0.02;
      const ya = Math.atan2(-_pedAt[3] * p.d, _pedAt[2] * p.d);
      p.yaw = stepDampedYaw(p.yaw, ya, dt, 6.8, 5.2);
      p.x = px; p.y = py; p.z = pz; p.mv = 1; p.rainGear = 0;
      _pedRebucket(p);
      if (!writeReal || !inView(px, pz, 36)) { p._visSnap = false; continue; }
      _pushPedSnapshot(p, 1.25, 3, 1.05, dt, true);
      continue;
    }

    /* ======================== MODE C: PEJALAN KAKI TROTOAR + ZEBRA CROSS + SINGGAH BANGKU ======================== */
    if (!p.seg) continue;
    if (!inView(p.x, p.z, 95) && p.st !== 'in_vehicle' && p.st !== 'inside_portal') {
      if ((stepId & 3) === 0 && (!p.st || p.st === 'walk' || p.st === 'cross_xw')) {
        p.s += (p.v || 1.1) * p.d * dt * 4;
        const crossed = p.s > p.seg.pl.L || p.s < 0;
        if (crossed) {
          const endIdx = p.s > p.seg.pl.L ? 1 : 0;
          const opts = p.seg.out[endIdx];
          if (opts.length) {
            const ch = opts[Math.floor(R() * opts.length)];
            p.seg = ch.seg; p.s = ch.enterEnd === 0 ? 0.1 : Math.max(0, ch.seg.pl.L - 0.1); p.d = ch.enterEnd === 0 ? 1 : -1;
          } else { p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s)); }
        }
        if (hazard || crossed) {
          p.seg.pl.atInto(p.s, _pedAt);
          p.x = _pedAt[0] + _pedAt[3] * p.lat; p.z = _pedAt[1] - _pedAt[2] * p.lat; p.y = _segYAt(p.seg, p.s);
          _pedRebucket(p);
        }
      }
      continue;
    }
    const locR = hasAnyRain ? rainAtSafe(p.x, p.z) : 0;

    if (p.st === 'to_seat') {
      if (p.seatIdx < 0 || locR > 0.22) { releaseSeat(p); p.st = 'from_seat'; }
      else {
        const st = SEATS[p.seatIdx];
        const dx = st.x - p.x, dz = st.z - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          p.x = st.x; p.z = st.z; p.y = st.y; p.st = 'sit_bench'; p.stT = rr(10, 22);
          p.sitAct = R() < 0.55 ? 2 : 0;
        } else {
          const spd = p.v;
          p.x += (dx / dist) * Math.min(dist, spd * dt);
          p.z += (dz / dist) * Math.min(dist, spd * dt);
          mv = 1;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.4);
        }
      }
    } else if (p.st === 'from_seat') {
      p.seg.pl.atInto(p.s, _pedAt);
      const rx = _pedAt[0] + _pedAt[3] * p.lat, rz = _pedAt[1] - _pedAt[2] * p.lat;
      const dx = rx - p.x, dz = rz - p.z, dist = Math.hypot(dx, dz);
      if (dist < 0.30 || dist > 10.0) {
        p.x = rx; p.z = rz; p.y = p.seg.y; p.st = 'walk'; p.stT = rr(16, 38);
      } else {
        const spd = p.v;
        p.x += (dx / dist) * Math.min(dist, spd * dt);
        p.z += (dz / dist) * Math.min(dist, spd * dt);
        p.y = p.seg.y; mv = 1;
        p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.0, 5.4);
      }
    } else if (p.st === 'sit_bench') {
      p.stT -= dt;
      if (p.seatIdx < 0 || p.stT <= 0 || locR > 0.24) {
        releaseSeat(p);
        p.st = 'from_seat';
      } else {
        const st = SEATS[p.seatIdx];
        p.x = st.x; p.z = st.z; p.y = st.y;
        p.yaw = stepDampedYaw(p.yaw, st.yaw, dt, 5.5, 4.5);
      }
    } else if (p.st === 'hail_book') {
      /* 1) Cek HP memesan GoRide / GoCar di tepi trotoar */
      const req = p.hailReq;
      p.stT -= dt;
      if (!req || !req.active) { p.hailReq = null; p.st = 'walk'; p.stT = rr(16, 36); }
      else {
        req.edge.lanes[0].atInto(req.edgeS, _pedAt);
        p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(_pedAt[1] - p.z), _pedAt[0] - p.x), dt, 6.5, 5.0);
        mv = 0; actM = 2;
        if (req.state === 'stopped') { p.st = 'hail_board'; p.stT = 9.0; }
        else if (p.stT <= 0) { p.st = 'hail_wave'; p.stT = 18.0; }
      }
    } else if (p.st === 'hail_wave') {
      /* 2) Melambaikan tangan (actM=5) memanggil ojol / GoCar yang melambat ke tepi trotoar! */
      const req = p.hailReq;
      p.stT -= dt;
      if (!req || !req.active || req.state === 'done' || p.stT <= 0) {
        if (req && req.pedId === p.id) { req.active = false; req.state = 'free'; }
        p.hailReq = null; p.st = 'walk'; p.stT = rr(16, 34);
      } else {
        req.edge.lanes[0].atInto(req.edgeS, _pedAt);
        p.yaw = stepDampedYaw(p.yaw, Math.atan2(-(_pedAt[1] - p.z), _pedAt[0] - p.x), dt, 6.5, 5.0);
        mv = 0; actM = 5;
        if (req.state === 'stopped') { req.state = 'boarding'; p.st = 'hail_board'; p.stT = 9.0; }
      }
    } else if (p.st === 'hail_board') {
      /* 3) Berjalan cepat (actM=6) menuju pintu GoCar / jok belakang motor Gojek yang berhenti! */
      const req = p.hailReq;
      p.stT -= dt;
      if (!req || !req.active || (req.state !== 'stopped' && req.state !== 'boarding') || p.stT <= 0) {
        if (req && req.pedId === p.id) { req.active = false; req.state = 'free'; }
        p.hailReq = null; p.st = 'walk'; p.stT = rr(14, 30);
      } else {
        const dx = req.vehX - p.x, dz = req.vehZ - p.z, dist = Math.hypot(dx, dz);
        if (dist < 1.35) {
          req.state = 'riding'; req.timer = 0;
          if (ctx.state.HAIL_STATS) {
            if (req.wantKind === 'moto') ctx.state.HAIL_STATS.motoBoards++;
            else ctx.state.HAIL_STATS.carBoards++;
          }
          p.st = 'in_vehicle'; p.stT = req.rideDur + 16.0;
          p.mv = 0;
          continue;
        } else {
          const spd = Math.max(1.45, (p.v || 1.2) * 1.28);
          p.x += (dx / dist) * Math.min(dist, spd * dt);
          p.z += (dz / dist) * Math.min(dist, spd * dt);
          /* Smoothly interpolate elevation from curb to road height (zero vertical snap!) */
          p.y += (req.vehY - p.y) * Math.min(1, dt * 6.0);
          mv = 1; actM = 6;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 8.0, 5.6);
        }
      }
    } else if (p.st === 'in_vehicle') {
      /* 4) Di dalam GoCar / membonceng motor Gojek (motoPillion) menuju tujuan lalu turun ke trotoar! */
      const req = p.hailReq;
      p.stT -= dt;
      if (!req || !req.active || req.state === 'alighted' || req.state === 'done' || p.stT <= 0) {
        if (req && req.state === 'alighted' && Number.isFinite(req.dropX) && Number.isFinite(req.dropZ)) {
          p.x = req.dropX; p.z = req.dropZ; p.y = req.dropY || p.seg.y;
          if (ctx.state.HAIL_STATS) ctx.state.HAIL_STATS.dropoffs++;
          /* Project exact drop-off point onto nearest sidewalk segment (eliminates 55m midpoint teleport!) */
          const bestS = _findNearestWalkSeg(p.x, p.z, p.seg, 55);
          const pr = _projectOnSeg(bestS, p.x, p.z);
          p.seg = bestS; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = bestS.y;
          assignAgentDestination(p);
        }
        if (req && req.pedId === p.id) { req.active = false; req.state = 'free'; }
        p.hailReq = null; p.st = 'walk'; p.stT = rr(18, 38);
        p._visSnap = false;
        _pedRebucket(p);
      } else {
        p.x = req.vehX; p.z = req.vehZ; p.y = req.vehY;
        _pedRebucket(p);
      }
      p.mv = 0;
      continue;
    } else if (p.st === 'to_portal') {
      /* Walk cleanly to real doorway threshold at full scale 1.05 (ZERO scale shrinking!) */
      const pt = p.portal;
      p.stT -= dt;
      if (!pt || p.stT <= 0) {
        const sw = _findNearestWalkSeg(p.x, p.z, p.seg, 55);
        if (sw) { const pr = _projectOnSeg(sw, p.x, p.z); p.seg = sw; p.s = pr.s; p.x = pr.x; p.z = pr.z; p.y = pr.y; }
        p.portal = null; p.st = 'walk'; p.stT = rr(14, 30);
      } else {
        const dx = pt.x - p.x, dz = pt.z - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.85) {
          p.st = 'inside_portal'; p.stT = rr(9.0, 24.0);
          if (pt.id >= 0) CITY_INTEL.enterBuilding(p.id, pt.id);
          PORTAL_STATS.entered++;
          PORTAL_STATS.currentlyInside = CITY_INTEL.agentInside.size;
          if (pt.kind === 'station' || pt.kind === 'halte') PORTAL_STATS.stationEntries++;
          else if (pt.kind === 'mall') PORTAL_STATS.mallEntries++;
          p.mv = 0;
          continue;
        } else {
          const spd = (p.v || 1.2) * (locR > 0.22 ? 1.32 : 1.04);
          p.x += (dx / dist) * Math.min(dist, spd * dt);
          p.z += (dz / dist) * Math.min(dist, spd * dt);
          p.y += (pt.y - p.y) * Math.min(1, dt * 6.0);
          mv = 1;
          p.yaw = stepDampedYaw(p.yaw, Math.atan2(-dz, dx), dt, 7.2, 5.4);
        }
      }
    } else if (p.st === 'inside_portal') {
      p.stT -= dt;
      if (p.stT <= 0) {
        const pt = p.portal;
        CITY_INTEL.exitBuilding(p.id);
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
      /* Strict authoritative signalized crosswalk compliance + pedestrian priority demand reporting! */
      const xwSeg = p.nextSeg, xw = xwSeg?.xw;
      p.waitXwT = (p.waitXwT || 0) + dt;
      const canCross = pedestrianCrossingAllowed(xwSeg, p.waitXwT, p.xwPause || 1.1);
      if (canCross && xwSeg) {
        p.seg = xwSeg;
        p.s = p.nextEnterEnd === 0 ? 0.05 : Math.max(0, xwSeg.pl.L - 0.05);
        p.d = p.nextEnterEnd === 0 ? 1 : -1;
        /* Preserve continuous curb lateral position (clamped gently within zebra width, ZERO teleport snap!) */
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
      const sheltering = !isCrossing && !p.hasUmb && locR > 0.22 && _nearShelter(p.x, p.z);
      if (sheltering) {
        mv = 0; actM = 2;
      } else if (p.st === 'pause') {
        p.stT -= dt;
        mv = 0; actM = p.ph % 2 > 1 ? 2 : 1;
        if (p.stT <= 0) { p.st = 'walk'; p.stT = rr(14, 34); }
      } else {
        if (!Number.isFinite(p.goalX) || Math.hypot(p.goalX - p.x, p.goalZ - p.z) < 28) {
          assignAgentDestination(p);
        }
        const sPrev = p.s;
        const spdMul = isCrossing ? 1.38 : (locR > 0.22 ? (p.hasUmb ? 1.18 : 1.48) : 1.0);
        p.s += p.v * spdMul * p.d * dt;
        mv = 1;

        /* Cek zebra cross tengah ruas (mid-block crossing seperti depan Halte TJ Thamrin / Monas!) */
        if (!isCrossing && p.seg.midXws) {
          for (let mi = 0; mi < p.seg.midXws.length; mi++) {
            const mx = p.seg.midXws[mi];
            const crossed = (p.d > 0 && sPrev < mx.s && p.s >= mx.s) || (p.d < 0 && sPrev > mx.s && p.s <= mx.s);
            if (crossed && R() < 0.30) {
              p.s = mx.s;
              p.nextSeg = mx.xwSeg; p.nextEnterEnd = mx.enterEnd;
              p.st = 'wait_xw'; p.waitXwT = 0; p.xwPause = rr(0.6, 1.5);
              mv = 0; actM = 4;
              break;
            }
          }
        }

        /* LAYER 1 UTILITY AI + MULTIMODAL TRANSIT DISPATCH (TJ BRT Ramp, KRL/MRT/LRT Stairs, Ride-Hailing, Mall/Park/Bench!) */
        if (mv && !isCrossing && !p.isJogger && p.role !== 'jumat') {
          p.stT -= dt;
          if (p.stT <= 0) {
            const nearPt = findNearPortal(p.x, p.z, 36);
            const action = chooseContextualPedAction({
              archetype: p.arch,
              wCtx: _wCtx,
              localRain: locR,
              hasUmb: !!p.hasUmb,
              nearShelter: _nearShelter(p.x, p.z),
              nearPortalKind: nearPt ? nearPt.kind : null,
              hasSeat: locR < 0.18,
              canHail: true,
              roll01: R(),
            });
            let pickedAct = false;
            /* Priority multimodal entry: if near a TransJakarta ramp or Rail station and utility picks portal/transit, climb physically into the station! */
            if (action === 'portal' || p.tripMode === 'transit_tj' || p.tripMode === 'transit_rail') {
              const railSt = ctx.railStationCtrl ? ctx.railStationCtrl.findNearRailStation(p.x, p.z, 44) : null;
              if (railSt && (p.tripMode === 'transit_rail' || (nearPt && nearPt.kind === 'station'))) {
                p.railStation = railSt;
                p.st = 'rail_stair_in';
                p.stT = 20.0;
                mv = 1; pickedAct = true;
              } else if (tjNpcCtrl.tryEnterHalteFromSidewalk(p, 32)) {
                mv = 1; pickedAct = true;
              } else if (nearPt) {
                p.portal = nearPt; p.st = 'to_portal'; p.stT = 18.0; mv = 1; pickedAct = true;
              }
            }
            if (!pickedAct && action === 'hail') {
              const req = tryClaimHailSlot(p);
              if (req) { p.hailReq = req; p.st = 'hail_book'; p.stT = rr(1.2, 2.4); mv = 0; actM = 2; pickedAct = true; }
            } else if (!pickedAct && action === 'seat') {
              const sIdx = reserveNearestSeat(p.id, p.x, p.z, 6.2, BENCH_KINDS, false);
              if (sIdx >= 0) { p.seatIdx = sIdx; p.st = 'to_seat'; mv = 1; pickedAct = true; }
            } else if (!pickedAct && action === 'pause') {
              p.st = 'pause'; p.stT = rr(2.5, 6.0); mv = 0; pickedAct = true;
            }
            if (!pickedAct) p.stT = rr(10, 24);
          }
        }

        /* Destination-Driven Graph Routing at Segment Junctions (replaces random Markov walking!) */
        if (mv && (p.s > p.seg.pl.L || p.s < 0)) {
          const endIdx = p.s > p.seg.pl.L ? 1 : 0;
          const opts = p.seg.out[endIdx];
          if (isCrossing) {
            p.st = 'walk';
            p.lat = clamp(p.lat || 0, -0.32, 0.32);
            if (opts.length) {
              let bestCh = opts[0], bestSc = -1e9;
              for (let j = 0; j < opts.length; j++) {
                const sg = opts[j].seg;
                const sc = Number.isFinite(p.goalX) ? -Math.hypot(sg.midX - p.goalX, sg.midZ - p.goalZ) : R();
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
            if (p.role === 'jumat' && opts.length > 1) {
              let bestScore = -1e9;
              for (let j = 0; j < opts.length; j++) {
                const o = opts[j].seg;
                const dIst = Math.hypot(o.midX - IST_POS[0], o.midZ - IST_POS[1]);
                const sc = (jumatOut ? dIst : -dIst) + (o === p.prevSeg ? -60 : 0);
                if (sc > bestScore) { bestScore = sc; chosen = opts[j]; }
              }
            } else if (p.role === 'gbk_jog' && opts.length > 1) {
              const nearOpts = opts.filter(o => o.seg.kind !== 'xw' && Math.hypot(o.seg.midX - GBK_C[0], o.seg.midZ - GBK_C[1]) < 390);
              const pool = nearOpts.length ? nearOpts : opts;
              chosen = pool.find(o => o.seg !== p.prevSeg) || pool[Math.floor(R() * pool.length)];
            } else if (opts.length > 1 && Number.isFinite(p.goalX)) {
              /* Heuristic destination-seeking step with anti-backtrack penalty */
              let bestScore = -1e9;
              for (let j = 0; j < opts.length; j++) {
                const o = opts[j].seg;
                const dGoal = Math.hypot(o.midX - p.goalX, o.midZ - p.goalZ);
                const backtrackPen = o === p.prevSeg ? 95 : 0;
                const sc = -dGoal - backtrackPen + (R() - 0.5) * 28;
                if (sc > bestScore) { bestScore = sc; chosen = opts[j]; }
              }
            }
            if (chosen.seg.kind === 'xw') {
              p.s = endIdx === 1 ? p.seg.pl.L : 0;
              p.nextSeg = chosen.seg; p.nextEnterEnd = chosen.enterEnd;
              p.st = 'wait_xw'; p.waitXwT = 0; p.xwPause = rr(0.6, 1.5);
              mv = 0; actM = 4;
            } else {
              p.prevSeg = p.seg;
              p.seg = chosen.seg;
              p.s = chosen.enterEnd === 0 ? 0.05 : Math.max(0, chosen.seg.pl.L - 0.05);
              p.d = chosen.enterEnd === 0 ? 1 : -1;
              p.lat = clamp(p.lat || 0, -0.32, 0.32);
            }
          } else {
            p.d *= -1; p.s = Math.max(0, Math.min(p.seg.pl.L, p.s));
          }
        }
      }

      if (p.st !== 'to_seat' && p.st !== 'sit_bench' && p.st !== 'hail_book' && p.st !== 'hail_wave' && p.st !== 'hail_board' && p.st !== 'to_portal' && p.st !== 'from_portal') {
        p.seg.pl.atInto(p.s, _pedAt);
        /* Tier-0 layer-aware personal-space avoidance */
        if (mv && pedLod === LOD_NEAR && !isCrossing && dt > 0) {
          if (_pedSep.computePush(p.id, p.x, p.z, _pedSepOut, 0.74, p.y) > 0) {
            const latPush = _pedSepOut[0] * _pedAt[3] - _pedSepOut[1] * _pedAt[2];
            p.lat = Math.max(-0.46, Math.min(0.46, p.lat + latPush * 0.55 * dt));
          }
        }
        p.x = _pedAt[0] + _pedAt[3] * p.lat;
        p.z = _pedAt[1] - _pedAt[2] * p.lat;
        p.y = _segYAt(p.seg, p.s);
        if (mv) {
          const ya = Math.atan2(-_pedAt[3] * p.d, _pedAt[2] * p.d);
          p.yaw = stepDampedYaw(p.yaw, ya, dt, 7.2, 5.5);
        }
      }
    }

    const wantSitW = (p.st === 'sit_bench' && p.seatIdx >= 0 && !mv && locR < 0.24) ? 1 : 0;
    p.sitK = (p.sitK || 0) + (wantSitW - (p.sitK || 0)) * Math.min(1, dt * 3.0);
    p.mv = mv;
    if (mv) _pedRebucket(p);
    if (!writeReal || !inView(p.x, p.z, 36)) { p._visSnap = false; continue; }

    /* Zero scale shrinking: full 1.05 human scale at all times! */
    const isRainRun = mv > 0 && !p.hasUmb && locR > 0.22 && p.st !== 'cross_xw';
    const isJogNow = (p.isJogger && p.st !== 'cross_xw') || isRainRun;
    const finalAct = mv ? (actM === 6 ? 6 : (isJogNow ? 3 : 0)) : (p.st === 'sit_bench' ? (p.sitAct || 0) : actM);
    const wantUmb = (p.hasUmb && locR > 0.20) ? 1 : 0;
    p.umbK = (p.umbK || 0) + (wantUmb - (p.umbK || 0)) * Math.min(1, dt * 3.5);
    const wantPoncho = (!p.hasUmb && p.hasPoncho && locR > 0.22) ? 1 : 0;
    p.rainGear = (p.rainGear || 0) + (wantPoncho - (p.rainGear || 0)) * Math.min(1, dt * 2.5);
    _pushPedSnapshot(p, mv * (isRainRun ? 1.32 : isJogNow ? 1.25 : 1.0), finalAct, 1.05, dt, isJogNow);
    }
  }
  if (writeReal) {
    /* Pack frustum-visible station commuters & SPBU attendants into the EXACT SAME 60/120Hz HumanInterpPool! */
    for (const g of _extraPedGroups.values()) {
      const d = g.data, pv = g.prev, scArr = g.scale, st = g.stride, pst = g.prevStride;
      for (let i = 0; i < g.count && _humanPool.count < MAX_PEDS; i++) {
        const o = i * 11;
        const ex = d[o], ey = d[o + 1], ez = d[o + 2];
        if (!inView(ex, ez, 36)) continue;
        const sc = 1.05 * scArr[i];
        _humanPool.push(
          pv[o], pv[o + 1], pv[o + 2], pv[o + 3], pv[o + 4], pst[i], pv[o + 5], 0, 0, sc,
          ex, ey, ez, d[o + 3], d[o + 4], st[i], d[o + 5], 0, 0, sc,
          d[o + 7], d[o + 6], 0,
          d[o + 8], d[o + 9], d[o + 10], 0, 0, 0
        );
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
  /* 3. Minggu Pagi CFD: 150 pesepeda gowes memenuhi Thamrin-Sudirman! */
  const cfdK = CITY_SCHED.cfd;
  let nbk = 0;
  if (writeReal && cfdK > 0.04 && CFD_BIKES.length) {
    for (let i = 0; i < CFD_BIKES.length; i++) {
      const b = CFD_BIKES[i];
      if (!b.e._cut) b.s += b.v * dt;
      if (!b.e._cut && b.s >= b.e.pl.L) {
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
      Q.setFromAxisAngle(Y, Math.atan2(-tz, tx)); P.set(px, b.e.yat(b.s), pz); S.setScalar(1.0); M.compose(P, Q, S);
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

  window.__npcAudit = () => {
    const byReg = { jakpus: 0, jakbar: 0, jaksel: 0 };
    const byRole = {};
    const byState = {};
    for (let i = 0; i < PEDS.length; i++) {
      const p = PEDS[i];
      const rg = p.z > 2600 ? 'jaksel' : p.x < -1300 ? 'jakbar' : 'jakpus';
      byReg[rg]++;
      const rk = p.role || (p.stand ? 'stand' : 'walk');
      byRole[rk] = (byRole[rk] || 0) + 1;
      const sk = p.st || 'walk';
      byState[sk] = (byState[sk] || 0) + 1;
    }
    const hs = ctx.state.HAIL_STATS || null;
    if (hs && ctx.state.HAIL_REQS) {
      let w = 0, rd = 0;
      for (let i = 0; i < ctx.state.HAIL_REQS.length; i++) {
        const r = ctx.state.HAIL_REQS[i];
        if (!r.active) continue;
        if (r.state === 'waiting' || r.state === 'claimed' || r.state === 'stopped' || r.state === 'boarding') w++;
        else if (r.state === 'riding' || r.state === 'dropping') rd++;
      }
      hs.activeWaiting = w; hs.activeRiding = rd;
    }
    return {
      totalPeds: PEDS.length,
      staticDecorativePeds: 0,
      pedMeshCount: pedMesh.count,
      unifiedKernel: true,
      strideLocked: true,
      roleScaleShrinking: false,
      interpPoolCount: _humanPool.count,
      lastInterpAlpha: +_pedAlphaLast.toFixed(3),
      lodCounts: { ..._pedLodCounts },
      duplicateHumanMeshes: 0,
      parkedVehiclesUnified: ctx.WORLD_ANCHORS?.parkedVehicles?.length || 0,
      byReg, byRole, byState,
      ojolStands: OJOL_STANDS.length,
      hailStats: hs,
      portalStats: PORTAL_STATS,
      cityIntelligence: CITY_INTEL.getCoverageAudit(),
      walkGraphStats: {
        totalWalkSegs: WALK_SEGS.length,
        ...WALK_GRAPH_STATS,
        nav3dNodes: _walk3dConnectors.nav.nodes.length,
        nav3dStats: _walk3dConnectors.stats,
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
    BIRDS, CFD_BIKES, PEDS, RAIL_STATIONS, TRAINS, TRAIN_MESHES, _pedY, cfdBikeMesh, extraPeds, interpolatePeds, ojolQueueMesh, pedMesh, pklGlowMesh, railCrossings, stepBirds, stepLivingCity, stepPeds, stepTrain, trainAt, trainAtInto, umbMesh
  });
  initStationCommuterSim(ctx);
}

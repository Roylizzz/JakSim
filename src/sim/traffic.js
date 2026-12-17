import { sugbkNoThroughTraffic } from '../world/landmarks/sugbk-loop.js';
import { indexSpawnWeights as wsum, pickSpawnEdge, scanSpawnEdges } from './spawn-weights.js';
import { inDprPrecinct } from '../world/landmarks/dpr-precinct-plan.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CEL_VEHICLE_GLSL } from '../shaders/cel-shaders.js';
import { indexStaticTriangles } from '../world/index-static-triangles.js';
import { buildVehicleGeometries } from './traffic-models.js';
import { createTransJakartaLiverySystem, TJ_FLEET_PALETTE } from './transjakarta-livery.js';
import { createContainerLiverySystem, CONTAINER_PALETTE, TRACTOR_CAB_PALETTE } from './container-livery.js';
import { createParkedGrid, CAR_HEX } from './parked-cars.js';
import { wreckRearPose } from '../disaster/vehicle-wreck.js';
import { createFleetLiverySystem, FLEET_BODY_COL } from './fleet-livery.js';
import { attachCpuDropOnUpload, wrapSharedGeometry } from '../world/tile-stream-manager.js';
import {
  VEH_KINEMATICS,
  evaluateWorldContext,
  computeOdDemand,
  scoreOdNextEdge,
  evaluateJunctionEntry,
  computeCurvatureSpeedLimit,
  stepJerkLimitedAccel,
  stepVehicleKinematics,
  stepNonholonomicLaneChange,
  stepArticulatedTrailer,
  evaluateMotoSublaneFilter,
  TrafficInterpPool,
} from './unified-agent-kernel.js';
import {
  buildJunctionTopology,
  UnifiedJunctionController,
  classifyTurnKind,
  TURN_STRAIGHT,
  TURN_RIGHT,
  CTRL_SIGNALIZED,
  CTRL_STOP,
} from './junction-control.js';
import { doesEdgeCrossJpl } from './rail-crossings.js';
import {
  createTrafficEventDirector,
  INC_MOGOK,
  INC_ACCIDENT,
  INC_ROADWORK,
} from './traffic-events.js';
import {
  VEH_OBB_DIM,
  REAR_OBB_DIM,
  VSP_FLAG_BUS,
  VSP_FLAG_TOLL,
  VSP_FLAG_LINK,
  VSP_FLAG_GREEN_PROT,
  VSP_FLAG_EMERGENCY,
  VSP_FLAG_REAR,
  VSP_FLAG_LANE_CHANGING,
  VSP_FLAG_STATIC,
  computePhysicalLaneCount,
  clearParallelOverlappingLanes,
  createVehicleSpatialWorld,
} from './vehicle-spatial-physics.js';
import {
  createVehiclePortalRegistry,
  evalPortalPathInto,
} from './vehicle-portals.js';

// Offline atlas audits can build the real directed graph and its crossings
// without allocating vehicle meshes, instanced pools or GPU materials.
export async function initTraffic(ctx, {graphOnly=false}={}) {
  const {
    Buckets, CFG, DX, PL, Qd, R, RAILPL, ROADS, SX0, SX1, SZ0, SZ1, U, chunkKey, colorize, fillAttr, groundMat, hj, loaderSet, ortho, patch, pick, renderer, rep, ribbon, rr, scene, tick0, toXZ
  } = ctx;
  loaderSet('Menyusun graf lalu lintas…', 0.72); await tick0();
  const DRIVE = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'busway', 'living_street', 'service']);
  const CLSW = {
    motorway: 21, motorway_link: 8.0,
    trunk: 17.5, trunk_link: 6.2,
    primary: 15.5, primary_link: 5.5,
    secondary: 10.2, secondary_link: 4.2,
    tertiary: 4.2, tertiary_link: 1.8,
    residential: 0.78, unclassified: 0.75,
    living_street: 0.34, service: 0.20,
    busway: 1.8
  };

  /* ================================================================
     CITY SCHEDULE ENGINE (Rutinitas Kota Jakarta: Jam Sibuk Macet Panjang, Siang, Malam PKL, Jumat Istiqlal, Minggu CFD)
     ================================================================ */
  const CITY_SCHED = {
    dayMode: 0, /* 0 = Hari Kerja, 1 = Jumat Siang (Istiqlal), 2 = Minggu Pagi CFD (Thamrin-Sudirman) */
    rushAM: 0, rushPM: 0, pulangKerja: 0, rush: 0, midday: 0, nightPKL: 0, lateNight: 0, jumat: 0, cfd: 0, jamK: 0.35, ojolK: 0.7, scrubBurst: 0, lastH: -1,
    update(h) {
      const ss = THREE.MathUtils.smoothstep;
      if (this.lastH >= 0 && Math.abs(h - this.lastH) > 0.25) this.scrubBurst = 2.8;
      this.lastH = h;
      const am = ss(h, 6.0, 6.9) * (1 - ss(h, 9.1, 10.1));
      /* Pulang Kerja Jakarta 17:00 - 19:30 (puncak macet sore-malam hari kerja & Jumat sore!) */
      const pmRaw = ss(h, 16.20, 17.00) * (1 - ss(h, 19.35, 20.65));
      const pmDayMul = this.dayMode === 2 ? 0.45 : (this.dayMode === 1 ? 1.08 : 1.0);
      this.cfd = this.dayMode === 2 ? ss(h, 5.4, 6.1) * (1 - ss(h, 10.0, 11.0)) : 0;
      this.jumat = this.dayMode === 1 ? ss(h, 10.6, 11.3) * (1 - ss(h, 13.3, 14.3)) : 0;
      this.rushAM = am * (1 - this.cfd);
      this.rushPM = THREE.MathUtils.clamp(pmRaw * pmDayMul, 0, 1.0);
      this.pulangKerja = this.dayMode === 2 ? 0 : ss(h, 16.55, 17.05) * (1 - ss(h, 19.25, 20.25));
      this.rush = Math.max(this.rushAM, this.rushPM);
      this.midday = ss(h, 11.0, 12.0) * (1 - ss(h, 13.8, 14.9));
      this.nightPKL = Math.max(ss(h, 17.2, 18.4), 1 - ss(h, 0.4, 2.2));
      this.lateNight = ss(h, 0.2, 1.2) * (1 - ss(h, 4.2, 5.4));
      /* Dini hari lancar kencang (0.04), siang lancar hidup (0.28), jam sibuk pagi & pulang kerja 17-19 MACET PANJANG (1.0)! */
      const dayBase = ss(h, 5.4, 6.8) * (1 - ss(h, 21.8, 23.8)) * (1 - this.cfd * 0.65);
      this.jamK = THREE.MathUtils.clamp(dayBase * 0.28 + Math.max(this.rushAM * 0.74, this.rushPM * 0.84), 0.04, 1.0);
      this.ojolK = THREE.MathUtils.clamp(0.18 + dayBase * 0.48 + this.rush * 0.46 + this.nightPKL * 0.24 - this.lateNight * 0.25, 0.12, 1.0);
    }
  };
  CITY_SCHED.update(CFG.hour);

  const _TH_A = toXZ(106.8229, -6.1785), _TH_B = toXZ(106.7994, -6.2294);
  const _isThamrinSudirman = (x, z, name) => {
    if (/thamrin|sudirman/i.test(name || '')) return true;
    if (z < _TH_A[1] - 60 || z > _TH_B[1] + 90) return false;
    const dx = _TH_B[0] - _TH_A[0], dz = _TH_B[1] - _TH_A[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - _TH_A[0]) * dx + (z - _TH_A[1]) * dz) / l2));
    return Math.hypot(x - (_TH_A[0] + dx * u), z - (_TH_A[1] + dz * u)) < 95;
  };

  const ARTERY_SET = new Set(['motorway', 'trunk', 'primary', 'secondary']);

  /* Magnet kepadatan kendaraan nyata se-Jakarta (Pusat + Barat + Selatan) */
  const TRAFFIC_HOTSPOTS = [
    { p: toXZ(106.82300, -6.19498), r: 480, m: 7.4, zone: 'hi' },    // Bundaran HI & Jl. M.H. Thamrin
    { p: toXZ(106.82714, -6.17539), r: 560, m: 5.6, zone: 'monas' }, // Lingkar Monas / Medan Merdeka / Stasiun Gambir / Patung Kuda
    { p: toXZ(106.81350, -6.18620), r: 520, m: 7.2, zone: 'ta' },    // Pasar & Stasiun Tanah Abang
    { p: toXZ(106.82290, -6.20070), r: 420, m: 6.2, zone: 'hi' },    // Sudirman / Dukuh Atas / Karet
    { p: toXZ(106.82020, -6.16820), r: 420, m: 6.4, zone: 'tomang_pm' }, // Simpang Harmoni / Gajah Mada / Hayam Wuruk / Suryopranoto
    { p: [-1150, -1555],            r: 440, m: 7.4, zone: 'tomang_pm' }, // Jl. Suryopranoto · Petojo -> Harmoni (Macet Pulang Kerja!)
    { p: [-1660, -1430],            r: 460, m: 7.9, zone: 'tomang_pm' }, // Jl. Balikpapan Raya · Jembatan Cideng · Petojo (Macet Sore-Malam!)
    { p: [-2090, -1345],            r: 440, m: 7.8, zone: 'tomang_pm' }, // Jl. Kyai Caringin · RS Tarakan · Cideng Barat
    { p: [-2640, -990],             r: 470, m: 7.6, zone: 'tomang_pm' }, // Jl. Tomang Raya · Biak · Roxy
    { p: [-3180, -660],             r: 450, m: 7.4, zone: 'tomang_pm' }, // Jl. Tomang Raya Barat · Keluar Tol Tomang
    { p: toXZ(106.80250, -6.16950), r: 460, m: 5.8, zone: 'ta' },    // Cideng / Roxy / Kyai Tapa
    { p: toXZ(106.84150, -6.17650), r: 440, m: 4.8, zone: 'monas' }, // Senen / Kwitang / Gunung Sahari
    { p: toXZ(106.79480, -6.17820), r: 500, m: 7.0, zone: 'tomang_pm' }, // Simpang Susun Tomang / Tol Merak / S. Parman
    { p: [-4020, -140],             r: 600, m: 6.8, zone: 'tol' },   // Tol Jakarta-Merak · GT Tomang · Mall Taman Anggrek · GT Tanjung Duren
    { p: [-4355, -1815],            r: 420, m: 6.0, zone: 'tol' },   // Simpang Grogol · Trisakti · UNTAR · Tol Pluit/Dalam Kota
    { p: toXZ(106.79800, -6.19750), r: 480, m: 6.4, zone: 'tol' },   // Slipi · Kemanggisan · Tol Dalam Kota
    { p: toXZ(106.80000, -6.21020), r: 460, m: 6.0, zone: 'tol' },   // DPR/MPR RI · Tol Dalam Kota · Stasiun Palmerah
    { p: toXZ(106.81250, -6.20850), r: 420, m: 5.4, zone: 'hi' },    // Bendungan Hilir (Benhil) · Pejompongan
    { p: toXZ(106.81300, -6.22060), r: 560, m: 7.8, zone: 'tol' },   // Simpang Susun Semanggi · Gatot Subroto · Sudirman
    { p: toXZ(106.82150, -6.22480), r: 480, m: 6.8, zone: 'tol' },   // Gatot Subroto · Kuningan · Komdak
    { p: toXZ(106.80820, -6.22620), r: 520, m: 7.2, zone: 'hi' },    // SCBD · Pacific Place · District 8 · BEI
    { p: toXZ(106.79980, -6.22780), r: 540, m: 6.6, zone: 'hi' },    // GBK · Plaza Senayan · Senayan City · Bundaran Senayan
    { p: toXZ(106.80950, -6.23550), r: 480, m: 5.5, zone: 'hi' },    // Senopati · Gunawarman · Kebayoran Baru
    { p: toXZ(106.79850, -6.24220), r: 580, m: 7.2, zone: 'ta' },    // CSW · ASEAN · M Bloc · Taman Literasi · Blok M · Melawai
  ];

  /* Titik leher-botol (chokepoint) macet nyata Jakarta saat Jam Sibuk:
     Membatasi debit keluar di mulut simpang/weaving sehingga antrean macet panjang terbentuk FISIK oleh IDM ke belakang!
     pmBoost > 1 memperkuat penyempitan khusus saat Pulang Kerja 17:00-19:30 (koridor Tomang -> Kyai Caringin -> Balikpapan Raya -> Suryopranoto -> Harmoni!). */
  const CHOKEPOINTS = [
    { p: toXZ(106.8012, -6.2028), r: 190, k: 1.00, pmBoost: 1.15 }, // Tol Dalam Kota Slipi - Pejompongan exit weaving
    { p: toXZ(106.8142, -6.2212), r: 215, k: 1.00, pmBoost: 1.18 }, // Simpang Susun Semanggi & Tol Dalam Kota - Gatot Subroto
    { p: toXZ(106.7932, -6.1786), r: 215, k: 0.96, pmBoost: 1.32 }, // Simpang Susun Tomang & GT Tomang
    { p: [-3180, -660],           r: 235, k: 0.90, pmBoost: 1.38 }, // Jl. Tomang Raya Barat (Keluar Tol Tomang -> Roxy)
    { p: [-2640, -990],           r: 245, k: 0.92, pmBoost: 1.42 }, // Jl. Tomang Raya · Biak · Roxy
    { p: [-2090, -1345],          r: 245, k: 0.95, pmBoost: 1.46 }, // Jl. Kyai Caringin · RS Tarakan
    { p: [-1860, -1405],          r: 235, k: 0.96, pmBoost: 1.48 }, // Jl. Kyai Caringin / Jembatan Cideng Barat
    { p: [-1660, -1430],          r: 245, k: 0.97, pmBoost: 1.48 }, // Jl. Balikpapan Raya · Cideng · Petojo
    { p: [-1420, -1465],          r: 230, k: 0.95, pmBoost: 1.44 }, // Jl. Balikpapan Raya Timur -> Suryopranoto
    { p: [-1150, -1555],          r: 235, k: 0.93, pmBoost: 1.42 }, // Jl. Suryopranoto · Petojo -> Harmoni
    { p: [-4355, -1815],          r: 185, k: 0.90, pmBoost: 1.12 }, // Simpang Grogol - S. Parman
    { p: toXZ(106.8230, -6.1950), r: 180, k: 0.94, pmBoost: 1.18 }, // Bundaran HI weaving
    { p: toXZ(106.8016, -6.2275), r: 190, k: 0.92, pmBoost: 1.15 }, // Bundaran Senayan - Sudirman
    { p: toXZ(106.7986, -6.2422), r: 190, k: 0.92, pmBoost: 1.15 }, // CSW - ASEAN - Blok M
    { p: toXZ(106.8135, -6.1862), r: 200, k: 0.95, pmBoost: 1.15 }, // Pasar Tanah Abang - Jatibaru
    { p: toXZ(106.8202, -6.1682), r: 195, k: 0.92, pmBoost: 1.30 }, // Simpang Harmoni
    { p: toXZ(106.8086, -6.2248), r: 170, k: 0.88, pmBoost: 1.22 }, // SCBD - Sudirman exit
    { p: toXZ(106.8229, -6.2007), r: 165, k: 0.88, pmBoost: 1.20 }, // Dukuh Atas - Karet
  ];

  /* ================================================================
     TOPOLOGY-AWARE POLYLINE SPLITTING & ELEVATION-GUARDED ROAD GRAPH
     ================================================================ */
  const NODES = new Map(), EDGES = [], CFD_EDGES = [];
  const nkey = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  const vkey3 = (p, y) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2) + ',' + Math.round(y / 3.2);
  const rdElev = (rd, s) => rd.yfn ? rd.yfn(s) : rd.y0;
  /* Zona steril Kompleks Parlemen DPR/MPR/DPD RI: NOL kendaraan umum/ojol/angkot/bajaj masuk menembus gerbang & halaman DPR!
     Poligon berada ketat di DALAM pagar keliling (Jl. Gatot Subroto, Tol Dalam Kota, Tentara Pelajar & Lapangan Tembak 100% tetap lancar!) */
  const _inDprNoTraffic = inDprPrecinct;
  /* Ring-1 Kompleks Istana Kepresidenan RI & Kemensetneg: nol motor/lalu lintas umum masuk ke dalam jalan servis internal kawasan Istana! */
  const _inIstanaRestricted = (x, z) => x >= -645 && x <= -215 && z >= -1768 && z <= -1382;
  const ELIGIBLE_ROADS = [];
  for (const rd of ROADS) {
    const r = rd.r;
    if (!DRIVE.has(r.c) || sugbkNoThroughTraffic(r.id)) continue;
    if (rd.pl.L < 2.2) continue;
    if (r.c === 'service' && (r.w < 2.8 || (rd.pl.L < 10 && !r._garageThroat) || rd.y0 < 0.16)) continue;
    /* Tolak seluruh jalan internal Kompleks Parlemen DPR/MPR RI (biarkan jalan protokol luar tetap hidup 100%!) */
    if (!/Gatot Subroto|Tol Dalam Kota|Tentara Pelajar|Lapangan Tembak|Gerbang Pemuda/i.test(r.n || '')) {
      const pMid = rd.pl.at(rd.pl.L * 0.5);
      const p0 = rd.pl.p[0], p1 = rd.pl.p[rd.pl.p.length - 1];
      /* a gated access stub that only touches the precinct would end in a U-turn at the fence, so drop it too */
      const stub = (r.c === 'service' || r.c === 'living_street') && (_inDprNoTraffic(p0[0], p0[1]) || _inDprNoTraffic(p1[0], p1[1]));
      const istanaInner = (r.c === 'service' || r.c === 'living_street') && (_inIstanaRestricted(pMid[0], pMid[1]) || (_inIstanaRestricted(p0[0], p0[1]) && _inIstanaRestricted(p1[0], p1[1])));
      if (/Kompleks Parlemen|Dpr|Mpr/i.test(r.n || '') || stub || istanaInner || _inDprNoTraffic(pMid[0], pMid[1]) || (_inDprNoTraffic(p0[0], p0[1]) && _inDprNoTraffic(p1[0], p1[1]))) continue;
    }
    ELIGIBLE_ROADS.push(rd);
  }
  const vTouchCount = new Map();
  for (const rd of ELIGIBLE_ROADS) {
    const seen = new Set();
    const pts = rd.pl.p, cs = rd.pl.c;
    for (let i = 0; i < pts.length; i++) {
      const k = vkey3(pts[i], rdElev(rd, cs[i]));
      if (!seen.has(k)) {
        seen.add(k);
        vTouchCount.set(k, (vTouchCount.get(k) || 0) + 1);
      }
    }
  }

  const NO_TOLL_TYPES = new Set(['moto', 'bajaj', 'mikro']);
  function canUseEdge(type, e) {
    if (!e || e._cut) return false;
    if (e.bus) return type === 'bus';
    /* INVARIAN MUTLAK JAKARTA: TOL KHUSUS RODA 4+ (MOBIL, TAKSI, BOXVAN, TRUK, KONTAINER, BUS). NOL MOTOR/BAJAJ/MIKRO DI TOL! */
    if (e.isToll) return !NO_TOLL_TYPES.has(type);
    if (type === 'bus') return e.isArtery || (/link/.test(e.r.c || '') && e.r.w >= 6.0);
    if (type === 'coach') return !e.isAlley && !e.isNarrow && (e.isArtery || (/link/.test(e.r.c || '') && e.r.w >= 6.0));
    /* Truk kontainer 40ft khusus koridor tol & arteri logistik lebar (tidak masuk gang/jalan lokal sempit!) */
    if (type === 'container') {
      if (e.isAlley || e.isNarrow || e.cfdClosed) return false;
      const c = e.r.c || '';
      return c === 'trunk' || c === 'trunk_link' || ((c === 'primary' || c === 'primary_link') && e.r.w >= 7.2);
    }
    if (type === 'truck') return !e.isAlley && !e.isNarrow && (e.isArtery || /link/.test(e.r.c || '') || (e.r.c === 'tertiary' && e.r.w >= 6.2));
    if (type === 'boxvan') return !e.isNarrow;
    if (type === 'car' || type === 'taxi') return !e.isTinyAlley;
    if (type === 'mikro') return e.r.w >= 3.8;
    return true;
  }

  /* [INVARIAN KESELAMATAN REL MUTLAK]: Spatial hash seluruh segmen rel rendah (y < 4.5 m, termasuk transisi MRT Sisingamangaraja!)
     sehingga TIDAK ADA SATUPUN lajur busway maupun kendaraan umum yang bisa berjalan sejajar masuk ke badan rel atau menembus portal MRT!
     Perlintasan sebidang tegak lurus (|dot| <= 0.72) tetap 100% diizinkan melintas normal! */
  const LOW_RAIL_GRID = new Map(), LRG_C = 32;
  if (Array.isArray(RAILPL)) {
    for (const rl of RAILPL) {
      const ptsR = rl.pl?.p; if (!ptsR || ptsR.length < 2) continue;
      for (let i = 0; i < ptsR.length - 1; i++) {
        const a = ptsR[i], b = ptsR[i + 1];
        const sA = rl.pl.c[i], sB = rl.pl.c[i + 1];
        const yA = rl.yfn ? rl.yfn(sA) : (rl.y || 0);
        const yB = rl.yfn ? rl.yfn(sB) : (rl.y || 0);
        if (Math.min(yA, yB) >= 4.5) continue;
        const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.2) continue;
        const seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], tx: dx / len, tz: dz / len, isMrt: !!rl.isMrt };
        const pad = 6.5;
        for (let gx = Math.floor((Math.min(a[0], b[0]) - pad) / LRG_C); gx <= Math.floor((Math.max(a[0], b[0]) + pad) / LRG_C); gx++) {
          for (let gz = Math.floor((Math.min(a[1], b[1]) - pad) / LRG_C); gz <= Math.floor((Math.max(a[1], b[1]) + pad) / LRG_C); gz++) {
            const k = gx + ',' + gz;
            if (!LOW_RAIL_GRID.has(k)) LOW_RAIL_GRID.set(k, []);
            LOW_RAIL_GRID.get(k).push(seg);
          }
        }
      }
    }
  }
  const _clearLaneFromParallelRail = (lanePl, yMax) => {
    if (yMax >= 4.2 || !LOW_RAIL_GRID.size) return lanePl;
    let moved = false;
    const out = lanePl.p.map((pt, idx) => {
      let [x, z] = pt;
      const pPrev = lanePl.p[Math.max(0, idx - 1)], pNext = lanePl.p[Math.min(lanePl.p.length - 1, idx + 1)];
      const rdx = pNext[0] - pPrev[0], rdz = pNext[1] - pPrev[1], rlen = Math.hypot(rdx, rdz) || 1;
      const rtx = rdx / rlen, rtz = rdz / rlen;
      /* 1) Penjagaan keras kotak Portal & U-Trough MRT Sisingamangaraja (x in [-3222.4 .. -3210.6], z in [5502 .. 5630]) */
      if (z >= 5502 && z <= 5630 && x > -3222.4 && x < -3210.6) {
        x = x < -3216.5 ? -3223.8 : -3209.2;
        moved = true;
      }
      /* 2) Penjagaan paralel global terhadap seluruh segmen rel rendah (jarak aman >= 3.65 m dari sumbu rel) */
      const arr = LOW_RAIL_GRID.get(Math.floor(x / LRG_C) + ',' + Math.floor(z / LRG_C));
      if (arr) {
        for (let si = 0; si < arr.length; si++) {
          const s = arr[si];
          const dot = Math.abs(rtx * s.tx + rtz * s.tz);
          if (dot < 0.72) continue; /* perlintasan sebidang melintang: loloskan */
          const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez || 1;
          const u = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / l2));
          const cx = s.ax + ex * u, cz = s.az + ez * u;
          const vx = x - cx, vz = z - cz, d = Math.hypot(vx, vz);
          const minClr = s.isMrt ? 4.4 : 3.55;
          if (d < minClr) {
            const push = minClr - d + 0.25;
            if (d > 0.05) { x += (vx / d) * push; z += (vz / d) * push; }
            else { x += s.tz * push; z -= s.tx * push; }
            moved = true;
          }
        }
      }
      return [x, z];
    });
    return moved ? new PL(out) : lanePl;
  };

  const _roadIdxMap = new Map();
  let _narrowLanesCapped = 0;
  for (const rd of ELIGIBLE_ROADS) {
    const r = rd.r, pts = rd.pl.p, cs = rd.pl.c, totL = rd.pl.L;
    const roadKey = r.id ?? r;
    let roadIdx = _roadIdxMap.get(roadKey);
    if (roadIdx === undefined) { roadIdx = _roadIdxMap.size; _roadIdxMap.set(roadKey, roadIdx); }
    const splitIdx = [0];
    let lastS = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const k = vkey3(pts[i], rdElev(rd, cs[i]));
      if ((vTouchCount.get(k) || 0) >= 2 && (cs[i] - lastS) >= 1.8 && (totL - cs[i]) >= 1.8) {
        splitIdx.push(i);
        lastS = cs[i];
      }
    }
    splitIdx.push(pts.length - 1);

    const isArtery = ARTERY_SET.has(r.c);
    const isToll = /^motorway/.test(r.c || '') || /\btol\b|simpang susun/i.test(r.n || '');
    const isAlley = r.c === 'living_street' || r.c === 'service' || (r.c === 'residential' && r.w < 5.2);
    const isNarrow = r.w < 4.4 || r.c === 'living_street' || r.c === 'service';
    const isTinyAlley = r.w < 3.4;

    /* [TRUE MULTI-LANE AWARENESS WITH PHYSICAL WIDTH INVARIANT]:
       Derive lanes per direction from OSM `r.ln` AND physical asphalt width `r.w`, clamping
       to physical vehicle width (`MIN_PHYS_LANE_W_M = 2.55 m`, busway `3.05 m`) so narrow OSM
       roads with inflated `lanes` tags never stack vehicles side-by-side in 1.25 m lanes! */
    const explicitScbdLn = r.o ? (ctx.scbdLoop?.laneCounts?.get(r) ?? null) : null;
    const laneSpec = computePhysicalLaneCount(r.c, r.w, !!r.o, r.ln, isAlley, isTinyAlley, explicitScbdLn);
    const lanesPerDir = laneSpec.lanesPerDir;
    const lw = laneSpec.lw;
    if (laneSpec.capped) _narrowLanesCapped++;

    for (let si = 0; si < splitIdx.length - 1; si++) {
      const i0 = splitIdx[si], i1 = splitIdx[si + 1];
      const subPts = pts.slice(i0, i1 + 1);
      const subPl = (si === 0 && splitIdx.length === 2) ? rd.pl : new PL(subPts);
      if (subPl.L < 1.5) continue;
      const sStart = cs[i0], sEnd = cs[i1];
      const dirs = r.o ? [subPl] : [subPl, subPl.reversed()];
      dirs.forEach((pl, di) => {
        const lanes = [];
        const laneOffs = [];
        const rev = di === 1;
        const yA = rdElev(rd, rev ? sEnd : sStart);
        const yB = rdElev(rd, rev ? sStart : sEnd);
        const yMaxEdge = Math.max(yA, yB);
        /* LHT Indonesia (LAJUR KIRI): lanes[0] lajur kiri (lambat/tepi), lanes[last] lajur kanan (cepat/mendahului) */
        for (let k = 0; k < lanesPerDir; k++) {
          const off = r.w * 0.5 - (k + 0.5) * lw;
          laneOffs.push(off);
          lanes.push(_clearLaneFromParallelRail(pl.offset(off), yMaxEdge));
        }
        const midP = pl.at(pl.L * 0.5);
        const endP = pl.at(pl.L);
        const cfdClosed = r.c !== 'busway' && !isToll && !rd.yfn && _isThamrinSudirman(midP[0], midP[1], r.n);
        let hotM = isToll ? 6.5 : 1.0, zone = isToll ? 'tol' : 'city';
        for (const hs of TRAFFIC_HOTSPOTS) {
          if (Math.hypot(midP[0] - hs.p[0], midP[1] - hs.p[1]) < hs.r) {
            if (hs.m >= hotM) { hotM = hs.m; if (!isToll) zone = hs.zone; }
          }
        }
        let choke = 0, chokePM = 1.0;
        const isPmCorridor = /tomang raya|kyai caringin|balikpapan|suryopranoto|cideng timur|cideng barat|biak/i.test(r.n || '') || zone === 'tomang_pm';
        if (isArtery || isToll || isPmCorridor || /link/.test(r.c || '') || r.c === 'tertiary') {
          for (const cp of CHOKEPOINTS) {
            const dc = Math.hypot(endP[0] - cp.p[0], endP[1] - cp.p[1]);
            if (dc < cp.r) {
              const ck = cp.k * (1 - dc / cp.r * 0.45);
              if (ck > choke) { choke = ck; chokePM = Math.max(chokePM, cp.pmBoost || 1.0); }
            }
          }
          if (isPmCorridor && choke < 0.78) { choke = Math.max(choke, 0.82); chokePM = Math.max(chokePM, 1.38); }
        }
        const reg = midP[1] > 2600 ? 'jaksel' : midP[0] < -1300 ? 'jakbar' : 'jakpus';
        const a = vkey3(pl.p[0], yA);
        const b = vkey3(pl.p[pl.p.length - 1], yB);
        const isPodomoroDrive = /Podomoro Avenue|Tanjung Palapa|Tanjung Duren Timur I\b/i.test(r.n || '') || !!r._precinctSw || r.id === 'w453251099';
        const precinctFlowBoost = isPodomoroDrive ? (r.c === 'service' ? 5.8 : r.c === 'living_street' ? 2.4 : 4.0) : 1.0;
        const isLink = /link/.test(r.c || '');
        const isFrontage = !isToll && r.c !== 'busway' && (r.c === 'service' || r.c === 'residential' || r.c === 'unclassified' || r.c === 'tertiary' || r.c === 'living_street');
        const e = {
          i: EDGES.length, r, rd, pl, lanes, laneOffs, lw, rev, sStart, sEnd, yA, yB, a, b,
          midX: midP[0], midZ: midP[1], reg, choke, chokePM, isPmCorridor,
          veh: lanes.map(() => []),
          bus: r.c === 'busway', isArtery, isToll, isAlley, isNarrow, isTinyAlley,
          _roadIdx: roadIdx, _isLink: isLink, _isFrontage: isFrontage,
          _startJId: -1, _endJId: -1, _lastStepT: 0, _spbuExits: null,
          cfdClosed, hotM, zone,
          w: (CLSW[r.c] || 0.30) * precinctFlowBoost * pl.L * (1 + (hotM - 1) * 0.45) * (1 + (lanesPerDir - 1) * 0.42),
          light: null, out: [], uTurn: null, xws: null, jpls: null, spbuDocks: null
        };
        if (cfdClosed && pl.L > 14) CFD_EDGES.push(e);
        e.yat = s => {
          const sc = Math.max(0, Math.min(pl.L, s));
          return rd.yfn ? rd.yfn(rev ? (sEnd - sc) : (sStart + sc)) + 0.02 : rd.y0 + 0.02;
        };
        EDGES.push(e);
        if (!NODES.has(a)) NODES.set(a, { out: [], inn: [], x: pl.p[0][0], z: pl.p[0][1], y: yA });
        if (!NODES.has(b)) NODES.set(b, { out: [], inn: [], x: pl.p[pl.p.length - 1][0], z: pl.p[pl.p.length - 1][1], y: yB });
        NODES.get(a).out.push(e);
        NODES.get(b).inn.push(e);
      });
    }
  }

  /* Hubungkan keluar di setiap simpul (hindari putar balik langsung ke segmen balik ruas yang sama) */
  for (const [, n] of NODES) {
    for (const e of n.inn) {
      e.out = n.out.filter(o => !(o.r === e.r && o.rev !== e.rev && o.sStart === e.sStart));
    }
  }
  LOW_RAIL_GRID.clear();

  /* Static geometric clearance for parallel overlapping OSM lanes (busway vs primary, tight dual-carriageways) */
  const _parallelClearStats = clearParallelOverlappingLanes(EDGES, PL);

  /* [GRAPH STITCHING v5 + AUTO-DISCOVERED SLAB-BOUNDARY PORTALS]:
     Run BEFORE buildJunctionTopology() so stitched exits enter movement conflict matrices! */
  {
    const startGrid = new Map(), sgK = (x, z) => Math.floor(x / 16) + ',' + Math.floor(z / 16);
    const nearSlabExit = p => (p[0] < SX0 + 28 || p[0] > SX1 - 28 || p[1] < SZ0 + 28 || p[1] > SZ1 - 28);
    const nearSlabDist = (p, pad) => (p[0] < SX0 + pad || p[0] > SX1 - pad || p[1] < SZ0 + pad || p[1] > SZ1 - pad);
    const headsInward = (p, tx, tz) => {
      if (p[0] < SX0 + 140 && tx > 0.15) return true;
      if (p[0] > SX1 - 140 && tx < -0.15) return true;
      if (p[1] < SZ0 + 140 && tz > 0.15) return true;
      if (p[1] > SZ1 - 140 && tz < -0.15) return true;
      return false;
    };
    for (const e of EDGES) {
      const p0 = e.pl.p[0], p1 = e.pl.p[e.pl.p.length - 1];
      const startN = NODES.get(e.a);
      const inDeg = startN ? startN.inn.length : 0;
      const inSameRoad = startN ? startN.inn.some(ie => ie._roadIdx === e._roadIdx && ie.rev === e.rev) : false;
      const p0At = e.pl.at(0);
      const tightEntry = nearSlabExit(p0);
      const trueSlabBorder = nearSlabDist(p0, 14);
      const wideEntry = !inSameRoad && nearSlabDist(p0, 72) && headsInward(p0, p0At[2], p0At[3]);
      const majorBorderStub = (e.isToll || e.isArtery) && inDeg === 0 && nearSlabDist(p0, 240);
      e.isSlabBorder = trueSlabBorder;
      e.isEntry = tightEntry || wideEntry || majorBorderStub;
      e.atSlab = nearSlabExit(p1);
      const k = sgK(p0[0], p0[1]);
      if (!startGrid.has(k)) startGrid.set(k, []);
      startGrid.get(k).push(e);
    }
    for (const e of EDGES) {
      if (e.out.length > 0 || e.atSlab) continue;
      const pEnd = e.pl.p[e.pl.p.length - 1], [, , txA, tzA] = e.pl.at(e.pl.L);
      const isMajorLink = e.isArtery || /link/.test(e.r.c || '') || e.r.c === 'tertiary';
      const maxR = e.bus ? 28 : isMajorLink ? 18.0 : 12.5;
      const radC = maxR > 16 ? 2 : 1;
      const minDot = e.bus ? 0.12 : -0.35;
      const gx = Math.floor(pEnd[0] / 16), gz = Math.floor(pEnd[1] / 16);
      for (let dx = -radC; dx <= radC; dx++) for (let dz = -radC; dz <= radC; dz++) {
        for (const cand of startGrid.get((gx + dx) + ',' + (gz + dz)) || []) {
          if (cand.r === e.r && cand.rev !== e.rev) continue;
          if (cand === e) continue;
          if (Math.abs(cand.yA - e.yB) > 2.6) continue;
          if (e.bus ? (!cand.bus && !cand.isArtery) : cand.bus) continue;
          const pS = cand.pl.p[0], d = Math.hypot(pS[0] - pEnd[0], pS[1] - pEnd[1]);
          if (d <= maxR) {
            const [, , txB, tzB] = cand.pl.at(0);
            if (txA * txB + tzA * tzB > minDot) e.out.push(cand);
          }
        }
      }
      if (!e.out.length && !e.atSlab) {
        let uBest = null, uDist = 28;
        for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
          for (const cand of startGrid.get((gx + dx) + ',' + (gz + dz)) || []) {
            if (cand === e) continue;
            if (Math.abs(cand.yA - e.yB) > 2.6) continue;
            if (e.bus ? (!cand.bus && !cand.isArtery) : cand.bus) continue;
            if (!e.isToll && cand.isToll) continue;
            const pS = cand.pl.p[0], d = Math.hypot(pS[0] - pEnd[0], pS[1] - pEnd[1]);
            const sameRev = (cand.r === e.r && cand.rev !== e.rev);
            const score = sameRev ? d * 0.25 : d;
            if (d < 28 && score < uDist) { uDist = score; uBest = cand; }
          }
        }
        if (uBest) e.uTurn = uBest;
      }
    }
    /* Reverse reachability 4W, Non-Toll, dan Container */
    for (const e of EDGES) {
      e.canLoop = e.atSlab || e.out.length > 0;
      e.canLoopNoToll = !e.isToll && !e.bus && (e.atSlab || e.out.some(o => !o.isToll && !o.bus));
      e.canLoopCont = canUseEdge('container', e) && (e.atSlab || e.out.some(o => canUseEdge('container', o)));
    }
    let changed = true, iter = 0;
    while (changed && iter++ < 32) {
      changed = false;
      for (const e of EDGES) {
        if (e.canLoop && !e.atSlab && !e.out.some(o => o.canLoop)) { e.canLoop = false; changed = true; }
        if (e.canLoopNoToll && !e.atSlab && !e.out.some(o => o.canLoopNoToll)) { e.canLoopNoToll = false; changed = true; }
        if (e.canLoopCont && !e.atSlab && !e.out.some(o => o.canLoopCont)) { e.canLoopCont = false; changed = true; }
      }
    }
  }

  /* ================================================================
     IKAT ZEBRA CROSS (WORLD_ANCHORS.crosswalks) KE RUAS JALAN SEBELUM TOPOLOGI SIMPANG
     (agar stop-line setback 1.8m sebelum zebra cross di junction-control.js benar-benar aktif!)
     ================================================================ */
  const _xwBoundEdges = [];
  if (ctx.WORLD_ANCHORS && ctx.WORLD_ANCHORS.crosswalks.length) {
    const eGrid = new Map(), eCell = 36;
    const addEGrid = e => {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const p of e.pl.p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
      const pad = e.r.w * 0.6 + 6;
      for (let cx = Math.floor((x0 - pad) / eCell); cx <= Math.floor((x1 + pad) / eCell); cx++) {
        for (let cz = Math.floor((z0 - pad) / eCell); cz <= Math.floor((z1 + pad) / eCell); cz++) {
          const k = cx + ',' + cz; if (!eGrid.has(k)) eGrid.set(k, []); eGrid.get(k).push(e);
        }
      }
    };
    for (const e of EDGES) {
      if (!e.isToll && !e.rd.yfn && !e.r.y && !e.r.underpass && e.yA < 2.2) addEGrid(e);
    }
    const projOnPL = (pl, x, z) => {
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
    for (const xw of ctx.WORLD_ANCHORS.crosswalks) {
      const boundHits = [];
      const seenE = new Set();
      if (xw.trafficHits?.length) {
        for (let j = 0; j < xw.trafficHits.length; j++) {
          const hit = xw.trafficHits[j];
          const [px, pz] = hit.point;
          const cands = eGrid.get(Math.floor(px / eCell) + ',' + Math.floor(pz / eCell)) || [];
          for (let i = 0; i < cands.length; i++) {
            const e = cands[i];
            if (hit.id !== e.r.id || seenE.has(e.i)) continue;
            const [d, s] = projOnPL(e.pl, px, pz);
            if (d <= 0.15) {
              seenE.add(e.i);
              if (!e.xws) e.xws = [];
              e.xws.push({ xw, s });
              boundHits.push({ e, s, d });
            }
          }
        }
      } else {
        /* Sample p0, mid, p1 across touched cells so wide split arterials NEVER miss outer carriageways! */
        const ptsSample = (xw.p0 && xw.p1) ? [xw.p0, xw.mid, xw.p1] : [xw.mid];
        for (let sp = 0; sp < ptsSample.length; sp++) {
          const [px, pz] = ptsSample[sp];
          const cands = eGrid.get(Math.floor(px / eCell) + ',' + Math.floor(pz / eCell)) || [];
          for (let i = 0; i < cands.length; i++) {
            const e = cands[i];
            if (seenE.has(e.i)) continue;
            const [d, s] = projOnPL(e.pl, px, pz);
            if (d <= Math.max(4.5, e.r.w * 0.55 + 1.8)) {
              seenE.add(e.i);
              if (!e.xws) e.xws = [];
              e.xws.push({ xw, s });
              boundHits.push({ e, s, d });
            }
          }
        }
      }
      _xwBoundEdges.push({ xw, boundHits });
    }
  }

  /* Topology-Aware OSM Junction Mapping, Movement Conflict Matrix & Unified Adaptive Signal Controller
     (runs AFTER Graph Stitching & Crosswalk Binding so zebra setbacks & stitched exits are authoritative!) */
  const SIGNALS = [], SIGP = [];
  const _osmSigNodes = [];
  if (DX.sigMeta?.d && DX.sigMeta.d.length) {
    for (let i = 0; i < DX.sigMeta.d.length; i++) {
      const m = DX.sigMeta.d[i];
      const sx = m.qx * Qd, sz = m.qz * Qd;
      SIGP.push([sx, sz]);
      _osmSigNodes.push({ id: m.id, x: sx, z: sz, dir: m.dir || null, crossing: !!m.cross });
    }
  } else {
    const d = DX.sig?.d || [];
    for (let i = 0; i < d.length; i += 2) {
      const sx = d[i] * Qd, sz = d[i + 1] * Qd;
      SIGP.push([sx, sz]);
      _osmSigNodes.push({ id: `osm_sig_${i >> 1}`, x: sx, z: sz, dir: null, crossing: false });
    }
  }
  const _osmStopNodes = (DX.stopSigns?.d || []).map(s => ({ id: s.id, x: s.qx * Qd, z: s.qz * Qd, dir: s.dir || '' }));
  const _osmGiveWayNodes = (DX.giveWay?.d || []).map(s => ({ id: s.id, x: s.qx * Qd, z: s.qz * Qd, dir: s.dir || '' }));
  const _osmTurnRest = DX.turnRest?.d || [];

  const junctionTopology = buildJunctionTopology({
    nodes: NODES,
    edges: EDGES,
    sigNodes: _osmSigNodes,
    stopNodes: _osmStopNodes,
    giveWayNodes: _osmGiveWayNodes,
    turnRestrictions: _osmTurnRest,
    crosswalks: ctx.WORLD_ANCHORS?.crosswalks || [],
    hj,
  });
  const junctionController = new UnifiedJunctionController(junctionTopology);
  for (let i = 0; i < junctionController.signalized.length; i++) {
    const j = junctionController.signalized[i];
    SIGNALS.push({ sig: j.sig, x: j.x, z: j.z, junctionId: j.id });
  }
  /* Cache topological junction cluster IDs directly on edges for O(1) conflict filtering in 2I */
  for (let ei = 0; ei < EDGES.length; ei++) {
    const e = EDGES[ei];
    const nA = NODES.get(e.a);
    const nB = NODES.get(e.b);
    e._startJId = (nA && nA._jid >= 0) ? nA._jid : -1;
    e._endJId = (nB && nB._jid >= 0) ? nB._jid : -1;
  }
  /* Fallback signal binding for any controlled crosswalks outside direct junction boxRadius */
  for (let xi = 0; xi < _xwBoundEdges.length; xi++) {
    const { xw, boundHits } = _xwBoundEdges[xi];
    if (xw.uncontrolled || xw.sig) continue;
    let bestSig = null, bestGrp = 0, bestSigD = 1e9;
    for (let bi = 0; bi < boundHits.length; bi++) {
      const { e, s, d } = boundHits[bi];
      if (e.light && (e.pl.L - s) < 28 && d < bestSigD) {
        bestSigD = d; bestSig = e.light.sig; bestGrp = e.light.grp;
      }
    }
    if (!bestSig) {
      const mx = xw.mid[0], mz = xw.mid[1];
      let bd = 34;
      for (const s of SIGNALS) {
        const ds = Math.hypot(s.x - mx, s.z - mz);
        if (ds < bd) { bd = ds; bestSig = s.sig; bestGrp = 0; }
      }
    }
    xw.sig = bestSig;
    xw.vehGrp = bestGrp;
  }
  if (!graphOnly && typeof window !== 'undefined') window.__junctionAudit = () => junctionController.getAuditSnapshot();

  if (graphOnly) return {edges:EDGES, nodes:NODES, junctionTopology, canUseEdge};

  /* ================================================================
     IKAT PERLINTASAN SEBIDANG KAI (WORLD_ANCHORS.railCrossings / JPL)
     KE RUAS JALAN PERMUKAAN DENGAN FILTER HEADING/PERPENDICULARITY (NOL FALSE-STOP FRONTAGE!)
     ================================================================ */
  if (ctx.WORLD_ANCHORS && ctx.WORLD_ANCHORS.railCrossings?.length) {
    const projOnPL2 = (pl, x, z) => {
      let bestD = 1e9, bestS = 0, bestTx = 1, bestTz = 0;
      const pts = pl.p;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
        if (d < bestD) {
          const segL = Math.sqrt(l2);
          bestD = d; bestS = pl.c[i] + u * segL;
          bestTx = dx / segL; bestTz = dz / segL;
        }
      }
      return [bestD, bestS, bestTx, bestTz];
    };
    for (let ei = 0; ei < EDGES.length; ei++) {
      const e = EDGES[ei];
      if (e.isToll || e.rd.yfn || e.r.y || e.r.underpass || e.yA >= 2.2) continue;
      for (let ji = 0; ji < ctx.WORLD_ANCHORS.railCrossings.length; ji++) {
        const jpl = ctx.WORLD_ANCHORS.railCrossings[ji];
        const [d, s, eTx, eTz] = projOnPL2(e.pl, jpl.x, jpl.z);
        if (doesEdgeCrossJpl(eTx, eTz, d, e.r.w, jpl)) {
          if (!e.jpls) e.jpls = [];
          e.jpls.push({ jpl, s });
        }
      }
    }
  }

  /* ================================================================
     IKAT GERBANG TOL & 29 SPBU JAKARTA (IDEMPOTENT FOR STAGE-0 + LAZY STAGE-1 STREAMING!)
     ================================================================ */
  const TOLL_GATE_EDGE_SET = new Set();
  const _boundTollKeys = new Set();
  const SPBU_DOCKED = [];
  const _boundSpbuIds = new Set();
  const _spbuStats = { dockedStations: 0, totalEntries: 0, totalExits: 0 };
  let _seedSpbuStation = null;

  function bindDynamicRoadAnchors() {
    if (ctx.WORLD_ANCHORS && ctx.WORLD_ANCHORS.tollGates && ctx.WORLD_ANCHORS.tollGates.length) {
      for (const tg of ctx.WORLD_ANCHORS.tollGates) {
        const tKey = `${tg.rdId || ''}:${Math.round((tg.x || 0) * 10)}:${Math.round((tg.z || 0) * 10)}`;
        if (_boundTollKeys.has(tKey)) continue;
        _boundTollKeys.add(tKey);
        let matched = false;
        for (let i = 0; i < EDGES.length; i++) {
          const e = EDGES[i];
          if (e.r.id === tg.rdId && tg.s >= e.sStart - 1.5 && tg.s <= e.sEnd + 1.5) {
            const sLoc = Math.max(2, Math.min(e.pl.L - 2, e.rev ? (e.sEnd - tg.s) : (tg.s - e.sStart)));
            if (!e.tollGates) e.tollGates = [];
            e.tollGates.push(sLoc);
            TOLL_GATE_EDGE_SET.add(e.r.id);
            matched = true;
          }
        }
        if (!matched) {
          let bestE = null, bestD = 9.0, bestS = 0;
          for (let i = 0; i < EDGES.length; i++) {
            const e = EDGES[i];
            if (!e.isToll) continue;
            const pts = e.pl.p;
            for (let k = 0; k < pts.length - 1; k++) {
              const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
              const u = Math.max(0, Math.min(1, ((tg.x - a[0]) * dx + (tg.z - a[1]) * dz) / l2));
              const d = Math.hypot(a[0] + dx * u - tg.x, a[1] + dz * u - tg.z);
              if (d < bestD) { bestD = d; bestE = e; bestS = e.pl.c[k] + u * Math.sqrt(l2); }
            }
          }
          if (bestE) {
            if (!bestE.tollGates) bestE.tollGates = [];
            bestE.tollGates.push(Math.max(2, Math.min(bestE.pl.L - 2, bestS)));
            TOLL_GATE_EDGE_SET.add(bestE.r.id);
          }
        }
      }
    }

    if (ctx.SPBU_DOCKS && ctx.SPBU_DOCKS.length) {
      const projSpbuPL = (pl, x, z) => {
        let bestD = 1e9, bestS = 0;
        const pts = pl.p;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
          const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
          if (d < bestD) { bestD = d; bestS = pl.c[i] + u * Math.sqrt(l2); }
        }
        const at = pl.at(bestS);
        return [bestD, bestS, at[0], at[1], at[2], at[3]];
      };

      const surfEdges = EDGES.filter(e =>
        !e.isToll && !e.bus && !e.rd.yfn && !e.r.y && !e.r.underpass && e.yA < 2.2 && !e.isTinyAlley && e.pl.L >= 8
      );

      for (let si = 0; si < ctx.SPBU_DOCKS.length; si++) {
        const st = ctx.SPBU_DOCKS[si];
        const sid = st.id || `spbu_${si}`;
        if (_boundSpbuIds.has(sid)) continue;
        _boundSpbuIds.add(sid);
        const ux = st.f.u[0], uz = st.f.u[1];
        let bestE = null, bestScore = 1e9, bestInfo = null;

        for (let ei = 0; ei < surfEdges.length; ei++) {
          const e = surfEdges[ei];
          if (Math.hypot(e.midX - st.cx, e.midZ - st.cz) > e.pl.L * 0.5 + 110) continue;
          const pMid = projSpbuPL(e.lanes[0], st.cx, st.cz);
          const dMid = pMid[0];
          if (dMid > 88) continue;
          const rtx = pMid[4], rtz = pMid[5];
          const align = Math.abs(rtx * ux + rtz * uz);
          if (align < 0.10 && dMid > 42) continue;
          const leftDot = (st.cx - pMid[2]) * rtz + (st.cz - pMid[3]) * (-rtx);
          const score = dMid - (leftDot > 0 ? 22 : 0) - (e.isArtery ? 7 : 0) - (e.isAlley ? -18 : 0) - align * 8;
          if (score < bestScore) {
            bestScore = score;
            bestE = e;
            bestInfo = pMid;
          }
        }
        if (!bestE) continue;

        const dirSign = (bestInfo[4] * ux + bestInfo[5] * uz) >= 0 ? 1 : -1;
        const inAnchor = st.f.P(-dirSign * (st.canL * 0.5 + 8.5), st.roadV);
        const outAnchor = st.f.P(+dirSign * (st.canL * 0.5 + 8.5), st.roadV);

        let entryE = bestE, exitE = bestE;
        let pIn = projSpbuPL(entryE.lanes[0], inAnchor[0], inAnchor[1]);
        let pOut = projSpbuPL(exitE.lanes[0], outAnchor[0], outAnchor[1]);
        let entryS = pIn[1], exitS = pOut[1];

        if (exitS <= entryS + 4.0 || exitS >= entryE.pl.L - 1.5) {
          let candOut = null, candOutD = 62, candOutS = 0;
          const searchList = [...bestE.out];
          for (const o of bestE.out) if (o.out) for (const o2 of o.out) searchList.push(o2);
          for (let ci = 0; ci < searchList.length; ci++) {
            const oe = searchList[ci];
            if (!oe || oe.isToll || oe.bus || oe.yA >= 2.2 || oe.pl.L < 6) continue;
            const po = projSpbuPL(oe.lanes[0], outAnchor[0], outAnchor[1]);
            if (po[0] < candOutD && (po[4] * ux * dirSign + po[5] * uz * dirSign) > 0.20) {
              candOutD = po[0]; candOut = oe; candOutS = po[1];
            }
          }
          if (candOut) {
            exitE = candOut;
            exitS = Math.max(1.2, Math.min(exitE.pl.L - 1.5, candOutS));
          }
        }

        if (entryE === exitE) {
          entryS = Math.max(1.5, Math.min(entryE.pl.L - 5.5, entryS));
          exitS = Math.max(entryS + 4.5, Math.min(entryE.pl.L - 1.2, exitS));
          if (exitS <= entryS + 2.0) {
            entryS = Math.max(1.2, entryE.pl.L * 0.22);
            exitS = Math.min(entryE.pl.L - 1.2, Math.max(entryS + 3.5, entryE.pl.L * 0.78));
          }
        } else {
          entryS = Math.max(1.5, Math.min(entryE.pl.L - 1.8, entryS));
          exitS = Math.max(1.2, Math.min(exitE.pl.L - 1.8, exitS));
        }

        const inAt = entryE.lanes[0].at(entryS);
        const outAt = exitE.lanes[0].at(exitS);
        const dock = {
          st, entryE, exitE, entryS, exitS, dirSign,
          entryPt: [inAt[0], inAt[1]], entryDir: [inAt[2], inAt[3]],
          exitPt:  [outAt[0], outAt[1]], exitDir: [outAt[2], outAt[3]],
          yEntry: entryE.yat(entryS),
          yExit: exitE.yat(exitS),
          yApron: 0.255,
          bayU: [dirSign * ux, dirSign * uz],
        };

        const uIn = -dirSign * (st.canL * 0.44);
        const uOut = +dirSign * (st.canL * 0.44);
        for (let li = 0; li < st.lanes.length; li++) {
          const ln = st.lanes[li];
          const inBay = st.f.P(uIn, ln.laneV);
          const outBay = st.f.P(uOut, ln.laneV);
          const L1 = Math.max(9.5, Math.hypot(inBay[0] - dock.entryPt[0], inBay[1] - dock.entryPt[1]) * 1.14);
          const L2 = Math.max(10.0, Math.hypot(outBay[0] - inBay[0], outBay[1] - inBay[1]));
          const L3 = Math.max(9.5, Math.hypot(dock.exitPt[0] - outBay[0], dock.exitPt[1] - outBay[1]) * 1.14);
          ln._path = { inBay, outBay, L1, L2, L3, Ltot: L1 + L2 + L3, sPump: L1 + L2 * 0.50 };
        }

        st.dock = dock;
        if (!entryE.spbuDocks) entryE.spbuDocks = [];
        entryE.spbuDocks.push(dock);
        if (!exitE._spbuExits) exitE._spbuExits = [];
        exitE._spbuExits.push(dock);
        SPBU_DOCKED.push(st);
        if (_seedSpbuStation) _seedSpbuStation(st);
      }
      _spbuStats.dockedStations = SPBU_DOCKED.length;
    }
  }
  bindDynamicRoadAnchors();
  ctx.refreshDynamicRoadAnchors = bindDynamicRoadAnchors;

  /* Analytic cubic Hermite evaluator for SPBU entry -> pump bay -> road exit (zero GC!) */
  function evalSpbuPathInto(dock, ln, s, out) {
    const p = ln._path;
    const sc = Math.max(0, Math.min(p.Ltot, s));
    let fy = dock.yApron;
    if (sc <= p.L1) {
      const u = sc / p.L1, u2 = u * u, u3 = u2 * u;
      const m = p.L1 * 0.68;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      const dh00 = 6 * u2 - 6 * u, dh10 = 3 * u2 - 4 * u + 1, dh01 = -6 * u2 + 6 * u, dh11 = 3 * u2 - 2 * u;
      const p0x = dock.entryPt[0], p0z = dock.entryPt[1], t0x = dock.entryDir[0] * m, t0z = dock.entryDir[1] * m;
      const p1x = p.inBay[0], p1z = p.inBay[1], t1x = dock.bayU[0] * m, t1z = dock.bayU[1] * m;
      out[0] = h00 * p0x + h10 * t0x + h01 * p1x + h11 * t1x;
      out[1] = h00 * p0z + h10 * t0z + h01 * p1z + h11 * t1z;
      const dx = dh00 * p0x + dh10 * t0x + dh01 * p1x + dh11 * t1x;
      const dz = dh00 * p0z + dh10 * t0z + dh01 * p1z + dh11 * t1z;
      const dl = Math.hypot(dx, dz) || 1;
      out[2] = dx / dl; out[3] = dz / dl;
      const rk = Math.min(1, u / 0.38);
      fy = dock.yEntry + (dock.yApron - dock.yEntry) * rk;
    } else if (sc <= p.L1 + p.L2) {
      const u = (sc - p.L1) / p.L2;
      out[0] = p.inBay[0] + (p.outBay[0] - p.inBay[0]) * u;
      out[1] = p.inBay[1] + (p.outBay[1] - p.inBay[1]) * u;
      out[2] = dock.bayU[0]; out[3] = dock.bayU[1];
      fy = dock.yApron;
    } else {
      const u = (sc - p.L1 - p.L2) / p.L3, u2 = u * u, u3 = u2 * u;
      const m = p.L3 * 0.68;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      const dh00 = 6 * u2 - 6 * u, dh10 = 3 * u2 - 4 * u + 1, dh01 = -6 * u2 + 6 * u, dh11 = 3 * u2 - 2 * u;
      const p0x = p.outBay[0], p0z = p.outBay[1], t0x = dock.bayU[0] * m, t0z = dock.bayU[1] * m;
      const p1x = dock.exitPt[0], p1z = dock.exitPt[1], t1x = dock.exitDir[0] * m, t1z = dock.exitDir[1] * m;
      out[0] = h00 * p0x + h10 * t0x + h01 * p1x + h11 * t1x;
      out[1] = h00 * p0z + h10 * t0z + h01 * p1z + h11 * t1z;
      const dx = dh00 * p0x + dh10 * t0x + dh01 * p1x + dh11 * t1x;
      const dz = dh00 * p0z + dh10 * t0z + dh01 * p1z + dh11 * t1z;
      const dl = Math.hypot(dx, dz) || 1;
      out[2] = dx / dl; out[3] = dz / dl;
      const rk = Math.max(0, (u - 0.62) / 0.38);
      fy = dock.yApron + (dock.yExit - dock.yApron) * rk;
    }
    return fy;
  }

  /* Authoritative unified signal state adapter (delegates 1:1 to UnifiedJunctionController with yellow + all-red intergreen!) */
  const sigState = (sig, grp = 0) => {
    const st = junctionController.sigStateCompat(sig, grp);
    return st === 'g' ? 'g' : st === 'y' ? 'y' : 'r';
  };

  /* EXACT BUMPER GEOMETRY + REALISTIC JAKARTA FREE-FLOW SPEEDS (m/s):
     front = jarak pusat v.s ke bumper depan, rear = jarak pusat v.s ke bumper belakang (termasuk gandengan bus/kontainer 40ft!)
     -> Gap bumper-ke-bumper PASTI = (ld.s - VT[ld.type].rear) - (me.s + VT[me.type].front) -> NOL CLIPPING! */
  const VT = {
    car:       { front: 2.38, rear: 2.38, len: 4.76, hw: 0.95, v0: 15.6, a: 1.95, b: 3.0,  s0: 1.85, T: 1.02 },
    taxi:      { front: 2.30, rear: 2.30, len: 4.60, hw: 0.94, v0: 16.0, a: 2.05, b: 3.1,  s0: 1.80, T: 0.98 },
    boxvan:    { front: 2.55, rear: 2.55, len: 5.10, hw: 1.06, v0: 13.4, a: 1.45, b: 2.6,  s0: 2.25, T: 1.22 },
    truck:     { front: 4.10, rear: 4.20, len: 8.30, hw: 1.25, v0: 11.8, a: 1.05, b: 2.2,  s0: 2.80, T: 1.42 },
    container: { front: 3.05, rear: 14.60,len: 17.65,hw: 1.30, v0: 11.2, a: 0.85, b: 2.0,  s0: 3.40, T: 1.62 },
    moto:      { front: 1.05, rear: 1.05, len: 2.10, hw: 0.42, v0: 15.4, a: 2.85, b: 3.6,  s0: 1.05, T: 0.78 },
    bus:       { front: 4.95, rear: 14.65,len: 19.60,hw: 1.30, v0: 12.4, a: 1.05, b: 2.15, s0: 2.95, T: 1.48 },
    coach:     { front: 5.80, rear: 5.80, len: 11.60,hw: 1.28, v0: 13.4, a: 1.15, b: 2.35, s0: 2.75, T: 1.38 },
    bajaj:     { front: 1.45, rear: 1.45, len: 2.90, hw: 0.72, v0: 10.6, a: 1.60, b: 2.8,  s0: 1.35, T: 0.95 },
    mikro:     { front: 2.38, rear: 2.38, len: 4.76, hw: 0.96, v0: 13.2, a: 1.65, b: 2.7,  s0: 1.85, T: 1.12 },
  };
  /* Exact physical lateral conflict check between two vehicles sharing a lane:
     NEVER trust boolean `split` intent alone, AND check swept lateral envelope during active lane changes! */
  const _sameLaneBlocks = (a, b) => {
    if (b._wreck) return false;
    const latA = (a.lat || 0) + (a.laneSlide || 0) + (a._physLat || 0);
    const latB = (b.lat || 0) + (b.laneSlide || 0) + (b._physLat || 0);
    const lim = VT[a.type].hw + VT[b.type].hw + 0.22;
    if (Math.abs(latA - latB) < lim) return true;
    /* Swept lateral corridor guard during active lane change (prevents target-lane ghosting without false-blocking clear filtering motos!) */
    if (a.lcState?.active) {
      const loA = Math.min(latA, (a.lat || 0) + (a._physLat || 0)) - lim, hiA = Math.max(latA, (a.lat || 0) + (a._physLat || 0)) + lim;
      if (latB >= loA && latB <= hiA) return true;
    }
    if (b.lcState?.active) {
      const loB = Math.min(latB, (b.lat || 0) + (b._physLat || 0)) - lim, hiB = Math.max(latB, (b.lat || 0) + (b._physLat || 0)) + lim;
      if (latA >= loB && latA <= hiB) return true;
    }
    return false;
  };

  /* Geometri 3D kendaraan + 40ft Container Semi-Trailer + Alphard MPV + Executive Sedan + Armada Lengkap Jakarta */
  const VGEO = buildVehicleGeometries({ colorize, fillAttr });

  renderer.localClippingEnabled = true;
  const SLAB_CLIP = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -SX0 - 0.05),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), SX1 - 0.05),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -SZ0 - 0.05),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), SZ1 - 0.05)
  ];
  const _trAt = new Float32Array(4), _trAt2 = new Float32Array(4);
  const spatialWorld = createVehicleSpatialWorld();
  spatialWorld.stats.narrowLanesCapped = _narrowLanesCapped;
  spatialWorld.stats.parallelLanesCleared = _parallelClearStats.buswayLanesCleared + _parallelClearStats.parallelLanesCleared;
  const _obbThreatOut = { gap: 1e4, closingV: 0, hardBlock: false, blockerUid: -1, reason: '', curbTuck: 0, passCapV: 1e4 };
  const _trWant = { car: 0, taxi: 0, boxvan: 0, truck: 0, container: 0, moto: 0, bus: 0, coach: 0, bajaj: 0, mikro: 0 };
  const _trHave = { car: 0, taxi: 0, boxvan: 0, truck: 0, container: 0, moto: 0, bus: 0, coach: 0, bajaj: 0, mikro: 0 };
  const VEH_TYPES = ['car', 'taxi', 'boxvan', 'truck', 'container', 'moto', 'bus', 'coach', 'bajaj', 'mikro'];
  const BOOT_TYPES = ['bus', 'coach', 'container', 'bajaj', 'mikro', 'taxi', 'boxvan', 'truck', 'car', 'moto'];
  const VMESH_KEYS = [
    'car', 'hatch', 'suv', 'pickup', 'mpvLux', 'sedan', 'evMicro', 'patwal',
    'taxi', 'boxvan', 'ambulance', 'vanCommuter',
    'truck', 'truckBak', 'truckMixer', 'truckTank', 'truckDump', 'truckSampah', 'truckFire',
    'semiCab', 'semiTrailer',
    'bus', 'busR', 'busJoint', 'busDouble', 'busCoach', 'busSingle',
    'moto', 'motoOjol', 'motoPillion', 'motoMaxi', 'motoSport', 'motoCargo',
    'bajaj', 'bajajOrg', 'mikro', 'angkot', 'motoParked'
  ];
  const VEH_CAP = CFG.mobileLite ? 4200 : 18000;
  const VMESH_IDX = new Map(VMESH_KEYS.map((k, idx) => [k, idx]));
  const _trPool = new TrafficInterpPool(CFG.mobileLite ? 3800 : 12000);
  /* Unified Citywide Vehicle Portal Registry (houses, buildings, garages, parking lots, terminals, alleys, dead-ends) */
  const vehiclePortals = createVehiclePortalRegistry().build({
    edges: EDGES,
    roads: ROADS,
    areas: ctx.REC?.a || ctx.AREAS || DX?.areas || [],
    pts2: ctx.pts2 || null,
    buildings: ctx.MODB || [],
    parcelStore: ctx.PARCEL_STORE || null,
    railStations: ctx.RAIL_STATIONS || [],
  });
  ctx.vehiclePortals = vehiclePortals;
  let _pedYieldStops = 0;
  const _pedCorridorOut = { hit: false, minFwd: 1e9, pedX: 0, pedZ: 0 };
  let _semanticCurbsBound = false;
  function _bindSemanticFeederAndGateZones() {
    if (_semanticCurbsBound || !ctx.CITY_INTEL || !ctx.CITY_INTEL.items || !ctx.CITY_INTEL.items.length) return;
    _semanticCurbsBound = true;
    vehiclePortals.ingestCityIntel(ctx.CITY_INTEL);
    const intel = ctx.CITY_INTEL;
    const items = intel.items;
    let feederEdges = 0, gateEdges = 0;
    for (let i = 0; i < EDGES.length; i++) {
      const e = EDGES[i];
      if (!e || e.isToll || e.bus || e.isAlley || e.pl.L < 14) continue;
      if (e.curbStops && e.curbStops.length && !e._feederZone) {
        e._feederZone = true;
        e._feederKind = 'stop';
        feederEdges++;
      }
    }
    /* Inverted O(affordances * nearby SPAWN_GRID cells) spatial tagger (~35k ops, < 2 ms vs 100M edge-scan!) */
    const tagByKind = (kind, radius, isFeeder, minCap) => {
      const list = intel.byKind?.get(kind);
      if (!list || !list.length) return;
      const r2 = radius * radius;
      const cellR = Math.ceil(radius / SPAWN_CELL);
      for (let li = 0; li < list.length; li++) {
        const aff = items[list[li]];
        if (!aff) continue;
        if (minCap > 0 && (aff.capacity || 0) < minCap) continue;
        const ax = aff.x, az = aff.z;
        const gx0 = Math.floor(ax / SPAWN_CELL), gz0 = Math.floor(az / SPAWN_CELL);
        for (let dx = -cellR; dx <= cellR; dx++) {
          for (let dz = -cellR; dz <= cellR; dz++) {
            const bucket = SPAWN_GRID.get((gx0 + dx) + ',' + (gz0 + dz));
            if (!bucket) continue;
            for (let bi = 0; bi < bucket.length; bi++) {
              const e = bucket[bi];
              if (!e || e.isToll || e.bus || e.isAlley || e.pl.L < 14) continue;
              const d2 = (e.midX - ax) * (e.midX - ax) + (e.midZ - az) * (e.midZ - az);
              if (d2 > r2) continue;
              if (isFeeder) {
                if (!e._feederZone) {
                  e._feederZone = true;
                  e._feederKind = kind;
                  feederEdges++;
                } else if (kind === 'station' && e._feederKind !== 'station') {
                  e._feederKind = 'station';
                }
              } else if (!e._gateZone || d2 < e._gateZone._d2) {
                if (!e._gateZone) gateEdges++;
                e._gateZone = { kind, s: Math.min(e.pl.L - 6, Math.max(6, e.pl.L * 0.5)), x: ax, z: az, _d2: d2 };
              }
            }
          }
        }
      }
    };
    tagByKind('station', 185, true, 0);
    tagByKind('market', 165, true, 0);
    tagByKind('mall', 68, false, 60);
    tagByKind('hospital', 64, false, 60);
    tagByKind('school', 58, false, 60);
    tagByKind('office', 52, false, 60);
    ctx._semanticCurbStats = { feederEdges, gateEdges };
  }
  const _motoFiltOut = { split: false, side: 1, lat: 0, latVel: 0 };
  const _motoFiltOpts = {
    curLat: 0, curSplit: false, curSide: 1, speed: 0, leadGap: 99, leadV: 12,
    leadIsMoto: false, canSplitRoad: false, laneIdx: 0, numLanes: 1,
    leftClear: false, rightClear: false, baseLaneLat: 0, dt: 0.05, out: _motoFiltOut,
  };
  const _cvOut = { kappa: 0, vMax: 24 };
  const _jEvalOut = { allowed: true, reason: 'clear', safeStopDist: 999 };
  const _boxResOut = { allowed: true, reason: 'no_junction', blockerUid: -1 };
  const _dsOut = { freeM: 0, blockerUid: -1, blockerEdge: null };
  const _dsAltOut = { freeM: 0, blockerUid: -1, blockerEdge: null };
  const _obsOut = { found: false, dist: 1e9, kind: '', s: 0, lane: 0, id: -1, speedMul: 1.0 };
  const _odScoreOpts = {
    curEndX: 0, curEndZ: 0, curTx: 1, curTz: 0,
    candStartX: 0, candStartZ: 0, candTx: 1, candTz: 0,
    candEndX: 0, candEndZ: 0, destX: 0, destZ: 0,
    occupancy01: 0, sameRoad: false, isBus: false,
    candIsBus: false, candIsToll: false, candIsArtery: false, vehType: 'car',
  };
  const _dlInfo = { canReroute: false, junctionId: -1, resJunctionId: -1, inBox: false, priority: 1, downstreamClear: true };
  const _busDwellPool = Array.from({ length: 64 }, () => ({
    x: 0, y: 0, z: 0, tx: 1, tz: 0, dwell: 0, doorOpen: false, route: 0, id: -1, edgeId: -1, s: 0, veh: null,
  }));
  let _stopEdgesBuilt = false;
  const _STOP_EDGES = [];
  const _trFront = { x: 0, y: 0, z: 0, yaw: 0, pit: 0, rol: 0, brk: 0, wheel: 0 };
  const _trRear = { x: 0, y: 0, z: 0, yaw: 0 };
  const _trWCtx = {};
  const _trOdDem = {};
  const _trAccOut = { v: 0, acc: 0, jerk: 0 };
  const _trArtOut = { x: 0, z: 0, yaw: 0, articAngle: 0 };
  const _trKinState = { yaw: 0, yawRate: 0, steer: 0, pit: 0, pv: 0, rol: 0, rv: 0, wheelPh: 0 };
  let _trMaxJerk = 0;

  /* Zero-GC curvature speed limit & junction entry evaluators (identical math to unified-agent-kernel, 0 heap allocs!) */
  function computeCurvatureSpeedLimitInto(out, tx0, tz0, tx1, tz1, segDist, aLatMax, vCap) {
    const ds = segDist > 0.6 ? segDist : 0.6;
    let dot = tx0 * tx1 + tz0 * tz1;
    if (dot < -1) dot = -1; else if (dot > 1) dot = 1;
    const kappa = Math.acos(dot) / ds;
    if (kappa < 1e-4) {
      out.kappa = 0;
      out.vMax = vCap;
      return out;
    }
    const vMax = Math.sqrt((aLatMax > 0.5 ? aLatMax : 0.5) / kappa);
    out.kappa = kappa;
    out.vMax = vMax < vCap ? vMax : vCap;
    return out;
  }

  function evaluateJunctionEntryFast(
    out, downstreamFreeM, vehLenM, minStandGapM,
    conflictGapM, conflictClosingSpeed, conflictPhysicalBlocked,
    myPriority, otherPriority, myUid, otherUid, minTtcSec, isHeavy
  ) {
    if (downstreamFreeM < vehLenM + minStandGapM) {
      out.allowed = false; out.reason = 'downstream_full'; out.safeStopDist = 0.4;
      return out;
    }
    if (conflictPhysicalBlocked) {
      out.allowed = false; out.reason = 'physical_occupied'; out.safeStopDist = 0.35;
      return out;
    }
    const reqTtc = isHeavy && minTtcSec < 2.8 ? 2.8 : minTtcSec;
    if (conflictGapM < 45 && conflictClosingSpeed > 0.3) {
      const ttc = conflictGapM / conflictClosingSpeed;
      const otherWins = otherPriority > myPriority || (otherPriority === myPriority && otherUid < myUid);
      if (ttc < reqTtc && otherWins) {
        out.allowed = false; out.reason = 'unsafe_gap_ttc';
        out.safeStopDist = conflictGapM * 0.25 > 0.4 ? conflictGapM * 0.25 : 0.4;
        return out;
      }
    }
    out.allowed = true; out.reason = 'clear'; out.safeStopDist = 999;
    return out;
  }
  const _trDrawCol = new THREE.Color();
  const _trTrailCol = new THREE.Color();
  let _trRenderMeta = {
    writeReal: true, beamsOn: false, trailsOn: false, sprayOn: false,
    showBusDecals: false, showContDecals: false, showFleetDecals: false,
    shDay: 0, shOffUX: 0, shOffUZ: 0,
  };
  let _trAlphaLast = 1.0;

  const _uploadRange = (attr, count) => {
    if (!attr || count <= 0) return;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  };
  const _rmSwap = (arr, item) => {
    const idx = arr.indexOf(item);
    if (idx < 0) return;
    const last = arr.length - 1;
    if (idx !== last) arr[idx] = arr[last];
    arr.pop();
  };
  const _insertSorted = (arr, item) => {
    arr.push(item);
    let k = arr.length - 1;
    const s = item.s;
    while (k > 0 && arr[k - 1].s > s) { arr[k] = arr[k - 1]; k--; }
    arr[k] = item;
  };
  const plAtExtInto = (pl, s, out) => {
    if (s >= 0 && s <= pl.L) return pl.atInto(s, out);
    pl.atInto(s < 0 ? 0 : pl.L, out);
    const d = s < 0 ? s : s - pl.L;
    out[0] += out[2] * d;
    out[1] += out[3] * d;
    return out;
  };

  /* Multi-edge smooth curve sampler for 16-19 m articulated vehicles (TransJakarta & 40ft Container Semi-Trailer) */
  function sampleArticulated(v, backDist, out) {
    let rEdge = v.e, rLane = v.lane, rS = v.s - backDist;
    if (rS < 0 && v.prevE) {
      rEdge = v.prevE;
      rLane = Math.min(v.prevLane, rEdge.lanes.length - 1);
      rS = v.prevL + rS;
      if (rS < 0 && v.prevE2) {
        rEdge = v.prevE2;
        rLane = Math.min(v.prevLane2, rEdge.lanes.length - 1);
        rS = v.prevL2 + rS;
      }
    }
    plAtExtInto(rEdge.lanes[rLane], rS, out);
    return rEdge.yat(Math.max(0, Math.min(rEdge.pl.L, rS)));
  }

  const vehMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.38, clippingPlanes: SLAB_CLIP, clipShadows: true }), 'veh', sh => {
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aLight; attribute float aBrake; attribute float aVehId; attribute float aWheel; attribute float aPaint; attribute float aMatId; varying float vLight; varying float vBrake; varying float vPaint; varying float vMatId; varying float vVehY; varying float vVehId; varying float vWheel; varying vec3 vLocalPos;');
    sh.vertexShader = rep(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvLight = aLight; vBrake = aBrake; vPaint = aPaint; vMatId = aMatId; vVehY = position.y; vVehId = aVehId; vWheel = aWheel; vLocalPos = position;');
    sh.vertexShader = rep(sh.vertexShader, '#include <color_vertex>', `vColor = vec3(1.0); vColor *= color;
      #ifdef USE_INSTANCING_COLOR
      float _pId = floor(aPaint + 0.5);
      if (_pId > 1.5) {
        float _ch = fract(dot(instanceColor.rgb, vec3(12.9898, 78.233, 37.719)) * 437.5453);
        float _ch2 = fract(dot(instanceColor.rgb, vec3(39.346, 11.135, 83.155)) * 291.73);
        vec3 _secCol = _pId < 2.5
          ? (_ch < 0.16 ? vec3(0.13, 0.23, 0.44) : _ch < 0.32 ? vec3(0.60, 0.12, 0.14) : _ch < 0.48 ? vec3(0.84, 0.85, 0.84) : _ch < 0.64 ? vec3(0.13, 0.14, 0.16) : _ch < 0.80 ? vec3(0.16, 0.42, 0.36) : vec3(0.72, 0.44, 0.14))
          : (_ch2 < 0.22 ? vec3(0.90, 0.90, 0.91) : _ch2 < 0.44 ? vec3(0.10, 0.11, 0.13) : _ch2 < 0.66 ? vec3(0.74, 0.14, 0.14) : _ch2 < 0.84 ? vec3(0.12, 0.28, 0.58) : vec3(0.84, 0.68, 0.14));
        vColor *= _secCol;
      } else {
        vColor *= mix(vec3(1.0), instanceColor.xyz, aPaint);
      }
      #endif`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vLight; varying float vBrake; varying float vPaint; varying float vMatId; varying float vVehY; varying float vVehId; varying float vWheel; varying vec3 vLocalPos;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float _vWet = wetAt(vWPos.xz);
      float _vRain = rainAt(vWPos.xz);
      float _mId = floor(vMatId + 0.5);
      float _isGlass  = step(0.5, _mId) * step(_mId, 1.5) * (1.0 - step(0.5, vLight));
      float _isRubber = step(1.5, _mId) * step(_mId, 2.5);
      float _isChrome = step(2.5, _mId) * step(_mId, 3.5);
      float _isTrim   = step(3.5, _mId) * step(_mId, 4.5);
      float _isAlum   = step(4.5, _mId);
      roughnessFactor = _isGlass > 0.5 ? 0.045 : (_isRubber > 0.5 ? 0.88 : (_isChrome > 0.5 ? 0.17 : (_isTrim > 0.5 ? 0.64 : (_isAlum > 0.5 ? 0.34 : 0.14))));
      /* Displacement-locked wheel tread & alloy spoke rotation driven by aWheel = integral(v / wheelR * dt) */
      if ((_isRubber > 0.5 || _isChrome > 0.5) && vVehY < 1.04 && abs(vLocalPos.z) > 0.28) {
        float _wAx = vLocalPos.x - round(vLocalPos.x * 0.72) / 0.72;
        float _wHubY = vVehY > 0.54 ? 0.48 : 0.33;
        float _wAng = atan(vVehY - _wHubY, _wAx) + vWheel;
        float _spoke = 0.5 + 0.5 * cos(_wAng * 5.0);
        diffuseColor.rgb *= mix(1.0, 0.85 + 0.25 * _spoke, _isChrome > 0.5 ? 0.58 : 0.24);
      }
      /* Efek basah realistis per bagian mobil: cat & kaca berbutir air hujan (0.12..0.17 saat hujan aktif, 0.08 pasca-hujan), ban karet hitam lembap (0.44), trim gelap lembap (0.34), cipratan jalan bawah bodi */
      float _vBead = mix(0.085, 0.165, clamp(_vRain * 0.95, 0.0, 1.0));
      float _vWetR = _isRubber > 0.5 ? 0.44 : (_isTrim > 0.5 ? 0.34 : (_isGlass > 0.5 ? mix(0.055, 0.12, clamp(_vRain, 0.0, 1.0)) : _vBead));
      roughnessFactor = mix(roughnessFactor, _vWetR, _vWet * 0.78);
      float _rockerSpray = (1.0 - smoothstep(0.18, 0.58, vVehY)) * _vWet * 0.14;
      diffuseColor.rgb *= mix(0.58, 1.0, smoothstep(0.06, 0.52, vVehY)) * (1.0 - (0.12 + 0.14 * _isRubber) * _vWet * (1.0 - _isGlass) - _rockerSpray);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      float _mIdM = floor(vMatId + 0.5);
      metalnessFactor = _mIdM > 4.5 ? 0.58 : (_mIdM > 3.5 ? 0.06 : (_mIdM > 2.5 ? 0.90 : (_mIdM > 1.5 ? 0.02 : (_mIdM > 0.5 ? 0.12 : 0.36))));`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
      {
        vec3 _Vv = normalize(vViewPosition), _Nv = normalize(normal), _Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        float _fresV = pow(1.0 - clamp(dot(_Nv, _Vv), 0.0, 1.0), 3.4);
        float _ndHv = max(dot(_Nv, normalize(_Vv + _Lv)), 0.0);
        float _albLv = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
        float _litV = smoothstep(0.02, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albLv) * _stylSh * _sunTrans;
        float _mIdA = floor(vMatId + 0.5);
        float _vSurf = _mIdA < 0.5 ? 1.0 : (_mIdA < 1.5 ? 1.18 : (_mIdA < 2.5 ? 0.0 : (_mIdA < 3.5 ? 0.75 : (_mIdA < 4.5 ? 0.10 : 0.38))));
        float _vOv = max(uOvercast, overcastAt(vWPos.xz));
        float _vSkyOcc = skyOccAt(vWPos.xz);
        float _lowSunV = (1.0 - smoothstep(0.16, 0.56, uSunDir.y)) * smoothstep(0.01, 0.08, uSunDir.y) * (1.0 - uMoonK) * (1.0 - _vOv * 0.85) * _sunTrans;
        float _vWetS = wetAt(vWPos.xz);
        float _coat = (pow(_ndHv, 92.0) * (1.35 + 0.85 * _lowSunV) + _fresV * (0.28 + 0.24 * _lowSunV)) * _vSurf * _litV * (1.0 - uCel);
        vec3 _glintV = mix(uSunCol * (1.38 + 0.55 * _lowSunV), uSunCol * 1.15 + uSkyHorCol * 0.22, uMoonK);
        reflectedLight.directSpecular = min(reflectedLight.directSpecular + _glintV * _coat * (1.0 - uNight * 0.55), vec3(2.85));
        /* Material-aware lacquer, glass & chrome reflections (still sky-occluded under storms so wet cars gleam cleanly without flat white patches!) */
        vec3 _skyRefV = mix(uSkyZenCol, uSkyHorCol, 0.52 + 0.28 * _fresV) * _vSkyOcc * (1.0 - _vOv * 0.42);
        reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * clamp(1.0 + _fresV * 0.46 * _vSurf * _vSkyOcc * (1.0 - uCel), 1.0, 1.92)
          + _skyRefV * _fresV * _vSurf * (0.22 + 0.30 * _lowSunV + 0.14 * _vWetS) * (1.0 - uNight * 0.64) * (1.0 - uCel);
        float _vLampW = max(uNight, _vOv * smoothstep(15.8, 17.8, uHour) * 0.45);
        if (_vLampW > 0.01) {
          vec2 _vpju = pjuCircuitState(vWPos.xz, uHour, 0.5);
          float _vLamp = texture2D(uLampTex, mapUV(vWPos)).r;
          vec3 _lCol = mix(vec3(1.0, 0.36, 0.08), vec3(1.12, 0.76, 0.40), _vpju.y) * _vLamp * max(_vpju.x, _vLampW * 0.65);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * _lCol * 0.52 * _vLampW;
          reflectedLight.indirectSpecular += _lCol * _vSurf * (0.20 + 0.48 * _fresV + 0.22 * _vWetS) * _vLampW;
        }
      }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${CEL_VEHICLE_GLSL}
      float _ignOn = step(-0.5, vBrake);
      float _brk = max(vBrake, 0.0);
      if (_ignOn > 0.5) {
        float _vRainL = smoothstep(0.16, 0.52, rainAt(vWPos.xz));
        float _inTun = (1.0 - smoothstep(-1.15, -0.35, vWPos.y));
        float _vhh = uHour < 12.0 ? uHour + 24.0 : uHour;
        float _vhOn = 17.32 + vVehId * 0.68;
        float _vhOff = 29.88 - vVehId * 0.38;
        float _vStag = smoothstep(_vhOn, _vhOn + 0.04, _vhh) * (1.0 - smoothstep(_vhOff, _vhOff + 0.05, _vhh));
        /* Staggered per-vehicle ignition during storm/heavy rain: ZERO red taillight or headlight glow in bright clear daylight! */
        float _vStormSig = max(uStormDark, max(_vRainL * 0.88, smoothstep(0.64, 0.92, uOvercast) * 0.72));
        float _vStormOn = smoothstep(0.08 + vVehId * 0.36, 0.26 + vVehId * 0.36, _vStormSig);
        float _vLampOn = max(max(_vStag, _inTun), _vStormOn);
        vec3 _headTint = mix(mix(vec3(1.0, 0.79, 0.50), vec3(1.0, 0.93, 0.80), smoothstep(0.05, 0.52, vVehId)), vec3(0.86, 0.94, 1.0), smoothstep(0.55, 0.92, vVehId));
        if (vLight > 0.5 && vLight < 1.5) totalEmissiveRadiance += _headTint * (6.8 * _vLampOn);
        /* Time-of-day adapted taillights: OFF in bright clear daylight (only subtle physical brake housing when hard-braking),
           vivid red running lamps + bright stoplights at dusk, night, tunnels, and darkening storms! */
        if (vLight > 1.5 && vLight < 2.5) {
          float _dayBrk = smoothstep(0.28, 0.85, _brk) * 0.75;
          float _darkTail = 2.6 * _vLampOn + 7.2 * _brk * _vLampOn;
          totalEmissiveRadiance += mix(vec3(1.0, 0.025, 0.014), vec3(1.18, 0.06, 0.02), _brk * 0.55) * max(_dayBrk, _darkTail);
        }
        if (vLight > 2.5 && vLight < 3.5) totalEmissiveRadiance += vec3(1.0, 0.55, 0.12) * (2.6 * _vLampOn) * (0.75 + 0.25 * step(0.5, fract(vWPos.x * 0.9 + vWPos.z * 0.9)));
        if (vLight > 3.5 && vLight < 4.5) {
          float _stB = step(0.5, fract(uTime * 4.2 + vVehId * 3.7));
          totalEmissiveRadiance += vec3(0.08, 0.48, 1.0) * (_stB * 8.8 + 0.35) * _vLampOn;
        }
        if (vLight > 4.5) {
          float _stR = 1.0 - step(0.5, fract(uTime * 4.2 + vVehId * 3.7));
          totalEmissiveRadiance += vec3(1.0, 0.08, 0.06) * (_stR * 8.8 + 0.35) * _vLampOn;
        }
      }`);
  });

  const contMax = CFG.traffic.container || 90;
  const coachMax = CFG.traffic.coach || 105;
  const BEAM_MAX = Math.min(9200, CFG.traffic.car + CFG.traffic.taxi + CFG.traffic.boxvan + CFG.traffic.truck + contMax + CFG.traffic.moto + CFG.traffic.bus + coachMax + 128);
  const beamGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  /* Multi-layer Optical Automotive Headlight Geometry (1 draw call):
     aLayer 0 = feathered ground projector pool (concave road-clearance lift, zero z-slicing),
     aLayer 1 = dual canted 3D volumetric air-scatter cones,
     aLayer 2 / 3 = camera-facing optical lens-glare & subtle anamorphic starburst billboards */
  const headBeamGeo = (() => {
    const parts = [];
    const g0 = new THREE.PlaneGeometry(1, 1, CFG.mobileLite ? 2 : 4, 1).rotateX(-Math.PI / 2).toNonIndexed();
    const p0 = g0.attributes.position;
    for (let i = 0; i < p0.count; i++) {
      const ux = p0.getX(i) + 0.5;
      p0.setY(i, 0.015 + 0.045 * ux);
    }
    fillAttr(g0, 'aLayer', 1, [0]);
    parts.push(g0);
    const tilts = CFG.mobileLite ? [0] : [-1, 1];
    for (let ti = 0; ti < tilts.length; ti++) {
      const sgn = tilts[ti];
      const g1 = new THREE.PlaneGeometry(0.72, 0.58, 2, 1).rotateX(-Math.PI / 2).toNonIndexed();
      const p1 = g1.attributes.position, uv1 = g1.attributes.uv;
      for (let i = 0; i < p1.count; i++) {
        const ux = uv1.getX(i);
        const zs = p1.getZ(i);
        p1.setX(i, p1.getX(i) - 0.14);
        const baseY = 0.68 * (1 - ux) + 0.08 * ux;
        p1.setY(i, Math.max(0.05, baseY + sgn * zs * (0.44 * (1 - ux) + 0.16 * ux)));
      }
      fillAttr(g1, 'aLayer', 1, [1]);
      parts.push(g1);
    }
    for (let fi = 0; fi < 2; fi++) {
      const gf = new THREE.PlaneGeometry(1, 1).toNonIndexed();
      fillAttr(gf, 'aLayer', 1, [2 + fi]);
      parts.push(gf);
    }
    return mergeGeometries(parts);
  })();
  /* Multi-layer Optical Taillight / Brake / CHMSL Geometry (1 draw call):
     aLayer 0 = compact deep-ruby ground bounce + wet streaks + live amber turn signal spill,
     aLayer 1 / 2 = twin ruby LED lens-glare billboards (+ amber corner turn pulse),
     aLayer 3 = high-mounted center CHMSL brake flare on passenger vehicles */
  const tailBeamGeo = (() => {
    const g0 = new THREE.PlaneGeometry(1, 1, CFG.mobileLite ? 2 : 3, 1).rotateX(-Math.PI / 2).toNonIndexed();
    const p0 = g0.attributes.position;
    for (let i = 0; i < p0.count; i++) {
      const ub = 0.5 - p0.getX(i);
      p0.setY(i, 0.012 + 0.032 * ub);
    }
    fillAttr(g0, 'aLayer', 1, [0]);
    const g1 = new THREE.PlaneGeometry(1, 1).toNonIndexed(); fillAttr(g1, 'aLayer', 1, [1]);
    const g2 = new THREE.PlaneGeometry(1, 1).toNonIndexed(); fillAttr(g2, 'aLayer', 1, [2]);
    const g3 = new THREE.PlaneGeometry(1, 1).toNonIndexed(); fillAttr(g3, 'aLayer', 1, [3]);
    return mergeGeometries([g0, g1, g2, g3]);
  })();
  const headMetaAttr = new THREE.InstancedBufferAttribute(new Float32Array(BEAM_MAX * 4), 4);
  headMetaAttr.setUsage(THREE.DynamicDrawUsage);
  headBeamGeo.setAttribute('aMeta', headMetaAttr);
  const tailMetaAttr = new THREE.InstancedBufferAttribute(new Float32Array(BEAM_MAX * 4), 4);
  tailMetaAttr.setUsage(THREE.DynamicDrawUsage);
  tailBeamGeo.setAttribute('aMeta', tailMetaAttr);
  const beamMat = (head) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8,
    uniforms: {
      uTime: U.uTime, uNight: U.uNight, uHour: U.uHour, uWet: U.uWet, uOvercast: U.uOvercast, uStormDark: U.uStormDark,
      uMapXf: U.uMapXf, uRainOn: U.uRainOn, uPpm: U.uPpm,
      uWeatherLUT: U.uWeatherLUT, uWeatherLUTOn: U.uWeatherLUTOn, uSmog: U.uSmog, uCamBack: U.uCamBack
    },
    vertexShader: head
      ? `attribute float aLayer; attribute vec4 aMeta;
         uniform float uPpm;
         varying vec2 vUv; varying vec3 vWPos; varying float vLayer; varying vec4 vMeta; varying float vFwdDot;
         void main(){
           vUv = uv; vLayer = aLayer; vMeta = aMeta; vFwdDot = 1.0;
           float clsY = aMeta.y - step(1.5, aMeta.y) * 2.0;
           float isMoto = 1.0 - smoothstep(0.15, 0.35, clsY);
           float isHeavy = smoothstep(0.65, 0.95, clsY);
           vec3 vehFwd = normalize(mat3(modelMatrix) * vec3(instanceMatrix[0].xyz));
           vec3 camB = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
           vFwdDot = dot(vehFwd, camB);
           if (aLayer > 1.5) {
             if (isMoto > 0.5 && aLayer > 2.5) {
               vWPos = vec3(0.0);
               gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
               return;
             }
             float sepLocal = isMoto > 0.5 ? 0.0 : mix(0.081, 0.105, isHeavy);
             float lampY = isMoto > 0.5 ? 0.78 : mix(0.69, 0.84, isHeavy);
             float sideSgn = aLayer < 2.5 ? -1.0 : 1.0;
             vec3 anchorLocal = vec3(-0.5, lampY, sideSgn * sepLocal);
             vec3 wpAnchor = (modelMatrix * instanceMatrix * vec4(anchorLocal, 1.0)).xyz;
             vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
             vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
             float baseRad = isMoto > 0.5 ? 0.52 : mix(0.68, 0.86, isHeavy);
             float flareRad = clamp(baseRad + 4.2 / max(uPpm, 0.35), baseRad, baseRad * 3.1);
             vec2 cOff = (uv - 0.5) * 2.0;
             vec3 wpBill = wpAnchor + vehFwd * 0.10 + camB * 0.14 + (camR * cOff.x + camU * cOff.y) * flareRad;
             vWPos = wpBill;
             gl_Position = projectionMatrix * viewMatrix * vec4(wpBill, 1.0);
             return;
           }
           vec3 pos = position;
           if (aLayer > 0.5) {
             pos.y *= isMoto > 0.5 ? 1.06 : mix(1.0, 1.22, isHeavy);
           }
           vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
           vWPos = wp.xyz;
           gl_Position = projectionMatrix * viewMatrix * wp;
         }`
      : `attribute float aLayer; attribute vec4 aMeta;
         uniform float uPpm;
         varying vec2 vUv; varying vec3 vWPos; varying float vLayer; varying vec4 vMeta; varying float vFwdDot;
         void main(){
           vUv = uv; vLayer = aLayer; vMeta = aMeta; vFwdDot = 1.0;
           float isMoto = 1.0 - smoothstep(0.08, 0.20, aMeta.y);
           float isBajaj = step(0.18, aMeta.y) * (1.0 - step(0.35, aMeta.y));
           float isHeavy = smoothstep(0.65, 0.95, aMeta.y);
           if (aLayer > 0.5) {
             if (isMoto > 0.5 && aLayer > 1.5) {
               vWPos = vec3(0.0);
               gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
               return;
             }
             if (aLayer > 2.5 && (aMeta.w < 0.12 || aMeta.y < 0.35 || aMeta.y > 0.75)) {
               vWPos = vec3(0.0);
               gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
               return;
             }
             float sepLocal = isMoto > 0.5 ? 0.0 : (isBajaj > 0.5 ? 0.14 : mix(0.143, 0.183, isHeavy));
             float lampY = isMoto > 0.5 ? 0.69 : mix(0.79, 0.92, isHeavy);
             float sideSgn = aLayer < 1.5 ? -1.0 : 1.0;
             vec3 anchorLocal = aLayer > 2.5 ? vec3(0.42, 1.32, 0.0) : vec3(0.5, lampY, sideSgn * sepLocal);
             vec3 wpAnchor = (modelMatrix * instanceMatrix * vec4(anchorLocal, 1.0)).xyz;
             vec3 vehBack = -normalize(mat3(modelMatrix) * vec3(instanceMatrix[0].xyz));
             vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
             vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
             vec3 camB = normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]));
             vFwdDot = dot(vehBack, camB);
             float baseRad = aLayer > 2.5 ? 0.34 : (isMoto > 0.5 ? 0.44 : mix(0.58, 0.74, isHeavy)) * (1.0 + aMeta.w * 0.38);
             float flareRad = clamp(baseRad + 3.8 / max(uPpm, 0.35), baseRad, baseRad * 3.1);
             vec2 cOff = (uv - 0.5) * 2.0;
             vec3 wpBill = wpAnchor + vehBack * 0.10 + camB * 0.14 + (camR * cOff.x + camU * cOff.y) * flareRad;
             vWPos = wpBill;
             gl_Position = projectionMatrix * viewMatrix * vec4(wpBill, 1.0);
             return;
           }
           vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
           vWPos = wp.xyz;
           gl_Position = projectionMatrix * viewMatrix * wp;
         }`,
    fragmentShader: head
      ? `uniform float uTime, uNight, uHour, uWet, uOvercast, uStormDark, uRainOn, uWeatherLUTOn, uSmog; uniform vec4 uMapXf; uniform vec3 uCamBack; uniform sampler2D uWeatherLUT;
         varying vec2 vUv; varying vec3 vWPos; varying float vLayer; varying vec4 vMeta; varying float vFwdDot;
         float locRainB(vec2 xz){
           if (uRainOn < 0.01 || uWeatherLUTOn < 0.5) return uRainOn * 0.5;
           vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
           if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
           return clamp(textureLod(uWeatherLUT, uv, 0.0).b * 2.0, 0.0, 1.2);
         }
         float evalOptic(float uE, float dv, float narrow, float hiB){
           float sig = mix(0.050, mix(0.42, 0.35, hiB), pow(max(uE, 0.0), 0.72)) * narrow;
           float invSig = 1.0 / max(sig, 0.02);
           float d1 = dv * invSig;
           float lat = exp(-0.5 * d1 * d1);
           float dCore = dv * invSig * 2.35;
           float core = exp(-0.5 * dCore * dCore);
           float decay = 1.0 / (1.0 + mix(3.4, 2.2, hiB) * uE + mix(16.5, 9.5, hiB) * uE * uE);
           float dWide = dv * invSig * 0.46;
           float spill = exp(-0.5 * dWide * dWide) / (1.0 + 7.4 * uE + 26.0 * uE * uE);
           return core * decay * mix(0.86, 1.12, hiB) + lat * decay * 0.56 + spill * 0.34;
         }
         void main(){
           vec2 dEdge = min(vWPos.xz - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - vWPos.xz);
           float inS = smoothstep(0.0, 5.0, min(dEdge.x, dEdge.y));
           if (inS < 0.005) discard;
           float inTun = (1.0 - smoothstep(-1.15, -0.35, vWPos.y));
           float rLoc = locRainB(vWPos.xz) * (1.0 - inTun), wLoc = clamp(max(rLoc * 1.15, uWet * 0.28), 0.0, 1.0) * (1.0 - inTun);
           float _bhh = uHour < 12.0 ? uHour + 24.0 : uHour;
           float _bhOn = 17.32 + vMeta.x * 0.68, _bhOff = 29.88 - vMeta.x * 0.38;
           float _bStag = smoothstep(_bhOn, _bhOn + 0.04, _bhh) * (1.0 - smoothstep(_bhOff, _bhOff + 0.05, _bhh));
           float dayRainK = (1.0 - _bStag) * smoothstep(0.12, 0.48, rLoc);
           float _bStormSig = max(uStormDark, max(smoothstep(0.14, 0.48, rLoc) * 0.88, smoothstep(0.62, 0.90, uOvercast) * 0.72));
           float _bStormOn = smoothstep(0.08 + vMeta.x * 0.36, 0.26 + vMeta.x * 0.36, _bStormSig);
           float duskVis = max(max(_bStag, inTun), _bStormOn);
           if (duskVis < 0.005) discard;
           float isHighB = step(1.5, vMeta.y);
           float clsY = vMeta.y - isHighB * 2.0;
           float isMoto = 1.0 - smoothstep(0.15, 0.35, clsY);
           float isHeavy = smoothstep(0.65, 0.95, clsY);
           vec3 col = mix(
             mix(vec3(1.00, 0.77, 0.45), vec3(1.00, 0.93, 0.79), smoothstep(0.08, 0.52, vMeta.z)),
             vec3(0.86, 0.94, 1.00),
             smoothstep(0.54, 0.94, vMeta.z)
           );
           float ledK = smoothstep(0.56, 0.94, vMeta.z);
           if (vLayer > 1.5) {
             vec2 p = (vUv - 0.5) * 2.0;
             float r = length(p);
             if (r > 1.0) discard;
             float rEnv = (1.0 - smoothstep(0.18, 1.0, r));
             float core = exp(-r * r * 42.0) * (1.30 + 0.35 * isHighB);
             float halo = exp(-r * 4.3) * (0.32 + 0.14 * isHighB) * rEnv;
             float streak = exp(-abs(p.y) * 18.0 - abs(p.x) * 2.5) * 0.25 * (1.0 - smoothstep(0.16, 1.0, abs(p.x)));
             float star = (exp(-abs(p.x + p.y) * 18.0 - r * 3.8) + exp(-abs(p.x - p.y) * 18.0 - r * 3.8)) * 0.05 * rEnv;
             float dirVis = 0.28 + 0.72 * smoothstep(-0.35, 0.52, vFwdDot);
             float turnSide = vLayer < 2.5 ? -1.0 : 1.0;
             float isHaz = step(0.72, abs(vMeta.w)) * (1.0 - step(0.90, abs(vMeta.w)));
             float turnOn = max(isHaz, step(0.15, vMeta.w * turnSide) * (1.0 - step(0.68, abs(vMeta.w))));
             float ph = fract(uTime * 1.55 + vMeta.x * 7.3);
             float blink = turnOn * smoothstep(0.42, 0.49, ph) * (1.0 - smoothstep(0.90, 0.98, ph));
             vec3 fCol = mix(col, vec3(1.0, 0.99, 0.96), clamp(core * 0.65, 0.0, 1.0));
             fCol = mix(fCol, vec3(1.0, 0.44, 0.02), blink * 0.72);
             float a = (core + halo + streak + star) * dirVis * max(duskVis, blink * 0.75) * (0.80 + 0.34 * wLoc + 0.20 * uOvercast) * inS;
             if (a < 0.004) discard;
             gl_FragColor = vec4(fCol * a, 1.0);
             return;
           }
           float u = vUv.x;
           float sv = (0.5 - vUv.y) * 2.0;
           float sep = isMoto > 0.5 ? 0.0 : mix(0.172, 0.224, isHeavy);
           float farEnv = (1.0 - smoothstep(0.46, 1.0, u)); farEnv *= farEnv;
           float sideEnv = (1.0 - smoothstep(0.44, 1.0, abs(sv))); sideEnv *= sideEnv;
           float nearIn = smoothstep(0.0, 0.024, u);
           float env = nearIn * farEnv * sideEnv;
           if (env < 0.002) discard;
           float dayBoost = mix(1.0, 1.40, dayRainK);
           if (vLayer < 0.5) {
             /* Indonesia LHT ECE low-beam (longer left shoulder throw -sv, dipped right +sv) + symmetrical open-road high-beam */
             float asym = 1.0 - isHighB * 0.85;
             float uEff = clamp(u * (1.0 - 0.16 * asym * smoothstep(0.04, 0.48, -sv) + 0.08 * asym * smoothstep(0.10, 0.55, sv)), 0.0, 1.0);
             float sepU = sep + (1.0 - isMoto) * 0.055 * pow(uEff, 0.85);
             float pool = isMoto > 0.5
               ? evalOptic(uEff, sv, 0.68, isHighB) * 1.16
               : (evalOptic(uEff, sv + sepU, 1.02, isHighB) + evalOptic(uEff, sv - sepU, 1.02, isHighB));
             pool = (pool / (1.0 + pool * 0.50)) * env;
             /* Camera-aligned anisotropic wet-road specular elongation (zero arbitrary world sine grid!) */
             vec2 cb = normalize(uCamBack.xz + vec2(1e-5));
             float wetAxis = 0.5 + 0.5 * sin(dot(vWPos.xz, vec2(-cb.y, cb.x)) * 2.8 + dot(vWPos.xz, cb) * 0.45);
             float wetStreak = 1.0 + wLoc * (0.44 + 0.34 * wetAxis * wetAxis * smoothstep(0.0, 0.42, u) * (0.45 + 0.55 * max(vFwdDot, 0.0)));
             float a = pool * wetStreak * duskVis * dayBoost * (0.64 + 0.36 * wLoc + 0.12 * uOvercast) * inS;
             if (a < 0.004) discard;
             float fringe = smoothstep(0.02, 0.14, pool) * (1.0 - smoothstep(0.14, 0.42, pool));
             vec3 outCol = mix(col, vec3(0.52, 0.78, 1.0), fringe * ledK * 0.32);
             outCol = mix(outCol, vec3(1.0, 0.99, 0.95), smoothstep(0.32, 0.78, pool) * 0.34);
             /* Emergency patwal / ambulance / Damkar truckFire ground strobe reflection wash */
             if (vMeta.w > 0.95) {
               float st = step(0.5, fract(uTime * 4.2 + vMeta.x * 3.7));
               vec3 emC = vMeta.w > 1.75 ? mix(vec3(1.0, 0.06, 0.04), vec3(0.96, 0.98, 1.0), st) : mix(vec3(1.0, 0.06, 0.04), vec3(0.06, 0.44, 1.0), st);
               float emK = exp(-u * 4.5 - sv * sv * 2.4) * smoothstep(0.0, 0.04, u) * farEnv;
               outCol = mix(outCol, emC, clamp(emK * 0.85, 0.0, 0.78));
               a += emK * 0.34 * duskVis * inS;
             }
             gl_FragColor = vec4(outCol * a, 1.0);
           } else {
             /* View-faded Mie volumetric air-scatter (soft in clear dry air, glowing in rain/smog/subuh haze -> zero flat card pops!) */
             float sigA = mix(0.15, 0.48, pow(u, 0.74)) * (isMoto > 0.5 ? 0.66 : 1.0);
             float sepA = sep * 1.25;
             float air = isMoto > 0.5
               ? exp(-0.5 * (sv * sv) / (sigA * sigA))
               : 0.58 * (exp(-0.5 * ((sv + sepA) * (sv + sepA)) / (sigA * sigA)) + exp(-0.5 * ((sv - sepA) * (sv - sepA)) / (sigA * sigA)));
             float airLong = smoothstep(0.0, 0.06, u) * pow((1.0 - smoothstep(0.14, 1.0, u)), 1.85);
             float viewFade = 1.0 - smoothstep(0.82, 0.99, abs(vFwdDot)) * 0.55;
             float subuhHaze = smoothstep(4.2, 5.4, uHour) * (1.0 - smoothstep(5.6, 6.6, uHour)) * 0.12;
             float airDensity = 0.075 + subuhHaze + 0.14 * uOvercast + 0.28 * max(rLoc, uRainOn) + 0.10 * clamp(uSmog, 0.0, 1.2) + 0.08 * wLoc;
             float a = air * airLong * sideEnv * viewFade * duskVis * mix(1.0, 1.35, dayRainK) * airDensity * inS;
             if (a < 0.003) discard;
             gl_FragColor = vec4(col * a, 1.0);
           }
         }`
      : `uniform float uTime, uNight, uHour, uWet, uOvercast, uStormDark, uRainOn, uWeatherLUTOn; uniform vec4 uMapXf; uniform vec3 uCamBack; uniform sampler2D uWeatherLUT;
         varying vec2 vUv; varying vec3 vWPos; varying float vLayer; varying vec4 vMeta; varying float vFwdDot;
         float locRainB(vec2 xz){
           if (uRainOn < 0.01 || uWeatherLUTOn < 0.5) return uRainOn * 0.5;
           vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
           if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
           return clamp(textureLod(uWeatherLUT, uv, 0.0).b * 2.0, 0.0, 1.2);
         }
         void main(){
           vec2 dEdge = min(vWPos.xz - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - vWPos.xz);
           float inS = smoothstep(0.0, 5.0, min(dEdge.x, dEdge.y));
           if (inS < 0.005) discard;
           float inTun = (1.0 - smoothstep(-1.15, -0.35, vWPos.y));
           float rLoc = locRainB(vWPos.xz) * (1.0 - inTun), wLoc = clamp(max(rLoc * 1.15, uWet * 0.28), 0.0, 1.0) * (1.0 - inTun);
           float vBrake = vMeta.w;
           float _bhh = uHour < 12.0 ? uHour + 24.0 : uHour;
           float _bhOn = 17.32 + vMeta.x * 0.68, _bhOff = 29.88 - vMeta.x * 0.38;
           float _bStag = smoothstep(_bhOn, _bhOn + 0.04, _bhh) * (1.0 - smoothstep(_bhOff, _bhOff + 0.05, _bhh));
           float _bStormSig = max(uStormDark, max(smoothstep(0.14, 0.48, rLoc) * 0.88, smoothstep(0.62, 0.90, uOvercast) * 0.72));
           float _bStormOn = smoothstep(0.08 + vMeta.x * 0.36, 0.26 + vMeta.x * 0.36, _bStormSig);
           float lampEnv = max(max(_bStag, inTun), _bStormOn);
           float dayRainK = (1.0 - _bStag) * max(smoothstep(0.12, 0.48, rLoc), uStormDark * 0.85);
           float hasTurn = step(0.25, abs(vMeta.z));
           /* Strictly time-of-day adapted: NO red glow or ground puddles in bright clear daylight!
              Only turn signals or subtle dark-env/storm running+brake lights activate additive tail optics. */
           float vis = max(lampEnv, hasTurn * 0.65);
           if (vis < 0.005) discard;
           float isMoto = 1.0 - smoothstep(0.08, 0.20, vMeta.y);
           float isBajaj = step(0.18, vMeta.y) * (1.0 - step(0.35, vMeta.y));
           float isHeavy = smoothstep(0.65, 0.95, vMeta.y);
           float ph = fract(uTime * 1.55 + vMeta.x * 7.3);
           float blinkEnv = smoothstep(0.42, 0.49, ph) * (1.0 - smoothstep(0.90, 0.98, ph));
           float isHazard = step(1.5, vMeta.z);
           vec3 rubyCol = mix(vec3(1.0, 0.024, 0.014), vec3(1.22, 0.055, 0.018), vBrake * 0.72);
           if (vLayer > 0.5) {
             vec2 p = (vUv - 0.5) * 2.0;
             float r = length(p);
             if (r > 1.0) discard;
             float rEnv = (1.0 - smoothstep(0.18, 1.0, r));
             float core = exp(-r * r * 38.0) * (1.16 + 1.22 * vBrake);
             float halo = exp(-r * 4.2) * (0.32 + 0.45 * vBrake) * rEnv;
             float streak = exp(-abs(p.y) * 17.0 - abs(p.x) * 2.8) * (0.16 + 0.34 * vBrake) * (1.0 - smoothstep(0.16, 1.0, abs(p.x)));
             float dirVis = 0.28 + 0.72 * smoothstep(-0.35, 0.50, vFwdDot);
             float isChmsl = step(2.5, vLayer);
             float sideSgn = vLayer < 1.5 ? -1.0 : 1.0;
             float turnMatch = (1.0 - isChmsl) * max(isHazard, step(0.25, vMeta.z * sideSgn) * (1.0 - isHazard)) * blinkEnv;
             vec3 fCol = mix(rubyCol, vec3(1.0, 0.32, 0.12), clamp(core * 0.35 * vBrake, 0.0, 0.55));
             fCol = mix(fCol, vec3(1.0, 0.46, 0.02), turnMatch * 0.90);
             float dayTailGate = max(lampEnv, turnMatch * 0.85);
             float brkGain = isChmsl > 0.5 ? (vBrake * lampEnv * 0.95) : (0.68 + 0.35 * wLoc + 0.18 * uOvercast) * (lampEnv > 0.01 ? 1.0 : turnMatch);
             float a = (core + halo + streak) * (1.0 + turnMatch * 0.55) * dirVis * dayTailGate * brkGain * inS;
             if (a < 0.004) discard;
             gl_FragColor = vec4(fCol * a, 1.0);
             return;
           }
           float u = 1.0 - vUv.x;
           float sv = (0.5 - vUv.y) * 2.0;
           float sep = isMoto > 0.5 ? 0.0 : (isBajaj > 0.5 ? 0.26 : mix(0.285, 0.365, isHeavy));
           float nearIn = smoothstep(0.0, 0.055, u);
           float farEnv = (1.0 - smoothstep(0.46, 1.0, u)); farEnv *= farEnv;
           float sideEnv = (1.0 - smoothstep(0.48, 1.0, abs(sv))); sideEnv *= sideEnv;
           float env = nearIn * farEnv * sideEnv;
           if (env < 0.002) discard;
           float sig = mix(0.14, 0.38, pow(u, 0.72)) * (isMoto > 0.5 ? 0.72 : 1.0);
           float invS = 1.0 / max(sig, 0.04);
           float dec = 1.0 / (1.0 + 4.8 * u + 22.0 * u * u);
           float pool = isMoto > 0.5
             ? exp(-0.5 * (sv * invS) * (sv * invS)) * dec * 1.15
             : (exp(-0.5 * ((sv + sep) * invS) * ((sv + sep) * invS)) + exp(-0.5 * ((sv - sep) * invS) * ((sv - sep) * invS))) * dec;
           float wetStreak = exp(-0.5 * (sv * sv) / 0.16) * pow(max(1.0 - u, 0.0), mix(2.4, 1.15, wLoc)) * (0.14 + 0.78 * wLoc);
           float brakeBoost = 1.0 + vBrake * (1.85 + 0.95 * wLoc);
           float gVis = lampEnv;
           float baseA = (pool / (1.0 + pool * 0.40) * 0.88 + wetStreak * 0.52) * env * brakeBoost * gVis * mix(1.0, 1.45, dayRainK) * (0.48 + 0.44 * wLoc + 0.12 * uOvercast) * inS;
           /* Live amber turn-signal or 4-way hazard ground bounce on rear corners */
           float turnK = 0.0;
           if (abs(vMeta.z) > 0.25 && blinkEnv > 0.01) {
             if (isHazard > 0.5) {
               float dtL = (sv + (sep + 0.04)) / 0.22, dtR = (sv - (sep + 0.04)) / 0.22;
               turnK = (exp(-0.5 * dtL * dtL) + exp(-0.5 * dtR * dtR)) * exp(-u * 6.5) * env * blinkEnv * (0.42 + 0.35 * wLoc) * inS;
             } else {
               float tSide = sign(vMeta.z);
               float dt = (sv - tSide * (sep + 0.04)) / 0.22;
               turnK = exp(-0.5 * dt * dt) * exp(-u * 6.5) * env * blinkEnv * (0.42 + 0.35 * wLoc) * inS;
             }
           }
           float totA = baseA + turnK;
           if (totA < 0.004) discard;
           vec3 outCol = rubyCol * baseA + vec3(1.0, 0.44, 0.02) * turnK;
           gl_FragColor = vec4(outCol, 1.0);
         }`
  });
  const headBeams = new THREE.InstancedMesh(headBeamGeo, beamMat(true), BEAM_MAX), tailBeams = new THREE.InstancedMesh(tailBeamGeo, beamMat(false), BEAM_MAX);
  for (const b of [headBeams, tailBeams]) { b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); b.frustumCulled = false; b.layers.set(1); b.count = 0; b.visible = false; b.renderOrder = 3; scene.add(b); }

  const VEH_SH_MAX = BEAM_MAX + 256;
  const vehShMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    uniforms: { uNight: U.uNight, uOvercast: U.uOvercast, uSkyZenCol: U.uSkyZenCol, uSunDir: U.uSunDir, uCel: U.uCel, uMapXf: U.uMapXf, uWeatherLUT: U.uWeatherLUT, uWeatherLUTOn: U.uWeatherLUTOn },
    vertexShader: `varying vec2 vUv; varying vec3 vWPos;
      void main(){ vUv = uv; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vWPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uNight, uOvercast, uCel, uWeatherLUTOn; uniform vec3 uSkyZenCol, uSunDir; uniform vec4 uMapXf; uniform sampler2D uWeatherLUT;
      varying vec2 vUv; varying vec3 vWPos;
      void main(){
        vec2 dEdge = min(vWPos.xz - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - vWPos.xz);
        float inS = smoothstep(0.0, 4.0, min(dEdge.x, dEdge.y));
        if (inS < 0.01) discard;
        vec2 p = abs(vUv - 0.5) * 2.0;
        float d = length(max(p - vec2(0.56, 0.44), 0.0));
        float core = 1.0 - smoothstep(0.04, 0.44, d);
        float soft = 1.0 - smoothstep(0.0, 0.54, length(max(p - vec2(0.46, 0.34), 0.0)));
        float ovLoc = uOvercast;
        if (uWeatherLUTOn > 0.5) {
          vec2 wuv = (vWPos.xz - uMapXf.xy) / uMapXf.zw;
          if (wuv.x >= 0.0 && wuv.x <= 1.0 && wuv.y >= 0.0 && wuv.y <= 1.0) ovLoc = max(ovLoc, textureLod(uWeatherLUT, wuv, 0.0).a);
        }
        float sunK = smoothstep(0.02, 0.20, uSunDir.y) * (1.0 - uNight) * (1.0 - ovLoc * 0.85);
        /* Di dalam hujan mendung: core kontak bawah mobil tetap membumi lembut agar kendaraan tidak melayang! */
        float a = (core * (0.46 + 0.14 * sunK) + soft * (0.18 + 0.10 * sunK)) * mix(1.0, 0.82, uNight) * (1.0 - uCel * 0.55) * inS;
        if (a < 0.01) discard;
        vec3 shCol = mix(vec3(0.04, 0.05, 0.08), clamp(uSkyZenCol * 0.18, vec3(0.03), vec3(0.14)), sunK * 0.65);
        gl_FragColor = vec4(shCol, clamp(a, 0.0, 0.68));
      }`
  });
  const vehShadowMesh = new THREE.InstancedMesh(beamGeo, vehShMat, VEH_SH_MAX);
  vehShadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); vehShadowMesh.frustumCulled = false; vehShadowMesh.count = 0; vehShadowMesh.visible = false; vehShadowMesh.renderOrder = 1; scene.add(vehShadowMesh);
  const VEH_SH_DIM = {
    car: [4.6, 2.25, 1.45], hatch: [4.0, 2.05, 1.35], suv: [4.9, 2.38, 1.75], pickup: [4.95, 2.25, 1.65],
    mpvLux: [5.15, 2.35, 1.95], sedan: [4.85, 2.20, 1.38], evMicro: [3.2, 1.75, 1.55], patwal: [4.8, 2.30, 1.80],
    taxi: [4.6, 2.25, 1.45],
    boxvan: [5.4, 2.35, 2.35], ambulance: [5.4, 2.35, 2.35], vanCommuter: [5.5, 2.30, 2.25],
    truck: [7.8, 2.75, 3.1], truckBak: [7.8, 2.75, 3.2], truckMixer: [7.8, 2.75, 3.4],
    truckTank: [7.8, 2.75, 3.1], truckDump: [7.8, 2.75, 3.1], truckSampah: [7.8, 2.75, 3.1], truckFire: [7.9, 2.80, 3.2],
    semiCab: [6.0, 2.85, 3.5], semiTrailer: [12.5, 2.85, 4.0],
    bus: [9.8, 2.85, 3.1], busR: [9.4, 2.85, 3.1],
    busDouble: [11.8, 2.90, 4.1], busCoach: [11.8, 2.90, 3.7], busSingle: [11.8, 2.85, 3.2],
    moto: [2.15, 0.95, 1.05], motoOjol: [2.25, 1.00, 1.25], motoPillion: [2.25, 0.98, 1.15],
    motoMaxi: [2.30, 1.05, 1.20], motoSport: [2.25, 0.98, 1.10], motoCargo: [2.25, 1.28, 1.20],
    bajaj: [2.85, 1.55, 1.7], bajajOrg: [2.75, 1.50, 1.7],
    mikro: [4.7, 2.15, 2.0], angkot: [4.3, 1.95, 1.9]
  };
  const animeTrailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uNight: U.uNight, uCel: U.uCel },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uNight, uCel; varying vec2 vUv;
      void main(){
        float u = vUv.x, y = abs(vUv.y - 0.5) * 2.0;
        float twin = (1.0 - smoothstep(0.14, 0.30, abs(y - 0.64))) + 0.35 * (1.0 - smoothstep(0.0, 0.35, y));
        float lenF = smoothstep(0.0, 0.72, u) * (1.0 - smoothstep(0.92, 1.0, u));
        float a = twin * lenF * uCel;
        if (a < 0.01) discard;
        vec3 cDay = vec3(0.75, 0.94, 1.05) * 0.42;
        vec3 cNight = mix(vec3(1.9, 0.14, 0.10), vec3(2.4, 0.45, 0.18), u) * 0.92;
        gl_FragColor = vec4(mix(cDay, cNight, uNight) * a, a);
      }`
  });
  const animeTrails = new THREE.InstancedMesh(beamGeo, animeTrailMat, BEAM_MAX);
  animeTrails.instanceMatrix.setUsage(THREE.DynamicDrawUsage); animeTrails.frustumCulled = false; animeTrails.layers.set(1); animeTrails.count = 0; animeTrails.visible = false; animeTrails.renderOrder = 3; scene.add(animeTrails);

  const BM = new THREE.Matrix4(), BP = new THREE.Vector3(), BS = new THREE.Vector3();
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _zA = new THREE.Vector3(0, 0, 1), _xA = new THREE.Vector3(1, 0, 0);
  const VMESH = {}, PAL = {
    car: CAR_HEX,
    taxi: ['#1982d8', '#1982d8', '#1982d8', '#1982d8', '#00c4b4', '#00c4b4', '#00c4b4', '#16191e', '#e6e9ec'],
    boxvan: ['#e8eaed', '#f4f5f7', '#d2dae2', '#1f5eb0', '#e8aa14', '#c72c24', '#b4d2c8', '#224c8c', '#e6e8eb'],
    truck: ['#d8dde2', '#efefef', '#23416b', '#e26b1b', '#b62d26', '#2e6b3e', '#1f7a7a', '#d8a620'],
    container: ['#137A3C'],
    moto: ['#1d1f24', '#b3261e', '#264a78', '#ecebe7', '#2e5c42', '#c78c28', '#484d56', '#8e2430', '#36586e', '#6e3458', '#b44424'],
    bus: ['#ffffff'], coach: ['#1058b0'], bajaj: ['#ffffff'], mikro: ['#ffffff']
  };
  const LUX_COL = ['#14161a', '#16181d', '#f4f4f0', '#ecece8', '#2d3138'].map(c => new THREE.Color(c));
  const EV_COL = ['#f0f2f4', '#cde6da', '#f6d8ca', '#b8d6ee', '#f2e08e', '#22262e', '#d6c8e8'].map(c => new THREE.Color(c));
  const VAN_COL = ['#f2f3f5', '#c0c6cc', '#1d2228', '#1e3c68', '#6e2428', '#cfc4ae'].map(c => new THREE.Color(c));
  const TRUCK_CAB_COL = ['#e8a814', '#1d6f42', '#f2f3f5', '#1f58a8', '#d84818', '#c42824'].map(c => new THREE.Color(c));
  const MIXER_COL = ['#e86814', '#1668b8', '#187c42', '#c82428', '#e6a814'].map(c => new THREE.Color(c));
  const BUS_DOUBLE_COL = ['#d42228', '#f0aa14', '#1674c4', '#9e2468', '#108866'].map(c => new THREE.Color(c));
  const BUS_COACH_COL = ['#183a78', '#c82228', '#0e6c44', '#d87a14', '#ecece8', '#5e2678', '#1c7296'].map(c => new THREE.Color(c));
  const BUS_SINGLE_COL = ['#1058b0', '#0096d6', '#168a5c', '#f06a14', '#1c3668'].map(c => new THREE.Color(c));
  const ANGKOT_COL = ['#1488b4', '#1898c0', '#8e1c26', '#147e96', '#b82e26'].map(c => new THREE.Color(c));
  const OJOL = ['#00a54f', '#00b14f', '#00c458', '#00a54f', '#ee4d2d', '#f4b400'];
  const PAL_COL = {};
  for (const t of VEH_TYPES) PAL_COL[t] = PAL[t].map(c => new THREE.Color(c));
  const OJOL_COL = OJOL.map(c => new THREE.Color(c));
  const OJOL_RAIN_COL = new THREE.Color('#00d85c');

  const syncParkedGrid = createParkedGrid();
  const _parkCol = new THREE.Color();
  const parkExtra = CFG.mobileLite ? 120 : 420;
  /* Bind CPU-drop strictly ONCE on static VGEO attributes BEFORE any dynamic per-pool aBrake attribute is attached! */
  for (const k in VGEO) {
    if (VGEO[k] && VGEO[k].isBufferGeometry) {
      indexStaticTriangles(VGEO[k], 12);
      VGEO[k].userData = VGEO[k].userData || {};
      VGEO[k].userData.noCold = true;
      attachCpuDropOnUpload(VGEO[k], false);
    }
  }
  const _loBaseFallback = (t) => {
    if (VGEO['_' + t + 'Box']) return VGEO['_' + t + 'Box'];
    if (t.startsWith('moto')) return VGEO._motoBox;
    if (t === 'bajajOrg') return VGEO._bajajBox;
    if (t === 'angkot') return VGEO._mikroBox;
    if (t === 'evMicro') return VGEO._hatchBox;
    if (t === 'vanCommuter' || t === 'ambulance') return VGEO._boxvanBox;
    if (t.startsWith('truck')) return VGEO._truckBox;
    if (t.startsWith('bus')) return VGEO._busBox;
    return null;
  };
  for (const t of VMESH_KEYS) {
    const max = (t === 'bus' || t === 'busR' || t === 'busJoint') ? Math.ceil(CFG.traffic.bus * 1.28)
      : (t === 'semiCab' || t === 'semiTrailer') ? contMax
      : t === 'taxi' ? Math.ceil(CFG.traffic.taxi * 1.30)
      : t === 'car' ? Math.ceil(CFG.traffic.car * 0.42) + parkExtra
      : t === 'hatch' ? Math.ceil(CFG.traffic.car * 0.30) + parkExtra
      : t === 'suv' ? Math.ceil(CFG.traffic.car * 0.28) + parkExtra
      : t === 'mpvLux' ? Math.ceil(CFG.traffic.car * 0.28) + (parkExtra >> 1)
      : t === 'sedan' ? Math.ceil(CFG.traffic.car * 0.26) + (parkExtra >> 1)
      : t === 'pickup' ? Math.ceil(CFG.traffic.car * 0.16) + (parkExtra >> 2)
      : t === 'evMicro' ? Math.ceil(CFG.traffic.car * 0.17) + (parkExtra >> 2)
      : t === 'patwal' ? Math.max(32, Math.ceil(CFG.traffic.car * 0.06) + 12)
      : t === 'boxvan' ? Math.ceil(CFG.traffic.boxvan * 0.80)
      : t === 'vanCommuter' ? Math.ceil(CFG.traffic.boxvan * 0.56)
      : t === 'ambulance' ? Math.max(24, Math.ceil(CFG.traffic.boxvan * 0.26))
      : t === 'truck' ? Math.ceil(CFG.traffic.truck * 0.44)
      : (t === 'truckBak' || t === 'truckMixer' || t === 'truckTank') ? Math.ceil(CFG.traffic.truck * 0.34)
      : (t === 'truckDump' || t === 'truckSampah') ? Math.ceil(CFG.traffic.truck * 0.26)
      : t === 'truckFire' ? Math.max(16, Math.ceil(CFG.traffic.truck * 0.14))
      : (t === 'busDouble' || t === 'busCoach' || t === 'busSingle') ? Math.ceil(coachMax * 0.72)
      : t === 'motoParked' ? parkExtra * 2
      : t === 'motoOjol' ? Math.ceil(CFG.traffic.moto * 0.44) + parkExtra
      : t === 'motoPillion' ? Math.ceil(CFG.traffic.moto * 0.38) + 36
      : t === 'moto' ? Math.ceil(CFG.traffic.moto * 0.38) + parkExtra
      : t === 'motoMaxi' ? Math.ceil(CFG.traffic.moto * 0.28)
      : (t === 'motoSport' || t === 'motoCargo') ? Math.ceil(CFG.traffic.moto * 0.22)
      : t === 'bajaj' ? Math.ceil(CFG.traffic.bajaj * 1.00)
      : t === 'bajajOrg' ? Math.ceil(CFG.traffic.bajaj * 0.56)
      : t === 'mikro' ? Math.ceil(CFG.traffic.mikro * 0.82)
      : t === 'angkot' ? Math.ceil(CFG.traffic.mikro * 0.72)
      : Math.ceil((CFG.traffic[t] || 60) * 1.25);
    const loBase = _loBaseFallback(t);
    const lo = loBase ? wrapSharedGeometry(loBase) : null;
    const im = new THREE.InstancedMesh(VGEO[t], vehMat, max);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const ab = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); ab.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('aBrake', ab);
    const av = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); av.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('aVehId', av);
    const aw = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); aw.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('aWheel', aw);
    if (lo) { lo.setAttribute('aBrake', ab); lo.setAttribute('aVehId', av); lo.setAttribute('aWheel', aw); im.userData.geoHi = VGEO[t]; im.userData.geoLo = lo; }
    if (VGEO[`_${t}Far`]) { const far = wrapSharedGeometry(VGEO[`_${t}Far`]); far.setAttribute('aBrake', ab); far.setAttribute('aVehId', av); far.setAttribute('aWheel', aw); im.userData.geoFar = far; }
    im.count = 0; im.frustumCulled = false; im.castShadow = true; im.userData.dyn = true; im.receiveShadow = true; scene.add(im); VMESH[t] = im;
  }
  /* Dedicated dirty-flagged static parked-vehicle buffers (reuses VGEO + vehMat -> 0 new patch() keys,
     zero per-frame matrix recomposition or GPU re-uploads when camera/lots are unchanged!) */
  const PARK_KEYS = ['car', 'hatch', 'suv', 'pickup', 'mpvLux', 'sedan', 'evMicro', 'patwal', 'taxi', 'boxvan', 'ambulance', 'mikro', 'motoParked'];
  const PARK_MESH = {};
  const _parkCounts = {};
  for (let i = 0; i < PARK_KEYS.length; i++) {
    const t = PARK_KEYS[i];
    const pCap = t === 'motoParked' ? parkExtra * 2 : parkExtra;
    const pHi = wrapSharedGeometry(VGEO[t]);
    const loBase = _loBaseFallback(t);
    const pLo = loBase ? wrapSharedGeometry(loBase) : null;
    const pFar = VGEO[`_${t}Far`] ? wrapSharedGeometry(VGEO[`_${t}Far`]) : null;
    const pm = new THREE.InstancedMesh(pHi, vehMat, pCap);
    pm.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(pCap * 3), 3);
    pm.instanceColor.setUsage(THREE.StaticDrawUsage);
    const pAbArr = new Float32Array(pCap);
    pAbArr.fill(-1.0); // ignition off
    const pAb = new THREE.InstancedBufferAttribute(pAbArr, 1); pAb.setUsage(THREE.StaticDrawUsage); pHi.setAttribute('aBrake', pAb);
    const pAv = new THREE.InstancedBufferAttribute(new Float32Array(pCap), 1); pAv.setUsage(THREE.StaticDrawUsage); pHi.setAttribute('aVehId', pAv);
    const pAw = new THREE.InstancedBufferAttribute(new Float32Array(pCap), 1); pAw.setUsage(THREE.StaticDrawUsage); pHi.setAttribute('aWheel', pAw);
    if (pLo) { pLo.setAttribute('aBrake', pAb); pLo.setAttribute('aVehId', pAv); pLo.setAttribute('aWheel', pAw); pm.userData.geoHi = pHi; pm.userData.geoLo = pLo; }
    if (pFar) { pFar.setAttribute('aBrake', pAb); pFar.setAttribute('aVehId', pAv); pFar.setAttribute('aWheel', pAw); pm.userData.geoFar = pFar; }
    pm.count = 0; pm.visible = false; pm.frustumCulled = false; pm.castShadow = true; pm.userData.dyn = true; pm.receiveShadow = true;
    scene.add(pm);
    PARK_MESH[t] = pm;
    _parkCounts[t] = 0;
  }
  const _parkState = {
    dirty: true, uploads: 0, lastLen: -1, lastOjol: -1, lastZoomTier: -1,
    cacheX0: 1e9, cacheX1: -1e9, cacheZ0: 1e9, cacheZ1: -1e9,
    fleetCache: [], // [{ key, idx, fleet }]
  };

  const tjLivery = createTransJakartaLiverySystem(ctx, CFG.traffic.bus, SLAB_CLIP);
  const contLivery = createContainerLiverySystem(ctx, contMax, SLAB_CLIP);
  const fleetCaps = {};
  for (const t of VMESH_KEYS) fleetCaps[t] = VMESH[t].instanceMatrix.count + (PARK_MESH[t] ? PARK_MESH[t].instanceMatrix.count : 0);
  const fleetLivery = createFleetLiverySystem(ctx, fleetCaps, SLAB_CLIP);
  ctx.state.BUS_DWELLS = [];
  /* Fixed-size zero-GC 128-slot regional Gojek/Grab Ride-Hailing Handshake Pool (peds <-> traffic.js / trip-transactions.js) */
  const HAIL_REQS = Array.from({ length: 128 }, (_, idx) => ({
    idx, active: false, state: 'free', pedId: -1, wantKind: 'moto',
    x: 0, y: 0, z: 0, edge: null, edgeS: 0,
    vehUid: -1, vehX: 0, vehY: 0, vehZ: 0, vehYaw: 0,
    dropEdge: null, dropS: 0, dropX: 0, dropY: 0, dropZ: 0,
    timer: 0, rideDur: 12, managedByTripTx: false,
  }));
  const HAIL_STATS = { requests: 0, claimed: 0, motoBoards: 0, carBoards: 0, dropoffs: 0, activeWaiting: 0, activeRiding: 0 };
  ctx.state.HAIL_REQS = HAIL_REQS;
  ctx.state.HAIL_STATS = HAIL_STATS;

  const VEH = [];
  let _vehUid = 0;
  const DRIVE_ALL = EDGES.filter(e => !e.bus), BUS_ALL = EDGES.filter(e => e.bus);
  const DRIVE_E = DRIVE_ALL.filter(e => e.canLoop); if (!DRIVE_E.length) DRIVE_E.push(...DRIVE_ALL);
  const BUS_E = BUS_ALL.filter(e => e.canLoop); if (!BUS_E.length) BUS_E.push(...BUS_ALL);

  /* Pool ruas per jenis kendaraan & wilayah Jakarta (Pusat / Barat / Selatan) agar SEMUA kawasan terisi merata! */
  const TOLL_E = DRIVE_E.filter(e => e.isToll);
  const NO_TOLL_E = DRIVE_E.filter(e => !e.isToll && e.canLoopNoToll);
  const ALLEY_MOTO_E = NO_TOLL_E.filter(e => e.isAlley);
  const CAR_E = DRIVE_E.filter(e => canUseEdge('car', e));
  const TRUCK_E = DRIVE_E.filter(e => canUseEdge('truck', e));
  const CONT_E = DRIVE_E.filter(e => e.canLoopCont);
  const CONT_FALLBACK = CONT_E.length ? CONT_E : TOLL_E;
  const BOX_E = DRIVE_E.filter(e => canUseEdge('boxvan', e));
  const MIKRO_E = NO_TOLL_E.filter(e => canUseEdge('mikro', e));
  const ARTERY_4W_E = CAR_E.filter(e => e.isArtery);
  const ARTERY_NOTOLL_E = NO_TOLL_E.filter(e => e.isArtery);
  const LOCAL_4W_E = CAR_E.filter(e => !e.isArtery && !e.isToll);
  const LOCAL_NT_E = NO_TOLL_E.filter(e => !e.isArtery && !e.isAlley);
  const ENTRY_4W_E = CAR_E.filter(e => e.isEntry);
  const TOLL_ENTRY_E = TOLL_E.filter(e => e.isEntry);
  const ARTERY_ENTRY_E = ARTERY_4W_E.filter(e => e.isEntry && !e.isToll);
  const ENTRY_TRUCK_E = TRUCK_E.filter(e => e.isEntry);
  const ENTRY_CONT_E = CONT_FALLBACK.filter(e => e.isEntry);
  const ENTRY_NOTOLL_E = NO_TOLL_E.filter(e => e.isEntry);
  const BUS_ENTRY_E = BUS_E.filter(e => e.isEntry);
  const HOT_4W_E = CAR_E.filter(e => e.hotM >= 2.2);
  const HOT_NOTOLL_E = NO_TOLL_E.filter(e => e.hotM >= 2.2);
  const PM_CORRIDOR_4W_E = CAR_E.filter(e => e.isPmCorridor && !e.isToll);
  const PM_CORRIDOR_NT_E = NO_TOLL_E.filter(e => e.isPmCorridor);
  const HI_4W_E = CAR_E.filter(e => e.zone === 'hi');
  const MONAS_4W_E = CAR_E.filter(e => e.zone === 'monas');
  const TA_NOTOLL_E = NO_TOLL_E.filter(e => e.zone === 'ta');
  const TA_MIKRO_E = MIKRO_E.filter(e => e.zone === 'ta');
  const BUS_MIX_E = [...BUS_E, ...ARTERY_4W_E.filter(e => e.hotM >= 2.2 || e.isToll)];

  /* Regional balanced pools (Jakpus / Jakbar / Jaksel) */
  const REGIONS = ['jakpus', 'jakbar', 'jaksel'];
  const REG_POOLS = {};
  for (const rg of REGIONS) {
    const cArr = CAR_E.filter(e => e.reg === rg);
    const nArr = NO_TOLL_E.filter(e => e.reg === rg);
    const tArr = TRUCK_E.filter(e => e.reg === rg);
    const kArr = CONT_FALLBACK.filter(e => e.reg === rg);
    REG_POOLS[rg] = {
      car: cArr, carW: wsum(cArr),
      nt: nArr, ntW: wsum(nArr),
      truck: tArr, truckW: wsum(tArr),
      cont: kArr, contW: wsum(kArr),
    };
  }

  /* Coarse spatial grid for O(1) camera-ring replenishment (cell = 360 m) */
  const SPAWN_CELL = 360;
  const SPAWN_GRID = new Map();
  for (let i = 0; i < DRIVE_E.length; i++) {
    const e = DRIVE_E[i];
    if (e.pl.L < 14) continue;
    const k = Math.floor(e.midX / SPAWN_CELL) + ',' + Math.floor(e.midZ / SPAWN_CELL);
    let b = SPAWN_GRID.get(k);
    if (!b) { b = []; SPAWN_GRID.set(k, b); }
    b.push(e);
  }

  const W = {
    car: wsum(CAR_E), truck: wsum(TRUCK_E), cont: wsum(CONT_FALLBACK), box: wsum(BOX_E), mikro: wsum(MIKRO_E),
    bus: wsum(BUS_E), busMix: wsum(BUS_MIX_E), busEnt: wsum(BUS_ENTRY_E),
    ent4w: wsum(ENTRY_4W_E), entTrk: wsum(ENTRY_TRUCK_E), entCont: wsum(ENTRY_CONT_E), entNt: wsum(ENTRY_NOTOLL_E),
    toll: wsum(TOLL_E), nt: wsum(NO_TOLL_E), alley: wsum(ALLEY_MOTO_E),
    art4w: wsum(ARTERY_4W_E), artNt: wsum(ARTERY_NOTOLL_E),
    loc4w: wsum(LOCAL_4W_E), locNt: wsum(LOCAL_NT_E),
    hot4w: wsum(HOT_4W_E), hotNt: wsum(HOT_NOTOLL_E),
    pm4w: wsum(PM_CORRIDOR_4W_E), pmNt: wsum(PM_CORRIDOR_NT_E),
    hi: wsum(HI_4W_E), monas: wsum(MONAS_4W_E), ta: wsum(TA_NOTOLL_E), taMikro: wsum(TA_MIKRO_E)
  };
  const pickEdge = (arr, weights) => pickSpawnEdge(arr, weights, R);

  /* Pick a nearby off-screen edge in camera's active ring (110..1050 m around VIEW) so EVERY district is alive! */
  const _ringCands = [];
  function pickCameraRingEdge(type) {
    if (!VIEW.ok) return null;
    const cx = Math.floor(VIEW.cx / SPAWN_CELL), cz = Math.floor(VIEW.cz / SPAWN_CELL);
    _ringCands.length = 0;
    let totW = 0;
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        const bucket = SPAWN_GRID.get((cx + dx) + ',' + (cz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!canUseEdge(type, e)) continue;
          const d = Math.hypot(e.midX - VIEW.cx, e.midZ - VIEW.cz);
          if (d < 85 || d > 1100) continue;
          if (inView(e.midX, e.midZ, 50)) continue;
          _ringCands.push(e);
          totW += e.w;
        }
      }
    }
    if (!_ringCands.length) return null;
    const pf = ctx.populationField;
    const v = pf && pf.ready ? pf.vehicleClassIndex(type) : -1;
    if (v >= 0 && pf.depTotal[v] > 0) {
      /* The visible fleet near the camera is a sample of the logical one: weight each ring edge by the
         departures of its own cell, so a quiet kampung stays quiet and a busy corridor stays busy. */
      const mean = pf.depTotal[v] / Math.max(1, pf.nCells);
      _ringW.length = _ringCands.length;
      let tw = 0;
      for (let i = 0; i < _ringCands.length; i++) {
        const e = _ringCands[i], ci = pf.cellAt(e.midX, e.midZ);
        /* Corridor flow (meso) for what passes through, own departures for what starts here. */
        const k = ci < 0 ? 0.15 : Math.min(3, Math.max(0.15,
          0.65 * pf.cellFlow[ci] / Math.max(1e-6, pf.meanCellFlow || 1) + 0.35 * pf.depRate[ci * 7 + v] / Math.max(1e-6, mean)));
        tw += e.w * k; _ringW[i] = tw;
      }
      const t = R() * tw;
      for (let i = 0; i < _ringW.length; i++) if (_ringW[i] >= t) return _ringCands[i];
      return _ringCands[_ringCands.length - 1];
    }
    return scanSpawnEdges(_ringCands, R() * totW);
  }
  const _ringW = [];

  /* Before the population field is built (first seconds of boot) a vehicle heads for a road-weighted
     edge midpoint: no named zones. Its goal is replaced at the next junction once the field is ready. */
  function _roadGoal(isBus) {
    const e = isBus && BUS_E.length ? pickEdge(BUS_E, W.bus) : pickEdge(CAR_E, W.car);
    return e ? { x: e.midX, z: e.midZ, id: 'road' } : { x: 0, z: 0, id: 'road' };
  }

  /* Origin edge from the population field: the cell is drawn by this hour's departures of `type`,
     the edge inside it by road weight. Walks the 1-cell neighbor ring if the sampled cell is in-view
     so spawns stay PopulationField-driven instead of falling back to hardcoded pools! */
  function pickDemandOriginEdge(type) {
    const pf = ctx.populationField;
    if (!pf || !pf.ready || pf.vehicleClassIndex(type) < 0) return null;
    const ci = pf.sampleOriginCell(type, R());
    if (ci < 0) return null;
    const cx = pf.cellX[ci], cz = pf.cellZ[ci], half = pf.cellSize * 0.5;
    _ringCands.length = 0;
    let totW = 0;
    const scanBox = (x, z, h) => {
      for (let gx = Math.floor((x - h) / SPAWN_CELL); gx <= Math.floor((x + h) / SPAWN_CELL); gx++) {
        for (let gz = Math.floor((z - h) / SPAWN_CELL); gz <= Math.floor((z + h) / SPAWN_CELL); gz++) {
          const bucket = SPAWN_GRID.get(gx + ',' + gz);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const e = bucket[i];
            if (Math.abs(e.midX - x) > h || Math.abs(e.midZ - z) > h || !canUseEdge(type, e)) continue;
            if (VIEW.ok && inView(e.midX, e.midZ, 50)) continue;
            _ringCands.push(e); totW += e.w;
          }
        }
      }
    };
    scanBox(cx, cz, half);
    if (!_ringCands.length && VIEW.ok) scanBox(cx, cz, half * 2.6);
    return _ringCands.length ? scanSpawnEdges(_ringCands, R() * totW) : null;
  }

  const SPRAY_MAX = 420;
  const sprayMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSunCol: U.uSunCol, uAmbCol: U.uAmbCol, uNight: U.uNight, uMapXf: U.uMapXf },
    vertexShader: `varying vec2 vUv; varying vec3 vWPos; varying float vSid;
      void main(){
        vUv = uv; vSid = float(gl_InstanceID);
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `uniform float uTime, uNight; uniform vec3 uSunCol, uAmbCol; uniform vec4 uMapXf;
      varying vec2 vUv; varying vec3 vWPos; varying float vSid;
      void main(){
        vec2 dEdge = min(vWPos.xz - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - vWPos.xz);
        float inS = smoothstep(0.0, 4.0, min(dEdge.x, dEdge.y));
        if (inS < 0.01) discard;
        float u = 1.0 - vUv.x;
        float y = abs(vUv.y - 0.5) * 2.0;
        float twin = (1.0 - smoothstep(0.08, 0.44, abs(y - (0.48 + 0.16 * u)))) + 0.35 * (1.0 - smoothstep(0.0, 0.72, y));
        float puff = 0.65 + 0.35 * sin(u * 14.0 - uTime * 22.0 + vSid * 3.7) * cos(y * 9.0 + vSid);
        float a = twin * smoothstep(0.0, 0.14, u) * pow(max(1.0 - u, 0.0), 1.45) * puff * inS * mix(0.46, 0.30, uNight);
        if (a < 0.01) discard;
        vec3 c = mix(vec3(0.76, 0.82, 0.88) * (0.45 + 0.65 * length(uAmbCol + uSunCol * 0.4)), vec3(0.42, 0.48, 0.58), uNight);
        gl_FragColor = vec4(c, a);
      }`
  });
  const sprayMesh = new THREE.InstancedMesh(beamGeo, sprayMat, SPRAY_MAX);
  sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sprayMesh.frustumCulled = false; sprayMesh.layers.set(1); sprayMesh.count = 0; sprayMesh.visible = false; sprayMesh.renderOrder = 3; scene.add(sprayMesh);
  const RAINCOAT_PAL = ['#00d25b', '#00c853', '#1e88e5', '#f9a825', '#d6ecfa', '#26a69a'];
  const RAINCOAT_COL = RAINCOAT_PAL.map(c => new THREE.Color(c));
  const rainAtSafe = (x, z) => (typeof ctx.rainAtJS === 'function' ? ctx.rainAtJS(x, z) : 0);

  function canMotoSplit(e) {
    return !e.isAlley && !e.isNarrow && ((e.lanes.length >= 2 && e.lw >= 3.0) || e.lw >= 3.6);
  }
  function motoLat(v) {
    if (!canMotoSplit(v.e)) return v.latK * Math.max(0, v.e.lw * 0.24 - 0.12);
    return v.split ? Math.sign(v.latK || 1) * Math.max(0, v.e.lw * 0.5 - 0.14) : v.latK * Math.max(0, v.e.lw * 0.42 - 0.45);
  }
  function _edgeIncome01(e) {
    const pf = ctx.populationField;
    if (!e || !pf || !pf.cellIncome) return e && (e.zone === 'hi' || e.reg === 'jaksel') ? 0.65 : 0.35;
    const ci = pf.cellAt(e.midX, e.midZ);
    return ci >= 0 ? pf.cellIncome[ci] : 0.35;
  }
  function pickCarSub(e) {
    const rSub = R();
    const inc = _edgeIncome01(e);
    if (inc >= 0.48) {
      if (rSub < 0.21) return 'car';
      if (rSub < 0.36) return 'hatch';
      if (rSub < 0.54) return 'suv';
      if (rSub < 0.74) return 'mpvLux';
      if (rSub < 0.87) return 'sedan';
      if (rSub < 0.955) return 'evMicro';
      if (rSub < 0.968) return 'patwal';
      return 'pickup';
    }
    if (rSub < 0.29) return 'car';
    if (rSub < 0.48) return 'hatch';
    if (rSub < 0.64) return 'suv';
    if (rSub < 0.74) return 'mpvLux';
    if (rSub < 0.84) return 'sedan';
    if (rSub < 0.90) return 'evMicro';
    if (rSub < 0.908) return 'patwal';
    return 'pickup';
  }
  function pickBoxvanSub(e) {
    const r = R();
    const nearHosp = e?._gateZone?.kind === 'hospital';
    const ambRate = nearHosp ? 0.14 : 0.025;
    if (r < ambRate) return 'ambulance';
    if (r < 0.64) return 'boxvan';
    return 'vanCommuter';
  }
  function pickTruckSub(e) {
    const r = R();
    const fireRate = (ctx.disaster?.ledger?.impacts?.length || 0) > 0 ? 0.06 : 0.014;
    if (r < fireRate) return 'truckFire';
    if (e && e.isToll) {
      if (r < 0.30) return 'truck';
      if (r < 0.50) return 'truckBak';
      if (r < 0.68) return 'truckTank';
      if (r < 0.84) return 'truckMixer';
      if (r < 0.96) return 'truckDump';
      return 'truckSampah';
    }
    if (r < 0.24) return 'truck';
    if (r < 0.44) return 'truckBak';
    if (r < 0.60) return 'truckMixer';
    if (r < 0.74) return 'truckTank';
    if (r < 0.86) return 'truckDump';
    return 'truckSampah';
  }
  function pickCoachSub(e) {
    const r = R();
    if (e && (e.zone === 'monas' || e.zone === 'hi' || e.cfdClosed)) {
      if (r < 0.50) return 'busDouble';
      if (r < 0.85) return 'busSingle';
      return 'busCoach';
    }
    if (e && e.isToll) {
      if (r < 0.62) return 'busCoach';
      if (r < 0.92) return 'busSingle';
      return 'busDouble';
    }
    if (r < 0.50) return 'busSingle';
    if (r < 0.80) return 'busCoach';
    return 'busDouble';
  }
  function pickMotoSub(e) {
    const r = R();
    const isMarket = e && (e.zone === 'ta' || e.isAlley || !e.isArtery);
    if (isMarket) {
      if (r < 0.24) return 'motoOjol';
      if (r < 0.46) return 'motoPillion';
      if (r < 0.66) return 'moto';
      if (r < 0.77) return 'motoMaxi';
      if (r < 0.84) return 'motoSport';
      return 'motoCargo';
    }
    if (r < 0.26) return 'motoOjol';
    if (r < 0.48) return 'motoPillion';
    if (r < 0.67) return 'moto';
    if (r < 0.82) return 'motoMaxi';
    if (r < 0.92) return 'motoSport';
    return 'motoCargo';
  }
  const _pickCol = arr => arr[Math.floor(R() * arr.length)];
  function pickVehicleAppearance(type, e, s) {
    const palCols = PAL_COL[type];
    let sub = type, baseCol = _pickCol(palCols), colHex = null, trailerCol = null, isOjol = false, busRow = 0, contRow = 0;
    if (type === 'car') {
      sub = pickCarSub(e);
      if (sub === 'mpvLux') baseCol = _pickCol(LUX_COL);
      else if (sub === 'evMicro') baseCol = _pickCol(EV_COL);
      else if (sub === 'patwal') baseCol = PAL_COL.bus[0];
    } else if (type === 'taxi') {
      const ti = Math.floor(R() * palCols.length);
      baseCol = palCols[ti];
      colHex = PAL.taxi[ti];
    } else if (type === 'boxvan') {
      sub = pickBoxvanSub(e);
      if (sub === 'vanCommuter') baseCol = _pickCol(VAN_COL);
      else if (sub === 'ambulance') baseCol = PAL_COL.bus[0];
    } else if (type === 'truck') {
      sub = pickTruckSub(e);
      if (sub === 'truckBak' || sub === 'truckDump') baseCol = _pickCol(TRUCK_CAB_COL);
      else if (sub === 'truckMixer') baseCol = _pickCol(MIXER_COL);
      else if (sub === 'truckTank' || sub === 'truckSampah' || sub === 'truckFire') baseCol = PAL_COL.bus[0];
    } else if (type === 'bus') {
      if (e && e.pl) {
        e.pl.atInto(Math.max(0, Math.min(e.pl.L, s || 0)), _trAt);
        busRow = tjLivery.pickLiveryForPos(_trAt[0], _trAt[1], R);
      }
      baseCol = TJ_FLEET_PALETTE[busRow];
    } else if (type === 'coach') {
      sub = pickCoachSub(e);
      baseCol = sub === 'busDouble' ? _pickCol(BUS_DOUBLE_COL) : sub === 'busCoach' ? _pickCol(BUS_COACH_COL) : _pickCol(BUS_SINGLE_COL);
    } else if (type === 'container') {
      contRow = contLivery.pickContainerLine(R);
      baseCol = _pickCol(TRACTOR_CAB_PALETTE);
      trailerCol = CONTAINER_PALETTE[contRow];
    } else if (type === 'moto') {
      sub = pickMotoSub(e);
      isOjol = sub === 'motoOjol' || (sub === 'motoPillion' && R() < 0.28);
      if (isOjol) {
        const oi = Math.floor(R() * OJOL_COL.length);
        baseCol = OJOL_COL[oi];
        colHex = OJOL[oi];
      } else {
        baseCol = _pickCol(palCols);
      }
    } else if (type === 'bajaj') {
      sub = R() < 0.72 ? 'bajaj' : 'bajajOrg';
    } else if (type === 'mikro') {
      sub = R() < 0.54 ? 'mikro' : 'angkot';
      if (sub === 'angkot') baseCol = _pickCol(ANGKOT_COL);
    }
    const fleetRow = fleetLivery.pickFleetRow(sub, colHex, R);
    if (fleetRow >= 0 && FLEET_BODY_COL[fleetRow] && sub !== 'motoOjol' && sub !== 'taxi') {
      baseCol = FLEET_BODY_COL[fleetRow];
    }
    const rainCol = type === 'moto' ? (isOjol ? OJOL_RAIN_COL : _pickCol(RAINCOAT_COL)) : null;
    return { sub, baseCol, trailerCol, rainCol, isOjol, busRow, contRow, fleetRow };
  }
  /* Deterministic lane mapper (zero R() jitter!) + cached v.nextLane */
  function computeDeterministicLane(uid, type, curLane, prevN, nextE) {
    const nL = nextE.lanes.length;
    if (nL <= 1) return 0;
    if (type === 'container' || type === 'truck' || type === 'coach') return 0;
    const h = (((Math.imul(uid | 0, 2654435761) ^ Math.imul(nextE.i | 0, 2246822519)) >>> 0) % 100);
    if (type === 'boxvan' || type === 'bajaj' || type === 'mikro') return h < 72 ? 0 : Math.min(nL - 1, 1);
    if (prevN <= 1) return h % nL;
    const ratio = curLane / Math.max(1, prevN - 1);
    return Math.max(0, Math.min(nL - 1, Math.round(ratio * (nL - 1))));
  }
  function setNextEdge(v, nextE) {
    v.nx = nextE;
    v.nextLane = nextE ? computeDeterministicLane(v.uid, v.type, v.lane, v.e ? v.e.lanes.length : 1, nextE) : 0;
    return nextE;
  }
  function mapLane(v, nextE) {
    if (!nextE) return 0;
    const nL = nextE.lanes.length;
    if (nL <= 1) return 0;
    if (nextE === v.nx && v.nextLane >= 0 && v.nextLane < nL) return v.nextLane;
    return computeDeterministicLane(v.uid, v.type, v.lane, v.e ? v.e.lanes.length : 1, nextE);
  }

  /* O(k_visible) Spatial Edge Bucketing (512m tiles) + O(1) incremental VEH & edge-occupancy tracking */
  const EDGE_TILE_SZ = 512;
  const EDGE_TILES = [];
  {
    const _etMap = new Map();
    for (let ei = 0; ei < EDGES.length; ei++) {
      const e = EDGES[ei];
      const gx = Math.floor((e.midX - SX0) / EDGE_TILE_SZ);
      const gz = Math.floor((e.midZ - SZ0) / EDGE_TILE_SZ);
      const k = ((gx + 256) << 12) | (gz + 256);
      let tl = _etMap.get(k);
      if (!tl) {
        tl = {
          idx: EDGE_TILES.length,
          cx: SX0 + (gx + 0.5) * EDGE_TILE_SZ,
          cz: SZ0 + (gz + 0.5) * EDGE_TILE_SZ,
          half: EDGE_TILE_SZ * 0.72,
          edges: [], radius: 0,
          occ: [],
        };
        _etMap.set(k, tl);
        EDGE_TILES.push(tl);
      }
      e._tile = tl;
      tl.edges.push(e);
      tl.radius = Math.max(tl.radius, tl.half + e.pl.L * 0.5 + e.r.w);
      e._tileIdx = -1;
      e._vehCnt = 0;
      e._visTick = -1;
    }
  }
  const SPBU_VEH = [];
  const _spbuVehAdd = v => {
    if (v._spbuIdx >= 0) return;
    v._spbuIdx = SPBU_VEH.length;
    SPBU_VEH.push(v);
  };
  const _spbuVehRemove = v => {
    const i = v._spbuIdx;
    if (i == null || i < 0) return;
    const last = SPBU_VEH.length - 1;
    if (i !== last) {
      const m = SPBU_VEH[last];
      SPBU_VEH[i] = m;
      m._spbuIdx = i;
    }
    SPBU_VEH.pop();
    v._spbuIdx = -1;
  };
  const PORTAL_VEH = [];
  const _portalVehAdd = v => {
    if (v._portalIdx >= 0) return;
    v._portalIdx = PORTAL_VEH.length;
    PORTAL_VEH.push(v);
  };
  const _portalVehRemove = v => {
    const i = v._portalIdx;
    if (i == null || i < 0) return;
    const last = PORTAL_VEH.length - 1;
    if (i !== last) {
      const m = PORTAL_VEH[last];
      PORTAL_VEH[i] = m;
      m._portalIdx = i;
    }
    PORTAL_VEH.pop();
    v._portalIdx = -1;
  };
  const _tileAddOcc = e => {
    const tl = e._tile;
    if (!tl || e._tileIdx >= 0) return;
    e._tileIdx = tl.occ.length;
    tl.occ.push(e);
  };
  const _tileRemOcc = e => {
    const tl = e._tile;
    const i = e._tileIdx;
    if (!tl || i < 0) return;
    const last = tl.occ.length - 1;
    if (i !== last) {
      const m = tl.occ[last];
      tl.occ[i] = m;
      m._tileIdx = i;
    }
    tl.occ.pop();
    e._tileIdx = -1;
  };
  const _edgeAttach = (e, li, v) => {
    _insertSorted(e.veh[li], v);
    if (++e._vehCnt === 1) _tileAddOcc(e);
  };
  const _edgeDetach = (e, li, v) => {
    const arr = e.veh[li];
    const idx = arr.indexOf(v);
    if (idx < 0) return false;
    /* Preserve strict sorted `s` order on lane arrays (swap-pop corrupted offscreen leader order!) */
    arr.splice(idx, 1);
    if (--e._vehCnt <= 0) { e._vehCnt = 0; _tileRemOcc(e); }
    return true;
  };
  // A wreck keeps its actor ID and render asset, but its previous lane/queue no
  // longer owns the pose or traffic occupancy. Called after disaster scans.
  const _wreckCallbacks = [];
  const _notifyVehicleRemovedOrWrecked = (v, reason) => {
    for (let i = 0; i < _wreckCallbacks.length; i++) {
      try { _wreckCallbacks[i](v, reason); } catch (_) {}
    }
  };
  const detachBody = v => {
    if (v._wreck) _notifyVehicleRemovedOrWrecked(v, 'wreck');
    if (v.portal) {
      _portalVehRemove(v);
      v.portal = null;
      v._bodyDetached = true;
    } else if (v.spbu) {
      const { ln } = v.spbu;
      const i = ln.queue.indexOf(v);
      if (i < 0) return;
      ln.queue.splice(i, 1);
      if (ln.fuelingVeh === v) ln.fuelingVeh = null;
      _spbuVehRemove(v);
      v._bodyDetached = true;
    } else v._bodyDetached = _edgeDetach(v.e, v.lane, v);
  };
  function restoreBody(v) {
    if (!v._bodyDetached) return;
    v._bodyDetached = false;
    if (v.portal) {
      _portalVehRemove(v);
      v.portal = null;
      v.lat = v.laneSlide = 0;
    } else if (v.spbu) {
      // The petrol queue may have continued while the vehicle was disabled.
      // Rejoin the approach instead of inserting into an occupied pump lane.
      v.spbu = null;
      v.lat = v.laneSlide = 0;
    }
    const { e, lane } = v, p = VT[v.type], list = e.veh[lane];
    if (!list) return _vehRemove(v);
    let any = Infinity, pos = v.s;
    for (let i = 0, min = 0; i <= list.length; i++) {
      const next = list[i], max = next ? next.s - VT[next.type].rear - p.front - p.s0 : e.pl.L;
      if (max >= min) {
        const candidate = Math.max(min, Math.min(max, v.s));
        if (Math.abs(candidate - v.s) < any) { any = Math.abs(candidate - v.s); pos = candidate; }
      }
      if (next) min = next.s + VT[next.type].front + p.rear + p.s0;
    }
    if (!Number.isFinite(any)) return _vehRemove(v);
    v.s = pos;
    v.nx = null;
    v.nextLane = 0;
    v._incident = null;
    v._emergency = null;
    v._noExit = true; // mobility Reset will choose a valid exit after all cuts clear.
    _edgeAttach(e, lane, v);
  }
  const _vehByUid = new Map();
  const _vehAdd = v => {
    v._vehIdx = VEH.length;
    v._spbuIdx = -1;
    v._portalIdx = -1;
    v._renF = -2;
    v._resJId = -1;
    v._stopHoldSec = 0;
    VEH.push(v);
    _vehByUid.set(v.uid, v);
    _trHave[v.type] = (_trHave[v.type] || 0) + 1;
  };
  const releaseVehicleLocks = v => {
    if (v._resJId >= 0) {
      junctionController.releaseBoxReservation(v._resJId, v.uid);
      v._resJId = -1;
    }
    if (v._pendingResJId >= 0) {
      junctionController.releaseBoxReservation(v._pendingResJId, v.uid);
      v._pendingResJId = -1;
    }
    junctionController.clearWaitFor(v.uid);
    if (v.hailReq) {
      const req = v.hailReq;
      if (!req.managedByTripTx) {
        if (req.state === 'riding' || req.state === 'dropping') {
          req.state = 'alighted';
          req.active = false;
        } else if (req.vehUid === v.uid && (req.state === 'claimed' || req.state === 'stopped' || req.state === 'boarding')) {
          req.state = 'waiting';
          req.vehUid = -1;
        }
      }
      v.hailReq = null;
      v.carryingPax = false;
    }
    v._routeOverride = null;
    if (v._incident && v._incident.veh === v) {
      v._incident.veh = null;
      v._incident = null;
    }
    if (v._emergency) v._emergency = null;
    if (v.portal) {
      _portalVehRemove(v);
      v.portal = null;
    }
    _notifyVehicleRemovedOrWrecked(v, v._wreck ? 'wreck' : 'release');
  };
  const _vehRemoveAt = idx => {
    if (idx < 0 || idx >= VEH.length) return;
    const v = VEH[idx];
    releaseVehicleLocks(v);
    _vehByUid.delete(v.uid);
    const last = VEH.length - 1;
    if (idx !== last) {
      const m = VEH[last];
      VEH[idx] = m;
      m._vehIdx = idx;
    }
    VEH.pop();
    v._vehIdx = -1;
    if (_trHave[v.type] > 0) _trHave[v.type]--;
  };
  const _vehRemove = v => {
    if (v._vehIdx >= 0 && VEH[v._vehIdx] === v) _vehRemoveAt(v._vehIdx);
    else {
      const idx = VEH.indexOf(v);
      if (idx >= 0) _vehRemoveAt(idx);
    }
  };

  /**
   * Spawn a vehicle emerging physically from a real concealed house carport, building garage,
   * parking lot, terminal, or side-alley portal (ZERO mid-road pop-in!).
   */
  function spawnFromPortal(type, cx, cz, cfdOn = false, { minR = 18, maxR = 460, preferHospital = false, forceSub = null, forceCol = null, forceFleetRow = null } = {}) {
    if (VEH.length >= VEH_CAP || !vehiclePortals.stats.total) return null;
    const portal = vehiclePortals.pickExitPortalNear(cx, cz, type, ctx.state.simT || 0, R, { minR, maxR, cfdOn, preferHospital });
    if (!portal || !canUseEdge(type, portal.edge)) return null;
    const dimP = VEH_OBB_DIM[type] || VEH_OBB_DIM.car;
    const hLP = (dimP.front + dimP.rear) * 0.5;
    if (spatialWorld.bodyCount > 0 && !spatialWorld.isObbClear(portal.throatX, portal.yThroat, portal.throatZ, portal.outX, portal.outZ, hLP, dimP.hw, -1, 0.45)) {
      return null;
    }
    const P = VT[type];
    const app = pickVehicleAppearance(type, portal.edge, portal.edgeS);
    const v = {
      uid: ++_vehUid,
      type,
      sub: forceSub || app.sub,
      e: portal.edge,
      lane: 0,
      s: portal.edgeS,
      v: 1.8,
      v0: P.v0 * rr(0.88, 1.14),
      lat: 0, laneSlide: 0,
      col: forceCol || app.baseCol,
      baseCol: forceCol || app.baseCol,
      trailerCol: app.trailerCol,
      rainCol: app.rainCol,
      isOjol: forceSub ? false : app.isOjol,
      busRow: app.busRow,
      contRow: app.contRow,
      fleetRow: forceFleetRow !== null ? forceFleetRow : app.fleetRow,
      dwellGlow: 0,
      brake: 0.25, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
      pauseT: 0, pauseCd: rr(12, 26), lcCd: rr(1.2, 2.8), yieldT: 0,
      servedE: -1, servedS: -1,
      prevE: null, prevLane: 0, prevL: 0,
      prevE2: null, prevLane2: 0, prevL2: 0,
      nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
      _incident: null, _emergency: null, _routeOverride: null,
      passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
      portal: { p: portal, phase: 'EXIT', s: 0, spd: 1.8, waitT: 0 },
    };
    if (type === 'moto') { v.split = false; v.latK = R() < 0.5 ? -1 : 1; v._baseLat = rr(-0.28, 0.28); v.lat = v._baseLat; }
    vehiclePortals.markUsed(portal, ctx.state.simT || 0, 6.5);
    vehiclePortals.stats.emitted++;
    setNextEdge(v, chooseNext(v));
    _vehAdd(v);
    _portalVehAdd(v);
    return v;
  }

  function spawn(type, preferArtery = false, fastScrub = false, maxCount = Infinity, forceRegion = null) {
    if (maxCount <= 0) return 0;
    const isBus = type === 'bus', noToll = NO_TOLL_TYPES.has(type), cfdOn = CITY_SCHED.cfd > 0.35 && !isBus;

    /* Live runtime: 32% of replenishment spawns emerge naturally from REAL houses/buildings/garages/terminals near camera! */
    if (!forceRegion && ctx.state.simT > 0 && VIEW.ok && type !== 'container' && R() < 0.32) {
      const pv = spawnFromPortal(type, VIEW.cx, VIEW.cz, cfdOn, { minR: 18, maxR: Math.max(460, VIEW.maxD * 0.65) });
      if (pv) return 1;
    }

    let e = null;

    /* 42% of runtime replacement spawns replenish camera's current neighborhood ring (strictly off-frustum)! */
    if (!forceRegion && ctx.state.simT > 0 && !isBus && R() < (fastScrub ? 0.55 : 0.42)) {
      e = pickCameraRingEdge(type);
    }

    if (!e && !forceRegion && !isBus) e = pickDemandOriginEdge(type);

    if (!e) {
      let arr, tot;
      if (forceRegion && REG_POOLS[forceRegion]) {
        const rp = REG_POOLS[forceRegion];
        if (type === 'container' && rp.cont.length) { arr = rp.cont; tot = rp.contW; }
        else if (type === 'truck' && rp.truck.length) { arr = rp.truck; tot = rp.truckW; }
        else if (noToll && rp.nt.length) { arr = rp.nt; tot = rp.ntW; }
        else if (!isBus && rp.car.length) { arr = rp.car; tot = rp.carW; }
      }
      if (!arr) {
        if (isBus) {
          if (BUS_E.length && R() < 0.52) { arr = BUS_E; tot = W.bus; }
          else if (BUS_MIX_E.length) { arr = BUS_MIX_E; tot = W.busMix; }
          else { arr = ARTERY_4W_E; tot = W.art4w; }
        } else if (type === 'coach') {
          if (MONAS_4W_E.length && R() < 0.22) { arr = MONAS_4W_E; tot = W.monas; }
          else if (HI_4W_E.length && R() < 0.28) { arr = HI_4W_E; tot = W.hi; }
          else if (TOLL_E.length && R() < 0.30) { arr = TOLL_E; tot = W.toll; }
          else { arr = ARTERY_4W_E; tot = W.art4w; }
        } else if (type === 'container') {
          if (TOLL_E.length && R() < 0.72) { arr = TOLL_E; tot = W.toll; }
          else { arr = CONT_FALLBACK; tot = W.cont; }
        } else if (type === 'mikro') {
          if (TA_MIKRO_E.length && R() < 0.32) { arr = TA_MIKRO_E; tot = W.taMikro; }
          else { arr = MIKRO_E; tot = W.mikro; }
        } else if (type === 'bajaj') {
          if (TA_NOTOLL_E.length && R() < 0.34) { arr = TA_NOTOLL_E; tot = W.ta; }
          else if (ALLEY_MOTO_E.length && R() < 0.22) { arr = ALLEY_MOTO_E; tot = W.alley; }
          else if (HOT_NOTOLL_E.length && R() < 0.40) { arr = HOT_NOTOLL_E; tot = W.hotNt; }
          else { arr = NO_TOLL_E; tot = W.nt; }
        } else if (type === 'moto') {
          if (CITY_SCHED.rushPM > 0.30 && PM_CORRIDOR_NT_E.length && R() < (fastScrub ? 0.32 : 0.24)) { arr = PM_CORRIDOR_NT_E; tot = W.pmNt; }
          else if (ALLEY_MOTO_E.length && R() < 0.16) { arr = ALLEY_MOTO_E; tot = W.alley; }
          else if (LOCAL_NT_E.length && R() < 0.24) { arr = LOCAL_NT_E; tot = W.locNt; }
          else if (HOT_NOTOLL_E.length && R() < 0.42) { arr = HOT_NOTOLL_E; tot = W.hotNt; }
          else if (preferArtery && ARTERY_NOTOLL_E.length) { arr = ARTERY_NOTOLL_E; tot = W.artNt; }
          else { arr = NO_TOLL_E; tot = W.nt; }
        } else if (type === 'truck') {
          if (TOLL_E.length && R() < 0.54) { arr = TOLL_E; tot = W.toll; }
          else { arr = TRUCK_E; tot = W.truck; }
        } else if (type === 'boxvan') {
          if (TOLL_E.length && R() < 0.34) { arr = TOLL_E; tot = W.toll; }
          else { arr = BOX_E; tot = W.box; }
        } else if (type === 'taxi') {
          if (CITY_SCHED.rushPM > 0.30 && PM_CORRIDOR_4W_E.length && R() < (fastScrub ? 0.28 : 0.22)) { arr = PM_CORRIDOR_4W_E; tot = W.pm4w; }
          else if (HI_4W_E.length && R() < 0.36) { arr = HI_4W_E; tot = W.hi; }
          else if (MONAS_4W_E.length && R() < 0.16) { arr = MONAS_4W_E; tot = W.monas; }
          else if (TOLL_E.length && R() < 0.16) { arr = TOLL_E; tot = W.toll; }
          else if (HOT_4W_E.length && R() < 0.48) { arr = HOT_4W_E; tot = W.hot4w; }
          else { arr = CAR_E; tot = W.car; }
        } else {
          if (CITY_SCHED.rushPM > 0.30 && PM_CORRIDOR_4W_E.length && R() < (fastScrub ? 0.32 : 0.25)) { arr = PM_CORRIDOR_4W_E; tot = W.pm4w; }
          else if (TOLL_E.length && R() < 0.24) { arr = TOLL_E; tot = W.toll; }
          else if (LOCAL_4W_E.length && R() < 0.22) { arr = LOCAL_4W_E; tot = W.loc4w; }
          else if (HOT_4W_E.length && R() < 0.40) { arr = HOT_4W_E; tot = W.hot4w; }
          else if (preferArtery && ARTERY_4W_E.length) { arr = ARTERY_4W_E; tot = W.art4w; }
          else { arr = CAR_E; tot = W.car; }
        }
      }
      if (!arr || !arr.length) return 0;
      const entArr = isBus ? BUS_ENTRY_E : (type === 'container' ? ENTRY_CONT_E : type === 'truck' ? ENTRY_TRUCK_E : (noToll ? ENTRY_NOTOLL_E : ENTRY_4W_E));
      const entW = isBus ? W.busEnt : (type === 'container' ? W.entCont : type === 'truck' ? W.entTrk : (noToll ? W.entNt : W.ent4w));
      const usePortal = !forceRegion && !fastScrub && ctx.state.simT > 0 && entArr.length > 0 && R() < 0.18;
      e = usePortal ? pickEdge(entArr, entW) : pickEdge(arr, tot);
      if (e) e._usePortal = usePortal && !!e.isSlabBorder;
    }
    if (!e || !canUseEdge(type, e)) return 0;
    const usePortal = !!e._usePortal;
    e._usePortal = false;
    if (cfdOn && e.cfdClosed) return 0;

    /* Distribusi Lajur LHT Nyata:
       - Truk/kontainer/bajaj/mikro dominan lajur kiri (lane 0), sesekali lane 1 di tol 3-4 lajur
       - Mobil/taksi/motor mengisi MERATA SELURUH LAJUR (0..N-1), bukan menumpuk di satu lajur saja! */
    let lane = Math.floor(R() * e.lanes.length);
    if (e.lanes.length >= 2) {
      if ((type === 'container' || type === 'truck' || type === 'coach') && R() < 0.88) lane = 0;
      else if ((type === 'boxvan' || type === 'bajaj' || type === 'mikro') && R() < 0.72) lane = 0;
      else if ((type === 'car' || type === 'taxi') && e.isToll && e.lanes.length >= 3 && R() < 0.35) lane = e.lanes.length - 1;
    }
    const P = VT[type];
    if (!usePortal && type === 'container' && e.pl.L < 22) return 0;
    const s0 = usePortal ? -4 : R() * e.pl.L;
    const L = e.veh[lane];
    const minSp = P.front + P.rear + (type === 'moto' ? 1.6 : (type === 'bus' || type === 'coach' || type === 'container') ? 4.5 : 2.4);
    /* Platoon/convoy jam sibuk di koridor macet (terutama saat jam sibuk atau scrub ke jam sibuk!) */
    const rawConvoy = (!usePortal && (e.hotM >= 2.2 || e.isToll || e.choke > 0 || e.isPmCorridor) && (type === 'car' || type === 'taxi' || type === 'moto'))
      ? (type === 'moto'
          ? (e.isPmCorridor && CITY_SCHED.rushPM > 0.30 ? (3 + Math.floor(R() * 4)) : (2 + Math.floor(R() * 4)))
          : ((CITY_SCHED.rush > 0.30 || e.choke > 0.5 || (e.isPmCorridor && CITY_SCHED.rushPM > 0.25)) ? (3 + Math.floor(R() * 3)) : (R() < 0.45 ? 2 : 1)))
      : 1;
    const convoyN = Math.min(rawConvoy, maxCount);
    const palCols = PAL_COL[type];
    let spawned = 0;
    for (let c = 0; c < convoyN; c++) {
      const s = s0 - c * (minSp + rr(0.6, 2.2));
      if (s < (usePortal ? -10 : Math.max(2.0, P.rear * 0.35)) || s > e.pl.L - P.front - 1.0) continue;
      let blocked = false;
      for (let li = 0; li < L.length; li++) {
        const o = L[li], oP = VT[o.type];
        const minGap = (s < o.s) ? (P.front + oP.rear + 1.2) : (oP.front + P.rear + 1.2);
        if (Math.abs(o.s - s) < minGap) { blocked = true; break; }
      }
      if (blocked) continue;
      if (spatialWorld.bodyCount > 0) {
        const dimS = VEH_OBB_DIM[type] || VEH_OBB_DIM.car;
        const sClS = Math.max(0, Math.min(e.pl.L, s));
        plAtExtInto(e.lanes[lane], s, _trAt);
        const shiftS = (dimS.front - dimS.rear) * 0.5;
        const hLS = (dimS.front + dimS.rear) * 0.5;
        if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shiftS, e.yat(sClS), _trAt[1] + _trAt[3] * shiftS, _trAt[2], _trAt[3], hLS, dimS.hw, -1, 0.25)) continue;
      }
      if (!(usePortal && e.isSlabBorder) && ctx.state.simT > 0 && VIEW.ok) {
        e.pl.atInto(s, _trAt);
        if (inStrictFrustum(_trAt[0], _trAt[1], fastScrub ? 45 : 75)) {
          /* Road is visible in camera frustum -> NEVER pop mid-asphalt! Try a real house/building/garage portal instead. */
          if (c === 0 && type !== 'container') {
            const pv = spawnFromPortal(type, _trAt[0], _trAt[1], cfdOn, { minR: 16, maxR: 320 });
            if (pv) return 1;
          }
          continue;
        }
      }
      const { sub, baseCol, trailerCol, rainCol, isOjol, busRow, contRow, fleetRow } = pickVehicleAppearance(type, e, s);
      const v = {
        uid: ++_vehUid,
        type, sub, e, lane, s,
        v: P.v0 * rr(0.55, 0.95),
        v0: P.v0 * rr(0.88, 1.14),
        lat: 0, laneSlide: 0,
        col: baseCol, baseCol, trailerCol, rainCol, isOjol, busRow, contRow, fleetRow, dwellGlow: 0,
        brake: 0, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
        pauseT: 0, pauseCd: rr(10, 26), lcCd: rr(0.6, 2.2), yieldT: 0,
        servedE: -1, servedS: -1,
        prevE: null, prevLane: 0, prevL: 0,
        prevE2: null, prevLane2: 0, prevL2: 0,
        nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
        _incident: null, _emergency: null, _routeOverride: null,
        passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
      };
      if (type === 'moto') {
        v.split = false;
        v.latK = R() < 0.5 ? -1 : 1;
        v._baseLat = rr(-0.28, 0.28);
        v.lat = v._baseLat;
      }
      setNextEdge(v, chooseNext(v));
      _edgeAttach(e, lane, v); _vehAdd(v);
      spawned++;
    }
    return spawned;
  }

  const _cands = [], _candW = [];
  function chooseNext(v) {
    const isBus = v.type === 'bus', cfdOn = CITY_SCHED.cfd > 0.35 && !isBus, noToll = NO_TOLL_TYPES.has(v.type);
    const outs = v.e.out;
    if (!outs.length) {
      const ut = v.e.uTurn;
      return (ut && canUseEdge(v.type, ut)) ? ut : null;
    }
    /* Authoritative route override hook (tripBridge Gojek/GoCar OD routing OR emergency responder dispatch) */
    const ro = v._routeOverride;
    if (ro) {
      if (ro.waypoints && ro.wpIdx < ro.waypoints.length) {
        const wantId = ro.waypoints[ro.wpIdx];
        for (let i = 0; i < outs.length; i++) {
          if (outs[i].i === wantId && canUseEdge(v.type, outs[i])) {
            ro.wpIdx++;
            return outs[i];
          }
        }
      }
      if (ro.targetEdgeId >= 0) {
        for (let i = 0; i < outs.length; i++) {
          if (outs[i].i === ro.targetEdgeId && canUseEdge(v.type, outs[i])) return outs[i];
        }
      }
    }
    const em = v._emergency;
    if (em && em.phase === 'enroute' && em.targetEdgeId >= 0) {
      for (let i = 0; i < outs.length; i++) {
        if (outs[i].i === em.targetEdgeId && canUseEdge(v.type, outs[i])) return outs[i];
      }
    }

    v.e.pl.atInto(Math.max(0, v.e.pl.L - 0.5), _trAt);
    const curEndX = _trAt[0], curEndZ = _trAt[1], tx = _trAt[2], tz = _trAt[3];
    let destX, destZ;
    if (ro && Number.isFinite(ro.destX) && Number.isFinite(ro.destZ)) {
      destX = ro.destX; destZ = ro.destZ;
    } else if (em && em.phase === 'enroute' && Number.isFinite(em.targetX) && Number.isFinite(em.targetZ)) {
      destX = em.targetX; destZ = em.targetZ;
    } else {
      /* Assign or refresh persistent OD destination when spawned or within 120m of target zone */
      const pf = ctx.populationField;
      /* A goal picked before the field existed (no affId) is replaced at the vehicle's next junction. */
      if (!v.dest || Math.hypot(v.dest.x - curEndX, v.dest.z - curEndZ) < 120 || (pf && pf.ready && v.dest.affId === undefined)) {
        const buf = v._destBuf || (v._destBuf = {});
        v.dest = (pf && pf.ready && pf.sampleDestination(v.type, curEndX, curEndZ, _trWCtx.hour ?? CFG.hour, R(), R(), R(), buf))
          || _roadGoal(isBus);
      }
      destX = v.dest.x; destZ = v.dest.z;
    }
    _cands.length = 0; _candW.length = 0;
    let bestTier = -1;
    const opts = _odScoreOpts;
    opts.curEndX = curEndX; opts.curEndZ = curEndZ; opts.curTx = tx; opts.curTz = tz;
    opts.destX = destX; opts.destZ = destZ;
    opts.isBus = isBus; opts.vehType = v.type;

    for (let i = 0; i < outs.length; i++) {
      const o = outs[i];
      if (!canUseEdge(v.type, o)) continue;
      const loopOk = v.type === 'container' ? o.canLoopCont : (noToll ? o.canLoopNoToll : o.canLoop);
      const tier = (cfdOn && !o.cfdClosed ? 4 : 0) + (loopOk ? 2 : 0) + (v.e.isAlley && !o.isAlley ? 1 : 0);
      if (tier < bestTier) continue;
      if (tier > bestTier) { bestTier = tier; _cands.length = 0; _candW.length = 0; }
      o.pl.atInto(Math.min(0.5, o.pl.L), _trAt2);
      const candStartX = _trAt2[0], candStartZ = _trAt2[1];
      const oCap = Math.max(1, (o.pl.L / 7.5) * o.lanes.length);
      opts.candStartX = candStartX; opts.candStartZ = candStartZ;
      opts.candTx = _trAt2[2]; opts.candTz = _trAt2[3];
      opts.candEndX = o.midX * 2 - candStartX; opts.candEndZ = o.midZ * 2 - candStartZ;
      opts.occupancy01 = Math.min(1, (o._vehCnt || 0) / oCap);
      opts.sameRoad = !!(v.e.r.n && o.r.n && v.e.r.n === o.r.n);
      opts.candIsBus = !!o.bus;
      opts.candIsToll = !!o.isToll;
      opts.candIsArtery = !!o.isArtery;
      let w = scoreOdNextEdge(opts);
      if (!noToll && (o.tollGates || o.r.id === 'w320156377' || o.r.id === 'w164124676' || o.r.id === 'w828989547' || o.r.id === 'w745612160' || o.r.id === 'w406822995' || o.r.id === 'w509530221')) w *= 1.65;
      if (ro || (em && em.phase === 'enroute')) w = w * w; // Stronger deterministic heading pull on active OD trips!
      _cands.push(o);
      _candW.push(w);
    }
    if (!_cands.length) {
      const ut = v.e.uTurn;
      return (ut && canUseEdge(v.type, ut)) ? ut : null;
    }
    if (_cands.length === 1) return _cands[0];
    if (ro || (em && em.phase === 'enroute')) {
      let bestIdx = 0;
      for (let i = 1; i < _candW.length; i++) if (_candW[i] > _candW[bestIdx]) bestIdx = i;
      return _cands[bestIdx];
    }
    let sum = 0;
    for (let i = 0; i < _candW.length; i++) sum += _candW[i];
    let pickT = R() * sum;
    for (let i = 0; i < _cands.length; i++) { pickT -= _candW[i]; if (pickT <= 0) return _cands[i]; }
    return _cands[_cands.length - 1];
  }

  const idm = (v, gap, dv, P, v0, wetK = 0) => {
    const tEff = P.T * (1 + wetK * 0.45);
    const bEff = Math.max(0.8, P.b * (1 - wetK * 0.22));
    const ss = P.s0 + Math.max(0, v * tEff + v * dv / (2 * Math.sqrt(P.a * bEff)));
    return P.a * (1 - Math.pow(v / v0, 4) - (ss / Math.max(gap, 0.18)) ** 2);
  };

  /* Capacity-proportional citywide boot spawn across ALL regions (eliminates 51.7% jakpus hoarding!) */
  ctx.state.simT = 0;
  const REG_WEIGHTS = (() => {
    const caps = [];
    let totCap = 0;
    for (let i = 0; i < REGIONS.length; i++) {
      const rg = REGIONS[i];
      const arr = REG_POOLS[rg]?.car || [];
      let laneMeters = 0;
      for (let k = 0; k < arr.length; k++) laneMeters += arr[k].pl.L * arr[k].lanes.length;
      caps.push([rg, laneMeters]);
      totCap += laneMeters;
    }
    if (totCap <= 0) return REGIONS.map(rg => [rg, 1.0 / REGIONS.length]);
    return caps.map(([rg, cap]) => [rg, 1.0 * (cap / totCap)]);
  })();
  for (const t of BOOT_TYPES) {
    const target = Math.ceil((CFG.traffic[t] || 60) * 1.0);
    for (const [rg, frac] of REG_WEIGHTS) {
      const regTarget = Math.ceil(target * frac);
      let regMade = 0, tries = 0;
      while (regMade < regTarget && tries < regTarget * 2.0 && VEH.length < VEH_CAP) {
        tries++;
        const add = spawn(t, false, false, regTarget - regMade, rg);
        regMade += add;
      }
    }
  }

  /* Warm-Start Real Sculpted NPC Vehicles Inside Every Docked SPBU (including lazy Stage-1 West/South SPBUs!) */
  {
    const seedSpbuVeh = (st, ln, sPos, phase, fuelT) => {
      if (VEH.length >= VEH_CAP || !st.dock || !ln._path) return;
      const dock = st.dock;
      const type = ln.isMoto ? 'moto' : (R() < 0.20 ? 'taxi' : 'car');
      const P = VT[type];
      const { sub, baseCol, rainCol, isOjol, fleetRow } = pickVehicleAppearance(type, dock.entryE, dock.entryS);
      const fuelDur = type === 'moto' ? rr(5.5, 9.5) : rr(8.5, 13.5);
      const v = {
        uid: ++_vehUid,
        type, sub, e: dock.exitE, lane: 0, s: dock.exitS,
        v: phase === 'FUEL' ? 0 : 3.2,
        v0: P.v0 * rr(0.90, 1.12),
        lat: 0, laneSlide: 0,
        col: baseCol, baseCol, trailerCol: null, rainCol, isOjol, busRow: 0, contRow: 0, fleetRow, dwellGlow: 0,
        brake: phase === 'FUEL' ? 0.85 : 0.2, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
        pauseT: 0, pauseCd: rr(10, 26), lcCd: rr(0.6, 2.2), yieldT: 0,
        servedE: -1, servedS: -1, fueledCd: 0,
        prevE: null, prevLane: 0, prevL: 0, prevE2: null, prevLane2: 0, prevL2: 0,
        nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
        _incident: null, _emergency: null, _routeOverride: null,
        passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
        spbu: { dock, st, ln, s: sPos, spd: phase === 'FUEL' ? 0 : 3.4, phase, fuelT, fuelDur, waitT: 0 },
      };
      if (type === 'moto') { v.split = R() < 0.62; v.latK = v.split ? (R() < 0.5 ? -1 : 1) : rr(-0.35, 0.35); }
      setNextEdge(v, chooseNext(v));
      ln.queue.push(v);
      if (phase === 'FUEL') ln.fuelingVeh = v;
      _vehAdd(v);
      _spbuVehAdd(v);
    };

    _seedSpbuStation = (st) => {
      if (!st || st._seededSpbu || !st.dock) return;
      st._seededSpbu = true;
      for (let li = 0; li < st.lanes.length; li++) {
        const ln = st.lanes[li];
        const p = ln._path;
        if (!p) continue;
        if (ln.isMoto) {
          seedSpbuVeh(st, ln, p.sPump, 'FUEL', rr(1.0, 5.5));
          seedSpbuVeh(st, ln, Math.max(2.0, p.sPump - 3.6), 'ENTER', 0);
        } else {
          if (li === 0 || R() < 0.78) {
            seedSpbuVeh(st, ln, p.sPump, 'FUEL', rr(1.5, 8.5));
            if (st.busyBias >= 1.25 && p.sPump > 11.5) {
              seedSpbuVeh(st, ln, Math.max(2.5, p.sPump - 7.0), 'ENTER', 0);
            }
          } else {
            seedSpbuVeh(st, ln, Math.max(2.5, p.sPump - 6.0), 'ENTER', 0);
          }
        }
      }
    };

    for (let si = 0; si < SPBU_DOCKED.length; si++) {
      _seedSpbuStation(SPBU_DOCKED[si]);
    }
  }

  const VIEW = { cx: 0, cz: 0, rx: 1, rz: 1, sx: 0, sz: 1, x0: -200, x1: 200, z0: -200, z1: 200, ok: false, persp: false, maxD: 2200, camX: 0, camZ: 0 };
  const _cFrust = new THREE.Frustum(), _cPM = new THREE.Matrix4(), _cSph = new THREE.Sphere(new THREE.Vector3(), 20);
  function updView() {
    const { CAM, PITCH, viewH } = ctx;
    const vh = viewH(CAM.cur.zoom), y = CAM.cur.yaw;
    VIEW.cx = CAM.cur.x; VIEW.cz = CAM.cur.z; VIEW.sx = Math.sin(y); VIEW.sz = Math.cos(y);
    VIEW.rx = vh * Math.max(1, innerWidth) / Math.max(1, innerHeight) * 0.5 + 40;
    VIEW.rz = vh * 0.5 / Math.sin(PITCH) + 60;
    const span = Math.hypot(VIEW.rx, VIEW.rz) + 120;
    VIEW.x0 = VIEW.cx - span; VIEW.x1 = VIEW.cx + span;
    VIEW.z0 = VIEW.cz - span; VIEW.z1 = VIEW.cz + span;
    if (ctx.state.cam === ortho) {
      VIEW.persp = false; VIEW.ok = true;
    } else {
      ctx.state.cam.updateMatrixWorld();
      _cPM.multiplyMatrices(ctx.state.cam.projectionMatrix, ctx.state.cam.matrixWorldInverse);
      _cFrust.setFromProjectionMatrix(_cPM, ctx.state.cam.coordinateSystem, ctx.state.cam.reversedDepth);
      VIEW.camX = ctx.state.cam.position.x; VIEW.camZ = ctx.state.cam.position.z;
      VIEW.maxD = Math.max(Math.hypot(VIEW.rx, VIEW.rz) + 180, Math.min(3800, vh * 2.6 + 680));
      VIEW.x0 = VIEW.cx - VIEW.maxD; VIEW.x1 = VIEW.cx + VIEW.maxD;
      VIEW.z0 = VIEW.cz - VIEW.maxD; VIEW.z1 = VIEW.cz + VIEW.maxD;
      VIEW.persp = true; VIEW.ok = true;
    }
  }
  /* Strict frustum visibility guard for spawn/despawn suppression (eliminates perspective VIEW.maxD horizon blind gap!) */
  const inStrictFrustum = (x, z, pad = 0) => {
    if (!VIEW.ok) return true;
    if (VIEW.persp) {
      _cSph.center.set(x, 8, z); _cSph.radius = 28 + pad;
      return _cFrust.intersectsSphere(_cSph);
    }
    const dx = x - VIEW.cx, dz = z - VIEW.cz, f = dx * VIEW.sx + dz * VIEW.sz, l = dx * VIEW.sz - dz * VIEW.sx;
    return Math.abs(l) < VIEW.rx + pad && f < VIEW.rz + pad + 40 && f > -VIEW.rz - pad - 260;
  };
  const inView = (x, z, pad = 0) => {
    if (!VIEW.ok) return true;
    if (VIEW.persp) {
      /* Measure radial culling from look-at target (VIEW.cx/cz), never persp.position which sits 60-100 km back during dolly-zoom */
      const dx = x - VIEW.cx, dz = z - VIEW.cz, lim = VIEW.maxD + pad;
      if (dx * dx + dz * dz > lim * lim) return false;
      _cSph.center.set(x, 8, z); _cSph.radius = 28 + pad;
      return _cFrust.intersectsSphere(_cSph);
    }
    const dx = x - VIEW.cx, dz = z - VIEW.cz, f = dx * VIEW.sx + dz * VIEW.sz, l = dx * VIEW.sz - dz * VIEW.sx;
    return Math.abs(l) < VIEW.rx + pad && f < VIEW.rz + pad + 40 && f > -VIEW.rz - pad - 260;
  };

  /* ================================================================
     REAL-PHYSICS 3D OBB SPATIAL AWARENESS & CONTACT SOLVER FRAMEWORK
     (Replaces circular 1-cell SG grid: multi-cell rotated OBB SAT + continuous Swept-OBB TTC
      + world-space entry/spawn OBB gate + iterative Gauss-Seidel/XPBD contact solver!)
     ================================================================ */
  function _populateSpatialWorld(visEdges, spbuVehs, wreckVehs) {
    spatialWorld.clear();
    for (let ei = 0; ei < visEdges.length; ei++) {
      const e = visEdges[ei];
      if (!e._hasVeh) continue;
      const priBase = e.isToll ? 3 : e.isArtery ? 2 : 1;
      const eGreenProt = Boolean(e.light && junctionController.getMovementSignal(e.light.junctionId, e.light.armIdx, TURN_STRAIGHT) === 'G');
      const eFlagsBase = (e.bus ? VSP_FLAG_BUS : 0) | (e.isToll ? VSP_FLAG_TOLL : 0) | (e._isLink ? VSP_FLAG_LINK : 0) | (eGreenProt ? VSP_FLAG_GREEN_PROT : 0);
      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        for (let i = 0; i < L.length; i++) {
          const v = L[i];
          if (v._wreck || v.spbu) continue;
          const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
          const sCl = Math.max(0, Math.min(e.pl.L, v.s));
          plAtExtInto(e.lanes[li], v.s, _trAt);
          const vy = e.yat(sCl);
          const tx = _trAt[2], tz = _trAt[3];
          const latTot = (v.lat || 0) + (v.laneSlide || 0) + (v._physLat || 0);
          const vx = _trAt[0] + tz * latTot;
          const vz = _trAt[1] - tx * latTot;
          const shift = (dim.front - dim.rear) * 0.5;
          const hL = (dim.front + dim.rear) * 0.5;
          const cxBody = vx + tx * shift;
          const czBody = vz + tz * shift;
          v._wCx = cxBody; v._wCy = vy; v._wCz = czBody; v._wTx = tx; v._wTz = tz;
          const vSpd = v.v || 0;
          const isStat = Boolean(v._incident || (v._emergency && v._emergency.phase === 'onscene') || (v.type === 'bus' && v.dwell > 0));
          const vFlags = eFlagsBase
            | (v._emergency ? VSP_FLAG_EMERGENCY : 0)
            | (v.lcState?.active ? VSP_FLAG_LANE_CHANGING : 0)
            | (isStat ? VSP_FLAG_STATIC : 0);
          spatialWorld.insertBody(
            cxBody, vy, czBody,
            tx, tz, hL, dim.hw,
            tx * vSpd, tz * vSpd, vSpd, dim.mass,
            v.uid, e.i, li, e._roadIdx, priBase + (v._emergency ? 4 : 0), vFlags, v,
          );
          if (v.type === 'container' || v.type === 'bus') {
            const rDim = REAR_OBB_DIM[v.type];
            let rx, ry, rz, rtx, rtz;
            if (v._hasRearSnap && Number.isFinite(v._sRX) && Number.isFinite(v._sRZ)) {
              rx = v._sRX; ry = v._sRY ?? vy; rz = v._sRZ;
              rtx = Math.cos(v._sRYaw || 0); rtz = -Math.sin(v._sRYaw || 0);
            } else {
              const hitchL = v.type === 'bus' ? 9.8 : 8.35;
              ry = sampleArticulated(v, hitchL, _trAt2);
              rx = _trAt2[0]; rz = _trAt2[1]; rtx = _trAt2[2]; rtz = _trAt2[3];
            }
            spatialWorld.insertBody(
              rx, ry, rz,
              rtx, rtz, rDim.hL, rDim.hw,
              rtx * vSpd, rtz * vSpd, vSpd, rDim.mass,
              v.uid, e.i, li, e._roadIdx, priBase, vFlags | VSP_FLAG_REAR, v,
            );
          }
        }
      }
    }
    if (PORTAL_VEH.length) {
      for (let pi = 0; pi < PORTAL_VEH.length; pi++) {
        const v = PORTAL_VEH[pi];
        if (!v.portal || v._wreck) continue;
        const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
        const u = Math.max(0, Math.min(1, v.portal.s / Math.max(1, v.portal.p.arcLen)));
        const fy = evalPortalPathInto(v.portal.p, u, v.portal.phase === 'ENTER', _trAt);
        const tx = _trAt[2], tz = _trAt[3];
        const shift = (dim.front - dim.rear) * 0.5;
        const hL = (dim.front + dim.rear) * 0.5;
        const spd = v.portal.spd || 0;
        spatialWorld.insertBody(
          _trAt[0] + tx * shift, fy, _trAt[1] + tz * shift,
          tx, tz, hL, dim.hw,
          tx * spd, tz * spd, spd, dim.mass,
          v.uid, -1, -1, -1, 1, 0, null,
        );
      }
    }
    if (spbuVehs && spbuVehs.length) {
      for (let si = 0; si < spbuVehs.length; si++) {
        const v = spbuVehs[si];
        if (!v.spbu || v._wreck) continue;
        const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
        const fy = evalSpbuPathInto(v.spbu.dock, v.spbu.ln, v.spbu.s, _trAt);
        const tx = _trAt[2], tz = _trAt[3];
        const shift = (dim.front - dim.rear) * 0.5;
        const hL = (dim.front + dim.rear) * 0.5;
        const spd = v.spbu.spd || 0;
        spatialWorld.insertBody(
          _trAt[0] + tx * shift, fy, _trAt[1] + tz * shift,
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
        spatialWorld.insertBody(
          w.x + w.ox + tx * shift, w.y, w.z + w.oz + tz * shift,
          tx, tz, hL, dim.hw, 0, 0, 0, 999,
          v.uid, -1, -1, -1, 10, VSP_FLAG_STATIC, null,
        );
      }
    }
  }

  /* Scan ALL vehicles on target edge lane (guaranteed sorted!) for lowest-s physically blocking leader */
  function findNextEdgeLeader(me, nextE, targetLane) {
    const nl = nextE.veh[targetLane];
    if (!nl || !nl.length) return null;
    for (let i = 0; i < nl.length; i++) {
      const o = nl[i];
      if (_sameLaneBlocks(me, o)) return o;
    }
    return null;
  }

  /* Zero-GC multi-edge downstream free-space chain: sums free length across short 2..15m OSM split
     edges (2,862 car edges & 124/448 busway edges!) up to `neededM` so empty lanes NEVER freeze! */
  const _chainVis = new Int32Array(8);
  function measureDownstreamFreeChainInto(out, me, startEdge, startLane, neededM) {
    out.freeM = 0;
    out.blockerUid = -1;
    out.blockerEdge = null;
    if (!startEdge) { out.freeM = 999; return out; }
    let curE = startEdge;
    let curLane = Math.max(0, Math.min(startEdge.lanes.length - 1, startLane));
    let accum = 0;
    let visN = 0;
    _chainVis[visN++] = me.e ? me.e.i : -1;

    for (let hop = 0; hop < 6 && curE; hop++) {
      if (curE._cut) {
        out.freeM = accum;
        out.blockerEdge = curE;
        return out;
      }
      const ld = findNextEdgeLeader(me, curE, curLane);
      if (ld) {
        accum += Math.max(0, ld.s - VT[ld.type].rear);
        out.freeM = accum;
        out.blockerUid = ld.uid;
        out.blockerEdge = curE;
        return out;
      }
      accum += curE.pl.L;
      if (accum >= neededM) {
        out.freeM = accum;
        return out;
      }
      if (curE.atSlab) {
        out.freeM = accum + 48;
        return out;
      }
      if (visN < _chainVis.length) _chainVis[visN++] = curE.i;

      /* Pick best straightest usable continuation edge without allocating */
      let nextE = null;
      const outs = curE.out;
      if (outs && outs.length) {
        curE.pl.atInto(curE.pl.L, _trAt2);
        const cTx = _trAt2[2], cTz = _trAt2[3];
        let bestDot = -2;
        for (let oi = 0; oi < outs.length; oi++) {
          const cand = outs[oi];
          if (!cand || cand._cut || !canUseEdge(me.type, cand)) continue;
          let seen = false;
          for (let vi = 0; vi < visN; vi++) if (_chainVis[vi] === cand.i) { seen = true; break; }
          if (seen) continue;
          cand.pl.atInto(0, _trAt);
          const dot = cTx * _trAt[2] + cTz * _trAt[3];
          if (dot > bestDot) { bestDot = dot; nextE = cand; }
        }
      }
      if (!nextE && curE.uTurn && !curE.uTurn._cut && canUseEdge(me.type, curE.uTurn)) {
        let seen = false;
        for (let vi = 0; vi < visN; vi++) if (_chainVis[vi] === curE.uTurn.i) { seen = true; break; }
        if (!seen) nextE = curE.uTurn;
      }
      if (!nextE) {
        /* Genuine dead-end stub with zero vehicles inside: never freeze upstream on empty dead-end! */
        out.freeM = accum;
        return out;
      }
      curLane = computeDeterministicLane(me.uid, me.type, curLane, curE.lanes.length, nextE);
      curE = nextE;
    }
    out.freeM = accum;
    return out;
  }

  /* Multi-lane entry fallback: when target lane on `nx` is blocked (e.g. curb stop/mogok), inspect
     alternate legal lanes on `nx` and switch cached `me.nextLane` cleanly if an open lane exists! */
  function pickBestDownstreamLaneInto(out, me, nx, neededM) {
    const tgtL = mapLane(me, nx);
    measureDownstreamFreeChainInto(out, me, nx, tgtL, neededM);
    if (out.freeM >= neededM || nx.lanes.length <= 1) return tgtL;
    const maxL = (me.type === 'container' || me.type === 'truck') ? Math.min(1, nx.lanes.length - 1) : (nx.lanes.length - 1);
    let bestL = tgtL;
    for (let altL = 0; altL <= maxL; altL++) {
      if (altL === tgtL) continue;
      measureDownstreamFreeChainInto(_dsAltOut, me, nx, altL, neededM);
      if (_dsAltOut.freeM > out.freeM + 1.5) {
        out.freeM = _dsAltOut.freeM;
        out.blockerUid = _dsAltOut.blockerUid;
        out.blockerEdge = _dsAltOut.blockerEdge;
        bestL = altL;
        if (out.freeM >= neededM) break;
      }
    }
    /* Only switch cached nextLane when an alternate lane is genuinely open (and bounded hysteresis prevents ping-ponging!) */
    if (bestL !== tgtL && out.freeM >= neededM && nx === me.nx && (_trTick - (me._nlTick || -999)) >= 24) {
      me.nextLane = bestL;
      me._nlTick = _trTick;
    }
    return bestL;
  }

  /* Hoisted zero-GC helpers (zero per-tick closure allocations!) */
  function _checkMotoLaneSide(arr, me, checkLat) {
    for (let ai = 0; ai < arr.length; ai++) {
      const o = arr[ai];
      if (o === me) continue;
      if (o.s + VT[o.type].front > me.s - 2.2 && o.s - VT[o.type].rear < me.s + 4.4) {
        if (Math.abs(checkLat - ((o.lat || 0) + (o.laneSlide || 0))) < VT.moto.hw + VT[o.type].hw + 0.28) return false;
      }
    }
    return true;
  }

  function _isEntryLaneFree(v, nx, lIdx, P, hazard) {
    const enterS = Math.min(Math.max(0.05, v.s - v.e.pl.L), Math.max(0.05, nx.pl.L - 0.5));
    if (hazard && (nx._hazard || v.e._hazard || ctx.disaster?.ledger.wrecks.length)) {
      const end = v.e.pl.L, enter = Math.max(0, Math.min(nx.pl.L, v.s - end + P.front));
      plAtExtInto(v.e.lanes[v.lane], end, _trAt);
      nx.lanes[lIdx].atInto(enter, _trAt2);
      if (!hazard.clearPath(_trAt[0], _trAt[1], _trAt2[0], _trAt2[1], 1, v.e.yat(end), nx.yat(enter))) return false;
    }
    const arr = nx.veh[lIdx];
    for (let k = 0; k < arr.length; k++) {
      const o = arr[k];
      if (!_sameLaneBlocks(v, o)) continue;
      if (o.s - VT[o.type].rear < enterS + P.front + 0.65) return false;
    }
    /* World-space 3D OBB entry gate: never enter `nx` if ANY crossing/merging vehicle physically occupies the entry box! */
    if (spatialWorld.bodyCount > 0 && (v.e._vis || nx._vis)) {
      const dim = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
      nx.lanes[lIdx].atInto(enterS, _trAt2);
      const tx = _trAt2[2], tz = _trAt2[3];
      const lat = v.lat || 0;
      const shift = (dim.front - dim.rear) * 0.5;
      const hL = (dim.front + dim.rear) * 0.5;
      const cx = _trAt2[0] + tz * lat + tx * shift;
      const cz = _trAt2[1] - tx * lat + tz * shift;
      const cy = nx.yat(enterS);
      if (!spatialWorld.isObbClear(cx, cy, cz, tx, tz, hL, dim.hw, v.uid, 0.16)) return false;
    }
    return true;
  }

  /* Causal Procedural Jakarta Traffic Event Director (mogok, minor accidents + Patwal/Ambulance/Tow
     siren dispatch, roadwork lane closures, rain puddles, directional rush waves, e-Toll stops) */
  const trafficEvents = createTrafficEventDirector({
    edges: EDGES,
    junctionController,
    junctionTopology,
    seed: 0x4A4B5431,
    enabled: true,
    callbacks: {
      pickBreakdownVehicle(candEdges, rngFn) {
        if (!candEdges.length) return null;
        for (let tries = 0; tries < 24; tries++) {
          const ce = candEdges[Math.floor(rngFn() * candEdges.length)];
          if (!ce || !ce._vehCnt) continue;
          const L0 = ce.veh[0];
          for (let i = 0; i < L0.length; i++) {
            const v = L0[i];
            if (v.spbu || v._wreck || v.hailReq || v._incident || v._emergency) continue;
            if (v.type === 'bus' || v.type === 'moto' || v.type === 'container') continue;
            if (v.v < 0.8 || (v._incCooldownUntil && (ctx.state.simT || 0) < v._incCooldownUntil)) continue;
            if (v.s > 14 && v.s < ce.pl.L - 18) return v;
          }
        }
        return null;
      },
      pickAccidentVehicle(candEdges, rngFn) {
        if (!candEdges.length) return null;
        for (let tries = 0; tries < 28; tries++) {
          const ce = candEdges[Math.floor(rngFn() * candEdges.length)];
          if (!ce || !ce._vehCnt) continue;
          const L0 = ce.veh[0];
          for (let i = 0; i < L0.length; i++) {
            const v = L0[i];
            if (v.spbu || v._wreck || v.hailReq || v._incident || v._emergency) continue;
            if (v.type !== 'car' && v.type !== 'taxi' && v.type !== 'boxvan') continue;
            if (v.s > 16 && v.s < ce.pl.L - 18) return v;
          }
        }
        return null;
      },
      dispatchResponder(inc, sirenRole) {
        const e = inc.edge;
        if (!e || VEH.length >= VEH_CAP) return null;
        const type = sirenRole === 'ambulance' ? 'boxvan' : sirenRole === 'tow' ? 'truck' : 'car';
        const sub = sirenRole === 'ambulance' ? 'ambulance' : sirenRole === 'tow' ? 'truckBak' : 'patwal';
        const baseCol = sub === 'truckBak' ? TRUCK_CAB_COL[0] : PAL_COL.bus[0];
        const fleetRow = sub === 'patwal' ? 10 : sub === 'ambulance' ? 11 : -1;
        /* Prefer emerging from a real nearby hospital/building/garage portal instead of popping mid-road! */
        e.pl.atInto(Math.max(0, Math.min(e.pl.L, inc.s || 0)), _trAt);
        const incX = _trAt[0], incZ = _trAt[1];
        const pv = spawnFromPortal(type, incX, incZ, false, {
          minR: 35, maxR: 520, preferHospital: sirenRole === 'ambulance',
          forceSub: sub, forceCol: baseCol, forceFleetRow: fleetRow,
        });
        if (pv) return pv;
        /* Fallback: upstream edge strictly outside camera frustum + OBB clear */
        let spawnE = e;
        let spawnS = Math.max(2.5, inc.s - 34);
        const startN = NODES.get(e.a);
        if (startN && startN.inn && startN.inn.length) {
          for (let k = 0; k < startN.inn.length; k++) {
            const up = startN.inn[k];
            if (up && !up._cut && !up.bus && up.pl.L >= 18 && up.out.includes(e)) {
              spawnE = up;
              spawnS = Math.max(2.0, up.pl.L * 0.35);
              break;
            }
          }
        }
        spawnE.pl.atInto(spawnS, _trAt);
        if (VIEW.ok && inStrictFrustum(_trAt[0], _trAt[1], 45)) return null;
        const lane = Math.min(spawnE.lanes.length - 1, spawnE.lanes.length > 1 ? 1 : 0);
        const P = VT[type];
        const L = spawnE.veh[lane];
        for (let li = 0; li < L.length; li++) {
          const o = L[li];
          if (Math.abs(o.s - spawnS) < P.front + VT[o.type].rear + 2.5) return null;
        }
        if (spatialWorld.bodyCount > 0) {
          const dimR = VEH_OBB_DIM[type] || VEH_OBB_DIM.car;
          plAtExtInto(spawnE.lanes[lane], spawnS, _trAt);
          const shR = (dimR.front - dimR.rear) * 0.5, hLR = (dimR.front + dimR.rear) * 0.5;
          if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shR, spawnE.yat(spawnS), _trAt[1] + _trAt[3] * shR, _trAt[2], _trAt[3], hLR, dimR.hw, -1, 0.35)) return null;
        }
        const v = {
          uid: ++_vehUid,
          type, sub, e: spawnE, lane, s: spawnS,
          v: P.v0 * 0.95, v0: P.v0 * 1.18,
          lat: 0, laneSlide: 0,
          col: baseCol, baseCol, trailerCol: null, rainCol: null, isOjol: false, busRow: 0, contRow: 0, fleetRow, dwellGlow: 0,
          brake: 0, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
          pauseT: 0, pauseCd: 40, lcCd: 0.4, yieldT: 0,
          servedE: -1, servedS: -1,
          prevE: null, prevLane: 0, prevL: 0,
          prevE2: null, prevLane2: 0, prevL2: 0,
          nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
          _incident: null, _emergency: null, _routeOverride: null,
          passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
        };
        setNextEdge(v, spawnE === e ? chooseNext(v) : e);
        _edgeAttach(spawnE, lane, v);
        _vehAdd(v);
        return v;
      },
      releaseResponder(resp) {
        if (resp && resp.e) setNextEdge(resp, chooseNext(resp));
      },
    },
  });

  /* Clean Integration Bridge API for @transit-integrator (trip-transactions.js, transjakarta-npc-events.js):
     binds Gojek/GoCar OD route overrides & TransJakarta bus passenger/door-interlock without editing traffic.js! */
  const tripBridge = {
    getHailPool: () => HAIL_REQS,
    expandHailPool(size = 128) {
      while (HAIL_REQS.length < size) {
        HAIL_REQS.push({
          idx: HAIL_REQS.length, active: false, state: 'free', pedId: -1, wantKind: 'moto',
          x: 0, y: 0, z: 0, edge: null, edgeS: 0,
          vehUid: -1, vehX: 0, vehY: 0, vehZ: 0, vehYaw: 0,
          dropEdge: null, dropS: 0, dropX: 0, dropY: 0, dropZ: 0,
          timer: 0, rideDur: 12, managedByTripTx: false,
        });
      }
      return HAIL_REQS;
    },
    getVehicleByUid: (uid) => _vehByUid.get(uid) || null,
    getVehiclePose(uid, out = {}) {
      const v = _vehByUid.get(uid);
      if (!v || !v.e) return null;
      if (v._wreck) {
        out.x = v._wreck.x + v._wreck.ox;
        out.y = v._wreck.y;
        out.z = v._wreck.z + v._wreck.oz;
        out.yaw = v._wreck.heading + v._wreck.yaw;
      } else {
        const sCl = Math.max(0, Math.min(v.e.pl.L, v.s));
        plAtExtInto(v.e.lanes[Math.min(v.lane, v.e.lanes.length - 1)], sCl, _trAt);
        const lat = (v.lat || 0) + (v.laneSlide || 0) + (v._physLat || 0);
        out.x = _trAt[0] + _trAt[3] * lat;
        out.z = _trAt[1] - _trAt[2] * lat;
        out.y = v.e.yat(sCl);
        out.yaw = Math.atan2(-_trAt[3], _trAt[2]);
      }
      out.v = v.v;
      out.edge = v.e;
      out.edgeId = v.e.i;
      out.lane = v.lane;
      out.s = v.s;
      out.wrecked = Boolean(v._wreck);
      out.doorOpen = Boolean(v.doorOpen);
      out.dwell = v.dwell || 0;
      return out;
    },
    setVehicleRouteOverride(uid, routeSpec) {
      const v = _vehByUid.get(uid);
      if (!v) return false;
      v._routeOverride = routeSpec ? {
        destX: routeSpec.destX,
        destZ: routeSpec.destZ,
        targetEdgeId: routeSpec.targetEdgeId ?? -1,
        targetS: routeSpec.targetS ?? 0,
        mode: routeSpec.mode || 'dropoff',
        waypoints: Array.isArray(routeSpec.waypoints) ? routeSpec.waypoints : null,
        wpIdx: 0,
        onArrive: typeof routeSpec.onArrive === 'function' ? routeSpec.onArrive : null,
      } : null;
      if (v._routeOverride && v.e) setNextEdge(v, chooseNext(v));
      return true;
    },
    clearVehicleRouteOverride(uid) {
      const v = _vehByUid.get(uid);
      if (!v) return;
      v._routeOverride = null;
    },
    findNearestAvailableDriver(x, z, wantKind = 'moto', maxDistM = 360) {
      let best = null, bestD2 = maxDistM * maxDistM;
      for (let ti = 0; ti < EDGE_TILES.length; ti++) {
        const tl = EDGE_TILES[ti];
        if (!tl.occ.length) continue;
        const tdx = tl.cx - x, tdz = tl.cz - z;
        const lim = tl.radius + maxDistM;
        if (tdx * tdx + tdz * tdz > lim * lim) continue;
        for (let oi = 0; oi < tl.occ.length; oi++) {
          const e = tl.occ[oi];
          if (e.isToll || e.bus || e._cut) continue;
          for (let li = 0; li < e.veh.length; li++) {
            const L = e.veh[li];
            for (let vi = 0; vi < L.length; vi++) {
              const v = L[vi];
              if (v._wreck || v.spbu || v.hailReq || v._incident || v._emergency || v._routeOverride) continue;
              const okKind = wantKind === 'moto'
                ? (v.sub === 'motoOjol')
                : (v.type === 'taxi' || (v.type === 'car' && (v.sub === 'car' || v.sub === 'hatch' || v.sub === 'sedan')));
              if (!okKind) continue;
              const sCl = Math.max(0, Math.min(e.pl.L, v.s));
              e.lanes[li].atInto(sCl, _trAt);
              const dx = _trAt[0] - x, dz = _trAt[1] - z;
              const d2 = dx * dx + dz * dz;
              if (d2 < bestD2) {
                bestD2 = d2;
                best = { veh: v, uid: v.uid, edge: e, lane: li, s: v.s, x: _trAt[0], y: e.yat(sCl), z: _trAt[1], dist: Math.sqrt(d2) };
              }
            }
          }
        }
      }
      return best;
    },
    assignDriverToRequest(vehUid, req, pickupRoute = null) {
      const v = _vehByUid.get(vehUid);
      if (!v || !req || v._wreck || v.hailReq) return false;
      req.state = 'claimed';
      req.vehUid = v.uid;
      req.timer = 0;
      req.managedByTripTx = true;
      v.hailReq = req;
      HAIL_STATS.claimed++;
      if (pickupRoute) this.setVehicleRouteOverride(vehUid, pickupRoute);
      else if (req.edge) {
        this.setVehicleRouteOverride(vehUid, { destX: req.x, destZ: req.z, targetEdgeId: req.edge.i, targetS: req.edgeS, mode: 'pickup' });
      }
      return true;
    },
    getBusByUid: (uid) => {
      const v = _vehByUid.get(uid);
      return (v && v.type === 'bus') ? v : null;
    },
    getBusPassengers(busUid) {
      const b = _vehByUid.get(busUid);
      if (!b || b.type !== 'bus') return null;
      if (!b.passengers) b.passengers = new Set();
      return b.passengers;
    },
    setBusDoorInterlock(busUid, { boardingActive, alightingActive, holdDoors } = {}) {
      const b = _vehByUid.get(busUid);
      if (!b || b.type !== 'bus') return false;
      if (boardingActive !== undefined) b.boardingActive = Math.max(0, boardingActive | 0);
      if (alightingActive !== undefined) b.alightingActive = Math.max(0, alightingActive | 0);
      if (holdDoors !== undefined) b.holdDoors = Boolean(holdDoors);
      return true;
    },
    onVehicleWrecked(fn) {
      if (typeof fn === 'function') _wreckCallbacks.push(fn);
    },
  };

  /* Nonholonomic MOBIL Multi-Lane Change Check:
     - Strictly forbids standstill sideways jumping (`me.v < 1.4 m/s`)
     - Enforces closing-speed TTC braking clearance both ahead and behind
     - Rejects overlapping lane-change reservations in source/target lanes */
  const _kinTelemetry = {
    stationarySlipEvents: 0,
    maxStationaryLatSpeed: 0,
    activeLaneChanges: 0,
    totalLaneChanges: 0,
    emergentOdScale: 1.0,
  };
  function tryLaneChange(me, e, li, curGap, capV, urgent = false) {
    const nL = e.lanes.length;
    if (nL < 2 || me.type === 'bus' || me.v < (urgent ? 0.65 : 1.4) || me.s < (urgent ? 4 : 14) || me.s > e.pl.L - (urgent ? 8 : 22) || me.lcState?.active || Math.abs(me.laneSlide || 0) > (urgent ? 0.45 : 0.12)) return -1;
    const P = VT[me.type];
    const isHeavy = me.type === 'container' || me.type === 'truck';
    const maxLane = (isHeavy && !urgent) ? Math.min(1, nL - 1) : (nL - 1);
    const wantOvertake = urgent || (me.v < capV * 0.70 && curGap < Math.max(13, me.v * 1.25));
    const heavyReturnLeft = !urgent && isHeavy && li > 0 && curGap > 20;
    if (!wantOvertake && !heavyReturnLeft) return -1;

    /* LHT Indonesia: mendahului ke kanan (li + 1), kembali/balancing ke kiri (li - 1) */
    const tryOrder = heavyReturnLeft
      ? [li - 1]
      : (li < maxLane ? (li > 0 ? [li + 1, li - 1] : [li + 1]) : [li - 1]);

    for (let ti = 0; ti < tryOrder.length; ti++) {
      const cand = tryOrder[ti];
      if (cand < 0 || cand > maxLane || cand === li) continue;
      /* Do not merge directly into another lane that has an incident/roadwork at this exact s! */
      trafficEvents.queryLaneObstructionInto(_obsOut, e.i, cand, me.s, me.uid);
      if (_obsOut.found && _obsOut.dist < 24) continue;
      const T = e.veh[cand];
      let fwdGap = e.pl.L - me.s - P.front + 20;
      let fwdV = capV;
      let rearGap = 999;
      let rearV = 0;
      let blocked = false;
      for (let k = 0; k < T.length; k++) {
        const o = T[k], oP = VT[o.type];
        if (o.lcState?.active && Math.abs(o.s - me.s) < 18) { blocked = true; break; }
        if (o.s >= me.s) {
          const g = (o.s - oP.rear) - (me.s + P.front);
          if (g < fwdGap) { fwdGap = g; fwdV = o.v; }
        } else {
          const g = (me.s - P.rear) - (o.s + oP.front);
          if (g < rearGap) { rearGap = g; rearV = o.v; }
        }
      }
      if (blocked) continue;
      /* Physical closing-speed TTC & braking-distance safety margins */
      const closeFwd = Math.max(0, me.v - fwdV);
      const closeRear = Math.max(0, rearV - me.v);
      const minFwd = urgent ? Math.max(3.6, me.v * 0.78 + closeFwd * 0.95) : Math.max(6.2, me.v * 1.15 + closeFwd * 1.35);
      const minRear = urgent ? Math.max(4.0, rearV * 0.85 + closeRear * 1.05) : Math.max(6.5, rearV * 1.20 + closeRear * 1.45);
      if (fwdGap < minFwd || rearGap < minRear) blocked = true;
      if (!blocked && (urgent || heavyReturnLeft || fwdGap > curGap + 12.0 || fwdGap > 34)) {
        return cand;
      }
    }
    return -1;
  }

  /* Hoisted zero-GC helpers for stepTraffic & interpolateTraffic (0 closure allocations per tick!) */
  const _cmpVisCamD2 = (a, b) => (a._camD2 || 0) - (b._camD2 || 0);
  function _deadlockLookup(uid) {
    const v = _vehByUid.get(uid);
    if (!v || !v.e) return null;
    const jInfo = junctionTopology.edgeToJunction.get(v.e.i);
    let hasAlt = false;
    const outs = v.e.out;
    if (outs && outs.length > 1) {
      for (let oi = 0; oi < outs.length; oi++) {
        const o = outs[oi];
        if (o !== v.nx && !o._cut && canUseEdge(v.type, o) && (o._vehCnt || 0) < Math.max(2, o.pl.L / 10)) {
          hasAlt = true;
          break;
        }
      }
    }
    const P = VT[v.type];
    const needed = P.len + P.s0;
    let dsFree = 999;
    if (v.nx) {
      pickBestDownstreamLaneInto(_dsOut, v, v.nx, needed);
      dsFree = _dsOut.freeM;
    }
    _dlInfo.canReroute = hasAlt;
    _dlInfo.junctionId = jInfo ? jInfo.junction.id : -1;
    _dlInfo.resJunctionId = v._resJId >= 0 ? v._resJId : -1;
    _dlInfo.inBox = Boolean(jInfo && (v.s + P.front) >= (jInfo.arm.stopS - 0.35));
    _dlInfo.priority = (v._emergency ? 10 : 0) + (v.e.isToll ? 3 : v.e.isArtery ? 2 : 1);
    _dlInfo.downstreamClear = dsFree >= needed;
    return _dlInfo;
  }

  function _clampFollowersAfterHold(v) {
    const L = v.e?.veh?.[v.lane];
    if (!L || L.length < 2) return;
    const idx = L.indexOf(v);
    if (idx <= 0) return;
    for (let k = idx - 1; k >= 0; k--) {
      const a = L[k];
      if (a._wreck) continue;
      let lead = null;
      for (let j = k + 1; j < L.length; j++) {
        if (_sameLaneBlocks(a, L[j])) { lead = L[j]; break; }
      }
      if (!lead) continue;
      const maxS = lead.s - VT[lead.type].rear - VT[a.type].front - 0.25;
      if (a.s > maxS) {
        a.s = Math.max(0, maxS);
        a.v = Math.min(a.v, 0.15);
        a.brake = 1.0;
      } else {
        break;
      }
    }
  }

  function _collectTrans(edgeList, stepDt, cCfd, simTick) {
    for (let ei = 0; ei < edgeList.length; ei++) {
      const e = edgeList[ei];
      const cfdCheck = cCfd > 0.55 && e.cfdClosed;
      const eLen = e.pl.L;
      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        for (let k = 0; k < L.length; k++) {
          const v = L[k];
          if (v._trF === simTick) continue;
          v._trF = simTick;
          if (v.fueledCd > 0) v.fueledCd = Math.max(0, v.fueledCd - stepDt);
          if (v.s >= eLen || (cfdCheck && v.type !== 'bus')) _transQ.push(v);
        }
      }
    }
  }

  function _drawParkedInto(im, countsObj, vKey, p, w, recordFleet) {
    const idx = countsObj[vKey] || 0;
    if (!im || idx >= im.instanceMatrix.count) return;
    const x = w ? w.x + w.ox : p.x, z = w ? w.z + w.oz : p.z;
    _trQ.setFromAxisAngle(_trY, w ? w.heading + w.yaw : p.yaw || 0);
    if (w) {
      if (w.pitch) _trQ.multiply(_qb.setFromAxisAngle(_zA, w.pitch));
      _trQ.multiply(_qc.setFromAxisAngle(_xA, w.roll));
    }
    _trS.setScalar(1);
    _trM.compose(_trP.set(x, w?.y ?? p.y ?? 0.12, z), _trQ, _trS);
    const soot = w ? Math.min(.62, .1 + w.power * .45) : 0;
    _parkCol.setRGB((p.r ?? .75) * (1 - soot) + .094 * soot,
      (p.g ?? .76) * (1 - soot) + .063 * soot, (p.b ?? .78) * (1 - soot) + .048 * soot);
    im.setMatrixAt(idx, _trM); im.setColorAt(idx, _parkCol);
    im.geometry.attributes.aBrake.array[idx] = -1.0; // ignition off
    im.geometry.attributes.aVehId.array[idx] = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233)) % 1;
    im.geometry.attributes.aWheel.array[idx] = 0;
    if (recordFleet && p.fleet >= 0) {
      if (recordFleet === true) fleetLivery.push(vKey, _trM, p.fleet);
      else recordFleet.push({ key: vKey, idx, fleet: p.fleet });
    }
    countsObj[vKey] = idx + 1;
  }

  const _trCounts = Object.fromEntries(VMESH_KEYS.map(k => [k, 0]));
  const _trM = new THREE.Matrix4(), _trQ = new THREE.Quaternion(), _trY = new THREE.Vector3(0, 1, 0), _trP = new THREE.Vector3(), _trS = new THREE.Vector3();
  const _visEdges = [], _offEdges = [], _transQ = [], _visVehs = [];
  const _rearWreck = { x: 0, y: 0, z: 0, yaw: 0 };
  let _trTick = 0;

  /* Bind citywide power-outage query ONCE (safe receiver binding for ctx.disaster & WorldContext, zero hot-loop alloc!) */
  function _queryCityOutage(x, z) {
    const d = ctx.disaster;
    if (d && typeof d.outageAt === 'function' && d.outageAt(x, z) > 0.25) return true;
    const wc = ctx.worldContext;
    if (wc) {
      if (typeof wc.isOutageAt === 'function' && wc.isOutageAt(x, z)) return true;
      if (typeof wc.outageAt === 'function' && wc.outageAt(x, z) > 0.25) return true;
      const oz = wc.outageZones;
      if (Array.isArray(oz)) {
        for (let i = 0; i < oz.length; i++) {
          const zn = oz[i];
          if (!zn) continue;
          const r = zn.r ?? zn.radius ?? 0;
          if (r <= 0) continue;
          const dx = x - (zn.x ?? zn.cx ?? 0), dz = z - (zn.z ?? zn.cz ?? 0);
          if (dx * dx + dz * dz <= r * r) return true;
        }
      }
    }
    return false;
  }
  junctionController.setOutageQuery(_queryCityOutage);

  /* Hoisted perimeter tollway, arterial & PM rush corridor feeders (keeps stepTraffic lean and spatial bucketing upfront) */
  function _stepPerimeterAndCorridorFeeders(dt, cRush, cRushPM, cLate, cCfd, fastS) {
    const waveSt = trafficEvents.getWaveState();
    const waveBoost = 1.0 + Math.max(waveSt.inboundWave, waveSt.outboundWave) * 0.65;
    ctx.state._tollFeedAcc = (ctx.state._tollFeedAcc || 0) + dt * (0.65 + cRush * 0.85 + (1 - cLate) * 0.45) * waveBoost;
    if ((TOLL_ENTRY_E.length || ARTERY_ENTRY_E.length) && ctx.state._tollFeedAcc >= 0.58 && VEH.length < VEH_CAP - 100) {
      ctx.state._tollFeedAcc = 0;
      for (let ti = 0; ti < TOLL_ENTRY_E.length && VEH.length < VEH_CAP - 100; ti++) {
        const te = TOLL_ENTRY_E[ti];
        if (!te.isSlabBorder && VIEW.ok) {
          te.pl.atInto(0, _trAt);
          if (inStrictFrustum(_trAt[0], _trAt[1], 65)) continue;
        }
        const dirMul = trafficEvents.getEdgeDemandMultiplier(te);
        if (dirMul < 1.0 && R() > dirMul) continue;
        const rPick = R();
        const tType = rPick < 0.48 ? 'car' : rPick < 0.62 ? 'taxi' : rPick < 0.74 ? 'boxvan' : rPick < 0.84 ? 'truck' : rPick < 0.91 ? 'container' : rPick < 0.96 ? 'coach' : 'bus';
        if (!canUseEdge(tType, te)) continue;
        let lane = Math.floor(R() * te.lanes.length);
        if (te.lanes.length >= 2) {
          if ((tType === 'container' || tType === 'truck' || tType === 'coach') && R() < 0.90) lane = 0;
          else if (tType === 'boxvan' && R() < 0.75) lane = 0;
          else if ((tType === 'car' || tType === 'taxi') && R() < 0.55) lane = te.lanes.length - 1;
        }
        const L = te.veh[lane], P = VT[tType];
        const needClr = P.front + 22;
        let clear = true;
        for (let li = 0; li < L.length; li++) { if (L[li].s - VT[L[li].type].rear < needClr) { clear = false; break; } }
        if (!clear) continue;
        if (spatialWorld.bodyCount > 0) {
          const dimT = VEH_OBB_DIM[tType] || VEH_OBB_DIM.car;
          plAtExtInto(te.lanes[lane], -4.5, _trAt);
          const shT = (dimT.front - dimT.rear) * 0.5, hLT = (dimT.front + dimT.rear) * 0.5;
          if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shT, te.yat(0), _trAt[1] + _trAt[3] * shT, _trAt[2], _trAt[3], hLT, dimT.hw, -1, 0.35)) continue;
        }
        const { sub, baseCol, trailerCol, busRow, contRow, fleetRow } = pickVehicleAppearance(tType, te, 0);
        const v = {
          uid: ++_vehUid,
          type: tType, sub, e: te, lane, s: -4.5, v: P.v0 * rr(0.78, 1.08), v0: P.v0 * rr(0.92, 1.16),
          lat: 0, laneSlide: 0, col: baseCol, baseCol, trailerCol, rainCol: null, isOjol: false, busRow, contRow, fleetRow, dwellGlow: 0,
          brake: 0, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
          pauseT: 0, pauseCd: rr(12, 26), lcCd: rr(0.8, 2.4), yieldT: 0,
          servedE: -1, servedS: -1,
          prevE: null, prevLane: 0, prevL: 0, prevE2: null, prevLane2: 0, prevL2: 0,
          nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
          _incident: null, _emergency: null, _routeOverride: null,
          passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
        };
        setNextEdge(v, chooseNext(v));
        _edgeAttach(te, lane, v); _vehAdd(v);
      }
      /* Rotating arterial boundary portal feeder across ALL slab perimeters (auto-scales on map expansion!) */
      if (ARTERY_ENTRY_E.length) {
        const nArtFeed = Math.min(ARTERY_ENTRY_E.length, 6);
        let aPtr = (ctx.state._artFeedPtr || 0) % ARTERY_ENTRY_E.length;
        for (let ai = 0; ai < nArtFeed && VEH.length < VEH_CAP - 100; ai++) {
          const ae = ARTERY_ENTRY_E[aPtr];
          aPtr = (aPtr + 1) % ARTERY_ENTRY_E.length;
          if (!ae.isSlabBorder && VIEW.ok) {
            ae.pl.atInto(0, _trAt);
            if (inStrictFrustum(_trAt[0], _trAt[1], 65)) continue;
          }
          if (cCfd > 0.35 && ae.cfdClosed) continue;
          const dirMul = trafficEvents.getEdgeDemandMultiplier(ae);
          if (R() > Math.min(0.92, 0.36 * dirMul)) continue;
          const rA = R();
          const aType = rA < 0.38 ? 'car' : rA < 0.50 ? 'taxi' : rA < 0.78 ? 'moto' : rA < 0.88 ? 'boxvan' : rA < 0.94 ? 'mikro' : 'truck';
          if (!canUseEdge(aType, ae)) continue;
          const lane = Math.floor(R() * ae.lanes.length);
          const L = ae.veh[lane], P = VT[aType];
          let clear = true;
          for (let li = 0; li < L.length; li++) { if (L[li].s - VT[L[li].type].rear < P.front + 16) { clear = false; break; } }
          if (!clear) continue;
          if (spatialWorld.bodyCount > 0) {
            const dimA = VEH_OBB_DIM[aType] || VEH_OBB_DIM.car;
            plAtExtInto(ae.lanes[lane], -2.5, _trAt);
            const shA = (dimA.front - dimA.rear) * 0.5, hLA = (dimA.front + dimA.rear) * 0.5;
            if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shA, ae.yat(0), _trAt[1] + _trAt[3] * shA, _trAt[2], _trAt[3], hLA, dimA.hw, -1, 0.35)) continue;
          }
          const { sub, baseCol, trailerCol, rainCol, isOjol, busRow, contRow, fleetRow } = pickVehicleAppearance(aType, ae, 0);
          const v = {
            uid: ++_vehUid,
            type: aType, sub, e: ae, lane, s: -2.5, v: P.v0 * rr(0.68, 0.96), v0: P.v0 * rr(0.88, 1.14),
            lat: 0, laneSlide: 0, col: baseCol, baseCol, trailerCol, rainCol, isOjol, busRow, contRow, fleetRow, dwellGlow: 0,
            brake: 0, sc: 1, acc: 0, yaw: null, pit: 0, pv: 0, rol: 0, rv: 0,
            pauseT: 0, pauseCd: rr(12, 26), lcCd: rr(0.8, 2.4), yieldT: 0,
            servedE: -1, servedS: -1,
            prevE: null, prevLane: 0, prevL: 0, prevE2: null, prevLane2: 0, prevL2: 0,
            nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
            _incident: null, _emergency: null, _routeOverride: null,
            passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
          };
          if (aType === 'moto') { v.split = false; v.latK = R() < 0.5 ? -1 : 1; v._baseLat = rr(-0.28, 0.28); v.lat = v._baseLat; }
          setNextEdge(v, chooseNext(v));
          _edgeAttach(ae, lane, v); _vehAdd(v);
        }
        ctx.state._artFeedPtr = aPtr;
      }
    }

    /* Feeder khusus Jam Pulang Kerja 17:00-19:30 di koridor Tomang -> Jl. Tomang Raya -> Jl. Kyai Caringin -> Jl. Balikpapan Raya -> Suryopranoto -> Harmoni! */
    if (cRushPM > 0.35 && PM_CORRIDOR_4W_E.length && VEH.length < VEH_CAP - 120) {
      ctx.state._pmFeedAcc = (ctx.state._pmFeedAcc || 0) + dt * (2.2 + cRushPM * 3.8 + (fastS ? 6.0 : 0));
      let pmBursts = Math.min(fastS ? 14 : 6, Math.floor(ctx.state._pmFeedAcc));
      if (pmBursts > 0) {
        ctx.state._pmFeedAcc -= pmBursts;
        for (let bi = 0; bi < pmBursts && VEH.length < VEH_CAP - 120; bi++) {
          const rT = R();
          const pType = rT < 0.44 ? 'car' : rT < 0.56 ? 'taxi' : 'moto';
          const pe = pType === 'moto' ? pickEdge(PM_CORRIDOR_NT_E, W.pmNt) : pickEdge(PM_CORRIDOR_4W_E, W.pm4w);
          if (!pe || !canUseEdge(pType, pe) || pe.pl.L < 14) continue;
          const lane = Math.floor(R() * pe.lanes.length);
          const L = pe.veh[lane], P = VT[pType];
          const s = rr(3.5, Math.max(4.0, pe.pl.L - 5.0));
          let clear = true;
          for (let li = 0; li < L.length; li++) {
            const o = L[li], oP = VT[o.type];
            const minG = (s < o.s) ? (P.front + oP.rear + 1.4) : (oP.front + P.rear + 1.4);
            if (Math.abs(o.s - s) < minG) { clear = false; break; }
          }
          if (!clear) continue;
          if (spatialWorld.bodyCount > 0) {
            const dimP = VEH_OBB_DIM[pType] || VEH_OBB_DIM.car;
            plAtExtInto(pe.lanes[lane], s, _trAt);
            const shP = (dimP.front - dimP.rear) * 0.5, hLP = (dimP.front + dimP.rear) * 0.5;
            if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shP, pe.yat(s), _trAt[1] + _trAt[3] * shP, _trAt[2], _trAt[3], hLP, dimP.hw, -1, 0.30)) continue;
          }
          if (VIEW.ok) {
            pe.pl.atInto(s, _trAt);
            if (inStrictFrustum(_trAt[0], _trAt[1], 55)) {
              /* Never pop mid-road during PM rush or time scrub: emerge from a nearby real building/garage portal! */
              spawnFromPortal(pType, _trAt[0], _trAt[1], cCfd > 0.35, { minR: 16, maxR: 280 });
              continue;
            }
          }
          const { sub, baseCol, rainCol, isOjol, fleetRow } = pickVehicleAppearance(pType, pe, s);
          const v = {
            uid: ++_vehUid,
            type: pType, sub, e: pe, lane, s,
            v: P.v0 * rr(0.68, 0.94), v0: P.v0 * rr(0.88, 1.12),
            lat: 0, laneSlide: 0, col: baseCol, baseCol, trailerCol: null, rainCol, isOjol, busRow: 0, contRow: 0, fleetRow, dwellGlow: 0,
            brake: 0, acc: 0, pit: 0, pv: 0, rol: 0, rv: 0,
            pauseT: 0, pauseCd: rr(10, 26), lcCd: rr(1.2, 2.8),
            servedE: -1, servedS: -1, fueledCd: 0,
            prevE: null, prevLane: 0, prevL: 0, prevE2: null, prevLane2: 0, prevL2: 0,
            nextLane: 0, _tollTapT: 0, _servedTollKey: -1,
            _incident: null, _emergency: null, _routeOverride: null,
            passengers: null, doorOpen: false, boardingActive: 0, alightingActive: 0, holdDoors: false, _dwellHoldT: 0,
          };
          if (pType === 'moto') { v.split = false; v.latK = R() < 0.5 ? -1 : 1; v._baseLat = rr(-0.28, 0.28); v.lat = v._baseLat; }
          setNextEdge(v, chooseNext(v));
          _edgeAttach(pe, lane, v); _vehAdd(v);
        }
      }
    }
  }

  function stepTraffic(dt) {
    const { CAM, ENV } = ctx;
    const hazard = ctx.disasterMobility;
    if (CITY_SCHED.scrubBurst > 0) CITY_SCHED.scrubBurst = Math.max(0, CITY_SCHED.scrubBurst - dt);
    const cRush = CITY_SCHED.rush, cRushPM = CITY_SCHED.rushPM, cMid = CITY_SCHED.midday, cNight = CITY_SCHED.nightPKL, cLate = CITY_SCHED.lateNight, cCfd = CITY_SCHED.cfd, cJam = CITY_SCHED.jamK;
    const _dmStr = CITY_SCHED.dayMode === 2 ? 'cfd' : CITY_SCHED.dayMode === 1 ? 'friday' : 'work';
    const hf = ctx.disaster?.hazardField;
    const extDis = ctx.worldContext?.disasterSeverity
      ?? (typeof hf?.citySeverity === 'function' ? hf.citySeverity() : hf?.severity)
      ?? (ENV.stormT || 0);
    evaluateWorldContext(ENV.hour, _dmStr, ctx.worldContext?.rainIntensity ?? (ENV.anyRain || 0), cJam, _trWCtx, extDis);
    computeOdDemand(_trWCtx, _trOdDem);

    /* Advance Causal Procedural Jakarta Traffic Event Director (berangkat/pulang waves, mogok, accidents, roadwork, puddles) */
    trafficEvents.step(dt, _trWCtx);
    if (ctx.worldContext) ctx.worldContext.trafficEventStress = trafficEvents.getWaveState().stress;
    /* Wire real emergent OD demand (`demandScale`, `carShareMul`, `motoShareMul`, `transitShareMul`) into fleet targets! */
    const odTotal = THREE.MathUtils.clamp(_trOdDem.demandScale ?? 0.85, 0.22, 1.35);
    const odCar = THREE.MathUtils.clamp(_trOdDem.carShareMul ?? 1.0, 0.85, 1.25);
    const odMoto = THREE.MathUtils.clamp(_trOdDem.motoShareMul ?? 1.0, 0.35, 1.05);
    const odTransit = THREE.MathUtils.clamp(_trOdDem.transitShareMul ?? 0.85, 0.45, 1.20);
    _kinTelemetry.emergentOdScale = +odTotal.toFixed(3);
    _trMaxJerk = 0;
    const carMul   = THREE.MathUtils.clamp((0.55 + cRush * 0.30 + cRushPM * 0.08 - cLate * 0.32 - cCfd * 0.14) * (0.65 + 0.35 * odTotal) * odCar, 0.22, 1.0);
    const taxiMul  = THREE.MathUtils.clamp((0.60 + cRush * 0.28 + cRushPM * 0.08 + cNight * 0.12 - cLate * 0.30 - cCfd * 0.18) * (0.65 + 0.35 * odTotal) * odCar, 0.26, 1.0);
    const boxMul   = THREE.MathUtils.clamp((0.62 + cMid * 0.20 + cRush * 0.12 - cLate * 0.18) * (0.72 + 0.28 * odTotal), 0.36, 1.0);
    const truckMul = THREE.MathUtils.clamp((0.52 + cLate * 0.36 + cNight * 0.24 + cMid * 0.10 - cRush * 0.08) * (0.75 + 0.25 * (1.2 - cRush * 0.4)), 0.42, 1.0);
    const contMul  = THREE.MathUtils.clamp((0.58 + cLate * 0.32 + cNight * 0.24 + cMid * 0.10 - cRush * 0.06) * (0.75 + 0.25 * (1.2 - cRush * 0.4)), 0.50, 1.0);
    const motoMul  = THREE.MathUtils.clamp((0.60 + cRush * 0.30 + cRushPM * 0.10 + cNight * 0.14 - cLate * 0.38 - cCfd * 0.16) * (0.65 + 0.35 * odTotal) * odMoto, 0.24, 1.0);
    const busMul   = THREE.MathUtils.clamp((0.62 + cRush * 0.28 + cRushPM * 0.08 - cLate * 0.36) * (0.68 + 0.32 * odTransit), 0.28, 1.0);

    _bindSemanticFeederAndGateZones();
    const pfD = ctx.populationField;
    if (pfD && pfD.ready && pfD.referencePeak) {
      /* Visible fleet per class follows the logical vehicles on the road relative to the weekday peak of
         that class; spawn cells and destinations come from the same field, so density is local. */
      const ref = pfD.referencePeak;
      const k = t => Math.max(0.08, Math.min(1.25, pfD.inProgress[pfD.vehicleClassIndex(t)] / Math.max(1, ref[pfD.vehicleClassIndex(t)])));
      const busK = pfD.busDemandInProgress > 0 ? THREE.MathUtils.clamp(pfD.busDemandInProgress / 160, 0.35, 1.20) : busMul;
      _trWant.car = Math.round(CFG.traffic.car * k('car'));
      _trWant.taxi = Math.round(CFG.traffic.taxi * k('taxi'));
      _trWant.boxvan = Math.round(CFG.traffic.boxvan * k('boxvan'));
      _trWant.truck = Math.round(CFG.traffic.truck * k('truck'));
      _trWant.container = Math.round(contMax * contMul);
      _trWant.moto = Math.round(CFG.traffic.moto * k('moto'));
      _trWant.bus = Math.round(CFG.traffic.bus * busK);
      _trWant.coach = Math.round(coachMax * busK);
      _trWant.bajaj = Math.round(CFG.traffic.bajaj * k('bajaj'));
      _trWant.mikro = Math.round(CFG.traffic.mikro * k('mikro'));
    } else {
    _trWant.car = Math.round(CFG.traffic.car * carMul);
    _trWant.taxi = Math.round(CFG.traffic.taxi * taxiMul);
    _trWant.boxvan = Math.round(CFG.traffic.boxvan * boxMul);
    _trWant.truck = Math.round(CFG.traffic.truck * truckMul);
    _trWant.container = Math.round(contMax * contMul);
    _trWant.moto = Math.round(CFG.traffic.moto * motoMul);
    _trWant.bus = Math.round(CFG.traffic.bus * busMul);
    _trWant.coach = Math.round(coachMax * busMul);
    _trWant.bajaj = Math.round(CFG.traffic.bajaj * (0.58 + cRush * 0.42 - cLate * 0.35));
    _trWant.mikro = Math.round(CFG.traffic.mikro * (0.58 + cRush * 0.42 - cLate * 0.35));
    }

    /* Keep total fleet target safely within visible _trPool.cap so overview zoom NEVER truncates/blinks vehicles! */
    const wantKeys = VEH_TYPES;
    let sumWant = 0;
    for (let wi = 0; wi < wantKeys.length; wi++) sumWant += (_trWant[wantKeys[wi]] || 0);
    const maxPoolTarget = Math.floor(_trPool.cap * 0.96);
    if (sumWant > maxPoolTarget && sumWant > 0) {
      const scW = maxPoolTarget / sumWant;
      for (let wi = 0; wi < wantKeys.length; wi++) _trWant[wantKeys[wi]] = Math.max(4, Math.floor(_trWant[wantKeys[wi]] * scW));
    }

    const want = _trWant, have = _trHave;
    const simTick = ++_trTick;

    const fastS = CITY_SCHED.scrubBurst > 0;
    const maxAdd = fastS ? 140 : 56;
    for (let ti = 0; ti < VEH_TYPES.length; ti++) {
      const t = VEH_TYPES[ti], need = want[t] - have[t];
      if (need > 0 && VEH.length < VEH_CAP) {
        let budget = Math.min(maxAdd, need), tries = 0;
        while (budget > 0 && tries < maxAdd && VEH.length < VEH_CAP) {
          tries++;
          const added = spawn(t, t !== 'bus' && (cRush > 0.30 || R() < 0.65), fastS, budget);
          budget -= added;
        }
      }
    }

    _stepPerimeterAndCorridorFeeders(dt, cRush, cRushPM, cLate, cCfd, fastS);

    /* Recycle merata lintas seluruh wilayah dengan kursor rotasi bounded O(1) (tidak menguras wilayah pinggir!) */
    let nTrim = 0, maxTrim = fastS ? 110 : 32;
    const lenV = VEH.length;
    const farDistLim = Math.max(4800, VIEW.maxD * 2.2);
    if (lenV > 0 && (fastS || (simTick & 3) === 0)) {
      let idx = ((ctx.state._trimPtr || 0) % lenV);
      let checked = 0;
      const maxCheck = Math.min(lenV, fastS ? 1200 : 256);
      while (checked < maxCheck && nTrim < maxTrim && VEH.length > 0) {
        if (idx >= VEH.length) idx = 0;
        const v = VEH[idx];
        if (v.spbu || v._wreck || v.hailReq || v._incident || v._emergency || v._routeOverride || (v.passengers && v.passengers.size > 0)) {
          idx = (idx + 7) % VEH.length; checked++; continue;
        }
        const overType = have[v.type] > want[v.type] + 6;
        const farRecycle = VIEW.ok && !overType && VEH.length > VEH_CAP * 0.88 && nTrim < 4 && Math.hypot(v.e.midX - VIEW.cx, v.e.midZ - VIEW.cz) > farDistLim && R() < 0.005;
        if (overType || farRecycle) {
          plAtExtInto(v.e.lanes[v.lane], v.s, _trAt);
          if (!inStrictFrustum(_trAt[0], _trAt[1], 80)) {
            _edgeDetach(v.e, v.lane, v);
            _vehRemoveAt(idx);
            nTrim++;
            checked++;
            continue;
          } else if (overType && !v.portal && v.lane === 0 && v.type !== 'container') {
            /* Visible excess vehicle: tag to pull smoothly into the next real garage/driveway portal instead of vanishing! */
            v._wantPark = true;
          }
        }
        idx = (idx + 7) % VEH.length;
        checked++;
      }
      ctx.state._trimPtr = idx;
    }

    /* 0A) ADVANCE AUTHORITATIVE UNIFIED JUNCTION CONTROLLER (yellow + all-red intergreen, adaptive timing, ped priority, preemption & blackout!) */
    junctionController.step(dt, CITY_SCHED.rush);

    /* 0B) DEADLOCK WAIT-FOR CYCLE DETECTION, DYNAMIC REROUTING & BOUNDED PRIORITY DISCHARGE (ZERO TELEPORT / ZERO COLLISION BYPASS!) */
    if ((simTick % 10) === 0) {
      const dl = junctionController.detectAndResolveDeadlocks(_deadlockLookup, 5.5);
      for (let ri = 0; ri < dl.rerouteUids.length; ri++) {
        const rv = _vehByUid.get(dl.rerouteUids[ri]);
        if (!rv || !rv.e || !rv.e.out || rv.e.out.length <= 1) continue;
        let bestAlt = null, bestOcc = 1e9;
        for (let oi = 0; oi < rv.e.out.length; oi++) {
          const cand = rv.e.out[oi];
          if (cand === rv.nx || cand._cut || !canUseEdge(rv.type, cand)) continue;
          const occ = (cand._vehCnt || 0) / Math.max(1, cand.pl.L / 10);
          if (occ < bestOcc) { bestOcc = occ; bestAlt = cand; }
        }
        if (bestAlt) setNextEdge(rv, bestAlt);
      }
    }

    /* 0) SELECT ONLY VIEWPORT-OVERLAPPING SPATIAL EDGE TILES + ROTATING 1/8TH OFFSCREEN SLICE (O(k_visible)!) */
    const offSlice = simTick & 7;
    _visEdges.length = 0;
    _offEdges.length = 0;
    for (let ti = 0; ti < EDGE_TILES.length; ti++) {
      const tl = EDGE_TILES[ti];
      const occ = tl.occ;
      const nOcc = occ.length;
      if (!nOcc) continue;
      if (inView(tl.cx, tl.cz, Math.max(tl.radius, tl.half) + 160)) {
        for (let oi = 0; oi < nOcc; oi++) {
          const e = occ[oi];
          if (inView(e.midX, e.midZ, 160)) {
            e._vis = true;
            e._visTick = simTick;
            _visEdges.push(e);
          } else if (e.pl.L > 80 && inView(e.midX, e.midZ, e.pl.L * 0.5 + 160)) {
            e._vis = true;
            e._visTick = simTick;
            _visEdges.push(e);
          } else if ((tl.idx & 7) === offSlice) {
            e._vis = false;
            _offEdges.push(e);
          }
        }
      } else if ((tl.idx & 7) === offSlice) {
        for (let oi = 0; oi < nOcc; oi++) {
          const e = occ[oi];
          e._vis = false;
          _offEdges.push(e);
        }
      }
    }

    /* 1) SORT ONLY VISIBLE + SLICE OCCUPIED LANE ARRAYS + POPULATE 3D OBB SPATIAL WORLD */
    for (let ei = 0; ei < _visEdges.length; ei++) {
      const e = _visEdges[ei];
      let hasVeh = false;
      for (let li = 0; li < e.veh.length; li++) {
        const laneArr = e.veh[li];
        const len = laneArr.length;
        if (!len) continue;
        hasVeh = true;
        if (len > 1) {
          for (let a = 1; a < len; a++) {
            const cur = laneArr[a], cs = cur.s;
            let b = a - 1;
            while (b >= 0 && laneArr[b].s > cs) { laneArr[b + 1] = laneArr[b]; b--; }
            laneArr[b + 1] = cur;
          }
        }
      }
      e._hasVeh = hasVeh;
      if (!hasVeh) { e._vis = false; continue; }
    }
    _populateSpatialWorld(_visEdges, SPBU_VEH, ctx.disaster?.vehicleWrecks?.traffic);
    for (let ei = 0; ei < _offEdges.length; ei++) {
      const e = _offEdges[ei];
      let hasVeh = false;
      for (let li = 0; li < e.veh.length; li++) {
        const laneArr = e.veh[li];
        const len = laneArr.length;
        if (!len) continue;
        hasVeh = true;
        if (len > 1) {
          for (let a = 1; a < len; a++) {
            const cur = laneArr[a], cs = cur.s;
            let b = a - 1;
            while (b >= 0 && laneArr[b].s > cs) { laneArr[b + 1] = laneArr[b]; b--; }
            laneArr[b + 1] = cur;
          }
        }
      }
      e._hasVeh = hasVeh;
    }

    /* 2) FRONT-TO-BACK NON-CLIPPING IDM + MOBIL LANE CHANGING + REAL CHOKEPOINT MACET PANJANG */
    const wetGlobal = U.uWet.value, hasAnyRain = (ENV.anyRain || 0) > 0.02;
    const simT = ctx.state.simT;
    /* 2-OFF) Camera-Independent Offscreen Tier (real-time substepped at 1.0x speed even at 5 Hz overview!
       ALL traffic invariants stay 100% active: authoritative signals + stop lines, JPL rail gates at 7.6m,
       multi-edge downstream capacity chain, bus dwell interlock, and queue actuation!) */
    const offDt = Math.min(1.6, dt * 8);
    for (let ei = 0; ei < _offEdges.length; ei++) {
      const e = _offEdges[ei];
      if (!e._hasVeh) continue;
      const elapsedOff = e._lastStepT > 0 ? Math.min(1.6, Math.max(dt, simT - e._lastStepT)) : offDt;
      e._lastStepT = simT;
      const nSub = Math.max(1, Math.ceil(elapsedOff / 0.24));
      const subDt = elapsedOff / nSub;
      const cfdBlk = cCfd > 0.35 && e.cfdClosed;
      const macMax = cfdBlk ? 0 : (e.isToll ? 18.0 : e.isArtery ? 13.0 : 9.5);
      const offLight = e.light;
      const offSigSt = offLight ? junctionController.getMovementSignal(offLight.junctionId, offLight.armIdx, TURN_STRAIGHT) : 'G';
      const offStopS = offLight ? (offLight.stopS ?? Math.max(0.5, e.pl.L - 2.6)) : e.pl.L;
      let offQueueN = 0, offMaxWait = 0;
      for (let sub = 0; sub < nSub; sub++) {
        offQueueN = 0; offMaxWait = 0;
        for (let li = 0; li < e.veh.length; li++) {
          const L = e.veh[li];
          for (let i = L.length - 1; i >= 0; i--) {
            const me = L[i];
            if (sub === 0) {
              if (me._stepF === simTick) continue;
              me._stepF = simTick;
            }
            if (me._wreck) continue;
            const P = VT[me.type];

            /* Stalled breakdown / minor accident vehicle stays parked with hazards offscreen too */
            if (me._incident) {
              me.v = Math.max(0, me.v - 4.5 * subDt);
              me.brake = 1.0;
              me._turnSig = 2.0;
              continue;
            }

            /* TransJakarta bus halte dwell & passenger door interlock offscreen */
            if (me.type === 'bus' && (e.stops || me.dwell > 0)) {
              if (me.dwell > 0) {
                me.doorOpen = true;
                const doorBusy = (me.boardingActive > 0 || me.alightingActive > 0 || me.holdDoors) && (me._dwellHoldT || 0) < 14.0;
                if (doorBusy) {
                  me._dwellHoldT = (me._dwellHoldT || 0) + subDt;
                  me.dwell = Math.max(me.dwell - subDt * 0.25, 0.35);
                } else {
                  me.dwell -= subDt;
                }
                me.v = 0;
                if (me.dwell <= 0) { me.dwell = 0; me.doorOpen = false; me._dwellHoldT = 0; me.servedE = e.i; me.servedS = me.stopS; }
                continue;
              } else if (e.stops) {
                for (let si = 0; si < e.stops.length; si++) {
                  const stS = e.stops[si];
                  if ((me.servedE === e.i && me.servedS === stS) || stS < me.s - 0.5) continue;
                  const gStop = stS - (me.s + P.front * 0.5);
                  if (gStop < 26 && gStop > 0) {
                    /* Offscreen stop approach braking so buses actually decelerate & dwell instead of flying past! */
                    me.v = Math.min(me.v, Math.max(0.6, Math.sqrt(Math.max(0, gStop) * 2.4)));
                  }
                  if (gStop < P.s0 + 2.2 && me.v < 2.2) {
                    me.dwell = 5.5 + cRush * 3.5; me.stopS = stS; me.doorOpen = true; me._dwellHoldT = 0; me.v = 0;
                  }
                  break;
                }
              }
            }

            let capOff = Math.min(me.v0, macMax) * (me._emergency ? 1.24 : 1.0);
            let hardMaxS = 1e9;
            if (hazard) {
              const distance = hazard.roadGap(me, P.front, chooseNext);
              hardMaxS = Math.min(hardMaxS, me.s + distance);
              capOff = hazard.shocked(me) ? 0 : Math.min(capOff, Math.sqrt(6 * distance));
            }
            let isRedOrGate = false;

            /* Same-lane leader headway invariant (no artificial 8-vehicle cap!) */
            for (let j = i + 1; j < L.length; j++) {
              const ld = L[j];
              if (!_sameLaneBlocks(me, ld)) continue;
              const lP = VT[ld.type];
              hardMaxS = Math.min(hardMaxS, ld.s - lP.rear - P.front - P.s0);
              if (hardMaxS - me.s < 6.0) capOff = Math.min(capOff, ld.v);
              break;
            }

            /* Authoritative signal stop invariant (never blow red lights offscreen!) */
            if (offLight && offSigSt !== 'G' && offSigSt !== 'g' && !me._emergency) {
              const stopPos = offStopS - P.front;
              if (me.s <= stopPos + 0.6 && (offSigSt === 'r' || (stopPos - me.s) > me.v * 1.15)) {
                hardMaxS = Math.min(hardMaxS, stopPos);
                if (stopPos - me.s < 14.0) capOff = Math.min(capOff, Math.max(0, (stopPos - me.s) * 0.45));
                isRedOrGate = true;
              }
            }

            /* Closed KAI JPL rail crossing invariant offscreen (aligned to physical 7.6m boom gate!) */
            if (e.jpls) {
              for (let ji = 0; ji < e.jpls.length; ji++) {
                const jpl = e.jpls[ji];
                if (jpl.jpl && (jpl.jpl.closed || jpl.jpl.armAng > 0.14)) {
                  const jStop = jpl.s - 7.6 - P.front;
                  if (me.s <= jStop + 0.5) {
                    hardMaxS = Math.min(hardMaxS, jStop);
                    if (jStop - me.s < 14.0) capOff = 0;
                    isRedOrGate = true;
                  }
                }
              }
            }

            /* Downstream spillback capacity guard offscreen (multi-edge chain + multi-lane fallback!) */
            if (me.nx && !e.isToll && (e.pl.L - me.s) < 16 && hardMaxS > e.pl.L) {
              const needM = P.len + P.s0;
              pickBestDownstreamLaneInto(_dsOut, me, me.nx, needM);
              if (_dsOut.freeM < needM && _dsOut.blockerUid >= 0) {
                const rawStopPos = (offLight ? offStopS : (e.pl.L - 1.2)) - P.front;
                if (me.s <= rawStopPos + 0.8) {
                  hardMaxS = Math.min(hardMaxS, Math.max(0, rawStopPos));
                  capOff = Math.min(capOff, Math.max(0, (hardMaxS - me.s) * 0.5));
                  junctionController.reportWaitFor(me.uid, _dsOut.blockerUid, subDt, isRedOrGate);
                }
              }
            }

            /* Keep ride-hail vehicle pose synced offscreen for managed OD trips */
            if (me.hailReq && me.hailReq.state === 'riding') {
              plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
              me.hailReq.vehX = _trAt[0]; me.hailReq.vehZ = _trAt[1]; me.hailReq.vehY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
            }

            me.v += (capOff - me.v) * Math.min(1, subDt * 1.8);
            let nextS = me.s + me.v * subDt;
            if (nextS > hardMaxS) {
              nextS = me.s <= hardMaxS ? hardMaxS : Math.min(me.s, hardMaxS);
              me.v = Math.min(me.v, 0.15);
            }
            me.s = nextS;
            if (offLight && me.v < 1.2 && (e.pl.L - me.s) < 42) {
              offQueueN++;
              me._qWait = (me._qWait || 0) + subDt;
              if (me._qWait > offMaxWait) offMaxWait = me._qWait;
            } else {
              me._qWait = 0;
            }
          }
        }
      }
      if (offLight) junctionController.recordApproachQueue(offLight.junctionId, offLight.armIdx, offQueueN, offMaxWait);
    }
    /* 2-VIS) Full IDM + MOBIL + signals + crosswalks + topology-aware conflict grid strictly on viewport-visible edges */
    for (let ei = 0; ei < _visEdges.length; ei++) {
      const e = _visEdges[ei];
      if (!e._hasVeh) continue;
      e._lastStepT = simT;
      const eVis = true;
      const eDt = Math.min(0.24, dt);
      const isCfdBlock = cCfd > 0.35 && e.cfdClosed;
      const splitAllowed = canMotoSplit(e);
      e._visQ = 0; e._visQW = 0;

      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        /* FRONT-TO-BACK: leader di depan SUDAH update s terbaru -> hard clamp 100% bebas tembus! */
        for (let i = L.length - 1; i >= 0; i--) {
          const me = L[i];
          if (me._stepF === simTick) continue;
          me._stepF = simTick;
          if (me._wreck) continue;
          const P = VT[me.type];
          const hazardGap = hazard ? hazard.roadGap(me, P.front, chooseNext) : Infinity;
          const meSplit = me.split && splitAllowed;
          const isEmerg = Boolean(me._emergency && me._emergency.sirenActive);
          let gap = 1e4, dv = 0;
          let ld = null, ld2 = null;
          let capV = me.v0;

          /* Kecepatan free-flow realistis Jakarta (LANCAR = KENCANG, bukan merayap palsu!) */
          if (e.isToll) {
            if (me.type === 'container' || me.type === 'truck') capV *= (li === 0 ? 1.38 : 1.48);
            else capV *= (e.lanes.length >= 2 && li === e.lanes.length - 1) ? 1.44 : 1.26;
          } else if (e.r.c === 'trunk' || e.r.c === 'primary') {
            capV *= 1.0;
          } else if (e.r.c === 'secondary' || e.r.c === 'tertiary') {
            capV *= 0.82;
          } else if (e.isAlley) {
            capV = Math.min(capV, 5.8);
          } else {
            capV *= 0.64;
          }
          if (isEmerg && me._emergency.phase === 'enroute') capV *= 1.26;

          /* Active breakdown (mogok) / minor collision vehicle: smoothly pull toward shoulder while rolling,
             then hold stationary with 4-way hazard blinkers until cleared by trafficEvents! */
          if (me._incident) {
            const inc = me._incident;
            const maxPullI = me.v > 0.2 ? Math.min(0.85, me.v * 0.28) * eDt : 0;
            const curSI = me.laneSlide || 0;
            me.laneSlide = curSI + THREE.MathUtils.clamp((inc.pullTarget || 0) - curSI, -maxPullI, maxPullI);
            me._holdCurb = true;
            me._turnSig = 2.0;
            me._turnT = 1.5;
            gap = Math.min(gap, 0.05); dv = me.v; capV = 0;
            junctionController.clearWaitFor(me.uid);
          } else if (me._emergency && me._emergency.phase === 'onscene') {
            const maxPullE = me.v > 0.2 ? Math.min(0.85, me.v * 0.28) * eDt : 0;
            const curSE = me.laneSlide || 0;
            me.laneSlide = curSE + THREE.MathUtils.clamp(0.45 - curSE, -maxPullE, maxPullE);
            me._holdCurb = true;
            me._turnSig = 2.0;
            me._turnT = 1.5;
            gap = Math.min(gap, 0.05); dv = me.v; capV = 0;
            junctionController.clearWaitFor(me.uid);
          }

          /* Upstream procedural incident (mogok / minor accident / roadwork) & localized rain puddle detection */
          let urgentMergeForIncident = false;
          if (!me._incident && !isEmerg) {
            trafficEvents.queryLaneObstructionInto(_obsOut, e.i, li, me.s, me.uid);
            if (_obsOut.speedMul < 0.99) capV *= _obsOut.speedMul;
            if (_obsOut.found && _obsOut.dist > -1.0 && _obsOut.dist < 58) {
              const incGap = _obsOut.dist - P.front - 1.2;
              if (_obsOut.kind === INC_ROADWORK && incGap < gap) {
                gap = Math.max(0.08, incGap);
                dv = me.v;
              } else if (incGap < 38) {
                capV = Math.min(capV, Math.max(2.2, incGap * 0.32));
              }
              if (e.lanes.length >= 2) urgentMergeForIncident = true;
            }
            /* Active emergency siren approaching behind -> nonholonomic lateral yield toward curb! */
            const sirenOff = trafficEvents.getSirenYieldOffset(e.i, me.s, me.uid);
            if (sirenOff > 0) {
              if (me.v > 0.25) {
                const maxYS = Math.min(0.95, me.v * 0.30) * eDt;
                const curSY = me.laneSlide || 0;
                me.laneSlide = curSY + THREE.MathUtils.clamp(sirenOff - curSY, -maxYS, maxYS);
              }
              me._holdCurb = true;
              capV = Math.min(capV, 5.5);
            }
          }

          /* 2A. Exact Physical Bumper-to-Bumper Leader Detection in Current Lane (ZERO 12-vehicle cap!) */
          for (let j = i + 1; j < L.length; j++) {
            const o = L[j];
            if (_sameLaneBlocks(me, o)) {
              ld = o;
              break;
            }
            /* Cautious speed differential when a motorbike filters past a wider vehicle beside it */
            if (me.type === 'moto' && o.type !== 'moto' && o.s - me.s < 14) {
              capV = Math.min(capV, o.v + 3.8);
            }
          }
          if (ld) {
            gap = (ld.s - VT[ld.type].rear) - (me.s + P.front);
            dv = me.v - ld.v;
          } else if (me.nx) {
            const tgtLane = mapLane(me, me.nx);
            ld2 = findNextEdgeLeader(me, me.nx, tgtLane);
            if (ld2) {
              gap = (e.pl.L - me.s - P.front) + (ld2.s - VT[ld2.type].rear);
              dv = me.v - ld2.v;
            }
          }

          /* 2A2. Courteous Physical Merge Gap for Waiting SPBU Exiting Vehicles (zero forced timeout collision!) */
          if (li === 0 && e._spbuExits && !isEmerg && !me._incident) {
            for (let di = 0; di < e._spbuExits.length; di++) {
              const dk = e._spbuExits[di];
              if (!dk._exitWaiting) continue;
              const gSpbu = dk.exitS - 4.2 - (me.s + P.front);
              if (gSpbu > 0.5 && gSpbu < 22 && me.v < 9.0 && gSpbu < gap) {
                gap = Math.max(0.15, gSpbu);
                dv = me.v;
              }
            }
          }

          /* 2B. Authoritative Movement-Aware Traffic Signals (protected 'G', permissive 'g', yellow 'y', all-red/red 'r') */
          let atGreenLight = false;
          let isPermissiveTurn = false;
          let heldByRedOrGate = false;
          let redHardMaxS = Infinity;
          let myTurnKind = TURN_STRAIGHT;
          if (me.nx && (e.pl.L - me.s) < 28) {
            e.pl.atInto(Math.max(0, e.pl.L - 1.0), _trAt);
            me.nx.pl.atInto(Math.min(1.5, me.nx.pl.L), _trAt2);
            myTurnKind = classifyTurnKind(_trAt[2], _trAt[3], _trAt2[2], _trAt2[3]);
          }
          if (e.light) {
            const st = junctionController.getMovementSignal(e.light.junctionId, e.light.armIdx, myTurnKind);
            if (st === 'G') {
              atGreenLight = true;
            } else if (st === 'g') {
              atGreenLight = true;
              isPermissiveTurn = true;
            } else if (!isEmerg) {
              const stopLineS = e.light.stopS ?? (e.pl.L - (meSplit ? 1.2 : 2.6));
              const g2 = stopLineS - (me.s + P.front);
              if (g2 > -0.6 && g2 < gap && (st === 'r' || g2 > me.v * 1.15)) {
                gap = Math.max(0.08, g2); dv = me.v;
                heldByRedOrGate = true;
              }
              if (st === 'r' && me.s <= stopLineS - P.front + 0.35) {
                redHardMaxS = Math.min(redHardMaxS, Math.max(0, stopLineS - P.front));
              }
            }
          }

          /* 2C. Zebra Cross Pedestrian Yielding (hard stop clamp + exit-edge crosswalk lookahead + live PED_SPATIAL!) */
          let xwHardMaxS = Infinity;
          if (e.xws && !isCfdBlock) {
            const stopPad = meSplit ? 1.8 : 3.0;
            for (let xi = 0; xi < e.xws.length; xi++) {
              const xwi = e.xws[xi];
              if (xwi.xw.activePeds > 0) {
                const stopS = Math.max(0, xwi.s - stopPad - P.front);
                const gXw = stopS - me.s;
                if (gXw > -0.35 && gXw < gap && gXw < 26) { gap = Math.max(0.08, gXw); dv = me.v; heldByRedOrGate = true; }
                if (me.s <= stopS + 0.35) xwHardMaxS = Math.min(xwHardMaxS, stopS);
              }
            }
          }
          /* Exit-edge crosswalk lookahead so turning vehicles NEVER enter an occupied exit zebra cross! */
          if (me.nx?.xws && !isCfdBlock && (e.pl.L - me.s) < 16) {
            const stopPadNx = meSplit ? 1.8 : 2.8;
            for (let xi = 0; xi < me.nx.xws.length; xi++) {
              const xwi = me.nx.xws[xi];
              if (xwi.xw.activePeds > 0 && xwi.s < 9.0) {
                const stopS = Math.max(0, e.pl.L + xwi.s - stopPadNx - P.front);
                const gXw = stopS - me.s;
                if (gXw > -0.35 && gXw < gap && gXw < 22) { gap = Math.max(0.08, gXw); dv = me.v; heldByRedOrGate = true; }
                if (me.s <= stopS + 0.35) xwHardMaxS = Math.min(xwHardMaxS, stopS);
              }
            }
          }
          /* 2C-LIVE. Real-Time Live Pedestrian Swept-OBB Yielding (crosswalks, shared alleys, pickup curbs — ignores safe raised sidewalks!) */
          if (eVis && ctx.PED_SPATIAL && ctx.PED_SPATIAL.count > 0 && !e.isToll && !isCfdBlock) {
            const dimP2 = VEH_OBB_DIM[me.type] || VEH_OBB_DIM.car;
            const fwdReach = Math.min(16.0, Math.max(4.0, me.v * 1.45 + 2.8));
            const pedHalfW = dimP2.hw + (e.isAlley ? 0.24 : 0.16);
            const pedHit = ctx.PED_SPATIAL.queryCorridor(me._wCx, me._wCy, me._wCz, me._wTx, me._wTz, P.front - 0.25, P.front + fwdReach, pedHalfW, _pedCorridorOut, true);
            if (pedHit.hit) {
              const gPed = pedHit.minFwd - P.front - 0.75;
              if (gPed < gap) { gap = Math.max(0.04, gPed); dv = me.v; heldByRedOrGate = true; }
              if (gPed <= 2.4) {
                xwHardMaxS = Math.min(xwHardMaxS, me.s + Math.max(0, gPed));
                _pedYieldStops++;
              }
              if (e.isAlley) capV = Math.min(capV, 3.6);
            }
          }

          /* 2C2. KAI JPL Level Crossing Gate Yielding (Berhenti Rapi di Belakang Palang Pintu KAI!) */
          if (e.jpls && !isCfdBlock) {
            const jplStopPad = meSplit ? 6.8 : 7.6;
            for (let ji = 0; ji < e.jpls.length; ji++) {
              const jpi = e.jpls[ji];
              if (jpi.jpl.closed || jpi.jpl.armAng > 0.14) {
                const gJpl = jpi.s - jplStopPad - (me.s + P.front);
                if (gJpl > -0.5 && gJpl < gap && gJpl < 44) {
                  gap = Math.max(0.06, gJpl); dv = me.v;
                  heldByRedOrGate = true;
                }
              }
            }
          }

          /* 2C3. Gojek / Grab Curbside Ride-Hailing, Pull-Over Stop, Boarding & Drop-Off */
          if (!me.hailReq && !me.spbu && !me._incident && !me._emergency && !e.isToll && !e.bus && li === 0 && !isCfdBlock) {
            const canMoto = me.sub === 'motoOjol';
            const canCar = me.type === 'taxi' || (me.type === 'car' && (me.sub === 'car' || me.sub === 'hatch' || me.sub === 'sedan'));
            if (canMoto || canCar) {
              for (let hi = 0; hi < HAIL_REQS.length; hi++) {
                const req = HAIL_REQS[hi];
                if (!req.active || req.state !== 'waiting' || req.managedByTripTx || req.edge !== e) continue;
                if (req.wantKind === 'moto' ? !canMoto : !canCar) continue;
                const dS = req.edgeS - me.s;
                if (dS >= 3.2 && dS <= 72) {
                  req.state = 'claimed';
                  req.vehUid = me.uid;
                  req.timer = 0;
                  me.hailReq = req;
                  HAIL_STATS.claimed++;
                  break;
                }
              }
            }
          }
          if (me.hailReq) {
            const req = me.hailReq;
            if (!req.active || req.state === 'done' || req.state === 'free') {
              me.hailReq = null;
              me.carryingPax = false;
            } else if (req.state === 'claimed') {
              if (e !== req.edge) {
                if (!req.managedByTripTx) {
                  req.state = 'waiting';
                  req.vehUid = -1;
                  me.hailReq = null;
                }
              } else {
                const gHail = req.edgeS - (me.s + P.front);
                /* Nonholonomic curb pull-over: lateral rate bounded strictly by forward velocity (zero standstill crabbing!) */
                const maxPull = me.v > 0.2 ? Math.min(0.95, me.v * 0.28) * eDt : 0;
                const curS = me.laneSlide || 0;
                me.laneSlide = curS + THREE.MathUtils.clamp(0.72 - curS, -maxPull, maxPull);
                me._holdCurb = true;
                if (gHail > -1.4 && gHail < gap) { gap = Math.max(0.04, gHail); dv = me.v; }
                req.timer += eDt;
                if ((gHail <= 2.6 && me.v < 0.85) || gHail <= 0.35) {
                  me.v = 0; me.brake = 1.0;
                  req.state = 'stopped';
                  req.timer = 0;
                  plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
                  const curLat = (me.lat || 0) + (me.laneSlide || 0);
                  req.vehX = _trAt[0] + _trAt[3] * curLat;
                  req.vehZ = _trAt[1] - _trAt[2] * curLat;
                  req.vehY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
                  req.vehYaw = Math.atan2(-_trAt[3], _trAt[2]);
                } else if (!req.managedByTripTx && req.timer > 14.0) {
                  req.state = 'waiting'; req.vehUid = -1; me.hailReq = null; me._holdCurb = false;
                }
              }
            } else if (req.state === 'stopped' || req.state === 'boarding') {
              /* Hold exact parked lateral position while stopped (ZERO jitter, ZERO sideways pop!) */
              gap = Math.min(gap, 0.03); dv = me.v; me.v = 0; me.brake = 1.0; me._holdCurb = true;
              plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
              const curLat = (me.lat || 0) + (me.laneSlide || 0);
              req.vehX = _trAt[0] + _trAt[3] * curLat;
              req.vehZ = _trAt[1] - _trAt[2] * curLat;
              req.vehY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
              req.vehYaw = Math.atan2(-_trAt[3], _trAt[2]);
              req.timer += eDt;
              if (!req.managedByTripTx && req.timer > 13.0) {
                req.state = 'done'; req.active = false; me.hailReq = null; me._holdCurb = false;
              }
            } else if (req.state === 'riding') {
              me.carryingPax = true;
              me._holdCurb = false;
              req.timer += eDt;
              plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
              req.vehX = _trAt[0]; req.vehZ = _trAt[1]; req.vehY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
              if (!req.managedByTripTx && !me._routeOverride) {
                if (req.timer >= req.rideDur && !e.isToll && !e.bus && me.s > 6 && me.s < e.pl.L - 10) {
                  req.state = 'dropping';
                  req.dropEdge = e;
                  req.dropS = Math.min(e.pl.L - 4, me.s + 13);
                  req.timer = 0;
                } else if (req.timer >= req.rideDur + 14.0) {
                  const swOff = (e.r.w * 0.5) + 1.45;
                  req.dropX = _trAt[0] + _trAt[3] * swOff;
                  req.dropZ = _trAt[1] - _trAt[2] * swOff;
                  req.dropY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
                  req.state = 'alighted';
                  me.hailReq = null; me.carryingPax = false; me._holdCurb = false;
                }
              }
            } else if (req.state === 'dropping') {
              if (e !== req.dropEdge && !req.managedByTripTx) {
                req.dropEdge = e; req.dropS = Math.min(e.pl.L - 4, me.s + 10);
              }
              if (e === req.dropEdge) {
                const gDrop = req.dropS - (me.s + P.front);
                const maxPullD = me.v > 0.2 ? Math.min(0.95, me.v * 0.28) * eDt : 0;
                const curSD = me.laneSlide || 0;
                me.laneSlide = curSD + THREE.MathUtils.clamp(0.72 - curSD, -maxPullD, maxPullD);
                me._holdCurb = true;
                if (gDrop > -1.2 && gDrop < gap) { gap = Math.max(0.04, gDrop); dv = me.v; }
                req.timer += eDt;
                if ((gDrop <= 2.2 && me.v < 0.85) || (!req.managedByTripTx && req.timer > 5.0)) {
                  me.v = 0; me.brake = 1.0;
                  if (req.timer > 1.2 || gDrop <= 1.2) {
                    plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
                    const swOff = 1.45;
                    req.dropX = _trAt[0] + _trAt[3] * ((me.laneSlide || 0) + swOff);
                    req.dropZ = _trAt[1] - _trAt[2] * ((me.laneSlide || 0) + swOff);
                    req.dropY = e.yat(Math.max(0, Math.min(e.pl.L, me.s)));
                    req.state = 'alighted';
                    me.hailReq = null;
                    me.carryingPax = false;
                    me._holdCurb = false;
                    me._routeOverride = null;
                  }
                }
              }
            }
          } else if (!me._incident && !(me._emergency && me._emergency.phase === 'onscene') && trafficEvents.getSirenYieldOffset(e.i, me.s, me.uid) === 0) {
            me._holdCurb = false;
          }
          /* Route override arrival trigger (for trip-transactions OD drivers) */
          if (me._routeOverride && me._routeOverride.onArrive) {
            const ro = me._routeOverride;
            const atEdge = ro.targetEdgeId >= 0 && e.i === ro.targetEdgeId && Math.abs(me.s - ro.targetS) < 9.0;
            if (atEdge) {
              ro.onArrive(me, e, me.s);
            } else if (Number.isFinite(ro.destX) && Number.isFinite(ro.destZ)) {
              plAtExtInto(e.lanes[li], Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
              if (Math.hypot(_trAt[0] - ro.destX, _trAt[1] - ro.destZ) < 16.0) {
                ro.onArrive(me, e, me.s);
              }
            }
          }

          /* 2D. Real Jasa Marga e-Toll Barrier Tap Stops (1.8..3.5 s actual stop generating authentic toll queues!) */
          if (e.tollGates) {
            if (me._tollTapT > 0) {
              me._tollTapT = Math.max(0, me._tollTapT - eDt);
              gap = Math.min(gap, 0.04); dv = me.v; capV = 0;
              me.v = Math.max(0, me.v - 5.5 * eDt);
              heldByRedOrGate = true;
            } else {
              for (let gi = 0; gi < e.tollGates.length; gi++) {
                const tKey = e.i * 16 + gi;
                if (me._servedTollKey === tKey) continue;
                const gDist = e.tollGates[gi] - (me.s + P.front);
                if (gDist > -1.2 && gDist < 34) {
                  const stopTarget = gDist + P.s0 - 0.25;
                  if (gDist < 18 && stopTarget < gap) {
                    gap = Math.max(0.05, stopTarget);
                    dv = me.v;
                    heldByRedOrGate = true;
                  }
                  const targetV = gDist < 5.0 ? 1.6 : 1.6 + (gDist - 5.0) * 0.34;
                  capV = Math.min(capV, targetV);
                  if (gDist <= 1.25 && me.v < 1.1) {
                    me._tollTapT = trafficEvents.getTollTapDuration(me.uid, me.type, gi, cRush, _trWCtx.rain || 0);
                    me._servedTollKey = tKey;
                    trafficEvents.recordTollTapStop();
                  }
                  break;
                }
              }
            }
          }

          /* 2E. True Curvature-Aware Speed Envelope (zero-GC scratch output!) */
          const vKin = VEH_KINEMATICS[me.type] || VEH_KINEMATICS.car;
          {
            const sNow = Math.max(0, Math.min(e.pl.L, me.s));
            const sAhead = Math.min(e.pl.L, sNow + 9.0);
            if (sAhead - sNow > 2.0) {
              e.pl.atInto(sNow, _trAt);
              e.pl.atInto(sAhead, _trAt2);
              computeCurvatureSpeedLimitInto(_cvOut, _trAt[2], _trAt[3], _trAt2[2], _trAt2[3], sAhead - sNow, vKin.aLatMax, capV);
              capV = Math.min(capV, _cvOut.vMax);
            }
          }
          if (me.nx && e.pl.L - me.s < 22) {
            if (e.uTurn && me.nx === e.uTurn) capV = Math.min(capV, 3.6);
            else if (e.isAlley && !me.nx.isAlley) capV = Math.min(capV, 4.4);
            else {
              e.pl.atInto(Math.max(0, e.pl.L - 0.5), _trAt);
              me.nx.pl.atInto(Math.min(0.5, me.nx.pl.L), _trAt2);
              computeCurvatureSpeedLimitInto(_cvOut, _trAt[2], _trAt[3], _trAt2[2], _trAt2[3], Math.max(4.5, vKin.wheelbase * 2.2), vKin.aLatMax, capV);
              capV = Math.min(capV, _cvOut.vMax);
            }
          }

          /* 2F. TransJakarta Bus Halte Dwell + Passenger Door Interlock */
          if (me.type === 'bus' && (e.stops || me.dwell > 0)) {
            if (me.dwell > 0) {
              me.doorOpen = true;
              const doorBusy = (me.boardingActive > 0 || me.alightingActive > 0 || me.holdDoors) && (me._dwellHoldT || 0) < 14.0;
              if (doorBusy) {
                me._dwellHoldT = (me._dwellHoldT || 0) + eDt;
                me.dwell = Math.max(me.dwell - eDt * 0.25, 0.35);
              } else {
                me.dwell -= eDt;
              }
              gap = 0.05; dv = me.v;
              heldByRedOrGate = true;
              if (me.dwell <= 0) { me.dwell = 0; me.doorOpen = false; me._dwellHoldT = 0; me.servedE = e.i; me.servedS = me.stopS; }
            } else if (e.stops) {
              for (let si = 0; si < e.stops.length; si++) {
                const s = e.stops[si];
                if ((me.servedE === e.i && me.servedS === s) || s < me.s - 0.5) continue;
                const g4 = s - (me.s + P.front * 0.5);
                if (g4 < gap) { gap = Math.max(0.05, g4); dv = me.v; }
                if (g4 < P.s0 + 1.8 && me.v < 0.50) { me.dwell = 5.5 + cRush * 3.5; me.stopS = s; me.doorOpen = true; me._dwellHoldT = 0; }
                break;
              }
            }
          }

          /* 2G. Citywide Semantic Feeder / Terminal / Market & Mall/Hospital/School/Office Gate Friction (lane 0!) */
          if (!e.isToll && !e.isAlley && !isCfdBlock && !me._incident && !isEmerg && li === 0) {
            if (me.pauseT > 0) {
              me.pauseT -= eDt;
              gap = Math.min(gap, 0.30); dv = me.v;
            } else {
              me.pauseCd = (me.pauseCd || 14) - eDt;
              if (me.pauseCd <= 0 && me.s > 8 && me.s < e.pl.L - 10) {
                const hNow = _trWCtx.hour ?? 12;
                const isFeeder = Boolean(e._feederZone || e.curbStops?.length || e.zone === 'ta');
                const feederPeak = (hNow >= 6.0 && hNow <= 9.8) || (hNow >= 15.8 && hNow <= 20.5) ? 1.35 : 0.85;
                const isNgetem = isFeeder && (me.type === 'bajaj' || me.type === 'mikro') && R() < Math.min(0.50, (e.curbStops?.length ? 0.34 : 0.24) * feederPeak);
                let gateProb = 0, gateMin = 2.2, gateMax = 4.2;
                const gz = e._gateZone;
                if (gz && e.lanes.length >= 2 && (me.type === 'taxi' || me.type === 'car' || me.sub === 'ambulance')) {
                  if (gz.kind === 'school' && ((hNow >= 6.2 && hNow <= 8.0) || (hNow >= 13.3 && hNow <= 15.8))) {
                    gateProb = 0.26; gateMin = 3.2; gateMax = 6.8;
                  } else if (gz.kind === 'mall' && hNow >= 10.5 && hNow <= 21.8) {
                    gateProb = (hNow >= 16.5 && hNow <= 20.8) ? 0.24 : 0.14; gateMin = 2.8; gateMax = 5.8;
                  } else if (gz.kind === 'office' && ((hNow >= 7.2 && hNow <= 9.8) || (hNow >= 16.5 && hNow <= 19.5))) {
                    gateProb = 0.18; gateMin = 2.4; gateMax = 4.8;
                  } else if (gz.kind === 'hospital') {
                    gateProb = me.sub === 'ambulance' ? 0.52 : 0.14; gateMin = 3.5; gateMax = 7.0;
                  }
                } else if (e.lanes.length >= 2 && e.zone === 'hi' && me.type === 'taxi') {
                  gateProb = 0.10;
                }
                if (isNgetem) { me.pauseT = rr(2.8, 5.4); me.pauseCd = rr(14, 28); }
                else if (gateProb > 0 && R() < gateProb) { me.pauseT = rr(gateMin, gateMax); me.pauseCd = rr(18, 36); }
                else me.pauseCd = rr(12, 24);
              }
            }
          }

          /* 2H. MULTI-EDGE DOWNSTREAM CAPACITY CHAIN, AUTHORITATIVE JUNCTION BOX RESERVATION & UNSIGNALIZED STOP/GIVE-WAY */
          let hardCrossBlock = false;
          let waitBlockerUid = -1;
          const jInfo = (me.nx && !e.isToll && (e.pl.L - me.s) < 18) ? junctionTopology.edgeToJunction.get(e.i) : null;
          if (me.nx && !e.isToll && (e.pl.L - me.s) < 18 && !ld) {
            const needM = P.len + P.s0;
            pickBestDownstreamLaneInto(_dsOut, me, me.nx, needM);
            const dsFree = _dsOut.freeM;
            /* Only treat as downstream spillback if an actual vehicle/cut blocks the chain (never freeze on empty dead-end stub!) */
            const effectiveDsFree = (_dsOut.blockerUid < 0 && !_dsOut.blockerEdge) ? Math.max(dsFree, needM + 1.0) : dsFree;
            evaluateJunctionEntryFast(_jEvalOut, effectiveDsFree, P.len, P.s0, 999, 0, false, 1, 1, me.uid, 0, 2.2, false);
            if (!_jEvalOut.allowed) {
              const rawStopG = (e.light?.stopS ?? (e.pl.L - 1.2)) - (me.s + P.front);
              if (rawStopG > -0.8 && rawStopG < gap) { gap = Math.max(0.08, rawStopG); dv = me.v; }
              waitBlockerUid = _dsOut.blockerUid >= 0 ? _dsOut.blockerUid : (100000000 + me.nx.i);
            } else if (jInfo && (e.pl.L - me.s) < 11.5) {
              /* Track STOP sign / blackout all-way yield hold duration */
              const needHold = jInfo.arm.control === CTRL_STOP || jInfo.junction.blackout;
              if (needHold && me.v < 0.45) me._stopHoldSec = (me._stopHoldSec || 0) + eDt;
              else if (!needHold) me._stopHoldSec = 1.0;
              let pedActive = false;
              if (e.xws) {
                for (let xi = 0; xi < e.xws.length; xi++) if (e.xws[xi].xw.activePeds > 0 && (e.pl.L - e.xws[xi].s) < 14) { pedActive = true; break; }
              }
              junctionController.requestBoxReservationFast(
                _boxResOut,
                jInfo.junction.id,
                jInfo.arm.armIdx,
                e.i,
                me.nx.i,
                myTurnKind,
                me.uid,
                effectiveDsFree,
                P.len,
                P.s0,
                me._stopHoldSec || 0,
                (atGreenLight && !isPermissiveTurn ? 4 : 0) + jInfo.arm.priority,
                pedActive,
                isEmerg,
              );
              if (_boxResOut.allowed) {
                me._resJId = jInfo.junction.id;
              } else {
                /* Check rawStopG > -0.8 BEFORE clamping >= 0.08 so vehicles already past stopS clear the box cleanly! */
                const rawStopG = jInfo.arm.stopS - (me.s + P.front);
                if (rawStopG > -0.8 && rawStopG < gap) { gap = Math.max(0.08, rawStopG); dv = me.v; }
                if (_boxResOut.reason === 'signal_red' || _boxResOut.reason === 'signal_yellow' || _boxResOut.reason === 'ped_in_crosswalk') heldByRedOrGate = true;
                if (_boxResOut.blockerUid >= 0) waitBlockerUid = _boxResOut.blockerUid;
              }
            }
          }

          /* Release phantom box reservation immediately if vehicle is still stopped behind stopS! */
          if (me._resJId >= 0 && jInfo && me._resJId === jInfo.junction.id) {
            const behindStop = (me.s + P.front) < (jInfo.arm.stopS - 0.35);
            if (behindStop && (heldByRedOrGate || (me.v < 0.25 && gap < 1.2))) {
              junctionController.releaseBoxReservation(me._resJId, me.uid);
              me._resJId = -1;
            }
          }

          /* 2I. Universal 360° Proactive 3D OBB SAT & Continuous Swept Velocity-Obstacle Spatial Awareness
             (Covers ALL visible edges: intersections, merges, toll ramps, sharp curves, adjacent lanes, active lane changes, trailers & wrecks!) */
          if (eVis && spatialWorld.bodyCount > 1) {
            const dimMe = VEH_OBB_DIM[me.type] || VEH_OBB_DIM.car;
            const hLMe = (dimMe.front + dimMe.rear) * 0.5;
            const myPri = (isEmerg ? 10 : 0) + (atGreenLight && !isPermissiveTurn ? 4 : 0) + (e.isToll ? 3 : e.isArtery ? 2 : 1);
            const isHeavyV2 = me.type === 'bus' || me.type === 'container' || me.type === 'truck' || me.type === 'coach';
            const myFlags = (e.bus ? VSP_FLAG_BUS : 0)
              | (e.isToll ? VSP_FLAG_TOLL : 0)
              | (e._isLink ? VSP_FLAG_LINK : 0)
              | ((atGreenLight && !isPermissiveTurn) ? VSP_FLAG_GREEN_PROT : 0)
              | (isEmerg ? VSP_FLAG_EMERGENCY : 0)
              | (me.lcState?.active ? VSP_FLAG_LANE_CHANGING : 0);

            spatialWorld.queryForwardThreatInto(
              _obbThreatOut,
              me._wCx, me._wCy, me._wCz, me._wTx, me._wTz, hLMe, dimMe.hw,
              me.v, myPri, myFlags, me.uid, e.i, li, e._roadIdx,
              isHeavyV2,
            );
            if (_obbThreatOut.curbTuck > 0) {
              const maxTuck = Math.min(0.68, Math.max(0.32, (e.lw || 3.0) * 0.34));
              const tgtTuck = Math.min(maxTuck, _obbThreatOut.curbTuck);
              const curP = me._physLat || 0;
              if (curP < tgtTuck) {
                const maxStepT = Math.max(0.25, Math.min(1.15, me.v * 0.32)) * eDt;
                me._physLat = Math.min(tgtTuck, curP + maxStepT);
              }
              me._physLatHold = Math.max(me._physLatHold || 0, 0.45);
              if (_obbThreatOut.passCapV < capV) capV = _obbThreatOut.passCapV;
            }
            if (_obbThreatOut.blockerUid >= 0) {
              if (_obbThreatOut.gap < gap) {
                gap = _obbThreatOut.gap;
                dv = Math.max(dv, _obbThreatOut.closingV);
              }
              if (_obbThreatOut.hardBlock) hardCrossBlock = true;
              waitBlockerUid = _obbThreatOut.blockerUid;
            }
          }

          /* Report live wait-for dependency (for deadlock cycle detection & rerouting) and signal queue actuation */
          if (me.v < 0.35 && !heldByRedOrGate && !me._incident && !(me._emergency && me._emergency.phase === 'onscene')) {
            const blkUid = waitBlockerUid >= 0 ? waitBlockerUid : (ld ? ld.uid : (ld2 ? ld2.uid : -1));
            junctionController.reportWaitFor(me.uid, blkUid, eDt, false);
          } else {
            junctionController.clearWaitFor(me.uid);
          }
          if (e.light) {
            if (me.v < 1.2 && (e.pl.L - me.s) < 42) {
              e._visQ = (e._visQ || 0) + 1;
              me._qWait = (me._qWait || 0) + eDt;
              if (me._qWait > (e._visQW || 0)) e._visQW = me._qWait;
            } else {
              me._qWait = 0;
            }
          }

          /* 2K. Rain / Storm Slowdown & CFD Evacuation */
          let locR = 0;
          if (hasAnyRain && eVis) {
            e.pl.atInto(Math.max(0, Math.min(e.pl.L, me.s)), _trAt);
            locR = rainAtSafe(_trAt[0], _trAt[1]);
          }
          me.locR = locR;
          const wetSlow = Math.max(locR, wetGlobal * 0.65);
          if (wetSlow > 0.18) capV *= (1 - 0.24 * Math.min(1, wetSlow));
          if (_trWCtx.disaster > 0.15) capV *= (1 - 0.28 * _trWCtx.disaster);
          if (isCfdBlock && me.type !== 'bus') capV = 16.0;
          if (hazardGap < gap) { gap = hazardGap; dv = me.v; }
          if (hazard?.shocked(me)) capV = 0;

          /* 2L. Rain-Coupled IDM + JERK-LIMITED LONGITUDINAL ACCELERATION + HARD NON-PENETRATION INVARIANT */
          const oldS = me.s;
          const wetK = wetSlow > 0.15 ? Math.min(1, wetSlow) : 0;
          const rawA = Math.max(-3.2 * P.b * (1 - wetK * 0.18), idm(me.v, Math.max(0.08, gap), dv, P, Math.max(0.55, capV), wetK));
          const isEmergBrake = hardCrossBlock || gap < 0.75;
          stepJerkLimitedAccel(me.v, me.acc || 0, rawA, eDt, vKin.jAccel, vKin.jBrake, 3.2 * P.b, isEmergBrake, _trAccOut);
          if (!isEmergBrake && Math.abs(_trAccOut.jerk) > _trMaxJerk) _trMaxJerk = Math.abs(_trAccOut.jerk);
          me._leadGap = gap;
          me.acc = _trAccOut.acc;
          me.v = _trAccOut.v;
          me.brake += ((me.acc < -0.42 || (me.v < 1.8 && gap < 6.0) ? 1 : 0) - me.brake) * Math.min(1, eDt * 8.5);
          me.s += me.v * eDt;
          if (me.s >= oldS + hazardGap) {
            me.s = oldS + hazardGap;
            me.v = me.acc = 0;
            me.brake = 1;
          }

          /* HARD CLAMP: Secara matematis mustahil me melewati bumper belakang leader ld/ld2, menerobos lampu merah, ATAU menabrak kendaraan melintang di simpang! */
          if (hardCrossBlock) {
            me.s = oldS;
            me.v = Math.min(me.v, 0.25);
            me.brake = 1.0;
          }
          if (redHardMaxS < Infinity && me.s > redHardMaxS) {
            me.s = oldS <= redHardMaxS ? redHardMaxS : Math.min(oldS, redHardMaxS);
            me.v = 0;
            me.acc = 0;
            me.brake = 1.0;
          }
          if (xwHardMaxS < Infinity && me.s > xwHardMaxS) {
            me.s = oldS <= xwHardMaxS ? xwHardMaxS : Math.min(oldS, xwHardMaxS);
            me.v = 0;
            me.acc = 0;
            me.brake = 1.0;
          }
          if (ld) {
            const hardMaxS = ld.s - VT[ld.type].rear - P.front - 0.55;
            if (me.s > hardMaxS) {
              me.s = oldS <= hardMaxS ? hardMaxS : Math.min(oldS, hardMaxS);
              me.v = Math.min(me.v, ld.v * 0.96);
              me.brake = Math.max(me.brake, 0.88);
            }
          } else if (ld2) {
            const hardMaxS2 = e.pl.L + ld2.s - VT[ld2.type].rear - P.front - 0.55;
            if (me.s > hardMaxS2) {
              me.s = Math.min(me.s, hardMaxS2);
              me.v = Math.min(me.v, ld2.v * 0.96);
              me.brake = Math.max(me.brake, 0.88);
            }
          }
          me.sc = 1;

          /* 2L2. Width-Aware Contextual Motorcycle Sublane Filtering (derived from e.lw, NEVER clips curbs or oncoming lanes!) */
          if (me.type === 'moto' && !me.hailReq && !me.spbu && !me._incident && !isCfdBlock) {
            const halfLw = Math.max(1.05, (e.lw || 3.0) * 0.5);
            const curbSafeLat = Math.max(0.24, halfLw - VT.moto.hw - 0.18);
            const oncomingSafeLat = Math.max(0.22, halfLw - VT.moto.hw - 0.26);
            const seamLat = Math.min(1.44, Math.max(0.75, halfLw - 0.12));
            /* In LHT: +lat = curbward (left edge when li===0), -lat = median/fast-lane side (oncoming when li===nL-1 & !r.o) */
            const maxLeftLat = li === 0 ? curbSafeLat : seamLat;
            const maxRightLat = (li === e.lanes.length - 1 && !e.r.o) ? oncomingSafeLat : (li === e.lanes.length - 1 ? curbSafeLat : seamLat);
            let leftClear = (li > 0 || (splitAllowed && maxLeftLat >= 0.72));
            let rightClear = (li < e.lanes.length - 1 || (splitAllowed && maxRightLat >= 0.72));
            if (leftClear) leftClear = _checkMotoLaneSide(L, me, -maxLeftLat);
            if (rightClear) rightClear = _checkMotoLaneSide(L, me, maxRightLat);
            const laneStepM = e.laneOffs && e.laneOffs.length >= 2 ? Math.abs(e.laneOffs[1] - e.laneOffs[0]) : Math.max(2.6, e.lw || 3.2);
            if (li > 0 && leftClear) {
              const adjL = e.veh[li - 1];
              for (let ai = 0; ai < adjL.length; ai++) {
                const o = adjL[ai];
                if (o.s + VT[o.type].front > me.s - 2.6 && o.s - VT[o.type].rear < me.s + 4.8) {
                  const sep = laneStepM - maxLeftLat - ((o.lat || 0) + (o.laneSlide || 0));
                  if (sep < VT.moto.hw + VT[o.type].hw + 0.24) { leftClear = false; break; }
                }
              }
            }
            if (li + 1 < e.lanes.length && rightClear) {
              const adjR = e.veh[li + 1];
              for (let ai = 0; ai < adjR.length; ai++) {
                const o = adjR[ai];
                if (o.s + VT[o.type].front > me.s - 2.6 && o.s - VT[o.type].rear < me.s + 4.8) {
                  const sep = laneStepM - maxRightLat + ((o.lat || 0) + (o.laneSlide || 0));
                  if (sep < VT.moto.hw + VT[o.type].hw + 0.24) { rightClear = false; break; }
                }
              }
            }
            const mf = _motoFiltOpts;
            mf.curLat = me.lat || 0;
            mf.curSplit = !!me.split;
            mf.curSide = (me.latK || 1) >= 0 ? 1 : -1;
            mf.speed = me.v;
            mf.leadGap = gap;
            mf.leadV = ld ? ld.v : capV;
            mf.leadIsMoto = !!(ld && ld.type === 'moto');
            mf.canSplitRoad = splitAllowed;
            mf.laneIdx = li;
            mf.numLanes = e.lanes.length;
            mf.leftClear = leftClear;
            mf.rightClear = rightClear;
            mf.baseLaneLat = me._baseLat ?? (me.split ? 0 : (me.lat || 0));
            mf.dt = eDt;
            const filt = evaluateMotoSublaneFilter(mf);
            me.split = filt.split;
            me.latK = filt.side;
            me.lat = THREE.MathUtils.clamp(filt.lat, -maxLeftLat, maxRightLat);
            me._latVel = filt.latVel;
          }

          /* 2M. Nonholonomic Curvature-Continuous Multi-Lane Change (strict forward-distance quintic S-curve + urgent incident merge!) */
          me.lcCd = (me.lcCd || 2.8) - eDt;
          if ((me.lcCd <= 0 || urgentMergeForIncident) && e.lanes.length >= 2 && !e._cut && !me._incident) {
            me.lcCd = urgentMergeForIncident ? 0.65 : rr(2.8, 5.5);
            const newLi = tryLaneChange(me, e, li, gap, capV, urgentMergeForIncident);
            if (newLi >= 0) {
              const oldOff = e.laneOffs ? e.laneOffs[li] : 0;
              const newOff = e.laneOffs ? e.laneOffs[newLi] : 0;
              const startOff = THREE.MathUtils.clamp((me.laneSlide || 0) + (oldOff - newOff), -4.5, 4.5);
              me.lcState = {
                active: true,
                u: 0,
                dist: THREE.MathUtils.clamp(me.v * 2.1, 10.5, 24.0),
                startOff,
                endOff: 0,
                curOff: startOff,
                latVel: 0,
              };
              me.laneSlide = startOff;
              me.lane = newLi;
              _kinTelemetry.totalLaneChanges++;
              L.splice(i, 1);
              const T = e.veh[newLi];
              T.push(me);
              let k = T.length - 1;
              while (k > 0 && T[k - 1].s > me.s) { T[k] = T[k - 1]; k--; }
              T[k] = me;
            }
          }
        }
      }
      if (e.light) junctionController.recordApproachQueue(e.light.junctionId, e.light.armIdx, e._visQ, e._visQW);
    }

    /* 2N) REAL NPC ROAD -> SPBU ENTRY DIVERSION (Mobil, Taksi, Motor & Ojol belok mulus masuk pom bensin!) */
    if (SPBU_DOCKED.length) {
      for (let si = 0; si < SPBU_DOCKED.length; si++) {
        const st = SPBU_DOCKED[si], dock = st.dock;
        if (!dock) continue;
        const e = dock.entryE;
        const L = e.veh[0];
        if (L && L.length) {
          for (let vi = L.length - 1; vi >= 0; vi--) {
            const v = L[vi];
            if (v.spbu || v.fueledCd > 0 || v._wreck || e._cut || dock.exitE._cut) continue;
            if (v.type !== 'car' && v.type !== 'taxi' && v.type !== 'moto') continue;
            if (v.s < dock.entryS - 4.2 || v.s > dock.entryS + 4.5) continue;
            if (v._spbuCheckId === st.id) continue;
            v._spbuCheckId = st.id;
            const pEnter = THREE.MathUtils.clamp((0.36 + cJam * 0.28) * st.busyBias, 0.26, 0.78);
            if (R() > pEnter) continue;

            const isMoto = v.type === 'moto';
            let bestLn = null, bestQ = 999;
            const Pv = VT[v.type];
            for (let li = 0; li < st.lanes.length; li++) {
              const ln = st.lanes[li];
              if (ln.isMoto !== isMoto) continue;
              const capQ = Math.min(ln.maxQueue, isMoto ? (2 + Math.round(cJam * 2)) : (2 + Math.round(cJam)));
              if (ln.queue.length >= capQ) continue;
              const tail = ln.queue.length ? ln.queue[ln.queue.length - 1] : null;
              if (tail && tail.spbu.s < Pv.front + VT[tail.type].rear + 3.2) continue;
              if (ln.queue.length < bestQ) { bestQ = ln.queue.length; bestLn = ln; }
            }
            if (!bestLn) continue;

            L.splice(vi, 1);
            if (--e._vehCnt <= 0) { e._vehCnt = 0; _tileRemOcc(e); }
            const initSpd = Math.max(2.6, Math.min(5.8, v.v));
            v.spbu = {
              dock, st, ln: bestLn, s: 0.0, spd: initSpd, phase: 'ENTER',
              fuelT: 0, fuelDur: isMoto ? rr(5.5, 9.5) : rr(8.5, 13.5), waitT: 0,
            };
            v.v = initSpd; v.lat = 0; v.laneSlide = 0; v.jump = 1;
            bestLn.queue.push(v);
            _spbuVehAdd(v);
            _spbuStats.totalEntries++;
          }
        }

        /* 2O) REAL SPBU FORECOURT QUEUING, REFUELING & ROAD MERGE-OUT PHYSICS (with courtesy yield + lane-1 fallback, zero collision!) */
        dock._exitWaiting = false;
        for (let li = 0; li < st.lanes.length; li++) {
          const ln = st.lanes[li];
          const p = ln._path;
          if (!p) continue;
          ln.fuelingVeh = null;
          for (let qi = 0; qi < ln.queue.length; qi++) {
            const v = ln.queue[qi], sp = v.spbu, Pv = VT[v.type];
            if (!sp) { ln.queue.splice(qi, 1); qi--; continue; }
            if (v._wreck) continue;
            if (hazard) {
              const y0 = evalSpbuPathInto(dock, ln, sp.s, _trAt);
              const y1 = evalSpbuPathInto(dock, ln, Math.min(p.Ltot, sp.s + Pv.front + 2), _trAt2);
              if (hazard.shocked(v) || dock.exitE._cut || !hazard.clearPath(_trAt[0], _trAt[1], _trAt2[0], _trAt2[1], 1, y0, y1)) {
                sp.spd = v.v = 0;
                v.brake = 1;
                continue;
              }
            }
            const prevSpd = sp.spd;
            const lead = qi > 0 ? ln.queue[qi - 1] : null;
            const maxS = lead
              ? (lead.spbu.s - VT[lead.type].rear - Pv.front - (ln.isMoto ? 0.85 : 1.50))
              : (p.Ltot + 2.5);

            if (sp.phase === 'ENTER') {
              const stopS = Math.min(p.sPump, maxS);
              const rem = stopS - sp.s;
              const cruise = ln.isMoto ? 5.6 : 4.8;
              const tgtV = rem < 7.5 ? Math.max(0.0, Math.min(cruise, rem * 0.72)) : cruise;
              const acc = tgtV > sp.spd ? 2.6 : -4.2;
              sp.spd = Math.max(0, Math.min(cruise, sp.spd + acc * dt));
              if ((acc > 0 && sp.spd > tgtV) || (acc < 0 && sp.spd < tgtV)) sp.spd = tgtV;
              sp.s = Math.min(stopS, sp.s + sp.spd * dt);
              const braking = rem < 4.5 || sp.spd < 0.6;
              v.brake += ((braking ? 1 : 0) - v.brake) * Math.min(1, dt * 7);
              if (p.sPump - sp.s <= 0.22 && (!lead || maxS >= p.sPump - 0.1)) {
                sp.s = p.sPump; sp.spd = 0; sp.phase = 'FUEL'; sp.fuelT = 0;
              }
            } else if (sp.phase === 'FUEL') {
              sp.spd = 0;
              sp.fuelT += dt;
              v.brake += (0.88 - v.brake) * Math.min(1, dt * 6);
              ln.fuelingVeh = v;
              if (sp.fuelT >= sp.fuelDur) { sp.phase = 'EXIT'; sp.waitT = 0; }
            } else {
              /* EXIT phase: accelerate smoothly out of canopy and merge physically clear onto dock.exitE */
              const cruise = ln.isMoto ? 6.4 : 5.6;
              const stopLim = Math.min(p.Ltot - 0.2, maxS);
              const remLead = stopLim - sp.s;
              if (sp.s >= p.Ltot - 1.35) {
                let mergeLane = -1;
                const tryMaxLane = (sp.waitT >= 3.2 && dock.exitE.lanes.length >= 2) ? 1 : 0;
                for (let ml = 0; ml <= tryMaxLane; ml++) {
                  const exL = dock.exitE.veh[ml];
                  let clear = true;
                  for (let k = 0; k < exL.length; k++) {
                    const o = exL[k];
                    const minG = o.s < dock.exitS
                      ? (VT[o.type].front + Pv.rear + 2.2)
                      : (Pv.front + VT[o.type].rear + 2.2);
                    if (Math.abs(o.s - dock.exitS) < minG) { clear = false; break; }
                  }
                  if (clear && spatialWorld.bodyCount > 0) {
                    const dimM = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
                    const sM = Math.max(0.6, Math.min(dock.exitE.pl.L - 1.2, dock.exitS));
                    dock.exitE.lanes[ml].atInto(sM, _trAt);
                    const shiftM = (dimM.front - dimM.rear) * 0.5;
                    const hLM = (dimM.front + dimM.rear) * 0.5;
                    if (!spatialWorld.isObbClear(_trAt[0] + _trAt[2] * shiftM, dock.exitE.yat(sM), _trAt[1] + _trAt[3] * shiftM, _trAt[2], _trAt[3], hLM, dimM.hw, v.uid, 0.22)) clear = false;
                  }
                  if (clear) { mergeLane = ml; break; }
                }
                if (mergeLane >= 0) {
                  ln.queue.splice(qi, 1); qi--;
                  v.spbu = null;
                  v.e = dock.exitE;
                  v.lane = mergeLane;
                  v.s = Math.max(0.6, Math.min(dock.exitE.pl.L - 1.2, dock.exitS));
                  v.v = Math.max(3.2, sp.spd);
                  v.fueledCd = rr(75, 130);
                  v._spbuCheckId = null;
                  v.lat = v.type === 'moto' ? motoLat(v) : 0;
                  v.laneSlide = 0;
                  v.jump = 1;
                  _spbuVehRemove(v);
                  _edgeAttach(v.e, mergeLane, v);
                  if (v.e._visTick !== simTick && inView(v.e.midX, v.e.midZ, Math.max(160, v.e.pl.L * 0.5 + 160))) {
                    v.e._vis = true; v.e._visTick = simTick; _visEdges.push(v.e);
                  }
                  setNextEdge(v, chooseNext(v));
                  _spbuStats.totalExits++;
                  continue;
                } else {
                  sp.waitT += dt;
                  if (sp.waitT >= 2.0) dock._exitWaiting = true;
                  sp.spd = Math.max(0, sp.spd - 6.5 * dt);
                  v.brake = Math.min(1, v.brake + dt * 7);
                }
              } else {
                const tgtV = remLead < 5.5 ? Math.max(0, Math.min(cruise, remLead * 0.85)) : cruise;
                sp.spd = Math.max(0, Math.min(cruise, sp.spd + (tgtV > sp.spd ? 2.9 : -4.4) * dt));
                sp.s = Math.min(stopLim, sp.s + sp.spd * dt);
                v.brake += ((tgtV < sp.spd - 0.4 ? 0.9 : 0.0) - v.brake) * Math.min(1, dt * 7);
              }
            }
            v.v = sp.spd;
            v.acc = (sp.spd - prevSpd) / Math.max(0.01, dt);
          }
        }
      }
    }

    /* 2O) CITYWIDE VEHICLE PORTAL STATE MACHINE (PORTAL_EXIT from houses/garages/buildings & PORTAL_ENTER parking!) */
    if (PORTAL_VEH.length) {
      for (let pi = PORTAL_VEH.length - 1; pi >= 0; pi--) {
        const v = PORTAL_VEH[pi];
        const pt = v?.portal;
        if (!pt || v._wreck) { if (v) _portalVehRemove(v); continue; }
        const p = pt.p;
        const P = VT[v.type];
        const arcL = Math.max(4.5, p.arcLen);
        const u = Math.max(0, Math.min(1, pt.s / arcL));
        const prevSpd = pt.spd || 0;

        if (pt.phase === 'EXIT') {
          let yieldHold = false;
          /* At apron curb threshold (u in [0.24..0.52]): look left/right for sidewalk pedestrians AND lane-0 oncoming cars! */
          if (u >= 0.24 && u <= 0.56 && pt.waitT < 7.5) {
            const fyChk = evalPortalPathInto(p, Math.min(1, u + 0.16), false, _trAt);
            if (ctx.PED_SPATIAL && ctx.PED_SPATIAL.count > 0) {
              const pHit = ctx.PED_SPATIAL.queryCorridor(_trAt[0], fyChk, _trAt[1], _trAt[2], _trAt[3], 0.2, P.front + 3.2, (VEH_OBB_DIM[v.type]?.hw || 1.0) + 0.55, _pedCorridorOut, false);
              if (pHit.hit) yieldHold = true;
            }
            if (!yieldHold && p.edge.veh?.[0]) {
              const L0 = p.edge.veh[0];
              for (let li = 0; li < L0.length; li++) {
                const o = L0[li];
                const ds = p.edgeS - o.s;
                if (ds > -(P.front + VT[o.type].rear + 2.2) && ds < Math.max(9.5, o.v * 1.45 + P.rear + 3.0)) {
                  yieldHold = true; break;
                }
              }
            }
            if (!yieldHold && spatialWorld.bodyCount > 0) {
              const dimE = VEH_OBB_DIM[v.type] || VEH_OBB_DIM.car;
              const hLE = (dimE.front + dimE.rear) * 0.5;
              if (!spatialWorld.isObbClear(p.curbX, p.yCurb, p.curbZ, p.edgeTx, p.edgeTz, hLE, dimE.hw, v.uid, 0.35)) {
                yieldHold = true;
              }
            }
          }
          if (yieldHold) {
            pt.waitT += dt;
            pt.spd = Math.max(0, pt.spd - 6.5 * dt);
            v.brake = Math.min(1, v.brake + dt * 7);
          } else {
            const tgtV = u < 0.35 ? 2.6 : Math.min(6.4, P.v0 * 0.52);
            pt.spd = Math.max(0.4, Math.min(tgtV, pt.spd + 3.2 * dt));
            pt.s += pt.spd * dt;
            v.brake = Math.max(0, v.brake - dt * 6);
          }
          v.v = pt.spd;
          v.acc = (pt.spd - prevSpd) / Math.max(0.01, dt);
          if (pt.s >= arcL) {
            /* Seamless handoff onto road lane 0 with zero jump! */
            v.portal = null;
            v.e = p.edge;
            v.lane = 0;
            v.s = Math.max(0.6, Math.min(p.edge.pl.L - 1.2, p.edgeS));
            v.v = Math.max(2.6, pt.spd);
            v.lat = v.type === 'moto' ? (v._baseLat || 0) : 0;
            v.laneSlide = 0;
            v.jump = 1;
            _portalVehRemove(v);
            _edgeAttach(v.e, 0, v);
            if (v.e._visTick !== simTick && inView(v.e.midX, v.e.midZ, Math.max(160, v.e.pl.L * 0.5 + 160))) {
              v.e._vis = true; v.e._visTick = simTick; _visEdges.push(v.e);
            }
            setNextEdge(v, chooseNext(v));
          }
        } else {
          /* phase === 'ENTER': turn smoothly into concealed house carport / building garage / parking bay, then despawn! */
          const tgtV = u > 0.7 ? 1.6 : 3.6;
          pt.spd = Math.max(1.2, pt.spd + (tgtV > pt.spd ? 2.0 : -3.8) * dt);
          pt.s += pt.spd * dt;
          v.v = pt.spd;
          v.brake = u > 0.55 ? 0.65 : 0.25;
          if (pt.s >= arcL) {
            vehiclePortals.stats.parked++;
            _portalVehRemove(v);
            v.portal = null;
            _vehRemove(v);
          }
        }
      }
    }

    /* 2P) Natural Arrival / Excess-Fleet Parking Diversion into Real Houses, Buildings, Garages & Parking Lots */
    if (_visEdges.length && vehiclePortals.stats.total > 0 && PORTAL_VEH.length < 56) {
      let divertedPark = 0;
      for (let ei = 0; ei < _visEdges.length && divertedPark < 8; ei++) {
        const e = _visEdges[ei];
        if (!e._hasVeh || e.isToll || e.bus || !e.veh?.[0]?.length) continue;
        const L0 = e.veh[0];
        for (let k = L0.length - 1; k >= 0 && divertedPark < 8; k--) {
          const v = L0[k];
          if (!v || v.spbu || v.portal || v._wreck || v.hailReq || v._incident || v._emergency || v._routeOverride || (v.passengers && v.passengers.size > 0)) continue;
          if (v.type === 'container' || v.type === 'bus') continue;
          v._tripAge = (v._tripAge || 0) + dt;
          const nearDest = v.dest && Math.hypot(v.dest.x - e.midX, v.dest.z - e.midZ) < 160 && R() < 0.06;
          const curbArrive = v._tripAge > 14 && R() < 0.022;
          if (!v._wantPark && !nearDest && !curbArrive) continue;
          const ep = vehiclePortals.findEnterPortalAhead(e.i, v.s, v.type, ctx.state.simT || 0, 14);
          if (ep && Math.abs(ep.edgeS - v.s) < 10.5 && v.v < 11.5) {
            _edgeDetach(e, 0, v);
            v.portal = { p: ep, phase: 'ENTER', s: 0, spd: Math.min(4.4, Math.max(1.8, v.v)), waitT: 0 };
            v._wantPark = false;
            vehiclePortals.markUsed(ep, ctx.state.simT || 0, 5.5);
            _portalVehAdd(v);
            divertedPark++;
          }
        }
      }
    }

    /* 3) EDGE TRANSITIONS WITH ENTRY OCCUPANCY GUARD (O(k_visible + k_offslice), ZERO full-VEH scan, ZERO closures!) */
    _transQ.length = 0;
    _collectTrans(_visEdges, dt, cCfd, simTick);
    _collectTrans(_offEdges, offDt, cCfd, simTick);

    for (let qi = 0; qi < _transQ.length; qi++) {
      const v = _transQ[qi];
      if (v.spbu || v.portal || v._vehIdx < 0 || v._wreck) continue;
      if (cCfd > 0.55 && v.type !== 'bus' && v.e.cfdClosed) {
        plAtExtInto(v.e.lanes[v.lane], v.s, _trAt);
        if (!inStrictFrustum(_trAt[0], _trAt[1], 60)) {
          _edgeDetach(v.e, v.lane, v);
          _vehRemove(v);
          continue;
        }
        /* Visible car during CFD: turn smoothly into nearest driveway/garage portal rather than vanishing mid-street! */
        const cfdP = vehiclePortals.findEnterPortalAhead(v.e.i, Math.max(0, v.s - 6), v.type, ctx.state.simT || 0, 32);
        if (cfdP && v.type !== 'container') {
          _edgeDetach(v.e, v.lane, v);
          v.portal = { p: cfdP, phase: 'ENTER', s: 0, spd: Math.min(4.0, Math.max(1.8, v.v)), waitT: 0 };
          _portalVehAdd(v);
          continue;
        }
      }
      if (v.s >= v.e.pl.L) {
        if (v.nx?._cut) {
          v.s = Math.max(0, v.e.pl.L - 0.08);
          v.v = 0;
          v.brake = 1;
          _clampFollowersAfterHold(v);
          continue;
        }
        if (!v.nx) {
          plAtExtInto(v.e.lanes[v.lane], v.s, _trAt);
          const pastSlab = _trAt[0] < SX0 - 16 || _trAt[0] > SX1 + 16 || _trAt[1] < SZ0 - 16 || _trAt[1] > SZ1 + 16;
          if (pastSlab || !inStrictFrustum(_trAt[0], _trAt[1], 65)) {
            _edgeDetach(v.e, v.lane, v);
            _vehRemove(v);
          } else {
            /* Interior dead-end inside camera view: park smoothly into dead-end driveway/courtyard throat instead of vanishing on asphalt! */
            const dep = vehiclePortals.getDeadEndPortal(v.e.i);
            if (dep) {
              _edgeDetach(v.e, v.lane, v);
              v.portal = { p: dep, phase: 'ENTER', s: 0, spd: Math.min(3.5, Math.max(1.5, v.v)), waitT: 0 };
              _portalVehAdd(v);
            } else if (v.s >= v.e.pl.L + 26) {
              _edgeDetach(v.e, v.lane, v);
              _vehRemove(v);
            }
          }
          continue;
        }
        const P = VT[v.type];
        const nx = v.nx;
        let chosenLane = mapLane(v, nx);

        if (!_isEntryLaneFree(v, nx, chosenLane, P, hazard)) {
          let alt = -1;
          const maxL = (v.type === 'container' || v.type === 'truck') ? Math.min(1, nx.lanes.length - 1) : nx.lanes.length - 1;
          for (let l = 0; l <= maxL; l++) {
            if (l !== chosenLane && _isEntryLaneFree(v, nx, l, P, hazard)) { alt = l; break; }
          }
          if (alt >= 0) {
            chosenLane = alt;
          } else {
            /* Spillback macet sejati: tahan kendaraan di ujung ruas lama & clamp antrean di belakangnya (NOL overlap!) */
            v.s = Math.max(0, v.e.pl.L - 0.08);
            v.v = 0;
            v.brake = 1.0;
            _clampFollowersAfterHold(v);
            continue;
          }
        }

        _edgeDetach(v.e, v.lane, v);
        /* For long articulated vehicles (17-19.6 m), defer junction box release until rear bumper clears! */
        if (v._resJId >= 0) {
          if (P.rear > 5.0) {
            v._pendingResJId = v._resJId;
            v._pendingResClearS = P.rear + 1.5;
          } else {
            junctionController.releaseBoxReservation(v._resJId, v.uid);
          }
          v._resJId = -1;
        }
        v._stopHoldSec = 0;
        junctionController.clearWaitFor(v.uid);
        v.prevE2 = v.prevE; v.prevLane2 = v.prevLane; v.prevL2 = v.prevL;
        v.prevE = v.e; v.prevLane = v.lane; v.prevL = v.e.pl.L;
        v.s = Math.min(Math.max(0.05, v.s - v.e.pl.L), Math.max(0.05, nx.pl.L - 0.5));
        v.e = nx;
        v.lane = chosenLane;
        v.laneSlide = 0;
        v._physLat = 0;
        v._physLatHold = 0;
        if (v.lcState) v.lcState.active = false;
        /* Preserve smooth contextual moto lateral filtering position across edge boundaries (zero instant snap!) */
        v.jump = 1;
        _edgeAttach(v.e, v.lane, v);
        if (nx._visTick !== simTick && inView(nx.midX, nx.midZ, Math.max(160, nx.pl.L * 0.5 + 160))) {
          nx._vis = true; nx._visTick = simTick; _visEdges.push(nx);
        }
        setNextEdge(v, chooseNext(v));
      }
    }

    /* 3B) POST-STEP ITERATIVE GAUSS-SEIDEL / XPBD 3D OBB CONTACT & SEPARATION SOLVER
       (Eliminates any residual steel-on-steel overlap after discrete step + edge transitions!) */
    if (_visEdges.length) {
      spatialWorld.solveContacts(_visEdges, SPBU_VEH, ctx.disaster?.vehicleWrecks?.traffic, plAtExtInto, sampleArticulated, VT, 4, evalSpbuPathInto);
    }

    /* 4) SNAPSHOT VISIBLE VEHICLES INTO 60/120Hz RENDER INTERPOLATION POOL (prev -> curr SoA TypedArrays!) */
    const writeReal = U.uCel.value <= 0.35;
    const duskCascadeOn = ENV.hour >= 17.25 || ENV.hour <= 6.10;
    const headEnvOn = duskCascadeOn || U.uNight.value > 0.02 || (U.uStormDark?.value || 0) > 0.04 || (ENV.anyRain || 0) > 0.18 || U.uOvercast.value > 0.55 || (U.uWet.value > 0.25 && U.uOvercast.value > 0.25);
    /* Beams stay enabled in daytime too so brake lights, CHMSL, turn/hazard signals & underpass headlights work 24/7! */
    const beamsOn = writeReal;
    const trailsOn = U.uCel.value > 0.02;
    const sprayOn = writeReal && (wetGlobal > 0.22 || U.uRainOn.value > 0.08);
    const sDirV = U.uSunDir.value, shDay = (1 - U.uNight.value) * (1 - U.uOvercast.value * 0.55) * THREE.MathUtils.smoothstep(sDirV.y, 0.02, 0.18);
    const shShiftK = shDay * Math.min(1.65, 0.42 / Math.max(0.24, sDirV.y));
    const shOffUX = -sDirV.x * shShiftK, shOffUZ = -sDirV.z * shShiftK;

    const busDwells = ctx.state.BUS_DWELLS;
    busDwells.length = 0;
    let busDwellUsed = 0;
    /* Lazily index ALL stop-bearing edges (BUS_E + mixed arterial corridors!) so 100% of dwelling TJ buses publish to BUS_DWELLS! */
    if (!_stopEdgesBuilt && (BUS_E.length > 0 || EDGES.length > 0)) {
      _stopEdgesBuilt = true;
      for (let ei = 0; ei < EDGES.length; ei++) {
        const ee = EDGES[ei];
        if (ee && (ee.bus || (ee.stops && ee.stops.length > 0))) _STOP_EDGES.push(ee);
      }
    }
    /* Camera-independent TransJakarta dwell publishing (ALL stop-bearing edges, zero-GC pooled!) */
    for (let bi = 0; bi < _STOP_EDGES.length; bi++) {
      const be = _STOP_EDGES[bi];
      if (!be._vehCnt) continue;
      for (let li = 0; li < be.veh.length; li++) {
        const bL = be.veh[li];
        for (let k = 0; k < bL.length; k++) {
          const bv = bL[k];
          if (bv._pendingResJId >= 0 && bv.s >= (bv._pendingResClearS || 16)) {
            junctionController.releaseBoxReservation(bv._pendingResJId, bv.uid);
            bv._pendingResJId = -1;
          }
          if (bv.type === 'bus' && bv.dwell > 0) {
            plAtExtInto(be.lanes[li], bv.s, _trAt);
            const rec = busDwellUsed < _busDwellPool.length ? _busDwellPool[busDwellUsed++] : { x: 0, y: 0, z: 0, tx: 1, tz: 0, dwell: 0, doorOpen: false, route: 0, id: -1, edgeId: -1, s: 0, veh: null };
            rec.x = _trAt[0]; rec.y = be.yat(Math.max(0, Math.min(be.pl.L, bv.s))); rec.z = _trAt[1];
            rec.tx = _trAt[2]; rec.tz = _trAt[3];
            rec.dwell = bv.dwell; rec.doorOpen = Boolean(bv.doorOpen); rec.route = bv.busRow || 0;
            rec.id = bv.uid; rec.edgeId = be.i; rec.s = bv.s; rec.veh = bv;
            busDwells.push(rec);
          }
        }
      }
    }
    const showBusDecals = writeReal && CAM.cur.zoom >= 0.85;
    const showContDecals = writeReal && CAM.cur.zoom >= 0.75;
    const showFleetDecals = writeReal && CAM.cur.zoom >= 0.85;
    _kinTelemetry.activeLaneChanges = 0;

    _trRenderMeta.writeReal = writeReal;
    _trRenderMeta.beamsOn = beamsOn;
    _trRenderMeta.trailsOn = trailsOn;
    _trRenderMeta.sprayOn = sprayOn;
    _trRenderMeta.showBusDecals = showBusDecals;
    _trRenderMeta.showContDecals = showContDecals;
    _trRenderMeta.showFleetDecals = showFleetDecals;
    _trRenderMeta.shDay = shDay;
    _trRenderMeta.shOffUX = shOffUX;
    _trRenderMeta.shOffUZ = shOffUZ;

    if (writeReal) {
      const vehHiZoom = CFG.mobileLite ? 3.4 : 2.6;
      const motoHiZoom = CFG.mobileLite ? 2.1 : 1.45;
      for (let i = 0; i < VMESH_KEYS.length; i++) {
        const k = VMESH_KEYS[i], m = VMESH[k], ud = m.userData;
        const hiZ = k.startsWith('moto') ? motoHiZoom : vehHiZoom;
        if (ud.geoLo) { const g = CAM.cur.zoom < 1.25 && ud.geoFar ? ud.geoFar : CAM.cur.zoom < hiZ ? ud.geoLo : ud.geoHi; if (m.geometry !== g) m.geometry = g; }
      }
      for (let i = 0; i < PARK_KEYS.length; i++) {
        const k = PARK_KEYS[i], pm = PARK_MESH[k], ud = pm.userData;
        const hiZ = k.startsWith('moto') ? motoHiZoom : vehHiZoom;
        if (ud.geoLo) { const g = CAM.cur.zoom < 1.25 && ud.geoFar ? ud.geoFar : CAM.cur.zoom < hiZ ? ud.geoLo : ud.geoHi; if (pm.geometry !== g) pm.geometry = g; }
      }
    }

    _visVehs.length = 0;
    for (let ei = 0; ei < _visEdges.length; ei++) {
      const e = _visEdges[ei];
      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        for (let k = 0; k < L.length; k++) _visVehs.push(L[k]);
      }
    }
    for (let si = 0; si < SPBU_VEH.length; si++) _visVehs.push(SPBU_VEH[si]);
    for (let pi = 0; pi < PORTAL_VEH.length; pi++) _visVehs.push(PORTAL_VEH[pi]);
    for (const v of ctx.disaster?.vehicleWrecks?.traffic || []) _visVehs.push(v);

    /* When visible vehicle count exceeds _trPool.cap (5,500 desktop / 2,200 mobile), prioritize closest to camera! */
    if (_visVehs.length > _trPool.cap) {
      for (let vi = 0; vi < _visVehs.length; vi++) {
        const v = _visVehs[vi];
        const vx = v._hasSnap ? v._sX : (v.e ? v.e.midX : 0);
        const vz = v._hasSnap ? v._sZ : (v.e ? v.e.midZ : 0);
        const dx = vx - VIEW.cx, dz = vz - VIEW.cz;
        v._camD2 = dx * dx + dz * dz;
      }
      _visVehs.sort(_cmpVisCamD2);
    }

    _trPool.reset();
    for (let vi = 0; vi < _visVehs.length; vi++) {
      const v = _visVehs[vi];
      if (v._renF === simTick) continue;
      const wasVisPrev = v._renF === simTick - 1;
      v._renF = simTick;
      if (!wasVisPrev) {
        v.hasRp = false; v.ry = null; v.ox = v.oz = 0; v.jump = 0; v._hasSnap = false;
      }
      /* Deferred rear-bumper junction box release for long/articulated vehicles */
      if (v._pendingResJId >= 0 && v.s >= (v._pendingResClearS || 16)) {
        junctionController.releaseBoxReservation(v._pendingResJId, v.uid);
        v._pendingResJId = -1;
      }
      /* Nonholonomic forward-distance-gated lane change & curb return (ZERO stationary sideways drift!) */
      const prevSlide = v.laneSlide || 0;
      if (v.lcState && v.lcState.active) {
        _kinTelemetry.activeLaneChanges++;
        v.laneSlide = stepNonholonomicLaneChange(v.lcState, v.v, dt);
        v._latVel = v.lcState.latVel || 0;
      } else if (v.laneSlide && !v._holdCurb) {
        if (v.v > 0.20) {
          const maxRet = Math.min(1.05, v.v * 0.28) * dt;
          v.laneSlide = prevSlide - THREE.MathUtils.clamp(prevSlide, -maxRet, maxRet);
          if (Math.abs(v.laneSlide) < 0.012) v.laneSlide = 0;
          v._latVel = (v.laneSlide - prevSlide) / Math.max(1e-4, dt);
        } else {
          v._latVel = 0;
        }
      }
      if (v.v <= 0.05 && dt > 0) {
        const statLatV = Math.abs((v.laneSlide || 0) - prevSlide) / Math.max(1e-4, dt);
        if (statLatV > 0.05) _kinTelemetry.stationarySlipEvents++;
        if (statLatV > _kinTelemetry.maxStationaryLatSpeed) _kinTelemetry.maxStationaryLatSpeed = statLatV;
      }
      const wreck = v._wreck;
      if (wreck?.absorbed) { v._renF = -1; v.hasRp = false; v.ry = null; v.ox = v.oz = 0; v.jump = 0; v._hasSnap = false; continue; }
      let x, z, tx, tz, fySpbu = 0;
      if (wreck) {
        x = wreck.x + wreck.ox; z = wreck.z + wreck.oz;
        tx = Math.cos(wreck.heading); tz = -Math.sin(wreck.heading);
      } else if (v.portal) {
        const uP = Math.max(0, Math.min(1, v.portal.s / Math.max(1, v.portal.p.arcLen)));
        fySpbu = evalPortalPathInto(v.portal.p, uP, v.portal.phase === 'ENTER', _trAt);
        x = _trAt[0]; z = _trAt[1]; tx = _trAt[2]; tz = _trAt[3];
      } else if (v.spbu) {
        fySpbu = evalSpbuPathInto(v.spbu.dock, v.spbu.ln, v.spbu.s, _trAt);
        x = _trAt[0]; z = _trAt[1]; tx = _trAt[2]; tz = _trAt[3];
      } else {
        plAtExtInto(v.e.lanes[v.lane], v.s, _trAt);
        x = _trAt[0]; z = _trAt[1]; tx = _trAt[2]; tz = _trAt[3];
      }
      if (v.type === 'bus') {
        const targetDw = v.dwell > 0 ? 1 : 0;
        v.dwellGlow = (v.dwellGlow || 0) + (targetDw - (v.dwellGlow || 0)) * Math.min(1, Math.max(0.15, dt * 6));
      }
      if (!inView(x, z, 70)) { v._renF = -1; v.hasRp = false; v.ry = null; v.ox = v.oz = 0; v.jump = 0; v._hasSnap = false; continue; }

      /* Velocity-gated decay for physical contact lateral separation offset (zero stationary drift!) */
      if ((v._physLatHold || 0) > 0) {
        v._physLatHold = Math.max(0, v._physLatHold - dt);
      } else if (v._physLat && v.v > 0.35) {
        const maxRetP = Math.min(0.80, v.v * 0.24) * dt;
        v._physLat -= THREE.MathUtils.clamp(v._physLat, -maxRetP, maxRetP);
        if (Math.abs(v._physLat) < 0.01) v._physLat = 0;
      }

      const yaw = Math.atan2(-tz, tx);
      const latTot = wreck || v.spbu || v.portal ? 0 : (v.lat + (v.laneSlide || 0) + (v._physLat || 0));
      let px = x + tz * latTot, pz = z - tx * latTot;
      if (!wreck && v.jump && v.hasRp) {
        v.ox = v.rpx - px;
        v.oz = v.rpz - pz;
        /* Strict stitch cap (<= 0.55 m) prevents rendered chassis lagging off physical OBB into neighbors! */
        if (Math.hypot(v.ox, v.oz) > 0.55) v.ox = v.oz = 0;
      }
      v.jump = 0;
      if (!wreck && (v.ox || v.oz)) {
        /* Strictly velocity-gated stitch decay so stopped vehicles NEVER drift sideways! */
        if (v.v > 0.15) {
          const kd = Math.exp(-(v.v * 1.35) * dt);
          v.ox *= kd; v.oz *= kd;
          if (Math.abs(v.ox) + Math.abs(v.oz) < 0.01) v.ox = v.oz = 0;
        }
        px += v.ox; pz += v.oz;
      }
      /* Wheelbase-Constrained Kinematic Bicycle Steering + 2nd-Order Suspension + Motorcycle Banking + Wheel Rotation */
      let targetSteerYaw = yaw;
      if (v.hasRp && v.v > 0.6) {
        const mvDx = px - v.rpx, mvDz = pz - v.rpz, mvD = Math.hypot(mvDx, mvDz);
        if (mvD > 0.08 && mvD < 6.0) {
          const pathYaw = Math.atan2(-mvDz, mvDx);
          let slip = pathYaw - yaw;
          slip -= Math.round(slip / 6.2832) * 6.2832;
          targetSteerYaw = yaw + THREE.MathUtils.clamp(slip, -0.38, 0.38);
        }
      }
      v.rpx = px; v.rpz = pz; v.hasRp = true;
      const isHeavyV = v.type === 'bus' || v.type === 'coach' || v.type === 'container' || v.type === 'truck';
      const vKinM = VEH_KINEMATICS[v.type] || VEH_KINEMATICS.car;
      const isMotoV = v.type === 'moto';
      _trKinState.yaw = v.ry == null ? targetSteerYaw : v.ry;
      _trKinState.steer = v._steer || 0;
      _trKinState.pit = v.pit || 0; _trKinState.pv = v.pv || 0;
      _trKinState.rol = v.rol || 0; _trKinState.rv = v.rv || 0;
      _trKinState.wheelPh = v.wheelPh || 0;
      stepVehicleKinematics(_trKinState, targetSteerYaw, v.v, v.acc || 0, Math.max(0.001, dt), vKinM, isMotoV, v._latVel || 0);
      v.ry = _trKinState.yaw;
      v._steer = _trKinState.steer;
      v.pit = _trKinState.pit; v.pv = _trKinState.pv;
      v.rol = _trKinState.rol; v.rv = _trKinState.rv;
      v.wheelPh = _trKinState.wheelPh;

      if (dt > 0) {
        const yr = THREE.MathUtils.clamp(_trKinState.yawRate || 0, -1.5, 1.5);
        const isCurbHazard = !!(v._incident || (v._emergency && v._emergency.phase === 'onscene') || (v.hailReq && (v.hailReq.state === 'claimed' || v.hailReq.state === 'stopped' || v.hailReq.state === 'boarding' || v.hailReq.state === 'dropping')) || (v.type === 'bus' && v.dwell > 0) || (v.v < 0.35 && (v.laneSlide || 0) > 0.45));
        if (isCurbHazard) {
          v._turnSig = 2.0;
          v._turnT = 0.85;
        } else if (Math.abs(yr) > 0.22) {
          v._turnSig = yr > 0 ? -1 : 1;
          v._turnT = 1.25;
        } else if (v.lcState?.active || Math.abs(v.laneSlide || 0) > 0.24) {
          v._turnSig = v.laneSlide > 0 ? 1 : -1;
          v._turnT = 1.05;
        } else if (Math.abs(v._latVel || 0) > 0.45) {
          v._turnSig = v._latVel > 0 ? -1 : 1;
          v._turnT = 0.85;
        } else if ((v._turnT || 0) > 0) {
          v._turnT -= dt;
          if (v._turnT <= 0) { v._turnT = 0; v._turnSig = 0; }
        }
      }

      const slot = _trPool.count;
      if (slot >= _trPool.cap) continue;

      const meshKey = wreck && isMotoV ? 'motoParked' : v.type === 'container' ? 'semiCab' : ((v.carryingPax && v.sub === 'motoOjol') ? 'motoPillion' : (v.sub || v.type));
      const mIdx = VMESH_IDX.get(meshKey);
      if (mIdx === undefined) continue;

      const sClamp = (v.spbu || v.portal) ? 0 : Math.max(0, Math.min(v.e.pl.L, v.s));
      const roadSlope = (!wreck && !v.spbu && !v.portal && v.e.rd.yfn) ? THREE.MathUtils.clamp(Math.atan2(v.e.yat(Math.min(v.e.pl.L, sClamp + 1.5)) - v.e.yat(Math.max(0, sClamp - 1.5)), 3.0), -0.22, 0.22) : 0;
      const fy = wreck ? wreck.y : (v.spbu || v.portal) ? fySpbu : v.e.yat(sClamp);
      const vLocR = hasAnyRain ? rainAtSafe(px, pz) : 0;
      const drawCol = (v.type === 'moto' && vLocR > 0.16 && v.rainCol) ? v.rainCol : v.col;

      const isMoto = v.type === 'moto';
      const isBajaj = meshKey === 'bajajOrg' || meshKey === 'bajaj';
      const typeCode = isMoto ? 1 : v.type === 'bus' ? 2 : v.type === 'container' ? 3 : (v.type === 'coach' || v.type === 'truck') ? 4 : v.type === 'boxvan' ? 5 : isBajaj ? 6 : 0;
      const pitTot = wreck ? 0 : v.pit + roadSlope;

      const jumped = !v._hasSnap || Math.hypot(px - v._sX, pz - v._sZ) > 12.0;
      _trPool.pX[slot] = jumped ? px : v._sX;
      _trPool.pY[slot] = jumped ? fy : v._sY;
      _trPool.pZ[slot] = jumped ? pz : v._sZ;
      _trPool.pYaw[slot] = jumped ? v.ry : v._sYaw;
      _trPool.pPit[slot] = jumped ? pitTot : v._sPit;
      _trPool.pRol[slot] = jumped ? v.rol : v._sRol;
      _trPool.pBrk[slot] = jumped ? v.brake : v._sBrk;
      _trPool.pWheel[slot] = jumped ? (v.wheelPh || 0) : (v._sWheel || 0);

      _trPool.cX[slot] = px; _trPool.cY[slot] = fy; _trPool.cZ[slot] = pz;
      _trPool.cYaw[slot] = v.ry; _trPool.cPit[slot] = pitTot; _trPool.cRol[slot] = v.rol; _trPool.cBrk[slot] = v.brake;
      _trPool.cWheel[slot] = v.wheelPh || 0;
      if (wreck) {
        _trPool.cYaw[slot] = wreck.heading + wreck.yaw;
        _trPool.cPit[slot] = wreck.pitch || 0;
        _trPool.cRol[slot] = wreck.roll;
      }

      v._sX = px; v._sY = fy; v._sZ = pz; v._sYaw = _trPool.cYaw[slot]; v._sPit = _trPool.cPit[slot]; v._sRol = _trPool.cRol[slot]; v._sBrk = v.brake; v._sWheel = v.wheelPh || 0;

      let rearKind = 0, rx = px, ry2 = fy, rz = pz, rYaw = v.ry;
      if (v.type === 'bus' || v.type === 'container') {
        rearKind = v.type === 'bus' ? 1 : 2;
        const hitchL = v.type === 'bus' ? 9.8 : 8.35;
        const cabHitchOff = v.type === 'bus' ? 4.62 : 1.58;
        if (wreck) {
          wreckRearPose(wreck, px, fy, pz, wreck.heading + wreck.yaw, wreck.roll, _rearWreck);
          rx = _rearWreck.x; ry2 = _rearWreck.y; rz = _rearWreck.z; rYaw = _rearWreck.yaw;
        } else {
          ry2 = sampleArticulated(v, hitchL, _trAt2);
          stepArticulatedTrailer(jumped ? Math.atan2(-_trAt2[3], _trAt2[2]) : v._trYaw, px, pz, v.ry, v.v, Math.max(0.001, dt), hitchL, _trArtOut, cabHitchOff);
          v._trYaw = _trArtOut.yaw;
          rx = _trArtOut.x; rz = _trArtOut.z; rYaw = _trArtOut.yaw;
        }
      }
      _trPool.hasRear[slot] = rearKind;
      if (rearKind > 0) {
        const rJump = jumped || !v._hasRearSnap || Math.hypot(rx - v._sRX, rz - v._sRZ) > 12.0;
        _trPool.pRX[slot] = rJump ? rx : v._sRX;
        _trPool.pRY[slot] = rJump ? ry2 : v._sRY;
        _trPool.pRZ[slot] = rJump ? rz : v._sRZ;
        _trPool.pRYaw[slot] = rJump ? rYaw : v._sRYaw;
        _trPool.cRX[slot] = rx; _trPool.cRY[slot] = ry2; _trPool.cRZ[slot] = rz; _trPool.cRYaw[slot] = rYaw;
        v._sRX = rx; v._sRY = ry2; v._sRZ = rz; v._sRYaw = rYaw;
        v._hasRearSnap = true;
      }
      v._hasSnap = true;

      _trPool.meshIdx[slot] = mIdx;
      _trPool.vehTypeCode[slot] = typeCode;
      _trPool.colR[slot] = drawCol.r; _trPool.colG[slot] = drawCol.g; _trPool.colB[slot] = drawCol.b;
      const trC = v.trailerCol || CONTAINER_PALETTE[0];
      _trPool.trColR[slot] = trC.r; _trPool.trColG[slot] = trC.g; _trPool.trColB[slot] = trC.b;
      if (wreck) {
        const soot = Math.min(.62, .1 + wreck.power * .45);
        _trPool.colR[slot] = drawCol.r * (1 - soot) + .094 * soot;
        _trPool.colG[slot] = drawCol.g * (1 - soot) + .063 * soot;
        _trPool.colB[slot] = drawCol.b * (1 - soot) + .048 * soot;
        _trPool.trColR[slot] = trC.r * (1 - soot) + .094 * soot;
        _trPool.trColG[slot] = trC.g * (1 - soot) + .063 * soot;
        _trPool.trColB[slot] = trC.b * (1 - soot) + .048 * soot;
      }
      _trPool.speed[slot] = v.v;
      _trPool.roadSlope[slot] = roadSlope;
      _trPool.dwellGlow[slot] = v.dwellGlow || 0;
      _trPool.busRow[slot] = v.busRow || 0;
      _trPool.contRow[slot] = v.contRow || 0;
      _trPool.fleetRow[slot] = v.fleetRow >= 0 ? v.fleetRow : -1;

      const hId = (((v.uid * 2654435761) >>> 0) % 10000) * 0.0001;
      _trPool.hId[slot] = hId;
      const inUnderpass = fy < -0.45 || !!(v.e && v.e.r && v.e.r.underpass);
      const turnSig = v._turnSig || 0;
      const wantHead = !wreck && writeReal && (headEnvOn || vLocR > 0.16 || inUnderpass || Math.abs(turnSig) > 0.25);
      const wantTail = !wreck && writeReal && (wantHead || (v.brake || 0) > 0.18 || Math.abs(turnSig) > 0.25);
      const wantSpray = sprayOn && !isMoto && !inUnderpass && v.v > 3.0 && (vLocR > 0.14 || wetGlobal > 0.30);
      const wantTrail = trailsOn && v.v > 2.0;
      const leadGap = v._leadGap != null ? v._leadGap : 99;
      const isHighBeam = !isMoto && !isBajaj && (headEnvOn || inUnderpass) && leadGap > 42 && v.v > 9.5 && hId > 0.55;
      _trPool.flags[slot] = (wantHead ? 1 : 0) | (wantSpray ? 2 : 0) | (wantTrail ? 4 : 0) | (wantTail ? 8 : 0) | (isHighBeam ? 16 : 0) | (inUnderpass ? 32 : 0) | (wreck ? 64 : 0);

      if (wantHead || wantTail) {
        const baseLen = isHeavyV ? 20.5 : isMoto ? 10.8 : isBajaj ? 12.0 : 17.5;
        /* Open-road high-beam (+36% throw) + physical leader-gap dipping/clipping (headlights illuminate car ahead, never X-ray through!) */
        const rawLen = baseLen * (isHighBeam ? 1.36 : 1.0);
        const bLen = leadGap < rawLen + 2.0 ? Math.max(4.2, Math.min(rawLen, leadGap + 1.8)) : rawLen;
        _trPool.headLen[slot] = bLen;
        let headSlope = roadSlope, tailSlope = roadSlope;
        if (!v.spbu && v.e.rd.yfn) {
          const sAhead = Math.min(v.e.pl.L, sClamp + bLen * 0.55), dsA = sAhead - sClamp;
          if (dsA > 1.5) headSlope = THREE.MathUtils.clamp(Math.atan2(v.e.yat(sAhead) - fy, dsA), -0.22, 0.22);
          const sBehind = Math.max(0, sClamp - 3.0), dsB = sClamp - sBehind;
          if (dsB > 1.0) tailSlope = THREE.MathUtils.clamp(Math.atan2(ry2 - v.e.yat(sBehind), dsB), -0.22, 0.22);
        }
        _trPool.headSlope[slot] = headSlope;
        _trPool.tailSlope[slot] = tailSlope;
        const hK = (((v.uid * 2246822519) >>> 0) % 10000) * 0.0001;
        const kelvin = (meshKey === 'evMicro' || meshKey === 'patwal' || meshKey === 'ambulance' || meshKey === 'suv' || meshKey === 'mpvLux' || meshKey === 'sedan' || meshKey === 'motoSport')
          ? (0.62 + hK * 0.38)
          : (isHeavyV || meshKey === 'boxvan' || meshKey === 'angkot' || meshKey === 'mikro' || isBajaj || meshKey === 'motoCargo')
            ? (0.04 + hK * 0.44)
            : (0.24 + hK * 0.72);
        const baseHMode = (isMoto || isBajaj) ? 0.0 : isHeavyV ? 1.0 : 0.5;
        _trPool.hMode[slot] = baseHMode + (isHighBeam ? 2.0 : 0.0);
        _trPool.tMode[slot] = isMoto ? 0.0 : isBajaj ? 0.25 : isHeavyV ? 1.0 : 0.5;
        _trPool.kelvin[slot] = kelvin;
        _trPool.turnSig[slot] = turnSig;
        _trPool.emFlag[slot] = meshKey === 'patwal' ? 1.0 : meshKey === 'truckFire' ? 1.5 : meshKey === 'ambulance' ? 2.0 : (turnSig > 1.5 ? 0.80 : turnSig * 0.4);
      }
      if (wreck) _trPool.headSlope[slot] = wreck.base;
      _trPool.count = slot + 1;
    }

    if (dt === 0) interpolateTraffic(1.0);
    return VEH.length;
  }

  /**
   * 60/120 Hz Zero-Allocation Render Interpolation for ALL visible vehicles, articulated buses,
   * 40ft container trailers, headlights/taillights, tire spray, ground shadows, & parked vehicles.
   */
  function interpolateTraffic(alpha = 1.0) {
    const { CAM, ENV } = ctx;
    _trAlphaLast = alpha;
    const {
      writeReal, beamsOn, trailsOn, sprayOn,
      showBusDecals, showContDecals, showFleetDecals,
      shDay, shOffUX, shOffUZ,
    } = _trRenderMeta;

    for (let i = 0; i < VMESH_KEYS.length; i++) _trCounts[VMESH_KEYS[i]] = 0;
    const counts = _trCounts, M = _trM, Q = _trQ, Y = _trY, Pv = _trP, S = _trS;
    if (writeReal) fleetLivery.reset();

    let nbH = 0, nbT = 0, nt = 0, nsp = 0, nsh = 0;
    const n = _trPool.count;
    const fS = _trFront, rS = _trRear;
    /* Bounded beam budget for mobile & macro zoom-out (zero fill-rate collapse!) */
    const beamCap = CFG.mobileLite ? Math.min(BEAM_MAX, CAM.cur.zoom < 0.75 ? 240 : 480) : BEAM_MAX;

    for (let i = 0; i < n; i++) {
      _trPool.sampleFrontInto(i, alpha, fS);
      const flags = _trPool.flags[i];
      const wrecked = (flags & 64) !== 0;
      const needHead = beamsOn && (flags & 1) !== 0 && nbH < beamCap;
      const needTail = beamsOn && (flags & 8) !== 0 && nbT < beamCap;
      const needSpray = sprayOn && (flags & 2) !== 0 && nsp < SPRAY_MAX;
      const needTrail = trailsOn && (flags & 4) !== 0 && nt < BEAM_MAX;
      if (!writeReal && !needHead && !needTail && !needTrail) continue;

      const meshKey = VMESH_KEYS[_trPool.meshIdx[i]];
      const im = VMESH[meshKey];
      const typeCode = _trPool.vehTypeCode[i];
      const isMoto = typeCode === 1;
      const isBus = typeCode === 2;
      const isCont = typeCode === 3;
      const isHeavy = isBus || isCont || typeCode === 4;
      const isBajaj = typeCode === 6;
      const vHid = _trPool.hId[i];

      _qa.setFromAxisAngle(Y, fS.yaw);
      _qb.setFromAxisAngle(_zA, fS.pit);
      _qc.setFromAxisAngle(_xA, fS.rol);
      Q.copy(_qa).multiply(_qb).multiply(_qc);

      if (writeReal && im && counts[meshKey] < im.instanceMatrix.count) {
        const k = counts[meshKey]++;
        Pv.set(fS.x, fS.y, fS.z); S.setScalar(1);
        M.compose(Pv, Q, S);
        im.setMatrixAt(k, M);
        _trDrawCol.setRGB(_trPool.colR[i], _trPool.colG[i], _trPool.colB[i]);
        im.setColorAt(k, _trDrawCol);
        im.geometry.attributes.aBrake.array[k] = wrecked ? -1.0 : fS.brk;
        im.geometry.attributes.aVehId.array[k] = vHid;
        im.geometry.attributes.aWheel.array[k] = fS.wheel || 0;
        if (isBus && showBusDecals) tjLivery.updateBusFront(k, M, _trPool.busRow[i], _trPool.dwellGlow[i]);
        if (showFleetDecals && _trPool.fleetRow[i] >= 0) fleetLivery.push(meshKey, M, _trPool.fleetRow[i]);
        if (nsh < VEH_SH_MAX) {
          const sd = VEH_SH_DIM[meshKey] || VEH_SH_DIM.car;
          _qa.setFromAxisAngle(Y, fS.yaw); _qa.multiply(_qb);
          BP.set(fS.x + shOffUX * sd[2] * 0.45, (wrecked ? _trPool.headSlope[i] : fS.y) + 0.032, fS.z + shOffUZ * sd[2] * 0.45);
          BS.set(sd[0] * (1 + shDay * 0.10), 1, sd[1] * (1 + shDay * 0.10));
          BM.compose(BP, _qa, BS); vehShadowMesh.setMatrixAt(nsh++, BM);
        }
      }

      const fTx = Math.cos(fS.yaw), fTz = -Math.sin(fS.yaw);
      let tailX = fS.x, tailY = fS.y, tailZ = fS.z, tailYaw = fS.yaw, tailTx = fTx, tailTz = fTz;
      const rearKind = _trPool.hasRear[i];
      if (rearKind > 0) {
        _trPool.sampleRearInto(i, alpha, rS);
        tailX = rS.x; tailY = rS.y; tailZ = rS.z; tailYaw = rS.yaw;
        tailTx = Math.cos(rS.yaw); tailTz = -Math.sin(rS.yaw);
        if (writeReal) {
          if (rearKind === 1 && counts.busR < VMESH.busR.instanceMatrix.count) {
            const kr = counts.busR++, imR = VMESH.busR;
            _qa.setFromAxisAngle(Y, rS.yaw); _qa.multiply(_qb); if (wrecked) _qa.multiply(_qc);
            Pv.set(rS.x, rS.y, rS.z); S.setScalar(1); M.compose(Pv, _qa, S);
            _trDrawCol.setRGB(_trPool.colR[i], _trPool.colG[i], _trPool.colB[i]);
            imR.setMatrixAt(kr, M); imR.setColorAt(kr, _trDrawCol);
            imR.geometry.attributes.aBrake.array[kr] = wrecked ? -1.0 : fS.brk;
            imR.geometry.attributes.aVehId.array[kr] = vHid;
            imR.geometry.attributes.aWheel.array[kr] = fS.wheel || 0;
            if (showBusDecals) tjLivery.updateBusRear(kr, M, _trPool.busRow[i], _trPool.dwellGlow[i]);
            if (nsh < VEH_SH_MAX) {
              const sd = VEH_SH_DIM.busR;
              BP.set(rS.x + shOffUX * sd[2] * 0.45, (wrecked ? _trPool.headSlope[i] : rS.y) + 0.032, rS.z + shOffUZ * sd[2] * 0.45);
              BS.set(sd[0] * (1 + shDay * 0.10), 1, sd[1] * (1 + shDay * 0.10));
              BM.compose(BP, _qa, BS); vehShadowMesh.setMatrixAt(nsh++, BM);
            }
            if (counts.busJoint < VMESH.busJoint.instanceMatrix.count) {
              const kj = counts.busJoint++, imJ = VMESH.busJoint;
              const fRearX = fS.x - fTx * 4.62, fRearZ = fS.z - fTz * 4.62;
              const rFrontX = rS.x + tailTx * 4.48, rFrontZ = rS.z + tailTz * 4.48;
              const jdx = fRearX - rFrontX, jdz = fRearZ - rFrontZ;
              const jLen = Math.hypot(jdx, jdz);
              _qa.setFromAxisAngle(Y, jLen > 0.05 ? Math.atan2(-jdz, jdx) : fS.yaw); _qa.multiply(_qb); if (wrecked) _qa.multiply(_qc);
              Pv.set((fRearX + rFrontX) * 0.5, (fS.y + rS.y) * 0.5, (fRearZ + rFrontZ) * 0.5);
              S.set(Math.max(0.36, Math.min(2.2, jLen + 0.30)), 1, 1);
              M.compose(Pv, _qa, S);
              imJ.setMatrixAt(kj, M); imJ.setColorAt(kj, _trDrawCol);
              imJ.geometry.attributes.aBrake.array[kj] = wrecked ? -1 : 0;
              imJ.geometry.attributes.aVehId.array[kj] = vHid;
            }
          } else if (rearKind === 2 && counts.semiTrailer < VMESH.semiTrailer.instanceMatrix.count) {
            const kr = counts.semiTrailer++, imR = VMESH.semiTrailer;
            _qa.setFromAxisAngle(Y, rS.yaw); _qa.multiply(_qb); if (wrecked) _qa.multiply(_qc);
            Pv.set(rS.x, rS.y, rS.z); S.setScalar(1); M.compose(Pv, _qa, S);
            _trTrailCol.setRGB(_trPool.trColR[i], _trPool.trColG[i], _trPool.trColB[i]);
            imR.setMatrixAt(kr, M); imR.setColorAt(kr, _trTrailCol);
            imR.geometry.attributes.aBrake.array[kr] = wrecked ? -1.0 : fS.brk;
            imR.geometry.attributes.aVehId.array[kr] = vHid;
            imR.geometry.attributes.aWheel.array[kr] = fS.wheel || 0;
            if (showContDecals) contLivery.updateTrailer(kr, M, _trPool.contRow[i]);
            if (nsh < VEH_SH_MAX) {
              const sd = VEH_SH_DIM.semiTrailer;
              BP.set(rS.x + shOffUX * sd[2] * 0.45, (wrecked ? _trPool.headSlope[i] : rS.y) + 0.032, rS.z + shOffUZ * sd[2] * 0.45);
              BS.set(sd[0] * (1 + shDay * 0.10), 1, sd[1] * (1 + shDay * 0.10));
              BM.compose(BP, _qa, BS); vehShadowMesh.setMatrixAt(nsh++, BM);
            }
          }
        }
      }

      const isLongBus = meshKey === 'busCoach' || meshKey === 'busDouble' || meshKey === 'busSingle';
      if (needSpray) {
        const spLen = THREE.MathUtils.clamp(_trPool.speed[i] * 0.62, 2.2, 7.2);
        const spWid = isHeavy ? 2.9 : typeCode === 5 ? 2.3 : 2.1;
        const spOff = isCont ? 6.1 : isLongBus ? 5.6 : isBus ? 4.4 : typeCode === 4 ? 4.0 : typeCode === 5 ? 2.5 : 2.0;
        _qa.setFromAxisAngle(Y, tailYaw);
        BP.set(tailX - tailTx * (spOff + spLen * 0.45), tailY + 0.34, tailZ - tailTz * (spOff + spLen * 0.45));
        BS.set(spLen, 1, spWid); BM.compose(BP, _qa, BS); sprayMesh.setMatrixAt(nsp++, BM);
      }

      if (needHead) {
        const bLen = _trPool.headLen[i] || (isHeavy ? 20.5 : isMoto ? 10.8 : isBajaj ? 12.0 : 17.5);
        const bWid = isHeavy ? 8.8 : isMoto ? 4.0 : isBajaj ? 4.8 : 8.0;
        const hOff = isLongBus ? 5.65 : isBus ? 4.76 : isCont ? 2.88 : typeCode === 4 ? 3.96 : typeCode === 5 ? 2.44 : isMoto ? 0.84 : isBajaj ? 1.36 : (meshKey === 'hatch' || meshKey === 'evMicro') ? 1.86 : 2.18;
        const headSlope = _trPool.headSlope[i];
        _qa.setFromAxisAngle(Y, fS.yaw);
        if (headSlope !== 0) { _qb.setFromAxisAngle(_zA, headSlope); _qa.multiply(_qb); }
        const hDist = hOff + bLen * 0.5;
        BP.set(fS.x + fTx * hDist, fS.y + 0.07 + (headSlope !== 0 ? Math.sin(headSlope) * hDist : 0), fS.z + fTz * hDist);
        BS.set(bLen, 1, bWid); BM.compose(BP, _qa, BS); headBeams.setMatrixAt(nbH, BM);
        const m4 = nbH * 4;
        headMetaAttr.array[m4] = vHid;
        headMetaAttr.array[m4 + 1] = _trPool.hMode[i];
        headMetaAttr.array[m4 + 2] = _trPool.kelvin[i];
        headMetaAttr.array[m4 + 3] = _trPool.emFlag[i];
        nbH++;
      }
      if (needTail) {
        const tOff = isCont ? 6.10 : isLongBus ? 5.65 : isBus ? 4.60 : typeCode === 4 ? 4.08 : typeCode === 5 ? 2.48 : isMoto ? 0.92 : isBajaj ? 1.30 : (meshKey === 'hatch' || meshKey === 'evMicro') ? 1.86 : 2.20;
        const tLen = (isHeavy ? 4.6 : isMoto ? 2.7 : 3.8) * (1 + fS.brk * 0.52 + U.uWet.value * 0.52);
        const tWid = (isHeavy ? 4.8 : isMoto ? 2.4 : 4.2) * (1 + fS.brk * 0.16);
        const tailSlope = _trPool.tailSlope[i];
        _qa.setFromAxisAngle(Y, tailYaw);
        if (tailSlope !== 0) { _qb.setFromAxisAngle(_zA, tailSlope); _qa.multiply(_qb); }
        const tDist = tOff + tLen * 0.5;
        BP.set(tailX - tailTx * tDist, tailY + 0.07 - (tailSlope !== 0 ? Math.sin(tailSlope) * tDist : 0), tailZ - tailTz * tDist);
        BS.set(tLen, 1, tWid); BM.compose(BP, _qa, BS); tailBeams.setMatrixAt(nbT, BM);
        const m4 = nbT * 4;
        tailMetaAttr.array[m4] = vHid;
        tailMetaAttr.array[m4 + 1] = _trPool.tMode[i];
        tailMetaAttr.array[m4 + 2] = _trPool.turnSig[i];
        tailMetaAttr.array[m4 + 3] = fS.brk;
        nbT++;
      }

      if (needTrail) {
        const tLen = Math.min(18, Math.max(3.0, _trPool.speed[i] * (U.uNight.value > 0.35 ? 1.45 : 1.05)));
        const tWid = isHeavy ? 2.4 : isMoto ? 0.85 : 1.65;
        const hOff = isCont ? 6.2 : isLongBus ? 5.65 : isBus ? 5.2 : typeCode === 4 ? 4.0 : typeCode === 5 ? 2.5 : isMoto ? 1.0 : 2.2;
        BP.set(tailX - tailTx * (hOff + tLen * 0.5), tailY + (isMoto ? 0.55 : 0.72), tailZ - tailTz * (hOff + tLen * 0.5));
        BS.set(tLen, 1, tWid); BM.compose(BP, Q, BS); animeTrails.setMatrixAt(nt++, BM);
      }
    }

    const hCnt = beamsOn ? nbH : 0, tCnt = beamsOn ? nbT : 0;
    headBeams.count = hCnt; headBeams.visible = hCnt > 0;
    tailBeams.count = tCnt; tailBeams.visible = tCnt > 0;
    if (hCnt > 0) { _uploadRange(headBeams.instanceMatrix, hCnt); _uploadRange(headMetaAttr, hCnt); }
    if (tCnt > 0) { _uploadRange(tailBeams.instanceMatrix, tCnt); _uploadRange(tailMetaAttr, tCnt); }
    sprayMesh.visible = sprayOn && nsp > 0; sprayMesh.count = sprayOn ? nsp : 0; if (sprayMesh.visible) _uploadRange(sprayMesh.instanceMatrix, nsp);
    vehShadowMesh.visible = writeReal && nsh > 0; vehShadowMesh.count = writeReal ? nsh : 0; if (vehShadowMesh.visible) _uploadRange(vehShadowMesh.instanceMatrix, nsh);
    animeTrails.visible = trailsOn && nt > 0; animeTrails.count = trailsOn ? nt : 0; if (animeTrails.visible) _uploadRange(animeTrails.instanceMatrix, nt);
    if (writeReal) {
      /* Dynamic parked wrecks still render in VMESH; static parked vehicles use dirty-flagged PARK_MESH! */
      const parkedWrecks = ctx.disaster?.vehicleWrecks?.parked;
      const nParkWrecks = parkedWrecks ? parkedWrecks.length : 0;
      if (CAM.cur.zoom >= 0.9 && nParkWrecks > 0) {
        for (let wi = 0; wi < nParkWrecks; wi++) {
          const p = parkedWrecks[wi];
          const w = p._wreck;
          if (w && !w.absorbed && inView(w.x + w.ox, w.z + w.oz, 8)) {
            const vKey = p.kind?.startsWith('moto') ? 'motoParked' : VMESH[p.kind] ? p.kind : 'car';
            _drawParkedInto(VMESH[vKey], counts, vKey, p, w, showFleetDecals);
          }
        }
      }

      /* Dirty-flagged static parked vehicles: rebuild & upload ONLY when lots/wrecks/ojol/padded viewport change! */
      const parkList = ctx.WORLD_ANCHORS?.parkedVehicles;
      const parkLen = parkList ? parkList.length : 0;
      const parkShow = parkLen > 0 && CAM.cur.zoom >= (_parkState.shown ? 0.72 : 0.82);
      _parkState.shown = parkShow;
      if (!parkShow) {
        for (let i = 0; i < PARK_KEYS.length; i++) {
          const pm = PARK_MESH[PARK_KEYS[i]];
          if (pm.visible) { pm.visible = false; pm.count = 0; }
        }
      } else {
        const _parkGrid = syncParkedGrid(parkList);
        const ojolFrac = CITY_SCHED.ojolK ?? 0.85;
        const ojolBucket = Math.round(ojolFrac * 20);
        const outOfPad = VIEW.x0 < _parkState.cacheX0 || VIEW.x1 > _parkState.cacheX1
          || VIEW.z0 < _parkState.cacheZ0 || VIEW.z1 > _parkState.cacheZ1;
        const needParkRebuild = _parkState.dirty || outOfPad || parkLen !== _parkState.lastLen
          || ojolBucket !== _parkState.lastOjol || nParkWrecks > 0;
        if (needParkRebuild) {
          _parkState.dirty = false;
          _parkState.lastLen = parkLen;
          _parkState.lastOjol = ojolBucket;
          const padM = 180;
          _parkState.cacheX0 = VIEW.x0 - padM;
          _parkState.cacheX1 = VIEW.x1 + padM;
          _parkState.cacheZ0 = VIEW.z0 - padM;
          _parkState.cacheZ1 = VIEW.z1 + padM;
          _parkState.fleetCache.length = 0;
          for (let i = 0; i < PARK_KEYS.length; i++) _parkCounts[PARK_KEYS[i]] = 0;
          if (_parkGrid.size) {
            const px0 = Math.floor((_parkState.cacheX0 - 20) / 240), px1 = Math.floor((_parkState.cacheX1 + 20) / 240);
            const pz0 = Math.floor((_parkState.cacheZ0 - 20) / 240), pz1 = Math.floor((_parkState.cacheZ1 + 20) / 240);
            for (let gx = px0; gx <= px1; gx++) {
              for (let gz = pz0; gz <= pz1; gz++) {
                const cell = _parkGrid.get(((gx + 1024) << 12) | (gz + 1024));
                if (!cell) continue;
                for (let ci = 0; ci < cell.length; ci++) {
                  const p = cell[ci];
                  if (p.x < _parkState.cacheX0 - 8 || p.x > _parkState.cacheX1 + 8 || p.z < _parkState.cacheZ0 - 8 || p.z > _parkState.cacheZ1 + 8) continue;
                  if (p._wreck || (p.isOjolStand && ((ci * 0.6180339) % 1) > ojolFrac)) continue;
                  const vKey = p.kind?.startsWith('moto') ? 'motoParked' : PARK_MESH[p.kind] ? p.kind : 'car';
                  _drawParkedInto(PARK_MESH[vKey], _parkCounts, vKey, p, null, _parkState.fleetCache);
                }
              }
            }
          }
          for (let i = 0; i < PARK_KEYS.length; i++) {
            const t = PARK_KEYS[i], pm = PARK_MESH[t], c = _parkCounts[t] || 0;
            pm.count = c;
            pm.visible = c > 0;
            if (c > 0) {
              _uploadRange(pm.instanceMatrix, c);
              if (pm.instanceColor) _uploadRange(pm.instanceColor, c);
              _uploadRange(pm.geometry.attributes.aVehId, c);
            }
          }
          _parkState.uploads++;
        } else {
          for (let i = 0; i < PARK_KEYS.length; i++) {
            const pm = PARK_MESH[PARK_KEYS[i]];
            pm.visible = pm.count > 0;
          }
        }
        if (showFleetDecals && _parkState.fleetCache.length) {
          const fc = _parkState.fleetCache;
          for (let fi = 0; fi < fc.length; fi++) {
            const item = fc[fi];
            const pm = PARK_MESH[item.key];
            if (!pm || item.idx >= pm.count) continue;
            pm.getMatrixAt(item.idx, M);
            fleetLivery.push(item.key, M, item.fleet);
          }
        }
      }

      for (let i = 0; i < VMESH_KEYS.length; i++) {
        const t = VMESH_KEYS[i], im = VMESH[t], c = counts[t] || 0;
        im.count = c;
        if (c > 0) {
          _uploadRange(im.instanceMatrix, c);
          if (im.instanceColor) _uploadRange(im.instanceColor, c);
          _uploadRange(im.geometry.attributes.aBrake, c);
          _uploadRange(im.geometry.attributes.aVehId, c);
          _uploadRange(im.geometry.attributes.aWheel, c);
        }
      }
    } else {
      for (let i = 0; i < PARK_KEYS.length; i++) {
        if (PARK_MESH[PARK_KEYS[i]].visible) PARK_MESH[PARK_KEYS[i]].visible = false;
      }
    }
    tjLivery.finalize(counts.bus, counts.busR, showBusDecals);
    contLivery.finalize(counts.semiTrailer, showContDecals);
    fleetLivery.finalize(showFleetDecals);
  }

  // Garis henti (Permenhub PM 49/2014: 0.38 m solid white thermoplastic bar at exact authoritative stopS!)
  {
    const Bs = new Buckets();
    const stopChunkKey = (x, z) => Math.floor((x - SX0) / 1680) + ',' + Math.floor((z - SZ0) / 1680);
    for (const e of EDGES) {
      if (!e.light || e.pl.L < 7.5) continue;
      const two = !e.r.o, half = two ? e.r.w * 0.5 : e.r.w, off = two ? e.r.w * 0.25 : 0;
      const sLine = Math.max(0.6, Math.min(e.pl.L - 1.2, e.light.stopS ?? (e.pl.L - 3.2)));
      const a = e.pl.at(Math.max(0.2, sLine - 0.19)), b = e.pl.at(Math.min(e.pl.L - 0.2, sLine + 0.19));
      const pl = new PL([[a[0] + a[3] * off, a[1] - a[2] * off], [b[0] + b[3] * off, b[1] - b[2] * off]]);
      Bs.add(stopChunkKey(a[0], a[1]), ribbon(pl, Math.max(1.2, half - 0.35), e.rd.y0 + 0.072, [half, 1, 0], [pl.L, 0], -1));
    }
    Bs.flush(groundMat(11));
  }

  window.__tollTrafficAudit = () => {
    const ids = new Set(['w509530222', 'w509530221', 'w406822995', 'w406822996', 'w406822997', 'w406822998', 'w828989547', 'w320156377', 'w164124676', 'w844134210']);
    let merak = 0, gtTomang = 0, allGates = 0, overlapCount = 0;
    const byRegion = { jakpus: 0, jakbar: 0, jaksel: 0 };
    const byType = {};
    const bySub = {};
    let avgFreeV = 0, freeN = 0, brakingN = 0, slowN = 0, meanV = 0;
    let pmVeh = 0, pmBraking = 0, pmVSum = 0, spbuIn = 0, spbuFuel = 0;
    for (let i = 0; i < VEH.length; i++) {
      const v = VEH[i], e = v.e;
      if (v.portal) { byType[v.type] = (byType[v.type] || 0) + 1; continue; }
      if (v.spbu) { spbuIn++; if (v.spbu.phase === 'FUEL') spbuFuel++; continue; }
      if (ids.has(e.r.id)) merak++;
      if (e.r.id === 'w828989547' || e.r.id === 'w320156377' || e.r.id === 'w164124676') gtTomang++;
      if (e.tollGates) allGates++;
      if (e.isPmCorridor && !e.isToll) { pmVeh++; pmVSum += v.v; if (v.brake > 0.45 || v.v < 2.2) pmBraking++; }
      byRegion[e.reg] = (byRegion[e.reg] || 0) + 1;
      byType[v.type] = (byType[v.type] || 0) + 1;
      bySub[v.sub || v.type] = (bySub[v.sub || v.type] || 0) + 1;
      if (v.brake > 0.5) brakingN++;
      if (v.v < 1.5) slowN++;
      meanV += v.v;
      if (v.v > 4) { avgFreeV += v.v; freeN++; }
    }
    for (let ei = 0; ei < EDGES.length; ei++) {
      const e = EDGES[ei];
      for (let li = 0; li < e.veh.length; li++) {
        const L = e.veh[li];
        for (let i = 0; i < L.length - 1; i++) {
          const a = L[i], b = L[i + 1];
          if (!_sameLaneBlocks(a, b)) continue;
          const gap = (b.s - VT[b.type].rear) - (a.s + VT[a.type].front);
          if (gap < -0.15) overlapCount++;
        }
      }
    }
    let dprPrecinctVeh = 0, dprPrecinctEdges = 0;
    for (let i = 0; i < VEH.length; i++) { const p = VEH[i].e?.pl?.at?.(VEH[i].s || 0); if (p && inDprPrecinct(p[0], p[1])) dprPrecinctVeh++; }
    for (let ei = 0; ei < EDGES.length; ei++) { const pl = EDGES[ei].pl; if (pl && pl.at) { const m = pl.at(pl.L * 0.5); if (inDprPrecinct(m[0], m[1])) dprPrecinctEdges++; } }
    return {
      dprPrecinctVeh, dprPrecinctEdges,
      slowN, meanV: VEH.length ? +(meanV / VEH.length).toFixed(2) : 0,
      totalVeh: VEH.length, vehCap: VEH_CAP, interpEnabled: true, interpPoolCount: _trPool.count,
      lastInterpAlpha: +_trAlphaLast.toFixed(3), motoDynamicFiltering: true,
      emergentOdActive: true, scriptedPulseRemoved: true, timeoutBypassRemoved: true,
      nonholonomicKinematics: {
        stationarySlipEvents: _kinTelemetry.stationarySlipEvents,
        maxStationaryLatSpeed: +_kinTelemetry.maxStationaryLatSpeed.toFixed(4),
        activeLaneChanges: _kinTelemetry.activeLaneChanges,
        totalLaneChanges: _kinTelemetry.totalLaneChanges,
        emergentOdScale: _kinTelemetry.emergentOdScale,
      },
      maxComfortJerk: +_trMaxJerk.toFixed(2),
      tollEntries: TOLL_ENTRY_E.length, arteryEntries: ARTERY_ENTRY_E.length, boundGateEdges: TOLL_GATE_EDGE_SET.size,
      merak, gtTomang, allGates, containers: byType.container || 0,
      byRegion, byType, bySub, overlapCount, brakingN,
      spatialPhysics: {
        ...spatialWorld.stats,
        ...spatialWorld.auditOverlaps(0.08),
      },
      semanticCurbs: ctx._semanticCurbStats || { feederEdges: 0, gateEdges: 0 },
      vehiclePortals: { ...vehiclePortals.stats, activePortalVeh: PORTAL_VEH.length },
      pedYieldStops: _pedYieldStops,
      visiblePoolCap: _trPool.cap,
      parkedBufferUploads: _parkState.uploads,
      trafficEvents: trafficEvents.getAuditSnapshot(),
      avgMovingKmh: freeN ? +(avgFreeV / freeN * 3.6).toFixed(1) : 0,
      jamK: +CITY_SCHED.jamK.toFixed(2), rush: +CITY_SCHED.rush.toFixed(2),
      rushPM: +CITY_SCHED.rushPM.toFixed(2), pulangKerja: +CITY_SCHED.pulangKerja.toFixed(2),
      pmCorridor: {
        veh: pmVeh,
        braking: pmBraking,
        avgKmh: pmVeh ? +(pmVSum / pmVeh * 3.6).toFixed(1) : 0,
      },
      spbu: {
        dockedStations: _spbuStats.dockedStations,
        activeInSpbu: spbuIn,
        liveFueling: spbuFuel,
        totalEntries: _spbuStats.totalEntries,
        totalExits: _spbuStats.totalExits,
      },
    };
  };

  /* Optional query-gated live telemetry panel (?trafficAudit=1): zero cost for normal users! */
  if (typeof location !== 'undefined' && /[?&]trafficAudit=1/.test(location.search)) {
    const box = document.createElement('div');
    box.id = 'trafficAuditBox';
    box.style.cssText = 'position:fixed;top:56px;right:12px;z-index:9999;background:rgba(10,14,20,0.88);color:#d7f5e3;font:11px/1.35 monospace;padding:8px 10px;border-radius:6px;max-width:360px;pointer-events:auto;';
    const jumpCam = (x, z, zoom = 3.2) => {
      if (!ctx.CAM) return;
      Object.assign(ctx.CAM.goal, { x, z, zoom });
      Object.assign(ctx.CAM.cur, { x, z, zoom });
      if (ctx.CAM.vel) for (const k in ctx.CAM.vel) ctx.CAM.vel[k] = 0;
    };
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;';
    const mkBtn = (id, label, bg, fn) => {
      const b = document.createElement('button');
      b.id = id; b.textContent = label;
      b.style.cssText = `padding:3px 6px;background:${bg};color:#fff;border:none;border-radius:4px;cursor:pointer;font:700 10px sans-serif;`;
      b.onclick = fn;
      btnRow.appendChild(b);
    };
    mkBtn('focusMcdThamrinBtn', 'McD Thamrin', '#d62828', () => jumpCam(-528, 348, 5.2));
    mkBtn('focusJpoSarinahBtn', 'JPO Sarinah', '#e07a16', () => jumpCam(-496, 456, 5.2));
    mkBtn('focusTanahAbangBtn', 'Tanah Abang', '#0f766e', () => jumpCam(-1818, -24, 3.0));
    mkBtn('focusSarinahBtn', 'Sarinah APILL', '#1f7a8c', () => jumpCam(-490, 374, 3.8));
    mkBtn('focusThamrinKsBtn', 'Thamrin×KS', '#2b9348', () => jumpCam(-497, -34, 3.8));
    mkBtn('focusHarmoniBtn', 'Harmoni', '#5a189a', () => jumpCam(-735, -1775, 3.2));
    mkBtn('focusCswBtn', 'CSW Hub', '#b81c74', () => jumpCam(-3221, 6215, 3.6));
    mkBtn('focusBundaranSnyBtn', 'Bundaran Sny', '#c86a1e', () => jumpCam(-3114, 5056, 2.7));
    mkBtn('focusTribecaBtn', 'Tribeca Park', '#1b8a4e', () => jumpCam(-4108, -700, 3.1));
    mkBtn('focusGsaBlvdBtn', 'CP / GSA Blvd', '#266d5e', () => jumpCam(-4175, -738, 2.05));
    mkBtn('focusPullmanBtn', 'Pullman CP', '#1d566b', () => jumpCam(-4154, -602, 2.7));
    mkBtn('focusMediteraniaBtn', 'Mediterania All', '#9e3e2c', () => jumpCam(-4308, -875, 1.38));
    mkBtn('focusPlazaSenayanBtn', 'Plaza Senayan', '#168d96', () => jumpCam(-3178, 4638, 2.75));
    mkBtn('focusSenayanCityBtn', 'Senayan City', '#594296', () => jumpCam(-3312, 4862, 2.25));
    mkBtn('focusSenayanGolfBtn', 'Senayan Golf', '#276b3b', () => jumpCam(-3410, 4440, 1.35));
    mkBtn('focusFairmontBtn', 'Fairmont/GBK', '#7d5a32', () => jumpCam(-3100, 4195, 2.2));
    mkBtn('focusSenayanWideBtn', 'Senayan All', '#1e4f68', () => jumpCam(-3285, 4495, 1.08));
    mkBtn('toggleAuditBodyBtn', 'Hide', '#444b54', () => {
      const hidden = pre.style.display === 'none';
      pre.style.display = hidden ? 'block' : 'none';
      document.getElementById('toggleAuditBodyBtn').textContent = hidden ? 'Hide' : 'Show';
    });
    mkBtn('focusLrtBtn', 'LRT Longspan', '#cc1c24', () => {
      const ra = window.__railAudit?.();
      const t = ra?.trains?.find(x => x.svc === 'lrt' && x.z > 4400) || ra?.trains?.find(x => x.svc === 'lrt');
      jumpCam(t ? t.x : 180, t ? t.z : 5600, 3.0);
    });
    mkBtn('focusLrtStnBtn', 'LRT Dukuh Atas', '#9c1820', () => jumpCam(-209, 2348, 3.4));
    mkBtn('focusBniBtn', 'BNI City / Sudirman', '#133163', () => jumpCam(-640, 2035, 3.0));
    mkBtn('focusJplBtn', 'Active JPL', '#c97a10', () => {
      const ra = window.__railAudit?.();
      const closed = ra?.jplList?.find(j => j.closed);
      jumpCam(closed ? closed.x : -2894, closed ? closed.z : 2234, 4.4);
    });
    mkBtn('focusMrtBtn', 'MRT Ramp / Blok M', '#0b4c8c', () => jumpCam(-3210, 5660, 3.4));
    mkBtn('focusContainerBtn', 'Container', '#007A3D', () => {
      const c = VEH.find(v => v.type === 'container' && v.e.isToll && v.s > 12) || VEH.find(v => v.type === 'container');
      if (c) { plAtExtInto(c.e.lanes[c.lane], c.s, _trAt); jumpCam(_trAt[0], _trAt[1], 4.5); }
    });
    const pre = document.createElement('pre');
    pre.id = 'trafficAuditPre';
    pre.style.cssText = 'margin:0;white-space:pre-wrap;word-break:break-word;max-height:320px;overflow:auto;';
    box.appendChild(btnRow);
    box.appendChild(pre);
    document.body.appendChild(box);
    setInterval(() => {
      try {
        const ta = window.__tollTrafficAudit ? window.__tollTrafficAudit() : null;
        const ap = window.__apillAudit ? window.__apillAudit() : null;
        const na = window.__npcAudit ? window.__npcAudit() : null;
        const ra = window.__railAudit ? window.__railAudit() : null;
        const railCompact = ra ? {
          corridors: ra.corridors.map(c => `${c.name}(${c.lenM}m)`),
          totalTrains: ra.totalTrains,
          activeByService: ra.activeByService,
          stations: ra.stations,
          jplCount: ra.jplCount,
          jplClosed: ra.jplClosed,
          jplList: ra.jplList,
        } : null;
        pre.textContent = JSON.stringify({ apill: ap, rail: railCompact, traffic: ta, npc: na }, null, 1);
      } catch (_) {}
    }, 1200);
  }

  Object.assign(ctx, {
    trafficHazards: { release: releaseVehicleLocks, forecourt: SPBU_VEH, sample: evalSpbuPathInto,
      detachBody, restoreBody,
      parkedGrid: syncParkedGrid, byUid: _vehByUid, chooseNext },
    trafficEvents,
    spatialWorld,
    tripBridge,
    PARK_MESH,
    BUS_E, CFD_EDGES, CITY_SCHED, DRIVE, DRIVE_E, EDGES, EDGE_TILES, EDGE_TILE_SZ, OJOL, SIGNALS, SIGP, SLAB_CLIP, VEH, VGEO, VIEW, VMESH, _isThamrinSudirman, _xA, beamGeo, canUseEdge, inView, interpolateTraffic, junctionController, junctionTopology, nkey, rainAtSafe, sigState, sprayMesh, stepTraffic, updView, vehMat
  });
}

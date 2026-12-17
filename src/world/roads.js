import { fitPemudaBusway, islandEnd as pemudaIslandEnd } from './pemuda-island-plan.js';
import { fitPlazaSalehRoad } from './streetscape/plaza-saleh-road.js';
import { theresiaBendWalk } from './streetscape/theresia-edge.js';
import { GAMBIR_PJ_ID, gambirPejambonLanding, isGambirPejambonXw } from './streetscape/gambir-public-plan.js';
import { prepareWismaMandiriAccess } from './streetscape/wisma-mandiri-access.js';
import { prepareBiPublic } from './streetscape/bi-public.js';
import { prepareMtaAccess } from './streetscape/mta-access.js';
import { prepareTubunWays, tubunJpoWalks, tubunJpoClear } from './streetscape/ks-tubun-public-plan.js';
import { prepareCakrawalaAccess } from './streetscape/cakrawala-access.js';
import { prepareMelatiSections } from './streetscape/melati-edges.js';
import { GBK_SOUTH_PLAZA } from './landmarks/gbk-south-plaza-plan.js';
import { prepareScbdGateways, idxY, idxCheeks, scbdFinish } from './streetscape/scbd-gateways.js';
import { prepareSudirmanFrontage } from './streetscape/sudirman-frontage.js';
import { createPacificLampGuard } from './streetscape/pacific-clearance.js';
import { preparePacificRoadEdges, fitPacificCrossing } from './streetscape/pacific-road-edges.js';
import { gunawarmanSection } from './streetscape/gunawarman-verges.js';
import { senopatiSection } from './streetscape/senopati-verges.js';
import { prepareScbdLoop } from './streetscape/scbd-loop.js';
import * as THREE from 'three';
import { prepareEastway, eastwayProfile, eastwaySlipSide, EASTWAY_EXIT } from './streetscape/scbd-eastway.js';
import { prepareSlipiWalks, slipiRamps, slipiSplitMask, unlinedSlipi } from './streetscape/slipi-walks.js';
import { prepareSlipiApproaches, slipiRise, slipiToll } from './streetscape/slipi-approaches.js';
import { EQUITY_WAY, registerParkCrossing } from './streetscape/scbd-park-crossings.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachCpuDropOnUpload, quantizeMobileGeometry } from './tile-stream-manager.js';
import { createRoadCorridorIndex, filletRoadPolyline, buildJunctionApronPolygon, solveBuswayCarriagewayGaps, solveDivergeGores } from './road-corridor-intel.js';
import { sudirmanBridgeElevation } from './arch/rail-station-frame.js';
import { prepareThamrinFrontage, fitThamrinWidth } from './streetscape/thamrin-frontage.js';
import { prepareCidengSections, cidengSection, cidengWalk, cidengNoPaint, prepareCidengEdges } from './streetscape/cideng-network.js';
import { APL_JPO, APL_DECK_WIDTH, aplJpoWalks, aplJpoClear } from './streetscape/apl-jpo.js';
import { SARINAH_JPO, sarinahBridge, normalizeSarinahBusway, HI_BUSWAYS } from './streetscape/sarinah-jpo.js';
import { GAMBIR_TRACK_IDS, gambirRailSurfaces, gambirRailGeometry } from './gambir-rail-deck.js';
import { trackBand, trackNeighbours } from './rail-pairs.js';
import { RAIL_SPAN } from '../disaster/rail-damage.js';
import { createRailCutView } from '../disaster/rail-damage-view.js';
import { solveCorridorLateralDedupe, getCorridorOwnership, registerRoadCorridorSurfaces } from './arch/corridor-ownership.js';

// The legacy 0.5 m extract cuts two OSM ways at X=-1185. The two halves
// round independently. Normalize to the PBF line at that X (Z=-1494.515
// and -1148.800 m); restore the Enclek IX junction omitted by simplification.
// Match the exact split records only. Never snap to the opposite carriageway.
export function repairPetojoRoadSeams(roads, q) {
  if (q !== 0.5) return;
  let east, west, ix, xivWest, xivEast;
  for (const r of roads) {
    if (r.y || r.ly || r.tn || r.underpass || !r.p) continue;
    switch (r.id) {
      case 'w749310656': east = r; break;
      case 'w749310656_w0': west = r; break;
      case 'w1369613260': ix = r; break;
      case 'w28934604_w0': xivWest = r; break;
      case 'w28934604': xivEast = r; break;
    }
  }
  if (east?.o === 1 && west?.o === 1 && east.p.length === 4 &&
      east.p[0] === -2180 && east.p[1] === -3024 && east.p[2] === -2370 && east.p[3] === -2990 &&
      west.p[0] === -2370 && west.p[1] === -2989) {
    const end = ix?.p.slice(-2);
    const join = end?.[0] === -2311 && end[1] === -3001 ? end : [];
    east.p = [...east.p.slice(0, 2), ...join, ...west.p.slice(0, 2)];
    east._pts = undefined;
  }
  if (xivWest?.p.at(-2) === -2370 && xivWest.p.at(-1) === -2298 &&
      xivEast?.p[0] === -2370 && xivEast.p[1] === -2299) {
    xivEast.p = [...xivWest.p.slice(-2), ...xivEast.p.slice(2)];
    xivEast._pts = undefined;
  }
}

// Interior OSM junctions must survive the same half-metre node key as traffic.
// Split the smoothing operation at Enclek IV, not the road or its feature ID.
export function filletGroundRoad(r, pts, mobileLite) {
  const opts = { roadW: r.w || 6, maxSteps: mobileLite ? 3 : 5, maxStepAngle: mobileLite ? 0.26 : 0.17 };
  const pins = r.id === 'w749501463' ? [[-1201.5, -1218]] : r._cidengJoin || r._scbdPins || r._garagePins || r._slipiPins || r._biPins;
  if (pins) {
    let start = 0;
    const out = [];
    for (let i = 1; i < pts.length - 1; i++) {
      if (!pins.some(([x, z]) => x === pts[i][0] && z === pts[i][1])) continue;
      out.push(...filletRoadPolyline(pts.slice(start, i + 1), opts).slice(0, -1));
      start = i;
    }
    if (start) return out.concat(filletRoadPolyline(pts.slice(start), opts));
  }
  return filletRoadPolyline(pts, opts);
}

// Petojo Enclek XIII (No. 23, Street View Aug 2024) is unpainted.
// For IV (No. 20, Apr 2025), the detail task lays only the narrow observed
// edge strips and a round sign; never draw a second, wider procedural set.
const ENCLEK_NO_AUTOPAINT = new Set(['w1109106082','w1108814694','w28934603']);
export const hasEnclekCustomPaint = id => ENCLEK_NO_AUTOPAINT.has(id);

// April 2025 street views: dashed centre on the two Melintang stretches.
// Bit 0 selects paint in ground.js only; direction and lane count stay on r.
export function solidCenterPaint(r) {
  if (r.id === EASTWAY_EXIT && r.underpass) return 1; // continuous white divider, still one-way
  return r.o || r.id === 'w749501463' || r.id === 'w1108814698' ? 0 : 1;
}

export async function initRoads(ctx) {
  const {
    Buckets, DX, GB, PICK, PL, Qd, REC, SX0, SX1, SZ0, SZ1, WATER_MESHES, addFeat, buildingMat, chunkKey, colorize, groundAttrs, groundMat, loaderSet, patch, pts2, rep, ribbon, scene, tick0, waterMat
  } = ctx;
const CH_ROAD = 840, roadChunkKey = (x, z) => Math.floor((x - SX0) / CH_ROAD) + ',' + Math.floor((z - SZ0) / CH_ROAD);
loaderSet('Jalan dan trotoar…', 0.26); await tick0();
/* tangga elevasi ketat anti z-fighting (jarak vertikal lebar ≥3-5 cm antar kelas + stagger prima 41 tingkat):
   lahan ≤0,15 < bantaran 0,155 < air 0,175 < trotoar disk 0,205 < trotoar 0,222..0,246 < pejalan kaki 0,265 < gang 0,305..0,32 < lokal 0,355..0,425 < sekunder 0,46..0,48 < arteri 0,515..0,54 < busway 0,585 < zebra cross 0,62+ */
const ROADCLS = { motorway: [0.572, 6, 'Jalan Tol'], motorway_link: [0.552, 5, 'Ramp Jalan Tol'], trunk: [0.532, 6, 'Jalan arteri utama'], trunk_link: [0.510, 5, 'Penghubung arteri'], primary: [0.488, 6, 'Jalan arteri'], primary_link: [0.466, 5, 'Penghubung arteri'], secondary: [0.444, 5, 'Jalan kolektor'], secondary_link: [0.422, 5, 'Penghubung kolektor'], tertiary: [0.400, 4, 'Jalan lokal'], tertiary_link: [0.380, 4, 'Penghubung lokal'],
  residential: [0.360, 3, 'Jalan permukiman'], unclassified: [0.340, 3, 'Jalan lingkungan'], living_street: [0.320, 2, 'Gang / jalan lingkungan'], service: [0.302, 2, 'Jalan akses'], busway: [0.592, 5, 'Jalur TransJakarta'],
  pedestrian: [0.286, 0, 'Area pejalan kaki'], cycleway: [0.278, 0, 'Jalur sepeda'], steps: [0.270, 0, 'Tangga'], footway: [0.262, 0, 'Jalur pejalan kaki'], path: [0.252, 0, 'Jalan setapak'] };
const SIDEWALK = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'primary_link', 'secondary_link']);
const mLiteRoad = !!ctx.CFG?.mobileLite;
const PODOMORO_WIDE_SERVICE_IDS = new Set(['w453251089', 'w453465626', 'w1510396954', 'w1510396953', 'w1502558094', 'w1502558095', 'w800662227', 'w1042877697']);
const CP_MTA_CONNECTOR_IDS = new Set(['w453251099', 'w453254620', 'w277748729']);
const MTA_HUBLIFE_DUAL_IDS = new Set(['w1091398748', 'w785810161', 'w785810160', 'w842908050']);
const ROAD_JN = new Map(); /* simpul simpang (diisi di blok aspal simpang, dibaca lagi oleh filter lampu PJU di blok terpisah) */
/* Busway-to-carriageway gap fill samples [x, z, reach]: the strip is asphalt now, so PJU poles planted on it are dropped. */
const GAP_FILL_CELL = 16, GAP_FILL_GRID = new Map(); /* filled in the road build, read by the PJU lamp filter */
const addGapFill = (x, z, reach) => {
  const gk = Math.floor(x / GAP_FILL_CELL) * 8192 + Math.floor(z / GAP_FILL_CELL);
  let arr = GAP_FILL_GRID.get(gk);
  if (!arr) GAP_FILL_GRID.set(gk, arr = []);
  arr.push(x, z, reach);
};
const onGapFill = (x, z) => {
  const gx = Math.floor(x / GAP_FILL_CELL), gz = Math.floor(z / GAP_FILL_CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const arr = GAP_FILL_GRID.get((gx + a) * 8192 + gz + b);
    if (!arr) continue;
    for (let k = 0; k < arr.length; k += 3) if (Math.hypot(arr[k] - x, arr[k + 1] - z) < Math.max(arr[k + 2], 1.4)) return true;
  }
  return false;
};
const ROADS = [], LAMPS = [], PIERS = [], JPO_CLEAR = [], KALI_PARAPETS = [], TOMANG_PARAPETS = [], BUSWAY_MCB = [], FLY_DECKS = [], RAMP = 45;
const TOMANG_UP_IDS = new Set(['w762108343', 'w164123508', 'w560008525', 'w164123498']);
const TOMANG_UP_GORE_ID = 'w164123499';
const TOMANG_UP_BUSWAY_ID = 'w722458805';
const TOMANG_UP_DATA = {};
const SCBD_UP_DATA = {};

const TA_UP_IDS = new Set(['w28799333', 'w28908093', 'w491571572', 'w491571568', 'w28908097', 'w28908096']);
const TA_UP_FRONTAGE_IDS = new Set(['w1488075785', 'w1085237646', 'w343646318', 'w744784484', 'w1253516219', 'w742767568', 'w344669293']);
const TA_UP_SLIP_IDS = new Set([
  'w343646328', 'w344669294', 'w344669533', 'w1085237646',
  'w1527667371', 'w1527667372', 'w1527667373', 'w1527667374', 'w1527667375', 'w1527667376',
  'w343646316', 'w18582645', 'w1035040379', 'w1527667369', 'w1527667370',
  'w1085237645', 'w1100669609', 'w1252511142', 'w1035040380', 'w1035095748',
  'w732483166', 'w762071391', 'w1490774397', 'w1532930874', 'w636067318',
  'w1487791747', 'w1487791748',
]);
const TA_DEMOTE_GROUND_IDS = new Set([
  'w1035077767', // Blok B SW parking perimeter lane (was falsely promoted to 6.5m floating flyover!)
  'w343646316', 'w343646328', 'w344669294', 'w344669533', // Surface crossings/U-turns at grade OVER Underpass Tanah Abang
  'w497048618', 'w497048620', // Covered drain culvert on Jl. Kebon Jati (no open river underneath)
  'w1376019442', 'w1457110620', // 1.5m kampung alley drain culverts
  'w492944982', 'w492945069', 'w498494944', 'w498494946', 'w491571693', 'w558766551', 'w558767433', // Tanah Abang / Kebon Melati drain culverts
  'w1101674519', // Sudirman Park internal service loop (was falsely elevated to 6.5m)
]);
const TA_UP_DATA = {};
const TOMANG_BRANDED_PIER_IDS = new Set(['w320149214', 'w320149211', 'w560008527']);
/* 3D elevation-aware parallel-flyover detector (spatial-hashed 48m grid + |ySelf - yOther| < 2.2m!) */
const FLY_GRID = new Map(), FG_CELL = 48;
const indexFlyDeck = fs => {
  const p = fs.pl.p, pad = fs.hw + 2;
  for (let j = 0; j < p.length - 1; j++) {
    const a = p[j], b = p[j + 1];
    const x0 = Math.floor((Math.min(a[0], b[0]) - pad) / FG_CELL), x1 = Math.floor((Math.max(a[0], b[0]) + pad) / FG_CELL);
    const z0 = Math.floor((Math.min(a[1], b[1]) - pad) / FG_CELL), z1 = Math.floor((Math.max(a[1], b[1]) + pad) / FG_CELL);
    const seg = [a[0], a[1], b[0], b[1], fs.pl.c[j], fs.pl.c[j + 1], fs.hw, fs.id, fs.yfn];
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const k = gx + ',' + gz; let arr = FLY_GRID.get(k); if (!arr) { arr = []; FLY_GRID.set(k, arr); } arr.push(seg);
    }
  }
};
const nearParallelFly3D = (mx, mz, my, selfId) => {
  const gx = Math.floor(mx / FG_CELL), gz = Math.floor(mz / FG_CELL);
  const arr = FLY_GRID.get(gx + ',' + gz);
  if (!arr) return false;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i]; if (s[7] === selfId) continue;
    const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((mx - s[0]) * dx + (mz - s[1]) * dz) / l2));
    if (Math.hypot(s[0] + dx * u - mx, s[1] + dz * u - mz) < s[6] - 0.15) {
      const yOther = s[8](s[4] + (s[5] - s[4]) * u);
      if (Math.abs(yOther - my) < 1.15) return true;
    }
  }
  return false;
};
/* Seluruh 4 lajur sejajar Jembatan Tomang Raya (2 lajur utama + 2 lajur busway tengah) menyatu sebagai 1 lengkung cembung seamless TANPA pembatas/dinding di tengah! */
const TOMANG_BRIDGE_IDS = new Set(['w28225267', 'w28225269', 'w1239781890', 'w493606858']);
const TOMANG_OUTER_IDS = new Set(['w28225267', 'w28225269']);
/* Jembatan Overpass Jl. Jenderal Sudirman & TransJakarta Koridor 1 (+ flanking bike lanes) di atas Rel KRL Stasiun Sudirman / Dukuh Atas / Terowongan Kendal (+6.8 m C1 smoothstep!) */
const SUDIRMAN_BRIDGE_IDS = new Set(['w11591853', 'w692808096', 'w453253825', 'w485764788', 'w1214084112', 'w1263520656', 'w1263553277']);
const SUDIRMAN_OUTER_IDS = new Set(['w11591853', 'w692808096', 'w453253825']);
const SUDIRMAN_BUSWAY_1LN_IDS = new Set(['w485764788', 'w1214084112', 'w1249895905', 'w1249895906']);
/* Jalan Tol Jakarta–Merak (Tomang – Kemanggisan – Tanjung Duren – Kebon Jeruk):
   Tanggul elevated +4.65 m di atas Jl. Arjuna Utara & Jl. Arjuna Selatan (melintasi Terowongan Underpass Tanjung Duren Selatan w406822994 secara bebas tabrakan!),
   lalu melandai mulus (C1 smoothstep) di w406822995 & w406822997 menuju Simpang Susun Tomang! */
const TOL_MERAK_IDS = new Set(['w406822995', 'w406822996', 'w406822997', 'w406822998', 'w509530221', 'w509530222']);
const TOL_MERAK_HIGH_IDS = new Set(['w406822996', 'w406822998', 'w509530221', 'w509530222']);
const TOL_MERAK_UNDERPASS_ID = 'w406822994';
/* Koridor 13 Elevated Busway Skyway (Tendean – CSW – Ciledug): 2-arah mulus di badan utama, 1-arah ramping mengapit Halte CSW 1 & ramp akses Trunojoyo / Wolter Monginsidi! */
const KOR13_MAIN_TWOWAY = new Set(['w475879142', 'w475879140', 'w475879138', 'w1249875199', 'w1249875197', 'w475879136', 'w475879134', 'w512158852', 'w678149041']);
const KOR13_SPLIT_ONEWAY = new Set(['w475879139', 'w985965765', 'w475879141', 'w722441297', 'w475879135', 'w985965764', 'w475879137', 'w985965762', 'w760210690', 'w760209693', 'w760209694']);
/* Footway/steps layang mikro OSM di dalam kompleks CSW & MRT ASEAN (sudah dibangun utuh sebagai arsitektur skybridge CSW & eskalator di blokm-csw-mbloc.js -> hapus bilah abu-abu mentah!) */
const CSW_SUPPRESS_FOOT_IDS = new Set([
  'w991825611', 'w1068811814', 'w1068811816', 'w1068811819', 'w1068811820', 'w1068811823', 'w1068811824',
  'w1068811825', 'w1068811827', 'w1068811828', 'w1225902143', 'w1225902145', 'w1225902146', 'w1225902147',
  'w1225902148', 'w1225902149', 'w1225902151', 'w1225902152', 'w1225902153', 'w1225902154', 'w1225902155',
  'w1225902156', 'w1225902157', 'w1225902158', 'w1225902162', 'w1299039815', 'w1299039823',
  /* Additional leaking elevated micro-footways across CSW, Mabes POLRI, Peruri/M Bloc, and MRT Blok M BCA <-> Plaza Blok M */
  'w511948745', 'w512260596', 'w1488117811', 'w1488117814',
  'w1298591112', 'w1298591116', 'w1298591118', 'w1299051672', 'w1299051673', 'w1299051691', 'w1299051696', 'w1299051699',
  'w1558807238', /* 2 m OSM connector stub di atas atap Halte M.H. Thamrin (bukan JPO terpisah) */
  'w1466121936', /* Skybridge IIFC BSI Tower <-> Menara Danareksa di atas Jl. H. Agus Salim (dibangun utuh sebagai skybridge kaca arsitektural di monas-south-ring.js!) */
  'w636067312',  /* JPO lama Stasiun Tanah Abang yang sudah dibongkar & menabrak parapet Flyover Jatibaru (digantikan Stasiun Tanah Abang Baru + JPM Skybridge!) */
  'w1487800393', /* 13 m dead-end service spur poking into KRL rail embankment right below Flyover Jembatan Tinggi */
  'w1487800394', /* 7.5 m twin stub of w1487800393 on west edge of Jl. Jembatan Tinggi (not a real road!) */
  'w1488058179', 'w1488058180', 'w1488058181', 'w1488058182', /* 1–3 m fragmented OSM micro-stubs inside Blok B east driveway */
  'w1034759189', /* Overlapping internal Blok B apron service trace cutting diagonally across w1488075785 sidewalk & kanstin curb */
  'w1184964048', /* 6.4 m orphaned floating living_street (y=6.5 m) in Kampung Bali */
  'w1486891428', 'w1316299234', 'w1108775453', 'w1494364568', 'w1487797269', 'w1034801669', /* Tiny Tanah Abang dead-end stubs cutting grass/curbs */
  'w1487791743', 'w1487791744', 'w1487791745', 'w1488058183', /* Broken semicircular cut-out layby loops scarring Jl. KH Mas Mansyur west curb */
  'w1487791739', 'w1487791740', 'w1487791741', 'w1487791742', /* Twin disconnected Mas Mansyur west parking stubs that formed a fake U-loop into RSUD yard */
  'w1487280522', 'w1487791747', 'w760230619', /* Broken triangular east curb stubs along Mas Mansyur in front of Rusun Kebon Kacang */
  /* Disconnected / dead-end internal service stubs & floating fragments across Tanah Abang I-III (Fachrudin West, Budi Kemuliaan, Kampung Bali) */
  'w1369690340', 'w1369690341', 'w1378325143', 'w1487261619', 'w949365345',
  'w760160314', 'w1491070222', 'w1487261616', 'w1487261617', 'w1034701278', 'w1034982133_w0', 'w1108789785',
  'w1466878948', 'w1525833925', 'w1525833926', 'w776890338', 'w1466878949', 'w1490806551', 'w1525833927', 'w949370154',
  'w1491058373', 'w1491058374',
  /* Dangling <15 m orphan parking/service spurs across Tanah Abang I-III / Petojo Selatan / Budi Kemuliaan */
  'w1108789786', 'w1034801668', 'w1034971076', 'w974029738', 'w973988410', 'w674374061', 'w1035892936',
  'w973443383', 'w973443384', 'w1040780636', 'w1106907991', 'w1108798279', 'w1108798280',
  'w1485819710', 'w1485819711', 'w1485819713', 'w1485819714', 'w1485819716', 'w1485819717', 'w1485819718', 'w1485819720',
  'w1486116667', 'w1133030763', 'w1133030764',
  /* Semanggi 1961 bridge-edge pedestrian sidewalks (w1263553304/305) were falsely promoted to enclosed white JPO truss tunnels!
     Rebuilt as authentic cantilevered open bridge sidewalks + dark-brown vertical picket railings integrated flush onto w28196825 & w28196828 (Street View step_292)! */
  'w1263553304', 'w1263553305', 'w1302415721',
  /* Internal OSM micro-footways/steps inside bespoke LRT Jabodebek stations & JPM Dukuh Atas (prevents raw 6.5 m JPO tubes slicing into LRT viaducts!) */
  'w1238740850', 'w1238740853', 'w1238740854',
  'w1239624794', 'w1239624795', 'w1298825245',
  'w1240891732', 'w1240891734', 'w1298799783', 'w1298799790', 'w1507495869',
  'w1507441296', 'w1552194947',
  /* Stasiun BNI City (w625878921) broken OSM over-track 2nd-floor parking ramps & rail-overlapping service aisles:
     w1554283712/14/15 floated at y=6.5m with 0 piers & a mid-air dead-end cliff above KRL tracks;
     w565689904 became a false yellow-barrier 'kali' bridge beside the tracks;
     w1554283711/16/17 cut directly across/along both active KRL tracks (w752834767 & w752834769)! */
  'w1554283711', 'w1554283712', 'w1554283714', 'w1554283715', 'w1554283716', 'w1554283717',
  'w565689904', 'w1487793427',
  /* Podomoro Avenue (Central Park) 1.4m-offset coplanar duplicate inner-lane traces overlapping w662240406 & w1123284207 (caused dashed-line Z-fighting & double curbs!) */
  'w1510396965', 'w1510396964',
  'w1103591600', 'w1103591601', // APL JPO minor landing stubs replaced with exact physical approaches
  /* Stasiun Juanda: station-internal footway mapped right under the east track */
  'w1576937750',
]);
/* Unified 1961 Jembatan Semanggi (Jl. Gatot Subroto + Tol Dalam Kota) & 4 Cloverleaf Loops (Daun Semanggi):
   C1-continuous analytical elevation field across Jl. Sudirman (|sg| <= 46m -> +6.95m flat crest clearing BOTH Jl. Sudirman & outer bypasses w760021879/w760021882 by >5.1m!),
   smoothly ramping down across |sg| = 46..132m to exact grade before Halte Semanggi & 2017 Turbine crossings, with 0.000m vertical step at all 4 cloverleaf joins! */
const SEMANGGI_1961_MAIN_IDS = new Set([
  'w28196649', 'w28196652', 'w28196825', 'w28196828',
  'w1249895887', 'w1249938302', 'w1249938306', 'w1252877671',
  'w1220258256', 'w749708022', 'w562407888', 'w1074109086',
  'w652543345', 'w652204585', 'w652851952', 'w758677239', 'w751715004',
]);
const SEMANGGI_CLOVER_META = {
  w11669062:  { gEnd: 1, gapPt: [-1688.0, 4102.0] }, // SW loop: Sudirman -> Gatsu WB (over GAP2 south bypass)
  w11669102:  { gEnd: 0, gapPt: [-1533.0, 3990.0] }, // SE loop: Gatsu EB -> Sudirman (over GAP1 east bypass)
  w28138314:  { gEnd: 1, gapPt: [-1657.0, 3816.0] }, // NE loop: Sudirman -> Gatsu EB (over GAP4 north bypass)
  w514053343: { gEnd: 0, gapPt: [-1811.0, 3925.0] }, // NW loop: Gatsu WB -> Sudirman (over GAP3 west bypass)
};
const SEMANGGI_TURBINE_SET = new Set(['w28196854', 'w551564889', 'w506871878', 'w456934777', 'w525856264', 'w551564894', 'w506871877']);
const SEMANGGI_SUDIRMAN_HARMONIZE = new Set(['w453253820', 'w652543128', 'w652543129', 'w652543130', 'w751649670', 'w453253805', 'w652543127', 'w652543131']);
const semanggiSG = (x, z) => (x + 1673.0) * 0.562 + (z - 3958.0) * 0.827;
const semanggiMainY = (x, z, y0) => {
  const d = Math.abs(semanggiSG(x, z));
  if (d >= 132.0) return y0;
  if (d <= 46.0) return 6.95;
  const t = (d - 46.0) / 86.0;
  const ss = t * t * (3 - 2 * t);
  return y0 + (6.95 - y0) * (1 - ss);
};
repairPetojoRoadSeams(REC.r, Qd);
prepareCidengSections(REC.r, Qd);
prepareMelatiSections(REC.r, Qd);
prepareCakrawalaAccess(REC.r, Qd);
prepareMtaAccess(REC.r, Qd, REC.b);
const biNativeLinks = prepareBiPublic(REC.r, Qd);
prepareTubunWays(REC.r, Qd);
prepareWismaMandiriAccess(REC.r, Qd);
prepareSlipiApproaches(REC.r, Qd, pts2);
/* Harmonisasi lebar Tol Jakarta–Merak & frontage roads Jl. Arjuna Utara (w30177600) + Jl. Arjuna Selatan (w509530226) SEBELUM solver jembatan & trafik! */
for (const r of REC.r) {
  if (TA_DEMOTE_GROUND_IDS.has(r.id)) { r.y = 0; r.ly = 0; }
  if (TA_UP_FRONTAGE_IDS.has(r.id)) { r.w = 6.2; r.ln = 2; }
  if (r.id === 'w1035077767') {
    r.w = 4.2;
    if (r.p?.length >= 4) {
      /* Merge Blok B SW parking perimeter cleanly into Jl. Haji Fachrudin [-1398, 512] so zero dead-end after suppressing w1034759189 */
      r.p[r.p.length - 2] = Math.round(-1398 / Qd);
      r.p[r.p.length - 1] = Math.round(512 / Qd);
    }
  }
  if (r.id === 'w565689905' && r.p?.length >= 12) {
    /* Trim west U-hook stub pointing toward suppressed over-track ramp w565689904; connect cleanly to w803339987 [-1040, 1922.5] */
    r.p = [Math.round(-1040 / Qd), Math.round(1922.5 / Qd), ...r.p.slice(8)];
  }
  if (TOL_MERAK_IDS.has(r.id)) { r.w = 9.6; r.ln = 3; r.y = 4.08; r.bk = 'tol_merak'; }
  /* Simpang Semanggi Koridor 1 Busway (w449670342 NB & w1214084111 SB): OSM tagged bogus w=7.4m/ln=2 on 1-way bus lanes,
     burying ~3.3 m of flanking Jl. Jenderal Sudirman arterial asphalt under terracotta red paint! Lock to authentic 1-lane 3.6 m! */
  if (r.id === 'w449670342' || r.id === 'w1214084111') { r.w = 3.6; r.ln = 1; }
  if (r.c === 'busway') { normalizeSarinahBusway(r); fitPemudaBusway(r); }
  if (r.c==='busway'||r.c==='primary') fitThamrinWidth(r);
  fitPlazaSalehRoad(r);
  /* Jl. M.H. Thamrin southbound below Sarinah: 2.5 m lanes in the tag, 3.3 m on the ground */
  if (r.id === 'w453439711' || r.id === 'w453439713') { r.w = 9.9; r.ln = 3; }
  if (r.id === 'w453439710') { r.w = 13; r.ln = 4; }
  if (SEMANGGI_SUDIRMAN_HARMONIZE.has(r.id)) { r.w = 10.8; r.ln = 3; }
  if (SEMANGGI_1961_MAIN_IDS.has(r.id)) {
    r.y = 6.95; r.bk = 'semanggi1961';
    if (r.id === 'w749708022') r.w = 10.1;
    if (r.id === 'w1249938302' || r.id === 'w652204585') { r.w = 10.1; r.ln = 3; }
    if (r.id === 'w1249895887' || r.id === 'w652851952') { r.w = 11.4; r.ln = 3; }
  }
  if (SEMANGGI_CLOVER_META[r.id]) {
    r.y = 6.40; r.bk = 'semanggi1961'; r.w = 6.6; r.ln = 2;
  }
  /* JPO Sarinah / Halte M.H. Thamrin (w1514023979): luruskan kait 90° barat yang menabrak dinding selatan Bawaslu RI (z=462)
     menjadi bentang E-W bersih melintasi tengah celah Bawaslu–Menara Topas ke Plaza Sarinah! */
  if (r.id === APL_JPO) { r.w = APL_DECK_WIDTH; r._walkExact = true; }
  if (r.id === SARINAH_JPO) {
    r.p = [
      Math.round(-519.6 / Qd), Math.round(467.8 / Qd),
      Math.round(-497.5 / Qd), Math.round(468.8 / Qd),
      Math.round(-474.8 / Qd), Math.round(470.0 / Qd),
    ];
    r.w = 3.2;
  }
  /* Harmonisasi ramp & plaza Gerbang Tol Tomang: 2 lajur aktif presisi (4.10 m/lajur) sejajar tengah Gardu 03 & Gardu 04 -> nol mobil nembus pulau tol! */
  if (r.id === 'w828989547') { r.w = 8.2; r.ln = 2; }
  else if (r.id === 'w164124676' || r.id === 'w844134210') { r.w = 7.8; r.ln = 2; }
  /* Harmonisasi 10 ruas Gerbang Tol Dalam Kota (2-bay: 8.0m/2ln -> lajur ±2.0m; 3-bay: 11.4m/3ln -> lajur -3.8/0/+3.8m) agar kendaraan meluncur tepat tengah gardu tanpa menyerempet pulau beton! */
  else if (r.id === 'w480613378' || r.id === 'w685779893' || r.id === 'w28208457' || r.id === 'w685784080' || r.id === 'w28197273') { r.w = 8.0; r.ln = 2; }
  else if (r.id === 'w685779280' || r.id === 'w685776277' || r.id === 'w685774244' || r.id === 'w688616771' || r.id === 'w756763154') { r.w = 11.4; r.ln = 3; }
  else if (r.id === 'w30177600') { r.w = 5.8; r.ln = 2; r.o = 0; }
  else if (r.id === 'w509530226') { r.w = 6.2; r.ln = 2; r.o = 0; }
  else if (KOR13_MAIN_TWOWAY.has(r.id)) {
    /* Badan utama jalan layang Koridor 13: 2 arah penuh (o=0, 8.2m / 2 lajur) agar bus mengalir lancar dua arah tanpa putar balik liar di CSW! */
    r.w = 8.2; r.ln = 2; r.o = 0;
  } else if (KOR13_SPLIT_ONEWAY.has(r.id)) {
    /* Jalur sisip 1-arah mengapit Halte CSW 1 (w475879139 utara & w985965765 selatan) + ramp turun Trunojoyo (w760210690) & ramp naik Wolter Monginsidi (w760209693-94)! */
    r.w = 4.6; r.ln = 1;
  } else if (SUDIRMAN_BRIDGE_IDS.has(r.id)) {
    /* Jembatan Sudirman Dukuh Atas melintas DI ATAS rel KRL & Terowongan Kendal -> nol mobil/busway menembus kereta! */
    r.y = 6.8; r.ly = 1;
    if (r.id === 'w692808096') { r.w = 13.4; r.ln = 4; }
    if (SUDIRMAN_BUSWAY_1LN_IDS.has(r.id)) { r.w = 3.6; r.ln = 1; }
  } else if (r.id === 'w689908508') {
    /* Jl. Jenderal Sudirman SB utara Jembatan Dukuh Atas: OSM salah menandai w=5m untuk 4 lajur -> harmonisasi 13.4 m/4 lajur persis w11591853! */
    r.w = 13.4; r.ln = 4;
  } else if (SUDIRMAN_BUSWAY_1LN_IDS.has(r.id)) {
    /* Koridor 1 TransJakarta selatan Jembatan Dukuh Atas (w1249895905/5906): kunci 1-lajur asli 3.6 m persis ruas utara! */
    r.w = 3.6; r.ln = 1;
  } else if (r.id === 'w761348384') {
    /* Perpanjangan jembatan Jl. Madiun (Menteng) menyambung w168972805 melewati rel KRL Tanah Abang-Manggarai secara bersih! */
    r.y = 6.5; r.ly = 1;
  } else if (r.id === 'w1262773421' || r.id === 'w1236767641' || r.id === 'w459357692' || r.id === 'w1262773420') {
    /* Harmonisasi Jl. Tanjung Duren Raya (verifikasi Street View Apr 2025): bulevar 2+2 lajur terpisah (bukan gang 3 m!) dengan median tengah ~3.8 m */
    r.w = 6.2; r.ln = 2;
  } else if (r.id === 'w540317195') {
    /* Ramp gabung Jl. Tanjung Duren Raya -> Jl. Letjen S. Parman: 2 lajur mulus bebas tabrakan */
    r.w = 5.6; r.ln = 2;
  } else if (r.id === 'w277748514') {
    /* Seamless Central Park Podomoro Avenue U-turn crossover:
       Trim the 55 m coplanar parallel tail ([-4045,-899]->[-4081,-858]) that overlapped w277748217 and caused Z-fighting/double curbs!
       End cleanly at the exact T-junction vertex [-4049.0, -891.5] on w277748217 with smooth 1-lane arc & no outer sidewalk spikes! */
    r.p = [
      Math.round(-4059.0 / Qd), Math.round(-907.5 / Qd),
      Math.round(-4054.5 / Qd), Math.round(-908.8 / Qd),
      Math.round(-4050.8 / Qd), Math.round(-909.0 / Qd),
      Math.round(-4047.5 / Qd), Math.round(-907.6 / Qd),
      Math.round(-4045.4 / Qd), Math.round(-904.6 / Qd),
      Math.round(-4045.0 / Qd), Math.round(-900.4 / Qd),
      Math.round(-4046.5 / Qd), Math.round(-896.0 / Qd),
      Math.round(-4049.0 / Qd), Math.round(-891.5 / Qd),
    ];
    r.w = 4.4; r.ln = 1; r._noSw = true; r._muteCurbs = true;
  } else if (/Podomoro Avenue/i.test(r.n || '') && (r.w || 4) < 5.6) {
    /* Harmonisasi bulevar 2-lajur Jl. Podomoro Avenue (verifikasi Street View Apr 2025 step_141 & step_159!) */
    r.w = 5.8; r.ln = Math.max(2, r.ln || 2);
  } else if (PODOMORO_WIDE_SERVICE_IDS.has(r.id) && (r.w || 3) < 4.6) {
    /* Driveway utama Laguna / Eco Skywalk / Neo Soho West (verifikasi Street View Apr 2025 step_147 & step_162!) */
    r.w = 4.6; r.ln = Math.max(1, r.ln || 1);
  } else if (CP_MTA_CONNECTOR_IDS.has(r.id)) {
    /* Koridor penghubung 2-lajur Central Park <-> Mall Taman Anggrek (verifikasi Street View Apr 2025 step_12!) */
    r.w = 5.4; r.ln = 2;
  } else if (MTA_HUBLIFE_DUAL_IDS.has(r.id)) {
    /* Koridor 2 jalur terpisah Mall Taman Anggrek <-> Hublife / TAR (w=3.5m -> celah bersih 1.0–4.6m untuk median hitam-kuning & PJU ganda, step_20!) */
    r.w = 3.5; r.ln = 1;
  } else if (r.id === 'w711236785' || r.id === 'w711236784' || r.id === 'w1497160580' || r.id === 'w1369734225') {
    /* Harmonisasi Jl. Hayam Wuruk timur Kanal Ciliwung / Molenvliet (OSM salah menandai c=busway w=3.8m untuk 3-4 lajur!):
       promosikan ke primary 3 lajur (9.8 m) agar simetris terhadap Jl. Gajah Mada & bebas gedung Hotel Des Galeries w497574305! */
    r.c = 'primary';
    r.w = r.id === 'w1369734225' ? 9.2 : 9.8;
    r.ln = 3;
  } else if (r.id === 'w630134594') {
    /* Jl. Gajah Mada lajur luar barat: 3 lajur bersih (8.4 m) bebas tumpukan aspal busway */
    r.w = 8.4; r.ln = 3;
  } else if (r.id === 'w458897483' || r.id === 'w1226244433') {
    /* Jl. Gajah Mada tepi kanal barat: 2 lajur rapi (6.6 m) agar 0% menabrak busway w1098913645 & memberi celah 3.0 m ke turap Kanal Ciliwung! */
    r.w = 6.6; r.ln = 2;
  } else if (r.id === 'w1098913645') {
    /* Busway Jl. Gajah Mada: kunci 1 lajur presisi (3.2 m) tanpa tumpang tindih dengan w458897483 */
    r.w = 3.2; r.ln = 1;
  }
}
/* Split Podomoro Avenue dual carriageways cleanly at BOTH endpoints of U-turn w277748514
   ([-4059, -907.5] on w662240404 & [-4049, -891.5] on w277748217) so ROAD_JN builds smooth tangent-filleted
   3-arm junction aprons & opens black-white kanstin curbs seamlessly across BOTH U-turn mouths (ZERO flickering/curb walls!) */
{
  const r662 = REC.r.find(x => x.id === 'w662240404');
  if (r662 && r662.p && r662.p.length >= 8) {
    /* [[-4092.5,-870],[-4084.5,-879.5],[-4059,-907.5],[-4034.5,-940.5],[-4034,-941]] -> split at index 2 ([-4059,-907.5]) & trim 0.7m tail */
    const southP = r662.p.slice(4, 8);
    r662.p = r662.p.slice(0, 6);
    REC.r.push({ ...r662, id: 'w662240404_uturn_s', p: southP });
  }
  const r277 = REC.r.find(x => x.id === 'w277748217');
  if (r277 && r277.p && r277.p.length >= 6) {
    /* [[-4015,-922],[-4049,-891.5],[-4080,-856.5]] -> split at index 1 ([-4049,-891.5]) */
    const northP = r277.p.slice(2, 6);
    r277.p = r277.p.slice(0, 4);
    REC.r.push({ ...r277, id: 'w277748217_uturn_n', p: northP });
  }
}
/* Harmonisasi Kanal Ciliwung Gajah Mada (Molenvliet w499233144): lebar terbuka 15.0 m persis diapit Jl. Gajah Mada & Jl. Hayam Wuruk */
{
  const rMol = (REC.w || []).find(w => w.id === 'w499233144');
  if (rMol && rMol.p && rMol.p.length >= 4) rMol.w = 15.0;
}
/* Ratakan garis berhenti cat merah busway masuk Simpang Harmoni agar sejajar kembarannya (nol lajur merah kepanjangan menembus tengah simpang!):
   - Jl. Suryopranoto: pisahkan stub dalam simpang w723020736 (-743,-1756 -> -753,-1745) agar cat merah berhenti sejajar w1239781892 (-756.5,-1748.5)
   - Jl. Majapahit: pisahkan stub dalam simpang w449670336 (z < -1728.5) agar cat merah berhenti sejajar w449670356 (-710.5,-1728.5) */
{
  const qInvB = 1 / Qd;
  const r723 = REC.r.find(x => x.id === 'w723020736');
  if (r723 && r723.p && r723.p.length >= 6) {
    const stubP = r723.p.slice(0, 4);
    r723.p = r723.p.slice(2);
    REC.r.push({ ...r723, id: 'w723020736_harmoni', p: stubP });
  }
  const r449 = REC.r.find(x => x.id === 'w449670336');
  if (r449 && r449.p && r449.p.length >= 4) {
    const n = r449.p.length;
    const xA = r449.p[n - 4] * Qd, zA = r449.p[n - 3] * Qd;
    const xB = r449.p[n - 2] * Qd, zB = r449.p[n - 1] * Qd;
    if (zB < -1730 && zA > -1728.5) {
      const t = (-1728.5 - zA) / (zB - zA);
      const xSplit = Math.round((xA + (xB - xA) * t) * qInvB);
      const zSplit = Math.round(-1728.5 * qInvB);
      const stubP = [xSplit, zSplit, r449.p[n - 2], r449.p[n - 1]];
      r449.p = [...r449.p.slice(0, n - 2), xSplit, zSplit];
      REC.r.push({ ...r449, id: 'w449670336_harmoni', p: stubP });
    }
  }
}
/* Jahit celah 12.6-17.9 m Koridor 13 Tendean (w562434844 <-> w562434847) agar nol dek beton terpotong di udara */
{
  const qInv = 1 / Qd;
  const r562a = REC.r.find(x => x.id === 'w562434844');
  const r562b = REC.r.find(x => x.id === 'w562434847');
  if (r562a && r562b && r562a.p && r562b.p) {
    r562a.p = [...r562a.p, r562b.p[0], r562b.p[1]];
  }

  /* =========================================================================
     TANAH ABANG / KEBON MELATI / PETAMBURAN TOPOLOGICAL ROAD NETWORK STITCHER
     Eliminates broken OSM dead-end road stubs terminating abruptly in grass
     beside the KRL corridor & inside Kebon Melati (`x = -2020..-1400, z = 450..1550`):
      1) Continuous East KRL Frontage Corridor (`Jl. Inspeksi Rel Kebon Melati`):
         Jl. Jembatan Tinggi -> w595282242 -> w974615402 -> w595282244 -> Jl. Sabeni (w1490726103),
         plus w1428456144 -> w595282244 and w498145631 (Jl. Tenaga Listrik) -> Jl. Awaludin II (w492962074).
      2) Explicit broken arterial/collector gaps (Jl. Lontar Raya, Jl. Jati Bunder Dalam -> Jl. Sabeni,
         Jl. Lontar Atas, Jl. Petamburan -> Jl. KS Tubun, Jl. Jatibaru XIII -> Jl. Kebon Jati).
      3) Deterministic building-free, rail-free, canal-free line-of-sight stitcher for every remaining
         unconnected dead-end stub <= 34 m in Kebon Melati / Tanah Abang South!
     ========================================================================= */
  const _mkP = pts => pts.flatMap(([x, z]) => [Math.round(x * qInv), Math.round(z * qInv)]);
  /* Directly extend w1428456144 into w595282244 so asphalt & kerbs flow seamlessly without a sharp stub joint */
  const _w1428 = REC.r.find(x => x.id === 'w1428456144');
  if (_w1428 && _w1428.p) {
    _w1428.p = [..._w1428.p, Math.round(-1857.7 * qInv), Math.round(980.4 * qInv)];
  }
  const _taStitchWays = [
    /* Continuous East KRL Frontage Corridor: w595282242 already links to Jl. Jembatan Tinggi via OSM w557167330 -> w1487677445 -> w1077910434; stitch only genuine broken gaps south of z=754! */
    { id: 'syn_ta_inspeksi_m1', c: 'living_street', w: 3.2, n: 'Jalan Jati Bunder Barat', p: _mkP([[-1872.0, 886.0], [-1866.5, 869.0]]) },
    { id: 'syn_ta_sabeni_w', c: 'living_street', w: 3.2, n: 'Jalan Sabeni Barat', p: _mkP([[-1888.0, 1080.5], [-1882.0, 1064.0], [-1862.0, 1044.0], [-1842.0, 1052.0], [-1820.0, 1060.5]]) },
    { id: 'syn_ta_tenaga_awaludin', c: 'living_street', w: 3.2, n: 'Jalan Tenaga Listrik Timur', p: _mkP([[-1863.5, 1333.0], [-1827.0, 1309.0], [-1826.0, 1311.5], [-1821.5, 1316.5], [-1817.0, 1319.0]]) },
    /* Verified broken arterial/collector/residential road gaps */
    { id: 'syn_ta_lontar_raya', c: 'tertiary', w: 4.5, n: 'Jalan Lontar Raya', p: _mkP([[-1603.5, 846.0], [-1592.0, 856.5]]) },
    { id: 'syn_ta_jb_sabeni', c: 'residential', w: 4.0, n: 'Jalan Jati Bunder Dalam', p: _mkP([[-1787.0, 1040.5], [-1793.0, 1053.0]]) },
    { id: 'syn_ta_lontar_atas', c: 'residential', w: 4.0, n: 'Jalan Lontar Atas', p: _mkP([[-1698.0, 973.0], [-1686.0, 978.5]]) },
    { id: 'syn_ta_petamburan_kst', c: 'living_street', w: 3.6, n: 'Jalan Petamburan', p: _mkP([[-1903.0, 607.5], [-1915.5, 584.5]]) },
    { id: 'syn_ta_jatibaru13', c: 'living_street', w: 2.6, n: 'Jalan Jatibaru XIII', p: _mkP([[-1729.0, 511.5], [-1729.0, 550.5]]) },
    /* Connect Masjid Said Naum south service driveway (w674369967) cleanly into Kebon Kacang residential street (w596306267) */
    { id: 'syn_ta_saidnaum', c: 'service', w: 3.0, n: '', p: _mkP([[-1037.5, 869.0], [-1038.0, 881.0]]) },
    /* Tanah Abang I-III, Budi Kemuliaan & Petojo Selatan dead-end / cut-off road stitches (100% building-free & canal-free!) */
    { id: 'syn_ta13_ta_timur',    c: 'residential',   w: 4.5, n: 'Jalan Tanah Abang Timur',  p: _mkP([[-1018.5, -409.5], [-1022.5, -411.0]]) },
    { id: 'syn_ta13_kjahe_split', c: 'living_street', w: 2.6, n: 'Jalan Kebon Jahe 1',       p: _mkP([[-1185.0, -410.5], [-1194.5, -410.0]]) },
    { id: 'syn_ta13_kjahe_west',  c: 'living_street', w: 3.0, n: 'Jalan Kebon Jahe',         p: _mkP([[-1458.0, -378.0], [-1515.0, -379.0]]) },
    { id: 'syn_ta13_s3_west_a',   c: 'service',       w: 3.4, n: '',                         p: _mkP([[-1416.0, -301.5], [-1408.2, -285.9]]) },
    { id: 'syn_ta13_s3_west_b',   c: 'service',       w: 3.4, n: '',                         p: _mkP([[-1416.0, -301.5], [-1416.0, -343.5]]) },
    { id: 'syn_ta13_s3_east',     c: 'service',       w: 3.4, n: '',                         p: _mkP([[-1245.0, -307.0], [-1215.5, -254.5]]) },
    { id: 'syn_ta13_hatisuci',    c: 'residential',   w: 4.0, n: 'Jalan Hati Suci',          p: _mkP([[-1108.0, -130.5], [-1148.5, -142.0]]) },
    { id: 'syn_ta13_civic_l1',    c: 'service',       w: 3.4, n: '',                         p: _mkP([[-1083.0, -247.0], [-1081.6, -252.4]]) },
    { id: 'syn_ta13_civic_l2',    c: 'service',       w: 3.4, n: '',                         p: _mkP([[-987.0,  -227.5], [-984.2,  -239.9]]) },
    { id: 'syn_ta13_civic_l3',    c: 'service',       w: 3.4, n: '',                         p: _mkP([[-1104.0, -274.0], [-1108.2, -259.9]]) },
    { id: 'syn_ta13_civic_l4',    c: 'service',       w: 3.4, n: '',                         p: _mkP([[-960.5,  -256.0], [-966.5,  -236.0]]) },
    { id: 'syn_ta13_petojo11',    c: 'residential',   w: 3.6, n: 'Jalan Petojo Sabangan XI', p: _mkP([[-1280.0, -508.5], [-1306.0, -508.0]]) },
    { id: 'syn_ta13_petojo_n',    c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1246.5, -544.5], [-1247.5, -507.7]]) },
    { id: 'syn_ta13_sinarmas_l1', c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1387.0,  -29.5], [-1362.0,  -24.5]]) },
    { id: 'syn_ta13_sinarmas_l2', c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1265.0,  -14.5], [-1257.7,  -29.1]]) },
    { id: 'syn_ta13_boulevard_s', c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1205.5,  -59.5], [-1209.9,  -50.3]]) },
    { id: 'syn_ta13_cideng_s1',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1176.5, -253.5], [-1185.0, -256.5]]) },
    { id: 'syn_ta13_bk_north1',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1055.5, -497.5], [-1036.0, -489.0]]) },
    { id: 'syn_ta13_bk_north2',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1095.5, -543.5], [-1080.5, -543.5]]) },
    { id: 'syn_ta13_saranajaya',  c: 'service',       w: 3.2, n: '',                         p: _mkP([[-943.0,  -433.5], [-930.7,  -464.2]]) },
    { id: 'syn_ta13_hasbi1',      c: 'living_street', w: 2.2, n: 'Jalan Haji Hasbi',         p: _mkP([[-1376.0,  -85.5], [-1376.9, -124.6]]) },
    { id: 'syn_ta13_hasbi2',      c: 'living_street', w: 2.2, n: 'Jalan Haji Hasbi',         p: _mkP([[-1334.5, -156.5], [-1358.0, -125.0]]) },
    { id: 'syn_ta13_hasbi3',      c: 'living_street', w: 2.2, n: 'Jalan Haji Hasbi',         p: _mkP([[-1447.5,  -81.0], [-1454.0, -113.5]]) },
    /* Extended Tanah Abang Surroundings (Petojo Selatan, Abdul Muis, Jatibaru North, Wahid Hasyim East — 100% building-free verified!) */
    { id: 'syn_tas_ta3_split',    c: 'residential',   w: 4.0, n: 'Jalan Tanah Abang III',    p: _mkP([[-1185.0, -746.0], [-1185.0, -746.5]]) },
    { id: 'syn_tas_bk_split',     c: 'secondary',     w: 8.0, n: 'Jalan Budi Kemuliaan',     p: _mkP([[-1040.5, -417.0], [-1042.0, -417.5]]) },
    { id: 'syn_tas_wh_east',      c: 'service',       w: 4.5, n: '',                         p: _mkP([[ -946.0,  372.5], [ -946.0,  378.5]]) },
    { id: 'syn_tas_bapenda_s',    c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1096.5, -639.0], [-1094.0, -633.5]]) },
    { id: 'syn_tas_abdulmuis1',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[ -917.5, -706.5], [ -918.2, -695.4]]) },
    { id: 'syn_tas_petojo_s1',    c: 'service',       w: 3.0, n: '',                         p: _mkP([[-1262.0, -684.0], [-1260.5, -695.5]]) },
    { id: 'syn_tas_bapenda_w',    c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1081.5, -600.0], [-1080.0, -587.8]]) },
    { id: 'syn_tas_ks_link',      c: 'living_street', w: 2.2, n: '',                         p: _mkP([[-1152.0,  211.5], [-1166.0,  212.5]]) },
    { id: 'syn_tas_abdulmuis2',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[ -904.5, -753.0], [ -905.2, -738.0]]) },
    { id: 'syn_tas_petojo_n1',    c: 'service',       w: 3.0, n: '',                         p: _mkP([[-1211.0, -772.0], [-1212.2, -754.6]]) },
    { id: 'syn_tas_cideng_jtb',   c: 'service',       w: 3.0, n: '',                         p: _mkP([[-1836.0, -447.0], [-1817.6, -451.4]]) },
    { id: 'syn_tas_abdulmuis3',   c: 'service',       w: 3.2, n: '',                         p: _mkP([[-1018.5, -767.0], [-1019.0, -743.0]]) },
    { id: 'syn_tas_saranajaya2',  c: 'service',       w: 3.2, n: '',                         p: _mkP([[ -903.0, -425.5], [ -893.4, -449.3]]) },
    /* Senayan · Sudirman Kav. 63-68 · KemenPANRB · Senopati Dalam II smooth perimeter stitches (ZERO roads cutting through parks, 100% building-free!) */
    { id: 'syn_sen_jpo_senopati',    c: 'service',      w: 3.4, n: 'Akses Senopati Suites',    p: _mkP([[-2818.5, 4946.5], [-2815.5, 4972.0], [-2814.5, 5002.0], [-2812.0, 5028.0], [-2807.0, 5050.0]]) },
    { id: 'syn_sen_kemenpanrb_link', c: 'service',      w: 3.4, n: 'Akses Timur KemenPANRB',   p: _mkP([[-2870.0, 4937.5], [-2890.0, 4947.0], [-2915.0, 4954.0], [-2942.0, 4959.5]]) },
    { id: 'syn_sen_dalam_w',         c: 'residential',  w: 3.6, n: 'Jalan Senopati Dalam II',  p: _mkP([[-2608.5, 4862.0], [-2592.0, 4868.0], [-2581.0, 4875.5]]) },
    { id: 'syn_sen_dalam_n',         c: 'residential',  w: 3.6, n: 'Jalan Senopati Dalam II',  p: _mkP([[-2526.5, 4830.0], [-2512.0, 4828.5], [-2496.0, 4827.0]]) },
    /* SCBD District Core, 18 Parc Place, Tulodong Bawah VIII, Lot 17, District 8 & GrandLucky dead-end stitches (mathematically verified 0 building hits!) */
    { id: 'syn_scbd_tulodong_viii',  c: 'residential',  w: 3.4, n: 'Jalan Tulodong Bawah VIII', p: _mkP([[-1829.0, 4944.0], [-1840.5, 4943.5]]) },
    { id: 'syn_scbd_d8_south',       c: 'service',      w: 3.6, n: 'Akses Selatan District 8',  p: _mkP([[-2394.5, 5102.0], [-2389.6, 5103.3]]) },
    { id: 'syn_scbd_lot17_n1',       c: 'service',      w: 3.8, n: 'Akses Parkir Lot 17 Utara', p: _mkP([[-2138.0, 5006.5], [-2139.0, 5000.3]]) },
    { id: 'syn_scbd_lot17_n2',       c: 'service',      w: 3.8, n: 'Akses Parkir Lot 17 Barat', p: _mkP([[-2141.0, 4972.0], [-2152.4, 4972.7]]) },
    { id: 'syn_scbd_lot17_s1',       c: 'service',      w: 3.6, n: 'Akses Lot 17 Selatan',      p: _mkP([[-2166.5, 5021.0], [-2148.7, 5020.0]]) },
    { id: 'syn_scbd_18parc_round',   c: 'service',      w: 3.8, n: 'Akses 18 Parc Place',       p: _mkP([[-1920.0, 5018.5], [-1905.5, 5027.4]]) },
    { id: 'syn_scbd_d8_pcp_link',    c: 'service',      w: 3.8, n: 'Akses District 8 - PCP',    p: _mkP([[-2204.5, 4810.0], [-2204.7, 4817.5]]) },
    { id: 'syn_scbd_hclub_link',     c: 'service',      w: 3.8, n: 'Akses The H Club SCBD',     p: _mkP([[-1844.0, 4809.0], [-1843.1, 4817.6]]) },
    { id: 'syn_scbd_east_up_svc',    c: 'service',      w: 3.6, n: 'Akses Timur Underpass SCBD', p: _mkP([[-1735.5, 4655.0], [-1737.6, 4659.9]]) },
    { id: 'syn_scbd_gl_west1',       c: 'service',      w: 3.6, n: 'Akses Parkir GrandLucky',   p: _mkP([[-2500.0, 4793.5], [-2516.0, 4791.5]]) },
    { id: 'syn_scbd_gl_west2',       c: 'service',      w: 3.6, n: 'Akses Barat Lot 12',        p: _mkP([[-2491.5, 4767.0], [-2513.5, 4771.5]]) },
    /* Simpang Semanggi 4 verified S-curve inner collector bypass underpass stitches (Satellite step_241 + 0 building hits!)
       Reconnects broken OSM trunk_link bypass chains passing cleanly under the 4 elevated cloverleaf bridges! */
    { id: 'syn_sem_gap1_e',          c: 'trunk_link',   w: 6.5, ln: 1, o: 1, n: 'Jalur Kolektor Timur Semanggi',   p: _mkP([[-1520.5, 3996.0], [-1532.0, 3992.0], [-1543.5, 3988.0]]) },
    { id: 'syn_sem_gap2_s',          c: 'trunk_link',   w: 6.5, ln: 1, o: 1, n: 'Jalur Kolektor Selatan Semanggi', p: _mkP([[-1686.0, 4093.5], [-1688.0, 4109.5], [-1690.0, 4125.5]]) },
    { id: 'syn_sem_gap3_w',          c: 'trunk_link',   w: 6.5, ln: 1, o: 1, n: 'Jalur Kolektor Barat Semanggi',   p: _mkP([[-1820.5, 3923.5], [-1813.0, 3925.5], [-1805.5, 3927.5]]) },
    { id: 'syn_sem_gap4_n',          c: 'trunk_link',   w: 6.5, ln: 1, o: 1, n: 'Jalur Kolektor Utara Semanggi',   p: _mkP([[-1657.5, 3822.5], [-1656.8, 3807.0], [-1656.0, 3791.5]]) },
    /* Semanggi perimeter service dead-end stitches (Mangkuluhur City & Sudirman East frontage, 0 building hits!) */
    { id: 'syn_sem_mkc_s',           c: 'service',      w: 3.6, n: '', p: _mkP([[-1425.0, 4208.5], [-1422.0, 4207.0]]) },
    { id: 'syn_sem_mkc_n',           c: 'service',      w: 3.6, n: '', p: _mkP([[-1418.5, 4167.0], [-1421.0, 4164.0]]) },
    { id: 'syn_sem_sud_e',           c: 'service',      w: 3.6, n: '', p: _mkP([[-1442.0, 3874.5], [-1446.5, 3886.5]]) },
    { id: 'syn_sem_mkc_w',           c: 'service',      w: 3.6, n: '', p: _mkP([[-1393.5, 4113.0], [-1389.0, 4129.0]]) },
  ];
  const nativeGateways = prepareScbdGateways(REC.r, _taStitchWays, Qd);
  for (const sw of _taStitchWays) if (!nativeGateways.has(sw.id) &&
    !biNativeLinks.has(sw.id)) REC.r.push(sw);

  /* Automatic building-free, rail-free, canal-free dead-end stitcher across Kebon Melati, Tanah Abang South, I-III & Petojo Selatan/Cideng */
  const _KM_DRIVE = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)/;
  const _kmInBox = (x, z) => (x >= -2020 && x <= -1400 && z >= 450 && z <= 1550) || (x >= -1960 && x <= -860 && z >= -910 && z <= 450);
  const _kmRoads = [];
  for (const r of REC.r) {
    if (r.y || !r.p || r.p.length < 4 || CSW_SUPPRESS_FOOT_IDS.has(r.id) || !_KM_DRIVE.test(r.c || '')) continue;
    const pts = pts2(r.p);
    if (pts.some(([x, z]) => x >= -2080 && x <= -820 && z >= -950 && z <= 1600)) _kmRoads.push({ r, pts });
  }
  const _kmBlds = [];
  for (const b of REC.b) {
    if (!b.r || !b.r[0]) continue;
    const p = pts2(b.r[0]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < p.length; i++) {
      const x = p[i][0], z = p[i][1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (x1 >= -2050 && x0 <= -820 && z1 >= -950 && z0 <= 1580) _kmBlds.push([p, x0, x1, z0, z1]);
  }
  const _kmRails = [];
  for (const rl of (REC.l || [])) {
    if (rl.y || !rl.p) continue;
    const p = pts2(rl.p);
    if (p.some(([x, z]) => x >= -2060 && x <= -820 && z >= -620 && z <= 1580)) _kmRails.push(p);
  }
  const _kmWaters = [];
  for (const wr of (REC.w || [])) {
    if (!wr.p) continue;
    const p = pts2(wr.p);
    if (p.some(([x, z]) => x >= -2080 && x <= -820 && z >= -620 && z <= 1600)) _kmWaters.push([p, (wr.w || 8) * 0.5]);
  }
  const _ptSegD = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(ax + dx * u - px, az + dz * u - pz);
  };
  const _inPoly = (x, z, ring) => {
    let ins = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) ins = !ins;
    }
    return ins;
  };
  const _kmSegClear = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1.2 || L > 34) return false;
    const steps = Math.max(4, Math.ceil(L / 1.6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      for (let bi = 0; bi < _kmBlds.length; bi++) {
        const b = _kmBlds[bi];
        if (px < b[1] - 0.55 || px > b[2] + 0.55 || pz < b[3] - 0.55 || pz > b[4] + 0.55) continue;
        if (_inPoly(px, pz, b[0])) return false;
        const rg = b[0];
        for (let k = 0; k < rg.length; k++) {
          const c = rg[k], d = rg[(k + 1) % rg.length];
          if (_ptSegD(px, pz, c[0], c[1], d[0], d[1]) < 0.50) return false;
        }
      }
      for (let ri = 0; ri < _kmRails.length; ri++) {
        const rp = _kmRails[ri];
        for (let k = 0; k < rp.length - 1; k++) if (_ptSegD(px, pz, rp[k][0], rp[k][1], rp[k + 1][0], rp[k + 1][1]) < 4.2) return false;
      }
      for (let wi = 0; wi < _kmWaters.length; wi++) {
        const [wp, hw] = _kmWaters[wi];
        for (let k = 0; k < wp.length - 1; k++) if (_ptSegD(px, pz, wp[k][0], wp[k][1], wp[k + 1][0], wp[k + 1][1]) < hw + 2.2) return false;
      }
    }
    return true;
  };
  const _kmDegAt = (px, pz, selfId) => {
    for (let i = 0; i < _kmRoads.length; i++) {
      const o = _kmRoads[i];
      if (o.r.id === selfId) continue;
      const p = o.pts;
      for (let k = 0; k < p.length - 1; k++) if (_ptSegD(px, pz, p[k][0], p[k][1], p[k + 1][0], p[k + 1][1]) < 2.2) return 1;
    }
    return 0;
  };
  let _nKmStitched = 0;
  for (let i = 0; i < _kmRoads.length; i++) {
    const item = _kmRoads[i], r = item.r;
    if (/^(primary|secondary|trunk|motorway)/.test(r.c || '')) continue; // never cross split dual carriageways
    for (const endIdx of [0, 1]) {
      const pt = endIdx === 0 ? item.pts[0] : item.pts[item.pts.length - 1];
      if (!_kmInBox(pt[0], pt[1]) || _kmDegAt(pt[0], pt[1], r.id) > 0) continue;
      if (r.c === 'service' && pt[1] < 450) continue; // never stitch private internal parking spurs in Tanah Abang I-III into artificial loops
      let bestD = 33.0, bestPt = null;
      for (let j = 0; j < _kmRoads.length; j++) {
        const o = _kmRoads[j];
        if (o.r.id === r.id) continue;
        const op = o.pts;
        for (let k = 0; k < op.length - 1; k++) {
          const a = op[k], b = op[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dz) / l2));
          const qx = a[0] + dx * u, qz = a[1] + dz * u, d = Math.hypot(qx - pt[0], qz - pt[1]);
          if (d < bestD && _kmSegClear(pt[0], pt[1], qx, qz)) { bestD = d; bestPt = [qx, qz]; }
        }
      }
      if (bestPt) {
        const qx = Math.round(bestPt[0] * qInv), qz = Math.round(bestPt[1] * qInv);
        if (endIdx === 0) { r.p = [qx, qz, ...r.p]; item.pts.unshift(bestPt); }
        else { r.p = [...r.p, qx, qz]; item.pts.push(bestPt); }
        _nKmStitched++;
      }
    }
  }
  window.__kebonMelatiRoadStitches = _taStitchWays.length + _nKmStitched;
}
/* Endpoint-preserving Chaikin smoothing untuk kurva flyover/ramp mulus (titik awal & akhir 100% terkunci pada simpul topologi!) */
const smoothCurvePts = (pts, k = 0.20) => {
  if (pts.length < 4) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (i > 0) out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    if (i < pts.length - 2) out.push([a[0] + (b[0] - a[0]) * (1 - k), a[1] + (b[1] - a[1]) * (1 - k)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
};
const subdividePL = (pl, step = 8) => {
  const out = [pl.p[0]];
  for (let i = 0; i < pl.p.length - 1; i++) {
    const a = pl.p[i], b = pl.p[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * (k / n), a[1] + (b[1] - a[1]) * (k / n)]);
  }
  return new PL(out);
};
const DRIVE_ANY = c => /^(primary|secondary|tertiary|residential|unclassified|busway|trunk|motorway|living_street|service)/.test(c || '');
{
  /* =========================================================================
     GLOBAL GRAPH-BASED DIJKSTRA-SPLINE FLYOVER & BRIDGE ELEVATION SOLVER
     Menjamin 0.000 m patahan tangga / tebing melayang di seluruh 10.481 ruas!
     ========================================================================= */
  /* Klasifikasi & solver topologi graf elevasi (JPO/Kali/Flyover) + indeks jalan/underpass/rel/kali/gedung untuk Oprit & Pilar bebas tabrakan */
  const GND_ROAD_SEGS = new Map(), GND_RAIL_SEGS = new Map(), GND_UP_SEGS = new Map(), GND_WATER_SEGS = new Map(), BLDG_GRID = new Map(), GRS_C = 32;
  const eastway = prepareEastway(REC.r, Qd);
  const UP_FOOTPRINT_IDS = new Set([...TOMANG_UP_IDS, ...TA_UP_IDS, ...eastway.keys(), TOL_MERAK_UNDERPASS_ID]);
  const indexSegToGrid = (grid, a, b, hw, id = '', cls = '') => {
    const seg = [a[0], a[1], b[0], b[1], hw, id, cls];
    const x0 = Math.floor((Math.min(a[0], b[0]) - hw - 4) / GRS_C), x1 = Math.floor((Math.max(a[0], b[0]) + hw + 4) / GRS_C);
    const z0 = Math.floor((Math.min(a[1], b[1]) - hw - 4) / GRS_C), z1 = Math.floor((Math.max(a[1], b[1]) + hw + 4) / GRS_C);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = cx + ',' + cz; let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); } arr.push(seg);
    }
  };
  const segGridHit = (grid, x, z, pad, ignoreRoadIds = null) => {
    const gx = Math.floor(x / GRS_C), gz = Math.floor(z / GRS_C);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      for (const s of grid.get((gx + ox) + ',' + (gz + oz)) || []) {
        if (ignoreRoadIds && ignoreRoadIds.has(s[5])) continue;
        const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
        if (Math.hypot(s[0] + dx * u - x, s[1] + dz * u - z) < s[4] + pad) return true;
      }
    }
    return false;
  };
  const hitsGroundObstacle = (x, z, opts = {}) => {
    const { roadPad = 1.6, railPad = 2.0, waterPad = 1.6, bldgPad = 0.8, ignoreRoadIds = null } = opts;
    if (segGridHit(GND_ROAD_SEGS, x, z, roadPad, ignoreRoadIds)) return true;
    if (segGridHit(GND_UP_SEGS, x, z, roadPad + 0.8, null)) return true;
    if (segGridHit(GND_RAIL_SEGS, x, z, railPad, null)) return true;
    if (segGridHit(GND_WATER_SEGS, x, z, waterPad, null)) return true;
    if (bldgPad >= 0) {
      const gx = Math.floor(x / GRS_C), gz = Math.floor(z / GRS_C);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        for (const b of BLDG_GRID.get((gx + ox) + ',' + (gz + oz)) || []) {
          if (x >= b[0] - bldgPad && x <= b[2] + bldgPad && z >= b[1] - bldgPad && z <= b[3] + bldgPad) return true;
        }
      }
    }
    return false;
  };
  const footingClear5 = (cx, cz, tx, tz, halfL, halfW, opts = {}) => {
    const nx = tz, nz = -tx;
    if (hitsGroundObstacle(cx, cz, opts)) return false;
    for (const sl of [-1, 1]) for (const sw of [-1, 1]) {
      const px = cx + tx * halfL * sl + nx * halfW * sw;
      const pz = cz + tz * halfL * sl + nz * halfW * sw;
      if (hitsGroundObstacle(px, pz, opts)) return false;
    }
    return true;
  };
  const hitsGroundRoadOrRail = (x, z, pad = 1.8) => hitsGroundObstacle(x, z, { roadPad: pad, railPad: pad + 0.2, waterPad: pad, bldgPad: -1 });
  {
    const G = new Map(), C = GRS_C;
    const addRailSeg = (a, b) => {
      const seg = [a[0], a[1], b[0], b[1], -1];
      for (let cx = Math.floor((Math.min(a[0], b[0]) - 5) / C); cx <= Math.floor((Math.max(a[0], b[0]) + 5) / C); cx++)
        for (let cz = Math.floor((Math.min(a[1], b[1]) - 5) / C); cz <= Math.floor((Math.max(a[1], b[1]) + 5) / C); cz++) {
          const k = cx + ',' + cz;
          let arr = G.get(k); if (!arr) { arr = []; G.set(k, arr); } arr.push(seg);
          let arrR = GND_RAIL_SEGS.get(k); if (!arrR) { arrR = []; GND_RAIL_SEGS.set(k, arrR); } arrR.push(seg);
        }
    };
    const gndEP = new Map(), epCell = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8);
    const addGndEP = (pt, w) => { const k = epCell(pt[0], pt[1]); if (!gndEP.has(k)) gndEP.set(k, []); gndEP.get(k).push([pt[0], pt[1], w || 0]); };
    const touchesGround = (pt, tol = 1.8) => {
      const gx = Math.floor(pt[0] / 8), gz = Math.floor(pt[1] / 8);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        for (const q of gndEP.get((gx + ox) + ',' + (gz + oz)) || []) {
          if (Math.hypot(q[0] - pt[0], q[1] - pt[1]) <= tol) return true;
        }
      }
      return false;
    };
    const groundWidthAt = (pt, tol = 2.0) => {
      const gx = Math.floor(pt.x / 8), gz = Math.floor(pt.z / 8);
      let best = 0, bd = tol;
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        for (const q of gndEP.get((gx + ox) + ',' + (gz + oz)) || []) {
          const d = Math.hypot(q[0] - pt.x, q[1] - pt.z);
          if (d <= bd && q[2] > 2) { bd = d; best = q[2]; }
        }
      }
      return best;
    };
    for (const r of REC.r) {
      if (UP_FOOTPRINT_IDS.has(r.id) && r.p) {
        const section = eastway.get(r.id);
        const p = section?.points || r._pts || (r._pts = pts2(r.p));
        const hwR = (section ? 6.8 : r.w || 6) * 0.5 + 1.4;
        for (let i = 0; i < p.length - 1; i++) indexSegToGrid(GND_UP_SEGS, p[i], p[i + 1], hwR, r.id, r.c);
        continue;
      }
      if (!r.y && (ROADCLS[r.c] || [0, 0])[1] >= 1) {
        const p = r._pts || (r._pts = pts2(r.p)), hwR = (r.w || 6) * 0.5;
        for (let i = 0; i < p.length - 1; i++) indexSegToGrid(GND_ROAD_SEGS, p[i], p[i + 1], hwR, r.id, r.c);
        addGndEP(p[0], r.w); addGndEP(p[p.length - 1], r.w);
      } else if (SEMANGGI_1961_MAIN_IDS.has(r.id) && r.p) {
        /* Index flat ground stretches (|sg| >= 126 m) of Tol Dalam Kota & Gatot Subroto so 2017 turbine piers & Halte JPO still clear them 100%! */
        const p = r._pts || (r._pts = pts2(r.p)), hwR = (r.w || 10) * 0.5;
        for (let i = 0; i < p.length - 1; i++) {
          const mx = (p[i][0] + p[i + 1][0]) * 0.5, mz = (p[i][1] + p[i + 1][1]) * 0.5;
          if (Math.abs(semanggiSG(mx, mz)) >= 126.0) indexSegToGrid(GND_ROAD_SEGS, p[i], p[i + 1], hwR, r.id, r.c);
        }
        if (Math.abs(semanggiSG(p[0][0], p[0][1])) >= 126.0) addGndEP(p[0], r.w);
        if (Math.abs(semanggiSG(p[p.length - 1][0], p[p.length - 1][1])) >= 126.0) addGndEP(p[p.length - 1], r.w);
      }
    }
    for (const wr of REC.w) {
      if (wr.id === 'w330572240' || (wr.w || 0) < 4.0 || !wr.p) continue;
      const wp = pts2(wr.p), hwW = (wr.w || 6) * 0.5;
      for (let i = 0; i < wp.length - 1; i++) indexSegToGrid(GND_WATER_SEGS, wp[i], wp[i + 1], hwW, wr.id, 'water');
    }
    for (const br of REC.b) {
      if (!br.r || !br.r[0] || br.t === 'roof' || br.id === 'w500593024' || br.id === 'w500590679') continue;
      const bp = pts2(br.r[0]);
      let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
      for (let i = 0; i < bp.length; i++) {
        if (bp[i][0] < bx0) bx0 = bp[i][0]; if (bp[i][0] > bx1) bx1 = bp[i][0];
        if (bp[i][1] < bz0) bz0 = bp[i][1]; if (bp[i][1] > bz1) bz1 = bp[i][1];
      }
      const boxB = [bx0, bz0, bx1, bz1];
      for (let gx = Math.floor((bx0 - 2) / GRS_C); gx <= Math.floor((bx1 + 2) / GRS_C); gx++)
        for (let gz = Math.floor((bz0 - 2) / GRS_C); gz <= Math.floor((bz1 + 2) / GRS_C); gz++) {
          const k = gx + ',' + gz; let arr = BLDG_GRID.get(k); if (!arr) { arr = []; BLDG_GRID.set(k, arr); } arr.push(boxB);
        }
    }
    for (const r of REC.l) if (!r.y) { const p = pts2(r.p); for (let i = 0; i < p.length - 1; i++) addRailSeg(p[i], p[i + 1]); }
    const X = (a, b, c0, c1, d0, d1) => { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(a[0], a[1], b[0], b[1], c0, c1) * o(a[0], a[1], b[0], b[1], d0, d1) < 0 && o(c0, c1, d0, d1, a[0], a[1]) * o(c0, c1, d0, d1, b[0], b[1]) < 0; };
    const plLen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
    const vehBr = [], footBr = [];
    for (const r of REC.r) {
      if (!r.y || r._idxAccess || eastway.has(r.id) || CSW_SUPPRESS_FOOT_IDS.has(r.id)) continue;
      const p = r._pts || (r._pts = pts2(r.p)), L = plLen(p);
      let cross = false;
      for (let i = 0; i < p.length - 1 && !cross; i++) {
        const seen = new Set();
        for (let cx = Math.floor(Math.min(p[i][0], p[i + 1][0]) / C); cx <= Math.floor(Math.max(p[i][0], p[i + 1][0]) / C) && !cross; cx++)
          for (let cz = Math.floor(Math.min(p[i][1], p[i + 1][1]) / C); cz <= Math.floor(Math.max(p[i][1], p[i + 1][1]) / C) && !cross; cz++) {
            const k = cx + ',' + cz;
            for (const s of GND_ROAD_SEGS.get(k) || []) { if (seen.has(s)) continue; seen.add(s); if (X(p[i], p[i + 1], s[0], s[1], s[2], s[3])) { cross = true; break; } }
            if (!cross) for (const s of G.get(k) || []) { if (seen.has(s)) continue; seen.add(s); if (X(p[i], p[i + 1], s[0], s[1], s[2], s[3])) { cross = true; break; } }
          }
      }
      const foot = (ROADCLS[r.c] || [0, 0])[1] === 0;
      if (TOMANG_BRIDGE_IDS.has(r.id)) {
        r.arch = true; r.y = 5.6; r.bk = 'arch'; r.rl = 0;
        continue;
      }
      if (SUDIRMAN_BRIDGE_IDS.has(r.id)) {
        r.arch = true; r.y = 6.8; r.bk = 'arch'; r.rl = 0;
        continue;
      }
      if (TOL_MERAK_IDS.has(r.id)) {
        /* Tanggul elevated Tol Jakarta–Merak (+4.65 m di atas Jl. Arjuna Utara/Selatan + melandai mulus ke Simpang Susun Tomang!) */
        r.y = 4.08; r.bk = 'tol_merak'; r.rl = 0;
        continue;
      }
      if (r.bk === 'semanggi1961') {
        r.rl = 0;
        continue;
      }
      r._brPts = p; r._brL = L; r._brCross = cross;
      if (foot) footBr.push(r); else vehBr.push(r);
    }
    /* Helper klaster simpul spasial eksak dengan hash 4m (O(1) per simpul, bebas batas grid!) */
    const buildGraph = (arr, tol = 1.5) => {
      const nodes = [], ng = new Map(), nc = Math.max(4, tol * 2);
      const addNode = pt => {
        const gx = Math.floor(pt[0] / nc), gz = Math.floor(pt[1] / nc);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const b = ng.get((gx + dx) + ',' + (gz + dz));
          if (!b) continue;
          for (let k = 0; k < b.length; k++) {
            const i = b[k];
            if (Math.hypot(nodes[i].x - pt[0], nodes[i].z - pt[1]) <= tol) return i;
          }
        }
        const id = nodes.length;
        nodes.push({ x: pt[0], z: pt[1], inc: [] });
        const key = gx + ',' + gz; let b = ng.get(key); if (!b) { b = []; ng.set(key, b); } b.push(id);
        return id;
      };
      arr.forEach((r, idx) => {
        const p = r._brPts;
        r._nA = addNode(p[0]); r._nB = addNode(p[p.length - 1]);
        nodes[r._nA].inc.push({ idx, end: 0, other: r._nB, L: r._brL });
        nodes[r._nB].inc.push({ idx, end: 1, other: r._nA, L: r._brL });
      });
      return nodes;
    };
    /* 1) Promosi komponen JPO pejalan kaki + klasifikasi 3 tipologi arsitektur Jakarta ('tol' Jasa Marga louver, 'dki' revitalisasi modern, 'std' arteri standar) */
    {
      const mwSegs = [];
      for (const mr of REC.r) {
        if (!/^motorway/.test(mr.c || '') || !mr.p) continue;
        const mp = pts2(mr.p);
        for (let k = 0; k < mp.length - 1; k++) mwSegs.push([mp[k][0], mp[k][1], mp[k + 1][0], mp[k + 1][1]]);
      }
      const lrtSegs = [];
      for (const lr of REC.l) {
        if (!/LRT\s+Jabodebek/i.test(lr.n || '') || !lr.p) continue;
        const lp = pts2(lr.p);
        for (let k = 0; k < lp.length - 1; k++) lrtSegs.push([lp[k][0], lp[k][1], lp[k + 1][0], lp[k + 1][1]]);
      }
      const ptNearSegs = (segs, px, pz, rad = 24) => {
        for (let k = 0; k < segs.length; k++) {
          const [ax, az, bx, bz] = segs[k];
          if (px < Math.min(ax, bx) - rad || px > Math.max(ax, bx) + rad || pz < Math.min(az, bz) - rad || pz > Math.max(az, bz) + rad) continue;
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
          if (Math.hypot(ax + dx * u - px, az + dz * u - pz) < rad) return true;
        }
        return false;
      };
      const ptNearMw = (px, pz, rad = 24) => ptNearSegs(mwSegs, px, pz, rad);
      const ptNearLrt = (px, pz, rad = 10.5) => ptNearSegs(lrtSegs, px, pz, rad);
      const fnodes = buildGraph(footBr, 1.5), seen = new Uint8Array(footBr.length);
      const jpoComps = [];
      for (let i = 0; i < footBr.length; i++) {
        if (seen[i]) continue;
        const comp = [], q = [i]; seen[i] = 1;
        while (q.length) {
          const cur = q.shift(), r = footBr[cur]; comp.push(r);
          for (const ni of [r._nA, r._nB]) for (const adj of fnodes[ni].inc) if (!seen[adj.idx]) { seen[adj.idx] = 1; q.push(adj.idx); }
        }
        const isJpo = comp.some(r => r._brCross || (r.ly || 1) >= 2);
        let jpoTyp = 'std', underLrt = false;
        if (isJpo) {
          let sx = 0, sz = 0, sn = 0, nearMw = comp.some(r => r.id === 'w557274373');
          for (const r of comp) {
            const pts = r._brPts || [];
            for (let k = 0; k < pts.length; k++) {
              sx += pts[k][0]; sz += pts[k][1]; sn++;
              if (!nearMw && ptNearMw(pts[k][0], pts[k][1], 24)) nearMw = true;
              if (!underLrt && ptNearLrt(pts[k][0], pts[k][1], 10.5)) underLrt = true;
              if (k < pts.length - 1) {
                const mmx = (pts[k][0] + pts[k + 1][0]) * 0.5, mmz = (pts[k][1] + pts[k + 1][1]) * 0.5;
                if (!nearMw && ptNearMw(mmx, mmz, 24)) nearMw = true;
                if (!underLrt && ptNearLrt(mmx, mmz, 10.5)) underLrt = true;
              }
            }
          }
          const mx = sn ? sx / sn : 0, mz = sn ? sz / sn : 0;
          if (nearMw) jpoTyp = 'tol';
          else if (
            (mx > -1450 && mx < 280 && mz > -1750 && mz < 1950) ||
            (mx > -980 && mx < 1200 && mz > -2350 && mz < -1380) ||
            (mx < -3250 && mx > -4550 && mz > -1850 && mz < 350) ||
            (mx > -3350 && mx < -400 && mz >= 1950 && mz < 5300)
          ) jpoTyp = 'dki';
        }
        const jcid = isJpo ? jpoComps.length : -1;
        if (isJpo) jpoComps.push(comp);
        /* JPO melintas DI BAWAH viaduk LRT Jabodebek (soffit 8.92 m): turunkan dek ke y=4.65 m (puncak kanopi 7.85 m -> celah aman >= 1.05 m di bawah U-girder LRT & tetap >= 4.4 m di atas bus!) */
        const jpoY = underLrt ? 4.65 : 5.6;
        for (const r of comp) { r.bk = isJpo ? 'jpo' : 'kali'; r.y = isJpo ? jpoY : 0.55; r.rl = isJpo ? 0 : 10; if (isJpo) { r._jpoTyp = jpoTyp; r._jpoCid = jcid; r._underLrt = underLrt; } }
      }
      ctx._jpoCompsTmp = jpoComps;
    }
    /* 2) Promosi komponen flyover kendaraan + Multi-Source Dijkstra 3-Tier C1 Smoothstep Solver! */
    {
      const jpoComps = ctx._jpoCompsTmp || [];
      delete ctx._jpoCompsTmp;
      const vnodes = buildGraph(vehBr, 1.5), seen = new Uint8Array(vehBr.length);
      const flyComps = [];
      for (let i = 0; i < vehBr.length; i++) {
        if (seen[i]) continue;
        const comp = [], q = [i]; seen[i] = 1;
        while (q.length) {
          const cur = q.shift(), r = vehBr[cur]; comp.push(r);
          for (const ni of [r._nA, r._nB]) for (const adj of vnodes[ni].inc) if (!seen[adj.idx]) { seen[adj.idx] = 1; q.push(adj.idx); }
        }
        const totL = comp.reduce((s, r) => s + r._brL, 0);
        const allNarrowService = comp.every(r => r.c === 'service' && (r.w || 3.5) <= 4.0);
        const isFly = !allNarrowService && comp.some(r => r._brCross || (r.ly || 1) >= 2) && !(comp.length === 1 && totL < 55 && (comp[0].ly || 1) <= 1);
        if (!isFly) {
          for (const r of comp) { r.bk = 'kali'; r.y = 0.55; r.rl = 10; }
        } else {
          const cid = flyComps.length;
          flyComps.push(comp);
          for (const r of comp) { r.bk = 'fly'; r._cid = cid; }
        }
      }
      /* Deteksi flyover-di-atas-flyover (lyU > lyV) + flyover-vs-JPO 3D clearance agar Simpang Grogol, Casablanca, S. Parman, & Tomang 100% nol tabrakan vertikal! */
      const flyWays = vehBr.filter(r => r.bk === 'fly');
      const jpoWays = footBr.filter(r => r.bk === 'jpo');
      const crossesLowerFly = new Set();
      const crossesLowerJpo = new Set();
      const jpoUnderFlyPairs = []; // [jpoCid, flyCid]
      const jpoOverFlyPairs = [];  // [jpoCid, flyCid]
      for (let i = 0; i < flyWays.length; i++) {
        const a = flyWays[i], lyA = a.ly || 1;
        const pA = a._brPts;
        if (lyA >= 2) {
          for (let j = 0; j < flyWays.length; j++) {
            const b = flyWays[j], lyB = b.ly || 1; if (lyB >= lyA || a._cid === b._cid) continue;
            const pB = b._brPts; let hit = false;
            for (let u = 0; u < pA.length - 1 && !hit; u++)
              for (let v = 0; v < pB.length - 1 && !hit; v++)
                if (X(pA[u], pA[u + 1], pB[v][0], pB[v][1], pB[v + 1][0], pB[v + 1][1])) hit = true;
            if (hit) { crossesLowerFly.add(a.id); break; }
          }
        }
        for (let j = 0; j < jpoWays.length; j++) {
          const b = jpoWays[j], lyB = b.ly || 1;
          const pB = b._brPts; let hit = false;
          for (let u = 0; u < pA.length - 1 && !hit; u++)
            for (let v = 0; v < pB.length - 1 && !hit; v++)
              if (X(pA[u], pA[u + 1], pB[v][0], pB[v][1], pB[v + 1][0], pB[v + 1][1])) hit = true;
          if (!hit) continue;
          if (lyA > lyB) { crossesLowerJpo.add(a.id); jpoUnderFlyPairs.push([b._jpoCid, a._cid]); }
          else if (lyB > lyA) { jpoOverFlyPairs.push([b._jpoCid, a._cid]); }
        }
      }
      /* Promosi & elevasi khusus jembatan layang Tanah Abang:
         - Flyover Jatibaru (w776898790, w28799323) & Flyover KS Tubun (w18081192, w492945036) melintasi 6 rel KRL aktif -> puncak 8.6 m (ruang bebas >= 1.45 m di atas kawat listrik aliran atas 5.75 m!)
         - Flyover Fachrudin / Cideng (w28706767, w28799336, w493578195, w493578196, w678368784, w491571570) melintasi Jl. Jatibaru -> puncak 7.2 m */
      const TA_RAIL_FLY = new Set(['w776898790', 'w28799323', 'w18081192', 'w492945036']);
      const TA_CITY_FLY = new Set(['w28706767', 'w28799336', 'w493578195', 'w493578196', 'w678368784', 'w491571570']);
      /* KEDUA lengkung turbin Simpang Susun Semanggi 2017 (Loop 1 Grogol->Blok M & Loop 2 Cawang->HI) melangkah bersih di +13.6 m (7.0 m di atas Tol Dalam Kota +6.6 m!) */
      const SEMANGGI_TURBINE = new Set(['w28196854', 'w551564889', 'w506871878', 'w456934777', 'w525856264', 'w551564894', 'w506871877']);
      const normRp = rp => Array.isArray(rp) ? rp : (rp ? [1, 1] : [0, 0]);
      /* Puncak elevasi per komponen (6.5 m / 7.2 m / 8.6 m / 10.8 m Grogol & Casablanca over JPO / 11.5 m / 13.6 m Semanggi 2017 / 16.5 m / 20.5 m Koridor 13 CSW Skyway!) */
      const compPeak = flyComps.map(comp => {
        let pk = 6.5;
        const isKor13 = comp.some(r => r.c === 'busway' && r._brPts && r._brPts.some(p => p[1] > 5500));
        if (isKor13) return 21.8;
        for (const r of comp) {
          const ly = r.ly || 1;
          if (TA_RAIL_FLY.has(r.id)) pk = Math.max(pk, 8.6);
          else if (TA_CITY_FLY.has(r.id)) pk = Math.max(pk, 7.2);
          else if (SEMANGGI_TURBINE.has(r.id)) pk = Math.max(pk, 13.6);
          if (ly >= 3) pk = Math.max(pk, 16.5);
          else if (ly === 2 && (crossesLowerFly.has(r.id) || r._brL > 150)) pk = Math.max(pk, 11.5);
          else if (ly >= 2 && crossesLowerJpo.has(r.id)) pk = Math.max(pk, 10.8);
        }
        return pk;
      });
      /* Terapkan elevasi JPO terkopel 3D:
         - JPO di bawah flyover 10.8 m (Grogol Reformasi, Casablanca) turun ke 5.1 m -> celah udara bebas ~1.91 m di bawah soffit box girder & 4.49 m di atas busway!
         - JPO di atas flyover (w1316970112 S. Parman Central Park) naik ke peakFly + 5.6 m (~12.1 m) -> bebas penuh melangkahi truk tol/flyover! */
      const jpoUnderLowFly = new Set();
      for (const [jcid, fcid] of jpoUnderFlyPairs) {
        if (compPeak[fcid] < 15.0 && jpoComps[jcid]) {
          jpoUnderLowFly.add(jcid);
          for (const jr of jpoComps[jcid]) jr.y = Math.min(jr.y, 5.1);
        }
      }
      for (const [jcid, fcid] of jpoOverFlyPairs) {
        if (jpoComps[jcid]) {
          const targetY = compPeak[fcid] + 5.6;
          for (const jr of jpoComps[jcid]) jr.y = Math.max(jr.y, targetY);
        }
      }
      /* JPO-Over-Halte 3D Clearance Invariant:
         Setiap JPO yang melintasi Halte TransJakarta darat (kecuali yang terikat di kolong flyover rendah < 15 m seperti Grogol)
         wajib naik di atas puncak atap Halte + 1.55 m (dek JPO 6.80..7.20 m -> soffit girder >= 1.35 m BERSIH di atas atap Halte -> NOL potong atap!) */
      {
        const SKIP_H = new Set(['w1225902150', 'r16738416', 'w1302415715']);
        const WING_H = new Set(['w1233571414', 'w1233820853', 'w1233838806', 'w1302415718', 'w1302415719', 'w1239624799', 'w1240891736', 'w1225579112', 'w1284828518', 'w1284828519']);
        const halteBoxes = [];
        for (const hb of REC.b) {
          if (SKIP_H.has(hb.id) || !hb.r || !hb.r[0]) continue;
          if (hb.t !== 'transportation' && !/Halte|BRT/i.test(hb.n || '')) continue;
          const hpts = pts2(hb.r[0]);
          let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
          for (let k = 0; k < hpts.length; k++) {
            const hx = hpts[k][0], hz = hpts[k][1];
            if (hx < x0) x0 = hx; if (hx > x1) x1 = hx; if (hz < z0) z0 = hz; if (hz > z1) z1 = hz;
          }
          const roofH = WING_H.has(hb.id) ? 5.35 : 4.95;
          halteBoxes.push([x0 - 2.0, z0 - 2.0, x1 + 2.0, z1 + 2.0, roofH]);
        }
        const segHitsBox = (a, b, bx0, bz0, bx1, bz1) => {
          if (Math.max(a[0], b[0]) < bx0 || Math.min(a[0], b[0]) > bx1 || Math.max(a[1], b[1]) < bz0 || Math.min(a[1], b[1]) > bz1) return false;
          for (let s = 0; s <= 1.001; s += 0.125) {
            const px = a[0] + (b[0] - a[0]) * s, pz = a[1] + (b[1] - a[1]) * s;
            if (px >= bx0 && px <= bx1 && pz >= bz0 && pz <= bz1) return true;
          }
          return false;
        };
        for (let jcid = 0; jcid < jpoComps.length; jcid++) {
          if (jpoUnderLowFly.has(jcid)) continue;
          const comp = jpoComps[jcid];
          let maxRoof = 0;
          for (const jr of comp) {
            const p = jr._brPts || [];
            for (let i = 0; i < p.length - 1; i++) {
              for (let hi = 0; hi < halteBoxes.length; hi++) {
                const hb = halteBoxes[hi];
                if (segHitsBox(p[i], p[i + 1], hb[0], hb[1], hb[2], hb[3])) maxRoof = Math.max(maxRoof, hb[4]);
              }
            }
          }
          if (maxRoof > 0) {
            const targetY = maxRoof + 1.55;
            for (const jr of comp) jr.y = Math.max(jr.y, targetY);
          }
        }
      }
      /* Multi-source Dijkstra distGnd[nid] — ujung tepi slab (z=±1984 / x=±slab) tetap melayang datar! */
      const onSlabEdge = nd => nd.x <= SX0 + 10 || nd.x >= SX1 - 10 || nd.z <= SZ0 + 10 || nd.z >= SZ1 - 10;
      const distGnd = new Float64Array(vnodes.length).fill(Infinity);
      const pq = [];
      for (let nid = 0; nid < vnodes.length; nid++) {
        const nd = vnodes[nid];
        const flyInc = nd.inc.filter(e => vehBr[e.idx].bk === 'fly');
        if (flyInc.length !== 1 || onSlabEdge(nd)) continue;
        const e0 = flyInc[0], r0 = vehBr[e0.idx], rp0 = normRp(r0.rp);
        /* Koridor 13 elevated skyway (z > 5500) turun mulus ke permukaan di portal timur Tendean (x > 240)
           SERTA ramp turun Trunojoyo (w760210690) & ramp naik Wolter Monginsidi (w760209693); sisanya tetap melayang datar +21.8 m! */
        const isKor13End = r0.c === 'busway' && nd.z > 5500;
        const isKor13Ramp = r0.id === 'w760210690' || r0.id === 'w760209693';
        if (isKor13End && nd.x < 240 && !isKor13Ramp) continue;
        if (touchesGround([nd.x, nd.z], 2.8) || rp0[e0.end]) {
          distGnd[nid] = 0; pq.push(nid);
        }
      }
      while (pq.length) {
        let bestI = 0;
        for (let k = 1; k < pq.length; k++) if (distGnd[pq[k]] < distGnd[pq[bestI]]) bestI = k;
        const u = pq.splice(bestI, 1)[0], du = distGnd[u];
        for (const e of vnodes[u].inc) {
          if (vehBr[e.idx].bk !== 'fly') continue;
          const nd = du + e.L;
          if (nd < distGnd[e.other]) { distGnd[e.other] = nd; pq.push(e.other); }
        }
      }
      /* Hitung compRL konstan + harmonisasi lebar kontinu + miter normal simpul -> 0.000 m patahan elevasi & 0.000 m anak tangga lebar! */
      flyComps.forEach((comp, cid) => {
        const pk = compPeak[cid];
        let maxD = 0;
        for (const r of comp) {
          const dA = distGnd[r._nA], dB = distGnd[r._nB], L = r._brL;
          let dm = 0;
          if (isFinite(dA) && isFinite(dB)) dm = Math.min(Math.max(dA, dB), (dA + dB + L) * 0.5);
          else if (isFinite(dA)) dm = dA + L;
          else if (isFinite(dB)) dm = dB + L;
          else dm = 9999;
          if (dm > maxD) maxD = dm;
        }
        /* Kemiringan ramp teknik sipil (~6.5-7.5%): naik mulus di oprit beton SEBELUM simpang, lalu DATAR konsisten melintasi simpang!
           Khusus jembatan pendek KS Tubun (w18081192, w492945036) yang langsung melangkahi 6 rel KRL di x=-1821..-1836:
           pakai oprit rapat RL=26 m dengan puncak 7.8 m agar kurva jembatan halus tanpa patah sambil tetap bersih di atas kereta KRL! */
        const isKsTubunBr = comp.some(r => r.id === 'w18081192' || r.id === 'w492945036');
        const RL = isKsTubunBr ? 32.0 : Math.min(pk * 11.2, Math.max(36.0, maxD * 0.65));
        /* Harmonisasi lebar per grup (kelas, lajur) dalam 1 komponen -> hapus total lompatan OSM 13m <-> 10.08m <-> 9.43m di Tol Tomang! */
        const wGroups = new Map();
        for (const r of comp) {
          const gk = (r.c || '') + '|' + (r.ln || 0);
          if (!wGroups.has(gk)) wGroups.set(gk, []);
          wGroups.get(gk).push(r);
        }
        for (const [gk, arr] of wGroups) {
          const ws = arr.map(r => r.w || 8).sort((a, b) => a - b);
          let targetW = ws[Math.floor(ws.length * 0.5)];
          if (arr[0].c === 'motorway' && (arr[0].ln || 0) >= 3) targetW = 10.6;
          else if (arr[0].c === 'motorway_link' && (arr[0].ln || 0) === 2) targetW = 7.2;
          else if (arr[0].id === 'w560008527') targetW = 8.8;
          for (const r of arr) r.w = targetW;
        }
        for (const r of comp) {
          r.y = isKsTubunBr ? 7.3 : pk; r.rl = RL; r._dA = distGnd[r._nA]; r._dB = distGnd[r._nB];
          if (isKsTubunBr) r._parabolicCrest = true;
        }
      });
      /* Simpul sambungan flyover: tandai ujung tersambung (_connA/_connB), lebar bersama (_wA/_wB), & normal miter bersama (_nStart/_nEnd)! */
      for (let nid = 0; nid < vnodes.length; nid++) {
        const nd = vnodes[nid];
        const flyInc = nd.inc.filter(e => vehBr[e.idx].bk === 'fly');
        if (!flyInc.length) continue;
        if (flyInc.length >= 2) {
          const avgW = flyInc.reduce((s, e) => s + (vehBr[e.idx].w || 8), 0) / flyInc.length;
          for (const e of flyInc) {
            const r = vehBr[e.idx];
            if (e.end === 0) { r._connA = true; r._wA = avgW; }
            else { r._connB = true; r._wB = avgW; }
          }
          if (flyInc.length === 2) {
            const [e0, e1] = flyInc, r0 = vehBr[e0.idx], r1 = vehBr[e1.idx];
            const outTan = (r, end) => {
              const p = r._brPts, a = end === 0 ? p[0] : p[p.length - 1], b = end === 0 ? p[1] : p[p.length - 2];
              const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
              return [dx / l, dz / l];
            };
            const u0 = outTan(r0, e0.end), u1 = outTan(r1, e1.end);
            const tIn = [-u0[0], -u0[1]], tOut = [u1[0], u1[1]];
            if (tIn[0] * tOut[0] + tIn[1] * tOut[1] > 0.25) {
              let tx = tIn[0] + tOut[0], tz = tIn[1] + tOut[1];
              const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
              const nx = tz, nz = -tx, dot = nx * tIn[1] - nz * tIn[0], m = 1 / Math.max(0.70, Math.abs(dot));
              const nm = [nx * m, nz * m], nmNeg = [-nx * m, -nz * m];
              if (e0.end === 1) r0._nEnd = nm; else r0._nStart = nmNeg;
              if (e1.end === 0) r1._nStart = nm; else r1._nEnd = nmNeg;
            }
          }
        } else {
          const e0 = flyInc[0], r0 = vehBr[e0.idx], gw = groundWidthAt(nd, 2.2);
          if (gw > 2 && Math.abs(gw - r0.w) <= 3.5) {
            if (e0.end === 0) r0._wA = gw; else r0._wB = gw;
          }
        }
      }
    }
  }
  const ISTANA_DRIVE_IDS = new Set(['w674368509', 'w201190478', 'w201190474', 'w736400261', 'w950115082', 'w916231051',
    'w674361318', 'w674361319', 'w674361320', 'w674361321', 'w674361325', 'w674361326', 'w760195731', 'w760195732', 'w916235621', 'w1057795851']);
  const Bs = new Buckets(), Bw = new Buckets(), Bp = new GB(); var JPOSEG = [];
  const GT_TOMANG_STUB_IDS = new Set(['w1319676915', 'w1319676917', 'w1492418282', 'w514166633']); // potongan tangga/footway OSM putus di atas bahu Tol Simpang Susun (bukan JPO w557274373)
  /* Pass 1: Bangun PL, kurva halus, profil elevasi yfn(s) (termasuk Tomang & SCBD Underpass!), dan daftar FLY_DECKS 3D */
  const ROAD_PREP = [];
  GAP_FILL_GRID.clear();
  let _rt0 = performance.now(), _ri0 = 0;
  for (const r of REC.r) {
    if ((++_ri0 & 1023) === 0 && performance.now() - _rt0 > 24) { await tick0(); _rt0 = performance.now(); }
    if (GT_TOMANG_STUB_IDS.has(r.id) || CSW_SUPPRESS_FOOT_IDS.has(r.id)) continue;
    let pts = r._slipiTrace || pts2(r.p);
    /* Underpass Tomang: geser halus +1.35 m ke selatan (+0.60, +1.21) agar bersih dari jalur busway utara w722458805! */
    const UP_DX = 0.60, UP_DZ = 1.21;
    let isUnderpass = false;
    const section = eastway.get(r.id);
    if (r.id === TOMANG_UP_GORE_ID) {
      const n = pts.length;
      pts = pts.map((p, i) => { const f = i / Math.max(1, n - 1); return [p[0] + UP_DX * f, p[1] + UP_DZ * f]; });
      r.w = 6.2;
    } else if (r.id === 'w762108343' || r.id === 'w164123508' || r.id === 'w560008525') {
      pts = pts.map(p => [p[0] + UP_DX, p[1] + UP_DZ]);
      r.w = 6.0; isUnderpass = true;
    } else if (r.id === 'w164123498') {
      const plTmp = new PL(pts);
      pts = pts.map((p, i) => { const f = Math.max(0, 1 - plTmp.c[i] / 68); return [p[0] + UP_DX * f, p[1] + UP_DZ * f]; });
      r.w = 5.6; isUnderpass = true;
    } else if (r.id === 'w557274373') {
      /* JPO Gerbang Tol Tomang: tarik ujung NE dari [-3720.5,-255.5] (nyerempet lajur Tol Simpang Susun w164124681) mundur 4.4 m ke tengah pulau rumput hijau (-3724.0,-258.2)! */
      pts = [[-3724.0, -258.2], [-3743.5, -273.0]];
    } else if (section) {
      // The two native tunnel records replace, not accompany, the legacy span.
      if (section.points) pts = section.points;
      r.w = section.role === 'east' ? 6.7 : 6.8;
      r.n = 'Jl. Underpass SCBD';
      isUnderpass = true;
    } else if (TA_UP_IDS.has(r.id)) {
      /* Underpass Tanah Abang (Jl. KH Mas Mansyur / Jl. Fachrudin): twin sunken 2-lane carriageways (y = -4.2 m) beneath North U-turn (z=356..396), JMTA Skybridge (z=440), & South Fachrudin crossing (z=500..536)! */
      r.w = 5.4; r.ln = 2; isUnderpass = true;
    } else if (r.id === TOMANG_UP_BUSWAY_ID) {
      const n = pts.length;
      pts = pts.map((p, i) => { const f = Math.sin(Math.PI * (i / Math.max(1, n - 1))); return [p[0] - 0.16 * f, p[1] - 0.32 * f]; });
      r.w = 3.6;
    } else if (r.id === 'w30177600') {
      /* Jalan Arjuna Utara (verifikasi Google Maps z19 & Street View Apr 2025): mepet langsung ke dinding penahan utara Tol Jakarta–Tangerang (0.000 m geser palsu -> nol celah rumput & nol tabrak gedung w521154251!) */
      r.w = 5.8; r.ln = 2; r.o = 0;
    } else if (r.id === TOL_MERAK_UNDERPASS_ID) {
      /* Terowongan Twin-Barrel Tanjung Duren Selatan (w406822994): 2 lajur DUA ARAH sejajar kedua lubang portal 2.8m! */
      r.w = 9.6; r.ln = 2; r.o = 0;
    } else if (r.id === 'w509530226') {
      /* Jalan Arjuna Selatan (verifikasi Google Maps z19 & Street View Mei 2025): mepet ke bahu selatan Tol Jakarta–Tangerang;
         jaga jarak minimum center-to-center >= 8.45 m (dinding tol 5.05 m + hw 3.10 m + got 0.30 m) hanya di 4 simpul paling rapat (maks 0.73 m, nol celah rumput & 0 tabrak gedung!) */
      const tolSRaw = REC.r.filter(x => x.id === 'w509530221' || x.id === 'w406822998' || x.id === 'w406822997').map(x => pts2(x.p));
      const MIN_C2C = 8.45;
      pts = pts.map(p => {
        let bestD = 1e9, qx = 0, qz = 0;
        for (const tp of tolSRaw) {
          for (let j = 0; j < tp.length - 1; j++) {
            const ax = tp[j][0], az = tp[j][1], dx = tp[j + 1][0] - ax, dz = tp[j + 1][1] - az, l2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2));
            const cx = ax + dx * t, cz = az + dz * t, d = Math.hypot(p[0] - cx, p[1] - cz);
            if (d < bestD) { bestD = d; qx = cx; qz = cz; }
          }
        }
        if (bestD < MIN_C2C && bestD > 0.1) {
          const k = (MIN_C2C - bestD) / bestD;
          return [p[0] + (p[0] - qx) * k, p[1] + (p[1] - qz) * k];
        }
        return p;
      });
      r.w = 6.2; r.ln = 2; r.o = 0;
    } else if (r.id === 'w453631215' || r.id === 'w1225902168') {
      /* Koridor 1 TransJakarta pengapit Portal Transisi MRT Sisingamangaraja (z=5478..5712):
         OSM salah menandai w=7.4m / 2 lajur sehingga aspal merah & bus masuk menerobos dinding terowongan MRT!
         Kunci ke 1 lajur steril (w=3.4m, ln=1) & geser simpul interior keluar >=1.95 m dari dinding U-trough MRT
         sambil mempertahankan simpul ujung (0 & last) tetap persis agar graf lalu lintas tetap tersambung 100%! */
      const isEast = r.id === 'w453631215';
      const subP = subdividePL(new PL(pts), 14).p;
      pts = subP.map((p, i) => {
        if (i === 0 || i === subP.length - 1) return p;
        const z = p[1];
        const mIn = THREE.MathUtils.smoothstep(z, 5482, 5508) * (1 - THREE.MathUtils.smoothstep(z, 5652, 5690));
        if (mIn <= 0.001) return p;
        const targetX = isEast ? Math.max(p[0], -3207.75) : Math.min(p[0], -3225.25);
        return [THREE.MathUtils.lerp(p[0], targetX, mIn), z];
      });
      r.w = 3.4; r.ln = 1;
    }
    if (!isUnderpass && r.tn && !r._semCovered) isUnderpass = true;
    if ((r.bk === 'fly' || (r.bk === 'semanggi1961' && SEMANGGI_CLOVER_META[r.id])) && pts.length >= 4) {
      pts = smoothCurvePts(pts, 0.20);
    } else if (!r.y && !isUnderpass && DRIVE_ANY(r.c) && pts.length >= 3) {
      /* Endpoint-preserving G1 circular-tangent arc-fillet smoothing on ALL ground roads, avenues, ramps, service loops, & Busways! */
      pts = filletGroundRoad(r, pts, mLiteRoad);
    }
    let pl = new PL(pts); if (pl.L < 1.5) continue;
    const isPalDrive = ISTANA_DRIVE_IDS.has(r.id);
    const [yBase, cls] = isPalDrive ? [0.136, 0] : (ROADCLS[r.c] || [0.30, 1]), foot = cls === 0, yb = r.y || 0;
    if (yb && r.bk !== 'jpo') {
      const subStep = (r.id === 'w18081192' || r.id === 'w492945036') ? 2.5 : ((r.bk === 'fly' || r.bk === 'arch' || r.bk === 'tol_merak' || r.bk === 'semanggi1961') ? 4 : 8);
      pl = subdividePL(pl, subStep);
    }
    if (isUnderpass) pl = subdividePL(pl, 4);
    const rSeed = parseInt((r.id || '0').slice(1)) || 0, stagger = (r.bk === 'tol_merak' || r.bk === 'semanggi1961' || SUDIRMAN_BRIDGE_IDS.has(r.id)) ? (SUDIRMAN_BRIDGE_IDS.has(r.id) && r.c === 'busway' ? 0.014 : 0) : (r.bk === 'fly' ? ((r._nStart || r._nEnd) ? 0 : ((rSeed % 17) / 17) * 0.012) : (foot ? ((rSeed % 13) / 13) * 0.005 : ((rSeed % 17) / 17) * 0.014)), y0 = isPalDrive ? 0.162 : (yBase + stagger);
    const rp = r.bk === 'jpo' ? [0, 0] : (Array.isArray(r.rp) ? r.rp : (r.rp ? [1, 1] : [0, 0]));
    let yfn = null, wfn = null, nOvr = null;
    if (isUnderpass) {
      r.underpass = true; r.bk = 'underpass';
      const L = pl.L;
      if (r.id === 'w762108343') {
        yfn = s => { const t = THREE.MathUtils.smoothstep(s, 10, Math.max(20, L - 5)); return THREE.MathUtils.lerp(y0, -4.2, t); };
      } else if (r.id === 'w164123508' || r.id === 'w560008525') {
        yfn = () => -4.2;
      } else if (r.id === 'w164123498') {
        yfn = s => { const t = THREE.MathUtils.smoothstep(s, 4, 68); return THREE.MathUtils.lerp(-4.2, y0, t); };
      } else if (r._idxAccess) {
        yfn = s => idxY(r, s, L);
      } else if (section) {
        // All four pieces share the same surface height at the western split.
        section.profile = eastwayProfile(section.role, pl, ROADCLS.secondary[0]);
        yfn = section.profile.yfn;
      } else if (TA_UP_IDS.has(r.id)) {
        yfn = s => {
          const z = pl.at(Math.max(0, Math.min(L, s)))[1];
          const mN = THREE.MathUtils.smoothstep(z, 286, 344);
          const mS = 1 - THREE.MathUtils.smoothstep(z, 546, 606);
          return THREE.MathUtils.lerp(y0, -4.2, mN * mS);
        };
      } else {
        const depth = Math.min(-3.2, r.y || -4.2);
        yfn = () => depth;
      }
    } else if (yb) {
      if (r.bk === 'jpo') {
        yfn = () => y0 + yb;
      } else if (r.bk === 'tol_merak') {
        if (r.id === 'w509530222' || r.id === 'w509530221') {
          /* Profil elevasi nyata Tol Jakarta–Tangerang (verifikasi Street View Apr–Mei 2025: 1 Jl. Arjuna Utara, 44 Jl. Arjuna Utara, 4 Jl. Arjuna Sel.):
             barat (x <= -4160, depan Komplek BI & Mega Anggrek) landai dekat grade (y0 + 0.58 m), lalu menanjak halus ke +4.65 m menuju Terowongan Tanjung Duren Selatan! */
          yfn = s => {
            const px = pl.at(Math.max(0, Math.min(pl.L, s)))[0];
            const ramp = THREE.MathUtils.smoothstep(px, -4165, -3980);
            return y0 + THREE.MathUtils.lerp(0.58, yb, ramp);
          };
        } else if (TOL_MERAK_HIGH_IDS.has(r.id)) {
          yfn = () => y0 + yb;
        } else if (r.id === 'w406822995') {
          yfn = s => y0 + yb * (1 - THREE.MathUtils.smoothstep(s, 6, Math.max(12, pl.L - 4)));
        } else if (r.id === 'w406822997') {
          yfn = s => y0 + yb * THREE.MathUtils.smoothstep(s, 4, Math.max(12, pl.L - 6));
        } else {
          yfn = () => y0 + yb;
        }
      } else if (r.bk === 'semanggi1961') {
        const clMeta = SEMANGGI_CLOVER_META[r.id];
        if (clMeta) {
          /* 4 Daun Semanggi Cloverleaf Loops:
             - Exact 0.000 m elevation match to Jl. Gatot Subroto bridge approach at gEnd
             - Holds y >= 5.65 m cleanly across its ground bypass underpass (gapS ± 12 m -> >4.2 m truck headroom!)
             - Smooth C1 descent (~3.6% civil grade) down to exact Jl. Sudirman grade y0 at the opposite end! */
          const gPt = clMeta.gEnd === 0 ? pl.p[0] : pl.p[pl.p.length - 1];
          const yG = semanggiMainY(gPt[0], gPt[1], y0);
          let gapS = pl.L * 0.5, bestD = 1e9;
          for (let i = 0; i < pl.p.length; i++) {
            const d = Math.hypot(pl.p[i][0] - clMeta.gapPt[0], pl.p[i][1] - clMeta.gapPt[1]);
            if (d < bestD) { bestD = d; gapS = pl.c[i]; }
          }
          r._semGapS = gapS;
          const yBridge = Math.max(5.65, yG);
          if (clMeta.gEnd === 0) {
            const sKnee = Math.min(pl.L - 35, gapS + 14.0);
            yfn = s => {
              if (s <= sKnee) return THREE.MathUtils.lerp(yG, yBridge, THREE.MathUtils.smoothstep(s, 0, Math.max(12, sKnee)));
              return THREE.MathUtils.lerp(yBridge, y0, THREE.MathUtils.smoothstep(s, sKnee, pl.L));
            };
          } else {
            const sKnee = Math.max(35, gapS - 14.0);
            yfn = s => {
              if (s <= sKnee) return THREE.MathUtils.lerp(y0, yBridge, THREE.MathUtils.smoothstep(s, 0, sKnee));
              return THREE.MathUtils.lerp(yBridge, yG, THREE.MathUtils.smoothstep(s, sKnee, pl.L));
            };
          }
        } else {
          yfn = s => {
            const pt = pl.at(Math.max(0, Math.min(pl.L, s)));
            return semanggiMainY(pt[0], pt[1], y0);
          };
        }
      } else if (r.bk === 'arch') {
        if (SUDIRMAN_BRIDGE_IDS.has(r.id)) {
          /* Profil C1 smoothstep terproyeksi sepanjang sumbu Jembatan Sudirman Dukuh Atas:
             0.000 m selisih elevasi & 0.000 patahan gradien di kedua abutment utara/selatan across seluruh 7 lajur sejajar! */
          yfn = s => {
            const pt = pl.at(Math.max(0, Math.min(pl.L, s)));
            return sudirmanBridgeElevation(pt[0], pt[1], y0, yb);
          };
        } else {
          yfn = s => { const t = Math.max(0, Math.min(1, s / Math.max(1, pl.L))); return y0 + yb * Math.pow(Math.sin(Math.PI * t), 0.78); };
        }
      } else if (r.bk === 'fly') {
        const dA = r._dA, dB = r._dB, L = Math.max(1, pl.L), RL = Math.max(1, r.rl || RAMP);
        const useCrest = !!r._parabolicCrest, slipi = r._slipiTrace || slipiToll(r);
        yfn = s => {
          const d = Math.min(dA + s, dB + (L - s));
          if (slipi) return y0 + yb * slipiRise(r,d);
          const t = Math.min(1, Math.max(0, d / RL));
          const ss = t * t * (3 - 2 * t);
          const f = useCrest ? (0.68 * (1 - (1 - t) * (1 - t)) + 0.32 * ss) : ss;
          return y0 + yb * f;
        };
        /* Lebar kontinu wfn(s): transisi mulus di simpul sambungan (0.000 m anak tangga 90°!) */
        const w0 = r._wA || r.w, w1 = r._wB || r.w, wMid = r.w, spanW = Math.min(24, L * 0.45);
        if (Math.abs(w0 - wMid) > 0.05 || Math.abs(w1 - wMid) > 0.05) {
          wfn = s => {
            if (s < spanW && Math.abs(w0 - wMid) > 0.05) return THREE.MathUtils.lerp(w0, wMid, THREE.MathUtils.smoothstep(s, 0, spanW));
            if (L - s < spanW && Math.abs(w1 - wMid) > 0.05) return THREE.MathUtils.lerp(w1, wMid, THREE.MathUtils.smoothstep(L - s, 0, spanW));
            return wMid;
          };
        }
        /* Normal miter bersama di ujung tersambung -> aspal, box-girder, & parapet menyatu rapat 0.000 m celah! */
        if (r._nStart || r._nEnd) {
          nOvr = pl.normals();
          if (r._nStart) nOvr[0] = r._nStart;
          if (r._nEnd) nOvr[nOvr.length - 1] = r._nEnd;
        }
      } else {
        yfn = s => { let f = 1; const RL = r.rl || RAMP; if (rp[0]) f = Math.min(f, THREE.MathUtils.smoothstep(s, 0, RL)); if (rp[1]) f = Math.min(f, THREE.MathUtils.smoothstep(pl.L - s, 0, RL)); return y0 + yb * f; };
      }
    }
    const id = addFeat('r', r, pl.at(pl.L / 2), (yb || 0) + 3);
    const entry = { r, pl, id, y0, yfn, wfn, nOvr, cls, foot, yb, isPalDrive, rSeed };
    ROAD_PREP.push(entry);
    if (r.id === EQUITY_WAY) ctx.scbdParkCrossing = registerParkCrossing(DX,Qd,entry);
    /* Margin parallel deck diperketat (+0.45 m): hanya menyembunyikan parapet bila dua dek benar-benar menempel/merging, BUKAN menghapus parapet median tol! */
    if (r.bk === 'fly' || r.bk === 'tol_merak' || r.bk === 'semanggi1961') { const fs = { id: r.id, pl, yfn, hw: (r.w || 8) * 0.5 + 0.45 }; FLY_DECKS.push(fs); indexFlyDeck(fs); }
    if (r.id === 'w762108343') TOMANG_UP_DATA.east = entry;
    else if (r.id === 'w164123508') TOMANG_UP_DATA.t1 = entry;
    else if (r.id === 'w560008525') TOMANG_UP_DATA.t2 = entry;
    else if (r.id === 'w164123498') TOMANG_UP_DATA.west = entry;
    else if (r.id === TOMANG_UP_GORE_ID) TOMANG_UP_DATA.gore = entry;
    else if (r.id === TOMANG_UP_BUSWAY_ID) TOMANG_UP_DATA.busway = entry;
    else if (TA_UP_IDS.has(r.id)) TA_UP_DATA[r.id] = entry;
    else if (section) {
      SCBD_UP_DATA[section.role] = { ...entry, ...section.profile };
      if (section.role === 'west') SCBD_UP_DATA.tunnel = entry;
    }
  }
  /* Ground 2-Way Continuation Welder: shared endpoint miter normals (nOvr) & smooth 14m width tapers (wfn)
     across connected ground streets & Busways -> eliminates miter cracks and width stair-steps! */
  {
    const gndNodeMap = new Map();
    const gndKey = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
    for (let i = 0; i < ROAD_PREP.length; i++) {
      const e = ROAD_PREP[i];
      if (e.yb || e.r.underpass || e.cls < 2 || e.r.id === TOMANG_UP_GORE_ID || e.pl.p.length < 2) continue;
      for (const end of [0, 1]) {
        const pt = end === 0 ? e.pl.p[0] : e.pl.p[e.pl.p.length - 1];
        const k = gndKey(pt);
        let arr = gndNodeMap.get(k);
        if (!arr) { arr = []; gndNodeMap.set(k, arr); }
        arr.push({ idx: i, end });
      }
    }
    const ensureNOvr = e => {
      if (!e.nOvr) e.nOvr = e.pl.normals().map(n => [n[0], n[1]]);
      return e.nOvr;
    };
    const outTan = (pl, end) => {
      const p = pl.p;
      const a = end === 0 ? p[0] : p[p.length - 1];
      const b = end === 0 ? p[1] : p[p.length - 2];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    for (const inc of gndNodeMap.values()) {
      if (inc.length !== 2) continue;
      const a = inc[0], b = inc[1];
      if (a.idx === b.idx) continue;
      const eA = ROAD_PREP[a.idx], eB = ROAD_PREP[b.idx];
      if (Math.abs(eA.cls - eB.cls) > 1 && eA.r.c !== eB.r.c) continue;
      const u0 = outTan(eA.pl, a.end), u1 = outTan(eB.pl, b.end);
      const tIn = [-u0[0], -u0[1]], tOut = [u1[0], u1[1]];
      if (tIn[0] * tOut[0] + tIn[1] * tOut[1] > 0.30) {
        let tx = tIn[0] + tOut[0], tz = tIn[1] + tOut[1];
        const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const nx = tz, nz = -tx;
        const dot = nx * tIn[1] - nz * tIn[0];
        const m = 1 / Math.max(0.76, Math.abs(dot));
        const nm = [nx * m, nz * m], nmNeg = [-nx * m, -nz * m];
        const nA = ensureNOvr(eA), nB = ensureNOvr(eB);
        if (a.end === 1) nA[nA.length - 1] = nm; else nA[0] = nmNeg;
        if (b.end === 0) nB[0] = nm; else nB[nB.length - 1] = nmNeg;
        const wDiff = Math.abs((eA.r.w || 6) - (eB.r.w || 6));
        if (wDiff > 0.15 && wDiff <= 3.6) {
          const avgW = ((eA.r.w || 6) + (eB.r.w || 6)) * 0.5;
          if (a.end === 0) eA._wStart = avgW; else eA._wEnd = avgW;
          if (b.end === 0) eB._wStart = avgW; else eB._wEnd = avgW;
        }
      }
    }
    for (const e of ROAD_PREP) {
      if ((e._wStart || e._wEnd) && !e.wfn && e.pl.L >= 4) {
        const w0 = e.r.w || 6, wA = e._wStart || w0, wB = e._wEnd || w0, L = e.pl.L;
        const tLen = Math.min(14.0, L * 0.45);
        e.wfn = s => {
          let w = w0;
          if (s < tLen && wA !== w0) w = THREE.MathUtils.lerp(wA, w0, THREE.MathUtils.smoothstep(s, 0, tLen));
          if (L - s < tLen && wB !== w0) w = THREE.MathUtils.lerp(wB, w, THREE.MathUtils.smoothstep(L - s, 0, tLen));
          return w;
        };
      }
    }
  }
  /* Global spatial index of ALL elevated 'fly' & 'arch' bridge decks (for zero-piercing lamp/pole/wire clearance map-wide!) */
  const ELEV_GRID = new Map(), EG_CELL = 32;
  for (const { r, pl, yfn } of ROAD_PREP) {
    if (r.bk !== 'fly' && r.bk !== 'arch' && r.bk !== 'tol_merak' && r.bk !== 'semanggi1961') continue;
    const hw = (r.w || 8) * 0.5;
    for (let i = 0; i < pl.p.length - 1; i++) {
      const a = pl.p[i], b = pl.p[i + 1], ya = yfn(pl.c[i]), yb2 = yfn(pl.c[i + 1]);
      if (Math.max(ya, yb2) < 0.72) continue;
      const seg = { id: r.id, bk: r.bk, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya, yb: yb2, hw };
      const pad = hw + 4.5;
      const ix0 = Math.floor((Math.min(a[0], b[0]) - pad) / EG_CELL), ix1 = Math.floor((Math.max(a[0], b[0]) + pad) / EG_CELL);
      const iz0 = Math.floor((Math.min(a[1], b[1]) - pad) / EG_CELL), iz1 = Math.floor((Math.max(a[1], b[1]) + pad) / EG_CELL);
      for (let gx = ix0; gx <= ix1; gx++) for (let gz = iz0; gz <= iz1; gz++) {
        const k = gx + ',' + gz;
        if (!ELEV_GRID.has(k)) ELEV_GRID.set(k, []);
        ELEV_GRID.get(k).push(seg);
      }
    }
  }
  window.__elevDeckAt = (x, z, margin = 3.0) => {
    const gx = Math.floor(x / EG_CELL), gz = Math.floor(z / EG_CELL);
    let best = null;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = ELEV_GRID.get((gx + dx) + ',' + (gz + dz));
      if (!arr) continue;
      for (const s of arr) {
        const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / l2));
        const d = Math.hypot(s.ax + ex * u - x, s.az + ez * u - z);
        if (d < s.hw + margin) {
          const deckY = s.ya + (s.yb - s.ya) * u;
          if (deckY > 0.75 && (!best || deckY < best.deckY)) best = { deckY, bk: s.bk, id: s.id };
        }
      }
    }
    return best;
  };
  window.__elevDeckAbove = (x, z, ySelf, selfId, margin = 2.6) => {
    const gx = Math.floor(x / EG_CELL), gz = Math.floor(z / EG_CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const arr = ELEV_GRID.get((gx + dx) + ',' + (gz + dz));
      if (!arr) continue;
      for (const s of arr) {
        if (s.id === selfId) continue;
        const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / l2));
        if (Math.hypot(s.ax + ex * u - x, s.az + ez * u - z) < s.hw + margin) {
          const deckY = s.ya + (s.yb - s.ya) * u;
          if (deckY > ySelf + 0.6 && deckY < ySelf + 8.5) return true;
        }
      }
    }
    return false;
  };
  window.__segHitsElevDeck = (x0, z0, x1, z1, margin = 2.5) => {
    for (let k = 0; k <= 4; k++) {
      const t = k * 0.25;
      if (window.__elevDeckAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, margin)) return true;
    }
    return false;
  };
  /* Builder geometri Continuous 3D Extruded Concrete Box-Girder & Sloped Galvanized Steel Railing */
  const fgP = [], fgN = [], fgC = [], stP = [], stN = [];
  const pushQ = (P, N, C, a, b, c, d, col) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    for (const q of [a, b, c, a, c, d]) {
      P.push(q[0], q[1], q[2]); N.push(nx, ny, nz);
      if (C) C.push(col[0], col[1], col[2]);
    }
  };
  const pushTubeSeg = (a, b, ya, yb2, hw, hh) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) return;
    const nx = dz / l * hw, nz = -dx / l * hw;
    const a0 = [a[0] + nx, ya + hh, a[1] + nz], a1 = [a[0] + nx, ya - hh, a[1] + nz], a2 = [a[0] - nx, ya - hh, a[1] - nz], a3 = [a[0] - nx, ya + hh, a[1] - nz];
    const b0 = [b[0] + nx, yb2 + hh, b[1] + nz], b1 = [b[0] + nx, yb2 - hh, b[1] + nz], b2 = [b[0] - nx, yb2 - hh, b[1] - nz], b3 = [b[0] - nx, yb2 + hh, b[1] - nz];
    pushQ(stP, stN, null, a0, b0, b1, a1);
    pushQ(stP, stN, null, a1, b1, b2, a2);
    pushQ(stP, stN, null, a2, b2, b3, a3);
    pushQ(stP, stN, null, a3, b3, b0, a0);
  };
  const pushPost = (x, z, y0p, y1p, r) => {
    const p0 = [x - r, y0p, z - r], p1 = [x + r, y0p, z - r], p2 = [x + r, y0p, z + r], p3 = [x - r, y0p, z + r];
    const q0 = [x - r, y1p, z - r], q1 = [x + r, y1p, z - r], q2 = [x + r, y1p, z + r], q3 = [x - r, y1p, z + r];
    pushQ(stP, stN, null, p0, q0, q1, p1); pushQ(stP, stN, null, p1, q1, q2, p2);
    pushQ(stP, stN, null, p2, q2, q3, p3); pushQ(stP, stN, null, p3, q3, q0, p0);
  };
  /* Precast Jakarta flyover concrete palette (light warm-grey segmental box girder + Betawi Koridor 13 yellow-green gigi balang trim!) */
  const CON_LIP = [0.76, 0.75, 0.72], CON_WEB = [0.64, 0.63, 0.60], CON_SOF = [0.48, 0.47, 0.45], CON_OPR = [0.62, 0.60, 0.57], CON_ABUT = [0.55, 0.54, 0.50];
  const K13_YEL = [0.88, 0.76, 0.22], K13_GRN = [0.16, 0.52, 0.28];
  let _portalsAdded = 0, _portalsSkipped = 0, _piersShifted = 0;
  /* Helper: Sculpted concrete C-pier (cantilever) or tight haunched straddle bent — ZERO wide goalpost ears, ZERO road/canal/building overlap! */
  const hasDeckPierConflict = (fx, fz, yTop, selfId) => {
    const gx = Math.floor(fx / EG_CELL), gz = Math.floor(fz / EG_CELL);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const s of ELEV_GRID.get((gx + dx) + ',' + (gz + dz)) || []) {
        if (s.id === selfId) continue;
        const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((fx - s.ax) * ex + (fz - s.az) * ez) / l2));
        if (Math.hypot(s.ax + ex * u - fx, s.az + ez * u - fz) < s.hw + 1.55) {
          const deckY = s.ya + (s.yb - s.ya) * u;
          if (deckY < yTop + 1.5) return true;
        }
      }
    }
    return false;
  };
  const tryPushSculptedBent = (x, z, tx, tz, yTop, halfSpan, selfId) => {
    const nx = tz, nz = -tx;
    const pierSpotClear = (fx, fz) => (
      footingClear5(fx, fz, tx, tz, 1.28, 1.28, { roadPad: 1.35, railPad: 1.85, waterPad: 1.5, bldgPad: 0.9 }) &&
      !hasDeckPierConflict(fx, fz, yTop, selfId)
    );
    const pushTaperedShaft = (cx, cz, y0b, y1b, r0, r1, col) => {
      const seg = 8, ch = 0.72;
      const ringAt = (y, rad) => {
        const pts = [];
        for (let k = 0; k < seg; k++) {
          const a = (k / seg) * Math.PI * 2 + Math.PI / 8;
          const lu = Math.cos(a) * rad * ch + (Math.cos(a) > 0 ? 1 : -1) * rad * (1 - ch);
          const lv = Math.sin(a) * rad * ch + (Math.sin(a) > 0 ? 1 : -1) * rad * (1 - ch);
          pts.push([cx + tx * lu + nx * lv, y, cz + tz * lu + nz * lv]);
        }
        return pts;
      };
      const bot = ringAt(y0b, r0), top = ringAt(y1b, r1);
      for (let k = 0; k < seg; k++) {
        const kn = (k + 1) % seg;
        pushQ(fgP, fgN, fgC, bot[k], bot[kn], top[kn], top[k], col);
      }
    };
    const pushHaunchedCap = (latA, latB, dA, dB) => {
      const thickT = 0.78;
      const ax = x + nx * latA, az = z + nz * latA, bx = x + nx * latB, bz = z + nz * latB;
      const a0 = [ax - tx * thickT, yTop - dA, az - tz * thickT], a1 = [ax + tx * thickT, yTop - dA, az + tz * thickT];
      const a2 = [ax + tx * thickT, yTop + 0.10, az + tz * thickT], a3 = [ax - tx * thickT, yTop + 0.10, az - tz * thickT];
      const b0 = [bx - tx * thickT, yTop - dB, bz - tz * thickT], b1 = [bx + tx * thickT, yTop - dB, bz + tz * thickT];
      const b2 = [bx + tx * thickT, yTop + 0.10, bz + tz * thickT], b3 = [bx - tx * thickT, yTop + 0.10, bz - tz * thickT];
      pushQ(fgP, fgN, fgC, a0, b0, b3, a3, CON_ABUT);
      pushQ(fgP, fgN, fgC, b1, a1, a2, b2, CON_ABUT);
      pushQ(fgP, fgN, fgC, a3, b3, b2, a2, CON_LIP);
      pushQ(fgP, fgN, fgC, a1, b1, b0, a0, CON_SOF);
      pushQ(fgP, fgN, fgC, a0, a1, a2, a3, CON_WEB);
      pushQ(fgP, fgN, fgC, b1, b0, b3, b2, CON_WEB);
    };
    const capBottom = yTop - 1.32;
    /* Priority 1: Asymmetric Sculpted Cantilever C-Pier (compact, NO sticking-out frame!) */
    for (const latOff of [halfSpan + 1.35, halfSpan + 2.20, halfSpan + 3.05]) {
      for (const sd of [1, -1]) {
        const fx = x + nx * sd * latOff, fz = z + nz * sd * latOff;
        if (pierSpotClear(fx, fz)) {
          pushTaperedShaft(fx, fz, -0.25, 0.50, 1.25, 1.15, CON_ABUT);
          pushTaperedShaft(fx, fz, 0.50, capBottom + 0.08, 0.88, 1.04, CON_WEB);
          const armEnd = -sd * Math.max(1.25, halfSpan * 0.78);
          const outerEnd = sd * (latOff + 0.82);
          if (sd > 0) pushHaunchedCap(armEnd, outerEnd, 0.68, 1.36);
          else pushHaunchedCap(outerEnd, armEnd, 1.36, 0.68);
          _portalsAdded++;
          return true;
        }
      }
    }
    /* Priority 2: Tight Haunched Concrete Straddle Bent (strictly <= halfSpan + 2.45 m!) */
    for (const latOff of [halfSpan + 1.45, halfSpan + 2.40]) {
      const lxA = x + nx * latOff, lzA = z + nz * latOff, lxB = x - nx * latOff, lzB = z - nz * latOff;
      if (pierSpotClear(lxA, lzA) && pierSpotClear(lxB, lzB)) {
        pushTaperedShaft(lxA, lzA, -0.25, 0.48, 1.18, 1.08, CON_ABUT);
        pushTaperedShaft(lxB, lzB, -0.25, 0.48, 1.18, 1.08, CON_ABUT);
        pushTaperedShaft(lxA, lzA, 0.48, capBottom + 0.08, 0.82, 0.96, CON_WEB);
        pushTaperedShaft(lxB, lzB, 0.48, capBottom + 0.08, 0.82, 0.96, CON_WEB);
        pushHaunchedCap(-latOff - 0.68, latOff + 0.68, 1.26, 1.26);
        _portalsAdded++;
        return true;
      }
    }
    _portalsSkipped++;
    return false;
  };
  /* Pass 2: Bangun aspal kontinu, oprit/fondasi beton sebelum simpang + kepala jembatan (abutment), box-girder trapesium 3D, parapet + pagar pipa baja miring, & pilar */
  const SKIRT_CHUNKS = new Map();
  const getSkirt = ck => { let b = SKIRT_CHUNKS.get(ck); if (!b) { b = { P: [], N: [], C: [] }; SKIRT_CHUNKS.set(ck, b); } return b; };
  const pushSkirtQ = (b, a0x, a0y, a0z, a1x, a1y, a1z, b1x, b1y, b1z, b0x, b0y, b0z, nx, ny, nz, cTop, cBot) => {
    const tr = cTop[0], tg = cTop[1], tb = cTop[2], br = cBot[0], bg = cBot[1], bb = cBot[2];
    b.P.push(a0x, a0y, a0z, a1x, a1y, a1z, b1x, b1y, b1z, a0x, a0y, a0z, b1x, b1y, b1z, b0x, b0y, b0z);
    b.N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    b.C.push(tr, tg, tb, tr, tg, tb, br, bg, bb, tr, tg, tb, br, bg, bb, br, bg, bb);
  };
  const emitSkirtPair = (pl, hwTop, hwBot, yTop, yBot, colTop, colBot, ck, nOvr, sideMask = 3) => {
    if (pl.p.length < 2 || !sideMask) return;
    const b = getSkirt(ck);
    const rawN = nOvr || pl.normals();
    const dy = yTop - yBot, dx = hwBot - hwTop, invL = 1 / (Math.hypot(dx, dy) || 1);
    const ny = dx * invL, nOut = dy * invL;
    for (let i = 0; i < pl.p.length - 1; i++) {
      const p0 = pl.p[i], p1 = pl.p[i + 1];
      const sdx = p1[0] - p0[0], sdz = p1[1] - p0[1], segL = Math.hypot(sdx, sdz);
      if (segL < 0.8) continue;
      const tx = sdx / segL, tz = sdz / segL;
      const r0 = rawN[i], r1 = rawN[i + 1];
      const ml0 = Math.hypot(r0[0], r0[1]) || 1, sc0 = ml0 > 1.25 ? 1.25 / ml0 : 1;
      const ml1 = Math.hypot(r1[0], r1[1]) || 1, sc1 = ml1 > 1.25 ? 1.25 / ml1 : 1;
      const n0x = r0[0] * sc0, n0z = r0[1] * sc0, n1x = r1[0] * sc1, n1z = r1[1] * sc1;
      for (let sdi = 0; sdi < 2; sdi++) {
        if (sdi === 0 && !(sideMask & 1)) continue;
        if (sdi === 1 && !(sideMask & 2)) continue;
        const sd = sdi === 0 ? 1 : -1;
        const aTopX = p0[0] + n0x * sd * hwTop, aTopZ = p0[1] + n0z * sd * hwTop;
        const bTopX = p1[0] + n1x * sd * hwTop, bTopZ = p1[1] + n1z * sd * hwTop;
        const eDx = bTopX - aTopX, eDz = bTopZ - aTopZ, eLen = Math.hypot(eDx, eDz);
        if (eLen < 0.6 || eDx * tx + eDz * tz <= 0.35 * eLen) continue;
        const aBotX = p0[0] + n0x * sd * hwBot, aBotZ = p0[1] + n0z * sd * hwBot;
        const bBotX = p1[0] + n1x * sd * hwBot, bBotZ = p1[1] + n1z * sd * hwBot;
        const ox = tz * sd * nOut, oz = -tx * sd * nOut;
        if (sd > 0) pushSkirtQ(b, aTopX, yTop, aTopZ, bTopX, yTop, bTopZ, bBotX, yBot, bBotZ, aBotX, yBot, aBotZ, ox, ny, oz, colTop, colBot);
        else pushSkirtQ(b, bTopX, yTop, bTopZ, aTopX, yTop, aTopZ, aBotX, yBot, aBotZ, bBotX, yBot, bBotZ, ox, ny, oz, colTop, colBot);
      }
    }
  };
  const CURB_TOP = [0.66, 0.64, 0.60], CURB_BOT = [0.42, 0.41, 0.38];
  const SHLD_TOP = [0.34, 0.35, 0.36], SHLD_BOT = [0.42, 0.40, 0.36];
  /* Indeks simpul kolinear & posisi DX.xw: tekan zebra prosedural ganda di titik split jalan lurus (bukan simpang asli!) & hindari tumpuk dengan DX.xw */
  const driveNodeArms = new Map();
  const dnK = p => Math.round(p[0] * 0.5) + ',' + Math.round(p[1] * 0.5);
  for (const it of ROAD_PREP) {
    if (it.yb || it.r.underpass || !DRIVE_ANY(it.r.c) || it.pl.p.length < 2) continue;
    const pArr = it.pl.p;
    for (const end of [0, 1]) {
      const p = end ? pArr[pArr.length - 1] : pArr[0];
      const q = end ? pArr[pArr.length - 2] : pArr[1];
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
      const k = dnK(p);
      let arr = driveNodeArms.get(k); if (!arr) { arr = []; driveNodeArms.set(k, arr); }
      arr.push([dx / l, dz / l]);
    }
  }
  const isCollinearSplit = p => {
    const arms = driveNodeArms.get(dnK(p));
    if (!arms || arms.length !== 2) return false;
    return (arms[0][0] * arms[1][0] + arms[0][1] * arms[1][1]) < -0.78;
  };
  const isJunctionNode = p => {
    const arms = driveNodeArms.get(dnK(p));
    if (!arms || arms.length < 2) return false;
    if (arms.length >= 3) return true;
    return (arms[0][0] * arms[1][0] + arms[0][1] * arms[1][1]) >= -0.78;
  };
  const loop = ctx.scbdLoop = prepareScbdLoop(DX, Qd, ROAD_PREP);
  const { added: cidengXw, cuts: cidengCuts } = prepareCidengEdges(DX, Qd, ROAD_PREP);
  ctx.cidengCuts = cidengCuts;
  const thamrin = ctx.thamrinFrontage = prepareThamrinFrontage(DX,Qd,ROAD_PREP,PL);
  // Render-only view: keep DX.xw / xwMeta ordering intact for signals and traffic.
  const slipi = ctx.slipiWalks = prepareSlipiWalks(DX, Qd, ROAD_PREP, PL);
  let crossingLines = thamrin ? [...DX.xw.d.filter(a=>!thamrin.omit.has(a)), ...thamrin.arms.keys()] : (DX.xw?.d || []);
  if (slipi) crossingLines = [...crossingLines.filter(a=>!slipi.omit.has(a)), ...slipi.arms.keys()];
  const osmXwGrid = new Map(), OXW_C = 28;
  for (const a of crossingLines) {
    const p = pts2(a); if (p.length < 2) continue;
    const mx = (p[0][0] + p[p.length - 1][0]) * 0.5, mz = (p[0][1] + p[p.length - 1][1]) * 0.5;
    const k = Math.floor(mx / OXW_C) + ',' + Math.floor(mz / OXW_C);
    let b = osmXwGrid.get(k); if (!b) { b = []; osmXwGrid.set(k, b); } b.push([mx, mz]);
  }
  const nearOsmXw = (x, z, lim = 22) => {
    const gx = Math.floor(x / OXW_C), gz = Math.floor(z / OXW_C);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of (osmXwGrid.get((gx + dx) + ',' + (gz + dz)) || [])) {
        if (Math.hypot(q[0] - x, q[1] - z) < lim) return true;
      }
    }
    return false;
  };
  const corridorDedupe = solveCorridorLateralDedupe(ROAD_PREP);
  if (ctx.state) ctx.state._corridorDedupeStats = corridorDedupe.stats;
  if (ctx._surfaceOwnership) registerRoadCorridorSurfaces(ROAD_PREP, corridorDedupe, ctx._surfaceOwnership);
  let _rt2 = performance.now(), _ri2 = 0;
  for (let ri = 0; ri < ROAD_PREP.length; ri++) {
    const { r, pl, id, y0, yfn, wfn, nOvr, cls, foot, yb, isPalDrive, rSeed } = ROAD_PREP[ri];
    if ((++_ri2 & 511) === 0 && performance.now() - _rt2 > 24) { await tick0(); _rt2 = performance.now(); }
    const dedupe = corridorDedupe.byIndex.get(ri);
    const midP = pl.at(pl.L / 2);
    const own = getCorridorOwnership(r, midP, foot);
    const inHarmoniX = midP[0] > -805 && midP[0] < -668 && midP[1] > -1838 && midP[1] < -1718;
    const inTomangX = !yb && midP[0] > -3538 && midP[0] < -3435 && midP[1] > -502 && midP[1] < -418;
    const nearNorthEdge = midP[1] < -1945 && midP[0] > -820 && midP[0] < -680;
    /* Jalur BRT permukaan + Jembatan Sudirman/Tomang tetap dicat merah bata menerus; jalan layang Koridor 13 & Jl. Contra Flow Gajah Mada (w1098913645, beton abu sesuai Street View Apr 2025!) pakai aspal/beton abu! */
    const paintBus = r.c === 'busway' && (!yb || SUDIRMAN_BRIDGE_IDS.has(r.id) || TOMANG_BRIDGE_IDS.has(r.id)) && r.bk !== 'fly' && !inHarmoniX && !inTomangX && !nearNorthEdge && r.id !== 'w1098913645' && pl.L >= 10;
    const isKor13Fly = r.c === 'busway' && r.bk === 'fly' && midP[1] > 5500;
    const noZeb = (slipiRamps.has(r.id) || r.bk === 'fly' || r.bk === 'underpass' || r.bk === 'arch' || r.bk === 'tol_merak' || r.bk === 'semanggi1961' || r.id === TOL_MERAK_UNDERPASS_ID || inHarmoniX || inTomangX || TA_UP_SLIP_IDS.has(r.id) || /^motorway/.test(r.c || '')) ? 8 : 0;
    const pStart = pl.p[0], pEnd = pl.p[pl.p.length - 1];
    const inHarmoniBox = (x, z) => x > -785 && x < -668 && z > -1822 && z < -1718;
    const colStart = !yb && !foot && !r.underpass && !inHarmoniBox(pStart[0], pStart[1]) && isCollinearSplit(pStart);
    const colEnd = !yb && !foot && !r.underpass && !inHarmoniBox(pEnd[0], pEnd[1]) && isCollinearSplit(pEnd);
    const isIntConn = !yb && !foot && !r.underpass && (
      (pl.L < 26 && isJunctionNode(pStart) && isJunctionNode(pEnd))
      || (inHarmoniX && pl.L < 55)
      || (inTomangX && pl.L < 36)
    );
    const noMark = (isIntConn || unlinedSlipi.has(r.id) || (!yb && (hasEnclekCustomPaint(r.id) || cidengNoPaint(r) || r._garageUnmarked))) ? 64 : 0;
    const loopMute = (loop.mute.get(r.id) || 0) | (thamrin?.mute.get(r.id) || 0) | slipiSplitMask(r.id) | (!yb && !foot ? (pemudaIslandEnd(pStart) ? 16 : 0) | (pemudaIslandEnd(pEnd) ? 32 : 0) : 0);
    const skipZebS = (!noZeb && !noMark && cls > 3.5 && pl.L > 40 && ((loopMute & 16) || colStart || nearOsmXw(pStart[0], pStart[1], 32))) ? 16 : 0;
    const skipZebE = (!noZeb && !noMark && cls > 3.5 && pl.L > 40 && ((loopMute & 32) || colEnd || nearOsmXw(pEnd[0], pEnd[1], 32))) ? 32 : 0;
    const muteFlags = (r._muteCurbs ? (512 + 1024) : 0) | ((dedupe?.muteNeg || r._biOuterWalk) ? 512 : 0) | (dedupe?.mutePos ? 1024 : 0);
    const flags = solidCenterPaint(r) + (paintBus ? 2 : 0) + (foot ? 4 : 0) + noZeb + skipZebS + skipZebE + noMark + (colStart ? 128 : 0) + (colEnd ? 256 : 0) + muteFlags;
    const ckRoad = roadChunkKey(...pl.p[0]);
    const inPodomoroPrecinct = (midP[0] > -4295 && midP[0] < -3910 && midP[1] > -1088 && midP[1] < -505)
      || (midP[0] > -4095 && midP[0] < -3810 && midP[1] > -510 && midP[1] < -365);
    const precinctSw = !yb && !r.underpass && !r._noSw && r.c === 'service' && inPodomoroPrecinct && !MTA_HUBLIFE_DUAL_IDS.has(r.id) && (r.w || 3) >= 4.0 && pl.L >= 12;
    if (precinctSw) r._precinctSw = true;
    /* Pita footway OSM di dalam kotak simpang Harmoni adalah penghubung zebra-cross/kanal (bukan trotoar krem melayang di atas aspal/air!) -> tekan pita krem mentah */
    const skipHarmoniFoot = foot && !yb && (inHarmoniX || pl.p.some(p => inHarmoniBox(p[0], p[1])));
    if (r.id !== APL_JPO && !r._kotaBambuDeck && !skipHarmoniFoot && !own.suppressFootway && !(foot && thamrin?.owned.has(r.id))) {
      Bs.add(ckRoad, ribbon(pl, isPalDrive ? Math.min(r.w, 4.0) : r.w, y0, [r.w, r.ln, flags], [pl.L, paintBus && HI_BUSWAYS.has(r.id) ? 80 + cls : thamrin?.walks.has(r.id) ? 72 : thamrin?.cycle.has(r.id) ? 64 : r.id === 'w28719452' && r.c === 'tertiary' && r.o && !yb ? 88 + cls : r._piSalehFinish ? r._piSalehFinish * 8 + cls : scbdFinish(r, cidengSection(r, cls), loop)], id, yfn, wfn, nOvr, dedupe?.asym || null));
    }
    // Outside sidewalk only on the four surface slips. Never bridge a ramp
    // with pavement or create a sidewalk on the retaining wall.
    const swSideMask = ((dedupe?.suppressSwPos ? 0 : 1) | (dedupe?.suppressSwNeg ? 0 : 2)) &
      (eastwaySlipSide.get(r.id) ?? 3) & (r._biOuterWalk ? 1 : 3);
    if (!own.suppressSidewalk && !r._noSw && swSideMask && (SIDEWALK.has(r.c) || precinctSw || theresiaBendWalk(r)) && !yb && !r.underpass && !inTomangX && !inHarmoniX && !TA_UP_SLIP_IDS.has(r.id) && r.id !== TOL_MERAK_UNDERPASS_ID) {
      const swExtra = precinctSw ? 3.0 : 4.2;
      const ySw = 0.222 + ((rSeed % 37) / 37) * 0.024;
      let swAsym = null;
      if (swSideMask !== 3 || dedupe?.asym) {
        const np = pl.p.length, hwBase = r.w * 0.5, hwSwP = (swSideMask & 1) ? swExtra * 0.5 : 0, hwSwN = (swSideMask & 2) ? swExtra * 0.5 : 0;
        const aP = new Float32Array(np), aN = new Float32Array(np);
        for (let k = 0; k < np; k++) {
          aP[k] = (dedupe?.asym ? dedupe.asym[0][k] : hwBase) + hwSwP;
          aN[k] = (dedupe?.asym ? dedupe.asym[1][k] : hwBase) + hwSwN;
        }
        swAsym = [aP, aN];
      }
      Bw.add(ckRoad, ribbon(pl, r.w + swExtra, ySw, [r.w + swExtra, 1, 4], [pl.L, cidengWalk(r)], -1, null, wfn ? (s => wfn(s) + swExtra) : null, nOvr, swAsym));
      if (!mLiteRoad || cls >= 4) emitSkirtPair(pl, r.w * 0.5 + swExtra * 0.5 - 0.02, r.w * 0.5 + swExtra * 0.5 + 0.18, ySw, -0.05, CURB_TOP, CURB_BOT, ckRoad, nOvr, swSideMask);
    } else if (!yb && !r.underpass && !foot && !inTomangX && !inHarmoniX && !eastwaySlipSide.has(r.id) && !TA_UP_SLIP_IDS.has(r.id) && cls >= (mLiteRoad ? 4 : 2)) {
      const shMask = (dedupe?.mutePos ? 0 : 1) | (dedupe?.muteNeg ? 0 : 2);
      const hwR = (isPalDrive ? Math.min(r.w, 4.0) : r.w) * 0.5;
      if (shMask) emitSkirtPair(pl, hwR, hwR + 0.45, y0, -0.04, SHLD_TOP, SHLD_BOT, ckRoad, nOvr, shMask);
    }
    /* Simpan kandidat zebra-cross prosedural yang benar-benar dicat shader ground.js (cls > 3.5, L > 40, bukan busway/flyover/tol, bukan split kolinear!) */
    if (!yb && !r.underpass && !noZeb && !unlinedSlipi.has(r.id) && r.c !== 'busway' && cls > 3.5 && pl.L > 40 && ctx.WORLD_ANCHORS) {
      const zEnds = [];
      if (!skipZebS) zEnds.push(4.5);
      if (!skipZebE) zEnds.push(pl.L - 4.5);
      for (const zs of zEnds) {
        const [zx, zz, ztx, ztz] = pl.at(zs);
        const nx = ztz, nz = -ztx, halfSpan = r.w * 0.5 + 1.15;
        const p0 = [zx + nx * halfSpan, zz + nz * halfSpan];
        const p1 = [zx - nx * halfSpan, zz - nz * halfSpan];
        ctx.WORLD_ANCHORS._procXw = ctx.WORLD_ANCHORS._procXw || [];
        ctx.WORLD_ANCHORS._procXw.push({
          kind: 'proc', rdId: r.id, s: zs,
          pl: new PL([p0, p1]),
          p0, p1,
          mid: [zx, zz], L: halfSpan * 2, w: 4.0, y: 0.24, activePeds: 0
        });
      }
    }
    if (r._idxRamp) idxCheeks(Bp, id, pl, yfn);
    if (yb) {
      const NV = nOvr || pl.normals();
      const mkSide = sd => new PL(pl.p.map((p, i) => {
        const wi = wfn ? wfn(pl.c[i]) : r.w, off = wi * 0.5 + 0.16;
        return [p[0] + NV[i][0] * off * sd, p[1] + NV[i][1] * off * sd];
      }));
      const L = mkSide(1), Rr = mkSide(-1);
      if (r.bk === 'kali') {
        const isIstiqlalArchBr = r.id === 'w168977980' || r.id === 'w168977866';
        if (r.c !== 'busway' && !isIstiqlalArchBr) {
          /* Footbridges carry their handrail on the deck edge; road bridges carry the DKI parapet just outside the kerb. */
          const sides = foot
            ? [1, -1].map(sd => pl.p.map((p, i) => { const off = (wfn ? wfn(pl.c[i]) : r.w) * 0.5 - 0.06; return [p[0] + NV[i][0] * off * sd, p[1] + NV[i][1] * off * sd]; }))
            : [L.p, Rr.p];
          sides.forEach((pts, si) => {
            const p0 = pts[0], p1 = pts[pts.length - 1];
            if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) >= 4) KALI_PARAPETS.push({ pts, yfn, c: pl.c, id, rid: r.id, foot, out: si === 0 ? 1 : -1, nv: NV });
          });
        }
      } else if (r.bk === 'arch') {
        if (TOMANG_OUTER_IDS.has(r.id)) {
          for (let i = 0; i < L.p.length - 1; i++) {
            const ya = yfn(pl.c[i]), yb2 = yfn(pl.c[i + 1]);
            if (Math.max(ya, yb2) < y0 + 1.35) continue;
            TOMANG_PARAPETS.push({ a: L.p[i], b: L.p[i + 1], ya, yb: yb2, id, idx: i });
            if (Math.max(ya, yb2) >= y0 + 1.8) {
              Bp.meta = [id, 0, -1, 0];
              Bp.slopedWall(L.p[i], L.p[i + 1], Math.max(0.2, ya - 0.65), ya - 0.04, Math.max(0.2, yb2 - 0.65), yb2 - 0.04, 0.26, [3, 4, 0, 99], 3);
            }
          }
        } else if (SUDIRMAN_BRIDGE_IDS.has(r.id)) {
          /* Jembatan Sudirman Dukuh Atas: balok tepi beton tebal & parapet bersih hanya di sisi luar (nol dinding tengah di antara Sudirman & Koridor 1!) */
          if (SUDIRMAN_OUTER_IDS.has(r.id)) {
            const side = r.id === 'w453253825' ? Rr : L;
            for (let i = 0; i < side.p.length - 1; i++) {
              if (Math.hypot(side.p[i + 1][0] - side.p[i][0], side.p[i + 1][1] - side.p[i][1]) < 0.25) continue;
              const ya = yfn(pl.c[i]), yb2 = yfn(pl.c[i + 1]);
              if (Math.max(ya, yb2) < y0 + 0.45) continue;
              TOMANG_PARAPETS.push({ a: side.p[i], b: side.p[i + 1], ya, yb: yb2, id, idx: i });
              Bp.meta = [id, 0, -1, 0];
              Bp.slopedWall(side.p[i], side.p[i + 1], Math.max(0.22, ya - 1.05), ya - 0.03, Math.max(0.22, yb2 - 1.05), yb2 - 0.03, 0.34, [3, 4, 0, 99], 3);
            }
          }
          /* Pelat balok soffit bawah jembatan di sisi luar area rel KRL (bebas ruang bebas rel z=2055..2085!) */
          for (let s = 26; s < pl.L - 22; s += 30) {
            const [px, pz, tx, tz] = pl.at(s), ym = yfn(s);
            if (ym >= 3.6 && (pz < 2046 || pz > 2092)) PIERS.push([px, pz, Math.atan2(-tz, tx), ym - 1.05, Math.min(7.2, r.w * 0.72)]);
          }
        }
      } else if (r.bk === 'tol_merak') {
        /* Tanggul Elevated Tol Jakarta–Merak (+4.65 m): dek beton struktural 0.72 m di atas Terowongan Tanjung Duren Selatan (w406822994)
           & dinding penahan tanah beton padat sampai y = -0.15 m di luar terowongan (NOL KALI_PARAPETS kuning!) */
        const dSegUp = (px, pz) => {
          const ux = -3923.5 - (-3914.0), uz = -15.5 - 17.0, l2 = ux * ux + uz * uz;
          const t = Math.max(0, Math.min(1, ((px - (-3914.0)) * ux + (pz - 17.0) * uz) / l2));
          return Math.hypot(px - (-3914.0 + t * ux), pz - (17.0 + t * uz));
        };
        const hwTm = (r.w || 9.6) * 0.5 + 0.16;
        for (let i = 0; i < pl.p.length - 1; i++) {
          const pA = pl.p[i], pB = pl.p[i + 1], nA = NV[i], nB = NV[i + 1];
          const yA = yfn(pl.c[i]), yB = yfn(pl.c[i + 1]);
          if (Math.max(yA, yB) < y0 + 0.20) continue;
          const mx = (pA[0] + pB[0]) * 0.5, mz = (pA[1] + pB[1]) * 0.5;
          const overUp = dSegUp(mx, mz) < 8.4;
          const yBotA = overUp ? Math.max(y0, yA - 0.72) : -0.15;
          const yBotB = overUp ? Math.max(y0, yB - 0.72) : -0.15;
          const aL0 = [pA[0] + nA[0] * hwTm, yA - 0.03, pA[1] + nA[1] * hwTm];
          const bL0 = [pB[0] + nB[0] * hwTm, yB - 0.03, pB[1] + nB[1] * hwTm];
          const aL1 = [pA[0] + nA[0] * hwTm, yBotA,     pA[1] + nA[1] * hwTm];
          const bL1 = [pB[0] + nB[0] * hwTm, yBotB,     pB[1] + nB[1] * hwTm];
          const aR0 = [pA[0] - nA[0] * hwTm, yA - 0.03, pA[1] - nA[1] * hwTm];
          const bR0 = [pB[0] - nB[0] * hwTm, yB - 0.03, pB[1] - nB[1] * hwTm];
          const aR1 = [pA[0] - nA[0] * hwTm, yBotA,     pA[1] - nA[1] * hwTm];
          const bR1 = [pB[0] - nB[0] * hwTm, yBotB,     pB[1] - nB[1] * hwTm];
          const wallC = overUp ? CON_LIP : CON_OPR;
          pushQ(fgP, fgN, fgC, aL0, bL0, bL1, aL1, wallC);
          pushQ(fgP, fgN, fgC, bR0, aR0, aR1, bR1, wallC);
          if (overUp) {
            /* Plafon beton solid di atas terowongan underpass -> nol celah tembus langit! */
            pushQ(fgP, fgN, fgC, aL1, bL1, bR1, aR1, CON_SOF);
          }
        }
      } else if (r.bk === 'semanggi1961') {
        /* 1961 Jembatan Semanggi (4 main decks + approaches) & 4 Cloverleaf Loops (Daun Semanggi):
           - Main 1961 bridge: open-span haunched box-girder across Jl. Sudirman + BOTH outer bypasses (|sg| <= 54 m) & solid MSE approach ramps beyond!
           - 4 Cloverleaf Loops: sleek open-span concrete box-girder viaducts (D = 0.82 m) supported on road-clear concrete piers whenever hA > 1.35 m
             (banishing curved concrete fortress walls & opening wide sunlit underpasses for all 4 inner S-curve bypass roads!), with low touchdown abutment only at 0.08 < hA <= 1.35 m!
           - Authentic 1961 outer cantilevered pedestrian sidewalks (1.85 m) + open dark-brown vertical-picket balustrades on w28196825 & w28196828 (verified Street View step_292!),
             opening cleanly before the cloverleaf merge mouths (|absSg| <= 52.5 m) so ZERO parapet wedges jut into merge gores! */
        const clMeta = SEMANGGI_CLOVER_META[r.id];
        const isMainOuterSw = r.id === 'w28196825' || r.id === 'w28196828';
        const ringsS = [];
        for (let i = 0; i < pl.p.length; i++) {
          const p = pl.p[i], n = NV[i], s = pl.c[i], yt = yfn(s), hA = Math.max(0, yt - y0);
          const wi = wfn ? wfn(s) : r.w;
          const hwTop = wi * 0.5 + 0.24;
          const hwBot = Math.max(0.85, wi * 0.5 - 0.72);
          const hwBase = hwTop + 0.22;
          const absSg = Math.abs(semanggiSG(p[0], p[1]));
          const inOpenSpan = clMeta
            ? (hA > 1.35 || Math.abs(s - (r._semGapS ?? -999)) <= 18.0)
            : (absSg <= 54.0);
          const oprit = !inOpenSpan && hA > 0.08;
          /* Haunched 1961 rigid-frame bridge depth: sleek 0.94m midspan thickening smoothly to 1.62m at abutments/V-struts; slender 0.82m deck on cloverleaf viaducts! */
          let D = 0.92;
          if (!clMeta && inOpenSpan) {
            const uHaunch = Math.min(1, Math.abs(absSg - 26.0) / 28.0);
            D = 0.92 + Math.pow(uHaunch, 1.8) * 0.66;
          } else if (clMeta && inOpenSpan) {
            D = 0.82;
          } else {
            D = Math.min(1.10, Math.max(0.24, hA * 0.45));
          }
          const yEdge = yt - 0.04, yLip = yt - Math.min(0.28, Math.max(0.14, D * 0.28)), yBot = yt - Math.max(0.22, D);
          ringsS.push({
            hA, D, oprit, inOpenSpan, absSg, hwTop, hwBase, yEdge, yLip, yBot, p, n, s, yt,
            pts: [
              [p[0] + n[0] * hwTop, yEdge, p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwTop, yLip,  p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwBot, yBot,  p[1] + n[1] * hwBot],
              [p[0] - n[0] * hwBot, yBot,  p[1] - n[1] * hwBot],
              [p[0] - n[0] * hwTop, yLip,  p[1] - n[1] * hwTop],
              [p[0] - n[0] * hwTop, yEdge, p[1] - n[1] * hwTop],
            ],
            opPts: [
              [p[0] + n[0] * hwTop,  yEdge, p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwTop,  yLip,  p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwBase, -0.25, p[1] + n[1] * hwBase],
              [p[0] - n[0] * hwBase, -0.25, p[1] - n[1] * hwBase],
              [p[0] - n[0] * hwTop,  yLip,  p[1] - n[1] * hwTop],
              [p[0] - n[0] * hwTop,  yEdge, p[1] - n[1] * hwTop],
            ],
          });
        }
        const fColsS = [CON_LIP, CON_WEB, CON_SOF, CON_WEB, CON_LIP];
        const opColsS = [CON_LIP, CON_OPR, CON_SOF, CON_OPR, CON_LIP];
        const SEM_SW_TOP = [0.78, 0.77, 0.74], SEM_RAIL_BR = [0.28, 0.20, 0.16];
        for (let i = 0; i < ringsS.length - 1; i++) {
          const rA = ringsS[i], rB = ringsS[i + 1];
          if (Math.max(rA.hA, rB.hA) < 0.08) continue;
          if (rA.oprit && rB.oprit) {
            pushQ(fgP, fgN, fgC, rA.opPts[0], rB.opPts[0], rB.opPts[1], rA.opPts[1], opColsS[0]);
            pushQ(fgP, fgN, fgC, rA.opPts[1], rB.opPts[1], rB.opPts[2], rA.opPts[2], opColsS[1]);
            pushQ(fgP, fgN, fgC, rA.opPts[3], rB.opPts[3], rB.opPts[4], rA.opPts[4], opColsS[3]);
            pushQ(fgP, fgN, fgC, rA.opPts[4], rB.opPts[4], rB.opPts[5], rA.opPts[5], opColsS[4]);
          } else {
            for (let k = 0; k < 5; k++) pushQ(fgP, fgN, fgC, rA.pts[k], rB.pts[k], rB.pts[k + 1], rA.pts[k + 1], fColsS[k]);
            if (rA.oprit !== rB.oprit) {
              const ab = rA.oprit ? rA : rB;
              const flip = !rA.oprit;
              const q = ab.opPts;
              if (!flip) {
                pushQ(fgP, fgN, fgC, q[1], q[4], q[3], q[2], CON_ABUT);
                pushQ(fgP, fgN, fgC, q[0], q[5], q[4], q[1], CON_LIP);
              } else {
                pushQ(fgP, fgN, fgC, q[4], q[1], q[2], q[3], CON_ABUT);
                pushQ(fgP, fgN, fgC, q[5], q[0], q[1], q[4], CON_LIP);
              }
            }
          }
          /* Cantilevered 1961 bridge outer pedestrian sidewalk (1.85m on sd=+1 outer flank, strictly inside |absSg| <= 52.5 m so cloverleaf merge gores stay wide open!)
             + authentic open dark-brown vertical-picket railings (Street View step_292!) */
          if (isMainOuterSw && Math.max(rA.hA, rB.hA) > 1.2 && Math.max(rA.absSg, rB.absSg) <= 52.5) {
            const swInA = rA.hwTop, swOutA = rA.hwTop + 1.85;
            const swInB = rB.hwTop, swOutB = rB.hwTop + 1.85;
            const pA0 = [rA.p[0] + rA.n[0] * swInA,  rA.yt + 0.16, rA.p[1] + rA.n[1] * swInA];
            const pA1 = [rA.p[0] + rA.n[0] * swOutA, rA.yt + 0.16, rA.p[1] + rA.n[1] * swOutA];
            const pB0 = [rB.p[0] + rB.n[0] * swInB,  rB.yt + 0.16, rB.p[1] + rB.n[1] * swInB];
            const pB1 = [rB.p[0] + rB.n[0] * swOutB, rB.yt + 0.16, rB.p[1] + rB.n[1] * swOutB];
            const bA1 = [rA.p[0] + rA.n[0] * swOutA, rA.yt - 0.36, rA.p[1] + rA.n[1] * swOutA];
            const bB1 = [rB.p[0] + rB.n[0] * swOutB, rB.yt - 0.36, rB.p[1] + rB.n[1] * swOutB];
            const bA0 = [rA.p[0] + rA.n[0] * swInA,  rA.yt - 0.44, rA.p[1] + rA.n[1] * swInA];
            const bB0 = [rB.p[0] + rB.n[0] * swInB,  rB.yt - 0.44, rB.p[1] + rB.n[1] * swInB];
            pushQ(fgP, fgN, fgC, pA0, pB0, pB1, pA1, SEM_SW_TOP); // sidewalk walking surface
            pushQ(fgP, fgN, fgC, pA1, pB1, bB1, bA1, CON_LIP);    // outer pale concrete fascia lip
            pushQ(fgP, fgN, fgC, bA1, bB1, bB0, bA0, CON_SOF);    // cantilevered soffit underside
            /* Open dark-brown architectural top & bottom rails + slender vertical picket posts (Street View step_292!) */
            const rxA = rA.p[0] + rA.n[0] * (swOutA - 0.08), rzA = rA.p[1] + rA.n[1] * (swOutA - 0.08);
            const rxB = rB.p[0] + rB.n[0] * (swOutB - 0.08), rzB = rB.p[1] + rB.n[1] * (swOutB - 0.08);
            pushTubeSeg([rxA, rzA], [rxB, rzB], rA.yt + 1.18, rB.yt + 1.18, 0.055, 0.055);
            pushTubeSeg([rxA, rzA], [rxB, rzB], rA.yt + 0.34, rB.yt + 0.34, 0.042, 0.042);
            const segL = Math.hypot(rxB - rxA, rzB - rzA);
            const nPk = Math.max(1, Math.round(segL / 1.9));
            for (let pk = 0; pk < nPk; pk++) {
              const ft = pk / nPk;
              pushPost(rxA + (rxB - rxA) * ft, rzA + (rzB - rzA) * ft, rA.yt + (rB.yt - rA.yt) * ft + 0.16, rA.yt + (rB.yt - rA.yt) * ft + 1.18, 0.045);
            }
          }
        }
        /* Sculpted ground-clear concrete piers along open-span cloverleaf viaduct loops (0 road/bypass collisions!) */
        if (clMeta) {
          let lastClPierS = -999;
          for (let s = 22; s < pl.L - 18; s += 22) {
            const yy = yfn(s);
            if (yy <= 2.35) continue;
            for (const ds of [0, 3, -3, 6, -6, 9, -9]) {
              const sTry = s + ds;
              if (sTry < 14 || sTry > pl.L - 14 || sTry - lastClPierS < 14.0) continue;
              if (Math.abs(sTry - (r._semGapS ?? -999)) < 11.5) continue; // keep S-curve bypass underpass 100% column-free!
              const yTry = yfn(sTry);
              if (yTry <= 2.35) continue;
              const [xt, zt, txt, tzt] = pl.at(sTry);
              if (footingClear5(xt, zt, txt, tzt, 1.25, 1.65, { roadPad: 1.6, railPad: 1.8, waterPad: 1.4, bldgPad: 0.8 })) {
                PIERS.push([xt, zt, Math.atan2(-tzt, txt), Math.max(1.5, yTry - 0.86), 2.5]);
                lastClPierS = sTry;
                break;
              }
            }
          }
        }
        /* Crisp concrete crash parapets along outer elevated flanks (skipping inner parallel faces, sidewalk outer flank, AND cloverleaf merge gore mouths!) */
        for (const [side, sideSign] of [[L, 1], [Rr, -1]]) {
          if (isMainOuterSw && sideSign === 1) continue; // outer flank already has cantilevered sidewalk + picket railing!
          for (let i = 0; i < side.p.length - 1; i++) {
            const sA = pl.c[i], sB = pl.c[i + 1];
            /* Eliminate protruding merge parapet wedges at cloverleaf-to-Gatot-Subroto gore mouths! */
            if (clMeta) {
              const distToGEnd = clMeta.gEnd === 1 ? (pl.L - sB) : sA;
              const distToSEnd = clMeta.gEnd === 1 ? sA : (pl.L - sB);
              if (distToGEnd < 16.5 || distToSEnd < 6.0) continue;
            }
            const a = side.p[i], b = side.p[i + 1], ya = yfn(sA), yb2 = yfn(sB);
            if (Math.max(ya, yb2) < y0 + 0.55) continue;
            const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5, my = (ya + yb2) * 0.5;
            if (nearParallelFly3D(mx, mz, my, r.id)) continue;
            Bp.meta = [id, 0, -1, 0];
            Bp.slopedWall(a, b, Math.max(y0, ya - 0.14), ya + 0.82, Math.max(y0, yb2 - 0.14), yb2 + 0.82, 0.28, [3, 4, 0, 99], 3);
          }
        }
      } else if (r.bk === 'fly') {
        /* 1) CONTINUOUS 3D TRAPEZOIDAL BOX-GIRDER + ZERO-OVERLAP LOW CONCRETE OPRIT FOUNDATION + ABUTMENT! */
        const ownTouchIds = new Set();
        for (const endPt of [pl.p[0], pl.p[pl.p.length - 1]]) {
          const gx = Math.floor(endPt[0] / GRS_C), gz = Math.floor(endPt[1] / GRS_C);
          for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
            for (const s of GND_ROAD_SEGS.get((gx + ox) + ',' + (gz + oz)) || []) {
              const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
              const u = Math.max(0, Math.min(1, ((endPt[0] - s[0]) * dx + (endPt[1] - s[1]) * dz) / l2));
              if (Math.hypot(s[0] + dx * u - endPt[0], s[1] + dz * u - endPt[1]) < s[4] + 3.2) ownTouchIds.add(s[5]);
            }
          }
        }
        const isUpperFly = (r.ly || 1) >= 2 || (r.y || 0) >= 9.5;
        const ringsG = [];
        for (let i = 0; i < pl.p.length; i++) {
          const p = pl.p[i], n = NV[i], s = pl.c[i], yt = yfn(s), hA = Math.max(0, yt - y0);
          const wi = wfn ? wfn(s) : r.w;
          const hwTop = wi * 0.5 + 0.26, hwBot = Math.max(0.75, wi * 0.5 - 0.85), hwBase = hwTop + 0.16;
          /* Oprit / Fondasi beton penuh hanya di pangkal rendah (0.10 < hA < 2.55 m) & 100% bebas jalan sejajar/melintang/underpass/rel/kali! */
          const distFromGrade = Math.min((r._dA ?? 9999) + s, (r._dB ?? 9999) + (pl.L - s));
          const nearTouch = distFromGrade < 8.5 && hA < 1.15;
          const igIds = nearTouch ? ownTouchIds : null;
          const blockedBySurface = isUpperFly || hA >= 2.55 || hA <= 0.10 ||
            hitsGroundObstacle(p[0], p[1], { roadPad: hwBase + 1.55, railPad: hwBase + 2.2, waterPad: hwBase + 1.6, bldgPad: -1, ignoreRoadIds: igIds }) ||
            hitsGroundObstacle(p[0] + n[0] * hwBase, p[1] + n[1] * hwBase, { roadPad: 1.45, railPad: 2.0, waterPad: 1.4, bldgPad: -1, ignoreRoadIds: igIds }) ||
            hitsGroundObstacle(p[0] - n[0] * hwBase, p[1] - n[1] * hwBase, { roadPad: 1.45, railPad: 2.0, waterPad: 1.4, bldgPad: -1, ignoreRoadIds: igIds });
          const oprit = !blockedBySurface;
          /* Lengkungan bawah dek (haunched arch girder) khas Simpang Susun Tomang di atas Jl. Tomang Raya (foto Street View 2025!):
             ramping di tengah bentang (1.02m) dan melengkung menebal mulus (2.35m) saat menumpu ke pilar/fondasi abutment utara & selatan! */
          let D = THREE.MathUtils.smoothstep(hA, 0.55, 2.6) * 1.18;
          if (TOMANG_BRANDED_PIER_IDS.has(r.id) && p[1] >= -505 && p[1] <= -426 && hA > 3.2) {
            const zMid = r.id === 'w320149214' ? -468.0 : r.id === 'w320149211' ? -465.0 : -461.0;
            const uSpan = Math.min(1, Math.abs(p[1] - zMid) / 33.5);
            D = 1.02 + Math.pow(uSpan, 2.15) * 1.32;
          }
          const yEdge = yt - 0.04, yLip = yt - Math.min(0.32, Math.max(0.14, D * 0.32)), yBot = yt - Math.max(0.22, D);
          ringsG.push({
            hA, D, oprit, hwTop, hwBase, yEdge, yLip, yBot, p, n,
            pts: [
              [p[0] + n[0] * hwTop, yEdge, p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwTop, yLip,  p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwBot, yBot,  p[1] + n[1] * hwBot],
              [p[0] - n[0] * hwBot, yBot,  p[1] - n[1] * hwBot],
              [p[0] - n[0] * hwTop, yLip,  p[1] - n[1] * hwTop],
              [p[0] - n[0] * hwTop, yEdge, p[1] - n[1] * hwTop],
            ],
            opPts: [
              [p[0] + n[0] * hwTop,  yEdge, p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwTop,  yLip,  p[1] + n[1] * hwTop],
              [p[0] + n[0] * hwBase, -0.25, p[1] + n[1] * hwBase],
              [p[0] - n[0] * hwBase, -0.25, p[1] - n[1] * hwBase],
              [p[0] - n[0] * hwTop,  yLip,  p[1] - n[1] * hwTop],
              [p[0] - n[0] * hwTop,  yEdge, p[1] - n[1] * hwTop],
            ]
          });
        }
        /* Histeresis oprit (hilangkan kedipan 1-simpul saat melintasi jalan kecil & serasikan ujung grade agar dinding oprit melandai mulus ke y=0!) */
        for (let i = 1; i < ringsG.length - 1; i++) {
          if (ringsG[i].oprit !== ringsG[i - 1].oprit && ringsG[i].oprit !== ringsG[i + 1].oprit) {
            ringsG[i].oprit = ringsG[i - 1].oprit;
          }
        }
        if (ringsG.length > 1 && ringsG[0].hA <= 0.10) ringsG[0].oprit = ringsG[1].oprit;
        if (ringsG.length > 1 && ringsG[ringsG.length - 1].hA <= 0.10) ringsG[ringsG.length - 1].oprit = ringsG[ringsG.length - 2].oprit;
        /* Simpan penanda oprit per vertex agar pilar tidak menumpuk di dalam fondasi beton padat */
        const opritFlags = ringsG.map(rg => rg.oprit);
        const fCols = [CON_LIP, CON_WEB, CON_SOF, CON_WEB, CON_LIP];
        const opCols = [CON_LIP, CON_OPR, CON_SOF, CON_OPR, CON_LIP];
        for (let i = 0; i < ringsG.length - 1; i++) {
          const rA = ringsG[i], rB = ringsG[i + 1];
          if (Math.max(rA.hA, rB.hA) < 0.04) continue;
          if (rA.oprit && rB.oprit) {
            /* FONDASI BETON PENAHAN TIMBUNAN (OPRIT / MSE RETAINING WALL) solid dari bibir dek sampai y=0! */
            pushQ(fgP, fgN, fgC, rA.opPts[0], rB.opPts[0], rB.opPts[1], rA.opPts[1], opCols[0]);
            pushQ(fgP, fgN, fgC, rA.opPts[1], rB.opPts[1], rB.opPts[2], rA.opPts[2], opCols[1]);
            pushQ(fgP, fgN, fgC, rA.opPts[3], rB.opPts[3], rB.opPts[4], rA.opPts[4], opCols[3]);
            pushQ(fgP, fgN, fgC, rA.opPts[4], rB.opPts[4], rB.opPts[5], rA.opPts[5], opCols[4]);
            /* Pilaster beton vertikal tiap ~10m pada dinding oprit -> detail teknik sipil realistis! */
            if (i % 2 === 1 && Math.min(rA.yLip, rB.yLip) > 0.8) {
              for (const sd of [1, -1]) {
                const px = rA.p[0] + rA.n[0] * (rA.hwTop + 0.08) * sd, pz = rA.p[1] + rA.n[1] * (rA.hwTop + 0.08) * sd;
                const dpx = (rB.p[0] - rA.p[0]) * 0.08, dpz = (rB.p[1] - rA.p[1]) * 0.08;
                const a0 = [px - dpx, rA.yLip, pz - dpz], a1 = [px + dpx, rA.yLip, pz + dpz];
                const b0 = [px - dpx + rA.n[0] * 0.14 * sd, 0.0, pz - dpz + rA.n[1] * 0.14 * sd];
                const b1 = [px + dpx + rA.n[0] * 0.14 * sd, 0.0, pz + dpz + rA.n[1] * 0.14 * sd];
                if (sd > 0) pushQ(fgP, fgN, fgC, a0, a1, b1, b0, CON_ABUT);
                else pushQ(fgP, fgN, fgC, a1, a0, b0, b1, CON_ABUT);
              }
            }
          } else {
            /* BENTANG JEMBATAN BOX-GIRDER TRAPESIUM TERBUKA di atas simpang! */
            for (let k = 0; k < 5; k++) pushQ(fgP, fgN, fgC, rA.pts[k], rB.pts[k], rB.pts[k + 1], rA.pts[k + 1], fCols[k]);
            /* KEPALA JEMBATAN (CONCRETE BRIDGE ABUTMENT HEADWALL + COLLAR SKIRT) rapat di peralihan oprit -> jembatan terbuka! */
            if (rA.oprit !== rB.oprit) {
              const ab = rA.oprit ? rA : rB;
              const flip = !rA.oprit;
              const q = ab.opPts;
              if (!flip) {
                pushQ(fgP, fgN, fgC, q[1], q[4], q[3], q[2], CON_ABUT);
                pushQ(fgP, fgN, fgC, q[0], q[5], q[4], q[1], CON_LIP);
              } else {
                pushQ(fgP, fgN, fgC, q[4], q[1], q[2], q[3], CON_ABUT);
                pushQ(fgP, fgN, fgC, q[5], q[0], q[1], q[4], CON_LIP);
              }
            }
          }
        }
        /* Tutup ujung potongan box-girder HANYA di ujung bebas tepi slab (bukan di sambungan antar-segmen jalan tol!) */
        for (const [ri, flip, isConn] of [[0, false, !!r._connA], [ringsG.length - 1, true, !!r._connB]]) {
          if (isConn) continue;
          const rg = ringsG[ri];
          if (rg.D > 0.35) {
            const q = rg.oprit ? rg.opPts : rg.pts;
            if (!flip) { pushQ(fgP, fgN, fgC, q[0], q[1], q[4], q[5], CON_WEB); pushQ(fgP, fgN, fgC, q[1], q[2], q[3], q[4], CON_WEB); }
            else       { pushQ(fgP, fgN, fgC, q[5], q[4], q[1], q[0], CON_WEB); pushQ(fgP, fgN, fgC, q[4], q[3], q[2], q[1], CON_WEB); }
          }
        }
        /* 2) OUTER CONCRETE PARAPET + KORIDOR 13 BETAWI GIGI BALANG TRIM + SLOPED STEEL RAILING */
        const isSemTurbine = SEMANGGI_TURBINE_SET.has(r.id);
        for (const [side, sideSign] of [[L, 1], [Rr, -1]]) {
          let postAcc = 0;
          for (let i = 0; i < side.p.length - 1; i++) {
            const a = side.p[i], b = side.p[i + 1], ya = yfn(pl.c[i]), yb2 = yfn(pl.c[i + 1]);
            if (Math.max(ya, yb2) < y0 + 0.45) continue;
            const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5, my = (ya + yb2) * 0.5;
            if (nearParallelFly3D(mx, mz, my, r.id)) continue;
            Bp.meta = [id, 0, -1, 0];
            const parH = isSemTurbine ? 1.04 : 0.78;
            Bp.slopedWall(a, b, Math.max(y0, ya - 0.14), ya + parH, Math.max(y0, yb2 - 0.14), yb2 + parH, isSemTurbine ? 0.34 : 0.28, [3, 4, 0, 99], 3);
            if (isKor13Fly) {
              /* Pita ornamen Gigi Balang Betawi (kuning-hijau) khas pagar layang Koridor 13 CSW-Tendean-Ciledug! */
              const dx = b[0] - a[0], dz = b[1] - a[1], sl = Math.hypot(dx, dz) || 1;
              const ox = (dz / sl) * 0.19 * sideSign, oz = (-dx / sl) * 0.19 * sideSign;
              const g0 = [a[0] + ox, ya + 0.34, a[1] + oz], g1 = [b[0] + ox, yb2 + 0.34, b[1] + oz];
              const g2 = [b[0] + ox, yb2 + 0.62, b[1] + oz], g3 = [a[0] + ox, ya + 0.62, a[1] + oz];
              const y2 = [b[0] + ox, yb2 + 0.84, b[1] + oz], y3 = [a[0] + ox, ya + 0.84, a[1] + oz];
              if (sideSign > 0) {
                pushQ(fgP, fgN, fgC, g0, g1, g2, g3, K13_GRN);
                pushQ(fgP, fgN, fgC, g3, g2, y2, y3, K13_YEL);
              } else {
                pushQ(fgP, fgN, fgC, g1, g0, g3, g2, K13_GRN);
                pushQ(fgP, fgN, fgC, g2, g3, y3, y2, K13_YEL);
              }
            }
            if (!isSemTurbine) {
              pushTubeSeg(a, b, ya + 0.96, yb2 + 0.96, 0.035, 0.035);
              pushTubeSeg(a, b, ya + 1.18, yb2 + 1.18, 0.04, 0.04);
              const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
              for (let t = Math.max(0, 3.0 - postAcc); t <= segL; t += 3.0) {
                const f = t / Math.max(0.01, segL);
                pushPost(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, ya + (yb2 - ya) * f + 0.74, ya + (yb2 - ya) * f + 1.22, 0.038);
              }
              postAcc = (postAcc + segL) % 3.0;
            }
          }
        }
        /* Pilar penumpu: cari median/bahu jalan terdekat (geser ±3..12 m bila mengenai lajur), pakai sculpted C-pier / tight bent bila 100% bebas jalan/kanal/gedung, atau clear-span bersih! */
        let lastPierS = -999;
        for (let s = 16; s < pl.L - 12; s += 26) {
          const yy = yfn(s);
          if (yy <= 3.8) continue;
          const wi = wfn ? wfn(s) : r.w;
          const pierPad = Math.max(1.25, Math.min(wi * 0.52, 3.2) * 0.25 + 0.65);
          let placed = false;
          for (const ds of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
            const sTry = s + ds;
            if (sTry < 10 || sTry > pl.L - 8 || sTry - lastPierS < 11.5) continue;
            const yTry = yfn(sTry);
            if (yTry <= 3.8) continue;
            let vi = 0; while (vi < pl.c.length - 1 && pl.c[vi] < sTry) vi++;
            if (opritFlags[vi]) continue;
            const [xt, zt, txt, tzt] = pl.at(sTry);
            if (xt >= -3540 && xt <= -3445 && zt >= -492 && zt <= -422) continue;
            if (TOMANG_BRANDED_PIER_IDS.has(r.id) && xt >= -3555 && xt <= -3445 && zt >= -550 && zt <= -395) continue;
            if (Math.hypot(xt + 3221.0, zt - 6222.0) < 46) continue;
            const wt = wfn ? wfn(sTry) : r.w;
            const halfW = Math.min(wt * 0.52, 3.2) * 0.5 + 0.65;
            if (footingClear5(xt, zt, txt, tzt, 1.35, halfW, { roadPad: 1.25, railPad: 1.8, waterPad: 1.45, bldgPad: 0.75 })) {
              PIERS.push([xt, zt, Math.atan2(-tzt, txt), Math.max(1.8, yTry - 1.18), wt * 0.52]);
              lastPierS = sTry;
              if (ds !== 0) _piersShifted++;
              placed = true;
              break;
            }
          }
          if (!placed && yy > 5.8) {
            let vi = 0; while (vi < pl.c.length - 1 && pl.c[vi] < s) vi++;
            if (!opritFlags[vi]) {
              const [x, z, tx, tz] = pl.at(s);
              if (!(x >= -3540 && x <= -3445 && z >= -492 && z <= -422) && !(TOMANG_BRANDED_PIER_IDS.has(r.id) && x >= -3555 && x <= -3445 && z >= -550 && z <= -395) && Math.hypot(x + 3221.0, z - 6222.0) >= 46) {
                if (tryPushSculptedBent(x, z, tx, tz, yy - 1.15, wi * 0.5, r.id)) lastPierS = s;
              }
            }
          }
        }
      } else if (r.id === APL_JPO) {
        // Thin pier and footing fully clear carriageways, towpath and water.
        // Candidate spacing is measured along the true dogleg.
        for (let t=2.2,last=-24; t<pl.L-2; t+=1.1) {
          if (t-last<16) continue;
          const [x,z,tx,tz]=pl.at(t);
          if (!footingClear5(x,z,tx,tz,.47,.55,{roadPad:.18,railPad:.8,waterPad:.65,bldgPad:.6})) continue;
          (r._aplFoundations ??= []).push([x,z,tx,tz]);
          last=t;
        }
      } else if (r.id !== SARINAH_JPO && !r._kotaBambuDeck) {
        /* Pilar untuk jembatan non-fly (jpo / kali tinggi) */
        for (let s = 16; s < pl.L - 12; s += 26) {
          const yy = yfn(s);
          if (yy > 3.2) {
            const [x, z, tx, tz] = pl.at(s);
            PIERS.push([x, z, Math.atan2(-tz, tx), Math.max(1.8, yy - 0.8), r.w * 0.52]);
          }
        }
      }
      if (r.bk === 'jpo') {
        // Keep the station detector and exclusion trace intact. Only the
        // Sarinah roof uses the full span, regardless of intermediate nodes.
        for (let i = 0; i < pl.p.length - 1; i++) {
          const a = pl.p[i], b = pl.p[i + 1];
          const segment = [a, b, yfn(pl.c[i]), yfn(pl.c[i + 1]), r.w, r._jpoTyp || 'std'];
          if (r.id === SARINAH_JPO) segment.push(i === 0 ? pl.p.at(-1) : null);
          if (r.id === APL_JPO || r._kotaBambuDeck) segment[6] = null; // Keep clearance trace; bespoke landmark owns mesh.
          JPOSEG.push(segment); JPO_CLEAR.push([a, b]);
        }
      }
    }
    // GBK's paired T-heads sit on the side walks, not 1.8 m into its ceremonial paths.
    if (['footway', 'pedestrian'].includes(r.c) && !yb && !r.underpass && pl.L > 30 &&
        r.id !== GBK_SOUTH_PLAZA.carrier && !GBK_SOUTH_PLAZA.approaches[r.id]) for (let s = 20; s < pl.L - 5; s += 60) { const [x, z, tx, tz] = pl.at(s), lx = x + tz * (r.w / 2 + 0.8), lz = z - tx * (r.w / 2 + 0.8); if (!aplJpoClear(lx,lz,.6) && !tubunJpoClear(lx,lz,.85) && !window.__elevDeckAt(lx, lz, 3.0)) LAMPS.push([lx, lz, 5.5, Math.atan2(-tx, -tz), 1.0]); }
    if (cls >= 4 && !senopatiSection(r) && (!gunawarmanSection(r) || (mLiteRoad && r.c==='tertiary')) && !r._semCovered && (!yb || (r.bk === 'semanggi1961' && !SEMANGGI_CLOVER_META[r.id])) && !r.underpass && r.id !== TOL_MERAK_UNDERPASS_ID) { const tier = cls >= 6 ? 0.0 : 0.5, radL = cls >= 6 ? 11.2 : 9.0; for (let s = 10; s < pl.L - 4; s += 34) { if (yfn && yfn(s) > y0 + 0.35) continue; for (const sd of [1, -1]) { const [x, z, tx, tz] = pl.at(s), lx = x + tz * sd * (r.w / 2 + 1.4), lz = z - tx * sd * (r.w / 2 + 1.4); if (!tubunJpoClear(lx,lz,.85) && !window.__elevDeckAt(lx, lz, 3.0)) LAMPS.push([lx, lz, radL, Math.atan2(-tx * sd, -tz * sd), tier]); } } }
    ROADS.push({ r, pl, id, y0, yfn, ...(r.id===APL_JPO?{aplFoundations:r._aplFoundations}:null) });
  }
  /* Busway lanes hug the car lanes behind their painted kanstin; OSM's separate centerlines leave grass/sidewalk
     between them, so pave that gap as plain unmarked asphalt underneath both ribbons. */
  {
    const carIn = [], busIn = [];
    for (const e of ROAD_PREP) {
      const { r, pl, yb, foot } = e;
      if (yb || r.underpass || foot || r.bk || !DRIVE_ANY(r.c)) continue;
      if (r.c === 'busway') { if (r.id !== 'w1098913645') busIn.push({ id: r.id, pts: pl.p, hw: (r.w || 3.6) * 0.5 }); }
      else carIn.push({ r, pl });
    }
    /* Left of travel (kerb side under LHT) is the busway's own carriageway: pave up to 8 m so it reads as one wide road.
       Right of travel faces the opposing traffic; only slivers are paved there, wider gaps stay medians. */
    const gapRuns = solveBuswayCarriagewayGaps(busIn, createRoadCorridorIndex(carIn), { gapMax: 4.0, gapMaxLeft: 8.0 });
    for (const run of gapRuns) {
      const mPl = new PL(run.mids);
      if (mPl.L < 4) continue;
      /* ribbon() samples wfn only at vertex arc lengths, so the per-sample gap maps 1:1 onto mPl's vertices. */
      const wByC = new Map(mPl.c.map((c, i) => [c, run.widths[i] + 0.2]));
      const w0 = Math.max(...run.widths) + 0.2;
      /* y 0.435: under busway, arterial and secondary ribbons; over a tertiary's edge, which the 0.1 m overlap covers. */
      Bs.add(roadChunkKey(...mPl.p[0]), ribbon(mPl, w0, 0.435, [w0, 1, 1 + 8 + 64], [mPl.L, 2], -1, null, c => wByC.get(c) ?? w0));
      for (let k = 0; k < run.mids.length; k++) addGapFill(run.mids[k][0], run.mids[k][1], run.widths[k] * 0.5 + 0.35);
    }
    /* Diverge gores: the wedge where one carriageway splits off another is asphalt with a white edge line and 45 degree
       hatching (Simpang Majapahit / Abdul Muis on satellite), not the grass OSM leaves between two centerlines. */
    const gores = solveDivergeGores(carIn.map(({ r, pl }) => ({ id: r.id, c: r.c, w: r.w, pts: pl.p })),
      createRoadCorridorIndex([...carIn, ...busIn.map(b => ({ id: b.id, c: 'busway', w: b.hw * 2, pts: b.pts }))]));
    const Bg = new Buckets();
    for (const g of gores) {
      const n = g.left.length, mids = [], ws = [];
      for (let i = 0; i < n; i++) {
        mids.push([(g.left[i][0] + g.right[i][0]) * 0.5, (g.left[i][1] + g.right[i][1]) * 0.5]);
        ws.push(g.gaps[i] + 0.3);
        addGapFill(mids[i][0], mids[i][1], g.gaps[i] * 0.5 + 0.35);
      }
      const mPl = new PL(mids);
      if (mPl.L < 4 || mPl.p.length !== n) continue;
      const wByC = new Map(mPl.c.map((c, i) => [c, ws[i]]));
      const w0 = Math.max(...ws);
      const key = roadChunkKey(...mids[0]);
      Bs.add(key, ribbon(mPl, w0, 0.435, [w0, 1, 1 + 8 + 64], [mPl.L, 2], -1, null, c => wByC.get(c) ?? w0));
      const inHarmPt = p => p[0] > -792 && p[0] < -668 && p[1] > -1822 && p[1] < -1718;
      const paint = (a, b, w) => { if (inHarmPt(a) || inHarmPt(b)) return; const sp = new PL([a, b]); if (sp.L > 0.3) Bg.add(key, ribbon(sp, w, 0.622, [w, 1, 0], [sp.L, 0], -1)); };
      for (let i = 0; i < n - 1; i++) { paint(g.left[i], g.left[i + 1], 0.15); paint(g.right[i], g.right[i + 1], 0.15); }
      for (let i = 1; i < n; i += 2) {
        if (g.gaps[i] < 0.8) continue;
        const j = Math.min(n - 1, i + Math.max(1, Math.round(g.gaps[i] / 1.5)));
        paint(g.left[i], g.right[j], 0.3);
      }
    }
    Bg.flush(groundMat(11));
  }
  ROAD_PREP.length = 0;
  GND_ROAD_SEGS.clear(); GND_RAIL_SEGS.clear(); GND_UP_SEGS.clear(); GND_WATER_SEGS.clear(); BLDG_GRID.clear();
  for (const r of REC.r) r._pts = r._brPts = undefined; // not `delete`: keeps records out of V8 dictionary mode
  if (fgP.length) {
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fgP, 3));
    fg.setAttribute('normal', new THREE.Float32BufferAttribute(fgN, 3));
    fg.setAttribute('color', new THREE.Float32BufferAttribute(fgC, 3));
    quantizeMobileGeometry(fg, { dropMeta: true });
    attachCpuDropOnUpload(fg, false);
    const fm = new THREE.Mesh(fg, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 }), 'flyGirder'));
    fm.castShadow = fm.receiveShadow = true; scene.add(fm);
    fgP.length = fgN.length = fgC.length = 0;
  }
  if (stP.length) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(stP, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(stN, 3));
    quantizeMobileGeometry(sg, { dropMeta: true });
    attachCpuDropOnUpload(sg, false);
    const sm = new THREE.Mesh(sg, patch(new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.36, metalness: 0.72, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }), 'flySteel'));
    sm.castShadow = sm.receiveShadow = true; scene.add(sm);
    stP.length = stN.length = 0;
  }
  // Flush, continuous pedestrian pavement across the median, below
  // the drive and BRT ribbons. No duplicate span at a footway turn.
  if (thamrin) for (const line of thamrin.arms.keys()) {
    const pl=new PL(pts2(line));
    Bw.add(roadChunkKey(...pl.p[0]),ribbon(pl,3.2,.251,[3.2,1,4],[pl.L,0],-1));
  }
  Bs.flush(groundMat(2), { keepForPicking: true }).forEach(m => PICK.push(m)); Bw.flush(groundMat(3));
  // simpang: bangun apron poligon multi-lengan ber-fillet kurva tangen (curb-return arcs) di setiap persimpangan >= 3 lengan;
  // pada sambungan 2 ruas yang sudah di-miter normal bersama, hindari koin bulat berlebihan!
  const JN = ROAD_JN, Bj = new Buckets(), Bjs = new Buckets();
  for (const rd of ROADS) {
    const r = rd.r;
    if ((ROADCLS[r.c] || [0, 0])[1] < 2 || r.y || r.underpass || r.id === TOMANG_UP_GORE_ID || rd.pl.p.length < 2) continue;
    const pArr = rd.pl.p;
    for (const e of [0, 1]) {
      const p = e ? pArr[pArr.length - 1] : pArr[0];
      const q = e ? pArr[pArr.length - 2] : pArr[1];
      const dx = q[0] - p[0], dz = q[1] - p[1], dL = Math.hypot(dx, dz) || 1;
      const k = Math.round(p[0]) + ',' + Math.round(p[1]);
      const j = JN.get(k) || { p, n: 0, w: 0, maxY: 0.28, side: false, arms: [] };
      j.n++;
      j.w = Math.max(j.w, r.w);
      j.maxY = Math.max(j.maxY, rd.y0);
      const hasSide = !r._noSw && (SIDEWALK.has(r.c) || !!r._precinctSw || theresiaBendWalk(r)) && !eastwaySlipSide.has(r.id) && !TA_UP_SLIP_IDS.has(r.id);
      j.side ||= hasSide;
      j.arms.push({ dx: dx / dL, dz: dz / dL, hw: r.w * 0.5, swExtra: r._precinctSw ? 1.5 : 2.1, side: hasSide });
      JN.set(k, j);
    }
  }
  const segJ = mLiteRoad ? 8 : 20;
  const disk = (x, z, rad, y) => { const g = new THREE.CircleGeometry(rad, segJ).rotateX(-Math.PI / 2); g.translate(x, y, z); g.deleteAttribute('uv'); groundAttrs(g); const a = g.attributes.aRoad; for (let i = 0; i < a.count; i++) a.setXYZ(i, rad * 2, 1, 0); return g; };
  const polyApron = (cx, cz, pts, y, radW) => {
    const m = pts.length;
    const P = new Float32Array((m + 1) * 3);
    const N = new Float32Array((m + 1) * 3);
    const idx = new Uint16Array(m * 3);
    P[0] = cx; P[1] = y; P[2] = cz;
    N[0] = 0; N[1] = 1; N[2] = 0;
    for (let i = 0; i < m; i++) {
      const o = (i + 1) * 3;
      P[o] = pts[i][0]; P[o + 1] = y; P[o + 2] = pts[i][1];
      N[o] = 0; N[o + 1] = 1; N[o + 2] = 0;
    }
    for (let i = 0; i < m; i++) {
      const i1 = i + 1, i2 = ((i + 1) % m) + 1;
      const ux = P[i1 * 3] - cx, uz = P[i1 * 3 + 2] - cz;
      const vx = P[i2 * 3] - cx, vz = P[i2 * 3 + 2] - cz;
      const io = i * 3;
      if (uz * vx - ux * vz >= 0) { idx[io] = 0; idx[io + 1] = i1; idx[io + 2] = i2; }
      else { idx[io] = 0; idx[io + 1] = i2; idx[io + 2] = i1; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    groundAttrs(g);
    const a = g.attributes.aRoad;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, radW, 1, 0);
    return g;
  };
  let jIdx = 0;
  for (const j of JN.values()) if (j.n >= 2) { jIdx++;
    const jStag = ((jIdx % 23) / 23) * 0.012;
    const ckJ = roadChunkKey(...j.p);
    const yRoadJ = j.maxY - 0.016 - jStag * 0.4;
    const yTopJ = 0.202 + jStag;
    const apronPoly = j.arms.length >= 3
      ? buildJunctionApronPolygon(j.p, j.arms, { arcSteps: mLiteRoad ? 2 : 4 })
      : null;
    const jInHarmoniX = j.p[0] > -785 && j.p[0] < -692 && j.p[1] > -1822 && j.p[1] < -1732;
    if (apronPoly) {
      Bj.add(ckJ, polyApron(j.p[0], j.p[1], apronPoly.points, yRoadJ, j.w * 1.04));
      if (j.side && !jInHarmoniX) {
        const swArms = j.arms.map(a => ({ dx: a.dx, dz: a.dz, hw: a.hw + a.swExtra }));
        const swPoly = buildJunctionApronPolygon(j.p, swArms, { arcSteps: mLiteRoad ? 2 : 4, maxFillet: 4.8, maxReachMul: 1.65, maxReachCap: 10.5 });
        if (swPoly) {
          Bjs.add(ckJ, polyApron(j.p[0], j.p[1], swPoly.points, yTopJ, j.w * 1.04 + 4.2));
          if (!mLiteRoad) {
            const bSk = getSkirt(ckJ);
            const sp = swPoly.points, sm = sp.length;
            for (let s = 0; s < sm; s++) {
              const p0 = sp[s], p1 = sp[(s + 1) % sm];
              const edx = p1[0] - p0[0], edz = p1[1] - p0[1], eL = Math.hypot(edx, edz);
              if (eL < 0.25) continue;
              const ox = edz / eL, oz = -edx / eL;
              pushSkirtQ(bSk,
                p0[0], yTopJ, p0[1],
                p1[0], yTopJ, p1[1],
                p1[0] + ox * 0.20, -0.05, p1[1] + oz * 0.20,
                p0[0] + ox * 0.20, -0.05, p0[1] + oz * 0.20,
                ox * 0.78, 0.62, oz * 0.78, CURB_TOP, CURB_BOT
              );
            }
          }
        }
      }
    } else {
      // 2-arm bend or near-collinear continuation: skip redundant disk on welded straight joins (< 12 deg)
      let skipStraight = false;
      if (j.arms.length === 2) {
        const dot2 = -(j.arms[0].dx * j.arms[1].dx + j.arms[0].dz * j.arms[1].dz);
        if (dot2 > 0.978 && Math.abs(j.arms[0].hw - j.arms[1].hw) <= 0.35) skipStraight = true;
      }
      if (!skipStraight) {
        Bj.add(ckJ, disk(j.p[0], j.p[1], j.w * 0.51, yRoadJ));
        if (j.side && !jInHarmoniX) {
          const rIn = j.w * 0.51 + 2.08, rOut = rIn + 0.20;
          Bjs.add(ckJ, disk(j.p[0], j.p[1], j.w * 0.51 + 2.1, yTopJ));
          if (!mLiteRoad) {
            const bSk = getSkirt(ckJ);
            for (let s = 0; s < segJ; s++) {
              const a0 = (s / segJ) * Math.PI * 2, a1 = ((s + 1) / segJ) * Math.PI * 2;
              const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
              const mx = Math.cos((a0 + a1) * 0.5), mz = Math.sin((a0 + a1) * 0.5);
              pushSkirtQ(bSk,
                j.p[0] + c0 * rIn, yTopJ, j.p[1] + s0 * rIn,
                j.p[0] + c1 * rIn, yTopJ, j.p[1] + s1 * rIn,
                j.p[0] + c1 * rOut, -0.05, j.p[1] + s1 * rOut,
                j.p[0] + c0 * rOut, -0.05, j.p[1] + s0 * rOut,
                mx * 0.78, 0.62, mz * 0.78, CURB_TOP, CURB_BOT
              );
            }
          }
        }
      }
    }
  }
  /* Seamless open asphalt core across Simpang Harmoni (y=0.455, just below the arterials at 0.488, so road paint does not hover over it) so zero dirt/curb triangles poke through the middle */
  Bj.add(roadChunkKey(-732, -1772), polyApron(-732, -1772, [
    [-756, -1762], [-746, -1744], [-712, -1750], [-706, -1766],
    [-712, -1802], [-730, -1808], [-748, -1794], [-756, -1774],
  ], 0.455, 24));
  /* Disk simpang pakai pure-units polygonOffset sedikit di bawah ruas jalan (-4 vs -6) & trotoar (-1 vs -2) -> NOL z-fighting di persimpangan! */
  Bj.flush(groundMat(2, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }));
  Bjs.flush(groundMat(3, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 }));
  {
    const skirtMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }), 'roadSkirt');
    for (const b of SKIRT_CHUNKS.values()) {
      if (!b.P.length) continue;
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3));
      sg.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3));
      sg.setAttribute('color', new THREE.Float32BufferAttribute(b.C, 3));
      quantizeMobileGeometry(sg, { dropMeta: true });
      sg.computeBoundingSphere();
      attachCpuDropOnUpload(sg, false);
      const sm = new THREE.Mesh(sg, skirtMat);
      sm.castShadow = false; sm.receiveShadow = true; sm.frustumCulled = true;
      sm.matrixAutoUpdate = false; sm.updateMatrix();
      scene.add(sm);
      b.P.length = b.N.length = b.C.length = 0;
    }
    SKIRT_CHUNKS.clear();
  }
  // zebra cross dari way OSM footway=crossing: klip & pisah presisi hanya di atas badan aspal kendaraan (NOL garis putih melayang menimpa median rumput/tiang!)
  const Bz = new Buckets(), xwGrid = new Map(), XWC = 16;
  const drvGrid = new Map(), DGC = 24;
  for (const rd of ROADS) {
    const r = rd.r;
    if (r.y || r.underpass || !DRIVE_ANY(r.c) || rd.pl.p.length < 2) continue;
    const hw = Math.max(1.6, (r.w || 6) * 0.5 - 0.25);
    const pArr = rd.pl.p;
    for (let i = 0; i < pArr.length - 1; i++) {
      const a = pArr[i], b = pArr[i + 1];
      const seg = [a[0], a[1], b[0], b[1], hw, r.c === 'busway'];
      const x0 = Math.floor((Math.min(a[0], b[0]) - hw - 1) / DGC), x1 = Math.floor((Math.max(a[0], b[0]) + hw + 1) / DGC);
      const z0 = Math.floor((Math.min(a[1], b[1]) - hw - 1) / DGC), z1 = Math.floor((Math.max(a[1], b[1]) + hw + 1) / DGC);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx + ',' + gz; let arr = drvGrid.get(k); if (!arr) { arr = []; drvGrid.set(k, arr); } arr.push(seg);
      }
    }
  }
  const onDriveAsphalt = (x, z, carOnly = false) => {
    const arr = drvGrid.get(Math.floor(x / DGC) + ',' + Math.floor(z / DGC));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      if (carOnly && arr[i][5]) continue;
      const s = arr[i], dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
      if (Math.hypot(s[0] + dx * u - x, s[1] + dz * u - z) <= s[4]) return true;
    }
    return false;
  };
  const nearXw = (mx, mz, lim) => {
    const gx = Math.floor(mx / XWC), gz = Math.floor(mz / XWC);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const b = xwGrid.get((gx + dx) + ',' + (gz + dz));
      if (!b) continue;
      for (let i = 0; i < b.length; i++) if (Math.hypot(b[i][0] - mx, b[i][1] - mz) < lim) return true;
    }
    return false;
  };
  const addXwPt = (mx, mz) => { const k = Math.floor(mx / XWC) + ',' + Math.floor(mz / XWC); let b = xwGrid.get(k); if (!b) { b = []; xwGrid.set(k, b); } b.push([mx, mz]); };
  /* Indeks spasial segmen zebra cross teremit -> cegah total zebra bersilang membentuk huruf X atau tumpang-tindih di simpang! */
  const xwSegGrid = new Map(), XSC = 24;
  const ptSegDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(ax + dx * u - px, az + dz * u - pz);
  };
  const segsIntersect2D = (ax, az, bx, bz, cx, cz, dx, dz) => {
    const cr = (x1, z1, x2, z2, x3, z3) => (x2 - x1) * (z3 - z1) - (z2 - z1) * (x3 - x1);
    const d1 = cr(cx, cz, dx, dz, ax, az), d2 = cr(cx, cz, dx, dz, bx, bz);
    const d3 = cr(ax, az, bx, bz, cx, cz), d4 = cr(ax, az, bx, bz, dx, dz);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  };
  const segDist2D = (ax, az, bx, bz, cx, cz, dx, dz) => {
    if (segsIntersect2D(ax, az, bx, bz, cx, cz, dx, dz)) return 0;
    return Math.min(
      ptSegDist(ax, az, cx, cz, dx, dz), ptSegDist(bx, bz, cx, cz, dx, dz),
      ptSegDist(cx, cz, ax, az, bx, bz), ptSegDist(dx, dz, ax, az, bx, bz)
    );
  };
  const queryXwSegs = (ax, az, bx, bz, pad = 4) => {
    const out = [], seen = new Set();
    const x0 = Math.floor((Math.min(ax, bx) - pad) / XSC), x1 = Math.floor((Math.max(ax, bx) + pad) / XSC);
    const z0 = Math.floor((Math.min(az, bz) - pad) / XSC), z1 = Math.floor((Math.max(az, bz) + pad) / XSC);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const b = xwSegGrid.get(gx + ',' + gz); if (!b) continue;
      for (let i = 0; i < b.length; i++) if (!seen.has(b[i])) { seen.add(b[i]); out.push(b[i]); }
    }
    return out;
  };
  const nearAnyXwSegPt = (px, pz, lim) => {
    const near = queryXwSegs(px, pz, px, pz, lim + 1);
    for (let i = 0; i < near.length; i++) {
      const s = near[i];
      if (ptSegDist(px, pz, s[0], s[1], s[2], s[3]) < lim) return true;
    }
    return false;
  };
  const registerXwSeg = (ax, az, bx, bz) => {
    const seg = [ax, az, bx, bz];
    const x0 = Math.floor((Math.min(ax, bx) - 2) / XSC), x1 = Math.floor((Math.max(ax, bx) + 2) / XSC);
    const z0 = Math.floor((Math.min(az, bz) - 2) / XSC), z1 = Math.floor((Math.max(az, bz) + 2) / XSC);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const k = gx + ',' + gz; let b = xwSegGrid.get(k); if (!b) { b = []; xwSegGrid.set(k, b); } b.push(seg);
    }
  };
  /* Prioritaskan zebra cross pendekat yang panjang & rapi lebih dulu agar stub pendek simpang tidak memotong zebra utama */
  ctx.sudirmanFrontage = prepareSudirmanFrontage(Qd,ROADS);
  const pacificEdges = ctx.pacificRoadEdges = preparePacificRoadEdges(Qd, ROADS);
  const xwCands = [], cidengCands = [];
  const scbdXw = [];
  const gambirPejambon = ROADS.find(rd=>rd.r.id===GAMBIR_PJ_ID);
  const gambirRoads = gambirPejambon && ROADS.filter(({r,pl})=>DRIVE_ANY(r.c)&&!r.y&&!r.underpass&&
    pl.p.some(([x,z])=>x>374&&x<450&&z>-850&&z< -757));
  const gambirRamp = ctx.gambirPejambon = gambirRoads && gambirPejambonLanding(gambirPejambon,createRoadCorridorIndex(gambirRoads));
  for (const a of crossingLines) {
    const fitGambir = gambirRamp && isGambirPejambonXw(a,Qd) ? gambirRamp : null;
    const rawPts = fitGambir ? [fitGambir.start,fitGambir.end] : pts2(a);
    const arm = thamrin?.arms.get(a) ?? slipi?.arms.get(a)?.crossingArm;
    const plRaw = new PL(rawPts); if (plRaw.L < 2.6 || (!arm && plRaw.L > 42)) continue;
    const m = plRaw.at(plRaw.L * 0.5);
    if (m[1] < SZ0 + 25 || m[1] > SZ1 - 25 || m[0] < SX0 + 25 || m[0] > SX1 - 25) continue;
    /* Suppress stray zebra-cross stripes inside the open Simpang Harmoni junction box */
    if (m[0] > -785 && m[0] < -668 && m[1] > -1822 && m[1] < -1718) continue;
    // Append photo-based infills last so existing crossing order,
    // precedence and paint heights do not change elsewhere in the city.
    if (cidengXw.has(a)) {
      cidengCands.push({ rawPts, plRaw, m, paintY: cidengXw.get(a) });
    } else if (a === ctx.scbdParkCrossing?.line) {
      scbdXw.push({ rawPts, plRaw, m, paintY: ctx.scbdParkCrossing.y0 + 0.018 });
    } else if (loop.added.has(a)) {
      scbdXw.push({ rawPts, plRaw, m, paintY: loop.added.get(a).paintY });
    } else xwCands.push({ rawPts, plRaw, m, arm, slipiArm:slipi?.arms.get(a), ...(fitGambir && {paintY: 0.613}) });
  }
  xwCands.sort((u, v) => v.plRaw.L - u.plRaw.L || u.m[0] - v.m[0] || u.m[1] - v.m[1]);
  xwCands.push(...scbdXw, ...cidengCands);
  let xwIdx = 0;
  for (const { rawPts, plRaw, m, paintY, arm, slipiArm } of xwCands) {
    if (nearXw(m[0], m[1], 5.8)) continue;
    /* Perpanjang ujung yang berhenti di as jalan maks 2.2 m HANYA jika bebas dari zebra lain (nol tabrakan bentuk X!) */
    const extPts = rawPts.map(p => [p[0], p[1]]);
    if (!arm && onDriveAsphalt(extPts[0][0], extPts[0][1]) && !nearAnyXwSegPt(extPts[0][0], extPts[0][1], 4.2)) {
      const [, , tx0, tz0] = plRaw.at(0);
      extPts.unshift([extPts[0][0] - tx0 * 2.2, extPts[0][1] - tz0 * 2.2]);
    }
    const lastIdx = extPts.length - 1;
    if (!arm && onDriveAsphalt(extPts[lastIdx][0], extPts[lastIdx][1]) && !nearAnyXwSegPt(extPts[lastIdx][0], extPts[lastIdx][1], 4.2)) {
      const [, , tx1, tz1] = plRaw.at(plRaw.L);
      extPts.push([extPts[lastIdx][0] + tx1 * 2.2, extPts[lastIdx][1] + tz1 * 2.2]);
    }
    const plExt = new PL(extPts);
    // A 3.6 m bus lane between a kerb and an island can otherwise sample to <2.6 m.
    const corridorArm = !!arm && !slipiArm;
    const stepS = corridorArm ? 0.15 : 0.5, runs = [];
    let curRun = null;
    for (let s = 0; s <= plExt.L + 1e-4; s += stepS) {
      const [px, pz] = plExt.at(Math.min(plExt.L, s));
      if (onDriveAsphalt(px, pz)) {
        if (!curRun) curRun = [s, s];
        else curRun[1] = s;
      } else if (curRun) {
        if (curRun[1] - curRun[0] >= 2.4) runs.push(curRun);
        curRun = null;
      }
    }
    if (curRun && curRun[1] - curRun[0] >= 2.4) runs.push(curRun);
    if (arm && !runs.length) continue;
    const rawRuns = runs.length ? runs.map(([sA, sB]) => [plExt.at(sA).slice(0, 2), plExt.at(sB).slice(0, 2)]) : [[plRaw.p[0], plRaw.p[plRaw.p.length - 1]]];
    const cleanRuns = [];
    let hasMainSpan = false;
    for (const [pA0, pB0] of rawRuns) {
      let ax = pA0[0], az = pA0[1], bx = pB0[0], bz = pB0[1];
      const dx = bx - ax, dz = bz - az, L0 = Math.hypot(dx, dz);
      if (L0 < 2.6) continue;
      const ux = dx / L0, uz = dz / L0;
      const near = queryXwSegs(ax, az, bx, bz, 4.0);
      /* Jika ujung zebra menyentuh sudut zebra tegak lurus lain, mundurkan ujung itu 2.8 m agar bertemu rapi di sudut kanstin tanpa saling silang! */
      let trimA = 0, trimB = 0;
      for (let i = 0; i < near.length; i++) {
        const s = near[i];
        if (ptSegDist(ax, az, s[0], s[1], s[2], s[3]) < 2.6) trimA = Math.max(trimA, 2.8);
        if (ptSegDist(bx, bz, s[0], s[1], s[2], s[3]) < 2.6) trimB = Math.max(trimB, 2.8);
      }
      if (L0 - trimA - trimB < 2.6) continue;
      ax += ux * trimA; az += uz * trimA;
      bx -= ux * trimB; bz -= uz * trimB;
      let blocked = false;
      for (let i = 0; i < near.length; i++) {
        const s = near[i];
        if (segDist2D(ax, az, bx, bz, s[0], s[1], s[2], s[3]) < 2.1) { blocked = true; break; }
      }
      if (blocked) continue;
      /* A short leftover lying on a busway alone (the crossing's car-lane part clipped away) is a stray block of
         zebra on the red lane, not a crossing: drop it. */
      const shortBusSpan = Math.hypot(bx - ax, bz - az) < 8 &&
        ![[ax, az], [bx, bz], [(ax + bx) * 0.5, (az + bz) * 0.5]].some(([qx, qz]) => onDriveAsphalt(qx, qz, true));
      if (shortBusSpan && !corridorArm) continue;
      if (!shortBusSpan) hasMainSpan = true;
      cleanRuns.push([ax, az, bx, bz]);
    }
    // A mapped multi-leg Thamrin pelican keeps its short BRT spans only if a
    // main segment of that SAME crossing survived intersection clipping.
    if (!hasMainSpan) continue;
    addXwPt(m[0], m[1]); xwIdx++;
    const yZeb = paintY ?? (0.620 + ((xwIdx % 17) / 17) * 0.016);
    const carriers = pacificEdges.east?.carriers;
    const fitted = fitPacificCrossing(pacificEdges, rawPts, cleanRuns);
    for (const [ax, az, bx, bz, yRun = yZeb] of fitted ?? cleanRuns) {
      registerXwSeg(ax, az, bx, bz);
      const segPl = new PL([[ax, az], [bx, bz]]);
      Bz.add(Math.floor((ax - SX0) / 1680) + ',' + Math.floor((az - SZ0) / 1680), ribbon(segPl, 3.2, yRun, [3.2, 1, 0], [segPl.L, 0], -1));
    }
    if (ctx.WORLD_ANCHORS) {
      ctx.WORLD_ANCHORS.crosswalks.push({
        // One pedestrian movement, not three independent paths. Reuse only
        // hosts accepted by the fitted crossing and their checked OSM nodes.
        ...(slipiArm || (arm && {crossingArm:arm})),
        ...(fitted && {trafficHits: carriers.map(({r},i)=>({id:r.id, point:rawPts[i+1]}))}),
        kind: 'osm', pl: plRaw, p0: plRaw.p[0], p1: plRaw.p[plRaw.p.length - 1],
        mid: [m[0], m[1]], L: plRaw.L, w: 3.2, y: 0.24, activePeds: 0
      });
    }
  }
  if (ctx.WORLD_ANCHORS && slipi) ctx.WORLD_ANCHORS.crosswalks.push(...slipi.walks);
  if (ctx.WORLD_ANCHORS && loop.parkEast) {
    const {x,z,tx,tz,sourceNode,id} = loop.parkEast;
    const [p0,p1]=[-5.8,5.8].map(u=>[x+tz*u,z-tx*u]);
    const pl=new PL([p0,p1]);
    addXwPt(x,z);
    ctx.WORLD_ANCHORS.crosswalks.push({
      kind:'osm', sourceNode, rdId:id, p0,p1,pl,mid:[x,z],L:pl.L,w:3.2,
      y:0.24, activePeds:0, uncontrolled:true
    });
  }
  if (ctx.WORLD_ANCHORS && ctx.WORLD_ANCHORS._procXw) {
    const xws = ctx.WORLD_ANCHORS.crosswalks;
    for (const pxw of ctx.WORLD_ANCHORS._procXw) {
      const mx = pxw.mid[0], mz = pxw.mid[1];
      if (mx < SX0 + 25 || mx > SX1 - 25 || mz < SZ0 + 25 || mz > SZ1 - 25) continue;
      if (nearXw(mx, mz, 8.5)) continue;
      addXwPt(mx, mz);
      xws.push(pxw);
    }
    delete ctx.WORLD_ANCHORS._procXw;
  }
  Bz.flush(groundMat(10));
  if (Bp.p.length) { const gBp = Bp.build(); attachCpuDropOnUpload(gBp, false); const m = new THREE.Mesh(gBp, buildingMat()); m.castShadow = m.receiveShadow = true; scene.add(m); }
  /* JPO JAKARTA 3 TIPOLOGI ARSITEKTUR NYATA (bukan 1 kotak kaca biru generik!):
     1) 'tol' (JPO Tol Jasa Marga, e.g. JPO GT Tomang): kisi-kisi louver aluminium putih horizontal rapat + kasa anti-lempar gelap + atap datar baja modern;
     2) 'dki' (JPO Revitalisasi DKI Thamrin/Sudirman/Merdeka/Senen/S.Parman): dek kayu conwood hangat + rusuk portal parametrik putih-perunggu + skylight + LED emas malam;
     3) 'std' (JPO Arteri Standar): rangka truss baja galvanis matte + atap polikarbonat netral lembut! */
  if (JPOSEG.length) {
    const G = [], GLED = [], GCAN = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
    const pushTo = (arr, g, col, ang, cx, cy, cz, rx = 0, rz = 0, ly = 0, lz = 0) => {
      g.deleteAttribute('uv'); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(0, ly, lz);
      Q.setFromAxisAngle(Yv, ang); M4.compose(P.set(cx, cy, cz), Q, S1); g.applyMatrix4(M4);
      arr.push(colorize((g.index ? g.toNonIndexed() : g), () => col));
    };
    const box = (w, h, d, ly, lz, col, ang, cx, cy, cz, arr = G, rx = 0, rz = 0) => pushTo(arr, new THREE.BoxGeometry(w, h, d), col, ang, cx, cy, cz, rx, rz, ly, lz);
    const STL = [0.24, 0.27, 0.31], DKSTL = [0.18, 0.20, 0.23], WHT = [0.90, 0.90, 0.89], CRM = [0.93, 0.91, 0.87];
    const GRY = [0.56, 0.58, 0.60], SILV = [0.74, 0.76, 0.78], TEAK = [0.54, 0.37, 0.22], BRZ = [0.74, 0.48, 0.26];
    const CAN_STD = [0.68, 0.75, 0.80], CAN_SMK = [0.24, 0.29, 0.34], CAN_CLR = [0.76, 0.83, 0.86];
    const LED_GOLD = [1.0, 0.84, 0.52], LED_WHT = [0.92, 0.96, 1.0];
    for (const [a, b, ya, yb, w, typ, sarinahEnd] of JPOSEG) {
      if (sarinahEnd !== undefined) {
        if (sarinahEnd) sarinahBridge(a, sarinahEnd, ya, box, GCAN, GLED);
        continue;
      }
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      const ang = Math.atan2(-dz, dx), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, cy = (ya + yb) / 2, W = Math.max(w, 2.8);

      if (typ === 'tol') {
        /* 1) JPO TOL JASA MARGA (horizontal white aluminum louvers + anti-throw smoked screen + sleek flat metal roof) */
        box(l + 0.3, 0.52, W + 0.16, -0.28, 0, STL, ang, cx, cy, cz);
        for (const sd of [-1, 1]) {
          box(l + 0.36, 0.60, 0.16, -0.22, sd * (W / 2 + 0.10), WHT, ang, cx, cy, cz); // fascia beton/ACP putih bawah
          /* 7 bilah kisi-kisi louver aluminium putih horizontal khas JPO Tol Jakarta (persis foto JPO GT Tomang!) */
          for (const ry of [0.28, 0.56, 0.84, 1.12, 1.40, 1.68, 1.96]) {
            box(l + 0.24, 0.08, 0.10, ry, sd * (W / 2 + 0.09), WHT, ang, cx, cy, cz);
          }
          box(l + 0.26, 0.12, 0.12, 2.34, sd * (W / 2 + 0.06), STL, ang, cx, cy, cz); // balok tepi atas louver
          /* kasa anti-lempar / kaca asap tipis di belakang kisi-kisi */
          box(l, 2.05, 0.04, 1.15, sd * (W / 2 + 0.01), CAN_SMK, ang, cx, cy, cz, GCAN);
          /* lis fascia atap datar putih + talang tipis */
          box(l + 0.44, 0.24, 0.16, 2.94, sd * (W / 2 + 0.46), WHT, ang, cx, cy, cz);
        }
        /* atap datar metal standing-seam penuh + plafon putih bersih + lampu neon koridor */
        box(l + 0.44, 0.10, W + 0.96, 2.90, 0, WHT, ang, cx, cy, cz);
        box(l + 0.46, 0.10, W + 1.02, 3.00, 0, GRY, ang, cx, cy, cz);
        box(l + 0.18, 0.06, 0.18, 2.82, 0, LED_WHT, ang, cx, cy, cz, GLED);
        const nRib = Math.max(2, Math.round(l / 3.6));
        for (let i = 0; i <= nRib; i++) {
          const f = i / nRib, rx2 = a[0] + dx * f, rz2 = a[1] + dz * f, ry2 = ya + (yb - ya) * f;
          for (const sd of [-1, 1]) box(0.14, 2.92, 0.14, 1.44, sd * (W / 2 + 0.04), STL, ang, rx2, ry2, rz2);
          box(0.14, 0.14, W + 0.84, 2.86, 0, STL, ang, rx2, ry2, rz2);
        }
      } else if (typ === 'dki') {
        /* 2) JPO REVITALISASI DKI MODERN (dek kayu conwood hangat + rusuk portal parametrik putih-perunggu + skylight + LED emas malam) */
        box(l + 0.3, 0.46, W + 0.14, -0.25, 0, DKSTL, ang, cx, cy, cz);
        box(l + 0.22, 0.08, W - 0.08, 0.02, 0, TEAK, ang, cx, cy, cz); // dek kayu conwood hangat
        for (const sd of [-1, 1]) {
          box(l + 0.34, 0.44, 0.14, -0.18, sd * (W / 2 + 0.10), BRZ, ang, cx, cy, cz); // fascia aksen perunggu/terakota modern
          box(l + 0.22, 0.12, 0.08, 0.10, sd * (W / 2 + 0.02), DKSTL, ang, cx, cy, cz);
          for (const ry of [0.58, 1.08]) box(l + 0.22, 0.05, 0.06, ry, sd * (W / 2 + 0.02), SILV, ang, cx, cy, cz);
          box(l, 1.06, 0.04, 0.62, sd * (W / 2 + 0.02), CAN_CLR, ang, cx, cy, cz, GCAN);
          /* pita LED hangat di sepanjang tepi pegangan */
          box(l + 0.12, 0.04, 0.05, 1.02, sd * (W / 2 - 0.02), LED_GOLD, ang, cx, cy, cz, GLED);
        }
        /* atap skylight kaca/membran datar melayang di tengah portal + tulang punggung LED emas hangat */
        box(l + 0.36, 0.06, W + 0.72, 3.04, 0, CAN_CLR, ang, cx, cy, cz, GCAN);
        box(l + 0.38, 0.10, 0.20, 3.10, 0, DKSTL, ang, cx, cy, cz);
        box(l + 0.20, 0.06, 0.14, 2.98, 0, LED_GOLD, ang, cx, cy, cz, GLED);
        /* rusuk cincin portal parametrik bergaya JPO GBK/Senen tiap 2.5 m */
        const nRib = Math.max(2, Math.round(l / 2.5));
        for (let i = 0; i <= nRib; i++) {
          const f = i / nRib, rx2 = a[0] + dx * f, rz2 = a[1] + dz * f, ry2 = ya + (yb - ya) * f;
          const ribCol = i % 3 === 0 ? BRZ : CRM;
          const flare = 0.16 + 0.08 * Math.sin(f * Math.PI);
          for (const sd of [-1, 1]) {
            box(0.18, 3.12, 0.16, 1.50, sd * (W / 2 + 0.24), ribCol, ang, rx2, ry2, rz2, G, sd * -flare, 0);
            box(0.14, 0.18, W / 2 + 0.52, 3.08, sd * (W / 4 + 0.18), ribCol, ang, rx2, ry2, rz2, G, sd * 0.08, 0);
          }
          box(0.16, 0.14, W + 0.36, -0.34, 0, ribCol, ang, rx2, ry2, rz2);
        }
      } else {
        /* 3) JPO ARTERI STANDAR (rangka Warren truss baja galvanis matte + atap polikarbonat netral lembut) */
        box(l + 0.3, 0.48, W + 0.16, -0.26, 0, GRY, ang, cx, cy, cz);
        for (const sd of [-1, 1]) {
          box(l + 0.35, 0.54, 0.14, -0.22, sd * (W / 2 + 0.10), WHT, ang, cx, cy, cz);
          box(l + 0.2, 0.16, 0.08, 0.12, sd * (W / 2 + 0.02), STL, ang, cx, cy, cz);
          for (const ry of [0.56, 0.90, 1.24]) box(l + 0.2, 0.055, 0.065, ry, sd * (W / 2 + 0.02), SILV, ang, cx, cy, cz);
          box(l, 0.96, 0.04, 0.68, sd * (W / 2 + 0.02), CAN_STD, ang, cx, cy, cz, GCAN);
          box(l + 0.4, 0.07, W / 2 + 0.58, 2.96, sd * (W / 4 + 0.22), CAN_STD, ang, cx, cy, cz, GCAN, sd * 0.16, 0);
          box(l + 0.42, 0.14, 0.12, 2.84, sd * (W / 2 + 0.46), SILV, ang, cx, cy, cz);
        }
        box(l + 0.44, 0.14, 0.18, 3.10, 0, STL, ang, cx, cy, cz);
        box(l + 0.2, 0.07, 0.14, 2.95, 0, LED_GOLD, ang, cx, cy, cz, GLED);
        const nRib = Math.max(2, Math.round(l / 3.2));
        for (let i = 0; i <= nRib; i++) {
          const f = i / nRib, rx2 = a[0] + dx * f, rz2 = a[1] + dz * f, ry2 = ya + (yb - ya) * f;
          for (const sd of [-1, 1]) {
            box(0.14, 2.95, 0.14, 1.46, sd * (W / 2 + 0.06), STL, ang, rx2, ry2, rz2);
            box(0.12, 0.14, W / 2 + 0.54, 2.95, sd * (W / 4 + 0.20), SILV, ang, rx2, ry2, rz2, G, sd * 0.16, 0);
          }
          if (i < nRib) {
            const segL = l / nRib, mx2 = rx2 + dx / nRib * 0.5, mz2 = rz2 + dz / nRib * 0.5, diagL = Math.hypot(segL, 1.48), tilt = Math.atan2(1.48, segL) * (i % 2 ? 1 : -1);
            for (const sd of [-1, 1]) box(diagL, 0.055, 0.055, 2.04, sd * (W / 2 + 0.06), SILV, ang, mx2, ry2, mz2, G, 0, tilt);
          }
        }
      }
    }
    const jpoMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.38 }), 'jpo');
    const gJpo = mergeGeometries(G); attachCpuDropOnUpload(gJpo, false);
    const m = new THREE.Mesh(gJpo, jpoMat); m.castShadow = m.receiveShadow = true; scene.add(m);
    G.forEach(x => x.dispose()); G.length = 0;
    if (GCAN.length) {
      const canMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.14, transparent: true, opacity: 0.56, depthWrite: false, side: THREE.DoubleSide }), 'jpoCan', sh => {
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            vec3 _jN = normalize(normal);
            vec3 _jV = normalize(vViewPosition);
            float _jFr = pow(1.0 - max(dot(abs(_jN), _jV), 0.0), 3.0);
            vec3 _jSky = mix(uSkyHorCol, uSkyZenCol, 0.48) * (1.0 - uNight * 0.72);
            totalEmissiveRadiance += _jSky * _jFr * 0.36;
          }`);
      });
      const gCan = mergeGeometries(GCAN); attachCpuDropOnUpload(gCan, false);
      const mc = new THREE.Mesh(gCan, canMat); mc.castShadow = true; mc.receiveShadow = true; scene.add(mc);
      GCAN.forEach(x => x.dispose()); GCAN.length = 0;
    }
    if (GLED.length) {
      const ledMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.02 }), 'jpoLed', sh => {
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (0.04 + 2.35 * smoothstep(0.05, 0.65, uNight));'); });
      const gLed = mergeGeometries(GLED); attachCpuDropOnUpload(gLed, false);
      scene.add(new THREE.Mesh(gLed, ledMat));
      GLED.forEach(x => x.dispose()); GLED.length = 0;
    }
  }
}

/* ---------- sungai & kanal (Ciliwung, Cideng, Krukut) + dinding turap beton 3D tepi kali ---------- */
{
  const Bwat = new Buckets(), Bbank = new Buckets(), Bturap = [];
  /* indeks jalan & rel kereta perlintasan kali + indeks perairan lain agar turap beton berhenti rapi di jembatan jalan, jembatan rel, & pertigaan sungai (NOL turap memotong jalan/rel/air!)
     Kecualikan JPO pejalan kaki layang (y > 0 & kelas 0) agar jembatan penyeberangan 5.5 m di udara TIDAK melubangi dinding turap kanal di tanah! */
  const RDG = new Map(); for (const rd of ROADS) {
    const clsInfo = ROADCLS[rd.r.c] || [0, 0];
    if (rd.r.y && clsInfo[1] === 0) continue;
    const padR = (rd.r.c === 'service' || rd.r.c === 'unclassified' || rd.r.c === 'residential') ? 0.85 : 2.05;
    const p = rd.pl.p, c = rd.pl.c, hw = (rd.r.w || 5) / 2 + padR;
    for (let i = 0; i < p.length - 1; i++) {
      if (rd.yfn && rd.yfn((c[i] + c[i + 1]) * 0.5) >= 2.4) continue;
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      for (let gx = Math.floor((Math.min(ax, bx) - hw) / 24); gx <= Math.floor((Math.max(ax, bx) + hw) / 24); gx++)
        for (let gz = Math.floor((Math.min(az, bz) - hw) / 24); gz <= Math.floor((Math.max(az, bz) + hw) / 24); gz++) {
          const k = gx + ',' + gz; if (!RDG.has(k)) RDG.set(k, []); RDG.get(k).push([ax, az, bx, bz, hw]); } } }
  for (const rl of REC.l) { if ((rl.y || 0) >= 3.2 || (rl.y || 0) < -0.5 || rl.tn || !rl.p) continue; const p = pts2(rl.p), hw = 3.2;
    for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1];
      for (let gx = Math.floor((Math.min(ax, bx) - hw) / 24); gx <= Math.floor((Math.max(ax, bx) + hw) / 24); gx++)
        for (let gz = Math.floor((Math.min(az, bz) - hw) / 24); gz <= Math.floor((Math.max(az, bz) + hw) / 24); gz++) {
          const k = gx + ',' + gz; if (!RDG.has(k)) RDG.set(k, []); RDG.get(k).push([ax, az, bx, bz, hw]); } } }
  /* Verified underground stormwater culverts (Saluran Bundaran HI & saluran tertutup bawah Simpang Harmoni w1243620241 — covered under road/plaza/park in Apr 2025 satellite & Street View!) */
  const CULVERT_WATER_IDS = new Set(['w330572240', 'w1243620241']);
  const WTG = new Map(); for (const wr of REC.w) { if (CULVERT_WATER_IDS.has(wr.id)) continue; const p = pts2(wr.p), hw = (wr.w || 6) / 2 + 1.6;
    for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1];
      for (let gx = Math.floor((Math.min(ax, bx) - hw) / 24); gx <= Math.floor((Math.max(ax, bx) + hw) / 24); gx++)
        for (let gz = Math.floor((Math.min(az, bz) - hw) / 24); gz <= Math.floor((Math.max(az, bz) + hw) / 24); gz++) {
          const k = gx + ',' + gz; if (!WTG.has(k)) WTG.set(k, []); WTG.get(k).push([ax, az, bx, bz, hw, wr.id]); } } }
  const hitRoadW = (x, z) => { for (const [ax, az, bx, bz, hw] of RDG.get(Math.floor(x / 24) + ',' + Math.floor(z / 24)) || []) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    if (Math.hypot(ax + dx * u - x, az + dz * u - z) < hw) return true; } return false; };
  const hitOtherWater = (x, z, selfId) => { for (const [ax, az, bx, bz, hw, wid] of WTG.get(Math.floor(x / 24) + ',' + Math.floor(z / 24)) || []) {
    if (wid === selfId) continue;
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    if (Math.hypot(ax + dx * u - x, az + dz * u - z) < hw) return true; } return false; };
  /* Indeks spasial poligon badan air 2D (WATERP dari ground.js) agar turap 1D centerline TIDAK pernah menggandakan dinding di dalam sungai/percabangan lebar (r11660747, w692557987, dst.)! */
  const _wpPip = (x, z, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
    }
    return c;
  };
  const _wpList = [];
  for (const rings of (ctx.WATERP || [])) {
    if (!rings || !rings[0] || rings.idSkip) continue;
    const r0 = rings[0];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, a2 = 0;
    for (let i = 0; i < r0.length; i++) {
      const [px, pz] = r0[i], [nx, nz] = r0[(i + 1) % r0.length];
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
      a2 += px * nz - nx * pz;
    }
    const A = Math.abs(a2) * 0.5;
    if (A < 30) continue;
    _wpList.push({ r0, hasCoping: A <= 60000, x0: x0 - 2.6, x1: x1 + 2.6, z0: z0 - 2.6, z1: z1 + 2.6 });
  }
  const hitWaterPoly = (x, z) => {
    for (let i = 0; i < _wpList.length; i++) {
      const wp = _wpList[i];
      if (x < wp.x0 || x > wp.x1 || z < wp.z0 || z > wp.z1) continue;
      if (_wpPip(x, z, wp.r0)) return true;
      if (wp.hasCoping) {
        const p = wp.r0;
        for (let k = 0; k < p.length; k++) {
          const [ax, az] = p[k], [bx, bz] = p[(k + 1) % p.length], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 2.4) return true;
        }
      }
    }
    return false;
  };
  const twP = [], twN = [], twC = [], trP = [], trN = [];
  const addRailBox = (a, b, y0, y1, hw) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.15) return;
    const nx = dz / l * hw, nz = -dx / l * hw;
    const p0 = [a[0] + nx, y0, a[1] + nz], p1 = [b[0] + nx, y0, b[1] + nz], p2 = [b[0] + nx, y1, b[1] + nz], p3 = [a[0] + nx, y1, a[1] + nz];
    const q0 = [a[0] - nx, y0, a[1] - nz], q1 = [b[0] - nx, y0, b[1] - nz], q2 = [b[0] - nx, y1, b[1] - nz], q3 = [a[0] - nx, y1, a[1] - nz];
    const pushF = (A, B, C, D, n) => { for (const k of [A, B, C, A, C, D]) { trP.push(...k); trN.push(...n); } };
    pushF(p0, p1, p2, p3, [dz / l, 0, -dx / l]);
    pushF(q1, q0, q3, q2, [-dz / l, 0, dx / l]);
    pushF(p3, p2, q2, q3, [0, 1, 0]);
  };
  const addQuadW = (a, b, y0, y1, nx, nz, c0, c1) => {
    const q = [[a[0], y0, a[1], c0], [b[0], y0, b[1], c0], [b[0], y1, b[1], c1], [a[0], y1, a[1], c1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { twP.push(q[i][0], q[i][1], q[i][2]); twN.push(nx, 0, nz); twC.push(...q[i][3]); }
  };
  const addTopW = (a0, b0, a1, b1, y, c) => {
    const q = [[a0[0], y, a0[1]], [b0[0], y, b0[1]], [b1[0], y, b1[1]], [a1[0], y, a1[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) { twP.push(q[i][0], q[i][1], q[i][2]); twN.push(0, 1, 0); twC.push(...c); }
  };
  const cWet = [0.16, 0.21, 0.16], cDry = [0.54, 0.53, 0.49], cCap = [0.64, 0.63, 0.59], cApron = [0.10, 0.14, 0.11];
  const addSlopeW = (aTop, bTop, aBot, bBot, yTop, yBot, nx, ny, nz, cTop, cBot) => {
    const q = [[aBot[0], yBot, aBot[1], cBot], [bBot[0], yBot, bBot[1], cBot], [bTop[0], yTop, bTop[1], cTop], [aTop[0], yTop, aTop[1], cTop]];
    for (const i of [0, 1, 2, 0, 2, 3]) { twP.push(q[i][0], q[i][1], q[i][2]); twN.push(nx, ny, nz); twC.push(...q[i][3]); }
  };
  const boomGeos = [];
  const cBoomOrg = [0.90, 0.35, 0.09], cBoomYel = [0.92, 0.78, 0.14];
  /* Helper cakram penutup sambungan/tikungan sungai (aRoad2.y = 0 -> world-space river flow, selalu 4-14mm di bawah pita sungai!) */
  const waterDisk = (cx, cz, rad, y, id, seg = 16) => {
    const pos = [], nrm = [], uvw = [], rd = [], rd2 = [], mt = [], idx = [];
    pos.push(cx, y, cz); nrm.push(0, 1, 0); uvw.push(0, 0.5); rd.push(rad * 2, 1, 0); rd2.push(rad * 2, 0); mt.push(id, 0, -1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, px = cx + Math.cos(a) * rad, pz = cz + Math.sin(a) * rad;
      pos.push(px, y, pz); nrm.push(0, 1, 0); uvw.push(0, 0.5); rd.push(rad * 2, 1, 0); rd2.push(rad * 2, 0); mt.push(id, 0, -1, 0);
      if (i > 0) idx.push(0, i + 1, i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aUvW', new THREE.Float32BufferAttribute(uvw, 2));
    g.setAttribute('aRoad', new THREE.Float32BufferAttribute(rd, 3));
    g.setAttribute('aRoad2', new THREE.Float32BufferAttribute(rd2, 2));
    g.setIndex(idx);
    return g;
  };
  /* Graph-coloring elevasi sungai REC.w: dua pita sungai bertemu/bercabang DIJAMIN beda >= 2.8 mm, selalu di atas waterDisk (0.146..0.153) & Bbank (0.136), dan 6-18 mm di bawah poligon tepi sungai REC.a (0.176..0.194) -> 0% Z-fighting! */
  const _rwItems = [];
  for (const r of REC.w) {
    if (CULVERT_WATER_IDS.has(r.id)) continue;
    const pl = new PL(pts2(r.p)); if (pl.L < 2) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    const hw = (r.w || 6) * 0.5 + 2;
    for (const [px, pz] of pl.p) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    const used = new Set();
    for (let j = 0; j < _rwItems.length; j++) {
      const o = _rwItems[j];
      if (!(x1 + hw < o.x0 || o.x1 < x0 - hw || z1 + hw < o.z0 || o.z1 < z0 - hw)) used.add(o.layer);
    }
    let lv = 0; while (used.has(lv)) lv++;
    _rwItems.push({ r, pl, x0: x0 - hw, x1: x1 + hw, z0: z0 - hw, z1: z1 + hw, layer: lv % 5 });
  }
  const _ter = ctx.terrain;
  const _carved = !!(_ter && _ter.mode !== 'flat');
  const _turapBaseY = _carved ? _ter.constants.TURAP_BASE_Y : 0.10;
  const _turapTopY  = _carved ? _ter.constants.TURAP_TOP_Y  : 0.62;
  const _boomY      = _carved ? _ter.constants.TRASH_BOOM_Y : 0.22;
  /* Profil lebar eksak Kali Grogol (w28931504) terverifikasi Street View & Satelit 2025:
     - Koridor beton Central Park 1 & 2 (Neo Soho) / Soho Capital (z = -1075..-720): ~12.4 m pas diapit S. Parman & Jl. Arah Jl. Tj. Duren!
     - Utara jembatan S. Parman (Blue Box #3, z < -1095) & selatan Central Park (z > -690): melebar mulus C1 ke 18.0 m! */
  const s01W = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const kaliGrogolWidthAtZ = (z) => {
    const inCP = s01W(-1105, -1068, z) * (1 - s01W(-728, -688, z));
    return 18.0 - 5.6 * inCP;
  };
  ctx.kaliGrogolWidthAtZ = kaliGrogolWidthAtZ;
  for (const { r, pl, layer } of _rwItems) { const id = addFeat('w', r, pl.at(pl.L / 2), 2);
    const yRib = _ter ? _ter.getWaterY(0, layer, true) : (0.158 + layer * 0.0028);
    const yDisk = _carved ? (_ter.constants.RIVER_DISK_Y + layer * 0.002) : (0.146 + layer * 0.0018);
    const isKG = r.id === 'w28931504';
    const wfnW = isKG ? (s => kaliGrogolWidthAtZ(pl.at(s)[1])) : null;
    /* aRoad.z = 0 (bioma Sungai/Kanal), aRoad2.y = 1 (ribbon UV aliran hilir) */
    Bwat.add(roadChunkKey(...pl.p[0]), ribbon(pl, r.w, yRib, [r.w, 1, 0], [pl.L, 1], id, null, wfnW));
    if (!_carved) Bbank.add(roadChunkKey(...pl.p[0]), ribbon(pl, r.w + 3.2, 0.136, [r.w + 3.2, 1, 4], [pl.L, 0], -1));
    if (r.w >= 4.5) {
      const ck = roadChunkKey(...pl.p[0]), inSlabW = ([px, pz]) => px > SX0 + 6 && px < SX1 - 6 && pz > SZ0 + 6 && pz < SZ1 - 6;
      const radAt = (pt) => (isKG ? kaliGrogolWidthAtZ(pt[1]) : r.w) * 0.5;
      if (inSlabW(pl.p[0])) Bwat.add(ck, waterDisk(pl.p[0][0], pl.p[0][1], radAt(pl.p[0]), yDisk, id));
      if (inSlabW(pl.p[pl.p.length - 1])) Bwat.add(ck, waterDisk(pl.p[pl.p.length - 1][0], pl.p[pl.p.length - 1][1], radAt(pl.p[pl.p.length - 1]), yDisk, id));
      for (let i = 1; i < pl.p.length - 1; i++) if (inSlabW(pl.p[i])) Bwat.add(ck, waterDisk(pl.p[i][0], pl.p[i][1], radAt(pl.p[i]), yDisk, id, 12));
    }
    if (r.w >= 4.5 && pl.L >= 8) {
      const th = 0.42;
      /* Bangun turap beton PER SEGMEN dengan normal miter ter-clamp (maks 1.25x) -> NOL segitiga putih tajam melompati tikungan kanal! */
      const N = pl.normals().map(([nx, nz]) => {
        const ml = Math.hypot(nx, nz) || 1;
        return ml > 1.25 ? [nx * (1.25 / ml), nz * (1.25 / ml)] : [nx, nz];
      });
      for (let i = 0; i < pl.p.length - 1; i++) {
        const p0 = pl.p[i], p1 = pl.p[i + 1], dx = p1[0] - p0[0], dz = p1[1] - p0[1], segL = Math.hypot(dx, dz);
        if (segL < 1.0) continue;
        const tx = dx / segL, tz = dz / segL;
        const hw0 = (isKG ? kaliGrogolWidthAtZ(p0[1]) : r.w) * 0.5 + 0.18;
        const hw1 = (isKG ? kaliGrogolWidthAtZ(p1[1]) : r.w) * 0.5 + 0.18;
        for (const sd of [-1, 1]) {
          const aIn0 = [p0[0] + N[i][0] * sd * hw0, p0[1] + N[i][1] * sd * hw0];
          const bIn0 = [p1[0] + N[i + 1][0] * sd * hw1, p1[1] + N[i + 1][1] * sd * hw1];
          const aOut0 = [p0[0] + N[i][0] * sd * (hw0 + th), p0[1] + N[i][1] * sd * (hw0 + th)];
          const bOut0 = [p1[0] + N[i + 1][0] * sd * (hw1 + th), p1[1] + N[i + 1][1] * sd * (hw1 + th)];
          const aApr0 = [p0[0] + N[i][0] * sd * (hw0 - 0.78), p0[1] + N[i][1] * sd * (hw0 - 0.78)];
          const bApr0 = [p1[0] + N[i + 1][0] * sd * (hw1 - 0.78), p1[1] + N[i + 1][1] * sd * (hw1 - 0.78)];
          const aBnk0 = [p0[0] + N[i][0] * sd * (hw0 + th + 1.65), p0[1] + N[i][1] * sd * (hw0 + th + 1.65)];
          const bBnk0 = [p1[0] + N[i + 1][0] * sd * (hw1 + th + 1.65), p1[1] + N[i + 1][1] * sd * (hw1 + th + 1.65)];
          /* Buang segmen lipatan dalam (inner miter fold-back) yang bikin paku segitiga tajam! */
          const eDx = bIn0[0] - aIn0[0], eDz = bIn0[1] - aIn0[1], eLen = Math.hypot(eDx, eDz);
          if (eLen < 0.8 || eDx * tx + eDz * tz <= 0.4 * eLen) continue;
          const oDx = bOut0[0] - aOut0[0], oDz = bOut0[1] - aOut0[1];
          const apDx = bApr0[0] - aApr0[0], apDz = bApr0[1] - aApr0[1];
          const bkDx = bBnk0[0] - aBnk0[0], bkDz = bBnk0[1] - aBnk0[1];
          const nSub = Math.max(1, Math.ceil(eLen / 4.5));
          for (let k = 0; k < nSub; k++) {
            const f0 = k / nSub, f1 = (k + 1) / nSub;
            const aIn = [aIn0[0] + eDx * f0, aIn0[1] + eDz * f0], bIn = [aIn0[0] + eDx * f1, aIn0[1] + eDz * f1];
            const mx = (aIn[0] + bIn[0]) * 0.5, mz = (aIn[1] + bIn[1]) * 0.5;
            if (hitRoadW(mx, mz) || hitOtherWater(mx, mz, r.id) || hitOtherWater(aIn[0], aIn[1], r.id) || hitOtherWater(bIn[0], bIn[1], r.id) || hitWaterPoly(mx, mz) || hitWaterPoly(aIn[0], aIn[1]) || hitWaterPoly(bIn[0], bIn[1])) continue;
            const aOut = [aOut0[0] + oDx * f0, aOut0[1] + oDz * f0], bOut = [aOut0[0] + oDx * f1, aOut0[1] + oDz * f1];
            const aApr = [aApr0[0] + apDx * f0, aApr0[1] + apDz * f0], bApr = [aApr0[0] + apDx * f1, aApr0[1] + apDz * f1];
            const aBank = [aBnk0[0] + bkDx * f0, aBnk0[1] + bkDz * f0], bBank = [aBnk0[0] + bkDx * f1, aBnk0[1] + bkDz * f1];
            const bankOk = !hitRoadW((aBank[0] + bBank[0]) * 0.5, (aBank[1] + bBank[1]) * 0.5) && !hitOtherWater((aBank[0] + bBank[0]) * 0.5, (aBank[1] + bBank[1]) * 0.5, r.id) && !hitWaterPoly((aBank[0] + bBank[0]) * 0.5, (aBank[1] + bBank[1]) * 0.5);
            const yOutBot = _carved ? -1.15 : 0.10;
            const yAprTop = _carved ? -0.92 : 0.24;
            const yAprBot = _carved ? -1.72 : -0.05;
            const yBankTop = _carved ? (_turapTopY - 0.08) : 0.54;
            const yBankBot = _carved ? -0.85 : -0.05;
            if (sd > 0) {
              addQuadW(bIn, aIn, _turapBaseY, _turapTopY, -tz, tx, cWet, cDry);
              addQuadW(aOut, bOut, yOutBot, _turapTopY, tz, -tx, cDry, cCap);
              addTopW(aIn, bIn, aOut, bOut, _turapTopY, cCap);
              addSlopeW(bIn, aIn, bApr, aApr, yAprTop, yAprBot, -tz * 0.35, 0.93, tx * 0.35, cWet, cApron);
              if (bankOk) addSlopeW(aOut, bOut, aBank, bBank, yBankTop, yBankBot, tz * 0.33, 0.94, -tx * 0.33, [0.44, 0.46, 0.38], [0.30, 0.40, 0.24]);
            } else {
              addQuadW(aIn, bIn, _turapBaseY, _turapTopY, tz, -tx, cWet, cDry);
              addQuadW(bOut, aOut, yOutBot, _turapTopY, -tz, tx, cDry, cCap);
              addTopW(bIn, aIn, bOut, aOut, _turapTopY, cCap);
              addSlopeW(aIn, bIn, aApr, bApr, yAprTop, yAprBot, tz * 0.35, 0.93, -tx * 0.35, cWet, cApron);
              if (bankOk) addSlopeW(bOut, aOut, bBank, aBank, yBankTop, yBankBot, -tz * 0.33, 0.94, tx * 0.33, [0.44, 0.46, 0.38], [0.30, 0.40, 0.24]);
            }
            /* Pagar pengaman besi galvanis tepi kanal lebar (BKB, Ciliwung, Kali Grogol >= 8m) di atas mahkota turap! */
            // Cideng Siantar is only 7.5 m in the atlas. Its rail belongs on
            // the clipped coping too, not an independent row above the water.
            if (r.w >= 8.0 || r.id === 'w497608690') {
              const aM = [(aIn[0] + aOut[0]) * 0.5, (aIn[1] + aOut[1]) * 0.5], bM = [(bIn[0] + bOut[0]) * 0.5, (bIn[1] + bOut[1]) * 0.5];
              addRailBox(aM, bM, _turapTopY + 0.70, _turapTopY + 0.76, 0.04);
              addRailBox(aM, bM, _turapTopY + 0.32, _turapTopY + 0.37, 0.03);
              const postEnd = [aM[0] + tx * 0.08, aM[1] + tz * 0.08];
              addRailBox(aM, postEnd, _turapTopY, _turapTopY + 0.78, 0.045);
            }
          }
        }
      }
      /* Kubus apung (floating trash-boom barrier Dinas LH DKI) menyilang diagonal rapi di kanal besar (>= 11 m), bebas kolong jembatan */
      if (r.w >= 11.0 && pl.L >= 180) {
        for (let sB = 140; sB < pl.L - 110; sB += 440) {
          const [bx, bz, tx, tz] = pl.at(sB);
          if (hitRoadW(bx, bz) || hitOtherWater(bx, bz, r.id)) continue;
          const span = Math.min(r.w - 1.2, 26), nCube = Math.max(4, Math.floor(span / 1.15));
          const ang = Math.atan2(-tz, tx) + 0.42;
          for (let ci = 0; ci < nCube; ci++) {
            const u = (ci + 0.5) / nCube - 0.5;
            const px = bx + (tz * u * span) + tx * u * span * 0.38;
            const pz = bz + (-tx * u * span) + tz * u * span * 0.38;
            const cg = new THREE.BoxGeometry(0.92, 0.24, 0.56).toNonIndexed();
            cg.deleteAttribute('uv');
            cg.rotateY(ang);
            cg.translate(px, _boomY, pz);
            const bCol = ci % 2 === 0 ? cBoomOrg : cBoomYel;
            colorize(cg, () => bCol);
            boomGeos.push(cg);
          }
        }
      }
    }
  }
  Bwat.flush(waterMat, { keepForPicking: true }).forEach(m => { PICK.push(m); WATER_MESHES.push(m); }); Bbank.flush(groundMat(9, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 3 }));
  /* Jembatan Box-Culvert Beton Simpang Grogol (Kali Grogol w29308293 & Kali Sekretaris w521155514):
     Menutup celah air biru antar-lajur Simpang Grogol & dek penyangga Halte Grogol Reformasi Barat pada y = 0.235 m (di atas air 0.175 m, di bawah aspal 0.488..0.592 m!) */
  {
    const culvGeos = [];
    const cSlab = [0.60, 0.59, 0.56], cWall = [0.52, 0.51, 0.48], cTrim = [0.72, 0.71, 0.67];
    const addCulvBox = (cx, cz, w, h, d, y0, ang, col) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.deleteAttribute('uv');
      if (ang) g.rotateY(ang);
      g.translate(cx, y0 + h * 0.5, cz);
      colorize(g, () => col);
      culvGeos.push(g);
    };
    /* 1) Pelat beton box-culvert penuh di bawah Simpang Grogol (z = -1894..-1826 mengikuti poros Kali Grogol (-4384,-1804)->(-4367.5,-1881.5), lebar 30 m agar semua celah antar-lajur & zebra cross tertutup beton mulus!) */
    addCulvBox(-4372.5, -1860.0, 29.0, 0.08, 68.0, 0.165, -0.21, cSlab);
    /* Kepala gorong-gorong / parapet beton di ujung terbuka utara (z≈-1894) & selatan simpang (z≈-1826), tertanam sampai dasar kanal! */
    const culvFootY = _carved ? -1.55 : 0.14;
    const culvWallH = 0.70 - culvFootY;
    addCulvBox(-4365.4, -1893.6, 23.0, culvWallH, 0.62, culvFootY, -0.21, cWall);
    addCulvBox(-4365.4, -1893.6, 23.2, 0.10, 0.76, 0.68, -0.21, cTrim);
    /* 2) Pelat beton box-culvert penyangga presisi tepat di bawah Halte Grogol Reformasi Sisi Barat (rapih mengikuti tepi peron tanpa menjorok ke kanal!) */
    addCulvBox(-4395.0, -1811.6, 11.2, 0.09, 32.5, 0.165, -0.22, cSlab);
    /* Kepala gorong-gorong sisi barat (mulut Kali Sekretaris di x≈-4402) */
    addCulvBox(-4401.2, -1810.5, 0.65, 0.76 - culvFootY, 22.0, culvFootY, -0.22, cWall);
    addCulvBox(-4401.2, -1810.5, 0.80, 0.10, 22.2, 0.74, -0.22, cTrim);
    /* 3) Kepala gorong-gorong mulut Kanal Ciliwung Gajah Mada / Molenvliet (flush di ujung selatan turap w499233144 (-752.0, -1838.0)) + 2 jembatan penyeberangan kanal! */
    const angMol = 0.224;
    addCulvBox(-752.0, -1838.0, 16.0, 0.74 - culvFootY, 0.72, culvFootY, angMol, cWall);
    addCulvBox(-752.0, -1838.0, 16.4, 0.12, 0.88, 0.72, angMol, cTrim);
    for (const [bx, bz] of [[-765.0, -1895.0], [-778.6, -1955.0]]) {
      addCulvBox(bx, bz, 16.8, 0.34, 4.2, 0.52, angMol, cSlab);
      for (const sd of [-1, 1]) {
        const rx = bx + Math.sin(angMol) * sd * 1.95, rz = bz + Math.cos(angMol) * sd * 1.95;
        addCulvBox(rx, rz, 16.8, 0.72, 0.22, 0.84, angMol, cWall);
        addCulvBox(rx, rz, 17.0, 0.10, 0.30, 1.54, angMol, cTrim);
      }
    }
    const gCulv = mergeGeometries(culvGeos); attachCpuDropOnUpload(gCulv, false);
    const cm = new THREE.Mesh(gCulv, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.03, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1 }), 'grogolCulvert'));
    cm.castShadow = false; cm.receiveShadow = true; scene.add(cm);
    culvGeos.forEach(g => g.dispose());
  }
  if (boomGeos.length) {
    const gBoom = mergeGeometries(boomGeos); attachCpuDropOnUpload(gBoom, false);
    const bm = new THREE.Mesh(gBoom, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.04 }), 'trashBoom'));
    bm.castShadow = true; bm.receiveShadow = true; scene.add(bm);
    boomGeos.forEach(g => g.dispose());
  }
  if (twP.length) {
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(twP, 3));
    tg.setAttribute('normal', new THREE.Float32BufferAttribute(twN, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(twC, 3));
    attachCpuDropOnUpload(tg, false);
    const wlLo = (_carved ? -1.08 : 0.17).toFixed(2);
    const wlHi = (_carved ? -0.45 : 0.44).toFixed(2);
    const turapMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }), 'turap', sh => {
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        /* Garis air basah & lumut tropis pada dinding turap beton tepat di atas permukaan air terukir! */
        float _wlMoss = 1.0 - smoothstep(${wlLo}, ${wlHi}, vWPos.y + vnoise(vWPos.xz * 0.9) * 0.08);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.40, 0.50, 0.36), _wlMoss * 0.76);`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float _wlWet = 1.0 - smoothstep(${wlLo}, ${wlHi}, vWPos.y);
        roughnessFactor = mix(roughnessFactor, 0.22, _wlWet * 0.78);`);
    });
    const tm = new THREE.Mesh(tg, turapMat);
    tm.castShadow = true; tm.receiveShadow = true; scene.add(tm);
    twP.length = twN.length = twC.length = 0;
  }
  if (trP.length) {
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(trP, 3));
    rg.setAttribute('normal', new THREE.Float32BufferAttribute(trN, 3));
    attachCpuDropOnUpload(rg, false);
    const rm = new THREE.Mesh(rg, patch(new THREE.MeshStandardMaterial({ color: 0x3b4249, roughness: 0.46, metalness: 0.58 }), 'turapRail'));
    rm.castShadow = false; rm.receiveShadow = true; scene.add(rm);
    trP.length = trN.length = 0;
  }
}

/* ---------- rel KRL & KAI: viaduk layang Gambir (y=9 m) + koridor permukaan Duri–Tanah Abang–Manggarai & Tanah Abang–Merak ---------- */
loaderSet('Rel & Viaduk KAI/KRL…', 0.32); await tick0();
const RAILPL = [];
{
  /* 1) Jahit 7 celah putus OSM di koridor Tanah Abang (termasuk celah 42.5 m sepur 2 Merak, 2 wesel emplasemen utara Duri–Tanah Abang, & celah 0.5 m slab x=-1185) */
  const qInv = 1 / Qd;
  const railStitches = [
    { id: 'ta_stitch_merak2', n: 'Jalur Kereta Api Tanah Abang–Merak', y: 0, p: [-1834.0 * qInv, 387.0 * qInv, -1834.0 * qInv, 344.5 * qInv] },
    { id: 'ta_stitch_mri',    n: 'Jalur Kereta Api Tanah Abang–Manggarai', y: 0, p: [-1185.0 * qInv, 1919.5 * qInv, -1185.0 * qInv, 1920.0 * qInv] },
    { id: 'ta_stitch_yardN',  n: 'Jalur Kereta Api Duri–Tanah Abang', y: 0, p: [-1882.5 * qInv, -142.0 * qInv, -1884.0 * qInv, -151.0 * qInv] },
    { id: 'ta_stitch_yardW',  n: 'Jalur Kereta Api Duri–Tanah Abang', y: 0, p: [-1886.0 * qInv, -98.5 * qInv, -1882.5 * qInv, -99.0 * qInv] },
    { id: 'ta_stitch_north1', n: 'Jalur Kereta Api Duri–Tanah Abang', y: 0, p: [-1928.0 * qInv, -444.0 * qInv, -1923.0 * qInv, -417.0 * qInv] },
    { id: 'ta_stitch_north2', n: 'Jalur Kereta Api Duri–Tanah Abang', y: 0, p: [-1919.5 * qInv, -406.0 * qInv, -1916.0 * qInv, -376.5 * qInv] },
    { id: 'ta_stitch_depo',   n: 'Sepur Depo Lokomotif Tanah Abang', y: 0, p: [-1908.5 * qInv, 998.5 * qInv, -1923.5 * qInv, 985.5 * qInv] },
  ];
  for (const st of railStitches) REC.l.push(st);

  const gb = new GB(), BbGnd = new Buckets(), BbElev = new Buckets();
  let nextRailSlot = 1;
  const railSlot = pl => {
    const first = nextRailSlot;
    // Guard the last vertex when a track ends exactly on a span boundary.
    nextRailSlot += Math.floor(pl.L / RAIL_SPAN) + 1;
    return first;
  };
  const STEEL_BR = patch(new THREE.MeshStandardMaterial({ color: 0x3b424a, roughness: 0.48, metalness: 0.58 }), 'railSteelBr');
  const BUF_RED = patch(new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.55, metalness: 0.18 }), 'railBufRed');
  const BUF_WHT = patch(new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.65, metalness: 0.1 }), 'railBufWht');
  const steelParts = [], bufRedP = [], bufWhtP = [];
  /* Indeks sungai/kanal (r.w >= 4.5) untuk otomatis membangun jembatan baja pelat + dek menerus di SEMUA perlintasan rel-kali (termasuk koridor Tomang / BKB!) */
  const WRG = new Map();
  for (const wr of REC.w) {
    if ((wr.w || 0) < 4.5 || !wr.p) continue;
    const wp = pts2(wr.p), hw = (wr.w || 6) * 0.5 + 1.2;
    for (let i = 0; i < wp.length - 1; i++) {
      const [ax, az] = wp[i], [bx, bz] = wp[i + 1];
      for (let gx = Math.floor((Math.min(ax, bx) - hw) / 32); gx <= Math.floor((Math.max(ax, bx) + hw) / 32); gx++)
        for (let gz = Math.floor((Math.min(az, bz) - hw) / 32); gz <= Math.floor((Math.max(az, bz) + hw) / 32); gz++) {
          const k = gx + ',' + gz; if (!WRG.has(k)) WRG.set(k, []); WRG.get(k).push([ax, az, bx, bz, hw]);
        }
    }
  }
  const overWaterR = (x, z) => {
    for (const [ax, az, bx, bz, hw] of WRG.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)) || []) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      if (Math.hypot(ax + dx * u - x, az + dz * u - z) < hw) return true;
    }
    return false;
  };
  const PALMERAH_CANAL_BR = new Set(['w498447355', 'w498447357']);
  const MRT_VIADUCT_IDS = new Set(['w898547116', 'w898547118']);
  const MRT_POCKET_IDS = new Set(['w512998830', 'w512998831', 'w512998832', 'w661828343', 'w661828344']);
  const LRT_XOVER_IDS = new Set(['w987145645', 'w987145646', 'w987145647', 'w987145648']);
  const GAMBIR_XOVER_IDS = new Set(['w1218969709', 'w1218969710', 'w1218969711', 'w1218969712']);
  /* Fungsi elevasi dunia C1 terpadu untuk SELURUH koridor LRT Jabodebek (100% sinkron antara viaduk 3D & kereta 6-gerbong!):
     - Baseline 10.5 m (selaras 4 stasiun LRT: Dukuh Atas BSI, Setiabudi, Rasuna Said, Kuningan)
     - Lengkungan halus +12.8 m melampaui Jl. Kuningan Flyover (92, 2414)
     - JEMBATAN LENGKUNG BENTANG PANJANG KUNINGAN (karya Arvila Delitriana): melambung +15.8 m di atas Tol Dalam Kota & Jl. Gatot Subroto (-12, 5890)! */
  const yOfLrt = (x, z) => {
    let ym = 10.5;
    const dKF = Math.hypot(x - 92, z - 2450);
    if (dKF < 205) {
      const t = 1 - THREE.MathUtils.smoothstep(dKF, 35, 205);
      ym = Math.max(ym, 10.5 + 2.3 * (t * t * (3 - 2 * t)));
    }
    const dLS = Math.hypot(x - 35, z - 5890);
    if (dLS < 540) {
      const t = 1 - THREE.MathUtils.smoothstep(dLS, 140, 540);
      ym = Math.max(ym, 10.5 + 5.3 * (t * t * (3 - 2 * t)));
    }
    return ym;
  };
  const LRT_STN_CENTERS = [[-209, 2348], [297, 2838], [525, 4208], [630, 5002]];
  const inLrtStation = (x, z) => LRT_STN_CENTERS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 76);
  /* Builder U-Girder beton precast 3D tertutup penuh (lantai soffit solid + dinding akustik tebal + bibir parapet) untuk SEMUA viaduk layang MRT Jakarta, LRT Jabodebek & KRL! */
  const rcP = [], rcN = [], rcC = [];
  const pushRQ = (a, b, c, d, col) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    for (const q of [a, b, c, a, c, d]) { rcP.push(q[0], q[1], q[2]); rcN.push(nx, ny, nz); rcC.push(col[0], col[1], col[2]); }
  };
  const RC_TOP = [0.78, 0.77, 0.74], RC_WALL = [0.72, 0.71, 0.68], RC_WEB = [0.62, 0.61, 0.58], RC_SOF = [0.47, 0.46, 0.43], RC_IN = [0.58, 0.57, 0.54];
  const elevTracks = trackNeighbours(REC.l.filter(r => (r.y || 0) >= 8.5 && !/LRT\s+Jabodebek|MRT/i.test(r.n || '') && !GAMBIR_XOVER_IDS.has(r.id) && !MRT_VIADUCT_IDS.has(r.id) && !MRT_POCKET_IDS.has(r.id)).map(r => pts2(r.p)));
  const emitRailUGirder = (subPL, yAtS, hwIn = 2.45, depthFn = null, twin = false) => {
    const nv = subPL.normals();
    const rings = [];
    for (let i = 0; i < subPL.p.length; i++) {
      const p = subPL.p[i], n = nv[i], ym = yAtS(subPL.c[i], p);
      const hw = typeof hwIn === 'function' ? hwIn(subPL.c[i], p, n) : hwIn;
      const dBox = depthFn ? depthFn(subPL.c[i], p, ym) : 1.58;
      const yPar = ym + 1.08, yDeck = ym + 0.14, yWeb = ym - 0.25, yBot = Math.max(0.05, ym - dBox);
      /* 10-vertex closed U-girder section, +n side then -n side; a side that meets a twin track ends flat at the shared joint */
      const near = twin ? elevTracks(p[0], p[1], n[0], n[1], 7) : [], joint = sg => { const d = near.map(v => v * sg).filter(v => v > 0).sort((a, b) => a - b)[0]; return d ? d / 2 : 0; };
      const side = sg => { const g = joint(sg), q = g ? [g - 0.02, g, g, g - 0.01] : [hw, hw + 0.34, hw + 0.34, Math.max(1.2, hw - 0.65)], top = g ? yDeck + 0.01 : yPar, at = (w, y) => [p[0] + n[0] * w * sg, y, p[1] + n[1] * w * sg]; return [at(q[0], top), at(q[1], top), at(q[2], yWeb), at(q[3], yBot), at(q[0], yDeck)]; };
      const A = side(1), B = side(-1);
      rings.push([A[0], A[1], A[2], A[3], B[3], B[2], B[1], B[0], B[4], A[4]]);
    }
    const cols = [RC_TOP, RC_WALL, RC_WEB, RC_SOF, RC_WEB, RC_WALL, RC_TOP, RC_IN, RC_SOF, RC_IN];
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1];
      for (let k = 0; k < 10; k++) {
        const kn = (k + 1) % 10;
        pushRQ(a[k], b[k], b[kn], a[kn], cols[k]);
      }
    }
    /* Tutup ujung potongan precast di awal & akhir */
    for (const [idx, flip] of [[0, false], [rings.length - 1, true]]) {
      const q = rings[idx];
      if (!flip) { pushRQ(q[1], q[2], q[5], q[6], RC_WEB); pushRQ(q[2], q[3], q[4], q[5], RC_WEB); }
      else       { pushRQ(q[6], q[5], q[2], q[1], RC_WEB); pushRQ(q[5], q[4], q[3], q[2], RC_WEB); }
    }
  };
  const gambirTracks = [];
  let ri = 0;
  for (const r of REC.l) {
    const pl = new PL(pts2(r.p)); if (pl.L < 0.4) continue;
    if (r.tn) {
      RAILPL.push({ pl, y: r.y || -6, r, isTunnel: true });
      continue;
    }
    /* Jembatan kanal pendek Tanah Abang & Palmerah (y=8..9 tersambung ke rel y=0!) JANGAN melayang -> ubah jadi jembatan baja rendah rata rel! */
    const isLowCanalBr = ((r.y || 0) > 0 && (r.y || 0) < 8.5) || PALMERAH_CANAL_BR.has(r.id);
    if (isLowCanalBr) r.y = 0;
    const isMrtRamp = MRT_VIADUCT_IDS.has(r.id);
    const isMrtPocket = MRT_POCKET_IDS.has(r.id);
    const isLrt = /LRT\s+Jabodebek/i.test(r.n || '');
    const isLrtXover = LRT_XOVER_IDS.has(r.id);
    const isGambirXover = GAMBIR_XOVER_IDS.has(r.id);
    const y = r.y || 0, id = addFeat('l', r, pl.at(pl.L / 2), y + 4);
    const rw = y >= 8.5 ? 4.8 : 3.45;
    if (isMrtRamp) {
      /* Viaduk MRT Jakarta Utara-Selatan: naik mulus dari portal terowongan Sisingamangaraja (z=5534..5730) ke U-girder beton masif +11.5 m menuju ASEAN & Blok M BCA! */
      const sub = subdividePL(pl, 10);
      const yOfZ = z => {
        const t = Math.max(0, Math.min(1, (z - 5534) / 196));
        return 0.25 + (11.5 - 0.25) * (t * t * (3 - 2 * t));
      };
      const yfnMrt = s => yOfZ(sub.at(s)[1]) + 0.30;
      const damageSlot = railSlot(sub);
      BbElev.add(roadChunkKey(...sub.p[0]), ribbon(sub, rw, 11.8, [rw, 1, 0], [sub.L, damageSlot], id, yfnMrt));
      /* Emit SATU viaduk beton monolitik berlebar variabel mengikuti koridor penuh w898547116 (Barat) <-> w898547118 (Timur):
         - z=5610..6450: kembar 10 m mulus menyambung U-trough portal Sisingamangaraja & Stasiun MRT ASEAN
         - z=6480..6980: melebar mulus 10 m -> 30 m -> 10 m menopang penuh 3 jalur Blok M BCA + 4 wesel pocket
           (w512998830/31/32, w661828343/44) -> NOL rel melayang & NOL dinding parapet memotong wesel! */
      if (r.id === 'w898547116') {
        const eastRec = REC.l.find(lr => lr.id === 'w898547118');
        const pW = pts2(r.p);
        const pE = eastRec ? pts2(eastRec.p) : null;
        const xAtZ = (pts, z) => {
          if (!pts || pts.length < 2) return null;
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            if ((a[1] <= z && b[1] >= z) || (a[1] >= z && b[1] <= z)) {
              const t = (z - a[1]) / ((b[1] - a[1]) || 1);
              return a[0] + (b[0] - a[0]) * t;
            }
          }
          return null;
        };
        const elevPts = [], sepByIdx = [];
        for (let z = 5610; z <= 7150; z += 8) {
          const xw = xAtZ(pW, z), xe = pE ? xAtZ(pE, z) : (xw !== null ? xw + 6.0 : null);
          if (xw === null || xe === null) continue;
          elevPts.push([(xw + xe) * 0.5, z]);
          sepByIdx.push(Math.abs(xe - xw));
        }
        const zLast = 7150;
        if (!elevPts.length || elevPts[elevPts.length - 1][1] < zLast - 0.5) {
          const xw = xAtZ(pW, zLast), xe = pE ? xAtZ(pE, zLast) : (xw !== null ? xw + 6.0 : null);
          if (xw !== null && xe !== null) { elevPts.push([(xw + xe) * 0.5, zLast]); sepByIdx.push(Math.abs(xe - xw)); }
        }
        if (elevPts.length >= 2) {
          const midPL = new PL(elevPts);
          emitRailUGirder(midPL, (_s, p) => yOfZ(p[1]), (_s, p, n) => {
            const xw = xAtZ(pW, p[1]), xe = pE ? xAtZ(pE, p[1]) : (xw !== null ? xw + 6.0 : null);
            const sep = (xw !== null && xe !== null) ? Math.abs(xe - xw) : 6.0;
            const perpHalf = sep * 0.5 * Math.max(0.85, Math.abs(n[0])) + 2.40;
            return Math.max(4.65, perpHalf);
          });
          for (let s = 16; s < midPL.L - 8; s += 26) {
            const [mx, mz, tx, tz] = midPL.at(s), ym = yOfZ(mz);
            /* Pilar beton solid di bawah sumbu viaduk (ganda di area wesel lebar >11 m, tunggal di koridor kembar; bebas stasiun & CSW) */
            if (mz >= 5624 && ym >= 4.2 && !(mz > 5995 && mz < 6178) && !(mz > 6620 && mz < 6820) && Math.hypot(mx + 3218.0, mz - 6222.0) > 46) {
              const xw = xAtZ(pW, mz), xe = pE ? xAtZ(pE, mz) : (xw !== null ? xw + 6.0 : null);
              const sep = (xw !== null && xe !== null) ? Math.abs(xe - xw) : 6.0;
              const yaw = Math.atan2(-tz, tx);
              if (sep > 11.0 && xw !== null && xe !== null) {
                PIERS.push([xw, mz, yaw, ym - 1.55, 4.4]);
                PIERS.push([xe, mz, yaw, ym - 1.55, 4.4]);
              } else {
                PIERS.push([mx, mz, yaw, ym - 1.55, Math.max(6.2, sep + 1.8)]);
              }
            }
          }
        }
      }
      RAILPL.push({ pl: sub, y, yfn: yfnMrt, isMrt: true, r, damageSlot });
      continue;
    }
    if (isLrt) {
      /* Koridor Layang LRT Jabodebek (11.8 km): Dukuh Atas BSI -> Setiabudi -> Rasuna Said -> Kuningan -> Jembatan Lengkung Bentang Panjang Kuningan (+15.8 m di atas Tol!) */
      const sub = subdividePL(pl, 10);
      const yfnLrt = s => { const p = sub.at(Math.max(0, Math.min(sub.L, s))); return yOfLrt(p[0], p[1]) + 0.30; };
      const damageSlot = railSlot(sub);
      BbElev.add(roadChunkKey(...sub.p[0]), ribbon(sub, isLrtXover ? 3.2 : rw, 10.8, [rw, 1, 0], [sub.L, damageSlot], id, yfnLrt));
      /* 4 segmen wesel pendek (LRT_XOVER_IDS) menempel rata di dek bersama -> NOL U-girder ganda & NOL pilar melayang menabrak jalur utama! */
      if (!isLrtXover) {
        emitRailUGirder(sub, (_s, p) => yOfLrt(p[0], p[1]), 2.42, (_s, p, ym) => {
          /* Box girder beton lengkung lebih tebal (haunched longspan 1.65..3.05 m) di bentang panjang Kuningan di atas Tol Dalam Kota! */
          const dTol = Math.hypot(p[0] - (-12), p[1] - 5890);
          return ym > 12.2 ? (1.75 + 1.35 * (1 - THREE.MathUtils.smoothstep(dTol, 28, 175))) : 1.58;
        });
        /* Pasang pilar beton hanya di luar stasiun LRT & di luar badan bentang bebas Tol Dalam Kota (-12, 5890) */
        const emitPierOnThisTrack = /w1422433005|w1553689669|w1553689670|w1553689671|w1553689672|w1553689673|w1553689674|w1553689675|w1361642970|w1361642973|w1553689676/.test(r.id);
        if (emitPierOnThisTrack) {
          for (let s = 14; s < sub.L - 10; s += 28) {
            const [x, z, tx, tz] = sub.at(s), ym = yOfLrt(x, z);
            if (inLrtStation(x, z)) continue;
            if (Math.hypot(x - (-12), z - 5890) < 52) continue; /* bentang bebas Jembatan Lengkung Bentang Panjang di atas Tol Dalam Kota! */
            PIERS.push([x, z, Math.atan2(-tz, tx), ym - 1.55, ym > 13.0 ? 7.2 : 5.8]);
          }
        }
      }
      RAILPL.push({ pl: sub, y: 10.5, yfn: yfnLrt, isLrt: true, isXover: isLrtXover, r, damageSlot });
      continue;
    }
    /* Naikkan yRib rel permukaan ke 0.275+ m (di atas permukaan air 0.175 m & bank 0.155 m -> NOL rel tenggelam terputus di perlintasan kanal Tomang!) */
    const elevTwin = y >= 8.5 && (() => { const [x, z, tx, tz] = pl.at(pl.L / 2); return elevTracks(x, z, -tz, tx, 5).length > 0; })();
    const yRib = y >= 8.5 ? (y + (isMrtPocket ? 0.308 : 0.30)) : (isLowCanalBr ? 0.30 : 0.275 + (ri++ % 5) * 0.004);
    const damageSlot = railSlot(pl);
    if (y === 9 && GAMBIR_TRACK_IDS.has(r.id)) gambirTracks.push({ pl, y, r, damageSlot });
    else (y >= 8.5 ? BbElev : BbGnd).add(roadChunkKey(...pl.p[0]), ribbon(pl, (isGambirXover || isMrtPocket) ? 3.2 : elevTwin ? 3.7 : rw, yRib, [rw, 1, 0], [pl.L, damageSlot], id));
    /* MRT Blok M pocket & switch tracks (MRT_POCKET_IDS) sudah ditopang penuh di atas viaduk beton monolitik variabel -> NOL U-girder ganda di tengah stasiun/wesel! */
    if (y >= 8.5 && !isGambirXover && !isMrtPocket) {
      const subElev = subdividePL(pl, 12);
      emitRailUGirder(subElev, () => y, 2.50, null, true);
      for (let s = 12; s < pl.L - 8; s += 24) {
        const [x, z, tx, tz] = pl.at(s);
        /* one pier per band of parallel tracks, owned by its westernmost (or northernmost) track */
        const flip = Math.abs(tz) > 0.05 ? (tz < 0 ? 1 : -1) : (tx < 0 ? 1 : -1), nx = -tz * flip, nz = tx * flip, [lo, hi] = trackBand(elevTracks(x, z, nx, nz, 30));
        if (lo < 0) continue;
        for (const m of hi > 10 ? [hi * 0.2, hi * 0.8] : [hi / 2]) PIERS.push([x + nx * m, z + nz * m, Math.atan2(-tz, tx), y - 1.55, hi > 10 ? hi * 0.5 : 5.6 + hi * 0.55]);
      }
    } else if (isLowCanalBr) {
      /* gelagar pelat baja sisi kiri-kanan jembatan kereta Banjir Kanal Barat / Kali Krukut (rata permukaan rel, nol tebing 8 m!) */
      for (let i = 0; i < pl.p.length - 1; i++) {
        const a = pl.p[i], b = pl.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], sl = Math.hypot(dx, dz); if (sl < 0.5) continue;
        const ang = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = dz / sl, nz = -dx / sl;
        for (const sd of [-2.05, 2.05]) {
          const g = new THREE.BoxGeometry(sl + 0.4, 1.45, 0.34).rotateY(ang).translate(mx + nx * sd, 0.85, mz + nz * sd);
          g.deleteAttribute('uv'); steelParts.push((g.index ? g.toNonIndexed() : g));
        }
        const deck = new THREE.BoxGeometry(sl + 0.4, 0.42, 4.3).rotateY(ang).translate(mx, 0.06, mz);
        deck.deleteAttribute('uv'); steelParts.push((deck.index ? deck.toNonIndexed() : deck));
      }
    } else {
      /* Deteksi otomatis SEMUA perlintasan rel permukaan menyeberangi kanal/sungai (mis. w494047093 & w497608688 di Tomang):
         bangun dek beton-baja + gelagar pelat baja sisi kiri-kanan agar jembatan kereta nyambung mulus persis jalan sebelah! */
      let inSpan = false, s0 = 0;
      const emitRailBridge = (aS, bS) => {
        const sa = Math.max(0, aS - 1.4), sb = Math.min(pl.L, bS + 1.4), sl = sb - sa;
        if (sl < 3.5) return;
        const [x0, z0] = pl.at(sa), [x1, z1] = pl.at(sb);
        const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 3.0) return;
        const ang = Math.atan2(-dz, dx), mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5, nx = dz / L, nz = -dx / L;
        const deck = new THREE.BoxGeometry(L + 0.6, 0.24, 3.85).rotateY(ang).translate(mx, 0.14, mz);
        deck.deleteAttribute('uv'); steelParts.push((deck.index ? deck.toNonIndexed() : deck));
        for (const sd of [-1.98, 1.98]) {
          const gr = new THREE.BoxGeometry(L + 0.8, 0.92, 0.28).rotateY(ang).translate(mx + nx * sd, 0.62, mz + nz * sd);
          gr.deleteAttribute('uv'); steelParts.push((gr.index ? gr.toNonIndexed() : gr));
        }
      };
      for (let s = 0; s <= pl.L; s += 2.0) {
        const [rx, rz] = pl.at(s), ov = overWaterR(rx, rz);
        if (ov && !inSpan) { inSpan = true; s0 = s; }
        else if (!ov && inSpan) { inSpan = false; emitRailBridge(s0, s); }
      }
      if (inSpan) emitRailBridge(s0, pl.L);
    }
    RAILPL.push({ pl, y, r, damageSlot });
  }
  /* Sepur badug (buffer stop merah-putih KAI) di ujung buntu Depo Tanah Abang & overrun barat terminus LRT Dukuh Atas BSI! */
  const BADUG_ENDS = [
    ['w1217668324', 1], ['w1217668325', 1],
    ['w1422433004', 1], ['w1422433005', 0],
  ];
  for (const [bid, end] of BADUG_ENDS) {
    const it = RAILPL.find(x => x.r.id === bid); if (!it) continue;
    const p = it.pl.p, a = end ? p[p.length - 1] : p[0], b = end ? p[p.length - 2] : p[1];
    const dx = a[0] - b[0], dz = a[1] - b[1], dl = Math.hypot(dx, dz) || 1;
    const tx = dx / dl, tz = dz / dl, nx = tz, nz = -tx;
    const ang = Math.atan2(-dz, dx);
    const yB = it.yfn ? it.yfn(end ? it.pl.L : 0) : (it.y || 0);
    /* Engineered hydraulic friction rail buffer stop frame (twin steel A-frame struts + red/white impact beam + stop signal) */
    const bx0 = a[0] - tx * 1.15, bz0 = a[1] - tz * 1.15;
    const gR = new THREE.BoxGeometry(0.55, 1.15, 2.55).rotateY(ang).translate(bx0, yB + 0.58, bz0); gR.deleteAttribute('uv'); bufRedP.push((gR.index ? gR.toNonIndexed() : gR));
    const gW = new THREE.BoxGeometry(0.62, 0.28, 2.60).rotateY(ang).translate(bx0, yB + 0.78, bz0); gW.deleteAttribute('uv'); bufWhtP.push((gW.index ? gW.toNonIndexed() : gW));
    for (const sd of [-0.72, 0.72]) {
      const st = new THREE.BoxGeometry(2.6, 0.24, 0.22).rotateZ(0.42).rotateY(ang).translate(bx0 - tx * 0.85 + nx * sd, yB + 0.52, bz0 - tz * 0.85 + nz * sd);
      st.deleteAttribute('uv'); steelParts.push((st.index ? st.toNonIndexed() : st));
    }
    if (it.isLrt) {
      /* Unified precast end-stop concrete cap & protective steel parapet closing the LRT Jabodebek turnaround tail track cleanly */
      const gCap = new THREE.BoxGeometry(0.95, 1.85, 5.45).rotateY(ang).translate(a[0] + tx * 0.20, yB + 0.35, a[1] + tz * 0.20);
      gCap.deleteAttribute('uv'); steelParts.push((gCap.index ? gCap.toNonIndexed() : gCap));
    }
  }
  /* =========================================================================
     DETEKSI OTOMATIS SELURUH PERLINTASAN SEBIDANG NYATA JAKARTA (JPL KAI)
     Mencatat semua perpotongan jalan permukaan x rel permukaan (di luar jembatan layang Sudirman/Madiun)
     ke WORLD_ANCHORS.railCrossings agar palang pintu KAI & pengereman lalu lintas tersinkron 100%!
     ========================================================================= */
  if (ctx.WORLD_ANCHORS) {
    const jplList = ctx.WORLD_ANCHORS.railCrossings = [];
    const gndRails = RAILPL.filter(rl => (rl.y || 0) < 4 && !rl.isMrt && !rl.isLrt && !rl.isTunnel);
    const gndDrives = ROADS.filter(rd => !rd.r.y && !rd.r.underpass && (ROADCLS[rd.r.c]?.[1] || 0) >= 2 && rd.r.c !== 'service');
    const segCross2 = (a, b, c, d) => {
      const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1];
      const den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) return null;
      const qx = c[0] - a[0], qz = c[1] - a[1];
      const t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
      return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? [a[0] + t * rx, a[1] + t * rz] : null;
    };
    const rawHits = [];
    /* Rail segments in a 96 m grid: a road segment only meets the rails in its own cells instead of every rail segment
       in the city (this brute-force pair loop was the single hottest line of boot). Candidates are replayed in the
       original (rail, segment) order, so the hit list and the clustering below are unchanged. */
    const JG = 96, railGrid = new Map(), railSegId = (li, j) => li * 65536 + j;
    for (let li = 0; li < gndRails.length; li++) {
      const lpts = gndRails[li].pl.p;
      for (let j = 0; j < lpts.length - 1; j++) {
        const c = lpts[j], d = lpts[j + 1];
        const gx1 = Math.floor(Math.max(c[0], d[0]) / JG), gz1 = Math.floor(Math.max(c[1], d[1]) / JG);
        for (let gx = Math.floor(Math.min(c[0], d[0]) / JG); gx <= gx1; gx++) for (let gz = Math.floor(Math.min(c[1], d[1]) / JG); gz <= gz1; gz++) {
          const k = gx * 8192 + gz; let cellSegs = railGrid.get(k);
          if (!cellSegs) railGrid.set(k, cellSegs = []);
          cellSegs.push(railSegId(li, j));
        }
      }
    }
    const cand = [];
    for (let ri2 = 0; ri2 < gndDrives.length; ri2++) {
      const rd = gndDrives[ri2], rpts = rd.pl.p;
      for (let i = 0; i < rpts.length - 1; i++) {
        const a = rpts[i], b = rpts[i + 1];
        const rx0 = Math.min(a[0], b[0]), rx1 = Math.max(a[0], b[0]), rz0 = Math.min(a[1], b[1]), rz1 = Math.max(a[1], b[1]);
        cand.length = 0;
        const gx1 = Math.floor(rx1 / JG), gz1 = Math.floor(rz1 / JG);
        for (let gx = Math.floor(rx0 / JG); gx <= gx1; gx++) for (let gz = Math.floor(rz0 / JG); gz <= gz1; gz++) {
          const cellSegs = railGrid.get(gx * 8192 + gz);
          if (cellSegs) for (let q = 0; q < cellSegs.length; q++) cand.push(cellSegs[q]);
        }
        if (!cand.length) continue;
        if (cand.length > 1) cand.sort((x, y) => x - y);
        for (let q = 0; q < cand.length; q++) {
          if (q > 0 && cand[q] === cand[q - 1]) continue;
          const li = Math.floor(cand[q] / 65536), j = cand[q] - li * 65536, lpts = gndRails[li].pl.p;
          const c = lpts[j], d = lpts[j + 1];
          if (Math.max(c[0], d[0]) < rx0 || Math.min(c[0], d[0]) > rx1 || Math.max(c[1], d[1]) < rz0 || Math.min(c[1], d[1]) > rz1) continue;
          const p = segCross2(a, b, c, d);
          if (p) {
            const rdx = b[0] - a[0], rdz = b[1] - a[1], rlL = Math.hypot(rdx, rdz) || 1;
            const ldx = d[0] - c[0], ldz = d[1] - c[1], llL = Math.hypot(ldx, ldz) || 1;
            rawHits.push({ x: p[0], z: p[1], roadTx: rdx / rlL, roadTz: rdz / rlL, railTx: ldx / llL, railTz: ldz / llL, roadW: rd.r.w || 6, name: rd.r.n || rd.r.id, rdId: rd.r.id });
          }
        }
      }
    }
    /* Klaster per perlintasan sebidang (radius 24 m) -> 1 titik JPL lengkap dengan lebar efektif & arah jalan/rel! */
    for (const h of rawHits) {
      let cl = jplList.find(g => Math.hypot(g.x - h.x, g.z - h.z) < 24);
      if (!cl) {
        cl = {
          id: jplList.length, x: h.x, z: h.z, sx: h.x, sz: h.z, n: 1,
          roadTx: h.roadTx, roadTz: h.roadTz, railTx: h.railTx, railTz: h.railTz,
          roadW: h.roadW, name: h.name, closed: false, warn: 0, armAng: 0
        };
        jplList.push(cl);
      } else {
        cl.sx += h.x; cl.sz += h.z; cl.n++;
        cl.x = cl.sx / cl.n; cl.z = cl.sz / cl.n;
        if (h.roadW > cl.roadW) { cl.roadW = h.roadW; cl.roadTx = h.roadTx; cl.roadTz = h.roadTz; cl.name = h.name; }
      }
    }
  }
  const gambirChunks = new Map();
  for (const p of gambirRailSurfaces(gambirTracks)) {
    const key = roadChunkKey(...p.a);
    if (!gambirChunks.has(key)) gambirChunks.set(key, []);
    gambirChunks.get(key).push(p);
  }
  for (const [key, parts] of gambirChunks) BbElev.add(key, gambirRailGeometry(parts));
  ctx.yOfLrt = yOfLrt;
  /* Rel permukaan datar castShadow = false; dek viaduk KRL layang tetap castShadow = true agar matahari TIDAK tembus viaduk! */
  const railMat = groundMat(4);
  ctx.railCutView = createRailCutView(ctx, RAIL_SPAN, nextRailSlot);
  ctx.railCutView.patch(railMat);
  const railDepth = ctx.railCutView.depth();
  BbGnd.flush(railMat, { cast: false, keepForPicking: true }).forEach(m => PICK.push(m));
  BbElev.flush(railMat, { cast: true, keepForPicking: true }).forEach(m => {
    m.customDepthMaterial = railDepth;
    PICK.push(m);
  });
  if (rcP.length) {
    const rcg = new THREE.BufferGeometry();
    rcg.setAttribute('position', new THREE.Float32BufferAttribute(rcP, 3));
    rcg.setAttribute('normal', new THREE.Float32BufferAttribute(rcN, 3));
    rcg.setAttribute('color', new THREE.Float32BufferAttribute(rcC, 3));
    quantizeMobileGeometry(rcg, { dropMeta: true });
    attachCpuDropOnUpload(rcg, false);
    const rcm = new THREE.Mesh(rcg, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 }), 'railUGirder'));
    rcm.castShadow = rcm.receiveShadow = true; scene.add(rcm);
  }
  if (gb.p.length) { const gGb = gb.build(); attachCpuDropOnUpload(gGb, false); const m = new THREE.Mesh(gGb, buildingMat()); m.castShadow = m.receiveShadow = true; scene.add(m); }
  if (steelParts.length) { const gSt = mergeGeometries(steelParts); attachCpuDropOnUpload(gSt, false); const m = new THREE.Mesh(gSt, STEEL_BR); m.castShadow = m.receiveShadow = true; scene.add(m); steelParts.forEach(x => x.dispose()); steelParts.length = 0; }
  if (bufRedP.length) { const gBr = mergeGeometries(bufRedP); attachCpuDropOnUpload(gBr, false); const m = new THREE.Mesh(gBr, BUF_RED); m.castShadow = true; scene.add(m); bufRedP.forEach(x => x.dispose()); bufRedP.length = 0; }
  if (bufWhtP.length) { const gBw = mergeGeometries(bufWhtP); attachCpuDropOnUpload(gBw, false); const m = new THREE.Mesh(gBw, BUF_WHT); scene.add(m); bufWhtP.forEach(x => x.dispose()); bufWhtP.length = 0; }
  window.__flyoverAudit = {
    mrtUGirderVerts: rcP.length / 3,
    semanggiTurbineWays: ROADS.filter(d => ['w28196854','w551564889','w506871878','w456934777','w525856264','w551564894','w506871877'].includes(d.r.id)).map(d => ({ id: d.r.id, y: d.r.y, peak: +(d.yfn ? d.yfn(d.pl.L * 0.5) : 0).toFixed(2) })),
    kor13Ways: ROADS.filter(d => d.r.c === 'busway' && d.r.bk === 'fly' && d.pl.at(d.pl.L * 0.5)[1] > 5500).map(d => ({ id: d.r.id, y: d.r.y, minY: +(d.yfn ? Math.min(d.yfn(0), d.yfn(d.pl.L * 0.5), d.yfn(d.pl.L)) : 0).toFixed(2) })),
  };
  rcP.length = rcN.length = rcC.length = 0;
}
/* pilar tidak boleh berdiri di badan jalan permukaan, rel, kanal, atau gedung (5-point rotated pile-cap sweep!) */
{ const G = new Map(), GW = new Map(), GB2 = new Map(), C = 25;
  const add = (grid, a, b, hw) => { for (let cx = Math.floor((Math.min(a[0], b[0]) - hw - 3) / C); cx <= Math.floor((Math.max(a[0], b[0]) + hw + 3) / C); cx++) for (let cz = Math.floor((Math.min(a[1], b[1]) - hw - 3) / C); cz <= Math.floor((Math.max(a[1], b[1]) + hw + 3) / C); cz++) { const k = cx + ',' + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([a, b, hw]); } };
  for (const rd of ROADS) if ((!rd.r.y || rd.r.underpass) && (ROADCLS[rd.r.c] || [0, 0])[1] >= 1) { const p = rd.pl.p; for (let i = 0; i < p.length - 1; i++) add(G, p[i], p[i + 1], rd.r.w / 2 + (rd.r.underpass ? 2.4 : 0)); }
  for (const r of REC.l) if (!r.y) { const p = pts2(r.p); for (let i = 0; i < p.length - 1; i++) add(G, p[i], p[i + 1], 3.8); }
  for (const wr of REC.w) if (wr.id !== 'w330572240' && (wr.w || 0) >= 4.0 && wr.p) { const p = pts2(wr.p); for (let i = 0; i < p.length - 1; i++) add(GW, p[i], p[i + 1], (wr.w || 6) * 0.5); }
  for (const br of REC.b) {
    if (!br.r || !br.r[0] || br.t === 'roof' || br.id === 'w500593024' || br.id === 'w500590679') continue;
    const bp = pts2(br.r[0]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < bp.length; k++) { if (bp[k][0] < x0) x0 = bp[k][0]; if (bp[k][0] > x1) x1 = bp[k][0]; if (bp[k][1] < z0) z0 = bp[k][1]; if (bp[k][1] > z1) z1 = bp[k][1]; }
    for (let cx = Math.floor((x0 - 2) / C); cx <= Math.floor((x1 + 2) / C); cx++) for (let cz = Math.floor((z0 - 2) / C); cz <= Math.floor((z1 + 2) / C); cz++) {
      const k = cx + ',' + cz; if (!GB2.has(k)) GB2.set(k, []); GB2.get(k).push([x0, z0, x1, z1]);
    }
  }
  const hitSeg = (grid, x, z, pad) => (grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []).some(([a, b, hw]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < hw + pad; });
  const hitB = (x, z, pad) => (GB2.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []).some(b => x >= b[0] - pad && x <= b[2] + pad && z >= b[1] - pad && z <= b[3] + pad);
  const hit5 = (x, z, a, halfW) => {
    const ca = Math.cos(a), sa = Math.sin(a), ox = -sa, oz = -ca, tx = ca, tz = -sa;
    const pts = [[x, z]];
    for (const sl of [-1, 1]) for (const sw of [-1, 1]) pts.push([x + tx * 1.25 * sl + ox * halfW * sw, z + tz * 1.25 * sl + oz * halfW * sw]);
    return pts.some(([px, pz]) => hitSeg(G, px, pz, 0.95) || hitSeg(GW, px, pz, 1.25) || hitB(px, pz, 0.6));
  };
  const before = PIERS.length;
  for (let i = PIERS.length - 1; i >= 0; i--) {
    const halfW = Math.min(PIERS[i][4] || 3.2, 3.2) * 0.5 + 0.55;
    if (hit5(PIERS[i][0], PIERS[i][1], PIERS[i][2], halfW)) PIERS.splice(i, 1);
  }
  window.__pierAudit = { kept: PIERS.length, finalDropped: before - PIERS.length }; }
/* Lampu jalan (PJU) dilarang keras tumbuh di dalam koridor Portal/Rel MRT Sisingamangaraja atau di atas jalur rel manapun! */
{ const RG = new Map(), C = 28;
  for (const rl of RAILPL) {
    const p = rl.pl.p;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], pad = 4.2;
      for (let cx = Math.floor((Math.min(a[0], b[0]) - pad) / C); cx <= Math.floor((Math.max(a[0], b[0]) + pad) / C); cx++)
        for (let cz = Math.floor((Math.min(a[1], b[1]) - pad) / C); cz <= Math.floor((Math.max(a[1], b[1]) + pad) / C); cz++) {
          const k = cx + ',' + cz; if (!RG.has(k)) RG.set(k, []); RG.get(k).push([a, b]);
        }
    }
  }
  const nearAnyRail = (x, z) => (RG.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []).some(([a, b]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < 5.2;
  });
  const HALTE_LAMP_SKIP = [];
  const pacific = createPacificLampGuard(pts2);
  for (const part of REC.p || []) pacific.register(part);
  for (const hb of REC.b) {
    pacific.register(hb);
    if (!hb.r || !hb.r[0]) continue;
    if (hb.t !== 'transportation' && !/Halte|BRT/i.test(hb.n || '')) continue;
    const hpts = pts2(hb.r[0]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < hpts.length; k++) {
      const hx = hpts[k][0], hz = hpts[k][1];
      if (hx < x0) x0 = hx; if (hx > x1) x1 = hx; if (hz < z0) z0 = hz; if (hz > z1) z1 = hz;
    }
    HALTE_LAMP_SKIP.push([x0 - 2.8, z0 - 2.8, x1 + 2.8, z1 + 2.8]);
  }
  for (const st of (DX.stop?.d || [])) {
    const sx = st[0] * Qd, sz = st[1] * Qd;
    HALTE_LAMP_SKIP.push([sx - 6.2, sz - 6.2, sx + 6.2, sz + 6.2]);
  }
  const inAnyHalteBox = (x, z) => {
    for (let k = 0; k < HALTE_LAMP_SKIP.length; k++) {
      const b = HALTE_LAMP_SKIP[k];
      if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return true;
    }
    return false;
  };
  const majorJns = [];
  for (const j of ROAD_JN.values()) if (j.n >= 3 && j.w >= 7) majorJns.push([j.p[0], j.p[1], j.w * 0.46]);
  ROAD_JN.clear();
  /* 64 m grid of junction discs (each registered in every cell its radius touches) instead of a scan over all of them. */
  const MJ_CELL = 64, mjGrid = new Map();
  for (const j of majorJns) {
    const gx1 = Math.floor((j[0] + j[2]) / MJ_CELL), gz1 = Math.floor((j[1] + j[2]) / MJ_CELL);
    for (let gx = Math.floor((j[0] - j[2]) / MJ_CELL); gx <= gx1; gx++) for (let gz = Math.floor((j[1] - j[2]) / MJ_CELL); gz <= gz1; gz++) {
      const k = gx * 8192 + gz; let arr = mjGrid.get(k);
      if (!arr) mjGrid.set(k, arr = []);
      arr.push(j);
    }
  }
  const inMajorJn = (x, z) => {
    const arr = mjGrid.get(Math.floor(x / MJ_CELL) * 8192 + Math.floor(z / MJ_CELL));
    if (!arr) return false;
    for (let k = 0; k < arr.length; k++) {
      const j = arr[k];
      if (Math.hypot(x - j[0], z - j[1]) < j[2]) return true;
    }
    return false;
  };
  let lDrop = 0, lDedup = 0;
  const LAMP_CELL = 16, lampGrid = new Map();
  const keptLamps = [];
  for (let i = 0; i < LAMPS.length; i++) {
    const L = LAMPS[i], lx = L[0], lz = L[1];
    if (pacific.blocks(L) || ctx.sudirmanFrontage?.reserved(lx,lz,.35) || ctx.thamrinFrontage?.reserved(lx,lz,.35) || ctx.thamrinFrontage?.onPath(lx,lz,.22)) continue;
    const inMrtPortalCorridor = lx >= -3223.4 && lx <= -3209.6 && lz >= 5485 && lz <= 5730;
    const inScbdUpTrench = (lz >= 4659.0 && lz <= 4670.5) && ((lx >= -2154 && lx <= -2065) || (lx >= -1850 && lx <= -1758));
    const inTolMerakUpPortal = Math.hypot(lx - (-3923.0), lz - (-16.0)) < 23.0 || Math.hypot(lx - (-3914.0), lz - (20.0)) < 23.0;
    const inTomangPlaza = lx >= -3558 && lx <= -3440 && lz >= -502 && lz <= -414;
    const inHarmoniPlaza = lx >= -772 && lx <= -700 && lz >= -1815 && lz <= -1736;
    const edHit = window.__elevDeckAt?.(lx, lz, 3.8);
    if (inMrtPortalCorridor || inScbdUpTrench || inTolMerakUpPortal || inTomangPlaza || inHarmoniPlaza || inMajorJn(lx, lz) || nearAnyRail(lx, lz) || inAnyHalteBox(lx, lz) || onGapFill(lx, lz) || (edHit && edHit.deckY < 12.0)) {
      lDrop++;
      continue;
    }
    /* Spatial deduplication (min 7.5 m spacing between ground streetlamps) — kills 3-pole intersection clusters city-wide! */
    const gx = Math.floor(lx / LAMP_CELL), gz = Math.floor(lz / LAMP_CELL);
    let tooClose = false;
    outerDup: for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = lampGrid.get((gx + ox) * 8192 + (gz + oz));
      if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const q = arr[k];
        if ((q[0] - lx) * (q[0] - lx) + (q[1] - lz) * (q[1] - lz) < 56.25) { tooClose = true; break outerDup; }
      }
    }
    if (tooClose) { lDedup++; continue; }
    const lk = gx * 8192 + gz;
    let bucket = lampGrid.get(lk);
    if (!bucket) lampGrid.set(lk, bucket = []);
    bucket.push(L);
    keptLamps.push(L);
  }
  LAMPS.length = 0;
  for (let i = 0; i < keptLamps.length; i++) LAMPS.push(keptLamps[i]);
  window.__lampsRailDropped = lDrop;
  window.__lampsDedupDropped = lDedup;
}

  FLY_GRID.clear();
  if (ctx._bootCleanups) {
    ctx._bootCleanups.push(() => {
      ELEV_GRID.clear();
      ROADS.length = 0;
      window.__elevDeckAt = () => null;
      window.__elevDeckAbove = () => false;
      window.__segHitsElevDeck = () => false;
    });
  }
  if (ROADS.some(({r})=>r.id===APL_JPO && r.bk==='jpo')) ROADS.push(...aplJpoWalks(PL));
  if (ROADS.some(({r})=>r._kotaBambuDeck && r.bk==='jpo')) ROADS.push(...tubunJpoWalks(PL));
  const roadIntel = createRoadCorridorIndex(ROADS);
  Object.assign(ctx, {
    DRIVE_ANY, FLY_DECKS, JPO_CLEAR, JPOSEG, KALI_PARAPETS, LAMPS, PIERS, RAILPL, ROADCLS, ROADS, SCBD_UP_DATA, SIDEWALK, TA_UP_DATA, TOMANG_PARAPETS, TOMANG_UP_BUSWAY_ID, TOMANG_UP_DATA, TOMANG_UP_GORE_ID, nearParallelFly3D, roadIntel
  });
}

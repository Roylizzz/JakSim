import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  ARCH_COMMUTER,
  ARCH_OFFICE,
  ARCH_STUDENT,
  ARCH_SHOPPER,
  ARCH_RESIDENT,
  ARCH_JOGGER,
  ARCH_NIGHTLIFE,
  ARCH_VENDOR,
  ARCH_STAFF,
  LAYER_UNDERPASS,
  LAYER_GROUND,
  LAYER_PLATFORM,
  LAYER_ELEVATED,
  LEG_WALK,
  LEG_CROSSWALK,
  LEG_PORTAL_RAMP,
  LEG_WAIT_TRANSIT,
  LEG_RIDE_TJ,
  LEG_RIDE_RAIL,
  LEG_RIDE_HAIL,
  LEG_POI_ACTIVITY,
  LEG_BOARD_TJ,
  LEG_ALIGHT_TJ,
  LEG_BOARD_RAIL,
  LEG_ALIGHT_RAIL,
  LEG_HAIL_PICKUP,
  LEG_EVAC,
  LEG_SHELTER,
  LEG_NAMES,
  NAV_BLOCK_CRATER,
  NAV_BLOCK_COLLAPSE,
  computeCurvatureSpeedLimit,
  computeCurvatureSpeedLimitInto,
  evaluateJunctionEntry,
  evaluateJunctionEntryInto,
} from '../src/sim/unified-agent-kernel.js';

import {
  DAY_MODE_WORK,
  DAY_MODE_FRIDAY,
  DAY_MODE_CFD,
  WorldContext,
  createWorldContext,
  syncCitySchedBridge,
  bindCitySchedBridge,
} from '../src/sim/world-context.js';

import {
  AFF_HOME,
  AFF_MALL,
  AFF_OFFICE,
  AFF_SCHOOL,
  AFF_MARKET,
  AFF_MOSQUE,
  AFF_PARK,
  AFF_HOSPITAL,
  AFF_CAFE,
  AFF_RUKO,
  AFF_HALTE,
  AFF_STATION,
  MIN_SHELTER_RADIUS_M,
  MAX_SHELTER_RADIUS_M,
  CANONICAL_RAIL_PORTALS,
  CitywideAffordanceRegistry,
  getAgentArchetype,
  bindPersistentCitizenProfile,
  planCitizenNextActivity,
  buildSemanticWalkGraph,
  isDepotStation,
} from '../src/sim/citywide-world-intelligence.js';

import {
  DEFAULT_DESKTOP_CITIZENS,
  DEFAULT_MOBILE_CITIZENS,
  TIER_MACRO,
  TIER_MESO,
  TIER_MICRO,
  HEALTH_ALIVE,
  HEALTH_INJURED,
  HEALTH_INCAPACITATED,
  HEALTH_CASUALTY,
  LOC_INDOOR,
  LOC_WALK,
  LOC_EVAC,
  normalizeEventId,
  normalizeBbox,
  CitizenPopulationLedger,
  createCitizenLedger,
} from '../src/sim/citizen-ledger.js';

import { HAZARD_THRESHOLDS } from '../src/disaster/hazard-field.js';

/* Load real 51.48 km² Jakarta dataset once for empirical scale & geometry verification */
const RAW = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')).toString());
const META = RAW.find(f => f.k === 'meta');
const Qd = META.q || 0.5;
const BLDGS = RAW.filter(f => f.k === 'b');
const ROADS = RAW.filter(f => f.k === 'r');
const PARKS = RAW.filter(f => f.k === 'p');
const STOPS = RAW.find(f => f.k === 'stop')?.d || [];

const decodePts = (arr) => {
  const out = [];
  if (!arr || arr.length < 4) return out;
  for (let i = 0; i < arr.length; i += 2) out.push([arr[i] * Qd, arr[i + 1] * Qd]);
  return out;
};

function makePrng(seed = 4242) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('1. WorldContext: single authoritative urban state, hazard delegate, outages & CITY_SCHED bridge', () => {
  const wCtx = createWorldContext({
    hour: 7.75,
    dayMode: 0,
    rainIntensity: 0.4,
    stormIntensity: 0.1,
    windX: 3.0,
    windZ: -4.0,
    trafficEventStress: 0.5,
    disasterSeverity: 0.0,
  });
  assert.ok(wCtx instanceof WorldContext);
  assert.equal(wCtx.dayMode, DAY_MODE_WORK);
  assert.equal(wCtx.isWeekend, false);
  assert.equal(wCtx.isFriday, false);
  assert.ok(wCtx.morningCommute > 0.85, `morningCommute should peak at 07:45, got ${wCtx.morningCommute}`);
  assert.ok(wCtx.schoolWindow > 0.85, `schoolWindow should be active at 07:45 weekday, got ${wCtx.schoolWindow}`);
  assert.equal(wCtx.windSpeed, 5.0);
  assert.equal(wCtx.disasterSeverity, 0);

  /* Friday & CFD numeric + string mode parity */
  wCtx.update({ hour: 12.15, dayMode: 1, dt: 0.05 });
  assert.equal(wCtx.dayMode, DAY_MODE_FRIDAY);
  assert.equal(wCtx.isFriday, true);
  assert.ok(wCtx.jumatWindow > 0.8, `jumatWindow should peak at Friday 12:15, got ${wCtx.jumatWindow}`);
  assert.equal(wCtx.jumatK, wCtx.jumatWindow);

  wCtx.update({ hour: 7.5, dayMode: 'cfd', dt: 0.05 });
  assert.equal(wCtx.dayMode, DAY_MODE_CFD);
  assert.equal(wCtx.isWeekend, true);
  assert.ok(wCtx.cfdActive > 0.85, `cfdActive should peak Sunday 07:30, got ${wCtx.cfdActive}`);
  assert.equal(wCtx.schoolWindow, 0, 'schoolWindow must be 0 on weekend/CFD');

  /* Outage zones & hazard sampler delegate (zero-GC out parameter) */
  wCtx.setOutageZones([{ id: 'pln_1', x: -500, z: 1200, radius: 300, severity: 1 }]);
  assert.equal(wCtx.isOutageAt(-450, 1250), true);
  assert.equal(wCtx.isOutageAt(500, 1250), false);

  wCtx.setHazardSampler((x, y, z, out) => {
    const d = Math.hypot(x - 100, z - 200);
    if (d < 50) {
      out.waterDepth = 2.8;
      out.severity = 0.9;
      out.blocked = true;
      out.eventId = 99;
    }
    return out;
  });
  const hazOut = {};
  const hHit = wCtx.sampleHazard(110, 0.24, 200, hazOut);
  assert.equal(hHit, hazOut, 'sampleHazard must reuse caller scratch object without allocating');
  assert.equal(hazOut.waterDepth, 2.8);
  assert.equal(hazOut.blocked, true);
  assert.equal(hazOut.eventId, 99);

  /* Frozen snapshot immutability */
  const snap = wCtx.snapshot();
  assert.equal(Object.isFrozen(snap), true);
  assert.equal(snap.hour, wCtx.hour);

  /* Legacy CITY_SCHED bridge: zero clock drift even when legacy HUD calls CITY_SCHED.update() */
  const legacySched = { dayMode: 0, rushAM: 0, rushPM: 0, rush: 0, jamK: 0, jumat: 0, cfd: 0, scrubBurst: 0 };
  bindCitySchedBridge(legacySched, wCtx);
  assert.equal(legacySched.dayMode, 2);
  assert.equal(legacySched.cfd, wCtx.cfdActive);

  legacySched.dayMode = 1;
  legacySched.update(12.25);
  assert.equal(wCtx.dayMode, DAY_MODE_FRIDAY);
  assert.ok(wCtx.hour === 12.25 && legacySched.jumat === wCtx.jumatWindow && legacySched.jumat > 0.8);
  syncCitySchedBridge(legacySched, wCtx);
  assert.equal(legacySched.lastH, 12.25);
});

test('2. CitywideAffordanceRegistry: p.arch fix (all 9 archetypes), bespoke ingestion, zero dense-cell skips, true shelterRadius & destruction occupants', () => {
  const reg = new CitywideAffordanceRegistry(256);

  /* Dense single-cell stress test: 260 homes + 1 mall + 1 school + 1 hospital + 1 bespoke landmark in SAME 256m cell! */
  const denseBuildings = [];
  for (let i = 0; i < 260; i++) {
    const gx = (i % 16) * 12 + 10;
    const gz = Math.floor(i / 16) * 12 + 10;
    denseBuildings.push({
      r: { id: `home_${i}`, h: 6 },
      ring: [[gx, gz], [gx + 8, gz], [gx + 8, gz + 8], [gx, gz + 8]],
      A: 64,
    });
  }
  reg.ingestBuildings(denseBuildings);

  /* Bespoke landmarks (WORLD_B_EXTRA_BLDG / BESPOKE_DET_IDS) inserted AFTER the 260 homes in the same dense cell */
  const bespokeList = [
    { r: { id: 'w_grand_indo', n: 'Grand Indonesia Mall', h: 55, lm: true }, ring: [[210, 210], [240, 210], [240, 240], [210, 240]], A: 1800 },
    { r: { id: 'w_sman_1', n: 'SMAN 1 Jakarta', h: 12, bespoke: true }, ring: [[50, 210], [80, 210], [80, 230], [50, 230]], A: 600 },
    { r: { id: 'w_rs_tarakan', n: 'RSUD Tarakan', h: 32, bespoke: true }, ring: [[110, 210], [145, 210], [145, 235], [110, 235]], A: 900 },
    { r: { id: 'w_pasar_ta', n: 'Pasar Tanah Abang', h: 18, lm: true }, ring: [[160, 210], [195, 210], [195, 235], [160, 235]], A: 1200 },
    { r: { id: 'w_masjid_x', n: 'Masjid Al-Ikhlas', h: 14, lm: true }, ring: [[20, 210], [40, 210], [40, 230], [20, 230]], A: 400 },
    { r: { id: 'w_tower_bca', n: 'Menara BCA Office', h: 180, lm: true }, ring: [[220, 40], [245, 40], [245, 70], [220, 70]], A: 1400 },
    { r: { id: 'w_cafe_kopi', n: 'Kopi Kenangan Cafe', h: 8, lm: true }, ring: [[175, 40], [190, 40], [190, 55], [175, 55]], A: 180 },
  ];
  const bespokeAdded = reg.ingestBespokeBuildings(bespokeList);
  assert.equal(bespokeAdded, 7, 'All bespoke landmarks must be ingested');
  assert.equal(reg.stats.bespokeIndexed, 7);

  /* Add a park and a transit halte + try ingesting Tanah Abang depot (must be excluded!) */
  reg.ingestParks([{ id: 'park_dense', n: 'Taman Menteng', ring: [[10, 240], [50, 240], [50, 280], [10, 280]] }]);
  reg.ingestTransit(
    [{ id: 'halte_hi', kind: 'poly', ring: [[200, 100], [216, 100], [216, 106], [200, 106]], y: 1.15, name: 'Halte Bundaran HI' }],
    [
      { id: 'depo_ta', name: 'Depo Lokomotif Tanah Abang', x: -1800, z: 100, kind: 'depot' },
      { id: 'st_sudirman', name: 'Stasiun Sudirman', x: 240, z: 120, yGround: 0.24, mode: 'krl' },
    ],
    [],
  );
  assert.equal(reg.stats.depotsSkipped, 1, 'Depo Lokomotif Tanah Abang must be skipped by ingestTransit');
  assert.equal(reg.byOsmId.has('depo_ta'), false, 'Depot must never enter affordance registry');

  /* Dense-cell ZERO stride-skip proof: must find the mall & school buried past index 260 in same cell! */
  const foundMall = reg.findNearest(225, 225, 80, AFF_MALL);
  assert.ok(foundMall && foundMall.osmId === 'w_grand_indo', 'Must find bespoke mall inside 260-building dense cell with zero stride skips');
  const foundSchool = reg.findNearest(65, 220, 80, AFF_SCHOOL);
  assert.ok(foundSchool && foundSchool.osmId === 'w_sman_1', 'Must find school inside dense cell');
  const foundHosp = reg.findNearest(128, 220, 80, AFF_HOSPITAL);
  assert.ok(foundHosp && foundHosp.osmId === 'w_rs_tarakan', 'Must find hospital inside dense cell');

  /* True canopy shelterRadius bounds (2.5..8.0 m, NEVER 22 m open-rain freeze!) */
  for (const it of reg.items) {
    if (it.hasShelter) {
      assert.ok(
        it.shelterRadius >= MIN_SHELTER_RADIUS_M && it.shelterRadius <= MAX_SHELTER_RADIUS_M,
        `Shelter ${it.osmId} (${it.kind}) has out-of-bounds shelterRadius=${it.shelterRadius}`,
      );
    } else {
      assert.equal(it.shelterRadius, 0);
    }
  }
  assert.ok(reg.isPointUnderShelter(foundMall.x + 2.0, foundMall.z) !== null, 'Point 2m under mall canopy must be sheltered');
  assert.equal(reg.isPointUnderShelter(foundMall.x + 15.0, foundMall.z), null, 'Point 15m away in open rain must NOT be sheltered');

  /* Runtime `p.arch` (with `archetype: undefined`) binds distinct targets across ALL 9 archetypes! */
  const rng = makePrng(9001);
  const wMorning = createWorldContext({ hour: 7.25, dayMode: 'work' });
  const wLate = createWorldContext({ hour: 1.5, dayMode: 'work' });

  const student = { id: 1, x: 100, z: 100, arch: ARCH_STUDENT }; // NOTE: NO .archetype property!
  const vendor = { id: 2, x: 100, z: 100, arch: ARCH_VENDOR };
  const staff = { id: 3, x: 100, z: 100, arch: ARCH_STAFF };
  const jogger = { id: 4, x: 100, z: 100, arch: ARCH_JOGGER };
  const nightlife = { id: 5, x: 100, z: 100, arch: ARCH_NIGHTLIFE };
  const office = { id: 6, x: 100, z: 100, arch: ARCH_OFFICE };
  assert.equal(getAgentArchetype(student), ARCH_STUDENT);

  for (const a of [student, vendor, staff, jogger, nightlife, office]) {
    bindPersistentCitizenProfile(a, reg, rng);
  }
  assert.equal(reg.items[student.workAffId].kind, AFF_SCHOOL, 'Student with p.arch must bind to AFF_SCHOOL');
  assert.equal(reg.items[vendor.workAffId].kind, AFF_MARKET, 'Vendor with p.arch must bind to AFF_MARKET');
  assert.ok(
    [AFF_HOSPITAL, AFF_STATION, AFF_HALTE].includes(reg.items[staff.workAffId].kind),
    `Staff with p.arch must bind to civic/hospital/transit, got ${reg.items[staff.workAffId].kind}`,
  );
  assert.equal(planCitizenNextActivity(student, reg, wMorning, 0.2).activity, 'school');
  assert.equal(planCitizenNextActivity(jogger, reg, wMorning, 0.2).activity, 'park_jog');
  assert.equal(planCitizenNextActivity(nightlife, reg, wLate, 0.2).activity, 'nightlife');
  assert.equal(planCitizenNextActivity(staff, reg, wLate, 0.2).activity, 'staff_duty');
  assert.equal(planCitizenNextActivity(office, reg, wLate, 0.2).activity, 'home_rest');

  /* Authoritative occupants Set + markBurning / markDestroyed / resetDestruction */
  assert.equal(reg.enterBuilding(101, foundMall.id), true);
  assert.equal(reg.enterBuilding(102, foundMall.id), true);
  assert.equal(foundMall.occupants.size, 2);
  assert.equal(foundMall.occupants.has(101), true);

  const displacedBurn = reg.markBurning('w_grand_indo', true);
  assert.deepEqual(displacedBurn.sort((a, b) => a - b), [101, 102], 'markBurning must return exact displaced occupant IDs');
  assert.equal(foundMall.burning, true);
  assert.equal(foundMall.occupants.size, 0, 'Occupants must be cleared after evacuation');
  assert.equal(reg.enterBuilding(103, foundMall.id), false, 'Cannot enter burning building');
  assert.equal(reg.findNearest(foundMall.x, foundMall.z, 30, AFF_MALL), null, 'Burning mall must be excluded from queries');

  reg.markBurning('w_grand_indo', false);
  assert.equal(reg.enterBuilding(104, foundMall.id), true);
  const displacedDest = reg.markDestroyed('w_grand_indo');
  assert.deepEqual(displacedDest, [104], 'markDestroyed must return displaced occupant IDs');
  assert.equal(foundMall.destroyed, true);
  assert.equal(reg.isPointUnderShelter(foundMall.x, foundMall.z), null, 'Destroyed mall must NOT provide shelter');

  const restored = reg.resetDestruction();
  assert.equal(restored, 1);
  assert.equal(foundMall.destroyed, false);
  assert.equal(foundMall.burning, false);
  assert.ok(reg.isPointUnderShelter(foundMall.x, foundMall.z) !== null, 'Restored mall shelter works again after reset');
});

test('3. buildSemanticWalkGraph: stitches sidewalks/service/JPO midY/poly+OBB haltes/13+ MRT-KRL-LRT (Juanda ramp fixed, depot excluded) + live blockedMask', () => {
  const roadObjs = [];
  for (let i = 0; i < ROADS.length; i++) {
    const r = ROADS[i];
    const pts = decodePts(r.p);
    if (pts.length < 2) continue;
    let L = 0;
    for (let k = 0; k < pts.length - 1; k++) L += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
    roadObjs.push({ r, pl: { p: pts, L }, y0: r.y || 0.24 });
  }

  /* Include multi-flight JPO stair preserving midY, poly+OBB+disc halte decks, crosswalks, and Tanah Abang depot (must be excluded!) */
  const built = buildSemanticWalkGraph({
    sidewalks: [
      { id: 'sw_juanda', pl: { p: [[310, -1842], [316.5, -1842]], L: 6.5 }, y: 0.24 },
      { id: 'sw_hi_west', pl: { p: [[-524, 1026], [-524, 1005], [-524, 960]], L: 66 }, y: 0.24 },
      { id: 'sw_hi_east', pl: { p: [[-481, 955], [-481, 985], [-481, 1015]], L: 60 }, y: 0.24 },
      { id: 'sw_xw_a', pl: { p: [[1000, 1000], [1000, 1025]], L: 25 }, y: 0.24 },
      { id: 'sw_xw_b', pl: { p: [[1016, 1000], [1016, 1025]], L: 25 }, y: 0.24 },
    ],
    roads: roadObjs,
    crosswalks: [
      { id: 'xw_test', p0: [1000, 1012], p1: [1016, 1012] },
    ],
    jpoStairs: [
      /* Real 2-flight switchback JPO stair preserving midY = 2.85 m */
      { gx: 2000, gy: 0.24, gz: 2000, midX: 2005, midY: 2.85, midZ: 2004, tx: 2010, ty: 5.4, tz: 2000, name: 'JPO Switchback', jpoId: 'jpo_sw_1' },
      { gx: 2045, gy: 0.24, gz: 2000, midX: 2040, midY: 2.85, midZ: 2004, tx: 2035, ty: 5.4, tz: 2000, name: 'JPO Switchback E', jpoId: 'jpo_sw_1' },
    ],
    halteDecks: [
      { id: 'halte_obb', kind: 'obb', cx: 1008, cz: 1030, tx: 0, tz: 1, nx: 1, nz: 0, hl: 8, hw: 2, y: 1.15, name: 'Halte OBB' },
      { id: 'halte_poly', kind: 'poly', ring: [[1040, 1020], [1054, 1020], [1054, 1026], [1040, 1026]], access: [1034, 1023], y: 1.4, name: 'Halte Poly' },
      { id: 'halte_sky', kind: 'disc', cx: 1008, cz: 1045, r: 5, y: 6.2, name: 'Skydeck HI' },
    ],
    railStations: [
      { id: 'depo_tanah_abang', name: 'Depo Lokomotif Tanah Abang', x: -1800, z: 20, kind: 'depot' },
    ],
  });

  const { nav, stats, updateGraph, invalidateZone, blockStructure, resetBlocks } = built;

  assert.ok(stats.serviceWays >= 9000, `Must ingest 9,000+ service ways, got ${stats.serviceWays}`);
  assert.ok(stats.footways >= 1500, `Must ingest 1,500+ footways, got ${stats.footways}`);
  assert.ok(stats.jpoDecks >= 150, `Must ingest 150+ JPO decks, got ${stats.jpoDecks}`);
  assert.ok(stats.kampungAlleys >= 2500, `Must ingest 2,500+ kampung alleys, got ${stats.kampungAlleys}`);
  assert.equal(stats.halteRamps, 3, 'Must ingest OBB, poly, AND disc halte decks');
  assert.equal(stats.stationPortals, CANONICAL_RAIL_PORTALS.length, `Must include all ${CANONICAL_RAIL_PORTALS.length} canonical stations`);
  assert.ok(stats.undergroundMrtPortals >= 20, `Must wire all underground MRT street portals, got ${stats.undergroundMrtPortals}`);
  assert.equal(stats.depotsExcluded, 1, 'Depo Lokomotif Tanah Abang must be excluded');
  assert.ok(stats.stitchedLinks > 10000, `Semantic graph must stitch >10k links, got ${stats.stitchedLinks}`);

  /* Verify Stasiun Juanda's 67-degree ramp is FIXED (every stair flight across entire city <= 35 deg!) */
  assert.ok(stats.maxStairSlopeDeg <= 35.0, `Max stair slope must be <= 35 deg (Juanda 67 deg fixed!), got ${stats.maxStairSlopeDeg.toFixed(1)} deg`);
  const juandaGate = nav.findNearestNode(316.6, -1842, LAYER_GROUND, 5, 'station_gate');
  const juandaPlat = nav.findNearestNode(320.8, -1842, LAYER_ELEVATED, 5, 'station_plat');
  assert.ok(juandaGate && juandaPlat, 'Juanda gate and elevated platform nodes must exist');
  const juandaPath = nav.findPath(juandaGate.id, juandaPlat.id, [], 64, { requireComplete: true });
  assert.ok(juandaPath.length >= 3, `Juanda elevated access must include mezzanine switchback landing(s), got ${juandaPath.length} nodes`);
  for (let i = 0; i < juandaPath.length - 1; i++) {
    const a = nav.nodes[juandaPath[i]], b = nav.nodes[juandaPath[i + 1]];
    const slopeDeg = Math.atan(Math.abs(b.y - a.y) / Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z))) * (180 / Math.PI);
    assert.ok(slopeDeg <= 35.0, `Juanda stair segment ${i} slope ${slopeDeg.toFixed(1)} deg exceeds 35 deg!`);
  }

  /* Verify multi-flight JPO stair preserves exact midY = 2.85 m */
  const jpoMid = nav.findNearestNode(2005, 2004, LAYER_PLATFORM, 3, 'jpo_landing');
  assert.ok(jpoMid && Math.abs(jpoMid.y - 2.85) < 1e-4, `Multi-flight JPO stair must preserve midY=2.85, got ${jpoMid?.y}`);

  /* Verify underground MRT Bundaran HI multi-entrance routing (Pintu A ground -> concourse -5.5m -> Pintu D ground) */
  const hiGateA = nav.findNearestNode(-523.60, 1026.07, LAYER_GROUND, 3, 'station_gate');
  const hiGateD = nav.findNearestNode(-481.01, 955.30, LAYER_GROUND, 3, 'station_gate');
  const hiPlat = nav.findNearestNode(-499.0, 912.0, LAYER_UNDERPASS, 5, 'station_plat');
  assert.ok(hiGateA && hiGateD && hiPlat, 'Bundaran HI underground MRT portals & platform must exist');
  const mrtPath = nav.findPath(hiGateA.id, hiPlat.id, [], 64, { requireComplete: true });
  assert.ok(mrtPath.length >= 3, 'Must route from street Pintu A down to MRT platform');
  assert.ok(nav.nodes[mrtPath[mrtPath.length - 1]].y < -10, 'MRT platform must be underground at -11.5m');

  /* Verify crosswalk stitching connects opposite sidewalks (1000 -> 1016) */
  const swA = nav.findNearestNode(1000, 1000, LAYER_GROUND, 4);
  const swB = nav.findNearestNode(1016, 1025, LAYER_GROUND, 4);
  const xwPath = nav.findPath(swA.id, swB.id, [], 64, { requireComplete: true });
  assert.ok(xwPath.length >= 4, 'Sidewalk A must route across stitched crosswalk to Sidewalk B');

  /* Verify live blockedMask & dynamic invalidation API + version bump */
  const vBefore = nav.version;
  const inv = invalidateZone(1008, 1012, 10, NAV_BLOCK_CRATER);
  assert.ok(inv.affected >= 1 && nav.version > vBefore, 'invalidateZone must block crosswalk nodes & increment nav.version');
  const cutPath = nav.findPath(swA.id, swB.id, [], 64, { requireComplete: true });
  assert.equal(cutPath.length, 0, 'Blocking crosswalk crater must sever route between opposite sidewalks');

  resetBlocks();
  const restoredPath = nav.findPath(swA.id, swB.id, [], 64, { requireComplete: true });
  assert.ok(restoredPath.length >= 4, 'resetBlocks must restore crosswalk connectivity');

  /* Verify structure metadata blocking (collapsed JPO) & incremental region updateGraph() */
  const jpoBlk = blockStructure('jpoId', 'jpo_sw_1', NAV_BLOCK_COLLAPSE, true);
  assert.ok(jpoBlk.affected >= 4, 'blockStructure must block all nodes of collapsed JPO');
  const upd = updateGraph({
    sidewalks: [{ id: 'sw_late_west', pl: { p: [[-4200, -900], [-4150, -900]], L: 50 }, y: 0.24 }],
  });
  assert.ok(upd.addedNodes >= 2 && upd.version > jpoBlk.version, 'updateGraph must append late-streamed geometry');

  /* Verify CSR export for Worker handoff */
  const csr = nav.exportCompactBuffers();
  assert.equal(csr.nodeCount, nav.nodes.length);
  assert.equal(csr.edgeHead[csr.nodeCount], csr.edgeCount);
  assert.ok(csr.nodeBlockedMask instanceof Uint16Array);
});

test('4. CitizenPopulationLedger: 24k Desktop / 8k Mobile SoA, zero central hoarding, <0.25ms Macro wheel, tier promote/demote & disaster interrupts', () => {
  /* Build real citywide registry from all 96k+ buildings, parks, stops + canonical rail stations */
  const reg = new CitywideAffordanceRegistry(256);
  const modbLike = [];
  for (let i = 0; i < BLDGS.length; i++) {
    const b = BLDGS[i];
    const r0 = b.r && b.r[0];
    if (!r0 || r0.length < 6) continue;
    modbLike.push({ r: b, ring: decodePts(r0), A: 110, top: b.h || 8 });
  }
  reg.ingestBuildings(modbLike, null);
  reg.ingestParks(PARKS.map(p => ({ id: p.id, n: p.n, ring: decodePts(p.r?.[0]) })).filter(p => p.ring.length >= 3));
  reg.ingestTransit([], CANONICAL_RAIL_PORTALS, STOPS.map(s => [s[0] * Qd, s[1] * Qd, s[2] || 'Halte']));

  const wAM = createWorldContext({ hour: 7.75, dayMode: 'work' });
  const ledger = createCitizenLedger({ capacity: DEFAULT_DESKTOP_CITIZENS, registry: reg, baseSeed: 777123 });
  const seeded = ledger.seedCitywide(reg, wAM, { simT: 0 });
  assert.equal(seeded, 24000, 'Desktop ledger must seed 24,000 persistent citizens');

  /* Mobile memory check */
  const mobileLedger = createCitizenLedger({ mobile: true, capacity: DEFAULT_MOBILE_CITIZENS, registry: reg });
  assert.ok(mobileLedger.getMemoryBytes() < 1.2 * 1024 * 1024, `Mobile 8k ledger RAM must stay < 1.2 MB, got ${(mobileLedger.getMemoryBytes() / 1e6).toFixed(2)} MB`);
  assert.ok(ledger.getMemoryBytes() < 3.4 * 1024 * 1024, `Desktop 24k ledger RAM must stay compact (~2.2-3.2 MB), got ${(ledger.getMemoryBytes() / 1e6).toFixed(2)} MB`);

  /* Regional distribution check across Jakarta (ZERO ghost towns in outer neighborhoods!) */
  const regions = {
    central_monas_thamrin: { minX: -1200, maxX: 800,   minZ: -1800, maxZ: 1800 },
    west_tomang_kemanggisan: { minX: -4800, maxX: -2200, minZ: -2000, maxZ: 2200 },
    south_kuningan_setiabudi: { minX: -600, maxX: 1600, minZ: 2200,  maxZ: 5600 },
    south_senayan_blokm:     { minX: -3800, maxX: -1200, minZ: 2600, maxZ: 7000 },
    east_menteng_senen:      { minX: 600,   maxX: 2800, minZ: -1500, maxZ: 2500 },
  };
  const audit0 = ledger.getAuditStats(regions);
  assert.ok(audit0.cellsPopulated >= 450, `Citizens must span >=450 citywide 256m cells, got ${audit0.cellsPopulated}`);
  for (const [rName, cnt] of Object.entries(audit0.byRegion)) {
    assert.ok(cnt >= 400, `Outer/regional zone "${rName}" must not be a ghost town (expected >=400 citizens, got ${cnt})`);
  }
  for (let a = 0; a < 9; a++) {
    assert.ok(audit0.byArchetype[a] >= 300, `Archetype ${a} must have meaningful representation, got ${audit0.byArchetype[a]}`);
  }

  /* Verify multi-mosque & multi-park bindings citywide (zero Istiqlal/GBK hoarding!) */
  const distinctMosques = new Set();
  const distinctParks = new Set();
  for (let cid = 0; cid < ledger.count; cid++) {
    if (ledger.mosqueAffId[cid] >= 0) distinctMosques.add(ledger.mosqueAffId[cid]);
    if (ledger.parkAffId[cid] >= 0) distinctParks.add(ledger.parkAffId[cid]);
  }
  assert.ok(distinctMosques.size >= 15, `Citizens must bind across >=15 distinct Jakarta mosques, got ${distinctMosques.size}`);
  assert.ok(distinctParks.size >= 20, `Citizens must bind across >=20 distinct Jakarta parks, got ${distinctParks.size}`);

  /* Occupancy conservation invariant at boot */
  assert.equal(audit0.indoorCount, reg.agentInside.size, 'Indoor citizen count must match registry.agentInside 1:1');

  /* Macro progression wheel performance benchmark (< 0.25 ms/frame for 24,000 citizens!) */
  let simT = 0;
  const frames = 240; // 4 simulated seconds at 60 Hz + warm-up
  for (let f = 0; f < 30; f++) {
    simT += 1 / 60;
    ledger.stepMacro(simT, 1 / 60, wAM);
  }
  const t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    simT += 1 / 60;
    ledger.stepMacro(simT, 1 / 60, wAM);
  }
  const avgFrameMs = (performance.now() - t0) / frames;
  assert.ok(avgFrameMs < 0.25, `24k Macro wheel must run < 0.25 ms/frame, measured ${avgFrameMs.toFixed(4)} ms/frame`);
  assert.ok(ledger.stats.macroEventsProcessed > 100, 'Macro wheel must actively advance citizen trips');
  assert.equal(ledger.getAuditStats().indoorCount, reg.agentInside.size, 'Occupancy conservation must hold after Macro stepping');

  /* Determinism proof (two independent runs match identically) */
  const ledgerB = createCitizenLedger({ capacity: 2000, registry: new CitywideAffordanceRegistry(256), baseSeed: 9991 });
  const ledgerC = createCitizenLedger({ capacity: 2000, registry: new CitywideAffordanceRegistry(256), baseSeed: 9991 });
  ledgerB.registry.ingestBuildings(modbLike.slice(0, 4000));
  ledgerC.registry.ingestBuildings(modbLike.slice(0, 4000));
  ledgerB.seedCitywide(ledgerB.registry, wAM, { simT: 0 });
  ledgerC.seedCitywide(ledgerC.registry, wAM, { simT: 0 });
  for (let s = 1; s <= 40; s++) {
    ledgerB.stepMacro(s * 0.5, 0.5, wAM);
    ledgerC.stepMacro(s * 0.5, 0.5, wAM);
  }
  for (let cid = 0; cid < 2000; cid++) {
    assert.equal(ledgerB.posX[cid], ledgerC.posX[cid]);
    assert.equal(ledgerB.posZ[cid], ledgerC.posZ[cid]);
    assert.equal(ledgerB.arch[cid], ledgerC.arch[cid]);
    assert.equal(ledgerB.locMode[cid], ledgerC.locMode[cid]);
  }

  /* Seamless Macro <-> Meso (<650m) <-> Micro (<220m) promotion & demotion without identity loss */
  const promotedMap = new Map();
  const onPromote = (cid, slot) => {
    const snap = ledger.readCitizenInto(cid, {});
    promotedMap.set(cid, { slot, seed: snap.seed, arch: snap.arch, destAffId: snap.destAffId, tripLeg: snap.tripLeg });
  };
  const onDemote = (cid, slot) => {
    const rec = promotedMap.get(cid);
    assert.ok(rec && rec.slot === slot, 'Demoted citizen must release exact allocated slot');
    promotedMap.delete(cid);
  };

  /* Pan camera to outer Kuningan/Rasuna Said [400, 3600] -> must promote lively Micro+Meso citizens! */
  const syncKun = ledger.syncActiveWindow(400, 3600, simT, { onPromote, onDemote });
  assert.ok(syncKun.activeCount >= 80, `Kuningan outer window must promote >=80 active citizens, got ${syncKun.activeCount}`);
  assert.ok(syncKun.microCount >= 10, `Kuningan <220m Micro bubble must have >=10 active walkers, got ${syncKun.microCount}`);
  assert.equal(promotedMap.size, syncKun.activeCount);

  /* Mark one Micro citizen in Kuningan as a disaster CASUALTY -> pan away -> pan back -> MUST stay CASUALTY & NEVER respawn! */
  const victimCid = ledger.activeCitizens[0];
  const victimSeed = ledger.seed[victimCid];
  const victimX = ledger.posX[victimCid];
  const victimZ = ledger.posZ[victimCid];
  assert.equal(ledger.setCitizenHealth(victimCid, HEALTH_CASUALTY, 42), true);
  assert.equal(ledger.setCitizenHealth(victimCid, HEALTH_ALIVE, 43), false, 'CASUALTY citizen MUST NEVER revert to ALIVE!');

  /* Pan camera 4.5 km away to Kemanggisan/Tomang [-3600, -400] */
  const syncTom = ledger.syncActiveWindow(-3600, -400, simT + 1.0, { onPromote, onDemote });
  assert.equal(ledger.tier[victimCid], TIER_MACRO, 'Far-away Kuningan casualty must demote to Macro freeing its render slot');
  assert.equal(ledger.healthState[victimCid], HEALTH_CASUALTY, 'Demoted casualty must preserve HEALTH_CASUALTY');
  assert.ok(syncTom.activeCount >= 80, `Tomang/Kemanggisan window must promote >=80 active citizens, got ${syncTom.activeCount}`);

  /* Pan camera back to Kuningan -> casualty re-promotes at exact fallen coords with exact identity & HEALTH_CASUALTY! */
  ledger.syncActiveWindow(victimX, victimZ, simT + 5.0, { onPromote, onDemote });
  assert.equal(ledger.seed[victimCid], victimSeed);
  assert.equal(ledger.healthState[victimCid], HEALTH_CASUALTY);
  assert.ok(Math.hypot(ledger.posX[victimCid] - victimX, ledger.posZ[victimCid] - victimZ) < 1e-4, 'Casualty must never drift or respawn');

  /* Indoor building collapse interrupt on Macro occupants */
  let occupiedAffId = -1;
  for (const [affId, occSet] of reg.occupants) {
    if (occSet.size >= 3) { occupiedAffId = affId; break; }
  }
  assert.ok(occupiedAffId >= 0, 'Must have an occupied building with >=3 indoor citizens');
  const beforeOcc = reg.occupants.get(occupiedAffId).size;
  const dmgRes = ledger.onBuildingDamaged(occupiedAffId, 4, reg.items[occupiedAffId].x, reg.items[occupiedAffId].z, 77);
  assert.equal(dmgRes.totalDisplaced, beforeOcc, 'Collapse must displace 100% of indoor occupants');
  assert.equal(reg.items[occupiedAffId].occupants.size, 0, 'Collapsed building must have 0 remaining indoor occupants');
  assert.equal(reg.items[occupiedAffId].destroyed, true);

  /* Disaster-agnostic synthetic Flood sweep on offscreen Macro citizens */
  const wFlood = createWorldContext({ hour: 14.0, dayMode: 'work', disasterSeverity: 0.85 });
  wFlood.setHazardSampler((x, y, z, out) => {
    const d = Math.hypot(x - 100, z - 200);
    if (d < 120) {
      out.waterDepth = 3.0; // lethal deep flash flood
      out.severity = 0.95;
      out.blocked = true;
      out.eventId = 88;
    } else if (d < 350) {
      out.waterDepth = 1.1; // injurious flood -> evacuate
      out.severity = 0.65;
      out.eventId = 88;
    }
    return out;
  });
  const floodRes = ledger.applyHazardSweep(100, 200, 350, wFlood, 88, simT + 6.0);
  assert.ok(floodRes.inspected > 0 && floodRes.affected > 0, `Flood sweep must interrupt offscreen Macro citizens, got ${JSON.stringify(floodRes)}`);
  assert.ok(floodRes.casualties > 0 || floodRes.evacuated > 0, 'Flood field must produce casualties/evacuations with zero flood-specific code');

  /* Incremental late-streamed future expansion region (`onRegionLoaded`) */
  const expLedger = createCitizenLedger({ capacity: 300, registry: new CitywideAffordanceRegistry(256), baseSeed: 555 });
  expLedger.registry.ingestBuildings(modbLike.slice(0, 300));
  expLedger.seedCitywide(expLedger.registry, wAM, { count: 200, simT: 0 });
  const lateRes = expLedger.onRegionLoaded(
    { minX: 4000, maxX: 4600, minZ: -3600, maxZ: -3000 },
    [
      { r: { id: 'exp_home_1', h: 7 }, ring: [[4200, -3300], [4215, -3300], [4215, -3285], [4200, -3285]], A: 225 },
      { r: { id: 'exp_mall_1', n: 'Mall Kelapa Gading Future', h: 35, lm: true }, ring: [[4300, -3300], [4360, -3300], [4360, -3250], [4300, -3250]], A: 3000 },
      { r: { id: 'exp_masjid_1', n: 'Masjid Agung Utara', h: 16, lm: true }, ring: [[4250, -3200], [4275, -3200], [4275, -3175], [4250, -3175]], A: 625 },
    ],
    { wCtx: wAM, simT: 10 },
  );
  assert.ok(lateRes.spawnedCount > 0, `onRegionLoaded must spawn citizens in newly expanded region, got ${JSON.stringify(lateRes)}`);
  assert.equal(expLedger.registry.byOsmId.has('exp_mall_1'), true);
});

test('5. unified-agent-kernel zero-GC scratch variants, LEG_* exports & strict determinism/hygiene check', () => {
  /* computeCurvatureSpeedLimitInto equivalence */
  const cvRef = computeCurvatureSpeedLimit(1, 0, 0, 1, 12.0, 2.8, 20.0);
  const cvScratch = { kappa: -1, vMax: -1 };
  const retCv = computeCurvatureSpeedLimitInto(cvScratch, 1, 0, 0, 1, 12.0, 2.8, 20.0);
  assert.equal(retCv, cvScratch);
  assert.equal(cvScratch.kappa, cvRef.kappa);
  assert.equal(cvScratch.vMax, cvRef.vMax);

  const cvStraight = computeCurvatureSpeedLimitInto(cvScratch, 1, 0, 1, 0, 12.0, 2.8, 22.0);
  assert.equal(cvStraight.kappa, 0);
  assert.equal(cvStraight.vMax, 22.0);

  /* evaluateJunctionEntryInto equivalence (both object-opts AND zero-GC positional args!) */
  const optsBlocked = { downstreamFreeM: 4.0, vehLenM: 4.8, minStandGapM: 1.8 };
  const refBlocked = evaluateJunctionEntry(optsBlocked);
  const jScratch = {};
  assert.equal(evaluateJunctionEntryInto(jScratch, optsBlocked), jScratch);
  assert.deepEqual(jScratch, refBlocked);
  evaluateJunctionEntryInto(jScratch, 4.0, 4.8, 1.8);
  assert.deepEqual(jScratch, refBlocked);

  const optsTtc = {
    downstreamFreeM: 35, vehLenM: 4.8, minStandGapM: 1.8,
    conflictGapM: 12, conflictClosingSpeed: 10, conflictPhysicalBlocked: false,
    myPriority: 1, otherPriority: 2, myUid: 5, otherUid: 2, minTtcSec: 2.2, isHeavy: false,
  };
  const refTtc = evaluateJunctionEntry(optsTtc);
  evaluateJunctionEntryInto(jScratch, 35, 4.8, 1.8, 12, 10, false, 1, 2, 5, 2, 2.2, false);
  assert.deepEqual(jScratch, refTtc);
  assert.equal(jScratch.allowed, false);
  assert.equal(jScratch.reason, 'unsafe_gap_ttc');

  /* LEG_* constants exported cleanly */
  const legValues = [
    LEG_WALK, LEG_CROSSWALK, LEG_PORTAL_RAMP, LEG_WAIT_TRANSIT,
    LEG_RIDE_TJ, LEG_RIDE_RAIL, LEG_RIDE_HAIL, LEG_POI_ACTIVITY,
    LEG_BOARD_TJ, LEG_ALIGHT_TJ, LEG_BOARD_RAIL, LEG_ALIGHT_RAIL,
    LEG_HAIL_PICKUP, LEG_EVAC, LEG_SHELTER,
  ];
  assert.equal(new Set(legValues).size, legValues.length, 'All LEG_* constants must be distinct');
  assert.equal(LEG_NAMES.length, legValues.length);

  /* Static hygiene across ALL owned files: zero Math.random(), zero new THREE.*, zero patch() keys */
  const ownedFiles = [
    'src/sim/world-context.js',
    'src/sim/citywide-world-intelligence.js',
    'src/sim/citizen-ledger.js',
    'src/sim/unified-agent-kernel.js',
  ];
  for (const f of ownedFiles) {
    const src = fs.readFileSync(f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
    assert.equal(/\bMath\.random\s*\(/.test(src), false, `${f} must NEVER call Math.random()`);
    assert.equal(/\bnew\s+THREE\./.test(src), false, `${f} must NEVER allocate new THREE.*`);
    assert.equal(/\bpatch\s*\(/.test(src), false, `${f} must NEVER register new shader patch() keys`);
  }
});

test('6. Cross-module hazard-field.js parity: normalized blast/thermal/water units, string eventId dedup, {x0,x1,z0,z1} bbox & zero-rebind WorldContext', () => {
  /* 1) Cached hazardField binding (zero per-frame .bind() closure allocation!) */
  const wCtx = createWorldContext({ hour: 15.0, dayMode: 'work' });
  const fakeField = {
    sampleHazard(x, y, z, out) {
      out.overpressure = 0.15;
      out.severity = 0.4;
      out.eventId = 'impact:3';
      return out;
    },
  };
  wCtx.update({ hour: 15.0, hazardField: fakeField });
  const firstBoundFn = wCtx._hazardSampler;
  wCtx.update({ hour: 15.01, hazardField: fakeField });
  assert.equal(wCtx._hazardSampler, firstBoundFn, 'WorldContext must reuse bound hazardField sampler across frames with zero .bind() GC');

  /* 2) String eventId hashing into distinct non-zero 1..65535 tokens */
  const tImp3 = normalizeEventId('impact:3');
  const tQuake = normalizeEventId('quake:303');
  const tFlood = normalizeEventId('flood-ciliwung');
  assert.ok(tImp3 >= 1 && tImp3 <= 65535);
  assert.ok(tQuake >= 1 && tQuake <= 65535);
  assert.ok(tFlood >= 1 && tFlood <= 65535);
  assert.notEqual(tImp3, tQuake);
  assert.notEqual(tImp3, tFlood);
  assert.equal(normalizeEventId('impact:3'), tImp3, 'String eventId hash must be deterministic');
  assert.equal(normalizeEventId(null), 0);

  /* 3) { x0, x1, z0, z1 } bbox support (disaster-agents replayLateRegion & world-streamer shape!) */
  const bShort = normalizeBbox({ x0: -2500, x1: -1800, z0: 3200, z1: 4000 });
  assert.deepEqual(bShort, { minX: -2500, maxX: -1800, minZ: 3200, maxZ: 4000 });

  /* 4) Normalized hazard-field.js thresholds (overpressure knock=0.10 / casualty=0.42, thermal=0.18..0.85, water=0.60..1.75) */
  const reg = new CitywideAffordanceRegistry(256);
  const bldgs = [];
  for (let i = 0; i < 6; i++) {
    const bx = i * 40;
    bldgs.push({ r: { id: `hz_b_${i}`, h: 8 }, ring: [[bx, 0], [bx + 10, 0], [bx + 10, 10], [bx, 10]], A: 100 });
  }
  reg.ingestBuildings(bldgs);
  const led = createCitizenLedger({ capacity: 64, registry: reg, baseSeed: 42 });
  led.seedCitywide(reg, wCtx, { count: 6, simT: 0 });
  for (let i = 0; i < 6; i++) {
    if (led.insideAffId[i] >= 0) led.exitBuilding(i);
    led.posX[i] = i * 40;
    led.posZ[i] = 0;
    led.originX[i] = i * 40;
    led.originZ[i] = 0;
    led.destX[i] = i * 40;
    led.destZ[i] = 0;
    led.tripStartT[i] = 0;
    led.tripEndT[i] = 0;
    led.locMode[i] = LOC_WALK;
    led._updateCitizenCell(i, i * 40, 0);
  }

  /* Normalized meteor/nuclear blast field matching HAZARD_THRESHOLDS exact units */
  wCtx.setHazardSampler((x, _y, _z, out) => {
    if (x < 20) {
      out.overpressure = HAZARD_THRESHOLDS.overpressureCasualty + 0.06; // 0.48 -> CASUALTY
      out.severity = 0.95;
      out.eventId = 'impact:3';
    } else if (x < 60) {
      out.overpressure = 0.28; // -> INCAPACITATED
      out.severity = 0.65;
      out.eventId = 'impact:3';
    } else if (x < 100) {
      out.overpressure = HAZARD_THRESHOLDS.overpressureKnock + 0.02; // 0.12 -> INJURED + EVAC
      out.severity = 0.40;
      out.eventId = 'impact:3';
    } else if (x < 140) {
      out.thermalFlux = 0.90; // normalized thermal lethal -> CASUALTY
      out.severity = 0.95;
      out.eventId = 'impact:3';
    } else if (x < 180) {
      out.thermalFlux = HAZARD_THRESHOLDS.thermalDanger + 0.05; // 0.23 -> INJURED + EVAC
      out.severity = 0.45;
      out.eventId = 'impact:3';
    } else {
      out.waterDepth = HAZARD_THRESHOLDS.waterCasualty + 0.10; // 1.85m -> CASUALTY
      out.severity = 0.92;
      out.eventId = 'flood-ciliwung';
    }
    return out;
  });

  const sw1 = led.applyHazardSweep(100, 0, 260, wCtx, 'impact:3', 1.0);
  assert.equal(led.healthState[0], HEALTH_CASUALTY, 'Normalized overpressure 0.48 must kill Macro citizen');
  assert.equal(led.healthState[1], HEALTH_INCAPACITATED, 'Normalized overpressure 0.28 must incapacitate Macro citizen');
  assert.equal(led.healthState[2], HEALTH_INJURED, 'Normalized overpressure 0.12 must injure Macro citizen');
  assert.equal(led.locMode[2], LOC_EVAC, 'Injured Macro citizen must evacuate');
  assert.equal(led.healthState[3], HEALTH_CASUALTY, 'Normalized thermalFlux 0.90 must kill Macro citizen');
  assert.equal(led.healthState[4], HEALTH_INJURED, 'Normalized thermalFlux 0.23 must injure Macro citizen');
  assert.equal(led.healthState[5], HEALTH_CASUALTY, 'Water depth 1.85m (>1.75) must kill Macro citizen');
  assert.equal(led.lastDisasterId[2], tImp3, 'String eventId "impact:3" must store non-zero hashed token');
  assert.equal(led.lastDisasterId[5], tFlood, 'String eventId "flood-ciliwung" must store distinct hashed token');
  assert.ok(sw1.casualties === 3 && sw1.incapacitated === 1 && sw1.injured === 2);

  /* Same string eventId "impact:3" must dedup (zero duplicate knock on injured citizen 2), while new "quake:303" CAN affect! */
  const swDup = led.applyHazardSweep(100, 0, 260, wCtx, 'impact:3', 1.5);
  assert.equal(swDup.injured, 0, 'Duplicate string eventId "impact:3" must NOT re-injure citizen 2');

  /* Verify onRegionLoaded works with { x0, x1, z0, z1 } bbox shape */
  const lateShort = led.onRegionLoaded(
    { x0: 5000, x1: 5400, z0: 5000, z1: 5400 },
    [{ r: { id: 'short_bbox_mall', n: 'Plaza Selatan', h: 28, lm: true }, ring: [[5100, 5100], [5140, 5100], [5140, 5140], [5100, 5140]], A: 1600 }],
    { wCtx, simT: 2.0 },
  );
  assert.ok(lateShort.spawnedCount > 0 && lateShort.bbox.minX === 5000 && lateShort.bbox.maxX === 5400);
});

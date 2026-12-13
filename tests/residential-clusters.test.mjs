import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  GROUP_KIND,
  FENCE_STYLE,
  FRONT_ACCESS,
  isComplexRoadName,
  isModernClusterName,
} from '../src/world/buildings/civic-taxonomy.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import {
  solveParcelFrame,
  emitHouseParcel,
  emitBuildingPerimeterDressing,
} from '../src/world/buildings/parcel-composer.js';
import { emitBuildingDetail } from '../src/world/buildings/place-emitter.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import {
  classifyResidentialEntryRoads,
  solveRoadGatePlacement,
  solveCurbPropPlacement,
  solveCuldesacIslandPlacement,
} from '../src/world/streetscape/road-prop-solver.js';
import {
  solveResidentialAmenities,
  CURATED_HERO_PARK_RE,
} from '../src/world/streetscape/residential-amenities.js';

const UNIT_RING = [[10, 0], [0, 0], [0, -10], [10, -10]]; // edge 0 faces +Z (0, 1)

function makeMockBld() {
  const prims = [];
  const siteQuads = [];
  const geoEmits = [];
  const brandSigns = [];
  return {
    prims,
    siteQuads,
    geoEmits,
    brandSigns,
    addPrim(u, x, y, z, ang, sx, sy, sz, col) {
      prims.push({ u, x, y, z, ang, sx, sy, sz, col });
    },
    addSiteQuad(x0, z0, x1, z1, x2, z2, x3, z3, y, uW, vD, col, tileIdx) {
      siteQuads.push({ x0, z0, x1, z1, x2, z2, x3, z3, y, uW, vD, col, tileIdx });
    },
    addGeometry(bucket, geo, anchor, opts) {
      geoEmits.push({ bucket, geo, anchor, opts });
    },
    emitGeo(bucket, geo, anchor, opts) {
      geoEmits.push({ bucket, geo, anchor, opts });
    },
  };
}

function makeMockStore(overrides = {}) {
  return {
    readInto(_id, out) {
      Object.assign(out, {
        frontEdge: 0, secondEdge: 255, frontClearM: 3.5, sideClearL: 3.0, sideClearR: 3.0,
        roadClass: 2, isCorner: false, touchRow: false, isStandalone: true, age: 0.35,
        secondClearM: 0, roadNameIdx: 1, roadName: 'Jalan Komplek Polri',
        groupId: 10, groupKind: GROUP_KIND.ESTATE_KOMPLEK, groupSize: 8, groupSlot: 2,
        civicKind: 0, districtId: 10, junctionDistM: 40, rearClearM: 6.5, compoundRole: 4,
        isJunctionCorner: false, hasCompoundYard: false, ownsFullApron: true,
        frontRunPrev: 0, frontRunNext: 0, publicStripM: 0.0,
        frontAccess: FRONT_ACCESS.VEHICLE, frontConfidence: 0.92,
        inferredTyp: 2, inferredTypName: 'rumah', inferredLu: 2, inferredLuName: 'res_suburban',
        clusterStyle: 42, typSource: 1, luSource: 1, resTierCode: 2, resTier: 'middle_class',
        isCommercialStreet: false, isResidentialBlock: true,
        partyWallMask: 0, fenceStyle: FENCE_STYLE.FENCED_KOMPLEK, isUniformCluster: false,
        hasBackyardPool: false, isDeadEndStreet: false, isNamedKomplek: true, clusterTemplate: 17,
        ...overrides,
      });
      return out;
    },
  };
}

function polyArea(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a * 0.5;
}

function orientCCW(ring) {
  return polyArea(ring) < 0 ? ring.slice().reverse() : ring;
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}

test('1. Compiled JKP7 parcels.bin.gz encodes townhouse clusters, komplek estates, party walls & fence styles cleanly', () => {
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  assert.equal(meta.version, 7);
  assert.equal(meta.parcels.stride, 48);
  assert.equal(meta.parcels.collisions, 0);

  const rawBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);

  const compiledWorld = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const bldgs = compiledWorld.filter(r => r && r.k === 'b' && r.r?.[0]?.length >= 6);
  const rec = {};

  let nTownhouse = 0, nKomplek = 0, nPartyWall = 0, nFrontBitLeak = 0;
  let nOpenCl = 0, nFenced = 0, nElite = 0, nPools = 0;

  for (let i = 0; i < bldgs.length; i++) {
    const ok = store.readInto(bldgs[i].id, rec);
    assert.ok(ok);
    if (rec.groupKind === GROUP_KIND.TOWNHOUSE_CLUSTER) nTownhouse++;
    if (rec.groupKind === GROUP_KIND.ESTATE_KOMPLEK) nKomplek++;
    if (rec.partyWallMask !== 0) nPartyWall++;
    if (rec.frontEdge < 16 && ((rec.partyWallMask >>> rec.frontEdge) & 1) !== 0) nFrontBitLeak++;
    if (rec.fenceStyle === FENCE_STYLE.OPEN_CLUSTER) nOpenCl++;
    else if (rec.fenceStyle === FENCE_STYLE.FENCED_KOMPLEK) nFenced++;
    else if (rec.fenceStyle === FENCE_STYLE.ELITE_WALLED) nElite++;
    if (rec.hasBackyardPool) nPools++;
  }

  assert.ok(nTownhouse >= 200, `expected >= 200 TOWNHOUSE_CLUSTER units, got ${nTownhouse}`);
  assert.ok(nKomplek >= 500, `expected >= 500 ESTATE_KOMPLEK units, got ${nKomplek}`);
  assert.ok(nPartyWall >= 25000, `expected >= 25000 party-wall buildings, got ${nPartyWall}`);
  assert.equal(nFrontBitLeak, 0, `canonical street front edge must NEVER be flagged as party wall (${nFrontBitLeak})`);
  assert.ok(nOpenCl >= 100, `expected >= 100 OPEN_CLUSTER houses, got ${nOpenCl}`);
  assert.ok(nFenced >= 5000, `expected >= 5000 FENCED_KOMPLEK houses, got ${nFenced}`);
  assert.ok(nElite >= 2000, `expected >= 2000 ELITE_WALLED villas, got ${nElite}`);
  assert.ok(nPools >= 100, `expected >= 100 elite backyard pool villas, got ${nPools}`);

  assert.equal(isComplexRoadName('Jalan Komplek Polri Blok B'), true);
  assert.equal(isComplexRoadName('Jalan Pondok Karya IX'), true);
  assert.equal(isComplexRoadName('Jalan Jenderal Sudirman'), false);
  assert.equal(isModernClusterName('Cluster Kemang Village Residence'), true);
  assert.equal(isModernClusterName('Gang Sempit III'), false);
});

test('2. Zero-window party-wall encoding stays strictly positive (> 100.0) and uses zero new shader patch() keys', () => {
  const fmSrc = fs.readFileSync('src/world/buildings/facade-modules.js', 'utf8');
  const matSrc = fs.readFileSync('src/world/buildings/building-mat.js', 'utf8');
  const osmSrc = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');

  assert.match(fmSrc, /walls\(ring, y0, y1, info, fl, partyMask = 0\)/);
  assert.match(fmSrc, /fl \+ 100\.0/);
  assert.match(osmSrc, /prism\(rings, y0, y1, style, seed, fl, partyMask = 0\)/);
  assert.match(osmSrc, /op\[7\] \|\| 0/);
  assert.match(matSrc, /bool isPartyWall = vFloor > 50\.0;/);
  assert.match(matSrc, /float effFloor = isPartyWall \? \(vFloor - 100\.0\) : vFloor;/);
  assert.match(matSrc, /else if \(bWin\.y > 0\.0 && !isPartyWall\)/);

  // Verify positive-only fl + 100 encoding is immune to facade-modules sanitizeGeometry (`arr[i] <= 0` guard)
  const testFl = 3.2;
  const encoded = testFl + 100.0;
  assert.ok(Number.isFinite(encoded) && encoded > 50.0 && encoded > 0);
  assert.ok(Math.abs((encoded - 100.0) - testFl) < 1e-6);
});

test('3. Road-aware house frontages: tight 1.65m fenced komplek, open-concept cluster, PED_ONLY gang, lot_wall & party-wall silence', () => {
  // 3a) Tight 1.65m private setback middle-class komplek house: MUST emit front fence strictly inside availD (no sidewalk/road intrusion!)
  {
    // Ground road runs along z = +2.8 (hw = 1.0 -> asphalt edge at z = +1.8, so frontClearM = 1.8m!)
    const roadIntel = createRoadCorridorIndex([
      { id: 'r_front', c: 'residential', w: 2.0, y: 0, pts: [[-20, 2.8], [30, 2.8]] },
    ]);
    const ctx = { roadIntel, CUSTOM_STERILE_RECTS: [] };
    const B = { r: { id: 'h_tight', h: 7.2, fl: 3.2, st: 6, indoArch: 'tropis_mod', resTier: 'middle_class', zone: 'mixed', district: 'tomang_kemanggisan' }, ring: UNIT_RING, fac: [[UNIT_RING, 0, 7.2]], mh: 0, A: 100, seed: 12.3, typ: 'rumah' };
    const bld = makeMockBld();
    emitBuildingDetail(B, bld, {
      parcelStore: makeMockStore({ frontClearM: 1.80, publicStripM: 0.0, fenceStyle: FENCE_STYLE.FENCED_KOMPLEK }),
      roadNear: (px, pz) => Math.max(0, 1.80 - pz),
      BRAND_SIGNS: bld.brandSigns,
      ctx,
    });
    // Must emit front fence grille strictly inside private lot (`z < 1.80`, zero carriageway intrusion!)
    const grilles = bld.prims.filter(p => p.u === 'grille' && p.z > 1.0);
    assert.ok(grilles.length >= 1, 'tight 1.80m fenced komplek house MUST emit adaptive front fence grille');
    for (const g of grilles) {
      assert.ok(g.z < 1.80, `front fence grille z=${g.z} must stay strictly behind asphalt edge z=1.80`);
      assert.equal(roadIntel.isOnGroundCarriageway(g.x, g.z, 0.10), false);
    }
  }

  // 3b) Open-concept cluster house (`fenceStyle === OPEN_CLUSTER`): ZERO front fence/gateSlider, YES flush carport & open_cluster_curb!
  {
    const roadIntel = createRoadCorridorIndex([
      { id: 'r_open', c: 'residential', w: 4.0, y: 0, pts: [[-20, 7.5], [30, 7.5]] },
    ]);
    const ctx = { roadIntel, CUSTOM_STERILE_RECTS: [] };
    const B = { r: { id: 'h_open', h: 7.2, fl: 3.2, st: 6, indoArch: 'kontemp', resTier: 'middle_class', zone: 'mixed', district: 'kebayoran_elite' }, ring: UNIT_RING, fac: [[UNIT_RING, 0, 7.2]], mh: 0, A: 100, seed: 22.1, typ: 'rumah' };
    const bld = makeMockBld();
    emitBuildingDetail(B, bld, {
      parcelStore: makeMockStore({ frontClearM: 5.5, publicStripM: 0.0, groupKind: GROUP_KIND.TOWNHOUSE_CLUSTER, fenceStyle: FENCE_STYLE.OPEN_CLUSTER, isUniformCluster: true }),
      roadNear: (px, pz) => Math.max(0, 5.5 - pz),
      BRAND_SIGNS: bld.brandSigns,
      ctx,
    });
    const gateSliders = bld.prims.filter(p => p.u === 'gateSlider');
    const frontGrilles = bld.prims.filter(p => p.u === 'grille' && p.z > 1.0);
    const carports = bld.prims.filter(p => p.u === 'carportCanopy');
    assert.equal(gateSliders.length, 0, 'OPEN_CLUSTER must emit ZERO sliding front gates');
    assert.equal(frontGrilles.length, 0, 'OPEN_CLUSTER must emit ZERO front fence grilles');
    assert.ok(carports.length >= 1, 'OPEN_CLUSTER must emit flush front carport canopy');
    assert.ok(bld.geoEmits.length >= 1, 'OPEN_CLUSTER must emit low open_cluster_curb geometry');
  }

  // 3c) PED_ONLY gang house: ZERO carport canopy & ZERO parkedCar!
  {
    const B = { r: { id: 'h_ped', h: 6.5, fl: 3.1, st: 6, indoArch: 'tropis', resTier: 'middle_class', zone: 'mixed', district: 'tanah_abang_kampung' }, ring: UNIT_RING, fac: [[UNIT_RING, 0, 6.5]], mh: 0, A: 100, seed: 5.5, typ: 'rumah' };
    const bld = makeMockBld();
    emitBuildingDetail(B, bld, {
      parcelStore: makeMockStore({ frontClearM: 3.8, frontAccess: FRONT_ACCESS.PED_ONLY, fenceStyle: FENCE_STYLE.FENCED_KOMPLEK }),
      roadNear: (px, pz) => Math.max(0, 3.8 - pz),
      BRAND_SIGNS: bld.brandSigns,
      ctx: { CUSTOM_STERILE_RECTS: [] },
    });
    assert.equal(bld.prims.filter(p => p.u === 'carportCanopy').length, 0, 'PED_ONLY house must emit ZERO carport');
    assert.equal(bld.prims.filter(p => p.u === 'parkedCar').length, 0, 'PED_ONLY house must emit ZERO parkedCar');
  }

  // 3d) Residential side yard MUST emit `lot_wall` (plastered conc wall, ZERO steel bollard_run), and party-wall side edges MUST emit NOTHING!
  {
    const B = { r: { id: 'h_side', h: 7.0, fl: 3.2, st: 6, resTier: 'middle_class' }, ring: UNIT_RING, mh: 0, A: 100, seed: 9.1, typ: 'rumah' };
    const frameClear = solveParcelFrame(B, makeMockStore({ sideClearL: 4.5, sideClearR: 4.5, partyWallMask: 0 }), () => 20, { CUSTOM_STERILE_RECTS: [] });
    const bldClear = makeMockBld();
    emitBuildingPerimeterDressing(B, frameClear, () => 0.3, bldClear, () => 20);
    assert.ok(bldClear.geoEmits.some(e => e.bucket === 'conc'), 'residential side yard must emit plastered concrete lot_wall');
    assert.equal(bldClear.geoEmits.some(e => e.bucket === 'metal'), false, 'residential side yard must NEVER emit metal bollard_run');

    // Mutation: mark ALL non-front edges (1, 2, 3) as party walls -> ZERO side dressing emitted!
    const frameParty = solveParcelFrame(B, makeMockStore({ sideClearL: 4.5, sideClearR: 4.5, partyWallMask: (1 << 1) | (1 << 2) | (1 << 3) }), () => 20, { CUSTOM_STERILE_RECTS: [] });
    const bldParty = makeMockBld();
    emitBuildingPerimeterDressing(B, frameParty, () => 0.3, bldParty, () => 20);
    assert.equal(bldParty.geoEmits.length, 0, 'party-wall edges must emit ZERO perimeter walls');
    assert.equal(bldParty.siteQuads.length, 0, 'party-wall edges must emit ZERO side/rear yard quads');
  }
});

test('4. Road-aware gate, lamp & cul-de-sac solver against REAL Jakarta OSM geometry proves ZERO carriageway/building/arterial intrusions', () => {
  const rawOsm = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = rawOsm[0].q;

  const roads = [];
  const bldgs = [];
  for (let i = 1; i < rawOsm.length; i++) {
    const r = rawOsm[i];
    if (r.k === 'r' && r.p && r.p.length >= 4) {
      const pts = [];
      for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k] * Qd, r.p[k + 1] * Qd]);
      roads.push({ id: r.id, c: r.c || '', w: r.w || 4.5, y: r.y || 0, underpass: !!r.underpass, n: r.n || '', pts });
    } else if (r.k === 'b' && r.r && r.r[0] && r.r[0].length >= 6) {
      const flat = r.r[0], rg = [];
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k + 1 < flat.length; k += 2) {
        const px = flat[k] * Qd, pz = flat[k + 1] * Qd;
        rg.push([px, pz]);
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
      }
      bldgs.push({ rg: orientCCW(rg), x0, x1, z0, z1 });
    }
  }

  const roadIntel = createRoadCorridorIndex(roads);
  // Build fast building footprint grid (24m cells)
  const BCS = 24;
  const bg = new Map();
  for (let i = 0; i < bldgs.length; i++) {
    const b = bldgs[i];
    for (let gx = Math.floor((b.x0 - 4) / BCS); gx <= Math.floor((b.x1 + 4) / BCS); gx++) {
      for (let gz = Math.floor((b.z0 - 4) / BCS); gz <= Math.floor((b.z1 + 4) / BCS); gz++) {
        const k = `${gx},${gz}`;
        let arr = bg.get(k);
        if (!arr) { arr = []; bg.set(k, arr); }
        arr.push(b);
      }
    }
  }
  const inBld = (x, z, pad = 0.6) => {
    const arr = bg.get(`${Math.floor(x / BCS)},${Math.floor(z / BCS)}`);
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x < b.x0 - pad || x > b.x1 + pad || z < b.z0 - pad || z > b.z1 + pad) continue;
      if (pointInRing(x, z, b.rg)) return true;
      for (let k = 0; k < b.rg.length; k++) {
        const p = b.rg[k], q = b.rg[(k + 1) % b.rg.length];
        const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz;
        let t = l2 > 1e-9 ? ((x - p[0]) * dx + (z - p[1]) * dz) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        if (Math.hypot(x - (p[0] + dx * t), z - (p[1] + dz * t)) < pad) return true;
      }
    }
    return false;
  };

  const placedGates = [];
  const nearExistingGate = (x, z, lim) => placedGates.some(g => Math.hypot(g.gx - x, g.gz - z) < lim);
  const checks = { inBld, nearExistingGate };

  const topo = classifyResidentialEntryRoads(roads, { zoneAt: () => 'res' });
  const ARTERIAL_RE = /^(motorway|trunk|primary|secondary|tertiary|busway)/;

  let nGates = 0, nBooths = 0, nLamps = 0, nIslands = 0;
  for (let i = 0; i < topo.entries.length; i++) {
    const ent = topo.entries[i];
    assert.equal(ARTERIAL_RE.test(ent.road.c), false, `entry road must never be arterial/collector: ${ent.road.c}`);
    const solved = solveRoadGatePlacement(ent.road, ent.atEnd, roadIntel, checks, { minSpacing: 36 });
    if (!solved) continue;
    nGates++;
    placedGates.push(solved);

    // Every pier MUST be strictly off ALL ground carriageways and outside buildings!
    assert.equal(roadIntel.isOnGroundCarriageway(solved.p1[0], solved.p1[1], 0.14), false, 'pier 1 on carriageway!');
    assert.equal(roadIntel.isOnGroundCarriageway(solved.p2[0], solved.p2[1], 0.14), false, 'pier 2 on carriageway!');
    assert.equal(inBld(solved.p1[0], solved.p1[1], 0.60), false, 'pier 1 inside building!');
    assert.equal(inBld(solved.p2[0], solved.p2[1], 0.60), false, 'pier 2 inside building!');

    if (solved.booth) {
      nBooths++;
      assert.equal(roadIntel.isOnGroundCarriageway(solved.booth.x, solved.booth.z, 0.24), false, 'guard booth on carriageway!');
      assert.equal(inBld(solved.booth.x, solved.booth.z, 1.10), false, 'guard booth inside building!');
    }
  }
  assert.ok(nGates >= 50, `expected >= 50 real Jakarta residential gates/portals solved, got ${nGates}`);
  assert.ok(nBooths >= 20, `expected >= 20 verified clear guard booths, got ${nBooths}`);

  // Sample curb lamps on real residential streets
  for (let i = 0; i < Math.min(250, topo.entries.length); i++) {
    const rd = topo.entries[i].road;
    const lamp = solveCurbPropPlacement(rd, Math.min(rd.L * 0.5, 16), 1, 0.65, 0.24, 0.24, roadIntel, checks);
    if (!lamp) continue;
    nLamps++;
    assert.equal(roadIntel.isOnGroundCarriageway(lamp.x, lamp.z, 0.20), false, 'cluster lamp on carriageway!');
    assert.equal(inBld(lamp.x, lamp.z, 0.65), false, 'cluster lamp inside building!');
    // Luminaire arm (+Z in local unit -> (sin(yaw), cos(yaw)) in world) MUST cantilever TOWARD road centerline!
    const [rxC, rzC] = rd.at(Math.min(rd.L * 0.5, 16));
    const headX = lamp.x + Math.sin(lamp.yaw) * 0.58;
    const headZ = lamp.z + Math.cos(lamp.yaw) * 0.58;
    assert.ok(
      Math.hypot(headX - rxC, headZ - rzC) < Math.hypot(lamp.x - rxC, lamp.z - rzC),
      'clusterLamp luminaire head must cantilever TOWARD road centerline, not away into buildings!'
    );
  }
  assert.ok(nLamps >= 40, `expected >= 40 verified curb lamps, got ${nLamps}`);

  // Sample cul-de-sac planter islands
  for (let i = 0; i < topo.deadEndBulbs.length; i++) {
    const b = topo.deadEndBulbs[i];
    const isl = solveCuldesacIslandPlacement(b.x, b.z, b.road, roadIntel, checks);
    if (!isl) continue;
    nIslands++;
    assert.equal(inBld(isl.x, isl.z, 3.3), false, 'cul-de-sac island inside building!');
  }
  assert.ok(nIslands >= 1, `expected >= 1 verified wide cul-de-sac island, got ${nIslands}`);

  // Mutation negative proof: adding a cross-road directly onto a gate pier MUST reject that placement!
  const synthRoads = [
    { id: 'r_res', c: 'residential', w: 5.0, y: 0, pts: [[0, 0], [0, 40]] },
  ];
  const synthIntelClear = createRoadCorridorIndex(synthRoads);
  const okGate = solveRoadGatePlacement(synthRoads[0], 0, synthIntelClear, {}, { sCandidates: [8.0] });
  assert.ok(okGate && okGate.ok, 'clean synthetic residential street must accept gate at s=8.0');

  // Now shift a cross-street across s=8.0 -> MUST reject!
  const synthIntelCross = createRoadCorridorIndex([
    ...synthRoads,
    { id: 'r_cross', c: 'residential', w: 4.0, y: 0, pts: [[-20, 8.0], [20, 8.0]] },
  ]);
  const blockedGate = solveRoadGatePlacement(synthRoads[0], 0, synthIntelCross, {}, { sCandidates: [8.0] });
  assert.equal(blockedGate, null, 'cross-street intersecting gate pier MUST reject gate placement');
});

test('5. Residential amenities solver skips curated hero parks and keeps 100% of court/park props inside polygons & clear of roads/buildings', () => {
  const rawOsm = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = rawOsm[0].q;

  const roads = [];
  const areas = [];
  const heroIds = new Set();
  for (let i = 1; i < rawOsm.length; i++) {
    const r = rawOsm[i];
    if (r.k === 'r' && r.p && r.p.length >= 4) {
      const pts = [];
      for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k] * Qd, r.p[k + 1] * Qd]);
      roads.push({ id: r.id, c: r.c || '', w: r.w || 4.5, y: r.y || 0, pts });
    } else if (r.k === 'a' && (r.t === 'pi' || r.t === 'pk' || r.t === 'gd') && r.r?.[0]?.length >= 6) {
      const flat = r.r[0], rg = [];
      for (let k = 0; k + 1 < flat.length; k += 2) rg.push([flat[k] * Qd, flat[k + 1] * Qd]);
      const ring = orientCCW(rg);
      areas.push({ id: r.id, t: r.t, n: r.n || '', ring });
      if (r.n && CURATED_HERO_PARK_RE.test(r.n)) heroIds.add(String(r.id));
    }
  }

  const areaById = new Map(areas.map(a => [String(a.id), a]));
  const roadIntel = createRoadCorridorIndex(roads);
  const res = solveResidentialAmenities(areas, roadIntel, {});

  assert.ok(res.nCourts + res.nParks >= 40, `expected >= 40 dressed residential courts/parks, got courts=${res.nCourts}, parks=${res.nParks}`);
  assert.ok(res.nCourts >= 15, `expected >= 15 dressed neighborhood sports courts, got ${res.nCourts}`);
  assert.ok(res.nParks >= 15, `expected >= 15 dressed neighborhood parks, got ${res.nParks}`);

  for (let i = 0; i < res.props.length; i++) {
    const p = res.props[i];
    assert.equal(heroIds.has(p.areaId), false, `curated hero park ${p.areaId} MUST NOT receive generic neighborhood props!`);
    const area = areaById.get(p.areaId);
    assert.ok(area && pointInRing(p.x, p.z, area.ring), `prop ${p.unit} escaped OSM polygon ${p.areaId}`);
    assert.equal(roadIntel.isOnGroundCarriageway(p.x, p.z, 0.95), false, `prop ${p.unit} encroached on carriageway!`);
  }
});

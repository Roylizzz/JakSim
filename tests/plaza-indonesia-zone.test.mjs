import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  OLY_ISLAND, OLY_LOUNGERS, OLY_DECK, OLY_COURTS, courtBox,
  poolRing, laneLines, obbCorners, obbOverlap, inPoly, distToRing, distToPolyline,
} from '../src/world/landmarks/club-olympus-plan.js';
import { NE_GARDEN, NE_ROOFLIGHT, NE_BULKHEADS } from '../src/world/landmarks/plaza-ne-roof-plan.js';
import { PI_SURROUNDINGS_IDS } from '../src/world/landmarks/plaza-indonesia-surroundings.js';

const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = raw[0].q;
const bldgs = raw.filter((r) => r.k === 'b');
const roads = raw.filter((r) => r.k === 'r');
const bldgIds = new Set(bldgs.map((r) => r.id));
const ringOf = (id) => {
  const r = bldgs.find((b) => b.id === id);
  const g = r.r[0];
  return Array.from({ length: g.length / 2 }, (_, i) => [g[2 * i] * q, g[2 * i + 1] * q]);
};
const mkObb = (cx, cz, ang, L, W) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { cx, cz, u: [c, s], v: [-s, c], hu: L * 0.5, hv: W * 0.5 };
};
const sampleObbBoundary = (o, steps = 6) => {
  const pts = [];
  const cs = obbCorners(o);
  for (let i = 0; i < 4; i++) {
    const a = cs[i], b = cs[(i + 1) % 4];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  pts.push([o.cx, o.cz]);
  return pts;
};

const osmSrc = fs.readFileSync(new URL('../src/world/buildings/osm-buildings.js', import.meta.url), 'utf8');
const surrSrc = fs.readFileSync(new URL('../src/world/landmarks/plaza-indonesia-surroundings.js', import.meta.url), 'utf8');
const piSrc = fs.readFileSync(new URL('../src/world/landmarks/katedral-istiqlal-hi.js', import.meta.url), 'utf8');
const olyDeckSrc = fs.readFileSync(new URL('../src/world/landmarks/club-olympus-deck.js', import.meta.url), 'utf8');
const neRoofSrc = fs.readFileSync(new URL('../src/world/landmarks/plaza-ne-roof.js', import.meta.url), 'utf8');

test('all Plaza Indonesia surrounding curated buildings exist in jakpus.json.gz and are owned + wired', () => {
  assert.ok(PI_SURROUNDINGS_IDS.length >= 8);
  for (const id of PI_SURROUNDINGS_IDS) {
    assert.ok(bldgIds.has(id), `${id} missing from jakpus.json.gz`);
    assert.match(osmSrc, new RegExp(`\\b${id}\\s*:\\s*\\{[^\\n]*own:\\s*true`), `${id} not own:true in osm-buildings.js`);
    assert.ok(surrSrc.includes(`'${id}'`), `${id} not built in plaza-indonesia-surroundings.js`);
  }
});

test('Club Olympus tropical island sits safely inside the lagoon clear of pool walls and lap lanes, with expanded loungers', () => {
  const pool = poolRing();
  assert.ok(inPoly(OLY_ISLAND.cx, OLY_ISLAND.cz, pool), 'OLY_ISLAND must sit inside poolRing()');
  assert.ok(distToRing(OLY_ISLAND.cx, OLY_ISLAND.cz, pool) >= 6.0, 'OLY_ISLAND too close to pool wall');
  for (const { a, b } of laneLines()) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((OLY_ISLAND.cx - a[0]) * dx + (OLY_ISLAND.cz - a[1]) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(OLY_ISLAND.cx - a[0] - t * dx, OLY_ISLAND.cz - a[1] - t * dz);
    assert.ok(d >= 6.0, `OLY_ISLAND too close to lap lane (${d.toFixed(2)} m)`);
  }
  assert.ok(OLY_LOUNGERS.length >= 10, `expected >= 10 lounger clusters, got ${OLY_LOUNGERS.length}`);
});

test('Plaza Indonesia fifth-facade roof zones and surroundings uphold determinism and zero new patch() keys', () => {
  for (const [name, src] of [
    ['plaza-indonesia-surroundings.js', surrSrc],
    ['club-olympus-deck.js', olyDeckSrc],
    ['plaza-ne-roof.js', neRoofSrc],
  ]) {
    assert.ok(!/Math\.random\s*\(/.test(src), `${name} must not call Math.random()`);
  }
  const surrCode = surrSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.ok(!/\bpatch\s*\(/.test(surrCode), 'plaza-indonesia-surroundings.js must not add new literal patch() keys');
  assert.ok(piSrc.includes('piSolarPv'), 'Solar PV array material missing from Plaza Indonesia podium roof');
  assert.ok(piSrc.includes('piHelipadGrn'), 'The Plaza rooftop helipad missing');
  assert.ok(piSrc.includes('Zone D'), 'Keraton Level-5 infinity pool terrace missing');
  assert.ok(piSrc.includes('Zone F'), 'Central Main Atrium skylight & promenade connector missing');
  const treeSrc = fs.readFileSync(new URL('../src/world/vegetation/trees-wind-bakes.js', import.meta.url), 'utf8');
  assert.ok(treeSrc.includes('liveCount !== arr.length'), 'buildTreeBuffers must compact culled null holes before flushStage1Trees rebuild');
});

test('Wave 2 Plaza Indonesia roof zones sit strictly inside w538319726 parapet with zero cross-zone, tower, or lightwell overlaps', () => {
  const PI_RING = ringOf('w538319726');
  const TP_RING = ringOf('w483368939');
  const GH_RING = ringOf('w538319724');
  const KERATON_TOWER = mkObb(-640, 1015, 0, 38, 30);
  const KERATON_WING = mkObb(-666.5, 1016, 0, 16, 23);
  const nwAng = Math.atan2(63, -9.5) - Math.PI * 0.5;
  const eastAng = Math.atan2(35, 10);

  const roofZones = [
    ['NGRN',             mkObb(-551.0, 1004.5, 0, 13.0, 7.6)],
    ['CHILL_N',          mkObb(-576.0, 1006.0, 0, 26.0, 13.5)],
    ['ZoneA_SolDeck',    mkObb(-592.0, 1032.5, 0, 50.0, 19.6)],
    ['ZoneB_EastSvc',    mkObb(-554.0, 1028.5, 0, 20.0, 25.0)],
    ['ZoneB_EastPlanter',mkObb(-539.0, 1026.5, eastAng, 20.0, 2.8)],
    ['ZoneC_KrCor',      mkObb(-649.0, 1035.5, 0, 54.0, 7.6)],
    ['ZoneD_KrDeck',     mkObb(-605.0, 1007.2, 0, 27.2, 26.8)],
    ['ZoneE_ParkDeck',   mkObb(-711.6, 1039.5, nwAng, 10.6, 51.0)],
    ['ZoneE_Chill1',     mkObb(-687.5, 1019.0, 0, 18.5, 11.5)],
    ['ZoneE_Chill2',     mkObb(-687.5, 1032.5, 0, 18.5, 11.5)],
    ['ZoneE_WConn',      mkObb(-692.2, 1045.5, 0,  9.2,  8.2)],
    ['ZoneF_CenDeck',    mkObb(-602.0, 1083.0, 0, 34.0, 26.0)],
    ['ZoneG_NRim',       mkObb(-653.0,  995.5, 0, 62.0,  6.0)],
    ['ZoneG_ERim',       mkObb(-538.0, 1057.8, 0, 18.0,  3.4)],
    ['ZoneG_MidWalk',    mkObb(-615.2, 1055.5, 0,  9.6, 24.5)],
    ['ZoneG_NEApron',    mkObb(-553.5, 1012.0, 0, 19.0,  6.0)],
  ];

  // 1) Every boundary sample of every roof zone must stay strictly inside w538319726 (>= 0.85 m inside parapet & NW lightwell)
  for (const [name, ob] of roofZones) {
    for (const [x, z] of sampleObbBoundary(ob, 8)) {
      assert.ok(inPoly(x, z, PI_RING), `${name} point (${x.toFixed(1)}, ${z.toFixed(1)}) escaped w538319726 podium roof`);
      const d = distToRing(x, z, PI_RING);
      assert.ok(d >= 0.85, `${name} point (${x.toFixed(1)}, ${z.toFixed(1)}) too close to parapet/lightwell (${d.toFixed(2)} m)`);
      assert.ok(!inPoly(x, z, TP_RING), `${name} clips into The Plaza tower`);
      assert.ok(!inPoly(x, z, GH_RING), `${name} clips into Grand Hyatt tower`);
      assert.ok(!inPoly(x, z, NE_GARDEN), `${name} clips into NE_GARDEN`);
      assert.ok(!inPoly(x, z, OLY_DECK), `${name} clips into OLY_DECK`);
    }
    assert.ok(!obbOverlap(ob, KERATON_TOWER), `${name} overlaps Keraton tower`);
    assert.ok(!obbOverlap(ob, KERATON_WING), `${name} overlaps Keraton west wing`);
    for (const c of OLY_COURTS) {
      assert.ok(!obbOverlap(ob, courtBox(c)), `${name} overlaps tennis court ${c.id}`);
    }
  }

  // 2) Zero pairwise overlap between Wave 2 roof zones (excluding intentional adjacent touch <= 0.01 m)
  const neRoofLightObb = mkObb(NE_ROOFLIGHT.cx, NE_ROOFLIGHT.cz, NE_ROOFLIGHT.a, NE_ROOFLIGHT.len, NE_ROOFLIGHT.span);
  const allDistinct = [
    ...roofZones,
    ['NE_ROOFLIGHT', neRoofLightObb],
    ...NE_BULKHEADS.map((b, i) => [`NE_BH_${i}`, mkObb(b.cx, b.cz, 0, b.w, b.d)]),
  ];
  for (let i = 0; i < allDistinct.length; i++) {
    for (let j = i + 1; j < allDistinct.length; j++) {
      const [nA, oA] = allDistinct[i];
      const [nB, oB] = allDistinct[j];
      // Shrink by 0.05 m tolerance so intentional flush seams don't false-fail while real overlaps fail loudly
      const sA = { ...oA, hu: Math.max(0.1, oA.hu - 0.05), hv: Math.max(0.1, oA.hv - 0.05) };
      const sB = { ...oB, hu: Math.max(0.1, oB.hu - 0.05), hv: Math.max(0.1, oB.hv - 0.05) };
      assert.ok(!obbOverlap(sA, sB), `Roof zone overlap: ${nA} <-> ${nB}`);
    }
  }

  // 3) Plasa Permata (w120691255) circular rooftop disc + BOTH MEP housings strictly inside parapet ring & non-overlapping
  const ppRing = ringOf('w120691255');
  let ppCx = 0, ppCz = 0;
  for (const [x, z] of ppRing) { ppCx += x; ppCz += z; }
  ppCx /= ppRing.length; ppCz /= ppRing.length;
  const ppInset = ppRing.map(([x, z]) => [ppCx + (x - ppCx) * 0.94, ppCz + (z - ppCz) * 0.94]);
  const discX = ppCx + 0.5, discZ = ppCz - 5.0, discR = 7.8;
  for (let a = 0; a < 24; a++) {
    const th = (a / 24) * Math.PI * 2;
    const dx = discX + Math.cos(th) * discR, dz = discZ + Math.sin(th) * discR;
    assert.ok(inPoly(dx, dz, ppInset) && distToRing(dx, dz, ppInset) >= 2.0, `Plasa Permata disc clips parapet at (${dx.toFixed(1)}, ${dz.toFixed(1)})`);
  }
  for (const [name, mu, mv, mw, md] of [['PP_MEP_NW', -11.5, -12.5, 4.8, 4.2], ['PP_MEP_SE', 15.5, 11.5, 6.0, 4.6]]) {
    const mObb = mkObb(ppCx + mu, ppCz + mv, 0, mw, md);
    for (const [x, z] of sampleObbBoundary(mObb, 6)) {
      assert.ok(inPoly(x, z, ppInset) && distToRing(x, z, ppInset) >= 1.5, `${name} clips Plasa Permata parapet (${distToRing(x, z, ppInset).toFixed(2)} m)`);
      assert.ok(Math.hypot(x - discX, z - discZ) >= discR + 1.5, `${name} clips Plasa Permata circular disc`);
    }
  }
  // 4) Zero legacy sloped sail crown burying The Plaza's 208 m rooftop helipad in thamrin-cfd-showcase.js
  const cfdSrc = fs.readFileSync(new URL('../src/world/landmarks/thamrin-cfd-showcase.js', import.meta.url), 'utf8');
  assert.ok(!cfdSrc.includes('const TPT = 208.0;'), 'thamrin-cfd-showcase.js must not emit a duplicate crown over The Plaza helipad');
  assert.ok(neRoofSrc.includes('distToRing(rx, rz, NE_GARDEN) < 1.35'), 'NE_GARDEN radial paving ribs must stay clear of kerb');
  assert.ok(surrSrc.includes('CUSTOM_NO_TREE_RECTS'), 'plaza-indonesia-surroundings.js must cull wild Stage-0 trees inside Pocket Park court');
});

test('Wave 2 ground streetscape assemblies stay strictly clear of OSM buildings and road carriageways', () => {
  const nearbyBldgs = bldgs
    .map((b) => {
      const g = b.r[0];
      const ring = Array.from({ length: g.length / 2 }, (_, i) => [g[2 * i] * q, g[2 * i + 1] * q]);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      return { id: b.id, ring, x0, x1, z0, z1 };
    })
    .filter((b) => b.x1 >= -860 && b.x0 <= -470 && b.z1 >= 890 && b.z0 <= 1240);

  const nearbyRoads = roads
    .map((r) => {
      const g = r.p;
      const pts = Array.from({ length: g.length / 2 }, (_, i) => [g[2 * i] * q, g[2 * i + 1] * q]);
      return { id: r.id, c: r.c, w: r.w || 4, pts };
    })
    .filter((r) => r.c !== 'footway' && r.c !== 'steps' && r.pts.some(([x, z]) => x >= -860 && x <= -470 && z >= 890 && z <= 1240));

  assert.ok(nearbyBldgs.length > 50, 'expected > 50 nearby OSM buildings');
  assert.ok(nearbyRoads.length > 50, 'expected > 50 nearby motorable OSM roads');

  const groundSolids = [
    ['THAMRIN_GATE',      mkObb(-523.4, 1079.5, 0, 1.15, 13.4)],
    ['ThePlaza_Mon',      mkObb(-521.8,  976.5, 0, 1.65, 10.6)],
    ['WhiteArch_NPier',   mkObb(-546.0,  981.0, 0, 1.35,  1.35)],
    ['WhiteArch_SPier',   mkObb(-546.0,  989.5, 0, 1.35,  1.35)],
    ['MRT_Vent_1',        mkObb(-517.8,  977.5, 0, 3.2,   8.6)],
    ['MRT_Vent_2',        mkObb(-517.8,  945.0, 0, 3.2,   8.6)],
    ['MRT_Vent_3',        mkObb(-516.95, 1028.0, 0, 3.2,   8.6)],
    ['PocketPark_Bounds', mkObb(-798.0, 1158.0, -0.145, 40.0, 19.2)],
  ];

  for (const [name, ob] of groundSolids) {
    const pts = sampleObbBoundary(ob, 8);
    for (const [x, z] of pts) {
      for (const b of nearbyBldgs) {
        if (x < b.x0 - 0.5 || x > b.x1 + 0.5 || z < b.z0 - 0.5 || z > b.z1 + 0.5) continue;
        assert.ok(!inPoly(x, z, b.ring), `${name} point (${x.toFixed(1)}, ${z.toFixed(1)}) clips into building ${b.id}`);
      }
      for (const rd of nearbyRoads) {
        const hw = rd.w * 0.5;
        const d = distToPolyline(x, z, rd.pts);
        assert.ok(d >= hw, `${name} point (${x.toFixed(1)}, ${z.toFixed(1)}) encroaches road ${rd.id} (${rd.c}, w=${rd.w}, dist=${d.toFixed(2)} m < ${hw.toFixed(2)} m)`);
      }
    }
  }
});

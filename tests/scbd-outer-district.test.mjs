import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { ASHTA_FRONT, ASHTA_BASES } from '../src/world/landmarks/ashta-podium-plan.js';
import { GUNAWARMAN_NORTH_CURATION } from '../src/world/landmarks/gunawarman-north-plan.js';
import {
  obbCorners, obbOverlap, inPoly, distToPolyline,
} from '../src/world/landmarks/club-olympus-plan.js';
import {
  SCBD_OUTER_DISTRICT_CURATION,
  SCBD_OUTER_CURATION_IDS,
  D8_OUTDOOR_DECKS,
  SCBD_GROUND_PADS,
  WIDYA_CHANDRA_GARDENS,
  SCBD_OUTER_NIGHT_LAMPS,
} from '../src/world/landmarks/scbd-outer-district-plan.js';

const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = raw[0].q;
const bldgs = raw.filter((r) => r.k === 'b');
const roads = raw.filter((r) => r.k === 'r' && r.c !== 'footway' && r.c !== 'steps');
const bldgIds = new Set(bldgs.map((r) => r.id));

const scbdOuterSrc = fs.readFileSync(new URL('../src/world/landmarks/scbd-outer-district.js', import.meta.url), 'utf8');
const scbdPlanSrc = fs.readFileSync(new URL('../src/world/landmarks/scbd-outer-district-plan.js', import.meta.url), 'utf8');
const ashtaSrc = fs.readFileSync(new URL('../src/world/landmarks/ashta-district8.js', import.meta.url), 'utf8');
const stage1SouthSrc = fs.readFileSync(new URL('../src/world/landmarks/stage1-south.js', import.meta.url), 'utf8');
const osmBldgsSrc = fs.readFileSync(new URL('../src/world/buildings/osm-buildings.js', import.meta.url), 'utf8');
const treesBakeSrc = fs.readFileSync(new URL('../src/world/vegetation/trees-wind-bakes.js', import.meta.url), 'utf8');

const mkObb = (cx, cz, ang, L, W) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { cx, cz, u: [c, s], v: [-s, c], hu: L * 0.5, hv: W * 0.5 };
};
const sampleObb = (o, steps = 6) => {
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

test('SCBD outer and delegated Gunawarman buildings exist in jakpus.json.gz, are wired, and have ZERO duplicate owners', () => {
  assert.equal(SCBD_OUTER_CURATION_IDS.length, 90 + Object.keys(GUNAWARMAN_NORTH_CURATION).length);
  assert.ok(scbdOuterSrc.includes('buildGunawarmanNorth(ctx,'));
  const northSrc = fs.readFileSync(new URL('../src/world/landmarks/gunawarman-north.js', import.meta.url), 'utf8');
  assert.ok(stage1SouthSrc.includes('initScbdOuterDistrict'), 'stage1-south.js must wire initScbdOuterDistrict');
  assert.ok(osmBldgsSrc.includes('SCBD_OUTER_DISTRICT_CURATION'), 'osm-buildings.js must spread SCBD_OUTER_DISTRICT_CURATION');
  assert.ok(treesBakeSrc.includes('SCBD_OUTER_NIGHT_LAMPS'), 'trees-wind-bakes.js must bake SCBD_OUTER_NIGHT_LAMPS into Stage-0 LMAP');
  assert.ok(SCBD_OUTER_NIGHT_LAMPS.length >= 60, 'SCBD_OUTER_NIGHT_LAMPS must cover all outer SCBD, Lot 17, Senopati & Widya Chandra night corridors');

  const otherLandmarkFiles = fs.readdirSync(new URL('../src/world/landmarks/', import.meta.url))
    .filter((f) => f.endsWith('.js') && f !== 'scbd-outer-district.js' && f !== 'scbd-outer-district-plan.js');
  const otherSrcs = otherLandmarkFiles.map((f) => [f, fs.readFileSync(new URL(`../src/world/landmarks/${f}`, import.meta.url), 'utf8')]);

  for (const id of SCBD_OUTER_CURATION_IDS) {
    assert.ok(bldgIds.has(id), `${id} missing from jakpus.json.gz`);
    assert.equal(SCBD_OUTER_DISTRICT_CURATION[id].own, true, `${id} must be own: true`);
    const delegated = Object.hasOwn(GUNAWARMAN_NORTH_CURATION, id);
    assert.equal(scbdOuterSrc.includes(`'${id}'`), !delegated, `${id} outer builder mismatch`);
    assert.equal(northSrc.includes(`'${id}'`), delegated, `${id} north builder mismatch`);
    if (delegated) assert.equal(SCBD_OUTER_DISTRICT_CURATION[id], GUNAWARMAN_NORTH_CURATION[id]);
    for (const [fname, src] of otherSrcs) {
      if (delegated && fname === 'gunawarman-north-plan.js') continue;
      assert.ok(!new RegExp(`\\b${id}\\s*:\\s*\\{[^\\n]*own:\\s*true`).test(src), `${id} already owned in ${fname}`);
    }
  }
});

test('SCBD outer district and ASHTA District 8 enforce determinism, zero new patch() keys, and zero pitch-black __EXTRA_SHRUBS billboards', () => {
  for (const [name, src] of [
    ['scbd-outer-district.js', scbdOuterSrc],
    ['scbd-outer-district-plan.js', scbdPlanSrc],
    ['ashta-district8.js', ashtaSrc],
  ]) {
    const stripped = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/Math\.random\s*\(/.test(stripped), `${name} must not call Math.random()`);
    assert.ok(!/\bpatch\s*\(/.test(stripped), `${name} must not add new literal patch() keys`);
    assert.ok(!/__EXTRA_SHRUBS/.test(stripped), `${name} must not emit dark 2D __EXTRA_SHRUBS billboard blobs`);
  }
  assert.ok(scbdOuterSrc.includes('CUSTOM_NO_TREE_RECTS'), 'must suppress wild Stage-0 trees inside newly built civic/sport courts');
  assert.ok(ashtaSrc.includes('putPerforatedScreenFace'), 'ASHTA must render 3D perforated bronze lattice screen');
  assert.ok(ashtaSrc.includes('putOrganicLawnIsland'), 'ASHTA must render Level 8 organic concrete-curbed lawn rooftop garden');
  assert.ok(ashtaSrc.includes('SCBD LOBBY'), 'ASHTA must include SCBD Lobby entrance portal');
});

test('all District 8 outdoor podium decks and SCBD ground civic pads sit strictly clear of OSM buildings, motorable roads, and sibling ASHTA/roundabout boxes', () => {
  const nearbyBldgs = bldgs.map((b) => {
    const g = b.r[0];
    const ring = Array.from({ length: g.length / 2 }, (_, i) => [g[2 * i] * q, g[2 * i + 1] * q]);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    return { id: b.id, ring, x0, x1, z0, z1 };
  }).filter((b) => b.x1 >= -2650 && b.x0 <= -1500 && b.z1 >= 4720 && b.z0 <= 5230);

  const nearbyRoads = roads.map((r) => ({
    id: r.id, c: r.c, w: r.w || 4,
    pts: Array.from({ length: r.p.length / 2 }, (_, i) => [r.p[2 * i] * q, r.p[2 * i + 1] * q]),
  })).filter((r) => r.pts.some(([x, z]) => x >= -2650 && x <= -1500 && z >= 4720 && z <= 5230));

  assert.ok(nearbyBldgs.length > 200, 'expected > 200 nearby SCBD buildings');
  assert.ok(nearbyRoads.length > 100, 'expected > 100 nearby motorable SCBD roads');

  // Sibling synthesized ASHTA / Langham roundabout footprints (zero overlap allowed!)
  const siblingBoxes = [
    ...Object.entries(ASHTA_BASES).map(([id,{width,v0,v1}])=>{
      const {cx,cz,ang}=ASHTA_FRONT, v=(v0+v1)/2;
      return [id,mkObb(cx-Math.sin(ang)*v,cz+Math.cos(ang)*v,ang,width,v1-v0)];
    }),
    ['ashta_water_wall',   mkObb(-2310.0, 5118.5, 0.21, 24, 3.5)],
    ['langham_roundabout', mkObb(-2302.0, 4872.0, 0, 27, 27)],
    ['langham_gate_kit',   mkObb(-2294.0, 4802.0, 0,  8,  8)],
  ];

  const allPads = [...D8_OUTDOOR_DECKS, ...SCBD_GROUND_PADS, ...WIDYA_CHANDRA_GARDENS];
  for (const pad of allPads) {
    const ob = mkObb(pad.cx, pad.cz, pad.ang, pad.L, pad.W);
    for (const [x, z] of sampleObb(ob, 8)) {
      for (const b of nearbyBldgs) {
        if (x < b.x0 - 0.5 || x > b.x1 + 0.5 || z < b.z0 - 0.5 || z > b.z1 + 0.5) continue;
        assert.ok(!inPoly(x, z, b.ring), `${pad.id} point (${x.toFixed(1)}, ${z.toFixed(1)}) clips into building ${b.id}`);
      }
      for (const rd of nearbyRoads) {
        const hw = rd.w * 0.5;
        const d = distToPolyline(x, z, rd.pts);
        assert.ok(d >= hw, `${pad.id} point (${x.toFixed(1)}, ${z.toFixed(1)}) encroaches road ${rd.id} (${rd.c}, d=${d.toFixed(2)} < ${hw.toFixed(2)})`);
      }
    }
    for (const [sName, sOb] of siblingBoxes) {
      assert.ok(!obbOverlap(ob, sOb), `${pad.id} overlaps sibling footprint ${sName}`);
    }
  }

  // Concave polygon rooftop interior proof for JIHS (w157344786) & Kemenperin (w498514650)
  const ringOf = (id) => {
    const b = bldgs.find((x) => x.id === id);
    const g = b.r[0];
    return Array.from({ length: g.length / 2 }, (_, i) => [g[2 * i] * q, g[2 * i + 1] * q]);
  };
  const jihsRing = ringOf('w157344786');
  for (const [name, ob] of [
    ['JIHS_Skylight', mkObb(-1583.0, 4791.5, -0.07, 21.0, 4.2)],
    ['JIHS_HVAC',     mkObb(-1595.5, 4804.0, -0.07,  6.2, 8.6)],
    ['JIHS_Solar',    mkObb(-1569.5, 4801.5, -0.07,  6.4, 13.8)],
  ]) {
    for (const [x, z] of sampleObb(ob, 6)) {
      assert.ok(inPoly(x, z, jihsRing), `${name} overhangs JIHS U-courtyard at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  const kemRing = ringOf('w498514650');
  for (const [name, ob] of [
    ['Kem_StairCore', mkObb(-1622.5, 5050.5, 0, 7.2,  6.2)],
    ['Kem_HVAC_NW',   mkObb(-1643.2, 5033.0, 0, 8.6, 14.0)],
    ['Kem_HVAC_East', mkObb(-1607.5, 5052.5, 0, 7.4,  7.4)],
  ]) {
    for (const [x, z] of sampleObb(ob, 6)) {
      assert.ok(inPoly(x, z, kemRing), `${name} overhangs Kemenperin concave roof at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
});

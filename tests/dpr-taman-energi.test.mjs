import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { filterOvertureGapfill } from '../src/data/osm-loader.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildTamanEnergi, TAMAN_ENERGI } from '../src/world/landmarks/dpr-taman-energi.js';
import { inPoly } from '../src/world/landmarks/dpr-precinct-plan.js';

const load = path => JSON.parse(gunzipSync(readFileSync(path)));
const corrections = new Map([
  ['ov_4a9072daaf', ['w121243536', -2826, 2680]],
  ['ov_14810709df', ['w121243536', -2838.5, 2669.75]],
  ['ov_e52dd8f74b', ['dpr_perimeter_fence_gate', -2702.25, 2729]],
  ['ov_336ba10ffb', ['w367725570', -2667, 2910.25]],
  ['ov_3a730938e9', ['w367725570', -2673.75, 2936.25]],
  ['ov_7ea1b9c0a9', ['w367725570', -2680.625, 2967.25]],
]);

test('DPR fusion rejects only specific estimates, not a different detection, moved footprint, or surveyed replacement', () => {
  const source = load('public/data/overture-gapfill.json.gz');
  const targets = source.buildings.filter(b => corrections.has(b.id));
  assert.equal(targets.length, 6);
  const run = items => filterOvertureGapfill(items, {}, source.meta.q, undefined, source.meta);
  assert.equal(run(targets).dropped.bespokeCompound, 6);
  for (const f of targets) {
    const controls = [
      { ...f, id: 'ov_0000000000' },
      { ...f, r: [f.r[0].map(n => n + 8)] },
      { ...f, prov: { osmSourceId: 'mapped' } },
      { ...f, heightSource: 'measured' },
      { ...f, cf: 'high' },
    ];
    for (const control of controls) assert.deepEqual(run([control]).kept, [control], f.id);
  }
});

for (const variant of ['', '-canonical']) test('DPR garden, apron and tree belt: compiled world' + variant, async t => {
  const world = load('public/compiled/world' + variant + '.json.gz');
  const ledger = load('public/compiled/coverage' + variant + '.json.gz');
  const q = world[0].q;
  const points = flat => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2*i] * q, flat[2*i+1] * q]);
  for (const [id, [host, x, z]] of corrections) {
    assert.ok(!world.some(b => b.id === id), id + ' leaked into atlas');
    const rejection = ledger.rejected.find(b => b.id === id);
    assert.equal(rejection?.reason, 'bespokeCompound');
    const e = rejection.evidence;
    assert.equal(e.landmark, host);
    assert.ok(Math.hypot(e.cx - x, e.cz - z) < 0.1);
    if (host.startsWith('w')) {
      const record = world.find(f => f.id === host && f.k === 'a');
      assert.ok(inPoly(e.cx, e.cz, points(record.r[0])), id + ' no longer inside its recorded landscape');
    }
  }
  for (const id of ['w367725595', 'w1500329105', 'ov_1edf5056b9']) {
    assert.ok(world.some(b => b.id === id && b.k === 'b'), 'nearby geometry unexpectedly removed: ' + id);
  }

  const shrubs = [];
  const ctx = { REC: { b: [] }, state: {}, WORLD_ANCHORS: {}, patch: m => m,
    streetStreamer: { enqueueShrubs: (key, rows) => shrubs.push(...rows) } };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const { x, z, radius } = TAMAN_ENERGI;
  const roads = createRoadCorridorIndex(world.filter(r => r.k === 'r' && !r.y &&
    points(r.p).some(([u,v], i, arr) => {
      if (!i) return false;
      const [a,b] = arr[i - 1];
      return Math.min(a,u) < x + 150 && Math.max(a,u) > x - 150 &&
        Math.min(b,v) < z + 150 && Math.max(b,v) > z - 150;
    }))
    .map(r => ({r, pl: new ctx.PL(filletGroundRoad(r, points(r.p), false))})));
  const park = points(world.find(r => r.id === 'w121243536').r[0]);
  const m = Object.fromEntries('pv rim rock ivory lawn paver soil'.split(' ').map(k => [k, k]));
  let tris = 0, cells = 0, seating = 0, minClear = Infinity;
  ctx.LMK = { put(mat, geo, fid) {
    assert.ok(mat);
    assert.equal(fid, 42);
    const p = geo.attributes.position;
    tris += (geo.index?.count ?? p.count) / 3;
    if (mat === 'pv') cells += p.count / 6;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), y = p.getY(i), v = p.getZ(i);
      const d = Math.hypot(u - x, v - z);
      assert.ok(Number.isFinite(u + y + v));
      assert.ok(d <= radius && inPoly(u, v, park), 'outside garden ' + [u, v]);
      assert.ok(d >= 11 || y < 0.6, 'central lawn obstructed');
      minClear = Math.min(minClear, roads.minGroundEdgeClearance(u, v, { driveOnly: true, maxDist: 100 }));
      if (mat === 'pv') {
        assert.ok(d > 17 && y > 3.5 && y < 5.4);
        assert.ok(geo.attributes.normal.getY(i) > 0.94, 'PV face pointing down');
      }
      if (mat === 'ivory' && y >= 1.3 && y < 2.6) seating++;
    }
    geo.dispose();
  }};
  buildTamanEnergi(ctx, 42, m);
  assert.ok(Number.isFinite(minClear) && minClear > 1, 'road conflict ' + minClear);
  assert.equal(shrubs.length, 24);
  assert.ok(cells > 300 && seating > 0);
  assert.ok(tris < 10000, 'triangle budget ' + tris);
  t.diagnostic(cells + ' panel fields, ' + tris + ' triangles, ' + minClear.toFixed(2) + ' m road-edge clearance');
});

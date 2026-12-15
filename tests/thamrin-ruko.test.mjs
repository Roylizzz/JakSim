import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { THAMRIN_RUKO_CURATION as sites } from '../src/world/landmarks/thamrin-ruko-plan.js';
import { buildThamrinRuko } from '../src/world/landmarks/thamrin-ruko.js';

function distance(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

for (const atlas of ['world', 'world-canonical']) test('Thamrin Office Park / ' + atlas, async t => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/' + atlas + '.json.gz', import.meta.url))));
  const xy = a => Array.from({length:a.length / 2}, (_, i) => [a[2*i] * data[0].q, a[2*i + 1] * data[0].q]);
  const ctx = { REC: {b: []}, WORLD_ANCHORS: {}, state: {}, patch: m => m };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const shops = new Map(data.filter(r => r.k === 'b' && sites[r.id]).map(r => [r.id, ctx.orient(r.r.map(xy))[0]]));
  const ids = Array.from({length:24}, (_, i) => 'w' + (849812143 + i));
  assert.deepEqual([...shops.keys()].sort(), ids);
  assert.deepEqual(Object.keys(sites).sort(), ids);
  const roads = new Map(data.filter(r => r.k === 'r' && ['w1064237922','w1581109523','w1063583039','w1526725991'].includes(r.id))
    .map(r => [r.id, xy(r.p)]));
  assert.equal(roads.size, 4);
  const shrubs = [], parts = [];
  ctx.streetStreamer = { enqueueShrubs: (_, rows) => shrubs.push(...rows) };
  ctx.addDet = (id, fn) => fn({ring:shops.get(id), fid:ids.indexOf(id)});
  ctx.LMK = { put(mat, g, fid, {owner, role}) {
    assert.ok(mat && role);
    assert.equal(ids[fid], owner);
    const pos = g.attributes.position;
    g.computeBoundingBox();
    const {min, max} = g.boundingBox;
    parts.push({owner, role, min, max, pos, triangles:(g.index || pos).count / 3});
  }};
  buildThamrinRuko(ctx, new Proxy({}, {get:(_, k) => k}));
  const by = role => parts.filter(p => p.role === role);
  await t.test('24 independent owners, four levels, ground frontage opposite rear service', () => {
    for (const id of ids) {
      const all = parts.filter(p => p.owner === id);
      assert.ok(sites[id].own && sites[id].h === 14);
      const item = role => all.find(p => p.role === role);
      assert.ok(item('canopy').min.x < item('shopfront').min.x);
      assert.ok(item('shopfront').max.x < item('service-door').min.x);
      assert.equal(all.filter(p => p.role === 'spandrel').length, 3);
      assert.equal(item('coping').max.y, 14);
      assert.ok(item('roof') && item('arcade-walk') && item('drain'));
      const shell = item('party-wall').pos;
      for (let i = 0; i < shell.count; i++) {
        assert.ok(pointInRing(shell.getX(i), shell.getZ(i), shops.get(id)), 'party wall outside ' + id);
      }
    }
    assert.equal(new Set(by('address').map(p => p.owner)).size, 5);
  });
  await t.test('No building intrudes into adjacent bays or either road; keep pedestrian link open', () => {
    let minRear = Infinity, minWest = Infinity;
    for (const p of parts) for (let i = 0; i < p.pos.count; i++) {
      const x = p.pos.getX(i), y = p.pos.getY(i), z = p.pos.getZ(i);
      assert.ok(Number.isFinite(x + y + z));
      if (y > .46) {
        assert.ok(z < 1496.5 || z > 1500, p.role + ' blocks passage');
        for (const [id, ring] of shops) if (p.owner !== id) {
          assert.ok(!pointInRing(x, z, ring), p.owner + ':' + p.role + ' hits ' + id + ' at ' + [x,z]);
        }
      }
      for (const [id, road] of roads) for (let j = 1; j < road.length; j++) {
        const d = distance(x, z, road[j - 1], road[j]);
        if (id === 'w1063583039' || id === 'w1526725991') minWest = Math.min(minWest, d);
        else if (p.role !== 'passage') minRear = Math.min(minRear, d);
      }
    }
    assert.ok(minRear > 1.5 && minWest > 4.58, 'Centreline distances: ' + [minRear,minWest]);
    assert.equal(by('passage').length, 1);
    assert.equal(by('passage')[0].max.x, -1232);
    assert.ok(Math.abs(by('passage')[0].max.y - .438) < .001);
    t.diagnostic('Minimum to service street ' + minRear.toFixed(3) + ' m, Avenue I ' + minWest.toFixed(3) + ' m');
  });
  await t.test('Only park on dropped kerb aprons and use native vehicle and planting anchors', () => {
    const cuts = [[1439.5,1454.5],[1465,1490.5],[1505,1530.5],[1540.5,1556]];
    const spots = by('forecourt');
    assert.equal(spots.length, 16);
    for (const [a,b] of cuts) {
      const run = spots.filter(p => p.min.z >= a && p.max.z <= b);
      assert.equal(run.reduce((s,p) => s + p.max.z - p.min.z, 0), b - a);
    }
    const cars = ctx.WORLD_ANCHORS.parkedVehicles;
    assert.ok(cars.length >= 12 && cars.length < 32);
    for (const {x,y,z} of cars) {
      assert.ok(spots.some(p => p.min.x + 2.58 < x && p.max.x - 2.58 > x &&
        p.min.z + 1.08 < z && p.max.z - 1.08 > z && Math.abs(p.max.y - y) < .001));
    }
    assert.equal(shrubs.length, 32);
    for (const [x,y,z] of shrubs) {
      assert.ok(by('planter').some(p => x > p.min.x && x < p.max.x && z > p.min.z &&
        z < p.max.z && Math.abs(y - p.max.y) < .001));
    }
    assert.equal(ctx.CUSTOM_STERILE_RECTS.length, 25);
    t.diagnostic(parts.reduce((n,p) => n + p.triangles, 0) + ' tris, ' + cars.length + ' cars, ' + shrubs.length + ' shrubs');
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as P from '../src/world/landmarks/pura-site-plan.js';
import { FENCE_NORTH, STRIP_RING, CANOPIES, TEMPLE_WALL, wallZ } from '../src/world/landmarks/paspampres-north-strip.js';

const osm = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = osm[0].q || 0.5;
const byId = id => osm.find(f => f.id === id);
const pts = flat => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * q, flat[i + 1] * q]); return out; };
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
};
const roadClear = (id, x, z) => { const r = byId(id), p = pts(r.p); let d = Infinity; for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i], p[i + 1])); return d - (r.w || 3) / 2; };
const inside = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
}, false);
const inRect = (x, z, r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

test('North-strip paving and canopies stay clear of the Jl. Kesehatan carriageway', () => {
  for (const [x, z] of STRIP_RING) assert.ok(roadClear('w31295290', x, z) >= 0.8, `strip corner ${x},${z} clearance ${roadClear('w31295290', x, z).toFixed(2)}`);
  for (const [x0, x1, z0, z1] of CANOPIES) {
    assert.ok(roadClear('w31295290', x0, (z0 + z1) / 2) >= 0.8, 'canopy west edge clear of carriageway');
  }
});

test('North-strip paving and canopies never enter the pura yard or the OSM hall footprints', () => {
  const halls = ['w484269174', 'w484269175', 'w1567013670'].map(id => pts(byId(id).r[0]));
  const courtWorld = [];
  for (const [xl, zl] of [[P.COURT.x0, P.COURT.z0], [P.COURT.x1, P.COURT.z0], [P.COURT.x1, P.COURT.z1], [P.COURT.x0, P.COURT.z1]]) courtWorld.push(P.world(xl, zl));
  const cxs = courtWorld.map(p => p[0]), czs = courtWorld.map(p => p[1]);
  const court = { x0: Math.min(...cxs), x1: Math.max(...cxs), z0: Math.min(...czs), z1: Math.max(...czs) };
  /* sample the strip surface densely: nothing may sit inside the temple yard rect or any hall ring */
  for (let x = -1318; x <= -1296; x += 0.4) for (let z = -1153; z <= -1112; z += 0.4) {
    if (!inside(x, z, STRIP_RING)) continue;
    assert.equal(inRect(x, z, court), false, `strip point ${x.toFixed(1)},${z.toFixed(1)} inside the temple yard`);
    halls.forEach((ring, i) => assert.equal(inside(x, z, ring), false, `strip point in hall ${i}`));
  }
  for (const [x0, x1, z0, z1] of CANOPIES) {
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
      assert.equal(inRect(x, z, court), false, `canopy corner ${x},${z} inside the temple yard`);
      halls.forEach((ring, i) => assert.equal(inside(x, z, ring), false, `canopy corner in hall ${i}`));
    }
  }
});

test('Temple street wall follows the Melintang curve clear of the carriageway, the yard and the twin hall', () => {
  for (let x = TEMPLE_WALL.x0; x <= TEMPLE_WALL.x1; x += 1.5) {
    const z = wallZ(x);
    assert.ok(roadClear('w1108814698', x, z) >= 1.5, `wall at ${x.toFixed(1)},${z.toFixed(1)} clearance ${roadClear('w1108814698', x, z).toFixed(2)}`);
    const hall = pts(byId('w484269174').r[0]);
    assert.equal(inside(x, z, hall), false, `wall crosses the north hall at ${x.toFixed(1)}`);
  }
  assert.ok(TEMPLE_WALL.h >= 2 && TEMPLE_WALL.h <= 2.6, 'wall height in the photographed 2-2.5 m range');
});

test('Fence run connects to the southern sibling fence without overlap or gap', () => {
  assert.equal(FENCE_NORTH.z1, -1116, 'north fence must end exactly where the sibling WEST_FENCE begins (z -1116)');
  assert.ok(FENCE_NORTH.z0 > -1166.7, 'north end stays south of the Petojo Melintang junction centreline');
  assert.ok(FENCE_NORTH.z0 < -1155, 'fence covers the temple frontage stretch');
});

test('North-strip module is deterministic and carries the documented evidence trail', () => {
  const src = fs.readFileSync(new URL('../src/world/landmarks/paspampres-north-strip.js', import.meta.url), 'utf8');
  assert.equal(/Math\.random/.test(src), false);
  assert.match(src, /Street View Apr 2025/);
  assert.match(src, /ov_e180411a1e/);
  assert.match(src, /INFERRED/);
});

test('Phantom ov_e180411a1e is suppressed by the curated compound list with evidence', () => {
  const src = fs.readFileSync(new URL('../src/data/osm-loader.js', import.meta.url), 'utf8');
  assert.match(src, /-1313, -1298, -1152, -1117/, 'suppression rect present');
  assert.match(src, /Mako Paspampres north strip/, 'suppression carries the evidence comment');
  const cov = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/compiled/coverage.json.gz', import.meta.url))));
  const row = cov.rejected.find(x => x.id === 'ov_e180411a1e');
  assert.ok(row, 'phantom present in the compiled rejection ledger');
  assert.equal(row.reason, 'bespokeCompound');
  assert.ok(row.evidence?.zone, 'rejection carries zone evidence');
});

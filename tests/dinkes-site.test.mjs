import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/world/landmarks/dinkes-site-plan.js';

const inside = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
}, false);
const overlaps = (a, b) => {
  for (let x = -1466; x <= -1398; x += 0.5) for (let z = -1324; z <= -1232; z += 0.5) if (inside(x, z, a) && inside(x, z, b)) return true;
  return false;
};

test('Dinkes annex footprint clears the OSM office and masjid', () => {
  assert.equal(overlaps(P.ANNEX_RING, P.MAIN_RING), false);
  assert.equal(overlaps(P.ANNEX_RING, P.MASJID_RING), false);
});

test('Dinkes facade frame matches the OSM footprint it decorates', () => {
  for (const [s, d] of [[P.WING.s0, P.WING.d1], [P.WING.s1, P.WING.d1], [P.WING.s0, P.WING.d0]]) {
    const [x, z] = P.sd(s, d);
    assert.ok(P.MAIN_RING.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.6), `${s},${d}`);
  }
});

test('Dinkes fence stays behind the sidewalk and the trees stay out of the buildings', () => {
  for (let z = P.FENCE_Z[0]; z <= P.FENCE_Z[1]; z += 4) assert.ok(P.roadX(z) - P.fenceX(z) >= 6.8);
  for (const [x, z] of P.TREES) for (const ring of [P.MAIN_RING, P.ANNEX_RING, P.MASJID_RING]) assert.equal(inside(x, z, ring), false, `${x},${z}`);
});

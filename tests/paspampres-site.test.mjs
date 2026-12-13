import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/world/landmarks/paspampres-site-plan.js';

const inside = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
}, false);
const rect = ([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const overlapArea = (a, b) => {
  let n = 0;
  const span = (ring, i) => [Math.min(...ring.map(p => p[i])), Math.max(...ring.map(p => p[i]))];
  const [[ax0, ax1], [az0, az1], [bx0, bx1], [bz0, bz1]] = [span(a, 0), span(a, 1), span(b, 0), span(b, 1)];
  for (let x = Math.max(ax0, bx0); x <= Math.min(ax1, bx1); x += 0.5)
    for (let z = Math.max(az0, bz0); z <= Math.min(az1, bz1); z += 0.5) if (inside(x, z, a) && inside(x, z, b)) n++;
  return n * 0.25;
};

test('Paspampres additions do not stack on each other', () => {
  const parts = {
    hall: P.EXTRA.hall, deck: rect(P.POOL.deck), parade: P.PARADE, grove: P.GROVE,
    west: rect(P.EXTRA.towerWest), east: rect(P.EXTRA.towerEast), core: rect(P.EXTRA.towerCore), podium: P.EXTRA.podium,
    dronk: P.RING.w313773150, hangar: P.RING.w313773151, annexEast: P.RING.w501876763,
    ...Object.fromEntries(['northBlock', 'redHouse', 'whiteLong', 'greyBlock', 'messAnnex', 'calistHouse', 'oscarHall', 'frontStrip', 'lowShed', 'poolHall', 'atmShop', 'utility'].map(k => [k, P.EXTRA[k]])),
  };
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++)
    assert.ok(overlapArea(parts[names[i]], parts[names[j]]) < 1, `${names[i]} overlaps ${names[j]}`);
});

test('Paspampres vehicle sheds stay in their yard, clear of the replaced footprints', () => {
  for (const [a, b] of P.EXTRA.sheds) for (let t = 0; t <= 1; t += 0.05) {
    const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    for (const ring of Object.values(P.RING)) assert.ok(!inside(x, z, ring), `shed under a building at ${x.toFixed(0)},${z.toFixed(0)}`);
  }
});

test('Paspampres fences stay behind both sidewalks', () => {
  for (let z = P.WEST_FENCE.z0; z <= P.WEST_FENCE.z1; z += 4) assert.ok(P.fenceX(z) - P.kesehatanX(z) >= 7);
  for (let x = P.SOUTH_FENCE.x0; x <= P.SOUTH_FENCE.x1; x += 4) assert.ok(P.tanahAbangZ(x) - P.fenceZ(x) >= 7);
});

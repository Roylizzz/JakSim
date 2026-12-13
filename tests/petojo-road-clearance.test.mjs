import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { repairPetojoRoadSeams, filletGroundRoad } from '../src/world/roads.js';
import { petojoRoadTrimTarget } from '../src/world/arch/petojo-road-clearance.js';

const math = {};
initMath(math);
const ids = ['w501910595', 'w501910597', 'w501928740'];
const controls = ['w501910596', 'w501940769', 'w501940768'];
const opts = { driveOnly: true, excludeService: true, maxDist: 4 };
for (const variant of ['jakpus', 'jakpus-canonical']) {
  test(variant + ': west Melintang retreats six corners without losing a parcel or blocking the turn', () => {
    const raw = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/' + variant + '.json.gz', import.meta.url))));
    const q = raw[0].q;
    const decode = p => Array.from({ length: p.length/2 }, (_, i) => [p[2*i]*q, p[2*i+1]*q]);
    const roads = raw.filter(r => r.k === 'r' && !r.y && r.p &&
      decode(r.p).some(([x,z]) => x > -1420 && x < -1000 && z > -1570 && z < -1100));
    repairPetojoRoadSeams(roads, q);
    const index = createRoadCorridorIndex(roads.map(r => ({ r, pl: new math.PL(filletGroundRoad(r, decode(r.p), false)) })));
    for (const id of [...ids, ...controls]) {
      const row = raw.find(b => b.id === id);
      const source = math.orient(row.r.map(decode))[0];
      const orig = structuredClone(row);
      let moved = 0;
      const ring = source.map(p => {
        const hit = index.queryGroundRoad(...p, opts);
        const target = petojoRoadTrimTarget(id, hit);
        if (target == null) return p;
        assert.ok(hit.nx < 0 && hit.edgeClearance < 0);
        moved++;
        return [hit.projX + (hit.hw + target)*hit.nx, hit.projZ + (hit.hw + target)*hit.nz];
      });
      assert.deepEqual(row, orig, 'source geometry and ID unchanged');
      if (!ids.includes(id)) {
        assert.equal(moved, 0);
        continue;
      }
      assert.equal(moved, 2, id);
      assert.equal(ring.length, 4);
      assert.ok(math.areaR(ring) > 14 && math.areaR(ring) > 0.55 * math.areaR(source), id);
      for (let i = 0; i < 4; i++) {
        const a = ring[i], b = ring[(i+1)%4], c = ring[(i+2)%4];
        assert.ok((b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0]) > 0, 'convex and wound');
        const steps = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / 0.1);
        for (let s = 0; s <= steps; s++) {
          const x = a[0]+(b[0]-a[0])*s/steps, z = a[1]+(b[1]-a[1])*s/steps;
          const clr = index.minGroundEdgeClearance(x, z, opts);
          assert.ok(clr >= 0.45, id + ' too close to pavement: ' + clr);
        }
      }
    }
  });
}

test('no small-road exception for other lots, other ways, changed width, or corners already clear', () => {
  const hit = { hw: 2, edgeClearance: -1, roadId: 'w749501463' };
  assert.equal(petojoRoadTrimTarget(ids[0], hit), 0.5);
  assert.equal(petojoRoadTrimTarget('w501910596', hit), null);
  for (const change of [{ hw: 1.5 }, { roadId: 'w749310656' }, { roadId: 'w1371209380' }, { edgeClearance: 0.01 }]) {
    assert.equal(petojoRoadTrimTarget(ids[0], { ...hit, ...change }), null);
  }
});

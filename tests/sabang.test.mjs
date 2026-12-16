import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as SB from '../src/world/landmarks/sabang-plan.js';
import { filterOvertureGapfill } from '../src/data/osm-loader.js';

const rd = f => JSON.parse(gunzipSync(readFileSync(new URL(f, import.meta.url)))), raw = rd('../public/data/jakpus.json.gz'), q = raw[0].q;
const P = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i] * q, f[i + 1] * q]); return o; };
const roads = raw.filter(r => r.k === 'r').map(r => ({ w: r.w || 3, c: r.c, n: r.n, l: P(r.p) })), blds = raw.filter(r => r.k === 'b').map(r => P(r.r[0])), lots = raw.filter(r => r.k === 'a' && /^(pa|pi|pv)$/.test(r.t)).map(r => P(r.r[0]));

test('every rebuilt Sabang building is on the map and built once', () => {
  const ids = [...Object.keys(SB.MIDRISE), ...SB.RUSUN, ...Object.keys(SB.SHOPS)], have = new Set(raw.map(r => r.id));
  assert.equal(new Set(ids).size, ids.length); for (const id of ids) assert.ok(have.has(id), id);
});
test('Sabang planting and alley props stay off carriageways and out of walls', () => {
  const plan = SB.planSabang(roads, blds, lots); assert.ok(plan.streets.trees.length > 200 && plan.alley.length > 200);
  for (const l of [plan.streets.trees, plan.alley]) for (const [x, z] of l) assert.ok(plan.K.road(x, z) > 0.2 && plan.K.bld(x, z) > 0.5, `${x},${z}`);
});
test('Thamrin median planting keeps off both carriageways and the busway', () => {
  const { median, K } = SB.planSabang(roads, blds, lots); assert.ok(median.length > 80);
  for (const [x, z] of median) assert.ok(x >= -508 && x <= -480 && K.road(x, z) > 1.1, `${x},${z}`);
});
test('Sabang keeps the planter, bench and trees off the Cideng channel beside Lippo', () => {
  const banks = raw.filter(r => r.k === 'w' && ['w28908008','w492263529'].includes(r.id))
    .map(r => ({ w:r.w, l:P(r.p) }));
  assert.equal(banks.length,2);
  const {streets, alley} = SB.planSabang(roads,blds,lots,[],banks);
  assert.ok(streets.parterres.length && !streets.parterres.some(([x,z])=>x===-572.22 && z===621.18));
  for (const [rows,margin] of [[streets.trees,.85],[streets.parterres,3.3],[streets.beds,2.25],
      [streets.hedges,2.55],[alley,1.6]]) for (const [x,z] of rows) {
    if (x< -635 || x> -535 || z<390 || z>670) continue;
    for (const {w,l} of banks) for (let i=1;i<l.length;i++) {
      const [a,b]=l[i-1], dx=l[i][0]-a, dz=l[i][1]-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(x-a-dx*t,z-b-dz*t)>w*.5+margin, 'wet prop '+[x,z]);
    }
  }
});
test('no machine-detected kiosk stands on an arterial carriageway or verge', () => {
  const REC = { r: [], b: [], a: [], l: [], w: [] }; for (const r of raw) REC[r.k]?.push(r);
  const kept = new Set(filterOvertureGapfill(rd('../public/data/overture-gapfill.json.gz').buildings, REC, q).kept.map(b => b.id));
  for (const id of ['ov_34dd217e8d', 'ov_629ac5c6eb', 'ov_695c670ffd', 'ov_447844a6fd']) assert.ok(!kept.has(id), id);
  assert.ok(kept.size > 10000);
});

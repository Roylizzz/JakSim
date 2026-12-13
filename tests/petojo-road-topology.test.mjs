import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { repairPetojoRoadSeams, filletGroundRoad, solidCenterPaint } from '../src/world/roads.js';

const ctx = {};
initMath(ctx);
const key = ([x, z]) => Math.round(x * 2) + ',' + Math.round(z * 2);
const ids = new Set(['w31295290', 'w1108814698', 'w749501463', 'w1371209380',
  'w1108814697', 'w28934604', 'w28934603', 'w1042518138', 'w35312092',
  'w28934581', 'w28934605', 'w594008585', 'w1369613260', 'w749310656', 'w497546914']);

for (const variant of ['jakpus', 'jakpus-canonical']) {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/' + variant + '.json.gz', import.meta.url))));
  const q = raw[0].q;
  const rows = raw.filter(r => r.k === 'r' && ids.has(r.id.replace(/_w0$/, '')));
  const decode = p => Array.from({length: p.length / 2}, (_, i) => [p[i*2] * q, p[i*2+1] * q]);
  const legacy = variant === 'jakpus';

  test(variant + ': preserve Melintang turns after production fillets, no cross-median link', () => {
    const roads = structuredClone(rows);
    repairPetojoRoadSeams(roads, q);
    const once = structuredClone(roads);
    repairPetojoRoadSeams(roads, q);
    assert.deepEqual(roads, once, 'seam repair is idempotent');
    const changed = roads.filter((r, i) => JSON.stringify(r.p) !== JSON.stringify(rows[i].p)).map(r => r.id);
    assert.deepEqual(changed.sort(), legacy ? ['w28934604', 'w749310656'] : []);
    for (const mobile of [false, true]) {
      const paths = new Map(roads.map(r => [r.id, new ctx.PL(filletGroundRoad(r, decode(r.p), mobile))]));
      const join = (x, z, ...arms) => {
        for (const id of arms) {
          const pl = paths.get(id);
          const idx = pl.p.findIndex(p => key(p) === key([x, z]));
          assert.ok(idx !== -1, id + ' missing ' + [x,z]);
          // The unmodified IV bend at IX rounds 18 mm off the raw shared vertex;
          // its traffic key must match. Repaired pivots remain bit-exact.
          if (id === 'w28934603') assert.ok(Math.hypot(pl.p[idx][0]-x, pl.p[idx][1]-z) < 0.02);
          else assert.deepEqual(pl.p[idx], [x,z]);
          // Traffic splits interior shared vertices only if 1.8m clear on each side.
          if (idx && idx < pl.p.length - 1) assert.ok(Math.min(pl.c[idx], pl.L - pl.c[idx]) >= 1.8);
        }
      };
      const west = id => legacy ? id + '_w0' : id;
      join(-1330, -1166.5, 'w31295290', 'w1108814698');
      join(-1273.5, -1181, 'w1108814698', 'w1108814697');
      join(-1239, -1188.5, 'w1108814698', west('w28934604'));
      join(-1229.5, -1191.5, 'w1108814698', 'w749501463');
      join(-1201.5, -1218, 'w749501463', west('w28934603'));
      join(-1161.5, -1213, 'w28934603', 'w28934605');
      join(-1200.5, -1291, 'w749501463', 'w35312092', west('w1042518138'));
      join(-1195, -1411, 'w749501463', west('w28934581'));
      join(-1156, -1412.5, 'w28934581', 'w28934605', 'w594008585');
      join(-1195.5, -1484.5, 'w749501463', 'w1371209380');
      join(-1196, -1492.5, 'w1371209380', west('w749310656'));
      join(-1155.5, -1500.5, 'w1369613260', 'w749310656');
      if (legacy) {
        join(-1185, -1494.5, 'w749310656', 'w749310656_w0');
        join(-1185, -1149, 'w28934604', 'w28934604_w0');
      }
      const north = new Set(roads.filter(r => r.id.startsWith('w497546914')).flatMap(r => paths.get(r.id).p.map(key)));
      for (const r of roads.filter(r => r.id.startsWith('w749310656'))) {
        assert.equal(r.o, 1);
        const { p } = paths.get(r.id);
        assert.ok(p[0][0] > p.at(-1)[0], 'Suryopranoto south carriageway runs west');
        assert.ok(!p.some(v => north.has(key(v))));
      }
    }
  });

  test(variant + ': dashed Melintang is paint only; alley and arterial defaults remain intact', () => {
    for (const r of rows) {
      if (r.id === 'w749501463' || r.id === 'w1108814698') {
        assert.equal(solidCenterPaint(Object.freeze(r)), 0);
        assert.deepEqual([r.o, r.ln, r.w], [0, 2, 4]);
      } else assert.equal(solidCenterPaint(r), r.o ? 0 : 1);
    }
  });

  if (legacy) test('no geometric latch to grade-separated or shifted side streets', () => {
    for (const overrides of [{ y: 6 }, { tn: true }, { p: [-2309,-2992,-2310,-3001] }]) {
      const roads = structuredClone(rows);
      Object.assign(roads.find(r => r.id === 'w1369613260'), overrides);
      repairPetojoRoadSeams(roads, q);
      assert.equal(roads.find(r => r.id === 'w749310656').p.length, 4);
    }
  });
}

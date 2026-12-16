import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { isJuandaForecourtFill } from '../src/world/landmarks/juanda-forecourt.js';
import { JUANDA_CORRIDOR_CURATION } from '../src/world/landmarks/juanda-corridor-plan.js';
import { inPoly } from '../src/world/landmarks/grogol-campus-plan.js';

const fills = ['ov_261cbcdd62', 'ov_86e7cdc8ca'];
for (const suffix of ['', '-canonical']) test('Juanda: clear only the two bank forecourt detections, preserve lane and neighbours '+(suffix || 'default'), () => {
  const rows = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz', import.meta.url))));
  const q = rows[0].q, buildings = rows.filter(r => r.k === 'b');
  const drop = b => isJuandaForecourtFill(b, buildings, q);
  const hits = buildings.filter(drop);
  assert.deepEqual(hits.map(b => b.id).sort(), fills);
  const rest = buildings.filter(b => !drop(b));
  for (const id of ['w496626624', 'w492968908', 'w492968941', 'w492968950']) {
    assert.equal(rest.filter(r => r.id === id).length, 1, id);
    assert.equal(JUANDA_CORRIDOR_CURATION[id].own, true, id);
  }
  for (const id of ['w696175331', 'w974536543'])
    assert.ok(rows.some(r => r.k === 'r' && r.id === id && !drop(r)), id);

  for (const f of hits) {
    assert.equal(isJuandaForecourtFill(f, [], q), false);
    for (const patch of [
      { id: 'newDetection' }, { cf: 'high' }, { n: 'surveyed' }, { t: 'roof' },
      { lv: 1 }, { heightSource: 'survey' }, { prov: { ...f.prov, osmSourceId: 'w1' } },
      { r: [f.r[0].map(v => v + 12 / q)] },
    ]) assert.equal(drop({ ...f, ...patch }), false, JSON.stringify(patch));
  }
  const ring = b => Array.from({ length: b.r[0].length / 2 }, (_, i) => [b.r[0][2*i]*q, b.r[0][2*i+1]*q]);
  for (const [x,z] of [[-255.25,-1853.75], [-261.5,-1851.9]]) {
    assert.ok(hits.some(b => inPoly(ring(b), x, z)));
    assert.ok(!rest.some(b => b.r[0].some((v,i) => !(i%2) && Math.abs(v*q - x) < 30 &&
      Math.abs(b.r[0][i+1]*q - z) < 30) && inPoly(ring(b), x, z)));
  }
});

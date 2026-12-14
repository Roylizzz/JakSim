import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createGbkPlayingSurfaceMask } from '../src/world/vegetation/gbk-playing-surface-mask.js';
import { GBK_SOFTBALL_FIELDS, GBK_SOFTBALL_APRONS } from '../src/world/landmarks/gbk-softball-field-plan.js';

for (const file of ['world', 'world-canonical']) test(file + ': clear the three authored pitches, not adjacent green or the plaza', () => {
  const [meta, ...records] = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+file+'.json.gz', import.meta.url))));
  const decode = a => Array.from({length:a.length/2}, (_,i) => [a[i*2]*meta.q, a[i*2+1]*meta.q]);
  const mask = createGbkPlayingSurfaceMask(records.filter(r=>r.k==='a'), decode);
  assert.equal(mask.playingRings.length, 3);
  assert.equal(mask.rings.length, 3 + GBK_SOFTBALL_APRONS.length);
  for (const {mound, home} of Object.values(GBK_SOFTBALL_FIELDS)) {
    assert.ok(mask.contains(...mound));
    assert.ok(mask.contains(...home));
  }
  assert.ok(mask.rings.every(r => r.every(p => mask.contains(...p, 1.15))));
  for (const p of [[-2472,4271],[-2620,4400],[-2388,4380],[-2521,4495]]) assert.equal(mask.contains(...p, 1.15),false,String(p));
});

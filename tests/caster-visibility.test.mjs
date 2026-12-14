import test from 'node:test';
import assert from 'node:assert/strict';
import { createCasterVisibility } from '../src/loop/caster-visibility.js';

const vis = o => o.castShadow && o.visible;

test('an LOD swap with the same id sum is a visibility change', () => {
  const casters = [500, 501, 900, 901].map(id => ({ id, castShadow: true, visible: id === 500 || id === 901 }));
  const v = createCasterVisibility();
  v.capture(casters, vis); assert.ok(v.changed(), 'first capture must render'); v.commit();
  v.capture(casters, vis); assert.ok(!v.changed(), 'same set must not re-render');
  for (const c of casters) c.visible = !c.visible;           // {500, 901} -> {501, 900}: equal sums
  v.capture(casters, vis); assert.ok(v.changed());
});

test('changed() is true exactly when the visible id sequence differs from the last commit', () => {
  let s = 7; const r = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const casters = Array.from({ length: 64 }, (_, i) => ({ id: 1000 + i, castShadow: r() < 0.8, visible: r() < 0.5 }));
  const v = createCasterVisibility();
  let committed = null;
  for (let step = 0; step < 3000; step++) {
    const k = (r() * casters.length) | 0;
    if (r() < 0.5) casters[k].visible = !casters[k].visible; else casters[k].castShadow = !casters[k].castShadow;
    v.capture(casters, vis);
    const now = casters.filter(vis).map(c => c.id).join();
    assert.equal(v.changed(), now !== committed, `step ${step}`);
    if (r() < 0.6) { v.commit(); committed = now; }
  }
});

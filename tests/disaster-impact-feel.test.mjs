import test from 'node:test';
import assert from 'node:assert/strict';
import { launchFrame, shakeAt } from '../src/disaster/optics.js';
import { PROFILES } from '../src/disaster/meteor.js';

const peak = (fn, t0, t1) => { let m = 0; for (let t = t0; t <= t1; t += 0.002) m = Math.max(m, Math.hypot(...Object.values(fn(t)))); return m; };

test('the ground rolls first, the air blast jolts when its front arrives, then it settles', () => {
  const e = { ...PROFILES.besar, x: 0, z: 0 }, dist = 120;
  const air = dist / e.speed, ground = dist / (e.speed * 6);
  assert.equal(peak(t => shakeAt(t, dist, e), 0, ground - 0.01), 0, 'nothing before the first wave');
  const roll = peak(t => shakeAt(t, dist, e), ground, air - 0.01);
  const jolt = peak(t => shakeAt(t, dist, e), air, air + 0.4);
  assert.ok(roll > 0 && jolt > roll * 2, `roll ${roll}, jolt ${jolt}`);
  assert.ok(peak(t => shakeAt(t, dist, e), air + 6, air + 7) < jolt * 0.06, 'settles');
});

test('the jolt is a visible share of the screen, larger for bigger strikes and nearer views', () => {
  const at = (size, dist) => peak(t => shakeAt(t, dist, { ...PROFILES[size] }), 0, 4);
  assert.ok(at('besar', 0) > 0.006, `besar at ground zero moves ${at('besar', 0)} of the view`);
  assert.ok(at('raksasa', 0) > at('besar', 0) && at('besar', 0) > at('kecil', 0));
  assert.ok(at('besar', 0) > at('besar', 200) * 2);
});

test('the launch shot opens on the body, not a multi-kilometre establishing view, and closes on the swept radius', () => {
  for (const spec of Object.values(PROFILES)) {
    const f = launchFrame(spec.altitude, spec.reach, 16 / 9);
    assert.ok(f.wide <= 1.1 * spec.altitude, `${f.wide} m opening for ${spec.altitude} m altitude`);
    assert.ok(f.close >= spec.reach * 0.85 && f.close <= spec.reach * 1.2 + 150);
  }
});

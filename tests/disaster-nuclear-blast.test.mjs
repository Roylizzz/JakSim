import test from 'node:test';
import assert from 'node:assert/strict';
import { peakPressure } from '../src/disaster/energy.js';
import { DISASTERS } from '../src/disaster/simulation.js';

test('a nuclear surface burst flattens its inner third, then decays with no edge out to its light-damage tail', () => {
  for (const size of ['localized', 'regional']) {
    const e = { ...DISASTERS[size], x: 0, z: 0, strength: 1 };
    const p = f => peakPressure(e, f * e.reach, 0);
    const F = e.outer / e.reach;
    assert.ok(F >= 2.5, 'the light-damage radius is several times the heavy one');
    assert.ok(p(.3) >= 1, `${size}: inner third ${p(.3)}`);
    assert.ok(p(.5) > .7 && p(.5) < (size === 'regional' ? 1.2 : 1), `${size}: half reach ${p(.5)}`);
    for (let f = 0; f < F; f += .05) assert.ok(p(f + .05) <= p(f) + 1e-9, `monotonic at ${f}`);
    // No cliff at the heavy zone's edge: still enough to collapse weak
    // frames there, glazing and roofs well beyond, nothing past outer.
    assert.ok(p(1) > .15 && p(1) < .45, `${size}: at the reach ${p(1)}`);
    assert.ok(Math.abs(p(.999) - p(1.001)) < .01, 'continuous across the reach');
    assert.ok(p(2) > .06, `${size}: tail at twice the reach ${p(2)}`);
    assert.equal(p(F), 0);
    const meteor = { crater: 102, depth: 30, reach: e.reach, x: 0, z: 0, vx: 0, vy: -1, vz: 0, strength: 1 };
    assert.ok(p(.3) > peakPressure(meteor, .3 * e.reach, 0), 'not a meteor front with a longer radius');
  }
});

test('Class II is deadlier than Class I, not the same blast drawn bigger', () => {
  const at = (size, f) => { const e = { ...DISASTERS[size], x: 0, z: 0, strength: 1 }; return peakPressure(e, f * e.reach, 0); };
  for (const f of [.3, .5, .8, 1, 1.5, 2]) assert.ok(at('regional', f) > at('localized', f) * 1.1, `relative distance ${f}`);
  const L = DISASTERS.localized, R = DISASTERS.regional;
  // Alex's tuning (2026-12-16) brought Class I up to reach 740 / outer 2770:
  // Class II stays larger in both zones, no longer twice the size.
  assert.ok(R.reach >= 1.5 * L.reach && R.outer >= 1.25 * L.outer, 'a larger heavy and light zone');
  // Absolute: where Class I has faded to its tail, Class II still flattens.
  const abs = (size, d) => peakPressure({ ...DISASTERS[size], x: 0, z: 0, strength: 1 }, d, 0);
  assert.ok(abs('regional', L.reach) > .8 && abs('localized', L.reach) < .45);
});

test('the crater is wider than the fireball and deep', () => {
  for (const size of ['localized', 'regional']) {
    const s = DISASTERS[size];
    // terrain.js cuts up to 512; Alex's craters (223, 273) are shallower bowls.
    assert.ok(s.crater >= 3.4 * s.radius && s.crater <= 512);
    assert.ok(s.depth / s.crater >= .17);
  }
});

import { blastWeight, ambientWeight } from '../src/disaster/nuclear-blast.js';

test('blast momentum hands over to the atmosphere gradually, and aloft before the surface', () => {
  const e = { ...DISASTERS.localized, x: 0, z: 0, time: 0, strength: 1 };
  let prevB = 1, prevA = 0;
  for (let t = 0; t <= 60; t += .25) {
    const b = blastWeight(e, t), a = ambientWeight(e, t, 0);
    assert.ok(b <= prevB + 1e-12 && a >= prevA - 1e-12, `monotonic at ${t}`);
    assert.ok(Math.abs(b - prevB) < .2 && Math.abs(a - prevA) < .2, `no sudden switch at ${t}`);
    prevB = b; prevA = a;
  }
  assert.ok(blastWeight(e, .1) > .9 && ambientWeight(e, .1, 0) < .05, 'blast dominates first');
  assert.ok(ambientWeight(e, 60, 0) > .9 && blastWeight(e, 60) < .01, 'the atmosphere carries it in the end');
  assert.ok(ambientWeight(e, 6, 300) > ambientWeight(e, 6, 5), 'upper layers turn with the wind first');
});

import { displaceCloud } from '../src/atmosphere/plume-response.js';
import { innerSurge, surgeRadius } from '../src/disaster/dust-wake.js';

test('inner roll follows the leading surge and regional variation replays by seed', () => {
  const a = { ...DISASTERS.localized, x:0, z:0, strength:1 };
  const b = { ...DISASTERS.regional, x:0, z:0, strength:1, seed:7 };
  for (const e of [a,b]) {
    assert.equal(innerSurge(e,0),0);
    for (const age of [5,10,15]) {
      assert.ok(innerSurge(e,age)>0 && innerSurge(e,age)<surgeRadius(e,age));
    }
  }
  assert.ok(innerSurge(b,15)>innerSurge(a,15));
  const half = e => peakPressure(e,e.reach*.5,0);
  assert.ok(half(b)>half(a));
  assert.equal(half(b),half({...b}));
  assert.notEqual(half(b),half({...b,seed:19}));
});

test('passing front and sustained plume lift cloud footprints without corrupting wind drift', () => {
  const c = { x:100,z:0,baseY:418,effR:160 };
  const pulse = { x:0,y:0,z:0,w:0 }, plume = { x:0,y:0,z:180,w:0 };
  const u = { uAirPulse:{value:[pulse]}, uAirPower:{value:{getComponent:()=>1}},
    uPlume:{value:[plume]}, uPlumeTop:{value:[{x:540,y:340,w:.7}]} };
  displaceCloud(c,u,.1);
  assert.equal(c.plumeLift,0);
  pulse.w=430;
  displaceCloud(c,u,.1);
  assert.ok(c.plumeLift>0 && c.plumeX>0);
  const lift=c.plumeLift;
  pulse.w=0;
  plume.w=1;
  displaceCloud(c,u,.2);
  assert.ok(c.plumeLift>lift && c.plumeZ>0);
  const far={x:2000,z:0,baseY:418,effR:160};
  displaceCloud(far,u,.2);
  assert.equal(far.plumeLift,0);
  plume.w=0;
  displaceCloud(c,u,30);
  assert.ok(c.plumeLift<.001 && c.plumeX<.001);
  assert.deepEqual([c.x,c.z,c.baseY],[100,0,418]);
});

test('the nuclear shell shoves cloud puffs outward and keeps them displaced while the event lives', () => {
  const clear = { x:0, y:0, z:0, w:0 }, clearP = { x:2300, y:1, z:1, w:0 };
  const u = { uAirPulse:{value:[]}, uAirPower:{value:{getComponent:()=>0}}, uPlume:{value:[]}, uPlumeTop:{value:[]},
    uAirClear:{value:clear}, uAirClearP:{value:clearP} };
  const near = { x:700, z:300, baseY:520, effR:160 }, far = { x:6000, z:0, baseY:520, effR:160 };
  displaceCloud(near,u,.1);
  assert.equal(near.plumeX||0, 0, 'nothing before the shell arrives');
  let peak = 0;
  for (const R of [400, 700, 900, 1300, 1800, 2300]) {
    clear.w = R;
    for (let k = 0; k < 10; k++) { displaceCloud(near,u,.1); displaceCloud(far,u,.1); }
    peak = Math.max(peak, Math.hypot(near.plumeX, near.plumeZ));
  }
  const away = (near.plumeX*near.x + near.plumeZ*near.z) / Math.hypot(near.x, near.z);
  assert.ok(away > 100, `pushed radially outward ${away}`);
  assert.ok(Math.hypot(near.plumeX, near.plumeZ) > .4 * peak, 'stays displaced behind the shell');
  assert.ok(near.plumeLift > 0, 'and lifted');
  assert.equal(far.plumeX||0, 0, 'beyond the shell nothing moves');
  clearP.z = 0;
  for (let k = 0; k < 300; k++) displaceCloud(near,u,.1);
  assert.ok(Math.hypot(near.plumeX, near.plumeZ) < 5, 'relaxes once the event is over');
  assert.deepEqual([near.x, near.z, near.baseY], [700, 300, 520], 'weather position untouched');
});

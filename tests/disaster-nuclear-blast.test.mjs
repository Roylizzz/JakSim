import test from 'node:test';
import assert from 'node:assert/strict';
import { peakPressure } from '../src/disaster/energy.js';
import { DISASTERS } from '../src/disaster/simulation.js';

test('a nuclear surface burst flattens its inner third and still grades out to the reach', () => {
  for (const size of ['localized', 'regional']) {
    const e = { ...DISASTERS[size], x: 0, z: 0, strength: 1 };
    const p = f => peakPressure(e, f * e.reach, 0);
    assert.ok(p(.3) >= 1, `${size}: inner third ${p(.3)}`);
    assert.ok(p(.5) > .7 && p(.5) < 1, `${size}: half reach ${p(.5)}`);
    for (let f = 0; f < 1; f += .05) assert.ok(p(f + .05) <= p(f) + 1e-9);
    assert.equal(p(1), 0);
    const meteor = { crater: 102, depth: 30, reach: e.reach, x: 0, z: 0, vx: 0, vy: -1, vz: 0, strength: 1 };
    assert.ok(p(.3) > peakPressure(meteor, .3 * e.reach, 0), 'not a meteor front with a longer radius');
  }
});

test('the crater is wider than the fireball and deep', () => {
  for (const size of ['localized', 'regional']) {
    const s = DISASTERS[size];
    assert.ok(s.crater >= 3.4 * s.radius && s.crater <= 256);
    assert.ok(s.depth / s.crater >= .22);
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

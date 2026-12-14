import test from 'node:test';
import assert from 'node:assert/strict';
import { launchFrame, shakeAt } from '../src/disaster/optics.js';
import { PROFILES } from '../src/disaster/meteor.js';

const peak = (fn, t0, t1, keys = ['a', 'b']) => { let m = 0; for (let t = t0; t <= t1; t += 0.002) { const v = fn(t); m = Math.max(m, Math.hypot(...keys.map(k => v[k]))); } return m; };
const deg = r => r * 180 / Math.PI;

test('the ground hammers first, the air front shoves when it arrives, then it settles', () => {
  const e = { ...PROFILES.besar, x: 0, z: 0 }, dist = 120;
  const air = dist / e.speed, ground = dist / (e.speed * 6);
  assert.equal(peak(t => shakeAt(t, dist, e), 0, ground - 0.01), 0, 'nothing before the first wave');
  assert.ok(peak(t => shakeAt(t, dist, e), ground, air - 0.01) > 0);
  assert.ok(peak(t => shakeAt(t, dist, e), 16, 20) < peak(t => shakeAt(t, dist, e), 0, 4) * 0.04, 'settles');
});

// Tuning targets per size at ground zero (share of the view, degrees, seconds).
const TARGET = {
  kecil:   { disp: [.006, .011], roll: [.1, .3], tremor: [2, 3.2] },
  besar:   { disp: [.015, .025], roll: [.3, .7], tremor: [4, 6.5] },
  raksasa: { disp: [.03, .042], roll: [.7, 1.3], tremor: [8, 12.5] },
};

test('each size has its own seismic signature: displacement, roll and tremor length', () => {
  for (const [size, T] of Object.entries(TARGET)) {
    const e = { ...PROFILES[size] }, at = t => shakeAt(t, 0, e);
    const disp = peak(at, 0, 3), roll = deg(peak(at, 0, 6, ['roll']));
    assert.ok(disp >= T.disp[0] && disp <= T.disp[1], `${size} displacement ${disp}`);
    assert.ok(roll >= T.roll[0] && roll <= T.roll[1], `${size} roll ${roll} deg`);
    // Tremor length: last moment the motion is still above 8% of its peak.
    let last = 0;
    for (let t = 0; t < 20; t += .01) if (Math.hypot(at(t).a, at(t).b) > disp * .08) last = t;
    assert.ok(last >= T.tremor[0] && last <= T.tremor[1], `${size} tremor ${last.toFixed(2)} s`);
  }
});

test('a giant strike is heavier and slower, not a small one scaled up', () => {
  const crossings = size => {
    const e = { ...PROFILES[size] }; let n = 0, prev = 0;
    for (let t = .05; t < 1.05; t += .001) { const v = shakeAt(t, 0, e).a; if (prev && Math.sign(v) !== Math.sign(prev)) n++; prev = v; }
    return n;
  };
  assert.ok(crossings('kecil') > crossings('besar') * 1.2 && crossings('besar') > crossings('raksasa') * 1.2,
    `zero crossings per second ${crossings('kecil')} / ${crossings('besar')} / ${crossings('raksasa')}`);
  // Normalised shapes over the first two seconds must differ, not just in gain.
  const shape = size => { const e = { ...PROFILES[size] }, s = []; for (let t = 0; t < 2; t += .01) s.push(shakeAt(t, 0, e).a); const n = Math.hypot(...s); return s.map(x => x / n); };
  const k = shape('kecil'), g = shape('raksasa');
  assert.ok(Math.abs(k.reduce((s, x, i) => s + x * g[i], 0)) < .6, 'giant waveform is not the small one rescaled');
  // The vertical hammer leads: the first strong motion of a giant is downward.
  const e = { ...PROFILES.raksasa };
  let first = null;
  for (let t = 0; t < .5 && first == null; t += .002) { const v = shakeAt(t, 0, e); if (Math.abs(v.b) > .004) first = v.b; }
  assert.ok(first < 0, 'giant opens with a downward hammer');
});

test('the shake falls off with distance and nearer views move more', () => {
  const at = (size, dist) => peak(t => shakeAt(t, dist, { ...PROFILES[size] }), 0, 6);
  assert.ok(at('besar', 0) > at('besar', 200) * 2);
  assert.ok(at('raksasa', 0) > at('besar', 0) && at('besar', 0) > at('kecil', 0));
});

test('the launch shot opens on the body, not a multi-kilometre establishing view, and closes on the swept radius', () => {
  for (const spec of Object.values(PROFILES)) {
    const f = launchFrame(spec.altitude, spec.reach, 16 / 9);
    assert.ok(f.wide <= 1.1 * spec.altitude, `${f.wide} m opening for ${spec.altitude} m altitude`);
    assert.ok(f.close >= spec.reach * 0.85 && f.close <= spec.reach * 1.2 + 150);
  }
});

test('disaster lights: strongest 8 sources win, craters cool, flash range and power scale with size', async () => {
  const { gatherLights, flashAt, CRATER_GLOW_LIFE } = await import('../src/disaster/optics.js');
  const { Vector4 } = await import('three');
  const out = Array.from({ length: 8 }, () => new Vector4()), heat = new Float32Array(8), rank = new Float32Array(9);
  const fires = Array.from({ length: 20 }, (_, i) => ({ x: i * 30, y: 0, z: 0, radius: 2 + i * .1, intensity: (i + 1) / 20 }));
  const sim = { time: 10, ledger: { fires, impacts: [{ x: 0, y: 0, z: 0, crater: 49, reach: 260, time: 0 }] } };
  assert.equal(gatherLights(sim, { x: 0, z: 0 }, out, heat, rank), 8);
  for (let i = 1; i < 8; i++) assert.ok(rank[i - 1] >= rank[i], 'ranked strongest first');
  assert.ok(out.some(l => Math.abs(l.w - 49 * 1.15) < 1e-6), 'the hot crater is among the lights');
  sim.time = CRATER_GLOW_LIFE + 1; sim.ledger.fires = [];
  assert.equal(gatherLights(sim, { x: 0, z: 0 }, out, heat, rank), 0, 'a cold crater sheds no light');
  assert.ok(out.every(l => l.w === 0) && heat.every(h => h === 0));
  const k = flashAt({ crater: 19, reach: 105 }, .05), b = flashAt({ crater: 49, reach: 260 }, .05), g = flashAt({ crater: 102, reach: 540 }, .05);
  assert.ok(k.reach < b.reach && b.reach < g.reach, 'flash range grows with strike size');
  assert.ok(flashAt({ crater: 49, reach: 260 }, .8).power < b.power / 10, 'the flash is brief');
  assert.equal(flashAt({ crater: 49, reach: 260 }, 2).power, 0);
  assert.equal(flashAt({ crater: 49, reach: 260, water: true }, .05).power, 0);
});

test('fires: thermal reach grows with strike size and fuel decides what burns', async () => {
  const { ignitionChance } = await import('../src/disaster/effects.js');
  const at = (d, kind = 'block', state = 2, pressure = .3) => ({ entity: { x: d, z: 0 }, arch: { kind }, state, pressure });
  const kecil = { x: 0, z: 0, crater: 19 }, besar = { x: 0, z: 0, crater: 49 }, raksasa = { x: 0, z: 0, crater: 102 };
  assert.ok(ignitionChance(at(200), besar) > ignitionChance(at(200), kecil));
  assert.ok(ignitionChance(at(400), raksasa) > ignitionChance(at(400), besar));
  assert.ok(ignitionChance(at(60, 'heritage'), kecil) > ignitionChance(at(60, 'curtain'), kecil));
  assert.equal(ignitionChance(at(10, 'statue'), raksasa), 0);
  assert.equal(ignitionChance(at(10, 'plaza'), raksasa), 0);
  assert.equal(ignitionChance(at(10), { ...raksasa, water: true }), 0);
  assert.ok(ignitionChance(at(300, 'block', 3, 1), kecil) > ignitionChance(at(300, 'block', 2, 1), kecil), 'collapse adds ignition');
  for (let d = 1; d < 2000; d += 37) assert.ok(ignitionChance(at(d, 'heritage', 4, 5), raksasa) <= .92);
});

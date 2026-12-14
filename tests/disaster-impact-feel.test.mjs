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

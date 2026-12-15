import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seedThermal, advanceColumn, circulate } from '../src/disaster/nuclear-cloud.js';
import { DISASTERS } from '../src/disaster/simulation.js';

function simulate(size, rain = 0) {
  const e = { ...DISASTERS[size], x: 0, y: 0, z: 0, time: 0, seed: 11, strength: 1 };
  const sprites = [];
  const c = seedThermal(e, false, () => { const p = { life: e.lifetime }; sprites.push(p); return p; }, () => {});
  const weather = x => { x.wx = 6; x.wz = 0; x.rain = rain; };
  const shear = () => .8;
  const samples = [];
  for (let tick = 1; tick * .25 <= e.lifetime; tick++) {
    const t = tick * .25;
    advanceColumn(c, t, .25, tick, weather, shear);
    const head = c.capY + c.minor;
    const headR = c.wide * .57 + .5 * c.minor;
    samples.push({
      t, head, headR, domeHold: c.domeHold, roll: c.roll, stemR: c.stemR, glow: c.glow,
      layer: c.ringY, hole: c.ringIn, out: c.ringOut, on: c.ringOn, mass: c.ringMass,
      evap: c.ringEvap, bulge: c.ringBulge, white: c.collarWhite, dx: c.collarDX, source: c.source,
    });
  }
  return { e, c, sprites, samples, weather, shear };
}

// 1) Blazing hemispherical detonation dome holds ground zero with zero stem before buoyant lift-off.
// 2) Tight pileus cap forms snugly over the rising head (never a giant 900m saucer), punches through
//    into a bounded vortex collar, advects with layer wind shear, and thermodynamically vaporizes!
for (const size of ['localized', 'regional']) test(`${size}: blazing dome holds before stem, pileus stays tight, collar vaporizes`, () => {
  const { e, c, sprites, samples, weather, shear } = simulate(size, 0);
  const collar = sprites.filter(p => p.event.collar);
  assert.ok(collar.length > 8);

  // Early phase: glowing hemispherical detonation dome holds without prematurely growing a stem.
  const early = samples.find(s => s.t === 1.0);
  assert.ok(early.domeHold > .95, `fireball dome should hold blazing at t=1s (${early.domeHold})`);
  assert.equal(early.roll, 0, 'toroidal roll-up must not start at t=1s');
  assert.equal(early.stemR, 0, 'stem must not sprout underneath while fireball dome is grounded');
  assert.ok(early.glow >= .99, 'fireball dome stays at peak incandescence');

  // Mid phase: buoyant lift-off transitions cleanly into toroidal mushroom + stem.
  const lifted = samples.find(s => s.t === 8.0);
  assert.ok(lifted.domeHold < .05 && lifted.roll > .85 && lifted.stemR > 20, 'clean buoyant lift-off & stem suction');

  // Condensation collar lifecycle: tight pileus -> punch-through -> bounded vortex skirt -> vaporization!
  const formed = samples.find(s => s.on > 0);
  const peak = samples.reduce((a, b) => b.mass > a.mass ? b : a, samples[0]);
  const punched = samples.find(s => s.hole > 20);
  const maxRatio = Math.max(...samples.filter(s => s.on > .05).map(s => s.out / Math.max(1, s.headR)));
  const vanished = samples.find(s => formed && s.t > peak.t + 2 && s.on < .01 && s.mass < .01);

  assert.ok(formed, 'condensation pileus forms as head nears humid layer');
  assert.ok(formed.head < formed.layer, 'forms above the rising head, not below it');
  assert.equal(formed.hole, 0, 'starts as unbroken tight pileus veil');
  assert.ok(formed.out <= formed.headR * 1.05, `initial pileus must be tight, not a wide saucer (${formed.out.toFixed(1)} vs headR ${formed.headR.toFixed(1)})`);
  assert.ok(samples.some(s => s.bulge > 5), 'rising head domes the pileus upward before punching through');
  assert.ok(punched && punched.t > formed.t + 1.5, 'head punches cleanly through the pileus');
  assert.ok(peak.mass > .45, `collar condenses visibly before vaporizing (peak mass ${peak.mass})`);
  assert.ok(maxRatio < 1.65, `vortex collar stays proportional, never a >2x Saturn ring (max out/headR=${maxRatio.toFixed(2)})`);
  assert.ok(vanished, 'condensation collar must thermodynamically vaporize completely');
  assert.ok(vanished.t < e.lifetime * .55, `collar vaporizes well before mushroom dies (${vanished.t}s / ${e.lifetime}s)`);
  assert.ok(vanished.dx > formed.dx + 15, 'evaporating collar genuinely advects downwind with layer wind shear');
  assert.ok(samples.filter(s => s.on > 0).every(s => s.white === 1), 'atmospheric water condensate, never fire');

  // Fallback sprites stay bounded & fade cleanly to 0 intensity once vaporized.
  for (const p of collar) { p.age = vanished.t + 2; circulate(p, .25, 99999, weather, shear, false); }
  for (const p of collar) {
    assert.ok(p.intensity < .01, 'vaporized collar sprites fade cleanly to zero');
    const r = Math.hypot(p.x - e.x - p.vy, p.z - e.z - p.vz);
    assert.ok(r >= c.ringIn - 1 && r <= c.ringOut + 1, 'sprite inside annulus bounds');
  }
});

test('humid/rainy air sustains the condensation collar longer than dry air before vaporization', () => {
  const dry = simulate('localized', 0);
  const wet = simulate('localized', 0.45);
  const dryEnd = dry.samples.find(s => s.t > 12 && s.mass < .02)?.t ?? 999;
  const wetEnd = wet.samples.find(s => s.t > 12 && s.mass < .02)?.t ?? 999;
  assert.ok(wetEnd > dryEnd + 6, `humid air must sustain condensation longer (dry=${dryEnd}s, wet=${wetEnd}s)`);
});

test('nukeShell clamps graze >= 0 before pow() so pole-on center pixels never emit GLSL NaN', () => {
  const src = fs.readFileSync(new URL('../src/post/dust-wake.js', import.meta.url), 'utf8');
  const idx = src.indexOf('vec3 nukeShell(');
  const body = src.slice(idx, src.indexOf('\n}', idx) + 2);
  assert.match(body, /float\s+graze\s*=\s*clamp\(\s*1\.\s*-\s*abs\(/, 'nukeShell must clamp graze into [0, 1]');
  assert.match(body, /graze\s*>\s*1e-4\s*\?\s*pow\(graze/, 'nukeShell must guard pow() against zero/negative graze');
});

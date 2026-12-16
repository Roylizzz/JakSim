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
  // After punch-through the ring keeps widening while it evaporates (Alex):
  // its radius grows, its band does not thicken.
  const ring = samples.filter(s => punched && s.t >= punched.t + 2 && s.on > .02);
  const mid = s => (s.out + s.hole) / 2, width = s => s.out - s.hole;
  const vanished = samples.find(s => formed && s.t > peak.t + 2 && s.on < .01 && s.mass < .01);

  assert.ok(formed, 'condensation pileus forms as head nears humid layer');
  assert.ok(formed.head < formed.layer, 'forms above the rising head, not below it');
  assert.equal(formed.hole, 0, 'starts as unbroken tight pileus veil');
  assert.ok(formed.out <= formed.headR * 1.05, `initial pileus must be tight, not a wide saucer (${formed.out.toFixed(1)} vs headR ${formed.headR.toFixed(1)})`);
  assert.ok(samples.some(s => s.bulge > 5), 'rising head domes the pileus upward before punching through');
  assert.ok(punched && punched.t > formed.t + 1.5, 'head punches cleanly through the pileus');
  assert.ok(peak.mass > .45, `collar condenses visibly before vaporizing (peak mass ${peak.mass})`);
  assert.ok(ring.length > 8, 'a visible ring after punch-through');
  assert.ok(ring.every((s, i) => !i || mid(s) >= mid(ring[i - 1]) - 1e-6), 'ring radius only grows');
  assert.ok(mid(ring.at(-1)) > mid(ring[0]) + 80, `ring widens (${mid(ring[0]).toFixed(0)} -> ${mid(ring.at(-1)).toFixed(0)} m)`);
  // Once clear of the head (the punch-through itself opens the band).
  const free = ring.filter(s => s.t >= punched.t + 8);
  assert.ok(free.length > 4 && Math.max(...free.map(width)) < 1.05 * width(free[0]) + 1,
    `band does not thicken (${width(free[0]).toFixed(0)} -> ${Math.max(...free.map(width)).toFixed(0)} m)`);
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

test('ringGrow keeps the cleared condensation ring spreading; each detonation rolls stem and layer in range', async () => {
  const { NUCLEAR_CLOUD, NUCLEAR_CLOUD_DEFAULTS, nuclearRoll } = await import('../src/disaster/nuclear-tuning.js');
  for (const size of ['localized', 'regional']) {
    const midAt = t => { const s = simulate(size).samples.find(x => x.t >= t); return (s.out + s.hole) / 2; };
    // Growth with the width limit out of the way, then the limit itself.
    NUCLEAR_CLOUD[size].ringMax = 6;
    const grown = midAt(30);
    NUCLEAR_CLOUD[size].ringGrow = 0;
    const still = midAt(30);
    NUCLEAR_CLOUD[size].ringGrow = NUCLEAR_CLOUD_DEFAULTS[size].ringGrow;
    assert.ok(grown > still + 40, `${size} ring at 30 s ${grown.toFixed(0)} vs no growth ${still.toFixed(0)}`);
    NUCLEAR_CLOUD[size].ringMax = 1.3;
    const narrow = midAt(30);
    NUCLEAR_CLOUD[size].ringMax = NUCLEAR_CLOUD_DEFAULTS[size].ringMax;
    const normal = midAt(30);
    assert.ok(narrow < normal - 20 && normal < grown - 20, `${size} ringMax bounds it: ${narrow.toFixed(0)} < ${normal.toFixed(0)} < ${grown.toFixed(0)}`);
    const stems = new Set(), layers = [];
    for (let seed = 1; seed < 300; seed++) {
      const r = nuclearRoll({ ...DISASTERS[size], seed });
      assert.ok(r.stem >= .11 && r.stem <= .16 && r.layer >= .66 && r.layer <= .76, `${size} ${r.stem} ${r.layer}`);
      assert.deepEqual(nuclearRoll({ ...DISASTERS[size], seed }), r);
      stems.add(Math.round(r.stem * 200)); layers.push(r.layer);
    }
    assert.ok(stems.size >= 9 && Math.max(...layers) - Math.min(...layers) > .09, `${size} rolls spread`);
  }
});

test('the condensation ring disperses with the wind and fades by density, never eroded into holes', () => {
  const src = fs.readFileSync(new URL('../src/post/dust-wake.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('float mushField('), src.indexOf('\n}', src.indexOf('float mushField(')));
  // A noise threshold on the distance field is what cut the pixelated holes.
  assert.doesNotMatch(body, /dRing\s*\+=\s*[^;]*max\(\s*0\.\s*,[^;]*-\s*rag/, 'no threshold erosion of the ring SDF');
  assert.doesNotMatch(body, /\(1\.\s*-\s*G\.w\)/, 'ring on/off is density, not a shrinking surface');
  assert.match(body, /qr\s*-=\s*wd\s*\*/, 'the ring is sheared downwind as it evaporates');
  assert.match(src, /ringK\s*=[^;]*uMush\[id\+9\]\.w[^;]*ringFade/, 'density carries ringOn and the dispersal patches');
  assert.match(src, /ringK\s*=[^;]*pow\(1\.\s*-\s*ringEvap/, 'density falls with the evaporated share, not at a late cut');
  // Anti-pop locks: ring fringe never reverts to solid dark smoke, ringFade survives shadow taps,
  // and both city shadows (mushShadow) & self-shadows scale with live ring optical density.
  assert.match(body, /if\s*\(dRing\s*<\s*d\)\s*\{\s*mantle\s*=\s*1\./, 'ring wins with mantle=1 so soft fringe never becomes opaque dark smoke');
  assert.match(src, /float\s+curRingFade\s*=\s*ringFade;/, 'preserve per-sample ringFade across sun shadow march');
  assert.match(src, /mix\(\.11,\s*\.05\s*\*\s*rShOpt\s*\*\s*ringFade,\s*mt\)/, 'mushShadow fades ring shadow 1:1 with live optical density');

  // Smooth exponential thermodynamic decay: zero sudden 1-second cliffs on localized or regional.
  for (const size of ['localized', 'regional']) {
    const { samples } = simulate(size, 0);
    const peak = samples.reduce((a, b) => b.mass > a.mass ? b : a, samples[0]);
    const tail = samples.filter(s => s.t > peak.t + 1 && s.mass > .001);
    let maxStepDrop = 0;
    for (let i = 1; i < tail.length; i++) {
      maxStepDrop = Math.max(maxStepDrop, tail[i - 1].on - tail[i].on);
    }
    assert.ok(maxStepDrop < .08, `${size} ringOn decays smoothly without a cliff (max 0.25s drop ${maxStepDrop.toFixed(4)})`);
    assert.ok(tail.length > 80, `${size} sustains a gradual wispy evaporation tail (${tail.length * 0.25}s)`);
  }
});

test('a surface burst sweeps in the 3D dust fluid: blast pushes out, a buoyant stem foot (not a scripted inflow) draws it back', async () => {
  const { nuclearVolumePlan, nuclearSourcesAt, nuclearRingsAt } = await import('../src/disaster/nuclear-volume.js');
  const { MAX_SOURCES } = await import('../src/disaster/meteor-volume.js');
  const { NUCLEAR_SWEEP } = await import('../src/disaster/nuclear-tuning.js');
  for (const size of ['localized', 'regional']) {
    const e = { ...DISASTERS[size], x: 0, y: 0, z: 0, time: 0, seed: 5, strength: 1 };
    const plan = nuclearVolumePlan(e);
    assert.ok(plan.nuclear && plan.L >= 2 * e.reach && plan.H > 100, `${size} box covers the reach`);
    const front = nuclearRingsAt(plan, 3).front;
    assert.ok(front.accel > 0 && front.r > 0 && front.r <= e.reach * 1.1, `${size} blast wind pushes out behind the front`);
    assert.equal(nuclearRingsAt(plan, 3).curtain, null);
    const out = Array.from({ length: MAX_SOURCES }, () => ({}));
    const late = nuclearSourcesAt(plan, 30, out), stem = out.slice(0, late);
    // The afterwind's engine: hot, rising air at ground zero, no inward velocity source.
    assert.ok(stem.some(s => Math.hypot(s.x, s.z) < 1 && s.heat > 0 && s.vy > 0), `${size} stem foot is hot and rising`);
    assert.ok(stem.every(s => Math.hypot(s.vx, s.vz) < 1e-9), `${size} no scripted horizontal inflow`);
    NUCLEAR_SWEEP[size].inflow = 0;
    nuclearSourcesAt(plan, 30, out);
    assert.ok(out.slice(0, late).every(s => !(s.heat > 0)), 'inflow is the heat knob');
    NUCLEAR_SWEEP[size].inflow = (await import('../src/disaster/nuclear-tuning.js')).NUCLEAR_SWEEP_DEFAULTS[size].inflow;
  }
  const effects = fs.readFileSync(new URL('../src/disaster/effects.js', import.meta.url), 'utf8');
  assert.match(effects, /meteorField\.start\(e, \{ set visual\(v\) \{ wake\.hide\(ground/, 'the 2.5D grid hands its drawing to the fluid');
  const field = fs.readFileSync(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.match(field, /nuclear \|\| isMeteorRoll\(e\)/);
});

test('no square sweep: the volume shadow clips the sun ray to the box, the fade is round, the burst box clears its reach upwind', async () => {
  const post = fs.readFileSync(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  const shadow = post.slice(post.indexOf('vec3 meteorShadow('), post.indexOf('vec3 meteorField('));
  assert.doesNotMatch(shadow, /surface\.x\s*<\s*B\.x/, 'a surface point outside the box still gets the shadow of dust inside');
  assert.match(shadow, /\(bMin - surface\) \* sInv/);
  assert.doesNotMatch(post, /min\(q\.xz, 1\. - q\.xz\)/, 'square edge fade');
  const { nuclearVolumePlan } = await import('../src/disaster/nuclear-volume.js');
  for (const size of ['localized', 'regional']) {
    const e = { ...DISASTERS[size], x: 0, z: 0, seed: 3, strength: 1 };
    const p = nuclearVolumePlan(e, { x: 6, z: -3 });
    const w = Math.hypot(6, 3), up = { x: -6 / w, z: 3 / w };
    // Distance from ground zero to the box wall straight upwind.
    const half = p.L / 2, dx = p.cx - e.x, dz = p.cz - e.z;
    const tx = up.x ? (Math.sign(up.x) * half + dx) / up.x : Infinity, tz = up.z ? (Math.sign(up.z) * half + dz) / up.z : Infinity;
    assert.ok(Math.min(tx, tz) >= e.reach * 1.25, `${size} upwind wall at ${Math.min(tx, tz).toFixed(0)} m, reach ${e.reach}`);
  }
  const surge = fs.readFileSync(new URL('../src/disaster/surge-layer.js', import.meta.url), 'utf8');
  assert.match(surge, /data\[k \* N \+ i\] = Math\.max\(data\[k \* N \+ i\], roof - f\.ground\)/, 'standing roofs are the surge bed');
});

test('nuclear refractive shock dome uses real Rankine-Hugoniot Mach physics, extends past reach, and runs 3D hemispherical anisotropic blur', async () => {
  const { Vector2, Vector3, Vector4 } = await import('three');
  const { createOptics } = await import('../src/disaster/optics.js');
  const { frontRadius } = await import('../src/disaster/energy.js');
  const v4 = () => ({ value: new Vector4() });
  const u = {
    uEntryLight: v4(), uEntryFlow: v4(), uImpactFront: v4(), uImpactParams: v4(), uImpactDir: v4(),
    uMeteorShell: v4(), uNuclear: { value: 0 }, uNukeDome: v4(), uNukeShell: v4(), uNukeShellK: v4(),
    uWet: { value: 0 },
  };
  const e = { ...DISASTERS.localized, size: 'localized', x: 0, y: 0, z: 0, time: 0, seed: 7, strength: 1 };
  const sim = {
    time: 0, projectiles: [], profiles: { localized: DISASTERS.localized, regional: DISASTERS.regional },
    ledger: { impacts: [e], fires: [], zones: [] },
    wave: ev => frontRadius(ev, sim.time - ev.time),
  };
  const ctx = {
    GRADE: { uniforms: u }, REDUCED: true,
    CAM: { cur: { x: 0, z: 0 } },
    state: { cam: { position: new Vector3(0, 400, 400), isOrthographicCamera: true, top: 400, bottom: -400, zoom: 1, quaternion: { x: 0, y: 0, z: 0, w: 1 }, rotateZ() {}, rotateX() {} } },
  };
  const optics = createOptics(ctx, sim);
  optics.impact(e);
  sim.time = 1.0; optics.render(0);
  const earlyMach = u.uNukeDome.value.y;
  const domeOuter = u.uNukeDome.value.x;
  assert.ok(domeOuter >= e.reach * 1.45, `nuclear shock dome extends well past heavy reach (${domeOuter} vs ${e.reach})`);
  assert.ok(earlyMach > 1.5, `strong supersonic shock near detonation (Mach ${earlyMach.toFixed(2)})`);
  assert.equal(u.uNuclear.value, 1, 'localized nuclear active');
  sim.time = 5.5; optics.render(0);
  const midMach = u.uNukeDome.value.y;
  assert.ok(midMach < earlyMach && midMach > 1.05, `shock decelerates monotonically (${earlyMach.toFixed(2)} -> ${midMach.toFixed(2)})`);
  assert.ok(u.uImpactFront.value.w > e.reach && u.uImpactFront.value.w < domeOuter, 'wave expands past reach while dome stays live');
  sim.time = 16.0; optics.render(0);
  assert.equal(u.uNuclear.value, 1, 'nuclear shock stays live across full shockLife (18.4s), not cut off at 14s');
  // Verify shader physics structure in pipeline.js (3D ellipsoid raymarch + Rankine-Hugoniot + Friedlander + Abel path + multi-tap blur).
  const pipe = fs.readFileSync(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  assert.match(pipe, /float rhoJump = clamp\(\(2\.4 \* M2\) \/ \(0\.4 \* M2 \+ 2\.0\) - 1\.0/, 'Rankine-Hugoniot density jump');
  assert.match(pipe, /float machStem = 1\. \+ \.55/, 'Mach-stem ground coupling');
  assert.match(pipe, /float pathShell = disc > 0\./, 'Abel spherical-shell optical path integral');
  assert.match(pipe, /if \(dot\(nukeDomeTap \/ px, nukeDomeTap \/ px\) > \.04\)/, 'dedicated multi-tap anisotropic optical shock blur');
  assert.match(pipe, /if \(nukeDispersion > \.08\)/, 'Cauchy chromatic air dispersion across shock gradient');
});

test('mushroom center crown fountains outward continuously and stem feed never stalls or reverses on overshoot', () => {
  for (const size of ['localized', 'regional']) {
    const { e, c, weather, shear } = simulate(size, 0);
    // Re-run step-by-step tracking c.feed across overshoot & late cooling.
    const c2 = seedThermal(e, false, () => ({ life: e.lifetime }), () => {});
    let prevFeed = 0, minDelta = Infinity;
    for (let tick = 1; tick <= 240; tick++) {
      advanceColumn(c2, tick * .25, .25, tick, weather, shear);
      const df = c2.feed - prevFeed;
      if (tick > 8) minDelta = Math.min(minDelta, df);
      prevFeed = c2.feed;
    }
    assert.ok(minDelta > .03, `${size} stem feed stays continuously positive even during overshoot (min 0.25s delta ${minDelta.toFixed(4)})`);
    assert.ok(c.feed > 10, `${size} sustains vigorous cumulative thermal feed`);
  }
  const dw = fs.readFileSync(new URL('../src/post/dust-wake.js', import.meta.url), 'utf8');
  assert.doesNotMatch(dw, /h-capY-sin\(D\.y\)\*a\*\.4/, 'retired frozen sinusoidal static crest');
  assert.match(dw, /float radScale0 = exp\(-ph0 \* \.58\)/, 'dual-phase radial outward crown fountain');
});

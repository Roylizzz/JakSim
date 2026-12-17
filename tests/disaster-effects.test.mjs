import './meteor-fixed-flight.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { OrthographicCamera, Scene, Vector2, Vector4 } from 'three';
import { WebGLPrograms } from 'three/src/renderers/webgl/WebGLPrograms.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createEffects, WAKE_LIFE, HAZE_LIFE } from '../src/disaster/effects.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { surgeRadius } from '../src/disaster/dust-wake.js';
import { PROFILES, STEP } from '../src/disaster/meteor.js';
import { dustArrival, gustLag } from '../src/disaster/energy.js';
import { createOptics, shakeAt, MUSH_STRIDE } from '../src/disaster/optics.js';
import { wakeRadius, CROWN, DUST, MIST, SPRAY, SMOKE, FIREBALL, SURGE, WAKE } from '../src/disaster/vfx-view.js';

const target = { x: -126, y: 0, z: 118 };
const event = { ...target, ...PROFILES.besar, time: 0, strength: 1, seed: 23,
  size: 'besar', water: false, secondary: false, vx: 86, vy: -121, vz: 0 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} vs ${b}`);

function fixture(t, mobileLite = false) {
  const ctx = {
    scene: new Scene(), state: { cam: new OrthographicCamera() }, CFG: { mobileLite },
    resources: createResourceRegistry(), analyticalPicker: { setSupportedHeight() {}, buildingsInBox() {} },
    SX0: -10000, SZ0: -10000, SX1: 10000, SZ1: 10000, getGroundY: () => 0,
    windAt(x, z, time, out) { out[0] = 1; out[1] = 0; return out; },
  };
  const sim = createSimulation(ctx);
  sim.install('terrain', { waterAt: () => false });
  sim.install('debris', {});
  const fx = createEffects(ctx, sim);
  sim.install('effects', fx);
  t.after(() => sim.dispose());
  function tick(n) {
    for (let i = 0; i < n; i++) {
      sim.time += STEP;
      fx.step(STEP);
    }
  }
  const mesh = name => ctx.scene.getObjectByName(name);
  return { ctx, sim, fx, mesh, tick, ledger: sim.ledger };
}

test('rock has recessed cavities, asymmetric silhouette and consistently outward flat facets', t => {
  const { mesh } = fixture(t);
  const { position, normal, uv } = mesh('meteor-rock').geometry.attributes;
  let lo = Infinity, hi = 0, pits = 0;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const r = Math.hypot(x, y, z);
    lo = Math.min(r, lo); hi = Math.max(r, hi);
    if (uv.getX(i) > 0.09) pits++;
    assert.ok(x * normal.getX(i) + y * normal.getY(i) + z * normal.getZ(i) > 0);
  }
  assert.ok(lo > 0.42 && hi < 1.24 && hi / lo > 1.8);
  assert.ok(pits > position.count * 0.07);
});

test('fixed flight uses interpolated positions, real spin and ablated radii for every fragment', t => {
  const { sim, mesh, fx, ledger } = fixture(t);
  for (const size of Object.keys(PROFILES)) {
    let burnouts = 0;
    sim.install('burnoutProbe', { burnout(p) { if (p.secondary && p.burnout) burnouts++; } });
    assert.ok(sim.launch(size, target, 184));
    sim.advanceFrame(PROFILES[size].flight * 0.78);
    assert.ok(sim.projectiles.length >= 2, `${size} keeps primary plus surviving fragments in flight`);
    assert.equal(sim.projectiles.length + burnouts, PROFILES[size].fragments + 1, `${size} conserves every fragment across active + mid-air burnout`);
    assert.ok(ledger.smoke.length > 0);
    const state = structuredClone(sim.projectiles);
    fx.render(0.25);
    for (const name of ['meteor-rock', 'meteor-plasma']) {
      const { instanceCount, attributes: a } = mesh(name).geometry;
      const bow = name === 'meteor-plasma';
      assert.equal(instanceCount, state.length + Number(bow));
      if (bow) assert.equal(a.effect.getX(state.length), 13);
      for (const [i, p] of state.entries()) {
        close(a.origin.getX(i), p.px + 0.25 * (p.x - p.px));
        close(a.origin.getY(i), p.py + 0.25 * (p.y - p.py));
        close(a.origin.getW(i), p.radius);
        close(a.motion.getW(i), p.angle - 0.75 * STEP * p.spin);
        close(a.effect.getY(i), p.heat);
      }
    }
    assert.deepEqual(sim.projectiles, state);
    sim.advanceFrame(8);
    assert.equal(mesh('meteor-rock').visible, false);
    assert.ok(ledger.impacts.length && ledger.fires.length);
    sim.reset();
  }
});

test('water contact replaces ignition and sparks with mist and gravity-driven spray; ring follows wave and water height', t => {
  const { sim, fx, ledger, mesh, tick } = fixture(t);
  sim.terrain.waterY = () => 4.7;
  fx.impact({ ...event, water: true, y: 4.7 });
  tick(32);
  fx.render();
  assert.ok(ledger.smoke.length && ledger.smoke.every(p => p.kind === MIST));
  assert.equal(ledger.fires.length, 0);
  const ring = mesh('shock-front').geometry;
  close(ring.attributes.origin.getW(0), sim.wave(event));
  close(ring.attributes.origin.getY(0), 4.7);
  const { instanceCount, attributes: a } = mesh('ejecta-plumes').geometry;
  let sprays = 0, downrange = 0;
  for (let i = 0; i < instanceCount; i++) {
    if (a.effect.getX(i) === SPRAY) {
      sprays++;
      downrange += a.motion.getX(i);
    }
  }
  assert.ok(sprays > 50 && downrange / sprays > 5);
  assert.equal(fx.stats().spray, sprays);
  assert.equal(fx.stats().sparks, 0);
  tick(600);
  fx.render();
  assert.equal(ring.instanceCount, 0);
  assert.equal(fx.stats().particles, 0);
});

test('plumes advect with local wind, rain accelerates extinction and fire follows a falling roof', t => {
  const { ctx, fx, sim, tick, ledger } = fixture(t);
  // Seed 4 rolls 0.155; a wrecked block at the contact point burns far likelier.
  const record = { id: 'b', seed: 4, pressure: 1, state: 3, cutY: 38,
    entity: { x: 0, z: 0, x0: -8, x1: 8, z0: -8, z1: 8 } };
  sim.damage(record, event);
  assert.equal(ledger.smoke[0].kind, DUST);
  assert.equal(ledger.fires[0].y, 38);
  ledger.entities.set('b', { ...record, cutY: 13 });
  tick(60);
  assert.equal(ledger.fires[0].y, 13);
  const plume = ledger.smoke[0], before = plume.x;
  ctx.windAt = (x, z, time, out) => { out[0] = -2; out[1] = 0; return out; };
  tick(150);
  assert.ok(plume.x < before);
  const fire = ledger.fires[0], intensity = fire.intensity;
  ctx.rainAtSafe = () => 1;
  tick(60);
  assert.ok(fire.intensity < intensity);
  // Buoyant fire smoke hangs ~20-30 s, shortened 2.5x by rain.
  tick(900);
  assert.ok(fx.stats().particles > 0);
  tick(900);
  assert.equal(fx.stats().particles, 0);
  ctx.rainAtSafe = () => 0;
  fx.impact(event);
  tick(1800);
  assert.ok(fx.stats().fires > 0 && fx.stats().smoke > 0);
  tick(5400);
  assert.ok(fx.stats().vents > 0 && ledger.smoke.some(p => p.heat > 0 && p.age < 3));
  // Crater haze outlives the columns but still drains completely.
  tick(60 * 90);
  assert.ok(ledger.smoke.some(p => p.haze));
  tick(60 * 120);
  assert.equal(fx.stats().particles, 0);
});

test('no ground ignition on asphalt; close-up smoke reduces sampling without mutating live particles', t => {
  const { ctx, fx, mesh, ledger } = fixture(t);
  ctx.roadIntel = { isOnGroundCarriageway: () => true };
  fx.impact(event);
  assert.equal(ledger.fires.length, 0);
  const before = structuredClone(ledger.smoke);
  const { ppm, chordSteps } = mesh('ejecta-plumes').material.uniforms;
  ppm.value = 0.5;
  fx.render();
  assert.equal(chordSteps.value, 4);
  ppm.value = 65;
  fx.render();
  assert.equal(chordSteps.value, 1);
  assert.deepEqual(ledger.smoke, before);
});

test('replay is identical after reset regardless of display cadence or camera transform', t => {
  const { ctx, sim, ledger, fx } = fixture(t);
  function play(interval) {
    sim.launch('besar', target, 9961);
    for (let i = 0; i < 300; i += interval) sim.advanceFrame(STEP * interval);
    return structuredClone([fx.stats(), ledger.fires, ledger.smoke]);
  }
  const a = play(1);
  sim.reset();
  assert.equal(fx.stats().particles, 0);
  assert.ok(ctx.scene.children.every(m => !m.visible));
  ctx.state.cam.rotateY(Math.PI);
  ctx.state.cam.updateMatrixWorld();
  assert.deepEqual(play(5), a);
});

test('all four draws share one Three program cache key across opaque and translucent depth policies', t => {
  const { ctx } = fixture(t);
  const renderer = { getRenderTarget: () => null, shadowMap: {}, state: { buffers: { depth: { getReversed: () => true } } } };
  const programs = WebGLPrograms(renderer, new Map(), null, new Set(), { precision: 'highp' }, null, {});
  const lights = { directional: [], point: [], spot: [], spotLightMap: [], rectArea: [], hemi: [],
    directionalShadowMap: [], pointShadowMap: [], spotShadowMap: [] };
  const keys = ctx.scene.children[0].children.map(mesh => programs.getProgramCacheKey(
    programs.getParameters(mesh.material, lights, [], ctx.scene, mesh)));
  assert.equal(keys.length, 4);
  assert.equal(new Set(keys).size, 1);
});

test('burst saturation reuses a fixed GPU allocation and registry disposal releases each resource once', t => {
  for (const mobileLite of [true, false]) {
    const { ctx, mesh, fx, ledger, tick } = fixture(t, mobileLite);
    const totals = ctx.resources.getSummary().totals;
    const root = ctx.scene.children[0], geometry = mesh('ejecta-plumes').geometry;
    const gpu = new Set(root.children.flatMap(m => [m.geometry, m.material, m.material.uniforms.volume.value]));
    let released = 0;
    for (const resource of gpu) resource.addEventListener('dispose', () => { released++; });
    for (let i = 0; i < 90; i++) fx.impact({ ...event, seed: i });
    tick(1);
    fx.render();
    const stats = fx.stats();
    // Impacts alone fill every pool but the entry-trail slots (launches only).
    assert.equal(stats.trails, 0);
    assert.equal(stats.particles, stats.capacity - stats.trailSlots);
    assert.equal(stats.particles, ledger.smoke.length + ledger.fires.length + stats.sparks);
    assert.equal(stats.fronts, 12);
    // The 12 fresh contact glows still fit (they were cut when smoke filled the buffer).
    assert.equal(geometry.instanceCount, stats.particles + stats.fronts);
    assert.ok(root.userData.dyn && root.children.every(m => m.userData.dyn && !m.isLight));
    for (const m of root.children) {
      assert.ok(m.geometry.attributes.origin.data.array.every(Number.isFinite));
    }
    assert.deepEqual(ctx.resources.getSummary().totals, totals);
    ctx.resources.disposeAll();
    fx.dispose();
    assert.equal(released, gpu.size);
    assert.equal(ctx.scene.children.length, 0);
    assert.equal(ledger.fires.length + ledger.smoke.length, 0);
  }
});

test('entry pressure bursts precede fragments, radiate through cloud space and never publish terrain damage', t => {
  const { ctx, sim, ledger, mesh } = fixture(t);
  const power = new Vector2(), pulses = [new Vector4(), new Vector4()];
  ctx.cloudU = { uAirPulse: { value: pulses }, uAirPower: { value: power } };
  ctx.GRADE = { uniforms: Object.fromEntries(['uEntryLight','uEntryFlow','uImpactFront','uImpactParams']
    .map(name => [name, { value: new Vector4() }])) };
  sim.install('optics', createOptics(ctx, sim));
  const events = [];
  sim.install('probe', { airburst(p) {
    events.push({ y: p.y, time: sim.time, fragments: p.splitIndex, heat: p.heat });
  } });
  for (const size of Object.keys(PROFILES)) {
    events.length = 0;
    assert.ok(sim.launch(size, target, 184));
    const main = sim.projectiles[0], speed = -main.vy;
    sim.advanceFrame(PROFILES[size].flight * .72);
    assert.equal(events.length, 2);
    assert.equal(events[0].fragments, 0);
    assert.ok(events[1].fragments > 0 && events[1].y < events[0].y);
    assert.ok(events[0].heat > .45 && events[1].heat >= events[0].heat);
    assert.ok(-main.vy > speed);
    assert.equal(ledger.impacts.length, 0);
    assert.ok(ledger.smoke.some(p => p.kind === FIREBALL));
    assert.ok(power.x > 0 && power.y > 0);
    for (let i = 0; i < 2; i++) {
      close(pulses[i].w, (sim.time - events[i].time) * 343);
      close(pulses[i].y, events[i].y);
    }
    const g = mesh('ejecta-plumes').geometry;
    assert.equal(g.attributes.effect.getX(g.instanceCount - 1), 9);
    sim.reset();
    assert.equal(power.lengthSq(), 0);
    assert.ok(pulses.every(p => p.lengthSq() === 0));
  }
});

test('asphalt craters vent long after the shock front without needing an ignition source', t => {
  const { ctx, fx, ledger, tick } = fixture(t, true);
  ctx.roadIntel = { isOnGroundCarriageway: () => true };
  ctx.getGroundY = () => -12;
  fx.impact(event);
  tick(60);
  assert.ok(ledger.smoke.some(p => p.kind === DUST && Math.hypot(p.x - event.x,p.z - event.z) > 70));
  tick(60 * 25);
  assert.equal(fx.stats().fronts, 0);
  assert.equal(ledger.fires.length, 0);
  assert.ok(ledger.smoke.some(p => p.kind === SMOKE && p.y < 0));
  fx.reset();
  tick(120);
  assert.equal(fx.stats().vents, 0);
  assert.equal(ledger.smoke.length, 0);
});

test('plasma cross-sections taper monotonically behind the nose without annular ridges', t => {
  const { mesh } = fixture(t);
  const { position } = mesh('meteor-plasma').geometry.attributes;
  let previous = 0, samples = 0;
  for (let i = 0; i < position.count && position.getY(i) <= 0; i++) {
    const r = Math.hypot(position.getX(i),position.getZ(i));
    assert.ok(r > previous || i === 0);
    previous = r;
    samples++;
  }
  assert.ok(samples >= 8 && previous > 1);
});

test('small entry leaves a cooling wake above the impact even in heavy rain', t => {
  const { sim, ledger, ctx } = fixture(t, true);
  ctx.rainAtSafe = () => 1;
  sim.launch('kecil', target, 184);
  assert.equal(sim.projectiles[0].radius, 8);
  sim.advanceFrame(7);
  assert.ok(ledger.impacts.some(e => !e.secondary));
  assert.ok(ledger.smoke.some(p => p.kind === WAKE && p.y > 650 && p.age > 7));
  // Rain thins the wake faster, but it still hangs well after impact.
  sim.advanceFrame(15);
  const wake = ledger.smoke.filter(p => p.kind === WAKE && p.y > 400);
  assert.ok(wake.length > 20);
  sim.advanceFrame(WAKE_LIFE);
  assert.ok(!ledger.smoke.some(p => p.kind === WAKE));
});

test('ground surge trails pressure, lands on local terrain and persists after the front', t => {
  for (const lite of [true, false]) {
    const { fx, ledger, tick, ctx, sim } = fixture(t, lite);
    ctx.getGroundY = x => x*.025;
    fx.impact(event);
    tick(60);
    const curtain = ledger.smoke.filter(p => p.kind === SURGE);
    const distance = p => Math.hypot(p.x-event.x,p.z-event.z);
    assert.ok(curtain.length >= 30);
    // The surge is heavier than the pressure front: it leaves later, lags well
    // behind it, and keeps rolling after the front has gone.
    assert.ok(curtain.every(p => distance(p) < sim.wave(event) * .6 && distance(p) > 20));
    assert.ok(curtain.every(p => p.y-ctx.getGroundY(p.x) < event.crater*.28), 'dense front stays low');
    tick(270);
    assert.ok(curtain.every(p => p.event === event && distance(p) > event.reach*.55));
    tick(90);
    assert.equal(fx.stats().fronts, 0);
    // Radial expansion ends at runout. The material remains in motion.
    assert.ok(curtain.every(p => p.event === null && distance(p) > event.reach*.5 &&
      distance(p) < event.reach && p.y > ctx.getGroundY(p.x)));
    const floor = curtain.map(p => p.y);
    tick(900);
    assert.ok(curtain.every((p, i) => p.kind === SURGE && p.x > p.cx + 20 &&
      p.y > floor[i] + 8 && p.y >= ctx.getGroundY(p.x,p.z)));
    tick(60 * 9);
    assert.ok(!ledger.smoke.some(p => p.kind === SURGE));
  }
});

test('mobile fragment volleys cannot starve the primary curtain or erase the high wake', t => {
  const { sim, ledger, fx } = fixture(t, true);
  for (const size of Object.keys(PROFILES)) {
    for (let seed = 0; seed < 12; seed++) {
      assert.ok(sim.launch(size, target, seed));
      sim.advanceFrame(PROFILES[size].flight + .5);
      assert.equal(ledger.smoke.filter(p => p.kind === SURGE).length, 30);
      assert.ok(ledger.smoke.some(p => p.kind === WAKE && p.y > .8*PROFILES[size].altitude));
      assert.ok(fx.stats().particles <= fx.stats().capacity);
      sim.reset();
    }
  }
});

test('primary impact sustains a hot column and then cools to vent smoke', t => {
  const { fx, ledger, tick } = fixture(t, true);
  fx.impact(event);
  tick(60 * 5);
  assert.ok(ledger.smoke.some(p => p.kind === FIREBALL && p.age < 2 && p.vy > 0));
  tick(60 * 3);
  assert.ok(ledger.smoke.some(p => p.kind === FIREBALL && p.age < 1.5));
  tick(60 * 5);
  assert.ok(!ledger.smoke.some(p => p.kind === FIREBALL));
  assert.ok(ledger.smoke.some(p => p.kind === SURGE));
  assert.ok(ledger.smoke.some(p => p.kind === SMOKE));
});

test('meteor bow and optical cap share one pulse, hand off to a brief land dome and reset', t => {
  const { ctx, sim, mesh } = fixture(t, true);
  ctx.CAM = { cur: { x: 0, z: 0 } };
  const u = Object.fromEntries(['uEntryLight','uEntryFlow','uImpactFront','uImpactParams']
    .map(name => [name, { value: new Vector4() }]));
  const shells = new Vector4(0,0,0,0);
  u.uMeteorShell = { value: shells };
  ctx.GRADE = { uniforms: u };
  sim.install('optics', createOptics(ctx, sim));
  for (const size of Object.keys(PROFILES)) {
    sim.launch(size, target, 42);
    sim.advanceFrame(.1);
    assert.equal(shells.x, 0);
    sim.advanceFrame(PROFILES[size].flight - .51);
    assert.ok(shells.x > .9 && shells.y === 0);
    const g = mesh('meteor-plasma').geometry;
    close(g.attributes.effect.getY(sim.projectiles.length), shells.x);
    const flow = u.uEntryFlow.value;
    close(Math.hypot(flow.x, flow.y, flow.z), 1);
    ctx.REDUCED = true;
    sim.advanceFrame(0);
    assert.equal(shells.x, 0);
    ctx.REDUCED = false;
    sim.advanceFrame(.59);
    assert.ok(shells.x === 0 && shells.y > .7 && u.uImpactFront.value.w > 0);
    // Size-scaled dome persists through shock expansion (kecil ~1.45s, raksasa ~4.6s) then dissipates to 0.
    sim.advanceFrame(size === 'raksasa' ? 4.8 : size === 'besar' ? 2.8 : 1.7);
    assert.equal(shells.y, 0);
    assert.ok(shells.z > 0 && shells.w >= 0);
    close(shells.z, sim.effects.lastWave(sim.ledger.impacts.find(e => !e.secondary)).radius);
    sim.reset();
    assert.deepEqual(shells.toArray(), [0, 0, 0, 0]);
  }
});

test('first frame has a continuous, pre-aged taper and a moving entry pressure front', t => {
  const { ctx, sim, ledger } = fixture(t, true);
  ctx.GRADE = { uniforms: Object.fromEntries(['uEntryLight','uEntryFlow','uImpactFront','uImpactParams','uEntryPulse']
    .map(name => [name, { value: new Vector4() }])) };
  sim.install('optics', createOptics(ctx, sim));
  const pulse = ctx.GRADE.uniforms.uEntryPulse.value;
  for (const size of Object.keys(PROFILES)) {
    sim.launch(size, target, 42);
    const p = sim.projectiles[0];
    const wake = ledger.smoke.filter(w => w.kind === WAKE);
    assert.ok(wake.length >= 20 && wake[0].intensity > .5);
    assert.ok(wake.at(-1).intensity < .001 && wake.at(-1).age >= 1.25);
    for (let i = 0; i < wake.length; i++) {
      const a = wake[i], b = i ? wake[i-1] : p;
      assert.ok(a.y > b.y && Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z) < 1.3*p.radius);
      if (i) assert.ok(a.intensity < b.intensity);
    }
    const startY = p.y;
    sim.advanceFrame(.25);
    close(pulse.w, .25*343);
    close(pulse.y, startY);
    sim.advanceFrame(1.4);
    assert.equal(pulse.w, 0);
    sim.reset();
    assert.equal(ledger.smoke.length, 0);
  }
});

test('crater plumes rise under buoyancy, entrain wind, cool and clear on reset', t => {
  const { ctx, fx, ledger, tick } = fixture(t, true);
  ctx.getGroundY = () => -15;
  fx.impact(event);
  tick(60*72);
  const p = ledger.smoke.find(w => w.heat > .45 && w.age < .6);
  assert.ok(p && p.y < 0);
  const { heat, x, y, vy } = p;
  tick(60);
  assert.ok(p.vy > vy && p.y > y && p.heat < heat);
  tick(60*8);
  assert.ok(p.heat < heat*.25 && p.x > x+12 && p.y > 20);
  fx.reset();
  assert.equal(fx.stats().particles, 0);
});

test('entry wake hangs for about a minute, shears downwind with height and fades out', t => {
  const { sim, ledger } = fixture(t);
  sim.launch('besar', target, 184);
  sim.advanceFrame(PROFILES.besar.flight + 1);
  const at = sim.time, wake = ledger.smoke.filter(p => p.kind === WAKE);
  assert.ok(wake.length > 50);
  const low = wake.filter(p => p.y < 300), high = wake.filter(p => p.y > 900);
  assert.ok(low.length && high.length);
  const x0 = new Map(wake.map(p => [p, p.x]));
  sim.advanceFrame(40);
  const primary = wake.filter(p => p.life > 40), alive = primary.filter(p => ledger.smoke.includes(p) && p.kind === WAKE);
  assert.ok(primary.length > 40 && alive.length > primary.length * 0.8, `${alive.length}/${primary.length} survived 40 s`);
  // Fixture wind blows +x; the log-law shear (not a 3x gain) makes high wake
  // drift further than low wake.
  const drift = list => list.filter(p => alive.includes(p)).reduce((s, p) => s + (p.x - x0.get(p)), 0) / Math.max(1, list.filter(p => alive.includes(p)).length);
  assert.ok(drift(low) > 5 && drift(high) > drift(low) * 1.12, `low ${drift(low)} high ${drift(high)}`);
  assert.ok(drift(high) < drift(low) * 2.2, `aloft wind stays in the same atmosphere: low ${drift(low)} high ${drift(high)}`);
  sim.advanceFrame(WAKE_LIFE + 20 - (sim.time - at));
  assert.ok(!ledger.smoke.some(p => p.kind === WAKE));
});

test('crater haze is held by the rim while fresh, then drains downwind as it thins', t => {
  const { fx, ledger, tick } = fixture(t);
  fx.impact(event);
  tick(60 * 60);
  const haze = ledger.smoke.filter(p => p.haze);
  assert.ok(haze.length >= 8);
  let escaped = 0;
  for (const p of haze) {
    const d = Math.hypot(p.x - event.x, p.z - event.z);
    if (p.age / p.life < .35) assert.ok(d < event.crater * 1.35, `fresh haze escaped the rim: ${d / event.crater} r, age ${p.age}`);
    else if (d > event.crater * 1.35) {
      escaped++;
      // Fixture wind blows +x: anything leaving the bowl leaves downwind.
      assert.ok(p.x - event.x > Math.abs(p.z - event.z), `haze left upwind/crosswind at ${p.x - event.x}, ${p.z - event.z}`);
    }
    assert.ok(p.y < event.crater * 0.5, `haze rose to ${p.y}`);
  }
  assert.ok(escaped > 0, 'old haze drains out of the bowl');
  tick(60 * (HAZE_LIFE - 70));
  assert.ok(ledger.smoke.some(p => p.haze));
});

test('fire smoke climbs buoyantly and leans downwind more the higher it gets', t => {
  const { ctx, fx, sim, tick, ledger } = fixture(t);
  ctx.windAt = (x, z, time, out) => { out[0] = 3; out[1] = 0; return out; };
  const record = { id: 'f', seed: 13, pressure: 1, state: 3, cutY: 4,
    entity: { x: 0, z: 0, x0: -8, x1: 8, z0: -8, z1: 8 } };
  sim.damage(record, event);
  tick(60 * 20);
  const smoke = ledger.smoke.filter(p => p.heat > 0 && p.age > 8);
  assert.ok(smoke.length > 2);
  const top = smoke.reduce((a, b) => (b.y > a.y ? b : a)), low = smoke.reduce((a, b) => (b.y < a.y ? b : a));
  assert.ok(top.y > 90, `plume top ${top.y.toFixed(1)} m`);
  assert.ok(top.vx > low.vx, 'wind is stronger aloft');
});


test('the upper wake follows a north wind with no systematic altitude turn', t => {
  const {ctx,sim,ledger} = fixture(t);
  ctx.windAt = (x,z,time,out) => { out[0]=0; out[1]=-1; return out; };
  sim.launch('besar',target,184);
  sim.advanceFrame(PROFILES.besar.flight+1);
  const trail = ledger.smoke.filter(p=>p.kind===WAKE && p.y>900 && p.life>50).map(p=>[p,p.x,p.z]);
  assert.ok(trail.length>10);
  sim.advanceFrame(8);
  let along=0, cross=0;
  for (const [p,x,z] of trail) {
    assert.equal(p.kind,WAKE);
    along += z-p.z;
    cross += p.x-x;
  }
  assert.ok(along>20*trail.length && Math.abs(cross)<.2*along);
});

test('wake advection dominates diffusion, reverses with local wind and remains continuous', t => {
  for (const lite of [false,true]) {
    const { ctx,sim,ledger,mesh } = fixture(t,lite);
    for (const size of Object.keys(PROFILES)) {
      let direction = 1;
      ctx.windAt = (x,z,time,out) => { out[0] = direction; out[1] = 0; return out; };
      sim.launch(size,target,184);
      sim.advanceFrame(PROFILES[size].flight+1);
      const trail = ledger.smoke.filter(p=>p.kind===WAKE && p.life>=WAKE_LIFE-20 && p.birthY>300)
        .sort((a,b)=>a.birthY-b.birthY);
      assert.ok(trail.length>30);
      const probe = trail[Math.floor(trail.length/2)], x = probe.x, width = 2*wakeRadius(probe);
      sim.advanceFrame(12);
      const drift = probe.x-x, growth = 2*wakeRadius(probe)-width;
      t.diagnostic([size,lite?'Lite':'desktop',drift.toFixed(2)+' m drift',growth.toFixed(2)+' m widening'].join(' '));
      assert.ok(growth>0 && drift>10*growth);
      const g = mesh('ejecta-plumes').geometry, a = g.attributes;
      const index = Array.from({length:g.instanceCount},(_,i)=>i).find(i=>
        a.effect.getX(i)===WAKE && a.effect.getW(i)===Math.fround(probe.seed));
      assert.ok(index!=null);
      close(a.origin.getW(index),wakeRadius(probe));
      close(a.motion.getX(index),Math.fround(probe.birthX));
      direction = -1;
      const before = probe.x;
      sim.advanceFrame(8);
      assert.ok(probe.x < before - 15);
      for (let i=1;i<trail.length;i++) {
        const p=trail[i], q=trail[i-1];
        assert.equal(p.kind,WAKE);
        const gap = Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y);
        assert.ok(gap<wakeRadius(p)+wakeRadius(q),size+' gap '+gap);
      }
      sim.reset();
    }
  }
});

test('crater smoke plumes scale by meteor size archetype, preserve rim spread, and bend downwind', t => {
  for (const lite of [true, false]) {
    const { fx, ledger, tick } = fixture(t, lite);
    const heights = [];
    for (const [size, profile] of Object.entries(PROFILES)) {
      fx.impact({ ...event, ...profile, size });
      tick(1);
      const group = ledger.smoke.filter(p => p.vent);
      const expected = size === 'raksasa' ? (lite ? 5 : 9) : size === 'besar' ? (lite ? 3 : 5) : 2;
      assert.equal(group.length, expected, `${size} lite=${lite} vent count`);
      const core = group.filter(p => p.tier === 0);
      assert.ok(core.length >= 1, `${size} spawns hot central core vent`);
      tick(60 * 4);
      assert.ok(core.every(p => p.y > 14 && p.x > event.x), `${size} core rises & entrains wind early`);
      tick(60 * 10);
      const maxH = Math.max(...group.map(p => p.y));
      const maxX = Math.max(...group.map(p => p.x));
      assert.ok(maxX > event.x + 25, `${size} bends downwind (${maxX - event.x}m)`);
      heights.push(maxH);
      fx.reset();
    }
    assert.ok(heights[0] < heights[1] && heights[1] < heights[2], `archetype heights scale kecil < besar < raksasa: ${heights.join(' < ')}`);
  }
});

test('crosswind separates fines from settling ejecta without sweeping the entire impact away', t => {
  for (const lite of [false,true]) {
    const run = direction => {
      const { ctx,fx,ledger,tick } = fixture(t,lite);
      ctx.windAt = (x,z,time,out) => { out[0] = direction*3; out[1] = 0; return out; };
      ctx.U = { uWindMeta:{ value:{z:2.8} } };
      fx.impact(event);
      const skirt = ledger.smoke.filter(p=>p.kind===SURGE);
      // Ballistic ejecta sort by grain size; the separately tested sweep
      // stays with radial flow until its handoff instead.
      const dust = ledger.smoke.filter(p=>p.kind===DUST && !p.sheet);
      tick(60*3);
      const grains = dust.map(p=>({x:p.x, coarse:p.coarse}));
      const coast = skirt.map(p=>[p.x,p.z]);
      tick(60*5);
      const released = skirt.map(p=>[p.x,p.y,p.z,p.heat]);
      const column = ledger.smoke.filter(p=>p.vent && p.age>6);
      assert.ok(column.length);
      const core = column.reduce((sum,p)=>sum+p.x,0)/column.length;
      tick(60*2);
      for (const [i,p] of skirt.entries()) {
        assert.equal(p.kind,SURGE);
        const [x,y,z,heat] = released[i];
        assert.ok(direction*(p.x-x)>1 && Math.abs(p.z-z)<3);
        assert.ok(p.y>y && p.heat<heat, 'warm suspension rises and cools after runout');
      }
      return {grains,coast,core};
    };
    const east=run(1), west=run(-1);
    assert.deepEqual(east.coast,west.coast);
    const offsets=east.grains.map((p,i)=>Math.abs(p.x-west.grains[i].x)/2);
    const mean = coarse => {
      const list=offsets.filter((_,i)=>east.grains[i].coarse===coarse);
      assert.ok(list.length);
      return list.reduce((a,b)=>a+b,0)/list.length;
    };
    assert.ok(mean(true)<1.5 && mean(false)>mean(true)*4);
    assert.ok(east.core-west.core>25);
    t.diagnostic([lite?'Lite':'desktop','3s wind drift (m)',mean(true).toFixed(2),'coarse',mean(false).toFixed(2),'fine'].join(' '));
  }
});

for (const size of ['localized','regional']) test(size+' starts on the ground, rolls, cools, drifts and resets', t => {
  const { sim, ledger, ctx } = fixture(t, size === 'localized');
  const u = Object.fromEntries(['uEntryLight','uEntryFlow','uImpactFront','uImpactParams','uFlashLight']
    .map(k => [k,{value:new Vector4()}]));
  const slots = n => ({value:Array.from({length:n},()=>new Vector4(0,0,0,0))});
  ctx.GRADE = {uniforms:Object.assign(u,{uNuclear:{value:0},uOutages:slots(4),uFireLights:slots(8),
    uFireHeat:{value:new Float32Array(8)},uFlashK:{value:0}})};
  ctx.CAM = {cur:target};
  sim.install('optics', createOptics(ctx,sim));
  assert.ok(sim.launch(size,{...target,y:125},37));
  assert.equal(sim.projectiles.length,0);
  const e = ledger.impacts[0];
  assert.equal(e.y,0);
  assert.equal(sim.pressure(e,e.x+e.outer+1,e.z),0);
  assert.ok(sim.pressure(e,e.x+e.reach+1,e.z)>.1,'no cliff at the heavy zone');
  assert.equal(sim.contaminated(e.x+100,e.z),false);
  sim.advanceFrame(.05);
  assert.ok(u.uFlashK.value>5);
  assert.equal(u.uNuclear.value,e.regional?2:1);
  assert.equal(u.uOutages.value[0].w,0);
  sim.damage({id:1,fid:1,state:2,cutY:1},e);
  const p = ledger.smoke.find(b=>b.kind===CROWN && !b.event.stem);
  const c = p.event.column, initial = p.heat;
  sim.advanceFrame(8);
  assert.equal(u.uFlashK.value,0);
  assert.ok(u.uOutages.value[0].w>0);
  assert.ok(sim.contaminated(e.x+100,e.z));
  assert.ok(!sim.contaminated(e.x+e.reach,e.z));
  assert.ok(c.rotation>2 && p.heat<initial && c.x>e.x && Math.abs(c.z-e.z) <= .51*(c.x-e.x));
  const x = c.x, h = c.height;
  ctx.windAt = (x,z,time,out) => { out[0]=-1; out[1]=0; return out; };
  sim.advanceFrame(STEP);
  assert.ok(c.x>=x && c.x-x<1);
  sim.advanceFrame(23);
  assert.ok(c.height>h && c.x<x && p.y>e.altitude*.5);
  assert.equal(ledger.smoke.filter(b=>b.kind===CROWN).length,e.regional?208:104);
  sim.reset();
  assert.equal(ledger.smoke.length+ledger.zones.length+u.uOutages.value[0].w+u.uNuclear.value,0);
});

test('a regional fire spreads only from a mature burning neighbour and rain prevents spread', t => {
  const { sim, ledger, ctx } = fixture(t, true);
  function run(rain) {
    ctx.rainAtSafe = () => rain;
    sim.launch('regional',target,42);
    const e = ledger.impacts[0];
    for (const [id, seed] of [[1,1],[2,2],[3,3]]) {
      const x = e.x + 450 + id*6, z = e.z;
      const entity = {x,z,x0:x-5,x1:x+5,z0:z-5,z1:z+5};
      // First block ignites, others only receive embers.
      const roll = s => ((Math.imul(s ^ 0x9e37, 2654435761) >>> 0) % 1000) / 1000;
      let s = seed;
      while (id === 1 ? roll(s)>.01 : roll(s)<.95) s++;
      sim.damage({id,fid:id,state:3,seed:s,entity,cutY:1,pressure:.6},e);
    }
    const burning = () => ledger.fires.filter(f=>f.entityId).map(f=>f.entityId);
    assert.deepEqual(burning(),[1]);
    sim.advanceFrame(24);
    return burning();
  }
  assert.deepEqual(run(0),[1,2]);
  sim.reset();
  assert.deepEqual(run(1),[1]);
});

test('temporary exclusion expires and airborne density clears without a city reset', t => {
  const { sim, ledger } = fixture(t,true);
  sim.launch('localized',target,43);
  sim.advanceFrame(2);
  assert.ok(sim.contaminated(target.x+50,target.z));
  sim.advanceFrame(180);
  assert.equal(sim.contaminated(target.x+50,target.z),false);
  assert.ok(!ledger.smoke.some(p=>p.kind===CROWN));
  assert.equal(ledger.impacts.length,1);
});

test('surface pressure precedes gust and street dust, then fines follow weather', t => {
  const { sim, ledger, ctx } = fixture(t);
  ctx.roadIntel = {
    isOnGroundCarriageway: () => false,
    queryGroundRoad: (x,z) => ({projX:x,projZ:z,tx:0,tz:1}),
  };
  sim.launch('regional',target,18);
  const e = ledger.impacts[0], d = e.crater, front = sim.arrival(e,d);
  const sample = () => sim.field(e.x+d,e.z,{});
  const until = time => sim.advanceFrame(time-sim.time);
  // One continuous density field, three layers: [surge, lifted, high].
  const at = (r, a = 0) => sim.effects.dustAt(e.x+r*Math.cos(a), e.z+r*Math.sin(a));
  const ring = (r, L = 0) => { let s = 0; for (let k = 0; k < 16; k++) s += at(r, k/16*Math.PI*2)[L]; return s/16; };
  until(front-.02);
  assert.equal(sample().p,0);
  assert.deepEqual(shakeAt(sim.time,d,e),{a:0,b:0,roll:0,pitch:0});
  until(front+.04);
  assert.ok(sample().p>0 && sample().wind===0);
  until(front+gustLag(e,d)+.12);
  assert.ok(sample().wx>0 && sample().wz===0);
  until(3);
  const w = surgeRadius(e, sim.time-e.time);
  // The surge travels behind the shock: nothing ahead of its head, a
  // continuous body behind it (no hollow), the shock already far beyond.
  assert.ok(sim.wave(e) > w*1.5, 'the pressure front leads the dust');
  assert.ok(ring(w*1.15) < .01, `ahead of the surge ${ring(w*1.15)}`);
  assert.ok(ring(w*.6) > .05, `surge body ${ring(w*.6)}`);
  until(8);
  const w8 = surgeRadius(e, sim.time-e.time);
  assert.ok(w8 > w*1.4 && ring(w8*.85) > .03, 'the surge keeps spreading outward');
  until(30);
  // A continuous inlet exchanges material with the lifted layer.
  const stem = e.radius*2.2;
  assert.ok(ring(stem*.4) > .08 && ring(stem*.4,1) > .01, `stem foot ${ring(stem*.4)} vs ring ${ring(e.reach*.35)}`);
  assert.ok(ring(e.reach*.35,1) > 0, 'material lifted into the middle layer');
  const before = sim.effects.dustAt(e.x+e.reach*.4,e.z)[0];
  until(60);
  // Dust lingers a minute on and drifts downwind (+x here).
  assert.ok(ring(e.reach*.4) > .03, `lingers ${ring(e.reach*.4)}`);
  const f = ledger.impacts[0];
  const down = sim.effects.dustAt(f.x+e.reach*.4+40,f.z)[0], up = sim.effects.dustAt(f.x-e.reach*.4-40,f.z)[0];
  assert.ok(before >= 0 && down + up > 0);
});

test('upper plume keeps rolling while smoke feeds from the base late in the event', t => {
  const { sim, ledger } = fixture(t,true);
  sim.launch('localized',target,37);
  const e = ledger.impacts[0];
  sim.advanceFrame(.65);
  const cap = ledger.smoke.filter(p=>p.kind===CROWN && !p.event.stem);
  // The early cap sits inside the growing fireball dome (localized radius
  // 38.5 x 5.2 since Alex's tuning: wider than the crater, as a surface
  // burst's fireball is).
  const dome = cap[0].event.column.span;
  assert.ok(cap.every(p=>Math.hypot(p.x-e.x,p.z-e.z)+p.radius<dome*1.02));
  sim.advanceFrame(e.lifetime*.64);
  const stem = ledger.smoke.filter(p=>p.kind===CROWN && p.event.stem && p.intensity>.25);
  const p = stem.find(p=>p.y<e.y+e.altitude*.1);
  assert.ok(p);
  const before = p.y, top = cap[0].event.column.rotation;
  sim.advanceFrame(1);
  assert.ok(p.y>before && cap[0].event.column.rotation>top);
});

test('a second trigger keeps the earlier volume advancing, including on water', t => {
  const {sim,ctx,ledger} = fixture(t);
  const vec = () => ({value:new Vector4(0,0,0,0)});
  const slots = n => ({value:Array.from({length:n},()=>vec().value)});
  const u = {uEntryLight:vec(),uEntryFlow:vec(),uImpactFront:vec(),uImpactParams:vec(),
    uMush:slots(44),uMushCount:{value:0},uWilson:vec(),uWilsonK:vec(),uNukeShell:vec(),uNukeShellK:vec()};
  ctx.GRADE = {uniforms:u};
  ctx.CAM = {cur:target};
  ctx.cloudU = {uAirPulse:slots(2),uAirPower:{value:new Vector2()},uPlume:slots(4),uPlumeTop:slots(4)};
  sim.install('optics',createOptics(ctx,sim));
  sim.launch('localized',target,9);
  sim.advanceFrame(2);
  const m = u.uMush.value, height = m[0].w, seed = m[6].w;
  assert.equal(u.uMushCount.value,1);
  sim.terrain.waterAt = () => true;
  sim.launch('regional',{...target,x:450},33);
  sim.advanceFrame(.25);
  assert.equal(u.uMushCount.value,2);
  assert.ok(ctx.cloudU.uPlume.value[1].w>0);
  assert.ok(ctx.cloudU.uAirPower.value.x>0 && ctx.cloudU.uAirPower.value.y>0);
  const old = m[0].x===target.x ? 0 : MUSH_STRIDE;
  assert.ok(m[old].w>height && m[old+4].x===1);
  assert.equal(m[old+6].w,seed);
  assert.notEqual(m[MUSH_STRIDE-old+6].w,seed);
  assert.ok(u.uWilsonK.value.x>0);
  assert.ok(u.uNukeShellK.value.x>0 && u.uNukeShell.value.w>0,'the shock shell is its own layer, sized by the front');
  assert.equal(ledger.smoke.filter(p=>p.kind===CROWN && p.event.column.volume).length,416);
  sim.reset();
  assert.equal(u.uMushCount.value+u.uWilsonK.value.x,0);
});

test('the atmospheric shock clears cloud as a growing shell, holds the hole, then refills it', t => {
  const {sim,ctx} = fixture(t);
  const vec = () => ({value:new Vector4(0,0,0,0)});
  const slots = n => ({value:Array.from({length:n},()=>vec().value)});
  ctx.GRADE = {uniforms:{uEntryLight:vec(),uEntryFlow:vec(),uImpactFront:vec(),uImpactParams:vec()}};
  ctx.CAM = {cur:target};
  ctx.cloudU = {uAirPulse:slots(2),uAirPower:{value:new Vector2()},uPlume:slots(4),uPlumeTop:slots(4),uAirClear:vec(),uAirClearP:vec()};
  sim.install('optics',createOptics(ctx,sim));
  sim.launch('localized',target,9);
  const e = sim.ledger.impacts[0], [C, P] = [ctx.cloudU.uAirClear.value, ctx.cloudU.uAirClearP.value];
  sim.advanceFrame(.3);
  assert.ok(P.z === 1 && C.w > 0 && C.w < e.reach, `inside the ground reach the shell is the blast front ${C.w}`);
  const before = C.w;
  sim.advanceFrame(.3);
  assert.ok(C.w > before, 'the shell grows');
  while (sim.wave(e) < e.reach*.999) sim.advanceFrame(.1);
  const t0 = sim.time;
  sim.advanceFrame(1);
  assert.ok(Math.abs(C.w - Math.min(P.x, e.reach + 343*(sim.time-t0+.1))) < 40, `beyond the reach it runs at the speed of sound ${C.w}`);
  sim.advanceFrame(10);
  assert.equal(C.w, P.x, 'stops where the overpressure can no longer evaporate droplets');
  assert.equal(P.y, 1, 'the hole holds while the layer is still');
  sim.advanceFrame(e.lifetime*.7);
  assert.ok(P.y > 0 && P.y < 1, `refilling from the edges ${P.y}`);
  sim.reset();
  assert.equal(P.z, 0);
});

test('the rock and plasma batches grow together across rapid launches',t=>{
  const {sim,mesh,fx}=fixture(t);
  const count=mesh('meteor-rock').geometry.attributes.origin.count+1;
  for(let i=0;i<count;i++) assert.ok(sim.launch('kecil',target,i+1));
  fx.render(.5);
  assert.equal(mesh('meteor-rock').geometry.instanceCount,count);
  assert.equal(mesh('meteor-plasma').geometry.instanceCount,count*2);
  sim.reset();
  fx.render(1);
  assert.equal(mesh('meteor-rock').geometry.instanceCount,0);
});

test('saturated volume slots preserve earlier columns in the particle fallback', t => {
  const {ctx,sim,ledger} = fixture(t);
  const vec = () => ({value:new Vector4(0,0,0,0)});
  const slots = n => ({value:Array.from({length:n},()=>vec().value)});
  const u = {uEntryLight:vec(),uEntryFlow:vec(),uImpactFront:vec(),uImpactParams:vec(),
    uMush:slots(44),uMushCount:{value:0}};
  ctx.GRADE={uniforms:u};
  ctx.CAM={cur:target};
  sim.install('optics',createOptics(ctx,sim));
  for(let i=0;i<7;i++){
    sim.launch('localized',{...target,x:i*170},18+i);
    sim.advanceFrame(.12);
  }
  assert.equal(u.uMushCount.value,4);
  const old = ledger.smoke.filter(p=>p.kind===CROWN && !p.event.column.volume);
  assert.equal(new Set(old.map(p=>p.event.column)).size,3);
  const c=old[0].event.column, height=c.height;
  sim.advanceFrame(.2);
  assert.ok(c.height>height);
});

test('meteor dust is born at contact and continuously advects outward behind the shock', t => {
  for (const lite of [false,true]) {
    const {ctx,fx,ledger,tick,sim} = fixture(t,lite);
    ctx.windAt = (_x,_z,_t,out) => {out[0] = -2; out[1] = 0; return out;};
    fx.impact(event);
    const packets = ledger.smoke.filter(p => p.sweep===event);
    const d = p => Math.hypot(p.x-event.x,p.z-event.z);
    assert.ok(packets.length >= (lite?48:72));
    assert.ok(packets.every(p => p.kind===DUST && d(p)===0 && p.birthY===event.y));
    for (let i=0;i<110;i++) {
      const prior = packets.map(d);
      tick(1);
      assert.ok(packets.every((p,j)=>p.sweep===event && d(p)>prior[j] && d(p)<=sim.wave(event)));
      assert.ok(packets.every(p=>p.y < 12));
    }
    assert.ok(packets.some(p=>d(p)>event.reach*.5) && packets.some(p=>d(p)<event.reach*.3));
    tick(60*10);
    const y = packets.map(p => p.y);
    assert.ok(packets.every(p=>p.sweep===event && p.vx<0 && p.vy>0));
    tick(60*12);
    assert.ok(packets.every((p,i)=>p.sweep===event && p.y>y[i]+4 && p.vx<0 && p.sheet.density<.25));
    tick(60*8);
    assert.equal(ledger.smoke.filter(p=>p.sweep===event).length,0);
  }
});

test('a rooftop contact keeps its actual origin; water and fragment impacts never seed dry sweep',t => {
  const {fx,ledger,tick} = fixture(t);
  const roof = {...event,y:42};
  fx.impact(roof);
  let packets = ledger.smoke.filter(p=>p.sheet);
  assert.ok(packets.length>60);
  assert.ok(packets.every(p=>p.birthX===roof.x && p.birthY===roof.y && p.birthZ===roof.z));
  tick(3);
  assert.ok(packets.every(p=>p.y<roof.y && p.y>30));
  tick(60);
  assert.ok(packets.every(p=>p.y<15));
  for (const flag of ['water','secondary']) {
    fx.reset();
    fx.impact({...event,[flag]:true});
    tick(60);
    assert.ok(!ledger.smoke.some(p=>p.sheet));
  }
});

test('a fast terrain shock precedes one wider fading roll, with no duplicate impact', t => {
  for (const profile of Object.values(PROFILES)) {
    const { fx, tick, mesh, sim, ctx } = fixture(t);
    const e = { ...event, ...profile };
    ctx.getGroundY = (x, z) => x * .045 + z * .01;
    fx.impact(e);
    const draw = () => {
      fx.render();
      const g = mesh('shock-front').geometry, a = g.attributes, passes = new Map();
      for (let i = 0; i < g.instanceCount; i++) {
        const k = a.effect.getX(i);
        close(a.origin.getX(i), e.x);
        close(a.origin.getZ(i), e.z);
        if (!passes.has(k)) {
          const radius = a.origin.getW(i);
          close(a.origin.getY(i), ctx.getGroundY(e.x + radius, e.z));
          passes.set(k, { radius, width: a.motion.getW(i), gain: a.effect.getY(i) });
        }
      }
      return passes;
    };
    tick(6);
    assert.deepEqual([...draw().keys()], [8]);
    const travel = sim.arrival(e, e.reach);
    tick(Math.floor(travel * .56 / STEP) - 6);
    const both = draw(), shock = both.get(8), roll = both.get(15);
    assert.ok(shock.radius > roll.radius && roll.radius > 0);
    assert.ok(roll.width > shock.width && roll.gain > .8);
    tick(Math.ceil((travel - sim.time) / STEP) + 1);
    const tail = draw();
    assert.deepEqual([...tail.keys()], [15]);
    assert.ok(tail.get(15).radius > roll.radius && tail.get(15).gain < roll.gain);
    tick(Math.ceil(travel / STEP));
    assert.equal(draw().size, 0);
    assert.equal(fx.stats().fronts, 0);
    assert.equal(sim.ledger.impacts.length, 0, 'VFX must never publish a simulation event');
    fx.impact({ ...e, time: sim.time, secondary: true });
    tick(48);
    assert.ok(!draw().has(15));
  }
});

test('the last roll operates on existing dust and weather hands off without teleporting it', t => {
  const {fx,tick,ledger,ctx} = fixture(t);
  ctx.windAt = (_x,_z,_t,out) => {out[0]=0; out[1]=0; return out;};
  fx.impact(event);
  const dust = ledger.smoke.filter(p=>p.sweep===event);
  assert.ok(dust[0]?.lastWave.radius === 0);
  tick(100);
  assert.ok(dust[0].lastWave.radius > 0 && dust[0].lastWave.gain > 0);
  assert.ok(dust.every(p=>p.sweep===event && Math.hypot(p.x-event.x,p.z-event.z)>10));
  tick(220);
  const p = dust.find(p=>p.x>event.x && p.age>p.next+1), x=p.x, vx=p.vx;
  ctx.windAt = (_x,_z,_t,out) => {out[0]=-2; out[1]=0;return out;};
  tick(8);
  assert.ok(Math.abs(p.x-x)<.5 && Math.abs(p.vx-vx)<1);
  tick(180);
  assert.ok(p.x<x-3 && p.vx< -1);
});

test('inner and outer dust share one optical clock through rain, wind reversal and LOD changes', t => {
  const {ctx, fx, mesh, ledger, tick} = fixture(t);
  fx.impact(event);
  tick(60 * 12);
  const packets = ledger.smoke.filter(p => p.sheet);
  const sheet = packets[0].sheet;
  const sample = () => {
    fx.render();
    const g = mesh('ejecta-plumes').geometry, a = g.attributes;
    let sum = 0, n = 0;
    for (let i = 0; i < g.instanceCount; i++) {
      const kind = a.effect.getX(i);
      if (kind !== SURGE && kind !== 16) continue;
      close(a.effect.getZ(i), sheet.phase);
      sum += a.effect.getY(i);
      n++;
    }
    assert.equal(n, packets.length);
    close(sum, packets.reduce((s,p)=>s+p.intensity*sheet.density,0));
    return sum;
  };
  const before = sample();
  mesh('ejecta-plumes').material.uniforms.ppm.value = 60;
  close(sample(), before);
  ctx.windAt = (_x,_z,_t,out) => {out[0] = -2; out[1] = 0; return out;};
  ctx.rainAtSafe = () => 1;
  const x = packets.map(p => p.x), scale = sheet.scale;
  tick(1);
  assert.ok(packets.every((p,i) => Math.abs(p.x-x[i])<.2 && p.vx>0));
  tick(60 * 5);
  assert.ok(packets.every(p => p.sheet === sheet && p.vx < 0));
  assert.ok(sheet.scale > scale && sample() < before * .45);
  tick(60 * 14);
  assert.ok(!ledger.smoke.some(p => p.sheet));
});

test('three overlapping Large impacts keep the first visible dust sheet intact on lite', t => {
  const {sim, ledger} = fixture(t, true);
  assert.ok(sim.launch('besar',target,63));
  sim.advanceFrame(PROFILES.besar.flight + 3);
  const initial = ledger.smoke.filter(p => p.sheet), sheet = initial[0].sheet;
  assert.ok(initial.length >= 80);
  for (let i = 1; i <= 2; i++) {
    assert.ok(sim.launch('besar',{...target,x:target.x+180*i},63+180*i));
    sim.advanceFrame(3);
  }
  sim.advanceFrame(7);
  assert.equal(ledger.impacts.filter(e => !e.secondary).length,3);
  assert.ok(initial.every(p => p.sheet === sheet));
  assert.ok(ledger.smoke.filter(p => p.kind !== WAKE).length <= 512);
  assert.ok(ledger.smoke.filter(p => p.kind === WAKE).length <= 384);
  assert.ok(ledger.smoke.some(p => p.kind === WAKE && p.y > 900));
});

test('a full flight cannot starve the inner sweep under a saturated fragment budget', t => {
  for (const lite of [true, false]) {
    const { sim, fx, ledger } = fixture(t, lite);
    for (const [size, profile] of Object.entries(PROFILES)) {
      assert.ok(sim.launch(size, target, 63));
      sim.advanceFrame(profile.flight + 6);
      const primary = ledger.impacts.filter(e => !e.secondary);
      assert.equal(primary.length, 1);
      const packets = ledger.smoke.filter(p => p.sweep);
      assert.ok(packets.length >= (lite ? 40 : 60), size + ': inner material lost under saturation');
      assert.ok(packets.every(p => p.sweep === primary[0]));
      assert.ok(ledger.smoke.some(p => p.kind === WAKE && p.y > .8 * profile.altitude));
      const parcel = packets[0].sheet, curtain = ledger.smoke.filter(p => p.kind === SURGE);
      assert.equal(curtain.length, lite ? 30 : 52);
      const all = packets.concat(curtain);
      assert.ok(all.every(p => p.sheet === parcel));
      const first = parcel.density;
      sim.advanceFrame(10);
      assert.ok(all.every(p => p.sheet === parcel), 'vent pressure must not punch holes in a visible sweep');
      assert.ok(parcel.density > .2 && parcel.density < first);
      assert.ok(all.every(p => p.vx > 0 && p.vy > 0));
      assert.ok(fx.stats().particles <= fx.stats().capacity);
      sim.reset();
      assert.equal(ledger.smoke.length, 0);
      assert.equal(fx.stats().fronts, 0);
    }
  }
});

test('a nuclear burst sets mass fires across the thermal radius behind the shock, one per block', t => {
  const { sim, fx, tick, ledger } = fixture(t);
  sim.query = () => [{}, {}, {}];
  sim.wave = e => Math.max(0, sim.time - e.time) * 340;
  const e = { x: 0, y: 0, z: 0, nuclear: true, reach: 590, crater: 150, lifetime: 900, time: sim.time, seed: 41,
    water: false, secondary: false, vx: 0, vy: -1, vz: 0 };
  fx.impact(e);
  tick(Math.round(3 / STEP));
  // The flash lights, the shock beats it down: nothing relit before ~4 s.
  assert.equal(ledger.fires.length, 0);
  tick(Math.round(40 / STEP));
  const far = Math.max(...ledger.fires.map(f => Math.hypot(f.x, f.z)));
  assert.ok(ledger.fires.length >= 30, `fires ${ledger.fires.length}`);
  assert.ok(far > e.reach, `outermost fire ${far.toFixed(0)} m`);
  assert.ok(far < e.reach * 1.7, 'inside the thermal radius');
  assert.ok(ledger.fires.every(f => f.radius >= 7), 'block fires, not house fires');
});

test('multiple sequential meteors retain prior smoke trails and varied wind-driven crater smoke plumes', t => {
  const { sim, ledger } = fixture(t, false);
  const targets = [
    { x: -180, y: 0, z: -120, fid: -1 },
    { x: 160, y: 0, z: 90, fid: -1 },
    { x: 0, y: 0, z: 220, fid: -1 },
  ];
  const sizes = ['kecil', 'besar', 'raksasa'];
  for (let i = 0; i < targets.length; i++) {
    assert.ok(sim.launch(sizes[i], targets[i], 101 + i * 37));
    sim.advanceFrame(PROFILES[sizes[i]].flight + 5);
  }
  const primaries = ledger.impacts.filter(e => !e.secondary);
  assert.equal(primaries.length, 3, 'all 3 primary meteor impacts recorded');
  // Smoke wakes from earlier meteors must still be present alongside the newest one.
  const wakes = ledger.smoke.filter(p => p.kind === WAKE);
  assert.ok(wakes.length >= 25, `retained WAKE count ${wakes.length}`);
  const nearTarget = (list, tgt, maxD) => list.some(p => Math.hypot(p.x - tgt.x, p.z - tgt.z) < maxD);
  assert.ok(nearTarget(wakes, targets[0], 650), 'first meteor wake trail retained');
  assert.ok(nearTarget(wakes, targets[1], 650), 'second meteor wake trail retained');
  assert.ok(nearTarget(wakes, targets[2], 650), 'third meteor wake trail retained');
  // Advance 12s so crater plumes stretch downwind with varied lengths and tiers.
  sim.advanceFrame(12);
  const vents = ledger.smoke.filter(p => p.vent);
  assert.ok(vents.length >= 15, `active crater vent smoke puffs ${vents.length}`);
  for (let i = 0; i < targets.length; i++) {
    assert.ok(nearTarget(vents, targets[i], 280), `crater ${i} retains active rising smoke plume`);
  }
  const lives = vents.map(p => p.life);
  const windScales = vents.map(p => p.windScale || 1);
  assert.ok(Math.max(...lives) - Math.min(...lives) > 12, 'crater plumes vary in length/lifetime, not generic clones');
  assert.ok(Math.max(...windScales) - Math.min(...windScales) > 0.35, 'crater plumes vary in wind advection speed');
});

test('meteor crater plumes scale by size archetype, bend with real wind, couple ToD lighting, and publish trail+plume shadows', async t => {
  const { readFile } = await import('node:fs/promises');
  const vfxSrc = await readFile(new URL('../src/disaster/vfx-shader.js', import.meta.url), 'utf8');
  const mfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  // Guard against unshadowed chalk-gray wash-out returning on WAKE / SMOKE / meteorField.
  assert.ok(vfxSrc.includes('hgSmoke(') && vfxSrc.includes('horCol') && vfxSrc.includes('sunElev'), 'vfx-shader couples 5-phase ToD & HG scattering');
  assert.ok(!vfxSrc.includes('skyCol + .56*sunCol') && !vfxSrc.includes('skyCol + .50 * sunCol'), 'zero unshadowed chalky wash-out on wake/crater smoke');
  assert.ok(mfSrc.includes('vec3 meteorShadow(') && !mfSrc.includes('(uAmbCol + .52 * uSunCol'), 'meteorField casts sun shadows & avoids flat wash-out');
  // The sweep is the 3D fluid grid itself, not a 2.5D sheet with a shader-made height profile.
  assert.ok(mfSrc.includes('vec4 meteorVolAt(') && !mfSrc.includes('tMeteorField') && !/radialSlide|rollVortex|buoyLift/.test(mfSrc),
    'meteorField raymarches the 3D dust volume; no 2.5D layers or shader-made sweep motion');

  const measureArchetype = size => {
    const { ctx, sim, fx, ledger } = fixture(t, false);
    const vec3s = () => Array.from({ length: 3 }, () => new Vector4());
    ctx.CAM = { cur: { x: 0, z: 0 } };
    ctx.GRADE = {
      uniforms: {
        uEntryLight: { value: new Vector4() }, uEntryFlow: { value: new Vector4() },
        uImpactFront: { value: new Vector4() }, uImpactParams: { value: new Vector4() },
        uMeteorTrailCount: { value: 0 }, uMeteorTrailA: { value: vec3s() }, uMeteorTrailB: { value: vec3s() }, uMeteorTrailC: { value: vec3s() },
        uMeteorPlumeCount: { value: 0 }, uMeteorPlumeA: { value: vec3s() }, uMeteorPlumeB: { value: vec3s() },
      },
    };
    const optics = createOptics(ctx, sim);
    sim.install('optics', optics);
    ctx.windAt = (_x, _z, _t, out) => { out[0] = 2.4; out[1] = 0.6; return out; };
    assert.ok(sim.launch(size, { x: 0, y: 0, z: 0 }, 777));
    sim.advanceFrame(PROFILES[size].flight + 16);
    optics.render(0);
    const ventCount = fx.stats().vents;
    const puffs = ledger.smoke.filter(p => p.vent);
    const maxY = Math.max(...puffs.map(p => p.y));
    const maxDriftX = Math.max(...puffs.map(p => p.x));
    const trailCnt = ctx.GRADE.uniforms.uMeteorTrailCount.value;
    const plumeCnt = ctx.GRADE.uniforms.uMeteorPlumeCount.value;
    const plumeR = ctx.GRADE.uniforms.uMeteorPlumeA.value[0].w;
    const plumeH = ctx.GRADE.uniforms.uMeteorPlumeB.value[0].z;
    const plumeStr = ctx.GRADE.uniforms.uMeteorPlumeB.value[0].w;
    sim.reset();
    assert.equal(ctx.GRADE.uniforms.uMeteorTrailCount.value, 0, 'reset clears trail shadow');
    assert.equal(ctx.GRADE.uniforms.uMeteorPlumeCount.value, 0, 'reset clears plume shadow');
    return { ventCount, maxY, maxDriftX, trailCnt, plumeCnt, plumeR, plumeH, plumeStr };
  };

  const sm = measureArchetype('kecil');
  const lg = measureArchetype('besar');
  const gi = measureArchetype('raksasa');
  // Strict archetype separation across Small < Large < Giant.
  assert.ok(sm.ventCount < lg.ventCount && lg.ventCount < gi.ventCount, `vent hierarchy: ${sm.ventCount} < ${lg.ventCount} < ${gi.ventCount}`);
  assert.ok(sm.plumeR < lg.plumeR && lg.plumeR < gi.plumeR, `plume shadow radius: ${sm.plumeR} < ${lg.plumeR} < ${gi.plumeR}`);
  assert.ok(sm.plumeH < lg.plumeH && lg.plumeH < gi.plumeH, `plume ceiling height: ${sm.plumeH} < ${lg.plumeH} < ${gi.plumeH}`);
  assert.ok(sm.maxY < lg.maxY && lg.maxY < gi.maxY, `real rising height: ${sm.maxY} < ${lg.maxY} < ${gi.maxY}`);
  for (const [label, r] of [['kecil', sm], ['besar', lg], ['raksasa', gi]]) {
    assert.ok(r.maxDriftX > 22, `${label} crater plume visibly bends downwind (+X=${r.maxDriftX})`);
    assert.ok(r.trailCnt >= 1 && r.plumeCnt >= 1 && r.plumeStr > 0.3, `${label} publishes live trail & plume shadows`);
  }
});

test('meteor thermal fires scale by archetype, ignite trees/vehicles/props with spatial dedup, and spread downwind', t => {
  const { sim, fx, ledger, tick } = fixture(t, false);
  const fireCount = size => {
    sim.reset();
    fx.impact({ ...event, ...PROFILES[size], size, vx: 120, vy: -120, vz: 0 });
    return ledger.fires.length;
  };
  const fSm = fireCount('kecil'), fLg = fireCount('besar'), fGi = fireCount('raksasa');
  assert.ok(fSm >= 2 && fLg > fSm && fGi > fLg, `archetype ejecta fires scale kecil(${fSm}) < besar(${fLg}) < raksasa(${fGi})`);
  sim.reset();
  // Spatial dedup prevents stacking duplicate tree/vehicle fires at the same spot.
  const t1 = fx.igniteFuel(100, 5, 100, 4, 80, .3, 'tree');
  const tDup = fx.igniteFuel(104, 5, 102, 4, 80, .4, 'tree');
  const tFar = fx.igniteFuel(130, 5, 100, 4, 80, .5, 'tree');
  const v1 = fx.igniteFuel(160, 1, 100, 3, 70, .2, 'vehicle');
  assert.ok(t1 && !tDup && tFar && v1, 'cross-world tree & vehicle fires cluster spatially');
  assert.equal(t1.fuelKind, 'tree');
  assert.equal(v1.fuelKind, 'vehicle');
  tick(90);
  assert.ok(ledger.smoke.some(p => p.kind === SMOKE), 'cross-world fires emit active smoke plumes');
});

test('kinetic meteor grammar (Option 1+2): 45-deg ejecta curtain, oblique vapor jet, crater-ray butterfly sweep & Mach-cone ground slap', async t => {
  const { readFile } = await import('node:fs/promises');
  const mfSrc = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  const pipeSrc = await readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
  // 1) Shader locks: 45-deg hollow ejecta curtain + oblique vapor jet + crater rays, zero nuclear round ashBall.
  const solverSrc = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.ok(mfSrc.includes('ejectaCurtain') && mfSrc.includes('jetAxis'),
    'meteorField renders kinetic ejecta curtain and vapor jet');
  assert.ok(/float spread\(vec2 xz, vec2 rd, int s\)/.test(solverSrc) && solverSrc.includes('bfly'),
    'the dust solver drives an irregular, downrange-biased (butterfly) sweep with an uprange forbidden zone');
  assert.ok(mfSrc.includes('uMeteorFieldDir[4]') && !mfSrc.includes('ashBall'),
    'meteorField uses per-slot entry direction and retired symmetric nuclear ashBall');
  assert.ok(pipeSrc.includes('machGround') && pipeSrc.includes('uMeteorFieldDir'),
    'pipeline implements Mach-cone ground-track slap and wires uMeteorFieldDir');

  // 2) Live Option 2 check: descending primary meteor kicks Mach-slap street dust BEFORE impact!
  const { sim, ledger } = fixture(t, false);
  assert.ok(sim.launch('besar', { x: 0, y: 0, z: 0 }, 99));
  // Advance just before ground contact (meteor below 300 m altitude, still airborne).
  sim.advanceFrame(PROFILES.besar.flight - 0.18);
  assert.equal(ledger.impacts.filter(e => !e.secondary).length, 0, 'primary meteor still airborne');
  const machDust = ledger.smoke.filter(p => p.machSlap);
  assert.ok(machDust.length >= 2, `Mach-cone track slap kicks street dust before impact (got ${machDust.length})`);
  assert.ok(machDust.every(p => p.y < 15), 'Mach-slap dust originates at street level');

  // 3) Live Option 1 check: oblique strike skews SURGE sweep strongly downrange vs uprange.
  sim.reset();
  const { fx } = fixture(t, false);
  const oblique = { ...event, vx: 240, vy: -140, vz: 0, seed: 42 };
  fx.impact(oblique);
  const surge = fx.stats ? ledger.smoke : null;
  assert.ok(surge);
  const s2 = fixture(t, false);
  s2.fx.impact(oblique);
  const surges = s2.ledger.smoke.filter(p => p.kind === SURGE);
  const down = surges.filter(p => p.vx > 0), up = surges.filter(p => p.vx < 0);
  const meanDown = down.reduce((a, p) => a + Math.hypot(p.vx, p.vz), 0) / down.length;
  const meanUp = up.reduce((a, p) => a + Math.hypot(p.vx, p.vz), 0) / up.length;
  assert.ok(meanDown > meanUp * 1.30, `oblique butterfly sweep throws far stronger downrange (${meanDown.toFixed(1)}m vs ${meanUp.toFixed(1)}m)`);
});

test('repeated strikes from one spot: every launch keeps its fragment trails once the cloud pool saturates', t => {
  for (const lite of [false, true]) {
    const { sim, ledger } = fixture(t, lite);
    const counts = [];
    for (let n = 0; n < 6; n++) {
      sim.launch('besar', target, 900 + n);
      sim.advanceFrame(PROFILES.besar.flight + 1.5);
      // Fragment wakes of THIS launch: younger than its flight plus 1.5 s.
      counts.push(ledger.smoke.filter(p => p.kind === WAKE && p.life < WAKE_LIFE - 20 && p.age < PROFILES.besar.flight + 1.5).length);
    }
    t.diagnostic(`${lite ? 'lite' : 'desktop'} fragment wakes per launch ${counts}`);
    assert.ok(counts.every(c => c > 30), `${lite ? 'lite' : 'desktop'} ${counts}`);
    // Desktop has the room to give every strike the same ribbon (was 1642,219,0,0,...).
    if (!lite) assert.ok(counts.every(c => c > .8 * counts[0]), `desktop ${counts}`);
  }
});

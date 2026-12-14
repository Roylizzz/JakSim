import assert from 'node:assert/strict';
import test from 'node:test';
import { OrthographicCamera, Scene, Vector2, Vector4 } from 'three';
import { WebGLPrograms } from 'three/src/renderers/webgl/WebGLPrograms.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createEffects, WAKE_LIFE, HAZE_LIFE } from '../src/disaster/effects.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { PROFILES, STEP } from '../src/disaster/meteor.js';
import { createOptics } from '../src/disaster/optics.js';
import { DUST, MIST, SPRAY, SMOKE, FIREBALL, SURGE, WAKE } from '../src/disaster/vfx-view.js';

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
    assert.ok(sim.launch(size, target, 184));
    sim.advanceFrame(PROFILES[size].flight * 0.78);
    assert.equal(sim.projectiles.length, PROFILES[size].fragments + 1);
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
    assert.equal(stats.particles, stats.capacity);
    assert.equal(stats.particles, ledger.smoke.length + ledger.fires.length + stats.sparks);
    assert.equal(geometry.instanceCount, stats.particles);
    assert.equal(stats.fronts, 12);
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
  sim.advanceFrame(70);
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
    assert.ok(curtain.some(p => p.y > 30));
    tick(270);
    assert.ok(curtain.every(p => p.event === event && distance(p) > event.reach*.55));
    tick(90);
    assert.equal(fx.stats().fronts, 0);
    // Ambient wind has taken over: the upwind arc is pushed back a little.
    assert.ok(curtain.every(p => p.event === null && distance(p) > event.reach*.5 &&
      distance(p) < event.reach && p.y > ctx.getGroundY(p.x)));
    tick(900);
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


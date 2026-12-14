import assert from 'node:assert/strict';
import test from 'node:test';
import { OrthographicCamera, Scene } from 'three';
import { WebGLPrograms } from 'three/src/renderers/webgl/WebGLPrograms.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createEffects } from '../src/disaster/effects.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { PROFILES, STEP } from '../src/disaster/meteor.js';
import { DUST, MIST, SPRAY } from '../src/disaster/vfx-view.js';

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
      assert.equal(instanceCount, state.length);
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
  const record = { id: 'b', seed: 26, pressure: 1, state: 3, cutY: 38,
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
  tick(900);
  assert.equal(fx.stats().particles, 0);
  ctx.rainAtSafe = () => 0;
  fx.impact(event);
  tick(1800);
  assert.ok(fx.stats().fires > 0 && fx.stats().smoke > 0);
  tick(5400);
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

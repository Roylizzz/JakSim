import { cpus } from 'node:os';
import { Scene } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createDebris } from '../src/disaster/debris.js';
import { rng } from '../src/disaster/random.js';

const start = performance.now();
const { default: R } = await import('@dimforge/rapier3d-compat');
await R.init();
console.log(process.version, cpus()[0].model, 'Rapier', R.version(),
  'import+init ms', (performance.now() - start).toFixed(2));

function describe(samples) {
  samples.sort((a, b) => a - b);
  const percentile = q => +samples[Math.floor(q * (samples.length - 1))].toFixed(3);
  return { p50: percentile(.5), p95: percentile(.95), p99: percentile(.99) };
}

function drop(count) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  world.createCollider(R.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, -1, 0)
    .setFriction(.85).setCollisionGroups(0x20001));
  const random = rng(4), bodies = [], samples = [], pos = {}, rot = {};
  const begin = performance.now();
  for (let i = 0; i < count; i++) {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(i % 6 * 2, 2 + Math.floor(i / 36) * 1.4, Math.floor(i / 6) % 6 * 2)
      .setLinvel(random() - .5, random() * 2, random() - .5)
      .setAngvel({ x: random(), y: random(), z: random() }).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cuboid(.9, .4, .8).setFriction(.8)
      .setCollisionGroups(0x10003), body);
    bodies.push(body);
  }
  const createMs = +(performance.now() - begin).toFixed(3);
  for (let i = 0; i < 360; i++) {
    const t = performance.now();
    world.step();
    for (const body of bodies) {
      body.translation(pos);
      body.rotation(rot);
    }
    if (i < 180) samples.push(performance.now() - t);
  }
  const asleep = bodies.filter(body => body.isSleeping()).length;
  world.free();
  return { count, createMs, ...describe(samples), asleep };
}

async function hybrid(mobileLite) {
  const ctx = {
    scene: new Scene(), resources: createResourceRegistry(), CFG: { mobileLite },
    getGroundY: (x, z) => .7 * Math.sin(x / 24) - 3 * Math.exp(-(x * x + z * z) / 200),
  };
  const sim = { time: 0, ledger: { debris: [], impacts: [{ x: 0, z: 0, reach: 260 }] } };
  const d = await createDebris(ctx, sim);
  const { activeLimit, rigidLimit } = d.stats();
  const samples = [], random = rng(4);
  const begin = performance.now();
  for (let i = 0; i < activeLimit; i++) {
    d.spawn({
      x: (i % 10 - 5) * 2, z: (Math.floor(i / 10) - 3) * 2, y: 2 + random() * 16,
      sx: 1.8, sy: .29, sz: .96, material: 'concrete', color: 0x909090, seed: i,
      vx: random() * 4 - 2, vy: random() * 2, vz: random() * 4 - 2,
    });
  }
  const spawnMs = +(performance.now() - begin).toFixed(3);
  for (let i = 0; i < 1200; i++) {
    const t = performance.now();
    sim.time += 1 / 60;
    d.step(1 / 60);
    d.render(.5);
    if (i < 180) samples.push(performance.now() - t);
  }
  const { settled, slept, demoted } = d.stats();
  d.dispose();
  return { activeLimit, rigidLimit, spawnMs, ...describe(samples), settled, slept, demoted };
}

drop(128);
console.log('Dense drop: solver + pose reads (ms, first 180 ticks), sleepers at 6 s');
console.table([32, 64, 128, 256].map(drop));
await hybrid(true);
console.log('Hybrid: CPU step + instance writes (ms, first 180 ticks), synthetic terrain, no GPU, settled at 20 s');
console.table([await hybrid(true), await hybrid(false)]);

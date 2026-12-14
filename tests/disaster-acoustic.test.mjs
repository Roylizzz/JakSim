import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAcoustics } from '../src/disaster/acoustics.js';
import { createOcclusionSolver } from '../src/audio/acoustic-propagation.js';
import { createSpatialFrustum } from '../src/audio/spatial-frustum.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';

const event = { x: 0, y: 0, z: 0, time: 0, size: 'raksasa', strength: 1, seed: 97 };
const failure = {
  entity: { ...event, y0: 0, y1: 12 }, cutY: 0, state: 4, pressure: 1, time: 0, seed: 42,
};

function world(height = 0) {
  const sources = [], routes = [];
  const ac = {
    currentTime: 0,
    createBuffer(channels, n, rate) {
      assert.equal(channels, 1);
      const pcm = new Float32Array(n);
      return { duration: n / rate, getChannelData: () => pcm };
    },
    createBufferSource() {
      const src = {
        context: ac,
        playbackRate: { setTargetAtTime(value) { this.value = value; } },
        connect(input) { assert.equal(input.context, ac); this.route = input; },
        start(when, offset) {
          assert.equal(when, ac.currentTime);
          assert.ok(offset >= 0 && offset < this.buffer.duration);
          assert.ok(this.playbackRate.value > 0);
        },
        stop() { assert.ok(!this.stopped); this.stopped = true; },
        disconnect() { this.disconnected = true; },
      };
      sources.push(src);
      return src;
    },
  };
  const ctx = {
    resources: createResourceRegistry(),
    CAM: { cur: { x: 0, z: 0, yaw: 0, zoom: 36 } }, viewH: () => 130,
    U: { uCel: { value: 0 } }, state: {}, getGroundY: () => 0,
    SX0: -1000, SZ0: -1000, SW: 2000, SD: 2000, WF: { H: [height], gw: 1, gh: 1 },
  };
  const frustum = createSpatialFrustum(ctx, createOcclusionSolver(ctx));
  const mix = {
    frustum, frame: frustum.captureCamFrame(0), state: { wetK: 0, canyonH: 40, nightK: 0 },
    createVoice() {
      const route = {
        context: ac,
        update(pr, gain, cutoff, wet) {
          assert.ok(gain >= 0 && gain < 0.2 && cutoff > 0 && cutoff <= 18500);
          assert.ok(wet > 0 && wet < 1);
          Object.assign(this, { gain, cutoff, wet, x: pr.hrtfX });
        },
        dispose() { assert.ok(!this.disposed); this.disposed = true; },
      };
      routes.push(route);
      route.input = route;
      return route;
    },
  };
  ctx.audio = { spatialMix: mix };
  const sim = { time: 0, projectiles: [], ledger: { fires: [], wrecks: [], debris: [] } };
  const sound = createAcoustics(ctx, sim);
  function tick(t) {
    sim.time = ac.currentTime = t;
    mix.frame = frustum.captureCamFrame(0);
    sound.step(1 / 60);
  }
  return { ctx, sim, mix, sources, routes, sound, tick };
}

test('the N-wave travels from event time in metres, followed by a decaying impact and rumble', () => {
  const { tick, sound, sources } = world();
  sound.impact({ ...event, x: Math.sqrt(343 ** 2 - 10 ** 2), time: 1 });
  tick(1.999);
  assert.equal(sources.length, 0);
  tick(2.001);
  assert.equal(sources.length, 1);
  const pcm = sources[0].buffer.getChannelData(0);
  assert.ok(pcm[16] > 0.1 && Math.abs(pcm[507]) < 0.01 && pcm[1000] < -0.1);
  const energy = (from, to) => pcm.slice(from, to).reduce((a, s) => a + s * s, 0);
  assert.ok(energy(1200, 4000) > energy(30000, 32800));
  assert.ok(energy(30000, 32800) > 0);
  tick(10);
  assert.equal(sound.stats().voices, 0);
  assert.ok(sources[0].stopped && sources[0].disconnected);
  sound.impact(event);
  tick(11);
  assert.equal(sources.length, 1, 'a stale arrival is not replayed');
});

test('real camera projection, heightfield occlusion, air absorption and reflection sends follow the listener', () => {
  const open = world(), blocked = world(70);
  for (const w of [open, blocked]) {
    w.sound.impact({ ...event, x: 80 });
    w.tick(0.25);
  }
  const a = open.routes[0], b = blocked.routes[0];
  assert.ok(b.gain < a.gain && b.cutoff < a.cutoff && b.wet > a.wet);
  assert.ok(a.x > 0);
  open.ctx.CAM.cur.x = 160;
  open.tick(0.33);
  assert.ok(a.x < 0);
});

test('flight-tick synthesis and a cold late unlock produce identical impact samples', () => {
  const flight = world(), cold = world();
  flight.sim.projectiles.push({ ...event, heat: 0.7 });
  for (let i = 0; i < 162; i++) flight.tick(i / 60);
  flight.sim.projectiles.length = 0;
  for (const w of [flight, cold]) {
    w.sound.impact({ ...event, time: 2.7 });
    w.tick(2.74);
    assert.equal(w.sound.stats().voices, 1);
  }
  assert.deepEqual(flight.sources[1].buffer.getChannelData(0), cold.sources[0].buffer.getChannelData(0));
});

test('fire slots favour nearby active fires, not the first two ledger entries', () => {
  const { sim, tick, routes, sources } = world();
  for (const x of [-300, -200, 10, 30]) sim.ledger.fires.push({ ...event, x, age: 3, intensity: 1 });
  tick(3);
  assert.equal(sources.length, 2);
  assert.ok(routes.every(route => route.x > 0));
  sim.ledger.fires[2].intensity = 0;
  tick(3.1);
  assert.equal(sources.length, 3);
  assert.equal(routes.length, 2);
  assert.ok(routes.some(route => route.x < 0));
});

test('simultaneous fragment, damage and wreck storms cannot steal the main shock or overflow the mix', () => {
  const { sim, sound, sources, routes, tick } = world();
  for (let i = 0; i < 200; i++) {
    sound.impact({ ...event, seed: i, secondary: true });
    sound.impact({ ...event, seed: i });
    sound.damage({ ...failure, seed: i });
    sim.ledger.wrecks.push({ ...event, power: 1 });
    sim.projectiles.push({ ...event, heat: 1 });
    sim.ledger.fires.push({ ...event, age: 1, intensity: 1 });
  }
  assert.ok(sound.stats().pending <= 32);
  tick(0.15);
  assert.equal(sound.stats().voices, 12);
  assert.ok(sound.stats().dropped > 0);
  assert.ok(routes.reduce((sum, r) => sum + r.gain, 0) <= 0.891);
  const buffers = new Set(sources.map(src => src.buffer));
  assert.equal(buffers.size, 6);
  for (const buf of buffers) {
    const pcm = buf.getChannelData(0);
    assert.ok(pcm.every(n => Number.isFinite(n) && Math.abs(n) <= 1));
    assert.ok(pcm.some(n => Math.abs(n) > 0.9));
  }
  tick(1.5);
  sim.ledger.debris.push({ ...event, time: 1.5, sx: 1, sz: 1, material: 'steel' });
  tick(1.55);
  assert.equal(sources.length, 13);
  assert.equal(routes.length, 12, 'reuse the HRTF route');
  tick(1.62);
  assert.equal(sources.length, 13, 'ledger entries are consumed once');
});

test('mute, expired emitters, reset and scope disposal clear voices and arrivals without rearming old events', () => {
  const { ctx, sim, mix, sound, routes, sources, tick } = world();
  sim.projectiles.push({ ...event, heat: 0.2 });
  sim.ledger.fires.push({ ...event, age: 0 });
  sound.impact({ ...event, x: 340 });
  tick(0.01);
  assert.equal(sound.stats().voices, 1);
  sim.ledger.fires[0].age = 0.5;
  tick(0.5);
  assert.equal(sound.stats().voices, 2);
  sim.projectiles.length = sim.ledger.fires.length = 0;
  tick(0.6);
  assert.equal(sound.stats().voices, 0);
  ctx.audio.spatialMix = null;
  sound.damage(failure);
  sim.ledger.wrecks.push(event);
  tick(0.8);
  ctx.audio.spatialMix = mix;
  tick(1);
  assert.equal(sources.length, 2);
  assert.equal(sound.stats().pending, 0);
  sound.impact({ ...event, time: 1 });
  tick(1.05);
  sound.reset();
  sim.ledger.wrecks.length = 0;
  assert.deepEqual(sound.stats(), { voices: 0, pending: 0, played: 0, dropped: 0 });
  sound.impact(event);
  tick(0.05);
  assert.deepEqual(sources[2].buffer.getChannelData(0), sources[3].buffer.getChannelData(0));
  ctx.resources.disposeAll();
  sound.dispose();
  sound.impact(event);
  tick(0.1);
  assert.equal(sources.length, 4);
  assert.ok(sources.every(s => s.stopped && s.disconnected));
  assert.ok(routes.every(r => r.disposed));
});

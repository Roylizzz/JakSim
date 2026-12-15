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
  // The ground roll keeps going well past the old 5.8 s tail.
  assert.ok(energy(22050 * 7, 22050 * 7 + 2800) > 0);
  tick(10);
  assert.equal(sound.stats().voices, 1);
  tick(2 + sources[0].buffer.duration / sources[0].playbackRate.value + .05);
  assert.equal(sound.stats().voices, 0);
  assert.ok(sources[0].stopped && sources[0].disconnected);
  sound.impact(event);
  tick(30);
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
  // 8 per transient kind, plus at most one rolling-thunder train (2 echoes).
  assert.ok(sound.stats().pending <= 34);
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

test('two airborne cracks leave room for the spatial impact and long ground roll', () => {
  const { sound, routes, sources, tick } = world();
  sound.airburst({ ...event, x: -32, bursts: 1 });
  sound.airburst({ ...event, x: 32, bursts: 2 });
  sound.impact({ ...event, x: 12 });
  tick(.11);
  assert.equal(sources.length, 3);
  const hits = sources.filter(s => s.buffer.duration > 5);
  assert.equal(hits.length, 1);
  const cracks = sources.filter(s => s.buffer.duration < 2);
  assert.equal(cracks.length, 2);
  assert.ok(cracks[0].route.x * cracks[1].route.x < 0);
  assert.notEqual(cracks[0].playbackRate.value, cracks[1].playbackRate.value);
  assert.ok(hits[0].buffer.getChannelData(0).slice(22050*4).some(x => Math.abs(x) > .01));
  assert.ok(routes.every(r => r.wet > 0 && r.gain > 0));
  tick(2);
  // The long ground roll plus, for a giant strike, its rolling-thunder echo.
  assert.ok(sound.stats().voices >= 1 && sound.stats().voices <= 2);
});

test('entry sweeps across the listener and drops in pitch as it recedes', () => {
  const { sim, sources, routes, tick } = world();
  const body = { ...event, x: -150, vx: 390, heat: .8 };
  sim.projectiles.push(body);
  tick(.01);
  const initial = sources[0].playbackRate.value;
  assert.ok(routes[0].x < 0);
  body.x = 150;
  tick(.78);
  assert.equal(sources.length, 1);
  assert.ok(routes[0].x > 0 && sources[0].playbackRate.value < initial);
});

test('high entry survives camera projection and follows live zoom without restarting', () => {
  const { ctx, mix, sim, sound, routes, sources, tick } = world();
  const duck = [];
  mix.duckCity = x => duck.push(x);
  sim.projectiles.push({ ...event, x: 800, y: 2350, z: -1400, heat: .72, vy: -450 });
  ctx.CAM.cur.zoom = .18;
  tick(0);
  assert.ok(mix.frustum.projectEntity(800,2350,-1400,mix.frame).dist3D > 4200);
  const route = routes[0];
  assert.ok(route.gain > .005 && duck.at(-1) > .3);
  const cutoff = route.cutoff;
  ctx.CAM.cur.zoom = 36;
  tick(.1);
  assert.ok(route.cutoff > cutoff && route.gain > 0);
  assert.equal(sources.length, 1);
  sound.reset();
  assert.equal(duck.at(-1), 0);
});

test('overview impact arrives promptly, grows closer on zoom and releases city ambience', () => {
  const { ctx, mix, sound, routes, sources, tick } = world();
  const duck = [];
  mix.duckCity = x => duck.push(x);
  ctx.CAM.cur.zoom = .18;
  tick(0);
  sound.impact(event);
  tick(.26);
  const far = routes[0].gain, dull = routes[0].cutoff;
  assert.ok(far > .02);
  tick(.3);
  assert.ok(duck.at(-1) > .5);
  ctx.CAM.cur.zoom = 36;
  tick(.5);
  assert.ok(routes[0].gain > 3 * far && routes[0].cutoff > 4 * dull);
  assert.equal(sources.length, 1);
  // The district stays quiet well past the impact sample, then the city
  // comes back over a minute and a half for a giant strike.
  tick(2.5);
  assert.ok(duck.at(-1) > .8);
  tick(9);
  assert.ok(duck.at(-1) > .85, `held at 9 s: ${duck.at(-1)}`);
  tick(25);
  assert.ok(duck.at(-1) > .6 && duck.at(-1) < .75, `aftermath at 25 s: ${duck.at(-1)}`);
  tick(61);
  assert.ok(duck.at(-1) > .5, `a giant strike still holds the district at 61 s: ${duck.at(-1)}`);
  tick(91);
  assert.equal(duck.at(-1), 0);
  sound.impact({ ...event, time: 91 });
  tick(91.5);
  assert.ok(duck.at(-1) > 0);
  sound.reset();
  assert.equal(duck.at(-1), 0);
});

test('entry compression crack is spatial and independent of breakup and ground impact', () => {
  const { sound, tick, sources, routes } = world();
  sound.launch({ ...event, x: -90, y: 1300 });
  tick(.5);
  assert.equal(sources.length, 0);
  tick(.77);
  assert.ok(sources.length === 1 && routes[0].x < 0 && routes[0].gain > 0);
  sound.airburst({ ...event, x: 30, bursts: 1 });
  sound.impact({ ...event, time: .77 });
  tick(.88);
  assert.equal(sources.length, 3);
  assert.ok(sources.some(s => s.buffer.duration > 5));
});

test('strike size sets the rolling thunder and how long the district stays quiet', async () => {
  const { AFTERMATH, ECHOES } = await import('../src/disaster/acoustics.js');
  assert.ok(AFTERMATH.kecil < AFTERMATH.besar && AFTERMATH.besar < AFTERMATH.raksasa);
  assert.ok(ECHOES.kecil < ECHOES.raksasa);
  for (const size of ['kecil', 'raksasa']) {
    const { sound } = world();
    sound.impact({ ...event, size });
    assert.equal(sound.stats().pending, 1 + ECHOES[size], `${size} queues its shock and ${ECHOES[size]} echoes`);
    sound.impact({ ...event, size, seed: 5 });
    assert.equal(sound.stats().pending, 2 + ECHOES[size], 'a second strike shares the thunder train');
  }
});

test('a distant off-camera strike remains audible after acoustic travel and pans on return', () => {
  const { tick, sound, routes, ctx } = world();
  tick(0);
  sound.impact({ ...event, size:'kecil', x:6800, time:0 });
  tick(6800 / 343 + .01);
  assert.ok(routes[0]?.gain > .001);
  const far = routes[0].gain;
  ctx.CAM.cur.x = 6900;
  tick(20.1);
  assert.ok(routes[0].gain > far && routes[0].x < 0);
  sound.dispose();
});

test('a surface burst is handed to its own score, never the meteor sample, and reset clears it', () => {
  const { sound, sources, tick } = world();
  tick(0);
  sound.impact({...event, nuclear:true, regional:true, size:'regional', reach:1020, radius:44, crater:190});
  for(let i=1;i<=60;i++) tick(i/20);
  assert.equal(sources.length, 0, 'no meteor impact or boom sample for a nuclear burst');
  assert.equal(sound.nuclearStats().events, 1);
  sound.reset();
  assert.equal(sound.nuclearStats().events, 0);
});

test('meteor sizes synthesize distinct layered waveforms and choreograph spatial layers in sequence', () => {
  const durations = {}, pcms = {};
  for (const size of ['kecil', 'besar', 'raksasa']) {
    const { sound, sources, tick } = world();
    sound.impact({ ...event, size, x: 10, time: 0 });
    tick(0.06);
    assert.equal(sources.length, 1);
    durations[size] = sources[0].buffer.duration;
    pcms[size] = sources[0].buffer.getChannelData(0);
  }
  assert.ok(durations.kecil < durations.besar && durations.besar < durations.raksasa,
    `distinct durations: ${JSON.stringify(durations)}`);
  assert.notDeepEqual(pcms.kecil.slice(0, 1000), pcms.besar.slice(0, 1000));
  assert.notDeepEqual(pcms.besar.slice(0, 1000), pcms.raksasa.slice(0, 1000));
  // Physical giant strike at 360 m choreographs seismic precursor -> impact crack -> blast wind -> debris -> aftermath.
  const { sound, sources, tick } = world();
  sound.impact({ ...event, size: 'raksasa', x: 360, y: 0, z: 0, crater: 102, reach: 540, speed: 158, time: 0 });
  tick(0.45);
  assert.equal(sources.length, 1, 'seismic ground-wave rumble arrives first ahead of airborne shock');
  tick(1.1);
  assert.ok(sources.length >= 2, 'airborne shock crack arrives after acoustic travel delay');
  for (let t = 1.2; t <= 6.5; t += 0.1) tick(t);
  assert.ok(sources.length >= 6, `choreographed multi-layer sequence fires over time: ${sources.length}`);
});

import test from 'node:test';
import { peakPressure } from '../src/disaster/energy.js';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DISASTERS } from '../src/disaster/simulation.js';
import { arrival } from '../src/disaster/energy.js';
import { createNuclearAudio, nuclearScore, shockArrival } from '../src/disaster/nuclear-audio.js';
import { ears, render } from '../scripts/audio/synth-nuclear.mjs';

const MANIFEST = JSON.parse(readFileSync(new URL('../public/audio/nuclear/manifest.json', import.meta.url)));
const RATE = 8000;
const rendered = { localized: render('localized', RATE), regional: render('regional', RATE) };

// ---- the rendered score -----------------------------------------------------
const hp = (x, hz, rate) => { const a = 1 - Math.exp(-2 * Math.PI * hz / rate); let s = 0; return x.map(v => v - (s += a * (v - s))); };
// Energy-weighted direction of an ambisonic stem (channels W Y Z X).
function bearing(stem, band = 0) {
  const c = band ? stem.chans.map(ch => hp(ch, band, RATE)) : stem.chans;
  let e = 0, x = 0, z = 0;
  for (let i = 0; i < c[0].length; i++) { e += c[0][i] ** 2; x += c[0][i] * c[3][i]; z += c[0][i] * c[2][i]; }
  return { front: x / e, up: z / e };
}

test('the score is deterministic and every stem the runtime needs is in the shipped manifest and on disk', () => {
  const again = render('localized', RATE).stems.blast.chans[3];
  assert.deepEqual(again, rendered.localized.stems.blast.chans[3]);
  for (const size of ['localized', 'regional']) {
    const c = MANIFEST.classes[size];
    for (const f of [c.foa.a, c.foa.b, c.mono.file]) assert.ok(existsSync(new URL(`../public/audio/nuclear/${f}`, import.meta.url)), f);
    for (const [name, s] of Object.entries(rendered[size].stems)) {
      const shipped = c.foa.stems[name] ?? c.mono.stems[name];
      assert.ok(shipped, `${size} ${name} shipped`);
      assert.equal(shipped.loop, s.loop);
      assert.ok(Math.abs(shipped.dur - s.chans[0].length / RATE) < .01, `${size} ${name} duration`);
      assert.equal(s.chans.length, s.foa ? 4 : 1);
    }
  }
  assert.ok(existsSync(new URL(`../public/audio/nuclear/${MANIFEST.ears.file}`, import.meta.url)));
});

test('close in, the direct shock is a Friedlander pulse: instant compression, then a negative phase', () => {
  const x = rendered.localized.stems.crack_near.chans[0], at = s => Math.round(s * RATE);
  assert.ok(x[2] > .5, 'abrupt rise within a quarter millisecond');
  let pos = 0, neg = 0;
  for (let i = 0; i < at(.05); i++) pos += x[i];
  for (let i = at(.25); i < at(.6); i++) neg += x[i];
  assert.ok(pos > 0 && neg < 0, `positive ${pos} then negative ${neg}`);
  // Far out the report is rounded: no sample-sharp step.
  const far = rendered.localized.stems.crack_far.chans[0];
  assert.ok(Math.abs(far[1] - far[0]) < .2);
});

test('each layer comes from where its air moves: ground below, blast from ground zero, reversal and afterwind from behind', () => {
  for (const size of ['localized', 'regional']) {
    const S = rendered[size].stems;
    assert.ok(bearing(S.ground).up < -.5, `${size} ground from below`);
    assert.ok(bearing(S.blast).front > .4, `${size} blast from ground zero`);
    assert.ok(bearing(S.shock_near, 250).front > .3, `${size} glass and slaps lead from ground zero`);
    assert.ok(bearing(S.negative, 250).front < 0, `${size} reversal from behind`);
    assert.ok(bearing(S.afterwind, 250).front < -.2, `${size} inflow from behind`);
    const r = bearing(S.rumble);
    assert.ok(r.front > .5 && r.up > .2, `${size} thunder from the cloud`);
  }
});

test('Class II is the same choreography, scaled longer by the positive phase', () => {
  const a = rendered.localized, b = rendered.regional;
  assert.ok(b.k > 1.2 && b.k < 1.5);
  for (const [name, s] of Object.entries(a.stems)) {
    if (s.loop) continue;
    assert.ok(b.stems[name].chans[0].length > s.chans[0].length * 1.2, name);
  }
});

test('the ringing is a tone near 4 kHz, pitched differently in each ear', () => {
  const [L, R] = ears(16000);
  const freq = x => { let z = 0; for (let i = 1; i < 16000; i++) if ((x[i] > 0) !== (x[i - 1] > 0)) z++; return z / 2; };
  const fl = freq(L), fr = freq(R);
  assert.ok(Math.abs(fl - 3990) < 150 && Math.abs(fr - 4170) < 150 && fr > fl, `${fl} ${fr}`);
});

// ---- the runtime ------------------------------------------------------------
function fakeAudio() {
  const nodes = [], routes = [], deafened = [];
  const param = value => ({ value, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const ac = { currentTime: 0 };
  const node = extra => {
    const n = { context: ac, links: [], connect(t, o) { this.links.push([t, o]); return t; }, disconnect() { this.off = true; }, ...extra };
    nodes.push(n);
    return n;
  };
  Object.assign(ac, {
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ frequency: param(350) }),
    createChannelSplitter: () => node({}),
    createBufferSource: () => node({ start(when, off, dur) { this.started = { when, off, dur }; }, stop() { this.stopped = true; } }),
  });
  const frame = { camX: 300, camZ: 0, earY: 30, zNorm: 1, rightX: 1, rightZ: 0, fwdX: 0, fwdZ: -1 };
  const mix = {
    frame, context: ac, state: {}, earBus: node({}),
    deafen: (k, recover) => deafened.push({ k, recover }),
    frustum: { projectEntity: (x, y, z, f, r, m, out) => Object.assign(out, { hrtfX: x - f.camX, hrtfY: y, hrtfZ: z - f.camZ }) },
    createVoice() {
      const route = { input: node({}), update(pr, gain) { Object.assign(this, { pr: { ...pr }, gain }); }, dispose() { this.disposed = true; } };
      routes.push(route);
      return route;
    },
  };
  return { ac, nodes, routes, mix, deafened };
}
function fakeBank() {
  const classes = {};
  for (const [size, c] of Object.entries(MANIFEST.classes)) {
    classes[size] = { foa: { duration: 90, kind: 'foa' }, mono: { duration: 20, kind: 'mono' }, stems: { ...c.foa.stems, ...c.mono.stems } };
  }
  return { manifest: MANIFEST, classes, ears: { duration: 16, kind: 'ears' } };
}
// Which stem a started source plays, from its buffer and offset.
function stemOf(src, size = 'localized') {
  if (src.buffer.kind === 'ears') return 'ears';
  const c = MANIFEST.classes[size], table = src.buffer.kind === 'foa' ? c.foa.stems : c.mono.stems;
  return Object.entries(table).find(([, s]) => src.started.off >= s.at - 1e-6 && src.started.off < s.at + s.dur)?.[0];
}
function run(d, seconds, opts = {}) {
  const f = fakeAudio(), sim = { time: 0 };
  f.mix.frame.camX = d;
  const audio = createNuclearAudio({}, sim, { bank: opts.bank ?? (() => fakeBank()) });
  const e = { ...DISASTERS[opts.size ?? 'localized'], size: opts.size ?? 'localized', x: 0, z: 0, y: 0, time: 0, strength: 1, seed: 9 };
  audio.impact(e);
  const started = [];
  for (; sim.time < seconds; sim.time += 1 / 30) {
    audio.step(f.mix);
    for (const n of f.nodes) if (n.started && !n.seen) { n.seen = true; started.push({ kind: stemOf(n, e.size), t: sim.time, n }); }
  }
  return { ...f, audio, started, e, sim };
}

test('the score follows physics at the listener: ground wave, shock with the visible front, wind only inside the reach', () => {
  const e = { ...DISASTERS.localized, x: 0, z: 0, y: 0, time: 0, strength: 1, seed: 9 };
  for (const d of [80, 300, 580, 1500, 5000]) {
    const s = nuclearScore(e, d);
    assert.ok(s.seismic < s.shock, `ground wave first at ${d}`);
    assert.ok(s.rumble > s.shock && s.afterwind > 0);
    assert.equal(s.blast != null, d < e.reach);
    if (s.blast != null) assert.ok(s.negative > s.blast);
    assert.equal(s.deafen > 0, peakPressure(e, d, 0) > .15, `threshold shift follows overpressure at ${d}`);
  }
  assert.equal(shockArrival(e, 300), arrival(e, 300));
  assert.ok(shockArrival(e, 2000) - shockArrival(e, 1000) > 2.8, 'beyond the reach it travels at sound speed');
});

test('close in, every movement of the choreography plays in order and the listener is deafened', () => {
  const { started, deafened } = run(300, 40);
  const first = k => started.find(s => s.kind === k)?.t;
  for (const k of ['ground', 'crack_near', 'shock_near', 'blast', 'negative', 'rumble', 'fireball', 'afterwind', 'ears']) assert.ok(first(k) != null, k);
  assert.ok(first('ground') < first('crack_near'));
  assert.ok(first('crack_near') <= first('blast') && first('blast') < first('negative'));
  assert.ok(!first('crack_far'), 'no distant report inside the reach');
  assert.equal(deafened.length, 1);
  assert.ok(deafened[0].k > .3 && deafened[0].recover > 6);
});

test('far out there is no blast wind and no deafness: a dull report and rolling thunder', () => {
  const { started, deafened } = run(3000, 30);
  const kinds = new Set(started.map(s => s.kind));
  for (const k of ['ground', 'crack_far', 'rumble']) assert.ok(kinds.has(k), k);
  for (const k of ['crack_near', 'shock_near', 'blast', 'negative', 'ears']) assert.ok(!kinds.has(k), k);
  assert.equal(deafened.length, 0);
});

test('the ambisonic field is turned to ground zero and the speakers to the camera', () => {
  const { nodes, routes } = run(300, 3);
  // Listener east of ground zero: the stem front (+X) maps onto west (-a).
  const ground = nodes.find(n => n.started && n.buffer.kind === 'foa');
  const split = ground.links[0][0].links[0][0].links[0][0];
  const rot = split.links.filter(([, o]) => o === 3 || o === 1).map(([g]) => g.gain.value);
  assert.deepEqual(rot, [-1, -0, 0, -1]);
  const speakers = routes.filter(r => r.tag === 'speaker');
  assert.equal(speakers.length, 8);
  // Camera faces north: the north-east upper speaker is ahead, right, up.
  const ne = speakers[7];
  assert.ok(ne.pr.hrtfX > 0 && ne.pr.hrtfZ < 0 && ne.pr.hrtfY > 0);
});

test('a bank that arrives late joins the beds mid-way but never fires a stale crack', async () => {
  let resolve;
  const late = new Promise(r => { resolve = r; });
  const f = fakeAudio(), sim = { time: 0 };
  f.mix.frame.camX = 300;
  const audio = createNuclearAudio({}, sim, { bank: () => late });
  audio.impact({ ...DISASTERS.localized, size: 'localized', x: 0, z: 0, y: 0, time: 0, strength: 1, seed: 9 });
  for (; sim.time < 4; sim.time += 1 / 30) audio.step(f.mix);
  resolve(fakeBank());
  await late;
  audio.step(f.mix);
  const playing = f.nodes.filter(n => n.started).map(n => ({ kind: stemOf(n), off: n.started.off }));
  const ground = playing.find(p => p.kind === 'ground');
  assert.ok(ground && ground.off > MANIFEST.classes.localized.foa.stems.ground.at + 3, 'ground joined mid-way');
  assert.ok(!playing.some(p => p.kind === 'crack_near'), 'no late crack');
});

test('reset stops every source and releases the virtual speakers', () => {
  const { audio, nodes, routes } = run(300, 12);
  assert.ok(audio.stats().decoder && audio.stats().voices > 0);
  audio.reset();
  assert.ok(nodes.filter(n => n.started).every(n => n.stopped));
  assert.ok(routes.every(r => r.disposed));
  assert.deepEqual(audio.stats(), { events: 0, voices: 0, ready: true, decoder: false });
});

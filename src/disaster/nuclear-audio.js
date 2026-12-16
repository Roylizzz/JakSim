import { computeAirAbsorptionHz, computeAttenuation } from '../audio/acoustic-propagation.js';
import { SOUND_SPEED } from '../audio/source-rules.js';
import { arrival, frontRadius, gustLag, impactEnergy, peakPressure } from './energy.js';
import { COLUMNS } from './nuclear-cloud.js';
import { blastFlow } from './nuclear-blast.js';
import { loadNuclearBank, prefetchNuclearAudio } from './nuclear-bank.js';

// A surface burst heard from where the camera stands. Its own score, rendered
// offline (scripts/audio/synth-nuclear.mjs), never the meteor sample.
//
// Enveloping layers are first-order ambisonic stems in a ground-zero frame.
// Each is rotated to the bearing of ground zero from the listener, summed in a
// world-frame B-format bus and decoded to eight virtual HRTF speakers on a
// cube; the speakers are re-placed in the listener's frame every frame, so
// the whole field turns with the camera:
//   ground     the ground wave, first, from below; windows chattering around
//   shock      the front slapping off the facades, the district's glass going
//   blast      the outflow wind from ground zero, debris tearing past
//   negative   the lull, then air dragged back toward ground zero from behind
//   rumble     rolling thunder from the cloud and the city, near and far
//   afterwind  the steady inflow toward the stem
// Point sources stay mono HRTF voices placed at their source:
//   crack      the direct shock (close: Friedlander; far: dull report)
//   fireball   the combustion roar of the rising fireball
// Close in, the listener is deafened (threshold shift): the mix dulls and a
// head-locked ringing takes over. The flash itself is silent.

const unit = x => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
const smooth = x => (x = unit(x), x * x * (3 - 2 * x));
const GROUND_SPEED = 2600;

// Seconds after detonation at which the shock reaches horizontal distance d:
// the simulated front inside the reach, sound speed beyond it.
export function shockArrival(e, d) {
  return d <= e.reach ? arrival(e, d) : arrival(e, e.reach) + (d - e.reach) / SOUND_SPEED;
}

// Score for one listener distance, in seconds after detonation.
export function nuclearScore(e, d) {
  const E = e.energy ??= impactEnergy(e);
  const shock = shockArrival(e, d);
  const close = d < e.reach;
  const p = close ? peakPressure(e, e.x + d, e.z) : 0;
  return {
    seismic: d / GROUND_SPEED,
    shock,
    blast: close ? shock + gustLag(e, d) : null,
    negative: close ? shock + gustLag(e, d) + E.duration * 2.6 : null,
    rumble: shock + .25,
    fireball: Math.min(shock, .25 + d / SOUND_SPEED),
    afterwind: E.travel * 1.1 + 2 + d / SOUND_SPEED * .25,
    // Threshold shift from the overpressure at the ear.
    deafen: p > .15 ? unit((p - .1) / .75) : 0,
  };
}

// Mono peak budget at full level before attenuation (hero bus, limiter after).
const PEAK = {
  crack_near: .19, crack_far: .15, fireball: .10, ears: .012,
  ground: .30, shock_near: .26, blast: .30, negative: .24, rumble: .24, afterwind: .10,
};
const FOA = new Set(['ground', 'shock_near', 'blast', 'negative', 'rumble', 'afterwind']);
// Cube of virtual speakers (world ambisonic frame a = east, b = north, c = up).
const SPEAKERS = [];
for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) SPEAKERS.push([a, b, c].map(v => v / Math.sqrt(3)));
// First-order max-rE decode, SN3D: (W + 3 rE (v . d)) / N with rE = 1/sqrt 3.
const DECODE = SPEAKERS.map(([a, b, c]) => { const k = Math.sqrt(3), n = SPEAKERS.length; return [1 / n, k * a / n, k * b / n, k * c / n]; });

export function createNuclearAudio(ctx, sim, { bank: loadBank = loadNuclearBank } = {}) {
  const live = [], events = [], flow = {};
  let bank = null, loading = null, decoder = null, decoderMix = null, retryAt = -Infinity;

  // Decode lazily per yield class; after a failure, try again no sooner than 10 s.
  function prime(ac, classKey = null) {
    if (!ac || sim.time < retryAt) return bank;
    if (bank && (!classKey || bank.classes?.[classKey])) return bank;
    if (loading) return bank;
    const job = loadBank(ac, classKey);
    if (job && typeof job.then === 'function') {
      loading = job;
      job.then(b => { if (loading === job) { bank = b; loading = null; } },
        () => { if (loading === job) { loading = null; retryAt = sim.time + 10; } });
    } else if (job) bank = job;
    else retryAt = sim.time + 10;
    return bank;
  }

  function impact(e) {
    if (e.water || e.secondary) return;
    prefetchNuclearAudio(globalThis.fetch, e.regional ? 'regional' : 'localized');
    events.push({ e, fired: new Set(), deafened: false });
  }

  // World-frame B-format bus decoded to eight HRTF voices around the head.
  function ensureDecoder(mix, ac) {
    if (decoder && decoderMix === mix) return decoder;
    disposeDecoder();
    const bus = [0, 1, 2, 3].map(() => {
      const g = ac.createGain();
      g.channelCount = 1; g.channelCountMode = 'explicit'; g.channelInterpretation = 'discrete';
      return g;
    });
    const speakers = SPEAKERS.map((v, k) => {
      const route = mix.createVoice(true);
      route.tag = 'speaker';
      const taps = DECODE[k].map((coef, ch) => {
        const tap = ac.createGain();
        tap.gain.value = coef;
        bus[ch].connect(tap);
        tap.connect(route.input);
        return tap;
      });
      return { v, route, taps, pr: {} };
    });
    decoderMix = mix;
    return decoder = { bus, speakers, first: true };
  }
  function disposeDecoder() {
    if (!decoder) return;
    for (const s of decoder.speakers) { for (const t of s.taps) t.disconnect(); s.route.dispose(); }
    for (const g of decoder.bus) g.disconnect();
    decoder = decoderMix = null;
  }
  // Speakers stay on a 10 m sphere in the listener's frame: the camera turns
  // the head, the field stays put in the world.
  function placeSpeakers(mix) {
    const f = mix.frame;
    for (const s of decoder.speakers) {
      const [a, b, c] = s.v, x = a, z = -b;
      const right = x * (f.rightX ?? 1) + z * (f.rightZ ?? 0), fwd = x * (f.fwdX ?? 0) + z * (f.fwdZ ?? -1);
      s.pr.hrtfX = right * 10; s.pr.hrtfY = c * 10; s.pr.hrtfZ = -fwd * 10;
      s.route.update(s.pr, 1, 18000, .14, decoder.first);
    }
    decoder.first = false;
  }

  function voice(mix, kind, ev, level, offset = 0, extra = null) {
    const ac = mix.context;
    const cls = bank.classes[ev.e.regional ? 'regional' : 'localized'];
    const stem = kind === 'ears' ? { at: 0, dur: bank.ears.duration, loop: false } : cls.stems[kind];
    if (!stem || offset >= stem.dur && !stem.loop) return;
    const src = ac.createBufferSource();
    src.buffer = kind === 'ears' ? bank.ears : FOA.has(kind) ? cls.foa : cls.mono;
    const v = { kind, ev, src, level, born: sim.time - offset, stem, pr: {}, ...extra };
    if (FOA.has(kind)) {
      const dec = ensureDecoder(mix, ac);
      v.gain = ac.createGain(); v.gain.gain.value = 0;
      v.lpf = ac.createBiquadFilter(); v.lpf.type = 'lowpass'; v.lpf.frequency.value = 16000;
      v.split = ac.createChannelSplitter(4);
      // Ambisonic channel order W Y Z X; Y and X are rotated onto a and b.
      v.rot = [0, 1, 2, 3].map(() => ac.createGain());
      src.connect(v.gain); v.gain.connect(v.lpf); v.lpf.connect(v.split);
      v.split.connect(dec.bus[0], 0); v.split.connect(dec.bus[3], 2);
      v.split.connect(v.rot[0], 3); v.split.connect(v.rot[1], 3);
      v.split.connect(v.rot[2], 1); v.split.connect(v.rot[3], 1);
      v.rot[0].connect(dec.bus[1]); v.rot[1].connect(dec.bus[2]);
      v.rot[2].connect(dec.bus[1]); v.rot[3].connect(dec.bus[2]);
    } else if (kind === 'ears') {
      if (!mix.earBus) return;
      v.gain = ac.createGain(); v.gain.gain.value = 0;
      src.connect(v.gain); v.gain.connect(mix.earBus);
    } else {
      v.route = mix.createVoice(true);
      v.route.tag = kind;
      src.connect(v.route.input);
    }
    if (stem.loop) { src.loop = true; src.loopStart = stem.at; src.loopEnd = stem.at + stem.dur; }
    update(v, mix, true);
    const start = stem.at + (stem.loop ? offset % stem.dur : offset);
    if (stem.loop) src.start(ac.currentTime, start);
    else src.start(ac.currentTime, start, stem.dur - offset);
    live.push(v);
  }
  function stop(i) {
    const v = live[i];
    try { v.src.stop(); } catch (_) { /* already ended */ }
    v.src.disconnect();
    v.gain?.disconnect(); v.lpf?.disconnect(); v.split?.disconnect();
    v.rot?.forEach(g => g.disconnect());
    v.route?.dispose();
    live.splice(i, 1);
  }

  const setGain = (param, value, ac, first) => {
    if (first || !param.setTargetAtTime) param.value = value;
    else param.setTargetAtTime(value, ac.currentTime, .035);
  };

  // Place and level one voice for the current frame. Returns its gain.
  function update(v, mix, first) {
    const { frame, frustum, state } = mix;
    const { e } = v.ev, age = sim.time - v.born, lx = frame.camX, lz = frame.camZ;
    const d = Math.max(1, Math.hypot(lx - e.x, lz - e.z));
    const ux = (e.x - lx) / d, uz = (e.z - lz) / d;
    const zoom = .55 + .45 * (frame.zNorm ?? 1);
    let level = v.level * zoom, dist = d;
    switch (v.kind) {
      case 'blast': level *= unit(Math.exp(-Math.max(0, age - 1) / (e.regional ? 10 : 7)) * 1.15); break;
      case 'afterwind':
        blastFlow(e, lx, lz, sim.time, flow);
        level *= unit(-flow.radial / 12) + unit(flow.y / 10) * .5;
        break;
      case 'ears': level *= Math.exp(-age / 4); break;
    }
    if (FOA.has(v.kind)) {
      const ac = v.gain.context;
      const gain = PEAK[v.kind] * unit(level);
      setGain(v.gain.gain, gain, ac, first);
      // Rotate the ground-zero frame (+X toward it, +Y to its left) onto the
      // world frame (a east, b north): left of a bearing (ux, uz) is (uz, -ux).
      const r = [ux, -uz, uz, ux];
      v.rot.forEach((g, i) => setGain(g.gain, r[i], ac, first));
      const cutoff = Math.min(18000, computeAirAbsorptionHz(d * .25, .42 + (state?.wetK || 0) * .48));
      setGain(v.lpf.frequency, cutoff, ac, first);
      return gain;
    }
    if (v.kind === 'ears') {
      const gain = PEAK.ears * unit(level);
      setGain(v.gain.gain, gain, v.gain.context, first);
      return gain;
    }
    let x, y, z, ref = 1e9;
    if (v.kind === 'fireball') {
      const c = COLUMNS.get(e);
      x = c?.x ?? e.x; z = c?.z ?? e.z;
      y = e.y + (c?.top ? Math.max(c.span * .5, c.top - c.span * .35) : e.radius);
      level *= unit((c?.glow ?? 1) * 1.4 + .25 * (c?.heat ?? 1) ** 2);
      ref = e.reach * 2.2;
    } else {
      // The crack comes from ground zero, low on the horizon.
      x = lx + ux * 25; y = frame.earY + 4; z = lz + uz * 25;
    }
    dist = Math.hypot(x - lx, y - frame.earY, z - lz);
    const att = ref >= 1e9 ? 1 : computeAttenuation(dist, 'point_spherical', ref, 60000);
    const pr = frustum.projectEntity(x, y, z, frame, 30, 1, v.pr);
    const gain = PEAK[v.kind] * unit(level) * att;
    const cutoff = Math.min(18000, computeAirAbsorptionHz(Math.max(dist, d) * .25, .42 + (state?.wetK || 0) * .48));
    v.route.update(pr, gain, cutoff, .35, first);
    return gain;
  }

  // Per frame: fire what the score says is due at this listener, place the rest.
  function step(mix) {
    if (!mix?.frame) return;
    if (!events.length && !live.length) return;
    const firstCls = events.length ? (events[0].e.regional ? 'regional' : 'localized') : null;
    if (!prime(mix.context, firstCls)) return;
    const { frame } = mix;
    for (const ev of events) {
      const { e, fired } = ev, age = sim.time - e.time;
      const d = Math.hypot(frame.camX - e.x, frame.camZ - e.z), f = d / e.reach;
      const s = nuclearScore(e, d);
      const near = smooth((1.3 - f) / .6), far = 1 - near;
      const pressure = d < e.reach ? peakPressure(e, e.x + d, e.z) : 0;
      const loud = unit(.35 + .65 * Math.min(1, pressure * 1.4)) * (d < e.reach ? 1 : e.reach / d);
      const fall = Math.min(1, (2 * e.reach / Math.max(d, 1)) ** .8);
      const clsKey = e.regional ? 'regional' : 'localized';
      const cls = bank.classes?.[clsKey];
      if (!cls) { prime(mix.context, clsKey); continue; }
      // Fire once, as late as the stem still has something to play: a bank
      // that arrives after the event joins it mid-way; the crack only on time.
      const due = (k, t, slack) => {
        if (t == null || fired.has(k) || age < t) return null;
        fired.add(k);
        const late = age - t;
        return late <= slack ? late : null;
      };
      const len = k => cls.stems[k]?.loop ? Infinity : cls.stems[k]?.dur ?? 0;
      let o;
      if ((o = due('ground', s.seismic, len('ground'))) != null) voice(mix, 'ground', ev, (.4 + .6 * near) * fall, o);
      if ((o = due('fireball', s.fireball, Infinity)) != null) voice(mix, 'fireball', ev, 1, o);
      if ((o = due('crack', s.shock, .3)) != null) {
        if (near > .02) voice(mix, 'crack_near', ev, loud * near, o);
        if (far > .02) voice(mix, 'crack_far', ev, Math.max(loud, .5 * fall) * far, o);
      }
      if (near > .02 && (o = due('shock_near', s.shock, len('shock_near'))) != null) voice(mix, 'shock_near', ev, loud * near, o);
      if ((o = due('blast', s.blast, len('blast'))) != null) voice(mix, 'blast', ev, (.3 + .7 * loud) * near, o);
      if ((o = due('negative', s.negative, len('negative'))) != null) voice(mix, 'negative', ev, .8 * near, o);
      if ((o = due('rumble', s.rumble, len('rumble'))) != null) voice(mix, 'rumble', ev, (.55 + .45 * far) * fall, o);
      if ((o = due('afterwind', s.afterwind, Infinity)) != null) voice(mix, 'afterwind', ev, 1, o);
      if (s.deafen > 0 && (o = due('ears', s.shock + .03, .5)) != null) {
        mix.deafen?.(s.deafen, 6 + 16 * s.deafen);
        voice(mix, 'ears', ev, s.deafen, o);
      }
    }
    if (decoder) placeSpeakers(mix);
    for (let i = live.length - 1; i >= 0; i--) {
      const v = live[i], age = sim.time - v.born;
      const gain = update(v, mix, false);
      const ended = !v.stem.loop && age > v.stem.dur;
      if (ended || (v.stem.loop && age > 8 && gain < 1e-4)) stop(i);
    }
    // Events end once every voice has played out.
    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i];
      if (sim.time - ev.e.time > ev.e.lifetime && !live.some(v => v.ev === ev)) events.splice(i, 1);
    }
    if (!live.length && !events.length) disposeDecoder();
  }

  // How hard the city bed should be held under the event right now. The flash
  // hushes the street before any sound arrives; the blast holds it down.
  function duck() {
    let k = 0;
    for (const { e } of events) {
      const age = sim.time - e.time;
      if (age >= 0 && age < 2.5) k = Math.max(k, .55 * smooth(age / .25));
    }
    for (const v of live) if (v.kind === 'crack_near' || v.kind === 'blast' || v.kind === 'shock_near') k = Math.max(k, .95);
    else if (v.kind === 'crack_far' || v.kind === 'rumble') k = Math.max(k, .7);
    return k;
  }

  function silence() {
    while (live.length) stop(live.length - 1);
    disposeDecoder();
  }
  function reset() {
    silence();
    events.length = 0;
  }
  return {
    impact, step, duck, silence, reset,
    prime: (classKey = null) => prefetchNuclearAudio(globalThis.fetch, classKey),
    stats: () => ({ events: events.length, voices: live.length, ready: !!bank, decoder: !!decoder }),
  };
}

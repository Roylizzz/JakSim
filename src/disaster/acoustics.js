import { computeAirAbsorptionHz, computeAttenuation } from '../audio/acoustic-propagation.js';
import { applyEqualPowerLoopCrossfade, clamp, safeSetTarget } from '../audio/event-director.js';
import { SOUND_SPEED } from '../audio/source-rules.js';
import { hash, rng } from './random.js';
import { createNuclearAudio } from './nuclear-audio.js';
import { createAlienAudio } from './alien-audio.js';

// Each family has reserved slots so a curtain-wall failure can't starve the impact.
// Mono peak budget before filtering and panning, all slots coincident: 0.89.
// Foreground families (entry, boom, impact) also skip the master compressor,
// so the blast keeps its transient while the city bed is ducked underneath it.
const sounds = {
  entry:          { slots: 2, peak: 0.085, ref: 3200, range: 14500, seconds: 1.65, loop: true },
  impact:         { slots: 2, peak: 0.195, ref: 2850, range: 14500, seconds: 12.20 },
  impact_besar:   { slots: 2, peak: 0.175, ref: 2600, range: 13500, seconds: 8.80 },
  impact_kecil:   { slots: 2, peak: 0.145, ref: 2100, range: 11000, seconds: 4.80 },
  boom:           { slots: 2, peak: 0.105, ref: 3100, range: 14500, seconds: 1.28 },
  blast_wind:     { slots: 2, peak: 0.072, ref: 1800, range: 9500,  seconds: 4.60 },
  aftermath_tail: { slots: 1, peak: 0.058, ref: 2800, range: 14000, seconds: 7.40 },
  glass:          { slots: 2, peak: 0.018, ref: 125,  range: 720,   seconds: 0.86 },
  collapse:       { slots: 2, peak: 0.040, ref: 280,  range: 1900,  seconds: 2.85 },
  collision:      { slots: 2, peak: 0.018, ref: 135,  range: 820,   seconds: 0.52 },
  fire:           { slots: 2, peak: 0.020, ref: 105,  range: 640,   seconds: 2.13, loop: true },
  // Earthquake ground roar: radiated by the ground under the listener.
  quake:          { slots: 2, peak: 0.165, ref: 3000, range: 14500, seconds: 3.40 },
  quake_groan:    { slots: 2, peak: 0.088, ref: 2400, range: 12000, seconds: 4.20 },
};
const rate = 22050;
const seam = 1024;
const warmOrder = ['boom', 'impact', 'impact_besar', 'impact_kecil', 'blast_wind', 'aftermath_tail', 'collision', 'glass', 'collapse', 'fire', 'quake', 'quake_groan'];
const tau = 2 * Math.PI;
const unit = x => Number.isFinite(x) ? clamp(x, 0, 1) : 0;
const foreground = kind => kind === 'entry' || kind === 'boom' || kind === 'impact'
  || kind === 'impact_besar' || kind === 'impact_kecil' || kind === 'blast_wind'
  || kind === 'aftermath_tail' || kind === 'quake' || kind === 'quake_groan';
// The projected ray is useful for panning but can be kilometres away from
// the listener for an overhead source. Keep distance independent of pitch.
function distance(frame, x, y, z) {
  return Math.hypot(x - frame.camX, y - frame.earY, z - frame.camZ);
}
const scale = size => size === 'regional' || size === 'raksasa' ? 1 : size === 'localized' ? .92 : size === 'besar' ? 0.82 : 0.63;
// How long the struck district stays quiet, and how many times the blast
// rolls back off the city's facades and the sky, by strike size.
export const AFTERMATH = Object.freeze({ kecil: 38, besar: 60, raksasa: 90, localized: 105, regional: 180 });
export const ECHOES = Object.freeze({ kecil: 0, besar: 1, raksasa: 2, localized: 2, regional: 3 });

// Pre-mix the correlated layers into a single source per emitter. One immutable
// buffer per material, with event-dependent pitch and independent loop offsets.
function* synth(ac, kind) {
  const spec = sounds[kind];
  const rand = rng(hash(kind));
  const buf = ac.createBuffer(1, Math.floor(spec.seconds * rate), rate);
  const pcm = buf.getChannelData(0);
  let low = 0, mid = 0, slow = 0, sub = 0, pop = 0, peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    if (i && !(i & 4095)) yield;
    const t = i / rate;
    const n = rand() * 2 - 1;
    mid += 0.24 * (n - mid);
    low += 0.047 * (mid - low);
    slow += 0.011 * (low - slow);
    sub += 0.0042 * (slow - sub);
    const body = (low - slow) * 8;
    const bass = slow * 14;
    const grit = n - mid;
    let sample;
    if (kind === 'impact') {
      // Giant meteor: massive layered N-wave shock + secondary pressure slap +
      // sustained roaring blast wind + multi-layered seismic sub-bass & deep tail.
      const u = t / 0.046;
      const wave = u < 1 ? (1 - 2 * u) * Math.min(1, i / 8) : 0;
      const s = Math.max(0, t - 0.046);
      const u2 = (s - 0.09) / 0.038;
      const layer2 = u2 >= 0 && u2 < 1 ? 0.55 * (1 - 2 * u2) : 0;
      const strike = (grit * 1.15 + 2.0 * body) * Math.exp(-10.5 * s);
      const thump = Math.sin(tau * (34 * s + 3.2 * (1 - Math.exp(-26 * s))));
      const windRoar = (0.7 * mid + 0.55 * body + 0.22 * grit) * (1 - Math.exp(-4.2 * s)) * Math.exp(-0.42 * s)
        * (0.78 + 0.22 * Math.sin(tau * 1.9 * s + 1.4 * Math.sin(tau * 0.52 * s)));
      const roll = (bass * 1.2 + 0.42 * body) * (1 + 0.34 * Math.sin(13 * s));
      // Layered seismic ground roll: falling 32 -> 18 Hz sub swell + deep earth groan.
      const swell = Math.sin(tau * (18 * s + 4.8 * (1 - Math.exp(-0.75 * s)))) * (1 - Math.exp(-5 * s)) * Math.exp(-0.24 * s);
      const swell2 = Math.sin(tau * (26 * s + 2.4 * (1 - Math.exp(-0.5 * s)))) * Math.max(0, 1 - Math.exp(-1.8 * Math.max(0, s - 0.9))) * Math.exp(-0.26 * Math.max(0, s - 0.9));
      const groan = (sub * 44 + 0.65 * bass) * (1 + 0.45 * Math.sin(1.7 * s)) * Math.exp(-0.22 * s);
      sample = wave * 1.7 + (u < 1 ? 0 : layer2 + strike + thump * Math.exp(-3.2 * s) + roll * Math.exp(-0.52 * s)
        + 0.62 * windRoar + 1.15 * swell + 0.58 * swell2 + 1.25 * groan
        + 0.38 * Math.sin(tau * (72 * s + 4.5 * (1 - Math.exp(-1.8 * s)))) * Math.exp(-0.26 * s));
    } else if (kind === 'impact_besar') {
      // Large meteor: heavy resonant N-wave crack, chest-slamming boom,
      // roaring gust wind, and structural ground rumble.
      const u = t / 0.036;
      const wave = u < 1 ? (1 - 2 * u) * Math.min(1, i / 7) : 0;
      const s = Math.max(0, t - 0.036);
      const strike = (grit * 1.2 + 1.9 * body) * Math.exp(-13.5 * s);
      const thump = Math.sin(tau * (44 * s + 2.8 * (1 - Math.exp(-30 * s))));
      const gust = (0.58 * mid + 0.48 * body + 0.25 * grit) * (1 - Math.exp(-6.5 * s)) * Math.exp(-0.78 * s)
        * (0.8 + 0.2 * Math.sin(tau * 3.1 * s));
      const swell = Math.sin(tau * (24 * s + 3.4 * (1 - Math.exp(-1.2 * s)))) * (1 - Math.exp(-7 * s)) * Math.exp(-0.42 * s);
      const groan = (sub * 32 + 0.52 * bass) * (1 + 0.35 * Math.sin(2.9 * s)) * Math.exp(-0.38 * s);
      sample = wave * 1.65 + (u < 1 ? 0 : strike + thump * Math.exp(-4.4 * s) + 0.55 * gust
        + 0.95 * swell + 0.92 * groan + 0.35 * body * Math.exp(-0.9 * s));
    } else if (kind === 'impact_kecil') {
      // Small meteor: sharp, violent, concentrated crack + tight whip gust + brief punchy thud.
      const u = t / 0.020;
      const wave = u < 1 ? (1 - 2 * u) * Math.min(1, i / 5) : 0;
      const s = Math.max(0, t - 0.020);
      const snap = (grit * 1.65 + 1.45 * body) * Math.exp(-22 * s);
      const punch = Math.sin(tau * (62 * s + 2.2 * (1 - Math.exp(-42 * s)))) * Math.exp(-7.5 * s);
      const whip = (0.45 * grit + 0.52 * mid) * (1 - Math.exp(-14 * s)) * Math.exp(-2.3 * s);
      const rumble = (bass * 0.72 + sub * 18) * Math.exp(-0.92 * s);
      sample = wave * 1.75 + (u < 1 ? 0 : snap + 0.95 * punch + 0.48 * whip + 0.78 * rumble);
    } else if (kind === 'blast_wind') {
      // Sweeping pressure-driven blast wind: rapid onset whip/roar decaying into turbulent gusts.
      const attack = 1 - Math.exp(-t * 9.5);
      const tail = Math.exp(-t * 0.62);
      const mod = 0.72 + 0.28 * Math.sin(tau * 1.65 * t + 1.8 * Math.sin(tau * 0.43 * t));
      const howl = Math.sin(tau * (118 * t - 14 * Math.sin(tau * 0.31 * t))) * 0.14 * body;
      sample = (0.65 * mid + 0.72 * body + 0.38 * grit + 0.42 * bass + howl) * attack * tail * mod;
    } else if (kind === 'aftermath_tail') {
      // Atmospheric pressure recovery & distant canyon reverberation tail.
      const env = Math.min(1, t / 0.85) * Math.exp(-t * 0.34);
      const breath = 0.7 + 0.3 * Math.sin(tau * 0.65 * t + 1.2 * Math.sin(tau * 0.21 * t));
      sample = (sub * 36 + bass * 0.95 + 0.32 * body + 0.08 * mid) * env * breath;
    } else if (kind === 'boom') {
      // Paired pressure cracks and the short, turbulent wake of an airburst.
      const u = t / .032, v = (t - .094) / .021;
      const shock = u < 1 ? (1 - 2*u) * Math.min(1, i/5) : 0;
      const echo = v >= 0 && v < 1 ? 1 - 2*v : 0;
      const crack = Math.sin(tau * (31 * t + 3 * (1 - Math.exp(-5 * t)))) * Math.exp(-2.2 * t);
      sample = 1.6*shock + echo + (body + .44*grit + .55*bass) * Math.exp(-3.4*t) + .5 * crack;
    } else if (kind === 'entry') {
      sample = (body + bass + mid * 0.6 + .64*Math.sin(tau*54*t + 1.7*Math.sin(tau*4*t))) * (1 + 0.28 * Math.sin(33 * t)) + 0.16 * grit
        + .31 * Math.sin(tau * 117 * t + 2.6 * Math.sin(tau * 11 * t)) * (.7 + mid);
    } else if (kind === 'fire') {
      pop = rand() < 22 / rate ? rand() : pop * 0.984;
      sample = 0.42 * body + 0.2 * mid + grit * (0.06 + pop * 1.6);
    } else if (kind === 'glass') {
      pop = !i || rand() < 37 / rate ? 0.5 + rand() : pop * 0.993;
      const ring = Math.sin(tau * 2351 * t) + 0.6 * Math.sin(tau * 3869 * t);
      sample = (grit * pop + ring * (0.06 + pop * 0.3)) * Math.exp(-4.5 * t);
    } else if (kind === 'quake') {
      // Subterranean ground roar: heavy <45 Hz bedrock rumble + fractured stone/rattle bursts.
      pop = !i || rand() < 13 / rate ? rand() : pop * 0.9982;
      const swell = Math.min(1, t / .42) * Math.min(1, (spec.seconds - t) / .65);
      const surge = 1 + .42 * Math.sin(tau * 1.45 * t + 2.3 * Math.sin(tau * .37 * t));
      const roll = (sub * 48 + bass * 1.35 + .52 * body) * surge;
      const grind = (.24 * grit * pop + .11 * mid * (0.4 + 0.6 * pop));
      sample = (roll + grind) * swell;
    } else if (kind === 'quake_groan') {
      // Deep structural steel/concrete torsion groan + low basin sub-swell (supertalls & megathrust).
      pop = !i || rand() < 6 / rate ? rand() : pop * 0.999;
      const swell = Math.min(1, t / .75) * Math.min(1, (spec.seconds - t) / .95);
      const fBase = 58 + 14 * Math.sin(tau * .28 * t);
      const groan = Math.sin(tau * fBase * t + 2.1 * Math.sin(tau * .52 * t)) * .34
        + Math.sin(tau * (fBase * 1.498) * t + .7) * .22
        + Math.sin(tau * (fBase * 2.13) * t) * .11;
      sample = (sub * 36 + bass * .85 + groan * (.45 + .55 * pop) + .09 * grit * pop) * swell;
    } else if (kind === 'collapse') {
      pop = !i || rand() < 11 / rate ? rand() : pop * 0.998;
      sample = (body * (0.6 + pop) + 0.7 * bass + (grit + mid) * pop) * Math.exp(-1.28 * t);
    } else {
      const metal = Math.sin(tau * 339 * t) + 0.5 * Math.sin(tau * 917 * t);
      sample = (body + grit) * Math.exp(-27 * t) + metal * Math.exp(-12 * t);
    }
    pcm[i] = sample * (spec.loop ? 1 : Math.min(1, (pcm.length - i - 1) / 256));
  }
  if (spec.loop) applyEqualPowerLoopCrossfade(pcm, seam);
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  for (let i = 0; i < pcm.length; i++) pcm[i] /= peak;
  return buf;
}

export function createAcoustics(ctx, sim) {
  const scope = ctx.resources?.createScope('disaster-acoustics');
  const buffers = new Map();
  const builders = new Map();
  const freeRoutes = [], heroRoutes = [];
  const voices = [];
  const pending = [];
  const projection = {};
  let activeMix = null;
  let lastFrame = null, disposed = false, played = 0, dropped = 0;
  let wreckIndex = 0, debrisIndex = 0, aftermath = null;
  // A surface burst has its own score; the meteor impact sample is not reused.
  const nuclear = createNuclearAudio(ctx, sim);
  const alien = createAlienAudio(ctx, sim);

  // Spread synthesis across flight ticks. If enabled mid-impact, finish only the
  // requested sound synchronously; never queue background work past a reset.
  function prepare(ac, kind, urgent) {
    if (buffers.has(kind)) return buffers.get(kind);
    if (!builders.has(kind)) builders.set(kind, synth(ac, kind));
    const builder = builders.get(kind);
    let chunk;
    do { chunk = builder.next(); } while (urgent && !chunk.done);
    if (!chunk.done) return;
    builders.delete(kind);
    buffers.set(kind, chunk.value);
    return chunk.value;
  }

  function enqueue(kind, at, x, y, z, level, seed, pitch = 1) {
    const mix = ctx.audio?.spatialMix;
    if (disposed || !mix || !Number.isFinite(at + x + y + z) || !(level > 0)) return;
    const d = distance(mix.frame, x, y, z);
    const spec = sounds[kind];
    if (!(d < spec.range)) return;
    const priority = level * computeAttenuation(d, 'point_spherical', spec.ref, spec.range);
    let count = 0, weakest = -1;
    for (let i = 0; i < pending.length; i++) {
      if (pending[i].kind !== kind) continue;
      count++;
      if (weakest < 0 || pending[i].priority < pending[weakest].priority) weakest = i;
    }
    if (count >= 8) {
      dropped++;
      if (priority <= pending[weakest].priority) return;
      pending.splice(weakest, 1);
    }
    // Zoom is a virtual elevation change. Preserve horizontal travel time
    // without making a centred strike wait seven seconds at overview zoom.
    const travel = Math.hypot(x - mix.frame.camX, z - mix.frame.camZ,
      Math.min(Math.abs(y - mix.frame.earY), kind === 'boom' ? 245 : 86));
    pending.push({ kind, x, y, z, level: unit(level), seed, pitch, priority, at: at + travel / SOUND_SPEED });
  }

  function impact(e) {
    if (!e.secondary) aftermath = e;
    if (e.nuclear) { nuclear.impact(e); return; }
    if (e.implode) return;
    const size = scale(e.size), onset = e.time;
    const impactKind = e.secondary ? 'collision' : e.size === 'kecil' ? 'impact_kecil'
      : e.size === 'besar' ? 'impact_besar' : 'impact';
    const impactPitch = e.secondary ? 0.5 : e.size === 'kecil' ? 1.04 : e.size === 'besar' ? 0.96 : 0.88;
    // Fragment strikes can precede their parent. Never lease a main shock slot for one.
    enqueue(impactKind, onset, e.x, e.y, e.z,
      size * (e.water ? 0.68 : 1) * unit(e.strength ?? 1), e.seed, impactPitch);
    // Physical meteor impacts carry choreographed spatial layers (never all at t = 0):
    // seismic ground-wave precursor -> blast wind sweep -> distributed debris -> aftermath tail.
    if (!e.secondary && !e.water && Number.isFinite(e.crater) && e.crater > 0 && Number.isFinite(e.reach) && e.reach > 0) {
      const mix = ctx.audio?.spatialMix;
      const dCam = mix ? distance(mix.frame, e.x, e.y ?? 0, e.z) : 0;
      const big = e.size === 'raksasa' ? 2 : e.size === 'besar' ? 1 : 0;
      // 1) Seismic ground-wave rumble arrives ahead of airborne shock at distance.
      if (big >= 1 && dCam > 95 && Number.isFinite(e.speed) && e.speed > 0) {
        const tGround = onset + dCam / (e.speed * 6);
        const tAir = onset + dCam / SOUND_SPEED;
        if (tGround + 0.12 < tAir) {
          choreo.push({ kind: 'quake', at: tGround, x: e.x, y: e.y ?? 0, z: e.z,
            level: big === 2 ? 0.82 : 0.55, seed: (e.seed ^ 0x2419) >>> 0, pitch: big === 2 ? 0.68 : 0.84, immediate: true });
        }
      }
      // 2) Blast wind sweep (whip / roaring gust / sustained roar) trailing the shock front.
      const windDelay = big === 2 ? 0.42 : big === 1 ? 0.34 : 0.24;
      choreo.push({ kind: 'blast_wind', at: onset + windDelay, x: e.x, y: (e.y ?? 0) + 12, z: e.z,
        level: big === 2 ? 0.95 : big === 1 ? 0.78 : 0.54, seed: (e.seed ^ 0x3b71) >>> 0,
        pitch: big === 2 ? 0.72 : big === 1 ? 0.96 : 1.38, immediate: false });
      // 3) Distributed secondary ejecta/debris impacts around the crater ring.
      const rand = rng((e.seed ^ 0x61a3) >>> 0);
      const rainCount = big === 2 ? 6 : big === 1 ? 4 : 2;
      for (let i = 0; i < rainCount; i++) {
        const ang = rand() * tau;
        const rad = e.crater * (0.9 + rand() * (1.2 + 0.9 * big));
        choreo.push({ kind: 'collision', at: onset + 1.15 + i * (0.42 + 0.28 * rand()),
          x: e.x + Math.cos(ang) * rad, y: e.y ?? 0, z: e.z + Math.sin(ang) * rad,
          level: (0.45 + 0.45 * rand()) * (0.65 + 0.2 * big),
          seed: (e.seed ^ (0x900 + i * 37)) >>> 0, pitch: 0.52 + 0.58 * rand(), immediate: false });
      }
      // 4) Extended atmospheric aftermath tail for large and giant strikes.
      if (big >= 1) {
        choreo.push({ kind: 'aftermath_tail', at: onset + (big === 2 ? 3.2 : 2.1), x: e.x, y: (e.y ?? 0) + 30, z: e.z,
          level: big === 2 ? 0.88 : 0.56, seed: (e.seed ^ 0x77c5) >>> 0, pitch: big === 2 ? 0.78 : 1.05, immediate: false });
      }
      choreo.sort((a, b) => a.at - b.at);
    }
    // One rolling-thunder train at a time: a burst of strikes shares it.
    if (e.secondary || e.water || pending.some(v => v.kind === 'boom')) return;
    // Rolling thunder: delayed, lower, softer reflections of the blast.
    for (let i = 0; i < (ECHOES[e.size] ?? 0); i++) {
      enqueue('boom', onset + .55 + i * (.8 + .6 * size), e.x, e.y, e.z,
        size * (.62 - .18 * i), (e.seed ^ (0x51 + i)) >>> 0, .92 - size * .3 - .1 * i);
    }
  }

  function damage(record) {
    const { entity, state, time, seed, pressure } = record;
    if (!entity || !state) return;
    const { x, z, y0, y1 } = entity;
    const k = 0.35 + 0.65 * unit(pressure);
    enqueue('glass', time, x, (y0 + y1) / 2, z, k, seed);
    if (state >= 3) enqueue('collapse', time + 0.09, x, record.cutY ?? y0, z, k, seed);
  }

  function collision(e) {
    const glass = e.material === 'glass';
    const area = e.sx * e.sz;
    const pitch = area > 0 ? clamp(1.4 / Math.sqrt(area), 0.45, 1.3) : 1;
    enqueue(glass ? 'glass' : 'collision', e.time ?? sim.time, e.x, e.y ?? ctx.getGroundY(e.x, e.z), e.z,
      unit(e.power ?? e.strength ?? 0.65), e.seed ?? hash(e.id), glass ? 1 : pitch);
  }

  function locate(v, mix, first) {
    const { x, y, z, kind, level } = v;
    const { state, frame, frustum } = mix;
    const spec = sounds[kind];
    const pr = frustum.projectEntity(x, y, z, frame, 12, 1, projection);
    const occ = frustum.sampleBuildingOcclusion(x, y, z, frame);
    const model = kind === 'entry' ? 'elevated_aviation' : 'point_spherical';
    const hero = foreground(kind), d = distance(frame, x, y, z);
    const att = computeAttenuation(d, model, spec.ref, spec.range);
    const zoom = hero ? .36 + .64 * frame.zNorm : 1;
    const gain = spec.peak * level * att * zoom * (hero ? .92 + .08 * pr.hear : .72 + .28 * pr.hear) * (1 - (hero ? .32 : .62) * occ);
    const cutoff = computeAirAbsorptionHz(hero ? d*.20 : d, 0.42 + state.wetK * 0.48);
    const wet = frustum.computeReverbSend(d / spec.range, occ, state.canyonH, state.nightK > 0.55);
    const air = hero ? Math.max(1650, frame.airLPF) : frame.airLPF;
    v.audibility = gain / spec.peak;
    v.route.update(pr, first && spec.loop ? 0 : gain, Math.min(cutoff, air) * (1 - 0.77 * occ), wet, first);
  }

  function start(v, mix) {
    const spec = sounds[v.kind];
    let count = 0;
    for (const other of voices) if (other.kind === v.kind) count++;
    if (count >= spec.slots) { dropped++; return; }
    const pool = foreground(v.kind) ? heroRoutes : freeRoutes;
    v.route = pool.pop() ?? mix.createVoice(foreground(v.kind));
    const ac = v.route.input.context;
    const src = v.source = ac.createBufferSource();
    src.buffer = prepare(ac, v.kind, true);
    src.loop = !!spec.loop;
    if (src.loop) src.loopStart = seam / rate;
    const variation = rng(hash(v.seed))();
    src.playbackRate.value = v.pitch * (0.94 + 0.12 * variation);
    src.connect(v.route.input);
    locate(v, mix, true);
    const offset = spec.loop ? src.buffer.duration * variation : 0;
    src.start(ac.currentTime, offset);
    v.started = ac.currentTime;
    v.end = spec.loop ? Infinity : ac.currentTime + src.buffer.duration / src.playbackRate.value;
    voices.push(v);
    played++;
  }

  function stop(i) {
    const v = voices[i];
    v.source.stop();
    v.source.disconnect();
    (foreground(v.kind) ? heroRoutes : freeRoutes).push(v.route);
    voices.splice(i, 1);
  }

  function loops(kind, items, mix) {
    const entry = kind === 'entry';
    const spec = sounds[kind];
    let a, b, best = 0, next = 0;
    for (const obj of items) {
      if (obj.secondary) continue;
      const { x, y, z } = obj;
      if (!Number.isFinite(x + y + z)) continue;
      const d = distance(mix.frame, x, y, z);
      if (!(d < spec.range) || (!entry && obj.age < d / SOUND_SPEED)) continue;
      const level = entry ? scale(obj.size) : unit(obj.intensity ?? 1);
      let score = level * computeAttenuation(d, 'point_spherical', spec.ref, spec.range);
      // Prefer incumbents within 15% to avoid voice chatter between adjacent fires.
      for (const v of voices) if (v.obj === obj) score *= 1.15;
      if (score > best) { b = a; next = best; a = obj; best = score; }
      else if (score > next) { b = obj; next = score; }
    }
    for (let i = voices.length - 1; i >= 0; i--) {
      const v = voices[i];
      if (v.kind === kind && v.obj !== a && v.obj !== b) stop(i);
    }
    for (let i = 0; i < spec.slots; i++) {
      const obj = i ? b : a;
      if (!obj) break;
      const { x, y, z, seed } = obj;
      const heat = unit(obj.heat);
      const level = entry ? scale(obj.size) * (0.62 + heat * 0.38) : unit(obj.intensity ?? 1);
      let pitch = 1;
      if (entry) {
        const dx = mix.frame.camX - x, dy = mix.frame.earY - y, dz = mix.frame.camZ - z;
        // Compress the radial pitch shift at high speeds so a flyby never
        // crosses the sonic singularity or sends an extreme rate to Web Audio.
        const closing = (dx*(obj.vx ?? 0) + dy*(obj.vy ?? 0) + dz*(obj.vz ?? 0))
          / Math.max(1, Math.hypot(dx, dy, dz));
        pitch = (.70 + heat*.50) * (1 + .31*Math.tanh(closing / SOUND_SPEED));
      }
      let active;
      for (const v of voices) if (v.obj === obj) active = v;
      if (!active) start({ kind, obj, x, y, z, seed, level, pitch }, mix);
      else {
        active.x = x; active.y = y; active.z = z; active.level = level;
        if (entry) safeSetTarget(active.source.playbackRate, pitch, active.source.context.currentTime, 0.08);
      }
    }
  }

  function silence() {
    activeMix?.duckCity?.(0);
    activeMix = null;
    nuclear.silence();
    while (voices.length) stop(voices.length - 1);
    while (freeRoutes.length) freeRoutes.pop().dispose();
    while (heroRoutes.length) heroRoutes.pop().dispose();
    pending.length = 0;
    lastFrame = null;
  }

  // Earthquake schedule: a P-wave boom, then the roar in overlapping
  // segments through the strong phase, louder at the envelope peak.
  const rumbles = [];
  // Meteor multi-layer choreography queue (seismic precursor, blast wind,
  // distributed debris impacts, atmospheric aftermath tail).
  const choreo = [];
  function stepChoreo(mix) {
    while (choreo.length && choreo[0].at <= sim.time + .02) {
      const c = choreo.shift();
      if (c.immediate) {
        const spec = sounds[c.kind];
        const d = distance(mix.frame, c.x, c.y, c.z);
        if (d < spec.range) start({ kind: c.kind, x: c.x, y: c.y, z: c.z, level: unit(c.level), seed: c.seed, pitch: c.pitch }, mix);
      } else {
        enqueue(c.kind, c.at, c.x, c.y, c.z, c.level, c.seed, c.pitch);
      }
    }
  }
  function quake(r) {
    if (!(r.level > 0)) return;
    const kind = r.kind || 'crustal';
    const td = Math.max(3.5, Math.min(52, r.td || 14));
    // Distinct seismic acoustic signature per source mechanism:
    // - intraslab: explosive underground vertical P-wave thump -> taut high-energy rumble
    // - crustal: sharp brittle rupture crack + rapid violent S-wave roar
    // - megathrust: deep ominous P-rumble -> massive sustained basin swell + structural steel groaning
    const pLevel = kind === 'intraslab' ? .95 * r.level : kind === 'crustal' ? .76 * r.level : .48 * r.level;
    const pPitch = kind === 'intraslab' ? .34 : kind === 'crustal' ? .56 : .38;
    rumbles.push({ kind: 'boom', at: r.tP, level: pLevel, pitch: pPitch, r });
    if (kind === 'crustal' && r.level > .35) {
      rumbles.push({ kind: 'boom', at: r.tS, level: .68 * r.level, pitch: .74, r });
    }
    const stride = kind === 'megathrust' ? 2.5 : 2.1;
    const span = td * 1.08, n = Math.max(2, Math.min(22, Math.ceil(span / stride)));
    for (let i = 0; i < n; i++) {
      const tauS = i * stride, u = tauS / Math.max(1.2, .22 * td), env = u ** 1.25 * Math.exp(1.25 * (1 - u));
      const basePitch = kind === 'megathrust' ? .64 : kind === 'intraslab' ? .92 : .84;
      rumbles.push({ kind: 'quake', at: r.tS - .45 + tauS, level: r.level * Math.max(.22, Math.min(1, env)), pitch: basePitch + .11 * Math.sin(i * 1.7), r });
      if (kind === 'megathrust' && i >= 1 && i % 2 === 1 && env > .28) {
        rumbles.push({ kind: 'quake_groan', at: r.tS + tauS + .35, level: r.level * Math.min(.88, env * .85), pitch: .72 + .14 * Math.sin(i * 2.3), r });
      } else if (kind === 'crustal' && i === 1 && r.level > .45) {
        rumbles.push({ kind: 'quake_groan', at: r.tS + 1.4, level: r.level * .52, pitch: 1.05, r });
      }
    }
    rumbles.sort((a, b) => a.at - b.at);
  }
  function stepRumbles() {
    const focus = ctx.CAM?.cur;
    while (rumbles.length && rumbles[0].at <= sim.time + .25) {
      const v = rumbles.shift();
      if (!focus) continue;
      enqueue(v.kind, Math.max(sim.time, v.at), focus.x, ctx.getGroundY?.(focus.x, focus.z) ?? 0, focus.z, v.level, (v.r.seed ^ hash(v.at)) >>> 0, v.pitch);
    }
  }

  function step() {
    if (disposed) return;
    if (rumbles.length) stepRumbles();
    const mix = ctx.audio?.spatialMix;
    const { fires, wrecks, debris } = sim.ledger;
    if (!mix) {
      wreckIndex = wrecks.length;
      debrisIndex = debris.length;
      silence();
      return;
    }
    activeMix = mix;
    if (choreo.length) stepChoreo(mix);
    nuclear.step(mix);
    while (wreckIndex < wrecks.length) collision(wrecks[wreckIndex++]);
    while (debrisIndex < debris.length) collision(debris[debrisIndex++]);
    if (sim.projectiles.length && voices.length && buffers.size <= warmOrder.length) {
      for (const kind of warmOrder) {
        if (buffers.has(kind)) continue;
        prepare(voices[0].source.context, kind, false);
        break;
      }
    }
    const refresh = lastFrame !== mix.frame;
    if (refresh) {
      lastFrame = mix.frame;
      loops('entry', sim.projectiles, mix);
      loops('fire', fires, mix);
      for (let i = voices.length - 1; i >= 0; i--) {
        const v = voices[i];
        if (v.source.context.currentTime >= v.end) stop(i);
        else locate(v, mix, false);
      }
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      const v = pending[i];
      const age = sim.time - v.at;
      if (age < 0) continue;
      pending.splice(i, 1);
      if (age < 0.15) start(v, mix);
      else dropped++;
    }
    alien.step(refresh);
    if (refresh) {
      let duck = 0;
      for (const v of voices) {
        if (!foreground(v.kind)) continue;
        const age = v.source.context.currentTime - v.started;
        // Hold the city under the blast for ~3 s, then let it creep back over ~6 s.
        const envelope = v.kind === 'entry' ? .6
          : (v.kind === 'impact' || v.kind === 'impact_besar' || v.kind === 'impact_kecil') ? .93 * unit(1.5 - age * .19)
          : v.kind === 'blast_wind' ? .76 * unit(1.4 - age * .35)
          : v.kind === 'aftermath_tail' ? .55 * unit(1.3 - age * .22)
          : .8 * unit(1.55 - age*.49);
        duck = Math.max(duck, envelope * unit(v.audibility * 8));
      }
      // After the strike the district goes quiet: traffic stops, people run.
      // Hold the city bed down well past the impact sample, then release it
      // over a minute, scaled by how audible the strike is from the camera.
      if (aftermath) {
        const age = sim.time - aftermath.time;
        const near = computeAttenuation(distance(mix.frame, aftermath.x, aftermath.y ?? 0, aftermath.z),
          'point_spherical', sounds.impact.ref, sounds.impact.range);
        const span = AFTERMATH[aftermath.size] ?? 60;
        const hold = .93 - .23 * unit((age - span / 6) / 6);
        duck = Math.max(duck, age < 0 ? 0 : hold * unit((span - age) / (span / 3)) * unit(near * 8));
        if (age > span) aftermath = null;
      }
      mix.duckCity?.(Math.max(duck, nuclear.duck(), alien.duck()));
    }
  }

  function reset() {
    silence();
    nuclear.reset();
    alien.reset();
    buffers.clear();
    builders.clear();
    wreckIndex = debrisIndex = played = dropped = 0;
    aftermath = null;
    rumbles.length = 0;
    choreo.length = 0;
  }

  function cleanup() {
    disposed = true;
    reset();
  }
  scope?.trackCleanup(cleanup);
  return {
    step, impact, damage, collision, reset, quake,
    alienArrival: alien.arrival,
    alienLightning: alien.lightning,
    alienEmergeStage: alien.emergeStage,
    alienGait: alien.gait,
    alienFootContact: alien.footContact,
    alienLegLift: alien.legLift,
    alienHorn: alien.horn,
    alienCharge: alien.charge,
    alienProjectile: alien.projectile,
    alienRiftOpen: alien.riftOpen,
    alienRiftUpdate: alien.riftUpdate,
    alienRiftCollapse: alien.riftCollapse,
    alienDeath: alien.death,
    alienRemoveUnit: alien.removeUnit,
    alienEmerge: alien.emerge,
    alienStep: alien.stepImpact,
    alienStats: alien.stats,
    launch(p) {
      enqueue('boom', sim.time, p.x, p.y, p.z, .87*scale(p.size), p.seed ^ 0x7c51, 1.34);
    },
    airburst(p) {
      enqueue('boom', sim.time, p.x, p.y, p.z, scale(p.size), p.seed ^ p.bursts, p.bursts === 1 ? 1.18 : .87);
    },
    dispose: () => scope ? scope.dispose() : cleanup(),
    stats: () => ({ voices: voices.length, pending: pending.length, played, dropped }),
    nuclearStats: () => nuclear.stats(),
    // Fetch the requested nuclear yield class score on demand when a burst launches.
    prime: (classKey = null) => nuclear.prime(classKey),
  };
}

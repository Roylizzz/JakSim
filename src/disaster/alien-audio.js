import { computeAirAbsorptionHz, computeAttenuation } from '../audio/acoustic-propagation.js';
import { applyEqualPowerLoopCrossfade, clamp, safeSetTarget } from '../audio/event-director.js';
import { SOUND_SPEED } from '../audio/source-rules.js';
import { hash, rng } from './random.js';

const RATE = 22050;
const SEAM = 1024;
const TAU = Math.PI * 2;
const MAX_TOTAL_VOICES = 14;
const unit = x => (Number.isFinite(x) ? clamp(x, 0, 1) : 0);

// Bespoke Alien Incursion procedural sound bank. Zero meteor/nuclear buffer reuse.
// Colossal alien audio routes through heroBus with mandatory binaural HRTF panning and
// dynamic ambient ducking so the horn, mechanical stride, stomps, and rift dominate Jakarta's mix.
const ALIEN_SOUNDS = Object.freeze({
  alien_arrival:     { slots: 2, peak: 0.125, ref: 1800, range: 11000, seconds: 3.80, loop: false, hero: false },
  alien_lightning:   { slots: 3, peak: 0.175, ref: 2600, range: 14500, seconds: 2.65, loop: false, hero: true },
  emerge_pressure:   { slots: 2, peak: 0.13,  ref: 1400, range: 9500,  seconds: 3.00, loop: false, hero: true },
  emerge_fracture:   { slots: 2, peak: 0.145, ref: 1500, range: 10000, seconds: 2.45, loop: false, hero: true },
  emerge_breach:     { slots: 2, peak: 0.17,  ref: 2100, range: 12000, seconds: 3.40, loop: false, hero: true },
  emerge_struggle:   { slots: 2, peak: 0.13,  ref: 1400, range: 9500,  seconds: 2.50, loop: false, hero: true },
  emerge_settle:     { slots: 2, peak: 0.155, ref: 1900, range: 11500, seconds: 2.80, loop: false, hero: true },
  alien_horn:        { slots: 2, peak: 0.26,  ref: 6800, range: 28000, seconds: 7.60, loop: false, hero: true },
  gait_drone:        { slots: 3, peak: 0.072, ref: 1900, range: 13500, seconds: 4.00, loop: true,  hero: true },
  leg_lift:          { slots: 3, peak: 0.068, ref: 1400, range: 9500,  seconds: 1.85, loop: false, hero: true },
  foot_impact:       { slots: 3, peak: 0.148, ref: 2800, range: 17000, seconds: 3.10, loop: false, hero: true },
  foot_splash:       { slots: 3, peak: 0.135, ref: 1800, range: 12000, seconds: 2.40, loop: false, hero: true },
  foot_crush:        { slots: 2, peak: 0.072, ref: 1900, range: 12000, seconds: 2.50, loop: false, hero: true },
  rift_charge:       { slots: 2, peak: 0.155, ref: 2400, range: 13500, seconds: 3.20, loop: false, hero: true },
  rift_projectile:   { slots: 2, peak: 0.145, ref: 2000, range: 11500, seconds: 2.40, loop: true,  hero: true },
  rift_maelstrom:    { slots: 2, peak: 0.16,  ref: 2400, range: 14000, seconds: 5.00, loop: true,  hero: true },
  rift_collapse:     { slots: 2, peak: 0.20,  ref: 2800, range: 15000, seconds: 3.40, loop: false, hero: true },
  alien_death_groan: { slots: 2, peak: 0.185, ref: 3000, range: 16000, seconds: 4.80, loop: false, hero: true },
  alien_death_crash: { slots: 2, peak: 0.148, ref: 3200, range: 16500, seconds: 3.60, loop: false, hero: true },
});

function makeSvf() { return { lp: 0, bp: 0 }; }
function stepSvf(st, x, fc, damp) {
  const f = Math.min(0.84, 2 * Math.sin(Math.PI * clamp(fc, 18, RATE * 0.16) / RATE));
  const q = Math.max(0.28, damp);
  const hp = x - st.lp - q * st.bp;
  st.bp += f * hp;
  st.lp += f * st.bp;
  return st;
}

function synthAlienBuffer(ac, kind) {
  const spec = ALIEN_SOUNDS[kind];
  const rand = rng(hash(`alien-v4:${kind}`));
  const len = Math.floor(spec.seconds * RATE);
  const buf = ac.createBuffer(1, len, RATE);
  const pcm = buf.getChannelData(0);
  let low = 0, mid = 0, slow = 0, sub = 0, pop = 0, crack = 0, peak = 0;
  // Phase-integrated oscillator accumulators (guarantees exact instantaneous pitch on sweeping horns/servos/impacts).
  let ph0 = 0, ph1 = 0, ph2 = 0, ph3 = 0, ph4 = 0, ph5 = 0, ph6 = 0, ph7 = 0, ph8 = 0, ph9 = 0, ph10 = 0, ph11 = 0;
  let jit = 0, guttural = 0, dcX = 0, dcY = 0, outLp = 0;
  let dly = null, dlyIdx = 0, dlyLp = 0, dlyLp2 = 0;
  const f1Svf = makeSvf(), f2Svf = makeSvf(), f3Svf = makeSvf(), f4Svf = makeSvf(), f5Svf = makeSvf();
  if (kind === 'alien_horn') dly = new Float32Array(Math.ceil(1.78 * RATE));
  else if (kind === 'alien_death_groan') dly = new Float32Array(Math.ceil(1.18 * RATE));
  else if (kind === 'foot_impact' || kind === 'alien_death_crash') dly = new Float32Array(Math.ceil(1.22 * RATE));
  const dt = 1 / RATE;

  for (let i = 0; i < len; i++) {
    const t = i / RATE;
    const n = rand() * 2 - 1;
    mid += 0.24 * (n - mid);
    low += 0.048 * (mid - low);
    slow += 0.011 * (low - slow);
    sub += 0.0042 * (slow - sub);
    const body = (low - slow) * 7.5;
    const grit = n - mid;
    let s = 0;

    if (kind === 'alien_arrival') {
      // Ionospheric pressure drop + ominous sub-current + distant charged static shimmer
      const env = Math.min(1, t / 0.45) * Math.min(1, (spec.seconds - t) / 0.75);
      const swell = 0.65 + 0.35 * Math.sin(TAU * 0.62 * t);
      const hum = Math.sin(TAU * (33 * t + 0.8 * Math.sin(TAU * 0.45 * t))) * 0.55
        + Math.sin(TAU * 36.7 * t) * 0.38;
      pop = rand() < 28 / RATE ? rand() : pop * 0.992;
      const ion = grit * (0.08 + 0.65 * pop) * (0.4 + 0.6 * (t / spec.seconds));
      const press = (sub * 46 + slow * 14) * swell;
      s = (press * 0.72 + hum * 0.55 + ion * 0.48) * env;
    } else if (kind === 'alien_lightning') {
      // Multi-return-stroke colossal arc crack (3 staggered strokes) + ozone sizzle + sky-to-bedrock rolling thunder
      const st1 = (grit * 2.2 + body * 1.45) * Math.exp(-32 * t);
      const t2 = Math.max(0, t - 0.085);
      const st2 = t > 0.085 ? (grit * 1.85 + body * 1.2) * Math.exp(-36 * t2) * 0.85 : 0;
      const t3 = Math.max(0, t - 0.205);
      const st3 = t > 0.205 ? (grit * 1.5 + body * 0.95) * Math.exp(-28 * t3) * 0.68 : 0;
      const arc = Math.tanh((Math.sin(TAU * (520 * t * Math.exp(-3.1 * t) + 2.4 * Math.sin(TAU * 76 * t))) * 1.9)) * Math.exp(-9.5 * t) * 0.65;
      const ozone = grit * 0.62 * Math.exp(-3.4 * t) * (0.5 + 0.5 * Math.sin(TAU * 61 * t));
      const thunder = (sub * 54 + slow * 18 + body * 0.55) * Math.min(1, t / 0.035) * Math.exp(-1.15 * t)
        * (0.76 + 0.24 * Math.sin(TAU * 2.4 * t + 1.1 * Math.sin(TAU * 0.8 * t)));
      s = (st1 + st2 + st3 + arc + ozone + thunder * 0.92) * Math.min(1, i / 10);
    } else if (kind === 'emerge_pressure') {
      // Subterranean bedrock bulge + pressurized tectonic groan + micro-fracture ticks
      const u = t / spec.seconds;
      const env = Math.min(1, t / 0.22) * Math.min(1, (spec.seconds - t) / 0.55);
      const f = 22 + 16 * u;
      const groan = Math.sin(TAU * (f * t + 1.6 * Math.sin(TAU * 2.9 * t))) * (0.45 + 0.55 * u);
      pop = rand() < (10 + 28 * u) / RATE ? rand() : pop * 0.994;
      const bed = (sub * 58 + slow * 16) * (0.55 + 0.45 * u);
      const tick = (grit * 0.85 + body * 0.7) * pop * u;
      s = (bed * 0.85 + groan * 0.65 + tick * 0.45) * env;
    } else if (kind === 'emerge_fracture') {
      // Concrete/asphalt slabs snapping + rebar shear + rock tumbling into opening fissures
      const env = Math.min(1, t / 0.04) * Math.min(1, (spec.seconds - t) / 0.50);
      pop = !i || rand() < 24 / RATE ? 0.4 + 0.6 * rand() : pop * 0.991;
      crack = rand() < 8 / RATE ? 1 : crack * 0.996;
      const snap = (grit * 1.65 + body * 1.35) * (Math.exp(-18 * t) + 0.65 * crack);
      const rebar = (Math.sin(TAU * 612 * t) + 0.6 * Math.sin(TAU * 1140 * t)) * crack * 0.34;
      const rubble = (low * 9.5 + grit * 0.8) * pop * Math.exp(-0.85 * t);
      const earth = sub * 42 * Math.exp(-0.9 * t);
      s = (snap * 0.85 + rebar + rubble * 0.75 + earth * 0.65) * env;
    } else if (kind === 'emerge_breach') {
      // Giant hull rupturing upward through bedrock + massive displaced slab slide + alien alloy resonance
      const env = Math.min(1, t / 0.08) * Math.min(1, (spec.seconds - t) / 0.75);
      const heave = Math.sin(TAU * (27 * t + 3.2 * (1 - Math.exp(-8 * t)))) * Math.exp(-0.85 * t);
      const scrape = Math.tanh((Math.sin(TAU * (92 * t + 5.5 * Math.sin(TAU * 3.8 * t)))
        + 0.65 * Math.sin(TAU * (141 * t - 22 * Math.exp(-2.2 * t)))) * 1.45) * Math.exp(-0.62 * t) * 0.52;
      pop = rand() < 18 / RATE ? rand() : pop * 0.995;
      const slabs = (body * 1.15 + grit * 0.95) * (0.45 + 0.55 * pop) * Math.exp(-0.55 * t);
      const subRoll = (sub * 62 + slow * 18) * (0.72 + 0.28 * Math.sin(TAU * 2.1 * t)) * Math.exp(-0.42 * t);
      s = (heave * 0.95 + scrape + slabs * 0.68 + subRoll * 0.9) * env;
    } else if (kind === 'emerge_struggle') {
      // Heavy flexing biomechanical limbs prying out of overburden + metallic stress creak + cascading dirt
      const env = Math.min(1, t / 0.14) * Math.min(1, (spec.seconds - t) / 0.55);
      const creakF = 116 + 48 * Math.sin(TAU * 0.85 * t);
      const creak = Math.tanh(Math.sin(TAU * creakF * t + 3.4 * Math.sin(TAU * 17 * t)) * 1.8) * 0.42;
      const strain = Math.sin(TAU * (41 * t + 1.8 * Math.sin(TAU * 5.2 * t))) * 0.58;
      const hyd = (mid * 1.8 + grit * 0.45) * Math.sin(Math.min(Math.PI, t * 1.6)) * 0.48;
      const earth = (sub * 44 + low * 7.5) * (0.65 + 0.35 * Math.sin(TAU * 3.4 * t));
      s = (creak + strain + hyd + earth * 0.72) * env;
    } else if (kind === 'emerge_settle') {
      // Monumental dead-weight settling shock + metallic frame lock + residual dust fall
      const slam = Math.sin(TAU * (24 * t + 3.6 * (1 - Math.exp(-22 * t)))) * Math.exp(-2.8 * t);
      const lock = (Math.sin(TAU * 184 * t) + 0.55 * Math.sin(TAU * 279 * t)) * Math.exp(-11 * t) * 0.48;
      const earth = (sub * 58 + slow * 16) * Math.exp(-1.05 * t);
      pop = rand() < 16 / RATE ? rand() : pop * 0.994;
      const fall = (grit * 0.72 + body * 0.8) * pop * Math.exp(-0.95 * t);
      s = (slam * 1.25 + lock + earth * 0.92 + fall * 0.52) * Math.min(1, i / 14);
    } else if (kind === 'alien_horn') {
      // Bone-chilling War-of-the-Worlds (2005) contrabass brass / didgeridoo throat-roar + eerie leviathan harmonic.
      // Base 44 Hz -> lands at ~34.7 Hz on Colossus (massPitch 0.79) and ~28.6 Hz on Titan (massPitch 0.65).
      // Uses organic filtered-noise pitch instability, chaotic sub-audio glottal rip, phase-distorted tearing brass,
      // asymmetric even-harmonic distortion, sweeping vocal-tract formants, and 6-tap darkened urban-canyon reverb.
      jit += 0.00095 * (n - jit);
      guttural += 0.0068 * (n - guttural);
      const bite = 1 + 0.064 * Math.exp(-t / 0.11);
      const sag = 1 - 0.128 * Math.pow(Math.min(1, t / 3.45), 1.32);
      const instab = 1 + clamp(jit * 0.48, -0.018, 0.018) + clamp(guttural * 0.085, -0.009, 0.009);
      const f0 = 44.0 * bite * sag * instab;
      ph0 += TAU * (f0 * 0.500) * dt;  // sub-octave abyssal chest pressure
      ph1 += TAU * (f0 * 0.986) * dt;  // wide detuned contrabass unison
      ph2 += TAU * f0 * dt;
      ph3 += TAU * (f0 * 1.015) * dt;
      ph4 += TAU * (f0 * 1.059) * dt;  // claustrophobic minor-2nd horror rub
      ph5 += TAU * (f0 * 1.414) * dt;  // tritone dread
      ph6 += TAU * (f0 * 1.498) * dt;  // heavy brass fifth
      ph7 += TAU * (f0 * 2.006) * dt;  // octave flare
      ph8 += TAU * (f0 * 2.828) * dt;  // upper tritone tear
      ph9 += TAU * (f0 * 3.014) * dt;  // third-harmonic snarl
      ph10 += TAU * (f0 * 4.022) * dt; // fourth-harmonic bell
      ph11 += TAU * (f0 * 7.07 * (1 + 0.022 * Math.sin(TAU * 0.29 * t + jit * 9.0))) * dt; // ghostly bowed-metal overtone
      // Band-limited Gerzon phase-distortion brass waves (organic tearing saw-brass without digital aliasing).
      const pd = 0.78 + 0.44 * Math.exp(-t / 0.28) + clamp(guttural * 0.9, -0.22, 0.22);
      const b1 = Math.sin(ph1 + pd * Math.sin(ph1));
      const b2 = Math.sin(ph2 + (pd * 1.08) * Math.sin(ph2 + 0.35 * Math.sin(ph6)));
      const b3 = Math.sin(ph3 + pd * Math.sin(ph3));
      const subStack = 0.72 * Math.sin(ph0) + 0.58 * Math.sin(ph1) + 0.88 * Math.sin(ph2) + 0.58 * Math.sin(ph3);
      const raw = (
        0.92 * b2 + 0.64 * (b1 + b3)
        + 0.58 * Math.sin(ph4 + 0.62 * Math.sin(ph2))
        + 0.66 * Math.sin(ph5 + 0.74 * Math.sin(ph6))
        + 0.84 * Math.sin(ph6 + 0.55 * Math.sin(ph7))
        + 0.70 * Math.sin(ph7 + 0.48 * Math.sin(ph9))
        + 0.44 * Math.sin(ph8)
        + 0.54 * Math.sin(ph9 + 0.34 * Math.sin(ph10))
        + 0.38 * Math.sin(ph10)
      );
      // Irregular 22-34 Hz glottal / didgeridoo diaphragm rip (NOT a clean periodic LFO).
      const ripPhase = ph0 + guttural * 5.2 + 0.55 * Math.sin(TAU * 26.7 * t + jit * 18.0);
      const rip = 0.68 + 0.32 * Math.tanh(Math.sin(ripPhase) * 2.5);
      // Asymmetric soft-clipping generates fierce even-order snarling brass/throat harmonics; DC-blocked right after.
      const bias = 0.34 + 0.16 * Math.exp(-t / 0.36) + clamp(guttural * 0.58, -0.14, 0.14);
      const drive = 2.65 + 1.48 * Math.exp(-t / 0.24) + clamp(jit * 6.5, -0.25, 0.45);
      const biased = (raw * rip * 0.52) + bias + 0.16 * raw * raw * 0.18;
      const asymRaw = Math.tanh(biased * drive) - Math.tanh(bias * drive);
      dcY = asymRaw - dcX + 0.996 * dcY;
      dcX = asymRaw;
      const reed = dcY;
      const dark = 0.40 + 0.60 * Math.exp(-t * 0.46);
      stepSvf(f1Svf, reed + sub * 10.0, 92 * dark + 34, 0.40);
      stepSvf(f2Svf, reed + body * 0.14, 232 * dark + 58, 0.36);
      stepSvf(f3Svf, reed + mid * 0.38, 535 * dark + 108, 0.42);
      stepSvf(f4Svf, reed + grit * 0.42, 1180 * dark + 185, 0.48);
      const formants = f1Svf.bp * 1.02 + f2Svf.bp * 0.90 + f3Svf.bp * 0.68 + f4Svf.bp * 0.40;
      const shriekIn = Math.sin(ph11 + 1.45 * Math.sin(ph8)) * Math.min(1, Math.max(0, (t - 0.32) / 0.88)) * (0.72 + 0.28 * Math.tanh(guttural * 8.0));
      stepSvf(f5Svf, shriekIn, 1380 * dark + 320, 0.34);
      const shriek = f5Svf.bp * 0.16;
      const atk = Math.pow(Math.min(1, t / 0.13), 0.68);
      const rel = t < 3.15 ? 1 : Math.exp(-(t - 3.15) * 1.32);
      const bodyEnv = atk * rel * Math.min(1, (spec.seconds - t) / 0.90);
      const preAir = (low * 9.5 + mid * 2.5 + grit * 0.58) * Math.exp(-Math.pow((t - 0.05) / 0.055, 2)) * 0.62;
      const air = (sub * 52 + slow * 16 + body * 0.28 + grit * 0.12) * (0.68 + 0.32 * Math.tanh(jit * 16.0 + Math.sin(TAU * 1.65 * t)));
      const dryRaw = (subStack * 0.48 + reed * 0.42 + formants * 0.86 + shriek + air * 0.36) * bodyEnv + preAir;
      const dry = Math.tanh(dryRaw * 1.26);
      // 6-tap prime-spaced darkened urban-canyon reverb across Jakarta skyscrapers.
      const dLen = dly.length;
      const tap = (sec) => dly[(dlyIdx - Math.floor(sec * RATE) + dLen) % dLen];
      const echoRaw = tap(0.23) * 0.38 + tap(0.41) * 0.29 + tap(0.67) * 0.21 + tap(0.97) * 0.16 + tap(1.31) * 0.11 + tap(1.63) * 0.08;
      dlyLp += 0.14 * (echoRaw - dlyLp);
      dlyLp2 += 0.09 * (dlyLp - dlyLp2);
      dly[dlyIdx] = dry + dlyLp2 * 0.30;
      dlyIdx = (dlyIdx + 1) % dLen;
      s = (dry * 0.82 + dlyLp * 0.46 + dlyLp2 * 0.38) * Math.min(1, (spec.seconds - t) / 0.55);
    } else if (kind === 'gait_drone') {
      // Seamless looping menacing kaiju-machine dread (exact multiples of 0.25 Hz -> phase-locked 4.0 s loop).
      // Deep gravitic turbine sub + dissonant minor-2nd/tritone bowed-hull groan + heavy slow hydraulic pulse. Zero raw grit hiss.
      const p0 = Math.sin(TAU * 22.0 * t);
      const p1 = Math.sin(TAU * 22.75 * t + 0.5);
      const p2 = Math.sin(TAU * 33.0 * t + 1.05 * Math.sin(TAU * 0.5 * t));
      const p3 = Math.sin(TAU * 44.0 * t + 1.25 * Math.sin(TAU * 0.25 * t));
      const pulse = 0.58 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(TAU * 0.75 * t), 2.0);
      const heave = 0.72 + 0.28 * Math.sin(TAU * 1.50 * t + 0.6);
      const rawHull = (
        0.92 * Math.sin(TAU * 55.0 * t + 1.65 * Math.sin(TAU * 0.75 * t))
        + 0.68 * Math.sin(TAU * 58.25 * t + 0.35) // dark minor-2nd horror rub
        + 0.72 * Math.sin(TAU * 77.75 * t + 1.1 * Math.sin(TAU * 0.5 * t)) // tritone weight
        + 0.54 * Math.sin(TAU * 88.0 * t + 0.8 * Math.sin(TAU * 0.25 * t))
        + 0.34 * Math.sin(TAU * 116.5 * t)
      ) * pulse * heave;
      const groanAsym = Math.tanh((rawHull + 0.30) * 1.75) - Math.tanh(0.30 * 1.75);
      dcY = groanAsym - dcX + 0.996 * dcY;
      dcX = groanAsym;
      const groanRaw = dcY;
      stepSvf(f1Svf, groanRaw + low * 3.8, 76 + 18 * Math.sin(TAU * 0.25 * t), 0.38);
      stepSvf(f2Svf, groanRaw + slow * 6.5, 168 + 32 * Math.cos(TAU * 0.5 * t), 0.44);
      const moan = Math.sin(TAU * 155.5 * t + 1.1 * Math.sin(TAU * 0.5 * t)) * Math.pow(0.5 + 0.5 * Math.sin(TAU * 0.25 * t + 1.4), 2.8) * 0.16;
      const hull = (f1Svf.bp * 0.92 + f2Svf.bp * 0.64) * (0.42 + 0.26 * Math.sin(TAU * 0.5 * t)) + moan;
      stepSvf(f3Svf, low * 6.0 + mid * 0.9, 210 + 70 * Math.sin(TAU * 0.75 * t + 1.1), 0.58);
      const hyd = f3Svf.bp * Math.pow(0.5 + 0.5 * Math.sin(TAU * 0.75 * t + 1.2), 2.2) * 0.34;
      const breath = (sub * 58 + slow * 18) * (0.72 + 0.28 * Math.sin(TAU * 0.5 * t));
      const rawG = Math.tanh((p0 * 0.58 + p1 * 0.50 + p2 * 0.40 + p3 * 0.30 + groanRaw * 0.32 + hull + hyd + breath * 0.78) * 1.15);
      outLp += 0.24 * (rawG - outLp);
      s = outLp;
    } else if (kind === 'leg_lift') {
      // Heavy menacing hydraulic tendon groan + dark tritone alloy draw + smooth pressurized exhaust + spear pull-out suction thump.
      // Zero sparse random crack/ratchet spikes (eliminates grainy/clicking artifacts when played at 0.65-0.79x pitch).
      const u = t / spec.seconds;
      const atk = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.08));
      const rel = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (spec.seconds - t) / 0.38));
      const env = atk * rel;
      jit += 0.0022 * (n - jit);
      const servoF = 142 * Math.pow(54 / 142, u) * (1 + clamp(jit * 0.35, -0.025, 0.025));
      ph0 += TAU * servoF * dt;
      ph1 += TAU * 188 * (1 - 0.16 * u) * dt;
      ph2 += TAU * 266 * (1 - 0.20 * u) * dt; // tritone metallic tension
      ph3 += TAU * (48 * Math.exp(-t / 0.16) + 20) * dt;
      ph4 += TAU * (servoF * 0.5) * dt;
      const servoRaw = Math.sin(ph0 + 0.85 * Math.sin(ph4 + 0.4 * Math.sin(TAU * 7.5 * t))) + 0.55 * Math.sin(ph4);
      const servo = Math.tanh(servoRaw * 1.55) * 0.62;
      const strainIn = Math.sin(ph1 + 1.2 * Math.sin(ph0 * 0.5)) + 0.72 * Math.sin(ph2);
      stepSvf(f1Svf, strainIn, 270 - 150 * u, 0.42);
      const groan = Math.tanh(f1Svf.bp * 1.55) * Math.exp(-1.15 * t) * 0.66;
      stepSvf(f2Svf, low * 6.5 + mid * 1.4, 420 - 270 * u, 0.56);
      const pneum = f2Svf.bp * Math.exp(-1.25 * t) * (0.40 + 0.60 * u) * 0.68;
      const pullThump = Math.sin(ph3) * Math.exp(-2.8 * t) * 0.88;
      const rawL = Math.tanh((servo + groan + pneum + pullThump + sub * 44 * Math.exp(-1.35 * t)) * env * 1.18);
      outLp += 0.28 * (rawL - outLp);
      s = outLp;
    } else if (kind === 'foot_impact') {
      // Menacing colossal stomp (zero raw high-passed white-noise grit or Geiger-counter crackle spikes).
      // Smooth 4.5 ms cosine attack + abyssal 58->17 Hz dual-octave seismic slam + LP bedrock concussion +
      // dark resonant obsidian/titanium strut lock-in + smooth compressed earth thud + hydraulic knee settle + 4-tap canyon reverb.
      const atk = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.0045));
      const slamF = 17 + 41 * Math.exp(-t / 0.095);
      const subF = 14 + 17 * Math.exp(-t / 0.14);
      const punchF = 44 + 108 * Math.exp(-t / 0.028);
      ph0 += TAU * slamF * dt;
      ph1 += TAU * subF * dt;
      ph2 += TAU * punchF * dt;
      const slam = (Math.sin(ph0 + 0.35 * Math.sin(ph1)) * 1.35 + Math.sin(ph1) * 0.92) * Math.exp(-1.65 * t);
      const chestPunch = Math.sin(ph2) * Math.exp(-16 * t) * 1.15;
      stepSvf(f1Svf, sub * 68 + slow * 24 + low * 4.5, 44 + 98 * Math.exp(-t / 0.32), 0.72);
      const bedrock = f1Svf.lp * Math.min(1, t / 0.024) * Math.exp(-0.98 * t) * (0.82 + 0.18 * Math.sin(TAU * 2.4 * t + 0.8 * Math.sin(TAU * 0.9 * t))) * 1.18;
      // Heavy dark inharmonic alloy anvil-lock, swept through a low-pass SVF so it thuds like a 400-ton spear instead of clinking.
      ph3 += TAU * (74 * (1 - 0.06 * Math.min(1, t / 0.4))) * dt;
      ph4 += TAU * (118 * (1 - 0.07 * Math.min(1, t / 0.4))) * dt;
      ph5 += TAU * (169 * (1 - 0.08 * Math.min(1, t / 0.4))) * dt;
      ph6 += TAU * (241 * (1 - 0.09 * Math.min(1, t / 0.4))) * dt;
      const clangRaw = Math.sin(ph3 + 0.55 * Math.sin(ph4)) + 0.82 * Math.sin(ph4) + 0.60 * Math.sin(ph5) + 0.38 * Math.sin(ph6);
      stepSvf(f2Svf, Math.tanh(clangRaw * 1.35), 145 + 375 * Math.exp(-t / 0.14), 0.54);
      const clang = f2Svf.lp * Math.exp(-5.4 * t) * 0.96;
      // Smooth band-limited concrete/soil thud (zero unfiltered white-noise grit!).
      stepSvf(f3Svf, low * 8.5 + mid * 1.1, 130 + 230 * Math.exp(-t / 0.11), 0.88);
      const earthThud = f3Svf.bp * Math.exp(-4.6 * t) * 0.92;
      // Delayed dark hydraulic knee-damper settle & tendon recoil (+0.16 s).
      const dtD = Math.max(0, t - 0.16);
      ph7 += TAU * (41 + 21 * Math.exp(-dtD / 0.22)) * dt;
      stepSvf(f4Svf, low * 5.2 + mid * 0.7, 98 + 86 * Math.exp(-dtD / 0.18), 0.62);
      const damper = t > 0.16 ? (f4Svf.bp * 0.58 + Math.sin(ph7) * 0.38) * Math.min(1, dtD / 0.055) * Math.exp(-2.8 * dtD) * 0.68 : 0;
      const dryRaw = (slam + chestPunch + bedrock + clang + earthThud + damper) * atk;
      const dry = Math.tanh(dryRaw * 1.12);
      // 4-tap prime-spaced darkened urban-canyon seismic echo.
      const dLen = dly.length;
      const tap = (sec) => dly[(dlyIdx - Math.floor(sec * RATE) + dLen) % dLen];
      const echoRaw = tap(0.21) * 0.34 + tap(0.39) * 0.25 + tap(0.67) * 0.17 + tap(1.04) * 0.11;
      dlyLp += 0.13 * (echoRaw - dlyLp);
      dlyLp2 += 0.08 * (dlyLp - dlyLp2);
      dly[dlyIdx] = dry + dlyLp2 * 0.22;
      dlyIdx = (dlyIdx + 1) % dLen;
      const rel = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (spec.seconds - t) / 0.45));
      const wetS = Math.tanh((dry * 0.86 + dlyLp * 0.42 + dlyLp2 * 0.34) * 1.15) * rel;
      outLp += 0.34 * (wetS - outLp);
      s = outLp;
    } else if (kind === 'foot_splash') {
      // Colossal hydro-cavity plunge thump + foaming crashing wave crest + smooth cascading spray (zero sharp spike crackle).
      const atk = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.006));
      ph0 += TAU * (18 + 28 * Math.exp(-t / 0.16)) * dt;
      const plunge = Math.sin(ph0) * Math.exp(-3.2 * t);
      stepSvf(f1Svf, low * 10.5 + mid * 2.2, 260 + 280 * Math.exp(-t / 0.45), 0.72);
      const crest = f1Svf.bp * Math.min(1, t / 0.04) * Math.exp(-1.55 * t) * (0.76 + 0.24 * Math.sin(TAU * 4.8 * t));
      stepSvf(f2Svf, mid * 2.2 + grit * 0.35, 920 - 520 * (t / spec.seconds), 0.82);
      const spray = f2Svf.bp * Math.min(1, t / 0.09) * Math.exp(-1.25 * t) * 0.65;
      const subWave = (sub * 48 + slow * 14) * Math.exp(-1.6 * t);
      const rel = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (spec.seconds - t) / 0.40));
      s = Math.tanh((plunge * 1.18 + crest * 0.92 + spray + subWave * 0.82) * atk * 1.12) * rel;
    } else if (kind === 'foot_crush') {
      // Building crushed beneath the colossal foot: deep rolling masonry avalanche + dark buckling girder groan (no harsh pop/glass crackle).
      const u = t / spec.seconds;
      const atk = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.024));
      const rel = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (spec.seconds - t) / 0.55));
      const env = atk * rel;
      jit += 0.0045 * (n - jit);
      const swell = 0.62 + 0.38 * Math.tanh(jit * 10.0 + Math.sin(TAU * 3.1 * t));
      stepSvf(f1Svf, low * 11.0 + mid * 1.8, 92 + 210 * Math.exp(-t / 0.48), 0.78);
      const rubble = f1Svf.lp * swell * Math.exp(-0.78 * t) * 1.15;
      stepSvf(f2Svf, low * 5.5 + mid * 1.6, 200 + 340 * Math.exp(-t / 0.28), 0.84);
      const cascade = f2Svf.bp * (0.48 + 0.52 * Math.sin(TAU * 5.4 * t + jit * 12.0)) * Math.exp(-1.05 * t) * 0.72;
      ph0 += TAU * (108 * (1 - 0.24 * u)) * dt;
      ph1 += TAU * (153 * (1 - 0.28 * u)) * dt;
      stepSvf(f3Svf, Math.tanh((Math.sin(ph0) + 0.68 * Math.sin(ph1)) * 1.5), 260, 0.48);
      const girder = f3Svf.bp * Math.exp(-1.6 * t) * 0.46;
      const subThud = (sub * 54 + slow * 18) * Math.exp(-1.35 * t);
      const rawC = Math.tanh((rubble + cascade + girder + subThud * 0.85) * env * 1.12);
      outLp += 0.30 * (rawC - outLp);
      s = outLp;
    } else if (kind === 'rift_charge') {
      // Escalating harmonic gravitational whine + waveshaper electrical distortion + inward air-intake hiss
      const u = t / spec.seconds;
      const env = Math.min(1, t / 0.16) * (0.24 + 0.76 * u * u) * Math.min(1, (spec.seconds - t) / 0.06);
      const f1 = 62 * Math.pow(4.2, u);
      const f2 = 124 * Math.pow(3.6, u);
      const f3 = 186 * Math.pow(2.9, u);
      const fm = (1.6 + 4.8 * u * u) * Math.sin(TAU * (9 + 34 * u) * t);
      const whine = Math.tanh((
        0.65 * Math.sin(TAU * f1 * t * 0.42 + fm * 0.55)
        + 0.48 * Math.sin(TAU * f2 * t * 0.42 + fm * 0.32)
        + 0.28 * Math.sin(TAU * f3 * t * 0.42)
      ) * (1.2 + 2.1 * u * u));
      const subPull = Math.sin(TAU * (26 + 22 * u) * t) * (0.55 + 0.45 * u);
      const elec = grit * (0.14 + 0.58 * u * u) * (0.5 + 0.5 * Math.sin(TAU * (38 + 44 * u) * t));
      const suck = (mid * 1.4 + low * 5.0) * (u * u * u);
      s = (whine * 0.68 + subPull * 0.62 + elec * 0.52 + suck * 0.45) * env;
    } else if (kind === 'rift_projectile') {
      // Warped gravitational transit hum + space-time phase shear + Doppler whistling distortion (phase-locked 2.4 s loop)
      const w1 = Math.sin(TAU * 65.0 * t + 3.2 * Math.sin(TAU * 2.5 * t));
      const w2 = Math.tanh(Math.sin(TAU * 130.0 * t + 4.5 * Math.sin(TAU * 12.5 * t)) * 1.8) * 0.42;
      const subWarp = Math.sin(TAU * 32.5 * t) * (0.7 + 0.3 * Math.sin(TAU * 5.0 * t));
      const shear = (grit * 0.55 + mid * 1.8 + body * 0.7) * (0.62 + 0.38 * Math.sin(TAU * 7.5 * t));
      s = (w1 * 0.52 + w2 + subWarp * 0.68 + shear * 0.48);
    } else if (kind === 'rift_maelstrom') {
      // Continuous, oppressive sub-bass gravitational anomaly (exact multiples of 0.20 Hz -> seamless 5.0 s loop).
      // Zero cheesy cutoff pumping or harsh FM buzz: slow breathing pressure + cavernous hollow inward airflow + dark harmonic dread.
      const breath = 0.88 + 0.08 * Math.sin(TAU * 0.20 * t) + 0.04 * Math.cos(TAU * 0.40 * t + 0.9);
      const deepSub = (
        0.58 * Math.sin(TAU * 26.0 * t)
        + 0.46 * Math.sin(TAU * 26.6 * t + 0.8)
        + 0.34 * Math.sin(TAU * 39.0 * t + 0.3)
        + 0.24 * Math.sin(TAU * 52.0 * t)
      ) * breath;
      const cavFc = 148 + 26 * Math.sin(TAU * 0.20 * t + 0.4);
      const tearFc = 460 + 75 * Math.sin(TAU * 0.40 * t + 1.7);
      stepSvf(f1Svf, low * 8.5 + mid * 1.6, cavFc, 0.62);
      stepSvf(f2Svf, mid * 2.2 + grit * 0.48, tearFc, 0.74);
      const rush = (f1Svf.bp * 0.88 + f2Svf.bp * 0.44 + slow * 14) * breath;
      const dreadRaw = Math.tanh((
        0.55 * Math.sin(TAU * 78.0 * t)
        + 0.38 * Math.sin(TAU * 117.2 * t + 0.5)
        + 0.24 * Math.sin(TAU * 155.6 * t + 1.2)
      ) * 1.25);
      stepSvf(f3Svf, dreadRaw, 270, 0.58);
      const dread = f3Svf.lp * (0.18 + 0.05 * Math.sin(TAU * 0.20 * t + 2.1));
      const buckle = (sub * 38 + body * 0.46) * (0.76 + 0.24 * Math.sin(TAU * 0.60 * t));
      s = deepSub * 0.86 + rush * 0.74 + dread + buckle * 0.24;
    } else if (kind === 'rift_collapse') {
      // Phase-integrated closure: 0.24 s accelerating implosive choke -> 70 ms dead-vacuum pinch-off gulp ->
      // 1.34 s deep airy 3D atmospheric pressure-rebound boom -> 1.75 s settling wind & subtle static.
      const chokeT = 0.24;
      const gulpT = chokeT + 0.07;
      if (t < chokeT) {
        const u = t / chokeT;
        const accel = u * u * u;
        const fSw = 78 + 262 * accel;
        ph0 += TAU * fSw * dt;
        const suckTone = Math.sin(ph0 + 0.7 * Math.sin(TAU * (18 + 28 * u) * t)) * (0.34 + 0.66 * accel);
        stepSvf(f1Svf, low * 11 + mid * 2.4 + grit * 0.7, 240 + 480 * accel, 0.56);
        const rush = (sub * 46 + f1Svf.bp * 0.95) * (0.42 + 0.84 * accel);
        const gate = Math.min(1, t / 0.014) * (t < chokeT - 0.012 ? 1 : Math.max(0, (chokeT - t) / 0.012));
        s = (suckTone * 0.72 + rush * 0.82) * gate;
      } else if (t < gulpT) {
        // 70 ms abrupt pinch-off negative sub snap followed by eerie dead-vacuum silence
        const dtC = t - chokeT;
        s = -Math.sin(TAU * 46 * dtC) * Math.exp(-58 * dtC) * 1.18;
      } else if (t < 1.65) {
        // Deep airy atmospheric pressure-rebound equalization boom (not a metallic explosion)
        const dtP = t - gulpT;
        const boomF = 16 + 36 * Math.exp(-dtP / 0.14);
        ph1 += TAU * boomF * dt;
        const pEnv = Math.min(1, dtP / 0.055) * Math.exp(-1.75 * dtP);
        const boom = Math.sin(ph1) * Math.min(1, dtP / 0.025) * Math.exp(-2.8 * dtP) * 1.25;
        stepSvf(f2Svf, low * 10.5 + mid * 2.6 + grit * 0.55, 140 + 340 * Math.exp(-dtP * 2.4), 0.64);
        const windRush = (sub * 58 + slow * 18 + f2Svf.bp * 1.05) * pEnv;
        s = boom + windRush * 0.86;
      } else {
        // Residual turbulent settling wind & faint sparse electrical static recovery
        const dtR = t - 1.65;
        const decay = Math.exp(-0.95 * dtR);
        crack = rand() < (10 * decay + 1.0) / RATE ? 0.30 + 0.70 * rand() : crack * 0.988;
        const zap = grit * 0.72 * crack * decay;
        const windBed = (slow * 12 + low * 4.2 + grit * 0.06) * Math.exp(-1.15 * dtR);
        s = (zap * 0.28 + windBed * 0.68) * Math.min(1, (spec.seconds - t) / 0.45);
      }
    } else if (kind === 'alien_death_groan') {
      // Phase-integrated agonizing abyssal brass collapse: sputtering oxygen-starved throat sag + tearing titanium screech + canyon tail.
      jit += 0.0014 * (n - jit);
      guttural += 0.0095 * (n - guttural);
      const u = t / spec.seconds;
      const env = Math.min(1, t / 0.14) * Math.min(1, (spec.seconds - t) / 0.85);
      const droop = Math.pow(0.26, Math.pow(u, 1.38));
      const f0 = 62.0 * droop * (1 + clamp(jit * 0.85, -0.05, 0.05));
      ph0 += TAU * (f0 * 0.5) * dt;
      ph1 += TAU * f0 * dt;
      ph2 += TAU * (f0 * 1.062) * dt;
      ph3 += TAU * (f0 * 1.414) * dt;
      ph4 += TAU * (f0 * 2.01) * dt;
      ph5 += TAU * (f0 * 3.03) * dt;
      const scF = 305 * Math.pow(0.48, u) * (1 + 0.04 * Math.sin(TAU * 6.4 * t));
      ph6 += TAU * scF * dt;
      ph7 += TAU * (scF * 1.39) * dt;
      // Erratic choking glottal misfires increasing toward collapse.
      const chokeWave = Math.sin(TAU * (2.6 + 4.8 * u * u) * t + jit * 28.0) * Math.cos(TAU * 1.35 * t);
      const gasp = 0.22 + 0.78 * clamp(0.5 + 0.9 * chokeWave + guttural * 1.8, 0, 1);
      const raw = 0.68 * Math.sin(ph1 + 1.1 * Math.sin(ph1)) + 0.52 * Math.sin(ph2) + 0.56 * Math.sin(ph3 + 0.8 * Math.sin(ph4)) + 0.44 * Math.sin(ph4) + 0.30 * Math.sin(ph5);
      const asym = Math.tanh((raw * 0.58 + 0.30) * 2.45) - Math.tanh(0.30 * 2.45);
      dcY = asym - dcX + 0.996 * dcY;
      dcX = asym;
      stepSvf(f1Svf, dcY, 72 + 115 * (1 - u), 0.38);
      stepSvf(f2Svf, dcY + mid * 0.35, 165 + 290 * (1 - u), 0.42);
      const throat = (f1Svf.bp * 0.95 + f2Svf.bp * 0.72 + Math.sin(ph0) * 0.55) * gasp;
      const stressIn = Math.tanh((Math.sin(ph6 + 1.8 * Math.sin(TAU * 19 * t)) + 0.68 * Math.sin(ph7)) * 1.7);
      stepSvf(f3Svf, stressIn, 240 + 180 * (1 - u), 0.34);
      const stress = f3Svf.bp * (0.28 + 0.52 * u) * Math.exp(-Math.pow((u - 0.55) / 0.34, 2));
      const buckle = (body * 1.05 + mid * 1.15 + grit * 0.28) * (0.35 + 0.65 * Math.abs(Math.sin(TAU * 2.1 * t)));
      const dry = (throat * 0.88 + stress * 0.48 + buckle * 0.36 + sub * 38) * env * (t < 3.65 ? 1 : Math.exp(-(t - 3.65) * 1.8));
      const dLen = dly.length;
      const tap = (sec) => dly[(dlyIdx - Math.floor(sec * RATE) + dLen) % dLen];
      const echoRaw = tap(0.24) * 0.36 + tap(0.49) * 0.24 + tap(0.79) * 0.16 + tap(1.06) * 0.10;
      dlyLp += 0.15 * (echoRaw - dlyLp);
      dly[dlyIdx] = dry + dlyLp * 0.22;
      dlyIdx = (dlyIdx + 1) % dLen;
      s = (dry * 0.86 + dlyLp * 0.58) * Math.min(1, (spec.seconds - t) / 0.55);
    } else if (kind === 'alien_death_crash') {
      // Colossal sideways hull impact: seismic dual-octave slam + dark tearing monolithic alloy + rolling masonry avalanche + canyon echo.
      const u = t / spec.seconds;
      const atk = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.012));
      const rel = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (spec.seconds - t) / 0.65));
      jit += 0.0038 * (n - jit);
      ph0 += TAU * (14 + 40 * Math.exp(-t / 0.14)) * dt;
      ph1 += TAU * (112 * (1 - 0.22 * u)) * dt;
      ph2 += TAU * (189 * (1 - 0.26 * u)) * dt;
      ph3 += TAU * (274 * (1 - 0.30 * u)) * dt;
      const slam = Math.sin(ph0) * Math.exp(-1.35 * t) * 1.42;
      const metalIn = Math.tanh((Math.sin(ph1 + 1.1 * Math.sin(ph2)) + 0.72 * Math.sin(ph2) + 0.48 * Math.sin(ph3)) * 1.45);
      stepSvf(f1Svf, metalIn, 110 + 310 * Math.exp(-t / 0.38), 0.46);
      const metal = f1Svf.lp * Math.exp(-1.45 * t) * 0.92;
      stepSvf(f2Svf, low * 11.5 + mid * 1.6, 95 + 240 * Math.exp(-t / 0.42), 0.78);
      const avalanche = f2Svf.lp * (0.68 + 0.32 * Math.tanh(jit * 9.0 + Math.sin(TAU * 2.6 * t))) * Math.exp(-0.68 * t) * 1.05;
      const dry = Math.tanh((slam + metal + avalanche + (sub * 64 + slow * 20) * Math.exp(-1.05 * t)) * atk * 1.12);
      const dLen = dly.length;
      const tap = (sec) => dly[(dlyIdx - Math.floor(sec * RATE) + dLen) % dLen];
      const echoRaw = tap(0.24) * 0.36 + tap(0.47) * 0.26 + tap(0.76) * 0.18 + tap(1.09) * 0.11;
      dlyLp += 0.13 * (echoRaw - dlyLp);
      dlyLp2 += 0.08 * (dlyLp - dlyLp2);
      dly[dlyIdx] = dry + dlyLp2 * 0.24;
      dlyIdx = (dlyIdx + 1) % dLen;
      const wetS = Math.tanh((dry * 0.84 + dlyLp * 0.44 + dlyLp2 * 0.36) * 1.14) * rel;
      outLp += 0.36 * (wetS - outLp);
      s = outLp;
    }

    pcm[i] = s;
    const a = Math.abs(s);
    if (a > peak) peak = a;
  }

  const gain = peak > 1e-6 ? spec.peak / peak : 0;
  for (let i = 0; i < len; i++) pcm[i] *= gain;
  if (spec.loop) applyEqualPowerLoopCrossfade(pcm, SEAM);
  return buf;
}

/**
 * Dedicated spatial procedural Web Audio engine for Colossal Alien Incursion.
 * Layered DSP synthesis (zero meteor/nuclear reuse), urban-canyon reverb/occlusion,
 * continuous per-unit biomechanical gait voices, live Doppler projectile tracking,
 * choreographed inward suction maelstrom, and abrupt vacuum-gate rift closure.
 */
export function createAlienAudio(ctx, sim) {
  const buffers = new Map();
  const pending = [];
  const voices = [];
  const gaitVoices = new Map();
  const projVoices = new Map();
  const maelstroms = new Map();
  const lastFootAt = new Map();
  const fading = new Set();
  const stale = [];
  let vacuumDuckUntil = -Infinity;
  let vacuumPeak = 0;
  let vacuumFade = 1.35;

  function distToEar(frame, x, y, z) {
    return Math.hypot(x - frame.camX, y - frame.earY, z - frame.camZ);
  }

  function bufferFor(ac, kind) {
    let b = buffers.get(kind);
    if (!b) {
      b = synthAlienBuffer(ac, kind);
      buffers.set(kind, b);
    }
    return b;
  }

  function disconnectVoice(v) {
    if (v.disposed) return;
    v.disposed = true;
    fading.delete(v);
    if (v.fadeTimer) { clearTimeout(v.fadeTimer); v.fadeTimer = null; }
    try { v.src.onended = null; v.src.stop(); } catch {}
    try { v.src.disconnect(); } catch {}
    try { v.gain.disconnect(); } catch {}
    v.route?.dispose?.();
  }

  function releaseVoice(v, fadeSec = 0) {
    const idx = voices.indexOf(v);
    if (idx >= 0) voices.splice(idx, 1);
    if (v.unitId != null && gaitVoices.get(v.unitId) === v) gaitVoices.delete(v.unitId);
    if (v.projId != null && projVoices.get(v.projId) === v) projVoices.delete(v.projId);
    if (v.riftId != null && maelstroms.get(v.riftId) === v) maelstroms.delete(v.riftId);
    if (v.dead) {
      if (!(fadeSec > 0)) disconnectVoice(v);
      return;
    }
    v.dead = true;
    const ac = v.gain?.context;
    if (fadeSec > 0 && ac && v.gain) {
      try {
        fading.add(v);
        safeSetTarget(v.gain.gain, 0.0001, ac.currentTime, Math.max(0.004, fadeSec * 0.30));
        v.src.onended = () => disconnectVoice(v);
        v.src.stop(ac.currentTime + fadeSec + 0.04);
        if (typeof setTimeout === 'function') {
          v.fadeTimer = setTimeout(() => disconnectVoice(v), Math.ceil((fadeSec + 0.12) * 1000));
          v.fadeTimer?.unref?.();
        }
        return;
      } catch {}
    } else {
      try { v.src.onended = null; v.src.stop(); } catch {}
    }
    disconnectVoice(v);
  }

  function enforceBudget(kind) {
    const spec = ALIEN_SOUNDS[kind];
    let same = 0, oldestSame = null;
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i];
      if (v.kind !== kind) continue;
      same++;
      if (!oldestSame || v.started < oldestSame.started) oldestSame = v;
    }
    if (same >= spec.slots && oldestSame) releaseVoice(oldestSame, 0.028);
    while (voices.length >= MAX_TOTAL_VOICES) {
      let victim = null;
      for (let i = 0; i < voices.length; i++) {
        const v = voices[i];
        if (!v.persistent && (!victim || v.started < victim.started)) victim = v;
      }
      if (!victim) victim = voices[0];
      if (!victim) break;
      releaseVoice(victim, 0.028);
    }
  }

  function updateVoice(v, mix, immediate = false) {
    if (v.dead) return;
    const spec = ALIEN_SOUNDS[v.kind];
    const f = mix.frame;
    let d = distToEar(f, v.x, v.y, v.z);
    const hero = !!spec.hero;
    let occ = 0, wet = 0.08, hear = 1;
    if (mix.frustum?.projectEntity) {
      mix.frustum.projectEntity(v.x, v.y, v.z, f, 18, 1, v.pr);
      if (Number.isFinite(v.pr.dist3D)) d = v.pr.dist3D;
      occ = mix.frustum.sampleBuildingOcclusion?.(v.x, v.y, v.z, f) ?? 0;
      hear = v.pr.hear ?? 1;
      const st = mix.state;
      wet = mix.frustum.computeReverbSend?.(d / spec.range, occ, st?.canyonH ?? 24, (st?.nightK ?? 0) > 0.55) ?? 0.08;
    } else {
      const dx = v.x - f.camX, dy = v.y - f.earY, dz = v.z - f.camZ;
      const right = dx * (f.rightX ?? 1) + dz * (f.rightZ ?? 0);
      const fwd = dx * (f.fwdX ?? 0) + dz * (f.fwdZ ?? -1);
      v.pr.hrtfX = right;
      v.pr.hrtfY = dy;
      v.pr.hrtfZ = -fwd;
      v.pr.pan = clamp(right / Math.max(40, d), -1, 1);
      v.pr.hear = 1;
    }
    // Enforce crisp 3D binaural HRTF sphere coordinates & slight lateral width for colossal low-mid clarity in headphones
    const bx = (v.pr.hrtfX || 0) * 1.18, by = v.pr.hrtfY || 0, bz = v.pr.hrtfZ || -1;
    const bMag = Math.hypot(bx, by, bz) || 1;
    v.pr.hrtfX = (bx / bMag) * 10;
    v.pr.hrtfY = (by / bMag) * 10;
    v.pr.hrtfZ = (bz / bMag) * 10;
    const isHorn = v.kind === 'alien_horn';
    let att = computeAttenuation(d, 'point_spherical', spec.ref, spec.range);
    // Keep the terrifying tripod horn audible as a distant canyon rumble across the entire Jakarta map.
    if (isHorn && d < spec.range) att = Math.max(att, 0.16 * (1 - d / spec.range));
    const cutoff = computeAirAbsorptionHz(isHorn ? d * 0.22 : hero ? d * 0.30 : d * 0.85, 0.45 + (mix.state?.wetK ?? 0) * 0.42);
    const lpf = Math.min(cutoff, v.cutoffCap ?? 18000) * (1 - (isHorn ? 0.22 : hero ? 0.34 : 0.68) * occ);
    const zoom = isHorn ? (0.74 + 0.26 * (f.zNorm ?? 1)) : hero ? (0.54 + 0.46 * (f.zNorm ?? 1)) : (0.44 + 0.56 * (f.zNorm ?? 1));
    if (isHorn) wet = clamp(Math.max(wet, 0.24 + 0.38 * clamp(d / 6000, 0, 1)), 0, 0.72);
    const gain = clamp(v.level * att * zoom * (hero ? 0.94 + 0.06 * hear : 0.62 + 0.38 * hear) * (1 - (isHorn ? 0.18 : hero ? 0.26 : 0.60) * occ), 0, 1);
    if (v.route.panner && v.route.panner.panningModel !== 'HRTF') v.route.panner.panningModel = 'HRTF';
    v.route.update(v.pr, 1, Math.max(isHorn ? 260 : 180, lpf), wet, immediate);
    const isPerc = v.kind === 'foot_impact' || v.kind === 'alien_death_crash' || v.kind === 'alien_lightning' || v.kind === 'rift_collapse';
    safeSetTarget(v.gain.gain, Math.max(0.0001, gain), mix.context.currentTime, immediate ? (isPerc ? 0.005 : 0.022) : 0.11);
    if (v.targetPitch != null) {
      safeSetTarget(v.src.playbackRate, clamp(v.targetPitch, 0.42, 2.2), mix.context.currentTime, immediate ? 0.02 : 0.09);
    }
  }

  function spawnVoice(item, mix) {
    const ac = mix.context;
    const spec = ALIEN_SOUNDS[item.kind];
    if (!ac || !spec) return null;
    enforceBudget(item.kind);
    const route = mix.createVoice(!!spec.hero, true);
    if (!route) return null;
    if (route.panner) route.panner.panningModel = 'HRTF';
    const src = ac.createBufferSource();
    src.buffer = bufferFor(ac, item.kind);
    src.loop = !!spec.loop;
    if (src.loop) src.loopStart = SEAM / RATE;
    const pitch = clamp(item.pitch || 1, 0.42, 2.2);
    src.playbackRate.value = pitch;
    const gain = ac.createGain();
    gain.gain.value = 0.0001;
    src.connect(gain);
    gain.connect(route.input);

    const v = {
      kind: item.kind,
      x: item.x, y: item.y, z: item.z,
      level: unit(item.level),
      targetPitch: pitch,
      cutoffCap: item.cutoffCap ?? 18000,
      unitId: item.unitId ?? null,
      projId: item.projId ?? null,
      riftId: item.riftId ?? null,
      persistent: !!item.persistent,
      lastTouch: sim.time,
      route, src, gain,
      started: ac.currentTime,
      dead: false,
      pr: {},
    };
    voices.push(v);
    if (v.unitId != null) gaitVoices.set(v.unitId, v);
    if (v.projId != null) projVoices.set(v.projId, v);
    if (v.riftId != null) maelstroms.set(v.riftId, v);
    src.onended = () => releaseVoice(v);
    updateVoice(v, mix, true);
    const loopStartSec = SEAM / RATE;
    const offset = spec.loop ? (loopStartSec + rng(hash(`${item.kind}:${item.unitId ?? item.riftId ?? item.projId ?? item.x}`))() * Math.max(0.1, src.buffer.duration - loopStartSec - 0.1)) : 0;
    src.start(0, offset);
    return v;
  }

  function enqueue(kind, x, y, z, level = 1, pitch = 1, opts = null) {
    const mix = ctx.audio?.spatialMix;
    const spec = ALIEN_SOUNDS[kind];
    if (!mix || !spec || !Number.isFinite(x + y + z) || !(level > 0)) return;
    const d = distToEar(mix.frame, x, y, z);
    if (d >= spec.range) return;
    const travel = opts?.immediate ? 0
      : Math.min(opts?.maxTravel ?? 2.2, Math.hypot(x - mix.frame.camX, z - mix.frame.camZ, Math.min(Math.abs(y - mix.frame.earY), 160)) / SOUND_SPEED);
    pending.push({
      kind, x, y, z, level: unit(level), pitch,
      riftId: opts?.riftId ?? null,
      cutoffCap: opts?.cutoffCap ?? 18000,
      at: sim.time + travel + (opts?.delay || 0),
    });
  }

  function setDuck(dur, peak) {
    const p = clamp(peak, 0, 0.95);
    const until = sim.time + dur;
    const fade = Math.min(1.35, Math.max(0.30, dur * 0.55));
    if (sim.time >= vacuumDuckUntil || p >= vacuumPeak * 0.95) {
      vacuumPeak = sim.time >= vacuumDuckUntil ? p : Math.max(vacuumPeak, p);
      vacuumDuckUntil = Math.max(vacuumDuckUntil, until);
      vacuumFade = fade;
    } else if (duck() <= p) {
      // Handoff smoothly once a louder transient (e.g. horn) decays below a steady bed (e.g. gait) so it never latches forever.
      vacuumPeak = p;
      vacuumDuckUntil = Math.max(vacuumDuckUntil, until);
      vacuumFade = fade;
    }
  }

  // Mass-scaled pitch factor: 200 m Colossus (~5.26x) sits deep; 450 m Titan (~11.84x) drops into kaiju sub-bass.
  const massPitch = scaleK => clamp(1.18 / Math.pow(Math.max(1, scaleK || 5.2), 0.24), 0.56, 1.15);

  function arrival(x, y, z, k = 1) {
    enqueue('alien_arrival', x, y + 80, z, clamp(0.65 + 0.35 * k, 0.45, 1.0), clamp(1.04 - 0.14 * k, 0.72, 1.1), { immediate: true });
    setDuck(2.8, 0.42);
  }

  function lightning(boltOrX, y, z, intensity = 1) {
    const isObj = boltOrX && typeof boltOrX === 'object';
    const bx = isObj ? boltOrX.x : boltOrX;
    const by = isObj ? (boltOrX.y ?? 0) : y;
    const bz = isObj ? boltOrX.z : z;
    const inten = isObj ? (boltOrX.intensity ?? 1) : intensity;
    const primary = isObj ? boltOrX.primary !== false : true;
    const seed = isObj ? (boltOrX.seed ?? 1) : Math.round((bx || 0) * 3 + (bz || 0));
    const jitter = (rng(hash(`bolt:${seed}`))() - 0.5) * 0.14;
    // Close dry electromagnetic snap arrives fast; rolling atmospheric thunder follows at speed of sound.
    enqueue('alien_lightning', bx, by + 35, bz, clamp((primary ? 0.74 : 0.52) + 0.26 * inten, 0.45, 1.0), clamp((primary ? 0.94 : 1.08) + jitter, 0.7, 1.25));
    if (primary) setDuck(2.2, 0.68);
  }

  function emergeStage(stage, x, y, z, scaleK = 5.2) {
    const kind = stage === 'pressure' ? 'emerge_pressure'
      : stage === 'fracture' ? 'emerge_fracture'
      : stage === 'breach' ? 'emerge_breach'
      : stage === 'struggle' ? 'emerge_struggle'
      : 'emerge_settle';
    const level = stage === 'breach' || stage === 'settle' ? 1.0 : stage === 'fracture' ? 0.92 : 0.85;
    enqueue(kind, x, y, z, level, massPitch(scaleK), { immediate: stage === 'pressure' });
    if (stage === 'breach') setDuck(3.2, 0.76);
    else if (stage === 'settle') setDuck(2.0, 0.58);
  }

  // Continuous physics-driven biomechanical chassis & joint-tension emitter per Tripod entity.
  // Runs even while buried during EMERGENCE (muffled subterranean rumble -> metallic grinding under
  // lattice resistance -> rising self-lift mechanical resonance -> roaming joint/load modulation).
  function gait(unitId, state) {
    const mix = ctx.audio?.spatialMix;
    const emerging = state?.phase === 'EMERGENCE';
    if (!mix || !state || state.done || state.dead || state.phase === 'DYING' || (state.submerged && !emerging)) {
      const dead = gaitVoices.get(unitId);
      if (dead) releaseVoice(dead, 0.18);
      return;
    }
    const p = state.pelvis;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return;
    const emergeK = clamp(state.emergeK ?? 1, 0, 1);
    if (!emerging && emergeK < 0.18) return;
    const moveK = clamp((state.speed || 0) / Math.max(6, state.spec?.walkSpeed || 14), 0, 1.3);
    const loadK = clamp(state.loadShift ?? 0.35, 0, 1);
    const jointOmega = clamp((state.maxJointOmega || 0) / 3.2, 0, 1.4);
    const torqueK = clamp((state.maxLoadTorque || 0) / 1.5, 0, 1.3);
    const twistK = clamp(state.hipTwistTension || 0, 0, 1);
    const rapierK = clamp(state.rapierResistance || 0, 0, 1);
    const resistK = clamp(Math.max(state.emergeResistance || 0, rapierK * 0.65), 0, 1);
    const chargeK = clamp(state.chargeK ?? 0, 0, 1);
    const compressK = clamp(state.coreCompressK ?? 0, 0, 1);
    const liftRise = emerging && state.emergeStage === 'SELF_LIFT' ? clamp(state.emergeLiftProg || 0, 0, 1) : 0;
    // Unique seeded detune (±4%) so three 450 m Titans beat ominously against one another.
    const detune = 0.96 + 0.08 * rng(hash(`gait:${state.seed ?? unitId}`))();
    const baseP = massPitch(state.scaleK) * detune;
    const pitch = baseP * (0.88 + 0.10 * moveK + 0.16 * jointOmega + 0.22 * resistK + 0.12 * twistK + 0.20 * liftRise + 0.16 * chargeK + 0.28 * compressK + 0.04 * Math.sin((state.gaitPhase || 0) * TAU));
    const level = emerging
      ? clamp(0.38 + 0.26 * resistK + 0.16 * jointOmega + 0.14 * liftRise, 0.28, 0.85)
      : clamp((0.32 + 0.22 * moveK + 0.12 * loadK + 0.10 * torqueK + 0.08 * twistK + 0.16 * chargeK) * emergeK, 0.22, 0.78);
    // Buried phase I stays muffled low-frequency rumble (240 Hz), opening into metallic grinding on leg/head breakthrough!
    const cutoffCap = emerging && state.emergeStage === 'PRESSURE'
      ? (220 + 180 * resistK)
      : (780 + 1450 * moveK + 1500 * jointOmega + 1650 * resistK + 1000 * twistK + 1250 * liftRise + 2600 * chargeK + 3200 * compressK);

    const gDist = distToEar(mix.frame, p.x, p.y, p.z);
    if (gDist < 3200) setDuck(0.65, gDist < 900 ? 0.36 : 0.20 * (1 - (gDist - 900) / 2300));

    let v = gaitVoices.get(unitId);
    if (!v) {
      if (gDist >= ALIEN_SOUNDS.gait_drone.range) return;
      spawnVoice({
        kind: 'gait_drone', x: p.x, y: p.y, z: p.z,
        level, pitch, cutoffCap, unitId, persistent: true,
      }, mix);
      return;
    }
    v.x = p.x; v.y = p.y; v.z = p.z;
    v.level = level;
    v.targetPitch = pitch;
    v.cutoffCap = cutoffCap;
    v.lastTouch = sim.time;
  }

  function footContact(contact) {
    if (!contact || !Number.isFinite(contact.x + contact.y + contact.z)) return;
    const fKey = `${contact.unitId ?? 'u'}:${contact.leg ?? 0}`;
    const prevAt = lastFootAt.get(fKey);
    if (prevAt != null && sim.time >= prevAt && sim.time - prevAt < 0.24) return;
    lastFootAt.set(fKey, sim.time);
    const scaleK = contact.scaleK || 5.2;
    const loadK = clamp(contact.loadK ?? 0.7, 0.15, 1.0);
    const velK = clamp(Math.abs(contact.vy || 8) / 14, 0.55, 1.35);
    const matP = contact.material === 'roof' ? 1.12 : contact.material === 'water' ? 0.84 : contact.material === 'soil' ? 0.90 : 1.0;
    const jitter = (rng(hash(`step:${contact.seed ?? 1}:${contact.leg}:${Math.round((contact.time || 0) * 10)}`))() - 0.5) * 0.1;
    const pImpact = clamp(massPitch(scaleK) * matP * (1.04 - 0.14 * loadK) + jitter, 0.50, 1.22);
    enqueue('foot_impact', contact.x, contact.y, contact.z, clamp((0.68 + 0.32 * loadK) * velK, 0.55, 1.0), pImpact, { maxTravel: 0.55 });
    if (contact.material === 'water') {
      enqueue('foot_splash', contact.x, contact.waterY ?? contact.y, contact.z, clamp((0.72 + 0.30 * loadK) * velK, 0.55, 1.0), clamp(massPitch(scaleK) * 1.02 + jitter, 0.65, 1.25), { maxTravel: 0.55 });
    }
    const crushedN = contact.crushed?.length || 0;
    if (crushedN > 0) {
      const crushLvl = clamp(0.66 + 0.12 * crushedN, 0.66, 1.0);
      enqueue('foot_crush', contact.x, contact.y + 8, contact.z, crushLvl, clamp(0.96 - 0.08 * Math.min(4, crushedN) + jitter, 0.65, 1.15), { delay: 0.03, maxTravel: 0.55 });
    }
    const mix = ctx.audio?.spatialMix;
    const stepD = mix?.frame ? distToEar(mix.frame, contact.x, contact.y, contact.z) : Infinity;
    if (stepD < 3200) setDuck(1.25, (0.50 + 0.24 * loadK) * (1 - 0.65 * (stepD / 3200)));
  }

  function legLift(unitId, leg, x, y, z, scaleK = 5.2) {
    const jitter = (rng(hash(`lift:${unitId}:${leg}:${Math.round(sim.time * 4)}`))() - 0.5) * 0.12;
    enqueue('leg_lift', x, y + 14, z, 0.86, clamp(massPitch(scaleK) * 1.06 + jitter, 0.6, 1.25), { maxTravel: 0.45 });
  }

  function horn(stateOrX, y, z, scaleK = 5.2) {
    const isState = stateOrX && typeof stateOrX === 'object';
    const hx = isState ? (stateOrX.pelvis?.x ?? stateOrX.x ?? 0) : stateOrX;
    const hy = isState ? (stateOrX.pelvis?.y ?? stateOrX.y ?? 120) : y;
    const hz = isState ? (stateOrX.pelvis?.z ?? stateOrX.z ?? 0) : z;
    const sk = isState ? (stateOrX.scaleK ?? 5.2) : scaleK;
    const detune = isState ? (0.94 + 0.12 * rng(hash(`horn:${stateOrX.seed ?? stateOrX.id ?? 1}:${Math.round(sim.time)}`))()) : 1;
    enqueue('alien_horn', hx, hy, hz, 1.0, clamp(massPitch(sk) * detune, 0.56, 1.12), { maxTravel: 0.35 });
    setDuck(6.4, 0.88);
  }

  function charge(unitId, x, y, z, dur = 2.6, scaleK = 5.2) {
    // Support legacy 3-4 arg (x, y, z, dur) signature defensively without colliding with numeric unitId!
    let cx = x, cy = y, cz = z, cdur = dur, csk = scaleK;
    if (arguments.length <= 4 && typeof unitId === 'number') { cx = unitId; cy = x; cz = y; cdur = z || 2.6; csk = 5.2; }
    const rate = clamp(ALIEN_SOUNDS.rift_charge.seconds / Math.max(1.0, cdur), 0.62, 1.65);
    enqueue('rift_charge', cx, cy, cz, 0.96, rate * clamp(0.9 + 0.12 * massPitch(csk), 0.78, 1.08));
    // Pre-discharge acoustic vacuum: eerily ducks ambient city noise right before Void Rift Cannon fires.
    setDuck(cdur + 0.65, 0.90);
  }

  // Live spatial Doppler tracking for discrete Singularity Projectile transit.
  function projectile(id, proj) {
    const mix = ctx.audio?.spatialMix;
    if (!proj?.active || !mix) {
      const dead = projVoices.get(id);
      if (dead) releaseVoice(dead, 0.06);
      return;
    }
    if (!Number.isFinite(proj.x + proj.y + proj.z)) return;
    const f = mix.frame;
    const dx = f.camX - proj.x, dy = f.earY - proj.y, dz = f.camZ - proj.z;
    const dist = Math.max(1, Math.hypot(dx, dy, dz));
    const closing = (dx * (proj.vx || 0) + dy * (proj.vy || 0) + dz * (proj.vz || 0)) / dist;
    const doppler = clamp(1 + 0.36 * Math.tanh(closing / SOUND_SPEED), 0.65, 1.48);
    const sizeP = clamp(1.12 / Math.pow(Math.max(1, (proj.radius || 4.2) / 4.2), 0.2), 0.72, 1.15);
    const pitch = doppler * sizeP;
    let v = projVoices.get(id);
    if (!v) {
      if (dist >= ALIEN_SOUNDS.rift_projectile.range) return;
      spawnVoice({
        kind: 'rift_projectile', x: proj.x, y: proj.y, z: proj.z,
        level: 0.94, pitch, projId: id, persistent: true,
      }, mix);
      setDuck(1.6, 0.82);
      return;
    }
    v.x = proj.x; v.y = proj.y; v.z = proj.z;
    v.targetPitch = pitch;
    v.lastTouch = sim.time;
  }

  function riftOpen(riftId, x, y, z, power = 1, Rx = 42) {
    // Release any lingering transit voice on impact.
    if (projVoices.size) {
      stale.length = 0;
      const rad = Math.max(80, Rx * 3);
      for (const pv of projVoices.values()) {
        if (Math.hypot(pv.x - x, pv.z - z) < rad) stale.push(pv);
      }
      for (let i = 0; i < stale.length; i++) releaseVoice(stale[i], 0.05);
      stale.length = 0;
    }
    const pitch = clamp(1.12 / Math.pow(Math.max(1, (Rx || 42) / 36), 0.22), 0.68, 1.12);
    enqueue('rift_maelstrom', x, y + 6, z, clamp(0.92 * power, 0.60, 1.0), pitch, { riftId, immediate: true });
    setDuck(6.0, 0.84);
  }

  function riftUpdate(riftId, strength, Rx, phase, gulpEnv = 0) {
    const v = maelstroms.get(riftId);
    if (!v || v.dead) return;
    const str = clamp(strength ?? 1, 0, 1.3);
    const gulp = clamp(gulpEnv || 0, 0, 1);
    const isRush = phase === 'TERMINAL_INFALL' || phase === 'RAPID_PINCH_OFF' || phase === 'PINCH_OFF' || phase === 'COLLAPSE' || phase === 'collapsing';
    const pinch = isRush ? 1.16 : phase === 'CONTACT' || phase === 'FORMATION' || phase === 'forming' ? 0.90 : 1.0;
    const baseP = clamp(1.12 / Math.pow(Math.max(1, (Rx || 42) / 36), 0.22), 0.68, 1.12);
    v.level = clamp(0.42 + 0.52 * str + 0.14 * gulp, 0.20, 1.0);
    v.targetPitch = baseP * (0.90 + 0.14 * str - 0.08 * gulp) * pinch;
    // Keep open rifts dark and cavernous instead of bright 14 kHz static hiss.
    v.cutoffCap = isRush ? 8200 : (1500 + 3600 * str + 1600 * gulp);
    v.lastTouch = sim.time;
    setDuck(0.85, 0.72 * clamp(str, 0.3, 1.0));
  }

  function riftCollapse(riftId, x, y, z, power = 1) {
    const v = maelstroms.get(riftId);
    if (v) releaseVoice(v, 0.03);
    enqueue('rift_collapse', x, y + 4, z, clamp(0.96 * power, 0.6, 1.0), 1.0, { immediate: true });
    // Brief vacuum silence right at closure before city ambience creeps back.
    setDuck(1.65, 0.92);
  }

  function death(stage, x, y, z, scaleK = 5.2, intensity = 1.0) {
    if (!Number.isFinite(x + z)) return;
    const k = clamp(Number.isFinite(intensity) ? intensity : 1.0, 0.2, 1.2);
    const basePitch = massPitch(scaleK);
    if (stage === 'start') {
      enqueue('alien_death_groan', x, y + 12 * scaleK * 0.2, z, 0.85 * k, clamp(basePitch * 0.96, 0.50, 1.18), { immediate: true });
      setDuck(3.4, 0.72);
    } else if (stage === 'strain') {
      enqueue('alien_death_groan', x, y + 10 * scaleK * 0.2, z, 0.68 * k, clamp(basePitch * 1.06, 0.52, 1.22), { immediate: false });
      setDuck(2.0, 0.58);
    } else if (stage === 'seize') {
      enqueue('alien_death_groan', x, y + 10 * scaleK * 0.2, z, 1.0 * k, clamp(basePitch * 0.80, 0.46, 1.08), { immediate: true });
      setDuck(3.8, 0.80);
    } else if (stage === 'part') {
      const gain = clamp(0.42 + 0.44 * k, 0.42, 0.86);
      enqueue('alien_death_crash', x, y + 3, z, gain, clamp(basePitch * (1.02 + 0.14 * (1 - k)), 0.54, 1.22), { immediate: true });
      setDuck(1.8, 0.64);
    } else if (stage === 'settle') {
      enqueue('alien_death_crash', x, y + 2, z, 0.42 * k, clamp(basePitch * 0.78, 0.46, 1.04), { immediate: false });
      setDuck(1.4, 0.52);
    } else {
      enqueue('alien_death_crash', x, y + 4, z, 1.0, clamp(basePitch * 0.88, 0.48, 1.12), { immediate: true });
      setDuck(3.8, 0.86);
    }
  }

  function removeUnit(unitId) {
    const gv = gaitVoices.get(unitId);
    if (gv) releaseVoice(gv, 0.15);
    const prefix = `${unitId}:`;
    for (const k of lastFootAt.keys()) {
      if (k.startsWith(prefix)) lastFootAt.delete(k);
    }
  }

  // Backward-compatible shims
  const emerge = (x, y, z, scaleK = 5.2) => emergeStage('breach', x, y, z, scaleK);
  const stepImpact = (x, y, z, force = 1) => footContact({ x, y, z, loadK: force, scaleK: 5.2, leg: 0, seed: 1, time: sim.time });

  function step(refresh = false) {
    const mix = ctx.audio?.spatialMix;
    if (!mix) return;
    for (let i = pending.length - 1; i >= 0; i--) {
      const it = pending[i];
      if (it.at - sim.time > 30) { pending.splice(i, 1); continue; }
      if (sim.time < it.at) continue;
      pending.splice(i, 1);
      if (sim.time - it.at < 0.45) spawnVoice(it, mix);
    }
    // Reap stale continuous projectile or gait voices whose owners stopped updating.
    if (projVoices.size) {
      stale.length = 0;
      for (const pv of projVoices.values()) if (sim.time - pv.lastTouch > 0.25) stale.push(pv);
      for (let i = 0; i < stale.length; i++) releaseVoice(stale[i], 0.05);
      stale.length = 0;
    }
    if (gaitVoices.size) {
      stale.length = 0;
      for (const gv of gaitVoices.values()) if (sim.time - gv.lastTouch > 0.5) stale.push(gv);
      for (let i = 0; i < stale.length; i++) releaseVoice(stale[i], 0.15);
      stale.length = 0;
    }
    if (refresh) {
      for (let i = 0; i < voices.length; i++) updateVoice(voices[i], mix, false);
    }
  }

  function duck() {
    if (sim.time >= vacuumDuckUntil) {
      vacuumPeak = 0;
      return 0;
    }
    const rem = vacuumDuckUntil - sim.time;
    return vacuumPeak * Math.min(1, rem / Math.max(0.25, vacuumFade));
  }

  function reset() {
    pending.length = 0;
    for (let i = voices.length - 1; i >= 0; i--) releaseVoice(voices[i]);
    for (const fv of fading) disconnectVoice(fv);
    fading.clear();
    gaitVoices.clear();
    projVoices.clear();
    maelstroms.clear();
    lastFootAt.clear();
    buffers.clear();
    vacuumDuckUntil = -Infinity;
    vacuumPeak = 0;
    vacuumFade = 1.35;
  }

  return {
    arrival, lightning, emergeStage, gait, footContact, legLift, horn,
    charge, projectile, riftOpen, riftUpdate, riftCollapse, death, removeUnit,
    emerge, stepImpact, step, duck, reset,
    stats: () => ({
      voices: voices.length, pending: pending.length,
      gaitVoices: gaitVoices.size, projectiles: projVoices.size,
      maelstroms: maelstroms.size, buffers: buffers.size,
    }),
  };
}

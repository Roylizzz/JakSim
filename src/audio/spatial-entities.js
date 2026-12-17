/**
 * JakSim Living Spatial Soundscape v5 — SimCity-Grade 3D HRTF Entity Engine.
 *
 * Moving sources (jets, helicopters, trains, vehicles, horns, crossing bells) are heard by distance;
 * the viewport only adds emphasis (`pr.hear`). Static micro detail stays tied to what is in view.
 *
 * Key upgrades over v4:
 *   1. Zero Live Graph Rewiring: dedicated fixed-route HRTF pools (trafEventPool, trainEventPool, ecoEventPool, thunderSlots).
 *   2. Voice-Slot Crossfade FSM (FREE -> ACTIVE -> RELEASING -> FREE) eliminates panner teleport clicks on slot swaps.
 *   3. Exact Camera-Ray Elevation Projection (`pr.rayDist`, `pr.dist3D`) & strict zoom-altitude gates:
 *      - Helicopters HARD ZERO at macro zoom (<0.50), subtle overhead-only at micro, 3 distinct BVI rotor profiles + approach slap.
 *      - Commercial jets whisper-quiet at macro, full 5-airline timbres in skyline/corridor, asymmetric approach/overhead/recede.
 *   4. Full Train & Station Lifecycle FSM keyed by `T.id` (never leaked on voice slot):
 *      - Continuous closest-point consist projection (`projectConsistClosest`) + track curvature flange squeal + viaduct rumble.
 *      - APPROACH brake squeal -> ARRIVE air brake & chime -> DWELL rooftop HVAC idle -> DEPART_WARN door beep -> DEPART_HORN -> ACCEL.
 *      - Multi-bogie rhythmic rail-joint cascade, railway level crossing bells (`perlintasan sebidang`), station PA chimes, & Depo Tanah Abang idle.
 *   5. Anti-repetition shuffle bags + Event Director rate limiting on klaksons, thunder (3 distinct buffers), bogie clacks, PA chimes, boats & birds.
 *   6. Live TransJakarta Halte events (stable `v.uid`) + JakLingko NFC turnstile tap beeps (`ctx.state.TJ_TAP_EVENTS`).
 */

import {
  MIN_EXP,
  clamp,
  smoothstep,
  lerp,
  safeSetTarget,
  safeSetValue,
  safeExpRamp,
  safeLinearRamp,
  scheduleAHR,
  createShuffleBag,
} from './event-director.js';
import { computeAttenuation, computeAirAbsorptionHz } from './acoustic-propagation.js';
import {
  VEH_TYPE_CODE, HORN_STYLES, STATION_PA_PHRASES, THUNDER_ONSET_SEC,
  isHeavyVehicle, vehicleTone, hornIdentity, planThunder,
  idHash01, axleOffsets, axleJointCrossings, rollingLevel,
  dopplerTrack, dopplerStep,
} from './source-rules.js';

const JET_PROFILES = [
  { name: 'Garuda 738',    fanF: 980,  fanQ: 2.6, fanRatio: 1.016, roarF: 610, coreF: 240, fanMul: 1.00 },
  { name: 'Batik A320neo', fanF: 1340, fanQ: 3.9, fanRatio: 1.008, roarF: 680, coreF: 225, fanMul: 1.24 },
  { name: 'Citilink A320', fanF: 1120, fanQ: 2.9, fanRatio: 1.014, roarF: 670, coreF: 235, fanMul: 1.04 },
  { name: 'AirAsia LEAP',  fanF: 1250, fanQ: 3.4, fanRatio: 1.011, roarF: 710, coreF: 230, fanMul: 1.15 },
  { name: 'Lion 739ER',    fanF: 910,  fanQ: 2.4, fanRatio: 1.019, roarF: 570, coreF: 265, fanMul: 0.94 },
];

const HELI_PROFILES = [
  { name: 'H145 Polisi',   baseBpf: 14.2, turbF: 1940, gainMul: 0.98 },
  { name: 'VIP Bell 429',  baseBpf: 11.6, turbF: 1710, gainMul: 0.88 },
  { name: 'Heavy 2-Blade', baseBpf: 8.4,  turbF: 1460, gainMul: 1.12 },
];

function computeVehicleRpm(type, spd, acc) {
  const aBoost = clamp(Math.max(0, acc) * 0.15, 0, 0.36);
  if (spd < 0.45) return 0.16 + aBoost * 0.42;
  if (type === 'moto') {
    const base = spd < 4.5 ? (0.24 + (spd / 4.5) * 0.48) : (0.45 + clamp((spd - 4.5) / 11, 0, 0.46));
    return clamp(base + aBoost, 0.18, 1.05);
  }
  if (type === 'bajaj') {
    const gear = spd < 3.5 ? (spd / 3.5) : ((spd - 3.5) / 6.5);
    return clamp(0.22 + gear * 0.62 + aBoost, 0.20, 1.0);
  }
  if (isHeavyVehicle(type)) {
    let gFrac;
    if (spd < 3.4) gFrac = spd / 3.4;
    else if (spd < 6.8) gFrac = 0.28 + ((spd - 3.4) / 3.4) * 0.66;
    else if (spd < 10.6) gFrac = 0.32 + ((spd - 6.8) / 3.8) * 0.64;
    else gFrac = 0.38 + clamp((spd - 10.6) / 8, 0, 0.54);
    return clamp(0.17 + gFrac * 0.66 + aBoost, 0.16, 1.0);
  }
  let gFrac;
  if (spd < 4.2) gFrac = spd / 4.2;
  else if (spd < 8.5) gFrac = 0.28 + ((spd - 4.2) / 4.3) * 0.64;
  else gFrac = 0.34 + clamp((spd - 8.5) / 12, 0, 0.56);
  return clamp(0.16 + gFrac * 0.64 + aBoost, 0.15, 1.0);
}

/**
 * Sticky Voice-Slot Crossfade FSM (FREE -> ACTIVE -> RELEASING -> FREE).
 * Guarantees panner coordinates NEVER teleport while gain > 0: released slots fade to silence
 * for `releaseDur` before becoming FREE and accepting a new entity with an instant silent snap.
 */
function assignStickySlotsFSM(slots, candidates, getKey, keyField, now, releaseDur = 0.16) {
  const usedSlots = new Uint8Array(slots.length);
  const usedCands = new Uint8Array(candidates.length);
  const assigned = new Array(slots.length).fill(null);

  // 1) Advance completed releases to FREE
  for (let si = 0; si < slots.length; si++) {
    const sl = slots[si];
    sl.justAcquired = false;
    if (sl.slotState === 'RELEASING' && now >= sl.releaseUntil) {
      sl.slotState = 'FREE';
      sl[keyField] = null;
    }
  }

  // 2) Keep matching entities pinned to their existing ACTIVE or RELEASING slot (zero cross-slot pop!)
  for (let si = 0; si < slots.length; si++) {
    const sl = slots[si];
    const curK = sl[keyField];
    if (curK === null || curK === undefined) continue;
    for (let ci = 0; ci < candidates.length; ci++) {
      if (usedCands[ci]) continue;
      if (getKey(candidates[ci]) === curK) {
        assigned[si] = candidates[ci];
        sl.slotState = 'ACTIVE';
        usedSlots[si] = 1;
        usedCands[ci] = 1;
        break;
      }
    }
  }

  // 3) Transition unmatched ACTIVE slots into RELEASING (fade out smoothly before reuse)
  for (let si = 0; si < slots.length; si++) {
    const sl = slots[si];
    if (!usedSlots[si] && sl.slotState === 'ACTIVE') {
      sl.slotState = 'RELEASING';
      sl.releaseUntil = now + releaseDur;
    }
  }

  // 4) Assign new candidates ONLY to FREE slots (snap panner silently before gain rises!)
  for (let ci = 0; ci < candidates.length; ci++) {
    if (usedCands[ci]) continue;
    for (let si = 0; si < slots.length; si++) {
      const sl = slots[si];
      if (!usedSlots[si] && sl.slotState === 'FREE') {
        assigned[si] = candidates[ci];
        sl[keyField] = getKey(candidates[ci]);
        sl.slotState = 'ACTIVE';
        sl.justAcquired = true;
        usedSlots[si] = 1;
        usedCands[ci] = 1;
        break;
      }
    }
  }

  return assigned;
}

/** A source that already holds a voice keeps it unless a rival is clearly louder (no slot flapping). */
function heldBoost(slots, keyField, key) {
  for (let i = 0; i < slots.length; i++) {
    if (slots[i][keyField] === key && slots[i].slotState === 'ACTIVE') return 1.3;
  }
  return 1;
}

export function createSpatialEntities(ac, ambience, buses, frustum, director, ctx, sampleBank, gis = null) {
  const { airNoise, windNoise, heliSplit, vvvfSplit, vehSplit, workletNode } = ambience;
  const { reverbSend, earlySend, catGains } = buses;
  const aviBus   = catGains.aviation;
  const trainBus = catGains.trains;
  const trafBus  = catGains.traffic;
  const wxBus    = catGains.weather;
  const ecoBus   = catGains.ecology;

  const allPanners = [];
  let useHrtf = true;

  const mkFilter = (type, freq, Q = 0.7) => {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = Q;
    return f;
  };
  const mkGain = (v = 0) => {
    const g = ac.createGain();
    g.gain.value = v;
    return g;
  };
  const mkDirectionalPanner = (forceHrtf = false) => {
    const p = ac.createPanner();
    p._forceHrtf = !!forceHrtf;
    p.panningModel = (forceHrtf || useHrtf) ? 'HRTF' : 'equalpower';
    p.distanceModel = 'linear';
    p.refDistance = 1;
    p.maxDistance = 10000;
    p.rolloffFactor = 0;
    p.channelCount = 1;
    p.channelCountMode = 'explicit';
    if (p.positionX) { p.positionX.value = 0; p.positionY.value = 0; p.positionZ.value = -10; }
    else if (p.setPosition) p.setPosition(0, 0, -10);
    allPanners.push(p);
    return p;
  };

  const setPannerCoords = (panner, x, y, z, now, tc = 0.055) => {
    if (panner.positionX) {
      if (tc <= 0.002) {
        safeSetValue(panner.positionX, x, now);
        safeSetValue(panner.positionY, y, now);
        safeSetValue(panner.positionZ, z, now);
      } else {
        safeSetTarget(panner.positionX, x, now, tc);
        safeSetTarget(panner.positionY, y, now, tc);
        safeSetTarget(panner.positionZ, z, now, tc);
      }
    } else if (panner.setPosition) {
      panner.setPosition(x, y, z);
    }
  };

  // Shared broadband white noise buffer (pneumatic air brakes, rail clack grit, HF lightning crack, water splash)
  const hissBuf = (() => {
    const sr = ac.sampleRate;
    const len = Math.floor(sr * 1.4);
    const buf = ac.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let sd = 0x9c4e71a3;
    for (let i = 0; i < len; i++) {
      sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5;
      d[i] = ((sd >>> 0) / 4294967296) * 2 - 1;
    }
    return buf;
  })();

  // Asymmetric tanh breaker-point waveshaper curve for authentic electromechanical / pneumatic horns
  const hornShaperCurve = (() => {
    const n = 256;
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(x * 3.4 + 0.18 * x * x);
    }
    return c;
  })();

  // ==================== DEDICATED FIXED-ROUTE 3D HRTF EVENT POOLS (ZERO LIVE GRAPH REWIRING!) ====================
  const mkEventPool = (count, targetBus) => {
    const slots = Array.from({ length: count }, () => {
      const panner = mkDirectionalPanner();
      const revS = mkGain(0.24);
      panner.connect(targetBus);
      panner.connect(revS).connect(reverbSend);
      if (earlySend) panner.connect(earlySend);
      return { panner, revS, busyUntil: 0 };
    });
    return function lease(pr, revAmt, durSec, now, startOffset = 0) {
      let chosen = null;
      const tReq = now + startOffset + 0.01;
      for (let i = 0; i < slots.length; i++) {
        if (slots[i].busyUntil <= tReq) { chosen = slots[i]; break; }
      }
      if (!chosen) return null;
      chosen.busyUntil = now + startOffset + durSec + 0.08;
      setPannerCoords(chosen.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, 0);
      safeSetValue(chosen.revS.gain, clamp(revAmt, 0.08, 0.78), now);
      return chosen.panner;
    };
  };

  const leaseTrafEvent  = mkEventPool(4, trafBus);
  const leaseTrainEvent = mkEventPool(4, trainBus);
  const leaseEcoEvent   = mkEventPool(3, ecoBus);

  // Lazily leased by simulation layers. Keep their HRTF toggle and reflections
  // on the same graph as the resident entity pools, even across world resets.
  function createSpatialVoice(hero = false, forceHrtf = false) {
    const input = mkGain();
    const air = mkFilter('lowpass', 16000);
    const panner = mkDirectionalPanner(forceHrtf);
    const send = mkGain();
    input.connect(air).connect(panner);
    panner.connect((hero && buses.heroBus) || buses.disasterBus || buses.dryBus);
    panner.connect(send).connect(reverbSend);
    if (earlySend) panner.connect(earlySend);
    return {
      input,
      panner,
      update(pr, level, cutoff, wet, first) {
        const now = ac.currentTime;
        setPannerCoords(panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, first ? 0 : 0.035);
        const set = first ? safeSetValue : safeSetTarget;
        set(input.gain, level, now, 0.035);
        set(air.frequency, cutoff, now, 0.045);
        set(send.gain, wet, now, 0.08);
      },
      dispose() {
        const i = allPanners.indexOf(panner);
        if (i >= 0) allPanners.splice(i, 1);
        input.disconnect(); air.disconnect(); panner.disconnect(); send.disconnect();
      },
    };
  }

  // ==================== ANTI-REPETITION SHUFFLE BAGS ====================
  const motoHornBag    = createShuffleBag(HORN_STYLES.moto);
  const carHornBag     = createShuffleBag(HORN_STYLES.car);
  const heavyHornBag   = createShuffleBag(HORN_STYLES.heavy);
  const paPhraseBag    = createShuffleBag(STATION_PA_PHRASES);
  const paChimeBag     = createShuffleBag(['krl_warm', 'mrt_penta', 'kai_westminster', 'stn_soft']);
  const thunderCloseBag = createShuffleBag([0, 1]);
  const thunderMidBag   = createShuffleBag([2, 3]);
  const thunderFarBag   = createShuffleBag([4, 5]);
  const realThunderCloseBag = createShuffleBag(['thunder_0', 'thunder_1']);
  const realThunderMidBag   = createShuffleBag(['thunder_2', 'thunder_3', 'thunder_1']);
  const realThunderFarBag   = createShuffleBag(['thunder_4', 'thunder_3', 'thunder_2']);

  const KRL_RAIL_KEYS  = ['train_krl_roll_synth_a', 'train_krl_roll_synth_b'];
  const KRL_ELEV_KEYS  = ['train_krl_roll_synth_a', 'train_krl_roll_synth_b', 'train_elev_pass'];
  const MRT_RAIL_KEYS  = ['train_mrt_roll', 'train_elev_pass'];
  const KAI_MOVE_KEYS  = ['train_rail_indo', 'train_krl_roll_a', 'train_diesel_kai'];
  const KAI_IDLE_KEYS  = ['train_diesel_kai'];
  const JET_SAMPLE_KEYS = ['jet_flyby_a', 'jet_flyby_b'];
  const HELI_HEAVY_KEYS = ['heli_heavy'];
  const HELI_LIGHT_KEYS = ['heli_light', 'heli_heavy'];

  // ==================== 1. 2-VOICE COMMERCIAL AIRLINERS (5 AIRLINE TIMBRES + CAMERA-RAY DOPPLER) ====================
  const jetVoices = Array.from({ length: 2 }, () => {
    const panner = mkDirectionalPanner();
    const airLP = mkFilter('lowpass', 3600, 0.65);
    const outG = mkGain(0);
    const revS = mkGain(0.28);
    outG.connect(airLP).connect(panner);
    panner.connect(aviBus);
    panner.connect(revS).connect(reverbSend);

    const coreHP = mkFilter('highpass', 50, 0.7);
    const coreLP = mkFilter('lowpass', 270, 0.75);
    const coreG  = mkGain(3.2);
    airNoise.connect(coreHP).connect(coreLP).connect(coreG).connect(outG);

    const roarBP = mkFilter('bandpass', 660, 0.65);
    const roarPre = mkGain(2.9);
    airNoise.connect(roarBP).connect(roarPre);

    const lloydDelay = ac.createDelay(0.06);
    lloydDelay.delayTime.value = 0.007;
    const lloydHP = mkFilter('highpass', 290, 0.7);
    const lloydLP = mkFilter('lowpass', 2600, 0.7);
    const lloydInv = mkGain(-0.44);
    roarPre.connect(outG);
    roarPre.connect(lloydDelay).connect(lloydHP).connect(lloydLP).connect(lloydInv).connect(outG);

    const fan1 = ac.createOscillator();
    const fan2 = ac.createOscillator();
    const fanBP = mkFilter('bandpass', 1120, 2.8);
    const fanG = mkGain(0);
    fan1.type = 'triangle'; fan1.frequency.value = 1120;
    fan2.type = 'sine';     fan2.frequency.value = 1138;
    fan1.connect(fanBP); fan2.connect(fanBP);
    fanBP.connect(fanG).connect(outG);
    fan1.start(); fan2.start();

    // Real recorded Boeing / commercial airliner flyby deck (anti-repetition dual-deck crossfade)
    const jetDeck = sampleBank
      ? sampleBank.createSeamlessSampleDeck(JET_SAMPLE_KEYS, outG, {
          xfadeSec: 1.7, minSliceSec: 4.4, maxSliceSec: 7.2, rateDrift: 0.03, zonesPerBuf: 4, maxRate: 1.48,
        })
      : null;

    return {
      jetIdx: null, slotState: 'FREE', releaseUntil: 0, justAcquired: false,
      panner, airLP, outG, revS, coreLP, coreG, roarBP, roarPre, lloydDelay, lloydInv, fan1, fan2, fanBP, fanG, jetDeck,
    };
  });

  // Per-aircraft pitch/propagation state, keyed by sim index so a voice handover keeps the same pitch.
  const jetTracks = [];
  const heliTracks = [];
  const vehTracks = new WeakMap();
  const trackOf = (arr, i) => arr[i] || (arr[i] = dopplerTrack());
  // Head shadow: a source behind the ear loses presence above a few kHz (hrtfZ > 0 is behind on the 10 m sphere).
  const rearShade = (pr) => 1 - 0.42 * smoothstep(1.5, 9.5, pr.hrtfZ);

  // ==================== 2. 2-VOICE MULTI-PROFILE BVI HELICOPTERS (HARD ZERO AT MACRO!) ====================
  const heliVoices = Array.from({ length: 2 }, (_, idx) => {
    const panner = mkDirectionalPanner();
    const airLP = mkFilter('lowpass', 3200, 0.7);
    const outG = mkGain(0);
    const revS = mkGain(0.24);
    outG.connect(airLP).connect(panner);
    panner.connect(aviBus);
    panner.connect(revS).connect(reverbSend);

    const bviGain = mkGain(1.30);
    let fbLfo = null;
    if (heliSplit) {
      heliSplit.connect(bviGain, idx);
      bviGain.connect(outG);
    } else {
      const fbLP = mkFilter('lowpass', 300, 1.4);
      const fbMod = mkGain(0.55);
      fbLfo = ac.createOscillator();
      const fbAmp = mkGain(0.45);
      fbLfo.type = 'sawtooth'; fbLfo.frequency.value = idx === 0 ? 14.2 : 11.6;
      fbLfo.connect(fbAmp).connect(fbMod.gain);
      airNoise.connect(fbLP).connect(fbMod).connect(bviGain).connect(outG);
      fbLfo.start();
    }

    const turbOsc = ac.createOscillator();
    const turbBP = mkFilter('bandpass', 1850, 3.2);
    const turbG = mkGain(0);
    turbOsc.type = 'sawtooth'; turbOsc.frequency.value = idx === 0 ? 1940 : 1710;
    turbOsc.connect(turbBP).connect(turbG).connect(outG);
    turbOsc.start();

    // Real recorded helicopter rotor passby deck (Chinook heavy twin-rotor & light turbine)
    const heliDeck = sampleBank
      ? sampleBank.createSeamlessSampleDeck(HELI_LIGHT_KEYS, outG, {
          xfadeSec: 1.8, minSliceSec: 5.0, maxSliceSec: 8.2, rateDrift: 0.025, zonesPerBuf: 4, maxRate: 1.42,
        })
      : null;

    return {
      heliIdx: null, slotState: 'FREE', releaseUntil: 0, justAcquired: false,
      panner, airLP, outG, revS, bviGain, turbOsc, turbBP, turbG, fbLfo, heliDeck,
    };
  });

  // ==================== 3. 4-VOICE KRL GTO / MRT IGBT / KAI CC206 TRAIN POOL (FULL STATION & RAIL PHYSICS!) ====================
  const trainVoices = Array.from({ length: 4 }, (_, idx) => {
    const panner = mkDirectionalPanner();
    const airLP = mkFilter('lowpass', 4800, 0.7);
    const outG = mkGain(0);
    const revS = mkGain(0.24);
    outG.connect(airLP).connect(panner);
    panner.connect(trainBus);
    panner.connect(revS).connect(reverbSend);
    if (earlySend) panner.connect(earlySend);

    // A) Real Field Recording Steel-Wheels-on-Rail Deck (KRL / MRT / KAI — ZERO mechanical keyboard synth!)
    const railDeckLP = mkFilter('lowpass', 5800, 0.72);
    railDeckLP.connect(outG);
    const railDeck = sampleBank
      ? sampleBank.createSeamlessSampleDeck(KRL_RAIL_KEYS, railDeckLP, {
          xfadeSec: 1.85, minSliceSec: 4.8, maxSliceSec: 7.8, rateDrift: 0.03, zonesPerBuf: 5, maxRate: 1.55,
        })
      : null;

    // A2) Sub-ballast body reinforcement (soft low-end weight under real rail recording, or fallback while decoding)
    const rollHP = mkFilter('highpass', 58, 0.7);
    const rollBP = mkFilter('bandpass', 220, 0.78);
    const rollG = mkGain(0);
    airNoise.connect(rollHP).connect(rollBP).connect(rollG).connect(outG);

    // B) Subtle metallic flange air shimmer
    const railHissBP = mkFilter('bandpass', 1480, 1.0);
    const railHissG = mkGain(0);
    airNoise.connect(railHissBP).connect(railHissG).connect(outG);

    // C) Elevated viaduct box-girder concrete rumble (active on elevated KRL/MRT tracks)
    const viaductLP = mkFilter('lowpass', 135, 0.95);
    const viaductG = mkGain(0);
    airNoise.connect(viaductLP).connect(viaductG).connect(outG);

    // D) Track curve flange squeal (narrow resonant metallic shear on tight curves)
    const squealBP = mkFilter('bandpass', 2950, 14.0);
    const squealG = mkGain(0);
    airNoise.connect(squealBP).connect(squealG).connect(outG);

    // E) Stationary rooftop HVAC / inverter blower idle hum (makes dwelling trains at stations feel ALIVE!)
    const idleOsc = ac.createOscillator();
    idleOsc.type = 'sine';
    idleOsc.frequency.value = 100.0 + idx * 0.7;
    const idleAirBP = mkFilter('bandpass', 360, 1.15);
    const idleOscG = mkGain(0.28);
    const idleAirG = mkGain(1.15);
    const idleG = mkGain(0);
    idleOsc.connect(idleOscG).connect(idleG);
    airNoise.connect(idleAirBP).connect(idleAirG).connect(idleG);
    idleG.connect(outG);
    idleOsc.start();

    // F) Electric VVVF / IGBT Traction Inverter
    const invBP = mkFilter('bandpass', 620, 1.8);
    const invG = mkGain(0);
    let invOsc1 = null, invOsc2 = null;
    if (vvvfSplit && idx < 2) {
      vvvfSplit.connect(invBP, idx);
      invBP.connect(invG).connect(outG);
    } else {
      invOsc1 = ac.createOscillator(); invOsc2 = ac.createOscillator();
      invOsc1.type = 'sine'; invOsc2.type = 'triangle';
      invOsc1.frequency.value = 340; invOsc2.frequency.value = 510;
      invOsc1.connect(invBP); invOsc2.connect(invBP);
      invBP.connect(invG).connect(outG);
      invOsc1.start(); invOsc2.start();
    }

    // G) KAI CC206 Diesel Prime Mover
    const dslOsc = ac.createOscillator();
    const dslSub = ac.createOscillator();
    const dslLP = mkFilter('lowpass', 210, 1.6);
    const dslG = mkGain(0);
    dslOsc.type = 'sawtooth'; dslOsc.frequency.value = 52;
    dslSub.type = 'sine';     dslSub.frequency.value = 34;
    dslOsc.connect(dslLP); dslSub.connect(dslLP);
    dslLP.connect(dslG).connect(outG);
    dslOsc.start(); dslSub.start();

    return {
      trainId: null, slotState: 'FREE', releaseUntil: 0, justAcquired: false,
      panner, airLP, outG, revS, railDeck, railDeckLP,
      rollBP, rollG, railHissBP, railHissG, viaductG, squealBP, squealG,
      idleOsc, idleG, invBP, invG, invOsc1, invOsc2, dslOsc, dslSub, dslG,
    };
  });

  // Persistent per-train FSM state map keyed by T.id (NEVER stored on recycled voice slots!)
  const trainStateMap = new Map();

  // ==================== 3b. DEPO LOKOMOTIF TANAH ABANG PARKED DIESEL IDLE + STATION PLATFORM AMBIENCE ====================
  const depotVoice = (() => {
    const panner = mkDirectionalPanner();
    const lp = mkFilter('lowpass', 180, 1.4);
    const synG = mkGain(0.5);
    const outG = mkGain(0);
    const revS = mkGain(0.24);
    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    osc1.type = 'sawtooth'; osc1.frequency.value = 41.5;
    osc2.type = 'sine';     osc2.frequency.value = 28.0;
    osc1.connect(lp); osc2.connect(lp);
    lp.connect(synG).connect(outG);
    outG.connect(panner);
    panner.connect(trainBus);
    panner.connect(revS).connect(reverbSend);
    osc1.start(); osc2.start();
    const depotDeck = sampleBank
      ? sampleBank.createSeamlessSampleDeck(KAI_IDLE_KEYS, outG, {
          xfadeSec: 1.4, minSliceSec: 3.4, maxSliceSec: 5.4, rateDrift: 0.02, zonesPerBuf: 3, maxRate: 1.15,
        })
      : null;
    return { panner, outG, synG, osc1, osc2, depotDeck };
  })();

  const stationAmbVoice = (() => {
    const panner = mkDirectionalPanner();
    const lp = mkFilter('lowpass', 4800, 0.7);
    const outG = mkGain(0);
    const revS = mkGain(0.32);
    lp.connect(outG).connect(panner);
    panner.connect(trainBus);
    panner.connect(revS).connect(reverbSend);
    if (earlySend) panner.connect(earlySend);
    const deck = sampleBank
      ? sampleBank.createSeamlessSampleDeck(['train_station_amb'], lp, {
          xfadeSec: 2.2, minSliceSec: 6.0, maxSliceSec: 9.5, rateDrift: 0.025, zonesPerBuf: 5, maxRate: 1.12,
        })
      : null;
    return { panner, lp, outG, revS, deck };
  })();

  // ==================== 4. 4-VOICE REALISTIC URBAN VEHICLES (WORKLET TYRE + WARM IDLE + OCCLUSION) ====================
  const vehVoices = Array.from({ length: 4 }, (_, idx) => {
    const panner = mkDirectionalPanner();
    const airLP = mkFilter('lowpass', 4200, 0.72);
    const outG = mkGain(0);
    const revS = mkGain(0.16);
    outG.connect(airLP).connect(panner);
    panner.connect(trafBus);
    panner.connect(revS).connect(reverbSend);
    if (earlySend) panner.connect(earlySend);

    const engLP = mkFilter('lowpass', 1100, 0.85);
    const engG = mkGain(0);
    let fbOsc = null;
    if (vehSplit) {
      vehSplit.connect(engLP, idx);
      engLP.connect(engG).connect(outG);
    } else {
      fbOsc = ac.createOscillator();
      fbOsc.type = 'triangle'; fbOsc.frequency.value = 72;
      fbOsc.connect(engLP).connect(engG).connect(outG);
      fbOsc.start();
    }

    return {
      vehRef: null, slotState: 'FREE', releaseUntil: 0, justAcquired: false,
      panner, airLP, outG, revS, engLP, engG, fbOsc, lastBrakeAt: -10,
    };
  });

  // ==================== 5. CONTEXTUAL STATIC MICRO-EMITTER POOL (CONSTRUCTION / HVAC / MICRO-WATER) ====================
  const ctxMicroVoice = (() => {
    const panner = mkDirectionalPanner();
    const bp = mkFilter('bandpass', 680, 1.4);
    const outG = mkGain(0);
    const revS = mkGain(0.18);
    windNoise.connect(bp).connect(outG).connect(panner);
    panner.connect(ecoBus);
    panner.connect(revS).connect(reverbSend);
    return { panner, bp, outG, revS, activeId: null };
  })();
  let nextConstrAt = 0;
  const _staticCandBuf = [];

  /** Daytime construction hammer / steel clank micro-event at real OSM t==='construction' parcels. */
  function triggerConstructionPulse(pr, now, vol, canyonH, isNight) {
    if (director && !director.tryAcquire('construction', now, 1.8, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 180, 0, 1), 0.15, canyonH, isNight);
    const panner = leaseEcoEvent(pr, revAmt, 0.85, now);
    if (!panner) return;
    const hits = 2 + Math.floor(Math.random() * 2);
    for (let h = 0; h < hits; h++) {
      const t0 = now + 0.02 + h * (0.24 + Math.random() * 0.06);
      const osc = ac.createOscillator();
      const bp = mkFilter('bandpass', 620 + Math.random() * 260, 4.5);
      const g = mkGain(0);
      osc.type = 'triangle';
      safeSetValue(osc.frequency, 480 + Math.random() * 140, t0);
      safeExpRamp(osc.frequency, 155, t0 + 0.09);
      scheduleAHR(g.gain, t0, vol * (h === 0 ? 1.0 : 0.78), 0.003, 0.012, 0.11);
      osc.connect(bp).connect(g).connect(panner);
      osc.onended = () => { try { osc.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      osc.start(t0); osc.stop(t0 + 0.15);
    }
  }

  /**
   * One sentence of the KAI long-distance boarding announcement (Argo Muria, Wikimedia Commons).
   * Played only when a KAI train opens its doors, a whole sentence at a time.
   */
  function triggerIndonesianStationPa(pr, now, vol, canyonH, isNight) {
    if (!sampleBank || !sampleBank.getBuffer('station_pa_indo')) return false;
    if (director && !director.tryAcquire('station_pa_real', now, 45.0, 'normal')) return false;
    const [start, len] = paPhraseBag.next();
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 240, 0, 1), 0.10, canyonH, isNight, 0.45);
    const panner = leaseTrainEvent(pr, revAmt, len + 0.5, now);
    if (!panner) return false;
    return sampleBank.playSampleOneShot('station_pa_indo', panner, now, {
      gain: clamp(vol * 1.15, 0.02, 0.16),
      offset: Math.max(0, start - 0.06),
      maxDur: len + 0.3,
      hpFreq: 380,
      lpFreq: 3400,
      attack: 0.05,
      release: 0.28,
      rate: 1.0,
      rateJitter: 0,
    });
  }

  // ==================== ONE-SHOT 3D HRTF SYNTHS (ZERO REWIRING, ZERO LEAKS, ANTI-REPEAT) ====================

  /** Multi-variant 4-class Jakarta formant klakson synthesizer. */
  function triggerFormantKlaxon(veh, pr, now, airLPF, occlusion, canyonH, isNight, volScale, delayOffset = 0) {
    if (delayOffset === 0 && director && !director.tryAcquire('honk', now, 0.45, 'normal')) return;
    const typ = veh.type || 'car';
    const isMoto = typ === 'moto' || typ === 'bajaj';
    const isHeavy = isHeavyVehicle(typ);

    // A known vehicle sounds its own horn; an anonymous one draws from the anti-repeat bag.
    const own = veh.uid != null ? hornIdentity(typ, veh.uid) : null;
    const variant = (isHeavy ? heavyHornBag : isMoto ? motoHornBag : carHornBag).nextVariant(isMoto ? 0.05 : 0.04, 0.08);
    const style = own ? own.style : variant.item;
    const pMul = own ? own.pitchMul : variant.pitchMul;

    let pulses = 1;
    let d1 = 0.095;
    if (style === 'tin_short') { d1 = 0.048; pulses = 1; }
    else if (style === 'tin_double') { d1 = 0.052; pulses = 2; }
    else if (style === 'tin_quick_triple') { d1 = 0.040; pulses = 3; }
    else if (style === 'polite_tap') { d1 = 0.068; pulses = 1; }
    else if (style === 'denso_double') { d1 = 0.085; pulses = 2; }
    else if (style === 'tj_short_air') { d1 = 0.24; pulses = 1; }
    else if (isHeavy) { d1 = 0.36; pulses = 1; }
    else { d1 = 0.115; pulses = veh.reason === 'ngetem' ? 2 : 1; }
    d1 *= variant.durMul;

    const gap = isMoto ? 0.058 : 0.080;
    const totalDur = pulses * d1 + (pulses - 1) * gap + 0.10;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 260, 0, 1), occlusion, canyonH, isNight);
    const panner = leaseTrafEvent(pr, revAmt, totalDur, now, delayOffset);
    if (!panner) return;

    const t0 = now + 0.015 + delayOffset;
    const airCut = clamp(airLPF * (1 - occlusion * 0.55) * 0.85, 780, 4600);
    const outLP = mkFilter('lowpass', airCut, 0.75);
    const shaper = ac.createWaveShaper();
    shaper.curve = hornShaperCurve;
    shaper.oversample = '2x';
    const envG = mkGain(0);

    const formants = isHeavy
      ? [[560, 4.2, 0.65], [1120, 4.8, 0.48]]
      : isMoto
      ? [[1650, 6.2, 0.62], [2920, 5.4, 0.36]]
      : [[1160, 5.2, 0.52], [2120, 6.0, 0.58], [3380, 4.8, 0.28]];

    const fSum = mkGain(1.0);
    const createdNodes = [outLP, shaper, envG, fSum];

    for (let i = 0; i < formants.length; i++) {
      const [ff, fq, fg] = formants[i];
      const bp = mkFilter('bandpass', ff * pMul, fq);
      const bg = mkGain(fg);
      shaper.connect(bp).connect(bg).connect(fSum);
      createdNodes.push(bp, bg);
    }
    const bodyLP = mkFilter('lowpass', isHeavy ? 420 : isMoto ? 760 : 680, 0.8);
    const bodyG = mkGain(isHeavy ? 0.58 : isMoto ? 0.28 : 0.36);
    shaper.connect(bodyLP).connect(bodyG).connect(fSum);
    createdNodes.push(bodyLP, bodyG);
    fSum.connect(envG).connect(outLP).connect(panner);

    const oscs = [];
    if (isMoto) {
      const f0 = (typ === 'bajaj' ? 412 : 458) * pMul;
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      safeSetValue(o.frequency, f0 * 0.94, t0);
      safeExpRamp(o.frequency, f0, t0 + 0.009);
      const og = mkGain(0.85);
      o.connect(og).connect(shaper);
      oscs.push(o); createdNodes.push(o, og);
    } else if (isHeavy) {
      const pair = style === 'truck_deep_air' ? [184, 232] : [218, 275];
      for (const baseF of pair) {
        const f0 = baseF * pMul;
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        safeSetValue(o.frequency, f0 * 0.92, t0);
        safeExpRamp(o.frequency, f0, t0 + 0.032);
        const og = mkGain(0.55);
        o.connect(og).connect(shaper);
        oscs.push(o); createdNodes.push(o, og);
      }
      const hSrc = ac.createBufferSource(); hSrc.buffer = hissBuf;
      const hHP = mkFilter('highpass', 1900, 0.8);
      const hG = mkGain(0);
      scheduleAHR(hG.gain, t0, 0.16, 0.015, 0.01, 0.07);
      hSrc.connect(hHP).connect(hG).connect(fSum);
      hSrc.start(t0, Math.random() * 0.4, 0.11);
      createdNodes.push(hSrc, hHP, hG);
    } else {
      const pair = style === 'hella_snail' ? [326, 412] : [396, 498];
      for (const baseF of pair) {
        const f0 = baseF * pMul;
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        safeSetValue(o.frequency, f0 * 0.95, t0);
        safeExpRamp(o.frequency, f0, t0 + 0.010);
        const og = mkGain(0.52);
        o.connect(og).connect(shaper);
        oscs.push(o); createdNodes.push(o, og);
      }
    }

    const peak = (isHeavy ? 0.140 : isMoto ? 0.085 : 0.105) * volScale;
    const atk = isHeavy ? 0.028 : 0.007;
    let curT = t0;
    for (let p = 0; p < pulses; p++) {
      const pPeak = peak * (p === 0 ? 1.0 : 0.92);
      const hold = Math.max(0.008, d1 - atk - 0.018);
      safeSetValue(envG.gain, MIN_EXP, curT);
      safeLinearRamp(envG.gain, pPeak, curT + atk);
      safeSetValue(envG.gain, pPeak * 0.90, curT + atk + hold);
      safeExpRamp(envG.gain, MIN_EXP, curT + d1);
      curT += d1 + gap;
    }
    const endT = curT + 0.04;

    let left = oscs.length;
    const cleanup = () => {
      if (--left > 0) return;
      for (let i = 0; i < createdNodes.length; i++) { try { createdNodes[i].disconnect(); } catch (_) {} }
    };
    for (let i = 0; i < oscs.length; i++) {
      oscs[i].onended = cleanup;
      oscs[i].start(t0);
      oscs[i].stop(endT);
    }
  }

  /** Realistic pneumatic bus/halte kneeling air-brake hiss + TransJakarta PSD door chime. */
  function triggerBusAirBrake(pr, now, vol, withDoorChime, canyonH, isNight) {
    if (director && !director.tryAcquire('bus_brake', now, 0.65, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 220, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrafEvent(pr, revAmt, withDoorChime ? 0.96 : 0.56, now);
    if (!panner) return;
    const src = ac.createBufferSource();
    src.buffer = hissBuf;
    const bp = mkFilter('bandpass', 2850, 1.25);
    const g = mkGain(0);
    const t0 = now + 0.012;
    scheduleAHR(g.gain, t0, vol, 0.028, 0.04, 0.38);
    src.connect(bp).connect(g).connect(panner);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    src.start(t0, Math.random() * 0.4, 0.50);

    if (withDoorChime) {
      for (const [idx, freq] of [[0, 783.99], [1, 1046.5]]) {
        const tc = t0 + 0.25 + idx * 0.14;
        const o = ac.createOscillator();
        const cg = mkGain(0);
        o.type = 'sine'; o.frequency.value = freq;
        scheduleAHR(cg.gain, tc, vol * 0.28, 0.008, 0.02, 0.32);
        o.connect(cg).connect(panner);
        o.onended = () => { try { o.disconnect(); cg.disconnect(); } catch (_) {} };
        o.start(tc); o.stop(tc + 0.38);
      }
    }
  }

  /** Crisp subtle JakLingko / TransJakarta NFC turnstile gate card-tap beep! */
  function triggerTurnstileTap(pr, now, vol, canyonH, isNight) {
    if (director && !director.tryAcquire('tj_tap', now, 0.38, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 140, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrafEvent(pr, revAmt, 0.14, now);
    if (!panner) return;
    const t0 = now + 0.01;
    const o = ac.createOscillator();
    const g = mkGain(0);
    o.type = 'sine';
    o.frequency.value = 2380 + (Math.random() - 0.5) * 90;
    scheduleAHR(g.gain, t0, vol, 0.004, 0.032, 0.036);
    o.connect(g).connect(panner);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (_) {} };
    o.start(t0); o.stop(t0 + 0.09);
    _evCounters.tjTapsFired++;
  }

  const RAIL_JOINT_KEYS = ['rail_joint_krl_0', 'rail_joint_krl_1', 'rail_joint_krl_2'];
  const _axleHits = [];
  const _footBuf = [0, 0, 0, 0];

  /** Arc position on `pl` nearest to (x, z), refined from `s0` (the listener moves little per tick). */
  function footOnTrack(pl, s0, x, z) {
    let best = clamp(s0, 0, pl.L);
    pl.atInto(best, _footBuf);
    let bestD = (_footBuf[0] - x) ** 2 + (_footBuf[1] - z) ** 2;
    for (let step = 8; step >= 0.5; step *= 0.5) {
      for (let sgn = -1; sgn <= 1; sgn += 2) {
        const s = clamp(best + sgn * step, 0, pl.L);
        pl.atInto(s, _footBuf);
        const d = (_footBuf[0] - x) ** 2 + (_footBuf[1] - z) ** 2;
        if (d < bestD) { bestD = d; best = s; }
      }
    }
    return best;
  }

  /**
   * One wheel striking one rail joint, played into the train's own voice so it shares the
   * train's position, distance and air absorption. The wheel and the joint each keep a character.
   */
  function playAxleHit(v, now, tHit, gain, rate, axleKey, joint, hollow) {
    const key = RAIL_JOINT_KEYS[Math.floor(idHash01(axleKey * 31 + joint, 7) * 3) % 3];
    _evCounters.railClacks++;
    if (sampleBank && sampleBank.getBuffer(key) && sampleBank.playSampleOneShot(key, v.outG, now, {
      startAt: tHit, gain, rate, rateJitter: 0, offset: 0.02, maxDur: 0.14,
      hpFreq: 60, lpFreq: 2600, attack: 0.004, release: 0.08,
    })) return;
    // Recording not decoded yet: a short low thump stands in for it.
    const osc = ac.createOscillator();
    const g = mkGain(0);
    osc.type = 'sine';
    safeSetValue(osc.frequency, (hollow ? 124 : 168) * rate, tHit);
    safeExpRamp(osc.frequency, hollow ? 42 : 52, tHit + 0.072);
    scheduleAHR(g.gain, tHit, gain * 0.5, 0.006, 0.008, 0.080);
    osc.connect(g).connect(v.outG);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (_) {} };
    osc.start(tHit); osc.stop(tHit + 0.11);
  }

  function triggerTrainBrakeSqueal(pr, now, vol, isMRT, canyonH, isNight) {
    if (director && !director.tryAcquire('train_brake_sq', now, 1.4, 'normal')) return;
    const dur = isMRT ? 0.55 : 0.85;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 260, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrainEvent(pr, revAmt, dur + 0.10, now);
    if (!panner) return;
    const t0 = now + 0.015;

    const src = ac.createBufferSource(); src.buffer = hissBuf;
    const bp = mkFilter('bandpass', isMRT ? 2400 : 3150, isMRT ? 3.5 : 8.0);
    const g = mkGain(0);
    scheduleAHR(g.gain, t0, vol * 0.72, 0.08, dur * 0.35, dur * 0.55);
    src.connect(bp).connect(g).connect(panner);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    src.start(t0, Math.random() * 0.3, dur + 0.06);

    if (!isMRT) {
      const o = ac.createOscillator();
      const obp = mkFilter('bandpass', 2680, 10.0);
      const og = mkGain(0);
      o.type = 'sine';
      safeSetValue(o.frequency, 2740 + Math.random() * 240, t0);
      safeLinearRamp(o.frequency, 2410, t0 + dur);
      scheduleAHR(og.gain, t0, vol * 0.24, 0.12, dur * 0.28, dur * 0.52);
      o.connect(obp).connect(og).connect(panner);
      o.onended = () => { try { o.disconnect(); obp.disconnect(); og.disconnect(); } catch (_) {} };
      o.start(t0); o.stop(t0 + dur + 0.05);
    }
  }

  /** Station arrival: pneumatic brake bleed hiss + distinct KRL / MRT / KAI platform arrival chime. */
  function triggerStationArrival(pr, now, vol, isMRT, isKAI, withChime, canyonH, isNight) {
    if (director && !director.tryAcquire('train_arrive', now, 0.8, 'hero')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 280, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrainEvent(pr, revAmt, withChime ? 1.35 : 0.92, now);
    if (!panner) return;
    _evCounters.arrive++;

    const src = ac.createBufferSource(); src.buffer = hissBuf;
    const bp = mkFilter('bandpass', isMRT ? 3600 : 3000, 1.3);
    const g = mkGain(0);
    const t0 = now + 0.02;
    scheduleAHR(g.gain, t0, vol, 0.045, 0.10, 0.68);
    src.connect(bp).connect(g).connect(panner);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    src.start(t0, 0, 0.86);

    if (withChime && now - lastStationChimeAt > 8.5) {
      lastStationChimeAt = now;
      const notes = isMRT
        ? [[0.0, 587.33], [0.15, 783.99], [0.30, 1174.66]] // MRT sleek 3-note chime
        : isKAI
        ? [[0.0, 523.25], [0.18, 659.25], [0.36, 783.99]]  // KAI warm major triad chime
        : [[0.0, 659.25], [0.17, 987.77]];                 // KRL classic 2-note chime
      for (const [off, freq] of notes) {
        const tc = t0 + 0.32 + off;
        const o = ac.createOscillator();
        const cg = mkGain(0);
        o.type = 'sine'; o.frequency.value = freq;
        scheduleAHR(cg.gain, tc, vol * 0.36, 0.008, 0.03, 0.44);
        o.connect(cg).connect(panner);
        o.onended = () => { try { o.disconnect(); cg.disconnect(); } catch (_) {} };
        o.start(tc); o.stop(tc + 0.52);
      }
    }
  }

  /** Pre-departure warning: KRL "tut-tut-tut" door beeps + door slide hiss | MRT 2-tone | KAI PPKA whistle! */
  function triggerTrainDoorWarn(pr, now, vol, isMRT, isKAI, canyonH, isNight) {
    if (director && !director.tryAcquire('train_door_warn', now, 0.8, 'hero')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 240, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrainEvent(pr, revAmt, 1.45, now);
    if (!panner) return;
    _evCounters.departWarn++;
    const t0 = now + 0.015;

    if (isKAI) {
      // Station PPKA conductor trilled whistle (sempritan keberangkatan)
      const o = ac.createOscillator();
      const lfo = ac.createOscillator();
      const lfoG = mkGain(130);
      const bp = mkFilter('bandpass', 2850, 3.2);
      const g = mkGain(0);
      o.type = 'sine'; o.frequency.value = 2820;
      lfo.type = 'sine'; lfo.frequency.value = 28;
      lfo.connect(lfoG).connect(o.frequency);
      scheduleAHR(g.gain, t0, vol * 0.34, 0.025, 0.62, 0.16);
      o.connect(bp).connect(g).connect(panner);
      o.onended = () => { try { o.disconnect(); lfo.stop(); lfo.disconnect(); lfoG.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      lfo.start(t0); o.start(t0); o.stop(t0 + 0.86);
      return;
    }

    if (isMRT) {
      // MRT Ratangga clean rapid "di-dong di-dong" + electric door close
      const seq = [[0, 1046.5], [0.16, 783.99], [0.42, 1046.5], [0.58, 783.99]];
      for (const [off, f] of seq) {
        const tc = t0 + off;
        const o = ac.createOscillator();
        const cg = mkGain(0);
        o.type = 'sine'; o.frequency.value = f;
        scheduleAHR(cg.gain, tc, vol * 0.32, 0.006, 0.05, 0.11);
        o.connect(cg).connect(panner);
        o.onended = () => { try { o.disconnect(); cg.disconnect(); } catch (_) {} };
        o.start(tc); o.stop(tc + 0.19);
      }
    } else {
      // KRL Commuter Line iconic 4-pulse "tut-tut-tut-tut" door closing chime!
      for (let k = 0; k < 4; k++) {
        const tc = t0 + k * 0.21;
        const o = ac.createOscillator();
        const cg = mkGain(0);
        o.type = 'triangle';
        o.frequency.value = 1320;
        scheduleAHR(cg.gain, tc, vol * 0.30, 0.005, 0.075, 0.045);
        o.connect(cg).connect(panner);
        o.onended = () => { try { o.disconnect(); cg.disconnect(); } catch (_) {} };
        o.start(tc); o.stop(tc + 0.15);
      }
    }

    // Pneumatic sliding door close hiss right after warning beeps
    const src = ac.createBufferSource(); src.buffer = hissBuf;
    const bp = mkFilter('bandpass', 2400, 1.6);
    const hg = mkGain(0);
    const td = t0 + 0.82;
    scheduleAHR(hg.gain, td, vol * 0.52, 0.04, 0.12, 0.30);
    src.connect(bp).connect(hg).connect(panner);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); hg.disconnect(); } catch (_) {} };
    src.start(td, Math.random() * 0.3, 0.50);
  }

  /** Departure horn: KRL dual-tone electric horn | KAI Semboyan 35 | MRT sleek transit horn! */
  function triggerTrainDepartHorn(pr, now, vol, isMRT, isKAI, airCutoff, canyonH, isNight) {
    if (director && !director.tryAcquire('train_horn', now, 1.0, 'hero')) return;
    const dur = isKAI ? (isNight ? 1.48 : 1.18) : isMRT ? 0.46 : 0.78;
    const revAmt = clamp(frustum.computeReverbSend(clamp(pr.dist3D / 420, 0, 1), 0, canyonH, isNight) + 0.14, 0.22, 0.76);
    const panner = leaseTrainEvent(pr, revAmt, dur + 0.14, now);
    if (!panner) return;
    _evCounters.departHorn++;
    director?.pulseHeroDuck(clamp(vol * 1.45, 0.22, 0.48));

    const lp = mkFilter('lowpass', clamp(airCutoff * 0.78, 780, 3200), 0.85);
    const shaper = ac.createWaveShaper();
    shaper.curve = hornShaperCurve;
    const g = mkGain(0);
    shaper.connect(lp).connect(g).connect(panner);

    const t0 = now + 0.02;
    const atk = isKAI ? 0.12 : isMRT ? 0.035 : 0.055;
    scheduleAHR(g.gain, t0, vol, atk, Math.max(0.12, dur - atk - 0.22), 0.24);

    // Authentic Jakarta rail horn intervals:
    // - KAI CC206 Semboyan 35: Eb4 + G4 (311.13 + 392.00 Hz)
    // - KRL Commuter Line (matched to synthesized KRL trackside passby horn): G4 + B4 (392.00 + 493.88 Hz)
    // - MRT Ratangga: A4 + C#5 (440.0 + 554.37 Hz)
    const freqs = isKAI
      ? [[311.13, 0.54], [392.00, 0.46]]
      : isMRT
      ? [[440.00, 0.48], [554.37, 0.44]]
      : [[392.00, 0.52], [493.88, 0.48]];

    const nodes = [lp, shaper, g];
    let left = freqs.length;
    const cleanup = () => { if (--left <= 0) for (const n of nodes) { try { n.disconnect(); } catch (_) {} } };
    for (const [freq, w] of freqs) {
      const o = ac.createOscillator();
      const og = mkGain(w);
      o.type = isMRT ? 'triangle' : 'sawtooth';
      safeSetValue(o.frequency, freq * 0.985, t0);
      safeLinearRamp(o.frequency, freq, t0 + atk);
      o.connect(og).connect(shaper);
      nodes.push(o, og);
      o.onended = cleanup;
      o.start(t0); o.stop(t0 + dur + 0.08);
    }
  }

  /** Authentic Indonesian railway level crossing bell ("teng-teng-teng" at perlintasan sebidang). */
  function triggerCrossingBell(pr, now, vol, canyonH, isNight) {
    if (director && !director.tryAcquire('rail_xing', now, 0.44, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 240, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrainEvent(pr, revAmt, 0.42, now);
    if (!panner) return;
    _evCounters.xingBell++;
    const t0 = now + 0.01;
    const partials = [[935, 0.65, 0.34], [2540, 0.35, 0.18], [4120, 0.14, 0.09]];
    for (const [f, amp, dec] of partials) {
      const o = ac.createOscillator();
      const g = mkGain(0);
      o.type = 'sine';
      o.frequency.value = f * (0.992 + Math.random() * 0.016);
      scheduleAHR(g.gain, t0, vol * amp, 0.003, 0, dec);
      o.connect(g).connect(panner);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (_) {} };
      o.start(t0); o.stop(t0 + dec + 0.04);
    }
  }

  /** Warm distant station PA announcement chime when micro-zoomed near Tanah Abang / Gambir / Dukuh Atas / Blok M. */
  function triggerStationPaChime(pr, now, vol, kind, canyonH, isNight) {
    if (director && !director.tryAcquire('station_pa', now, 20.0, 'normal')) return;
    const style = paChimeBag.next();
    const revAmt = clamp(frustum.computeReverbSend(clamp(pr.dist3D / 220, 0, 1), 0, canyonH, isNight) + 0.22, 0.32, 0.78);
    const panner = leaseTrainEvent(pr, revAmt, 1.55, now);
    if (!panner) return;
    const t0 = now + 0.02;
    const seq = kind === 'kai' || style === 'kai_westminster'
      ? [[0, 659.25], [0.22, 523.25], [0.44, 587.33], [0.66, 392.00]]
      : kind === 'mrt' || style === 'mrt_penta'
      ? [[0, 523.25], [0.16, 659.25], [0.32, 783.99], [0.48, 1046.5]]
      : [[0, 587.33], [0.18, 739.99], [0.36, 880.00]];
    const bp = mkFilter('bandpass', 1450, 0.9); // PA horn speaker coloration
    bp.connect(panner);
    let left = seq.length;
    const cleanup = () => { if (--left <= 0) { try { bp.disconnect(); } catch (_) {} } };
    for (const [off, f] of seq) {
      const tc = t0 + off;
      const o = ac.createOscillator();
      const g = mkGain(0);
      o.type = 'sine'; o.frequency.value = f;
      scheduleAHR(g.gain, tc, vol, 0.010, 0.04, 0.42);
      o.connect(g).connect(bp);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (_) {} cleanup(); };
      o.start(tc); o.stop(tc + 0.50);
    }
  }

  /** Subtle realistic vehicle brake squeak (only on hard braking right in view). */
  function triggerBrakeSqueak(pr, now, volScale, canyonH, isNight) {
    if (director && !director.tryAcquire('brake_sq', now, 1.8, 'normal')) return;
    const dur = 0.24 + Math.random() * 0.16;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 160, 0, 1), 0, canyonH, isNight);
    const panner = leaseTrafEvent(pr, revAmt, dur + 0.08, now);
    if (!panner) return;
    const o = ac.createOscillator();
    const bp = mkFilter('bandpass', 2450, 7.5);
    const g = mkGain(0);
    o.type = 'sine';
    const t0 = now + 0.015;
    const f0 = 2280 + Math.random() * 480;
    safeSetValue(o.frequency, f0, t0);
    safeLinearRamp(o.frequency, f0 * 0.94, t0 + dur);
    scheduleAHR(g.gain, t0, 0.020 * volScale, 0.04, 0.04, dur - 0.08);
    o.connect(bp).connect(g).connect(panner);
    o.onended = () => { try { o.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    o.start(t0); o.stop(t0 + dur + 0.04);
  }

  /** Wooden Ciliwung / BKB boat water lap & paddle splash in micro zoom. */
  function triggerBoatSplash(pr, now, vol, canyonH, isNight) {
    if (director && !director.tryAcquire('boat_lap', now, 3.2, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 160, 0, 1), 0, canyonH, isNight);
    const panner = leaseEcoEvent(pr, revAmt, 0.45, now);
    if (!panner) return;
    const t0 = now + 0.015;
    const src = ac.createBufferSource(); src.buffer = hissBuf;
    const bp = mkFilter('bandpass', 620 + Math.random() * 240, 1.35);
    const g = mkGain(0);
    scheduleAHR(g.gain, t0, vol, 0.045, 0.05, 0.28);
    src.connect(bp).connect(g).connect(panner);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    src.start(t0, Math.random() * 0.5, 0.42);
  }

  /** Distant Elang Bondol (Brahminy Kite) gliding cry or Monas pigeon wing-flutter. */
  function triggerBirdEntityEvent(pr, now, vol, isKite, canyonH, isNight) {
    const cat = isKite ? 'elang_cry' : 'pigeon_wing';
    const gap = isKite ? 22.0 : 9.0;
    if (director && !director.tryAcquire(cat, now, gap, 'normal')) return;
    const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 260, 0, 1), 0, canyonH, isNight);
    const panner = leaseEcoEvent(pr, revAmt, isKite ? 0.95 : 0.45, now);
    if (!panner) return;
    const t0 = now + 0.015;

    if (isKite) {
      // Iconic Elang Bondol descending mewing whistle ("kyeeee-eeh")
      const o = ac.createOscillator();
      const bp = mkFilter('bandpass', 2600, 2.2);
      const g = mkGain(0);
      o.type = 'triangle';
      const fStart = 3150 + (Math.random() - 0.5) * 260;
      safeSetValue(o.frequency, fStart, t0);
      safeExpRamp(o.frequency, fStart * 0.68, t0 + 0.72);
      scheduleAHR(g.gain, t0, vol, 0.06, 0.16, 0.56);
      o.connect(bp).connect(g).connect(panner);
      o.onended = () => { try { o.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      o.start(t0); o.stop(t0 + 0.84);
    } else {
      // Soft rapid pigeon wing-beats (4 flutter puffs)
      for (let k = 0; k < 4; k++) {
        const tc = t0 + k * 0.072;
        const src = ac.createBufferSource(); src.buffer = hissBuf;
        const bp = mkFilter('bandpass', 480 + k * 45, 1.5);
        const g = mkGain(0);
        scheduleAHR(g.gain, tc, vol * (1 - k * 0.14), 0.012, 0, 0.048);
        src.connect(bp).connect(g).connect(panner);
        src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
        src.start(tc, Math.random() * 0.4, 0.075);
      }
    }
  }

  // ==================== 6. HIGH-DYNAMIC-RANGE 6-ARCHETYPE CAMERA-TRACKED 3D HRTF THUNDER ENGINE ====================
  // 6 peak-normalized procedural thunder buffers (2 Close Whip-Crack/Boom, 2 Mid Canyon Roll, 2 Distant Deep Anvil):
  // Normalization guarantees calibrated dBFS loudness so close bolts shake the chest and far bolts roll softly!
  const thunderBufs = (() => {
    const sr = ac.sampleRate;
    const specs = [
      // 0: Close violent whip-crack + double skyscraper-canyon rebound
      { dur: 5.8, seed: 0x7a219c3b, peaks: [[0.0, 1.0, 1.45], [0.42, 0.72, 0.95], [1.35, 0.56, 0.62], [2.45, 0.38, 0.55]], lpA: 0.088, lpB: 0.022, lpC: 0.0085, modA: 6.2, modB: 2.7 },
      // 1: Close branched multi-leader rip collapsing into deep roaring cascade
      { dur: 6.4, seed: 0x4f91e2a7, peaks: [[0.0, 0.92, 1.65], [0.18, 1.0, 1.25], [0.88, 0.68, 0.72], [1.95, 0.48, 0.54]], lpA: 0.076, lpB: 0.019, lpC: 0.0075, modA: 5.4, modB: 2.1 },
      // 2: Mid-range sweeping cloud-channel crescendo + canyon reflection tail
      { dur: 7.0, seed: 0x3b8d41f5, peaks: [[0.08, 0.78, 0.92], [0.65, 1.0, 0.68], [1.85, 0.62, 0.52], [3.20, 0.34, 0.45]], lpA: 0.056, lpB: 0.016, lpC: 0.0068, modA: 4.1, modB: 1.8 },
      // 3: Mid-range double-crest Jakarta monsoon clap + deep rolling bass trough
      { dur: 6.6, seed: 0xc4127b89, peaks: [[0.04, 0.95, 1.15], [1.12, 0.88, 0.65], [2.55, 0.46, 0.50]], lpA: 0.050, lpB: 0.015, lpC: 0.0062, modA: 3.6, modB: 1.5 },
      // 4: Distant deep anvil rumble (pure dark rolling baritone across Jakarta basin)
      { dur: 7.6, seed: 0x9e12a74d, peaks: [[0.22, 0.82, 0.58], [1.45, 1.0, 0.48], [3.10, 0.58, 0.42]], lpA: 0.032, lpB: 0.011, lpC: 0.0052, modA: 2.7, modB: 1.2 },
      // 5: Distant multi-cell horizon growl (long undulating sub-rumble)
      { dur: 8.2, seed: 0x1d6a53f9, peaks: [[0.30, 0.72, 0.50], [1.80, 0.95, 0.44], [3.65, 0.64, 0.38]], lpA: 0.026, lpB: 0.0095, lpC: 0.0046, modA: 2.2, modB: 0.95 },
    ];
    return specs.map((sp) => {
      const len = Math.floor(sr * sp.dur);
      const buf = ac.createBuffer(1, len, sr);
      let sd = sp.seed;
      const rnd = () => { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; return ((sd >>> 0) / 4294967296) * 2 - 1; };
      const d = buf.getChannelData(0);
      let lp1 = 0, lp2 = 0, lp3 = 0, peakAbs = 1e-4;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const n = rnd();
        lp1 += sp.lpA * (n - lp1);
        lp2 += sp.lpB * (lp1 - lp2);
        lp3 += sp.lpC * (lp2 - lp3);
        let env = 0;
        for (let p = 0; p < sp.peaks.length; p++) {
          const [pt, pa, pd] = sp.peaks[p];
          if (t >= pt) {
            const dtP = t - pt;
            env += pa * Math.exp(-dtP * pd) * (1 - Math.exp(-dtP * 38));
          }
        }
        const wave = 0.62 + 0.38 * Math.sin(t * sp.modA + Math.sin(t * sp.modB) * 1.8);
        const tailFade = 1 - smoothstep(sp.dur - 0.65, sp.dur, t);
        const raw = (lp1 * 0.48 + lp2 * 2.10 + lp3 * 4.20) * env * wave * tailFade;
        d[i] = raw;
        const a = Math.abs(raw);
        if (a > peakAbs) peakAbs = a;
      }
      // Peak-normalize to 0.92 with gentle soft-clip saturation so every thunder buffer carries full chest-weight!
      const norm = 0.92 / peakAbs;
      for (let i = 0; i < len; i++) {
        d[i] = Math.tanh(d[i] * norm * 1.18);
      }
      return buf;
    });
  })();

  // 6 dedicated camera-tracked 3D HRTF thunder slots with priority preemption (NEVER drops a close superbolt!)
  const thunderSlots = Array.from({ length: 6 }, () => {
    const panner = mkDirectionalPanner();
    const revS = mkGain(0.55);
    panner.connect(wxBus);
    panner.connect(revS).connect(reverbSend);
    if (earlySend) panner.connect(earlySend);
    return { panner, revS, active: false, fx: 0, fy: 200, fz: 0, dist3D: 0, endAt: 0, priority: 0, startedAt: 0 };
  });

  // Roll and pressure wave share one bus without a panner: below ~200 Hz there is no direction
  // to hear, and a 15 s tail must not hold one of the six directional slots.
  const thunderRollBus = mkGain(1.0);
  const thunderRollRev = mkGain(0.5);
  thunderRollBus.connect(wxBus);
  thunderRollBus.connect(thunderRollRev).connect(reverbSend);
  const thunderRollEnds = [0, 0, 0, 0, 0, 0, 0, 0];
  // Asymmetric soft clip: adds 2nd and 3rd harmonics to the 26..74 Hz sweep so small speakers carry it.
  const subHarmonicCurve = (() => {
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(2.2 * x) * 0.8 + 0.2 * x * x;
    }
    return curve;
  })();

  function onLightning(fx, fy, fz, intensity, hasBolt, cls, camFrame, meta) {
    if (!camFrame || !Number.isFinite(fx) || !Number.isFinite(fz) || !Number.isFinite(camFrame.camX) || !Number.isFinite(camFrame.camZ)) return;
    const now = ac.currentTime;
    const isSecondary = !!(meta && meta.isSecondary);
    const cat = isSecondary ? 'thunder_sheet' : 'thunder_primary';
    const minGap = isSecondary ? 1.55 : 0.28;
    const prioMode = isSecondary ? 'normal' : 'hero';
    if (director && !director.tryAcquire(cat, now, minGap, prioMode)) return;

    // 1) TRUE 3D Lightning Channel Distance using horizontal offset to bolt channel + capped overview vertical delta
    const earY = Number.isFinite(camFrame.earY) ? camFrame.earY : 120;
    const yTop = Math.max(120, Number.isFinite(fy) ? fy : 420);
    const yRef = hasBolt ? clamp(earY, 18, yTop) : yTop;
    const frac = clamp((yRef - 8) / Math.max(100, yTop - 8), 0, 1);
    const tx = (hasBolt && meta && Number.isFinite(meta.gx)) ? lerp(meta.gx, fx, frac) : fx;
    const tz = (hasBolt && meta && Number.isFinite(meta.gz)) ? lerp(meta.gz, fz, frac) : fz;

    const pr = frustum.projectEntity(tx, yRef, tz, camFrame, 140, 2.5);
    const dyEff = Math.min(Math.abs(yRef - earY), 380) * 0.45;
    const dist3D = Math.hypot(pr.horizDist, dyEff);
    if (!Number.isFinite(dist3D) || dist3D > 4800) return;

    // 2) Slot acquisition with priority + distance preemption (close bolts preempt older/farther slots!)
    const slotPrio = isSecondary ? 0 : (cls === 2 ? 3 : (hasBolt ? 2 : 1));
    let slot = null;
    for (let i = 0; i < thunderSlots.length; i++) {
      if (!thunderSlots[i].active || thunderSlots[i].endAt <= now) { slot = thunderSlots[i]; break; }
    }
    if (!slot && slotPrio >= 1) {
      let bestVictim = null;
      for (let i = 0; i < thunderSlots.length; i++) {
        const cand = thunderSlots[i];
        const canPreempt = cand.priority < slotPrio || (cand.priority === slotPrio && cand.dist3D > dist3D + 350);
        if (canPreempt && (!bestVictim || cand.startedAt < bestVictim.startedAt)) {
          bestVictim = cand;
        }
      }
      slot = bestVictim;
    }
    if (!slot) return;

    // 3) True Speed-of-Sound Flash-to-Bang Delay (343 m/s), uncapped across the 4.8 km hearing range
    const plan = planThunder(dist3D, isSecondary);
    const tArr = now + plan.delay;
    const isClose = dist3D < 520;
    const isMid   = dist3D >= 520 && dist3D < 1350;

    const bufIdx = (hasBolt && isClose)
      ? (thunderCloseBag.next() ?? 0)
      : (isMid && (hasBolt || cls >= 1))
      ? (thunderMidBag.next() ?? 2)
      : (thunderFarBag.next() ?? 4);
    const tBuf = thunderBufs[bufIdx];
    const dur = clamp(tBuf.duration * lerp(0.86, 1.0, clamp(dist3D / 1800, 0, 1)), 3.2, tBuf.duration - 0.04);

    slot.active = true;
    slot.fx = tx; slot.fy = yRef; slot.fz = tz;
    slot.dist3D = dist3D;
    slot.endAt = tArr + dur + 0.30;
    slot.priority = slotPrio;
    slot.startedAt = now;
    _evCounters.thunders++;

    const macroK = camFrame.macroK || 0;
    const gp = camFrame.groundPresence || 0;
    const revAmt = clamp(lerp(0.32, 0.72, clamp(dist3D / 1600, 0, 1)) + macroK * 0.14, 0.28, 0.80);
    setPannerCoords(slot.panner, pr.hrtfX, clamp(pr.hrtfY + lerp(2.2, 0.8, macroK), -2, 9.2), pr.hrtfZ, now, 0);
    safeSetValue(slot.revS.gain, revAmt, now);

    // 4) Calibrated Decibel Physics by Distance, Bolt Class, & Zoom Stratum
    const distAtten = 1 / (1 + Math.pow(dist3D / 820, 1.02));
    const clsBoost = isSecondary
      ? 0.52
      : (cls === 2 ? 1.38 : (hasBolt ? 1.18 : 0.78));
    const intBoost = clamp(0.76 + (intensity || 1) * 0.22, 0.70, 1.35);
    const zoomScale = lerp(0.86, 1.15, clamp(gp * 0.85, 0, 1));
    const vol = clamp(1.12 * distAtten * clsBoost * intBoost * zoomScale, 0.14, 1.25);
    const duckAmt = clamp(vol * 0.78, 0.24, 0.72);
    if (plan.delay < 0.08) director?.pulseHeroDuck?.(duckAmt);
    else director?.scheduleHeroDuck?.(tArr, duckAmt, hasBolt ? 0.85 : 0.55);

    // Distance + zoom atmospheric air absorption cutoff (keeps midband rip audible over monsoon rain)
    const distCut = lerp(3600, 340, clamp(Math.pow(dist3D / 3000, 0.80), 0, 1));
    const bodyCut = clamp(Math.min(distCut, Math.max(1200, camFrame.airLPF * 0.95)), 240, 3800);

    // LAYER A: Ultra-Close Electrostatic Air-Tear Leader ("zzk-CRACK!" on close ground strikes < 640 m)
    if (hasBolt && dist3D < 640 && macroK < 0.65) {
      const tearK = (1 - dist3D / 640) * (1 - macroK * 0.65);
      const tLead = Math.max(now + 0.015, tArr - 0.028);
      for (let b = 0; b < 2; b++) {
        const tb = tLead + b * 0.018;
        const srcL = ac.createBufferSource(); srcL.buffer = hissBuf;
        const hpL = mkFilter('bandpass', clamp(lerp(1850, 3800, tearK) * (b === 0 ? 1.0 : 0.78), 1100, 4400), 1.4);
        const gL = mkGain(0);
        scheduleAHR(gL.gain, tb, vol * tearK * (b === 0 ? 0.85 : 1.05), 0.002, 0.008, 0.045 + b * 0.035);
        srcL.connect(hpL).connect(gL).connect(slot.panner);
        srcL.onended = () => { try { srcL.disconnect(); hpL.disconnect(); gL.disconnect(); } catch (_) {} };
        srcL.start(tb, Math.random() * 0.4, 0.12);
      }
    }

    // LAYER B: Broadband Supersonic N-Wave Shockwave Crack (dist3D < 1650 m on ground bolts!)
    if (hasBolt && dist3D < 1650 && macroK < 0.85) {
      const closeK = Math.pow(1 - dist3D / 1650, 1.15) * (1 - macroK * 0.55);
      const srcC = ac.createBufferSource(); srcC.buffer = hissBuf;
      const crackFreq = clamp(Math.min(lerp(620, 2950, closeK), Math.max(1400, camFrame.airLPF * 0.88)), 480, 3200);
      const crackBP = mkFilter('bandpass', crackFreq, 0.68);
      const crackG = mkGain(0);
      const cVol = vol * closeK * (cls === 2 ? 1.25 : 1.05);
      safeSetValue(crackG.gain, MIN_EXP, tArr);
      safeLinearRamp(crackG.gain, cVol, tArr + 0.003);
      safeExpRamp(crackG.gain, Math.max(MIN_EXP, cVol * 0.34), tArr + 0.065);
      safeExpRamp(crackG.gain, MIN_EXP, tArr + 0.44);
      srcC.connect(crackBP).connect(crackG).connect(slot.panner);
      srcC.onended = () => { try { srcC.disconnect(); crackBP.disconnect(); crackG.disconnect(); } catch (_) {} };
      srcC.start(tArr, Math.random() * 0.4, 0.50);
    }

    // LAYER C: REAL Field-Recorded Thunder Body (5 authentic recordings via Fisher-Yates anti-repeat bag; trimmed leading silence)
    const realThunderKey = (hasBolt && isClose)
      ? realThunderCloseBag.next()
      : (isMid && (hasBolt || cls >= 1))
      ? realThunderMidBag.next()
      : realThunderFarBag.next();
    const realShelf = mkFilter('lowshelf', 150, 0.7);
    realShelf.gain.value = plan.shelfDb;
    realShelf.connect(slot.panner);
    const usedRealThunder = sampleBank && realThunderKey && sampleBank.playSampleOneShot(realThunderKey, realShelf, now, {
      onEnded: () => { try { realShelf.disconnect(); } catch (_) {} },
      startAt: tArr,
      offset: THUNDER_ONSET_SEC[realThunderKey] ?? 0,
      gain: vol * 1.22,
      rate: clamp(lerp(1.06, 0.78, clamp(dist3D / 2400, 0, 1)), 0.72, 1.12),
      rateJitter: 0.06,
      lpFreq: bodyCut,
      hpFreq: 24,
      attack: (hasBolt && isClose) ? 0.012 : (hasBolt ? 0.055 : 0.18),
      release: 0.85,
      maxDur: 8.8,
    });

    if (!usedRealThunder) {
      realShelf.disconnect();
      const src = ac.createBufferSource(); src.buffer = tBuf;
      src.playbackRate.value = clamp(lerp(1.12, 0.74, clamp(dist3D / 2400, 0, 1)) + (Math.random() - 0.5) * 0.14, 0.66, 1.22);
      const lp = mkFilter('lowpass', bodyCut, 0.72);
      const bodyShelf = mkFilter('lowshelf', 145, 0.7);
      if (bodyShelf.gain) bodyShelf.gain.value = lerp(5.5, 2.5, clamp(dist3D / 2200, 0, 1));
      const g = mkGain(0);
      const atkT = (hasBolt && isClose) ? 0.018 : (hasBolt ? 0.065 : 0.24);
      scheduleAHR(g.gain, tArr, vol * 0.88, atkT, 0.22, Math.max(1.2, dur - atkT - 0.24));
      src.connect(lp).connect(bodyShelf).connect(g).connect(slot.panner);
      src.onended = () => { try { src.disconnect(); lp.disconnect(); bodyShelf.disconnect(); g.disconnect(); } catch (_) {} };
      src.start(tArr, 0, Math.min(tBuf.duration - 0.03, dur));
    }

    // LAYER D: Dual-Harmonic Seismic Sub-Bass Pressure Wave (chest-thumping 26..72 Hz drop!)
    const subDur = lerp(1.65, 2.65, clamp(dist3D / 2000, 0, 1));
    const sub1 = ac.createOscillator();
    const sub2 = ac.createOscillator();
    const subShaper = ac.createWaveShaper();
    subShaper.curve = subHarmonicCurve;
    const subLP = mkFilter('lowpass', 240, 0.7);
    const subHP = mkFilter('highpass', 20, 0.7); // removes the DC the even harmonics add
    const subG = mkGain(0);
    sub1.type = 'sine';
    sub2.type = 'triangle';
    const fStart = cls === 2 ? 74 : (hasBolt ? 60 : 48);
    const fEnd   = cls === 2 ? 24 : 26;
    safeSetValue(sub1.frequency, fStart, tArr);
    safeExpRamp(sub1.frequency, fEnd, tArr + subDur * 0.85);
    safeSetValue(sub2.frequency, fStart * 1.48, tArr);
    safeExpRamp(sub2.frequency, fEnd * 1.35, tArr + subDur * 0.72);
    const s2G = mkGain(0.32);
    scheduleAHR(subG.gain, tArr, vol * (cls === 2 ? 0.62 : 0.48), hasBolt ? 0.030 : 0.18, 0.14, subDur - 0.18);
    const s1G = mkGain(0.7);
    sub1.connect(s1G).connect(subShaper);
    sub2.connect(s2G).connect(subShaper);
    subShaper.connect(subLP).connect(subHP).connect(subG).connect(thunderRollBus);
    sub1.onended = () => { try { sub1.disconnect(); sub2.disconnect(); s1G.disconnect(); s2G.disconnect(); subShaper.disconnect(); subLP.disconnect(); subHP.disconnect(); subG.disconnect(); } catch (_) {} };
    sub1.start(tArr); sub2.start(tArr);
    sub1.stop(tArr + subDur + 0.08); sub2.stop(tArr + subDur + 0.08);

    // LAYER E: Rolling tail. Overlapping slowed low passes of the far-rumble buffers, each entering
    // later and darker, stand in for the far end of the channel and the echoes still arriving.
    // Cloud flashes may fill half the roll voices; the rest stay free for ground strikes.
    const rollVoices = isSecondary ? 4 : thunderRollEnds.length;
    let tRoll = tArr + 0.35;
    for (let k = 0; k < plan.rollCount; k++) {
      let free = -1;
      for (let i = 0; i < rollVoices; i++) if (thunderRollEnds[i] <= now) { free = i; break; }
      if (free < 0) break;
      const rBuf = thunderBufs[thunderFarBag.next() ?? 4];
      const rate = plan.rollRate * (0.92 + Math.random() * 0.16) * (k === 0 ? 1 : 0.9);
      const rDur = rBuf.duration / rate - 0.06;
      thunderRollEnds[free] = tRoll + rDur;
      const rSrc = ac.createBufferSource(); rSrc.buffer = rBuf;
      rSrc.playbackRate.value = rate;
      const rLP = mkFilter('lowpass', plan.rollCutHz * (1 - k * 0.14), 0.7);
      const rShelf = mkFilter('lowshelf', 150, 0.7);
      rShelf.gain.value = plan.shelfDb;
      const rG = mkGain(0);
      scheduleAHR(rG.gain, tRoll, vol * plan.rollGain * Math.pow(0.78, k), 0.45, 0.5, Math.max(1.5, rDur - 1.0));
      rSrc.connect(rLP).connect(rShelf).connect(rG).connect(thunderRollBus);
      rSrc.onended = () => { try { rSrc.disconnect(); rLP.disconnect(); rShelf.disconnect(); rG.disconnect(); } catch (_) {} };
      rSrc.start(tRoll);
      tRoll += 1.6 + Math.random() * 1.9;
    }
  }

  // ==================== ANTI-BURST EVENT TIMERS & PERSISTENT TRACKERS ====================
  let nextKaiHornAt = 0, kaiArmed = false;
  let lastStationChimeAt = -10;
  let nextStationPaAt = 0;
  let nextHonkAt = 0, honkArmed = false;
  let nextSqueakAt = 0, squeakArmed = false;
  let nextBirdEntAt = 0;
  let lastHalteChimeAt = -10;
  let lastTapSeq = 0;
  const _prevDwellIds = new Set();
  const _curDwellIds = new Set();
  const _evCounters = { arrive: 0, departWarn: 0, departHorn: 0, xingBell: 0, tjTapsFired: 0, railClacks: 0, thunders: 0, stationPaIndo: 0, construction: 0 };
  const _activeEmitters = [];

  function rearmTimers(now) {
    kaiArmed = honkArmed = squeakArmed = false;
    nextKaiHornAt   = now + 4.5 + Math.random() * 4.5;
    nextStationPaAt = now + 8.0 + Math.random() * 8.0;
    nextHonkAt      = now + 2.4 + Math.random() * 3.0;
    nextSqueakAt    = now + 4.0 + Math.random() * 4.5;
    nextBirdEntAt   = now + 6.0 + Math.random() * 6.0;
    nextConstrAt    = now + 4.0 + Math.random() * 4.0;
    const tb = ctx.state?.TJ_TAP_EVENTS;
    if (tb) lastTapSeq = tb.seq || 0;
  }

  let _activeStats = {
    jets: 0, helis: 0, trains: 0, vehs: 0, ctxMicro: 0,
    xingActive: 0, depotActive: 0,
    nearestJetDist: 9999, nearestHeliDist: 9999, nearestTrainDist: 9999,
    heliVis0: 0, heliVis1: 0, heliVis2: 0,
    heliCountTotal: 0,
    events: { ..._evCounters },
  };

  function isNearTrainStop(T, distM) {
    const stops = T.c?.stops;
    if (!stops || !stops.length) return false;
    for (let i = 0; i < stops.length; i++) {
      const ds = (stops[i] - T.h) * T.dir;
      if (ds > -8 && ds < distM) return true;
    }
    return false;
  }

  // ==================== REAL-TIME ~28Hz 3D ENTITY ENGINE ====================
  function update(ctxLive, camFrame, scan, state, dt, t, now) {
    const tc = 0.055;
    _activeEmitters.length = 0;
    const { AIR_JETS, AIR_HELIS, TRAINS, RAIL_STATIONS, BIRDS, U } = ctxLive;
    const {
      celK, rightX, rightZ, fwdX, fwdZ,
      skyK, corridorK, microK, groundPresence, airLPF,
      heliZoomGate, jetZoomGate, trainZoomGate,
    } = camFrame;
    const {
      pagiK, siangK, soreK, diniHariK,
      macetK, rushK, cfdK, greenK, canyonH, rainLocal, wetK,
    } = state;

    const [lisX, lisY, lisZ] = camFrame.listenerPos;
    const inCel = U.uCel.value > 0.65;
    const celMute = inCel ? 0 : (1 - celK * 0.35);
    const celSoftTrain = 1 - celK * 0.25;
    const isNight = diniHariK > 0.4 || state.nightK > 0.55;
    const dryOk = (rainLocal || 0) < 0.35;
    const humidK = clamp(0.42 + (wetK || 0) * 0.48 + (rainLocal || 0) * 0.25, 0.35, 1.0);

    const recordEmitter = (em) => {
      if (_activeEmitters.length < 18) _activeEmitters.push(em);
    };

    // 0) Keep active 3D thunder panners smoothly camera-tracked during travel delay & tail
    for (let i = 0; i < thunderSlots.length; i++) {
      const ts = thunderSlots[i];
      if (!ts.active) continue;
      if (now >= ts.endAt) { ts.active = false; continue; }
      const prT = frustum.projectEntity(ts.fx, ts.fy, ts.fz, camFrame, 120, 2.5);
      setPannerCoords(ts.panner, prT.hrtfX, clamp(prT.hrtfY + 2.5, -2, 9), prT.hrtfZ, now, 0.08);
    }

    // ----- 1) 2 COMMERCIAL AIRLINERS (CAMERA-RAY DOPPLER + 5 AIRLINE TIMBRES + ZOOM GATE) -----
    const jetCands = [];
    let nearestJetDist = 9999;
    if (!inCel && jetZoomGate > 0.02 && AIR_JETS && AIR_JETS.length) {
      for (let i = 0; i < AIR_JETS.length; i++) {
        const j = AIR_JETS[i];
        const jVis = j ? clamp(j.visFade ?? j.fade ?? 1, 0, 1) : 0;
        if (!j || jVis < 0.03) continue;
        const spdJ = j.v || 52;
        const tr = dopplerStep(trackOf(jetTracks, i), now, j.x, j.y, j.z, Math.cos(j.ang) * spdJ, 0, Math.sin(j.ang) * spdJ, lisX, lisY, lisZ);
        // Heard where it was when the sound left it: a jet that has just left the frame still sounds from there.
        const pr = frustum.projectEntity(tr.rx, tr.ry, tr.rz, camFrame, 42, 1.15, {});
        if (pr.rayDist < nearestJetDist) nearestJetDist = pr.rayDist;
        const prox = computeAttenuation(pr.dist3D, 'elevated_aviation', 360, 2600);
        if (prox > 0.01) {
          jetCands.push({ idx: i, j, jVis, pr, score: pr.hear * prox * jVis * heldBoost(jetVoices, 'jetIdx', i) });
        }
      }
      jetCands.sort((a, b) => b.score - a.score);
    }
    const jetSlots = assignStickySlotsFSM(jetVoices, jetCands.slice(0, 2), c => c.idx, 'jetIdx', now);
    let activeJets = 0;

    for (let vi = 0; vi < jetVoices.length; vi++) {
      const v = jetVoices[vi];
      const item = jetSlots[vi];
      if (!item) {
        safeSetTarget(v.outG.gain, 0, now, 0.06);
        v.jetDeck?.setGain(0, now, 0.06);
        continue;
      }
      activeJets++;
      const { j, jVis, pr } = item;
      const prof = JET_PROFILES[(j.liv || 0) % JET_PROFILES.length];
      const spd = j.v || 52;
      const vx = Math.cos(j.ang) * spd, vz = Math.sin(j.ang) * spd;
      const doppler = jetTracks[item.idx].ratio;
      // Approach/recede timbre follows the same physical pitch, so it cannot flip faster than the pitch does.
      const vRad = (doppler - 1) * 343 / doppler;

      setPannerCoords(v.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, v.justAcquired ? 0 : tc);
      const prox = computeAttenuation(pr.dist3D, 'elevated_aviation', 360, 2600);
      const gain = pr.hear * prox * jVis * jetZoomGate * 0.58 * celMute;
      if (gain > 0.26) director?.pulseHeroDuck(clamp(gain * 0.72, 0.18, 0.40));

      // Asymmetric Approach -> Overhead -> Recede spectral evolution
      const approachK = smoothstep(-28, 34, vRad);
      const recedeK = 1 - approachK;

      const lloydDt = clamp(0.0020 + (pr.rayDist / 900) * 0.022, 0.0020, 0.028);
      safeSetTarget(v.lloydDelay.delayTime, lloydDt, now, 0.045);
      safeSetTarget(v.lloydInv.gain, -clamp(0.28 + prox * 0.26, 0.24, 0.54), now, tc);

      const distCut = computeAirAbsorptionHz(pr.dist3D, humidK, 6200);
      const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 950, 0, 1), 0, canyonH, isNight);
      safeSetTarget(v.outG.gain, gain, now, tc);
      safeSetTarget(v.airLP.frequency, clamp(Math.min(distCut, airLPF * 1.15) * rearShade(pr), 420, 6400), now, tc);
      safeSetTarget(v.revS.gain, revAmt, now, 0.14);

      recordEmitter({
        id: `jet:${item.idx}`, type: 'jet', label: prof.name,
        worldPos: [Math.round(j.x), Math.round(j.y), Math.round(j.z)],
        velocity: [+(vx).toFixed(1), 0, +(vz).toFixed(1)],
        dist3D: Math.round(pr.dist3D),
        hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
        doppler: +doppler.toFixed(3), occlusion: 0, reverbSend: +revAmt.toFixed(2),
        gain: +gain.toFixed(3), attenuationModel: 'elevated_aviation', lifecycle: v.slotState,
      });

      const jetRealOn = v.jetDeck && v.jetDeck.isReady();
      if (v.jetDeck) {
        v.jetDeck.setRate(clamp(doppler * (0.94 + ((j.liv || 0) % 3) * 0.045), 0.72, 1.38), now, tc);
        v.jetDeck.setGain(jetRealOn ? (1.25 + recedeK * 0.45) : 0, now, tc);
      }
      const jetSynScale = (v.jetDeck && v.jetDeck.isPlaying()) ? 0.28 : 1.0;

      safeSetTarget(v.coreLP.frequency, clamp((prof.coreF + recedeK * 95) * doppler, 130, 420), now, tc);
      safeSetTarget(v.coreG.gain, (2.6 + recedeK * 1.6) * jetSynScale, now, tc);
      safeSetTarget(v.roarBP.frequency, clamp((prof.roarF + recedeK * 240) * doppler, 360, 1350), now, tc);
      safeSetTarget(v.roarPre.gain, 2.9 * jetSynScale, now, tc);

      const fFan = clamp(prof.fanF * doppler, 640, 2100);
      safeSetTarget(v.fan1.frequency, fFan, now, tc);
      safeSetTarget(v.fan2.frequency, fFan * prof.fanRatio, now, tc);
      safeSetTarget(v.fanBP.frequency, fFan, now, tc);
      safeSetTarget(v.fanBP.Q, prof.fanQ, now, 0.10);
      safeSetTarget(v.fanG.gain, (0.06 + 0.28 * approachK) * prof.fanMul * clamp(prox * 1.35, 0.08, 1.0) * lerp(0.55, 1.0, jetSynScale), now, tc);
    }

    // ----- 2) 2-VOICE MULTI-PROFILE BVI HELICOPTERS (HARD ZERO AT MACRO, SUBTLE OVERHEAD AT MICRO!) -----
    const heliCands = [];
    let nearestHeliDist = 9999;
    const heliVis = [0, 0, 0];
    if (!inCel && heliZoomGate > 0.005 && AIR_HELIS && AIR_HELIS.length) {
      for (let i = 0; i < AIR_HELIS.length; i++) {
        const h = AIR_HELIS[i];
        if (!h) continue;
        const a = t * h.w + h.ph;
        const hx = h.x ?? (h.cx + Math.cos(a) * h.rx);
        const hz = h.z ?? (h.cz + Math.sin(a) * h.rz);
        const hy = h.yCur ?? h.y;
        const trH = dopplerStep(trackOf(heliTracks, i), now, hx, hy, hz,
          -Math.sin(a) * h.rx * h.w, 0, Math.cos(a) * h.rz * h.w, lisX, lisY, lisZ);
        const pr = frustum.projectEntity(trH.rx, trH.ry, trH.rz, camFrame, 22, 1.05, {});
        if (pr.rayDist < nearestHeliDist) nearestHeliDist = pr.rayDist;
        heliVis[i] = +pr.frustumVis.toFixed(3);
        // Fixed world camera-ray distance cap (680m), NEVER scaled by vh!
        if (pr.rayDist < 680) {
          heliCands.push({ idx: i, h, a, pr, score: pr.hear * heldBoost(heliVoices, 'heliIdx', i) / (1 + pr.dist3D * 0.003) });
        }
      }
      heliCands.sort((a, b) => b.score - a.score);
    }
    const heliSlots = assignStickySlotsFSM(heliVoices, heliCands.slice(0, 2), c => c.idx, 'heliIdx', now);
    let activeHelis = 0;

    for (let hi = 0; hi < 2; hi++) {
      const v = heliVoices[hi];
      const item = heliSlots[hi];
      if (!item || heliZoomGate <= 0.005) {
        safeSetTarget(v.outG.gain, 0, now, 0.055);
        safeSetTarget(v.turbG.gain, 0, now, 0.055);
        v.heliDeck?.setGain(0, now, 0.055);
        safeSetTarget(workletNode?.parameters.get(`heliActive${hi}`), 0, now, 0.05);
        continue;
      }
      activeHelis++;
      const { h, a, pr } = item;
      const profIdx = (h.heliType != null ? h.heliType : (h.liv || 0)) % HELI_PROFILES.length;
      const prof = HELI_PROFILES[profIdx];

      const doppler = heliTracks[item.idx].ratio;
      const vRad = (doppler - 1) * 343 / doppler;
      const approachK = smoothstep(-22, 24, vRad);

      const prox = computeAttenuation(pr.dist3D, 'elevated_aviation', 225, 1150);
      setPannerCoords(v.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, v.justAcquired ? 0 : tc);

      const gain = pr.hear * prox * heliZoomGate * prof.gainMul * 0.62 * celMute;
      if (gain > 0.30) director?.pulseHeroDuck(clamp(gain * 0.60, 0.16, 0.36));

      const distCut = computeAirAbsorptionHz(pr.dist3D, humidK, 4800);
      const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 650, 0, 1), 0, canyonH, isNight);
      safeSetTarget(v.outG.gain, gain, now, tc);
      safeSetTarget(v.airLP.frequency, clamp(Math.min(distCut, airLPF * 1.05) * rearShade(pr), 420, 4800), now, tc);
      safeSetTarget(v.revS.gain, revAmt, now, 0.14);

      const hxW = h.x ?? (h.cx + Math.cos(a) * h.rx);
      const hzW = h.z ?? (h.cz + Math.sin(a) * h.rz);
      recordEmitter({
        id: `heli:${item.idx}`, type: 'helicopter', label: prof.name,
        worldPos: [Math.round(hxW), Math.round(h.yCur ?? h.y), Math.round(hzW)],
        velocity: [+(-Math.sin(a) * h.rx * h.w).toFixed(1), 0, +(Math.cos(a) * h.rz * h.w).toFixed(1)],
        dist3D: Math.round(pr.dist3D),
        hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
        doppler: +doppler.toFixed(3), occlusion: 0, reverbSend: +revAmt.toFixed(2),
        gain: +gain.toFixed(3), attenuationModel: 'elevated_aviation', lifecycle: v.slotState,
      });

      const bpf = clamp(prof.baseBpf * doppler, 6.2, 22);
      safeSetTarget(workletNode?.parameters.get(`heliFreq${hi}`), bpf, now, tc);
      safeSetTarget(workletNode?.parameters.get(`heliActive${hi}`), pr.hear * heliZoomGate, now, 0.055);
      safeSetValue(workletNode?.parameters.get(`heliProfile${hi}`), profIdx, now);
      safeSetTarget(workletNode?.parameters.get(`heliApp${hi}`), approachK, now, 0.08);
      if (v.fbLfo) safeSetTarget(v.fbLfo.frequency, bpf, now, tc);

      if (v.heliDeck) {
        v.heliDeck.setKeys(profIdx === 2 ? HELI_HEAVY_KEYS : HELI_LIGHT_KEYS, now);
        v.heliDeck.setRate(clamp(doppler * (profIdx === 2 ? 0.96 : 1.04), 0.72, 1.35), now, tc);
        v.heliDeck.setGain(v.heliDeck.isReady() ? (1.35 * (0.80 + 0.35 * approachK)) : 0, now, tc);
      }
      const heliSynScale = (v.heliDeck && v.heliDeck.isPlaying()) ? 0.42 : 1.0;
      safeSetTarget(v.bviGain.gain, 1.30 * heliSynScale, now, tc);

      const fTurb = clamp(prof.turbF * doppler, 1050, 2600);
      safeSetTarget(v.turbOsc.frequency, fTurb, now, tc);
      safeSetTarget(v.turbBP.frequency, fTurb, now, tc);
      safeSetTarget(v.turbG.gain, 0.072 * clamp(prox * 1.2, 0.08, 1.0) * pr.hear * (0.65 + 0.45 * approachK) * lerp(0.55, 1.0, heliSynScale), now, tc);
    }

    // ----- 3) 4-VOICE TRAINS (5-SERVICE REALISM: KRL / MRT / LRT JABODEBEK / ARS / KAI DIESEL + LIVE STATION & JPL) -----
    const trCands = [];
    let nearestTrainDist = 9999;

    if (trainZoomGate > 0.005 && TRAINS && TRAINS.length) {
      for (let i = 0; i < TRAINS.length; i++) {
        const T = TRAINS[i];
        // A derailed consist is dead iron: no traction, no wheels, no horn.
        if (!T || T.idle > 0 || !T.c?.pl || T._wreck) continue;
        const proj = frustum.projectConsistClosest(T, camFrame, T.carPitch || TRAINS.PITCH || 20.5);
        const pr = proj.pr;
        if (pr.rayDist < nearestTrainDist) nearestTrainDist = pr.rayDist;
        if (pr.rayDist < 740) {
          const focalBoost = pr.rayDist < 95 ? 2.2 : 1.0;
          trCands.push({ T, ...proj, score: proj.score * focalBoost * heldBoost(trainVoices, 'trainId', T.id) });
        }
      }
      trCands.sort((a, b) => b.score - a.score);
    }

    const trReleaseDur = camFrame.teleported ? 0.04 : 0.14;
    const trSlots = assignStickySlotsFSM(trainVoices, trCands.slice(0, trainVoices.length), c => c.T.id, 'trainId', now, trReleaseDur);
    let activeTrains = 0;
    let anyKaiEligible = false;

    for (let vi = 0; vi < trainVoices.length; vi++) {
      const v = trainVoices[vi];
      const item = trSlots[vi];
      if (!item || trainZoomGate <= 0.005) {
        safeSetTarget(v.outG.gain, 0, now, 0.06);
        v.railDeck?.setGain(0, now, 0.06);
        if (vi < 2) safeSetTarget(workletNode?.parameters.get(`trainSpd${vi}`), 0, now, 0.06);
        continue;
      }
      activeTrains++;
      const { T, pr, wx, wy, wz, dirX, dirZ, curvature } = item;
      const spd = Math.max(0, T.v || 0);
      const spdN = clamp(spd / 16.5, 0, 1.25);
      const dwell = Math.max(0, T.dwell || 0);
      const doorOpen = clamp(T.doorOpen || 0, 0, 1);
      const isKAI = !!T.isKAI;
      const isMRT = !!T.isMRT;
      const isLRT = !!T.isLRT;
      const isARS = !!T.isARS;
      const svc = T.service || (isLRT ? 'lrt' : isMRT ? 'mrt' : isARS ? 'ars' : isKAI ? 'kai' : 'krl');
      const isElev = !!(T.c.isElev || isLRT || (wy > 4.5));
      const isCwrWelded = isMRT || isLRT;
      const moving = spd > 0.30;

      // Persistent per-train FSM state keyed strictly by T.id (NEVER recycled with slot!)
      let st = trainStateMap.get(T.id);
      if (!st) {
        st = {
          prevDwell: dwell,
          prevV: spd,
          prevDoorOpen: doorOpen,
          departWarnFired: dwell > 0 && dwell <= 2.4,
          departHornFired: dwell > 0 && dwell <= 0.85,
          approachBrakeFired: false,
          paFiredForStop: false,
          prevH: null, prevDir: T.dir, footS: null, jointHits: 0,
          axles: axleOffsets(
            T.nCars || 8, T.carPitch || 20.5, isLRT ? 6.0 : 6.8,
            T.carLayout && T.carLayout.length >= (T.nCars || 8) ? T.carLayout.map(c => c.sOff) : null
          ),
        };
        trainStateMap.set(T.id, st);
      }

      const trainAcc = (spd - st.prevV) / Math.max(0.015, dt || 0.036);
      const occProfile = isElev ? 'elevated_open' : 'rail_track';
      const occ = frustum.sampleBuildingOcclusion(wx, wy, wz, camFrame, occProfile);
      setPannerCoords(v.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, v.justAcquired ? 0 : tc);

      const doppler = dopplerStep(st.pitch || (st.pitch = dopplerTrack()), now, wx, wy, wz, dirX * spd, 0, dirZ * spd, lisX, lisY, lisZ).ratio;
      const vRad = (doppler - 1) * 343 / doppler;

      // Cylindrical line-corridor attenuation with capped virtual-ear elevation delta so mid-zoom (0.6x..1.5x) never mutes an overhead train!
      const dyTr = Math.min(Math.abs(wy - camFrame.earY), 260) * 0.65;
      const trDist = Math.hypot(pr.rayDist, dyTr);
      const prox = computeAttenuation(trDist, 'line_corridor', 165, 760);
      // MRT underground portal damping (north of Senayan ramp) vs open viaduct
      const portalMuffle = (isMRT && wy < 4.2) ? smoothstep(1.2, 4.2, wy) : 1.0;
      const distCut = computeAirAbsorptionHz(trDist, humidK, 10800);
      const airCut = clamp(Math.min(distCut, Math.max(1800, airLPF * 1.15)) * (1 - occ * 0.42) * lerp(0.32, 1.0, portalMuffle), 420, 11200);

      // Keep baseVol focused on spatial presence so rollingLevel(spdN) alone controls speed loudness without double-attenuating slow trains.
      const baseVol = clamp(
        pr.hear * prox * trainZoomGate
        * (moving ? (0.68 + 0.34 * spdN) : 0.44)
        * lerp(0.42, 1.0, portalMuffle) * celSoftTrain,
        0, 0.96
      );
      if (moving && baseVol > 0.24) director?.pulseHeroDuck(clamp((baseVol - 0.18) * 0.78, 0.16, 0.46));

      const spaceBoost = (dwell > 0 || (isMRT && wy < 4.2)) ? 0.55 : isElev ? 0.15 : 0;
      const revAmt = frustum.computeReverbSend(clamp(trDist / 360, 0, 1), occ, canyonH, isNight, spaceBoost);
      safeSetTarget(v.outG.gain, baseVol, now, tc);
      safeSetTarget(v.airLP.frequency, airCut, now, tc);
      safeSetTarget(v.revS.gain, revAmt, now, 0.14);

      recordEmitter({
        id: `train:${T.id}`, type: `train_${svc}`, label: `${svc.toUpperCase()} #${T.id}${T.stopInfo ? ' @' + T.stopInfo.name : ''}`,
        worldPos: [Math.round(wx), Math.round(wy), Math.round(wz)],
        velocity: [+(dirX * spd).toFixed(1), 0, +(dirZ * spd).toFixed(1)],
        dist3D: Math.round(trDist),
        hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
        doppler: +doppler.toFixed(3), occlusion: +occ.toFixed(2), reverbSend: +revAmt.toFixed(2),
        gain: +baseVol.toFixed(3), attenuationModel: 'line_corridor', jointHits: st.jointHits,
        lifecycle: dwell > 0 ? `DWELL(${dwell.toFixed(1)}s)` : trainAcc > 0.35 ? 'ACCEL' : trainAcc < -0.35 ? 'BRAKE' : 'CRUISE',
      });

      // 5-service trackside rolling selection & spectral shaping
      const smoothScale = isLRT ? 0.78 : isMRT ? 0.82 : isARS ? 0.88 : 1.0;
      if (v.railDeck) {
        const wantKeys = (isMRT || isLRT)
          ? MRT_RAIL_KEYS
          : isKAI
          ? (moving ? KAI_MOVE_KEYS : KAI_IDLE_KEYS)
          : (isElev ? KRL_ELEV_KEYS : KRL_RAIL_KEYS);
        v.railDeck.setKeys(wantKeys, now);
        // Speed sets how loud and bright the roll is, not its pitch: the recording only bends
        // a little with speed, plus the Doppler shift.
        const railRate = moving
          ? clamp((0.94 + spdN * 0.12 + (isLRT ? 0.04 : 0)) * doppler, 0.84, 1.24)
          : 0.94;
        v.railDeck.setRate(railRate, now, tc);
        const realRailGain = moving
          ? (rollingLevel(spdN) * smoothScale)
          : (isKAI ? 0.54 : 0);
        // Always pass target gain so SampleDeck demand-loads wantKeys immediately and wakes on decode.
        v.railDeck.setGain(realRailGain, now, tc);
        const deckLpBase = isLRT ? 6200 : isElev ? 6800 : 8200;
        safeSetTarget(v.railDeckLP.frequency, clamp(deckLpBase * (0.68 + 0.42 * spdN), 1800, 10200), now, tc);
      }

      const realRailLive = !!(v.railDeck && v.railDeck.isPlaying());
      const synRollScale = realRailLive ? 0.30 : 0.90;
      const synHissScale = realRailLive ? 0.22 : 0.60;

      // LRT Jabodebek hollow concrete U-girder resonance (105..190 Hz) vs steel viaduct vs ballast ground
      const rollCenter = isLRT ? (108 + spdN * 140) : (isElev ? 135 : 195) + spdN * 220;
      safeSetTarget(v.rollBP.frequency, rollCenter, now, tc);
      safeSetTarget(v.rollG.gain, moving ? ((2.2 + 2.6 * spdN) * smoothScale * synRollScale) : 0.05, now, tc);
      safeSetTarget(v.railHissBP.frequency, (isLRT ? 1850 : 1550) + spdN * 1150, now, tc);
      // LRT uses 750V DC third-rail (no overhead pantograph wire hiss!)
      const hissMul = isLRT ? 0.52 : smoothScale;
      safeSetTarget(v.railHissG.gain, moving ? ((1.0 + 1.5 * spdN) * hissMul * synHissScale) : 0.01, now, tc);
      const viaductRes = isLRT ? 2.45 : isElev ? 1.85 : 0;
      safeSetTarget(v.viaductG.gain, (moving && viaductRes > 0) ? (viaductRes * spdN * smoothScale) : 0, now, tc);

      // Curvature + speed-coupled flange squeal (sharper on tight steel curves & LRT/KRL bends)
      const squealThresh = isLRT ? 0.16 : isMRT ? 0.26 : 0.18;
      const squealK = (moving && spd > 2.8 && curvature > squealThresh)
        ? clamp((curvature - squealThresh) * 1.55, 0, 1) * clamp(spdN, 0.22, 1.05) * (isMRT ? 0.45 : isLRT ? 0.75 : 1.0)
        : 0;
      safeSetTarget(v.squealBP.frequency, clamp(((isLRT ? 3150 : 2800) + curvature * 720) * doppler, 2200, 4200), now, 0.08);
      safeSetTarget(v.squealG.gain, squealK * 0.46, now, 0.08);

      // Dwelling rooftop AC / blower hum (clearly audible when stopped at station platforms)
      safeSetTarget(v.idleG.gain, (!moving && !isKAI) ? 0.92 : (moving ? 0.14 : 0.18), now, 0.10);

      // Traction motor / diesel prime mover modulated by REAL simulation acceleration (`trainAcc`)!
      const accLoad = clamp(1.0 + clamp(trainAcc * 0.45, -0.35, 0.65), 0.65, 1.65);
      if (isKAI) {
        safeSetTarget(v.invG.gain, 0, now, tc);
        if (vi < 2) safeSetTarget(workletNode?.parameters.get(`trainSpd${vi}`), 0, now, 0.07);
        const notchBoost = clamp(Math.max(0, trainAcc) * 0.40, 0, 0.55);
        safeSetTarget(v.dslOsc.frequency, (42 + spdN * 36 + notchBoost * 16) * doppler, now, tc);
        safeSetTarget(v.dslSub.frequency, (30 + spdN * 22 + notchBoost * 10) * doppler, now, tc);
        safeSetTarget(v.dslG.gain, moving ? ((0.48 + 0.38 * spdN) * accLoad) : 0.44, now, tc);

        if (vi === 0 && moving && pr.hear * prox > 0.16) {
          anyKaiEligible = true;
          if (!kaiArmed) {
            kaiArmed = true;
            nextKaiHornAt = Math.max(nextKaiHornAt, now + 3.0 + Math.random() * 4.0);
          } else if (now >= nextKaiHornAt) {
            const hVol = clamp(pr.hear * prox * trainZoomGate * (diniHariK > 0.4 ? 0.28 : 0.22), 0.05, 0.28);
            triggerTrainDepartHorn(pr, now, hVol, false, true, airCut, canyonH, isNight);
            nextKaiHornAt = now + (diniHariK > 0.4 ? 18 : 26) + Math.random() * 18;
          }
        }
      } else {
        safeSetTarget(v.dslG.gain, 0, now, tc);
        const invEnv = moving ? (smoothstep(0.15, 1.2, spd) * (1 - smoothstep(14.5, 22, spd) * 0.34) * accLoad) : 0;
        const modernElectric = isMRT || isLRT || isARS;
        if (vi < 2 && vvvfSplit) {
          safeSetTarget(workletNode?.parameters.get(`trainSpd${vi}`), spd, now, tc);
          safeSetTarget(workletNode?.parameters.get(`trainDop${vi}`), clamp(doppler, 0.72, 1.32), now, tc);
          safeSetValue(workletNode?.parameters.get(`trainMode${vi}`), modernElectric ? 1 : 0, now);
          const fBase = isLRT ? (960 + spdN * 1080) : isMRT ? (820 + spdN * 980) : isARS ? (640 + spdN * 920) : (380 + spdN * 820);
          safeSetTarget(v.invBP.frequency, clamp(fBase * doppler, 260, 3100), now, tc);
          safeSetTarget(v.invG.gain, invEnv * (isLRT ? 0.52 : isMRT ? 0.56 : isARS ? 0.60 : 0.72), now, tc);
        } else if (v.invOsc1) {
          const fInv = (modernElectric ? (440 + spdN * 560) : (195 + spdN * 420)) * doppler;
          safeSetTarget(v.invOsc1.frequency, fInv, now, tc);
          safeSetTarget(v.invOsc2.frequency, fInv * (isLRT ? 1.33 : 1.5), now, tc);
          safeSetTarget(v.invBP.frequency, clamp(fInv * 1.25, 220, 2100), now, tc);
          safeSetTarget(v.invG.gain, invEnv * 0.44, now, tc);
        }
      }

      // ---- PER-TRAIN STATION & DOOR LIFECYCLE FSM (BOUND TO LIVE T.dwell + T.doorOpen + T.stopInfo!) ----
      const evBaseVol = clamp(pr.hear * prox * trainZoomGate * celSoftTrain, 0.04, 1.15);
      // A horn, a brake or a door chime carries as far as the train itself does.
      const heard = pr.hear * prox > 0.16;

      // 1) APPROACH braking squeal when decelerating hard into a station stop
      if (dwell <= 0 && spd > 1.2 && trainAcc < -0.45 && !st.approachBrakeFired && heard && isNearTrainStop(T, 90)) {
        st.approachBrakeFired = true;
        triggerTrainBrakeSqueal(pr, now, clamp(evBaseVol * 0.24, 0.03, 0.24), isMRT || isLRT, canyonH, isNight);
      }

      // 2) ARRIVE at station (dwell just started)
      if (st.prevDwell <= 0 && dwell > 0) {
        st.departWarnFired = false;
        st.departHornFired = false;
        st.approachBrakeFired = false;
        st.paFiredForStop = false;
        if (heard) {
          triggerStationArrival(pr, now, clamp(evBaseVol * 0.32, 0.04, 0.30), isMRT || isLRT, isKAI, pr.dist3D < 240, canyonH, isNight);
        }
      }

      // 2b) DOOR OPEN on a KAI long-distance train -> its boarding announcement
      if (dwell > 4.5 && st.prevDoorOpen < 0.15 && doorOpen >= 0.15 && !st.paFiredForStop && heard && pr.dist3D < 220 && diniHariK < 0.55) {
        st.paFiredForStop = true;
        if (isKAI && triggerIndonesianStationPa(pr, now, clamp(evBaseVol * 0.18, 0.03, 0.14), canyonH, isNight)) {
          _evCounters.stationPaIndo++;
        }
      }

      // 3) DOOR CLOSING / DEPART_WARN (bound directly to live doorOpen closing OR dwell <= 2.4s)
      const doorClosing = (st.prevDoorOpen > 0.90 && doorOpen <= 0.90 && dwell < (T.dwellTotal || 14) * 0.5);
      if (dwell > 0 && (doorClosing || dwell <= 2.4) && !st.departWarnFired && heard) {
        st.departWarnFired = true;
        triggerTrainDoorWarn(pr, now, clamp(evBaseVol * 0.32, 0.04, 0.28), isMRT || isLRT, isKAI, canyonH, isNight);
      }

      // 4) DEPART_HORN (~0.85s before rolling out): KRL commuter horn / KAI Semboyan 35 / MRT-LRT departure horn
      if (dwell > 0 && dwell <= 0.85 && !st.departHornFired && heard) {
        st.departHornFired = true;
        triggerTrainDepartHorn(pr, now, clamp(evBaseVol * 0.30, 0.05, 0.30), isMRT || isLRT, isKAI, airCut, canyonH, isNight);
      }

      // 5) ACCEL pull-away reset
      if (st.prevDwell > 0 && dwell <= 0) {
        st.departWarnFired = false;
        st.departHornFired = false;
        st.approachBrakeFired = false;
        st.paFiredForStop = false;
      }

      st.prevDwell = dwell;
      st.prevV = spd;
      st.prevDoorOpen = doorOpen;

      // Wheel-on-rail rhythm from this train's own axles: each wheel that rolls over a joint next
      // to the listener strikes once, louder the nearer that joint is (the two joints either side
      // share the level, so it does not jump as the listener moves along the track). 12.5 m bars on
      // ballast track; 25 m expansion joints, much softer, on the welded MRT/LRT viaducts. An
      // approaching or leaving train is heard through its nearest bogie.
      const hNow = T.h;
      if (moving && pr.dist3D < 280 && st.prevH !== null && st.prevDir === T.dir && !director?.isSuppressed) {
        const barLen = isCwrWelded ? 25.0 : 12.5;
        const lift = wy / camFrame.backY;
        st.footS = footOnTrack(T.c.pl, st.footS ?? item.bestS, camFrame.camX + camFrame.backX * lift, camFrame.camZ + camFrame.backZ * lift);
        const tailS = hNow - T.dir * (st.axles[st.axles.length - 1] + 1);
        const nearS = clamp(st.footS, Math.min(hNow, tailS), Math.max(hNow, tailS));
        const nHits = Math.min(8, axleJointCrossings(st.prevH, hNow, T.dir, st.axles, barLen, nearS, barLen, _axleHits));
        const impact = (isCwrWelded ? 0.3 : 0.75) * clamp(0.5 + spdN * 0.6, 0.5, 1.2);
        for (let k = 0; k < nHits; k++) {
          const axle = _axleHits[k * 3], joint = _axleHits[k * 3 + 1];
          const closeness = 1 - Math.abs(joint * barLen - nearS) / barLen;
          if (closeness < 0.1) continue;
          st.jointHits++;
          const wheel = idHash01(T.id * 131 + axle, 5), gap = idHash01(joint, 6);
          // Placed at the moment the wheel struck, a fixed 0.12 s late, so the rhythm does not ride the tick.
          const tHit = Math.max(now + 0.005, now - _axleHits[k * 3 + 2] / spd + 0.12);
          playAxleHit(v, now, tHit, impact * closeness * (0.75 + 0.5 * wheel) * (0.8 + 0.4 * gap),
            clamp((0.92 + 0.2 * wheel) * (0.95 + spdN * 0.12) * doppler, 0.8, 1.3), T.id * 131 + axle, joint, isElev);
        }
      }
      st.prevH = hNow;
      st.prevDir = T.dir;
    }
    if (!anyKaiEligible) kaiArmed = false;

    // ----- 3b) LIVE RAILWAY LEVEL CROSSING BELLS (BOUND DIRECTLY TO rail-crossings.js jpl.warn / jpl.closed!) -----
    let xingActive = 0;
    const liveJpls = ctxLive.railCrossings?.jpls || ctxLive.WORLD_ANCHORS?.railCrossings || [];
    if (liveJpls.length && corridorK > 0.36) {
      for (let i = 0; i < liveJpls.length; i++) {
        const jpl = liveJpls[i];
        if (!jpl || (!jpl.warn && !jpl.closed)) continue;
        const pr = frustum.projectEntity(jpl.x, 2.2, jpl.z, camFrame, 14, 1.05);
        if (pr.dist3D > 230) continue;
        xingActive = 1;
        const prox = computeAttenuation(pr.dist3D, 'point_spherical', 65, 240);
        const occX = frustum.sampleBuildingOcclusion(jpl.x, 2.2, jpl.z, camFrame, 'street_corridor');
        const bVol = clamp(pr.hear * prox * (1 - occX * 0.45) * corridorK * 0.24 * celSoftTrain, 0.03, 0.22);
        triggerCrossingBell(pr, now, bVol, canyonH, isNight);
        recordEmitter({
          id: `jpl:${i}`, type: 'rail_crossing', label: jpl.name || `JPL #${i}`,
          worldPos: [Math.round(jpl.x), 2, Math.round(jpl.z)],
          velocity: [0, 0, 0], dist3D: Math.round(pr.dist3D),
          hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
          doppler: 1.0, occlusion: +occX.toFixed(2),
          reverbSend: +frustum.computeReverbSend(clamp(pr.dist3D / 220, 0, 1), occX, canyonH, isNight).toFixed(2),
          gain: +bVol.toFixed(3), attenuationModel: 'point_spherical',
          lifecycle: jpl.closed ? 'CLOSED_WARN' : 'ARM_MOVING',
        });
        break;
      }
    }

    // ----- 3c) STATION PA CHIMES & DEPO LOKOMOTIF TANAH ABANG PARKED DIESEL IDLE -----
    let depotActive = 0;
    if (RAIL_STATIONS && RAIL_STATIONS.length && microK > 0.25) {
      let bestDepotPr = null;
      let bestDepotDist = 9999;
      let bestPaStn = null, bestPaPr = null, bestPaDist = 9999;

      for (let i = 0; i < RAIL_STATIONS.length; i++) {
        const stn = RAIL_STATIONS[i];
        const pr = frustum.projectEntity(stn.x, stn.y || 2.5, stn.z, camFrame, 28, 0.95);
        if (pr.frustumVis < 0.32 || pr.dist3D > 165) continue;
        if (stn.kind === 'depot') {
          if (pr.dist3D < bestDepotDist) { bestDepotDist = pr.dist3D; bestDepotPr = { ...pr }; }
        } else if (diniHariK < 0.55 && pr.dist3D < bestPaDist) {
          bestPaDist = pr.dist3D; bestPaStn = stn; bestPaPr = { ...pr };
        }
      }

      if (bestDepotPr) {
        depotActive = 1;
        setPannerCoords(depotVoice.panner, bestDepotPr.hrtfX, bestDepotPr.hrtfY, bestDepotPr.hrtfZ, now, 0.08);
        const prox = 1 / (1 + Math.pow(bestDepotDist / 55, 1.4));
        const mod = 0.88 + 0.12 * Math.sin(t * 2.1);
        const dLvl = bestDepotPr.frustumVis * prox * microK * 0.115 * mod * celSoftTrain;
        safeSetTarget(depotVoice.outG.gain, dLvl, now, 0.12);
        if (depotVoice.depotDeck) {
          depotVoice.depotDeck.setGain(depotVoice.depotDeck.isReady() ? 1.15 : 0, now, 0.12);
          safeSetTarget(depotVoice.synG.gain, depotVoice.depotDeck.isPlaying() ? 0.20 : 0.90, now, 0.12);
        }
      } else {
        safeSetTarget(depotVoice.outG.gain, 0, now, 0.10);
        depotVoice.depotDeck?.setGain(0, now, 0.10);
      }

      if (bestPaStn && bestPaPr) {
        const prox = computeAttenuation(bestPaDist, 'point_spherical', 85, 220);
        setPannerCoords(stationAmbVoice.panner, bestPaPr.hrtfX, bestPaPr.hrtfY, bestPaPr.hrtfZ, now, 0.09);
        const stnLvl = bestPaPr.frustumVis * prox * microK * (1 - diniHariK * 0.78) * (1 - (rainLocal || 0) * 0.45) * 0.145 * celSoftTrain;
        safeSetTarget(stationAmbVoice.outG.gain, stnLvl, now, 0.14);
        safeSetTarget(stationAmbVoice.lp.frequency, clamp(Math.min(computeAirAbsorptionHz(bestPaDist, humidK, 6200), airLPF), 900, 6200), now, 0.12);
        stationAmbVoice.deck?.setGain(stnLvl > 0.003 ? 1.0 : 0, now, 0.14);
        recordEmitter({
          id: `stn:${bestPaStn.name || 'hub'}`, type: 'station_platform', label: bestPaStn.name || 'Stasiun',
          worldPos: [Math.round(bestPaStn.x), Math.round(bestPaStn.y || 2.5), Math.round(bestPaStn.z)],
          velocity: [0, 0, 0], dist3D: Math.round(bestPaDist),
          hrtf: [+bestPaPr.hrtfX.toFixed(1), +bestPaPr.hrtfY.toFixed(1), +bestPaPr.hrtfZ.toFixed(1)],
          doppler: 1.0, occlusion: 0.1, reverbSend: 0.42, gain: +stnLvl.toFixed(3),
          attenuationModel: 'point_spherical', lifecycle: 'ACTIVE',
        });
        if (now >= nextStationPaAt) {
          // No train, no spoken announcement: the platform only sounds its chime.
          triggerStationPaChime(bestPaPr, now, clamp(bestPaPr.frustumVis * prox * microK * 0.11 * celSoftTrain, 0.02, 0.11), bestPaStn.kind, canyonH, isNight);
          nextStationPaAt = now + 24.0 + Math.random() * 18.0;
        }
      } else {
        safeSetTarget(stationAmbVoice.outG.gain, 0, now, 0.12);
        stationAmbVoice.deck?.setGain(0, now, 0.12);
      }
    } else {
      safeSetTarget(depotVoice.outG.gain, 0, now, 0.10);
      depotVoice.depotDeck?.setGain(0, now, 0.10);
      safeSetTarget(stationAmbVoice.outG.gain, 0, now, 0.12);
      stationAmbVoice.deck?.setGain(0, now, 0.12);
    }

    // ----- 4) SPATIAL-HASHED OSM CONTEXTUAL MICRO-EMITTERS (CONSTRUCTION / ROOFTOP HVAC / INTIMATE FOUNTAIN) -----
    let activeCtxMicro = 0;
    if (!inCel && gis && (corridorK > 0.35 || microK > 0.25)) {
      const nearStat = gis.queryStaticEmitters(camFrame.camX, camFrame.camZ, 180, _staticCandBuf);
      let bestCont = null;
      let bestContScore = 0;
      for (let i = 0; i < nearStat.length; i++) {
        const em = nearStat[i];
        // Daytime OSM construction machinery pulse
        if (em.type === 'construction' && dryOk && (pagiK + siangK + soreK) > 0.40 && now >= nextConstrAt) {
          const pr = frustum.projectEntity(em.x, em.y, em.z, camFrame, 16, 0.95);
          if (pr.frustumVis > 0.32 && pr.dist3D < 165) {
            const att = computeAttenuation(pr.dist3D, 'point_spherical', 52, 175);
            triggerConstructionPulse(pr, now, clamp(pr.frustumVis * att * corridorK * 0.14 * celMute, 0.02, 0.12), canyonH, isNight);
            _evCounters.construction++;
            nextConstrAt = now + 7.5 + Math.random() * 9.5;
          }
          continue;
        }
        // Continuous intimate micro-emitters (rooftop HVAC, or strictly ultra-close <34m micro-only fountain)
        if (em.type === 'hvac' && microK > 0.28) {
          const pr = frustum.projectEntity(em.x, em.y, em.z, camFrame, 14, 0.90, {});
          if (pr.frustumVis > 0.30 && pr.dist3D < 95) {
            const sc = pr.frustumVis * computeAttenuation(pr.dist3D, 'micro_intimate', 32, 95) * microK;
            if (sc > bestContScore) { bestContScore = sc; bestCont = { em, pr, freq: 240, q: 1.8, maxG: 0.028 }; }
          }
        } else if ((em.type === 'fountain' || em.type === 'river_edge') && microK > 0.55 && dryOk) {
          // Ultra-restrained intimate water edge ONLY when zoomed right down onto the fountain/bank (< 34 m)!
          const pr = frustum.projectEntity(em.x, em.y, em.z, camFrame, 6, 0.75, {});
          if (pr.frustumVis > 0.50 && pr.dist3D < 34) {
            const sc = pr.frustumVis * computeAttenuation(pr.dist3D, 'micro_intimate', 14, 34) * microK;
            if (sc > bestContScore) { bestContScore = sc; bestCont = { em, pr, freq: 1450, q: 0.9, maxG: 0.016 }; }
          }
        }
      }
      if (bestCont && bestContScore > 0.05) {
        activeCtxMicro = 1;
        const { em, pr, freq, q, maxG } = bestCont;
        const snap = ctxMicroVoice.activeId !== em.id;
        ctxMicroVoice.activeId = em.id;
        setPannerCoords(ctxMicroVoice.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, snap ? 0 : 0.09);
        safeSetTarget(ctxMicroVoice.bp.frequency, freq, now, 0.12);
        safeSetTarget(ctxMicroVoice.bp.Q, q, now, 0.12);
        const gVal = clamp(bestContScore * maxG * celMute, 0, maxG);
        safeSetTarget(ctxMicroVoice.outG.gain, gVal, now, 0.14);
        recordEmitter({
          id: em.id, type: em.type, label: em.name,
          worldPos: [Math.round(em.x), Math.round(em.y), Math.round(em.z)],
          velocity: [0, 0, 0], dist3D: Math.round(pr.dist3D),
          hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
          doppler: 1.0, occlusion: 0, reverbSend: 0.18, gain: +gVal.toFixed(3),
          attenuationModel: 'micro_intimate', lifecycle: 'ACTIVE',
        });
      } else {
        safeSetTarget(ctxMicroVoice.outG.gain, 0, now, 0.12);
      }
    } else {
      safeSetTarget(ctxMicroVoice.outG.gain, 0, now, 0.12);
    }

    // ----- 5) 4-VOICE REALISTIC URBAN VEHICLES (ALL JAKARTA VEHICLE CLASSES + REAL ACCEL/BRAKE + WET SPRAY) -----
    const topVehs = scan.topVehs || [];
    const vehZoomEnv = clamp(0.06 * skyK * (1 - corridorK * 0.5) + 0.96 * groundPresence, 0, 1.32) * celMute;
    const vehSlots = assignStickySlotsFSM(vehVoices, (!inCel && vehZoomEnv > 0.05) ? topVehs : [], c => c.ref, 'vehRef', now, 0.14);
    let activeVehs = 0;

    for (let vi = 0; vi < vehVoices.length; vi++) {
      const v = vehVoices[vi];
      const item = vehSlots[vi];
      if (!item) {
        safeSetTarget(v.outG.gain, 0, now, 0.06);
        safeSetTarget(workletNode?.parameters.get(`vehRpm${vi}`), 0, now, 0.055);
        safeSetTarget(workletNode?.parameters.get(`vehSpd${vi}`), 0, now, 0.055);
        continue;
      }
      activeVehs++;
      const { x, z, vx, vz, spd, acc, type, braking, pr } = item;
      item.ref._aVoiceT = now;
      let vTrack = vehTracks.get(item.ref);
      if (!vTrack) vehTracks.set(item.ref, vTrack = dopplerTrack());
      const doppler = dopplerStep(vTrack, now, x, 1.0, z, vx, 0, vz, lisX, lisY, lisZ).ratio;
      const vRad = (doppler - 1) * 343 / doppler;

      const typeCode = VEH_TYPE_CODE[type] ?? 0;
      const isContainerOrTruck = type === 'truck' || type === 'container';
      const tone = vehicleTone(type, item.uid);
      const rpm = computeVehicleRpm(type, spd, acc);
      const load = clamp(Math.max(0, acc) * 0.55 + (spd > 8 ? 0.24 : (spd < 0.45 ? 0.16 : 0.09)), 0.05, 1.0);
      const occ = frustum.sampleBuildingOcclusion(x, 1.4, z, camFrame, 'street_corridor');

      setPannerCoords(v.panner, pr.hrtfX, pr.hrtfY, pr.hrtfZ, now, v.justAcquired ? 0 : 0.05);
      const prox = computeAttenuation(pr.dist3D, 'point_spherical', isContainerOrTruck ? 58 : 46, 260);
      const distCut = computeAirAbsorptionHz(pr.dist3D, humidK, 7600);
      const airCut = clamp(Math.min(distCut, airLPF) * (1 - occ * 0.50), 420, 7800);
      const revAmt = frustum.computeReverbSend(clamp(pr.dist3D / 200, 0, 1), occ, canyonH, isNight);
      safeSetTarget(v.airLP.frequency, airCut, now, tc);
      safeSetTarget(v.revS.gain, revAmt, now, 0.14);

      if (workletNode) {
        safeSetValue(workletNode.parameters.get(`vehType${vi}`), typeCode, now);
        safeSetValue(workletNode.parameters.get(`vehTone${vi}`), tone, now);
        safeSetTarget(workletNode.parameters.get(`vehRpm${vi}`), rpm, now, 0.045);
        safeSetTarget(workletNode.parameters.get(`vehSpd${vi}`), spd, now, 0.045);
        safeSetTarget(workletNode.parameters.get(`vehLoad${vi}`), load, now, 0.055);
        safeSetTarget(workletNode.parameters.get(`vehDop${vi}`), clamp(doppler, 0.72, 1.32), now, 0.045);
      } else if (v.fbOsc) {
        safeSetTarget(v.fbOsc.frequency, (40 + rpm * 95) * (1 + tone * 0.16) * doppler, now, 0.05);
      }

      // Per-class engine cutoff & weight (heavy container/truck deeper than bus; bajaj choppy; moto crisp; wet asphalt adds upper sheen)
      const wetLift = (wetK || 0) * clamp(spd / 12, 0, 1) * 480;
      const engCut = typeCode === 1 ? (1520 + load * 920 + wetLift)
        : typeCode === 2 ? (1180 + load * 560)
        : isContainerOrTruck ? (680 + load * 620 + wetLift * 0.5)
        : typeCode === 3 ? (880 + load * 750 + wetLift * 0.6)
        : (1350 + load * 850 + wetLift);
      const classGain = isContainerOrTruck ? 0.62 : typeCode === 3 ? 0.54 : typeCode === 2 ? 0.46 : typeCode === 1 ? 0.42 : 0.38;
      const nightSoloBoost = (diniHariK > 0.45 && spd > 6.0) ? 1.32 : 1.0;
      const outGainVal = pr.hear * prox * vehZoomEnv * 0.38 * nightSoloBoost;

      safeSetTarget(v.engLP.frequency, clamp(engCut * (1 + tone * 0.14), 320, 3400), now, 0.05);
      safeSetTarget(v.engG.gain, classGain, now, 0.05);
      safeSetTarget(v.outG.gain, outGainVal, now, 0.055);

      recordEmitter({
        id: `veh:${item.id}`, type: `veh_${type}`, label: `${type} (${spd.toFixed(1)}m/s)`,
        worldPos: [Math.round(x), 1, Math.round(z)],
        velocity: [+vx.toFixed(1), 0, +vz.toFixed(1)],
        dist3D: Math.round(pr.dist3D),
        hrtf: [+pr.hrtfX.toFixed(1), +pr.hrtfY.toFixed(1), +pr.hrtfZ.toFixed(1)],
        doppler: +doppler.toFixed(3), occlusion: +occ.toFixed(2), reverbSend: +revAmt.toFixed(2),
        gain: +outGainVal.toFixed(3), attenuationModel: 'point_spherical',
        lifecycle: braking ? 'BRAKING' : acc > 0.8 ? 'ACCEL' : spd < 0.5 ? 'IDLE' : 'ROLLING',
      });

      if (typeCode === 3 && braking && pr.dist3D < 120 && corridorK > 0.25 && now - v.lastBrakeAt > 5.5) {
        v.lastBrakeAt = now;
        triggerBusAirBrake(pr, now, clamp(pr.hear * prox * 0.28 * vehZoomEnv, 0.04, 0.24), false, canyonH, isNight);
      }
    }

    // ----- 6) TRANSJAKARTA HALTE ARRIVAL (STABLE v.uid) + JAKLINGKO TURNSTILE BEEPS -----
    const busDwells = ctxLive.state?.BUS_DWELLS;
    _curDwellIds.clear();
    if (!inCel && busDwells && busDwells.length && corridorK > 0.28) {
      for (let i = 0; i < busDwells.length; i++) {
        const bd = busDwells[i];
        _curDwellIds.add(bd.id);
        if (!_prevDwellIds.has(bd.id) && now - lastHalteChimeAt > 5.2) {
          const pr = frustum.projectEntity(bd.x, (bd.y || 0) + 1.8, bd.z, camFrame, 12, 0.95);
          if (pr.dist3D < 180) {
            lastHalteChimeAt = now;
            const prox = 1 / (1 + Math.pow(pr.dist3D / 65, 1.4));
            triggerBusAirBrake(pr, now, clamp(pr.hear * prox * 0.28 * groundPresence * celMute, 0.04, 0.25), pr.dist3D < 115, canyonH, isNight);
          }
        }
      }
    }
    _prevDwellIds.clear();
    for (const id of _curDwellIds) _prevDwellIds.add(id);

    // Poll zero-alloc JakLingko NFC turnstile tap ring buffer (only in micro-zoom near active halte!)
    const tapBuf = ctxLive.state?.TJ_TAP_EVENTS;
    if (tapBuf && tapBuf.seq > lastTapSeq) {
      const startSeq = Math.max(lastTapSeq + 1, tapBuf.seq - 15);
      if (!inCel && microK > 0.24) {
        for (let sq = startSeq; sq <= tapBuf.seq; sq++) {
          const ev = tapBuf.ring[sq & 15];
          if (!ev || ev.seq !== sq) continue;
          const pr = frustum.projectEntity(ev.x, (ev.y || 1.2), ev.z, camFrame, 4, 0.90);
          if (pr.frustumVis > 0.42 && pr.dist3D < 95) {
            const prox = 1 / (1 + Math.pow(pr.dist3D / 36, 1.4));
            triggerTurnstileTap(pr, now, clamp(pr.frustumVis * prox * microK * 0.052 * celMute, 0.012, 0.052), canyonH, isNight);
            break; // max 1 tap beep per tick
          }
        }
      }
      lastTapSeq = tapBuf.seq;
    }

    // ----- 7) CONTEXT-AWARE JAKARTA KLAKSONS & BRAKE SQUEAKS (HEARD BY DISTANCE, OWN HORN PER VEHICLE) -----
    const evPres = clamp(groundPresence, 0, 1.20) * celMute;
    const evContextOk = !inCel && evPres > 0.22 && cfdK < 0.35 && greenK < 0.62;

    const honkCand = scan.honkCand || scan.ngetemCand;
    const honkEligible = evContextOk && !!honkCand && (macetK > 0.24 || honkCand.reason === 'hardbrake' || honkCand.reason === 'ngetem') && diniHariK < 0.55;
    if (!honkEligible) {
      honkArmed = false;
    } else if (!honkArmed) {
      honkArmed = true;
      nextHonkAt = Math.max(nextHonkAt, now + 2.0 + Math.random() * 2.8);
    } else if (now >= nextHonkAt) {
      const pr = honkCand.pr;
      const occ = frustum.sampleBuildingOcclusion(honkCand.x, 1.2, honkCand.z, camFrame);
      const distF = 1 / (1 + Math.pow(pr.dist3D / 120, 1.35));
      const vScale = clamp(pr.hear * distF * evPres, 0.10, 1.08);
      triggerFormantKlaxon(honkCand, pr, now, airLPF, occ, canyonH, isNight, vScale, 0);
      if (scan.honkCand2 && macetK > 0.56 && (rushK > 0.45 || soreK > 0.50) && Math.random() < 0.36) {
        const pr2 = scan.honkCand2.pr;
        const occ2 = frustum.sampleBuildingOcclusion(scan.honkCand2.x, 1.2, scan.honkCand2.z, camFrame);
        triggerFormantKlaxon(scan.honkCand2, pr2, now, airLPF, occ2, canyonH, isNight, vScale * 0.82, 0.38 + Math.random() * 0.32);
      }
      const urgency = clamp(macetK * 0.60 + rushK * 0.30 + soreK * 0.22 + siangK * 0.08, 0.08, 1.15);
      const pace = lerp(13.5, 4.0, clamp(urgency, 0, 1));
      nextHonkAt = now + pace + Math.random() * pace * 0.72;
    }

    const brakeCand = scan.brakingVeh;
    const squeakEligible = evContextOk && !!brakeCand && macetK > 0.20 && corridorK > 0.34;
    if (!squeakEligible) {
      squeakArmed = false;
    } else if (!squeakArmed) {
      squeakArmed = true;
      nextSqueakAt = Math.max(nextSqueakAt, now + 2.8 + Math.random() * 3.8);
    } else if (now >= nextSqueakAt) {
      const pr = brakeCand.pr;
      const distF = 1 / (1 + Math.pow(pr.dist3D / 82, 1.4));
      triggerBrakeSqueak(pr, now, clamp(pr.hear * distF * evPres, 0.10, 0.95), canyonH, isNight);
      nextSqueakAt = now + 6.8 + Math.random() * 8.5;
    }

    // ----- 8) LIVE ELANG BONDOL / MONAS PIGEONS (BOAT WATER SPLASH DISABLED) -----

    if (!inCel && dryOk && (pagiK + siangK + soreK) > 0.35 && BIRDS && BIRDS.length && now >= nextBirdEntAt) {
      let firedBird = false;
      // Check Elang Bondol first (high-soaring kites in skyline/corridor)
      if (skyK > 0.22 || corridorK > 0.30) {
        for (let i = BIRDS.length - 1; i >= 0; i--) {
          const b = BIRDS[i];
          if (!b || !b.kite || !b.p) continue;
          const pr = frustum.projectEntity(b.p.x, b.p.y, b.p.z, camFrame, 10, 0.95);
          if (pr.frustumVis > 0.48 && pr.dist3D < 320) {
            const prox = 1 / (1 + Math.pow(pr.dist3D / 140, 1.3));
            triggerBirdEntityEvent(pr, now, clamp(pr.frustumVis * prox * 0.048 * celMute, 0.012, 0.048), true, canyonH, isNight);
            firedBird = true;
            break;
          }
        }
      }
      // Otherwise check Monas pigeon flock wing-flutter in micro zoom
      if (!firedBird && microK > 0.38) {
        for (let i = 0; i < BIRDS.length; i += 2) {
          const b = BIRDS[i];
          if (!b || b.kite || !b.p) continue;
          const pr = frustum.projectEntity(b.p.x, b.p.y, b.p.z, camFrame, 5, 0.90);
          if (pr.frustumVis > 0.45 && pr.dist3D < 85) {
            const prox = 1 / (1 + Math.pow(pr.dist3D / 42, 1.35));
            triggerBirdEntityEvent(pr, now, clamp(pr.frustumVis * prox * microK * 0.042 * celMute, 0.012, 0.042), false, canyonH, isNight);
            firedBird = true;
            break;
          }
        }
      }
      nextBirdEntAt = now + (firedBird ? (10.0 + Math.random() * 12.0) : 2.0);
    }

    _activeStats = {
      jets: activeJets,
      helis: activeHelis,
      trains: activeTrains,
      vehs: activeVehs,
      ctxMicro: activeCtxMicro,
      xingActive,
      depotActive,
      totalActiveVoices: activeJets + activeHelis + activeTrains + activeVehs + activeCtxMicro + xingActive + depotActive,
      nearestJetDist: Math.round(nearestJetDist),
      nearestHeliDist: Math.round(nearestHeliDist),
      nearestTrainDist: Math.round(nearestTrainDist),
      heliVis0: heliVis[0] || 0,
      heliVis1: heliVis[1] || 0,
      heliVis2: heliVis[2] || 0,
      heliCountTotal: AIR_HELIS ? AIR_HELIS.length : 0,
      events: { ..._evCounters },
    };
  }

  function setHrtf(enabled) {
    useHrtf = !!enabled;
    const mode = useHrtf ? 'HRTF' : 'equalpower';
    for (let i = 0; i < allPanners.length; i++) allPanners[i].panningModel = allPanners[i]._forceHrtf ? 'HRTF' : mode;
  }

  function dispose() {
    for (const j of jetVoices) { try { j.fan1.stop(); j.fan2.stop(); j.jetDeck?.dispose(); } catch (_) {} }
    for (const h of heliVoices) { try { h.turbOsc.stop(); h.fbLfo?.stop(); h.heliDeck?.dispose(); } catch (_) {} }
    for (const tr of trainVoices) { try { tr.idleOsc.stop(); tr.invOsc1?.stop(); tr.invOsc2?.stop(); tr.dslOsc.stop(); tr.dslSub.stop(); tr.railDeck?.dispose(); } catch (_) {} }
    try { ctxMicroVoice.outG.disconnect(); } catch (_) {}
    try { depotVoice.osc1.stop(); depotVoice.osc2.stop(); depotVoice.depotDeck?.dispose(); } catch (_) {}
    try { stationAmbVoice.deck?.dispose(); } catch (_) {}
    for (const v of vehVoices) { try { v.fbOsc?.stop(); } catch (_) {} }
  }

  return {
    update,
    createSpatialVoice,
    onLightning,
    rearmTimers,
    setHrtf,
    get hrtf() { return useHrtf; },
    getStats: () => _activeStats,
    getActiveEmitters: () => _activeEmitters.slice(),
    dispose,
  };
}

import { Group } from 'three';
import { rng } from './random.js';
import { dustArrival, sizeOf } from './energy.js';
import { meteorDustPlan, meteorDustWind, createDustSheet, advanceDustSheet, createLastWave, advanceLastWave } from './meteor-dust.js';
import { createDustWake } from './dust-wake.js';
import { createMeteorField } from './meteor-field.js';
import { createWakeVolume, fragmentWakeEmit, fragmentWakeLife } from './wake-volume.js';
import { PROFILES } from './meteor.js';
import { seedThermal, circulate, advanceColumn } from './nuclear-cloud.js';
import { writeScars } from './nuclear-blast.js';
import { nuclearSweepOf } from './nuclear-tuning.js';
import { craterUniforms } from './crater-shader.js';
import { createVfxView, CROWN, DUST, FIREBALL, FLAME, MIST, SMOKE, SPARK, SPRAY, WAKE, SURGE } from './vfx-view.js';

const TAU = Math.PI * 2;
// An entry wake is a column of soot and condensate kilometres long. It hangs,
// shears downwind and thins out over minutes, not seconds.
export const WAKE_LIFE = 140;
const WAKE_RESPONSE = .92; // relaxation rate toward the local air velocity, per second
// Fragment wakes hang for over half a minute, thinner than the main wake.
// Fragment ribbons hang as long as the parent trail (Alex: same trail); kept
// under WAKE_LIFE - 20 so the pools still tell primary from fragment.
const WAKE_SECONDARY_LIFE = 110;
// Crater haze: settling dust and smoulder trapped below the rim.
export const HAZE_LIFE = 150;
const saturate = x => Math.min(1, Math.max(0, x));

// Keep the ledger arrays dense. A particle has exactly one owner, even at saturation.
// Several pools may share one live array (each particle returns to its own
// pool, and count is the pool's own share of it).
function pool(live, capacity) {
  const P = { live, capacity, count: 0, add, remove, reset };
  const free = Array.from({ length: capacity }, (_, slot) => Object.defineProperty({
    slot, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, rain: 0,
    heat: 0, radius: 0, age: 0, life: 0, seed: 0, intensity: 0, next: 0, event: null, entityId: null,
    sweep: null, sheet: null, sheetFlash: null, lastWave: null,
    coarse: false, vent: false, birthX: 0, birthY: 0, birthZ: 0, haze: 0, cx: 0, cz: 0, spread: 0,
    tier: 0, windScale: 1, plumeLife: 38, buoy: 1.4, cadence: 1, capH: 140, sizeK: 0, fuelKind: 'building',
  // Not enumerable: ledger snapshots (structuredClone, deepEqual) see particles only.
  }, 'home', { value: P }));
  function add() {
    const p = free.pop();
    if (p) {
      live.push(p);
      P.count++;
      p.coarse = p.vent = false;
      p.birthX = p.birthY = p.birthZ = p.spread = 0;
      p.heat = p.age = p.next = p.wx = p.wz = p.rain = p.haze = p.cx = p.cz = 0;
      p.tier = 0; p.windScale = 1; p.plumeLife = 38; p.buoy = 1.4; p.cadence = 1; p.capH = 140; p.sizeK = 0; p.fuelKind = 'building';
    }
    return p;
  }
  function remove(i) {
    const p = live[i], last = live.pop();
    if (i < live.length) live[i] = last;
    p.event = p.entityId = p.sweep = p.lastWave = p.sheet = p.sheetFlash = null;
    p.home.count--;
    p.home.free.push(p);
  }
  function reset() {
    while (live.length) remove(live.length - 1);
    // Restore the original stagger of weather samples on replay.
    free.sort((a, b) => a.slot - b.slot);
  }
  P.free = free;
  return P;
}

// Fuel load by structural archetype: timber roofs and shophouse contents burn,
// a glass tower burns from its floors, cast bronze and paving do not.
const FUEL = { heritage: 1, block: .8, canopy: .7, curtain: .55, dome: .5, monument: .1, statue: 0, plaza: 0,
  tower: .55, slab: .9, longspan: .85, civic: .75, frame: 1 };

// Chance that a damaged structure catches. Thermal fluence from the fireball
// falls with (crater / distance)^2, so a larger strike sets fires much
// further out; a collapse adds broken gas lines and wiring. Deterministic.
export function ignitionChance(record, e) {
  const b = record.entity;
  if (!b || e.water) return 0;
  const fuel = FUEL[record.arch?.kind] ?? .8;
  if (!fuel) return 0;
  if (e.quake) {
    // Utility failures follow actual structural loss. Pre-crack records
    // still have a full roof and must not start fires in mid-air.
    if (record.state < 3 || record.cutY >= b.y1) return 0;
    const severity = saturate(((e.intensity ?? 7)-5)/4);
    return fuel*(record.state === 4 ? .46 : .18)*(.35+.65*severity);
  }
  const d = Math.max(1, Math.hypot(b.x - e.x, b.z - e.z));
  const s = sizeOf(e);
  // Real size-scaled thermal radiation reach + oblique downrange bias:
  // kecil (~38m) sparks local rim fires; besar (~115m) ignites whole blocks;
  // raksasa (~320m) triggers a wide urban firestorm across the devastated zone.
  const hv = Math.hypot(e.vx || 0, e.vz || 0);
  const align = hv > 1e-3 && !e.nuclear ? ((b.x - e.x) * e.vx + (b.z - e.z) * e.vz) / (d * hv) : 0;
  const dirMul = 1 + .30 * Math.max(0, align);
  const thermR = e.nuclear ? .28 * e.reach : Math.max(e.crater * 1.9, (e.reach || e.crater * 5) * (.34 + .26 * s)) * dirMul;
  const thermal = (.72 + .18 * s) * Math.min(1, (thermR / d) ** 1.85);
  // Broken gas lines and wiring: more of them under a heavier strike.
  const scale = .42 + .58 * Math.min(1, (e.crater || 20) / 60);
  const wreck = (record.state >= 3 ? .14 + .26 * Math.min(1, record.pressure) : record.state >= 2 ? .05 : 0) * scale;
  return Math.min(.92, fuel * (thermal * (e.secondary ? .45 : 1) + wreck));
}

// Air speed at 10 m (m/s) from the weather's effective wind strength.
export const ambientWind = strength => 1.2 + 2.2 * Math.min(2.8, Math.max(0, strength));

// Power-law shear over a city: about x1.4 at 100 m, x1.8 at 600 m. Never the
// meteor's doing: every size drifts in the same Jakarta air.
export const windShear = h => Math.min(1.85, Math.max(.7, (Math.max(4, h) / 10) ** .14));

// Spatially coherent turbulence: the curl of a slowly evolving stream
// function, so neighbouring smoke shares an eddy instead of each puff
// circling on its own. Divergence-free in plan; scaled by the local wind.
export function curlNoise(x, z, t, amp, out) {
  const L1 = 1 / 190, L2 = 1 / 83, w1 = .021, w2 = .047;
  // psi = sin(a)cos(b)/L + .45 sin(c)cos(d)/L'
  const a = x * L1 + t * w1, b = z * L1 * 1.13 - t * w1 * .7;
  const c = x * L2 * .9 - z * L2 * .4 + t * w2, d = z * L2 + x * L2 * .35 - t * w2 * 1.3;
  const dpdz = -Math.sin(a) * Math.sin(b) * 1.13 + .45 * (Math.cos(c) * -.4 * Math.cos(d) - Math.sin(c) * Math.sin(d));
  const dpdx = Math.cos(a) * Math.cos(b) + .45 * (Math.cos(c) * .9 * Math.cos(d) - Math.sin(c) * Math.sin(d) * .35);
  out[0] = amp * dpdz; out[1] = -amp * dpdx;
  return out;
}

export function createEffects(ctx, sim) {
  const scope = ctx.resources.createScope('disaster:effects');
  const root = new Group();
  root.name = 'disaster-effects';
  root.userData.dyn = true;
  const lite = ctx.CFG?.mobileLite;
  const clouds = pool(sim.ledger.smoke, lite ? 512 : 2560);
  // Entry trails have their own slots in the same smoke ledger: crater smoke,
  // sheets and dust never starve a new strike's trail, and repeated strikes
  // from one spot each draw theirs (only older trails give way).
  const trails = pool(sim.ledger.smoke, lite ? 384 : 2048);
  const motes = pool([], lite ? 448 : 1280);
  const fires = pool(sim.ledger.fires, lite ? 48 : 144);
  const fronts = pool([], 12);
  const vents = pool([], lite ? 32 : 96);
  const capacity = clouds.capacity + trails.capacity + motes.capacity + fires.capacity;
  const view = createVfxView(ctx, root, scope, capacity, fronts.capacity);
  ctx.scene.add(root);
  const wind = [0, 0], eddy = [0, 0], blast = {}, sweepWind = {};
  let tick = 0, serial = 0, lastLaunch = -Infinity;
  const meteorField = createMeteorField(ctx, sim, scope, weather);
  const wakeVolume = createWakeVolume(ctx, sim, scope, { weather, windShear, curlNoise, WAKE_LIFE, WAKE_SECONDARY_LIFE, PROFILES });
  const wake = createDustWake(ctx,sim,scope,weather,curlNoise,windShear,releaseWake);
  const burning = new Set(), exposed = new Map();
  // Mass fires of a nuclear burst: the flash sets whole blocks alight out to
  // most of the thermal radius, the shock beats the flames down, and the
  // wreckage relights behind it. One flame per burning block, not per house,
  // so the pool covers the district instead of the first few dozen buildings.
  const massFires = [];
  const MASS_SHARE = .7, THERMAL_REACH = 1.7;
  function scheduleMassFires(e) {
    if (!e.nuclear || e.water || e.secondary) return;
    const rand = rng(e.seed ^ 0x5f3a), R = e.reach * THERMAL_REACH * .8;
    const want = Math.floor(fires.capacity * MASS_SHARE * Math.min(1, Math.max(0, e.fires ?? 1)));
    for (let k = 0, tries = 0; k < want && tries < want * 4; tries++) {
      // Area-uniform disc sample, golden-angle spread so sites never clump.
      const q = Math.sqrt((k + .5) / want) * (.92 + .08 * rand()), a = tries * 2.39996 + rand() * .5;
      const x = e.x + Math.cos(a) * R * q, z = e.z + Math.sin(a) * R * q;
      if (sim.terrain?.waterAt?.(x, z)) continue;
      const near = sim.query?.(x, z, 18);
      if (!near?.length) continue;
      const block = Math.min(26, 11 + near.length * 2.2);
      massFires.push({ x, z, d: R * q, radius: block * (1 - .35 * q), delay: 4 + 18 * rand(), seed: rand(), e });
      k++;
    }
    massFires.sort((u, v) => u.d - v.d);
  }
  function stepMassFires() {
    for (let i = massFires.length - 1; i >= 0; i--) {
      const f = massFires[i], e = f.e;
      if (sim.time >= e.time + e.lifetime) { massFires.splice(i, 1); continue; }
      if ((sim.wave?.(e) ?? Infinity) < f.d || sim.time < e.time + f.delay + f.d / 340) continue;
      if (fires.live.length >= fires.capacity * .95) return;
      // Mass fires burn for hours in reality; keep them through the whole
      // aftermath (at least 20 sim-minutes), not just the blast's lifetime.
      ignite(f.x, ctx.getGroundY(f.x, f.z), f.z, f.radius, Math.max(1200, e.lifetime) * (.7 + .3 * f.seed), f.seed);
      massFires.splice(i, 1);
    }
  }

  function weather(p) {
    const U = ctx.U;
    const w = ctx.windAt?.(p.x, p.z, U?.uTime?.value ?? sim.time, wind);
    const base = U?.uWind?.value;
    // uWindMeta.x is the pattern advection speed, not air speed. Smoke moves
    // with the air: ~1.2 m/s calm to ~7.4 m/s in a storm at 10 m, with the
    // local field only bending the direction and modulating it by +-40%.
    const strength = U?.uWindMeta?.value.z ?? base?.z ?? 1;
    const speed = ambientWind(strength);
    const local = w ? Math.hypot(w[0], w[1]) : 0, mean = Math.max(.05, strength * .85);
    const m = w && local > 1e-4 ? speed * Math.min(1.4, Math.max(.6, local / mean)) / local : 0;
    p.wx = w ? w[0] * m : (base?.x ?? 0) * speed;
    p.wz = w ? w[1] * m : (base?.y ?? 0) * speed;
    p.rain = saturate(ctx.rainAtSafe?.(p.x, p.z) ?? U?.uRainOn?.value ?? 0);
  }

  function emit(kind, x, y, z, vx, vy, vz, radius, life, intensity) {
    if (kind !== WAKE && sim.inside && !sim.inside(x, z)) return;
    const p = (kind === SPARK || kind === SPRAY ? motes : kind === WAKE ? trails : clouds).add();
    if (!p) return;
    p.kind = kind;
    p.x = x; p.y = y; p.z = z;
    if (kind === WAKE) { p.birthX = x; p.birthY = y; p.birthZ = z; }
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.radius = radius; p.life = life; p.intensity = intensity;
    p.seed = (++serial * 0.61803398875) % 1;
    // Resolve the dense fraction separately from airborne fines. Keep the
    // split deterministic without another random draw per emission.
    p.coarse = kind === DUST && p.seed < .6;
    if (kind !== SPARK && kind !== SPRAY) weather(p);
    return p;
  }

  function canIgniteAt(x, z, minSep) {
    const r2 = minSep * minSep;
    for (let i = 0; i < fires.live.length; i++) {
      const f = fires.live[i];
      const dx = f.x - x, dz = f.z - z;
      if (dx * dx + dz * dz < r2) return false;
    }
    return true;
  }

  function ignite(x, y, z, radius, life, seed, entityId = null, fuelKind = 'building') {
    if (sim.inside && !sim.inside(x, z)) return null;
    const p = fires.add();
    if (!p) return null;
    p.kind = FLAME; p.x = x; p.y = y; p.z = z;
    p.radius = radius; p.life = life; p.intensity = 1;
    p.seed = seed; p.entityId = entityId; p.fuelKind = fuelKind;
    weather(p);
    return p;
  }

  // Shared cross-world fire responder for trees, wrecked vehicles, and combustible props.
  // Spatial clustering spreads vivid fires across the entire radius without over-stacking sprites.
  function igniteFuel(x, y, z, radius, life, seed, fuelKind = 'prop') {
    if (sim.terrain?.waterAt?.(x, z)) return null;
    const capFrac = fuelKind === 'vehicle' ? .96 : .92;
    if (fires.live.length >= fires.capacity * capFrac) return null;
    const minSep = fuelKind === 'vehicle' ? 9 : fuelKind === 'tree' ? (lite ? 24 : 17) : 14;
    if (!canIgniteAt(x, z, minSep)) return null;
    return ignite(x, y, z, radius, life, seed, null, fuelKind);
  }

  function emitSparks(x, y, z, count, speed, seed = 0) {
    const n = Math.min(lite ? 5 : 10, count | 0);
    for (let i = 0; i < n; i++) {
      const a = seed * TAU + i * 2.39996;
      const v = speed * (.45 + .55 * ((i * .618 + seed) % 1));
      emit(SPARK, x, y, z, Math.cos(a) * v, 3 + v * .65, Math.sin(a) * v, .18 + .14 * (i % 3), .45 + .55 * ((i * .37) % 1), 1);
    }
  }

  function releaseWake(f) {
    // Sample the outgoing field in world space, including its lee pockets,
    // local velocities and vertical distribution. No new radial emitter.
    const stride = Math.ceil(f.n/(lite ? 8 : 12));
    const life = Math.min(48,f.e.lifetime-f.time);
    if (life <= 0) return;
    const [low,mid,high] = f.layers;
    for (let j=1; j<f.n; j+=stride) for (let i=1; i<f.n; i+=stride) {
      const k = j*f.n+i, mass = low[k]+mid[k]+high[k];
      if (mass < .04) continue;
      const x = f.ox+i*f.cell-f.half, z = f.oz+j*f.cell-f.half;
      const y = ctx.getGroundY(x,z)+(5*low[k]+22*mid[k]+58*high[k])/mass;
      reserveClouds(1);
      emit(DUST,x,y,z,f.vx[k],.15,f.vz[k],stride*f.cell*.68,life,Math.min(.85,mass));
    }
  }

  function airburst(p) {
    wakeVolume.airburst(p);
    const rand = rng(p.seed ^ (p.bursts * 0x45d9f3b));
    const r = p.radius;
    for (let i = 0; i < (lite ? 6 : 11); i++) {
      const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
      const v = (2.4 + rand()*4.6) * r;
      emit(FIREBALL, p.x + dx*r, p.y + (rand()-.5)*r, p.z + dz*r, dx*v + p.vx * .14, p.vy*.24 + (rand() - .3)*v,
        dz*v + p.vz * .14, r*(.65 + rand()*.81), .48 + rand()*.65, ctx.REDUCED ? .27 : .94);
      if (i % 2 === 0) {
        emit(SMOKE, p.x + dx * r * 1.4, p.y, p.z + dz * r * 1.4, dx * v * .45 + p.vx * .1, p.vy * .08,
          dz * v * .45 + p.vz * .1, r * (1.3 + rand() * .9), 12 + rand() * 8, .52);
      }
      for (let j = 0; j < 4; j++) {
        const k = .24 + rand()*.56;
        emit(SPARK, p.x, p.y, p.z, p.vx*k + dx*v*1.15, p.vy*k - rand()*v*.25, p.vz*k + dz*v*1.15,
          r*(.04 + rand()*.07), .42 + rand()*.72, 1);
      }
    }
  }

  function excavate(e, sheet) {
    const rand = rng(e.seed ^ 0x83f1), r = e.crater, s = sizeOf(e);
    const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
    const skew = v3 > 0 ? Math.min(1, hv / v3) : 0;
    const hx = hv > 1e-3 ? e.vx / hv : 1, hz = hv > 1e-3 ? e.vz / hv : 0;
    // Kinetic hypervelocity excavation (distinct from nuclear's slow rising fireball):
    // 1) Fast forward-skewed vapor-plasma jets (0.85..2.3s) + incandescent 45-deg ejecta sparks.
    // 2) Size-distinct crater aftermath vent archetypes:
    //    kecil  (s < .2):  2 compact vents
    //    besar  (s < .7):  5 asymmetric rim+core vents
    //    raksasa (s >= .7): 9 multi-tier caldera vents
    const lobeCount = lite ? (s > .7 ? 12 : s > .2 ? 9 : 6) : (s > .7 ? 24 : s > .2 ? 17 : 10);
    const ventLimit = s > .7 ? (lite ? 5 : 9) : s > .2 ? (lite ? 3 : 5) : 2;
    const lobeLife = .85 + 1.55 * s;
    for (let i = 0; i < lobeCount; i++) {
      const a = i * 2.39996, dx = Math.cos(a), dz = Math.sin(a);
      const align = dx * hx + dz * hz;
      const obliq = Math.max(.45, 1 + .75 * skew * align);
      const d = rand() * r * (.55 + .22 * s), x = e.x + dx*d, z = e.z + dz*d;
      const speed = (.45 + (.95 + .45 * s) * rand()) * r * obliq;
      const y = Math.max(ctx.getGroundY(x,z), ctx.terrain?.getBaseY?.(x,z) ?? 0);
      const lobe = emit(FIREBALL, x, y + r*.08, z,
        dx * speed + hx * skew * r * (.55 + .65 * rand()),
        (.58 + (.82 + .42 * s) * rand()) * r,
        dz * speed + hz * skew * r * (.55 + .65 * rand()),
        r*(.18 + (.18 + .10 * s)*rand()), lobeLife + rand()*(.55 + 1.15 * s), ctx.REDUCED ? .38 : 1);
      // Central contact flash leads; angled vapor jets erupt along the 45-deg ejecta cone.
      if (lobe) {
        lobe.next = i === 0 ? 0 : .025 + (.18 + .14 * s)*d/r + .06*lobe.seed;
        lobe.heat = 1.15 + .50 * s;
        lobe.sheetFlash = sheet;
        if (lobe.next) lobe.intensity = 0;
      }
      // Ballistic incandescent 45-degree ejecta curtain sparks tearing out of the crater rim!
      const sparkVolley = lite ? 1 : (s > .7 ? 3 : 2);
      for (let k = 0; k < sparkVolley; k++) {
        const rimD = r * (.35 + .55 * rand());
        const sx = e.x + dx * rimD, sz = e.z + dz * rimD;
        const hSpd = Math.sqrt(9.81 * r * (1.2 + 1.4 * s)) * (.75 + .75 * rand()) * obliq;
        const vSpd = hSpd * (.82 + .34 * rand());
        emit(SPARK, sx, y + 1.5, sz, dx * hSpd + hx * skew * hSpd * .35, vSpd, dz * hSpd + hz * skew * hSpd * .35,
          Math.max(.35, r * (.018 + .022 * rand())), Math.min(3.8, .9 + vSpd / 16), 1);
      }
      if (i >= ventLimit || sim.terrain?.waterAt(x,z)) continue;
      const vent = vents.add();
      if (!vent) continue;
      // Archetype-specific vent hierarchy:
      //   kecil:   i=0 core (tier 0), i=1 rim smoulder (tier 2)
      //   besar:   i=0 core (tier 0), i=1..2 rim plumes (tier 1), i=3..4 lip smoulder (tier 2)
      //   raksasa: i=0..1 twin caldera cores (tier 0), i=2..5 rim curtains (tier 1), i=6..8 lip smoulder (tier 2)
      const tier = s > .7 ? (i <= 1 ? 0 : i <= 5 ? 1 : 2)
        : s > .2 ? (i === 0 ? 0 : i <= 2 ? 1 : 2)
        : (i === 0 ? 0 : 2);
      const r0 = rand(), l0 = rand(), vSeed = rand();
      const s1 = (vSeed * 13.37) % 1, s2 = (vSeed * 29.71) % 1, s3 = (vSeed * 47.19) % 1;
      // Place rim & lip vents around the actual broken crater wall instead of bunching at center!
      const rimFrac = tier === 0 ? (s > .7 ? (.08 + .16 * r0) : (.04 + .12 * r0))
        : tier === 1 ? (.46 + .34 * r0)
        : (.72 + .32 * r0);
      const vx0 = e.x + dx * r * rimFrac, vz0 = e.z + dz * r * rimFrac;
      vent.tier = tier;
      vent.sizeK = s;
      vent.cx = tier === 0 ? e.x : vx0;
      vent.cz = tier === 0 ? e.z : vz0;
      vent.spread = tier === 0 ? (.05 * r + .14 * d) : (.08 * r + .10 * r * s1);
      vent.x = vx0; vent.z = vz0;
      const rMul = tier === 0 ? (.24 + (.07 + .05 * s) * r0)
        : tier === 1 ? (.165 + (.055 + .03 * s) * r0)
        : (.105 + (.045 + .025 * s) * r0);
      vent.radius = Math.max(3.2, r * rMul);
      // Distinct per-archetype burn lifespans (kecil clears fast, besar >135s, raksasa >220s caldera).
      vent.life = s < .2
        ? (tier === 0 ? 74 : 52) + l0 * 24
        : (tier === 0 ? (125 + 120 * s) : tier === 1 ? (95 + 95 * s) : (72 + 72 * s)) + .65 * r + l0 * 40;
      // Bold volcanic neutral-buoyancy ceiling scaling dramatically by meteor size & vent tier.
      vent.capH = tier === 0 ? (95 + 265 * s + 65 * s2)
        : tier === 1 ? (68 + 160 * s + 42 * s2)
        : (36 + 68 * s + 24 * s2);
      // Varied downwind smoke tail lengths & strong thermal buoyancy bending organically in wind.
      vent.plumeLife = (tier === 0 ? (28 + 26 * s) : tier === 1 ? (20 + 20 * s) : (14 + 14 * s)) * (.88 + .24 * s1);
      vent.buoy = tier === 0 ? (1.28 + 1.15 * s + .35 * s2)
        : tier === 1 ? (.86 + .78 * s + .28 * s2)
        : (.54 + .45 * s + .20 * s2);
      vent.windScale = (tier === 0 ? 1.50 : tier === 1 ? 1.08 : .74) * (.86 + .30 * s3);
      vent.cadence = tier === 0 ? (.64 + .20 * s1) : tier === 1 ? (.88 + .34 * s2) : (1.10 + .44 * s3);
      vent.seed = vSeed;
    }
    // Restrained low crater-floor haze wisps (1 small / 3 large / 4 giant) keep bowl depth without muddy soup.
    const pools = s > .7 ? (lite ? 2 : 4) : s > .2 ? (lite ? 2 : 3) : 1;
    for (let i = 0; i < pools; i++) {
      const v = vents.add();
      if (!v) break;
      const a = i * 2.39996 + rand(), d = r * (.14 + .38 * rand());
      v.haze = 1;
      v.sizeK = s;
      v.x = v.cx = e.x + Math.cos(a) * d;
      v.z = v.cz = e.z + Math.sin(a) * d;
      v.spread = r * .62;
      v.radius = r * (.13 + .045 * rand());
      v.life = (s < .2 ? HAZE_LIFE * .55 : HAZE_LIFE) + r * .4 + rand() * 35;
      v.next = 1.2 + rand() * 1.5;
      v.seed = rand();
    }
  }

  // The pressure wave outruns the splashdown dust. Sample a broken, rayed
  // oblique butterfly curtain skewed strongly downrange on angled impacts
  // (preserving exact radial bounds when skew === 0).
  function curtain(e, bearing, skew, sheet) {
    const rand = rng(e.seed ^ 0x52acd), count = lite ? 30 : 52;
    const raySeed = ((e.seed ?? 0) % 360) * 0.0174532925;
    const rayCount = 9 + Math.round(4 * sizeOf(e));
    for (let i = 0; i < count; i++) {
      const a = bearing + TAU * (i + .42*rand()) / count;
      const dx = Math.cos(a), dz = Math.sin(a);
      const align = Math.cos(a - bearing);
      const obliq = skew > .01
        ? Math.max(.60, .74 + .24 * skew * align + .06 * skew * (1 - 2 * align * align))
          * (1 + .06 * Math.sin(a * rayCount + raySeed))
        : .73;
      const distance = e.reach * Math.min(.97, Math.max(.60, obliq) + .10 * rand());
      const r = e.reach * (.062 + .035*rand()) * (lite ? 1.24 : 1);
      const height = 1.6 + e.crater * (.035 + .085*rand());
      const heat = .1 + .05 * rand();
      const p = emit(SURGE, e.x, e.y, e.z, dx*distance,
        height, dz*distance, r, sheet.life, (.84 + .16*rand()) * (skew > .01 ? Math.max(.62, 1 + .26 * skew * align) : 1));
      if (!p) break;
      p.sheet = sheet;
      p.heat = heat;
      p.event = e;
      p.birthX = e.x; p.birthY = e.y; p.birthZ = e.z;
      // The surge rolls out slower than the front and keeps going after it.
      p.next = dustArrival(e, e.reach);
    }
  }

  // During saturation replace spent dust/mist and oldest vent tail puffs
  // before active dust sheets. Entry trails live in their own pool.
  function reserveClouds(count) {
    while (clouds.count > Math.max(0, clouds.capacity - count)) {
      let oldest = -1, score = -Infinity;
      for (let i = 0; i < clouds.live.length; i++) {
        const p = clouds.live[i];
        if (p.home !== clouds) continue;
        const ageF = p.age / Math.max(1e-3, p.life);
        let guard = 0;
        if (p.kind === CROWN || (p.sheet && p.sheet.density > .01)) guard = 4.8;
        else if (p.kind === FIREBALL && p.age < 2) guard = 3.2;
        else if (p.vent && ageF < .68) guard = 2.1;
        else if (p.kind === DUST && p.haze && ageF < .55) guard = 1.6;
        else if (p.vent) guard = .6;
        const detail = p.kind === CROWN ? (p.event.jitter-.5)*.6 : 0;
        const spent = p.sheet ? .18 - .3 * p.sheet.density
          : ageF + (p.kind === DUST && !p.haze ? .35 : 0);
        const faded = detail + spent - guard;
        if (faded > score) { score = faded; oldest = i; }
      }
      if (oldest < 0) return;
      clouds.remove(oldest);
    }
  }

  // Trails laid before the latest launch go first, then the most spent; a
  // primary trail's first 66 s outlasts fragment ribbons of the same strike.
  function reserveTrails(count) {
    while (trails.count > Math.max(0, trails.capacity - count)) {
      let oldest = -1, score = -Infinity;
      for (let i = 0; i < trails.live.length; i++) {
        const p = trails.live[i];
        if (p.home !== trails) continue;
        const primary = p.life >= WAKE_LIFE - 20;
        const faded = (sim.time - p.age < lastLaunch - 1e-6 ? 4 : 0) + p.age / Math.max(1e-3, p.life)
          - (primary && p.age < 66 ? 1 : 0);
        if (faded > score) { score = faded; oldest = i; }
      }
      if (oldest < 0) return;
      trails.remove(oldest);
    }
  }

  function impact(e) {
    if (e?.implode || e?.alien) return;
    scheduleMassFires(e);
    const rand = rng(e.seed);
    const r = e.crater, force = Math.sqrt(r), wet = e.water;
    const n = Math.ceil((e.secondary ? 9 : 32 + r * 0.56) * (lite ? 0.56 : 1));
    if (!e.secondary) reserveClouds(n + (wet ? 0 : lite ? 46 : 82));
    const sheet = !e.secondary && !e.nuclear && !wet ? createDustSheet(e) : null;
    const f = fronts.add();
    if (f) {
      f.event = e;
      if (!e.secondary && !e.nuclear) {
        f.lastWave = createLastWave(e);
        f.sheet = sheet;

      }
    }
    const bearing = Math.atan2(e.vz, e.vx);
    const skew = Math.hypot(e.vx, e.vz) / Math.max(1, Math.hypot(e.vx, e.vy, e.vz));
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rand() * 0.36, dx = Math.cos(a), dz = Math.sin(a);
      const bias = 1 + 0.74 * skew * Math.cos(a - bearing);
      const jet = i % 3 === 0;
      const speed = (jet ? 0.6 : sheet ? 2.8 : 4.8) * force * bias * (0.45 + rand());
      const lift = (jet ? 6 : 1.3) * force * (0.6 + rand());
      const d = r * (jet ? rand() * 0.24 : 0.25 + rand() * 0.68);
      const x = e.x + d * dx, z = e.z + d * dz;
      const radius = (0.09 + rand() * 0.16) * r;
      const splash = wet || (e.basinWater && jet && i % 2 === 0 && d < 3.6);
      if (!e.nuclear || wet) {
        emit(splash ? MIST : jet ? SMOKE : DUST, x, e.y, z, dx * speed, lift, dz * speed,
          radius, (splash ? 3 : jet ? 14 : 8) * (0.65 + rand()), jet ? 1 : 0.83);
      }
      for (let j = 0; j < (e.nuclear ? (i%4 === 0 ? 3 : 0) : Math.round(5 * (PROFILES[e.size]?.sparks ?? 1))); j++) {
        const v = force * (3 + rand() * 12) * bias;
        const vy = force * (1 + rand() * (splash ? 8 : 6));
        const dir = a + rand() * 0.12;
        emit(splash ? SPRAY : SPARK, x, e.y + 0.5, z, Math.cos(dir) * v, vy,
          Math.sin(dir) * v, force * (0.032 + rand() * 0.081),
          Math.min(vy / 5, (splash ? 1.9 : 0.6) + rand() * 2), 1);
      }
    }
    if (e.nuclear) {
      const column = seedThermal(e, lite, emit, reserveClouds);
      column.volume = !!ctx.GRADE?.uniforms?.uMush && !lite;
      columns.push(column);
      const full = Math.floor((ctx.GRADE?.uniforms?.uMush?.value.length ?? 0)/8);
      if (columns.length > full) columns[columns.length-1-full].volume = false;
      const ground = wake.start(e);
      // Desktop: the base surge and afterwind run in the 3D dust fluid
      // (nuclear-volume.js). Handed back to the 2.5D grid if another strike
      // takes the slot early; at the fluid's own end of life it stays gone.
      if (ground && !e.secondary) {
        const life = Math.min(nuclearSweepOf(e).life, e.lifetime ?? Infinity);
        meteorField.start(e, { set visual(v) { wake.hide(ground, v || sim.time - e.time >= life - 1e-3); } });
      }
    }
    if (wet) return;
    if (!e.secondary && !e.nuclear) {
      // The 3D dust volume carries the whole sweep when the GPU can run it;
      // otherwise the sprite carriers draw it.
      const volume = meteorField.start(e, sheet);
      excavate(e, sheet);
      if (!volume) {
        curtain(e, bearing, skew, sheet);
        seedMeteorDust(e, f?.lastWave, sheet);
      }
    }
    // Hot incandescent ejecta rain downrange & around the rim, scaling distinctly per meteor size
    // (small: localized spots; large: spreading downrange clusters; giant: sweeping incendiary rain).
    // Bare asphalt roads never spontaneously burn (fuel comes from buildings, trees, vehicles, props).
    const sE = sizeOf(e);
    const fireK = e.nuclear ? 1 : PROFILES[e.size]?.fires ?? 1;
    const count = e.nuclear ? 0 : e.secondary ? Math.round(fireK) : Math.round((lite ? 2 + 6 * sE : 3 + 13 * sE) * fireK);
    for (let i = 0; i < count; i++) {
      const a = bearing + (rand() - rand()) * Math.PI * (1.85 - .75 * skew);
      const frac = .12 + .88 * ((i + rand()) / Math.max(1, count));
      const dMax = Math.max(r * (1.45 + .55 * skew), (e.reach || r * 5) * (.44 + .26 * sE));
      const d = r * .78 + (dMax - r * .78) * frac;
      const cx = e.x + Math.cos(a) * d, cz = e.z + Math.sin(a) * d;
      const tongues = e.secondary ? 1 : 2 + Math.floor(rand() * (2 + Math.round(sE)));
      for (let j = 0; j < tongues; j++) {
        const x = cx + (rand() - .5) * force * 2.1, z = cz + (rand() - .5) * force * 1.5;
        if (sim.terrain?.waterAt(x, z) || ctx.roadIntel?.isOnGroundCarriageway(x, z, .5)) continue;
        if (j > 0 && !canIgniteAt(x, z, 11)) continue;
        const radius = force * (j ? (.22 + rand() * .34) : (.48 + rand() * .52));
        ignite(x, ctx.getGroundY(x, z), z, radius, (45 + 115 * sE) + rand() * (55 + 75 * sE), rand(), null, 'ejecta');
      }
    }
  }

  function damage(record, e) {
    const { entity: b, state, pressure, cutY, seed, id } = record;
    if (!b || state < 2) return;
    if (e?.implode || e?.alien) return;
    const dx = b.x - e.x, dz = b.z - e.z;
    const k = 18 * pressure / Math.max(1, Math.hypot(dx, dz));
    const r = Math.min(12, Math.max(2, (b.x1 - b.x0 + b.z1 - b.z0) * 0.12));
    if (clouds.count < clouds.capacity * 0.8) {
      emit(DUST, b.x, cutY + 1, b.z, dx * k, 3 + state, dz * k, r, 4 + state, pressure);
    }
    const roll = ((Math.imul(seed ^ 0x9e37, 2654435761) >>> 0) % 1000) / 1000;
    const s = sizeOf(e);
    // A structure is re-solved as later fronts arrive: it catches at most once.
    if (roll < ignitionChance(record, e) && !burning.has(id) && fires.live.length < fires.capacity * 0.88 &&
        !sim.terrain?.waterAt(b.x, b.z) && canIgniteAt(b.x, b.z, lite ? 18 : 13)) {
      // Bigger, longer fires on bigger floor plates, deeper collapse, and heavier strikes.
      const size = r * (0.58 + 0.16 * state);
      const baseLife = e.nuclear ? e.lifetime * .56 : (45 + 110 * s);
      ignite(b.x, e.quake ? Math.min(cutY,b.y0+2) : cutY, b.z, size, baseLife + (seed % 58) + 32 * (state >= 3), (seed & 255) / 256, id, 'building');
      burning.add(id);
      exposed.delete(id);
    } else if ((e.regional || e.quake || (!e.secondary && !e.nuclear && s >= .25)) && !burning.has(id) && exposed.size < 160 && ignitionChance(record,e) > 0) {
      exposed.set(id, { e, size: r, roll });
    }
  }

  // Revisit only damaged, combustible neighbours. A live upwind fire is
  // required and each new ignition must mature before spreading further.
  function spread() {
    for (const [id, candidate] of exposed) {
      const { e, size, roll } = candidate;
      const record = sim.ledger.entities.get(id), b = record?.entity;
      if (!b || sim.time >= e.time + e.lifetime || burning.has(id)) { exposed.delete(id); continue; }
      if (fires.live.length >= fires.capacity * .9) return;
      for (const f of fires.live) {
        if (f.age < 7 + 15 * roll || f.rain > .4 || f.intensity < .4) continue;
        const dx = b.x-f.x, dz = b.z-f.z;
        if (dx*dx + dz*dz > (size + f.radius*3)**2 || dx*f.wx + dz*f.wz < 0) continue;
        if (!sim.terrain?.waterAt(b.x,b.z)) {
          ignite(b.x, e.quake ? Math.min(record.cutY,b.y0+2) : record.cutY, b.z, size*.65, 60+90*roll, roll, id);
          burning.add(id);
        }
        exposed.delete(id);
        break;
      }
    }
  }

  // Collapse dust: a ground-hugging skirt pushed out of the crush plane,
  // heavier on the downwind side the body is falling toward.
  function billow(x, y, z, width, dx, dz, intensity) {
    if (clouds.count > clouds.capacity * 0.86) return;
    // Skip stray brown 2D dust sprites inside active alien gravity wells (the 3D GPU fluid owns rift smoke).
    const wells = sim.gravityWells;
    if (wells?.length) {
      for (let wi = 0; wi < wells.length; wi++) {
        const gw = wells[wi];
        if (!gw?.active) continue;
        const rr = (gw.pullRadius || 400) * 1.15;
        if ((x - gw.x) * (x - gw.x) + (z - gw.z) * (z - gw.z) <= rr * rr) return;
      }
    }
    const n = lite ? 2 : 4, r = Math.min(14, 2.5 + width * 0.32);
    for (let i = 0; i < n; i++) {
      const a = (serial + i) * 2.39996, ox = Math.cos(a), oz = Math.sin(a);
      const lean = 0.5 + 0.5 * (ox * dx + oz * dz);
      const v = (3 + 5 * lean) * intensity;
      emit(DUST, x + ox * r * 0.6, y + 0.6, z + oz * r * 0.6, ox * v + dx * 2, 0.8 + 1.6 * intensity, oz * v + dz * 2,
        r * (0.7 + 0.4 * lean), 9 + 7 * intensity, 0.55 + 0.35 * intensity);
    }
  }

  function launch(p) {
    lastLaunch = sim.time;
    wakeVolume.launch(p);
    // The shot starts mid-flight. Extend the incoming tangent backwards,
    // including gravity, pre-age the deposit and feather the thin-air end.
    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const span = Math.max(1.25, 24*p.radius/speed);
    const n = Math.ceil(speed*span / (1.02*p.radius));
    reserveTrails(n);
    p.wake = 0;
    for (let i = 1; i <= n; i++) {
      const f = i/n, age = span*f;
      const taper = 1 - f*f*(3 - 2*f);
      const w = emit(WAKE, p.x-p.vx*age, p.y-p.vy*age-4.905*age*age, p.z-p.vz*age,
        0, 2, 0, p.radius*(1.16 + .46*taper), WAKE_LIFE - 6 + 6*taper, .54*taper);
      if (!w) break;
      w.age = age;
      // Integrate the same relaxation as the fresh wake from rest.
      const blend = -Math.expm1(-WAKE_RESPONSE * age), shear = windShear(w.y);
      w.vx = w.wx * shear * blend;
      w.vz = w.wz * shear * blend;
      w.x += w.wx * shear * (age - blend / WAKE_RESPONSE);
      w.z += w.wz * shear * (age - blend / WAKE_RESPONSE);
      w.y += 2 * age;
    }
  }

  function burnout(p) {
    wakeVolume.burnout(p);
    if (!p) return;
    const rand = rng((p.seed ?? 0) ^ 0x61b3);
    const r0 = Math.max(1.2, p.bornR ?? p.radius ?? 1.5);
    emit(SMOKE, p.x, p.y, p.z, p.vx * .08, .35, p.vz * .08, r0 * 1.15, 9 + rand() * 5, .32);
    const nSp = lite ? 4 : 8;
    for (let i = 0; i < nSp; i++) {
      const a = i * 2.39996 + rand() * .4, v = (10 + rand() * 22);
      emit(SPARK, p.x, p.y, p.z, p.vx * .32 + Math.cos(a) * v, p.vy * .28 + (rand() - .4) * v,
        p.vz * .32 + Math.sin(a) * v, .18 + rand() * .16, .28 + rand() * .38, .85);
    }
  }

  function trail(p, final = false) {
    wakeVolume.trail(p, final);
    // Continuous distance sampling on the swept segment, not on display frames.
    const dx = p.x - p.px, dy = p.y - p.py, dz = p.z - p.pz;
    const length = Math.hypot(dx, dy, dz), r = p.radius;
    const phase = (p.seed & 255) + tick * 2.39996;
    const spacing = (lite ? 1.16 : 1.02) * r;
    const emitK = p.secondary ? fragmentWakeEmit(p) : 1;
    if (p.secondary) {
      if (p.dark || p.wakeSealed || emitK <= 0.005) return;
      const fragLife = fragmentWakeLife(p, WAKE_SECONDARY_LIFE);
      const puffR = Math.max(r * (.92 + .30 * emitK), 1.4);
      const gap = Math.max(puffR * .78, lite ? 5 : 3.2);
      const alpha = (.12 + .68 * p.heat) * emitK;
      p.wake = (p.wake ?? 0);
      while (p.wake < length) {
        const f = p.wake / length, a = phase + 2.1*f, c = Math.cos(a), s = Math.sin(a);
        reserveTrails(1);
        emit(WAKE, p.px + dx*f, p.py + dy*f, p.pz + dz*f, 0, .8 + s*.12, 0,
          puffR * (1 + .14 * c), fragLife + 3*s, alpha);
        p.wake += gap;
      }
      p.wake -= length;
      if (final && !p.dark) {
        reserveTrails(1);
        emit(WAKE, p.x, p.y + r, p.z, 0, .8, 0, puffR, fragLife, alpha);
      }
    } else {
      // Carry remaining metres across ticks even as ablation changes radius.
      while (p.wake < length) {
        const f = p.wake / length, a = phase + 1.7*f;
        const c = Math.cos(a), s = Math.sin(a);
        reserveTrails(1);
        emit(WAKE, p.px + dx*f, p.py + dy*f, p.pz + dz*f,
          0, 1.7 + .12*s, 0, r*(1.64 + .06*c),
          WAKE_LIFE + 2*s, .48 + .43*p.heat);
        p.wake += spacing;
      }
      p.wake -= length;
    }
    if (p.secondary && (emitK < .12 || (tick + p.seed) % (lite ? 12 : 6))) return;
    // Option 2: Pre-impact Mach-cone ground-track slap — when the descending primary
    // meteor drops below 300 m over Jakarta, its supersonic bow shock kicks street
    // dust laterally off avenues & rooftops directly along the flight track!
    if (!p.secondary && !final) {
      const gy = ctx.getGroundY(p.x, p.z);
      const alt = p.y - gy;
      if (alt > 8 && alt < 300 && !sim.terrain?.waterAt?.(p.x, p.z)) {
        p.slap = (p.slap ?? 0) + length;
        const stepM = lite ? 52 : 30;
        if (p.slap >= stepM) {
          p.slap -= stepM;
          const hv = Math.hypot(p.vx, p.vz) || 1;
          const hx = p.vx / hv, hz = p.vz / hv, pxSide = -hz, pzSide = hx;
          const prox = 1 - alt / 300;
          const spread = (8 + alt * .22) * (.7 + .5 * (p.radius / 20));
          for (const side of [-1, 1]) {
            const sx = p.x + pxSide * side * spread * .55, sz = p.z + pzSide * side * spread * .55;
            if (sim.terrain?.waterAt?.(sx, sz)) continue;
            const sgy = ctx.getGroundY(sx, sz);
            const vLat = (14 + 18 * prox) * (.75 + .35 * Math.abs(Math.sin(phase + side)));
            const dPuff = emit(DUST, sx, sgy + 1.8, sz,
              pxSide * side * vLat + hx * vLat * .42, 2.2 + 3.2 * prox, pzSide * side * vLat + hz * vLat * .42,
              Math.max(4.5, r * (.55 + .45 * prox)), 2.8 + 1.8 * prox, (.38 + .32 * prox) * (ctx.REDUCED ? .5 : 1));
            if (dPuff) dPuff.machSlap = true;
          }
        }
      }
    }
    const n = p.secondary ? 1 : Math.min(5, Math.max(1, Math.ceil(length / (r * 1.4))));
    for (let i = 0; i < n; i++) {
      const t = i / n, a = phase + 1.7 * i, c = Math.cos(a), s = Math.sin(a);
      const x = p.px + dx * t, y = p.py + dy * t, z = p.pz + dz * t;
      emit(SPARK, x + c * r, y + s * r, z + s * r, p.vx * 0.45 + 13 * c,
        p.vy * 0.45 + 12 * s, p.vz * 0.45 + 13 * s, 0.095 * r, 0.45 + 0.23 * c, p.heat);
    }
  }

  // Restrained low smoulder haze inside the crater floor: thin enough to reveal
  // the scorched fractured bowl while drifting over the rim as the bed cools.
  function haze(v) {
    const fuel = 1 - v.age / v.life;
    v.next = v.age + (lite ? 1.6 : 1.05) + .6 * v.seed;
    const a = v.age * 1.7 + v.seed * TAU, d = v.spread * Math.sqrt((v.age * .37 + v.seed) % 1);
    const x = v.cx + Math.cos(a) * d, z = v.cz + Math.sin(a) * d;
    if (sim.terrain?.waterAt(x, z)) return;
    const p = emit(DUST, x, ctx.getGroundY(x, z) + v.radius * .28, z, v.wx * .18, .22, v.wz * .18,
      v.radius * (.68 + .28 * fuel), 28 + 10 * v.seed, (.22 + .24 * fuel) * (1 - .5 * v.rain));
    if (p) { p.haze = 1; p.cx = v.cx; p.cz = v.cz; p.spread = v.spread; }
  }

  function seedMeteorDust(e, lastWave, sheet) {
    const samples = meteorDustPlan(e,lite);
    reserveClouds(samples.length);
    for (const s of samples) {
      const p = emit(DUST,e.x,e.y,e.z,s.dx,s.height,s.dz,s.radius,sheet.life,
        s.density * (ctx.REDUCED ? .58 : 1));
      if (!p) break;
      p.sheet = sheet;
      p.sweep = p.event = e; p.lastWave = lastWave;
      p.next = s.span; p.heat = s.heat;
      p.birthX = e.x; p.birthY = e.y; p.birthZ = e.z;
      p.coarse = false;
    }
  }

  const columns = [];
  const scarU = craterUniforms(ctx);

  function step(dt) {
    writeScars(scarU, sim);
    tick++;
    for (let i=columns.length-1; i>=0; i--) {
      const c = columns[i], t = sim.time-c.e.time;
      if (t >= c.e.lifetime) columns.splice(i,1);
      else advanceColumn(c,t,dt,tick,weather,windShear);
    }
    wake.step();
    if (exposed.size && tick % 60 === 0) spread();
    if (massFires.length && tick % 4 === 0) stepMassFires();
    for (let i = fronts.live.length - 1; i >= 0; i--) {
      const f = fronts.live[i], e = f.event, radius = sim.wave(e);
      if (f.lastWave) advanceLastWave(f.lastWave, sim.time);

      if (radius >= e.reach) {
        if (!f.lastWave || f.lastWave.done) fronts.remove(i);
        continue;
      }
      if (radius < e.crater || radius < f.next || e.secondary) continue;
      f.next = radius + e.reach * .054;
      // Humid air behind the front briefly condenses into a Wilson shell.
      const wilson = e.reach * (e.nuclear ? .62 : .42);
      if (!f.sheet && !e.nuclear && !e.water && radius < wilson && !ctx.REDUCED) {
        for (let j = 0; j < (lite ? 5 : 11); j++) {
          const a = j * 2.39996 + tick * .7, el = .25 + .9 * ((j * .618) % 1);
          const dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el);
          emit(MIST, e.x + dx * radius, ctx.getGroundY(e.x, e.z) + Math.sin(el) * radius * .8, e.z + dz * radius,
            dx * 9, 2, dz * 9, radius * .16, 1.1 + .5 * ((j * .37) % 1), .7 * (1 - radius / wilson));
        }
      }
      // Primary dry meteor dust comes from the contact and advects. The
      // front never sprays a second field into existence on distant roads.
      if ((e.nuclear && !e.water) || f.sheet) continue;
      for (let j = 0; j < (lite ? 7 : 15); j++) {
        const a = j * 2.39996 + tick, dx = Math.cos(a), dz = Math.sin(a);
        const x = e.x + dx * radius, z = e.z + dz * radius;
        const water = sim.terrain?.waterY?.(x, z);
        emit(water != null || e.water ? MIST : DUST, x, water ?? ctx.getGroundY(x, z), z, dx * 12, 4, dz * 12,
          Math.sqrt(e.reach) * 1.04, e.water ? 3.2 : 5.6, .96 * (1 - .73 * radius / e.reach));
      }
    }
    for (let i = vents.live.length - 1; i >= 0; i--) {
      const v = vents.live[i];
      v.age += dt;
      if (v.age >= v.life) { vents.remove(i); continue; }
      if (v.age < v.next) continue;
      if (v.haze) { weather(v); haze(v); continue; }
      // Slowly shifting updrafts feed each crater vent with organic pulsing surges.
      const angle = TAU * v.seed + (.34 + .28 * v.tier) * v.age + .45 * Math.sin(v.age * (.65 + .35 * v.seed) + v.seed * 17);
      const spread = v.spread * (1 - .42 * v.age / v.life);
      v.x = v.cx + Math.cos(angle) * spread;
      v.z = v.cz + Math.sin(angle) * spread;
      weather(v);
      const fuel = Math.sqrt(1 - v.age / v.life);
      const surge = .84 + .32 * Math.sin(v.age * (1.1 + .7 * v.seed) + v.seed * 11);
      v.next = v.age + ((.46 + .34 * v.seed) * (v.cadence || 1)) / (.48 + fuel);
      // Brief molten crater-bed flare inside the core bowl while the melt cools (<8s, gone by 13s).
      const water = sim.terrain?.waterY?.(v.x, v.z);
      if (water == null && v.age < 8 && v.rain < .55 && v.tier === 0) {
        const lift = 1 - v.age / 8;
        emit(FIREBALL, v.x, ctx.getGroundY(v.x,v.z) + v.radius * .55, v.z,
          0, 5 + v.radius*1.2, 0, v.radius*(.75 + .45*lift),
          2.0 + 1.4*lift, lift*(ctx.REDUCED ? .20 : .58));
      }
      const steam = water != null || v.rain > .55;
      reserveClouds(1);
      const sK = v.sizeK || 0;
      // Launch gently from the crater mouth so real thermal buoyancy accelerates the plume upward.
      const baseVy = (v.tier === 0 ? (2.6 + 1.8 * sK) : v.tier === 1 ? (1.9 + 1.3 * sK) : (1.2 + .9 * sK))
        + (.75 + .35 * (2 - v.tier)) * Math.sqrt(v.radius) * fuel * surge;
      const puffLife = steam ? (16 + 8 * v.seed) : (v.plumeLife || 36) * (.88 + .26 * surge);
      // Inherit real ambient wind right out of the crater lip so big plumes bend downwind naturally.
      const initWindK = .36 + .22 * v.tier;
      const plume = emit(steam ? MIST : SMOKE, v.x, water ?? ctx.getGroundY(v.x,v.z), v.z,
        v.wx * initWindK, baseVy, v.wz * initWindK,
        v.radius * (.90 + .40 * fuel * surge), puffLife, (lite ? .82 : .70) * fuel * (v.tier === 0 ? 1.12 : v.tier === 1 ? .96 : .84));
      if (plume) {
        plume.vent = true;
        plume.tier = v.tier;
        plume.sizeK = sK;
        plume.capH = v.capH || 140;
        plume.windScale = v.windScale || 1;
        plume.heat = fuel * (steam ? .42 : (v.buoy || 1.1) * surge);
        // Only core vents (tier 0) converge slightly; rim/lip vents stay anchored on the broken crater ring!
        plume.cx = v.tier === 0 ? (v.x - v.cx) : 0;
        plume.cz = v.tier === 0 ? (v.z - v.cz) : 0;
        plume.spread = Math.max(4.5, v.radius * (v.tier === 0 ? 1.8 : 1.2));
      }
    }
    for (let i = clouds.live.length - 1; i >= 0; i--) {
      const p = clouds.live[i];
      if (p.kind === CROWN) {
        p.age += dt;
        if (p.age >= p.life) clouds.remove(i);
        else circulate(p, dt, tick, weather, windShear, ctx.REDUCED);
        continue;
      }
      if (((tick + p.slot) & 7) === 0) weather(p);
      if (p.kind === FIREBALL && p.next > 0) {
        p.next -= dt;
        if (p.next > 0) continue;
        p.intensity = ctx.REDUCED ? .4 : 1;
      }
      const sheet = p.sheet;
      if (sheet) {
        if (sheet.time !== sim.time) advanceDustSheet(sheet, sim.time);
        if (sheet.phase === 1) { clouds.remove(i); continue; }
        if (p.rain > 0) p.intensity *= Math.exp(-dt * p.rain * .15);
      }
      if (sheet && p.event) {
        p.age += dt;
        // Violent pressure-driven radial surge out of ground zero that decelerates
        // smoothly under air drag while preserving realistic rooftop drop trajectories.
        const u = saturate(p.age / p.next), spread = u * (1.85 - .85 * u);
        p.x = p.event.x + p.vx * spread;
        p.z = p.event.z + p.vz * spread;
        if (sim.inside && !sim.inside(p.x, p.z)) { clouds.remove(i); continue; }
        const terrain = sim.terrain?.waterY?.(p.x,p.z) ?? ctx.getGroundY(p.x,p.z);
        const fall = saturate(spread * 2.2);
        const offset = (1-fall)**2 * (p.event.y - terrain);
        const arch = 4*u*(1-u);
        p.y = terrain + Math.max(0,offset) + p.radius*.12*spread + p.vy*arch*arch;
        p.cx = p.x; p.cz = p.z; // air texture reference once motion turns downwind
        if (u === 1) {
          p.event = null;
          p.vx = p.vz = p.vy = 0;
          p.next = p.age;
        }
        continue;
      }
      p.age += sheet ? dt : dt * (1 + p.rain * (p.kind === WAKE ? .38 : 1.5));
      if (!sheet && p.age >= p.life) { clouds.remove(i); continue; }
      const old = sheet ? sheet.phase : p.age / p.life;
      // Suspended grit gradually entrains in the weather, retaining its
      // velocity through the trailing roll. No instantaneous wind handoff.
      const mix = sheet ? saturate((p.age - p.next - .35) / 3.8) : 0;
      const drift = mix * mix * (3 - 2 * mix);
      const k = sheet ? -Math.expm1(-dt * (.82 + drift * .35))
        : dt * (p.kind === DUST ? .9 : p.kind === WAKE ? WAKE_RESPONSE : .55) * (1 + 1.6 * old);
      const rise = p.kind === SMOKE ? 2.6 : p.kind === WAKE ? .25 : p.kind === MIST ? 0.4 : p.haze ? .02 : 0.1;
      const h = Math.max(0, p.y - (p.kind === WAKE ? 0 : ctx.getGroundY(p.x, p.z)));
      // The rising jet entrains air over several source radii. Ground dust
      // stays sheltered until lofted. The sky wake keeps its own response.
      let coupling = 1;
      if (p.vent) {
        // Real bent-over plume wind entrainment: couples quickly to ambient wind
        // right above the crater rim and accelerates into upper wind shear near capH.
        const ws = 1 + ((p.windScale || 1) - 1) * saturate((p.age - 2.0) / 5.5);
        const capFrac = saturate(h / Math.max(18, (p.capH || 140) * .38));
        coupling = (.46 + .54 * capFrac) * ws * (1 + .22 * saturate(h / Math.max(30, p.capH || 140)));
      }
      else if (p.kind === FIREBALL) coupling = .12 * old;
      else if (p.coarse) coupling = .065 * saturate(h / p.radius);
      else if (sheet) coupling = drift * (.74 + .26 * saturate(h / 8));
      else if (p.kind === DUST && !p.haze) coupling = (.12 + .88*saturate(h/10)) * saturate(p.age/1.8);
      else if (p.kind === SMOKE || p.kind === MIST) coupling = saturate(p.age/2.4);
      const shear = windShear(h) * coupling;
      let tx = p.wx * shear, tz = p.wz * shear;
      if (p.vent && h > 4) {
        // Altitude-dependent Ekman wind veer bends rising columns smoothly downwind.
        const veer = (.22 + .18 * (p.sizeK || 0) + .12 * (p.seed - .5)) * saturate(h / Math.max(45, (p.capH || 140) * .85));
        const cv = Math.cos(veer), sv = Math.sin(veer);
        const vx0 = tx, vz0 = tz;
        tx = vx0 * cv - vz0 * sv;
        tz = vx0 * sv + vz0 * cv;
      }
      // Only entrained smoke follows the passing gust. Ballistic ejecta
      // and the advancing dust skirt already carry their own launch impulse.
      if ((p.kind === WAKE || p.vent || (p.kind === DUST && !p.haze && !p.sweep && sim.ledger.zones?.length)) && h < 100 && sim.field) {
        sim.field(p.x, p.z, blast);
        const impulse = (1 - h/100) * (p.kind === DUST && !blast.surfaceWind ? 0 : 22);
        tx += impulse * blast.wx;
        tz += impulse * blast.wz;
      }
      if (p.sweep) {
        meteorDustWind(p.sweep, p.x, p.z, sim.time, sweepWind, p.lastWave);
        // Contact wind acts only near the ground. Local weather takes
        // over as the fines lift out of the gust.
        const slip = 1 - saturate(h / 15);
        tx += slip * sweepWind.x;
        tz += slip * sweepWind.z;
      }
      let swirl = p.sweep ? .8 : coupling;
      if (p.haze) {
        // The bowl is sheltered: only a fraction of the wind reaches the floor,
        // and the rim turns back anything drifting past it.
        // As the floor cools the bowl stops holding it: the fine haze lifts over
        // the rim and drains downwind until it is gone.
        const release = p.coarse ? 0 : saturate((old - .35) / .4);
        const ox = p.x - p.cx, oz = p.z - p.cz, o = Math.hypot(ox, oz), back = Math.max(0, o - p.spread) * .25 * (1 - release);
        tx = tx * (.15 + .85 * release) - (o ? ox / o * back : 0);
        tz = tz * (.15 + .85 * release) - (o ? oz / o * back : 0);
        swirl *= .4;
      }
      curlNoise(p.x, p.z, sim.time, (p.sweep ? .6 : 0) + swirl * (.06 + .18 * Math.hypot(p.wx, p.wz)), eddy);
      p.vx += k * (tx + eddy[0] - p.vx);
      p.vz += k * (tz + eddy[1] - p.vz);
      if (sheet) {
        // The passing roll lifts the fines. Entrained warm air then carries
        // both layers upward against drag, cooling as it mixes with rain/air.
        const roll = p.sweep ? sweepWind.roll * (2.8 + .18 * p.radius) : 0;
        const buoyancy = 9.81 * p.heat / (1 + p.heat);
        const drag = .32 + .035 * Math.abs(p.vy);
        p.vy += dt * (roll + drift * (buoyancy - .09 - .25 * p.rain) - drag * p.vy);
        p.heat *= Math.exp(-dt * (.072 + .012 * Math.abs(p.vy) + .28 * p.rain));
      } else if (p.heat > 0) {
        // Buoyant acceleration from excess temperature, capped smoothly at the
        // vent's neutral buoyancy ceiling (capH) so smoke levels out & shears downwind.
        const drag = (p.vent ? .092 : .063) / Math.max(1, Math.sqrt(p.radius));
        const headroom = p.vent ? saturate(1 - h / Math.max(24, p.capH || 140)) : 1;
        const levelDamp = p.vent ? .42 * (1 - headroom) * p.vy : 0;
        p.vy += dt * (9.81 * p.heat * headroom / (1 + p.heat) - drag * p.vy * Math.abs(p.vy) - levelDamp);
        p.heat *= Math.exp(-dt * ((p.vent ? .115 : .075) + (p.vent ? .012 : .012) * Math.abs(p.vy) + .28 * p.rain));
      } else {
        // Cool dust settles out (sedimentation); cool smoke drifts level.
        const settle = p.coarse ? -(1.8 + 2*p.seed) * (1 + p.rain) : p.kind === DUST && !p.haze ? -.35 * old : 0;
        p.vy += k * (rise * (1 - old) + settle - p.vy);
      }
      if (p.vent && p.tier === 0 && (p.cx || p.cz)) {
        // Only central core plumes converge gently into the throat; rim plumes stay on the broken rim!
        const mix = -Math.expm1(-Math.max(0, p.vy) * dt / p.spread);
        p.x -= p.cx * mix; p.z -= p.cz * mix;
        p.cx *= 1 - mix; p.cz *= 1 - mix;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.kind !== WAKE && sim.inside && !sim.inside(p.x, p.z)) { clouds.remove(i); continue; }
      if (p.kind === DUST || p.kind === SURGE) {
        const ground = (sheet ? sim.terrain?.waterY?.(p.x,p.z) : null) ?? ctx.getGroundY(p.x, p.z);
        if (p.y <= ground) {
          p.y = ground;
          if (p.coarse) {
            p.vx = p.vy = p.vz = 0;
            p.intensity *= Math.exp(-dt * (p.haze ? .12 : .85));
          }
        }
      }
    }
    for (let i = motes.live.length - 1; i >= 0; i--) {
      const p = motes.live[i];
      p.age += dt;
      if (p.age >= p.life) { motes.remove(i); continue; }
      p.vy -= 9.81 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (sim.inside && !sim.inside(p.x, p.z)) { motes.remove(i); continue; }
    }
    for (let i = fires.live.length - 1; i >= 0; i--) {
      const p = fires.live[i];
      if (((tick + p.slot) & 7) === 0) {
        weather(p);
        p.y = sim.ledger.entities?.get(p.entityId)?.cutY ?? ctx.getGroundY(p.x, p.z);
      }
      p.age += dt * (1 + p.rain * 5);
      if (p.age >= p.life) { fires.remove(i); continue; }
      p.intensity = saturate(1.55 * (1 - p.age / p.life)) * (1 - p.rain * 0.65);
      if (p.next > p.age) continue;
      const a = p.seed * TAU + p.age * 4, r = p.radius;
      p.next = p.age + (0.68 + p.seed * 0.41) * (1 + 5 * p.rain) / (0.3 + p.intensity);
      // Fuel-authentic fire smoke: vehicle wrecks emit thick dark low oil/diesel plumes,
      // tree & building fires emit buoyant billowing ash & sparks that bend in wind.
      const isVeh = p.fuelKind === 'vehicle';
      const isTree = p.fuelKind === 'tree';
      const s = emit(SMOKE, p.x, p.y + r * (isVeh ? .95 : 1.44), p.z, p.wx * .16 + Math.sin(a), isVeh ? 4.8 : isTree ? 6.2 : 7.2, p.wz * .16 + Math.cos(a),
        r * (isVeh ? 1.15 : isTree ? 1.08 : .98), (isVeh ? 18 : 24) + p.seed * 11, p.intensity * (isVeh ? .92 : .82));
      if (s) s.heat = (isVeh ? .34 : .52) * p.intensity * (1 - p.rain * .6);
      emit(SPARK, p.x, p.y + r, p.z, p.wx * 0.35, 9 + r, p.wz * 0.35, r * 0.065, 1.17, p.intensity);
    }
    for (const p of sim.projectiles) trail(p);
    wakeVolume.step(dt);
    meteorField.step();
  }

  function render(alpha = 1) {
    wake.render();
    const hideWake = wakeVolume.render(alpha);
    meteorField.render();
    view.render(sim, alpha, clouds.live, motes.live, fires.live, fronts.live, hideWake);
  }
  function reset() {
    tick = serial = 0;
    columns.length = 0;
    wake.reset();
    wakeVolume.reset();
    meteorField.reset();
    burning.clear();
    exposed.clear();
    clouds.reset(); trails.reset(); motes.reset(); fires.reset(); fronts.reset(); vents.reset(); massFires.length = 0;
    scarU.uScarCount.value = 0;
    view.reset();
  }
  scope.trackCleanup(() => { reset(); root.removeFromParent(); });
  function stats() {
    let spray = 0;
    for (const p of motes.live) if (p.kind === SPRAY) spray++;
    return {
      particles: clouds.live.length + motes.live.length + fires.live.length,
      capacity, trailSlots: trails.capacity, trails: trails.count, smoke: clouds.live.length, sparks: motes.live.length - spray, spray, fires: fires.live.length,
      fronts: fronts.live.length, vents: vents.live.length,
    };
  }
  // A body removed on contact still owes its last segment of wake.
  function landed(p) { trail(p, true); }
  function lastWave(e) {
    for (const f of fronts.live) if (f.event === e) return f.lastWave;
  }
  // Publish up to 3 active crater plume shadow descriptors (zero-alloc) so GRADE
  // casts real directional sun shadows matching each crater's size & wind bend.
  const _plumeSeen = [];
  function writePlumeShadows(outA, outB) {
    if (!outA || !outB) return 0;
    let n = 0;
    _plumeSeen.length = 0;
    for (let i = vents.live.length - 1; i >= 0 && n < outA.length; i--) {
      const v = vents.live[i];
      if (v.haze || v.tier !== 0) continue;
      let dup = false;
      for (let j = 0; j < _plumeSeen.length; j++) {
        const o = _plumeSeen[j];
        if (Math.hypot(o.cx - v.cx, o.cz - v.cz) < 18) { dup = true; break; }
      }
      if (dup) continue;
      _plumeSeen.push(v);
      const y0 = ctx.getGroundY(v.cx, v.cz);
      const fuel = Math.sqrt(Math.max(0, 1 - v.age / Math.max(1, v.life)));
      const grow = saturate(v.age / 4.2);
      const sK = v.sizeK || 0;
      const baseR = Math.max(5.5, v.radius * (1.85 + 0.55 * sK));
      const topH = Math.max(24, (v.capH || 120) * (0.42 + 0.58 * grow));
      const wSpd = Math.hypot(v.wx || 0, v.wz || 0);
      const driftLen = Math.min(420, (v.plumeLife || 26) * Math.max(1.5, wSpd * (v.windScale || 1.4)) * 0.78 * grow);
      const ux = wSpd > 1e-3 ? v.wx / wSpd : 1, uz = wSpd > 1e-3 ? v.wz / wSpd : 0;
      outA[n].set(v.cx, y0, v.cz, baseR);
      outB[n].set(ux * driftLen, uz * driftLen, topH, fuel * grow * (0.58 + 0.34 * sK));
      n++;
    }
    return n;
  }
  // 3-tier colossal water splash when a Tripod foot slams into or lifts out of canals, rivers, or fountains.
  // Reuses existing MIST & SPRAY sprite pools (zero new shaders or draw calls).
  function footWaterSplash(contact, scale = 1.0) {
    if (!contact || !Number.isFinite(contact.x + contact.z)) return 0;
    const rand = rng(((contact.seed ?? 1) ^ Math.imul((contact.leg | 0) + 1, 0x9e3779b1) ^ Math.round((contact.time ?? sim.time) * 60)) >>> 0);
    const padR = Math.max(4, contact.padR || 12) * scale;
    const wy = Number.isFinite(contact.waterY) ? contact.waterY : (sim.terrain?.waterY?.(contact.x, contact.z) ?? contact.y ?? 0);
    const loadK = Math.max(0.35, Math.min(1.2, (contact.loadK ?? 0.7) * scale));
    const nCrown = Math.ceil((lite ? 14 : 28) * Math.min(1.25, scale));
    let emitted = 0;
    // 1) Central surging geyser plume
    for (let i = 0; i < Math.ceil(nCrown * 0.38); i++) {
      const a = i * 2.39996 + rand() * 0.4;
      const r = padR * rand() * 0.42;
      const vy = (14 + rand() * 20) * Math.sqrt(padR / 10) * loadK;
      const vr = (2 + rand() * 5) * Math.sqrt(padR / 10);
      emit(MIST, contact.x + Math.cos(a) * r, wy + 0.5, contact.z + Math.sin(a) * r,
        Math.cos(a) * vr, vy, Math.sin(a) * vr, padR * (0.28 + rand() * 0.28), 2.4 + rand() * 1.8, 0.94);
      emitted++;
    }
    // 2) 360-deg radial splash crown droplets + expanding white foam mist collar
    for (let i = 0; i < nCrown; i++) {
      const a = (i / nCrown) * TAU + (rand() - 0.5) * 0.22;
      const dx = Math.cos(a), dz = Math.sin(a);
      const r = padR * (0.55 + rand() * 0.48);
      const vOut = (11 + rand() * 16) * Math.sqrt(padR / 10) * loadK;
      const vUp = (9 + rand() * 14) * Math.sqrt(padR / 10) * loadK;
      emit(MIST, contact.x + dx * r, wy + 0.35, contact.z + dz * r,
        dx * vOut * 0.72, vUp * 0.38, dz * vOut * 0.72, padR * (0.32 + rand() * 0.34), 2.8 + rand() * 2.1, 0.86);
      for (let j = 0; j < (lite ? 2 : 3); j++) {
        const da = a + (rand() - 0.5) * 0.25;
        const sv = vOut * (0.75 + rand() * 0.75);
        const svy = vUp * (0.85 + rand() * 1.15);
        emit(SPRAY, contact.x + dx * r, wy + 0.8, contact.z + dz * r,
          Math.cos(da) * sv, svy, Math.sin(da) * sv, padR * (0.045 + rand() * 0.055),
          Math.min(3.2, (svy / 5.5) + 0.6 + rand() * 0.8), 1.0);
        emitted++;
      }
      emitted++;
    }
    return emitted;
  }

  // Lightweight wind-advected lingering dust/smoke vent (20-36 s) for closed rift craters & fallen tripod carcasses.
  // Uses tier=2 so it never emits molten meteor fireballs or heavy dark crater-column shadows.
  function spawnResidualVent(x, z, radius = 12, life = 26, seed = 1) {
    if (!Number.isFinite(x + z) || (sim.inside && !sim.inside(x, z))) return null;
    if (sim.terrain?.waterAt?.(x, z)) return null;
    const v = vents.add();
    if (!v) return null;
    const sFrac = ((seed >>> 0) % 1000) / 1000;
    v.haze = 0;
    v.tier = 2;
    v.x = v.cx = x;
    v.z = v.cz = z;
    v.spread = Math.max(4, radius * 0.42);
    v.radius = Math.max(4.5, radius * 0.40);
    v.life = Math.max(12, Math.min(48, life));
    v.next = 0.9 + sFrac * 1.6;
    v.seed = sFrac;
    v.sizeK = 0.28;
    v.plumeLife = 15 + sFrac * 7;
    v.buoy = 0.48;
    v.windScale = 1.75;
    v.cadence = 2.35;
    v.capH = 52;
    weather(v);
    return v;
  }

  return { launch, airburst, burnout, impact, damage, billow, landed, lastWave, writePlumeShadows, igniteFuel, emitSparks, footWaterSplash, spawnResidualVent, step, render, reset, dispose: scope.dispose, stats, dustAt: wake.densityAt,
    startAlienFluid: rift => meteorField.startAlien?.(rift),
    syncAlienFluid: rift => meteorField.syncAlien?.(rift),
    reboundAlienFluid: ev => meteorField.reboundAlien?.(ev),
    stopAlienFluid: id => meteorField.stopAlien?.(id),
    footContactFluid: contact => meteorField.footContact?.(contact),
    injectFluidBurst: burst => meteorField.injectBurst?.(burst),
    // Probes: the GPU dust solver's targets and slots (read-only).
    fluid: meteorField.debug };
}

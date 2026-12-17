import { Vector3 } from 'three';
import { craterUniforms } from './crater-shader.js';
import { meteorCap } from './meteor.js';
import { arrival, impactEnergy, nuclearProfile, sizeOf } from './energy.js';
import { COLUMNS } from './nuclear-cloud.js';

// vec4 slots per raymarched mushroom in uMush (see post/dust-wake.js).
export const MUSH_STRIDE = 11;

// Seismic camera response, tuned per strike size (gameplay feel, not
// seismology). s = 0 kecil .. 1 raksasa. A small strike is a sharp, fast
// rattle; a giant one is a vertical hammer, a moment of lost balance (roll
// and pitch with inertia), then a heavy low tremor that settles in layers.
export function seismicProfile(e) {
  const s = sizeOf(e);
  return {
    s,
    amp: .0074 + .025 * s ** .75,                   // peak share of the view: ~.85% / 2.4% / 3.7%
    roll: (.2 + .85 * s ** .8) * Math.PI / 180,     // .2 / .55 / 1.05 degrees
    tremor: 2.5 + 7.5 * s ** .9,                    // seconds: 2.5 / 5.5 / 10
    freq: 13 - 9.5 * s ** .6,                       // Hz: 13 / 7.9 / 3.5
    sway: 1.7 - 1 * s,                              // body sway of the roll, Hz
    after: s < .2 ? [] : s < .7 ? [.42] : [.3, .55, .78], // secondary tremors, share of tremor
  };
}

// Displacement as shares of the visible span (a: right, b: up) plus roll and
// pitch in radians, at `age` seconds after contact and `dist` metres away.
export function shakeAt(age, dist, e) {
  const P = seismicProfile(e);
  const near = Math.exp(-1.2 * dist / e.reach);
  // The ground wave outruns the air: it leads the pressure front by a margin
  // that grows with distance.
  const air = age - arrival(e, dist), ground = e.nuclear ? air : age - Math.min(arrival(e, dist), dist / (e.speed * 6));
  let a = 0, b = 0, roll = 0, pitch = 0;
  if (ground > 0) {
    const u = ground, w = 2 * Math.PI * P.freq;
    // 1. Vertical hammer: one damped stroke, heavier and slower when big.
    const hw = w * (.55 - .2 * P.s), zeta = .35 - .17 * P.s;
    b -= P.amp * Math.exp(-zeta * hw * u) * Math.sin(hw * u);
    // 2. Lost balance: roll and pitch build with inertia, sway, then decay.
    const sw = 2 * Math.PI * P.sway, build = 1 - Math.exp(-u * (9 - 6 * P.s));
    const rd = Math.exp(-u / (.35 + .5 * P.tremor * P.s + .25));
    roll += P.roll * build * rd * Math.sin(sw * u + .4);
    pitch += .45 * P.roll * build * rd * Math.sin(sw * 1.37 * u + 1.9);
    // 3. Tremor: two incommensurate partials, so it never reads as a loop.
    // Small strikes recover fast; big ones settle progressively.
    const env = Math.min(1, u * (14 - 10 * P.s)) * Math.exp(-u * 2.3 / P.tremor);
    a += .55 * P.amp * env * (Math.sin(w * u) + .45 * Math.sin(w * 1.618 * u + 1.1));
    b -= .3 * P.amp * env * Math.sin(w * .79 * u);
    // 4. Secondary tremors: slumping rock and collapsing ground nearby.
    for (const k of P.after) {
      const v = u - k * P.tremor;
      if (v <= 0) continue;
      const g = .32 * P.amp * Math.min(1, v * 6) * Math.exp(-v * 2.2) * (1 - .3 * k);
      a += g * Math.sin(w * .8 * v + k * 7);
      b += .6 * g * Math.sin(w * .62 * v + k * 3);
      roll += .25 * P.roll * Math.exp(-v * 1.6) * Math.min(1, v * 6) * Math.sin(sw * v + k);
    }
  }
  if (air > 0) {
    // The pressure front: a short horizontal shove when it crosses the view.
    const j = P.amp * .8 * Math.exp(-air * (6 - 3 * P.s));
    a += j * Math.sin((40 - 22 * P.s) * air);
    b -= .4 * j * Math.sin((31 - 15 * P.s) * air);
  }
  return { a: a * near, b: b * near, roll: roll * near, pitch: pitch * near };
}

export const TREMOR_SLOTS = 6;
export const EXT_FLASH_SLOTS = 2;
const TREMOR_KIND = { generic: 0, lightning: 1, footfall: 2, heave: 3, breach: 4, horn: 5, tremble: 6, impact: 2, rift: 3 };
// [spike, tremble, roll, spikeRate] per kind: tremble is a tight ground buzz with near-zero spike or camera roll.
const TREMOR_SHAPE = [
  [.55, .75, .55, 7], [.28, .55, .04, 16], [.95, .7, .6, 6.5], [.12, .9, .14, 2.2], [.9, .85, 1.0, 4.5], [.08, 1.0, .3, 3], [.06, .95, .04, 10],
];
const TREMOR_CAP = .048, TREMOR_ROLL_CAP = 1.6 * Math.PI / 180;

function hashUnit(seed, k) {
  const s = Math.sin((seed % 100003) * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// Camera tremor for a source at `t` seconds after onset (delay already
// removed). Shares of the visible span (a right, b up) plus roll and pitch in
// radians, before distance falloff. Incommensurate partials keep it from
// looping; the tail eases to exactly zero at 1.25 dur.
export function tremorAt(t, src, out = { a: 0, b: 0, roll: 0, pitch: 0 }) {
  out.a = out.b = out.roll = out.pitch = 0;
  const dur = Math.max(.05, src.dur ?? 1);
  if (!(t >= 0) || t >= dur * 1.25) return out;
  const amp = src.amp ?? 0;
  if (!amp) return out;
  const S = TREMOR_SHAPE[typeof src.kind === 'number' ? src.kind : (TREMOR_KIND[src.kind] ?? 0)] ?? TREMOR_SHAPE[0];
  const seed = (src.seed ?? 0) >>> 0;
  const hz = Math.max(.3, src.hz ?? 6), w = 2 * Math.PI * hz;
  const p1 = 6.283 * hashUnit(seed, 1), p2 = 6.283 * hashUnit(seed, 2), p3 = 6.283 * hashUnit(seed, 3);
  const p4 = 6.283 * hashUnit(seed, 4), p5 = 6.283 * hashUnit(seed, 5), p6 = 6.283 * hashUnit(seed, 6);
  const q = Math.min(1, Math.max(0, (t - .8 * dur) / (.45 * dur)));
  const tail = 1 - q * q * (3 - 2 * q);
  const sr = S[3] + hz * .35;
  const spike = S[0] * amp * Math.exp(-t * sr);
  let b = -spike * Math.sin(w * 1.31 * t + .2);
  let a = .35 * spike * Math.sin(w * 1.93 * t + p1);
  const env = Math.min(1, t * 10) * Math.exp(-t * 2.6 / dur);
  const tr = S[1] * amp * env;
  a += .55 * tr * (Math.sin(w * t + p2) + .45 * Math.sin(w * 1.618 * t + p3) + .22 * Math.sin(w * 2.414 * t + p4));
  b -= .38 * tr * (Math.sin(w * .79 * t + p5) + .35 * Math.sin(w * 1.272 * t + p6));
  const sway = .55 + .45 * Math.min(1, hz / 8);
  const build = 1 - Math.exp(-t * 4.2);
  const rd = Math.exp(-t / (.28 * dur + .2));
  const rk = S[2] * amp * .62 * build * rd;
  out.a = a * tail;
  out.b = b * tail;
  out.roll = rk * Math.sin(2 * Math.PI * sway * t + p3) * tail;
  out.pitch = .5 * rk * Math.sin(2 * Math.PI * sway * 1.37 * t + p5) * tail;
  return out;
}

export function createTremorPool(n = TREMOR_SLOTS) {
  const slots = [];
  for (let i = 0; i < n; i++) slots.push({ on: false, x: 0, y: 0, z: 0, amp: 0, hz: 0, dur: 0, kind: 0, t0: 0, reach: 0, seed: 0 });
  const tmp = { a: 0, b: 0, roll: 0, pitch: 0 };
  let serial = 0;
  function remaining(s, now) { return s.on ? s.amp * Math.max(0, 1 - (now - s.t0) / (s.dur * 1.25)) : -1; }
  function add(src, now) {
    if (!src || !(src.amp > 0) || !(src.dur > 0)) return -1;
    let pick = 0, low = Infinity;
    for (let i = 0; i < n; i++) {
      const r = remaining(slots[i], now);
      if (r < low) { low = r; pick = i; }
    }
    const s = slots[pick];
    s.on = true; s.x = src.x ?? 0; s.y = src.y ?? 0; s.z = src.z ?? 0;
    s.amp = src.amp; s.hz = src.hz ?? 6; s.dur = src.dur;
    s.kind = typeof src.kind === 'number' ? src.kind : (TREMOR_KIND[src.kind] ?? 0);
    s.t0 = now + Math.max(0, src.delay ?? 0);
    s.reach = src.reach > 0 ? src.reach : 600 + 900 * Math.min(1, s.amp / .03);
    s.seed = ((src.seed ?? 0) ^ Math.imul(++serial, 0x9e3779b1) ^ Math.imul(Math.round(s.x) | 0, 73856093) ^ Math.imul(Math.round(s.z) | 0, 19349663)) >>> 0;
    return pick;
  }
  function sample(now, fx, fz, out, scale = 1) {
    out.a = out.b = out.roll = out.pitch = 0;
    for (let i = 0; i < n; i++) {
      const s = slots[i];
      if (!s.on) continue;
      const t = now - s.t0;
      if (t >= s.dur * 1.25 || t < -600) { s.on = false; continue; }
      if (t < 0) continue;
      const near = Math.exp(-1.2 * Math.hypot(fx - s.x, fz - s.z) / s.reach) * scale;
      tremorAt(t, s, tmp);
      out.a += tmp.a * near; out.b += tmp.b * near; out.roll += tmp.roll * near; out.pitch += tmp.pitch * near;
    }
    return out;
  }
  function clear() { for (const s of slots) s.on = false; }
  function active() { let k = 0; for (const s of slots) if (s.on) k++; return k; }
  return { slots, add, sample, clear, active };
}

function capSum(m, t, cap) {
  const L = Math.max(Math.abs(m), cap);
  return Math.max(-L, Math.min(L, m + t));
}

// Visible heights (m) for the launch shot. It opens on the body near the top
// of frame instead of a 2.5-4.4 km establishing view, and closes in so the
// impact and its swept radius fill the screen.
export function launchFrame(altitude, reach, aspect = 16 / 9) {
  const a = Math.min(1, aspect);
  return { wide: 1.05 * altitude, close: Math.max(150, reach * 0.9 / a), track: 1.1 };
}

// Crater glow: the floor stays incandescent for minutes, dimming as it cools.
export const CRATER_GLOW_LIFE = 150;
const LIGHTS = 8;

// Pick the strongest disaster lights for the screen: fires and hot craters,
// ranked by power x reach, discounted by distance from the view focus.
// Writes into fixed arrays; never allocates.
export function gatherLights(sim, focus, out, heat, scratch) {
  let n = 0;
  const push = (x, y, z, reach, power) => {
    if (!(power > .01) || !(reach > 0)) return;
    const score = power * reach / (1 + Math.hypot(x - focus.x, z - focus.z) / 900);
    let i = n < LIGHTS ? n++ : LIGHTS;
    if (i === LIGHTS) { if (score <= scratch[LIGHTS - 1]) return; i = LIGHTS - 1; }
    while (i > 0 && scratch[i - 1] < score) {
      scratch[i] = scratch[i - 1]; heat[i] = heat[i - 1]; out[i].copy(out[i - 1]); i--;
    }
    scratch[i] = score; heat[i] = power; out[i].set(x, y, z, reach);
  };
  for (const f of sim.ledger.fires) push(f.x, f.y + f.radius * 1.4, f.z, f.radius * 5.5, .9 * f.intensity);
  for (const e of sim.ledger.impacts) {
    const age = sim.time - e.time;
    // The rising fireball lights the city and its own smoke from inside.
    const col = e.nuclear && COLUMNS.get(e);
    if (col?.glow > .02) push(col.x, e.y + Math.max(col.span * .5, col.top - col.span * .35), col.z,
      col.span * 2.35 + e.radius * 3, (e.regional ? 2.25 : 1.85) * col.glow ** 1.4);
    if (e.water || age < 0 || age > CRATER_GLOW_LIFE) continue;
    const cool = (1 - age / CRATER_GLOW_LIFE) ** 2;
    push(e.x, e.y + e.crater * .12, e.z, e.crater * (e.secondary ? .7 : 1.15), (e.secondary ? .5 : 1.1) * cool);
  }
  for (let i = n; i < LIGHTS; i++) { out[i].w = 0; heat[i] = 0; }
  return n;
}

// Impact flash: brief white-hot contact flash transitioning into warm
// fireball illumination. Duration, reach and intensity scale distinctly per size.
export function flashAt(e, age) {
  // Thermal flash spike, then the blazing fireball dome's sustained second thermal
  // pulse lighting Jakarta for seconds before buoyant lift-off cools its crust.
  if (e.nuclear && age >= 0 && age < 7.5) {
    const pulse = Math.min(1, Math.max(0, (age - .04) / .38)) ** 2 * Math.exp(-Math.max(0, age - .9) / 3.2);
    return { reach: e.reach * .68, power: (e.regional ? 19 : 13.5) * Math.exp(-age * 3.4) + (e.regional ? 4.8 : 3.4) * pulse * (1 - age / 7.5) };
  }
  if (age < 0 || e.water) return { reach: 0, power: 0 };
  if (e.secondary) {
    if (age > 1.2) return { reach: 0, power: 0 };
    return { reach: e.crater * 2.2 + e.reach * .15, power: 2.2 * Math.exp(-age * 4.8) * (1 - age / 1.2) };
  }
  const s = sizeOf(e);
  // Kinetic hypervelocity contact flash: blinding brief white-gold snap cooling
  // rapidly into glowing crater embers (distinct from nuclear's 7.5s thermal pulse).
  const life = .90 + 1.95 * s;
  if (age > life) return { reach: 0, power: 0 };
  const contact = (5.4 + 8.8 * s) * Math.exp(-age * (6.8 - 2.6 * s));
  const glow = (.75 + 2.15 * s) * Math.min(1, age * 8) * Math.exp(-age * (3.2 - 1.2 * s));
  return {
    reach: e.crater * (2.6 + 1.5 * s) + e.reach * (.22 + .36 * s),
    power: (contact + glow) * (1 - age / life),
  };
}

export function createOptics(ctx, sim) {
  const right = new Vector3(), up = new Vector3();
  const u = ctx.GRADE.uniforms;
  const source = u.uEntryLight.value, front = u.uImpactFront.value, params = u.uImpactParams.value;
  const flow = u.uEntryFlow.value, shells = u.uMeteorShell?.value, impactDir = u.uImpactDir?.value;
  const fireLights = u.uFireLights?.value, fireHeat = u.uFireHeat?.value, flashLight = u.uFlashLight?.value;
  const rank = new Float32Array(LIGHTS + 1);
  let flashEvent = null, airFlash = null;
  const tremors = createTremorPool(TREMOR_SLOTS);
  const shk = { a: 0, b: 0, roll: 0, pitch: 0 }, trem = { a: 0, b: 0, roll: 0, pitch: 0 };
  const extFlash = [];
  for (let i = 0; i < EXT_FLASH_SLOTS; i++) extFlash.push({ x: 0, y: 0, z: 0, reach: 0, k: 0, r: 1, g: .3, b: .6 });
  const extCol = { r: 1, g: 1, b: 1, k: 0 };
  const anomalies = [{ x: 0, z: 0, R: 1, k: 0 }, { x: 0, z: 0, R: 1, k: 0 }];
  function addTremor(src) { return tremors.add(src, sim.time); }
  function setAnomaly(slot, a) {
    const s = anomalies[slot | 0];
    if (!s) return;
    if (!a || !(a.k > 0)) { s.k = 0; return; }
    s.x = a.x ?? 0; s.z = a.z ?? 0; s.R = Math.max(1, a.R ?? 60); s.k = Math.min(1, a.k);
  }
  function setExternalFlash(slot, f) {
    const s = extFlash[slot | 0];
    if (!s) return;
    if (!f || !(f.k > 0)) { s.k = 0; return; }
    s.x = f.x ?? 0; s.y = f.y ?? 0; s.z = f.z ?? 0;
    s.reach = Math.max(1, f.reach ?? 200);
    s.k = f.k;
    const c = f.col;
    if (c) { s.r = c.r ?? c.x ?? c[0] ?? 1; s.g = c.g ?? c.y ?? c[1] ?? 1; s.b = c.b ?? c.z ?? c[2] ?? 1; }
  }
  function mergeExternalFlash() {
    let best = -1, bk = 0;
    for (let i = 0; i < EXT_FLASH_SLOTS; i++) {
      const k = ctx.REDUCED ? Math.min(.35, extFlash[i].k) : extFlash[i].k;
      if (k > bk) { bk = k; best = i; }
    }
    extCol.k = 0;
    if (best < 0 || !(bk > u.uFlashK.value)) { if (u.uFlashTint) u.uFlashTint.value.w = 0; return; }
    const s = extFlash[best];
    flashLight.set(s.x, s.y, s.z, s.reach);
    u.uFlashK.value = bk;
    extCol.r = s.r; extCol.g = s.g; extCol.b = s.b; extCol.k = bk;
    if (u.uFlashTint) u.uFlashTint.value.set(s.r, s.g, s.b, 1);
  }
  function applyShake() {
    const focus = ctx.CAM?.cur;
    if (focus && tremors.active()) tremors.sample(sim.time, focus.x, focus.z, trem, ctx.REDUCED ? .25 : 1);
    else trem.a = trem.b = trem.roll = trem.pitch = 0;
    const a = capSum(shk.a, trem.a, TREMOR_CAP), b = capSum(shk.b, trem.b, TREMOR_CAP);
    const roll = capSum(shk.roll, trem.roll, TREMOR_ROLL_CAP), pitch = capSum(shk.pitch, trem.pitch, TREMOR_ROLL_CAP);
    if ((!a && !b && !roll && !pitch) || !focus) return;
    const cam = ctx.state.cam;
    if (!cam) return;
    const v = cam.position;
    const span = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom
      : 2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(v.x - focus.x, v.y - (ctx.getGroundY?.(focus.x, focus.z) ?? 0), v.z - focus.z);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    v.addScaledVector(right, a * span).addScaledVector(up, b * span);
    // Roll about the view axis, pitch about the camera's own right axis.
    cam.rotateZ(roll);
    cam.rotateX(pitch);
  }
  function render(alpha) {
    shk.a = shk.b = shk.roll = shk.pitch = 0;
    renderMain(alpha);
    applyShake();
  }
  const seis = craterUniforms(ctx);
  const entry = u.uEntryPulse?.value;
  const mEntryPos = ctx.cloudU?.uMeteorEntryPos?.value;
  const mEntryDir = ctx.cloudU?.uMeteorEntryDir?.value;
  const mEntryK = ctx.cloudU?.uMeteorEntryK?.value;
  let entryTime = -Infinity, primary = null, entryEnd = null, cloudBlast = null;
  const entryOrigins = new Map();
  // Active meteor entry smoke trails (up to 3 simultaneous meteors) for directional sun shadows.
  const trailShadows = [];
  function ambientAir() {
    const U = ctx.U, base = U?.uWind?.value;
    const str = U?.uWindMeta?.value?.z ?? base?.z ?? 1;
    const spd = 1.2 + 2.2 * Math.min(2.8, Math.max(0, str));
    const bx = base?.x ?? 1, bz = base?.y ?? 0;
    const bl = Math.hypot(bx, bz) || 1;
    return [bx / bl * spd, bz / bl * spd];
  }
  function launch(p) {
    entryTime = sim.time;
    entry?.set(p.x, p.y, p.z, 0);
    entryOrigins.set(p.id, { x: p.x, y: p.y, z: p.z, size: p.size });
  }
  const pulses = ctx.cloudU?.uAirPulse?.value, power = ctx.cloudU?.uAirPower?.value;
  const born = [-Infinity, -Infinity], shocks = [null,null];
  const plume = ctx.cloudU?.uPlume?.value, plumeTop = ctx.cloudU?.uPlumeTop?.value;
  const active = [], selected = [];
  let mushEvent = null, clearReach = -1;
  function airburst(p) {
    // Overhead airburst flash illuminates clouds & city beneath the breakup.
    airFlash = { x: p.x, y: p.y, z: p.z, time: sim.time, reach: 380 + p.radius * 18, power: 2.2 + p.radius * .16 };
    if (!pulses) return;
    const slot = born[0] <= born[1] ? 0 : 1;
    shocks[slot] = null;
    born[slot] = sim.time;
    pulses[slot].set(p.x, p.y, p.z, 0);
    power.setComponent(slot, (.76 + p.radius / 26) * (ctx.REDUCED ? .32 : 1));
  }
  function clearAir() {
    if (!pulses) return;
    power.set(0, 0);
    born.fill(-Infinity); shocks.fill(null);
    for (const pulse of pulses) pulse.set(0, 0, 0, 0);
  }
  function renderMain(alpha) {
    if (entry) {
      const age = sim.time - entryTime;
      entry.w = !ctx.REDUCED && age < 1.55 ? 343 * age : 0;
    }
    if (pulses) for (let i = 0; i < 2; i++) {
      if (!power.getComponent(i)) continue;
      const age = sim.time - born[i];
      pulses[i].w = shocks[i] ? sim.wave(shocks[i]) : age * 343;
      if (age > 4.6) {
        pulses[i].w = 0;
        power.setComponent(i, 0);
      }
    }
    let p;
    for (let i=sim.projectiles.length-1; i>=0; i--) {
      if (!sim.projectiles[i].secondary) { p=sim.projectiles[i]; break; }
    }
    if (p) {
      const px = p.px + alpha * (p.x - p.px), py = p.py + alpha * (p.y - p.py), pz = p.pz + alpha * (p.z - p.pz);
      source.set(px, py, pz, p.heat * p.radius * (1 + (ctx.REDUCED ? 0 : 1.7 * (p.flare || 0))));
      const spd = Math.max(.01, Math.hypot(p.vx, p.vy, p.vz)), inv = 1 / spd;
      flow.set(p.vx * inv, p.vy * inv, p.vz * inv, ctx.REDUCED ? 0 : p.radius);
      if (mEntryPos && mEntryDir && mEntryK) {
        const eo = entryOrigins.get(p.id);
        const pathLen = eo ? Math.hypot(px - eo.x, py - eo.y, pz - eo.z) : 900;
        const sK = p.size === 'raksasa' ? 1.25 : p.size === 'besar' ? .90 : .58;
        mEntryPos.set(px, py, pz, Math.max(8, p.radius));
        mEntryDir.set(p.vx * inv, p.vy * inv, p.vz * inv, 0);
        mEntryK.set(ctx.REDUCED ? sK * .4 : sK, pathLen, Math.min(1.5, spd / 420), p.heat * (.7 + 1.5 * (p.flare || 0)));
      }
    } else {
      source.w = 0;
      if (mEntryK && entryEnd) {
        const wAge = sim.time - entryEnd.time;
        // As long as the trail sprites live (effects.js WAKE_LIFE).
        if (wAge >= 0 && wAge < 140) {
          mEntryPos.set(entryEnd.x, entryEnd.y, entryEnd.z, entryEnd.r);
          mEntryDir.set(entryEnd.dx, entryEnd.dy, entryEnd.dz, wAge);
          mEntryK.set(entryEnd.sK, entryEnd.len, entryEnd.mach, Math.max(0, entryEnd.glow * Math.exp(-wAge * 3.5)));
        } else {
          entryEnd = null;
          mEntryK.set(0, 0, 0, 0);
        }
      }
    }
    // Feed meteor entry trail & crater plume shadow descriptors to GRADE (0..3 each).
    if (u.uMeteorTrailCount && u.uMeteorTrailA && u.uMeteorTrailB && u.uMeteorTrailC) {
      const [awx, awz] = ambientAir();
      const tA = u.uMeteorTrailA.value, tB = u.uMeteorTrailB.value, tC = u.uMeteorTrailC.value;
      let nt = 0;
      // Include active in-flight primary meteor trail first.
      if (p && nt < tA.length) {
        const eo = entryOrigins.get(p.id);
        const px = p.px + alpha * (p.x - p.px), py = p.py + alpha * (p.y - p.py), pz = p.pz + alpha * (p.z - p.pz);
        const spd = Math.max(.01, Math.hypot(p.vx, p.vy, p.vz));
        const len = eo ? Math.hypot(px - eo.x, py - eo.y, pz - eo.z) + 180 : 900;
        tA[nt].set(px, py, pz, Math.max(7, p.radius * 1.65));
        tB[nt].set(-p.vx / spd, -p.vy / spd, -p.vz / spd, len);
        tC[nt].set(awx * 1.2, awz * 1.2, 0.5, ctx.REDUCED ? 0.45 : 0.85);
        nt++;
      }
      for (let i = trailShadows.length - 1; i >= 0; i--) {
        const tr = trailShadows[i];
        const age = sim.time - tr.time;
        if (age < 0 || age >= 68) { trailShadows.splice(i, 1); continue; }
        if (nt >= tA.length) continue;
        const fade = 1 - Math.max(0, Math.min(1, (age - 22) / 46));
        const effR = Math.sqrt((tr.r * 1.45) ** 2 + 1.6 * age);
        tA[nt].set(tr.x, tr.y, tr.z, effR);
        tB[nt].set(-tr.dx, -tr.dy, -tr.dz, tr.len);
        tC[nt].set(awx * age, awz * age, age, fade * (ctx.REDUCED ? 0.45 : 0.88));
        nt++;
      }
      u.uMeteorTrailCount.value = nt;
    }
    if (u.uMeteorPlumeCount && u.uMeteorPlumeA && u.uMeteorPlumeB) {
      u.uMeteorPlumeCount.value = sim.effects?.writePlumeShadows?.(u.uMeteorPlumeA.value, u.uMeteorPlumeB.value) ?? 0;
    }
    if (shells) {
      const age = sim.time - (primary?.time ?? 0);
      const contact = primary?.size && !primary.nuclear && !primary.water;
      // Track the actual kinetic pressure shell lifecycle across the blast radius:
      // razor-fast whip-crack on kecil (~1.1s), sharp oblique shell on besar (~1.95s),
      // monumental angled shock on raksasa (~3.45s) — visibly snappier than nuclear.
      const domeSpan = contact ? 1.10 + 2.35 * sizeOf(primary) : 1;
      const t = contact ? age / domeSpan : 1;
      const fade = Math.max(0, (t - .18) / .82);
      const gain = t > 0 && t < 1 ? Math.min(1, age * 18) * (1 - fade * fade * (3 - 2 * fade)) : 0;
      const roll = contact && !ctx.REDUCED ? sim.effects?.lastWave?.(primary) : null;
      shells.set(ctx.REDUCED ? 0 : meteorCap(p, sim.time), ctx.REDUCED ? 0 : gain * (sim.profiles?.[primary?.size]?.shockBlur ?? 1),
        roll?.radius ?? 0, roll?.gain ?? 0);
    }
    if (fireLights) {
      const focus = ctx.CAM?.cur ?? { x: 0, z: 0 };
      gatherLights(sim, focus, fireLights, fireHeat, rank);
      const f = flashEvent ? flashAt(flashEvent, sim.time - flashEvent.time) : null;
      const afAge = airFlash ? sim.time - airFlash.time : 99;
      const afPow = airFlash && afAge >= 0 && afAge < .55 ? airFlash.power * Math.exp(-afAge * 7.5) * (1 - afAge / .55) : 0;
      if (f?.power > 0) {
        flashLight.set(flashEvent.x, flashEvent.y + flashEvent.crater * .35, flashEvent.z, f.reach);
        u.uFlashK.value = ctx.REDUCED ? f.power * .3 : f.power;
      } else if (afPow > .05) {
        flashLight.set(airFlash.x, airFlash.y, airFlash.z, airFlash.reach);
        u.uFlashK.value = ctx.REDUCED ? afPow * .3 : afPow;
      } else { flashEvent = null; if (afAge >= .55) airFlash = null; u.uFlashK.value = 0; }
      mergeExternalFlash();
    }
    if (u.uOutages) {
      const slots = u.uOutages.value;
      let n = 0;
      for (let i = sim.ledger.zones.length - 1; i >= 0 && n < slots.length; i--) {
        const z = sim.ledger.zones[i];
        if (!z.outage || sim.time >= z.until) continue;
        slots[n++].set(z.event.x, z.event.z, Math.min(sim.wave(z.event), z.radius), Math.min(1,(z.until-sim.time)/6));
      }
      while (n < slots.length) slots[n++].w = 0;
    }
    // The plume's own interaction with the cloud layers (not the shock):
    // penetration, overshoot and the umbrella spreading at its level.
    let layers = 0;
    if (plume) {
      for (let j=active.length-1; j>=0 && layers<plume.length; j--) {
        const e = active[j], c = COLUMNS.get(e);
        const age = sim.time-e.time;
        if (!c?.span || age >= e.lifetime) continue;
        const life = Math.min(1, (e.lifetime-age)/(e.lifetime*.25));
        plume[layers].set(c.x, c.z, c.span*.42, (ctx.REDUCED ? .5 : 1)*life);
        plumeTop[layers].set(e.y+c.top, c.wide*.83, e.y+e.altitude*Math.min(1,c.height),
          Math.min(1,c.spread/Math.max(1,c.span*.14))*life);
        layers++;
      }
      for (; layers<plume.length; layers++) plume[layers].w = plumeTop[layers].w = 0;
    }
    // The mushroom as one raymarched volume, from the same column state the
    // sprites used (sprites stay as the fallback without a grade pass).
    const M = u.uMush?.value;
    if (M) {
      // Keep the newest volumes, then composite far to near. Older columns
      // still render through the fallback batch while they cool.
      selected.length = 0;
      const eye = ctx.state.cam.position;
      for (let j=active.length-1; j>=0; j--) {
        const e = active[j], c = COLUMNS.get(e);
        if (!c || sim.time-e.time >= e.lifetime) { active.splice(j,1); continue; }
        c.volume = !!c.span && selected.length < M.length/MUSH_STRIDE && !ctx.CFG?.mobileLite;
        if (!c.volume) continue;
        c.depth = (eye.x-c.x)**2+(eye.y-e.y-c.capY)**2+(eye.z-c.z)**2;
        selected.push(c);
      }
      selected.sort((a,b)=>b.depth-a.depth);
      u.uMushCount.value = selected.length;
      for (let i=0; i<selected.length; i++) {
        const c = selected[i], e = c.e, age = sim.time-e.time, k = i*MUSH_STRIDE;
        const fade = Math.min(1,(e.lifetime-age)/(e.lifetime*.32))*Math.min(1,age*10);
        const R = c.wide*.57, a = Math.max(1,c.minor);
        const skirt = Math.min(e.crater*1.24, c.span*1.12);
        const dx = c.x-e.x, dz = c.z-e.z;
        // dust-wake.js shears the evaporating ring downwind by up to 1 + .85 evap
        // and shifts it 2.1 tube: the march box must hold that, or it cuts a gap.
        const ev = c.ringEvap || 0, tube = c.ringTube || 0;
        const collar = (c.ringOn > .0004 ? (c.ringOut || 0) * (1 + .90 * ev) + (2.8 + 2.2 * ev) * tube + Math.hypot(c.collarDX || 0, c.collarDZ || 0) : 0);
        const domePad = (c.domeHold || 0) > .01 ? c.span * 1.38 : 0;
        const out = Math.max(R*(1+c.skew)+a*1.95,skirt*1.28+c.stemR*2.4,c.span*.92,domePad,collar) + Math.hypot(c.footX,c.footZ);
        M[k].set(e.x,e.y,e.z,Math.max(1,c.top));
        M[k+1].set(dx,dz,Math.max(1,c.stemR),c.skew);
        M[k+2].set(R,a,c.capY,c.flat);
        M[k+3].set(c.rotation,c.feed,(ctx.REDUCED ? .32 : 1)*c.glow,c.ember);
        M[k+4].set(fade,c.roll,c.span,skirt);
        M[k+5].set(Math.min(e.x,c.x)-out,e.y-e.depth-4,Math.min(e.z,c.z)-out,age);
        M[k+6].set(Math.max(e.x,c.x)+out,Math.max(e.y+c.top+a*1.65+c.span*.28,e.y+domePad*1.12,c.ringOn>.0004 ? e.y+(c.ringY??0)+(c.ringBulge||0)+3*(c.ringTube||0) : 0),Math.max(e.z,c.z)+out,c.phase);
        M[k+7].set(c.footX,c.footZ,c.twist,c.source);
        M[k+8].set(c.ringEvap||0,c.ringMass??0,c.collarDX||0,c.collarDZ||0);
        M[k+9].set(e.y+(c.ringY??0),c.ringOut||0,Math.max(1,c.ringTube||0),c.ringOn||0);
        M[k+10].set(c.ringIn||0,c.ringBulge||0,Math.max(1,c.ringBulgeR||1),c.domeHold??0);
      }
      if (!selected.length) M[4].x = 0;
    }
    // Shock clearing in the cloud layers. Both nuclear bursts and major ground
    // meteor impacts send an atmospheric shock shell upward that carves and
    // pushes cumulus + cirrus when it reaches cloud altitude, then refills.
    const clear = ctx.cloudU?.uAirClear?.value, clearP = ctx.cloudU?.uAirClearP?.value;
    if (clear) {
      const e = mushEvent || cloudBlast, age = e ? sim.time - e.time : 0;
      const life = e?.nuclear ? e.lifetime : (e ? 24 + 28 * sizeOf(e) : 0);
      if (e && age < life) {
        const wave = sim.wave(e);
        if (wave < e.reach * .999) clearReach = -1;
        else if (clearReach < 0) clearReach = age;
        const R = clearReach < 0 ? wave : e.reach + 343 * (age - clearReach);
        const sM = e.nuclear ? 1 : sizeOf(e);
        const rmax = e.nuclear ? e.reach * (e.regional ? 2.3 : 2) : (480 + 680 * sM);
        const hold = e.nuclear ? (e.regional ? 70 : 45) : (5 + 11 * sM);
        const refill = 1 - Math.max(0, Math.min(1, (age - hold) / Math.max(1, life * .9 - hold))) ** 1.5;
        const kClear = e.nuclear ? 1 : (.48 + .46 * sM) * (ctx.REDUCED ? .4 : 1);
        clear.set(e.x, e.y, e.z, Math.min(R, rmax));
        clearP.set(rmax, refill, kClear, ((e.seed ?? 0) % 97) * .37);
      } else if (clearP.z) { clearP.z = 0; clear.w = 0; }
    }
    // Shock shell: the pressure front as a vertically stratified Mach-stem hemisphere
    // synced 1:1 with the refractive thermalShell dome out to domeOuter.
    if (u.uNukeShellK) {
      const e = mushEvent, age = e ? sim.time - e.time : 99;
      const shockLife = sim.profiles?.[e?.size]?.shockLife ?? 18.4;
      const domeOuter = e ? e.reach * (e.regional ? 1.58 : 1.50) : 1;
      const R = e ? sim.wave(e) : 0;
      const k = e && age > .04 && age < shockLife ? Math.max(0, 1 - R / domeOuter) * Math.exp(-age * .22) : 0;
      if (k > 0) {
        const wet = Math.min(1, ctx.rainAtSafe?.(e.x, e.z) ?? ctx.ENV?.rainT ?? u.uWet?.value ?? 0);
        const domeH = e.regional ? 1.18 : 1.12;
        u.uNukeShell.value.set(e.x, e.y, e.z, R * 1.07);
        // Only the subtle atmospheric condensation sheen; refraction & blur live in thermalShell.
        u.uNukeShellK.value.set((ctx.REDUCED ? .35 : 1) * .10 * k * (.55 + .45 * wet), 8.5, domeH, 0);
      } else u.uNukeShellK.value.x = 0;
    }
    // Wilson cloud: rides the shock for under two seconds, thicker in humid
    // or rainy air.
    if (u.uWilsonK) {
      const e = mushEvent, age = e ? sim.time - e.time : 9;
      if (e && age < 2.4) {
        const wet = Math.min(1,ctx.rainAtSafe?.(e.x,e.z) ?? ctx.ENV?.rainT ?? u.uWet?.value ?? 0);
        const k = Math.min(1, Math.max(0, (age - .06) / .12)) * Math.exp(-Math.max(0, age - .35) / .6) * (.55 + .45 * wet);
        u.uWilson.value.set(e.x, e.y, e.z, Math.min(sim.wave(e), e.reach * .75));
        u.uWilsonK.value.set((ctx.REDUCED ? .4 : 1) * .6 * k, .05, 0, (e.seed ?? 0) % 997);
      } else u.uWilsonK.value.x = 0;
    }
    const shock = primary ? sim.profiles?.[primary.size] : null, shockLife = shock?.shockLife ?? 18.4;
    if (u.uNuclear) u.uNuclear.value = primary?.nuclear && sim.time - primary.time < shockLife ? (primary.regional ? 2 : 1) : 0;
    if (!primary) { if (u.uNukeDome) u.uNukeDome.value.set(0, 1, 0, 0); return; }
    const age = sim.time - primary.time;
    if (age > Math.max(22, shockLife + 8)) { primary = null; front.w = params.x = 0; seis.uSeis.value[3] = 0; if (u.uNukeDome) u.uNukeDome.value.set(0, 1, 0, 0); return; }
    {
      // Feed the city's own vertex response to the same ground wave.
      const P = seismicProfile(primary), S = seis.uSeis.value, Q = seis.uSeisP.value;
      S[0] = primary.x; S[1] = primary.z; S[2] = age; S[3] = primary.water || ctx.REDUCED ? 0 : 1;
      Q[0] = .12 + .5 * P.s ** .8; Q[1] = P.freq; Q[2] = P.tremor; Q[3] = primary.speed * 6;
      seis.uSeisQ.value[2] = primary.nuclear ? arrival(primary, primary.reach) / primary.reach ** 2 : 0;
      seis.uSeisQ.value[0] = primary.reach * 2; seis.uSeisQ.value[1] = primary.y ?? 0;
    }
    const { x, y, z, reach, crater } = primary;
    if (age > shockLife) {
      front.w = params.x = 0;
      if (u.uNukeDome) u.uNukeDome.value.set(0, 1, 0, 0);
    } else {
      const waveR = sim.wave(primary);
      front.set(x, y, z, waveR);
      params.set(reach, age, crater, ctx.REDUCED ? 0 : shock?.shockBlur ?? 1);
      if (u.uNukeDome) {
        if (primary.nuclear) {
          const domeOuter = reach * (primary.regional ? 1.58 : 1.50);
          const E = primary.energy ?? impactEnergy(primary);
          // Live Rankine-Hugoniot Mach number from physical overpressure decay nuclearProfile(R).
          const pRel = nuclearProfile(primary, waveR) * E.peak * (primary.regional ? 1.15 : 1);
          const mach = Math.sqrt(1 + 0.857 * pRel * 3.8);
          u.uNukeDome.value.set(domeOuter, mach, ctx.REDUCED ? 0 : (shock?.shockBlur ?? 2.6), primary.regional ? 1 : 0);
        } else {
          u.uNukeDome.value.set(0, 1, 0, 0);
        }
      }
      if (impactDir) {
        const hv = Math.hypot(primary.vx || 0, primary.vz || 0);
        const v3 = Math.hypot(primary.vx || 0, primary.vy || 0, primary.vz || 0);
        const skew = v3 > 0 && !primary.nuclear ? Math.min(1, hv / v3) : 0;
        impactDir.set(hv > 1e-3 ? primary.vx / hv : 1, hv > 1e-3 ? primary.vz / hv : 0, skew, sizeOf(primary));
      }
    }
    if (ctx.REDUCED) return;
    const focus = ctx.CAM.cur;
    const dist = Math.hypot(focus.x - x, focus.z - z);
    const { a, b, roll, pitch } = shakeAt(age, dist, primary);
    // applyCamera has just established the unshaken pose: applyShake adds this
    // plus the tremor pool to the view only, never to the orbit goal.
    shk.a = a; shk.b = b; shk.roll = roll; shk.pitch = pitch;
  }
  function reset() {
    primary = null;
    if (u.uNuclear) u.uNuclear.value = 0;
    if (u.uRiftCount) u.uRiftCount.value = 0;
    if (u.uRiftProj) for (const b of u.uRiftProj.value) b.set(0, 0, 0, 0);
    if (u.uNukeDome) u.uNukeDome.value.set(0, 1, 0, 0);
    if (u.uOutages) for (const zone of u.uOutages.value) zone.w = 0;
    entryTime = -Infinity;
    if (entry) entry.w = 0;
    clearAir();
    mushEvent = null;
    cloudBlast = null;
    entryOrigins.clear();
    trailShadows.length = 0;
    if (u.uMeteorTrailCount) u.uMeteorTrailCount.value = 0;
    if (u.uMeteorPlumeCount) u.uMeteorPlumeCount.value = 0;
    entryEnd = airFlash = null;
    if (mEntryK) mEntryK.set(0, 0, 0, 0);
    if (mEntryPos) mEntryPos.set(0, 0, 0, 0);
    if (impactDir) impactDir.set(1, 0, 0, 0);
    if (u.uMush) u.uMush.value[4].x = 0;
    if (u.uWilsonK) u.uWilsonK.value.x = 0;
    if (ctx.cloudU?.uAirClearP) { ctx.cloudU.uAirClearP.value.z = 0; ctx.cloudU.uAirClear.value.w = 0; }
    clearReach = -1;
    active.length = selected.length = 0;
    if (u.uMushCount) u.uMushCount.value = 0;
    if (plume) for (let i=0; i<plume.length; i++) plume[i].w = plumeTop[i].w = 0;
    front.w = params.x = source.w = flow.w = 0;
    shells?.set(0, 0, 0, 0);
    flashEvent = null;
    seis.uSeis.value[3] = 0;
    if (fireLights) { for (const l of fireLights) l.w = 0; fireHeat.fill(0); u.uFlashK.value = 0; }
    tremors.clear();
    for (const s of extFlash) s.k = 0;
    for (const a of anomalies) a.k = 0;
    extCol.k = 0;
    if (u.uFlashTint) u.uFlashTint.value.w = 0;
    shk.a = shk.b = shk.roll = shk.pitch = 0;
  }
  function getExternalFlashColor() { return extCol; }
  function impact(e) {
    if (e.implode) {
      // Crimson Rift uses dedicated GRADE uRift lensing + crimson lighting; do not trigger meteor shockwave/fireball flash.
      return;
    }
    if (!e.secondary) primary = e;
    const origin = entryOrigins.get(e.id);
    if (origin) entryOrigins.delete(e.id);
    if (!e.secondary && !e.nuclear && origin) {
      const spd = Math.max(.01, Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0));
      const len = Math.hypot(e.x - origin.x, (e.y ?? 0) - origin.y, e.z - origin.z);
      const sK = e.size === 'raksasa' ? 1.25 : e.size === 'besar' ? .90 : .58;
      entryEnd = { x: e.x, y: e.y ?? 0, z: e.z, r: Math.max(8, e.radius || 10),
        dx: (e.vx || 0) / spd, dy: (e.vy || -1) / spd, dz: (e.vz || 0) / spd,
        len, sK: ctx.REDUCED ? sK * .4 : sK, mach: Math.min(1.5, spd / 420), glow: 1, time: sim.time };
      trailShadows.push({ ...entryEnd });
      if (trailShadows.length > 3) trailShadows.shift();
      if (!e.water && (e.size === 'besar' || e.size === 'raksasa')) {
        cloudBlast = e;
        if (pulses) {
          const slot = born[0] <= born[1] ? 0 : 1;
          born[slot] = sim.time; shocks[slot] = e;
          pulses[slot].set(e.x, e.y ?? 0, e.z, 0);
          power.setComponent(slot, (e.size === 'raksasa' ? 1.55 : 1.05) * (ctx.REDUCED ? .32 : 1));
        }
      }
    }
    if (e.nuclear) {
      active.push(e);
      mushEvent = e;
      // The atmospheric shock: its own pressure shell through the cloud
      // layers, independent of the plume that follows it up.
      if (pulses) {
        const slot = born[0] <= born[1] ? 0 : 1;
        born[slot] = sim.time; shocks[slot] = e;
        pulses[slot].set(e.x,e.y,e.z,0);
        power.setComponent(slot, (e.regional ? 2.2 : 1.6)*(ctx.REDUCED ? .32 : 1));
      }
    }
    if (!flashEvent || !e.secondary || sim.time - flashEvent.time > .3) flashEvent = e;
  }
  return { airburst, launch, impact, render, reset, addTremor, setExternalFlash, setAnomaly, getExternalFlashColor, tremors };
}

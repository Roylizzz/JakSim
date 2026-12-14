import { Vector3 } from 'three';
import { craterUniforms } from './crater-shader.js';
import { arrival } from './energy.js';

// Seismic camera response, tuned per strike size (gameplay feel, not
// seismology). s = 0 kecil .. 1 raksasa. A small strike is a sharp, fast
// rattle; a giant one is a vertical hammer, a moment of lost balance (roll
// and pitch with inertia), then a heavy low tremor that settles in layers.
export function seismicProfile(e) {
  const s = Math.min(1, Math.max(0, (e.crater - 19) / 83));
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
  const air = age - arrival(e, dist), ground = age - Math.min(arrival(e, dist), dist / (e.speed * 6));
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
    if (e.water || age < 0 || age > CRATER_GLOW_LIFE) continue;
    const cool = (1 - age / CRATER_GLOW_LIFE) ** 2;
    push(e.x, e.y + e.crater * .12, e.z, e.crater * (e.secondary ? .7 : 1.15), (e.secondary ? .5 : 1.1) * cool);
  }
  for (let i = n; i < LIGHTS; i++) { out[i].w = 0; heat[i] = 0; }
  return n;
}

// Impact flash: brief, very bright, range grows with the strike's size.
export function flashAt(e, age) {
  if (age < 0 || age > 1.6 || e.water) return { reach: 0, power: 0 };
  return { reach: e.crater * 2.4 + e.reach * .18, power: (e.secondary ? 2.2 : 7) * Math.exp(-age * 4.2) * (1 - age / 1.6) };
}

export function createOptics(ctx, sim) {
  const right = new Vector3(), up = new Vector3();
  const u = ctx.GRADE.uniforms;
  const source = u.uEntryLight.value, front = u.uImpactFront.value, params = u.uImpactParams.value;
  const flow = u.uEntryFlow.value;
  const fireLights = u.uFireLights?.value, fireHeat = u.uFireHeat?.value, flashLight = u.uFlashLight?.value;
  const rank = new Float32Array(LIGHTS + 1);
  let flashEvent = null;
  const seis = craterUniforms(ctx);
  const entry = u.uEntryPulse?.value;
  let entryTime = -Infinity, primary = null;
  function launch(p) {
    clearAir();
    entryTime = sim.time;
    entry?.set(p.x, p.y, p.z, 0);
  }
  const pulses = ctx.cloudU?.uAirPulse?.value, power = ctx.cloudU?.uAirPower?.value;
  const born = [0, 0];
  function airburst(p) {
    if (!pulses) return;
    const slot = p.bursts - 1;
    born[slot] = sim.time;
    pulses[slot].set(p.x, p.y, p.z, 0);
    power.setComponent(slot, (.48 + p.radius / 48) * (ctx.REDUCED ? .32 : 1));
  }
  function clearAir() {
    if (!pulses) return;
    power.set(0, 0);
    for (const pulse of pulses) pulse.set(0, 0, 0, 0);
  }
  function render(alpha) {
    if (entry) {
      const age = sim.time - entryTime;
      entry.w = !ctx.REDUCED && age < 1.55 ? 343 * age : 0;
    }
    if (pulses) for (let i = 0; i < 2; i++) {
      if (!power.getComponent(i)) continue;
      const age = sim.time - born[i];
      pulses[i].w = age * 343;
      if (age > 3.2) {
        pulses[i].w = 0;
        power.setComponent(i, 0);
      }
    }
    const p = sim.projectiles[0];
    if (p && !p.secondary) {
      source.set(p.px + alpha * (p.x - p.px), p.py + alpha * (p.y - p.py),
        p.pz + alpha * (p.z - p.pz), p.heat * p.radius * (1 + (ctx.REDUCED ? 0 : 1.7 * (p.flare || 0))));
      const inv = 1 / Math.max(.01, Math.hypot(p.vx, p.vy, p.vz));
      flow.set(p.vx * inv, p.vy * inv, p.vz * inv, ctx.REDUCED ? 0 : p.radius);
    }
    else source.w = 0;
    if (fireLights) {
      const focus = ctx.CAM?.cur ?? { x: 0, z: 0 };
      gatherLights(sim, focus, fireLights, fireHeat, rank);
      const f = flashEvent ? flashAt(flashEvent, sim.time - flashEvent.time) : null;
      if (f?.power > 0) {
        flashLight.set(flashEvent.x, flashEvent.y + flashEvent.crater * .35, flashEvent.z, f.reach);
        u.uFlashK.value = ctx.REDUCED ? f.power * .3 : f.power;
      } else { flashEvent = null; u.uFlashK.value = 0; }
    }
    if (!primary) return;
    const age = sim.time - primary.time;
    // The refraction front is done by 14 s; a giant's tremor outlasts it.
    if (age > 22) { primary = null; front.w = params.x = 0; seis.uSeis.value[3] = 0; return; }
    {
      // Feed the city's own vertex response to the same ground wave.
      const P = seismicProfile(primary), S = seis.uSeis.value, Q = seis.uSeisP.value;
      S[0] = primary.x; S[1] = primary.z; S[2] = age; S[3] = primary.water || ctx.REDUCED ? 0 : 1;
      Q[0] = .12 + .5 * P.s ** .8; Q[1] = P.freq; Q[2] = P.tremor; Q[3] = primary.speed * 6;
      seis.uSeisQ.value[0] = primary.reach * 2; seis.uSeisQ.value[1] = primary.y ?? 0;
    }
    const { x, y, z, reach, crater } = primary;
    if (age > 14) front.w = params.x = 0;
    else {
      front.set(x, y, z, sim.wave(primary));
      params.set(reach, age, crater, ctx.REDUCED ? 0 : 1);
    }
    if (ctx.REDUCED) return;
    const focus = ctx.CAM.cur;
    const dist = Math.hypot(focus.x - x, focus.z - z);
    const { a, b, roll, pitch } = shakeAt(age, dist, primary);
    if (!a && !b && !roll && !pitch) return;
    // applyCamera has just established the unshaken pose. Never move the orbit goal.
    const cam = ctx.state.cam, v = cam.position;
    const span = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom
      : 2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(v.x - focus.x, v.y - (ctx.getGroundY?.(focus.x, focus.z) ?? 0), v.z - focus.z);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    v.addScaledVector(right, a * span).addScaledVector(up, b * span);
    // Roll about the view axis, pitch about the camera's own right axis.
    cam.rotateZ(roll);
    cam.rotateX(pitch);
  }
  function reset() {
    primary = null;
    entryTime = -Infinity;
    if (entry) entry.w = 0;
    clearAir();
    front.w = params.x = source.w = flow.w = 0;
    flashEvent = null;
    seis.uSeis.value[3] = 0;
    if (fireLights) { for (const l of fireLights) l.w = 0; fireHeat.fill(0); u.uFlashK.value = 0; }
  }
  function impact(e) {
    if (!e.secondary) primary = e;
    if (!flashEvent || !e.secondary || sim.time - flashEvent.time > .3) flashEvent = e;
  }
  return { airburst, launch, impact, render, reset };
}

import { Vector3 } from 'three';

// Fraction of the visible span the view is jolted by: an angular shake, so it
// reads the same at street and city zoom (a fixed metre offset vanished when
// zoomed out). Seismic roll arrives first and lingers; the air blast is a
// sharp jolt when its front reaches the view.
export function shakeAt(age, dist, e) {
  const base = 0.35 + 0.65 * Math.min(1, e.crater / 100);
  const near = Math.exp(-1.2 * dist / e.reach);
  const ground = age - dist / (e.speed * 6), air = age - dist / e.speed;
  let a = 0, b = 0;
  if (ground > 0) {
    const g = 0.0045 * Math.exp(-ground * 0.5) * Math.min(1, ground * 4);
    a += g * Math.sin(23 * ground);
    b += g * Math.sin(17 * ground + 1.3);
  }
  if (air > 0) {
    const j = 0.018 * Math.exp(-air * 2.4);
    a += j * Math.sin(71 * air);
    b += j * Math.sin(53 * air + 0.7);
  }
  return { a: a * base * near, b: b * base * near };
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
    if (age > 14) { primary = null; front.w = params.x = 0; return; }
    const { x, y, z, reach, crater } = primary;
    front.set(x, y, z, sim.wave(primary));
    params.set(reach, age, crater, ctx.REDUCED ? 0 : 1);
    if (ctx.REDUCED || age > 9) return;
    const focus = ctx.CAM.cur;
    const dist = Math.hypot(focus.x - x, focus.z - z);
    const { a, b } = shakeAt(age, dist, primary);
    if (!a && !b) return;
    // applyCamera has just established the unshaken pose. Never move the orbit goal.
    const cam = ctx.state.cam, v = cam.position;
    const span = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom
      : 2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(v.x - focus.x, v.y - (ctx.getGroundY?.(focus.x, focus.z) ?? 0), v.z - focus.z);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    v.addScaledVector(right, a * span).addScaledVector(up, b * span);
  }
  function reset() {
    primary = null;
    entryTime = -Infinity;
    if (entry) entry.w = 0;
    clearAir();
    front.w = params.x = source.w = flow.w = 0;
    flashEvent = null;
    if (fireLights) { for (const l of fireLights) l.w = 0; fireHeat.fill(0); u.uFlashK.value = 0; }
  }
  function impact(e) {
    if (!e.secondary) primary = e;
    if (!flashEvent || !e.secondary || sim.time - flashEvent.time > .3) flashEvent = e;
  }
  return { airburst, launch, impact, render, reset };
}

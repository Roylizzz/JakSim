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

export function createOptics(ctx, sim) {
  const right = new Vector3(), up = new Vector3();
  const u = ctx.GRADE.uniforms;
  const source = u.uEntryLight.value, front = u.uImpactFront.value, params = u.uImpactParams.value;
  const flow = u.uEntryFlow.value;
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
  }
  return { airburst, launch, impact(e) { if (!e.secondary) primary = e; }, render, reset };
}

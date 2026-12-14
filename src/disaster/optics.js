export function createOptics(ctx, sim) {
  const u = ctx.GRADE.uniforms;
  const source = u.uEntryLight.value, front = u.uImpactFront.value, params = u.uImpactParams.value;
  const flow = u.uEntryFlow.value;
  let primary = null;
  function render(alpha) {
    const p = sim.projectiles[0];
    if (p) {
      source.set(p.px + alpha * (p.x - p.px), p.py + alpha * (p.y - p.py),
        p.pz + alpha * (p.z - p.pz), p.heat * p.radius);
      const inv = 1 / Math.max(.01, Math.hypot(p.vx, p.vy, p.vz));
      flow.set(p.vx * inv, p.vy * inv, p.vz * inv, ctx.REDUCED ? 0 : p.radius);
    }
    else source.w = 0;
    if (!primary) return;
    const age = sim.time - primary.time;
    if (age > 9) { primary = null; front.w = params.x = 0; return; }
    const { x, y, z, reach, crater } = primary;
    front.set(x, y, z, sim.wave(primary));
    params.set(reach, age, crater, ctx.REDUCED ? 0 : 1);
    if (ctx.REDUCED || age > 2.5) return;
    const focus = ctx.CAM.cur;
    const dist = Math.hypot(focus.x - x, focus.z - z);
    const lag = age - dist / (primary.speed * 3);
    if (lag < 0) return;
    const strength = Math.min(2.8, crater * .052) * Math.exp(-lag * 3.3 - dist / reach);
    // applyCamera has just established the unshaken pose. Never move the orbit goal.
    const v = ctx.state.cam.position;
    v.y += strength * Math.sin(47 * lag);
    v.x += strength * .59 * Math.sin(31 * lag);
    v.z += strength * .45 * Math.sin(59 * lag);
  }
  function reset() {
    primary = null;
    front.w = params.x = source.w = flow.w = 0;
  }
  return { impact(e) { if (!e.secondary) primary = e; }, render, reset };
}

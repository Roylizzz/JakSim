import { MathUtils } from 'three';

// Same projection as the renderer, before any temporal jitter.
export const cameraTanHalfFov = proj => proj > 1e-4 ? MathUtils.lerp(0.00436335, 0.3249197, proj) : 0;

function ownsTarget(a, g) {
  return a && a.x === g.x && a.z === g.z && a.zoom === g.zoom && a.yaw === g.yaw && a.proj === g.proj;
}

export function zoomCameraAbout(cam, cfg, bounds, k, sx, sy, width, height, allowTrack = true) {
  const { cur: c, goal: g, vel } = cam;
  const next = MathUtils.clamp(g.zoom * k, cfg.zoom.min, cfg.zoom.max);
  const ratio = next / g.zoom;
  if (next === g.zoom) return 1;
  // Retarget from the displayed pose during wheel bursts. An independent pan,
  // pinch translation or scripted move keeps its pending displacement.
  const locked = allowTrack && (ownsTarget(cam.zoomTrack, g) || (Math.abs(g.x - c.x) + Math.abs(g.z - c.z) < 1e-6))
    && Math.abs(c.yaw - g.yaw) < 1e-6 && Math.abs(c.proj - g.proj) < 1e-6;
  const base = locked ? c : g;
  const dx = sx - width / 2, dy = sy - height / 2;
  // Horizontal ray-plane intersection. For perspective, screen rows nearer
  // the horizon subtend more world space; using ortho metres/px drifts.
  const pitch = cfg.pitch, sinP = Math.sin(pitch), cosY = Math.cos(base.yaw), sinY = Math.sin(base.yaw);
  const depth = 1 + (2 * dy / height) * cameraTanHalfFov(base.proj) / Math.tan(pitch);
  const scale = cfg.frustumH / (base.zoom * height * Math.max(depth, 1e-6));
  const x = base.x + (cosY * dx + sinY * dy / sinP) * scale;
  const z = base.z + (-sinY * dx + cosY * dy / sinP) * scale;
  const mix = 1 - base.zoom / next;
  const { SX0, SX1, SZ0, SZ1 } = bounds;
  const tx = base.x + (MathUtils.clamp(x, SX0, SX1) - base.x) * mix;
  const tz = base.z + (MathUtils.clamp(z, SZ0, SZ1) - base.z) * mix;
  g.x = MathUtils.clamp(tx, SX0, SX1);
  g.z = MathUtils.clamp(tz, SZ0, SZ1);
  g.zoom = next;
  if (locked && (next - c.zoom) * vel.lz <= 0) vel.lz = 0;
  cam.zoomTrack = locked && Math.abs(mix) > 1e-10
    ? { x: g.x, z: g.z, zoom: next, yaw: g.yaw, proj: g.proj, x0: c.x, z0: c.z, zoom0: c.zoom, mix }
    : null;
  if (locked) vel.x = vel.z = 0;
  return ratio;
}

// Exact critical damping for a fixed goal and frequency across uneven frame times.
export function stepCameraMotion(cam, keys, dt, t, reduced) {
  if (dt <= 0) return;
  const { cur: c, goal: g, vel: v } = cam;
  if (reduced) {
    c.x = g.x; c.z = g.z; c.zoom = g.zoom; c.yaw = g.yaw; c.proj = cam.projLin = g.proj;
    v.x = v.z = v.lz = v.yaw = v.proj = 0;
    cam.zoomTrack = null;
    return;
  }
  const a = cam.zoomTrack;
  const follow = ownsTarget(a, g);
  if (a && !follow) {
    cam.zoomTrack = null;
    v.x = v.z = 0;
  }
  const w = MathUtils.lerp(2.4, 9.5, MathUtils.smoothstep(t, 0.4, 3.4));
  const decay = Math.exp(-w * dt);
  for (let ki = follow ? 2 : 0; ki < keys.length; ki++) {
    const key = keys[ki], lens = key === 'lz', wk = (lens && follow) ? w * 0.74 : w;
    const goal = lens ? Math.log(g.zoom) : g[key], cur = lens ? Math.log(c.zoom) : c[key];
    if (goal === cur && v[key] === 0) continue;
    const falloff = lens ? Math.exp(-wk * dt) : decay;
    const offset = cur - goal, step = (v[key] + wk * offset) * dt;
    const next = goal + (offset + step) * falloff;
    v[key] = (v[key] - wk * step) * falloff;
    if (lens) c.zoom = Math.exp(next); else c[key] = next;
  }
  if (follow) {
    // The ground offset is affine in 1/zoom, not log(zoom). Use the actual
    // smoothed lens on every frame instead of a separate faster X/Z spring.
    if ((a.zoom0 - g.zoom) * (c.zoom - g.zoom) <= 0) { c.zoom = g.zoom; v.lz = 0; }
    const u = MathUtils.clamp((1 - a.zoom0 / c.zoom) / a.mix, 0, 1);
    const x = a.x0 + (g.x - a.x0) * u, z = a.z0 + (g.z - a.z0) * u;
    v.x = (x - c.x) / dt; v.z = (z - c.z) / dt;
    c.x = x; c.z = z;
    if (Math.abs(c.zoom / g.zoom - 1) < 1e-9 && Math.abs(v.lz) < 1e-8) {
      c.x = g.x; c.z = g.z; c.zoom = g.zoom;
      v.x = v.z = v.lz = 0; cam.zoomTrack = null;
    }
  }
}

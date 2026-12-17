import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';

// Continuous Lagrangian swept-capsule meteor wake spine packed into one tiny RGBA32F DataTexture
// (64 KiB desktop / 32 KiB lite, zero render targets, zero hot-loop allocations).
// Each meteor (primary or fragment) deposits immutable world-space birth coordinates (bx, by, bz, arcS)
// with zero downward entry slip; committed spine nodes advect independently in the ambient wind/shear/curl
// velocity field while growing transversely. GRADE raymarches the continuous capsule volume in one pass
// (eliminating billboard beading, per-puff shading scallops, and downward marching artifacts).
export const WAKE_TEX_W = 128;
export const WAKE_MAX_NODES = 32;
export const WAKE_MAX_RIBBONS_DESKTOP = 32;
export const WAKE_MAX_RIBBONS_LITE = 16;

const saturate = x => (x < 0 ? 0 : x > 1 ? 1 : x);

// Smooth ablation-driven smoke emission factor for secondary fragments (0 once cooled into dark flight).
export function fragmentWakeEmit(p) {
  if (!p?.secondary) return 1;
  if (p.dark || p.wakeSealed) return 0;
  const t = saturate(((p.heat ?? 0) - 0.14) / 0.56);
  return t * t * (3 - 2 * t);
}

export function fragmentWakeLife(p, baseLife) {
  const frac = saturate((((p?.bornR ?? p?.radius ?? 2) - 1.0) / 9.0));
  return Math.round(baseLife * (0.42 + 0.34 * frac));
}

// Anisotropic transverse wake radius law (longitudinal arcS remains fixed in atmospheric space).
// Shared with post/meteor-field.js and v22 contract tests.
export function wakeTubeRadius(r0, age) {
  const base = Math.max(1, r0 || 1);
  const a = Math.max(0, age || 0);
  const relaxed = base * (1 + 1.15 * (1 - Math.exp(-a / 24)));
  return Math.sqrt(relaxed * relaxed + 6.5 * a + 0.045 * a * a);
}

function makeNode() {
  return {
    x: 0, y: 0, z: 0,
    bx: 0, by: 0, bz: 0,
    vx: 0, vy: 0, vz: 0,
    wx: 0, wz: 0, rain: 0,
    r0: 1, rad: 1, age: 0, density: 0, heat: 0, arcS: 0,
    slot: 0,
  };
}

function makeRibbon(index) {
  const nodes = new Array(WAKE_MAX_NODES);
  for (let i = 0; i < WAKE_MAX_NODES; i++) {
    const n = makeNode();
    n.slot = (index * WAKE_MAX_NODES + i) & 7;
    nodes[i] = n;
  }
  return {
    used: false, live: false, primary: false,
    id: null, proj: null,
    born: 0, life: 140, seed: 0, segTarget: 64,
    count: 0, nodes,
    lastPx: 0, lastPy: 0, lastPz: 0,
  };
}

function distSqPointToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const ab2 = abx * abx + aby * aby + abz * abz;
  const t = ab2 > 1e-6 ? saturate((apx * abx + apy * aby + apz * abz) / ab2) : 0;
  const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t;
  return dx * dx + dy * dy + dz * dz;
}

export function createWakeVolume(ctx, sim, scope, deps) {
  const { weather, windShear, curlNoise, WAKE_LIFE, WAKE_SECONDARY_LIFE, PROFILES } = deps;
  const lite = !!ctx.CFG?.mobileLite;
  const maxRibbons = lite ? WAKE_MAX_RIBBONS_LITE : WAKE_MAX_RIBBONS_DESKTOP;
  const ribbons = Array.from({ length: maxRibbons }, (_, i) => makeRibbon(i));
  const byId = new Map();
  const eddy = [0, 0];
  const blast = { p: 0, wx: 0, wz: 0, surfaceWind: false };
  const activeOrder = new Array(maxRibbons);
  let tick = 0;
  let tex = null;
  let data = null;
  let activeCount = 0;

  function supports() {
    return !!(ctx.GRADE?.uniforms?.tWakeSpine && ctx.renderer?.capabilities?.isWebGL2);
  }

  function ensureTexture() {
    if (tex) return true;
    if (!supports()) return false;
    data = new Float32Array(WAKE_TEX_W * maxRibbons * 4);
    tex = new DataTexture(data, WAKE_TEX_W, maxRibbons, RGBAFormat, FloatType);
    tex.minFilter = NearestFilter;
    tex.magFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    scope?.trackTexture?.(tex);
    return true;
  }

  function recountActive() {
    let n = 0;
    for (let i = 0; i < maxRibbons; i++) if (ribbons[i].used) n++;
    activeCount = n;
  }

  function allocRibbon(primary) {
    for (let i = 0; i < maxRibbons; i++) {
      if (!ribbons[i].used) return ribbons[i];
    }
    // Evict oldest secondary ribbon first, then oldest primary ribbon (matches reserveTrails policy).
    let victim = null;
    for (let i = 0; i < maxRibbons; i++) {
      const r = ribbons[i];
      if (r.primary && !primary) continue;
      if (!victim || (victim.primary !== r.primary ? !r.primary : r.born < victim.born)) victim = r;
    }
    if (!victim) {
      for (let i = 0; i < maxRibbons; i++) {
        if (!victim || ribbons[i].born < victim.born) victim = ribbons[i];
      }
    }
    if (victim && victim.id != null) byId.delete(victim.id);
    return victim;
  }

  function setNode(n, x, y, z, r0, density, heat, arcS, age = 0, vx = 0, vy = 0, vz = 0) {
    n.x = x; n.y = y; n.z = z;
    n.bx = x; n.by = y; n.bz = z;
    n.vx = vx; n.vy = vy; n.vz = vz;
    n.r0 = Math.max(1, r0);
    n.age = Math.max(0, age);
    n.rad = wakeTubeRadius(n.r0, n.age);
    n.density = Math.max(0, density);
    n.heat = saturate(heat);
    n.arcS = arcS;
    weather(n);
  }

  function decimateLowestCurvature(r) {
    // Keep indices 0, 1 (sky taper) and count - 2, count - 1 (live head) pinned forever.
    if (r.count < WAKE_MAX_NODES) return;
    let best = 2, bestErr = Infinity;
    for (let k = 2; k <= r.count - 3; k++) {
      const a = r.nodes[k - 1], m = r.nodes[k], b = r.nodes[k + 1];
      const err = distSqPointToSegment(m.x, m.y, m.z, a.x, a.y, a.z, b.x, b.y, b.z);
      if (err < bestErr) { bestErr = err; best = k; }
    }
    const recycled = r.nodes[best];
    for (let k = best; k < r.count - 1; k++) r.nodes[k] = r.nodes[k + 1];
    r.nodes[r.count - 1] = recycled;
    r.count--;
  }

  function launch(p) {
    if (!p || p.secondary) return null;
    const existing = byId.get(p.id);
    if (existing) byId.delete(p.id);
    const r = allocRibbon(true);
    r.used = true; r.live = true; r.primary = true;
    r.id = p.id; r.proj = p;
    r.born = sim.time; r.life = WAKE_LIFE;
    r.seed = ((p.seed >>> 0) % 997) / 997;
    const alt = PROFILES?.[p.size]?.altitude ?? Math.max(900, p.y);
    r.segTarget = Math.max(48, Math.min(92, alt / 22));
    r.count = 0;
    byId.set(p.id, r);

    const speed = Math.max(1, Math.hypot(p.vx, p.vy, p.vz));
    const span = Math.max(1.25, 24 * p.radius / speed);
    const tailCount = 5;
    const WAKE_RESPONSE = 0.92;
    let prevX = 0, prevY = 0, prevZ = 0, arcS = 0;
    for (let i = 0; i < tailCount; i++) {
      const f = 1 - i / (tailCount - 1); // 1 at high feathered sky tail -> 0 at live meteor nose
      const age = span * f;
      const taper = 1 - f * f * (3 - 2 * f);
      const bx = p.x - p.vx * age;
      const by = p.y - p.vy * age - 4.905 * age * age;
      const bz = p.z - p.vz * age;
      if (i > 0) arcS += Math.hypot(bx - prevX, by - prevY, bz - prevZ);
      prevX = bx; prevY = by; prevZ = bz;
      const n = r.nodes[r.count++];
      const r0 = p.radius * (0.96 + 0.24 * taper);
      // Zero downward entry slip: pre-aged tail starts at rest and entrains smoothly with ambient wind.
      setNode(n, bx, by, bz, r0, 0.72 * taper, p.heat * (0.25 + 0.75 * taper), arcS, age, 0, 0.25 * Math.exp(-age / 14), 0);
      if (age > 0) {
        const blend = -Math.expm1(-WAKE_RESPONSE * age);
        const shear = windShear(Math.max(0, by));
        n.vx = n.wx * shear * blend;
        n.vz = n.wz * shear * blend;
        n.x = bx + n.wx * shear * (age - blend / WAKE_RESPONSE);
        n.z = bz + n.wz * shear * (age - blend / WAKE_RESPONSE);
        n.y = by + 0.25 * 14 * (1 - Math.exp(-age / 14));
      }
    }
    // Pin an independent live head node at index count so tailCount - 1 is the last committed node.
    const head = r.nodes[r.count++];
    setNode(head, p.x, p.y, p.z, p.radius * 1.18, 0.54 + 0.42 * p.heat, p.heat, arcS, 0, 0, 0, 0);
    r.lastPx = p.px; r.lastPy = p.py; r.lastPz = p.pz;
    recountActive();
    return r;
  }

  function sealRibbon(r, p, taper = false) {
    if (!r || !r.used || !r.live) return;
    const head = r.nodes[r.count - 1];
    if (p && Number.isFinite(p.x + p.y + p.z)) {
      head.x = head.bx = p.x;
      head.y = head.by = p.y;
      head.z = head.bz = p.z;
      if (r.count >= 2) {
        const prev = r.nodes[r.count - 2];
        head.arcS = prev.arcS + Math.hypot(p.x - prev.bx, p.y - prev.by, p.z - prev.bz);
      }
    }
    if (taper) {
      if (r.count >= 3 && r.nodes[r.count - 2].density > 0.18) r.nodes[r.count - 2].density *= 0.42;
      head.density = 0;
      head.heat = 0;
      head.r0 = Math.max(1.0, Math.min(head.r0, (p?.radius ?? 1.0) * 0.65));
      head.rad = head.r0;
    }
    weather(head);
    head.vx = head.vy = head.vz = 0;
    r.live = false;
    r.proj = null;
    if (r.id != null) byId.delete(r.id);
    if (p && taper) p.wakeSealed = true;
  }

  function ensureFragment(p) {
    let r = byId.get(p.id);
    if (r) return r;
    if (p.dark || p.wakeSealed) return null;
    const emitK = fragmentWakeEmit(p);
    if (emitK <= 0.005) return null;
    r = allocRibbon(false);
    r.used = true; r.live = true; r.primary = false;
    r.id = p.id; r.proj = p;
    r.born = p.born ?? sim.time; r.life = fragmentWakeLife(p, WAKE_SECONDARY_LIFE);
    r.seed = ((p.seed >>> 0) % 997) / 997;
    r.segTarget = Math.max(22, Math.min(48, Math.max(250, p.y) / 22));
    r.count = 0;
    byId.set(p.id, r);

    const hasParent = Number.isFinite(p.parentX) && Number.isFinite(p.parentY) && Number.isFinite(p.parentZ);
    const rx0 = hasParent ? p.parentX : p.px;
    const ry0 = hasParent ? p.parentY : p.py;
    const rz0 = hasParent ? p.parentZ : p.pz;
    const baseR = Math.max(1.0, p.radius * (0.90 + 0.34 * emitK));
    const rootR = hasParent ? Math.max(baseR, Math.min(18, (p.parentR || p.radius * 2) * 0.36)) : baseR;
    const dens0 = (0.10 + 0.74 * saturate(p.heat)) * emitK;
    // Embed root node directly inside parent wake core with soft junction density so branches fuse seamlessly.
    const n0 = r.nodes[r.count++];
    setNode(n0, rx0, ry0, rz0, rootR, 0.24 * dens0, p.heat, 0, 0, 0, 0, 0);
    const dRoot = Math.hypot(p.x - rx0, p.y - ry0, p.z - rz0);
    const n1 = r.nodes[r.count++];
    setNode(n1, p.x, p.y, p.z, baseR, dens0, p.heat, Math.max(0.25, dRoot), 0, 0, 0, 0);
    r.lastPx = p.px; r.lastPy = p.py; r.lastPz = p.pz;
    recountActive();
    return r;
  }

  function burnout(p) {
    if (!p) return;
    const r = byId.get(p.id);
    if (r) sealRibbon(r, p, true);
    else p.wakeSealed = true;
  }

  function airburst(p) {
    if (!p) return;
    const r = byId.get(p.id);
    if (!r || !r.live || r.count < 2) return;
    const prev = r.nodes[r.count - 2];
    const d = Math.hypot(p.x - prev.bx, p.y - prev.by, p.z - prev.bz);
    if (d > 6) {
      if (r.count >= WAKE_MAX_NODES) decimateLowestCurvature(r);
      const committed = r.nodes[r.count - 1];
      const burstR0 = p.radius * 1.62;
      setNode(committed, p.x, p.y, p.z, burstR0, Math.min(1.25, (0.68 + 0.44 * p.heat) * 1.25), Math.min(1, p.heat + 0.25), prev.arcS + d, 0, 0, 0, 0);
      const head = r.nodes[r.count++];
      setNode(head, p.x, p.y, p.z, p.radius * 1.18, 0.56 + 0.42 * p.heat, p.heat, committed.arcS, 0, 0, 0, 0);
    } else {
      prev.r0 = Math.max(prev.r0, p.radius * 1.55);
      prev.rad = wakeTubeRadius(prev.r0, prev.age);
      prev.density = Math.min(1.25, prev.density * 1.28);
      prev.heat = Math.min(1, prev.heat + 0.25);
    }
  }

  function trail(p, final = false) {
    if (!p) return;
    if (p.secondary) {
      if (p.wakeSealed) return;
      const emitK = fragmentWakeEmit(p);
      if (emitK <= 0.005 || p.dark) {
        const existing = byId.get(p.id);
        if (existing) sealRibbon(existing, p, true);
        else p.wakeSealed = true;
        return;
      }
    }
    const r = p.secondary ? ensureFragment(p) : (byId.get(p.id) || launch(p));
    if (!r || !r.used || !r.live) return;
    const prev = r.nodes[r.count - 2];
    const head = r.nodes[r.count - 1];
    const d = Math.hypot(p.x - prev.bx, p.y - prev.by, p.z - prev.bz);
    const emitK = p.secondary ? fragmentWakeEmit(p) : 1;
    const flareMul = !p.secondary && p.flare ? (1 + 0.34 * p.flare) : 1;
    const curR0 = p.secondary ? Math.max(1.0, p.radius * (0.90 + 0.34 * emitK)) : Math.max(3.5, p.radius * 1.18 * flareMul);
    const curDens = (p.secondary ? (0.10 + 0.74 * saturate(p.heat)) * emitK : (0.54 + 0.44 * p.heat)) * flareMul;
    // Update live tip head to current swept position (immutable bx/by/bz stays synced until commit).
    head.x = head.bx = p.x;
    head.y = head.by = p.y;
    head.z = head.bz = p.z;
    head.r0 = curR0;
    head.rad = curR0;
    head.density = curDens;
    head.heat = saturate(p.heat);
    head.age = 0;
    head.arcS = prev.arcS + d;
    r.lastPx = p.px; r.lastPy = p.py; r.lastPz = p.pz;

    if (final) {
      sealRibbon(r, p, false);
      return;
    }

    if (d >= r.segTarget) {
      // Commit the swept segment endpoint at rest in world space (zero downward slip) and append new live head.
      weather(head);
      head.vx = head.vy = head.vz = 0;
      if (r.count >= WAKE_MAX_NODES) decimateLowestCurvature(r);
      const nextHead = r.nodes[r.count++];
      setNode(nextHead, p.x, p.y, p.z, curR0, curDens, p.heat, head.arcS, 0, 0, 0, 0);
    }
  }

  function step(dt) {
    tick++;
    const now = sim.time;
    const hasField = typeof sim.field === 'function';
    let liveTotal = 0;
    for (let i = 0; i < maxRibbons; i++) {
      const r = ribbons[i];
      if (!r.used) continue;
      // Only committed nodes advect; the live tip (index count - 1) rides the meteor rock until committed.
      const advEnd = r.live ? r.count - 1 : r.count;
      for (let k = 0; k < advEnd; k++) {
        const n = r.nodes[k];
        if (((tick + n.slot) & 7) === 0) weather(n);
        n.age += dt * (1 + n.rain * 0.38);
        n.rad = wakeTubeRadius(n.r0, n.age);
        const h = Math.max(0, n.y);
        const shear = windShear(h);
        let tx = n.wx * shear;
        let tz = n.wz * shear;
        if (h > 20) {
          // Zero-mean sinusoidal directional wind shear separates upper/lower strata without net heading bias.
          const sv = 0.14 * Math.sin(h / 260);
          const cv = Math.cos(sv), sn = Math.sin(sv);
          const vx0 = tx, vz0 = tz;
          tx = vx0 * cv - vz0 * sn;
          tz = vx0 * sn + vz0 * cv;
        }
        if (hasField && h < 120) {
          sim.field(n.x, n.z, blast);
          const imp = (1 - h / 120) * 22;
          tx += imp * blast.wx;
          tz += imp * blast.wz;
        }
        const turbAmp = 0.16 + 0.30 * Math.hypot(n.wx, n.wz);
        curlNoise(n.x, n.z, now, turbAmp, eddy);
        const kEnt = -Math.expm1(-dt * (0.48 + 0.52 * saturate(n.age / 8)));
        n.vx += kEnt * (tx + eddy[0] - n.vx);
        n.vz += kEnt * (tz + eddy[1] - n.vz);
        const old = saturate(n.age / r.life);
        const rise = 0.25 * Math.exp(-n.age / 14) * (1 - old) + 0.18 * (eddy[0] - eddy[1]);
        n.vy += kEnt * (rise - n.vy);
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.z += n.vz * dt;
      }
      // If a live meteor was removed mid-air (e.g. ablated away without hitting ground), detach cleanly with tapered tip.
      if (r.live && r.proj && !sim.projectiles.includes(r.proj)) {
        sealRibbon(r, null, !r.primary);
      }
      const youngest = r.nodes[Math.max(0, r.count - 1)];
      if (!r.live && (r.count < 2 || youngest.age >= r.life)) {
        r.used = false;
        if (r.id != null) byId.delete(r.id);
        continue;
      }
      liveTotal++;
    }
    activeCount = liveTotal;
  }

  function render(alpha = 1) {
    const u = ctx.GRADE?.uniforms;
    if (!u?.tWakeSpine || !u?.uWakeCount) return false;
    if (!activeCount) {
      u.uWakeCount.value = 0;
      return supports();
    }
    if (!ensureTexture()) {
      u.uWakeCount.value = 0;
      return false;
    }
    let nAct = 0;
    for (let i = 0; i < maxRibbons; i++) {
      const r = ribbons[i];
      if (r.used && r.count >= 2) activeOrder[nAct++] = r;
    }
    const a = saturate(alpha);
    for (let row = 0; row < nAct; row++) {
      const r = activeOrder[row];
      const baseOff = row * WAKE_TEX_W * 4;
      const cnt = r.count;
      const nFirst = r.nodes[0];
      const nLast = r.nodes[cnt - 1];
      let tipX = nLast.x, tipY = nLast.y, tipZ = nLast.z;
      let tipArcS = nLast.arcS;
      let tipHeat = 0;
      if (r.live && r.proj) {
        const p = r.proj;
        tipX = p.px + a * (p.x - p.px);
        tipY = p.py + a * (p.y - p.py);
        tipZ = p.pz + a * (p.z - p.pz);
        const prev = r.nodes[cnt - 2];
        tipArcS = prev.arcS + Math.hypot(tipX - prev.bx, tipY - prev.by, tipZ - prev.bz);
        tipHeat = r.primary ? Math.max(0.08, saturate(p.heat)) : saturate(p.heat) * fragmentWakeEmit(p);
      }
      const c0x = nFirst.x, c0y = nFirst.y, c0z = nFirst.z;
      let maxDev = 0, minTubeR = Infinity, maxTubeR = 0;
      for (let k = 0; k < cnt; k++) {
        const n = r.nodes[k];
        const isLiveTip = r.live && k === cnt - 1;
        const px = isLiveTip ? tipX : n.x;
        const py = isLiveTip ? tipY : n.y;
        const pz = isLiveTip ? tipZ : n.z;
        const bx = isLiveTip ? tipX : n.bx;
        const by = isLiveTip ? tipY : n.by;
        const bz = isLiveTip ? tipZ : n.bz;
        const arc = isLiveTip ? tipArcS : n.arcS;
        const dev = Math.sqrt(distSqPointToSegment(px, py, pz, c0x, c0y, c0z, tipX, tipY, tipZ)) + n.rad * 2.05;
        if (dev > maxDev) maxDev = dev;
        if (n.rad < minTubeR) minTubeR = n.rad;
        if (n.rad > maxTubeR) maxTubeR = n.rad;
        let o = baseOff + k * 12;
        data[o++] = px; data[o++] = py; data[o++] = pz; data[o++] = n.rad;
        data[o++] = bx; data[o++] = by; data[o++] = bz; data[o++] = isLiveTip ? 0 : n.age;
        data[o++] = n.r0; data[o++] = n.density; data[o++] = n.heat; data[o++] = arc;
      }
      // Header texels 96..99: bounding capsule + tip/ribbon metadata + actual tube radius bounds.
      let ho = baseOff + 96 * 4;
      data[ho++] = c0x; data[ho++] = c0y; data[ho++] = c0z; data[ho++] = Math.max(8, maxDev);
      data[ho++] = tipX; data[ho++] = tipY; data[ho++] = tipZ; data[ho++] = cnt;
      data[ho++] = r.seed; data[ho++] = tipHeat; data[ho++] = tipArcS; data[ho++] = r.life;
      data[ho++] = Math.max(2, minTubeR); data[ho++] = Math.max(2, maxTubeR); data[ho++] = r.primary ? 1 : 0; data[ho++] = 0;
    }
    tex.needsUpdate = true;
    u.tWakeSpine.value = tex;
    u.uWakeCount.value = nAct;
    return true;
  }

  function reset() {
    tick = 0;
    activeCount = 0;
    byId.clear();
    for (let i = 0; i < maxRibbons; i++) {
      const r = ribbons[i];
      r.used = false; r.live = false; r.proj = null; r.id = null; r.count = 0;
    }
    if (ctx.GRADE?.uniforms?.uWakeCount) ctx.GRADE.uniforms.uWakeCount.value = 0;
  }

  scope?.trackCleanup?.(() => {
    reset();
    if (ctx.GRADE?.uniforms?.tWakeSpine) ctx.GRADE.uniforms.tWakeSpine.value = null;
  });

  return {
    launch, airburst, burnout, trail, step, render, reset, supports,
    count: () => activeCount,
    get visual() { return activeCount > 0 && supports(); },
    debug: () => ({ ribbons, activeCount, maxRibbons, tex }),
  };
}

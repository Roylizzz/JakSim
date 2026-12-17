import { BufferAttribute, BufferGeometry } from 'three';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Shared GLSL Sederberg-Parry 4-station cubic-Bezier Free-Form Deformation (FFD) with
// shortest-arc parallel-transport cross-section frames (zero gimbal flip, zero triangle inversion).
// Consumed identically by ghost-fall.js (color + depth + subdivided FFD meshes) and collapse-view.js.
export const FFD_EVAL_GLSL = `
vec4 ffdRotFromTo(vec3 a, vec3 b) {
  float d = dot(a, b);
  if (d < -0.999) {
    vec3 ortho = abs(a.x) < 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
    return vec4(normalize(cross(a, ortho)), 0.0);
  }
  return normalize(vec4(cross(a, b), 1.0 + d));
}
vec3 ffdApplyQ(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
vec3 evalBezierFFD(vec3 pRest, vec4 origInv, vec4 axisBlend, vec4 p0, vec4 p1, vec4 p2, vec4 p3, out vec4 outQ) {
  float invSpan = max(origInv.w, 1e-5);
  float span = 1.0 / invSpan;
  vec3 ax = axisBlend.xyz;
  vec3 relAll = pRest - origInv.xyz;
  float proj = dot(relAll, ax);
  float u = clamp(proj * invSpan, 0.0, 1.0);
  float iu = 1.0 - u;
  float b0 = iu * iu * iu;
  float b1 = 3.0 * iu * iu * u;
  float b2 = 3.0 * iu * u * u;
  float b3 = u * u * u;
  vec3 C = p0.xyz * b0 + p1.xyz * b1 + p2.xyz * b2 + p3.xyz * b3;
  float S = p0.w * b0 + p1.w * b1 + p2.w * b2 + p3.w * b3;
  vec3 dC = 3.0 * iu * iu * (p1.xyz - p0.xyz) + 6.0 * iu * u * (p2.xyz - p1.xyz) + 3.0 * u * u * (p3.xyz - p2.xyz);
  float dLen = length(dC);
  vec3 T = dLen > 1e-4 ? dC / dLen : ax;
  outQ = ffdRotFromTo(ax, T);
  vec3 relPerp = relAll - ax * (u * span);
  float uOver = proj - u * span;
  return C + T * (uOver * clamp(dLen * invSpan, 0.5, 2.5)) + ffdApplyQ(outQ, relPerp) * max(0.10, S);
}
`;

// Authoritative fast swept-segment intersection against the dynamic singularity SDF.
// Prevents fast-moving objects (up to ~300 m/s in TERMINAL_INFALL) from tunneling through
// the shrinking event horizon without ever force-deleting stragglers outside the boundary.
export function sweptHitAnomaly(evalSDF, x0, y0, z0, x1, y1, z1, well, margin = 0.02) {
  if (!well || !well.active || !(well.strength > 0.01)) return false;
  if (evalSDF(x1, y1, z1, well) <= margin) return true;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const segLen2 = dx * dx + dy * dy + dz * dz;
  if (segLen2 < 1e-4) return false;
  const baseY = well.groundY ?? well.baseY ?? 0;
  const cy = baseY + Math.max(0.5, well.Ry || 10) * 0.34;
  const tStar = clamp(((well.x - x0) * dx + (cy - y0) * dy + (well.z - z0) * dz) / segLen2, 0, 1);
  if (evalSDF(x0 + dx * tStar, y0 + dy * tStar, z0 + dz * tStar, well) <= margin) return true;
  for (let k = 1; k <= 3; k++) {
    const t = k * 0.25;
    if (evalSDF(x0 + dx * t, y0 + dy * t, z0 + dz * t, well) <= margin) return true;
  }
  return false;
}

// Create a 4-station Lagrangian cubic-Bezier FFD cage wrapping a building/landmark in world space.
// Vertical structures (Monas, towers, rukos) orient base->crown (+Y) so the crown whips into the
// void first; wide low-rise halls/malls orient far->near (+rHat) so the near facade streams in first.
export function createFfdLattice(b, well, matConst = null) {
  const cx = b.cx ?? b.px ?? 0;
  const cz = b.cz ?? b.pz ?? 0;
  const cut = b.cut ?? b.base ?? 0;
  const L = Math.max(4, b.L || 12);
  const w = Math.max(4, b.w || 10);
  const vertical = L >= w * 0.92;
  let ax = 0, ay = 1, az = 0;
  let ox = cx, oy = cut, oz = cz;
  let span = L;
  if (!vertical) {
    const rx = well ? well.x - cx : (b.dx || 1);
    const rz = well ? well.z - cz : (b.dz || 0);
    const rl = Math.hypot(rx, rz) || 1;
    ax = rx / rl; ay = 0; az = rz / rl;
    span = Math.max(6, w);
    ox = cx - ax * span * 0.5;
    oy = cut + L * 0.5;
    oz = cz - az * span * 0.5;
  }
  const restLen = span / 3;
  const ductility = clamp(matConst?.ductility ?? 0.25, 0.04, 0.9);
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const d = restLen * k;
    const px = ox + ax * d, py = oy + ay * d, pz = oz + az * d;
    pts.push({
      x: px, y: py, z: pz,
      px, py, pz,
      vx: 0, vy: 0, vz: 0,
      scale: 1,
      absorbed: false,
    });
  }
  return {
    origin: [ox, oy, oz],
    axis: [ax, ay, az],
    span,
    invSpan: 1 / Math.max(1e-4, span),
    restLen,
    vertical,
    ductility,
    maxStretch: 2.05 + ductility * 2.15,
    pts,
    blend: 0,
    absorption: 0,
    released: false,
    releaseAge: 0,
  };
}

const _kin = {};

// Advance the 4 Lagrangian FFD stations through the singularity velocity field with
// material-dependent strain-limited XPBD distance constraints and progressive per-station absorption.
// Returns true ONLY when ALL 4 stations (front through trailing tail) have crossed inside the void.
export function stepFfdLattice(ffd, b, well, evalSDF, dt, groundAt = null) {
  const pts = ffd.pts;
  const restLen = ffd.restLen;
  const deformOn = ALIEN_TUNING.dbgMeshDeform > 0.5;
  const tidalGain = deformOn ? clamp(ALIEN_TUNING.tidalStrength ?? 1.25, 0, 2.5) : 0;

  if (!well || !well.active || ffd.released) {
    // Rift pinched off before this structure reached the horizon: drop surviving warped mass under gravity!
    ffd.released = true;
    ffd.releaseAge += dt;
    let settled = 0;
    for (let k = 0; k < 4; k++) {
      const p = pts[k];
      if (p.absorbed) { settled++; continue; }
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.vy -= 14.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const gy = (groundAt ? groundAt(p.x, p.z) : (b.base ?? 0)) + 0.6;
      if (p.y <= gy) {
        p.y = gy;
        p.vx *= 0.42; p.vz *= 0.42; p.vy = 0;
        if (Math.hypot(p.vx, p.vz) < 0.6) settled++;
      } else {
        const drag = Math.exp(-dt * 0.55);
        p.vx *= drag; p.vz *= drag;
      }
      // Relax extreme elastic taper gently back toward plastic residual damage
      p.scale += (Math.max(0.55, p.scale) - p.scale) * Math.min(1, dt * 1.8);
    }
    for (let it = 0; it < 2; it++) {
      for (let k = 0; k < 3; k++) {
        const a = pts[k], c = pts[k + 1];
        if (a.absorbed || c.absorbed) continue;
        let dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z;
        if (Math.hypot(dx, dz) < 0.08 && Math.abs(dy) > 0.5) {
          // Break unstable dead-vertical pencil equilibrium toward the last rift pull direction so fallen towers settle flat
          dx += (b.dx || 0.7) * 0.18;
          dz += (b.dz || 0.7) * 0.18;
        }
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        const target = clamp(d, restLen * 0.72, restLen * 1.65);
        const corr = (d - target) / d * 0.5;
        a.x += dx * corr; a.y += dy * corr; a.z += dz * corr;
        c.x -= dx * corr; c.y -= dy * corr; c.z -= dz * corr;
      }
    }
    return (settled === 4 && ffd.releaseAge > 1.8) || (settled >= 1 && ffd.releaseAge > 7.5);
  }

  const baseY = well.groundY ?? well.baseY ?? 0;
  const Rx = Math.max(1.5, well.Rx || well.horizonR || 10);
  const Ry = Math.max(1.5, well.Ry || Rx * 0.76);
  const rEff = Math.max(Rx, Ry);
  const termK = well.collapsing ? 1.0 : clamp(well.terminalK || 0, 0, 1);
  const coreX = well.x, coreY = baseY + Ry * (well.collapsing ? 0.22 : 0.30), coreZ = well.z;
  const clipOn = ALIEN_TUNING.dbgClip > 0.5;

  if (!b.cageDetached) {
    // Anchored pre-fracture progressive bending: P0 stays rooted while P1..P3 lean & strain into the void.
    ffd.blend = Math.min(1, ffd.blend + dt * (termK > 0.1 ? 14 : 6.5));
    const fracAt = (well.collapsing || termK > 0.1) ? Math.min(b.cageFractureAt || 0.2, 0.08) : (b.cageFractureAt || 0.25);
    const fracK = clamp((b.t || 0) / Math.max(0.05, fracAt), 0, 1);
    const bendGain = (0.35 + 0.65 * fracK) * Math.max(0.25, tidalGain);
    for (let k = 1; k < 4; k++) {
      const p = pts[k];
      p.px = p.x; p.py = p.y; p.pz = p.z;
      const lever = (k / 3) * (k / 3);
      const kin = evalGravityKinematics(p.x, p.y, p.z, p.vx, p.vy, p.vz, well, 0.24 * lever * bendGain, dt, _kin);
      p.vx = (p.vx + kin.ax * dt) * Math.exp(-dt * 4.5);
      p.vy = (p.vy + kin.ay * dt) * Math.exp(-dt * 4.5);
      p.vz = (p.vz + kin.az * dt) * Math.exp(-dt * 4.5);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.scale = clamp(1 - 0.10 * lever * fracK * tidalGain, 0.78, 1.0);
    }
    // Keep anchored spine tightly strain-limited until detachment snaps the foundation
    const maxPre = restLen * (1 + 0.18 * (0.4 + ffd.ductility) * Math.max(0.2, tidalGain));
    for (let k = 0; k < 3; k++) {
      const a = pts[k], c = pts[k + 1];
      const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      if (d > maxPre || d < restLen * 0.85) {
        const tgt = clamp(d, restLen * 0.85, maxPre);
        const corr = (d - tgt) / d;
        const wA = k === 0 ? 0 : 0.35, wC = 1 - wA;
        a.x += dx * corr * wA; a.y += dy * corr * wA; a.z += dz * corr * wA;
        c.x -= dx * corr * wC; c.y -= dy * corr * wC; c.z -= dz * corr * wC;
      }
    }
    ffd.absorption = 0;
    return false;
  }

  // Detached Lagrangian advection: front station P3 dives faster into the horizon, trailing stations follow like silk!
  ffd.blend = Math.min(1, ffd.blend + dt * (termK > 0.1 ? 16 : 7.5));
  let absorbedCount = 0;
  let maxStretchAllow = 1.0;
  let meanRho = 0;
  for (let k = 0; k < 4; k++) {
    const p = pts[k];
    p.px = p.x; p.py = p.y; p.pz = p.z;
    if (p.absorbed) {
      absorbedCount++;
      // Hold swallowed leading station smoothly inside the pitch-black core so it pulls the tail in
      const pull = Math.min(1, dt * (15.5 + 16 * termK));
      p.x += (coreX - p.x) * pull;
      p.y += (coreY - p.y) * pull;
      p.z += (coreZ - p.z) * pull;
      p.vx *= 0.65; p.vy *= 0.65; p.vz *= 0.65;
      p.scale = Math.max(0.12, p.scale * Math.exp(-dt * 6.0));
      continue;
    }
    const dH = Math.hypot(well.x - p.x, well.z - p.z);
    const rho = dH / rEff;
    meanRho += rho * 0.25;
    // Differential tidal gradient + mass factor so crown/near-face dives decisively first like silk
    const uFrac = k / 3;
    const massK = (1.08 + 1.12 * uFrac) * (1 + 0.35 * termK);
    const kin = evalGravityKinematics(p.x, p.y, p.z, p.vx, p.vy, p.vz, well, massK, dt, _kin);
    // Use 3D radial direction weighting so a 180 m spire high above the dome curves straight down
    // into the aperture instead of overshooting horizontally past x=0 while still at y=100 m.
    const d3 = Math.hypot(coreX - p.x, coreY - p.y, coreZ - p.z) || 1;
    const horizScale = clamp(dH / d3, 0.25, 1.0);
    const pullScale = Math.sqrt(Math.max(0.25, ALIEN_TUNING.pullGMul ?? 6.0) / 2.85);
    const ayCapDown = (88 + 135 * termK + (1 - smoothstep(0.85, 2.4, rho)) * 225) * pullScale;
    const ayCapUp = (96 + 100 * termK) * pullScale;
    const ayEff = clamp(kin.ay, -ayCapDown, ayCapUp);
    p.vx += kin.ax * horizScale * dt;
    p.vy = (p.vy + ayEff * dt) * Math.exp(-dt * 1.15);
    p.vz += kin.az * horizScale * dt;
    // Damp horizontal velocity once passing straight over the dome crown so high spires funnel cleanly downward
    if (dH < Rx * 0.95 && p.y > baseY + Ry * 0.9) {
      const crownDamp = Math.exp(-dt * 5.8 * Math.max(1, pullScale));
      p.vx *= crownDamp;
      p.vz *= crownDamp;
    }
    // Continuous one-way spool tow when an adjacent station is already inside the event horizon
    if ((k > 0 && pts[k - 1].absorbed) || (k < 3 && pts[k + 1].absorbed)) {
      const tx = coreX - p.x, ty = coreY - p.y, tz = coreZ - p.z;
      const td = Math.hypot(tx, ty, tz) || 1;
      const towA = (185 + 260 * termK) * (well.strength || 1);
      p.vx += (tx / td) * towA * dt;
      p.vy += (ty / td) * towA * dt;
      p.vz += (tz / td) * towA * dt;
    }
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    if (sp > kin.maxSpeed) { const ks = kin.maxSpeed / sp; p.vx *= ks; p.vy *= ks; p.vz *= ks; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const gy = groundAt ? groundAt(p.x, p.z) : (b.base ?? baseY);
    if (dH > Rx * 0.90 && p.y < gy - 0.4) {
      p.y = gy - 0.4;
      if (p.vy < 0) p.vy = 0;
    }
    if (clipOn && sweptHitAnomaly(evalSDF, p.px, p.py, p.pz, p.x, p.y, p.z, well, 0.02)) {
      p.absorbed = true;
      absorbedCount++;
      well.notifyGulp?.(0.09);
    }
    const farToNear = 1 - smoothstep(2.2, 4.6, rho);
    const accretion = 1 - smoothstep(0.95, 2.2, rho);
    const speedK = clamp(sp / 105, 0, 1.25);
    const localAllow = 1 + (ffd.maxStretch - 1) * clamp(0.16 + 0.52 * farToNear + 0.48 * accretion + 0.32 * speedK + 0.62 * termK, 0, 1.5) * tidalGain;
    if (localAllow > maxStretchAllow) maxStretchAllow = localAllow;
  }

  // Strain-limited XPBD distance projection (2 symmetric sweeps) prevents inverted/spiked polygons
  // Scale-invariant stretch cap so both a 6 m kiosk and 132 m Monas elongate cleanly without spiking.
  const minSeg = restLen * 0.68;
  const maxSeg = restLen * Math.min(3.2, Math.max(1.02, maxStretchAllow));
  for (let it = 0; it < 2; it++) {
    for (let s = 0; s < 3; s++) {
      const k = it === 0 ? s : (2 - s);
      const a = pts[k], c = pts[k + 1];
      if (a.absorbed && c.absorbed) continue;
      const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z;
      const d = Math.hypot(dx, dy, dz) || 1e-4;
      // Never push an unabsorbed tail backward off an already-swallowed tip (one-way spool tow only!)
      const loSeg = (a.absorbed || c.absorbed) ? 0 : minSeg;
      if (d < loSeg || d > maxSeg) {
        const tgt = clamp(d, loSeg, maxSeg);
        const corr = (d - tgt) / d;
        // Swallowed tip acts like an anchor towing the trailing section through the event horizon
        const wA = a.absorbed ? 0.12 : c.absorbed ? 0.86 : 0.52;
        const wC = 1 - wA;
        a.x += dx * corr * wA; a.y += dy * corr * wA; a.z += dz * corr * wA;
        c.x -= dx * corr * wC; c.y -= dy * corr * wC; c.z -= dz * corr * wC;
      }
    }
  }

  // Re-check swept absorption after XPBD tow so fast towed tails cannot tunnel across the horizon
  if (clipOn && absorbedCount < 4) {
    for (let k = 0; k < 4; k++) {
      const p = pts[k];
      if (!p.absorbed && sweptHitAnomaly(evalSDF, p.px, p.py, p.pz, p.x, p.y, p.z, well, 0.02)) {
        p.absorbed = true;
        absorbedCount++;
        well.notifyGulp?.(0.08);
      }
    }
  }

  // Volume-preserving transverse compression + horizon funnel taper
  for (let k = 0; k < 4; k++) {
    const p = pts[k];
    if (p.absorbed) continue;
    let sumR = 0, cnt = 0;
    if (k > 0) { sumR += Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y, p.z - pts[k - 1].z) / restLen; cnt++; }
    if (k < 3) { sumR += Math.hypot(pts[k + 1].x - p.x, pts[k + 1].y - p.y, pts[k + 1].z - p.z) / restLen; cnt++; }
    const segStretch = cnt > 0 ? sumR / cnt : 1;
    const rho = Math.hypot(well.x - p.x, well.z - p.z) / rEff;
    const nearK = 1 - smoothstep(1.0, 3.8, rho);
    const accK = 1 - smoothstep(0.9, 2.0, rho);
    const funnel = deformOn ? (1 - (0.34 * nearK + 0.36 * accK) * Math.min(1.2, tidalGain)) * (1 - 0.32 * termK * accK) : 1;
    const volPinch = deformOn ? Math.pow(Math.max(0.75, segStretch), -0.52 * Math.min(1.25, 0.35 + 0.65 * tidalGain)) : 1;
    p.scale = clamp(volPinch * funnel, 0.14, 1.04);
  }

  // Continuous absorption progression [0..1]
  let frac = absorbedCount;
  if (absorbedCount < 4) {
    const tail = pts.find(p => !p.absorbed);
    if (tail) {
      const sdf = evalSDF(tail.x, tail.y, tail.z, well);
      frac += clamp(1 - Math.max(0, sdf) / 1.4, 0, 0.95);
    }
  }
  ffd.absorption = clamp(frac / 4, 0, 1);
  // Keep bounding centroid roughly aligned with unabsorbed middle for priority/debug/acoustics
  const mid = pts[1], mid2 = pts[2];
  ffd.meanRho = meanRho;
  b.pullOx = (mid.x + mid2.x) * 0.5 - (b.cx ?? b.px ?? 0);
  b.pullOy = (mid.y + mid2.y) * 0.5 - ((b.cut ?? 0) + (b.L ?? 10) * 0.5);
  b.pullOz = (mid.z + mid2.z) * 0.5 - (b.cz ?? b.pz ?? 0);
  return absorbedCount === 4;
}

// Lazy one-shot owner -> triangle start-index cache so extracting a single building from a
// 100k-tri city batch is O(building_tris) (~0.03 ms) instead of O(batch_tris). Zero per-frame allocs.
const ownerIndexCache = new WeakMap();
const hasCpuData = a => !!(a && (a.isInterleavedBufferAttribute ? a.data?.array?.length > 0 : a.array?.length > 0));

function getOwnerTriMap(geo) {
  const pos = geo.attributes?.position;
  const idx = geo.index;
  if (!hasCpuData(pos) || (idx && !hasCpuData(idx))) {
    ownerIndexCache.delete(geo);
    return null;
  }
  let map = ownerIndexCache.get(geo);
  if (map) return map;
  const aMeta = geo.attributes.aMeta;
  const aDmg = geo.attributes.aDamageId;
  if ((!aMeta && !aDmg) || (aMeta && !hasCpuData(aMeta)) || (aDmg && !hasCpuData(aDmg))) return null;
  map = new Map();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  const ownerAt = vi => {
    if (aMeta) {
      const mx = aMeta.getX(vi), my = aMeta.getY(vi), mz = aMeta.getZ(vi), mw = aMeta.getW(vi);
      if (!(mx === 0 && my === 0 && mz === 0 && mw === 1)) return Math.round(mx + 1);
    }
    if (aDmg) return Math.round(aDmg.getX(vi) + aDmg.getY(vi) * 256 + aDmg.getZ(vi) * 65536);
    return 0;
  };
  for (let t = 0; t < triCount; t++) {
    const v0 = idx ? idx.getX(t * 3) : t * 3;
    const ow = ownerAt(v0);
    if (ow <= 0) continue;
    let list = map.get(ow);
    if (!list) { list = []; map.set(ow, list); }
    list.push(t * 3);
  }
  ownerIndexCache.set(geo, map);
  return map;
}

// Extract a single owner's triangles once at detachment time and perform longest-edge midpoint
// subdivision whenever edges exceed maxEdge (so sparse 2-triangle walls bend smoothly like cloth
// while preserving 100% of UVs, normals, colors, logos, and material groups).
// Returns null if CPU arrays are evicted, multi-material groups are unsupported, or no subdivision is needed.
export function buildSubdividedOwnerGeometry(srcGeo, fid, maxEdge = 6.5, maxTris = 1600) {
  if (!srcGeo || srcGeo.groups?.length > 1) return null;
  const map = getOwnerTriMap(srcGeo);
  if (!map) return null;
  const triStarts = map.get(fid + 1);
  if (!triStarts || !triStarts.length || triStarts.length > maxTris) return null;
  const pos = srcGeo.attributes.position;
  const idx = srcGeo.index;
  if (!hasCpuData(pos) || (idx && !hasCpuData(idx))) {
    ownerIndexCache.delete(srcGeo);
    return null;
  }
  const attrNames = Object.keys(srcGeo.attributes).filter(n => !srcGeo.attributes[n].isInstancedBufferAttribute);
  const srcAttrs = attrNames.map(n => srcGeo.attributes[n]);
  if (!srcAttrs.every(hasCpuData)) return null;
  const vMax = pos.count;
  const maxE2 = maxEdge * maxEdge;

  // Quick check: skip allocation if the owner's mesh is already finely tessellated (all edges <= maxEdge)
  let needsSub = false;
  for (let i = 0; i < triStarts.length; i++) {
    const s = triStarts[i];
    const i0 = idx ? idx.getX(s) : s;
    const i1 = idx ? idx.getX(s + 1) : s + 1;
    const i2 = idx ? idx.getX(s + 2) : s + 2;
    if (i0 >= vMax || i1 >= vMax || i2 >= vMax) return null;
    const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
    const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
    const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);
    const d01 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
    const d12 = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
    const d20 = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;
    if (d01 > maxE2 || d12 > maxE2 || d20 > maxE2) { needsSub = true; break; }
  }
  if (!needsSub) return null;

  const itemSizes = srcAttrs.map(a => a.itemSize);
  const isNormAttr = attrNames.map(n => n === 'normal');
  const isFlatIntAttr = attrNames.map(n => n === 'aMeta' || n === 'aDamageId');
  const flat = attrNames.map(() => []);
  let vCount = 0;

  const pushSrcVert = vi => {
    for (let a = 0; a < srcAttrs.length; a++) {
      const sa = srcAttrs[a], sz = itemSizes[a], dst = flat[a];
      dst.push(sa.getX(vi));
      if (sz >= 2) dst.push(sa.getY(vi));
      if (sz >= 3) dst.push(sa.getZ(vi));
      if (sz >= 4) dst.push(sa.getW(vi));
    }
    return vCount++;
  };
  const pushMidVert = (va, vb) => {
    for (let a = 0; a < srcAttrs.length; a++) {
      const sz = itemSizes[a], dst = flat[a];
      const oa = va * sz, ob = vb * sz;
      if (isNormAttr[a] && sz === 3) {
        const nx = (dst[oa] + dst[ob]) * 0.5, ny = (dst[oa + 1] + dst[ob + 1]) * 0.5, nz = (dst[oa + 2] + dst[ob + 2]) * 0.5;
        const nl = Math.hypot(nx, ny, nz) || 1;
        dst.push(nx / nl, ny / nl, nz / nl);
      } else if (isFlatIntAttr[a]) {
        for (let c = 0; c < sz; c++) dst.push(dst[oa + c]);
      } else {
        for (let c = 0; c < sz; c++) dst.push((dst[oa + c] + dst[ob + c]) * 0.5);
      }
    }
    return vCount++;
  };

  let tris = [];
  for (let i = 0; i < triStarts.length; i++) {
    const s = triStarts[i];
    const i0 = idx ? idx.getX(s) : s;
    const i1 = idx ? idx.getX(s + 1) : s + 1;
    const i2 = idx ? idx.getX(s + 2) : s + 2;
    tris.push([pushSrcVert(i0), pushSrcVert(i1), pushSrcVert(i2)]);
  }

  const posArr = flat[attrNames.indexOf('position')];
  const dist2 = (va, vb) => {
    const dx = posArr[vb * 3] - posArr[va * 3];
    const dy = posArr[vb * 3 + 1] - posArr[va * 3 + 1];
    const dz = posArr[vb * 3 + 2] - posArr[va * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };

  for (let pass = 0; pass < 4 && tris.length < maxTris; pass++) {
    const next = [];
    let splitAny = false;
    for (let i = 0; i < tris.length; i++) {
      const [a, b, c] = tris[i];
      if (next.length + (tris.length - i) >= maxTris) { next.push(tris[i]); continue; }
      const d01 = dist2(a, b), d12 = dist2(b, c), d20 = dist2(c, a);
      const best = Math.max(d01, d12, d20);
      if (best <= maxE2) { next.push(tris[i]); continue; }
      splitAny = true;
      if (best === d01) { const m = pushMidVert(a, b); next.push([a, m, c], [m, b, c]); }
      else if (best === d12) { const m = pushMidVert(b, c); next.push([a, b, m], [a, m, c]); }
      else { const m = pushMidVert(c, a); next.push([a, b, m], [m, b, c]); }
    }
    tris = next;
    if (!splitAny) break;
  }

  const out = new BufferGeometry();
  for (let a = 0; a < attrNames.length; a++) {
    out.setAttribute(attrNames[a], new BufferAttribute(new Float32Array(flat[a]), itemSizes[a], false));
  }
  const indices = new Uint32Array(tris.length * 3);
  for (let i = 0; i < tris.length; i++) {
    indices[i * 3] = tris[i][0];
    indices[i * 3 + 1] = tris[i][1];
    indices[i * 3 + 2] = tris[i][2];
  }
  out.setIndex(new BufferAttribute(indices, 1));
  if (srcGeo.groups?.length === 1) out.addGroup(0, indices.length, srcGeo.groups[0].materialIndex);
  out.userData.noCold = true;
  out.userData.subdivided = true;
  out.computeBoundingSphere();
  if (out.boundingSphere) out.boundingSphere.radius += 680;
  return out;
}

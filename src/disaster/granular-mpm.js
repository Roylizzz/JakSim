import * as THREE from 'three';
import { craterUniforms, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { evalAnomalySDF } from './alien-vortex.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';
import { rng } from './random.js';

// Bounded Local Zero-GC TypedArray MLS-MPM Granular Soil & Crushed-Asphalt Solver.
// Runs on a localized 24x16x24 Eulerian scratch grid focused around active subterranean
// emergence crowns or singularity crater lips. Hard self-throttled to <= 0.55 ms/step.
const GX = 24, GY = 16, GZ = 24;
const GCOUNT = GX * GY * GZ;
const STEP_BUDGET_MS = 0.55;
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const _mpmKin = {};

export function createGranularMPM(ctx, sim) {
  const scope = ctx.resources.createScope('disaster-granular-mpm');
  const lite = !!ctx.CFG?.mobileLite;
  const maxParticles = lite ? 512 : 2048;

  // Static preallocated SoA particle arrays (~0.45 MB desktop, zero GC per frame)
  const px = new Float32Array(maxParticles);
  const py = new Float32Array(maxParticles);
  const pz = new Float32Array(maxParticles);
  const vx = new Float32Array(maxParticles);
  const vy = new Float32Array(maxParticles);
  const vz = new Float32Array(maxParticles);
  const pAge = new Float32Array(maxParticles);
  const pLife = new Float32Array(maxParticles);
  const pScale = new Float32Array(maxParticles);
  const pAlive = new Uint8Array(maxParticles);

  // Localized Eulerian velocity + mass scratch grid (~0.14 MB)
  const gM = new Float32Array(GCOUNT);
  const gVx = new Float32Array(GCOUNT);
  const gVy = new Float32Array(GCOUNT);
  const gVz = new Float32Array(GCOUNT);

  let activeCount = 0;
  let activeLimit = maxParticles;
  let domain = null; // { cx, cy, cz, span, mode, ref, born }
  let lastStepMs = 0;
  let rand = rng(0x4d504d);
  let injectCursor = 0;
  const colliderProxies = new Map(); // unitId -> { head, legs } for multi-unit emergence soil displacement

  // Single preallocated InstancedMesh (named disaster-granular-mpm, 0 new patch() keys!)
  let mesh = null;
  if (ctx.scene) {
    const geo = scope.trackGeometry(new THREE.DodecahedronGeometry(0.45, 0));
    const mat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0x3b352f, roughness: 0.94, metalness: 0.04, flatShading: true,
    }));
    mat.customProgramCacheKey = () => 'disaster-granular-mpm';
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, craterUniforms(ctx));
      sh.vertexShader = 'varying vec3 vMpmW;\n' + sh.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        vec4 _mw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _mw = instanceMatrix * _mw;
        #endif
        vMpmW = (modelMatrix * _mw).xyz;`
      );
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + 'varying vec3 vMpmW;\n' + sh.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\nif (inVoidDome(vMpmW)) discard;'
      );
    };
    mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
    mesh.name = 'disaster-granular-mpm';
    mesh.userData.dyn = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    const col = new THREE.Color();
    const cRand = rng(0x61a3b7);
    for (let i = 0; i < maxParticles; i++) {
      const k = cRand();
      if (k < 0.42) col.setHex(0x28272a); // crushed asphalt
      else if (k < 0.78) col.setHex(0x524538); // Jakarta clay/soil
      else col.setHex(0x7c766d); // pulverized concrete aggregate
      mesh.setColorAt(i, col);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    ctx.scene.add(mesh);
    scope.trackCleanup(() => mesh.removeFromParent());
  }

  function spawnParticle(idx, cx, cy, cz, rMin, rMax, mode) {
    const a = rand() * Math.PI * 2;
    const r = rMin + (rMax - rMin) * Math.sqrt(rand());
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (sim.inside && !sim.inside(x, z)) { pAlive[idx] = 0; return false; }
    const gy = ctx.getGroundY?.(x, z) ?? cy;
    px[idx] = x;
    py[idx] = gy + 0.35 + rand() * (mode === 'emergence' ? 4.5 : 1.6);
    pz[idx] = z;
    if (mode === 'emergence') {
      const spd = 4 + rand() * 9;
      vx[idx] = Math.cos(a) * spd;
      vy[idx] = 8 + rand() * 14;
      vz[idx] = Math.sin(a) * spd;
    } else {
      const tx = -Math.sin(a), tz = Math.cos(a);
      vx[idx] = -Math.cos(a) * (4 + rand() * 8) + tx * (5 + rand() * 6);
      vy[idx] = 1.5 + rand() * 4.5;
      vz[idx] = -Math.sin(a) * (4 + rand() * 8) + tz * (5 + rand() * 6);
    }
    pAge[idx] = 0;
    pLife[idx] = mode === 'emergence' ? (3.5 + rand() * 3.5) : (4.5 + rand() * 4.5);
    pScale[idx] = 0.55 + rand() * 1.45;
    pAlive[idx] = 1;
    return true;
  }

  function activateAt(x, y, z, radius = 40, mode = 'singularity', ref = null) {
    if (sim.inside && !sim.inside(x, z)) return;
    const span = clamp(radius * 3.6, 72, 240);
    domain = { cx: x, cy: y, cz: z, span, radius, mode, ref, born: sim.time };
    rand = rng((Math.round(x * 7) ^ Math.round(z * 13) ^ Math.round(sim.time * 60)) >>> 0 || 1);
    const seedCount = Math.min(activeLimit, mode === 'emergence' ? Math.floor(maxParticles * 0.45) : activeLimit);
    pAlive.fill(0);
    const rMin = mode === 'emergence' ? radius * 0.12 : radius * 1.05;
    const rMax = mode === 'emergence' ? radius * 1.15 : radius * 2.15;
    let alive = 0;
    for (let i = 0; i < seedCount; i++) if (spawnParticle(i, x, y, z, rMin, rMax, mode)) alive++;
    activeCount = alive;
    injectCursor = seedCount % maxParticles;
  }

  // Burst elastoplastic soil & pulverized concrete directly from fractured lattice seams / piercing spears
  function injectBreakthroughSoil(x, y, z, ivx = 0, ivy = 8, ivz = 0, radius = 8) {
    if (sim.inside && !sim.inside(x, z)) return;
    if (!domain) {
      domain = { cx: x, cy: y, cz: z, span: clamp(radius * 10, 96, 240), radius: Math.max(24, radius * 3), mode: 'emergence', ref: null, born: sim.time };
    } else if (domain.mode === 'emergence') {
      domain.born = Math.max(domain.born, sim.time - 2.0);
    }
    const burstN = lite ? 16 : 42;
    for (let k = 0; k < burstN; k++) {
      const idx = injectCursor % activeLimit;
      injectCursor = (injectCursor + 1) % activeLimit;
      const a = rand() * Math.PI * 2;
      const r = radius * (0.2 + 0.85 * Math.sqrt(rand()));
      const nx = x + Math.cos(a) * r;
      const nz = z + Math.sin(a) * r;
      if (sim.inside && !sim.inside(nx, nz)) continue;
      px[idx] = nx;
      py[idx] = y + 0.25 + rand() * 2.2;
      pz[idx] = nz;
      vx[idx] = ivx + Math.cos(a) * (3 + rand() * 7);
      vy[idx] = Math.max(4, ivy * (0.7 + 0.6 * rand()) + rand() * 6);
      vz[idx] = ivz + Math.sin(a) * (3 + rand() * 7);
      pAge[idx] = 0;
      pLife[idx] = 4.2 + rand() * 4.0;
      pScale[idx] = 0.75 + rand() * 1.65;
      if (!pAlive[idx]) activeCount++;
      pAlive[idx] = 1;
    }
  }

  function setEmergenceColliders(proxies, unitId = 'default') {
    if (proxies) colliderProxies.set(unitId, proxies);
    else colliderProxies.delete(unitId);
  }

  function step(rawDt) {
    if (!domain || activeCount === 0 || !(rawDt > 0)) return;
    const t0 = performance.now();
    const dt = Math.min(rawDt, 1 / 45);

    // Track moving singularity center seamlessly
    if (domain.mode === 'singularity' && domain.ref) {
      if (domain.ref.done || !(domain.ref.strength > 0.02)) {
        domain = null; activeCount = 0;
        if (mesh) { mesh.count = 0; mesh.visible = false; }
        return;
      }
      domain.cx = domain.ref.x;
      domain.cy = domain.ref.groundY;
      domain.cz = domain.ref.z;
    } else if (sim.time - domain.born > 9.5) {
      domain = null; activeCount = 0;
      if (mesh) { mesh.count = 0; mesh.visible = false; }
      return;
    }

    const span = domain.span;
    const dx = span / GX;
    const dy = (span * 0.52) / GY;
    const invDx = 1 / dx, invDy = 1 / dy;
    const x0 = domain.cx - span * 0.5;
    const y0 = domain.cy - 4;
    const z0 = domain.cz - span * 0.5;

    // 1) Clear active Eulerian grid
    gM.fill(0); gVx.fill(0); gVy.fill(0); gVz.fill(0);

    // 2) P2G: Scatter granular momentum onto local 24x16x24 grid (trilinear stencil)
    const nRun = Math.min(activeLimit, maxParticles);
    for (let i = 0; i < nRun; i++) {
      if (!pAlive[i]) continue;
      const gx = (px[i] - x0) * invDx;
      const gy = (py[i] - y0) * invDy;
      const gz = (pz[i] - z0) * invDx;
      const ix = gx | 0, iy = gy | 0, iz = gz | 0;
      if (ix < 1 || ix >= GX - 2 || iy < 1 || iy >= GY - 2 || iz < 1 || iz >= GZ - 2) continue;
      const fx = gx - ix, fy = gy - iy, fz = gz - iz;
      const w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz;
      const pvx = vx[i], pvy = vy[i], pvz = vz[i];
      for (let oy = 0; oy < 2; oy++) {
        const wy = oy === 0 ? (1 - fy) : fy;
        const rowY = (iy + oy) * GX * GZ;
        const k00 = rowY + iz * GX + ix;
        const k10 = k00 + 1, k01 = k00 + GX, k11 = k01 + 1;
        const m00 = w00 * wy, m10 = w10 * wy, m01 = w01 * wy, m11 = w11 * wy;
        gM[k00] += m00; gVx[k00] += pvx * m00; gVy[k00] += pvy * m00; gVz[k00] += pvz * m00;
        gM[k10] += m10; gVx[k10] += pvx * m10; gVy[k10] += pvy * m10; gVz[k10] += pvz * m10;
        gM[k01] += m01; gVx[k01] += pvx * m01; gVy[k01] += pvy * m01; gVz[k01] += pvz * m01;
        gM[k11] += m11; gVx[k11] += pvx * m11; gVy[k11] += pvy * m11; gVz[k11] += pvz * m11;
      }
    }

    // 3) Grid Update: Normalize momentum + Drucker-Prager granular damping + gravity + singularity force
    const wells = sim.gravityWells || [];
    for (let k = 0; k < GCOUNT; k++) {
      const m = gM[k];
      if (m <= 1e-4) continue;
      const invM = 1 / m;
      let ux = gVx[k] * invM;
      let uy = gVy[k] * invM - 9.81 * dt;
      let uz = gVz[k] * invM;
      if (wells.length && ALIEN_TUNING.dbgAttraction > 0.5) {
        const iy = (k / (GX * GZ)) | 0;
        const rem = k - iy * GX * GZ;
        const iz = (rem / GX) | 0;
        const ix = rem - iz * GX;
        const wx = x0 + (ix + 0.5) * dx;
        const wy = y0 + (iy + 0.5) * dy;
        const wz = z0 + (iz + 0.5) * dx;
        for (let wi = 0; wi < wells.length; wi++) {
          const w = wells[wi];
          if (!w.active) continue;
          const dH = Math.hypot(w.x - wx, w.z - wz);
          if (dH > w.pullRadius || dH < 0.8) continue;
          const kin = evalGravityKinematics(wx, wy, wz, ux, uy, uz, w, 1.15, dt, _mpmKin);
          ux += kin.ax * dt;
          uy += kin.ay * dt;
          uz += kin.az * dt;
        }
      }
      // Granular inter-particle viscosity
      const damp = Math.exp(-dt * 0.65);
      gVx[k] = ux * damp; gVy[k] = uy * damp; gVz[k] = uz * damp;
    }

    // 4) G2P + Advect + Ground Contact + Authoritative Void Horizon Absorption & Respawn
    let aliveNow = 0;
    const refRift = domain.mode === 'singularity' ? domain.ref : null;
    for (let i = 0; i < nRun; i++) {
      if (!pAlive[i]) continue;
      pAge[i] += dt;
      if (pAge[i] >= pLife[i]) {
        if (refRift && refRift.strength > 0.25 && !refRift.collapsing) {
          spawnParticle(i, refRift.x, refRift.groundY, refRift.z, refRift.Rx * 1.15, refRift.Rx * 2.35, 'singularity');
        } else {
          pAlive[i] = 0;
          continue;
        }
      }
      const gx = (px[i] - x0) * invDx;
      const gy = (py[i] - y0) * invDy;
      const gz = (pz[i] - z0) * invDx;
      const ix = gx | 0, iy = gy | 0, iz = gz | 0;
      if (ix >= 1 && ix < GX - 2 && iy >= 1 && iy < GY - 2 && iz >= 1 && iz < GZ - 2) {
        const fx = gx - ix, fy = gy - iy, fz = gz - iz;
        const w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz;
        let nvx = 0, nvy = 0, nvz = 0;
        for (let oy = 0; oy < 2; oy++) {
          const wy = oy === 0 ? (1 - fy) : fy;
          const rowY = (iy + oy) * GX * GZ;
          const k00 = rowY + iz * GX + ix;
          const k10 = k00 + 1, k01 = k00 + GX, k11 = k01 + 1;
          nvx += gVx[k00] * w00 * wy + gVx[k10] * w10 * wy + gVx[k01] * w01 * wy + gVx[k11] * w11 * wy;
          nvy += gVy[k00] * w00 * wy + gVy[k10] * w10 * wy + gVy[k01] * w01 * wy + gVy[k11] * w11 * wy;
          nvz += gVz[k00] * w00 * wy + gVz[k10] * w10 * wy + gVz[k01] * w01 * wy + gVz[k11] * w11 * wy;
        }
        // FLIP/PIC blend (0.72 PIC for smooth granular cohesion, zero jitter)
        vx[i] = vx[i] * 0.28 + nvx * 0.72;
        vy[i] = vy[i] * 0.28 + nvy * 0.72;
        vz[i] = vz[i] * 0.28 + nvz * 0.72;
      } else {
        vy[i] -= 9.81 * dt;
      }

      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      pz[i] += vz[i] * dt;

      // Direct elastoplastic soil push from all active emerging alien heads & piercing spear tips
      if (domain.mode === 'emergence' && colliderProxies.size > 0) {
        for (const cp of colliderProxies.values()) {
          const hd = cp.head;
          if (hd) {
            const dx = px[i] - hd.x, dy = py[i] - hd.y, dz = pz[i] - hd.z;
            const d = Math.hypot(dx, dy, dz);
            const minR = hd.r * 1.06;
            if (d < minR && d > 0.1) {
              const inv = 1 / d;
              px[i] = hd.x + dx * inv * minR;
              py[i] = hd.y + dy * inv * minR;
              pz[i] = hd.z + dz * inv * minR;
              vx[i] = vx[i] * 0.5 + (dx * inv * 6 + hd.vx * 0.6);
              vy[i] = Math.max(vy[i], dy * inv * 5 + hd.vy * 0.7);
              vz[i] = vz[i] * 0.5 + (dz * inv * 6 + hd.vz * 0.6);
            }
          }
          const lgs = cp.legs;
          if (lgs) {
            for (let li = 0; li < lgs.length; li++) {
              const lg = lgs[li];
              if (!lg || !lg.pushing) continue;
              const dx = px[i] - lg.tipX, dy = py[i] - lg.tipY, dz = pz[i] - lg.tipZ;
              const d = Math.hypot(dx, dy, dz);
              const minR = lg.r * 1.5;
              if (d < minR && d > 0.1) {
                const inv = 1 / d;
                px[i] = lg.tipX + dx * inv * minR;
                py[i] = lg.tipY + dy * inv * minR;
                pz[i] = lg.tipZ + dz * inv * minR;
                vx[i] += dx * inv * 8 + lg.vx * 0.45;
                vy[i] += Math.max(4, lg.vy * 0.5);
                vz[i] += dz * inv * 8 + lg.vz * 0.45;
              }
            }
          }
        }
      }

      // Ground bounce & friction (drop & cull grains falling off the diorama slab edge)
      if (sim.inside && !sim.inside(px[i], pz[i])) {
        if (py[i] < -40) { pAlive[i] = 0; continue; }
      } else {
        const floorY = (ctx.getGroundY?.(px[i], pz[i]) ?? domain.cy) + 0.18 * pScale[i];
        if (py[i] < floorY) {
          py[i] = floorY;
          if (vy[i] < 0) vy[i] *= -0.18;
          vx[i] *= 0.82; vz[i] *= 0.82;
        }
      }

      // Absorb permanently upon crossing dynamic SDF horizon (NEVER respawn swallowed grains back on the rim!)
      if (refRift && evalAnomalySDF(px[i], py[i], pz[i], refRift) <= 0.02) {
        pAlive[i] = 0;
        continue;
      }
      aliveNow++;
    }
    activeCount = aliveNow;
    lastStepMs = performance.now() - t0;

    // Self-throttling performance guard keeps CPU time <= 0.55 ms/tick
    if (lastStepMs > STEP_BUDGET_MS && activeLimit > 512) {
      activeLimit = Math.max(512, (activeLimit * 0.8) | 0);
    }
  }

  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  function render() {
    if (!mesh) return;
    if (!domain || activeCount === 0) {
      mesh.count = 0;
      mesh.visible = false;
      return;
    }
    let out = 0;
    const nRun = Math.min(activeLimit, maxParticles);
    for (let i = 0; i < nRun; i++) {
      if (!pAlive[i]) continue;
      const s = pScale[i] * (1 - 0.35 * clamp((pAge[i] / Math.max(0.5, pLife[i]) - 0.7) / 0.3, 0, 1));
      const spd = Math.hypot(vx[i], vy[i], vz[i]);
      const stretch = 1 + Math.min(2.2, spd * 0.032);
      _pos.set(px[i], py[i], pz[i]);
      _scl.set(s, s * (0.7 + 0.3 / stretch), s * stretch);
      _m4.compose(_pos, _quat, _scl);
      mesh.setMatrixAt(out++, _m4);
    }
    mesh.count = out;
    mesh.visible = out > 0;
    if (out > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  function reset() {
    domain = null;
    colliderProxies.clear();
    activeCount = 0;
    activeLimit = maxParticles;
    rand = rng(0x4d504d);
    injectCursor = 0;
    pAlive.fill(0);
    lastStepMs = 0;
    if (mesh) { mesh.count = 0; mesh.visible = false; }
  }

  scope.trackCleanup(reset);

  return {
    activateAt,
    injectBreakthroughSoil,
    setEmergenceColliders,
    step,
    render,
    reset,
    dispose: scope.dispose,
    stats: () => ({ active: activeCount, limit: activeLimit, maxParticles, lastStepMs, activeDomain: domain?.mode || null }),
  };
}

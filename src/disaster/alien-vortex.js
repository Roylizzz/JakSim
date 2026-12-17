import * as THREE from 'three';
import { rng } from './random.js';
import { craterUniforms } from './crater-shader.js';
import { basinUniforms } from './fountain-basins.js';
import { ALIEN_TUNING } from './alien-tuning.js';

const MAX_GPU_RIFTS = 2;
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// Authoritative JS mirror of evalDynamicVoidSDF (crater-shader.js & pipeline.js).
// Returns <= 0 inside the evolving event horizon, > 0 outside.
export function evalAnomalySDF(px, py, pz, r) {
  const Rx = Math.max(0.15, r.Rx || 0.15);
  const Ry = Math.max(0.15, r.Ry || 0.15);
  const Rz = Math.max(0.15, r.Rz || Rx);
  const relY = py - (r.groundY ?? r.baseY ?? 0);
  const relX = (px - r.x) - relY * (r.tiltX || 0);
  const relZ = (pz - r.z) - relY * (r.tiltZ || 0);
  const rr2 = (relX * relX) / (Rx * Rx) + (relZ * relZ) / (Rz * Rz);
  const dimple = clamp(r.dimple || 0, 0, 0.34);
  const hScale = Math.max(0.45, 1 - dimple * Math.exp(-rr2 / 0.19));
  const yn = Math.max(0, relY) / Math.max(0.08, Ry * hScale);
  let base = Math.sqrt(rr2 + yn * yn) - 1;
  const wAmp = r.waveAmp || 0;
  if (wAmp > 0.0005) {
    const phi = Math.atan2(relZ, relX);
    const elev = Math.atan2(Math.max(0, relY), Math.max(0.05, Math.hypot(relX, relZ)));
    const polarEnv = smooth((rr2 - 0.03) / 0.23) * smooth(yn / 0.16);
    const wp = r.wavePhase || 0;
    const wave = (0.62 * Math.sin(2 * phi - wp * 2.3 + elev * 1.4)
                + 0.38 * Math.cos(3 * phi + wp * 3.4 - elev * 1.1)) * wAmp * polarEnv;
    base += wave - (r.gulpEnv || 0) * 0.065 * polarEnv;
  }
  return base;
}

function buildVortexShardGeometry() {
  // Compact fractured angular prism (concrete / asphalt / glass / water ribbon) — 1 draw call.
  const g = new THREE.BoxGeometry(0.92, 0.36, 0.58);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const skew = 1 + 0.18 * Math.sin(i * 2.1);
    pos.setXYZ(i, x * skew, y * (1 + 0.14 * Math.cos(i * 1.7)), z * (1 - 0.12 * Math.sin(i * 3.1)));
  }
  g.computeVertexNormals();
  return g;
}

function createVortexVisual(ctx, scope, capacity) {
  const baseGeo = scope.trackGeometry(buildVortexShardGeometry());
  const geo = scope.trackGeometry(new THREE.InstancedBufferGeometry());
  geo.index = baseGeo.index;
  for (const k in baseGeo.attributes) geo.setAttribute(k, baseGeo.attributes[k]);

  // Per-instance deterministic orbital parameters:
  // aOrbA: (basePhase, radialPhase, altitudeBand, sizeScale)
  // aOrbB: (orbitSpeed, spinRate, riftSlot, tintSeed)
  const orbA = new Float32Array(capacity * 4);
  const orbB = new Float32Array(capacity * 4);
  const rand = rng(0x51a9e7);
  for (let i = 0; i < capacity; i++) {
    orbA[i * 4] = rand() * Math.PI * 2;
    orbA[i * 4 + 1] = rand();
    orbA[i * 4 + 2] = Math.pow(rand(), 1.35); // biased low along street -> rises over dome flank
    orbA[i * 4 + 3] = 0.24 + Math.pow(rand(), 2.0) * 1.05;
    orbB[i * 4] = 0.65 + rand() * 0.95;
    orbB[i * 4 + 1] = (rand() - 0.5) * 9.5;
    orbB[i * 4 + 2] = i & 1;
    orbB[i * 4 + 3] = rand();
  }
  geo.setAttribute('aOrbA', new THREE.InstancedBufferAttribute(orbA, 4));
  geo.setAttribute('aOrbB', new THREE.InstancedBufferAttribute(orbB, 4));
  geo.instanceCount = 0;

  const uniforms = {
    uVortexTime: { value: 0 },
    uVortexCount: { value: 0 },
    uTidal: { value: 1.25 },
    uPullSpd: { value: 1.75 },
    uSlabBounds: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) },
    // Per active rift (max 2):
    // uVortexA: [cx, groundY, cz, Rx]
    // uVortexB: [Ry, strength, spinSign, ringOuterR]
    // uVortexC: [pullRadius, collapsePinch, hasWater, 0]
    uVortexA: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uVortexB: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uVortexC: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uVortexD: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uSunDir: ctx.U?.uSunDir ?? { value: new THREE.Vector3(0.4, 0.85, -0.35) },
    uSunCol: ctx.U?.uSunCol ?? { value: new THREE.Color(1, 0.96, 0.9) },
    uAmbCol: ctx.U?.uAmbCol ?? { value: new THREE.Color(0.28, 0.30, 0.34) },
  };

  const mat = scope.trackMaterial(new THREE.ShaderMaterial({
    name: 'disaster-rift-vortex-mat',
    uniforms,
    toneMapped: false,
    vertexShader: `
      attribute vec4 aOrbA;
      attribute vec4 aOrbB;
      uniform float uVortexTime;
      uniform int uVortexCount;
      uniform float uTidal;
      uniform float uPullSpd;
      uniform vec4 uVortexA[2];
      uniform vec4 uVortexB[2];
      uniform vec4 uVortexC[2];
      varying vec3 vWorldPos;
      varying vec3 vNormW;
      varying float vHeat;
      varying float vTint;
      varying float vWater;
      varying float vVis;
      varying float vSlot;

      mat3 rotAxis(vec3 axis, float a) {
        float c = cos(a), s = sin(a), t = 1.0 - c;
        return mat3(
          t*axis.x*axis.x + c, t*axis.x*axis.y - s*axis.z, t*axis.x*axis.z + s*axis.y,
          t*axis.x*axis.y + s*axis.z, t*axis.y*axis.y + c, t*axis.y*axis.z - s*axis.x,
          t*axis.x*axis.z - s*axis.y, t*axis.y*axis.z + s*axis.x, t*axis.z*axis.z + c
        );
      }

      void main() {
        int slot = uVortexCount > 1 ? int(aOrbB.z) : 0;
        vec4 va = slot == 0 ? uVortexA[0] : uVortexA[1];
        vec4 vb = slot == 0 ? uVortexB[0] : uVortexB[1];
        vec4 vc = slot == 0 ? uVortexC[0] : uVortexC[1];
        float Rx = va.w, Ry = vb.x, str = vb.y;
        if (uVortexCount == 0 || str <= 0.01 || Rx <= 0.35 || Ry <= 0.35) {
          vVis = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        float outR = max(Rx * 3.4, vb.w * 2.15);
        float spinSign = vb.z >= 0.0 ? 1.0 : -1.0;

        // Direct straight-inward absorption stream during ACTIVE_ACCRETION -> surging radial drain during TERMINAL_INFALL / RAPID_PINCH_OFF (zero orbiting or pile-up!)
        float rushK = clamp(vc.y, 0.0, 1.0);
        float cycle = fract(aOrbA.y + uVortexTime * (0.44 + 0.30 * aOrbB.x) * max(0.35, uPullSpd) * (0.82 + 0.85 * str + 1.55 * rushK));
        float r = mix(outR, Rx * 0.68, pow(cycle, mix(1.35, 1.75, rushK)));
        float normR = clamp((r - Rx) / max(1.0, outR - Rx), 0.0, 1.0);

        // Straight radial infall by default (vc.w = activeSwirl = 0); optional gentle spiral only if user raises activeSwirl in /dev
        float swirlAmp = (1.0 - rushK) * max(0.0, vc.w);
        float theta = aOrbA.x + spinSign * swirlAmp * (uVortexTime * aOrbB.x * 0.95 + (1.0 - normR) * 2.15);
        // Ground-hugging straight-inward stream vanishing cleanly into the black core
        float lift = (1.0 - pow(normR, 0.68)) * (Ry * (0.04 + 0.22 * aOrbA.z));
        float hop = sin(cycle * 9.42 + aOrbA.x) * (0.28 + 0.55 * aOrbA.z) * normR * (1.0 - rushK * 0.85);
        float posY = max(0.28, lift + hop);
        vec3 offset = vec3(cos(theta) * r, posY, sin(theta) * r);
        vec3 center = va.xyz + offset;

        // Straight radial inward velocity & elongation axis toward event horizon
        vec3 radIn = normalize(vec3(-cos(theta), (Ry * 0.30 - posY) / max(3.0, r), -sin(theta)));
        vec3 tang = normalize(radIn + vec3(-sin(theta) * spinSign, 0.0, cos(theta) * spinSign) * (0.45 * swirlAmp));
        vec3 upRef = abs(tang.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 side = normalize(cross(upRef, tang));
        vec3 upv = cross(tang, side);

        // Subtle compact rubble chunks complementing real buildings/cars/trees (NO giant sharp polygon clutter; drains smoothly as it enters the soft horizon!)
        float isWater = (vc.z > 0.5 && aOrbB.w > 0.80) ? 1.0 : 0.0;
        float drainGate = mix(1.0, smoothstep(0.10, 0.38, cycle), rushK) * (1.0 - max(0.0, rushK - 0.65) * 2.6);
        float sizeGate = smoothstep(6.0, 20.0, Rx) * clamp(drainGate, 0.0, 1.0);
        float horizonTuck = smoothstep(0.0, 0.22, normR);
        float tidalK = pow(1.0 - normR, 1.50) * str * (1.0 + 0.55 * rushK) * clamp(uTidal, 0.0, 2.5);
        float spag = 1.0 + min(3.8, 2.25 * tidalK);
        float fadeIn = smoothstep(0.0, 0.14, cycle) * sizeGate * (0.18 + 0.82 * horizonTuck);
        float sz = aOrbA.w * fadeIn * clamp(str * 1.25, 0.0, 1.0) * clamp(Rx / 34.0, 0.65, 1.45);

        mat3 tumble = rotAxis(normalize(vec3(sin(aOrbA.x), 0.7, cos(aOrbA.x))), uVortexTime * aOrbB.y + aOrbA.x);
        vec3 pLoc = tumble * position;
        // Differential nose-taper: leading edge facing the horizon narrows tighter than trailing edge
        float nearBias = 0.72 + 0.56 * smoothstep(-0.45, 0.45, pLoc.x);
        float thinLoc = clamp(pow(1.0 + (spag - 1.0) * nearBias, -0.52), 0.22, 1.0);
        vec3 worldOff = (tang * (pLoc.x * spag) + upv * (pLoc.y * thinLoc) + side * (pLoc.z * thinLoc)) * sz;
        vec3 worldP = center + worldOff;
        vec3 nLoc = tumble * normal;

        vWorldPos = worldP;
        vNormW = normalize(tang * (nLoc.x / spag) + upv * (nLoc.y / thinLoc) + side * (nLoc.z / thinLoc));
        vHeat = pow(1.0 - normR, 2.3) * str;
        vTint = aOrbB.w;
        vWater = isWater;
        vVis = fadeIn * str;
        vSlot = float(slot);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uAmbCol;
      uniform vec4 uVortexA[2];
      uniform vec4 uVortexB[2];
      uniform vec4 uVortexD[2];
      uniform vec4 uSlabBounds;
      varying vec3 vWorldPos;
      varying vec3 vNormW;
      varying float vHeat;
      varying float vTint;
      varying float vWater;
      varying float vVis;
      varying float vSlot;
      void main() {
        if (vVis < 0.02) discard;
        if (vWorldPos.x < uSlabBounds.x || vWorldPos.x > uSlabBounds.z || vWorldPos.z < uSlabBounds.y || vWorldPos.z > uSlabBounds.w) discard;
        // Authoritative dynamic anisotropic void-boundary absorption clip
        vec4 va = vSlot < 0.5 ? uVortexA[0] : uVortexA[1];
        vec4 vb = vSlot < 0.5 ? uVortexB[0] : uVortexB[1];
        vec4 vd = vSlot < 0.5 ? uVortexD[0] : uVortexD[1];
        float Rx = max(0.25, va.w), Ry = max(0.25, vb.x), Rz = vd.x > 0.25 ? vd.x : Rx;
        vec3 rel = vWorldPos - va.xyz;
        rel.x -= rel.y * vd.y;
        rel.z -= rel.y * vd.z;
        vec3 q = vec3(rel.x / Rx, max(0.0, rel.y) / Ry, rel.z / Rz);
        if (dot(q, q) < 1.06) discard;

        vec3 N = normalize(vNormW);
        float ndl = max(0.0, dot(N, normalize(uSunDir)));
        vec3 alb = vWater > 0.5 ? vec3(0.14, 0.28, 0.36)
          : vTint < 0.34 ? vec3(0.38, 0.36, 0.33)
          : vTint < 0.66 ? vec3(0.16, 0.16, 0.17)
          : vTint < 0.85 ? vec3(0.44, 0.29, 0.21)
          : vec3(0.30, 0.38, 0.44);
        vec3 lit = alb * (uAmbCol * 1.15 + uSunCol * (0.25 + 0.95 * ndl));
        // Subtle neutral rubble lighting + restrained crimson rim bounce (zero glowing red lines when small!)
        float crimsonGate = smoothstep(8.0, 24.0, Rx) * (1.0 - clamp(vd.w * 2.0, 0.0, 0.35));
        vec3 crimson = vec3(0.65, 0.03, 0.08) * (vHeat * crimsonGate * 0.75);
        gl_FragColor = vec4(lit + crimson, 1.0);
      }
    `,
  }));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'disaster-rift-vortex';
  mesh.userData.dyn = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 36;
  ctx.scene.add(mesh);
  scope.trackCleanup(() => {
    mesh.removeFromParent();
  });

  function sync(simTime, activeRifts) {
    const attrOn = ALIEN_TUNING.dbgAttraction > 0.5;
    const count = attrOn ? Math.min(MAX_GPU_RIFTS, activeRifts.length) : 0;
    uniforms.uVortexTime.value = simTime;
    uniforms.uVortexCount.value = count;
    uniforms.uTidal.value = ALIEN_TUNING.dbgMeshDeform > 0.5 ? (ALIEN_TUNING.tidalStrength ?? 1.25) : 0;
    uniforms.uPullSpd.value = clamp(Math.sqrt(Math.max(0.25, ALIEN_TUNING.pullGMul ?? 6.0) / 1.95), 0.35, 2.2);
    if (Number.isFinite(ctx.SX0) && Number.isFinite(ctx.SX1) && Number.isFinite(ctx.SZ0) && Number.isFinite(ctx.SZ1)) {
      uniforms.uSlabBounds.value.set(ctx.SX0, ctx.SZ0, ctx.SX1, ctx.SZ1);
    }
    mesh.visible = count > 0;
    geo.instanceCount = count > 0 ? capacity : 0;
    for (let i = 0; i < MAX_GPU_RIFTS; i++) {
      const r = attrOn ? activeRifts[i] : null;
      if (r && r.strength > 0.01) {
        uniforms.uVortexA.value[i].set(r.x, r.groundY, r.z, r.Rx);
        uniforms.uVortexB.value[i].set(r.Ry, r.strength, r.spinSign, r.ringOuterR);
        const rush = Math.min(1, (r.terminalK || 0) * 0.65 + (r.collapsePinch || 0));
        uniforms.uVortexC.value[i].set(r.well?.pullRadius || 120, rush, r.hasWater ? 1 : 0, ALIEN_TUNING.activeSwirl);
        uniforms.uVortexD.value[i].set(r.Rz || r.Rx, r.tiltX || 0, r.tiltZ || 0, r.waveAmp || 0);
      } else {
        uniforms.uVortexA.value[i].set(0, 0, 0, 0);
        uniforms.uVortexB.value[i].set(1, 0, 1, 1);
        uniforms.uVortexC.value[i].set(1, 0, 0, 0);
        uniforms.uVortexD.value[i].set(1, 0, 0, 0);
      }
    }
  }

  return { mesh, sync };
}

/**
 * Authoritative Ground-Anchored Singularity Dome & Gravitational Absorption Manager.
 * Runs independent horizontal/vertical damped-spring membrane dynamics (Contact -> Expansion ->
 * Absorption -> Collapse), dispatches inward-only progressive destruction via sim.applyAlienGravityStage,
 * feeds craterUniforms void sink clipping, sim.gravityWells, GPU 3D inward fluid solver, and vortex shards.
 */
export function createAlienVortex(ctx, sim, scope) {
  const lite = !!ctx.CFG?.mobileLite;
  const capacity = lite ? 240 : 512;
  const visual = ctx.scene ? createVortexVisual(ctx, scope, capacity) : null;
  const rifts = [];
  const rebounds = [];
  let nextId = 1;
  let lastVoidCount = -1;

  function detectWaterNearby(x, z, radius) {
    if (sim.terrain?.waterAt?.(x, z)) return true;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      if (sim.terrain?.waterAt?.(x + Math.cos(ang) * radius * 0.65, z + Math.sin(ang) * radius * 0.65)) return true;
    }
    for (const basin of ctx.fountainBasins || []) {
      if (x + radius >= basin.x0 && x - radius <= basin.x1 && z + radius >= basin.z0 && z - radius <= basin.z1) {
        return true;
      }
    }
    return false;
  }

  function drainNearbyFountains(r) {
    const basins = ctx.fountainBasins;
    if (!basins?.length || r.Rx < 2.0) return;
    const drainR = r.Rx * 1.95;
    const words = basinUniforms(ctx).uDryBasins.value;
    for (let i = 0; i < basins.length; i++) {
      const b = basins[i];
      if (r.x + drainR < b.x0 || r.x - drainR > b.x1 || r.z + drainR < b.z0 || r.z - drainR > b.z1) continue;
      if (b.index >= 0 && b.index < words.length * 32) {
        words[b.index >> 5] |= 1 << (b.index & 31);
        r.hasWater = true;
      }
    }
  }

  function syncVoidUniforms() {
    const cu = craterUniforms(ctx);
    if (!cu?.uVoidCount) return;
    if (cu.uVoidCfg?.value) {
      cu.uVoidCfg.value[0] = ALIEN_TUNING.dbgMeshDeform > 0.5 ? 1 : 0;
      cu.uVoidCfg.value[1] = ALIEN_TUNING.dbgClip > 0.5 ? 1 : 0;
      cu.uVoidCfg.value[2] = ALIEN_TUNING.maxBendMul;
      cu.uVoidCfg.value[3] = ALIEN_TUNING.tidalStrength ?? 1.25;
    }
    if (cu.uSlabBounds?.value && Number.isFinite(ctx?.SX0) && Number.isFinite(ctx?.SZ0) && Number.isFinite(ctx?.SX1) && Number.isFinite(ctx?.SZ1)) {
      const sb = cu.uSlabBounds.value;
      sb[0] = ctx.SX0; sb[1] = ctx.SZ0; sb[2] = ctx.SX1; sb[3] = ctx.SZ1;
    }
    const domeArr = cu.uVoidDome.value;
    const paramArr = cu.uVoidParam.value;
    const waveArr = cu.uVoidWave?.value;
    const phaseArr = cu.uVoidPhase?.value;
    let count = 0;
    for (let i = 0; i < rifts.length && count < MAX_GPU_RIFTS; i++) {
      const r = rifts[i];
      if (!(r.strength > 0.01) || !(r.Rx > 0.25) || !(r.Ry > 0.25)) continue;
      const o = count * 4;
      domeArr[o] = r.x;
      domeArr[o + 1] = r.groundY;
      domeArr[o + 2] = r.z;
      domeArr[o + 3] = r.Rx;
      paramArr[o] = r.Ry;
      paramArr[o + 1] = r.strength;
      paramArr[o + 2] = r.spinSign * Math.max(0, ALIEN_TUNING.activeSwirl || 0);
      paramArr[o + 3] = r.well?.pullRadius || 160;
      if (waveArr) {
        waveArr[o] = r.Rz || r.Rx;
        waveArr[o + 1] = r.tiltX || 0;
        waveArr[o + 2] = r.tiltZ || 0;
        waveArr[o + 3] = r.waveAmp || 0;
      }
      if (phaseArr) {
        phaseArr[o] = r.wavePhase || 0;
        phaseArr[o + 1] = r.dimple || 0;
        phaseArr[o + 2] = r.gulpEnv || 0;
        phaseArr[o + 3] = r.terminalK || 0;
      }
      count++;
    }
    cu.uVoidCount.value = count;
    lastVoidCount = count;
    for (let i = count; i < MAX_GPU_RIFTS; i++) {
      const o = i * 4;
      domeArr[o + 3] = 0;
      paramArr[o] = 0;
      paramArr[o + 1] = 0;
      if (waveArr) { waveArr[o] = 0; waveArr[o + 3] = 0; }
      if (phaseArr) { phaseArr[o + 1] = 0; phaseArr[o + 2] = 0; phaseArr[o + 3] = 0; }
    }
  }

  function openRift(spec, x, y, z, seed, tripodRef = null, handoff = null) {
    const id = nextId++;
    const spinSign = (seed & 1) ? 1 : -1;
    const targetRx = spec.domeRx || spec.horizonR || 13.5;
    const targetRy = spec.domeRy || targetRx * 0.58;
    const targetRingR = targetRx * 2.15;
    const contactDur = clamp(handoff?.contactDur ?? spec.contactDur ?? 0.065, 0.05, 0.08);
    const formDur = clamp(handoff?.formDur ?? spec.formDur ?? 0.24, 0.15, 0.30);
    const impactBaseR = handoff?.baseR ?? spec.projectileR ?? targetRx * 0.08;
    // Seamless handoff from the impacting elongated teardrop into a vertically squashed pancake!
    const startRx = Math.max(impactBaseR * 2.4, targetRx * 0.24);
    const startRy = Math.max(impactBaseR * 0.42, targetRy * 0.085);
    const startRingR = Math.max(impactBaseR * 4.4, targetRx * 0.72);
    const origX = x, origZ = z;
    let wasClamped = false;
    if (sim.clampInside) {
      const margin = Math.min(260, Math.max(40, targetRx * 1.15));
      const clamped = sim.clampInside(x, z, margin);
      wasClamped = clamped.x !== origX || clamped.z !== origZ;
      x = clamped.x;
      z = clamped.z;
    }
    // Anchor to undeformed street-level terrain so the dome & accretion ring never sink into the crater they carve beneath themselves.
    const undeformedY = ctx.terrain?.getBaseY?.(x, z);
    const baseY = Number.isFinite(undeformedY) ? undeformedY
      : (Number.isFinite(y) && !wasClamped ? y : (ctx.getGroundY?.(x, z) ?? 0));
    const pullRadius = Math.max(68, (spec.reach || 210) * 0.85);
    const clearR = Math.min((spec.reach || 210) * 0.72, Math.max((spec.crater || 24) * 1.4, targetRx * 2.8));

    const rift = {
      id,
      seed: seed >>> 0,
      spec,
      anchorX: x,
      anchorY: baseY,
      anchorZ: z,
      x,
      y: baseY,
      groundY: baseY,
      z,
      spinSign,
      born: sim.time,
      age: 0,
      phase: 'CONTACT',
      terminal: false,
      terminalStart: Infinity,
      terminalK: 0,
      collapsing: false,
      collapseStart: Infinity,
      collapseStartRx: targetRx,
      collapseStartRz: targetRx,
      collapseStartRy: targetRy,
      collapseStartRingR: targetRingR,
      done: false,
      // Dynamic anisotropic gravitational membrane state (Rx, Ry, Rz + precession + traveling waves + mass gulp)
      contactDur,
      formDur,
      targetRx,
      targetRy,
      targetRingR,
      Rx: startRx,
      rxVel: targetRx * 6.4,
      Rz: startRx * 0.94,
      rzVel: targetRx * 5.9,
      Ry: startRy,
      ryVel: -targetRy * 0.9,
      ringOuterR: startRingR,
      ringVel: targetRingR * 5.2,
      dimple: 0.30,
      tiltX: 0,
      tiltZ: 0,
      waveAmp: 0.036,
      wavePhase: (seed & 0xff) * 0.024,
      gulpEnv: 0,
      massIngested: 0,
      distortionEnv: 0.62,
      horizonR: targetRx,
      currentHorizonR: startRx,
      diskOuterR: startRingR,
      strength: 0.78,
      collapsePinch: 0,
      hasWater: detectWaterNearby(x, z, Math.max(45, targetRingR * 2.1)),
      tripodRef,
      pulsesFired: 0,
      outageUntil: sim.time + ((spec.formDur || 0.72) + (spec.riftDur || 8.6) + (spec.collapseDur || 1.5) + 38),
      well: null,
      unsubHazard: null,
      notifyGulp(massNorm = 0.25) {
        const m = clamp(massNorm, 0.05, 1.0);
        rift.gulpEnv = Math.min(1.0, rift.gulpEnv + m * 0.42);
        rift.massIngested += m;
      },
      metrics: { peakRx: 0, peakRy: 0, maxOvershootRx: 0, maxAniso: 0, maxDrift: 0 },
    };

    // Authoritative world-space gravity attractor shared across physics, cages, fluid, debris, vehicles, trees
    rift.well = {
      id: `rift:${id}`,
      mode: 'gravity_inward',
      implode: true,
      x: rift.x,
      y: rift.groundY + rift.Ry * 0.38,
      baseY: rift.groundY,
      z: rift.z,
      Rx: rift.Rx,
      Ry: rift.Ry,
      Rz: rift.Rz,
      tiltX: 0,
      tiltZ: 0,
      waveAmp: rift.waveAmp,
      wavePhase: rift.wavePhase,
      dimple: rift.dimple,
      gulpEnv: 0,
      horizonR: rift.Rx,
      targetRx,
      clearR,
      coreR: Math.max(10, (spec.crater || 24) * 0.78),
      pullRadius,
      pullG: spec.pullG || 132,
      spinSign,
      strength: rift.strength,
      terminalK: 0,
      collapsing: false,
      collapsePinch: 0,
      attractOn: ALIEN_TUNING.dbgAttraction > 0.5,
      active: true,
      notifyGulp: rift.notifyGulp,
    };
    sim.gravityWells?.push(rift.well);

    // Universal hazardField source: inward suction wind + collapse risk + local power blackout
    rift.unsubHazard = sim.hazardField?.registerFieldSource?.(`rift:${id}`, (px, _py, pz, time, out) => {
      const dx = rift.x - px, dz = rift.z - pz;
      const d = Math.hypot(dx, dz);
      const outR = (spec.reach || 210) * 1.15;
      if (d > outR) return out;
      if (time < rift.outageUntil) {
        const fade = Math.min(1, (rift.outageUntil - time) / 10);
        out.outage = Math.max(out.outage, fade * (1 - Math.max(0, (d / outR - 0.65) / 0.35)));
      }
      if (rift.strength > 0.02 && d < spec.reach) {
        const inv = 1 / Math.max(1.5, d);
        const ux = dx * inv, uz = dz * inv;
        const fall = Math.max(0, 1 - d / spec.reach);
        const pull = rift.strength * (fall ** 1.32);
        out.overpressure = Math.max(out.overpressure, pull * 0.62);
        out.windX += (ux * 0.97 - uz * 0.12 * spinSign) * pull * 54;
        out.windZ += (uz * 0.97 + ux * 0.12 * spinSign) * pull * 54;
        out.collapseRisk = Math.max(out.collapseRisk, pull * 0.96);
        out.severity = Math.max(out.severity, Math.min(1, pull * 1.15));
        if (d < Math.max(rift.Rx * 2.1, spec.crater * 0.95)) out.blocked = true;
      }
      return out;
    }, { kind: 'alien-rift', x, z });

    // Night power outage ledger zone synced to GRADE uOutages
    sim.ledger?.zones?.push({
      event: { id: `rift:${id}`, x, z, reach: spec.reach * 1.15, time: sim.time, speed: 420 },
      radius: spec.reach * 1.15,
      until: rift.outageUntil,
      outage: true,
    });

    rifts.push(rift);
    // Immediate frame-0 gravitational onset (skipped cleanly when Physical Attraction debug toggle is OFF!)
    rift.pulsesFired = 1;
    if (ALIEN_TUNING.dbgAttraction > 0.5) emitGravityStage(rift, 1);
    sim.effects?.startAlienFluid?.(rift);
    if (ALIEN_TUNING.mpmEnabled > 0.5 && ALIEN_TUNING.dbgAttraction > 0.5) {
      sim.granular?.activateAt?.(x, baseY, z, targetRx, 'singularity', rift);
    }
    syncVoidUniforms();
    return id;
  }

  // Phase 02: TERMINAL_INFALL (pull & directional suction blur surge simultaneously; dome holds taut; rebound strictly OFF)
  function beginTerminalInfall(r) {
    if (!r || r.terminal || r.collapsing) return;
    r.terminal = true;
    r.terminalStart = sim.time;
    r.phase = 'TERMINAL_INFALL';
    if (r.pulsesFired < 4) { r.pulsesFired = 4; emitGravityStage(r, 4); }
  }

  // Phase 03: PINCH_OFF (instant nonlinear contraction, lensing contracts, crimson light extinguishes; rebound fires strictly at cu >= 1)
  function beginPinchOff(r) {
    if (!r || r.collapsing) return;
    r.terminal = false;
    r.terminalK = 1.0;
    r.collapsing = true;
    if (r.well) r.well.collapsing = true;
    r.collapseStart = sim.time;
    r.collapseStartRx = Math.max(0.5, r.Rx);
    r.collapseStartRz = Math.max(0.5, r.Rz);
    r.collapseStartRy = Math.max(0.5, r.Ry);
    r.collapseStartRingR = Math.max(1.0, r.ringOuterR);
    r.phase = 'RAPID_PINCH_OFF';
    // Single authoritative audio cue right at pinch-off onset so 220 ms choke -> vacuum snap -> rebound stays locked!
    sim.acoustics?.alienRiftCollapse?.(r.id, r.x, r.groundY, r.z, r.spec?.power || 1);
  }

  function triggerCollapse(id) {
    const r = rifts.find(it => it.id === id);
    if (!r) return;
    if (!r.terminal && !r.collapsing) beginTerminalInfall(r);
  }

  function emitGravityStage(r, stage) {
    if (ALIEN_TUNING.dbgAttraction < 0.5) return;
    const spec = r.spec;
    const reachMul = stage === 1 ? 0.38 : stage === 2 ? 0.56 : 0.72;
    const reach = stage === 4 ? Math.min(spec.reach * 0.72, r.targetRx * 2.8) : spec.reach * reachMul;
    // Single persistent implosion crater per rift (emitted at stage 2 once the dome conceals the core,
    // avoiding duplicate overlapping craters and redundant terrain-tile rebuilds at the same anchor).
    const crater = stage === 2 ? spec.crater : 0;
    const depth = stage === 2 ? spec.depth : 0;
    const strength = (stage === 1 ? 0.78 : stage === 2 ? 1.02 : stage === 3 ? 1.24 : 1.50) * (spec.power || 1);
    const e = {
      id: `rift:${r.id}:g${stage}`,
      riftId: r.id,
      size: spec.kind || 'colossus',
      seed: (r.seed ^ Math.imul(stage, 0x9e3779b1)) >>> 0,
      time: sim.time,
      x: r.x,
      y: r.groundY,
      z: r.z,
      vx: 0,
      vy: 0,
      vz: 0,
      fid: -1,
      alien: true,
      implode: true,
      mode: 'gravity_inward',
      spinSign: r.spinSign,
      secondary: false,
      water: false,
      crater,
      depth,
      domeRx: r.targetRx,
      reach,
      outer: Math.min(spec.outer || reach * 1.2, reach * 1.25),
      speed: 2200,
      strength,
      radius: Math.max(4, (crater || r.targetRx) * 0.55),
    };
    sim.applyAlienGravityStage?.(e);
  }

  function step(dt) {
    // Advance active post-pinch-off rebound & atmospheric aftermath events (single authoritative 5-phase clock)
    for (let ri = rebounds.length - 1; ri >= 0; ri--) {
      const rb = rebounds[ri];
      rb.age = sim.time - rb.born;
      rb.phase = rb.age < rb.dur ? 'IMMEDIATE_VOLUMETRIC_REBOUND' : 'TURBULENT_AFTERMATH';
      if (rb.age >= rb.relaxLife || rb.age < -1e-6) rebounds.splice(ri, 1);
    }
    // Prune expired rift outage ledger zones so long encounters never leak into mobility/optics scans.
    const zones = sim.ledger?.zones;
    if (zones?.length) {
      for (let zi = zones.length - 1; zi >= 0; zi--) {
        const z = zones[zi];
        if (z?.event?.id?.startsWith?.('rift:') && sim.time > z.until) zones.splice(zi, 1);
      }
    }
    if (!rifts.length) {
      if (lastVoidCount !== 0) syncVoidUniforms();
      return;
    }
    for (let i = rifts.length - 1; i >= 0; i--) {
      const r = rifts[i];
      r.age = sim.time - r.born;
      const contactDur = r.contactDur || 0.065;
      const formDur = r.formDur || 0.24;
      const formEnd = contactDur + formDur;
      const collapseDur = Math.max(0.08, r.spec.collapseDur ?? 0.22);
      r.gulpEnv *= Math.exp(-dt * 5.8);
      r.wavePhase += dt * (2.6 + 1.4 * r.strength + 1.8 * r.gulpEnv) * r.spinSign;

      if (!r.collapsing) {
        let goalRx, goalRy, goalRz, goalRingR, goalDimple, kRx, cRx, kRy, cRy;
        const sOff = (r.seed & 1023) * 0.017;
        // Subtle damped Lissajous lateral drift locked coherently to the terrain surface
        const driftEnv = smooth(clamp((r.age - contactDur) / Math.max(0.15, formDur), 0, 1));
        const driftMag = r.targetRx * 0.095 * driftEnv;
        const dX = Math.sin(r.age * 2.38 + sOff) * driftMag;
        const dZ = Math.cos(r.age * 3.82 - sOff * 0.7) * driftMag * 0.85;
        r.x = r.anchorX + dX;
        r.z = r.anchorZ + dZ;
        const uY = ctx.terrain?.getBaseY?.(r.x, r.z);
        r.groundY = Number.isFinite(uY) ? uY : (Number.isFinite(r.anchorY) ? r.anchorY : r.groundY);
        r.y = r.groundY;
        r.metrics.maxDrift = Math.max(r.metrics.maxDrift, Math.hypot(dX, dZ));

        // Gravitational axis precession nutation (<= 0.12 rad)
        r.tiltX = 0.095 * Math.sin(r.age * 1.9 + sOff) * driftEnv;
        r.tiltZ = 0.095 * Math.cos(r.age * 1.55 - sOff) * driftEnv;

        if (r.age < contactDur) {
          // Phase 4 (CONTACT, 50-80 ms): vertical pancake squash + rapid horizontal lateral flare embedded in terrain.
          r.phase = 'CONTACT';
          const cu = smooth(r.age / contactDur);
          goalRx = r.targetRx * (0.28 + 0.44 * cu);
          goalRz = goalRx * (1 - 0.08 * (1 - cu));
          goalRy = r.targetRy * (0.08 + 0.14 * cu * cu);
          goalRingR = r.targetRingR * (0.58 + 0.38 * cu);
          goalDimple = 0.30 * (1 - 0.40 * cu);
          kRx = 185; cRx = 16.0; kRy = 160; cRy = 15.0;
          r.strength = 0.78 + 0.22 * cu;
          r.distortionEnv = 0.68 + 0.32 * cu;
          r.waveAmp = 0.048 + 0.014 * cu;
        } else if (r.age < formEnd) {
          // Phase 5 (FORMATION, 150-300 ms): continuous elastic morph from squashed pancake into dynamic black hemisphere.
          r.phase = 'FORMATION';
          const rawEu = clamp((r.age - contactDur) / formDur, 0, 1);
          const eu = 1 - Math.pow(1 - rawEu, 1.9);
          const aniso = 0.055 * Math.sin(r.age * 6.4 + sOff) * (1 - 0.4 * eu);
          goalRx = r.targetRx * (0.72 + 0.34 * eu) * (1 + aniso);
          goalRz = r.targetRx * (0.72 + 0.34 * eu) * (1 - aniso);
          goalRy = r.targetRy * (0.20 + 0.88 * eu);
          goalRingR = r.targetRingR * (0.92 + 0.14 * eu);
          goalDimple = 0.18 * (1 - eu) + 0.04 * Math.sin(eu * Math.PI);
          kRx = 285; cRx = 22.0; kRy = 275; cRy = 21.0;
          r.strength = 1.0;
          r.distortionEnv = 1.0;
          r.waveAmp = 0.044 * (1 - 0.55 * eu) + 0.014 * r.gulpEnv;
        } else if (r.terminal) {
          // PHASE 02 — TERMINAL_INFALL: dome stays taut (subtle 10% tightening), pull & suction blur surge dramatically, rebound stays strictly 0!
          r.phase = 'TERMINAL_INFALL';
          const termDur = Math.max(0.10, ALIEN_TUNING.terminalDur ?? 0.24);
          const tu = clamp((sim.time - r.terminalStart) / termDur, 0, 1);
          r.terminalK = smooth(tu);
          const taut = 1.0 - 0.16 * r.terminalK;
          const shiver = 0.020 * Math.sin(r.age * 28.0 + sOff) * r.terminalK;
          r.x += (r.anchorX - r.x) * Math.min(1, dt * 6.5);
          r.z += (r.anchorZ - r.z) * Math.min(1, dt * 6.5);
          goalRx = r.targetRx * (taut + shiver);
          goalRz = r.targetRx * (taut - shiver);
          goalRy = r.targetRy * (1.0 - 0.08 * r.terminalK);
          goalRingR = r.targetRingR * (1.0 - 0.18 * r.terminalK);
          goalDimple = 0.09 + 0.07 * r.terminalK;
          kRx = 62; cRx = 10.5; kRy = 52; cRy = 9.5;
          r.strength = 1.0;
          r.distortionEnv = 1.0 + 0.35 * r.terminalK;
          r.waveAmp = clamp(0.036 + 0.024 * r.terminalK, 0.02, 0.068);
          if (tu >= 1) beginPinchOff(r);
        } else {
          // PHASE 01 — ACTIVE_ACCRETION: objects pull straight inward and vanish on contact (no orbiting or pile-up)
          r.phase = 'ACTIVE_ACCRETION';
          r.terminalK = 0;
          const tAbs = r.age - formEnd;
          // Smooth taut glossy black dome (restrained dense pulsation + clean reference silhouette)
          const lowPulse = 0.020 * Math.sin(tAbs * 4.4 + sOff) + 0.010 * Math.cos(tAbs * 9.2 - sOff);
          const aniso = 0.022 * Math.sin(tAbs * 2.1 + sOff * 1.3);
          const gulpK = 0.042 * r.gulpEnv;
          goalRx = r.targetRx * (1 + lowPulse + aniso + gulpK);
          goalRz = r.targetRx * (1 + lowPulse - aniso + gulpK * 0.8);
          goalRy = r.targetRy * (1 + 0.022 * Math.sin(tAbs * 2.8 - 0.8 + sOff) + gulpK * 0.75);
          goalRingR = r.targetRingR * (1 + 0.028 * Math.sin(tAbs * 2.6) + gulpK * 0.45);
          goalDimple = 0.024 + 0.014 * Math.sin(tAbs * 3.4 + sOff) + 0.025 * r.gulpEnv;
          kRx = 38; cRx = 8.4; kRy = 32; cRy = 7.8;
          r.strength = 1.0;
          r.distortionEnv = 1.0;
          r.waveAmp = clamp(0.014 + 0.008 * Math.sin(tAbs * 2.0 + sOff) + 0.012 * r.gulpEnv, 0.008, 0.032);
        }

        // Integrate independent triaxial damped springs (Rx, Rz, Ry)
        r.rxVel += ((goalRx - r.Rx) * kRx - r.rxVel * cRx) * dt;
        r.rzVel += ((goalRz - r.Rz) * kRx - r.rzVel * cRx) * dt;
        r.ryVel += ((goalRy - r.Ry) * kRy - r.ryVel * cRy) * dt;
        r.ringVel += ((goalRingR - r.ringOuterR) * 34 - r.ringVel * 7.2) * dt;
        r.Rx = Math.max(0.35, r.Rx + r.rxVel * dt);
        r.Rz = Math.max(0.35, r.Rz + r.rzVel * dt);
        r.Ry = Math.max(0.30, r.Ry + r.ryVel * dt);
        r.ringOuterR = Math.max(Math.max(r.Rx, r.Rz) * 1.25, r.ringOuterR + r.ringVel * dt);
        r.dimple += (goalDimple - r.dimple) * Math.min(1, dt * 7.5);
        r.collapsePinch = 0;

        r.metrics.peakRx = Math.max(r.metrics.peakRx, r.Rx);
        r.metrics.peakRy = Math.max(r.metrics.peakRy, r.Ry);
        r.metrics.maxOvershootRx = Math.max(r.metrics.maxOvershootRx, r.Rx / Math.max(1, r.targetRx));
        r.metrics.maxAniso = Math.max(r.metrics.maxAniso, Math.abs(r.Rx - r.Rz) / Math.max(1, r.targetRx));

        // Rapid continuous structural ramp: Stage 1 already fired on frame 0; Stage 2 & 3 escalate rapidly
        if (r.pulsesFired < 2 && r.age >= 0.28) { r.pulsesFired = 2; emitGravityStage(r, 2); drainNearbyFountains(r); }
        if (r.pulsesFired < 3 && r.age >= 0.78) { r.pulsesFired = 3; emitGravityStage(r, 3); drainNearbyFountains(r); }

        if (!r.terminal && !r.collapsing && r.age >= formEnd + (r.spec.riftDur || 8.6) + 0.6) {
          beginTerminalInfall(r);
        }
      } else {
        // PHASE 03: RAPID_PINCH_OFF accelerating implosion (100% -> 70% -> 39% -> pinpoint -> 0%) before rebound.
        r.phase = 'RAPID_PINCH_OFF';
        r.terminalK = 1.0;
        const cu = clamp((sim.time - r.collapseStart) / collapseDur, 0, 1);
        const shrink = Math.max(0, 1 - Math.pow(cu, 1.75));
        const shrinkY = Math.max(0, 1 - Math.pow(cu, 1.85));
        const ringShrink = Math.max(0, 1 - Math.pow(cu, 1.60));
        r.x += (r.anchorX - r.x) * Math.min(1, cu * 1.5);
        r.z += (r.anchorZ - r.z) * Math.min(1, cu * 1.5);
        r.tiltX *= (1 - cu);
        r.tiltZ *= (1 - cu);
        r.Rx = r.collapseStartRx * shrink;
        r.Rz = r.collapseStartRz * shrink;
        r.Ry = r.collapseStartRy * shrinkY;
        r.ringOuterR = r.collapseStartRingR * ringShrink;
        r.dimple = 0.05 * (1 - cu);
        r.waveAmp = 0.014 * (1 - cu);
        r.strength = Math.max(0, 1 - Math.pow(Math.max(0, (cu - 0.76) / 0.24), 2.0));
        // Lensing & blur contract right into the shrinking dot and cut out cleanly at the pinpoint
        r.distortionEnv = 1.32 * Math.max(0, 1 - Math.pow(Math.max(0, (cu - 0.68) / 0.32), 2.2));
        r.collapsePinch = smooth(clamp((cu - 0.58) / 0.42, 0, 1));

        if (cu >= 1) {
          r.done = true;
          r.Rx = 0; r.Rz = 0; r.Ry = 0;
          r.ringOuterR = 0;
          r.strength = 0;
          r.distortionEnv = 0;
          r.well.active = false;
          r.well.pinchedOff = true;
          r.well.strength = 0;
          const wi = sim.gravityWells?.indexOf(r.well) ?? -1;
          if (wi >= 0) sim.gravityWells.splice(wi, 1);
          if (ALIEN_TUNING.dbgClip > 0.5 && ALIEN_TUNING.dbgAttraction > 0.5) {
            sim.onRiftPinchOff?.({
              id: r.id, x: r.anchorX, y: r.groundY, z: r.anchorZ,
              Rx: r.targetRx, Ry: r.targetRy, crater: r.spec.crater || 0,
              reach: (r.spec.reach || 210) * 0.72, clearR: r.well.clearR || Math.max((r.spec.crater || 24) * 1.4, r.targetRx * 2.8),
              strength: r.spec.power || 1, seed: r.seed,
            });
          }

          // PHASE 04 — IMMEDIATE_VOLUMETRIC_REBOUND -> PHASE 05 TURBULENT_AFTERMATH (strictly after pinch-off, ZERO fluid reset!)
          const reboundEvent = {
            id: r.id,
            phase: 'IMMEDIATE_VOLUMETRIC_REBOUND',
            x: r.x,
            y: r.groundY,
            z: r.z,
            refRx: r.targetRx,
            refRy: r.targetRy,
            spinSign: r.spinSign,
            seed: r.seed,
            born: sim.time,
            age: 0,
            dur: Math.max(0.12, ALIEN_TUNING.reboundDur || 0.48),
            relaxLife: Math.max(3.0, ALIEN_TUNING.relaxLife || 38.0),
            strength: Math.max(0, ALIEN_TUNING.reboundStrength ?? 4.40),
            radiusMul: Math.max(1.2, ALIEN_TUNING.reboundRadiusMul || 3.2),
          };
          while (rebounds.length >= MAX_GPU_RIFTS) rebounds.shift();
          rebounds.push(reboundEvent);
          if (sim.effects?.reboundAlienFluid) sim.effects.reboundAlienFluid(reboundEvent);
          else sim.effects?.stopAlienFluid?.(r.id);
          sim.optics?.addTremor?.({
            x: r.x, y: r.groundY, z: r.z,
            amp: 0.015 * Math.min(1.5, reboundEvent.strength),
            hz: 6.5, dur: 0.75, reach: 650 + r.targetRx * 8, kind: 'vacuum', delay: 0,
          });

          r.unsubHazard?.();
          r.unsubHazard = null;
          rifts.splice(i, 1);
          continue;
        }
      }

      // Synchronize 100% of consumers onto the exact same authoritative center & evolving shape
      r.currentHorizonR = 0.5 * (r.Rx + r.Rz);
      r.diskOuterR = r.ringOuterR;
      r.well.x = r.x;
      r.well.z = r.z;
      r.well.baseY = r.groundY;
      r.well.Rx = r.Rx;
      r.well.Ry = r.Ry;
      r.well.Rz = r.Rz;
      r.well.tiltX = r.tiltX;
      r.well.tiltZ = r.tiltZ;
      r.well.waveAmp = r.waveAmp;
      r.well.wavePhase = r.wavePhase;
      r.well.dimple = r.dimple;
      r.well.gulpEnv = r.gulpEnv;
      r.well.horizonR = r.currentHorizonR;
      r.well.y = r.groundY + r.Ry * 0.38;
      r.well.strength = r.strength;
      r.well.terminalK = r.terminalK || 0;
      r.well.collapsing = r.collapsing;
      r.well.collapsePinch = r.collapsePinch;
      r.well.pullG = r.spec.pullG || 185;
      r.well.attractOn = ALIEN_TUNING.dbgAttraction > 0.5;
      r.well.active = r.strength > 0.01;
      sim.effects?.syncAlienFluid?.(r);
    }
    syncVoidUniforms();
  }

  function render() {
    visual?.sync(sim.time, rifts);
  }

  function isRiftVoid(x, z) {
    for (let i = 0; i < rifts.length; i++) {
      const r = rifts[i];
      const pad = Math.max(r.targetRx * 2.4, r.spec.crater * 0.92);
      const dx = x - r.x, dz = z - r.z;
      if (dx * dx + dz * dz <= pad * pad) return true;
    }
    return false;
  }

  function reset() {
    for (const r of rifts) {
      r.unsubHazard?.();
      if (r.well) r.well.active = false;
      sim.effects?.stopAlienFluid?.(r.id);
    }
    rifts.length = 0;
    rebounds.length = 0;
    nextId = 1;
    if (sim.gravityWells) sim.gravityWells.length = 0;
    lastVoidCount = -1;
    syncVoidUniforms();
    visual?.sync(0, rifts);
  }

  scope.trackCleanup(reset);

  return {
    rifts,
    rebounds,
    openRift,
    triggerCollapse,
    step,
    render,
    isRiftVoid,
    reset,
    hasActive: () => rifts.length > 0 || rebounds.length > 0,
  };
}
